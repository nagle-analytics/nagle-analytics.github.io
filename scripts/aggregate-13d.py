"""Build public county/month/crop/region/FFM aggregates from DPR Q3 XLSX.
Usage: python scripts/aggregate-13d.py [local_workbook.xlsx]
Only standard-library dependencies. No application identifiers or exact locations exported.
"""
import csv, hashlib, io, json, sys, zipfile
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "https://www.cdpr.ca.gov/wp-content/uploads/2026/10/1_3d_data_use_summary.xlsx"
raw = Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else urlopen(SOURCE).read()
z = zipfile.ZipFile(io.BytesIO(raw))
ns={"m":"http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
strings=["".join(t.text or "" for t in a.findall(".//m:t",ns)) for a in ET.fromstring(z.read("xl/sharedStrings.xml"))]
def read_row(row):
    vals={}
    for c in row:
        v=c.findtext("m:v",namespaces=ns)
        vals[c.attrib["r"].rstrip("0123456789")]=strings[int(v)] if c.attrib.get("t")=="s" else v
    return vals
sheet=ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
rows=[read_row(r) for r in sheet.findall(".//m:row",ns)]
assert rows[0]["A"]=="1,3-Dichloropropene Data Use Summary 2026 Q3"
assert [rows[1][k] for k in ["A","B","E","M","Q","S","U","Y","Z","AA","AF"]]==["YEAR","USE_NO","MONTH","POUNDS OF 13D","ACRES TREATED","UNIT_AREA","CROP","COUNTY","REGION","FUMIGATION CODE","ATP_13D"]
assert rows[-1]["A"]=="End of Spreadsheet"
rows=rows[2:-1]
months="JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split()
assert len(rows)==8775 and len({(r["A"],r["B"]) for r in rows})==len(rows)
groups=defaultdict(lambda:[0,Decimal(0),Decimal(0),Decimal(0),0])
year_totals=defaultdict(lambda:[0,Decimal(0),Decimal(0),Decimal(0),0])
for r in rows:
    y=int(r["A"]);m=months.index(r["E"])+1
    assert y in (2024,2025,2026) and (y!=2026 or m<=9)
    assert r["W"]=="573" and r["M"] is not None and r["AF"] is not None
    lb,atp=Decimal(r["M"]),Decimal(r["AF"])
    acres=Decimal(r["Q"]) if r.get("S")=="A" and r.get("Q") is not None else None
    assert lb>=0 and atp>=0 and (acres is None or acres>=0)
    key=(y,m,r["Y"],r["Z"],r["U"],r.get("AA") or "Unknown")
    for target in (groups[key],year_totals[y]):
        target[0]+=1;target[1]+=lb;target[2]+=atp
        if acres is not None: target[3]+=acres;target[4]+=1
def dec(n): return format(n.quantize(Decimal("0.00000001")).normalize(),"f")
out=ROOT/"data/fumigation";out.mkdir(parents=True,exist_ok=True)
fields=["year","month","county","region","crop","ffm","records","pounds_ai","adjusted_pounds","treated_acres","acre_records"]
with (out/"quarterly-use-2024-2026q3.csv").open("w",newline="",encoding="utf8") as f:
    writer=csv.writer(f,lineterminator="\n");writer.writerow(fields)
    for key,values in sorted(groups.items()):
        n,lb,atp,acres,known=values
        writer.writerow([*key,n,dec(lb),dec(atp),dec(acres) if known else "",known])
metadata={"source":SOURCE,"source_sha256":hashlib.sha256(raw).hexdigest(),"source_bytes":len(raw),"edition":"2026 Q3","updated":"2026-10-30","coverage_start":"2024-01-01","coverage_end":"2026-09-30","retrieved":"2026-12-24","source_records":len(rows),"aggregate_rows":len(groups),"annual_totals":{str(k):dict(zip(fields[6:],[v[0],dec(v[1]),dec(v[2]),dec(v[3]),v[4]])) for k,v in sorted(year_totals.items())}}
(out/"source.json").write_text(json.dumps(metadata,indent=2)+"\n",encoding="utf8")
print(json.dumps(metadata,indent=2))
