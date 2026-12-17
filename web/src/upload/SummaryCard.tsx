import { money } from "../format";
import type { Summary } from "../types";

/** Statement summary snapshot as a grid of stat tiles. */
export function SummaryCard({ summary }: { summary: Summary }) {
  const rows: [string, string | null][] = [
    ["Period", summary.statement_period || null],
    ["Due date", summary.due_date],
    ["Total payment", summary.total_payment],
    ["Minimum payment", summary.min_payment],
    ["Credit used", summary.credit_used],
    ["Credit available", summary.credit_available],
    ["Interest this period", summary.interest_total],
  ];
  return (
    <div data-testid="summary-card" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {rows.map(([label, value]) => {
        const text = label === "Period" || label === "Due date" ? (value ?? "—") : money(value);
        return (
          <div key={label} className="card brutal-sm summary-tile bg-base-200">
            <div className="card-body gap-1 p-3">
              <div className="text-xs font-bold uppercase tracking-wide text-base-content/50">
                {label}
              </div>
              <div className="font-black tracking-tight">{text}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
