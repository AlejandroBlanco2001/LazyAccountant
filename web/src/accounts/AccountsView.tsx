import type { Account } from "../types";
import { NewAccountForm } from "./NewAccountForm";
import { AccountList } from "./AccountList";

/** Accounts tab: create an account and see the ones you already have. */
export function AccountsView({
  accounts,
  onChange,
}: {
  accounts: Account[];
  onChange: () => Promise<void>;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <NewAccountForm onCreated={onChange} />
      <AccountList accounts={accounts} />
    </div>
  );
}
