# World Football Tracker
## Sources
- [OpenFootball football.json](https://github.com/openfootball/football.json): public domain, no API key.
- [OpenFootball worldcup.json](https://github.com/openfootball/worldcup.json), [euro.json](https://github.com/openfootball/euro.json): public-domain international results (group-stage and knockout).
- The browser reads immutable local raw JSON snapshots from `data/football/`; the manifest records retrieval timestamp, source URL, SHA-256, fixture count, completed count, and latest completed result. Source data may be weeks or months behind publication date. The latest date is shown separately from retrieval date.
## Coverage
Premier League, Bundesliga, La Liga, Serie A: 2025–26 and 2026–27; Brasileirão: 2025 and 2026. FIFA World Cup 2022 and 2026, UEFA Euro 2024.
## Method
Score can be array or object with a full-time pair (both real schema variants). A fixture is counted only if two nonnegative integer full-time scores exist. Sorted by actual calendar date, not nominal matchday. Win/draw/loss = 3/1/0; sorted by points, goal difference, goals for, then alphabetical name. Administrative deductions and league-specific or tournament tie-breaks are not implemented. A group selector restricts tournament standings and points progression to group-stage games; the calendar covers all tournament matches, with extra-time and penalty scores if published. Group standings do not predict official qualification. The date slider stops at latest recorded score; blank scores are not zero and fixtures after selected date conceal known scores for replay. Form is W/D/L for last five completed games. Head-to-head is within selected league season or group.
## Refresh
Run `python scripts/prepare-football.py` at review checkout root. It retrieves official OpenFootball raw JSON, validates basic score/match schema, writes snapshots and manifest. A failed retrieval causes nonzero exit; review manifest coverage and dates before deploying; no automatic public publication in this build. 
