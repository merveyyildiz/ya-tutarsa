import * as THREE from 'three';
import { Batch, Builder, quadGeo } from '../core/batch.js';
import { C, clamp, lerp, mat4, rng, smooth, TAU } from '../core/util.js';
import { BRIDGES, ISLET, LEN, STREET, at, ground, groundAt, natural } from './river.js';
import { M, SIGNS } from './materials.js';
import { sweep } from './terrain.js';
import { grassTuft, plant, shrub } from './trees.js';

export const LAMPS = []; // {x,z,r,h,c:[r,g,b]} → ışık haritası
export const lampAt = (x, z, r = 9, c = [1.0, 0.62, 0.28], k = 1, h) => LAMPS.push({ x, z, r, c: c.map((v) => v * k), h: h ?? ground(x, z) });

const WALLS = ['#e8dcc6', '#d9c2a0', '#e6cdb8', '#c9d2cf', '#dfb99a', '#cfa88c', '#e9e2d4', '#b9c4c9', '#d8b7a6', '#e4d3a4', '#c4b3a2', '#dcdcd6'].map(C);
const BRIGHT = ['#e07a5f', '#81b29a', '#f2cc8f', '#6fa8c9', '#d98f8f'].map(C);
const AWN = ['#8e2f2b', '#22594f', '#c9822b', '#2f4f7a', '#6d2a4c', '#38634a'].map(C);
const DARKGREEN = C('#10281f'), IRON = C('#1b1f1f'), CREAM = C('#efe6d2'), WHITE = C('#ffffff');

const signGeo = SIGNS.map((_, i) => { const c = i % 4, r = i >> 2, u0 = c / 4, v1 = 1 - r / 8, v0 = v1 - 1 / 8; const g = new THREE.PlaneGeometry(1, 1); const t = g.attributes.uv; for (let k = 0; k < 4; k++) t.setXY(k, lerp(u0 + 0.004, u0 + 0.246, t.getX(k)), lerp(v0 + 0.006, v1 - 0.006, t.getY(k))); return g; });
export const signPlane = (i) => signGeo[i];

/** nehir çerçevesinde kurucu: +Z nehre bakar */
export function frame(B, s, d, y) { const p = at(s, d); B.f.copy(mat4(p.x, y ?? groundAt(s, d), p.z, p.ry + (d > 0 ? Math.PI : 0))); B.chunk = undefined; return p; }

function facadeQuad(B, x0, z0, x1, z1, y0, y1, bays, floors, type, seed, col) {
  const W = Math.hypot(x1 - x0, z1 - z0), H = y1 - y0; const g = quadGeo([[[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [[0, 0], [W, 0], [W, H], [0, H]]]]);
  B.geo(M.facade, col, g, 0, 0, 0, { uv: 'keep', aux: [W / bays, H / floors, seed, type] });
}

export function building(B, R, w, dep, floors, { shop = true, hip = false, detail = true, col, type } = {}) {
  const fh = 3.05, g0 = shop ? 3.9 : 0, H = g0 + floors * fh; col = col || (R.chance(0.12) ? R.pick(BRIGHT) : R.pick(WALLS)); type = type ?? R.pick([0, 0, 1, 2]); const seed = R() * 90;
  const x0 = -w / 2, x1 = w / 2, bw = type === 1 ? 4 : 2.9, nb = Math.max(2, Math.round(w / bw)), nd = Math.max(2, Math.round(dep / bw));
  facadeQuad(B, x0, 0, x1, 0, g0, H, nb, floors, type, seed, col); facadeQuad(B, x1, 0, x1, -dep, g0, H, nd, floors, type, seed + 5, col);
  facadeQuad(B, x1, -dep, x0, -dep, g0, H, nb, floors, type, seed + 9, col); facadeQuad(B, x0, -dep, x0, 0, g0, H, nd, floors, type, seed + 13, col);
  const trim = col.clone().lerp(WHITE, 0.35);
  if (shop) {
    B.box(M.plain, col.clone().multiplyScalar(0.72), 0, -0.3, -dep / 2 - 0.45, w, g0 + 0.3, dep - 0.9); B.box(M.plain, trim, 0, g0 - 0.32, -dep / 2 + 0.08, w + 0.24, 0.34, dep + 0.3);
    const ns = Math.max(1, Math.round(w / 5.4)), sw = w / ns;
    for (let i = 0; i < ns; i++) {
      const cx = x0 + sw * (i + 0.5); B.box(M.glass, C('#3b3a36'), cx, 0.35, -0.42, sw - 0.5, 2.55, 0.06); B.box(M.dark, C('#2a221c'), cx, 0, -0.4, sw - 0.45, 0.36, 0.1);
      for (const k of [-0.25, 0.25]) B.box(M.dark, C('#2a221c'), cx + k * sw, 0.3, -0.37, 0.07, 2.6, 0.08);
      if (detail) { B.geo(M.sign, WHITE, signGeo[Math.floor(R() * SIGNS.length)], cx, 3.28, 0.06, { sx: Math.min(sw - 0.7, 3.6), sy: 0.74, sz: 1, uv: 'keep' });
        if (R.chance(0.72)) { const a = R.pick(AWN), aw = sw - 0.5, ad = 1.9; B.geo(R.chance(0.6) ? M.stripe : M.fabric, a, quadGeo([[[-aw / 2, 2.28, ad], [aw / 2, 2.28, ad], [aw / 2, 2.92, 0.02], [-aw / 2, 2.92, 0.02], [[0, 0], [aw, 0], [aw, 1], [0, 1]]], [[-aw / 2, 2.06, ad], [aw / 2, 2.06, ad], [aw / 2, 2.28, ad], [-aw / 2, 2.28, ad], [[0, 0], [aw, 0], [aw, 0.2], [0, 0.2]]]]), cx, 0, 0, { uv: 'keep' }); } }
    }
    for (let i = 0; i <= ns; i++) B.box(M.plain, trim, clamp(x0 + sw * i, x0 + 0.22, x1 - 0.22), 0, -0.2, 0.42, g0 - 0.3, 0.44);
  } else B.box(M.stone, C('#cfc6b6'), 0, -1.5, -dep / 2, w + 0.16, 2.1, dep + 0.16);
  if (detail) {
    const bay = w / nb, off = R.chance(0.5) ? 0 : 1; const railC = R.pick([IRON, C('#d8d5cc'), C('#5a4331')]);
    for (let f = 0; f < floors; f++) for (let i = 0; i < nb; i++) if ((i + off) % 3 === 0 && type !== 1) { const m = B.f.clone().multiply(mat4(x0 + bay * (i + 0.5), g0 + f * fh + 0.02, 0, 0, bay * 0.94, 1, 1)); B.b.addInst('balcony', balconyGeo(), M.plain, m, railC, { pad: 2, near: 260 }); }
    B.box(M.plain, trim, 0, H - 0.1, -dep / 2 + 0.06, w + 0.44, 0.24, dep + 0.5);
  }
  if (hip) B.hip(M.roof, WHITE, 0, H + 0.24, -dep / 2, w + 1.3, dep + 1.3, 2.6); else {
    B.box(M.plain, C('#8d8478'), 0, H, -dep / 2, w - 0.3, 0.2, dep - 0.3); for (const [x, z, a, b] of [[0, 0, w, 0.24], [0, -dep + 0.24, w, 0.24], [x0 + 0.12, -dep / 2, 0.24, dep], [x1 - 0.12, -dep / 2, 0.24, dep]]) B.box(M.plain, trim, x, H, z - 0.12, a, 0.85, b);
    if (detail) { B.box(M.plain, col, R.range(-w / 4, w / 4), H, -dep * 0.6, 3.4, 2.5, 3.2); for (let i = 0; i < 2; i++) { const x = R.range(x0 + 1.5, x1 - 1.5), z = -R.range(2, dep - 2); B.cyl(M.metal, C('#c9ced1'), x, H + 1.1, z, 0.34, 0.34, 1.5, 8, { rz: 1.57 }); B.box(M.gloss, C('#1c2a44'), x, H + 0.35, z + 1, 1.8, 0.05, 1.6, { rx: 0.6 }); } }
  }
  return H;
}
let _bal; function balconyGeo() {
  if (_bal) return _bal; const b = new Batch(), q = new Builder(b); q.chunk = 0; const m = M.plain, s = C('#ffffff');
  q.box(m, C('#d9d4c8'), 0, 0, 0.62, 1, 0.14, 1.24); q.box(m, s, 0, 1.0, 1.2, 1, 0.05, 0.05); for (const x of [-0.49, 0.49]) { q.box(m, s, x, 1.0, 0.6, 0.02, 0.05, 1.2); q.box(m, s, x, 0.14, 1.2, 0.02, 0.9, 0.05); }
  for (let i = 1; i < 12; i++) q.box(m, s, -0.5 + i / 12, 0.14, 1.2, 0.009, 0.88, 0.025);
  return (_bal = grab(b, m));
}
/** Bir Batch'teki tek malzemeyi örnekleme geometrisine çevirir */
export function grab(b, m) { const x = b.map.get(m).get(0), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(x.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(x.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(x.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(x.c, 3)); g.setIndex(x.i); return g; }
export const prop = (fn, m = M.plain) => { const b = new Batch(), q = new Builder(b); q.chunk = 0; fn(q, m); return grab(b, m); };

export const nearBridge = (s, r) => BRIDGES.some((b) => Math.abs(b.s - s) < r);
const SKIP = [ // [s0,s1,yaka,uzaklığaKadar] - mekânlara ayrılan alanlar
  [492, 640, -1, 75], [640, 1010, -1, 400], [742, 858, 1, 78], [976, 1010, 1, 40],
];
const blocked = (s, side, o) => SKIP.some(([a, b, sd, r]) => sd === side && s > a && s < b && o < r);

export function buildCity(root, batch) {
  const B = new Builder(batch), R = rng(1920);
  // --- binalar
  for (const side of [-1, 1]) for (const [row, o0, h0, h1] of [[0, 14.8, 3, 6], [1, 46, 4, 8], [2, 78, 5, 10], [3, 118, 5, 9]]) {
    const sEnd = side < 0 ? 650 : 1004; let s = -60;
    while (s < sEnd + (row > 1 ? 40 : 0)) {
      const w = R.range(14, 23), sc = clamp(s + w / 2, 0, LEN), dep = row === 0 ? R.range(12, 15) : R.range(13, 17), gap = R.chance(0.7) ? 0.15 : R.range(1.5, 4);
      const p = at(sc); // eğrinin içindeki binalar iç içe geçmesin
      const mid = side * (p.w / 2 + o0 + dep / 2), k = (at(clamp(sc + 6, 0, LEN)).ry - at(clamp(sc - 6, 0, LEN)).ry) / 12, scale = Math.max(0.55, 1 + mid * k * 1);
      if (s > -58 && !nearBridge(sc, 8 + w / 2) && !blocked(sc, side, o0 + 6)) {
        frame(B, sc, side * (p.w / 2 + o0)); if (s < 1) { const q = at(0); B.f.copy(mat4(q.x + q.tx * s + q.nx * side * (q.w / 2 + o0), STREET, q.z + q.tz * s + q.nz * side * (q.w / 2 + o0), q.ry + (side > 0 ? Math.PI : 0))); }
        building(B, R, w * Math.min(1, 1 / scale) , dep, Math.floor(R.range(h0, h1 + 0.99)), { shop: row === 0, hip: R.chance(row === 0 ? 0.45 : 0.3), detail: row === 0 || (row === 1 && R.chance(0.5)) });
      }
      s += (w + gap) / (row ? Math.max(0.8, scale) : 1);
    }
  }
  // uzak siluet: parkların arkasındaki mahalleler
  for (let i = 0; i < 110; i++) { const side = R.chance(0.5) ? 1 : -1, s = R.range(1000, 1440), o = R.range(150, 260), d = side * (13 + o); if (side < 0 && s < 1080) continue; frame(B, s, d); building(B, R, R.range(14, 24), 14, Math.floor(R.range(4, 11)), { shop: false, hip: R.chance(0.4), detail: false }); }
  // başlangıcın gerisi
  for (let i = -2; i <= 2; i++) { const q = at(0); B.f.copy(mat4(q.x - 62, STREET, q.z + i * 24, Math.PI / 2)); building(B, R, 23, 14, 5 + (i & 1) * 2, { hip: i === 0 }); }
  // --- arka cadde ve ara sokaklar
  for (const side of [-1, 1]) { const e = side < 0 ? 640 : 1000, y = STREET; sweep(root, M.asphalt, 2, e, side, [[32.5, y + 0.05], [41, y + 0.05]], { tile: 4, name: 'road' }); sweep(root, M.paving, 2, e, side, [[29, y + 0.0], [29, y + 0.16], [32.5, y + 0.16], [32.5, y]], { tile: 3.2, name: 'side' }); sweep(root, M.paving, 2, e, side, [[41, y], [41, y + 0.16], [45, y + 0.16], [45, y]], { tile: 3.2, name: 'side' }); }
  // --- fenerler, ağaçlar, çiçekler
  const lamp = lampGeo(), RT = rng(77);
  for (const side of [-1, 1]) for (let s = 14; s < 1648; s += 15) {
    if (natural(s, side) > 0.02 || nearBridge(s, 6)) continue; const p = at(s, side * (at(s).w / 2 + 6.6)); batch.addInst('lamp', lamp.a, M.plain, mat4(p.x, STREET, p.z, p.ry), null, { pad: 1, near: 420 }); batch.addInst('lampG', lamp.g, M.glow, mat4(p.x, STREET, p.z, p.ry), null, { cast: false });
    lampAt(p.x, p.z, 8.5, [1, 0.6, 0.26], 1.25, STREET); lampAt(p.x, p.z, 20, [1, 0.58, 0.25], 0.22, STREET);
  }
  for (const side of [-1, 1]) for (let s = 8; s < 1640; s += RT.range(8.5, 13)) {
    if (natural(s, side) > 0.02 || nearBridge(s, 8)) continue; const hw = at(s).w / 2, city = side < 0 ? s < 640 : s < 1000;
    if (Math.abs(s - 112) < 9 && side > 0) continue; if (Math.abs(s - 560) < 26 && side < 0) continue; if (Math.abs(s - 800) < 42 && side > 0) continue; if (s > 700 && s < 940 && side < 0 && RT.chance(0.62)) continue; if (Math.abs(s - 1312) < 46 && side < 0 && RT.chance(0.75)) continue;
    const o = RT.range(2.6, 4), p = at(s, side * (hw + o)); plant(batch, RT.chance(0.42) ? 'willow' : RT.chance(0.3) ? 'autumn' : 'plane', mat4(p.x, 1.05 + (o - 2.2) * 0.25, p.z, RT() * TAU, RT.range(0.68, 0.95)), RT);
    if (city && RT.chance(0.35)) { const q = at(s + 4, side * (hw + 12.6)); plant(batch, 'plane', mat4(q.x, STREET, q.z, RT() * TAU, RT.range(0.5, 0.68)), RT); }
  }
  for (const side of [-1, 1]) for (let s = 6; s < 1645; s += 1.6) { if (natural(s, side) > 0.02 || nearBridge(s, 4)) continue; const hw = at(s).w / 2; if (RT.chance(0.42)) { const o = RT.range(4.6, 5.1), p = at(s, side * (hw + o)); shrub(batch, RT.chance(0.45) ? 0 : 1 + Math.floor(s / 37) % 3, mat4(p.x, 1.42, p.z, RT() * TAU, RT.range(0.55, 0.9))); }
    for (let k = 0; k < 6; k++) { const o = RT.range(1.4, 5), p = at(s + RT() * 1.6, side * (hw + o)), y = o < 2.2 ? lerp(0.64, 0.95, (o - 1.15) / 1.05) : o < 3.8 ? lerp(0.95, 1.42, (o - 2.2) / 1.6) : lerp(1.42, 1.78, (o - 3.8) / 1.7); grassTuft(batch, k & 1, mat4(p.x, y, p.z, RT() * TAU, RT.range(0.7, 1.25)), new THREE.Color().setHSL(0.2, 0.2, RT.range(0.75, 1))); } }
  // --- Adalar kafeleri
  const K = cafeProps(), RC = rng(5);
  for (const side of [-1, 1]) for (let s = 92; s < 640; s += 4.6) {
    if (nearBridge(s, 8) || (side < 0 && s > 490) || (side > 0 && Math.abs(s - 112) < 7)) continue; if (s > 470 && RC.chance(0.6)) continue; const hw = at(s).w / 2, p = at(s, side * (hw + 11)), m = mat4(p.x, STREET + 0.03, p.z, p.ry + RC.range(-0.2, 0.2)); const col = AWN[Math.floor(s / 41) % AWN.length];
    batch.addInst('umbr', K.umbrella, M.fabric, m, col, { near: 420, pad: 2 }); batch.addInst('table', K.table, M.plain, m, null, { near: 150, noReflect: true });
  }
  for (const side of [-1, 1]) for (let s = 94; s < 450; s += 11) { if (nearBridge(s, 10)) continue; const hw = at(s).w / 2; bulbs(B, s, side * (hw + 6.6), s + 11, side * (hw + 13.9), 4.3, 5.2, RC); }
  // --- köprüler, adacık, iskele, araçlar
  BRIDGES.forEach((b) => bridge(root, B, batch, b)); islet(root, B, batch);
  cars(batch);
}

export function bulbs(B, s0, d0, s1, d1, y0, y1) { const a = at(s0, d0), b = at(s1, d1); wire(B, [a.x, STREET + y0, a.z], [b.x, STREET + y1, b.z], 1.1); }
/** Sarkan ampullü tel */
export function wire(B, a, b, sag = 0.8, gap = 0.75, cols = null) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.round(L / gap)); const pt = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; const f = B.f.clone(); B.f.identity();
  let p = pt(0); for (let i = 1; i <= n; i++) { const q = pt(i / n), dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = Math.hypot(dx, dy, dz); B.box(M.dark, IRON, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0.02, 0.02, l, { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) }); if (i < n) { const c = cols ? cols[i % cols.length] : [1, 0.62, 0.26]; B.b.addInst('bulb', bulbGeo(), M.glowDay, mat4(q[0], q[1] - 0.1, q[2], 0, 0.085), new THREE.Color(...c), { cast: false, near: 330 }); } p = q; }
  B.f.copy(f);
}
let _bg; const bulbGeo = () => _bg || (_bg = (() => { const g = new THREE.IcosahedronGeometry(1, 0); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; })());

function lampGeo() {
  const a = prop((q, m) => { const c = DARKGREEN; q.cyl(m, c, 0, 0, 0, 0.17, 0.24, 0.5, 8); q.cyl(m, c, 0, 0.5, 0, 0.06, 0.1, 2.6, 8); q.sph(m, c, 0, 3.1, 0, 0.11, { seg: 8 }); q.cyl(m, c, 0, 3.15, 0, 0.2, 0.09, 0.14, 6); q.cone(m, c, 0, 3.86, 0, 0.32, 0.26, 6); q.sph(m, c, 0, 4.16, 0, 0.06, { seg: 6 }); for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; q.box(m, c, Math.cos(t) * 0.22, 3.28, Math.sin(t) * 0.22, 0.025, 0.6, 0.025); } });
  const g = prop((q, m) => q.cyl(m, new THREE.Color(1, 0.6, 0.25), 0, 3.3, 0, 0.2, 0.15, 0.55, 6), M.glow); return { a, g };
}
function cafeProps() {
  const umbrella = prop((q, m) => { q.cyl(m, C('#ffffff'), 0, 2.35, 0, 0.06, 1.55, 0.55, 8, { open: true }); q.cyl(m, C('#ffffff'), 0, 2.2, 0, 1.55, 1.57, 0.15, 8, { open: true }); q.cyl(m, C('#6b5a48'), 0, 0, 0, 0.03, 0.03, 2.9, 5); });
  const table = prop((q, m) => { const w = C('#8a5a36'), k = C('#2b2622'); q.cyl(m, w, 0, 0.72, 0, 0.42, 0.42, 0.04, 12); q.cyl(m, k, 0, 0, 0, 0.03, 0.2, 0.72, 6); for (const [x, z, c] of [[-0.85, 0, '#b9492f'], [0.85, 0, '#2f6e6a'], [0, 0.85, '#c98a2d']]) { const cc = C(c); q.box(m, cc, x, 0.42, z, 0.42, 0.05, 0.42); q.box(m, cc, x * 1.24, 0.47, z * 1.24, x ? 0.04 : 0.42, 0.42, x ? 0.42 : 0.04); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.box(m, k, x + a * 0.18, 0, z + b * 0.18, 0.03, 0.42, 0.03); } q.cyl(m, C('#a8321f'), 0.1, 0.76, 0.05, 0.035, 0.025, 0.09, 8); q.cyl(m, C('#a8321f'), -0.14, 0.76, -0.1, 0.035, 0.025, 0.09, 8); });
  return { umbrella, table };
}

/* ---------- köprüler ---------- */
export const deckY = (type) => ({ road: 4.6, tram: 4.9, iron: 5.0, white: 5.1, stone: 4.9, flower: 4.9, modern: 5.2, ottoman: 6.6 }[type]);
const BW = { road: 13, tram: 10, iron: 3.6, white: 5.5, stone: 7, flower: 5, modern: 6, ottoman: 5.4 };
export const CARVE = (d, hw) => 0.9 + 3.35 * Math.sqrt(Math.max(0, 1 - Math.pow(d / (hw + 1.2), 2)));
/** z: karşıdan karşıya (−…+), köprünün tabliye yüksekliği */
export function bridgeTop(b, z) { const hw = at(b.s).w / 2, L = hw + (b.type === 'ottoman' ? 17 : 14); const t = clamp(Math.abs(z) / L); const e = b.type === 'road' || b.type === 'tram' ? 1 - Math.pow(t, 3) : b.type === 'ottoman' ? 1 - t : 0.5 + 0.5 * Math.cos(t * Math.PI); return STREET + 0.05 + (deckY(b.type) - STREET) * e; }
function bridge(root, B, batch, b) {
  const p = at(b.s), hw = p.w / 2, W = BW[b.type], L = hw + (b.type === 'ottoman' ? 17 : 14), n = 44; B.f.copy(mat4(p.x, 0, p.z, p.ry)); B.chunk = undefined;
  const top = [], bot = []; for (let i = 0; i <= n; i++) { const z = -L + (2 * L * i) / n; const y = bridgeTop(b, z); top.push([z, y]); const thin = b.type === 'iron' || b.type === 'modern' || b.type === 'white'; const und = Math.abs(z) < hw + 1.15 ? Math.min(y - (thin ? 0.42 : 0.7), CARVE(z, hw) * (thin ? 1.06 : 1)) : -0.5; bot.push([z, thin ? Math.max(und, Math.abs(z) < hw + 1.15 ? y - (b.type === 'modern' ? 0.45 : 1.15 + 1.4 * Math.pow(Math.abs(z) / hw, 3)) : -0.5) : und]); }
  const side = { iron: M.plain, white: M.plaster, tram: M.plain, road: M.stone, stone: M.stone, flower: M.stone, modern: M.plain, ottoman: M.stone }[b.type], col = { iron: C('#1f4a3e'), white: C('#f4efe4'), tram: C('#8f9698'), road: C('#d9d0c0'), stone: C('#e9dfcb'), flower: C('#e2cfb0'), modern: C('#e9ecec'), ottoman: C('#d9c7a5') }[b.type], floor = b.type === 'road' || b.type === 'tram' ? M.asphalt : b.type === 'ottoman' ? M.cobble : b.type === 'iron' || b.type === 'flower' ? M.wood : M.paving;
  const Q = (a, c, d, e) => [a, c, d, e, [[a[2], a[1]], [c[2], c[1]], [d[2], d[1]], [e[2], e[1]]].map((t) => t.map((x) => x / (side.userData.tile || 1)))], qs = [], qt = [], qb = [];
  for (let i = 0; i < n; i++) { const [z0, y0] = top[i], [z1, y1] = top[i + 1], u0 = bot[i][1], u1 = bot[i + 1][1], w = W / 2, ft = floor.userData.tile || 1;
    qt.push([[-w, y0, z0], [-w, y1, z1], [w, y1, z1], [w, y0, z0], [[0, z0 / ft], [0, z1 / ft], [W / ft, z1 / ft], [W / ft, z0 / ft]]]); qs.push(Q([w, u0, z0], [w, y0, z0], [w, y1, z1], [w, u1, z1]), Q([-w, u1, z1], [-w, y1, z1], [-w, y0, z0], [-w, u0, z0])); qb.push(Q([-w, u0, z0], [w, u0, z0], [w, u1, z1], [-w, u1, z1])); }
  B.geo(floor, C('#ffffff'), quadGeo(qt), 0, 0, 0, { uv: 'keep' }); B.geo(side, col, quadGeo(qs), 0, 0, 0, { uv: 'keep' }); B.geo(side, col.clone().multiplyScalar(0.8), quadGeo(qb), 0, 0, 0, { uv: 'keep' });
  // korkuluklar
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.12); for (let i = 0; i < n; i++) { const [z0, y0] = top[i], [z1, y1] = top[i + 1], zz = (z0 + z1) / 2, yy = (y0 + y1) / 2, dz = z1 - z0, rx = -Math.atan2(y1 - y0, dz), l = Math.hypot(dz, y1 - y0) + 0.02;
      if (b.type === 'stone' || b.type === 'ottoman' || b.type === 'road') { B.box(side, col, x, yy - 0.05, zz, 0.3, 0.82, l, { rx }); B.box(M.stone, C('#fff8ea'), x, yy + 0.76, zz, 0.42, 0.12, l, { rx }); }
      else if (b.type === 'white') { B.box(M.plaster, col, x, yy + 0.95, zz, 0.26, 0.14, l, { rx }); B.box(M.plaster, col, x, yy, zz, 0.26, 0.16, l, { rx }); B.lathe(M.plaster, col, x, yy + 0.14, zz, [[0.07, 0], [0.11, 0.2], [0.05, 0.42], [0.07, 0.62], [0.1, 0.82]], 6); }
      else { const rc = b.type === 'modern' ? C('#f5f6f6') : b.type === 'tram' ? C('#6d7678') : DARKGREEN; B.box(M.plain, rc, x, yy + 1.02, zz, 0.08, 0.07, l, { rx }); B.box(M.plain, rc, x, yy + 0.12, zz, 0.05, 0.05, l, { rx }); for (let k = 0; k < 4; k++) { const t = (k + 0.5) / 4; B.box(M.plain, rc, x, lerp(y0, y1, t) + 0.1, lerp(z0, z1, t), 0.03, 0.94, 0.03); } }
      if (b.type === 'flower' && i % 2 === 0) { const m = B.f.clone().multiply(mat4(x + sx * 0.22, yy + 0.55, zz, i, 0.72)); batch.addInst('bush' + (1 + (i >> 1) % 3), bushGeo(1 + (i >> 1) % 3), M.leaf, m, null, { near: 240, cast: false }); B.box(M.wood, C('#8a5a36'), x + sx * 0.2, yy + 0.35, zz, 0.36, 0.34, dz * 1.7, { rx }); } }
  }
  const post = (z, h, r = 9) => { for (const sx of [-1, 1]) { const y = bridgeTop(b, z), w = new THREE.Vector3(sx * (W / 2 - 0.1), y, z).applyMatrix4(B.f); const lg = lampGeoCached(); batch.addInst('lamp', lg.a, M.plain, mat4(w.x, y + 0.75, w.z, 0, 0.8 * h), null, { pad: 1 }); batch.addInst('lampG', lg.g, M.glow, mat4(w.x, y + 0.75, w.z, 0, 0.8 * h), null, { cast: false }); lampAt(w.x, w.z, r, [1, 0.6, 0.26], 0.9, y); } };
  if (b.type === 'white') { // Adalar köprüsü: aslanlar, kemer ve bayraklar
    for (const z of [-hw - 5, hw + 5]) for (const sx of [-1, 1]) { const y = bridgeTop(b, z); B.push(sx * (W / 2 + 0.25), y - 0.1, z, z < 0 ? 0 : Math.PI, 1.0); B.box(M.plaster, col, 0, 0, 0, 1.1, 1.3, 1.7); B.box(M.plaster, col, 0, 1.3, 0, 1.3, 0.16, 1.9); lion(B); B.pop(); }
    post(-6, 1); post(6, 1); for (const sx of [-1, 1]) { const a = new THREE.Vector3(sx * (W / 2 - 0.1), bridgeTop(b, -6) + 3.7, -6).applyMatrix4(B.f), c = new THREE.Vector3(sx * (W / 2 - 0.1), bridgeTop(b, 6) + 3.7, 6).applyMatrix4(B.f); wire(B, a.toArray(), c.toArray(), 0.9, 0.55); }
  }
  if (b.type === 'stone' || b.type === 'flower') { post(-hw * 0.62, 1); post(hw * 0.62, 1); }
  if (b.type === 'road') { post(-10, 1.1); post(0, 1.1); post(10, 1.1); }
  if (b.type === 'ottoman') { B.push(0, bridgeTop(b, 0), 0); for (const sx of [-1, 1]) { B.box(M.stone, col, sx * (W / 2 + 0.05), -0.2, 0, 0.5, 2.6, 2.2); B.gable(M.stone, col, sx * (W / 2 + 0.05), 2.4, 0, 2.5, 0.7, 0.7, { ry: Math.PI / 2 }); } B.pop(); }
  if (b.type === 'modern') { for (const sx of [-1, 1]) { const N = 26, H = 9, R0 = hw + 7; let pr = null; for (let i = 0; i <= N; i++) { const t = -1 + (2 * i) / N, z = t * R0, y = bridgeTop(b, z) * 0 + 4.4 + H * (1 - t * t) - 1.6 * Math.abs(t), x = sx * (W / 2 + 0.3 + 1.6 * (1 - t * t) * 0.6); if (pr) { const [px, py, pz] = pr, l = Math.hypot(x - px, y - py, z - pz); B.box(M.gloss, C('#fbfbf8'), (x + px) / 2, (y + py) / 2 - 0.17, (z + pz) / 2, 0.36, 0.36, l + 0.08, { rx: -Math.asin((y - py) / l) }); } if (i > 2 && i < N - 2 && i % 2 === 0) { const y2 = bridgeTop(b, z) + 0.1; B.cyl(M.metal, C('#e8ecee'), sx * (W / 2), y2, z, 0.025, 0.025, y - y2, 4); } pr = [x, y, z]; } } post(-9, 0.9); post(9, 0.9); }
  if (b.type === 'iron') { for (const sx of [-1, 1]) for (const z of [-hw - 2, hw + 2]) { const y = bridgeTop(b, z); B.box(M.stone, C('#e6dcc8'), sx * (W / 2 + 0.2), y - 0.6, z, 0.75, 2.2, 0.75); B.sph(M.plain, C('#c9a24b'), sx * (W / 2 + 0.2), y + 1.85, z, 0.3); } const arch = 12; for (const sx of [-1, 1]) for (let i = 0; i < arch; i++) { const a = (z) => bridgeTop(b, z) + 0.1 + 0.0 * z; } post(0, 0.85); }
  if (b.type === 'tram') for (const sx of [-1, 1]) { for (const z of [-hw - 4, hw + 4]) { const y = bridgeTop(b, z); B.cyl(M.metal, C('#8b9496'), sx * (W / 2 - 0.3), y, z, 0.07, 0.11, 6.4, 8); } }
  // bağlantı yolu
  if (b.s < 660) for (const sd of [-1, 1]) for (let d = L; d < 130; d += 10) { if (sd < 0 && b.s > 640) break; B.box(b.type === 'road' || b.type === 'tram' ? M.asphalt : M.paving, WHITE, 0, STREET - 0.38, sd * (d + 5), W + (b.type === 'road' ? 0 : 2), 0.42 + (d % 2) * 0.01, 10.02); }
}
let _lg; const lampGeoCached = () => _lg || (_lg = lampGeo());
import { FOREST } from './trees.js';
const bushGeo = (i) => FOREST.bush[i];

export function lion(B) { const c = C('#f2ead9'), m = M.plaster; B.push(0, 1.46, 0); B.sph(m, c, 0, 0.38, -0.15, 0.42, { fz: 1.6, fy: 0.85 }); B.sph(m, c, 0, 0.62, 0.42, 0.40, { fy: 1.15 }); B.sph(m, c, 0, 1.02, 0.6, 0.42); B.sph(m, c, 0, 1.02, 0.84, 0.27); B.box(m, c, 0, 0.86, 1.0, 0.24, 0.2, 0.2); for (const s of [-1, 1]) { B.cyl(m, c, s * 0.2, 0, 0.72, 0.1, 0.13, 0.62, 8); B.sph(m, c, s * 0.2, 0.08, 0.86, 0.15); B.sph(m, c, s * 0.27, 1.33, 0.56, 0.11); B.sph(m, c, s * 0.3, 0.22, -0.5, 0.26, { fy: 1.1 }); } B.pop(); }

function islet(root, B, batch) {
  const p = at(ISLET.s), R = rng(9); B.f.copy(mat4(p.x, 0, p.z, p.ry)); B.chunk = undefined; const ring = (k, y, seg = 40) => { const a = []; for (let i = 0; i <= seg; i++) { const t = (i / seg) * TAU, cs = Math.cos(t), sn = Math.sin(t); a.push([Math.sign(cs) * Math.pow(Math.abs(cs), 0.8) * ISLET.a * k, y, Math.sign(sn) * Math.pow(Math.abs(sn), 0.9) * ISLET.b * k]); } return a; };
  const band = (m, col, A, Bb, tile) => { const q = []; for (let i = 0; i < A.length - 1; i++) { const u0 = (i * 3.4) / tile, u1 = ((i + 1) * 3.4) / tile; q.push([A[i + 1], A[i], Bb[i], Bb[i + 1], [[u1, 0], [u0, 0], [u0, 0.8], [u1, 0.8]]]); } B.geo(m, col, quadGeo(q), 0, 0, 0, { uv: 'keep' }); };
  band(M.stone, C('#e6dfd0'), ring(1, -2.2), ring(1, 0.62), 3.2); band(M.stone, C('#fffaf0'), ring(1, 0.62), ring(0.94, 0.66), 3.2); band(M.grass, C('#eaffda'), ring(0.94, 0.66), ring(0.6, 1.15), 5); band(M.grass, C('#eaffda'), ring(0.6, 1.15), ring(0.02, 1.35), 5);
  // kamelya
  B.push(0, 1.2, 0); B.cyl(M.stone, C('#efe6d3'), 0, 0, 0, 2.9, 3.0, 0.35, 8); for (let i = 0; i < 8; i++) { const t = ((i + 0.5) / 8) * TAU; B.cyl(M.plaster, C('#ffffff'), Math.cos(t) * 2.4, 0.35, Math.sin(t) * 2.4, 0.09, 0.11, 2.5, 8); } B.cyl(M.wood, C('#fff'), 0, 2.8, 0, 2.75, 2.75, 0.2, 8); B.cone(M.roof, C('#8fb5a6'), 0, 3.0, 0, 3.2, 1.8, 8); B.sph(M.gold, C('#e3b252'), 0, 4.95, 0, 0.18); B.pop();
  const w = new THREE.Vector3(0, 0, 0).applyMatrix4(B.f); lampAt(w.x, w.z, 10, [1, 0.62, 0.3], 1.5, 1.3);
  for (const x of [-19, -12.5, 11, 18.5]) { const q = new THREE.Vector3(x, 1.0, R.range(-1.4, 1.4)).applyMatrix4(B.f); plant(batch, x < -15 || x > 15 ? 'willow' : 'plane', mat4(q.x, 0.95, q.z, R() * 6, 0.78), R); }
  for (let i = 0; i < 60; i++) { const t = R() * TAU, k = R.range(0.45, 0.9), q = new THREE.Vector3(Math.cos(t) * ISLET.a * k, 0.9, Math.sin(t) * ISLET.b * k * 0.85).applyMatrix4(B.f); if (R.chance(0.5)) shrub(batch, 1 + (i % 3), mat4(q.x, 0.85, q.z, R() * 6, R.range(0.5, 0.8))); else grassTuft(batch, i & 1, mat4(q.x, 0.85, q.z, R() * 6, 1.1), null); }
}

/** İskele: d işareti yakayı belirler */
export function pier(B, s, side, name) {
  const p = at(s), hw = p.w / 2, wood = C('#fff'); B.f.copy(mat4(p.x + p.nx * side * hw, 0, p.z + p.nz * side * hw, p.ry + (side > 0 ? Math.PI : 0))); B.chunk = undefined;
  B.box(M.wood, wood, 0, 0.62, 1.0, 6.4, 0.12, 4.4, { ry: 0 }); for (const x of [-3, 0, 3]) for (const z of [-0.8, 3.0]) B.cyl(M.wood, C('#8f7a63'), x, -2.4, z, 0.11, 0.13, x && z > 0 ? 3.9 : 3.0, 8);
  for (let i = 0; i < 6; i++) B.box(M.stone, C('#efe8da'), 0, 0.5 + i * 0.26, -1.6 - i * 0.62, 2.6, 0.27, 0.66 + (5 - i) * 0.02);
  B.box(M.wood, C('#5d4632'), -3.0, 1.5, 3.0, 0.1, 1.3, 0.1); B.box(M.wood, C('#5d4632'), 3.0, 1.5, 3.0, 0.1, 1.3, 0.1); return B.f.clone();
}

/* ---------- araçlar (arka caddeler) ---------- */
export const TRAFFIC = [];
function cars(batch) {
  const g = prop((q, m) => { const c = C('#ffffff'), k = C('#15181c'); q.box(m, c, 0, 0.28, 0, 4.2, 0.62, 1.72); q.box(m, k, -0.2, 0.88, 0, 2.3, 0.52, 1.5); q.box(m, c, -0.2, 1.38, 0, 2.0, 0.07, 1.46); for (const x of [-1.3, 1.3]) for (const z of [-0.8, 0.8]) q.cyl(m, k, x, 0.32, z - 0.1, 0.32, 0.32, 0.2, 10, { rx: Math.PI / 2 }); }); const R = rng(31), cols = ['#d8d8d4', '#9b1f1f', '#1f3d63', '#c9c1ae', '#3a3d40', '#e0a42a', '#6f8c7a'].map(C);
  for (const side of [-1, 1]) for (let s = 20; s < (side < 0 ? 630 : 980); s += R.range(9, 34)) { if (nearBridge(s, 9)) continue; const p = at(s, side * (at(s).w / 2 + 40)); batch.addInst('car', g, M.gloss, mat4(p.x, STREET + 0.05, p.z, p.ry), R.pick(cols), { near: 330, noReflect: true }); }
}
