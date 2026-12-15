import os
import json
import urllib.request
import urllib.error

from datetime import datetime, timezone
from typing import List, Dict, Any, Literal

from dotenv import load_dotenv
from pydantic import BaseModel, Field, ValidationError

from langchain_google_genai import ChatGoogleGenerativeAI


# ============================================================
# 1. LOAD ENVIRONMENT VARIABLES
# ============================================================

load_dotenv()


# ============================================================
# 2. RISK CATEGORIES AND LEVELS
# ============================================================

RiskCategory = Literal[
    "Technical Risk",
    "Resource Risk",
    "Time Risk",
    "Skill Risk",
    "Budget Risk",
    "Scope Risk",
    "Security Risk",
    "Data Risk",
    "Other"
]

RiskLevel = Literal[
    "Low",
    "Medium",
    "High"
]

RiskStatus = Literal[
    "Open",
    "In Progress",
    "Mitigated",
    "Resolved"
]

RiskPriority = Literal[
    "Low",
    "Medium",
    "High",
    "Critical"
]


# ============================================================
# 3. PYDANTIC MODELS
# ============================================================

class RiskDraft(BaseModel):

    risk_category: RiskCategory = Field(
        description="Category of the identified project risk"
    )

    risk_description: str = Field(
        description="Clear explanation of the possible problem"
    )

    likelihood: RiskLevel = Field(
        description="Probability of the risk occurring"
    )

    impact: RiskLevel = Field(
        description="Severity of the risk if it occurs"
    )

    mitigation_strategy: str = Field(
        description="Practical action to reduce the risk"
    )

    contingency_plan: str = Field(
        description="Alternative action if the mitigation fails"
    )


class RiskAssessmentDraft(BaseModel):

    project_name: str

    risk_summary: str

    identified_risks: List[RiskDraft]

    recommendations: List[str]


class RiskItem(BaseModel):

    risk_id: str

    risk_category: RiskCategory

    risk_description: str

    likelihood: RiskLevel

    impact: RiskLevel

    risk_score: int

    priority: RiskPriority

    mitigation_strategy: str

    contingency_plan: str

    status: RiskStatus = "Open"


class RiskAssessmentReport(BaseModel):

    project_name: str

    generated_by: str

    generated_at: str

    overall_risk_level: RiskPriority

    total_risks: int

    risk_summary: str

    identified_risks: List[RiskItem]

    recommendations: List[str]


# ============================================================
# 4. MAIN RISK ASSESSMENT AGENT
# ============================================================

class RiskAssessmentAgent:

    def __init__(self):

        self.gemini_api_key = os.getenv("GEMINI_API_KEY")

        self.gemini_model = os.getenv(
            "GEMINI_MODEL",
            "gemini-3.5-flash-lite"
        )

        self.ollama_model = os.getenv(
            "OLLAMA_MODEL",
            "qwen2.5:3b"
        )

        self.ollama_host = os.getenv(
            "OLLAMA_HOST",
            "http://localhost:11434"
        ).rstrip("/")

        self.generated_by = None

        # Risk scoring values

        self.risk_values = {
            "Low": 1,
            "Medium": 2,
            "High": 3
        }

    # ========================================================
    # 5. PREPARE PROJECT INPUTS
    # ========================================================

    def prepare_inputs(
        self,
        project_name: str,
        project_idea: str,
        domain: str = "General",
        student_profile: Dict[str, Any] = None,
        feasibility_report: Dict[str, Any] = None,
        scope_report: Dict[str, Any] = None,
        technology_report: Dict[str, Any] = None,
        timeline_report: Dict[str, Any] = None
    ) -> Dict[str, Any]:

        if not project_idea or not project_idea.strip():

            raise ValueError(
                "Project idea cannot be empty."
            )

        if not project_name or not project_name.strip():

            project_name = project_idea.strip()

        return {

            "project_name": project_name.strip(),

            "project_idea": project_idea.strip(),

            "domain": domain or "General",

            "student_profile": student_profile or {},

            "feasibility_report": feasibility_report or {},

            "scope_report": scope_report or {},

            "technology_report": technology_report or {},

            "timeline_report": timeline_report or {}

        }

    # ========================================================
    # 6. CREATE AI PROMPT
    # ========================================================

    def create_prompt(
        self,
        data: Dict[str, Any]
    ) -> str:

        prompt = f"""
You are an experienced academic project risk management expert.

Your responsibility is to identify possible risks that could
affect a student's academic project.

Analyze the following project information carefully.

PROJECT NAME:
{data['project_name']}

PROJECT IDEA:
{data['project_idea']}

PROJECT DOMAIN:
{data['domain']}

STUDENT PROFILE:
{json.dumps(data['student_profile'], indent=2)}

FEASIBILITY REPORT:
{json.dumps(data['feasibility_report'], indent=2)}

PROJECT SCOPE:
{json.dumps(data['scope_report'], indent=2)}

TECHNOLOGY RECOMMENDATION:
{json.dumps(data['technology_report'], indent=2)}

PROJECT TIMELINE:
{json.dumps(data['timeline_report'], indent=2)}


YOUR TASK:

Identify realistic risks that may affect the successful
completion of this academic project.

Consider the following risk categories:

1. Technical Risk
   Problems with programming, implementation, models,
   frameworks or technology.

2. Resource Risk
   Problems with datasets, tools, hardware or resources.

3. Time Risk
   Problems completing the project within the deadline.

4. Skill Risk
   Problems caused by insufficient student knowledge
   or technical experience.

5. Budget Risk
   Problems caused by financial limitations or paid services.

6. Scope Risk
   Problems caused by excessive features or project complexity.

7. Security Risk
   Problems related to data protection and system security.

8. Data Risk
   Problems related to data quality, availability,
   privacy or insufficient data.

INSTRUCTIONS:

- Identify risks based on the actual project information.
- Do not generate generic risks without explaining their relevance.
- Consider the student's technical skills and experience.
- Consider available project duration and weekly hours.
- Consider the project scope and number of features.
- Consider the recommended technology stack.
- Consider feasibility report limitations.
- Identify realistic technical and non-technical risks.
- Avoid duplicate risks.
- Do not invent unavailable resources or services.
- Do not assume a risk is certain to happen.
- Provide practical mitigation strategies.
- Provide alternative contingency plans.
- Keep recommendations understandable for students.

LIKELIHOOD:

Low = Unlikely to happen.
Medium = May happen.
High = Likely to happen.

IMPACT:

Low = Minor effect on the project.
Medium = Noticeable effect on the project.
High = Serious effect on project completion.

IMPORTANT:

Return a structured risk assessment.

Each risk must include:
- risk_category
- risk_description
- likelihood
- impact
- mitigation_strategy
- contingency_plan

Do not calculate risk scores or priorities.
These will be calculated separately by Python.

Identify approximately 5 to 10 meaningful risks,
depending on the complexity of the project.

Return valid structured output matching the required schema.
"""

        return prompt

    # ========================================================
    # 7. GEMINI AI GENERATION
    # ========================================================

    def generate_with_gemini(
        self,
        prompt: str
    ) -> RiskAssessmentDraft:

        if not self.gemini_api_key:

            raise ValueError(
                "Gemini API key is missing."
            )

        print("\nTrying Gemini AI...")

        llm = ChatGoogleGenerativeAI(

            model=self.gemini_model,

            google_api_key=self.gemini_api_key,

            temperature=0.2
        )

        structured_llm = llm.with_structured_output(

            RiskAssessmentDraft,

            method="json_schema"
        )

        response = structured_llm.invoke(prompt)

        if isinstance(response, RiskAssessmentDraft):

            return response

        return RiskAssessmentDraft.model_validate(
            response
        )

    # ========================================================
    # 8. OLLAMA LOCAL AI GENERATION
    # ========================================================

    def generate_with_ollama(
        self,
        prompt: str
    ) -> RiskAssessmentDraft:

        print("\nTrying Ollama local AI...")

        url = f"{self.ollama_host}/api/chat"

        payload = {

            "model": self.ollama_model,

            "messages": [

                {
                    "role": "system",

                    "content": (
                        "You are an academic project risk "
                        "assessment expert. Identify realistic "
                        "risks and return valid JSON matching "
                        "the supplied schema."
                    )
                },

                {
                    "role": "user",

                    "content": prompt
                }

            ],

            "format": RiskAssessmentDraft.model_json_schema(),

            "stream": False,

            "options": {

                "temperature": 0.2
            }
        }

        request_data = json.dumps(
            payload
        ).encode("utf-8")

        request = urllib.request.Request(

            url,

            data=request_data,

            headers={
                "Content-Type": "application/json"
            },

            method="POST"
        )

        try:

            with urllib.request.urlopen(

                request,

                timeout=180

            ) as response:

                response_data = json.loads(

                    response.read().decode("utf-8")

                )

            generated_text = response_data[
                "message"
            ]["content"]

            result = json.loads(generated_text)

            return RiskAssessmentDraft.model_validate(
                result
            )

        except urllib.error.URLError as error:

            raise RuntimeError(
                f"Ollama connection failed: {error}"
            )

        except (
            json.JSONDecodeError,
            KeyError,
            ValidationError
        ) as error:

            raise ValueError(
                f"Invalid Ollama response: {error}"
            )

    # ========================================================
    # 9. RULE-BASED FALLBACK
    # ========================================================

    def generate_rule_based_report(
        self,
        data: Dict[str, Any]
    ) -> RiskAssessmentDraft:

        print("\nUsing rule-based risk assessment...")

        profile = data["student_profile"]

        scope = data["scope_report"]

        feasibility = data["feasibility_report"]

        timeline = data["timeline_report"]

        technology = data["technology_report"]

        risks = []

        recommendations = []

        # ----------------------------------------------------
        # Extract student information
        # ----------------------------------------------------

        skills = profile.get(
            "skills",
            []
        )

        duration = profile.get(
            "duration",
            "Not specified"
        )

        experience = profile.get(
            "experience_level",
            "Not specified"
        )

        weekly_hours = profile.get(
            "weekly_hours",
            None
        )

        if isinstance(skills, str):

            skills = [skills]

        skills_text = " ".join(
            str(skill).lower() for skill in skills
        )

        scope_text = json.dumps(
            scope
        ).lower()

        feasibility_text = json.dumps(
            feasibility
        ).lower()

        technology_text = json.dumps(
            technology
        ).lower()

        timeline_text = json.dumps(
            timeline
        ).lower()

        # ----------------------------------------------------
        # RISK 1: TIME RISK
        # ----------------------------------------------------

        duration_number = None

        if isinstance(duration, (int, float)):

            duration_number = float(duration)

        elif isinstance(duration, str):

            import re

            match = re.search(
                r"\d+(\.\d+)?",
                duration
            )

            if match:

                duration_number = float(
                    match.group()
                )

        if (
            duration_number is not None
            and duration_number <= 4
        ):

            risks.append(

                RiskDraft(

                    risk_category="Time Risk",

                    risk_description=(
                        "The available project duration is short, "
                        "which may make it difficult to complete "
                        "all planned features."
                    ),

                    likelihood="High",

                    impact="High",

                    mitigation_strategy=(
                        "Prioritize essential features and divide "
                        "the work into smaller weekly milestones."
                    ),

                    contingency_plan=(
                        "Postpone optional features and focus "
                        "on completing a working MVP."
                    )
                )
            )

        if (
            weekly_hours is not None
            and isinstance(weekly_hours, (int, float))
            and weekly_hours < 5
        ):

            risks.append(

                RiskDraft(

                    risk_category="Time Risk",

                    risk_description=(
                        "Limited weekly working hours may delay "
                        "project milestones."
                    ),

                    likelihood="High",

                    impact="Medium",

                    mitigation_strategy=(
                        "Prepare a realistic weekly schedule "
                        "and prioritize important tasks."
                    ),

                    contingency_plan=(
                        "Reduce optional tasks and adjust "
                        "the milestone schedule."
                    )
                )
            )

        # ----------------------------------------------------
        # RISK 2: SKILL RISK
        # ----------------------------------------------------

        advanced_terms = [
            "deep learning",
            "machine learning",
            "artificial intelligence",
            "cloud computing",
            "blockchain",
            "computer vision",
            "nlp"
        ]

        project_requires_advanced_skills = any(

            term in (
                data["project_idea"].lower()
                + scope_text
                + technology_text
            )

            for term in advanced_terms
        )

        if (
            experience.lower() == "beginner"
            and project_requires_advanced_skills
        ):

            risks.append(

                RiskDraft(

                    risk_category="Skill Risk",

                    risk_description=(
                        "The project involves advanced technical "
                        "concepts that may be challenging for "
                        "a beginner-level student."
                    ),

                    likelihood="High",

                    impact="High",

                    mitigation_strategy=(
                        "Start with basic concepts, use suitable "
                        "libraries and divide complex tasks "
                        "into smaller steps."
                    ),

                    contingency_plan=(
                        "Use a simpler implementation approach "
                        "or a pretrained model where appropriate."
                    )
                )
            )

        # ----------------------------------------------------
        # RISK 3: RESOURCE / DATASET RISK
        # ----------------------------------------------------

        dataset_keywords = [
            "dataset",
            "training data",
            "images",
            "data collection"
        ]

        needs_dataset = any(

            keyword in (
                data["project_idea"].lower()
                + scope_text
                + technology_text
            )

            for keyword in dataset_keywords
        )

        if needs_dataset:

            dataset_unavailable = any(

                phrase in feasibility_text

                for phrase in [
                    "dataset unavailable",
                    "data unavailable",
                    "not available",
                    "lack of data",
                    "no dataset"
                ]
            )

            if dataset_unavailable:

                risks.append(

                    RiskDraft(

                        risk_category="Resource Risk",

                        risk_description=(
                            "The feasibility information indicates "
                            "that suitable project data may not "
                            "be available."
                        ),

                        likelihood="High",

                        impact="High",

                        mitigation_strategy=(
                            "Search and verify alternative public "
                            "datasets before development."
                        ),

                        contingency_plan=(
                            "Use a smaller available dataset or "
                            "collect a limited dataset if feasible."
                        )
                    )
                )

            else:

                risks.append(

                    RiskDraft(

                        risk_category="Data Risk",

                        risk_description=(
                            "The available dataset may contain "
                            "incomplete, imbalanced or poor-quality "
                            "records."
                        ),

                        likelihood="Medium",

                        impact="Medium",

                        mitigation_strategy=(
                            "Inspect the dataset and perform "
                            "appropriate data cleaning and validation."
                        ),

                        contingency_plan=(
                            "Use suitable data preprocessing "
                            "techniques or an alternative dataset."
                        )
                    )
                )

        # ----------------------------------------------------
        # RISK 4: SCOPE RISK
        # ----------------------------------------------------

        included_features = scope.get(
            "included_features",
            []
        )

        if not included_features:

            included_features = scope.get(
                "in_scope",
                []
            )

        if len(included_features) > 10:

            risks.append(

                RiskDraft(

                    risk_category="Scope Risk",

                    risk_description=(
                        "The project contains many planned features, "
                        "which may increase implementation complexity."
                    ),

                    likelihood="High",

                    impact="High",

                    mitigation_strategy=(
                        "Prioritize essential features and separate "
                        "optional features from the main project scope."
                    ),

                    contingency_plan=(
                        "Implement only the minimum viable product "
                        "within the available project duration."
                    )
                )
            )

        # ----------------------------------------------------
        # RISK 5: TECHNICAL RISK
        # ----------------------------------------------------

        technical_problems = [

            "not feasible",
            "technically challenging",
            "high technical risk",
            "technology unavailable",
            "compatibility issue"
        ]

        if any(

            problem in feasibility_text + technology_text

            for problem in technical_problems

        ):

            risks.append(

                RiskDraft(

                    risk_category="Technical Risk",

                    risk_description=(
                        "The feasibility or technology assessment "
                        "indicates possible implementation challenges."
                    ),

                    likelihood="Medium",

                    impact="High",

                    mitigation_strategy=(
                        "Test the required technologies using "
                        "a small prototype before full development."
                    ),

                    contingency_plan=(
                        "Choose a simpler and more suitable "
                        "technology or implementation approach."
                    )
                )
            )

        # ----------------------------------------------------
        # RISK 6: BUDGET RISK
        # ----------------------------------------------------

        budget = profile.get(
            "budget",
            None
        )

        paid_service = any(

            term in technology_text

            for term in [
                "paid api",
                "paid service",
                "subscription",
                "commercial license"
            ]
        )

        if budget == 0 or paid_service:

            risks.append(

                RiskDraft(

                    risk_category="Budget Risk",

                    risk_description=(
                        "The project may depend on paid services "
                        "or resources that exceed the available budget."
                    ),

                    likelihood="Medium",

                    impact="Medium",

                    mitigation_strategy=(
                        "Identify free or open-source alternatives "
                        "before selecting paid services."
                    ),

                    contingency_plan=(
                        "Replace paid dependencies with suitable "
                        "free or locally available alternatives."
                    )
                )
            )

        # ----------------------------------------------------
        # RISK 7: MILESTONE RISK
        # ----------------------------------------------------

        delayed_milestone = any(

            term in timeline_text

            for term in [
                "delay",
                "behind schedule",
                "insufficient time",
                "overdue"
            ]
        )

        if delayed_milestone:

            risks.append(

                RiskDraft(

                    risk_category="Time Risk",

                    risk_description=(
                        "The project timeline indicates possible "
                        "delays in completing planned milestones."
                    ),

                    likelihood="High",

                    impact="High",

                    mitigation_strategy=(
                        "Review milestone dependencies and "
                        "monitor progress regularly."
                    ),

                    contingency_plan=(
                        "Reschedule lower-priority tasks and "
                        "focus on essential deliverables."
                    )
                )
            )

        # ----------------------------------------------------
        # DEFAULT RISK IF NO OTHER RULE MATCHES
        # ----------------------------------------------------

        if not risks:

            risks.append(

                RiskDraft(

                    risk_category="Technical Risk",

                    risk_description=(
                        "Unexpected implementation difficulties "
                        "may occur during project development."
                    ),

                    likelihood="Medium",

                    impact="Medium",

                    mitigation_strategy=(
                        "Develop a small prototype and test "
                        "the main functionality early."
                    ),

                    contingency_plan=(
                        "Use a simpler implementation approach "
                        "if the original method becomes difficult."
                    )
                )
            )

        recommendations = [

            "Review project risks regularly.",

            "Complete essential features before optional features.",

            "Monitor progress against project milestones.",

            "Test the application throughout development.",

            "Update risk status when problems are resolved."
        ]

        return RiskAssessmentDraft(

            project_name=data["project_name"],

            risk_summary=(
                "A basic rule-based assessment identified "
                "potential project risks using the available "
                "student, scope, feasibility and timeline information. "
                "This report should be reviewed and refined."
            ),

            identified_risks=risks,

            recommendations=recommendations
        )

    # ========================================================
    # 10. RISK SCORE CALCULATION
    # ========================================================

    def calculate_risk_score(
        self,
        likelihood: str,
        impact: str
    ) -> int:

        likelihood_value = self.risk_values[
            likelihood
        ]

        impact_value = self.risk_values[
            impact
        ]

        return likelihood_value * impact_value

    # ========================================================
    # 11. PRIORITY ASSIGNMENT
    # ========================================================

    def assign_priority(
        self,
        risk_score: int
    ) -> RiskPriority:

        if risk_score <= 2:

            return "Low"

        elif risk_score <= 4:

            return "Medium"

        elif risk_score <= 6:

            return "High"

        else:

            return "Critical"

    # ========================================================
    # 12. VALIDATE AND ENRICH RISKS
    # ========================================================

    def assess_risks(
        self,
        draft: RiskAssessmentDraft
    ) -> List[RiskItem]:

        assessed_risks = []

        for index, risk in enumerate(
            draft.identified_risks,
            start=1
        ):

            score = self.calculate_risk_score(

                risk.likelihood,

                risk.impact
            )

            priority = self.assign_priority(
                score
            )

            assessed_risk = RiskItem(

                risk_id=f"R{index:03d}",

                risk_category=risk.risk_category,

                risk_description=risk.risk_description,

                likelihood=risk.likelihood,

                impact=risk.impact,

                risk_score=score,

                priority=priority,

                mitigation_strategy=risk.mitigation_strategy,

                contingency_plan=risk.contingency_plan,

                status="Open"
            )

            assessed_risks.append(
                assessed_risk
            )

        return assessed_risks

    # ========================================================
    # 13. LOGICAL VALIDATION
    # ========================================================

    def validate_report(
        self,
        report: RiskAssessmentReport
    ) -> bool:

        if not report.identified_risks:

            raise ValueError(
                "Risk report must contain at least one risk."
            )

        if not report.recommendations:

            raise ValueError(
                "Risk recommendations are missing."
            )

        risk_ids = [
            risk.risk_id
            for risk in report.identified_risks
        ]

        if len(risk_ids) != len(set(risk_ids)):

            raise ValueError(
                "Duplicate risk IDs found."
            )

        for risk in report.identified_risks:

            expected_score = self.calculate_risk_score(

                risk.likelihood,

                risk.impact
            )

            if risk.risk_score != expected_score:

                raise ValueError(
                    f"Incorrect risk score for {risk.risk_id}."
                )

            expected_priority = self.assign_priority(
                expected_score
            )

            if risk.priority != expected_priority:

                raise ValueError(
                    f"Incorrect risk priority for {risk.risk_id}."
                )

            if not risk.mitigation_strategy.strip():

                raise ValueError(
                    f"Mitigation strategy missing for {risk.risk_id}."
                )

            if not risk.contingency_plan.strip():

                raise ValueError(
                    f"Contingency plan missing for {risk.risk_id}."
                )

        return True

    # ========================================================
    # 14. CREATE FINAL RISK REPORT
    # ========================================================

    def create_final_report(
        self,
        draft: RiskAssessmentDraft
    ) -> RiskAssessmentReport:

        assessed_risks = self.assess_risks(
            draft
        )

        highest_score = max(

            risk.risk_score

            for risk in assessed_risks
        )

        overall_priority = self.assign_priority(
            highest_score
        )

        report = RiskAssessmentReport(

            project_name=draft.project_name,

            generated_by=self.generated_by,

            generated_at=datetime.now(
                timezone.utc
            ).isoformat(),

            overall_risk_level=overall_priority,

            total_risks=len(assessed_risks),

            risk_summary=draft.risk_summary,

            identified_risks=assessed_risks,

            recommendations=draft.recommendations
        )

        self.validate_report(
            report
        )

        return report

    # ========================================================
    # 15. MAIN GENERATION PIPELINE
    # ========================================================

    def generate_risk_assessment(

        self,

        project_name: str,

        project_idea: str,

        domain: str = "General",

        student_profile: Dict[str, Any] = None,

        feasibility_report: Dict[str, Any] = None,

        scope_report: Dict[str, Any] = None,

        technology_report: Dict[str, Any] = None,

        timeline_report: Dict[str, Any] = None,
        revision_instruction: str = "",
        existing_risk_report: Dict[str, Any] = None

    ) -> Dict[str, Any]:

        # Prepare all project information

        data = self.prepare_inputs(

            project_name,

            project_idea,

            domain,

            student_profile,

            feasibility_report,

            scope_report,

            technology_report,

            timeline_report
        )

        prompt = self.create_prompt(
            data
        )
        if revision_instruction:
            prompt += f"""

RISK ASSESSMENT REVISION MODE

Previous risk assessment:
{json.dumps(existing_risk_report or {}, indent=2)}

Student revision instruction:
{revision_instruction}

Revision requirements:
- Understand the student's natural-language request.
- Use the latest project scope, technology stack,
  feasibility information and timeline.
- Revise affected risks and mitigation strategies.
- Preserve unrelated and still-relevant risks.
- Remove obsolete risks only when justified.
- Identify new risks introduced by project changes.
- Do not invent project facts or student limitations.
- Treat hypothetical concerns as possibilities,
  not confirmed facts.
- Return the complete revised risk assessment
  using the existing output schema.
"""

        draft = None

        errors = []

        # ----------------------------------------------------
        # LEVEL 1: GEMINI
        # ----------------------------------------------------

        try:

            draft = self.generate_with_gemini(
                prompt
            )

            self.generated_by = "Gemini"

            print(
                "\nRisk assessment generated using Gemini."
            )

        except Exception as error:

            errors.append(
                f"Gemini failed: {error}"
            )

            print("\nGemini failed:")
            print(error)

        # ----------------------------------------------------
        # LEVEL 2: OLLAMA
        # ----------------------------------------------------

        if draft is None:

            try:

                draft = self.generate_with_ollama(
                    prompt
                )

                self.generated_by = "Ollama"

                print(
                    "\nRisk assessment generated using Ollama."
                )

            except Exception as error:

                errors.append(
                    f"Ollama failed: {error}"
                )

                print("\nOllama failed:")
                print(error)

        # ----------------------------------------------------
        # LEVEL 3: RULE-BASED FALLBACK
        # ----------------------------------------------------

        if draft is None:
            if revision_instruction:
                raise RuntimeError(
                    "AI risk revision is temporarily unavailable. "
                    "The existing risk assessment remains unchanged."
                )

            try:

                draft = self.generate_rule_based_report(
                    data
                )

                self.generated_by = "Rule-Based Fallback"

                print(
                    "\nRisk assessment generated using rules."
                )

            except Exception as error:

                errors.append(
                    f"Rule-based fallback failed: {error}"
                )

                raise RuntimeError(
                    "All risk assessment methods failed: "
                    + " | ".join(errors)
                )

        # ----------------------------------------------------
        # FINAL VALIDATION AND REPORT
        # ----------------------------------------------------

        try:

            final_report = self.create_final_report(
                draft
            )

            return {

                "status": "success",

                **final_report.model_dump()

            }

        except Exception as error:

            raise RuntimeError(
                f"Final risk report validation failed: {error}"
            )

    # ========================================================
    # 16. SAVE REPORT TO JSON
    # ========================================================

    def save_risk_report(

        self,

        result: Dict[str, Any],

        filename: str = "risk_assessment_report.json"

    ):

        with open(

            filename,

            "w",

            encoding="utf-8"

        ) as file:

            json.dump(

                result,

                file,

                indent=4,

                ensure_ascii=False

            )

        print(
            f"\nRisk report saved successfully: {filename}"
        )


# ============================================================
# 17. STANDALONE TESTING
# ============================================================

if __name__ == "__main__":

    agent = RiskAssessmentAgent()

    # --------------------------------------------------------
    # SAMPLE STUDENT PROFILE
    # --------------------------------------------------------

    student_profile = {

        "skills": [

            "Python",

            "Machine Learning",

            "Deep Learning"

        ],

        "experience_level": "Beginner",

        "duration": "8 Weeks",

        "weekly_hours": 5,

        "budget": 0

    }

    # --------------------------------------------------------
    # SAMPLE FEASIBILITY REPORT
    # --------------------------------------------------------

    feasibility_report = {

        "feasibility": "Feasible",

        "technical_feasibility": (
            "The project can be implemented using Python "
            "and image classification techniques."
        ),

        "resource_availability": (
            "Public plant disease datasets are available."
        ),

        "risks": [

            "Image quality may affect prediction accuracy.",

            "Model training may require additional computing resources."

        ]

    }

    # --------------------------------------------------------
    # SAMPLE SCOPE REPORT
    # --------------------------------------------------------

    scope_report = {

        "project_aim": (
            "Develop an AI-based system to identify "
            "plant diseases from leaf images."
        ),

        "included_features": [

            "Upload plant leaf images",

            "Image preprocessing",

            "Disease prediction",

            "Display prediction results",

            "Basic web interface"

        ],

        "excluded_features": [

            "Real-time field monitoring",

            "Large-scale mobile application",

            "Automatic pesticide purchasing"

        ]

    }

    # --------------------------------------------------------
    # SAMPLE TECHNOLOGY REPORT
    # --------------------------------------------------------

    technology_report = {

        "programming_language": "Python",

        "machine_learning": "TensorFlow",

        "frontend": "HTML, CSS",

        "backend": "Flask",

        "development_environment": "Google Colab"

    }

    # --------------------------------------------------------
    # SAMPLE TIMELINE REPORT
    # --------------------------------------------------------

    timeline_report = {

        "duration": "8 Weeks",

        "milestones": [

            "Week 1: Requirement analysis",

            "Week 2: Dataset collection",

            "Week 3: Data preprocessing",

            "Week 4: Model development",

            "Week 5: Model evaluation",

            "Week 6: Backend development",

            "Week 7: Testing",

            "Week 8: Documentation and presentation"

        ]

    }

    # --------------------------------------------------------
    # GENERATE RISK REPORT
    # --------------------------------------------------------

    try:

        result = agent.generate_risk_assessment(

            project_name=(
                "AI-Based Plant Disease Detection System"
            ),

            project_idea=(
                "Develop a system that identifies plant "
                "diseases using uploaded leaf images."
            ),

            domain="Artificial Intelligence",

            student_profile=student_profile,

            feasibility_report=feasibility_report,

            scope_report=scope_report,

            technology_report=technology_report,

            timeline_report=timeline_report

        )

        print("\n========== RISK ASSESSMENT REPORT ==========\n")

        print(

            json.dumps(

                result,

                indent=4,

                ensure_ascii=False

            )

        )

        # Save output

        agent.save_risk_report(
            result
        )

    except Exception as error:

        print("\nRisk Assessment Error:")
        print(error)