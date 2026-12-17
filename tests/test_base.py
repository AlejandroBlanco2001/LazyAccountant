"""Tests for the shared parsing primitives and the parser registry."""

from decimal import Decimal

import pytest

from lazyaccountant.models import AccountKind, Provider
from lazyaccountant.parsers import get_parser, parse_cop, parse_pct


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
