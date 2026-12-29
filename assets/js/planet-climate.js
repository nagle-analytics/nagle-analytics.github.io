(() => {
"use strict";
const $=id=>document.getElementById(id), months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], datasets={}, colors=["#234c9a","#5c90d0","#f2f1e4","#df7049","#a61739"];
const num=s=>s&&s.trim()!=="***"&&Number.isFinite(+s)?+s:null, sign=n=>n===null||!Number.isFinite(n)?"—":(n>0?"+":"")+n.toFixed(2)+"°C", code=s=>String(s).replace(/[^\w-]/g,"");
const palette=limit=>d3.scaleLinear().domain([-limit,-limit/2,0,limit/2,limit]).range(colors).clamp(true);
const stripeColor=palette(2), gridColor=palette(4);
let meta,land,mapToken=0, activeRegion="global";
function parseTable(txt){
 const [header,...rows]=d3.csvParseRows(txt.slice(txt.indexOf("\n")+1)); const col=Object.fromEntries(header.map((v,i)=>[v,i])); return rows.map(r=>({year:+r[col.Year],annual:num(r[col["J-D"]]),months:months.map(m=>num(r[col[m]]))})).filter(r=>Number.isInteger(r.year)&&r.year>=1880);
}
function initKPIs(){
 const rows=datasets.global, full=rows.filter(r=>r.annual!==null&&r.months.every(m=>m!==null)), last=full.at(-1), warm=d3.greatest(full,r=>r.annual);
 const monthly=rows.flatMap(r=>r.months.map((m,i)=>({year:r.year,month:months[i],value:m}))).filter(r=>r.value!==null).at(-1);
 $("cl-year").textContent=last.year;$("cl-year-value").textContent=sign(last.annual)+" global annual anomaly";$("cl-month").textContent=sign(monthly.value);$("cl-month-name").textContent=monthly.month+" "+monthly.year+" global anomaly";$("cl-hot").textContent=warm.year;$("cl-hot-value").textContent=sign(warm.annual)+" global annual anomaly";
 $("climate-source").textContent="NASA GISTEMP v4 · latest monthly observation "+monthly.month+" "+monthly.year+" · prepared "+new Date(meta.retrieved).toISOString().slice(0,10)+".";
}
function render(){
 activeRegion=$("cl-region").value;const raw=datasets[activeRegion];if(!raw)return;const start=+$("cl-start").value;
 const ann=raw.filter(r=>r.annual!==null&&r.months.every(m=>m!==null));const filtered=ann.filter(r=>r.year>=start);
 stripes(filtered);line(filtered,ann);season(raw);
}
function stripes(rows){
 const svg=d3.select("#cl-stripes");svg.selectAll("*").remove();
 const x=d3.scaleBand().domain(rows.map(r=>r.year)).range([12,948]), xAxis=d3.scaleLinear().domain(d3.extent(rows,r=>r.year)).range([12,948]);
 svg.selectAll("rect").data(rows).join("rect").attr("x",r=>x(r.year)).attr("width",x.bandwidth()+.1).attr("y",10).attr("height",145).attr("fill",r=>stripeColor(r.annual)).on("pointerenter",(_,r)=>{$("cl-stripe-inspect").textContent=r.year+" · "+sign(r.annual)+" · "+$("cl-region").selectedOptions[0].textContent;}).append("title").text(r=>r.year+" · "+sign(r.annual));
 svg.append("g").attr("class","axis").attr("transform","translate(0,161)").call(d3.axisBottom(xAxis).ticks(8).tickFormat(d3.format("d")));
 $("cl-stripe-inspect").textContent=rows[0].year+" "+sign(rows[0].annual)+" · "+rows.at(-1).year+" "+sign(rows.at(-1).annual)+". Hover a stripe for details.";
}
function yAxes(svg,x,y,formatX,xTicks=7){
 svg.append("g").attr("class","axis").attr("transform","translate(0,255)").call(d3.axisBottom(x).ticks(xTicks).tickFormat(formatX));
 svg.append("g").attr("class","axis").attr("transform","translate(52,0)").call(d3.axisLeft(y).ticks(6).tickFormat(d=>d.toFixed(1)+"°"));
 svg.append("line").attr("x1",52).attr("x2",658).attr("y1",y(0)).attr("y2",y(0)).attr("stroke","currentColor").attr("stroke-dasharray","4 4").attr("opacity",.5);
}
function line(rows,all){
 const svg=d3.select("#cl-line");svg.selectAll("*").remove();
 const mean=rows.map(r=>{const w=all.filter(p=>p.year>=r.year-9&&p.year<=r.year);return {...r,avg:w.length===10?d3.mean(w,p=>p.annual):null};});
 const x=d3.scaleLinear().domain(d3.extent(rows,r=>r.year)).range([52,658]), min=Math.min(-.5,d3.min(rows,r=>r.annual)),max=Math.max(.5,d3.max(rows,r=>r.annual));
 const y=d3.scaleLinear().domain([min,max]).nice().range([255,18]);
 yAxes(svg,x,y,d3.format("d"));
 const l=d3.line().x(r=>x(r.year)).y(r=>y(r.annual));
 svg.append("path").datum(rows).attr("d",l).attr("fill","none").attr("stroke","#53989a").attr("stroke-width",1.7);
 svg.append("path").datum(mean).attr("d",d3.line().defined(r=>r.avg!==null).x(r=>x(r.year)).y(r=>y(r.avg))).attr("fill","none").attr("stroke","#de8153").attr("stroke-width",3.2);
 svg.selectAll("circle").data(rows).join("circle").attr("cx",r=>x(r.year)).attr("cy",r=>y(r.annual)).attr("r",4).attr("fill","transparent").append("title").text(r=>r.year+": "+sign(r.annual));
}
function season(raw){
 const latest=raw.at(-1), comp=raw.find(r=>r.year===+$("cl-compare").value)||raw[raw.length-2], svg=d3.select("#cl-season");svg.selectAll("*").remove();
 const data=[{row:comp,color:"#4e8e99",dash:"4 4"},{row:latest,color:"#bd4c42",dash:null}];
 const x=d3.scaleLinear().domain([0,11]).range([52,658]), values=[...latest.months,...comp.months].filter(v=>v!==null),y=d3.scaleLinear().domain([Math.min(-.5,...values),Math.max(.5,...values)]).nice().range([255,18]);
 yAxes(svg,x,y,d=>months[d]||"",11);
 const path=d3.line().defined(v=>v!==null).x((v,i)=>x(i)).y(v=>y(v));
 for(const d of data){svg.append("path").datum(d.row.months).attr("d",path).attr("stroke",d.color).attr("stroke-width",2.8).attr("stroke-dasharray",d.dash).attr("fill","none");
 svg.append("g").selectAll("circle").data(d.row.months.map((v,i)=>({v,i})).filter(k=>k.v!==null)).join("circle").attr("cx",k=>x(k.i)).attr("cy",k=>y(k.v)).attr("r",4).attr("fill",d.color).append("title").text(k=>months[k.i]+" "+d.row.year+": "+sign(k.v));}
 $("cl-season-legend").textContent="Solid red: "+latest.year+" · dashed blue: "+comp.year+" · "+$("cl-region").selectedOptions[0].textContent+".";
}
function normalize(f){
 const g=f.geometry;if(g.type==="Polygon"&&d3.geoArea(g)>2*Math.PI)g.coordinates.forEach(r=>r.reverse());if(g.type==="MultiPolygon")g.coordinates.forEach(p=>{if(d3.geoArea({type:"Polygon",coordinates:p})>2*Math.PI)p.forEach(r=>r.reverse());});return f;
}
async function map(){
 const key=$("cl-map-period").value, layer=meta.layers.find(l=>l.key===key);if(!layer)return;
 const token=++mapToken;$("cl-map-status").textContent="Loading "+layer.label+"…";
 try{
 const arr=await d3.json("data/climate/"+code(key)+".json");if(token!==mapToken)return;
 if(!Array.isArray(arr)||arr.length!==meta.lat.length*meta.lon.length)throw Error("Invalid map grid");
 const svg=d3.select("#cl-map");svg.selectAll("*").remove();
 const W=960,H=490,margin=10,p=d3.geoEquirectangular().translate([W/2,H/2]).scale((W-2*margin)/(2*Math.PI)),path=d3.geoPath(p);
 const left=p([-180,90])[0],top=p([-180,90])[1],size=(W-2*margin)/180;
 svg.append("rect").attr("x",left).attr("y",top).attr("width",size*180).attr("height",size*90).attr("fill","#abb8b7");
 const rows=arr.map((a,i)=>({a,i,lat:meta.lat[Math.floor(i/meta.lon.length)],lon:meta.lon[i%meta.lon.length]}));
 const g=svg.append("g");
 g.selectAll("rect").data(rows).join("rect").attr("x",r=>p([r.lon,r.lat])[0]-size/2).attr("y",r=>p([r.lon,r.lat])[1]-size/2).attr("width",size+.1).attr("height",size+.1).attr("fill",r=>r.a===null?"#abb8b7":gridColor(r.a/100)).on("pointerenter",(_,r)=>{$("cl-map-inspect").textContent=layer.label+" · "+Math.abs(r.lat).toFixed(0)+"°"+(r.lat>=0?"N":"S")+", "+Math.abs(r.lon).toFixed(0)+"°"+(r.lon>=0?"E":"W")+" · "+(r.a===null?"No observation":sign(r.a/100)+" anomaly");});
 svg.append("path").datum(d3.geoGraticule().step([30,30])()).attr("d",path).attr("fill","none").attr("stroke","#fff").attr("stroke-opacity",.28).attr("stroke-width",.55).attr("pointer-events","none");
 svg.selectAll("path.coast").data(land.features).join("path").attr("class","coast").attr("d",path).attr("fill","none").attr("stroke","#344953").attr("stroke-opacity",.75).attr("stroke-width",.75).attr("pointer-events","none");
 $("cl-map-inspect").textContent=layer.label+" · hover a grid cell for its anomaly.";
 $("cl-map-status").textContent=d3.format(",")(arr.filter(a=>a!==null).length)+" of "+d3.format(",")(arr.length)+" grid cells with data · "+layer.label+".";
 }catch(e){if(token===mapToken)$("cl-map-status").textContent="Map layer unavailable. Previous layer remains if loaded.";}
}
Promise.all([d3.text("data/climate/global.csv"),d3.text("data/climate/north.csv"),d3.text("data/climate/south.csv"),d3.json("data/climate/grid.json"),d3.json("data/earthquakes/land.geojson")]).then(([g,n,s,m,geo])=>{
 datasets.global=parseTable(g);datasets.north=parseTable(n);datasets.south=parseTable(s);meta=m;land=geo;land.features.forEach(normalize);
 initKPIs();
 const yrs=datasets.global.map(r=>r.year).slice(0,-1).reverse();for(const y of yrs){const o=document.createElement("option");o.value=y;o.textContent=y;$("cl-compare").append(o);}$("cl-compare").value=String(Math.max(1880,datasets.global.at(-1).year-10));
 for(const layer of [...meta.layers].reverse()){const o=document.createElement("option");o.value=layer.key;o.textContent=layer.label;$("cl-map-period").append(o);}
 render();map();
}).catch(()=>{$("climate-source").textContent="Unable to load the prepared NASA snapshot.";$("cl-map-status").textContent="Map unavailable.";});
["cl-region","cl-start","cl-compare"].forEach(id=>$(id).addEventListener("change",render));$("cl-map-period").addEventListener("change",map);
})();
