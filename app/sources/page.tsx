import { Suspense } from "react";
import { loadAll } from "@/lib/data";
import type { Source } from "@/schemas";
import { Badge, Card, CardHeader, Loading, PageHeader } from "@/components/ui";
import { SourcesTable } from "@/components/sources-table";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Sources />
    </Suspense>
  );
}

function collect(v: unknown, file: string, out: Map<string, { s: Source; files: Set<string> }>) {
  if (Array.isArray(v)) v.forEach((x) => collect(x, file, out));
  else if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.url === "string" && typeof o.official === "boolean" && "publisher" in o) {
      const e = out.get(o.url) ?? { s: o as unknown as Source, files: new Set<string>() };
      e.files.add(file);
      out.set(o.url, e);
    }
    Object.values(o).forEach((x) => collect(x, file, out));
  }
}

async function Sources() {
  const data = await loadAll();
  const groups: Array<[string, unknown]> = [
    ["Forecast", data.forecasts],
    ["Salary", data.salaries],
    ["Cost of living", data.costOfLiving],
    ["Tax rules", data.taxRules],
    ["FX", data.fx],
    ["Skill gap", data.gaps],
    ["Opportunities", data.opportunities],
    ["Mind maps", data.mindmaps],
  ];
  const all = new Map<string, { s: Source; files: Set<string> }>();
  return (
    <>
      <PageHeader eyebrow="Transparency" title="Sources" sub="Every source behind the numbers, with retrieval dates. Whitelisted = publisher listed in sources/*.json." />
      <div className="grid gap-6">
        {groups.map(([name, v]) => {
          const m = new Map<string, { s: Source; files: Set<string> }>();
          collect(v, name, m);
          m.forEach((e, k) => all.set(k, e));
          const list = [...m.values()].map((e) => e.s);
          if (!list.length) return null;
          return (
            <Card key={name}>
              <CardHeader title={name} right={<Badge>{list.filter((s) => s.official).length} whitelisted · {list.filter((s) => !s.official).length} other</Badge>} />
              <SourcesTable sources={list} />
            </Card>
          );
        })}
        {all.size === 0 && <p className="text-ink-2">No data yet.</p>}
      </div>
    </>
  );
}
