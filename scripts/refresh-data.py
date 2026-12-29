#!/usr/bin/env python3
"""Transactional public source refresh for either canonical static or hosted dist/data site.
Default: validate in a scratch copy. --apply promotes only changed, verified datasets.
Machine-readable summary is printed as REFRESH_RESULT JSON; deploy only if changed is nonempty.
"""
import argparse, csv, datetime as dt, hashlib, json, math, os, pathlib, shutil, subprocess, sys, tempfile, urllib.request, urllib.error
P=pathlib.Path; ROOT=P(__file__).resolve().parents[1]; DATA=ROOT/'dist/data' if (ROOT/'dist/data').is_dir() else ROOT/'data'
GROUPS=['earthquakes','outbreaks','football','markets','formula1','climate','development','displacement','population']
IGNORE={'retrieved','fetched','generated','checked','lastupdated','sessions_source'}
NOW=dt.datetime.now(dt.timezone.utc)
def require(condition, msg):
 if not condition: raise ValueError(msg)
def load(p):
 return json.loads(p.read_text(encoding='utf-8'))
def date(s): return dt.date.fromisoformat(s[:10])
def number(x):return isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x)
def clean(v):
 if isinstance(v,dict): return {k:clean(x) for k,x in v.items() if k not in IGNORE}
 if isinstance(v,list):return [clean(x) for x in v]
 return v
def signature(folder):
 result={}
 for p in sorted(folder.rglob('*')):
  if not p.is_file() or p.name.endswith('.tmp'):continue
  if p.suffix in ('.json','.geojson'):
   raw=json.dumps(clean(load(p)),sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()
  else:raw=p.read_bytes()
  result[p.relative_to(folder).as_posix()]=hashlib.sha256(raw).hexdigest()
 return result
def nonnegative(x):return number(x) and x>=0
def geom(p):
 d=load(p); require(d['type']=='FeatureCollection' and len(d['features'])>=100,'Geometry missing or truncated')
def latest_climate(p):
 with p.open(encoding='utf-8-sig') as f:
  f.readline();rows=list(csv.DictReader(f))
 require(len(rows)>=140 and rows[0]['Year']=='1880','Climate historical table incomplete')
 obs=[]
 for row in rows:
  y=int(row['Year'])
  for m,k in enumerate(['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],1):
   try:v=float(row[k]); require(math.isfinite(v) and abs(v)<20,'Temperature anomaly implausible');obs.append((y,m))
   except (TypeError,ValueError):
    require(row.get(k,'').strip() in ('***',''),'Unexpected climate missing value')
 require(obs and max(obs)[0]>=2025,'Climate data too old')
 return max(obs)
def validate(group,new,old):
 # Parse every JSON/GeoJSON in the candidate, even those not read by this validator.
 sig=signature(new); require(bool(sig),'No files in candidate')
 if group=='earthquakes':
  n,o=load(new/'snapshot.json'),load(old/'snapshot.json');a=n['events'];b=o['events']
  require(len(a)>=max(1000,len(b)*.35),'Earthquake feed anomalously short')
  require(len({r[0] for r in a})==len(a),'Duplicate earthquake IDs')
  require(number(n['generated']) and n['generated']>=o['generated'],'Earthquake feed generated date regressed')
  require(all(len(r)==9 and isinstance(r[0],str) and number(r[3]) and -180<=r[4]<=180 and -90<=r[5]<=90 and number(r[6]) and (r[1] is None or number(r[1])) for r in a),'Invalid earthquake record')
  require(max(r[3] for r in a)>=max(r[3] for r in b),'Latest earthquake observation regressed')
  return {'records':len(a),'latest':dt.datetime.fromtimestamp(max(r[3] for r in a)/1000,dt.timezone.utc).isoformat()}
 if group=='outbreaks':
  n,o=load(new/'reports.json'),load(old/'reports.json');a=n['records'];b=o['records'];geom(new/'countries.geojson')
  require(len(a)>=80 and len({r['id'] for r in a})==len(a),'WHO notices missing or duplicate')
  require(all(date(r['date'])<=NOW.date() and r['url'].startswith('https://www.who.int/emergencies/disease-outbreak-news/item/') and isinstance(r['places'],list) for r in a),'Unexpected WHO notice')
  require(max(r['date'] for r in a)>=max(r['date'] for r in b),'WHO latest notice regressed')
  return {'records':len(a),'latest':max(r['date'] for r in a)}
 if group=='football':
  n,o=load(new/'manifest.json'),load(old/'manifest.json');a={(r['league'],r['season']):r for r in n['datasets']};b={(r['league'],r['season']):r for r in o['datasets']}
  require(set(b)<=set(a) and len(a)==len(n['datasets']),'Football season coverage regressed/duplicated')
  for k,r in a.items():
   f=new/r['file'];d=load(f); require(len(d['matches'])==r['total'] and r['total']>0,'Football fixture count mismatch')
   require(hashlib.sha256(f.read_bytes()).hexdigest()==r['sha256'],'Football source digest mismatch')
   def ft(m):
    s=m.get('score');return s if isinstance(s,list) else (s or {}).get('ft',[])
   complete=[m for m in d['matches'] if len(ft(m))==2 and all(isinstance(v,int) and not isinstance(v,bool) and v>=0 for v in ft(m))]
   require(len(complete)==r['completed'] and all(date(m['date']) for m in d['matches']),'Football completed score mismatch')
   if k in b: require(r['completed']>=b[k]['completed'],'Completed matches regressed')
  return {'datasets':len(a),'completed':sum(r['completed'] for r in a.values()),'latest':max(r['latest_completed'] for r in a.values() if r.get('latest_completed'))}
 if group=='markets':
  n,o=load(new/'company-facts.json'),load(old/'company-facts.json');a={r['ticker']:r for r in n['companies']};b={r['ticker']:r for r in o['companies']}
  require(set(a)==set(b) and len(a)>=24 and not n.get('failed'),'SEC watchlist incomplete')
  for k,r in a.items():
   rows=r['annual']; prior=b[k]['annual']
   require(len(rows)>=len(prior)-1 and rows[-1]['end']>=prior[-1]['end'],'SEC annual history regressed: '+k)
   require(all(date(m['start'])<date(m['end']) and number(m['metrics']['revenue']['value']) and m['metrics']['revenue']['value']>0 and m['metrics']['revenue']['accession'] for m in rows),'Invalid annual SEC fact')
  return {'companies':len(a),'latest_fiscal_end':max(r['annual'][-1]['end'] for r in a.values()),'latest_filing':max(m['metrics']['revenue']['filed'] for r in a.values() for m in r['annual'])}
 if group=='formula1':
  n,o=load(new/'manifest.json'),load(old/'manifest.json');a={r['key']:r for r in n['sessions']};b={r['key']:r for r in o['sessions']}
  require(len(a)==len(n['sessions']) and set(b)<=set(a),'Race snapshots missing/duplicate')
  for k,r in a.items():
   d=load(new/r['file']);require(d['session']['session_key']==k,'OpenF1 session mismatch')
   z=d['data'];require(len(z['drivers'])>=10 and len(z['laps'])>=100 and len(z['position'])>=30 and len(z['stints'])>=10 and isinstance(z['pit'],list),'OpenF1 records missing')
   require(date(r['date'])<=NOW.date() and d['session']['session_name']=='Race','Nonhistorical race')
   if d.get('telemetry'):require(len(d['telemetry']['samples'])>5 and all(number(v['speed']) and number(v['seconds']) for v in d['telemetry']['samples']),'Invalid telemetry')
  return {'races':len(a),'latest':max(r['date'] for r in a.values())}
 if group=='climate':
  n,o=load(new/'grid.json'),load(old/'grid.json')
  require(len(n['lat'])==90 and len(n['lon'])==180 and len(n['layers'])>=18,'Climate grid metadata invalid')
  keys=[r['key'] for r in n['layers']]; require(len(keys)==len(set(keys)),'Climate layer duplicates')
  latest=max(k for k in keys if '-' in k);recent=max(r['key'] for r in o['layers'] if '-' in r['key'])
  require(latest>=recent,'Climate map latest month regressed')
  for r in n['layers']:
   vals=load(new/(r['key']+'.json'));valid=sum(v is not None for v in vals)
   require(len(vals)==16200 and valid==r['valid'] and valid>=5000 and all(v is None or (isinstance(v,int) and abs(v)<2000) for v in vals),'Climate layer incomplete or invalid '+r['key'])
  tables=[latest_climate(new/(k+'.csv')) for k in ('global','north','south')]
  require(all(t>=latest_climate(old/(k+'.csv')) for k,t in zip(('global','north','south'),tables)),'Climate monthly series regressed')
  require(all(f'{y:04d}-{m:02d}'==latest for y,m in tables),'Climate tables and gridded source have different vintages; retain previous release')
  return {'layers':len(keys),'latest_month':latest}
 if group=='development':
  n,o=load(new/'wdi.json'),load(old/'wdi.json');a={r['id']:r for r in n['countries']};b={r['id']:r for r in o['countries']}
  require(len(a)>=len(b)*.95 and set(n['sources'])==set(o['sources']),'WDI countries or indicators incomplete')
  require(max(int(y) for y,c in n['coverage'].items() if c>0)>=max(int(y) for y,c in o['coverage'].items() if c>0),'WDI latest paired year regressed')
  for y,c in o['coverage'].items():require(n['coverage'].get(y,0)>=c*.85,'WDI paired coverage regressed '+y)
  require(all(isinstance(r['values'],dict) and all(number(v) for vals in r['values'].values() for v in vals.values()) for r in a.values()),'WDI invalid number')
  return {'economies':len(a),'latest_paired_year':max(int(y) for y,c in n['coverage'].items() if c>0)}
 if group=='displacement':
  n,o=load(new/'stocks.json'),load(old/'stocks.json');a=n['years'];b=o['years'];geom(new/'countries.geojson')
  require(len(n['countries'])>=len(o['countries'])*.9 and set(b)<=set(a),'Displacement countries/years incomplete')
  require(sorted(map(int,a))==list(range(2015,max(map(int,a))+1)),'Displacement years have gaps')
  for y,r in a.items():
   require(r['source_rows']>=max(1000,b.get(y,{}).get('source_rows',0)*.8) and len(r['routes'])>=1000,'Displacement report incomplete '+y)
   require(set(r['official'])=={'refugees','asylum_seekers','idps','oip'} and all(nonnegative(r['official'][k]) for k in ('refugees','asylum_seekers','idps')) and (nonnegative(r['official']['oip']) or (int(y)<2018 and r['official']['oip'] is None)),'Displacement official total absent')
   require(all(len(v)==4 and all(x is None or nonnegative(x) for x in v[2:]) for v in r['routes']),'Displacement route invalid')
  return {'years':len(a),'latest_complete_year':max(map(int,a))}
 if group=='population':
  n,o=load(new/'indicators.json'),load(old/'indicators.json');a=n['countries'];b=o['countries'];audit=load(new/'audit.json');geom(new/'world.geojson')
  require(n['years']==list(range(1950,2101)) and len(a)>=len(b) and set(b)<=set(a) and 'WLD' in a,'WPP historical/projection coverage incomplete')
  for k,r in a.items():
   require(len(r['series'])==151 and all(len(v)==5 and all(z is None or number(z) for z in v) and v[0]>0 for v in r['series']),'WPP indicators invalid '+k)
   age=load(new/'age'/(k+'.json'));require(len(age)==151 and all(len(v)==42 and all(nonnegative(z) for z in v) and abs(sum(v)-100)<.15 for v in age),'WPP pyramid values invalid '+k)
  require(audit['countriesAndAreas']==len(a)-1 and audit['estimatesThrough']==2023 and audit['projectionBegins']==2024,'WPP edition boundary needs verification')
  return {'countries_and_areas':len(a)-1,'edition':2024,'estimates_through':audit['estimatesThrough'],'projection_end':2100}
 raise ValueError(group)
def run(stage,script,*args,timeout=900):
 cmd=[sys.executable,str(stage/'scripts'/script),*map(str,args)]
 subprocess.run(cmd,cwd=stage,timeout=timeout,check=True,env={**os.environ,'SEC_USER_AGENT':os.environ.get('SEC_USER_AGENT','Nagle Analytics public-data dashboard https://nagle-analytics.github.io/')})
def probe(url):
 req=urllib.request.Request(url,method='HEAD',headers={'User-Agent':'NagleAnalytics/1.0'})
 try:
  with urllib.request.urlopen(req,timeout=45) as r:
   return {'url':url,'size':int(r.headers.get('Content-Length','0')),'etag':r.headers.get('ETag'),'modified':r.headers.get('Last-Modified'),'type':r.headers.get('Content-Type','')}
 except urllib.error.HTTPError as e:
  if e.code==404:return None
  raise
WPP='https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/'
def population(stage,force):
 # Current edition 2024. Probe official versioned binary filenames; never infer
 # a changed projection boundary from the filename alone.
 for y in range(2025,NOW.year+1):
  new=[probe(WPP+f'WPP{y}_{k}_Medium.csv.gz') for k in ('Demographic_Indicators','PopulationByAge5GroupSex')]
  if all(v and v['size']>1000000 and 'html' not in v['type'] for v in new):
   raise RuntimeError(f'Possible official WPP {y} revision detected. Validate release documentation, new schema, and estimate/projection boundary before replacing WPP 2024.')
 cache=ROOT/'.refresh-cache/wpp2024';cache.mkdir(parents=True,exist_ok=True)
 urls={'dem':WPP+'WPP2024_Demographic_Indicators_Medium.csv.gz','age':WPP+'WPP2024_PopulationByAge5GroupSex_Medium.csv.gz','geo':'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson'}
 fingerprints={k:probe(v) for k,v in urls.items()}
 require(all(fingerprints.values()),'WPP current released source unavailable')
 marker=cache/'fingerprints.json';oldmeta=load(marker) if marker.exists() else {}
 # Check version metadata before any heavy download. Same edition updates use
 # a new verified cache; cache is not deployed and cannot alter page freshness.
 paths={k:cache/('ne110.geojson' if k=='geo' else 'wpp24'+k+'.csv.gz') for k in urls}
 if not force and fingerprints==oldmeta and all(p.exists() for p in paths.values()):
  print('WPP release fingerprints unchanged',flush=True);return
 for k,p in paths.items():
  if p.exists() and not force and oldmeta.get(k)==fingerprints[k]:continue
  temp=p.with_suffix(p.suffix+'.part')
  with urllib.request.urlopen(urllib.request.Request(urls[k],headers={'User-Agent':'NagleAnalytics/1.0'}),timeout=100) as r,temp.open('wb') as f:shutil.copyfileobj(r,f,1024*1024)
  require(temp.stat().st_size>=100000,'WPP source too small')
  if k!='geo':
   with temp.open('rb') as f: require(f.read(2)==b'\x1f\x8b','WPP source is not gzip')
  temp.replace(p)
 run(stage,'prepare-population.py','--cache',cache,timeout=1200)
 # Fingerprints are saved only after wrapper validates and confirms the data.
 return marker,fingerprints
def refresh(stage,group,old,force):
 if group=='population':return population(stage,force)
 if group=='climate':
  run(stage,'prepare-climate.py','--tables-only',timeout=300)
  # No heavy gridded download if the official monthly tables have not changed.
  table=stage/'data/climate';equal=all((table/(n+'.csv')).read_bytes()==(old/(n+'.csv')).read_bytes() for n in ('global','north','south'))
  if not equal or force:run(stage,'prepare-climate.py','--skip-tables',timeout=1200)
  else:print('NASA GISTEMP tables unchanged; no grid fetch necessary',flush=True)
 elif group=='formula1':
  run(stage,'prepare-formula1.py',timeout=900);run(stage,'prepare-formula1-telemetry.py',timeout=500)
 else:run(stage,'prepare-'+group+'.py',timeout=900)
def main():
 p=argparse.ArgumentParser();p.add_argument('--groups',nargs='+',choices=GROUPS,default=GROUPS);p.add_argument('--apply',action='store_true',help='Promote only changed and validated groups into data folder; no deploy');p.add_argument('--force',action='store_true',help='Redownload heavy source caches');p.add_argument('--validate-current',action='store_true',help='Check deployed/current groups without any network or writes');args=p.parse_args()
 require(DATA.is_dir(),'No site data folder found')
 report={'data_root':str(DATA),'apply':args.apply,'changed':[],'unchanged':[],'failed':[],'details':{}}
 if args.validate_current:
  report['apply']=False;report['validate_current']=True
  for group in args.groups:
   try:report['details'][group]=validate(group,DATA/group,DATA/group);report['unchanged'].append(group)
   except Exception as e:report['failed'].append({'group':group,'error':str(e)})
  print('REFRESH_RESULT '+json.dumps(report,ensure_ascii=False,separators=(',',':')),flush=True)
  return 1 if report['failed'] else 0
 # Linux cloud task lock prevents overlapping source applications; local Windows
 # execution uses the same one-byte advisory lock mechanism. No secrets persisted.
 lock=(ROOT/'.refresh.lock').open('a+b')
 try:
  if os.name=='nt':
   import msvcrt
   lock.seek(0);lock.write(b'0');lock.flush();lock.seek(0);msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
  else:
   import fcntl
   fcntl.flock(lock.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
 except OSError:raise RuntimeError('Another refresh is active; retry later')
 # Stage on same filesystem as deployed data; preserve baseline on any failed step.
 with tempfile.TemporaryDirectory(prefix='nagle-refresh-',dir=ROOT) as temp:
  stage=P(temp);shutil.copytree(ROOT/'scripts',stage/'scripts',ignore=shutil.ignore_patterns('__pycache__','*.pyc'));(stage/'data').mkdir()
  for group in args.groups:
   old=DATA/group;new=stage/'data'/group;shutil.copytree(old,new)
   try:
    before=signature(old);wppmeta=refresh(stage,group,old,args.force)
    detail=validate(group,new,old);report['details'][group]=detail
    different=signature(new)!=before
    if different:
     if args.apply:
      backup=stage/('backup-'+group);old.rename(backup)
      try:new.rename(old)
      except BaseException:
       backup.rename(old);raise
     report['changed'].append(group);print('VALIDATED CHANGED',group,detail,flush=True)
    else:report['unchanged'].append(group);print('VALIDATED UNCHANGED',group,detail,flush=True)
    if wppmeta and args.apply:
     marker,fingerprint=wppmeta
     try:marker.write_text(json.dumps(fingerprint,indent=2))
     except OSError as e:print('WPP cache fingerprint not persisted; next run will recheck',e,flush=True)
   except Exception as e:
    report['failed'].append({'group':group,'error':str(e)});print('FAILED; retained previous',group,str(e),flush=True)
 print('REFRESH_RESULT '+json.dumps(report,ensure_ascii=False,separators=(',',':')),flush=True)
 lock.close()
 return 1 if len(report['failed'])==len(args.groups) else 0
if __name__=='__main__':raise SystemExit(main())
