"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const theme=fs.readFileSync(path.join(root,"assets/css/theme.css"),"utf8");
const home=fs.readFileSync(path.join(root,"assets/css/home.css"),"utf8");
const expected={
 "index.html":"home","about.html":"reference","articles.html":"reference",
 "maps.html":"reference","viz-gallery.html":"reference","california-pesticides.html":"pur",
 "1-3-d-fumigation.html":"fumigation","california-pesticide-sales.html":"sales",
 "air-monitoring.html":"air","surface-water.html":"water","groundwater.html":"groundwater",
 "produce-residues.html":"residues","pesticide-enforcement.html":"enforcement","pesticide-illness.html":"illness"
};
function lum(h){const rgb=h.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722}
function contrast(a,b){return (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)}
for(const match of theme.matchAll(/--page-accent: #([a-f0-9]{6});[\s\S]*?--page-tint: #([a-f0-9]{6});/g)){
 assert(contrast(match[1],"f7f1e8")>=4.5,match[1]+" on paper");
 assert(contrast(match[1],match[2])>=4.5,match[1]+" on tint");
}
for(const [file,accent] of Object.entries(expected)){
 const html=fs.readFileSync(path.join(root,file),"utf8");
 assert(html.includes('data-theme="'+accent+'"'),file);
 const styles=[...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/gi)].map(m=>m[1]);
 assert(styles.includes("assets/css/theme.css?v=20261228-unified-motion"),file);
 assert(styles.includes("assets/css/navigation.css?v=20261228-dividers"),file);
 assert(styles.at(-1)===(file==="index.html"?"assets/css/home.css?v=20261228-unified-motion":"assets/css/theme.css?v=20261228-unified-motion"),file+" stylesheet order");
 for(const s of styles)assert(fs.existsSync(path.join(root,s.split("?")[0])),file+" missing "+s);
 assert(/<h1>[^]*?<em>[^]*?<\/em>[^]*?<\/h1>/.test(html),file+" emphasis");
 assert.equal((html.match(/aria-current="page"/g)||[]).length,1,file+" nav");
}
assert(fs.readFileSync(path.join(root,"pesticide-enforcement.html"),"utf8").includes("How California <em>oversees</em> pesticide use."));
assert(home.includes("background: var(--page-paper)"));
assert(home.includes("pointer-events: none"));
assert(theme.includes("prefers-reduced-motion"));
console.log("Editorial styles: 14 pages, versioned stylesheets, heading emphasis and accent contrast passed.");

const illness=fs.readFileSync(path.join(root,"pesticide-illness.html"),"utf8");
assert(illness.includes("<em>Pesticide illness</em><br>in California."));
const illnessScript=fs.readFileSync(path.join(root,"assets/js/pesticide-illness.js"),"utf8");
for(const color of ["#71528e","#4d3269","#cbb9df"]) assert(illnessScript.includes(color));
assert(!illnessScript.includes("#176d69")&&!illnessScript.includes("#b98246"));
const enforcement=fs.readFileSync(path.join(root,"assets/js/pesticide-enforcement.js"),"utf8");
assert(enforcement.includes('d3.interpolateRgb("#e5edf2","#435f75")'));
const homeHtml=fs.readFileSync(path.join(root,"index.html"),"utf8");
assert(homeHtml.includes('M4 10 16 3l12 7H4')&&homeHtml.includes('M3 10h17a4 4'));
assert(home.includes('linear-gradient(100deg,#176d69'));
console.log("Lilac illness, blue enforcement, custom well/wind icons and gradient wordmark passed.");

// Marketing copy must not imply continuously refreshed data.
for(const file of ["maps.html","viz-gallery.html"]){
 const text=fs.readFileSync(path.join(root,file),"utf8");
 assert(!/>[^<]*\blive\b[^<]*</i.test(text),file+" ambiguous visible live label");
 assert(text.includes("Published data"),file);
 assert(text.includes("publication dates vary by source"),file);
}
const cardIcons=[...homeHtml.matchAll(/<div class="card-icon">([^]*?)<\/div>/g)];
assert.equal(cardIcons.length,9);
for(const icon of cardIcons) {
 assert(icon[1].startsWith('<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"'),"Inconsistent gallery icon");
}
assert(!homeHtml.includes('>Explore featured visualization<')&&!homeHtml.includes('>View gallery<'));
assert(theme.includes('--page-paper: #f7f1e8;'));
assert.equal((theme.match(/--page-paper:/g)||[]).length,1);
assert(!home.includes('--page-paper:'));
for(const file of Object.keys(expected)) {
 const html=fs.readFileSync(path.join(root,file),"utf8");
 const animated=true;
 assert.equal(html.includes("data-background-motion"),animated,file+" animation opt-in");
 assert.equal(html.includes('id="dynamic-bg"'),animated,file+" canvas");
 assert.equal(html.includes('id="motionToggle"'),animated,file+" pause control");
 assert.equal(html.includes('assets/js/home.js?v=20261228-unified-motion'),animated,file+" animation script");
}
assert(theme.includes("body[data-background-motion]"));
assert(theme.includes("body[data-theme] footer"));

console.log("Gallery wording, all nine matching line icons and shared ivory and all fourteen animated pages verified.");

const vm=require("node:vm");
const motionScript=fs.readFileSync(path.join(root,"assets/js/home.js"),"utf8");
for(const [yearTag,isNarrow,isReduced] of [["SPAN",false,false],["SELECT",false,false],[null,false,false],[null,true,false],[null,false,true]]) {
 let scheduled=0; let listener; let arcs=0;
 const year={tagName:yearTag,textContent:"2024"};
 const toggle={hidden:true,addEventListener(type,fn){if(type==="click")listener=fn;}};
 const ctx={setTransform(){},clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){arcs++;}};
 const canvas={getContext(){return ctx;}};
 const main={getBoundingClientRect(){return {left:100,right:1300};}};
 const document={hidden:false,getElementById(id){return {year:yearTag?year:null,"dynamic-bg":canvas,"main-content":main,motionToggle:toggle}[id];},addEventListener(){}};
 const window={innerWidth:1400,innerHeight:900,devicePixelRatio:1,matchMedia(q){return {matches:q.includes("max-width")?isNarrow:isReduced,addEventListener(){}};},addEventListener(){}};
 vm.runInNewContext(motionScript,{document,window,requestAnimationFrame(){scheduled++;return scheduled;},cancelAnimationFrame(){scheduled--;}});
 if(yearTag==="SELECT")assert.equal(year.textContent,"2024");
 if(yearTag==="SPAN")assert.equal(year.textContent,new Date().getFullYear());
 if(isNarrow||isReduced){assert.equal(scheduled,0);assert(toggle.hidden);assert.equal(arcs,0);}
 else{assert.equal(scheduled,1);assert(!toggle.hidden);assert(arcs>0);listener();assert.equal(scheduled,0);assert.equal(toggle.textContent,"Resume background animation");listener();assert.equal(scheduled,1);}
}
console.log("Decorative motion works with and without home copyright; pause, narrow screens and reduced motion passed.");

const nav=fs.readFileSync(path.join(root,"assets/css/navigation.css"),"utf8");
assert(nav.includes("background: #fcf8f2"));
assert(nav.includes("box-sizing: border-box"));
assert(nav.includes("min-height: 0; height: auto"));
assert(nav.includes("min-height: 28px"));
assert(nav.includes('a[aria-current="page"]'));
assert(contrast("435057","fcf8f2")>=4.5);
assert(contrast("293f45","fcf8f2")>=4.5);
let normalized=null;
for(const file of Object.keys(expected)) {
 const html=fs.readFileSync(path.join(root,file),"utf8");
 const header=html.match(/<header class="nav site-nav">[^]*?<\/header>/)[0];
 const links=[...header.matchAll(/<a[^>]*href="([^"]+)"[^>]*>/g)].map(m=>m[1]);
 assert.equal(links.length,16,file);
 if(!normalized) normalized=links;
 else assert.deepEqual(links,normalized,file+" identical navigation destinations");
}
console.log("Shared warm navigation, consistent destinations, contrast and sizing tokens verified.");

assert(nav.includes("font: 650 13px/17px"));
for(const group of ["california-pesticides.html","air-monitoring.html","produce-residues.html","articles.html"]) assert(nav.includes('[href="'+group+'"]'));
assert(nav.includes('background: #c8bfb1; pointer-events: none;'));
console.log("Larger labels and original four group dividers verified.");

const feature=homeHtml.match(/<section id="featured"[^>]*>[^]*?<\/section>/)[0];
assert(feature.includes('class="feature-copy is-featured"'));
assert(feature.includes('class="feature-preview"'));
assert(!feature.includes('class="pesticide-feature"'));
assert(feature.includes("Explore the atlas"));
assert(home.includes(".home .is-featured"));
console.log("Compact featured atlas and untouched dashboard year controls verified.");
