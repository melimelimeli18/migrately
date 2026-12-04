import { Suspense } from "react";
import { Briefcase } from "lucide-react";
import { loadAll, COUNTRY } from "@/lib/data";
import { OUTLOOK, pickRoleCountry, type Search } from "@/lib/compute";
import { ChipLink, Loading, PageHeader } from "@/components/ui";
import { SalaryCalculator, type CountryBundle } from "@/components/salary-calculator";

export default function Page(props: PageProps<"/salary">) {
  return (
    <Suspense fallback={<Loading />}>
      <SalaryPage searchParams={props.searchParams} />
    </Suspense>
  );
}

async function SalaryPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [sp, data] = await Promise.all([searchParams, loadAll()]);
  const { roleSlug, role, country } = pickRoleCountry(data, sp);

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
        right={
          <div className="flex gap-1.5">
            {data.roles.map((r) => (
              <ChipLink key={r.slug} href={`/salary?role=${r.slug}&country=${country}`} active={r.slug === roleSlug}>
                <Briefcase size={14} /> {r.title.split(" (")[0]}
              </ChipLink>
            ))}
          </div>
        }
      />
      <SalaryCalculator key={roleSlug} bundles={bundles} initialCountry={country} roleTitle={role?.title.split(" (")[0] ?? roleSlug} fx={data.fx} />
      <p className="t-caption mt-6 font-normal text-ink-3">
        Estimates only, not tax or financial advice. Rules come from {Object.values(data.taxRules).map((r) => r?.sources[0]?.publisher).filter(Boolean).join(", ") || "data/tax-rules"}, each stored with its source URL and retrieval date.
      </p>
    </>
  );
}
