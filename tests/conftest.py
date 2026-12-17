"""Shared fixtures for the parser golden tests."""

from collections.abc import Callable
from pathlib import Path

import pytest

from lazyaccountant.models import AccountKind, Provider
from lazyaccountant.parsers import ParsedStatement, get_parser

SAMPLES = Path(__file__).resolve().parent.parent / "samples"

Parse = Callable[[Provider, AccountKind, str], ParsedStatement]


@pytest.fixture
def parse() -> Parse:
    """Return a helper that parses a committed sample PDF for a provider/kind."""

    def _parse(provider: Provider, kind: AccountKind, filename: str) -> ParsedStatement:
        return get_parser(provider, kind)((SAMPLES / filename).read_bytes())

    return _parse
