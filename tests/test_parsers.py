"""Golden tests for the four provider parsers against the committed sample PDFs."""

from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest

from lazyaccountant.models import AccountKind, Provider
from lazyaccountant.parsers import (
    get_parser,
    parse_cop,
    parse_pct,
)

SAMPLES = Path(__file__).resolve().parents[1] / "samples"


def _parse(provider: Provider, kind: AccountKind, filename: str):
    data = (SAMPLES / filename).read_bytes()
    return get_parser(provider, kind)(data)


# --- Shared helpers -------------------------------------------------------


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("$ 145.048,86", Decimal("145048.86")),
        ("-$ 46.950,00", Decimal("-46950.00")),
        ("$-419.471,24", Decimal("-419471.24")),
        ("$ 0,00", Decimal("0")),
    ],
)
def test_parse_cop(raw: str, expected: Decimal) -> None:
    assert parse_cop(raw) == expected


@pytest.mark.parametrize(
    ("raw", "expected"),
    [("2,1003", Decimal("2.1003")), ("2.13", Decimal("2.13")), ("00,0000", Decimal("0"))],
)
def test_parse_pct(raw: str, expected: Decimal) -> None:
    assert parse_pct(raw) == expected


def test_get_parser_unknown_combo() -> None:
    with pytest.raises(ValueError):
        get_parser(Provider.NUBANK, AccountKind.DEBIT)


# --- Bancolombia credit ---------------------------------------------------


def test_bancolombia_credit() -> None:
    stmt = _parse(Provider.BANCOLOMBIA, AccountKind.CREDIT, "credit_bancolombia.pdf")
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


# --- Bancolombia debit ----------------------------------------------------


def test_bancolombia_debit() -> None:
    stmt = _parse(Provider.BANCOLOMBIA, AccountKind.DEBIT, "debit_movements_bancolombia.pdf")
    assert len(stmt.transactions) == 150

    first = stmt.transactions[0]
    assert first.date == date(2026, 12, 17)
    assert first.merchant == "COMPRA EN Rappi"
    assert first.amount == Decimal("-46950.00")
    assert first.installments == 1
    assert first.interest_rate == Decimal(0)

    # Description that wraps above and below the date line is reassembled.
    wrapped = stmt.transactions[1]
    assert wrapped.merchant == "TRANSF DE JUAN PABLO BLANCO AM"
    assert wrapped.amount == Decimal("34000.00")


# --- NuBank credit --------------------------------------------------------


def test_nubank_credit() -> None:
    stmt = _parse(Provider.NUBANK, AccountKind.CREDIT, "nu_credit.pdf")
    assert len(stmt.transactions) == 36

    first = stmt.transactions[0]
    assert first.date == date(2026, 12, 1)
    assert first.merchant == "Uber Rides*Dl"
    assert first.amount == Decimal("8957.00")
    assert first.installments == 1
    assert first.interest_rate == Decimal("2.13")
    assert first.amount_to_pay == Decimal("8957.00")

    merchants = [t.merchant for t in stmt.transactions]
    # Merchant wrapped onto the year line is rejoined.
    assert "la Pizza Loca El Torit" in merchants
    # Installment purchase carries its remaining balance (wrapped-merchant row).
    anthropic = next(t for t in stmt.transactions if t.merchant.startswith("Anthropic"))
    assert anthropic.installments == 24
    assert anthropic.remaining_balance == Decimal("63193.84")
    # NuBank prints per-row interest, so at least one row has interest_charged > 0.
    assert any(t.interest_charged > 0 for t in stmt.transactions)

    assert stmt.statement_period == "2026-12"
    assert stmt.due_date == date(2026, 12, 23)
    assert stmt.total_debt == Decimal("564470.37")
    assert stmt.min_payment == Decimal("626580.21")
    assert stmt.credit_used == Decimal("3268464.17")
    assert stmt.credit_available == Decimal("3531535.83")
    assert stmt.interest_total == Decimal("61813.10")


# --- RappiCard credit -----------------------------------------------------


def test_rappicard_credit() -> None:
    stmt = _parse(Provider.RAPPICARD, AccountKind.CREDIT, "rappi_credit.pdf")
    assert len(stmt.transactions) == 18

    first = stmt.transactions[0]
    assert first.date == date(2026, 7, 7)
    assert first.merchant == "CINE COLOMBIA"
    assert first.amount == Decimal("69250.00")
    assert first.installments == 3
    assert first.interest_rate == Decimal("2.1300")
    assert first.amount_to_pay == Decimal("23083.33")
    assert first.remaining_balance == Decimal("23083.34")

    # Payment/fee rows (N/A installments) are excluded from purchases.
    assert all("PAGO TARJETA" not in t.merchant for t in stmt.transactions)

    assert stmt.statement_period == "2026-09"
    assert stmt.due_date == date(2026, 9, 15)
    assert stmt.total_payment == Decimal("1381413.42")
    assert stmt.min_payment == Decimal("820485.07")
    assert stmt.credit_used == Decimal("820485.07")
    assert stmt.credit_available == Decimal("2875.50")
    assert stmt.interest_total == Decimal("20686.23")
