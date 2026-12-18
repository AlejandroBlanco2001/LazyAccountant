import { money, percent, periodRange } from "../format";
import type { AccountInsights } from "../types";
import { Tip } from "./Tip";

/** One stat inside a card. */
function Stat({
  label,
  value,
  hint,
  tip,
}: {
  label: string;
  value: string;
  hint?: React.ReactNode;
  tip?: string;
}) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wide text-base-content/60">
        {tip ? <Tip text={tip}>{label}</Tip> : label}
      </div>
      <div className="mt-0.5 font-black tracking-tight">{value}</div>
      {hint && <div className="text-xs text-base-content/50">{hint}</div>}
    </div>
  );
}

/** Arrow + percent change of this cycle's spend against the previous one (up = rose). */
function SpendDelta({ current, prev }: { current: string; prev: string }) {
  const diff = Number(current) - Number(prev);
  if (Number(prev) === 0 || diff === 0) return null;
  const pct = Math.round((diff / Number(prev)) * 100);
  const up = diff > 0;
  return (
    <span
      data-testid="spend-delta"
      className={`font-bold ${up ? "text-rose-400" : "text-emerald-400"}`}
    >
      {up ? "▲" : "▼"} {Math.abs(pct)}% vs last
    </span>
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

/** One account's money-decision metrics for the selected statement. */
export function InsightCard({ card }: { card: AccountInsights }) {
  const isCredit = card.kind === "credit";
  const purchases = `${card.month_count} ${card.month_count === 1 ? "purchase" : "purchases"}`;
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
          label="Spent this period"
          value={money(card.month_purchased)}
          tip="Full value of purchases made during this statement's billing window."
          hint={
            <span className="flex flex-wrap items-center gap-x-2">
              {purchases}
              {card.prev_purchased !== null && (
                <SpendDelta current={card.month_purchased} prev={card.prev_purchased} />
              )}
            </span>
          }
        />
        {isCredit && (
          <Stat
            label="Hits this bill"
            value={money(card.month_installment)}
            tip="This cycle's installment payments (cuotas) due on this statement."
            hint="installment portion"
          />
        )}
      </div>

      {isCredit && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <Stat
            label="Still owed"
            value={money(card.committed_debt)}
            tip="Remaining balance on open installment plans — payments you've already committed to."
            hint="future weight"
          />
          <Stat
            label="Interest paid"
            value={money(card.interest_paid_total)}
            tip="Interest charged on this statement."
            hint="this statement"
          />
        </div>
      )}

      {isCredit && card.free_to_spend !== null && (
        <div className="mt-4">
          <Stat
            label="Free to spend"
            value={money(card.free_to_spend)}
            tip="Available credit minus next cycle's committed cuotas."
            hint="available credit, net of committed cuotas"
          />
        </div>
      )}

      {isCredit && card.utilization !== null && (
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-base-content/60">
              <Tip text="Credit used ÷ limit. Above ~30% can weigh on your credit score.">
                Utilization
              </Tip>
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
