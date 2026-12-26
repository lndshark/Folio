# Folio — Creative Writing AI Studio

**Folio** is a minimalist, self-hostable AI creative writing studio inspired by OpenWebUI and purpose-built for long-form fiction. Manage book series, manuscripts, chapters, reusable character bibles, story outlines, and custom system prompts—with direct support for local LLMs (Ollama, LM Studio, llama.cpp), Gemini, OpenAI, and Grok, plus full publishing export to **EPUB**, **PDF**, and **DOCX**.

---

## Features

- **Cover-View Project Library** — Browse all manuscripts in a 3:4 book cover grid using uploaded/generated cover art or cloth-bound typographic placeholders, with instant filters for *All Projects*, *Series*, and *Standalone*.
- **Series & Continuity Hub** — Group books into ordered series, maintain a **Shared Cast** reusable across projects (and import characters from any book in your library), and track immutable canon in a **Series Continuity Ledger** (*World Rules*, *Timeline Events*, *Resolved Threads*, *Open Mysteries*, *Locations*).
- **Clean Markdown Manuscript Editor** — Write, Split, Preview, and distraction-free Focus modes, chapter reordering, per-chapter illustrations, word counts, and saved alternate scene snapshots with one-click swap/restore.
- **Character Bible & Three-Stage Arcs** — Track voice, motivations, flaws/wounds, relationships, and *Starting State → Midpoint Shift → Resolution* arcs, with per-character AI context toggles and series cast sync.
- **Story Outline & Pacing** — Organize beats across Acts I–III with tension ratings, linked chapters, and cast assignments, plus one-click AI scene drafting from any beat.
- **Custom System Prompts** — Create, edit, and switch editorial personas with a live view of the compiled story and series context sent to your model.
- **Multi-Provider AI Studio** — Streaming **Co-Write** chat, **Alternative Scene Drafter** (raise stakes, shift POV, subtext, accelerate pacing), and **Plot Twist & Pacing Lab** grounded in your active chapter, character arcs, outline, and series continuity:
  - **Local LLMs** (Ollama, LM Studio, llama.cpp, vLLM, or any OpenAI-compatible custom URL)
  - **Gemini** (`@google/genai` server-side Interactions API)
  - **OpenAI** (GPT-4.1, GPT-4o, GPT-4o mini)
  - **Grok (xAI)** (Grok 3, Grok 3 mini, Grok 2)
  - Prompts pass directly to your chosen model without extra app-side content filtering.
- **Publishing Export (EPUB, PDF, DOCX)** — Export finished manuscripts complete with book covers (upload or built-in typographic cover generator), title page, dedication, table of contents, and chapter illustrations.
- **Multi-User Accounts & Encrypted Vault** — First-run admin setup, role-based user management (*Admin* / *Writer*), isolated per-user workspaces, and AES-256-GCM encrypted write-only storage for API keys and secrets.

---

## Quick Start with Docker

### 1. Configure Environment Variables

Copy the example environment file and set your keys:

```bash
cp .env.example .env
```

At minimum, for production Docker deployments, set a strong random `FOLIO_ENCRYPTION_KEY` in `.env` so your encrypted vault survives container rebuilds. If using Gemini, set `GEMINI_API_KEY` in `.env` as well.

### 2. Build and Run

```bash
docker compose up --build -d
```

Folio will be available at **http://localhost:3000**.

- All manuscripts, user accounts, settings, and encrypted secrets are persisted in `./data` (mounted to `/app/data`).
- The container entrypoint automatically ensures `/app/data` is writable by the non-root `node` user before starting the server.

### 3. First-Run Admin Setup

1. Open **http://localhost:3000** in your browser.
2. Create the initial Administrator account (or configure `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env` to bypass first-run setup).
3. Open **Settings** to configure provider API keys, add writer accounts, or edit your Local LLM endpoint.

---

## Connecting Local LLMs (Ollama, LM Studio, llama.cpp)

Open **Settings → Local LLM & Runtime Configuration** as an Administrator:

- **Presets:** Select *Ollama (Localhost)*, *Ollama (Docker Host)*, *LM Studio (Localhost)*, *LM Studio (Docker Host)*, or *llama.cpp Server (Localhost)*.
- **Custom Endpoint URL:** Type any OpenAI-compatible base URL directly into the **API Endpoint URL** field (for example `http://192.168.1.50:11434/v1` or `http://ollama:11434/v1`) and click **Save & Test Local LLM**.
- **Docker to Host Machine:** `docker-compose.yml` maps `host.docker.internal` automatically so Docker containers can reach Ollama (`http://host.docker.internal:11434/v1`) or LM Studio (`http://host.docker.internal:1234/v1`) running on the host. Ensure your local runtime is bound to listen on all interfaces (e.g., `OLLAMA_HOST=0.0.0.0`).
- **Optional Bearer Token:** If your local or self-hosted endpoint requires authentication, save the token under **Local LLM Bearer Token (`LOCAL_LLM_API_KEY`)** in the encrypted vault.

---

## Local Development (Without Docker)

**Prerequisites:** Node.js **22.12+**

```bash
# Install dependencies
npm install --legacy-peer-deps

# Copy environment template
cp .env.example .env

# Start full-stack dev server (Express + Vite middleware on port 3000)
npm run dev
```

### Useful Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server (`tsx server.ts`) on port `3000` |
| `npm run build` | Build production client bundle into `dist/` |
| `npm start` | Run server in production mode (`NODE_ENV=production tsx server.ts`) |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Optional | — | Server-side Gemini API key (configured via `.env` / host environment; never entered or readable in the browser) |
| `OPENAI_API_KEY` | Optional | — | OpenAI API key (can also be set in **Settings → Encrypted Vault**) |
| `XAI_API_KEY` | Optional | — | Grok / xAI API key (can also be set in **Settings → Encrypted Vault**) |
| `LOCAL_LLM_BASE_URL` | Optional | `http://localhost:11434/v1` | Default OpenAI-compatible local LLM base URL (overridable in Settings) |
| `LOCAL_LLM_MODEL` | Optional | `llama3.2` | Default local model ID (overridable in Settings) |
| `LOCAL_LLM_API_KEY` | Optional | — | Optional bearer token for secured local/self-hosted LLM endpoints |
| `FOLIO_ENCRYPTION_KEY` | Recommended | Auto-generated in `DATA_DIR/.vault.key` | Passphrase used to encrypt the persistent secrets vault (`AES-256-GCM`) |
| `ADMIN_USERNAME` | Optional | `admin` | Bootstrap admin username when using env-managed admin login |
| `ADMIN_PASSWORD` | Optional | — | Optional env-managed admin password (bypasses first-run setup when set) |
| `DATA_DIR` | Optional | `./data` | Storage directory for workspaces, users, settings, and encrypted vault |
| `PORT` | Optional | `3000` | HTTP port for the Express server |

---

## Data Persistence & Security

- **Encrypted Write-Only Vault:** API keys and secret variables saved in Settings are encrypted at rest with **AES-256-GCM** (`scrypt`-derived 256-bit key) in `DATA_DIR/secrets.enc.json` and are never returned to the browser once saved.
- **Server-Side AI Proxy:** All requests to Gemini, OpenAI, Grok, and local LLM endpoints are executed strictly from the Express backend.
- **Authentication & Isolation:** Passwords are salted and hashed with `scrypt`, sessions use in-memory Bearer tokens, administrative endpoints require the `admin` role, and each user's manuscripts and series are stored in an isolated workspace file (`DATA_DIR/workspaces/<userId>.json`).

---

## Project Structure

```text
├── Dockerfile                 # Multi-stage Node 22 Bookworm Slim production build
├── docker-compose.yml         # Self-hosted deployment with ./data persistence
├── docker-entrypoint.sh       # Fixes mounted /app/data ownership & drops to node user
├── server.ts                  # Express API server & Vite dev / static prod serving
├── server/
│   ├── ai.ts                  # Multi-provider AI streaming, plot twists & context builder
│   ├── auth.ts                # First-run setup, scrypt auth, sessions & user management
│   ├── export.ts              # EPUB, PDF (PDFKit), and DOCX manuscript generators
│   └── settings.ts            # AES-256-GCM encrypted vault & Local LLM runtime config
└── src/
    ├── App.tsx                # Library ↔ Studio shell & series continuity wiring
    ├── components/            # LibraryView, SeriesHubPanel, MarkdownEditor, CharacterBibleView,
    │                          # OutlineView, PromptLibraryView, ExportStudioView, AICowriterPanel,
    │                          # SettingsView, AuthScreen, Sidebar, BookCoverArt
    ├── data/                  # Starter workspace (sample series, cast & manuscripts)
    ├── types/                 # Shared TypeScript interfaces
    └── utils/                 # Manuscript word counts & typographic cover rendering
```
