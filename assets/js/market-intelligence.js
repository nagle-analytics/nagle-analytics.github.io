(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const palette = ["#087a70","#ac650d","#395fa8","#b44f78","#4a7c2b"];
  let data, companies = [], selected = [], primary = "AAPL", chartEnabled = false;
  const metricNames = {index:"Revenue index", revenue:"Revenue", netIncome:"Net income", eps:"Diluted EPS", operatingIncome:"Operating margin", grossProfit:"Gross margin"};
  const formatMoney = x => x == null ? "—" : (x < 0 ? "−" : "")+"$"+d3.format(".2~f")(Math.abs(x)/1e9)+"B";
  const formatMargin = x => x == null ? "—" : d3.format(".1%")(x);
  const get = t => companies.find(c => c.ticker === t);
  const val = (r,k) => r.metrics[k]?.value ?? null;
  const margin = (r,k) => val(r,k) == null || !val(r,"revenue") ? null : val(r,k)/val(r,"revenue");
  const latest = c => c.annual[c.annual.length-1];
  function el(tag, text, klass) { const x = document.createElement(tag); if (text != null) x.textContent = text; if(klass) x.className=klass; return x; }
  function tickerColor(t) {return palette[selected.indexOf(t)%palette.length] || palette[0];}
  function setStatus(text) {$("market-status").textContent=text;}
  function updatePrimary(t) {
    if (!selected.includes(t)) { if(selected.length===5) selected[selected.length-1]=t; else selected.push(t); }
    primary=t; render();
  }
  function addCompany() {
    const raw=$("market-ticker").value.trim().toUpperCase();
    const c=companies.find(c=>c.ticker===raw||raw.startsWith(c.ticker+" — ")||c.name.toUpperCase()===raw)||
      companies.find(c=>raw && c.name.toUpperCase().includes(raw));
    if(!c) {setStatus("No match in this curated SEC watchlist. Search by a supported ticker or open TradingView for broader coverage.");return;}
    if(selected.length>=5&&!selected.includes(c.ticker)){setStatus("Choose up to five companies. Remove one first.");return;}
    updatePrimary(c.ticker);$("market-ticker").value="";
  }
  function renderSelection() {
    const chips=$("market-chips");chips.replaceChildren();
    selected.forEach(t=>{
      const chip=el("div",null,"market-chip"),dot=el("i"),b=el("b",t),button=el("button","×");
      dot.style.backgroundColor=tickerColor(t);button.type="button";button.setAttribute("aria-label","Remove "+t);
      button.addEventListener("click",()=>{if(selected.length===1){setStatus("Keep at least one company selected.");return;}selected=selected.filter(x=>x!==t);if(primary===t)primary=selected[0];render();});
      chip.append(dot,b,button);chips.append(chip);
    });
    const options=$("market-primary");options.replaceChildren();
    selected.forEach(t=>{const op=el("option",t+" · "+get(t).name);op.value=t;options.append(op);});options.value=primary;
    setStatus(selected.length+" of 5 comparison slots · "+companies.length+" companies available");
  }
  function renderKpis() {
    const c=get(primary),r=latest(c), prev=c.annual[c.annual.length-2];
    const yoy=prev&&r.year-prev.year===1 ? val(r,"revenue")/val(prev,"revenue")-1:null;
    const cards=[
      [c.ticker+" · "+c.name,formatMoney(val(r,"revenue")),"Annual revenue · "+r.end],
      ["Annual earnings",formatMoney(val(r,"netIncome")),"Net income · "+r.end],
      ["Profitability",formatMargin(margin(r,"netIncome")),"Net margin · "+r.end],
      ["Revenue growth",yoy==null?"—":d3.format("+.1%")(yoy),"Versus prior annual period"]
    ];
    $("market-kpis").replaceChildren(...cards.map(([label,value,detail])=>{const box=el("article",null,"kpi");box.append(el("span",label),el("strong",value),el("small",detail));return box;}));
  }
  function drawLines(id, key, type) {
    const node=$(id);node.replaceChildren();
    const width=Math.max(300,Math.floor(node.clientWidth)||500), height=300, m={top:42,right:12,bottom:45,left:65};
    const set=selected.map(get), years=d3.range(2015,d3.max(set,c=>latest(c).year)+1);
    const commonYear=years.find(y=>set.every(c=>c.annual.some(a=>a.year===y&&val(a,"revenue")>0)));
    const series=set.map(c=>{
      const baseline=c.annual.find(a=>a.year===commonYear);
      return {ticker:c.ticker,values:years.map(year=>{
        const r=c.annual.find(a=>a.year===year);let v=null;
        if(r) {
          if(type==="margin")v=margin(r,key);
          else if(key==="index")v=baseline&&year>=commonYear?100*val(r,"revenue")/val(baseline,"revenue"):null;
          else if(key==="eps")v=val(r,key);
          else v=val(r,key)==null?null:val(r,key)/1e9;
        }
        return {year,value:v};
      })};
    });
    const values=series.flatMap(s=>s.values).filter(p=>p.value!=null&&Number.isFinite(p.value));
    if(!values.length){node.append(el("p","No comparable annual facts for this selection."));return;}
    const x=d3.scaleLinear().domain(d3.extent(years)).range([m.left,width-m.right]);
    let extent=d3.extent(values,p=>p.value);if(key!=="index"){extent=[Math.min(0,extent[0]),Math.max(0,extent[1])];}
    if(extent[0]===extent[1])extent=[extent[0]-1,extent[1]+1];
    const y=d3.scaleLinear().domain(extent).nice().range([height-m.bottom,m.top]);
    const svg=d3.select(node).append("svg").attr("viewBox",[0,0,width,height]).attr("role","img").attr("aria-label",type==="margin"?"Annual profitability comparison":metricNames[key]+" annual comparison");
    svg.append("g").attr("class","grid").attr("transform","translate("+m.left+",0)").call(d3.axisLeft(y).ticks(5).tickSize(-(width-m.left-m.right)).tickFormat(""));
    svg.append("g").attr("transform","translate("+m.left+",0)").call(d3.axisLeft(y).ticks(5).tickFormat(type==="margin"?d3.format(".0%"):key==="eps"?d3.format("$.1f"):d3.format(".0f")));
    svg.append("g").attr("transform","translate(0,"+(height-m.bottom)+")").call(d3.axisBottom(x).ticks(width<420?4:6).tickFormat(d3.format("d")));
    const line=d3.line().defined(p=>p.value!=null&&Number.isFinite(p.value)).x(p=>x(p.year)).y(p=>y(p.value));
    const fmt=type==="margin"?d3.format(".1%"):key==="index"?d3.format(".1f"):key==="eps"?d3.format("$,.2f"):n=>"$"+d3.format(",.1f")(n)+"B";
    series.forEach((s,i)=>{
      const color=tickerColor(s.ticker);
      svg.append("path").datum(s.values).attr("d",line).attr("fill","none").attr("stroke",color).attr("stroke-width",2.3).attr("stroke-linejoin","round");
      svg.append("g").selectAll("circle").data(s.values.filter(p=>p.value!=null&&Number.isFinite(p.value))).join("circle").attr("cx",p=>x(p.year)).attr("cy",p=>y(p.value)).attr("r",3.5).attr("fill",color).append("title").text(p=>s.ticker+" · "+p.year+" · "+fmt(p.value));
      const label=svg.append("g").attr("transform","translate("+(m.left+(i%3)*Math.min(88,(width-m.left)/3))+","+(10+Math.floor(i/3)*14)+")");
      label.append("circle").attr("r",4).attr("fill",color);label.append("text").attr("x",8).attr("y",4).attr("class","legend-label").text(s.ticker);
    });
    if(id==="market-growth") $("market-growth-note").textContent=key==="index"?"Common baseline: "+commonYear+" = 100. Revenue growth, not share-price return.":"Reported fiscal years grouped by period-end calendar year.";
  }
  function drawHeatmap() {
    const node=$("market-heatmap");node.replaceChildren();
    const width=Math.max(300,node.clientWidth||950),height=width<500?570:400;
    const groups=Array.from(d3.group(companies,c=>c.sector),([name,children])=>({name,children:children.map(c=>({name:c.ticker,company:c,value:val(latest(c),"revenue")}))}));
    const root=d3.hierarchy({children:groups}).sum(d=>d.value||0).sort((a,b)=>b.value-a.value);
    d3.treemap().size([width,height]).paddingInner(3).paddingOuter(1).paddingTop(d=>d.depth===1?22:0).round(true)(root);
    const colors=d3.scaleLinear().domain([-.2,0,.4]).range(["#9e3858","#33465a","#0e857b"]).clamp(true);
    const svg=d3.select(node).append("svg").attr("viewBox",[0,0,width,height]).attr("role","group").attr("aria-label","Company revenue sized treemap grouped by sector and colored by net margin; select a company to focus it");
    root.children.forEach(g=>{
      svg.append("rect").attr("x",g.x0).attr("y",g.y0).attr("width",g.x1-g.x0).attr("height",g.y1-g.y0).attr("fill","none").attr("stroke","#78939d55").attr("rx",5);
      svg.append("text").attr("x",g.x0+5).attr("y",g.y0+15).attr("fill","currentColor").attr("font-size",Math.min(13,Math.max(7,(g.x1-g.x0-10)/g.data.name.length*1.5))).text(g.data.name);
    });
    root.leaves().forEach(n=>{
      const c=n.data.company,r=latest(c),net=margin(r,"netIncome"), w=n.x1-n.x0,h=n.y1-n.y0;
      const g=svg.append("g").attr("transform","translate("+n.x0+","+n.y0+")");
      const rect=g.append("rect").attr("width",Math.max(0,w)).attr("height",Math.max(0,h)).attr("fill",net==null?"#515b69":colors(net)).attr("rx",3).attr("tabindex",0).attr("role","button").attr("aria-label",c.ticker+" "+formatMoney(val(r,"revenue"))+" revenue, net margin "+formatMargin(net)).on("click",()=>updatePrimary(c.ticker)).on("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();updatePrimary(c.ticker);}});
      rect.append("title").text(c.name+" · "+r.end+"\nRevenue "+formatMoney(val(r,"revenue"))+" · Net margin "+formatMargin(net));
      if(w>30&&h>20){g.append("text").attr("x",w/2).attr("y",h/2-(h>45?2:-4)).attr("fill","#fff").attr("text-anchor","middle").attr("font-size",w>90?15:11).attr("font-weight",700).text(c.ticker);}
      if(w>65&&h>45){g.append("text").attr("x",w/2).attr("y",h/2+15).attr("fill","#fff").attr("text-anchor","middle").attr("font-size",11).text(formatMargin(net));}
    });
  }
  function renderTable(){
    const tbody=$("market-table");tbody.replaceChildren();
    selected.map(get).forEach(c=>{
      const r=latest(c),tr=el("tr"), first=el("td"),b=el("button",c.ticker);
      b.type="button";b.append(el("small",c.name));b.addEventListener("click",()=>updatePrimary(c.ticker));first.append(b);tr.append(first);
      [r.end,formatMoney(val(r,"revenue")),formatMoney(val(r,"netIncome")),formatMargin(margin(r,"netIncome"))].forEach(s=>tr.append(el("td",s)));
      const spark=el("td");tr.append(spark);
      const series=c.annual.map(r=>({y:r.year,v:val(r,"revenue")}));
      const x=d3.scaleLinear().domain(d3.extent(series,v=>v.y)).range([3,94]),y=d3.scaleLinear().domain(d3.extent(series,v=>v.v)).range([23,3]);
      d3.select(spark).append("svg").attr("viewBox","0 0 98 26").attr("width",98).attr("height",26).attr("role","img").attr("aria-label",c.ticker+" historical annual revenue sparkline").append("path").datum(series).attr("d",d3.line().x(v=>x(v.y)).y(v=>y(v.v))).attr("stroke",tickerColor(c.ticker)).attr("stroke-width",2).attr("fill","none");
      const td=el("td"), a=el("a","SEC ↗");a.target="_blank";a.rel="noopener noreferrer";const accession=r.metrics.revenue.accession;
      a.href="https://www.sec.gov/Archives/edgar/data/"+c.cik+"/"+accession.replaceAll("-","")+"/"+accession+"-index.htm";
      td.append(a);tr.append(td);tbody.append(tr);
    });
  }
  // Mount the official, opt-in TradingView embed directly in its documented container.
  // An about:srcdoc sandbox caused an opaque page origin and inherited sandbox restrictions.
  // The provider creates its own cross-origin iframe; never treat iframe load as proof prices appeared.
  const widgetRuns = new Map();
  function mountWidget(id,type) {
    const container=$(id), company=get(primary);
    if(!company)return;
    const previous=widgetRuns.get(id);
    if(previous){clearTimeout(previous.timer);previous.observer?.disconnect();}
    const run={};widgetRuns.set(id,run);
    const symbol=company.exchange+":"+company.ticker;
    const chart=type==="chart";
    const config=chart?{autosize:true,symbol,interval:"D",timezone:"Etc/UTC",theme:"light",style:"1",locale:"en",allow_symbol_change:true,withdateranges:true,hide_side_toolbar:false,hide_top_toolbar:false,support_host:"https://www.tradingview.com"}:{dataSource:"SPX500",blockSize:"market_cap_basic",blockColor:"change",grouping:"sector",locale:"en",colorTheme:"light",hasTopBar:true,isDataSetEnabled:true,isZoomEnabled:true,hasSymbolTooltip:true,width:"100%",height:"100%"};
    const path=chart?"embed-widget-advanced-chart.js":"embed-widget-stock-heatmap.js";
    const providerUrl=chart?"https://www.tradingview.com/symbols/"+company.exchange+"-"+company.ticker+"/":"https://www.tradingview.com/heatmap/stock/";
    const label=chart?company.ticker+" stock chart":"Stock heatmap";
    const status=el("div",null,"market-widget-status"), message=el("span","Connecting to TradingView…");
    const direct=el("a","Open "+(chart?company.ticker+" chart":"stock heatmap")+" directly ↗");
    direct.href=providerUrl;direct.target="_blank";direct.rel="noopener noreferrer";
    status.setAttribute("role","status");status.setAttribute("aria-live","polite");status.append(message,direct);
    const wrapper=el("div",null,"tradingview-widget-container");
    const slot=el("div",null,"tradingview-widget-container__widget");
    const copyright=el("div",null,"tradingview-widget-copyright"), credit=el("a",label+" by TradingView");
    credit.href=providerUrl;credit.rel="noopener nofollow noreferrer";credit.target="_blank";copyright.append(credit);
    wrapper.append(slot,copyright);container.replaceChildren(status,wrapper);
    const script=el("script");script.type="text/javascript";script.src="https://s3.tradingview.com/external-embedding/"+path;script.async=true;
    script.textContent=JSON.stringify(config);
    function current(){return widgetRuns.get(id)===run;}
    function fail(){
      if(!current())return;clearTimeout(run.timer);run.observer?.disconnect();
      wrapper.remove();message.textContent="TradingView could not initialize here. Use the direct link or retry.";
    }
    run.observer=new MutationObserver(()=>{
      if(!current())return;
      const frame=wrapper.querySelector("iframe");
      if(!frame)return;
      clearTimeout(run.timer);run.observer.disconnect();
      message.textContent="Hosted by TradingView. If the embedded view is blocked, use the direct link.";
    });
    run.observer.observe(wrapper,{childList:true,subtree:true});
    run.timer=setTimeout(fail,18000);
    script.addEventListener("error",fail,{once:true});
    wrapper.append(script);
  }
  function renderCharts(){drawLines("market-growth",$("market-metric").value,"growth");drawLines("market-margins",$("market-margin").value,"margin");drawHeatmap();}
  let mountedTicker=null;
  function render(){
    renderSelection();renderKpis();renderCharts();renderTable();
    const c=get(primary);
    $("market-tv-link").href="https://www.tradingview.com/symbols/"+c.exchange+"-"+c.ticker+"/";
    if(chartEnabled&&mountedTicker!==primary){mountWidget("market-price-widget","chart");mountedTicker=primary;}
  }
  async function init(){
    try{
      const resp=await fetch("data/markets/company-facts.json");if(!resp.ok)throw new Error("Snapshot not available");
      data=await resp.json(); companies=data.companies.filter(c=>/^[A-Z0-9.]+$/.test(c.ticker)&&/^[A-Z]+$/.test(c.exchange)&&c.annual?.length);
      selected=["AAPL","MSFT","NVDA"].filter(t=>get(t));if(!selected.length)selected=[companies[0].ticker];primary=selected[0];
      companies.forEach(c=>{const opt=el("option");opt.value=c.ticker;opt.label=c.name;$("market-tickers").append(opt);});
      $("market-vintage").textContent="SEC Company Facts snapshot retrieved "+data.retrieved+" · "+companies.length+" companies · observed fiscal period ends from 2015."+(data.failed?.length?" Unavailable tickers excluded: "+data.failed.map(f=>f.ticker).join(", ")+".":"");
      $("market-add").addEventListener("click",addCompany);$("market-ticker").addEventListener("keydown",e=>{if(e.key==="Enter")addCompany();});
      $("market-primary").addEventListener("change",e=>updatePrimary(e.target.value));
      $("market-metric").addEventListener("change",renderCharts);$("market-margin").addEventListener("change",renderCharts);
      $("market-load-chart").addEventListener("click",()=>{chartEnabled=true;mountWidget("market-price-widget","chart");mountedTicker=primary;$("market-load-chart").textContent="Reload price chart";});
      $("market-load-heatmap").addEventListener("click",()=>{mountWidget("market-price-heatmap","heatmap");$("market-load-heatmap").textContent="Reload stock heatmap";});
      let resizeTimer;window.addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(renderCharts,180);});
      render();
    }catch(err){setStatus("Financial data could not be loaded. Please try again later.");console.error("Market dashboard",err);}
  }
  init();
})();
