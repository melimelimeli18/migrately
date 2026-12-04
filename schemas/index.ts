import { z } from "zod";

/**
 * Data contract between the /migrately-* slash commands (writers) and the
 * website (reader). Every number or claim carries a Source. When the agent
 * cannot find a value it writes null plus a note; it never invents one.
 */

export const CountryCode = z.enum(["sg", "tw", "hk", "au", "id"]);
export type CountryCode = z.infer<typeof CountryCode>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}/, "ISO date (YYYY-MM-DD…)");

export const Source = z.object({
  url: z.url(),
  title: z.string().min(1),
  publisher: z.string().min(1),
  publishedAt: isoDate.nullable(),
  retrievedAt: isoDate,
  /** true only when the publisher is on sources/<country>.json or sources/global.json */
  official: z.boolean(),
});
export type Source = z.infer<typeof Source>;

export const Level = z.enum(["junior", "mid", "senior"]);
export type Level = z.infer<typeof Level>;

/* ------------------------------------------------------------------ */
/* Roles                                                               */
/* ------------------------------------------------------------------ */

export const Role = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  aliases: z.array(z.string()),
  /** occupation codes used by official statistics, e.g. SSOC 2024 / ANZSCO */
  codes: z.array(z.object({ system: z.string(), code: z.string(), label: z.string() })),
});
export const RolesFile = z.object({
  roles: z.array(Role),
  countries: z.array(CountryCode),
});
export type Role = z.infer<typeof Role>;

/* ------------------------------------------------------------------ */
/* Module 1 · Forecast                                                 */
/* ------------------------------------------------------------------ */

export const Forecast = z.object({
  role: z.string(),
  country: CountryCode,
  generatedAt: isoDate,
  outlook: z.enum(["strong", "growing", "stable", "declining"]),
  confidence: z.enum(["high", "medium", "low"]),
  onShortageList: z.boolean().nullable(),
  shortageNote: z.string().optional(),
  projections: z.array(
    z.object({
      metric: z.string(),
      value: z.number().nullable(),
      unit: z.string(),
      horizonYear: z.number().int().nullable(),
      note: z.string().optional(),
      source: Source,
    }),
  ),
  signals: z.array(
    z.object({
      type: z.enum([
        "skill_demand",
        "hiring_demand",
        "industry_investment",
        "ai_disruption",
        "policy",
        "salary_trend",
      ]),
      summary: z.string(),
      direction: z.union([z.literal(1), z.literal(0), z.literal(-1)]),
      source: Source,
    }),
  ),
  risingSkills: z.array(z.object({ skill: z.string(), evidence: z.string(), source: Source })),
  summary: z.string(),
});
export type Forecast = z.infer<typeof Forecast>;

/* ------------------------------------------------------------------ */
/* Module 2 · Salary, tax, cost of living                               */
/* ------------------------------------------------------------------ */

/** "all" = an official statistic not split by experience (e.g. MOM / MOL occupational wages) */
export const DatapointLevel = z.enum(["junior", "mid", "senior", "all"]);

export const SalaryDatapoint = z.object({
  level: DatapointLevel,
  stat: z.enum(["p10", "p25", "median", "p75", "p90", "min", "max", "mean"]),
  value: z.number().positive(),
  period: z.enum(["month", "year"]),
  /** gross base pay unless stated in note */
  currency: z.string().length(3),
  label: z.string(),
  note: z.string().optional(),
  source: Source,
});
export type SalaryDatapoint = z.infer<typeof SalaryDatapoint>;

export const Salary = z.object({
  role: z.string(),
  country: CountryCode,
  city: z.string(),
  currency: z.string().length(3),
  generatedAt: isoDate,
  datapoints: z.array(SalaryDatapoint),
  notes: z.array(z.string()),
});
export type Salary = z.infer<typeof Salary>;

export const ColCategory = z.enum(["rent", "food", "transport", "utilities", "health", "other"]);
export const CostOfLiving = z.object({
  country: CountryCode,
  city: z.string(),
  currency: z.string().length(3),
  generatedAt: isoDate,
  /** monthly amounts for one single adult */
  items: z.array(
    z.object({
      category: ColCategory,
      label: z.string(),
      frugal: z.number().nonnegative().nullable(),
      moderate: z.number().nonnegative().nullable(),
      comfortable: z.number().nonnegative().nullable(),
      note: z.string().optional(),
      source: Source,
    }),
  ),
  notes: z.array(z.string()),
});
export type CostOfLiving = z.infer<typeof CostOfLiving>;

export const TaxBracket = z.object({
  /** upper bound of this band in annual taxable income; null = no upper bound */
  upTo: z.number().positive().nullable(),
  rate: z.number().min(0).max(1),
});

export const TaxRules = z.object({
  country: CountryCode,
  /** the income year the rules apply to (assessment year noted in notes) */
  incomeYear: z.number().int(),
  currency: z.string().length(3),
  generatedAt: isoDate,
  resident: z.object({
    brackets: z.array(TaxBracket).min(1),
    /** fixed amounts subtracted from gross annual income before brackets */
    allowances: z.array(z.object({ name: z.string(), amount: z.number().nonnegative(), note: z.string().optional() })),
    /** some countries cap a deduction as a share of salary (e.g. TW salary special deduction) */
    rebatePercent: z.number().min(0).max(1).optional(),
    rebateCap: z.number().nonnegative().optional(),
    rebateNote: z.string().optional(),
  }),
  nonResident: z.object({
    rule: z.enum(["flat", "max_of_flat_and_resident"]),
    flatRate: z.number().min(0).max(1),
    /** optional reduced flat rate when monthly salary is at or below a threshold */
    lowIncomeRate: z.number().min(0).max(1).optional(),
    lowIncomeMonthlyThreshold: z.number().positive().optional(),
    residencyTest: z.string(),
  }),
  contributions: z.array(
    z.object({
      name: z.string(),
      employeeRate: z.number().min(0).max(1),
      /** contribution base is capped at this monthly salary; null = uncapped */
      monthlyWageCap: z.number().positive().nullable(),
      appliesToForeigners: z.boolean(),
      note: z.string().optional(),
    }),
  ),
  sources: z.array(Source).min(1),
  notes: z.array(z.string()),
});
export type TaxRules = z.infer<typeof TaxRules>;

export const Fx = z.object({
  base: z.literal("IDR"),
  retrievedAt: isoDate,
  /** IDR per 1 unit, as published (e.g. Bank Indonesia kurs transaksi buy/sell). lib/format computes the mid. */
  quotes: z.array(
    z.object({
      currency: z.string().length(3),
      buy: z.number().positive().nullable(),
      sell: z.number().positive().nullable(),
      mid: z.number().positive().nullable(),
      asOf: isoDate,
      source: Source,
    }),
  ),
  /** currencies the IDR source does not quote: units per 1 USD, converted via the USD quote in code */
  crosses: z.array(z.object({ currency: z.string().length(3), perUsd: z.number().positive(), asOf: isoDate, source: Source })),
});
export type Fx = z.infer<typeof Fx>;

/* ------------------------------------------------------------------ */
/* Module 3 · Profile and skill gap                                     */
/* ------------------------------------------------------------------ */

export const Evidence = z.enum(["proven", "claimed", "none"]);

export const Profile = z.object({
  generatedAt: isoDate,
  name: z.string().nullable(),
  headline: z.string().nullable(),
  inputs: z.array(z.object({ kind: z.enum(["cv", "portfolio", "github", "website", "other"]), ref: z.string() })),
  missingInputs: z.array(z.string()),
  skills: z.array(
    z.object({
      skill: z.string(),
      category: z.enum(["design", "frontend", "research", "tooling", "soft", "other"]),
      evidence: Evidence,
      proof: z.array(z.string()),
    }),
  ),
  experience: z.array(
    z.object({ title: z.string(), org: z.string(), start: z.string().nullable(), end: z.string().nullable(), summary: z.string() }),
  ),
  education: z.array(z.object({ degree: z.string(), school: z.string(), year: z.string().nullable() })),
  certifications: z.array(z.object({ name: z.string(), issuer: z.string(), year: z.string().nullable() })),
  projects: z.array(z.object({ name: z.string(), url: z.string().nullable(), stack: z.array(z.string()), summary: z.string() })),
  github: z
    .object({ username: z.string(), publicRepos: z.number().int(), topLanguages: z.array(z.string()), notableRepos: z.array(z.string()) })
    .nullable(),
});
export type Profile = z.infer<typeof Profile>;

export const Gap = z.object({
  role: z.string(),
  country: CountryCode,
  generatedAt: isoDate,
  readiness: z.object({ junior: z.number().min(0).max(100), mid: z.number().min(0).max(100), senior: z.number().min(0).max(100) }),
  summary: z.string(),
  items: z.array(
    z.object({
      id: z.string(),
      category: z.enum(["skill", "certification", "proof", "research", "experience", "work_pass"]),
      requirement: z.string(),
      status: z.enum(["strong", "unproven", "missing"]),
      demand: z.enum(["high", "medium", "low"]),
      action: z.string(),
      effort: z.string().nullable(),
      source: Source.nullable(),
    }),
  ),
});
export type Gap = z.infer<typeof Gap>;

/* ------------------------------------------------------------------ */
/* Module 4 · Opportunities                                             */
/* ------------------------------------------------------------------ */

export const Opportunity = z.object({
  id: z.string(),
  title: z.string(),
  provider: z.string(),
  providerType: z.enum(["government", "university", "private", "ngo"]),
  country: CountryCode,
  type: z.enum(["scholarship", "fellowship", "talent-program", "language"]),
  level: z.array(z.enum(["bachelor", "master", "phd", "postdoc", "professional", "language"])),
  funding: z.object({ coverage: z.array(z.string()), amount: z.number().nullable(), currency: z.string().nullable(), period: z.enum(["month", "year", "total"]).nullable() }),
  eligibility: z.array(z.string()),
  indonesiansEligible: z.boolean().nullable(),
  /** ISO date, "rolling", or null when unknown */
  deadline: z.union([isoDate, z.literal("rolling")]).nullable(),
  deadlineNote: z.string().optional(),
  intake: z.string().optional(),
  url: z.url(),
  source: Source,
  retrievedAt: isoDate,
  status: z.enum(["open", "upcoming", "expired", "unknown"]),
  relevance: z.string().optional(),
});
export type Opportunity = z.infer<typeof Opportunity>;
export const OpportunitiesFile = z.object({ generatedAt: isoDate, items: z.array(Opportunity) });

/* ------------------------------------------------------------------ */
/* Phase 2 · Mind maps (visa & PR, language)                            */
/* ------------------------------------------------------------------ */

const slug = z.string().regex(/^[a-z0-9-]+$/);
export const MapTone = z.enum(["neutral", "lime", "red", "amber", "blue", "violet", "green"]);

export const MindMapNode = z.object({
  id: slug,
  title: z.string().min(1),
  /** one short line under the title, e.g. "S$5,600+/mo · COMPASS" */
  meta: z.string(),
  /** route = on the recommended route; option = possible; ineligible / optional = shown muted */
  fit: z.enum(["route", "option", "ineligible", "optional"]),
  tag: z.object({ label: z.string(), tone: MapTone }),
  description: z.string(),
  /** up to four key facts for the detail panel; value null when not found */
  facts: z.array(z.object({ label: z.string(), value: z.string().nullable(), note: z.string().optional(), source: Source.nullable() })).max(4),
  /** visa only: minimum qualifying salary. The website compares it with the role's salary data. */
  salaryFloor: z
    .object({ amount: z.number().positive(), currency: z.string().length(3), period: z.enum(["month", "year"]), note: z.string().optional(), source: Source })
    .nullable()
    .optional(),
  /** language only: how far the user's proven level is from this node, from profile evidence */
  progress: z.object({ label: z.string(), from: z.string(), to: z.string(), percent: z.number().min(0).max(100), basis: z.string() }).nullable().optional(),
  requirements: z.array(
    z.object({
      /** stable: <country>-<kind>-<slug>, so checkbox state survives a refresh */
      id: z.string(),
      label: z.string(),
      /** short tag, e.g. "From CV", "Employer", "Points test" */
      tag: z.string(),
      /** true when the profile already proves it; null when unknown */
      met: z.boolean().nullable(),
      source: Source.nullable(),
    }),
  ),
  /** ids of nodes this one leads to */
  leadsTo: z.array(slug),
  sources: z.array(Source).min(1),
});
export type MindMapNode = z.infer<typeof MindMapNode>;

export const MindMap = z
  .object({
    kind: z.enum(["visa", "language"]),
    country: CountryCode,
    generatedAt: isoDate,
    /** subtitle on the root node, e.g. "Indonesian passport" */
    rootMeta: z.string(),
    summary: z.string(),
    branches: z.array(z.object({ id: slug, label: z.string(), tone: MapTone, nodes: z.array(MindMapNode).min(1) })).min(1),
    route: z.object({
      title: z.string(),
      summary: z.string(),
      steps: z.array(z.object({ nodeId: slug.nullable(), title: z.string(), meta: z.string(), status: z.enum(["done", "current", "next"]) })),
    }),
    notes: z.array(z.string()),
  })
  .superRefine((m, ctx) => {
    const ids = m.branches.flatMap((b) => b.nodes.map((n) => n.id));
    const known = new Set(ids);
    if (known.size !== ids.length) ctx.addIssue({ code: "custom", message: "node ids must be unique" });
    const refs = [...m.branches.flatMap((b) => b.nodes.flatMap((n) => n.leadsTo)), ...m.route.steps.flatMap((s) => (s.nodeId ? [s.nodeId] : []))];
    for (const r of refs) if (!known.has(r)) ctx.addIssue({ code: "custom", message: `unknown node id "${r}" in leadsTo or route` });
  });
export type MindMap = z.infer<typeof MindMap>;
export type MindMapKind = MindMap["kind"];

/* ------------------------------------------------------------------ */
/* User state (written by the website)                                  */
/* ------------------------------------------------------------------ */

export const UserState = z.object({
  opportunities: z.record(z.string(), z.enum(["saved", "preparing", "applied", "result"])),
  actions: z.record(z.string(), z.boolean()),
  salaryInput: z.record(z.string(), z.number()).default({}),
  /** mind map nodes added to the master checklist, keyed <country>-<kind>-<nodeId> */
  checklist: z.record(z.string(), z.boolean()).default({}),
});
export type UserState = z.infer<typeof UserState>;

/** which schema validates which file under data/ */
export const fileSchemas: Array<{ pattern: RegExp; schema: z.ZodType; name: string }> = [
  { pattern: /^roles\.json$/, schema: RolesFile, name: "RolesFile" },
  { pattern: /^forecast\/[a-z]{2}\/[a-z0-9-]+\.json$/, schema: Forecast, name: "Forecast" },
  { pattern: /^salary\/[a-z]{2}\/[a-z0-9-]+\.json$/, schema: Salary, name: "Salary" },
  { pattern: /^cost-of-living\/[a-z]{2}\/[a-z0-9-]+\.json$/, schema: CostOfLiving, name: "CostOfLiving" },
  { pattern: /^tax-rules\/[a-z]{2}-\d{4}\.json$/, schema: TaxRules, name: "TaxRules" },
  { pattern: /^fx\.json$/, schema: Fx, name: "Fx" },
  { pattern: /^profile\/me\.json$/, schema: Profile, name: "Profile" },
  { pattern: /^gap\/[a-z]{2}\/[a-z0-9-]+\.json$/, schema: Gap, name: "Gap" },
  { pattern: /^opportunities\.json$/, schema: OpportunitiesFile, name: "OpportunitiesFile" },
  { pattern: /^mindmap\/(visa|language)\/[a-z]{2}\.json$/, schema: MindMap, name: "MindMap" },
  { pattern: /^state\/user\.json$/, schema: UserState, name: "UserState" },
];
