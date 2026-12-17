import { useEffect, useState } from "react";

type Kind = "debit" | "credit";
type Provider = "bancolombia" | "nubank" | "rappicard";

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

export function App() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [provider, setProvider] = useState<Provider>("bancolombia");
  const [kind, setKind] = useState<Kind>("credit");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ParseResult | null>(null);
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void refreshAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshAccounts() {
    const res = await fetch("/api/accounts");
    const data: Account[] = await res.json();
    setAccounts(data);
    if (data.length && accountId === null) setAccountId(data[0].id);
  }

  async function createAccount() {
    const name = prompt("Account name?");
    if (!name) return;
    const last4 = prompt("Last 4 digits?") ?? "0000";
    const body = { name, last4, purpose: "", kind };
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const created: Account = await res.json();
    await refreshAccounts();
    setAccountId(created.id);
  }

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

  return (
    <div className="mx-auto max-w-5xl p-6 font-sans text-slate-800">
      <h1 className="mb-1 text-2xl font-bold">LazyAccountant</h1>
      <p className="mb-6 text-sm text-slate-500">
        Upload a statement — parsed locally, file not stored.
      </p>

      <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 p-4 sm:grid-cols-4">
        <label className="flex flex-col text-sm">
          Account
          <div className="flex gap-2">
            <select
              className="mt-1 flex-1 rounded border border-slate-300 p-2"
              value={accountId ?? ""}
              onChange={(e) => setAccountId(Number(e.target.value))}
            >
              {accounts.length === 0 && <option value="">No accounts</option>}
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ••{a.last4} ({a.kind})
                </option>
              ))}
            </select>
            <button
              className="mt-1 rounded bg-slate-200 px-2 text-sm hover:bg-slate-300"
              onClick={() => void createAccount()}
            >
              +
            </button>
          </div>
        </label>

        <label className="flex flex-col text-sm">
          Provider
          <select
            className="mt-1 rounded border border-slate-300 p-2"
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

        <label className="flex flex-col text-sm">
          Kind
          <select
            className="mt-1 rounded border border-slate-300 p-2"
            value={kind}
            onChange={(e) => setKind(e.target.value as Kind)}
          >
            <option value="credit">credit</option>
            <option value="debit">debit</option>
          </select>
        </label>

        <label className="flex flex-col text-sm">
          Statement PDF
          <input
            type="file"
            accept="application/pdf"
            className="mt-1 text-sm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          className="rounded bg-sky-600 px-4 py-2 text-white disabled:opacity-50"
          onClick={() => void doParse()}
          disabled={busy}
        >
          Preview
        </button>
        <button
          className="rounded bg-emerald-600 px-4 py-2 text-white disabled:opacity-50"
          onClick={() => void doImport()}
          disabled={busy || !preview}
        >
          Import
        </button>
        <span className="text-sm text-slate-600">{status}</span>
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
    <div className="mt-6 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-4">
      {rows.map(([label, value]) => (
        <div key={label}>
          <div className="text-slate-500">{label}</div>
          <div className="font-medium">
            {label === "Period" || label === "Due date" ? (value ?? "—") : money(value)}
          </div>
        </div>
      ))}
    </div>
  );
}

function TransactionTable({ transactions }: { transactions: Transaction[] }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-100 text-slate-600">
          <tr>
            <th className="p-2">Date</th>
            <th className="p-2">Merchant</th>
            <th className="p-2 text-right">Amount</th>
            <th className="p-2 text-right">Inst.</th>
            <th className="p-2 text-right">Rate %</th>
            <th className="p-2 text-right">To pay</th>
            <th className="p-2 text-right">Interest</th>
            <th className="p-2 text-right">Remaining</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t, i) => (
            <tr key={i} className="border-t border-slate-100">
              <td className="p-2 whitespace-nowrap">{t.date ?? "—"}</td>
              <td className="p-2">{t.merchant}</td>
              <td className="p-2 text-right">{money(t.amount)}</td>
              <td className="p-2 text-right">{t.installments}</td>
              <td className="p-2 text-right">{t.interest_rate}</td>
              <td className="p-2 text-right">{money(t.amount_to_pay)}</td>
              <td className="p-2 text-right">{money(t.interest_charged)}</td>
              <td className="p-2 text-right">{money(t.remaining_balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
