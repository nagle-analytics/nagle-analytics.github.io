# California Pesticide Illness Surveillance dashboard

## Source snapshot

- [CalPIQ public query](https://apps.cdpr.ca.gov/calpiq/calpiq_input.cfm), accessed December 24, 2026. The query selector shows 2024 as the latest available incident year. All years 2015–2024 returned exactly one statewide annual total. No partial or preliminary year is included.
- [CalPIQ instructions](https://apps.cdpr.ca.gov/calpiq/misc/instructions.pdf) and [DPR surveillance program](https://www.cdpr.ca.gov/tracking-pesticide-illness/).
- Five public **summary** reports only: statewide annual totals (both agricultural use categories), annual agricultural-use totals, annual non-agricultural-use totals (validation only), type-of-exposure × year, and activity × year. No individual case descriptions, county or business records, precise locations, names or identifiers are retrieved or stored.
- The original summary form submits to `https://apps.cdpr.ca.gov/calpiq/calpiq_group.cfm` using the documented form parameters, including both start/end years, grouping variable(s), agricultural use, and the summary report flag. It does not use the detail endpoint.

## Definitions and data integrity

A case is an individual report of apparent pesticide exposure and health effects; an incident (episode) can involve one or more cases. CalPIQ includes reports evaluated as definitely, probably or possibly associated with pesticide exposure, and assigns cases to the year the incident was recognized. These are surveillance reports, not confirmed individual causal determinations, population incidence rates or a measure of risk. Neither population nor exposure denominators are supplied by these aggregate reports. Differences across years can reflect reporting, investigation and changes in program practices. Annual reports may differ from a later CalPIQ database query.

The output `annual-summary.json` contains 10 statewide annual records and 10,558 associated case records in total. The 2024 snapshot contains 917 associated cases, 703 associated incidents, 78 cases with reported disability and 24 cases with hospitalization. Counts of disability and hospitalization may overlap. Reported days do not include unknown durations, and cases with disability can include missed physical, social or work activities.

Agricultural-use counts are directly reported; remaining associated cases (statewide minus agricultural-use cases) include non-agricultural and unspecified use. The non-agricultural query was used to ensure the two known groups did not exceed total cases. No inference is made about the unknown subset or employment status. Incident counts are drawn only from the statewide annual summary, not added across groups.

Exposure type is grouped into off-site movement, residue, direct spray/squirt, spill/other direct, and other/multiple/unknown (including ingestion, other, multiple exposures and unknown). Activity is grouped into handling/application (applicator, mixer/loader, handler other/unspecified, flagger), field work, routine indoor, routine outdoor, and other/unspecified (routine unspecified, emergency response, manufacturing/formulation, mechanical, other, packaging/processing, transport/storage/disposal and unknown). Every exposure and activity set sums exactly to the official statewide associated-cases count for that year. Published group counts are at least ten or zero; no disaggregated outcome × category counts are published. Group status or employment must not be inferred from activity. Relationship strength and occupational status are not selectable grouping variables in the CalPIQ summary form.

## Reproduce

From repository root (Python 3.9+ standard library only):

    python scripts/prepare-pesticide-illness.py --first 2015 --last 2024

The script makes five read-only summary requests, checks the aggregate table schema and year coverage, checks unique rows, checks nonnegative totals and asserts category reconciliation and minimum cell size. A changed source category or schema fails rather than guessing. To reproduce the exact historical snapshot from locally saved aggregate HTML, use:

    python scripts/prepare-pesticide-illness.py --snapshot-dir /path/to/summary-html --retrieved 2026-12-24

Expected local filenames: `years.html`, `ag.html`, `nonag.html`, `exposure.html`, `activity.html`. These source tables are not committed; the public query is directly accessible. If DPR updates historical data, rerun and document the source retrieval date, revise the coverage labels, and validate before publication.

Independent visualization; not an official DPR publication or an individual health assessment.

