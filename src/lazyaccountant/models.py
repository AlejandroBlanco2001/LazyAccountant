"""Database tables and API schemas.

Kept in one module (local-only app, flat layout). Tables are SQLModel `table=True` models;
request/response schemas are plain SQLModel/Pydantic models.
"""

from datetime import UTC, date, datetime
from decimal import Decimal
from enum import StrEnum

from sqlmodel import Field, SQLModel


class AccountKind(StrEnum):
    """Whether an account (and the statement being uploaded) is debit or credit."""

    DEBIT = "debit"
    CREDIT = "credit"


class Provider(StrEnum):
    """A supported statement provider."""

    BANCOLOMBIA = "bancolombia"
    NUBANK = "nubank"
    RAPPICARD = "rappicard"


def _now() -> datetime:
    return datetime.now(UTC)


class Account(SQLModel, table=True):
    """A bank account the user owns (debit or credit)."""

    id: int | None = Field(default=None, primary_key=True)
    name: str
    last4: str = Field(min_length=4, max_length=4)
    purpose: str = ""
    kind: AccountKind
    created_at: datetime = Field(default_factory=_now)


class Category(SQLModel, table=True):
    """A user-defined label for grouping transactions."""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(unique=True)
    color: str | None = None


class Transaction(SQLModel, table=True):
    """One transaction parsed from a statement and attached to an account."""

    id: int | None = Field(default=None, primary_key=True)
    account_id: int = Field(foreign_key="account.id", index=True)
    date: date | None = None
    merchant: str
    amount: Decimal = Field(max_digits=18, decimal_places=2)
    installments: int = 1
    interest_rate: Decimal = Field(default=Decimal(0), max_digits=8, decimal_places=4)
    amount_to_pay: Decimal = Field(default=Decimal(0), max_digits=18, decimal_places=2)
    interest_charged: Decimal = Field(default=Decimal(0), max_digits=18, decimal_places=2)
    remaining_balance: Decimal = Field(default=Decimal(0), max_digits=18, decimal_places=2)
    category_id: int | None = Field(default=None, foreign_key="category.id")
    statement_period: str = ""
    raw_description: str = ""
    created_at: datetime = Field(default_factory=_now)


class StatementSummary(SQLModel, table=True):
    """One snapshot per uploaded statement, for tracking debt and utilization over time."""

    id: int | None = Field(default=None, primary_key=True)
    account_id: int = Field(foreign_key="account.id", index=True)
    statement_period: str = ""
    period_start: date | None = None
    period_end: date | None = None
    due_date: date | None = None
    total_debt: Decimal | None = Field(default=None, max_digits=18, decimal_places=2)
    credit_used: Decimal | None = Field(default=None, max_digits=18, decimal_places=2)
    credit_available: Decimal | None = Field(default=None, max_digits=18, decimal_places=2)
    min_payment: Decimal | None = Field(default=None, max_digits=18, decimal_places=2)
    total_payment: Decimal | None = Field(default=None, max_digits=18, decimal_places=2)
    amount_paid: Decimal | None = Field(default=None, max_digits=18, decimal_places=2)
    interest_total: Decimal | None = Field(default=None, max_digits=18, decimal_places=2)
    created_at: datetime = Field(default_factory=_now)


class AccountCreate(SQLModel):
    """Request body for creating an account."""

    name: str
    last4: str = Field(min_length=4, max_length=4)
    purpose: str = ""
    kind: AccountKind


class CategoryCreate(SQLModel):
    """Request body for creating a category."""

    name: str
    color: str | None = None


class ImportResult(SQLModel):
    """Response from importing a statement: counts plus the stored summary snapshot."""

    imported: int
    skipped_duplicates: int
    summary: StatementSummary | None = None
