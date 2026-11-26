# AI-Guided Academic Project Progress Tracking Platform
## Comprehensive Architecture, Tech Stack, Methodology & System Workflow Document
**Milestone 1 Implementation & Multi-Agent Blueprint**

---

## 1. Executive Summary & Problem Formulation

In university engineering and computer science programs, final-year capstone and term projects represent the culmination of students' technical education. However, academic institutions consistently encounter critical structural challenges throughout the project lifecycle:
- **Ambiguous Project Scoping**: Students often propose ideas that are either excessively trivial (lacking academic rigor) or catastrophically broad (impossible to complete in a 12–16 week semester).
- **Skill-Gap Mismatch**: Student teams frequently choose technology stacks with steep learning curves that do not align with their foundational skills.
- **Faculty Mentorship Bandwidth Bottlenecks**: Faculty advisors oversee dozens of student teams concurrently, preventing continuous line-by-line guidance, weekly risk identification, or personalized progress tracking.
- **Reactive Rather than Proactive Problem Resolution**: Execution blockers (such as unavailable datasets or integration difficulties) are often discovered late in the semester, leading to hasty compromises or incomplete submissions.

The **AI-Guided Academic Project Progress Tracking Platform** directly solves these challenges. By integrating specialized **autonomous AI agents** orchestrated through **LangChain**, the platform transforms a student's brief 2–3 line concept into an academically sound, feasibility-verified, week-by-week actionable project blueprint. Furthermore, it establishes a continuous mentoring loop, re-planning capability upon delay detection, and automated faculty supervision analytics.

This document details the **complete High-Level and Low-Level architecture, technology stack, operational workflow, and pedagogical methodology**, with an emphasis on **Milestone 1** deliverables and the roadmap through Milestones 2–4.

---

## 2. Complete Technology Stack

The platform is designed with a **local-first, scalable, decoupled modular architecture**, enabling full functionality offline for institutional privacy, while remaining plug-and-play with external Large Language Model APIs, vector databases, and deep learning accelerators.

| Architectural Layer | Technology / Library | Version / Specification | Architectural Rationale |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | **Python / Flask** | Python 3.11+, Flask 3.0.3+ | Python serves as the universal runtime for modern AI, LangChain, ML, and DL pipelines. Flask provides a lightweight, deterministic REST execution environment. |
| **Agentic Framework** | **LangChain & LangGraph** | `langchain` 1.5.0+, `langchain-core` 1.8.0+, `langgraph` 1.2.22+ | Standardizes prompt templates, chain-of-thought runnables, state graph coordination, schema validation, and tool invocation. |
| **Local Inference Engine** | **Deterministic Semantic NLP & Rule Heuristics** | Python native regex, AST, and heuristic analyzers | Guarantees immediate zero-cost local execution without external API dependencies or paid keys during onboarding and testing. |
| **Pluggable LLM Layer** | **Local LLM (Ollama / HuggingFace) & Cloud API (Gemini / OpenAI)** | `transformers` 4.44.2, `langchain-community` | Supports local open-weights execution (e.g., Llama 3, Mistral 7B via Ollama) or seamless transition to cloud APIs via environment variables. |
| **Data Persistence** | **SQLAlchemy ORM & SQLite / PostgreSQL** | SQLAlchemy 2.0.43+ | SQLite for zero-configuration local persistence; fully compatible with PostgreSQL/MySQL for production deployments. |
| **Data Validation** | **Pydantic V2** | `pydantic` 2.9.1+ | Strictly validates input prompts, agent schemas, and structured JSON outputs across agent handoffs. |
| **Frontend UI/UX** | **Scholarly Modern Academic Interface** | HTML5, Tailwind CSS, Phosphor/FontAwesome Icons, Modern ES6+ JS | Modern, studious aesthetic featuring deep navy/slate hues, responsive cards, live feasibility gauges, and seamless student/faculty role toggles without complex build steps. |
| **Testing & CI** | **Python `unittest` & TestClient** | Standard Library `unittest` | Comprehensive unit test coverage for agents, data models, schema enforcement, and REST endpoints. |
| **Future Extensions (Phases 2-4)** | **RAG, Vector DB, ML/DL Models** | ChromaDB / FAISS, Sentence-Transformers, PyTorch, Scikit-Learn | Milestone 3 RAG student chatbot over academic rubrics and PDF guidelines; ML health-risk regression scoring for Milestone 4 faculty dashboard. |

---

## 3. High-Level System Architecture

The high-level architecture organizes the platform into four primary tiers:
1. **Presentation Tier (Scholarly Web Portal)**: Provides distinct interfaces for Students (profile setup, idea submission, blueprint review, chatbot) and Faculty (supervision dashboard, risk summaries, milestone tracking).
2. **API & Application Gateway Tier**: Manages authentication, session state, CORS, profile persistence, and dispatches requests to the Agent Orchestrator.
3. **Multi-Agent Orchestration Tier**: Coordinates the execution sequence of specialized agents via LangChain, maintaining shared project state across the project lifecycle.
4. **Data & Storage Tier**: Persists relational entities (Users, Projects, Milestones, Agent Logs) and vector embeddings.

### High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph PresentationTier["Presentation Tier (Scholarly Academic Interface)"]
        SP["Student Portal\n- Profile Onboarding\n- 2-3 Line Idea Submission\n- Feasibility & Blueprint Review"]
        FP["Faculty Supervision Portal\n- Student Roster & Proposals\n- Health & Feasibility Overview\n- Risk & Delay Indicators"]
    end

    subgraph APITier["Application & API Gateway Tier (Python / Flask)"]
        AUTH["Role Switcher & Session Auth"]
        PROFAPI["Profile Management API"]
        IDEAAPI["Project Idea & Blueprint API"]
        FACAPI["Faculty Monitoring API"]
    end

    subgraph AgentTier["LangChain Multi-Agent Orchestration Pipeline"]
        ORCH["Agent Orchestrator\n(State Coordinator)"]
        
        subgraph ActiveMilestone1["Milestone 1 Active Agent"]
            A1["Agent 1: Feasibility Analysis Agent\n- Problem Clarification\n- Skill-Gap Matching\n- 0-100 Feasibility Score\n- Kickoff: 'Let's start working on it!'"]
        end

        subgraph PlannedPhase2["Phase 2 Scheduled Agents"]
            A2["Agent 2: Scope & Tech Stack Agent\n- Deliverables & Non-Goals\n- Stack Recommendation"]
            A3["Agent 3: Milestone & Timeline Agent\n- Week-by-Week WBS\n- Dependencies & Milestones"]
            A4["Agent 4: Risk & Mitigation Agent\n- Blocker Identification\n- Contingency Protocols"]
        end

        subgraph PlannedPhase3["Phase 3 & 4 Mentoring & Analytics"]
            RAG["Conversational AI Mentor (RAG)\n- Academic Syllabus & Docs\n- In-context Milestone Check-ins"]
            TRACK["Progress Tracker & Re-Planner\n- Milestone Delay Detection\n- Adaptive Timeline Adjustment"]
        end
    end

    subgraph DataTier["Persistence Tier (Database & File Store)"]
        DB[("Application Database\n(SQLite / SQLAlchemy)\n- Users & Academic Profiles\n- Project Ideas & Blueprints\n- Agent Logs & Audit Trails")]
        VDB[("Vector Store (Phase 3 RAG)\n- Academic Bylaws & Rubrics\n- Project Artifacts")]
    end

    SP -->|User Profile & Idea Submission| APITier
    FP -->|Supervision Queries| APITier
    APITier --> DB
    IDEAAPI --> ORCH
    ORCH --> A1
    A1 -->|Structured Feasibility Output| ORCH
    ORCH -.->|Phase 2 Execution| A2 --> A3 --> A4
    ORCH --> DB
    A1 -->|"Response Payload"| IDEAAPI
    IDEAAPI -->|"Kickoff Banner & Feasibility Blueprint"| SP
    DB --> FACAPI --> FP
```

---

## 4. Low-Level Component Design & Agent Mechanics

### 4.1 Agent 1: Feasibility Analysis Agent (LangChain Implementation)

Agent 1 is the entry point of the multi-agent pipeline. Its contract requires taking an unstructured, rough 2–3 line project idea, marrying it with the student’s profile context, and producing a structured academic evaluation.

#### LangChain Pipeline Structure:
```
Raw Submission -> Input Validation Lambda -> LangChain PromptTemplate -> Local Semantic Inference / LLM -> Pydantic Schema Validation -> Persisted Project Record
```

#### Low-Level Data Flow:
1. **Input Context Aggregation**:
   - `idea_text`: The 2–3 sentence concept submitted by the student.
   - `domain`: Selected academic discipline (e.g., Computer Vision & Deep Learning, NLP & LLMs).
   - `student_profile`: Name, Degree Program, Department, Current Semester, Technical Skills, and Areas of Interest.
2. **Deterministic & Semantic Parsing**:
   - Analyzes technical tokens (e.g., `camera`, `yolo`, `rag`, `sensor`, `microcontroller`, `blockchain`).
   - Evaluates description length and specificity: applies length penalties if under-specified (< 8 words) or rewards concrete problem descriptions.
   - Cross-references declared student skills (`User.skills`) against the identified technology domains to compute the **Skill-Match Index**.
3. **Timeline & Complexity Calibration**:
   - Maps complexity against a standard **12–16 week academic semester**.
   - Multi-domain combinations (e.g., IoT + Deep Learning + Blockchain) trigger scope-creep adjustments and advisory notices.
4. **Structured Schema Output (Pydantic `FeasibilityReportSchema`)**:
   - `welcome_banner`: `"Let's start working on it!"`
   - `problem_formulation`: Refined, publication-style problem statement.
   - `feasibility_score`: Integer (0 to 100).
   - `feasibility_verdict`: High / Moderate / Complex.
   - `matched_skills`: Skills the student already possesses that directly apply.
   - `recommended_skills_to_learn`: High-priority learning curve items.
   - `key_assumptions_and_constraints`: Data availability, compute limits, hardware acquisition.
   - `immediate_action_items`: 3–4 practical first steps for the upcoming week.
   - `reasoning_trace`: Transparent chain-of-thought logging for faculty auditability.

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student Researcher
    participant UI as Web Portal (Frontend)
    participant API as Flask REST Gateway
    participant Orch as Agent Orchestrator
    participant FeasAgent as Agent 1: Feasibility (LangChain)
    participant DB as SQLite / SQLAlchemy
    actor Faculty as Faculty Advisor

    Student->>UI: Fill Academic Profile (Name, Degree, Skills, Interests)
    UI->>API: POST /api/user/profile
    API->>DB: Save User & Profile Record
    API-->>UI: Profile Confirmed

    Student->>UI: Enter 2-3 line idea & select domain
    UI->>API: POST /api/project/submit
    API->>Orch: process_new_project_idea(idea_text, domain, student_profile)
    Orch->>FeasAgent: evaluate_idea() via LangChain Runnable
    FeasAgent->>FeasAgent: Extract complexity tokens, match skills, compute feasibility
    FeasAgent-->>Orch: Structured Feasibility JSON
    Orch->>DB: Insert ProjectIdea & AgentLog
    Orch-->>API: Blueprint envelope
    API-->>UI: HTTP 200 { "welcome_banner": "Let's start working on it!", ... }
    UI-->>Student: Display Kickoff Banner, 91% Feasibility Gauge, Skill Alignment & Action Plan

    Faculty->>UI: Switch to Faculty Mode
    UI->>API: GET /api/faculty/overview
    API->>DB: Query Projects & Student Profiles
    API-->>UI: Return Supervised Student Proposals & Scores
    UI-->>Faculty: Display Submissions Table & Health Metrics
```

---

## 5. Database Schema & Data Models

The data layer is modeled using SQLAlchemy ORM to enforce relational integrity, auditability, and structured JSON encapsulation.

### Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ PROJECT_IDEA : "submits"
    PROJECT_IDEA ||--o{ AGENT_LOG : "generates"
    PROJECT_IDEA ||--o{ MILESTONE : "planned_in (Phase 2)"

    USER {
        int id PK
        string username UK
        string role "student | faculty"
        string name
        string email UK
        string degree
        string department
        string semester
        string institution
        string roll_number
        text interests_json "JSON array of interests"
        text skills_json "JSON array of skills"
        text achievements "Honors, certifications, papers"
        boolean profile_completed
        datetime created_at
    }

    PROJECT_IDEA {
        int id PK
        int user_id FK
        string title
        text raw_description "2-3 lines rough student idea"
        string domain
        string status "feasibility_evaluated | planning"
        int feasibility_score "0 to 100"
        text feasibility_report_json "Structured LangChain Output"
        datetime created_at
    }

    AGENT_LOG {
        int id PK
        int project_idea_id FK
        string agent_name "Agent 1: Feasibility Agent"
        text prompt_used
        text thought_process "LangChain reasoning chain"
        text response_payload "JSON response"
        datetime created_at
    }

    MILESTONE {
        int id PK
        int project_idea_id FK
        int week_number "Weeks 1 to 16"
        string milestone_title
        text deliverables
        string status "pending | in_progress | completed | delayed"
    }
```

---

## 6. System Workflow & Methodological Blueprint

The methodology adheres to an **Iterative AI-Guided Academic Lifecycle**:

```
[Phase 1: Milestone 1] (Completed)
Onboarding & Profile Calibration ➔ 2-3 Line Idea Submission ➔ LangChain Agent 1 Feasibility Analysis ➔ Kickoff Banner ("Let's start working on it!")

         │
         ▼
[Phase 2: Milestone 2 & 3]
Agent 2: Project Scope & Tech Stack ➔ Agent 3: Milestone & Timeline ➔ Agent 4: Risk & Mitigation ➔ Integrated Blueprint Generation

         │
         ▼
[Phase 3: Milestone 3]
RAG Conversational Mentor Check-ins ➔ Progress Tracking ➔ Blocker Detection ➔ Automated Re-Planning Cycle

         │
         ▼
[Phase 4: Milestone 4]
Faculty Monitoring Dashboard ➔ Health Scoring ➔ Automated Synopsis & Methodology Report Generation ➔ Final Evaluation
```

### Workflow Rules (Preserving Reliability & Human Oversight):
1. **Source of Truth Integrity**: AI agent outputs are not final until accepted and stored in the database.
2. **Structured Predictability**: Every agent uses Pydantic schema validation so downstream agents receive strictly typed contracts.
3. **Human-in-the-Loop Faculty Authority**: AI agents guide and advise; formal academic approval, grading, and defense evaluation remain strictly with faculty mentors.
4. **Traceable Re-Planning**: When project delays occur (e.g., unavailable dataset), the orchestrator triggers plan revision with version history, preventing silent plan substitution.

---

## 7. Milestone 1 Implementation Verification

### Accomplished Deliverables:
1. **Scholarly Academic Interface**:
   - Implemented high-contrast, academic UI with dark slate themes, vibrant emerald/indigo indicators, and crisp typography.
   - Dual-role authentication and instantaneous role switcher between Student and Faculty personas.
2. **Student Profile Onboarding**:
   - Modal and dashboard interface capturing Full Name, Academic Qualifications (Degree, Department, Semester, Institution, Roll Number), Skills with interactive preset chips and custom additions, Academic Interests, and Achievements.
3. **Idea Submission & Intake**:
   - 2–3 line input console with live character counter, domain specialization picker, and quick preset test buttons.
4. **LangChain Feasibility Analysis Agent**:
   - Implemented using `langchain_core.runnables` and `PromptTemplate`.
   - Runs 100% locally out-of-the-box with deterministic heuristic NLP and skill-gap matching.
   - Outputs the motivational banner: `"Let's start working on it!"`, feasibility percentage, formulated academic problem statement, skill matches, assumptions, and immediate next steps.
   - Features an inspectable LangChain Chain-of-Thought accordian.
5. **Faculty Dashboard Preview**:
   - Supervised student submissions table, average feasibility metrics, and student profile inspection.
6. **Automated Test Suite**:
   - 7/7 test suites passing in `tests/test_agent.py` and `tests/test_api.py`.

---

## 8. Multi-Agent Development Roadmap (Milestones 2–4)

```mermaid
gantt
    title Academic Project Mentor Development Milestones
    dateFormat  YYYY-MM-DD
    section Milestone 1
    Architecture & Models           :done, m1_1, 2026-11-01, 7d
    Profile & Idea Intake UI        :done, m1_2, 2026-11-08, 4d
    LangChain Feasibility Agent 1   :done, m1_3, 2026-11-12, 3d
    section Milestone 2
    Agent 2: Scope & Tech Stack     :active, m2_1, 2026-11-15, 7d
    Agent 3: Milestone & Timeline   :m2_2, after m2_1, 5d
    Multi-Agent Blueprint Assembler :m2_3, after m2_2, 4d
    section Milestone 3
    Agent 4: Risk Mitigation       :m3_1, 2026-12-01, 6d
    RAG Conversational Mentor       :m3_2, after m3_1, 8d
    Adaptive Re-planning Engine     :m3_3, after m3_2, 6d
    section Milestone 4
    Faculty Analytics Dashboard    :m4_1, 2026-12-21, 7d
    Document & Report Generator     :m4_2, after m4_1, 5d
    End-to-End System Demo          :m4_3, after m4_2, 3d
```

### Detailed Milestone Breakdown:

#### Milestone 2 (Weeks 3–4): Full Blueprint Multi-Agent Pipeline
- **Agent 2 (Project Scope & Technology Stack Agent)**:
  - Considers Agent 1's feasibility findings.
  - Distinguishes in-scope features from non-goals/exclusions.
  - Generates recommended library versions, database architectures, and hardware prerequisites.
- **Agent 3 (Milestone & Timeline Planning Agent)**:
  - Generates week-by-week work breakdown structures (Weeks 1 to 16).
  - Flags critical path dependencies and concrete weekly deliverables.
- **Blueprint Aggregator**:
  - Combines outputs into a unified downloadable Project Blueprint.

#### Milestone 3 (Weeks 5–6): RAG Conversational Mentor & Adaptive Re-Planning
- **RAG Conversational Agent**:
  - Implements vector search (ChromaDB / FAISS) over college academic rubrics, submission guidelines, and reference literature.
  - Answers student coding, architecture, and documentation questions grounded in their specific project context.
- **Progress Tracker & Re-Planning Loop**:
  - Student weekly check-in forms.
  - If a blocker is reported (e.g., API deprecation, dataset unavailable), Agent 4 (Risk Agent) and Agent 3 automatically formulate an alternate schedule or mitigation path for student review.

#### Milestone 4 (Weeks 7–8): Faculty Supervision Dashboard & Document Generator
- **Faculty Monitoring Dashboard**:
  - Real-time project health indicators (On Track / At Risk / Delayed).
  - AI-generated student progress summaries highlighting teams needing intervention.
- **Automated Document Generator**:
  - Generates formal IEEE-style Project Synopses, System Methodologies, and Weekly Progress Reports ready for faculty grading and submission.

---
*Prepared as the official architectural reference for the AI Academic Project Progress Tracking Platform.*
