"""
Resume tailor agent component.

Takes an evaluated job and produces a tailored resume PDF without
ever modifying the base document.
"""
from __future__ import annotations

import asyncio
import re
from pathlib import Path
from typing import Any, Optional

from services.ai_service import AIService
from services.resume_service import create_tailored_pdf


class ResumeTailor:
    """
    Produces a tailored resume for a specific job posting.

    The base resume file is never modified.  A new PDF is written to
    ``output_dir`` for each tailoring run.
    """

    def __init__(self, ai_service: AIService, resume_service: Any = None) -> None:
        self.ai = ai_service
        # resume_service kept for API compatibility but not required

    async def tailor(
        self,
        job: dict[str, Any],
        resume_text: str,
        base_resume_path: str,
        fit_data: dict[str, Any],
        output_dir: Path,
    ) -> dict[str, Any]:
        """
        Produce a tailored resume PDF for a job.

        Args:
            job:              Job dict with 'title', 'company', 'job_text'.
            resume_text:      Plain text of the base resume.
            base_resume_path: Absolute path to the base resume file.
            fit_data:         Output of JobEvaluator.evaluate().
            output_dir:       Directory to write the tailored PDF into.

        Returns:
            {
                tailored_path: str,        # absolute path to the tailored PDF
                changes:       list[dict], # [{section, base, tailored}]
                full_tailored_text: str,
            }
        """
        job_text = job.get("job_text") or (
            f"{job.get('title', '')} at {job.get('company', '')}. {job.get('description', '')}"
        )
        company = job.get("company", "company")
        title = job.get("title", "role")
        job_id = job.get("id", "unknown")

        # Ask AI to produce the tailoring diff
        tailor_result = await self.ai.tailor_resume(resume_text, job_text, fit_data)

        changes: list[dict[str, str]] = tailor_result.get("changes", [])
        full_tailored_text: str = tailor_result.get("full_tailored_text", resume_text)

        # Generate a safe filename
        safe_company = _safe_name(company)
        safe_title = _safe_name(title)
        filename = f"resume_{safe_company}_{safe_title}_{job_id}.pdf"

        output_dir.mkdir(parents=True, exist_ok=True)
        output_path = str(output_dir / filename)

        # create_tailored_pdf is synchronous — run in executor to avoid blocking
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(
            None,
            create_tailored_pdf,
            base_resume_path,
            changes,
            output_path,
        )

        return {
            "tailored_path": output_path,
            "changes": changes,
            "full_tailored_text": full_tailored_text,
        }


def _safe_name(name: str, max_len: int = 30) -> str:
    """Convert a string to a filesystem-safe slug."""
    slug = re.sub(r"[^a-zA-Z0-9_\-]", "_", name.strip())
    slug = re.sub(r"_+", "_", slug)
    return slug[:max_len].strip("_") or "job"
