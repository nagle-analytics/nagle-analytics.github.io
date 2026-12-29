'use strict';
(() => {
  const $ = id => document.getElementById(id), regionColours = ['#7555b6','#278a99','#c77741','#4c7cb6','#b15085','#718a47','#b85c50'];
  const labels={gdp:'GDP per capita (PPP)',life:'Life expectancy',pop:'Population',poverty:'Poverty rate',gini:'Gini index',edu:'Secondary enrollment'};
  const fmt=(v,k)=>v==null?'—':k==='gdp'?'$'+d3.format(',.0f')(v):k==='pop'?d3.format(',')(v):d3.format(',.1f')(v)+(k==='poverty'||k==='edu'?'%':'');
  const short = v=>d3.format('.3~s')(v).replace('G','B');
  let data,regions,colour,timer,chart;
  const options=(el,rows) => rows.forEach(([value,name])=>{const opt=document.createElement("option");opt.value=value;opt.textContent=name;el.appendChild(opt)});
  const year=()=>+$('year').value, vals=c=>c.values[String(year())]||{}, selected=()=>data.countries.find(c=>c.id===$('country').value), compare=()=>data.countries.find(c=>c.id===$('compare').value), filtered=()=>data.countries.filter(c=>!$('region').value||c.region===$('region').value);
  const svgFor=(id,w,h)=>{const s=d3.select('#'+id+' svg').attr('viewBox',`0 0 ${w} ${h}`).style('display','block').style('width','100%');s.selectAll('*').remove();return s};
  function initializeBubble(){
    const w=960,h=510,m={left:70,right:38,top:28,bottom:60}, s=svgFor('bubble',w,h), all=data.countries.flatMap(c=>Object.values(c.values)).filter(v=>v.gdp>0&&v.life!=null&&v.pop>0);
    const x=d3.scaleLog().domain([d3.min(all,v=>v.gdp)*.83,d3.max(all,v=>v.gdp)*1.15]).range([m.left,w-m.right]).nice(),
      y=d3.scaleLinear().domain([d3.min(all,v=>v.life)-2,d3.max(all,v=>v.life)+2]).range([h-m.bottom,m.top]).nice(),r=d3.scaleSqrt().domain([0,d3.max(all,v=>v.pop)]).range([2,40]);
    s.append('g').attr('class','axis').attr('transform',`translate(0,${h-m.bottom})`).call(d3.axisBottom(x).ticks(6,'~s')).call(g=>g.selectAll('.tick line').attr('y2',m.top-(h-m.bottom)).attr('opacity',.5));
    s.append('g').attr('class','axis').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(8)).call(g=>g.selectAll('.tick line').attr('x2',w-m.right-m.left).attr('opacity',.6));
    s.append('text').attr('x',w/2).attr('y',h-12).attr('text-anchor','middle').text('GDP per capita, international $ (logarithmic scale)');
    s.append('text').attr('transform',`translate(18,${h/2}) rotate(-90)`).attr('text-anchor','middle').text('Life expectancy (years)');
    const mark=s.append('text').attr('class','dev-year-mark').attr('x',w-44).attr('y',95).attr('text-anchor','end');
    const dots=s.append('g');chart={w,h,x,y,r,mark,dots};
  }
  function bubble(animate){
    const {x,y,r,mark,dots}=chart, rows=filtered().filter(c=>vals(c).gdp>0&&vals(c).life!=null&&vals(c).pop>0).sort((a,b)=>vals(b).pop-vals(a).pop);
    mark.text(year());
    const circles=dots.selectAll('circle').data(rows,c=>c.id).join(enter=>enter.append('circle').attr('class','dev-bubble').attr('tabindex',0).attr('role','button').attr('cx',c=>x(vals(c).gdp)).attr('cy',c=>y(vals(c).life)).attr('r',0),update=>update,exit=>exit.remove());
    circles.attr('fill',c=>colour(c.region)).attr('fill-opacity',c=>c.id===$('country').value||c.id===$('compare').value?.95:.65).attr('stroke',c=>c.id===$('country').value||c.id===$('compare').value?'#24213b':'white').attr('stroke-width',c=>c.id===$('country').value||c.id===$('compare').value?2.8:1).attr('aria-label',c=>`${c.name}, ${fmt(vals(c).gdp,'gdp')}, ${fmt(vals(c).life,'life')} years`)
      .on('pointermove',(e,c)=>{const tip=$('bubble').querySelector('.tooltip'), box=$('bubble').getBoundingClientRect();tip.textContent=`${c.name} · ${year()} | GDP/person: ${fmt(vals(c).gdp,'gdp')} | Life: ${fmt(vals(c).life,'life')} yrs | Population: ${fmt(vals(c).pop,'pop')}`;tip.hidden=false;tip.style.left=Math.max(4,Math.min(box.width-260,e.clientX-box.left+14))+'px';tip.style.top=Math.max(0,e.clientY-box.top-50)+'px'}).on('pointerleave',()=>{$('bubble').querySelector('.tooltip').hidden=true})
      .on('click',(_,c)=>{stop();$('country').value=c.id;render(false)}).on('keydown',(e,c)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('country').value=c.id;render(false)}});
    const target=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?circles.transition().duration(450):circles.interrupt();
    target.attr('cx',c=>x(vals(c).gdp)).attr('cy',c=>y(vals(c).life)).attr('r',c=>r(vals(c).pop));
    return rows;
  }
  function series(id,k){
    const s=svgFor(id,480,265),m={left:53,right:25,top:47,bottom:35},w=480,h=265,cs=[selected(),compare()].filter((c,i,a)=>c&&a.findIndex(x=>x&&x.id===c.id)===i), yrs=d3.range(data.start,+$('year').max+1);
    const series=cs.map(c=>({c,rows:yrs.map(y=>({year:y,v:c.values[y]?.[k]}))}));const values=series.flatMap(x=>x.rows).filter(p=>p.v!=null);
    if(!values.length){s.append('text').attr('x',w/2).attr('y',h/2).attr('text-anchor','middle').text('No historical observations');return}
    const x=d3.scaleLinear().domain(d3.extent(yrs)).range([m.left,w-m.right]), er=d3.extent(values,d=>d.v), pad=Math.max(k==='life'?1:50,(er[1]-er[0])*.08),y=d3.scaleLinear().domain([Math.max(0,er[0]-pad),er[1]+pad]).nice().range([h-m.bottom,m.top]);
    s.append('g').attr('class','axis').attr('transform',`translate(0,${h-m.bottom})`).call(d3.axisBottom(x).ticks(6).tickFormat(d3.format('d')));
    s.append('g').attr('class','axis').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(k==='gdp'?d3.format('~s'):d3.format('d')));
    s.append('line').attr('x1',x(year())).attr('x2',x(year())).attr('y1',m.top).attr('y2',h-m.bottom).attr('stroke','#ac98ca').attr('stroke-dasharray','4 4');
    const line=d3.line().defined(d=>d.v!=null).x(d=>x(d.year)).y(d=>y(d.v));series.forEach((z,i)=>{const color=['#7555b6','#c05e45'][i];s.append('path').datum(z.rows).attr('d',line).attr('fill','none').attr('stroke',color).attr('stroke-width',2.7);s.append('circle').attr('cx',m.left+i*190).attr('cy',18).attr('r',5).attr('fill',color);s.append('text').attr('x',m.left+10+i*190).attr('y',22).attr('font-size',11).text(z.c.name.slice(0,25));const v=z.c.values[year()]?.[k];if(v!=null)s.append('circle').attr('cx',x(year())).attr('cy',y(v)).attr('r',4).attr('fill',color).attr('stroke','#fff')});
  }
  function bars(){
    const k=$('metric').value, pool=filtered(), rows=pool.filter(c=>vals(c)[k]!=null).sort((a,b)=>vals(b)[k]-vals(a)[k]).slice(0,10);
    $('coverage-note').textContent=`${pool.filter(c=>vals(c)[k]!=null).length} of ${pool.length} economies with a value in ${year()}; showing up to 10 highest reported values.`; $('metric-title').textContent=labels[k]+' by economy';
    let w=470,h=325,s=svgFor('ranking',w,h); if(!rows.length){s.append('text').attr('x',w/2).attr('y',h/2).attr('text-anchor','middle').text('No reported values for this selection');}else{
    const y=d3.scaleBand().domain(rows.map(c=>c.id)).range([12,h-12]).padding(.28),x=d3.scaleLinear().domain([0,d3.max(rows,c=>vals(c)[k])*1.15||1]).range([135,w-42]);rows.forEach(c=>{s.append('text').attr('x',128).attr('y',y(c.id)+y.bandwidth()/2+4).attr('text-anchor','end').attr('font-size',11).text(c.name.length>20?c.name.slice(0,19)+'…':c.name);s.append('rect').attr('x',x(0)).attr('y',y(c.id)).attr('width',x(vals(c)[k])-x(0)).attr('height',y.bandwidth()).attr('rx',3).attr('fill',colour(c.region)).append('title').text(c.name+': '+fmt(vals(c)[k],k));s.append('text').attr('x',x(vals(c)[k])+4).attr('y',y(c.id)+y.bandwidth()/2+4).attr('font-size',11).text(fmt(vals(c)[k],k))})}
    s=svgFor('coverage',470,300);const keys=Object.keys(labels), y=d3.scaleBand().domain(keys).range([10,280]).padding(.35),x=d3.scaleLinear().domain([0,pool.length||1]).range([140,405]);keys.forEach(key=>{const n=pool.filter(c=>vals(c)[key]!=null).length;s.append('text').attr('x',133).attr('y',y(key)+y.bandwidth()/2+4).attr('text-anchor','end').attr('font-size',11).text(labels[key]);s.append('rect').attr('x',x(0)).attr('y',y(key)).attr('width',x(pool.length)-x(0)).attr('height',y.bandwidth()).attr('fill','#eee8f5').attr('rx',4);s.append('rect').attr('x',x(0)).attr('y',y(key)).attr('width',x(n)-x(0)).attr('height',y.bandwidth()).attr('fill','#7555b6').attr('rx',4);s.append('text').attr('x',412).attr('y',y(key)+y.bandwidth()/2+4).attr('font-size',11).text(n+'/'+pool.length)});
  }
  function table(el,rows,keys,interactive=false){
    const tb=d3.select('#'+el);tb.selectAll('*').remove();
    rows.forEach(c=>{let tr=tb.append('tr');let name=tr.append('td');if(interactive)name.append('button').attr('type','button').text(c.name).on('click',()=>{$('country').value=c.id;render(false);$('bubble').scrollIntoView({block:'center'})});else name.text(c.name);keys.forEach(k=>tr.append('td').attr('class',k==='region'?'':'num').text(k==='region'?c.region:fmt(vals(c)[k],k)))});
  }
  function render(animate=false){
    $('year-display').value=year(); $('k-year').textContent=year();const rows=bubble(animate);$('k-count').textContent=rows.length; $('k-pop').textContent=short(d3.sum(rows,c=>vals(c).pop));$('k-country').textContent=selected()?.name||'—';$('k-country').style.fontSize='1.45rem'; $('k-detail').textContent=`${fmt(vals(selected()).gdp,'gdp')} GDP/person · ${fmt(vals(selected()).life,'life')} years`;
    table('indicators',[selected(),compare()].filter((c,i,a)=>c&&a.findIndex(z=>z&&z.id===c.id)===i),['poverty','gini','edu','life','gdp']);
    series('life-chart','life');series('gdp-chart','gdp');bars();renderTable();
  }
  function renderTable(){const q=$('search').value.toLowerCase().trim();table('economies',filtered().filter(c=>c.name.toLowerCase().includes(q)),['region','gdp','life','pop','poverty','gini','edu'],true)}
  function stop(){clearInterval(timer);timer=null;$('play').setAttribute('aria-pressed','false');$('play').textContent='▶ Play years'}
  function exportCSV(){const keys=['gdp','life','pop','poverty','gini','edu'],rows=filtered().map(c=>({year:year(),economy:c.name,iso3:c.id,region:c.region,...Object.fromEntries(keys.map(k=>[k,vals(c)[k]??'']))}));const quote=s=>typeof s==='string'&&/^[=+\-@]/.test(s)?"'"+s:s;const csv=d3.csvFormat(rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,quote(v)]))));const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='wdi-'+year()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  fetch('data/development/wdi.json').then(r=>{if(!r.ok)throw Error('data unavailable');return r.json()}).then(d=>{
    data=d;regions=Array.from(new Set(d.countries.map(c=>c.region))).sort();colour=d3.scaleOrdinal(regions,regionColours);
    const max=Math.max(...Object.keys(d.coverage).filter(y=>d.coverage[y]>0).map(Number));$('release-range').textContent='World Bank WDI • '+d.start+'–'+max;$('year').max=max;$('year').value=max;$('year').min=d.start; options($('region'),regions.map(r=>[r,r])); const opts=d.countries.map(c=>[c.id,c.name]);options($('country'),opts);options($('compare'),opts);$('country').value='BRA';$('compare').value='USA';$('snapshot').textContent='Snapshot '+d.retrieved;
    const leg=d3.select('#region-legend');regions.forEach(r=>{const item=leg.append('span');item.append('svg').attr('viewBox','0 0 12 12').append('circle').attr('cx',6).attr('cy',6).attr('r',5).attr('fill',colour(r));item.append('span').text(r)});
    Object.values(d.sources).forEach(v=>{const def=d3.select('#definitions').append('div').attr('class','dev-def');def.append('h3').append('a').attr('href','https://data.worldbank.org/indicator/'+v.id).text(v.name);def.append('p').text(v.sourceNote);def.append('small').text(v.sourceOrganization+' | WDI last updated '+v.lastupdated)});
    $('dashboard').hidden=false;$('status').hidden=true; initializeBubble();render(false);
    $('year').addEventListener('input',()=>{stop();render(true)});['region','country','compare'].forEach(id=>$(id).addEventListener('change',()=>{stop();render(false)}));$('metric').addEventListener('change',bars);$('search').addEventListener('input',renderTable);$('download').addEventListener('click',exportCSV);$('play').addEventListener('click',()=>{if(timer){stop();return} if(year()>=max)$('year').value=d.start;render(true);$('play').textContent='Ⅱ Pause';$('play').setAttribute('aria-pressed','true');timer=setInterval(()=>{if(year()>=max){stop();return}$('year').value=year()+1;render(true)},850)});
  }).catch(e=>{$('status').textContent='Could not load the World Bank snapshot. Please reload.';console.error(e)});
})();
