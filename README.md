# Nagle Analytics

Independent public-data dashboards for California pesticide use, sales, environmental monitoring, oversight, and public health. All data are drawn from official publicly available sources; these visualizations are not official agency products or health/risk assessments.

## Dashboard portfolio

- `california-pesticides.html` — California Pesticide Use Atlas
- `1-3-d-fumigation.html` — 1,3-D Use & Fumigation Trends
- `california-pesticide-sales.html` — California Pesticide Sales
- `air-monitoring.html` — California Air Monitoring Network
- `surface-water.html` — California Surface Water Pesticide Atlas
- `groundwater.html` — California Groundwater Monitoring Atlas
- `produce-residues.html` — Fresh Produce Pesticide Residue Explorer
- `pesticide-enforcement.html` — Pesticide Enforcement & Compliance
- `pesticide-illness.html` — Pesticide Illness Surveillance

The dark animated homepage links to the nine dashboards. The light editorial gallery, maps, methods and About pages use a consistent navigation. Sources, scope, reporting periods and limitations are documented on each dashboard and with its data files.

## Structure and reproduction

- `assets/css/` — shared navigation and page styles.
- `assets/js/` — D3 interactive charts and filters.
- `assets/preview/` — data-derived card previews.
- `data/` — public aggregate snapshots, source metadata and associated README files.
- `scripts/` — reproducible data preparation and validation.

### Pesticide use and sales

PUR displays the latest ten official complete years, 2015–2024, with 2014 archive comparison for 2015. The complete verified public archive (1990–2024) remains in the repository for reproducibility. The statewide line defaults to the 2024 annual report Table 16, separately from the county snapshots. No partial official PUR release is included. MillPay displays ten complete years 2016–2025 plus partial 2026, in a matched reporting-year control. Sales are not pesticide use. See individual data READMEs.

### Environmental monitoring, residue and compliance

These datasets use different sampling, reporting and measurement definitions. Site/chemical result counts do not represent exposed people or statewide environmental prevalence. Published aggregate data preserve reporting limitations; missing and unavailable values are kept distinct from zeros. The data processing documentation provides direct official source links.

## Preview locally

Serve the project root over HTTP, e.g. `python -m http.server 8000`, and open http://localhost:8000. Verify mobile and desktop navigation, accessibility, controls and source links before publishing changes. Keep full public source history, version snapshots and test data preparation before updating any dashboard.
