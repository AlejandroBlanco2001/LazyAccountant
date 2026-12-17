/** Format a decimal string as Colombian pesos, or an em dash when null. */
export function money(v: string | null): string {
  if (v === null) return "—";
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP" }).format(Number(v));
}

/** A compact peso amount for dense axis ticks, e.g. "$750K", "$1.2M". */
export function compactMoney(v: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(v);
}

/** Turn a ``YYYY-MM`` bucket into a readable month, e.g. "November 2025". */
export function monthLabel(ym: string): string {
  const [year, month] = ym.split("-").map(Number);
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/** Format a 0..1 fraction as a whole-number percentage, or an em dash when null. */
export function percent(frac: number | null): string {
  if (frac === null) return "—";
  return `${Math.round(frac * 100)}%`;
}
