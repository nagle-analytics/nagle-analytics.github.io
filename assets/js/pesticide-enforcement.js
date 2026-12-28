(() => {
"use strict";
const $=id=>document.getElementById(id),fmt=d3.format(","),p1=d3.format(".1%");
const labels={inspections:"Inspections",investigations:"Investigations",responses:"Enforcement responses",permits:"Restricted material permits / IDs",nois:"Notices of intent / pre-application inspections"};
let dataset,geo;const state={metric:"inspections",category:"all",year:2024,county:"all"};
const names=()=>dataset.counties,meta=()=>dataset.meta[state.metric],cats=()=>meta().categories;
const rows=()=>dataset.annual[state.metric],months=y=>meta().months[y]||0,period=(y,n=months(y))=>y+(n===12?"":n===6?" · Jan–Jun":n===9?" · Jan–Sep":" · "+n+" months");
const catCount=()=>state.category==="all"?cats().length:1;
function options(id,items,value){const el=$(id);el.replaceChildren(...items.map(([v,l])=>new Option(l,v)));el.value=String(value);el.disabled=false;}
function tally(rs){return {n:rs.length?d3.sum(rs,r=>r[3]):null,slots:d3.sum(rs,r=>r[4]),counties:new Set(rs.map(r=>r[1])).size};}
function get(y,c="all",k=state.category){return rows().filter(r=>(y===null||r[0]===y)&&(c==="all"||r[1]===+c)&&(k==="all"||r[2]===+k));}
const show=v=>v==null?"—":fmt(v),ratio=(v,n)=>n?v/n:null;
function read(label,id){$(id).textContent=label;}
function mark(sel,label,id,fn){sel.attr("tabindex","0").attr("aria-label",label).on("focus mouseenter",()=>read(label,id)).on("click",()=>{read(label,id);if(fn)fn();}).on("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();read(label,id);if(fn)fn();}});if(fn)sel.attr("role","button");sel.append("title").text(label);}
function selectCounty(i){state.county=state.county===String(i)?"all":String(i);render();}
function selectYear(y){state.year=y;render();}
function selectCat(i){state.category=state.category===String(i)?"all":String(i);render();}
function optionsAll(){options("metric",Object.entries(labels),state.metric);options("category",[["all","All categories"],...cats().map((c,i)=>[i,c.replace(" | "," — ")])],state.category);options("year",Object.keys(meta().months).sort((a,b)=>+b-+a).map(y=>[y,period(+y)]),state.year);options("county",[["all","All 58 counties"],...names().map((c,i)=>[i,c])],state.county);}
function render(){
 optionsAll();const rs=get(state.year,state.county),a=tally(rs),scope=state.county==="all"?58:1,possible=scope*months(state.year)*catCount(),who=state.county==="all"?"California":names()[+state.county];
 $("scope").textContent=labels[state.metric]+" · "+(state.category==="all"?"All categories":cats()[+state.category].replace(" | "," — "))+" · "+period(state.year)+" · "+who;
 $("countLabel").textContent=state.metric==="permits"?"Administrative count":state.metric==="nois"?"NOI / inspection count":"Reported count";
 $("count").textContent=show(a.n);
 $("countNote").textContent=state.metric==="nois"&&state.category==="all"?"Combined reported counts, not cases":state.metric==="permits"&&state.category==="all"?"Combined categories, not unique operators":"Sum of published count rows";
 $("coverage").textContent=a.counties+" / "+scope;
 $("coverageNote").textContent="At least one published category-month";
 $("slots").textContent=possible?p1(a.slots/possible):"—";
 $("slotNote").textContent=fmt(a.slots)+" / "+fmt(possible)+" possible groups";
 $("categoryDesc").textContent=state.category!=="all"?(meta().descriptions[cats()[+state.category]]||"Published administrative category; not a unique event or business denominator."):"Counts are totals of the published rows; missing category-months are not imputed.";
 renderMap();renderAnnual();renderCategories();renderNOI();table();
}
function renderMap(){
 const svg=d3.select("#map");svg.selectAll("*").remove();
 const projection=d3.geoConicConformal().parallels([34,40.5]).rotate([120,0]).center([0,37.25]).fitExtent([[17,12],[496,558]],geo);
 const stats=names().map((c,i)=>({i,c,...tally(get(state.year,i))}));
 const max=d3.max(stats,d=>d.n??0)||1,scale=d3.scaleSequentialSqrt(d3.interpolateRgb("#e5edf2","#435f75")).domain([0,max]);
 const legend=$("mapLegend");legend.replaceChildren();
 [0,.25,.5,.75,1].forEach(q=>{let sp=document.createElement("span"),i=document.createElement("i");i.style.background=scale(q*max);sp.append(i,document.createTextNode(fmt(Math.round(q*max))));legend.append(sp);});
 let sp=document.createElement("span"),i=document.createElement("i");i.style.background="#dedbd1";sp.append(i,document.createTextNode("No reported rows"));legend.append(sp);
 for(const f of geo.features){
  const item=stats.find(a=>a.c===f.properties.county);if(!item)continue;
  const path=svg.append("path").datum(f).attr("d",d3.geoPath(projection)).attr("fill",item.n==null?"#dedbd1":scale(item.n)).attr("stroke",state.county===String(item.i)?"#29485e":"#fff").attr("stroke-width",state.county===String(item.i)?2.5:.8).attr("opacity",state.county==="all"||state.county===String(item.i)?1:.65);
  const l=item.c+": "+(item.n==null?"no reported rows":fmt(item.n)+" reported count")+" · "+item.slots+" / "+(months(state.year)*catCount())+" category-months";mark(path,l,"mapRead",()=>selectCounty(item.i));
 }
 $("mapRead").textContent=state.county==="all"?"All counties; dark shades indicate higher reported counts, not a violation rate.":names()[+state.county]+": "+show(stats[+state.county].n)+" reported count; select again to clear.";
}
function renderAnnual(){
 const svg=d3.select("#annual"),W=620,H=350,m={l:66,r:20,t:35,b:48};svg.selectAll("*").remove();
 const data=Object.keys(meta().months).map(Number).map(y=>({y,...tally(get(y,state.county)),partial:months(y)<12}));
 const x=d3.scaleBand().domain(data.map(d=>d.y)).range([m.l,W-m.r]).padding(.24),y=d3.scaleLinear().domain([0,d3.max(data,d=>d.n??0)||1]).nice().range([H-m.b,m.t]);
 const pattern=svg.append("defs").append("pattern").attr("id","partial").attr("patternUnits","userSpaceOnUse").attr("width",7).attr("height",7).attr("patternTransform","rotate(45)");pattern.append("rect").attr("width",7).attr("height",7).attr("fill","#e3ebf0");pattern.append("line").attr("x2",0).attr("y2",7).attr("stroke","#435f75").attr("stroke-width",3);
 svg.append("g").attr("class","grid").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5).tickSize(-W+m.l+m.r).tickFormat(""));
 svg.append("g").attr("class","axis").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5).tickFormat(d3.format("~s")));
 svg.append("g").attr("class","axis").attr("transform","translate(0,"+(H-m.b)+")").call(d3.axisBottom(x).tickFormat(v=>v+(months(v)<12?"†":"")));
 for(const d of data){const px=x(d.y),py=d.n===null?H-m.b:y(d.n);if(d.y===state.year)svg.append("rect").attr("x",px-5).attr("y",m.t).attr("height",H-m.b-m.t).attr("width",x.bandwidth()+10).attr("fill","#e4ebef");if(d.n!==null)svg.append("rect").attr("x",px).attr("y",py).attr("width",x.bandwidth()).attr("height",Math.max(1,H-m.b-py)).attr("fill",d.partial?"url(#partial)":"#435f75");
 svg.append("text").attr("x",px+x.bandwidth()/2).attr("y",Math.max(18,py-5)).attr("text-anchor","middle").attr("font-size",11).text(d.n===null?"—":fmt(d.n));
 const t=svg.append("rect").attr("x",px).attr("y",m.t).attr("width",x.bandwidth()).attr("height",H-m.b-m.t).attr("fill","transparent");mark(t,period(d.y)+": "+show(d.n)+" counts; "+d.slots+" category-months","annualRead",()=>selectYear(d.y));}
 const a=data.find(d=>d.y===state.year);read(period(a.y)+": "+show(a.n)+" reported count · "+fmt(a.slots)+" groups present.","annualRead");
}
function renderCategories(){
 const svg=d3.select("#categories"),W=620,line=31,m={l:280,r:54,t:15,b:30};svg.selectAll("*").remove();
 const ds=cats().map((c,i)=>({c,i,...tally(get(state.year,state.county,i))})).sort((a,b)=>(b.n??-1)-(a.n??-1)),H=line*ds.length+m.t+m.b;svg.attr("viewBox","0 0 "+W+" "+H).style("min-width","510px");
 const x=d3.scaleLinear().domain([0,d3.max(ds,d=>d.n??0)||1]).range([m.l,W-m.r]);
 for(let j=0;j<ds.length;j++){const d=ds[j],py=m.t+j*line;const label=d.c.includes(" | ")?d.c.split(" | ").reverse().join(" · "):d.c;
 const display=label.length>43?label.slice(0,41)+"…":label;
 svg.append("text").attr("x",m.l-8).attr("y",py+13).attr("text-anchor","end").attr("font-size",11).text(display).append("title").text(label);
 const bar=svg.append("rect").attr("x",m.l).attr("y",py).attr("width",d.n==null?0:Math.max(1,x(d.n)-m.l)).attr("height",18).attr("rx",2).attr("fill",state.category===String(d.i)?"#29485e":"#435f75");
 svg.append("text").attr("x",d.n==null?m.l+5:x(d.n)+5).attr("y",py+13).attr("font-size",11).text(show(d.n));
 const target=svg.append("rect").attr("x",0).attr("y",py).attr("width",W).attr("height",line).attr("fill","transparent");mark(target,label+": "+show(d.n)+" reported count","catRead",()=>selectCat(d.i));
 }
 read(state.category==="all"?"Select a category to isolate it in the map and annual trend.":cats()[+state.category].replace(" | "," — "),"catRead");
}
function pair(y){const a=dataset.matchedNoi.filter(r=>r[0]===y&&(state.county==="all"||r[1]===+state.county));return {y,noi:a.length?d3.sum(a,r=>r[2]):null,pre:a.length?d3.sum(a,r=>r[3]):null,n:d3.sum(a,r=>r[4]),ratio:a.length&&d3.sum(a,r=>r[2])?100*d3.sum(a,r=>r[3])/d3.sum(a,r=>r[2]):null};}
function renderNOI(){
 const ds=Object.keys(dataset.meta.nois.months).map(Number).map(pair),a=pair(state.year);$("noiN").textContent=show(a.noi);$("preN").textContent=show(a.pre);$("noiRatio").textContent=a.ratio==null?"—":a.ratio.toFixed(1);$("noiCoverage").textContent=fmt(a.n)+" matched county-months · "+period(state.year,dataset.meta.nois.months[state.year]);
 const svg=d3.select("#noiTrend"),W=850,H=330,m={l:68,r:35,t:32,b:40};svg.selectAll("*").remove();const x=d3.scalePoint().domain(ds.map(d=>d.y)).range([m.l,W-m.r]).padding(.3),y=d3.scaleLinear().domain([0,d3.max(ds,d=>d.ratio??0)||1]).nice().range([H-m.b,m.t]);
 svg.append("g").attr("class","grid").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5).tickSize(-W+m.r+m.l).tickFormat(""));
 svg.append("g").attr("class","axis").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5));
 svg.append("g").attr("class","axis").attr("transform","translate(0,"+(H-m.b)+")").call(d3.axisBottom(x).tickFormat(v=>v+(dataset.meta.nois.months[v]<12?"†":"")));
 svg.append("path").datum(ds).attr("d",d3.line().defined(d=>d.ratio!==null).x(d=>x(d.y)).y(d=>y(d.ratio))).attr("fill","none").attr("stroke","#435f75").attr("stroke-width",2);
 for(const d of ds){if(d.ratio==null)continue;const s=svg.append("circle").attr("cx",x(d.y)).attr("cy",y(d.ratio)).attr("r",d.y===state.year?7:5).attr("stroke","#435f75").attr("stroke-width",2).attr("fill",d.y===2025?"white":d.y===state.year?"#29485e":"#435f75");const label=period(d.y,dataset.meta.nois.months[d.y])+": "+fmt(d.pre)+" inspections / "+fmt(d.noi)+" NOI counts; "+d.ratio.toFixed(1)+" per 100; "+d.n+" matched county-months";mark(s,label,"noiRead",()=>selectYear(d.y));}
 read(a.ratio==null?"No matched positive NOI denominator for this scope.":a.ratio.toFixed(1)+" pre-application inspections per 100 reported NOIs, "+fmt(a.n)+" matched county-months († partial 2025 through September).","noiRead");
}
function renderState(){
 $("oversightN").textContent=fmt(d3.sum(dataset.oversight,r=>r[1]));$("penaltyN").textContent=fmt(dataset.penalties.distinctCases);$("penaltyRows").textContent=fmt(dataset.penalties.rows)+" dated code-section rows across the source incident window.";
 const svg=d3.select("#oversightTrend"),W=500,H=235,m={l:48,r:20,t:25,b:38};const ds=dataset.oversight,x=d3.scaleBand().domain(ds.map(r=>r[0])).range([m.l,W-m.r]).padding(.25),y=d3.scaleLinear().domain([0,d3.max(ds,r=>r[1])]).nice().range([H-m.b,m.t]);
 svg.append("g").attr("class","grid").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(4).tickSize(-W+m.l+m.r).tickFormat(""));
 svg.append("g").attr("class","axis").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(4));
 svg.append("g").attr("class","axis").attr("transform","translate(0,"+(H-m.b)+")").call(d3.axisBottom(x).tickFormat(v=>v+(v===2025?"†":"")));
 for(const [yr,n] of ds){svg.append("rect").attr("x",x(yr)).attr("y",y(n)).attr("width",x.bandwidth()).attr("height",H-m.b-y(n)).attr("fill",yr===2025?"#b8cbd8":"#435f75").append("title").text(yr+": "+n);svg.append("text").attr("x",x(yr)+x.bandwidth()/2).attr("y",y(n)-4).attr("text-anchor","middle").attr("font-size",11).text(n);}
 const sources=$("sources");for(const [key,s] of Object.entries(dataset.sources)){const li=document.createElement("li"),a=document.createElement("a");NagleSecurity.setSourceLink(a,s.url);a.textContent=(labels[key]||({oversight:"DPR oversight",penalties:"County civil penalties"})[key])+" (XLSX) ↗";li.append(a,document.createTextNode(" · Sheet: "+s.sheet+" · "+(s.firstMonth||s.firstDate)+" to "+(s.lastMonth||s.lastDate)+" · "+fmt(s.inputRows)+" published input rows."));sources.append(li);}
}
let exportRows=[];
function table(){
 const scope=state.county==="all"?names().map((c,i)=>i):[+state.county];exportRows=scope.map(i=>{const a=tally(get(state.year,i));return {county:names()[i],activity:labels[state.metric],category:state.category==="all"?"All categories":cats()[+state.category],year:state.year,source_months:months(state.year),reported_count:a.n,category_months_present:a.slots,category_months_possible:months(state.year)*catCount()};});
 const body=$("countyTable");body.replaceChildren();for(const a of exportRows){const tr=document.createElement("tr");[a.county,show(a.reported_count),fmt(a.category_months_present),fmt(a.category_months_possible)].forEach(v=>{const td=document.createElement("td");td.textContent=v;tr.append(td);});body.append(tr);}
}
function download(){const blob=new Blob([NagleSecurity.csvFormat(exportRows)],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="dpr-"+state.metric+"-"+state.year+"-public-summary.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
Promise.all([d3.json("data/pesticide-enforcement/dashboard.json"),d3.json("data/pesticides/ca-counties-2024.geojson")]).then(([d,g])=>{dataset=d;geo=g;renderState();render();["reset","clearCounty","download"].forEach(id=>$(id).disabled=false);
 $("metric").onchange=e=>{state.metric=e.target.value;state.category="all";render();};$("category").onchange=e=>{state.category=e.target.value;render();};$("year").onchange=e=>{state.year=+e.target.value;render();};$("county").onchange=e=>{state.county=e.target.value;render();};$("clearCounty").onclick=()=>{state.county="all";render();};$("reset").onclick=()=>{Object.assign(state,{metric:"inspections",category:"all",year:2024,county:"all"});render();};$("download").onclick=download;
}).catch(e=>{console.error(e);$("error").hidden=false;$("scope").textContent="Data unavailable";});
})();
