import { money } from "../format";
import type { Transaction } from "../types";

/** Parsed transactions preview. Rows carry the `tx-row` class for test selection. */
export function TransactionTable({ transactions }: { transactions: Transaction[] }) {
  return (
    <div className="glass overflow-x-auto rounded-2xl p-2">
      <table data-testid="transaction-table" className="table table-sm text-center">
        <thead className="text-base-content/70">
          <tr className="border-b border-white/15">
            <th className="text-center">Date</th>
            <th className="text-center">Merchant</th>
            <th className="text-center">Amount</th>
            <th className="text-center">Inst.</th>
            <th className="text-center">Rate %</th>
            <th className="text-center">To pay</th>
            <th className="text-center">Interest</th>
            <th className="text-center">Remaining</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t, i) => (
            <tr key={i} className="tx-row border-white/5">
              <td className="whitespace-nowrap">{t.date ?? "—"}</td>
              <td>{t.merchant}</td>
              <td className="font-mono">{money(t.amount)}</td>
              <td>{t.installments}</td>
              <td className="font-mono">{t.interest_rate}</td>
              <td className="font-mono">{money(t.amount_to_pay)}</td>
              <td className="font-mono">{money(t.interest_charged)}</td>
              <td className="font-mono">{money(t.remaining_balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
