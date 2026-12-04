import { createContext, useContext, useMemo, type ReactNode } from "react";
import { loadCore, MODEL_IDS, useAsync, type CoreData, type MetricKey, type ModelId, type ModelInfo } from "./data";
import { ErrorBlock, LoadingBlock } from "../components/ui";

export interface Derived {
  byId: Record<ModelId, ModelInfo>;
  best: Record<MetricKey, ModelInfo> & { fewestFp: ModelInfo; fewestFn: ModelInfo };
  /** Per sample: number of models correct (official threshold). */
  correctCount: number[];
}

const Ctx = createContext<(CoreData & Derived) | null>(null);

function derive(core: CoreData): Derived {
  const byId = Object.fromEntries(core.models.map((m) => [m.id, m])) as Record<ModelId, ModelInfo>;
  const maxBy = (fn: (m: ModelInfo) => number) => core.models.reduce((a, b) => (fn(b) > fn(a) ? b : a));
  const minBy = (fn: (m: ModelInfo) => number) => core.models.reduce((a, b) => (fn(b) < fn(a) ? b : a));
  const best = {
    accuracy: maxBy((m) => m.metrics.accuracy),
    balanced_accuracy: maxBy((m) => m.metrics.balanced_accuracy),
    precision: maxBy((m) => m.metrics.precision),
    recall: maxBy((m) => m.metrics.recall),
    f1: maxBy((m) => m.metrics.f1),
    roc_auc: maxBy((m) => m.metrics.roc_auc),
    average_precision: maxBy((m) => m.metrics.average_precision),
    fewestFp: minBy((m) => m.confusion.fp),
    fewestFn: minBy((m) => m.confusion.fn),
  };
  const s = core.samples;
  const correctCount = s.ids.map((_, i) =>
    MODEL_IDS.reduce((n, id) => n + (((s.scores[id][i] >= 0.5 ? 1 : 0) === s.label[i]) ? 1 : 0), 0),
  );
  return { byId, best, correctCount };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const state = useAsync(loadCore, []);
  const value = useMemo(() => (state.status === "ready" ? { ...state.data, ...derive(state.data) } : null), [state]);
  if (state.status === "error") return <ErrorBlock error={state.error} onRetry={state.retry} />;
  if (!value) return <LoadingBlock className="min-h-[70vh]" />;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData outside DataProvider");
  return v;
}
