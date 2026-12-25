# California MillPay pounds sold dashboard data

## Source and snapshot
- California Department of Pesticide Regulation (DPR), [MillPay Pounds Sold Data](https://apps.cdpr.ca.gov/docs/mill/), file `MillPayPoundsSold.csv` ([direct CSV](https://apps.cdpr.ca.gov/docs/mill/MillPayPoundsSold.csv)).
- Listing updated 2026-10-01; retrieved 2026-12-24. Original file SHA-256: `b98a0798a8bd4817b66e98899fa20aebd49c8992bd7876d34fd5a6748857cef3`.
- [Mill Assessment program](https://www.cdpr.ca.gov/mill-assessment/): assessment is a fee at first pesticide sale into/within California. Sales are self-reported, with quarterly reporting. This file contains pounds of active ingredient sold by ingredient name and year, not sales dollars or fee amounts. It has no county, crop, product, or exposure fields.

## Transformation and validation
- `pounds-sold-2015-2026.csv` pivots the source from one row per ingredient-year to one row per exact ingredient name with year columns; each original numeric text value is preserved without rounding. Absent source rows are blank, never imputed as zero.
- Source 10,949 records; 1,061 exact ingredient names; calendar years 2015–2026; zero duplicate ingredient-year keys; zero missing/invalid values in the published rows. Eleven negative records are kept as published (no cause inferred). Exact equality of all unpivoted local and original values was checked programmatically.
- Local CSV SHA-256: `baf36f896d832cc07c8be1d3dad6fabe78075b25fdc436c6a4b2aab00d5f86b0`.
- Annual totals sum every reported value (including negatives). For reference, 2024 total is 843,440,984.4939385 lb and 2025 total is 714,223,411.5775495 lb based on the source snapshot; 2025 vs 2024 is about -15.3%. Display-only rounding; no trend smoothing.
- Rankings sort positive reported values descending for the selected year; ties alphabetical. No hazard, exposure, or risk ranking is implied.
- 2026 is a current-year incomplete snapshot. The source listing provides an update date but not exact coverage dates; 2026 is styled separately, and year-over-year percentage comparisons are suppressed for it. Historical values may be revised.
- Purchases/sales and applied use are different measures and reporting systems, with differing scope and timing. Do not equate them or subtract the two to infer unreported applications.

Independent analysis by Nagle Analytics. Not an official DPR publication.

## Visible dashboard window
The dashboard and `pounds-sold-2016-2026.csv` download cover 2016-2025 complete calendar years plus 2026 partial. Only ingredient names with at least one record in this window are included in the download; original values and blanks remain intact. The full validated 2015-2026 file is retained and 2015 is the comparison baseline only for 2016. Reproduce the public window with `python scripts/export-pesticide-dashboard-windows.py`.
