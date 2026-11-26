# AI-Guided Academic Project Progress Tracking Platform
# Milestone 1: Master Technical, Architectural & Agentic Specification Document

---

## 1. Executive Summary & Purpose

The **AI-Guided Academic Project Progress Tracking Platform** is an intelligent, agentic mentorship system built to guide undergraduate and postgraduate engineering students through the complete academic capstone lifecycle.

### The Real-World Academic Friction Points Addressed:
1. **Unrealistic & Ambiguous Scoping**: Students often submit proposals that are either overly simplistic (lacking academic merit) or overwhelmingly massive (e.g., "Build an entire AI Operating System with Blockchain and Robotics in 14 weeks").
2. **Hidden Skill Gaps**: Students select ambitious tech stacks (e.g., PyTorch, ROS, Solidity) without realizing the steep learning curve required relative to their current skill foundation.
3. **Faculty Bandwidth Bottlenecks**: Academic advisors supervise dozens of project teams concurrently. They lack the time to conduct detailed feasibility audits, weekly risk assessments, or personalized skill diagnostics for every team.
4. **Absence of Early Actionable Feedback**: Students often wait weeks for initial project approval, delaying actual execution until the mid-semester evaluation.

### What Milestone 1 Delivers:
Milestone 1 delivers the operational foundation of this platform:
- An **authentic academic web portal and bespoke student studio** (no generic admin dashboards, no exposed robotic jargon in the student-facing space).
- **Full Authentication & Role Handling**: Independent Sign Up and Sign In for **Students** and **Faculty Advisors** (no pre-seeded or hardcoded logged-in dummy users).
- **Profile Onboarding Wizard**: Collects full academic qualifications (Degree, Department, Semester, Roll Number, Institution), technical skills (interactive preset and custom tags), areas of interest, and prior achievements.
- **2–3 Line Project Idea Intake**: An intuitive submission console where students briefly describe their concept.
- **Agent 1: Feasibility Analysis Agent (LangChain-powered)**: Ingests the idea and student profile, evaluates technical viability, aligns student skills, checks 12–16 week semester constraints, and issues the official motivating response: **"Let's start working on it!"** alongside a structured project readiness report.
- **Faculty Supervision Space**: Provides advisors with visibility into incoming student proposals, capability profiles, and feasibility ratings.

---

## 2. Complete Technology Stack & Specifications

The system is architected with a **local-first, privacy-preserving, modular paradigm**, allowing academic institutions to run the platform on-premises with zero paid cloud API dependencies, while maintaining modular interfaces for external Large Language Models (LLMs) and vector stores.

```
+---------------------------------------------------------------------------------------+
|                                    PRESENTATION LAYER                                 |
|   HTML5  *  Tailwind CSS  *  Plus Jakarta Sans & Outfit Fonts  *  FontAwesome Icons   |
|            Vanilla ES6+ JavaScript  *  Responsive Academic Studio Design              |
+---------------------------------------------------------------------------------------+
                                           |
                                  REST APIs / JSON
                                           |
+---------------------------------------------------------------------------------------+
|                                APPLICATION & GATEWAY LAYER                            |
|             Python 3.11  *  Flask 3.0.3  *  Flask-CORS  *  Werkzeug Security          |
|              Session Auth  *  Role-Based Access (Student / Faculty)                   |
+---------------------------------------------------------------------------------------+
                                           |
                      LangChain Runnables & Pydantic Schemas
                                           |
+---------------------------------------------------------------------------------------+
|                             AI AGENT & ORCHESTRATION LAYER                            |
|      LangChain Core 1.8.0  *  LangChain Community 0.4.2  *  LangGraph 1.2.22           |
|            Agent 1: Feasibility & Idea Intake Agent (Local Heuristic Engine)           |
|                Pydantic V2 Output Validation  *  Agent Audit Logger                   |
+---------------------------------------------------------------------------------------+
                                           |
                                    SQLAlchemy ORM
                                           |
+---------------------------------------------------------------------------------------+
|                                    PERSISTENCE LAYER                                  |
|       SQLite Relational Database (academic_mentor.db)  *  JSON-Serialized Fields      |
|             Future: ChromaDB / FAISS Vector Store  *  PyTorch / Scikit-Learn          |
+---------------------------------------------------------------------------------------+
```

### Detailed Tech Stack Matrix

| Category | Component / Library | Version | Purpose & Rationale |
| :--- | :--- | :--- | :--- |
| **Backend Runtime** | **Python** | `3.11.5` | Standard language for AI, data science, and modern agentic engineering. |
| **Web Server Framework** | **Flask** | `3.0.3` | Lightweight, fast, deterministic WSGI framework for REST API endpoints and asset serving. |
| **Authentication & Security**| **Werkzeug Security** | `3.0.4` | Salted SHA-256 password hashing (`generate_password_hash`, `check_password_hash`) and session cookie handling. |
| **Cross-Origin Handling** | **Flask-CORS** | `6.0.5` | Enables clean cross-origin requests for decoupled frontends or API testing tools. |
| **Agentic Framework** | **LangChain** | `1.5.0` | High-level agent abstraction, chaining, and runnable pipelines. |
| **Agent Primitives** | **LangChain Core** | `1.8.0` | `RunnableLambda`, `PromptTemplate`, structured input/output pipelines. |
| **Agent Ecosystem** | **LangChain Community**| `0.4.2` | Connectors for local and cloud LLMs (Ollama, HuggingFace, OpenAI, Anthropic). |
| **Graph Coordination** | **LangGraph** | `1.2.22` | Graph-based state machine foundation for Phase 2 multi-agent loops. |
| **Data Validation** | **Pydantic** | `2.9.1` | Runtime type validation and schema enforcement (`FeasibilityReportSchema`). |
| **ORM / Data Access** | **SQLAlchemy** | `2.0.43` | Relational abstraction for SQLite database with zero-config local persistence. |
| **Frontend Styling** | **Tailwind CSS** | CDN v3 | Modern utility-first CSS framework for academic navy/slate theme and responsive layouts. |
| **Typography** | **Google Fonts** | Web Fonts | `Plus Jakarta Sans` for clean body readability; `Outfit` for distinguished scholarly titles. |
| **Icons** | **FontAwesome Free** | `6.4.0` | Academic and technical iconography (graduation cap, chips, gauges, folders). |
| **Automated Testing** | **Python `unittest`** | Standard Lib | Full integration and unit test coverage for agents, APIs, and auth models. |

---

## 3. The AI Agent Deep Dive: "Kaise Kiya, Kya Kiya, What We Used"

This section provides an exhaustive explanation of the **Agent 1: Feasibility Analysis Agent**, answering exactly how it was designed, what it does under the hood, and the technical mechanics behind it.

### 3.1 What We Used (Libraries & Primitives)
- **`langchain_core.prompts.PromptTemplate`**: Used to construct standardized, reusable prompt blueprints containing variable slots (`{idea_text}`, `{domain}`, `{student_name}`, `{degree}`, `{skills}`, `{interests}`).
- **`langchain_core.runnables.RunnableLambda`**: Built modular, functional pipeline nodes. One node cleans and structures inputs; the second executes the inference and scoring; the output is pipelined through schema validation.
- **`pydantic.BaseModel` & `pydantic.Field`**: Defined the strict data contract (`FeasibilityReportSchema`). Every response from the agent must conform to this schema, ensuring zero missing fields or malformed JSON.
- **Deterministic Semantic Parsing Engine**: Built a local natural language processing analyzer that uses regex tokenization, domain ontology trees, and skill-gap matrices to evaluate complexity without requiring an external paid API key.

### 3.2 Kya Kiya (What the Agent Actually Does)
When a student submits a 2–3 line idea, the agent performs six distinct analytical operations:

1. **Input Normalization & Student Context Extraction**:
   - Cleans the raw idea string.
   - Extracts the student’s profile: declared skills (`User.skills`), academic degree, semester, institution, and declared interests.
2. **Technical Complexity & Domain Vector Classification**:
   - Scans the submitted idea for computational keywords across seven technical disciplines:
     - `computer_vision`: camera, video, image, yolo, detection, face, gaze, segmentation.
     - `nlp_llm`: nlp, text, language, chatbot, rag, summarization, llm, transformer, bert.
     - `iot_hardware`: iot, sensor, arduino, raspberry pi, esp32, drone, embedded.
     - `blockchain`: blockchain, smart contract, crypto, ethereum, web3, ledger.
     - `deep_learning`: neural network, cnn, rnn, lstm, gan, diffusion, weights.
     - `web_fullstack`: web, portal, dashboard, app, platform, frontend, backend, api.
     - `cloud_distributed`: cloud, docker, kubernetes, microservices, scalable, distributed.
3. **Skill-Gap Alignment Calculation**:
   - Cross-references the detected technologies with the student's declared skills.
   - Computes:
     - **Matched Skills**: What the student already knows that directly powers this project.
     - **Recommended Skills**: High-priority libraries or methodologies the student must learn (e.g., if Computer Vision is detected but the student only knows Python, it recommends OpenCV, PyTorch, and YOLO).
4. **Feasibility & Project Readiness Scoring (0 to 100)**:
   - Starts with an academic baseline score of `75` (typical undergraduate semester scope).
   - **Length & Specificity Penalty/Reward**:
     - Underspecified ideas (< 8 words) receive a `-15` penalty.
     - Well-articulated ideas (≥ 20 words) receive a `+5` reward.
   - **Skill Alignment Adjustment**:
     - ≥ 3 matching skills: `+12` (strong foundation).
     - 1–2 matching skills: `+5`.
     - 0 matching skills: `-8` (significant learning curve).
   - **Scope-Creep Calibration**:
     - Single or dual domain (e.g., Full-Stack + NLP): `+6` (focused MVP).
     - Over-ambitious combinations (e.g., IoT + Blockchain + Deep Learning): `-10` (scope creep risk for 14 weeks).
   - Clamps the final score between `45%` and `96%`.
5. **Academic Problem Statement Formulation**:
   - Transforms the student's conversational lines into a formal academic problem definition:
     > *"Investigation and engineering of a domain-tailored solution for: '[Student's idea]'. This initiative aims to address the critical gap between computational models and real-world student/user requirements within the '[Domain]' domain."*
6. **Motivational Kickoff & Action Plan**:
   - Emits the explicit kickoff banner: **"Let's start working on it!"**
   - Synthesizes 3–4 immediate, practical action items for Week 1 (e.g., benchmark dataset procurement, baseline script creation, API spec drafting).
   - Formulates key constraints (compute limitations, hardware lead times, testnet deployment).

### 3.3 Kaise Kiya (How We Built It - Step-by-Step Code Architecture)

#### Step 1: Defining the Pydantic Schema
In [`agents/feasibility_agent.py`](file:///c:/Users/kamna/Downloads/Infosys-%20AI%20powered%20mentor/agents/feasibility_agent.py):
```python
class FeasibilityReportSchema(BaseModel):
    welcome_banner: str = Field(default="Let's start working on it!")
    problem_formulation: str
    domain: str
    feasibility_score: int
    feasibility_verdict: str
    timeline_recommendation: str = "12 - 16 Weeks (Typical Capstone Semester)"
    matched_skills: List[str] = []
    recommended_skills_to_learn: List[str] = []
    key_assumptions_and_constraints: List[str] = []
    immediate_action_items: List[str] = []
    next_milestone_preview: str = "Next, we will establish your modular software architecture and week-by-week implementation milestones."
    reasoning_trace: str
```

#### Step 2: Assembling the LangChain Runnable Pipeline
```python
class FeasibilityAgent:
    def __init__(self, mode: str = "local"):
        self.mode = mode
        self.prompt_template = PromptTemplate(
            input_variables=["idea_text", "domain", "student_name", "degree", "skills", "interests"],
            template="..."
        )
        # LangChain Runnable Pipeline combining pre-processing and inference
        self.pipeline = (
            RunnableLambda(self._prepare_inputs)
            | RunnableLambda(self._analyze_locally)
        )
```

#### Step 3: Coordinating via the Agent Orchestrator
In [`agents/orchestrator.py`](file:///c:/Users/kamna/Downloads/Infosys-%20AI%20powered%20mentor/agents/orchestrator.py):
```python
class AgentOrchestrator:
    def __init__(self, mode: str = "local"):
        self.feasibility_agent = FeasibilityAgent(mode=mode)

    def process_new_project_idea(self, idea_text: str, domain: str, student_profile: dict) -> dict:
        feasibility_result = self.feasibility_agent.evaluate_idea(
            idea_text=idea_text,
            domain=domain,
            student_profile=student_profile
        )
        return {
            "status": "evaluated",
            "welcome_banner": feasibility_result.get("welcome_banner", "Let's start working on it!"),
            "feasibility_score": feasibility_result.get("feasibility_score", 0),
            "feasibility_verdict": feasibility_result.get("feasibility_verdict", ""),
            "feasibility_report": feasibility_result
        }
```

---

## 4. MCP (Model Context Protocol) & Context Architecture

The **Model Context Protocol (MCP)** paradigm governs how language models and autonomous agents access external context, tools, and system resources. In Mentora, this design is implemented systematically:

```
+---------------------------------------------------------------------------------------+
|                                    STUDENT CONTEXT                                    |
|   Name, Degree, Department, Semester, Roll Number, Skills Array, Academic Interests   |
+---------------------------------------------------------------------------------------+
                                           |
                                  Context Extraction
                                           |
                                           v
+---------------------------------------------------------------------------------------+
|                                 CONTEXT PROVIDER NODE                                 |
|      Serializes profile into dynamic Prompt Variables & Constraints Matrix           |
+---------------------------------------------------------------------------------------+
                                           |
                         PromptTemplate State Injection
                                           |
                                           v
+---------------------------------------------------------------------------------------+
|                                  AGENT REASONING NODE                                 |
|            Evaluates Submission Against Injected Student Context Bounds              |
+---------------------------------------------------------------------------------------+
                                           |
                           Structured Schema Validation
                                           |
                                           v
+---------------------------------------------------------------------------------------+
|                                  PERSISTENCE ADAPTER                                  |
|        Saves Project Record & Emits Standardized Envelope to Downstream Agents        |
+---------------------------------------------------------------------------------------+
```

### Context Integration Rules:
1. **Dynamic Prompt Contextualization**: The agent never evaluates an idea in a vacuum. It binds the student's background directly into the reasoning loop. A Computer Vision project submitted by a student with Python and OpenCV skills receives a `91%` feasibility rating; the exact same idea submitted with zero matching skills receives an adjusted score with a highlighted learning curve.
2. **Schema-Guaranteed Data Contracts**: Output from Agent 1 is structured via Pydantic so that Phase 2 agents (Agent 2: Scope & Tech Stack, Agent 3: Timeline, Agent 4: Risk) can consume it directly without text extraction heuristics.
3. **Audit Trail Persistence**: Every agent execution creates an `AgentLog` entry storing the exact prompt, thought trace, and response payload for faculty oversight.

---

## 5. System Diagrams (Mermaid)

### 5.1 High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph PresentationLayer["Presentation Layer (Academic Web Portal)"]
        Landing["Landing Page\n(Public Academic Site)"]
        AuthModal["Auth Modal\n(Sign In / Sign Up)"]
        Onboard["Onboarding Screen\n(Profile Completion)"]
        Studio["Student Studio\n(My Academic Space)"]
        FacSpace["Faculty Space\n(Supervision Overview)"]
    end

    subgraph APILayer["API Gateway & Services (Flask & SQLAlchemy)"]
        AuthAPI["/api/auth (Login, Register, Logout)"]
        ProfAPI["/api/user/profile"]
        ProjAPI["/api/project/submit & /my-ideas"]
        FacAPI["/api/faculty/overview"]
    end

    subgraph AgentLayer["Agentic Mentorship Layer (LangChain)"]
        Orchestrator["Agent Orchestrator\n(Workflow State Machine)"]
        FeasAgent["Agent 1: Feasibility Analysis Agent\n- LangChain RunnablePipeline\n- Skill Gap Analyzer\n- Feasibility Scoring Engine\n- Schema Validator"]
    end

    subgraph DatabaseLayer["Relational Data Layer (SQLite)"]
        UsersTable[("users\n(Credentials, Profile, Skills)")]
        IdeasTable[("project_ideas\n(Title, Raw Idea, Score, Report)")]
        LogsTable[("agent_logs\n(Prompts, Thought Trace, Outputs)")]
    end

    Landing -->|Click Get Started / Sign In| AuthModal
    AuthModal -->|Auth Request| AuthAPI
    AuthAPI --> UsersTable
    AuthAPI -->|New Student Session| Onboard
    Onboard -->|Save Profile| ProfAPI
    ProfAPI --> UsersTable
    ProfAPI -->|Enter Workspace| Studio
    Studio -->|Submit 2-3 Line Idea| ProjAPI
    ProjAPI --> Orchestrator
    Orchestrator --> FeasAgent
    FeasAgent -->|Structured Report| Orchestrator
    Orchestrator --> IdeasTable
    Orchestrator --> LogsTable
    ProjAPI -->|"Let's start working on it! + Feasibility Blueprint"| Studio
    FacSpace -->|Fetch Supervision Metrics| FacAPI
    FacAPI --> UsersTable
    FacAPI --> IdeasTable
```

---

### 5.2 Low-Level LangChain Agent Execution Graph

```mermaid
flowchart LR
    subgraph Inputs["1. Raw Input Intake"]
        RawIdea["Raw Idea Text\n(2-3 Lines)"]
        Domain["Academic Domain"]
        Profile["Student Context\n(Skills, Degree, Sem)"]
    end

    subgraph Pipeline["2. LangChain Runnable Sequence"]
        PreNode["RunnableLambda(_prepare_inputs)\n- Clean strings\n- Normalize skill tokens"]
        InferNode["RunnableLambda(_analyze_locally)\n- Detect Tech Vectors\n- Cross-check Skill Matrix\n- Compute Feasibility Score\n- Generate Constraints & Actions"]
        SchemaNode["Pydantic Validation\nFeasibilityReportSchema\n- Enforce types & non-null fields"]
    end

    subgraph Outputs["3. Structured Response Envelope"]
        Banner["Kickoff Banner: 'Let's start working on it!'"]
        Score["Feasibility Score (0-100) & Verdict"]
        Formulation["Academic Problem Statement"]
        SkillRadar["Applicable Skills vs Learning Curve"]
        Constraints["Assumptions & Constraints"]
        ActionItems["Immediate Action Items"]
    end

    RawIdea --> PreNode
    Domain --> PreNode
    Profile --> PreNode
    PreNode --> InferNode
    InferNode --> SchemaNode
    SchemaNode --> Banner
    SchemaNode --> Score
    SchemaNode --> Formulation
    SchemaNode --> SkillRadar
    SchemaNode --> Constraints
    SchemaNode --> ActionItems
```

---

### 5.3 Sequence Flow: End-to-End User Experience

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student
    participant UI as Mentora Web Portal
    participant API as Flask REST Gateway
    participant Orchestrator as Agent Orchestrator
    participant Agent as LangChain Feasibility Agent
    participant DB as SQLite Database

    Student->>UI: Visits http://127.0.0.1:5000 (Landing Page)
    Student->>UI: Clicks 'Get Started' -> Enters Name, Email, Password, Role: Student
    UI->>API: POST /api/auth/register
    API->>DB: Check uniqueness -> Hash password -> Insert User (profile_completed=False)
    API-->>UI: Auth Success (Session active)

    UI->>Student: Displays Onboarding Wizard ("Let's personalize your workspace")
    Student->>UI: Enters Degree, Dept, Semester, Roll No, Skills Chips, Interests
    UI->>API: POST /api/user/profile
    API->>DB: Update User record (profile_completed=True)
    API-->>UI: Profile Confirmed

    UI->>Student: Transitions to "My Academic Studio"
    Student->>UI: Types 2-3 line idea: "Automated attendance using edge CV cameras..."
    Student->>UI: Clicks "Submit Idea to AI Mentor"
    UI->>UI: Displays Mentor Review Spinner
    UI->>API: POST /api/project/submit

    API->>Orchestrator: process_new_project_idea(idea, domain, student_profile)
    Orchestrator->>Agent: evaluate_idea() via LangChain Runnable
    Agent->>Agent: Token Classification -> Skill Matching -> Feasibility Scoring
    Agent-->>Orchestrator: Validated FeasibilityReportSchema JSON
    Orchestrator->>DB: Insert ProjectIdea & AgentLog
    Orchestrator-->>API: Blueprint Envelope
    API-->>UI: HTTP 200 { welcome_banner: "Let's start working on it!", ... }

    UI-->>Student: Displays "🚀 Let's start working on it!", 91% Feasibility Gauge, Formulated Problem, Skill Strengths, Constraints & Immediate Action Plan
```

---

### 5.4 Database Entity-Relationship (ER) Model

```mermaid
erDiagram
    USERS ||--o{ PROJECT_IDEAS : "submits"
    PROJECT_IDEAS ||--o{ AGENT_LOGS : "logs"

    USERS {
        int id PK
        string role "student | faculty"
        string name "Full Name"
        string email UK "Unique email"
        string password_hash "Salted SHA-256 hash"
        string degree "e.g. B.Tech Computer Science"
        string department "e.g. CSE"
        string semester "e.g. 7th Semester"
        string institution "College / University"
        string roll_number "Student ID / Roll No"
        text interests_json "JSON array of domain strings"
        text skills_json "JSON array of skill strings"
        text achievements "Honors & prior project text"
        boolean profile_completed "True once onboarding done"
        datetime created_at "Timestamp"
    }

    PROJECT_IDEAS {
        int id PK
        int user_id FK "References USERS.id"
        string title "Working project title"
        text raw_description "2-3 lines rough student idea"
        string domain "Academic discipline"
        string status "reviewed | planning"
        int feasibility_score "Calibrated 0-100 score"
        text feasibility_report_json "Full Pydantic report JSON"
        datetime created_at "Submission timestamp"
    }

    AGENT_LOGS {
        int id PK
        int project_idea_id FK "References PROJECT_IDEAS.id"
        string agent_name "Agent 1: Feasibility Agent"
        text prompt_used "Input idea and parameters"
        text thought_process "Internal reasoning trace"
        text response_payload "JSON payload returned"
        datetime created_at "Execution timestamp"
    }
```

---

## 6. Development Milestones & Roadmap (Milestones 1 to 4)

```mermaid
timeline
    title Mentora Development Roadmap
    Milestone 1 (Completed) : Architecture & Schema Design : Real Authentication & Role Handling : Onboarding Profile Wizard : LangChain Feasibility Agent 1 : Kickoff Response ("Let's start working on it!") : Faculty Supervision Space Preview
    Milestone 2 (Weeks 3-4) : Agent 2 Scope & Tech Stack : Agent 3 Milestone & Timeline Planner : Multi-Agent State Orchestrator : Comprehensive Project Blueprint Generator
    Milestone 3 (Weeks 5-6) : Agent 4 Risk & Mitigation : RAG Conversational AI Mentor : Vector Store (ChromaDB) for Syllabi : Adaptive Re-planning Engine
    Milestone 4 (Weeks 7-8) : Faculty Monitoring Analytics : Project Health Scoring : Automated Report Generator (Synopsis & Methodology) : End-to-End System Demo
```

### Detailed Breakdown of Upcoming Phases:

#### Milestone 2 (Phase 2): Multi-Agent Blueprint Pipeline
- **Agent 2: Project Scope & Technology Stack Agent**: Takes Agent 1's problem statement and defines strictly in-scope modules versus out-of-scope non-goals, generating specific library dependencies, database schemas, and architectural topologies.
- **Agent 3: Milestone & Timeline Planning Agent**: Converts the project scope into a granular week-wise Gantt schedule (Weeks 1 to 16) with dependencies and expected deliverables.
- **Blueprint Assembler**: Merges Agent 1, 2, and 3 outputs into a formal, downloadable academic blueprint document.

#### Milestone 3 (Phase 3): RAG Conversational Mentor & Adaptive Re-Planning
- **RAG Chatbot Mentor**: Embeds academic guidelines, institution submission rubrics, and reference literature into a vector store (ChromaDB / FAISS) using sentence embeddings. Students can query coding problems or documentation doubts grounded in their project context.
- **Adaptive Re-Planning Engine**: When students submit weekly progress updates indicating delays (e.g., hardware delay, unavailable dataset), Agent 4 (Risk Agent) and Agent 3 automatically adjust subsequent milestones and flag mitigation strategies for student and faculty review.

#### Milestone 4 (Phase 4): Faculty Supervision Dashboard & Document Generator
- **Faculty Supervision Analytics**: Consolidated faculty health dashboard with color-coded risk indicators (On Track / At Risk / Stalled) and automated weekly progress summaries.
- **Document Generator**: One-click generation of formal academic project artifacts (IEEE-style Project Synopsis, Methodology Chapter, and Final Progress Reports).

---

## 7. Verification, Testing & System Validation

The entire system was verified through automated unit and integration tests and live browser validation.

### Automated Test Suite Execution:
```bash
python -m unittest discover tests
```
```
Ran 5 tests in 1.262s
OK
[Database] Schema verified and tables created.
```

### Test Case Verification Matrix:
1. `test_get_config`: Confirms academic domains and common skills lists are available.
2. `test_auth_and_profile_flow`: Validates user registration, password hashing, session state, profile onboarding completion, and logout.
3. `test_submit_project_idea`: Validates the end-to-end idea intake pipeline, ensuring the LangChain agent generates the `"Let's start working on it!"` banner, computes a feasibility score ≥ 75, identifies skill matches, and stores the record in SQLite.
4. `test_my_ideas`: Confirms students can retrieve their private portfolio of evaluated ideas.
5. `test_faculty_flow`: Validates faculty role registration and supervision metrics aggregation.

---
*Mentora AI • Technical and Architectural Master Document • Milestone 1 Approved*
