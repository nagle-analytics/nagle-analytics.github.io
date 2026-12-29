#!/usr/bin/env python3
"""Download and compact the official USGS monthly snapshot (stdlib only)."""
import json, pathlib, urllib.request, datetime
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'data/earthquakes'
URL='https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson'
def compact(d):
    events=[]
    for f in d['features']:
        p=f['properties']; c=f['geometry']['coordinates']
        if p.get('type')=='earthquake' and len(c)>=3 and isinstance(p.get('time'),(int,float)):
            events.append([f['id'],p.get('mag'),p.get('place'),p['time'],*c[:3],p.get('magType'),p.get('status')])
    return {'generated':d['metadata']['generated'],'source':URL,'retrieved':datetime.datetime.now(datetime.timezone.utc).isoformat(),'events':events}
if __name__=='__main__':
    import sys
    OUT.mkdir(parents=True,exist_ok=True)
    if len(sys.argv)>1:
        with open(sys.argv[1]) as f: d=json.load(f)
    else:
        with urllib.request.urlopen(URL,timeout=90) as f: d=json.load(f)
    result=compact(d)
    assert result['events'] and result['generated']
    (OUT/'snapshot.json').write_text(json.dumps(result,separators=(',',':')))
    print(len(result['events']),result['generated'])
