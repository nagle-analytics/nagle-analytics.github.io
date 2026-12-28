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
 assert(contrast(match[1],"f0e7da")>=4.5,match[1]+" on paper");
 assert(contrast(match[1],match[2])>=4.5,match[1]+" on tint");
}
for(const [file,accent] of Object.entries(expected)){
 const html=fs.readFileSync(path.join(root,file),"utf8");
 assert(html.includes('data-theme="'+accent+'"'),file);
 const styles=[...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/gi)].map(m=>m[1]);
 assert(styles.includes("assets/css/theme.css?v=20261228-palettes"),file);
 assert(styles.at(-1)===(file==="index.html"?"assets/css/home.css?v=20261228-minimal":"assets/css/theme.css?v=20261228-palettes"),file+" stylesheet order");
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
assert(home.includes('linear-gradient(145deg,#faf7f0,#f6f1e9 70%,#f8f3ee)'));
console.log("Gallery wording, all nine matching line icons and lighter homepage verified.");
