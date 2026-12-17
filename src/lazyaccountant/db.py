"""SQLite engine and session management."""

from collections.abc import Iterator
from pathlib import Path

from sqlmodel import Session, SQLModel, create_engine

# SQLite file lives next to the repo root (one level up from src/lazyaccountant).
DB_PATH = Path(__file__).resolve().parents[2] / "lazyaccountant.db"
ENGINE = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})


def create_db_and_tables() -> None:
    """Create all tables. Import models for side-effect registration."""
    from lazyaccountant import models  # noqa: F401

    SQLModel.metadata.create_all(ENGINE)


def get_session() -> Iterator[Session]:
    """FastAPI dependency yielding a DB session."""
    with Session(ENGINE) as session:
        yield session
