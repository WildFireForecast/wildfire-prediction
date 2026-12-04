import { lazy, Suspense, useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowDown, ArrowRight, BarChart3, Compass, Database, Droplets, Flame, Leaf, Map as MapIcon, Mountain, Thermometer, Wind } from "lucide-react";
import { useData } from "../lib/DataContext";
import { FAMILIES, SIMPLE_METRICS, type MetricKey } from "../lib/data";
import { useSettings, useReducedMotion } from "../lib/settings";
import { useI18n } from "../i18n/useI18n";
import { useFormat } from "../lib/format";
import { site } from "../config/site";
import { AnimatedNumber, Container, LinkButton, Reveal, SectionHeader, Segmented } from "../components/ui";
import { ModelBars } from "../features/charts/ModelBars";
import { SCORE_STOPS } from "../lib/colors";

const HeroGlobe = lazy(() => import("../features/map/HeroGlobe").then((m) => ({ default: m.HeroGlobe })));
const PreviewMap = lazy(() => import("../features/map/PreviewMap"));

export default function Overview() {
  const { models, samples, meta, best } = useData();
  const { theme, setTourOpen } = useSettings();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const reduced = useReducedMotion();
  const [metric, setMetric] = useState<MetricKey>("roc_auc");

  const kpis = useMemo(
    () => [
      { value: models.length, format: (v: number) => fmt.int(Math.round(v)), label: d.home.kpi.models, hint: d.home.kpi.modelsHint },
      { value: new Set(models.map((m) => m.family)).size, format: (v: number) => fmt.int(Math.round(v)), label: d.home.kpi.families, hint: d.home.kpi.familiesHint },
      {
        value: meta.counts.testSamples,
        format: (v: number) => fmt.int(Math.round(v)),
        label: d.home.kpi.samples,
        hint: f(d.home.kpi.samplesHint, { pos: fmt.int(meta.counts.testPositives), neg: fmt.int(meta.counts.testNegatives) }),
      },
      {
        value: best.roc_auc.metrics.roc_auc,
        format: (v: number) => fmt.pct(v),
        label: d.home.kpi.bestAuc,
        hint: f(d.home.kpi.bestAucHint, { model: best.roc_auc.id }),
        accent: true,
      },
      {
        value: best.recall.metrics.recall,
        format: (v: number) => fmt.pct(v),
        label: d.home.kpi.bestRecall,
        hint: f(d.home.kpi.bestRecallHint, { model: best.recall.id }),
        accent: true,
      },
    ],
    [models, meta, best, d, f, fmt],
  );

  const title = (
    <h1 className="display text-[clamp(2.7rem,7.4vw,6.4rem)]">
      <motion.span
        className="block"
        initial={reduced ? false : { opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      >
        {d.home.titleA}
      </motion.span>
      <motion.span
        className="text-gradient-fire block pb-2"
        initial={reduced ? false : { opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
      >
        {d.home.titleB}
      </motion.span>
    </h1>
  );

  return (
    <>
      {/* ================= HERO ================= */}
      <section className="grain relative isolate -mt-[var(--nav-h)] flex min-h-[100svh] items-center overflow-hidden pt-[var(--nav-h)]">
        <div className="absolute inset-0 -z-10 md:left-[22%]">
          <Suspense fallback={null}>
            <HeroGlobe samples={samples} model={site.defaultModel} theme={theme} />
          </Suspense>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "linear-gradient(90deg, var(--bg) 0%, color-mix(in oklab, var(--bg) 92%, transparent) 30%, color-mix(in oklab, var(--bg) 30%, transparent) 58%, transparent 75%), linear-gradient(0deg, var(--bg) 0%, transparent 22%)",
          }}
        />
        <Container wide className="relative py-20">
          <div className="max-w-[720px]">
            <motion.div
              className="eyebrow mb-6 flex items-center gap-2"
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8 }}
            >
              <span className="relative flex h-2 w-2">
                <span className="pulse-ring absolute inset-0 rounded-full bg-fire" />
                <span className="relative h-2 w-2 rounded-full bg-fire" />
              </span>
              {d.home.eyebrow}
            </motion.div>
            {title}
            <motion.p
              className="mt-7 max-w-[560px] text-[clamp(1rem,1.4vw,1.2rem)] leading-relaxed text-fg-2"
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.3 }}
            >
              {d.home.lead}
            </motion.p>
            <motion.div
              className="mt-9 flex flex-wrap items-center gap-3"
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.45 }}
            >
              <LinkButton to="/map" variant="primary" size="lg">
                <MapIcon size={17} /> {d.home.ctaMap}
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </LinkButton>
              <LinkButton to="/compare" size="lg">
                <BarChart3 size={17} /> {d.home.ctaCompare}
              </LinkButton>
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                className="ml-1 inline-flex h-12 items-center gap-2 rounded-full px-3 text-[14px] text-muted transition-colors hover:text-fg"
              >
                <Compass size={16} /> {d.tour.start}
              </button>
            </motion.div>
          </div>
        </Container>

        <div className="absolute bottom-6 right-5 hidden max-w-[300px] text-right sm:block md:right-8">
          <div className="glass inline-block rounded-xl px-3 py-2 text-left">
            <div className="flex items-center gap-2 text-[11.5px] text-fg-2">
              <span className="h-1.5 w-16 rounded-full" style={{ background: `linear-gradient(90deg, ${SCORE_STOPS.map(([p, c]) => `${c} ${p * 100}%`).join(",")})` }} />
              {f(d.home.globeCaption, { model: site.defaultModel })}
            </div>
            <div className="mt-1 text-[10.5px] text-faint">{d.home.globeNote}</div>
          </div>
        </div>
        <a href="#kpis" className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-faint md:flex">
          {d.home.scroll}
          <motion.span animate={reduced ? undefined : { y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
            <ArrowDown size={15} />
          </motion.span>
        </a>
      </section>

      {/* ================= KPIs ================= */}
      <section id="kpis" className="relative border-y border-line bg-bg-2/60 py-20 md:py-28">
        <Container>
          <SectionHeader eyebrow="01" title={d.home.kpiTitle} lead={d.home.kpiLead} />
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-5">
            {kpis.map((k, i) => (
              <Reveal key={k.label} delay={i * 0.06} className={i === 4 ? "col-span-2 lg:col-span-1" : ""}>
                <div className="flex h-full flex-col bg-surface p-6 md:p-7">
                  <AnimatedNumber
                    value={k.value}
                    format={k.format}
                    className={`text-[clamp(2.1rem,3.6vw,3.1rem)] font-semibold leading-none tracking-[-0.04em] tabular ${k.accent ? "text-gradient-fire" : "text-fg"}`}
                  />
                  <div className="mt-4 text-[14px] font-medium text-fg">{k.label}</div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{k.hint}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* ================= PROBLEM ================= */}
      <section className="py-24 md:py-32">
        <Container className="grid items-center gap-14 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <Reveal>
              <div className="eyebrow mb-4">02 · {d.home.problemEyebrow}</div>
              <h2 className="text-[clamp(2rem,4.4vw,3.6rem)] font-semibold leading-[1.02] tracking-[-0.035em]">{d.home.problemTitle}</h2>
              <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-muted">{d.home.problemBody}</p>
            </Reveal>
            <ul className="mt-8 space-y-3">
              {d.home.problemPoints.map((p, i) => (
                <Reveal key={p} delay={0.1 + i * 0.08}>
                  <li className="flex items-start gap-3 text-[15px] text-fg-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fire" />
                    {p}
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>
          <Reveal delay={0.15}>
            <FactorsGraphic />
          </Reveal>
        </Container>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section className="border-t border-line py-24 md:py-32">
        <Container>
          <SectionHeader eyebrow={`03 · ${d.home.howEyebrow}`} title={d.home.howTitle} />
          <ol className="relative grid gap-5 md:grid-cols-3">
            <div aria-hidden="true" className="absolute left-0 right-0 top-[38px] hidden h-px bg-gradient-to-r from-transparent via-line-2 to-transparent md:block" />
            {d.home.how.map((s, i) => {
              const Icon = [Database, Flame, MapIcon][i];
              return (
                <Reveal key={s.title} delay={i * 0.1}>
                  <li className="panel relative h-full p-7">
                    <div className="mb-6 flex items-center gap-3">
                      <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-line-2 bg-surface-2 text-fire-ink">
                        <Icon size={20} />
                      </span>
                      <span className="font-mono text-[12px] text-faint">0{i + 1}</span>
                    </div>
                    <h3 className="text-lg font-semibold tracking-tight">{s.title}</h3>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{s.body}</p>
                  </li>
                </Reveal>
              );
            })}
          </ol>
        </Container>
      </section>

      {/* ================= PREVIEW ================= */}
      <section className="border-t border-line bg-bg-2/60 py-24 md:py-32">
        <Container>
          <SectionHeader eyebrow={`04 · ${d.home.previewEyebrow}`} title={d.home.previewMapTitle} lead={d.home.previewMapBody} />
          <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
            <Reveal>
              <div className="panel relative h-[460px] overflow-hidden md:h-[540px]">
                <Suspense fallback={<div className="skeleton absolute inset-3" />}>
                  <PreviewMap />
                </Suspense>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-[var(--bg)] via-[color-mix(in_oklab,var(--bg)_60%,transparent)] to-transparent p-5 pt-16">
                  <span className="text-[12px] text-muted">{d.map.disclaimerShort}</span>
                  <LinkButton to="/map" variant="primary" size="sm" className="pointer-events-auto">
                    {d.home.previewMapCta} <ArrowRight size={14} />
                  </LinkButton>
                </div>
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="panel flex h-full flex-col p-6 md:p-7">
                <h3 className="text-xl font-semibold tracking-tight">{d.home.previewCompareTitle}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{d.home.previewCompareBody}</p>
                <Segmented
                  className="mt-5 self-start"
                  size="sm"
                  label={d.compare.metricSelect}
                  value={metric}
                  onChange={setMetric}
                  options={SIMPLE_METRICS.map((m) => ({ value: m, label: d.metric[m] }))}
                />
                <p className="mt-3 text-[12.5px] text-muted">{d.metric.plain[metric]}</p>
                <div className="mt-5 flex-1">
                  <ModelBars models={[...models].sort((a, b) => b.metrics[metric] - a.metrics[metric])} metric={metric} compact />
                </div>
                <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] text-muted">
                  {FAMILIES.map((fam) => (
                    <span key={fam} className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-sm" style={{ background: `var(--s-${fam})` }} />
                      {d.model.family[fam]}
                    </span>
                  ))}
                </div>
                <LinkButton to="/compare" className="mt-6 self-start" size="sm">
                  {d.home.previewCompareCta} <ArrowRight size={14} />
                </LinkButton>
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      {/* ================= CLOSING ================= */}
      <section className="relative overflow-hidden py-28 md:py-40">
        <div aria-hidden="true" className="dot-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
        <Container className="relative text-center">
          <Reveal>
            <h2 className="display mx-auto max-w-3xl text-[clamp(2.2rem,5vw,4.2rem)]">{d.home.closingTitle}</h2>
            <p className="mx-auto mt-5 max-w-xl text-[16px] text-muted">{d.home.closingBody}</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <LinkButton to="/method" variant="primary" size="lg">
                {d.home.closingCta} <ArrowRight size={16} />
              </LinkButton>
              <LinkButton to="/about" size="lg">
                {d.nav.about}
              </LinkButton>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}

/** Abstract-but-honest visual: the factor groups that enter the models. */
function FactorsGraphic() {
  const { d } = useI18n();
  const reduced = useReducedMotion();
  const items = [
    { icon: Thermometer, label: d.explorer.series.t2m, angle: -90 },
    { icon: Droplets, label: d.explorer.series.tp, angle: -18 },
    { icon: Wind, label: d.explorer.series.wind_speed, angle: 54 },
    { icon: Leaf, label: d.explorer.series.ndvi, angle: 126 },
    { icon: Mountain, label: d.method.featureGroups.terrain, angle: 198 },
  ];
  return (
    <div className="panel relative mx-auto aspect-square w-full max-w-[460px] overflow-hidden">
      <div aria-hidden="true" className="dot-grid absolute inset-0 opacity-70" />
      <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {[150, 108, 66].map((r) => (
          <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="var(--line-2)" strokeDasharray="2 5" />
        ))}
        {items.map((it, i) => {
          const a = (it.angle * Math.PI) / 180;
          return (
            <motion.line
              key={i}
              x1={200}
              y1={200}
              x2={200 + Math.cos(a) * 150}
              y2={200 + Math.sin(a) * 150}
              stroke="url(#lg)"
              strokeWidth={1.4}
              initial={reduced ? false : { pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.2, delay: 0.2 + i * 0.12 }}
            />
          );
        })}
        <defs>
          <linearGradient id="lg">
            <stop offset="0" stopColor="var(--fire)" />
            <stop offset="1" stopColor="var(--fire)" stopOpacity="0.1" />
          </linearGradient>
          <radialGradient id="core">
            <stop offset="0" stopColor="var(--fire)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--fire)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="200" r="70" fill="url(#core)" />
      </svg>
      <div className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-fire/40 bg-surface text-fire-ink shadow-[0_0_60px_-10px_var(--glow)]">
        <Flame size={30} />
      </div>
      {items.map((it, i) => {
        const a = (it.angle * Math.PI) / 180;
        const Icon = it.icon;
        return (
          <div
            key={i}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5"
            style={{ left: `${50 + Math.cos(a) * 37.5}%`, top: `${50 + Math.sin(a) * 37.5}%` }}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line-2 bg-surface-2 text-fg-2">
              <Icon size={18} />
            </span>
            <span className="max-w-[110px] text-center text-[11px] leading-tight text-muted">{it.label}</span>
          </div>
        );
      })}
    </div>
  );
}
