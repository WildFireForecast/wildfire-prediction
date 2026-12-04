"""Prüft die zeitliche Konstanz von ``burned_area_has`` über alle 60 Tage.

Dieses Skript liest ``sample_id``, ``time_idx`` und ``burned_area_has`` aus
``positives_italy.csv`` und ``negatives_italy.csv`` unter ``data/interim/``,
prüft pro Sample, ob der Wert über die gesamte Zeitreihe konstant bleibt oder
sich verändert, und zählt die positiven Werte an ausgewählten Stichtagen
(``time_idx`` 0, 58 und 59).
"""

from pathlib import Path
import pandas as pd

# Projektpfad und Eingabeordner relativ zum Skript definieren.
ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "interim"

for name in ["positives", "negatives"]:
    # -----------------------------------------------------------------------
    # 1. Datensatz laden und Konstanz von burned_area_has pro Sample prüfen
    # -----------------------------------------------------------------------
    df = pd.read_csv(
        DATA / f"{name}_italy.csv",
        usecols=["sample_id", "time_idx", "burned_area_has"]
    )

    df["burned_area_has"] = pd.to_numeric(
        df["burned_area_has"], errors="coerce"
    )

    counts = df.groupby("sample_id")[
        "burned_area_has"
    ].nunique(dropna=False)

    print(f"\n=== {name.upper()} ===")
    print("Samples:", len(counts))
    print("Konstant über alle Tage:", (counts == 1).sum())
    print("Wert verändert sich:", (counts > 1).sum())

    # -----------------------------------------------------------------------
    # 2. Positive Werte an ausgewählten Tagen (Start, letzter Input, Zieltag)
    # -----------------------------------------------------------------------
    for day in [0, 58, 59]:
        target = df[df["time_idx"] == day]
        print(
            f"Tag {day}:",
            (target["burned_area_has"] > 0).sum(),
            "positive Werte"
        )

print("\n=== ZEITLICHE PRÜFUNG ABGESCHLOSSEN ===")