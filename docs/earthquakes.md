# Earthquake Monitor

- Official catalog: https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson (public USGS GeoJSON summary format).
- HTTP response verified 200, `Access-Control-Allow-Origin: *`. User-triggered refresh requests this fixed URL only, with credentials omitted and timeout. The local snapshot works offline through the site's own HTTP origin and remains if refresh fails.
- Snapshot: USGS feed generation UTC 2026-12-29 05:12:56. Data compacted from 10,460 USGS events to 10,317 earthquake entries. Excludes non-earthquake event types; each plotted event requires valid time and coordinates. Reported negatives/missing magnitudes preserved, excluded by magnitude threshold except all-reported option. Depth boundaries at 70 and 300 kilometers.
- Period selectors anchor to the data generation timestamp. Time-lapse progresses within the selected period; no future forecasts or warning service. Feed updates may change preliminary values. Detection completeness is not uniform. Globe shows the visible hemisphere; flat world map shows all points.
- Regenerate using `python scripts/prepare-earthquakes.py` (stdlib). The optional input filename allows an archived unmodified GeoJSON snapshot. Validate before replacing the hosted snapshot.
- Basemap Natural Earth 1:110m land, public domain, https://www.naturalearthdata.com/about/terms-of-use/; obtained from https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson.
