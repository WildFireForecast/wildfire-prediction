import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowUpRight, MapPin, Sprout } from "lucide-react";
import { loadSeries, outcomeOf, useAsync, SERIES_KEYS, type ModelId, type SampleSeries, type SeriesKey } from "../../lib/data";
import { useData } from "../../lib/DataContext";
import { OUTCOME_COLOR, scoreBand, scoreColor } from "../../lib/colors";
import { addDays, useFormat } from "../../lib/format";
import { useI18n } from "../../i18n/useI18n";
import { ScoreStrip } from "../charts/ScoreStrip";
import { SeriesChart } from "../charts/SeriesChart";
import { Badge, LoadingBlock, Segmented, cx } from "../../components/ui";

type Tab = "overview" | "models" | "inputs";

const SERIES_STYLE: Record<SeriesKey, { color: string; bars?: boolean; digits: number }> = {
  t2m: { color: "#ff7a3d", digits: 1 },
  tp: { color: "#5aa9ff", bars: true, digits: 1 },
  wind_speed: { color: "#9aa7b8", digits: 1 },
  rh: { color: "#4fb7a8", digits: 0 },
  smi: { color: "#a78bfa", digits: 2 },
  ndvi: { color: "#34c77b", digits: 2 },
  lst_day: { color: "#ffb020", digits: 1 },
};

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-faint">{label}</dt>
      <dd className="mt-0.5 truncate text-[13.5px] font-medium text-fg tabular">{children}</dd>
    </div>
  );
}

export function SampleDetail({
  index,
  model,
  context,
  defaultTab = "overview",
  layout = "panel",
}: {
  index: number;
  model: ModelId;
  context: "map" | "explorer";
  defaultTab?: Tab;
  layout?: "panel" | "wide";
}) {
  const { samples, correctCount } = useData();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const [tab, setTab] = useState<Tab>(defaultTab);
  const id = samples.ids[index];
  const score = samples.scores[model][index];
  const label = samples.label[index];
  const o = outcomeOf(label, score);
  const band = scoreBand(score);
  const lastInput = samples.lastInput[index];

  const series = useAsync<SampleSeries>(() => loadSeries(samples, index), [index]);

  const tabs = (
    <Segmented
      size="sm"
      label={d.map.panel.title}
      value={tab}
      onChange={setTab}
      options={[
        { value: "overview", label: d.map.panel.overview },
        { value: "models", label: d.map.panel.allModels },
        { value: "inputs", label: d.map.panel.inputs },
      ]}
    />
  );

  const overview = (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        <div
          className="relative flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl text-white"
          style={{ background: scoreColor(score), boxShadow: `0 10px 30px -10px ${scoreColor(score)}` }}
        >
          <span className="text-[19px] font-semibold leading-none tabular text-[#0b0d12]">{fmt.num(score, 2)}</span>
          <span className="mt-1 text-[9.5px] font-medium uppercase tracking-wider text-[#0b0d12]/70">{d.band[band]}</span>
        </div>
        <p className="text-[14px] leading-relaxed text-fg-2">
          {f(d.map.panel.sentence[o], { band: d.map.panel.bandAdj[band] })}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 rounded-xl border border-line bg-surface-2/50 p-4">
        <Fact label={d.map.panel.targetDate}>{fmt.date(samples.target[index])}</Fact>
        <Fact label={d.map.panel.inputWindow}>
          {fmt.dayMonth(samples.start[index])} – {fmt.dateShort(lastInput)}
        </Fact>
        <Fact label={d.map.panel.location}>{d.map.panel.locationValue}</Fact>
        <Fact label={d.map.panel.coords}>{fmt.coord(samples.lat[index], samples.lon[index])}</Fact>
        <Fact label={d.map.panel.selectedModel}>
          {model} · {d.model.familyShort[({ "1": "logistic", "2": "xgboost", "3": "lstm", "4": "transformer" } as const)[model[0] as "1"]]}
        </Fact>
        <Fact label={d.map.panel.score}>{fmt.score(score)}</Fact>
        <Fact label={d.map.panel.predicted}>{score >= 0.5 ? d.outcome.fire : d.outcome.noFire}</Fact>
        <Fact label={d.map.panel.actual}>{label ? d.outcome.fire : d.outcome.noFire}</Fact>
      </dl>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
        <span className="text-[12.5px] text-muted">{f(d.map.panel.agreement, { n: correctCount[index] })}</span>
        <span className="flex gap-0.5" aria-hidden="true">
          {Array.from({ length: 8 }, (_, k) => (
            <span key={k} className={cx("h-4 w-1.5 rounded-full", k < correctCount[index] ? "bg-ok" : "bg-bad/60")} />
          ))}
        </span>
      </div>
    </div>
  );

  const models = (
    <div className="space-y-3">
      <p className="text-[12.5px] text-muted">{d.explorer.allModels}</p>
      <ScoreStrip samples={samples} index={index} active={model} />
      <div className="flex justify-between pl-[2.8rem] pr-[4.4rem] text-[10.5px] text-faint tabular">
        <span>0</span>
        <span>0.5</span>
        <span>1</span>
      </div>
      <p className="text-[11.5px] text-faint">{d.map.threshold}</p>
    </div>
  );

  const inputs = (
    <div className="space-y-4">
      <p className="text-[12.5px] text-muted">{d.explorer.seriesTitle}</p>
      {series.status === "loading" && <LoadingBlock label={d.explorer.seriesLoading} className="py-10" />}
      {series.status === "error" && <p className="text-sm text-bad">{d.common.errorTitle}</p>}
      {series.status === "ready" && (
        <>
          <div className={cx("grid gap-2.5", layout === "wide" ? "sm:grid-cols-2 xl:grid-cols-3" : "grid-cols-1 sm:grid-cols-2")}>
            {SERIES_KEYS.map((k) => (
              <SeriesChart
                key={k}
                values={series.data[k] as (number | null)[]}
                start={series.data.start}
                title={d.explorer.series[k]}
                unit={d.explorer.unit[k]}
                color={SERIES_STYLE[k].color}
                bars={SERIES_STYLE[k].bars}
                digits={SERIES_STYLE[k].digits}
                targetLabel={fmt.dayMonth(addDays(series.data.start, 59))}
              />
            ))}
          </div>
          <StaticFacts s={series.data} />
          <p className="text-[11.5px] leading-relaxed text-faint">
            {d.explorer.missing} {d.explorer.unitsNote}
          </p>
        </>
      )}
      <p className="rounded-lg border border-line bg-surface-2/50 px-3 py-2 text-[11.5px] leading-relaxed text-muted">{d.map.panel.noCausality}</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[12px] text-muted">{id}</span>
        <Badge tone={o === "tp" || o === "tn" ? "ok" : "bad"}>
          <span className="h-2 w-2 rounded-full" style={{ background: OUTCOME_COLOR[o] }} />
          {d.outcome[o]}
        </Badge>
      </div>
      {tabs}
      <div>{tab === "overview" ? overview : tab === "models" ? models : inputs}</div>
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        {context === "map" ? (
          <Link
            to={`/compare?sample=${encodeURIComponent(id)}&model=${model}#explorer`}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-fire-ink hover:underline"
          >
            {d.map.panel.openExplorer} <ArrowUpRight size={14} />
          </Link>
        ) : (
          <Link to={`/map?sample=${encodeURIComponent(id)}&model=${model}`} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-fire-ink hover:underline">
            <MapPin size={14} /> {d.map.panel.showOnMap}
          </Link>
        )}
      </div>
    </div>
  );
}

function StaticFacts({ s }: { s: SampleSeries }) {
  const { d } = useI18n();
  const fmt = useFormat();
  const st = s.static;
  const lcKeys = Object.keys(d.explorer.landcover) as (keyof typeof d.explorer.landcover)[];
  const dominant = lcKeys.reduce((a, b) => ((st[b] ?? 0) > (st[a] ?? 0) ? b : a), lcKeys[0]);
  const v = (k: string, digits = 0, unit = "") => (st[k] === null || st[k] === undefined ? "–" : `${fmt.num(st[k] as number, digits)}${unit}`);
  return (
    <div className="rounded-xl border border-line bg-surface-2/50 p-4">
      <div className="mb-3 flex items-center gap-2 text-[12px] font-medium text-fg-2">
        <Sprout size={14} className="text-ok" /> {d.explorer.staticTitle}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Fact label={d.explorer.static.dem}>{v("dem", 0, " m")}</Fact>
        <Fact label={d.explorer.static.slope}>{v("slope", 1)}</Fact>
        <Fact label={d.explorer.static.landcover}>
{d.explorer.landcover[dominant]}
        </Fact>
        <Fact label={d.explorer.static.roads_distance}>{v("roads_distance", 2)}</Fact>
        <Fact label={d.explorer.static.population}>{v("population", 1)}</Fact>
      </dl>
    </div>
  );
}
