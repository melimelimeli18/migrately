"use client";

import Link from "next/link";
import { FxText } from "./fx";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Copy, FileText, Plane, Plus, Terminal } from "lucide-react";
import { cx } from "./ui";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/forecast", label: "Forecast" },
  { href: "/salary", label: "Salary & Cost" },
  { href: "/skill-gap", label: "Skill Gap" },
  { href: "/opportunities", label: "Opportunities" },
  { href: "/mind-maps", label: "Mind Maps" },
];

export function TopNav() {
  const path = usePathname();
  return (
    <nav className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:mb-8">
      <Link href="/" className="flex items-center gap-2.5">
        <span className="flex size-10 items-center justify-center rounded-[12px] bg-inverse text-lime">
          <Plane size={20} />
        </span>
        <span className="text-[24px] font-medium tracking-tight">migrately</span>
      </Link>
      <div className="order-last flex w-full items-center gap-0.5 overflow-x-auto rounded-full bg-surface p-1.5 shadow-card [scrollbar-width:none] lg:order-none lg:w-auto">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 font-medium transition-colors xl:px-5",
                active ? "bg-inverse text-white" : "text-ink hover:bg-subtle",
              )}
            >
              {n.label}
            </Link>
          );
        })}
      </div>
      <Link
        href="/sources"
        aria-label="Sources"
        title="Sources"
        className={cx(
          "flex size-11 items-center justify-center rounded-full transition-colors",
          path.startsWith("/sources") ? "bg-inverse text-lime" : "bg-lime text-ink hover:brightness-95",
        )}
      >
        <FileText size={18} />
      </Link>
    </nav>
  );
}

export function CopyCommand({ command, dense }: { command: string; dense?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div className={cx("flex min-w-0 max-w-full items-center gap-3 rounded-[22px] bg-surface shadow-card sm:rounded-full", dense ? "p-1.5 pl-1.5" : "p-2")}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime">
        <Terminal size={16} />
      </span>
      <code className="t-body-s min-w-0 flex-1 font-mono break-all sm:truncate sm:break-normal" title={command}>{command}</code>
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
  const save = (patch: { opportunities?: Record<string, string | null>; actions?: Record<string, boolean>; checklist?: Record<string, boolean> }) =>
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

/** Adds a mind map node to the master checklist (data/state/user.json → checklist) */
export function ChecklistButton({ id, added }: { id: string; added: boolean }) {
  const { save, pending } = useUserState();
  const [on, setOn] = useState(added);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        setOn(!on);
        save({ checklist: { [id]: !on } });
      }}
      className={cx(
        "inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-[15px] font-medium transition-colors",
        on ? "bg-lime text-ink hover:brightness-95" : "bg-inverse text-white hover:bg-black",
        pending && "opacity-60",
      )}
    >
      {on ? <Check size={16} /> : <Plus size={16} />}
      {on ? "Added to master checklist" : "Add to master checklist"}
    </button>
  );
}
