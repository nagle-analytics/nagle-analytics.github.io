# California Surface Water Atlas — Public SURF data

This independent visualization uses only DPR's public result workbooks and county-level site inventory. It does not include any unpublished results, individual sampling coordinates, site names, site codes, record IDs, or private files.

## Sources

Official public files, downloaded December 24, 2026:

* [SURF Water 2010–2017](https://www.cdpr.ca.gov/wp-content/uploads/2026/06/surf_water_data_2010-2017.xlsx)
* [SURF Water 2018–2025](https://www.cdpr.ca.gov/wp-content/uploads/2026/06/surf_water_data_2018-2025.xlsx)
* [SURF Sediment all years](https://www.cdpr.ca.gov/wp-content/uploads/2026/06/surf_sediment_data_all.xlsx)
* [DPR site table (June 15, 2026)](https://www.cdpr.ca.gov/wp-content/uploads/2026/06/table_of_dpr_sampling_site_june_15_2026.xlsx)
* [DPR Surface Water program](https://www.cdpr.ca.gov/environmental-monitoring/surface-water/)
* [June 22, 2026 SURF update](https://www.cdpr.ca.gov/2026/06/22/2026-surface-water-database-surf-update/)
* [Official Power BI explanation](https://www.cdpr.ca.gov/wp-content/uploads/2026/11/about_surf_powerbi.pdf)

The official program page identifies the May 2026 update, with collection through August 2025. The June 2026 downloadable workbooks are the pinned data source. The display includes the last ten full calendar years in that snapshot (2015–2024) and partial 2025. Calendar-year coverage does **not** imply all monitoring results for that year have been reported or that sampling is representative of the whole year.
Water's latest collection date is August 19, 2025; sediment's latest is May 22, 2025. No 2026 samples were present. The two water source files have 666,574 + 461,812 = 1,128,386 total rows; the all-year sediment file has 437,634. Only the 2015–2025 rows enter the atlas; older water and sediment years remain available directly from DPR.

## Integrity checks

| Matrix | ND | Trace | Quantifiable | Unavailable | Total |
|---|---:|---:|---:|---:|---:|
| Water | 670,358 | 64,541 | 69,485 | 0 | 804,384 |
| Sediment | 237,912 | 50 | 14,698 | 0 | 252,660 |

Total retained: 1,057,044 public result records. All selected records have valid sample dates, unique Record IDs within their matrix, and positive LOQ fields. All numeric positive results are at or above their corresponding LOQ and have no T flag. All T-flagged rows have zero in the source concentration field, so no numeric trace concentrations are imputed. The transformation distinguishes ND (zero and no T), Trace (T), quantifiable (positive value >= positive LOQ without T), and unavailable (other unclassifiable rows). We observed zero unavailable classifications in this pinned snapshot; future files may contain them and they are excluded from the valid denominator. The quantifiable detection rate = quantifiable count / (ND + Trace + quantifiable). Trace percentage uses the same denominator; the detection-only chart stacks Trace and quantifiable to make both visible. A reported zero does not prove zero concentration.

Water records include 10,591 without mapped county; sediment records include 30,988. Keep these in totals and as an explicit Unknown county category but not on the county map. There are also 366 water and 100 sediment rows lacking a chemical name in the workbook ("NA"); keep these as Unknown analyte but exclude this category from named-chemical rankings and individual chemical concentration charts. Every group count is conserved, including unknown categories. The metadata lists all data source and sample-type categories. Source and physical matrix can be filtered independently. Sample records span diverse studies, including filtered and whole water, overland flow, bed and suspended sediment, and unknown sample types, so the "all" filters combine heterogeneous designs. Do not interpret the aggregate distribution as a population estimate, water quality standard, exposure, hazard or compliance.

In 2024, water has 58,608 result records (49,820 ND, 3,128 trace, 5,660 quantifiable, 637 unknown county); sediment has 21,810 (21,222 ND, zero trace, 588 quantifiable, 5,817 unknown county). 2025 partial counts are 4,525 water and only 94 sediment. No automatic year-over-year partial-year comparisons are made.

Concentration values retain the exact numerical workbook PPB field within physical matrix; the maximum of quantifiable observations is shown only for a named analyte. Water and sediment values are not combined, converted or directly compared. This atlas does not infer dry-weight versus wet-weight conventions or apply organic-carbon normalization. The official Power BI applies aquatic-life benchmarks and sediment NOAEC values under additional receiving-water and study-selection criteria; this visualization deliberately does not replicate those exceedance metrics.

The site workbook contains 412 unique DPR site codes, among 32 California counties plus 3 entries with county labelled Ocean. This is an inventory, not a count of monitored sites in a particular year. Only county counts and aggregate site types are serialized; actual site IDs, names, locations and coordinates are not propagated. The county geometry reuses the existing PUR map's U.S. Census 2024 cartographic boundary GeoJSON.

## Reproduction

Python 3.11+ standard library only. Download the four exact workbooks to a private temporary folder and run:

    python scripts/prepare-surface-water.py water2010.xlsx water2018.xlsx sediment.xlsx sites.xlsx

The script streams the XLSX sheet XML, validates the column header and sample date, verifies selected record-ID uniqueness within each matrix, classifies result rows, and aggregates by sample year/month, exact county, exact analyte name, data source and sample type. No individual site or sample information is kept in the output. Compressed monthly group arrays are one gzip JSON file per matrix/year, and the group schema and all index dictionaries are in metadata.json. Each group contains category counts and maximum quantifiable concentration, or null if no quantified result. Metadata also includes exact source-file SHA-256 and byte lengths, raw and selected counts, date coverage, annual totals, source and sample-type counts, unknown-category counts and the county-level DPR inventory. The script asserts each year's grouped count matches the raw selected count. The browser decompresses standard gzip via DecompressionStream (modern web browsers); official source file links remain available if loading fails.

When refreshing to a newer release, verify source URLs and filenames, raw column and code definitions, latest actual date within each matrix, calendar coverage, date of release, source hashes and count invariants, and revise the explicit displayed date range and methods text before publishing. No unpublished internal data should be substituted. This is an independent public-data explorer, not an official DPR communication.
