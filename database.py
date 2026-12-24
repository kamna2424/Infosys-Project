from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, scoped_session

from config import Config
from models import Base, User, ProjectIdea, AgentLog, ProjectTask, ProgressUpdate


engine = create_engine(
    Config.SQLALCHEMY_DATABASE_URI,
    connect_args={"check_same_thread": False},
)

SessionLocal = scoped_session(
    sessionmaker(autocommit=False, autoflush=False, bind=engine)
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    # Creates missing tables without deleting existing data.
    # All model classes must be imported before this call.
    Base.metadata.create_all(bind=engine)

    # --------------------------------------------------------
    # PROJECT IDEAS TABLE MIGRATIONS
    # --------------------------------------------------------

    project_columns = {
        column["name"]
        for column in inspect(engine).get_columns("project_ideas")
    }

    with engine.begin() as connection:

        if "timeline_json" not in project_columns:
            connection.execute(
                text(
                    "ALTER TABLE project_ideas "
                    "ADD COLUMN timeline_json TEXT"
                )
            )

        if "technology_stack_report_json" not in project_columns:
            connection.execute(
                text(
                    "ALTER TABLE project_ideas "
                    "ADD COLUMN technology_stack_report_json TEXT DEFAULT '{}'"
                )
            )

        if "technology_stack_status" not in project_columns:
            connection.execute(
                text(
                    "ALTER TABLE project_ideas "
                    "ADD COLUMN technology_stack_status "
                    "VARCHAR(50) DEFAULT 'not_started'"
                )
            )

        if "scope_json" not in project_columns:
            connection.execute(
                text(
                    "ALTER TABLE project_ideas "
                    "ADD COLUMN scope_json TEXT"
                )
            )

        if "risk_assessment_json" not in project_columns:
            connection.execute(
                text(
                    "ALTER TABLE project_ideas "
                    "ADD COLUMN risk_assessment_json TEXT DEFAULT '{}'"
                )
            )

    # --------------------------------------------------------
    # USERS TABLE MIGRATIONS
    # --------------------------------------------------------

    user_columns = {
        column["name"]
        for column in inspect(engine).get_columns("users")
    }

    with engine.begin() as connection:

        if "skill_profile_json" not in user_columns:
            connection.execute(
                text(
                    "ALTER TABLE users "
                    "ADD COLUMN skill_profile_json TEXT DEFAULT '{}'"
                )
            )

        if "skill_report_json" not in user_columns:
            connection.execute(
                text(
                    "ALTER TABLE users "
                    "ADD COLUMN skill_report_json TEXT DEFAULT '{}'"
                )
            )

    print("[Database] Schema verified and tables created.")


if __name__ == "__main__":
    init_db()