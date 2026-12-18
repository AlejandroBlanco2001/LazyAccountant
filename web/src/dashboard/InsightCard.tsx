import { money, percent, periodRange } from "../format";
import type { AccountInsights } from "../types";

/** One stat inside a card. */
function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wide text-base-content/60">{label}</div>
      <div className="mt-0.5 font-black tracking-tight">{value}</div>
      {hint && <div className="text-xs text-base-content/50">{hint}</div>}
    </div>
  );
}

/** A thin utilization bar; turns amber past 30% and rose past 70%. */
function UtilizationBar({ frac }: { frac: number }) {
  const tone = frac >= 0.7 ? "bg-rose-400" : frac >= 0.3 ? "bg-amber-400" : "bg-emerald-400";
  return (
    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-base-content/10">
      <div className={`h-full ${tone}`} style={{ width: `${Math.min(frac, 1) * 100}%` }} />
    </div>
  );
}

/** One account's money-decision metrics for the selected month. */
export function InsightCard({ card }: { card: AccountInsights }) {
  const isCredit = card.kind === "credit";
  return (
    <li data-testid="insight-card" className="glass lift rounded-2xl p-5">
      <div className="flex items-baseline justify-between gap-3">
        <span data-testid="insight-name" className="font-semibold tracking-tight">
          {card.name}
        </span>
        <span className="font-mono text-sm tracking-widest text-base-content/60">
          ••{card.last4}
        </span>
      </div>
      {card.period_end && (
        <div className="mt-0.5 text-xs text-base-content/50">
          {periodRange(card.period_end.slice(0, 7), card.period_start, card.period_end)}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Stat
          label="Spent this month"
          value={money(card.month_purchased)}
          hint={`${card.month_count} ${card.month_count === 1 ? "purchase" : "purchases"}`}
        />
        {isCredit && (
          <Stat
            label="Hits this bill"
            value={money(card.month_installment)}
            hint="installment portion"
          />
        )}
      </div>

      {isCredit && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <Stat label="Still owed" value={money(card.committed_debt)} hint="future weight" />
          <Stat
            label="Interest paid"
            value={money(card.interest_paid_total)}
            hint="this statement"
          />
        </div>
      )}

      {isCredit && card.utilization !== null && (
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-base-content/60">
              Utilization
            </span>
            <span data-testid="insight-utilization" className="text-sm font-bold">
              {percent(card.utilization)}
            </span>
          </div>
          <UtilizationBar frac={card.utilization} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-base-content/60">
        {card.next_due_date && <span>Due {card.next_due_date}</span>}
        {card.current_debt !== null && <span>Owes {money(card.current_debt)}</span>}
        {card.paying_minimum && (
          <span data-testid="insight-minimum-warning" className="font-bold text-rose-400">
            ⚠ Only paid the minimum
          </span>
        )}
      </div>
    </li>
  );
}
