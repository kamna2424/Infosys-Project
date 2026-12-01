"""Skill Assessment Hub Analysis Agent.

Analyzes a student's categorized technical skills (programming languages,
frameworks/libraries, tools/platforms, and technologies) and produces a
structured readiness & gap analysis report using the configured Gemini API key.
"""

import os
from datetime import datetime
from typing import Any, Dict, List

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

load_dotenv()

CANDIDATE_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
]


class SkillCategoryBreakdown(BaseModel):
    category: str
    count: int
    assessment: str


class SkillReportSchema(BaseModel):
    readiness_score: int = Field(ge=0, le=100)
    readiness_level: str
    executive_summary: str
    category_breakdown: List[SkillCategoryBreakdown] = Field(default_factory=list)
    core_strengths: List[str] = Field(default_factory=list)
    skill_gaps: List[str] = Field(default_factory=list)
    recommended_next_skills: List[str] = Field(default_factory=list)
    suitable_project_domains: List[str] = Field(default_factory=list)
    action_plan: List[str] = Field(default_factory=list)


class SkillAnalysisAgent:
    """Generates a structured technical skill assessment report for the student."""

    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY")
        self.model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    def analyze_skills(
        self,
        student_profile: Dict[str, Any],
        skill_profile: Dict[str, Any],
    ) -> Dict[str, Any]:
        languages = self._clean_list(skill_profile.get("languages", []))
        frameworks = self._clean_list(skill_profile.get("frameworks", []))
        tools = self._clean_list(skill_profile.get("tools", []))
        technologies = self._clean_list(skill_profile.get("technologies", []))
        notes = str(skill_profile.get("notes", "") or "").strip()

        all_skills = list(dict.fromkeys(languages + frameworks + tools + technologies))
        if not all_skills:
            raise ValueError(
                "Please add at least one programming language, framework, tool, or technology first."
            )

        if not self.api_key:
            raise ValueError(
                "Gemini API key is missing. Add GEMINI_API_KEY to your .env file."
            )

        return self._analyze_with_gemini(
            student_profile=student_profile,
            languages=languages,
            frameworks=frameworks,
            tools=tools,
            technologies=technologies,
            notes=notes,
        )

    def _candidate_models(self) -> List[str]:
        models = []
        # Prefer working fast models first if configured model is known to hit free-tier 429.
        ordered = (
            [*CANDIDATE_MODELS, self.model]
            if self.model in ("gemini-3.8-flash", "gemini-3.7-flash")
            else [self.model, *CANDIDATE_MODELS]
        )
        for m in ordered:
            if m and m not in models:
                models.append(m)
        # Include one retry of the primary fast model in case of transient 503.
        models.append("gemini-3.5-flash-lite")
        return models

    def _analyze_with_gemini(
        self,
        student_profile: Dict[str, Any],
        languages: List[str],
        frameworks: List[str],
        tools: List[str],
        technologies: List[str],
        notes: str,
    ) -> Dict[str, Any]:
        prompt = f"""
You are an Academic Technical Skill Assessment Agent for university capstone students.
Analyze the student's self-reported skill inventory and produce an insightful, constructive,
structured Skill Assessment Report.

Student Academic Context:
- Name: {student_profile.get("name", "Student")}
- Degree: {student_profile.get("degree", "Undergraduate")}
- Department: {student_profile.get("department", "Engineering")}
- Semester: {student_profile.get("semester", "")}
- Interests: {student_profile.get("interests", [])}

Categorized Technical Skills:
- Programming Languages: {languages}
- Frameworks & Libraries: {frameworks}
- Tools & Platforms: {tools}
- Technologies & Concepts: {technologies}
- Additional Experience / Notes: {notes or "None provided"}

Requirements:
- Compute a realistic readiness_score (0 to 100) for executing an academic capstone project.
- Assign a clear readiness_level (e.g., "Foundation Builder", "Project Ready", "Strong Capstone Readiness").
- Provide a concise executive_summary tailored to the student's stack and degree context.
- Provide category_breakdown covering Programming Languages, Frameworks & Libraries, Tools & Platforms, and Technologies & Concepts.
- Highlight concrete core_strengths based on combinations of skills present.
- Identify practical skill_gaps (e.g., missing version control, testing, backend/DB pairing, deployment tooling, or evaluation frameworks).
- Suggest 3-5 high-leverage recommended_next_skills, 3-4 suitable_project_domains, and 3-5 actionable action_plan steps.
- Be accurate, encouraging, and grounded strictly in the provided skills.
"""
        client = genai.Client(
            api_key=self.api_key,
            http_options=types.HttpOptions(
                retry_options=types.HttpRetryOptions(attempts=1),
                timeout=20000,
            ),
        )

        last_error = None
        for model_name in self._candidate_models():
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=SkillReportSchema,
                    ),
                )
                output_text = getattr(response, "text", None)
                if not output_text:
                    raise ValueError("Gemini returned an empty skill analysis report.")

                report = SkillReportSchema.model_validate_json(output_text).model_dump()
                report["generated_by"] = "Gemini"
                report["model"] = model_name
                report["generated_at"] = datetime.utcnow().isoformat()
                return report
            except Exception as err:
                last_error = err

        raise ValueError(f"Gemini skill analysis failed: {last_error}")

    @staticmethod
    def _clean_list(items: Any) -> List[str]:
        if not isinstance(items, list):
            return []
        cleaned = []
        seen = set()
        for item in items:
            if not isinstance(item, str):
                continue
            val = item.strip()
            if val and val.casefold() not in seen:
                cleaned.append(val)
                seen.add(val.casefold())
        return cleaned
