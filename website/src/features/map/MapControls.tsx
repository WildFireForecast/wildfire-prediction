import { Activity, CircleDot, Flame, Grid3x3, Layers, RotateCcw, Waves } from "lucide-react";
import type { ReactNode } from "react";
import { MODEL_IDS, OUTCOMES, type ModelId, type Outcome } from "../../lib/data";
import { AGREE_COLORS, type Basemap, type LayerMode } from "./mapCore";
import { LABEL_COLOR, OUTCOME_COLOR, OUTCOME_SHAPE, SCORE_STOPS } from "../../lib/colors";
import { useI18n } from "../../i18n/useI18n";
import { useFormat } from "../../lib/format";
import { Button, NativeSelect, Segmented, cx } from "../../components/ui";

export interface Filters {
  scoreMin: number;
  scoreMax: number;
  actual: "all" | "fire" | "none";
  correctness: "all" | "correct" | "wrong";
  outcomes: Outcome[];
}
export const DEFAULT_FILTERS: Filters = { scoreMin: 0, scoreMax: 1, actual: "all", correctness: "all", outcomes: [...OUTCOMES] };

export type BaseLayer = "score" | "outcome" | "actual" | "cells" | "density";

export function Shape({ shape, color, size = 12 }: { shape: "circle" | "ring" | "diamond" | "square" | "triangle"; color: string; size?: number }) {
  const s = size;
  return (
    <svg width={s} height={s} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
      {shape === "circle" && <circle cx="6" cy="6" r="4.6" fill={color} />}
      {shape === "ring" && <circle cx="6" cy="6" r="3.9" fill="none" stroke={color} strokeWidth="2.2" />}
      {shape === "diamond" && <path d="M6 .8 11.2 6 6 11.2.8 6z" fill={color} />}
      {shape === "square" && <rect x="2.4" y="2.4" width="7.2" height="7.2" fill={color} />}
      {shape === "triangle" && <path d="M6 1 11 10H1z" fill={color} />}
    </svg>
  );
}

const LAYER_ICONS: Record<BaseLayer, ReactNode> = {
  score: <CircleDot size={15} />,
  outcome: <Activity size={15} />,
  actual: <Flame size={15} />,
  cells: <Grid3x3 size={15} />,
  density: <Waves size={15} />,
};

export function ModelSelect({ value, onChange, label, exclude }: { value: ModelId; onChange: (m: ModelId) => void; label: string; exclude?: ModelId }) {
  const { d } = useI18n();
  return (
    <NativeSelect label={label} value={value} onChange={(v) => onChange(v as ModelId)}>
      {MODEL_IDS.filter((m) => m !== exclude).map((m) => (
        <option key={m} value={m}>
          {m} · {d.model.name[m]}
        </option>
      ))}
    </NativeSelect>
  );
}

export function LayerPicker({ value, onChange, disabled }: { value: BaseLayer; onChange: (l: BaseLayer) => void; disabled?: boolean }) {
  const { d } = useI18n();
  const L = d.map.layers;
  const items: { v: BaseLayer; label: string; hint: string }[] = [
    { v: "score", label: L.score, hint: L.scoreHint },
    { v: "outcome", label: L.outcome, hint: L.outcomeHint },
    { v: "actual", label: L.actual, hint: L.actualHint },
    { v: "cells", label: L.cells, hint: L.cellsHint },
    { v: "density", label: L.density, hint: L.densityHint },
  ];
  return (
    <div role="radiogroup" aria-label={d.map.layer} className={cx("grid grid-cols-1 gap-1", disabled && "pointer-events-none opacity-40")}>
      {items.map((it) => {
        const on = it.v === value;
        return (
          <button
            key={it.v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(it.v)}
            className={cx(
              "flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
              on ? "border-fire/60 bg-fire-soft" : "border-transparent hover:bg-surface-2",
            )}
          >
            <span className={cx("mt-0.5", on ? "text-fire-ink" : "text-muted")}>{LAYER_ICONS[it.v]}</span>
            <span className="min-w-0">
              <span className={cx("block text-[13px] font-medium", on ? "text-fg" : "text-fg-2")}>{it.label}</span>
              <span className="block text-[11.5px] leading-snug text-muted">{it.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function FilterControls({ filters, setFilters }: { filters: Filters; setFilters: (f: Filters) => void }) {
  const { d } = useI18n();
  const fmt = useFormat();
  const dirty = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="mb-1.5 flex items-center justify-between text-[12px] text-fg-2">
          <span>{d.map.scoreRange}</span>
          <span className="tabular text-muted">
            {fmt.num(filters.scoreMin, 2)} – {fmt.num(filters.scoreMax, 2)}
          </span>
        </div>
        <div className="relative h-6">
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full" style={{ background: `linear-gradient(90deg, ${SCORE_STOPS.map(([p, c]) => `${c} ${p * 100}%`).join(",")})` }} />
          <div className="absolute top-1/2 h-1.5 -translate-y-1/2 bg-bg/70" style={{ left: 0, width: `${filters.scoreMin * 100}%` }} />
          <div className="absolute top-1/2 h-1.5 -translate-y-1/2 bg-bg/70" style={{ right: 0, width: `${(1 - filters.scoreMax) * 100}%` }} />
          {(["scoreMin", "scoreMax"] as const).map((k) => (
            <input
              key={k}
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={filters[k]}
              aria-label={`${d.map.scoreRange} ${k === "scoreMin" ? "min" : "max"}`}
              onChange={(e) => {
                const v = Number(e.target.value);
                setFilters(
                  k === "scoreMin" ? { ...filters, scoreMin: Math.min(v, filters.scoreMax - 0.01) } : { ...filters, scoreMax: Math.max(v, filters.scoreMin + 0.01) },
                );
              }}
              className="dual-range pointer-events-none absolute inset-0 w-full appearance-none bg-transparent"
            />
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1.5 text-[12px] text-fg-2">{d.map.actualFilter}</div>
        <Segmented
          size="sm"
          label={d.map.actualFilter}
          value={filters.actual}
          onChange={(v) => setFilters({ ...filters, actual: v })}
          options={[
            { value: "all", label: d.common.all },
            { value: "fire", label: d.outcome.fire },
            { value: "none", label: d.outcome.noFire },
          ]}
        />
      </div>
      <div>
        <div className="mb-1.5 text-[12px] text-fg-2">{d.map.correctness}</div>
        <Segmented
          size="sm"
          label={d.map.correctness}
          value={filters.correctness}
          onChange={(v) => setFilters({ ...filters, correctness: v })}
          options={[
            { value: "all", label: d.common.all },
            { value: "correct", label: d.map.correctOnly },
            { value: "wrong", label: d.map.wrongOnly },
          ]}
        />
      </div>
      {dirty && (
        <Button size="sm" variant="ghost" onClick={() => setFilters(DEFAULT_FILTERS)} className="self-start">
          <RotateCcw size={13} /> {d.map.resetFilters}
        </Button>
      )}
    </div>
  );
}

export function BasemapPicker({ value, onChange }: { value: Basemap; onChange: (b: Basemap) => void }) {
  const { d } = useI18n();
  return (
    <Segmented
      size="sm"
      label={d.map.basemap}
      value={value}
      onChange={onChange}
      options={[
        { value: "auto", label: d.map.basemaps.auto },
        { value: "detail", label: d.map.basemaps.detail },
        { value: "offline", label: d.map.basemaps.offline },
      ]}
    />
  );
}

/** Interactive legend. Outcome categories are toggle buttons. */
export function Legend({
  mode,
  filters,
  setFilters,
  counts,
  a,
  b,
}: {
  mode: LayerMode;
  filters: Filters;
  setFilters: (f: Filters) => void;
  counts: Record<Outcome, number>;
  a: ModelId;
  b?: ModelId;
}) {
  const { d, f } = useI18n();
  const fmt = useFormat();
  if (mode === "outcome") {
    return (
      <div className="flex flex-col gap-1">
        <p className="mb-1 text-[11px] text-muted">{d.map.legendClick}</p>
        {OUTCOMES.map((o) => {
          const on = filters.outcomes.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setFilters({ ...filters, outcomes: on ? filters.outcomes.filter((x) => x !== o) : [...filters.outcomes, o] })
              }
              className={cx("flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[12.5px] transition-opacity hover:bg-surface-2", !on && "opacity-40")}
            >
              <Shape shape={OUTCOME_SHAPE[o]} color={OUTCOME_COLOR[o]} />
              <span className="flex-1 text-fg-2">{d.outcome[o]}</span>
              <span className="tabular text-muted">{fmt.int(counts[o])}</span>
            </button>
          );
        })}
      </div>
    );
  }
  if (mode === "actual") {
    return (
      <div className="flex flex-col gap-1.5 text-[12.5px]">
        <span className="flex items-center gap-2.5 text-fg-2">
          <Shape shape="circle" color={LABEL_COLOR.fire} /> {d.outcome.fire}
        </span>
        <span className="flex items-center gap-2.5 text-fg-2">
          <Shape shape="circle" color={LABEL_COLOR.none} /> {d.outcome.noFire}
        </span>
      </div>
    );
  }
  if (mode === "agreement" && b) {
    const A = d.map.compare.agree;
    const items = [
      { label: A.both, shape: "circle" as const },
      { label: f(A.onlyA, { a }), shape: "triangle" as const },
      { label: f(A.onlyB, { b }), shape: "diamond" as const },
      { label: A.none, shape: "ring" as const },
    ];
    return (
      <div className="flex flex-col gap-1.5 text-[12.5px]">
        {items.map((it, k) => (
          <span key={k} className="flex items-center gap-2.5 text-fg-2">
            <Shape shape={it.shape} color={AGREE_COLORS[k]} /> {it.label}
          </span>
        ))}
      </div>
    );
  }
  if (mode === "diff" && b) {
    return (
      <div>
        <div className="mb-1.5 text-[11.5px] text-muted">{f(d.map.compare.diffLegend, { a, b })}</div>
        <div className="h-2 rounded-full" style={{ background: "linear-gradient(90deg,#2166ac,#67a9cf,#8a8f98,#ef8a62,#b2182b)" }} />
        <div className="mt-1 flex justify-between text-[10.5px] text-faint">
          <span>{f(d.map.compare.diffLow, { a })}</span>
          <span>0</span>
          <span>{f(d.map.compare.diffHigh, { b })}</span>
        </div>
      </div>
    );
  }
  const title = mode === "cells" ? d.map.legendCells : mode === "density" ? d.map.legendDensity : d.map.legendScore;
  return (
    <div>
      <div className="mb-1.5 text-[11.5px] text-muted">{title}</div>
      <div className="h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${SCORE_STOPS.map(([p, c]) => `${c} ${p * 100}%`).join(",")})` }} />
      <div className="mt-1 grid grid-cols-4 text-[10.5px] text-faint">
        {(["low", "medium", "elevated", "high"] as const).map((bnd, k) => (
          <span key={bnd} className={cx(k === 3 && "text-right", (k === 1 || k === 2) && "text-center")}>
            {d.band[bnd]}
          </span>
        ))}
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] text-faint tabular">
        <span>0</span>
        <span>0.5</span>
        <span>1</span>
      </div>
      {mode !== "density" && <p className="mt-2 text-[10.5px] leading-snug text-faint">{d.map.legendScoreNote}</p>}
      {mode === "density" && <p className="mt-2 text-[10.5px] leading-snug text-amber">{d.map.layers.densityHint}</p>}
    </div>
  );
}

export const LayersIcon = Layers;
