"""
Academic Project Mentorship Orchestrator

Coordinates the workflow from project intake and feasibility
assessment through project scope definition.
"""

from typing import Dict, Any

from .feasibility_agent import FeasibilityAgent
from .scope_definition_agent import ScopeDefinitionAgent


class AgentOrchestrator:

    def __init__(self, mode: str = "local"):

        self.mode = mode

        # Initialize Feasibility Agent
        self.feasibility_agent = FeasibilityAgent(mode=mode)

        # Initialize Scope Definition Agent
        self.scope_definition_agent = ScopeDefinitionAgent(mode=mode)

    def process_new_project_idea(
        self,
        idea_text: str,
        domain: str,
        student_profile: Dict[str, Any]
    ) -> Dict[str, Any]:

        """
        Processes a newly submitted student project idea.

        Workflow:
        1. Feasibility assessment
        2. Project scope definition
        3. Return combined project analysis
        """

        # -----------------------------------------
        # STEP 1: FEASIBILITY ASSESSMENT
        # -----------------------------------------

        feasibility_result = self.feasibility_agent.evaluate_idea(
            idea_text=idea_text,
            domain=domain,
            student_profile=student_profile
        )

        # -----------------------------------------
        # STEP 2: SCOPE DEFINITION
        # -----------------------------------------

        scope_result = None
        scope_error = None

        try:

            scope_result = self.scope_definition_agent.define_scope(
                idea_text=idea_text,
                domain=domain,
                student_profile=student_profile,
                feasibility_report=feasibility_result
            )

        except Exception as exc:

            # Preserve feasibility results if scope generation fails.
            print(
                "Scope Definition Agent failed. "
                f"Error type: {type(exc).__name__}"
            )

            scope_error = (
                "Project scope generation is temporarily unavailable."
            )

        # -----------------------------------------
        # STEP 3: COMBINED RESPONSE
        # -----------------------------------------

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

            # Original feasibility report
            "feasibility_report": feasibility_result,

            # New scope definition report
            "scope_definition_report": scope_result,

            # Scope generation status
            "scope_definition_status": (
                "completed" if scope_result else "failed"
            ),

            "scope_definition_error": scope_error
        }