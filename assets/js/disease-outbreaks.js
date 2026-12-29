/* WHO DON metadata only. Reports ≠ cases, and topic classification ≠ transmission. */
(() => {
  'use strict';
  const $ = id => document.getElementById('outbreak-'+id);
  const dateFmt = new Intl.DateTimeFormat('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
  const parse = s => new Date(s+'T00:00:00Z');
  const pretty = s => s ? dateFmt.format(parse(s)) : '—';
  const palette=['#e2e7e2','#c4e2d7','#8ccbb6','#4c9d83','#215b4a'];
  const color=n=>palette[n===0?0:n===1?1:n<5?2:n<10?3:4];
  let rows,geo,snapshot,places,shown=15;
  let paths;
  function option(select,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
  function fillOptions(){
    [...new Set(rows.map(r=>r.disease))].sort().forEach(v=>option($('disease'),v,v));
    [...new Set(rows.map(r=>r.topic))].sort().forEach(v=>option($('topic'),v,v));
    places=[...new Map([...geo.features.map(f=>[f.properties.code,f.properties.name]),...rows.flatMap(r=>r.places.map(p=>[p.code,p.name]))]).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
    places.forEach(([c,n])=>option($('country'),c,n));
  }
  const selection=()=>({period:$('period').value,disease:$('disease').value,topic:$('topic').value,country:$('country').value});
  function startDate(period){if(period==='all')return parse(rows.at(-1).date);const p=parse(snapshot.retrieved);p.setUTCDate(p.getUTCDate()-Number(period)+1);return p;}
  function filtered(s,ignoreCountry=false){
    const start=startDate(s.period);
    return rows.filter(r=>parse(r.date)>=start&&(!s.disease||r.disease===s.disease)&&(!s.topic||r.topic===s.topic)&&
      (ignoreCountry||!s.country||r.places.some(p=>p.code===s.country)));
  }
  function describeCountry(feature,counts) {
    const {code,name}=feature.properties;
    const n=counts.get(code)||0;
    $('map-detail').textContent=name+': '+n+' named WHO notice'+(n!==1?'s':'')+' in the selected window. '+(n===0?'No matching title in this snapshot.':'Select to filter.') ;
  }
  function drawMap(){
    const svg=d3.select('#outbreak-map');
    const projection=d3.geoEqualEarth().fitExtent([[16,12],[904,455]],geo);
    const path=d3.geoPath(projection);
    svg.append('path').datum(d3.geoGraticule10()).attr('d',path).attr('stroke','#d6e1d9').attr('stroke-width',.55).attr('fill','none');
    paths=svg.append('g').selectAll('path').data(geo.features).join('path').attr('d',path)
      .attr('class','outbreak-land').attr('tabindex','0').attr('role','button');
    paths.append('title');
    const legend=$('legend');['No named notice','1 notice','2–4 notices','5–9 notices','10+ notices'].forEach((s,i)=>{
      const span=document.createElement('span'),swatch=document.createElement('i');swatch.style.backgroundColor=palette[i];span.append(swatch,document.createTextNode(s));legend.append(span);
    });
  }
  function updateMap(records,s){
    const counts=new Map();
    records.forEach(r=>r.places.forEach(p=>counts.set(p.code,(counts.get(p.code)||0)+1)));
    paths.attr('fill',f=>color(counts.get(f.properties.code)||0)).classed('outbreak-selected',f=>f.properties.code===s.country)
      .attr('aria-label',f=>f.properties.name+': '+(counts.get(f.properties.code)||0)+' notices. Select to filter')
      .attr('aria-pressed',f=>String(f.properties.code===s.country))
      .on('mouseenter focus',(_,f)=>describeCountry(f,counts))
      .on('click',(_,f)=>chooseCountry(f.properties.code))
      .on('keydown',(e,f)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseCountry(f.properties.code);}});
    paths.select('title').text(f=>f.properties.name+': '+(counts.get(f.properties.code)||0)+' notices');
    const named=records.filter(r=>r.places.length).length;
    const geomCodes=new Set(geo.features.map(f=>f.properties.code));
    const outside=[...counts.keys()].filter(k=>!geomCodes.has(k));
    $('map-note').textContent=named+' of '+records.length+' notices have named locations. '+(outside.length?outside.length+' named location'+(outside.length===1?' is':'s are')+' not drawn at this scale; use the location menu. ':'')+'Country shading reflects disease/topic/time filters; the selected location is outlined.';
    if(s.country){
      const name=places.find(p=>p[0]===s.country)?.[1]||s.country;
      $('map-detail').textContent=name+' selected · '+(counts.get(s.country)||0)+' notices. Select it again or use the menu to clear.';
    }else $('map-detail').textContent='Hover or focus a location for the notice count. Click or press Enter to filter the charts.';
  }
  function chooseCountry(code){$('country').value=$('country').value===code?'':code;shown=15;render();}
  function axesStyle(g){g.selectAll('path,line').attr('stroke','#a4b3ac');g.selectAll('text').attr('fill','#374b45').attr('font-size',11);}
  function timeline(records,s){
    const svg=d3.select('#outbreak-timeline');svg.selectAll('*').remove();
    const start=d3.utcMonth.floor(startDate(s.period)),end=d3.utcMonth.offset(d3.utcMonth.floor(parse(snapshot.retrieved)),1);
    const months=d3.utcMonth.range(start,end);
    const values=d3.rollup(records,v=>v.length,r=>d3.utcMonth.floor(parse(r.date)).toISOString());
    const data=months.map(m=>({date:m,count:values.get(m.toISOString())||0}));
    const x=d3.scaleBand().domain(months.map(m=>m.toISOString())).range([45,622]).padding(.18);
    const y=d3.scaleLinear().domain([0,Math.max(1,d3.max(data,d=>d.count)||0)]).nice().range([248,22]);
    svg.append('g').attr('transform','translate(45,0)').call(d3.axisLeft(y).ticks(4).tickFormat(d=>Number.isInteger(d)?d:'').tickSize(-577)).call(axesStyle);
    svg.selectAll('.outbreak-month').data(data).join('rect').attr('class','outbreak-month').attr('x',d=>x(d.date.toISOString())).attr('y',d=>y(d.count)).attr('width',x.bandwidth()).attr('height',d=>248-y(d.count)).attr('rx',2).attr('fill','#3c8d75').append('title').text(d=>d3.utcFormat('%B %Y')(d.date)+': '+d.count+' notices');
    const step=Math.max(1,Math.ceil(months.length/8));
    svg.append('g').attr('transform','translate(0,248)').call(d3.axisBottom(x).tickValues(x.domain().filter((v,i)=>i%step===0)).tickFormat(v=>d3.utcFormat("%b '%y")(new Date(v)))).call(axesStyle);
    svg.append('text').attr('x',45).attr('y',13).text('Notices published').attr('font-size',11);
    if(!records.length)svg.append('text').attr('x',334).attr('y',110).attr('text-anchor','middle').text('No matching reports');
  }
  function topics(records){
    const svg=d3.select('#outbreak-topics');svg.selectAll('*').remove();
    const data=d3.rollups(records,v=>v.length,r=>r.topic).sort((a,b)=>b[1]-a[1]);
    if(!data.length){svg.append('text').attr('x',260).attr('y',140).attr('text-anchor','middle').text('No matching reports');return;}
    const y=d3.scaleBand().domain(data.map(d=>d[0])).range([20,278]).padding(.28);
    const x=d3.scaleLinear().domain([0,d3.max(data,d=>d[1])||1]).range([169,472]);
    svg.selectAll('.outbreak-topic-name').data(data).join('text').attr('class','outbreak-topic-name').attr('x',8).attr('y',d=>y(d[0])+y.bandwidth()/2).attr('dy','.35em').text(d=>d[0]).attr('font-size',11);
    svg.selectAll('rect').data(data).join('rect').attr('x',169).attr('y',d=>y(d[0])).attr('width',d=>x(d[1])-169).attr('height',y.bandwidth()).attr('rx',3).attr('fill','#3c8d75').append('title').text(d=>d[0]+': '+d[1]+' notices');
    svg.selectAll('.outbreak-topic-count').data(data).join('text').attr('class','outbreak-topic-count').attr('x',d=>x(d[1])+8).attr('y',d=>y(d[0])+y.bandwidth()/2).attr('dy','.35em').text(d=>d[1]);
  }
  function table(records){
    const tbody=$('reports');tbody.replaceChildren();
    records.slice(0,shown).forEach(r=>{
      const tr=document.createElement('tr');
      [pretty(r.date),r.subject||r.disease,r.geography,r.topic].forEach(value=>{const td=document.createElement('td');td.textContent=value;tr.append(td);});
      const td=document.createElement('td');const a=document.createElement('a');const source=new URL(r.url);
      if(source.protocol==='https:'&&source.hostname==='www.who.int'&&source.pathname.startsWith('/emergencies/disease-outbreak-news/item/')){
        a.href=source.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent='WHO report ↗';a.setAttribute('aria-label','WHO report: '+(r.subject||r.disease)+', '+pretty(r.date));td.append(a);
      }else td.textContent='Source unavailable';
      tr.append(td);tbody.append(tr);
    });
    if(!records.length){const tr=document.createElement('tr');const td=document.createElement('td');td.colSpan=5;td.textContent='No matching official reports. Broaden your filters.';tr.append(td);tbody.append(tr);}
    $('list-summary').textContent='Showing '+Math.min(shown,records.length)+' of '+records.length+' matching WHO notices. Subject and geography labels are normalized from the original titles.';
    $('more').hidden=shown>=records.length;
  }
  function news(s){
    const location=places.find(p=>p[0]===s.country)?.[1]||'';
    const query=[s.disease||'disease outbreak',location].filter(Boolean).join(' ');
    $('google-news').href='https://news.google.com/search?q='+encodeURIComponent(query+' when:7d');
    $('gdelt').href='https://api.gdeltproject.org/api/v2/doc/doc?query='+encodeURIComponent(query)+'&mode=artlist&maxrecords=30&format=html&timespan=7d';
  }
  function render(){
    const s=selection(),records=filtered(s),mapRecords=filtered(s,true);
    $('total').textContent=records.length;
    $('places').textContent=new Set(records.flatMap(r=>r.places.map(p=>p.code))).size;
    $('interface').textContent=records.filter(r=>['Human–animal interface','Vector-borne topic','Food / environment'].includes(r.topic)).length;
    $('latest').textContent=pretty(records[0]?.date);
    updateMap(mapRecords,s);timeline(records,s);topics(records);table(records);news(s);
  }
  Promise.all([d3.json('data/outbreaks/reports.json'),d3.json('data/outbreaks/countries.geojson')]).then(([snap,world])=>{
    snapshot=snap;rows=snap.records;geo=world;
    $('status').textContent='WHO snapshot retrieved '+pretty(snapshot.retrieved)+' · newest report '+pretty(rows[0].date)+' · '+rows.length+' records';
    fillOptions();$('period').value='365';drawMap();
    ['period','disease','topic','country'].forEach(id=>$(id).addEventListener('change',()=>{shown=15;render();}));
    $('reset').addEventListener('click',()=>{$('period').value='365';['disease','topic','country'].forEach(id=>$(id).value='');shown=15;render();});
    $('more').addEventListener('click',()=>{shown+=15;table(filtered(selection()));});
    render();
  }).catch(error=>{$('status').textContent='Official report snapshot unavailable. Please consult the linked sources below.';console.error('Outbreak dashboard:',error);});
})();
