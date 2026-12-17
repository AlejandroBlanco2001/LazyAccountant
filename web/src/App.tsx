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
          <p className="mt-1 text-sm text-base-content/70">
            Local-only spending tracker — statements parsed on your machine, files never stored.
          </p>
        </header>

        <nav role="tablist" className="mb-10 flex gap-8 border-b-2 border-base-300">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              data-testid={`tab-${t.id}`}
              onClick={() => setView(t.id)}
              className={`-mb-0.5 cursor-pointer border-b-2 pb-2 text-lg font-black tracking-tight transition-colors ${
                view === t.id
                  ? "border-primary text-base-content"
                  : "border-transparent text-base-content/60 hover:text-base-content/70"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {view === "accounts" ? (
          <AccountsView accounts={accounts} onChange={refreshAccounts} />
        ) : (
          <UploadView accounts={accounts} goToAccounts={() => setView("accounts")} />
        )}
      </div>
    </div>
  );
}
