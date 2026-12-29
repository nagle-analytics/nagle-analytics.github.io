# Global Disease Outbreak Watch

## Snapshot and meaning

WHO Disease Outbreak News (DON), the latest 100 records returned by the publicly documented news API on December 28, 2026. Dates range October 2, 2024 to December 20, 2026. The direct API request from the build environment returned HTTP 403; the same official endpoint was independently retrieved via public web browsing and parsed as JSON. No example or invented observations are used.

- 100 unique notice identifiers, 76 notices with explicitly named locations, 24 with no individual country assigned.
- Country polygons: 176 Natural Earth admin-0 geometries (Antarctica excluded); Barbados, Mayotte and Réunion retain their filters and list entries, but are not drawn at the 1:110m map resolution.
- One Health topics are descriptive disease-level tags. They do not prove a transmission route for an individual notice.
- Regional/global reports are not assigned to component countries, and named countries in multi-country titles count once each. Each record still counts once in totals and the time series. Mapping is based on an explicit curated country alias list and categorization patterns, not geography inference from full report text. Extend these lists conservatively after examining newly retrieved titles.
- Dates are source publication dates, not disease onset; no classification of outbreaks as current/ended, no incidence or case counts. Reports can be repeated updates about one event.
- No report article content is copied. The public snapshot retains normalized disease, topic, geography, date, source identifier and URL.
- CDC current outbreak list and WOAH WAHIS are official external resources; no verified structured ingestion available in this review. News links to Google News and GDELT are discovery only, never incorporated in official counts. Third-party news results may not be accessible in all environments.

## Refresh

From the website root, run `python scripts/prepare-outbreaks.py`. It fetches WHO metadata and writes an atomic `data/outbreaks/reports.json` only after a validated result (minimum 80 unique eligible records). If access fails, retain the previous snapshot; do not invent reports. When direct access is unavailable, retrieve the official JSON by an approved method and run `python scripts/prepare-outbreaks.py --input downloaded-response.json --retrieved YYYY-MM-DD`. Optional `--geo-input` accepts the Natural Earth source GeoJSON; otherwise the bundled simplified map is reused.

Review all unfamiliar geography and disease labels before publishing a refreshed snapshot. Neither the script nor any scheduled refresh is automatically enabled by this private review.

## Sources

- https://www.who.int/emergencies/disease-outbreak-news/
- https://www.who.int/api/news/diseaseoutbreaknews?$top=100&$orderby=PublicationDate%20desc&$select=Title,PublicationDate,ItemDefaultUrl
- https://www.cdc.gov/outbreaks/
- https://wahis.woah.org/
- https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/
- https://www.naturalearthdata.com/about/terms-of-use/
- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson
