import { useEffect, useState } from "react";
import type { Account } from "./types";
import { DashboardView } from "./dashboard/DashboardView";
import { AccountsView } from "./accounts/AccountsView";
import { UploadView } from "./upload/UploadView";

type View = "dashboard" | "accounts" | "upload";

const TABS: { id: View; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "accounts", label: "Accounts" },
  { id: "upload", label: "Upload" },
];

export function App() {
  const [view, setView] = useState<View>("dashboard");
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
            Lazy<span className="text-secondary">Accountant</span>
          </h1>
          <p className="mt-1 text-sm text-base-content/70">
            Local-only spending tracker — statements parsed on your machine, files never stored.
          </p>
        </header>

        <nav role="tablist" className="glass mb-10 inline-flex gap-1 rounded-full p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              data-testid={`tab-${t.id}`}
              onClick={() => setView(t.id)}
              className={`lift cursor-pointer rounded-full px-5 py-1.5 text-sm font-semibold transition-colors ${
                view === t.id
                  ? "bg-primary text-primary-content"
                  : "text-base-content/70 hover:text-base-content"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {view === "dashboard" && <DashboardView />}
        {view === "accounts" && <AccountsView accounts={accounts} onChange={refreshAccounts} />}
        {view === "upload" && (
          <UploadView accounts={accounts} goToAccounts={() => setView("accounts")} />
        )}
      </div>
    </div>
  );
}
