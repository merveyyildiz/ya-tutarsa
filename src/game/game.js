import * as THREE from 'three';
import { U } from '../core/shared.js';
import { C, angDiff, clamp, damp, lerp, mat4, rng, smooth } from '../core/util.js';
import { BRIDGES, ISLET, LEN, at, ground, query } from '../world/river.js';
import { SHIP, TARGETS, MIDAS } from '../world/landmarks.js';
import { boulder } from '../world/geo.js';
import { std } from '../core/shared.js';
import { crowdU } from '../world/life.js';
import { LINES, PAX, PEOPLE, RANKS, STOPS, VOICE } from './story.js';
import { Finale } from './finale.js';

const KEY = 'ya-tutarsa-1', NST = 27, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Nehir boyunca günün saati */
const HOURS = [[100, 15.5], [540, 16.7], [800, 17.7], [980, 18.4], [1100, 18.95], [1230, 19.35], [1330, 19.95], [1560, 20.7], [LEN, 21.6]];
const hourAt = (s) => { let i = 0; while (i < HOURS.length - 2 && s > HOURS[i + 1][0]) i++; const [a, x] = HOURS[i], [b, y] = HOURS[i + 1]; return lerp(x, y, clamp((s - a) / (b - a))); };

export class Game {
  constructor(e, ui, au) {
    this.e = e; this.ui = ui; this.au = au; this.mode = 'load'; this.t = 0; this.oy = 0; this.op = 0; this.zoom = 1; this.idle = 0; this.shake = 0; this.fin = 0; this.inp = {}; this.ev = { lanterns: 0, quack: () => this.quack(), wall: () => {}, bump: (h) => this.bump(h) }; this.ph = {}; this.st = new Set(); this.pax = new Set(); this.said = new Set(); this.hour = 15.5; this.q = []; this.cur = null; this.free = false; this.tq = new THREE.Quaternion(); this.m4 = new THREE.Matrix4(); this.photoT = 0; this.waveH = 0; this.finale = new Finale(this); this.paused = false;
    this.makeStones(); this.makePax(); e.boat.board('hoca'); e.boat.board('elif'); e.boat.place(112, 3.5, 1);
  }

  makeStones() {
    const R = rng(271), g = boulder(5, 2, 0.4); if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); this.sp = []; let s = 135; const step = (LEN - 230) / NST;
    for (let i = 0; i < NST; i++, s += step) { let q = s + R.range(-10, 10); for (const b of BRIDGES) if (Math.abs(q - b.s) < 12) q = b.s + 14; const hw = at(q).w / 2; let d = R.range(-0.62, 0.62) * (hw - 3); if (Math.abs(q - ISLET.s) < ISLET.a + 6 && Math.abs(d) < ISLET.b + 4) d = Math.sign(d || 1) * (ISLET.b + 7); if (Math.abs(q - SHIP.s) < SHIP.a + 5 && Math.abs(d - SHIP.d) < SHIP.b + 4) d = SHIP.d - SHIP.b - 7; const p = at(q, d); this.sp.push({ x: p.x, z: p.z, s: q, r: R() * 6, k: 0 }); }
    this.sm = new THREE.InstancedMesh(g, std({ name: 'luletasi', rough: 0.42, frag: 'totalEmissiveRadiance += vec3(.95, .97, 1.0) * (.10 + .38 * uNight) + vec3(1., .9, .6) * pow(max(0., sin(uTime * 2.2 + vWPos.x)), 22.) * .8;' }), NST); this.sm.frustumCulled = false; this.sm.castShadow = false; this.e.root.add(this.sm);
  }
  makePax() {
    const b = this.e.boat; this.px = PAX.map((p) => { const a = at(p.s), hw = a.w / 2, P = b.cast[p.id], d = p.side * (hw + 0.2), q = at(p.s, d); const o = { ...p, x: q.x, z: q.z, y: 0.76, P, fl: 0 }; if (p.id === 'midas') { o.y = Math.max(0.3, ground(q.x, q.z)); } this.e.root.add(P.g); P.g.position.set(q.x, o.y, q.z); P.g.rotation.set(0, Math.atan2(-a.nx * p.side, -a.nz * p.side), 0); P.g.visible = true; P.sit(false); return o; });
  }

  /* ---------- akış ---------- */
  title() { this.mode = 'title'; this.ui.show('title', true); this.e.boat.place(150, 1.5, 1); this.load(); }
  play() { this.au.start(); this.ui.stones(this.st.size, NST); this.ui.show('title', false); this.ui.show('tools', true); this.ui.show('river', true); this.mode = 'play'; this.e.cam.position.copy(this.chasePos()); this.camP = this.e.cam.position.clone(); if (this.free) { this.goal(); return; } if (this.said.has('intro')) { this.say([['mico', 'Kaldığımız yerden devam, kaptan!']]); this.goal(); } else { this.e.boat.place(112, 3.5, 1); this.e.cam.position.copy(this.chasePos()); this.said.add('intro'); this.say(LINES.intro, () => this.goal()); } this.goal(); }
  next() { return STOPS.find((s) => !this.ph[s.id]); }
  goal() {
    if (this.mode === 'finale' || this.finale.on) return; const n = this.next(); this.tgt = n || null; if (this.free) return this.ui.goal('Serbest gezinti', document.body.classList.contains('touch') ? 'Yüksel düğmesini basılı tut' : '<em>E</em> yüksel, <em>Q</em> alçal, <em>Shift</em> hızlan');
    if (!n) { this.ui.goal('Midas’ın gölüne git', 'Hoca kazanın başında bekliyor'); return; } const D = n.s - this.e.boat.s, a = Math.abs(D); this.ui.goal(n.name, `<em>${a < 25 ? 'Burası' : Math.round(a / 10) * 10 + ' m ' + (D > 0 ? 'ileride' : 'geride')}</em>${n.side ? ', ' + n.side + ' kıyıda' : ''}<br>${n.hint}`);
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ ph: this.ph, st: [...this.st], pax: [...this.pax], said: [...this.said], hour: this.hour, s: this.e.boat.s, free: this.free })); } catch { /* depolama kapalı olabilir */ } }
  load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* yok */ } const go = document.getElementById('go'); if (!d || !d.said || !d.said.includes('intro')) return; go.textContent = 'Kaldığın yerden devam et'; const n = document.createElement('button'); n.className = 'cta'; n.style.cssText = 'background:#0d3a43;box-shadow:0 6px 0 #04191d'; n.textContent = 'Baştan başla'; go.after(n);
    const s0 = clamp(d.s || 112, 100, LEN - 40); n.onclick = () => { try { localStorage.removeItem(KEY); } catch { /* yok */ } this.play(); }; go.onclick = () => { this.ph = d.ph || {}; this.st = new Set(d.st); this.said = new Set(d.said); this.free = !!d.free; this.hour = d.hour || 15.5; for (const id of d.pax || []) { this.pax.add(id); this.e.boat.board(id); } this.e.boat.place(s0, 0, 1); this.ui.stones(this.st.size, NST); this.play(); };
  }
  travel(id) { const st = STOPS.find((x) => x.id === id); this.ui.close(); if (!st || this.finale.on || this.mode === 'finale') return; const s = clamp((st.at ? st.at[0] : st.s - 42), 100, LEN - 60); this.fade(() => { this.e.boat.place(s, 0, 1); this.e.boat.y = 0; this.fly = 0; this.oy = this.op = 0; this.e.cam.position.copy(this.chasePos()); this.say(null); this.goal(); }); }
  fade(fn) { this.fd = 1; this.fdFn = fn; }

  /* ---------- konuşma ---------- */
  say(lines, done) { if (!lines) { this.q = []; this.cur = null; this.ui.say(null); this.dn = null; return; } const ok = lines.filter(([w]) => ['mico', 'hoca', 'elif'].includes(w) || this.e.boat.aboard.has(w) || this.pax.has(w)); this.q.push(...ok); if (done) this.q.push([null, done]); if (!this.cur) this.adv(); }
  adv() { const l = this.q.shift(); if (!l) { this.cur = null; this.ui.say(null); return; } if (!l[0]) { this.cur = null; this.ui.say(null); l[1](); if (!this.cur && this.q.length) this.adv(); return; } const [w, s] = l; this.cur = { w, s, t: 0, n: 0, d: 1.7 + s.length * 0.052 }; this.ui.say(w, ''); this.ui.show('talk', true); this.au.talk(VOICE[w], Math.ceil(s.length / 4.2)); const P = this.e.boat.cast[w]; if (P) P.talkT = Math.min(3.4, s.length * 0.05 + 0.4); }
  skip() { if (!this.cur) return; const c = this.cur; if (c.n < c.s.length) { c.n = c.s.length; c.t = Math.max(c.t, c.d - 1.6); this.ui.say(c.w, c.s); } else { this.au.click(); this.adv(); } }
  talk(dt) { const c = this.cur; if (!c) return; c.t += dt; const n = Math.min(c.s.length, Math.floor(c.t * 46)); if (n > c.n) { c.n = n; this.ui.say(c.w, c.s.slice(0, n)); } if (c.t > c.d) this.adv(); }
  quack() { if ((this.qk || 0) > this.t) return; this.qk = this.t + 1.2; this.au.quack(); if (Math.abs(this.e.boat.v) > 7 && !this.said.has('duck') && !this.cur) { this.said.add('duck'); this.say(LINES.duck); } }
  bump(h) { this.au.bump(); this.shake = Math.min(1, h / 9); this.bn = (this.bn || 0) + 1; if (!this.cur) { const l = LINES.bump.filter(([w]) => w === 'mico' || w === 'hoca' || this.pax.has(w)); this.say([l[(this.bn - 1) % l.length]]); } }

  /* ---------- eylemler ---------- */
  act(a, x) {
    if (this.mode === 'load' || this.mode === 'title') { if (a === 'ok' && this.mode === 'title') document.getElementById('go').click(); return; } const ui = this.ui;
    if (a === 'esc') { if (ui.cur) return ui.close(); if (this.mode === 'photo') return this.photo(false); if (this.mode === 'card' || this.mode === 'end') return; return ui.open('set'); } if (a === 'album') { if (ui.cur) return ui.close(); if (this.mode === 'play') ui.open('album'); return; }
    if (ui.cur || this.paused) return; if (this.mode === 'card') { if (a === 'ok') ui._card(); return; }
    if (this.mode === 'photo') { if (a === 'ok' || a === 'photoTouch' || (a === 'tap' && x !== 'touch')) return this.snap(); if (a === 'photo' || (a === 'tap' && x === 'touch')) return this.photo(false); return; }
    if (a === 'horn') return this.horn(); if (a === 'ok') return this.skip(); if (this.mode !== 'play') return; if (a === 'photo' || a === 'photoTouch') return this.photo(true); if (a === 'reset') { const b = this.e.boat; this.fade(() => b.place(clamp(b.s, 100, LEN - 60), 0, 1)); }
  }
  horn() { if ((this.hn || 0) > this.t) return; this.hn = this.t + 0.9; this.au.horn(); crowdU.uWave.value = 1.4; for (const p of this.px) p.P.waveT = 2; const b = this.e.boat; for (let i = 0; i < 12; i++) this.e.water.drop(b.x + Math.cos(i * 0.52) * 5, b.z + Math.sin(i * 0.52) * 5, 0.8, 0.03, 0); }

  photo(on) {
    document.body.classList.toggle('photo', on);
    if (on) { const b = this.e.boat, n = this.near(); this.mode = 'photo'; this.pf = 46; this.input.free = true; const c = this.e.cam; const e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ'); this.py = e.y; this.pp = clamp(e.x, -0.2, 0.3); if (n) { const p = TARGETS[n.id].p, o = this.eye(); this.aimY = Math.atan2(-(p.x - o.x), -(p.z - o.z)); this.aimP = Math.atan2(p.y - o.y, Math.hypot(p.x - o.x, p.z - o.z)); this.aimT = 0.9; } else this.aimT = 0; this.ui.show('river', false); this.ui.show('goal', false); this.ui.hint(''); if (!document.body.classList.contains('touch')) try { const r = this.e.canvas.requestPointerLock?.(); r && r.catch && r.catch(() => {}); } catch { /* kilitsiz de oynanır */ } this.photoT = 0; if (!this.said.has('ph1')) { this.said.add('ph1'); } }
    else { this.mode = 'play'; this.input.free = false; this.ui.view(false); this.ui.show('river', true); document.exitPointerLock?.(); this.goal(); }
  }
  eye() { return V(1.1, 3.15, 0).applyMatrix4(this.e.boat.g.matrixWorld); }
  near() { const b = this.e.boat; let best = null, bd = 1e9; for (const s of STOPS) { const T = TARGETS[s.id]; if (!T) continue; const d = Math.hypot(T.p.x - b.x, T.p.z - b.z); const w = d / T.far + (this.ph[s.id] ? 0.6 : 0); if (d < T.far * 1.08 && w < bd) { bd = w; best = s; } } return best; }
  frameScore() {
    const c = this.e.cam, v = V(); let best = null; for (const s of STOPS) { const T = TARGETS[s.id]; if (!T) continue; const d = c.position.distanceTo(T.p); v.copy(T.p).project(c); const f = T.r / (d * Math.tan((c.fov * Math.PI) / 360)); const off = Math.max(Math.abs(v.x) * 0.9, Math.abs(v.y)); if (v.z > 1 || off > 0.62) continue; const far = d > T.far * 1.1, small = f < 0.17; const cen = 1 - off / 0.62, fill = f > 0.32 && f < 1.35; const stars = 1 + (cen > 0.42 ? 1 : 0) + (fill ? 1 : 0), q = { st: s, stars, ok: !far && !small, far, small, k: cen + (this.ph[s.id] ? 0 : 1.5) + (far || small ? -2 : 0) }; if (!best || q.k > best.k) best = q; } return best;
  }
  snap() { if (this.photoT < 0.35 || this.shot) return; this.shot = this.frameScore() || { ok: false }; }
  took() {
    const q = this.shot; this.shot = null; this.au.shutter(); this.ui.flash(); const el = this.e.boat.cast.elif; el.waveT = 1; if (!q.ok) { this.ui.hint(q.far ? 'Biraz daha yaklaş' : q.small ? 'Yakınlaştır, küçük kaldı' : 'Güzel kare, ama seride yeri yok'); this.hintHold = this.t + 1.8; return; }
    const img = this.e.grab(), id = q.st.id, i = STOPS.indexOf(q.st), old = this.ph[id], first = !old; document.exitPointerLock?.(); this.input.free = false; this.ui.view(false); document.body.classList.remove('photo'); this.mode = 'card'; this.au.stamp(); this.ph[id] = { img: !old || q.stars >= old.stars ? img : old.img, stars: Math.max(q.stars, old ? old.stars : 0) };
    this.ui.card(i, img, q.stars, first, () => { this.mode = 'play'; this.au.click(); this.ui.show('river', true); this.save(); this.goal(); if (first) this.say(LINES.afterPhoto[id]); });
  }

  collect() {
    const b = this.e.boat; this.sp.forEach((s, i) => { if (this.st.has(i)) return; const D = Math.hypot(s.x - b.x, s.z - b.z); if (D < 3.3 && b.y < 1.5) { this.st.add(i); s.k = 1; this.au.pick(); this.ui.stones(this.st.size, NST); if (!this.said.has('stone')) { this.said.add('stone'); if (!this.cur) this.say(LINES.stone); } } });
    this.sp.forEach((s, i) => { let y = 0.10 + Math.sin(this.t * 1.7 + s.r) * 0.05, k = 0.62; if (this.st.has(i)) { s.k = Math.max(0, s.k - this.dt * 1.7); y += (1 - s.k) * 3; k *= s.k; } this.sm.setMatrixAt(i, mat4(s.x, y, s.z, s.r + this.t * 0.25 + (this.st.has(i) ? (1 - s.k) * 9 : 0), k, k * 0.75, k, 0.1, Math.sin(this.t * 1.3 + s.r) * 0.12)); }); this.sm.instanceMatrix.needsUpdate = true;
  }
  passengers(dt) {
    const b = this.e.boat; for (const p of this.px) { if (this.pax.has(p.id)) continue; const D = Math.hypot(p.x - b.x, p.z - b.z); p.P.g.visible = D < 260; if (D > 260) continue; if (p.fl > 0) { p.fl += dt / 0.95; const k = Math.min(1, p.fl), [sx, sy, sz] = b.seat[p.id], q = V(sx, sy, sz).applyMatrix4(b.g.matrixWorld); p.P.g.position.set(lerp(p.x, q.x, k), lerp(p.y, q.y, k) + Math.sin(k * Math.PI) * 1.7, lerp(p.z, q.z, k)); if (k >= 1) { this.pax.add(p.id); b.board(p.id); b.shake = 0.4; this.au.stamp && this.au.tone(200, 90, 0.12, 0.2); this.e.water.drop(b.x, b.z, 2, 0.08, 0); this.say(p.say, () => this.goal()); this.save(); } p.P.update(dt, this.t); continue; }
      if (D < 34 && (p.wv || 0) < this.t) { p.wv = this.t + 3.2; p.P.waveT = 2.2; } p.P.update(dt, this.t); if (D < 12.5 && Math.abs(b.v) < 4.6 && this.mode === 'play') { p.fl = 0.001; b.v *= 0.4; } }
  }

  /* ---------- kamera ---------- */
  chasePos() {
    const b = this.e.boat, a = b.a + Math.PI + this.oy; let r = 10.4 * this.zoom + Math.abs(b.v) * 0.10, p = 0.36 + this.op; let y = b.y + Math.sin(p) * r + 0.9; const br = Math.min(...BRIDGES.map((q) => Math.abs(q.s - (b.s - Math.cos(this.oy) * r * 0.5)))); const low = b.y < 3 ? smooth(22, 9, br) : 0; y = lerp(y, Math.min(y, 2.75), low); const c = V(b.x + Math.cos(a) * Math.cos(p) * r, Math.max(b.y > 3 ? 1.2 : 0.7, y), b.z - Math.sin(a) * Math.cos(p) * r);
    if (b.y < 3) { const q = query(c.x, c.z, -1, {}), lim = q.w / 2 - 1.4; if (!q.end && Math.abs(q.d) > lim) { const n = at(q.s), o = Math.abs(q.d) - lim, sg = Math.sign(q.d), hold = smooth(13, 9, y); c.x -= n.nx * sg * o * hold; c.z -= n.nz * sg * o * hold; const near = Math.hypot(c.x - b.x, c.z - b.z); if (near < 7) c.y += (7 - near) * 0.55 * (1 - low); } } else c.y = Math.max(c.y, ground(c.x, c.z) + 1.5); return c;
  }
  look(p, dt, k = 7) { const c = this.e.cam; this.m4.lookAt(c.position, p, c.up); this.tq.setFromRotationMatrix(this.m4); dt > 0 ? c.quaternion.slerp(this.tq, 1 - Math.exp(-dt * k)) : c.quaternion.copy(this.tq); }
  fov(f, dt) { const c = this.e.cam; const asp = c.aspect < 1 ? 1.28 : 1; const n = damp(c.fov, Math.min(82, f * asp), 3, dt); if (Math.abs(n - c.fov) > 0.01) { c.fov = n; c.updateProjectionMatrix(); } }
  camera(dt) {
    const { cam, boat: b, post } = this.e, I = this.inp; post.dof.amount = damp(post.dof.amount, this.mode === 'title' ? 0.35 : this.mode === 'photo' ? 0.55 : 0, 4, dt);
    if (this.mode === 'title') { const t = this.t * 0.03; const s = 172 + ((this.t * 3.1) % 330), k = Math.sin(this.t * 0.07); const p = at(s, k * 4), q = at(Math.min(LEN, s + 34), -k * 5); const br = Math.min(...BRIDGES.map((x) => Math.abs(x.s - s))); const y = lerp(7.5 + Math.sin(t * 3) * 1.5, 2.6, smooth(26, 10, br)) + (Math.abs(s - ISLET.s) < 50 ? 5 * smooth(50, 30, Math.abs(s - ISLET.s)) : 0); this.ty = damp(this.ty ?? y, y, 1.2, dt); if (Math.abs((this.ls ?? s) - s) > 20) cam.position.set(p.x, y, p.z); this.ls = s; cam.position.set(p.x, this.ty, p.z); this.look(V(q.x, 3.4, q.z), this.t < 0.2 ? 0 : dt, 2); this.fov(52, dt); post.dof.focus = 34; return; }
    if (this.mode === 'photo') { const o = this.eye(); cam.position.lerp(o, 1 - Math.exp(-dt * 12)); const z = cam.fov / 60; if (this.aimT > 0) { this.aimT -= dt; if (Math.abs(I.dx) + Math.abs(I.dy) > 12) this.aimT = 0; const k = 1 - Math.exp(-dt * 6); this.py += angDiff(this.py, this.aimY) * k; this.pp += (this.aimP - this.pp) * k; } this.py -= I.dx * 0.0026 * z + (I.r || 0) * dt * 0.9 * z; this.pp = clamp(this.pp - I.dy * 0.0026 * z + (I.t || 0) * dt * 0.7 * z, -0.7, 1.1); if (document.pointerLockElement !== this.e.canvas && !document.body.classList.contains('touch') && !this.input.drag) { const [ex, ey] = this.input.edge, w = (v) => Math.sign(v) * smooth(0.8, 1, Math.abs(v)); this.py -= w(ex) * dt * 0.9 * z; this.pp = clamp(this.pp - w(ey) * dt * 0.6 * z, -0.7, 1.1); } this.pf = clamp(this.pf * Math.exp(I.wheel * 0.12), 14, 64); cam.quaternion.setFromEuler(new THREE.Euler(this.pp + Math.sin(this.t * 1.1) * 0.0022, this.py + Math.sin(this.t * 0.8) * 0.0026, b.roll * 0.15, 'YXZ')); const n = damp(cam.fov, this.pf, 9, dt); cam.fov = n; cam.updateProjectionMatrix(); const q = this.frameScore(); post.dof.focus = damp(post.dof.focus, q ? cam.position.distanceTo(TARGETS[q.st.id].p) : 60, 5, dt); this.photoT += dt; this.ui.view(true, q && q.ok, q ? (q.ok ? q.st.name + '  ' + '★'.repeat(q.stars) + '☆'.repeat(3 - q.stars) : q.far ? q.st.name + ': yaklaş' : q.st.name + ': yakınlaştır') : 'Seriden bir yer ara'); return; }
    // takip
    this.zoom = clamp(this.zoom * Math.exp(I.wheel * 0.1), 0.62, 2.3); if (I.dx || I.dy) { this.oy -= I.dx * 0.0052; this.op = clamp(this.op + I.dy * 0.0036, -0.3, 0.95); this.idle = 0; } else if (!this.input.drag) this.idle += dt; if (this.idle > 2.2 && Math.abs(b.v) > 1.5) { this.oy = damp(angDiff(0, this.oy), 0, 1.3, dt); this.op = damp(this.op, 0, 1.0, dt); }
    const c = this.chasePos(); cam.position.lerp(c, 1 - Math.exp(-dt * 6)); const hd = V(Math.cos(b.a), 0, -Math.sin(b.a)), w = Math.max(0, Math.cos(this.oy)); this.look(V(b.x + hd.x * 5.2 * w, b.y + 2.15 + (this.op < 0 ? -this.op * 6 : 0), b.z + hd.z * 5.2 * w), dt, 9); this.fov(58 + smooth(8, 15, Math.abs(b.v)) * 9, dt); post.dof.focus = cam.position.distanceTo(V(b.x, b.y + 1.4, b.z));
  }

  home() { this.mode = 'home'; this.cam0 = 0; const b = this.e.boat; this.say(null); this.say(LINES.home, () => { this.mode = 'end'; let stars = 0; for (const s of STOPS) stars += this.ph[s.id]?.stars || 0; const pts = stars + this.st.size, r = RANKS.filter(([n]) => pts >= n).pop()[1]; this.free = true; this.save(); this.ui.end({ rank: r, ph: this.ph, stones: this.st.size, tot: NST, stars }, () => { this.mode = 'play'; this.ui.show('river', true); this.ui.show('tools', true); this.goal(); b.v = 0; document.getElementById('hourbox').style.display = ''; }); }); }

  freeFly(dt, inp) {
    const b = this.e.boat; this.alt = clamp((this.alt || 0) + inp.v * dt * 14, 0, 85); const q = query(b.x, b.z, -1, {}), over = !q.end && Math.abs(q.d) < q.w / 2 - 2.5; const g = over ? 0 : ground(b.x, b.z) + 9; if (b.y < 0.6 && this.alt < 0.6 && over) { if (b.y !== 0) { b.y = 0; this.au.splash(0.5); for (let i = 0; i < 14; i++) this.e.water.drop(b.x + Math.random() * 6 - 3, b.z + Math.random() * 6 - 3, 1, 0.2 * (Math.random() - 0.4), 0.8); } return false; }
    let nb = 0; for (const x of BRIDGES) if (Math.abs(x.s - q.s) < 16) nb = 11; const want = Math.max(this.alt, over ? nb * (this.alt > 2 ? 1 : 0) : g); if (!over) this.alt = Math.max(this.alt, g); b.y = damp(b.y, want < 0.5 ? 0 : want, 1.6, dt); b.thr = damp(b.thr, inp.t, 2, dt); b.rud = damp(b.rud, inp.r, 4, dt); b.v = damp(b.v, b.thr * (inp.boost ? 34 : 19), 0.9, dt); b.a -= b.rud * 0.85 * dt; const ob = Math.max(Math.abs(b.x - 130) - 930, Math.abs(b.z) - 250, 0); if (ob > 0) b.a += angDiff(b.a, Math.atan2(b.z, 130 - b.x)) * (1 - Math.exp(-dt * Math.min(1.6, ob / 40))); b.x = clamp(b.x + Math.cos(b.a) * b.v * dt, -960, 1160); b.z = clamp(b.z - Math.sin(b.a) * b.v * dt, -330, 330); b.pitchT = clamp((want - b.y) * 0.03, -0.25, 0.3); b.s = q.s; b.d = q.d; return true;
  }

  pause(on) { this.paused = on; this.au.suspend(on && false); if (on) document.exitPointerLock?.(); }

  update(dt, rt) {
    this.dt = dt; this.t += dt; const { e } = this, b = e.boat, I = (this.inp = this.input.poll()); if (this.paused) { I.t = I.r = I.v = 0; I.dx = I.dy = I.wheel = 0; I.boost = false; dt *= 0.0; }
    const play = this.mode === 'play'; const free = this.mode === 'title' || this.mode === 'load'; let fly = false; U.uWind.value = 1;
    if (dt > 0) {
      if (this.free && play) fly = this.freeFly(dt, I); if (!fly) b.pitchT = this.finale.on ? b.pitchT : 0;
      if (this.finale.on) this.finale.update(dt); else if (!fly) { const c = play ? I : { t: 0, r: 0 }; b.drive(dt, c, e.water, this.ev); }
      b.pose(dt, this.t); b.g.updateMatrixWorld(true); if (!this.finale.on) this.camera(dt); this.talk(dt);
      if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.8); const s = this.shake * this.shake * 0.16; e.cam.position.x += (Math.random() - 0.5) * s; e.cam.position.y += (Math.random() - 0.5) * s; }
      if (!free) { this.collect(); this.passengers(dt); } else { this.collect(); for (const p of this.px) p.P.g.visible = Math.hypot(p.x - e.cam.position.x, p.z - e.cam.position.z) < 200; }
      if (!this.free) this.hour = Math.max(this.hour, hourAt(free ? 0 : b.s)); const h = free ? 17.35 : this.hour; this.sh = this.sh === undefined ? h : damp(this.sh, h, free ? 9 : 0.7, dt); if (Math.abs(this.sh - e.sky.hour) > 0.0006) e.sky.setHour(this.sh); if (this.fin > 0 && !this.finale.on) { this.fin = damp(this.fin, 0, 0.25, dt); e.sky.u.uMilk.value = damp(e.sky.u.uMilk.value, 0.35, 0.3, dt); U.uYog.value.w = 0; if (this.finale.river) { const R = this.finale.river; R.u.uTail.value += dt * 60; if (R.u.uTail.value > R.u.uHead.value + 60) R.mesh.visible = R.dust.visible = false; } }
      MIDAS.fire && !this.finale.on && (MIDAS.fire.value = damp(MIDAS.fire.value, smooth(LEN - 260, LEN - 130, b.s) * U.uNight.value, 1, dt)); e.life.update(dt, this.t, b, e.water, free ? 300 : b.s, this.ev);
      if (play && !this.free) this.story(b);
    }
    { const on = !this.paused && (play || this.mode === 'photo' || this.finale.ph === 'sky' && this.finale.on); document.body.classList.toggle('free', this.free); if (on !== this.pl) { this.pl = on; document.body.classList.toggle('playing', on); } }
    this.hud(b, play); if (this.fd !== undefined) { this.fv = damp(this.fv ?? 1, this.fd ? 0 : 1, 9, rt); e.post.mOut.uniforms.uFade.value = this.fv; if (this.fd && this.fv < 0.03) { this.fdFn(); this.fd = 0; } else if (!this.fd && this.fv > 0.995) { this.fv = 1; e.post.mOut.uniforms.uFade.value = 1; this.fd = undefined; } }
    const mid = Math.hypot(b.x - e.life.tram.x, b.z - e.life.tram.zz); if (!free && mid < 60 && (this.tb || 0) < this.t && Math.abs(e.life.tram.z) < 45) { this.tb = this.t + 9; this.au.tram(); }
    this.au.update(rt, { v: b.v, thr: b.thr, night: U.uNight.value, fin: this.fin, fly: b.y > 1.5 ? 1 : 0, falls: Math.abs(b.s - 1542) + b.y, crowd: smooth(760, 500, b.s) + (Math.abs(b.s - 1091) < 90 ? 0.8 : 0) });
  }
  story(b) {
    this.gt = (this.gt || 0) - this.dt; if (this.gt < 0) { this.gt = 0.4; this.goal(); } for (const id in LINES.approach) { const s = STOPS.find((x) => x.id === id).s; if (b.s > s - 130 && b.s < s && !this.said.has('ap' + id) && !this.cur && !this.ph[id]) { this.said.add('ap' + id); this.say(LINES.approach[id]); } }
    if (b.s > LEN - 118) { if (!this.next() && !this.cur) { this.finale.start(); } else if (this.next() && this.next().id !== 'yazilikaya' && !this.said.has('miss') && this.ph.yazilikaya && !this.cur) { this.said.add('miss'); this.say(LINES.missing); } } this.sv = (this.sv || 0) + this.dt; if (this.sv > 12) { this.sv = 0; this.save(); }
  }
  hud(b, play) {
    const ui = this.ui, c = this.e.cam; if (!play || this.paused) { ui.mark(0, 0, '', false); if ((this.hintHold || 0) < this.t || !(this.mode === 'photo')) ui.hint(''); if (this.mode !== 'title') ui.boat(b.s, Math.abs(angDiff(b.a, at(b.s).ry)) < 1.57 ? at(b.s).ry : at(b.s).ry + Math.PI, Object.keys(this.ph), this.tgt?.id); return; }
    ui.boat(b.s, b.a, Object.keys(this.ph), this.tgt?.id); const touch = document.body.classList.contains('touch'); let hint = '', T = null, name = ''; const n = this.near();
    for (const p of this.px) { if (this.pax.has(p.id) || p.fl) continue; const D = Math.hypot(p.x - b.x, p.z - b.z); if (D < 60) { T = V(p.x, p.y + 2.4, p.z); name = PEOPLE[p.id] + ' bekliyor'; if (D < 26) hint = Math.abs(b.v) > 4 ? 'Yavaşla, yolcu var' : 'İskeleye yanaş'; } }
    if (!T && this.tgt) { const t = TARGETS[this.tgt.id]; if (t) { const D = Math.hypot(t.p.x - b.x, t.p.z - b.z); if (D < 260) { T = t.p.clone(); T.y += t.r * 0.75; name = `${this.tgt.name}, ${Math.round(D)} m`; } } } if (!hint && n && !this.ph[n.id] && !this.free) hint = touch ? 'Foto düğmesine bas' : '<kbd>F</kbd> ' + n.name + ' fotoğrafını çek'; if (this.t < (this.hintHold || 0)) hint = ui._h || hint; ui.hint(this.cur && hint ? hint : hint);
    if (T) { const v = T.project(c), W = innerWidth, H = innerHeight; let x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H; if (v.z > 1) { x = W - x; x = x < W / 2 ? 80 : W - 80; y = H * 0.4; } x = clamp(x, 110, W - 110); y = clamp(y, 120, H * 0.62); ui.mark(x, y, name, true); } else ui.mark(0, 0, '', false);
  }
}
