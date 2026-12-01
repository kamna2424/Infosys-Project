from dotenv import load_dotenv
load_dotenv()

from agents.scope_definition_agent import ScopeDefinitionAgent

agent = ScopeDefinitionAgent(mode="gemini")

idea = """
An AI-powered student support chatbot that answers
academic and university-related questions.
"""

feasibility = {
    "feasibility_score": 80,
    "feasibility_verdict": "Strong Potential with Scoping"
}

profiles = [
    {
        "student_name": "Beginner Student",
        "skills": ["Python basics", "HTML"],
        "experience_level": "Beginner",
        "available_time": "6 weeks",
        "budget": "₹1000",
        "hardware": "Laptop, 8GB RAM, no GPU"
    },
    {
        "student_name": "Intermediate Student",
        "skills": ["Python", "Flask", "Machine Learning", "SQL"],
        "experience_level": "Intermediate",
        "available_time": "10 weeks",
        "budget": "₹3000",
        "hardware": "Laptop, 16GB RAM, no GPU"
    },
    {
        "student_name": "Advanced Student",
        "skills": ["Python", "Deep Learning", "NLP", "Flask", "Docker"],
        "experience_level": "Advanced",
        "available_time": "16 weeks",
        "budget": "₹10000",
        "hardware": "Laptop, 16GB RAM, cloud GPU access"
    }
]

for profile in profiles:

    print("\n" + "=" * 60)
    print("STUDENT:", profile["student_name"])
    print("=" * 60)

    result = agent.define_scope(
        idea_text=idea,
        domain="Artificial Intelligence",
        student_profile=profile,
        feasibility_report=feasibility
    )

    print("\nMVP FEATURES:")
    for feature in result["mvp_features"]:
        print("-", feature)

    print("\nTECHNICAL DEPENDENCIES:")
    for dependency in result["technical_dependencies"]:
        print("-", dependency)

    print("\nASSUMPTIONS AND CONSTRAINTS:")
    for item in result["assumptions_and_constraints"]:
        print("-", item)