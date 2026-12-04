import { Fragment, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, BarChart3, BrainCircuit, CheckCircle2, Database, Filter, FlaskConical, GitBranch, Layers, Lock, Map as MapIcon, Target } from "lucide-react";
import { useData } from "../lib/DataContext";
import { useSettings, useReducedMotion } from "../lib/settings";
import { useI18n } from "../i18n/useI18n";
import { useFormat } from "../lib/format";
import { Badge, Container, Reveal, SectionHeader, cx } from "../components/ui";
import type { Family } from "../lib/data";

const STEP_ICONS = [Database, Filter, GitBranch, BrainCircuit, FlaskConical, Target, MapIcon];

export default function MethodPage() {
  const { d } = useI18n();
  const { detail } = useSettings();
  const sci = detail === "scientific";
  return (
    <div className="pb-10">
      <Container className="pb-6 pt-14 md:pt-20">
        <Reveal>
          <div className="eyebrow mb-4">Mesogeos → {d.common.models} → {d.map.title}</div>
          <h1 className="display text-[clamp(2.4rem,5.4vw,4.6rem)]">{d.method.title}</h1>
          <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-muted">{d.method.lead}</p>
        </Reveal>
      </Container>
      <Pipeline />
      <SplitTimeline />
      <WindowGraphic />
      <Architectures />
      {sci && <Features />}
      <Leakage />
      <Limitations />
    </div>
  );
}

/* ================================================================== */
function Pipeline() {
  const { d } = useI18n();
  const [active, setActive] = useState(0);
  const step = d.method.steps[active];
  return (
    <Container className="py-14">
      <SectionHeader title={d.method.pipelineTitle} lead={d.method.pipelineLead} />
      <div className="panel overflow-hidden">
        <ol className="thin-scroll relative flex overflow-x-auto border-b border-line" role="tablist" aria-label={d.method.pipelineTitle}>
          {d.method.steps.map((s, i) => {
            const Icon = STEP_ICONS[i];
            const on = i === active;
            return (
              <li key={s.key} className="relative min-w-[150px] flex-1">
                <button
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="pipeline-panel"
                  id={`step-${i}`}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight") setActive((a) => Math.min(a + 1, d.method.steps.length - 1));
                    if (e.key === "ArrowLeft") setActive((a) => Math.max(a - 1, 0));
                  }}
                  className={cx("group flex h-full w-full flex-col items-start gap-3 px-5 py-5 text-left transition-colors", on ? "bg-surface-2" : "hover:bg-surface-2/50")}
                >
                  <span className="flex w-full items-center gap-2">
                    <span
                      className={cx(
                        "flex h-9 w-9 items-center justify-center rounded-xl border transition-colors",
                        on ? "border-fire bg-fire text-white" : i < active ? "border-fire/40 text-fire-ink" : "border-line-2 text-muted",
                      )}
                    >
                      <Icon size={16} />
                    </span>
                    {i < d.method.steps.length - 1 && (
                      <span className={cx("h-px flex-1 transition-colors", i < active ? "bg-fire/60" : "bg-line-2")} aria-hidden="true" />
                    )}
                  </span>
                  <span>
                    <span className="block font-mono text-[10.5px] text-faint">0{i + 1}</span>
                    <span className={cx("block text-[13.5px] font-medium", on ? "text-fg" : "text-fg-2")}>{s.title}</span>
                    <span className="block text-[11.5px] text-muted">{s.short}</span>
                  </span>
                </button>
                {on && <motion.span layoutId="pipe-ind" className="absolute inset-x-0 bottom-0 h-0.5 bg-fire" />}
              </li>
            );
          })}
        </ol>
        <div id="pipeline-panel" role="tabpanel" aria-labelledby={`step-${active}`} className="min-h-[170px] p-6 md:p-8">
          <AnimatePresence mode="wait">
            <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="max-w-3xl">
              <h3 className="text-xl font-semibold tracking-tight">{step.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{step.body}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </Container>
  );
}

/* ================================================================== */
function SplitTimeline() {
  const { meta } = useData();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const reduced = useReducedMotion();
  const parts = [
    { key: "train" as const, from: 2006, to: 2019, color: "var(--s-logistic)" },
    { key: "validation" as const, from: 2020, to: 2020, color: "var(--amber)" },
    { key: "test" as const, from: 2021, to: 2022, color: "var(--fire)" },
  ];
  return (
    <Container className="py-14">
      <SectionHeader title={d.method.splitTitle} lead={d.method.splitLead} />
      <div className="panel p-6 md:p-8">
        <div className="thin-scroll overflow-x-auto pb-2">
          <div className="min-w-[680px]">
            <div className="flex gap-1">
              {parts.map((p, i) => {
                const n = p.to - p.from + 1;
                const c = meta.counts.split[p.key];
                return (
                  <motion.div
                    key={p.key}
                    className="relative overflow-hidden rounded-xl p-4"
                    style={{ transformOrigin: "left", flex: n, minWidth: 150, background: `color-mix(in oklab, ${p.color} 16%, var(--surface))`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${p.color} 45%, transparent)` }}
                    initial={reduced ? false : { opacity: 0, scaleX: 0.6 }}
                    whileInView={{ opacity: 1, scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: i * 0.15, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="text-[11px] font-medium uppercase tracking-wider" style={{ color: p.color }}>
                      {d.method.splitLabels[p.key]}
                    </div>
                    <div className="mt-1 text-xl font-semibold tracking-tight">{p.from === p.to ? p.from : `${p.from}–${p.to}`}</div>
                    <div className="mt-1 text-[12px] leading-snug tabular text-muted">
                      {f(d.method.splitCounts, { total: fmt.int(c.total), pos: fmt.int(c.positive), neg: fmt.int(c.negative) })
                        .split(" · ")
                        .map((line) => (
                          <div key={line}>{line}</div>
                        ))}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="mt-6 grid gap-6 border-t border-line pt-6 md:grid-cols-[1fr_auto]">
          <p className="max-w-3xl text-[14.5px] leading-relaxed text-muted">{d.method.splitWhy}</p>
          <div className="flex items-center gap-2 self-start rounded-xl border border-line bg-surface-2/50 px-4 py-3 text-[12.5px] text-fg-2">
            <Lock size={15} className="shrink-0 text-fire-ink" />
            <span className="max-w-[16rem]">
              {f(d.method.splitExcluded, {
                n: fmt.int(meta.counts.excludedBoundary),
                before: fmt.int(meta.counts.beforeTemporalCleaning),
                after: fmt.int(meta.counts.afterTemporalCleaning),
              })}
            </span>
          </div>
        </div>
      </div>
    </Container>
  );
}

/* ================================================================== */
function WindowGraphic() {
  const { d } = useI18n();
  const reduced = useReducedMotion();
  const days = Array.from({ length: 60 }, (_, i) => i);
  return (
    <Container className="py-14">
      <SectionHeader title={d.method.windowTitle} lead={d.method.windowLead} />
      <div className="panel p-6 md:p-8">
        <div className="flex items-end gap-[3px]" role="img" aria-label={`${d.method.windowInput}; ${d.method.windowTarget}`}>
          {days.map((i) => {
            const target = i === 59;
            return (
              <motion.span
                key={i}
                className={cx("flex-1 rounded-[3px]", target ? "bg-fire" : "bg-info/60")}
                style={{ height: target ? 64 : 22 + 18 * Math.abs(Math.sin(i * 0.37)) }}
                initial={reduced ? false : { scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.012 }}
              />
            );
          })}
        </div>
        <div className="mt-3 flex justify-between gap-4 text-[12px]">
          <span className="flex items-center gap-2 text-fg-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-info/60" />
            {d.method.windowInput}
          </span>
          <span className="flex items-center gap-2 text-fg-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-fire" />
            {d.method.windowTarget}
          </span>
        </div>
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-[color-mix(in_oklab,var(--amber)_40%,transparent)] bg-[color-mix(in_oklab,var(--amber)_9%,transparent)] p-4 text-[13.5px] leading-relaxed text-fg-2">
          <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber" />
          <span>
            <Badge tone="neutral" className="mb-1.5 mr-2">
              {d.common.notVerified}
            </Badge>
            {d.method.windowCaveat}
          </span>
        </div>
        <p className="mt-5 text-[13.5px] leading-relaxed text-muted">{d.method.windowModels}</p>
        <div className="mt-6 grid gap-4 border-t border-line pt-6 md:grid-cols-2">
          <div>
            <div className="eyebrow mb-2">{d.method.intendedTitle}</div>
            <p className="text-[13.5px] leading-relaxed text-fg-2">{d.method.intendedModel}</p>
          </div>
          <p className="self-end text-[13.5px] leading-relaxed text-muted">{d.method.intendedUse}</p>
        </div>
      </div>
    </Container>
  );
}

/* ================================================================== */
function ArchViz({ family }: { family: Family }) {
  const reduced = useReducedMotion();
  const anim = (delay: number) =>
    reduced ? {} : { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true }, transition: { duration: 0.6, delay } };
  const col = `var(--s-${family})`;
  if (family === "logistic") {
    return (
      <svg viewBox="0 0 260 150" className="w-full" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <motion.g key={i} {...anim(i * 0.08)}>
            <circle cx={30} cy={20 + i * 27} r={7} fill="var(--surface-3)" stroke="var(--line-2)" />
            <line x1={37} y1={20 + i * 27} x2={140} y2={75} stroke={col} strokeOpacity={0.3 + i * 0.13} strokeWidth={1 + (i % 3)} />
          </motion.g>
        ))}
        <circle cx={150} cy={75} r={14} fill="var(--surface-2)" stroke={col} strokeWidth={2} />
        <text x={150} y={80} textAnchor="middle" fontSize={14} fill="var(--fg)">
          Σ
        </text>
        <path d="M176 110 C 196 110, 200 40, 236 40" fill="none" stroke={col} strokeWidth={2.4} />
        <line x1={170} y1={75} x2={180} y2={75} stroke="var(--line-2)" />
        <text x={236} y={128} textAnchor="end" fontSize={10} fill="var(--faint)">
          σ → 0…1
        </text>
      </svg>
    );
  }
  if (family === "xgboost") {
    const tree = (x: number, s: number, k: number) => (
      <motion.g key={k} {...anim(k * 0.12)}>
        <line x1={x} y1={30} x2={x - 22 * s} y2={70} stroke="var(--line-2)" />
        <line x1={x} y1={30} x2={x + 22 * s} y2={70} stroke="var(--line-2)" />
        <line x1={x - 22 * s} y1={70} x2={x - 34 * s} y2={110} stroke="var(--line-2)" />
        <line x1={x - 22 * s} y1={70} x2={x - 10 * s} y2={110} stroke="var(--line-2)" />
        <line x1={x + 22 * s} y1={70} x2={x + 32 * s} y2={110} stroke="var(--line-2)" />
        <circle cx={x} cy={30} r={7} fill={col} />
        <circle cx={x - 22 * s} cy={70} r={6} fill="var(--surface-3)" stroke={col} />
        <circle cx={x + 22 * s} cy={70} r={6} fill="var(--surface-3)" stroke={col} />
        {[x - 34 * s, x - 10 * s, x + 32 * s].map((lx, j) => (
          <rect key={j} x={lx - 5} y={106} width={10} height={10} rx={2} fill={col} opacity={0.4 + j * 0.2} />
        ))}
      </motion.g>
    );
    return (
      <svg viewBox="0 0 260 150" className="w-full" aria-hidden="true">
        {tree(45, 0.9, 0)}
        <text x={92} y={78} fontSize={16} fill="var(--faint)">
          +
        </text>
        {tree(140, 0.9, 1)}
        <text x={186} y={78} fontSize={16} fill="var(--faint)">
          + …
        </text>
        <text x={130} y={140} textAnchor="middle" fontSize={10} fill="var(--faint)">
          300 ×
        </text>
      </svg>
    );
  }
  if (family === "lstm") {
    return (
      <svg viewBox="0 0 260 150" className="w-full" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => {
          const x = 26 + i * 50;
          return (
            <motion.g key={i} {...anim(i * 0.1)}>
              <rect x={x - 16} y={50} width={32} height={32} rx={8} fill="var(--surface-2)" stroke={col} strokeWidth={1.6} />
              <line x1={x} y1={112} x2={x} y2={84} stroke="var(--line-2)" markerEnd="" />
              <circle cx={x} cy={118} r={5} fill="var(--info)" opacity={0.7} />
              {i < 4 && <path d={`M${x + 16} 66 H ${x + 34}`} stroke={col} strokeWidth={2} />}
              <text x={x} y={140} textAnchor="middle" fontSize={9} fill="var(--faint)">
                {i === 3 ? "…" : i === 4 ? "t58" : `t${i}`}
              </text>
            </motion.g>
          );
        })}
        <path d="M226 50 V 22" stroke="var(--fire)" strokeWidth={2} />
        <circle cx={226} cy={16} r={6} fill="var(--fire)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 260 150" className="w-full" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const x = 24 + i * 42;
        return (
          <motion.g key={i} {...anim(i * 0.06)}>
            <rect x={x - 12} y={100} width={24} height={24} rx={6} fill="var(--surface-2)" stroke={col} />
            <circle cx={x} cy={136} r={0} />
          </motion.g>
        );
      })}
      {[0, 1, 2, 3, 4, 5].flatMap((i) =>
        [0, 1, 2, 3, 4, 5].map((j) => (
          <motion.path
            key={`${i}-${j}`}
            d={`M ${24 + i * 42} 100 Q ${(24 + i * 42 + 24 + j * 42) / 2} ${40 - Math.abs(i - j) * 4} ${24 + j * 42} 100`}
            fill="none"
            stroke={col}
            strokeOpacity={i === j ? 0 : 0.08 + ((i * 7 + j * 3) % 5) * 0.06}
            {...anim(0.3 + i * 0.03)}
          />
        )),
      )}
      <text x={130} y={22} textAnchor="middle" fontSize={10} fill="var(--faint)">
        attention (59 × 59)
      </text>
    </svg>
  );
}

function Architectures() {
  const { d } = useI18n();
  const { detail } = useSettings();
  const fams: Family[] = ["logistic", "xgboost", "lstm", "transformer"];
  return (
    <Container className="py-14">
      <SectionHeader title={d.method.archTitle} lead={d.method.archLead} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {fams.map((fam, i) => (
          <Reveal key={fam} delay={i * 0.06}>
            <article className="panel flex h-full flex-col p-5">
              <div className="mb-4 rounded-xl border border-line bg-surface-2/40 p-3">
                <ArchViz family={fam} />
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `var(--s-${fam})` }} />
                <h3 className="text-[16px] font-semibold tracking-tight">{d.method.arch[fam].title}</h3>
                <span className="ml-auto font-mono text-[11px] text-faint">{i + 1}A · {i + 1}B</span>
              </div>
              <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-muted">{d.method.arch[fam].body}</p>
              {detail === "scientific" && <p className="mt-3 border-t border-line pt-3 font-mono text-[11px] leading-relaxed text-fg-2">{d.method.arch[fam].tech}</p>}
            </article>
          </Reveal>
        ))}
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {[
          { t: d.method.lstTitle, b: d.method.lstBody, icon: Layers },
          { t: d.method.feTitle, b: d.method.feBody, icon: BarChart3 },
          { t: d.method.tuningTitle, b: d.method.tuningBody, icon: FlaskConical },
        ].map((x) => (
          <Reveal key={x.t}>
            <div className="h-full rounded-2xl border border-line p-5">
              <x.icon size={18} className="text-fire-ink" />
              <h3 className="mt-3 text-[15px] font-semibold">{x.t}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{x.b}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </Container>
  );
}

/* ================================================================== */
function Features() {
  const { models } = useData();
  const { d } = useI18n();
  const groups: Record<keyof typeof d.method.featureGroups, string[]> = {
    weather: ["t2m", "d2m", "rh", "tp", "wind_speed", "wind_direction", "sp", "ssrd"],
    vegetation: ["ndvi", "lai", "smi"],
    terrain: ["dem", "slope", "aspect", "curvature"],
    landcover: ["lc_agriculture", "lc_forest", "lc_grassland", "lc_settlement", "lc_shrubland", "lc_sparse_vegetation", "lc_water_bodies", "lc_wetland"],
    human: ["population", "roads_distance"],
    lst: ["lst_day", "lst_night"],
    engineered: models.find((m) => m.id === "2B")!.features.slice(27),
  };
  // sanity: all 27 base features are covered
  return (
    <Container className="py-14">
      <SectionHeader title={d.method.featuresTitle} lead={d.method.featuresLead} />
      <p className="-mt-4 mb-6 max-w-3xl text-[13px] leading-relaxed text-faint">{d.method.featureNote}</p>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(groups) as (keyof typeof groups)[]).map((g) => (
          <div key={g} className={cx("rounded-2xl border border-line p-5", g === "engineered" && "md:col-span-2 lg:col-span-3", g === "lst" && "border-amber/40")}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-semibold">{d.method.featureGroups[g]}</h3>
              <span className="font-mono text-[11px] text-faint">{groups[g].length}</span>
            </div>
            <dl className={cx("grid gap-y-2", g === "engineered" ? "gap-x-8 md:grid-cols-2" : "grid-cols-[max-content_minmax(0,1fr)] gap-x-3")}>
              {groups[g].map((f) => {
                const term = (
                  <dt>
                    <code className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] text-fg-2">{f}</code>
                  </dt>
                );
                const desc = <dd className="min-w-0 hyphens-auto break-words text-[12.5px] leading-snug text-muted">{(d.method.featureDesc as Record<string, string>)[f] ?? ""}</dd>;
                return g === "engineered" ? (
                  <div key={f} className="grid grid-cols-[9.5rem_minmax(0,1fr)] items-baseline gap-x-3">
                    {term}
                    {desc}
                  </div>
                ) : (
                  <Fragment key={f}>
                    {term}
                    {desc}
                  </Fragment>
                );
              })}
            </dl>
          </div>
        ))}
      </div>
    </Container>
  );
}

/* ================================================================== */
function Leakage() {
  const { d } = useI18n();
  return (
    <Container className="py-14">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <SectionHeader title={d.method.leakageTitle} className="!mb-4" />
          <Reveal>
            <div className="panel p-6">
              <h3 className="text-[15px] font-semibold">{d.method.finalTitle}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{d.method.finalBody}</p>
            </div>
          </Reveal>
        </div>
        <ul className="grid gap-2.5">
          {d.method.leakagePoints.map((p, i) => (
            <Reveal key={p} delay={i * 0.05}>
              <li className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4 text-[14px] text-fg-2">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-ok" />
                {p}
              </li>
            </Reveal>
          ))}
        </ul>
      </div>
    </Container>
  );
}

function Limitations() {
  const { d } = useI18n();
  return (
    <Container className="py-14">
      <SectionHeader title={d.method.limitsTitle} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {d.method.limits.map((l, i) => (
          <Reveal key={l.title} delay={i * 0.05}>
            <div className="h-full rounded-2xl border border-line p-5">
              <div className="flex items-center gap-2">
                <AlertTriangle size={15} className="text-amber" />
                <h3 className="text-[14.5px] font-semibold">{l.title}</h3>
              </div>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{l.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </Container>
  );
}
