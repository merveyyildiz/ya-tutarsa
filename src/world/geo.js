import * as THREE from 'three';
import { fbm2, TAU } from '../core/util.js';

/** Kesitlerden gövde: sec = {x, y0, y1, w, p} (süperelips halkalar, +X ileri) */
export function loft(secs, seg = 18, { cap = true, uvs = 1 } = {}) {
  const P = [], T = [], I = [], W = seg + 1; let len = 0;
  secs.forEach((s, i) => {
    if (i) len += Math.abs(s.x - secs[i - 1].x); const cy = (s.y0 + s.y1) / 2, h = (s.y1 - s.y0) / 2, p = 2 / (s.p || 3);
    for (let k = 0; k <= seg; k++) { const t = (k / seg) * TAU, c = Math.cos(t), q = Math.sin(t), z = Math.sign(c) * Math.pow(Math.abs(c), p) * s.w, y = Math.sign(q) * Math.pow(Math.abs(q), p) * h; P.push(s.x, cy + y, z * (s.taper ? 1 - s.taper * (y / h * 0.5 + 0.5) : 1)); T.push(len * uvs, (k / seg) * 4 * uvs); }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * W + k, b = i * W + k; I.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  if (cap) for (const [i, f] of [[0, 1], [secs.length - 1, 0]]) { const s = secs[i], c = P.length / 3; P.push(s.x, (s.y0 + s.y1) / 2, 0); T.push(0, 0); const b0 = P.length / 3; for (let k = 0; k <= seg; k++) { const j = (i * W + k) * 3; P.push(P[j], P[j + 1], P[j + 2]); T.push(P[j + 2], P[j + 1]); } for (let k = 0; k < seg; k++) f ? I.push(c, b0 + k + 1, b0 + k) : I.push(c, b0 + k, b0 + k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  // dikiş normallerini birleştir
  const N = g.attributes.normal; for (let i = 0; i < secs.length; i++) { const a = i * W, b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}

/** Kemerli duvar: sivri (pointed) ya da yuvarlak açıklıklar */
export function archWall(w, h, n, ow, sh, t, pointed = true) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); const step = w / n, r = ow / 2;
  for (let i = 0; i < n; i++) { const c = -w / 2 + step * (i + 0.5), p = new THREE.Path(); p.moveTo(c - r, 0.001); p.lineTo(c - r, sh); if (pointed) { p.quadraticCurveTo(c - r, sh + r * 0.85, c, sh + r * 1.3); p.quadraticCurveTo(c + r, sh + r * 0.85, c + r, sh); } else p.absarc(c, sh, r, Math.PI, 0, true); p.lineTo(c + r, 0.001); p.closePath(); s.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -t / 2); return g;
}
export function archShape(ow, sh, t, pointed = true) { const r = ow / 2, p = new THREE.Shape(); p.moveTo(-r, 0); p.lineTo(r, 0); p.lineTo(r, sh); if (pointed) { p.quadraticCurveTo(r, sh + r * 0.85, 0, sh + r * 1.3); p.quadraticCurveTo(-r, sh + r * 0.85, -r, sh); } else p.absarc(0, sh, r, 0, Math.PI, false); p.closePath(); return new THREE.ExtrudeGeometry(p, { depth: t, bevelEnabled: false, curveSegments: 8 }); }

export function boulder(seed = 1, det = 3, amp = 0.35) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x); const n = fbm2(x * 1.4 + seed * 3.1 + z, y * 1.6 + z * 1.2 + seed, 4) - 0.5, st = Math.round(y * 3 + n) / 3 - y; const k = 1 + n * amp * 2 - Math.abs(st) * 0.12; p.setXYZ(i, x * k, y * k * (0.9), z * k); }
  g.deleteAttribute('uv'); const h = mergeSmooth(g); return h;
}
/** İndekssiz geometriyi köşe kaynaklayıp yumuşak normallerle döndürür */
export function mergeSmooth(g) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, m = new Map(), P = [], I = []; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; let j = m.get(k); if (j === undefined) { j = P.length / 3; m.set(k, j); P.push(p.getX(i), p.getY(i), p.getZ(i)); } I.push(j); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(I); o.computeVertexNormals(); return o;
}
/** Peribacası: yağmurun oyduğu tüf konileri; bazılarının tepesinde yassı bazalt başlık */
export function chimneyRock(seed, seg = 26) {
  const P = [], I = []; const cone = (h, r0, ox, oz, sd) => { const N = 12, b = P.length / 3; for (let j = 0; j <= N; j++) { const v = j / N, y = v * h, r = r0 * (0.10 + 0.90 * Math.pow(1 - v, 1.25)) * (1 + 0.05 * Math.sin(v * 21 + sd)); for (let k = 0; k < seg; k++) { const a = (k / seg) * TAU, cx = Math.cos(a), cz = Math.sin(a), gully = 1 - 0.20 * Math.pow(Math.abs(Math.sin(a * 3.5 + sd * 1.7 + v * 0.8)), 0.6) * (1 - v * 0.5), n = 0.78 + 0.5 * fbm2(cx * 1.3 + sd * 5, cz * 1.3 + y * 0.45 + sd, 4); P.push(ox * (1 + v * 0.1) + cx * r * gully * n + 0.25 * v * Math.sin(sd * 3), y, oz + cz * r * gully * n + 0.25 * v * Math.cos(sd * 2)); if (j) { const p = b + (j - 1) * seg + k, q = b + (j - 1) * seg + ((k + 1) % seg); I.push(p, p + seg, q, q, p + seg, q + seg); } } } const t = P.length / 3; P.push(ox * 1.1 + 0.25 * Math.sin(sd * 3), h + 0.08, oz + 0.25 * Math.cos(sd * 2)); for (let k = 0; k < seg; k++) I.push(t, t - seg + ((k + 1) % seg), t - seg + k); };
  cone(6.2, 2.3, 0, 0, seed); if (seed % 2) cone(4.3, 1.8, 1.9, 0.5, seed + 4); if (seed > 2) cone(3.0, 1.6, -1.7, 0.9, seed + 9);
  if (seed % 2 === 0) { const b = P.length / 3, n = 9, ox = 0.25 * Math.sin(seed * 3), oz = 0.25 * Math.cos(seed * 2); for (const [y, k] of [[5.75, 0.72], [5.95, 1], [6.35, 0.94], [6.5, 0.6]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = k * (0.95 + 0.42 * Math.sin(i * 2.4 + seed)); P.push(ox + Math.cos(a) * r * 1.25, y + Math.cos(a) * 0.16, oz + Math.sin(a) * r * 0.85); } for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const p = b + j * n + i, q = b + j * n + ((i + 1) % n); I.push(p, p + n, q, q, p + n, q + n); } const c = P.length / 3; P.push(ox, 6.55, oz, ox, 5.75, oz); for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; I.push(c, b + 3 * n + i2, b + 3 * n + i, c + 1, b + i, b + i2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
