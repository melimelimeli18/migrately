import type { TaxRules } from "@/schemas";

/**
 * Deterministic take-home pay calculator. The agent only collects the rules
 * (data/tax-rules/*.json); every number on screen is computed here.
 */

export type TaxResidency = "resident" | "non-resident";

export interface NetPayLine {
  label: string;
  monthly: number;
  note?: string;
}

export interface NetPay {
  grossMonthly: number;
  grossAnnual: number;
  taxableAnnual: number;
  taxAnnual: number;
  taxMonthly: number;
  contributions: NetPayLine[];
  contributionsMonthly: number;
  netMonthly: number;
  effectiveTaxRate: number;
  residency: TaxResidency;
  basis: string;
}

export function progressiveTax(taxable: number, brackets: TaxRules["resident"]["brackets"]): number {
  let tax = 0;
  let lower = 0;
  for (const b of brackets) {
    const upper = b.upTo ?? Infinity;
    if (taxable <= lower) break;
    tax += (Math.min(taxable, upper) - lower) * b.rate;
    lower = upper;
  }
  return Math.max(0, tax);
}

function residentTax(grossAnnual: number, rules: TaxRules): { taxable: number; tax: number } {
  const allowances = rules.resident.allowances.reduce((s, a) => s + Math.min(a.amount, grossAnnual), 0);
  const taxable = Math.max(0, grossAnnual - allowances);
  let tax = progressiveTax(taxable, rules.resident.brackets);
  if (rules.resident.rebatePercent) {
    const rebate = tax * rules.resident.rebatePercent;
    tax -= rules.resident.rebateCap !== undefined ? Math.min(rebate, rules.resident.rebateCap) : rebate;
  }
  return { taxable, tax: Math.max(0, tax) };
}

export function computeNetPay(
  rules: TaxRules,
  grossMonthly: number,
  opts: { residency?: TaxResidency; monthsPerYear?: number; foreigner?: boolean } = {},
): NetPay {
  const residency = opts.residency ?? "resident";
  const months = opts.monthsPerYear ?? 12;
  const foreigner = opts.foreigner ?? true;
  const grossAnnual = grossMonthly * months;

  let taxableAnnual: number;
  let taxAnnual: number;
  let basis: string;

  if (residency === "resident") {
    const r = residentTax(grossAnnual, rules);
    taxableAnnual = r.taxable;
    taxAnnual = r.tax;
    basis = "Resident progressive rates";
  } else {
    const nr = rules.nonResident;
    taxableAnnual = grossAnnual;
    const lowIncome =
      nr.lowIncomeRate !== undefined &&
      nr.lowIncomeMonthlyThreshold !== undefined &&
      grossMonthly <= nr.lowIncomeMonthlyThreshold;
    const flat = grossAnnual * (lowIncome ? nr.lowIncomeRate! : nr.flatRate);
    if (nr.rule === "max_of_flat_and_resident") {
      const r = residentTax(grossAnnual, rules);
      taxAnnual = Math.max(flat, r.tax);
      basis = flat >= r.tax ? `Non-resident flat ${pct(nr.flatRate)}` : "Non-resident, resident rates (higher)";
    } else {
      taxAnnual = flat;
      basis = `Non-resident flat ${pct(lowIncome ? nr.lowIncomeRate! : nr.flatRate)}`;
    }
  }

  const contributions: NetPayLine[] = rules.contributions
    .filter((c) => !foreigner || c.appliesToForeigners)
    .map((c) => ({
      label: c.name,
      monthly: Math.min(grossMonthly, c.monthlyWageCap ?? Infinity) * c.employeeRate,
      note: c.note,
    }));
  const contributionsMonthly = contributions.reduce((s, c) => s + c.monthly, 0);
  const taxMonthly = taxAnnual / months;

  return {
    grossMonthly,
    grossAnnual,
    taxableAnnual,
    taxAnnual,
    taxMonthly,
    contributions,
    contributionsMonthly,
    netMonthly: grossMonthly - taxMonthly - contributionsMonthly,
    effectiveTaxRate: grossAnnual > 0 ? taxAnnual / grossAnnual : 0,
    residency,
    basis,
  };
}

const pct = (r: number) => `${+(r * 100).toFixed(2)}%`;
