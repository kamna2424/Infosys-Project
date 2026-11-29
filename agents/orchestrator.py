
"""
Academic Project Mentorship Orchestrator
Coordinates feasibility assessment and technology
stack recommendation.
"""

from typing import Dict, Any
from .feasibility_agent import FeasibilityAgent
from .technology_stack_agent import TechnologyStackAgent


class AgentOrchestrator:

    def __init__(self, mode: str = "local"):
        self.mode = mode
        self.feasibility_agent = FeasibilityAgent(mode=mode)

        self.technology_stack_agent = None

    def process_new_project_idea(
        self,
        idea_text: str,
        domain: str,
        student_profile: Dict[str, Any]
    ) -> Dict[str, Any]:

        # Agent 1: Feasibility Analysis
        feasibility_result = self.feasibility_agent.evaluate_idea(
            idea_text=idea_text,
            domain=domain,
            student_profile=student_profile
        )

        # Agent 3: Technology Stack Recommendation
        technology_result = {}
        technology_status = "not_started"

        try:
            if self.technology_stack_agent is None:
                self.technology_stack_agent = TechnologyStackAgent(
                    mode="gemini"
                )

            technology_result = (
                self.technology_stack_agent.recommend_stack(
                    idea_text=idea_text,
                    domain=domain,
                    student_profile=student_profile,
                    feasibility_report=feasibility_result,
                    scope_report={}
                )
            )

            technology_status = "completed"

        except Exception as e:
            print("Technology Stack Agent failed:", type(e).__name__)
            technology_status = "failed"

        # Combined agent output
        return {
            "status": "evaluated",
            "welcome_banner": feasibility_result.get(
                "welcome_banner",
                "Let's start working on it!"
            ),
            "feasibility_score": feasibility_result.get(
                "feasibility_score", 0
            ),
            "feasibility_verdict": feasibility_result.get(
                "feasibility_verdict", ""
            ),
            "feasibility_report": feasibility_result,
            "technology_stack_status": technology_status,
            "technology_stack_report": technology_result
        }
