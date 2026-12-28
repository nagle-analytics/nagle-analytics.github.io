"""Build public DPR COMTRS-level disclosed-pound aggregates (no raw use records)."""
from pathlib import Path
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import csv, gzip, hashlib, io, json, os, re, sys, zipfile
import polars as pl
import requests
import shapefile
from shapely.geometry import shape, mapping
from shapely.ops import unary_union

ROOT=Path(__file__).resolve().parents[1]
CACHE=Path(os.environ["PUR_SECTION_CACHE"]).resolve()
OUT=ROOT/"data/pesticides/sections"
CACHE.mkdir(parents=True,exist_ok=True)
OUT.mkdir(parents=True,exist_ok=True)
BASE="https://files.cdpr.ca.gov/pub/outgoing/pur_archives/"
PLSS="https://calpip.cdpr.ca.gov/content/groundwater/shapefiles/Statewide_CA_PLSS_NAD83AlbersCA.zip"
SIZES={2014:148422599,2015:165817899,2016:170471372,2017:165269190,2018:175285868,2019:184367051,2020:187975823,2021:171042565,2022:162466236,2023:259617346,2024:285219705}
AG=["A","B","1","E","4","F"]
KEY=re.compile(r"\d{2}[A-Z]\d{2}[NS]\d{2}[EW]\d{2}$")
FIELDS=["county_cd","record_id","comtrs","chem_code","lbs_chm_used"]
def fetch(name,url,size=None):
    p=CACHE/name
    if p.exists() and (size is None or p.stat().st_size==size):return p
    with requests.get(url,stream=True,timeout=(25,180)) as r:
        r.raise_for_status()
        with p.open("wb") as w:
            for block in r.iter_content(1<<20): w.write(block)
    if size and p.stat().st_size!=size: raise ValueError(f"Wrong archive size {name}")
    return p
def digest(p): 
    with p.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def compressed(data):
    return gzip.compress(json.dumps(data,separators=(",",":"),ensure_ascii=False,allow_nan=False).encode(),compresslevel=6,mtime=0)
def dump(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(compressed(data))
def coords(v):
    if isinstance(v,(float,int)):return round(v)
    return [coords(x) for x in v]
def geometry():
    p=fetch("plss.zip",PLSS)
    records=defaultdict(lambda:defaultdict(list))
    with zipfile.ZipFile(p) as z:
        def file(s):return io.BytesIO(z.read(next(n for n in z.namelist() if n.lower().endswith(s))))
        reader=shapefile.Reader(shp=file(".shp"),shx=file(".shx"),dbf=file(".dbf"))
        for sr in reader.iterShapeRecords():
            code=str(sr.record["CO_MTRS"]).strip().upper()
            county=str(sr.record["COUNTY_CD"]).zfill(2)
            if not code.startswith(county):raise ValueError((county,code))
            if not KEY.fullmatch(code):
                if code[2:] in ("BAY/DELTA","LAKETAHOE","SALTONSEA"):continue
                raise ValueError((county,code))
            geom=shape(sr.shape.__geo_interface__)
            if not geom.is_valid:geom=geom.buffer(0)
            records[county][code].append(geom)
    keys={}
    for county,sections in sorted(records.items()):
        features=[]
        for code,parts in sorted(sections.items()):
            g=unary_union(parts) if len(parts)>1 else parts[0]
            g=g.simplify(12,preserve_topology=True)
            m=mapping(g)
            if g.is_empty or m["type"] not in ("Polygon","MultiPolygon"):raise ValueError(code)
            features.append({"type":"Feature","id":code,"properties":{},"geometry":{"type":m["type"],"coordinates":coords(m["coordinates"])}})
        keys[county]=[f["id"] for f in features]
        dump(OUT/county/"geometry.json.gz",{"type":"FeatureCollection","features":features})
    if len(keys)!=58:raise ValueError("Expected 58 counties")
    print("GEOMETRY",sum(map(len,keys.values())),flush=True)
    return keys,{"source":PLSS,"sha256":digest(p),"sections":sum(map(len,keys.values()))}
def read_rows(b):
    fields=next(csv.reader(io.StringIO(b.splitlines()[0].decode("utf-8-sig",errors="replace"))))
    names={s.strip().lower():s for s in fields}
    if not set(FIELDS)<=set(names):raise ValueError(names)
    try:
        return pl.read_csv(b,columns=[names[s] for s in FIELDS],infer_schema_length=0,encoding="utf8-lossy",null_values=["NULL","null","NA","N/A"]).rename({names[s]:s for s in FIELDS if names[s]!=s})
    except Exception:
        r=csv.reader(io.TextIOWrapper(io.BytesIO(b),encoding="utf-8-sig",errors="replace",newline=""))
        header=next(r); idx=[header.index(names[s]) for s in FIELDS]
        buf=[]
        for row in r:
            if len(row)!=len(header):raise ValueError(f"Malformed row {r.line_num}")
            buf.append(tuple(row[i] or None for i in idx))
        return pl.DataFrame(buf,schema={x:pl.String for x in FIELDS},orient="row")
def year_build(y,keys):
    path=fetch(f"pur{y}.zip",BASE+f"pur{y}.zip",SIZES[y])
    expected=json.loads((ROOT/"data/pesticides/year-sources.json").read_text())[str(y)]
    sha=digest(path)
    # Never silently change the source snapshot.
    expected_sha=expected.get("archive_sha256")
    if not expected_sha or sha!=expected_sha:raise ValueError(f"Archive hash changed {y}")
    audit={"year":y,"archive_sha256":sha,"counties":{}}
    with zipfile.ZipFile(path) as z:
        chem_file=next(n for n in z.namelist() if n.lower().split("/")[-1]=="chemical.txt")
        names={}
        for row in csv.DictReader(io.TextIOWrapper(z.open(chem_file),encoding="utf-8-sig",errors="replace")):
            row={k.lower():v for k,v in row.items()}
            names[int(row["chem_code"])]=row["chemname"].strip()
        files={}
        for n in z.namelist():
            m=re.search(r"(?:^|/)udc(?:\d{2}|\d{4})_(\d{1,2})\.(?:txt|csv)$",n,re.I)
            if m:
                c=m.group(1).zfill(2)
                if c in files:raise ValueError(f"duplicate {y}/{c}")
                files[c]=n
        if sorted(files)!=sorted(keys):raise ValueError("County files mismatch")
        for c,n in sorted(files.items()):
            d=read_rows(z.read(n)).with_columns(pl.col(FIELDS).str.strip_chars())
            d=d.with_columns(pl.col("county_cd").cast(pl.Int32,strict=False).alias("county"),pl.col("chem_code").cast(pl.Int32,strict=False).alias("chemical"),pl.col("lbs_chm_used").cast(pl.Float64,strict=False).alias("lb"),pl.col("comtrs").str.to_uppercase(),pl.col("record_id").str.to_uppercase())
            if d.height and (d["county"].null_count() or d["county"].unique().to_list()!=[int(c)]):raise ValueError(f"County mismatch {y}/{c}")
            if d.filter(pl.col("lbs_chm_used").is_not_null()&(pl.col("lbs_chm_used")!="")&pl.col("lb").is_null()).height or d.filter(pl.col("lb").is_not_null()&~pl.col("lb").is_finite()).height:raise ValueError(f"Bad pound amount {y}/{c}")
            ag=d.filter(pl.col("record_id").is_in(AG))
            section_lookup={k:i for i,k in enumerate(keys[c])}
            grouped=ag.group_by("comtrs","chemical").agg(pl.col("lb").sum().alias("sum"),pl.col("lb").count().alias("count"),pl.col("lb").null_count().alias("blank"))
            vals=[]; matched_rows=0; unmatched_rows=0; unmatched_lb=0.0; matches=0.0; blank=0
            for sec,chem,pounds,count,miss in grouped.iter_rows():
                idx=section_lookup.get(sec)
                if idx is None or chem is None:
                    unmatched_rows+=count+miss; unmatched_lb+=pounds;continue
                vals.append([idx,chem,round(pounds,6) if count else None,miss])
                matched_rows+=count+miss;matches+=pounds;blank+=miss
            vals.sort(key=lambda x:(x[1],x[0]))
            all_chems=sorted(int(x) for x in d["chemical"].drop_nulls().unique())
            if not all(k in names for k in all_chems):raise ValueError(f"Missing chemical names {y}/{c}")
            county={"year":y,"county":c,"chemicals":[[k,names[k]] for k in all_chems],"values":vals,"mappedRows":matched_rows,"mappedPounds":round(matches,6),"blankRows":blank,"unmappedAgRows":unmatched_rows,"unmappedAgPounds":round(unmatched_lb,6),"agRows":ag.height}
            if matched_rows+unmatched_rows!=ag.height or abs(matches+unmatched_lb-ag["lb"].sum())>0.01:raise ValueError(f"Reconciliation failed {y}/{c}")
            dump(CACHE/"annual"/c/f"{y}.json.gz",county)
            audit["counties"][c]={k:county[k] for k in ["mappedRows","mappedPounds","blankRows","unmappedAgRows","unmappedAgPounds","agRows"]}
    print("YEAR",y,"mapped",sum(x["mappedRows"] for x in audit["counties"].values()),"unmapped",sum(x["unmappedAgRows"] for x in audit["counties"].values()),flush=True)
    return audit
def pack(years, annual):
    index={}
    for county in sorted(p.name for p in OUT.iterdir() if p.is_dir()):
        year_map={};pending={};chunks=[]
        for y in sorted(years,reverse=True):
            data=json.loads(gzip.decompress((annual/county/f"{y}.json.gz").read_bytes()))
            candidate={**pending,str(y):data}
            if pending and len(compressed(candidate))>550000:
                chunks.append(pending);pending={str(y):data}
            else:pending=candidate
        if pending:chunks.append(pending)
        for chunk in chunks:
            tag=f"years-{min(chunk)}-{max(chunk)}.json.gz"
            dump(OUT/county/tag,chunk)
            for y in chunk:year_map[y]=tag
        index[county]=year_map
    (OUT/"index.json").write_text(json.dumps(index,separators=(",",":")))
if __name__=="__main__":
    keys,geo=geometry()
    years=[int(x) for x in sys.argv[1:]] or sorted(SIZES)
    with ThreadPoolExecutor(max_workers=3) as ex: audits=list(ex.map(lambda y:year_build(y,keys),years))
    (OUT/"manifest.json").write_text(json.dumps({"geometry":geo,"years":audits},indent=1))
    pack(years,CACHE/"annual")
