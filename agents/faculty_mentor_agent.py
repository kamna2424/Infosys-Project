"""Suggest mentoring actions using recorded project information."""


class FacultyMentorAgent:
    def suggest(self, student, projects):
        suggestions = []
        for project in projects:
            title = project["title"]
            latest = project.get("latest_update")
            if latest and latest.get("challenges") and latest["challenges"].strip().lower() not in (
                "none", "no", "n/a", "no challenges", "no blockers"
            ):
                suggestions.append({
                    "title": f"Discuss blockers in {title}",
                    "message": f"Let's review the challenges you reported for {title}: "
                               f"{latest['challenges'][:400]}. Bring a small example of the issue "
                               "to our next meeting so we can agree on a next step."
                })
            if project.get("health") in ("At risk", "Needs attention"):
                suggestions.append({
                    "title": f"Review the risk plan for {title}",
                    "message": f"Please review the recorded risks for {title} and propose one "
                               "mitigation and an owner for the highest priority risk."
                })
            pending = [task["title"] for task in project.get("tasks", [])
                       if task["status"] == "in_progress"]
            if pending:
                suggestions.append({
                    "title": f"Plan the next step for {title}",
                    "message": f"Please share your next step for {pending[0]} in {title}. "
                               "Break it into a small deliverable we can review together."
                })
            if not latest:
                suggestions.append({
                    "title": f"Request an update for {title}",
                    "message": f"Please submit a weekly update for {title} covering completed "
                               "work, pending tasks and any help you need."
                })
        if not suggestions:
            gaps = (student.get("skill_report") or {}).get("skill_gaps") or []
            message = (f"Let's discuss a learning plan for {', '.join(map(str, gaps[:3]))}."
                       if gaps else "Please share your current goals and any support you need "
                       "before our next mentoring meeting.")
            suggestions.append({"title": "Prepare for the next meeting", "message": message})
        return suggestions[:6]
