"""Download WPP 2024 medium demographic/age tables and build compact browser atlas.
Usage: python scripts/prepare-population.py [--cache /tmp/nagle-wpp]
"""
import argparse,csv,gzip,json,pathlib,urllib.request,collections
P=pathlib.Path
BASE='https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/'
SRC={
 'dem':BASE+'WPP2024_Demographic_Indicators_Medium.csv.gz',
 'age':BASE+'WPP2024_PopulationByAge5GroupSex_Medium.csv.gz',
 'geo':'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson'
}
def main():
 a=argparse.ArgumentParser(); a.add_argument('--cache',default='/tmp/nagle-wpp'); args=a.parse_args()
 cache=P(args.cache);cache.mkdir(parents=True,exist_ok=True)
 paths={k:cache/('ne110.geojson' if k=='geo' else 'wpp24'+k+'.csv.gz') for k in SRC}
 for k,url in SRC.items():
  if not paths[k].exists(): urllib.request.urlretrieve(url,paths[k])
 dest=P(__file__).resolve().parents[1]/'data/population';(dest/'age').mkdir(parents=True,exist_ok=True)
 def rows(k):
  with gzip.open(paths[k],'rt',encoding='utf-8-sig') as f: yield from csv.DictReader(f)
 def save(path,x):path.write_text(json.dumps(x,separators=(',',':'),ensure_ascii=False),encoding='utf-8')
 def code(r):return 'WLD' if r['LocID']=='900' else r['ISO3_code'] if r['LocTypeName']=='Country/Area' else ''
 def num(v,dec=2,mul=1):
  try:return round(float(v)*mul,dec) if dec else round(float(v)*mul)
  except (ValueError,TypeError):return None
 dem={}; names={}
 for r in rows('dem'):
  c=code(r)
  if c and r['Variant']=='Medium' and int(r['Time'])<=2100:
   names[c]=r['Location'];dem.setdefault(c,{})[int(r['Time'])]=[num(r['TPopulation1July'],0,1000),num(r['TFR']),num(r['LEx']),num(r['MedianAgePop']),None]
 ages=collections.defaultdict(lambda:collections.defaultdict(dict))
 for r in rows('age'):
  c=code(r)
  if c in dem and r['Variant']=='Medium' and int(r['Time'])<=2100:
   ages[c][int(r['Time'])][int(r['AgeGrpStart'])]=(float(r['PopMale']),float(r['PopFemale']))
 bands=list(range(0,101,5))
 years=list(range(1950,2101))
 for c in dem:
  assert sorted(dem[c])==years
  series=[]
  for y in years:
   aa=ages[c][y]
   assert sorted(aa)==bands,(c,y,sorted(aa))
   total=sum(sum(v) for v in aa.values()); assert total>0
   dem[c][y][4]=round(100*sum(sum(aa[b]) for b in bands if b>=65)/total,2)
   series.append([round(v*100/total,3) for b in bands for v in aa[b]])
  save(dest/'age'/f'{c}.json',series)
 save(dest/'indicators.json',{'years':years,'metrics':['population','fertility','lifeExpectancy','medianAge','age65'],'countries':{c:{'name':names[c],'series':[dem[c][y] for y in years]} for c in sorted(dem)}})
 geo=json.loads(paths['geo'].read_text()); features=[]; no_join=[]
 special={'SOL':'SOM','CYN':'CYP','KOS':'XKX'}
 for f in geo['features']:
  p=f['properties']; c=next((p.get(k) for k in ['ISO_A3','ISO_A3_EH','ADM0_A3'] if p.get(k) in dem),None)
  if not c: c=special.get(p['ADM0_A3'])
  if p['ADM0_A3']=='ATA': continue
  if not c:no_join.append(p['ADMIN'])
  g=f['geometry']
  # Natural Earth GeoJSON outer rings are clockwise already; enforce D3 winding.
  polygons=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
  for polygon in polygons:
   for i,ring in enumerate(polygon):
    area=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(ring,ring[1:]))
    if (area>0)==(i==0):ring.reverse()
    ring[:]=[[round(float(n),4) for n in point] for point in ring]
  features.append({'type':'Feature','properties':{'code':c,'name':p['ADMIN']},'geometry':g})
 save(dest/'world.geojson',{'type':'FeatureCollection','features':features})
 covered=sorted({f['properties']['code'] for f in features if f['properties']['code']})
 # No membership/sovereignty inference: boundaries are Natural Earth cartography.
 save(dest/'audit.json',{'sources':SRC,'countriesAndAreas':len(dem)-1,'worldAggregate':True,'mappedCountries':len(covered),'geometryFeatures':len(features),'unjoinedGeometry':no_join,'countriesWithoutGeometry':sorted(set(dem)-set(covered)-{'WLD'}),'ageBands':[f'{b}–{b+4}' if b<100 else '100+' for b in bands],'estimatesThrough':2023,'projectionBegins':2024,'projectionVariant':'Medium','units':{'population':'persons at midyear','fertility':'births per woman','lifeExpectancy':'years at birth, both sexes','medianAge':'years, both sexes','age65':'percent of population aged 65+','age':'percent of total population, by five-year age group and sex'}})
 print(len(dem)-1,'countries/areas; mapped',len(covered),'unjoined',no_join)
if __name__=='__main__':main()
