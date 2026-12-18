"""FastAPI app: accounts, categories, and statement upload/parse/import.

Local-only app, so all routes live here and the app talks to SQLite directly.
"""

from collections.abc import Sequence
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select

from lazyaccountant.analytics import (
    build_account_purchases,
    build_dashboard,
    build_overview,
    build_trends,
)
from lazyaccountant.db import create_db_and_tables, get_session
from lazyaccountant.models import (
    Account,
    AccountCreate,
    AccountKind,
    AccountPurchases,
    Category,
    CategoryCreate,
    Dashboard,
    ImportResult,
    Overview,
    Provider,
    StatementSummary,
    Transaction,
    Trends,
)
from lazyaccountant.parsers import ParsedStatement, ParsedTransaction, get_parser

SessionDep = Annotated[Session, Depends(get_session)]


@asynccontextmanager
async def lifespan(app: FastAPI):  # type: ignore[no-untyped-def]
    """Create database tables on startup."""
    create_db_and_tables()
    yield


app = FastAPI(title="LazyAccountant", lifespan=lifespan)


@app.post("/api/accounts", response_model=Account)
def create_account(data: AccountCreate, session: SessionDep) -> Account:
    """Create an account."""
    account = Account.model_validate(data)
    session.add(account)
    session.commit()
    session.refresh(account)
    return account


@app.get("/api/accounts", response_model=list[Account])
def list_accounts(session: SessionDep) -> Sequence[Account]:
    """List all accounts."""
    return session.exec(select(Account)).all()


@app.post("/api/categories", response_model=Category)
def create_category(data: CategoryCreate, session: SessionDep) -> Category:
    """Create a category."""
    category = Category.model_validate(data)
    session.add(category)
    session.commit()
    session.refresh(category)
    return category


@app.get("/api/categories", response_model=list[Category])
def list_categories(session: SessionDep) -> Sequence[Category]:
    """List all categories."""
    return session.exec(select(Category)).all()


@app.get("/api/dashboard", response_model=Dashboard)
def dashboard(session: SessionDep, month: str | None = None) -> Dashboard:
    """Per-card spending insights for the given ``YYYY-MM`` (newest month with data if omitted)."""
    accounts = session.exec(select(Account)).all()
    transactions = session.exec(select(Transaction)).all()
    summaries = session.exec(select(StatementSummary)).all()
    return build_dashboard(accounts, transactions, summaries, month)


@app.get("/api/overview", response_model=Overview)
def overview(session: SessionDep) -> Overview:
    """Accumulated position across all cards (latest snapshot per card + all-time interest)."""
    accounts = session.exec(select(Account)).all()
    transactions = session.exec(select(Transaction)).all()
    summaries = session.exec(select(StatementSummary)).all()
    return build_overview(accounts, transactions, summaries)


@app.get("/api/trends", response_model=Trends)
def trends(session: SessionDep) -> Trends:
    """Time-series for the charts: per-card debt/utilization/interest + monthly spend."""
    accounts = session.exec(select(Account)).all()
    transactions = session.exec(select(Transaction)).all()
    summaries = session.exec(select(StatementSummary)).all()
    return build_trends(accounts, transactions, summaries)


def _require_account(session: Session, account_id: int) -> Account:
    """Return the account or raise 404."""
    account = session.get(Account, account_id)
    if account is None:
        raise HTTPException(status_code=404, detail="Account not found")
    return account


async def _parse_upload(file: UploadFile, provider: Provider, kind: AccountKind) -> ParsedStatement:
    """Parse the uploaded file in memory; its bytes are never persisted. 400 on bad combo."""
    try:
        parser = get_parser(provider, kind)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    data = await file.read()
    return parser(data)


def _to_transaction(
    parsed: ParsedTransaction, account_id: int, statement_period: str
) -> Transaction:
    """Convert a parsed transaction into a persistable Transaction for the given account."""
    return Transaction(
        account_id=account_id,
        date=parsed.date,
        merchant=parsed.merchant,
        amount=parsed.amount,
        installments=parsed.installments,
        interest_rate=parsed.interest_rate,
        amount_to_pay=parsed.amount_to_pay,
        interest_charged=parsed.interest_charged,
        remaining_balance=parsed.remaining_balance,
        statement_period=statement_period,
        raw_description=parsed.raw_description,
    )


@app.post("/api/statements/parse")
async def parse_statement(
    session: SessionDep,
    provider: Annotated[Provider, Form()],
    kind: Annotated[AccountKind, Form()],
    account_id: Annotated[int, Form()],
    file: Annotated[UploadFile, File()],
) -> dict[str, object]:
    """Parse a statement and return the preview without saving anything."""
    _require_account(session, account_id)
    stmt = await _parse_upload(file, provider, kind)
    transactions = [
        _to_transaction(t, account_id, stmt.statement_period) for t in stmt.transactions
    ]
    return {"transactions": transactions, "summary": _build_summary(stmt, account_id)}


@app.post("/api/statements/import", response_model=ImportResult)
async def import_statement(
    session: SessionDep,
    provider: Annotated[Provider, Form()],
    kind: Annotated[AccountKind, Form()],
    account_id: Annotated[int, Form()],
    file: Annotated[UploadFile, File()],
) -> ImportResult:
    """Parse a statement and persist its transactions + summary, upserting by statement cycle."""
    _require_account(session, account_id)
    stmt = await _parse_upload(file, provider, kind)
    return persist_statement(session, stmt, account_id)


_SUMMARY_FIELDS = (
    "period_start",
    "period_end",
    "due_date",
    "total_debt",
    "credit_used",
    "credit_available",
    "min_payment",
    "total_payment",
    "amount_paid",
    "interest_total",
)


def persist_statement(session: Session, stmt: ParsedStatement, account_id: int) -> ImportResult:
    """Upsert a parsed statement's rows and summary, keyed by statement cycle.

    Re-uploading a cycle updates its rows and snapshot in place (so corrections and installment
    re-plans overwrite rather than duplicate); a new cycle appends fresh rows. A purchase's identity
    within a cycle is ``(date, merchant, amount)`` — the mutable plan fields are deliberately not
    part of the key — with an occurrence index for genuinely identical same-cycle purchases.
    """
    period = stmt.statement_period
    prior = session.exec(
        select(Transaction).where(
            Transaction.account_id == account_id, Transaction.statement_period == period
        )
    ).all()
    by_identity: dict[tuple[object, str, object], list[Transaction]] = {}
    for row in sorted(prior, key=lambda r: r.id or 0):
        by_identity.setdefault((row.date, row.merchant, row.amount), []).append(row)

    seen: dict[tuple[object, str, object], int] = {}
    imported = 0
    updated = 0
    for parsed in stmt.transactions:
        identity = (parsed.date, parsed.merchant, parsed.amount)
        index = seen.get(identity, 0)
        seen[identity] = index + 1
        existing_rows = by_identity.get(identity, [])
        if index < len(existing_rows):
            _update_transaction(existing_rows[index], parsed)
            session.add(existing_rows[index])
            updated += 1
        else:
            session.add(_to_transaction(parsed, account_id, period))
            imported += 1

    summary = _upsert_summary(session, stmt, account_id)
    session.commit()
    session.refresh(summary)
    return ImportResult(imported=imported, updated=updated, summary=summary)


def _update_transaction(row: Transaction, parsed: ParsedTransaction) -> None:
    """Refresh the mutable per-statement fields on an existing row, preserving its category."""
    row.installments = parsed.installments
    row.interest_rate = parsed.interest_rate
    row.amount_to_pay = parsed.amount_to_pay
    row.interest_charged = parsed.interest_charged
    row.remaining_balance = parsed.remaining_balance
    row.raw_description = parsed.raw_description


def _upsert_summary(session: Session, stmt: ParsedStatement, account_id: int) -> StatementSummary:
    """Replace the snapshot for this account+cycle, deleting any redundant duplicates."""
    rows = session.exec(
        select(StatementSummary).where(
            StatementSummary.account_id == account_id,
            StatementSummary.statement_period == stmt.statement_period,
        )
    ).all()
    built = _build_summary(stmt, account_id)
    if not rows:
        session.add(built)
        return built
    keep, *extra = rows
    for duplicate in extra:
        session.delete(duplicate)
    for field in _SUMMARY_FIELDS:
        setattr(keep, field, getattr(built, field))
    session.add(keep)
    return keep


@app.get("/api/purchases", response_model=list[AccountPurchases])
def purchases(session: SessionDep) -> Sequence[AccountPurchases]:
    """Per-account installment purchases, each tracked across the cycles that billed it."""
    accounts = session.exec(select(Account)).all()
    transactions = session.exec(select(Transaction)).all()
    return build_account_purchases(accounts, transactions)


def _build_summary(stmt: ParsedStatement, account_id: int) -> StatementSummary:
    """Build a StatementSummary snapshot for the given account from a parsed statement."""
    return StatementSummary(
        account_id=account_id,
        statement_period=stmt.statement_period,
        period_start=stmt.period_start,
        period_end=stmt.period_end,
        due_date=stmt.due_date,
        total_debt=stmt.total_debt,
        credit_used=stmt.credit_used,
        credit_available=stmt.credit_available,
        min_payment=stmt.min_payment,
        total_payment=stmt.total_payment,
        amount_paid=stmt.amount_paid,
        interest_total=stmt.interest_total,
    )
