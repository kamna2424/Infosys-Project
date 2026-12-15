"""
Feasibility Analysis & Project Intake Engine
Built with LangChain and Pydantic schemas.

Provides academic feasibility evaluation, skill matching, and personalized mentorship feedback.
Emits the welcoming kickoff response: "Let's start working on it!"
"""

import re
import json
from typing import Dict, Any, List
from pydantic import BaseModel, Field

from langchain_core.prompts import PromptTemplate
from langchain_core.runnables import RunnableLambda
import os
from google import genai
from google.genai import types
from agents.gemini_fallback import generate_with_fallback

# --- Pydantic Schema for Structured Output ---
class FeasibilityReportSchema(BaseModel):
    welcome_banner: str = Field(
        default="Let's start working on it!",
        description="Encouraging kickoff message for the student."
    )
    problem_formulation: str = Field(
        ...,
        description="Structured, clear academic formulation of the rough idea."
    )
    domain: str = Field(
        ...,
        description="Primary academic domain identified."
    )
    feasibility_score: int = Field(
        ...,
        description="Feasibility & project readiness percentage (0 to 100)."
    )
    feasibility_verdict: str = Field(
        ...,
        description="Summary verdict: High Readiness, Strong Potential with Scoping, or High Complexity."
    )
    timeline_recommendation: str = Field(
        default="12 - 16 Weeks (Typical Capstone Semester)",
        description="Suggested project execution window."
    )
    matched_skills: List[str] = Field(
        default_factory=list,
        description="Student's existing skills that directly apply to this project."
    )
    recommended_skills_to_learn: List[str] = Field(
        default_factory=list,
        description="High-value skills recommended for the student to acquire or strengthen."
    )
    key_assumptions_and_constraints: List[str] = Field(
        default_factory=list,
        description="Key academic considerations (datasets, compute limits, hardware requirements)."
    )
    immediate_action_items: List[str] = Field(
        default_factory=list,
        description="Personalized immediate next steps for the student to begin right away."
    )
    next_milestone_preview: str = Field(
        default="In the next phase, we will establish your modular software architecture and week-by-week roadmap.",
        description="Preview of the next milestone."
    )
    reasoning_trace: str = Field(
        ...,
        description="Internal mentoring analysis trace."
    )


class FeasibilityAgent:
    def __init__(self, mode: str = "local"):
        self.mode = mode
        
        # LangChain Prompt Template
        self.prompt_template = PromptTemplate(
            input_variables=["idea_text", "domain", "student_name", "degree", "skills", "interests"],
            template="""
You are the AI Academic Project Mentor.
Evaluate this student's project idea with constructive academic guidance.

Student Context:
- Name: {student_name}
- Degree: {degree}
- Current Skills: {skills}
- Interests: {interests}

Project Idea:
- Domain: {domain}
- Raw Description: {idea_text}

Provide an inspiring, actionable kickoff starting with "Let's start working on it!".
"""
        )
        
        # LangChain Runnable Pipeline
        self.pipeline = (
            RunnableLambda(self._prepare_inputs)
            | RunnableLambda(self._analyze_locally)
        )

    def _prepare_inputs(self, raw_input: Dict[str, Any]) -> Dict[str, Any]:
        idea_text = raw_input.get("idea_text", "").strip()
        domain = raw_input.get("domain", "Computer Science & Engineering")
        student_profile = raw_input.get("student_profile", {})

        skills = student_profile.get("skills", [])
        interests = student_profile.get("interests", [])
        
        return {
            "idea_text": idea_text,
            "domain": domain,
            "student_name": student_profile.get("name", "Student"),
            "degree": student_profile.get("degree", "Undergraduate"),
            "skills": skills if isinstance(skills, list) else [s.strip() for s in str(skills).split(",") if s.strip()],
            "interests": interests if isinstance(interests, list) else [i.strip() for i in str(interests).split(",") if i.strip()]
        }

    def _analyze_locally(self, formatted_input: Dict[str, Any]) -> Dict[str, Any]:
        text = formatted_input["idea_text"].lower()
        skills = [s.lower() for s in formatted_input["skills"]]
        domain = formatted_input["domain"]
        student_name = formatted_input["student_name"]

        # Technical Signal Detection
        complexity_signals = {
            "computer_vision": ["cv", "camera", "video", "image", "yolo", "detection", "face", "vision", "segmentation", "surveillance"],
            "nlp_llm": ["nlp", "text", "language", "chatbot", "rag", "summariz", "llm", "transformer", "bert", "gpt"],
            "iot_hardware": ["iot", "sensor", "arduino", "raspberry", "esp32", "drone", "embedded", "hardware", "device"],
            "blockchain": ["blockchain", "smart contract", "crypto", "ethereum", "web3", "distributed ledger"],
            "deep_learning": ["deep learning", "neural network", "cnn", "rnn", "lstm", "gan", "diffusion", "weights"],
            "web_fullstack": ["web", "portal", "dashboard", "app", "platform", "frontend", "backend", "api", "system"],
            "cloud_distributed": ["cloud", "docker", "kubernetes", "microservices", "scalable", "distributed", "aws", "gcp"]
        }

        detected_technologies = []
        for cat, keywords in complexity_signals.items():
            if any(re.search(r'\b' + re.escape(kw) + r'\b', text) for kw in keywords):
                detected_technologies.append(cat)

        matched_skills = []
        recommended_skills = []
        
        skill_recs = {
            "computer_vision": ["OpenCV", "PyTorch / TensorFlow", "Ultralytics YOLO", "NumPy", "Albumentations"],
            "nlp_llm": ["LangChain", "Hugging Face Transformers", "FastAPI", "Vector DB (Chroma/FAISS)", "Sentence-Transformers"],
            "iot_hardware": ["Embedded C++", "MQTT Protocol", "Raspberry Pi OS", "Sensor Interfacing", "MicroPython"],
            "blockchain": ["Solidity", "Hardhat / Truffle", "Web3.py", "Ethers.js"],
            "deep_learning": ["PyTorch", "CUDA Acceleration", "Scikit-Learn", "Matplotlib / Seaborn", "Weights & Biases"],
            "web_fullstack": ["React / Vue", "FastAPI / Flask", "PostgreSQL / SQLite", "RESTful Architecture", "Tailwind CSS"],
            "cloud_distributed": ["Docker", "Docker Compose", "Nginx", "GitHub Actions CI/CD"]
        }

        for skill in formatted_input["skills"]:
            s_clean = skill.strip()
            s_lower = s_clean.lower()
            if any(s_lower in text or s_lower in [k.lower() for k in keywords] for cat, keywords in complexity_signals.items() if cat in detected_technologies):
                matched_skills.append(s_clean)
            elif any(s_lower in [r.lower() for r in recs] for cat, recs in skill_recs.items() if cat in detected_technologies):
                matched_skills.append(s_clean)
            elif "python" in s_lower or "git" in s_lower or "sql" in s_lower:
                matched_skills.append(s_clean)

        matched_skills = list(dict.fromkeys(matched_skills))

        for tech in detected_technologies:
            for rec in skill_recs.get(tech, []):
                if not any(rec.lower() == s.lower() for s in formatted_input["skills"]):
                    recommended_skills.append(rec)
        
        if not recommended_skills:
            recommended_skills = ["System Benchmarking", "API Documentation (Swagger)", "Unit Testing (pytest)"]
        recommended_skills = list(dict.fromkeys(recommended_skills))[:5]

        # Feasibility Scoring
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
        first_sentence = raw_text.split('.')[0] if '.' in raw_text else raw_text
        problem_formulation = (
            f"Investigation and engineering of a domain-tailored solution for: "
            f"'{first_sentence}'. This initiative aims to address the critical gap between computational models and real-world student/user requirements "
            f"within the '{domain}' domain."
        )

        constraints = [
            "Data Availability: Verify that open benchmark datasets or accessible APIs exist before starting development.",
            "Compute Constraints: Target lightweight inference or free academic GPU environments (e.g., Google Colab / Kaggle).",
            "Scope Boundary: Complete the end-to-end Minimum Viable Prototype (MVP) before expanding to secondary features."
        ]
        if "iot_hardware" in detected_technologies:
            constraints.append("Hardware Timeline: Procure microcontrollers and calibrate sensors in the initial 2 weeks.")
        if "blockchain" in detected_technologies:
            constraints.append("Simulated Environment: Deploy and test contracts locally (Hardhat/Ganache) prior to any testnet integration.")

        action_items = [
            f"Formulate concrete input/output requirements for your {domain} prototype.",
            f"Build an initial working script leveraging your experience in {', '.join(matched_skills[:2]) if matched_skills else 'core programming'}.",
            f"Familiarize yourself with high-impact tools: {', '.join(recommended_skills[:2])}.",
            "Document your core architectural assumptions for your upcoming faculty consultation."
        ]

        reasoning_trace = (
            f"[Mentorship Feasibility Assessment]\n"
            f"• Analyzed submission ({word_count} words) for discipline '{domain}'.\n"
            f"• Core technical domains identified: {detected_technologies or ['General Computing']}.\n"
            f"• Alignment with student profile: {len(matched_skills)} overlapping skills ({matched_skills}).\n"
            f"• Recommended learning path: {recommended_skills}.\n"
            f"• Estimated feasibility & project readiness index: {final_score}/100."
        )

        report = FeasibilityReportSchema(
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
            reasoning_trace=reasoning_trace
        )

        return report.model_dump()

    def evaluate_idea(self, idea_text: str, domain: str, student_profile: Dict[str, Any]) -> Dict[str, Any]:
        return self.pipeline.invoke({
            "idea_text": idea_text,
            "domain": domain,
            "student_profile": student_profile
        })
        
    def revise_feasibility(self, project, instruction):

        client = genai.Client(
            api_key=os.getenv("GEMINI_API_KEY")
        )

        model = os.getenv(
            "GEMINI_MODEL",
            "gemini-3.5-flash-lite"
        )

        context = {
            "title": project.get("title"),
            "project_idea": project.get("raw_description"),
            "domain": project.get("domain"),
            "student_skills": project.get("student_skills"),
            "skill_assessment": project.get("skill_assessment"),
            "existing_feasibility": project.get(
                "feasibility_report"
            ),
            "scope": project.get("scope_report"),
            "technology_stack": project.get(
                "technology_stack_report"
            ),
            "timeline": project.get("timeline"),
            "risk_assessment": project.get(
                "risk_assessment"
            )
        }

        prompt = f"""
You are an academic project feasibility expert.

CURRENT PROJECT INFORMATION:
{json.dumps(context, indent=2, default=str)}

STUDENT REVISION REQUEST:
{instruction}

Reassess the feasibility of the current project.

Requirements:
- Consider the updated scope and technology stack.
- Consider the actual planned timeline.
- Evaluate technical complexity and resource constraints.
- Identify relevant existing skills and skill gaps.
- Recommend skills relevant to the selected technologies.
- Preserve unaffected information.
- Do not invent student skills or available resources.
- Treat hypothetical changes as hypothetical.
- Provide an estimated feasibility score from 0 to 100.
- Justify any change in the previous feasibility score.
- Distinguish the current timeline from the recommended one.
- Provide practical next steps.
- Do not modify other project reports.
- Use reasoning_trace only for a concise assessment rationale.

Return a complete JSON report matching this schema:

{json.dumps(
    FeasibilityReportSchema.model_json_schema(),
    indent=2
)}
"""

        response = generate_with_fallback(
            client=client,
            primary_model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json"
            )
        )

        report = FeasibilityReportSchema.model_validate_json(
            response.text
        )

        if not 0 <= report.feasibility_score <= 100:
            raise ValueError("Invalid feasibility score")

        return report.model_dump()
