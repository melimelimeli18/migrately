import { Suspense } from "react";
import { FxProvider, FxText, Idr } from "@/components/fx";
import { ArrowUpRight, GraduationCap, Link2, ShieldCheck, Sparkles, Target, TrendingDown, TrendingUp, Minus, Wallet } from "lucide-react";
import { loadAll, type AppData } from "@/lib/data";
import { countryRow, OUTLOOK, pickRoleCountry, type Search } from "@/lib/compute";
import { ago, money, pct, fxRates } from "@/lib/format";
import { Badge, ButtonLink, Card, CardHeader, ChipLink, Loading, Meter, PageHeader, SourceLine, cx } from "@/components/ui";
import { ActionCheckbox, CopyCommand } from "@/components/client";
import { CountryTable } from "@/components/country-table";

export default function Page(props: PageProps<"/">) {
  return (
    <Suspense fallback={<Loading />}>
      <Overview searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Overview({ searchParams }: { searchParams: Promise<Search> }) {
  const [sp, data] = await Promise.all([searchParams, loadAll()]);
  const { roleSlug, role } = pickRoleCountry(data, sp);
  const rows = data.countries.map((c) => countryRow(data, roleSlug, c));
  const hasData = rows.some((r) => r.forecast || r.salary);
  const best = bestMatch(data);
  const officialCount = countOfficialSources(data);

  const now = data.now;
  const open = data.opportunities.filter((o) => o.status === "open" || o.status === "upcoming");
  const closing = open.filter((o) => o.deadline && o.deadline !== "rolling" && (new Date(o.deadline).getTime() - now.getTime()) / 864e5 <= 30);

  const signals = rows
    .flatMap((r) => (r.forecast?.signals ?? []).map((s) => ({ ...s, country: r.country })))
    .sort((a, b) => Math.abs(b.direction) - Math.abs(a.direction))
    .slice(0, 4);

  const actions = rows
    .flatMap((r) => (r.gap?.items ?? []).filter((i) => i.status !== "strong").map((i) => ({ ...i, country: r.country })))
    .sort((a, b) => rank(a.demand) - rank(b.demand))
    .filter((i, idx, arr) => arr.findIndex((x) => x.requirement === i.requirement) === idx)
    .slice(0, 5);
  const allActionIds = rows.flatMap((r) => r.gap?.items.filter((i) => i.status !== "strong").map((i) => i.id) ?? []);
  const done = allActionIds.filter((id) => data.state.actions[id]).length;

  return (
    <FxProvider rates={fxRates(data.fx)}>
      <PageHeader
        title="Welcome back"
        sub={
          <span className="inline-flex flex-wrap items-center gap-2">
            Tracking {data.roles.map((r) => r.title.split(" (")[0]).join(", ")} in {data.countries.map((c) => c.toUpperCase()).join(" & ")}
            {data.lastUpdated && <> · data refreshed {ago(data.lastUpdated, now)}</>}
          </span>
        }
        right={
          <>
            <ButtonLink href="/sources" icon={<Link2 size={16} />}>
              All sources
            </ButtonLink>
            <ButtonLink href={`/salary?role=${roleSlug}`} variant="primary" icon={<Wallet size={16} />}>
              Salary calculator
            </ButtonLink>
          </>
        }
      />

      {data.issues.length > 0 && (
        <div className="t-body-s mb-6 rounded-[16px] bg-red-soft px-5 py-3 text-red">
          {data.issues.length} data file(s) failed validation and are hidden: {data.issues.map((i) => i.file).join(", ")}. Run <code>npm run validate</code>.
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="grid min-w-0 content-start gap-6">
          {best ? (
            <section className="hero-sky relative overflow-hidden rounded-[24px] p-5 shadow-card sm:rounded-[28px] sm:p-8">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                <Badge tone="outline" className="bg-white/80">
                  <Sparkles size={12} /> Best match right now
                </Badge>
                <Badge tone="outline" className="bg-white/80">
                  <ShieldCheck size={12} /> {officialCount} official sources
                </Badge>
              </div>
              <h2 className="t-h-xl">
                {best.roleTitle} → {best.row.info.name}
              </h2>
              <div className="t-body-s mt-3 flex flex-wrap gap-x-5 gap-y-2 text-ink-2">
                {best.row.forecast && (
                  <span className="inline-flex items-center gap-1.5">
                    <TrendingUp size={14} /> {OUTLOOK[best.row.forecast.outlook].label}
                  </span>
                )}
                {best.row.gross !== null && (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <Wallet size={14} /> Median {money(best.row.gross, best.row.currency)} / mo{best.row.gross !== null && best.row.currency !== "IDR" && <span className="text-ink-3">(<Idr value={best.row.gross} currency={best.row.currency} />)</span>}
                  </span>
                )}
                {best.row.readiness !== null && (
                  <span className="inline-flex items-center gap-1.5">
                    <Target size={14} /> {best.row.readiness}% ready · Mid level
                  </span>
                )}
              </div>
              <p className="t-body-s mt-3 max-w-xl text-ink-2"><FxText text={best.why} /></p>
              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <ButtonLink href={`/forecast?role=${best.roleSlug}&country=${best.row.country}`} icon={<Link2 size={16} />}>
                  View sources
                </ButtonLink>
                <ButtonLink href={`/salary?role=${best.roleSlug}&country=${best.row.country}`} variant="accent" icon={<ArrowUpRight size={16} />}>
                  Open analysis
                </ButtonLink>
              </div>
            </section>
          ) : (
            <EmptyHero />
          )}

          <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
            <StatCard
              icon={<Wallet size={18} />}
              value={best?.row.livingShare != null ? Math.round(best.row.livingShare * 100) : null}
              unit="%"
              label={best ? `Living cost vs net pay · ${best.row.info.city}, moderate` : "Living cost vs net pay"}
            />
            <StatCard
              icon={<Target size={18} />}
              value={best?.row.readiness ?? null}
              unit="%"
              label={best ? `Readiness for mid-level ${best.roleTitle.split(" (")[0]}` : "Readiness (run /migrately-gap)"}
            />
            <StatCard
              icon={<GraduationCap size={18} />}
              value={open.length || null}
              unit="open"
              badge={closing.length ? <Badge tone="red">{closing.length} closing</Badge> : undefined}
              label={`Opportunities open or upcoming · ${closing.length} close within 30 days`}
            />
          </div>

          <Card>
            <CardHeader
              title="Country comparison"
              right={
                <div className="flex flex-wrap gap-1.5">
                  {data.roles.map((r) => (
                    <ChipLink key={r.slug} href={`/?role=${r.slug}`} active={r.slug === roleSlug}>
                      {r.title.split(" (")[0]}
                    </ChipLink>
                  ))}
                </div>
              }
            />
            {hasData ? (
              <CountryTable rows={rows} roleSlug={roleSlug} />
            ) : (
              <p className="t-body-s text-ink-2">No data for {role?.title} yet. Run the commands on the right.</p>
            )}
            <p className="t-caption mt-4 font-normal text-ink-3">
              Mid level, moderate single lifestyle. Net pay is computed locally from data/tax-rules (resident rates); IDR via data/fx.json.
            </p>
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Outlook signals" right={data.lastUpdated && <Badge>Updated {ago(data.lastUpdated, now)}</Badge>} />
            {signals.length ? (
              <ul className="divide-y divide-line">
                {signals.map((s, i) => (
                  <li key={i} className="flex gap-3 py-3.5 first:pt-0">
                    <SignalIcon direction={s.direction} />
                    <div className="min-w-0">
                      <p className="t-body-s">
                        <span className="font-medium uppercase text-ink-3">{s.country} · </span>
                        <FxText text={s.summary} />
                      </p>
                      <SourceLine source={s.source} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="t-body-s text-ink-2">Run /migrately-forecast to collect signals.</p>
            )}
            <a href={`/forecast?role=${roleSlug}`} className="t-body-s mt-3 inline-flex items-center gap-1 font-medium">
              Open forecast <ArrowUpRight size={14} />
            </a>
          </Card>

          <Card>
            <CardHeader title="Next actions" right={actions.length > 0 && <Badge tone="red">{actions.filter((a) => a.demand === "high").length} high demand</Badge>} />
            {actions.length ? (
              <>
                <div className="t-body-s mb-2 flex justify-between text-ink-2">
                  <span>
                    {done} of {allActionIds.length} steps
                  </span>
                  <span>{pct(allActionIds.length ? done / allActionIds.length : 0)}</span>
                </div>
                <Meter value={allActionIds.length ? (done / allActionIds.length) * 100 : 0} />
                <div className="mt-3">
                  {actions.map((a) => (
                    <ActionCheckbox key={a.id} id={a.id} checked={!!data.state.actions[a.id]} label={a.action} tag={a.country.toUpperCase()} />
                  ))}
                </div>
              </>
            ) : (
              <p className="t-body-s text-ink-2">Run /migrately-profile then /migrately-gap to get your action list.</p>
            )}
          </Card>

          <section className="hero-sky min-w-0 rounded-[24px] p-5 shadow-card sm:rounded-[28px] sm:p-6">
            <div className="mb-3 flex flex-wrap gap-2">
              <Badge tone="outline" className="bg-white font-mono">/migrately-forecast</Badge>
              <Badge tone="outline" className="bg-white font-mono">/migrately-opportunities</Badge>
            </div>
            <CopyCommand command={`/migrately-salary "${role?.title.split(" (")[0] ?? "Product Designer"}" all`} />
            <p className="t-caption mt-3 font-normal text-ink-2">Run it in Claude Code. Results are written to data/ and show up here on refresh.</p>
          </section>
        </div>
      </div>
    </FxProvider>
  );
}

const rank = (d: "high" | "medium" | "low") => ({ high: 0, medium: 1, low: 2 })[d];

function bestMatch(data: AppData) {
  const outlookScore = { strong: 3, growing: 2, stable: 1, declining: 0 } as const;
  let best: { score: number; roleSlug: string; roleTitle: string; row: ReturnType<typeof countryRow>; why: string } | null = null;
  for (const r of data.roles) {
    for (const c of data.countries) {
      const row = countryRow(data, r.slug, c);
      if (!row.forecast && !row.salary) continue;
      const score =
        (row.forecast ? outlookScore[row.forecast.outlook] * 20 : 0) +
        (row.livingShare !== null ? (1 - Math.min(row.livingShare, 1)) * 40 : 0) +
        (row.readiness ?? 0) * 0.4;
      if (!best || score > best.score) {
        const parts = [
          row.forecast && `outlook ${OUTLOOK[row.forecast.outlook].label.toLowerCase()} (${row.forecast.confidence} confidence)`,
          row.livingShare !== null && `living cost ${pct(row.livingShare)} of net pay`,
          row.readiness !== null && `${row.readiness}% mid-level readiness`,
        ].filter(Boolean);
        best = { score, roleSlug: r.slug, roleTitle: r.title, row, why: `Ranked on ${parts.join(", ")}.` };
      }
    }
  }
  return best;
}

function countOfficialSources(data: AppData) {
  const urls = new Set<string>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (typeof o.url === "string" && o.official === true && "publisher" in o) urls.add(o.url);
      Object.values(o).forEach(walk);
    }
  };
  walk([data.forecasts, data.salaries, data.costOfLiving, data.taxRules, data.gaps, data.opportunities]);
  return urls.size;
}

function StatCard({ icon, value, unit, label, badge }: { icon: React.ReactNode; value: number | null; unit: string; label: string; badge?: React.ReactNode }) {
  return (
    <Card className="sm:p-6">
      <div className="mb-4 flex sm:mb-6 items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-full bg-subtle">{icon}</span>
        {badge}
      </div>
      <p className="flex items-baseline gap-1.5">
        <span className="t-num-xl tabular">{value ?? "—"}</span>
        <span className="text-ink-2">{unit}</span>
      </p>
      <p className="t-body-s mt-2 text-ink-2">{label}</p>
    </Card>
  );
}

function SignalIcon({ direction }: { direction: -1 | 0 | 1 }) {
  return (
    <span
      className={cx(
        "flex size-8 shrink-0 items-center justify-center rounded-full",
        direction > 0 ? "bg-lime-soft text-lime-ink" : direction < 0 ? "bg-red-soft text-red" : "bg-blue-soft text-blue",
      )}
    >
      {direction > 0 ? <TrendingUp size={15} /> : direction < 0 ? <TrendingDown size={15} /> : <Minus size={15} />}
    </span>
  );
}

function EmptyHero() {
  return (
    <section className="hero-sky rounded-[24px] p-5 shadow-card sm:rounded-[28px] sm:p-8">
      <h2 className="t-h-xl">No analysis yet</h2>
      <p className="t-body-s mt-2 max-w-lg text-ink-2">
        Run the commands in Claude Code. They write JSON into data/, which this page reads on every refresh.
      </p>
      <div className="mt-5 grid max-w-xl gap-2">
        <CopyCommand command='/migrately-forecast "Product Designer" all' />
        <CopyCommand command='/migrately-salary "Product Designer" all' />
      </div>
    </section>
  );
}

