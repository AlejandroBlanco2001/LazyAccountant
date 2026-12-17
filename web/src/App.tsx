import { useEffect, useState } from "react";
import type { Account } from "./types";
import { AccountsView } from "./accounts/AccountsView";
import { UploadView } from "./upload/UploadView";

type View = "accounts" | "upload";

const TABS: { id: View; label: string }[] = [
  { id: "accounts", label: "Accounts" },
  { id: "upload", label: "Upload" },
];

export function App() {
  const [view, setView] = useState<View>("accounts");
  const [accounts, setAccounts] = useState<Account[]>([]);

  useEffect(() => {
    void refreshAccounts();
  }, []);

  async function refreshAccounts() {
    const res = await fetch("/api/accounts");
    setAccounts(await res.json());
  }

  return (
    <div className="min-h-screen bg-base-100">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <header className="mb-8">
          <h1 data-testid="app-title" className="text-4xl font-black tracking-tight">
            Lazy<span className="text-primary">Accountant</span>
          </h1>
          <p className="mt-1 text-sm text-base-content/60">
            Local-only spending tracker — statements parsed on your machine, files never stored.
          </p>
        </header>

        <div role="tablist" className="tabs tabs-box brutal mb-8 w-fit gap-1 bg-base-200 p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              data-testid={`tab-${t.id}`}
              onClick={() => setView(t.id)}
              className={`tab press font-bold ${
                view === t.id ? "tab-active bg-neutral text-neutral-content" : ""
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {view === "accounts" ? (
          <AccountsView accounts={accounts} onChange={refreshAccounts} />
        ) : (
          <UploadView accounts={accounts} goToAccounts={() => setView("accounts")} />
        )}
      </div>
    </div>
  );
}
