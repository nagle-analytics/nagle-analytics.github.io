(()=>{"use strict";
const $=id=>document.getElementById(id), fields=["total","detected","none","unknown","one","two","three_plus","tolerance_eligible","tolerance_flag","nte","ot"];
const fmt=d3.format(",d"), pct=(n,d)=>d>=10?d3.format(".1%")(n/d):"—", nfmt=n=>fmt(n||0);
const palette={detected:"#176d69",none:"#c9d3d2",unknown:"#6b5891",one:"#86a9bf",two:"#176d69",three_plus:"#d9b67c"};
const groups=["California","Other US / unspecified","Imported","Unknown"];
const short=(s,len)=>s.length>len?s.slice(0,len-1)+"…":s;
const display=s=>s.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
const empty=()=>Object.fromEntries(fields.map(k=>[k,0]));
const sum=rs=>rs.reduce((a,r)=>(fields.forEach(k=>a[k]+=Number(r[k])||0),a),empty());
const roll=(rs,k)=>Array.from(d3.group(rs,r=>r[k]),([name,v])=>({name,...sum(v)}));
let all=[],chem=[],prov,yearValues=[],crops=[],origins=[],shownTable=[];
const vals=()=>({year:$("year").value,commodity:$("commodity").value,originGroup:$("originGroup").value,origin:$("origin").value});
function choose(el,value){if(Array.from(el.options).some(o=>o.value===String(value)))el.value=String(value);}
function options(el,list,allText,value="all"){
  el.replaceChildren(new Option(allText,"all"),...list.map(d=>new Option(typeof d==="string"?d:d.label,typeof d==="string"?d:d.value)));choose(el,value);
}
function updateOrigins(){const v=vals(),opts=origins.filter(o=>v.originGroup==="all"||o.group===v.originGroup);options($("origin"),opts.map(o=>({label:o.name,value:o.name})),"All origins",v.origin);}
function filter(ignore=[]){const v=vals();return all.filter(r=>(ignore.includes("year")||v.year==="all"||r.year===+v.year)&&(ignore.includes("commodity")||v.commodity==="all"||r.commodity===v.commodity)&&(ignore.includes("originGroup")||v.originGroup==="all"||r.origin_group===v.originGroup)&&(ignore.includes("origin")||v.origin==="all"||r.origin===v.origin));}
function setMetric(id,n,detail){$(id).textContent=n;$(id+"Note").textContent=detail;}
function selectFilter(id,v){choose($(id),v);if(id==="originGroup"){$("origin").value="all";updateOrigins();}render();}
function frame(id,h){const el=$(id),W=Math.max(id==="chemicals"?480:id==="commodities"||id==="origins"?410:350,Math.round(el.parentElement.clientWidth));const svg=d3.select(el).attr("viewBox",[0,0,W,h]).attr("height",h);svg.selectAll("*").remove();return {svg,W,H:h};}
function interact(g,label,read,action){g.attr("tabindex",0).attr("role",action?"button":"img").attr("aria-label",label).on("focus mouseenter",()=>$(read).textContent=label);if(action)g.on("click",action).on("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();const chart=g.node().ownerSVGElement;action();const replacement=Array.from(chart.querySelectorAll('[role="button"]')).find(node=>node.getAttribute("aria-label")===label);if(replacement)replacement.focus({preventScroll:true});}});g.append("title").text(label);}
function emptyChart(s,W,h,msg="No samples in this selection."){s.append("text").attr("x",W/2).attr("y",h/2).attr("text-anchor","middle").text(msg);}
function annual(){
 const rs=filter(["year"]),yrows=yearValues.map(y=>({year:y,...sum(rs.filter(r=>r.year===y))})),mode=$("annualMode").value;
 const {svg,W,H}=frame("annual",300),m={t:28,r:12,b:38,l:W<400?47:52},iw=W-m.l-m.r,ih=H-m.t-m.b;
 const x=d3.scaleBand().domain(yearValues).range([m.l,W-m.r]).padding(.32),max=mode==="percent"?1:Math.max(1,...yrows.map(r=>r.total));
 const y=d3.scaleLinear().domain([0,max]).nice().range([H-m.b,m.t]);
 svg.append("g").attr("class","grid").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(4).tickSize(-iw).tickFormat(""));
 svg.append("g").attr("class","axis").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(4).tickFormat(mode==="percent"?d3.format(".0%"):d3.format("~s")));
 svg.append("g").attr("class","axis").attr("transform","translate(0,"+(H-m.b)+")").call(d3.axisBottom(x).tickFormat(v=>v+(v<2023?"†":"")));
 yrows.forEach(r=>{const xx=x(r.year),g=svg.append("g"),valid=r.total>0&&(mode==="count"||r.total>=10);let accum=0;
 const label=r.year+": "+nfmt(r.total)+" samples; "+nfmt(r.detected)+" positive ("+pct(r.detected,r.total)+"), "+nfmt(r.none)+" no positive; "+nfmt(r.unknown)+" unknown. "+(r.year<2023?"All lab IDs; type unavailable.":"Original samples.");
 if(valid){["none","detected","unknown"].forEach(k=>{const n=mode==="percent"?r[k]/r.total:r[k];g.append("rect").attr("x",xx).attr("y",y(accum+n)).attr("width",x.bandwidth()).attr("height",Math.max(0,y(accum)-y(accum+n))).attr("fill",palette[k]);accum+=n;});
 if(vals().year===String(r.year))g.append("rect").attr("class","selected").attr("fill","none").attr("x",xx-3).attr("width",x.bandwidth()+6).attr("y",y(accum)-3).attr("height",y(0)-y(accum)+6);
 }else g.append("text").attr("x",xx+x.bandwidth()/2).attr("y",H-m.b-8).attr("text-anchor","middle").text(r.total?"n<10":"—");
 g.append("rect").attr("x",xx-4).attr("y",m.t).attr("width",x.bandwidth()+8).attr("height",ih).attr("fill","transparent").attr("stroke","none");
 g.append("text").attr("x",xx+x.bandwidth()/2).attr("y",valid?Math.max(15,y(accum)-9):H-m.b-24).attr("text-anchor","middle").attr("class","chart-label").text(r.total?nfmt(r.total):"");interact(g,label,"annualRead",()=>selectFilter("year",r.year));});
}
function barRows(id,read,rows,opts={}){
 const rowH=opts.rowH||32,h=Math.max(120,rows.length*rowH+35),{svg,W}=frame(id,h);
 if(!rows.length){emptyChart(svg,W,h);return;}
 const labelWidth=Math.min(W*.44,opts.labelWidth||180),right=W<420?56:78,inner=Math.max(30,W-labelWidth-right),top=8;
 const max=opts.percent?1:Math.max(1,...rows.map(r=>r.total));
 const x=d3.scaleLinear().domain([0,max]).range([0,inner]);rows.forEach((r,i)=>{
 const yy=top+i*rowH,g=svg.append("g"),label=opts.name?opts.name(r):r.name;
 const frac=r.total?r.detected/r.total:0,base=opts.percent?1:r.total,positive=opts.percent?frac:r.detected;
 const desc=opts.description?opts.description(r):label+": "+nfmt(r.total)+" samples, "+nfmt(r.detected)+" positive ("+pct(r.detected,r.total)+").";
 g.append("text").attr("class","chart-label").attr("x",0).attr("y",yy+rowH*.52).attr("dominant-baseline","middle").text(short(label,Math.max(11,Math.floor(labelWidth/6.3))));
 g.append("rect").attr("x",labelWidth).attr("y",yy+3).attr("width",inner).attr("height",rowH-7).attr("rx",3).attr("fill","#e8ece7");
 if(r.total){g.append("rect").attr("x",labelWidth).attr("y",yy+3).attr("width",x(base)).attr("height",rowH-7).attr("rx",3).attr("fill",opts.single?opts.color||palette.detected:palette.none);
 if(!opts.single){g.append("rect").attr("x",labelWidth).attr("y",yy+3).attr("width",x(positive)).attr("height",rowH-7).attr("rx",3).attr("fill",palette.detected);}}
 g.append("text").attr("x",W-2).attr("y",yy+rowH*.52).attr("text-anchor","end").attr("dominant-baseline","middle").attr("class","chart-label").text(opts.percent?pct(r.detected,r.total):nfmt(r.total));
 if(opts.action&&opts.selected===r.name)g.append("rect").attr("x",0).attr("y",yy).attr("width",W).attr("height",rowH).attr("fill","none").attr("class","selected");
 interact(g,desc,read,opts.action?()=>opts.action(r):null);
 });
 svg.append("text").attr("x",labelWidth).attr("y",h-5).text(opts.percent?"Detection share (n ≥ 10)":opts.axisLabel||"Number of samples");
}
function burden(t){
 const rs=[{name:"No positive",total:t.none,color:palette.none},{name:"1 pesticide",total:t.one,color:palette.one},{name:"2 pesticides",total:t.two,color:palette.two},{name:"3+ pesticides",total:t.three_plus,color:palette.three_plus}];
 if(t.unknown)rs.push({name:"Unknown",total:t.unknown,color:palette.unknown});
 const {svg,W,H}=frame("burden",260);if(!t.total){emptyChart(svg,W,H);return;}
 let x=0;rs.forEach(r=>{const w=(r.total/t.total)*W,g=svg.append("g");g.append("rect").attr("x",x).attr("y",18).attr("width",Math.max(0,w)).attr("height",38).attr("fill",r.color);if(w>55)g.append("text").attr("x",x+w/2).attr("y",42).attr("text-anchor","middle").style("fill",r.name==="2 pesticides"||r.name==="Unknown"?"white":"#222d31").style("font-weight",800).text(t.total>=10?d3.format(".0%")(r.total/t.total):nfmt(r.total));interact(g,r.name+": "+nfmt(r.total)+" of "+nfmt(t.total)+" ("+pct(r.total,t.total)+")","burdenRead",null);x+=w;});
 rs.forEach((r,i)=>{const yy=86+i*32;svg.append("rect").attr("x",0).attr("y",yy-10).attr("width",13).attr("height",13).attr("rx",2).attr("fill",r.color);svg.append("text").attr("x",23).attr("y",yy).attr("class","chart-label").text(r.name);svg.append("text").attr("x",W).attr("y",yy).attr("text-anchor","end").text(nfmt(r.total)+" · "+pct(r.total,t.total));});
}
function tolerance(t){const wrap=$("toleranceChart");wrap.replaceChildren();[["Any tolerance finding","tolerance_flag"],["No tolerance established","nte"],["Above reported tolerance","ot"]].forEach(([name,k])=>{const el=document.createElement("div"),s=document.createElement("span"),b=document.createElement("strong"),small=document.createElement("small");s.textContent=name;b.textContent=t.tolerance_eligible?nfmt(t[k]):"—";small.textContent=t.tolerance_eligible?pct(t[k],t.tolerance_eligible)+" of "+nfmt(t.tolerance_eligible)+" original samples":"Not available for selection";el.append(s,b,small);wrap.append(el);});$("toleranceSummary").textContent=t.tolerance_eligible?"Denominator: "+nfmt(t.tolerance_eligible)+" original samples from 2023–24 only; "+nfmt(t.nte+t.ot-t.tolerance_flag)+" had both types of findings.":"This selection contains no 2023–24 original samples.";}
function table(){
 const rs=roll(filter(),"commodity").sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name)),q=$("searchCrop").value.trim().toUpperCase();shownTable=rs.filter(r=>r.name.includes(q));const tbody=$("tableRows");tbody.replaceChildren();
 if(!shownTable.length){let tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=6;td.textContent="No commodities match.";tr.append(td);tbody.append(tr);}
 shownTable.forEach(r=>{let tr=document.createElement("tr"),td=document.createElement("td"),button=document.createElement("button");button.type="button";button.textContent=display(r.name);button.onclick=()=>selectFilter("commodity",r.name);td.append(button);tr.append(td);[nfmt(r.total),nfmt(r.detected),nfmt(r.none),pct(r.detected,r.total),r.tolerance_eligible?nfmt(r.tolerance_flag)+" / "+nfmt(r.tolerance_eligible):"—"].forEach(x=>{let cell=document.createElement("td");cell.textContent=x;tr.append(cell);});tbody.append(tr);});$("tableNote").textContent=shownTable.length+" commodity labels shown. Tolerance findings / eligible original samples (2023–24 only). Counts add within the selected filters; rates use sample denominators, not result rows."; $("download").disabled=!shownTable.length;
}
function csvExport(){const rows=shownTable.map(r=>({commodity:r.name,...Object.fromEntries(fields.map(k=>[k,r[k]]))}));const blob=new Blob([NagleSecurity.csvFormat(rows)],{type:"text/csv;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="produce-residues-filtered.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function render(){
 const v=vals(),rows=filter(),t=sum(rows);$("scope").textContent=(v.year==="all"?"2020–2024 · Mixed workbook scope":v.year+" · "+(+v.year<2023?"All lab IDs; sample type not supplied":"Original samples only"))+" · "+(v.commodity==="all"?"All commodities":display(v.commodity))+" · "+(v.origin==="all"?(v.originGroup==="all"?"All origins":v.originGroup):v.origin);
 setMetric("total",nfmt(t.total),v.year==="all"?"Mixed scope: see methods":+v.year<2023?"All lab IDs in workbook":"Original samples only");
 setMetric("detected",nfmt(t.detected),pct(t.detected,t.total)+" of "+nfmt(t.total)+" samples");
 setMetric("none",nfmt(t.none),pct(t.none,t.total)+" of "+nfmt(t.total)+" samples"+(t.unknown?"; "+nfmt(t.unknown)+" unknown":""));
 setMetric("tolerance",t.tolerance_eligible?nfmt(t.tolerance_flag):"—",t.tolerance_eligible?pct(t.tolerance_flag,t.tolerance_eligible)+" · n = "+nfmt(t.tolerance_eligible)+" eligible":"Unavailable for 2020–22");
 annual();burden(t);
 let cr=roll(filter(["commodity"]),"commodity"),pm=$("commodityMode").value==="percent";cr=pm?cr.filter(r=>r.total>=10).sort((a,b)=>b.detected/b.total-a.detected/a.total||b.total-a.total):cr.sort((a,b)=>b.total-a.total);
 barRows("commodities","commodityRead",cr.slice(0,10),{percent:pm,name:r=>display(r.name),selected:v.commodity,action:r=>selectFilter("commodity",v.commodity===r.name?"all":r.name),labelWidth:200});
 const or=groups.map(name=>({name,...sum(filter(["originGroup","origin"]).filter(r=>r.origin_group===name))}));barRows("origins","originRead",or,{selected:v.originGroup,action:r=>selectFilter("originGroup",v.originGroup===r.name?"all":r.name),rowH:47,labelWidth:190});
 tolerance(t);
 const ch=Array.from(d3.rollup(chem.filter(r=>v.year==="all"||r.year===+v.year),rs=>d3.sum(rs,d=>d.samples_detected),r=>r.pesticide),([name,total])=>({name,total,detected:total})).sort((a,b)=>b.total-a.total).slice(0,12);
 barRows("chemicals","chemicalRead",ch,{single:true,axisLabel:"Samples with positive concentration (all commodities and origins)",description:r=>display(r.name)+": "+nfmt(r.total)+" samples with a positive result. Counts overlap across pesticides.",name:r=>display(r.name),labelWidth:220,rowH:28});
 table();
}
async function start(){try{
 [all,chem,prov]=await Promise.all([NagleSecurity.csv("data/produce-residues/samples.csv",d3.autoType),NagleSecurity.csv("data/produce-residues/pesticides.csv",d3.autoType),d3.json("data/produce-residues/provenance.json")]);
 if(!all.length||!chem.length)throw Error("No records");
 yearValues=[...new Set(all.map(r=>r.year))].sort();
 crops=[...new Set(all.map(r=>r.commodity))].sort();
 origins=Array.from(d3.group(all,r=>r.origin),([name,rs])=>({name,group:rs[0].origin_group})).sort((a,b)=>a.name.localeCompare(b.name));
 options($("year"),yearValues.map(y=>({value:String(y),label:y+(y<2023?" · workbook IDs":" · original")})),"All years",String(yearValues.at(-1)));
 options($("commodity"),crops.map(value=>({value,label:display(value)})),"All commodities");
 options($("originGroup"),groups,"All origin groups");updateOrigins();
 ["year","commodity","originGroup","origin","annualMode","commodityMode"].forEach(id=>{$(id).disabled=false;$(id).addEventListener("change",()=>{if(id==="originGroup"){$("origin").value="all";updateOrigins();}render();});});
 $("reset").disabled=false;$("reset").onclick=()=>{$("year").value=String(yearValues.at(-1));$("commodity").value="all";$("originGroup").value="all";updateOrigins();$("origin").value="all";$("annualMode").value="count";$("commodityMode").value="count";$("searchCrop").value="";render();};
 $("searchCrop").oninput=table;$("download").onclick=csvExport;
 prov.years.forEach(o=>{const li=document.createElement("li"),a=document.createElement("a");NagleSecurity.setSourceLink(a,o.url);a.textContent=o.year+" annual workbook (XLSX)";li.append(a, " · "+o.scope);$("sourceLinks").append(li);});render();
 let lastWidth=document.documentElement.clientWidth, timer;window.addEventListener("resize",()=>{if(document.documentElement.clientWidth===lastWidth)return;lastWidth=document.documentElement.clientWidth;clearTimeout(timer);timer=setTimeout(render,120);});
 }catch(e){console.error(e);$("error").hidden=false;$("scope").textContent="Data unavailable.";}
}
start();
})();