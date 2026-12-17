"""Statement parsers: one module per provider, dispatched by ``get_parser``."""

from __future__ import annotations

from collections.abc import Callable

from lazyaccountant.models import AccountKind, Provider
from lazyaccountant.parsers.bancolombia import BancolombiaParser
from lazyaccountant.parsers.base import (
    ParsedStatement,
    ParsedTransaction,
    StatementParser,
    extract_text,
    parse_cop,
    parse_pct,
)
from lazyaccountant.parsers.nubank import NubankParser
from lazyaccountant.parsers.rappicard import RappiCardParser

__all__ = [
    "ParsedStatement",
    "ParsedTransaction",
    "StatementParser",
    "extract_text",
    "get_parser",
    "parse_cop",
    "parse_pct",
]

_PARSERS: dict[Provider, StatementParser] = {
    p.provider: p for p in (BancolombiaParser(), NubankParser(), RappiCardParser())
}


def get_parser(provider: Provider, kind: AccountKind) -> Callable[[bytes], ParsedStatement]:
    """Return a ``bytes -> ParsedStatement`` callable for the provider/kind combination."""
    parser = _PARSERS.get(provider)
    if parser is None or kind not in parser.kinds:
        raise ValueError(f"No parser for provider={provider} kind={kind}")
    return lambda data: parser.parse(data, kind)
