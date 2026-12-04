"use client";

import Link from "next/link";
import { FxText } from "./fx";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { RefreshCw } from "lucide-react";
import type { CountryCode } from "@/schemas";
import { Badge, CountryAvatar, cx, type Tone } from "./ui";

export type LeafState = "default" | "route" | "selected" | "muted";
export interface CanvasLeaf {
  id: string;
  title: string;
  meta: string;
  state: LeafState;
  /** on the recommended route (independent of being selected) */
  onRoute: boolean;
  tag: { label: string; tone: Tone };
  href: string;
}
export interface CanvasBranch {
  id: string;
  label: string;
  tone: Tone;
  onRoute: boolean;
  leaves: CanvasLeaf[];
}

/* Geometry mirrors the Figma frames 06a / 06b (map canvas 892 × 700) */
const ROOT_X = 28;
const ROOT_W = 212;
const BRANCH_X = 300;
const LEAF_X = 560;
const LEAF_W = 300;
const LEAF_H = 56;
const LEAF_GAP = 10;
const GROUP_GAP = 28;
const PAD_Y = 48;
const MIN_H = 700;
const ZOOM = { min: 0.5, max: 1.6, step: 0.1 };
const CONTENT_W = LEAF_X + LEAF_W + 32;

export const DOT: Record<Tone, string> = {
  neutral: "bg-ink-3",
  lime: "bg-lime",
  red: "bg-red",
  amber: "bg-amber",
  blue: "bg-blue",
  violet: "bg-violet",
  green: "bg-green",
  outline: "bg-line-strong",
};

const LEAF_STYLE: Record<LeafState, { box: string; dot: string; title: string; meta: string }> = {
  default: { box: "bg-surface border border-line hover:border-line-strong", dot: "bg-line-strong", title: "text-ink", meta: "text-ink-2" },
  route: { box: "bg-surface border-[1.5px] border-inverse", dot: "bg-lime-ink", title: "text-ink", meta: "text-ink-2" },
  selected: { box: "bg-inverse shadow-float", dot: "bg-lime", title: "text-white", meta: "text-ink-3" },
  muted: { box: "bg-subtle hover:bg-line/60", dot: "bg-line-strong", title: "text-ink-3", meta: "text-ink-3" },
};

function layout(branches: CanvasBranch[]) {
  const groups = branches.map((b) => b.leaves.length * LEAF_H + (b.leaves.length - 1) * LEAF_GAP);
  const content = groups.reduce((a, b) => a + b, 0) + GROUP_GAP * Math.max(0, branches.length - 1);
  const height = Math.max(MIN_H, content + PAD_Y * 2);
  let y = (height - content) / 2;
  const placed = branches.map((b, i) => {
    const top = y;
    const leaves = b.leaves.map((l, j) => ({ ...l, y: top + j * (LEAF_H + LEAF_GAP) }));
    y = top + groups[i] + GROUP_GAP;
    return { ...b, cy: top + groups[i] / 2, leaves };
  });
  return { height, placed };
}

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
};

export function MindMapCanvas({
  title,
  sub,
  badge,
  root,
  branches,
}: {
  title: string;
  sub: string;
  badge: string;
  root: { country: CountryCode; name: string; meta: string };
  branches: CanvasBranch[];
}) {
  const { height, placed } = layout(branches);
  const rootCy = height / 2;

  // branch pills hug their label, so measure them before drawing connectors
  const branchRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [widths, setWidths] = useState<Record<string, number>>({});
  const branchKey = branches.map((b) => `${b.id}:${b.label}`).join("|");
  useLayoutEffect(() => {
    const ro = new ResizeObserver((entries) => {
      setWidths((prev) => {
        const next = { ...prev };
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.branch;
          if (id) next[id] = (e.target as HTMLElement).offsetWidth;
        }
        return next;
      });
    });
    for (const el of Object.values(branchRefs.current)) if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [branchKey]);

  const [view, setView] = useState({ x: 0, y: 0, s: 1 });
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  // Scale the whole map down to the viewport width (phones, narrow columns) until the user pans or zooms.
  const [fit, setFit] = useState(1);
  const fitRef = useRef(1);
  const touched = useRef(false);
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const f = Math.min(1, Math.max(0.3, (e.contentRect.width - 8) / CONTENT_W));
      fitRef.current = f;
      setFit(f);
      if (!touched.current) setView({ x: 0, y: 0, s: f });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const zoomBy = (d: number) => {
    touched.current = true;
    setView((v) => ({ ...v, s: Math.min(ZOOM.max, Math.max(Math.min(ZOOM.min, fitRef.current), Math.round((v.s + d) * 10) / 10)) }));
  };
  const reset = () => {
    touched.current = false;
    setView({ x: 0, y: 0, s: fitRef.current });
  };

  // Ctrl/⌘ + wheel zooms; a plain wheel keeps scrolling the page
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? ZOOM.step : -ZOOM.step);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) > 4) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (d.moved) {
      touched.current = true;
      setView((v) => ({ ...v, x: d.x + dx, y: d.y + dy }));
    }
  };
  const onPointerUp = () => {
    justDragged.current = !!drag.current?.moved;
    drag.current = null;
  };
  // a drag that ends on a node must not open it
  const onClickCapture = (e: MouseEvent) => {
    if (justDragged.current) {
      e.preventDefault();
      e.stopPropagation();
      justDragged.current = false;
    }
  };

  const connectors = placed.flatMap((b) => {
    const bw = widths[b.id] ?? 160;
    return [
      { key: `root-${b.id}`, d: curve(ROOT_X + ROOT_W, rootCy, BRANCH_X, b.cy), on: b.onRoute },
      ...b.leaves.map((l) => ({
        key: `${b.id}-${l.id}`,
        d: curve(BRANCH_X + bw, b.cy, LEAF_X, l.y + LEAF_H / 2),
        on: l.onRoute,
      })),
    ];
  });

  return (
    <section className="flex min-w-0 flex-col gap-5 rounded-[24px] bg-surface p-5 shadow-card sm:rounded-[28px] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="t-h-l">{title}</h2>
          <p className="t-body-s mt-1 text-ink-2">{sub}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{badge}</Badge>
          <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-medium hover:bg-subtle">
            <RefreshCw size={16} /> Reset view
          </button>
        </div>
      </div>

      <div
        ref={viewport}
        className="relative flex-1 cursor-grab touch-pan-y overflow-hidden sm:touch-none rounded-[22px] bg-subtle select-none active:cursor-grabbing"
        style={{ minHeight: Math.max(320, height * fit) }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
      >
        <div
          className="absolute top-1/2 left-0 origin-left"
          style={{ width: LEAF_X + LEAF_W + 32, height, transform: `translate(${view.x}px, calc(-50% + ${view.y}px)) scale(${view.s})` }}
        >
          <svg className="pointer-events-none absolute inset-0" width={LEAF_X + LEAF_W} height={height} aria-hidden>
            {connectors
              .sort((a, b) => Number(a.on) - Number(b.on))
              .map((c) => (
                <path key={c.key} d={c.d} fill="none" strokeLinecap="round" className={c.on ? "stroke-inverse" : "stroke-line-strong"} strokeWidth={c.on ? 2.5 : 1.5} />
              ))}
          </svg>

          <div className="absolute flex -translate-y-1/2 flex-col gap-3 rounded-[22px] bg-inverse p-5 shadow-float" style={{ left: ROOT_X, top: rootCy, width: ROOT_W }}>
            <div className="flex items-center gap-2.5">
              <CountryAvatar country={root.country} />
              <span className="t-h-m text-white">{root.name}</span>
            </div>
            <p className="t-caption text-ink-3"><FxText text={root.meta} /></p>
          </div>

          {placed.map((b) => (
            <div key={b.id}>
              <div
                ref={(el) => {
                  branchRefs.current[b.id] = el;
                }}
                data-branch={b.id}
                className={cx("absolute flex -translate-y-1/2 items-center gap-1.5 rounded-full px-3 py-2 whitespace-nowrap shadow-card", b.onRoute ? "bg-inverse text-white" : "bg-surface text-ink")}
                style={{ left: BRANCH_X, top: b.cy }}
              >
                <span className={cx("size-2.5 rounded-full", DOT[b.tone])} />
                <span className="t-body-s font-medium">{b.label}</span>
                <span className="t-caption text-ink-3">{b.leaves.length}</span>
              </div>
              {b.leaves.map((l) => {
                const s = LEAF_STYLE[l.state];
                return (
                  <Link
                    key={l.id}
                    href={l.href}
                    scroll={false}
                    draggable={false}
                    aria-current={l.state === "selected" ? "true" : undefined}
                    className={cx("absolute flex items-center gap-2 rounded-[16px] px-3 transition-colors", s.box)}
                    style={{ left: LEAF_X, top: l.y, width: LEAF_W, height: LEAF_H }}
                  >
                    <span className={cx("size-2 shrink-0 rounded-full", s.dot)} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className={cx("t-body-s truncate font-medium", s.title)}>{l.title}</span>
                      <span className={cx("t-caption truncate", s.meta)}><FxText text={l.meta} /></span>
                    </span>
                    <Badge tone={l.tag.tone} className={l.state === "muted" ? "bg-transparent" : undefined}>
                      {l.tag.label}
                    </Badge>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>

        <div className="absolute bottom-4 left-4 flex items-center gap-3.5">
          <div className="flex items-center gap-3.5 rounded-full bg-surface px-4 py-2 shadow-card" onPointerDown={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Zoom out" onClick={() => zoomBy(-ZOOM.step)} className="font-medium">
              −
            </button>
            <span className="t-caption w-9 text-center text-ink-2 tabular">{Math.round(view.s * 100)}%</span>
            <button type="button" aria-label="Zoom in" onClick={() => zoomBy(ZOOM.step)} className="font-medium">
              +
            </button>
            <button type="button" onClick={reset} className="t-body-s font-medium">
              Fit
            </button>
          </div>
          <span className="t-caption font-normal text-ink-3">Drag to pan · Ctrl + scroll to zoom</span>
        </div>
      </div>
    </section>
  );
}
