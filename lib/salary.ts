import type { Level, Salary, SalaryDatapoint, CostOfLiving } from "@/schemas";

/** Monthly figure of a datapoint (annual figures are divided by 12). */
export const toMonthly = (d: Pick<SalaryDatapoint, "value" | "period">) => (d.period === "year" ? d.value / 12 : d.value);

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export interface LevelSummary {
  level: Level | "all";
  low: number | null;
  median: number | null;
  high: number | null;
  /** how many datapoints fed each figure */
  n: number;
  publishers: string[];
}

/**
 * Combine datapoints from several sources into one band per level.
 * low = median of p25/min figures, high = median of p75/max figures,
 * median = median of median/mean figures, or the midpoint of low and high
 * when no source gives a median (flagged by `medianFromRange`).
 */
export function summarizeLevel(
  salary: Salary,
  level: Level | "all",
): LevelSummary & { medianFromRange: boolean; fromAllLevels: boolean } {
  let pts = salary.datapoints.filter((d) => d.level === level && d.currency === salary.currency);
  let fromAllLevels = level === "all";
  if (!pts.length && level !== "all") {
    pts = salary.datapoints.filter((d) => d.level === "all" && d.currency === salary.currency);
    fromAllLevels = true;
  }
  const of = (stats: SalaryDatapoint["stat"][]) => pts.filter((d) => stats.includes(d.stat)).map(toMonthly);
  const low = median(of(["p25", "min"]));
  const high = median(of(["p75", "max"]));
  let mid = median(of(["median", "mean"]));
  let medianFromRange = false;
  if (mid === null && low !== null && high !== null) {
    mid = (low + high) / 2;
    medianFromRange = true;
  }
  return {
    level,
    low,
    median: mid,
    high,
    n: pts.length,
    publishers: [...new Set(pts.map((p) => p.source.publisher))],
    medianFromRange,
    fromAllLevels,
  };
}

export type Position = "below" | "median" | "above";
/** within ±5% of the median counts as "median" */
export function positionVsMedian(value: number, med: number): { position: Position; diff: number } {
  const diff = (value - med) / med;
  return { position: diff < -0.05 ? "below" : diff > 0.05 ? "above" : "median", diff };
}

export type Lifestyle = "frugal" | "moderate" | "comfortable";
export function livingCost(col: CostOfLiving, lifestyle: Lifestyle) {
  const items = col.items.map((i) => ({ ...i, amount: i[lifestyle] }));
  const byCategory = new Map<string, number>();
  let missing = 0;
  for (const i of items) {
    if (i.amount === null) {
      missing++;
      continue;
    }
    byCategory.set(i.category, (byCategory.get(i.category) ?? 0) + i.amount);
  }
  const total = [...byCategory.values()].reduce((s, x) => s + x, 0);
  return { items, byCategory, total, missing };
}
