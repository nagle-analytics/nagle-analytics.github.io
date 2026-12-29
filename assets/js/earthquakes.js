(() => {
"use strict";
const $=id=>document.getElementById(id), URL="https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson", DAY=86400000;
const date=t=>new Date(t).toISOString().slice(0,16).replace("T"," ")+" UTC";
const fmt=n=>Number.isFinite(n)?n.toFixed(1):"—", valid=n=>typeof n==="number"&&Number.isFinite(n);
const depthColor=d=>d<70?"#ed9153":d<300?"#9d83cc":"#3f709f";
let state=null, land=null, timer=null, showSource="Local snapshot", selectedId=null;
const normalize=f=>{
  const g=f.geometry;
  if(g.type==="Polygon"&&d3.geoArea(g)>2*Math.PI)g.coordinates.forEach(r=>r.reverse());
  if(g.type==="MultiPolygon")g.coordinates.forEach(p=>{if(d3.geoArea({type:"Polygon",coordinates:p})>2*Math.PI)p.forEach(r=>r.reverse());});
  return f;
};
function parse(raw){
 if(!Number.isFinite(raw?.metadata?.generated)||!Array.isArray(raw.features))throw Error("Invalid USGS feed");
 const events=raw.features.filter(f=>f?.properties?.type==="earthquake"&&f.geometry?.coordinates?.length>=3).map(f=>{const p=f.properties,c=f.geometry.coordinates;return [String(f.id),p.mag,p.place,p.time,...c.slice(0,3),p.magType,p.status];});
 if(!events.length)throw Error("Empty earthquake feed");
 return {generated:raw.metadata.generated,events};
}
function validate(data){
 if(!valid(data?.generated)||!Array.isArray(data?.events))throw Error("Invalid earthquake snapshot");
 const events=data.events.filter(e=>Array.isArray(e)&&typeof e[0]==="string"&&valid(e[3])&&valid(e[4])&&valid(e[5])&&valid(e[6])&&Math.abs(e[4])<=180&&Math.abs(e[5])<=90);
 if(!events.length)throw Error("No valid records");
 return {...data,events};
}
function setData(data,source){state=validate(data);showSource=source;$("eq-source").textContent=source+" · USGS feed generated "+date(state.generated)+". All times are UTC."; selectedId=null;render();}
function inspect(e){if(!e)return;selectedId=e[0];$("eq-inspect").textContent=(e[2]||"Location not reported")+" · M "+fmt(e[1])+(e[7]?" ("+e[7]+")":"")+" · depth "+fmt(e[6])+" km · "+date(e[3])+" · "+(e[8]||"status not reported");}
function render(){
 if(!state||!land)return;
 const days=+$("eq-period").value, start=state.generated-days*DAY, t=start+(state.generated-start)*(+$("eq-cutoff").value/100), min=+$("eq-mag").value, dep=$("eq-depth-filter").value;
 const ev=state.events.filter(e=>e[3]>=start&&e[3]<=t&&(min===-10||valid(e[1])&&e[1]>=min)&&(dep==="all"||dep==="shallow"&&e[6]<70||dep==="intermediate"&&e[6]>=70&&e[6]<300||dep==="deep"&&e[6]>=300)).sort((a,b)=>b[3]-a[3]);
 const largest=d3.greatest(ev.filter(e=>valid(e[1])),e=>e[1]);
 $("eq-count").textContent=d3.format(",")(ev.length);$("eq-largest").textContent=largest?"M "+fmt(largest[1]):"—";$("eq-largest-place").textContent=largest?.[2]||"No matching event";$("eq-depth").textContent=ev.length?fmt(d3.median(ev,e=>e[6]))+" km":"—";$("eq-major").textContent=d3.format(",")(ev.filter(e=>valid(e[1])&&e[1]>=5).length);
 $("eq-time-label").textContent=date(t);$("eq-filter-status").textContent=ev.length?ev.length.toLocaleString()+" matching events · "+date(start)+" to "+date(t):"No events match these filters.";
 map(ev);timeline(ev,start,state.generated,days);scatter(ev);table(ev);
}
function map(events){
 const W=960,H=475, globe=$("eq-projection").value==="globe",rot=+$("eq-rotation").value;
 $("eq-rotation-label").hidden=!globe;
 const p=globe?d3.geoOrthographic().rotate([rot,-12]).translate([W/2,H/2]).scale(225).clipAngle(90):d3.geoNaturalEarth1().fitExtent([[12,12],[W-12,H-12]],{type:"Sphere"});
 const path=d3.geoPath(p),svg=d3.select("#eq-map");svg.selectAll("*").remove();
 svg.append("path").datum({type:"Sphere"}).attr("d",path).attr("fill","#d3e7e6").attr("stroke","#7aaba7");
 svg.append("path").datum(d3.geoGraticule10()).attr("d",path).attr("fill","none").attr("stroke","#b4cdca").attr("stroke-width",.45);
 svg.selectAll("path.land").data(land.features).join("path").attr("class","land").attr("d",path).attr("fill","#eef1df").attr("stroke","#8aa399").attr("stroke-width",.5);
 const visible=events.filter(e=>!globe||d3.geoDistance([-rot,12],[e[4],e[5]])<=Math.PI/2).sort((a,b)=>(b[1]??0)-(a[1]??0));
 const radius=d3.scaleSqrt().domain([0,8]).range([1.7,13]).clamp(true);
 const pts=svg.append("g").selectAll("circle").data(visible).join("circle").attr("cx",e=>p([e[4],e[5]])[0]).attr("cy",e=>p([e[4],e[5]])[1]).attr("r",e=>radius(Math.max(0,e[1]??0))).attr("fill",e=>depthColor(e[6])).attr("fill-opacity",.72).attr("stroke","#233f4a").attr("stroke-width",.5).on("pointerenter",(_,e)=>inspect(e)).on("click",(_,e)=>inspect(e));
 pts.append("title").text(e=>[e[2]||"Unknown location","M "+fmt(e[1]),fmt(e[6])+" km",date(e[3])].join(" · "));
 if(selectedId){pts.filter(e=>e[0]===selectedId).attr("stroke","#111").attr("stroke-width",2);}
}
function axes(svg,x,y,xTicks,yTicks,fmtX,fmtY){
 svg.append("g").attr("class","axis").attr("transform","translate(0,225)").call(d3.axisBottom(x).ticks(xTicks).tickFormat(fmtX));
 svg.append("g").attr("class","axis").attr("transform","translate(48,0)").call(d3.axisLeft(y).ticks(yTicks).tickFormat(fmtY));
}
function timeline(ev,start,end,days){
 const svg=d3.select("#eq-timeline");svg.selectAll("*").remove();
 const x=d3.scaleUtc().domain([new Date(start),new Date(end)]).range([48,660]), bins=d3.bin().domain([start,end]).thresholds(days===1?24:days===7?28:30).value(e=>e[3])(ev);
 const y=d3.scaleLinear().domain([0,d3.max(bins,d=>d.length)||1]).nice().range([225,18]);
 svg.selectAll("rect").data(bins).join("rect").attr("x",d=>x(d.x0)+1).attr("width",d=>Math.max(0,x(d.x1)-x(d.x0)-2)).attr("y",d=>y(d.length)).attr("height",d=>225-y(d.length)).attr("fill","#167f7b").append("title").text(d=>date(d.x0)+" · "+d.length+" events");
 axes(svg,x,y,days===1?4:6,5,days===1?d3.utcFormat("%H:%M"):d3.utcFormat("%b %d"),d3.format("d"));
 if(!ev.length)svg.append("text").attr("x",350).attr("y",110).attr("text-anchor","middle").text("No events");
}
function scatter(ev){
 const svg=d3.select("#eq-scatter");svg.selectAll("*").remove();
 const rows=ev.filter(e=>valid(e[1]));
 const x=d3.scaleLinear().domain([Math.min(0,d3.min(rows,e=>e[1])||0),Math.max(6,d3.max(rows,e=>e[1])||6)]).nice().range([48,660]);
 const y=d3.scaleLinear().domain([Math.min(0,d3.min(rows,e=>e[6])||0),Math.max(10,d3.max(rows,e=>e[6])||10)]).nice().range([20,225]);
 svg.selectAll("circle").data(rows).join("circle").attr("cx",e=>x(e[1])).attr("cy",e=>y(e[6])).attr("r",2.6).attr("fill",e=>depthColor(e[6])).attr("fill-opacity",.5).on("pointerenter",(_,e)=>inspect(e)).append("title").text(e=>e[2]+" · M "+fmt(e[1])+" · "+fmt(e[6])+" km");
 axes(svg,x,y,6,5,d3.format(".1f"),d3.format("d"));
 svg.append("text").attr("x",350).attr("y",260).attr("text-anchor","middle").text("Magnitude");
 if(!rows.length)svg.append("text").attr("x",350).attr("y",110).attr("text-anchor","middle").text("No reported magnitudes");
}
function table(ev){
 const tbody=$("eq-rows");tbody.replaceChildren();$("eq-table-caption").textContent="Showing "+Math.min(30,ev.length)+" of "+ev.length.toLocaleString()+" matching events.";
 for(const e of ev.slice(0,30)){const tr=document.createElement("tr");for(const [i,v] of [date(e[3]),e[2]||"Not reported",fmt(e[1]),fmt(e[6])].entries()){const td=document.createElement("td");if(i===1){const b=document.createElement("button");b.type="button";b.textContent=v;b.addEventListener("click",()=>{inspect(e);map(ev);$("eq-map").scrollIntoView({block:"nearest"});});td.append(b);}else td.textContent=v;if(i>=2)td.className="num";tr.append(td);}
 const link=document.createElement("a");link.textContent="USGS";link.href="https://earthquake.usgs.gov/earthquakes/eventpage/"+encodeURIComponent(e[0]);const td=document.createElement("td");td.append(link);tr.append(td);tbody.append(tr);}
 if(!ev.length){const tr=document.createElement("tr"), td=document.createElement("td");td.colSpan=5;td.textContent="No matching events.";tr.append(td);tbody.append(tr);}
}
function stop(){if(timer!==null){clearInterval(timer);timer=null;}$("eq-play").textContent="Play time-lapse";$("eq-play").setAttribute("aria-pressed","false");}
function play(){
 if(timer!==null){stop();return;}
 if(+$("eq-cutoff").value>=100)$("eq-cutoff").value=0;
 $("eq-play").textContent="Pause";$("eq-play").setAttribute("aria-pressed","true");render();
 timer=setInterval(()=>{const n=Math.min(100,+$("eq-cutoff").value+5);$("eq-cutoff").value=n;render();if(n===100)stop();},430);
}
async function refresh(){
 const b=$("eq-refresh");b.disabled=true;b.textContent="Checking USGS…";stop();
 try{const response=await fetch(URL,{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error("HTTP "+response.status);const next=parse(await response.json());if(state&&next.generated<state.generated)throw Error("Feed older than snapshot");$("eq-cutoff").value=100;setData(next,"Refreshed USGS feed");}
 catch(e){$("eq-source").textContent=state?showSource+" · USGS feed generated "+date(state.generated)+". Refresh unavailable; retained existing data.":"USGS feed unavailable.";}
 finally{b.disabled=false;b.textContent="Refresh USGS feed";}
}
["eq-period","eq-mag","eq-depth-filter"].forEach(id=>$(id).addEventListener("change",()=>{stop();selectedId=null;render();}));
["eq-projection","eq-rotation"].forEach(id=>$(id).addEventListener("input",()=>render()));
$("eq-cutoff").addEventListener("input",()=>{stop();render();});$("eq-play").addEventListener("click",play);$("eq-refresh").addEventListener("click",refresh);
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
Promise.all([d3.json("data/earthquakes/snapshot.json"),d3.json("data/earthquakes/land.geojson")]).then(([data,geo])=>{land=geo;land.features.forEach(normalize);setData(data,"Local snapshot");}).catch(()=>{$("eq-source").textContent="Unable to load the local earthquake snapshot. Please try again or refresh USGS.";});
})();
