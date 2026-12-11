import json
from datetime import datetime

from flask import Blueprint, request, jsonify, session, current_app
from sqlalchemy.exc import IntegrityError

from database import SessionLocal
from models import User, ProjectIdea, ProjectTask, ProgressUpdate


progress_bp = Blueprint("progress", __name__)


def get_current_user(db):
    user_id = session.get("user_id")

    if not user_id:
        return None

    return db.query(User).filter_by(id=user_id).first()


def get_owned_project(db, project_id, user):
    return db.query(ProjectIdea).filter_by(
        id=project_id,
        user_id=user.id
    ).first()


def sync_timeline_tasks(db, project):
    """
    Synchronize timeline tasks with ProjectTask records.
    Existing task statuses are preserved.
    """

    timeline = project.timeline

    if not isinstance(timeline, dict):
        return

    weeks = timeline.get("weeks", [])

    for week in weeks:

        if not isinstance(week, dict):
            continue

        week_number = week.get("week_number")

        if not isinstance(week_number, int):
            continue

        tasks = week.get("tasks", [])

        if not isinstance(tasks, list):
            continue

        for task_index, task_title in enumerate(tasks):

            if not isinstance(task_title, str) or not task_title.strip():
                continue

            existing_task = db.query(ProjectTask).filter_by(
                project_id=project.id,
                week_number=week_number,
                task_index=task_index
            ).first()

            if existing_task:
                continue

            db.add(ProjectTask(
                project_id=project.id,
                week_number=week_number,
                task_index=task_index,
                task_title=task_title.strip(),
                status="pending"
            ))

    db.flush()


def calculate_progress(tasks):
    total_tasks = len(tasks)

    if total_tasks == 0:
        return {
            "total_tasks": 0,
            "completed_tasks": 0,
            "in_progress_tasks": 0,
            "pending_tasks": 0,
            "completion_percentage": 0
        }

    completed = sum(
        1 for task in tasks
        if task.status == "completed"
    )

    in_progress = sum(
        1 for task in tasks
        if task.status == "in_progress"
    )

    pending = total_tasks - completed - in_progress

    return {
        "total_tasks": total_tasks,
        "completed_tasks": completed,
        "in_progress_tasks": in_progress,
        "pending_tasks": pending,
        "completion_percentage": round(
            completed / total_tasks * 100, 2
        )
    }


@progress_bp.route(
    "/api/project/<int:project_id>/progress",
    methods=["GET"]
)
def get_project_progress(project_id):

    db = SessionLocal()

    try:
        user = get_current_user(db)

        if not user:
            return jsonify({
                "success": False,
                "error": "Please sign in first."
            }), 401

        project = get_owned_project(db, project_id, user)

        if not project:
            return jsonify({
                "success": False,
                "error": "Project not found."
            }), 404

        sync_timeline_tasks(db, project)
        db.commit()

        tasks = db.query(ProjectTask).filter_by(
            project_id=project.id
        ).order_by(
            ProjectTask.week_number,
            ProjectTask.task_index
        ).all()

        return jsonify({
            "success": True,
            "project_id": project.id,
            "project_title": project.title,
            "progress": calculate_progress(tasks),
            "tasks": [
                {
                    "id": task.id,
                    "week_number": task.week_number,
                    "task_index": task.task_index,
                    "task_title": task.task_title,
                    "status": task.status,
                    "completed_at": (
                        task.completed_at.isoformat()
                        if task.completed_at else None
                    )
                }
                for task in tasks
            ]
        })

    except Exception:
        db.rollback()
        return jsonify({
            "success": False,
            "error": "Unable to retrieve project progress."
        }), 500

    finally:
        db.close()


@progress_bp.route(
    "/api/project/<int:project_id>/tasks/<int:task_id>",
    methods=["PATCH"]
)
def update_task_status(project_id, task_id):

    db = SessionLocal()

    try:
        user = get_current_user(db)

        if not user:
            return jsonify({
                "success": False,
                "error": "Please sign in first."
            }), 401

        project = get_owned_project(db, project_id, user)

        if not project:
            return jsonify({
                "success": False,
                "error": "Project not found."
            }), 404

        data = request.get_json(silent=True) or {}
        new_status = data.get("status")

        allowed_statuses = {
            "pending",
            "in_progress",
            "completed"
        }

        if new_status not in allowed_statuses:
            return jsonify({
                "success": False,
                "error": "Invalid task status."
            }), 400

        task = db.query(ProjectTask).filter_by(
            id=task_id,
            project_id=project.id
        ).first()

        if not task:
            return jsonify({
                "success": False,
                "error": "Task not found."
            }), 404

        task.status = new_status

        task.completed_at = (
            datetime.utcnow()
            if new_status == "completed"
            else None
        )

        db.commit()
        db.refresh(task)

        tasks = db.query(ProjectTask).filter_by(
            project_id=project.id
        ).all()

        return jsonify({
            "success": True,
            "message": "Task status updated successfully.",
            "task": {
                "id": task.id,
                "status": task.status,
                "completed_at": (
                    task.completed_at.isoformat()
                    if task.completed_at else None
                )
            },
            "progress": calculate_progress(tasks)
        })

    except Exception:
        db.rollback()
        return jsonify({
            "success": False,
            "error": "Unable to update task status."
        }), 500

    finally:
        db.close()
# ============================================================
# WEEKLY PROGRESS REPORT APIs
# ============================================================

@progress_bp.route(
    "/api/project/<int:project_id>/progress-updates",
    methods=["POST"]
)
def submit_progress_update(project_id):

    db = SessionLocal()

    try:
        user = get_current_user(db)

        if not user:
            return jsonify({
                "success": False,
                "error": "Please sign in first."
            }), 401

        project = get_owned_project(db, project_id, user)

        if not project:
            return jsonify({
                "success": False,
                "error": "Project not found."
            }), 404

        data = request.get_json(silent=True) or {}

        week_number = data.get("week_number")

        if (
            not isinstance(week_number, int)
            or isinstance(week_number, bool)
            or week_number < 1
        ):
            return jsonify({
                "success": False,
                "error": "A valid week number is required."
            }), 400

        completed_summary = data.get("completed_summary", "")
        pending_summary = data.get("pending_summary", "")
        challenges = data.get("challenges", "")
        student_comments = data.get("student_comments", "")

        fields = {
            "completed_summary": completed_summary,
            "pending_summary": pending_summary,
            "challenges": challenges,
            "student_comments": student_comments
        }

        if not all(isinstance(value, str) for value in fields.values()):
            return jsonify({
                "success": False,
                "error": "Progress report fields must contain text."
            }), 400

        if not completed_summary.strip():
            return jsonify({
                "success": False,
                "error": "Please describe the work you completed."
            }), 400

        update = ProgressUpdate(
            project_id=project.id,
            week_number=week_number,
            completed_summary=completed_summary.strip(),
            pending_summary=pending_summary.strip(),
            challenges=challenges.strip(),
            student_comments=student_comments.strip()
        )

        db.add(update)
        db.commit()
        db.refresh(update)

        return jsonify({
            "success": True,
            "message": "Weekly progress submitted successfully.",
            "progress_update": {
                "id": update.id,
                "project_id": update.project_id,
                "week_number": update.week_number,
                "completed_summary": update.completed_summary,
                "pending_summary": update.pending_summary,
                "challenges": update.challenges,
                "student_comments": update.student_comments,
                "created_at": update.created_at.isoformat()
            }
        }), 201

    except Exception:
        db.rollback()
        current_app.logger.exception("Failed to submit weekly progress")

        return jsonify({
            "success": False,
            "error": "Unable to submit weekly progress."
        }), 500

    finally:
        db.close()


@progress_bp.route(
    "/api/project/<int:project_id>/progress-updates",
    methods=["GET"]
)
def get_progress_updates(project_id):

    db = SessionLocal()

    try:
        user = get_current_user(db)

        if not user:
            return jsonify({
                "success": False,
                "error": "Please sign in first."
            }), 401

        project = get_owned_project(db, project_id, user)

        if not project:
            return jsonify({
                "success": False,
                "error": "Project not found."
            }), 404

        updates = db.query(ProgressUpdate).filter_by(
            project_id=project.id
        ).order_by(
            ProgressUpdate.created_at.desc()
        ).all()

        return jsonify({
            "success": True,
            "project_id": project.id,
            "total_updates": len(updates),
            "updates": [
                {
                    "id": update.id,
                    "week_number": update.week_number,
                    "completed_summary": update.completed_summary,
                    "pending_summary": update.pending_summary,
                    "challenges": update.challenges,
                    "student_comments": update.student_comments,
                    "created_at": (
                        update.created_at.isoformat()
                        if update.created_at else None
                    )
                }
                for update in updates
            ]
        })

    except Exception:
        current_app.logger.exception("Failed to retrieve progress updates")

        return jsonify({
            "success": False,
            "error": "Unable to retrieve progress updates."
        }), 500

    finally:
        db.close()