#!/usr/bin/env python3
"""Refresh known OpenFootball competitions and discover successive seasons.
Keep last good results independently when a source is unavailable or regresses.
"""
import json, hashlib, pathlib, urllib.request, urllib.error, concurrent.futures, datetime
out=pathlib.Path(__file__).resolve().parents[1]/'data/football'
out.mkdir(parents=True,exist_ok=True)
old=json.loads((out/'manifest.json').read_text())['datasets'] if (out/'manifest.json').exists() else []
sources={(x['league'],x['season']):(x['league'],x['season'],x['source']) for x in old}
today=datetime.date.today()
# European August-to-May leagues; probe upcoming season from June, then continue
# to refresh the archived prior season for corrections.
season_start=today.year if today.month>=6 else today.year-1
for league,code in [('Premier League','en'),('Bundesliga','de'),('La Liga','es'),('Serie A','it')]:
 for year in range(season_start-1,season_start+1):
  season=f'{year}-{(year+1)%100:02d}'
  sources.setdefault((league,season),(league,season,f'https://raw.githubusercontent.com/openfootball/football.json/master/{season}/{code}.1.json'))
for year in range(today.year-1,today.year+1):
 season=str(year); league='Brasileirão'
 sources.setdefault((league,season),(league,season,f'https://raw.githubusercontent.com/openfootball/football.json/master/{season}/br.1.json'))
# Probe the next completed/current competition only; do not invent unavailable fixtures.
for league,repo,suffix,year,base in [('FIFA World Cup','worldcup.json','worldcup.json',today.year,2026),('UEFA Euro','euro.json','euro.json',today.year,2024)]:
 if year>=base and (year-base)%4==0:
  sources.setdefault((league,str(year)),(league,str(year),f'https://raw.githubusercontent.com/openfootball/{repo}/master/{year}/{suffix}'))
prev={(x['league'],x['season']):x for x in old}
verified=[]
def score(m):
 s=m.get('score'); return s if isinstance(s,list) else (s or {}).get('ft',[])
def fetch(x):
 league,season,url=x
 prior=prev.get((league,season))
 try:
  req=urllib.request.Request(url,headers={'User-Agent':'NagleAnalytics/1.0'})
  raw=urllib.request.urlopen(req,timeout=45).read();d=json.loads(raw)
  matches=d.get('matches'); assert isinstance(matches,list) and matches
  assert all(isinstance(m,dict) and isinstance(m.get('date'),str) and m.get('team1') and m.get('team2') for m in matches)
  complete=[m for m in matches if len(score(m))==2 and all(isinstance(v,int) and not isinstance(v,bool) and v>=0 for v in score(m))]
  latest=max((m['date'] for m in complete),default=None)
  if prior and (len(complete)<prior['completed'] or (prior.get('latest_completed') and (not latest or latest<prior['latest_completed']))):
   raise ValueError('completed-result coverage regressed')
  # A newly discovered season requires actual fixtures, but may start with no scores.
  file=prior['file'] if prior else (url.split('/master/',1)[1].replace('/','-') if league not in ('FIFA World Cup','UEFA Euro') else url.split('/openfootball/',1)[1].replace('/master','').replace('/','-'))
  (out/file).write_bytes(raw);verified.append((league,season))
  return {'name':d.get('name',league+' '+season),'league':league,'season':season,'file':file,'source':url,'sha256':hashlib.sha256(raw).hexdigest(),'total':len(matches),'completed':len(complete),'latest_completed':latest,'tournament':league in ('FIFA World Cup','UEFA Euro')}
 except Exception as e:
  print(('RETAIN previous' if prior else 'No source yet'),league,season,str(e),flush=True)
  return prior
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex: results=[x for x in ex.map(fetch,sources.values()) if x]
if not results or not verified: raise RuntimeError('No fresh validated football datasets; retain previous snapshot')
# Keep old manifest ordering for unchanged datasets; appended seasons are discoverable in UI.
(out/'manifest.json').write_text(json.dumps({'fetched':datetime.datetime.now(datetime.timezone.utc).isoformat(),'datasets':results},indent=2))
print('Football datasets:',len(results),'scores:',sum(v['completed'] for v in results),flush=True)
