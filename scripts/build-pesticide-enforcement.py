"""Build public California DPR enforcement aggregates. Python 3.10+, openpyxl.
Run from repository root: python scripts/build-pesticide-enforcement.py --out data/pesticide-enforcement/dashboard.json
Source workbooks stay in temporary cache or --cache directory, never committed.
"""
import argparse, collections, datetime, hashlib, json, pathlib, re, tempfile, urllib.request
import openpyxl

URLS = {
    "inspections":"https://www.cdpr.ca.gov/wp-content/uploads/2026/03/inspections.xlsx",
    "nois":"https://www.cdpr.ca.gov/wp-content/uploads/2025/12/notices_of_intent.xlsx",
    "permits":"https://www.cdpr.ca.gov/wp-content/uploads/2025/12/restricted_material_permits.xlsx",
    "investigations":"https://www.cdpr.ca.gov/wp-content/uploads/2025/12/enf_investigations.xlsx",
    "responses":"https://www.cdpr.ca.gov/wp-content/uploads/2025/12/enforcement_response.xlsx",
    "oversight":"https://www.cdpr.ca.gov/wp-content/uploads/2025/12/dpr_oversight.xlsx",
    "penalties":"https://www.cdpr.ca.gov/wp-content/uploads/2026/10/cac_admin_civil_penalties-092024_092026.xlsx",
}
def clean(s): return " ".join(str(s).replace("\u200b","").split())
def load(key,cache):
    f=cache/(key+".xlsx")
    if not f.exists():
        request=urllib.request.Request(URLS[key],headers={"User-Agent":"Mozilla/5.0 DPR public data aggregation"})
        with urllib.request.urlopen(request,timeout=90) as response: f.write_bytes(response.read())
    ws=openpyxl.load_workbook(f,read_only=True,data_only=True).active
    return f,ws

def build(cache):
    sources={}; monthly={}; counties=set(); data={}; annual_meta={}
    configs={
       "inspections":(4,lambda r:clean(r[2])),
       "investigations":(5,lambda r:clean(r[2])+" | "+clean(r[3])),
       "responses":(4,lambda r:clean(r[2])+" | "+clean(r[3])),
       "permits":(3,lambda r:clean(r[2])),
       "nois":(3,lambda r:clean(r[2])),
    }
    for key,(val,cat) in configs.items():
        f,w=load(key,cache)
        rows=collections.defaultdict(int); n=0; dates=[]; descriptions={}; original=0
        for r in w.iter_rows(values_only=True):
            if not isinstance(r[1],datetime.datetime):continue
            c=clean(r[0]); dt=r[1]; category=cat(r)
            assert isinstance(r[val],int) and r[val]>=0,(key,"noninteger count")
            assert dt.day==1,(key,"not monthly")
            counties.add(c); dates.append(dt.date()); n+=1; original+=r[val]
            # Repeated inspection category rows represent published counts with hidden subdivision;
            # the official workbook describes the bar graph as total counts. Sum, do not deduplicate.
            rows[(c,dt.year,dt.month,category)]+=r[val]
            if key=="inspections":descriptions[category]=clean(r[3])
            if key=="investigations":descriptions[category]=clean(r[4])
        assert sum(rows.values())==original
        monthly[key]=rows
        categories=sorted({x[3] for x in rows})
        date_min,date_max=min(dates),max(dates)
        years={y:max(dt.month for dt in dates if dt.year==y) for y in sorted({dt.year for dt in dates})}
        b=collections.defaultdict(lambda:[0,set()])
        for (c,y,m,category),count in rows.items():
            bucket=b[(c,y,category)];bucket[0]+=count;bucket[1].add(m)
        sources[key]={"url":URLS[key],"sha256":hashlib.sha256(f.read_bytes()).hexdigest(),"sheet":w.title,"inputRows":n,"monthlyGroups":len(rows),"count":original,"firstMonth":date_min.isoformat()[:7],"lastMonth":date_max.isoformat()[:7]}
        annual_meta[key]={"categories":categories,"months":years,"descriptions":descriptions}
        data[key]=[[y,c,category,v[0],len(v[1])] for (c,y,category),v in sorted(b.items())]
    assert len(counties)==58
    # Only same county/month when both count rows are present; not a statutory inspection-rate denominator.
    matched=collections.defaultdict(lambda:[0,0,0])
    rows=monthly["nois"]
    for (c,y,m,cat),a in rows.items():
        if cat!="Notices of Intent":continue
        k=(c,y,m,"Pre-application Inspections")
        if k in rows:
            v=matched[(y,c)];v[0]+=a;v[1]+=rows[k];v[2]+=1
    paired=[[y,c,*vals] for (y,c),vals in sorted(matched.items())]
    # No inspection number is retained in output, only statewide annual counts.
    f,w=load("oversight",cache); byyear=collections.Counter(); identifiers=set(); dates=[]
    for r in w.iter_rows(values_only=True):
        if not isinstance(r[2],datetime.datetime):continue
        assert r[1] not in identifiers,"duplicate oversight ID"
        identifiers.add(r[1]);dates.append(r[2].date());byyear[r[2].year]+=1
    sources["oversight"]={"url":URLS["oversight"],"sha256":hashlib.sha256(f.read_bytes()).hexdigest(),"sheet":w.title,"inputRows":len(identifiers),"firstDate":str(min(dates)),"lastDate":str(max(dates))}
    # Use NOPA county-number composite for distinct case counts; never retain any case ID/name.
    # Multiple code rows can repeat or differ in Final Fine, so no dollar total is inferred.
    f,w=load("penalties",cache); cases=set(); dates=[]; n=0; year_cases=collections.defaultdict(set)
    for r in w.iter_rows(values_only=True):
        if not isinstance(r[4],datetime.datetime):continue
        key=(clean(r[0]),clean(r[2]));cases.add(key);dates.append(r[4].date());year_cases[r[4].year].add(key);n+=1
    sources["penalties"]={"url":URLS["penalties"],"sha256":hashlib.sha256(f.read_bytes()).hexdigest(),"sheet":w.title,"inputRows":n,"firstDate":str(min(dates)),"lastDate":str(max(dates))}
    # Compact annual rows: [year, county index, category index, count, reporting months].
    county_list=sorted(counties)
    for k,rs in data.items():
        data[k]=[[y,county_list.index(c),annual_meta[k]["categories"].index(cat),n,m] for y,c,cat,n,m in rs]
    paired=[[y,county_list.index(c),a,b,m] for y,c,a,b,m in paired]
    return {"edition":"2026-12-24","counties":county_list,"sources":sources,"meta":annual_meta,"annual":data,"matchedNoi":paired,"oversight":[[y,n] for y,n in sorted(byyear.items())],"penalties":{"rows":n,"distinctCases":len(cases),"byYear":[[y,len(v)] for y,v in sorted(year_cases.items())],"window":"2024-09-01 to 2026-09-30 (incident window; last dated row 2026-08-31)"}}
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--cache",type=pathlib.Path)
    p.add_argument("--out",type=pathlib.Path,default=pathlib.Path("data/pesticide-enforcement/dashboard.json"))
    args=p.parse_args()
    if args.cache:
        args.cache.mkdir(parents=True,exist_ok=True);d=build(args.cache)
    else:
        with tempfile.TemporaryDirectory() as tmp:d=build(pathlib.Path(tmp))
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps(d,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    for k,v in d["sources"].items():print(k,v)
    print("annual groups",sum(len(v) for v in d["annual"].values()),"matched county-years",len(d["matchedNoi"]))
if __name__=="__main__":main()
