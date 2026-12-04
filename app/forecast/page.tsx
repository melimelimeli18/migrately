import { Suspense } from "react";
import { FxProvider, FxText } from "@/components/fx";
import { Briefcase, FileJson, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { loadAll } from "@/lib/data";
import { CONFIDENCE, OUTLOOK, pickRoleCountry, type Search } from "@/lib/compute";
import { shortDate, fxRates } from "@/lib/format";
import { SourcesTable, uniqueSources } from "@/components/sources-table";
import { Badge, Card, CardHeader, ChipLink, CountryAvatar, Loading, PageHeader, SegLink, Segmented, SourceLine, cx } from "@/components/ui";
import { CopyCommand } from "@/components/client";

export default function Page(props: PageProps<"/forecast">) {
  return (
    <Suspense fallback={<Loading />}>
      <Forecast searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Forecast({ searchParams }: { searchParams: Promise<Search> }) {
  const [sp, data] = await Promise.all([searchParams, loadAll()]);
  const { roleSlug, role, country } = pickRoleCountry(data, sp);
  const f = data.forecasts[country]?.[roleSlug] ?? null;
  const q = (o: Record<string, string>) => `/forecast?${new URLSearchParams({ role: roleSlug, country, ...o })}`;
  const roleName = role?.title.split(" (")[0] ?? roleSlug;

  const sources = f ? uniqueSources([...f.projections.map((p) => p.source), ...f.signals.map((s) => s.source), ...f.risingSkills.map((s) => s.source)]) : [];

  return (
    <FxProvider rates={fxRates(data.fx)}>
      <PageHeader
        eyebrow="Module 1 · Job outlook"
        title="Job outlook forecast"
        sub="Aggregated from official projections and established research only. Every number links to its source."
        right={
          <>
            <div className="flex flex-wrap gap-1.5">
              {data.roles.map((r) => (
                <ChipLink key={r.slug} href={q({ role: r.slug })} active={r.slug === roleSlug}>
                  <Briefcase size={14} /> {r.title.split(" (")[0]}
                </ChipLink>
              ))}
            </div>
            <Segmented>
              {data.countries.map((c) => (
                <SegLink key={c} href={q({ country: c })} active={c === country}>
                  {c.toUpperCase()}
                </SegLink>
              ))}
            </Segmented>
          </>
        }
      />

      {!f ? (
        <Card>
          <CardHeader title={`No forecast for ${roleName} in ${country.toUpperCase()} yet`} sub="Run this in Claude Code, then refresh." />
          <div className="max-w-xl">
            <CopyCommand command={`/migrately-forecast "${roleName}" ${country}`} />
          </div>
        </Card>
      ) : (
        <div className="grid gap-6">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]">
            <section className="hero-sky min-w-0 rounded-[24px] p-5 shadow-card sm:rounded-[28px] sm:p-7">
              <div className="mb-6 flex items-center gap-2">
                <CountryAvatar country={country} size={32} />
                <span className="font-medium">{data.roles.find((r) => r.slug === roleSlug)?.title.split(" (")[0]}</span>
              </div>
              <p className="t-body-s text-ink-2">Outlook</p>
              <p className="t-h-xl mt-1">{OUTLOOK[f.outlook].label}</p>
              <p className="t-body-s mt-4 text-ink-2"><FxText text={f.summary} /></p>
              <dl className="t-body-s mt-6 divide-y divide-line rounded-[16px] bg-white p-1">
                <Row k="Confidence">
                  <Badge tone={CONFIDENCE[f.confidence].tone}>
                    {CONFIDENCE[f.confidence].label} · {sources.length} sources
                  </Badge>
                </Row>
                <Row k="Shortage list">
                  {f.onShortageList === null ? (
                    <Badge>Unknown</Badge>
                  ) : f.onShortageList ? (
                    <Badge tone="lime">Yes</Badge>
                  ) : (
                    <Badge>Not listed</Badge>
                  )}
                </Row>
                <Row k="Generated">{shortDate(f.generatedAt)}</Row>
              </dl>
              {f.shortageNote && <p className="t-caption mt-3 font-normal text-ink-2">{f.shortageNote}</p>}
            </section>

            <Card>
              <CardHeader title="Projections" sub="Numbers exactly as published. Migrately does not extrapolate between them." />
              {f.projections.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {f.projections.map((p, i) => (
                    <div key={i} className="rounded-[16px] bg-subtle p-4">
                      <p className="t-body-s text-ink-2">{p.metric}</p>
                      <p className="mt-2 flex items-baseline gap-1.5">
                        <span className="t-num-l tabular">{p.value === null ? "n/a" : fmtValue(p.value, p.unit)}</span>
                        <span className="t-body-s text-ink-2">
                          {p.unit.startsWith("%") ? p.unit.slice(1) : p.unit}
                          {p.horizonYear && ` · by ${p.horizonYear}`}
                        </span>
                      </p>
                      {p.note && <p className="t-caption mt-1 font-normal text-ink-2"><FxText text={p.note} /></p>}
                      <SourceLine source={p.source} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="t-body-s text-ink-2">No numeric projection was published for this role. The outlook rests on the signals below.</p>
              )}
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
            <Card>
              <CardHeader title="What drives the outlook" right={<Badge>{f.signals.length} signals</Badge>} />
              <ul className="divide-y divide-line">
                {f.signals.map((s, i) => (
                  <li key={i} className="flex gap-3 py-3.5 first:pt-0">
                    <span
                      className={cx(
                        "flex size-8 shrink-0 items-center justify-center rounded-full",
                        s.direction > 0 ? "bg-lime-soft text-lime-ink" : s.direction < 0 ? "bg-red-soft text-red" : "bg-blue-soft text-blue",
                      )}
                    >
                      {s.direction > 0 ? <TrendingUp size={15} /> : s.direction < 0 ? <TrendingDown size={15} /> : <Minus size={15} />}
                    </span>
                    <div className="min-w-0">
                      <p className="t-body-s"><FxText text={s.summary} /></p>
                      <SourceLine source={s.source} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="Rising skills" right={<Badge tone="lime">Feeds Skill Gap</Badge>} />
              <ul className="grid gap-3">
                {f.risingSkills.map((s, i) => (
                  <li key={i} className="rounded-[16px] bg-subtle p-3.5">
                    <p className="font-medium">{s.skill}</p>
                    <p className="t-body-s text-ink-2"><FxText text={s.evidence} /></p>
                    <SourceLine source={s.source} />
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <section>
            <h2 className="t-h-l mb-4">Compare countries</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {data.countries.map((c) => {
                const cf = data.forecasts[c]?.[roleSlug];
                const active = c === country;
                return (
                  <a key={c} href={q({ country: c })} className={cx("rounded-[22px] p-5 shadow-card", active ? "bg-lime" : "bg-surface")}>
                    <div className="mb-4 flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium">
                        <CountryAvatar country={c} size={30} /> {c.toUpperCase()}
                      </span>
                      {cf && <Badge tone={active ? "outline" : OUTLOOK[cf.outlook].tone}>{OUTLOOK[cf.outlook].label}</Badge>}
                    </div>
                    <p className="t-body-s text-ink-2">
                      {cf ? `${CONFIDENCE[cf.confidence].label} confidence · ${cf.onShortageList ? "on shortage list" : cf.onShortageList === false ? "not on shortage list" : "shortage list unknown"}` : "Not analysed yet"}
                    </p>
                  </a>
                );
              })}
            </div>
          </section>

          <Card>
            <CardHeader
              title="Sources used"
              right={
                <Badge tone="outline" className="max-w-full truncate font-mono">
                  <FileJson size={12} className="shrink-0" /> data/forecast/{country}/{roleSlug}.json
                </Badge>
              }
            />
            <SourcesTable sources={sources} />
          </Card>
        </div>
      )}
    </FxProvider>
  );
}

function fmtValue(v: number, unit: string) {
  const s = Math.abs(v) >= 1000 ? v.toLocaleString("en-US") : String(v);
  return unit.startsWith("%") ? `${v > 0 ? "+" : ""}${s}%` : s;
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-3 py-2.5">
      <dt className="text-ink-2">{k}</dt>
      <dd>{children}</dd>
    </div>
  );
}

