"use strict";
(async function () {
  const el=id=>document.getElementById(id);
  if(typeof d3==="undefined"){el("error").hidden=false;return;}
  const whole=new Intl.NumberFormat("en-US",{maximumFractionDigits:0}),pct=x=>x==null?"Unavailable":(x>0?"+":"")+x.toFixed(1)+"%",millions=x=>x==null?"Unavailable":(x/1e6).toFixed(1)+"M",signed=x=>(x>0?"+":"")+whole.format(x);
  const shown=x=>x==null?"Unavailable":whole.format(x),number=x=>x==null||x===""?null:Number(x);
  const palette=[["#b4ded1","#55a99c","#176c64"],["#ded9e4","#a497b1","#584e70"],["#f0c0cf","#cc729b","#842f63"],["#e1e5ed","#9daac3","#4b648b"]];
  const missingColor="#c4c6bd",volumeLabels=["<0.5M","0.5–<5M","≥5M"],changeLabels=["Falling","Stable","Rising","No prior"],directionLabels=["Below −5%","−5% to +5%","Above +5%","No comparable change"];
  const volClass=d=>d.pounds<500000?0:d.pounds<5000000?1:2;
  const changeClass=d=>d.change==null?3:d.change<-5?0:d.change>5?2:1;
  const cell=d=>d.pounds==null?-1:changeClass(d)*3+volClass(d);
  const color=d=>d.pounds==null?missingColor:palette[changeClass(d)][volClass(d)];
  let year=2024,allow2015Published=false,preferredBasis="published",basis="published",rows=[],ranked=[],byFips=new Map(),total=0,available=0,comparisonAllowed=false,comparisonReason="",selected=null,hovered=null,filter=null,downloadURL=null;
  const tooltip=d3.select("body").append("div").attr("class","tooltip").attr("hidden",true).attr("aria-hidden","true");
  try{
    const [history,geo,sources,statewideReport]=await Promise.all([
      NagleSecurity.csv("data/pesticides/county-pesticide-use-1990-2024.csv",d=>({...d,year:+d.year,archive_pounds:number(d.archive_pounds),archive_apps:number(d.archive_apps),archive_acres:number(d.archive_acres),archive_rows:number(d.archive_rows),archive_blank_pounds:number(d.archive_blank_pounds),published_pounds:number(d.published_pounds),published_prior_pounds:number(d.published_prior_pounds),published_rank:number(d.published_rank),published_apps:number(d.published_apps),published_acres:number(d.published_acres)})),
      d3.json("data/pesticides/ca-counties-2024.geojson"),
      d3.json("data/pesticides/year-sources.json"),
      NagleSecurity.csv("data/pesticides/statewide-total-2015-2024.csv",d=>({year:+d.year,pounds:+d.pounds}))
    ]);
    if(history.length!==35*58||geo.features.length!==58)throw Error("Incomplete annual county dataset");
    const groups=d3.group(history,d=>d.year),geoIDs=new Set(geo.features.map(f=>f.properties.fips));
    if(groups.size!==35||[...groups.values()].some(list=>list.length!==58||new Set(list.map(d=>d.fips)).size!==58||list.some(d=>!geoIDs.has(d.fips))))throw Error("County/year keys did not join");
    if(statewideReport.length!==10||statewideReport.some((d,i)=>d.year!==2015+i||!Number.isFinite(d.pounds)||d.pounds<=0))throw Error('Incomplete statewide annual-report series');
    const years=d3.range(2015,2025).reverse(),publishedYears=new Set(years.filter(y=>groups.get(y).some(d=>d.published_pounds!==null)));
    geo.features.forEach(f=>{
      if(d3.geoArea(f)>2*Math.PI){const polys=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;polys.forEach(poly=>poly.forEach(ring=>ring.reverse()));}
      if(d3.geoArea(f)>0.1)throw Error("Unexpected county geometry "+f.properties.county);
    });
    const projection=d3.geoConicConformal().parallels([34,40.5]).rotate([120,0]).center([0,37.25]).fitExtent([[86,30],[655,699]],geo),path=d3.geoPath(projection),featureByName=new Map(geo.features.map(f=>[f.properties.county,f]));
    function detail(d){
      const panel=el("countyValues");el("countyName").textContent=d?d.county+" County":"California";panel.replaceChildren();
      if(!d){const p=document.createElement("p");
        p.textContent=comparisonAllowed?("Choose a county to explore reported pounds and agricultural activity. "+rows.filter(x=>x.change!=null&&x.change>5).length+" counties rose by more than 5%; "+rows.filter(x=>x.change!=null&&x.change<-5).length+" fell by more than 5%."):"Choose a county to explore "+year+" reported pounds and agricultural activity. "+comparisonReason;
        panel.append(p);return;}
      const p=document.createElement("p");p.className="detail-change";
      p.textContent=d.change==null?(d.pounds==null?"No pound value available":comparisonAllowed?"Prior value unavailable or zero; change not calculated":comparisonReason):(pct(d.change)+" · "+signed(d.difference)+" lb vs. "+(year-1));
      p.style.color=d.change==null?"#4b648b":changeClass(d)===0?"#176c64":changeClass(d)===2?"#842f63":"#584e70";panel.append(p);
      const grid=document.createElement("div");grid.className="detail-grid";
      const entries=[[year+" pounds",shown(d.pounds)],[(year-1)+" pounds",shown(d.prior)],[year+" county rank",d.rank==null?"Unavailable":"#"+d.rank+" of "+available],[year+" ag. applications",shown(d.applications)],["Cumulative treated acres",shown(d.acres)],["Share of "+year+" available total",d.pounds!=null&&total>0?(100*d.pounds/total).toFixed(2)+"%":"Unavailable"]];
      if(basis==="archive")entries.push(["Archive rows",shown(d.archive_rows)],["Rows with blank pounds",shown(d.archive_blank_pounds)]);
      for(const [label,value] of entries){const box=document.createElement("div"),v=document.createElement("strong"),k=document.createElement("span");v.textContent=value;k.textContent=label;box.append(v,k);grid.append(box);}panel.append(grid);
      if(basis==="archive"&&d.archive_flags){const note=document.createElement("p");note.className="fine";note.textContent=d.archive_flags;panel.append(note);}
    }
    function showtip(event,d){if(event.pointerType==="touch")return;tooltip.text("").append("strong").text(d.county+" County");tooltip.append("span").text((d.pounds==null?"No amount available":shown(d.pounds)+" lb in "+year)+(d.change!=null?" · "+pct(d.change):" · No comparable change"));tooltip.attr("hidden",null);const w=tooltip.node().offsetWidth,h=tooltip.node().offsetHeight;tooltip.style("left",Math.max(4,Math.min(innerWidth-w-8,event.clientX+14))+"px").style("top",Math.max(4,Math.min(innerHeight-h-8,event.clientY+14))+"px");}
    function hideTip(){tooltip.attr("hidden",true)}
    function refresh(){const active=hovered||selected;d3.selectAll(".data-mark").classed("dim",d=>filter!==null&&cell(d)!==filter&&d.fips!==selected).classed("active",d=>d.fips===active).attr("aria-pressed",d=>d.fips===selected?"true":"false");d3.select("#legend").selectAll(".swatch").attr("aria-pressed",function(){return +this.dataset.cell===filter?"true":"false"});let count=filter===null?58:rows.filter(d=>cell(d)===filter).length;el("filterCount").textContent=filter===null?"58 counties shown":count+" matching counties";detail(active?byFips.get(active):null);}
    function syncDrill(){if(selected){const d=byFips.get(selected);PurSections.open({year,fips:d.fips,county:d.county});}else{PurSections.close();buildLegend();refresh();}}
    function choose(d){if(!d){selected=null;hovered=null;el("countySelect").value="";refresh();syncDrill();return;}selected=selected===d.fips?null:d.fips;if(selected&&filter!==null&&cell(d)!==filter)filter=null;hovered=null;el("countySelect").value=selected||"";hideTip();refresh();syncDrill();}
    function bind(selection){selection.attr("tabindex",0).attr("role","button").attr("aria-label",d=>d.county+": "+(d.pounds==null?"No pound value":shown(d.pounds)+" pounds")+", "+(d.change==null?"no comparable change":pct(d.change)+" change")).on("pointerenter",(event,d)=>{if(event.pointerType!=="touch"){hovered=d.fips;refresh();showtip(event,d)}}).on("pointermove",showtip).on("pointerleave",()=>{hovered=null;hideTip();refresh()}).on("focus",(_,d)=>{hovered=d.fips;refresh()}).on("blur",()=>{hovered=null;hideTip();refresh()}).on("click",(_,d)=>choose(d)).on("keydown",(event,d)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();choose(d)}else if(event.key==="Escape"){choose(null)}});}
    function buildLegend(){
      const legend=d3.select("#legend");legend.selectAll("*").remove();
      const order=comparisonAllowed?[2,1,0,...(rows.some(d=>d.pounds!==null&&d.change===null)?[3]:[])]:[3];
      for(const row of order){legend.append("span").attr("class","row-label").attr("title",directionLabels[row]).text(comparisonAllowed?changeLabels[row]:"Volume");
        for(let col=0;col<3;col++){const id=row*3+col,count=rows.filter(d=>cell(d)===id).length;legend.append("button").attr("type","button").attr("class","swatch").attr("data-cell",id).attr("aria-label",(comparisonAllowed?changeLabels[row]+", "+directionLabels[row]+", ":"")+volumeLabels[col]+" pounds, "+count+" counties").attr("title",directionLabels[row]+" · "+volumeLabels[col]+" lb").attr("aria-pressed","false").style("background",palette[row][col]).style("color",col===2||(row===2&&col===1)?"white":"#192d32").text(count).on("click",()=>{filter=filter===id?null:id;selected=null;hovered=null;el("countySelect").value="";refresh();syncDrill()});}}
      legend.append("span");volumeLabels.forEach(label=>legend.append("span").attr("class","col-label").text(label));
      const n=rows.filter(d=>d.pounds==null).length;el("noDataKey").hidden=!n;if(n)el("noDataKey").lastChild.textContent=" "+n+" county: no pound value available";
      el("legendAxis").textContent=year+" pounds applied →";
      el("legendNote").textContent=comparisonAllowed?"Change is calculated against "+(year-1)+" on the same data basis. “Stable” means within ±5%, not a statistical test; no prior means change unavailable.":comparisonReason+" Shades represent pounds only.";
      el("mapDescription").textContent=comparisonAllowed?"Hue represents year-over-year change; darker shades indicate more pounds in "+year+".":"No comparable prior year. The map shows pounds in "+year+" only.";
      el("mapType").textContent=comparisonAllowed?"BIVARIATE CHOROPLETH":"VOLUME CHOROPLETH";
      el("mapHeading").textContent=comparisonAllowed?"Two measures, one map.":"Where reported pounds are concentrated.";
    }
    function drawMap(){
      const svg=d3.select("#countyMap");svg.selectAll("*").remove();
      svg.append("text").attr("class","map-sea").attr("x",40).attr("y",510).attr("transform","rotate(-38 40 510)").text("PACIFIC OCEAN");
      const counties=svg.append("g").selectAll("path").data(geo.features).join("path").attr("d",path).attr("fill",f=>color(byFips.get(f.properties.fips))).attr("class","county data-mark").datum(f=>byFips.get(f.properties.fips));bind(counties);
      const annotations=[{name:"Fresno",x:610,y:312},{name:"Kern",x:625,y:426},{name:"Tulare",x:620,y:368},{name:"Monterey",x:49,y:365},{name:"Sacramento",x:48,y:212}],ann=svg.append("g").attr("aria-hidden","true");
      for(const a of annotations){const f=featureByName.get(a.name),d=byFips.get(f.properties.fips),[x,y]=path.centroid(f),left=a.x<370;ann.append("line").attr("class","map-line").attr("x1",x).attr("y1",y).attr("x2",left?a.x+75:a.x-5).attr("y2",a.y+3);ann.append("circle").attr("cx",x).attr("cy",y).attr("r",2.8).attr("fill","#263238");ann.append("text").attr("class","map-label").attr("x",a.x).attr("y",a.y).text(a.name);ann.append("text").attr("class","map-label small").attr("x",a.x).attr("y",a.y+15).text(d.pounds!=null?millions(d.pounds)+" lb":"Unavailable");}
      svg.append("text").attr("x",695).attr("y",40).attr("font-size",13).attr("fill","#5a6b64").attr("text-anchor","middle").text("N");svg.append("path").attr("d","M695 49 l-6 15 6 -4 6 4Z").attr("fill","#5a6b64");
    }
    function drawRank(){
      const top=ranked.filter(d=>d.pounds!==null&&d.pounds>=0).slice(0,10),r=d3.select("#rankChart"),rm={left:112,right:76,top:20,bottom:43},rw=570-rm.left-rm.right,rh=410-rm.top-rm.bottom;r.selectAll("*").remove();
      const rx=d3.scaleLinear().domain([0,d3.max(top,d=>d.pounds)||1]).nice().range([0,rw]),ry=d3.scaleBand().domain(top.map(d=>d.county)).range([0,rh]).padding(.24),rg=r.append("g").attr("transform","translate("+rm.left+","+rm.top+")");
      rg.append("g").attr("class","axis chart-grid").attr("transform","translate(0,"+rh+")").call(d3.axisBottom(rx).ticks(5).tickSize(-rh).tickFormat(x=>x===0?"0":d3.format("~s")(x)));
      const bars=rg.selectAll("rect.bar").data(top).join("rect").attr("class","mark data-mark bar").attr("x",0).attr("y",d=>ry(d.county)).attr("width",d=>Math.max(1,rx(d.pounds))).attr("height",ry.bandwidth()).attr("rx",3).attr("fill",color);bind(bars);
      rg.selectAll(".bar-name").data(top).join("text").attr("class","bar-label").attr("x",-9).attr("y",d=>ry(d.county)+ry.bandwidth()/2).attr("dy",".35em").attr("text-anchor","end").text(d=>d.county);rg.selectAll(".bar-value").data(top).join("text").attr("class","bar-label").attr("x",d=>rx(d.pounds)+5).attr("y",d=>ry(d.county)+ry.bandwidth()/2).attr("dy",".35em").text(d=>millions(d.pounds));
      r.append("text").attr("x",rm.left+rw/2).attr("y",402).attr("text-anchor","middle").attr("font-size",11).attr("fill","#59666a").text("Reported pounds, "+year);
      el("rankDescription").textContent="Ten counties with the largest available amounts in "+year+".";
    }
    function drawScatter(){
      const s=d3.select("#scatterChart");s.selectAll("*").remove();
      const sm={left:60,right:30,top:18,bottom:50},sw=570-sm.left-sm.right,sh=410-sm.top-sm.bottom;
      const data=rows.filter(d=>d.pounds!==null&&d.pounds>0&&(comparisonAllowed?d.change!==null:d.rank!==null));
      const domainX=[10**Math.floor(Math.log10(d3.min(data,d=>d.pounds)||1)),10**Math.ceil(Math.log10(d3.max(data,d=>d.pounds)||10))];
      const sx=d3.scaleLog().domain(domainX).range([0,sw]),sg=s.append("g").attr("transform","translate("+sm.left+","+sm.top+")");
      let sy,yAxis,yValue,yLabel;
      if(comparisonAllowed){
        const low=Math.min(-5,d3.min(data,d=>d.change)??0),high=Math.max(5,d3.max(data,d=>d.change)??0);
        const margin=Math.max(1,(high-low)*.04);
        sy=d3.scaleSymlog().constant(10).domain([low-margin,high+margin]).range([sh,0]);
        const candidates=[-100,-75,-50,-20,-5,0,5,20,50,100,200,400,800,1500,3000,6000,10000,25000,50000,100000,250000,500000,1000000];
        let ticks=candidates.filter(x=>x>=low-margin&&x<=high+margin).filter((x,i,a)=>i===0||Math.abs(sy(x)-sy(a[i-1]))>22||x===0);
        if(ticks.length<3)ticks=sy.ticks(6);
        yAxis=d3.axisLeft(sy).tickValues(ticks).tickFormat(x=>d3.format(".3~s")(x)+"%");yValue=d=>d.change;yLabel="Change from "+(year-1);
        sg.append("rect").attr("x",0).attr("y",sy(5)).attr("width",sw).attr("height",sy(-5)-sy(5)).attr("fill","#e6e2e9");
        sg.append("line").attr("x2",sw).attr("y1",sy(0)).attr("y2",sy(0)).attr("stroke","#8e8997").attr("stroke-dasharray","4 3");
        el("changeHeading").textContent="Volume meets change";el("scatterDescription").textContent="Comparable counties, with change in pounds from "+(year-1)+" shown as a percentage.";
        el("scatterNote").textContent="Log-scaled volume; symmetric log change axis. Large percentage changes can arise from small baselines. "+(58-data.length?58-data.length+" county values omitted because volume or comparable change is unavailable for log plotting.":"");
      }else{
        sy=d3.scaleLinear().domain([available+1,1]).range([sh,0]);yAxis=d3.axisLeft(sy).ticks(6).tickFormat(d3.format("d"));yValue=d=>d.rank;yLabel="County rank (1 = most pounds)";
        el("changeHeading").textContent="County volume and rank";el("scatterDescription").textContent="County rank against reported pounds for "+year+". No comparable prior year.";
        el("scatterNote").textContent="Log-scaled volume; rank among available counties. "+comparisonReason+(58-data.length?" "+(58-data.length)+" county values omitted from log plot.":"");
      }
      sg.append("g").attr("class","axis chart-grid").call(yAxis.tickSize(-sw).tickPadding(6));const powers=d3.range(Math.log10(domainX[0]),Math.log10(domainX[1])+1).filter(Number.isInteger).map(x=>10**x);
      sg.append("g").attr("class","axis").attr("transform","translate(0,"+sh+")").call(d3.axisBottom(sx).tickValues(powers).tickFormat(d3.format("~s")));
      const dots=sg.selectAll("circle").data(data).join("circle").attr("class","mark data-mark").attr("cx",d=>sx(d.pounds)).attr("cy",d=>sy(yValue(d))).attr("r",5.8).attr("fill",color).attr("stroke","#fff").attr("stroke-width",.9);bind(dots);
      s.attr("aria-label",comparisonAllowed?"Scatterplot of "+year+" pounds and percent change from "+(year-1):"Scatterplot of "+year+" pounds and county rank");
      s.append("text").attr("x",sm.left+sw/2).attr("y",400).attr("text-anchor","middle").attr("fill","#59666a").attr("font-size",11).text("Reported pounds, "+year+" (log scale)");s.append("text").attr("transform","translate(13,"+(sm.top+sh/2)+") rotate(-90)").attr("text-anchor","middle").attr("font-size",11).attr("fill","#59666a").text(yLabel);
    }
    function setYear(y){year=y;allow2015Published=false;el("yearSelect").value=String(year);render();}
    function drawStateTrend(){
      const mode=el("stateTrendBasis").value, official=mode==="report", currentBasis=basis;
      const series=official?statewideReport:years.slice().reverse().map(y=>{const rr=groups.get(y),key=currentBasis==="archive"?"archive_pounds":"published_pounds";return {year:y,pounds:d3.sum(rr,r=>r[key]),count:rr.filter(r=>r[key]!=null).length};});
      const svg=d3.select("#stateTrendChart"),W=1050,H=340,m={l:76,r:38,t:30,b:48},w=W-m.l-m.r,h=H-m.t-m.b;svg.selectAll("*").remove();
      const x=d3.scalePoint().domain(series.map(d=>d.year)).range([0,w]).padding(.45),y=d3.scaleLinear().domain([0,d3.max(series,d=>d.pounds)*1.12]).nice().range([h,0]),g=svg.append("g").attr("transform","translate("+m.l+","+m.t+")");
      g.append("g").attr("class","axis chart-grid").call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(v=>v===0?"0":d3.format("~s")(v)));
      g.append("g").attr("class","axis").attr("transform","translate(0,"+h+")").call(d3.axisBottom(x).tickFormat(String));
      g.append("rect").attr("x",x(year)-x.step()*.45).attr("width",x.step()*.9).attr("y",0).attr("height",h).attr("fill","#176d6910");
      g.append("path").datum(series).attr("d",d3.area().x(d=>x(d.year)).y0(h).y1(d=>y(d.pounds))).attr("fill","#176d6915");
      g.append("path").datum(series).attr("d",d3.line().x(d=>x(d.year)).y(d=>y(d.pounds))).attr("fill","none").attr("stroke","#176d69").attr("stroke-width",3.5).attr("stroke-linejoin","round");
      const read=d=>{el("stateTrendReadout").textContent=d.year+" · "+whole.format(d.pounds)+" lb"+(official?" · statewide annual-report total":" · "+d.count+" counties")+(d.year===year?" · selected map year":"");};
      const points=g.selectAll("circle.trend-dot").data(series).join("circle").attr("class","trend-dot").attr("cx",d=>x(d.year)).attr("cy",d=>y(d.pounds)).attr("r",d=>d.year===year?8:5.5).attr("fill",d=>d.year===year?"#176d69":"#fcfaf5").attr("stroke","#176d69").attr("stroke-width",2.4).attr("tabindex",0).attr("role","button").attr("aria-pressed",d=>d.year===year).attr("aria-label",d=>d.year+": "+whole.format(d.pounds)+" pounds. Select map year.").on("pointerenter",(_,d)=>read(d)).on("focus",(_,d)=>read(d)).on("click",(_,d)=>setYear(d.year)).on("keydown",(e,d)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setYear(d.year);}});
      points.append("title").text(d=>d.year+": "+whole.format(d.pounds)+" pounds");
      g.selectAll("text.trend-value").data(series).join("text").attr("class","trend-value").attr("x",d=>x(d.year)).attr("y",d=>y(d.pounds)-13).attr("text-anchor","middle").attr("font-size",13).attr("font-weight",d=>d.year===year?750:500).attr("fill","#33504f").text(d=>millions(d.pounds));
      svg.append("text").attr("x",m.l+w/2).attr("y",H-6).attr("text-anchor","middle").attr("font-size",13).attr("fill","#59666a").text("Calendar year · reported active-ingredient pounds");
      el("stateTrendSubtitle").textContent=official?"DPR statewide reported active-ingredient pounds, 2015–2024, from a single annual-report edition. Select a point to explore that year on the map.":"County sums on the selected "+(currentBasis==="archive"?"public archive disclosure":"published county comparison")+" basis. Select a point to explore that year on the map.";
      const trendSource=el("stateTrendSource");
      if(official){const link=document.createElement("a");link.href="https://www.cdpr.ca.gov/wp-content/uploads/2026/10/2024_pur_annual_report.pdf#page=23";link.textContent="2024 DPR Pesticide Use Annual Report, Table 16";trendSource.replaceChildren("Source: ",link,". The annual report retrospectively revises past years; its statewide totals can differ from separate county comparison editions used above.");}
      else trendSource.textContent='County sums from the atlas data: '+(currentBasis==="archive"?"numeric disclosed pounds only; confidential adjuvant components are omitted.":"annual comparison editions can revise earlier numbers; adjacent values on this line can differ from the same-edition year-over-year comparison.")+' The official annual-report series is available in the trend selector.';
      read(series.find(d=>d.year===year));
    }
    function drawTable(){
      const tbody=d3.select("#countyTable tbody");tbody.selectAll("*").remove();
      const tr=tbody.selectAll("tr").data(ranked).join("tr");
      tr.append("td").append("button").attr("type","button").attr("class","county-link").text(d=>d.county).on("click",(_,d)=>{selected=null;choose(d);el("mapHeading").scrollIntoView({block:"start",behavior:"auto"})});
      [d=>shown(d.prior),d=>shown(d.pounds),d=>pct(d.change),d=>shown(d.applications),d=>shown(d.acres)].forEach(fn=>tr.append("td").text(fn));
      el("priorHeader").textContent=(year-1)+" lb";el("yearHeader").textContent=year+" lb";el("appsHeader").textContent=year+" ag apps";el("acresHeader").textContent=year+" cumulative acres";
      const csv=NagleSecurity.csvFormat(ranked.map(d=>({year,fips:d.fips,county:d.county,data_basis:basis,pounds:d.pounds,prior_year:year-1,prior_pounds:d.prior,change_pct:d.change,ag_applications:d.applications,cumulative_acres:d.acres,rank:d.rank,archive_blank_pounds:basis==="archive"?d.archive_blank_pounds:"",notes:d.change===null?comparisonReason||"County prior unavailable or zero":""})));
      if(downloadURL)URL.revokeObjectURL(downloadURL);downloadURL=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));el("downloadYear").href=downloadURL;el("downloadYear").download="california-pur-"+year+"-"+basis+".csv";
    }
    function render(){
      basis=preferredBasis==="published"&&publishedYears.has(year)&&(year!==2015||allow2015Published)?"published":"archive";
      const src=sources[String(year)],priorGroup=groups.get(year-1),priorLookup=new Map((priorGroup||[]).map(d=>[d.fips,d]));
      comparisonReason=year===1990?"1990 begins the standardized full-use series; no prior year is compared.":basis==="archive"&&year===2003?"DPR changed archive disclosure in 2003 (adjuvant chemical components omitted); change across this break is not comparable.":basis==="published"&&!groups.get(year).some(d=>d.published_prior_pounds!==null)?"No verified prior-year published comparison for this edition.":"";
      comparisonAllowed=comparisonReason==="";
      rows=groups.get(year).map(d=>{
        let pounds=basis==="published"?d.published_pounds:d.archive_pounds,prior=comparisonAllowed?(basis==="published"?d.published_prior_pounds:priorLookup.get(d.fips)?.archive_pounds??null):null;
        const difference=pounds!=null&&prior!=null?pounds-prior:null,change=difference!=null&&prior>0?100*difference/prior:null;
        return {...d,pounds,prior,difference,change,rank:basis==="published"?d.published_rank:null,applications:basis==="published"?d.published_apps:d.archive_apps,acres:basis==="published"?d.published_acres:d.archive_acres};
      });
      ranked=rows.slice().sort((a,b)=>(b.pounds??-Infinity)-(a.pounds??-Infinity)||a.county.localeCompare(b.county));available=rows.filter(d=>d.pounds!==null).length;ranked.forEach((d,i)=>{if(d.pounds!=null&&d.rank===null)d.rank=i+1});byFips=new Map(rows.map(d=>[d.fips,d]));total=d3.sum(rows,d=>d.pounds);
      el("basisSelect").querySelector('option[value="published"]').disabled=!publishedYears.has(year);el("basisSelect").value=basis;
      if(basis==="published"){
        el("basisNote").textContent="DPR "+src.published_edition+" county comparison"+(src.published_edition!==year?" (prior-year "+year+" column)":"")+". Each change uses the prior year from the same report; historical revisions may differ from other editions. "+(src.published_auxiliary?(src.published_auxiliary_count<58?"Application counts and acres withheld for "+(58-src.published_auxiliary_count)+" counties where published pound tables differ.":"Application counts and acres use the matching county totals."):"Application counts and acres are unavailable in the verified published table.");
        if(year===2015)el("basisNote").textContent+=" The verified 2015 published column has no comparable 2014 county column. Switch to public archive to compare 2015 versus 2014.";
        NagleSecurity.setSourceLink(el("selectedSource"),src.published_comparison_url);el("totalScope").textContent="DPR published county-level pounds";
      }else{
        const blanks=d3.sum(rows,d=>d.archive_blank_pounds);
        el("basisNote").textContent=(!publishedYears.has(year)?"No verified DPR published county total edition for "+year+"; showing public archive. ":"")+"Sum of disclosed numeric AI pounds; "+whole.format(blanks)+" blank pound records excluded, not zero. "+(year>=2003?"DPR omits adjuvant chemical components from archives from 2003. ":"")+(comparisonReason||"")+(year===2015?" The 2014 archive is used solely as the comparison baseline; 2015 defaults to this comparable basis. The published 2015 column may still be selected.":"");
        NagleSecurity.setSourceLink(el("selectedSource"),src.archive_url);el("totalScope").textContent="Public archive disclosed numeric AI pounds";
      }
      el("totalLabel").textContent=(available<58?"Available county subtotal":"Reported pounds")+" · "+year;el("stateTotal").textContent=millions(total)+" lb";
      const comparable=rows.filter(d=>d.pounds!==null&&d.prior!==null&&d.prior>0);const pTotal=d3.sum(comparable,d=>d.prior),cTotal=d3.sum(comparable,d=>d.pounds);
      el("changeLabel").textContent="Change from "+(year-1)+(comparable.length>0&&comparable.length<58?" · matched counties":"");
      el("stateChange").textContent=comparable.length&&pTotal>0?pct(100*(cTotal-pTotal)/pTotal):"Unavailable";
      el("stateDiff").textContent=comparable.length&&pTotal>0?signed(cTotal-pTotal)+" lb · "+comparable.length+" comparable counties":comparisonReason||"No comparable prior data";
      el("topShare").textContent=total>0?(100*d3.sum(ranked.slice(0,3),d=>d.pounds)/total).toFixed(1)+"%":"Unavailable";
      el("topShareNote").textContent=ranked.slice(0,3).map(d=>d.county).join(", ")+(available<58?" · available counties":"");
      el("tableNote").textContent="Amounts displayed to whole units. Unavailable is not zero. "+(basis==="archive"?"Auxiliary measures are calculated from unique product-use records; source blank pounds excluded.":"Auxiliary figures are from published county total tables only where pound amounts reconcile.");
      el("countyMap").setAttribute("aria-label","Interactive "+year+" California pesticide use county map, "+(comparisonAllowed?"change and pounds":"pounds only"));
      hovered=null;filter=null;hideTip();buildLegend();drawMap();drawRank();drawScatter();drawStateTrend();drawTable();refresh();syncDrill();
    }
    el("yearSelect").replaceChildren(...years.map(y=>new Option(String(y),String(y))));el("yearSelect").value=String(year);el("yearSelect").disabled=false;el("basisSelect").disabled=false;
    groups.get(2024).slice().sort((a,b)=>a.county.localeCompare(b.county)).forEach(d=>el("countySelect").add(new Option(d.county,d.fips)));
    el("countySelect").addEventListener("change",event=>{const d=byFips.get(event.target.value);if(!d){choose(null);return;}selected=null;choose(d)});
    el("clearFilter").addEventListener("click",()=>{filter=null;choose(null)});
    el("backToState").addEventListener("click",()=>{filter=null;choose(null);el("countySelect").focus()});
    el("yearSelect").addEventListener("change",e=>setYear(+e.target.value));
    el("basisSelect").addEventListener("change",e=>{preferredBasis=e.target.value;allow2015Published=year===2015&&preferredBasis==="published";render()});
    el("stateTrendBasis").addEventListener("change",drawStateTrend);
    render();
  }catch(error){console.error("California pesticide atlas:",error);el("error").hidden=false;}
})();
