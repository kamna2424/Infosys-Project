"""Record dashboard activity alongside chatbot changes."""

from models import ChatbotActivity


def record_chatbot_activity(db, project_id, user_id, kind, summary):
    db.add(ChatbotActivity(
        project_id=project_id,
        student_id=user_id,
        kind=kind,
        summary=summary[:500],
    ))
