"""Local MCP server exposing the read-only money-decision views as tools.

Mirrors the ``/api`` read endpoints (dashboard, overview, trends, purchases, accounts) so Claude
Code can query spending insights directly. It reads SQLite through the same ``build_*`` functions
the API uses, so the FastAPI server does not need to be running. Statement upload/import stays in
the web UI — file uploads and the "never save the file" constraint don't belong in a chat tool.
"""

from typing import Any

from mcp.server.mcpserver import MCPServer
from sqlmodel import Session, select

from lazyaccountant.analytics import (
    build_account_purchases,
    build_dashboard,
    build_overview,
    build_trends,
)
from lazyaccountant.db import ENGINE
from lazyaccountant.models import Account, StatementSummary, Transaction

mcp = MCPServer("LazyAccountant")


def _load(session: Session) -> tuple[list[Account], list[Transaction], list[StatementSummary]]:
    """Load the three tables the aggregations operate on."""
    return (
        list(session.exec(select(Account)).all()),
        list(session.exec(select(Transaction)).all()),
        list(session.exec(select(StatementSummary)).all()),
    )


@mcp.tool()
def list_accounts() -> list[dict[str, Any]]:
    """List the user's bank accounts, each with its name, last 4 digits, kind, and provider."""
    with Session(ENGINE) as session:
        return [a.model_dump(mode="json") for a in session.exec(select(Account)).all()]


@mcp.tool()
def get_dashboard(month: str | None = None) -> dict[str, Any]:
    """Per-account spending insights for one statement cycle, plus totals across cards.

    ``month`` is a ``YYYY-MM`` statement period; omit it for the newest cycle with data. Each card
    reports spend (both as purchases committed and installment billed this cycle), committed debt,
    interest paid, current debt, credit utilization, and the next due date.
    """
    with Session(ENGINE) as session:
        return build_dashboard(*_load(session), month).model_dump(mode="json")


@mcp.tool()
def get_overview() -> dict[str, Any]:
    """Accumulated position across all cards: total/committed debt, credit used/available,
    utilization, open installment plans, recurring monthly cuota load, all-time interest paid,
    and the soonest due date. Drawn from each card's latest statement snapshot."""
    with Session(ENGINE) as session:
        return build_overview(*_load(session)).model_dump(mode="json")


@mcp.tool()
def get_trends() -> dict[str, Any]:
    """Time series for charting: per-card debt/utilization/interest trajectories over statement
    cycles, plus monthly spend (purchased vs installment) across all cards."""
    with Session(ENGINE) as session:
        return build_trends(*_load(session)).model_dump(mode="json")


@mcp.tool()
def get_purchases() -> list[dict[str, Any]]:
    """Per-account financed (installment) purchases, each tracked across the cycles that billed it,
    with remaining balance, current installment plan, whether the plan changed, and months left."""
    with Session(ENGINE) as session:
        accounts = list(session.exec(select(Account)).all())
        transactions = list(session.exec(select(Transaction)).all())
        return [p.model_dump(mode="json") for p in build_account_purchases(accounts, transactions)]


def main() -> None:
    """Run the MCP server over stdio (how Claude Code launches it)."""
    mcp.run()


if __name__ == "__main__":
    main()
