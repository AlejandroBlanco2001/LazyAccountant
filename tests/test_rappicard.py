"""Golden test for the RappiCard (Davivienda) credit parser."""

from datetime import date
from decimal import Decimal

from lazyaccountant.models import AccountKind, Provider


def test_rappicard_credit(parse) -> None:
    """``credit_used`` is the full balance ("Pago total"); available derives from "Cupo total"."""
    stmt = parse(Provider.RAPPICARD, AccountKind.CREDIT, "rappi_credit.pdf")
    assert len(stmt.transactions) == 18

    first = stmt.transactions[0]
    assert first.date == date(2026, 7, 7)
    assert first.merchant == "CINE COLOMBIA"
    assert first.amount == Decimal("69250.00")
    assert first.installments == 3
    assert first.interest_rate == Decimal("2.1300")
    assert first.amount_to_pay == Decimal("23083.33")
    assert first.remaining_balance == Decimal("23083.34")

    assert all("PAGO TARJETA" not in t.merchant for t in stmt.transactions)

    assert stmt.statement_period == "2026-09"
    assert stmt.due_date == date(2026, 9, 15)
    assert stmt.total_payment == Decimal("1381413.42")
    assert stmt.min_payment == Decimal("820485.07")
    assert stmt.credit_used == Decimal("1381413.42")
    assert stmt.credit_available == Decimal("8318586.58")
    assert stmt.interest_total == Decimal("20686.23")
