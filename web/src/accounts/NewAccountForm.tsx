import { useState } from "react";
import type { Kind } from "../types";

/** Form to create an account; calls onCreated after a successful POST. */
export function NewAccountForm({ onCreated }: { onCreated: () => Promise<void> }) {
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
      await onCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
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
  );
}
