#!/usr/bin/env python3
"""Retrieve CalPIQ statewide aggregate summary tables, never case-level records.

Run: python scripts/prepare-pesticide-illness.py [--snapshot-dir path] [--first 2015 --last 2024]
When --snapshot-dir is supplied, read the four previously saved summary HTML files
years.html, ag.html, nonag.html, exposure.html, activity.html and make no requests.
"""
import argparse
from collections import defaultdict
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
import json
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ENDPOINT = 'https://apps.cdpr.ca.gov/calpiq/calpiq_group.cfm'
SOURCE = 'https://apps.cdpr.ca.gov/calpiq/calpiq_input.cfm'
QUERIES = {
    'years': ('Both', '0', 'Year of Incident', '1'),
    'ag': ('Ag', '1', 'Year of Incident', '1'),
    'nonag': ('Non-ag', '2', 'Year of Incident', '1'),
    'exposure': ('Both', '0', 'Type Of Exposure, Year of Incident', '6,1'),
    'activity': ('Both', '0', 'Activity, Year of Incident', '7,1'),
}
EXPOSURE = {
    'Off-Site Movement': 'Off-site movement',
    'Residue': 'Residue',
    'Direct Spray/Squirt': 'Direct spray / squirt',
    'Spill/Other Direct': 'Spill / other direct',
    'Ingestion': 'Other / multiple / unknown',
    'Multiple Exposures': 'Other / multiple / unknown',
    'Other': 'Other / multiple / unknown',
    'Unknown': 'Other / multiple / unknown',
}
ACTIVITY = {
    'Applicator': 'Handling / application',
    'Mixer/Loader': 'Handling / application',
    'Handler (Other or Unspecified)': 'Handling / application',
    'Flagger': 'Handling / application',
    'Field Worker': 'Field work',
    'Routine Indoor': 'Routine indoor',
    'Routine Outdoor': 'Routine outdoor',
    'Routine (Other or Unspecified)': 'Other / unspecified',
    'Emergency Response': 'Other / unspecified',
    'Manufacturing/Formulation': 'Other / unspecified',
    'Mechanical': 'Other / unspecified',
    'Other': 'Other / unspecified',
    'Packaging/Processing': 'Other / unspecified',
    'Transport/Storage/Disposal': 'Other / unspecified',
    'Unknown': 'Other / unspecified',
}

class SummaryTable(HTMLParser):
    def __init__(self):
        super().__init__(); self.active = False; self.rows = []; self.row = None; self.cell = None
    def handle_starttag(self, tag, attrs):
        if tag == 'table' and dict(attrs).get('summary') == 'Summary report table':
            self.active = True
        if self.active and tag == 'tr':
            self.row = []
        if self.active and tag in ('td', 'th'):
            self.cell = ''
    def handle_endtag(self, tag):
        if self.active and tag in ('td', 'th') and self.cell is not None:
            self.row.append(' '.join(self.cell.split())); self.cell = None
        if self.active and tag == 'tr' and self.row is not None:
            self.rows.append(self.row); self.row = None
        if self.active and tag == 'table':
            self.active = False
    def handle_data(self, data):
        if self.active and self.cell is not None:
            self.cell += data

def get_summary(name, first, last, snapshot):
    if snapshot:
        html = (snapshot / (name + '.html')).read_text(encoding='utf-8-sig')
    else:
        ag, code, grouping, gcode = QUERIES[name]
        fields = dict(startYear=first, endYear=last, agNonAgList=code,
            pesticideRadioGroup='SuperClass', cbSummary='on', groupingChooseSourceList=gcode,
            paramStartYear=first, paramEndYear=last, paramGrouping=grouping, paramAgUse=ag,
            paramActivity='', paramExposureType='', paramExpTypeDrift='', paramIsDriftBystanders='N',
            paramSuperClass='', paramPesticideName='', paramIntendedUse='',
            paramApplicationSite='', paramCounty='', paramIncidentSetting='', driftrad='A')
        req = Request(ENDPOINT, data=urlencode(fields).encode(), headers={'User-Agent': 'Nagle Analytics public aggregate data snapshot', 'Referer': SOURCE})
        with urlopen(req, timeout=120) as response:
            html = response.read().decode('utf-8', 'replace')
    parser = SummaryTable(); parser.feed(html)
    if len(parser.rows) < 2 or 'Total Cases (a)' not in parser.rows[0]:
        raise ValueError(f'No recognized summary table for {name}')
    return parser.rows

def annual(rows, years):
    if rows[0][0] != 'Year of Incident*' or rows[0][2] != 'Total Incidents':
        raise ValueError(f'Unexpected annual schema: {rows[0]}')
    result = {}
    for row in rows[1:]:
        y = int(row[0])
        assert y not in result and len(row) == 7
        values = [int(x.replace(',', '')) for x in row[1:]]
        assert all(v >= 0 for v in values)
        result[y] = values
    assert set(result) == set(years)
    return result

def grouped(rows, years, recode, total):
    if rows[0][1] != 'Year of Incident*' or rows[0][2] != 'Total Cases (a)':
        raise ValueError(f'Unexpected grouped schema: {rows[0]}')
    labels = list(dict.fromkeys(recode.values()))
    metrics = {y: dict.fromkeys(labels, 0) for y in years}; seen = set()
    for row in rows[1:]:
        item, y, count = row[0], int(row[1]), int(row[2].replace(',', ''))
        assert (item, y) not in seen and count >= 0
        seen.add((item, y)); metrics[y][recode[item]] += count
    for y, g in metrics.items():
        assert sum(g.values()) == total[y][0], (y, g, total[y])
        assert all(v == 0 or v >= 10 for v in g.values()), (y, g)
    return metrics

def build(first, last, snapshot, retrieved):
    years = list(range(first, last+1))
    # The submission is to the summary-only endpoint. No detailed reports are requested.
    tables = {name: get_summary(name, first, last, snapshot) for name in QUERIES}
    total, ag, nonag = [annual(tables[name], years) for name in ['years', 'ag', 'nonag']]
    exposures = grouped(tables['exposure'], years, EXPOSURE, total)
    activities = grouped(tables['activity'], years, ACTIVITY, total)
    records = []
    for y in years:
        cases, episodes, disability_days, disability_cases, hospital_days, hospital_cases = total[y]
        assert ag[y][0] + nonag[y][0] <= cases
        assert 0 <= episodes <= cases and 0 <= disability_cases <= cases and 0 <= hospital_cases <= cases
        records.append(dict(year=y, cases=cases, episodes=episodes,
            disabilityDays=disability_days, disabilityCases=disability_cases,
            hospitalDays=hospital_days, hospitalCases=hospital_cases,
            agriculture=ag[y][0], otherUse=cases-ag[y][0],
            exposure=exposures[y], activity=activities[y]))
    return dict(source=SOURCE, summaryEndpoint=ENDPOINT, retrieved=retrieved,
                first=first,last=last,records=records)

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--snapshot-dir', type=Path)
    p.add_argument('--first',type=int,default=2015);p.add_argument('--last',type=int,default=2024)
    p.add_argument('--retrieved',default=date.today().isoformat())
    p.add_argument('--out',type=Path,default=Path('data/pesticide-illness/annual-summary.json'))
    args = p.parse_args()
    result = build(args.first,args.last,args.snapshot_dir,args.retrieved)
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(f"Validated {len(result['records'])} annual statewide records; total associated cases {sum(r['cases'] for r in result['records']):,}")

if __name__ == '__main__':
    main()

