from agents.orchestrator import AgentOrchestrator


# Initialize the orchestrator
orchestrator = AgentOrchestrator(mode="gemini")


# Test projects
test_projects = [
    {
        "name": "AI Student Support Chatbot",
        "idea": (
            "An AI-powered student support chatbot that answers "
            "academic and university-related questions using machine learning."
        ),
        "domain": "Artificial Intelligence",
        "profile": {
            "student_name": "Student",
            "degree": "BTech AI & ML",
            "skills": ["Python", "Machine Learning", "Flask"],
            "interests": ["Artificial Intelligence", "NLP"]
        }
    },
    {
        "name": "IoT Smart Room Lighting and Visitor Counter",
        "idea": (
            "An IoT-based system using Arduino and two IR sensors "
            "to count people entering and leaving a room and automatically "
            "control room lighting using a relay."
        ),
        "domain": "Internet of Things",
        "profile": {
            "student_name": "Student",
            "degree": "BTech AI & ML",
            "skills": ["C", "Arduino", "Embedded Systems"],
            "interests": ["IoT", "Automation"]
        }
    },
    {
        "name": "Web-Based Event Registration Platform",
        "idea": (
            "A web-based platform that allows users to view events, "
            "register for events, and receive registration confirmations. "
            "Administrators can create and manage events."
        ),
        "domain": "Web Development",
        "profile": {
            "student_name": "Student",
            "degree": "BTech AI & ML",
            "skills": ["Python", "Flask", "HTML", "CSS", "SQL"],
            "interests": ["Web Development", "Software Engineering"]
        }
    }
]


# Required fields in the scope report
required_fields = [
    "problem_statement",
    "project_aim",
    "project_objectives",
    "included_features",
    "excluded_features",
    "functional_requirements",
    "non_functional_requirements",
    "project_modules",
    "mvp_features",
    "future_enhancements",
    "project_deliverables",
    "assumptions_and_constraints",
    "feature_prioritization",
    "technical_dependencies"
]


def print_list(title, items):
    print(f"\n{title}:")
    if not items:
        print("- No items returned")
        return

    for item in items:
        print("-", item)


def validate_scope(scope):
    missing_fields = [
        field for field in required_fields
        if field not in scope
    ]

    if missing_fields:
        print("\nTEST RESULT: FAILED")
        print("Missing fields:", missing_fields)
        return False

    if not scope.get("problem_statement"):
        print("\nTEST RESULT: FAILED - Problem statement is empty")
        return False

    if not scope.get("project_objectives"):
        print("\nTEST RESULT: FAILED - Project objectives are empty")
        return False

    if not scope.get("project_modules"):
        print("\nTEST RESULT: FAILED - Project modules are empty")
        return False

    if not scope.get("feature_prioritization"):
        print("\nTEST RESULT: FAILED - Feature prioritization is empty")
        return False

    if not scope.get("technical_dependencies"):
        print("\nTEST RESULT: FAILED - Technical dependencies are empty")
        return False

    return True


# Run tests
for project in test_projects:

    print("\n" + "=" * 70)
    print("PROJECT:", project["name"])
    print("=" * 70)

    try:
        result = orchestrator.process_new_project_idea(
            idea_text=project["idea"],
            domain=project["domain"],
            student_profile=project["profile"]
        )

        # Feasibility report
        feasibility = result.get("feasibility_report", {})

        print("\nFEASIBILITY SCORE:")
        print(feasibility.get("feasibility_score", "Not available"))

        # Scope report
        scope = result.get("scope_definition_report", {})

        if not scope:
            print("\nSCOPE STATUS: Not generated")
            print("Scope error:", result.get("scope_definition_error"))
            continue

        print("\nPROBLEM STATEMENT:")
        print(scope.get("problem_statement"))

        print("\nPROJECT AIM:")
        print(scope.get("project_aim"))

        print_list(
            "PROJECT OBJECTIVES",
            scope.get("project_objectives", [])
        )

        print_list(
            "PROJECT MODULES",
            [
                module.get("module_name", "Unnamed module")
                for module in scope.get("project_modules", [])
            ]
        )

        print_list(
            "MVP FEATURES",
            scope.get("mvp_features", [])
        )

        print_list(
            "EXCLUDED FEATURES",
            scope.get("excluded_features", [])
        )

        # NEW: Feature prioritization
        print("\nFEATURE PRIORITIZATION:")

        for item in scope.get("feature_prioritization", []):
            print(
                f"- {item.get('feature')} | "
                f"Priority: {item.get('priority')} | "
                f"Reason: {item.get('rationale')}"
            )

        # NEW: Technical dependencies
        print_list(
            "TECHNICAL DEPENDENCIES",
            scope.get("technical_dependencies", [])
        )

        # Validate output
        print("\nSCOPE STATUS:", result.get("scope_definition_status"))

        if validate_scope(scope):
            print("\nTEST RESULT: PASSED")
        else:
            print("\nTEST RESULT: FAILED")

    except Exception as error:
        print("\nTEST RESULT: ERROR")
        print("Error:", str(error))


print("\n" + "=" * 70)
print("ALL PROJECT TESTS COMPLETED")
print("=" * 70)