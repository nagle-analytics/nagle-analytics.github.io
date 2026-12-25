#!/usr/bin/env python3
"""Aggregate public DPR SURF workbook rows for the 2015–2025 explorer.
Uses only Python's standard library and writes no sample IDs or precise coordinates.
Usage:
 python scripts/prepare-surface-water.py water2010.xlsx water2018.xlsx sediment.xlsx sites.xlsx
"""
import argparse, collections as C, datetime as D, gzip, hashlib, json, pathlib, xml.etree.ElementTree as E, zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'data'/'surface-water'
M='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
SOURCES={
'water2010':'https://www.cdpr.ca.gov/wp-content/uploads/2026/06/surf_water_data_2010-2017.xlsx',
'water2018':'https://www.cdpr.ca.gov/wp-content/uploads/2026/06/surf_water_data_2018-2025.xlsx',
'sediment':'https://www.cdpr.ca.gov/wp-content/uploads/2026/06/surf_sediment_data_all.xlsx',
'sites':'https://www.cdpr.ca.gov/wp-content/uploads/2026/06/table_of_dpr_sampling_site_june_15_2026.xlsx',
'context':'https://www.cdpr.ca.gov/environmental-monitoring/surface-water/',
'update':'https://www.cdpr.ca.gov/2026/06/22/2026-surface-water-database-surf-update/',
'about':'https://www.cdpr.ca.gov/wp-content/uploads/2026/11/about_surf_powerbi.pdf'}
LOW,HIGH=2015,2025
def filehash(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def shared(z):
    if 'xl/sharedStrings.xml' not in z.namelist():return []
    out=[]
    with z.open('xl/sharedStrings.xml') as f:
        for _,e in E.iterparse(f,events=('end',)):
            if e.tag==M+'si':
                out.append(''.join(x.text or '' for x in e.iter(M+'t')));e.clear()
    return out
def rows(p):
    with zipfile.ZipFile(p) as z:
        ss=shared(z)
        with z.open('xl/worksheets/sheet1.xml') as f:
            events=E.iterparse(f,events=('start','end'));sheet_data=None
            for ev,e in events:
                if ev=='start' and e.tag==M+'sheetData':sheet_data=e
                if ev=='end' and e.tag==M+'row':
                    vals={}
                    for c in e:
                        if c.tag!=M+'c':continue
                        col=c.get('r','').rstrip('0123456789');v=c.find(M+'v')
                        if v is not None and v.text is not None:vals[col]=ss[int(v.text)] if c.get('t')=='s' else v.text
                        elif c.get('t')=='inlineStr':vals[col]=''.join(x.text or '' for x in c.iter(M+'t'))
                    yield vals
                    if sheet_data is not None:sheet_data.clear()
def date(x):
    try:return D.date(1899,12,30)+D.timedelta(days=int(float(x)))
    except (TypeError,ValueError,OverflowError):
        for fmt in ('%m/%d/%Y','%Y-%m-%d'):
            try:return D.datetime.strptime(x,fmt).date()
            except (ValueError,TypeError):pass
    return None
def n(x):
    try:return float(x)
    except (ValueError,TypeError):return None
def dump(path,data,compress=False):
    value=(json.dumps(data,ensure_ascii=True,separators=(',',':'))+'\n').encode('utf8')
    if compress:path.write_bytes(gzip.compress(value,compresslevel=9,mtime=0))
    else:path.write_bytes(value)
def summarize(matrix,files):
    grouped=C.defaultdict(lambda:[0,0,0,0,None]);ids=set();raw=0;dates={};bad=0;years=C.Counter();missingCounty=0;missingChemical=0;classes=C.Counter();sourceCounts=C.Counter();types=C.Counter()
    sed=matrix=='sediment';flagcol='R' if sed else 'Q';sourcecol='O' if sed else 'N';idcol='S' if sed else 'R'
    expected_header={'County':'A','Site Code':'B','Sample Date':'F','Chemical Name':'G','Concentration PPB':'H','Level of Quantification PPB':'I','Sample Type':'K','Data Source':sourcecol,'Trace Flag':flagcol,'Record ID':idcol}
    source_file_counts={}
    for p in files:
        file_raw=0;file_sel=0;validated=False
        for r in rows(p):
            if r.get(idcol)=='Record ID':
                assert all(r.get(k)==label for label,k in expected_header.items()),(p,'Schema changed');validated=True
                continue
            if not r.get(idcol):continue
            raw+=1;file_raw+=1
            d=date(r.get('F',''));assert d is not None,(p,'Bad sample date')
            if not LOW<=d.year<=HIGH:continue
            file_sel+=1;years[d.year]+=1
            id_=r[idcol];assert id_ not in ids,(p,'Duplicate Record ID',id_);ids.add(id_)
            co=n(r.get('H'));loq=n(r.get('I'));flag=r.get(flagcol,'').strip().upper()
            assert flag in ('NA','T',''),(p,'Unknown trace flag',flag)
            cat=3
            if flag=='T':
                cat=1;assert co==0 or co is None,(p,'Trace positive numeric value')
            elif co==0:cat=0
            elif co is not None and co>0 and loq is not None and loq>0 and co>=loq:cat=2
            # Keep unusable classifications in unavailable, never turn them into zero.
            cty=r.get('A','').strip();cty='Unknown county' if cty in ('','NA','N/A') else cty
            chem=r.get('G','').strip();source=r.get(sourcecol,'').strip() or 'Unknown source';sample_type=r.get('K','').strip() or 'Unknown sample type'
            if chem in ('','NA','N/A'):chem='Unknown analyte';missingChemical+=1
            if cty=='Unknown county':missingCounty+=1
            sourceCounts[source]+=1;types[sample_type]+=1
            key=(d.year,d.month,cty,chem,source,sample_type);g=grouped[key];g[cat]+=1;classes[cat]+=1
            if cat==2:g[4]=max(g[4] or 0,co)
            if d.year not in dates:dates[d.year]=[d,d]
            else:dates[d.year]=[min(dates[d.year][0],d),max(dates[d.year][1],d)]
        assert validated
        source_file_counts[p.name]={'raw_rows':file_raw,'in_window':file_sel}
        print(p.name,'raw',file_raw,'window',file_sel,flush=True)
    counties=sorted({k[2] for k in grouped});chemicals=sorted({k[3] for k in grouped},key=str.casefold);sources=sorted(sourceCounts);samples=sorted(types)
    ix={i:{x:j for j,x in enumerate(v)} for i,v in [(2,counties),(3,chemicals),(4,sources),(5,samples)]}
    # Use gzip JSON for a small browser payload. Keep annual files separate for easy updates.
    parts=[]
    for y in sorted(dates):
        data=[[k[1],*[ix[i][k[i]] for i in range(2,6)],*v] for k,v in sorted(grouped.items()) if k[0]==y]
        name=f'{matrix}-{y}.json.gz';dump(OUT/name,data,True);parts.append(name)
        assert sum(sum(x[5:9]) for x in data)==years[y]
    info={'counties':counties,'chemicals':chemicals,'sources':sources,'sampleTypes':samples,'files':parts,'years':sorted(dates),'dates':{y:[d.isoformat() for d in v] for y,v in dates.items()},'rawRows':raw,'selectedRows':len(ids),'classCounts':{'nd':classes[0],'trace':classes[1],'quantifiable':classes[2],'unavailable':classes[3]},'missingCounty':missingCounty,'missingChemical':missingChemical,'yearRecords':dict(years),'sourceCounts':dict(sourceCounts),'sampleTypeCounts':dict(types),'groups':len(grouped),'rawFileCounts':source_file_counts}
    print(matrix,'summary',info['classCounts'],'selected',len(ids),'groups',len(grouped),'county missing',missingCounty,'chemicals',len(chemicals),flush=True)
    assert sum(classes.values())==len(ids)==sum(years.values())
    return info
def inventory(p):
    sites={};counts=C.Counter();types=C.Counter()
    for r in rows(p):
        if r.get('A')=='Site code' or not r.get('A') or not r.get('E') or not r.get('F'):continue
        # County-level inventory only. Do not save individual code, name or coordinate.
        site=r['A'].strip();county=r['E'].strip();typ=r['F'].strip()
        assert site and site not in sites,('Duplicate station code',site)
        sites[site]=county;counts[county]+=1;types[typ]+=1
    return {'siteCount':len(sites),'counties':dict(counts),'types':dict(types)}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('water2010','water2018','sediment','sites'):p.add_argument(name,type=pathlib.Path)
    args=p.parse_args();OUT.mkdir(exist_ok=True,parents=True)
    paths=vars(args)
    meta={'sources':SOURCES,'sourceRelease':'May/June 2026','window':[LOW,HIGH],'partialYear':HIGH,'hashes':{k:{'sha256':filehash(v),'bytes':v.stat().st_size} for k,v in paths.items()},'groupFields':['month','countyIndex','chemicalIndex','sourceIndex','sampleTypeIndex','nd','trace','quantifiable','unavailable','maxQuantPPB'],'water':summarize('water',[args.water2010,args.water2018]),'sediment':summarize('sediment',[args.sediment]),'inventory':inventory(args.sites)}
    dump(OUT/'metadata.json',meta)
    print('inventory',meta['inventory'],flush=True)
if __name__=='__main__':main()
