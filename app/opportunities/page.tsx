import { Suspense } from "react";
import { fxRates } from "@/lib/format";
import { FxProvider } from "@/components/fx";
import { Bookmark, CalendarDays, Clock, FileJson, Layers } from "lucide-react";
import { loadAll } from "@/lib/data";
import { Badge, Card, CardHeader, Loading, PageHeader } from "@/components/ui";
import { CopyCommand } from "@/components/client";
import { OpportunityBoard } from "@/components/opportunity-board";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Opportunities />
    </Suspense>
  );
}

async function Opportunities() {
  const data = await loadAll();
  const now = data.now;
  const items = data.opportunities;
  const days = (d: string | null) => (d && d !== "rolling" ? Math.ceil((new Date(d).getTime() - now.getTime()) / 864e5) : null);
  const active = items.filter((o) => o.status !== "expired");
  const open = items.filter((o) => o.status === "open");
  const closing = active
    .map((o) => ({ o, d: days(o.deadline) }))
    .filter((x) => x.d !== null && x.d >= 0 && x.d <= 60)
    .sort((a, b) => a.d! - b.d!);
  const pipeline = { saved: 0, preparing: 0, applied: 0, result: 0 };
  for (const v of Object.values(data.state.opportunities)) pipeline[v]++;

  return (
    <FxProvider rates={fxRates(data.fx)}>
      <PageHeader
        eyebrow="Module 4 · Opportunities"
        title="Opportunities"
        sub="Scholarships, fellowships and talent programs, collected into a local list in data/opportunities.json."
        right={
          <Badge tone="outline" className="bg-white font-mono">
            <FileJson size={12} /> data/opportunities.json
          </Badge>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        <Stat icon={<Layers size={18} />} n={items.length} unit="tracked" label="Programs in your local list" />
        <Stat icon={<CalendarDays size={18} />} n={open.length} unit="open" label="Accepting applications now" />
        <Stat icon={<Clock size={18} />} n={closing.filter((c) => c.d! <= 30).length} unit="closing" label="Deadline within 30 days" badge={closing.some((c) => c.d! <= 30) ? <Badge tone="red">Act now</Badge> : undefined} />
        <Stat icon={<Bookmark size={18} />} n={pipeline.saved + pipeline.preparing + pipeline.applied} unit="in pipeline" label="Saved, preparing or applied" />
      </div>

      {items.length === 0 ? (
        <Card>
          <CardHeader title="No programs yet" sub="Run this in Claude Code, then refresh." />
          <div className="max-w-xl">
            <CopyCommand command="/migrately-opportunities all all" />
          </div>
        </Card>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
          <OpportunityBoard items={items} state={data.state.opportunities} nowIso={now.toISOString()} />
          <div className="grid gap-6">
            <Card>
              <CardHeader title="Closing soon" right={<Badge tone="red">{closing.length} within 60d</Badge>} />
              {closing.length ? (
                <ul className="divide-y divide-line">
                  {closing.slice(0, 5).map(({ o, d }) => {
                    const dt = new Date(o.deadline!);
                    return (
                      <li key={o.id} className="flex items-center gap-3 py-3 first:pt-0">
                        <span className={`flex size-14 shrink-0 flex-col items-center justify-center rounded-[14px] ${d! <= 30 ? "bg-red-soft text-red" : "bg-subtle"}`}>
                          <span className="text-[18px] leading-5 font-medium">{dt.getDate()}</span>
                          <span className="t-caption font-normal uppercase">{dt.toLocaleString("en", { month: "short" })}</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <a href={o.url} target="_blank" rel="noreferrer" className="block truncate font-medium hover:underline">
                            {o.title}
                          </a>
                          <p className="t-caption font-normal text-ink-2">{d} days left · {o.country.toUpperCase()}</p>
                        </div>
                        <Badge tone={d! <= 30 ? "red" : "amber"}>{d! <= 30 ? "Urgent" : "Soon"}</Badge>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="t-body-s text-ink-2">Nothing closes in the next 60 days.</p>
              )}
            </Card>
            <Card>
              <CardHeader title="Your pipeline" right={<Badge>{pipeline.saved + pipeline.preparing + pipeline.applied + pipeline.result} tracked</Badge>} />
              <div className="grid grid-cols-2 gap-3">
                {(["saved", "preparing", "applied", "result"] as const).map((k) => (
                  <div key={k} className={`rounded-[16px] p-4 ${k === "preparing" && pipeline.preparing ? "bg-lime" : "bg-subtle"}`}>
                    <p className="t-num-l tabular">{pipeline[k]}</p>
                    <p className="t-body-s capitalize text-ink-2">{k}</p>
                  </div>
                ))}
              </div>
              <p className="t-caption mt-3 font-normal text-ink-3">Set a status from the “My status” column. Saved to data/state/user.json.</p>
            </Card>
            <section className="hero-sky min-w-0 rounded-[24px] p-5 shadow-card sm:rounded-[28px] sm:p-6">
              <h2 className="t-h-m mb-3">Find more programs</h2>
              <CopyCommand command="/migrately-opportunities all scholarship" />
              <p className="t-caption mt-3 font-normal text-ink-2">New entries are merged by URL. Expired ones are kept and marked as expired.</p>
            </section>
          </div>
        </div>
      )}
    </FxProvider>
  );
}

function Stat({ icon, n, unit, label, badge }: { icon: React.ReactNode; n: number; unit: string; label: string; badge?: React.ReactNode }) {
  return (
    <Card className="p-6">
      <div className="mb-5 flex items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-full bg-subtle">{icon}</span>
        {badge}
      </div>
      <p className="flex items-baseline gap-1.5">
        <span className="t-num-xl tabular">{n}</span>
        <span className="text-ink-2">{unit}</span>
      </p>
      <p className="t-body-s mt-1 text-ink-2">{label}</p>
    </Card>
  );
}
