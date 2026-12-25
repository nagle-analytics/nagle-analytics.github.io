"""Build county aggregates directly from DPR's public annual PUR archives."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
import csv, hashlib, io, json, os, re, sys, time, zipfile
import requests
import polars as pl

BASE='https://files.cdpr.ca.gov/pub/outgoing/pur_archives/'
COLUMNS=['use_no','lbs_chm_used','acre_treated','unit_treated','applic_cnt','county_cd','record_id']
AG=['A','B','1','E','4','F']
ROOT=Path(os.environ['PUR_HISTORY_CACHE']).expanduser().resolve()
ROOT.mkdir(parents=True,exist_ok=True)
OUT=ROOT/'year-results'
OUT.mkdir(exist_ok=True)
ARCHIVES=ROOT/'archives'
ARCHIVES.mkdir(exist_ok=True)
SAMPLE=ROOT/'pur1990.zip'
SIZES={1990:39489339,1991:72273694,1992:80589571,1993:84981585,1994:95797848,1995:65849154,1996:57617954,1997:59395953,1998:59038675,1999:56875482,2000:57892933,2001:67282444,2002:91842373,2003:52070936,2004:53066349,2005:57958129,2006:59820604,2007:59842758,2008:100683593,2009:105822642,2010:113389043,2011:135955902,2012:140477328,2013:146372925,2014:148422599,2015:165817899,2016:170471372,2017:165269190,2018:175285868,2019:184367051,2020:187975823,2021:171042565,2022:162466236,2023:259617346,2024:285219705}
def download(year):
    path=SAMPLE if year==1990 and SAMPLE.exists() else ARCHIVES/f'pur{year}.zip'
    if path.is_file() and path.stat().st_size==SIZES[year]:return path
    target=BASE+f'pur{year}.zip'
    for attempt in range(3):
        try:
            t=time.time()
            with requests.get(target,stream=True,timeout=(20,120)) as resp:
                resp.raise_for_status()
                with path.open('wb') as f:
                    for chunk in resp.iter_content(1024*1024):f.write(chunk)
            if path.stat().st_size!=SIZES[year]:raise ValueError(f'Archive size mismatch {path.stat().st_size} expected {SIZES[year]}')
            print(f'DOWNLOADED {year} {path.stat().st_size/1e6:.1f} MB {time.time()-t:.1f}s',flush=True)
            return path
        except Exception as e:
            print(f'DOWNLOAD RETRY {year} {attempt}: {e}',flush=True);time.sleep(2*(attempt+1))
    raise RuntimeError(f'Download failed {year}')
def process(year):
    done=OUT/f'{year}.json'
    if done.exists():return json.loads(done.read_text(encoding='utf8'))
    p=download(year)
    t=time.time()
    audit={'year':year,'archive':BASE+f'pur{year}.zip','bytes':p.stat().st_size,'sha256':hashlib.file_digest(p.open('rb'),'sha256').hexdigest(),'county_rows':[]}
    with zipfile.ZipFile(p) as z:
        files={}
        for n in z.namelist():
            m=re.search(r'(?:^|[/\\])udc(?:\d{2}|\d{4})_(\d{1,2})\.(?:txt|csv)$',n,re.I)
            if m:
                code=int(m.group(1))
                if code in files:raise ValueError(f'Unexpected duplicate county file {year}/{code}: {n}')
                files[code]=n
        if not files:raise ValueError(f'No county records {year}: {z.namelist()[:60]}')
        audit['county_file_codes']=sorted(files)
        for code,n in sorted(files.items()):
            b=z.read(n)
            # Header can vary in case and whitespace, but required fields are stable.
            field_names=next(csv.reader(io.StringIO(b.splitlines()[0].decode('utf-8-sig',errors='replace'))))
            name_map={s.strip().lower():s for s in field_names}
            if not all(s in name_map for s in COLUMNS):raise ValueError(f'{year}/{code}: missing columns {name_map}')
            try:
                d=pl.read_csv(b,columns=[name_map[s] for s in COLUMNS],infer_schema_length=0,encoding='utf8-lossy',null_values=['NULL','null','NA','N/A']).rename({name_map[s]:s for s in COLUMNS if name_map[s]!=s})
            except Exception as e:
                # Some recent archives contain quoted text that triggers the fast
                # parser's parallel CSV chunking bug. The standard RFC CSV reader
                # validates every row length and selects only required columns.
                values={c:[] for c in COLUMNS}
                reader=csv.reader(io.TextIOWrapper(io.BytesIO(b),encoding='utf-8-sig',errors='replace',newline=''))
                header=next(reader)
                idx={c:header.index(name_map[c]) for c in COLUMNS}
                count=0
                for row in reader:
                    if len(row)!=len(header):raise ValueError(f'{year}/{code} {n}: malformed row {reader.line_num}, {len(row)} fields; expected {len(header)}')
                    for c in COLUMNS:values[c].append(row[idx[c]] or None)
                    count+=1
                d=pl.DataFrame(values,schema={c:pl.String for c in COLUMNS})
                print(f'CSV FALLBACK {year}/{code}: {count} rows verified',flush=True)
            if not d.height:
                audit['county_rows'].append({'code':code,'records':0,'pounds':None,'apps':None,'acres':None,'status':'no source records'})
                continue
            d=d.with_columns(pl.col(COLUMNS).str.strip_chars())
            d=d.with_columns(pl.col('county_cd').cast(pl.Int32,strict=False).alias('cc'),pl.col('record_id').str.to_uppercase(),pl.col('unit_treated').str.to_uppercase(),
                pl.col('lbs_chm_used').cast(pl.Float64,strict=False).alias('lbs'),pl.col('acre_treated').cast(pl.Float64,strict=False).alias('area'),pl.col('applic_cnt').cast(pl.Float64,strict=False).alias('app'))
            observed=d['cc'].drop_nulls().unique().sort().to_list()
            if observed!=[code]:raise ValueError(f'{year}/{code}: mismatching COUNTY_CD {observed}')
            nonnumeric=d.filter(pl.col('lbs_chm_used').is_not_null()&(pl.col('lbs_chm_used')!='')&pl.col('lbs').is_null()).height
            if nonnumeric:raise ValueError(f'{year}/{code}: {nonnumeric} nonnumeric pounds')
            invalid=d.filter(pl.col('lbs').is_not_null()&~pl.col('lbs').is_finite()).height
            if invalid:raise ValueError(f'{year}/{code}: nonfinite pounds {invalid}')
            raw=d['lbs'].sum()
            # Each use_no identifies a product application within the same year.
            # Confirm the repeated use-level fields agree across chemical rows.
            use=d.filter(pl.col('use_no').is_not_null()&(pl.col('use_no')!=''))
            orphan=d.height-use.height
            grouped=use.group_by('use_no').agg(pl.col('record_id').first(),pl.col('record_id').n_unique().alias('record_n'),pl.col('unit_treated').first(),pl.col('unit_treated').n_unique().alias('unit_n'),pl.col('area').first(),pl.col('area').n_unique().alias('area_n'),pl.col('app').first(),pl.col('app').n_unique().alias('app_n'))
            inconsistent=grouped.filter((pl.col('record_n')>1)|(pl.col('unit_n')>1)|(pl.col('area_n')>1)|(pl.col('app_n')>1)).height
            ag=grouped.filter(pl.col('record_id').is_in(AG))
            ag_null=ag.filter(pl.col('app').is_null()).height
            ag_nonone=ag.filter(pl.col('app').is_not_null()&(pl.col('app')!=1)).height
            ag_areas=grouped.filter(pl.col('unit_treated').is_in(['A','S'])&pl.col('area').is_not_null())
            acres=ag_areas.select(pl.when(pl.col('unit_treated')=='S').then(pl.col('area')/43560).otherwise(pl.col('area')).sum()).item()
            # If ambiguity, suppress auxiliary measures, not pounds.
            apps=ag['app'].sum() if not (orphan or inconsistent or ag_null) else None
            acres=acres if not (orphan or inconsistent) else None
            audit['county_rows'].append({'code':code,'records':d.height,'pounds':raw if d['lbs'].count()>0 else None,'apps':apps,'acres':acres,'status':'reported',
                'missing_lbs':d['lbs'].null_count(),'negative_lbs':d.filter(pl.col('lbs')<0).height,'unique_use':grouped.height,'orphan_use':orphan,'inconsistent_use':inconsistent,'ag_nonone':ag_nonone,'ag_missing_count':ag_null,
                'record_ids':d['record_id'].drop_nulls().unique().sort().to_list()})
    done.write_text(json.dumps(audit,indent=1),encoding='utf8')
    print(f"AGGREGATED {year} {len(audit['county_rows'])} county files {sum(x['records'] for x in audit['county_rows']):,} records {sum(x['pounds'] or 0 for x in audit['county_rows']):,.0f} lb {time.time()-t:.1f}s",flush=True)
    return audit
if __name__=='__main__':
    years=[int(y) for y in sys.argv[1:]] or list(range(1990,2025))
    failures=[]
    with ThreadPoolExecutor(max_workers=4) as ex:
        tasks={ex.submit(process,y):y for y in years}
        for fut in as_completed(tasks):
            try:fut.result()
            except Exception as e:
                y=tasks[fut];failures.append(y);print(f'FAILED {y}: {type(e).__name__}: {e}',flush=True)
    if failures:print('Failed years:',failures);sys.exit(1)
