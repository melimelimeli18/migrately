"use client";

import Link from "next/link";
import { FxText } from "./fx";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Bell, Check, Copy, Plane, Search, Terminal, User } from "lucide-react";
import { cx } from "./ui";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/forecast", label: "Forecast" },
  { href: "/salary", label: "Salary & Cost" },
  { href: "/skill-gap", label: "Skill Gap" },
  { href: "/opportunities", label: "Opportunities" },
];

export function TopNav() {
  const path = usePathname();
  return (
    <nav className="mb-8 flex items-center justify-between gap-6">
      <Link href="/" className="flex items-center gap-2.5">
        <span className="flex size-10 items-center justify-center rounded-[12px] bg-inverse text-lime">
          <Plane size={20} />
        </span>
        <span className="text-[24px] font-medium tracking-tight">migrately</span>
      </Link>
      <div className="flex items-center gap-0.5 rounded-full bg-surface p-1.5 shadow-card">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "rounded-full px-5 py-2.5 font-medium transition-colors",
                active ? "bg-inverse text-white" : "text-ink hover:bg-subtle",
              )}
            >
              {n.label}
            </Link>
          );
        })}
      </div>
      <div className="flex items-center gap-3">
        <Link href="/sources" className="hidden items-center gap-2 rounded-full bg-surface px-4 py-3 text-ink-3 shadow-card xl:flex">
          <Search size={16} />
          <span className="t-body-s w-40">Sources & data files</span>
        </Link>
        <span className="flex size-11 items-center justify-center rounded-full bg-surface shadow-card">
          <Bell size={18} />
        </span>
        <span className="flex size-11 items-center justify-center rounded-full bg-lime">
          <User size={18} />
        </span>
      </div>
    </nav>
  );
}

export function CopyCommand({ command, dense }: { command: string; dense?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div className={cx("flex items-center gap-3 rounded-full bg-surface shadow-card", dense ? "p-1.5 pl-1.5" : "p-2")}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime">
        <Terminal size={16} />
      </span>
      <code className="t-body-s min-w-0 flex-1 truncate font-mono">{command}</code>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(command);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }}
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-inverse text-white"
        aria-label="Copy command"
      >
        {done ? <Check size={16} /> : <Copy size={16} />}
      </button>
    </div>
  );
}

/** POST a patch to data/state/user.json and refresh server data */
export function useUserState() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const save = (patch: { opportunities?: Record<string, string | null>; actions?: Record<string, boolean> }) =>
    start(async () => {
      await fetch("/api/state", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
      router.refresh();
    });
  return { save, pending };
}

export function ActionCheckbox({ id, checked, label, tag }: { id: string; checked: boolean; label: string; tag?: string }) {
  const { save, pending } = useUserState();
  const [on, setOn] = useState(checked);
  return (
    <label className={cx("flex cursor-pointer items-center gap-3 py-2.5", pending && "opacity-60")}>
      <input
        type="checkbox"
        className="peer sr-only"
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked);
          save({ actions: { [id]: e.target.checked } });
        }}
      />
      <span
        className={cx(
          "flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px]",
          on ? "border-lime bg-lime" : "border-line-strong",
        )}
      >
        {on && <Check size={12} strokeWidth={3} />}
      </span>
      <span className={cx("t-body-s min-w-0 flex-1", on ? "text-ink-2 line-through decoration-ink-3" : "text-ink")}><FxText text={label} /></span>
      {tag && <span className="t-caption rounded-full bg-subtle px-2 py-0.5 font-normal text-ink-2">{on ? "Done" : tag}</span>}
    </label>
  );
}
