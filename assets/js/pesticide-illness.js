(() => {
"use strict";
const $ = id => document.getElementById(id);
const fmt = d3.format(","), pct = d3.format(".1%"), signed = d3.format("+.1%");
const metricLabels = {cases:"Associated cases",episodes:"Associated incidents",disabilityCases:"Cases with disability",hospitalCases:"Cases hospitalized",disabilityDays:"Reported disability days",hospitalDays:"Reported hospitalization days"};
const colors = {teal:"#71528e",gold:"#4d3269",muted:"#cbb9df",ink:"#243137"};
let data, records, year = 2024;
// Choose the higher-contrast label color for each lilac heatmap cell.
function heatText(fill) {
  const c=d3.rgb(fill),linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
  const l=.2126*linear(c.r)+.7152*linear(c.g)+.0722*linear(c.b);
  return (1.05/(l+.05))>=4.5?"#fff":"#17101e";
}
function svg(id) { const s=d3.select("#"+id);s.selectAll("*").remove();return s; }
function mark(sel,label,readId,fn) {
  sel.attr("tabindex",0).attr("class","mark").attr("aria-label",label).attr("role",fn?"button":"img")
    .on("mouseenter focus",()=>$(readId).textContent=label)
    .on("click",()=>{$(readId).textContent=label;if(fn)fn();})
    .on("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$(readId).textContent=label;if(fn)fn();}});
  sel.append("title").text(label);
}
function axes(s,x,y,left,top,w,h,xAxis) {
  s.append("g").attr("class","grid").attr("transform","translate("+left+",0)").call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(""));
  s.append("g").attr("class","axis").attr("transform","translate("+left+",0)").call(d3.axisLeft(y).ticks(5).tickFormat(y.domain()[1]===1?d3.format(".0%"):d3.format("~s")));
  s.append("g").attr("class","axis").attr("transform","translate(0,"+(top+h)+")").call(xAxis || d3.axisBottom(x).tickFormat(d3.format("d")));
}
function current() { return records.find(r=>r.year===year); }
function choose(y) { year=y;$("yearSelect").value=String(y);render(); }
function renderMetrics() {
  const r=current(), p=records.find(x=>x.year===year-1);
  $("scope").textContent=year+" • Statewide CalPIQ associated pesticide illness / injury reports";
  $("cases").textContent=fmt(r.cases);$("episodes").textContent=fmt(r.episodes);
  $("disability").textContent=fmt(r.disabilityCases);$("hospital").textContent=fmt(r.hospitalCases);
  $("change").textContent=p?signed((r.cases-p.cases)/p.cases)+" compared with "+p.year:"Prior year outside displayed series";
  $("disabilityPct").textContent=pct(r.disabilityCases/r.cases)+" of associated cases";
  $("hospitalPct").textContent=pct(r.hospitalCases/r.cases)+" of associated cases";
}
function renderTrend() {
  const s=svg("trend"),m=$("trendMetric").value, label=metricLabels[m],W=970,H=340,L=61,R=30,T=24,B=42,w=W-L-R,h=H-T-B;
  const x=d3.scalePoint().domain(records.map(r=>r.year)).range([L+10,W-R-10]);
  const y=d3.scaleLinear().domain([0,d3.max(records,r=>r[m])*1.12]).nice().range([H-B,T]);
  axes(s,x,y,L,T,w,h,d3.axisBottom(x).tickFormat(String));
  s.append("path").datum(records).attr("fill","#ddcdea").attr("fill-opacity",.55).attr("d",d3.area().x(r=>x(r.year)).y0(y(0)).y1(r=>y(r[m])));
  s.append("path").datum(records).attr("fill","none").attr("stroke",colors.teal).attr("stroke-width",3).attr("d",d3.line().x(r=>x(r.year)).y(r=>y(r[m])));
  s.append("line").attr("x1",x(year)).attr("x2",x(year)).attr("y1",T).attr("y2",H-B).attr("stroke",colors.gold).attr("stroke-width",1.4).attr("stroke-dasharray","4,4");
  const dots=s.selectAll(".point").data(records).join("circle").attr("class","point").attr("cx",r=>x(r.year)).attr("cy",r=>y(r[m])).attr("r",r=>r.year===year?7:5).attr("fill",r=>r.year===year?colors.gold:colors.teal).attr("stroke","#fbfaf5").attr("stroke-width",2);
  dots.each(function(r){mark(d3.select(this),r.year+": "+fmt(r[m])+" "+label.toLowerCase(),"trendRead",()=>choose(r.year));});
  s.selectAll(".pointLabel").data(records).join("text").attr("class","chart-text").attr("x",r=>x(r.year)).attr("y",r=>y(r[m])-12).attr("text-anchor","middle").attr("font-weight",r=>r.year===year?700:400).text(r=>fmt(r[m]));
  $("trendRead").textContent=year+": "+fmt(current()[m])+" "+label.toLowerCase()+".";
}
function renderAg() {
  const s=svg("agChart"),share=$("agMetric").value==="share", W=970,H=350,L=61,R=30,T=22,B=42,w=W-L-R,h=H-T-B;
  const x=d3.scaleBand().domain(records.map(r=>r.year)).range([L,W-R]).padding(.25);
  const y=d3.scaleLinear().domain([0,share?1:d3.max(records,r=>r.cases)*1.07]).nice().range([H-B,T]);
  axes(s,x,y,L,T,w,h,d3.axisBottom(x).tickFormat(String));
  const items=records.flatMap(r=>[{r,key:"agriculture",label:"Agricultural use",base:0,count:r.agriculture,color:colors.teal},{r,key:"otherUse",label:"Non-agricultural or unspecified",base:r.agriculture,count:r.otherUse,color:colors.muted}]);
  const rects=s.selectAll(".agbar").data(items).join("rect").attr("x",d=>x(d.r.year)).attr("width",x.bandwidth()).attr("y",d=>y((d.base+d.count)/(share?d.r.cases:1))).attr("height",d=>Math.max(0,y(d.base/(share?d.r.cases:1))-y((d.base+d.count)/(share?d.r.cases:1)))).attr("fill",d=>d.color).attr("stroke",d=>d.r.year===year?colors.gold:"#fbfaf5").attr("stroke-width",d=>d.r.year===year?2:1);
  rects.each(function(d){mark(d3.select(this),d.r.year+" • "+d.label+": "+fmt(d.count)+" cases ("+pct(d.count/d.r.cases)+")","agRead",()=>choose(d.r.year));});
  if(!share)s.selectAll(".sum").data(records).join("text").attr("class","chart-text").attr("x",r=>x(r.year)+x.bandwidth()/2).attr("y",r=>y(r.cases)-5).attr("text-anchor","middle").text(r=>fmt(r.cases));
  const r=current();$("agRead").textContent=year+": "+fmt(r.agriculture)+" agricultural-use cases ("+pct(r.agriculture/r.cases)+"); "+fmt(r.otherUse)+" non-agricultural or unspecified.";
}
function renderProfile() {
  const s=svg("profile"), type=$("profileType").value,r=current(),items=Object.entries(r[type]).map(([label,n])=>({label,n})).sort((a,b)=>b.n-a.n);
  $("profileYear").textContent=year;
  const W=560,H=340,L=176,R=60,T=35,B=31;
  const x=d3.scaleLinear().domain([0,d3.max(items,d=>d.n)*1.05]).nice().range([L,W-R]), y=d3.scaleBand().domain(items.map(d=>d.label)).range([T,H-B]).padding(.22);
  s.append("g").attr("class","axis").attr("transform","translate(0,"+(H-B)+")").call(d3.axisBottom(x).ticks(4).tickFormat(d3.format("~s")));
  s.append("g").attr("class","axis").attr("transform","translate("+L+",0)").call(d3.axisLeft(y).tickSize(0)).selectAll("text").attr("dx","-6");
  const bars=s.selectAll(".bar").data(items).join("rect").attr("x",x(0)).attr("y",d=>y(d.label)).attr("width",d=>x(d.n)-x(0)).attr("height",y.bandwidth()).attr("rx",2).attr("fill",colors.teal);
  bars.each(function(d){mark(d3.select(this),year+" • "+d.label+": "+fmt(d.n)+" cases ("+pct(d.n/r.cases)+")","profileRead");});
  s.selectAll(".barText").data(items).join("text").attr("class","chart-label").attr("x",d=>x(d.n)+6).attr("y",d=>y(d.label)+y.bandwidth()/2+5).text(d=>fmt(d.n));
  $("profileRead").textContent=year+": "+items[0].label+" was the largest displayed group ("+fmt(items[0].n)+" cases; "+pct(items[0].n/r.cases)+").";
  renderHeat(type);
}
function renderHeat(type) {
  const s=svg("heatmap"), labels=Object.keys(records[0][type]), W=670,H=340,L=158,R=14,T=26,B=56;
  const x=d3.scaleBand().domain(records.map(r=>r.year)).range([L,W-R]).padding(.045), y=d3.scaleBand().domain(labels).range([T,H-B]).padding(.075);
  const cells=records.flatMap(r=>labels.map(label=>({r,label,n:r[type][label],share:r[type][label]/r.cases})));
  const maxShare=d3.max(cells,d=>d.share),col=d3.scaleSequential(d3.interpolateRgb("#f0e9f5","#71528e")).domain([0,maxShare]);
  const rects=s.selectAll(".cell").data(cells).join("rect").attr("x",d=>x(d.r.year)).attr("y",d=>y(d.label)).attr("width",x.bandwidth()).attr("height",y.bandwidth()).attr("rx",2).attr("fill",d=>col(d.share)).attr("stroke",d=>d.r.year===year?colors.gold:"none").attr("stroke-width",2);
  rects.each(function(d){mark(d3.select(this),d.r.year+" • "+d.label+": "+fmt(d.n)+" of "+fmt(d.r.cases)+" cases ("+pct(d.share)+")","heatRead",()=>choose(d.r.year));});
  s.selectAll(".numbers").data(cells).join("text").attr("x",d=>x(d.r.year)+x.bandwidth()/2).attr("y",d=>y(d.label)+y.bandwidth()/2+4).attr("text-anchor","middle").attr("fill",d=>heatText(col(d.share))).attr("font-size",10).attr("pointer-events","none").text(d=>d3.format(".0%")(d.share));
  s.append("g").attr("class","axis").attr("transform","translate("+L+",0)").call(d3.axisLeft(y).tickSize(0)).selectAll("text").attr("dx","-4").attr("font-size",10);
  s.append("g").attr("class","axis").attr("transform","translate(0,"+(H-B)+")").call(d3.axisBottom(x).tickFormat(String).tickSize(0)).selectAll("text").attr("font-weight",d=>d===year?700:400);
  const g=s.append("g").attr("transform","translate("+L+","+(H-13)+")");
  g.append("text").attr("class","chart-text").attr("y",0).text("0%");
  d3.range(24).forEach(i=>g.append("rect").attr("x",30+i*6).attr("y",-9).attr("width",7).attr("height",10).attr("fill",col(i/23*maxShare)));
  g.append("text").attr("class","chart-text").attr("x",181).text(pct(maxShare)+" of cases");
  $("heatRead").textContent="Each cell shows a category's share of associated cases in that year.";
}
function render() { renderMetrics();renderTrend();renderAg();renderProfile(); }
function table() {
  const keys=["year","cases","episodes","disabilityCases","disabilityDays","hospitalCases","hospitalDays","agriculture","otherUse"];
  const tbody=$("annualTable");
  tbody.replaceChildren(...records.slice().reverse().map(r=>{let tr=document.createElement("tr");keys.forEach(k=>{let td=document.createElement("td");td.textContent=k==="year"?r[k]:fmt(r[k]);tr.append(td);});return tr;}));
}
function download() {
  const rows=records.map(r=>({...Object.fromEntries(["year","cases","episodes","disabilityCases","disabilityDays","hospitalCases","hospitalDays","agriculture","otherUse"].map(k=>[k,r[k]])),
    ...Object.fromEntries(Object.entries(r.exposure).map(([k,v])=>["Exposure: "+k,v])),
    ...Object.fromEntries(Object.entries(r.activity).map(([k,v])=>["Activity: "+k,v]))}));
  const url=URL.createObjectURL(new Blob([NagleSecurity.csvFormat(rows)],{type:"text/csv;charset=utf-8;"}));
  const a=document.createElement("a");a.href=url;a.download="calpiq-statewide-2015-2024.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function init() {
  try {
    data=await d3.json("data/pesticide-illness/annual-summary.json");
    records=data.records;
    if(!records.length)throw new Error("Empty public summary");
    year=records.at(-1).year;
    $("yearSelect").replaceChildren(...records.slice().reverse().map(r=>new Option(String(r.year),r.year)));$("yearSelect").value=String(year);
    $("yearSelect").disabled=false;$("download").disabled=false;
    $("yearSelect").addEventListener("change",e=>choose(Number(e.target.value)));
    $("trendMetric").addEventListener("change",renderTrend);
    $("agMetric").addEventListener("change",renderAg);
    $("profileType").addEventListener("change",renderProfile);
    $("download").addEventListener("click",download);
    table();render();
  } catch(e) { $("error").hidden=false;$("scope").textContent="Public data unavailable.";console.error(e); }
}
init();
})();

