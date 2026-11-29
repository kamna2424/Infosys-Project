from datetime import datetime
import json
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import declarative_base, relationship
from werkzeug.security import generate_password_hash, check_password_hash

Base = declarative_base()

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    role = Column(String(20), nullable=False, default="student")  # 'student' or 'faculty'
    name = Column(String(120), nullable=False)
    email = Column(String(120), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    
    # Academic Qualifications & Profile Details
    degree = Column(String(120), default="")
    department = Column(String(120), default="")
    semester = Column(String(50), default="")
    institution = Column(String(150), default="")
    roll_number = Column(String(50), default="")
    
    # Skills, Interests, Achievements stored as JSON strings
    interests_json = Column(Text, default="[]")
    skills_json = Column(Text, default="[]")
    achievements = Column(Text, default="")
    
    profile_completed = Column(Boolean, default=False)
    skill_assessment_completed = Column(Boolean, nullable=False, default=False)
    skill_assessment_json = Column(Text, nullable=False, default="{}")
    skill_assessment_quiz_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime, default=datetime.utcnow)

    @property
    def skill_assessment(self):
        try:
            result = json.loads(self.skill_assessment_json or "{}")
            return result if isinstance(result, dict) else {}
        except (TypeError, ValueError):
            return {}

    @skill_assessment.setter
    def skill_assessment(self, value):
        self.skill_assessment_json = json.dumps(
            value if isinstance(value, dict) else {}
        )

    @property
    def skill_assessment_quiz(self):
        try:
            result = json.loads(self.skill_assessment_quiz_json or "{}")
            return result if isinstance(result, dict) else {}
        except (TypeError, ValueError):
            return {}

    @skill_assessment_quiz.setter
    def skill_assessment_quiz(self, value):
        self.skill_assessment_quiz_json = json.dumps(
            value if isinstance(value, dict) else {}
        )

    # Relationships
    project_ideas = relationship("ProjectIdea", back_populates="student", cascade="all, delete-orphan")

    def set_password(self, password: str):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        if not self.password_hash:
            return False
        return check_password_hash(self.password_hash, password)

    @property
    def interests(self):
        try:
            return json.loads(self.interests_json or "[]")
        except Exception:
            return []

    @interests.setter
    def interests(self, value):
        self.interests_json = json.dumps(value if isinstance(value, list) else [])

    @property
    def skills(self):
        try:
            return json.loads(self.skills_json or "[]")
        except Exception:
            return []

    @skills.setter
    def skills(self, value):
        self.skills_json = json.dumps(value if isinstance(value, list) else [])

    def to_dict(self):
        return {
            "id": self.id,
            "role": self.role,
            "name": self.name,
            "email": self.email,
            "degree": self.degree or "",
            "department": self.department or "",
            "semester": self.semester or "",
            "institution": self.institution or "",
            "roll_number": self.roll_number or "",
            "interests": self.interests,
            "skills": self.skills,
            "achievements": self.achievements or "",
            "profile_completed": self.profile_completed,
            "skill_assessment_completed": bool(self.skill_assessment_completed),
            "skill_assessment": self.skill_assessment,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }


class ProjectIdea(Base):
    __tablename__ = "project_ideas"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(200), nullable=False)
    raw_description = Column(Text, nullable=False)
    domain = Column(String(150), nullable=False)
    
    status = Column(String(50), default="reviewed")
    feasibility_score = Column(Integer, default=0)
    feasibility_report_json = Column(Text, default="{}")
    timeline_json = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    student = relationship("User", back_populates="project_ideas")
    agent_logs = relationship("AgentLog", back_populates="project_idea", cascade="all, delete-orphan")

    @property
    def feasibility_report(self):
        try:
            return json.loads(self.feasibility_report_json or "{}")
        except Exception:
            return {}

    @feasibility_report.setter
    def feasibility_report(self, value):
        self.feasibility_report_json = json.dumps(value if isinstance(value, dict) else {})

    @property
    def timeline(self):
        try:
            return json.loads(self.timeline_json or "null")
        except (TypeError, ValueError):
            return None

    @timeline.setter
    def timeline(self, value):
        self.timeline_json = json.dumps(value) if isinstance(value, dict) else None

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "student_name": self.student.name if self.student else "Student",
            "student_dept": self.student.department if self.student else "",
            "student_roll": self.student.roll_number if self.student else "",
            "title": self.title,
            "raw_description": self.raw_description,
            "domain": self.domain,
            "status": self.status,
            "feasibility_score": self.feasibility_score,
            "feasibility_report": self.feasibility_report,
            "timeline": self.timeline,
            "created_at": self.created_at.strftime("%b %d, %Y - %H:%M") if self.created_at else ""
        }


class AgentLog(Base):
    __tablename__ = "agent_logs"

    id = Column(Integer, primary_key=True)
    project_idea_id = Column(Integer, ForeignKey("project_ideas.id"), nullable=False)
    agent_name = Column(String(80), nullable=False)
    prompt_used = Column(Text, nullable=True)
    thought_process = Column(Text, nullable=True)
    response_payload = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    project_idea = relationship("ProjectIdea", back_populates="agent_logs")
