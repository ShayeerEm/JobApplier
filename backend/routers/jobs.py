"""
Jobs router — CRUD for job listings.

Prefix: /api
"""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.database import Application, Job, get_db

router = APIRouter(prefix="/api", tags=["jobs"])


# ------------------------------------------------------------------ #
# Request / Response schemas
# ------------------------------------------------------------------ #


class ManualJobRequest(BaseModel):
    url: str


class JobResponse(BaseModel):
    id: int
    title: str
    company: str
    board: str
    url: str
    location: str
    work_type: str
    pay_range: str
    posted_at: str | None
    fit_score: int
    status: str
    step: str
    why_fit: str
    flags: list[str]
    created_at: str | None
    applied_at: str | None

    model_config = {"from_attributes": True}


class JobDetailResponse(JobResponse):
    application: dict[str, Any] | None = None


# ------------------------------------------------------------------ #
# Routes
# ------------------------------------------------------------------ #


@router.get("/jobs", response_model=list[dict[str, Any]])
async def list_jobs(
    status: str | None = Query(default=None, description="Filter by status"),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    """List all jobs, optionally filtered by status."""
    stmt = select(Job).order_by(Job.created_at.desc())
    if status:
        stmt = stmt.where(Job.status == status)

    result = await db.execute(stmt)
    jobs = result.scalars().all()
    return [j.to_dict() for j in jobs]


@router.get("/jobs/{job_id}", response_model=dict[str, Any])
async def get_job(
    job_id: int,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Get a single job with its application record."""
    job = await db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found.")

    result = job.to_dict()

    # Include application if present
    app_result = await db.execute(
        select(Application).where(Application.job_id == job_id)
    )
    app = app_result.scalar_one_or_none()
    result["application"] = app.to_dict() if app else None

    return result


@router.post("/jobs/manual", response_model=dict[str, Any], status_code=201)
async def add_manual_job(
    body: ManualJobRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """
    Add a job by URL directly to the queue.

    The agent must be running for it to be processed automatically;
    this endpoint just saves the record.
    """
    url = body.url.strip()
    if not url:
        raise HTTPException(status_code=422, detail="url must not be empty.")

    # Detect board from URL
    board = "unknown"
    if "seek.com" in url:
        board = "seek"
    elif "linkedin.com" in url:
        board = "linkedin"
    elif "indeed.com" in url:
        board = "indeed"

    # Duplicate check
    existing = await db.execute(select(Job).where(Job.url == url))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Job URL already exists in database.")

    job = Job(
        title="Pending",
        company="Pending",
        board=board,
        url=url,
        status="queued",
        step="manual",
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return job.to_dict()


@router.delete("/jobs/{job_id}", status_code=204)
async def delete_job(
    job_id: int,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Remove a job and its associated records from the database."""
    job = await db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found.")
    await db.delete(job)
    await db.commit()
