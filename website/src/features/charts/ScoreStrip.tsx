import { motion } from "motion/react";
import { MODEL_IDS, type ModelId, type Samples } from "../../lib/data";
import { scoreColor } from "../../lib/colors";
import { useFormat } from "../../lib/format";
import { useI18n } from "../../i18n/useI18n";
import { useReducedMotion } from "../../lib/settings";
import { cx } from "../../components/ui";
import { Check, X } from "lucide-react";

/** All eight model scores for one sample on a 0–1 axis with the 0.5 threshold. */
export function ScoreStrip({ samples, index, active }: { samples: Samples; index: number; active?: ModelId }) {
  const fmt = useFormat();
  const { d } = useI18n();
  const reduced = useReducedMotion();
  const label = samples.label[index];
  return (
    <ul className="flex flex-col gap-1.5">
      {MODEL_IDS.map((id) => {
        const s = samples.scores[id][index];
        const correct = (s >= 0.5 ? 1 : 0) === label;
        return (
          <li key={id} className={cx("grid grid-cols-[2.2rem_1fr_3.2rem_1rem] items-center gap-2.5", active && active !== id && "opacity-70")}>
            <span className={cx("font-mono text-[12px]", active === id ? "font-semibold text-fg" : "text-fg-2")}>{id}</span>
            <span className="relative h-2 rounded-full bg-surface-3">
              <span className="absolute inset-y-[-3px] left-1/2 w-px bg-fg/40" aria-hidden="true" />
              <motion.span
                className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface"
                style={{ background: scoreColor(s) }}
                initial={reduced ? false : { left: "0%" }}
                animate={{ left: `${s * 100}%` }}
                transition={{ duration: reduced ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </span>
            <span className="text-right text-[12px] tabular text-fg">{fmt.score(s)}</span>
            {correct ? (
              <Check size={14} className="text-ok" aria-label={d.outcome.correct} />
            ) : (
              <X size={14} className="text-bad" aria-label={d.outcome.wrong} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
