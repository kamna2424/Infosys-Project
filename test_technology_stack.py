import json
from agents.technology_stack_agent import TechnologyStackAgent


def main():
    agent = TechnologyStackAgent()

    result = agent.recommend_stack(
        idea_text="Build an AI-based plant disease detection system using leaf images.",
        domain="Artificial Intelligence & Machine Learning",
        student_profile={
            "degree": "B.Tech CSE",
            "skills": ["Python", "HTML", "SQL"],
            "interests": ["Machine Learning"]
        },
        feasibility_report={
            "feasibility_score": 85
        }
    )

    print(json.dumps(result, indent=4))


if __name__ == "__main__":
    main()