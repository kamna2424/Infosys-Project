from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, scoped_session
from config import Config
from models import Base, User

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
    Base.metadata.create_all(bind=engine)

    # create_all does not add columns to existing tables.
    project_columns = {
        column["name"]
        for column in inspect(engine).get_columns("project_ideas")
    }

    if "timeline_json" not in project_columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE project_ideas ADD COLUMN timeline_json TEXT")
            )

    user_columns = {
        column["name"]
        for column in inspect(engine).get_columns("users")
    }

    with engine.begin() as connection:
        if "skill_assessment_completed" not in user_columns:
            connection.execute(
                text(
                    "ALTER TABLE users ADD COLUMN "
                    "skill_assessment_completed BOOLEAN NOT NULL DEFAULT 0"
                )
            )

        if "skill_assessment_json" not in user_columns:
            connection.execute(
                text(
                    "ALTER TABLE users ADD COLUMN "
                    "skill_assessment_json TEXT NOT NULL DEFAULT '{}'"
                )
            )

        if "skill_assessment_quiz_json" not in user_columns:
            connection.execute(
                text(
                    "ALTER TABLE users ADD COLUMN "
                    "skill_assessment_quiz_json TEXT NOT NULL DEFAULT '{}'"
                )
            )

    print("[Database] Schema verified and tables created.")


if __name__ == "__main__":
    init_db()
