import type { Account, Kind, Provider } from "../types";

const PROVIDERS: Provider[] = ["bancolombia", "nubank", "rappicard"];

interface StatementFormProps {
  accounts: Account[];
  accountId: number | null;
  provider: Provider;
  kind: Kind;
  onAccount: (id: number) => void;
  onProvider: (p: Provider) => void;
  onKind: (k: Kind) => void;
  onFile: (f: File | null) => void;
}

/** The upload controls: which account, provider, kind, and PDF to parse. */
export function StatementForm({
  accounts,
  accountId,
  provider,
  kind,
  onAccount,
  onProvider,
  onKind,
  onFile,
}: StatementFormProps) {
  return (
    <div className="card brutal bg-base-200">
      <div className="card-body grid grid-cols-1 gap-4 sm:grid-cols-4">
        <label className="form-control">
          <span className="mb-1 block text-sm font-bold">Account</span>
          <select
            data-testid="upload-account"
            className="select select-bordered brutal-sm w-full bg-base-100"
            value={accountId ?? ""}
            onChange={(e) => onAccount(Number(e.target.value))}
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
            onChange={(e) => onProvider(e.target.value as Provider)}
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
            onChange={(e) => onKind(e.target.value as Kind)}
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
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>
    </div>
  );
}
