import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowUpRight, Link2 } from "lucide-react";
import type { CountryCode, Source } from "@/schemas";

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

export function Card({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    <section className={cx("min-w-0 rounded-[24px] bg-surface p-5 shadow-card sm:rounded-[28px] sm:p-7", className)} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h2 className="t-h-l">{title}</h2>
        {sub && <p className="t-body-s mt-1 text-ink-2">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

export type Tone = "neutral" | "lime" | "red" | "amber" | "blue" | "violet" | "green" | "outline";
const TONES: Record<Tone, string> = {
  neutral: "bg-subtle text-ink-2",
  lime: "bg-lime text-lime-ink",
  red: "bg-red-soft text-red",
  amber: "bg-amber-soft text-amber",
  blue: "bg-blue-soft text-blue",
  violet: "bg-violet-soft text-violet",
  green: "bg-green-soft text-green",
  outline: "border border-line text-ink-2",
};
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("t-caption inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1", TONES[tone], className)}>
      {children}
    </span>
  );
}

export function ButtonLink({
  href,
  variant = "secondary",
  icon,
  children,
  external,
}: {
  href: string;
  variant?: "primary" | "secondary" | "accent" | "ghost";
  icon?: ReactNode;
  children: ReactNode;
  external?: boolean;
}) {
  const cls = cx(
    "inline-flex items-center gap-2 whitespace-nowrap rounded-full px-5 py-3 text-[15px] font-medium transition-colors",
    variant === "primary" && "bg-inverse text-white hover:bg-black",
    variant === "secondary" && "bg-surface text-ink shadow-card hover:bg-subtle",
    variant === "accent" && "bg-lime text-ink hover:brightness-95",
    variant === "ghost" && "text-ink hover:bg-subtle",
  );
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {icon}
      {children}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {icon}
      {children}
    </Link>
  );
}

/** pill-shaped choice; active = dark */
export function ChipLink({ href, active, children }: { href: string; active?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      className={cx(
        "t-body-s inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-medium transition-colors",
        active ? "bg-inverse text-white" : "bg-surface text-ink hover:bg-subtle",
      )}
    >
      {children}
    </Link>
  );
}

export function Segmented({ children }: { children: ReactNode }) {
  return <div className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-surface p-1 shadow-card [scrollbar-width:none]">{children}</div>;
}
export function SegLink({ href, active, children }: { href: string; active?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      className={cx(
        "t-body-s shrink-0 whitespace-nowrap rounded-full px-4 py-2 font-medium transition-colors",
        active ? "bg-inverse text-white" : "text-ink hover:bg-subtle",
      )}
    >
      {children}
    </Link>
  );
}

const AVATAR: Record<CountryCode, string> = {
  sg: "bg-red-soft text-red",
  tw: "bg-blue-soft text-blue",
  hk: "bg-violet-soft text-violet",
  au: "bg-amber-soft text-amber",
  id: "bg-green-soft text-green",
};
export function CountryAvatar({ country, size = 36 }: { country: CountryCode; size?: number }) {
  return (
    <span
      className={cx("t-caption inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white uppercase", AVATAR[country])}
      style={{ width: size, height: size }}
    >
      {country}
    </span>
  );
}

export function SourceLine({ source, label }: { source: Source; label?: string }) {
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noreferrer"
      className="t-caption mt-1 inline-flex max-w-full items-center gap-1 font-normal text-ink-3 hover:text-ink-2"
      title={source.title}
    >
      <Link2 size={12} className="shrink-0" />
      <span className="truncate">{label ?? `${source.publisher} · ${source.title}`}</span>
    </a>
  );
}

export function ExternalIcon({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex size-8 items-center justify-center rounded-full hover:bg-subtle" aria-label="Open source">
      <ArrowUpRight size={16} />
    </a>
  );
}

export function PageHeader({
  eyebrow,
  title,
  sub,
  right,
}: {
  eyebrow?: string;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8 sm:gap-6">
      <div className="min-w-0 max-w-full">
        {eyebrow && <p className="t-caption mb-3 font-normal uppercase tracking-wide text-ink-2">{eyebrow}</p>}
        <h1 className="t-display">{title}</h1>
        {sub && <p className="t-body-s mt-2 text-ink-2">{sub}</p>}
      </div>
      {right && <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-3">{right}</div>}
    </header>
  );
}

export function Meter({ value, tone = "lime" }: { value: number; tone?: "lime" | "ink" | "green" | "amber" | "blue" | "red" }) {
  const color = { lime: "bg-lime", ink: "bg-inverse", green: "bg-green", amber: "bg-amber", blue: "bg-blue", red: "bg-red" }[tone];
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
      <div className={cx("h-full rounded-full", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Loading() {
  return (
    <div className="grid gap-5">
      <div className="h-48 animate-pulse rounded-[28px] bg-surface/70" />
      <div className="h-96 animate-pulse rounded-[28px] bg-surface/70" />
    </div>
  );
}
