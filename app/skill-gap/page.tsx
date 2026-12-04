import { Suspense } from "react";
import { FxProvider, FxText } from "@/components/fx";
import { ArrowUpRight, Award, Briefcase, FileText, FolderGit2, Globe, Upload } from "lucide-react";
import { loadAll } from "@/lib/data";
import { pickRoleCountry, one, type Search } from "@/lib/compute";
import { ago, fxRates } from "@/lib/format";
import type { Gap } from "@/schemas";
import { Badge, Card, CardHeader, ChipLink, Loading, Meter, PageHeader, SegLink, Segmented, SourceLine, cx, type Tone } from "@/components/ui";
import { ActionCheckbox, CopyCommand } from "@/components/client";

export default function Page(props: PageProps<"/skill-gap">) {
  return (
    <Suspense fallback={<Loading />}>
      <SkillGap searchParams={props.searchParams} />
    </Suspense>
  );
}

const STATUS: Record<Gap["items"][number]["status"], { label: string; tone: Tone }> = {
  strong: { label: "Strong", tone: "green" },
  unproven: { label: "Claimed only", tone: "amber" },
  missing: { label: "Missing", tone: "red" },
};
const CATS = [
  ["all", "All"],
  ["skill", "Skills"],
  ["proof", "Proof of work"],
  ["certification", "Certifications"],
  ["experience", "Experience"],
  ["work_pass", "Work pass"],
] as const;
const KIND_ICON = { cv: FileText, portfolio: Globe, github: FolderGit2, website: Globe, other: FileText };

async function SkillGap({ searchParams }: { searchParams: Promise<Search> }) {
  const [sp, data] = await Promise.all([searchParams, loadAll()]);
  const { roleSlug, role, country } = pickRoleCountry(data, sp);
  const cat = one(sp.cat) ?? "all";
  const gap = data.gaps[country]?.[roleSlug] ?? null;
  const p = data.profile;
  const roleName = role?.title.split(" (")[0] ?? roleSlug;
  const q = (o: Record<string, string>) => `/skill-gap?${new URLSearchParams({ role: roleSlug, country, cat, ...o })}`;

  const items = gap?.items ?? [];
  const shown = cat === "all" ? items : items.filter((i) => i.category === cat);
  const todo = items.filter((i) => i.status !== "strong");
  const done = todo.filter((i) => data.state.actions[i.id]).length;
  const count = (s: string) => items.filter((i) => i.status === s).length;
  const closest = gap ? (["senior", "mid", "junior"] as const).find((l) => gap.readiness[l] >= 60) ?? "junior" : null;

  return (
    <FxProvider rates={fxRates(data.fx)}>
      <PageHeader
        eyebrow="Module 3 · Skill gap"
        title="Skill gap analysis"
        sub={`Your CV, GitHub and portfolio compared with what ${roleName} roles in ${country.toUpperCase()} ask for.`}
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Your knowledge base" right={p && <Badge>{p.inputs.length} sources</Badge>} />
          {p ? (
            <div className="grid gap-2">
              {p.inputs.map((i) => {
                const Icon = KIND_ICON[i.kind];
                return (
                  <div key={i.ref} className="flex items-center gap-3 rounded-[16px] bg-subtle p-3.5">
                    <Icon size={18} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="t-body-s truncate font-medium">{i.ref}</p>
                      <p className="t-caption font-normal capitalize text-ink-2">{i.kind}</p>
                    </div>
                    <Badge tone="green">Read</Badge>
                  </div>
                );
              })}
              {p.missingInputs.map((m) => (
                <div key={m} className="flex items-center gap-3 rounded-[16px] bg-subtle p-3.5">
                  <Award size={18} className="shrink-0" />
                  <p className="t-body-s min-w-0 flex-1 text-ink-2">{m}</p>
                  <Badge tone="amber">Missing</Badge>
                </div>
              ))}
              <div className="mt-2 flex flex-col items-center gap-1 rounded-[16px] border-[1.5px] border-dashed border-line-strong p-5 text-center">
                <Upload size={18} />
                <p className="t-body-s font-medium">Put your CV, portfolio or certificates in</p>
                <code className="t-caption font-mono text-ink-2">data/profile/files/</code>
                <p className="t-caption font-normal text-ink-3">then run /migrately-profile. Files stay on this computer.</p>
              </div>
            </div>
          ) : (
            <CopyCommand command="/migrately-profile" />
          )}
        </Card>

        <section className="hero-sky min-w-0 rounded-[24px] p-5 shadow-card sm:rounded-[28px] sm:p-7">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="t-h-l">Readiness by level</h2>
              <p className="t-body-s mt-1 text-ink-2">Share of high-demand requirements you can already prove.</p>
            </div>
            {gap && <Badge tone="outline" className="bg-white">Last run {ago(gap.generatedAt, data.now)}</Badge>}
          </div>
          {gap ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
                {(["junior", "mid", "senior"] as const).map((l) => {
                  const v = gap.readiness[l];
                  const tone = v >= 75 ? "green" : v >= 50 ? "lime" : "amber";
                  return (
                    <div key={l} className="rounded-[22px] bg-white p-5">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="font-medium capitalize">{l}</span>
                        <Badge tone={tone === "lime" ? "lime" : tone}>{v >= 75 ? "Ready" : v >= 50 ? "Close" : "Far"}</Badge>
                      </div>
                      <p className="flex items-baseline gap-1">
                        <span className="t-num-xl tabular">{v}</span>
                        <span className="text-ink-2">%</span>
                      </p>
                      <div className="mt-3">
                        <Meter value={v} tone={tone} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 rounded-[22px] bg-white p-5">
                <p className="font-medium">
                  You are closest to {closest} level. {count("missing") + count("unproven")} gaps stand in the way.
                </p>
                <p className="t-body-s mt-1 text-ink-2"><FxText text={gap.summary} /></p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge tone="red">{count("missing")} missing</Badge>
                  <Badge tone="amber">{count("unproven")} claimed only</Badge>
                  <Badge tone="green">{count("strong")} strengths</Badge>
                </div>
              </div>
            </>
          ) : (
            <div className="max-w-xl">
              <p className="t-body-s mb-3 text-ink-2">No gap analysis for {roleName} in {country.toUpperCase()} yet.</p>
              <CopyCommand command={`/migrately-gap "${roleName}" ${country}`} />
            </div>
          )}
        </section>
      </div>

      {gap && (
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
          <Card>
            <CardHeader
              title="Gaps & evidence"
              right={
                <div className="flex flex-wrap gap-1">
                  {CATS.map(([k, label]) => (
                    <a key={k} href={q({ cat: k })} className={cx("t-body-s rounded-full px-3.5 py-2 font-medium", cat === k ? "bg-inverse text-white" : "hover:bg-subtle")}>
                      {label}
                    </a>
                  ))}
                </div>
              }
            />
            <div className="t-caption hidden grid-cols-[1.3fr_110px_90px_1.6fr] gap-3 px-4 pb-2 font-normal text-ink-3 md:grid">
              <span>Requirement</span>
              <span>Status</span>
              <span>Demand</span>
              <span>Recommended action</span>
            </div>
            <div className="grid gap-1.5">
              {shown.map((i) => (
                <div key={i.id} className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2 rounded-[16px] bg-subtle px-4 py-3 md:grid-cols-[1.3fr_110px_90px_1.6fr]">
                  <div className="col-span-full min-w-0 md:col-span-1">
                    <p className="t-body-s font-medium"><FxText text={i.requirement} /></p>
                    <p className="t-caption font-normal capitalize text-ink-2">{i.category.replace("_", " ")}</p>
                    {i.source && <SourceLine source={i.source} label={i.source.publisher} />}
                  </div>
                  <span>
                    <Badge tone={STATUS[i.status].tone}>{STATUS[i.status].label}</Badge>
                  </span>
                  <span className="t-body-s capitalize text-ink-2">{i.demand}</span>
                  <p className="t-body-s col-span-full flex gap-1.5 md:col-span-1">
                    <ArrowUpRight size={14} className="mt-0.5 shrink-0" />
                    <span>
                      {i.action}
                      {i.effort && <span className="text-ink-3"> · {i.effort}</span>}
                    </span>
                  </p>
                </div>
              ))}
              {!shown.length && <p className="t-body-s px-4 py-3 text-ink-2">Nothing in this category.</p>}
            </div>
          </Card>

          <Card className="self-start">
            <CardHeader title="Action plan" right={<Badge tone="red">{todo.filter((i) => i.demand === "high" && !data.state.actions[i.id]).length} high demand</Badge>} />
            <div className="t-body-s mb-2 flex justify-between text-ink-2">
              <span>
                {done} of {todo.length} actions
              </span>
              <span>{todo.length ? Math.round((done / todo.length) * 100) : 0}%</span>
            </div>
            <Meter value={todo.length ? (done / todo.length) * 100 : 0} />
            <div className="mt-3">
              {todo
                .sort((a, b) => ({ high: 0, medium: 1, low: 2 })[a.demand] - ({ high: 0, medium: 1, low: 2 })[b.demand])
                .map((i) => (
                  <ActionCheckbox key={i.id} id={i.id} checked={!!data.state.actions[i.id]} label={i.action} tag={i.demand === "high" ? "High" : i.demand === "medium" ? "Medium" : "Low"} />
                ))}
            </div>
          </Card>
        </div>
      )}
    </FxProvider>
  );
}
