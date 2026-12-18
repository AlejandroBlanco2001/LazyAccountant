import type { Account } from "../types";

interface StatementFormProps {
  accounts: Account[];
  accountId: number | null;
  onAccount: (id: number) => void;
  onFile: (f: File | null) => void;
}

/** The upload controls: which account and PDF to parse. Provider and kind come from the account. */
export function StatementForm({ accounts, accountId, onAccount, onFile }: StatementFormProps) {
  return (
    <div className="glass grid grid-cols-1 gap-4 rounded-2xl p-5 sm:grid-cols-2">
      <label className="form-control">
        <span className="mb-1 block text-sm font-medium text-base-content/70">Account</span>
        <select
          data-testid="upload-account"
          className="select select-bordered w-full border-white/10 bg-white/5"
          value={accountId ?? ""}
          onChange={(e) => onAccount(Number(e.target.value))}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ••{a.last4} ({a.provider} {a.kind})
            </option>
          ))}
        </select>
      </label>

      <label className="form-control">
        <span className="mb-1 block text-sm font-medium text-base-content/70">Statement PDF</span>
        <input
          type="file"
          data-testid="upload-file"
          accept="application/pdf"
          className="file-input file-input-bordered w-full border-white/10 bg-white/5"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />
      </label>
    </div>
  );
}
