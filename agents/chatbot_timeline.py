from models import ProjectIdea, ProjectTask
from progress.routes import (
    sync_timeline_tasks,
    calculate_progress
)


class ChatbotTimeline:

    def move_task(self, db, project_id, user_id,
                  task_id, target_week):

        try:
            project = db.query(ProjectIdea).filter_by(
                id=project_id,
                user_id=user_id
            ).first()

            if not project:
                raise ValueError("Project not found")

            timeline = project.timeline

            if not isinstance(timeline, dict):
                raise ValueError("Timeline is unavailable")

            weeks = {
                week["week_number"]: week
                for week in timeline.get("weeks", [])
            }

            if type(target_week) is not int or target_week not in weeks:
                raise ValueError("Invalid target week")

            sync_timeline_tasks(db, project)

            tasks = db.query(ProjectTask).filter_by(
                project_id=project_id
            ).order_by(
                ProjectTask.week_number,
                ProjectTask.task_index
            ).all()

            task_map = {task.id: task for task in tasks}
            task = task_map.get(task_id)

            if not task:
                raise ValueError("Task not found")

            if task.status == "completed":
                raise ValueError(
                    "Completed tasks cannot be rescheduled"
                )

            old_week = task.week_number

            if old_week == target_week:
                raise ValueError(
                    "Task is already in the requested week"
                )

            grouped = {number: [] for number in weeks}

            for item in tasks:
                if item.week_number not in grouped:
                    raise ValueError("Inconsistent timeline")

                grouped[item.week_number].append(item)

            # Ensure timeline and tracker agree before editing.
            for number, items in grouped.items():
                saved_titles = weeks[number].get("tasks", [])

                if saved_titles != [
                    item.task_title for item in items
                ]:
                    raise ValueError(
                        "Timeline and progress tracker are inconsistent"
                    )

            if len(grouped[old_week]) <= 1:
                raise ValueError(
                    "Moving this task would leave an empty week"
                )

            grouped[old_week].remove(task)
            grouped[target_week].append(task)

            for number, items in grouped.items():

                weeks[number]["tasks"] = [
                    item.task_title for item in items
                ]

                for index, item in enumerate(items):
                    item.week_number = number
                    item.task_index = index

            project.timeline = timeline

            result = {
                "success": True,
                "task_id": task.id,
                "task_title": task.task_title,
                "old_week": old_week,
                "new_week": target_week,
                "progress": calculate_progress(tasks)
            }

            db.commit()

            return result

        except Exception:
            db.rollback()
            raise