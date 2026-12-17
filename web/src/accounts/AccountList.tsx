import type { Account } from "../types";
import { AccountCard } from "./AccountCard";

/** The list of existing accounts, or an empty state when there are none. */
export function AccountList({ accounts }: { accounts: Account[] }) {
  return (
    <div className="lg:col-span-3">
      <h2 className="mb-3 text-lg font-black tracking-tight">Your accounts</h2>
      {accounts.length === 0 ? (
        <div className="card brutal bg-base-200">
          <div
            data-testid="accounts-empty"
            className="card-body items-center py-10 text-center text-base-content/60"
          >
            Nothing here yet — create your first account.
          </div>
        </div>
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
