"""NuBank credit statement parser.

Each transaction's numeric columns sit on one physical line, but the year splits onto the next
line and long merchants wrap there too (plus ``↪`` payment/FX sub-lines). ``iter_rows`` therefore
reassembles logical rows before ``parse_row`` matches them.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from decimal import Decimal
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

_START = re.compile(r"^\d{2} [A-Z]{3}(?: \d{4})? ")
_AMOUNT = re.compile(r"\$ ?(-?[\d.,]+)")
_INSTALL = re.compile(r"(\d+) de (\d+)")
_PCT = re.compile(r"([\d.]+)%")
_YEAR = re.compile(r"\b(\d{4})\b")
_FOOTER = ("Nu Financiera", "NIT", "Fecha Descripción")


class NubankParser(LineCreditParser):
    """NuBank credit statements, whose transaction rows wrap across physical lines."""

    provider: ClassVar[Provider] = Provider.NUBANK

    def iter_rows(self, text: str) -> Iterable[str]:
        """Reassemble logical rows from physical lines.

        A row starts at "DD MON ..." and absorbs its wrap lines — the split-off year, a short
        merchant tail, or "↪" payment/FX sub-lines — while stopping before the next row or footer
        prose.
        """
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        rows: list[str] = []
        i = 0
        while i < len(lines):
            if not _START.match(lines[i]):
                i += 1
                continue
            had_year = re.match(r"^\d{2} [A-Z]{3} \d{4} ", lines[i]) is not None
            parts = [lines[i]]
            j = i + 1
            while j < len(lines) and len(parts) < 4 and _is_wrap(lines[j], had_year):
                parts.append(lines[j])
                j += 1
            rows.append(" ".join(parts))
            i = j
        return rows

    def parse_row(self, row: str) -> ParsedTransaction | None:
        """Parse one reassembled logical row.

        The five amount columns are value, monthly value, interest charged, amount due this month,
        and remaining balance. Rows with fewer amounts are payments or other non-purchases and are
        skipped, as are "Pago" rows. The merchant is the text before the first amount joined with
        the wrapped tail after the last amount, minus the split-off year.
        """
        body = re.sub(r"^\d{2} [A-Z]{3} ", "", row)
        body = body.split("↪", 1)[0].strip()

        first = body.find("$")
        if first == -1:
            return None
        amounts = _AMOUNT.findall(body)
        if len(amounts) < 5:
            return None

        year_m = _YEAR.search(body)
        year = int(year_m.group(1)) if year_m else 0

        pre = body[:first]
        last = list(_AMOUNT.finditer(body))[-1]
        tail = body[last.end() :]
        merchant = f"{pre} {_YEAR.sub('', tail)}".strip()
        merchant = re.sub(r"^\d{4}\s*", "", merchant)
        merchant = re.sub(r"\s+", " ", merchant).strip()
        if merchant.lower().startswith("pago"):
            return None

        install = _INSTALL.search(body)
        pct = _PCT.search(body)
        day_mon = re.match(r"^(\d{2}) ([A-Z]{3})", row)
        d = (
            spanish_date(day_mon.group(1), day_mon.group(2), str(year))
            if day_mon and year
            else None
        )

        return ParsedTransaction(
            date=d,
            merchant=merchant,
            amount=parse_cop(amounts[0]),
            installments=int(install.group(2)) if install else 1,
            interest_rate=parse_pct(pct.group(1)) if pct else Decimal(0),
            interest_charged=parse_cop(amounts[2]),
            amount_to_pay=parse_cop(amounts[3]),
            remaining_balance=parse_cop(amounts[4]),
            raw_description=row,
        )

    def fill_summary(self, stmt: ParsedStatement, text: str) -> None:
        """Read the page-1 summary labels and the billing period range.

        See docs/statement-formats.md for this format's label-mapping quirks.
        """
        stmt.min_payment = find_cop(text, r"PAGO M[IÍ]NIMO\s*\$ ?([\d.,]+)")
        stmt.total_debt = find_cop(text, r"DEUDA TOTAL[^$]*\$ ?([\d.,]+)")
        stmt.total_payment = stmt.min_payment
        stmt.credit_used = find_cop(text, r"Usado\s+Disponible\s*\n?\$ ?([\d.,]+)")
        stmt.credit_available = find_cop(text, r"Disponible[\s\S]{0,40}?\$[\d.,]+\s*\$ ?([\d.,]+)")
        stmt.interest_total = find_cop(text, r"Intereses \+ ?\$ ?([\d.,]+)")
        due = re.search(r"(\d{2}) ([A-Z]{3}) (\d{4})", text)
        if due:
            stmt.due_date = spanish_date(due.group(1), due.group(2), due.group(3))
        period = re.search(r"(\d{2}) ([A-Z]{3}) (\d{4}) - (\d{2}) ([A-Z]{3})", text)
        if period:
            set_period(
                stmt, period.group(1), period.group(2), period.group(4), period.group(5),
                period.group(3),
            )  # fmt: skip


def _is_wrap(line: str, had_inline_year: bool) -> bool:
    """Is ``line`` a wrap of the current transaction (not a new row or footer prose)?

    A wrap is the split-off year line (optionally with a merchant tail), a "↪" payment/FX
    sub-line, or a short merchant tail that followed an inline-year start line (e.g. "Claude Sub").
    """
    if _START.match(line) or line.startswith(_FOOTER):
        return False
    if re.match(r"^\d{4}\b", line):
        return True
    if "↪" in line:
        return True
    return had_inline_year and "$" not in line and len(line) <= 20
