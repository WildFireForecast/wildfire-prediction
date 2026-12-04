"""Erstellt ein Audit zur zeitlichen Zuordnung der Brandereignisse pro Sample.

Dieses Skript prüft für jedes Sample aus ``positives_italy.csv`` und
``negatives_italy.csv`` unter ``data/interim/``, ob ``burned_areas`` oder
``ignition_points`` bereits vor dem Zieltag (``time_idx < 59``) oder am
Zieltag (``time_idx == 59``) auftreten und ob ``burned_area_has`` über alle
60 Tage konstant bleibt. Der Audit-Bericht wird als
``reports/validation_checks/target_timing_audit.csv`` gespeichert.
"""

from pathlib import Path
import pandas as pd

# Projektpfade relativ zum Skript definieren und Zielordner sicherstellen.
ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "interim"
REPORTS = ROOT / "reports" / "validation_checks"
REPORTS.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# 1. Datensätze laden und zeitliche Brandzuordnung pro Sample prüfen
# ---------------------------------------------------------------------------
records = []

for source, label in [("positives", 1), ("negatives", 0)]:
    df = pd.read_csv(
        DATA / f"{source}_italy.csv",
        usecols=[
            "sample_id", "time_idx", "time",
            "burned_areas", "ignition_points",
            "burned_area_has"
        ],
        parse_dates=["time"]
    )

    df = df.sort_values(["sample_id", "time_idx"])

    for sample_id, group in df.groupby("sample_id"):
        target = group.loc[group["time_idx"] == 59]
        history = group.loc[group["time_idx"] < 59]

        if len(target) != 1 or len(history) != 59:
            raise ValueError(f"Ungültige Zeitreihe: {sample_id}")

        result = {
            "sample_id": sample_id,
            "label": label,
            "target_date": target["time"].iloc[0],
        }

        for column in ["burned_areas", "ignition_points"]:
            values = pd.to_numeric(
                group[column], errors="coerce"
            )

            earlier = group.loc[
                (group["time_idx"] < 59)
                & values.gt(0),
                "time_idx"
            ]

            result[f"{column}_before_target"] = (
                not earlier.empty
            )
            result[f"{column}_first_day"] = (
                int(earlier.min())
                if not earlier.empty else None
            )
            result[f"{column}_on_target"] = (
                bool(pd.to_numeric(
                    target[column], errors="coerce"
                ).iloc[0] > 0)
            )

        result["burned_area_has_constant"] = (
            group["burned_area_has"].nunique(
                dropna=False
            ) == 1
        )

        records.append(result)

# ---------------------------------------------------------------------------
# 2. Audit-Bericht als CSV speichern
# ---------------------------------------------------------------------------
report = pd.DataFrame(records)

report.to_csv(
    REPORTS / "target_timing_audit.csv",
    index=False
)

# ---------------------------------------------------------------------------
# 3. Zusammenfassung pro Klasse auf der Konsole ausgeben
# ---------------------------------------------------------------------------
print("\n=== TARGET TIMING AUDIT ===")
print("Samples insgesamt:", len(report))

for label in [0, 1]:
    subset = report[report["label"] == label]

    print(f"\nLabel {label}: {len(subset)} Samples")

    for column in ["burned_areas", "ignition_points"]:
        print(
            f"{column} vor Zieltag:",
            int(subset[f"{column}_before_target"].sum())
        )
        print(
            f"{column} am Zieltag:",
            int(subset[f"{column}_on_target"].sum())
        )

    print(
        "Konstantes burned_area_has:",
        int(subset["burned_area_has_constant"].sum())
    )

print("\nBericht gespeichert:")
print(REPORTS / "target_timing_audit.csv")