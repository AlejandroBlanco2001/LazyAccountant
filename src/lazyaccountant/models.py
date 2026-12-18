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
    provider: Provider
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
    provider: Provider


class CategoryCreate(SQLModel):
    """Request body for creating a category."""

    name: str
    color: str | None = None


class ImportResult(SQLModel):
    """Response from importing a statement: upsert counts plus the stored summary snapshot."""

    imported: int
    updated: int
    summary: StatementSummary | None = None


class AccountInsights(SQLModel):
    """Money-decision metrics for one account, scoped to one statement cycle.

    Spend is reported two ways: ``month_purchased`` is the full value of purchases newly made this
    cycle (what you committed to), ``month_installment`` is the cuota portion billed this cycle
    (what actually hits the bill). ``committed_debt`` is the future weight still owed on open
    installment plans; ``interest_paid_total`` plus ``current_debt``/utilization/due come from that
    cycle's statement snapshot, so the whole card reconciles against the statement shown.
    """

    account_id: int
    name: str
    last4: str
    kind: AccountKind
    period_start: date | None = None
    period_end: date | None = None
    month_purchased: Decimal
    month_installment: Decimal
    month_count: int
    interest_paid_total: Decimal
    committed_debt: Decimal
    current_debt: Decimal | None = None
    credit_used: Decimal | None = None
    credit_available: Decimal | None = None
    utilization: float | None = None
    min_payment: Decimal | None = None
    last_payment: Decimal | None = None
    paying_minimum: bool | None = None
    next_due_date: date | None = None
    free_to_spend: Decimal | None = None
    prev_purchased: Decimal | None = None


class DashboardTotals(SQLModel):
    """Account insights summed across every card."""

    month_purchased: Decimal = Decimal(0)
    month_installment: Decimal = Decimal(0)
    interest_paid_total: Decimal = Decimal(0)
    committed_debt: Decimal = Decimal(0)
    current_debt: Decimal = Decimal(0)


class PeriodOption(SQLModel):
    """One selectable statement cycle, with its billing window for labeling the picker."""

    period: str
    start: date | None = None
    end: date | None = None


class Dashboard(SQLModel):
    """Dashboard payload: per-card insights for the selected cycle, plus totals.

    Shaped as one semantic response so both the UI and an LLM agent can consume it directly
    without summing rows themselves. ``months_available`` drives the month picker; each option
    carries its billing window so the UI can label it as a date range rather than a single month.
    """

    month: str | None = None
    months_available: list[PeriodOption] = Field(default_factory=list)
    totals: DashboardTotals = Field(default_factory=DashboardTotals)
    accounts: list[AccountInsights] = Field(default_factory=list)


class TrendPoint(SQLModel):
    """One statement snapshot's trajectory values, keyed by its ``YYYY-MM`` period."""

    period: str
    total_debt: Decimal | None = None
    utilization: float | None = None
    interest_total: Decimal | None = None


class AccountTrend(SQLModel):
    """One account's statement snapshots over time, oldest first."""

    account_id: int
    name: str
    kind: AccountKind
    points: list[TrendPoint] = Field(default_factory=list)


class MonthlySpend(SQLModel):
    """Total spend in one ``YYYY-MM``, both bases (full purchase vs installment portion)."""

    month: str
    purchased: Decimal = Decimal(0)
    installment: Decimal = Decimal(0)


class Trends(SQLModel):
    """Time-series payload for the dashboard charts: per-card trajectories + monthly spend.

    Per-account snapshot series are returned raw (not pivoted) so the client can shape them per
    chart; an LLM agent can read the trajectory directly too.
    """

    accounts: list[AccountTrend] = Field(default_factory=list)
    monthly_spend: list[MonthlySpend] = Field(default_factory=list)


class PurchaseCycle(SQLModel):
    """One statement's view of an installment purchase."""

    statement_period: str
    installments: int
    amount_to_pay: Decimal
    interest_charged: Decimal
    remaining_balance: Decimal


class PurchaseTimeline(SQLModel):
    """One financed purchase tracked across the statements that billed it, oldest cycle first.

    ``plan_changed`` is True when the installment count differs between cycles (the plan was
    re-financed or deferred). Purchases are linked across cycles by their stable identity
    ``(date, merchant, amount)``.
    """

    date: date | None = None
    merchant: str
    amount: Decimal
    installments_current: int
    plan_changed: bool
    months_left: int | None = None
    cycles: list[PurchaseCycle] = Field(default_factory=list)


class AccountPurchases(SQLModel):
    """One account's financed purchases and their per-cycle timelines."""

    account_id: int
    name: str
    purchases: list[PurchaseTimeline] = Field(default_factory=list)


class Overview(SQLModel):
    """Accumulated position across all cards, from each card's latest statement.

    Debt, credit, and utilization come from the newest snapshot per card.
    ``interest_paid_all_time`` sums interest across every snapshot ever.
    ``monthly_installment_load`` is the recurring cuota owed next cycle from still-open plans.
    """

    accounts: int = 0
    total_debt: Decimal = Decimal(0)
    committed_debt: Decimal = Decimal(0)
    interest_paid_all_time: Decimal = Decimal(0)
    credit_used: Decimal = Decimal(0)
    credit_available: Decimal = Decimal(0)
    utilization: float | None = None
    open_plans: int = 0
    monthly_installment_load: Decimal = Decimal(0)
    next_due_date: date | None = None
