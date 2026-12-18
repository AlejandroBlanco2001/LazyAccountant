"""Unit tests for dashboard aggregation. Pure (no PDFs), so these run in a fresh checkout."""

from datetime import date
from decimal import Decimal

from lazyaccountant.analytics import (
    build_account_purchases,
    build_dashboard,
    build_overview,
    build_trends,
    monthly_spend,
    purchase_timelines,
    statement_periods,
)
from lazyaccountant.models import Account, AccountKind, Provider, StatementSummary, Transaction


def _credit(**kw: object) -> Account:
    return Account(
        id=1, name="Nu", last4="1234", kind=AccountKind.CREDIT, provider=Provider.NUBANK, **kw
    )  # type: ignore[arg-type]


def _tx(
    account_id: int,
    d: date | None,
    amount: str,
    period: str = "2025-11",
    merchant: str = "shop",
    installments: int = 1,
    **kw: str,
) -> Transaction:
    """Build a transaction, coercing money kwargs to Decimal as the DB layer would.

    ``table=True`` models skip pydantic coercion on direct construction, so passing bare strings
    would leave them as strings; the real DB hands back Decimals.
    """
    money = {k: Decimal(v) for k, v in kw.items()}
    return Transaction(
        account_id=account_id,
        date=d,
        merchant=merchant,
        amount=Decimal(amount),
        statement_period=period,
        installments=installments,
        **money,  # type: ignore[arg-type]
    )


def _summary(period: str, account_id: int = 1, **kw: object) -> StatementSummary:
    return StatementSummary(account_id=account_id, statement_period=period, **kw)  # type: ignore[arg-type]


def test_statement_periods_newest_first_from_summaries_and_transactions() -> None:
    summaries = [_summary("2025-11"), _summary("2025-09")]
    txs = [_tx(1, date(2025, 11, 2), "10", period="2025-12")]
    assert statement_periods(summaries, txs) == ["2025-12", "2025-11", "2025-09"]


def test_cycle_splits_new_purchases_from_billed_installments() -> None:
    """Spend counts purchases dated inside the cycle; older installments only count as billed."""
    acc = _credit()
    summ = _summary(
        "2025-11",
        period_start=date(2025, 11, 1),
        period_end=date(2025, 11, 30),
        total_debt=Decimal("1000000"),
    )
    txs = [
        _tx(1, date(2025, 11, 5), "300000", amount_to_pay="50000", remaining_balance="250000"),
        _tx(1, date(2025, 8, 1), "900000", amount_to_pay="90000", remaining_balance="810000"),
    ]
    card = build_dashboard([acc], txs, [summ], month="2025-11").accounts[0]
    assert card.month_purchased == Decimal("300000")
    assert card.month_count == 1
    assert card.month_installment == Decimal("140000")
    assert card.committed_debt == Decimal("1060000")
    assert card.current_debt == Decimal("1000000")


def test_free_to_spend_and_prev_cycle_spend() -> None:
    acc = _credit()
    summaries = [
        _summary(
            "2025-10",
            period_start=date(2025, 10, 1),
            period_end=date(2025, 10, 31),
        ),
        _summary(
            "2025-11",
            period_start=date(2025, 11, 1),
            period_end=date(2025, 11, 30),
            credit_available=Decimal("500000"),
        ),
    ]
    txs = [
        _tx(1, date(2025, 10, 5), "100000", period="2025-10", amount_to_pay="100000"),
        _tx(
            1,
            date(2025, 11, 5),
            "300000",
            period="2025-11",
            amount_to_pay="50000",
            remaining_balance="250000",
        ),
        _tx(
            1,
            date(2025, 11, 6),
            "20000",
            period="2025-11",
            amount_to_pay="20000",
            remaining_balance="0",
        ),
    ]
    card = build_dashboard([acc], txs, summaries, month="2025-11").accounts[0]
    assert card.prev_purchased == Decimal("100000")  # the October cycle's spend
    # Only the open plan (remaining > 0) commits a cuota next cycle: 500000 - 50000.
    assert card.free_to_spend == Decimal("450000")


def test_defaults_to_newest_cycle_when_unknown() -> None:
    acc = _credit()
    summaries = [
        _summary("2025-11", total_debt=Decimal("100")),
        _summary("2025-09", total_debt=Decimal("999")),
    ]
    dash = build_dashboard([acc], [], summaries, month=None)
    assert dash.month == "2025-11"
    assert dash.accounts[0].current_debt == Decimal("100")


def test_card_reflects_the_selected_cycle_snapshot() -> None:
    """The whole card comes from the picked cycle's snapshot, not merely the newest."""
    acc = _credit()
    nov = _summary(
        "2025-11",
        credit_used=Decimal("750000"),
        credit_available=Decimal("250000"),
        total_debt=Decimal("750000"),
        min_payment=Decimal("80000"),
        amount_paid=Decimal("80000"),
        due_date=date(2025, 12, 15),
    )
    oct_ = _summary(
        "2025-10",
        credit_used=Decimal("100000"),
        credit_available=Decimal("900000"),
        total_debt=Decimal("100000"),
    )
    card = build_dashboard([acc], [], [oct_, nov], month="2025-11").accounts[0]
    assert card.utilization == 0.75
    assert card.current_debt == Decimal("750000")
    assert card.paying_minimum is True
    assert card.next_due_date == date(2025, 12, 15)
    older = build_dashboard([acc], [], [oct_, nov], month="2025-10").accounts[0]
    assert older.utilization == 0.1
    assert older.current_debt == Decimal("100000")


def test_debit_account_has_no_credit_metrics() -> None:
    acc = Account(
        id=2, name="Banco", last4="5678", kind=AccountKind.DEBIT, provider=Provider.BANCOLOMBIA
    )
    summ = StatementSummary(
        account_id=2,
        statement_period="2025-11",
        period_start=date(2025, 11, 1),
        period_end=date(2025, 11, 30),
    )
    txs = [_tx(2, date(2025, 11, 1), "40000")]
    card = build_dashboard([acc], txs, [summ], month="2025-11").accounts[0]
    assert card.month_purchased == Decimal("40000")
    assert card.utilization is None
    assert card.paying_minimum is None
    assert card.current_debt is None


def test_monthly_spend_buckets_by_cycle_new_vs_billed() -> None:
    """Per-cycle spend: purchased counts only new purchases, installment counts every cuota."""
    summaries = [
        _summary("2025-11", period_start=date(2025, 11, 1), period_end=date(2025, 11, 30)),
        _summary("2025-09", period_start=date(2025, 9, 1), period_end=date(2025, 9, 30)),
    ]
    txs = [
        _tx(1, date(2025, 11, 5), "300000", amount_to_pay="50000"),
        _tx(1, date(2025, 8, 1), "900000", amount_to_pay="90000"),
        _tx(1, date(2025, 9, 1), "70000", period="2025-09", amount_to_pay="70000"),
    ]
    rows = monthly_spend(txs, summaries)
    assert [r.month for r in rows] == ["2025-09", "2025-11"]
    assert rows[1].purchased == Decimal("300000")
    assert rows[1].installment == Decimal("140000")


def test_purchase_timelines_track_plan_change_and_exclude_one_offs() -> None:
    txs = [
        _tx(
            1,
            date(2026, 6, 1),
            "1200000",
            period="2026-11",
            merchant="Nike",
            installments=24,
            remaining_balance="900000",
        ),
        _tx(
            1,
            date(2026, 6, 1),
            "1200000",
            period="2026-12",
            merchant="Nike",
            installments=18,
            amount_to_pay="60000",
            remaining_balance="780000",
        ),
        _tx(1, date(2026, 12, 2), "5000", period="2026-12", merchant="Cafe", installments=1),
    ]
    timelines = purchase_timelines(txs)
    assert len(timelines) == 1  # the one-off Cafe purchase is not tracked
    nike = timelines[0]
    assert nike.merchant == "Nike"
    assert [c.statement_period for c in nike.cycles] == ["2026-11", "2026-12"]
    assert nike.installments_current == 18
    assert nike.plan_changed is True
    # Latest cycle: 780000 remaining at a 60000 cuota -> 13 statements left.
    assert nike.months_left == 13


def test_build_account_purchases_omits_accounts_without_financed_purchases() -> None:
    credit = _credit()
    debit = Account(
        id=2, name="Debit", last4="0000", kind=AccountKind.DEBIT, provider=Provider.BANCOLOMBIA
    )
    txs = [
        _tx(
            1,
            date(2026, 6, 1),
            "1200000",
            period="2026-11",
            merchant="Nike",
            installments=24,
            remaining_balance="900000",
        ),
        _tx(2, date(2026, 11, 1), "5000", period="2026-11", merchant="Cafe", installments=1),
    ]
    result = build_account_purchases([credit, debit], txs)
    assert [a.account_id for a in result] == [1]
    assert result[0].purchases[0].merchant == "Nike"


def test_overview_uses_latest_snapshot_and_all_time_interest() -> None:
    acc = _credit()
    summaries = [
        _summary("2025-10", total_debt=Decimal("100000"), interest_total=Decimal("2000")),
        _summary(
            "2025-11",
            total_debt=Decimal("750000"),
            credit_used=Decimal("750000"),
            credit_available=Decimal("250000"),
            interest_total=Decimal("5000"),
            due_date=date(2025, 12, 15),
        ),
    ]
    txs = [
        _tx(
            1,
            date(2025, 6, 1),
            "600000",
            period="2025-11",
            installments=24,
            amount_to_pay="30000",
            remaining_balance="540000",
        ),
        _tx(
            1,
            date(2025, 11, 2),
            "10000",
            period="2025-11",
            installments=1,
            amount_to_pay="10000",
            remaining_balance="0",
        ),
    ]
    ov = build_overview([acc], txs, summaries)
    assert ov.total_debt == Decimal("750000")  # newest snapshot only
    assert ov.interest_paid_all_time == Decimal("7000")  # summed across cycles
    assert ov.committed_debt == Decimal("540000")
    assert ov.open_plans == 1  # only the 24x plan is still open
    assert ov.monthly_installment_load == Decimal("30000")
    assert ov.utilization == 0.75
    assert ov.next_due_date == date(2025, 12, 15)


def test_account_trend_sorted_with_utilization_and_debit_excluded() -> None:
    """Debit snapshots carry no debt/credit fields, so they produce no chartable trend."""
    credit = _credit()
    debit = Account(
        id=2, name="Banco", last4="5678", kind=AccountKind.DEBIT, provider=Provider.BANCOLOMBIA
    )
    summaries = [
        _summary(
            "2025-11",
            total_debt=Decimal("750000"),
            credit_used=Decimal("750000"),
            credit_available=Decimal("250000"),
            interest_total=Decimal("12000"),
        ),
        _summary("2025-10", total_debt=Decimal("500000")),
        StatementSummary(account_id=2, statement_period="2025-11"),
    ]
    trends = build_trends([credit, debit], [], summaries)
    assert [t.account_id for t in trends.accounts] == [1]
    points = trends.accounts[0].points
    assert [p.period for p in points] == ["2025-10", "2025-11"]
    assert points[1].utilization == 0.75
    assert points[1].interest_total == Decimal("12000")
