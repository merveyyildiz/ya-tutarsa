import { at, LEN, ISLET } from './world/river.js';
import { SHIP, TARGETS } from './world/landmarks.js';
import { angDiff, clamp } from './core/util.js';
/* Yalnızca geliştirme sunucusunda yüklenir: konum atlama ve kare kaydetme yardımcıları */
export function debug() {
  const { e, G, ui } = window.__g; window.__err = []; const ce = console.error; console.error = (...a) => { window.__err.push(String(a.join(' ')).slice(0, 900)); ce(...a); }; addEventListener('error', (x) => window.__err.push('ERR ' + x.message + ' ' + (x.error?.stack || '').slice(0, 300)));
  const step = window.__step; window.__snap = async (n, w = 1280) => { step(0.0001); const c = document.createElement('canvas'); c.width = w; c.height = Math.round((w * e.canvas.height) / e.canvas.width); c.getContext('2d').drawImage(e.canvas, 0, 0, c.width, c.height); await fetch('http://127.0.0.1:5199/' + n + '.jpg', { method: 'POST', body: c.toDataURL('image/jpeg', 0.88) }); };
  window.__go = (tier = 'high') => { G.play(); G.hold = true; e.auto = false; e.setTier(tier); ui.el.title.style.transition = 'none'; ui.show('title', false); };
  window.__at = async (s, name, { d = 0, h = null, oy = 0, op = 0, dir = 1, n = 30, zoom = 1 } = {}) => { G.say(null); G.mode = 'play'; G.free = false; e.boat.place(s, d, dir); G.oy = oy; G.op = op; G.zoom = zoom; G.idle = -99; if (h !== null) { G.hour = h; G.sh = h; e.sky.setHour(h); } else { G.hour = 0; G.sh = undefined; } e.cam.position.copy(G.chasePos()); for (let i = 0; i < n; i++) step(0.033); G.say(null); if (name) await window.__snap(name); };
}
/** Kendi kendine oynayan sınama: bütün rotayı gerçek kurallarla geçer */
window.__auto = () => {
  const { e, G, ui } = window.__g, b = e.boat, I = { t: 0, r: 0, boost: false, v: 0, dx: 0, dy: 0, wheel: 0 }, A = { log: [], bumps: 0, tries: {}, shots: [] }; G.save = () => {}; G.input.poll = () => ({ ...I }); const say = (x) => A.log.push(`${G.t.toFixed(0)}s s=${b.s.toFixed(0)} ${x}`); const ob = G.bump.bind(G); G.ev.bump = (h) => { A.bumps++; say('ÇARPMA d=' + b.d.toFixed(1) + ' h=' + h.toFixed(1)); ob(h); };
  A.think = (dt) => {
    I.t = I.r = 0; I.boost = false; if (G.mode === 'card') { A.w = (A.w || 0) + dt; if (A.w > 1) { A.w = 0; say('pul: ' + Object.keys(G.ph).pop() + ' ★' + Object.values(G.ph).pop().stars); ui._card(); } return; }
    if (G.mode === 'photo') { A.pt += dt; const T = TARGETS[A.id], d = e.cam.position.distanceTo(T.p); if (A.pt > 0.3) G.pf = clamp((Math.atan(T.r / d / 0.62) * 360) / Math.PI, 14, 64); if (A.pt > 1.9 && !A.sn) { A.sn = 1; G.act('ok'); } if (A.pt > 3.5) { say('foto olmadı ' + A.id); G.photo(false); A.tries[A.id] = (A.tries[A.id] || 0) + 1; } return; }
    if (G.mode !== 'play') return; const n = G.near(); if (n && !G.ph[n.id] && (A.tries[n.id] || 0) < 3 && !G.shot) { const T = TARGETS[n.id], d = Math.hypot(T.p.x - b.x, T.p.z - b.z); if (d < T.far * 0.92 && Math.abs(n.s - b.s) < 48) { A.id = n.id; A.pt = 0; A.sn = 0; G.act('photo'); return; } }
    let dT = 0, v = 1; for (const [o, m] of [[ISLET, 1], [SHIP, -1]]) if (b.s > o.s - o.a - 30 && b.s < o.s + o.a + 8) dT = o.d + m * (o.b + 6); for (const p of G.px) if (!G.pax.has(p.id)) { const D = p.s - b.s; if (D > -6 && D < 46) { dT = p.side * (at(p.s).w / 2 - 4); v = D < 16 ? 0.28 : 0.7; } } const p = at(Math.min(LEN - 30, b.s + 15), dT), want = Math.atan2(-(p.z - b.z), p.x - b.x), da = angDiff(b.a, want); I.r = clamp(-da * 2.4, -1, 1); I.t = v; I.boost = v === 1 && !G.cur; if (b.s > LEN - 40) { I.t = 0; }
  };
  A.run = (sec, dt = 1 / 30) => { const n = Math.round(sec / dt); let pm = G.mode, ph = G.finale.ph; for (let i = 0; i < n; i++) { A.think(dt); window.__step(dt); if (G.mode !== pm || G.finale.ph !== ph) { say(`mod ${pm}→${G.mode} ${G.finale.ph}`); pm = G.mode; ph = G.finale.ph; } } return A.log.splice(0).join('\n') + `\n[${G.t.toFixed(0)}s s=${b.s.toFixed(0)} d=${b.d.toFixed(1)} v=${b.v.toFixed(1)} mod=${G.mode} taş=${G.st.size} yolcu=${[...G.pax]} saat=${e.sky.hour.toFixed(1)} çarpma=${A.bumps} hata=${window.__err.length ? window.__err.join('|').slice(0, 1200) : 0}]`; };
  return A;
};
