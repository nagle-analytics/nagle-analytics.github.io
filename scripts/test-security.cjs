"use strict";
const assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
global.d3=require("../assets/vendor/d3-7.9.0.min.js");require("../assets/js/security.js");
const s=global.NagleSecurity;
for(const value of ["javascript:alert(1)","https://www.cdpr.ca.gov.evil.invalid/a","https://evil.invalid","http://www.cdpr.ca.gov/","https://user:pass@www.cdpr.ca.gov/","https://www.cdpr.ca.gov:444/"])assert.equal(s.sourceUrl(value),null);
assert.equal(s.sourceUrl("https://www.cdpr.ca.gov/data.csv"),"https://www.cdpr.ca.gov/data.csv");
for(const v of ["=1+1","+SUM(A1:A2)","-cmd","@SUM(A1)","\t1","  =1","＝1"])assert.equal(s.spreadsheetCell(v),"'"+v);
for(const v of [-1,"-2.1",0,"+3.25","ABC-1","1+2",null])assert.equal(s.spreadsheetCell(v),v);
const d=s.parseCsv('a,b\n"alpha,beta",-2\nz,4',d3.autoType);assert.equal(d[0].a,"alpha,beta");assert.equal(d[0].b,-2);assert.deepEqual(d.columns,["a","b"]);
assert.throws(()=>s.parseCsv("a,a\n1,2"),/header/);assert.throws(()=>s.parseCsv("__proto__,a\n1,2"),/header/);assert.throws(()=>s.parseCsv("a,b\n1"),/column count/);
assert.equal(s.csvFormat([{a:"=1",b:-2}]),"a,b\n'=1,-2");
assert.equal(s.csvFormat([{a:"\"x,=SUM(A1)"}]),'a\n"""x,=SUM(A1)"');
console.log("Security helper tests passed.");

const repo=path.resolve(__dirname,"..");
const crypto=require("node:crypto");
const digest=crypto.createHash("sha256").update(fs.readFileSync(path.join(repo,"assets/vendor/d3-7.9.0.min.js"))).digest("hex");
assert.equal(digest,"f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539");
for(const file of fs.readdirSync(repo).filter(n=>n.endsWith(".html"))){
 const html=fs.readFileSync(path.join(repo,file),"utf8");
 assert(html.includes("Content-Security-Policy")&&html.includes("script-src 'self'")&&!html.includes("unsafe-eval"),file+" CSP");
 assert(html.includes('name="referrer" content="no-referrer"'),file+" referrer");
 assert(!/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(html),file+" inline script");
 for(const m of html.matchAll(/<script[^>]*\bsrc=["']([^"']+)["']/gi)){assert(/^assets\//.test(m[1]),file+" external script");assert(fs.existsSync(path.join(repo,m[1].split("?")[0])),file+" missing script");}
 assert(!/<[^>]+\son\w+\s*=/i.test(html),file+" inline handler");
}
for(const file of fs.readdirSync(path.join(repo,"assets/js")).filter(n=>n.endsWith(".js")&&n!=="security.js")){
 const code=fs.readFileSync(path.join(repo,"assets/js",file),"utf8");
 assert(!/\bd3\.csv(?:Parse)?\s*\(/.test(code),file+" dynamic CSV parser");
 assert(!/\b(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML\(/.test(code),file+" unsafe DOM sink");
}
console.log("Static security regression checks passed.");
function inspectCsv(dir) {
  for(const item of fs.readdirSync(dir,{withFileTypes:true})){
    const file=path.join(dir,item.name);
    if(item.isDirectory())inspectCsv(file);
    else if(item.name.endsWith(".csv")){
      const records=s.parseCsv(fs.readFileSync(file,"utf8"));
      for(const row of records)for(const value of Object.values(row)){
        assert.equal(s.spreadsheetCell(value),value,file+" contains formula-like CSV text");
      }
    }
  }
}
inspectCsv(path.join(repo,"data"));
console.log("Published static CSV formula scan passed.");

// Validate the static section data joins and source pin when present, without
// installing dependencies or granting the CI workflow additional permissions.
if(fs.existsSync(path.join(repo,"data/pesticides/sections/index.json"))) {
  require("node:child_process").execFileSync("python3",[path.join(repo,"scripts/test-pur-sections.py")],{stdio:"inherit"});
}
if(fs.existsSync(path.join(repo,"scripts/test-pur-basemap.cjs"))) {
  require("node:child_process").execFileSync(process.execPath,[path.join(repo,"scripts/test-pur-basemap.cjs")],{stdio:"inherit"});
}

// Keep shared editorial styles linked and accessible across every public page.
require("./test-editorial.cjs");
