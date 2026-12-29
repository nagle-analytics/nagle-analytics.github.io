#!/usr/bin/env python3
"""Add recently completed historical races, retaining prior snapshots.
Bounded per-run additions and sleep to respect OpenF1 community API limits.
"""
import urllib.request,urllib.parse,urllib.error, json,hashlib,pathlib,time,datetime
out=pathlib.Path(__file__).resolve().parents[1]/'data/formula1';out.mkdir(parents=True,exist_ok=True)
base='https://api.openf1.org/v1/'
def fetch(endpoint,query,allow_empty=False):
 url=base+endpoint+'?'+query
 for attempt in range(3):
  try:
   time.sleep(2.2)
   raw=urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'NagleAnalytics/1.0'}),timeout=60).read()
   obj=json.loads(raw);assert isinstance(obj,list) and (allow_empty or obj)
   return obj, {'url':url,'sha256':hashlib.sha256(raw).hexdigest(),'rows':len(obj)}
  except (OSError,ValueError,AssertionError) as e:
   print(endpoint,query,e,flush=True);time.sleep(3+2**attempt)
 raise RuntimeError(url)
manifest=out/'manifest.json'
prior=json.loads(manifest.read_text()) if manifest.exists() else {'sessions':[]}
results={r['key']:r for r in prior['sessions']}
now=datetime.datetime.now(datetime.timezone.utc)
sessions=[]; metas=[]
for year in range(now.year-1,now.year+1):
 try:
  a,m=fetch('sessions',f'year={year}&session_name=Race',True)
  metas.append(m);sessions+=a
 except Exception as e: print('Season list unavailable:',year,e,flush=True)
if not metas: raise RuntimeError('Unable to contact OpenF1')
def complete(s):
 try:return s.get('session_name')=='Race' and not s.get('is_cancelled',False) and datetime.datetime.fromisoformat(s['date_end'])<now-datetime.timedelta(days=2)
 except (ValueError,KeyError,TypeError):return False
sessions=sorted((s for s in sessions if complete(s)),key=lambda s:s['date_start'],reverse=True)
# At most two newly available completed races per run. Never remove prior historical data.
# Pick freshest first; successive weekly jobs backfill older races.
candidates=[s for s in sessions if s['session_key'] not in results][:2]
for s in candidates:
 key=s['session_key']
 try:
  payload={'session':s,'sources':{},'data':{}}
  for endpoint in ['drivers','laps','position','stints','pit']:
   a,m=fetch(endpoint,f'session_key={key}',allow_empty=(endpoint=='pit'))
   payload['sources'][endpoint]=m
   fields={
    'drivers':['driver_number','name_acronym','full_name','team_name','team_colour'],
    'laps':['driver_number','lap_number','date_start','lap_duration','i1_speed','i2_speed','st_speed','is_pit_out_lap'],
    'position':['driver_number','date','position'],
    'stints':['driver_number','lap_start','lap_end','compound','stint_number','tyre_age_at_start'],
    'pit':['driver_number','lap_number','stop_duration','lane_duration','pit_duration','date']
   }[endpoint]
   payload['data'][endpoint]=[{k:r.get(k) for k in fields} for r in a]
  d=payload['data']; assert len(d['drivers'])>=10 and len(d['laps'])>=100 and len(d['position'])>=30 and len(d['stints'])>=10
  assert max(r['lap_number'] for r in d['laps'] if isinstance(r['lap_number'],int))>=5
  file=f'{key}.json';(out/file).write_text(json.dumps(payload,separators=(',',':')))
  results[key]={'key':key,'file':file,'name':s['country_name']+' · '+s['circuit_short_name'],'date':s['date_start'][:10],'year':s['year']}
  print('Saved historical race',key,results[key]['date'],flush=True)
 except Exception as e: print('Race incomplete; not added',key,e,flush=True)
if not results: raise RuntimeError('No complete race snapshots')
(out/'manifest.json').write_text(json.dumps({'fetched':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sessions':sorted(results.values(),key=lambda r:(r['date'],r['key']),reverse=True),'sessions_source':metas},indent=2))
