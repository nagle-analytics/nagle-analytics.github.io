'use strict';
(() => {
const $=id=>document.getElementById(id);
const fmt=d3.format(','), percent=(a,b)=>b?d3.format('.1f')(100*a/b)+'%':'—';
const state={year:2024,county:'Statewide',chemical:'*'};
let rows,meta,geo,index,chemNames,gwMap;
const zero={valid:0,detected:0,trace:0,preliminary:0,excluded:0,wells_tested:0,wells_detected:0};
const get=(y,c,h)=>index.get(y+'|'+c+'|'+h)||zero;
const name=h=>h==='*'?'All chemicals':(chemNames.get(h)||h);
const getv=(d,m)=>m==='wells'?d.wells_tested:m==='wellDet'?d.wells_detected:m==='wellRate'?(d.wells_tested?100*d.wells_detected/d.wells_tested:null):m==='resultRate'?(d.valid?100*d.detected/d.valid:null):d[m];
const labels={wells:'Unique wells tested',wellDet:'Wells detected',wellRate:'Wells detected (%)',resultRate:'Result detection (%)',valid:'Valid analysis records',detected:'Detected results',gwpa:'Designated GWPA sections'};
const num=(v,m)=>v==null?'Unavailable':m.endsWith('Rate')?d3.format('.1f')(v)+'%':fmt(Math.round(v));
function fillSelect(id,values,format=x=>x){const el=$(id);el.replaceChildren();for(const v of values){const o=document.createElement('option');o.value=v;o.textContent=format(v);el.append(o)}}
function note(id,t){$(id).textContent=t}
function clickFocus(sel,handler,read){sel.attr('tabindex',0).attr('role','button').on('click',(_,d)=>handler(d)).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();handler(d)}}).on('pointerenter focus',(_,d)=>read(d));}
function details(d){return fmt(d.valid)+' valid results · '+fmt(d.detected)+' detected ('+percent(d.detected,d.valid)+') · '+fmt(d.wells_tested)+' wells tested · '+fmt(d.wells_detected)+' wells detected ('+percent(d.wells_detected,d.wells_tested)+')'}
function textLabel(svg,x,y,t,anchor='start'){return svg.append('text').attr('x',x).attr('y',y).attr('text-anchor',anchor).attr('font-weight',700).text(t)}
function legend(id,items){const el=$(id);el.replaceChildren();for(const [color,label] of items){const s=document.createElement('span');const i=document.createElement('i');i.className='swatch';i.style.background=color;s.append(i,document.createTextNode(label));el.append(s)}}
function setFilter(key,val){state[key]=val;$(key).value=val;render()}
function renderMetrics(){const d=get(state.year,state.county,state.chemical);note('scope',state.year+' · '+state.county+' · '+name(state.chemical));note('valid',fmt(d.valid));note('wells',fmt(d.wells_tested));note('wellDet',fmt(d.wells_detected));note('wellRate',percent(d.wells_detected,d.wells_tested)+' of wells tested');note('resultRate',percent(d.detected,d.valid));note('resultCount',fmt(d.detected)+' of '+fmt(d.valid)+' valid records');note('flags',fmt(d.trace)+' trace records among detections · '+fmt(d.preliminary)+' preliminary records among valid results · '+fmt(d.excluded)+' excluded/contradictory records. No valid observations are distinct from zero detections.')}
function renderMap(){const svg=d3.select('#map');svg.selectAll('*').remove();const mode=$('mapMode').value;
 const data=geo.features.map(f=>{const county=f.properties.county,d=get(state.year,county,state.chemical);return {f,county,d,v:mode==='gwpa'?(gwMap.get(county)||0):d.valid?getv(d,mode):null}});
 const vals=data.map(d=>d.v).filter(v=>v!=null), max=Math.max(1,d3.max(vals)||0);
 const color=d3.scaleSequential(d3.interpolateRgb("#efe9dc","#665a42")).domain([0,max]);
 const path=d3.geoPath(d3.geoConicConformal().parallels([34,40.5]).rotate([120,0]).center([0,37.25]).fitExtent([[18,10],[503,475]],geo));
 const marks=svg.selectAll('path').data(data).join('path').attr('d',d=>path(d.f)).attr('fill',d=>d.v==null?'#d8d9d3':color(d.v)).attr('stroke',d=>d.county===state.county?'#242f35':'#fcfaf5').attr('stroke-width',d=>d.county===state.county?2.8:.75).attr('aria-label',d=>d.county+', '+labels[mode]+': '+num(d.v,mode));
 marks.append('title').text(d=>d.county+': '+num(d.v,mode));
 clickFocus(marks,d=>setFilter('county',d.county),d=>note('mapRead',mode==='gwpa'?d.county+' · '+fmt(d.v)+' designated sections (GIS snapshot)':d.county+' · '+details(d.d)));
 legend('mapLegend',[[color(0),'0'],[color(max*.5),num(max*.5,mode)],[color(max),num(max,mode)],...(mode==='gwpa'?[]:[['#d8d9d3','No valid records']])]);
 if(mode==='gwpa')note('mapRead','GWPA designations are independent of selected sample year and chemical.');
 else note('mapRead',state.county+' · '+details(get(state.year,state.county,state.chemical)));
}
function renderTrend(){const svg=d3.select('#annual');svg.selectAll('*').remove();const m=$('trendMode').value, data=meta.years.map(y=>({year:y,d:get(y,state.county,state.chemical)}));
 const rates=m.endsWith('Rate'), W=690,H=415,P={l:65,r:18,t:32,b:50}, x=d3.scaleBand().domain(meta.years).range([P.l,W-P.r]).padding(.22);
 const max=rates?Math.max(1,d3.max(data,a=>getv(a.d,m))||0):Math.max(1,d3.max(data,a=>getv(a.d,m))||0);
 const y=d3.scaleLinear().domain([0,max]).nice().range([H-P.b,P.t]);
 svg.append('g').attr('class','grid').attr('transform','translate('+P.l+',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(W-P.l-P.r)).tickFormat(''));
 svg.append('g').attr('class','axis').attr('transform','translate('+P.l+',0)').call(d3.axisLeft(y).ticks(5).tickFormat(v=>rates?d3.format('.0f')(v)+'%':d3.format('~s')(v)));
 svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-P.b)+')').call(d3.axisBottom(x).tickSizeOuter(0)).selectAll('text').attr('transform','rotate(-32)').attr('text-anchor','end').attr('dx','-.3em').attr('dy','.4em');
 const marks=svg.selectAll('.trendBar').data(data).join('rect').attr('class','trendBar').attr('x',a=>x(a.year)).attr('width',x.bandwidth()).attr('y',a=>y(getv(a.d,m)||0)).attr('height',a=>Math.max(0,y(0)-y(getv(a.d,m)||0))).attr('fill',a=>a.year===state.year?'#665a42':'#c8bda5').attr('stroke',a=>a.year===state.year?'#453c2c':'none').attr('rx',2);
 if(!rates)svg.selectAll('.detbar').data(data).join('rect').attr('class','detbar').attr('x',a=>x(a.year)).attr('width',x.bandwidth()).attr('y',a=>y(m==='wells'?a.d.wells_detected:a.d.detected)).attr('height',a=>Math.max(0,y(0)-y(m==='wells'?a.d.wells_detected:a.d.detected))).attr('fill','#287184').attr('pointer-events','none');
 svg.selectAll('.missingTrend').data(data.filter(a=>!a.d.valid)).join('text').attr('class','missingTrend').attr('x',a=>x(a.year)+x.bandwidth()/2).attr('y',H-P.b-5).attr('text-anchor','middle').attr('font-weight',700).text('—');
 const hit=svg.selectAll('.trendHit').data(data).join('rect').attr('class','trendHit').attr('x',a=>x(a.year)).attr('width',x.bandwidth()).attr('y',P.t).attr('height',H-P.b-P.t).attr('fill','transparent').attr('aria-label',a=>a.year+' '+num(getv(a.d,m),m));
 clickFocus(hit,a=>setFilter('year',a.year),a=>note('trendRead',a.year+' · '+details(a.d)));
 legend('trendLegend',rates?[['#665a42','Selected year'],['#c8bda5','Other years']]:[['#665a42','Selected year total'],['#c8bda5','Other totals'],['#287184','Detected subset']]);
 note('trendRead',state.year+' · '+details(get(state.year,state.county,state.chemical)));
}
function renderChem(){const svg=d3.select('#chemRank');svg.selectAll('*').remove();const mode=$('rankMode').value, data=rows.filter(d=>d.year===state.year&&d.county===state.county&&d.chemical_code!=='*').sort((a,b)=>getv(b,mode)-getv(a,mode)||name(a.chemical_code).localeCompare(name(b.chemical_code))).slice(0,15);
 const P={l:320,r:94,t:22,b:35},W=1080,H=570,x=d3.scaleLinear().domain([0,Math.max(1,d3.max(data,d=>getv(d,mode))||0)]).nice().range([P.l,W-P.r]), y=d3.scaleBand().domain(data.map(d=>d.chemical_code)).range([P.t,H-P.b]).padding(.27);
 svg.append('g').attr('class','grid').attr('transform','translate(0,'+(H-P.b)+')').call(d3.axisBottom(x).ticks(6).tickSize(-(H-P.t-P.b)).tickFormat(''));
 svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-P.b)+')').call(d3.axisBottom(x).ticks(6).tickFormat(d3.format('~s')));
 svg.append('g').attr('class','axis').attr('transform','translate('+P.l+',0)').call(d3.axisLeft(y).tickFormat(h=>{const n=name(h);return n.length>44?n.slice(0,42)+'…':n}).tickSize(0)).selectAll('text').attr('dx','-.6em');
 const bars=svg.selectAll('.chem').data(data).join('rect').attr('class','chem').attr('x',P.l).attr('width',d=>Math.max(0,x(getv(d,mode))-P.l)).attr('y',d=>y(d.chemical_code)).attr('height',y.bandwidth()).attr('fill',d=>d.chemical_code===state.chemical?'#287184':'#665a42').attr('rx',2).attr('aria-label',d=>name(d.chemical_code)+': '+fmt(getv(d,mode)));
 bars.append('title').text(d=>name(d.chemical_code)+' · '+details(d));
 const hit=svg.selectAll('.chemHit').data(data).join('rect').attr('class','chemHit').attr('x',0).attr('width',W).attr('y',d=>y(d.chemical_code)).attr('height',y.bandwidth()).attr('fill','transparent').attr('aria-label',d=>name(d.chemical_code)+': '+fmt(getv(d,mode)));
 clickFocus(hit,d=>setFilter('chemical',d.chemical_code),d=>note('chemRead',name(d.chemical_code)+' · '+details(d)));
 svg.selectAll('.barLabel').data(data).join('text').attr('class','barLabel').attr('x',d=>x(getv(d,mode))+7).attr('y',d=>y(d.chemical_code)+y.bandwidth()/2+4).attr('font-weight',700).text(d=>fmt(getv(d,mode)));
 if(!data.length)textLabel(svg,W/2,H/2,'No chemical records for this selection','middle');
 note('chemRead','Ranking by '+labels[mode].toLowerCase()+' · '+state.county+' · '+state.year);
}
function renderGwpa(){const svg=d3.select('#gwpa');svg.selectAll('*').remove();const types=[...new Set(meta.gwpa.map(d=>d.type))].sort(), map=d3.rollup(meta.gwpa,a=>d3.sum(a,d=>d.sections),d=>d.county,d=>d.type);
 const data=[...map].map(([c,mm])=>Object.assign({county:c,total:d3.sum(mm.values())},Object.fromEntries(mm))).sort((a,b)=>b.total-a.total).slice(0,15);
 note('gwTotal',fmt(d3.sum(meta.gwpa,d=>d.sections)));note('gwCounties',fmt(map.size));note('gwTypes',types.length);
 const W=1080,H=380,P={l:65,r:20,t:24,b:100},x=d3.scaleBand().domain(data.map(d=>d.county)).range([P.l,W-P.r]).padding(.23),y=d3.scaleLinear().domain([0,d3.max(data,d=>d.total)||1]).nice().range([H-P.b,P.t]), colors=d3.scaleOrdinal(types,['#665a42','#287184','#7a8eae','#cfb784']);
 svg.append('g').attr('class','grid').attr('transform','translate('+P.l+',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(W-P.l-P.r)).tickFormat(''));
 svg.append('g').attr('class','axis').attr('transform','translate('+P.l+',0)').call(d3.axisLeft(y).ticks(5));
 svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-P.b)+')').call(d3.axisBottom(x).tickSize(0)).selectAll('text').attr('transform','rotate(-38)').attr('text-anchor','end').attr('dx','-.5em').attr('dy','.3em');
 const stack=d3.stack().keys(types).value((d,k)=>d[k]||0)(data);
 svg.selectAll('.gwLayer').data(stack).join('g').attr('fill',d=>colors(d.key)).selectAll('rect').data(d=>d).join('rect').attr('x',d=>x(d.data.county)).attr('width',x.bandwidth()).attr('y',d=>y(d[1])).attr('height',d=>Math.max(0,y(d[0])-y(d[1])));
 const hit=svg.selectAll('.gwHit').data(data).join('rect').attr('class','gwHit').attr('x',d=>x(d.county)).attr('width',x.bandwidth()).attr('y',P.t).attr('height',H-P.b-P.t).attr('fill','transparent').attr('stroke',d=>d.county===state.county?'#314d52':'none').attr('aria-label',d=>d.county+' '+d.total+' designations');
 clickFocus(hit,d=>setFilter('county',d.county),d=>note('gwRead',d.county+' · '+fmt(d.total)+' sections · '+types.map(t=>t+': '+fmt(d[t]||0)).join(' · ')));
 legend('gwLegend',types.map(t=>[colors(t),t]));
 note('gwRead','Top 15 counties by designated sections. All designations are available via the map.');
}
function renderTable(){const table=$('countyTable');table.replaceChildren();const counties=state.county==='Statewide'?['Statewide',...geo.features.map(f=>f.properties.county).sort()]:[state.county];for(const c of counties){const d=get(state.year,c,state.chemical),tr=document.createElement('tr');if(c===state.county)tr.classList.add('selected');for(const v of [c,fmt(d.valid),fmt(d.detected),fmt(d.trace),fmt(d.wells_tested),fmt(d.wells_detected),percent(d.wells_detected,d.wells_tested)]){const td=document.createElement('td');td.textContent=v;tr.append(td)}table.append(tr)}}
function render(){renderMetrics();renderMap();renderTrend();renderChem();renderGwpa();renderTable()}
function download(){const cs=state.county==='Statewide'?['Statewide',...geo.features.map(f=>f.properties.county).sort()]:[state.county];const data=cs.map(c=>({year:state.year,county:c,chemical_code:state.chemical,chemical:name(state.chemical),...get(state.year,c,state.chemical)}));const body=NagleSecurity.csvFormat(data.map(d=>({year:d.year,county:d.county,chemical_code:d.chemical_code,chemical:d.chemical,valid:d.valid,detected:d.detected,trace:d.trace,preliminary:d.preliminary,excluded:d.excluded,wells_tested:d.wells_tested,wells_detected:d.wells_detected})));const u=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='groundwater-'+state.year+'-summary.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),500);}
Promise.all([d3.json('data/groundwater/metadata.json'),d3.json('data/pesticides/ca-counties-2024.geojson')]).then(async ([m,g])=>{const years=await Promise.all(m.years.map(y=>NagleSecurity.csv('data/groundwater/county-year-'+y+'.csv',d=>({year:+d.year,county:d.county,chemical_code:d.chemical_code,valid:+d.valid,detected:+d.detected,trace:+d.trace,preliminary:+d.preliminary,excluded:+d.excluded,wells_tested:+d.wells_tested,wells_detected:+d.wells_detected}))));return [years.flat(),m,g]}).then(([r,m,g])=>{
 rows=r;meta=m;geo=g;index=new Map(rows.map(d=>[d.year+'|'+d.county+'|'+d.chemical_code,d]));chemNames=new Map(meta.chemicals.map(d=>[d.code,d.name]));gwMap=d3.rollup(meta.gwpa,a=>d3.sum(a,d=>d.sections),d=>d.county);
 fillSelect('year',[...meta.years].reverse());fillSelect('county',['Statewide',...geo.features.map(f=>f.properties.county).sort()]);fillSelect('chemical',['*',...meta.chemicals.map(d=>d.code)],name);
 for(const k of ['year','county','chemical']){$(k).disabled=false;$(k).value=state[k];$(k).addEventListener('change',e=>{state[k]=k==='year'?+e.target.value:e.target.value;render()})}
 for(const k of ['mapMode','trendMode','rankMode'])$(k).addEventListener('change',render);
 $('reset').disabled=false;$('reset').onclick=()=>{state.year=meta.years.at(-1);state.county='Statewide';state.chemical='*';for(const k of ['year','county','chemical'])$(k).value=state[k];$('mapMode').value='wells';$('trendMode').value='wells';$('rankMode').value='detected';render()};
 $('download').disabled=false;$('download').onclick=download;$('showGwpa').onclick=()=>{$('mapMode').value='gwpa';renderMap();$('mapMode').scrollIntoView({block:'center',behavior:'smooth'});$('mapMode').focus()};
 note('lineage',fmt(meta.audit.source_rows)+' source rows; '+fmt(meta.audit.window_rows)+' in the ten-year window. '+fmt(meta.audit.unavailable)+' excluded records in-window; '+fmt(meta.audit.preliminary)+' preliminary valid records. Missing or unparseable sample years ('+fmt(meta.audit.missing_or_unparseable_sample_year)+' across the complete source) cannot enter year-based summaries. Chemical names use the most frequent name for each DPR chemical code.');
 render();
}).catch(e=>{console.error(e);$('error').hidden=false;note('scope','Public dataset unavailable.')});
})();

