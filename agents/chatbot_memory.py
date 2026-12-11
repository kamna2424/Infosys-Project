
from models import ChatMessage, ProjectIdea


class ChatbotMemory:

    def verify_project(self, db, project_id, user_id):

        project = db.query(ProjectIdea).filter_by(
            id=project_id,
            user_id=user_id
        ).first()

        if not project:
            raise ValueError("Project not found")

    def save_conversation(
        self, db, project_id, user_id, question, response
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
                "role": message.role,
                "content": message.content
            }
            for message in messages
        ]
