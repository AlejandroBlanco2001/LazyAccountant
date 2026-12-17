import type { Account } from "../types";

/** A single account summary card. */
export function AccountCard({ account }: { account: Account }) {
  return (
    <li data-testid="account-card" className="card brutal bg-base-100">
      <div className="card-body gap-2 p-4">
        <div className="flex items-baseline justify-between">
          <span data-testid="account-card-name" className="font-black tracking-tight">
            {account.name}
          </span>
          <span
            data-testid="account-card-last4"
            className="font-mono text-sm tracking-widest text-base-content/60"
          >
            ••{account.last4}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            data-testid="account-card-kind"
            className={`badge brutal-sm font-bold ${
              account.kind === "credit" ? "badge-primary" : "badge-secondary"
            }`}
          >
            {account.kind}
          </span>
          {account.purpose && (
            <span data-testid="account-card-purpose" className="text-sm text-base-content/70">
              {account.purpose}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}
