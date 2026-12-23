# Secretary Schedule Frontend

Web client for the **Secretary Schedule Assistant** — a multi-user scheduling workspace built with **Vue 3**, **TypeScript**, **Vite**, and **Bootstrap 5**, paired with the [Secretary Schedule Backend](https://github.com/Minhhai3105/secretary-schedule-backend).

## Features

- **Weekly Schedule Calendar, Conflict Detection & `.ics` Export:** Browse, create, inspect, edit, and cancel schedules with optimistic concurrency (`version`) handling, real-time overlapping schedule warnings before saving, and one-click RFC 5545 `.ics` export (single schedule or whole week) for Google Calendar / Apple Calendar.
- **Schedule History:** Review past and cancelled schedule entries separately from the active weekly grid.
- **AI Schedule Assistant (Streaming SSE):** Natural-language floating chat bubble powered by Vercel AI SDK (`ai`, `@ai-sdk/openai-compatible`) consuming the backend's OpenAI-compatible `/v1/chat/completions` endpoint (backed by the official Google Gemini API) with structured JSON Schema output, runtime Zod validation, conflict checks, and explicit confirmation/cancellation before mutating schedules.
- **Email Reminders & Delivery Audit:** Configure reminder lead times and inspect email delivery attempts and status history.
- **Authentication, Profile & Session Lifecycle:** Registration, login, access JWT refresh via HTTP-only cookies, in-app display name editing, authenticated password change (revoking other device sessions), and email-based password reset flows.
- **Light / Dark Theme & Bilingual UI (EN / VI):** Persistent Light/Dark theme switcher plus English and Vietnamese localization via `vue-i18n`.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Vue 3.5 (`<script setup>`), TypeScript 6, Vite 8 |
| Styling | Bootstrap 5.3 + modular CSS (`src/styles/`) |
| AI Streaming | Vercel AI SDK (`ai`, `@ai-sdk/openai-compatible`), Zod 4 |
| Localization | `vue-i18n` (`src/i18n/en.json`, `src/i18n/vi.json`) |
| Container & CI | Non-root Nginx (`Dockerfile`, `docker/nginx.conf`), GitHub Actions |
| Testing | Node built-in test runner (`node --test --experimental-strip-types`) |

## Architecture Overview

```mermaid
flowchart LR
  UI["Vue 3 Views & Components"] --> Services["API Services (src/services/)"]
  UI --> ChatSDK["Lazy-loaded Vercel AI SDK + Zod"]
  Services -->|"Bearer JWT + Refresh Cookie"| BE["FastAPI Backend (:8000)"]
  ChatSDK -->|"POST /v1/chat/completions (SSE)"| BE
```

## Project Structure

```text
secretary-schedule-frontend/
├── .github/workflows/ci.yml            # CI: npm test, build, compose & Docker image checks
├── docker/nginx.conf                   # Non-root Nginx SPA routing & /healthz endpoint
├── docs/
│   └── chat-sdk.md                     # AI SDK integration map and verification notes
├── scripts/
│   └── verify-sse.mjs                  # Streaming SSE verification helper
├── src/
│   ├── components/                     # Chat, schedule CRUD, history, reminders, email audit, theme
│   ├── contracts/
│   │   └── chat-response-format.json   # Snapshot of backend COMPLETION_RESPONSE_FORMAT schema
│   ├── i18n/                           # English & Vietnamese translation catalogs
│   ├── services/                       # Auth, schedules, reminders, email audit, chat SDK client
│   ├── styles/                         # Modular component and page stylesheets
│   ├── utils/                          # Date, week grid, password, theme, and related-person helpers
│   └── views/                          # Login, Register, Forgot/Reset Password, Weekly Workspace
├── tests/                              # Unit, conflict-warning, and chat contract tests
├── Dockerfile
├── compose.yaml
└── vercel.json                         # SPA rewrite rules for Vercel deployment
```

## Quick Start

### Prerequisites

- Node.js 22+ (with native `--experimental-strip-types` support)
- Running instance of [secretary-schedule-backend](https://github.com/Minhhai3105/secretary-schedule-backend)

### 1. Install dependencies & configure environment

```sh
npm ci
cp .env.example .env
```

Edit `.env` so `VITE_API_BASE_URL` points to your backend origin (default `http://localhost:8000`):

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

> **Security note:** `VITE_*` variables are bundled into browser code. Never place AI provider keys or secrets in frontend environment variables.

### 2. Run locally

```sh
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. Build & test

```sh
npm run build   # Type-check with vue-tsc and build production bundle
npm test        # Run unit & chat contract tests
npm run preview # Preview production build locally
```

## Docker & CI

Build and run the production bundle inside a non-root Nginx container (`127.0.0.1:5173` → container port `8080`, SPA fallback enabled, `/healthz` healthcheck):

```sh
docker compose config --quiet
VITE_API_BASE_URL=http://localhost:8000 docker compose up --build -d --wait
curl --fail http://127.0.0.1:5173/healthz
```

`VITE_API_BASE_URL` is baked into the static bundle at image build time; rebuild (`--build`) when changing the backend origin. To run the complete stack (PostgreSQL 18, FastAPI, reminder worker, and this frontend together), use `compose.fullstack.yaml` in the companion `secretary-schedule-backend` repository.

GitHub Actions (`.github/workflows/ci.yml`) runs `npm ci`, `npm test`, `npm run build`, Compose validation, and the Docker image build on every push and pull request targeting `main`.

## Cloud Deployment (Vercel)

1. Import this repository in **Vercel** (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
2. Add environment variable:
   - `VITE_API_BASE_URL` = your live Render backend URL (e.g. `https://secretary-schedule-api.onrender.com`, without trailing slash).
3. `vercel.json` handles SPA rewrites so routes like `/reset-password` resolve cleanly to `index.html`.
4. Ensure the backend sets `CORS_ORIGINS` to your Vercel URL and `AUTH_COOKIE_SAMESITE=none` + `AUTH_COOKIE_SECURE=1` for cross-site refresh cookies over HTTPS.

## Schedule Assistant Chat Contract

The chat panel communicates with the backend's authenticated `POST /v1/chat/completions` endpoint:

- **Request shape:** Fixed application model `secretary-schedule`, one `user` message, `stream: true`, and the strict `json_schema` response format defined in `src/contracts/chat-response-format.json`.
- **Schema snapshot:** `chat-response-format.json` is a generated snapshot of `COMPLETION_RESPONSE_FORMAT` from backend `app/schemas/chat_completion.py`. Regenerate it and run contract tests in both repositories whenever the backend schema changes.
- **Streaming & safety guarantees:**
  - The AI SDK is loaded lazily on first message send, with default SDK retries disabled.
  - Partial text streams into the UI while proposal action buttons stay hidden until a valid stop chunk, `[DONE]` marker, and Zod-validated complete object arrive.
  - A lightweight fetch guard enforces the 1 MB stream limit and requires `[DONE]`.
  - Interrupted streams keep provisional answer text without proposal controls (reload history before resending). Requests abort after 180 seconds or on unmount; minimizing the panel allows completion in the background.
- See [docs/chat-sdk.md](docs/chat-sdk.md) for the detailed implementation map and verification checklist.

## Related Repository

- Backend API & Reminder Worker: [Minhhai3105/secretary-schedule-backend](https://github.com/Minhhai3105/secretary-schedule-backend)
