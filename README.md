# Secretary Schedule Frontend

Web client for the **Secretary Schedule Assistant** — a multi-user scheduling workspace built with **Vue 3**, **TypeScript**, **Vite**, and **Bootstrap 5**, paired with the [Secretary Schedule Backend](https://github.com/Minhhai3105/secretary-schedule-backend).

## Features

- **Weekly Schedule Calendar:** Browse, create, inspect, edit, and delete schedules with optimistic concurrency (`version`) handling.
- **Schedule History:** Review past and archived schedule entries separately from the active weekly grid.
- **AI Schedule Assistant (Streaming SSE):** Natural-language chat powered by Vercel AI SDK (`ai`, `@ai-sdk/openai-compatible`) consuming the backend's OpenAI-compatible `/v1/chat/completions` endpoint with structured JSON Schema output, runtime Zod validation, and explicit confirmation/cancellation before mutating schedules.
- **Email Reminders & Delivery Audit:** Configure reminder lead times and inspect email delivery attempts and status history.
- **Authentication & Session Lifecycle:** Registration, login, access JWT refresh via HTTP-only cookies, and email-based password reset flows.
- **Bilingual UI (EN / VI):** Switch seamlessly between English and Vietnamese via `vue-i18n`.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Vue 3.5 (`<script setup>`), TypeScript 6, Vite 8 |
| Styling | Bootstrap 5.3 + modular CSS (`src/styles/`) |
| AI Streaming | Vercel AI SDK (`ai`, `@ai-sdk/openai-compatible`), Zod 4 |
| Localization | `vue-i18n` (`src/i18n/en.json`, `src/i18n/vi.json`) |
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
├── docs/
│   └── chat-sdk.md                     # AI SDK integration map and verification notes
├── scripts/
│   └── verify-sse.mjs                  # Streaming SSE verification helper
├── src/
│   ├── components/                     # Chat, schedule CRUD, history, reminders, email audit
│   ├── contracts/
│   │   └── chat-response-format.json   # Snapshot of backend COMPLETION_RESPONSE_FORMAT schema
│   ├── i18n/                           # English & Vietnamese translation catalogs
│   ├── services/                       # Auth, schedules, reminders, email audit, chat SDK client
│   ├── styles/                         # Modular component and page stylesheets
│   ├── utils/                          # Date, week grid, password, and related-person helpers
│   └── views/                          # Login, Register, Forgot/Reset Password, Weekly Workspace
└── tests/                              # Unit and contract tests for chat streaming & helpers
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
