import { ShieldCheck } from "lucide-react";
import type { Source } from "@/schemas";
import { shortDate } from "@/lib/format";
import { Badge, ExternalIcon } from "./ui";

export function uniqueSources(list: Source[]) {
  const m = new Map<string, Source>();
  for (const s of list) if (!m.has(s.url)) m.set(s.url, s);
  return [...m.values()];
}

export function SourcesTable({ sources }: { sources: Source[] }) {
  return (
    <div>
      <div className="t-caption hidden grid-cols-[1fr_1.6fr_100px_110px_40px] gap-3 px-4 pb-2 font-normal text-ink-3 md:grid">
        <span>Publisher</span>
        <span>Report</span>
        <span>Type</span>
        <span>Published</span>
        <span />
      </div>
      <div className="grid gap-1.5">
        {sources.map((s) => (
          <div key={s.url} className="t-body-s grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-[14px] bg-subtle px-4 py-2 md:grid-cols-[1fr_1.6fr_100px_110px_40px]">
            <span className="font-medium">{s.publisher}</span>
            <span className="truncate text-ink-2" title={s.title}>
              {s.title}
            </span>
            <span>
              {s.official ? (
                <Badge tone="green">
                  <ShieldCheck size={11} /> Whitelisted
                </Badge>
              ) : (
                <Badge tone="amber">Other</Badge>
              )}
            </span>
            <span className="text-ink-2">{s.publishedAt ? shortDate(s.publishedAt) : "undated"}</span>
            <ExternalIcon href={s.url} />
          </div>
        ))}
      </div>
    </div>
  );
}
