# Statement formats

Per-provider quirks of the local, plain-text statement parsers. Keep format-specific nuance here
rather than in code comments. Parsers live in `src/lazyaccountant/parsers/`; golden tests against
the (gitignored) `samples/` PDFs pin the numbers below.

## Shared conventions

- **Numbers** are Colombian pesos: `.` is the thousands separator, `,` the decimal
  (`$1.381.413,42`). Parsed by `parse_cop`; percentages by `parse_pct`.
- **Dates** on transaction rows are the **original purchase date**, not the statement month. A
  36-installment purchase keeps its purchase date on every statement that bills it. The dashboard
  relies on this: it buckets by *statement cycle* and uses the cycle's billing period to tell a
  **new purchase** (date inside the period) from an **older installment being billed**.
- **Per-transaction fields** mean the same thing across providers:
  - `amount` — full value of the purchase (what you committed to).
  - `amount_to_pay` — the portion billed **this** cycle (the cuota / billed capital).
  - `remaining_balance` — capital still owed after this cycle (future weight).
  - `interest_charged` — per-row interest **only NuBank provides it**; RappiCard and Bancolombia
    leave it `0` and report interest solely in the statement summary.
- **Summary invariants the dashboard assumes** (verified per provider below):
  - `total_debt` = full outstanding balance = `credit_used`.
  - `total_debt` ≈ (amount due this cycle) + Σ `remaining_balance`.
  - Because only NuBank has per-row interest, the dashboard takes per-cycle interest from
    `StatementSummary.interest_total`, not from summing `interest_charged`.

## NuBank — credit

File: `parsers/nubank.py`. Sample: `nu_credit.pdf` (period 2026-12).

- **Rows wrap across physical lines.** The year splits onto the next line, long merchants wrap, and
  `↪` payment/FX sub-lines follow. `iter_rows` reassembles logical rows before matching. Each row
  has five amount columns: value, monthly value, interest charged, amount due this month, remaining
  balance. Rows with fewer amounts, or starting with `Pago`, are skipped.
- **`total_debt` maps to "DEUDA TOTAL HASTA …", not "Deuda a pagar este mes".** The statement shows
  both; "Deuda a pagar este mes" (564,470.37) is a smaller this-cycle subset and contradicts
  `credit_used`, so it is **not** used. "DEUDA TOTAL" (3,268,464.17) is the real outstanding balance.
- **`total_payment` = `min_payment` = "PAGO MÍNIMO"** (626,580.21). For this card the minimum equals
  the full amount billed this cycle (all cuotas + FX), so there is no larger "total" to show.
- **Reconciliation** (all exact against the sample):
  - `credit_used` + `credit_available` = 3,268,464.17 + 3,531,535.83 = 6,800,000 = "cupo definido".
  - "DEUDA TOTAL" 3,268,464.17 = `credit_used` = "Deuda restante" (Σ `remaining_balance`
    2,641,883.96) + "PAGO MÍNIMO" 626,580.21.
  - "PAGO MÍNIMO" 626,580.21 = Σ cuotas (626,283.47) + FX "Cargos por conversión" (296.74).
  - `interest_total` 61,813.10 = Σ `interest_charged`.

## RappiCard (Davivienda) — credit

File: `parsers/rappicard.py`. Sample: `rappi_credit.pdf` (period 2026-09).

- **Transaction rows are clean** and matched by one regex. Payment/fee rows carry `N/A` installments
  and fail the `N de M` match, so they're skipped. `amount_to_pay` is **billed capital only** (no
  interest); `interest_rate` is the monthly rate column.
- **The summary is column-interleaved.** pdfplumber flattens the two-column header so labels and
  values cross-pair, e.g. `Cupo utilizado $ 820.485,07` actually puts the *Cupo utilizado* label
  next to *Pago mínimo*'s number. So **cupo utilizado / saldo disponible are NOT read directly**:
  - `credit_used` is set to `total_debt` ("Pago total" = full balance = real cupo utilizado,
    1,381,413.42).
  - `credit_available` is derived: "Cupo total" (9,700,000) − `credit_used` = 8,318,586.58.
  - The "Saldo disponible $2.875,50" on the page is the **cashback** balance, not available credit —
    ignore it.
- **Reconciliation** (exact against the sample):
  - "Pago total" 1,381,413.42 = "Pago mínimo" 820,485.07 + Σ `remaining_balance` (560,928.35).
  - "Pago mínimo" 820,485.07 = Σ billed capital (783,019.99) + `interest_total` (20,686.23) + other
    charges (16,778.85).
  - Utilization = 1,381,413.42 / 9,700,000 ≈ 14%.

## Bancolombia — credit

File: `parsers/bancolombia.py`. Sample: `credit_bancolombia.pdf`.

- **The page-1 summary is rendered with every character tripled** (`$$$111…`). `fill_summary` reads
  from an `untriple`d copy. Transaction rows are normal and matched by one regex (columns: auth,
  date, merchant, value, `N/M`, cuota, monthly %, annual %, pending balance).
- **`credit_used` is derived**: "Cupo total" − "Disponible". `min_payment` and `due_date` come from
  the payment-due line (`mon. DD, YYYY $…`). `total_debt` = `total_payment` ("Pago Total").
- No per-row interest; interest is summary-only ("Intereses corrientes").

## Bancolombia — debit

File: `parsers/bancolombia.py` (`parse_debit`). Sample: `debit_movements_bancolombia.pdf`.

- **Not text-order parsed.** The movements export wraps each description above and below the date
  line, so transactions are reconstructed from **word coordinates**: lines are grouped by vertical
  position; a line with a left-column date and a right-column (`x0 ≥ 450`) value anchors a
  transaction; description-column words (`120 ≤ x0 < 285`) are assigned to the nearest anchor to
  rejoin wrapped merchants. Header/footer words outside the anchor band are dropped.
- **No summary** (no credit/debt/utilization fields). The billing period is derived from the min/max
  transaction dates. Installment fields stay at their defaults (`installments=1`, zeros).
