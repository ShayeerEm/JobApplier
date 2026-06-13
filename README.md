# Cadence — Job Application Autopilot

A desktop AI agent that applies for jobs on your behalf — thoughtfully, at scale, with your own API key.

## What it does

- **Automatic mode** — Cadence searches Seek, LinkedIn, and Indeed for roles matching your preferences, evaluates each one with AI (fit score 0–100), tailors your résumé, writes a custom cover letter, and submits the application — all while you sleep.
- **Manual mode** — Paste a job URL and Cadence handles the rest.
- **Smart gating** — If a role scores below your threshold, Cadence pauses and shows you exactly why, with three choices: skip, apply anyway, or adjust preferences.
- **Your data, your key** — Everything stays on your machine. You bring your own Anthropic API key; you pay only for what you use (~$0.03/application with caching on).

## Tech stack

| Layer | Tech |
|---|---|
| Desktop | Electron |
| Frontend | React + Vite |
| Backend | Python FastAPI + uvicorn |
| Browser automation | Playwright |
| AI | Anthropic SDK (Claude Sonnet 4.6) |
| Storage | SQLite (via SQLAlchemy) |
| Documents | ReportLab (PDF generation), PyPDF2 (parsing) |

## Getting started

### Prerequisites

- Node.js 18+
- Python 3.10+
- pip3

### Install & run

```bash
# 1. Clone
git clone https://github.com/shayeerem/jobapplier cadence
cd cadence

# 2. Install Node deps
npm install

# 3. Install Python deps
cd backend && pip3 install -r requirements.txt && cd ..

# 4. Install Playwright browsers
python3 -m playwright install chromium

# 5. Launch
npm run dev
```

On first launch, the onboarding wizard walks you through:
1. Your name + email
2. Uploading your base résumé
3. Setting job preferences (roles, pay range, work type, etc.)
4. Entering your Anthropic API key

### Running the backend standalone (for development)

```bash
cd backend
uvicorn main:app --host 127.0.0.1 --port 8765 --reload
```

### Running the frontend standalone

```bash
npm run dev:renderer
# Open http://localhost:5173
```

## Architecture

```
cadence/
├── electron/           # Electron main + preload
│   ├── main.js
│   └── preload.js
├── src/                # React frontend
│   ├── App.jsx
│   ├── components/     # Shared UI (shell, forms, modals, etc.)
│   ├── screens/        # Page-level components
│   ├── store/          # Zustand global state
│   └── api/            # Axios client + WebSocket manager
├── backend/            # Python FastAPI server
│   ├── main.py         # App entry, WebSocket hub
│   ├── agent/          # AI agent (evaluate → tailor → apply)
│   ├── browser/        # Playwright driver + per-board scrapers
│   ├── routers/        # REST endpoints
│   ├── services/       # AI, resume parsing, PDF generation
│   └── models/         # SQLAlchemy database models
└── index.html          # Vite entry point
```

## How the agent works

```
[Fetch job listings] → [Parse ad text] → [AI: evaluate fit]
                                                  │
                          ┌───────────────────────┴────────────────────────┐
                     fit ≥ 75%                                         fit < 75%
                          │                                                │
              [AI: tailor résumé copy]                        [Pause → show user why]
              [AI: write cover letter]                        [Skip / Apply anyway / Adjust prefs]
              [AI: answer screening Qs]
              [Playwright: submit form]
```

## Settings

All settings live in `~/.cadence/config.json` and are editable in the Settings screen:

- **Fit thresholds** — auto-apply / ask me / skip bands
- **Pace** — applications per day (or continuous mode)
- **Human pacing** — typing delay randomisation (higher = more natural)
- **CAPTCHA handling** — pause, skip, or wait
- **AI model & temperature** — choose your Anthropic model
- **Budget cap** — monthly spend limit with 80% alert
- **Browser** — headless or headed (visible) mode

## Privacy

- No data leaves your machine except Anthropic API calls (your key, your billing)
- Tailored résumés saved to `~/.cadence/applications/<job-id>/`
- SQLite database at `~/.cadence/cadence.db`
- Export all data from the Privacy settings section

## Roadmap

- [ ] Mobile companion app (push notifications when you get a response)
- [ ] Email digest (morning summary of what Cadence did overnight)
- [ ] Follow-up reminders (nudge you 1 week after applying)
- [ ] ATS keyword optimisation scoring
- [ ] Multi-profile support
