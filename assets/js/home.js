"use strict";
(() => {
const year = document.getElementById("year");
// The dashboard pages also contain year selectors; do not modify those.
if (year && year.tagName === "SPAN") year.textContent = new Date().getFullYear();

// The animation is decorative; the solid editorial content hides the canvas.
// Particles are constrained to the two uncovered margins, never under text.
const canvas = document.getElementById("dynamic-bg");
const ctx = canvas?.getContext("2d");
const main = document.getElementById("main-content");
const toggle = document.getElementById("motionToggle");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const narrow = window.matchMedia("(max-width: 900px)");
const colors = ["23,109,105", "36,94,132", "98,86,136", "130,96,43", "139,78,88"];
let width = 0, height = 0, gutters = [], particles = [], frame = 0;
let userPaused = false;
try { userPaused = window.localStorage.getItem("nagle-background-paused") === "true"; } catch (_) {}
let paused = reduced.matches || userPaused;

function reset() {
  if (!ctx) return;
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  width = window.innerWidth;
  height = window.innerHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const rect = main.getBoundingClientRect();
  gutters = [[0, Math.max(0, rect.left)], [Math.min(width, rect.right), width]]
    .filter(([a,b]) => b - a >= 24);
  particles = [];
  if (reduced.matches || narrow.matches) gutters = [];
  for (const [start,end] of gutters) {
    const count = Math.min(36, Math.max(8, Math.round((end-start)*height/4500)));
    for (let i=0;i<count;i++) particles.push({
      x:start + Math.random()*(end-start), y:Math.random()*height,
      vx:(Math.random()-.5)*.34, vy:(Math.random()-.5)*.34,
      r: .9 + Math.random()*1.7, start, end,
      color:colors[i%colors.length]
    });
  }
  toggle.hidden = gutters.length === 0 || reduced.matches;
  toggle.textContent = paused ? "Resume background animation" : "Pause background animation";
  draw();
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  for (const p of particles) {
    if (!paused && !document.hidden) {
      p.x += p.vx; p.y += p.vy;
      if (p.x <= p.start || p.x >= p.end) { p.vx *= -1; p.x = Math.max(p.start,Math.min(p.end,p.x)); }
      if (p.y <= 0 || p.y >= height) { p.vy *= -1; p.y = Math.max(0,Math.min(height,p.y)); }
    }
  }
  for (let i=0;i<particles.length;i++) {
    const p=particles[i];
    for (let j=i+1;j<particles.length;j++) {
      const q=particles[j];
      if (p.start !== q.start) continue;
      const dist=Math.hypot(p.x-q.x,p.y-q.y);
      if (dist<118) {
        ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y);
        ctx.strokeStyle=`rgba(${p.color},${.12*(1-dist/118)})`;
        ctx.lineWidth=1; ctx.stroke();
      }
    }
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
    ctx.fillStyle=`rgba(${p.color},0.44)`; ctx.fill();
  }
  frame = (!paused && !document.hidden && particles.length) ? requestAnimationFrame(draw) : 0;
}

if (ctx && main && toggle) {
  toggle.addEventListener("click", () => {
    paused = !paused;
    userPaused = paused;
    try { window.localStorage.setItem("nagle-background-paused", String(userPaused)); } catch (_) {}
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    toggle.textContent = paused ? "Resume background animation" : "Pause background animation";
    draw();
  });
  reduced.addEventListener("change", () => { paused = reduced.matches || userPaused; reset(); });
  document.addEventListener("visibilitychange", () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; draw();
  });
  window.addEventListener("resize", reset);
  reset();
}

})();
