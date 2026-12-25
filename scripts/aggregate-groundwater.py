#!/usr/bin/env python3
"""Summarize public WIDB results at county/year/chemical level, no well identifiers exported."""
import argparse,csv,collections,json,zipfile,struct,hashlib, pathlib, math
parser=argparse.ArgumentParser()
parser.add_argument('widb',type=pathlib.Path)
parser.add_argument('gwpa',type=pathlib.Path)
parser.add_argument('--out',type=pathlib.Path,default=pathlib.Path('data/groundwater'))
parser.add_argument('--start',type=int,default=2015)
parser.add_argument('--end',type=int,default=2024)
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
def digest(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
def sample_year(s):
 # CSV exports DD-MON-YY (the dictionary describes four-digit years).
 try:
  y=int(s.strip().split('-')[-1])
  return (1900+y if y>=77 else 2000+y) if y<100 else y
 except ValueError: return None
# group: valid, detected, trace, prelim, unavailable, tested set, detected set
def empty():return [0,0,0,0,0,set(),set()]
groups=collections.defaultdict(empty); names=collections.defaultdict(collections.Counter)
audit=collections.Counter(); status_counts=collections.Counter(); problem=collections.Counter()
years=collections.Counter(); well_counties=collections.defaultdict(set)
with args.widb.open(encoding='utf-8-sig',errors='strict',newline='') as f:
 reader=csv.DictReader(f)
 for r in reader:
  audit['source_rows']+=1
  y=sample_year(r['SDATE'])
  if y is None:audit['missing_or_unparseable_sample_year']+=1;continue
  years[y]+=1
  if not args.start<=y<=args.end:continue
  audit['window_rows']+=1
  county=r['COUNTY_NAME'].strip().title()
  if county=='San Francisco': pass
  if county=='': audit['missing_county']+=1;continue
  code=r['CHEMCODE'].strip(); name=r['OFFICIAL_NAME'].strip()
  if not code or not name:audit['missing_chemical']+=1;continue
  names[code][name]+=1
  key=r['WELL_KEY'].strip()
  status=r['STATUS'].strip().upper()
  pre=status.startswith('R')
  s=status[1:] if pre else status
  trace_flag=r['TRACE'].strip().upper()=='TRUE'
  status_counts[(status,r['TRACE'].strip())]+=1
  try:
   c=float(r['CONC'])
   numeric=math.isfinite(c) and c>=0
  except ValueError: c=0;numeric=False
  # Unknown status / known reporting error excluded. R alone is preliminary and classification follows explicit trace/positive or reported zero.
  valid=(s in ('N','P','U','X','V','E','VE') or status=='R') and numeric and r['DETECT_STATUS'].strip().upper()!='RE'
  trace=trace_flag or s in ('E','VE')
  det=valid and (c>0 or trace)
  if valid and s=='N' and (trace or c>0):
   problem['non_detect_conflicts_with_value']+=1
   valid=False;det=False
  if valid and s in ('P','U','X','V') and not det:
   problem['positive_status_zero_without_trace']+=1
   valid=False;det=False
  if not valid:audit['unavailable']+=1
  elif det:audit['detected']+=1
  else:audit['not_detected']+=1
  if valid and trace:audit['trace']+=1
  if valid and pre:audit['preliminary']+=1
  if valid and not key:audit['valid_missing_well_key']+=1
  if key: well_counties[key].add(county)
  for region in (county,'Statewide'):
   for ch in (code,'*'):
    g=groups[(y,region,ch)]
    if not valid:g[4]+=1;continue
    g[0]+=1;g[1]+=int(det);g[2]+=int(trace);g[3]+=int(pre)
    if key:
     g[5].add(key)
     if det:g[6].add(key)
# No geographic coordinates or raw well keys in output.
out=args.out/'county-year-chemical.csv'
with out.open('w',newline='',encoding='utf-8') as f:
 w=csv.writer(f,lineterminator='\n')
 w.writerow(['year','county','chemical_code','valid','detected','trace','preliminary','excluded','wells_tested','wells_detected'])
 for (year,county,code),g in sorted(groups.items()):
  assert 0<=g[2]<=g[1]<=g[0] and 0<=len(g[6])<=len(g[5])<=g[0]
  w.writerow([year,county,code,*g[:5],len(g[5]),len(g[6])])
# Independent state groups ensure state well counts are true unions rather than summed county counts.
for y in range(args.start,args.end+1):
 state=groups[(y,'Statewide','*')]
 assert all(state[i]==sum(g[i] for (yy,c,ch),g in groups.items() if yy==y and c!='Statewide' and ch=='*') for i in range(5))
# GIS DBF (public regulation geography only): number of distinct designated sections by county/type, no geometry or exact well coordinates.
with zipfile.ZipFile(args.gwpa) as z:
 b=z.read(next(n for n in z.namelist() if n.lower().endswith('.dbf')))
n=struct.unpack_from('<I',b,4)[0]; h,length=struct.unpack_from('<HH',b,8); fields=[]; p=32; offset=1
while b[p]!=13:
 name=b[p:p+11].split(b'\0')[0].decode(); size=b[p+16];fields.append((name,offset,size));offset+=size;p+=32
areas=collections.defaultdict(set)
for i in range(n):
 rec=b[h+i*length:h+(i+1)*length]
 if rec[:1]==b'*':continue
 a={k:rec[o:o+s].decode('latin1').strip() for k,o,s in fields}
 county=a['COUNTY_NM'].title(); typ=a['GWPAType'].strip() or 'Unspecified';areas[(county,typ)].add(a['CO_MTRS'])
gwpa=[dict(county=k[0],type=k[1],sections=len(v)) for k,v in sorted(areas.items())]
aggregate_hash=digest(out)
year_hashes={}
for year in range(args.start,args.end+1):
 target=args.out/f'county-year-{year}.csv'
 with target.open('w',encoding='utf-8',newline='') as f:
  w=csv.writer(f,lineterminator='\n')
  w.writerow(['year','county','chemical_code','valid','detected','trace','preliminary','excluded','wells_tested','wells_detected'])
  for (y,county,code),g in sorted(groups.items()):
   if y==year:w.writerow([y,county,code,*g[:5],len(g[5]),len(g[6])])
 year_hashes[target.name]=digest(target)
out.unlink()
meta=dict(source_csv='https://calpip.cdpr.ca.gov/content/well_inventory_database/20251201%20WIDB%20Update/WIDB_Statewide_197708_20241231_corrected20251201.csv',
 source_dictionary='https://calpip.cdpr.ca.gov/content/well_inventory_database/01282025%20WIDB%20Update/Data%20Dictionary%20197708%20to%2020231231.xlsx',
 source_gwpa='https://calpip.cdpr.ca.gov/content/groundwater/shapefiles/ca_statewide_gwpa.zip',
 source_csv_sha256=digest(args.widb),source_csv_bytes=args.widb.stat().st_size,source_gwpa_sha256=digest(args.gwpa),
 retrieved='2026-12-24',coverage_end='2024-12-31',years=list(range(args.start,args.end+1)),audit=dict(audit),
 statuses={str(k):v for k,v in sorted(status_counts.items())},conflicts=dict(problem),all_source_year_counts=dict(sorted(years.items())),
 well_keys_in_multiple_counties=sum(len(x)>1 for x in well_counties.values()),
 chemicals=[dict(code=k,name=v.most_common(1)[0][0]) for k,v in sorted(names.items(),key=lambda kv:kv[1].most_common(1)[0][0])],
 gwpa=gwpa,gwpa_feature_records=n, aggregate_sha256=aggregate_hash,year_file_sha256=year_hashes)
(args.out/'metadata.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in meta.items() if k not in ('chemicals','gwpa','all_source_year_counts')},indent=2));print('chemical codes',len(names),'groups',len(groups),'GWPA distinct county/type sections',sum(a['sections'] for a in gwpa));print('latest all',groups[(args.end,'Statewide','*')][:5],*[len(x) for x in groups[(args.end,'Statewide','*')][5:]])

