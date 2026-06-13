"""
SQLAlchemy async models for Cadence.
All tables live in a single SQLite file (~/.cadence/cadence.db).
"""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any, AsyncGenerator

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

# ------------------------------------------------------------------ #
# Engine / session factory (configured at startup from config)
# ------------------------------------------------------------------ #

_db_url: str = ""
engine = None  # type: ignore[assignment]
async_session_factory: async_sessionmaker[AsyncSession] | None = None


def configure_engine(db_path: Path) -> None:
    """Initialise the async engine.  Called once during app startup."""
    global engine, async_session_factory, _db_url
    _db_url = f"sqlite+aiosqlite:///{db_path}"
    engine = create_async_engine(_db_url, echo=False, future=True)
    async_session_factory = async_sessionmaker(engine, expire_on_commit=False)


async def init_db(db_path: Path) -> None:
    """Create all tables if they don't exist yet."""
    configure_engine(db_path)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency that yields a DB session."""
    if async_session_factory is None:
        raise RuntimeError("Database not initialised. Call init_db() first.")
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


# ------------------------------------------------------------------ #
# Base
# ------------------------------------------------------------------ #


class Base(DeclarativeBase):
    pass


# ------------------------------------------------------------------ #
# Job
# ------------------------------------------------------------------ #


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    company: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    board: Mapped[str] = mapped_column(String(50), nullable=False, default="")  # seek/linkedin/indeed
    url: Mapped[str] = mapped_column(String(2048), nullable=False, unique=True)
    location: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    work_type: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    pay_range: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    posted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    fit_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # queued / tailoring / applied / skipped / flagged / failed
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="queued")
    step: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    why_fit: Mapped[str] = mapped_column(Text, nullable=False, default="")
    flags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    job_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    applied_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # relationships
    application: Mapped["Application | None"] = relationship(
        "Application", back_populates="job", uselist=False, cascade="all, delete-orphan"
    )
    activity_logs: Mapped[list["ActivityLog"]] = relationship(
        "ActivityLog", back_populates="job", cascade="all, delete-orphan"
    )
    cover_letters: Mapped[list["CoverLetter"]] = relationship(
        "CoverLetter", back_populates="job", cascade="all, delete-orphan"
    )

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "title": self.title,
            "company": self.company,
            "board": self.board,
            "url": self.url,
            "location": self.location,
            "work_type": self.work_type,
            "pay_range": self.pay_range,
            "posted_at": self.posted_at.isoformat() if self.posted_at else None,
            "fit_score": self.fit_score,
            "status": self.status,
            "step": self.step,
            "why_fit": self.why_fit,
            "flags": self.flags if isinstance(self.flags, list) else [],
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "applied_at": self.applied_at.isoformat() if self.applied_at else None,
        }


# ------------------------------------------------------------------ #
# Application
# ------------------------------------------------------------------ #


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    resume_path: Mapped[str] = mapped_column(String(1024), nullable=False, default="")
    tailored_resume_path: Mapped[str] = mapped_column(String(1024), nullable=False, default="")
    cover_letter_path: Mapped[str] = mapped_column(String(1024), nullable=False, default="")
    screening_answers: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    job: Mapped["Job"] = relationship("Job", back_populates="application")

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "job_id": self.job_id,
            "resume_path": self.resume_path,
            "tailored_resume_path": self.tailored_resume_path,
            "cover_letter_path": self.cover_letter_path,
            "screening_answers": self.screening_answers or {},
            "submitted_at": self.submitted_at.isoformat() if self.submitted_at else None,
            "notes": self.notes,
        }


# ------------------------------------------------------------------ #
# ActivityLog
# ------------------------------------------------------------------ #


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True
    )
    timestamp: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    # read / fit / tailor / write / answer / submit / flag / system
    kind: Mapped[str] = mapped_column(String(50), nullable=False, default="system")
    message: Mapped[str] = mapped_column(Text, nullable=False, default="")

    job: Mapped["Job | None"] = relationship("Job", back_populates="activity_logs")

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "job_id": self.job_id,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
            "kind": self.kind,
            "message": self.message,
        }


# ------------------------------------------------------------------ #
# Document  (uploaded resume files)
# ------------------------------------------------------------------ #


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_type: Mapped[str] = mapped_column(String(20), nullable=False, default="pdf")  # pdf/docx/txt
    file_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    is_base: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    role: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    used_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "file_type": self.file_type,
            "file_path": self.file_path,
            "is_base": self.is_base,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "used_count": self.used_count,
        }


# ------------------------------------------------------------------ #
# CoverLetter
# ------------------------------------------------------------------ #


class CoverLetter(Base):
    __tablename__ = "cover_letters"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True
    )
    company: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    role: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    tone: Mapped[str] = mapped_column(String(100), nullable=False, default="Warm")
    words: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    content: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    starred: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    job: Mapped["Job | None"] = relationship("Job", back_populates="cover_letters")

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "job_id": self.job_id,
            "company": self.company,
            "role": self.role,
            "tone": self.tone,
            "words": self.words,
            "content": self.content,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "starred": self.starred,
        }
