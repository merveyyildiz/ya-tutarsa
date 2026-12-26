import * as THREE from 'three';
import { Batch, Builder, quadGeo } from '../core/batch.js';
import { C, TAU, angDiff, clamp, damp, lerp, mat4, smooth } from '../core/util.js';
import { U } from '../core/shared.js';
import { M } from '../world/materials.js';
import { loft } from '../world/geo.js';
import { makePerson } from '../world/life.js';
import { textMat } from '../world/landmarks.js';
import { prop } from '../world/city.js';
import { BRIDGES, ISLET, LEN, at, query } from '../world/river.js';
import { SHIP } from '../world/landmarks.js';

const W = C('#ffffff');
// istasyonlar: x, yarı genişlik, borda üstü, omurga
const ST = [[-4.7, 0.95, 1.02, 0.05], [-4.2, 1.18, 0.95, -0.16], [-2.8, 1.40, 0.86, -0.32], [-0.8, 1.50, 0.80, -0.38], [1.2, 1.46, 0.82, -0.38], [2.9, 1.20, 0.94, -0.32], [4.1, 0.76, 1.12, -0.18], [4.9, 0.34, 1.32, 0.08], [5.35, 0.05, 1.50, 0.55]];
const DECK = 0.36;
const sect = ([x, w, sh, ke], t) => [x + t * t * 0.0, ke + (sh - ke) * Math.pow(t, 1.45), w * (1 - Math.pow(1 - t, 2.5))];

function hullSkin(t0, t1, n = 6) { const q = []; for (let i = 0; i < ST.length - 1; i++) for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const a = lerp(t0, t1, k / n), b = lerp(t0, t1, (k + 1) / n), P = (st, t) => { const [x, y, z] = sect(st, t); return [x, y, z * s]; }; const A = P(ST[i], a), B = P(ST[i + 1], a), D = P(ST[i], b), E = P(ST[i + 1], b); const uv = [[A[0], A[1]], [B[0], B[1]], [E[0], E[1]], [D[0], D[1]]]; q.push(s > 0 ? [A, B, E, D, uv] : [B, A, D, E, [uv[1], uv[0], uv[3], uv[2]]]); } return smoothGeo(quadGeo(q)); }
function smoothGeo(g) { const p = g.attributes.position, n = g.attributes.normal, m = new Map(); const key = (i) => `${p.getX(i).toFixed(3)}|${p.getY(i).toFixed(3)}|${p.getZ(i).toFixed(3)}`; for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); } for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } return g; }

export class Boat {
  constructor(root) {
    this.g = new THREE.Group(); root.add(this.g); this.x = 0; this.z = 0; this.y = 0; this.a = 0; this.v = 0; this.vs = 0; this.thr = 0; this.rud = 0; this.s = 100; this.d = 0; this.roll = 0; this.pitch = 0; this.bumpT = 0; this.yv = 0; this.t = 0;
    const b = new Batch(), q = new Builder(b); q.chunk = 0; this.model(q); this.parts = b.build(this.g); this.parts.forEach((m) => { m.frustumCulled = false; if (m.isInstancedMesh) m.layers.set(0); });
    this.lampG = new THREE.PointLight(0xffb066, 0, 15, 1.7); this.lampG.position.set(0.4, 2.35, 0); this.g.add(this.lampG);
    this.crew();
  }
  model(q) {
    const teal = C('#147080'), cream = C('#f5ecd8'), red = C('#a12a24'), wood = C('#ffffff'), dk = C('#6e4326');
    q.geo(M.gloss, red, hullSkin(0, 0.52), 0, 0, 0, { uv: 'keep' }); q.geo(M.gloss, teal, hullSkin(0.52, 0.86), 0, 0, 0, { uv: 'keep' }); q.geo(M.gloss, cream, hullSkin(0.86, 1, 2), 0, 0, 0, { uv: 'keep' });
    const inn = [], deck = [], cap = []; for (let i = 0; i < ST.length - 1; i++) { const [x0, w0, s0] = ST[i], [x1, w1, s1] = ST[i + 1], k = 0.93, d0 = Math.max(DECK, i >= 5 ? DECK + (i - 4) * 0.24 : DECK), d1 = Math.max(DECK, i >= 4 ? DECK + (i - 3) * 0.24 : DECK); const z0 = Math.max(0, w0 - 0.09), z1 = Math.max(0, w1 - 0.09);
      for (const s of [-1, 1]) { const A = [x0, s0, z0 * s], B = [x1, s1, z1 * s], E = [x1, d1, z1 * s * 0.96], D = [x0, d0, z0 * s * 0.96], uv = [[x0, s0], [x1, s1], [x1, d1], [x0, d0]].map((p) => p.map((v) => v / 1.4)); inn.push(s > 0 ? [A, B, E, D, uv] : [B, A, D, E, [uv[1], uv[0], uv[3], uv[2]]]); const oz0 = w0 + 0.05, oz1 = w1 + 0.05, h = 0.06; const P = [[x0, s0 + h, (z0 - 0.02) * s], [x1, s1 + h, (z1 - 0.02) * s], [x1, s1 + h, oz1 * s], [x0, s0 + h, oz0 * s]], u2 = [[0, x0 / 1.4], [0, x1 / 1.4], [0.12, x1 / 1.4], [0.12, x0 / 1.4]]; cap.push(s > 0 ? [P[3], P[2], P[1], P[0], [u2[3], u2[2], u2[1], u2[0]]] : [P[0], P[1], P[2], P[3], u2]); const lo = (v) => [v[0], v[1] - 0.1, v[2]]; const F = s > 0 ? [lo(P[3]), lo(P[2]), P[2], P[3]] : [lo(P[2]), lo(P[3]), P[3], P[2]]; cap.push([...F, u2]); }
      deck.push([[x0, d0, z0], [x1, d1, z1], [x1, d1, -z1], [x0, d0, -z0], [[z0 / 1.4, x0 / 1.4], [z1 / 1.4, x1 / 1.4], [-z1 / 1.4, x1 / 1.4], [-z0 / 1.4, x0 / 1.4]]]); }
    q.geo(M.wood, C('#e9cba2'), quadGeo(inn), 0, 0, 0, { uv: 'keep' }); q.geo(M.wood, C('#fff0d8'), quadGeo(deck), 0, 0, 0, { uv: 'keep' }); q.geo(M.wood, C('#a8683c'), quadGeo(cap), 0, 0, 0, { uv: 'keep' });
    // kıç aynası
    { const [x, w, sh, ke] = ST[0], p = []; for (let k = 0; k <= 8; k++) p.push(sect(ST[0], k / 8)); const qs = []; for (let k = 0; k < 8; k++) qs.push([[x, p[k][1], -p[k][2]], [x, p[k][1], p[k][2]], [x, p[k + 1][1], p[k + 1][2]], [x, p[k + 1][1], -p[k + 1][2]], [[0, 0], [1, 0], [1, 1], [0, 1]]]); q.geo(M.gloss, teal, quadGeo(qs), 0, 0, 0, { uv: 'keep' }); q.geo(M.wood, C('#e9cba2'), quadGeo(qs.map(([a, b, c, d, u]) => [b, a, d, c, u].map((v, i) => i < 4 ? [v[0] + 0.05, v[1], v[2]] : v))), 0, 0, 0, { uv: 'keep' }); q.box(M.wood, C('#a8683c'), x, sh - 0.04, 0, 0.16, 0.1, w * 2 + 0.1); q.geo(textMat('YA TUTARSA', { fg: '#ffd98a', w: 640, h: 128, glow: 0.6 }), W, new THREE.PlaneGeometry(1.5, 0.3), x - 0.015, 0.68, 0, { ry: -Math.PI / 2, uv: 'keep' }); }
    for (const s of [-1, 1]) q.geo(textMat('YA TUTARSA', { fg: '#ffd98a', w: 640, h: 128, glow: 0.6 }), W, new THREE.PlaneGeometry(1.35, 0.27), 3.42, 0.62, s * 1.075, { ry: s > 0 ? 0.33 : Math.PI - 0.33, rx: 0.1, uv: 'keep' });
    // oturaklar
    for (const s of [-1, 1]) { q.box(M.wood, C('#c98b54'), 0.7, DECK + 0.40, s * 1.06, 4.0, 0.07, 0.56); for (const x of [-1.2, 0.7, 2.5]) q.box(M.wood, dk, x, DECK, s * 1.06, 0.09, 0.4, 0.44); for (let i = 0; i < 4; i++) q.box(M.fabric, [C('#b8322e'), C('#e2a63a'), C('#1f6b70'), C('#8b3f63')][i], -0.75 + i * 0.97, DECK + 0.47, s * 1.05, 0.8, 0.08, 0.48); }
    q.box(M.wood, C('#a8683c'), 3.05, DECK + 0.2, 0, 0.7, 0.46, 0.95); q.box(M.fabric, C('#b8322e'), 3.05, DECK + 0.66, 0, 0.66, 0.06, 0.9);
    // kazan: Hoca'nın yoğurt mayası
    q.lathe(M.metal, C('#c77b45'), 2.2, DECK, 0, [[0.2, 0], [0.33, 0.06], [0.39, 0.24], [0.36, 0.42], [0.33, 0.47], [0.36, 0.5]], 24); q.lathe(M.plain, C('#fffdf4'), 2.2, DECK + 0.4, 0, [[0.33, 0], [0.2, 0.03], [0.001, 0.045]], 20); q.geo(M.metal, C('#8a5a34'), new THREE.TorusGeometry(0.36, 0.018, 6, 20, Math.PI), 2.2, DECK + 0.46, 0, { ry: 0.4 });
    // dümen
    q.box(M.wood, C('#a8683c'), -2.75, DECK, 0, 0.34, 0.86, 0.62); q.box(M.wood, dk, -2.75, DECK + 0.86, 0, 0.44, 0.06, 0.72); q.cyl(M.gold, C('#e2b04a'), -2.62, DECK + 0.92, 0.18, 0.05, 0.06, 0.12, 10); 
    // ışıklı kemerler
    for (const x of [-1.95, 1.72]) { const R = 1.42, H = 1.75, n = 14; let p = null; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI, z = Math.cos(t) * R, y = 0.85 + Math.pow(Math.sin(t), 0.62) * H; if (p) { const l = Math.hypot(z - p[1], y - p[0]); q.box(M.wood, C('#d9a066'), x, (y + p[0]) / 2 - 0.035, (z + p[1]) / 2, 0.075, 0.07, l + 0.03, { rx: -Math.atan2(y - p[0], z - p[1]) }); } p = [y, z]; if (i > 1 && i < n - 1) q.sph(M.glowDay, new THREE.Color(1, 0.62, 0.26), x + 0.06, y - 0.08, z, 0.042, { seg: 8 }); } }
    for (const z of [-0.85, 0, 0.85]) for (let i = 1; i < 12; i++) { const t = i / 12, y = 0.85 + Math.pow(Math.sqrt(1 - (z / 1.42) ** 2), 0.62) * 1.75 - 0.95 * t * (1 - t); q.sph(M.glowDay, [new THREE.Color(1, 0.62, 0.26), new THREE.Color(1, 0.35, 0.22), new THREE.Color(0.4, 0.85, 0.8)][i % 3], lerp(-1.95, 1.72, t), y, z, 0.036, { seg: 7 }); }
    // baş ve kıç fenerleri, can simitleri, halatlar
    for (const [x, y] of [[4.95, 1.35], [-4.35, 0.98]]) { q.cyl(M.wood, dk, x, y - 0.1, 0, 0.03, 0.035, 0.75, 6); q.cyl(M.gold, C('#c79a3e'), x, y + 0.62, 0, 0.1, 0.12, 0.04, 8); q.cyl(M.glow, new THREE.Color(1, 0.58, 0.22), x, y + 0.66, 0, 0.075, 0.06, 0.19, 8); q.cone(M.gold, C('#c79a3e'), x, y + 0.85, 0, 0.13, 0.13, 8); }
    for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) { const t0 = (i / 8) * TAU; q.geo(M.gloss, i % 2 ? W : C('#c9302c'), new THREE.TorusGeometry(0.24, 0.065, 8, 6, TAU / 8), -3.5, 0.52, s * 1.42, { rz: t0, ry: 0 }); } for (const x of [-1.5, 0.2, 1.9]) q.cyl(M.fabric, C('#e8ddc4'), x, 0.12, s * (1.56 - Math.abs(x) * 0.02), 0.075, 0.075, 0.42, 8); }
    q.geo(M.fabric, C('#d8c7a0'), new THREE.TorusGeometry(0.2, 0.05, 6, 16), 3.85, DECK + 0.62, 0.0, { rx: Math.PI / 2 }); q.geo(M.fabric, C('#d8c7a0'), new THREE.TorusGeometry(0.15, 0.05, 6, 16), 3.85, DECK + 0.7, 0.0, { rx: Math.PI / 2 });
  }
  /** Kıç gönderinde Türk bayrağı (motorun bayrak malzemesiyle) */
  hoist(mat) { const g = new THREE.PlaneGeometry(1, 1, 18, 5); g.translate(0.5, 0, 0); const o = new THREE.Mesh(g, mat); o.scale.set(0.96, 0.64, 0.48); o.position.set(-4.60, 2.36, -0.58); o.rotation.y = Math.PI; o.castShadow = true; o.frustumCulled = false; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 1.8, 8), new THREE.MeshStandardMaterial({ color: 0xe8dcc2, roughness: 0.6 })); p.position.set(-4.58, 1.82, -0.58); p.castShadow = true; this.g.add(o, p); }
  crew() {
    const add = (P, x, y, z, ry, sit) => { P.g.position.set(x, y, z); P.g.rotation.y = ry; if (sit) P.sit(true); this.g.add(P.g); return P; };
    this.cast = {
      kaptan: makePerson({ shirt: '#f7f4ec', pants: '#16233f', hat: 'captain', scarf: '#c0392b', hair: '#3a2417', moust: '#3a2417', torso: (q, m) => { for (const s of [-1, 1]) q.box(m, C('#16233f'), s * 0.2, 0.5, 0, 0.1, 0.03, 0.12); } }),
      hoca: makePerson({ robe: true, shirt: '#2f6d5b', robe2: '#e8b84a', belt: '#b0342a', hat: 'kavuk', beard: '#f7f4ee', beardL: 0.34, brow: '#f0ece2', bald: true, fat: 1.35, nose: 0.042, skin: '#dba179', shoe: '#a8432e', k: 1.02, hand: (q, m) => { q.cyl(m, C('#b9814e'), 0, -0.95, 0.04, 0.014, 0.014, 0.6, 6); q.sph(m, C('#b9814e'), 0, -0.98, 0.04, 0.055, { seg: 10, fy: 0.6 }); } }),
      elif: makePerson({ shirt: '#e0a83a', pants: '#2d4a73', hat: 'beret', hatC: '#a12a4a', hair: '#5a3018', long: true, scarf: '#1f6b70', glasses: true, skin: '#eebf9c', shoe: '#f0ece2', torso: (q, m) => { q.box(m, C('#1b1b1d'), 0, 0.2, 0.2, 0.17, 0.11, 0.07); q.cyl(m, C('#3a3a40'), 0, 0.255, 0.23, 0.04, 0.045, 0.08, 12, { rx: Math.PI / 2 }); } }),
      cemal: makePerson({ shirt: '#33475e', pants: '#2a3340', hat: 'cap', hatC: '#1f2a3a', moust: '#d9d4c8', brow: '#cfc9bc', hair: '#cfc9bc', fat: 1.15, vest: '#22303f', nose: 0.04 }),
      hasan: makePerson({ shirt: '#c9b48e', pants: '#5a4632', apron: '#7a4f2e', beard: '#4a3a2e', beardL: 0.1, hair: '#4a3a2e', hat: 'cap', hatC: '#7a6a52', skin: '#c98f66' }),
      gulnar: makePerson({ robe: true, shirt: '#8b3f63', robe2: '#f0dfa8', hat: 'kerchief', hatC: '#c8506e', hair: '#d8d3c8', brow: '#a8a296', fat: 1.3, k: 0.9, skin: '#e6b48f', belt: '#e2a63a' }),
      can: makePerson({ shirt: '#f4efe2', pants: '#1f2226', hat: 'pirate', stripes: true, k: 0.72, vest: '#8d1c2c', skin: '#eebf9c', hair: '#2a1a12' }),
      midas: makePerson({ robe: true, shirt: '#6a2c6e', robe2: '#e2b04a', belt: '#e2b04a', hat: 'crown', beard: '#2a1a12', beardL: 0.16, scarf: '#e2b04a', fat: 1.15, k: 1.06, skin: '#c98f66', head: (q, m) => { for (const s of [-1, 1]) { q.sph(m, C('#8a7a6a'), s * 0.15, 0.36, 0, 0.055, { seg: 10, fy: 2.9, fz: 0.7, rz: s * -0.45 }); q.sph(m, C('#e8b8a4'), s * 0.155, 0.36, 0.022, 0.034, { seg: 8, fy: 3.4, fz: 0.6, rz: s * -0.45 }); } } }),
    };
    const c = this.cast, S = DECK + 0.02; this.seat = { hoca: [2.98, S + 0.17, 0, -Math.PI / 2], elif: [1.7, S, -1.03, 0], cemal: [1.7, S, 1.03, Math.PI], hasan: [0.7, S, -1.03, 0], gulnar: [0.7, S, 1.03, Math.PI], can: [-0.3, S + 0.1, -1.03, 0], midas: [-0.3, S, 1.03, Math.PI] };
    add(c.kaptan, -3.22, DECK, 0, Math.PI / 2, false); c.kaptan.lockArms = true; c.kaptan.armL.rotation.x = c.kaptan.armR.rotation.x = -1.15; this.aboard = new Set();
    this.mico = badger(); this.mico.g.position.set(4.08, DECK + 0.66, 0); this.mico.g.rotation.y = Math.PI / 2; this.g.add(this.mico.g); c.mico = this.mico; for (const k of Object.keys(this.seat)) { this.g.add(c[k].g); c[k].g.visible = false; }
    const wheel = prop((q, m) => { q.geo(m, C('#8a5430'), new THREE.TorusGeometry(0.3, 0.028, 8, 28), 0, 0, 0); for (let i = 0; i < 8; i++) q.box(m, C('#a8683c'), 0, 0, 0, 0.03, 0.4, 0.03, { rz: (i / 8) * TAU, local: [0, 0, 0] }); q.cyl(m, C('#e2b04a'), 0, 0, -0.03, 0.05, 0.05, 0.06, 12, { rx: Math.PI / 2 }); }); this.wheel = new THREE.Mesh(wheel, M.gloss); this.wheel.position.set(-2.86, DECK + 1.02, 0); this.wheel.rotation.y = -Math.PI / 2; this.g.add(this.wheel); this.wheel.castShadow = true;
  }
  /** Yolcuyu hemen yerine oturtur */
  board(id) { const P = this.cast[id], [x, y, z, r] = this.seat[id]; this.g.add(P.g); P.g.visible = true; P.g.position.set(x, y, z); P.g.rotation.set(0, r, 0); P.sit(true); this.aboard.add(id); }
  place(s, d = 0, dir = 1) { const p = at(s, d); this.x = p.x; this.z = p.z; this.a = p.ry + (dir < 0 ? Math.PI : 0); this.v = this.vs = 0; this.y = 0; this.s = s; this.d = d; }

  drive(dt, inp, water, ev) {
    this.thr = damp(this.thr, inp.t, 2.2, dt); this.rud = damp(this.rud, inp.r, 5.5, dt); const top = inp.boost ? 15.5 : 9.6, tgt = this.thr >= 0 ? this.thr * top : this.thr * 4; this.v = damp(this.v, tgt, this.thr * this.v < 0 ? 1.4 : inp.t === 0 ? 0.42 : 0.75, dt);
    const turn = this.rud * (0.30 + 0.62 * smooth(0, 5, Math.abs(this.v))) * (this.v < -0.3 ? -1 : 1) * (1 - 0.3 * smooth(9, 15, this.v)); this.a -= turn * dt; this.vs = damp(this.vs, this.rud * this.v * 0.16, 2.5, dt);
    const q = query(this.x, this.z), fx = Math.cos(this.a), fz = -Math.sin(this.a), p = at(q.s); const flow = 0.35; this.x += (fx * this.v + fz * this.vs + p.tx * flow) * dt; this.z += (fz * this.v - fx * this.vs + p.tz * flow) * dt;
    // kıyı, köprü ve engeller
    const r = query(this.x, this.z), at0 = at(r.s); let lim = at0.w / 2 - 1.75; for (const b of BRIDGES) if (Math.abs(r.s - b.s) < 7) lim = Math.min(lim, (at0.w / 2) * 0.66); let hit = 0;
    if (r.end && r.s > LEN - 2) { const D = Math.hypot(this.x - at0.x, this.z - at0.z), m = at0.w / 2 - 4; if (D > m) { const k = m / D; this.x = at0.x + (this.x - at0.x) * k; this.z = at0.z + (this.z - at0.z) * k; hit = 1; } }
    else if (Math.abs(r.d) > lim) { const over = Math.abs(r.d) - lim, sg = Math.sign(r.d); this.x -= at0.nx * sg * over; this.z -= at0.nz * sg * over; const ta = Math.abs(angDiff(this.a, at0.ry)) < Math.PI / 2 ? at0.ry : at0.ry + Math.PI; this.a += angDiff(this.a, ta) * Math.min(1, dt * 3.5); hit = Math.abs(fx * at0.nx + fz * at0.nz) * Math.abs(this.v); this.v *= 1 - Math.min(0.9, dt * 1.6); }
    if (r.s < 92) { const k = 92 - r.s; this.x += at0.tx * k; this.z += at0.tz * k; hit = Math.max(hit, Math.abs(this.v) * 0.5); this.v *= 0.96; ev.wall && ev.wall(); }
    const ell = (s, d, A, B) => { const ds = r.s - s, dd = r.d - d, k = Math.hypot(ds / (A + 1.6), dd / (B + 1.6)); if (k < 1 && k > 0.001) { const t = 1 / k, p2 = at(s + ds * t, d + dd * t); this.x = p2.x; this.z = p2.z; hit = Math.max(hit, Math.abs(this.v) * 0.8); this.v *= 1 - Math.min(0.9, dt * 2.5); const ta = Math.abs(angDiff(this.a, at0.ry)) < Math.PI / 2 ? at0.ry : at0.ry + Math.PI; this.a += angDiff(this.a, ta) * Math.min(1, dt * 2.5); } }; ell(ISLET.s, 0, ISLET.a, ISLET.b); ell(SHIP.s, SHIP.d, SHIP.a, SHIP.b);
    this.bumpT -= dt; if (hit > 2.2 && this.bumpT < 0) { this.bumpT = 1.6; this.shake = Math.min(1, hit / 8); ev.bump && ev.bump(hit); }
    const e = query(this.x, this.z); this.s = e.s; this.d = e.d; const sp = Math.abs(this.v);
    // dümen suyu
    const rx = Math.sin(this.a), rz = Math.cos(this.a), S = (lx, lz, rr, k, f) => water.drop(this.x + fx * lx + rx * lz, this.z + fz * lx + rz * lz, rr, k, f); if (sp > 0.4) { const k = Math.min(1, sp / 9); this.trav = (this.trav || 0) + sp * dt; const TW = Math.min(dt * 60, 2), w = Math.sin(this.trav * 2.9) * TW, w2 = Math.sin(this.trav * 2.9 + 1.4) * TW; const j = Math.max(0, Math.min(1, (sp - 9) / 6)), T = Math.min(dt * 60, 2.5), kf = k * k * (0.42 + j * 0.34) * T; S(4.7, 0, 0.65, 0.13 * k * w, 0.08 * kf); S(3.6, 0.85, 0.55, 0.11 * k * w, 0.24 * kf); S(3.6, -0.85, 0.55, 0.11 * k * w, 0.24 * kf); S(1.0, 1.5, 0.5, 0, 0.12 * kf); S(1.0, -1.5, 0.5, 0, 0.12 * kf); S(-4.6, 0.75, 0.6, 0.12 * k * w2, 0.13 * kf); S(-4.6, -0.75, 0.6, 0.12 * k * w2, 0.13 * kf); S(-5.2, Math.sin(this.t * 14) * 0.5, 0.6, 0.05 * k * w, 0.26 * kf); if (Math.abs(this.rud) > 0.5 && sp > 6) S(2.5, this.rud * 1.5, 0.7, 0.02, 0.2); } else if (Math.random() < 0.05) S(Math.random() * 8 - 4, Math.random() * 2 - 1, 1.2, 0.012, 0);
  }

  pose(dt, t, up = null) {
    this.t = t; const sp = Math.abs(this.v); this.shake = Math.max(0, (this.shake || 0) - dt * 1.6); const bob = Math.sin(t * 1.5) * 0.035 + Math.sin(t * 2.3 + 1) * 0.02;
    this.roll = damp(this.roll, this.rud * Math.min(1, sp / 9) * 0.10 + Math.sin(t * 1.1) * 0.014 + Math.sin(t * 31) * this.shake * 0.05, 4, dt); this.pitch = damp(this.pitch, clamp((this.thr * 9.6 - this.v) * 0.012, -0.03, 0.07) + sp * 0.0028 + Math.sin(t * 1.35) * 0.010 + (this.pitchT || 0), 3, dt);
    this.g.position.set(this.x, this.y + bob - 0.02, this.z); this.g.rotation.set(this.roll, this.a, this.pitch, 'YZX'); this.wheel.rotation.z = -this.rud * 1.8; this.lampG.intensity = 9 * U.uNight.value; for (const k in this.cast) if (this.cast[k].g.visible) this.cast[k].update(dt, t);
    const K = this.cast.kaptan; K.armL.rotation.z = -0.12 - this.rud * 0.3; K.armR.rotation.z = 0.12 - this.rud * 0.3; K.lookY = -this.rud * 0.5;
  }
}

/** Miço: kaptan şapkalı porsuk */
function badger() {
  const mat = makePerson().g.children[0].children[0].material, mesh = (fn) => { const m = new THREE.Mesh(prop(fn, mat), mat); m.castShadow = true; return m; }; const gr = C('#7c7a76'), bk = C('#1c1b1d'), wh = C('#f7f4ec'), G = new THREE.Group();
  const body = mesh((q, m) => { q.sph(m, gr, 0, 0.27, -0.02, 0.26, { seg: 20, fy: 1.12, fz: 0.95 }); q.sph(m, C('#d9d4c8'), 0, 0.25, 0.09, 0.19, { seg: 16, fy: 1.15, fz: 0.85 }); for (const s of [-1, 1]) { q.sph(m, bk, s * 0.16, 0.05, 0.14, 0.085, { seg: 10, fy: 0.7, fz: 1.5 }); } q.sph(m, gr, 0, 0.12, -0.27, 0.1, { seg: 10, fz: 1.7 }); q.geo(m, C('#c0392b'), new THREE.TorusGeometry(0.155, 0.04, 8, 18), 0, 0.485, 0.015, { rx: Math.PI / 2 }); q.cone(m, C('#c0392b'), 0, 0.33, 0.2, 0.07, 0.14, 4, { rx: Math.PI + 0.3 }); }); G.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.02); G.add(head); head.add(mesh((q, m) => { q.sph(m, wh, 0, 0.14, 0, 0.19, { seg: 22, fy: 0.95 }); q.geo(m, wh, loft([{ x: 0, y0: -0.09, y1: 0.09, w: 0.11, p: 2 }, { x: 0.13, y0: -0.07, y1: 0.05, w: 0.075, p: 2 }, { x: 0.22, y0: -0.05, y1: 0.025, w: 0.045, p: 2 }], 14), 0, 0.11, 0.08, { ry: -Math.PI / 2 }); q.sph(m, bk, 0, 0.115, 0.315, 0.036, { seg: 10 }); for (const s of [-1, 1]) { q.sph(m, bk, s * 0.088, 0.165, 0.055, 0.115, { seg: 16, fy: 1.02, fz: 1.18, rz: s * 0.1 }); q.sph(m, wh, s * 0.083, 0.185, 0.178, 0.028, { seg: 10 }); q.sph(m, C('#0a0a0a'), s * 0.083, 0.187, 0.196, 0.018, { seg: 8 }); q.sph(m, bk, s * 0.165, 0.28, -0.03, 0.05, { seg: 10 }); q.sph(m, wh, s * 0.17, 0.305, -0.022, 0.026, { seg: 8 }); } q.cyl(m, C('#ffffff'), 0, 0.33, -0.01, 0.19, 0.14, 0.085, 20); q.cyl(m, C('#16233f'), 0, 0.29, -0.01, 0.148, 0.146, 0.055, 20); q.box(m, C('#0d0f14'), 0, 0.29, 0.14, 0.2, 0.014, 0.1, { rx: 0.25 }); q.sph(m, C('#e2b04a'), 0, 0.335, 0.165, 0.025, { seg: 8 }); }));
  const arm = (s) => { const a = new THREE.Group(); a.position.set(s * 0.2, 0.38, 0.05); a.add(mesh((q, m) => { q.cyl(m, bk, 0, -0.24, 0, 0.05, 0.06, 0.25, 8); q.sph(m, bk, 0, -0.25, 0.01, 0.062, { seg: 8 }); })); a.rotation.z = s * 0.35; G.add(a); return a; }; const armL = arm(-1), armR = arm(1); G.scale.setScalar(1.25);
  return { g: G, head, armL, armR, talkT: 0, waveT: 0, lookY: 0, S: {}, sit() { return this; }, update(dt, t) { this.talkT = Math.max(0, this.talkT - dt); this.waveT = Math.max(0, this.waveT - dt); const tk = this.talkT > 0 ? 1 : 0; body.scale.y = 1 + Math.sin(t * 2.2) * 0.02; const back = tk || this.waveT > 0; head.rotation.y = damp(head.rotation.y, back ? 2.4 : Math.sin(t * 0.6) * 0.5, 5, dt); G.rotation.y = damp(G.rotation.y, back ? Math.PI / 2 + 0.9 : Math.PI / 2, 4, dt); head.rotation.x = tk * Math.sin(t * 12) * 0.08; armR.rotation.x = damp(armR.rotation.x, back ? -2.4 + Math.sin(t * 8) * 0.4 : -0.3, 9, dt); armL.rotation.x = damp(armL.rotation.x, tk ? -0.9 + Math.sin(t * 5) * 0.3 : -0.3, 9, dt); } };
}
