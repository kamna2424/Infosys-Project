import os
import json

from google import genai
from google.genai import types
from agents.gemini_fallback import generate_with_fallback


class ChatbotImpactAnalyzer:

    SUPPORTED_REPORTS = {
        "feasibility_report",
        "scope_report",
        "technology_stack_report",
        "timeline",
        "skill_assessment",
        "risk_assessment",
        "learning_path"
    }

    def __init__(self):

        self.client = genai.Client(
            api_key=os.getenv("GEMINI_API_KEY")
        )

        self.model = os.getenv(
            "GEMINI_MODEL",
            "gemini-3.5-flash-lite"
        )

    def analyze(
        self,
        instruction,
        project,
        report_type,
        revised_report
    ):

        context = {
            "title": project.get("title"),
            "description": project.get("raw_description"),
            "domain": project.get("domain"),
            "feasibility_report": project.get(
                "feasibility_report"
            ),
            "scope_report": project.get("scope_report"),
            "technology_stack_report": project.get(
                "technology_stack_report"
            ),
            "timeline": project.get("timeline"),
            "student_skills": project.get("student_skills"),
            "skill_assessment": project.get("skill_report"),
            "risk_assessment": project.get(
                "risk_assessment", {}
            ),
            "agent_outputs": project.get("agent_outputs")
            
            
        }

        prompt = f"""
You are the impact analysis component of an
AI academic project mentoring system.

Analyze how a proposed project revision affects
other existing project reports.

Student request:
{instruction}

Current project:
{json.dumps(context, default=str)}

Primary report being revised:
{report_type}

Proposed revised report:
{json.dumps(revised_report, default=str)}

Available report types:
{json.dumps(sorted(self.SUPPORTED_REPORTS))}

Rules:
- Identify only genuinely affected reports.
- Compare the proposed revision with existing information.
- Do not regenerate reports yourself.
- Do not change the student's actual skills.
- Preserve completed work as historical records.
- Consider indirect dependencies between reports.
- Distinguish required updates from optional reviews.
- Do not modify unrelated project requirements.
- Existing documents are historical records.
- Progress tracking is synchronized separately by Python.

Return only JSON with this structure:

{{
    "required_updates": [
        {{
            "report_type": "report name",
            "reason": "why an update is required",
            "instruction": "specific revision guidance"
        }}
    ],
    "optional_reviews": [
        {{
            "report_type": "report name",
            "reason": "why review may be useful"
        }}
    ],
    "summary": "brief explanation of the impact"
}}
"""

        response = generate_with_fallback(
            client=self.client,
            primary_model=self.model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.1,
                response_mime_type="application/json"
            )
        )

        result = json.loads(response.text)

        if not isinstance(result, dict):
            raise ValueError("Invalid impact analysis")

        seen = {report_type}

        for key in ("required_updates", "optional_reviews"):

            entries = result.get(key)

            if not isinstance(entries, list):
                raise ValueError(
                    f"Invalid impact analysis field: {key}"
                )

            validated = []

            for item in entries:

                if not isinstance(item, dict):
                    raise ValueError("Invalid report entry")

                name = item.get("report_type")

                if name not in self.SUPPORTED_REPORTS:
                    raise ValueError(
                        f"Unsupported report: {name}"
                    )

                if name in seen:
                    continue

                if not isinstance(item.get("reason"), str):
                    raise ValueError("Missing impact reason")

                if key == "required_updates":
                    guidance = item.get("instruction")

                    if not isinstance(guidance, str) or not guidance.strip():
                        raise ValueError(
                            "Missing revision guidance"
                        )

                seen.add(name)
                validated.append(item)

            result[key] = validated

        return result