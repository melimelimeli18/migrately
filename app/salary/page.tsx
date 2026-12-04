import { Suspense } from "react";
import { loadAll, COUNTRY } from "@/lib/data";
import { OUTLOOK, one, pickRoleCountry, type Search } from "@/lib/compute";
import { Loading, PageHeader } from "@/components/ui";
import { SalaryCalculator, type CountryBundle, type SalaryFilters } from "@/components/salary-calculator";

export default function Page(props: PageProps<"/salary">) {
  return (
    <Suspense fallback={<Loading />}>
      <SalaryPage searchParams={props.searchParams} />
    </Suspense>
  );
}

async function SalaryPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [sp, data] = await Promise.all([searchParams, loadAll()]);
  const { roleSlug, country } = pickRoleCountry(data, sp);
  const pick = <T extends string>(v: string | undefined, allowed: readonly T[], fallback: T) => (allowed.includes(v as T) ? (v as T) : fallback);
  const initial: SalaryFilters = {
    country,
    level: pick(one(sp.level), ["junior", "mid", "senior"] as const, "mid"),
    lifestyle: pick(one(sp.lifestyle), ["frugal", "moderate", "comfortable"] as const, "moderate"),
    residency: pick(one(sp.tax), ["resident", "non-resident"] as const, "resident"),
  };

  const bundles: CountryBundle[] = data.countries.map((c) => {
    const info = COUNTRY[c];
    const f = data.forecasts[c]?.[roleSlug];
    return {
      country: c,
      name: info.name,
      city: info.city,
      pass: info.pass,
      currency: data.salaries[c]?.[roleSlug]?.currency ?? info.currency,
      outlook: f ? { label: OUTLOOK[f.outlook].label, tone: OUTLOOK[f.outlook].tone } : null,
      salary: data.salaries[c]?.[roleSlug] ?? null,
      col: data.costOfLiving[c]?.[info.citySlug] ?? null,
      rules: data.taxRules[c] ?? null,
    };
  });

  return (
    <>
      <PageHeader
        eyebrow="Module 2 · Salary, tax & cost of living"
        title="Salary vs cost of living"
        sub="Gross → tax → net, then compared with real living costs. Tax is computed locally from official rules."
      />
      <SalaryCalculator bundles={bundles} roles={data.roles.map((r) => ({ slug: r.slug, title: r.title }))} roleSlug={roleSlug} initial={initial} fx={data.fx} />
      <p className="t-caption mt-6 font-normal text-ink-3">
        Estimates only, not tax or financial advice. Rules come from {Object.values(data.taxRules).map((r) => r?.sources[0]?.publisher).filter(Boolean).join(", ") || "data/tax-rules"}, each stored with its source URL and retrieval date.
      </p>
    </>
  );
}
