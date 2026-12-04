"""
WildFireForecast – Datenexport für die Website
================================================

Liest die bereits abgeschlossenen, offiziellen Ergebnisse des
Forschungsprojekts und erzeugt daraus kompakte, statische JSON-Dateien
für das Frontend unter ``website/public/data/``.

Grundsätze
----------
* Die Forschungsdateien sind die einzige verbindliche Quelle.
  Dieses Skript liest sie ausschliesslich – es schreibt nie in
  ``data/``, ``models/`` oder ``reports/``.
* Es werden keine Modelle geladen, trainiert oder neu bewertet.
* Kennzahlen werden 1:1 aus ``final_test_comparison.csv`` übernommen.
  Zur Kontrolle werden sie aus den gespeicherten Vorhersagen
  nachgerechnet; bei Abweichungen bricht der Export ab.
* ROC- und Precision-Recall-Kurven werden aus den gespeicherten
  Testscores berechnet (reine Darstellung, keine Optimierung).
* Koordinaten und Datumsangaben stammen aus
  ``data/processed/sample_split.csv`` bzw. den Testsequenzen und werden
  über die eindeutige ``sample_id`` verknüpft. Nichts wird interpoliert
  oder erfunden.

Aufruf (aus dem Projektordner)::

    .venv/bin/python website/scripts/export_data.py
"""

from __future__ import annotations

import hashlib
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "website" / "public" / "data"

FINAL = ROOT / "reports" / "final_test"
MANIFEST = ROOT / "data" / "processed" / "sample_split.csv"
EXCLUDED = ROOT / "data" / "processed" / "samples_excluded_split_boundary.csv"
TEST_SEQ = ROOT / "data" / "processed" / "provisional" / "test_sequences.csv"
TEST_META = ROOT / "data" / "processed" / "provisional" / "baseline" / "test_metadata.csv"
INPUT_CONFIG = ROOT / "data" / "processed" / "provisional" / "input_config.json"
FEATURE_2B = ROOT / "data" / "processed" / "provisional" / "xgboost_2B" / "feature_config.json"
ITALY = ROOT / "data" / "reference" / "IT-region-01m-4326-2024.geojson"
ITALY_FILTER = ROOT / "data" / "interim" / "italy_filter_summary.csv"

MODELS = ["1A", "1B", "2A", "2B", "3A", "3B", "4A", "4B"]
THRESHOLD = 0.5  # Offizieller Schwellenwert aller acht Testskripte.
SEQ_LEN = 59
TOL = 1e-9
SHARDS = 16

# Zeitreihen, die im Prediction Explorer gezeigt werden.
# (Spalte, Umrechnung, Nachkommastellen)
SERIES = {
    "t2m": (lambda v: v - 273.15, 1),          # K -> °C
    "lst_day": (lambda v: v - 273.15, 1),      # K -> °C
    "tp": (lambda v: np.clip(v, 0, None) * 1000.0, 2),  # m -> mm
    "rh": (lambda v: v * 100.0, 1),            # Anteil -> %
    "wind_speed": (lambda v: v, 2),            # m/s
    "smi": (lambda v: v, 3),                   # Index
    "ndvi": (lambda v: v, 3),                  # Index
}
STATIC = [
    "dem", "slope", "aspect", "roads_distance", "population",
    "lc_agriculture", "lc_forest", "lc_grassland", "lc_settlement",
    "lc_shrubland", "lc_sparse_vegetation", "lc_water_bodies", "lc_wetland",
]

checks: list[dict] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    checks.append({"check": name, "passed": bool(ok), "detail": detail})
    flag = "OK " if ok else "FEHLER"
    print(f"  [{flag}] {name}" + (f" – {detail}" if detail else ""))
    if not ok:
        raise SystemExit(f"Validierung fehlgeschlagen: {name} {detail}")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def rel(path: Path) -> str:
    return str(path.relative_to(ROOT))


def r(value: float, digits: int = 6):
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    return round(float(value), digits)


def downsample_curve(x: np.ndarray, y: np.ndarray, max_points: int = 160):
    """Reduziert Kurvenpunkte für das Frontend, behält Start/Ende."""
    if len(x) <= max_points:
        idx = np.arange(len(x))
    else:
        idx = np.unique(np.linspace(0, len(x) - 1, max_points).astype(int))
    return [[r(x[i], 4), r(y[i], 4)] for i in idx]


# ----------------------------------------------------------------------
# 1. Offizielle Kennzahlen
# ----------------------------------------------------------------------
def load_official() -> pd.DataFrame:
    print("\n1) Offizielle Testkennzahlen")
    comp = pd.read_csv(FINAL / "final_test_comparison.csv").set_index("model")
    check("Acht Modelle in final_test_comparison.csv",
          sorted(comp.index) == sorted(MODELS), ", ".join(comp.index))

    family_files = ["logistic", "xgboost", "lstm", "transformer"]
    fam = pd.concat(
        [pd.read_csv(FINAL / f"{f}_test_metrics.csv") for f in family_files]
    ).set_index("model")
    cols = ["accuracy", "balanced_accuracy", "precision", "recall", "f1",
            "roc_auc", "average_precision", "tn", "fp", "fn", "tp"]
    diff = (comp.loc[MODELS, cols] - fam.loc[MODELS, cols]).abs().to_numpy().max()
    check("Familien-Metrikdateien stimmen mit Vergleichstabelle überein",
          diff < TOL, f"max. Abweichung {diff:.2e}")
    return comp


# ----------------------------------------------------------------------
# 2. Vorhersagen + Konsistenz
# ----------------------------------------------------------------------
def load_predictions(comp: pd.DataFrame) -> pd.DataFrame:
    print("\n2) Modellvorhersagen")
    frames = {}
    for m in MODELS:
        df = pd.read_csv(FINAL / f"{m}_test_predictions.csv")
        check(f"{m}: eindeutige sample_id", not df["sample_id"].duplicated().any())
        check(f"{m}: keine fehlenden Werte", not df.isna().any().any())
        check(f"{m}: Scores im Intervall [0, 1]",
              df["score"].between(0, 1).all())
        check(f"{m}: prediction == (score >= 0.5)",
              (df["prediction"] == (df["score"] >= THRESHOLD).astype(int)).all())
        frames[m] = df.set_index("sample_id").sort_index()

    ref = frames[MODELS[0]]
    for m in MODELS[1:]:
        check(f"{m}: identische Test-Samples wie {MODELS[0]}",
              frames[m].index.equals(ref.index))
        check(f"{m}: identische Labels wie {MODELS[0]}",
              (frames[m]["label"] == ref["label"]).all())

    print("\n   Nachrechnung der offiziellen Kennzahlen (nur Kontrolle)")
    for m in MODELS:
        y = frames[m]["label"].to_numpy()
        s = frames[m]["score"].to_numpy()
        p = frames[m]["prediction"].to_numpy()
        tn, fp, fn, tp = confusion_matrix(y, p, labels=[0, 1]).ravel()
        mine = {
            "accuracy": accuracy_score(y, p),
            "balanced_accuracy": balanced_accuracy_score(y, p),
            "precision": precision_score(y, p, zero_division=0),
            "recall": recall_score(y, p, zero_division=0),
            "f1": f1_score(y, p, zero_division=0),
            "roc_auc": roc_auc_score(y, s),
            "average_precision": average_precision_score(y, s),
            "tn": tn, "fp": fp, "fn": fn, "tp": tp,
        }
        worst = max(abs(float(mine[k]) - float(comp.loc[m, k])) for k in mine)
        check(f"{m}: Kennzahlen reproduzierbar aus Vorhersagen",
              worst < 1e-6, f"max. Abweichung {worst:.2e}")

    wide = pd.DataFrame({"label": ref["label"]})
    for m in MODELS:
        wide[m] = frames[m]["score"]
    return wide


# ----------------------------------------------------------------------
# 3. Geografie und Datum verknüpfen
# ----------------------------------------------------------------------
def point_in_polygon(lon: np.ndarray, lat: np.ndarray, geojson: dict) -> np.ndarray:
    """Ray-Casting gegen alle Ringe (gerade/ungerade Regel)."""
    inside = np.zeros(len(lon), dtype=bool)
    for feature in geojson["features"]:
        geom = feature["geometry"]
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        for poly in polys:
            for ring in poly:
                ring = np.asarray(ring)
                xi, yi = ring[:, 0], ring[:, 1]
                xj, yj = np.roll(xi, 1), np.roll(yi, 1)
                for a in range(len(lon)):
                    x, y = lon[a], lat[a]
                    cond = ((yi > y) != (yj > y)) & (
                        x < (xj - xi) * (y - yi) / (yj - yi + 1e-300) + xi
                    )
                    if np.count_nonzero(cond) % 2 == 1:
                        inside[a] = ~inside[a]
    return inside


def join_geo(wide: pd.DataFrame) -> pd.DataFrame:
    print("\n3) Verknüpfung mit Geografie und Datum")
    manifest = pd.read_csv(MANIFEST)
    check("sample_split.csv: eindeutige sample_id",
          not manifest["sample_id"].duplicated().any())
    test = manifest.loc[manifest["split"].eq("test")].set_index("sample_id")
    check("Test-Samples im Manifest == Test-Samples in Vorhersagen",
          set(test.index) == set(wide.index),
          f"{len(test)} Manifest / {len(wide)} Vorhersagen")

    joined = wide.join(
        test[["start_date", "end_date", "longitude", "latitude", "label", "rows"]],
        how="left", rsuffix="_manifest",
    )
    check("Join ohne fehlende Koordinaten",
          joined[["longitude", "latitude"]].notna().all().all())
    check("Join 1:1 (keine Duplikate)", len(joined) == len(wide))
    check("Labels Vorhersagedateien == Manifest",
          (joined["label"] == joined["label_manifest"]).all())
    check("Jede Zeitreihe hat 60 Tage", joined["rows"].eq(60).all())

    meta = pd.read_csv(TEST_META).set_index("sample_id")
    joined = joined.join(meta, how="left")
    check("Letzter Eingabetag für alle Samples vorhanden",
          joined["last_input_date"].notna().all())
    start = pd.to_datetime(joined["start_date"])
    end = pd.to_datetime(joined["end_date"])
    last_in = pd.to_datetime(joined["last_input_date"])
    check("end_date - start_date == 59 Tage",
          ((end - start).dt.days == 59).all())
    check("last_input_date == end_date - 1 Tag (time_idx 58 vs. 59)",
          ((end - last_in).dt.days == 1).all())
    check("Alle Zieldaten liegen in 2021–2022",
          end.dt.year.between(2021, 2022).all(),
          f"{end.min().date()} bis {end.max().date()}")
    check("Alle Startdaten liegen in 2021 oder später (keine Grenzüberschreitung)",
          (start.dt.year >= 2021).all())

    italy = json.loads(ITALY.read_text(encoding="utf-8"))
    lon = joined["longitude"].to_numpy()
    lat = joined["latitude"].to_numpy()
    inside = point_in_polygon(lon, lat, italy)
    # Sehr küstennahe Punkte können bei 1:1-Mio.-Grenzen knapp
    # ausserhalb liegen; das wird transparent dokumentiert.
    check("Koordinaten innerhalb Italiens (GISCO 1:1 Mio.)",
          inside.mean() > 0.97,
          f"{int(inside.sum())}/{len(inside)} innerhalb, "
          f"{int((~inside).sum())} küstennah ausserhalb der vereinfachten Grenze")
    joined["inside_border"] = inside

    counts = joined["label"].value_counts().to_dict()
    check("458 positive und 317 negative Test-Samples",
          counts.get(1) == 458 and counts.get(0) == 317, str(counts))
    return joined


# ----------------------------------------------------------------------
# 4. Zeitreihen der Testsamples
# ----------------------------------------------------------------------
def load_sequences(ids: pd.Index) -> tuple[dict, dict]:
    print("\n4) Historische Eingabesequenzen (time_idx 0–58)")
    cols = ["sample_id", "time", "time_idx", "label"] + list(SERIES) + STATIC
    seq = pd.read_csv(TEST_SEQ, usecols=cols)
    check("Testsequenzen: eindeutige (sample_id, time_idx)",
          not seq.duplicated(["sample_id", "time_idx"]).any())
    check("Testsequenzen: gleiche Samples wie Vorhersagen",
          set(seq["sample_id"]) == set(ids))
    check("Testsequenzen: genau 59 Tage pro Sample",
          seq.groupby("sample_id").size().eq(SEQ_LEN).all())
    check("Testsequenzen: time_idx maximal 58 (Zieltag nicht enthalten)",
          seq["time_idx"].max() == 58)
    seq = seq.sort_values(["sample_id", "time_idx"])

    series: dict = {}
    missing: dict = {k: 0 for k in SERIES}
    for sid, g in seq.groupby("sample_id", sort=True):
        entry = {"start": g["time"].iloc[0]}
        for col, (fn, digits) in SERIES.items():
            vals = fn(g[col].to_numpy(dtype=float))
            missing[col] += int(np.isnan(vals).sum())
            entry[col] = [None if np.isnan(v) else round(float(v), digits) for v in vals]
        last = g.iloc[-1]
        entry["static"] = {c: r(last[c], 4) for c in STATIC}
        series[sid] = entry
    total = len(ids) * SEQ_LEN
    print("   Fehlende Tageswerte je Variable:",
          {k: f"{v / total:.1%}" for k, v in missing.items()})
    return series, {k: round(v / total, 4) for k, v in missing.items()}


# ----------------------------------------------------------------------
# 5. Kurven
# ----------------------------------------------------------------------
def build_curves(wide: pd.DataFrame, comp: pd.DataFrame) -> dict:
    print("\n5) ROC- und Precision-Recall-Kurven aus gespeicherten Scores")
    y = wide["label"].to_numpy()
    curves = {}
    for m in MODELS:
        s = wide[m].to_numpy()
        fpr, tpr, _ = roc_curve(y, s)
        prec, rec, _ = precision_recall_curve(y, s)
        auc = np.trapezoid(tpr, fpr)
        check(f"{m}: Fläche unter exportierter ROC-Kurve == offizielle ROC-AUC",
              abs(auc - comp.loc[m, "roc_auc"]) < 1e-9)
        # Reihenfolge für PR: aufsteigender Recall
        order = np.argsort(rec, kind="stable")
        curves[m] = {
            "roc": downsample_curve(fpr, tpr),
            "pr": downsample_curve(rec[order], prec[order]),
        }
    return curves


# ----------------------------------------------------------------------
# 6. Modellbeschreibungen (aus Code und Artefakten verifiziert)
# ----------------------------------------------------------------------
def describe_models(comp: pd.DataFrame) -> list[dict]:
    cfg = json.loads(INPUT_CONFIG.read_text(encoding="utf-8"))
    fe2b = json.loads(FEATURE_2B.read_text(encoding="utf-8"))
    with_lst, without_lst = cfg["features_with_lst"], cfg["features_without_lst"]
    engineered = list(fe2b["engineered_features"].keys())

    def j(path: str) -> dict:
        return json.loads((ROOT / path).read_text(encoding="utf-8"))

    xgb2a = j("reports/xgboost/tuning/2A_best_params.json")
    xgb2b = j("reports/xgboost/tuning/2B_best_params.json")
    lstm_base = j("reports/lstm/baseline/run_info.json")
    lstm_tuned = j("reports/lstm/tuning/best_params.json")
    tr4a = j("reports/transformer/tuning/4A_best_params.json")
    tr4b = j("reports/transformer/tuning/4B_best_params.json")
    logi = j("reports/logistic_regression/baseline/run_info.json")

    spec = {
        "1A": dict(family="logistic", input="last_day", lst=False, engineered=False,
                   version="baseline", features=without_lst,
                   params={"C": logi["C"], "imputation": "median", "scaling": "standard"},
                   source="src/evaluation/final_test/test_logistic.py"),
        "1B": dict(family="logistic", input="last_day", lst=True, engineered=False,
                   version="baseline", features=with_lst,
                   params={"C": logi["C"], "imputation": "median", "scaling": "standard"},
                   source="src/evaluation/final_test/test_logistic.py"),
        "2A": dict(family="xgboost", input="last_day", lst=True, engineered=False,
                   version="tuned", features=with_lst,
                   params=xgb2a["best_parameters"],
                   source="src/evaluation/final_test/test_xgboost.py"),
        "2B": dict(family="xgboost", input="last_day_plus_windows", lst=True, engineered=True,
                   version="tuned", features=with_lst + engineered,
                   params=xgb2b["best_parameters"],
                   source="src/evaluation/final_test/test_xgboost.py"),
        "3A": dict(family="lstm", input="sequence", lst=False, engineered=False,
                   version="baseline", features=without_lst,
                   params={"hidden_size": lstm_base["hidden_size"], "num_layers": 1,
                           "learning_rate": lstm_base["learning_rate"],
                           "epochs": lstm_base["epochs"], "dropout": 0.2},
                   source="src/evaluation/final_test/test_lstm.py"),
        "3B": dict(family="lstm", input="sequence", lst=True, engineered=False,
                   version="tuned", features=with_lst,
                   params={"hidden_size": lstm_tuned["3B"]["best_params"]["hidden_size"],
                           "num_layers": 1,
                           "learning_rate": lstm_tuned["3B"]["best_params"]["lr"],
                           "batch_size": lstm_tuned["3B"]["best_params"]["batch_size"],
                           "epochs": lstm_tuned["3B"]["best_params"]["epochs"],
                           "dropout": 0.2},
                   source="src/evaluation/final_test/test_lstm.py"),
        "4A": dict(family="transformer", input="sequence", lst=False, engineered=False,
                   version="tuned", features=without_lst,
                   params={**tr4a["parameters"], "epochs": tr4a["epochs"],
                           "dim_feedforward": 128, "dropout": 0.2, "pooling": "mean"},
                   source="src/evaluation/final_test/test_transformer.py"),
        "4B": dict(family="transformer", input="sequence", lst=True, engineered=False,
                   version="tuned", features=with_lst,
                   params={**tr4b["parameters"], "epochs": tr4b["epochs"],
                           "dim_feedforward": 128, "dropout": 0.2, "pooling": "mean"},
                   source="src/evaluation/final_test/test_transformer.py"),
    }
    out = []
    for m in MODELS:
        s = spec[m]
        check(f"{m}: Feature-Anzahl == offizielle Angabe ({int(comp.loc[m, 'features'])})",
              len(s["features"]) == int(comp.loc[m, "features"]))
        row = comp.loc[m]
        out.append({
            "id": m,
            "family": s["family"],
            "version": s["version"],
            "input": s["input"],
            "lst": s["lst"],
            "engineered": s["engineered"],
            "featureCount": len(s["features"]),
            "features": s["features"],
            "params": s["params"],
            "threshold": THRESHOLD,
            "source": s["source"],
            "metrics": {
                k: r(row[k], 6) for k in [
                    "accuracy", "balanced_accuracy", "precision", "recall",
                    "f1", "roc_auc", "average_precision"]
            },
            "confusion": {k: int(row[k]) for k in ["tn", "fp", "fn", "tp"]},
            "samples": int(row["samples"]),
            "rankRocAuc": int(row["rank_roc_auc"]),
        })
    return out


def simplify_italy() -> dict:
    """Koordinaten auf 3 Nachkommastellen (≈100 m) runden, Duplikate entfernen."""
    g = json.loads(ITALY.read_text(encoding="utf-8"))
    for f in g["features"]:
        polys = f["geometry"]["coordinates"]
        new_polys = []
        for poly in polys:
            new_poly = []
            for ring in poly:
                pts = []
                for x, y in ring:
                    p = [round(x, 3), round(y, 3)]
                    if not pts or pts[-1] != p:
                        pts.append(p)
                if len(pts) >= 4:
                    new_poly.append(pts)
            if new_poly:
                new_polys.append(new_poly)
        f["geometry"]["coordinates"] = new_polys
        f["properties"] = {"name_en": "Italy", "name_de": "Italien",
                           "source": "Eurostat GISCO CNTR_RG_01M_2024"}
    g.pop("crs", None)
    return g


def write_json(name: str, payload) -> None:
    path = OUT / name
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text, encoding="utf-8")
    print(f"   {name}: {len(text) / 1024:,.0f} KB")


def main() -> None:
    print("=" * 64)
    print("WildFireForecast – Website-Datenexport")
    print("=" * 64)
    OUT.mkdir(parents=True, exist_ok=True)

    comp = load_official()
    wide = load_predictions(comp)
    joined = join_geo(wide)
    series, missing = load_sequences(joined.index)
    curves = build_curves(wide, comp)
    models = describe_models(comp)

    print("\n6) Schreibe Frontend-Daten")
    manifest = pd.read_csv(MANIFEST)
    excluded = pd.read_csv(EXCLUDED)
    italy_summary = pd.read_csv(ITALY_FILTER)
    split_counts = (
        pd.crosstab(manifest["split"], manifest["label"])
        .reindex(["train", "validation", "test"]).fillna(0).astype(int)
    )

    samples = {
        "ids": joined.index.tolist(),
        "lon": [r(v, 4) for v in joined["longitude"]],
        "lat": [r(v, 4) for v in joined["latitude"]],
        "target": joined["end_date"].tolist(),
        "lastInput": joined["last_input_date"].tolist(),
        "start": joined["start_date"].tolist(),
        "label": joined["label"].astype(int).tolist(),
        "insideBorder": joined["inside_border"].astype(bool).tolist(),
        "scores": {m: [r(v, 5) for v in joined[m]] for m in MODELS},
    }

    sources = [
        FINAL / "final_test_comparison.csv",
        *[FINAL / f"{m}_test_predictions.csv" for m in MODELS],
        MANIFEST, TEST_SEQ, TEST_META, INPUT_CONFIG, FEATURE_2B, ITALY,
    ]
    meta = {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "generator": "website/scripts/export_data.py",
        "threshold": THRESHOLD,
        "sequenceLength": SEQ_LEN,
        "targetDayAssumption": {
            "inputIndices": [0, 58],
            "targetIndex": 59,
            "verified": False,
        },
        "periods": {"train": [2006, 2019], "validation": [2020, 2020], "test": [2021, 2022]},
        "counts": {
            "italyPositives": int(italy_summary.loc[
                italy_summary["source_file"].eq("positives.csv"), "samples_italy"].iloc[0]),
            "italyNegatives": int(italy_summary.loc[
                italy_summary["source_file"].eq("negatives.csv"), "samples_italy"].iloc[0]),
            "beforeTemporalCleaning": int(len(manifest) + len(excluded)),
            "afterTemporalCleaning": int(len(manifest)),
            "excludedBoundary": int(len(excluded)),
            "split": {
                s: {"negative": int(split_counts.loc[s, 0]),
                    "positive": int(split_counts.loc[s, 1]),
                    "total": int(split_counts.loc[s].sum())}
                for s in split_counts.index
            },
            "testSamples": int(len(joined)),
            "testPositives": int(joined["label"].eq(1).sum()),
            "testNegatives": int(joined["label"].eq(0).sum()),
            "testDates": int(joined["end_date"].nunique()),
            "outsideSimplifiedBorder": int((~joined["inside_border"]).sum()),
        },
        "testDateRange": [joined["end_date"].min(), joined["end_date"].max()],
        "missingShareInSeries": missing,
        "sources": [{"path": rel(p), "sha256": sha256(p)} for p in sources],
        "validation": checks,
    }

    write_json("models.json", models)
    write_json("curves.json", curves)
    # Zeitreihen in kleine Teildateien aufteilen (Lazy Loading im Frontend).
    seq_dir = OUT / "sequences"
    seq_dir.mkdir(parents=True, exist_ok=True)
    for old in seq_dir.glob("*.json"):
        old.unlink()
    ids = list(joined.index)
    shard_of = {}
    for k in range(SHARDS):
        part_ids = ids[k::SHARDS]
        for sid in part_ids:
            shard_of[sid] = k
        write_json(f"sequences/{k:02d}.json", {sid: series[sid] for sid in part_ids})
    samples["shard"] = [shard_of[sid] for sid in ids]
    meta["sequenceShards"] = SHARDS
    write_json("italy.geojson", simplify_italy())
    write_json("samples.json", samples)
    write_json("meta.json", meta)

    print(f"\nAlle {len(checks)} Prüfungen bestanden.")
    print(f"Ausgabe: {rel(OUT)}")


if __name__ == "__main__":
    try:
        main()
    except SystemExit as exc:
        print(exc, file=sys.stderr)
        raise
