import json
from agents.orchestrator import AgentOrchestrator

orchestrator = AgentOrchestrator(mode="gemini")

result = orchestrator.process_new_project_idea(
    idea_text="Build an AI-based plant disease detection system using leaf images.",
    domain="Artificial Intelligence",
    student_profile={
        "name": "Test Student",
        "degree": "B.Tech CSE",
        "skills": ["Python", "HTML", "SQL"],
        "interests": ["Machine Learning"]
    }
)

print("Feasibility Score:", result["feasibility_score"])
print("Feasibility Verdict:", result["feasibility_verdict"])
print("Technology Stack Status:", result["technology_stack_status"])

print(json.dumps(
    result["technology_stack_report"],
    indent=4
))