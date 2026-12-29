#!/usr/bin/env python3
"""Fetch one driver / one quick completed lap per curated race; bounded telemetry queries."""
import urllib.request,urllib.parse,urllib.error,json,time,datetime,pathlib,hashlib
out=pathlib.Path(__file__).resolve().parents[1]/'data/formula1'
manifest=json.loads((out/'manifest.json').read_text())
for row in manifest['sessions']:
 p=out/row['file'];payload=json.loads(p.read_text())
 if payload.get('telemetry'): continue
 laps=[r for r in payload['data']['laps'] if r['date_start'] and r['lap_duration'] and not r['is_pit_out_lap'] and r['lap_number']>1]
 if not laps: print('No complete telemetry lap',row['key'],flush=True);continue
 lap=min(laps,key=lambda x:x['lap_duration']);start=datetime.datetime.fromisoformat(lap['date_start']);end=start+datetime.timedelta(seconds=lap['lap_duration'])
 q=urllib.parse.urlencode({'session_key':row['key'],'driver_number':lap['driver_number'],'date>':start.isoformat(),'date<':end.isoformat()})
 url='https://api.openf1.org/v1/car_data?'+q
 for i in range(4):
  try:
   time.sleep(2.2)
   raw=urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'NagleAnalytics/1.0'}),timeout=60).read()
   dat=json.loads(raw);assert isinstance(dat,list) and len(dat)>5
   break
  except Exception as e: print(e,flush=True);time.sleep(2**i)
 else: print('No telemetry',row['key'],flush=True);continue
 payload['telemetry']={'driver_number':lap['driver_number'],'lap_number':lap['lap_number'],'start':start.isoformat(),'duration':lap['lap_duration'],'samples':[{'seconds':round((datetime.datetime.fromisoformat(r['date'])-start).total_seconds(),3),'speed':r['speed']} for r in dat if r.get('speed') is not None],'source':url,'sha256':hashlib.sha256(raw).hexdigest()}
 p.write_text(json.dumps(payload,separators=(',',':')))
 print('Saved telemetry',row['key'],len(dat),flush=True)
