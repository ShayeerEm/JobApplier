"""
Indeed.com scraper and application automator.

Provides:
  IndeedScraper.search()        – search for jobs on Indeed
  IndeedScraper.get_job_detail() – scrape the full job description
  IndeedScraper.apply()         – submit via Indeed's apply flow
"""
from __future__ import annotations

import asyncio
import re
import urllib.parse
from typing import Any, Optional

from bs4 import BeautifulSoup

from browser.driver import BrowserManager


INDEED_BASE = "https://au.indeed.com"

_JOB_TYPE_MAP = {
    "full-time": "fulltime",
    "part-time": "parttime",
    "contract": "contract",
    "casual": "casual",
    "temporary": "temporary",
    "internship": "internship",
}

_REMOTE_MAP = {
    "remote": "remote",
    "hybrid": "hybrid",
}


class IndeedScraper:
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
        Search Indeed for jobs.

        Args:
            roles:      List of job title keywords.
            location:   Location string.
            work_types: Work type filters.

        Returns:
            List of job dicts: {title, company, url, location, pay_range, posted, work_type, board}
        """
        seen_urls: set[str] = set()
        results: list[dict[str, Any]] = []

        jt_codes = [
            _JOB_TYPE_MAP[wt.lower()]
            for wt in work_types
            if wt.lower() in _JOB_TYPE_MAP
        ]

        remote_filter = any(wt.lower() in _REMOTE_MAP for wt in work_types)

        for role in roles:
            params: dict[str, str] = {
                "q": role,
                "l": location,
                "sort": "date",
            }
            if jt_codes:
                params["jt"] = jt_codes[0]  # Indeed only supports one jt param
            if remote_filter:
                params["remotejob"] = "032b3046-06a3-4876-8dfd-474eb5e7ed11"

            url = f"{INDEED_BASE}/jobs?{urllib.parse.urlencode(params)}"
            jobs = await self._scrape_search_page(url, seen_urls)
            results.extend(jobs)

        return results

    async def _scrape_search_page(
        self, url: str, seen_urls: set[str]
    ) -> list[dict[str, Any]]:
        """Load an Indeed search results page and extract job cards."""
        await self.browser.navigate(url)
        await asyncio.sleep(2)

        if await self.browser.detect_captcha():
            raise RuntimeError("CAPTCHA detected on Indeed search page")

        jobs: list[dict[str, Any]] = []

        try:
            cards = await self.browser.evaluate(
                """
                () => {
                    const cards = document.querySelectorAll('.job_seen_beacon, .resultContent, li[class*="job_"]');
                    return Array.from(cards).map(card => {
                        const titleEl = card.querySelector('[data-testid="jobTitle"] a, h2.jobTitle a, a[id^="job_"]');
                        const companyEl = card.querySelector('[data-testid="company-name"], .companyName, span[class*="companyName"]');
                        const locationEl = card.querySelector('[data-testid="text-location"], .companyLocation');
                        const salaryEl = card.querySelector('[data-testid="attribute_snippet_testid"], .salary-snippet');
                        const dateEl = card.querySelector('[data-testid="myJobsStateDate"], .date');
                        const jobTypeEl = card.querySelector('[data-testid="attribute_snippet_testid"]');
                        const href = titleEl ? titleEl.getAttribute('href') : '';
                        return {
                            title: titleEl ? titleEl.textContent.trim() : '',
                            company: companyEl ? companyEl.textContent.trim() : '',
                            location: locationEl ? locationEl.textContent.trim() : '',
                            url: href ? (href.startsWith('http') ? href : 'https://au.indeed.com' + href) : '',
                            posted: dateEl ? dateEl.textContent.trim() : '',
                            pay_range: salaryEl ? salaryEl.textContent.trim() : '',
                            work_type: '',
                            board: 'indeed',
                        };
                    });
                }
                """
            )
            for job in (cards or []):
                raw_url = job.get("url", "")
                if not raw_url:
                    continue
                # Normalise: strip jk= tracking params except the job key
                clean_url = _normalise_indeed_url(raw_url)
                if clean_url in seen_urls:
                    continue
                seen_urls.add(clean_url)
                job["url"] = clean_url
                if job.get("title"):
                    jobs.append(job)
        except Exception:
            pass

        return jobs

    # ------------------------------------------------------------------ #
    # Job detail
    # ------------------------------------------------------------------ #

    async def get_job_detail(self, url: str) -> dict[str, Any]:
        """
        Scrape the full job description from an Indeed job listing.

        Returns:
            {title, company, location, pay_range, work_type, job_text, url}
        """
        await self.browser.navigate(url)
        await asyncio.sleep(2)

        if await self.browser.detect_captcha():
            raise RuntimeError("CAPTCHA on Indeed job detail page")

        # Try JSON-LD first
        try:
            json_ld = await self.browser.evaluate(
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
            if json_ld:
                description = _strip_html(json_ld.get("description", ""))
                return {
                    "title": json_ld.get("title", ""),
                    "company": json_ld.get("hiringOrganization", {}).get("name", ""),
                    "location": _extract_location(json_ld.get("jobLocation", {})),
                    "pay_range": _extract_salary(json_ld.get("baseSalary", {})),
                    "work_type": json_ld.get("employmentType", ""),
                    "job_text": description,
                    "url": url,
                }
        except Exception:
            pass

        # Fallback: DOM extraction
        title = await self._get_text('[data-testid="jobsearch-JobInfoHeader-title"], h1')
        company = await self._get_text('[data-testid="inlineHeader-companyName"] a, [data-company-name]')
        location = await self._get_text('[data-testid="job-location"]')
        salary = await self._get_text('#salaryInfoAndJobType span, [data-testid="attribute_snippet_testid"]')
        work_type = ""

        # Description
        try:
            desc_html = await self.browser.evaluate(
                "() => document.querySelector('#jobDescriptionText, .jobsearch-jobDescriptionText')?.innerHTML || ''"
            )
            job_text = _strip_html(desc_html or "")
        except Exception:
            job_text = await self.browser.get_page_text()

        return {
            "title": title,
            "company": company,
            "location": location,
            "pay_range": salary,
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
        Submit an Indeed application.

        Indeed applications often redirect to an external ATS or use their
        own multi-step form.  This implementation handles the Indeed-hosted
        flow and raises RuntimeError for external redirects.

        Args:
            url:               Indeed job listing URL.
            resume_path:       Absolute path to the tailored resume PDF.
            cover_letter_path: Absolute path to the cover letter PDF.
            user:              User profile dict.
            answers:           Screening question answers.
            pacing:            Human pacing percentage.

        Returns:
            True if the application was submitted successfully.
        """
        await self.browser.navigate(url)
        await asyncio.sleep(2)

        if await self.browser.detect_captcha():
            raise RuntimeError("CAPTCHA detected on Indeed job page")

        # Click Apply button
        apply_selectors = [
            'button[id*="indeedApplyButton"]',
            'button:has-text("Apply now")',
            'a:has-text("Apply now")',
            '#applyButtonLinkContainer a',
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

        # Indeed opens application in a new tab / iframe
        # Handle popup / new page
        pages = self.browser._context.pages if self.browser._context else []
        if len(pages) > 1:
            # Switch to the new page (application)
            apply_page = pages[-1]
            self.browser._page = apply_page
            await asyncio.sleep(1.5)

        if await self.browser.detect_captcha():
            raise RuntimeError("CAPTCHA on Indeed application page")

        # Multi-step form navigation
        for step in range(12):
            await asyncio.sleep(1)

            # Check we haven't been redirected to an external ATS
            current_url = self.browser.page.url
            if "indeed.com" not in current_url and "indeedapply" not in current_url:
                raise RuntimeError(f"Redirected to external ATS: {current_url}")

            # Fill contact fields
            await self._fill_contact_fields(user, pacing)

            # Upload resume
            if await self.browser.is_element_visible('input[type="file"]'):
                await self.browser.upload_file('input[type="file"]', resume_path)
                await asyncio.sleep(1.5)

            # Answer screening questions
            await self._fill_screening_questions(answers, pacing)

            # Try Continue / Next
            next_selectors = [
                'button[data-testid="IndeedApplyButton-continue"]',
                'button[id*="continue-button"]',
                'button:has-text("Continue")',
                'button:has-text("Next")',
            ]
            next_clicked = False
            for sel in next_selectors:
                if await self.browser.is_element_visible(sel):
                    await self.browser.click(sel, human_pacing=pacing)
                    next_clicked = True
                    await asyncio.sleep(1.5)
                    break

            # Check for submit
            submit_selectors = [
                'button[data-testid="IndeedApplyButton-submit"]',
                'button:has-text("Submit your application")',
                'button:has-text("Submit application")',
            ]
            for sel in submit_selectors:
                if await self.browser.is_element_visible(sel):
                    await self.browser.click(sel, human_pacing=pacing)
                    await asyncio.sleep(3)
                    return True

            if not next_clicked:
                break

        return False

    async def _fill_contact_fields(
        self, user: dict[str, Any], pacing: int
    ) -> None:
        field_map: dict[str, str] = {
            'input[name="applicant.name"], input[id*="applicant.name"]': user.get("user_name", ""),
            'input[name="applicant.email"], input[id*="applicant.email"]': user.get("user_email", ""),
            'input[name="applicant.phoneNumber"], input[id*="phoneNumber"]': user.get("user_phone", ""),
        }
        for selector, value in field_map.items():
            if not value:
                continue
            for sel in selector.split(", "):
                if await self.browser.is_element_visible(sel):
                    current = await self.browser.page.locator(sel).first.input_value()
                    if not current:
                        await self.browser.fill_form(sel, value, pacing)
                    break

    async def _fill_screening_questions(
        self, answers: dict[str, str], pacing: int
    ) -> None:
        if not answers:
            return
        try:
            questions = await self.browser.evaluate(
                """
                () => {
                    const labels = document.querySelectorAll('label[for], fieldset legend');
                    return Array.from(labels).map(l => {
                        const forAttr = l.getAttribute('for');
                        const input = forAttr
                            ? document.getElementById(forAttr)
                            : l.closest('fieldset')?.querySelector('input:not([type="hidden"]), textarea');
                        if (!input) return null;
                        const id = input.id || '';
                        return {
                            question: l.textContent.trim(),
                            selector: id ? '#' + id : '',
                            type: input.type || input.tagName.toLowerCase(),
                        };
                    }).filter(Boolean);
                }
                """
            )
            for q in (questions or []):
                if not q:
                    continue
                answer = _best_match_answer(q.get("question", ""), answers)
                sel = q.get("selector", "")
                q_type = q.get("type", "text")
                if answer and sel and q_type not in ("radio", "checkbox"):
                    if await self.browser.is_element_visible(sel):
                        await self.browser.fill_form(sel, answer, pacing)
        except Exception:
            pass


# ------------------------------------------------------------------ #
# Helpers
# ------------------------------------------------------------------ #

def _normalise_indeed_url(url: str) -> str:
    """Keep only the jk= job key parameter for deduplication."""
    parsed = urllib.parse.urlparse(url)
    qs = urllib.parse.parse_qs(parsed.query)
    jk = qs.get("jk", [""])[0]
    if jk:
        return f"https://au.indeed.com/viewjob?jk={jk}"
    # If no jk, use the full path without extra params
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}"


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
