"""Bancolombia statement parsers (credit and debit).

Credit rows extract cleanly in reading order and are matched with a single row regex; the page-1
summary is rendered with every character tripled, so it is read from an un-tripled copy. The debit
movements export has descriptions that wrap above and below the date line, so it is reconstructed
from word coordinates instead of text order.
"""

from __future__ import annotations

import re
from collections import defaultdict
from datetime import date
from decimal import Decimal
from io import BytesIO
from typing import Any, ClassVar

import pdfplumber

from lazyaccountant.models import AccountKind, Provider
from lazyaccountant.parsers.base import (
    SPANISH_MONTHS,
    LineCreditParser,
    ParsedStatement,
    ParsedTransaction,
    find_cop,
    parse_cop,
    parse_pct,
    set_period,
    spanish_date,
    untriple,
)

_CREDIT_ROW = re.compile(
    r"^(?P<auth>\d{6})\s+(?P<date>\d{2}/\d{2}/\d{4})\s+(?P<merchant>.+?)\s+"
    r"\$\s*(?P<amount>-?[\d.,]+)\s+(?P<n>\d+)/(?P<m>\d+)\s+"
    r"\$\s*(?P<cuota>-?[\d.,]+)\s+(?P<mrate>[\d.,]+)\s*%\s+"
    r"[\d.,]+\s*%\s+\$\s*(?P<saldo>-?[\d.,]+)$"
)

_DAY = re.compile(r"^\d{1,2}$")


class BancolombiaParser(LineCreditParser):
    """Bancolombia debit and credit statements.

    Credit uses the inherited line-based skeleton; debit overrides ``parse_debit`` with a
    coordinate-based reconstruction because its descriptions wrap around the date line.
    """

    provider: ClassVar[Provider] = Provider.BANCOLOMBIA
    kinds: ClassVar[frozenset[AccountKind]] = frozenset({AccountKind.CREDIT, AccountKind.DEBIT})

    def parse_row(self, row: str) -> ParsedTransaction | None:
        """Match one credit movement line.

        Columns are: authorization number, date, merchant, movement value, installment count
        ``N/M``, monthly cuota, monthly %, annual %, pending balance. Non-movement lines (interest
        and payment postings) lack this shape and return None.
        """
        m = _CREDIT_ROW.match(row)
        if not m:
            return None
        d, mo, y = m.group("date").split("/")
        return ParsedTransaction(
            date=date(int(y), int(mo), int(d)),
            merchant=m.group("merchant").strip(),
            amount=parse_cop(m.group("amount")),
            installments=int(m.group("m")),
            interest_rate=parse_pct(m.group("mrate")),
            amount_to_pay=parse_cop(m.group("cuota")),
            remaining_balance=parse_cop(m.group("saldo")),
            raw_description=row,
        )

    def fill_summary(self, stmt: ParsedStatement, text: str) -> None:
        """Read the page-1 summary, which is rendered with every character tripled."""
        summ = untriple(text)
        stmt.credit_available = find_cop(summ, r"Disponible:\s*\$ ?([\d.,]+)")
        cupo = find_cop(summ, r"Cupo total:\s*\$ ?([\d.,]+)")
        stmt.total_payment = find_cop(summ, r"Pago Total:[\s\S]{0,60}?\$ ?([\d.,]+)")
        stmt.total_debt = stmt.total_payment
        stmt.interest_total = find_cop(summ, r"Intereses corrientes \$ ?([\d.,]+)")
        due = re.search(r"([a-z]{3})\.? (\d{1,2}), (\d{4}) \$ ?([\d.,]+)", summ)
        if due:
            stmt.due_date = spanish_date(due.group(2), due.group(1), due.group(3))
            stmt.min_payment = parse_cop(due.group(4))
        if cupo is not None and stmt.credit_available is not None:
            stmt.credit_used = cupo - stmt.credit_available
        period = re.search(r"(\d{1,2}) (\w{3})\.? - (\d{1,2}) (\w{3})\.? (\d{4})", summ)
        if period:
            set_period(stmt, *period.group(1, 2, 3, 4, 5))

    def parse_debit(self, data: bytes) -> ParsedStatement:
        """Parse the debit movements export page by page, deriving the period from the dates."""
        stmt = ParsedStatement()
        with pdfplumber.open(BytesIO(data)) as pdf:
            for page in pdf.pages:
                stmt.transactions.extend(_parse_debit_page(page.extract_words(use_text_flow=False)))
        dates = [t.date for t in stmt.transactions if t.date]
        if dates:
            stmt.period_start, stmt.period_end = min(dates), max(dates)
            stmt.statement_period = f"{max(dates).year:04d}-{max(dates).month:02d}"
        return stmt


def _parse_debit_page(words: list[dict[str, Any]]) -> list[ParsedTransaction]:
    """Reconstruct one debit page's transactions from word coordinates.

    Words are grouped into visual lines by vertical position. A line with a date at the far left
    and a value at the far right anchors a transaction; description-column words (which may sit on
    the line above or below the date) are assigned to the vertically nearest anchor, so merchants
    that wrap around the date line are rejoined. Description words outside the transaction band are
    dropped to exclude the page header and footer.
    """
    lines: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for w in words:
        lines[round(float(w["top"]))].append(w)

    anchors: list[tuple[int, date, Decimal]] = []
    desc_words: list[tuple[int, float, str]] = []

    for top, line_words in lines.items():
        line_words.sort(key=lambda w: float(w["x0"]))
        texts = [str(w["text"]) for w in line_words]
        anchor = _debit_anchor(line_words, texts)
        if anchor is not None:
            anchors.append((top, anchor[0], anchor[1]))
        for w in line_words:
            x0 = float(w["x0"])
            if 120 <= x0 < 285:
                desc_words.append((top, x0, str(w["text"])))

    if not anchors:
        return []

    anchor_tops = [a[0] for a in anchors]
    lo, hi = min(anchor_tops) - 15, max(anchor_tops) + 15
    desc_words = [(t, x, txt) for (t, x, txt) in desc_words if lo <= t <= hi]

    merchant_parts: dict[int, list[tuple[int, float, str]]] = defaultdict(list)
    for top, x0, txt in desc_words:
        nearest = min(anchor_tops, key=lambda at: abs(at - top))
        merchant_parts[nearest].append((top, x0, txt))

    out: list[ParsedTransaction] = []
    for top, d, amount in anchors:
        parts = sorted(merchant_parts.get(top, []))
        merchant = " ".join(p[2] for p in parts).strip()
        out.append(
            ParsedTransaction(date=d, merchant=merchant, amount=amount, raw_description=merchant)
        )
    return out


def _debit_anchor(
    line_words: list[dict[str, Any]], texts: list[str]
) -> tuple[date, Decimal] | None:
    """Return (date, amount) if a line is a transaction anchor, else None.

    An anchor has its first three tokens forming a ``DD mon YYYY`` date and its value tokens in the
    right-most column (x0 >= 450).
    """
    if len(texts) < 4:
        return None
    if not (_DAY.match(texts[0]) and texts[1].lower().rstrip(".") in SPANISH_MONTHS):
        return None
    d = spanish_date(texts[0], texts[1], texts[2])
    if d is None:
        return None
    value_tokens = [str(w["text"]) for w in line_words if float(w["x0"]) >= 450]
    if not value_tokens:
        return None
    return d, parse_cop("".join(value_tokens))
