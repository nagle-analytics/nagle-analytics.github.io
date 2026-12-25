# California pesticide air monitoring dashboard

## Source snapshot and scope

- [DPR Air Monitoring program](https://www.cdpr.ca.gov/environmental-monitoring/air-monitoring/).
- [Pesticide Air Monitoring Results (PAMR) CSV](https://www.cdpr.ca.gov/wp-content/uploads/2026/09/pamr_output.csv), September 30, 2026 public posting, monitoring results through March 31, 2026, downloaded Dec 24, 2026. SHA-256 and exact row count in metadata.json. No unpublished data or results used.
- [PAMR public dictionary](https://www.cdpr.ca.gov/wp-content/uploads/2025/09/pamr_data_dictionary.pdf).
- [DPR September 30 recall notice](https://www.cdpr.ca.gov/2026/09/30/dpr-statement-on-cdfa-recalling-and-voiding-of-13-d-and-methyl-bromide-air-monitoring-data/): 1,3-D and methyl bromide tests conducted Oct 24, 2025–Jun 30, 2026, affecting samples collected from early October 2025. The source lacks test dates; the dashboard retains official void codes rather than inferring a void from collection date.
- [March 2026 AMN expansion framework XLSX](https://www.cdpr.ca.gov/wp-content/uploads/2026/03/cdpr_amn_expansion_prioritization_framework.xlsx), downloaded Dec 24, 2026. Five stations in the February 2026 worksheet; 34 candidate community rows with valid GEOIDs; 19 AB617 community boundary records. Fumigant and OP rank kept separately; NA ranks remain null. The workbook contains no coordinates for individual proposed community locations, so the chart plots ranks and percentiles rather than inventing station positions.
- [November 18, 2026 county selection](https://www.cdpr.ca.gov/2026/11/18/dpr-identifies-counties-for-air-monitoring-network-expansion-seeks-public-input-on-community-selection/): Imperial, San Joaquin, Stanislaus, Tulare. The March community list is historical planning evidence, not the updated November community shortlist.
- County reference geometry: existing `data/pesticides/ca-counties-2024.geojson` (U.S. Census 2024 cartographic boundary file; see PUR data documentation).

## Interpretation and integrity

The CSV has 126,902 raw rows, 126,866 unique result records for the dashboard, 58 distinct site codes, 41 exact chemical names, 11 distinct study codes and 17 sample years (2010–2026). Dated result identity is (site code, sample ID, collection start date, chemical). Thirty-six repeated 2024 records for site 257-G and sample 257-G01283 (September 30, 2024) have identical ppb values or category and flag; they differ in flow metadata, and one record also differs in ng/m³. Because the dashboard uses ppb only, these 36 repeated records are counted once. A repeated sample ID with two different collection dates in 2018 remains separate. The script asserts all duplicate ppb/category/flag values agree; a later conflicting duplicate fails rather than silently chooses one. This is a descriptive aggregation, not an official correction of DPR's data.

All source categories are retained: case-insensitive ND (117,159 source rows before deduplication), Trace (4,886), numeric ppb (4,485), V (255), NR (117). No numeric substitutions for ND/Trace/NR/V. Detection denominator = ND + Trace + quantifiable. Any detection numerator = Trace + quantifiable. A "valid result" is operationally a row with ND, Trace or numeric concentration; it is not a determination of laboratory quality. A row with a non-NULL quality flag is included by default unless the flag filter is applied. The flag filter excludes all non-NULL flags, including official void rows; the user can always view default including flags. An unavailable result is not a non-detect.

For the 2024 Study 257 AMN, the deduplicated snapshot yields ND 7,737, Trace 200, quantifiable 220, NR 36 and no V: 8,193 total result records and 8,157 valid results. The [official annual report](https://www.cdpr.ca.gov/wp-content/uploads/2025/11/2024_amn_report_2025.pdf) reports 8,192 analyses, 221 quantifiable and 200 trace (page 10). The snapshot's 36 repeated records and the report's result definitions/time of extraction can explain some differences; do not claim exact report reproduction. Default uses 2024, the last fully Published AMN year in this specific CSV, even though an updated official 2025 annual report has subsequently appeared. The CSV itself labels 2025 and 2026 Preliminary. 2026 is partial. Status is a property of the source release, not inferred from publication dates.

A multi-residue sample produces many chemical result rows, so numbers do not represent sample counts. Active/Inactive is the status reported for that public snapshot, not a historical classification. Site codes are not merged across locations or study types. Cross-year and cross-study comparisons are descriptive, sensitive to site coverage, sampling frequency, analytical methods, detection limits and panel composition. Monthly concentration series show maxima of quantifiable ppb results only, not annual average, acute/subchronic/chronic exposure or regulatory compliance. No cross-chemical sum of concentrations, screening or hazard indices is calculated.

## Reproduce

Download the exact public source CSV and workbook above. From repo root run, with Python 3.10+ and only standard library:

    python scripts/prepare-air-monitoring.py /path/to/pamr_output.csv /path/to/framework.xlsx

The script writes `metadata.json`, `expansion.json` and one `monthly-YYYY.json` for each available year. The grouped array schema is in metadata.json. Group keys are collection year (filename), month, site index, chemical index, preliminary flag and quality-flag indicator. Counts are ND, Trace, quantifiable, void and no-result, followed by maximum numeric ppb (null if no quantifiable result). All source result categories are accounted for; no site/chemical observations are imputed. Source hashes in metadata allow verification. Source CSV remains directly available from DPR; the dashboard CSV export contains filtered annual summaries by exact site code and chemical.

To update to a newer public snapshot: review source definitions, release dates, partial-year labels and recall notices before running the script. Update the explicitly pinned source URLs/date, then validate counts and the annual report comparisons before deployment. Do not use work-in-progress datasets.

Independent visualization; not an official DPR product.
