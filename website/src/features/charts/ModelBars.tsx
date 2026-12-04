import { motion } from "motion/react";
import { MODEL_IDS, isVariantB, seriesColor, type MetricKey, type ModelId, type ModelInfo } from "../../lib/data";
import { useFormat } from "../../lib/format";
import { useI18n } from "../../i18n/useI18n";
import { useReducedMotion } from "../../lib/settings";
import { cx } from "../../components/ui";

/** Horizontal bars: one row per model, family colour, variant A hatched (identity never colour-only). */
export function ModelBars({
  models,
  metric,
  shown = MODEL_IDS as unknown as ModelId[],
  highlight,
  compact = false,
  onSelect,
}: {
  models: ModelInfo[];
  metric: MetricKey;
  shown?: ModelId[];
  highlight?: ModelId;
  compact?: boolean;
  onSelect?: (id: ModelId) => void;
}) {
  const fmt = useFormat();
  const { d } = useI18n();
  const reduced = useReducedMotion();
  const rows = models.filter((m) => shown.includes(m.id));
  const vals = rows.map((m) => m.metrics[metric]);
  const max = Math.max(...vals);
  // Zoomed axis so that small differences are visible; always labelled.
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 0.04) * 20) / 20);
  const pct = (v: number) => ((v - lo) / (1 - lo)) * 100;

  return (
    <div>
      <ul className={cx("flex flex-col", compact ? "gap-1.5" : "gap-2.5")}>
        {rows.map((m, i) => {
          const v = m.metrics[metric];
          const top = v === max;
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onSelect?.(m.id)}
                disabled={!onSelect}
                className={cx(
                  "group grid w-full grid-cols-[2.6rem_1fr_4.4rem] items-center gap-3 rounded-lg text-left disabled:cursor-default",
                  onSelect && "hover:bg-surface-2/60",
                  highlight && highlight !== m.id && "opacity-50",
                )}
                aria-label={`${m.id} ${d.model.name[m.id]}: ${d.metric[metric]} ${fmt.pct(v)}`}
              >
                <span className="flex items-center gap-1.5 font-mono text-[12.5px] font-medium text-fg">
                  <span
                    className="h-2.5 w-2.5 rounded-[3px]"
                    style={{
                      background: isVariantB(m.id) ? seriesColor(m.id) : `repeating-linear-gradient(135deg, ${seriesColor(m.id)} 0 2px, transparent 2px 4px)`,
                      boxShadow: `inset 0 0 0 1.2px ${seriesColor(m.id)}`,
                    }}
                  />
                  {m.id}
                </span>
                <span className={cx("relative block rounded-full bg-surface-3/60", compact ? "h-2.5" : "h-3.5")}>
                  <motion.span
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      background: isVariantB(m.id)
                        ? seriesColor(m.id)
                        : `repeating-linear-gradient(135deg, ${seriesColor(m.id)} 0 3px, color-mix(in oklab, ${seriesColor(m.id)} 45%, transparent) 3px 6px)`,
                    }}
                    initial={reduced ? false : { width: 0 }}
                    whileInView={{ width: `${pct(v)}%` }}
                    animate={{ width: `${pct(v)}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: reduced ? 0 : 0.9, delay: reduced ? 0 : i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  />
                </span>
                <span className={cx("text-right text-[13px] tabular", top ? "font-semibold text-fg" : "text-fg-2")}>{fmt.pct(v)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {lo > 0 && <p className="mt-3 text-[11px] text-faint">{d.compare.axisZoom.replace("{{v}}", fmt.pct(lo, 0))}</p>}
    </div>
  );
}
