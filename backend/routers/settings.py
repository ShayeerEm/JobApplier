"""
Settings router — read/write Cadence configuration.

Prefix: /api
"""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from config import Settings, get_settings, reset_settings

router = APIRouter(prefix="/api", tags=["settings"])


# ------------------------------------------------------------------ #
# Request schemas
# ------------------------------------------------------------------ #


class TestApiKeyRequest(BaseModel):
    api_key: str


class TestApiKeyResponse(BaseModel):
    ok: bool
    error: str | None = None


# ------------------------------------------------------------------ #
# Routes
# ------------------------------------------------------------------ #


@router.get("/settings", response_model=dict[str, Any])
async def get_all_settings() -> dict[str, Any]:
    """Return the full configuration as a JSON-serialisable dict."""
    settings = get_settings()
    data = settings.model_dump()
    # Serialise Path objects to strings for JSON
    for key, val in data.items():
        from pathlib import Path
        if isinstance(val, Path):
            data[key] = str(val)
    return data


@router.put("/settings", response_model=dict[str, Any])
async def update_settings(
    body: dict[str, Any],
    request: Request,
) -> dict[str, Any]:
    """
    Update settings and persist to disk.

    Accepts a partial or full settings dict.  Unknown fields are ignored.
    Returns the updated full config.
    """
    from pathlib import Path

    current = get_settings()
    current_data = current.model_dump()

    # Merge body into current data (partial update)
    for key, val in body.items():
        if key in current_data:
            # Re-cast path strings to Path objects
            if key in ("data_dir", "db_path", "resumes_dir", "applications_dir"):
                current_data[key] = Path(val) if val else current_data[key]
            else:
                current_data[key] = val

    try:
        updated = Settings(**current_data)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Invalid settings: {exc}")

    updated.save()
    updated.ensure_dirs()

    # Re-initialise AI client if api_key changed
    agent = getattr(request.app.state, "agent", None)
    if agent is not None and "api_key" in body:
        agent._ai.reinit()

    # Reset the module-level singleton so next call picks up new values
    reset_settings()

    # Return serialised dict
    result = updated.model_dump()
    for key, val in result.items():
        from pathlib import Path
        if isinstance(val, Path):
            result[key] = str(val)
    return result


@router.post("/settings/test-api", response_model=TestApiKeyResponse)
async def test_api_key(body: TestApiKeyRequest) -> TestApiKeyResponse:
    """
    Test whether an Anthropic API key is valid by making a minimal request.

    Returns {ok: bool, error: str | None}.
    """
    from services.ai_service import AIService

    if not body.api_key.strip():
        return TestApiKeyResponse(ok=False, error="api_key is empty.")

    # Build a throw-away Settings with just the key
    test_settings = Settings(api_key=body.api_key)
    svc = AIService(test_settings)
    try:
        ok = await svc.test_connection()
        if ok:
            return TestApiKeyResponse(ok=True)
        return TestApiKeyResponse(ok=False, error="API returned empty response.")
    except Exception as exc:
        return TestApiKeyResponse(ok=False, error=str(exc))
