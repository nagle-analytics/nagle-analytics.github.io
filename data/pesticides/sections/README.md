# County COMTRS drill-down
Independent Nagle Analytics visualization, December 28, 2026.

Click a California county, choose an active ingredient (chemical code) from the selected county/year, or return to the statewide view. Section data are loaded only for the selected county; geometry and bounded compressed year bundles are cached during the session. The statewide county map, rankings, chart, trend and county downloads remain unchanged.

## Sources and method

- [DPR California Public Land Survey System, 2025 release](https://calpip.cdpr.ca.gov/plssFiles.cfm). Statewide California Albers NAD83 polygon shapefile; exact join to DPR `CO_MTRS` (11-character county/meridian/township/range/section key). Union geometries sharing a key, simplify 12 metres with topology preserved, round projected coordinates to metres for display. Non-section Bay/Delta, Lake Tahoe and Salton Sea pseudo-keys are not included. The DPR grid extends beyond surveyed BLM lands and is intended for DPR reporting, not authoritative parcel boundaries. No application coordinates or grower identifiers are published.
- [DPR public annual PUR archives](https://files.cdpr.ca.gov/pub/outgoing/pur_archives/), 2014–2024. Archive SHA-256 hashes match the existing county atlas sources. The selected year is 2015–2024; 2014 appears only as the prior-year comparator. Chemical labels are from that year's archive `chemical.txt`. All chemical codes recorded in the selected county/year appear in the selector, including codes only reported at county level; selecting one without mapped numeric records shows the no-data map.
- Production agriculture record IDs A, B, 1, E, 4, F, following DPR's [references and definitions](https://www.cdpr.ca.gov/wp-content/uploads/2024/12/pur_references_definitions.pdf). Sum finite disclosed `LBS_CHM_USED` by exact COMTRS and chemical code; exclude records without a matching section or known chemical code. Blank pounds are excluded, not converted to zero. If no numeric pounds exist for a section/chemical, retain null. Public disclosure restrictions mean these totals may differ from published county-wide totals. No hidden chemical identities or quantities are inferred. Some older archive rows lack a chemical code and/or location (commonly undisclosed); their numeric pounds, if any, are reported in the unmapped subtotal.
- All-ingredient view aggregates numeric disclosed pounds across codes. Year-on-year change is calculated using comparable disclosed numeric pounds on the same archive basis and a positive prior value. Missing, zero-prior and blank-only records have no percentage change. A gray section is not evidence of no use.
- Bivariate colors reuse the statewide palette; section volume classes are <100 lb, 100–<1,000 lb, ≥1,000 lb (smaller geographic units). Change classes: falling below −5%, stable ±5%, rising above +5%, and no comparable prior. These are descriptive, not risk or compliance thresholds. Pesticide pounds are not toxicity, exposure or health risk.
- The selected county summary and statewide charts retain the user-selected published/archival basis. The local section map is **always** public archive agricultural disclosure only. Nonagricultural monthly summary records lack specific COMTRS and cannot be assigned to sections. Do not equate section subtotal to full county totals.

## Data and validation

`index.json` maps two-digit DPR county code and year to a compressed year bundle. Each `geometry.json.gz` contains section features in planar metres, keyed by exact `CO_MTRS`; each year bundle contains public aggregates `[geometry index, chemical code, numeric pounds or null, blank-pound record count]`, county/year chemical labels, record and pound reconciliation totals. `manifest.json` records the original geometry SHA-256 and annual archive hash plus every county/year coverage total. No raw files are committed. The data package covers 58 counties × 11 archive years, 163,807 distinct section polygons (including multipart sections), and 5,138,857 section/chemical/year aggregates across 31,006,952 mapped chemical rows. `test-pur-sections.py` validates all 638 county-years, source hashes, unique joins, disclosed-pound sums, and recorded row reconciliations.

Reproduce in a temporary cache outside the repository:
```
python -m pip install polars pyshp shapely requests
PUR_SECTION_CACHE=/path/to/temp/cache python scripts/build-pur-sections.py
python scripts/test-pur-sections.py
```
Use the original locked source snapshot, and review a new archive/boundary release before replacing it. The current section bundles are compressed with standard gzip, with lazy in-browser decompression; no third-party requests, scripts or personal data are required.
