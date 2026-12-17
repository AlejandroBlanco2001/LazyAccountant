"""Golden test for the NuBank credit parser."""

from datetime import date
from decimal import Decimal

from lazyaccountant.models import AccountKind, Provider


def test_nubank_credit(parse) -> None:
    """Covers wrapped-merchant rejoining, per-row interest, and the summary label mapping.

    ``total_debt`` is the full outstanding balance ("DEUDA TOTAL"), equal to ``credit_used``;
    ``total_payment`` / ``min_payment`` is the amount billed this cycle ("PAGO MÍNIMO"). See
    docs/statement-formats.md.
    """
    stmt = parse(Provider.NUBANK, AccountKind.CREDIT, "nu_credit.pdf")
    assert len(stmt.transactions) == 36

    first = stmt.transactions[0]
    assert first.date == date(2026, 12, 1)
    assert first.merchant == "Uber Rides*Dl"
    assert first.amount == Decimal("8957.00")
    assert first.installments == 1
    assert first.interest_rate == Decimal("2.13")
    assert first.amount_to_pay == Decimal("8957.00")

    merchants = [t.merchant for t in stmt.transactions]
    assert "la Pizza Loca El Torit" in merchants
    anthropic = next(t for t in stmt.transactions if t.merchant.startswith("Anthropic"))
    assert anthropic.installments == 24
    assert anthropic.remaining_balance == Decimal("63193.84")
    assert any(t.interest_charged > 0 for t in stmt.transactions)

    assert stmt.statement_period == "2026-12"
    assert stmt.due_date == date(2026, 12, 23)
    assert stmt.total_debt == Decimal("3268464.17")
    assert stmt.total_payment == Decimal("626580.21")
    assert stmt.min_payment == Decimal("626580.21")
    assert stmt.credit_used == Decimal("3268464.17")
    assert stmt.credit_available == Decimal("3531535.83")
    assert stmt.interest_total == Decimal("61813.10")
