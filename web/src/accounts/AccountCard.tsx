import type { Account } from "../types";

/** A single account as a frosted glass tile. */
export function AccountCard({ account }: { account: Account }) {
  return (
    <li data-testid="account-card" className="glass lift rounded-2xl p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span data-testid="account-card-name" className="font-semibold tracking-tight">
          {account.name}
        </span>
        <span
          data-testid="account-card-last4"
          className="font-mono text-sm tracking-widest text-base-content/70"
        >
          ••{account.last4}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <span
          data-testid="account-card-kind"
          className={`text-xs font-bold uppercase tracking-wide ${
            account.kind === "credit" ? "text-emerald-400" : "text-sky-400"
          }`}
        >
          {account.kind}
        </span>
        <span
          data-testid="account-card-provider"
          className="text-xs font-medium uppercase tracking-wide text-base-content/60"
        >
          {account.provider}
        </span>
        {account.purpose && (
          <span data-testid="account-card-purpose" className="text-sm text-base-content/70">
            {account.purpose}
          </span>
        )}
      </div>
    </li>
  );
}
