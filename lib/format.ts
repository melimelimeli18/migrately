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

/* ------------------------------------------------------------------ */
/* Foreign amounts inside free text → Rupiah at display time           */
/* ------------------------------------------------------------------ */

/** Written prefixes in data text and the ISO code they stand for. Longest first. */
const PREFIX: [string, string][] = [
  ["NT$", "TWD"], ["US$", "USD"], ["HK$", "HKD"], ["S$", "SGD"], ["A$", "AUD"],
  ["SGD", "SGD"], ["TWD", "TWD"], ["USD", "USD"], ["HKD", "HKD"], ["AUD", "AUD"],
];
const esc = (s: string) => s.replace(/[$]/g, "\\$&");
const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const MULT = String.raw`\s?(?:k|K|m|M|million|mn|bn|billion)\b`;
const MONEY_RE = new RegExp(
  String.raw`(?<![A-Za-z])(${PREFIX.map(([p]) => esc(p)).join("|")})\s?(${NUM})(${MULT})?(?:\s?[–-]\s?(?:${PREFIX.map(([p]) => esc(p)).join("|")})?\s?(${NUM})(${MULT})?)?\+?`,
  "g",
);

const mult = (m?: string) => {
  const s = (m ?? "").trim().toLowerCase();
  if (s === "k") return 1e3;
  if (s === "m" || s === "mn" || s === "million") return 1e6;
  if (s === "bn" || s === "billion") return 1e9;
  return 1;
};
const num = (s: string) => Number(s.replace(/,/g, ""));

export type MoneySegment = { text: string; currency?: string; low?: number; high?: number };

/**
 * Splits text such as "S$5,600 → S$6,000" or "S$50–100k" into plain and money
 * segments. Data keeps the original currency; the page converts with fx.json.
 */
export function parseMoneyText(text: string): MoneySegment[] {
  const out: MoneySegment[] = [];
  let last = 0;
  for (const m of text.matchAll(MONEY_RE)) {
    const [whole, prefix, a, aMult, b, bMult] = m;
    const currency = PREFIX.find(([p]) => p === prefix)![1];
    // "S$50–100k": a suffix on the high end applies to a bare low end too
    const low = num(a) * mult(aMult ?? (b ? bMult : undefined));
    const high = b ? num(b) * mult(bMult ?? aMult) : undefined;
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: whole, currency, low, high });
    last = m.index! + whole.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** "≈ Rp 85,8 jt" or "≈ Rp 714 jt–1,4 M"; null when there is no rate. */
export function idrLabel(seg: MoneySegment, rates: Record<string, number>): string | null {
  const r = seg.currency ? rates[seg.currency] : undefined;
  if (!r || seg.low === undefined) return null;
  const lo = idr(seg.low * r);
  return seg.high === undefined ? `≈ ${lo}` : `≈ ${lo}–${idr(seg.high * r).replace(/^Rp /, "")}`;
}

/** Plain-string version, for title attributes and other non-JSX spots. */
export function withIdr(text: string, rates: Record<string, number>): string {
  return parseMoneyText(text)
    .map((s) => {
      const l = idrLabel(s, rates);
      return l ? `${s.text} (${l})` : s.text;
    })
    .join("");
}
