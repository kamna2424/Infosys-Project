import json

from models import ProjectIdea, ProjectTask, AgentLog
from agents.timeline_agent import TimelinePlan
from progress.routes import calculate_progress
from agents.feasibility_agent import FeasibilityReportSchema

class ChatbotUpdates:

    def apply_update(
        self, db, project_id, user_id,
        report_type, report, instruction="",
        related_reports=None
    ):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

        reports = {report_type: report}

        if related_reports is not None:

            if not isinstance(related_reports, dict):
                raise ValueError("Invalid related reports")

            if report_type in related_reports:
                raise ValueError("Duplicate primary report")

            reports.update(related_reports)

        supported_reports = {
            "timeline",
            "scope_report",
            "technology_stack_report",
            "risk_assessment",
            "feasibility_report",
        }

        try:

            # Validate all reports before saving.
            for name, content in reports.items():

                if name not in supported_reports:
                    raise ValueError(
                        f"Unsupported report type: {name}"
                    )

                if not isinstance(content, dict) or not content:
                    raise ValueError(
                        f"Invalid report: {name}"
                    )

                if name == "timeline":
                    TimelinePlan.model_validate(content)
                if name == "risk_assessment":

                    if content.get("status") != "success":
                        raise ValueError(
                            "Risk assessment generation failed"
                        )

                    if not content.get("identified_risks"):
                        raise ValueError(
                            "Risk assessment contains no risks"
                        )
                if name == "feasibility_report":
                    validated = FeasibilityReportSchema.model_validate(
                        content
                    )

                    if not 0 <= validated.feasibility_score <= 100:
                        raise ValueError("Invalid feasibility score")

            # Apply all changes in one transaction.
            for name, content in reports.items():

                if name == "timeline":

                    self.sync_revised_timeline(
                        db, project, content
                    )

                    agent_name = (
                        "Milestone & Timeline Planning Agent"
                    )

                elif name == "scope_report":

                    project.scope = content
                    agent_name = "Scope Definition Agent"

                elif name == "technology_stack_report":

                    project.technology_stack_report = content
                    project.technology_stack_status = "completed"

                    agent_name = "Technology Stack Agent"
                elif name == "feasibility_report":
                    project.feasibility_report = content
                    project.feasibility_score = content["feasibility_score"]
                    agent_name = "Feasibility Analysis Agent"
                elif name == "risk_assessment":

                    agent_name = "Risk Assessment Agent"   

                db.add(AgentLog(
                    project_idea_id=project.id,
                    agent_name=agent_name,
                    prompt_used=instruction,
                    thought_process="Confirmed chatbot revision",
                    response_payload=json.dumps(content)
                ))

            db.commit()

            return {
                "success": True,
                "report_type": report_type,
                "updated_reports": list(reports.keys())
            }

        except Exception:

            db.rollback()
            raise

    def sync_revised_timeline(self, db, project, timeline):

        TimelinePlan.model_validate(timeline)

        existing_tasks = db.query(ProjectTask).filter_by(
            project_id=project.id
        ).all()

        def normalize(title):
            return " ".join(title.split()).casefold()

        existing_by_title = {}

        for task in existing_tasks:
            key = normalize(task.task_title)

            if key in existing_by_title:
                raise ValueError(
                    "Duplicate existing task titles. "
                    "Manual review required."
                )

            existing_by_title[key] = task

        new_tasks = {}

        for week in timeline["weeks"]:

            for index, title in enumerate(week["tasks"]):

                key = normalize(title)

                if key in new_tasks:
                    raise ValueError(
                        "Duplicate task titles in revised timeline"
                    )

                new_tasks[key] = (
                    week["week_number"],
                    index,
                    title
                )

        for key, task in existing_by_title.items():

            if task.status == "completed" and key not in new_tasks:
                raise ValueError(
                    f"Cannot remove completed task: {task.task_title}"
                )

        # Temporarily move existing positions to avoid collisions.
        for index, task in enumerate(existing_tasks):
            task.task_index = -(index + 1)

        db.flush()

        for key, task in existing_by_title.items():

            if key not in new_tasks:
                db.delete(task)

        db.flush()

        for key, (week, index, title) in new_tasks.items():

            task = existing_by_title.get(key)

            if task is not None:

                task.week_number = week
                task.task_index = index
                task.task_title = title

            else:

                db.add(ProjectTask(
                    project_id=project.id,
                    week_number=week,
                    task_index=index,
                    task_title=title,
                    status="pending"
                ))

        project.timeline = timeline
        db.flush()

        tasks = db.query(ProjectTask).filter_by(
            project_id=project.id
        ).all()

        return calculate_progress(tasks)
