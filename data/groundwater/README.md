# California Groundwater Monitoring Atlas

## Public source

- [DPR WIDB source and definitions](https://calpip.cdpr.ca.gov/wellInventoryDatabase.cfm). December 1, 2025 corrected statewide CSV, sampling August 1977 through December 31, 2024. Retrieved December 24, 2026.
- [Statewide CSV](https://calpip.cdpr.ca.gov/content/well_inventory_database/20251201%20WIDB%20Update/WIDB_Statewide_197708_20241231_corrected20251201.csv), 1,437,939,415 bytes, SHA-256 `961183a4ae7bd32f596a417aed65fbe41695812ec572cf594977e611659573e4`.
- [WIDB field dictionary](https://calpip.cdpr.ca.gov/content/well_inventory_database/01282025%20WIDB%20Update/Data%20Dictionary%20197708%20to%2020231231.xlsx).
- [39th Annual Well Sampling Report](https://www.cdpr.ca.gov/report/sampling-for-pesticide-residues-in-california-well-water-2025-update/).
- [Groundwater Protection Areas](https://calpip.cdpr.ca.gov/gwpaShapeFiles.cfm), [statewide shapefile ZIP](https://calpip.cdpr.ca.gov/content/groundwater/shapefiles/ca_statewide_gwpa.zip), SHA-256 `710c97c7acd2daeb224a5a6e03d849b0021958aad3251d615227cd4ade285d1e`. Retrieved December 24, 2026.
- County outlines from the Census 2024 cartographic boundary file already used in the PUR atlas.

## Reproduce

Python 3 standard library only. Download the CSV and GWPA ZIP outside the repository, then from the repository root:

```sh
python scripts/aggregate-groundwater.py /path/to/WIDB.csv /path/to/ca_statewide_gwpa.zip
```

Default display window 2015–2024 is the latest ten complete sample years in the source. The dictionary describes DD-MON-YYYY; the delivered CSV uses DD-MON-YY (77–99 map to 1977–1999, 00–24 to 2000–2024). The year is from SDATE, not REPORT_YEAR. No partial newer year was available in this release. For later releases, update start/end and provenance explicitly, while verifying date format/field definitions.

## Counting and quality

Every retained valid source row is a chemical **analytical result**, not a sample or a unique well. The WIDB contains replicate and split records, and the source does not supply a unique analysis ID suitable for deduplication; rows are not silently deduplicated. A well tested is the number of distinct WELL_KEYs with one or more valid results within each county/year/chemical group. A well detected is the number of distinct such keys with at least one detection. Statewide and all-chemical well counts are computed as independent unions, not by summing groups. No well keys are missing among valid window observations. Individual well keys occur in only one county in the window. Chemical names use the most frequent OFFICIAL_NAME per CHEMCODE.

Recognized results use STATUS N/P/U/X/V/E/VE, optionally R-prefixed, or R alone (2021 preliminary) and finite nonnegative concentration. Detection is CONC > 0 or TRACE=TRUE or E/VE status. Trace is the latter flag or status, not a concentration imputation. R-prefixed recognized records are included and counted as preliminary separately. Explicit reporting-error DETECT_STATUS=RE, unknown statuses, nonnumeric/negative concentration and inconsistent positive/non-detect status versus concentration/trace are excluded. In this exact release, 27 source entries were non-detect status but positive or trace, and one had positive status with zero concentration and no trace flag; 28 were excluded as conflicts. Status RE is preliminary trace and is distinct from DETECT_STATUS RE probable reporting error. R-only preliminary results reported as zero with no explicit trace are classified as without reported detection, not proof of a non-detect; the dictionary notes zero may also represent values below a screening level. Field TRACE was introduced in sample year 2021, so earlier trace counts should not be compared uncritically with later years.

The source contains **3,649,534** rows, 19,634 missing/unparseable sample years across the entire source. Window rows **1,324,232**, valid **1,324,204**, detected **21,970**, of which **3,520** trace; preliminary **12,336** valid; excluded **28**. 400 observed chemical codes. 46,391 county/year/chemical and state aggregate groups. 2024 statewide: 188,759 valid, 2,837 detected, 469 trace, 5,234 wells tested, 450 wells detected. Coverage spans all 58 county names across the decade. The program asserts group arithmetic and well-detection subset constraints. Statewide row counts reconcile to county sums; statewide distinct wells are not obtained by summation. Canonical combined CSV SHA-256 `8cfed887cb2da4907c59cc12976657cf971459fabb426aefad355cd6ebc0fcd2` before Windows checkout line-ending conversion; the script splits that exact dataset into ten year CSVs and records each checksum in metadata. The combined file is not published. The metadata records source hashes and status frequencies.

## GWPA

The public DBF contains 3,865 shape feature records. They collapse to 3,840 distinct county/section designations in 31 counties; the types are Leaching, Runoff, and Leach/Runoff (mutually exclusive at the county/section level in this source). No GIS geometry or section locations enter the output; only county and category counts. This is a snapshot of regulatory designation, not the annual condition or presence of pesticides in water. Counts are not necessarily exact square miles of county area because section boundaries can be clipped; not used as acreage.

## Privacy and limits

Published aggregates contain NO well IDs, COMTRS, exact/approximate well coordinates, ownership, water-system identifiers, individual records, dates, or individual concentrations. The public source includes generalized locations for DPR-only wells and publicly reported exact coordinates from other agencies, but they are deliberately excluded. No geography finer than county is displayed. Only source links are provided for users who need official detail.

Non-detection is not proof of absence; methods and reporting limits change over time. Targeted monitoring includes different well types, contaminants, sampling reasons and source agencies; it does not estimate statewide prevalence or water safety. Detections include legacy products, degradates and trace results, not necessarily products currently registered. No health, compliance, causality, exposure or legal agricultural use determination is made. The result detection denominator is valid records, the well detection denominator is distinct wells tested, not the total county or state well population. No valid records are unavailable (not a measured zero detection rate). This is an independent visualization using public data, not an official DPR product.

