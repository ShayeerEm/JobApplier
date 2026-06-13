"""
Playwright browser driver for Cadence.

Provides a singleton BrowserManager that wraps a Chromium browser instance
and exposes high-level helpers for navigation, form filling, file upload,
CAPTCHA detection, and screenshot capture.
"""
from __future__ import annotations

import asyncio
import base64
import random
import re
from typing import Optional

from bs4 import BeautifulSoup
from playwright.async_api import (
    Browser,
    BrowserContext,
    Page,
    Playwright,
    async_playwright,
)


class BrowserManager:
    """
    Singleton-style Playwright Chromium wrapper.

    Usage:
        manager = BrowserManager()
        await manager.start(headless=False)
        await manager.navigate("https://seek.com.au")
        text = await manager.get_page_text()
        await manager.stop()
    """

    def __init__(self) -> None:
        self._playwright: Optional[Playwright] = None
        self._browser: Optional[Browser] = None
        self._context: Optional[BrowserContext] = None
        self._page: Optional[Page] = None
        self._running: bool = False

    # ------------------------------------------------------------------ #
    # Lifecycle
    # ------------------------------------------------------------------ #

    async def start(
        self,
        user_data_dir: Optional[str] = None,
        headless: bool = False,
    ) -> None:
        """
        Launch a Chromium browser instance.

        Args:
            user_data_dir: Optional path to a persistent profile directory.
                           When provided a persistent context is created so
                           cookies/sessions survive across restarts.
            headless:      Run without a visible window when True.
        """
        if self._running:
            return

        self._playwright = await async_playwright().start()

        launch_opts = {
            "headless": headless,
            "args": [
                "--disable-blink-features=AutomationControlled",
                "--disable-infobars",
                "--no-sandbox",
                "--disable-dev-shm-usage",
            ],
        }

        if user_data_dir:
            # Persistent context keeps cookies / sessions
            self._context = await self._playwright.chromium.launch_persistent_context(
                user_data_dir,
                **launch_opts,
                viewport={"width": 1280, "height": 900},
                user_agent=(
                    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
                ),
            )
            self._page = self._context.pages[0] if self._context.pages else await self._context.new_page()
        else:
            self._browser = await self._playwright.chromium.launch(**launch_opts)
            self._context = await self._browser.new_context(
                viewport={"width": 1280, "height": 900},
                user_agent=(
                    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
                ),
            )
            self._page = await self._context.new_page()

        # Stealth: override navigator.webdriver
        await self._page.add_init_script(
            "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
        )

        self._running = True

    async def stop(self) -> None:
        """Close the browser and clean up resources."""
        self._running = False
        try:
            if self._page and not self._page.is_closed():
                await self._page.close()
        except Exception:
            pass
        try:
            if self._context:
                await self._context.close()
        except Exception:
            pass
        try:
            if self._browser:
                await self._browser.close()
        except Exception:
            pass
        try:
            if self._playwright:
                await self._playwright.stop()
        except Exception:
            pass
        self._page = None
        self._context = None
        self._browser = None
        self._playwright = None

    # ------------------------------------------------------------------ #
    # Navigation
    # ------------------------------------------------------------------ #

    @property
    def page(self) -> Page:
        if self._page is None or self._page.is_closed():
            raise RuntimeError("Browser is not started or page was closed. Call start() first.")
        return self._page

    async def navigate(self, url: str, wait_until: str = "domcontentloaded") -> None:
        """Navigate to a URL and wait for the page to settle."""
        await self.page.goto(url, wait_until=wait_until, timeout=30_000)

    async def get_page_text(self) -> str:
        """
        Return cleaned visible text from the current page.

        Removes <script>, <style>, <svg>, <noscript> elements, then
        uses BeautifulSoup to extract readable text.
        """
        html = await self.page.content()
        soup = BeautifulSoup(html, "html.parser")

        # Strip noise elements
        for tag in soup(["script", "style", "svg", "noscript", "meta", "link", "head"]):
            tag.decompose()

        text = soup.get_text(separator="\n")
        # Collapse runs of blank lines
        lines = [line.strip() for line in text.splitlines()]
        cleaned = "\n".join(line for line in lines if line)
        # Collapse 3+ consecutive newlines to 2
        cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
        return cleaned

    async def get_screenshot(self) -> bytes:
        """Capture a PNG screenshot of the current viewport."""
        return await self.page.screenshot(type="png", full_page=False)

    # ------------------------------------------------------------------ #
    # Interaction helpers
    # ------------------------------------------------------------------ #

    async def fill_form(
        self,
        selector: str,
        value: str,
        human_pacing: int = 78,
    ) -> None:
        """
        Type text into a form field with optional human-like delays.

        Args:
            selector:     CSS / XPath selector for the input element.
            value:        Text to type.
            human_pacing: 0–100 throttle percentage.  Higher = slower typing.
                          At 0 the field is filled instantly via fill().
        """
        await self.wait_for_selector(selector)
        element = self.page.locator(selector).first

        if human_pacing == 0:
            await element.fill(value)
            return

        # Map human_pacing (0-100) to per-keystroke delay (0-300ms)
        delay_ms = int((human_pacing / 100) * 300)
        # Add random jitter ±30 %
        jitter_range = max(1, int(delay_ms * 0.3))

        await element.click()
        await element.fill("")  # Clear first

        for char in value:
            await element.type(char, delay=max(10, delay_ms + random.randint(-jitter_range, jitter_range)))

        # Random post-field pause (80-400ms at full pacing)
        pause = int((human_pacing / 100) * 400)
        if pause > 0:
            await asyncio.sleep(pause / 1000)

    async def upload_file(self, selector: str, file_path: str) -> None:
        """
        Upload a file via a file input element.

        Args:
            selector:  CSS selector for the <input type="file"> element.
            file_path: Absolute path to the file to upload.
        """
        await self.wait_for_selector(selector)
        await self.page.locator(selector).set_input_files(file_path)

    async def click(
        self,
        selector: str,
        human_pacing: int = 78,
    ) -> None:
        """
        Click an element with an optional pre-click pause.

        Args:
            selector:     Element selector.
            human_pacing: Throttle pct (0=instant).
        """
        await self.wait_for_selector(selector)
        if human_pacing > 0:
            delay_s = (human_pacing / 100) * 0.8 + random.uniform(0, 0.2)
            await asyncio.sleep(delay_s)
        await self.page.locator(selector).first.click()

    async def wait_for_selector(
        self,
        selector: str,
        timeout: int = 30_000,
        state: str = "visible",
    ) -> None:
        """
        Wait until an element matches the selector.

        Args:
            selector: CSS / text selector.
            timeout:  Max wait in milliseconds.
            state:    Playwright wait state: 'visible', 'attached', 'hidden', 'detached'.
        """
        await self.page.wait_for_selector(selector, timeout=timeout, state=state)

    async def is_element_visible(self, selector: str) -> bool:
        """Return True if the element exists and is visible."""
        try:
            locator = self.page.locator(selector).first
            return await locator.is_visible()
        except Exception:
            return False

    # ------------------------------------------------------------------ #
    # CAPTCHA detection
    # ------------------------------------------------------------------ #

    _CAPTCHA_SIGNALS = [
        "recaptcha",
        "hcaptcha",
        "cf-challenge",            # Cloudflare Turnstile
        "challenge-form",
        "captcha",
        "I am not a robot",
        "verify you are human",
        "security check",
        "just a moment",           # Cloudflare interstitial title
        "datadome",
        "px-captcha",              # PerimeterX
    ]

    async def detect_captcha(self) -> bool:
        """
        Heuristically detect whether the current page shows a CAPTCHA.

        Returns True when any known CAPTCHA signal is found in the page HTML.
        """
        try:
            html = await self.page.content()
            html_lower = html.lower()
            return any(signal.lower() in html_lower for signal in self._CAPTCHA_SIGNALS)
        except Exception:
            return False

    # ------------------------------------------------------------------ #
    # Utility
    # ------------------------------------------------------------------ #

    async def select_option(self, selector: str, value: str) -> None:
        """Select a <select> option by value or label."""
        await self.wait_for_selector(selector)
        await self.page.locator(selector).select_option(value)

    async def get_attribute(self, selector: str, attribute: str) -> Optional[str]:
        """Return an element attribute, or None if not found."""
        try:
            await self.wait_for_selector(selector, timeout=5_000)
            return await self.page.locator(selector).first.get_attribute(attribute)
        except Exception:
            return None

    async def evaluate(self, expression: str) -> object:
        """Execute JavaScript in the page context and return the result."""
        return await self.page.evaluate(expression)

    async def scroll_to_bottom(self) -> None:
        """Scroll the page to the bottom (useful to trigger lazy-loaded content)."""
        await self.page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        await asyncio.sleep(0.5)

    @property
    def is_running(self) -> bool:
        """True when the browser is active."""
        return self._running and self._page is not None and not self._page.is_closed()
