/**
 * Typed access to the static data produced by scripts/export_data.py.
 * The website never computes its own "official" results: everything shown
 * as an official metric comes from models.json (= final_test_comparison.csv).
 */
import { useEffect, useState } from "react";

export const MODEL_IDS = ["1A", "1B", "2A", "2B", "3A", "3B", "4A", "4B"] as const;
export type ModelId = (typeof MODEL_IDS)[number];
export type Family = "logistic" | "xgboost" | "lstm" | "transformer";
export const FAMILIES: Family[] = ["logistic", "xgboost", "lstm", "transformer"];

export type MetricKey =
  | "accuracy"
  | "balanced_accuracy"
  | "precision"
  | "recall"
  | "f1"
  | "roc_auc"
  | "average_precision";

export const METRIC_KEYS: MetricKey[] = [
  "accuracy",
  "balanced_accuracy",
  "precision",
  "recall",
  "f1",
  "roc_auc",
  "average_precision",
];
export const SIMPLE_METRICS: MetricKey[] = ["accuracy", "recall", "roc_auc"];

export interface Confusion {
  tn: number;
  fp: number;
  fn: number;
  tp: number;
}

export interface ModelInfo {
  id: ModelId;
  family: Family;
  version: "baseline" | "tuned";
  input: "last_day" | "last_day_plus_windows" | "sequence";
  lst: boolean;
  engineered: boolean;
  featureCount: number;
  features: string[];
  params: Record<string, string | number>;
  threshold: number;
  source: string;
  metrics: Record<MetricKey, number>;
  confusion: Confusion;
  samples: number;
  rankRocAuc: number;
}

export interface Samples {
  ids: string[];
  lon: number[];
  lat: number[];
  target: string[];
  lastInput: string[];
  start: string[];
  label: (0 | 1)[];
  insideBorder: boolean[];
  scores: Record<ModelId, number[]>;
  shard: number[];
}

export interface Curves {
  [model: string]: { roc: [number, number][]; pr: [number, number][] };
}

export interface Meta {
  generatedAt: string;
  generator: string;
  threshold: number;
  sequenceLength: number;
  targetDayAssumption: { inputIndices: [number, number]; targetIndex: number; verified: boolean };
  periods: Record<"train" | "validation" | "test", [number, number]>;
  counts: {
    italyPositives: number;
    italyNegatives: number;
    beforeTemporalCleaning: number;
    afterTemporalCleaning: number;
    excludedBoundary: number;
    split: Record<"train" | "validation" | "test", { negative: number; positive: number; total: number }>;
    testSamples: number;
    testPositives: number;
    testNegatives: number;
    testDates: number;
    outsideSimplifiedBorder: number;
  };
  testDateRange: [string, string];
  missingShareInSeries: Record<string, number>;
  sources: { path: string; sha256: string }[];
  validation: { check: string; passed: boolean; detail: string }[];
  sequenceShards: number;
}

export type SeriesKey = "t2m" | "lst_day" | "tp" | "rh" | "wind_speed" | "smi" | "ndvi";
export const SERIES_KEYS: SeriesKey[] = ["t2m", "tp", "wind_speed", "rh", "smi", "ndvi", "lst_day"];

export interface SampleSeries {
  start: string;
  static: Record<string, number | null>;
  [key: string]: unknown;
}

const BASE = `${import.meta.env.BASE_URL}data/`;
const cache = new Map<string, Promise<unknown>>();

export function fetchJson<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    cache.set(
      path,
      fetch(BASE + path).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}: ${path}`);
        return r.json();
      }).catch((e) => {
        cache.delete(path);
        throw e;
      }),
    );
  }
  return cache.get(path) as Promise<T>;
}

export interface CoreData {
  models: ModelInfo[];
  samples: Samples;
  meta: Meta;
}

export function loadCore(): Promise<CoreData> {
  return Promise.all([
    fetchJson<ModelInfo[]>("models.json"),
    fetchJson<Samples>("samples.json"),
    fetchJson<Meta>("meta.json"),
  ]).then(([models, samples, meta]) => ({ models, samples, meta }));
}

export type AsyncState<T> = { status: "loading" } | { status: "error"; error: Error } | { status: "ready"; data: T };

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): AsyncState<T> & { retry: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ status: "loading" });
    fn().then(
      (data) => alive && setState({ status: "ready", data }),
      (error) => alive && setState({ status: "error", error }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);
  return { ...state, retry: () => setNonce((n) => n + 1) };
}

export function loadSeries(samples: Samples, index: number): Promise<SampleSeries> {
  const shard = samples.shard[index];
  const id = samples.ids[index];
  return fetchJson<Record<string, SampleSeries>>(`sequences/${String(shard).padStart(2, "0")}.json`).then((all) => {
    const s = all[id];
    if (!s) throw new Error(`Missing sequence for ${id}`);
    return s;
  });
}

/* ---------------------------------------------------------------- */

export type Outcome = "tp" | "fn" | "fp" | "tn";
export const OUTCOMES: Outcome[] = ["tp", "fn", "fp", "tn"];

export function outcomeOf(label: number, score: number, threshold = 0.5): Outcome {
  const pred = score >= threshold ? 1 : 0;
  if (label === 1) return pred === 1 ? "tp" : "fn";
  return pred === 1 ? "fp" : "tn";
}

export function familyOf(id: ModelId): Family {
  return ({ "1": "logistic", "2": "xgboost", "3": "lstm", "4": "transformer" } as const)[id[0] as "1"];
}

export function seriesColor(id: ModelId): string {
  return `var(--s-${familyOf(id)})`;
}

/** Variant A is drawn lighter/dashed, variant B solid — identity is never colour alone. */
export function isVariantB(id: ModelId) {
  return id.endsWith("B");
}
