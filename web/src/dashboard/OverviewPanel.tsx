import { useEffect, useState } from "react";
import { money, percent } from "../format";
import type { Overview } from "../types";
import { Tip } from "./Tip";

/** A headline tile in the overview grid. */
function Tile({ label, value, tip }: { label: string; value: string; tip: string }) {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="text-xs font-bold uppercase tracking-wide text-base-content/60">
        <Tip text={tip}>{label}</Tip>
      </div>
      <div className="mt-0.5 text-xl font-black tracking-tight">{value}</div>
    </div>
  );
}

/** Accumulated position across all cards — the "where do I stand right now" view. */
export function OverviewPanel() {
  const [data, setData] = useState<Overview | null>(null);

  useEffect(() => {
    void fetch("/api/overview")
      .then((res) => res.json())
      .then((d: Overview) => setData(d));
  }, []);

  if (data === null) return <p className="text-base-content/70">Loading…</p>;

  return (
    <div data-testid="overview-panel" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tile
        label="Total debt"
        value={money(data.total_debt)}
        tip="Total outstanding balance across all cards, from each card's latest statement."
      />
      <Tile
        label="Still owed"
        value={money(data.committed_debt)}
        tip="Remaining balance on open installment plans across all cards — your future weight."
      />
      <Tile
        label="Interest paid"
        value={money(data.interest_paid_all_time)}
        tip="All interest charged across every statement ever — the real cost of financing so far."
      />
      <Tile
        label="Utilization"
        value={percent(data.utilization)}
        tip="Credit used ÷ total limit across all cards. Above ~30% can weigh on your credit score."
      />
      <Tile
        label="Credit available"
        value={money(data.credit_available)}
        tip="Unused credit across all cards."
      />
      <Tile
        label="Monthly cuotas"
        value={money(data.monthly_installment_load)}
        tip="Recurring installment payment owed next cycle from still-open plans, across all cards."
      />
      <Tile
        label="Open plans"
        value={String(data.open_plans)}
        tip="Number of installment plans still being paid off across all cards."
      />
      <Tile
        label="Next due"
        value={data.next_due_date ?? "—"}
        tip="Earliest payment due date across all cards."
      />
    </div>
  );
}
