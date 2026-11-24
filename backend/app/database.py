"""
CONFIDEX — Database configuration.

Uses SQLite for the prototype so the whole stack can run with zero external
services. The models/engines are written against the SQLAlchemy ORM only,
so swapping DATABASE_URL for a Postgres DSN (as the production design calls
for) requires no code changes elsewhere in the app.
"""
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./confidex.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
