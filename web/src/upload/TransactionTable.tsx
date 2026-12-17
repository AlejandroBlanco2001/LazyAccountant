import { money } from "../format";
import type { Transaction } from "../types";

/** Parsed transactions preview. Rows carry the `tx-row` class for test selection. */
export function TransactionTable({ transactions }: { transactions: Transaction[] }) {
  return (
    <div className="card brutal overflow-x-auto bg-base-100">
      <table data-testid="transaction-table" className="table table-sm">
        <thead className="text-base-content">
          <tr className="border-b-2 border-neutral">
            <th>Date</th>
            <th>Merchant</th>
            <th className="text-right">Amount</th>
            <th className="text-right">Inst.</th>
            <th className="text-right">Rate %</th>
            <th className="text-right">To pay</th>
            <th className="text-right">Interest</th>
            <th className="text-right">Remaining</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t, i) => (
            <tr key={i} className="tx-row border-base-300">
              <td className="whitespace-nowrap">{t.date ?? "—"}</td>
              <td>{t.merchant}</td>
              <td className="text-right font-mono">{money(t.amount)}</td>
              <td className="text-right">{t.installments}</td>
              <td className="text-right font-mono">{t.interest_rate}</td>
              <td className="text-right font-mono">{money(t.amount_to_pay)}</td>
              <td className="text-right font-mono">{money(t.interest_charged)}</td>
              <td className="text-right font-mono">{money(t.remaining_balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
