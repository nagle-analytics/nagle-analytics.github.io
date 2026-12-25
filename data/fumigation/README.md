# 1,3-Dichloropropene public quarterly use dashboard

Source: [DPR quarterly use summary](https://www.cdpr.ca.gov/environmental-monitoring/air-monitoring/), [Q3 2026 workbook](https://www.cdpr.ca.gov/wp-content/uploads/2026/10/1_3d_data_use_summary.xlsx), and [release information](https://www.cdpr.ca.gov/wp-content/uploads/2026/10/information_1-3d.pdf). DPR reports coverage 2024-01-01 to 2026-09-30, updated 2026-10-30. Retrieved 2026-12-24. Workbook SHA-256 and totals in source.json. No internal data consulted.

The workbook contains 8,775 data rows plus heading, column names and a footer. Each (YEAR, USE_NO) pair is unique in this specific release. Counts are source records, not necessarily unique physical application events. The output comprises 1,119 groups of year, month, county, reported region, commodity and FFM code. Six records have unknown FFM codes, retained with Unknown. 32 counties are represented. No identifiers, exact date/time, product, grower, section, township or narrower spatial information is exported. No inference regarding compliance, quantities emitted, toxicity, health risk or exposure.

- Pounds active ingredient: sum of POUNDS OF 13D as reported.
- ATP: sum of ATP_13D as reported, not recalculated; adjustment reflects the published application factor, not observed emissions or air concentrations.
- Treated acres: sum of ACRES TREATED only when UNIT_AREA=A and value present. Three records excluded, one in 2024 with missing area and two in 2025 of another unit. The count of contributing records is exported separately; cumulative area is not unique land area.
- 1,3-D records are all CHEMICAL_CODE 573. Source counts and pounds reconcile to the aggregate.
- Default Jan–Sep comparison for all years avoids equating partial 2026 to complete 2024 or 2025. When a full available period is selected Oct–Dec 2026 are unpublished, not zero. Months with no matched records within the covered dates are zero reported records/pounds, not proof of no use; unavailable acre values not imputed.
- The source is preliminary and revisions may occur. Use field fumigation method code as supplied without inference about regulatory permission; see [official FFM descriptions](https://www.cdpr.ca.gov/wp-content/uploads/2026/02/1-3_dichloropropene_field_fumigation_requirements_2026.pdf).

Reproduce using Python 3: `python scripts/aggregate-13d.py [path-to-workbook.xlsx]`. The script reads the public source (or provided local copy) and checks release title, field schema, row count and year coverage; updates should be reviewed before rerunning for a new edition. Decimal sums are exported at eight decimal places. No raw workbook is checked into the site.

County geometry: same public Census 2024 county GeoJSON as the [PUR atlas](../pesticides/README.md).
