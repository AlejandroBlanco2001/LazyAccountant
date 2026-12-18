# LazyAccountant

## Purpose
A small, **local-only** personal web app to track spending across the user's bank accounts and
help **make better money decisions**. It goes beyond listing purchases — it surfaces the *cost*
and *future weight* of spending:
- actual interest paid (real cost of financing),
- remaining balance on installment purchases (future committed debt),
- debt and credit-utilization trajectory over time (statement snapshots).

## Scope / UI
Four sections:
1. Dashboard per account (a card per account)
2. Account creation (name, last 4 digits, purpose)
3. Category labeling
4. Statement upload — **built first** (it's the data foundation for the rest)

## Hard constraints
- Statement parsing is **local, plain-text only — no AI, no OCR**.
- Statement **files are never saved**; only parsed data is persisted to the DB.
- The account's provider and kind (debit/credit) are **chosen by the user at account creation
  time**, never inferred. Uploads then derive provider and kind from the chosen account.

## Providers
Colombian-peso PDF statements (numbers use `.` as thousands separator and `,` as decimal):
- **Bancolombia** — debit and credit
- **NuBank** — credit
- **RappiCard** — credit (issued by Davivienda)

Sample statements live in `samples/` and are used by the parser golden tests. They contain real
financial data, so `samples/` is gitignored — the tests therefore require the PDFs to be present
locally and won't pass in a fresh checkout without them.

## Data extracted
Per transaction: `amount`, `installments` (1 for debit; up to 36 for credit), `merchant`,
`interest_rate`, `amount_to_pay`, `interest_charged`, `remaining_balance`, `date`. Plus one
statement summary snapshot per upload (total debt, credit used/available, min/total payment,
amount paid, interest total, period, due date).

## Stack
- Backend: **FastAPI + SQLModel + SQLite**, managed with **uv** (Python 3.14).
- Frontend: **React + Vite + Tailwind** (in `web/`).
- Flat layout — this runs only on the user's machine, so no deployment/CORS ceremony.

## Dev commands
- Install: `uv sync`
- Run API (dev): `uv run uvicorn lazyaccountant.main:app --reload`
- Tests: `uv run pytest`
- Lint + format + types: `uv run ruff check . && uv run ruff format --check . && uv run mypy src`
- Install git hooks: `uv run pre-commit install`
- Frontend dev (once `web/` exists): `npm run dev` in `web/`

## Quality bar
ruff + mypy (strict) must pass. Each provider parser is covered by a golden test against the
committed sample PDFs in `samples/`.

**Comments are liabilities — keep only the ones that earn their place.** A comment should explain
something genuinely non-obvious (a tricky algorithm, a surprising workaround, a reconciliation that
isn't self-evident). It should not:
- restate what the code already says, or justify code that should instead be fixed;
- enforce a rule — encode rules in lint, formatters, types, tests, or CI so they actually hold.

Prefer a docstring (Python) or `/** */` doc comment (TypeScript) over an inline comment, and put
cross-cutting or format nuance in `docs/` (per-provider statement quirks live in
`docs/statement-formats.md`). This is a judgement call enforced by review, not a lint gate.
