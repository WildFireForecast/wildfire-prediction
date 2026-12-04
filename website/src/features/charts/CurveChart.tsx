import { useMemo, useState } from "react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { motion } from "motion/react";
import { isVariantB, seriesColor, type Curves, type ModelId, type ModelInfo } from "../../lib/data";
import { useFormat } from "../../lib/format";
import { useReducedMotion } from "../../lib/settings";

/** ROC or precision-recall curves for several models, with hover crosshair + values. */
export function CurveChart({
  curves,
  kind,
  models,
  shown,
  xLabel,
  yLabel,
  refLabel,
  baseline,
}: {
  curves: Curves;
  kind: "roc" | "pr";
  models: ModelInfo[];
  shown: ModelId[];
  xLabel: string;
  yLabel: string;
  refLabel: string;
  baseline?: number;
}) {
  const fmt = useFormat();
  const reduced = useReducedMotion();
  const [hx, setHx] = useState<number | null>(null);
  const W = 420, H = 380, m = { l: 46, r: 14, t: 14, b: 44 };
  const x = scaleLinear().domain([0, 1]).range([m.l, W - m.r]);
  const yMin = kind === "pr" ? 0.5 : 0;
  const y = scaleLinear().domain([yMin, 1]).range([H - m.b, m.t]);
  const paths = useMemo(
    () =>
      shown.map((id) => {
        const pts = curves[id][kind].filter((p) => p[1] >= yMin - 0.02);
        return { id, d: line<[number, number]>().x((p) => x(p[0])).y((p) => y(Math.max(p[1], yMin)))(pts) ?? "" };
      }),
    [curves, kind, shown, x, y, yMin],
  );
  const valueAt = (id: ModelId, xv: number) => {
    const pts = curves[id][kind];
    // ROC: step-wise maximum TPR at FPR ≤ x. PR: precision at the closest recall.
    if (kind === "roc") {
      let best = 0;
      for (const p of pts) if (p[0] <= xv) best = Math.max(best, p[1]);
      return best;
    }
    let bestD = Infinity, v = 0;
    for (const p of pts) {
      const dd = Math.abs(p[0] - xv);
      if (dd < bestD) {
        bestD = dd;
        v = p[1];
      }
    }
    return v;
  };
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const yTicks = kind === "pr" ? [0.5, 0.625, 0.75, 0.875, 1] : ticks;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none"
        role="img"
        aria-label={`${yLabel} / ${xLabel}`}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const xv = x.invert(((e.clientX - r.left) / r.width) * W);
          setHx(xv >= 0 && xv <= 1 ? xv : null);
        }}
        onPointerLeave={() => setHx(null)}
      >
        {ticks.map((t) => (
          <g key={`x${t}`}>
            <line x1={x(t)} x2={x(t)} y1={m.t} y2={H - m.b} stroke="var(--grid)" />
            <text x={x(t)} y={H - m.b + 16} fontSize={10.5} textAnchor="middle" fill="var(--faint)">
              {fmt.num(t, 2)}
            </text>
          </g>
        ))}
        {yTicks.map((t) => (
          <g key={`y${t}`}>
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={m.l - 8} y={y(t) + 3.5} fontSize={10.5} textAnchor="end" fill="var(--faint)">
              {fmt.num(t, 2)}
            </text>
          </g>
        ))}
        <text x={(m.l + W - m.r) / 2} y={H - 8} fontSize={11.5} textAnchor="middle" fill="var(--muted)">
          {xLabel}
        </text>
        <text transform={`translate(13 ${(m.t + H - m.b) / 2}) rotate(-90)`} fontSize={11.5} textAnchor="middle" fill="var(--muted)">
          {yLabel}
        </text>
        {kind === "roc" ? (
          <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke="var(--faint)" strokeDasharray="4 4" />
        ) : (
          baseline !== undefined && <line x1={x(0)} x2={x(1)} y1={y(baseline)} y2={y(baseline)} stroke="var(--faint)" strokeDasharray="4 4" />
        )}
        <text
          x={kind === "roc" ? x(0.62) : x(0.02)}
          y={kind === "roc" ? y(0.56) : y(baseline ?? 0.5) - 6}
          fontSize={10}
          fill="var(--faint)"
          transform={kind === "roc" ? `rotate(-42 ${x(0.62)} ${y(0.56)})` : undefined}
        >
          {refLabel}
        </text>
        {paths.map((p) => (
          <motion.path
            key={p.id}
            d={p.d}
            fill="none"
            stroke={seriesColor(p.id)}
            strokeWidth={2}
            strokeDasharray={isVariantB(p.id) ? undefined : "6 3"}
            strokeLinejoin="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
        {hx !== null && (
          <g>
            <line x1={x(hx)} x2={x(hx)} y1={m.t} y2={H - m.b} stroke="var(--fg)" strokeOpacity={0.35} />
            {shown.map((id) => (
              <circle key={id} cx={x(hx)} cy={y(Math.max(valueAt(id, hx), yMin))} r={4} fill={seriesColor(id)} stroke="var(--surface)" strokeWidth={2} />
            ))}
          </g>
        )}
      </svg>
      {hx !== null && (
        <div className="pointer-events-none absolute right-3 top-3 rounded-lg border border-line-2 bg-surface-3/95 px-3 py-2 text-[11.5px] shadow-lg backdrop-blur">
          <div className="mb-1 text-faint tabular">
            {xLabel}: {fmt.num(hx, 2)}
          </div>
          {[...shown]
            .sort((a, b) => valueAt(b, hx) - valueAt(a, hx))
            .map((id) => (
              <div key={id} className="flex items-center justify-between gap-4 tabular">
                <span className="flex items-center gap-1.5 font-mono">
                  <span className="h-0.5 w-3" style={{ background: seriesColor(id) }} /> {id}
                </span>
                <span className="text-fg">{fmt.num(valueAt(id, hx), 3)}</span>
              </div>
            ))}
        </div>
      )}
      <p className="sr-only">
        {models
          .filter((mm) => shown.includes(mm.id))
          .map((mm) => `${mm.id}: ${kind === "roc" ? "ROC-AUC" : "AP"} ${fmt.num(kind === "roc" ? mm.metrics.roc_auc : mm.metrics.average_precision, 4)}`)
          .join("; ")}
      </p>
    </div>
  );
}
