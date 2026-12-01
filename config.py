import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "academic-mentor-dev-secret-key-2026")
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL", f"sqlite:///{BASE_DIR / 'academic_mentor.db'}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # AI Agent Configuration
    # AGENT_MODE can be: "local" (deterministic/heuristic fallback), "ollama", "openai", "gemini"
    AGENT_MODE = os.environ.get("AGENT_MODE", "local")
    LLM_MODEL = os.environ.get("LLM_MODEL", "local-feasibility-v1")
    GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
    
    # Academic Preset Data
    DOMAINS = [
        "Artificial Intelligence & Machine Learning",
        "Natural Language Processing & LLMs",
        "Computer Vision & Deep Learning",
        "Web Applications & Full-Stack Systems",
        "Cloud Computing & Distributed Systems",
        "Cybersecurity & Blockchain",
        "Internet of Things (IoT) & Embedded Systems",
        "Data Science & Predictive Analytics",
        "HealthTech & Biomedical Informatics",
        "EdTech & Smart Learning Platforms"
    ]
    
    COMMON_SKILLS = [
        "Python", "JavaScript", "React", "Node.js", "Django", "Flask",
        "FastAPI", "PyTorch", "TensorFlow", "Scikit-Learn", "OpenCV",
        "SQL", "PostgreSQL", "MongoDB", "Docker", "Git", "REST APIs",
        "LangChain", "Vector Databases", "Prompt Engineering"
    ]
