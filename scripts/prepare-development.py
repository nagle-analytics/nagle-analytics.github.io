#!/usr/bin/env python3
"""Download official WDI snapshot; preserve missing values. Python stdlib only."""
import datetime,json,pathlib,concurrent.futures,urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'data/development'
START,END=1990,datetime.date.today().year
IND={'gdp':'NY.GDP.PCAP.PP.KD','life':'SP.DYN.LE00.IN','pop':'SP.POP.TOTL','poverty':'SI.POV.DDAY','gini':'SI.POV.GINI','edu':'SE.SEC.ENRR'}
def get(path):
    req=urllib.request.Request('https://api.worldbank.org/v2/'+path,headers={'User-Agent':'Nagle Analytics public data explorer'})
    with urllib.request.urlopen(req,timeout=100) as r: return json.load(r)
def pull(kv):
    key,code=kv
    result=get(f'country/all/indicator/{code}?format=json&date={START}:{END}&per_page=20000')
    assert result[0]['pages']==1
    meta=get(f'indicator/{code}?format=json')[1][0]
    return key, result[1], {'id':code,'name':meta['name'],'sourceNote':meta['sourceNote'],'sourceOrganization':meta['sourceOrganization'],'lastupdated':result[0].get('lastupdated')}
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    countries={r['id']:{'id':r['id'],'name':r['name'],'region':r['region']['value'].strip(),'income':r['incomeLevel']['value'],'values':{}} for r in get('country?format=json&per_page=500')[1] if r['region']['id']!='NA'}
    sources={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for k,rows,meta in ex.map(pull,IND.items()):
            sources[k]=meta
            for r in rows:
                c=countries.get(r['countryiso3code'])
                if c is not None and r['value'] is not None:
                    y=r['date']; c['values'].setdefault(y,{})[k]=round(r['value'],3) if k!='pop' else int(r['value'])
    countries=sorted(countries.values(),key=lambda r:r['name'])
    available_end=max(int(y) for c in countries for y in c['values'])
    coverage={str(y):sum(1 for c in countries if all(k in c['values'].get(str(y),{}) for k in ['gdp','life','pop'])) for y in range(START,available_end+1)}
    print('coverage:',coverage,'countries',len(countries), 'metadata:', [(k,v['name']) for k,v in sources.items()])
    d={'retrieved':datetime.date.today().isoformat(),'start':START,'end':available_end,'countries':countries,'sources':sources,'coverage':coverage}
    (OUT/'wdi.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
if __name__=='__main__':main()
