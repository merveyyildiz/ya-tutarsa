import * as THREE from 'three';
import { std } from '../core/shared.js';
import { TEX } from '../core/textures.js';
import { clamp, fbm2, lerp, smooth, bump } from '../core/util.js';
import { LEN, STREET, at, ground, natural, query, sandy } from './river.js';
import { M } from './materials.js';

const TERRAIN_F = /* glsl */`{
  vec2 w = vWPos.xz; vec4 g = texture2D(tG, w * .19), g2 = texture2D(tG, w * .031 + .3); vec3 gr = g.rgb * g.rgb * (.55 + g2.rgb * 1.0) * vec3(1.12, 1.16, 1.0);
  vec4 pv = texture2D(tP, w * .31); vec4 sd = texture2D(tS, w * .17);
  vec3 bl = pow(abs(wN), vec3(4.)); bl /= bl.x + bl.y + bl.z; vec4 rk = texture2D(tR, vWPos.zy * .085) * bl.x + texture2D(tR, w * .085) * bl.y + texture2D(tR, vWPos.xy * .085) * bl.z;
  float steep = smoothstep(.80, .60, wN.y + (rk.a - .9) * .4);
  vec3 c = gr; float ro = .95;
  vec3 dry = vec3(.46, .38, .20) * (.6 + g.r * .9); c = mix(c, dry, vMask.w * smoothstep(.25, .75, g2.g + .15));
  c = mix(c, pv.rgb * pv.rgb * .85, vMask.x); ro = mix(ro, .8, vMask.x);
  c = mix(c, sd.rgb * sd.rgb, vMask.y);
  c = mix(c, rk.rgb * rk.rgb, clamp(max(vMask.z, steep), 0., 1.));
  float wet = smoothstep(.55, .02, vWPos.y); c *= 1. - .5 * wet; ro = mix(ro, .35, wet);
  diffuseColor.rgb = c * vColor.rgb; roughnessFactor = ro;
}`;

export function buildTerrain(root) {
  const mat = std({
    name: 'terrain', uniforms: { tG: { value: TEX.grass.map }, tP: { value: TEX.asphalt.map }, tS: { value: TEX.sand.map }, tR: { value: TEX.rock.map } },
    vertPars: 'attribute vec4 aMask; varying vec4 vMask;', vert: 'vMask = aMask;', fragPars: 'uniform sampler2D tG, tP, tS, tR; varying vec4 vMask;', frag: TERRAIN_F,
  });
  M.terrain = mat;
  const X0 = -1160, X1 = 1300, Z0 = -560, Z1 = 560, st = 5, nx = Math.round((X1 - X0) / st), nz = Math.round((Z1 - Z0) / st), TX = 82;
  const q = {};
  // Tek yükseklik ızgarası; komşu karolar kenar köşelerini paylaşır
  const W = nx + 1, Hh = new Float32Array(W * (nz + 1)), Mk = new Float32Array(W * (nz + 1) * 4), Cl = new Float32Array(W * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * st, z = Z0 + j * st, k = j * W + i; query(x, z, -1, q);
    const side = q.d < 0 ? -1 : 1, o = Math.abs(q.d) - q.w / 2; let h = ground(x, z, q);
    if (!q.end && q.s > 1 && q.s < LEN - 1 && o < 6.5) h = Math.min(h - 0.25, -3.2) ; // kıyı şeridi örtüyor
    Hh[k] = h;
    const f = smooth(1590, 1700, q.s), city = 1 - smooth(640, 700, q.s) * (side < 0 ? 1 : 0), cs = city * (1 - smooth(side < 0 ? 640 : 975, side < 0 ? 690 : 1010, q.s));
    Mk[k * 4] = clamp(cs * smooth(9, 14, o) * (1 - smooth(150, 200, o)));
    Mk[k * 4 + 1] = sandy(q.s, side) * (1 - smooth(16, 26, o));
    Mk[k * 4 + 2] = f * smooth(0.5, 0.68, fbm2(x * 0.03, z * 0.03, 3)) * smooth(8, 30, o);
    Mk[k * 4 + 3] = clamp(f * 0.9 + smooth(150, 330, o) * 0.8 + 0.15);
    Cl[k] = 0.84 + 0.3 * fbm2(x * 0.02 + 40, z * 0.02, 3);
  }
  const hAt = (i, j) => Hh[clamp(j, 0, nz) * W + clamp(i, 0, nx)];
  for (let tx = 0; tx * TX < nx; tx++) {
    const i0 = tx * TX, i1 = Math.min(nx, i0 + TX), P = [], N = [], C = [], A = [], I = [], w = i1 - i0 + 1;
    for (let j = 0; j <= nz; j++) for (let i = i0; i <= i1; i++) {
      const k = j * W + i; P.push(X0 + i * st, Hh[k], Z0 + j * st);
      const a = hAt(i - 1, j) - hAt(i + 1, j), b = hAt(i, j - 1) - hAt(i, j + 1), l = Math.hypot(a, 2 * st, b); N.push(a / l, (2 * st) / l, b / l);
      C.push(Cl[k], Cl[k], Cl[k]); A.push(Mk[k * 4], Mk[k * 4 + 1], Mk[k * 4 + 2], Mk[k * 4 + 3]);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + w; if (Math.max(P[a * 3 + 1], P[a * 3 + 4], P[b * 3 + 1], P[b * 3 + 4]) < -3) continue; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aMask', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.name = 'terrain#' + tx; root.add(m);
  }
  bankStrips(root, mat); outskirts(root, mat, X0, X1, Z0, Z1, (x, z) => hAt(Math.round((x - X0) / st), Math.round((z - Z0) / st)));
}

/** Haritanın kenarından ufka uzanan seyrek bozkır tepeleri: uçarken dünyanın bittiği yer görünmesin */
function outskirts(root, mat, X0, X1, Z0, Z1, h) {
  const R = [-16, 60, 190, 420, 800, 1400], cx = (X0 + X1) / 2, hx = (X1 - X0) / 2, hz = (Z1 - Z0) / 2, per = [], P = [], C = [], A = [], I = []; for (let x = -hx; x < hx; x += 24) per.push([x, -hz]); for (let z = -hz; z < hz; z += 24) per.push([hx, z]); for (let x = hx; x > -hx; x -= 24) per.push([x, hz]); for (let z = hz; z > -hz; z -= 24) per.push([-hx, z]); const n = per.length;
  R.forEach((r, j) => per.forEach(([x, z]) => { const ox = Math.abs(x) >= hx - 1 ? Math.sign(x) : (x / hx) ** 3, oz = Math.abs(z) >= hz - 1 ? Math.sign(z) : (z / hz) ** 3, X = cx + x + ox * r, Z = z + oz * r, e = h(cx + x, z), y = j === 0 ? h(X, Z) - 1.5 : lerp(e, 26 + 120 * fbm2(X * 0.0032 + 7, Z * 0.0032, 4), smooth(0, 420, r)); P.push(X, y, Z); const c = 0.84 + 0.3 * fbm2(X * 0.01, Z * 0.01, 3); C.push(c, c, c); A.push(0, 0, 0, 0.95); }));
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); I.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aMask', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(n * 3) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, mat); m.name = 'outskirts'; m.castShadow = m.receiveShadow = false; m.frustumCulled = false; root.add(m);
}

/** Bir kesiti nehir boyunca süpürür. prof: [[o,y,v],...] */
export function sweep(root, mat, s0, s1, side, prof, { step = 2, tile = 3, color = [1, 1, 1], cast = false, mask = null, name = '', noReflect = false } = {}) {
  const span = 170;
  for (let a = s0; a < s1 - 0.01; a = Math.min(s1, a + span)) {
    const b = Math.min(s1, a + span), n = Math.max(1, Math.round((b - a) / step)), P = [], T = [], C = [], A = [], I = []; let cnt = 0, wid = 0;
    for (let i = 0; i <= n; i++) {
      const s = a + ((b - a) * i) / n, p = at(s), pf = typeof prof === 'function' ? prof(s) : prof; let v = 0; wid = pf.length;
      pf.forEach(([o, y], k) => {
        if (k) v += Math.hypot(o - pf[k - 1][0], y - pf[k - 1][1]); const d = side * (p.w / 2 + o);
        P.push(p.x + p.nx * d, y, p.z + p.nz * d); T.push(s / tile, v / tile); const c = typeof color === 'function' ? color(s, o) : color; C.push(...c); if (mask) A.push(...mask(s, o));
      });
      if (i) for (let k = 0; k < wid - 1; k++) { const u = cnt - wid + k, w = cnt + k; if (side < 0) I.push(u, w, u + 1, w, w + 1, u + 1); else I.push(u, u + 1, w, w, u + 1, w + 1); }
      cnt += wid;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (mask) g.setAttribute('aMask', new THREE.Float32BufferAttribute(A, 4));
    g.setIndex(I); g.computeVertexNormals();
    // ters bakan yüzeyleri düzelt
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = cast; m.name = name || 'sweep'; if (noReflect) m.layers.set(1); root.add(m);
  }
}

/** Taş rıhtım aralıkları */
export function quayRuns(side) {
  const r = []; let a = -1; for (let s = 2; s <= LEN - 2; s += 2) { const q = natural(s, side) < 0.02; if (q && a < 0) a = s; if (!q && a >= 0) { r.push([a, s]); a = -1; } } if (a >= 0) r.push([a, LEN - 2]); return r;
}

function bankStrips(root, terr) {
  for (const side of [-1, 1]) {
    for (const [a, b] of quayRuns(side)) {
      sweep(root, M.stone, a, b, side, [[0, -2.4], [0, 0.5]], { tile: 3.2, color: (s, o) => [0.86, 0.86, 0.80], name: 'quay' });
      sweep(root, M.stone, a, b, side, [[0, 0.5], [1.15, 0.52], [1.15, 0.66]], { tile: 3.2, name: 'ledge', color: [1.08, 1.05, 1] });
      const city = (s) => (side < 0 ? s < 640 : s < 985);
      sweep(root, M.grass, a, b, side, [[1.15, 0.64], [2.2, 0.95], [3.8, 1.42], [5.5, 1.78]], { tile: 5, name: 'slope', color: [1.05, 1.1, 1] });
      // alçak tuğla duvar + korkuluk
      sweep(root, M.brick, a, b, side, [[5.5, 1.6], [5.5, 2.34]], { tile: 1.5, name: 'wall' });
      sweep(root, M.stone, a, b, side, [[5.42, 2.30], [5.42, 2.42], [5.98, 2.42], [5.98, 2.30]], { tile: 3.2, name: 'coping', color: [1.1, 1.06, 1] });
      sweep(root, M.brick, a, b, side, [[5.92, 2.34], [5.92, 1.98]], { tile: 1.5, name: 'wall2' });
      sweep(root, M.rail, a, b, side, (s) => [[5.7, 2.42], [5.7, 3.12]], { tile: 1, name: 'rail', color: [0.05, 0.16, 0.12] });
      const w1 = (s) => 13.6;
      sweep(root, M.paving, a, b, side, (s) => { const y = STREET + 0.02; return [[5.92, y], [9.5, y], [w1(s), y], [w1(s) + 0.01, y - 0.4]]; }, { tile: 3.2, name: 'promenade' });
    }
    // Doğal kıyı: arazi malzemesiyle ince şerit
    let a = -1; const run = (x, y) => sweep(root, terr, x, y, side, (s) => { const pr = []; for (let k = 0; k <= 15; k++) { const o = -5 + k * 1.35, p = at(s), d = side * (p.w / 2 + o); const n = natural(s, side); const h = ground(p.x + p.nx * d, p.z + p.nz * d, { s, d, w: p.w }); pr.push([o, k === 15 ? h - 0.3 : h + 0.02 - (1 - n) * 0.5]); } return pr; },
      { step: 2, mask: (s, o) => { const f = smooth(1590, 1700, s); return [0, sandy(s, side), f * 0.35, 0.3 + f * 0.6]; }, name: 'shore' });
    for (let s = 2; s <= LEN - 2; s += 2) { const n = natural(s, side) > 0.001; if (n && a < 0) a = Math.max(2, s - 2); if (!n && a >= 0) { run(a, s); a = -1; } }
    if (a >= 0) run(a, LEN - 2);
  }
  // rail UV: v 0..1
  root.traverse((m) => { if (m.name === 'rail') { const t = m.geometry.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) / 1.9, i % 2); } });
}
