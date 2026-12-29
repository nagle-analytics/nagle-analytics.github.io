#!/usr/bin/env python3
"""Build a compact annual SEC XBRL snapshot for a curated US company watchlist."""
import datetime, json, pathlib, time, urllib.request, os
BASE=pathlib.Path(__file__).resolve().parents[1]
UNIVERSE=[
 ('AAPL','NASDAQ',320193,'Technology'),('MSFT','NASDAQ',789019,'Technology'),
 ('NVDA','NASDAQ',1045810,'Technology'),('AMD','NASDAQ',2488,'Technology'),
 ('AMZN','NASDAQ',1018724,'Consumer discretionary'),('TSLA','NASDAQ',1318605,'Consumer discretionary'),
 ('GOOGL','NASDAQ',1652044,'Communication services'),('META','NASDAQ',1326801,'Communication services'),('NFLX','NASDAQ',1065280,'Communication services'),
 ('JNJ','NYSE',200406,'Healthcare'),('ABBV','NYSE',1551152,'Healthcare'),
 ('XOM','NYSE',34088,'Energy'),('CVX','NYSE',93410,'Energy'),
 ('WMT','NYSE',104169,'Consumer staples'),('COST','NASDAQ',909832,'Consumer staples'),('KO','NYSE',21344,'Consumer staples'),('PG','NYSE',80424,'Consumer staples'),
 ('CAT','NYSE',18230,'Industrials'),('UNP','NYSE',100885,'Industrials'),('UPS','NYSE',1090727,'Industrials'),
 ('NKE','NYSE',320187,'Consumer discretionary'),('MCD','NYSE',63908,'Consumer discretionary'),
 ('V','NYSE',1403161,'Financials'),('MA','NYSE',1141391,'Financials')]
TAGS={'revenue':['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'],
'netIncome':['NetIncomeLoss','ProfitLoss'],'operatingIncome':['OperatingIncomeLoss'],
'grossProfit':['GrossProfit'],'eps':['EarningsPerShareDiluted']}
def eligible(row,retrieved):
    try:
        return (row['form'] in ('10-K','10-K/A') and
          350 <= (datetime.date.fromisoformat(row['end']) - datetime.date.fromisoformat(row['start'])).days <= 378
          and row['end'] >= '2015-01-01' and row['filed'] <= retrieved)
    except (KeyError,ValueError):
        return False
def fact_rows(facts,tags,unit,retrieved):
    result={}
    for rank,tag in enumerate(tags):
        for row in facts.get(tag,{}).get('units',{}).get(unit,[]):
            if not eligible(row,retrieved): continue
            k=(row['start'],row['end'])
            v={'value':row['val'],'tag':tag,'filed':row['filed'],'accession':row['accn']}
            if k not in result or (rank,-int(row['filed'].replace('-',''))) < result[k][0]:
                result[k]=((rank,-int(row['filed'].replace('-',''))),v)
    return {k:v for k,(_,v) in result.items()}
def main():
    retrieved=datetime.date.today().isoformat()
    companies=[]; failed=[]
    cache=pathlib.Path(os.environ.get('SEC_CACHE','/tmp/nagle_sec_cache'));cache.mkdir(parents=True,exist_ok=True)
    ua=os.environ.get('SEC_USER_AGENT','Nagle Analytics public-data dashboard https://nagle-analytics.github.io/')
    for ticker,exchange,cik,sector in UNIVERSE:
        try:
            url=f'https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json'
            p=cache/f'{cik}.json'
            if p.is_file() and os.environ.get('USE_SEC_CACHE')=='1': raw=p.read_bytes()
            else:
                request=urllib.request.Request(url,headers={'User-Agent':ua,'Accept':'application/json'})
                with urllib.request.urlopen(request,timeout=35) as response: raw=response.read()
                p.write_bytes(raw);time.sleep(.3)
            source=json.loads(raw);assert source['cik']==cik
            facts=source['facts']['us-gaap']; records={field:fact_rows(facts,tags,'USD/shares' if field=='eps' else 'USD',retrieved) for field,tags in TAGS.items()}
            # Use revenue periods as the authoritative alignment; deduplicate end-calendar years.
            recent={}
            for (start,end), revenue in sorted(records['revenue'].items()):
                year=int(end[:4]); previous=recent.get(year)
                if previous and previous['end']>=end: continue
                metric={key:rows.get((start,end)) for key,rows in records.items()}
                item={'year':year,'start':start,'end':end,'metrics':metric}
                recent[year]=item
            annual=[recent[y] for y in sorted(recent) if recent[y]['metrics']['revenue']['value']>0]
            if not annual: raise ValueError('No matching annual revenue facts')
            companies.append({'ticker':ticker,'exchange':exchange,'cik':cik,'sector':sector,'name':source['entityName'],'source':url,'annual':annual})
            print(ticker,len(annual),annual[-1]['end'],annual[-1]['metrics']['revenue']['value'],flush=True)
        except Exception as e: failed.append({'ticker':ticker,'error':str(e)});print('FAILED',ticker,e,flush=True)
    if len(companies)!=len(UNIVERSE): raise RuntimeError(f'Only {len(companies)} of {len(UNIVERSE)} companies downloaded; refusing to replace snapshot')
    dest=BASE/'data/markets/company-facts.json';dest.parent.mkdir(parents=True,exist_ok=True)
    payload={'retrieved':retrieved,'source':'SEC EDGAR Company Facts API','coverage':'Curated US-listed companies; fiscal years grouped by year of period end, not fiscal year label.','companies':companies,'failed':failed}
    dest.write_text(json.dumps(payload,separators=(',',':'))+'\n',encoding='utf-8')
    print('Wrote',dest,len(companies),'companies',len(failed),'failures',flush=True)
if __name__=='__main__': main()
