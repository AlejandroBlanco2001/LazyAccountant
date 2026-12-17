"""FastAPI app: accounts, categories, and statement upload/parse/import.

Local-only app, so all routes live here and the app talks to SQLite directly.
"""

from collections.abc import Sequence
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select

from lazyaccountant.analytics import build_dashboard, build_trends
from lazyaccountant.db import create_db_and_tables, get_session
from lazyaccountant.models import (
    Account,
    AccountCreate,
    AccountKind,
    Category,
    CategoryCreate,
    Dashboard,
    ImportResult,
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
    """Parse a statement and persist its transactions + a summary snapshot."""
    _require_account(session, account_id)
    stmt = await _parse_upload(file, provider, kind)

    prior = session.exec(select(Transaction).where(Transaction.account_id == account_id)).all()
    existing = {(t.date, t.amount, t.merchant, t.raw_description) for t in prior}

    imported = 0
    skipped = 0
    for parsed in stmt.transactions:
        key = (parsed.date, parsed.amount, parsed.merchant, parsed.raw_description)
        if key in existing:
            skipped += 1
            continue
        existing.add(key)
        session.add(_to_transaction(parsed, account_id, stmt.statement_period))
        imported += 1

    summary = _build_summary(stmt, account_id)
    session.add(summary)
    session.commit()
    session.refresh(summary)
    return ImportResult(imported=imported, skipped_duplicates=skipped, summary=summary)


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
