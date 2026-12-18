"""Tests for the statement-cycle upsert in persist_statement (in-memory DB, no HTTP)."""

from datetime import date
from decimal import Decimal

from sqlmodel import Session, SQLModel, create_engine, select

from lazyaccountant.main import persist_statement
from lazyaccountant.models import Account, AccountKind, Provider, StatementSummary, Transaction
from lazyaccountant.parsers import ParsedStatement, ParsedTransaction


def _session() -> Session:
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False})
    SQLModel.metadata.create_all(engine)
    session = Session(engine)
    session.add(
        Account(id=1, name="Nu", last4="1234", kind=AccountKind.CREDIT, provider=Provider.NUBANK)
    )
    session.commit()
    return session


def _pt(
    merchant: str,
    amount: str,
    installments: int = 1,
    cuota: str = "0",
    pend: str = "0",
    d: date = date(2026, 11, 5),
) -> ParsedTransaction:
    return ParsedTransaction(
        date=d,
        merchant=merchant,
        amount=Decimal(amount),
        installments=installments,
        amount_to_pay=Decimal(cuota),
        remaining_balance=Decimal(pend),
        raw_description=f"{merchant} {installments}",
    )


def _stmt(
    period: str, transactions: list[ParsedTransaction], **summary: Decimal
) -> ParsedStatement:
    return ParsedStatement(
        transactions=transactions,
        statement_period=period,
        period_start=date(2026, 11, 1),
        period_end=date(2026, 11, 30),
        **summary,
    )


def test_reupload_same_cycle_updates_in_place_without_duplicating() -> None:
    session = _session()
    first = _stmt("2026-11", [_pt("Shop", "300000", 3, "100000", "200000"), _pt("Cafe", "5000")])
    r1 = persist_statement(session, first, 1)
    assert (r1.imported, r1.updated) == (2, 0)

    # The Shop purchase is re-planned 3 -> 2 installments; amount (identity) is unchanged.
    again = _stmt("2026-11", [_pt("Shop", "300000", 2, "150000", "150000"), _pt("Cafe", "5000")])
    r2 = persist_statement(session, again, 1)
    assert (r2.imported, r2.updated) == (0, 2)

    rows = session.exec(select(Transaction)).all()
    assert len(rows) == 2  # no duplicates
    shop = next(t for t in rows if t.merchant == "Shop")
    assert shop.installments == 2
    assert shop.remaining_balance == Decimal("150000")


def test_new_cycle_appends_rows() -> None:
    session = _session()
    persist_statement(session, _stmt("2026-11", [_pt("Shop", "300000", 3, "100000", "200000")]), 1)
    r = persist_statement(
        session, _stmt("2026-12", [_pt("Shop", "300000", 3, "100000", "100000")]), 1
    )
    assert (r.imported, r.updated) == (1, 0)
    shop_rows = session.exec(select(Transaction).where(Transaction.merchant == "Shop")).all()
    assert {t.statement_period for t in shop_rows} == {"2026-11", "2026-12"}


def test_update_preserves_category() -> None:
    session = _session()
    persist_statement(session, _stmt("2026-11", [_pt("Shop", "300000", 3, "100000", "200000")]), 1)
    shop = session.exec(select(Transaction)).one()
    shop.category_id = 7
    session.add(shop)
    session.commit()

    persist_statement(session, _stmt("2026-11", [_pt("Shop", "300000", 2, "150000", "150000")]), 1)
    assert session.exec(select(Transaction)).one().category_id == 7


def test_identical_same_cycle_purchases_are_kept_distinct() -> None:
    session = _session()
    twice = [_pt("Cafe", "5000"), _pt("Cafe", "5000")]
    r1 = persist_statement(session, _stmt("2026-11", twice), 1)
    assert (r1.imported, r1.updated) == (2, 0)
    r2 = persist_statement(session, _stmt("2026-11", twice), 1)
    assert (r2.imported, r2.updated) == (0, 2)
    assert len(session.exec(select(Transaction)).all()) == 2


def test_summary_upsert_replaces_and_cleans_duplicates() -> None:
    session = _session()
    session.add(StatementSummary(account_id=1, statement_period="2026-11", total_debt=Decimal("1")))
    session.add(StatementSummary(account_id=1, statement_period="2026-11", total_debt=Decimal("2")))
    session.commit()

    persist_statement(session, _stmt("2026-11", [], total_debt=Decimal("999")), 1)
    summaries = session.exec(
        select(StatementSummary).where(StatementSummary.statement_period == "2026-11")
    ).all()
    assert len(summaries) == 1
    assert summaries[0].total_debt == Decimal("999")
