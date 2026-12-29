"use strict";
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict"), crypto=require("node:crypto"), cp=require("node:child_process");
const root=path.resolve(__dirname,"..");
assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(root,"assets/vendor/d3-7.9.0.min.js"))).digest("hex"),"f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539");
let pageCount=0;
for(const file of fs.readdirSync(root).filter(n=>n.endsWith(".html"))){
 const html=fs.readFileSync(path.join(root,file),"utf8");pageCount++;
 assert(html.includes("Content-Security-Policy")&&html.includes("script-src 'self'")&&!html.includes("unsafe-eval"),file+" CSP");
 assert(html.includes(file==="market-intelligence.html"?'name="referrer" content="strict-origin-when-cross-origin"':'name="referrer" content="no-referrer"'),file+" referrer");
 assert(!/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(html),file+" inline script");
 for(const m of html.matchAll(/<script[^>]*\bsrc=["']([^"']+)["']/gi)){assert(/^assets\//.test(m[1]),file+" external script");assert(fs.existsSync(path.join(root,m[1].split("?")[0])),file+" missing script");}
 assert(!/<[^>]+\son\w+\s*=/i.test(html),file+" inline handler");
 for(const m of html.matchAll(/(?:href|src)=["']([^"']+)["']/gi)){
  const url=m[1];if(/^(?:https?:|mailto:|data:|#)/.test(url))continue;
  const local=url.split(/[?#]/)[0];if(local)assert(fs.existsSync(path.join(root,local)),file+" missing asset "+local);
 }
}
assert.equal(pageCount,11);
for(const file of fs.readdirSync(path.join(root,"assets/js")).filter(n=>n.endsWith(".js"))){
 const p=path.join(root,"assets/js",file),code=fs.readFileSync(p,"utf8");
 assert(!/\bd3\.csv(?:Parse)?\s*\(/.test(code),file+" dynamic CSV parser");
 assert(!/\b(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML\(/.test(code),file+" unsafe DOM sink");
 cp.execFileSync(process.execPath,["--check",p],{stdio:"inherit"});
}
cp.execFileSync("python3",[path.join(root,"scripts/refresh-data.py"),"--validate-current"],{stdio:"inherit"});
console.log("Static security and dataset regression checks passed");
