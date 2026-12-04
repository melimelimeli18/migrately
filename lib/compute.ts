import type { CountryCode, Level } from "@/schemas";
import { COUNTRY, type AppData } from "./data";
import { computeNetPay } from "./tax";
import { livingCost, summarizeLevel, type Lifestyle } from "./salary";
import { toIdr } from "./format";

export type Search = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function pickRoleCountry(data: AppData, sp: Search) {
  const roleSlug = data.roles.find((r) => r.slug === one(sp.role))?.slug ?? data.roles[0]?.slug ?? "";
  const country = (data.countries.find((c) => c === one(sp.country)) ?? data.countries[0] ?? "sg") as CountryCode;
  const role = data.roles.find((r) => r.slug === roleSlug);
  return { roleSlug, role, country };
}

/** Everything one comparison row needs, computed from the JSON files */
export function countryRow(data: AppData, roleSlug: string, country: CountryCode, level: Level = "mid", lifestyle: Lifestyle = "moderate") {
  const info = COUNTRY[country];
  const forecast = data.forecasts[country]?.[roleSlug] ?? null;
  const salary = data.salaries[country]?.[roleSlug] ?? null;
  const col = data.costOfLiving[country]?.[info.citySlug] ?? null;
  const rules = data.taxRules[country] ?? null;
  const gap = data.gaps[country]?.[roleSlug] ?? null;

  const band = salary ? summarizeLevel(salary, level) : null;
  const gross = band?.median ?? null;
  const net = gross !== null && rules ? computeNetPay(rules, gross, { residency: "resident" }) : null;
  const living = col ? livingCost(col, lifestyle) : null;
  const livingShare = net && living && living.total > 0 ? living.total / net.netMonthly : null;
  const leftover = net && living ? net.netMonthly - living.total : null;
  const currency = salary?.currency ?? info.currency;

  return {
    country,
    info,
    forecast,
    salary,
    col,
    rules,
    gap,
    band,
    gross,
    net,
    living,
    livingShare,
    leftover,
    leftoverIdr: leftover !== null ? toIdr(leftover, currency, data.fx) : null,
    currency,
    readiness: gap ? gap.readiness[level] : null,
  };
}

export const OUTLOOK = {
  strong: { label: "Strong growth", tone: "green" },
  growing: { label: "Growing", tone: "blue" },
  stable: { label: "Stable", tone: "neutral" },
  declining: { label: "Declining", tone: "red" },
} as const;

export const CONFIDENCE = {
  high: { label: "High", tone: "green" },
  medium: { label: "Medium", tone: "amber" },
  low: { label: "Low", tone: "red" },
} as const;
