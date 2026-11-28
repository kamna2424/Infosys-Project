"""
Academic Project Mentorship Orchestrator
Coordinates the workflow from project intake & feasibility assessment
through blueprint formulation and faculty monitoring.
"""

from typing import Dict, Any
from .feasibility_agent import FeasibilityAgent
from .timeline_agent import TimelineAgent

class AgentOrchestrator:
    def __init__(self, mode: str = "local"):
        self.mode = mode
        self.feasibility_agent = FeasibilityAgent(mode=mode)
        self.timeline_agent = TimelineAgent()

    def create_timeline(self, project: Dict[str, Any]) -> Dict[str, Any]:
        """Create a validated week-by-week plan for an existing project."""
        return self.timeline_agent.generate_plan(
            project_title=project.get("title", "Academic Project"),
            idea_text=project.get("raw_description", ""),
            domain=project.get("domain", "General Computing"),
            feasibility_report=project.get("feasibility_report", {}),
            student_skills=project.get("student_skills", []),
        )

    def process_new_project_idea(
        self,
        idea_text: str,
        domain: str,
        student_profile: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Processes a newly submitted student project idea.
        Runs feasibility assessment and returns the encouraging kickoff package.
        """
        feasibility_result = self.feasibility_agent.evaluate_idea(
            idea_text=idea_text,
            domain=domain,
            student_profile=student_profile
        )

        return {
            "status": "evaluated",
            "welcome_banner": feasibility_result.get("welcome_banner", "Let's start working on it!"),
            "feasibility_score": feasibility_result.get("feasibility_score", 0),
            "feasibility_verdict": feasibility_result.get("feasibility_verdict", ""),
            "feasibility_report": feasibility_result
        }
