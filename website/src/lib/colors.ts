import type { Outcome } from "./data";

/**
 * Score colour scale for the map: low = blue/teal, medium = yellow,
 * elevated = orange, high = red. Colour is always paired with a numeric
 * value, a label and (for outcomes) a distinct symbol shape.
 */
export const SCORE_STOPS: [number, string][] = [
  [0, "#2b83ba"],
  [0.25, "#4fb7a8"],
  [0.5, "#f2d15c"],
  [0.75, "#f28a2e"],
  [1, "#d7263d"],
];

export function scoreColor(v: number): string {
  const s = SCORE_STOPS;
  if (v <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) {
    if (v <= s[i][0]) {
      const t = (v - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
      return mix(s[i - 1][1], s[i][1], t);
    }
  }
  return s[s.length - 1][1];
}

export function scoreBand(v: number): "low" | "medium" | "elevated" | "high" {
  if (v < 0.25) return "low";
  if (v < 0.5) return "medium";
  if (v < 0.75) return "elevated";
  return "high";
}

/** MapLibre interpolate expression for a numeric property. */
export function scoreExpression(prop: string) {
  return ["interpolate", ["linear"], ["get", prop], ...SCORE_STOPS.flat()] as unknown as string;
}

/** Diverging (B − A): blue (A higher) ↔ grey ↔ red (B higher). */
export const DIFF_STOPS: [number, string][] = [
  [-0.6, "#2166ac"],
  [-0.25, "#67a9cf"],
  [0, "#8a8f98"],
  [0.25, "#ef8a62"],
  [0.6, "#b2182b"],
];

export const OUTCOME_COLOR: Record<Outcome, string> = {
  tp: "#ff5b1f", // fire present, detected
  fn: "#ffc53d", // fire present, missed
  fp: "#a78bfa", // false alarm
  tn: "#5aa9ff", // no fire, correctly negative
};
/** Symbol shapes – the second, colour-independent channel. */
export const OUTCOME_SHAPE: Record<Outcome, "circle" | "ring" | "diamond" | "square"> = {
  tp: "circle",
  fn: "ring",
  fp: "diamond",
  tn: "square",
};

export const LABEL_COLOR = { fire: "#ff5b1f", none: "#5aa9ff" };

function hex(c: string) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number) {
  const x = hex(a), y = hex(b);
  const c = x.map((v, i) => Math.round(v + (y[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
