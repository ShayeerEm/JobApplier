"""
LinkedIn Easy Apply scraper and application automator.

Provides:
  LinkedInScraper.search()        – search jobs via LinkedIn job search
  LinkedInScraper.get_job_detail() – scrape the full job description
  LinkedInScraper.apply()         – submit a LinkedIn Easy Apply application
"""
from __future__ import annotations

import asyncio
import json
import re
import urllib.parse
from typing import Any, Optional

from bs4 import BeautifulSoup

from browser.driver import BrowserManager


LINKEDIN_BASE = "https://www.linkedin.com"
LINKEDIN_JOBS = f"{LINKEDIN_BASE}/jobs/search"

_EXPERIENCE_LEVEL_MAP = {
    "internship": "1",
    "entry": "2",
    "junior": "2",
    "associate": "3",
    "mid": "3",
    "senior": "4",
    "director": "5",
    "executive": "6",
}

_JOB_TYPE_MAP = {
    "full-time": "F",
    "part-time": "P",
    "contract": "C",
    "temporary": "T",
    "volunteer": "V",
    "internship": "I",
    "other": "O",
}

_REMOTE_MAP = {
    "remote": "2",
    "hybrid": "3",
    "onsite": "1",
    "on-site": "1",
}


class LinkedInScraper:
    def __init__(self, browser: BrowserManager) -> None:
        self.browser = browser

    # ------------------------------------------------------------------ #
    # Search
    # ------------------------------------------------------------------ #

    async def search(
        self,
        roles: list[str],
        location: str,
        work_types: list[str],
    ) -> list[dict[str, Any]]:
        """
        Search LinkedIn for jobs.

        Args:
            roles:      List of role keywords.
            location:   Location string.
            work_types: List of work type strings (full-time, part-time, remote, …).

        Returns:
            List of job dicts: {title, company, url, location, pay_range, posted, work_type, board}
        """
        seen_urls: set[str] = set()
        results: list[dict[str, Any]] = []

        # Separate remote/hybrid/onsite from job type
        job_type_codes = [
            _JOB_TYPE_MAP[wt.lower()]
            for wt in work_types
            if wt.lower() in _JOB_TYPE_MAP
        ]
        remote_codes = [
            _REMOTE_MAP[wt.lower()]
            for wt in work_types
            if wt.lower() in _REMOTE_MAP
        ]

        for role in roles:
            params: dict[str, str] = {
                "keywords": role,
                "location": location,
                "f_AL": "true",  # Easy Apply only
                "sortBy": "DD",  # Date posted
            }
            if job_type_codes:
                params["f_JT"] = ",".join(job_type_codes)
            if remote_codes:
                params["f_WT"] = ",".join(remote_codes)

            search_url = f"{LINKEDIN_JOBS}?{urllib.parse.urlencode(params)}"
            jobs = await self._scrape_search_page(search_url, seen_urls)
            results.extend(jobs)

        return results

    async def _scrape_search_page(
        self, url: str, seen_urls: set[str]
    ) -> list[dict[str, Any]]:
        """Load a LinkedIn jobs search page and extract listings."""
        await self.browser.navigate(url)
        await asyncio.sleep(2.5)

        jobs: list[dict[str, Any]] = []

        # Scroll to load more listings
        for _ in range(3):
            await self.browser.scroll_to_bottom()
            await asyncio.sleep(0.8)

        try:
            cards = await self.browser.evaluate(
                """
                () => {
                    const cards = document.querySelectorAll('.jobs-search__results-list li, .job-search-card');
                    return Array.from(cards).map(card => {
                        const titleEl = card.querySelector('.base-search-card__title, h3.base-search-card__title');
                        const companyEl = card.querySelector('.base-search-card__subtitle a, h4.base-search-card__subtitle');
                        const locationEl = card.querySelector('.job-search-card__location');
                        const linkEl = card.querySelector('a.base-card__full-link, a[href*="/jobs/view/"]');
                        const timeEl = card.querySelector('time');
                        const salaryEl = card.querySelector('.job-search-card__salary-info');
                        return {
                            title: titleEl ? titleEl.textContent.trim() : '',
                            company: companyEl ? companyEl.textContent.trim() : '',
                            location: locationEl ? locationEl.textContent.trim() : '',
                            url: linkEl ? linkEl.href : '',
                            posted: timeEl ? timeEl.getAttribute('datetime') || timeEl.textContent.trim() : '',
                            pay_range: salaryEl ? salaryEl.textContent.trim() : '',
                            work_type: '',
                            board: 'linkedin',
                        };
                    });
                }
                """
            )
            for job in (cards or []):
                url_raw = job.get("url", "")
                # Normalise URL (strip query params for dedup)
                clean_url = url_raw.split("?")[0] if url_raw else ""
                if not clean_url or clean_url in seen_urls:
                    continue
                seen_urls.add(clean_url)
                job["url"] = clean_url
                jobs.append(job)
        except Exception:
            pass

        return jobs

    # ------------------------------------------------------------------ #
    # Job detail
    # ------------------------------------------------------------------ #

    async def get_job_detail(self, url: str) -> dict[str, Any]:
        """
        Scrape a LinkedIn job posting for its full description.

        Returns:
            {title, company, location, pay_range, work_type, job_text, url}
        """
        await self.browser.navigate(url)
        await asyncio.sleep(2)

        # Expand "Show more" if present
        try:
            btn = self.browser.page.locator(
                'button.show-more-less-html__button, button[aria-label="Show more, visually"]'
            ).first
            if await btn.is_visible():
                await btn.click()
                await asyncio.sleep(0.5)
        except Exception:
            pass

        # Extract via DOM
        title = await self._get_text(".top-card-layout__title, h1.t-24")
        company = await self._get_text(".topcard__org-name-link, a.topcard__org-name-link")
        location = await self._get_text(".topcard__flavor.topcard__flavor--bullet")
        criteria: list[str] = []
        try:
            criteria_els = await self.browser.evaluate(
                """
                () => Array.from(
                    document.querySelectorAll('.description__job-criteria-item')
                ).map(el => el.textContent.trim().replace(/\\s+/g, ' '))
                """
            )
            criteria = criteria_els or []
        except Exception:
            pass

        work_type = ""
        pay_range = ""
        for c in criteria:
            lower = c.lower()
            if "employment type" in lower or "full-time" in lower or "part-time" in lower:
                work_type = c.split("\n")[-1].strip()
            if "base salary" in lower or "compensation" in lower:
                pay_range = c.split("\n")[-1].strip()

        # Description text
        job_text = ""
        try:
            desc_html = await self.browser.evaluate(
                "() => document.querySelector('.show-more-less-html__markup, .job-details-jobs-unified-top-card__primary-description-container')?.innerHTML || ''"
            )
            job_text = _strip_html(desc_html or "")
        except Exception:
            pass

        if not job_text:
            job_text = await self.browser.get_page_text()

        return {
            "title": title,
            "company": company,
            "location": location,
            "pay_range": pay_range,
            "work_type": work_type,
            "job_text": job_text,
            "url": url,
        }

    async def _get_text(self, selector: str) -> str:
        try:
            el = self.browser.page.locator(selector).first
            return (await el.text_content() or "").strip()
        except Exception:
            return ""

    # ------------------------------------------------------------------ #
    # Application
    # ------------------------------------------------------------------ #

    async def apply(
        self,
        url: str,
        resume_path: str,
        cover_letter_path: str,
        user: dict[str, Any],
        answers: dict[str, str],
        pacing: int = 78,
    ) -> bool:
        """
        Submit a LinkedIn Easy Apply application.

        Args:
            url:               LinkedIn job listing URL.
            resume_path:       Absolute path to the tailored resume PDF.
            cover_letter_path: Absolute path to the cover letter PDF (attached if supported).
            user:              User profile dict (name, email, phone, location).
            answers:           Screening question answers dict.
            pacing:            Human pacing percentage.

        Returns:
            True if the application was submitted successfully.
        """
        await self.browser.navigate(url)
        await asyncio.sleep(2)

        # Click Easy Apply button
        easy_apply_selectors = [
            'button.jobs-apply-button',
            'button[data-control-name="jobdetails_topcard_inapply"]',
            'button:has-text("Easy Apply")',
        ]
        clicked = False
        for sel in easy_apply_selectors:
            if await self.browser.is_element_visible(sel):
                await self.browser.click(sel, human_pacing=pacing)
                clicked = True
                break

        if not clicked:
            return False

        await asyncio.sleep(1.5)

        if await self.browser.detect_captcha():
            raise RuntimeError("CAPTCHA detected on LinkedIn Easy Apply")

        # Walk through multi-step form (LinkedIn uses a modal with steps)
        for step in range(10):  # max 10 steps
            await asyncio.sleep(1)

            # Upload resume on first file-upload step
            if await self.browser.is_element_visible('input[type="file"]'):
                await self.browser.upload_file('input[type="file"]', resume_path)
                await asyncio.sleep(1.5)

            # Fill text fields
            await self._fill_contact_fields(user, pacing)

            # Answer screening questions
            await self._fill_screening_questions(answers, pacing)

            # Try "Next" button
            next_selectors = [
                'button[aria-label="Continue to next step"]',
                'button:has-text("Next")',
                'button:has-text("Review")',
            ]
            next_clicked = False
            for sel in next_selectors:
                if await self.browser.is_element_visible(sel):
                    await self.browser.click(sel, human_pacing=pacing)
                    next_clicked = True
                    break

            # Check for submit button
            submit_selectors = [
                'button[aria-label="Submit application"]',
                'button:has-text("Submit application")',
            ]
            for sel in submit_selectors:
                if await self.browser.is_element_visible(sel):
                    await self.browser.click(sel, human_pacing=pacing)
                    await asyncio.sleep(2)
                    return True

            if not next_clicked:
                break  # No progress possible

        return False

    async def _fill_contact_fields(
        self, user: dict[str, Any], pacing: int
    ) -> None:
        """Fill common contact fields in the Easy Apply modal."""
        field_map = {
            'input[id*="phoneNumber"], input[name*="phone"]': user.get("user_phone", ""),
            'input[id*="city"], input[name*="city"]': user.get("user_location", ""),
        }
        for selector, value in field_map.items():
            if value and await self.browser.is_element_visible(selector):
                current = await self.browser.page.locator(selector).first.input_value()
                if not current:
                    await self.browser.fill_form(selector, value, pacing)

    async def _fill_screening_questions(
        self, answers: dict[str, str], pacing: int
    ) -> None:
        """Fill screening question fields in the Easy Apply modal."""
        if not answers:
            return
        try:
            questions = await self.browser.evaluate(
                """
                () => {
                    const form = document.querySelector('.jobs-easy-apply-form-element, .jobs-easy-apply-form-section__grouping');
                    if (!form) return [];
                    const labels = form.querySelectorAll('label, legend');
                    return Array.from(labels).map(l => {
                        const forAttr = l.getAttribute('for');
                        return {
                            question: l.textContent.trim(),
                            selector: forAttr ? '#' + forAttr : '',
                        };
                    }).filter(x => x.question && x.selector);
                }
                """
            )
            for q in (questions or []):
                answer = _best_match_answer(q.get("question", ""), answers)
                sel = q.get("selector", "")
                if answer and sel and await self.browser.is_element_visible(sel):
                    # Check if it's a text input or textarea
                    tag = await self.browser.evaluate(
                        f"() => document.querySelector('{sel}')?.tagName?.toLowerCase()"
                    )
                    if tag in ("input", "textarea"):
                        await self.browser.fill_form(sel, answer, pacing)
        except Exception:
            pass


# ------------------------------------------------------------------ #
# Helpers
# ------------------------------------------------------------------ #

def _strip_html(html: str) -> str:
    return BeautifulSoup(html, "html.parser").get_text(separator="\n")


def _best_match_answer(question: str, answers: dict[str, str]) -> Optional[str]:
    q_words = set(question.lower().split())
    best_score = 0
    best_answer: Optional[str] = None
    for key, val in answers.items():
        k_words = set(key.lower().split())
        score = len(q_words & k_words)
        if score > best_score:
            best_score = score
            best_answer = val
    return best_answer if best_score > 0 else None
