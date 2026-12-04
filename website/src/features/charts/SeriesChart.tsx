import { useId, useMemo, useState } from "react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { useFormat, addDays } from "../../lib/format";

/**
 * Compact line chart for one input variable over the 59-day window.
 * Missing values are drawn as gaps (never interpolated).
 */
export function SeriesChart({
  values,
  start,
  title,
  unit,
  color = "var(--fire)",
  bars = false,
  digits = 1,
  targetLabel,
}: {
  values: (number | null)[];
  start: string;
  title: string;
  unit: string;
  color?: string;
  bars?: boolean;
  digits?: number;
  targetLabel: string;
}) {
  const fmt = useFormat();
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const W = 320, H = 92, padL = 4, padR = 18, padT = 10, padB = 16;
  const n = values.length;
  const nums = values.filter((v): v is number => v !== null);
  const [lo, hi] = nums.length ? [Math.min(...nums), Math.max(...nums)] : [0, 1];
  const span = hi - lo || 1;
  const x = scaleLinear().domain([0, n]).range([padL, W - padR]);
  const y = scaleLinear().domain(bars ? [0, Math.max(hi, 0.1)] : [lo - span * 0.12, hi + span * 0.12]).range([H - padB, padT]);
  const path = useMemo(
    () =>
      line<number | null>()
        .defined((v) => v !== null)
        .x((_, i) => x(i + 0.5))
        .y((v) => y(v as number))(values) ?? "",
    [values, x, y],
  );
  const missing = values.length - nums.length;
  const last = [...values].reverse().find((v) => v !== null) ?? null;
  const shown = hover !== null ? values[hover] : last;
  const shownDay = hover !== null ? hover : n - 1;

  return (
    <figure className="rounded-xl border border-line bg-surface-2/50 p-3">
      <figcaption className="mb-1 flex items-baseline justify-between gap-2">
        <span className="truncate text-[12px] font-medium text-fg-2">{title}</span>
        <span className="shrink-0 text-[12px] tabular text-fg">
          {shown === null ? "–" : fmt.num(shown, digits)}
          {unit && <span className="ml-0.5 text-muted">{unit}</span>}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[92px] w-full touch-none"
        role="img"
        aria-label={`${title}, ${nums.length ? `${fmt.num(lo, digits)}–${fmt.num(hi, digits)} ${unit}` : "–"}`}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          setHover(Math.max(0, Math.min(n - 1, Math.floor(x.invert(px)))));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`g${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.28" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} stroke="var(--line-2)" />
        {bars
          ? values.map((v, i) =>
              v === null ? null : (
                <rect key={i} x={x(i) + 0.6} width={Math.max(x(1) - x(0) - 1.2, 1)} y={y(v)} height={Math.max(H - padB - y(v), v > 0 ? 1 : 0)} rx={1} fill={color} opacity={hover === i ? 1 : 0.8} />
              ),
            )
          : (
            <>
              <path d={`${path}`} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {values.map((v, i) =>
                v === null ? <rect key={i} x={x(i)} width={x(1) - x(0)} y={padT} height={H - padB - padT} fill="var(--line)" /> : null,
              )}
            </>
          )}
        {/* target day marker (day 59, not part of the input) */}
        <line x1={W - padR + 8} x2={W - padR + 8} y1={padT} y2={H - padB} stroke="var(--fire)" strokeDasharray="2 3" />
        <circle cx={W - padR + 8} cy={padT} r={3} fill="var(--fire)" />
        {hover !== null && (
          <line x1={x(hover + 0.5)} x2={x(hover + 0.5)} y1={padT} y2={H - padB} stroke="var(--fg)" strokeOpacity={0.4} />
        )}
        <text x={padL} y={H - 3} fontSize={9.5} fill="var(--faint)">
          {fmt.dayMonth(start)}
        </text>
        <text x={W - padR + 8} y={H - 3} fontSize={9.5} fill="var(--fire-ink)" textAnchor="end">
          {targetLabel}
        </text>
      </svg>
      <div className="mt-0.5 flex justify-between text-[10.5px] text-faint tabular">
        <span>{hover !== null ? fmt.dateShort(addDays(start, shownDay)) : `${fmt.num(lo, digits)} – ${fmt.num(hi, digits)}`}</span>
        {missing > 0 && <span>{missing}/{n} n/a</span>}
      </div>
    </figure>
  );
}
