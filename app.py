from flask import Flask, render_template, request, jsonify, session
from flask_cors import CORS
import json
import os

from dotenv import load_dotenv
load_dotenv()

from sqlalchemy import inspect, text

from config import Config
from database import init_db, SessionLocal
from models import User, ProjectIdea, AgentLog
from agents.orchestrator import AgentOrchestrator

app = Flask(__name__, static_folder="static", template_folder="templates")
app.config.from_object(Config)
CORS(app)

orchestrator = AgentOrchestrator(mode=Config.AGENT_MODE)


# Initialize database and apply small, non-destructive schema migrations.
with app.app_context():
    init_db()

    migration_db = SessionLocal()
    try:
        engine = migration_db.get_bind()
        user_columns = {
            column["name"]
            for column in inspect(engine).get_columns("users")
        }

        if "about_me" not in user_columns:
            with engine.begin() as connection:
                connection.execute(
                    text("ALTER TABLE users ADD COLUMN about_me TEXT DEFAULT ''")
                )

        project_columns = {
            column["name"]
            for column in inspect(engine).get_columns("project_ideas")
        }
        if "project_constraints_json" not in project_columns:
            with engine.begin() as connection:
                connection.execute(
                    text("ALTER TABLE project_ideas ADD COLUMN project_constraints_json TEXT DEFAULT '{}'")
                )

        # Persist the Scope Definition Agent output so saved projects retain
        # their full report after refresh or a later sign-in.
        if "scope_definition_report_json" not in project_columns:
            with engine.begin() as connection:
                connection.execute(
                    text("ALTER TABLE project_ideas ADD COLUMN scope_definition_report_json TEXT DEFAULT '{}'")
                )
    finally:
        migration_db.close()


def get_session_user(db):
    """Retrieves current logged-in user from session, or None."""
    user_id = session.get("user_id")
    if not user_id:
        return None
    return db.query(User).filter_by(id=user_id).first()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/config", methods=["GET"])
def get_system_config():
    return jsonify({
        "domains": Config.DOMAINS,
        "common_skills": Config.COMMON_SKILLS
    })


# --- Authentication Routes ---
@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "").strip()
    role = data.get("role", "student").strip().lower()

    if not name or not email or not password:
        return jsonify({
            "success": False,
            "error": "Name, email, and password are required."
        }), 400

    if role not in ("student", "faculty"):
        role = "student"

    db = SessionLocal()
    try:
        existing = db.query(User).filter_by(email=email).first()
        if existing:
            return jsonify({
                "success": False,
                "error": "An account with this email already exists. Please sign in."
            }), 400

        user = User(
            name=name,
            email=email,
            role=role,
            profile_completed=False
        )
        user.set_password(password)
        db.add(user)
        db.commit()
        db.refresh(user)

        session["user_id"] = user.id
        return jsonify({
            "success": True,
            "message": f"Welcome, {user.name}!",
            "user": user.to_dict()
        })
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "error": str(e)}), 500
    finally:
        db.close()


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "").strip()

    if not email or not password:
        return jsonify({
            "success": False,
            "error": "Email and password are required."
        }), 400

    db = SessionLocal()
    try:
        user = db.query(User).filter_by(email=email).first()
        if not user or not user.check_password(password):
            return jsonify({
                "success": False,
                "error": "Invalid email or password."
            }), 401

        session["user_id"] = user.id
        return jsonify({
            "success": True,
            "message": f"Welcome back, {user.name}!",
            "user": user.to_dict()
        })
    finally:
        db.close()


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    session.pop("user_id", None)
    return jsonify({
        "success": True,
        "message": "Signed out successfully."
    })


@app.route("/api/auth/current-user", methods=["GET"])
def current_user_api():
    db = SessionLocal()
    try:
        user = get_session_user(db)
        return jsonify({
            "success": True,
            "user": user.to_dict() if user else None
        })
    finally:
        db.close()


# --- Profile Management ---
@app.route("/api/user/profile", methods=["GET", "POST"])
def profile_api():
    db = SessionLocal()
    try:
        user = get_session_user(db)
        if not user:
            return jsonify({
                "success": False,
                "error": "Please sign in to access your profile."
            }), 401

        if request.method == "POST":
            data = request.get_json() or {}

            # Core academic and personal profile fields.
            user.name = data.get("name", user.name)
            user.degree = data.get("degree", user.degree)
            user.department = data.get("department", user.department)
            user.semester = data.get("semester", user.semester)
            user.institution = data.get("institution", user.institution)
            user.roll_number = data.get("roll_number", user.roll_number)
            user.about_me = data.get("about_me", user.about_me or "")

            # Preserve existing list/text profile data when omitted.
            if "interests" in data:
                user.interests = data["interests"]
            if "skills" in data:
                user.skills = data["skills"]
            if "achievements" in data:
                user.achievements = data["achievements"]

            user.profile_completed = True
            db.commit()
            db.refresh(user)

            return jsonify({
                "success": True,
                "message": "Academic profile updated successfully!",
                "user": user.to_dict()
            })

        return jsonify({
            "success": True,
            "user": user.to_dict()
        })
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "error": str(e)}), 500
    finally:
        db.close()


# --- Project Idea Intake & Feasibility Review ---
@app.route("/api/project/submit", methods=["POST"])
def submit_project_idea():
    data = request.get_json() or {}
    idea_text = data.get("idea_text", "").strip()
    title = data.get("title", "").strip()
    domain = data.get("domain", "Computer Science & Engineering")

    # Project-specific constraints belong to this proposal, not the student profile.
    raw_constraints = data.get("project_constraints") or {}
    if not isinstance(raw_constraints, dict):
        raw_constraints = {}
    project_constraints = {
        "available_duration": str(raw_constraints.get("available_duration", "")).strip()[:100],
        "weekly_hours": str(raw_constraints.get("weekly_hours", "")).strip()[:50],
        "budget_inr": str(raw_constraints.get("budget_inr", "")).strip()[:50],
        "hardware": str(raw_constraints.get("hardware", "")).strip()[:500],
        "additional_constraints": str(raw_constraints.get("additional_constraints", "")).strip()[:1000]
    }
    project_constraints = {key: value for key, value in project_constraints.items() if value}

    if not idea_text:
        return jsonify({
            "success": False,
            "error": "Please write a few lines describing your project idea."
        }), 400

    if not title:
        title = " ".join(idea_text.split()[:5]).capitalize() + "..."

    db = SessionLocal()
    try:
        user = get_session_user(db)
        if not user:
            return jsonify({
                "success": False,
                "error": "Please sign in before submitting an idea."
            }), 401

        student_profile_dict = user.to_dict()
        # The orchestrator already passes the profile dictionary to downstream agents.
        # Attach proposal constraints here to keep the existing orchestrator interface stable.
        student_profile_dict["project_constraints"] = project_constraints

        # Run AI Mentorship Feasibility Engine.
        mentor_result = orchestrator.process_new_project_idea(
            idea_text=idea_text,
            domain=domain,
            student_profile=student_profile_dict
        )

        feasibility_report = mentor_result["feasibility_report"]
        score = mentor_result["feasibility_score"]

        scope_definition_report = mentor_result.get("scope_definition_report") or {}
        if hasattr(scope_definition_report, "model_dump"):
            scope_definition_report = scope_definition_report.model_dump()
        elif not isinstance(scope_definition_report, dict):
            scope_definition_report = {}

        # Persist project proposal.
        project = ProjectIdea(
            user_id=user.id,
            title=title,
            raw_description=idea_text,
            domain=domain,
            status="reviewed",
            feasibility_score=score,
            feasibility_report_json=json.dumps(feasibility_report),
            project_constraints_json=json.dumps(project_constraints),
            scope_definition_report_json=json.dumps(scope_definition_report)
        )
        db.add(project)
        db.flush()

        # Audit log.
        agent_log = AgentLog(
            project_idea_id=project.id,
            agent_name="AI Project Mentor Feasibility Engine",
            prompt_used=f"Idea: {idea_text} | Domain: {domain}",
            thought_process=feasibility_report.get("reasoning_trace", ""),
            response_payload=json.dumps(feasibility_report)
        )
        db.add(agent_log)

        if scope_definition_report:
            scope_agent_log = AgentLog(
                project_idea_id=project.id,
                agent_name="Scope Definition Agent",
                prompt_used=f"Idea: {idea_text} | Domain: {domain}",
                thought_process="Generated project scope using student profile and project-specific constraints.",
                response_payload=json.dumps(scope_definition_report)
            )
            db.add(scope_agent_log)

        db.commit()

        return jsonify({
            "success": True,
            "welcome_banner": "Let's start working on it!",
            "message": "Project idea evaluated by your AI Mentor.",
            "project": project.to_dict(),
            "evaluation": mentor_result
        })
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "error": str(e)}), 500
    finally:
        db.close()


@app.route("/api/project/my-ideas", methods=["GET"])
def get_user_ideas():
    db = SessionLocal()
    try:
        user = get_session_user(db)
        if not user:
            return jsonify({"success": False, "ideas": []})

        if user.role == "faculty":
            projects = (
                db.query(ProjectIdea)
                .order_by(ProjectIdea.created_at.desc())
                .all()
            )
        else:
            projects = (
                db.query(ProjectIdea)
                .filter_by(user_id=user.id)
                .order_by(ProjectIdea.created_at.desc())
                .all()
            )

        return jsonify({
            "success": True,
            "ideas": [project.to_dict() for project in projects]
        })
    finally:
        db.close()


@app.route("/api/faculty/overview", methods=["GET"])
def faculty_overview():
    db = SessionLocal()
    try:
        user = get_session_user(db)
        if not user or user.role != "faculty":
            return jsonify({
                "success": False,
                "error": "Faculty access required."
            }), 403

        projects = (
            db.query(ProjectIdea)
            .order_by(ProjectIdea.created_at.desc())
            .all()
        )
        students = db.query(User).filter_by(role="student").all()

        total_ideas = len(projects)
        avg_score = (
            round(sum(project.feasibility_score for project in projects) / total_ideas, 1)
            if total_ideas > 0 else 0
        )

        return jsonify({
            "success": True,
            "metrics": {
                "total_projects": total_ideas,
                "total_students": len(students),
                "average_feasibility": avg_score,
                "ready_for_phase2": sum(
                    1 for project in projects
                    if project.feasibility_score >= 70
                )
            },
            "recent_projects": [project.to_dict() for project in projects[:15]],
            "student_roster": [student.to_dict() for student in students]
        })
    finally:
        db.close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print("\n==================================================================")
    print(" Mentora AI - Academic Project Mentorship Platform")
    print(f" Running on http://127.0.0.1:{port}")
    print("==================================================================\n")
    app.run(host="127.0.0.1", port=port, debug=True)








