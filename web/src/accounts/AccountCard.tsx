import type { Account } from "../types";

/** A single account as a boxless row: name + purpose, with kind and last-4. */
export function AccountCard({ account }: { account: Account }) {
  return (
    <li data-testid="account-card" className="flex items-baseline justify-between py-3">
      <div>
        <span data-testid="account-card-name" className="font-semibold tracking-tight">
          {account.name}
        </span>
        {account.purpose && (
          <span data-testid="account-card-purpose" className="ml-2 text-sm text-base-content/50">
            {account.purpose}
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-3">
        <span
          data-testid="account-card-kind"
          className={`text-xs font-bold uppercase tracking-wide ${
            account.kind === "credit" ? "text-primary" : "text-secondary"
          }`}
        >
          {account.kind}
        </span>
        <span
          data-testid="account-card-last4"
          className="font-mono text-sm tracking-widest text-base-content/60"
        >
          ••{account.last4}
        </span>
      </div>
    </li>
  );
}
