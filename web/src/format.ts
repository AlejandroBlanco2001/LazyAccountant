/** Format a decimal string as Colombian pesos, or an em dash when null. */
export function money(v: string | null): string {
  if (v === null) return "—";
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP" }).format(Number(v));
}
