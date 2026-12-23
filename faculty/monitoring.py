"""Build faculty monitoring summaries from saved project records."""

import json

from models import AgentLog


def _excerpt(value, limit=240):
    text = " ".join((value or "").split())
    return text if len(text) <= limit else text[:limit].rstrip() + "…"


def _has_blocker(value):
    return (value or "").strip().casefold().rstrip(".") not in {
        "", "none", "no", "n/a", "no challenges", "no blockers"
    }


def build_monitoring_projects(db, projects):
    """Use recorded tasks, weekly updates and the latest saved risk report."""
    project_ids = [project.id for project in projects]
    if not project_ids:
        return []
    logs = db.query(AgentLog).filter(
        AgentLog.project_idea_id.in_(project_ids),
        AgentLog.agent_name == "Risk Assessment Agent"
    ).order_by(AgentLog.created_at.desc(), AgentLog.id.desc()).all()
    risks = {}
    for log in logs:
        if log.project_idea_id not in risks:
            try:
                payload = json.loads(log.response_payload or "{}")
            except (TypeError, ValueError):
                payload = {}
            risks[log.project_idea_id] = payload if isinstance(payload, dict) else {}

    result = []
    for project in projects:
        tasks = sorted(project.tasks, key=lambda task: (task.week_number, task.task_index))
        counts = {"completed": 0, "in_progress": 0, "pending": 0, "total": len(tasks)}
        task_rows = []
        for task in tasks:
            status = (task.status or "").strip().lower().replace(" ", "_")
            if status not in ("completed", "in_progress"):
                status = "pending"
            counts[status] += 1
            task_rows.append({
                "title": task.task_title, "week": task.week_number, "status": status,
                "completed_at": task.completed_at.isoformat() if task.completed_at else None,
            })
        percent = round(100 * counts["completed"] / counts["total"], 1) if tasks else None
        updates = sorted(
            project.progress_updates,
            key=lambda update: (update.created_at is not None, str(update.created_at or ""), update.id),
            reverse=True,
        )
        latest = updates[0] if updates else None
        # Chatbot changes are saved as task statuses. Keep these live weekly
        # summaries separate from student-submitted reflections.
        weeks = {}
        for task in task_rows:
            week = weeks.setdefault(task["week"], {
                "week": task["week"], "counts": {"completed": 0, "in_progress": 0, "pending": 0},
                "tasks": [], "reports": [],
            })
            week["tasks"].append(task)
            week["counts"][task["status"]] += 1
        for update in updates:
            week = weeks.setdefault(update.week_number, {
                "week": update.week_number, "counts": {"completed": 0, "in_progress": 0, "pending": 0},
                "tasks": [], "reports": [],
            })
            week["reports"].append({
                "completed": update.completed_summary or "", "pending": update.pending_summary or "",
                "challenges": update.challenges or "", "comments": update.student_comments or "",
                "recorded_at": update.created_at.isoformat() if update.created_at else None,
            })
        risk = risks.get(project.id, {})
        risk_level = str(risk.get("overall_risk_level") or "").strip().title()
        if risk_level in ("High", "Critical"):
            health = "At risk"
        elif risk_level == "Medium" or (latest and _has_blocker(latest.challenges)):
            health = "Needs attention"
        elif not tasks:
            health = "No tracking"
        else:
            health = "On track"

        summary = []
        if tasks:
            summary.append(f"{counts['completed']} of {counts['total']} tasks are complete; "
                           f"{counts['in_progress']} are in progress.")
        else:
            summary.append("No timeline task records are available.")
        if latest:
            if latest.completed_summary:
                summary.append(f"Week {latest.week_number} update: {_excerpt(latest.completed_summary)}")
            if _has_blocker(latest.challenges):
                summary.append(f"Reported challenges: {_excerpt(latest.challenges)}")
        else:
            summary.append("No weekly update has been submitted.")
        if risk_level:
            summary.append(f"Latest recorded risk level: {risk_level}.")
        else:
            summary.append("No risk assessment is recorded.")

        result.append({
            "id": project.id,
            "title": project.title,
            "domain": project.domain,
            "description": project.raw_description or "",
            "feasibility_score": project.feasibility_score,
            "status": project.status,
            "scope": project.scope or {},
            "technology_stack": project.technology_stack_report or {},
            "student_name": project.student.name if project.student else "Student",
            "department": project.student.department if project.student else "",
            "health": health,
            "completion_percentage": percent,
            "task_counts": counts,
            "tasks": task_rows,
            "risk_level": risk_level or None,
            "risk_summary": _excerpt(risk.get("risk_summary"), 500),
            "latest_update": {
                "week": latest.week_number,
                "completed": latest.completed_summary or "",
                "pending": latest.pending_summary or "",
                "challenges": latest.challenges or "",
                "recorded_at": latest.created_at.isoformat() if latest.created_at else None,
            } if latest else None,
            "weekly_updates": [{
                "week": update.week_number,
                "completed": update.completed_summary or "",
                "pending": update.pending_summary or "",
                "challenges": update.challenges or "",
                "comments": update.student_comments or "",
                "recorded_at": update.created_at.isoformat() if update.created_at else None,
            } for update in updates],
            "weekly_progress": [weeks[number] for number in sorted(weeks)],
            "mentor_summary": " ".join(summary),
        })
    return result
