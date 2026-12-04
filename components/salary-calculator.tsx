"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Info, Link2, RotateCcw } from "lucide-react";
import type { CostOfLiving, CountryCode, Fx, Level, Salary, TaxRules } from "@/schemas";
import { computeNetPay, type TaxResidency } from "@/lib/tax";
import { livingCost, positionVsMedian, summarizeLevel, type Lifestyle } from "@/lib/salary";
import { fxRates, idr, money, pct, toIdr, withIdr } from "@/lib/format";
import { Badge, Card, CardHeader, CountryAvatar, Meter, cx } from "./ui";

export interface CountryBundle {
  country: CountryCode;
  name: string;
  city: string;
  pass: string;
  currency: string;
  outlook: { label: string; tone: string } | null;
  salary: Salary | null;
  col: CostOfLiving | null;
  rules: TaxRules | null;
}

const LEVELS: Level[] = ["junior", "mid", "senior"];
const LIFESTYLES: Lifestyle[] = ["frugal", "moderate", "comfortable"];
const CAT_COLOR: Record<string, string> = {
  rent: "bg-violet",
  food: "bg-amber",
  transport: "bg-blue",
  utilities: "bg-green",
  health: "bg-red",
  other: "bg-line-strong",
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export interface SalaryFilters {
  country: CountryCode;
  level: Level;
  lifestyle: Lifestyle;
  residency: TaxResidency;
}

export function SalaryCalculator({
  bundles,
  roles,
  roleSlug,
  initial,
  fx,
}: {
  bundles: CountryBundle[];
  roles: { slug: string; title: string }[];
  roleSlug: string;
  initial: SalaryFilters;
  fx: Fx | null;
}) {
  const router = useRouter();
  const [rolePending, startRole] = useTransition();
  // The component is not keyed by role, so these survive a role switch.
  const [country, setCountryState] = useState<CountryCode>(initial.country);
  const [level, setLevelState] = useState<Level>(initial.level);
  const [lifestyle, setLifestyleState] = useState<Lifestyle>(initial.lifestyle);
  const [residency, setResidencyState] = useState<TaxResidency>(initial.residency);
  /** offers per role + country, so a designer offer never leaks into the engineer view */
  const [offers, setOffers] = useState<Record<string, number | undefined>>({});
  const offerKey = `${roleSlug}:${country}`;
  const roleTitle = roles.find((r) => r.slug === roleSlug)?.title.split(" (")[0] ?? roleSlug;

  const urlFor = (patch: Partial<SalaryFilters & { role: string }>) => {
    const next = { role: roleSlug, country, level, lifestyle, tax: residency, ...patch, ...(patch.residency ? { tax: patch.residency } : {}) };
    return `/salary?${new URLSearchParams({ role: next.role, country: next.country, level: next.level, lifestyle: next.lifestyle, tax: next.tax })}`;
  };
  // Filters that only change client maths: update the URL without a server round trip.
  const keepInUrl = (patch: Partial<SalaryFilters>) => window.history.replaceState(null, "", urlFor(patch));
  const setCountry = (v: CountryCode) => (setCountryState(v), keepInUrl({ country: v }));
  const setLevel = (v: Level) => (setLevelState(v), keepInUrl({ level: v }));
  const setLifestyle = (v: Lifestyle) => (setLifestyleState(v), keepInUrl({ lifestyle: v }));
  const setResidency = (v: TaxResidency) => (setResidencyState(v), keepInUrl({ residency: v }));
  const setRole = (slug: string) => startRole(() => router.replace(urlFor({ role: slug }), { scroll: false }));
  const resetFilters = () => {
    setCountryState(initial.country);
    setLevelState("mid");
    setLifestyleState("moderate");
    setResidencyState("resident");
    setOffers({});
    keepInUrl({ country: initial.country, level: "mid", lifestyle: "moderate", residency: "resident" });
  };

  const b = bundles.find((x) => x.country === country)!;
  const rates = useMemo(() => fxRates(fx), [fx]);
  /** "≈ Rp …" for an amount in a foreign currency, from data/fx.json */
  const rp = (v: number | null | undefined, cur: string = b.currency) => {
    if (v === null || v === undefined || cur === "IDR") return null;
    const x = toIdr(v, cur, fx);
    return x === null ? null : `≈ ${idr(x)}`;
  };
  const band = b.salary ? summarizeLevel(b.salary, level) : null;
  const offer = offers[offerKey] ?? band?.median ?? null;
  const net = offer !== null && b.rules ? computeNetPay(b.rules, offer, { residency }) : null;
  const living = b.col ? livingCost(b.col, lifestyle) : null;
  const leftover = net && living ? net.netMonthly - living.total : null;
  const position = offer !== null && band?.median ? positionVsMedian(offer, band.median) : null;

  const compare = useMemo(
    () =>
      bundles.map((x) => {
        const bd = x.salary ? summarizeLevel(x.salary, level) : null;
        const g = bd?.median ?? null;
        const n = g !== null && x.rules ? computeNetPay(x.rules, g, { residency: "resident" }) : null;
        const l = x.col ? livingCost(x.col, lifestyle) : null;
        const left = n && l ? n.netMonthly - l.total : null;
        return {
          ...x,
          gross: g,
          fromRange: bd?.medianFromRange ?? false,
          net: n?.netMonthly ?? null,
          share: n && l && l.total ? l.total / n.netMonthly : null,
          leftIdr: left !== null ? toIdr(left, x.currency, fx) : null,
        };
      }),
    [bundles, level, lifestyle, fx],
  );
  const maxLeft = Math.max(1, ...compare.map((c) => c.leftIdr ?? 0));

  return (
    <div className="grid gap-6">
      {/* filters */}
      <section className={cx("min-w-0 rounded-[24px] bg-surface p-4 shadow-card sm:rounded-[28px] sm:p-5", rolePending && "opacity-70")}>
        <div className="grid gap-x-6 gap-y-4 md:grid-cols-2 xl:flex xl:flex-wrap xl:items-end">
          <Filter label="Role">
            <Seg options={roles.map((r) => r.slug)} value={roleSlug} onChange={setRole} label={(v) => roles.find((r) => r.slug === v)?.title.split(" (")[0] ?? v} />
          </Filter>
          <Filter label="Country">
            <Seg options={bundles.map((x) => x.country)} value={country} onChange={(v) => setCountry(v as CountryCode)} label={(v) => bundles.find((x) => x.country === v)?.name ?? v.toUpperCase()} />
          </Filter>
          <Filter label="Level">
            <Seg options={LEVELS} value={level} onChange={(v) => setLevel(v as Level)} label={cap} />
          </Filter>
          <Filter label="Lifestyle">
            <Seg options={LIFESTYLES} value={lifestyle} onChange={(v) => setLifestyle(v as Lifestyle)} label={cap} />
          </Filter>
        </div>

        <div className="mt-4 flex flex-col gap-4 border-t border-line pt-4 lg:flex-row lg:flex-wrap lg:items-end lg:gap-x-6">
          <Filter label="Tax status">
            <Seg options={["resident", "non-resident"]} value={residency} onChange={(v) => setResidency(v as TaxResidency)} label={(v) => (v === "resident" ? "Resident" : "Non-resident")} />
          </Filter>
          <Filter label={`Your offer · ${b.currency} gross / month`}>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 rounded-full bg-subtle py-1 pr-3 pl-1">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100}
                  value={offers[offerKey] ?? (band?.median ? Math.round(band.median) : "")}
                  onChange={(e) => setOffers((o) => ({ ...o, [offerKey]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                  className="w-32 rounded-full bg-white px-3 py-2 text-right font-medium tabular outline-none focus:ring-2 focus:ring-lime"
                  aria-label="Monthly gross offer"
                />
                <span className="t-body-s text-ink-2">{b.currency} / mo</span>
              </label>
              <div className="inline-flex items-center gap-0.5 rounded-full bg-subtle p-1">
                {(["low", "median", "high"] as const).map((k) => {
                  const v = band?.[k] ?? null;
                  const active = v !== null && offer !== null && Math.round(offer) === Math.round(v);
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={v === null}
                      onClick={() => v !== null && setOffers((o) => ({ ...o, [offerKey]: k === "median" ? undefined : Math.round(v) }))}
                      aria-label={`${cap(k)} offer`}
                      title={v !== null ? `${money(v, b.currency)}${rp(v) ? ` (${rp(v)})` : ""}` : "No figure for this level"}
                      className={cx(
                        "t-body-s rounded-full px-3.5 py-1.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                        active ? "bg-inverse text-white" : "hover:bg-white",
                      )}
                    >
                      {cap(k)}
                    </button>
                  );
                })}
              </div>
            </div>
          </Filter>
          <button type="button" onClick={resetFilters} className="t-body-s inline-flex items-center gap-1.5 self-start rounded-full px-3 py-2 font-medium hover:bg-subtle lg:ml-auto lg:self-end">
            <RotateCcw size={14} /> Reset filters
          </button>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_456px]">
        <Card>
          <CardHeader
            title="Salary range"
            sub={`${roleTitle} · ${cap(level)} level · ${b.city} · ${b.currency} / month, gross`}
            right={
              position && (
                <Badge tone={position.position === "above" ? "lime" : position.position === "below" ? "red" : "blue"}>
                  {position.position === "above" ? "Above median" : position.position === "below" ? "Below median" : "At median"} ·{" "}
                  {position.diff > 0 ? "+" : ""}
                  {pct(position.diff)}
                </Badge>
              )
            }
          />
          {!band || band.n === 0 ? (
            <p className="t-body-s text-ink-2">No {level} salary datapoints for {b.name}. Run /migrately-salary.</p>
          ) : (
            <>
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="t-num-xl tabular">{money(offer, b.currency)}</span>
                <span className="text-ink-2">{offers[offerKey] !== undefined ? "your offer" : "median"}, gross / month</span>
                {rp(offer) && <span className="t-body-s text-ink-3">{rp(offer)}</span>}
              </p>
              <RangeBar low={band.low} median={band.median} high={band.high} you={offer} currency={b.currency} rp={rp} />
              <div className="mt-6 grid grid-cols-3 gap-3">
                {LEVELS.map((l) => {
                  const s = b.salary ? summarizeLevel(b.salary, l) : null;
                  return (
                    <button
                      key={l}
                      onClick={() => setLevel(l)}
                      className={cx("rounded-[16px] p-3.5 text-left", l === level ? "bg-lime" : "bg-subtle hover:bg-line")}
                    >
                      <span className="t-caption block font-normal text-ink-2">
                        {cap(l)} {s?.medianFromRange ? "midpoint" : "median"}
                        {s?.fromAllLevels && " · all levels"}
                      </span>
                      <span className="block font-medium tabular">{money(s?.median, b.currency)}</span>
                      {rp(s?.median) && <span className="t-caption block font-normal text-ink-2">{rp(s?.median)}</span>}
                    </button>
                  );
                })}
              </div>
              <p className="t-caption mt-4 inline-flex items-center gap-1.5 font-normal text-ink-3">
                <Link2 size={12} /> {band.publishers.join(" · ")} · n = {band.n} datapoints
                {band.medianFromRange && " · no published median, midpoint of the range shown"}
                {band.fromAllLevels && ` · no ${level}-level data, showing the all-experience official figure`}
              </p>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Take-home pay" right={b.rules && <Badge>{b.rules.sources[0]?.publisher.split(" (")[0]} · {b.rules.incomeYear}</Badge>} />
          {!net ? (
            <p className="t-body-s text-ink-2">{b.rules ? "Enter an offer to compute." : "No tax rules yet. Run /migrately-salary."}</p>
          ) : (
            <>
              <dl className="t-body-s grid gap-3">
                <Line k="Gross monthly" v={money(net.grossMonthly, b.currency)} idr={rp(net.grossMonthly)} />
                <Line k={`Income tax (${net.basis.toLowerCase()})`} v={`− ${money(net.taxMonthly, b.currency)}`} idr={rp(net.taxMonthly)} red />
                {net.contributions.map((c) => (
                  <Line key={c.label} k={c.label} v={`− ${money(c.monthly, b.currency)}`} idr={rp(c.monthly)} red />
                ))}
                {b.rules!.contributions
                  .filter((c) => !c.appliesToForeigners)
                  .map((c) => (
                    <Line key={c.name} k={c.name} v="Not applicable" muted badge="foreigner" />
                  ))}
              </dl>
              <div className="my-4 border-t border-line" />
              <div className="flex items-baseline justify-between">
                <span className="font-medium">Net monthly</span>
                <span className="t-num-l tabular">{money(net.netMonthly, b.currency)}</span>
              </div>
              <div className="mt-4 flex items-center justify-between rounded-[16px] bg-lime-soft px-4 py-3">
                <span className="t-body-s text-lime-ink">≈ in Rupiah</span>
                <span className="font-medium">{(() => { const v = toIdr(net.netMonthly, b.currency, fx); return v === null ? "no FX rate" : `${idr(v)} / mo`; })()}</span>
              </div>
              <div className="t-body-s mt-4 flex justify-between text-ink-2">
                <span>Effective tax rate</span>
                <span className="text-ink">{pct(net.effectiveTaxRate, 1)}</span>
              </div>
              <p className="t-caption mt-3 flex gap-2 font-normal text-ink-2">
                <Info size={14} className="shrink-0 text-amber" />
                {withIdr(b.rules!.nonResident.residencyTest, rates)}
              </p>
            </>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Where your net pay goes"
          sub={`${b.city} · ${lifestyle} lifestyle · single · ${b.currency} / month`}
          right={
            net && living && living.total > 0 ? (
              <>
                <span className="t-num-l tabular">{pct(living.total / net.netMonthly)}</span>
                <span className="t-body-s text-ink-2">living cost of net</span>
              </>
            ) : null
          }
        />
        {!living ? (
          <p className="t-body-s text-ink-2">No cost-of-living file for {b.city}. Run /migrately-salary.</p>
        ) : (
          <>
            {net && (
              <div className="mb-5 flex h-4 w-full overflow-hidden rounded-full bg-subtle">
                {[...living.byCategory].map(([cat, amt]) => (
                  <div key={cat} className={CAT_COLOR[cat]} style={{ width: `${(amt / Math.max(net.netMonthly, living.total)) * 100}%` }} />
                ))}
                {leftover !== null && leftover > 0 && <div className="bg-lime" style={{ width: `${(leftover / net.netMonthly) * 100}%` }} />}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
              {[...living.byCategory].map(([cat, amt]) => {
                const items = living.items.filter((i) => i.category === cat && i.amount !== null);
                return (
                  <div key={cat} className="rounded-[16px] bg-subtle p-3.5">
                    <p className="t-caption flex items-center gap-1.5 font-normal">
                      <span className={cx("size-2 rounded-full", CAT_COLOR[cat])} /> {cap(cat)}
                    </p>
                    <p className="mt-1.5 font-medium tabular">{money(amt, b.currency)}</p>
                    {rp(amt) && <p className="t-caption font-normal text-ink-3">{rp(amt)}</p>}
                    {net && <p className="t-caption font-normal text-ink-2">{pct(amt / net.netMonthly)} of net</p>}
                    <p className="t-caption mt-1 font-normal text-ink-3" title={items.map((i) => `${i.label} (${i.source.publisher})`).join("\n")}>
                      {items.map((i) => i.label).join(" · ")}
                    </p>
                  </div>
                );
              })}
              {leftover !== null && (
                <div className={cx("rounded-[16px] p-3.5", leftover >= 0 ? "bg-lime-soft" : "bg-red-soft")}>
                  <p className="t-caption flex items-center gap-1.5 font-normal">
                    <span className="size-2 rounded-full bg-lime" /> Left over
                  </p>
                  <p className="mt-1.5 font-medium tabular">{money(leftover, b.currency)}</p>
                  {rp(leftover) && <p className="t-caption font-normal text-ink-3">{rp(leftover)}</p>}
                  <p className="t-caption font-normal text-ink-2">{net && pct(leftover / net.netMonthly)} of net · computed</p>
                </div>
              )}
            </div>
            {living.missing > 0 && (
              <p className="t-caption mt-3 font-normal text-amber">{living.missing} item(s) have no {lifestyle} figure and are left out of the total.</p>
            )}
          </>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <CardHeader title={`Compare ${bundles.length} countries`} right={<Badge tone="outline">{cap(level)} · {lifestyle}</Badge>} />
          <div className="grid gap-2">
            {compare.map((c) => (
              <button
                key={c.country}
                onClick={() => setCountry(c.country)}
                className={cx(
                  "grid grid-cols-2 items-center gap-3 rounded-[16px] px-4 py-3 text-left sm:grid-cols-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_0.7fr_1fr]",
                  c.country === country ? "bg-lime" : "bg-subtle hover:bg-line",
                )}
              >
                <span className="col-span-full flex items-center gap-3 md:col-span-1">
                  <CountryAvatar country={c.country} />
                  <span>
                    <span className="block font-medium">{c.city}</span>
                    <span className="t-caption block font-normal text-ink-2">{c.pass}</span>
                  </span>
                </span>
                <span>{c.outlook ? <Badge tone={c.country === country ? "outline" : (c.outlook.tone as never)}>{c.outlook.label}</Badge> : <span className="t-caption text-ink-3">—</span>}</span>
                <Cell main={money(c.gross, c.currency)} sub={[rp(c.gross, c.currency), c.fromRange ? "range midpoint" : "median gross"].filter(Boolean).join(" · ")} />
                <Cell main={money(c.net, c.currency)} sub={[rp(c.net, c.currency), "net after tax"].filter(Boolean).join(" · ")} />
                <Cell main={pct(c.share)} sub="living cost" />
                <span className="flex items-center">
                  <span className="t-body-s inline-flex rounded-full bg-white px-4 py-2 font-medium">{c.leftIdr !== null ? idr(c.leftIdr) : "—"}</span>
                  <span className="t-caption ml-2 font-normal text-ink-2 md:hidden">left over</span>
                </span>
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Savings potential" right={<Badge>IDR / month</Badge>} />
          <div className="grid gap-5">
            {[...compare]
              .sort((a, b2) => (b2.leftIdr ?? -Infinity) - (a.leftIdr ?? -Infinity))
              .map((c, i) => (
                <div key={c.country}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2.5 font-medium">
                      <CountryAvatar country={c.country} size={30} /> {c.city}
                    </span>
                    <span className="font-medium tabular">{c.leftIdr !== null ? idr(c.leftIdr) : "—"}</span>
                  </div>
                  <Meter value={((c.leftIdr ?? 0) / maxLeft) * 100} tone={i === 0 ? "lime" : "ink"} />
                </div>
              ))}
          </div>
          <p className="t-caption mt-5 font-normal text-ink-3">
            {fx ? `FX: ${[...new Set([...fx.quotes, ...fx.crosses].map((q) => q.source.publisher))].join(" + ")} (mid rate; TWD via USD), ${fx.retrievedAt}.` : "No FX file yet."} Resident tax, {lifestyle} single lifestyle.
          </p>
        </Card>
      </div>
    </div>
  );
}

function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="t-caption font-normal text-ink-3">{label}</span>
      {children}
    </div>
  );
}

function Seg({ options, value, onChange, label }: { options: readonly string[]; value: string; onChange: (v: string) => void; label: (v: string) => string }) {
  return (
    <div className="flex w-full max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-subtle p-1 [scrollbar-width:none] sm:inline-flex sm:w-auto">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          type="button"
          aria-pressed={o === value}
          className={cx("t-body-s flex-1 shrink-0 whitespace-nowrap rounded-full px-4 py-2 font-medium transition-colors sm:flex-none", o === value ? "bg-inverse text-white" : "hover:bg-white")}
        >
          {label(o)}
        </button>
      ))}
    </div>
  );
}

function Line({ k, v, idr, red, muted, badge }: { k: string; v: string; idr?: string | null; red?: boolean; muted?: boolean; badge?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2 text-ink-2">
        {k}
        {badge && <Badge tone="blue">{badge}</Badge>}
      </dt>
      <dd className={cx("tabular", red && "text-red", muted && "text-ink-3", !red && !muted && "font-medium")}>
        {v}
        {idr && <span className="ml-2 font-normal text-ink-3">({idr})</span>}
      </dd>
    </div>
  );
}

function Cell({ main, sub }: { main: string; sub: string }) {
  return (
    <span>
      <span className="block font-medium tabular">{main}</span>
      <span className="t-caption block font-normal text-ink-2">{sub}</span>
    </span>
  );
}

function RangeBar({ low, median, high, you, currency, rp }: { low: number | null; median: number | null; high: number | null; you: number | null; currency: string; rp: (v: number) => string | null }) {
  const vals = [low, median, high, you].filter((x): x is number => x !== null);
  if (vals.length < 2) return null;
  const min = Math.min(...vals) * 0.85;
  const max = Math.max(...vals) * 1.1;
  const at = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  return (
    <div className="relative mx-6 mt-12 mb-10 h-2 sm:mx-0 sm:mb-14 rounded-full bg-subtle">
      {low !== null && high !== null && <div className="absolute h-2 rounded-full bg-blue-soft" style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }} />}
      {median !== null && <div className="absolute -top-2 h-6 w-0.5 bg-inverse" style={{ left: at(median) }} />}
      {you !== null && (
        <div className="absolute -top-1.5 -translate-x-1/2" style={{ left: at(you) }}>
          <span className="t-caption absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-inverse px-2 py-0.5 text-white">
            You · {Math.round(you).toLocaleString("en-US")}
          </span>
          <span className="block size-5 rounded-full border-[3px] border-inverse bg-lime" />
        </div>
      )}
      <div className="t-caption absolute top-5 w-full font-normal text-ink-2">
        {low !== null && <span className="absolute flex -translate-x-1/2 flex-col items-center whitespace-nowrap" style={{ left: at(low) }}><span><span className="hidden sm:inline">Low · </span>{money(low, currency)}</span><span className="hidden text-ink-3 sm:inline">{rp(low)}</span></span>}
        {median !== null && <span className="absolute flex -translate-x-1/2 flex-col items-center whitespace-nowrap" style={{ left: at(median) }}><span><span className="hidden sm:inline">Median · </span>{money(median, currency)}</span><span className="hidden text-ink-3 sm:inline">{rp(median)}</span></span>}
        {high !== null && <span className="absolute flex -translate-x-1/2 flex-col items-center whitespace-nowrap" style={{ left: at(high) }}><span><span className="hidden sm:inline">High · </span>{money(high, currency)}</span><span className="hidden text-ink-3 sm:inline">{rp(high)}</span></span>}
      </div>
    </div>
  );
}
