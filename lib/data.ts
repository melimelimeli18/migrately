import "server-only";
import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";
import type { z } from "zod";
import {
  CostOfLiving,
  Forecast,
  Fx,
  Gap,
  MindMap,
  OpportunitiesFile,
  Profile,
  RolesFile,
  Salary,
  TaxRules,
  UserState,
  type CountryCode,
} from "@/schemas";

/**
 * Reads data/ fresh on every request: the slash commands rewrite these files
 * while the dev server runs, so nothing here is cached.
 */
const DATA = join(process.cwd(), "data");

export interface LoadIssue {
  file: string;
  message: string;
}

async function readJson<T extends z.ZodType>(rel: string, schema: T, issues: LoadIssue[]): Promise<z.infer<T> | null> {
  let raw: string;
  try {
    raw = await readFile(join(DATA, rel), "utf8");
  } catch {
    return null;
  }
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
    issues.push({ file: rel, message: parsed.error.issues[0]?.message ?? "invalid" });
  } catch (e) {
    issues.push({ file: rel, message: (e as Error).message });
  }
  return null;
}

async function list(dir: string): Promise<string[]> {
  try {
    return (await readdir(join(DATA, dir))).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
}

export type Keyed<T> = Partial<Record<CountryCode, Record<string, T>>>;

async function readKeyed<T extends z.ZodType>(dir: string, schema: T, countries: CountryCode[], issues: LoadIssue[]) {
  const out: Keyed<z.infer<T>> = {};
  for (const c of countries) {
    for (const f of await list(`${dir}/${c}`)) {
      const v = await readJson(`${dir}/${c}/${f}`, schema, issues);
      if (v) (out[c] ??= {})[f.replace(/\.json$/, "")] = v;
    }
  }
  return out;
}

export async function loadAll() {
  await connection();
  const issues: LoadIssue[] = [];
  const roles = (await readJson("roles.json", RolesFile, issues)) ?? { roles: [], countries: [] as CountryCode[] };
  const countries = roles.countries;

  const [forecasts, salaries, costOfLiving, gaps] = await Promise.all([
    readKeyed("forecast", Forecast, countries, issues),
    readKeyed("salary", Salary, countries, issues),
    readKeyed("cost-of-living", CostOfLiving, countries, issues),
    readKeyed("gap", Gap, countries, issues),
  ]);

  const taxRules: Partial<Record<CountryCode, TaxRules>> = {};
  for (const f of (await list("tax-rules")).sort()) {
    const v = await readJson(`tax-rules/${f}`, TaxRules, issues);
    if (v && (!taxRules[v.country] || taxRules[v.country]!.incomeYear < v.incomeYear)) taxRules[v.country] = v;
  }

  const mindmaps: Record<MindMap["kind"], Partial<Record<CountryCode, MindMap>>> = { visa: {}, language: {} };
  for (const kind of ["visa", "language"] as const) {
    for (const c of countries) {
      const v = await readJson(`mindmap/${kind}/${c}.json`, MindMap, issues);
      if (v) mindmaps[kind][c] = v;
    }
  }

  const [fx, profile, opportunities, state] = await Promise.all([
    readJson("fx.json", Fx, issues),
    readJson("profile/me.json", Profile, issues),
    readJson("opportunities.json", OpportunitiesFile, issues),
    readJson("state/user.json", UserState, issues),
  ]);

  let lastUpdated: string | null = null;
  for (const rel of ["opportunities.json", "fx.json", "profile/me.json"]) {
    try {
      const m = (await stat(join(DATA, rel))).mtime.toISOString();
      if (!lastUpdated || m > lastUpdated) lastUpdated = m;
    } catch {}
  }
  const generated = [
    ...Object.values(forecasts).flatMap((r) => Object.values(r ?? {}).map((x) => x.generatedAt)),
    ...Object.values(salaries).flatMap((r) => Object.values(r ?? {}).map((x) => x.generatedAt)),
  ];
  for (const g of generated) if (!lastUpdated || g > lastUpdated) lastUpdated = g;

  return {
    now: new Date(),
    roles: roles.roles,
    countries,
    forecasts,
    salaries,
    costOfLiving,
    taxRules,
    fx,
    profile,
    gaps,
    opportunities: opportunities?.items ?? [],
    mindmaps,
    state: state ?? { opportunities: {}, actions: {}, salaryInput: {}, checklist: {} },
    issues,
    lastUpdated,
  };
}

export type AppData = Awaited<ReturnType<typeof loadAll>>;

export const COUNTRY: Record<CountryCode, { name: string; city: string; citySlug: string; currency: string; pass: string }> = {
  sg: { name: "Singapore", city: "Singapore", citySlug: "singapore", currency: "SGD", pass: "Employment Pass" },
  tw: { name: "Taiwan", city: "Taipei", citySlug: "taipei", currency: "TWD", pass: "Work permit / Gold Card" },
  hk: { name: "Hong Kong", city: "Hong Kong", citySlug: "hong-kong", currency: "HKD", pass: "GEP / TTPS" },
  au: { name: "Australia", city: "Sydney", citySlug: "sydney", currency: "AUD", pass: "Skills in Demand" },
  id: { name: "Indonesia", city: "Jakarta", citySlug: "jakarta", currency: "IDR", pass: "—" },
};
