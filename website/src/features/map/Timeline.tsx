import { useEffect, useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cx, IconButton, Segmented } from "../../components/ui";
import { useI18n } from "../../i18n/useI18n";
import { addDays, dayDiff, useFormat } from "../../lib/format";
import type { Samples } from "../../lib/data";

export type WindowMode = "all" | "1" | "7" | "30";

export interface TimelineState {
  window: WindowMode;
  end: number; // day index (inclusive) relative to domain start
  playing: boolean;
  speed: number;
}

export function useTimeDomain(samples: Samples) {
  return useMemo(() => {
    const sorted = [...samples.target].sort();
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const start = `${first.slice(0, 7)}-01`;
    const endDate = new Date(Date.parse(`${last.slice(0, 7)}-01T00:00:00Z`));
    endDate.setUTCMonth(endDate.getUTCMonth() + 1);
    endDate.setUTCDate(0);
    const end = endDate.toISOString().slice(0, 10);
    const days = dayDiff(start, end) + 1;
    const dayOf = samples.target.map((t) => dayDiff(start, t));
    const daysWithData = [...new Set(dayOf)].sort((a, b) => a - b);
    // weekly bins
    const nWeeks = Math.ceil(days / 7);
    const pos = new Array(nWeeks).fill(0);
    const neg = new Array(nWeeks).fill(0);
    dayOf.forEach((d, i) => (samples.label[i] ? pos : neg)[Math.floor(d / 7)]++);
    const months: { idx: number; iso: string }[] = [];
    for (let d = 0; d < days; d++) {
      const iso = addDays(start, d);
      if (iso.endsWith("-01")) months.push({ idx: d, iso });
    }
    return { start, end, days, dayOf, daysWithData, pos, neg, nWeeks, months };
  }, [samples]);
}

export type TimeDomain = ReturnType<typeof useTimeDomain>;

export function windowRange(dom: TimeDomain, st: TimelineState): [number, number] {
  if (st.window === "all") return [0, dom.days - 1];
  const w = Number(st.window);
  return [st.end - w + 1, st.end];
}

const SPEEDS = [0.5, 1, 2, 4];

export function Timeline({
  dom,
  state,
  setState,
  visibleCount,
}: {
  dom: TimeDomain;
  state: TimelineState;
  setState: (u: (s: TimelineState) => TimelineState) => void;
  visibleCount: number;
}) {
  const { d, f } = useI18n();
  const fmt = useFormat();
  const t = d.map.timeline;
  const [from, to] = windowRange(dom, state);

  const step = (dir: 1 | -1) =>
    setState((s) => {
      if (s.window === "all") return { ...s, window: "30", end: dir === 1 ? 29 : dom.days - 1 };
      if (s.window === "1") {
        const list = dom.daysWithData;
        const next = dir === 1 ? list.find((x) => x > s.end) ?? list[0] : [...list].reverse().find((x) => x < s.end) ?? list[list.length - 1];
        return { ...s, end: next };
      }
      const n = s.end + dir * 7;
      const w = Number(s.window);
      if (n > dom.days - 1) return { ...s, end: w - 1 };
      if (n < w - 1) return { ...s, end: dom.days - 1 };
      return { ...s, end: n };
    });

  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (!state.playing) return;
    const id = window.setInterval(() => stepRef.current(1), 900 / state.speed);
    return () => clearInterval(id);
  }, [state.playing, state.speed]);

  const maxBar = Math.max(...dom.pos, ...dom.neg, 1);
  const W = 1000;
  const H = 56;
  const mid = H / 2;
  const bw = W / dom.nWeeks;
  const xOf = (day: number) => (day / dom.days) * W;

  // gaps: ≥ 2 consecutive empty weeks
  const gaps: [number, number][] = [];
  let g0 = -1;
  for (let w = 0; w <= dom.nWeeks; w++) {
    const empty = w < dom.nWeeks && dom.pos[w] + dom.neg[w] === 0;
    if (empty && g0 < 0) g0 = w;
    if (!empty && g0 >= 0) {
      if (w - g0 >= 2) gaps.push([g0, w]);
      g0 = -1;
    }
  }

  const label =
    state.window === "all"
      ? `${fmt.dateShort(dom.start)} – ${fmt.dateShort(dom.end)}`
      : state.window === "1"
        ? f(t.currentDay, { date: fmt.date(addDays(dom.start, to)) })
        : f(t.current, { from: fmt.dayMonth(addDays(dom.start, Math.max(0, from))), to: fmt.dateShort(addDays(dom.start, to)) });

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex items-center gap-1">
          <IconButton label={t.prev} onClick={() => step(-1)}>
            <ChevronLeft size={17} />
          </IconButton>
          <button
            type="button"
            onClick={() =>
              setState((s) => ({
                ...s,
                playing: !s.playing,
                window: s.window === "all" ? "30" : s.window,
                end: s.window === "all" ? 29 : s.end,
              }))
            }
            aria-label={state.playing ? t.pause : t.play}
            title={state.playing ? t.pause : t.play}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-fire text-white shadow-[0_8px_24px_-8px_var(--glow)] transition-transform hover:scale-105 active:scale-95"
          >
            {state.playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}
          </button>
          <IconButton label={t.next} onClick={() => step(1)}>
            <ChevronRight size={17} />
          </IconButton>
        </div>
        <div className="min-w-[13rem] flex-1 basis-[13rem]">
          <div className="truncate text-[14px] font-semibold tabular" aria-live="polite">
            {label}
          </div>
          <div className="text-[11.5px] text-muted tabular">
            {visibleCount === 0 ? <span className="text-amber">{t.empty}</span> : f(d.map.visible, { n: fmt.int(visibleCount), total: fmt.int(dom.dayOf.length) })}
            <span className="hidden sm:inline"> · {t.dateNote}</span>
          </div>
        </div>
        <Segmented
          size="sm"
          label={t.window}
          value={state.window}
          onChange={(v) =>
            setState((s) => {
              if (v === "all") return { ...s, window: v, playing: false };
              let end = s.window === "all" ? Number(v) - 1 : s.end;
              // A 1-day window snaps to the next date that actually has samples.
              if (v === "1") end = dom.daysWithData.find((x) => x >= end) ?? dom.daysWithData[0];
              return { ...s, window: v, end };
            })
          }
          options={(["all", "1", "7", "30"] as WindowMode[]).map((v) => ({ value: v, label: t.windows[v] }))}
        />
        <Segmented
          size="sm"
          label={t.speed}
          value={String(state.speed)}
          onChange={(v) => setState((s) => ({ ...s, speed: Number(v) }))}
          options={SPEEDS.map((s) => ({ value: String(s), label: `${s}×` }))}
          className="hidden md:inline-flex"
        />
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H + 14}`} preserveAspectRatio="none" className="h-[62px] w-full" role="img" aria-label={t.histogram}>
          {gaps.map(([a, b]) => (
            <g key={a}>
              <rect x={a * bw} y={4} width={(b - a) * bw} height={H - 8} fill="url(#gap-hatch)" opacity={0.5} />
            </g>
          ))}
          <defs>
            <pattern id="gap-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--faint)" strokeWidth="1" />
            </pattern>
          </defs>
          {dom.pos.map((v, w) => (
            <rect key={`p${w}`} x={w * bw + 0.6} width={Math.max(bw - 1.2, 0.5)} y={mid - 1 - (v / maxBar) * (mid - 4)} height={(v / maxBar) * (mid - 4)} rx={1.2} fill="var(--fire)" opacity={0.9} />
          ))}
          {dom.neg.map((v, w) => (
            <rect key={`n${w}`} x={w * bw + 0.6} width={Math.max(bw - 1.2, 0.5)} y={mid + 1} height={(v / maxBar) * (mid - 4)} rx={1.2} fill="var(--info)" opacity={0.75} />
          ))}
          <line x1={0} x2={W} y1={mid} y2={mid} stroke="var(--line-2)" strokeWidth={1} />
          {state.window !== "all" && (
            <rect x={xOf(Math.max(from, 0))} y={0} width={Math.max(xOf(to + 1) - xOf(Math.max(from, 0)), 2)} height={H} fill="var(--fg)" opacity={0.1} stroke="var(--fg)" strokeOpacity={0.5} strokeWidth={1} vectorEffect="non-scaling-stroke" rx={2} />
          )}
          {dom.months.map((m) => (
            <line key={m.iso} x1={xOf(m.idx)} x2={xOf(m.idx)} y1={H} y2={H + 4} stroke="var(--faint)" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex text-[10px] text-faint">
          {dom.months
            .filter((_, i) => i % 3 === 0)
            .map((m) => (
              <span key={m.iso} className="absolute -translate-x-0 tabular" style={{ left: `${(m.idx / dom.days) * 100}%` }}>
                {fmt.monthYear(m.iso)}
              </span>
            ))}
        </div>
        {gaps.length > 0 && (
          <span
            className="pointer-events-none absolute top-0 text-[10px] text-faint"
            style={{ left: `${((gaps[0][0] + gaps[0][1]) / 2 / dom.nWeeks) * 100}%`, transform: "translateX(-50%)" }}
          >
            {t.gap}
          </span>
        )}
        <input
          type="range"
          className="range absolute inset-x-0 top-0 h-[56px] w-full cursor-pointer opacity-0"
          min={0}
          max={dom.days - 1}
          value={state.window === "all" ? dom.days - 1 : to}
          aria-label={t.slider}
          aria-valuetext={label}
          onChange={(e) => {
            const v = Number(e.target.value);
            setState((s) => ({ ...s, playing: false, window: s.window === "all" ? "30" : s.window, end: v }));
          }}
        />
      </div>
    </div>
  );
}

export function TimelineLegendDot({ className }: { className?: string }) {
  return <span className={cx("inline-block h-2 w-2 rounded-full", className)} />;
}
