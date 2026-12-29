#!/usr/bin/env python3
"""Prepare a conservative WHO DON metadata snapshot. Never infer event status.
Use --input JSON for a verified downloaded API response if direct access unavailable.
"""
import argparse, json, re, unicodedata, urllib.request
from datetime import datetime, timezone
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
API='https://www.who.int/api/news/diseaseoutbreaknews?$top=100&$orderby=PublicationDate%20desc&$select=Title,PublicationDate,ItemDefaultUrl'
BASE='https://www.who.int/emergencies/disease-outbreak-news/item'
GEO='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson'
def norm(s):
    return unicodedata.normalize('NFKD',s.casefold()).encode('ascii','ignore').decode()
# Countries map only by explicit mention in headline geography. A regional/global
# headline stays unmapped; no inference from report text or names of host species.
COUNTRIES={
 'democratic republic of the congo':('COD','Democratic Republic of the Congo'),
 'united states of america':('USA','United States'), 'syrian arab republic':('SYR','Syria'),
 'kingdom of saudi arabia':('SAU','Saudi Arabia'), 'united republic of tanzania':('TZA','Tanzania'),
 'plurinational state of bolivia':('BOL','Bolivia'),'russian federation':('RUS','Russia'),
 'papua new guinea':('PNG','Papua New Guinea'),'timor-leste':('TLS','Timor-Leste'),
 'viet nam':('VNM','Viet Nam'), 'la reunion':('REU','Réunion'),'mayotte':('MYT','Mayotte'),
 **{n.lower():(c,n) for c,n in [
 ('CHN','China'),('IND','India'),('DEU','Germany'),('CHE','Switzerland'),
 ('QAT','Qatar'),('FRA','France'),('KEN','Kenya'),('NGA','Nigeria'),('UGA','Uganda'),
 ('BGD','Bangladesh'),('ITA','Italy'),('ETH','Ethiopia'),('MRT','Mauritania'),
 ('SEN','Senegal'),('ISR','Israel'),('KHM','Cambodia'),('THA','Thailand'),
 ('MAR','Morocco'),('MEX','Mexico'),('AGO','Angola'),('RWA','Rwanda'),('BRB','Barbados')]}
}
PATTERNS=[
 (r'middle east respiratory syndrome', 'MERS', 'Human–animal interface'),
 (r'nipah', 'Nipah virus', 'Human–animal interface'),
 (r'ebola|bundibugyo|sudan virus','Ebola-related disease','Human–animal interface'),
 (r'mpox','Mpox','Human–animal interface'),
 (r'yellow fever','Yellow fever','Vector-borne topic'),
 (r'arboviral','Arboviral diseases','Vector-borne topic'),
 (r'chikungunya','Chikungunya','Vector-borne topic'),
 (r'avian influenza|influenza a\(h[0-9]+n[0-9]+\)','Avian influenza','Human–animal interface'),
 (r'polio','Poliovirus','Human health'),
 (r'shamonda','Shamonda virus','Vector-borne topic'),
 (r'hantavirus','Hantavirus','Human–animal interface'),
 (r'measles','Measles','Human health'),
 (r'food safety|cereulide','Food safety event','Food / environment'),
 (r'marburg','Marburg virus','Human–animal interface'),
 (r'seasonal influenza','Seasonal influenza','Human health'),
 (r'diphtheria','Diphtheria','Human health'),
 (r'rift valley fever','Rift Valley fever','Human–animal interface'),
 (r'cholera','Cholera','Food / environment'),
 (r'rabies','Rabies','Human–animal interface'),
 (r'anthrax','Anthrax','Human–animal interface'),
 (r'covid-19','COVID-19','Human health'),
 (r'meningococcal','Meningococcal disease','Human health'),
 (r'zika','Zika virus','Vector-borne topic'),
 (r'chapare','Chapare virus','Human–animal interface'),
 (r'oropouche','Oropouche virus','Vector-borne topic'),
 (r'west nile','West Nile virus','Vector-borne topic'),
 (r'undiagnosed|undetermined|community deaths','Undetermined illness','Unclassified'),
 (r'malaria','Malaria','Vector-borne topic'),
 (r'respiratory infection|pneumonia','Respiratory illness','Human health'),
 (r'public health intelligence','Public health intelligence','Surveillance context'),
]
def download(url):
    r=urllib.request.Request(url,headers={'User-Agent':'Nagle Analytics public-data snapshot (WHO DON metadata; noncommercial)','Accept':'application/json'})
    with urllib.request.urlopen(r,timeout=45) as resp:return json.load(resp)
def normalize(raw):
    rows=[]
    for p in raw.get('value',[]):
        t=p['Title']; n=norm(t); slug=p['ItemDefaultUrl'].lstrip('/')
        if not re.fullmatch(r'[A-Za-z0-9-]+',slug):continue
        # Geography is explicitly in title; only named countries are tagged. 
        # Avoid matching country names that are part of disease names (e.g., Sudan).
        places=[]
        for key,(code,name) in COUNTRIES.items():
            if re.search(r'(?<![a-z])'+re.escape(key)+r'(?![a-z])',n):
                places.append({'code':code,'name':name})
        disease,topic=next(((d,g) for exp,d,g in PATTERNS if re.search(exp,n)),('Other public health notice','Unclassified'))
        # Retain specific pathogen/clade labels from source when available.
        subject=disease
        subtype=re.search(r'influenza a\((h[0-9]+n[0-9]+)\)',n)
        if subtype:subject='Avian influenza A('+subtype.group(1).upper()+')'
        elif 'bundibugyo' in n:subject='Ebola disease (Bundibugyo virus)'
        elif 'sudan virus' in n:subject='Sudan virus disease'
        elif disease=='Poliovirus':
            typ=re.search(r'type ([12])',n)
            if typ:subject='Circulating vaccine-derived poliovirus type '+typ.group(1)
        elif disease=='Mpox':
            clade=re.search(r'clade (ia|ib|iib)',n)
            if clade:subject='Mpox (clade '+{'ia':'Ia','ib':'Ib','iib':'IIb'}[clade.group(1)]+')'
            if 'recombinant' in n:subject='Mpox (recombinant virus)'
        if places: geography=', '.join(x['name'] for x in places)
        elif 'african region' in n:geography='WHO African Region'
        elif 'region of the americas' in n:geography='Region of the Americas'
        elif 'northern hemisphere' in n:geography='Northern Hemisphere'
        elif 'multi-country' in n or 'multi-locations' in n:geography='Multiple countries / locations'
        elif 'global' in n:geography='Global'
        else: geography='No individually named location mapped'

        rows.append({'id':slug,'date':p['PublicationDate'][:10],
                     'disease':disease,'subject':subject,'topic':topic,'places':places,'geography':geography,
                     'url':BASE+'/'+slug})
    if len(rows)<80 or len({r['id'] for r in rows})!=len(rows):raise ValueError('Incomplete or duplicate source results')
    return sorted(rows,key=lambda x:(x['date'],x['id']),reverse=True)
def main():
    p=argparse.ArgumentParser(); p.add_argument('--input',type=Path); p.add_argument('--geo-input',type=Path);p.add_argument('--retrieved',default=datetime.now(timezone.utc).date().isoformat());args=p.parse_args()
    raw=json.loads(args.input.read_text()) if args.input else download(API)
    rows=normalize(raw)
    out=ROOT/'data/outbreaks';out.mkdir(parents=True,exist_ok=True)
    if args.geo_input or not (out/'countries.geojson').exists():
        geo=json.loads(args.geo_input.read_text()) if args.geo_input else download(GEO)
        features=[]
        for f in geo['features']:
            prop=f['properties']
            if prop['ADM0_A3']=='ATA':continue
            code=prop['ISO_A3_EH'] if prop['ISO_A3_EH']!='-99' else prop['ADM0_A3']
            f['properties']={'code':code,'name':prop['NAME_EN'] or prop['NAME']}
            features.append(f)
        (out/'countries.geojson').write_text(json.dumps({'type':'FeatureCollection','features':features},separators=(',',':')))
    snapshot={'retrieved':args.retrieved,'source':'WHO Disease Outbreak News','source_url':API,'records':rows,
              'scope':'Latest 100 WHO DON metadata records; labels derived conservatively from titles only. No case counts or outbreak status.'}
    temporary=out/'reports.json.tmp';temporary.write_text(json.dumps(snapshot,ensure_ascii=False,separators=(',',':')));temporary.replace(out/'reports.json')
    print(len(rows),'notices',rows[-1]['date'],'to',rows[0]['date'],Counter(x['topic'] for x in rows))
if __name__=='__main__':main()
