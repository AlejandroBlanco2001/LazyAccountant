import { useState } from "react";
import type { Account, Kind, ParseResult, Provider } from "../types";
import { StatementForm } from "./StatementForm";
import { SummaryCard } from "./SummaryCard";
import { TransactionTable } from "./TransactionTable";

/** Upload tab: pick an account + PDF, preview the parse, then import. */
export function UploadView({
  accounts,
  goToAccounts,
}: {
  accounts: Account[];
  goToAccounts: () => void;
}) {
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
      <StatementForm
        accounts={accounts}
        accountId={accountId}
        provider={provider}
        kind={kind}
        onAccount={setPickedId}
        onProvider={setProvider}
        onKind={setKind}
        onFile={setFile}
      />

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
