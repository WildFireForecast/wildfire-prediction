import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "motion/react";
import { ArrowDownUp, ArrowUpRight, Award, Dices, FlaskConical, Search, ShieldCheck, Target, TriangleAlert } from "lucide-react";
import { useData } from "../lib/DataContext";
import {
  FAMILIES,
  METRIC_KEYS,
  MODEL_IDS,
  SIMPLE_METRICS,
  fetchJson,
  isVariantB,
  outcomeOf,
  seriesColor,
  useAsync,
  type Curves,
  type MetricKey,
  type ModelId,
  type Outcome,
} from "../lib/data";
import { confusionAt, metricsFrom } from "../lib/metrics";
import { useSettings } from "../lib/settings";
import { useI18n } from "../i18n/useI18n";
import { useFormat } from "../lib/format";
import { OUTCOME_COLOR } from "../lib/colors";
import { Badge, Button, Container, Disclosure, LinkButton, LoadingBlock, NativeSelect, Reveal, SectionHeader, cx } from "../components/ui";
import { ModelBars } from "../features/charts/ModelBars";
import { CurveChart } from "../features/charts/CurveChart";
import { ConfusionMatrix } from "../features/charts/ConfusionMatrix";
import { SampleDetail } from "../features/explorer/SampleDetail";

function ModelChip({ id, on, onClick }: { id: ModelId; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[12.5px] transition-colors",
        on ? "border-line-2 bg-surface-2 text-fg" : "border-line text-faint hover:text-fg-2",
      )}
    >
      <span
        className="h-2.5 w-2.5 rounded-[3px]"
        style={{
          background: on ? (isVariantB(id) ? seriesColor(id) : `repeating-linear-gradient(135deg, ${seriesColor(id)} 0 2px, transparent 2px 4px)`) : "transparent",
          boxShadow: `inset 0 0 0 1.2px ${seriesColor(id)}`,
        }}
      />
      {id}
    </button>
  );
}

export default function ComparePage() {
  const { models, best, byId } = useData();
  const { detail, setDetail } = useSettings();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const sci = detail === "scientific";
  const [params] = useSearchParams();

  // Scroll to #explorer when deep-linked from the map.
  useEffect(() => {
    if (params.get("sample")) {
      const t = setTimeout(() => document.getElementById("explorer")?.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
      return () => clearTimeout(t);
    }
  }, [params]);

  const highlights: { key: string; label: string; id: ModelId; value: string; icon: typeof Award }[] = [
    { key: "roc_auc", label: d.compare.highlight.roc_auc, id: best.roc_auc.id, value: fmt.pct(best.roc_auc.metrics.roc_auc), icon: Award },
    { key: "recall", label: d.compare.highlight.recall, id: best.recall.id, value: fmt.pct(best.recall.metrics.recall), icon: Target },
    { key: "accuracy", label: d.compare.highlight.accuracy, id: best.accuracy.id, value: fmt.pct(best.accuracy.metrics.accuracy), icon: ShieldCheck },
    { key: "f1", label: d.compare.highlight.f1, id: best.f1.id, value: fmt.pct(best.f1.metrics.f1), icon: Award },
    { key: "fp", label: d.compare.highlight.fewestFp, id: best.fewestFp.id, value: f(d.compare.fpValue, { n: best.fewestFp.confusion.fp }), icon: TriangleAlert },
    { key: "fn", label: d.compare.highlight.fewestFn, id: best.fewestFn.id, value: f(d.compare.fnValue, { n: best.fewestFn.confusion.fn }), icon: Target },
  ];

  return (
    <div className="pb-10">
      <Container className="pb-6 pt-14 md:pt-20">
        <Reveal>
          <div className="eyebrow mb-4">{d.common.official} · 2021–2022 · n = {fmt.int(models[0].samples)}</div>
          <h1 className="display text-[clamp(2.4rem,5.4vw,4.6rem)]">{d.compare.title}</h1>
          <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-muted">{d.compare.lead}</p>
          <p className="mt-3 text-[13px] text-faint">{sci ? d.common.scientificHint : d.common.simpleHint}</p>
        </Reveal>
      </Container>

      {/* Highlights */}
      <Container className="py-10">
        <SectionHeader title={d.compare.highlightsTitle} lead={d.compare.highlightsLead} />
        <div data-tour="compare-highlights" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {highlights.map((h, i) => {
            const Icon = h.icon;
            return (
              <Reveal key={h.key} delay={i * 0.05}>
                <div className="panel group relative h-full overflow-hidden p-5">
                  <div
                    aria-hidden="true"
                    className="absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-2xl transition-opacity group-hover:opacity-35"
                    style={{ background: seriesColor(h.id) }}
                  />
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[12.5px] text-muted">
                      <Icon size={15} className="text-fire-ink" /> {h.label}
                    </span>
                    <span className="font-mono text-[12px] text-faint">{d.model.familyShort[byId[h.id].family]}</span>
                  </div>
                  <div className="mt-4 flex items-baseline gap-3">
                    <span className="text-[2.2rem] font-semibold leading-none tracking-[-0.04em]">{h.id}</span>
                    <span className="text-[15px] font-medium tabular text-fg-2">{h.value}</span>
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">{d.model.name[h.id]}</div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </Container>

      <MetricSection />
      <ConfusionSection />
      {sci ? (
        <>
          <CurvesSection />
          <TableSection />
        </>
      ) : (
        <Container className="py-6">
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-2 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[14px] text-muted">{d.common.scientificOnly}</p>
            <Button size="sm" onClick={() => setDetail("scientific")}>
              <FlaskConical size={15} /> {d.common.showScientific}
            </Button>
          </div>
        </Container>
      )}
      <ProfilesSection />
      <HeadToHead />
      <ThresholdExplorer />
      <PredictionExplorer />
    </div>
  );
}

/* ================================================================== */
function MetricSection() {
  const { models } = useData();
  const { detail } = useSettings();
  const { d } = useI18n();
  const sci = detail === "scientific";
  const [metric, setMetric] = useState<MetricKey>("roc_auc");
  const [shown, setShown] = useState<ModelId[]>([...MODEL_IDS]);
  const metrics = sci ? METRIC_KEYS : SIMPLE_METRICS;
  useEffect(() => {
    if (!metrics.includes(metric)) setMetric("roc_auc");
  }, [metrics, metric]);
  const sorted = [...models].sort((a, b) => b.metrics[metric] - a.metrics[metric]);
  return (
    <Container className="py-14">
      <SectionHeader title={d.compare.chartTitle} lead={d.compare.chartLead} />
      <div className="panel grid gap-8 p-6 md:p-8 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="eyebrow mr-1">{d.compare.metricSelect}</span>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={d.compare.metricSelect}>
                {metrics.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={metric === m}
                    onClick={() => setMetric(m)}
                    className={cx(
                      "h-8 rounded-full border px-3 text-[12.5px] font-medium transition-colors",
                      metric === m ? "border-fire/60 bg-fire-soft text-fire-ink" : "border-line text-muted hover:text-fg",
                    )}
                  >
                    {d.metric[m]}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="eyebrow mr-2">{d.compare.toggleModels}</span>
              {MODEL_IDS.map((id) => (
                <ModelChip
                  key={id}
                  id={id}
                  on={shown.includes(id)}
                  onClick={() => setShown((s) => (s.includes(id) ? (s.length > 1 ? s.filter((x) => x !== id) : s) : [...s, id]))}
                />
              ))}
            </div>
          </div>
          <motion.div layout>
            <ModelBars models={sorted} metric={metric} shown={shown} />
          </motion.div>
          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] text-muted">
            {FAMILIES.map((fam) => (
              <span key={fam} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm" style={{ background: `var(--s-${fam})` }} />
                {d.model.family[fam]}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-sm" style={{ background: "repeating-linear-gradient(135deg, var(--muted) 0 2px, transparent 2px 4px)" }} />A
              <span className="ml-1 h-2 w-3 rounded-sm bg-muted" />B
            </span>
          </div>
        </div>
        <aside className="flex flex-col justify-between gap-6 rounded-xl border border-line bg-surface-2/50 p-5">
          <div>
            <div className="eyebrow mb-2">{d.metric[metric]}</div>
            <p className="text-[17px] font-medium leading-snug text-fg">{d.metric.plain[metric]}</p>
          </div>
          <Disclosure title={d.common.details} defaultOpen={sci}>
            {d.metric.formal[metric]}
          </Disclosure>
        </aside>
      </div>
    </Container>
  );
}

/* ================================================================== */
function ConfusionSection() {
  const { models, samples, byId } = useData();
  const { detail } = useSettings();
  const { d } = useI18n();
  const fmt = useFormat();
  const sci = detail === "scientific";
  const [model, setModel] = useState<ModelId>("3B");
  const [cell, setCell] = useState<Outcome | null>(null);
  const list = useMemo(() => {
    if (!cell) return [];
    const s = samples.scores[model];
    return samples.ids.map((_, i) => i).filter((i) => outcomeOf(samples.label[i], s[i]) === cell);
  }, [cell, model, samples]);

  return (
    <Container className="py-14">
      <SectionHeader title={d.compare.confusionTitle} lead={d.compare.confusionLead} />
      <div className="panel p-6 md:p-8">
        <div className="mb-6 flex flex-wrap gap-1.5" role="radiogroup" aria-label={d.common.model}>
          {MODEL_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={model === id}
              onClick={() => {
                setModel(id);
              }}
              className={cx(
                "h-9 rounded-full border px-3.5 font-mono text-[13px] transition-colors",
                model === id ? "border-fire/60 bg-fire-soft text-fg" : "border-line text-muted hover:text-fg",
              )}
            >
              {id}
            </button>
          ))}
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,520px)_1fr]">
          <div>
            <div className="mb-3 text-[14px] font-medium">
              {model} · {d.model.name[model]}
            </div>
            <ConfusionMatrix c={byId[model].confusion} onCell={(o) => setCell(cell === o ? null : o)} active={cell} showAbbr={sci} />
          </div>
          <div className="min-w-0">
            {cell ? (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[14px] font-medium">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: OUTCOME_COLOR[cell] }} />
                    {d.outcome[cell]} · {fmt.int(list.length)}
                  </span>
                  <LinkButton to={`/map?model=${model}&outcome=${cell}`} size="sm" variant="primary">
                    {d.compare.openInMap} <ArrowUpRight size={14} />
                  </LinkButton>
                </div>
                <ul className="thin-scroll max-h-[300px] divide-y divide-line overflow-y-auto rounded-xl border border-line">
                  {list.map((i) => (
                    <li key={i}>
                      <Link
                        to={`/compare?sample=${encodeURIComponent(samples.ids[i])}&model=${model}#explorer`}
                        onClick={() => setTimeout(() => document.getElementById("explorer")?.scrollIntoView({ behavior: "smooth" }), 50)}
                        className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-4 py-2.5 text-[12.5px] hover:bg-surface-2"
                      >
                        <span className="truncate font-mono text-muted">{samples.ids[i]}</span>
                        <span className="tabular text-fg-2">{fmt.dateShort(samples.target[i])}</span>
                        <span className="w-12 text-right tabular text-fg">{fmt.score(samples.scores[model][i])}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="flex h-full min-h-[180px] items-center justify-center rounded-xl border border-dashed border-line-2 p-6 text-center text-[13.5px] text-muted">
                {d.compare.confusionLead}
              </div>
            )}
          </div>
        </div>
        {sci && (
          <div className="mt-10 grid gap-5 border-t border-line pt-8 sm:grid-cols-2 xl:grid-cols-4">
            {models.map((m) => (
              <div key={m.id}>
                <div className="mb-2 font-mono text-[12.5px] text-fg-2">{m.id}</div>
                <ConfusionMatrix c={m.confusion} compact onCell={(o) => { setModel(m.id); setCell(o); }} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Container>
  );
}

/* ================================================================== */
function CurvesSection() {
  const { models, meta } = useData();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const curves = useAsync(() => fetchJson<Curves>("curves.json"), []);
  const [shown, setShown] = useState<ModelId[]>(["1B", "2B", "3B", "4B"]);
  const posShare = meta.counts.testPositives / meta.counts.testSamples;
  return (
    <Container className="py-14">
      <SectionHeader title={d.compare.curvesTitle} lead={d.compare.curvesLead} />
      <div className="panel p-6 md:p-8">
        <div className="mb-6 flex flex-wrap items-center gap-1.5">
          <span className="eyebrow mr-2">{d.compare.toggleModels}</span>
          {MODEL_IDS.map((id) => (
            <ModelChip key={id} id={id} on={shown.includes(id)} onClick={() => setShown((s) => (s.includes(id) ? (s.length > 1 ? s.filter((x) => x !== id) : s) : [...s, id]))} />
          ))}
        </div>
        {curves.status === "loading" && <LoadingBlock />}
        {curves.status === "error" && <p className="text-bad">{d.common.errorTitle}</p>}
        {curves.status === "ready" && (
          <div className="grid gap-8 lg:grid-cols-2">
            <figure>
              <figcaption className="mb-2 text-[14px] font-medium">{d.compare.roc}</figcaption>
              <CurveChart curves={curves.data} kind="roc" models={models} shown={shown} xLabel={d.compare.fpr} yLabel={d.compare.tpr} refLabel={d.compare.chance} />
            </figure>
            <figure>
              <figcaption className="mb-2 text-[14px] font-medium">{d.compare.pr}</figcaption>
              <CurveChart
                curves={curves.data}
                kind="pr"
                models={models}
                shown={shown}
                xLabel={d.metric.recall}
                yLabel={d.metric.precision}
                refLabel={f(d.compare.baselinePr, { v: fmt.pct(posShare, 1) })}
                baseline={posShare}
              />
            </figure>
          </div>
        )}
      </div>
    </Container>
  );
}

/* ================================================================== */
type SortKey = MetricKey | "tp" | "tn" | "fp" | "fn" | "id";
function TableSection() {
  const { models } = useData();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "roc_auc", dir: -1 });
  const cols: SortKey[] = ["accuracy", "balanced_accuracy", "precision", "recall", "f1", "roc_auc", "average_precision", "tp", "tn", "fp", "fn"];
  const val = (m: (typeof models)[number], k: SortKey) =>
    k === "id" ? m.id : k in m.confusion ? m.confusion[k as "tp"] : m.metrics[k as MetricKey];
  const rows = [...models].sort((a, b) => {
    const x = val(a, sort.key), y = val(b, sort.key);
    return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
  });
  const maxOf = (k: SortKey) => {
    const vs = models.map((m) => val(m, k) as number);
    return k === "fp" || k === "fn" ? Math.min(...vs) : Math.max(...vs);
  };
  const label = (k: SortKey) => (k === "id" ? d.common.model : k === "tp" || k === "tn" || k === "fp" || k === "fn" ? d.outcome.abbr[k] : d.metric[k]);
  return (
    <Container className="py-14">
      <SectionHeader title={d.compare.tableTitle} lead={d.compare.tableLead} />
      <div className="panel thin-scroll overflow-x-auto">
        <table className="w-full min-w-[980px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left">
              {(["id", ...cols] as SortKey[]).map((k) => (
                <th key={k} scope="col" className="px-4 py-3 font-medium text-muted" aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
                  <button
                    type="button"
                    onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? (-s.dir as 1 | -1) : -1 }))}
                    className={cx("inline-flex items-center gap-1 hover:text-fg", sort.key === k && "text-fg")}
                    title={f(d.compare.sortBy, { col: label(k) })}
                  >
                    {label(k)} <ArrowDownUp size={12} className="opacity-50" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id} className="border-b border-line last:border-0 hover:bg-surface-2/60">
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: seriesColor(m.id) }} />
                    <span className="font-mono font-medium">{m.id}</span>
                    <span className="hidden text-muted xl:inline">{d.model.family[m.family]}</span>
                  </span>
                </th>
                {cols.map((k) => {
                  const v = val(m, k) as number;
                  const top = v === maxOf(k);
                  return (
                    <td key={k} className={cx("px-4 py-3 tabular", top ? "font-semibold text-fg" : "text-fg-2")}>
                      {k in m.confusion ? fmt.int(v) : fmt.pct(v)}
                      {top && <span className="ml-1 text-fire-ink">●</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Container>
  );
}

/* ================================================================== */
function ProfilesSection() {
  const { models } = useData();
  const { detail } = useSettings();
  const { d } = useI18n();
  const fmt = useFormat();
  const sci = detail === "scientific";
  return (
    <Container className="py-14">
      <SectionHeader title={d.compare.profilesTitle} lead={d.compare.profilesLead} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {models.map((m, i) => (
          <Reveal key={m.id} delay={(i % 4) * 0.05}>
            <article className="panel flex h-full flex-col p-5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-[4px]" style={{ background: seriesColor(m.id) }} />
                  <span className="text-2xl font-semibold tracking-tight">{m.id}</span>
                </span>
                <Badge tone={m.version === "tuned" ? "fire" : "neutral"}>{d.model.version[m.version]}</Badge>
              </div>
              <h3 className="mt-3 text-[14.5px] font-medium leading-snug">{d.model.name[m.id]}</h3>
              <p className="mt-2 flex-1 text-[13px] leading-relaxed text-muted">{d.model.summary[m.id]}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line pt-4 text-[12px]">
                <dt className="text-faint">{d.model.features}</dt>
                <dd className="text-right tabular text-fg-2">{m.featureCount}</dd>
                <dt className="text-faint">LST</dt>
                <dd className="text-right text-fg-2">{m.lst ? d.common.yes : d.common.no}</dd>
                <dt className="text-faint">{d.model.inputLabel}</dt>
                <dd className="text-right text-fg-2">{d.model.input[m.input]}</dd>
                <dt className="text-faint">ROC-AUC</dt>
                <dd className="text-right tabular font-medium text-fg">{fmt.pct(m.metrics.roc_auc)}</dd>
              </dl>
              {sci && (
                <Disclosure title={d.model.params} className="mt-3">
                  <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 font-mono text-[11.5px]">
                    {Object.entries(m.params).map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="text-faint">{k}</dt>
                        <dd className="text-right text-fg-2">{String(v)}</dd>
                      </div>
                    ))}
                    <dt className="text-faint">threshold</dt>
                    <dd className="text-right text-fg-2">{m.threshold}</dd>
                  </dl>
                  <div className="mt-3 text-[11px] text-faint">{d.model.features}</div>
                  <p className="mt-1 break-words font-mono text-[10.5px] leading-relaxed text-muted">{m.features.join(", ")}</p>
                  <div className="mt-3 text-[11px] text-faint">
                    {d.model.sourceCode}: <code className="text-muted">{m.source}</code>
                  </div>
                </Disclosure>
              )}
            </article>
          </Reveal>
        ))}
      </div>
    </Container>
  );
}

/* ================================================================== */
function HeadToHead() {
  const { byId, samples } = useData();
  const { detail } = useSettings();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const [a, setA] = useState<ModelId>("2B");
  const [b, setB] = useState<ModelId>("3B");
  const metrics = detail === "scientific" ? METRIC_KEYS : SIMPLE_METRICS;
  const disagree = useMemo(() => {
    let n = 0;
    for (let i = 0; i < samples.ids.length; i++) if ((samples.scores[a][i] >= 0.5) !== (samples.scores[b][i] >= 0.5)) n++;
    return n;
  }, [a, b, samples]);
  return (
    <Container className="py-14">
      <SectionHeader title={d.compare.h2hTitle} lead={d.compare.h2hLead} />
      <div className="panel p-6 md:p-8">
        <div className="grid grid-cols-2 gap-4 md:max-w-xl">
          <NativeSelect label="A" value={a} onChange={(v) => setA(v as ModelId)}>
            {MODEL_IDS.filter((m) => m !== b).map((m) => (
              <option key={m} value={m}>
                {m} · {d.model.name[m]}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect label="B" value={b} onChange={(v) => setB(v as ModelId)}>
            {MODEL_IDS.filter((m) => m !== a).map((m) => (
              <option key={m} value={m}>
                {m} · {d.model.name[m]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="mt-8 flex flex-col gap-4">
          {metrics.map((k) => {
            const va = byId[a].metrics[k], vb = byId[b].metrics[k];
            const lo = 0.75;
            const w = (v: number) => `${Math.max(0, ((v - lo) / (1 - lo)) * 100)}%`;
            return (
              <div key={k} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-5">
                <div className="flex items-center justify-end gap-3">
                  <span className={cx("tabular text-[13px]", va >= vb ? "font-semibold text-fg" : "text-muted")}>{fmt.pct(va)}</span>
                  <div className="relative h-2.5 w-full max-w-[280px] overflow-hidden rounded-full bg-surface-3">
                    <motion.div className="absolute inset-y-0 right-0 rounded-full" style={{ background: seriesColor(a) }} animate={{ width: w(va) }} transition={{ duration: 0.6 }} />
                  </div>
                </div>
                <div className="w-28 text-center text-[12px] font-medium text-fg-2 md:w-36">
                  {d.metric[k]}
                  <div className="text-[11px] font-normal tabular text-faint">Δ {fmt.signed((vb - va) * 100, 2)} {d.common.pp}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative h-2.5 w-full max-w-[280px] overflow-hidden rounded-full bg-surface-3">
                    <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: seriesColor(b) }} animate={{ width: w(vb) }} transition={{ duration: 0.6 }} />
                  </div>
                  <span className={cx("tabular text-[13px]", vb >= va ? "font-semibold text-fg" : "text-muted")}>{fmt.pct(vb)}</span>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-8 text-[13.5px] text-muted">
          {f(d.compare.h2hDisagree, { n: fmt.int(disagree) })}{" "}
          <Link to={`/map?model=${a}`} className="text-fire-ink hover:underline">
            {d.map.compareMode} →
          </Link>
        </p>
        <p className="mt-2 text-[11.5px] text-faint">{d.compare.highlightsLead}</p>
      </div>
    </Container>
  );
}

/* ================================================================== */
function ThresholdExplorer() {
  const { samples, byId } = useData();
  const { d } = useI18n();
  const fmt = useFormat();
  const [model, setModel] = useState<ModelId>("3B");
  const [thr, setThr] = useState(0.5);
  const c = useMemo(() => confusionAt(samples.label, samples.scores[model], thr), [samples, model, thr]);
  const m = metricsFrom(c);
  const base = metricsFrom(byId[model].confusion);
  const rows: { k: "recall" | "precision" | "accuracy" | "f1"; v: number; b: number }[] = [
    { k: "recall", v: m.recall, b: base.recall },
    { k: "precision", v: m.precision, b: base.precision },
    { k: "accuracy", v: m.accuracy, b: base.accuracy },
    { k: "f1", v: m.f1, b: base.f1 },
  ];
  return (
    <Container className="py-14">
      <SectionHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {d.compare.thresholdTitle} <Badge tone="info">{d.compare.thresholdBadge}</Badge>
          </span>
        }
        lead={d.compare.thresholdLead}
      />
      <div className="panel p-6 md:p-8">
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-[color-mix(in_oklab,var(--info)_35%,transparent)] bg-[color-mix(in_oklab,var(--info)_8%,transparent)] p-4 text-[13px] leading-relaxed text-fg-2">
          <FlaskConical size={17} className="mt-0.5 shrink-0 text-info" />
          {d.compare.thresholdWarn}
        </div>
        <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
          <div className="flex flex-col gap-6">
            <NativeSelect label={d.common.model} value={model} onChange={(v) => setModel(v as ModelId)} className="max-w-sm">
              {MODEL_IDS.map((id) => (
                <option key={id} value={id}>
                  {id} · {d.model.name[id]}
                </option>
              ))}
            </NativeSelect>
            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <label htmlFor="thr" className="eyebrow">
                  {d.compare.thresholdLabel}
                </label>
                <span className="text-3xl font-semibold tabular tracking-tight">{fmt.num(thr, 2)}</span>
              </div>
              <div className="relative">
                <input
                  id="thr"
                  type="range"
                  className="range"
                  min={0.05}
                  max={0.95}
                  step={0.01}
                  value={thr}
                  onChange={(e) => setThr(Number(e.target.value))}
                  style={{ ["--pct" as string]: `${((thr - 0.05) / 0.9) * 100}%` }}
                />
                <div className="pointer-events-none absolute top-full mt-1 -translate-x-1/2 text-[10.5px] text-faint" style={{ left: `${((0.5 - 0.05) / 0.9) * 100}%` }}>
                  ▲ {d.compare.thresholdOfficial}
                </div>
              </div>
              <div className="mt-7 flex gap-2">
                <Button size="sm" onClick={() => setThr(0.5)} disabled={thr === 0.5}>
                  {d.compare.thresholdReset}
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {rows.map((r) => (
                <div key={r.k} className="rounded-xl border border-line bg-surface-2/50 p-4">
                  <div className="text-[12px] text-muted">{d.metric[r.k]}</div>
                  <div className="mt-1 text-2xl font-semibold tabular tracking-tight">{fmt.pct(r.v, 1)}</div>
                  <div className={cx("mt-0.5 text-[11.5px] tabular", r.v - r.b > 0.0001 ? "text-ok" : r.v - r.b < -0.0001 ? "text-bad" : "text-faint")}>
                    {fmt.signed((r.v - r.b) * 100, 1)} {d.common.pp}
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11.5px] text-faint">{d.compare.delta}</p>
          </div>
          <div>
            <ConfusionMatrix c={c} />
            <div className="mt-4 grid grid-cols-2 gap-3 text-[12.5px]">
              <div className="rounded-xl border border-line p-3">
                <div className="text-muted">{d.metric.fp}</div>
                <div className="text-lg font-semibold tabular">
                  {fmt.int(c.fp)} <span className="text-[12px] font-normal text-faint">({fmt.signed(c.fp - byId[model].confusion.fp, 0)})</span>
                </div>
              </div>
              <div className="rounded-xl border border-line p-3">
                <div className="text-muted">{d.metric.fn}</div>
                <div className="text-lg font-semibold tabular">
                  {fmt.int(c.fn)} <span className="text-[12px] font-normal text-faint">({fmt.signed(c.fn - byId[model].confusion.fn, 0)})</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}

/* ================================================================== */
function PredictionExplorer() {
  const { samples, correctCount } = useData();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const [params] = useSearchParams();
  const initial = Math.max(0, samples.ids.indexOf(params.get("sample") ?? ""));
  const initialModel = (MODEL_IDS as readonly string[]).includes(params.get("model") ?? "") ? (params.get("model") as ModelId) : "3B";
  const [index, setIndex] = useState(params.get("sample") ? initial : 0);
  const [model, setModel] = useState<ModelId>(initialModel);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "disagree" | "missedAll" | "hardFp">("all");

  useEffect(() => {
    const s = params.get("sample");
    if (s) {
      const i = samples.ids.indexOf(s);
      if (i >= 0) setIndex(i);
    }
  }, [params, samples.ids]);

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return samples.ids
      .map((_, i) => i)
      .filter((i) => {
        if (ql && !samples.ids[i].toLowerCase().includes(ql) && !samples.target[i].includes(ql)) return false;
        const cc = correctCount[i];
        if (filter === "disagree") return cc > 0 && cc < 8;
        if (filter === "missedAll") return samples.label[i] === 1 && cc === 0;
        if (filter === "hardFp") return samples.label[i] === 0 && cc <= 2;
        return true;
      })
      .sort((a, b) => samples.target[a].localeCompare(samples.target[b]));
  }, [q, filter, samples, correctCount]);

  return (
    <section id="explorer" className="scroll-mt-24">
      <Container className="py-14">
        <SectionHeader title={d.compare.explorerTitle} lead={d.compare.explorerLead} />
        <div className="panel grid overflow-hidden lg:grid-cols-[340px_1fr]">
          <div className="flex flex-col border-b border-line lg:border-b-0 lg:border-r">
            <div className="flex flex-col gap-3 border-b border-line p-4">
              <label className="relative block">
                <span className="sr-only">{d.compare.explorerSearch}</span>
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={d.compare.explorerSearch}
                  className="h-10 w-full rounded-xl border border-line-2 bg-surface-2 pl-9 pr-3 text-[13px] outline-none placeholder:text-faint focus-visible:border-fire"
                />
              </label>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={d.compare.explorerFilter}>
                {(["all", "disagree", "missedAll", "hardFp"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={filter === k}
                    onClick={() => setFilter(k)}
                    className={cx(
                      "h-7 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors",
                      filter === k ? "border-fire/60 bg-fire-soft text-fire-ink" : "border-line text-muted hover:text-fg",
                    )}
                  >
                    {d.compare.explorerFilters[k]}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11.5px] text-faint">
                <span>{f(d.compare.explorerCount, { n: fmt.int(list.length) })}</span>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 hover:text-fg"
                  onClick={() => list.length && setIndex(list[Math.floor(Math.random() * list.length)])}
                >
                  <Dices size={13} /> {d.compare.explorerRandom}
                </button>
              </div>
            </div>
            <ul className="thin-scroll max-h-[260px] overflow-y-auto lg:max-h-[760px]" role="listbox" aria-label={d.common.samples}>
              {list.slice(0, 400).map((i) => {
                const o = outcomeOf(samples.label[i], samples.scores[model][i]);
                return (
                  <li key={i} role="option" aria-selected={i === index}>
                    <button
                      type="button"
                      onClick={() => setIndex(i)}
                      className={cx(
                        "grid w-full grid-cols-[10px_1fr_auto] items-center gap-3 border-b border-line px-4 py-2.5 text-left text-[12.5px] transition-colors",
                        i === index ? "bg-fire-soft" : "hover:bg-surface-2",
                      )}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: OUTCOME_COLOR[o] }} />
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-fg-2">{samples.ids[i]}</span>
                        <span className="block text-[11px] text-faint">{fmt.dateShort(samples.target[i])}</span>
                      </span>
                      <span className="text-[11px] tabular text-muted">{correctCount[i]}/8</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="min-w-0 p-5 md:p-7">
            <div className="mb-5 max-w-sm">
              <NativeSelect label={d.common.model} value={model} onChange={(v) => setModel(v as ModelId)}>
                {MODEL_IDS.map((id) => (
                  <option key={id} value={id}>
                    {id} · {d.model.name[id]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <SampleDetail key={index} index={index} model={model} context="explorer" layout="wide" />
          </div>
        </div>
      </Container>
    </section>
  );
}
