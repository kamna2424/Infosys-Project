
import json

from models import ProjectIdea, AgentLog
from agents.chatbot_pdf import ChatbotPDF

class ChatbotContext:

    def collect(self, db, project_id, user_id):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

        student = project.student

        context = {
            "title": project.title,
            "raw_description": project.raw_description,
            "domain": project.domain,
            "feasibility_score": project.feasibility_score,
            "feasibility_report": project.feasibility_report,
            "technology_stack_report": project.technology_stack_report,
            "scope": project.scope,
            "timeline": project.timeline,

           "student_skills": student.skills if student else [],
"skill_assessment": student.skill_report if student else {},

"scope_report": project.scope,
"skill_report": student.skill_report if student else {},
"skill_profile": student.skill_profile if student else {},
"degree": student.degree if student else "",
"department": student.department if student else "",
"semester": student.semester if student else "",
"interests": student.interests if student else [],
"student_name": student.name if student else "Student",

            "agent_outputs": {}
        }

        logs = (
            db.query(AgentLog)
            .filter_by(project_idea_id=project.id)
            .order_by(
                AgentLog.created_at.desc(),
                AgentLog.id.desc()
            )
            .all()
        )

        for log in logs:

            agent_name = log.agent_name
            if agent_name.startswith("Chatbot "):
                continue

            if agent_name in context["agent_outputs"]:
                continue

            try:
                payload = json.loads(
                    log.response_payload or "{}"
                )

                if payload:
                    context["agent_outputs"][agent_name] = payload

            except (TypeError, ValueError):
                continue
            
        context["risk_assessment"] = (
            context["agent_outputs"].get(
                "Risk Assessment Agent", {}
            )
        )

        context["uploaded_documents"] = ChatbotPDF().load_documents(
            user_id=user_id,
            project_id=project_id
        )

        return context
