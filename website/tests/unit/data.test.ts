/**
 * Consistency checks between the exported website data and the official
 * results. These tests read the generated JSON in public/data – run
 * `npm run data` first if it is missing.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { confusionAt, metricsFrom, rocAuc } from "../../src/lib/metrics";
import { MODEL_IDS, type ModelInfo, type Samples } from "../../src/lib/data";

const dir = resolve(__dirname, "../../public/data");
const read = <T,>(f: string): T => JSON.parse(readFileSync(resolve(dir, f), "utf8")) as T;

const models = read<ModelInfo[]>("models.json");
const samples = read<Samples>("samples.json");
const meta = read<{ validation: { check: string; passed: boolean }[]; counts: { split: Record<"train" | "validation" | "test", { total: number; positive: number; negative: number }> } }>(
  "meta.json",
);

describe("exported data", () => {
  it("contains all eight models with threshold 0.5", () => {
    expect(models.map((m) => m.id).sort()).toEqual([...MODEL_IDS].sort());
    for (const m of models) expect(m.threshold).toBe(0.5);
  });

  it("has 775 test samples (458 positive / 317 negative)", () => {
    const n = samples.ids.length;
    expect(n).toBe(775);
    expect(samples.label.filter((l) => l === 1).length).toBe(458);
    expect(samples.label.filter((l) => l === 0).length).toBe(317);
    expect(new Set(samples.ids).size).toBe(n);
    for (const k of ["lon", "lat", "target", "label"] as const) expect(samples[k].length).toBe(n);
    for (const id of MODEL_IDS) expect(samples.scores[id].length).toBe(n);
  });

  it("all coordinates lie in the Italy bounding box", () => {
    for (let i = 0; i < samples.ids.length; i++) {
      expect(samples.lon[i]).toBeGreaterThan(6);
      expect(samples.lon[i]).toBeLessThan(19);
      expect(samples.lat[i]).toBeGreaterThan(35);
      expect(samples.lat[i]).toBeLessThan(48);
    }
  });

  it("target dates are within the 2021–2022 test period", () => {
    for (const t of samples.target) {
      expect(t >= "2021-01-01" && t <= "2022-12-31").toBe(true);
    }
  });

  it("every export validation check passed", () => {
    const failed = meta.validation.filter((v) => !v.passed);
    expect(failed).toEqual([]);
    expect(meta.counts.split.test).toEqual({ total: 775, positive: 458, negative: 317 });
    expect(meta.counts.split.train.total).toBe(3076);
    expect(meta.counts.split.validation.total).toBe(355);
  });
});

describe("official metrics are reproduced from the exported scores", () => {
  for (const m of models) {
    it(`model ${m.id}`, () => {
      const scores = samples.scores[m.id];
      const c = confusionAt(samples.label, scores, m.threshold);
      expect(c).toEqual(m.confusion);
      const x = metricsFrom(c);
      expect(x.accuracy).toBeCloseTo(m.metrics.accuracy, 5);
      expect(x.precision).toBeCloseTo(m.metrics.precision, 5);
      expect(x.recall).toBeCloseTo(m.metrics.recall, 5);
      expect(x.f1).toBeCloseTo(m.metrics.f1, 5);
      expect(x.balanced_accuracy).toBeCloseTo(m.metrics.balanced_accuracy, 5);
      // Scores are rounded in the export, so ROC-AUC is only checked to 3 decimals.
      expect(rocAuc(samples.label, scores)).toBeCloseTo(m.metrics.roc_auc, 3);
    });
  }
});

describe("metric helpers", () => {
  it("confusionAt counts correctly", () => {
    expect(confusionAt([1, 1, 0, 0], [0.9, 0.2, 0.7, 0.1], 0.5)).toEqual({ tp: 1, fn: 1, fp: 1, tn: 1 });
    expect(confusionAt([1], [0.5], 0.5)).toEqual({ tp: 1, fn: 0, fp: 0, tn: 0 });
  });
  it("rocAuc handles perfect, inverse and tied rankings", () => {
    expect(rocAuc([0, 0, 1, 1], [0.1, 0.2, 0.8, 0.9])).toBe(1);
    expect(rocAuc([0, 0, 1, 1], [0.9, 0.8, 0.2, 0.1])).toBe(0);
    expect(rocAuc([0, 1], [0.5, 0.5])).toBe(0.5);
  });
});
