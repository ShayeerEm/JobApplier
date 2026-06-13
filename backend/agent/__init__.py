"""
Cadence Agent — the heart of the automation pipeline.

CadenceAgent orchestrates:
  1. Periodically fetching new job listings from Seek / LinkedIn / Indeed
  2. Evaluating each job's fit using AI
  3. Tailoring the user's resume for high-fit jobs
  4. Writing a custom cover letter
  5. Answering screening questions
  6. Submitting the application via Playwright
  7. Pausing on flagged / borderline-fit jobs and waiting for user input
"""
from __future__ import annotations

import asyncio
import logging
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Callable, Coroutine

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from config import Settings
from models.database import ActivityLog, Application, CoverLetter, Document, Job
from services.ai_service import AIService
from services.resume_service import (
    ResumeService,
    create_cover_letter_pdf,
    get_resume_text,
)
from browser.driver import BrowserManager
from browser.scrapers.seek import SeekScraper
from browser.scrapers.linkedin import LinkedInScraper
from browser.scrapers.indeed import IndeedScraper
from agent.evaluator import JobEvaluator
from agent.tailor import ResumeTailor

log = logging.getLogger("cadence.agent")


class CadenceAgent:
    """
    Full-lifecycle job application agent.

    Args:
        config:          Loaded Settings instance.
        session_factory: SQLAlchemy async_sessionmaker.
        ws_broadcast:    Async callable(event_dict) that sends JSON to all WebSocket clients.
    """

    def __init__(
        self,
        config: Settings,
        session_factory: async_sessionmaker[AsyncSession],
        ws_broadcast: Callable[[dict], Coroutine],
    ) -> None:
        self.config = config
        self._session_factory = session_factory
        self._ws_broadcast = ws_broadcast

        # Core services
        self._ai = AIService(config)
        self._resume_svc = ResumeService()
        self._browser = BrowserManager()
        self._evaluator = JobEvaluator(self._ai)
        self._tailor = ResumeTailor(self._ai, self._resume_svc)

        # Runtime state
        self._running = False
        self._paused = False
        self._current_job_id: int | None = None
        self._loop_task: asyncio.Task | None = None
        self._queue_task: asyncio.Task | None = None
        self._flagged_decisions: dict[int, asyncio.Event] = {}
        self._flagged_results: dict[int, str] = {}
        self._jobs_today: int = 0
        self._today: date = date.today()

    # ------------------------------------------------------------------ #
    # Public lifecycle
    # ------------------------------------------------------------------ #

    async def start(self) -> None:
        """Start the agent loop and queue processor."""
        if self._running:
            return
        self._running = True
        self._paused = False
        await self._browser.start(
            headless=not self.config.browser_visible,
        )
        self._loop_task = asyncio.create_task(self._agent_loop(), name="cadence-loop")
        self._queue_task = asyncio.create_task(self._process_queue(), name="cadence-queue")
        await self._broadcast("system", "Cadence agent started.")
        log.info("CadenceAgent started.")

    async def pause(self) -> None:
        """Pause job processing (scraping and submissions stop, current job finishes)."""
        self._paused = True
        await self._broadcast("system", "Agent paused.")
        log.info("CadenceAgent paused.")

    async def resume(self) -> None:
        """Resume from pause."""
        self._paused = False
        await self._broadcast("system", "Agent resumed.")
        log.info("CadenceAgent resumed.")

    async def stop(self) -> None:
        """Gracefully stop the agent and close the browser."""
        self._running = False
        self._paused = False
        for task in (self._loop_task, self._queue_task):
            if task and not task.done():
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass
        if self._browser.is_running:
            await self._browser.stop()
        await self._broadcast("system", "Agent stopped.")
        log.info("CadenceAgent stopped.")

    async def get_status(self) -> dict[str, Any]:
        """Return current agent state."""
        current_job = None
        if self._current_job_id is not None:
            async with self._session_factory() as session:
                job = await session.get(Job, self._current_job_id)
                if job:
                    current_job = job.to_dict()

        self._refresh_daily_count()
        return {
            "running": self._running,
            "paused": self._paused,
            "current_job": current_job,
            "jobs_today": self._jobs_today,
            "pace": self.config.human_pacing,
        }

    # ------------------------------------------------------------------ #
    # Manual job management
    # ------------------------------------------------------------------ #

    async def add_manual_job(self, url: str) -> str:
        """
        Add a single job URL to the queue manually.

        Returns:
            The DB job id as a string.
        """
        # Detect board from URL
        board = "unknown"
        if "seek.com" in url:
            board = "seek"
        elif "linkedin.com" in url:
            board = "linkedin"
        elif "indeed.com" in url:
            board = "indeed"

        async with self._session_factory() as session:
            # Check for duplicate
            existing = await session.execute(select(Job).where(Job.url == url))
            if existing.scalar_one_or_none():
                raise ValueError(f"Job URL already in database: {url}")

            job = Job(
                title="Pending",
                company="Pending",
                board=board,
                url=url,
                status="queued",
                step="manual",
            )
            session.add(job)
            await session.commit()
            await session.refresh(job)
            job_id = job.id

        await self._broadcast("system", f"Manual job added: {url}", job_id=job_id)
        return str(job_id)

    async def process_job(self, job_id: int) -> None:
        """Run the full pipeline for a single job (public entry point)."""
        await self._evaluate_job(job_id)
        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if not job:
                return
            score = job.fit_score
            status = job.status

        if status == "skipped":
            return
        if status == "flagged":
            # Wait for user decision
            await self._wait_for_flag_decision(job_id)
            async with self._session_factory() as session:
                job = await session.get(Job, job_id)
                if not job or job.status == "skipped":
                    return

        await self._tailor_job(job_id)
        await self._write_cover(job_id)
        if self.config.answer_screening:
            await self._answer_screening(job_id)
        await self._submit_job(job_id)

    async def decide_flagged(self, job_id: int, decision: str) -> None:
        """
        Resolve a flagged job.

        Args:
            job_id:   DB job id.
            decision: "apply", "skip", or "adjust".
        """
        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if not job:
                raise ValueError(f"Job {job_id} not found.")
            if decision == "skip":
                job.status = "skipped"
            elif decision in ("apply", "adjust"):
                job.status = "queued"
            await session.commit()

        self._flagged_results[job_id] = decision
        event = self._flagged_decisions.get(job_id)
        if event:
            event.set()

        await self._broadcast(
            "flag",
            f"Decision for job {job_id}: {decision}",
            job_id=job_id,
        )

    # ------------------------------------------------------------------ #
    # Internal: agent loop
    # ------------------------------------------------------------------ #

    async def _agent_loop(self) -> None:
        """Periodically fetch new jobs and queue them (runs every 30 min)."""
        while self._running:
            try:
                if not self._paused:
                    await self._fetch_new_jobs()
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                log.exception("Error in agent loop: %s", exc)
                await self._broadcast("system", f"Agent loop error: {exc}")

            # Sleep 30 minutes, checking for cancellation
            try:
                await asyncio.sleep(30 * 60)
            except asyncio.CancelledError:
                raise

    async def _process_queue(self) -> None:
        """
        Continuously pull queued jobs and run the full pipeline on each,
        respecting daily_cap and human_pacing delays.
        """
        while self._running:
            try:
                if self._paused:
                    await asyncio.sleep(5)
                    continue

                self._refresh_daily_count()
                if self._jobs_today >= self.config.daily_cap:
                    await self._broadcast(
                        "system",
                        f"Daily cap of {self.config.daily_cap} reached. Waiting until tomorrow.",
                    )
                    await asyncio.sleep(60)
                    continue

                # Fetch next queued job
                job_id = await self._get_next_queued_job()
                if job_id is None:
                    await asyncio.sleep(15)
                    continue

                self._current_job_id = job_id
                try:
                    await self.process_job(job_id)
                except asyncio.CancelledError:
                    raise
                except Exception as exc:
                    log.exception("Error processing job %s: %s", job_id, exc)
                    await self._set_job_status(job_id, "failed", step=f"error: {exc}")
                    await self._broadcast("system", f"Job {job_id} failed: {exc}", job_id=job_id)
                finally:
                    self._current_job_id = None

                # Human-pacing delay between submissions
                delay = self._pacing_delay()
                await asyncio.sleep(delay)

            except asyncio.CancelledError:
                raise
            except Exception as exc:
                log.exception("Unexpected error in queue processor: %s", exc)
                await asyncio.sleep(10)

    # ------------------------------------------------------------------ #
    # Internal: job fetching
    # ------------------------------------------------------------------ #

    async def _fetch_new_jobs(self) -> None:
        """Use all configured scrapers to find new jobs and save them."""
        await self._broadcast("system", "Fetching new jobs from job boards...")

        if not self._browser.is_running:
            await self._browser.start(headless=not self.config.browser_visible)

        prefs = self.config.as_prefs_dict()
        roles = prefs.get("roles", [])
        locations = prefs.get("locations", []) or [""]
        work_types = prefs.get("work_type", [])

        if not roles:
            await self._broadcast("system", "No target roles configured. Skipping fetch.")
            return

        all_jobs: list[dict] = []

        seek = SeekScraper(self._browser)
        linkedin = LinkedInScraper(self._browser)
        indeed = IndeedScraper(self._browser)

        for location in locations[:3]:  # Limit to 3 locations per cycle
            for scraper in [seek, linkedin, indeed]:
                try:
                    found = await scraper.search(roles, location, work_types)
                    all_jobs.extend(found)
                except Exception as exc:
                    scraper_name = type(scraper).__name__
                    log.warning("Scraper %s failed: %s", scraper_name, exc)
                    await self._broadcast("system", f"{scraper_name} search error: {exc}")

        # Filter and save new jobs
        new_count = 0
        exclude_kw = [k.lower() for k in prefs.get("exclude_keywords", [])]

        for job_data in all_jobs:
            try:
                # Apply keyword exclusions
                combined = f"{job_data.get('title','')} {job_data.get('company','')}".lower()
                if any(kw in combined for kw in exclude_kw):
                    continue

                saved = await self._save_job_if_new(job_data)
                if saved:
                    new_count += 1
            except Exception as exc:
                log.debug("Could not save job %s: %s", job_data.get("url"), exc)

        await self._broadcast("system", f"Fetched {new_count} new jobs.")
        await self._log_activity("system", f"Fetched {new_count} new jobs from job boards.")

    async def _save_job_if_new(self, job_data: dict) -> bool:
        """Insert a job record if its URL is not already in the DB. Returns True if inserted."""
        url = job_data.get("url", "")
        if not url:
            return False

        async with self._session_factory() as session:
            existing = await session.execute(select(Job).where(Job.url == url))
            if existing.scalar_one_or_none():
                return False

            job = Job(
                title=job_data.get("title", "Unknown"),
                company=job_data.get("company", ""),
                board=job_data.get("board", ""),
                url=url,
                location=job_data.get("location", ""),
                work_type=job_data.get("work_type", ""),
                pay_range=job_data.get("pay_range", ""),
                status="queued",
                step="fetched",
            )
            session.add(job)
            await session.commit()
        return True

    # ------------------------------------------------------------------ #
    # Internal: pipeline stages
    # ------------------------------------------------------------------ #

    async def _evaluate_job(self, job_id: int) -> None:
        """Fetch job detail text and run AI fit evaluation."""
        await self._set_job_status(job_id, "queued", step="evaluating")
        await self._broadcast("fit", f"Evaluating job {job_id}...", job_id=job_id)

        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if not job:
                return
            job_dict = job.to_dict()
            job_url = job.url
            existing_text = job.job_text

        # Fetch full job detail if not yet loaded
        if not existing_text:
            try:
                if not self._browser.is_running:
                    await self._browser.start(headless=not self.config.browser_visible)

                scraper = self._get_scraper(job_dict.get("board", ""))
                if scraper:
                    detail = await scraper.get_job_detail(job_url)
                    job_dict.update(detail)
                    async with self._session_factory() as session:
                        job = await session.get(Job, job_id)
                        if job:
                            job.job_text = detail.get("job_text", "")
                            job.title = detail.get("title", job.title) or job.title
                            job.company = detail.get("company", job.company) or job.company
                            job.location = detail.get("location", job.location) or job.location
                            job.work_type = detail.get("work_type", job.work_type) or job.work_type
                            job.pay_range = detail.get("pay_range", job.pay_range) or job.pay_range
                            await session.commit()
            except Exception as exc:
                log.warning("Could not fetch job detail for %s: %s", job_url, exc)

        # Get base resume text
        resume_text = await self._get_base_resume_text()
        if not resume_text:
            await self._set_job_status(job_id, "skipped", step="no-resume")
            await self._broadcast("system", "No base resume found. Please upload a resume.", job_id=job_id)
            return

        # AI evaluation
        prefs = self.config.as_prefs_dict()
        job_text = job_dict.get("job_text") or f"{job_dict.get('title','')} at {job_dict.get('company','')}"

        try:
            eval_result = await self._evaluator.evaluate(
                {**job_dict, "job_text": job_text},
                resume_text,
                prefs,
            )
        except Exception as exc:
            log.warning("AI evaluation failed for job %s: %s", job_id, exc)
            eval_result = {"fit_score": 0, "why": str(exc), "flags": [], "mismatch_reasons": []}

        score = eval_result.get("fit_score", 0)
        why = eval_result.get("why", "")
        flags = eval_result.get("flags", [])

        # Determine new status
        if score < self.config.fit_skip_below:
            new_status = "skipped"
        elif score < self.config.fit_ask_between:
            new_status = "flagged"
        else:
            new_status = "queued"

        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if job:
                job.fit_score = score
                job.why_fit = why
                job.flags = flags
                job.status = new_status
                job.step = "evaluated"
                await session.commit()

        await self._log_activity("fit", f"Job {job_id} fit score: {score}. Status: {new_status}", job_id=job_id)
        await self._broadcast("fit", f"Job {job_id} scored {score}/100 — {new_status}", job_id=job_id)

        if new_status == "flagged":
            await self._broadcast(
                "flag",
                f"Job {job_id} needs your decision (score {score}). Decide: apply/skip/adjust.",
                job_id=job_id,
            )

    async def _tailor_job(self, job_id: int) -> None:
        """Tailor the resume for this job and save the PDF."""
        await self._set_job_status(job_id, "tailoring", step="tailoring-resume")
        await self._broadcast("tailor", f"Tailoring resume for job {job_id}...", job_id=job_id)

        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if not job:
                return
            job_dict = job.to_dict()
            job_dict["job_text"] = job.job_text

        resume_text, base_path = await self._get_base_resume_text_and_path()
        if not resume_text or not base_path:
            await self._broadcast("system", "No base resume available for tailoring.", job_id=job_id)
            return

        fit_data = {
            "fit_score": job_dict.get("fit_score", 0),
            "why": job_dict.get("why_fit", ""),
            "flags": job_dict.get("flags", []),
        }

        output_dir = self.config.applications_dir / str(job_id)

        try:
            tailor_result = await self._tailor.tailor(
                job=job_dict,
                resume_text=resume_text,
                base_resume_path=base_path,
                fit_data=fit_data,
                output_dir=output_dir,
            )
        except Exception as exc:
            log.warning("Tailoring failed for job %s: %s", job_id, exc)
            await self._broadcast("tailor", f"Tailoring error for job {job_id}: {exc}", job_id=job_id)
            return

        tailored_path = tailor_result.get("tailored_path", "")

        async with self._session_factory() as session:
            # Upsert Application record
            result = await session.execute(
                select(Application).where(Application.job_id == job_id)
            )
            app = result.scalar_one_or_none()
            if not app:
                app = Application(job_id=job_id, resume_path=base_path)
                session.add(app)
            app.tailored_resume_path = tailored_path
            job_obj = await session.get(Job, job_id)
            if job_obj:
                job_obj.step = "tailored"
            await session.commit()

        await self._log_activity("tailor", f"Resume tailored for job {job_id}", job_id=job_id)
        await self._broadcast("tailor", f"Resume tailored for job {job_id}.", job_id=job_id)

    async def _write_cover(self, job_id: int) -> None:
        """Generate a cover letter and save PDF + DB record."""
        await self._set_job_status(job_id, "tailoring", step="writing-cover")
        await self._broadcast("write", f"Writing cover letter for job {job_id}...", job_id=job_id)

        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if not job:
                return
            company = job.company
            role = job.title
            job_text = job.job_text or f"{role} at {company}"

        resume_text = await self._get_base_resume_text()
        if not resume_text:
            return

        try:
            cl_result = await self._ai.generate_cover_letter(
                job_text=job_text,
                resume_text=resume_text,
                company=company,
                role=role,
                tone="Warm",
            )
        except Exception as exc:
            log.warning("Cover letter generation failed for job %s: %s", job_id, exc)
            await self._broadcast("write", f"Cover letter error for job {job_id}: {exc}", job_id=job_id)
            return

        content = cl_result.get("content", "")
        words = cl_result.get("words", 0)

        # Save to disk
        output_dir = self.config.applications_dir / str(job_id)
        output_dir.mkdir(parents=True, exist_ok=True)
        cl_path = str(output_dir / "cover_letter.pdf")

        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, create_cover_letter_pdf, content, cl_path)

        async with self._session_factory() as session:
            # Save CoverLetter record
            cl = CoverLetter(
                job_id=job_id,
                company=company,
                role=role,
                tone="Warm",
                words=words,
                content=content,
            )
            session.add(cl)

            # Update Application
            result = await session.execute(
                select(Application).where(Application.job_id == job_id)
            )
            app = result.scalar_one_or_none()
            if not app:
                resume_text_temp, base_path = await self._get_base_resume_text_and_path()
                app = Application(job_id=job_id, resume_path=base_path or "")
                session.add(app)
            app.cover_letter_path = cl_path

            job_obj = await session.get(Job, job_id)
            if job_obj:
                job_obj.step = "cover-written"

            await session.commit()

        await self._log_activity("write", f"Cover letter written for job {job_id} ({words} words)", job_id=job_id)
        await self._broadcast("write", f"Cover letter written for job {job_id} ({words} words).", job_id=job_id)

    async def _answer_screening(self, job_id: int) -> None:
        """Answer screening questions found on the job application page."""
        await self._set_job_status(job_id, "tailoring", step="answering-screening")
        await self._broadcast("answer", f"Preparing screening answers for job {job_id}...", job_id=job_id)

        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if not job:
                return
            company = job.company
            role = job.title
            job_text = job.job_text or f"{role} at {company}"

        resume_text = await self._get_base_resume_text()
        if not resume_text:
            return

        # Extract common screening questions from job text heuristically
        screening_questions = _extract_screening_questions(job_text)
        if not screening_questions:
            return

        answers: dict[str, str] = {}
        for question in screening_questions:
            try:
                answer = await self._ai.answer_screening_question(
                    question=question,
                    resume_text=resume_text,
                    company=company,
                    role=role,
                )
                answers[question] = answer
            except Exception as exc:
                log.debug("Could not answer screening question '%s': %s", question, exc)

        if answers:
            async with self._session_factory() as session:
                result = await session.execute(
                    select(Application).where(Application.job_id == job_id)
                )
                app = result.scalar_one_or_none()
                if app:
                    app.screening_answers = answers
                    job_obj = await session.get(Job, job_id)
                    if job_obj:
                        job_obj.step = "screening-answered"
                    await session.commit()

        await self._log_activity("answer", f"Answered {len(answers)} screening questions for job {job_id}", job_id=job_id)
        await self._broadcast("answer", f"Prepared {len(answers)} screening answers for job {job_id}.", job_id=job_id)

    async def _submit_job(self, job_id: int) -> None:
        """Submit the application via the browser scraper."""
        await self._set_job_status(job_id, "tailoring", step="submitting")
        await self._broadcast("submit", f"Submitting application for job {job_id}...", job_id=job_id)

        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if not job:
                return
            job_url = job.url
            board = job.board
            result = await session.execute(
                select(Application).where(Application.job_id == job_id)
            )
            app = result.scalar_one_or_none()

        if not app:
            await self._broadcast("system", f"No application record for job {job_id}", job_id=job_id)
            return

        tailored_path = app.tailored_resume_path or app.resume_path
        cover_path = app.cover_letter_path
        answers = app.screening_answers or {}

        if not tailored_path:
            await self._broadcast("system", f"No resume path for job {job_id}", job_id=job_id)
            return

        # Build user dict
        user = {
            "user_name": self.config.user_name,
            "user_email": self.config.user_email,
            "user_phone": self.config.user_phone,
            "user_location": self.config.user_location,
        }

        if not self._browser.is_running:
            await self._browser.start(headless=not self.config.browser_visible)

        # Check for CAPTCHA behaviour
        if await self._browser.detect_captcha():
            await self._handle_captcha(job_id)

        scraper = self._get_scraper(board)
        if scraper is None:
            await self._broadcast("system", f"No scraper for board '{board}'. Skipping.", job_id=job_id)
            await self._set_job_status(job_id, "skipped", step="no-scraper")
            return

        try:
            success = await scraper.apply(
                url=job_url,
                resume_path=tailored_path,
                cover_letter_path=cover_path or "",
                user=user,
                answers=answers,
                pacing=self.config.human_pacing,
            )
        except Exception as exc:
            log.warning("Application submission failed for job %s: %s", job_id, exc)
            await self._set_job_status(job_id, "failed", step=f"submit-error: {str(exc)[:80]}")
            await self._broadcast("submit", f"Submission failed for job {job_id}: {exc}", job_id=job_id)
            return

        if success:
            async with self._session_factory() as session:
                job_obj = await session.get(Job, job_id)
                if job_obj:
                    job_obj.status = "applied"
                    job_obj.step = "submitted"
                    job_obj.applied_at = datetime.now(timezone.utc)
                app_obj = await session.execute(
                    select(Application).where(Application.job_id == job_id)
                )
                app_obj = app_obj.scalar_one_or_none()
                if app_obj:
                    app_obj.submitted_at = datetime.now(timezone.utc)
                await session.commit()

            self._jobs_today += 1
            await self._log_activity("submit", f"Application submitted for job {job_id}", job_id=job_id)
            await self._broadcast("submit", f"Application submitted for job {job_id}!", job_id=job_id)
        else:
            await self._set_job_status(job_id, "failed", step="submit-no-button")
            await self._broadcast("submit", f"Could not find submit button for job {job_id}.", job_id=job_id)

    # ------------------------------------------------------------------ #
    # Internal: helpers
    # ------------------------------------------------------------------ #

    async def _get_next_queued_job(self) -> int | None:
        """Return the ID of the oldest queued job, or None."""
        async with self._session_factory() as session:
            result = await session.execute(
                select(Job)
                .where(Job.status == "queued")
                .order_by(Job.created_at.asc())
                .limit(1)
            )
            job = result.scalar_one_or_none()
            return job.id if job else None

    async def _set_job_status(self, job_id: int, status: str, step: str = "") -> None:
        async with self._session_factory() as session:
            job = await session.get(Job, job_id)
            if job:
                job.status = status
                if step:
                    job.step = step
                await session.commit()

    async def _get_base_resume_text(self) -> str:
        """Return text from the first base Document, or empty string."""
        async with self._session_factory() as session:
            result = await session.execute(
                select(Document).where(Document.is_base == True).limit(1)
            )
            doc = result.scalar_one_or_none()
            if not doc:
                return ""
            try:
                return get_resume_text(doc)
            except Exception:
                return ""

    async def _get_base_resume_text_and_path(self) -> tuple[str, str]:
        """Return (text, path) for the base resume, or ('', '')."""
        async with self._session_factory() as session:
            result = await session.execute(
                select(Document).where(Document.is_base == True).limit(1)
            )
            doc = result.scalar_one_or_none()
            if not doc:
                return "", ""
            try:
                text = get_resume_text(doc)
                return text, doc.file_path
            except Exception:
                return "", ""

    async def _wait_for_flag_decision(self, job_id: int) -> None:
        """Block until the user resolves a flagged job (max 24 h)."""
        event = asyncio.Event()
        self._flagged_decisions[job_id] = event
        try:
            await asyncio.wait_for(event.wait(), timeout=86400)
        except asyncio.TimeoutError:
            # Auto-skip after 24 hours with no decision
            await self._set_job_status(job_id, "skipped", step="auto-skipped-timeout")
        finally:
            self._flagged_decisions.pop(job_id, None)

    async def _handle_captcha(self, job_id: int) -> None:
        """Handle CAPTCHA according to configured behaviour."""
        behavior = self.config.captcha_behavior
        await self._broadcast(
            "flag",
            f"CAPTCHA detected for job {job_id}. Behavior: {behavior}.",
            job_id=job_id,
        )
        if behavior == "pause":
            self._paused = True
            # Wait for manual resume (up to 10 min)
            for _ in range(120):
                if not self._paused:
                    break
                await asyncio.sleep(5)
        elif behavior == "wait":
            await asyncio.sleep(30)
        # "skip" falls through without waiting

    def _get_scraper(self, board: str) -> SeekScraper | LinkedInScraper | IndeedScraper | None:
        """Return the appropriate scraper instance for the given board name."""
        board = (board or "").lower()
        if board == "seek":
            return SeekScraper(self._browser)
        if board == "linkedin":
            return LinkedInScraper(self._browser)
        if board == "indeed":
            return IndeedScraper(self._browser)
        return None

    def _refresh_daily_count(self) -> None:
        """Reset jobs_today counter if it's a new day."""
        today = date.today()
        if today != self._today:
            self._today = today
            self._jobs_today = 0

    def _pacing_delay(self) -> float:
        """Return seconds to wait between job submissions based on human_pacing."""
        # At pacing=0 → 30 s between submissions
        # At pacing=100 → 600 s (10 min) between submissions
        import random
        base = 30 + (self.config.human_pacing / 100) * 570
        jitter = random.uniform(-30, 30)
        return max(10.0, base + jitter)

    async def _broadcast(
        self, kind: str, message: str, job_id: int | None = None
    ) -> None:
        """Broadcast an activity event to all WebSocket clients."""
        event: dict[str, Any] = {
            "type": "activity",
            "data": {
                "kind": kind,
                "message": message,
                "job_id": job_id,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        }
        try:
            await self._ws_broadcast(event)
        except Exception:
            pass

    async def _log_activity(
        self, kind: str, message: str, job_id: int | None = None
    ) -> None:
        """Persist an ActivityLog entry to the database."""
        async with self._session_factory() as session:
            log_entry = ActivityLog(
                job_id=job_id,
                kind=kind,
                message=message,
                timestamp=datetime.now(timezone.utc),
            )
            session.add(log_entry)
            await session.commit()


# ------------------------------------------------------------------ #
# Utilities
# ------------------------------------------------------------------ #


def _extract_screening_questions(job_text: str) -> list[str]:
    """
    Heuristically extract screening questions from a job description.

    Looks for lines that end with '?' or start with common question starters.
    """
    questions: list[str] = []
    starters = (
        "do you", "are you", "have you", "can you", "will you",
        "how many", "how long", "what is your", "how much",
        "years of experience", "do you have",
    )
    for line in job_text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        lower = stripped.lower()
        if stripped.endswith("?") or any(lower.startswith(s) for s in starters):
            if 10 < len(stripped) < 300:
                questions.append(stripped)
    return questions[:10]  # Cap at 10 questions
