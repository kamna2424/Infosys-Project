
import json
from datetime import datetime, timedelta
from models import ChatMessage, ProjectIdea, AgentLog


class ChatbotMemory:

    def verify_project(self, db, project_id, user_id):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

    def save_conversation(
        self, db, project_id, user_id,
        question, response, actions=None
    ):

        self.verify_project(db, project_id, user_id)

        student_message = ChatMessage(
            project_idea_id=project_id,
            user_id=user_id,
            role="student",
            content=question
        )

        assistant_message = ChatMessage(
            project_idea_id=project_id,
            user_id=user_id,
            role="assistant",
            content=response
        )

        try:
            db.add_all([
                student_message,
                assistant_message
            ])

            db.flush()

            if actions:
                db.add(AgentLog(
                    project_idea_id=project_id,
                    agent_name="Chatbot Message Actions",
                    response_payload=json.dumps({
                        "message_id": assistant_message.id,
                        "user_id": user_id,
                        "actions": actions
                    })
                ))

            db.commit()

        except Exception:
            db.rollback()
            raise

    def load_history(
        self, db, project_id, user_id, limit=20
    ):

        self.verify_project(db, project_id, user_id)

        messages = (
            db.query(ChatMessage)
            .filter_by(
                project_idea_id=project_id,
                user_id=user_id
            )
            .order_by(ChatMessage.id.desc())
            .limit(limit)
            .all()
        )

        messages.reverse()

        return [
            {
                "id": message.id,
                "role": message.role,
                "content": message.content
            }
            for message in messages
        ]
    
    def load_saved_actions(self, db, project_id, user_id):

        self.verify_project(db, project_id, user_id)

        logs = (
            db.query(AgentLog)
            .filter_by(project_idea_id=project_id)
            .order_by(AgentLog.id.desc())
            .all()
        )

        actions = []
        seen_documents = set()

        for log in logs:

            name = log.agent_name or ""

            try:
                payload = json.loads(
                    log.response_payload or "{}"
                )
            except (ValueError, TypeError):
                continue

            if not isinstance(payload, dict):
                continue

            if name.startswith(
                "Documentation Generation Agent:"
            ):

                doc_type = payload.get("document_type")

                if doc_type not in {
                    "synopsis",
                    "methodology",
                    "progress_report"
                }:
                    continue

                if doc_type in seen_documents:
                    continue

                if not payload.get("content_markdown"):
                    continue

                seen_documents.add(doc_type)

                actions.append({
                    "response": (
                        "Saved " +
                        doc_type.replace("_", " ")
                    ),
                    "document": payload,
                    "document_type": doc_type,
                    "pdf_url": (
                        f"/api/project/{project_id}/"
                        f"documentation/{doc_type}/pdf"
                    )
                })

            elif name == "Chatbot Pending Revision":

                if payload.get("user_id") != user_id:
                    continue

                if not log.created_at:
                    continue

                if (
                    datetime.utcnow() - log.created_at
                    > timedelta(minutes=30)
                ):
                    continue

                actions.append({
                    "response": "Pending project revision",
                    "requires_confirmation": True,
                    "confirmation_id": log.id,
                    "report_type": payload.get("report_type"),
                    "preview": payload.get("report")
                })

        return actions[::-1]
    
    def load_message_actions(self, db, project_id, user_id):

        self.verify_project(db, project_id, user_id)

        logs = db.query(AgentLog).filter_by(
            project_idea_id=project_id,
            agent_name="Chatbot Message Actions"
        ).all()

        message_actions = {}

        for log in logs:

            try:
                payload = json.loads(log.response_payload)

                if payload.get("user_id") != user_id:
                    continue

                actions = payload.get("actions", {})
                message_id = payload.get("message_id")

                if actions.get("requires_confirmation"):

                    revision = db.query(AgentLog).filter_by(
                        id=actions.get("confirmation_id"),
                        project_idea_id=project_id
                    ).first()

                    status = "Revision unavailable"

                    if revision:

                        if revision.agent_name == "Chatbot Confirmed Revision":
                            status = "Revision confirmed and saved successfully."

                        elif revision.agent_name == "Chatbot Cancelled Revision":
                            status = "Revision cancelled."

                        elif revision.agent_name == "Chatbot Pending Revision":

                            if (
                                revision.created_at
                                and datetime.utcnow() - revision.created_at
                                <= timedelta(minutes=30)
                            ):
                                status = None
                            else:
                                status = "Revision expired."

                    if status:
                        actions["requires_confirmation"] = False
                        actions["revision_status"] = status

                message_actions[message_id] = actions

            except (ValueError, TypeError, AttributeError):
                continue

        return message_actions


