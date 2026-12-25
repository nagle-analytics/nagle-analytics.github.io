# California pesticide enforcement and compliance — methods

Independent visualization of publicly accessible California Department of Pesticide Regulation (DPR) enforcement data. Snapshot retrieved December 24, 2026. **Activity is not a violation or compliance rate.** The underlying data cannot establish case-level relationships or the population of regulated operations/applications. Differences in scale, timing, county reporting and oversight practices affect counts.

## Sources and exact periods

The [official enforcement page](https://www.cdpr.ca.gov/enforcement/) links the underlying English accessible workbooks and the official dashboard.

| Public workbook | Source record period | Input rows | Publication-facing total |
|---|---|---:|---:|
| [Inspections](https://www.cdpr.ca.gov/wp-content/uploads/2026/03/inspections.xlsx) | Jan 2020–Jun 2025 | 82,710 monthly count rows | 115,000 reported inspections |
| [Investigations](https://www.cdpr.ca.gov/wp-content/uploads/2025/12/enf_investigations.xlsx) | Jan 2020–Jun 2025 | 52,206 count rows | 9,590 reported investigations |
| [Enforcement response](https://www.cdpr.ca.gov/wp-content/uploads/2025/12/enforcement_response.xlsx) | Jan 2020–Sep 2025 | 47,545 count rows | 17,886 reported responses |
| [Restricted material permits](https://www.cdpr.ca.gov/wp-content/uploads/2025/12/restricted_material_permits.xlsx) | Jan 2020–Jun 2025 | 14,916 count rows | 267,996 combined category counts, not unique operators |
| [Notices of intent](https://www.cdpr.ca.gov/wp-content/uploads/2025/12/notices_of_intent.xlsx) | Jan 2020–Sep 2025 | 7,345 count rows | 494,203 combined NOI/inspection counts, not unique events |
| [DPR oversight](https://www.cdpr.ca.gov/wp-content/uploads/2025/12/dpr_oversight.xlsx) | Jan 3, 2020–Jun 30, 2025 | 2,003 unique oversight inspection rows | 2,003 statewide oversight inspections |
| [County civil penalties](https://www.cdpr.ca.gov/wp-content/uploads/2026/10/cac_admin_civil_penalties-092024_092026.xlsx) | Incident window Sep 1, 2024–Sep 30, 2026; last dated row Aug 31, 2026 | 1,547 code-section rows | 1,066 distinct county–Notice of Proposed Action (NOPA) pairs |

The SHA-256 hashes, source sheet titles, row counts and exact observed source months/dates are in [dashboard.json](../data/pesticide-enforcement/dashboard.json). No name, respondent, license, inspection identifier, case number or raw case record is in the output.

## Aggregation

1. Select rows with actual monthly dates (or dates for separate oversight and penalties). Count values must be nonnegative integers; retain explicit zero; do not infer missing count rows.
2. Clean only whitespace (including nonbreaking and zero-width spaces) in public categories. For investigations use the combined investigation type and reportability category; for enforcement responses use the combined response type and subtype. In inspections the accessible spreadsheet collapses subcategories to common labels, often with multiple rows per county/month/category. The published source instructs readers to view *total counts*. Accordingly sum all published count values within each key, not deduplicate equal numerical rows. Preserve the overall source-row sum (115,000; 29,832 distinct county-month-category groups). Inspection category definitions are sourced from the workbook. Reported categories are activity measures.
3. Group by year/county/category; the count is the sum across present months, and the reporting-month count is the number of distinct present months for that group. The compact JSON annual row schema is [year, county array index, source category array index, reported count, present months]. At all-category selection, count and represented category-months are summed across categories. Potential category-months = selected county count × number of months in source reporting interval that year × selected category count. The coverage indicator is *structural* only, not completeness of local reporting or legal compliance. For example 2024 statewide inspection count = 23,090 with 5,472 of 5,568 possible groups (98.3%).
4. Partial year 2025 is drawn with a contrasting pattern and labeled Jan–Jun for inspections/investigations/permits; Jan–Sep for notices and responses. Years 2020–2024 have full source calendar-year intervals, although local records may be missing. No annual extrapolation. The map shares the site's baseline county geometry at `data/pesticides/ca-counties-2024.geojson` and counts all 58 counties, shading absent groups separately instead of filling with zero.
5. NOI descriptive comparison uses only county-months where both the Notices of Intent and Pre-application Inspections count groups exist. Matched row schema: [year, county index, NOI counts, pre-application inspection counts, matched months]. Ratio = 100 × matched inspection count / matched NOI count; denominator zero means unavailable. This is not a case-linked inspection percentage and **not** an assessment of the statutory agricultural pre-application site inspection requirement: agricultural and non-agricultural NOI denominators cannot be isolated in the public workbook. The 2024 statewide matched counts are 8,355/68,031 (=12.3 per 100), 675 matched county-months. The NOI comparison uses its own period even when the selected activity is only available through June.
6. Statewide DPR oversight totals come from unique inspection numbers used only inside the script to count rows and verify uniqueness. Do not infer a county from the ID. Civil penalty counts use county + NOPA composite as a distinct-case proxy; a single case may have multiple code rows. Repeated and varying final-fine amounts within cases preclude an unambiguous dollar total; no sums or respondent-level details are published. These views are independent of activity/year/county filters.

## Reproduce

From repository root (Python 3.10+):

```sh
python -m pip install openpyxl
python scripts/build-pesticide-enforcement.py --out data/pesticide-enforcement/dashboard.json
python -m http.server 8000
# visit http://localhost:8000/pesticide-enforcement.html
```

The builder downloads the seven exact official workbooks to a temporary directory or optional `--cache`, checks the counts and uses only aggregates. No raw workbooks are required or committed. Run against the documented snapshot hashes for exact reproduction; changed source releases may change counts and date periods. Review source schema, reporting windows, category labels and interpretation before publishing updates. The static site uses D3 v7.9.0 and the existing county geometry; interaction and CSV export consume the same aggregate data.

## QA

The source-row counts, aggregate sums, 58 county names and exact source periods were checked. In local Chromium, default 2024 inspection count was 23,090, coverage 58/58 and 98.3%, matched NOI ratio 12.3. Tested switching 2025 (12,834 inspection counts, Jan–Jun), changing to enforcement responses (Jan–Sep), selecting Alameda using keyboard map controls, clearing county, selecting category, reset and responsive desktop/mobile viewports. No full-year comparison is made with a partial-year total.
