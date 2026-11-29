# 🎓 Mentora – AI Academic Project Mentor

An intelligent, AI-powered academic mentoring platform designed to guide students through their academic project journey, from idea selection to project planning and implementation.

Developed as part of the **Infosys Springboard Internship Program**.

## 📌 Project Overview

Mentora provides personalized academic project guidance using a multi-agent AI architecture. The platform analyzes project ideas, evaluates technical feasibility, recommends suitable technologies, assesses student skills, and assists with project planning.

The objective is to bridge the gap between students' academic knowledge and practical project development.

## ✨ Key Features

- Personalized student profiles
- AI-powered project feasibility analysis
- Project scope and technology recommendations
- Technical skill assessment through AI-generated quizzes
- Skill gap identification
- Academic project planning and timeline generation
- Personalized learning resource recommendations
- Interactive student dashboard
- Persistent project and assessment data

## 🤖 Multi-Agent Architecture

| Agent | Function |
|---|---|
| Feasibility Analysis Agent | Evaluates project feasibility, risks and complexity. |
| Project Scope & Technology Stack Agent | Recommends suitable technologies, identifies skill gaps and assists with defining project scope. |
| Academic Plan & Timeline Agent | Generates structured project plans and development milestones. |
| Skill Assessment Agent | Generates technical quizzes and evaluates student knowledge. |
| Resource & Learning Path Agent | Provides personalized learning guidance and resources. |
| Mentor RAG Chatbot | Intended to provide context-aware academic assistance. |

An Agent Orchestrator coordinates the agents and manages the flow of information between system components.

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript, Tailwind CSS |
| Backend | Python, Flask |
| Database | SQLite |
| ORM | SQLAlchemy |
| AI Integration | Google Gemini API |
| AI Framework | LangChain, Google GenAI SDK |
| Data Validation | Pydantic |
| Version Control | Git, GitHub |

## 🏗️ System Architecture

```text
          Student Interface
                  |
           Flask Backend
                  |
          Agent Orchestrator
                  |
     +------------+------------+
     |            |            |
 Feasibility   Technology    Timeline
    Agent      Stack Agent     Agent
     |            |            |
     +------------+------------+
                  |
       Skill Assessment Agent
                  |
        Learning & Mentoring
                  |
          SQLite Database
```

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/kamna2424/Infosys-Project.git
cd Infosys-Project
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

### 3. Activate the virtual environment

Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Linux/macOS:

```bash
source .venv/bin/activate
```

### 4. Install dependencies

```bash
pip install -r requirements.txt
```

### 5. Configure environment variables

Create a `.env` file in the project root and configure the required API credentials according to the agent implementation in your branch.

Never commit API keys or sensitive credentials to GitHub.

### 6. Run the application

```bash
python app.py
```

Open the application in your browser:

http://127.0.0.1:5000

## 📂 Project Structure

```text
Infosys-Project/
├── agents/
│   ├── feasibility_agent.py
│   ├── orchestrator.py
│   └── Other agent modules
├── static/
├── templates/
├── app.py
├── config.py
├── database.py
├── models.py
├── requirements.txt
├── .gitignore
└── README.md
```

## 🎯 Project Objectives

- Simplify academic project selection and planning.
- Provide personalized AI-driven recommendations.
- Identify technical skill gaps.
- Recommend practical and suitable technology stacks.
- Improve students' project development readiness.
- Support structured and independent learning.

## 📈 Development Status

🚧 **Currently under active development.**

The project follows a milestone-based development approach. Individual agents are developed and tested in separate feature branches before integration.

- Milestone 1 – Foundation and feasibility analysis
- Milestone 2 – Agent development and feature enhancement
- Integration and system testing – Upcoming

## 👥 Contributors

Developed collaboratively by the project team as part of the Infosys Springboard Internship Program.

## 🙏 Acknowledgements

Special thanks to Infosys Springboard, our project mentor and all team members for their guidance, support and contributions throughout the development process.

---

**Mentora – Empowering students to turn ideas into successful academic projects.**
