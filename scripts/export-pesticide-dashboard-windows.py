"""Export dashboard windows from the validated, unmodified source snapshots."""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def export(source, dest, fields, keep):
    with source.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    with dest.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        writer.writerows(r for r in rows if keep(r))

pur = ROOT / "data/pesticides"
pur_source = pur / "county-pesticide-use-1990-2024.csv"
with pur_source.open(newline="", encoding="utf-8") as f:
    fields = csv.DictReader(f).fieldnames
export(pur_source, pur / "county-pesticide-use-2015-2024.csv", fields,
       lambda r: 2015 <= int(r["year"]) <= 2024)
mill = ROOT / "data/mill"
years = [str(y) for y in range(2016, 2027)]
export(mill / "pounds-sold-2015-2026.csv", mill / "pounds-sold-2016-2026.csv",
       ["ai_name", *years], lambda r: any(r[y] != "" for y in years))
