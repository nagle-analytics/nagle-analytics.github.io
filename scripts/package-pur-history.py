"""Package verified PUR county aggregates and published county comparison tables."""
import csv, json, re, hashlib, pathlib, os, requests, math, pymupdf
root=pathlib.Path(os.environ['PUR_HISTORY_CACHE']).expanduser().resolve()
out=pathlib.Path(__file__).resolve().parents[1]/'data/pesticides'
pinned=json.load((out/'year-sources.json').open(encoding='utf8'))
baseline=list(csv.DictReader((out/'county-pesticide-use-2023-2024.csv').open(encoding='utf-8-sig',newline='')))
names=[x['county'] for x in baseline]
assert len(names)==58 and names==sorted(names)
fips={x['county']:x['fips'] for x in baseline}
def ints(x):return int(x.replace(',',''))
def rows_from_pdf_text(path,n):
    lines=path.read_text(encoding='utf8').splitlines()
    exact={}
    for line in lines:
        for name in names:
            if line.startswith(name+' '):
                tokens=line[len(name):].split()
                if len(tokens)==n and all(re.fullmatch(r'[\d,]+',t) for t in tokens):exact[name]=tuple(map(ints,tokens))
    if len(exact)==58:return exact
    county_lines=[x for x in lines if x in names]
    value_lines=[tuple(map(ints,x.split())) for x in lines if len(x.split())==n and all(re.fullmatch(r'[\d,]+',t) for t in x.split())]
    assert county_lines==names and len(value_lines)==58,(path,len(county_lines),len(value_lines),len(exact))
    return dict(zip(county_lines,value_lines))
published={}
sources={}
for year in [2016,2017]:
    table='table1_county_rank' if year==2016 else 'table3_county_rank'
    url=f'https://files.cdpr.ca.gov/pub/outgoing/pur/data/{year}_PUR_report_textfiles/{table}/{table}.txt'
    resp=requests.get(url,timeout=30);resp.raise_for_status();assert hashlib.sha256(resp.content).hexdigest()==pinned[str(year)]['published_comparison_sha256'],'DPR comparison edition changed';r=list(csv.DictReader(resp.text.splitlines(),delimiter='\t'))
    assert len(r)==58 and set(x['COUNTY'] for x in r)==set(names)
    published[year]={x['COUNTY']:dict(pounds=int(x[f'LBS_{year}']),prior=int(x[f'LBS_{year-1}']),rank=int(x[f'RANK_{year}']),apps=None,acres=None) for x in r}
    sources[year]={'published_comparison_url':url,'published_comparison_sha256':hashlib.sha256(resp.content).hexdigest(),'published_auxiliary':False,'published_edition':year}
    if year==2016:
        published[2015]={x['COUNTY']:dict(pounds=int(x['LBS_2015']),prior=None,rank=int(x['RANK_2015']),apps=None,acres=None) for x in r}
        sources[2015]={'published_comparison_url':url,'published_comparison_sha256':hashlib.sha256(resp.content).hexdigest(),'published_auxiliary':False,'published_edition':2016}
links={str(y):[{'href':pinned[str(y)]['published_comparison_url'],'sha':pinned[str(y)]['published_comparison_sha256']},{'href':pinned[str(y)]['published_totals_url'],'sha':pinned[str(y)]['published_totals_sha256']}] for y in range(2018,2025)}
(root/'published').mkdir(exist_ok=True)
for sy,arr in links.items():
    for k,item in enumerate(arr):
        pdf=root/f'published/{sy}-{k}.pdf'
        if not pdf.exists():
            resp=requests.get(item['href'],timeout=30);resp.raise_for_status();pdf.write_bytes(resp.content)
        assert hashlib.file_digest(pdf.open('rb'),'sha256').hexdigest()==item['sha'],'DPR PDF edition changed'
        d=pymupdf.open(pdf);lines=[]
        for page in d:
            words=sorted(page.get_text('words'),key=lambda w:(w[1],w[0]));bands=[]
            for word in words:
                if bands and abs(bands[-1][0]-word[1])<2.8:bands[-1][1].append(word)
                else:bands.append((word[1],[word]))
            lines+=[' '.join(w[4] for w in sorted(b,key=lambda w:w[0])) for ty,b in bands]
        (root/f'published/{sy}-{k}.txt').write_text('\n'.join(lines),encoding='utf8')
for year in range(2018,2025):
    a=rows_from_pdf_text(root/f'published/{year}-0.txt',4)
    b=rows_from_pdf_text(root/f'published/{year}-1.txt',3)
    assert set(a)==set(b)==set(names)
    mismatch=[(n,a[n][2],b[n][0]) for n in names if a[n][2]!=b[n][0]]
    if mismatch:print('PUBLISHED TABLE MISMATCH',year,mismatch,flush=True)
    published[year]={n:dict(pounds=a[n][2],prior=a[n][0],rank=a[n][3],apps=b[n][1] if a[n][2]==b[n][0] else None,acres=b[n][2] if a[n][2]==b[n][0] else None) for n in names}
    sources[year]={'published_comparison_url':links[str(year)][0]['href'],'published_comparison_sha256':hashlib.file_digest((root/f'published/{year}-0.pdf').open('rb'),'sha256').hexdigest(),'published_totals_url':links[str(year)][1]['href'],'published_totals_sha256':hashlib.file_digest((root/f'published/{year}-1.pdf').open('rb'),'sha256').hexdigest(),'published_auxiliary':True,'published_auxiliary_count':58-len(mismatch),'published_auxiliary_pounds_mismatch_counties':[n for n,_,_ in mismatch],'published_edition':year}
for n in names:
    s=next(r for r in baseline if r['county']==n);e=published[2024][n]
    assert e==dict(pounds=int(s['p2024']),prior=int(s['p2023']),rank=int(s['rank2024']),apps=int(s['applications']),acres=int(s['acres'])),(n,e,s)
print('All 2024 current, prior, rank, applications and acres preserved exactly')
archive_total=0;result=[]
fieldnames=['year','fips','county','archive_pounds','archive_apps','archive_acres','archive_rows','archive_blank_pounds','archive_flags','published_pounds','published_prior_pounds','published_rank','published_apps','published_acres']
audit_rows=[]
for year in range(1990,2025):
    data=json.load((root/f'year-results/{year}.json').open(encoding='utf8'));r=data['county_rows']
    assert sorted(x['code'] for x in r)==list(range(1,59))
    assert data['sha256']==pinned[str(year)]['archive_sha256'],'DPR archive edition changed'
    source=sources.setdefault(year,{})
    source.update(archive_url=data['archive'],archive_sha256=data['sha256'],archive_bytes=data['bytes'],archive_records=sum(x['records'] for x in r),archive_blank_pounds=sum(x.get('missing_lbs',0) for x in r),archive_county_files=len(r))
    archive_total+=source['archive_records']
    for x in sorted(r,key=lambda d:d['code']):
        county=names[x['code']-1]
        assert fips[county]=="06"+f"{2*x['code']-1:03d}"
        flags=[]
        if not x['records']:flags.append('County file contains no rows; amount unavailable.')
        if x.get('ag_missing_count'):flags.append('Ag application count unavailable: missing count fields.')
        if x.get('inconsistent_use') or x.get('orphan_use'):flags.append('Auxiliary counts unavailable: inconsistent or missing product-use identifiers.')
        if x.get('ag_nonone'):flags.append('Ag application count unavailable: some agricultural count fields are not 1.')
        if x.get('negative_lbs'):flags.append('Negative numeric pounds retained as reported.')
        pub=published.get(year,{}).get(county,{})
        result.append(dict(year=year,fips=fips[county],county=county,archive_pounds=None if x['pounds'] is None else round(x['pounds'],3),archive_apps=None if x['apps'] is None or x.get('ag_nonone') else round(x['apps']),archive_acres=None if x['acres'] is None else round(x['acres'],3),archive_rows=x['records'],archive_blank_pounds=x.get('missing_lbs',0),archive_flags=' '.join(flags),published_pounds=pub.get('pounds'),published_prior_pounds=pub.get('prior'),published_rank=pub.get('rank'),published_apps=pub.get('apps'),published_acres=pub.get('acres')))
    av=sum(x['pounds'] or 0 for x in r);pv=sum(x['pounds'] for x in published[year].values()) if year in published else None
    source.update(archive_pounds_total=round(av,3),archive_missing_counties=sum(x['pounds'] is None for x in r),archive_missing_apps=sum(x['apps'] is None or bool(x.get('ag_nonone')) for x in r),archive_missing_acres=sum(x['acres'] is None for x in r),published_pounds_total=pv)
    print(year,'archive',round(av),'blank',source['archive_blank_pounds'],'published',pv,'empty',source['archive_missing_counties'])
assert len(result)==2030 and archive_total==124490753
p=out/'county-pesticide-use-1990-2024.csv'
with p.open('w',encoding='utf8',newline='') as f:
    w=csv.DictWriter(f,fieldnames=fieldnames,lineterminator='\n');w.writeheader();w.writerows(result)
(out/'year-sources.json').write_text(json.dumps(sources,indent=1)+'\n',encoding='utf8')
print('Wrote',len(result),'county-years',p.stat().st_size,'bytes sha256',hashlib.file_digest(p.open('rb'),'sha256').hexdigest())
