"""Faculty roster and monitoring views."""

from flask import Blueprint, jsonify, request, session

from database import SessionLocal
from faculty.monitoring import build_monitoring_projects
from models import FacultyNote, FacultyStudent, MentoringMessage, ProjectIdea, User

faculty_bp = Blueprint("faculty", __name__)


def _faculty(db):
    user = db.query(User).filter_by(id=session.get("user_id")).first()
    return user if user and user.role == "faculty" else None


def _student_profile(student):
    return {
        "id": student.id, "name": student.name, "department": student.department or "",
        "degree": student.degree or "", "semester": student.semester or "",
        "institution": student.institution or "", "roll_number": student.roll_number or "",
        "skills": student.skills, "interests": student.interests,
        "achievements": student.achievements or "", "skill_report": student.skill_report,
    }


def _in_roster(db, faculty_id, student_id):
    return db.query(FacultyStudent).filter_by(
        faculty_id=faculty_id, student_id=student_id
    ).first()


@faculty_bp.route("/api/faculty/overview")
def overview():
    db = SessionLocal()
    try:
        faculty = _faculty(db)
        if not faculty:
            return jsonify(success=False, error="Faculty account required."), 403
        students = db.query(User).join(
            FacultyStudent, FacultyStudent.student_id == User.id
        ).filter(FacultyStudent.faculty_id == faculty.id, User.role == "student").order_by(User.name).all()
        ids = [student.id for student in students]
        projects = db.query(ProjectIdea).filter(ProjectIdea.user_id.in_(ids)).order_by(
            ProjectIdea.created_at.desc()
        ).all() if ids else []
        notes = db.query(FacultyNote).filter_by(faculty_id=faculty.id).order_by(
            FacultyNote.created_at.desc(), FacultyNote.id.desc()
        ).all()
        notes_by_student = {}
        for note in notes:
            notes_by_student.setdefault(note.student_id, []).append({
                "id": note.id, "note": note.note, "created_at": note.created_at.isoformat()
            })
        profiles = []
        for student in students:
            profile = _student_profile(student)
            profile["notes"] = notes_by_student.get(student.id, [])
            profile["unread_requests"] = db.query(MentoringMessage).filter_by(
                faculty_id=faculty.id, student_id=student.id, sender_role="student", read_at=None
            ).count()
            profiles.append(profile)
        monitoring = build_monitoring_projects(db, projects)
        for item, project in zip(monitoring, projects):
            item["student_id"] = project.user_id
        return jsonify(success=True, students=profiles, monitoring_projects=monitoring)
    finally:
        db.close()


@faculty_bp.route("/api/faculty/student-directory")
def directory():
    db = SessionLocal()
    try:
        faculty = _faculty(db)
        if not faculty:
            return jsonify(success=False, error="Faculty account required."), 403
        enrolled = {row.student_id for row in db.query(FacultyStudent).filter_by(faculty_id=faculty.id)}
        students = db.query(User).filter_by(role="student").order_by(User.name).all()
        return jsonify(success=True, students=[{
            "id": student.id, "name": student.name, "department": student.department or "",
            "roll_number": student.roll_number or ""
        } for student in students if student.id not in enrolled])
    finally:
        db.close()


@faculty_bp.route("/api/faculty/students/<int:student_id>", methods=["POST", "DELETE"])
def roster_student(student_id):
    db = SessionLocal()
    try:
        faculty = _faculty(db)
        if not faculty:
            return jsonify(success=False, error="Faculty account required."), 403
        student = db.query(User).filter_by(id=student_id, role="student").first()
        if not student:
            return jsonify(success=False, error="Student not found."), 404
        membership = _in_roster(db, faculty.id, student_id)
        if request.method == "POST":
            return jsonify(success=False, error="Use Supervision to send a request."), 400
        if membership:
            db.delete(membership)
        db.commit()
        return jsonify(success=True)
    finally:
        db.close()


@faculty_bp.route("/api/faculty/students/<int:student_id>/notes", methods=["POST"])
def add_note(student_id):
    db = SessionLocal()
    try:
        faculty = _faculty(db)
        if not faculty:
            return jsonify(success=False, error="Faculty account required."), 403
        if not _in_roster(db, faculty.id, student_id):
            return jsonify(success=False, error="Student is not in your roster."), 404
        note = str((request.get_json(silent=True) or {}).get("note") or "").strip()
        if not note or len(note) > 4000:
            return jsonify(success=False, error="Enter a note of up to 4,000 characters."), 400
        db.add(FacultyNote(faculty_id=faculty.id, student_id=student_id, note=note))
        db.commit()
        return jsonify(success=True)
    finally:
        db.close()

