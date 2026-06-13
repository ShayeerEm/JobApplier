"""
Cadence FastAPI application entry point.

Runs on http://localhost:8765.

WebSocket: ws://localhost:8765/ws
  Messages sent by server: {"type": "activity"|"status"|"screenshot", "data": {...}}
"""
from __future__ import annotations

import asyncio
import base64
import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from models.database import init_db
from routers import jobs as jobs_router
from routers import apply as apply_router
from routers import settings as settings_router
from routers import documents as documents_router

log = logging.getLogger("cadence.main")
logging.basicConfig(level=logging.INFO)


# ------------------------------------------------------------------ #
# Application lifecycle
# ------------------------------------------------------------------ #


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown hooks."""
    # --- Startup ---
    settings = get_settings()
    settings.ensure_dirs()

    # Initialise database
    await init_db(settings.db_path)
    log.info("Database initialised at %s", settings.db_path)

    # App state defaults
    app.state.agent = None
    app.state.connected_ws: set[WebSocket] = set()

    async def ws_broadcast(event: dict) -> None:
        """Send a JSON event to all connected WebSocket clients."""
        dead: list[WebSocket] = []
        for ws in list(app.state.connected_ws):
            try:
                await ws.send_json(event)
            except Exception:
                dead.append(ws)
        for ws in dead:
            app.state.connected_ws.discard(ws)

    app.state.ws_broadcast = ws_broadcast

    log.info("Cadence API started on http://localhost:8765")
    yield

    # --- Shutdown ---
    agent = getattr(app.state, "agent", None)
    if agent is not None:
        try:
            await agent.stop()
        except Exception as exc:
            log.warning("Error stopping agent on shutdown: %s", exc)

    log.info("Cadence API shutting down.")


# ------------------------------------------------------------------ #
# App creation
# ------------------------------------------------------------------ #


app = FastAPI(
    title="Cadence API",
    version="1.0.0",
    description="AI-powered job application automation backend.",
    lifespan=lifespan,
)

# CORS — allow Vite dev server (localhost:5173) and Electron (file://)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:3000",
        "app://.",          # Electron custom protocol
        "file://",          # Electron file:// origin
    ],
    allow_origin_regex=r"^(http://localhost:\d+|file://.*)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------------------------------------------ #
# Routers
# ------------------------------------------------------------------ #

app.include_router(jobs_router.router)
app.include_router(apply_router.router)
app.include_router(settings_router.router)
app.include_router(documents_router.router)


# ------------------------------------------------------------------ #
# Health check
# ------------------------------------------------------------------ #


@app.get("/api/health", tags=["system"])
async def health() -> dict[str, Any]:
    """Health check endpoint."""
    from models.database import engine
    db_ok = engine is not None
    agent = getattr(app.state, "agent", None)
    return {
        "status": "ok",
        "db": db_ok,
        "agent_running": agent._running if agent else False,
    }


# ------------------------------------------------------------------ #
# Browser screenshot
# ------------------------------------------------------------------ #


@app.get("/api/browser/screenshot", tags=["system"])
async def browser_screenshot() -> dict[str, str]:
    """
    Capture a screenshot of the current browser page.

    Returns: {"screenshot": "<base64 PNG>"}
    """
    agent = getattr(app.state, "agent", None)
    if agent is None or not agent._browser.is_running:
        return {"screenshot": ""}
    try:
        png_bytes = await agent._browser.get_screenshot()
        b64 = base64.b64encode(png_bytes).decode("ascii")
        return {"screenshot": b64}
    except Exception as exc:
        log.warning("Screenshot failed: %s", exc)
        return {"screenshot": ""}


# ------------------------------------------------------------------ #
# WebSocket
# ------------------------------------------------------------------ #


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket) -> None:
    """
    WebSocket endpoint for real-time agent activity updates.

    Server → client messages:
      {"type": "activity", "data": {"kind": str, "message": str, "job_id": int|None, "timestamp": str}}
      {"type": "status",   "data": {running, paused, current_job, jobs_today, pace}}
      {"type": "screenshot", "data": {"screenshot": "<base64>"}}

    Client → server messages (optional):
      {"type": "ping"}  → server responds {"type": "pong"}
      {"type": "get_status"}  → server sends current status
    """
    await ws.accept()
    app.state.connected_ws.add(ws)
    log.info("WebSocket client connected. Total: %d", len(app.state.connected_ws))

    # Send initial status on connect
    try:
        agent = getattr(app.state, "agent", None)
        if agent:
            status = await agent.get_status()
        else:
            status = {
                "running": False,
                "paused": False,
                "current_job": None,
                "jobs_today": 0,
                "pace": 78,
            }
        await ws.send_json({"type": "status", "data": status})
    except Exception:
        pass

    # Start a background task that periodically pushes status updates
    status_task = asyncio.create_task(_status_push_loop(ws, app))

    try:
        while True:
            try:
                data = await ws.receive_json()
            except Exception:
                break

            msg_type = data.get("type", "")

            if msg_type == "ping":
                await ws.send_json({"type": "pong"})

            elif msg_type == "get_status":
                agent = getattr(app.state, "agent", None)
                if agent:
                    status = await agent.get_status()
                else:
                    status = {
                        "running": False,
                        "paused": False,
                        "current_job": None,
                        "jobs_today": 0,
                        "pace": 78,
                    }
                await ws.send_json({"type": "status", "data": status})

            elif msg_type == "get_screenshot":
                try:
                    agent = getattr(app.state, "agent", None)
                    if agent and agent._browser.is_running:
                        png_bytes = await agent._browser.get_screenshot()
                        b64 = base64.b64encode(png_bytes).decode("ascii")
                        await ws.send_json({"type": "screenshot", "data": {"screenshot": b64}})
                except Exception:
                    pass

    except WebSocketDisconnect:
        pass
    except Exception as exc:
        log.debug("WebSocket error: %s", exc)
    finally:
        status_task.cancel()
        app.state.connected_ws.discard(ws)
        log.info("WebSocket client disconnected. Remaining: %d", len(app.state.connected_ws))


async def _status_push_loop(ws: WebSocket, app: FastAPI) -> None:
    """Push agent status to a single WebSocket client every 5 seconds."""
    while True:
        try:
            await asyncio.sleep(5)
            agent = getattr(app.state, "agent", None)
            if agent:
                status = await agent.get_status()
                await ws.send_json({"type": "status", "data": status})
        except Exception:
            break


# ------------------------------------------------------------------ #
# Development entry point
# ------------------------------------------------------------------ #


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8765,
        reload=False,
        log_level="info",
    )
