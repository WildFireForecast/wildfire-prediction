import type { Map as MLMap, StyleSpecification } from "maplibre-gl";
import { DIFF_STOPS, LABEL_COLOR, OUTCOME_COLOR, SCORE_STOPS } from "../../lib/colors";
import { OUTCOMES, type ModelId, type Samples } from "../../lib/data";

export type Basemap = "auto" | "detail" | "offline";
export type LayerMode = "score" | "outcome" | "actual" | "cells" | "density" | "diff" | "agreement";
export type Theme = "dark" | "light";

export const ITALY_BOUNDS: [[number, number], [number, number]] = [
  [6.4, 36.4],
  [18.9, 47.2],
];

const BASE = `${import.meta.env.BASE_URL}data/`;

export function styleFor(basemap: Basemap, theme: Theme): string | StyleSpecification {
  if (basemap === "detail") return "https://tiles.openfreemap.org/styles/liberty";
  if (basemap === "offline") return offlineStyle(theme);
  return theme === "dark"
    ? "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
    : "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
}

/** Fully local style: background + Italy outline from Eurostat GISCO. Works offline. */
export function offlineStyle(theme: Theme): StyleSpecification {
  const dark = theme === "dark";
  return {
    version: 8,
    sources: {
      italy: {
        type: "geojson",
        data: `${new URL(BASE, window.location.href).href}italy.geojson`,
        attribution: "© EuroGeographics, Eurostat GISCO",
      },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": dark ? "#07090d" : "#e9ecef" } },
      { id: "italy-fill", type: "fill", source: "italy", paint: { "fill-color": dark ? "#141821" : "#ffffff" } },
      {
        id: "italy-line",
        type: "line",
        source: "italy",
        paint: { "line-color": dark ? "#3a4252" : "#aab2bd", "line-width": 0.8 },
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Symbol icons (SDF → recolourable) – shape is a 2nd visual channel  */
/* ------------------------------------------------------------------ */
function drawIcon(shape: "circle" | "ring" | "diamond" | "square" | "triangle"): { width: number; height: number; data: Uint8ClampedArray } {
  const size = 48;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  const m = size / 2;
  switch (shape) {
    case "circle":
      g.beginPath();
      g.arc(m, m, 15, 0, Math.PI * 2);
      g.fill();
      break;
    case "ring":
      g.lineWidth = 7;
      g.beginPath();
      g.arc(m, m, 12.5, 0, Math.PI * 2);
      g.stroke();
      break;
    case "diamond":
      g.beginPath();
      g.moveTo(m, m - 18);
      g.lineTo(m + 18, m);
      g.lineTo(m, m + 18);
      g.lineTo(m - 18, m);
      g.closePath();
      g.fill();
      break;
    case "square":
      g.fillRect(m - 11, m - 11, 22, 22);
      break;
    case "triangle":
      g.beginPath();
      g.moveTo(m, m - 17);
      g.lineTo(m + 17, m + 13);
      g.lineTo(m - 17, m + 13);
      g.closePath();
      g.fill();
      break;
  }
  const img = g.getImageData(0, 0, size, size);
  return { width: size, height: size, data: img.data };
}

export function registerIcons(map: MLMap) {
  for (const s of ["circle", "ring", "diamond", "square", "triangle"] as const) {
    if (!map.hasImage(`wff-${s}`)) map.addImage(`wff-${s}`, drawIcon(s), { sdf: true, pixelRatio: 2 });
  }
}

/* ------------------------------------------------------------------ */
/* GeoJSON builders                                                   */
/* ------------------------------------------------------------------ */
export interface PointProps {
  i: number;
  s: number; // score (model A)
  l: 0 | 1; // label
  o: number; // outcome index 0..3 (tp, fn, fp, tn)
  sb?: number; // score model B
  dd?: number; // diff B − A
  ag?: number; // agreement 0 both, 1 onlyA, 2 onlyB, 3 none
}

export function pointsGeoJSON(samples: Samples, visible: number[], a: ModelId, b?: ModelId): GeoJSON.FeatureCollection<GeoJSON.Point, PointProps> {
  const sa = samples.scores[a];
  const sb = b ? samples.scores[b] : undefined;
  return {
    type: "FeatureCollection",
    features: visible.map((i) => {
      const l = samples.label[i];
      const pa = sa[i] >= 0.5 ? 1 : 0;
      const o = l === 1 ? (pa ? 0 : 1) : pa ? 2 : 3;
      const props: PointProps = { i, s: sa[i], l, o };
      if (sb) {
        const pb = sb[i] >= 0.5 ? 1 : 0;
        const ca = pa === l, cb = pb === l;
        props.sb = sb[i];
        props.dd = sb[i] - sa[i];
        props.ag = ca && cb ? 0 : ca ? 1 : cb ? 2 : 3;
      }
      return {
        type: "Feature",
        id: i,
        geometry: { type: "Point", coordinates: [samples.lon[i], samples.lat[i]] },
        properties: props,
      };
    }),
  };
}

/** Square grid aggregation, ~0.27° (≈30 km). Only cells containing samples. */
export const CELL_DEG = 0.27;
export function cellsGeoJSON(samples: Samples, visible: number[], a: ModelId): GeoJSON.FeatureCollection {
  const sa = samples.scores[a];
  const cells = new Map<string, { sum: number; n: number; fires: number; x: number; y: number }>();
  for (const i of visible) {
    const x = Math.floor(samples.lon[i] / CELL_DEG);
    const y = Math.floor(samples.lat[i] / CELL_DEG);
    const k = `${x}:${y}`;
    const c = cells.get(k) ?? { sum: 0, n: 0, fires: 0, x, y };
    c.sum += sa[i];
    c.n++;
    c.fires += samples.label[i];
    cells.set(k, c);
  }
  return {
    type: "FeatureCollection",
    features: [...cells.values()].map((c, idx) => {
      const x0 = c.x * CELL_DEG, y0 = c.y * CELL_DEG, x1 = x0 + CELL_DEG, y1 = y0 + CELL_DEG;
      return {
        type: "Feature",
        id: idx,
        geometry: { type: "Polygon", coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] },
        properties: { m: c.sum / c.n, n: c.n, f: c.fires },
      };
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Layers                                                             */
/* ------------------------------------------------------------------ */
const outcomeColorExpr = ["match", ["get", "o"], 0, OUTCOME_COLOR.tp, 1, OUTCOME_COLOR.fn, 2, OUTCOME_COLOR.fp, OUTCOME_COLOR.tn];
const outcomeIconExpr = ["match", ["get", "o"], 0, "wff-circle", 1, "wff-ring", 2, "wff-diamond", "wff-square"];
const agreeColors = ["#34c77b", "#5aa9ff", "#ffb020", "#ff5468"];
const agreeColorExpr = ["match", ["get", "ag"], 0, agreeColors[0], 1, agreeColors[1], 2, agreeColors[2], agreeColors[3]];
const agreeIconExpr = ["match", ["get", "ag"], 0, "wff-circle", 1, "wff-triangle", 2, "wff-diamond", "wff-ring"];
export const AGREE_COLORS = agreeColors;

export function addDataLayers(map: MLMap, theme: Theme) {
  registerIcons(map);
  const empty: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
  if (!map.getSource("samples")) map.addSource("samples", { type: "geojson", data: empty });
  if (!map.getSource("cells")) map.addSource("cells", { type: "geojson", data: empty });
  const stroke = theme === "dark" ? "#06070a" : "#ffffff";

  // ["zoom"] must stay the top-level input; the hover factor goes into each stop.
  const hovered = ["boolean", ["feature-state", "hover"], false];
  const radius = ["interpolate", ["linear"], ["zoom"], ...[[4, 3.2], [6, 5], [9, 9], [12, 13]].flatMap(([z, r]) => [z, ["case", hovered, r * 1.6, r]])];

  map.addLayer({
    id: "density",
    type: "heatmap",
    source: "samples",
    layout: { visibility: "none" },
    paint: {
      "heatmap-weight": ["interpolate", ["linear"], ["get", "s"], 0, 0, 1, 1],
      "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 4, 0.7, 9, 2.2],
      "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 4, 10, 7, 26, 10, 50],
      "heatmap-opacity": 0.85,
      "heatmap-color": [
        "interpolate",
        ["linear"],
        ["heatmap-density"],
        0,
        "rgba(0,0,0,0)",
        0.15,
        "rgba(43,131,186,0.45)",
        0.35,
        "#4fb7a8",
        0.55,
        "#f2d15c",
        0.75,
        "#f28a2e",
        1,
        "#d7263d",
      ],
    },
  } as never);

  map.addLayer({
    id: "cells-fill",
    type: "fill",
    source: "cells",
    layout: { visibility: "none" },
    paint: {
      "fill-color": ["interpolate", ["linear"], ["get", "m"], ...SCORE_STOPS.flat()],
      "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.92, 0.72],
      "fill-outline-color": stroke,
    },
  } as never);
  map.addLayer({
    id: "cells-line",
    type: "line",
    source: "cells",
    layout: { visibility: "none" },
    paint: { "line-color": stroke, "line-width": 0.6, "line-opacity": 0.6 },
  } as never);

  map.addLayer({
    id: "pts-halo",
    type: "circle",
    source: "samples",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 9, 9, 18, 12, 24],
      "circle-color": "rgba(0,0,0,0)",
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.5, 0],
      "circle-stroke-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 1, 0],
    },
  } as never);

  map.addLayer({
    id: "pts",
    type: "circle",
    source: "samples",
    paint: {
      "circle-radius": radius,
      "circle-color": ["interpolate", ["linear"], ["get", "s"], ...SCORE_STOPS.flat()],
      "circle-stroke-color": stroke,
      "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 4, 0.6, 9, 1.4],
      "circle-opacity": 0.95,
    },
  } as never);

  map.addLayer({
    id: "sym",
    type: "symbol",
    source: "samples",
    layout: {
      visibility: "none",
      "icon-image": outcomeIconExpr,
      "icon-size": ["interpolate", ["linear"], ["zoom"], 4, 0.42, 7, 0.62, 10, 0.95],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "symbol-sort-key": ["match", ["get", "o"], 3, 0, 2, 1, 0, 2, 3],
    },
    paint: {
      "icon-color": outcomeColorExpr,
      "icon-halo-color": stroke,
      "icon-halo-width": 1.2,
    },
  } as never);
}

export function applyMode(map: MLMap, mode: LayerMode) {
  if (!map.getLayer("pts")) return;
  const vis = (id: string, on: boolean) => map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  vis("density", mode === "density");
  vis("cells-fill", mode === "cells");
  vis("cells-line", mode === "cells");
  const symbols = mode === "outcome" || mode === "agreement";
  vis("sym", symbols);
  vis("pts", !symbols && mode !== "cells");
  vis("pts-halo", mode !== "cells");

  if (mode === "outcome") {
    map.setLayoutProperty("sym", "icon-image", outcomeIconExpr as never);
    map.setPaintProperty("sym", "icon-color", outcomeColorExpr as never);
  } else if (mode === "agreement") {
    map.setLayoutProperty("sym", "icon-image", agreeIconExpr as never);
    map.setPaintProperty("sym", "icon-color", agreeColorExpr as never);
  }

  let color: unknown = ["interpolate", ["linear"], ["get", "s"], ...SCORE_STOPS.flat()];
  if (mode === "actual") color = ["match", ["get", "l"], 1, LABEL_COLOR.fire, LABEL_COLOR.none];
  if (mode === "diff") color = ["interpolate", ["linear"], ["coalesce", ["get", "dd"], 0], ...DIFF_STOPS.flat()];
  if (mode === "density") {
    map.setPaintProperty("pts", "circle-opacity", 0);
    map.setPaintProperty("pts", "circle-stroke-width", 0);
  } else {
    map.setPaintProperty("pts", "circle-opacity", 0.95);
    map.setPaintProperty("pts", "circle-stroke-width", ["interpolate", ["linear"], ["zoom"], 4, 0.6, 9, 1.4] as never);
  }
  if (mode === "density") vis("pts", true); // keep invisible points clickable
  map.setPaintProperty("pts", "circle-color", color as never);
}

export const OUTCOME_INDEX = Object.fromEntries(OUTCOMES.map((o, i) => [o, i])) as Record<(typeof OUTCOMES)[number], number>;
