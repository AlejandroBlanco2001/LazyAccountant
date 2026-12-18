import { useState } from "react";
import type { Kind, Provider } from "../types";

const PROVIDERS: Provider[] = ["bancolombia", "nubank", "rappicard"];

/** Form to create an account; calls onCreated after a successful POST. */
export function NewAccountForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [last4, setLast4] = useState("");
  const [purpose, setPurpose] = useState("");
  const [kind, setKind] = useState<Kind>("credit");
  const [provider, setProvider] = useState<Provider>("bancolombia");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const last4Valid = /^\d{4}$/.test(last4);
  const last4Error = last4 !== "" && !last4Valid;
  const canSubmit = name.trim() !== "" && last4Valid && !busy;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          last4,
          purpose: purpose.trim(),
          kind,
          provider,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).detail ?? res.statusText);
      setName("");
      setLast4("");
      setPurpose("");
      setKind("credit");
      setProvider("bancolombia");
      await onCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="glass flex flex-col gap-4 rounded-2xl p-6 lg:col-span-2"
    >
      <h2 className="text-xs font-semibold uppercase tracking-wider text-base-content/70">
        New account
      </h2>

      <label className="form-control">
        <span className="mb-1 block text-sm font-medium text-base-content/70">Name</span>
        <input
          data-testid="new-account-name"
          className="input input-bordered w-full border-white/10 bg-white/5"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>

      <label className="form-control">
        <span className="mb-1 block text-sm font-medium text-base-content/70">Last 4 digits</span>
        <input
          data-testid="new-account-last4"
          className="input input-bordered w-full border-white/10 bg-white/5 font-mono tracking-widest"
          value={last4}
          onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
          inputMode="numeric"
          aria-invalid={last4Error}
          aria-describedby={last4Error ? "new-account-last4-error" : undefined}
        />
        {last4Error && (
          <span
            id="new-account-last4-error"
            data-testid="new-account-last4-error"
            role="alert"
            className="mt-1 text-xs font-bold text-red-400"
          >
            Must be exactly 4 digits.
          </span>
        )}
      </label>

      <label className="form-control">
        <span className="mb-1 block text-sm font-medium text-base-content/70">
          Purpose <span className="font-normal text-base-content/70">— optional</span>
        </span>
        <input
          data-testid="new-account-purpose"
          className="input input-bordered w-full border-white/10 bg-white/5"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
        />
      </label>

      <div>
        <span className="mb-1 block text-sm font-medium text-base-content/70">Kind</span>
        <div className="join w-full">
          {(["credit", "debit"] as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              data-testid={`new-account-kind-${k}`}
              onClick={() => setKind(k)}
              className={`btn join-item flex-1 border-white/10 font-bold ${
                kind === k ? "btn-neutral" : "bg-white/5"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <label className="form-control">
        <span className="mb-1 block text-sm font-medium text-base-content/70">Provider</span>
        <select
          data-testid="new-account-provider"
          className="select select-bordered w-full border-white/10 bg-white/5"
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

      <button
        type="submit"
        data-testid="new-account-submit"
        disabled={!canSubmit}
        className="btn btn-primary lift self-start font-bold"
      >
        {busy ? "Creating…" : "Create account"}
      </button>
      {error && (
        <span
          data-testid="new-account-error"
          role="alert"
          className="text-sm font-bold text-red-400"
        >
          Error: {error}
        </span>
      )}
    </form>
  );
}
