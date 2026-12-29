'use strict';
// The shared shell deliberately builds text nodes rather than inserting HTML.
(function () {
 const groups=[{key:'markets',label:'Markets',links:[['Market Intelligence','market-intelligence.html']]},{key:'sports',label:'Sports',links:[['World Football Tracker','world-football.html'],['Formula 1 Race Lab','formula-1.html']]},{key:'people',label:'People & Health',links:[['World Population Atlas','world-population.html'],['Disease Outbreak Watch','disease-outbreaks.html'],['Global Development Atlas','global-development.html'],['Global Displacement & Migration','global-displacement.html']]},{key:'planet',label:'Our Planet',links:[['Earthquake Monitor','earthquakes.html'],['Planet Climate Dashboard','planet-climate.html']]}];
 const current=location.pathname.split('/').pop()||'index.html';
 const el=(name,cls,content)=>{const n=document.createElement(name);if(cls)n.className=cls;if(content!=null)n.textContent=content;return n};
 const anchor=(text,href,cls)=>{const n=el('a',cls,text);n.href=href;if(href===current)n.setAttribute('aria-current','page');return n};
 const theme=document.body.dataset.theme;
 const header=document.getElementById('site-header');
 if(header){header.className='site-header';const navwrap=el('div','nav-wrap');const brand=anchor('','index.html','brand');const mark=el('span','brand-mark','');const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');for(const [d,color] of [['M3 17 L9 11 L13 14 L21 5','#147c69'],['M3 21 L21 21','#788da8']]){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('stroke',color);p.setAttribute('stroke-width','2.6');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');p.setAttribute('fill','none');svg.append(p)}mark.append(svg);brand.append(mark,el('span',null,'Nagle Analytics'));navwrap.append(brand);const nav=el('nav','main-nav');nav.setAttribute('aria-label','Primary navigation');nav.append(anchor('Home','index.html'));for(const g of groups){const a=anchor(g.label,'index.html#'+g.key);a.dataset.category=g.key;if(theme===g.key)a.setAttribute('aria-current','location');nav.append(a)}const details=el('details');const summary=el('summary',null,'All projects ▾');const menu=el('div','nav-menu');for(const g of groups){menu.append(el('small',null,g.label));for(const [name,href] of g.links)menu.append(anchor(name,href));}menu.append(el('small',null,'Studio'),anchor('About & sources','about.html'));details.append(summary,menu);nav.append(details);document.addEventListener('click',e=>{if(details.open&&!details.contains(e.target))details.open=false});document.addEventListener('keydown',e=>{if(e.key==='Escape')details.open=false});navwrap.append(nav);header.append(navwrap);const skip=anchor('Skip to content','#main-content','skip-link');document.body.prepend(skip)}
 const main=document.querySelector('main');if(main&&!main.id)main.id='main-content';
 const footer=document.getElementById('site-footer');if(footer){footer.className='site-footer';const wrap=el('div','footer-wrap');const intro=el('div','footer-intro');intro.append(anchor('Nagle Analytics','index.html','footer-brand'),el('p',null,'A studio for independent, data-driven exploration across markets, sports, people, health and the planet.'));wrap.append(intro);for(const g of groups){const col=el('div');col.append(el('strong',null,g.label));for(const [name,href] of g.links)col.append(anchor(name,href));wrap.append(col)}footer.append(wrap);const legal=el('div','legal');legal.append('Independent educational visualizations · Public or properly licensed inputs · ');const about=anchor('About and methodology','about.html');about.style.display='inline';legal.append(about,' · Not an official source of advice, warnings or live trading data.');footer.append(legal)}
 window.NagleStudio={groups,format:(x,d=0)=>Number.isFinite(+x)&&x!==null&&x!==''?new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(+x):'—',compact:x=>Number.isFinite(+x)&&x!==null&&x!==''?Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(+x):'—',date:x=>{const d=new Date(x);return isNaN(d)?'Unknown date':Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(d)},cssVar:n=>getComputedStyle(document.body).getPropertyValue(n).trim()};
}());

/* Original, deliberately illustrative category motion. No market, clinical or match data
 * enter these SVG backgrounds: they sit behind the dashboard and never act as a chart. */
(function(){
 const theme=document.body.dataset.theme;
 if(!['markets','sports','people','planet'].includes(theme))return;
 const ns='http://www.w3.org/2000/svg';
 const make=(tag,attrs={},parent)=>{
   const node=document.createElementNS(ns,tag);
   for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
   if(parent)parent.append(node);
   return node;
 };
 const pattern=document.createElement('div');
 pattern.className='ambient-layer ambient-'+theme;
 pattern.setAttribute('aria-hidden','true');
 const scene=make('svg',{viewBox:'0 0 1440 850',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'},pattern);
 const p=(d,cls,group=scene)=>make('path',{d,class:cls},group);
 const l=(x1,y1,x2,y2,cls,group=scene)=>make('line',{x1,y1,x2,y2,class:cls},group);
 if(theme==='markets'){
   // The same 480-unit section is repeated, so the horizontal movement wraps seamlessly.
   const drift=make('g',{class:'ambient-drift'},scene);
   for(let y=112;y<=720;y+=102)l(0,y,1920,y,'ambient-grid',drift);
   for(let x=0;x<=1920;x+=80)l(x,76,x,750,'ambient-grid',drift);
   const steps=[0,20,-5,33,47,19,56,33,62,50,26,0];
   const bodies=[22,33,14,38,26,46,25,36,19,41,28,17];
   for(let k=0;k<4;k++){
     for(let i=0;i<12;i++){
       const x=20+k*480+i*40;
       const y=293-steps[i]*2.25;
       const ht=bodies[i]*1.1;
       const rising=i===0||steps[i]>steps[i-1];
       const g=make('g',{class:'ambient-candle '+(rising?'ambient-primary':'ambient-secondary')},drift);
       make('line',{x1:x,y1:y-30-(i%3)*12,x2:x,y2:y+ht+28},g);
       make('rect',{x:x-9,y,width:18,height:ht,rx:2},g);
     }
   }
   const points=Array.from({length:49},(_,i)=>[20+i*40,345-steps[i%12]*2.25].join(' '));
   p('M'+points.join(' L'),'ambient-market-line',drift);
 }else if(theme==='sports'){
   // Parallel stylized track lanes, with small animated dashes suggesting speed.
   for(let i=0;i<9;i++){
     const shift=i*29;
     const d='M -80 '+(520-shift)+' C 245 '+(660-shift)+', 392 '+(94-shift)+', 815 '+(180-shift)+' S 1118 '+(520-shift)+', 1510 '+(148-shift);
     p(d,'ambient-race '+(i%2?'ambient-secondary':'ambient-primary'));
     if(i%2===0){
       const moving=p(d,'ambient-race-dash '+(i%3?'ambient-primary':'ambient-secondary'));
       moving.style.animationDelay=(-i*0.8)+'s';
     }
   }
   // The soft rounded stadium motif echoes a playing field without inventing score data.
   const track=make('g',{class:'ambient-secondary',transform:'translate(1140 205) rotate(-14)'},scene);
   make('rect',{x:-153,y:-88,width:306,height:176,rx:88,class:'ambient-race'},track);
   make('rect',{x:-129,y:-64,width:258,height:128,rx:64,class:'ambient-race'},track);
   make('path',{d:'M0 -64V64 M-75 0H75',class:'ambient-race'},track);
 }else if(theme==='people'){
   // A gently floating constellation signals human systems and interconnected data.
   const nodes=[[55,270],[128,120],[230,254],[345,135],[411,346],[520,250],[632,414],[759,238],[857,368],[963,165],[1100,276],[1204,95],[1298,268],[1377,455],[1141,477],[1016,554],[760,585],[484,580],[245,560],[80,650]];
   const g=make('g',{class:'ambient-float'},scene);
   for(let i=0;i<nodes.length;i++){
     const [x,y]=nodes[i];
     for(let j=i+1;j<nodes.length;j++)if(Math.hypot(x-nodes[j][0],y-nodes[j][1])<280){
       l(x,y,nodes[j][0],nodes[j][1],'ambient-link '+(i%3?'ambient-primary':'ambient-secondary'),g);
     }
     const dot=make('g',{class:(i%3?'ambient-primary':'ambient-secondary')},g);
     make('circle',{cx:x,cy:y,r:15+i%3*6,class:'ambient-link'},dot);
     make('circle',{cx:x,cy:y,r:3+i%4,class:'ambient-node ambient-pulse'},dot).style.animationDelay=(-i*.47)+'s';
     if(i%3===1)make('circle',{cx:x,cy:y,r:28,class:'ambient-link'},dot);
   }
 }else if(theme==='planet'){
   // Flowing contour lines and orbital rings, intentionally not a geographic map.
   const g=make('g',{class:'ambient-float'},scene);
   for(let i=0;i<10;i++){
     const y=95+i*37;
     const d='M-80 '+(y+110)+' C140 '+(y-120)+', 380 '+(y+225)+', 650 '+(y+20)+' S1000 '+(y+150)+', 1510 '+(y-40);
     p(d,'ambient-contour '+(i%3?'ambient-primary':'ambient-secondary'),g);
   }
   const orbit=make('g',{class:'ambient-secondary',transform:'translate(1160 300) rotate(-25)'},scene);
   for(let i=0;i<4;i++)make('ellipse',{cx:0,cy:0,rx:125+i*46,ry:55+i*25,class:'ambient-orbit'},orbit).style.animationDelay=(-i*1.2)+'s';
   make('circle',{cx:0,cy:0,r:86,class:'ambient-contour'},orbit);
 }
 document.body.insertBefore(pattern,document.body.firstChild);
 let paused=false;
 try{paused=localStorage.getItem('nagle-motion')==='paused'}catch(_){}
 document.body.dataset.motion=paused?'paused':'running';
 const toggle=document.createElement('button');
 toggle.type='button';
 toggle.className='motion-toggle';
 const render=()=>{document.body.dataset.motion=paused?'paused':'running';toggle.textContent=paused?'Resume background':'Pause background';};
 render();
 toggle.addEventListener('click',()=>{
   paused=!paused;render();
   try{localStorage.setItem('nagle-motion',paused?'paused':'running')}catch(_){}
 });
 const nav=document.querySelector('.main-nav');
 if(nav)nav.append(toggle);
}());
