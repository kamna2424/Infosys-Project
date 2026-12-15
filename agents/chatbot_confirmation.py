import json
import hashlib
from datetime import datetime, timedelta

from models import AgentLog, ProjectIdea
from agents.chatbot_updates import ChatbotUpdates
from agents.chatbot_progress import ChatbotProgress


class ChatbotConfirmation:

    PENDING = "Chatbot Pending Revision"

    ALLOWED_REPORTS = {
        "timeline": "timeline",
        "scope_report": "scope",
        "technology_stack_report": "technology_stack_report",
        "feasibility_report": "feasibility_report",
        "risk_assessment": None,
        "reopen_tasks": None,
    }

   

    def project_fingerprint(self, project):
        risk_logs = [
            log for log in project.agent_logs
            if log.agent_name == "Risk Assessment Agent"
        ]

        latest_risk = max(
            risk_logs,
            key=lambda log: log.id,
            default=None
        )

        snapshot = {
            "risk_assessment": (
                latest_risk.response_payload
                if latest_risk else None
            ),
            "title": project.title,
            "description": project.raw_description,
            "domain": project.domain,
            "feasibility_report": project.feasibility_report,
            "scope": project.scope,
            "timeline": project.timeline,
            "technology_stack": project.technology_stack_report,
            "student_skills": (
                project.student.skills
                if project.student else []
            ),
            "skill_report": (
                project.student.skill_report
                if project.student else {}
            ),
            "skill_profile": (
                project.student.skill_profile
                if project.student else {}
            ),
            "tasks": sorted(
                [
                    {
                        "id": task.id,
                        "title": task.task_title,
                        "week": task.week_number,
                        "status": task.status
                    }
                    for task in project.tasks
                ],
                key=lambda task: task["id"]
            )
        }

        return hashlib.sha256(
            json.dumps(
                snapshot,
                sort_keys=True,
                default=str
            ).encode()
        ).hexdigest()

    def create_pending(
        self, db, project_id, user_id,
        result, instruction
    ):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

        report_type = result["report_type"]
        report = result["report"]
        related_reports = result.get("related_reports", {})

        if not isinstance(related_reports, dict):
            raise ValueError("Invalid related reports")

        if report_type in related_reports:
            raise ValueError("Duplicate primary report")

        reports = {
            report_type: report,
            **related_reports
        }

        for name, content in reports.items():

            if name not in self.ALLOWED_REPORTS:
                raise ValueError(
                    f"Unsupported revision: {name}"
                )

            if not isinstance(content, dict) or not content:
                raise ValueError(
                    f"Invalid report: {name}"
                )

        try:

            previous = db.query(AgentLog).filter_by(
                project_idea_id=project_id,
                agent_name=self.PENDING
            ).all()

            for log in previous:
                log.agent_name = "Chatbot Cancelled Revision"

            pending = AgentLog(
                project_idea_id=project_id,
                agent_name=self.PENDING,
                prompt_used=instruction,
                response_payload=json.dumps({
                    "user_id": user_id,
                    "report_type": report_type,
                    "report": report,
                    "related_reports": related_reports,
                    "impact_analysis": result.get(
                        "impact_analysis", {}
                    ),
                    "project_fingerprint": (
                        self.project_fingerprint(project)
                    )
                })
            )

            db.add(pending)
            db.commit()
            db.refresh(pending)

            return pending.id

        except Exception:

            db.rollback()
            raise

    def resolve(
        self, db, project_id, user_id,
        confirmation_id, approved
    ):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

        pending = db.query(AgentLog).filter_by(
            id=confirmation_id,
            project_idea_id=project_id,
            agent_name=self.PENDING
        ).first()

        if not pending:
            raise ValueError(
                "No valid pending revision found"
            )

        payload = json.loads(pending.response_payload)

        if payload["user_id"] != user_id:
            raise ValueError("Unauthorized revision")

        if datetime.utcnow() - pending.created_at > timedelta(minutes=30):
            raise ValueError(
                "Revision expired. Please request it again."
            )

        if not approved:

            pending.agent_name = "Chatbot Cancelled Revision"
            db.commit()

            return {
                "success": True,
                "response": (
                    "Revision cancelled. "
                    "Your original project reports "
                    "remain unchanged."
                )
            }

        report_type = payload["report_type"]

        # Reject older previews that lack the full snapshot.
        if "project_fingerprint" not in payload:
            raise ValueError(
                "This revision uses an older confirmation "
                "format. Please request it again."
            )

        # Protect against changes made after preview creation.
        if payload["project_fingerprint"] != self.project_fingerprint(
            project
        ):
            raise ValueError(
                "Your project information or task progress "
                "has changed since this revision was prepared. "
                "Please request a new revision."
            )

        try:

            pending.agent_name = "Chatbot Confirmed Revision"
            if report_type == "reopen_tasks":

                task_ids = payload["report"].get("task_ids", [])

                if not isinstance(task_ids, list) or not task_ids:
                    raise ValueError("No valid tasks selected")

                result = ChatbotProgress().reopen_tasks(
                    db=db,
                    project_id=project_id,
                    user_id=user_id,
                    task_ids=task_ids
                )

                titles = result["reopened_tasks"]

                return {
                    "success": True,
                    "progress_updated": True,
                    "response": (
                        "The following tasks are now pending:\n\n"
                        + "\n".join(f"- {title}" for title in titles)
                        + "\n\nOverall project progress: "
                        + str(
                            result["progress"]["completion_percentage"]
                        )
                        + "%."
                    )
                }

            update_result = ChatbotUpdates().apply_update(
                db=db,
                project_id=project_id,
                user_id=user_id,
                report_type=report_type,
                report=payload["report"],
                instruction=pending.prompt_used or "",
                related_reports=payload.get(
                    "related_reports", {}
                )
            )

        except Exception:

            db.rollback()
            raise

        updated_reports = update_result.get(
            "updated_reports", [report_type]
        )

        display_names = {
            "timeline": "Timeline",
            "scope_report": "Project Scope",
            "technology_stack_report": "Technology Stack",
            "feasibility_report": "Feasibility Assessment",
            "risk_assessment": "Risk Assessment"
        }

        names = [
            display_names.get(name, name)
            for name in updated_reports
        ]

        if "timeline" in updated_reports:
            names.append("Progress Tracker")

        return {
            "success": True,
            "report_updated": True,
            "report_type": report_type,
            "updated_reports": updated_reports,
            "response": (
                "Revision confirmed and saved successfully.\n\n"
                "Updated components:\n"
                + "\n".join(
                    f"- {name}" for name in names
                )
            )
        }