"""
Seek.com.au scraper and application automator.

Provides:
  SeekScraper.search()       – search for jobs matching roles/location/work_type
  SeekScraper.get_job_detail() – scrape the full job description from a listing page
  SeekScraper.apply()        – fill and submit a Seek Easy Apply form
"""
from __future__ import annotations

import asyncio
import json
import re
import urllib.parse
from typing import Any, Optional

from browser.driver import BrowserManager


SEEK_BASE = "https://www.seek.com.au"

# Map user-facing work_type strings to Seek URL parameters
_WORK_TYPE_MAP = {
    "full-time": "242",
    "part-time": "243",
    "contract": "244",
    "casual": "245",
    "internship": "246",
}


class SeekScraper:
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
        Search Seek for jobs matching the given criteria.

        Args:
            roles:      List of job title keywords (each becomes a separate search).
            location:   City or region string, e.g. "Sydney NSW 2000".
            work_types: List of work type strings (full-time, part-time, contract, …).

        Returns:
            Deduplicated list of job dicts:
            {title, company, url, location, pay_range, posted, work_type, board}
        """
        seen_urls: set[str] = set()
        results: list[dict[str, Any]] = []

        # Build work-type filter param
        wt_codes = [_WORK_TYPE_MAP[wt.lower()] for wt in work_types if wt.lower() in _WORK_TYPE_MAP]

        for role in roles:
            params: dict[str, str] = {
                "keywords": role,
                "where": location,
                "sortmode": "ListedDate",
            }
            if wt_codes:
                params["worktypes"] = ",".join(wt_codes)

            url = f"{SEEK_BASE}/jobs?{urllib.parse.urlencode(params)}"
            jobs = await self._scrape_search_page(url, seen_urls)
            results.extend(jobs)

        return results

    async def _scrape_search_page(
        self, url: str, seen_urls: set[str]
    ) -> list[dict[str, Any]]:
        """Load a Seek SERP and extract job cards from the JSON-LD / DOM."""
        await self.browser.navigate(url)
        await asyncio.sleep(2)  # Let React render

        jobs: list[dict[str, Any]] = []

        # Try to extract structured data from JSON-LD
        try:
            json_ld_data = await self.browser.evaluate(
                """
                () => {
                    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
                    const results = [];
                    scripts.forEach(s => {
                        try { results.push(JSON.parse(s.textContent)); } catch(e) {}
                    });
                    return results;
                }
                """
            )
            for item in json_ld_data or []:
                if isinstance(item, dict) and item.get("@type") == "ItemList":
                    for element in item.get("itemListElement", []):
                        job = element.get("item", {})
                        job_url = job.get("url", "")
                        if not job_url or job_url in seen_urls:
                            continue
                        seen_urls.add(job_url)
                        jobs.append({
                            "title": job.get("title", ""),
                            "company": job.get("hiringOrganization", {}).get("name", ""),
                            "url": job_url,
                            "location": _extract_location(job.get("jobLocation", {})),
                            "pay_range": _extract_salary(job.get("baseSalary", {})),
                            "posted": job.get("datePosted", ""),
                            "work_type": job.get("employmentType", ""),
                            "board": "seek",
                        })
        except Exception:
            pass

        # Fallback: DOM scraping
        if not jobs:
            jobs = await self._dom_scrape_jobs(seen_urls)

        return jobs

    async def _dom_scrape_jobs(self, seen_urls: set[str]) -> list[dict[str, Any]]:
        """Fallback DOM-based job card scraper."""
        jobs: list[dict[str, Any]] = []
        try:
            cards = await self.browser.evaluate(
                """
                () => {
                    const cards = document.querySelectorAll('article[data-testid="job-card"]');
                    return Array.from(cards).map(card => {
                        const titleEl = card.querySelector('a[data-automation="jobTitle"]');
                        const companyEl = card.querySelector('a[data-automation="jobCompany"]');
                        const locationEl = card.querySelector('a[data-automation="jobLocation"]');
                        const salaryEl = card.querySelector('[data-automation="jobSalary"]');
                        const ageEl = card.querySelector('[data-automation="jobAge"]');
                        const workTypeEl = card.querySelector('[data-automation="job-card-work-type"]');
                        return {
                            title: titleEl ? titleEl.textContent.trim() : '',
                            company: companyEl ? companyEl.textContent.trim() : '',
                            url: titleEl ? titleEl.href : '',
                            location: locationEl ? locationEl.textContent.trim() : '',
                            pay_range: salaryEl ? salaryEl.textContent.trim() : '',
                            posted: ageEl ? ageEl.textContent.trim() : '',
                            work_type: workTypeEl ? workTypeEl.textContent.trim() : '',
                            board: 'seek',
                        };
                    });
                }
                """
            )
            for job in cards or []:
                if job.get("url") and job["url"] not in seen_urls:
                    seen_urls.add(job["url"])
                    jobs.append(job)
        except Exception:
            pass
        return jobs

    # ------------------------------------------------------------------ #
    # Job detail
    # ------------------------------------------------------------------ #

    async def get_job_detail(self, url: str) -> dict[str, Any]:
        """
        Scrape the full job description from a Seek listing page.

        Returns:
            {title, company, location, pay_range, work_type, job_text, url}
        """
        await self.browser.navigate(url)
        await asyncio.sleep(1.5)

        # Try JSON-LD first
        try:
            json_ld_data = await self.browser.evaluate(
                """
                () => {
                    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
                    for (const s of scripts) {
                        try {
                            const d = JSON.parse(s.textContent);
                            if (d['@type'] === 'JobPosting') return d;
                        } catch(e) {}
                    }
                    return null;
                }
                """
            )
            if json_ld_data:
                description = _strip_html(json_ld_data.get("description", ""))
                return {
                    "title": json_ld_data.get("title", ""),
                    "company": json_ld_data.get("hiringOrganization", {}).get("name", ""),
                    "location": _extract_location(json_ld_data.get("jobLocation", {})),
                    "pay_range": _extract_salary(json_ld_data.get("baseSalary", {})),
                    "work_type": json_ld_data.get("employmentType", ""),
                    "job_text": description,
                    "url": url,
                }
        except Exception:
            pass

        # Fallback: page text
        page_text = await self.browser.get_page_text()
        title = await self._get_text('[data-automation="job-detail-title"]')
        company = await self._get_text('[data-automation="advertiser-name"]')
        location = await self._get_text('[data-automation="job-detail-location"]')
        salary = await self._get_text('[data-automation="job-detail-salary"]')

        return {
            "title": title,
            "company": company,
            "location": location,
            "pay_range": salary,
            "work_type": "",
            "job_text": page_text,
            "url": url,
        }

    async def _get_text(self, selector: str) -> str:
        try:
            el = self.browser.page.locator(selector).first
            return (await el.text_content() or "").strip()
        except Exception:
            return ""

    # ------------------------------------------------------------------ #
    # Application submission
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
        Navigate to a Seek job and attempt to fill + submit the application form.

        Args:
            url:               Seek job listing URL.
            resume_path:       Absolute path to the tailored resume PDF.
            cover_letter_path: Absolute path to the cover letter PDF.
            user:              Dict with keys: name, email, phone, location.
            answers:           Dict mapping question text → answer string.
            pacing:            Human pacing percentage (0–100).

        Returns:
            True if the application was submitted successfully.
        """
        await self.browser.navigate(url)
        await asyncio.sleep(1.5)

        # Click the "Quick apply" or "Apply" button
        apply_selectors = [
            '[data-automation="job-detail-apply"]',
            'a[data-automation="apply-button"]',
            'button:has-text("Quick apply")',
            'button:has-text("Apply")',
        ]
        clicked = False
        for sel in apply_selectors:
            if await self.browser.is_element_visible(sel):
                await self.browser.click(sel, human_pacing=pacing)
                clicked = True
                break

        if not clicked:
            return False

        await asyncio.sleep(2)

        # Check for CAPTCHA
        if await self.browser.detect_captcha():
            raise RuntimeError("CAPTCHA detected on Seek application page")

        # --- Fill contact details if prompted ---
        await self._try_fill('[name="name"]', user.get("user_name", ""), pacing)
        await self._try_fill('[name="email"]', user.get("user_email", ""), pacing)
        await self._try_fill('[name="phone"]', user.get("user_phone", ""), pacing)

        # --- Upload resume ---
        resume_input_selectors = [
            'input[type="file"][accept*="pdf"]',
            'input[type="file"]',
            '[data-testid="resume-upload"]',
        ]
        for sel in resume_input_selectors:
            if await self.browser.is_element_visible(sel):
                await self.browser.upload_file(sel, resume_path)
                await asyncio.sleep(1)
                break

        # --- Upload cover letter if there's a field ---
        cl_selectors = [
            'input[type="file"][data-testid="cover-letter-upload"]',
            '[name="coverLetter"]',
        ]
        for sel in cl_selectors:
            if await self.browser.is_element_visible(sel):
                await self.browser.upload_file(sel, cover_letter_path)
                await asyncio.sleep(1)
                break

        # --- Answer screening questions ---
        await self._fill_screening_answers(answers, pacing)

        # --- Submit ---
        submit_selectors = [
            'button[type="submit"]:has-text("Submit")',
            'button[data-automation="apply-submit"]',
            'button:has-text("Submit application")',
            'button:has-text("Send application")',
        ]
        for sel in submit_selectors:
            if await self.browser.is_element_visible(sel):
                await self.browser.click(sel, human_pacing=pacing)
                await asyncio.sleep(3)
                return True

        return False

    async def _try_fill(self, selector: str, value: str, pacing: int) -> None:
        """Fill a field only if it's visible and value is non-empty."""
        if value and await self.browser.is_element_visible(selector):
            await self.browser.fill_form(selector, value, pacing)

    async def _fill_screening_answers(
        self, answers: dict[str, str], pacing: int
    ) -> None:
        """Attempt to match page question text to pre-generated answers and fill them."""
        if not answers:
            return
        try:
            # Find question/input pairs
            question_inputs = await self.browser.evaluate(
                """
                () => {
                    const groups = document.querySelectorAll('[data-testid="question-group"], .question-group, form > div');
                    return Array.from(groups).map(g => {
                        const label = g.querySelector('label, legend, h3, p');
                        const input = g.querySelector('input[type="text"], textarea, input[type="radio"], select');
                        return {
                            question: label ? label.textContent.trim() : '',
                            inputType: input ? input.type : '',
                            selector: input ? (input.id ? '#' + input.id : '') : '',
                        };
                    }).filter(x => x.question && x.selector);
                }
                """
            )
            for qi in (question_inputs or []):
                q_text = qi.get("question", "")
                selector = qi.get("selector", "")
                if not selector:
                    continue
                # Find best matching answer
                answer = _best_match_answer(q_text, answers)
                if answer and await self.browser.is_element_visible(selector):
                    await self.browser.fill_form(selector, answer, pacing)
        except Exception:
            pass


# ------------------------------------------------------------------ #
# Helpers
# ------------------------------------------------------------------ #

def _extract_location(loc: Any) -> str:
    if isinstance(loc, dict):
        addr = loc.get("address", {})
        if isinstance(addr, dict):
            parts = [
                addr.get("addressLocality", ""),
                addr.get("addressRegion", ""),
                addr.get("addressCountry", ""),
            ]
            return ", ".join(p for p in parts if p)
        return str(addr)
    return ""


def _extract_salary(salary: Any) -> str:
    if not isinstance(salary, dict):
        return ""
    value = salary.get("value", {})
    currency = salary.get("currency", "AUD")
    if isinstance(value, dict):
        min_v = value.get("minValue", "")
        max_v = value.get("maxValue", "")
        unit = value.get("unitText", "")
        if min_v and max_v:
            return f"{currency} {min_v}–{max_v} {unit}".strip()
        if min_v:
            return f"{currency} {min_v}+ {unit}".strip()
    return ""


def _strip_html(html: str) -> str:
    """Remove HTML tags from a string."""
    from bs4 import BeautifulSoup as _BS
    return _BS(html, "html.parser").get_text(separator="\n")


def _best_match_answer(question: str, answers: dict[str, str]) -> Optional[str]:
    """Return the answer whose key has the highest word overlap with the question."""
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
