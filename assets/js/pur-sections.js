"use strict";
window.PurSections=(()=>{
  const el=id=>document.getElementById(id), fmt=new Intl.NumberFormat("en-US",{maximumFractionDigits:2}), palette=[["#b4ded1","#55a99c","#176c64"],["#ded9e4","#a497b1","#584e70"],["#f0c0cf","#cc729b","#842f63"],["#e1e5ed","#9daac3","#4b648b"]];
  const volume=["<100","100–<1k","≥1k"], changes=["Falling","Stable","Rising","No prior"];
  const label=n=>n===null?"No numeric disclosed pounds":fmt.format(n)+" lb";
  let mapView=null, mapCounty=null, viewTransform=null;
  let token=0, active=null, current=null, prior=null, geo=null, selectedAI="", filter=null, marks=null, records=[], cachedGeo=new Map(), cachedYear=new Map(), indexPromise=null;
  function memo(cache,key,request){
    if(!cache.has(key)){
      const p=request().catch(e=>{cache.delete(key);throw e});
      cache.set(key,p);
      if(cache.size>10)cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  }
  async function uncompress(path){
    const response=await fetch(path);
    if(!response.ok)throw Error("Section data unavailable");
    const stream=response.body.pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).json();
  }
  function countyCode(fips){
    if(!/^06\d{3}$/.test(fips))throw Error("Invalid county");
    const f=Number(fips.slice(2));
    if(f<1||f>115||f%2!==1)throw Error("Invalid county");
    return String((f+1)/2).padStart(2,"0");
  }
  const tip=d3.select("body").append("div").attr("class","tooltip").attr("hidden",true).attr("aria-hidden","true");
  function hideTip(){tip.attr("hidden",true);}
  function showTip(event,d){
    if(event.pointerType==="touch")return;
    tip.text("").append("strong").text(d.feature.id);
    tip.append("span").text(active.year+": "+label(d.pounds)+(d.change===null?" · No comparable change":" · "+(d.change>0?"+":"")+d.change.toFixed(1)+"%"));
    tip.attr("hidden",null);
    const box=tip.node();
    tip.style("left",Math.max(4,Math.min(innerWidth-box.offsetWidth-8,event.clientX+14))+"px").style("top",Math.max(4,Math.min(innerHeight-box.offsetHeight-8,event.clientY+14))+"px");
  }
  function visible(isOpen){
    for(const name of ["sectionControls","sectionToolbar","sectionMap","sectionReadout","sectionMapTools","sectionAttribution"])el(name).toggleAttribute("hidden",!isOpen);
    el("countyLegend").hidden=isOpen;el("countyMap").toggleAttribute("hidden",isOpen);
    el("mapHelp").textContent=isOpen?"Hover or tap a section for details. Drag to pan; pinch or Ctrl+scroll to zoom, or use the buttons. Fit county restores the original view.":"Hover for county details. Click, tap or select a county to explore its COMTRS sections.";
  }
  function disposeMap(reset){
    if(mapView){viewTransform=mapView.transform();mapView.destroy();mapView=null;}
    if(reset){mapCounty=null;viewTransform=null;}
    for(const id of ["sectionZoomIn","sectionZoomOut","sectionZoomFit"])el(id).disabled=true;
    el("sectionBasemapStatus").textContent="";
  }
  function close(){disposeMap(true);hideTip();token++;active=null;current=null;prior=null;geo=null;marks=null;records=[];filter=null;selectedAI="";visible(false);}
  async function open(q){
    const same=active&&active.fips===q.fips&&active.year===q.year;
    if(same){
      visible(true);
      el("mapHeading").textContent=q.county+" County · pesticide use by section";
      el("mapDescription").textContent="Detailed agricultural use from the public archive. Section colors compare disclosed pounds with "+(q.year-1)+".";
      el("mapType").textContent="COMTRS CHOROPLETH";
      return;
    }
    const prev=active, id=++token;disposeMap(!prev||prev.fips!==q.fips);active=q;filter=null;hideTip();
    if(!prev||prev.fips!==q.fips)selectedAI="";
    visible(true);
    el("mapHeading").textContent=q.county+" County · pesticide use by section";
    el("mapDescription").textContent="Detailed agricultural use from the public archive. Section colors compare disclosed pounds with "+(q.year-1)+".";
    el("mapType").textContent="COMTRS CHOROPLETH";
    el("sectionMapTitle").textContent=q.county+" County · "+q.year;
    el("sectionLegendAxis").textContent=q.year+" disclosed pounds →";
    el("sectionLegend").replaceChildren();el("sectionCount").textContent="Loading section data…";
    el("ingredientSelect").disabled=true;el("sectionSelect").disabled=true;el("sectionCoverage").textContent="";
    el("ingredientNote").textContent="Loading public archive chemicals.";
    el("sectionReadout").textContent="Loading DPR section boundaries and annual data…";
    d3.select("#sectionMap").selectAll("*").remove();
    try{
      if(!Number.isInteger(q.year)||q.year<2015||q.year>2024)throw Error("Unsupported report year");
      const county=countyCode(q.fips), base="data/pesticides/sections/"+county+"/";
      if(!indexPromise)indexPromise=d3.json("data/pesticides/sections/index.json").catch(e=>{indexPromise=null;throw e});
      const index=await indexPromise;
      function load(y){const name=index[county]?.[y];if(!/^years-20\d{2}-20\d{2}\.json\.gz$/.test(name??""))throw Error("Invalid section data index");return memo(cachedYear,county+":"+name,()=>uncompress(base+name)).then(pack=>pack[y]);}
      const [g,c,p]=await Promise.all([memo(cachedGeo,county,()=>uncompress(base+"geometry.json.gz")),load(q.year),load(q.year-1)]);
      if(id!==token)return;
      if(!g.features?.length||c.county!==county||p.county!==county||c.year!==q.year||p.year!==q.year-1)throw Error("Unexpected section data");
      geo=g;current=c;prior=p;
      const choices=[new Option("All active ingredients",""),...c.chemicals.slice().sort((a,b)=>a[1].localeCompare(b[1])||a[0]-b[0]).map(([code,name])=>new Option(name+" ("+code+")",String(code)))];
      const select=el("ingredientSelect");select.replaceChildren(...choices);
      if(!choices.some(o=>o.value===selectedAI))selectedAI="";
      select.value=selectedAI;select.disabled=false;
      draw();
    }catch(e){
      if(id!==token)return;
      console.error("Section map:",e);el("sectionCount").textContent="Section data could not be loaded.";
      el("sectionReadout").textContent="The county summary remains available. Try another county or use Back to California.";
      el("ingredientNote").textContent="Section records are unavailable for this selection.";
      active=null;
    }
  }
  // A missing record is not a measured zero. Blank-only records retain null;
  // mixed numeric/blank values contain only disclosed numeric pounds.
  function aggregate(yearData){
    const map=new Map();
    for(const [index,chem,pounds,blank] of yearData.values){
      if(selectedAI!==""&&String(chem)!==selectedAI)continue;
      if(!Number.isInteger(index)||index<0||index>=geo.features.length)throw Error("Invalid section index");
      let v=map.get(index);if(!v){v={pounds:null,blank:0};map.set(index,v);}
      if(pounds!==null)v.pounds=(v.pounds??0)+pounds;
      v.blank+=blank;
    }
    return map;
  }
  function cell(d){if(d.pounds===null)return -1;const v=d.pounds<100?0:d.pounds<1000?1:2,r=d.change===null?3:d.change<-5?0:d.change>5?2:1;return r*3+v;}
  function color(d){const i=cell(d);return i<0?"#c4c6bd":palette[Math.floor(i/3)][i%3];}
  function updateFilter(){
    marks?.classed("dim",d=>filter!==null&&cell(d)!==filter);
    d3.select("#sectionLegend").selectAll("button").attr("aria-pressed",function(){return +this.dataset.cell===filter});
    const mapped=records.filter(d=>d.pounds!==null).length;
    el("sectionCount").textContent=filter===null?mapped.toLocaleString()+" sections with disclosed pounds · "+records.length.toLocaleString()+" sections mapped":records.filter(d=>cell(d)===filter).length.toLocaleString()+" matching sections";
  }
  function legend(){
    const l=d3.select("#sectionLegend");l.selectAll("*").remove();
    for(const r of [2,1,0,3]){
      l.append("span").attr("class","row-label").text(changes[r]);
      for(let c=0;c<3;c++){const k=r*3+c,n=records.filter(d=>cell(d)===k).length;
        l.append("button").attr("type","button").attr("class","swatch").attr("data-cell",k).attr("aria-label",changes[r]+", "+volume[c]+" pounds, "+n+" sections").attr("aria-pressed","false").style("background",palette[r][c]).style("color",c===2||(r===2&&c===1)?"white":"#192d32").text(n).on("click",()=>{filter=filter===k?null:k;updateFilter()});
      }
    }
    l.append("span");volume.forEach(v=>l.append("span").attr("class","col-label").text(v));
  }
  function read(d){
    el("sectionReadout").textContent=d.feature.id+" · "+active.year+": "+label(d.pounds)+" · "+(active.year-1)+": "+label(d.prior)+(d.change===null?" · No comparable change":" · "+(d.change>0?"+":"")+d.change.toFixed(1)+"%")+(d.blank?" · "+d.blank.toLocaleString()+" blank-pound record(s) excluded":"");
  }
  function draw(){
    hideTip();const a=aggregate(current),b=aggregate(prior);
    const svg=d3.select("#sectionMap");
    if(!mapView){
      svg.selectAll("*").remove();
      mapView=PurBasemap.create(svg,geo,{
        mode:el("basemapSelect").value,initial:mapCounty===active.fips?viewTransform:null,
        changed:(k,max)=>{hideTip();el("sectionZoomValue").textContent=(Math.round(k*10)/10)+"×";el("sectionZoomIn").disabled=k>=max-.001;el("sectionZoomOut").disabled=k<=.751;el("sectionZoomFit").disabled=false;},
        loading:text=>{el("sectionBasemapStatus").textContent=text?text+" ":"";}
      });
      mapCounty=active.fips;
    }
    records=mapView.geo.features.map((feature,i)=>{
      const x=a.get(i),y=b.get(i),pounds=x?.pounds??null,p=y?.pounds??null;
      return {feature,pounds,prior:p,blank:x?.blank??0,change:pounds!==null&&p!==null&&p>0?100*(pounds-p)/p:null};
    });
    marks=mapView.layer.selectAll("path").data(records,d=>d.feature.id).join("path").attr("class","pur-section").attr("d",d=>mapView.path(d.feature)).attr("fill",color).on("pointerenter",(e,d)=>{read(d);showTip(e,d)}).on("pointermove",showTip).on("pointerleave",hideTip).on("click",(_,d)=>read(d));
    setOpacity();
    const title=selectedAI===""?"All active ingredients":current.chemicals.find(x=>String(x[0])===selectedAI)?.[1]??"Selected ingredient";
    const values=records.filter(d=>d.pounds!==null);
    const subtotal=d3.sum(values,d=>d.pounds);
    el("sectionMap").setAttribute("aria-label",active.county+" County COMTRS map, "+active.year+", "+title+". Drag to pan, Control plus scroll or zoom buttons to zoom. Arrow keys pan and plus or minus zoom.");
    el("sectionReadout").textContent=title+" · "+fmt.format(subtotal)+" disclosed lb across "+values.length.toLocaleString()+" sections. Select a section to read its values.";
    const sectionSelect=el("sectionSelect");sectionSelect.replaceChildren(new Option("Choose a COMTRS section",""),...values.map(d=>new Option(d.feature.id,d.feature.id)));
    sectionSelect.disabled=values.length===0;
    el("ingredientNote").textContent=(values.length?"":"No locatable numeric section-pound records for this ingredient. ")+ "Public archive agricultural records only. County-only, unmatched and blank quantities are not mapped as measured pounds. County summary above remains on its selected basis.";
    el("sectionCoverage").textContent="All ingredients: "+fmt.format(current.mappedPounds)+" lb mapped; "+fmt.format(current.unmappedAgPounds)+" disclosed agricultural lb could not be assigned a section or chemical.";
    legend();updateFilter();
  }
  function setOpacity(){
    const value=Number(el("overlayOpacity").value)/100;el("opacityValue").textContent=Math.round(value*100)+"%";
    marks?.attr("fill-opacity",d=>d.pounds===null?value*(el("basemapSelect").value==="none"?.85:.15):value)
      .attr("stroke-opacity",value===0?0:Math.max(.25,value)).classed("no-disclosed",d=>d.pounds===null);
  }
  el("basemapSelect").addEventListener("change",()=>{mapView?.mode(el("basemapSelect").value);setOpacity();});
  el("overlayOpacity").addEventListener("input",setOpacity);
  el("sectionZoomIn").addEventListener("click",()=>mapView?.scale(2));
  el("sectionZoomOut").addEventListener("click",()=>mapView?.scale(.5));
  el("sectionZoomFit").addEventListener("click",()=>mapView?.fit());
  el("sectionMap").addEventListener("keydown",e=>{
    if(!mapView)return;
    const dirs={ArrowLeft:[100,0],ArrowRight:[-100,0],ArrowUp:[0,100],ArrowDown:[0,-100]};
    if(Object.hasOwn(dirs,e.key)){e.preventDefault();mapView.pan(...dirs[e.key]);}
    else if(["+","=","-","0"].includes(e.key)){e.preventDefault();if(e.key==="0")mapView.fit();else mapView.scale(e.key==="-"?.5:2);}
  });
  el("ingredientSelect").addEventListener("change",e=>{selectedAI=e.target.value;filter=null;if(current&&geo&&active)draw();});
  el("clearSectionFilter").addEventListener("click",()=>{filter=null;updateFilter()});
  el("sectionSelect").addEventListener("change",e=>{const d=records.find(r=>r.feature.id===e.target.value);if(d){read(d);marks.classed("section-active",r=>r===d);mapView?.fit(d.feature);}});
  return {open,close};
})();
