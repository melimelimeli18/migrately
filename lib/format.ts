import type { Fx } from "@/schemas";

const SYMBOL: Record<string, string> = { SGD: "SGD", TWD: "TWD", HKD: "HKD", AUD: "AUD", IDR: "Rp", USD: "USD" };

export function money(value: number | null | undefined, currency: string, opts: { compact?: boolean } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const sym = SYMBOL[currency] ?? currency;
  if (currency === "IDR") return idr(value, opts.compact ?? true);
  return `${sym} ${Math.round(value).toLocaleString("en-US")}`;
}

/** Rp 38,2 jt / Rp 1,2 M (Indonesian short scale) */
export function idr(value: number, compact = true) {
  if (!compact) return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
  const abs = Math.abs(value);
  const fmt = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  if (abs >= 1e9) return `Rp ${fmt(value / 1e9)} M`;
  if (abs >= 1e6) return `Rp ${fmt(value / 1e6)} jt`;
  if (abs >= 1e3) return `Rp ${fmt(value / 1e3)} rb`;
  return `Rp ${Math.round(value)}`;
}

/** IDR per 1 unit of each currency: mid of buy/sell quotes, crosses via USD */
export function fxRates(fx: Fx | null): Record<string, number> {
  const out: Record<string, number> = { IDR: 1 };
  if (!fx) return out;
  for (const q of fx.quotes) {
    const mid = q.mid ?? (q.buy !== null && q.sell !== null ? (q.buy + q.sell) / 2 : (q.buy ?? q.sell));
    if (mid) out[q.currency] = mid;
  }
  for (const c of fx.crosses) if (out.USD) out[c.currency] = out.USD / c.perUsd;
  return out;
}

export function toIdr(value: number, currency: string, fx: Fx | null): number | null {
  const r = fxRates(fx)[currency];
  return r ? value * r : null;
}

export const pct = (x: number | null | undefined, digits = 0) =>
  x === null || x === undefined || Number.isNaN(x) ? "—" : `${(x * 100).toFixed(digits)}%`;

export function daysBetween(fromIso: string, to: Date) {
  return Math.round((to.getTime() - new Date(fromIso).getTime()) / 86_400_000);
}

export function ago(iso: string, now: Date) {
  const d = daysBetween(iso, now);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 30) return `${d} days ago`;
  const m = Math.round(d / 30);
  return `${m} month${m > 1 ? "s" : ""} ago`;
}

export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
