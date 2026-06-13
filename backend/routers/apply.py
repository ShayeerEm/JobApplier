"""
Agent control and activity router.

Prefix: /api
"""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.database import ActivityLog, get_db

router = APIRouter(prefix="/api", tags=["agent"])


# ------------------------------------------------------------------ #
# Request schemas
# ------------------------------------------------------------------ #


class DecisionBody(BaseModel):
    decision: str  # "apply" | "skip" | "adjust"


# ------------------------------------------------------------------ #
# Helpers
# ------------------------------------------------------------------ #


def _get_agent(request: Request):
    """Return the CadenceAgent from app state, or raise 503."""
    agent = getattr(request.app.state, "agent", None)
    if agent is None:
        raise HTTPException(
            status_code=503,
            detail="Agent not initialised. Start it first via POST /api/agent/start.",
        )
    return agent


# ------------------------------------------------------------------ #
# Routes
# ------------------------------------------------------------------ #


@router.post("/agent/start", response_model=dict[str, str])
async def start_agent(request: Request) -> dict[str, str]:
    """Start the Cadence agent (or resume if already created)."""
    from agent import CadenceAgent  # local import to avoid circular deps
    from config import get_settings
    from models.database import async_session_factory

    if async_session_factory is None:
        raise HTTPException(status_code=503, detail="Database not initialised.")

    agent = getattr(request.app.state, "agent", None)

    if agent is None:
        settings = get_settings()
        broadcast = getattr(request.app.state, "ws_broadcast", _noop_broadcast)
        agent = CadenceAgent(
            config=settings,
            session_factory=async_session_factory,
            ws_broadcast=broadcast,
        )
        request.app.state.agent = agent

    await agent.start()
    return {"status": "started"}


@router.post("/agent/pause", response_model=dict[str, str])
async def pause_agent(request: Request) -> dict[str, str]:
    """Pause the agent (current job finishes, no new ones are started)."""
    agent = _get_agent(request)
    await agent.pause()
    return {"status": "paused"}


@router.post("/agent/resume", response_model=dict[str, str])
async def resume_agent(request: Request) -> dict[str, str]:
    """Resume a paused agent."""
    agent = _get_agent(request)
    await agent.resume()
    return {"status": "resumed"}


@router.get("/agent/status", response_model=dict[str, Any])
async def agent_status(request: Request) -> dict[str, Any]:
    """Return current agent state."""
    agent = getattr(request.app.state, "agent", None)
    if agent is None:
        return {
            "running": False,
            "paused": False,
            "current_job": None,
            "jobs_today": 0,
            "pace": 78,
        }
    return await agent.get_status()


@router.post("/agent/decide/{job_id}", response_model=dict[str, str])
async def decide_flagged_job(
    job_id: int,
    body: DecisionBody,
    request: Request,
) -> dict[str, str]:
    """
    Resolve a flagged job.

    Body: {"decision": "apply" | "skip" | "adjust"}
    """
    valid = ("apply", "skip", "adjust")
    if body.decision not in valid:
        raise HTTPException(
            status_code=422,
            detail=f"decision must be one of: {valid}",
        )

    agent = _get_agent(request)
    try:
        await agent.decide_flagged(job_id, body.decision)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    return {"status": "ok", "decision": body.decision}


@router.get("/activity", response_model=list[dict[str, Any]])
async def get_activity(
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    """Return the most recent activity log entries."""
    result = await db.execute(
        select(ActivityLog)
        .order_by(ActivityLog.timestamp.desc())
        .limit(max(1, min(limit, 500)))
    )
    logs = result.scalars().all()
    return [entry.to_dict() for entry in logs]


async def _noop_broadcast(event: dict) -> None:
    """No-op broadcast used when no WebSocket clients are connected yet."""
    pass
