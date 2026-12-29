#!/usr/bin/env python3
"""Download annual UNHCR country stocks and Natural Earth map; Python stdlib."""
import datetime,json,pathlib,concurrent.futures,urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[1]; OUT=ROOT/'data/displacement'
BASE='https://api.unhcr.org/population/v1/population/'
TODAY=datetime.date.today()
START,END=2015,TODAY.year-(1 if TODAY.month>=7 else 2)
def get(url):
    with urllib.request.urlopen(url,timeout=90) as r: return json.load(r)
def n(v):
    return int(v) if str(v).isdigit() else None
def pull(y):
    url=f'{BASE}?yearFrom={y}&yearTo={y}&coo_all=true&coa_all=true&limit=10000'
    ans=get(url); assert ans['maxPages']==1
    countries={}; routes=[]; idps={}
    for r in ans['items']:
        o,d=r['coo_iso'],r['coa_iso']
        if o and o!='-': countries[o]=r['coo_name']
        if d and d!='-': countries[d]=r['coa_name']
        rf,asy,idp=(n(r[k]) for k in ['refugees','asylum_seekers','idps'])
        if o!=d and ((rf or 0)>0 or (asy or 0)>0):
            routes.append([o,d,rf,asy])
        if idp and idp>0:
            idps[o]=idps.get(o,0)+idp
    totals=get(f'{BASE}?yearFrom={y}&yearTo={y}&limit=2')['items']
    assert len(totals)==1 and totals[0]['year']==y
    return y,{'routes':routes,'idps':idps,'official':{k:n(totals[0][k]) for k in ('refugees','asylum_seekers','idps','oip')},'source_rows':len(ans['items'])},countries
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    years={}; countries={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for year,d,c in pool.map(pull,range(START,END+1)):
            print(year,d['source_rows'],len(d['routes']),d['official'])
            years[year]=d;countries.update(c)
    (OUT/'stocks.json').write_text(json.dumps({'retrieved':datetime.date.today().isoformat(),'countries':countries,'years':years},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    geom=get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson')
    result={'type':'FeatureCollection','features':[]}
    for f in geom['features']:
        p=f['properties']
        if p.get('ADMIN')=='Antarctica': continue
        # use standard ISO code or Natural Earth adm0 fallback where territories are disputed.
        iso=p['ISO_A3'] if p['ISO_A3']!='-99' else p['ADM0_A3']
        result['features'].append({'type':'Feature','properties':{'id':iso,'name':p['ADMIN'],'lon':p['LABEL_X'],'lat':p['LABEL_Y']},'geometry':f['geometry']})
    (OUT/'countries.geojson').write_text(json.dumps(result,separators=(',',':')),encoding='utf-8')
if __name__=='__main__':main()
