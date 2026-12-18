# LazyAccountant

A small, **local-only** personal web app to track spending across your bank accounts and help you
make better money decisions. It goes beyond listing purchases — it surfaces the *cost* and *future
weight* of spending: actual interest paid, remaining balance on installment purchases, and your
debt / credit-utilization trajectory over time (statement snapshots).

Everything runs on your machine. Statement PDFs are parsed locally as plain text (**no AI, no
OCR**) and the **files themselves are never saved** — only the parsed data is stored in a local
SQLite database.

## Features

- **Accounts** — create accounts (name, last 4 digits, purpose, debit/credit, provider) and view
  them. The provider and kind are fixed when the account is created.
- **Statement upload** — pick an account and upload a PDF; the provider and kind come from the
  account. Preview the parsed transactions + summary, then import. Imports are de-duplicated
  against prior transactions.
- **Claude Code integration** — a local [MCP](https://modelcontextprotocol.io/) server exposes the
  money-decision views (dashboard, overview, trends, financed purchases, accounts) as tools, so you
  can ask Claude Code about your spending directly. See [MCP server](#mcp-server-claude-code).

### Supported providers

Colombian-peso PDF statements (numbers use `.` as thousands separator and `,` as decimal):

| Provider         | Debit | Credit |
| ---------------- | :---: | :----: |
| Bancolombia      |   ✅   |   ✅    |
| NuBank           |       |   ✅    |
| RappiCard        |       |   ✅    |

The provider and kind (debit/credit) are always chosen by you when you create the account, never
inferred; uploads then use the account's provider and kind.

## Stack

- **Backend:** FastAPI + SQLModel + SQLite, managed with [uv](https://docs.astral.sh/uv/)
  (Python 3.14).
- **Frontend:** React + Vite + Tailwind (in `web/`).
- Flat layout, no deployment/CORS ceremony — it only ever runs locally.

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/) (manages Python and dependencies)
- [Node.js](https://nodejs.org/) 18+ and npm (for the frontend)

## Setup

```sh
# Backend dependencies (creates the virtualenv automatically)
uv sync

# Frontend dependencies
cd web && npm install && cd ..
```

## Running everything

The quickest way is the dev script, which starts both the backend and the frontend (and installs
any missing dependencies first). Ctrl-C stops both:

```sh
./dev.sh
```

Then open **http://localhost:5173**.

### Running the processes manually

Alternatively, run the two processes yourself in **two terminals**. The Vite dev server proxies
`/api` to the backend, so there's no CORS setup.

**Terminal 1 — backend (http://127.0.0.1:8000):**

```sh
uv run uvicorn lazyaccountant.main:app --reload
```

**Terminal 2 — frontend (http://localhost:5173):**

```sh
cd web
npm run dev
```

Then open **http://localhost:5173**:

1. On the **Accounts** tab, create an account (name, last 4 digits, purpose, debit/credit,
   provider).
2. Switch to **Upload statement**, choose the account, select a PDF, click **Preview**, review the
   parsed transactions, then click **Import** to save them.

Interactive API docs are available at **http://127.0.0.1:8000/docs** while the backend is running.

## MCP server (Claude Code)

A local [MCP](https://modelcontextprotocol.io/) server exposes the read-only money-decision views
as tools for [Claude Code](https://claude.com/claude-code): `list_accounts`, `get_dashboard`,
`get_overview`, `get_trends`, and `get_purchases`. It reads the SQLite database directly through the
same aggregations the API uses, so **the backend does not need to be running**. Statement upload and
import stay in the web UI.

Register it once (uses the `lazyaccountant-mcp` entry point installed by `uv sync`):

```sh
claude mcp add lazyaccountant -- uv run --directory "$(pwd)" lazyaccountant-mcp
```

Then, in a Claude Code session, ask about your spending (e.g. "what's my credit utilization?" or
"which financed purchases have the most months left?") and Claude will call the tools.

## Development

```sh
# Backend: lint + format check + strict types
uv run ruff check . && uv run ruff format --check . && uv run mypy src

# Backend: tests
uv run pytest

# Install git hooks (runs the checks before commits)
uv run pre-commit install

# Frontend: build, lint, format
cd web
npm run build     # tsc -b && vite build
npm run lint
npm run format
```

### Tests and sample statements

The parser golden tests run against real PDF statements in `samples/`. Those contain real
financial data, so `samples/` is **gitignored** — the tests require the PDFs to be present locally
and won't pass in a fresh checkout without them.
