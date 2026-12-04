import Link from "next/link";
import { Idr } from "./fx";
import type { countryRow } from "@/lib/compute";
import { OUTLOOK } from "@/lib/compute";
import { idr, money, pct } from "@/lib/format";
import { Badge, CountryAvatar, cx } from "./ui";

type Row = ReturnType<typeof countryRow>;

export function CountryTable({ rows, roleSlug, highlight }: { rows: Row[]; roleSlug: string; highlight?: string }) {
  const best = highlight ?? [...rows].filter((r) => r.leftoverIdr !== null).sort((a, b) => b.leftoverIdr! - a.leftoverIdr!)[0]?.country;
  return (
    <div>
      <div className="t-caption hidden grid-cols-[1.4fr_1fr_1fr_1fr_0.7fr_1fr] gap-3 px-4 pb-2 font-normal text-ink-3 md:grid">
        <span className="pl-12">Location</span>
        <span>Outlook</span>
        <span>Gross / mo</span>
        <span>Net / mo</span>
        <span>Living</span>
        <span>Left over (IDR)</span>
      </div>
      <div className="grid gap-2">
        {rows.map((r) => {
          const active = r.country === best;
          return (
            <Link
              key={r.country}
              href={`/salary?role=${roleSlug}&country=${r.country}`}
              className={cx(
                "grid grid-cols-2 items-center gap-3 rounded-[16px] px-4 py-3 transition-colors sm:grid-cols-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_0.7fr_1fr]",
                active ? "bg-lime" : "bg-subtle hover:bg-line",
              )}
            >
              <span className="col-span-full flex items-center gap-3 md:col-span-1">
                <CountryAvatar country={r.country} />
                <span>
                  <span className="block font-medium">{r.info.city}</span>
                  <span className="t-caption block font-normal text-ink-2">{r.info.pass}</span>
                </span>
              </span>
              <span>
                {r.forecast ? (
                  <Badge tone={active ? "outline" : OUTLOOK[r.forecast.outlook].tone} className={active ? "border-ink/20 bg-white/50 text-ink" : ""}>
                    {OUTLOOK[r.forecast.outlook].label}
                  </Badge>
                ) : (
                  <span className="t-caption text-ink-3">no forecast</span>
                )}
              </span>
              <Cell main={money(r.gross, r.currency)} sub={<><IdrPrefix value={r.gross} currency={r.currency} />{r.band?.medianFromRange ? "range midpoint" : "median gross"}</>} />
              <Cell main={r.net ? money(r.net.netMonthly, r.currency) : "—"} sub={<><IdrPrefix value={r.net?.netMonthly} currency={r.currency} />net after tax</>} />
              <Cell main={pct(r.livingShare)} sub="living cost" />
              <span>
                <span className="t-body-s inline-flex rounded-full bg-white px-4 py-2 font-medium">
                  {r.leftoverIdr !== null ? idr(r.leftoverIdr) : "—"}
                </span>
                <span className="t-caption ml-2 font-normal text-ink-2 md:hidden">left over</span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Cell({ main, sub }: { main: string; sub: React.ReactNode }) {
  return (
    <span>
      <span className="block font-medium tabular">{main}</span>
      <span className="t-caption block font-normal text-ink-2">{sub}</span>
    </span>
  );
}

/** "≈ Rp … · " before a caption, or nothing when there is no rate */
function IdrPrefix({ value, currency }: { value: number | null | undefined; currency: string }) {
  if (value === null || value === undefined || currency === "IDR") return null;
  return (
    <>
      <Idr value={value} currency={currency} />
      {" · "}
    </>
  );
}
