# Unattended public-source refresh
The published dashboard is a static snapshot, with TradingView and USGS's optional
in-page refresh using provider data. A scheduled cloud task checks accepted public
sources and publishes validated, substantive snapshot changes. This does not make
every dashboard live, and a checked date is not a guarantee that the source has
new data. Page timestamps label actual source observations or retrievals.

| Dashboard | Scheduled source check | Data handling |
| --- | --- | --- |
| Earthquake Monitor | Daily | USGS all-month rolling feed; new observations and revisions replace the validated rolling snapshot. On-page optional refresh stays independent. |
| Disease Outbreak Watch | Daily | Latest 100 official WHO DON notices; metadata only. CDC, WOAH and news links remain external. |
| World Football Tracker | Daily | OpenFootball known seasons, including current/previous domestic seasons and current major tournament editions. Preserve validated fixtures/results if a source is missing or loses completed matches. Not live scores. |
| Market Intelligence | Weekly | SEC Company Facts annual filing snapshots for all curated 24 companies; refuse a partial watchlist. TradingView prices/heatmaps remain provider-hosted and require no stored quote updates. |
| Formula 1 Race Lab | Weekly | OpenF1 historical races only, at least 48 hours after scheduled race end; add up to two verified previously absent races per run, newest first, and optional bounded telemetry. Retain old snapshots and respect public access/rate restrictions. |
| Planet Climate Dashboard | Monthly (after regular monthly NASA release) | GISTEMP annual/monthly tables, gridded layers only when tables change (or deliberate force recheck), require same newest month across all tables/grid. |
| Global Development Atlas | Monthly | World Bank WDI with dynamic candidate years and latest paired GDP/life expectancy/population observation; missing observations remain missing. |
| Global Displacement & Migration | Monthly | UNHCR complete annual stocks, not provisional mid-year estimates; preceding year eligible after June. Require whole validated annual coverage and retain previous on incomplete release. |
| World Population Atlas | Monthly | Current UN WPP 2024 medium release; probe official versioned source binaries for newer editions and compare current-source fingerprints. A detected newer release requires validation of schema and official historical/projection boundary before changing the edition (do not relabel the 2024 projection as a measurement). |

## Command
From canonical site root (data/) or the Site's hosted source repository
(dist/data/), run:

```bash
python scripts/refresh-data.py --validate-current
python scripts/refresh-data.py --groups earthquakes outbreaks football
python scripts/refresh-data.py --groups earthquakes outbreaks football --apply
python scripts/refresh-data.py --groups markets formula1 --apply
python scripts/refresh-data.py --groups climate development displacement population --apply
```

The first command validates all current snapshots offline without network or writes; the second is a dry-run with source requests, and no baseline data is changed. The runner creates
a temporary same-filesystem staging directory containing only the selected
datasets and preparation code. It parses every candidate JSON, validates
required schema, coverage, counts, release dates and major non-regression
criteria against the last good snapshot, then compares semantic data signatures
ignoring only retrieval/generation metadata. It atomically promotes each changed
validated group when `--apply` is used. Invalid, partial, stale or inaccessible
candidates retain the previous group; valid changes in other groups may still be
published. No credentials or private data are stored.

Only deploy if final `REFRESH_RESULT` JSON lists a nonempty `changed` array
and `apply` is true. Failures are listed in `failed` with diagnostics; read log
lines for individual retained source seasons/races. Check live website data
URLs and visible dashboard labels after a successful release. If deployment
fails, retain the live version and retry the verified source revision once.
Review repeated source errors, new schema/version warnings, or unavailable
coverage rather than weakening validation thresholds blindly. Changes to CSS,
navigation, credentials, provider permissions, other repositories, and scripts
are outside routine data updates.

The climate script requires NumPy/SciPy in addition to Python; the other
preparation scripts use the Python standard library. Population inputs are
compressed UN source files cached in the local untracked `.refresh-cache/`
directory. `--force` rechecks heavy downloads. WPP fingerprint checks are
only retained after validation and successful local application. The cache is
not part of the deployment archive. SEC fair access uses the public Nagle
Analytics site as identification (or the explicitly configured SEC_USER_AGENT),
not personal information; if a source denies access retain existing data.
