"""
Anthropic AI service for Cadence.

All calls use claude-sonnet-4-6.  Prompt caching is applied to the
system-level resume + preferences block to reduce repeated token cost.
"""
from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from typing import Any

import anthropic

from config import Settings


# ------------------------------------------------------------------ #
# Token / cost tracking
# ------------------------------------------------------------------ #

INPUT_COST_PER_M = 3.0       # USD per 1 M input tokens
OUTPUT_COST_PER_M = 15.0     # USD per 1 M output tokens
CACHE_WRITE_PER_M = 3.75     # USD per 1 M cache-write tokens
CACHE_READ_PER_M = 0.30      # USD per 1 M cache-read tokens


@dataclass
class UsageStats:
    input_tokens: int = 0
    output_tokens: int = 0
    cache_write_tokens: int = 0
    cache_read_tokens: int = 0
    total_cost_usd: float = 0.0
    request_count: int = 0

    def add(self, usage: anthropic.types.Usage) -> None:
        self.input_tokens += usage.input_tokens
        self.output_tokens += usage.output_tokens
        cw = getattr(usage, "cache_creation_input_tokens", 0) or 0
        cr = getattr(usage, "cache_read_input_tokens", 0) or 0
        self.cache_write_tokens += cw
        self.cache_read_tokens += cr
        cost = (
            (usage.input_tokens / 1_000_000) * INPUT_COST_PER_M
            + (usage.output_tokens / 1_000_000) * OUTPUT_COST_PER_M
            + (cw / 1_000_000) * CACHE_WRITE_PER_M
            + (cr / 1_000_000) * CACHE_READ_PER_M
        )
        self.total_cost_usd += cost
        self.request_count += 1


# ------------------------------------------------------------------ #
# Service
# ------------------------------------------------------------------ #


class AIService:
    """Wrapper around the Anthropic SDK for all AI tasks in Cadence."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.usage = UsageStats()
        self._client: anthropic.AsyncAnthropic | None = None

    @property
    def client(self) -> anthropic.AsyncAnthropic:
        if self._client is None:
            if not self.settings.api_key:
                raise RuntimeError("Anthropic API key is not configured.")
            self._client = anthropic.AsyncAnthropic(api_key=self.settings.api_key)
        return self._client

    def reinit(self) -> None:
        """Re-create the client (e.g. after API key change)."""
        self._client = None

    # ---------------------------------------------------------------- #
    # Internal helper
    # ---------------------------------------------------------------- #

    async def _complete(
        self,
        *,
        system: list[dict] | str,
        messages: list[dict],
        max_tokens: int = 2048,
    ) -> str:
        """Send a messages request and return the text content."""
        kwargs: dict[str, Any] = {
            "model": self.settings.model,
            "max_tokens": max_tokens,
            "messages": messages,
        }
        if isinstance(system, str):
            kwargs["system"] = system
        else:
            kwargs["system"] = system

        response = await self.client.messages.create(**kwargs)
        self.usage.add(response.usage)

        # Extract text
        text_parts = [
            block.text for block in response.content if hasattr(block, "text")
        ]
        return "\n".join(text_parts)

    # ---------------------------------------------------------------- #
    # Job fit evaluation
    # ---------------------------------------------------------------- #

    async def evaluate_fit(
        self,
        job_text: str,
        resume_text: str,
        prefs: dict[str, Any],
    ) -> dict[str, Any]:
        """
        Evaluate how well a job matches the candidate.

        Returns:
            {
              fit_score: int,          # 0-100
              mismatch_reasons: list,  # reasons score is not 100
              can_be_fixed: bool,      # True if tailoring can address mismatches
              why: str,                # short human-readable summary
            }
        """
        system = [
            {
                "type": "text",
                "text": (
                    "You are an expert career advisor and recruiter. "
                    "You evaluate job-candidate fit objectively and concisely."
                ),
            },
            {
                "type": "text",
                "text": (
                    f"CANDIDATE RESUME:\n{resume_text}\n\n"
                    f"JOB SEARCH PREFERENCES:\n{json.dumps(prefs, indent=2)}"
                ),
                "cache_control": {"type": "ephemeral"},
            },
        ]

        prompt = (
            f"JOB POSTING:\n{job_text}\n\n"
            "Evaluate this job for the candidate above.\n\n"
            "Respond ONLY with valid JSON (no markdown fences) in this exact shape:\n"
            "{\n"
            '  "fit_score": <integer 0-100>,\n'
            '  "mismatch_reasons": ["reason1", "reason2"],\n'
            '  "can_be_fixed": <true|false>,\n'
            '  "why": "<2-3 sentence summary>"\n'
            "}"
        )

        raw = await self._complete(
            system=system,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=512,
        )

        return _parse_json(raw, {
            "fit_score": 0,
            "mismatch_reasons": [],
            "can_be_fixed": False,
            "why": "Unable to evaluate.",
        })

    # ---------------------------------------------------------------- #
    # Resume tailoring
    # ---------------------------------------------------------------- #

    async def tailor_resume(
        self,
        resume_text: str,
        job_text: str,
        fit_data: dict[str, Any],
    ) -> dict[str, Any]:
        """
        Produce a tailored resume for the given job.

        The base resume is NEVER modified; this returns a set of changes
        to apply on top of it plus the full tailored text.

        Returns:
            {
              changes: [
                {section: str, base: str, tailored: str},
                ...
              ],
              full_tailored_text: str,
            }
        """
        system = [
            {
                "type": "text",
                "text": (
                    "You are an expert resume writer. You tailor resumes to specific job "
                    "postings by emphasising relevant experience and adjusting language "
                    "to match the role — without fabricating experience or making the "
                    "resume dishonest."
                ),
            },
            {
                "type": "text",
                "text": (
                    f"BASE RESUME (do not fabricate anything beyond this):\n{resume_text}"
                ),
                "cache_control": {"type": "ephemeral"},
            },
        ]

        prompt = (
            f"JOB POSTING:\n{job_text}\n\n"
            f"FIT ANALYSIS:\n{json.dumps(fit_data, indent=2)}\n\n"
            "Tailor the resume above for this specific job posting. "
            "Focus on re-ordering bullet points, updating the summary/objective, "
            "and mirroring language from the job description.\n\n"
            "Respond ONLY with valid JSON (no markdown fences):\n"
            "{\n"
            '  "changes": [\n'
            '    {"section": "<section name>", "base": "<original text>", "tailored": "<new text>"}\n'
            "  ],\n"
            '  "full_tailored_text": "<complete tailored resume as plain text>"\n'
            "}"
        )

        raw = await self._complete(
            system=system,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=4096,
        )

        return _parse_json(raw, {
            "changes": [],
            "full_tailored_text": resume_text,
        })

    # ---------------------------------------------------------------- #
    # Cover letter generation
    # ---------------------------------------------------------------- #

    async def generate_cover_letter(
        self,
        job_text: str,
        resume_text: str,
        company: str,
        role: str,
        tone: str = "Warm",
    ) -> dict[str, Any]:
        """
        Write a personalised cover letter.

        Returns:
            {content: str, words: int}
        """
        system = [
            {
                "type": "text",
                "text": (
                    "You are an expert cover letter writer. "
                    "You craft compelling, authentic, concise letters that get interviews."
                ),
            },
            {
                "type": "text",
                "text": f"CANDIDATE RESUME:\n{resume_text}",
                "cache_control": {"type": "ephemeral"},
            },
        ]

        prompt = (
            f"JOB POSTING (Company: {company}, Role: {role}):\n{job_text}\n\n"
            f"Write a cover letter in a '{tone}' tone. "
            "Target length: 250-320 words. "
            "Do NOT use generic filler phrases like 'I am writing to apply'. "
            "Open with a strong, specific hook.\n\n"
            "Respond ONLY with valid JSON (no markdown fences):\n"
            '{"content": "<the full cover letter text>", "words": <integer word count>}'
        )

        raw = await self._complete(
            system=system,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=1024,
        )

        result = _parse_json(raw, {"content": "", "words": 0})
        if result["content"] and result["words"] == 0:
            result["words"] = len(result["content"].split())
        return result

    # ---------------------------------------------------------------- #
    # Screening question answering
    # ---------------------------------------------------------------- #

    async def answer_screening_question(
        self,
        question: str,
        resume_text: str,
        company: str,
        role: str,
    ) -> str:
        """
        Answer a single screening question on behalf of the candidate.
        Returns a concise, honest plain-text answer.
        """
        system = [
            {
                "type": "text",
                "text": (
                    "You answer job application screening questions honestly and concisely "
                    "on behalf of the candidate, based only on information in their resume."
                ),
            },
            {
                "type": "text",
                "text": f"CANDIDATE RESUME:\n{resume_text}",
                "cache_control": {"type": "ephemeral"},
            },
        ]

        prompt = (
            f"Applying to: {role} at {company}\n\n"
            f"Screening question: {question}\n\n"
            "Provide a concise, honest answer (1-4 sentences). "
            "Answer only — no preamble, no quotation marks."
        )

        return await self._complete(
            system=system,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=256,
        )

    # ---------------------------------------------------------------- #
    # Budget / usage
    # ---------------------------------------------------------------- #

    def get_usage_summary(self) -> dict[str, Any]:
        u = self.usage
        return {
            "input_tokens": u.input_tokens,
            "output_tokens": u.output_tokens,
            "cache_write_tokens": u.cache_write_tokens,
            "cache_read_tokens": u.cache_read_tokens,
            "total_cost_usd": round(u.total_cost_usd, 4),
            "request_count": u.request_count,
        }

    def is_over_budget(self) -> bool:
        return self.usage.total_cost_usd >= self.settings.monthly_budget

    async def test_connection(self) -> bool:
        """Ping the API with a minimal request. Returns True on success."""
        try:
            response = await self.client.messages.create(
                model=self.settings.model,
                max_tokens=8,
                messages=[{"role": "user", "content": "hi"}],
            )
            return bool(response.content)
        except Exception:
            return False


# ------------------------------------------------------------------ #
# Utilities
# ------------------------------------------------------------------ #


def _parse_json(raw: str, fallback: dict) -> dict:
    """Try to parse JSON from the model response, return fallback on error."""
    # Strip optional markdown code fences
    cleaned = re.sub(r"^```(?:json)?\s*", "", raw.strip(), flags=re.MULTILINE)
    cleaned = re.sub(r"```\s*$", "", cleaned.strip(), flags=re.MULTILINE)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        # Try to extract first {...} block
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            try:
                return json.loads(match.group())
            except json.JSONDecodeError:
                pass
    return fallback
