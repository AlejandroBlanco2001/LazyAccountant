"""Golden tests for the Bancolombia credit and debit parsers."""

from datetime import date
from decimal import Decimal

from lazyaccountant.models import AccountKind, Provider


def test_bancolombia_credit(parse) -> None:
    stmt = parse(Provider.BANCOLOMBIA, AccountKind.CREDIT, "credit_bancolombia.pdf")
    assert len(stmt.transactions) == 41

    first = stmt.transactions[0]
    assert first.date == date(2026, 11, 29)
    assert first.merchant == "EDS GASXY 76 FR"
    assert first.amount == Decimal("100000.00")
    assert first.installments == 2
    assert first.interest_rate == Decimal("2.1003")
    assert first.amount_to_pay == Decimal("50000.00")
    assert first.remaining_balance == Decimal("50000.00")

    assert stmt.statement_period == "2026-11"
    assert stmt.due_date == date(2026, 12, 16)
    assert stmt.total_payment == Decimal("11761817.00")
    assert stmt.min_payment == Decimal("3810042.00")
    assert stmt.credit_available == Decimal("148238183.42")
    assert stmt.interest_total == Decimal("145048.86")


def test_bancolombia_debit(parse) -> None:
    """The second row's description wraps above and below the date line and must be reassembled."""
    stmt = parse(Provider.BANCOLOMBIA, AccountKind.DEBIT, "debit_movements_bancolombia.pdf")
    assert len(stmt.transactions) == 150

    first = stmt.transactions[0]
    assert first.date == date(2026, 12, 17)
    assert first.merchant == "COMPRA EN Rappi"
    assert first.amount == Decimal("-46950.00")
    assert first.installments == 1
    assert first.interest_rate == Decimal(0)

    wrapped = stmt.transactions[1]
    assert wrapped.merchant == "TRANSF DE JUAN PABLO BLANCO AM"
    assert wrapped.amount == Decimal("34000.00")
