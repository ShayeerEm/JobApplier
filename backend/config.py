"""
Cadence configuration management.
Settings are persisted to ~/.cadence/config.json.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from pydantic import Field
from pydantic_settings import BaseSettings


_DEFAULT_DATA_DIR = Path.home() / ".cadence"


class Settings(BaseSettings):
    # ------------------------------------------------------------------ #
    # AI / cost
    # ------------------------------------------------------------------ #
    api_key: str = Field(default="", description="Anthropic API key")
    model: str = Field(default="claude-sonnet-4-6", description="Anthropic model ID")
    monthly_budget: float = Field(default=25.0, description="Monthly AI spend cap in USD")

    # ------------------------------------------------------------------ #
    # Paths
    # ------------------------------------------------------------------ #
    data_dir: Path = Field(default_factory=lambda: _DEFAULT_DATA_DIR)
    db_path: Path = Field(default_factory=lambda: _DEFAULT_DATA_DIR / "cadence.db")
    resumes_dir: Path = Field(default_factory=lambda: _DEFAULT_DATA_DIR / "resumes")
    applications_dir: Path = Field(default_factory=lambda: _DEFAULT_DATA_DIR / "applications")

    # ------------------------------------------------------------------ #
    # Application behaviour
    # ------------------------------------------------------------------ #
    daily_cap: int = Field(default=12, description="Max applications per day")
    human_pacing: int = Field(
        default=78,
        ge=0,
        le=100,
        description="Typing/clicking speed throttle (0=fast, 100=very slow)",
    )
    answer_screening: bool = Field(default=True, description="Auto-answer screening Qs")
    fit_skip_below: int = Field(
        default=55, ge=0, le=100, description="Skip jobs with fit score below this"
    )
    fit_ask_between: int = Field(
        default=75,
        ge=0,
        le=100,
        description="Pause and ask user for fit scores between fit_skip_below and this",
    )

    # ------------------------------------------------------------------ #
    # Browser
    # ------------------------------------------------------------------ #
    browser_visible: bool = Field(default=True, description="Show browser window")
    captcha_behavior: str = Field(
        default="pause",
        description="What to do on CAPTCHA: 'pause', 'skip', or 'wait'",
    )

    # ------------------------------------------------------------------ #
    # User profile
    # ------------------------------------------------------------------ #
    user_name: str = Field(default="", description="Full name")
    user_email: str = Field(default="", description="Email address")
    user_phone: str = Field(default="", description="Phone number")
    user_location: str = Field(default="", description="City / region")
    user_linkedin: str = Field(default="", description="LinkedIn profile URL")
    user_portfolio: str = Field(default="", description="Portfolio / website URL")

    # ------------------------------------------------------------------ #
    # Job search preferences
    # ------------------------------------------------------------------ #
    roles: list[str] = Field(default_factory=list, description="Target job titles / roles")
    seniority: list[str] = Field(
        default_factory=list,
        description="e.g. ['junior', 'mid', 'senior']",
    )
    work_type: list[str] = Field(
        default_factory=list,
        description="e.g. ['full-time', 'part-time', 'contract']",
    )
    arrangement: list[str] = Field(
        default_factory=list,
        description="e.g. ['remote', 'hybrid', 'onsite']",
    )
    locations: list[str] = Field(default_factory=list, description="Preferred cities/regions")
    pay_min: float = Field(default=0.0, description="Minimum annual salary (0 = any)")
    pay_max: float = Field(default=0.0, description="Maximum annual salary (0 = any)")
    industries: list[str] = Field(default_factory=list, description="Target industries (empty = all)")
    exclude_industries: list[str] = Field(default_factory=list, description="Blacklisted industries")
    exclude_keywords: list[str] = Field(
        default_factory=list,
        description="If any keyword appears in a job post, skip it",
    )

    # ------------------------------------------------------------------ #
    # Internal config file location (not persisted itself)
    # ------------------------------------------------------------------ #
    _config_file: Path = _DEFAULT_DATA_DIR / "config.json"

    model_config = {"env_prefix": "CADENCE_", "extra": "ignore"}

    # ------------------------------------------------------------------
    # Class-level helpers
    # ------------------------------------------------------------------

    @classmethod
    def load(cls) -> "Settings":
        """Load settings from the JSON file on disk (if it exists)."""
        config_file = _DEFAULT_DATA_DIR / "config.json"
        if config_file.exists():
            try:
                raw: dict[str, Any] = json.loads(config_file.read_text(encoding="utf-8"))
                # Convert path strings back to Path objects
                for key in ("data_dir", "db_path", "resumes_dir", "applications_dir"):
                    if key in raw:
                        raw[key] = Path(raw[key])
                return cls(**raw)
            except Exception:
                pass
        return cls()

    def save(self) -> None:
        """Persist settings to ~/.cadence/config.json."""
        self._config_file.parent.mkdir(parents=True, exist_ok=True)
        data = self.model_dump()
        # JSON-serialise Path objects
        for key, val in data.items():
            if isinstance(val, Path):
                data[key] = str(val)
        self._config_file.write_text(
            json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8"
        )

    def ensure_dirs(self) -> None:
        """Create all required data directories."""
        for d in (self.data_dir, self.resumes_dir, self.applications_dir):
            d.mkdir(parents=True, exist_ok=True)

    def as_prefs_dict(self) -> dict[str, Any]:
        """Return the job-search preference subset of settings."""
        return {
            "roles": self.roles,
            "seniority": self.seniority,
            "work_type": self.work_type,
            "arrangement": self.arrangement,
            "locations": self.locations,
            "pay_min": self.pay_min,
            "pay_max": self.pay_max,
            "industries": self.industries,
            "exclude_industries": self.exclude_industries,
            "exclude_keywords": self.exclude_keywords,
        }


# Module-level singleton (loaded lazily)
_settings: Settings | None = None


def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = Settings.load()
    return _settings


def reset_settings() -> None:
    """Force reload on next access (useful after PUT /api/settings)."""
    global _settings
    _settings = None
