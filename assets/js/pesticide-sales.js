"use strict";
(async function(){
  const el=id=>document.getElementById(id);
  if(typeof d3==="undefined"){el("error").hidden=false;return}
  const years=d3.range(2016,2027), sourceYears=d3.range(2015,2027), partial=2026, initialYear=2025;
  const palette={normal:"#78b6ab",selected:"#176d69",partial:"#e5c78b",partialBorder:"#a9732d",missing:"#d4d4cc",rank:"#7faeaa",ingredient:"#6b5891"};
  const number=new Intl.NumberFormat("en-US",{maximumFractionDigits:4}),whole=new Intl.NumberFormat("en-US",{maximumFractionDigits:0});
  const precise=n=>n===null?"Not in source":Math.abs(n)>0&&Math.abs(n)<0.0001?n.toExponential(3):number.format(n);
  const compact=n=>{
    if(n===null)return "No record";
    if(Math.abs(n)>=1e9)return (n/1e9).toFixed(2)+"B";
    if(Math.abs(n)>=1e6)return (n/1e6).toFixed(1)+"M";
    if(Math.abs(n)>=1e3)return (n/1e3).toFixed(1)+"k";
    return precise(n);
  };
  const percentage=n=>(n>0?"+":"")+n.toFixed(1)+"%";
  const axisFormat=n=>n===0?"0":Math.abs(n)>=1e9?d3.format(".2~f")(n/1e9)+"B":Math.abs(n)>=1e6?d3.format(".2~f")(n/1e6)+"M":Math.abs(n)>=1e3?d3.format(".2~f")(n/1e3)+"k":d3.format(".2~g")(n);
  let selectedYear=initialYear,selectedIngredient="",rows=[],totalByYear=new Map(),countByYear=new Map();
  const titleYear=y=>y===partial?y+" (partial)":String(y);
  function clear(svg){svg.selectAll("*").remove()}
  function truncated(text,max){return text.length>max?text.slice(0,max-1)+"…":text}
  function bind(sel,label,reveal,activate){
    sel.attr("tabindex",0).attr("role","button").attr("aria-label",label)
       .on("pointerenter",(_,d)=>reveal(d)).on("focus",(_,d)=>reveal(d))
       .on("click",(_,d)=>activate(d)).on("keydown",(event,d)=>{
         if(event.key!=="Enter"&&event.key!==" ")return;
         event.preventDefault();
         // A selection redraws its chart. Keep keyboard focus on the same mark.
         const mark=event.currentTarget,chart=mark.ownerSVGElement,key=mark.getAttribute("aria-label");
         activate(d);
         const replacement=Array.from(chart.querySelectorAll('[role="button"]')).find(node=>node.getAttribute("aria-label")===key);
         if(replacement)replacement.focus({preventScroll:true});
       });
    sel.append("title").text(label);
  }
  function horizontalGrid(g,y,w){
    g.append("g").attr("class","axis grid").call(d3.axisLeft(y).ticks(5).tickSize(-w).tickPadding(8).tickFormat(axisFormat));
  }
  function yearBars(svgId,datum,{w,h,left,right,top,bottom,fill,onReveal,axisLabels,readout}){
    const svg=d3.select("#"+svgId);clear(svg);
    svg.attr("viewBox","0 0 "+w+" "+h);
    const width=w-left-right,height=h-top-bottom,g=svg.append("g").attr("transform","translate("+left+","+top+")");
    const finite=datum.filter(d=>d.value!==null).map(d=>d.value);
    let lo=Math.min(0,d3.min(finite)??0),hi=Math.max(0,d3.max(finite)??0);
    if(lo===hi)hi=lo+1;
    const y=d3.scaleLinear().domain([lo,hi]).nice().range([height,0]);
    const x=d3.scaleBand().domain(years).range([0,width]).paddingInner(.28).paddingOuter(.15);
    horizontalGrid(g,y,width);
    g.append("line").attr("x1",0).attr("x2",width).attr("y1",y(0)).attr("y2",y(0)).attr("stroke","#9ea9a2");
    g.append("g").attr("class","axis").attr("transform","translate(0,"+height+")").call(d3.axisBottom(x).tickSizeOuter(0).tickFormat(y=>y===partial?"2026*":String(y)));
    g.selectAll(".axis text").filter(d=>+d===selectedYear).attr("font-weight","700").attr("fill","#176d69");
    const data=datum.filter(d=>d.value!==null);
    const bars=g.selectAll("rect.bar").data(data).join("rect").attr("class","bar")
      .attr("x",d=>x(d.year)).attr("y",d=>Math.min(y(0),y(d.value))).attr("width",x.bandwidth())
      .attr("height",d=>Math.max(1,Math.abs(y(d.value)-y(0)))).attr("rx",2)
      .attr("fill",d=>d.year===partial?palette.partial:d.year===selectedYear?palette.selected:fill)
      .attr("stroke",d=>d.year===partial?palette.partialBorder:d.year===selectedYear?"#0e4c4b":"none")
      .attr("stroke-dasharray",d=>d.year===partial?"5 3":null).attr("stroke-width",d=>d.year===partial||d.year===selectedYear?1.8:0);
    const label=d=>titleYear(d.year)+": "+precise(d.value)+" pounds sold";
    bind(bars,label,onReveal,d=>changeYear(d.year));
    // Missing records are shown with a mark and an accessible text readout, not fabricated zero bars.
    const missing=g.selectAll(".missing").data(datum.filter(d=>d.value===null)).join("text").attr("class","bar missing chart-small")
      .attr("x",d=>x(d.year)+x.bandwidth()/2).attr("y",y(0)-4).attr("text-anchor","middle").text("—");
    bind(missing,d=>titleYear(d.year)+": no source record",onReveal,d=>changeYear(d.year));
    if(axisLabels){
      g.selectAll(".value").data(data.filter(d=>d.year===selectedYear||d.year===partial||d.value===d3.max(finite))).join("text")
      .attr("class","chart-label").attr("x",d=>x(d.year)+x.bandwidth()/2)
      .attr("y",d=>d.value>=0?Math.max(11,y(d.value)-7):Math.min(height-1,y(d.value)+13))
      .attr("text-anchor","middle").text(d=>compact(d.value));
    }
    svg.append("text").attr("class","chart-small").attr("x",left).attr("y",14).text("Pounds of active ingredient sold");
    svg.append("text").attr("class","chart-small").attr("x",w-right).attr("y",h-6).attr("text-anchor","end").text("* 2026 incomplete");
  }
  function renderSummary(){
    const total=totalByYear.get(selectedYear),prev=totalByYear.get(selectedYear-1);
    el("total").textContent=compact(total)+" lb";
    el("totalLabel").textContent=selectedYear===partial?"2026 partial reported pounds":"Reported active ingredient sold";
    el("count").textContent=whole.format(countByYear.get(selectedYear));
    el("change").className="";
    if(selectedYear===partial){el("change").textContent="Not comparable";el("changeNote").textContent="2026 is incomplete at source release."}
    else if(prev===undefined){el("change").textContent="—";el("changeNote").textContent="No prior year in this snapshot."}
    else{const delta=100*(total-prev)/prev;el("change").textContent=percentage(delta);el("change").className=delta>=0?"up":"down";el("changeNote").textContent=(total-prev>=0?"+":"")+whole.format(total-prev)+" lb vs. "+(selectedYear-1)+(selectedYear===years[0]?" (comparison baseline only)":"")}
  }
  function renderTrend(){
    const data=years.map(year=>({year,value:totalByYear.get(year)}));
    yearBars("trendChart",data,{w:1100,h:365,left:74,right:30,top:32,bottom:50,fill:palette.normal,axisLabels:true,onReveal:d=>el("trendReadout").textContent=titleYear(d.year)+": "+precise(d.value)+" lb sold in reported MillPay records."});
    el("trendReadout").textContent=titleYear(selectedYear)+": "+precise(totalByYear.get(selectedYear))+" lb sold in reported MillPay records.";
  }
  function renderRank(){
    const svg=d3.select("#rankChart");clear(svg);
    const limit=+el("rankLimit").value;
    const list=rows.filter(r=>r.values[selectedYear]!==null&&r.values[selectedYear]>0).map(r=>({name:r.name,value:r.values[selectedYear]})).sort((a,b)=>d3.descending(a.value,b.value)||d3.ascending(a.name,b.name)).slice(0,limit);
    const width=720,height=limit*35+74,left=244,right=70,top=25,bottom=42,w=width-left-right,h=height-top-bottom;
    svg.attr("viewBox","0 0 "+width+" "+height);
    const g=svg.append("g").attr("transform","translate("+left+","+top+")"),x=d3.scaleLinear().domain([0,d3.max(list,d=>d.value)||1]).nice().range([0,w]),y=d3.scaleBand().domain(list.map(d=>d.name)).range([0,h]).padding(.24);
    g.append("g").attr("class","axis grid").attr("transform","translate(0,"+h+")").call(d3.axisBottom(x).ticks(4).tickFormat(axisFormat).tickSize(-h));
    g.selectAll(".rank-label").data(list).join("text").attr("class","chart-label").attr("x",-9).attr("y",d=>y(d.name)+y.bandwidth()/2).attr("dy",".35em").attr("text-anchor","end").text(d=>truncated(d.name,31)).append("title").text(d=>d.name);
    const bars=g.selectAll("rect.bar").data(list).join("rect").attr("class",d=>"bar"+(d.name===selectedIngredient?" rank-selected":"")).attr("x",0).attr("width",d=>x(d.value)).attr("y",d=>y(d.name)).attr("height",y.bandwidth()).attr("rx",3).attr("fill",d=>d.name===selectedIngredient?palette.ingredient:palette.rank);
    bind(bars,d=>d.name+": "+precise(d.value)+" lb in "+titleYear(selectedYear),d=>el("rankReadout").textContent=d.name+": "+precise(d.value)+" lb sold.",d=>chooseIngredient(d.name,true));
    g.selectAll(".value").data(list).join("text").attr("class","chart-label").attr("x",d=>x(d.value)+7).attr("y",d=>y(d.name)+y.bandwidth()/2).attr("dy",".35em").text(d=>compact(d.value));
    svg.append("text").attr("class","chart-small").attr("x",left).attr("y",height-7).text("Pounds of active ingredient sold");
    el("rankSub").textContent="Top "+list.length+" reported ingredient amounts in "+titleYear(selectedYear)+". Select a bar to explore its history.";
    el("rankReadout").textContent="Pounds sold in "+titleYear(selectedYear)+", not a toxicity or risk ranking.";
  }
  function renderIngredient(){
    const item=rows.find(r=>r.name===selectedIngredient);
    if(!item)return;
    el("ingredientName").textContent=item.name;
    const selected=item.values[selectedYear];
    el("ingredientValue").textContent=selected===null?"No record":compact(selected)+" lb";
    el("ingredientYear").textContent=titleYear(selectedYear);
    const series=years.map(year=>({year,value:item.values[year]}));
    yearBars("ingredientChart",series,{w:620,h:270,left:56,right:18,top:29,bottom:44,fill:palette.ingredient,axisLabels:false,onReveal:d=>el("ingredientReadout").textContent=titleYear(d.year)+": "+precise(d.value)+(d.value===null?"":" lb")});
    el("ingredientReadout").textContent=titleYear(selectedYear)+": "+precise(selected)+(selected===null?"":" lb");
    const body=d3.select("#dataTable");body.selectAll("*").remove();
    const tr=body.selectAll("tr").data(series).join("tr");
    tr.append("th").attr("scope","row").text(d=>titleYear(d.year));
    tr.append("td").text(d=>precise(d.value));
    tr.append("td").text(d=>d.value===null?"Not in published file":d.year===partial?"Partial year":d.value<0?"Reported negative value":"Reported");
  }
  function populateIngredients(query=""){
    const q=query.trim().toUpperCase();let list=rows.filter(r=>r.name.toUpperCase().includes(q));
    // Retain the currently selected item even when it does not match the search.
    const matches=list.length;
    if(selectedIngredient&&!list.some(r=>r.name===selectedIngredient)){const found=rows.find(r=>r.name===selectedIngredient);if(found)list=[found,...list];}
    const sel=el("ingredient");sel.replaceChildren(...list.map(r=>new Option(r.name,r.name)));
    sel.value=selectedIngredient;
    el("matchCount").textContent=matches+" matching ingredient name"+(matches===1?"":"s")+(q&&matches===0?"; clear search to see all.":"");
  }
  function chooseIngredient(name,reset=false){
    if(!rows.some(r=>r.name===name))return;
    selectedIngredient=name;
    if(reset)el("search").value="";
    populateIngredients(el("search").value);renderRank();renderIngredient();
  }
  function changeYear(year){
    selectedYear=+year;el("year").value=String(year);renderSummary();renderTrend();renderRank();renderIngredient();
  }
  try {
    const csv=await NagleSecurity.csv("data/mill/pounds-sold-2015-2026.csv");
    rows=csv.map(r=>({name:r.ai_name,values:Object.fromEntries(sourceYears.map(y=>[y,r[y]===""?null:Number(r[y])]))}));
    if(rows.length!==1061||new Set(rows.map(r=>r.name)).size!==1061||rows.some(r=>!r.name||sourceYears.some(y=>r.values[y]!==null&&!Number.isFinite(r.values[y]))))throw Error("Invalid MillPay file");
    const totalRecords=d3.sum(rows,r=>sourceYears.filter(y=>r.values[y]!==null).length);
    if(totalRecords!==10949)throw Error("Unexpected source record count");
    for(const year of sourceYears){const valid=rows.filter(r=>r.values[year]!==null);totalByYear.set(year,d3.sum(valid,r=>r.values[year]));countByYear.set(year,valid.length)}
    rows=rows.filter(r=>years.some(y=>r.values[y]!==null));
    selectedIngredient=rows.filter(r=>r.values[initialYear]!==null).slice().sort((a,b)=>d3.descending(a.values[initialYear],b.values[initialYear]))[0].name;
    const yearSel=el("year");yearSel.replaceChildren(...years.slice().reverse().map(y=>new Option(y===partial?String(y)+'*':String(y),y)));yearSel.value=String(initialYear);
    populateIngredients();["year","rankLimit","ingredient","search"].forEach(id=>el(id).disabled=false);
    yearSel.addEventListener("change",e=>changeYear(e.target.value));
    el("rankLimit").addEventListener("change",renderRank);
    el("ingredient").addEventListener("change",e=>chooseIngredient(e.target.value));
    el("search").addEventListener("input",e=>populateIngredients(e.target.value));
    renderSummary();renderTrend();renderRank();renderIngredient();
  } catch(err){console.error("MillPay:",err);el("error").hidden=false;}
})();
