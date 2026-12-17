import type { Account } from "../types";
import { AccountCard } from "./AccountCard";

/** The list of existing accounts, or an empty state when there are none. */
export function AccountList({ accounts }: { accounts: Account[] }) {
  return (
    <div className="lg:col-span-3">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-base-content/70">
        Your accounts
      </h2>
      {accounts.length === 0 ? (
        <p
          data-testid="accounts-empty"
          className="glass rounded-2xl p-6 text-base-content/70 italic"
        >
          Nothing here yet — create your first account.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {accounts.map((a) => (
            <AccountCard key={a.id} account={a} />
          ))}
        </ul>
      )}
    </div>
  );
}
