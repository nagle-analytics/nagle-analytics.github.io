(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const palette=['#e9edf9','#c9d2ed','#a1b2df','#778ac8','#5263ac','#344580','#233257'];
  const colors=['#434f9a','#087d82'];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const metrics=[
    {label:'Population', thresholds:[1e5,1e6,5e6,2e7,1e8,5e8], units:'people', rank:'Largest populations'},
    {label:'Fertility rate', thresholds:[1,2,3,4,5,6], units:'births per woman', rank:'Highest fertility rates'},
    {label:'Life expectancy', thresholds:[40,50,60,70,75,80],units:'years',rank:'Highest life expectancy'},
    {label:'Median age', thresholds:[15,20,25,30,35,40],units:'years',rank:'Highest median age'},
    {label:'Age 65+', thresholds:[2.5,5,10,15,20,25],units:'%',rank:'Highest population shares aged 65+'}
  ];
  let ds, geo, mapPaths, timer, updateToken=0;
  const ageCache=new Map();
  const dataPath='data/population/';
  const year=()=>Number($('pop-slider').value);
  const idx=()=>year()-1950;
  const mapMetric=()=>Number($('pop-map-metric').value);
  const primary=()=>$('pop-first').value;
  const secondary=()=>$('pop-second').value;
  const country=c=>ds.countries[c];
  const value=(c,m,i=idx())=>country(c)?.series[i]?.[m]??null;
  const safe=v=>v!==null&&v!==undefined&&Number.isFinite(v);
  const compact=v=>safe(v)?Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(v):'—';
  const display=(v,m,unit=true)=>{
    if(!safe(v))return 'Unavailable';
    if(m===0)return compact(v)+(unit?' people':'');
    if(m===4)return v.toFixed(1)+(unit?'%':'');
    return v.toFixed(m===1?2:1)+(unit?' '+metrics[m].units:'');
  };
  const tick=(v,m)=>m===0?compact(v):m===4?v+'%':String(v);
  const addText=(g,x,y,t,anchor='start')=>g.append('text').attr('x',x).attr('y',y).attr('font-size',11).attr('text-anchor',anchor).attr('fill','#58647a').text(t);
  const axes=g=>g.attr('color','#65718a').selectAll('.domain').attr('stroke','#bac2d7');
  const fetchJson=async url=>{ const r=await fetch(url);if(!r.ok)throw Error('Unable to load '+url);return r.json(); };
  function initMap(){
    const svg=d3.select('#pop-map');
    const projection=d3.geoNaturalEarth1().fitExtent([[15,12],[925,487]],geo);
    const path=d3.geoPath(projection);
    mapPaths=svg.selectAll('path.country').data(geo.features).join('path').attr('class','country').attr('d',path)
      .attr('tabindex',d=>d.properties.code?'0':null).attr('role',d=>d.properties.code?'button':null)
      .on('mouseenter focus',(_,d)=>showCountry(d.properties.code,d.properties.name))
      .on('click',(_,d)=>selectCountry(d.properties.code))
      .on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectCountry(d.properties.code)}});
    mapPaths.append('title');
  }
  function selectCountry(c){if(!c||!country(c))return;$('pop-first').value=c;renderAll();}
  function showCountry(c,label){$('pop-map-detail').textContent=(country(c)?.name||label)+' · '+year()+' · '+display(value(c,mapMetric()),mapMetric());}
  function renderMap(){
    const m=mapMetric(), conf=metrics[m], scale=d3.scaleThreshold().domain(conf.thresholds).range(palette);
    mapPaths.classed('selected',d=>d.properties.code===primary()).attr('fill',d=>safe(value(d.properties.code,m))?scale(value(d.properties.code,m)):'#dfe2e7')
      .attr('aria-label',d=>(country(d.properties.code)?.name||d.properties.name)+', '+display(value(d.properties.code,m),m)+', '+year());
    mapPaths.select('title').text(d=>(country(d.properties.code)?.name||d.properties.name)+': '+display(value(d.properties.code,m),m));
    const labels=palette.map((c,i)=>{
      const a=conf.thresholds[i-1],b=conf.thresholds[i];
      return {color:c,label:i===0?'< '+tick(b,m):i===palette.length-1?'≥ '+tick(a,m):tick(a,m)+'–<'+tick(b,m)};
    }).concat({color:'#dfe2e7',label:'No data'});
    d3.select('#pop-map-legend').selectAll('.scale').data(labels).join(enter=>{const s=enter.append('span').attr('class','scale');s.append('i');s.append('span');return s;}).each(function(d){d3.select(this).select('i').style('background',d.color);d3.select(this).select('span').text(d.label);});
    showCountry(primary(),country(primary()).name);
  }
  function renderKPIs(){
    $('pop-year').textContent=year();$('pop-period').textContent=year()<=2023?'Historical estimate':'Medium projection';
    $('pop-world-total').textContent=display(value('WLD',0),0,false);
    const v=value('WLD',0), prior=idx()>0?value('WLD',0,idx()-1):null;
    $('pop-world-diff').textContent=prior?((v>=prior?'+':'−')+compact(Math.abs(v-prior))+' from previous year'):'Midyear population';
    $('pop-world-life').textContent=display(value('WLD',2),2,false);
    $('pop-world-fertility').textContent=display(value('WLD',1),1,false);
    $('pop-world-65').textContent=display(value('WLD',4),4);
  }
  function renderSummary(){
    d3.select('#pop-comparison').selectAll('.pop-summary-card').data([primary(),secondary()]).join(enter=>{const c=enter.append('article').attr('class','pop-summary-card');c.append('h3');c.append('dl');return c;})
      .each(function(code){const c=d3.select(this);c.select('h3').text(country(code).name);
        const entries=metrics.flatMap((m,i)=>[{name:m.label,type:'dt'},{name:display(value(code,i),i),type:'dd'}]);
        c.select('dl').selectAll('dt,dd').data(entries).join(enter=>enter.append(d=>document.createElement(d.type))).text(d=>d.name);
      });
    $('pop-primary-label').textContent=country(primary()).name+' · '+year();
    $('pop-secondary-label').textContent=country(secondary()).name+' · '+year();
  }
  async function getAge(c){if(!ageCache.has(c)){const request=fetchJson(dataPath+'age/'+c+'.json');ageCache.set(c,request);request.catch(()=>ageCache.delete(c));}return ageCache.get(c);}
  function drawPyramid(id,arr,max){
    const svg=d3.select('#'+id);
    const rows=Array.from({length:21},(_,i)=>({band:i===20?'100+':String(i*5)+'–'+String(i*5+4),male:arr[i*2],female:arr[i*2+1]})).reverse();
    const y=d3.scaleBand().domain(rows.map(d=>d.band)).range([10,394]).padding(.13);
    const x=d3.scaleLinear().domain([0,max]).range([0,161]);
    const root=svg.selectAll('g.pyramid-root').data([0]).join('g').attr('class','pyramid-root');
    const bars=root.selectAll('g.pyr-band').data(rows,d=>d.band).join(enter=>{const g=enter.append('g').attr('class','pyr-band');g.append('rect').attr('class','male').attr('fill','#586db4').append('title');g.append('rect').attr('class','female').attr('fill','#af6d9e').append('title');g.append('text').attr('font-size',10.5).attr('fill','#4b5673').attr('x',220).attr('text-anchor','middle').attr('dominant-baseline','middle');return g;});
    bars.attr('transform',d=>'translate(0,'+y(d.band)+')');
    bars.select('text').attr('y',y.bandwidth()/2).text(d=>d.band);
    const male=bars.select('.male').attr('height',y.bandwidth()),female=bars.select('.female').attr('x',243).attr('height',y.bandwidth());
    male.select('title').text(d=>d.band+' male: '+d.male.toFixed(2)+'%');female.select('title').text(d=>d.band+' female: '+d.female.toFixed(2)+'%');
    if(reduced){male.attr('x',d=>197-x(d.male)).attr('width',d=>x(d.male));female.attr('width',d=>x(d.female));}
    else {male.interrupt().transition().duration(130).attr('x',d=>197-x(d.male)).attr('width',d=>x(d.male));female.interrupt().transition().duration(130).attr('width',d=>x(d.female));}
    const xLeft=d3.scaleLinear().domain([max,0]).range([36,197]),xRight=d3.scaleLinear().domain([0,max]).range([243,404]);
    const axisL=root.selectAll('.axisL').data([0]).join('g').attr('class','axisL').attr('transform','translate(0,399)').call(d3.axisBottom(xLeft).ticks(3).tickFormat(d=>d+'%'));
    const axisR=root.selectAll('.axisR').data([0]).join('g').attr('class','axisR').attr('transform','translate(0,399)').call(d3.axisBottom(xRight).ticks(3).tickFormat(d=>d+'%'));axes(axisL);axes(axisR);
  }
  async function renderPyramids(token){
    try{const a=primary(),b=secondary(),i=idx();const [aa,bb]=await Promise.all([getAge(a),getAge(b)]);if(token!==updateToken)return;
      const max=Math.max(2,Math.ceil(d3.max(aa[i].concat(bb[i]))));drawPyramid('pop-pyramid-a',aa[i],max);drawPyramid('pop-pyramid-b',bb[i],max);
    }catch(e){if(token===updateToken)err(e);}
  }
  function renderTrend(){
    const m=Number($('pop-trend-metric').value),a=primary(),b=secondary(), svg=d3.select('#pop-trend');svg.selectAll('*').remove();
    const w=940,h=390,margin={top:35,right:25,bottom:42,left:74};
    const first=country(a).series.map((d,i)=>({year:1950+i,v:d[m]})), second=country(b).series.map((d,i)=>({year:1950+i,v:d[m]}));
    const x=d3.scaleLinear().domain([1950,2100]).range([margin.left,w-margin.right]);
    const max=d3.max([...first,...second],d=>safe(d.v)?d.v:undefined)||1;
    const y=d3.scaleLinear().domain([0,max*1.07]).nice().range([h-margin.bottom,margin.top]);
    svg.append('rect').attr('x',x(2023.5)).attr('y',margin.top).attr('width',x(2100)-x(2023.5)).attr('height',h-margin.bottom-margin.top).attr('fill','#e8edf8');
    const ya=svg.append('g').attr('transform','translate('+margin.left+',0)').call(d3.axisLeft(y).ticks(6).tickFormat(d=>tick(d,m)).tickSize(-(w-margin.left-margin.right)));axes(ya);ya.selectAll('.tick line').attr('stroke','#d9dfed');
    const xa=svg.append('g').attr('transform','translate(0,'+(h-margin.bottom)+')').call(d3.axisBottom(x).ticks(8).tickFormat(d3.format('d')));axes(xa);
    addText(svg,x(2023.5)+10,margin.top-9,'UN medium projection');
    const line=d3.line().defined(d=>safe(d.v)).x(d=>x(d.year)).y(d=>y(d.v));
    [first,second].forEach((s,i)=>{
      svg.append('path').datum(s.filter(d=>d.year<=2023)).attr('d',line).attr('fill','none').attr('stroke',colors[i]).attr('stroke-width',2.6);
      svg.append('path').datum(s.filter(d=>d.year>=2023)).attr('d',line).attr('fill','none').attr('stroke',colors[i]).attr('stroke-width',2.6).attr('stroke-dasharray','6 4');
      const curr=s[idx()];if(safe(curr.v))svg.append('circle').attr('cx',x(curr.year)).attr('cy',y(curr.v)).attr('r',5).attr('fill',colors[i]).attr('stroke','white').append('title').text(country(i===0?a:b).name+' '+year()+': '+display(curr.v,m));
    });
    svg.append('line').attr('x1',x(year())).attr('x2',x(year())).attr('y1',margin.top).attr('y2',h-margin.bottom).attr('stroke','#65718a').attr('stroke-dasharray','2 3');
    const legend=[{color:colors[0],label:country(a).name},{color:colors[1],label:country(b).name},{color:'#e8edf8',label:'2024 onward: medium projection'}];d3.select('#pop-trend-legend').selectAll('.scale').data(legend).join(enter=>{const s=enter.append('span').attr('class','scale');s.append('i');s.append('span');return s;}).each(function(d){d3.select(this).select('i').style('background',d.color);d3.select(this).select('span').text(d.label);});
  }
  function renderRanks(){
    const m=mapMetric(), data=Object.keys(ds.countries).filter(c=>c!=='WLD').map(c=>({c,v:value(c,m),name:country(c).name})).filter(d=>safe(d.v)).sort((a,b)=>b.v-a.v).slice(0,12);
    $('pop-rank-title').textContent=metrics[m].rank+' · '+year();const svg=d3.select('#pop-rank');svg.selectAll('*').remove();
    const x=d3.scaleLinear().domain([0,(d3.max(data,d=>d.v)||1)*1.03]).range([245,830]),y=d3.scaleBand().domain(data.map(d=>d.c)).range([8,410]).padding(.23);
    const rows=svg.selectAll('g.rank').data(data).join('g').attr('class','rank').attr('transform',d=>'translate(0,'+y(d.c)+')');
    rows.append('text').attr('font-size',13).attr('x',235).attr('y',y.bandwidth()/2).attr('dominant-baseline','middle').attr('text-anchor','end').attr('fill','#34415b').text(d=>d.name.length>34?d.name.slice(0,32)+'…':d.name).append('title').text(d=>d.name);
    rows.append('rect').attr('x',245).attr('width',d=>x(d.v)-245).attr('height',y.bandwidth()).attr('rx',3).attr('fill',d=>d.c===primary()?'#434f9a':d.c===secondary()?'#087d82':'#a1b2df').append('title').text(d=>display(d.v,m));
    rows.append('text').attr('font-size',13).attr('x',d=>x(d.v)+8).attr('y',y.bandwidth()/2).attr('dominant-baseline','middle').attr('fill','#34415b').text(d=>display(d.v,m,false)+(m===4?'%':''));
  }
  function renderAll(){const token=++updateToken;renderKPIs();renderMap();renderSummary();renderTrend();renderRanks();renderPyramids(token);}
  function playback(){const button=$('pop-play');if(timer){clearInterval(timer);timer=null;button.textContent='▶ Play';button.setAttribute('aria-pressed','false');return;}
    button.textContent='❚❚ Pause';button.setAttribute('aria-pressed','true');if(year()>=2100)$('pop-slider').value='1950';
    timer=setInterval(()=>{if(year()>=2100){playback();return;}$('pop-slider').value=String(year()+1);renderAll();},220);renderAll();
  }
  function err(e){$('pop-error').hidden=false;$('pop-error').textContent='The population data could not load. Please refresh the page. '+e.message;}
  async function init(){
    try { [ds,geo]=await Promise.all([fetchJson(dataPath+'indicators.json'),fetchJson(dataPath+'world.geojson')]);
      const list=Object.keys(ds.countries).sort((a,b)=>country(a).name.localeCompare(country(b).name));
      for(const id of ['pop-first','pop-second']){d3.select('#'+id).selectAll('option').data(list).join('option').attr('value',d=>d).text(d=>country(d).name);}
      $('pop-first').value='USA';$('pop-second').value='BRA';initMap();
      for(const id of ['pop-first','pop-second','pop-map-metric','pop-trend-metric'])$(id).addEventListener('change',renderAll);
      $('pop-slider').addEventListener('input',renderAll);$('pop-play').addEventListener('click',playback);renderAll();
    } catch(e){err(e);}
  }
  init();
})();
