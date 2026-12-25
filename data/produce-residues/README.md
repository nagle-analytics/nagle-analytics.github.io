# California Fresh Produce Pesticide Residue Explorer

Independent Nagle Analytics visual exploration of the public California Pesticide Residue Monitoring Program (CPRMP) result spreadsheets. Source: [DPR Residue Monitoring](https://www.cdpr.ca.gov/residue-monitoring/). Retrieved December 24, 2026. This dashboard is independent; it is not an official agency product.

## Scope and reconciliation

| Workbook year | Unique laboratory IDs | Included samples | Positive | No positive | Tolerance flag* |
|---|---:|---:|---:|---:|---:|
| 2020 | 2,892 | 2,892 | 1,884 | 1,008 | unavailable |
| 2021 | 3,444 | 3,444 | 2,146 | 1,298 | unavailable |
| 2022 | 3,348 | 3,348 | 2,098 | 1,250 | unavailable |
| 2023 | 3,632 | 3,544 | 2,163 | 1,381 | 96 |
| 2024 | 3,081 | 3,032 | 1,837 | 1,195 | 97 |

2020–22 lack a Sample Type field; all laboratory IDs are included. These may include follow-up or duplicate samples (not identifiable). Counts differ from original-sample annual-report denominators. For 2023–24, exact `Original Sample` records only, excluding 87 follow-up and 1 duplicate sample in 2023, and 47 follow-up and 2 duplicate samples in 2024.

2023–24 totals, detections, no-positive counts, tolerance findings, NTE and OT counts exactly reconcile to DPR’s [2023 report p.4](https://www.cdpr.ca.gov/wp-content/uploads/2025/07/2023california_pesticide_residue_monitoring_program_report.pdf) and [2024 report p.5](https://www.cdpr.ca.gov/wp-content/uploads/2026/11/2024-CPRMP-Annual-Report.pdf). Domestic/imported/unknown counts also match: 2023 2,023/1,486/35 and 2024 1,745/1,256/31. Older annual spreadsheet downloads (2015–19) were not located after searching the DPR reports directory, official WordPress media/report index and legacy residue-program URL; they are excluded rather than inferred from historical report plots.

## Methods and fields

- Source input filenames, SHA-256, worksheet row count, inclusion scope, excluded sample categories and reconciliation checks appear in `provenance.json`.
- The analytical unit is a laboratory number within a workbook year. The code checks distinct commodity, origin and sample type per laboratory ID. Blank IDs are not samples. The workbooks contain multiple pesticide rows for each laboratory ID, including positive and non-detect component rows. A sample is positive if one or more named pesticides have a positive numerical reported concentration in ppm. Numeric zero or explicit no-detect placeholders support a no-positive classification only when the sample has no positive values. A missing or unrecognized result on its own is not treated as zero.
- Distinct positive reported pesticide names per sample are deduplicated. Pesticide labels preserve source wording with whitespace/case formatting normalized. A laboratory result with no positive concentration is not a measure of chemical-specific test coverage. No assertion is made about metabolites, isomers or toxicological additivity.
- Commodity strings preserve source category labels, except trimming/whitespace/case normalization. Labels can change across workbooks; an apparently missing label may reflect changed classification. No guessed crosswalk. Origin is the reported growing source, not the place sampled. California-labeled samples are separate from other US states or US-unspecified; the latter includes Puerto Rico. Unknown remains distinct. Original country labels are retained with explicit mainland China and Fiji display normalization.
- *Tolerance findings only for 2023–24 original samples:* NTE is explicitly `NTE` or `No Tolerance Established` on a positive result; OT is a numeric positive ppm greater than the numeric published tolerance. A sample can have both types, counted once in the combined flag. Exempt, NA, blank and unrecognized tolerances are not interpreted as NTE. These are historical reported findings, not a current determination of legal status, actual exposure or risk. Older years omit tolerance findings because scope and code meanings could not be reconciled reliably; zero numeric counts for ineligible years in the CSV must not be interpreted as zero findings. `tolerance_eligible` is the denominator. The 2023 and 2024 annual report counts include 96 and 97 findings respectively; 80/28 and 71/35 NTE/OT overlap.
- No rate is rendered for n<10. Targeted monitoring is deliberately not representative of all California produce. Cross-commodity, origin and year comparisons are descriptive within sampled groups and depend on selection and laboratory panels; detection does not imply an unsafe food or a health risk.

## Aggregate schema

`samples.csv`: one record per workbook year × source commodity label × origin group × origin. `total`, `detected`, `none`, `unknown` sample counts, `one`, `two`, `three_plus` counts by distinct positive pesticide names, `tolerance_eligible`, `tolerance_flag`, `nte`, `ot`. No laboratory IDs, exact sample dates, sites, growers, business names, brands or addresses.

`pesticides.csv`: one record per year × pesticide name. `samples_detected` is number of included samples with a positive result for that pesticide. Counts across pesticides overlap. No complete per-pesticide tested denominator is available.

## Reproduction

Python 3.10+ standard library only. Run from the repository root:

```sh
python scripts/build_produce_residues.py --input-dir /path/to/private-workbooks --output-dir data/produce-residues
```

If the workbooks are not already in the input directory as YYYY.xlsx, the script retrieves the official public source URLs. Keep raw workbooks outside the repo; only aggregate files belong in this site. The script checks identities, outcome partitions and exact recent official annual totals before writing outputs. Serve the website using a local HTTP server (e.g. `python -m http.server`); do not open via file:// because D3 loads the aggregate CSV.
