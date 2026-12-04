"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, ChevronDown, Search, X } from "lucide-react";
import type { CountryCode, Opportunity } from "@/schemas";
import { money, withIdr } from "@/lib/format";
import { useUserState } from "./client";
import { MoneyIdr, useIdrRates } from "./fx";
import { Badge, CountryAvatar, cx, type Tone } from "./ui";

type Personal = "saved" | "preparing" | "applied" | "result";
const TYPE: Record<Opportunity["type"], { label: string; tone: Tone }> = {
  scholarship: { label: "Scholarship", tone: "blue" },
  fellowship: { label: "Fellowship", tone: "violet" },
  "talent-program": { label: "Talent program", tone: "green" },
  language: { label: "Language", tone: "amber" },
};
const PERSONAL: Record<Personal, { label: string; tone: Tone }> = {
  saved: { label: "Saved", tone: "violet" },
  preparing: { label: "Preparing", tone: "amber" },
  applied: { label: "Applied", tone: "green" },
  result: { label: "Result", tone: "blue" },
};
const COUNTRY_NAME: Record<CountryCode, string> = { id: "Indonesia", sg: "Singapore", tw: "Taiwan", hk: "Hong Kong", au: "Australia" };
const LEVELS = [
  ["any", "Any level"],
  ["master", "Master"],
  ["phd", "PhD"],
  ["master-phd", "Master · PhD"],
  ["bachelor", "Bachelor"],
  ["professional", "Professional"],
  ["language", "Language"],
] as const;

export function OpportunityBoard({ items, state, nowIso }: { items: Opportunity[]; state: Record<string, Personal>; nowIso: string }) {
  const now = new Date(nowIso);
  const rates = useIdrRates();
  const [country, setCountry] = useState<"all" | CountryCode>("all");
  const [type, setType] = useState<"all" | Opportunity["type"]>("all");
  const [level, setLevel] = useState<(typeof LEVELS)[number][0]>("any");
  const [status, setStatus] = useState<"active" | "all" | "expired">("active");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"deadline" | "title">("deadline");
  const { save, pending } = useUserState();

  const countries = useMemo(() => [...new Set(items.map((i) => i.country))], [items]);
  const days = (o: Opportunity) => (o.deadline && o.deadline !== "rolling" ? Math.ceil((new Date(o.deadline).getTime() - now.getTime()) / 864e5) : null);

  const shown = items
    .filter((o) => country === "all" || o.country === country)
    .filter((o) => type === "all" || o.type === type)
    .filter((o) =>
      level === "any" ? true : level === "master-phd" ? o.level.includes("master") || o.level.includes("phd") : o.level.includes(level),
    )
    .filter((o) => (status === "all" ? true : status === "expired" ? o.status === "expired" : o.status !== "expired"))
    .filter((o) => !q || `${o.title} ${o.provider}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) =>
      sort === "title" ? a.title.localeCompare(b.title) : (days(a) ?? (a.deadline === "rolling" ? 9e3 : 9e4)) - (days(b) ?? (b.deadline === "rolling" ? 9e3 : 9e4)),
    );

  const activeFilters = [
    country !== "all" && COUNTRY_NAME[country],
    type !== "all" && TYPE[type].label,
    level !== "any" && LEVELS.find((l) => l[0] === level)?.[1],
    status === "active" ? "Open & upcoming" : status === "expired" ? "Expired" : null,
  ].filter(Boolean);
  const reset = () => {
    setCountry("all");
    setType("all");
    setLevel("any");
    setStatus("active");
    setQ("");
  };

  return (
    <section className={cx("min-w-0 rounded-[24px] bg-surface p-5 shadow-card sm:rounded-[28px] sm:p-7", pending && "opacity-90")}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="t-h-l">All programs</h2>
            <Badge tone="green">Official sources only</Badge>
          </div>
          <p className="t-body-s mt-1 text-ink-2">
            {shown.length} of {items.length} shown{activeFilters.length ? ` · ${activeFilters.join(" · ")}` : ""}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="flex min-w-0 flex-1 items-center sm:w-64 sm:flex-none gap-2 rounded-full border border-line px-3.5 py-2">
            <Search size={16} className="text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search programs or providers" className="t-body-s w-full outline-none placeholder:text-ink-3" />
          </label>
          <Dropdown label="Sort" value={sort} onChange={(v) => setSort(v as typeof sort)} options={[["deadline", "Deadline ↑"], ["title", "Name A–Z"]]} />
        </div>
      </div>

      <div className="mb-5 rounded-[22px] bg-subtle px-4 py-1.5">
        <FilterRow label="Country" border>
          <Chip active={country === "all"} onClick={() => setCountry("all")}>All countries</Chip>
          {countries.map((c) => (
            <Chip key={c} active={country === c} onClick={() => setCountry(c)}>
              {COUNTRY_NAME[c]}
            </Chip>
          ))}
        </FilterRow>
        <FilterRow label="Type" border>
          <Chip active={type === "all"} onClick={() => setType("all")}>All types</Chip>
          {(Object.keys(TYPE) as Opportunity["type"][]).map((t) => (
            <Chip key={t} active={type === t} onClick={() => setType(t)}>
              {TYPE[t].label}
            </Chip>
          ))}
        </FilterRow>
        <FilterRow label="Refine">
          <Dropdown label="Level" value={level} onChange={(v) => setLevel(v as typeof level)} options={LEVELS.map((l) => [l[0], l[1]])} />
          <Dropdown label="Status" value={status} onChange={(v) => setStatus(v as typeof status)} options={[["active", "Open & upcoming"], ["all", "All"], ["expired", "Expired"]]} />
          <button onClick={reset} className="t-body-s ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-medium hover:bg-white">
            <X size={14} /> Reset filters
          </button>
        </FilterRow>
      </div>

      <div className="t-caption hidden grid-cols-[2fr_120px_1.2fr_120px_130px] gap-3 px-4 pb-2 font-normal text-ink-3 md:grid">
        <span className="pl-12">Program</span>
        <span>Type</span>
        <span>Funding</span>
        <span>Deadline</span>
        <span>My status</span>
      </div>
      <div className="grid gap-2">
        {shown.map((o) => {
          const d = days(o);
          const mine = state[o.id];
          return (
            <div key={o.id} className="grid grid-cols-2 items-center gap-3 rounded-[16px] bg-subtle px-4 py-3 md:grid-cols-[2fr_120px_1.2fr_120px_130px]">
              <div className="col-span-full flex min-w-0 items-center gap-3 md:col-span-1">
                <CountryAvatar country={o.country} />
                <div className="min-w-0">
                  <a href={o.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium hover:underline">
                    {o.title} <ArrowUpRight size={13} className="text-ink-3" />
                  </a>
                  <p className="t-caption truncate font-normal text-ink-2" title={withIdr(o.eligibility.join("\n"), rates)}>
                    {o.provider} · {o.level.map((l) => (l === "phd" ? "PhD" : l[0].toUpperCase() + l.slice(1))).join(", ")}
                    {o.indonesiansEligible === true && " · open to Indonesians"}
                  </p>
                </div>
              </div>
              <span>
                <Badge tone={TYPE[o.type].tone}>{TYPE[o.type].label}</Badge>
              </span>
              <span className="t-body-s" title={withIdr(o.funding.coverage.join(", "), rates)}>
                {o.funding.amount !== null && o.funding.currency
                  ? <MoneyIdr amount={o.funding.amount} currency={o.funding.currency}>{`${money(o.funding.amount, o.funding.currency)}${o.funding.period && o.funding.period !== "total" ? ` / ${o.funding.period === "month" ? "mo" : "yr"}` : ""}`}</MoneyIdr>
                  : withIdr(o.funding.coverage.slice(0, 2).join(", "), rates) || "—"}
              </span>
              <span className="t-body-s">
                <span className="block">{o.deadline === "rolling" ? "Rolling" : o.deadline ? new Date(o.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "TBA"}</span>
                <span className={cx("t-caption block font-normal", d !== null && d >= 0 && d <= 30 ? "text-red" : "text-ink-2")}>
                  {o.status === "expired" ? "expired" : d !== null ? (d >= 0 ? `in ${d} days` : `${-d} days ago`) : o.deadlineNote ?? (o.deadline === "rolling" ? "apply anytime" : o.status)}
                </span>
              </span>
              <span className="relative">
                <select
                  value={mine ?? ""}
                  onChange={(e) => save({ opportunities: { [o.id]: (e.target.value || null) as Personal | null } })}
                  className={cx(
                    "t-caption w-full cursor-pointer appearance-none rounded-full py-1.5 pr-7 pl-3 outline-none",
                    mine ? { saved: "bg-violet-soft text-violet", preparing: "bg-amber-soft text-amber", applied: "bg-green-soft text-green", result: "bg-blue-soft text-blue" }[mine] : "bg-white text-ink-2",
                  )}
                >
                  <option value="">{o.status === "upcoming" ? "Upcoming" : o.status === "open" ? "Not tracked" : o.status}</option>
                  {(Object.keys(PERSONAL) as Personal[]).map((p) => (
                    <option key={p} value={p}>
                      {PERSONAL[p].label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2" />
              </span>
            </div>
          );
        })}
        {!shown.length && <p className="t-body-s px-4 py-6 text-center text-ink-2">No program matches these filters.</p>}
      </div>
    </section>
  );
}

function FilterRow({ label, border, children }: { label: string; border?: boolean; children: React.ReactNode }) {
  return (
    <div className={cx("flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:gap-4", border && "border-b border-line")}>
      <span className="t-body-s shrink-0 font-medium text-ink-2 sm:w-[72px]">{label}</span>
      <div className="flex flex-1 flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cx("t-body-s rounded-full px-3.5 py-2 font-medium transition-colors", active ? "bg-inverse text-white" : "bg-white hover:bg-line")}>
      {children}
    </button>
  );
}

function Dropdown({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: ReadonlyArray<readonly [string, string]> }) {
  return (
    <label className="t-body-s relative inline-flex items-center rounded-full border border-line bg-white py-2 pr-9 pl-3.5">
      <span className="text-ink-3">{label}:&nbsp;</span>
      <span className="font-medium">{options.find((o) => o[0] === value)?.[1]}</span>
      <ChevronDown size={14} className="pointer-events-none absolute right-3" />
      <select value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={label}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
