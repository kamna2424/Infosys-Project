"""
Academic Project Mentorship Orchestrator
Coordinates the workflow across Feasibility, Scope Definition, Timeline,
and Skill Assessment Hub agents on a compatible common ground without modifying
the specialized agent implementations.
"""

import os
from typing import Dict, Any, List

from google import genai
from google.genai import types

from .feasibility_agent import FeasibilityAgent
from .technology_stack_agent import TechnologyStackAgent
from .timeline_agent import TimelineAgent, TimelinePlan
from .skill_analysis_agent import SkillAnalysisAgent

FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]


class AgentOrchestrator:
    def __init__(self, mode: str = "local"):
        self.mode = mode
        self.feasibility_agent = FeasibilityAgent(mode=mode)
        self.timeline_agent = TimelineAgent()
        self.skill_analysis_agent = SkillAnalysisAgent()
        self.technology_stack_agent = None
    def _build_fast_client(self, api_key: str) -> genai.Client:
        return genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                retry_options=types.HttpRetryOptions(attempts=1),
                timeout=25000,
            ),
        )

    def _candidate_models(self, preferred: str | None = None) -> List[str]:
        ordered = []
        if preferred and preferred not in ("gemini-3.8-flash", "gemini-3.7-flash"):
            ordered.append(preferred)
        ordered.extend(FALLBACK_MODELS)
        if preferred and preferred not in ordered:
            ordered.append(preferred)
        return ordered

    def analyze_skills(
        self,
        student_profile: Dict[str, Any],
        skill_profile: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Generate a structured Skill Assessment Hub report for a student."""
        return self.skill_analysis_agent.analyze_skills(
            student_profile=student_profile,
            skill_profile=skill_profile,
        )

    def create_timeline(self, project: Dict[str, Any]) -> Dict[str, Any]:
        """Create a validated week-by-week plan using TimelineAgent's schema and key without modifying timeline_agent.py."""
        title = (project.get("title") or "Academic Project").strip() or "Academic Project"
        idea = (project.get("raw_description") or "").strip()
        domain = (project.get("domain") or "General Computing").strip()

        if not idea:
            raise ValueError("A project description is required to create a timeline.")

        api_key = self.timeline_agent.api_key or os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise ValueError("Gemini API key is missing. Add GEMINI_API_KEY to your .env file.")

        report = project.get("feasibility_report")
        if not isinstance(report, dict):
            report = {}

        raw_skills = project.get("student_skills") or []
        registered_skills = []
        seen = set()
        for skill in raw_skills:
            if isinstance(skill, str):
                cleaned = skill.strip()
                if cleaned and cleaned.casefold() not in seen:
                    registered_skills.append(cleaned)
                    seen.add(cleaned.casefold())

        relevant_context = {
            "problem_formulation": report.get("problem_formulation", ""),
            "timeline_recommendation": report.get("timeline_recommendation", ""),
            "key_assumptions_and_constraints": report.get("key_assumptions_and_constraints", []),
            "recommended_skills_to_learn": report.get("recommended_skills_to_learn", []),
            "student_registered_skills": registered_skills,
        }

        prompt = f"""
You are an academic project planning agent. Create a realistic,
project-specific execution plan.

Project title: {title}
Academic domain: {domain}
Student's project idea: {idea}
Student's registered skills: {registered_skills}
Relevant feasibility context: {relevant_context}

Requirements:
- Choose a realistic project duration from 4 to 16 weeks based on the project's
  scope, technical difficulty, dependencies, data or hardware needs, and the
  feasibility context. Do not default to 16 weeks for every project.
- As a guide, use 4-6 weeks for a small and focused project, 7-10 weeks for a
  moderate project with several components, and 11-16 weeks for a complex
  project with substantial research, custom models, hardware, or integrations.
- Return exactly duration_weeks sequential weeks numbered from 1 through
  duration_weeks. Do not add filler weeks.
- Make each week's title, tasks, and deliverables specific to this project.
- Build on the student's registered skills, introduce missing skills early,
  and place tasks in a sensible learning sequence. If the skill list is empty,
  state that the plan assumes a beginner skill level.
- Move from scope and research through design, development, integration,
  testing, evaluation, documentation, and presentation.
- Every week must include actionable tasks, estimated work days (1 to 7),
  prerequisite week numbers (referring only to earlier weeks, or [] if none),
  and concrete deliverables.
- Include assumptions, including adjusting to the actual academic calendar.
- Do not invent calendar dates or student personal details.
"""

        client = self._build_fast_client(api_key)
        last_error = None
        for model_name in self._candidate_models(self.timeline_agent.model):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=TimelinePlan,
                    ),
                )
                output_text = getattr(response, "text", None)
                if not output_text:
                    raise ValueError("Gemini returned an empty timeline.")

                plan = TimelinePlan.model_validate_json(output_text)
                plan.project_title = title
                result = plan.model_dump()
                result["generated_by"] = "Gemini"
                result["model"] = model_name
                return result
            except Exception as err:
                last_error = err

        raise ValueError(f"Unable to generate timeline via Gemini: {last_error}")

    def create_scope(
        self,
        project: Dict[str, Any],
        student_skills: List[str] | None = None,
    ) -> Dict[str, Any]:
        """Adapt project & feasibility data to scope_definition_agent without modifying it."""
        from . import scope_definition_agent as sda

        feasibility = project.get("feasibility_report") or {}
        if not isinstance(feasibility, dict):
            feasibility = {}

        skills_list = student_skills if isinstance(student_skills, list) else []
        skills_text = ", ".join(s.strip() for s in skills_list if isinstance(s, str) and s.strip())
        if not skills_text:
            skills_text = "General software engineering fundamentals"

        constraints = feasibility.get("key_assumptions_and_constraints", [])
        feasibility_summary = (
            f"Feasibility Score: {project.get('feasibility_score', 0)}% "
            f"({feasibility.get('feasibility_verdict', 'Reviewed')}). "
            f"Problem Formulation: {feasibility.get('problem_formulation', project.get('raw_description', ''))} "
            f"Constraints: {'; '.join(constraints) if isinstance(constraints, list) else ''}"
        ).strip()

        student_data = {
            "project_idea": project.get("title", "Academic Project"),
            "project_description": project.get("raw_description", ""),
            "technical_skills": skills_text,
            "project_duration": feasibility.get(
                "timeline_recommendation",
                "12 - 16 Weeks (Typical Capstone Semester)",
            ),
            "feasibility_analysis": feasibility_summary,
        }

        prompt = sda.create_scope_prompt(student_data)
        api_key = getattr(sda, "api_key", None) or os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise ValueError("Gemini API key is missing. Add GEMINI_API_KEY to your .env file.")

        client = self._build_fast_client(api_key)
        last_error = None
        for model_name in self._candidate_models(os.getenv("GEMINI_MODEL")):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=sda.ProjectScope,
                    ),
                )
                output_text = getattr(response, "text", None)
                if not output_text:
                    raise ValueError("Scope Definition Agent returned an empty response.")

                scope_data = sda.validate_scope(output_text)
                result = scope_data.model_dump()
                result["generated_by"] = f"Scope Definition Agent ({model_name})"
                return result
            except Exception as err:
                last_error = err

        raise ValueError(f"Scope Definition Agent failed: {last_error}")
    def create_technology_stack(
        self,
        idea_text: str,
        domain: str,
        student_profile: Dict[str, Any],
        feasibility_report=None,
        scope_report=None
    ) -> Dict[str, Any]:

        if self.technology_stack_agent is None:
            self.technology_stack_agent = TechnologyStackAgent(
                mode="gemini"
            )

        return self.technology_stack_agent.recommend_stack(
            idea_text=idea_text,
            domain=domain,
            student_profile=student_profile,
            feasibility_report=feasibility_report or {},
            scope_report=scope_report or {}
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
