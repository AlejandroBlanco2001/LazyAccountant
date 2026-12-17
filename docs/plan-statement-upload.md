# LazyAccountant — Section 4: Statement Upload & Parsing

## Context
You want a small personal web app to track spending across your bank accounts. A statement
(PDF) is uploaded, parsed **locally with plain text parsing (no AI/OCR)**, and the extracted
transactions are stored in a DB. The file itself is **not** saved — only parsed data.

We're building **Section 4 first** (upload + parse + persist), because it's the foundation the
dashboard, account creation, and category labeling all depend on. Three fixed providers:
- **Bancolombia** — debit and credit
- **NuBank** — credit
- **RappiCard** — credit

Fields to extract per transaction:
- `amount`
- `installments` (fixed `1` for debit; up to `36` for credit)
- `merchant` ("to who")
- `interest_rate` (credit only; `0` for debit)
- `amount_to_pay` (credit only; `0` for debit)
- `interest_charged` — actual pesos of interest paid on the row this period (credit only; `0`
  for debit). The real cost of financing.
- `remaining_balance` — capital still pending on installment purchases, i.e. future committed
  debt (credit only; `0` for debit).
- `date` — transaction date (essential for trends).

Plus a **statement summary snapshot** stored once per upload (see `StatementSummary` below), so
debt and credit-utilization trajectory can be tracked month over month.

The account a statement belongs to is chosen by the user at upload time (not inferred).

Decisions (confirmed): **FastAPI + SQLModel**, **SQLite**, **React + Vite + Tailwind**. This
plan covers the backend + parsing engine (section 4). Frontend upload screen is included as a
thin slice; the other 3 UI sections come in later phases.

Sample PDFs read from `samples/`: `credit_bancolombia.pdf`, `debit_movements_bancolombia.pdf`,
`nu_credit.pdf`, `rappi_credit.pdf`. **All four extract cleanly as positioned text via pdfplumber**
— no OCR/AI needed. Formats are documented below so parsers are concrete, not stubs.

### One semantic note I'm assuming (tell me if wrong)
`amount_to_pay` is interpreted as the **per-transaction amount due this month** (the monthly
installment / "cuota"), since it's listed alongside the other per-transaction fields. Each
statement also has a statement-level "Pago Total / Pago mínimo" which I'll also capture on the
import summary, but the per-row `amount_to_pay` is the monthly cuota.

## Phase 0 — project foundation (do first, before feature code)

### `CLAUDE.md` (repo root, purpose-level — not tied to section 4)
Written from this conversation's intent so future sessions have durable context:
- **Purpose**: a small, **local-only** personal web app to track spending across the user's bank
  accounts and **make better money decisions** — surfacing cost of financing (interest actually
  paid), future committed debt (installment remaining balances), and debt/utilization trajectory
  over time, not just a list of purchases.
- **Scope / UI**: four sections — (1) dashboard per account, (2) account creation, (3) category
  labeling, (4) statement upload. Building section 4 first.
- **Hard constraints**: parsing is **local plain-text only — no AI, no OCR**. Statement files are
  **never saved**; only parsed data is persisted. Account/kind is chosen by the user at upload.
- **Providers**: Bancolombia (debit+credit), NuBank (credit), RappiCard (credit). Statements are
  Colombian-peso PDFs (`.`=thousands, `,`=decimal).
- **Stack**: FastAPI + SQLModel + SQLite; React + Vite + Tailwind; uv for Python. Flat layout
  (local-only, no deployment ceremony).
- **Dev commands**: how to run the app, tests, and linters (fill in once Phase 0 lands).
- **Quality bar**: ruff + mypy must pass; parsers covered by golden tests against `samples/`.

### Python quality tooling (configured in `pyproject.toml`)
- **ruff** — linter *and* formatter (replaces black/isort/flake8). Enable a sensible rule set
  (`E,F,I,UP,B,SIM`), line length 100, target py314.
- **mypy** — static typing, reasonably strict (`strict = true`, or at least
  `disallow_untyped_defs`), scoped to `src/`.
- **pytest** — test config + `samples/` fixtures.
- Dev deps added via `uv add --dev ruff mypy pytest pre-commit`.
- Commands: `uv run ruff check . && uv run ruff format --check . && uv run mypy src && uv run pytest`.
- **pre-commit hook** via the `pre-commit` framework: `.pre-commit-config.yaml` running ruff
  (lint + format) and mypy on commit; installed with `uv run pre-commit install`. Runs the same
  checks automatically before each commit.

### Frontend quality tooling (when `web/` is scaffolded)
- **eslint** + **prettier** via the Vite React template defaults (TypeScript). Deferred until the
  upload page step so we don't configure a toolchain before the app exists.

### Collapse the plan into the repo
After Phase 0, move this plan into the repo as `docs/plan-statement-upload.md` (the working
feature spec), keeping CLAUDE.md as the durable high-level doc.

## Tech / dependencies (add to `pyproject.toml`)
- `fastapi`, `uvicorn[standard]` — API + dev server
- `sqlmodel` — ORM + Pydantic models over SQLite
- `pdfplumber` — PDF text & table extraction (pure-python, good at positioned text; no OCR)
- `python-multipart` — file upload support in FastAPI
- dev: `pytest` for parser tests

## Backend layout (local-only, flattened)
Since this runs only on your machine, no need for config/CORS ceremony or a deep package tree.
```
src/lazyaccountant/
  __init__.py            # main() -> runs uvicorn on 127.0.0.1 (one command to start)
  db.py                  # SQLModel engine (sqlite file next to repo) + session + create_all
  models.py              # Account, Category, Transaction, StatementSummary tables + API schemas
  main.py                # FastAPI app: ALL routes (accounts, categories, statements) inline
  parsers.py             # parse_cop(), extract_text(), get_parser(), + the 4 provider parsers
samples/                 # committed sample PDFs (used by tests)
tests/test_parsers.py    # golden tests per provider against samples/
web/                     # React + Vite + Tailwind (served statically; dev via vite)
```
The one web app serves the SPA (FastAPI static mount) and the API together, so `lazyaccountant`
is a single local command. Everything parser-related lives in one `parsers.py` — the four
providers are small functions sharing `parse_cop`/`extract_text`, not a package.

## Data model (`models.py`)
- **Account**: `id`, `name`, `last4` (str, 4 chars), `purpose` (str), `kind` (enum
  `debit`/`credit`), `created_at`.
- **Category**: `id`, `name` (unique), `color` (optional).
- **Transaction**: `id`, `account_id` (FK), `date` (nullable — depends on statement),
  `merchant`, `amount` (Decimal), `installments` (int, default 1), `interest_rate` (Decimal,
  default 0), `amount_to_pay` (Decimal, default 0), `interest_charged` (Decimal, default 0),
  `remaining_balance` (Decimal, default 0), `category_id` (FK, nullable), `statement_period`
  (str, e.g. `2026-11`), `raw_description` (str, for debugging/dedupe), `created_at`.
- **StatementSummary**: `id`, `account_id` (FK), `statement_period`, `period_start`,
  `period_end`, `due_date`, `total_debt`, `credit_used`, `credit_available`, `min_payment`,
  `total_payment`, `amount_paid`, `interest_total`, `created_at`. One row per upload. Fields not
  present for a given provider stay null (e.g. debit has no credit/payment fields).
- Dedupe: unique-ish key on `(account_id, date, amount, merchant, raw_description)` enforced in
  the import step (skip duplicates so re-uploading the same statement is idempotent).

## Parsing engine (`parsers.py`, single module)
- `ParsedTransaction` dataclass: the 7 per-txn fields (amount, installments, merchant,
  interest_rate, amount_to_pay, interest_charged, remaining_balance) + `date`, `raw_description`.
- `ParsedStatement` dataclass: `transactions: list[ParsedTransaction]` + the summary fields.
- `extract_text(data: bytes) -> str` via pdfplumber (page-by-page text).
- `get_parser(provider, kind)` maps to one of the four parse functions below (each returns a
  `ParsedStatement`); unknown combos → 400.
- `parse_cop(s) -> Decimal`: Colombian number format uses `.` as thousands
  separator and `,` as decimal (e.g. `$ 145.048,86` → `145048.86`, `-$ 3.121.188,37` → negative).
  Strips `$`, spaces, handles leading `-`.
- Provider modules below each implement the protocol against the documented line formats, parsing
  line-by-line with regex, joining wrapped description lines, and skipping non-purchase rows
  (interest/payment/abono lines) — or recording them as transfers where relevant.

### Format: Bancolombia **credit** (`credit_bancolombia.pdf`, detail on pages 2+)
Section header `Detalles del movimiento`; rows under columns: `Número de autorización | Fecha
movimiento | Movimientos | Valor movimiento | Número cuotas | Valor Couta/Abono | % Interés
mensual | % Interés anual | Saldo pendiente`. Row regex:
`^(?P<auth>\d{6})\s+(?P<date>\d{2}/\d{2}/\d{4})\s+(?P<merchant>.+?)\s+\$ (?P<amount>[\d.,-]+)\s+(?P<n>\d+)/(?P<m>\d+)\s+\$ (?P<cuota>[\d.,-]+)\s+(?P<mrate>[\d.,]+) %\s+...`
Map: `merchant`=Movimientos, `amount`=Valor movimiento, `installments`=`m`, `interest_rate`=monthly
%, `amount_to_pay`=Valor Couta/Abono, `remaining_balance`=Saldo pendiente. `interest_charged`:
Bancolombia prints interest as a separate `INTERESES CORRIENTES` row (statement-level), so per-row
`interest_charged`=0 and the total goes to the summary's `interest_total`. Lines without an auth
number / without `N/M` (INTERESES CORRIENTES, ABONO DEBITO AUTOMATICO) are skipped as non-purchases.
Summary from page 1: `total_debt`=Deuda a la fecha de corte / Pago Total, `min_payment`=Pago mínimo,
`total_payment`=Pago Total, `credit_available`=Disponible, `credit_used`=cupo total − disponible,
`due_date`=Pagar antes de, period from `31 oct - 30 nov. 2026`, `interest_total`=Intereses
corrientes. Note the title text renders with
tripled letters (`TTTaaarrr...`) — ignore header lines, match only data rows.

### Format: Bancolombia **debit** (`debit_movements_bancolombia.pdf`)
Columns `Fecha | Descripción | Referencia | Valor`. Row: `DD mon YYYY  DESCRIPTION  <ref|null|->
 [-]$ amount`. Descriptions wrap across lines (merchant continues on the line holding the amount),
so parse by locating the `[-]$ n.nnn,nn` amount token and the leading `DD mon YYYY` date, treating
everything between as the merchant (re-joined). `installments=1`, `interest_rate=0`,
`amount_to_pay=0`, `interest_charged=0`, `remaining_balance=0`. Sign of amount preserved (debits
negative, credits positive). No statement summary for debit (fields left null).

### Format: NuBank **credit** (`nu_credit.pdf`, detail on pages 2+)
Columns `Fecha | Descripción | Valor | Cuotas | Valor del mes | Interés % y valor | Total a pagar
este mes | Restante por pagar`. Date is split across two lines (`01 DIC` then `2026`); description
may wrap; installments shown as `N de M`. Map: `amount`=Valor, `installments`=`M`,
`interest_rate`=the `%` token, `amount_to_pay`=Total a pagar este mes, `interest_charged`=Interés
del mes valor (the `$` after the %), `remaining_balance`=Restante por pagar. Skip `Pago` rows and
their `↪ A capital/intereses/comisiones` sub-lines; also handle `↪ Comisión por cambio de moneda`
appended lines. Summary from page 1: `total_payment`/`total_debt`=Deuda a pagar / DEUDA TOTAL,
`min_payment`=PAGO MÍNIMO, `credit_used`=Usado, `credit_available`=Disponible,
`interest_total`=Intereses, `due_date`=Fecha límite de pago, period from Periodo facturado. Reassemble the 2-line date and wrapped descriptions before matching.

### Format: RappiCard **credit** (`rappi_credit.pdf`, detail on page 2)
Header `Detalle de transacciones`; columns `Tarjeta | Fecha(YYYY-MM-DD) | Descripción | Valor
transacción | Capital facturado del periodo | Cuotas (N de M) | Capital pendiente por facturar |
Tasa M.V | Tasa E.A`. Map: `merchant`=Descripción, `amount`=Valor transacción, `installments`=`M`,
`interest_rate`=Tasa M.V, `amount_to_pay`=Capital facturado del periodo,
`remaining_balance`=Capital pendiente por facturar. Rappi detail has no per-row interest column, so
`interest_charged`=0 per row and the statement `interest_total` comes from page 1 (Intereses
corrientes del mes). Rows with `N/A` cuotas (PAGO TARJETA DEBITO, COMISION) are payments/fees — skip
from purchases. Summary from page 1: `total_payment`/`total_debt`=Pago total, `min_payment`=Pago
mínimo, `credit_used`=Cupo utilizado, `credit_available`=Saldo disponible, `due_date`=Fecha de pago,
period from Periodo facturado (Desde/Hasta), `interest_total`=Intereses corrientes del mes.

Each parser is covered by a golden test in `tests/test_parsers.py` asserting extracted row counts
and spot-checked field values against the committed sample PDFs.

## API endpoints (all inline in `main.py`)
- `POST /statements/parse` — multipart: `file`, `provider`, `kind`, `account_id`. Extracts text,
  runs the parser, returns the parsed transactions **and summary snapshot** without saving
  (preview step so you can eyeball the extraction before committing).
- `POST /statements/import` — same inputs; parses, persists transactions + one `StatementSummary`
  row to the chosen account, returns counts (`imported`, `skipped_duplicates`). File bytes
  discarded after parse.
- Accounts/categories: minimal CRUD so uploads can reference a real account and transactions can
  be labeled later.

## Frontend (thin slice for section 4)
- Scaffold React + Vite + Tailwind in `web/`.
- One **Upload** page: select account, pick provider + kind, drop PDF → calls `/statements/parse`,
  renders a preview table of extracted rows → "Import" button calls `/statements/import`.
- Dev: Vite proxy forwards `/api` to the FastAPI port (no CORS config needed locally). For a
  one-command run, `main()` can serve the built `web/dist` as static files.
- Dashboard / account-creation / category UIs are stubbed/deferred to later phases.

## Implementation order
0. **Foundation**: CLAUDE.md + ruff/mypy/pytest config in `pyproject.toml` + dev deps; confirm
   `ruff`/`mypy`/`pytest` all run clean on the empty project; then commit this plan to
   `docs/plan-statement-upload.md`.
1. Deps + `db.py` + `models.py` (tables + schemas) + SQLite create_all.
2. `parsers.py`: `parse_cop`, `extract_text`, the 4 provider functions, `get_parser`.
3. Golden tests in `tests/test_parsers.py` against committed `samples/`.
4. `main.py`: FastAPI app with accounts/categories CRUD + `/statements/parse` + `/statements/import`.
5. React upload page in `web/` (preview → import).

## Verification
- `uv run uvicorn lazyaccountant.main:app --reload` starts the API; open `/docs`.
- Create an account via `/docs`, then POST a sample PDF to `/statements/parse` and confirm the
  per-txn fields (incl. `interest_charged`, `remaining_balance`) and the summary snapshot extract
  correctly; then `/statements/import` and re-POST to confirm duplicates are skipped.
- `uv run pytest` runs per-provider golden tests (added as each parser is implemented).
- Frontend: `npm run dev` in `web/`, upload a PDF, verify preview matches `/docs` output, import.
