import { useEffect, useState } from "react";
import { money } from "../format";
import type { AccountPurchases, PurchaseTimeline } from "../types";

function latestRemaining(p: PurchaseTimeline): string {
  return p.cycles[p.cycles.length - 1]?.remaining_balance ?? "0";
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
        <div key={acct.account_id} className="glass rounded-2xl p-5">
          <h3 className="mb-3 font-semibold tracking-tight">{acct.name}</h3>
          <ul className="divide-y divide-base-content/10">
            {acct.purchases.map((p, i) => (
              <li
                key={`${p.merchant}-${p.amount}-${i}`}
                data-testid="purchase-row"
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2"
              >
                <span className="font-medium">{p.merchant}</span>
                <span className="text-sm text-base-content/60">
                  {money(p.amount)} · {p.installments_current} cuotas
                </span>
                <span className="text-sm">left {money(latestRemaining(p))}</span>
                {p.plan_changed && (
                  <span data-testid="plan-changed" className="text-xs font-bold text-amber-400">
                    ⚠ plan changed
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
