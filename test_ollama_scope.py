from dotenv import load_dotenv
load_dotenv()

from agents.scope_definition_agent import ScopeDefinitionAgent

# Initialize local AI
agent = ScopeDefinitionAgent(mode="local_ai")

# Student project details
result = agent.define_scope(
    idea_text="AI-powered student support chatbot",
    domain="Artificial Intelligence",
    student_profile={
        "skills": ["Python basics", "HTML"],
        "experience_level": "Beginner",
        "available_time": "6 weeks",
        "budget": "₹1000",
        "hardware": "8GB RAM, no GPU"
    },
    feasibility_report={
        "feasibility_score": 80
    }
)

# Display generated scope
print("\nGENERATED PROJECT SCOPE")

print("\nPROBLEM STATEMENT:")
print(result.get("problem_statement"))

print("\nPROJECT AIM:")
print(result.get("project_aim"))

print("\nMVP FEATURES:")
for feature in result.get("mvp_features", []):
    print("-", feature)

print("\nTECHNICAL DEPENDENCIES:")
dependencies = result.get("technical_dependencies", [])

if dependencies:
    for dependency in dependencies:
        print("-", dependency)
else:
    print("WARNING: No technical dependencies generated.")

print("\nFEATURE PRIORITIZATION:")
for item in result.get("feature_prioritization", []):
    print(
        f"- {item['feature']} | "
        f"{item['priority']} | "
        f"{item['rationale']}"
    )

# Display all fields for debugging
print("\nGENERATED FIELD NAMES:")
for key in result:
    print("-", key)