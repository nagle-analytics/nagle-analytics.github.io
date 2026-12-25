from __future__ import annotations
"""Produce only aggregate counts from official DPR workbooks; standard-library Python 3.10+.
Run: python scripts/build_produce_residues.py --input-dir /path/to/downloads --output-dir data/produce-residues
If year.xlsx is absent, download the documented public source. Never commit input workbooks.
"""
import argparse, collections as C, csv, hashlib, json, math, re, urllib.request, xml.etree.ElementTree as E, zipfile
from pathlib import Path
SOURCES={
2020:'https://www.cdpr.ca.gov/wp-content/uploads/2025/04/resi2020.xlsx',
2021:'https://www.cdpr.ca.gov/wp-content/uploads/2025/04/residue_2021.xlsx',
2022:'https://www.cdpr.ca.gov/wp-content/uploads/2025/04/residue_2022.xlsx',
2023:'https://www.cdpr.ca.gov/wp-content/uploads/2025/07/annual_residue_data_2023.xlsx',
2024:'https://www.cdpr.ca.gov/wp-content/uploads/2026/11/2024-RESIDUE_SAMPLE_ANALYSIS-2.xlsx',
}
REPORTS={2023:{'total':3544,'none':1381,'detected':2163,'tolerance_flag':96,'nte':80,'ot':28},2024:{'total':3032,'none':1195,'detected':1837,'tolerance_flag':97,'nte':71,'ot':35}}
US=set('Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Hawaii Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada Ohio Oklahoma Oregon Pennsylvania Tennessee Texas Utah Vermont Virginia Washington Wisconsin Wyoming'.split())|{'New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Rhode Island','South Carolina','South Dakota','West Virginia','United States','Puerto Rico','District of Columbia'}
ND={'NO DATA','NON-DETECT','NONE DETECTED','NO DETECTION',''}
NTE={'NTE','NO TOLERANCE ESTABLISHED'}
ns={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def clean(s):return re.sub(r'\s+',' ',re.sub(r'_x[0-9A-Fa-f]{4}_',' ',str(s or ''))).strip()
def rows(path):
 with zipfile.ZipFile(path) as z:
  ss=[]
  if 'xl/sharedStrings.xml' in z.namelist(): ss=[''.join(t.text or '' for t in i.iter('{'+ns['m']+'}t')) for i in E.fromstring(z.read('xl/sharedStrings.xml'))]
  root=E.fromstring(z.read('xl/worksheets/sheet1.xml'))
  for row in root.find('m:sheetData',ns):
   out={}
   for c in row:
    v=c.find('m:v',ns); s=v.text if v is not None else ''.join(t.text or '' for t in c.iter('{'+ns['m']+'}t'))
    if c.get('t')=='s':s=ss[int(s)]
    out[re.match(r'[A-Z]+',c.get('r')).group()]=clean(s)
   yield out
def table(path):
 it=iter(rows(path)); h=next(it)
 if 'LABORATORY NUMBER' not in [s.upper() for s in h.values()]:h=next(it)
 assert 'LABORATORY NUMBER' in [s.upper() for s in h.values()]
 return [{h[k].upper():v for k,v in r.items() if k in h} for r in it]
def get(r,*keys):return next((r[k] for k in keys if k in r),'')
def num(s):
 try:
  f=float(s)
  return f if math.isfinite(f) else None
 except (ValueError,TypeError):return None
def amt(r):return num(get(r,'AMOUNT DETECTED (PPM)','RESIDUE AMOUNT (PPM)'))
def pesticide(r):return get(r,'PESTICIDE DETECTED','PESTICIDE RESIDUE').upper()
def origin(s):
 if s.lower() in ('unknown','no data','','not applicable','undetermined','na'):return 'Unknown','Unknown'
 if s=='California':return 'California','California'
 if s in US:return 'Other US / unspecified','United States (other / unspecified)'
 return 'Imported',{'China - mainland':'China (mainland)','Fiji Island':'Fiji'}.get(s,s)
def flag(r):
 a=amt(r);tol=get(r,'U.S. EPA TOLERANCE').upper();tn=num(tol)
 return (a is not None and a>0 and tol in NTE,a is not None and a>0 and tn is not None and a>tn)
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--input-dir',required=True,type=Path);ap.add_argument('--output-dir',required=True,type=Path);a=ap.parse_args()
 a.input_dir.mkdir(parents=True,exist_ok=True);a.output_dir.mkdir(parents=True,exist_ok=True)
 groups=C.defaultdict(C.Counter);chem=C.defaultdict(C.Counter);audit=[]
 for yr,url in SOURCES.items():
  p=a.input_dir/f'{yr}.xlsx'
  if not p.exists():urllib.request.urlretrieve(url,p)
  records=table(p); samples=C.defaultdict(list)
  for r in records:
   if (lab:=get(r,'LABORATORY NUMBER')):samples[lab].append(r)
  totals=C.Counter(); excluded=C.Counter()
  for rs in samples.values():
   typ=get(rs[0],'SAMPLE TYPE')
   if yr>=2023 and typ!='Original Sample':
    excluded[typ]+=1;continue
   for field in [('COMMODITY',),('ORIGIN OF COMMODITY','STATE OR COUNTRY OF ORIGIN'),('SAMPLE TYPE',)]:
    assert len({get(r,*field) for r in rs})==1,(yr,field,'conflicting metadata')
   crop=get(rs[0],'COMMODITY').upper() or 'UNKNOWN'
   og,place=origin(get(rs[0],'ORIGIN OF COMMODITY','STATE OR COUNTRY OF ORIGIN'))
   # Deduplicate positive analytes at sample level; non-detect component rows
   # can coexist with detects for this sample. No test-panel denominator is supplied.
   pos={pesticide(r) for r in rs if (amt(r) or 0)>0 and pesticide(r) not in ND}
   has_positive=any((amt(r) or 0)>0 for r in rs)
   assert has_positive==bool(pos),(yr,'positive but no pesticide name')
   known=has_positive or any(amt(r)==0 or (pesticide(r) in ND and amt(r) is None) for r in rs)
   nte=yr>=2023 and any(flag(r)[0] for r in rs)
   ot=yr>=2023 and any(flag(r)[1] for r in rs)
   t=C.Counter(total=1,detected=int(has_positive),none=int(known and not has_positive),unknown=int(not known),
      one=int(len(pos)==1),two=int(len(pos)==2),three_plus=int(len(pos)>=3),
      tolerance_eligible=int(yr>=2023),tolerance_flag=int(nte or ot),nte=int(nte),ot=int(ot))
   groups[(yr,crop,og,place)].update(t);totals.update(t)
   for ch in pos:chem[(yr,ch)].update({'samples':1})
  assert totals['total']==totals['detected']+totals['none']+totals['unknown']
  assert totals['detected']==totals['one']+totals['two']+totals['three_plus']
  if yr in REPORTS:
   for k,v in REPORTS[yr].items():assert totals[k]==v,(yr,k,totals[k],v)
  audit.append(dict(year=yr,url=url,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),worksheet_rows=len(records),laboratory_ids=len(samples),excluded_sample_types=dict(excluded),scope='Original samples' if yr>=2023 else 'All lab IDs; sample type not supplied',**totals))
 fields=['total','detected','none','unknown','one','two','three_plus','tolerance_eligible','tolerance_flag','nte','ot']
 with (a.output_dir/'samples.csv').open('w',encoding='utf-8',newline='') as f:
  w=csv.writer(f,lineterminator='\n');w.writerow(['year','commodity','origin_group','origin',*fields])
  for key,val in sorted(groups.items()):w.writerow([*key,*[val[k] for k in fields]])
 with (a.output_dir/'pesticides.csv').open('w',encoding='utf-8',newline='') as f:
  w=csv.writer(f,lineterminator='\n');w.writerow(['year','pesticide','samples_detected'])
  for key,val in sorted(chem.items()):w.writerow([*key,val['samples']])
 (a.output_dir/'provenance.json').write_text(json.dumps({'program':'California Pesticide Residue Monitoring Program','years':audit,'report_reconciliation':REPORTS},indent=2),encoding='utf-8')
 print(json.dumps(audit,indent=2))
if __name__=='__main__':main()
