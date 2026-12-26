import * as THREE from 'three';
import { Builder, quadGeo } from '../core/batch.js';
import { C, clamp, fbm2, lerp, mat4, rng, smooth, TAU } from '../core/util.js';
import { std, U } from '../core/shared.js';
import { TEX, canvasTex } from '../core/textures.js';
import { LEN, STREET, at, ground, groundAt } from './river.js';
import { M } from './materials.js';
import { archShape, archWall, boulder, chimneyRock, loft } from './geo.js';
import { sweep } from './terrain.js';
import { frame, lampAt, pier, signPlane, wire } from './city.js';
import { plant, shrub } from './trees.js';

const W = C('#ffffff'), CHR = C('#dfe4e8'), BLK = C('#17191c'), RED = C('#a8231c'), GOLD = C('#e2b04a');
/** Fotoğraf hedefleri: merkez, yarıçap ve en iyi bakış uzaklığı */
export const TARGETS = {};
const target = (id, B, x, y, z, r, far) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(B.f); TARGETS[id] = { p: v, r, far }; };
export const SMOKE = [], FLAGS = [], TORCH = [];

/* ================= 1. Gar, Devrim ve Karakurt ================= */
export function gar(root, batch) {
  const B = new Builder(batch), s = 560; const hw = at(s).w / 2;
  sweep(root, M.paving, 496, 634, -1, [[13.4, STREET + 0.03], [44, STREET + 0.03]], { tile: 3.2, name: 'plaza' });
  // gar binası
  frame(B, s, -(hw + 46), STREET); const wall = C('#efd9a6'), tr = C('#fff6e2');
  const wing = (x, w, h, d) => { B.box(M.stone, C('#d9cdb8'), x, -1, -d / 2, w + 0.4, 1.8, d + 0.4); B.box(M.plaster, wall, x, 0.8, -d / 2, w, h, d); B.box(M.plain, tr, x, h + 0.62, -d / 2, w + 0.7, 0.34, d + 0.7); B.hip(M.roof, W, x, h + 0.98, -d / 2, w + 1.8, d + 1.8, 3.1); const n = Math.round(w / 3.1); for (let i = 0; i < n; i++) { const X = x - w / 2 + (w / n) * (i + 0.5); archWin(B, X, 1.5, 0.02, 1.35, 1.7, tr, false); rectWin(B, X, h - 2.05, 0.02, 1.2, 1.6, tr); } };
  wing(-22, 26, 7.4, 11); wing(22, 26, 7.4, 11); B.push(0, 0, 1.6); wing(0, 18, 10.4, 14); for (const x of [-5.4, 0, 5.4]) { B.geo(M.window, C('#2a3942'), archShape(3.2, 4.6, 0.1, false), x, 0.9, 0.05); B.geo(M.plain, tr, archWall(4.4, 7.6, 1, 3.2, 4.6, 0.4, false), x, 0.9, 0.15); } B.box(M.plaster, tr, 0, 11.6, 0.3, 5, 3.4, 1.2); B.cyl(M.plain, W, 0, 13.2, 0.9, 1.15, 1.15, 0.16, 28, { rx: Math.PI / 2 }); B.cyl(M.dark, BLK, 0, 13.2, 0.86, 1.28, 1.28, 0.12, 28, { rx: Math.PI / 2 }); B.box(M.dark, BLK, 0, 13.2, 1.09, 0.09, 0.85, 0.04, { rz: -0.9 }); B.box(M.dark, BLK, 0, 13.2, 1.09, 0.12, 0.6, 0.04, { rz: 1.9 }); B.pop();
  B.geo(textMat('ESKİŞEHİR', { bg: '#0f2f55', fg: '#ffffff', w: 768, h: 128 }), W, new THREE.PlaneGeometry(9, 1.5), 0, 10.4, 1.95, { uv: 'keep' });
  for (const x of [-30, -15, 15, 30]) { const p = new THREE.Vector3(x, 0, 6).applyMatrix4(B.f); lampAt(p.x, p.z, 14, [1, 0.7, 0.4], 1.0, STREET); }
  // Devrim: cam köşk
  frame(B, 545, -(hw + 19.5), STREET); B.box(M.stone, C('#efe6d6'), 0, 0, 0, 10, 0.5, 8.4); for (const x of [-4.4, 4.4]) for (const z of [-3.6, 3.6]) B.box(M.plain, C('#1f5a5a'), x, 0.5, z, 0.22, 3.4, 0.22); B.gable(M.gloss, C('#1f5a5a'), 0, 3.9, 0, 10.2, 9, 1.5, { ry: Math.PI / 2, sx: 0.9 }); B.box(M.plain, W, 0, 3.75, 3.72, 9, 0.6, 0.12); B.geo(textMat('DEVRİM  1961', { bg: '#fff8ea', fg: '#8e1f1f', w: 768, h: 96 }), W, new THREE.PlaneGeometry(6.4, 0.8), 0, 4.08, 3.86, { uv: 'keep' });
  B.push(0, 0.5, 0, 0); devrim(B); B.pop(); target('devrim', B, 0, 1.6, 0.6, 3.2, 34); { const p = new THREE.Vector3(0, 0, 1.5).applyMatrix4(B.f); lampAt(p.x, p.z, 7, [1, 0.86, 0.66], 2.4, STREET + 0.5); }
  B.geo(M.metal, C('#c9a24b'), new THREE.PlaneGeometry(1, 1), 4.9, 1.2, 4.6, { rx: -0.5, uv: 'keep' });
  // Karakurt: ray üstünde buharlı lokomotif
  frame(B, 588, -(hw + 21), STREET); B.box(M.stone, C('#b9ad9b'), 0, 0, 0, 30, 0.22, 4.4); for (let x = -14; x <= 14; x += 0.75) B.box(M.wood, C('#6a523c'), x, 0.2, 0, 0.26, 0.14, 2.6); for (const z of [-0.72, 0.72]) B.box(M.metal, C('#8a7b70'), 0, 0.34, z, 29.5, 0.14, 0.08); B.push(-1, 0.48, 0); loco(B); B.pop();
  // çınarlar ve banklar
  const R = rng(3); for (const [a, o] of [[508, 24], [520, 34], [604, 36], [622, 22], [626, 40], [530, 18], [566, 36]]) { const p = at(a, -(hw + o)); plant(batch, a % 4 ? 'plane' : 'pine', mat4(p.x, STREET, p.z, R() * 6, 0.9), R); }
}
function archWin(B, x, y, z, w, h, tr, pointed) { B.geo(M.window, C('#26343c'), archShape(w, h, 0.06, pointed), x, y, z); B.geo(M.plain, tr, archWall(w + 0.36, h + w * 0.75 + 0.14, 1, w, h, 0.2, pointed), x, y, z + 0.06); B.box(M.plain, tr, x, y, z + 0.06, 0.06, h + w * 0.45, 0.06); B.box(M.plain, tr, x, y - 0.12, z + 0.1, w + 0.6, 0.12, 0.34); }
function rectWin(B, x, y, z, w, h, tr) { B.box(M.window, C('#26343c'), x, y, z, w, h, 0.05); for (const s of [-1, 1]) B.box(M.plain, tr, x + s * w / 2, y, z + 0.05, 0.12, h, 0.14); B.box(M.plain, tr, x, y + h, z + 0.07, w + 0.34, 0.14, 0.2); B.box(M.plain, tr, x, y - 0.1, z + 0.08, w + 0.34, 0.12, 0.26); B.box(M.plain, tr, x, y, z + 0.04, 0.05, h, 0.06); B.box(M.plain, tr, x, y + h * 0.6, z + 0.04, w, 0.05, 0.06); }

const _tm = new Map();
export function textMat(txt, { bg = null, fg = '#fff', w = 512, h = 128, font = '"Fraunces Variable"', glow = 0.9 } = {}) {
  const k = txt + bg + fg; if (_tm.has(k)) return _tm.get(k);
  const t = canvasTex(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = h * 0.72; do { g.font = `900 ${s}px ${font}, Georgia, serif`; s -= 2; } while (g.measureText(txt).width > w * 0.93); g.fillText(txt, w / 2, h * 0.53); });
  const m = std({ name: 'text', map: t, rough: 0.6, alphaTest: bg ? 0 : 0.4, frag: `totalEmissiveRadiance += diffuseColor.rgb * uNight * ${glow.toFixed(2)};` }); m.userData.cast = false; m.userData.tile = 1; _tm.set(k, m); return m;
}

/** 1961 Devrim: krem gövde, çift yuvarlak far, krom ızgara. Burun +Z'ye bakar. */
export function devrim(B, paint = C('#f1dda6')) {
  B.push(0, 0, 0, -Math.PI / 2); const G = M.gloss, sec = (x, y0, y1, w, p = 4) => ({ x, y0, y1, w, p });
  B.geo(G, paint, loft([sec(-2.28, 0.46, 0.80, 0.74), sec(-2.2, 0.36, 0.95, 0.84), sec(-1.6, 0.32, 1.0, 0.89), sec(-0.8, 0.3, 1.02, 0.91), sec(0.4, 0.3, 1.0, 0.91), sec(0.9, 0.3, 0.98, 0.9), sec(1.7, 0.32, 0.95, 0.89), sec(2.12, 0.36, 0.91, 0.86), sec(2.24, 0.45, 0.84, 0.8)], 28), 0, 0, 0);
  B.geo(M.glass, C('#5f7276'), loft([sec(-1.62, 0.94, 1.0, 0.66), sec(-1.2, 0.95, 1.40, 0.70), sec(-0.7, 0.95, 1.50, 0.72), sec(0.1, 0.95, 1.50, 0.72), sec(0.42, 0.95, 1.38, 0.70), sec(0.92, 0.94, 0.99, 0.68)], 24), 0, 0, 0);
  B.geo(G, paint, loft([sec(-1.28, 1.40, 1.46, 0.66), sec(-0.95, 1.44, 1.545, 0.72), sec(-0.3, 1.46, 1.57, 0.74), sec(0.16, 1.44, 1.54, 0.72), sec(0.36, 1.39, 1.45, 0.66)], 20), 0, 0, 0);
  for (const s of [-1, 1]) {
    for (const [x0, y0, x1, y1] of [[0.36, 1.43, 0.84, 1.0], [-1.28, 1.42, -1.55, 1.0], [-0.42, 1.5, -0.42, 1.0]]) { const l = Math.hypot(x1 - x0, y1 - y0); B.box(G, paint, (x0 + x1) / 2, (y0 + y1) / 2 - l / 2, s * 0.705, 0.07, l, 0.06, { rz: 0 }); }
    B.box(M.metal, CHR, 0, 0.74, s * 0.905, 4.1, 0.035, 0.03); B.box(M.metal, CHR, -0.1, 1.0, s * 0.80, 2.4, 0.03, 0.03); B.box(M.metal, CHR, -0.62, 0.84, s * 0.905, 0.16, 0.03, 0.05); B.box(M.metal, CHR, 0.28, 0.84, s * 0.905, 0.16, 0.03, 0.05);
    for (const x of [-1.42, 1.42]) { B.cyl(M.dark, C('#0f1011'), x, 0.33, s * 0.72 - 0.1, 0.33, 0.33, 0.2, 20, { rx: Math.PI / 2 }); B.cyl(M.plain, C('#ece6d6'), x, 0.33, s * 0.72 + (s > 0 ? 0.1 : -0.115), 0.24, 0.24, 0.015, 20, { rx: Math.PI / 2 }); B.cyl(M.metal, CHR, x, 0.33, s * 0.72 + (s > 0 ? 0.105 : -0.145), 0.16, 0.18, 0.04, 16, { rx: Math.PI / 2 }); }
    for (const z of [0.52, 0.76]) { B.cyl(M.metal, CHR, 2.17, 0.74, s * z, 0.128, 0.128, 0.12, 18, { rz: -Math.PI / 2 }); B.cyl(M.glowDay, new THREE.Color(0.95, 0.9, 0.75), 2.28, 0.74, s * z, 0.098, 0.105, 0.03, 18, { rz: -Math.PI / 2 }); }
    B.cyl(M.gloss, C('#b01818'), -2.32, 0.72, s * 0.62, 0.09, 0.09, 0.06, 12, { rz: -Math.PI / 2 });
  }
  B.box(M.dark, C('#26292c'), 2.235, 0.55, 0, 0.05, 0.27, 0.86); for (let i = 0; i < 9; i++) B.box(M.metal, CHR, 2.265, 0.56, -0.4 + i * 0.1, 0.02, 0.25, 0.014); for (let i = 0; i < 4; i++) B.box(M.metal, CHR, 2.265, 0.58 + i * 0.065, 0, 0.02, 0.012, 0.86); B.box(M.metal, CHR, 2.25, 0.82, 0, 0.05, 0.035, 0.95); B.box(M.metal, CHR, 2.25, 0.52, 0, 0.05, 0.035, 0.95);
  for (const x of [2.36, -2.36]) B.geo(M.metal, CHR, loft([{ x: -0.9, y0: 0.34, y1: 0.5, w: 0.05, p: 3 }, { x: -0.6, y0: 0.33, y1: 0.51, w: 0.07, p: 3 }, { x: 0.6, y0: 0.33, y1: 0.51, w: 0.07, p: 3 }, { x: 0.9, y0: 0.34, y1: 0.5, w: 0.05, p: 3 }], 10), x, 0, 0, { ry: Math.PI / 2 });
  B.geo(textMat('DEVRİM', { bg: '#f7f7f2', fg: '#101010', w: 384, h: 96, glow: 0.2 }), W, new THREE.PlaneGeometry(0.56, 0.15), 2.45, 0.43, 0, { ry: Math.PI / 2, uv: 'keep' }); B.box(M.metal, CHR, 1.95, 0.93, 0, 0.03, 0.03, 0.8); B.pop();
}
function loco(B) { // burun +X
  const k = C('#1a1c1f'), rd = C('#a3201c'); B.cyl(M.gloss, k, -4.4, 2.45, 0, 0.93, 0.93, 10.2, 28, { rz: -Math.PI / 2 }); B.cyl(M.gloss, C('#24272b'), 5.8, 2.45, 0, 0.8, 0.95, 0.35, 28, { rz: -Math.PI / 2 }); B.cyl(M.metal, C('#b9bcc0'), 6.15, 2.45, 0, 0.28, 0.34, 0.1, 16, { rz: -Math.PI / 2 });
  for (const x of [-2.8, -0.2, 2.4]) B.cyl(M.metal, C('#c2a65b'), x, 2.45, 0, 0.955, 0.955, 0.1, 28, { rz: -Math.PI / 2 }); B.cyl(M.gloss, k, 4.9, 3.25, 0, 0.36, 0.3, 0.75, 16); B.sph(M.gloss, k, 2.3, 3.4, 0, 0.42); B.sph(M.gloss, k, -0.6, 3.4, 0, 0.42); B.cyl(M.metal, C('#c2a65b'), 1.0, 3.35, 0, 0.07, 0.1, 0.4, 8);
  B.box(M.gloss, k, 0.4, 1.36, 0, 11.6, 0.2, 2.5); B.box(M.gloss, rd, 6.4, 0.75, 0, 0.18, 0.55, 2.5); for (const z of [-0.8, 0.8]) B.cyl(M.metal, C('#777'), 6.45, 1.0, z, 0.2, 0.2, 0.32, 12, { rz: -Math.PI / 2 }); B.cyl(M.glowDay, new THREE.Color(1, 0.85, 0.55), 6.2, 3.55, 0, 0.17, 0.17, 0.1, 14, { rz: -Math.PI / 2 }); B.cyl(M.gloss, k, 5.95, 3.55, 0, 0.21, 0.21, 0.3, 14, { rz: -Math.PI / 2 });
  B.box(M.gloss, k, -5.6, 1.4, 0, 2.6, 2.5, 2.7); B.box(M.gloss, k, -5.7, 3.9, 0, 3.2, 0.14, 3.0); for (const z of [-1.36, 1.36]) { B.box(M.window, C('#26343c'), -5.5, 2.75, z, 1.2, 0.75, 0.04); B.box(M.metal, C('#c2a65b'), -5.5, 1.9, z * 1.005, 0.9, 0.24, 0.03); }
  B.box(M.gloss, k, -10, 1.1, 0, 5.4, 2.1, 2.6); B.box(M.dark, C('#0b0b0c'), -10, 3.1, 0, 4.8, 0.35, 2.1);
  for (const z of [-0.95, 0.95]) { for (let i = 0; i < 4; i++) wheel(B, 3.0 - i * 1.65, 0.78, z, 0.74, rd); wheel(B, 4.7, 0.46, z, 0.42, rd); for (const x of [-8.3, -9.6, -10.6, -11.9]) wheel(B, x, 0.46, z, 0.42, rd); B.box(M.metal, C('#c9ced2'), 0.6, 0.62, z * 1.22, 5.2, 0.14, 0.07); B.box(M.gloss, k, 4.4, 0.9, z * 1.18, 1.3, 0.62, 0.55); }
  B.geo(textMat('KARAKURT', { bg: '#8e1f1f', fg: '#ffe9b8', w: 384, h: 96 }), W, new THREE.PlaneGeometry(1.8, 0.42), -10, 2.1, 1.32, { uv: 'keep' }); const p = new THREE.Vector3(4.9, 4.1, 0).applyMatrix4(B.f); SMOKE.push({ x: p.x, y: p.y, z: p.z, r: 0.5, c: 0.85, k: 0.5 });
}
function wheel(B, x, y, z, r, col) { B.geo(M.gloss, col, new THREE.TorusGeometry(r * 0.88, r * 0.12, 6, 20), x, y, z); B.cyl(M.gloss, col, x, y, z - 0.05, r * 0.24, r * 0.24, 0.1, 10, { rx: Math.PI / 2 }); for (let i = 0; i < 5; i++) B.box(M.gloss, col, x, y, z, r * 0.12, r * 1.72, 0.05, { rz: (i / 5) * Math.PI, local: [0, 0, 0] , ...{} }); }

/* ================= 2. Odunpazarı ================= */
const OD = [ // duvar, doğrama
  ['#79bfae', '#3a2417'], ['#f2efe6', '#2d5fa3'], ['#d9a636', '#3b2416'], ['#6fb3da', '#5e2a18'], ['#ece4cd', '#43291a'], ['#a8453a', '#efe3cf'], ['#8f9fc4', '#33241c'], ['#e4b58e', '#4b2a1a'], ['#b8cf9c', '#4a3020'], ['#f0dfa8', '#7a2f1e'], ['#c98a9b', '#3b2320'], ['#ddd2ba', '#2f5a4a'],
];
export function ottomanHouse(B, R, w = 9, dep = 8, i = 0, big = false) {
  const [wc, tc] = OD[i % OD.length].map(C), h1 = 2.9, h2 = 2.95, over = 0.75; const P = M.plaster, T = M.plain, x0 = w / 2;
  B.box(M.stone, C('#d5c8b2'), 0, -4, -dep / 2, w + 0.12, 4.65, dep + 0.12); B.box(P, wc, 0, 0.6, -dep / 2, w, h1 - 0.4, dep); B.box(P, wc, 0, h1 + 0.1, -dep / 2 + over / 2, w + 0.1, h2, dep + over);
  B.box(T, tc, 0, h1 - 0.06, -dep / 2 + over / 2, w + 0.24, 0.24, dep + over + 0.16); const yb = h1 + 0.1, f = over; // cumba
  const cw = Math.min(3.4, w * 0.42), cx = R.pick([-1, 0, 1]) * (w / 2 - cw / 2) * 0.62; B.box(P, wc, cx, yb, f + 0.28, cw, h2, 0.7); B.box(T, tc, cx, yb - 0.16, f + 0.28, cw + 0.14, 0.22, 0.84);
  for (const s of [-1, 1]) { B.box(T, tc, cx + s * (cw / 2 - 0.05), yb, f + 0.62, 0.16, h2, 0.08); for (const z of [0.02]) B.box(T, tc, s * (x0 + 0.02), yb, f + z, 0.17, h2, 0.17); B.box(T, tc, s * (x0 - 0.02), 0.6, 0.02, 0.17, h1 - 0.5, 0.1); B.box(T, tc, s * x0 * 0.92, h1 - 0.95, 0.36, 0.13, 1.1, 0.13, { rx: 0.78 }); B.box(T, tc, cx + s * cw * 0.42, h1 - 0.9, 0.62, 0.13, 1.25, 0.13, { rx: 0.72 }); }
  const win = (x, y, z, ww = 0.82, hh = 1.45, sh = false, ry = 0) => { B.push(x, y, z, ry); B.box(M.window, C('#25323a'), 0, 0, 0, ww, hh, 0.05); for (const s of [-1, 1]) B.box(T, tc, s * (ww / 2 + 0.03), -0.04, 0.03, 0.11, hh + 0.1, 0.12); B.box(T, tc, 0, hh, 0.04, ww + 0.3, 0.12, 0.17); B.box(T, tc, 0, -0.12, 0.05, ww + 0.34, 0.1, 0.22); B.box(T, tc, 0, hh * 0.55, 0.03, ww, 0.05, 0.05); B.box(T, tc, 0, 0, 0.03, 0.045, hh, 0.05); if (sh) for (const s of [-1, 1]) { B.box(T, tc, s * (ww / 2 + 0.3), 0, 0.05, 0.4, hh, 0.05); } B.pop(); };
  const n = Math.max(3, Math.round(w / 1.75)); for (let k = 0; k < n; k++) { const x = -w / 2 + (w / n) * (k + 0.5); if (Math.abs(x - cx) > cw / 2 + 0.25) win(x, yb + 0.72, f + 0.03, 0.82, 1.45, false); }
  for (const s of [-0.5, 0.5]) win(cx + s * cw * 0.46, yb + 0.72, f + 0.64); const dx = R.pick([-1, 1]) * w * 0.12; for (let k = 0; k < n; k++) { const x = -w / 2 + (w / n) * (k + 0.5); if (Math.abs(x - dx) > 1.15) win(x, 1.15, 0.03, 0.76, 1.15, i % 3 === 0); }
  const nd = Math.max(2, Math.round(dep / 2.4)); for (const s of [-1, 1]) for (let k = 0; k < nd; k++) win(s * (w / 2 + 0.06), yb + 0.72, f - (dep + f) * ((k + 0.5) / nd), 0.8, 1.4, false, s * Math.PI / 2);
  // kapı
  B.box(T, tc, dx, 0.35, 0.05, 1.7, 2.3, 0.14); B.box(M.wood, tc.clone().lerp(C('#a87445'), 0.5), dx, 0.35, 0.1, 1.36, 2.05, 0.1); B.box(T, tc, dx, 0.35, 0.17, 0.05, 2.05, 0.04); for (const s of [-1, 1]) B.sph(M.gold, GOLD, dx + s * 0.13, 1.35, 0.2, 0.045, { seg: 6 }); B.box(M.stone, C('#e6dac4'), dx, -0.2, 0.55, 2.0, 0.42, 0.95); B.box(M.stone, C('#e6dac4'), dx, -0.6, 1.1, 2.4, 0.5, 0.9);
  const rh = Math.min(w, dep) * 0.24; B.hip(M.roof, W, 0, h1 + h2 + 0.16, -dep / 2 + f / 2 + 0.12, w + 1.9, dep + f + 2.0, rh, { t: 0.14 }); if (cw < w * 0.6 && R.chance(0.6)) B.gable(M.roof, W, cx, h1 + h2 + 0.18, f - 0.6, 3.4, cw + 1.0, 1.0, { ry: Math.PI / 2 });
  B.box(M.brick, C('#e9d9c6'), w * 0.28, h1 + h2 + rh * 0.3, -dep * 0.6, 0.62, rh + 0.7, 0.62); B.gable(M.roof, W, w * 0.28, h1 + h2 + rh * 1.3 + 0.7, -dep * 0.6, 0.9, 0.9, 0.35);
}
export function odunpazari(root, batch) {
  const B = new Builder(batch), R = rng(1525); let k = 0; const lampAlong = [];
  for (const [o, a, b] of [[15.5, 676, 866], [37, 690, 868], [58, 690, 866], [80, 700, 862], [103, 700, 858], [127, 708, 850], [152, 716, 842]]) {
    let s = a; while (s < b) { const w = R.range(8, 12.5), hw = at(s + w / 2).w / 2, d = -(hw + o + 5), gy = groundAt(s + w / 2, d); frame(B, s + w / 2, d, gy + 0.1); ottomanHouse(B, R, w, R.range(7.5, 9.5), k); k = (k * 5 + 3 + Math.floor(R() * 3)) % 12; s += w * 1.02 + (R.chance(0.6) ? 0.35 : R.range(1.5, 3.6)); }
    for (let q = a; q < b; q += 16) { const p = at(q, -(at(q).w / 2 + o + 1.5)); lampAt(p.x, p.z, 10, [1, 0.62, 0.28], 1.1); lampAlong.push([q, o + 1.5]); }
  }
  for (const o of [14, 34.5, 55.5, 77.5, 100.5, 124.5, 149.5]) sweep(root, M.cobble, 668, 880, -1, (s) => { const r = []; for (let i = 0; i <= 3; i++) { const oo = o + i * 1.85; r.push([oo, groundAt(s, -(at(s).w / 2 + oo)) + 0.12]); } return r; }, { tile: 3, step: 4, name: 'cobble' });
  for (let i = 0; i < 26; i++) { const s = R.range(690, 860), o = R.pick([33, 54, 76, 99, 122]) + R.range(0, 1.5), p = at(s, -(at(s).w / 2 + o)); plant(batch, R.pick(['plane', 'autumn', 'poplar']), mat4(p.x, ground(p.x, p.z), p.z, R() * 6, R.range(0.55, 0.75)), R); }
  frame(B, 772, -(at(772).w / 2 + 19), STREET + 4); target('odunpazari', B, 0, 3.5, -8, 15, 95); pier(B, 772, -1);
  for (let i = 0; i < 6; i++) { const s = 700 + i * 28, a = at(s, -(at(s).w / 2 + 14)), b = at(s + 20, -(at(s + 20).w / 2 + 21)); wire(B, [a.x, STREET + 5, a.z], [b.x, STREET + 6.4, b.z], 0.9, 0.8); }
  // tepedeki bayraklı seyir noktası
  frame(B, 780, -(at(780).w / 2 + 186)); B.cyl(M.metal, C('#dfe3e6'), 0, 0, 0, 0.12, 0.2, 22, 10); FLAGS.push({ m: B.f.clone(), y: 20.4, w: 7.5, h: 5 });
}

/* ================= 3. OMM ================= */
export function omm(root, batch) {
  const B = new Builder(batch), s = 800, hw = at(s).w / 2; sweep(root, M.paving, 744, 856, 1, [[13.4, STREET + 0.03], [30, STREET + 0.03]], { tile: 3.2, name: 'plaza' });
  M.slat = std({ name: 'slat', rough: 0.9, frag: 'totalEmissiveRadiance += vec3(1., .60, .26) * uNight * .85;' }); M.slat.userData.tile = 1;
  frame(B, s, hw + 34, STREET); for (let i = 0; i < 7; i++) B.box(M.stone, C('#ece5d8'), 0, 0, 11.4 - i * 0.55 - 3, 46 - i * 0.2, 0.18 * (i + 1), 0.6 + 3); B.box(M.stone, C('#ece5d8'), 0, 0, -13, 60, 1.27, 42);
  const y0 = 1.27, wood = C('#ffd9a6');
  const stack = (x, z, w, d, h, ry, base, lift = 0) => { B.push(x, y0 + lift, z, ry); if (base) { B.box(M.glass, C('#3f474a'), 0, 0, 0, w - 1.2, base, d - 1.2); for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(M.dark, BLK, px * (w / 2 - 0.7), 0, pz * (d / 2 - 0.7), 0.16, base, 0.16); } B.box(M.slat, C('#4a3826'), 0, base, 0, w - 0.5, h - base, d - 0.5); const lv = 0.62, n = Math.floor((h - base) / lv); for (let i = 0; i < n; i++) { const y = base + i * lv, e = i % 2, c = wood.clone().multiplyScalar(0.80 + 0.2 * ((i * 7 + Math.abs(x | 0)) % 5) / 4); for (const q of [-1, 1]) { B.box(M.wood, c, 0, y + (e ? 0 : 0.0), q * (d / 2), w + (e ? 1.0 : 0.0), 0.36, 0.3); B.box(M.wood, c, q * (w / 2), y + 0.31, 0, 0.3, 0.36, d + (e ? 0.0 : 1.0)); } } B.box(M.wood, wood, 0, h, 0, w + 0.3, 0.12, d + 0.3); B.pop(); };
  stack(-15, -6, 13, 13, 7.4, 0.12, 0); stack(-4, -9, 12, 12, 11.2, -0.1, 3.4); stack(9, -7, 14, 13, 8.4, 0.16, 3.4); stack(20, -12, 11, 14, 11.8, -0.14, 0); stack(3, -19, 15, 13, 15.8, 0.2, 0); stack(-11, -20, 13, 14, 13.4, -0.16, 0); stack(14, -25, 14, 14, 13.6, 0.1, 0); stack(-1, 0.5, 6, 6, 4.8, 0.3, 0, 3.6);
  // "OMM" harfleri
  B.push(-3.5, 1.27, 5.2); const L = M.dark; B.geo(L, BLK, new THREE.TorusGeometry(0.95, 0.33, 10, 32), -3.2, 1.28, 0, { sz: 0.9 }); for (const x0 of [-1.3, 1.5]) for (let i = 0; i < 3; i++) B.box(L, BLK, x0 + i * 0.85, 0, 0, 0.5, 2.55, 0.5); B.pop();
  target('omm', B, 0, 7, -5, 15, 80); for (const x of [-16, -6, 6, 17]) { const p = new THREE.Vector3(x, 0, 6).applyMatrix4(B.f); lampAt(p.x, p.z, 11, [1, 0.72, 0.42], 1.5, STREET + 1); }
  const R = rng(8); for (const [x, z] of [[-27, 6], [27, 7], [-30, -8], [31, -6], [-24, 14], [25, 15]]) { const p = new THREE.Vector3(x, 0, z).applyMatrix4(B.f); plant(batch, 'plane', mat4(p.x, STREET, p.z, R() * 6, 0.72), R); }
}

/* ================= 4. Kurşunlu Camii ve Külliyesi ================= */
export function kursunlu(root, batch) {
  const B = new Builder(batch), s = 912, hw = at(s).w / 2, FL = [1.0, 0.66, 0.34]; frame(B, s, -(hw + 34), STREET); const Y = 3.4; const ax = (y = Y + STREET) => ({ aux: [...FL, y] }), S = M.floodStone, st = C('#f3e7d0'), ld = W;
  B.box(M.stone, C('#e2d5bd'), 0, -1, -26, 78, Y + 1, 56); for (let i = 0; i < 12; i++) B.box(M.stone, C('#efe4cf'), 0, 0, 2 + 0.5 + (11 - i) * 0.42, 9, (Y / 12) * (i + 1), 0.44 + i * 0.0 + 1); B.box(M.stone, W, 0, Y, 1.7, 78, 0.9, 0.5, {}); B.box(M.paving, W, 0, Y - 0.02, -26, 77, 0.06, 55); B.box(M.stone, C('#e2d5bd'), 0, Y, 1.75, 9.2, 0.92, 0.7);
  B.push(0, Y, -22); // ana kütle
  B.box(S, st, 0, 0, 0, 15, 10.4, 15, ax()); B.box(M.stone, W, 0, 10.4, 0, 15.7, 0.4, 15.7); B.cyl(S, st, 0, 10.8, 0, 7.35, 7.5, 1.9, 16, { ry: Math.PI / 16, ...ax(Y + STREET + 6) }); B.cyl(M.lead, ld, 0, 12.7, 0, 7.6, 7.6, 0.25, 32); B.dome(M.lead, ld, 0, 12.9, 0, 7.2, 0.82, 40); finial(B, 0, 18.6, 0, 1.4); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { B.cone(M.lead, ld, x * 6.7, 10.8, z * 6.7, 1.1, 1.7, 8); }
  for (const sx of [-1, 1]) for (const z of [-4, 0, 4]) { for (const [y, h] of [[1.2, 2.2], [5.6, 1.9]]) { B.push(sx * 7.52, y, z, sx * Math.PI / 2); B.geo(M.window, C('#2a3942'), archShape(1.15, h, 0.05), 0, 0, 0); B.geo(M.stone, W, archWall(1.8, h + 1.2, 1, 1.15, h, 0.22), 0, 0, 0.06); B.pop(); } } for (const x of [-4.6, 4.6]) { B.push(x, 6.4, 7.52); B.geo(M.window, C('#2a3942'), archShape(1.1, 1.8, 0.05), 0, 0, 0); B.geo(M.stone, W, archWall(1.7, 3, 1, 1.1, 1.8, 0.2), 0, 0, 0.05); B.pop(); }
  // son cemaat yeri: beş kubbeli revak
  B.geo(S, st, archWall(18.5, 6.2, 5, 2.9, 3.0, 0.7), 0, 0, 12.0, ax()); B.box(M.stone, W, 0, 6.2, 9.7, 19, 0.3, 5.4); for (const x of [-9.2, 9.2]) B.geo(S, st, archWall(4.6, 6.2, 1, 3, 3.0, 0.6), x, 0, 9.7, { ry: Math.PI / 2, ...ax() }); for (let i = 0; i < 5; i++) { const x = -7.4 + i * 3.7; B.cyl(M.lead, ld, x, 6.5, 9.7, 1.75, 1.8, 0.35, 20); B.dome(M.lead, ld, x, 6.85, 9.7, 1.68, 0.8, 22); finial(B, x, 8.15, 9.7, 0.45); } for (let i = 0; i <= 5; i++) B.cyl(M.gloss, C('#cfc6b6'), -9.25 + i * 3.7, 0, 12.0, 0.27, 0.32, 3.0, 12); B.box(M.wood, C('#6b3a22'), 0, 0, 7.56, 2.1, 3.4, 0.12); B.geo(M.stone, W, archWall(3.6, 5.2, 1, 2.1, 3.0, 0.3), 0, 0, 7.6); { const p = new THREE.Vector3(0, 0, 9.7).applyMatrix4(B.f); lampAt(p.x, p.z, 11, [1, 0.72, 0.4], 1.8, Y + STREET); }
  // minare
  B.push(9.6, 0, 5.4); B.box(S, st, 0, 0, 0, 3.0, 8.4, 3.0, ax()); B.cyl(S, st, 0, 8.4, 0, 1.12, 1.6, 1.8, 14, ax()); B.cyl(S, st, 0, 10.2, 0, 1.0, 1.1, 14.2, 14, ax(Y + STREET + 9)); for (let i = 0; i < 4; i++) B.cyl(M.stone, W, 0, 23.6 + i * 0.3, 0, 1.2 + i * 0.22, 1.1 + i * 0.22, 0.3, 16); B.cyl(M.stone, W, 0, 24.8, 0, 1.9, 1.9, 0.14, 18); for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU; B.box(M.stone, W, Math.cos(t) * 1.8, 24.9, Math.sin(t) * 1.8, 0.1, 0.95, 0.1); } B.cyl(M.stone, W, 0, 25.8, 0, 1.88, 1.88, 0.1, 18, { open: true }); B.cyl(S, st, 0, 24.9, 0, 0.82, 0.86, 4.2, 14, ax(Y + STREET + 21)); B.cone(M.lead, ld, 0, 29.1, 0, 1.08, 5.2, 14); finial(B, 0, 34.2, 0, 0.9); B.geo(M.glowDay, new THREE.Color(1, 0.7, 0.36), new THREE.TorusGeometry(1.95, 0.05, 5, 26), 0, 24.95, 0, { rx: Math.PI / 2 }); B.pop();
  B.pop(); target('kursunlu', B, 0, Y + 11, -18, 16, 95);
  // medrese revakları
  for (const sx of [-1, 1]) { B.push(sx * 27, Y, -22, 0); B.geo(S, st, archWall(32, 4.6, 8, 2.8, 2.2, 0.6), -sx * 3.2, 0, 0, { ry: Math.PI / 2, ...ax() }); B.box(S, st, sx * 2.6, 0, 0, 7, 4.6, 32, ax()); B.box(M.stone, W, sx * 0.6, 4.6, 0, 8.6, 0.24, 32.6); for (let i = 0; i < 8; i++) { const z = -14 + i * 4; B.dome(M.lead, ld, -sx * 1.4, 4.84, z, 1.6, 0.75, 18); B.dome(M.lead, ld, sx * 2.6, 4.84, z, 1.75, 0.8, 18); B.box(M.brick, C('#e8dcc8'), sx * 5.2, 4.8, z + 1.6, 0.6, 2.4, 0.6); B.cone(M.lead, ld, sx * 5.2, 7.2, z + 1.6, 0.5, 0.7, 8); } B.pop(); { const p = new THREE.Vector3(sx * 21, 0, -22).applyMatrix4(B.f); for (const z of [-10, 0, 10]) lampAt(p.x, p.z + z, 9, [1, 0.62, 0.3], 1.2, Y + STREET); } }
  // şadırvan
  B.push(-12, Y, -5); B.cyl(M.gloss, C('#e9e2d4'), 0, 0, 0, 1.6, 1.7, 0.9, 12); for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU; B.cyl(M.stone, W, Math.cos(t) * 2.4, 0, Math.sin(t) * 2.4, 0.13, 0.16, 2.8, 8); } B.cyl(M.wood, C('#c98f5c'), 0, 2.8, 0, 3.4, 3.4, 0.2, 8); B.cone(M.lead, ld, 0, 3.0, 0, 3.5, 1.7, 8); finial(B, 0, 4.6, 0, 0.4); B.pop();
  const R = rng(4); for (const [x, z] of [[-34, 0], [-20, -2], [17, -4], [34, -1], [12, -46], [-14, -46], [28, -44]]) { const p = new THREE.Vector3(x, 0, z).applyMatrix4(B.f); plant(batch, z < -20 ? 'poplar' : 'plane', mat4(p.x, STREET + Y - 0.1, p.z, R() * 6, 0.8), R); }
}
function finial(B, x, y, z, s) { B.sph(M.gold, GOLD, x, y + 0.2 * s, z, 0.26 * s, { seg: 10 }); B.sph(M.gold, GOLD, x, y + 0.62 * s, z, 0.18 * s, { seg: 10 }); B.cyl(M.gold, GOLD, x, y, z, 0.05 * s, 0.09 * s, 1.1 * s, 8); B.geo(M.gold, GOLD, new THREE.TorusGeometry(0.22, 0.05, 6, 18, 4.6), x, y + 1.3 * s, z, { sx: s, rz: 2.45 }); }

/* ================= 5. Kentpark plajı ================= */
export const BEACH = { s: 1091 };
export function kentpark(root, batch) {
  const B = new Builder(batch), R = rng(26), s0 = 1091; const cols = ['#e4572e', '#f3b61f', '#2e86ab', '#fbf5e6', '#4ea699', '#d64570'].map(C);
  const um = (B2) => 0; for (let i = 0; i < 44; i++) { const s = R.range(1050, 1134), o = R.pick([5, 8.3, 11.5]) + R.range(-0.5, 0.5), d = at(s).w / 2 + o, y = groundAt(s, d); if (Math.abs(s - s0) < 4) continue; frame(B, s, d, y); const c = cols[i % 6]; B.cyl(M.wood, W, 0, -0.3, 0, 0.04, 0.05, 2.7, 6); B.cyl(i % 3 ? M.stripe : M.fabric, c, 0, 2.05, 0, 0.05, 1.6, 0.5, 10, { open: true }); for (const x of [-0.95, 0.95]) { B.box(M.plain, W, x, 0.24, 0.3, 0.62, 0.08, 1.3); B.box(M.plain, W, x, 0.26, -0.55, 0.62, 0.08, 0.72, { rx: 0.7 }); B.box(M.fabric, c, x, 0.33, 0.25, 0.52, 0.03, 1.2); for (const z of [-0.4, 0.8]) B.box(M.plain, W, x, 0, z, 0.5, 0.26, 0.05); } }
  const hw = at(s0).w / 2; frame(B, s0 + 12, hw + 3, groundAt(s0 + 12, hw + 3)); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) B.box(M.wood, W, x, 0, z, 0.12, 2.6, 0.12, { rz: 0 }); B.box(M.wood, C('#e4572e'), 0, 2.5, 0, 2.1, 0.12, 2.1); B.box(M.wood, C('#e4572e'), 0, 3.0, -0.95, 2.1, 0.5, 0.08); B.hip(M.fabric, C('#fbf5e6'), 0, 4.6, 0, 2.6, 2.6, 0.7); for (const x of [-0.95, 0.95]) B.box(M.wood, W, x, 2.6, 0, 0.08, 2, 0.08);
  // plaj evi ve kemerli giriş
  frame(B, s0, hw + 26, STREET); B.box(M.plaster, C('#fbf6ea'), 0, 0, -4, 22, 4.2, 7); B.box(M.glass, C('#4a5a5f'), 0, 0.5, -0.42, 20, 2.6, 0.1); B.box(M.wood, W, 0, 4.2, -3, 25, 0.24, 11); for (let i = 0; i < 6; i++) B.cyl(M.plaster, W, -11 + i * 4.4, 0, 2, 0.16, 0.18, 4.2, 10); B.geo(textMat('KENTPARK', { bg: '#1d6f8a', fg: '#fff6de', w: 640, h: 128 }), W, new THREE.PlaneGeometry(9, 1.7), 0, 5.35, 2.55, { uv: 'keep' }); for (const x of [-8, 0, 8]) { const p = new THREE.Vector3(x, 0, 2).applyMatrix4(B.f); lampAt(p.x, p.z, 10, [1, 0.72, 0.42], 1.4, STREET); }
  { const a = at(1052, at(1052).w / 2 + 1), b = at(1132, at(1132).w / 2 + 1); for (const [x, c] of [[1044, 1], [1138, 1]]) { const p = at(x, at(x).w / 2 + 8); plant(batch, 'willow', mat4(p.x, 1, p.z, 1, 0.9), R); } }
  pier(B, 1024, 1); frame(B, s0, hw - 4, 0); target('kentpark', B, 0, 2, -12, 15, 85);
  // şamandıra hattı
  for (let s = 1052; s <= 1130; s += 2.6) { const p = at(s, at(s).w / 2 - 10 - 2 * Math.sin((s - 1052) / 78 * Math.PI)); BUOYS.push([p.x, p.z]); batch.addInst('buoy', buoyGeo(), M.gloss, mat4(p.x, 0.02, p.z, 0, 0.17), (s | 0) % 2 ? cols[0] : W, { near: 300, cast: false }); }
  // parklar: iki yakada serbest ağaçlar
  for (let i = 0; i < 330; i++) { const side = R.chance(0.5) ? 1 : -1, s = R.range(1000, 1640), o = R.range(17, 130), d = side * (at(s).w / 2 + o); if (side > 0 && s > 1040 && s < 1142 && o < 48) continue; if (side < 0 && s > 1244 && s < 1382 && o < 96) continue; if (side > 0 && s > 1522 && s < 1562) continue; if (side > 0 && Math.abs(s - 1500) < 16 && o > 70) continue; if (side < 0 && s < 1010) continue; if (Math.abs(s - 1205) < 8 || Math.abs(s - 1432) < 8) continue; const p = at(s, d); plant(batch, s > 1440 ? R.pick(['pine', 'pine', 'poplar', 'plane']) : R.pick(['plane', 'autumn', 'poplar', 'pine', 'plane', 'willow']), mat4(p.x, ground(p.x, p.z) - 0.05, p.z, R() * 6, R.range(0.75, 1.15)), R); }
  for (const sd of [-1, 1]) sweep(root, M.paving, 1010, 1640, sd, (s) => { const r = []; for (let i = 0; i <= 2; i++) { const o = 20 + 5 * Math.sin(s * 0.03) + i * 1.6; r.push([o, groundAt(s, sd * (at(s).w / 2 + o)) + 0.1]); } return r; }, { tile: 3.2, step: 4, name: 'path' });
}
export const BUOYS = []; let _bu; const buoyGeo = () => _bu || (_bu = (() => { const g = new THREE.SphereGeometry(1, 8, 6); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; })());

/* ================= 6. Masal Şatosu ve korsan gemisi ================= */
export const CASTLE = { p: new THREE.Vector3() };
export function castle(root, batch) {
  const B = new Builder(batch), s = 1312, hw = at(s).w / 2, F = M.flood; const o = 62; frame(B, s, -(hw + o), STREET); const Y = 2.4; CASTLE.p.setFromMatrixPosition(B.f); const wl = C('#f6ecda'), pk = C('#f3d9cf'), bl = C('#dfe8ee');
  const blue = C('#2f5f9e'), teal = C('#2c8a8a'), plum = C('#7c3f73'), brick = C('#b4472f'), slate = C('#44546b');
  const ax = (c) => ({ aux: [...c, STREET + Y] }), V = [0.95, 0.45, 1.25], PB = [0.35, 0.65, 1.5], AM = [1.35, 0.75, 0.3], RO = [1.3, 0.45, 0.65], TQ = [0.3, 1.05, 1.05];
  B.box(M.stone, C('#dccfb8'), 0, -1, -14, 74, Y + 1, 58); const win = (x, y, z, ry, w = 0.8, h = 1.4) => { B.push(x, y, z, ry); B.geo(M.window, C('#26343c'), archShape(w, h, 0.08), 0, 0, 0); B.geo(M.plaster, W, archWall(w + 0.4, h + w, 1, w, h, 0.22), 0, 0, 0.04); B.pop(); };
  const cren = (x, z, r, y, n, c, light) => { for (let i = 0; i < n; i++) { const t = (i / n) * TAU; B.box(F, c, x + Math.cos(t) * r, y, z + Math.sin(t) * r, 0.62, 0.85, 0.5, { ry: -t + Math.PI / 2, ...ax(light) }); } };
  const tower = (x, z, r, h, c, roof, light, { cap = 1.9, belt = true, n = 20, sq = false, flag = true } = {}) => {
    const g = sq ? 4 : n, a = { ry: sq ? Math.PI / 4 : 0, ...ax(light) }, k = sq ? 1.3 : 1; B.cyl(F, c, x, Y, z, r * k, r * k * 1.07, h, g, a); if (belt) { B.cyl(F, W, x, Y + h - 0.1, z, r * k * 1.24, r * k * 1.02, 0.9, g, a); B.cyl(F, c, x, Y + h + 0.8, z, r * k * 1.22, r * k * 1.24, 1.7, g, a); if (!sq) for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU + 0.2; win(x + Math.cos(t) * r * 1.22, Y + h + 1.05, z + Math.sin(t) * r * 1.22, Math.PI / 2 - t, 0.5, 0.7); } }
    const ty = Y + h + (belt ? 2.5 : 0); B.cyl(M.plain, roof.clone().multiplyScalar(0.7), x, ty - 0.02, z, r * k * 1.42, r * k * 1.42, 0.16, g, { ry: a.ry }); const H = r * cap * 1.9; B.lathe(M.gloss, roof, x, ty + 0.12, z, [[r * k * 1.4, 0], [r * k * 1.06, H * 0.2], [r * k * 0.66, H * 0.5], [r * k * 0.28, H * 0.82], [0.02, H]], g, { ry: a.ry }); finial(B, x, ty + H, z, 0.9); if (flag && r > 1.7) FLAGS.push({ m: B.f.clone().multiply(mat4(x, 0, z)), y: ty + H + 2.0, w: 1.9, h: 0.85, pen: roof });
    for (let y = 3; y < h - 2; y += 4.2) for (const t of [Math.PI / 2 - 0.35, Math.PI / 2 + 0.5, 0.1, Math.PI - 0.1]) if (!sq) win(x + Math.cos(t) * r * 1.03, Y + y, z + Math.sin(t) * r * 1.03, Math.PI / 2 - t); if (sq) for (let y = 3; y < h - 2; y += 4.6) for (const q of [-0.4, 0.4]) win(x + q * r, Y + y, z + r * 0.97, 0, 0.7, 1.4);
    return ty + H;
  };
  // surlar ve kapı
  const wallSeg = (x0, z0, x1, z1, h, c, light) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0); B.push((x0 + x1) / 2, Y, (z0 + z1) / 2, ry); B.box(F, c, 0, 0, 0, L, h, 1.6, ax(light)); B.box(F, W, 0, h, 0, L, 0.3, 2.0, ax(light)); const n = Math.floor(L / 1.5); for (let i = 0; i < n; i++) B.box(F, c, -L / 2 + (i + 0.5) * (L / n), h + 0.3, 0.75, 0.8, 0.95, 0.4, ax(light)); B.pop(); };
  wallSeg(-33, 10, -6, 12, 6.5, wl, V); wallSeg(6, 12, 33, 10, 6.5, wl, PB); wallSeg(-33, 10, -33, -34, 6.5, wl, V); wallSeg(33, 10, 33, -34, 6.5, wl, PB);
  B.push(0, Y, 12); B.geo(F, wl, archWall(12, 11, 1, 4.6, 4.4, 3.4), 0, 0, 0, ax(AM)); B.box(M.dark, C('#1c120c'), 0, 0, -1.2, 4.6, 7.4, 0.2); for (let i = -2; i <= 2; i++) B.box(M.metal, C('#50463c'), i * 0.9, 3.4, -0.9, 0.1, 4, 0.1); for (let i = 0; i < 7; i++) B.box(F, wl, -5.3 + i * 1.77, 11, 1.4, 0.95, 1.0, 0.5, ax(AM)); B.geo(textMat('Masal Şatosu', { bg: '#7c3f73', fg: '#ffe9b0', w: 768, h: 128 }), W, new THREE.PlaneGeometry(8.6, 1.45), 0, 9.2, 1.74, { uv: 'keep' }); B.box(M.wood, W, 0, -0.25, 8, 5.2, 0.24, 13); B.pop();
  // ana gövde
  B.box(F, pk, 0, Y, -14, 30, 15, 18, ax(RO)); B.box(F, W, 0, Y + 15, -14, 31, 0.5, 19, ax(RO)); for (let i = 0; i < 6; i++) for (const y of [3, 8.5]) if (Math.abs(i - 2.5) > 0.6 || y > 4) { const x = -12 + i * 4.8; B.push(x, Y + y, -4.9); B.geo(M.window, C('#26343c'), archShape(1.7, 2.6, 0.1), 0, 0, 0); B.geo(M.plaster, W, archWall(2.4, 4.4, 1, 1.7, 2.6, 0.35), 0, 0, 0.1); B.box(M.plaster, W, 0, -0.3, 0.5, 2.6, 0.3, 1.0); B.pop(); }
  for (let i = 0; i < 16; i++) B.box(F, pk, -14.5 + i * 1.93, Y + 15.5, -5, 1.0, 1.1, 0.5, ax(RO)); B.hip(M.gloss, blue, 0, Y + 15.5, -15, 26, 14, 8);
  // sekiz tarihî kuleden esinli kuleler + yavruları
  tower(-10, -6, 3.4, 20, wl, blue, V, { cap: 1.7 }); tower(10, -6, 3.4, 20, wl, blue, PB, { cap: 1.7 }); // Galata tipi
  tower(0, -16, 4.6, 29, bl, blue, V, { cap: 1.55, n: 24 }); // baş kule
  tower(-17, -18, 2.6, 24, wl, plum, RO, { sq: true, cap: 2.1 }); // Adalet Kulesi tipi
  tower(17, -20, 2.4, 26, C('#f1dfbd'), teal, TQ, { cap: 2.3, n: 8 }); tower(-33, 10, 3.0, 11, wl, teal, TQ); tower(33, 10, 3.0, 11, wl, plum, V); tower(-33, -34, 3.0, 13, wl, blue, V); tower(33, -34, 3.0, 13, wl, blue, PB); tower(-7.6, 12.6, 2.2, 13.5, wl, brick, AM, { cap: 2.2 }); tower(7.6, 12.6, 2.2, 13.5, wl, brick, AM, { cap: 2.2 });
  tower(-24, -8, 2.1, 17, C('#efd6b8'), slate, AM, { n: 10, cap: 2.6 }); tower(24, -9, 2.1, 18, C('#efd6b8'), slate, RO, { n: 10, cap: 2.6 }); tower(-5.5, -22, 1.6, 33, bl, plum, V, { cap: 3, n: 12 }); tower(6.5, -23, 1.6, 31, bl, teal, PB, { cap: 3, n: 12 });
  for (const [x, z, y, c] of [[-13.2, -4.5, 13, plum], [13.2, -4.5, 13, teal], [-3.8, -12, 25, blue], [4.2, -13, 23, brick]]) { B.cone(F, wl, x, Y + y - 2.6, z, 1.1, 2.6, 10, { rx: Math.PI, ...ax(V) }); B.cyl(F, wl, x, Y + y - 2.6, z, 1.1, 1.1, 4.4, 12, ax(V)); B.lathe(M.gloss, c, x, Y + y + 1.8, z, [[1.5, 0], [1.0, 1.1], [0.45, 2.8], [0.02, 4.4]], 12); finial(B, x, Y + y + 6.1, z, 0.6); win(x, Y + y - 1.6, z + 1.12, 0, 0.6, 1.0); }
  target('masal', B, 0, Y + 18, -8, 25, 130); for (const [x, z, c] of [[-24, 18, V], [24, 18, PB], [0, 20, AM], [-12, 16, RO], [12, 16, TQ]]) { const p = new THREE.Vector3(x, 0, z).applyMatrix4(B.f); lampAt(p.x, p.z, 15, c, 0.9, STREET); }
  const R = rng(12); for (let i = 0; i < 40; i++) { const x = R.range(-36, 36), z = R.range(17, 24); if (Math.abs(x) < 5) continue; const p = new THREE.Vector3(x, 0, z).applyMatrix4(B.f); shrub(batch, 1 + (i % 3), mat4(p.x, STREET, p.z, R() * 6, 0.9)); } for (const x of [-30, -21, 21, 30]) { const p = new THREE.Vector3(x, 0, 26).applyMatrix4(B.f); plant(batch, 'pine', mat4(p.x, STREET, p.z, 1, 0.8), R); }
  sweep(root, M.paving, 1304, 1320, -1, [[13.4, STREET + 0.06], [44, STREET + 0.06]], { tile: 3.2, name: 'plaza' }); pier(B, 1286, -1);
  ship(B, 1330, batch);
}
export const SHIP = { s: 1330, d: 14.5, a: 15.5, b: 5.4 };
function ship(B, s, batch) {
  const p = at(s, SHIP.d); B.f.copy(mat4(p.x, 0, p.z, p.ry + Math.PI)); B.chunk = undefined; const wd = C('#a9713f'), dk = C('#5a3520'), S = (x, y0, y1, w, q = 3) => ({ x, y0, y1, w, p: q });
  B.geo(M.wood, wd, loft([S(-11.5, 0.6, 5.6, 2.2, 5), S(-10, -0.8, 5.2, 2.9, 4), S(-5, -1.4, 3.5, 3.5, 3.4), S(1, -1.5, 3.0, 3.6, 3.2), S(6, -1.2, 3.3, 3.1, 2.9), S(9.5, -0.4, 4.0, 1.9, 2.5), S(12, 1.4, 4.7, 0.35, 2)], 28, { uvs: 0.7 }), 0, 0, 0);
  B.box(M.wood, W, 0.2, 2.95, 0, 12, 0.12, 6.0); B.box(M.wood, wd, -8.4, 4.9, 0, 6.2, 0.14, 5.4); for (const z of [-1, 1]) { for (let i = 0; i < 9; i++) { B.box(M.wood, dk, -5 + i * 1.5, 3.0, z * (3.35 - Math.max(0, i - 6) * 0.42), 0.12, 0.9, 0.12); } B.box(M.wood, dk, 0, 3.85, z * 3.35, 10.6, 0.12, 0.2); B.box(M.gold, GOLD, -2, 2.45, z * 3.62, 12, 0.14, 0.1); for (let i = 0; i < 5; i++) { B.box(M.dark, C('#1a100a'), -5.5 + i * 2.5, 1.35, z * 3.52, 0.8, 0.72, 0.16); B.cyl(M.metal, C('#4c4f53'), -5.5 + i * 2.5, 1.7, z * 3.4 + (z > 0 ? 0 : -0.9), 0.16, 0.2, 0.9, 10, { rx: Math.PI / 2 }); } for (let i = 0; i < 4; i++) B.box(M.window, C('#26343c'), -10.8 + i * 1.2, 3.5, z * (2.85 + i * 0.11), 0.7, 0.8, 0.12); }
  B.box(M.wood, dk, -11.6, 5.3, 0, 0.2, 1.1, 4.4); for (const z of [-1.7, 1.7]) { B.cyl(M.gold, GOLD, -11.9, 5.9, z, 0.24, 0.18, 0.5, 6); B.cyl(M.glow, new THREE.Color(1, 0.55, 0.2), -11.9, 5.98, z, 0.17, 0.14, 0.34, 6); } B.cyl(M.wood, dk, 11, 4.3, 0, 0.12, 0.22, 6.5, 8, { rz: -1.15 });
  const sail = (x, y, w, h, c = C('#efe3c8')) => { const g = new THREE.PlaneGeometry(w, h, 10, 6), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) / w * 2, v = q.getY(i) / h * 2; q.setZ(i, (1 - u * u * 0.8) * (1 - v * v * 0.6) * h * 0.24); } g.computeVertexNormals(); B.geo(M.fabric, c, g, x, y, 0, { ry: Math.PI / 2 }); B.cyl(M.wood, dk, x, y + h / 2, -w / 2 - 0.4, 0.1, 0.1, w + 0.8, 6, { rx: Math.PI / 2 }); };
  for (const [x, h, w] of [[-6.6, 14, 6], [0, 18, 8.4], [6.2, 15, 7]]) { B.cyl(M.wood, dk, x, 2.6, 0, 0.13, 0.3, h, 10); sail(x + 0.35, 2.6 + h * 0.4, w, h * 0.34); sail(x + 0.35, 2.6 + h * 0.76, w * 0.72, h * 0.25); B.cyl(M.wood, wd, x, 2.6 + h * 0.6, 0, 0.75, 0.6, 0.7, 10); for (const z of [-1, 1]) for (const e of [-0.9, 0, 0.9]) { const L = Math.hypot(h * 0.6, 3.2); B.cyl(M.dark, dk, x + e, 3.4, z * 3.3, 0.025, 0.025, L, 4, { rx: -z * Math.atan2(3.2, h * 0.6) }); } }
  FLAGS.push({ m: B.f.clone().multiply(mat4(0, 0, 0)), y: 20.4, w: 2.6, h: 1.6, skull: true }); const a = new THREE.Vector3(12, 8, 0).applyMatrix4(B.f), b = new THREE.Vector3(0, 20, 0).applyMatrix4(B.f), c = new THREE.Vector3(-11, 9, 0).applyMatrix4(B.f); wire(B, a.toArray(), b.toArray(), 0.5, 0.9, [[1, 0.4, 0.3], [1, 0.75, 0.3], [0.4, 0.8, 1]]); wire(B, b.toArray(), c.toArray(), 0.5, 0.9, [[1, 0.4, 0.3], [1, 0.75, 0.3], [0.4, 0.8, 1]]); lampAt(p.x, p.z, 11, [1, 0.6, 0.3], 1.1, 1);
}

/* ================= 7. Şelale Park ================= */
export const FALLS = { base: new THREE.Vector3(), mills: [] };
export function selale(root, batch) {
  const B = new Builder(batch), s = 1542, hw = at(s).w / 2, R = rng(44), Rk = [1, 2, 3, 4].map((i) => boulder(i, 3)); const steps = []; let o = -1.5; const N = 8;
  for (let i = 0; i <= N; i++) { const oo = 1.5 + i * 12.2, y = groundAt(s, hw + oo) + (i ? 1.4 : 0.6); steps.push([oo, y]); }
  const V = [], T = [], I = []; const row = (oo, y, w, v, wob) => { const p = at(s); const base = V.length / 3; for (let k = 0; k <= 8; k++) { const l = (k / 8 - 0.5) * w, q = at(s + l + wob, hw + oo + Math.sin(k * 1.3 + oo) * 0.25); V.push(q.x, y, q.z); T.push(k / 8, v); } if (base) for (let k = 0; k < 8; k++) { const a = base - 9 + k, b = base + k; I.push(a, b, a + 1, a + 1, b, b + 1); } };
  let vv = 0; for (let i = 0; i < N; i++) { const [o0, y0] = steps[i], [, y1] = steps[i + 1], w = 8 + Math.sin(i * 2.1) * 1.6, wob = Math.sin(i * 1.7) * 1.4; if (i === 0) row(o0 - 3.4, -0.05, w + 1, 0, wob); const top = y1; row(o0, i ? y0 : 0.0, w, (vv += 0.2), wob); row(o0 + 0.8, top, w * 0.96, (vv += (top - y0) * 0.16), wob); row(o0 + 11.6, top + 0.02, w * 0.9, (vv += 0.8), Math.sin((i + 1) * 1.7) * 1.4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  const fm = std({ name: 'falls', vc: false, rough: 0.25, side: THREE.DoubleSide, uniforms: { tN: { value: TEX.noise } }, vertPars: 'varying vec2 vS;', vert: 'vS = uv;', fragPars: 'uniform sampler2D tN; varying vec2 vS;', frag: `
    float fl = smoothstep(.85, .25, wN.y); float n = texture2D(tN, vec2(vS.x * .9, vS.y * .35 + uTime * .22)).r * .6 + texture2D(tN, vec2(vS.x * 2.6, vS.y * .5 + uTime * .42)).g * .7; float f = mix(smoothstep(.62, .95, n) * .6, smoothstep(.35, .8, n), fl); diffuseColor.rgb = mix(vec3(.16, .34, .32), vec3(.95, .98, 1.), f); roughnessFactor = mix(.08, .7, f); totalEmissiveRadiance += vec3(.35, .65, 1.) * uNight * f * .55;` });
  const falls = new THREE.Mesh(g, fm); falls.receiveShadow = true; root.add(falls);
  for (let i = 0; i < N; i++) { const [o0, y0] = steps[i], y1 = steps[i + 1][1]; const p = at(s + Math.sin(i * 1.7) * 1.4, hw + o0 + 6.6); B.f.copy(mat4(p.x, y1 - 7.1, p.z, p.ry)); B.chunk = undefined; B.box(M.rock, W, 0, 0, 0, 13.5, 7.0, 11.4); for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const q = at(s + Math.sin(i * 1.7) * 1.4 + sd * R.range(5.0, 7.6), hw + o0 + R.range(-1, 11)), r = R.range(1.2, 2.7); B.f.copy(mat4(q.x, lerp(y0, y1, k > 0 ? 0.85 : 0.35) + R.range(-0.8, 0.5), q.z, R() * 6)); B.geo(M.rock, C('#e6dccb'), Rk[(i + k) % 4], 0, 0, 0, { sx: r, sy: r * R.range(0.7, 1.1), sz: r * 1.1 }); if (k === 0) shrub(batch, k, mat4(q.x + 1, lerp(y0, y1, 0.8) + r * 0.6, q.z, R() * 6, 1.1)); } }
  FALLS.base.set(at(s, hw - 1).x, 0, at(s, hw - 1).z); frame(B, s, hw + 6, 0); target('selale', B, 0, 13, -22, 15, 95); { for (let i = 0; i < 6; i++) { const p = at(s + 6, hw + 6 + i * 14); lampAt(p.x, p.z, 11, [0.35, 0.7, 1.3], 1.2); } }
  // tepe terası, kafe ve yel değirmeni
  const yT = groundAt(1500, at(1500).w / 2 + 88); frame(B, 1500, at(1500).w / 2 + 88, yT); B.box(M.stone, C('#e2d6bf'), 0, -6, -6, 30, 6.4, 22); for (let i = 0; i < 16; i++) B.lathe(M.plaster, W, -14 + i * 1.87, 0.4, 4.6, [[0.1, 0], [0.16, 0.25], [0.07, 0.5], [0.12, 0.9]], 8); B.box(M.plaster, W, 0, 1.3, 4.6, 30, 0.16, 0.36); B.box(M.plaster, C('#f3e6cc'), 8, 0.4, -10, 11, 4, 7); B.box(M.glass, C('#4a5a5f'), 8, 0.9, -6.45, 9.6, 2.6, 0.08); B.hip(M.roof, W, 8, 4.4, -10, 13, 9, 2.4); { const p = new THREE.Vector3(2, 0, -2).applyMatrix4(B.f); lampAt(p.x, p.z, 16, [1, 0.68, 0.36], 1.6, yT); wire(B, new THREE.Vector3(-13, 5, 4).applyMatrix4(B.f).toArray(), new THREE.Vector3(13, 5, 4).applyMatrix4(B.f).toArray(), 1.2, 0.9); }
  B.push(-7, 0.4, -7); B.cyl(M.stone, C('#efe4d0'), 0, 0, 0, 3.0, 3.6, 3.2, 14); B.cyl(M.wood, C('#c98f5c'), 0, 3.2, 0, 2.1, 2.9, 7.4, 8); B.cyl(M.wood, W, 0, 3.2, 0, 3.9, 3.9, 0.16, 14); B.lathe(M.wood, C('#7a4a2c'), 0, 10.6, 0, [[2.4, 0], [2.2, 0.9], [1.4, 2.0], [0.02, 2.7]], 14); for (const y of [4.6, 7.4]) B.box(M.window, C('#26343c'), 0, y, 2.55 - (y - 4.6) * 0.1, 0.8, 1.1, 0.2); B.box(M.wood, C('#5a3520'), 0, 0, 3.4, 1.3, 2.3, 0.3); B.cyl(M.wood, C('#5a3520'), 0, 11.4, 1.4, 0.2, 0.2, 2.2, 8, { rx: Math.PI / 2 }); FALLS.mills.push(B.f.clone().multiply(mat4(0, 11.4, 3.7))); B.pop(); pier(B, 1496, 1);
}

/* ================= 8. Yazılıkaya – Midas Anıtı ================= */
export const MIDAS = { p: new THREE.Vector3(), front: new THREE.Vector3() };
export function yazilikaya(root, batch) {
  const B = new Builder(batch), R = rng(600), e = at(LEN), D = e.w / 2 + 17; const x0 = e.x + e.tx * D, z0 = e.z + e.tz * D, ry = Math.atan2(-e.tx, -e.tz); const y0 = 1.6; const M4 = mat4(x0, y0, z0, ry);
  // kabartmalı cephe: tek yükseklik alanı
  const WX = 74, HY = 34, nx = 330, ny = 150, P = [], C2 = [], T = [], I = []; const fw = 8.6, fh = 12.6, S = 1.0;
  const relief = (x, y) => { // anıtın içi; + dışa
    const ax = Math.abs(x); if (y < 0.4 || y > 17.2 || ax > fw + 0.9) return null; const gy = fh + (1 - ax / (fw + 0.5)) * 3.7; if (y > gy + 0.55) { const a = Math.hypot(ax - 0.95, y - (fh + 4.45)); return a < 0.95 && y < 17.4 ? (a > 0.55 || a < 0.25 ? 0.1 : -0.28) : null; }
    if (y > fh + 0.25) { const under = gy - y; if (under < 0.55) return Math.abs(((x * 0.9) % 1 + 1) % 1 - 0.5) > 0.22 ? 0.12 : -0.05; if (under < 0.72) return -0.22; if (ax < 0.28 || (Math.abs(ax - 3) < 0.7 && y < fh + 1.55 && y > fh + 0.6)) return 0; return -0.32; }
    if (ax > fw - 0.95) { const q = ((y * 0.95) % 1 + 1) % 1, k = Math.abs(ax - (fw - 0.42)); return k + Math.abs(q - 0.5) * 0.8 < 0.36 ? 0.14 : 0.0; } if (y > fh - 0.75) { const q = ((x * 0.95) % 1 + 1) % 1; return Math.abs(y - (fh - 0.3)) + Math.abs(q - 0.5) * 0.8 < 0.36 ? 0.14 : 0; } if (ax > fw - 1.1 || y > fh - 0.92) return -0.3;
    // niş (Matar'ın kapısı)
    if (ax < 1.35 && y < 3.3) return -1.9; if (ax < 1.75 && y < 3.7) return -0.62; if (ax < 2.2 && y < 4.15) return 0.02;
    // geometrik bezeme: iç içe haç ve kareler
    const c = 1.86, u = ((x + 0.93) / c % 1 + 1) % 1, v = (((y - 0.5) / c) % 1 + 1) % 1, i = Math.floor((x + 0.93) / c) + Math.floor((y - 0.5) / c), a = Math.abs(u - 0.5), b = Math.abs(v - 0.5), d = Math.max(a, b); const cross = Math.min(a, b) < 0.09 && d < 0.40, ring = d > 0.40 && d < 0.47; const mean = (i & 1) ? (a < 0.09 || b < 0.09 || (d > 0.24 && d < 0.32)) : (d < 0.13 || ring || cross); return mean ? 0.02 : -0.2;
  };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny; let x = (u - 0.5) * WX, y = v * HY - 2; const c = Math.sign(x) * Math.pow(Math.abs(u - 0.5) * 2, 1.35) * WX / 2; x = c; const y2 = y > 0 ? Math.pow(y / (HY - 2), 1.12) * (HY - 2) : y;
    const prof = 24 + 6 * (fbm2(x * 0.11 + 3, 1.7, 3) - 0.5) * 2 - Math.pow(Math.abs(x) / 30, 2.2) * 13 - (Math.abs(x - 2.8) < 1.1 ? 2.2 : 0); const n = fbm2(x * 0.13 + 9, y2 * 0.16, 5) - 0.5, n2 = fbm2(x * 0.6, y2 * 0.35 + 4, 4) - 0.5; const inF = smooth(1.6, 0, Math.max(Math.abs(x) - (fw + 0.9), y2 - (y2 > fh ? fh + (1 - Math.abs(x) / (fw + 0.5)) * 3.7 + 1.6 : 99), 0)) * (y2 < 18.8 ? 1 : 0);
    let z = lerp(2.2 + n * 6.5 + n2 * 1.8 - Math.max(0, Math.abs(x) - 16) * 0.35, 0, inF); const top = Math.min(prof, y2); if (y2 > prof) z -= (y2 - prof) * 5.5 + 2; const r = inF > 0.98 ? relief(x, y2) : null; if (r !== null) z = r * 1.25 + n2 * 0.06; P.push(x, y2 > prof ? prof + Math.sin(x) * 0.3 : y2, z); T.push(x / 11, y2 / 11); const sh = r !== null ? (r < -0.1 ? 0.74 : 1.06) : 0.9 + n * 0.5; C2.push(sh, sh * 0.955, sh * (r !== null && r < -0.1 ? 0.66 : 0.88)); if (i && j) { const k = j * (nx + 1) + i; I.push(k - nx - 2, k - nx - 1, k - 1, k - nx - 1, k, k - 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); g.setIndex(I); g.computeVertexNormals();
  const mat = std({ name: 'midas', tex: TEX.rock, normalScale: 0.9, side: THREE.DoubleSide, uniforms: { uFire: MIDAS.fire = { value: 0 } }, fragPars: 'uniform float uFire;', frag: `float hy = vWPos.y - ${y0.toFixed(1)}; float fl = .86 + .14 * sin(uTime * 9.) * sin(uTime * 5.3 + 1.); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, .60, .24) * uNight * fl * (exp(-max(hy, 0.) * .13) * .62 + .05) * (.35 + .65 * clamp(1. - wN.y, 0., 1.)); totalEmissiveRadiance += vec3(1., .72, .30) * uFire * smoothstep(.80, .70, vColor.b / max(vColor.r, .01)) * (1.1 + .25 * sin(uTime * 2. + hy));` });
  const me = new THREE.Mesh(g, mat); me.applyMatrix4(M4); me.castShadow = me.receiveShadow = true; me.name = 'midas'; root.add(me); MIDAS.p.copy(new THREE.Vector3(0, 8, 0).applyMatrix4(M4)); MIDAS.front.set(e.tx, 0, e.tz);
  B.f.copy(M4); B.chunk = undefined; target('yazilikaya', B, 0, 8.5, 0, 9.5, 120); const Rk = [5, 6, 7].map((i) => boulder(i, 3)), Ck = [1, 2, 3, 4].map((i) => chimneyRock(i));
  for (const x of [-11.5, 11.5, -5, 5]) { B.push(x, -0.6, 6.5 + Math.abs(x) * 0.1); B.cyl(M.stone, C('#e8d9bd'), 0, 0, 0, 0.55, 0.8, 1.5, 8); B.cyl(M.metal, C('#6b4a2a'), 0, 1.5, 0, 0.75, 0.4, 0.45, 12); const p = new THREE.Vector3(0, 2.05, 0).applyMatrix4(B.f); TORCH.push(p); lampAt(p.x, p.z, 11, [1.4, 0.62, 0.2], 1.6, y0); B.pop(); }
  // vadi: peribacaları, kayalar, çamlar
  for (let i = 0; i < 70; i++) { const s = R.range(1672, LEN - 4), sd = R.chance(0.5) ? 1 : -1, o = R.range(9, 74), p = at(s, sd * (at(s).w / 2 + o)), h = ground(p.x, p.z); B.f.copy(mat4(p.x, h - 0.8, p.z, R() * 6)); if (R.chance(0.55)) { const k = R.range(0.9, 2.5); B.geo(M.plaster, C('#e6cfa6'), Ck[i % 4], 0, 0, 0, { sx: k * R.range(0.9, 1.4), sy: k, sz: k * R.range(0.9, 1.4) }); } else { const k = R.range(1.6, 5.5); B.geo(M.rock, C('#ffefd6'), Rk[i % 3], 0, k * 0.25, 0, { sx: k * 1.25, sy: k, sz: k }); } }
  for (let i = 0; i < 26; i++) { const a = (i / 25 - 0.5) * 3.6, rr = e.w / 2 + R.range(26, 58); const dx = Math.cos(a), dz = Math.sin(a), x = e.x + (e.tx * dx + e.nx * dz) * rr, z = e.z + (e.tz * dx + e.nz * dz) * rr; if (Math.abs(a) < 0.62) continue; const k = R.range(3, 9); B.f.copy(mat4(x, ground(x, z) - 1, z, R() * 6)); B.geo(i % 2 ? M.rock : M.plaster, C(i % 2 ? '#ffefd6' : '#e6cfa6'), i % 2 ? Rk[i % 3] : Ck[i % 4], 0, 0, 0, i % 2 ? { sx: k * 1.2, sy: k * 1.2, sz: k } : { sx: k * 0.5, sy: k * 0.42, sz: k * 0.5 }); }
  for (let i = 0; i < 90; i++) { const s = R.range(1655, LEN), sd = R.chance(0.5) ? 1 : -1, o = R.range(16, 120), p = at(s, sd * (at(s).w / 2 + o)); plant(batch, 'pine', mat4(p.x, ground(p.x, p.z) - 0.1, p.z, R() * 6, R.range(0.6, 1.05)), R); } pier(B, LEN - 96, -1);
}

export function buildLandmarks(root, batch) { gar(root, batch); odunpazari(root, batch); omm(root, batch); kursunlu(root, batch); kentpark(root, batch); castle(root, batch); selale(root, batch); yazilikaya(root, batch); const B = new Builder(batch); pier(B, 112, 1); pier(B, 560, -1); const p = at(345); TARGETS.adalar = { p: new THREE.Vector3(p.x, 4.4, p.z), r: 11, far: 90 }; }
