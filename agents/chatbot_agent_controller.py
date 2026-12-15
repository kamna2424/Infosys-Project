
from agents.timeline_agent import TimelineAgent, TimelinePlan
from agents.orchestrator import AgentOrchestrator
from agents.technology_stack_agent import TechnologyStackAgent
from agents.documentation_agent import DocumentationAgent
from agents.Risk_assessment_agent import RiskAssessmentAgent
from agents.skill_analysis_agent import SkillAnalysisAgent
from copy import deepcopy
from agents.chatbot_impact_analyzer import ChatbotImpactAnalyzer
from agents.feasibility_agent import FeasibilityAgent
class ChatbotAgentController:

    def __init__(self):
        self.handlers = {
            "revise_timeline": self.revise_timeline,
            "revise_scope": self.revise_scope,
            "revise_technology_stack": self.revise_technology_stack,
            "revise_feasibility": self.revise_feasibility,
            "generate_documentation": self.generate_documentation,
            "revise_skills": self.revise_skills,
            "revise_risk": self.revise_risk
        }

    def execute(
        self, action, instruction, project, tasks=None,
        document_type=None, output_format=None
    ):

        handler = self.handlers.get(action)

        if handler is None:
            raise ValueError(
                f"Unsupported agent action: {action}"
            )

        tasks = tasks or []

        if action == "generate_documentation":
            result = handler(
                instruction=instruction,
                project=project,
                tasks=tasks,
                document_type=document_type,
                output_format=output_format
            )
        else:
            result = handler(
                instruction=instruction,
                project=project,
                tasks=tasks
            )
        if (
            action in {
                "revise_timeline",
                "revise_scope",
                "revise_technology_stack"
            }
            and result.get("requires_confirmation")
        ):

            result = self.synchronize_revision(
                instruction=instruction,
                project=project,
                tasks=tasks,
                result=result
            )

        return result
    def revise_feasibility(self, instruction, project, tasks):

        agent = FeasibilityAgent()

        report = agent.revise_feasibility(
            project=project,
            instruction=instruction
        )

        return {
            "action": "revise_feasibility",
            "report_type": "feasibility_report",
            "report": report,
            "requires_confirmation": True
        }
    def synchronize_revision(
        self, instruction, project, tasks, result
    ):

        primary_type = result["report_type"]

        working_project = deepcopy(project)

        related_reports = {}
        pending_reviews = []

        handlers = {
            "scope_report": self.revise_scope,
            "technology_stack_report": self.revise_technology_stack,
            "timeline": self.revise_timeline,
            "risk_assessment": self.revise_risk,
            "feasibility_report": self.revise_feasibility,
        }

        def update_context(report_type, report):

            working_project[report_type] = report

            if report_type == "scope_report":
                working_project["scope"] = report

            if report_type == "feasibility_report":
                working_project["feasibility_score"] = report[
                    "feasibility_score"
                ]

        update_context(
            primary_type,
            result["report"]
        )

        analyzer = ChatbotImpactAnalyzer()

        impact = analyzer.analyze(
            instruction=instruction,
            project=project,
            report_type=primary_type,
            revised_report=result["report"]
        )

        required_updates = {
            item["report_type"]: item
            for item in impact["required_updates"]
        }

        # Existing timeline must be reviewed whenever
        # project scope or technology changes.
        if (
            primary_type in {
                "scope_report",
                "technology_stack_report"
            }
            and project.get("timeline")
        ):

            required_updates.setdefault(
                "timeline",
                {
                    "report_type": "timeline",
                    "reason": (
                        "The timeline must remain consistent "
                        "with the revised project requirements."
                    ),
                    "instruction": (
                        "Review the existing timeline against "
                        "the updated project information. "
                        "Revise affected pending tasks only. "
                        "Preserve completed tasks exactly. "
                        "Keep the existing duration unless "
                        "the requested change requires otherwise."
                    )
                }
            )

        # Process dependent reports in order.
        execution_order = [
            "scope_report",
            "technology_stack_report",
            "timeline",
            "feasibility_report",
            "risk_assessment"
        ]


        for report_type in execution_order:

            if report_type == primary_type:
                continue

            if report_type not in required_updates:
                continue

            if (
                report_type == "timeline"
                and not project.get("timeline")
            ):
                pending_reviews.append({
                    "report_type": "timeline",
                    "reason": (
                        "No existing timeline is available "
                        "to synchronize."
                    )
                })
                continue

            item = required_updates[report_type]

            revision_instruction = (
                f"Original student request: {instruction}\n"
                f"Required related revision: "
                f"{item['instruction']}\n"
                "Use the updated project information provided. "
                "Preserve unrelated requirements and "
                "previously completed work."
            )

            revised = handlers[report_type](
                instruction=revision_instruction,
                project=working_project,
                tasks=tasks
            )

            if (
                revised.get("report_type") != report_type
                or not revised.get("requires_confirmation")
                or not isinstance(revised.get("report"), dict)
                or not revised["report"]
            ):

                raise ValueError(
                    f"Unable to synchronize {report_type}. "
                    "No project revision has been saved."
                )

            related_reports[report_type] = revised["report"]

            update_context(
                report_type,
                revised["report"]
            )

        # Identify affected components that do not yet
        # support automatic project-specific updates.
        for report_type, item in required_updates.items():

            if report_type not in handlers:

                pending_reviews.append({
                    "report_type": report_type,
                    "reason": item["reason"]
                })

        result["related_reports"] = related_reports

        result["impact_analysis"] = {
            "summary": impact.get("summary", ""),
            "required_updates": list(
                required_updates.values()
            ),
            "optional_reviews": [
                item
                for item in impact.get("optional_reviews", [])
                if item["report_type"] not in required_updates
            ],
            "pending_reviews": pending_reviews
        }

        return result
    def validate_revised_timeline(self, report, completed_tasks):

        TimelinePlan.model_validate(report)

        revised_titles = [
            title
            for week in report["weeks"]
            for title in week["tasks"]
        ]

        normalized_titles = [
            " ".join(title.split()).casefold()
            for title in revised_titles
        ]

        if len(normalized_titles) != len(set(normalized_titles)):
            raise ValueError(
                "Duplicate tasks found in the revised timeline."
            )

        missing_tasks = []

        for task in completed_tasks:
            title = task.get("task_title")

            if not title:
                raise ValueError(
                    "Completed task title is unavailable."
                )

            if title not in revised_titles:
                missing_tasks.append(title)

        if missing_tasks:
            raise ValueError(
                "Preserve these completed task titles exactly: "
                + "; ".join(missing_tasks)
            )

        return True

    def revise_timeline(self, instruction, project, tasks):

        completed_tasks = [
            task for task in tasks
            if task.get("status") == "completed"
        ]

        agent = TimelineAgent()

        revision_instruction = instruction

        for attempt in range(2):

            revised_report = agent.generate_plan(
                project_title=project.get(
                    "title", "Academic Project"
                ),
                idea_text=project.get("raw_description", ""),
                domain=project.get(
                    "domain", "General Computing"
                ),
                feasibility_report=project.get(
                    "feasibility_report"
                ),
                feasibility_score=project.get(
                    "feasibility_score"
                ),
                student_skills=project.get("student_skills"),
                skill_report=project.get("skill_report"),
                scope_report=project.get("scope_report"),
                technology_stack_report=project.get(
                    "technology_stack_report"
                ),
                revision_instruction=revision_instruction,
                existing_timeline=project.get("timeline"),
                completed_tasks=completed_tasks
            )

            try:

                self.validate_revised_timeline(
                    revised_report,
                    completed_tasks
                )

                return {
                    "action": "revise_timeline",
                    "report_type": "timeline",
                    "report": revised_report,
                    "requires_confirmation": True
                }

            except ValueError as error:

                print(
                    f"Timeline validation failed "
                    f"(attempt {attempt + 1}): {error}"
                )

                revision_instruction = (
                    instruction
                    + "\nCorrect the following validation error: "
                    + str(error)
                    + "\nPreserve all completed task titles exactly."
                )

        return {
            "action": "clarification_required",
            "message": (
                "I could not generate a revised timeline "
                "without affecting your completed tasks. "
                "Your existing timeline remains unchanged. "
                "Please try the revision again."
            ),
            "requires_confirmation": False
        }
    def revise_scope(self, instruction, project, tasks):

        orchestrator = AgentOrchestrator()

        revised_report = orchestrator.create_scope(
            project=project,
            student_skills=project.get("student_skills") or [],
            revision_instruction=instruction
        )

        return {
            "action": "revise_scope",
            "report_type": "scope_report",
            "report": revised_report,
            "requires_confirmation": True
        }

    def revise_technology_stack(self, instruction, project, tasks):

        agent = TechnologyStackAgent(mode="gemini")

        student_profile = {
            "degree": project.get("degree", ""),
            "skills": project.get("student_skills") or [],
            "interests": project.get("interests") or []
        }

        revised_report = agent.recommend_stack(
            idea_text=project.get("raw_description", ""),
            domain=project.get("domain", "General Computing"),
            student_profile=student_profile,
            feasibility_report=project.get("feasibility_report"),
            scope_report=project.get("scope_report"),
            revision_instruction=instruction,
            existing_stack=project.get("technology_stack_report")
        )

        return {
            "action": "revise_technology_stack",
            "report_type": "technology_stack_report",
            "report": revised_report,
            "requires_confirmation": True
        }
        
    def generate_documentation(
        self, instruction, project, tasks,
        document_type=None, output_format=None
    ):

        valid_document_types = {
            "synopsis",
            "methodology",
            "progress_report",
            "project_proposal",
            "srs",
            "system_design",
            "test_plan",
            "final_report"
        }

        if document_type not in valid_document_types:
            return {
                "action": "clarification_required",
                "message": (
                    "Which academic document would you "
                    "like me to generate?"
                ),
                "requires_confirmation": False
            }

        agent = DocumentationAgent()

        student = {
            "skills": project.get("student_skills") or [],
            "degree": project.get("degree", "")
        }

        agent_outputs = {
            "feasibility": project.get("feasibility_report"),
            "scope": project.get("scope_report"),
            "technology_stack": project.get(
                "technology_stack_report"
            ),
            "timeline": project.get("timeline"),
            "skill_assessment": project.get("skill_report"),
            "risk_assessment": project.get("risk_assessment")
        }

        document = agent.generate(
            document_type=document_type,
            project=project,
            student=student,
            agent_outputs=agent_outputs,
            progress_updates=(
                project.get("weekly_progress_reports", [])
                + [
                    {
                        "source": "Current timeline task tracker",
                        "tasks": tasks
                    }
                ]
            ),
            revision_instructions=instruction
        )

        return {
            "action": "generate_documentation",
            "report_type": "document",
            "report": document,
            "output_format": output_format or "markdown",
            "requires_confirmation": False
        }
    def revise_risk(self, instruction, project, tasks):

        agent = RiskAssessmentAgent()

        student_profile = {
            "skills": project.get("student_skills") or [],
            "degree": project.get("degree", "")
        }

        revised_report = agent.generate_risk_assessment(
            project_name=project.get(
                "title", "Academic Project"
            ),
            project_idea=project.get(
                "raw_description", ""
            ),
            domain=project.get("domain", "General"),
            student_profile=student_profile,
            feasibility_report=project.get(
                "feasibility_report"
            ),
            scope_report=project.get("scope_report"),
            technology_report=project.get(
                "technology_stack_report"
            ),
            timeline_report=project.get("timeline"),
            revision_instruction=instruction,
            existing_risk_report=project.get(
                "risk_assessment", {}
            ))

        return {
            "action": "revise_risk",
            "report_type": "risk_assessment",
            "report": revised_report,
            "requires_confirmation": True
        }
    def revise_skills(self, instruction, project, tasks):

        return {
            "action": "clarification_required",
            "message": (
                "Please specify which skills you have learned "
                "or want to remove from your skill profile. "
                "Skill profile changes require confirmation."
            ),
            "requires_confirmation": False
        }