"""Pure aggregation over stored transactions + statement snapshots.

No DB or request concerns here — functions take already-loaded rows and return response schemas,
so they're trivially unit-testable. The DB query + endpoint live in ``main.py``.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Sequence
from datetime import date
from decimal import Decimal

from lazyaccountant.models import (
    Account,
    AccountInsights,
    AccountKind,
    AccountPurchases,
    AccountTrend,
    Dashboard,
    DashboardTotals,
    MonthlySpend,
    Overview,
    PeriodOption,
    PurchaseCycle,
    PurchaseTimeline,
    StatementSummary,
    Transaction,
    TrendPoint,
    Trends,
)

_MINIMUM_SLACK = Decimal("1.1")


def statement_periods(
    summaries: Iterable[StatementSummary], transactions: Iterable[Transaction]
) -> list[str]:
    """Distinct billing cycles (``YYYY-MM`` statement periods) present, newest first.

    Each uploaded statement is one cycle, so the picker lists statement periods rather than the
    calendar months of purchase dates (installment rows carry their original purchase date and
    would otherwise scatter one statement across many months).
    """
    periods = {s.statement_period for s in summaries if s.statement_period}
    periods |= {tx.statement_period for tx in transactions if tx.statement_period}
    return sorted(periods, reverse=True)


def period_options(
    summaries: Iterable[StatementSummary], transactions: Iterable[Transaction]
) -> list[PeriodOption]:
    """Each available cycle with its billing window (for labeling the picker as a date range)."""
    summaries = list(summaries)
    transactions = list(transactions)
    ranges: dict[str, tuple[date | None, date | None]] = {}
    for s in summaries:
        if s.statement_period and (
            s.statement_period not in ranges or ranges[s.statement_period][0] is None
        ):
            ranges[s.statement_period] = (s.period_start, s.period_end)
    return [
        PeriodOption(
            period=p, start=ranges.get(p, (None, None))[0], end=ranges.get(p, (None, None))[1]
        )
        for p in statement_periods(summaries, transactions)
    ]


def _summary_for(
    summaries: Iterable[StatementSummary], account_id: int, period: str | None
) -> StatementSummary | None:
    """The snapshot for one account's statement in the given cycle, or None."""
    if period is None:
        return None
    for s in summaries:
        if s.account_id == account_id and s.statement_period == period:
            return s
    return None


def _is_new_purchase(tx: Transaction, summary: StatementSummary | None) -> bool:
    """Whether a row is a purchase made this cycle vs an older installment being billed.

    A purchase is "new" when its date falls inside the cycle's billing period. Without period
    bounds or a transaction date (e.g. debit movements) every row is treated as new.
    """
    if (
        summary is None
        or summary.period_start is None
        or summary.period_end is None
        or tx.date is None
    ):
        return True
    return summary.period_start <= tx.date <= summary.period_end


def _utilization(summary: StatementSummary | None) -> float | None:
    """Fraction of the credit line in use (0..1), or None if the quota is unknown."""
    if summary is None or summary.credit_used is None or summary.credit_available is None:
        return None
    quota = summary.credit_used + summary.credit_available
    return float(summary.credit_used / quota) if quota > 0 else None


def _paying_minimum(summary: StatementSummary | None) -> bool | None:
    """True when the last payment barely cleared the minimum (a debt-spiral warning)."""
    if summary is None or summary.amount_paid is None or summary.min_payment is None:
        return None
    if summary.min_payment <= 0:
        return None
    return summary.amount_paid <= summary.min_payment * _MINIMUM_SLACK


def _new_purchases(
    transactions: Sequence[Transaction], summary: StatementSummary | None, period: str | None
) -> list[Transaction]:
    """Rows billed in ``period`` that were purchased within that cycle's window."""
    billed = [tx for tx in transactions if tx.statement_period == period]
    return [tx for tx in billed if _is_new_purchase(tx, summary)]


def _previous_period(transactions: Sequence[Transaction], period: str | None) -> str | None:
    """The account's statement cycle immediately before ``period``, or None."""
    periods = sorted({tx.statement_period for tx in transactions if tx.statement_period})
    if period not in periods:
        return None
    index = periods.index(period)
    return periods[index - 1] if index > 0 else None


def _free_to_spend(
    billed: Sequence[Transaction], summary: StatementSummary | None
) -> Decimal | None:
    """Available credit minus the cuotas still committed for next cycle (open plans)."""
    if summary is None or summary.credit_available is None:
        return None
    next_cuotas = sum((tx.amount_to_pay for tx in billed if tx.remaining_balance > 0), Decimal(0))
    return summary.credit_available - next_cuotas


def account_insights(
    account: Account,
    transactions: Sequence[Transaction],
    summaries: Sequence[StatementSummary],
    period: str | None,
) -> AccountInsights:
    """Metrics for one account scoped to one billing cycle (the selected statement).

    Spend is split: ``month_purchased`` sums the full value of purchases newly made this cycle
    ("what I spent"), ``month_installment`` sums every cuota billed this cycle ("what hits the
    bill"). Debt/interest/utilization all come from that statement's snapshot, so the whole card
    reconciles against the statement the user picked. ``prev_purchased`` is the prior cycle's spend
    (for a delta); ``free_to_spend`` is available credit net of next cycle's committed cuotas.
    """
    summary = _summary_for(summaries, account.id or 0, period)
    billed = [tx for tx in transactions if tx.statement_period == period]
    purchases = _new_purchases(transactions, summary, period)

    prev_period = _previous_period(transactions, period)
    prev_purchased: Decimal | None = None
    if prev_period is not None:
        prev_summary = _summary_for(summaries, account.id or 0, prev_period)
        prev_purchased = sum(
            (tx.amount for tx in _new_purchases(transactions, prev_summary, prev_period)),
            Decimal(0),
        )

    return AccountInsights(
        account_id=account.id or 0,
        name=account.name,
        last4=account.last4,
        kind=account.kind,
        period_start=summary.period_start if summary else None,
        period_end=summary.period_end if summary else None,
        month_purchased=sum((tx.amount for tx in purchases), Decimal(0)),
        month_installment=sum((tx.amount_to_pay for tx in billed), Decimal(0)),
        month_count=len(purchases),
        interest_paid_total=(summary.interest_total or Decimal(0)) if summary else Decimal(0),
        committed_debt=sum((tx.remaining_balance for tx in billed), Decimal(0)),
        current_debt=summary.total_debt if summary else None,
        credit_used=summary.credit_used if summary else None,
        credit_available=summary.credit_available if summary else None,
        utilization=_utilization(summary),
        min_payment=summary.min_payment if summary else None,
        last_payment=summary.amount_paid if summary else None,
        paying_minimum=_paying_minimum(summary),
        next_due_date=summary.due_date if summary else None,
        free_to_spend=_free_to_spend(billed, summary),
        prev_purchased=prev_purchased,
    )


def build_dashboard(
    accounts: Sequence[Account],
    transactions: Sequence[Transaction],
    summaries: Sequence[StatementSummary],
    month: str | None,
) -> Dashboard:
    """Assemble the dashboard: resolve the cycle, compute per-card insights, sum the totals.

    When ``month`` is None (or unknown) the newest statement cycle is used, so the default view
    reflects the most recent statement without the caller guessing a value.
    """
    options = period_options(summaries, transactions)
    periods = [o.period for o in options]
    selected = month if month in periods else (periods[0] if periods else None)

    by_account: dict[int, list[Transaction]] = {}
    for tx in transactions:
        by_account.setdefault(tx.account_id, []).append(tx)

    insights = [
        account_insights(acc, by_account.get(acc.id or 0, []), summaries, selected)
        for acc in accounts
    ]
    totals = DashboardTotals(
        month_purchased=sum((i.month_purchased for i in insights), Decimal(0)),
        month_installment=sum((i.month_installment for i in insights), Decimal(0)),
        interest_paid_total=sum((i.interest_paid_total for i in insights), Decimal(0)),
        committed_debt=sum((i.committed_debt for i in insights), Decimal(0)),
        current_debt=sum((i.current_debt or Decimal(0) for i in insights), Decimal(0)),
    )
    return Dashboard(
        month=selected,
        months_available=options,
        totals=totals,
        accounts=insights,
    )


def _period_of(summary: StatementSummary) -> str | None:
    """The ``YYYY-MM`` a snapshot belongs to: its statement_period, else its period_end."""
    if summary.statement_period:
        return summary.statement_period
    if summary.period_end:
        return f"{summary.period_end.year:04d}-{summary.period_end.month:02d}"
    return None


def _trend_point(summary: StatementSummary, period: str) -> TrendPoint:
    return TrendPoint(
        period=period,
        total_debt=summary.total_debt,
        utilization=_utilization(summary),
        interest_total=summary.interest_total,
    )


def account_trend(account: Account, summaries: Iterable[StatementSummary]) -> AccountTrend:
    """One account's snapshots as trend points, oldest period first."""
    points = [_trend_point(s, period) for s in summaries if (period := _period_of(s)) is not None]
    points.sort(key=lambda p: p.period)
    return AccountTrend(
        account_id=account.id or 0,
        name=account.name,
        kind=account.kind,
        points=points,
    )


def _has_trajectory(trend: AccountTrend) -> bool:
    """Whether any point carries a value worth charting (debit snapshots are all-None)."""
    return any(
        p.total_debt is not None or p.utilization is not None or p.interest_total is not None
        for p in trend.points
    )


def monthly_spend(
    transactions: Iterable[Transaction], summaries: Sequence[StatementSummary]
) -> list[MonthlySpend]:
    """Spend bucketed by statement cycle (summed across all cards), oldest cycle first.

    Mirrors the dashboard: ``purchased`` counts only purchases newly made that cycle, while
    ``installment`` counts every cuota billed that cycle.
    """
    buckets: dict[str, MonthlySpend] = {}
    for tx in transactions:
        period = tx.statement_period
        if not period:
            continue
        bucket = buckets.setdefault(period, MonthlySpend(month=period))
        bucket.installment += tx.amount_to_pay
        if _is_new_purchase(tx, _summary_for(summaries, tx.account_id, period)):
            bucket.purchased += tx.amount
    return [buckets[m] for m in sorted(buckets)]


def build_trends(
    accounts: Sequence[Account],
    transactions: Sequence[Transaction],
    summaries: Sequence[StatementSummary],
) -> Trends:
    """Assemble chart series: per-card trajectories (credit only) + monthly spend across cards."""
    summaries_by_account: dict[int, list[StatementSummary]] = {}
    for s in summaries:
        summaries_by_account.setdefault(s.account_id, []).append(s)
    trends = [
        trend
        for acc in accounts
        if acc.kind is AccountKind.CREDIT
        and _has_trajectory(trend := account_trend(acc, summaries_by_account.get(acc.id or 0, [])))
    ]
    return Trends(accounts=trends, monthly_spend=monthly_spend(transactions, summaries))


def purchase_timelines(transactions: Iterable[Transaction]) -> list[PurchaseTimeline]:
    """One financed purchase per stable identity, tracked across the cycles that billed it.

    Only installment purchases (any cycle with ``installments > 1``) are returned; one-off
    purchases have no plan to track. Newest activity first.
    """
    groups: dict[tuple[date | None, str, Decimal], list[Transaction]] = {}
    for tx in transactions:
        groups.setdefault((tx.date, tx.merchant, tx.amount), []).append(tx)

    timelines: list[PurchaseTimeline] = []
    for (purchase_date, merchant, amount), rows in groups.items():
        rows = sorted(rows, key=lambda r: r.statement_period)
        if max((r.installments for r in rows), default=1) <= 1:
            continue
        cycles = [
            PurchaseCycle(
                statement_period=r.statement_period,
                installments=r.installments,
                amount_to_pay=r.amount_to_pay,
                interest_charged=r.interest_charged,
                remaining_balance=r.remaining_balance,
            )
            for r in rows
        ]
        latest = rows[-1]
        timelines.append(
            PurchaseTimeline(
                date=purchase_date,
                merchant=merchant,
                amount=amount,
                installments_current=latest.installments,
                plan_changed=len({r.installments for r in rows}) > 1,
                months_left=_months_left(latest.remaining_balance, latest.amount_to_pay),
                cycles=cycles,
            )
        )
    timelines.sort(key=lambda t: (t.cycles[-1].statement_period, t.amount), reverse=True)
    return timelines


def _months_left(remaining_balance: Decimal, cuota: Decimal) -> int | None:
    """Statements until an installment plan is paid off (remaining / cuota), or None if unknown."""
    if remaining_balance <= 0:
        return 0
    if cuota <= 0:
        return None
    return math.ceil(remaining_balance / cuota)


def _latest_period(
    summaries: Sequence[StatementSummary],
    transactions: Sequence[Transaction],
    account_id: int,
) -> str | None:
    """The newest statement cycle the account has, across summaries and transactions."""
    periods = [
        s.statement_period for s in summaries if s.account_id == account_id and s.statement_period
    ]
    periods += [
        t.statement_period
        for t in transactions
        if t.account_id == account_id and t.statement_period
    ]
    return max(periods) if periods else None


def build_overview(
    accounts: Sequence[Account],
    transactions: Sequence[Transaction],
    summaries: Sequence[StatementSummary],
) -> Overview:
    """Accumulated position across all cards, from each card's latest statement."""
    total_debt = credit_used = credit_available = committed = monthly_load = Decimal(0)
    open_plans = 0
    due_dates: list[date] = []
    for acc in accounts:
        latest = _latest_period(summaries, transactions, acc.id or 0)
        summary = _summary_for(summaries, acc.id or 0, latest)
        if summary is not None:
            total_debt += summary.total_debt or Decimal(0)
            credit_used += summary.credit_used or Decimal(0)
            credit_available += summary.credit_available or Decimal(0)
            if summary.due_date is not None:
                due_dates.append(summary.due_date)
        for tx in transactions:
            if tx.account_id != (acc.id or 0) or tx.statement_period != latest:
                continue
            committed += tx.remaining_balance
            if tx.installments > 1 and tx.remaining_balance > 0:
                open_plans += 1
                monthly_load += tx.amount_to_pay

    quota = credit_used + credit_available
    return Overview(
        accounts=len(accounts),
        total_debt=total_debt,
        committed_debt=committed,
        interest_paid_all_time=sum((s.interest_total or Decimal(0) for s in summaries), Decimal(0)),
        credit_used=credit_used,
        credit_available=credit_available,
        utilization=float(credit_used / quota) if quota > 0 else None,
        open_plans=open_plans,
        monthly_installment_load=monthly_load,
        next_due_date=min(due_dates) if due_dates else None,
    )


def build_account_purchases(
    accounts: Sequence[Account], transactions: Sequence[Transaction]
) -> list[AccountPurchases]:
    """Group installment-purchase timelines per account, omitting accounts with none."""
    by_account: dict[int, list[Transaction]] = {}
    for tx in transactions:
        by_account.setdefault(tx.account_id, []).append(tx)
    result: list[AccountPurchases] = []
    for acc in accounts:
        timelines = purchase_timelines(by_account.get(acc.id or 0, []))
        if timelines:
            result.append(
                AccountPurchases(account_id=acc.id or 0, name=acc.name, purchases=timelines)
            )
    return result
