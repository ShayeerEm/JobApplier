"""
Documents router — resume uploads and cover letter management.

Prefix: /api
"""
from __future__ import annotations

import shutil
from pathlib import Path
from typing import Any

import aiofiles
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import get_settings
from models.database import CoverLetter, Document, get_db

router = APIRouter(prefix="/api", tags=["documents"])

_ALLOWED_RESUME_TYPES = {".pdf", ".docx", ".doc", ".txt"}


# ------------------------------------------------------------------ #
# Resume routes
# ------------------------------------------------------------------ #


@router.get("/resumes", response_model=list[dict[str, Any]])
async def list_resumes(
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    """List all uploaded resume Documents."""
    result = await db.execute(
        select(Document).order_by(Document.created_at.desc())
    )
    docs = result.scalars().all()
    return [d.to_dict() for d in docs]


@router.post("/resumes/upload", response_model=dict[str, Any], status_code=201)
async def upload_resume(
    file: UploadFile = File(...),
    is_base: bool = Form(default=False),
    role: str = Form(default=""),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """
    Upload a resume file (PDF, DOCX, or TXT).

    Form fields:
    - file:    The resume file.
    - is_base: If true, mark this as the primary (base) resume.
    - role:    Optional role label for this resume variant.
    """
    settings = get_settings()
    settings.ensure_dirs()

    original_name = file.filename or "resume"
    suffix = Path(original_name).suffix.lower()

    if suffix not in _ALLOWED_RESUME_TYPES:
        raise HTTPException(
            status_code=422,
            detail=f"Unsupported file type '{suffix}'. Allowed: {sorted(_ALLOWED_RESUME_TYPES)}",
        )

    # If marking as base, un-mark all existing base resumes
    if is_base:
        existing_bases = await db.execute(
            select(Document).where(Document.is_base == True)
        )
        for doc in existing_bases.scalars().all():
            doc.is_base = False

    # Save file
    safe_name = _safe_filename(original_name)
    dest_path = settings.resumes_dir / safe_name
    # Avoid overwriting by appending a counter
    counter = 1
    while dest_path.exists():
        stem = Path(original_name).stem
        dest_path = settings.resumes_dir / f"{stem}_{counter}{suffix}"
        counter += 1

    content = await file.read()
    async with aiofiles.open(dest_path, "wb") as fh:
        await fh.write(content)

    doc = Document(
        name=original_name,
        file_type=suffix.lstrip("."),
        file_path=str(dest_path),
        is_base=is_base,
        role=role or "",
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return doc.to_dict()


@router.delete("/resumes/{doc_id}", status_code=204)
async def delete_resume(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a resume document record and its file from disk."""
    doc = await db.get(Document, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail=f"Document {doc_id} not found.")

    # Remove file from disk (best-effort)
    try:
        file_path = Path(doc.file_path)
        if file_path.exists():
            file_path.unlink()
    except Exception:
        pass

    await db.delete(doc)
    await db.commit()


# ------------------------------------------------------------------ #
# Cover letter routes
# ------------------------------------------------------------------ #


@router.get("/covers", response_model=list[dict[str, Any]])
async def list_covers(
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    """List all cover letters (summary without full content)."""
    result = await db.execute(
        select(CoverLetter).order_by(CoverLetter.created_at.desc())
    )
    covers = result.scalars().all()
    summaries = []
    for cl in covers:
        d = cl.to_dict()
        # Truncate content for summary view
        if d.get("content"):
            preview = d["content"][:200]
            if len(d["content"]) > 200:
                preview += "..."
            d["content_preview"] = preview
        d.pop("content", None)
        summaries.append(d)
    return summaries


@router.get("/covers/{cover_id}", response_model=dict[str, Any])
async def get_cover(
    cover_id: int,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Get a single cover letter with full content."""
    cl = await db.get(CoverLetter, cover_id)
    if not cl:
        raise HTTPException(status_code=404, detail=f"Cover letter {cover_id} not found.")
    return cl.to_dict()


@router.delete("/covers/{cover_id}", status_code=204)
async def delete_cover(
    cover_id: int,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a cover letter record."""
    cl = await db.get(CoverLetter, cover_id)
    if not cl:
        raise HTTPException(status_code=404, detail=f"Cover letter {cover_id} not found.")
    await db.delete(cl)
    await db.commit()


@router.patch("/covers/{cover_id}/star", response_model=dict[str, Any])
async def toggle_star(
    cover_id: int,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Toggle the starred flag on a cover letter."""
    cl = await db.get(CoverLetter, cover_id)
    if not cl:
        raise HTTPException(status_code=404, detail=f"Cover letter {cover_id} not found.")
    cl.starred = not cl.starred
    await db.commit()
    await db.refresh(cl)
    return cl.to_dict()


# ------------------------------------------------------------------ #
# Helpers
# ------------------------------------------------------------------ #


def _safe_filename(name: str) -> str:
    """Remove dangerous characters from an uploaded filename."""
    import re
    name = Path(name).name  # Strip any path components
    name = re.sub(r"[^\w\-. ]", "_", name)
    name = name.strip(". ")
    return name or "resume"
