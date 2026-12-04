"use client";

import { createContext, useContext, type ReactNode } from "react";
import { idrLabel, parseMoneyText } from "@/lib/format";

/** IDR per 1 unit of each currency, from fxRates(data.fx). */
const Rates = createContext<Record<string, number>>({ IDR: 1 });

export function FxProvider({ rates, children }: { rates: Record<string, number>; children: ReactNode }) {
  return <Rates.Provider value={rates}>{children}</Rates.Provider>;
}

export const useIdrRates = () => useContext(Rates);

/**
 * Renders data text as-is, adding the Rupiah value after each foreign amount
 * (S$, NT$, US$, …). The rate comes from data/fx.json, so refreshing that file
 * updates every page; the source text never changes.
 */
export function FxText({ text, className }: { text: string | null | undefined; className?: string }) {
  const rates = useContext(Rates);
  if (!text) return text ?? null;
  const segs = parseMoneyText(text);
  if (segs.length === 1 && !segs[0].currency) return <>{text}</>;
  return (
    <span className={className}>
      {segs.map((s, i) => {
        const label = idrLabel(s, rates);
        return label ? (
          <span key={i} className="whitespace-nowrap">
            {s.text} <span className="font-normal text-ink-3">({label})</span>
          </span>
        ) : (
          <span key={i}>{s.text}</span>
        );
      })}
    </span>
  );
}

/** A structured amount in its own currency plus "≈ Rp …" underneath-style suffix. */
export function MoneyIdr({ amount, currency, children }: { amount: number; currency: string; children: ReactNode }) {
  const rates = useContext(Rates);
  const r = rates[currency];
  if (!r || currency === "IDR") return <>{children}</>;
  return (
    <>
      {children} <span className="font-normal text-ink-3">({idrLabel({ text: "", currency, low: amount }, rates)})</span>
    </>
  );
}

/** Just the "≈ Rp …" label for a structured amount; renders nothing for IDR or a missing rate. */
export function Idr({ value, currency }: { value: number | null | undefined; currency: string }) {
  const rates = useContext(Rates);
  if (value === null || value === undefined || currency === "IDR") return null;
  return idrLabel({ text: "", currency, low: value }, rates);
}
