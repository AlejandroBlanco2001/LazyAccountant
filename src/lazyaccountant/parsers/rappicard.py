"""RappiCard (Davivienda) credit statement parser.

Transaction rows extract cleanly in reading order; payment/fee rows carry ``N/A`` installments and
are skipped by the row regex requiring an ``N de M`` count.
"""

from __future__ import annotations

import re
from datetime import date
from typing import ClassVar

from lazyaccountant.models import Provider
from lazyaccountant.parsers.base import (
    LineCreditParser,
    ParsedStatement,
    ParsedTransaction,
    find_cop,
    parse_cop,
    parse_pct,
    set_period,
    spanish_date,
)

_ROW = re.compile(
    r"^(?P<card>Virtual|Fisica|F[ií]sica)\s+(?P<date>\d{4}-\d{2}-\d{2})\s+"
    r"(?P<merchant>.+?)\s+\$\s*(?P<valor>-?[\d.,]+)\s+\$\s*(?P<cap>-?[\d.,]+)\s+"
    r"(?P<n>\d+) de (?P<m>\d+)\s+\$\s*(?P<pend>-?[\d.,]+)\s+(?P<mv>[\d,]+)\s*%"
)


class RappiCardParser(LineCreditParser):
    """RappiCard (Davivienda) credit statements."""

    provider: ClassVar[Provider] = Provider.RAPPICARD

    def parse_row(self, row: str) -> ParsedTransaction | None:
        """Match one transaction line.

        Columns are: card, date, merchant, transaction value, billed capital, installment count
        ``N de M``, pending capital, monthly rate, annual rate. Payment and fee rows carry ``N/A``
        installments, so they fail this match and are skipped.
        """
        m = _ROW.match(row)
        if not m:
            return None
        y, mo, d = m.group("date").split("-")
        return ParsedTransaction(
            date=date(int(y), int(mo), int(d)),
            merchant=m.group("merchant").strip(),
            amount=parse_cop(m.group("valor")),
            installments=int(m.group("m")),
            interest_rate=parse_pct(m.group("mv")),
            amount_to_pay=parse_cop(m.group("cap")),
            remaining_balance=parse_cop(m.group("pend")),
            raw_description=row,
        )

    def fill_summary(self, stmt: ParsedStatement, text: str) -> None:
        """Read the page-1 summary labels and the Desde/Hasta billing period.

        See docs/statement-formats.md for this format's layout quirks.
        """
        stmt.total_payment = find_cop(text, r"Pago total\s*\$ ?([\d.,]+)")
        stmt.total_debt = stmt.total_payment
        stmt.min_payment = find_cop(text, r"Pago m[ií]nimo\s*\$ ?([\d.,]+)")
        stmt.interest_total = find_cop(text, r"Intereses corrientes del mes\s*\$ ?([\d.,]+)")
        stmt.credit_used = stmt.total_debt
        limit = find_cop(text, r"Cupo total:\s*\$ ?([\d.,]+)")
        if limit is not None and stmt.credit_used is not None:
            stmt.credit_available = limit - stmt.credit_used
        due = re.search(r"Fecha de pago[\s\S]{0,40}?(\d{1,2}) (\w+)\.? (\d{4})", text)
        if due:
            stmt.due_date = spanish_date(due.group(1), due.group(2), due.group(3))
        period = re.search(
            r"Desde (\d{1,2}) (\w+)\.? (\d{4})[\s\S]{0,20}?Hasta (\d{1,2}) (\w+)\.? (\d{4})", text
        )
        if period:
            set_period(
                stmt, period.group(1), period.group(2), period.group(4), period.group(5),
                period.group(6),
            )  # fmt: skip
            start = spanish_date(period.group(1), period.group(2), period.group(3))
            if start:
                stmt.period_start = start
