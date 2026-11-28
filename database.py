from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, scoped_session
from config import Config
from models import Base, User

engine = create_engine(Config.SQLALCHEMY_DATABASE_URI, connect_args={"check_same_thread": False})
SessionLocal = scoped_session(sessionmaker(autocommit=False, autoflush=False, bind=engine))

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    Base.metadata.create_all(bind=engine)
    # create_all does not add columns to an existing SQLite database.
    columns = {column["name"] for column in inspect(engine).get_columns("project_ideas")}
    if "timeline_json" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE project_ideas ADD COLUMN timeline_json TEXT"))
    print("[Database] Schema verified and tables created.")

if __name__ == "__main__":
    init_db()
