"""In-app mentoring conversations and suggested follow-up actions."""

from datetime import datetime
from io import BytesIO
from pathlib import Path

from flask import Blueprint, jsonify, request, send_file, session

from agents.faculty_mentor_agent import FacultyMentorAgent
from database import SessionLocal
from faculty.monitoring import build_monitoring_projects
from faculty.routes import _in_roster, _student_profile
from models import FacultyStudent, MentoringAttachment, MentoringMessage, ProjectIdea, SupervisionRequest, User

mentoring_bp = Blueprint("mentoring", __name__)


def _current(db):
    return db.query(User).filter_by(id=session.get("user_id")).first()


def _message(row, names):
    return {
        "id": row.id, "faculty_id": row.faculty_id, "student_id": row.student_id,
        "faculty_name": names.get(row.faculty_id, "Faculty"),
        "student_name": names.get(row.student_id, "Student"),
        "sender_role": row.sender_role, "kind": row.kind, "body": row.body,
        "created_at": row.created_at.isoformat() + "Z",
        "read": row.read_at is not None,
    }


def _serialize(db, rows):
    ids = {value for row in rows for value in (row.faculty_id, row.student_id)}
    names = dict(db.query(User.id, User.name).filter(User.id.in_(ids)).all()) if ids else {}
    attachments = {a.message_id: a.filename for a in db.query(
        MentoringAttachment.message_id, MentoringAttachment.filename
    ).filter(MentoringAttachment.message_id.in_([row.id for row in rows])).all()} if rows else {}
    result = []
    for row in rows:
        message = _message(row, names)
        if row.id in attachments:
            message["attachment"] = {"filename": attachments[row.id],
                                     "url": f"/api/mentoring/messages/{row.id}/attachment"}
        result.append(message)
    return result


@mentoring_bp.route("/api/mentoring/inbox")
def inbox():
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Please sign in."), 401
        recipient = "faculty" if user.role == "faculty" else "student"
        pending_requests = db.query(SupervisionRequest).filter(
            getattr(SupervisionRequest, recipient + "_id") == user.id,
            SupervisionRequest.initiated_by != recipient,
            SupervisionRequest.status == "pending"
        ).count()
        query = db.query(MentoringMessage).filter(
            getattr(MentoringMessage, recipient + "_id") == user.id,
            MentoringMessage.sender_role != recipient,
            MentoringMessage.read_at.is_(None),
        )
        unread = query.count()
        if user.role == "faculty":
            counts = {}
            for row in query.all():
                counts[row.student_id] = counts.get(row.student_id, 0) + 1
            return jsonify(success=True, unread=unread, student_counts=counts, pending_requests=pending_requests)
        faculty_ids = [row.faculty_id for row in db.query(FacultyStudent).filter_by(student_id=user.id)]
        faculty = db.query(User).filter(User.id.in_(faculty_ids)).order_by(User.name).all() if faculty_ids else []
        rows = db.query(MentoringMessage).filter_by(student_id=user.id).order_by(
            MentoringMessage.created_at.desc(), MentoringMessage.id.desc()
        ).limit(200).all()
        return jsonify(success=True, unread=unread, pending_requests=pending_requests, faculty=[{"id": f.id, "name": f.name} for f in faculty],
                       messages=_serialize(db, list(reversed(rows))))
    finally:
        db.close()


@mentoring_bp.route("/api/mentoring/students/<int:student_id>")
def faculty_thread(student_id):
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role != "faculty" or not _in_roster(db, user.id, student_id):
            return jsonify(success=False, error="Student not in your roster."), 403
        rows = db.query(MentoringMessage).filter_by(faculty_id=user.id, student_id=student_id).order_by(
            MentoringMessage.created_at.desc(), MentoringMessage.id.desc()
        ).limit(200).all()
        return jsonify(success=True, messages=_serialize(db, list(reversed(rows))))
    finally:
        db.close()


@mentoring_bp.route("/api/mentoring/messages", methods=["POST"])
def send_message():
    db = SessionLocal()
    try:
        user = _current(db)
        data = request.get_json(silent=True) or request.form
        if not user or user.role not in ("faculty", "student"):
            return jsonify(success=False, error="Please sign in."), 401
        try:
            other_id = int(data.get("recipient_id"))
        except (TypeError, ValueError):
            return jsonify(success=False, error="Choose a recipient."), 400
        faculty_id, student_id = (user.id, other_id) if user.role == "faculty" else (other_id, user.id)
        if not _in_roster(db, faculty_id, student_id):
            return jsonify(success=False, error="This supervision relationship was not found."), 404
        body = str(data.get("body") or "").strip()
        upload = request.files.get("attachment")
        attachment = None
        if upload and upload.filename:
            if user.role != "student":
                return jsonify(success=False, error="Only students can share project documents."), 400
            filename = Path(upload.filename.replace("\\", "/")).name[:255]
            suffix = Path(filename).suffix.lower()
            types = {".pdf": "application/pdf",
                     ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}
            content = upload.read(10 * 1024 * 1024 + 1)
            if suffix not in types or not content or len(content) > 10 * 1024 * 1024:
                return jsonify(success=False, error="Choose a PDF or Word (.docx) file up to 10 MB."), 400
            attachment = (filename, types[suffix], content)
        allowed = ("guidance", "meeting_note", "document_request") if user.role == "faculty" else ("help_request", "reply", "document_share")
        kind = data.get("kind")
        if attachment:
            kind = "document_share"
            body = body or "Shared a project document."
        if kind == "document_share" and not attachment:
            return jsonify(success=False, error="Choose a document to share."), 400
        if kind not in allowed or not body or len(body) > 4000:
            return jsonify(success=False, error="Choose a message type and enter up to 4,000 characters."), 400
        message = MentoringMessage(faculty_id=faculty_id, student_id=student_id,
                                   sender_role=user.role, kind=kind, body=body)
        db.add(message)
        db.flush()
        if attachment:
            db.add(MentoringAttachment(message_id=message.id, filename=attachment[0],
                                       content_type=attachment[1], content=attachment[2]))
        db.commit()
        return jsonify(success=True)
    finally:
        db.close()


@mentoring_bp.route("/api/mentoring/messages/<int:message_id>/attachment")
def download_attachment(message_id):
    db = SessionLocal()
    try:
        user = _current(db)
        message = db.query(MentoringMessage).filter_by(id=message_id).first()
        if not user or not message or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Conversation not found."), 404
        if getattr(message, user.role + "_id") != user.id or not _in_roster(db, message.faculty_id, message.student_id):
            return jsonify(success=False, error="Conversation not found."), 404
        attachment = db.query(MentoringAttachment).filter_by(message_id=message_id).first()
        if not attachment:
            return jsonify(success=False, error="Document not found."), 404
        return send_file(BytesIO(attachment.content), mimetype=attachment.content_type,
                         as_attachment=True, download_name=attachment.filename)
    finally:
        db.close()


@mentoring_bp.route("/api/mentoring/read", methods=["POST"])
def mark_read():
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role not in ("student", "faculty"):
            return jsonify(success=False, error="Please sign in."), 401
        ids = (request.get_json(silent=True) or {}).get("ids", [])
        if not isinstance(ids, list) or len(ids) > 200 or not all(isinstance(i, int) for i in ids):
            return jsonify(success=False, error="Invalid message selection."), 400
        recipient = getattr(MentoringMessage, user.role + "_id")
        db.query(MentoringMessage).filter(
            MentoringMessage.id.in_(ids), recipient == user.id,
            MentoringMessage.sender_role != user.role, MentoringMessage.read_at.is_(None)
        ).update({"read_at": datetime.utcnow()}, synchronize_session=False)
        db.commit()
        return jsonify(success=True)
    finally:
        db.close()


@mentoring_bp.route("/api/mentoring/students/<int:student_id>/suggestions")
def suggestions(student_id):
    db = SessionLocal()
    try:
        user = _current(db)
        if not user or user.role != "faculty" or not _in_roster(db, user.id, student_id):
            return jsonify(success=False, error="Student not in your roster."), 403
        student = db.query(User).filter_by(id=student_id).first()
        projects = db.query(ProjectIdea).filter_by(user_id=student_id).all()
        records = build_monitoring_projects(db, projects)
        return jsonify(success=True, suggestions=FacultyMentorAgent().suggest(_student_profile(student), records))
    finally:
        db.close()
