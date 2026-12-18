import { useEffect, useState } from "react";
import { money, periodRange } from "../format";
import type { Dashboard, Trends } from "../types";
import { FinancedPurchases } from "./FinancedPurchases";
import { InsightCard } from "./InsightCard";
import { Tip } from "./Tip";
import { TrendCharts } from "./TrendCharts";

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

/**
 * Dashboard tab: pick a month, see per-card spend and the weight of what's still owed.
 *
 * `month` is the user's selection; null means "let the server pick the newest with data", which it
 * echoes back as `data.month` (so the picker shows it without a second fetch). Trends span every
 * period, so they're month-independent and fetched once.
 */
export function DashboardView() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [trends, setTrends] = useState<Trends | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  useEffect(() => {
    const qs = month ? `?month=${month}` : "";
    void fetch(`/api/dashboard${qs}`)
      .then((res) => res.json())
      .then((d: Dashboard) => setData(d));
  }, [month]);

  useEffect(() => {
    void fetch("/api/trends")
      .then((res) => res.json())
      .then((t: Trends) => setTrends(t));
  }, []);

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <label htmlFor="month" className="text-sm text-base-content/70">
            Statement
          </label>
          <select
            id="month"
            data-testid="dashboard-month"
            value={data.month ?? ""}
            onChange={(e) => setMonth(e.target.value)}
            className="glass rounded-full px-4 py-1.5 text-sm font-semibold"
          >
            {data.months_available.map((o) => (
              <option key={o.period} value={o.period}>
                {periodRange(o.period, o.start, o.end)}
              </option>
            ))}
          </select>
        </div>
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

      {trends && <TrendCharts trends={trends} />}

      <FinancedPurchases />
    </div>
  );
}
