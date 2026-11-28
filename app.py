from flask import Flask, abort, render_template, request, jsonify, session
from flask_cors import CORS
import json
import os

from config import Config
from database import init_db, SessionLocal
from models import User, ProjectIdea, AgentLog
from agents.orchestrator import AgentOrchestrator

app = Flask(__name__, static_folder="static", template_folder="templates")
app.config.from_object(Config)
CORS(app)

orchestrator = AgentOrchestrator(mode=Config.AGENT_MODE)

with app.app_context():
    init_db()


def get_session_user(db):
    """Retrieves current logged-in user from session, or None."""
    user_id = session.get("user_id")
    if not user_id:
        return None
    return db.query(User).filter_by(id=user_id).first()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/project/<int:project_id>/timeline")
def timeline_page(project_id):
    """Show the timeline page for a project owned by the signed-in student."""
    db = SessionLocal()
    try:
        user = get_session_user(db)
        if not user:
            abort(401)

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user.id
        ).first()

        if not project:
            abort(404)

        return render_template("timeline.html", project=project)
    finally:
        db.close()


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
    except Exception as error:
        db.rollback()
        return jsonify({"success": False, "error": str(error)}), 500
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

            user.name = data.get("name", user.name)
            user.degree = data.get("degree", user.degree)
            user.department = data.get("department", user.department)
            user.semester = data.get("semester", user.semester)
            user.institution = data.get("institution", user.institution)
            user.roll_number = data.get("roll_number", user.roll_number)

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
                "message": "Academic profile completed successfully!",
                "user": user.to_dict()
            })

        return jsonify({
            "success": True,
            "user": user.to_dict()
        })
    finally:
        db.close()


# --- Project Idea Intake & Feasibility Review ---
@app.route("/api/project/submit", methods=["POST"])
def submit_project_idea():
    data = request.get_json() or {}
    idea_text = data.get("idea_text", "").strip()
    title = data.get("title", "").strip()
    domain = data.get("domain", "Computer Science & Engineering")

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

        # Run AI mentorship feasibility engine.
        mentor_result = orchestrator.process_new_project_idea(
            idea_text=idea_text,
            domain=domain,
            student_profile=student_profile_dict
        )

        feasibility_report = mentor_result["feasibility_report"]
        score = mentor_result["feasibility_score"]

        # Persist project proposal.
        project = ProjectIdea(
            user_id=user.id,
            title=title,
            raw_description=idea_text,
            domain=domain,
            status="reviewed",
            feasibility_score=score,
            feasibility_report_json=json.dumps(feasibility_report)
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
        db.commit()

        return jsonify({
            "success": True,
            "welcome_banner": "Let's start working on it!",
            "message": "Project idea evaluated by your AI Mentor.",
            "project": project.to_dict(),
            "evaluation": mentor_result
        })
    except Exception as error:
        db.rollback()
        return jsonify({
            "success": False,
            "error": str(error)
        }), 500
    finally:
        db.close()


@app.route("/api/project/<int:project_id>/timeline", methods=["GET", "POST"])
def project_timeline(project_id):
    """Read or generate the signed-in student's timeline for one project."""
    db = SessionLocal()
    try:
        user = get_session_user(db)
        if not user:
            return jsonify({
                "success": False,
                "error": "Please sign in to access this project."
            }), 401

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user.id
        ).first()

        if not project:
            return jsonify({
                "success": False,
                "error": "Project not found."
            }), 404

        if request.method == "GET":
            saved_timeline = project.timeline

            # Ignore plans created by the earlier template-based version.
            if (
                not saved_timeline
                or saved_timeline.get("generated_by") != "Gemini"
            ):
                return jsonify({
                    "success": False,
                    "error": "No Gemini-generated timeline exists yet."
                }), 404

            return jsonify({
                "success": True,
                "timeline": saved_timeline
            })

        try:
            timeline = orchestrator.create_timeline({
                "title": project.title,
                "raw_description": project.raw_description,
                "domain": project.domain,
                "feasibility_report": project.feasibility_report,
                "student_skills": user.skills,
            })
        except ValueError as error:
            return jsonify({
                "success": False,
                "error": str(error)
            }), 400

        project.timeline = timeline

        db.add(AgentLog(
            project_idea_id=project.id,
            agent_name="Milestone & Timeline Planning Agent",
            prompt_used=f"Project: {project.title} | Domain: {project.domain}",
            thought_process="Generated and validated the project timeline using Gemini.",
            response_payload=json.dumps(timeline),
        ))

        db.commit()
        return jsonify({
            "success": True,
            "timeline": timeline
        })

    except Exception:
        db.rollback()
        app.logger.exception("Failed to load or create project timeline")
        return jsonify({
            "success": False,
            "error": "Unable to load or create the timeline."
        }), 500
    finally:
        db.close()


@app.route("/api/project/my-ideas", methods=["GET"])
def get_user_ideas():
    db = SessionLocal()
    try:
        user = get_session_user(db)
        if not user:
            return jsonify({
                "success": False,
                "ideas": []
            })

        if user.role == "faculty":
            projects = db.query(ProjectIdea).order_by(
                ProjectIdea.created_at.desc()
            ).all()
        else:
            projects = db.query(ProjectIdea).filter_by(
                user_id=user.id
            ).order_by(ProjectIdea.created_at.desc()).all()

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

        projects = db.query(ProjectIdea).order_by(
            ProjectIdea.created_at.desc()
        ).all()
        students = db.query(User).filter_by(role="student").all()

        total_ideas = len(projects)
        average_score = (
            round(sum(project.feasibility_score for project in projects) / total_ideas, 1)
            if total_ideas > 0 else 0
        )

        return jsonify({
            "success": True,
            "metrics": {
                "total_projects": total_ideas,
                "total_students": len(students),
                "average_feasibility": average_score,
                "ready_for_phase2": sum(
                    1 for project in projects if project.feasibility_score >= 70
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
