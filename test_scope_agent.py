import os
from dotenv import load_dotenv

from agents.scope_definition_agent import ScopeDefinitionAgent

load_dotenv()

agent = ScopeDefinitionAgent(mode="gemini")

result = agent.define_scope(
    idea_text=(
        "AI-powered student support chatbot using "
        "deep learning for intelligent academic assistance."
    ),

    domain="Artificial Intelligence & Machine Learning",

    student_profile={
        "degree": "B.Tech AI & ML",
        "skills": ["Python", "Machine Learning", "Flask"]
    },

    feasibility_report={
        "feasibility_score": 85,
        "feasibility_verdict": "High Readiness",
        "matched_skills": ["Python", "Machine Learning"]
    }
)

print("\nSCOPE DEFINITION RESULT\n")

for key, value in result.items():
    print(f"\n{key}:")
    print(value)