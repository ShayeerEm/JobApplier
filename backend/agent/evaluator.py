"""
Job fit evaluator.

Wraps the AIService to evaluate a scraped job dict against the
candidate's resume and preferences.  Stores the result back on the
Job record in the database.
"""
from __future__ import annotations

from typing import Any

from services.ai_service import AIService


class JobEvaluator:
    """
    Evaluates how well a job matches a candidate.

    Uses AIService.evaluate_fit() and maps the result onto a structured
    response that the CadenceAgent can act on.
    """

    def __init__(self, ai_service: AIService) -> None:
        self.ai = ai_service

    async def evaluate(
        self,
        job: dict[str, Any],
        resume_text: str,
        prefs: dict[str, Any],
    ) -> dict[str, Any]:
        """
        Run a full fit evaluation for a job.

        Args:
            job:         Job dict with at least 'job_text', 'title', 'company'.
            resume_text: Plain text of the candidate's base resume.
            prefs:       Job search preferences from Settings.as_prefs_dict().

        Returns:
            Evaluation dict:
            {
                fit_score:        int,          # 0-100
                mismatch_reasons: list[str],
                can_be_fixed:     bool,
                why:              str,
                flags:            list[str],    # human-readable concern tags
                decision:         str,          # "apply" | "ask" | "skip"
            }
        """
        job_text = job.get("job_text") or _build_job_text(job)

        # Run AI fit evaluation
        fit_data = await self.ai.evaluate_fit(job_text, resume_text, prefs)

        fit_score: int = int(fit_data.get("fit_score", 0))
        mismatch_reasons: list[str] = fit_data.get("mismatch_reasons", [])
        can_be_fixed: bool = bool(fit_data.get("can_be_fixed", False))
        why: str = fit_data.get("why", "")

        # Build flags from mismatch reasons and job metadata
        flags = _build_flags(mismatch_reasons, job, prefs)

        # Determine action based on thresholds in prefs
        fit_skip_below: int = int(prefs.get("fit_skip_below", 55))
        fit_ask_between: int = int(prefs.get("fit_ask_between", 75))

        if fit_score < fit_skip_below:
            decision = "skip"
        elif fit_score < fit_ask_between:
            decision = "ask"
        else:
            decision = "apply"

        return {
            "fit_score": fit_score,
            "mismatch_reasons": mismatch_reasons,
            "can_be_fixed": can_be_fixed,
            "why": why,
            "flags": flags,
            "decision": decision,
        }


def _build_job_text(job: dict[str, Any]) -> str:
    """Build a text summary from job dict fields when job_text is absent."""
    parts = [
        f"Title: {job.get('title', '')}",
        f"Company: {job.get('company', '')}",
        f"Location: {job.get('location', '')}",
        f"Work Type: {job.get('work_type', '')}",
        f"Pay: {job.get('pay_range', '')}",
        f"Description:\n{job.get('description', '')}",
    ]
    return "\n".join(p for p in parts if p.strip())


def _build_flags(
    mismatch_reasons: list[str],
    job: dict[str, Any],
    prefs: dict[str, Any],
) -> list[str]:
    """
    Derive human-readable flag tags from mismatch reasons and job metadata.

    Flags are short strings shown in the UI, e.g. "low_salary", "wrong_location".
    """
    flags: list[str] = []

    lower_reasons = " ".join(mismatch_reasons).lower()

    # Salary check
    pay_min = prefs.get("pay_min", 0)
    if pay_min and "salary" in lower_reasons:
        flags.append("low_salary")

    # Location / arrangement
    if "location" in lower_reasons or "relocation" in lower_reasons:
        flags.append("location_mismatch")
    if "remote" in lower_reasons or "onsite" in lower_reasons or "hybrid" in lower_reasons:
        flags.append("arrangement_mismatch")

    # Experience / seniority
    if any(kw in lower_reasons for kw in ("experience", "years", "seniority", "senior", "junior")):
        flags.append("experience_mismatch")

    # Skills / qualifications
    if any(kw in lower_reasons for kw in ("skill", "qualification", "degree", "certificate")):
        flags.append("skills_gap")

    # Excluded keywords
    exclude_kws = prefs.get("exclude_keywords", [])
    job_text_lower = job.get("job_text", "").lower()
    for kw in exclude_kws:
        if kw.lower() in job_text_lower:
            flags.append(f"excluded_keyword:{kw}")

    # Excluded industries
    exclude_industries = prefs.get("exclude_industries", [])
    company_lower = job.get("company", "").lower()
    for ind in exclude_industries:
        if ind.lower() in job_text_lower or ind.lower() in company_lower:
            flags.append(f"excluded_industry:{ind}")

    return flags
