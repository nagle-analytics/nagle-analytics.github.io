# Nagle Analytics

Nagle Analytics is a personal data-visualization site for interactive charts, sports analytics, maps, public-data stories, and visual experiments. The website presents finished and developing projects in a browsable portfolio while keeping each visualization accessible as a standalone page.

## Main pages

- `index.html` — homepage and project overview
- `viz-gallery.html` — visualization gallery
- `usl-cup-tracker.html` — interactive USL Championship season tracker
- `maps.html` — spatial-visualization projects
- `california-pesticides.html` — California county pesticide use atlas (latest ten complete years; 2015–2024 in this edition)
- `california-pesticide-sales.html` — California statewide pesticide pounds sold from public MillPay data
- `air-monitoring.html` — California pesticide air monitoring results and network expansion prioritization
- `about.html` — background and project philosophy
- `featured.html` — USL project notes, linked from Articles
- `articles.html` — public project notes and planned article topics
- `backup-index-old.html` — preserved historical backup, intentionally not linked

## Repository structure

- `assets/brand/` contains brand artwork.
- `assets/css/site.css` contains shared site foundations. `navigation.css` provides the consistent primary navigation; `editorial.css` provides the light portfolio layout for gallery, About, Maps, Articles and project notes. The homepage retains its original dark style. `usl-editorial.css` restyles the USL page without changing its chart logic.
- `assets/preview/` contains small data-derived static previews for gallery cards: selected 2026 USL team trajectories, the 2024 county bivariate map and 2016–2026 MillPay annual sales (partial 2026 distinguished), and air monitoring results. These are labeled historical snapshots, not live charts.
- `assets/usl/crests/` contains local team crest images.
- `data/usl/` contains the tracker CSV and JSON data, logs, and update diagnostics.
- `scripts/` contains the Python data-discovery and standings-update scripts.
- `.github/workflows/update-usl-standings.yml` runs the data-update workflow.

## Preview locally

The site loads data over HTTP, so serve the repository instead of opening files directly. From the repository root, run:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000/` in a browser. Stop the server with Ctrl+C.

## USL data and assets

The tracker reads historical standings from `data/usl/standings-history.csv` and the latest table from `data/usl/current-standings.json`. Other JSON files in `data/usl/` support update diagnostics. `data/usl/team-crests.json` maps team names to crest paths, colors, and team links; the matching image assets live in `assets/usl/crests/`.

`scripts/discover-usl-endpoints.py` discovers source endpoints and `scripts/fetch-usl-standings.py` prepares updated standings data. The GitHub Actions workflow runs Wednesday through Sunday at 10 p.m. Pacific and can be run manually. It fetches the known Opta feeds directly, retries transient HTTP/network failures, and only commits validated output after a successful run. Pull requests affecting the updater run tests and a live fetch without publishing data. If a run fails, inspect its Actions log; the last successful site data remains published. Endpoint discovery is an optional standalone troubleshooting script requiring Playwright; it is not needed for routine data updates.

## California pesticide atlas

The self-contained atlas uses D3 v7, the display window `data/pesticides/county-pesticide-use-2015-2024.csv` (580 county-years derived from the full versioned `county-pesticide-use-1990-2024.csv`, 2,030 county-years), and `data/pesticides/ca-counties-2024.geojson` (U.S. Census 2024 cartographic boundary file, 1:5m; CA features only, coordinates rounded to five decimals). The two distinct bases are never mixed for year-over-year comparisons: public archive disclosed pounds (1990–2024), and DPR published county totals (2015–2024), preserving the original 2024 edition. Comparison across the 2003 archive disclosure-scope break is suppressed. See data README and year-sources.json for exact sources and interpretation limits; scripts/aggregate-pur-history.py and scripts/package-pur-history.py reproduce the site data. No internal, confidential, or unpublished data are used. Annual updates must be verified and versioned. The interactive selector displays the latest ten complete official years plus any available partial edition; the earlier archive aggregates remain versioned for reproducibility.

## California pesticide sales

The standalone MillPay dashboard visualizes public statewide pounds sold by active ingredient and year (`data/mill/pounds-sold-2016-2026.csv`), displaying the latest ten complete years (2016–2025) plus the clearly identified partial 2026 release. Sales are not applied pounds, exposure, or risk. See the page source and its accompanying data README for provenance and limitations. `scripts/export-pesticide-dashboard-windows.py` constructs the display-window datasets from the validated full source history.

## California Air Monitoring Network

The dashboard independently visualizes public DPR PAMR results and the separately published expansion prioritization framework. It documents reporting periods, units, detection categories, denominators and interpretation limits. No internal, confidential or unpublished materials are published.

## Add a future project

1. Create a focused HTML page and keep project-specific styles and scripts with it unless a pattern is genuinely shared.
2. Add the project to `viz-gallery.html` and, when appropriate, the homepage.
3. Reuse the standard navigation, shared stylesheet, skip link, and `main-content` target.
4. Store project assets in a clearly named subdirectory and document any data-update process.
5. Serve locally and verify links, keyboard interaction, responsive layouts, and browser-console output before opening a pull request.

## Testing and contribution workflow

Automated checks can validate files, references, JSON, and Python syntax, but real browser interaction and viewport tests still need to be completed manually. This includes keyboard and touch behavior, chart replay and tooltips, crest rendering, reduced motion, responsive layouts, and browser-console checks.

For changes, create a feature branch from the current default branch, keep edits scoped, preview and validate locally, commit intentionally, push the feature branch, and open a pull request for review. Do not work directly on the default branch or merge until review and required checks are complete.
