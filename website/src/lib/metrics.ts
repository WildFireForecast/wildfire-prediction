/**
 * Metric helpers used ONLY for the exploratory threshold analysis and for
 * consistency tests. Official numbers are always read from models.json.
 */
import type { Confusion } from "./data";

export function confusionAt(labels: number[], scores: number[], threshold: number): Confusion {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (let i = 0; i < labels.length; i++) {
    const p = scores[i] >= threshold;
    if (labels[i] === 1) p ? tp++ : fn++;
    else p ? fp++ : tn++;
  }
  return { tp, fp, tn, fn };
}

export function metricsFrom(c: Confusion) {
  const total = c.tp + c.fp + c.tn + c.fn;
  const precision = c.tp + c.fp === 0 ? 0 : c.tp / (c.tp + c.fp);
  const recall = c.tp + c.fn === 0 ? 0 : c.tp / (c.tp + c.fn);
  const specificity = c.tn + c.fp === 0 ? 0 : c.tn / (c.tn + c.fp);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return {
    accuracy: total === 0 ? 0 : (c.tp + c.tn) / total,
    precision,
    recall,
    specificity,
    f1,
    balanced_accuracy: (recall + specificity) / 2,
  };
}

/** Rank-based ROC-AUC (Mann–Whitney U with tie correction). */
export function rocAuc(labels: number[], scores: number[]): number {
  const idx = scores.map((s, i) => [s, i] as const).sort((a, b) => a[0] - b[0]);
  const ranks = new Array<number>(scores.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[idx[k][1]] = r;
    i = j + 1;
  }
  let nPos = 0, sumPos = 0;
  labels.forEach((l, k) => {
    if (l === 1) {
      nPos++;
      sumPos += ranks[k];
    }
  });
  const nNeg = labels.length - nPos;
  return (sumPos - (nPos * (nPos + 1)) / 2) / (nPos * nNeg);
}
