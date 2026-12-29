# World Population Atlas — data notes and reproduction

The page is a static D3 visualization, using only locally bundled data derived from the UN World Population Prospects 2024 (WPP 2024). It does not depend on a browser API key or external data requests.

## Official sources

- [WPP 2024 landing page and documentation](https://population.un.org/wpp/)
- [Demographic indicators, medium variant (gzip CSV)](https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz)
- [Population by five-year age group and sex, medium variant (gzip CSV)](https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_PopulationByAge5GroupSex_Medium.csv.gz)
- [Natural Earth public-domain map data](https://www.naturalearthdata.com/about/terms-of-use/); 1:110m admin 0 country geometries at [the Natural Earth vector repository](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson).

All 237 UN countries/areas with a WPP ISO3 identifier, and the official UN World aggregate (not the sum of map features), are retained over 1950–2100; 1950–2023 are historical estimates, 2024 onward are medium-variant projections. The UN medium series includes an extra 2101 row, not displayed. No synthetic fills, interpolations, extrapolations or made-up values. Estimates may be modeled. Projections depend on assumptions and are not forecast certainty.

## Derived data

The script filters for LocTypeName Country/Area or LocID 900 (World), and medium variant. The demographic fields are TPopulation1July (thousands converted to persons), TFR (births per woman), LEx (both-sex life expectancy at birth), and MedianAgePop (both-sex median age). The share aged 65+ is reconstructed from age counts. Pyramid bars are percentages of the total population by five-year group and sex, rounded to 0.001 percentage points. Selected countries share a common pyramid horizontal axis scale in each year. Values are rounded for display; visual tooltips are not a substitute for source precision.

Natural Earth includes a different set of territories from UN WPP. Its simplified map includes geometries associated with 173 country/area codes. 64 are in country selectors and rankings but not represented individually at this scale. French Southern and Antarctic Lands is shown as no match. Mapped features do not imply boundary, sovereignty or population allocation claims. Antarctica is excluded from map view. Special map aliases (Somaliland to Somalia, Northern Cyprus to Cyprus, Kosovo to XKX) associate geometry with corresponding WPP statistical code where possible, not a separately counted population. Use the native WPP tables for detailed boundary-sensitive analysis. Map categories are fixed thresholds, not changing year-by-year quantiles.

The audit file identifies the unjoined geometry, unrepresented country codes, source files and units. As a simple reconciliation check, the world estimate is 8,091,734,930 in 2023 and the medium projection is 10,180,160,751 in 2100. All 238 series have 151 years and complete values for the five displayed indicators. Age rows contain 21 five-year bands including 100+.

## Reproduction

Run `python scripts/prepare-population.py` from the repository root. The script downloads and caches the public CSV files and Natural Earth geometry; use `--cache PATH` to choose a different directory. The full compressed UN inputs total approximately 46 MB. Derived JSON files total approximately 11 MB, with per-country pyramid files loaded on demand, and the two initial map/indicator files totaling approximately 1.4 MB. The page does not claim to be continuously updated; a future WPP release should be deliberately reviewed and the metadata/boundary year changed accordingly.
