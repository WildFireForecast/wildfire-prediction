import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import type { Map as MLMap } from "maplibre-gl";
import { Columns2, Info, Maximize2, Minimize2, Minus, Plus, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useData } from "../lib/DataContext";
import { MODEL_IDS, OUTCOMES, outcomeOf, type ModelId, type Outcome } from "../lib/data";
import { useSettings } from "../lib/settings";
import { useI18n } from "../i18n/useI18n";
import { useFormat } from "../lib/format";
import { scoreBand, scoreColor } from "../lib/colors";
import { site } from "../config/site";
import { MapView, type HoverInfo, type MapViewHandle } from "../features/map/MapView";
import { Timeline, useTimeDomain, windowRange, type TimelineState } from "../features/map/Timeline";
import {
  BasemapPicker,
  DEFAULT_FILTERS,
  FilterControls,
  LayerPicker,
  Legend,
  ModelSelect,
  type BaseLayer,
  type Filters,
} from "../features/map/MapControls";
import type { Basemap, LayerMode } from "../features/map/mapCore";
import { SampleDetail } from "../features/explorer/SampleDetail";
import { IconButton, Segmented, cx } from "../components/ui";

type CompareView = "swipe" | "diff" | "agreement";
const isModel = (v: string | null): v is ModelId => !!v && (MODEL_IDS as readonly string[]).includes(v);

export default function RiskMapPage() {
  const { samples } = useData();
  const { theme, presenting } = useSettings();
  const { d, f } = useI18n();
  const fmt = useFormat();
  const [params, setParams] = useSearchParams();

  // ----- state (initialised from URL where useful) -----
  const [model, setModelState] = useState<ModelId>(() => (isModel(params.get("model")) ? (params.get("model") as ModelId) : site.defaultModel));
  const [layer, setLayer] = useState<BaseLayer>(() => (params.get("outcome") ? "outcome" : ((params.get("layer") as BaseLayer) ?? "score")));
  const [basemap, setBasemap] = useState<Basemap>("auto");
  const [basemapFailed, setBasemapFailed] = useState(false);
  const [filters, setFilters] = useState<Filters>(() => {
    const o = params.get("outcome") as Outcome | null;
    return o && OUTCOMES.includes(o) ? { ...DEFAULT_FILTERS, outcomes: [o] } : DEFAULT_FILTERS;
  });
  const dom = useTimeDomain(samples);
  const [tl, setTl] = useState<TimelineState>({ window: "all", end: dom.days - 1, playing: false, speed: 1 });
  const [selected, setSelected] = useState<number | null>(() => {
    const s = params.get("sample");
    const i = s ? samples.ids.indexOf(s) : -1;
    return i >= 0 ? i : null;
  });
  const [compare, setCompare] = useState(false);
  const [modelB, setModelB] = useState<ModelId>(model === "2B" ? "3B" : "2B");
  const [cView, setCView] = useState<CompareView>("swipe");
  // Start the swipe divider in the middle of the visible map (right of the desktop side panel).
  const [split, setSplit] = useState(() => {
    const w = typeof window !== "undefined" ? window.innerWidth : 0;
    return w >= 1024 ? Math.round(((348 + w) / 2 / w) * 100) : 50;
  });
  const [sheet, setSheet] = useState(false);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const mapA = useRef<MapViewHandle>(null);
  const mapB = useRef<MapViewHandle>(null);

  const setModel = (m: ModelId) => {
    setModelState(m);
    if (m === modelB) setModelB(MODEL_IDS.find((x) => x !== m)!);
  };

  // Keep URL in sync (shareable links, deep links from the comparison page).
  useEffect(() => {
    const next = new URLSearchParams();
    next.set("model", model);
    if (selected !== null) next.set("sample", samples.ids[selected]);
    setParams(next, { replace: true });
  }, [model, selected, samples.ids, setParams]);

  // ----- filtering -----
  const [from, to] = windowRange(dom, tl);
  const scores = samples.scores[model];
  const visible = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < samples.ids.length; i++) {
      const day = dom.dayOf[i];
      if (day < from || day > to) continue;
      const s = scores[i];
      if (s < filters.scoreMin || s > filters.scoreMax) continue;
      const l = samples.label[i];
      if (filters.actual === "fire" && l !== 1) continue;
      if (filters.actual === "none" && l !== 0) continue;
      const o = outcomeOf(l, s);
      const correct = o === "tp" || o === "tn";
      if (filters.correctness === "correct" && !correct) continue;
      if (filters.correctness === "wrong" && correct) continue;
      if (!filters.outcomes.includes(o)) continue;
      out.push(i);
    }
    return out;
  }, [samples, scores, dom.dayOf, from, to, filters]);

  const counts = useMemo(() => {
    const c: Record<Outcome, number> = { tp: 0, fn: 0, fp: 0, tn: 0 };
    for (let i = 0; i < samples.ids.length; i++) {
      const day = dom.dayOf[i];
      if (day < from || day > to) continue;
      c[outcomeOf(samples.label[i], scores[i])]++;
    }
    return c;
  }, [samples, scores, dom.dayOf, from, to]);

  const stats = useMemo(() => {
    const n = visible.length;
    let fires = 0, sum = 0, correct = 0;
    for (const i of visible) {
      fires += samples.label[i];
      sum += scores[i];
      if ((scores[i] >= 0.5 ? 1 : 0) === samples.label[i]) correct++;
    }
    return { n, fires, mean: n ? sum / n : 0, acc: n ? correct / n : 0 };
  }, [visible, samples, scores]);

  const mode: LayerMode = compare && cView !== "swipe" ? cView : layer;
  const effectiveBasemap: Basemap = basemapFailed && basemap !== "detail" ? "offline" : basemap;

  // ----- map sync for split view -----
  const syncing = useRef(false);
  const linkMaps = useCallback(() => {
    const a = mapA.current?.map, b = mapB.current?.map;
    if (!a || !b) return;
    const follow = (src: MLMap, dst: MLMap) => () => {
      if (syncing.current) return;
      syncing.current = true;
      dst.jumpTo({ center: src.getCenter(), zoom: src.getZoom(), bearing: src.getBearing(), pitch: src.getPitch() });
      syncing.current = false;
    };
    b.jumpTo({ center: a.getCenter(), zoom: a.getZoom() });
    const s1 = a.on("move", follow(a, b));
    const s2 = b.on("move", follow(b, a));
    return () => {
      s1.unsubscribe();
      s2.unsubscribe();
    };
  }, []);
  const unlink = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => unlink.current?.(), []);

  // ----- selection -----
  const select = useCallback((i: number | null) => {
    setSelected(i);
    if (i !== null) setSheet(false);
  }, []);
  // Fly to a deep-linked sample once the map is ready.
  const initialSample = useRef(selected);
  const onReadyA = useCallback(
    (map: MLMap) => {
      if (initialSample.current !== null) {
        const i = initialSample.current;
        map.flyTo({ center: [samples.lon[i], samples.lat[i]], zoom: 7, duration: 1400 });
        initialSample.current = null;
      }
    },
    [samples],
  );

  // Fullscreen
  useEffect(() => {
    const on = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.();
  };

  const resetView = () => {
    mapA.current?.resetView();
  };

  const zoom = (dz: number) => {
    const m = mapA.current?.map;
    m?.easeTo({ zoom: m.getZoom() + dz, duration: 300 });
  };

  // ----- hover tooltip -----
  const tooltip = hover && (
    <div
      className="pointer-events-none absolute z-30 min-w-44 rounded-xl border border-line-2 bg-surface-3/95 px-3 py-2.5 text-[12px] shadow-xl backdrop-blur"
      style={{ left: hover.x + 14, top: hover.y + 14 }}
    >
      {hover.kind === "point" && hover.i !== undefined ? (
        <>
          <div className="mb-1 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: scoreColor(scores[hover.i]) }} />
            <span className="font-semibold tabular text-fg">{fmt.score(scores[hover.i])}</span>
            <span className="text-muted">· {d.band[scoreBand(scores[hover.i])]}</span>
          </div>
          {compare && (
            <div className="mb-1 tabular text-muted">
              {modelB}: {fmt.score(samples.scores[modelB][hover.i])}
            </div>
          )}
          <div className="text-fg-2">{d.outcome[outcomeOf(samples.label[hover.i], scores[hover.i])]}</div>
          <div className="mt-0.5 text-faint">{fmt.date(samples.target[hover.i])}</div>
        </>
      ) : (
        <>
          <div className="font-semibold tabular text-fg">
            {d.map.stats.meanScore}: {fmt.score(hover.mean ?? 0)}
          </div>
          <div className="text-muted tabular">
            {hover.n} {d.common.samples} · {hover.fires} {d.map.stats.fires}
          </div>
        </>
      )}
    </div>
  );

  const controls = (
    <div className="flex flex-col gap-6">
      <div data-tour="model-select" className="flex flex-col gap-3">
        <ModelSelect label={compare ? `${d.map.model} · ${d.map.compare.left}` : d.map.model} value={model} onChange={setModel} />
        {compare && <ModelSelect label={`${d.map.model} · ${d.map.compare.right}`} value={modelB} onChange={setModelB} exclude={model} />}
        <button
          type="button"
          onClick={() => {
            setCompare((c) => !c);
            setCView("swipe");
          }}
          className={cx(
            "inline-flex h-9 items-center justify-center gap-2 rounded-xl border text-[13px] font-medium transition-colors",
            compare ? "border-fire/60 bg-fire-soft text-fire-ink" : "border-line-2 text-fg-2 hover:bg-surface-2",
          )}
        >
          <Columns2 size={15} /> {compare ? d.map.compareExit : d.map.compareMode}
        </button>
        {compare && (
          <Segmented
            size="sm"
            label={d.map.compare.mode}
            value={cView}
            onChange={setCView}
            options={[
              { value: "swipe", label: d.map.compare.modes.swipe },
              { value: "diff", label: d.map.compare.modes.diff },
              { value: "agreement", label: d.map.compare.modes.agreement },
            ]}
          />
        )}
      </div>
      <section className="flex flex-col gap-2">
        <h3 className="eyebrow">{d.map.layer}</h3>
        <LayerPicker value={layer} onChange={setLayer} disabled={compare && cView !== "swipe"} />
      </section>
      <section className="flex flex-col gap-2.5">
        <h3 className="eyebrow">{d.map.filters}</h3>
        <FilterControls filters={filters} setFilters={setFilters} />
      </section>
      <section className="flex flex-col gap-2.5">
        <h3 className="eyebrow">{d.map.basemap}</h3>
        <BasemapPicker
          value={basemap}
          onChange={(b) => {
            setBasemap(b);
            setBasemapFailed(false);
          }}
        />
        {basemapFailed && <p className="text-[11.5px] text-amber">{d.map.basemapFallback}</p>}
      </section>
    </div>
  );

  const legend = <Legend mode={mode} filters={filters} setFilters={setFilters} counts={counts} a={model} b={compare ? modelB : undefined} />;

  // Keep Italy clear of the side panel (desktop) and the timeline / bottom sheet.
  const fitPadding =
    typeof window !== "undefined" && window.innerWidth >= 1024
      ? { top: 70, bottom: 150, left: 360, right: 70 }
      : { top: 70, bottom: 190, left: 16, right: 16 };
  const commonMapProps = {
    fitPadding,
    samples,
    visible,
    basemap: effectiveBasemap,
    theme,
    selected,
    onSelect: select,
    onHover: setHover,
    onBasemapError: () => setBasemapFailed(true),
  };

  // Overlay panels sit above the timeline, whose height depends on the viewport.
  const tlRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = tlRef.current;
    const root = rootRef.current;
    if (!el || !root) return;
    const ro = new ResizeObserver(() => root.style.setProperty("--tl-h", `${Math.ceil(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={rootRef}
      className={cx("relative w-full overflow-hidden bg-bg", presenting || fullscreen ? "h-[100svh]" : "h-[calc(100svh-var(--nav-h))]")}
    >
      <h1 className="sr-only">{d.map.title}</h1>
      {/* ---------- maps ---------- */}
      <div className="absolute inset-0" data-tour="map">
        <MapView
          ref={mapA}
          {...commonMapProps}
          modelA={model}
          modelB={compare ? modelB : undefined}
          mode={mode}
          onReady={onReadyA}
          label={`${d.map.title} – ${model}`}
          className="absolute inset-0"
        />
        {compare && cView === "swipe" && (
          <>
            <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
              <MapView
                ref={mapB}
                {...commonMapProps}
                modelA={modelB}
                mode={layer}
                onReady={() => {
                  unlink.current?.();
                  unlink.current = linkMaps();
                }}
                label={`${d.map.title} – ${modelB}`}
                className="absolute inset-0"
              />
            </div>
            <div className="pointer-events-none absolute inset-y-0 z-10" style={{ left: `${split}%` }}>
              <div className="absolute inset-y-0 -left-px w-0.5 bg-white/90 shadow-[0_0_20px_rgba(0,0,0,0.5)]" />
              <div className="absolute left-1/2 top-[18%] flex -translate-x-1/2 gap-1.5 whitespace-nowrap">
                <span className="glass -translate-x-[calc(100%+10px)] rounded-full px-2.5 py-1 font-mono text-[12px] font-semibold">{model}</span>
                <span className="glass absolute left-[10px] rounded-full px-2.5 py-1 font-mono text-[12px] font-semibold">{modelB}</span>
              </div>
              <div
                role="slider"
                tabIndex={0}
                aria-label={d.map.compare.swipe}
                aria-valuemin={5}
                aria-valuemax={95}
                aria-valuenow={Math.round(split)}
                aria-valuetext={`${model} ${Math.round(split)} % · ${modelB} ${Math.round(100 - split)} %`}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") setSplit((v) => Math.max(5, v - 5));
                  if (e.key === "ArrowRight") setSplit((v) => Math.min(95, v + 5));
                }}
                onPointerDown={(e) => {
                  const root = rootRef.current!;
                  const move = (ev: PointerEvent) => {
                    const r = root.getBoundingClientRect();
                    setSplit(Math.max(5, Math.min(95, ((ev.clientX - r.left) / r.width) * 100)));
                  };
                  const up = () => {
                    window.removeEventListener("pointermove", move);
                    window.removeEventListener("pointerup", up);
                  };
                  window.addEventListener("pointermove", move);
                  window.addEventListener("pointerup", up);
                  e.preventDefault();
                }}
                className="pointer-events-auto absolute left-0 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full bg-white text-[#0b0d12] shadow-xl transition-transform hover:scale-110"
              >
                <Columns2 size={18} />
              </div>
            </div>
          </>
        )}
        {tooltip}
      </div>

      {/* ---------- top bar: title + disclaimer ---------- */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="glass pointer-events-auto flex max-w-[min(560px,calc(100%-3.5rem))] items-start gap-2.5 rounded-2xl px-3.5 py-2.5 lg:ml-[352px]">
          <Info size={15} className="mt-0.5 shrink-0 text-amber" />
          <p className="text-[12px] leading-snug text-fg-2">
            <span className="hidden sm:inline">{d.map.disclaimer}</span>
            <span className="sm:hidden">{d.map.disclaimerShort}</span>
          </p>
        </div>
        <div className="glass pointer-events-auto flex flex-col items-center gap-0.5 rounded-2xl p-1">
          <IconButton label={d.map.zoomIn} onClick={() => zoom(1)}>
            <Plus size={17} />
          </IconButton>
          <IconButton label={d.map.zoomOut} onClick={() => zoom(-1)}>
            <Minus size={17} />
          </IconButton>
          <IconButton label={d.map.resetView} onClick={resetView}>
            <RotateCcw size={16} />
          </IconButton>
          <IconButton label={fullscreen ? d.map.fullscreenExit : d.map.fullscreen} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </IconButton>
        </div>
      </div>

      {/* ---------- desktop control panel ---------- */}
      <aside
        aria-label={d.map.controls}
        className="glass thin-scroll absolute bottom-[calc(var(--tl-h,116px)+1.75rem)] left-4 top-4 z-20 hidden w-[332px] flex-col overflow-y-auto rounded-2xl p-5 lg:flex"
      >
        <div className="mb-5">
          <div className="eyebrow mb-1">{d.common.historical} · 2021–2022</div>
          <div className="text-xl font-semibold tracking-tight">{d.map.title}</div>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-line bg-surface-2/50 p-3 text-center">
            <Stat label={d.map.stats.shown} value={fmt.int(stats.n)} />
            <Stat label={d.map.stats.fires} value={fmt.int(stats.fires)} />
            <Stat label={d.map.stats.accuracy} value={stats.n ? fmt.pct(stats.acc, 0) : "–"} />
          </div>
        </div>
        {controls}
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="eyebrow mb-2.5">{d.map.legend}</h3>
          {legend}
        </div>
      </aside>

      {/* ---------- mobile: controls button + sheet ---------- */}
      <div className="absolute bottom-[calc(var(--tl-h,116px)+1.25rem)] left-3 z-20 lg:hidden">
        <button
          type="button"
          onClick={() => setSheet(true)}
          className="glass inline-flex h-11 items-center gap-2 rounded-full px-4 text-[13px] font-medium shadow-xl"
        >
          <SlidersHorizontal size={16} /> {d.map.openControls}
          <span className="rounded-full bg-fire px-1.5 py-0.5 font-mono text-[11px] text-white">{model}</span>
        </button>
      </div>
      <AnimatePresence>
        {sheet && (
          <>
            <motion.div className="absolute inset-0 z-40 bg-black/40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheet(false)} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={d.map.controls}
              className="thin-scroll absolute inset-x-0 bottom-0 z-50 max-h-[82%] overflow-y-auto rounded-t-3xl border-t border-line-2 bg-surface p-5 pb-8 lg:hidden"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 40 }}
            >
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-2" />
              <div className="mb-4 flex items-center justify-between">
                <span className="text-lg font-semibold">{d.map.openControls}</span>
                <IconButton label={d.common.close} onClick={() => setSheet(false)}>
                  <X size={18} />
                </IconButton>
              </div>
              {controls}
              <div className="mt-6 border-t border-line pt-5">
                <h3 className="eyebrow mb-2.5">{d.map.legend}</h3>
                {legend}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ---------- sample detail panel ---------- */}
      <AnimatePresence>
        {selected !== null && (
          <motion.aside
            key="detail"
            aria-label={d.map.panel.title}
            className="glass thin-scroll absolute inset-x-2 bottom-2 z-40 max-h-[72%] overflow-y-auto rounded-2xl p-5 shadow-2xl sm:inset-x-auto sm:right-4 sm:top-4 sm:bottom-[calc(var(--tl-h,116px)+1.75rem)] sm:max-h-none sm:w-[400px] lg:top-[176px]"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">{d.map.panel.title}</h2>
              <IconButton label={d.common.close} onClick={() => setSelected(null)}>
                <X size={17} />
              </IconButton>
            </div>
            <SampleDetail index={selected} model={model} context="map" />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ---------- timeline ---------- */}
      <div ref={tlRef} className="glass absolute inset-x-2 bottom-2 z-30 rounded-2xl px-3 py-2.5 sm:inset-x-4 sm:bottom-4 sm:px-4 lg:left-4">
        <Timeline dom={dom} state={tl} setState={(u) => setTl(u)} visibleCount={visible.length} />
      </div>

      {visible.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="glass rounded-2xl px-5 py-3 text-sm text-fg-2">{d.map.noneVisible}</div>
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {f(d.map.visible, { n: visible.length, total: samples.ids.length })}
      </span>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[17px] font-semibold tabular tracking-tight text-fg">{value}</div>
      <div className="text-[10.5px] text-muted">{label}</div>
    </div>
  );
}
