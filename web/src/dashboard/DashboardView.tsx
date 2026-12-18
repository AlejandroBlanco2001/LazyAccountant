import { useEffect, useState } from "react";
import { money, periodRange } from "../format";
import type { Dashboard, Trends } from "../types";
import { FinancedPurchases } from "./FinancedPurchases";
import { InsightCard } from "./InsightCard";
import { OverviewPanel } from "./OverviewPanel";
import { Tip } from "./Tip";
import { TrendCharts } from "./TrendCharts";

type Sub = "overview" | "statement" | "trends" | "purchases";

const SUBS: { id: Sub; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "statement", label: "Statement" },
  { id: "trends", label: "Trends" },
  { id: "purchases", label: "Purchases" },
];

/** A headline total tile across all cards. */
function Total({ label, value, tip }: { label: string; value: string; tip: string }) {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="text-xs font-bold uppercase tracking-wide text-base-content/60">
        <Tip text={tip}>{label}</Tip>
      </div>
      <div className="mt-0.5 text-xl font-black tracking-tight">{value}</div>
    </div>
  );
}

/** The selected statement cycle: picker, totals, and a card per account. */
function StatementPanel({ data, onMonth }: { data: Dashboard; onMonth: (m: string) => void }) {
  return (
    <div className="space-y-8">
      <div className="flex items-center gap-2">
        <label htmlFor="month" className="text-sm text-base-content/70">
          Statement
        </label>
        <select
          id="month"
          data-testid="dashboard-month"
          value={data.month ?? ""}
          onChange={(e) => onMonth(e.target.value)}
          className="glass rounded-full px-4 py-1.5 text-sm font-semibold"
        >
          {data.months_available.map((o) => (
            <option key={o.period} value={o.period}>
              {periodRange(o.period, o.start, o.end)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Total
          label="Spent this period"
          value={money(data.totals.month_purchased)}
          tip="Full value of purchases made during this statement's billing window, across all cards."
        />
        <Total
          label="Hits this bill"
          value={money(data.totals.month_installment)}
          tip="This cycle's installment payments (cuotas) due across all cards."
        />
        <Total
          label="Still owed"
          value={money(data.totals.committed_debt)}
          tip="Remaining balance on open installment plans across all cards."
        />
        <Total
          label="Interest paid"
          value={money(data.totals.interest_paid_total)}
          tip="Interest charged this cycle across all cards."
        />
      </div>

      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {data.accounts.map((card) => (
          <InsightCard key={card.account_id} card={card} />
        ))}
      </ul>
    </div>
  );
}

/** Trend charts, fetched when the Trends sub-view is first shown. */
function TrendsPanel() {
  const [trends, setTrends] = useState<Trends | null>(null);

  useEffect(() => {
    void fetch("/api/trends")
      .then((res) => res.json())
      .then((t: Trends) => setTrends(t));
  }, []);

  if (trends === null) return <p className="text-base-content/70">Loading…</p>;
  return <TrendCharts trends={trends} />;
}

/**
 * Dashboard tab: a sub-nav over Overview (accumulated position), Statement (the selected cycle),
 * Trends, and Purchases — so it reads as distinct views rather than one long scroll.
 *
 * `month` is the user's selection; null means "let the server pick the newest with data", which it
 * echoes back as `data.month` (so the picker shows it without a second fetch).
 */
export function DashboardView() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [sub, setSub] = useState<Sub>("overview");

  useEffect(() => {
    const qs = month ? `?month=${month}` : "";
    void fetch(`/api/dashboard${qs}`)
      .then((res) => res.json())
      .then((d: Dashboard) => setData(d));
  }, [month]);

  if (data === null) return <p className="text-base-content/70">Loading…</p>;

  if (data.months_available.length === 0) {
    return (
      <p data-testid="dashboard-empty" className="text-base-content/70">
        No transactions yet. Upload a statement to see your spending.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <nav role="tablist" className="glass inline-flex gap-1 rounded-full p-1">
        {SUBS.map((s) => (
          <button
            key={s.id}
            role="tab"
            data-testid={`subtab-${s.id}`}
            onClick={() => setSub(s.id)}
            className={`lift cursor-pointer rounded-full px-4 py-1 text-sm font-semibold transition-colors ${
              sub === s.id
                ? "bg-primary text-primary-content"
                : "text-base-content/70 hover:text-base-content"
            }`}
          >
            {s.label}
          </button>
        ))}
      </nav>

      {sub === "overview" && <OverviewPanel />}
      {sub === "statement" && <StatementPanel data={data} onMonth={setMonth} />}
      {sub === "trends" && <TrendsPanel />}
      {sub === "purchases" && <FinancedPurchases />}
    </div>
  );
}
