import { useEffect, useState } from "react";
import { money } from "../format";
import type { AccountPurchases, PurchaseTimeline } from "../types";

function latestRemaining(p: PurchaseTimeline): string {
  return p.cycles[p.cycles.length - 1]?.remaining_balance ?? "0";
}

function payoff(p: PurchaseTimeline): string {
  if (p.months_left === null) return "—";
  if (p.months_left === 0) return "done";
  return `${p.months_left} mo`;
}

/** Installment purchases tracked across the statements that billed them, per account. */
export function FinancedPurchases() {
  const [data, setData] = useState<AccountPurchases[] | null>(null);

  useEffect(() => {
    void fetch("/api/purchases")
      .then((res) => res.json())
      .then((d: AccountPurchases[]) => setData(d));
  }, []);

  if (data === null || data.length === 0) return null;

  return (
    <section data-testid="financed-purchases" className="space-y-4">
      <h2 className="text-sm font-bold uppercase tracking-wide text-base-content/70">
        Financed purchases
      </h2>
      {data.map((acct) => (
        <div key={acct.account_id} className="glass overflow-x-auto rounded-2xl p-2">
          <h3 className="px-3 pt-2 pb-1 font-semibold tracking-tight">{acct.name}</h3>
          <table className="table table-sm text-center">
            <thead className="text-base-content/60">
              <tr className="border-b border-white/15">
                <th className="text-center">Purchase</th>
                <th className="text-center">Amount</th>
                <th className="text-center">Plan</th>
                <th className="text-center">Left</th>
                <th className="text-center">Payoff</th>
              </tr>
            </thead>
            <tbody>
              {acct.purchases.map((p, i) => (
                <tr key={`${p.merchant}-${p.amount}-${i}`} data-testid="purchase-row">
                  <td>
                    {p.merchant}
                    {p.plan_changed && (
                      <span
                        data-testid="plan-changed"
                        className="ml-1 text-xs font-bold text-amber-400"
                      >
                        ⚠
                      </span>
                    )}
                  </td>
                  <td className="font-mono">{money(p.amount)}</td>
                  <td>{p.installments_current} cuotas</td>
                  <td className="font-mono">{money(latestRemaining(p))}</td>
                  <td>{payoff(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
