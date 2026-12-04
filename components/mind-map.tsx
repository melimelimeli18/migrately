import Link from "next/link";
import { FxProvider, FxText, Idr, MoneyIdr } from "@/components/fx";
import { Briefcase, Check, Link2 } from "lucide-react";
import { COUNTRY, loadAll } from "@/lib/data";
import { one, pickRoleCountry, type Search } from "@/lib/compute";
import { money, fxRates } from "@/lib/format";
import { summarizeLevel } from "@/lib/salary";
import type { CountryCode, MindMap, MindMapKind, MindMapNode } from "@/schemas";
import { Badge, ButtonLink, Card, CardHeader, ChipLink, Meter, PageHeader, SegLink, Segmented, SourceLine, cx, type Tone } from "./ui";
import { ActionCheckbox, ChecklistButton, CopyCommand } from "./client";
import { MindMapCanvas, type CanvasBranch, type LeafState } from "./mind-map-canvas";

const KIND = {
  visa: {
    eyebrow: "Mind maps · Visa & PR",
    title: "Visa & PR pathways",
    sub: (c: string) => `Every pass and residency route open to you in ${c}, with the one that fits your profile highlighted.`,
    map: "visa & residency map",
    empty: "visa & PR map",
  },
  language: {
    eyebrow: "Mind maps · Language",
    title: "Language roadmap",
    sub: (c: string) => `Which languages ${c} asks for, the exams that prove them, and the programs that fund your study.`,
    map: "language map",
    empty: "language map",
  },
} as const;

const FIT: Record<MindMapNode["fit"], { label: string; tone: Tone }> = {
  route: { label: "On your route", tone: "lime" },
  option: { label: "Option", tone: "neutral" },
  ineligible: { label: "Not eligible", tone: "red" },
  optional: { label: "Optional", tone: "neutral" },
};

const leafState = (n: MindMapNode, selectedId: string): LeafState =>
  n.id === selectedId ? "selected" : n.fit === "route" ? "route" : n.fit === "option" ? "default" : "muted";

export async function MindMapPage({ kind, searchParams }: { kind: MindMapKind; searchParams: Promise<Search> }) {
  const [sp, data] = await Promise.all([searchParams, loadAll()]);
  const { roleSlug, role, country } = pickRoleCountry(data, sp);
  const info = COUNTRY[country];
  const text = KIND[kind];
  const map = data.mindmaps[kind][country] ?? null;
  const roleName = role?.title.split(" (")[0] ?? roleSlug;

  const base = (o: Record<string, string>) => ({ country, ...(kind === "visa" ? { role: roleSlug } : {}), ...o });
  const q = (o: Record<string, string> = {}) => `/mind-maps/${kind}?${new URLSearchParams(base(o))}`;
  const other = kind === "visa" ? "language" : "visa";
  const issue = data.issues.find((i) => i.file === `mindmap/${kind}/${country}.json`);

  return (
    <FxProvider rates={fxRates(data.fx)}>
      <PageHeader
        eyebrow={text.eyebrow}
        title={text.title}
        sub={text.sub(info.name)}
        right={
          <>
            <Segmented>
              <SegLink href={kind === "visa" ? q() : `/mind-maps/visa?${new URLSearchParams({ country })}`} active={kind === "visa"}>
                Visa &amp; PR
              </SegLink>
              <SegLink href={kind === "language" ? q() : `/mind-maps/${other}?${new URLSearchParams({ country })}`} active={kind === "language"}>
                Language
              </SegLink>
            </Segmented>
            <ButtonLink href="/sources" icon={<Link2 size={16} />}>
              Sources
            </ButtonLink>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {data.countries.map((c) => (
            <ChipLink key={c} href={`/mind-maps/${kind}?${new URLSearchParams({ ...base({}), country: c })}`} active={c === country}>
              {COUNTRY[c].name}
            </ChipLink>
          ))}
          {kind === "visa" &&
            data.roles.map((r) => (
              <ChipLink key={r.slug} href={q({ role: r.slug })} active={r.slug === roleSlug}>
                <Briefcase size={14} /> {r.title.split(" (")[0]}
              </ChipLink>
            ))}
        </div>
        <div className="flex items-center gap-5">
          {[
            ["On your route", "bg-inverse"],
            ["Option", "bg-surface border-[1.5px] border-line-strong"],
            ["Not eligible / optional", "bg-subtle border-[1.5px] border-line"],
          ].map(([label, dot]) => (
            <span key={label} className="t-caption flex items-center gap-2 font-normal text-ink-2">
              <span className={cx("size-2.5 rounded-full", dot)} />
              {label}
            </span>
          ))}
        </div>
      </div>

      {!map ? (
        <Card>
          <CardHeader title={`No ${text.empty} for ${info.name} yet`} sub="Run this in Claude Code, then refresh. It reads official sources with Firecrawl and writes the map to data/." />
          {issue && <p className="t-body-s mb-3 rounded-[16px] bg-red-soft px-4 py-2.5 text-red">The existing file failed validation: {issue.message}</p>}
          <div className="max-w-xl">
            <CopyCommand command={`/migrately-${kind} ${country}`} />
          </div>
        </Card>
      ) : (
        <MapBody kind={kind} map={map} data={data} sp={sp} q={q} roleSlug={roleSlug} roleName={roleName} />
      )}
    </FxProvider>
  );
}

function MapBody({
  kind,
  map,
  data,
  sp,
  q,
  roleSlug,
  roleName,
}: {
  kind: MindMapKind;
  map: MindMap;
  data: Awaited<ReturnType<typeof loadAll>>;
  sp: Search;
  q: (o?: Record<string, string>) => string;
  roleSlug: string;
  roleName: string;
}) {
  const country = map.country;
  const info = COUNTRY[country];
  const all = map.branches.flatMap((b) => b.nodes.map((n) => ({ node: n, branch: b })));
  const picked = all.find((x) => x.node.id === one(sp.node)) ?? all.find((x) => x.node.fit === "route") ?? all[0];
  const sel = picked.node;
  const byId = new Map(all.map((x) => [x.node.id, x.node]));

  const branches: CanvasBranch[] = map.branches.map((b) => ({
    id: b.id,
    label: b.label,
    tone: b.tone,
    onRoute: b.nodes.some((n) => n.fit === "route"),
    leaves: b.nodes.map((n) => ({
      id: n.id,
      title: n.title,
      meta: n.meta,
      state: leafState(n, sel.id),
      onRoute: n.fit === "route",
      tag: n.tag,
      href: q({ node: n.id }),
    })),
  }));
  const routeCount = all.filter((x) => x.node.fit === "route").length;
  const checklistId = `${country}-${kind}-${sel.id}`;

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_388px]">
        <MindMapCanvas
          title={`${info.name} · ${KIND[kind].map}`}
          sub="Click any node to see requirements, timelines and sources."
          badge={`${all.length} ${kind === "visa" ? "options" : "nodes"} · ${routeCount} on your route`}
          root={{ country, name: info.name, meta: kind === "visa" ? `${roleName} · ${map.rootMeta}` : map.rootMeta }}
          branches={branches}
        />

        <Card className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <Badge tone={FIT[sel.fit].tone}>{FIT[sel.fit].label}</Badge>
            <span className="t-caption font-normal text-ink-3">{picked.branch.label}</span>
          </div>

          <div>
            <h2 className="t-h-l">{sel.title}</h2>
            <p className="t-body-s mt-1.5 text-ink-2"><FxText text={sel.description} /></p>
          </div>

          {sel.facts.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {sel.facts.map((f) => (
                <div key={f.label} className="flex flex-col gap-1 rounded-[16px] bg-subtle px-3.5 py-3" title={f.note}>
                  <span className="t-caption font-normal text-ink-3">{f.label}</span>
                  <span className={cx("t-body-s font-medium", f.value === null && "text-ink-3")}>{f.value === null ? "Not found" : <FxText text={f.value} />}</span>
                </div>
              ))}
            </div>
          )}

          {kind === "visa" && sel.salaryFloor && <SalaryFit node={sel} country={country} data={data} roleSlug={roleSlug} roleName={roleName} />}
          {kind === "language" && sel.progress && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="t-caption font-normal text-ink-2">{sel.progress.label}</span>
                <span className="t-body-s font-medium">
                  {sel.progress.from} → {sel.progress.to}
                </span>
              </div>
              <Meter value={sel.progress.percent} />
              <span className="t-caption font-normal text-ink-3">{sel.progress.basis}</span>
            </div>
          )}

          {sel.requirements.length > 0 && (
            <div>
              <p className="t-body-s font-medium">Requirements</p>
              {sel.requirements.map((r) => (
                <ActionCheckbox key={r.id} id={r.id} checked={data.state.actions[r.id] ?? r.met ?? false} label={r.label} tag={r.tag} />
              ))}
            </div>
          )}

          {sel.leadsTo.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="t-caption font-normal text-ink-3">Leads to</span>
              {sel.leadsTo.map((id) => {
                const n = byId.get(id);
                return n ? (
                  <Link key={id} href={q({ node: id })} scroll={false}>
                    <Badge tone={n.tag.tone}>{n.title}</Badge>
                  </Link>
                ) : null;
              })}
            </div>
          )}

          <div className="mt-auto flex flex-col items-center gap-2 pt-1">
            <ChecklistButton key={checklistId} id={checklistId} added={!!data.state.checklist[checklistId]} />
            <div className="flex max-w-full flex-col items-center">
              <SourceLine source={sel.sources[0]} label={`${sel.sources[0].publisher} · ${sel.sources[0].title}`} />
              {sel.sources.length > 1 && <span className="t-caption font-normal text-ink-3">+{sel.sources.length - 1} more on the Sources page</span>}
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title={map.route.title} sub={<FxText text={map.route.summary} />} />
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:gap-4">
          {map.route.steps.map((s, i) => {
            const body = (
              <span className="flex items-center gap-2.5">
                <span
                  className={cx(
                    "t-body-s flex size-9 shrink-0 items-center justify-center rounded-full font-medium",
                    s.status === "done" && "bg-green text-white",
                    s.status === "current" && "bg-inverse text-lime",
                    s.status === "next" && "bg-subtle text-ink-2",
                  )}
                >
                  {s.status === "done" ? <Check size={16} strokeWidth={2.5} /> : i + 1}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className={cx("t-body-s font-medium", s.status === "next" ? "text-ink-2" : "text-ink")}>{s.title}</span>
                  <span className={cx("t-caption font-normal", s.status === "next" ? "text-ink-3" : "text-ink-2")}><FxText text={s.meta} /></span>
                </span>
              </span>
            );
            return (
              <div key={`${s.title}-${i}`} className="contents">
                {s.nodeId ? (
                  <Link href={q({ node: s.nodeId })} scroll={false} className="shrink-0 rounded-[16px] hover:opacity-80">
                    {body}
                  </Link>
                ) : (
                  <span className="shrink-0">{body}</span>
                )}
                {i < map.route.steps.length - 1 && <span className={cx("ml-[17px] h-4 w-0.5 rounded-full xl:ml-0 xl:h-0.5 xl:w-auto xl:min-w-6 xl:flex-1", s.status === "done" ? "bg-green" : "bg-line-strong")} />}
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}

/** Compares a pass's minimum salary with the role's mid-level median from data/salary (computed here, not by the agent). */
function SalaryFit({ node, country, data, roleSlug, roleName }: { node: MindMapNode; country: CountryCode; data: Awaited<ReturnType<typeof loadAll>>; roleSlug: string; roleName: string }) {
  const floor = node.salaryFloor!;
  const floorMonthly = floor.period === "year" ? floor.amount / 12 : floor.amount;
  const salary = data.salaries[country]?.[roleSlug] ?? null;
  const band = salary && salary.currency === floor.currency ? summarizeLevel(salary, "mid") : null;
  const median = band?.median ?? null;

  if (median === null) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="t-caption font-normal text-ink-2">Minimum qualifying salary</span>
          <span className="t-body-s font-medium"><MoneyIdr amount={floorMonthly} currency={floor.currency}>{money(floorMonthly, floor.currency)}/mo</MoneyIdr></span>
        </div>
        <span className="t-caption font-normal text-ink-3">No salary data for {roleName} yet, so there is nothing to compare. Run /migrately-salary.</span>
      </div>
    );
  }
  const ratio = median / floorMonthly;
  const diff = Math.round(Math.abs(ratio - 1) * 100);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="t-caption font-normal text-ink-2" title={`Mid-level ${roleName} median from data/salary`}>Mid-level median vs. minimum</span>
        <span className="t-body-s font-medium whitespace-nowrap tabular">
          {money(median, floor.currency)} / {money(floorMonthly, floor.currency)}
        </span>
      </div>
      {floor.currency !== "IDR" && (
        <span className="t-caption -mt-1 self-end font-normal text-ink-3 tabular">
          <Idr value={median} currency={floor.currency} /> / <Idr value={floorMonthly} currency={floor.currency} />
        </span>
      )}
      <Meter value={Math.min(100, (ratio / 1.25) * 100)} tone={ratio >= 1 ? "lime" : "red"} />
      <span className={cx("t-caption font-normal", ratio >= 1 ? "text-green" : "text-red")}>
        {ratio >= 1 ? `Above the minimum by ${diff}%` : `Below the minimum by ${diff}%`}
      </span>
    </div>
  );
}
