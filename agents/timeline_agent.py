"""Gemini-powered academic project timeline planner."""

import json
import os
from typing import Any, Dict, List

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field, model_validator

load_dotenv()


FALLBACK_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
)


class WeekPlan(BaseModel):
    week_number: int = Field(ge=1, le=16)
    title: str = Field(min_length=3, max_length=120)
    tasks: List[str] = Field(min_length=1)
    duration_days: int = Field(ge=1, le=7)
    dependencies: List[int] = Field(default_factory=list)
    deliverables: List[str] = Field(min_length=1)


class TimelinePlan(BaseModel):
    project_title: str
    duration_weeks: int = Field(ge=4, le=16)
    summary: str
    assumptions: List[str] = Field(default_factory=list)
    weeks: List[WeekPlan]

    @model_validator(mode="after")
    def validate_week_sequence(self):
        numbers = [week.week_number for week in self.weeks]
        if numbers != list(range(1, self.duration_weeks + 1)):
            raise ValueError("Plan must contain one entry for each week in sequence.")

        for week in self.weeks:
            if any(dependency < 1 or dependency >= week.week_number for dependency in week.dependencies):
                raise ValueError("Dependencies must refer to an earlier week.")
        return self


class TimelineAgent:
    """Generate a validated plan from the project's saved agent results."""

    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY")
        self.model = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

    def _candidate_models(self) -> List[str]:
        """Try known fast fallbacks and then the configured model, without duplicates."""
        candidates: List[str] = []
        if self.model and self.model not in ("gemini-3.8-flash", "gemini-3.7-flash"):
            candidates.append(self.model)
        candidates.extend(FALLBACK_MODELS)
        if self.model and self.model not in candidates:
            candidates.append(self.model)
        return candidates

    @staticmethod
    def _selected_fields(report: Any, fields: tuple[str, ...]) -> Dict[str, Any]:
        if not isinstance(report, dict):
            return {}
        return {key: report[key] for key in fields if key in report and report[key] not in (None, "", [], {})}

    @staticmethod
    def _clean_skills(skills: Any) -> List[str]:
        if not isinstance(skills, list):
            return []
        cleaned: List[str] = []
        seen = set()
        for skill in skills:
            if not isinstance(skill, str):
                continue
            value = skill.strip()
            if value and value.casefold() not in seen:
                cleaned.append(value)
                seen.add(value.casefold())
        return cleaned

    def generate_plan(
        self,
        project_title: str,
        idea_text: str,
        domain: str,
        feasibility_report: dict | None = None,
        student_skills: list[str] | None = None,
        skill_report: dict | None = None,
        scope_report: dict | None = None,
        technology_stack_report: dict | None = None,
        feasibility_score: int | None = None,
        revision_instruction: str | None = None,
        existing_timeline: dict | None = None,
        completed_tasks: list | None = None,
    ) -> dict:
        title = (project_title or "Academic Project").strip() or "Academic Project"
        idea = (idea_text or "").strip()
        domain = (domain or "General Computing").strip()
        if not idea:
            raise ValueError("A project description is required to create a timeline.")
        if not self.api_key:
            raise ValueError("Gemini API key is missing. Add GEMINI_API_KEY to your .env file.")

        feasibility = self._selected_fields(
            feasibility_report,
            (
                "feasibility_verdict",
                "problem_formulation",
                "timeline_recommendation",
                "key_assumptions_and_constraints",
                "recommended_skills_to_learn",
                "matched_skills",
            ),
        )
        if feasibility_score is not None:
            feasibility["feasibility_score"] = feasibility_score

        scope = self._selected_fields(
            scope_report,
            (
                "problem_statement",
                "objectives",
                "project_scope",
                "in_scope",
                "out_of_scope",
                "functional_requirements",
                "non_functional_requirements",
                "assumptions",
                "limitations",
                "expected_outcomes",
            ),
        )
        technology_stack = self._selected_fields(
            technology_stack_report,
            (
                "project_summary",
                "recommended_stack",
                "matched_skills",
                "skill_gaps",
                "learning_resources",
                "compatibility_notes",
                "estimated_complexity",
                "overall_reasoning",
            ),
        )
        skills = self._clean_skills(student_skills)
        skill_analysis = self._selected_fields(
            skill_report,
            (
                "readiness_score",
                "readiness_level",
                "executive_summary",
                "category_breakdown",
                "core_strengths",
                "skill_gaps",
                "recommended_next_skills",
                "suitable_project_domains",
                "action_plan",
            ),
        )

        agent_context = {
            "feasibility_agent": feasibility or "No saved feasibility report was provided.",
            "scope_definition_agent": scope or "No saved scope report was provided.",
            "technology_stack_agent": technology_stack or "No saved technology stack report was provided.",
            "skill_analysis_agent": skill_analysis or "No saved skill analysis report was provided.",
            "student_registered_skills": skills,
        }
        prompt = f"""
You are an academic project planning agent. Build one realistic, project-specific
execution plan using the project details and the available results from the
Feasibility, Scope Definition, Technology Stack, and Skill Analysis agents.

Project title: {title}
Academic domain: {domain}
Student's project idea: {idea}
Agent results and student skills (JSON):
{json.dumps(agent_context, ensure_ascii=False, default=str)}

Planning rules:
- Use every available agent result. Keep the plan consistent with feasibility,
  scope boundaries, recommended stack, skill gaps, and student readiness.
- Some reports may be unavailable. Do not invent their findings; use the
  available information and state material assumptions in the plan.
- Choose 4–16 weeks based on scope, difficulty, dependencies, feasibility,
  technology learning effort, and data or hardware needs. Use 4–6 weeks for a
  small focused project, 7–10 for moderate scope, and 11–16 only for complex work.
- Return exactly duration_weeks sequential weeks numbered 1 through N.
- Give each week specific tasks and concrete deliverables; include estimated
  work days (1–7), prerequisite week numbers, and no filler weeks.
- Introduce required skill gaps early and schedule work in a sensible sequence.
- Cover research and scope, design, implementation, integration, testing,
  evaluation, documentation, and presentation as appropriate to this project.
- Dependencies must point only to earlier weeks. Use [] when there is no dependency.
- Include an assumption that the student and faculty mentor should align the plan
  with the actual academic calendar. Do not invent dates or personal details.
- Do not include hidden reasoning. Return only data matching the requested schema.
"""
        # Optional chatbot-driven timeline revision
        if revision_instruction:
            revision_context = {
                "existing_timeline": existing_timeline or {},
                "student_request": revision_instruction,
                "completed_tasks": completed_tasks or []
            }

            prompt += """

TIMELINE REVISION MODE:

Revise the existing project timeline according to
the student's requested changes.

Rules:
- Apply the requested changes accurately.
- If a specific duration is requested, use it
  within the supported range of 4 to 16 weeks.
- Treat completed tasks as immutable historical records.
- Preserve every completed task title exactly as provided.
- Never rename, paraphrase, replace or remove completed tasks.
- Preserve completed tasks even if their technologies
  differ from the current technology stack.
- Apply technology changes only to pending and future tasks.
- If completed work needs to be redone, create a separate
  pending task.
- Preserve unrelated tasks wherever possible.
- Explicitly requested project duration takes precedence
  over default duration recommendations.
- Do not reintroduce tasks explicitly removed
  by the student.
- Adjust dependencies and deliverables accordingly.
- Maintain consistency with the project scope
  and technology stack.
- Do not modify other agent reports.
- Return the complete revised timeline using
  the existing TimelinePlan schema.

Revision context:
""" + json.dumps(
                revision_context,
                ensure_ascii=False,
                default=str
            )
        client = genai.Client(
            api_key=self.api_key,
            http_options=types.HttpOptions(
                retry_options=types.HttpRetryOptions(attempts=1),
                timeout=25000,
            ),
        )
        errors = []
        for model_name in self._candidate_models():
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
            except Exception as error:
                errors.append(f"{model_name}: {error}")

        raise ValueError(
            "Timeline generation failed with all configured Gemini models. "
            + " | ".join(errors)
        )
