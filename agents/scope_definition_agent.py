"""
Mentora Scope Definition Agent

Transforms a feasible academic project idea into a structured,
realistic project scope using Gemini or a local fallback.
"""

import json
import os
import urllib.request
import urllib.error
from typing import Dict, Any, List, Literal

from pydantic import BaseModel, Field
from langchain_core.prompts import PromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI
from dotenv import load_dotenv

# Ensure .env values are available when this agent is used independently.
load_dotenv()


# ---------------------------------------------------------
# 1. PYDANTIC OUTPUT SCHEMAS
# ---------------------------------------------------------

class ProjectModule(BaseModel):
    module_name: str = Field(..., description="Name of the project module.")
    description: str = Field(..., description="Purpose of the module.")
    key_features: List[str] = Field(default_factory=list)


class PrioritizedFeature(BaseModel):
    feature: str = Field(..., description="A clearly described project feature.")
    priority: Literal["Essential", "Recommended", "Future Enhancement"] = Field(
        ...,
        description="Essential for the MVP, useful but optional, or deferred."
    )
    rationale: str = Field(
        ...,
        description="Brief explanation for assigning this priority."
    )


class ScopeDefinitionSchema(BaseModel):
    problem_statement: str
    project_aim: str

    project_objectives: List[str] = Field(default_factory=list)
    included_features: List[str] = Field(default_factory=list)
    excluded_features: List[str] = Field(default_factory=list)
    functional_requirements: List[str] = Field(default_factory=list)
    non_functional_requirements: List[str] = Field(default_factory=list)
    project_modules: List[ProjectModule] = Field(default_factory=list)
    mvp_features: List[str] = Field(default_factory=list)
    future_enhancements: List[str] = Field(default_factory=list)

    # New: explicit priority classification for features.
    feature_prioritization: List[PrioritizedFeature] = Field(default_factory=list)

    # New: hardware, software, data, API and infrastructure dependencies.
    technical_dependencies: List[str] = Field(default_factory=list)

    project_deliverables: List[str] = Field(default_factory=list)
    assumptions_and_constraints: List[str] = Field(default_factory=list)


# ---------------------------------------------------------
# 2. SCOPE DEFINITION AGENT
# ---------------------------------------------------------

class ScopeDefinitionAgent:

    def __init__(self, mode: str = "local"):

        self.mode = (mode or "local").strip().lower()
        self.gemini_pipeline = None
        self.ollama_model = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")
        self.ollama_host = os.getenv("OLLAMA_HOST", "http://localhost:11434").rstrip("/")

        self.prompt_template = PromptTemplate(
            input_variables=[
                "idea_text",
                "domain",
                "student_profile",
                "feasibility_report"
            ],
            template="""
You are Mentora, an expert academic project scope definition agent.

Transform the student's original project idea into a clear, realistic,
academically appropriate project scope.

PROJECT INFORMATION

Original project idea:
{idea_text}

Selected domain:
{domain}

Student profile (includes project-specific constraints under "project_constraints"):
{student_profile}

Project-specific constraints must take precedence over generic assumptions. Use the supplied duration, weekly hours, budget, hardware and additional constraints to bound the MVP, dependencies and assumptions. Do not treat missing fields as unlimited resources.

Feasibility assessment:
{feasibility_report}


CORE TASKS

1. Write a specific problem statement based on the original idea.
2. Define one clear project aim and achievable objectives.
3. Define included and excluded features.
4. Write functional and non-functional requirements.
5. Divide the system into logical project modules.
6. Identify the minimum set of features needed for a working MVP.
7. List future enhancements separately.
8. Identify project deliverables.
9. Identify technical dependencies and assumptions.


TECHNICAL VALIDATION RULES

- Check whether the solution requires specific hardware, sensors,
  controllers, datasets, APIs, software, compute resources, network
  access or third-party services.
- List important dependencies in technical_dependencies.
- Identify dependencies necessary for the stated functionality.
- If a dependency is uncertain or must be verified, say so explicitly.
- Check whether the proposed modules and MVP can deliver the objectives.
- Identify practical technical limitations in assumptions_and_constraints.
- Do not claim a system meets a performance target unless measured.
  State performance targets as proposed targets.

STUDENT-AWARE SCOPE RULES

- Read the student profile carefully before defining the scope.
- Use only skills, experience, interests, resources and constraints that
  are explicitly provided in the profile.
- Match the technical difficulty and number of MVP features to the
  student's stated skill level and experience.
- If a required skill is missing, identify it as a skill to acquire or
  recommend a simpler implementation; do not assume proficiency.
- Consider the student's stated project duration, weekly availability,
  budget, hardware, software, datasets, internet access and compute access.
- Read the project_constraints object inside the supplied student profile.
  Treat it as constraints for this specific proposal, not permanent profile data.
  Explicitly respect available_duration, weekly_hours, budget_inr, hardware
  and additional_constraints when defining the MVP and dependencies.
- If any of these details are absent, do not invent values. State important
  unknowns as assumptions or items that must be confirmed.
- Prefer tools and technologies the student already knows when suitable,
  but do not force an unsuitable technology merely because it is familiar.
- Keep the MVP achievable for this student, not just technically possible
  in general.

SCOPE-CONTROL RULES

- The original student idea is the primary source of project intent.
- Treat the feasibility report as supporting context, not permission
  to expand the project.
- Feasibility recommendations are not automatically mandatory features.
- Do not introduce RAG, vector databases, deep learning, cloud deployment,
  payment gateways, mobile apps or other advanced technologies unless
  justified by the original idea and project requirements.
- Prefer the simplest suitable implementation for an undergraduate MVP.
- Do not add features merely because they are technically impressive.
- Do not invent student skills, datasets, hardware or available resources.
- Keep the project achievable within the student's stated timeline,
  availability and capabilities. If no timeline is supplied, use a
  conservative undergraduate-project assumption and state that assumption.
- If the idea cannot reasonably fit the stated constraints, reduce the MVP
  and explain what should be deferred.
- Make exclusions explicit when a feature significantly increases
  complexity or is unnecessary for the core objectives.

FEATURE PRIORITIZATION RULES

For each significant feature, add an entry to feature_prioritization
with exactly one priority:

- Essential: required for the core MVP to solve the stated problem.
- Recommended: useful, but the MVP can work without it.
- Future Enhancement: defer until after the MVP.

The mvp_features list must contain only Essential features.
The future_enhancements list must contain only deferred enhancements.
Keep classifications consistent across all output fields.

QUALITY RULES

- Requirements must be specific and testable where possible.
- Modules must collectively support the objectives.
- Avoid generic filler and repeated requirements.
- Do not promise accuracy, reliability or response times without a
  measurable test plan.
- Return structured information matching the requested schema.
"""
        )

        if self.mode == "gemini":

            api_key = (
                os.getenv("GEMINI_API_KEY")
                or os.getenv("GOOGLE_API_KEY")
            )

            if not api_key:
                raise ValueError(
                    "Gemini mode selected, but GEMINI_API_KEY is missing."
                )

            model_name = os.getenv(
                "LLM_MODEL",
                "gemini-2.5-flash"
            )

            llm = ChatGoogleGenerativeAI(
                model=model_name,
                api_key=api_key
            )

            structured_llm = llm.with_structured_output(
                ScopeDefinitionSchema,
                method="json_schema"
            )

            self.gemini_pipeline = self.prompt_template | structured_llm

            print(
                f"Gemini Scope Definition Agent initialized: {model_name}"
            )

    # -----------------------------------------------------
    # 3. INPUT PREPARATION
    # -----------------------------------------------------

    def _prepare_inputs(
        self,
        idea_text: str,
        domain: str,
        student_profile: Dict[str, Any],
        feasibility_report: Dict[str, Any]
    ) -> Dict[str, Any]:

        # Normalize profile input so the prompt receives predictable data.
        if not isinstance(student_profile, dict):
            student_profile = {"profile_details": student_profile} if student_profile else {}

        if not isinstance(feasibility_report, dict):
            feasibility_report = {"assessment_details": feasibility_report} if feasibility_report else {}

        return {
            "idea_text": str(idea_text or "").strip(),
            "domain": str(domain or "Not specified").strip(),
            "student_profile": json.dumps(
                student_profile,
                ensure_ascii=False,
                default=str
            ),
            "feasibility_report": json.dumps(
                feasibility_report or {},
                ensure_ascii=False,
                default=str
            )
        }

    # -----------------------------------------------------
    # 4. GEMINI ANALYSIS
    # -----------------------------------------------------

    def _analyze_with_gemini(
        self,
        formatted_input: Dict[str, Any]
    ) -> Dict[str, Any]:

        result = self.gemini_pipeline.invoke(formatted_input)

        report = (
            result
            if isinstance(result, ScopeDefinitionSchema)
            else ScopeDefinitionSchema.model_validate(result)
        )

        return report.model_dump()

    # -----------------------------------------------------
    # 5. LOCAL AI (OLLAMA) ANALYSIS
    # -----------------------------------------------------

    def _analyze_with_ollama(
        self,
        formatted_input: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Generate a complete scope with Ollama and validate its content."""

        prompt = self.prompt_template.format(**formatted_input)

        required_list_fields = [
            "project_objectives",
            "included_features",
            "excluded_features",
            "functional_requirements",
            "non_functional_requirements",
            "project_modules",
            "mvp_features",
            "future_enhancements",
            "feature_prioritization",
            "technical_dependencies",
            "project_deliverables",
            "assumptions_and_constraints",
        ]

        required_text_fields = ["problem_statement", "project_aim"]
        last_missing_fields = []

        # A small local model may omit fields. Retry once with explicit
        # corrective instructions before allowing the caller to use fallback.
        for attempt in range(2):
            current_prompt = prompt

            if attempt == 1:
                current_prompt += """

CORRECTION REQUIRED:
Your previous response omitted required information or returned empty lists.
Regenerate the entire JSON object and populate EVERY schema field with
project-specific, useful content. In particular:
- technical_dependencies: list concrete required languages, frameworks,
  tools, hardware, datasets or services. Do not invent unavailable resources.
- feature_prioritization: classify significant features as Essential,
  Recommended or Future Enhancement, with a short rationale.
- mvp_features: include only features classified as Essential.
- project_modules: provide meaningful module names, descriptions and key features.
- Keep the MVP realistic for the student's stated skills, budget, hardware and time.
- Do not add analytics, accounts, external APIs, cloud services or advanced AI
  unless the original idea requires them.
Return the complete JSON object only.
"""

            payload = {
                "model": self.ollama_model,
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "You are Mentora's academic project scope definition agent. "
                            "Return one complete JSON object matching the supplied schema. "
                            "Populate every list field with relevant, non-empty content. "
                            "Be specific, student-aware and avoid unnecessary scope expansion. "
                            "Do not return markdown."
                        ),
                    },
                    {"role": "user", "content": current_prompt},
                ],
                "format": ScopeDefinitionSchema.model_json_schema(),
                "stream": False,
                "options": {"temperature": 0.1},
            }

            request = urllib.request.Request(
                f"{self.ollama_host}/api/chat",
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )

            try:
                with urllib.request.urlopen(request, timeout=180) as response:
                    response_data = json.loads(response.read().decode("utf-8"))
            except urllib.error.URLError as exc:
                raise RuntimeError(
                    f"Ollama is unavailable at {self.ollama_host}. "
                    "Make sure Ollama is running and the model is downloaded."
                ) from exc

            content = response_data.get("message", {}).get("content", "")
            if not content:
                raise ValueError("Ollama returned an empty response.")

            try:
                parsed = json.loads(content)
                report = ScopeDefinitionSchema.model_validate(parsed)
            except Exception as exc:
                raise ValueError(
                    f"Ollama returned invalid structured scope data: {exc}"
                ) from exc

            result = report.model_dump()
            last_missing_fields = [
                field for field in required_list_fields if not result.get(field)
            ]
            last_missing_fields.extend(
                field for field in required_text_fields
                if not isinstance(result.get(field), str)
                or not result[field].strip()
            )

            if not last_missing_fields:
                return result

            print(
                "WARNING: Ollama returned empty or missing required fields: "
                f"{last_missing_fields}"
            )
            if attempt == 0:
                print("Retrying Ollama with stronger completion instructions...")

        raise ValueError(
            "Ollama did not produce a complete scope after two attempts. "
            f"Incomplete fields: {last_missing_fields}"
        )

    # -----------------------------------------------------
    # 6. LOCAL RULE-BASED FALLBACK
    # -----------------------------------------------------

    def _analyze_locally(
        self,
        formatted_input: Dict[str, Any]
    ) -> Dict[str, Any]:

        idea = formatted_input["idea_text"]
        domain = formatted_input["domain"]
        profile = json.loads(formatted_input.get("student_profile", "{}"))

        # Preserve known student constraints in the fallback report.
        profile_notes = []
        for key in (
            "skills", "technical_skills", "experience", "project_duration",
            "available_time", "budget", "hardware", "resources", "interests"
        ):
            value = profile.get(key)
            if value not in (None, "", [], {}):
                profile_notes.append(f"Student-provided {key.replace('_', ' ')}: {value}")

        report = ScopeDefinitionSchema(
            problem_statement=(
                f"The project addresses the problem described in "
                f"the proposed idea: {idea}"
            ),

            project_aim=(
                f"To design and develop a practical solution "
                f"within the domain of {domain}."
            ),

            project_objectives=[
                "Understand and analyse the identified problem.",
                "Identify system requirements and dependencies.",
                "Design a suitable solution architecture.",
                "Develop and test the minimum viable prototype."
            ],

            included_features=[
                "Core functionality directly related to the project idea.",
                "Basic user interaction and input handling.",
                "Output generation and result presentation.",
                "Basic testing and validation."
            ],

            excluded_features=[
                "Large-scale commercial deployment.",
                "Advanced enterprise-level infrastructure.",
                "Unnecessary features outside the core problem."
            ],

            functional_requirements=[
                "The system shall accept relevant user inputs.",
                "The system shall process inputs according to project requirements.",
                "The system shall display appropriate outputs."
            ],

            non_functional_requirements=[
                "Usability: The system should be easy to understand and operate.",
                "Reliability: The system should handle valid inputs consistently.",
                "Maintainability: The code should be modular and documented.",
                "Performance: Evaluate the prototype against a defined response-time target."
            ],

            project_modules=[
                ProjectModule(
                    module_name="Input Module",
                    description="Collects and validates required inputs.",
                    key_features=["Input collection", "Input validation"]
                ),
                ProjectModule(
                    module_name="Core Processing Module",
                    description="Implements the main project functionality.",
                    key_features=["Core processing", "Business logic"]
                ),
                ProjectModule(
                    module_name="Output Module",
                    description="Displays or returns the generated results.",
                    key_features=["Result generation", "Output presentation"]
                )
            ],

            mvp_features=[
                "Basic working prototype.",
                "Core project functionality.",
                "Input and output handling.",
                "Basic testing."
            ],

            future_enhancements=[
                "Advanced functionality.",
                "Improved scalability.",
                "Additional integrations."
            ],

            feature_prioritization=[
                PrioritizedFeature(
                    feature="Core project functionality",
                    priority="Essential",
                    rationale="Required to solve the main problem in the project idea."
                ),
                PrioritizedFeature(
                    feature="Basic input and output handling",
                    priority="Essential",
                    rationale="Required for users to interact with the prototype."
                ),
                PrioritizedFeature(
                    feature="Improved scalability",
                    priority="Future Enhancement",
                    rationale="Not necessary to demonstrate the initial academic prototype."
                ),
                PrioritizedFeature(
                    feature="Additional integrations",
                    priority="Recommended",
                    rationale="Useful only if time and resources permit."
                )
            ],

            technical_dependencies=[
                "Identify and verify the hardware, software, datasets or APIs required by the selected project.",
                "Confirm required development tools and resources are available before implementation."
            ],

            project_deliverables=[
                "Project requirement specification.",
                "System architecture design.",
                "Working prototype.",
                "Source code.",
                "Testing documentation.",
                "Final project report."
            ],

            assumptions_and_constraints=[
                "The project will be developed within the available academic timeline.",
                "Required datasets, APIs or hardware must be accessible.",
                "Development will prioritize the minimum viable prototype.",
                "Technical dependencies must be verified before implementation."
            ] + profile_notes
        )

        return report.model_dump()

    # -----------------------------------------------------
    # 7. PUBLIC AGENT METHOD
    # -----------------------------------------------------

    def define_scope(
        self,
        idea_text: str,
        domain: str,
        student_profile: Dict[str, Any],
        feasibility_report: Dict[str, Any]
    ) -> Dict[str, Any]:

        formatted_input = self._prepare_inputs(
            idea_text=idea_text,
            domain=domain,
            student_profile=student_profile,
            feasibility_report=feasibility_report
        )

        if not formatted_input["idea_text"]:
            raise ValueError("Project idea cannot be empty.")

        # Gemini is the primary model when mode="gemini". If it fails,
        # automatically try the local Ollama model, then the rule fallback.
        if self.mode == "gemini":
            try:
                result = self._analyze_with_gemini(formatted_input)
                print("SUCCESS: Gemini generated the project scope.")
                return result
            except Exception as gemini_error:
                print(f"WARNING: Gemini scope generation failed: {gemini_error}")
                print("Trying local Ollama model...")
                try:
                    result = self._analyze_with_ollama(formatted_input)
                    print(f"SUCCESS: Ollama ({self.ollama_model}) generated the project scope.")
                    return result
                except Exception as ollama_error:
                    print(f"WARNING: Ollama scope generation failed: {ollama_error}")
                    print("Using rule-based local fallback...")
                    return self._analyze_locally(formatted_input)

        # Explicit local AI mode: Ollama first, then rule-based fallback.
        if self.mode in {"local_ai", "ollama"}:
            try:
                result = self._analyze_with_ollama(formatted_input)
                print(f"SUCCESS: Ollama ({self.ollama_model}) generated the project scope.")
                return result
            except Exception as ollama_error:
                print(f"WARNING: Ollama scope generation failed: {ollama_error}")
                print("Using rule-based local fallback...")
                return self._analyze_locally(formatted_input)

        # Explicit rule-based mode.
        return self._analyze_locally(formatted_input)








