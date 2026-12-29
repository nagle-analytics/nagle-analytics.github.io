# Nagle Analytics — Global data studio

A ground-up, separate redesign of the Nagle Analytics portfolio, with four collection themes and nine D3 dashboards. The studio is an independent, noncommercial educational project, separate from California Pesticide Data Explorer.

## Browse the studio

| Collection | Dashboard | Source and scope |
|---|---|---|
| Markets | [Market Intelligence](market-intelligence.html) | SEC EDGAR company facts for 24 curated public companies; sector fundamentals and optional TradingView-hosted quote/candlestick/market heatmap widgets, no redistributed exchange price dataset. [Methods](docs/markets.md) |
| Sports | [World Football Tracker](world-football.html) | OpenFootball completed results for five domestic leagues; FIFA World Cup and UEFA Euro selected tournament editions; coverage and snapshots indicated, not live. [Methods](docs/football.md) |
| Sports | [Formula 1 Race Lab](formula-1.html) | OpenF1 historical race, lap, pit, tire and bounded telemetry samples; initially three 2025 races. [Methods](docs/formula1.md) |
| People & Health | [World Population Atlas](world-population.html) | UN WPP 2024, 237 countries or areas and a world aggregate, 1950–2100; estimates and medium projections separate, age-by-sex series. [Methods](docs/population.md) |
| People & Health | [Global Disease Outbreak Watch](disease-outbreaks.html) | WHO DON official notice metadata, 100 reports; CDC, WOAH and news discovery linked separately. Reports are not case counts or comprehensive active-outbreak determinations. [Methods](docs/outbreaks.md) |
| People & Health | [Global Development Atlas](global-development.html) | World Bank WDI, 217 economies, indicators and paired series through 2024; missing values separate. [Methods](docs/development.md) |
| People & Health | [Global Displacement & Migration](global-displacement.html) | UNHCR country aggregates and displacement stocks, 2015–2025; origin–asylum links are stocks, not movements or travel paths. [Methods](docs/displacement.md) |
| Our Planet | [Earthquake Monitor](earthquakes.html) | USGS recent snapshot and optional public data refresh; magnitude/depth, time lapse, globe and official links. Not an emergency alert service. [Methods](docs/earthquakes.md) |
| Our Planet | [Planet Climate Dashboard](planet-climate.html) | NASA GISTEMP v4 annual, monthly and selected mapped grid periods; data through November 2026. [Methods](docs/climate.md) |

## Local development

From the directory containing index.html, run `python -m http.server 8000` and open http://localhost:8000. Browser fetches of local JSON/CSV require an HTTP origin; directly opening index.html as a file is not equivalent to the hosted site.

- `assets/css/site.css`: shared shell, mobile layout, and four independent palettes.
- `assets/js/site.js`: shared navigation and footer.
- `assets/vendor/d3-7.9.0.min.js`: pinned D3 build with vendor license.
- `data/`: verified public snapshots with source metadata and notes; no credentials or private data.
- `scripts/`: data preparation and validated automated refresh runner.
- `docs/`: detailed sources, methods, limitations and refresh directions.

## Publication and updates

The site is a noncommercial educational portfolio. Source-specific terms apply; no market-price dataset is redistributed. Refresh cadence and validation details are in [Automatic data updates](docs/automatic-data-updates.md). Review source terms, attribution and data validation before adding or updating datasets. The California Pesticide Data Explorer remains a separate project.
