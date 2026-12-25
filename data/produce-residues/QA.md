# QA · December 24, 2026

- Ran aggregation script using Python 3.14.3 on all five downloaded XLSX files; source SHA-256 recorded in provenance.json. Distinct laboratory IDs and metadata consistency checked for every included sample; all outcome partitions sum to total.
- 2023/2024 exact agreement with annual reports: total, detected/no positive, NTE, OT and combined tolerance-finding sample counts. 2024 California-labelled count 920, with 597 positive, 323 no positive and 17 tolerance-finding samples. 2023/24 domestic/foreign/unknown counts also reconcile.
- No raw workbooks, sample identifiers, business/grower names, addresses, collection dates, case numbers, or brands in published aggregates.
- Actual entry point served locally over HTTP with shared site CSS and D3 7.9.0, tested in Chrome 159 headless: desktop 1440×1080 and mobile 390×844. Latest default metrics exact; 2023, 2020 and California filters exact; initial/reset, chart commodity selection, table search work. Mobile document scroll width = viewport width (390 px); no JS runtime exceptions.
- Desktop/mobile screenshots visually inspected. Older annual files are identified as different workbook scope rather than presented as original-sample trend. No unverified historical files included.
