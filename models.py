from datetime import datetime
import json

from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
)
from sqlalchemy.orm import declarative_base, relationship
from werkzeug.security import generate_password_hash, check_password_hash


# SQLAlchemy Base
# IMPORTANT: models.py must not import database.py.
Base = declarative_base()


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    role = Column(String(20), nullable=False, default="student")
    name = Column(String(120), nullable=False)
    email = Column(String(120), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)

    degree = Column(String(120), default="")
    department = Column(String(120), default="")
    semester = Column(String(50), default="")
    institution = Column(String(150), default="")
    roll_number = Column(String(50), default="")
    about_me = Column(Text, default="")

    interests_json = Column(Text, default="[]")
    skills_json = Column(Text, default="[]")
    achievements = Column(Text, default="")

    profile_completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    project_ideas = relationship(
        "ProjectIdea",
        back_populates="student",
        cascade="all, delete-orphan",
    )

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
        except (TypeError, ValueError):
            return []

    @interests.setter
    def interests(self, value):
        self.interests_json = json.dumps(
            value if isinstance(value, list) else []
        )

    @property
    def skills(self):
        try:
            return json.loads(self.skills_json or "[]")
        except (TypeError, ValueError):
            return []

    @skills.setter
    def skills(self, value):
        self.skills_json = json.dumps(
            value if isinstance(value, list) else []
        )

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
            "about_me": self.about_me or "",
            "interests": self.interests,
            "skills": self.skills,
            "achievements": self.achievements or "",
            "profile_completed": self.profile_completed,
            "created_at": (
                self.created_at.isoformat() if self.created_at else None
            ),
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

    # Proposal-specific constraints.
    project_constraints_json = Column(Text, default="{}")

    # Persisted output from the Scope Definition Agent.
    scope_definition_report_json = Column(Text, default="{}")

    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("User", back_populates="project_ideas")
    agent_logs = relationship(
        "AgentLog",
        back_populates="project_idea",
        cascade="all, delete-orphan",
    )

    @property
    def feasibility_report(self):
        try:
            value = json.loads(self.feasibility_report_json or "{}")
            return value if isinstance(value, dict) else {}
        except (TypeError, ValueError):
            return {}

    @feasibility_report.setter
    def feasibility_report(self, value):
        self.feasibility_report_json = json.dumps(
            value if isinstance(value, dict) else {}
        )

    @property
    def project_constraints(self):
        try:
            value = json.loads(self.project_constraints_json or "{}")
            return value if isinstance(value, dict) else {}
        except (TypeError, ValueError):
            return {}

    @project_constraints.setter
    def project_constraints(self, value):
        self.project_constraints_json = json.dumps(
            value if isinstance(value, dict) else {}
        )

    @property
    def scope_definition_report(self):
        try:
            value = json.loads(self.scope_definition_report_json or "{}")
            return value if isinstance(value, dict) else {}
        except (TypeError, ValueError):
            return {}

    @scope_definition_report.setter
    def scope_definition_report(self, value):
        self.scope_definition_report_json = json.dumps(
            value if isinstance(value, dict) else {}
        )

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
            "project_constraints": self.project_constraints,
            "scope_definition_report": self.scope_definition_report,
            "created_at": (
                self.created_at.strftime("%b %d, %Y - %H:%M")
                if self.created_at
                else ""
            ),
        }


class AgentLog(Base):
    __tablename__ = "agent_logs"

    id = Column(Integer, primary_key=True)
    project_idea_id = Column(
        Integer,
        ForeignKey("project_ideas.id"),
        nullable=False,
    )

    agent_name = Column(String(80), nullable=False)
    prompt_used = Column(Text, nullable=True)
    thought_process = Column(Text, nullable=True)
    response_payload = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    project_idea = relationship(
        "ProjectIdea",
        back_populates="agent_logs",
    )
