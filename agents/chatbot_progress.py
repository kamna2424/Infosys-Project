from datetime import datetime

from models import ProjectIdea, ProjectTask
from agents.chatbot_activity import record_chatbot_activity

from progress.routes import (
    sync_timeline_tasks,
    calculate_progress
)


class ChatbotProgress:

    def get_project_tasks(self, db, project_id, user_id):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

        sync_timeline_tasks(db, project)

        db.commit()

        tasks = (
            db.query(ProjectTask)
            .filter_by(project_id=project_id)
            .order_by(
                ProjectTask.week_number,
                ProjectTask.task_index
            )
            .all()
        )

        return {
            "progress": calculate_progress(tasks),
            "tasks": [
                {
                    "id": task.id,
                    "week_number": task.week_number,
                    "task_title": task.task_title,
                    "status": task.status
                }
                for task in tasks
            ]
        }

    def complete_tasks(self, db, project_id, user_id, task_ids):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

        tasks = db.query(ProjectTask).filter_by(
            project_id=project_id
        ).all()

        task_map = {task.id: task for task in tasks}

        task_ids = list(dict.fromkeys(task_ids))

        if any(type(task_id) is not int or
               task_id not in task_map for task_id in task_ids):
            raise ValueError("Invalid task ID")

        completed_tasks = []
        already_completed = []

        try:

            for task_id in task_ids:

                task = task_map[task_id]

                if task.status == "completed":
                    already_completed.append(task.task_title)
                    continue

                task.status = "completed"
                task.completed_at = datetime.utcnow()

                completed_tasks.append(task.task_title)

            result = {
                "completed_tasks": completed_tasks,
                "already_completed": already_completed,
                "progress": calculate_progress(tasks)
            }

            if completed_tasks:
                record_chatbot_activity(
                    db, project_id, user_id, "progress",
                    "Chatbot marked complete: " + ", ".join(completed_tasks)
                )
            db.commit()

            return result

        except Exception:
            db.rollback()
            raise
    
    def reopen_tasks(self, db, project_id, user_id, task_ids):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

        tasks = db.query(ProjectTask).filter_by(
            project_id=project_id
        ).all()

        task_map = {task.id: task for task in tasks}

        task_ids = list(dict.fromkeys(task_ids))

        if any(
            type(task_id) is not int
            or task_id not in task_map
            for task_id in task_ids
        ):
            raise ValueError("Invalid task ID")

        reopened_tasks = []
        unchanged_tasks = []

        try:

            for task_id in task_ids:

                task = task_map[task_id]

                if task.status != "completed":
                    unchanged_tasks.append(task.task_title)
                    continue

                task.status = "pending"
                task.completed_at = None

                reopened_tasks.append(task.task_title)

            result = {
                "reopened_tasks": reopened_tasks,
                "unchanged_tasks": unchanged_tasks,
                "progress": calculate_progress(tasks)
            }

            if reopened_tasks:
                record_chatbot_activity(
                    db, project_id, user_id, "progress",
                    "Chatbot marked pending: " + ", ".join(reopened_tasks)
                )
            db.commit()

            return result

        except Exception:
            db.rollback()
            raise