import * as THREE from 'three';
import { bump, clamp, fbm2, lerp, smooth } from '../core/util.js';

/* Porsuk'un oyundaki yatağı. +X yönüne akar; d>0 sağ yaka (+Z), d<0 sol yaka. */
const CP = [[-1000, 22], [-930, 18], [-860, 0], [-740, -30], [-610, -10], [-490, 35], [-360, 40], [-230, 0], [-100, -45], [30, -50], [160, -10], [290, 45], [420, 60], [550, 20], [680, -35], [800, -50], [920, -20], [1010, 0]];

const curve = new THREE.CatmullRomCurve3(CP.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
curve.arcLengthDivisions = 3000;
export const LEN = Math.floor(curve.getLength());
const N = LEN + 1;
const px = new Float32Array(N), pz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), ww = new Float32Array(N);

export const BRIDGES = [
  { s: 74, type: 'road' }, { s: 186, type: 'iron' }, { s: 345, type: 'white' }, { s: 452, type: 'tram' }, { s: 655, type: 'stone' },
  { s: 985, type: 'flower' }, { s: 1205, type: 'modern' }, { s: 1432, type: 'stone' }, { s: 1650, type: 'ottoman' },
];
export const ISLET = { s: 262, d: 0, a: 27, b: 6.2 };
export const LAKE_S = LEN - 46;

const widthAt = (s) => 25 + 23 * bump(212, 238, 286, 312, s) + 20 * bump(1035, 1070, 1115, 1150, s) + 26 * bump(1262, 1295, 1345, 1385, s)
  + 14 * bump(1505, 1530, 1555, 1580, s) + 72 * smooth(LEN - 170, LEN - 70, s);
for (let i = 0; i < N; i++) {
  const u = i / (N - 1), p = curve.getPointAt(u), t = curve.getTangentAt(u);
  px[i] = p.x; pz[i] = p.z; tx[i] = t.x; tz[i] = t.z; ww[i] = widthAt(i);
}

/** s boyunca (metre) konum, teğet, sağ normal ve genişlik */
export function at(s, d = 0, out = {}) {
  const c = clamp(s, 0, LEN - 0.001), i = Math.floor(c), f = c - i, j = Math.min(i + 1, N - 1);
  const X = lerp(px[i], px[j], f), Z = lerp(pz[i], pz[j], f);
  let TX = lerp(tx[i], tx[j], f), TZ = lerp(tz[i], tz[j], f); const l = Math.hypot(TX, TZ); TX /= l; TZ /= l;
  out.tx = TX; out.tz = TZ; out.nx = -TZ; out.nz = TX; out.w = lerp(ww[i], ww[j], f);
  out.x = X - TZ * d; out.z = Z + TX * d; out.ry = Math.atan2(-TZ, TX);
  return out;
}

const q0 = {};
/** Dünya noktası → nehir koordinatı (s, işaretli d, genişlik) */
export function query(x, z, hint = -1, out = q0) {
  let best = 1e18, bi = 0;
  if (hint >= 0) {
    const a = Math.max(0, Math.floor(hint) - 30), b = Math.min(N - 1, a + 60);
    for (let i = a; i <= b; i += 2) { const dx = x - px[i], dz = z - pz[i], q = dx * dx + dz * dz; if (q < best) { best = q; bi = i; } }
  } else {
    for (let i = 0; i < N; i += 24) { const dx = x - px[i], dz = z - pz[i], q = dx * dx + dz * dz; if (q < best) { best = q; bi = i; } }
    const a = Math.max(0, bi - 26), b = Math.min(N - 1, bi + 26);
    for (let i = a; i <= b; i += 3) { const dx = x - px[i], dz = z - pz[i], q = dx * dx + dz * dz; if (q < best) { best = q; bi = i; } }
  }
  for (let i = Math.max(0, bi - 3); i <= Math.min(N - 1, bi + 3); i++) { const dx = x - px[i], dz = z - pz[i], q = dx * dx + dz * dz; if (q < best) { best = q; bi = i; } }
  const dx = x - px[bi], dz = z - pz[bi], al = dx * tx[bi] + dz * tz[bi];
  out.s = clamp(bi + clamp(al, -1, 1), 0, LEN);
  const side = -dx * tz[bi] + dz * tx[bi];
  const end = (bi === 0 && al < 0) || (bi === N - 1 && al > 0);
  out.d = end ? Math.sign(side || 1) * Math.hypot(dx, dz) : side;
  out.w = ww[bi]; out.end = end;
  return out;
}

/** 0: taş rıhtım, 1: doğal kıyı */
export function natural(s, side) {
  let n = smooth(1668, 1700, s);
  if (side > 0) n = Math.max(n, bump(1032, 1050, 1132, 1150, s), bump(1500, 1518, 1566, 1584, s));
  return n;
}
export const sandy = (s, side) => (side > 0 ? bump(1030, 1048, 1134, 1152, s) : 0);
export const STREET = 2.0;

const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); };
/** Zemin yüksekliği (kıyı şeridi dahil) */
export function ground(x, z, q = query(x, z, -1, {})) {
  const { s, d } = q, side = d < 0 ? -1 : 1, o = Math.abs(d) - q.w / 2;
  let h = STREET;
  if (side < 0) {
    const m = smooth(640, 730, s) * (1 - smooth(955, 1050, s));
    h += m * (30 * smooth(30, 185, o) + 0.8 * smooth(14, 30, o));
    h = lerp(h, STREET + 1.2, bump(864, 878, 948, 964, s) * smooth(18, 30, o) * (1 - smooth(90, 122, o))); // Kurşunlu terası
  } else {
    const m = bump(1430, 1512, 1575, 1655, s);
    h += m * (44 * smooth(16, 105, o));
  }
  const f = smooth(1590, 1720, s);
  if (f > 0) {
    const n = fbm2(x * 0.012 + 5, z * 0.012, 4);
    h += f * (smooth(12, 90, o) * (6 + 34 * n * n) + 1.6 * (fbm2(x * 0.06, z * 0.06, 3) - 0.5) * smooth(4, 14, o));
  }
  const far = smooth(230, 430, o);
  if (far > 0) h += far * (16 + 120 * Math.pow(fbm2(x * 0.0032 + 11, z * 0.0032 + 3, 5), 1.7));
  const park = smooth(24, 60, o) * (1 - f) * smooth(990, 1030, s);
  h += park * 2.2 * (fbm2(x * 0.03, z * 0.03, 3) - 0.35);
  const nat = natural(s, side);
  if (nat > 0 && o < 16) {
    const y = o < 0 ? Math.max(-2.6, o * 0.42) : lerp(0, STREET, Math.pow(clamp(o / 14), 0.85)) + (h - STREET) * smooth(4, 16, o);
    h = lerp(h, y, nat);
  }
  if (o < 0 && nat < 1) h = lerp(-2.4, h, nat);
  return h;
}
export const groundAt = (s, d) => { const p = at(s, d); return ground(p.x, p.z, { s, d, w: p.w }); };
export { smin };
