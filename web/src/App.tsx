import { useEffect, useState } from "react";

type Kind = "debit" | "credit";
type Provider = "bancolombia" | "nubank" | "rappicard";
type View = "accounts" | "upload";

interface Account {
  id: number;
  name: string;
  last4: string;
  purpose: string;
  kind: Kind;
}

interface Transaction {
  date: string | null;
  merchant: string;
  amount: string;
  installments: number;
  interest_rate: string;
  amount_to_pay: string;
  interest_charged: string;
  remaining_balance: string;
}

interface Summary {
  statement_period: string;
  due_date: string | null;
  total_debt: string | null;
  credit_used: string | null;
  credit_available: string | null;
  min_payment: string | null;
  total_payment: string | null;
  interest_total: string | null;
}

interface ParseResult {
  transactions: Transaction[];
  summary: Summary;
}

const PROVIDERS: Provider[] = ["bancolombia", "nubank", "rappicard"];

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

function AccountsView({
  accounts,
  onChange,
}: {
  accounts: Account[];
  onChange: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [last4, setLast4] = useState("");
  const [purpose, setPurpose] = useState("");
  const [kind, setKind] = useState<Kind>("credit");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const last4Valid = /^\d{4}$/.test(last4);
  const canSubmit = name.trim() !== "" && last4Valid && !busy;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), last4, purpose: purpose.trim(), kind }),
      });
      if (!res.ok) throw new Error((await res.json()).detail ?? res.statusText);
      setName("");
      setLast4("");
      setPurpose("");
      setKind("credit");
      await onChange();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="card brutal bg-base-200 lg:col-span-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="card-body gap-4"
        >
          <h2 className="text-lg font-black tracking-tight">New account</h2>

          <label className="form-control">
            <span className="mb-1 block text-sm font-bold">Name</span>
            <input
              data-testid="new-account-name"
              className="input input-bordered brutal-sm w-full bg-base-100"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="form-control">
            <span className="mb-1 block text-sm font-bold">Last 4 digits</span>
            <input
              data-testid="new-account-last4"
              className="input input-bordered brutal-sm w-full bg-base-100 font-mono tracking-widest"
              value={last4}
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
            />
            {last4 !== "" && !last4Valid && (
              <span
                data-testid="new-account-last4-error"
                className="mt-1 text-xs font-bold text-error"
              >
                Must be exactly 4 digits.
              </span>
            )}
          </label>

          <label className="form-control">
            <span className="mb-1 block text-sm font-bold">
              Purpose <span className="font-normal text-base-content/50">— optional</span>
            </span>
            <input
              data-testid="new-account-purpose"
              className="input input-bordered brutal-sm w-full bg-base-100"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            />
          </label>

          <div>
            <span className="mb-1 block text-sm font-bold">Kind</span>
            <div className="join brutal-sm w-full">
              {(["credit", "debit"] as Kind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  data-testid={`new-account-kind-${k}`}
                  onClick={() => setKind(k)}
                  className={`btn join-item press flex-1 font-bold ${
                    kind === k ? "btn-neutral" : "bg-base-100"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            data-testid="new-account-submit"
            disabled={!canSubmit}
            className="btn btn-primary brutal-sm press font-bold"
          >
            {busy ? "Creating…" : "Create account"}
          </button>
          {error && (
            <span data-testid="new-account-error" className="text-sm font-bold text-error">
              Error: {error}
            </span>
          )}
        </form>
      </div>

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
              <li key={a.id} data-testid="account-card" className="card brutal bg-base-100">
                <div className="card-body gap-2 p-4">
                  <div className="flex items-baseline justify-between">
                    <span data-testid="account-card-name" className="font-black tracking-tight">
                      {a.name}
                    </span>
                    <span
                      data-testid="account-card-last4"
                      className="font-mono text-sm tracking-widest text-base-content/60"
                    >
                      ••{a.last4}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      data-testid="account-card-kind"
                      className={`badge brutal-sm font-bold ${
                        a.kind === "credit" ? "badge-primary" : "badge-secondary"
                      }`}
                    >
                      {a.kind}
                    </span>
                    {a.purpose && (
                      <span
                        data-testid="account-card-purpose"
                        className="text-sm text-base-content/70"
                      >
                        {a.purpose}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function UploadView({ accounts, goToAccounts }: { accounts: Account[]; goToAccounts: () => void }) {
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [provider, setProvider] = useState<Provider>("bancolombia");
  const [kind, setKind] = useState<Kind>("credit");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ParseResult | null>(null);
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  // Default to the first account until the user explicitly picks one; derived
  // during render so we don't sync state inside an effect.
  const accountId = pickedId ?? accounts[0]?.id ?? null;

  function buildForm(): FormData | null {
    if (!file || accountId === null) {
      setStatus("Pick an account and a PDF first.");
      return null;
    }
    const form = new FormData();
    form.append("file", file);
    form.append("provider", provider);
    form.append("kind", kind);
    form.append("account_id", String(accountId));
    return form;
  }

  async function doParse() {
    const form = buildForm();
    if (!form) return;
    setBusy(true);
    setStatus("Parsing…");
    try {
      const res = await fetch("/api/statements/parse", { method: "POST", body: form });
      if (!res.ok) throw new Error((await res.json()).detail ?? res.statusText);
      const data: ParseResult = await res.json();
      setPreview(data);
      setStatus(`Parsed ${data.transactions.length} transactions. Review, then import.`);
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function doImport() {
    const form = buildForm();
    if (!form) return;
    setBusy(true);
    setStatus("Importing…");
    try {
      const res = await fetch("/api/statements/import", { method: "POST", body: form });
      if (!res.ok) throw new Error((await res.json()).detail ?? res.statusText);
      const data = await res.json();
      setStatus(`Imported ${data.imported}, skipped ${data.skipped_duplicates} duplicates.`);
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  if (accounts.length === 0) {
    return (
      <div className="card brutal bg-base-200">
        <div
          data-testid="upload-needs-account"
          className="card-body items-center gap-3 py-10 text-center"
        >
          <span className="text-base-content/70">You need an account before uploading.</span>
          <button
            data-testid="upload-create-account"
            onClick={goToAccounts}
            className="btn btn-primary brutal-sm press font-bold"
          >
            Create an account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="card brutal bg-base-200">
        <div className="card-body grid grid-cols-1 gap-4 sm:grid-cols-4">
          <label className="form-control">
            <span className="mb-1 block text-sm font-bold">Account</span>
            <select
              data-testid="upload-account"
              className="select select-bordered brutal-sm w-full bg-base-100"
              value={accountId ?? ""}
              onChange={(e) => setPickedId(Number(e.target.value))}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ••{a.last4} ({a.kind})
                </option>
              ))}
            </select>
          </label>

          <label className="form-control">
            <span className="mb-1 block text-sm font-bold">Provider</span>
            <select
              data-testid="upload-provider"
              className="select select-bordered brutal-sm w-full bg-base-100"
              value={provider}
              onChange={(e) => setProvider(e.target.value as Provider)}
            >
              {PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="form-control">
            <span className="mb-1 block text-sm font-bold">Kind</span>
            <select
              data-testid="upload-kind"
              className="select select-bordered brutal-sm w-full bg-base-100"
              value={kind}
              onChange={(e) => setKind(e.target.value as Kind)}
            >
              <option value="credit">credit</option>
              <option value="debit">debit</option>
            </select>
          </label>

          <label className="form-control">
            <span className="mb-1 block text-sm font-bold">Statement PDF</span>
            <input
              type="file"
              data-testid="upload-file"
              accept="application/pdf"
              className="file-input file-input-bordered brutal-sm w-full bg-base-100"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          data-testid="upload-preview"
          className="btn btn-secondary brutal-sm press font-bold"
          onClick={() => void doParse()}
          disabled={busy}
        >
          Preview
        </button>
        <button
          data-testid="upload-import"
          className="btn btn-primary brutal-sm press font-bold"
          onClick={() => void doImport()}
          disabled={busy || !preview}
        >
          Import
        </button>
        {status && (
          <span data-testid="upload-status" className="text-sm font-medium text-base-content/70">
            {status}
          </span>
        )}
      </div>

      {preview && (
        <>
          <SummaryCard summary={preview.summary} />
          <TransactionTable transactions={preview.transactions} />
        </>
      )}
    </div>
  );
}

function money(v: string | null): string {
  if (v === null) return "—";
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP" }).format(Number(v));
}

function SummaryCard({ summary }: { summary: Summary }) {
  const rows: [string, string | null][] = [
    ["Period", summary.statement_period || null],
    ["Due date", summary.due_date],
    ["Total payment", summary.total_payment],
    ["Minimum payment", summary.min_payment],
    ["Credit used", summary.credit_used],
    ["Credit available", summary.credit_available],
    ["Interest this period", summary.interest_total],
  ];
  return (
    <div data-testid="summary-card" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {rows.map(([label, value]) => {
        const text = label === "Period" || label === "Due date" ? (value ?? "—") : money(value);
        return (
          <div key={label} className="card brutal-sm summary-tile bg-base-200">
            <div className="card-body gap-1 p-3">
              <div className="text-xs font-bold uppercase tracking-wide text-base-content/50">
                {label}
              </div>
              <div className="font-black tracking-tight">{text}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TransactionTable({ transactions }: { transactions: Transaction[] }) {
  return (
    <div className="card brutal overflow-x-auto bg-base-100">
      <table data-testid="transaction-table" className="table table-sm">
        <thead className="text-base-content">
          <tr className="border-b-2 border-neutral">
            <th>Date</th>
            <th>Merchant</th>
            <th className="text-right">Amount</th>
            <th className="text-right">Inst.</th>
            <th className="text-right">Rate %</th>
            <th className="text-right">To pay</th>
            <th className="text-right">Interest</th>
            <th className="text-right">Remaining</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t, i) => (
            <tr key={i} className="tx-row border-base-300">
              <td className="whitespace-nowrap">{t.date ?? "—"}</td>
              <td>{t.merchant}</td>
              <td className="text-right font-mono">{money(t.amount)}</td>
              <td className="text-right">{t.installments}</td>
              <td className="text-right font-mono">{t.interest_rate}</td>
              <td className="text-right font-mono">{money(t.amount_to_pay)}</td>
              <td className="text-right font-mono">{money(t.interest_charged)}</td>
              <td className="text-right font-mono">{money(t.remaining_balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
