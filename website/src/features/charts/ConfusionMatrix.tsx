import { motion } from "motion/react";
import { Check, X } from "lucide-react";
import type { Confusion, Outcome } from "../../lib/data";
import { OUTCOME_COLOR } from "../../lib/colors";
import { useFormat } from "../../lib/format";
import { useI18n } from "../../i18n/useI18n";
import { cx } from "../../components/ui";

/** 2×2 confusion matrix with plain-language labels; cells are buttons. */
export function ConfusionMatrix({
  c,
  onCell,
  active,
  compact = false,
  showAbbr = false,
}: {
  c: Confusion;
  onCell?: (o: Outcome) => void;
  active?: Outcome | null;
  compact?: boolean;
  showAbbr?: boolean;
}) {
  const { d, f } = useI18n();
  const fmt = useFormat();
  const pos = c.tp + c.fn;
  const neg = c.tn + c.fp;
  const cells: { o: Outcome; n: number; of: number; good: boolean }[] = [
    { o: "tp", n: c.tp, of: pos, good: true },
    { o: "fn", n: c.fn, of: pos, good: false },
    { o: "fp", n: c.fp, of: neg, good: false },
    { o: "tn", n: c.tn, of: neg, good: true },
  ];
  return (
    <div className="grid grid-cols-[auto_1fr_1fr] gap-1.5 text-[12px]">
      <span />
      <span className="px-1 pb-1 text-center text-[11px] text-faint">
        {d.outcome.predicted}: {d.outcome.fire}
      </span>
      <span className="px-1 pb-1 text-center text-[11px] text-faint">
        {d.outcome.predicted}: {d.outcome.noFire}
      </span>
      {[0, 1].map((row) => (
        <div key={row} className="contents">
          <span className="flex items-center pr-1 text-[11px] text-faint [writing-mode:vertical-rl] rotate-180 justify-center">
            {d.outcome.actual}: {row === 0 ? d.outcome.fire : d.outcome.noFire}
          </span>
          {(row === 0 ? [cells[0], cells[1]] : [cells[2], cells[3]]).map((cell) => {
            const share = cell.of ? cell.n / cell.of : 0;
            return (
              <motion.button
                key={cell.o}
                type="button"
                whileHover={onCell ? { scale: 1.02 } : undefined}
                whileTap={onCell ? { scale: 0.98 } : undefined}
                onClick={() => onCell?.(cell.o)}
                disabled={!onCell}
                aria-pressed={active === cell.o}
                aria-label={`${d.outcome[cell.o]}: ${cell.n}`}
                className={cx(
                  "relative overflow-hidden rounded-xl border text-left transition-colors disabled:cursor-default",
                  compact ? "p-2.5" : "p-3.5",
                  active === cell.o ? "border-fg/40" : "border-line hover:border-line-2",
                )}
                style={{ background: `color-mix(in oklab, ${OUTCOME_COLOR[cell.o]} ${Math.round(8 + share * 26)}%, var(--surface))` }}
              >
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-fg-2">
                  {cell.good ? <Check size={13} className="text-ok" /> : <X size={13} className="text-bad" />}
                  {d.outcome.short[cell.o]}
                  {showAbbr && <span className="font-mono text-faint">· {d.outcome.abbr[cell.o]}</span>}
                </span>
                <span className={cx("mt-1 block font-semibold tabular tracking-tight text-fg", compact ? "text-xl" : "text-[1.7rem]")}>
                  {fmt.int(cell.n)}
                </span>
                {!compact && (
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                    {f(d.compare.confusionCell, { n: fmt.int(cell.n), pct: fmt.pct(share, 1) })}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
