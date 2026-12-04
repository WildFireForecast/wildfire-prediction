import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Map as MLMap, type GeoJSONSource } from "./maplibre";
import { addDataLayers, applyMode, cellsGeoJSON, ITALY_BOUNDS, pointsGeoJSON, styleFor, type Basemap, type LayerMode, type Theme } from "./mapCore";
import type { ModelId, Samples } from "../../lib/data";
import { useI18n } from "../../i18n/useI18n";
import { useReducedMotion } from "../../lib/settings";

export interface MapViewHandle {
  map: MLMap | null;
  resetView: () => void;
  flyToSample: (i: number) => void;
}

export interface HoverInfo {
  kind: "point" | "cell";
  x: number;
  y: number;
  i?: number;
  mean?: number;
  n?: number;
  fires?: number;
}

interface Props {
  samples: Samples;
  visible: number[];
  modelA: ModelId;
  modelB?: ModelId;
  mode: LayerMode;
  basemap: Basemap;
  theme: Theme;
  selected: number | null;
  onSelect: (i: number | null) => void;
  onHover?: (h: HoverInfo | null) => void;
  onBasemapError?: () => void;
  onReady?: (map: MLMap) => void;
  interactive?: boolean;
  scrollZoom?: boolean;
  /** Space (px) kept free for overlay UI when framing Italy. */
  fitPadding?: number | { top: number; bottom: number; left: number; right: number };
  label?: string;
  className?: string;
}

export const MapView = forwardRef<MapViewHandle, Props>(function MapView(
  { samples, visible, modelA, modelB, mode, basemap, theme, selected, onSelect, onHover, onBasemapError, onReady, interactive = true, scrollZoom = true, fitPadding = 30, label, className },
  ref,
) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [styleNonce, setStyleNonce] = useState(0);
  const latest = useRef({ onSelect, onHover, onBasemapError });
  latest.current = { onSelect, onHover, onBasemapError };
  const padRef = useRef(fitPadding);
  padRef.current = fitPadding;
  const prevSelected = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const { lang } = useI18n();

  useImperativeHandle(ref, () => ({
    get map() {
      return mapRef.current;
    },
    resetView: () => mapRef.current?.fitBounds(ITALY_BOUNDS, { padding: padRef.current, duration: reduced ? 0 : 1200 }),
    flyToSample: (i: number) =>
      mapRef.current?.flyTo({
        center: [samples.lon[i], samples.lat[i]],
        zoom: Math.max(mapRef.current.getZoom(), 7),
        duration: reduced ? 0 : 1400,
        essential: true,
      }),
  }));

  // Create the map once.
  useEffect(() => {
    if (!container.current) return;
    const map = new MLMap({
      container: container.current,
      style: styleFor(basemap, theme),
      bounds: ITALY_BOUNDS,
      fitBoundsOptions: { padding: fitPadding },
      minZoom: 3.5,
      maxZoom: 13,
      attributionControl: { compact: true },
      interactive,
      scrollZoom,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      cooperativeGestures: undefined,
      fadeDuration: 150,
      reduceMotion: reduced,
    });
    map.touchZoomRotate.disableRotation();
    mapRef.current = map;
    if (import.meta.env.DEV) (window as unknown as { __wffMaps?: MLMap[] }).__wffMaps = [...((window as unknown as { __wffMaps?: MLMap[] }).__wffMaps ?? []), map];

    let failed = false;
    const onStyle = () => {
      try {
        addDataLayers(map, (document.documentElement.dataset.theme as Theme) || "dark");
      } catch (err) {
        console.error("[wff] addDataLayers failed", err);
      }
      setStyleNonce((n) => n + 1);
    };
    map.on("style.load", onStyle);
    map.on("error", (e) => {
      const msg = String((e as unknown as { error?: { message?: string } }).error?.message ?? "");
      if (import.meta.env.DEV) console.warn("[wff] map error:", msg);
      if (!failed && !map.isStyleLoaded() && /style|Failed to fetch|NetworkError|404/i.test(msg)) {
        failed = true;
        latest.current.onBasemapError?.();
      }
    });

    // Interaction
    let hoverId: number | null = null;
    let hoverCell: number | null = null;
    const clearHover = () => {
      if (hoverId !== null && map.getSource("samples")) map.setFeatureState({ source: "samples", id: hoverId }, { hover: false });
      if (hoverCell !== null && map.getSource("cells")) map.setFeatureState({ source: "cells", id: hoverCell }, { hover: false });
      hoverId = hoverCell = null;
    };
    map.on("mousemove", (e) => {
      if (!map.getLayer("pts")) return;
      const layers = ["sym", "pts", "cells-fill"].filter((l) => map.getLayer(l) && map.getLayoutProperty(l, "visibility") !== "none");
      const f = map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers });
      clearHover();
      const pt = f.find((x) => x.layer.id !== "cells-fill");
      if (pt && pt.id !== undefined) {
        hoverId = Number(pt.id);
        map.setFeatureState({ source: "samples", id: hoverId }, { hover: true });
        map.getCanvas().style.cursor = "pointer";
        latest.current.onHover?.({ kind: "point", x: e.point.x, y: e.point.y, i: Number(pt.properties.i) });
        return;
      }
      const cell = f.find((x) => x.layer.id === "cells-fill");
      if (cell && cell.id !== undefined) {
        hoverCell = Number(cell.id);
        map.setFeatureState({ source: "cells", id: hoverCell }, { hover: true });
        map.getCanvas().style.cursor = "zoom-in";
        latest.current.onHover?.({ kind: "cell", x: e.point.x, y: e.point.y, mean: cell.properties.m, n: cell.properties.n, fires: cell.properties.f });
        return;
      }
      map.getCanvas().style.cursor = "";
      latest.current.onHover?.(null);
    });
    map.on("mouseout", () => {
      clearHover();
      latest.current.onHover?.(null);
    });
    map.on("click", (e) => {
      if (!map.getLayer("pts")) return;
      const layers = ["sym", "pts", "cells-fill"].filter((l) => map.getLayer(l) && map.getLayoutProperty(l, "visibility") !== "none");
      const f = map.queryRenderedFeatures([[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]], { layers });
      const pt = f.find((x) => x.layer.id !== "cells-fill");
      if (pt) {
        latest.current.onSelect(Number(pt.properties.i));
        return;
      }
      const cell = f.find((x) => x.layer.id === "cells-fill");
      if (cell) {
        const g = cell.geometry as GeoJSON.Polygon;
        const [[x0, y0], , [x1, y1]] = g.coordinates[0];
        map.fitBounds([[x0, y0], [x1, y1]], { padding: 80, maxZoom: 9, duration: reduced ? 0 : 900 });
        return;
      }
      latest.current.onSelect(null);
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container.current);
    map.once("load", () => onReady?.(map));
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Basemap / theme changes → swap style (layers re-added on style.load).
  const styleKey = `${basemap}:${theme}`;
  const firstStyle = useRef(true);
  useEffect(() => {
    if (firstStyle.current) {
      firstStyle.current = false;
      return;
    }
    mapRef.current?.setStyle(styleFor(basemap, theme), { diff: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleKey]);

  // Data + mode.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource("samples")) return;
    (map.getSource("samples") as GeoJSONSource).setData(pointsGeoJSON(samples, visible, modelA, modelB));
    (map.getSource("cells") as GeoJSONSource).setData(
      mode === "cells" ? cellsGeoJSON(samples, visible, modelA) : { type: "FeatureCollection", features: [] },
    );
    applyMode(map, mode);
    prevSelected.current = null;
  }, [samples, visible, modelA, modelB, mode, styleNonce]);

  // Selection highlight.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource("samples")) return;
    if (prevSelected.current !== null) map.setFeatureState({ source: "samples", id: prevSelected.current }, { selected: false });
    if (selected !== null) map.setFeatureState({ source: "samples", id: selected }, { selected: true });
    prevSelected.current = selected;
  }, [selected, styleNonce, visible, modelA, modelB, mode]);

  // Translate MapLibre's own control labels.
  useEffect(() => {
    const map = mapRef.current as unknown as { _locale?: Record<string, string> } | null;
    if (map && map._locale) {
      map._locale["AttributionControl.ToggleAttribution"] = lang === "de" ? "Quellenangaben ein-/ausblenden" : "Toggle attribution";
    }
  }, [lang]);

  return <div ref={container} className={className} role="region" aria-label={label} data-testid="maplibre" />;
});
