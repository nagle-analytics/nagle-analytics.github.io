#!/usr/bin/env python3
"""Download NASA GISTEMP v4 tables and compact official 2° gridded anomalies.
Requires Python, NumPy and SciPy; optional argument is already-downloaded NetCDF gzip.
Map each full year at decade intervals plus most recent three full years and latest month.
"""
import gzip, json, pathlib, datetime, urllib.request, argparse, tempfile
import numpy as np
from scipy.io import netcdf_file
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'data/climate'
BASE='https://data.giss.nasa.gov/gistemp/tabledata_v4/'
GRID='https://data.giss.nasa.gov/pub/gistemp/gistemp1200_GHCNv4_ERSSTv5.nc.gz'
def download(url,path):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'NagleAnalytics/1.0'}),timeout=90) as r, open(path,'wb') as f:
        import shutil
        shutil.copyfileobj(r,f,length=1024*1024)
def prepare(grid):
    with gzip.open(grid) as gz:
        f=netcdf_file(gz,mmap=False)
        v=f.variables['tempanomaly']
        data=v[:].copy()
        lat=f.variables['lat'][:].astype(float).tolist()
        lon=f.variables['lon'][:].astype(float).tolist()
        dates=[datetime.date(1800,1,1)+datetime.timedelta(days=int(t)) for t in f.variables['time'][:]]
        scale=float(v.scale_factor); missing=int(v._FillValue)
        f.close()
    by_year={}
    for i,date in enumerate(dates): by_year.setdefault(date.year,[]).append(i)
    complete=[y for y,ii in by_year.items() if len(ii)==12 and all(dates[i].month==j+1 for j,i in enumerate(ii))]
    periods=sorted({y for y in complete if y%10==0}|set(complete[-3:]))
    layers=[]
    def write_layer(key,label,arr):
        # Store rounded hundredths of a degree, null = no complete observations.
        values=[None if not np.isfinite(v) else int(np.rint(v*100)) for v in arr.ravel()]
        (OUT/(key+'.json')).write_text(json.dumps(values,separators=(',',':')))
        layers.append({'key':key,'label':label,'valid':sum(v is not None for v in values)})
    for y in periods:
        a=data[by_year[y],:,:]
        valid=np.all(a!=missing,axis=0)
        avg=np.where(valid,np.mean(a.astype(float),axis=0)*scale,np.nan)
        write_layer(str(y),str(y)+' annual mean',avg)
    i=len(dates)-1; a=data[i,:,:]; d=dates[i]
    write_layer(d.strftime('%Y-%m'),d.strftime('%B %Y'),np.where(a!=missing,a.astype(float)*scale,np.nan))
    meta={'source':GRID,'source_title':'NASA GISTEMP v4 1200 km smoothing land-ocean gridded temperature anomalies','retrieved':datetime.datetime.now(datetime.timezone.utc).isoformat(),'baseline':'1951–1980','units':'hundredths of °C','lat':lat,'lon':lon,'layers':layers}
    (OUT/'grid.json').write_text(json.dumps(meta,separators=(',',':')))
    print(len(layers),'layers, latest',d)
if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('--grid'); p.add_argument('--skip-tables',action='store_true'); p.add_argument('--tables-only',action='store_true'); args=p.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    if not args.skip_tables:
        for out,code in [('global','GLB'),('north','NH'),('south','SH')]:
            download(BASE+code+'.Ts+dSST.csv',OUT/(out+'.csv'))
    if args.tables_only: raise SystemExit(0)
    if args.grid: prepare(args.grid)
    else:
        with tempfile.TemporaryDirectory() as d:
            path=pathlib.Path(d)/'giss.nc.gz'; download(GRID,path); prepare(path)
