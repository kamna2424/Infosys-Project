"""Gemini-powered academic project timeline planner."""

import os
from typing import List

from dotenv import load_dotenv
from google import genai
from pydantic import BaseModel, Field, model_validator

load_dotenv()


class WeekPlan(BaseModel):
    week_number: int = Field(ge=1, le=16)
    title: str = Field(min_length=3, max_length=120)
    tasks: List[str] = Field(min_length=1)
    duration_days: int = Field(ge=1, le=7)
    dependencies: List[int] = Field(default_factory=list)
    deliverables: List[str] = Field(min_length=1)


class TimelinePlan(BaseModel):
    project_title: str
    duration_weeks: int = Field(
        ge=4,
        le=16,
        description="Number of weeks selected for this project's scope and difficulty.",
    )
    summary: str
    assumptions: List[str] = Field(default_factory=list)
    weeks: List[WeekPlan]

    @model_validator(mode="after")
    def validate_week_sequence(self):
        numbers = [week.week_number for week in self.weeks]

        if numbers != list(range(1, self.duration_weeks + 1)):
            raise ValueError(
                "Plan must contain one entry for each week in sequence."
            )

        for week in self.weeks:
            if any(
                dependency < 1 or dependency >= week.week_number
                for dependency in week.dependencies
            ):
                raise ValueError(
                    "Dependencies must refer to an earlier week."
                )

        return self


class TimelineAgent:
    """Asks Gemini to plan the project and validates its structured response."""

    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY")
        self.model = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

    def generate_plan(
        self,
        project_title: str,
        idea_text: str,
        domain: str,
        feasibility_report: dict | None = None,
        student_skills: list[str] | None = None,
    ) -> dict:
        title = (project_title or "Academic Project").strip()
        idea = (idea_text or "").strip()
        domain = (domain or "General Computing").strip()

        if not title:
            title = "Academic Project"

        if not idea:
            raise ValueError(
                "A project description is required to create a timeline."
            )

        if not self.api_key:
            raise ValueError(
                "Gemini API key is missing. Add GEMINI_API_KEY to your .env file."
            )

        report = (
            feasibility_report
            if isinstance(feasibility_report, dict)
            else {}
        )

        raw_skills = student_skills if isinstance(student_skills, list) else []
        registered_skills = []
        seen_skills = set()
        for skill in raw_skills:
            if not isinstance(skill, str):
                continue
            cleaned_skill = skill.strip()
            normalized_skill = cleaned_skill.casefold()
            if cleaned_skill and normalized_skill not in seen_skills:
                registered_skills.append(cleaned_skill)
                seen_skills.add(normalized_skill)

        # Send planning-relevant context only, not internal reasoning traces.
        relevant_context = {
            "problem_formulation": report.get("problem_formulation", ""),
            "timeline_recommendation": report.get("timeline_recommendation", ""),
            "key_assumptions_and_constraints": report.get(
                "key_assumptions_and_constraints", []
            ),
            "recommended_skills_to_learn": report.get(
                "recommended_skills_to_learn", []
            ),
            "student_assessed_skills": registered_skills,
        }

        prompt = f"""
You are an academic project planning agent. Create a realistic,
project-specific execution plan.

Project title: {title}
Academic domain: {domain}
Student's project idea: {idea}
Student's assessed skill profile: {registered_skills}
Relevant feasibility context: {relevant_context}

Requirements:
- Choose a realistic project duration from 4 to 16 weeks based on the project's
  scope, technical difficulty, dependencies, data or hardware needs, and the
  feasibility context. Do not default to 16 weeks for every project.
- As a guide, use 4-6 weeks for a small and focused project, 7-10 weeks for a
  moderate project with several components, and 11-16 weeks for a complex
  project with substantial research, custom models, hardware, or integrations.
- Treat any timeline recommendation in the feasibility context as guidance;
  choose the duration that fits the actual project description and constraints.
- Return exactly duration_weeks sequential weeks numbered from 1 through
  duration_weeks. Do not add filler weeks.
- Make each week's title, tasks, and deliverables specific to this project.
- Treat assessed skill levels as estimates from a short diagnostic quiz. Build
  on stronger foundations, introduce skills that need practice early, and place
  tasks in a sensible learning sequence. If the assessed skill list is empty,
  state that the plan assumes a beginner skill level.
- Move from scope and research through design, development, integration,
  testing, evaluation, documentation, and presentation.
- Every week must include actionable tasks, estimated work days (1 to 7),
  prerequisite week numbers, and concrete deliverables.
- Dependencies must refer only to earlier weeks. Use an empty list when
  there is no prerequisite.
- Include assumptions, including that the student and faculty mentor should
  adjust this plan to the actual academic calendar.
- Do not invent calendar dates or student personal details.
- Do not include hidden reasoning.
- Set duration_weeks to the chosen duration and follow the requested JSON schema.
"""

        client = genai.Client(api_key=self.api_key)
        response = client.interactions.create(
            model=self.model,
            input=prompt,
            generation_config={"thinking_level": "low"},
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": TimelinePlan.model_json_schema(),
            },
        )

        output_text = getattr(response, "output_text", None)
        if not output_text:
            raise ValueError(
                "Gemini returned an empty timeline. Please try again."
            )

        # Validate the model's JSON and cross-week dependencies before saving.
        plan = TimelinePlan.model_validate_json(output_text)

        # Keep the saved plan tied to the actual project record.
        plan.project_title = title
        result = plan.model_dump()
        result["generated_by"] = "Gemini"
        result["model"] = self.model
        return result
