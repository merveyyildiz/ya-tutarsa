import * as THREE from 'three';
import { std } from '../core/shared.js';
import { TEX } from '../core/textures.js';
import { rng, TAU } from '../core/util.js';
import { leafAtlas, M } from './materials.js';

/* Ağaçlar: dallı gövde + yaprak kartları; küresel normallerle yumuşak ışık. */
const CELL = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]];
const v = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

class Leaves {
  constructor() { this.P = []; this.N = []; this.T = []; this.C = []; this.W = []; this.I = []; this.k = 0; }
  /** merkez, yön eksenleri a (genişlik) ve b (yükseklik), hücre, ton, ağaç merkezi */
  card(c, a, b, cell, tint, cen, sway, flut, nmix = 0.85) {
    const [u0, v0] = CELL[cell], e = 0.004;
    for (const [s, t] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
      v.copy(c).addScaledVector(a, s).addScaledVector(b, t); this.P.push(v.x, v.y, v.z);
      n.copy(v).sub(cen).normalize(); n.y += 0.25; n.normalize(); this.N.push(n.x * nmix, n.y, n.z * nmix);
      this.T.push(u0 + e + (s + 0.5) * (0.5 - 2 * e), v0 + e + t * (0.5 - 2 * e)); this.C.push(...tint); this.W.push(sway * Math.max(0, v.y), flut * (cell === 1 ? 1 - t : 0.6 + 0.4 * t));
    }
    const k = this.k; this.I.push(k, k + 1, k + 2, k, k + 2, k + 3); this.k += 4;
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.W, 2)); g.setIndex(this.I); return g; }
}
class Limb {
  constructor() { this.P = []; this.N = []; this.T = []; this.C = []; this.W = []; this.I = []; this.k = 0; }
  tube(pts, r0, r1, seg = 6, sway = 0.004) {
    const d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), base = this.k;
    pts.forEach((p, i) => { d.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize(); a.set(1, 0, 0); if (Math.abs(d.x) > 0.9) a.set(0, 0, 1); a.cross(d).normalize(); b.crossVectors(d, a);
      const r = r0 + (r1 - r0) * (i / (pts.length - 1));
      for (let k = 0; k <= seg; k++) { const t = (k / seg) * TAU, x = Math.cos(t), y = Math.sin(t); n.copy(a).multiplyScalar(x).addScaledVector(b, y); this.P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); this.N.push(n.x, n.y, n.z); this.T.push(k / seg, p.y * 0.3); const sh = 0.7 + 0.3 * Math.min(1, p.y / 2); this.C.push(sh, sh, sh); this.W.push(sway * p.y, 0); }
      if (i) for (let k = 0; k < seg; k++) { const u = base + (i - 1) * (seg + 1) + k, w = u + seg + 1; this.I.push(u, u + 1, w, u + 1, w + 1, w); } });
    this.k += pts.length * (seg + 1);
  }
}
Limb.prototype.geo = Leaves.prototype.geo;

const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
function tintOf(R, base, y01) { const s = (0.62 + 0.5 * y01) * R.range(0.82, 1.18); return [base[0] * s * R.range(0.93, 1.08), base[1] * s, base[2] * s * R.range(0.85, 1.1)]; }

function round(seed, lo, { h = 8.5, r = 3.1, tint = [1, 1, 1], trunk = 0.24 } = {}) {
  const R = rng(seed), L = new Leaves(), T = new Limb(), th = h * 0.36, top = P3(R.range(-0.3, 0.3), th, R.range(-0.3, 0.3)); T.tube([P3(0, -0.4, 0), P3(0.05, th * 0.5, 0), top], trunk, trunk * 0.7, lo ? 5 : 8);
  const cen = P3(0, h * 0.62, 0), nb = 8;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + R() * 0.5, ry = i === 0 ? 0 : R.range(0.45, 1) * r * 0.62, c = P3(Math.cos(a) * ry, h * (0.5 + 0.34 * R()) + (i === 0 ? h * 0.2 : 0), Math.sin(a) * ry), br = r * R.range(0.46, 0.62);
    if (!lo) T.tube([top.clone(), top.clone().lerp(c, 0.5).add(P3(0, 0.3, 0)), c], trunk * 0.45, 0.03, 5);
    const nc = lo ? 8 : 24, sz = lo ? 2.5 : 1.65;
    for (let k = 0; k < nc; k++) { const u = R() * 2 - 1, t = R() * TAU, q = Math.sqrt(1 - u * u), rr = br * R.range(0.7, 1); const p = P3(Math.cos(t) * q * rr, u * rr * 0.85, Math.sin(t) * q * rr).add(c); const out = p.clone().sub(c).normalize(), a1 = P3(R() - 0.5, R() - 0.5, R() - 0.5).cross(out).normalize(), b1 = P3().crossVectors(out, a1); const s = sz * R.range(0.8, 1.2); p.addScaledVector(b1, -s / 2); L.card(p, a1.multiplyScalar(s), b1.multiplyScalar(s).addScaledVector(out, 0.35), 0, tintOf(R, tint, (p.y - h * 0.35) / (h * 0.65)), cen, 0.012, 0.03); }
  }
  return [T.geo(), L.geo()];
}
function willow(seed, lo) {
  const R = rng(seed), L = new Leaves(), T = new Limb(), h = 7.6; T.tube([P3(0, -0.4, 0), P3(0.15, 1.6, 0.1), P3(0.05, 3.1, 0)], 0.34, 0.24, lo ? 5 : 8); const cen = P3(0, 4.6, 0);
  const nb = lo ? 5 : 9; for (let i = 0; i < nb && !lo; i++) { const a = (i / nb) * TAU + R() * 0.4, r = R.range(1.6, 2.7); T.tube([P3(0.05, 3, 0), P3(Math.cos(a) * r * 0.5, 5.4, Math.sin(a) * r * 0.5), P3(Math.cos(a) * r, 6 - R(), Math.sin(a) * r)], 0.13, 0.03, 5); }
  const tn = [1.12, 1.12, 0.82], n1 = lo ? 20 : 54, n2 = lo ? 34 : 96;
  for (let k = 0; k < n1; k++) { const t = R() * TAU, q = Math.sqrt(R()), p = P3(Math.cos(t) * q * 2.6, 5 + (1 - q * q) * 2.3 + R() * 0.4, Math.sin(t) * q * 2.6), out = p.clone().sub(cen).normalize(), a1 = P3(R() - 0.5, R() - 0.5, R() - 0.5).cross(out).normalize(), b1 = P3().crossVectors(out, a1), s = lo ? 2.4 : 1.7; p.addScaledVector(b1, -s / 2); L.card(p, a1.multiplyScalar(s), b1.multiplyScalar(s), 0, tintOf(R, tn, 0.7), cen, 0.012, 0.03); }
  for (let k = 0; k < n2; k++) { const t = (k / n2) * TAU * 3 + R() * 0.4, r = R.range(1.3, 3.5), y1 = 6.7 - r * r * 0.13, len = R.range(2.6, 4.6) * (0.6 + r * 0.13), w = lo ? 2.3 : 1.45, tan = P3(-Math.sin(t), 0, Math.cos(t)); const c = P3(Math.cos(t) * r * 1.06, y1 - len, Math.sin(t) * r * 1.06); L.card(c, tan.multiplyScalar(w), P3(-Math.cos(t) * r * 0.12, len, -Math.sin(t) * r * 0.12), 1, tintOf(R, tn, 0.35 + R() * 0.5), cen, 0.014, 0.09); }
  return [T.geo(), L.geo()];
}
function poplar(seed, lo) {
  const R = rng(seed), L = new Leaves(), T = new Limb(), h = 14; T.tube([P3(0, -0.4, 0), P3(0, h * 0.4, 0), P3(0, h * 0.85, 0)], 0.22, 0.05, lo ? 4 : 6); const nc = lo ? 38 : 120;
  for (let k = 0; k < nc; k++) { const y = 0.13 + 0.87 * (k / nc), rr = 1.25 * Math.pow(Math.sin(Math.PI * Math.min(1, y * 0.86 + 0.1)), 0.7) + 0.12, t = R() * TAU, p = P3(Math.cos(t) * rr * R.range(0.5, 1), y * h, Math.sin(t) * rr * R.range(0.5, 1)), tan = P3(-Math.sin(t), 0, Math.cos(t)), s = lo ? 2.3 : 1.45; L.card(p.add(P3(0, -s / 2, 0)), tan.multiplyScalar(s), P3(Math.cos(t) * 0.2, s * 1.35, Math.sin(t) * 0.2), 0, tintOf(R, [0.95, 1.05, 0.8], y), P3(0, p.y - 0.6, 0), 0.016, 0.04); }
  return [T.geo(), L.geo()];
}
function pine(seed, lo) {
  const R = rng(seed), L = new Leaves(), T = new Limb(), h = R.range(9, 11.5); T.tube([P3(0, -0.4, 0), P3(0, h * 0.5, 0), P3(0, h, 0)], 0.2, 0.03, lo ? 4 : 6); const ly = lo ? 7 : 12;
  for (let i = 0; i < ly; i++) { const f = i / (ly - 1), y = 1.3 + f * (h - 1.9), r = 2.7 * Math.pow(1 - f, 0.85) + 0.35, nc = lo ? 5 : Math.round(9 - f * 4); for (let k = 0; k < nc; k++) { const t = (k / nc) * TAU + i * 0.7 + R() * 0.3, dir = P3(Math.cos(t), -0.28 + R() * 0.15, Math.sin(t)), tan = P3(-Math.sin(t), 0, Math.cos(t)); L.card(P3(0, y, 0).addScaledVector(dir, 0.05), tan.multiplyScalar(r * (lo ? 1.25 : 0.95)), dir.multiplyScalar(r), 2, tintOf(R, [1, 1.1, 1], 0.3 + f * 0.7), P3(0, y - 1.2, 0), 0.007, 0.02, 0.7); } }
  return [T.geo(), L.geo()];
}
function bush(seed, flower) {
  const R = rng(seed), L = new Leaves(), cen = P3(0, 0.2, 0); for (let k = 0; k < 15; k++) { const t = R() * TAU, u = R(), q = Math.sqrt(1 - u * u), out = P3(Math.cos(t) * q, u, Math.sin(t) * q), p = out.clone().multiplyScalar(0.55), a1 = P3(R() - 0.5, R() - 0.5, R() - 0.5).cross(out).normalize(), b1 = P3().crossVectors(out, a1); p.addScaledVector(b1, -0.5); const fl = flower && k % 2; L.card(p, a1, b1, 0, fl ? flower.map((x) => x * R.range(0.8, 1.2)) : tintOf(R, [0.9, 1.05, 0.8], 0.5 + u * 0.5), cen, 0.01, 0.015); }
  return L.geo();
}
function tuft(seed) { const R = rng(seed), L = new Leaves(); for (let k = 0; k < 2; k++) { const t = (k / 2) * Math.PI + R() * 0.5; L.card(P3(0, -0.03, 0), P3(Math.cos(t) * 0.8, 0, Math.sin(t) * 0.8), P3(0, 0.42, 0), 3, [1, 1.05, 0.9], P3(0, -3, 0), 0, 0.05, 0.3); } return L.geo(); }

export const FOREST = {};
export function makeTrees() {
  const atlas = leafAtlas();
  M.leaf = std({ name: 'leaf', map: atlas, wind: true, side: THREE.DoubleSide, alphaTest: 0.36, a2c: true, rough: 0.82, thin: 0.16, env: 0.85, frag: 'if (!gl_FrontFacing) normal = -normal; wN = inverseTransformDirection(normal, viewMatrix);' });
  M.bark = std({ name: 'bark', tex: TEX.wood, wind: true, color: 0x7a6656 });
  FOREST.make = {
    plane: [round, [[11, { h: 9.2, r: 3.4 }], [12, { h: 8, r: 3 }], [13, { h: 10, r: 3.5, tint: [1.08, 1.0, 0.8] }]]],
    autumn: [round, [[21, { h: 7.2, r: 2.7, tint: [2.0, 1.05, 0.5] }], [22, { h: 7.8, r: 2.9, tint: [2.2, 0.78, 0.45] }]]],
    willow: [willow, [[31], [32]]], poplar: [poplar, [[41], [42]]], pine: [pine, [[51], [52], [53]]],
  };
  FOREST.geo = {}; for (const [k, [f, vs]] of Object.entries(FOREST.make)) FOREST.geo[k] = vs.map(([s, o]) => ({ hi: f(s, false, o), lo: f(s, true, o) }));
  FOREST.bush = [bush(61), bush(62, [2.6, 0.7, 1.4]), bush(63, [2.8, 1.8, 0.6]), bush(64, [1.6, 1.0, 2.6])]; FOREST.tuft = [tuft(71), tuft(72)];
}
/** Ağaç dik: yakın ve uzak ayrıntı düzeyleri birlikte kaydedilir */
export function plant(batch, kind, m, R) {
  const set = FOREST.geo[kind], i = Math.floor(R() * set.length), g = set[i], c = new THREE.Color().setHSL(R.range(0.13, 0.26), 0.35, R.range(0.72, 0.9)).lerp(new THREE.Color(1, 1, 1), 0.55);
  for (const l of ['hi', 'lo']) { batch.addInst(`${kind}${i}T${l}`, g[l][0], M.bark, m, null, { lod: l, pad: 6, cast: l === 'hi' }); batch.addInst(`${kind}${i}L${l}`, g[l][1], M.leaf, m, c, { lod: l, pad: 6 }); }
}
export const shrub = (batch, i, m) => batch.addInst('bush' + i, FOREST.bush[i], M.leaf, m, null, { near: 190, cast: false, noReflect: true });
export const grassTuft = (batch, i, m, c) => batch.addInst('tuft' + i, FOREST.tuft[i], M.leaf, m, c, { near: 95, cast: false, noReflect: true });
