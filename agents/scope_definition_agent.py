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

Student profile:
{student_profile}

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

STRICT MVP CONSISTENCY (MANDATORY):
- Every item in mvp_features MUST correspond to a feature classified as Essential.
- Never place Recommended or Future Enhancement items in mvp_features.
- Recommended features must remain optional and must not be required to demonstrate
  the core working prototype.
- Future Enhancement items must be deferred and must not appear in the MVP.
- technical_dependencies must contain only concrete resources genuinely needed
  for the Essential MVP features. Do not add email, external APIs, cloud services,
  analytics, or platform integrations unless the original idea requires them.
- Keep feature names and classifications consistent across all output fields.

The mvp_features list must contain only Essential features.
The future_enhancements list must contain only deferred enhancements.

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
        """Generate a scope with Ollama, then request only missing fields."""

        prompt = self.prompt_template.format(**formatted_input)

        payload = {
            "model": self.ollama_model,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are Mentora's academic project scope definition agent. "
                        "Return one complete JSON object matching the supplied schema. "
                        "Be specific, student-aware, concise and avoid unnecessary scope expansion. "
                        "Do not return markdown."
                    ),
                },
                {
                    "role": "user",
                    "content": prompt + "\n\nKeep every field concise. Populate all fields. Return JSON only.",
                },
            ],
            "format": ScopeDefinitionSchema.model_json_schema(),
            "stream": False,
            "options": {
                "temperature": 0.1,
                "num_predict": 1800,
                "num_ctx": 4096,
            },
        }

        def call_ollama(request_payload: Dict[str, Any]) -> Dict[str, Any]:
            request = urllib.request.Request(
                f"{self.ollama_host}/api/chat",
                data=json.dumps(request_payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            try:
                with urllib.request.urlopen(request, timeout=240) as response:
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
            except json.JSONDecodeError as exc:
                raise ValueError(f"Ollama returned invalid JSON: {exc}") from exc
            if not isinstance(parsed, dict):
                raise ValueError("Ollama response must be a JSON object.")
            return parsed

        # First generation: ask for the complete scope.
        parsed = call_ollama(payload)
        report = ScopeDefinitionSchema.model_validate(parsed)
        result = report.model_dump()

        # Some small local models omit complex list fields. Request only those
        # fields instead of generating the entire project scope a second time.
        missing_fields = [
            field for field in ("feature_prioritization", "technical_dependencies")
            if not result.get(field)
        ]

        if missing_fields:
            print(
                "INFO: Asking Ollama to complete only these missing fields: "
                f"{missing_fields}"
            )

            field_instructions = []
            if "feature_prioritization" in missing_fields:
                field_instructions.append(
                    '"feature_prioritization": an array of objects, each with '
                    '"feature", "priority" (Essential, Recommended, or Future Enhancement), '
                    'and "rationale". Include 4-6 project-specific features. '
                    'Only core MVP features should be Essential.'
                )
            if "technical_dependencies" in missing_fields:
                field_instructions.append(
                    '"technical_dependencies": an array of 3-6 concise, project-specific '
                    'software, hardware, dataset, library, or service dependencies. '
                    'Do not list generic instructions; do not invent unavailable resources.'
                )

            completion_prompt = (
                "Complete only the missing fields for this academic project scope.\n"
                f"Project idea: {formatted_input['idea_text']}\n"
                f"Domain: {formatted_input['domain']}\n"
                f"Student profile: {formatted_input['student_profile']}\n"
                f"Existing scope summary: {json.dumps({k: result.get(k) for k in ('problem_statement', 'project_aim', 'mvp_features', 'project_modules')}, ensure_ascii=False)}\n\n"
                "Return a JSON object containing ONLY these keys, with no markdown:\n"
                + "\n".join(field_instructions)
            )

            completion_payload = {
                "model": self.ollama_model,
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "Return valid JSON only. Include every requested key. "
                            "Do not repeat or rewrite fields that were not requested."
                        ),
                    },
                    {"role": "user", "content": completion_prompt},
                ],
                "format": "json",
                "stream": False,
                "options": {
                    "temperature": 0.1,
                    "num_predict": 500,
                    "num_ctx": 4096,
                },
            }

            completion = call_ollama(completion_payload)

            if "feature_prioritization" in missing_fields:
                raw_priorities = completion.get("feature_prioritization", [])
                if isinstance(raw_priorities, list):
                    result["feature_prioritization"] = [
                        PrioritizedFeature.model_validate(item).model_dump()
                        for item in raw_priorities
                    ]

            if "technical_dependencies" in missing_fields:
                raw_dependencies = completion.get("technical_dependencies", [])
                if isinstance(raw_dependencies, list):
                    result["technical_dependencies"] = [
                        str(item).strip() for item in raw_dependencies
                        if str(item).strip()
                    ]

        # Validate the final merged report. Keep the remaining schema fields
        # intact from the first generation.
        final_report = ScopeDefinitionSchema.model_validate(result)
        final_result = final_report.model_dump()

        still_missing = [
            field for field in ("feature_prioritization", "technical_dependencies")
            if not final_result.get(field)
        ]
        if still_missing:
            raise ValueError(
                "Ollama could not complete required fields: "
                f"{still_missing}"
            )

        return final_result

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
    # 7. OUTPUT CONSISTENCY VALIDATION
    # -----------------------------------------------------

    def _enforce_scope_consistency(self, scope_data: Dict[str, Any]) -> Dict[str, Any]:
        """Ensure the MVP contains only features marked Essential."""
        report = ScopeDefinitionSchema.model_validate(scope_data)
        result = report.model_dump()

        priorities = result.get("feature_prioritization", []) or []
        essential_features = [
            item["feature"].strip()
            for item in priorities
            if isinstance(item, dict)
            and item.get("priority") == "Essential"
            and isinstance(item.get("feature"), str)
            and item["feature"].strip()
        ]
        deferred_features = [
            item["feature"].strip()
            for item in priorities
            if isinstance(item, dict)
            and item.get("priority") == "Future Enhancement"
            and isinstance(item.get("feature"), str)
            and item["feature"].strip()
        ]

        if priorities:
            # Use the Essential feature names as the authoritative MVP list.
            result["mvp_features"] = list(dict.fromkeys(essential_features))

            # Ensure deferred features are represented in future_enhancements.
            existing_future = result.get("future_enhancements", []) or []
            result["future_enhancements"] = list(dict.fromkeys(
                [item for item in existing_future if isinstance(item, str) and item.strip()]
                + deferred_features
            ))

        return ScopeDefinitionSchema.model_validate(result).model_dump()

    # -----------------------------------------------------
    # 8. PUBLIC AGENT METHOD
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
                return self._enforce_scope_consistency(result)
            except Exception as gemini_error:
                print(f"WARNING: Gemini scope generation failed: {gemini_error}")
                print("Trying local Ollama model...")
                try:
                    result = self._analyze_with_ollama(formatted_input)
                    print(f"SUCCESS: Ollama ({self.ollama_model}) generated the project scope.")
                    return self._enforce_scope_consistency(result)
                except Exception as ollama_error:
                    print(f"WARNING: Ollama scope generation failed: {ollama_error}")
                    print("Using rule-based local fallback...")
                    return self._enforce_scope_consistency(self._analyze_locally(formatted_input))

        # Explicit local AI mode: Ollama first, then rule-based fallback.
        if self.mode in {"local_ai", "ollama"}:
            try:
                result = self._analyze_with_ollama(formatted_input)
                print(f"SUCCESS: Ollama ({self.ollama_model}) generated the project scope.")
                return self._enforce_scope_consistency(result)
            except Exception as ollama_error:
                print(f"WARNING: Ollama scope generation failed: {ollama_error}")
                print("Using rule-based local fallback...")
                return self._enforce_scope_consistency(self._analyze_locally(formatted_input))

        # Explicit rule-based mode.
        return self._analyze_locally(formatted_input)








