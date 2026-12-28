"""Verify all public section bundles, coverage and source provenance."""
import gzip, json, math
from pathlib import Path
root=Path(__file__).resolve().parents[1]/"data/pesticides"
folder=root/"sections"
index=json.loads((folder/"index.json").read_text())
manifest=json.loads((folder/"manifest.json").read_text())
sources=json.loads((root/"year-sources.json").read_text())
assert len(index)==58
count=0; rows=0; pairs=0
for c,years in index.items():
    assert set(years)==set(map(str,range(2014,2025)))
    geo=json.loads(gzip.decompress((folder/c/"geometry.json.gz").read_bytes()))
    ids=[f["id"] for f in geo["features"]]
    assert len(ids)==len(set(ids)) and all(x.startswith(c) for x in ids)
    count+=len(ids)
    packs={}
    for y,filename in years.items():
        if filename not in packs:
            packs[filename]=json.loads(gzip.decompress((folder/c/filename).read_bytes()))
        d=packs[filename][y]
        assert str(d["year"])==y and d["county"]==c
        chem={x[0] for x in d["chemicals"]}
        seen=set()
        for i,code,pounds,blank in d["values"]:
            assert i in range(len(ids)) and code in chem and (i,code) not in seen
            assert pounds is None or math.isfinite(pounds)
            assert isinstance(blank,int) and blank>=0
            seen.add((i,code))
        assert abs(math.fsum(v[2] or 0 for v in d["values"])-d["mappedPounds"])<0.1
        a=next(x for x in manifest["years"] if str(x["year"])==y)
        assert a["archive_sha256"]==sources[y]["archive_sha256"]
        assert d["mappedRows"]+d["unmappedAgRows"]==d["agRows"]
        assert all(d[k]==a["counties"][c][k] for k in a["counties"][c])
        rows+=d["mappedRows"];pairs+=len(seen)
assert count==manifest["geometry"]["sections"]
print(f"Validated {len(index)*11} county-years, {count:,} section geometries, {rows:,} mapped chemical records and {pairs:,} section/chemical/year aggregates.")
