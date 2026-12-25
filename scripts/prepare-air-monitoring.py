#!/usr/bin/env python3
"""Prepare public PAMR snapshot and DPR expansion framework. Standard library only.
Usage: python scripts/prepare-air-monitoring.py pamr_output.csv framework.xlsx
"""
import argparse, csv, datetime as dt, hashlib, json, collections as co, pathlib, zipfile, xml.etree.ElementTree as ET
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'air-monitoring'
NS = {'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
SOURCES = {
    'pamr':'https://www.cdpr.ca.gov/wp-content/uploads/2026/09/pamr_output.csv',
    'framework':'https://www.cdpr.ca.gov/wp-content/uploads/2026/03/cdpr_amn_expansion_prioritization_framework.xlsx',
    'context':'https://www.cdpr.ca.gov/environmental-monitoring/air-monitoring/',
    'dictionary':'https://www.cdpr.ca.gov/wp-content/uploads/2025/09/pamr_data_dictionary.pdf',
    'recall':'https://www.cdpr.ca.gov/2026/09/30/dpr-statement-on-cdfa-recalling-and-voiding-of-13-d-and-methyl-bromide-air-monitoring-data/',
    'november':'https://www.cdpr.ca.gov/2026/11/18/dpr-identifies-counties-for-air-monitoring-network-expansion-seeks-public-input-on-community-selection/'
}
def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=True, separators=(',',':'))+'\n',encoding='utf8',newline='\n')
def hashfile(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def sheet(z,n,ss):
    rows=[]
    for row in ET.fromstring(z.read(f'xl/worksheets/sheet{n}.xml')).findall('.//m:row',NS):
        vals={}
        for cell in row:
            v=cell.find('m:v',NS)
            if v is None:continue
            value=ss[int(v.text)] if cell.get('t')=='s' else v.text
            vals[''.join(c for c in cell.get('r') if c.isalpha())]=value.strip()
        rows.append(vals)
    return rows
def number(x):return None if x in ('NA','',None) else float(x)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('pamr',type=pathlib.Path);p.add_argument('framework',type=pathlib.Path)
    args=p.parse_args(); OUT.mkdir(exist_ok=True,parents=True)
    raw=list(csv.DictReader(args.pamr.open('r',encoding='utf-8-sig',newline='')))
    site_codes=sorted({r['Site_Code'] for r in raw})
    chems=sorted({r['Chemical'] for r in raw},key=str.casefold)
    sites={}
    grouped=co.defaultdict(lambda:[0,0,0,0,0,None])
    seen={}; discarded=0; maxdate={}; mindate={}; annual=co.Counter()
    for r in raw:
        year=int(r['Sample_Year']); date=dt.datetime.strptime(r['Start_Date'],'%m/%d/%Y').date()
        assert date.year==year
        site=r['Site_Code']; chem=r['Chemical']; status=r['Data_Type']; flag=r['Flag_Desc']!='NULL'
        assert status in ('Published','Preliminary')
        info={'code':site,'name':r['Site_Name'],'study':r['Study_Number'],'studyType':r['Study_Type'],'status':r['Site_Status'],'lat':float(r['Latitude_WGS84']),'lon':float(r['Longitude_WGS84'])}
        assert site not in sites or sites[site]==info; sites[site]=info
        val=r['Concentration_ppb']; tag=val.upper(); concentration=None
        if tag in ['ND','TRACE','V','NR']:
            cat={'ND':0,'TRACE':1,'V':3,'NR':4}[tag]
        else:
            concentration=float(val); assert concentration>0;cat=2
        # Same site/study/sample/date/chemical duplicate rows differ only in flow,
        # and one ng/m3 value. Since this is ppb-only, compare relevant fields and collapse.
        identity=(site,r['Sample_ID'],date.isoformat(),chem)
        signature=(status,flag,cat,concentration,r['Flag_Desc'])
        if identity in seen:
            assert seen[identity]==signature, ('Conflicting duplicate',identity)
            discarded+=1; continue
        seen[identity]=signature
        key=(year,date.month,site_codes.index(site),chems.index(chem),int(status=='Preliminary'),int(flag))
        g=grouped[key];g[cat]+=1
        if concentration is not None:g[5]=max(g[5] or 0,concentration)
        maxdate[year]=max(maxdate.get(year,date),date)
        mindate[year]=min(mindate.get(year,date),date)
        annual[(year,r['Study_Number'],cat)]+=1
    files=[]
    for year in sorted(maxdate):
        rows=[list(k[1:])+v for k,v in sorted(grouped.items()) if k[0]==year]
        name=f'monthly-{year}.json';dump(OUT/name,rows); files.append(name)
    with zipfile.ZipFile(args.framework) as z:
        ss=[''.join(x.itertext()) for x in ET.fromstring(z.read('xl/sharedStrings.xml'))]
        feb=[{'start':r['A'],'site':r['B'],'community':r['C'],'county':r['D'],'lat':float(r['G']),'lon':float(r['H'])} for r in sheet(z,1,ss)[2:] if r.get('B','').endswith('Monitoring Site')]
        candidates=[{'geoid':r['A'],'community':r['B'],'county':r['C'],'type':r['D'],'fum':number(r.get('E')),'op':number(r.get('F')),'pc':number(r.get('G'))} for r in sheet(z,2,ss)[2:] if r.get('A','').isdigit()]
        ab617=[{'community':r['D'],'county':r['F'],'district':r['C']} for r in sheet(z,3,ss)[2:] if r.get('D') and r.get('G')]
    dump(OUT/'expansion.json',{'februarySites':feb,'candidates':candidates,'ab617':ab617})
    meta={'sources':SOURCES,'sourceDate':'2026-09-30','coverageNote':'Through March 31, 2026 per DPR; 2026 partial.','rawRows':len(raw),'uniqueResults':len(seen),'duplicateRowsCollapsed':discarded,'sha256':{'pamr':hashfile(args.pamr),'framework':hashfile(args.framework)},'sites':[sites[s] for s in site_codes],'chemicals':chems,'years':sorted(maxdate),'files':files,'minDate':{y:d.isoformat() for y,d in mindate.items()},'maxDate':{y:d.isoformat() for y,d in maxdate.items()},'groupFields':['month','siteIndex','chemicalIndex','preliminary','flagged','nd','trace','quantifiable','void','noResult','maxQuantPpb']}
    dump(OUT/'metadata.json',meta)
    assert sum(sum(v[:5]) for v in grouped.values())==len(seen)
    print('rows',len(raw),'unique',len(seen),'collapsed',discarded,'groups',len(grouped),'sites',len(sites),'chemicals',len(chems),'candidates',len(candidates),'february sites',len(feb),'AB617',len(ab617))
    for y in sorted(maxdate):
        print(y,'AMN:',[annual[(y,'257',i)] for i in range(5)], 'all studies:',[sum(n for (yr,s,c),n in annual.items() if yr==y and c==i) for i in range(5)])
if __name__=='__main__':main()
