"use strict";
(async function () {
  const el = id => document.getElementById(id);
  if(typeof d3==="undefined"){el("error").hidden=false;return;}
  const whole = new Intl.NumberFormat("en-US");
  const pct = x => (x > 0 ? "+" : "") + x.toFixed(1) + "%";
  const millions = x => (x/1e6).toFixed(1) + "M";
  const signed = x => (x>0?"+":"") + whole.format(x);
  const palette = [
    ["#b4ded1","#55a99c","#176c64"],
    ["#ded9e4","#a497b1","#584e70"],
    ["#f0c0cf","#cc729b","#842f63"]
  ];
  const volumeLabels=["<0.5M","0.5–<5M","≥5M"];
  const changeLabels=["Falling","Stable","Rising"];
  const directionLabels=["Below −5%","−5% to +5%","Above +5%"];
  const volClass=d=>d.p2024<500000?0:d.p2024<5000000?1:2;
  const changeClass=d=>d.change<-5?0:d.change>5?2:1;
  const cell=d=>changeClass(d)*3+volClass(d);
  const color=d=>palette[changeClass(d)][volClass(d)];
  let selected=null, hovered=null, filter=null;
  const tooltip=d3.select("body").append("div").attr("class","tooltip").attr("hidden",true).attr("aria-hidden","true");
  const dataPath="data/pesticides/county-pesticide-use-2023-2024.csv";
  const geoPath="data/pesticides/ca-counties-2024.geojson";
  try {
    const [rows,geo]=await Promise.all([d3.csv(dataPath,d=>({...d,p2023:+d.p2023,p2024:+d.p2024,rank2023:+d.rank2023,rank2024:+d.rank2024,applications:+d.applications,acres:+d.acres,change:100*(+d.p2024-+d.p2023)/+d.p2023,difference:+d.p2024-+d.p2023})),d3.json(geoPath)]);
    if(rows.length!==58||geo.features.length!==58)throw new Error("Expected 58 counties");
    const byFips=new Map(rows.map(d=>[d.fips,d]));
    if(byFips.size!==58 || rows.some(d=>!Number.isFinite(d.change)||d.p2023<=0||d.p2024<0) || geo.features.some(f=>!byFips.has(f.properties.fips)))throw new Error("County data did not join");
    const ranked=rows.slice().sort((a,b)=>b.p2024-a.p2024);
    const total23=d3.sum(rows,d=>d.p2023),total24=d3.sum(rows,d=>d.p2024);
    el("stateTotal").textContent=millions(total24)+" lb";
    el("stateChange").textContent=pct(100*(total24-total23)/total23);
    el("stateDiff").textContent=signed(total24-total23)+" lb vs. 2023";
    el("topShare").textContent=(100*d3.sum(ranked.slice(0,3),d=>d.p2024)/total24).toFixed(1)+"%";
    el("topShareNote").textContent=ranked.slice(0,3).map(d=>d.county).join(", ");
    function detail(d){
      const panel=el("countyValues");
      el("countyName").textContent=d?d.county+" County":"California";
      panel.replaceChildren();
      if(!d){
        const p=document.createElement("p");
        p.textContent="Choose any county to compare pounds, rank and agricultural activity. "+rows.filter(x=>x.change>5).length+" counties rose by more than 5%; "+rows.filter(x=>x.change<-5).length+" fell by more than 5%.";
        panel.append(p);return;
      }
      const p=document.createElement("p");p.className="detail-change";p.textContent=pct(d.change)+" · "+signed(d.difference)+" lb vs. 2023";p.style.color=changeClass(d)===0?"#176c64":changeClass(d)===2?"#842f63":"#584e70";panel.append(p);
      const grid=document.createElement("div");grid.className="detail-grid";
      for(const [label,value] of [["2024 pounds",whole.format(d.p2024)],["2023 pounds",whole.format(d.p2023)],["2024 statewide rank","#"+d.rank2024+" of 58"],["2024 ag. applications",whole.format(d.applications)],["Cumulative treated acres",whole.format(d.acres)],["Share of 2024 total",(100*d.p2024/total24).toFixed(2)+"%"]]){
        const box=document.createElement("div"),v=document.createElement("strong"),k=document.createElement("span");
        v.textContent=value;k.textContent=label;box.append(v,k);grid.append(box);
      } panel.append(grid);
    }
    function showtip(event,d){
      if(event.pointerType==="touch")return;
      tooltip.html("").append("strong").text(d.county+" County");
      tooltip.append("span").text(whole.format(d.p2024)+" lb in 2024 · "+pct(d.change));
      tooltip.attr("hidden",null);
      const w=tooltip.node().offsetWidth,h=tooltip.node().offsetHeight;
      tooltip.style("left",Math.max(4,Math.min(window.innerWidth-w-8,event.clientX+14))+"px").style("top",Math.max(4,Math.min(window.innerHeight-h-8,event.clientY+14))+"px");
    }
    function hideTip(){tooltip.attr("hidden",true)}
    function refresh(){
      const active=hovered||selected;
      d3.selectAll(".data-mark").classed("dim",d=>filter!==null&&cell(d)!==filter&&d.fips!==selected).classed("active",d=>d.fips===active).attr("aria-pressed",d=>d.fips===selected?"true":"false");
      d3.selectAll(".swatch").attr("aria-pressed",function(){return +this.dataset.cell===filter?"true":"false"});
      let count=filter===null?58:rows.filter(d=>cell(d)===filter).length;
      el("filterCount").textContent=filter===null?"58 counties shown":count+" matching counties";
      detail(active?byFips.get(active):null);
    }
    function choose(d){
      if(!d){selected=null;hovered=null;el("countySelect").value="";refresh();return;}
      selected=selected===d.fips?null:d.fips;
      if(selected&&filter!==null&&cell(d)!==filter)filter=null;
      hovered=null;el("countySelect").value=selected||"";hideTip();refresh();
    }
    function bind(selection){
      selection.attr("tabindex",0).attr("role","button").attr("aria-label",d=>d.county+": "+whole.format(d.p2024)+" pounds, "+pct(d.change)+" change")
      .on("pointerenter",(event,d)=>{if(event.pointerType!=="touch"){hovered=d.fips;refresh();showtip(event,d)}})
      .on("pointermove",showtip)
      .on("pointerleave",()=>{hovered=null;hideTip();refresh()})
      .on("focus",(_,d)=>{hovered=d.fips;refresh()}).on("blur",()=>{hovered=null;hideTip();refresh()})
      .on("click",(_,d)=>choose(d)).on("keydown",(event,d)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();choose(d)}else if(event.key==="Escape"){selected=null;hovered=null;el("countySelect").value="";refresh()}});
    }
    const legend=d3.select("#legend");
    for(let row=2;row>=0;row--){
      legend.append("span").attr("class","row-label").attr("title",directionLabels[row]).text(changeLabels[row]);
      for(let col=0;col<3;col++){
        const id=row*3+col,count=rows.filter(d=>cell(d)===id).length;
        legend.append("button").attr("type","button").attr("class","swatch").attr("data-cell",id).attr("aria-label",changeLabels[row]+", "+directionLabels[row]+", "+volumeLabels[col]+" pounds, "+count+" counties").attr("title",changeLabels[row]+" · "+directionLabels[row]+" · "+volumeLabels[col]+" lb").attr("aria-pressed","false").style("background",palette[row][col]).style("color",col===2||(row===2&&col===1)?"white":"#192d32").text(count).on("click",()=>{filter=filter===id?null:id;selected=null;hovered=null;el("countySelect").value="";refresh()});
      }
    }
    legend.append("span");
    volumeLabels.forEach(label=>legend.append("span").attr("class","col-label").text(label));
    el("clearFilter").addEventListener("click",()=>{filter=null;selected=null;hovered=null;el("countySelect").value="";refresh()});
    rows.slice().sort((a,b)=>a.county.localeCompare(b.county)).forEach(d=>el("countySelect").add(new Option(d.county,d.fips)));
    el("countySelect").addEventListener("change",event=>{const d=byFips.get(event.target.value);if(!d){choose(null);return}selected=null;choose(d)});
    // D3's spherical winding convention requires the smaller side of each county.
    // Census shapefile polygons are clockwise; reverse any exceptional geometry.
    geo.features.forEach(f=>{
      if(d3.geoArea(f)>2*Math.PI){
        const polys=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;
        polys.forEach(poly=>poly.forEach(ring=>ring.reverse()));
      }
      if(d3.geoArea(f)>0.1)throw new Error("Unexpected county geometry "+f.properties.county);
    });
    const svg=d3.select("#countyMap");
    const projection=d3.geoConicConformal().parallels([34,40.5]).rotate([120,0]).center([0,37.25]).fitExtent([[86,30],[655,699]],geo);
    const path=d3.geoPath(projection);
    svg.append("text").attr("class","map-sea").attr("x",40).attr("y",510).attr("transform","rotate(-38 40 510)").text("PACIFIC OCEAN");
    const counties=svg.append("g").selectAll("path").data(geo.features).join("path").attr("d",path).attr("fill",f=>color(byFips.get(f.properties.fips))).attr("class","county data-mark").datum(f=>byFips.get(f.properties.fips));
    bind(counties);
    const featureByName=new Map(geo.features.map(f=>[f.properties.county,f]));
    const annotations=[{name:"Fresno",x:610,y:312},{name:"Kern",x:625,y:426},{name:"Tulare",x:620,y:368},{name:"Monterey",x:49,y:365},{name:"Sacramento",x:48,y:212}];
    const ann=svg.append("g").attr("aria-hidden","true");
    annotations.forEach(a=>{
      const f=featureByName.get(a.name),d=byFips.get(f.properties.fips),[x,y]=path.centroid(f),left=a.x<370;
      ann.append("line").attr("class","map-line").attr("x1",x).attr("y1",y).attr("x2",left?a.x+75:a.x-5).attr("y2",a.y+3);
      ann.append("circle").attr("cx",x).attr("cy",y).attr("r",2.8).attr("fill","#263238");
      ann.append("text").attr("class","map-label").attr("x",a.x).attr("y",a.y).text(a.name);
      ann.append("text").attr("class","map-label small").attr("x",a.x).attr("y",a.y+15).text(millions(d.p2024)+" lb");
    });
    svg.append("text").attr("x",695).attr("y",40).attr("font-size",13).attr("fill","#5a6b64").attr("text-anchor","middle").text("N");
    svg.append("path").attr("d","M695 49 l-6 15 6 -4 6 4Z").attr("fill","#5a6b64");
    // Ranked volume bars
    const top=ranked.slice(0,10),r=d3.select("#rankChart"),rm={left:112,right:76,top:20,bottom:43},rw=570-rm.left-rm.right,rh=410-rm.top-rm.bottom;
    const rx=d3.scaleLinear().domain([0,d3.max(top,d=>d.p2024)]).nice().range([0,rw]);
    const ry=d3.scaleBand().domain(top.map(d=>d.county)).range([0,rh]).padding(.24);
    const rg=r.append("g").attr("transform","translate("+rm.left+","+rm.top+")");
    rg.append("g").attr("class","axis chart-grid").attr("transform","translate(0,"+rh+")").call(d3.axisBottom(rx).ticks(5).tickSize(-rh).tickFormat(x=>x===0?"0":x/1e6+"M"));
    const bars=rg.selectAll("rect.bar").data(top).join("rect").attr("class","mark data-mark bar").attr("x",0).attr("y",d=>ry(d.county)).attr("width",d=>rx(d.p2024)).attr("height",ry.bandwidth()).attr("rx",3).attr("fill",color);
    bind(bars);
    rg.selectAll(".bar-name").data(top).join("text").attr("class","bar-label").attr("x",-9).attr("y",d=>ry(d.county)+ry.bandwidth()/2).attr("dy",".35em").attr("text-anchor","end").text(d=>d.county);
    rg.selectAll(".bar-value").data(top).join("text").attr("class","bar-label").attr("x",d=>rx(d.p2024)+5).attr("y",d=>ry(d.county)+ry.bandwidth()/2).attr("dy",".35em").text(d=>millions(d.p2024));
    r.append("text").attr("x",rm.left+rw/2).attr("y",402).attr("text-anchor","middle").attr("font-size",11).attr("fill","#59666a").text("Reported pounds, 2024");
    // Linked scatter with logarithmic scales; no clipping of outliers.
    const s=d3.select("#scatterChart"),sm={left:60,right:30,top:18,bottom:50},sw=570-sm.left-sm.right,sh=410-sm.top-sm.bottom;
    const sx=d3.scaleLog().domain([1000,30000000]).range([0,sw]);
    const sy=d3.scaleSymlog().constant(10).domain([-60,500]).range([sh,0]);
    const sg=s.append("g").attr("transform","translate("+sm.left+","+sm.top+")");
    sg.append("rect").attr("x",0).attr("y",sy(5)).attr("width",sw).attr("height",sy(-5)-sy(5)).attr("fill","#e6e2e9");
    sg.append("g").attr("class","axis chart-grid").call(d3.axisLeft(sy).tickValues([-50,-20,-5,0,5,20,50,100,200,400]).tickFormat(x=>x+"%").tickSize(-sw));
    sg.append("g").attr("class","axis").attr("transform","translate(0,"+sh+")").call(d3.axisBottom(sx).tickValues([1000,10000,100000,1000000,10000000]).tickFormat(x=>x>=1e6?x/1e6+"M":x/1000+"k"));
    sg.append("line").attr("x2",sw).attr("y1",sy(0)).attr("y2",sy(0)).attr("stroke","#8e8997").attr("stroke-dasharray","4 3");
    const dots=sg.selectAll("circle").data(rows).join("circle").attr("class","mark data-mark").attr("cx",d=>sx(d.p2024)).attr("cy",d=>sy(d.change)).attr("r",5.8).attr("fill",color).attr("stroke","#fff").attr("stroke-width",.9);
    bind(dots);
    s.append("text").attr("x",sm.left+sw/2).attr("y",400).attr("text-anchor","middle").attr("fill","#59666a").attr("font-size",11).text("Reported pounds, 2024 (log scale)");
    s.append("text").attr("transform","translate(13,"+(sm.top+sh/2)+") rotate(-90)").attr("text-anchor","middle").attr("font-size",11).attr("fill","#59666a").text("Change from 2023");
    const tbody=d3.select("#countyTable tbody");
    const tr=tbody.selectAll("tr").data(ranked).join("tr");
    tr.append("td").append("button").attr("type","button").attr("class","county-link").text(d=>d.county).on("click",(_,d)=>{selected=null;choose(d);el("mapHeading").scrollIntoView({block:"start",behavior:"auto"})});
    [d=>whole.format(d.p2023),d=>whole.format(d.p2024),d=>pct(d.change),d=>whole.format(d.applications),d=>whole.format(d.acres)].forEach(fn=>tr.append("td").text(fn));
    refresh();
  } catch(error) {
    console.error("California pesticide atlas:",error);
    el("error").hidden=false;
  }
})();