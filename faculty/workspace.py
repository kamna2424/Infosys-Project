"""Dedicated mentoring and supervision pages."""

from datetime import datetime

from flask import Blueprint, jsonify, render_template, request, session

from database import SessionLocal
from faculty.mentoring import _current, _serialize
from faculty.routes import _in_roster
from models import FacultyStudent, MentoringMessage, SupervisionRequest, User

workspace_bp = Blueprint("mentoring_workspace", __name__)


@workspace_bp.route("/mentoring")
@workspace_bp.route("/supervision")
@workspace_bp.route("/faculty/students/<int:student_id>")
def page(student_id=None):
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return "", 302, {"Location": "/"}
        if student_id is not None:
            if user.role != "faculty" or not _in_roster(db, user.id, student_id):
                return "Student not found.", 404
            view = "student"
        else:
            view = "messages" if request.path == "/mentoring" else "supervision"
        return render_template("mentor_page.html", view=view, role=user.role, student_id=student_id)
    finally:
        db.close()


def _pair(user, other_id):
    return (user.id, other_id) if user.role == "faculty" else (other_id, user.id)


@workspace_bp.route("/api/supervision")
def supervision():
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Please sign in."), 401
        other_role = "student" if user.role == "faculty" else "faculty"
        mine = getattr(FacultyStudent, user.role + "_id")
        other = getattr(FacultyStudent, other_role + "_id")
        related_ids = [row[0] for row in db.query(other).filter(mine == user.id)]
        people = db.query(User).filter_by(role=other_role).order_by(User.name).all()
        names = {person.id: person.name for person in people}
        requests = db.query(SupervisionRequest).filter(
            getattr(SupervisionRequest, user.role + "_id") == user.id
        ).order_by(SupervisionRequest.created_at.desc(), SupervisionRequest.id.desc()).all()
        return jsonify(success=True,
            relationships=[{"id": p.id, "name": p.name, "department": p.department or ""}
                           for p in people if p.id in related_ids],
            directory=[{"id": p.id, "name": p.name, "department": p.department or ""}
                       for p in people if p.id not in related_ids],
            requests=[{
                "id": r.id, "other_id": r.student_id if user.role == "faculty" else r.faculty_id,
                "name": names.get(r.student_id if user.role == "faculty" else r.faculty_id, "Mentor"),
                "incoming": r.initiated_by != user.role, "status": r.status,
                "created_at": r.created_at.isoformat() + "Z",
            } for r in requests])
    finally:
        db.close()


@workspace_bp.route("/api/supervision/requests", methods=["POST"])
def request_supervision():
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Please sign in."), 401
        if user.role != "student":
            return jsonify(success=False, error="Students initiate supervision requests."), 403
        try:
            other_id = int((request.get_json(silent=True) or {}).get("other_id"))
        except (TypeError, ValueError):
            return jsonify(success=False, error="Choose a person."), 400
        other_role = "student" if user.role == "faculty" else "faculty"
        if not db.query(User).filter_by(id=other_id, role=other_role).first():
            return jsonify(success=False, error="Person not found."), 404
        faculty_id, student_id = _pair(user, other_id)
        pair = {"faculty_id": faculty_id, "student_id": student_id}
        if db.query(FacultyStudent).filter_by(**pair).first():
            return jsonify(success=False, error="This supervision is already active."), 409
        if db.query(SupervisionRequest).filter_by(**pair, status="pending").first():
            return jsonify(success=False, error="A request is already pending."), 409
        db.add(SupervisionRequest(**pair, initiated_by=user.role, status="pending"))
        db.commit()
        return jsonify(success=True)
    finally:
        db.close()


@workspace_bp.route("/api/supervision/requests/<int:request_id>", methods=["POST"])
def respond_supervision(request_id):
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Please sign in."), 401
        row = db.query(SupervisionRequest).filter(
            SupervisionRequest.id == request_id,
            getattr(SupervisionRequest, user.role + "_id") == user.id
        ).first()
        if not row or row.status != "pending":
            return jsonify(success=False, error="Pending request not found."), 404
        action = (request.get_json(silent=True) or {}).get("action")
        if row.initiated_by != "student":
            allowed = ("cancelled",) if user.role == "faculty" else ()
        elif user.role == "student":
            allowed = ("cancelled",)
        else:
            allowed = ("accepted", "declined")
        if action not in allowed:
            return jsonify(success=False, error="This action is not available."), 400
        if action == "accepted" and not _in_roster(db, row.faculty_id, row.student_id):
            db.add(FacultyStudent(faculty_id=row.faculty_id, student_id=row.student_id))
        row.status = action
        row.responded_at = datetime.utcnow()
        db.commit()
        return jsonify(success=True)
    finally:
        db.close()


@workspace_bp.route("/api/supervision/relationships/<int:other_id>", methods=["DELETE"])
def end_supervision(other_id):
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Please sign in."), 401
        faculty_id, student_id = _pair(user, other_id)
        row = _in_roster(db, faculty_id, student_id)
        if not row:
            return jsonify(success=False, error="Supervision not found."), 404
        db.delete(row)
        db.commit()
        return jsonify(success=True)
    finally:
        db.close()


@workspace_bp.route("/api/mentoring/conversations")
def conversations():
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Please sign in."), 401
        other_role = "student" if user.role == "faculty" else "faculty"
        rows = db.query(FacultyStudent).filter(getattr(FacultyStudent, user.role + "_id") == user.id).all()
        ids = [getattr(row, other_role + "_id") for row in rows]
        people = db.query(User).filter(User.id.in_(ids)).all() if ids else []
        contacts = []
        for person in people:
            faculty_id, student_id = _pair(user, person.id)
            messages = db.query(MentoringMessage).filter_by(
                faculty_id=faculty_id, student_id=student_id
            ).order_by(MentoringMessage.created_at.desc(), MentoringMessage.id.desc()).all()
            unread = sum(m.sender_role != user.role and m.read_at is None for m in messages)
            contacts.append({"id": person.id, "name": person.name, "department": person.department or "",
                             "unread": unread, "preview": messages[0].body[:100] if messages else "",
                             "last_at": messages[0].created_at.isoformat() + "Z" if messages else None})
        contacts.sort(key=lambda c: c["last_at"] or "", reverse=True)
        return jsonify(success=True, contacts=contacts)
    finally:
        db.close()


@workspace_bp.route("/api/mentoring/conversations/<int:other_id>")
def conversation(other_id):
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Please sign in."), 401
        faculty_id, student_id = _pair(user, other_id)
        if not _in_roster(db, faculty_id, student_id):
            return jsonify(success=False, error="Conversation not found."), 404
        rows = db.query(MentoringMessage).filter_by(faculty_id=faculty_id, student_id=student_id).order_by(
            MentoringMessage.created_at.desc(), MentoringMessage.id.desc()
        ).limit(200).all()
        return jsonify(success=True, messages=_serialize(db, list(reversed(rows))))
    finally:
        db.close()
