"""Shared parsing primitives and the ``StatementParser`` template.

Local, plain-text parsing only — no AI, no OCR. Each provider lives in its own module and
subclasses ``StatementParser``. ``parse`` is the template method: it validates the kind and
dispatches to ``parse_credit`` / ``parse_debit``. ``LineCreditParser`` adds the credit skeleton
(iterate rows, parse each, then fill the summary) that the three credit formats share.
"""

from __future__ import annotations

import re
from abc import ABC, abstractmethod
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from io import BytesIO
from typing import ClassVar

import pdfplumber

from lazyaccountant.models import AccountKind, Provider


@dataclass
class ParsedTransaction:
    """A single transaction extracted from a statement, provider-agnostic."""

    date: date | None
    merchant: str
    amount: Decimal
    installments: int = 1
    interest_rate: Decimal = Decimal(0)
    amount_to_pay: Decimal = Decimal(0)
    interest_charged: Decimal = Decimal(0)
    remaining_balance: Decimal = Decimal(0)
    raw_description: str = ""


@dataclass
class ParsedStatement:
    """Everything parsed from one statement: its transactions and summary snapshot."""

    transactions: list[ParsedTransaction] = field(default_factory=list)
    statement_period: str = ""
    period_start: date | None = None
    period_end: date | None = None
    due_date: date | None = None
    total_debt: Decimal | None = None
    credit_used: Decimal | None = None
    credit_available: Decimal | None = None
    min_payment: Decimal | None = None
    total_payment: Decimal | None = None
    amount_paid: Decimal | None = None
    interest_total: Decimal | None = None


SPANISH_MONTHS = {
    "ene": 1, "feb": 2, "mar": 3, "abr": 4, "may": 5, "jun": 6,
    "jul": 7, "ago": 8, "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dic": 12,
}  # fmt: skip


def parse_cop(s: str) -> Decimal:
    """Parse a Colombian-peso amount: ``.`` thousands separator, ``,`` decimal."""
    cleaned = s.strip().replace("$", "").replace(" ", "")
    negative = cleaned.startswith("-")
    cleaned = cleaned.lstrip("-")
    cleaned = cleaned.replace(".", "").replace(",", ".")
    value = Decimal(cleaned) if cleaned else Decimal(0)
    return -value if negative else value


def parse_pct(s: str) -> Decimal:
    """Parse an interest percentage. Comma-decimal (``2,1300``) and dot-decimal (``2.13``)."""
    cleaned = s.strip().rstrip("%").strip()
    if "," in cleaned:
        cleaned = cleaned.replace(".", "").replace(",", ".")
    return Decimal(cleaned) if cleaned else Decimal(0)


def spanish_date(day: str, month: str, year: str) -> date | None:
    """Build a date from day/year numbers and a Spanish month name, or None if unrecognized."""
    month_num = SPANISH_MONTHS.get(month.lower().rstrip("."))
    if month_num is None:
        return None
    return date(int(year), month_num, int(day))


def set_period(
    stmt: ParsedStatement, day1: str, mon1: str, day2: str, mon2: str, year: str
) -> None:
    """Set period_start/end + a normalized ``YYYY-MM`` statement_period from a billing range.

    ``year`` applies to the end date; if the start month is later than the end month the range
    crossed a year boundary and the start is pulled back one year.
    """
    end = spanish_date(day2, mon2, year)
    start = spanish_date(day1, mon1, year)
    if start and end and start > end:
        start = start.replace(year=start.year - 1)
    stmt.period_start = start
    stmt.period_end = end
    if end:
        stmt.statement_period = f"{end.year:04d}-{end.month:02d}"


def extract_text(data: bytes) -> str:
    """Full statement text, pages joined with newlines."""
    with pdfplumber.open(BytesIO(data)) as pdf:
        return "\n".join(page.extract_text() or "" for page in pdf.pages)


def find_cop(text: str, pattern: str) -> Decimal | None:
    """Search ``text`` for ``pattern`` and parse its first group as a peso amount, else None."""
    m = re.search(pattern, text)
    return parse_cop(m.group(1)) if m else None


def untriple(text: str) -> str:
    """Collapse Bancolombia's tripled-character rendering (``$$$111...`` -> ``$11...``).

    Only tokens that are exactly a 3x repeat of each character are collapsed, so normal tokens
    (amounts, merchants) are left untouched. A no-op for providers that don't triple.
    """

    def fix(m: re.Match[str]) -> str:
        tok = m.group()
        if len(tok) >= 3 and len(tok) % 3 == 0:
            base = tok[::3]
            if "".join(c * 3 for c in base) == tok:
                return base
        return tok

    return re.sub(r"\S+", fix, text)


class StatementParser(ABC):
    """Base for all providers. ``parse`` is the template method dispatching on account kind."""

    provider: ClassVar[Provider]
    kinds: ClassVar[frozenset[AccountKind]]

    def parse(self, data: bytes, kind: AccountKind) -> ParsedStatement:
        if kind not in self.kinds:
            raise ValueError(f"No parser for provider={self.provider} kind={kind}")
        if kind is AccountKind.CREDIT:
            return self.parse_credit(data)
        return self.parse_debit(data)

    def parse_credit(self, data: bytes) -> ParsedStatement:
        raise NotImplementedError

    def parse_debit(self, data: bytes) -> ParsedStatement:
        raise NotImplementedError


class LineCreditParser(StatementParser):
    """Credit skeleton shared by the three credit formats.

    Subclasses provide ``parse_row`` (one row -> transaction, or ``None`` to skip) and
    ``fill_summary``. ``iter_rows`` defaults to physical text lines; providers whose rows wrap
    across lines (NuBank) override it to yield reassembled logical rows.
    """

    kinds = frozenset({AccountKind.CREDIT})

    def parse_credit(self, data: bytes) -> ParsedStatement:
        text = extract_text(data)
        stmt = ParsedStatement()
        for row in self.iter_rows(text):
            tx = self.parse_row(row)
            if tx is not None:
                stmt.transactions.append(tx)
        self.fill_summary(stmt, text)
        return stmt

    def iter_rows(self, text: str) -> Iterable[str]:
        return [line.strip() for line in text.splitlines()]

    @abstractmethod
    def parse_row(self, row: str) -> ParsedTransaction | None: ...

    @abstractmethod
    def fill_summary(self, stmt: ParsedStatement, text: str) -> None: ...
