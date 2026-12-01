"""
Mentora Feasibility Agent
Gemini structured analysis with the original local rule-based fallback.
"""

import os
import re
from typing import Dict, Any, List
from dotenv import load_dotenv

# Load environment variables before initializing Gemini
load_dotenv()

from pydantic import BaseModel, Field
from langchain_core.prompts import PromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI


class FeasibilityReportSchema(BaseModel):
    welcome_banner: str = Field(default="Let's start working on it!")
    problem_formulation: str = Field(..., description="Clear academic formulation of the project idea.")
    domain: str = Field(..., description="Primary academic domain.")
    feasibility_score: int = Field(..., ge=0, le=100, description="Advisory feasibility score from 0 to 100.")
    feasibility_verdict: str = Field(..., description="High Readiness, Strong Potential with Scoping, or High Complexity.")
    timeline_recommendation: str = Field(default="12 - 16 Weeks (Typical Capstone Semester)")
    matched_skills: List[str] = Field(default_factory=list)
    recommended_skills_to_learn: List[str] = Field(default_factory=list)
    key_assumptions_and_constraints: List[str] = Field(default_factory=list)
    immediate_action_items: List[str] = Field(default_factory=list)
    next_milestone_preview: str = Field(
        default="In the next phase, we will establish your modular software architecture and week-by-week roadmap."
    )
    reasoning_trace: str = Field(
        ..., description="Brief summary of assessment factors; do not provide private chain-of-thought."
    )


class FeasibilityAgent:
    def __init__(self, mode: str = "local"):
        self.mode = (mode or "local").strip().lower()

        self.prompt_template = PromptTemplate(
            input_variables=["idea_text", "domain", "student_name", "degree", "skills", "interests"],
            template="""
You are Mentora, an AI Academic Project Mentor. Evaluate the student's proposed
academic project using practical, realistic, constructive guidance. Do not
exaggerate feasibility or invent student skills.

Student context:
- Name: {student_name}
- Degree: {degree}
- Current skills: {skills}
- Interests: {interests}

Selected domain: {domain}
Project idea: {idea_text}

Return a complete structured feasibility report:
- Make the problem formulation specific to the submitted idea.
- Match existing skills only when supported by the student profile.
- Recommend relevant skills to learn.
- Identify realistic data, hardware, compute, time, privacy, and scope constraints.
- Suggest actionable first steps suitable for an undergraduate capstone.
- Give a cautious advisory feasibility score from 0 to 100. It is an estimate,
  not a guarantee. Explain the main factors briefly in reasoning_trace.
- Choose an appropriate verdict: High Readiness (Ideal Semester Scope),
  Strong Potential with Focused Scoping, or High Complexity (Requires Scope Simplification).
- Set welcome_banner to "Let's start working on it!".
- reasoning_trace must be a concise evidence summary, not hidden chain-of-thought.
"""
        )

        self.gemini_pipeline = None
        if self.mode == "gemini":
            api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
            if not api_key:
                raise ValueError(
                    "AGENT_MODE is 'gemini' but GEMINI_API_KEY is missing. "
                    "Check your .env file and load_dotenv()."
                )

            model_name = os.getenv("LLM_MODEL", "gemini-2.5-flash")
            llm = ChatGoogleGenerativeAI(
                model=model_name,
                api_key=api_key,
            )
            structured_llm = llm.with_structured_output(
                FeasibilityReportSchema,
                method="json_schema",
            )
            self.gemini_pipeline = self.prompt_template | structured_llm
            print(f"Gemini Feasibility Agent initialized with model: {model_name}")

    def _prepare_inputs(self, raw_input: Dict[str, Any]) -> Dict[str, Any]:
        idea_text = str(raw_input.get("idea_text", "")).strip()
        domain = raw_input.get("domain", "Computer Science & Engineering")
        student_profile = raw_input.get("student_profile", {}) or {}
        skills = student_profile.get("skills", [])
        interests = student_profile.get("interests", [])

        return {
            "idea_text": idea_text,
            "domain": domain,
            "student_name": student_profile.get("name", "Student"),
            "degree": student_profile.get("degree", "Undergraduate"),
            "skills": skills if isinstance(skills, list) else [
                s.strip() for s in str(skills).split(",") if s.strip()
            ],
            "interests": interests if isinstance(interests, list) else [
                i.strip() for i in str(interests).split(",") if i.strip()
            ],
        }

    def _analyze_with_gemini(self, formatted_input: Dict[str, Any]) -> Dict[str, Any]:
        result = self.gemini_pipeline.invoke(formatted_input)
        report = (
            result if isinstance(result, FeasibilityReportSchema)
            else FeasibilityReportSchema.model_validate(result)
        )
        data = report.model_dump()
        data["welcome_banner"] = "Let's start working on it!"
        # Preserve the domain selected by the student in the UI.
        data["domain"] = formatted_input["domain"]
        return data

    def _analyze_locally(self, formatted_input: Dict[str, Any]) -> Dict[str, Any]:
        text = formatted_input["idea_text"].lower()
        domain = formatted_input["domain"]
        complexity_signals = {
            "computer_vision": ["cv", "camera", "video", "image", "yolo", "detection", "face", "vision", "segmentation", "surveillance"],
            "nlp_llm": ["nlp", "text", "language", "chatbot", "rag", "summariz", "llm", "transformer", "bert", "gpt"],
            "iot_hardware": ["iot", "sensor", "arduino", "raspberry", "esp32", "drone", "embedded", "hardware", "device"],
            "blockchain": ["blockchain", "smart contract", "crypto", "ethereum", "web3", "distributed ledger"],
            "deep_learning": ["deep learning", "neural network", "cnn", "rnn", "lstm", "gan", "diffusion", "weights"],
            "web_fullstack": ["web", "portal", "dashboard", "app", "platform", "frontend", "backend", "api", "system"],
            "cloud_distributed": ["cloud", "docker", "kubernetes", "microservices", "scalable", "distributed", "aws", "gcp"],
        }

        detected_technologies = [
            cat for cat, keywords in complexity_signals.items()
            if any(re.search(r"\b" + re.escape(kw) + r"\b", text) for kw in keywords)
        ]

        skill_recs = {
            "computer_vision": ["OpenCV", "PyTorch / TensorFlow", "Ultralytics YOLO", "NumPy", "Albumentations"],
            "nlp_llm": ["LangChain", "Hugging Face Transformers", "FastAPI", "Vector DB (Chroma/FAISS)", "Sentence-Transformers"],
            "iot_hardware": ["Embedded C++", "MQTT Protocol", "Raspberry Pi OS", "Sensor Interfacing", "MicroPython"],
            "blockchain": ["Solidity", "Hardhat / Truffle", "Web3.py", "Ethers.js"],
            "deep_learning": ["PyTorch", "CUDA Acceleration", "Scikit-Learn", "Matplotlib / Seaborn", "Weights & Biases"],
            "web_fullstack": ["React / Vue", "FastAPI / Flask", "PostgreSQL / SQLite", "RESTful Architecture", "Tailwind CSS"],
            "cloud_distributed": ["Docker", "Docker Compose", "Nginx", "GitHub Actions CI/CD"],
        }

        matched_skills = []
        for skill in formatted_input["skills"]:
            clean = str(skill).strip()
            lower = clean.lower()
            if any(
                lower in text or lower in [k.lower() for k in keywords]
                for cat, keywords in complexity_signals.items()
                if cat in detected_technologies
            ):
                matched_skills.append(clean)
            elif any(
                lower == rec.lower()
                for cat, recs in skill_recs.items()
                if cat in detected_technologies
                for rec in recs
            ) or any(term in lower for term in ("python", "git", "sql")):
                matched_skills.append(clean)

        matched_skills = list(dict.fromkeys(matched_skills))
        recommended_skills = []
        for tech in detected_technologies:
            for rec in skill_recs.get(tech, []):
                if rec.lower() not in [str(s).lower() for s in formatted_input["skills"]]:
                    recommended_skills.append(rec)

        if not recommended_skills:
            recommended_skills = ["System Benchmarking", "API Documentation (Swagger)", "Unit Testing (pytest)"]
        recommended_skills = list(dict.fromkeys(recommended_skills))[:5]

        # Original deterministic fallback scoring logic.
        base_score = 75
        word_count = len(text.split())
        if word_count < 8:
            base_score -= 15
        elif word_count >= 20:
            base_score += 5
        if len(matched_skills) >= 3:
            base_score += 12
        elif len(matched_skills) >= 1:
            base_score += 5
        else:
            base_score -= 8
        if len(detected_technologies) >= 3:
            base_score -= 10
        elif len(detected_technologies) in (1, 2):
            base_score += 6

        final_score = max(45, min(96, base_score))
        if final_score >= 80:
            verdict = "High Readiness (Ideal Semester Scope)"
        elif final_score >= 65:
            verdict = "Strong Potential with Focused Scoping"
        else:
            verdict = "High Complexity (Requires Scope Simplification)"

        raw_text = formatted_input["idea_text"].strip()
        first_sentence = raw_text.split(".")[0] if "." in raw_text else raw_text
        problem_formulation = (
            f"Investigation and engineering of a domain-tailored solution for: "
            f"'{first_sentence}'. This initiative aims to address the critical gap "
            f"between computational models and real-world student/user requirements "
            f"within the '{domain}' domain."
        )

        constraints = [
            "Data Availability: Verify that open benchmark datasets or accessible APIs exist before starting development.",
            "Compute Constraints: Target lightweight inference or free academic GPU environments (e.g., Google Colab / Kaggle).",
            "Scope Boundary: Complete the end-to-end Minimum Viable Prototype (MVP) before expanding to secondary features.",
        ]
        if "iot_hardware" in detected_technologies:
            constraints.append("Hardware Timeline: Procure microcontrollers and calibrate sensors in the initial 2 weeks.")
        if "blockchain" in detected_technologies:
            constraints.append("Simulated Environment: Deploy and test contracts locally (Hardhat/Ganache) prior to any testnet integration.")

        action_items = [
            f"Formulate concrete input/output requirements for your {domain} prototype.",
            f"Build an initial working script leveraging your experience in "
            f"{', '.join(matched_skills[:2]) if matched_skills else 'core programming'}.",
            f"Familiarize yourself with high-impact tools: {', '.join(recommended_skills[:2])}.",
            "Document your core architectural assumptions for your upcoming faculty consultation.",
        ]

        reasoning_trace = (
            f"[Mentorship Feasibility Assessment]\n"
            f"• Analyzed submission ({word_count} words) for discipline '{domain}'.\n"
            f"• Core technical domains identified: {detected_technologies or ['General Computing']}.\n"
            f"• Alignment with student profile: {len(matched_skills)} overlapping skills ({matched_skills}).\n"
            f"• Recommended learning path: {recommended_skills}.\n"
            f"• Estimated feasibility & project readiness index: {final_score}/100."
        )

        return FeasibilityReportSchema(
            welcome_banner="Let's start working on it!",
            problem_formulation=problem_formulation,
            domain=domain,
            feasibility_score=final_score,
            feasibility_verdict=verdict,
            timeline_recommendation="12 - 16 Weeks (Typical Capstone Semester)",
            matched_skills=matched_skills,
            recommended_skills_to_learn=recommended_skills,
            key_assumptions_and_constraints=constraints,
            immediate_action_items=action_items,
            next_milestone_preview="Next, we will establish your modular software architecture and week-by-week implementation milestones.",
            reasoning_trace=reasoning_trace,
        ).model_dump()

    def evaluate_idea(
        self,
        idea_text: str,
        domain: str,
        student_profile: Dict[str, Any],
    ) -> Dict[str, Any]:
        formatted_input = self._prepare_inputs({
            "idea_text": idea_text,
            "domain": domain,
            "student_profile": student_profile,
        })

        if self.mode == "gemini":
            try:
                result = self._analyze_with_gemini(formatted_input)
                print("SUCCESS: Gemini API generated the feasibility report.")
                return result
            except Exception as exc:
                # Do not expose API keys or raw provider error details to users.
                print(
                    "Gemini feasibility analysis failed; using local fallback. "
                    f"Error type: {type(exc).__name__}"
                )
                fallback = self._analyze_locally(formatted_input)
                fallback["reasoning_trace"] = (
                    "Gemini was unavailable, so the local rule-based assessment "
                    "was used. " + fallback["reasoning_trace"]
                )
                return fallback

        return self._analyze_locally(formatted_input)
