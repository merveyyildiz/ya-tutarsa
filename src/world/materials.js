import * as THREE from 'three';
import { std, U } from '../core/shared.js';
import { TEX, canvasTex } from '../core/textures.js';
import { rng } from '../core/util.js';

export const M = {};
const reg = (n, m, ud = {}) => { m.name = n; Object.assign(m.userData, ud); M[n] = m; return m; };

export const SIGNS = ['Çibörek', 'Met Helvası', 'Kahve', 'Kitabevi', 'Balaban Kebap', 'Dondurma', 'Lületaşı', 'Pideci', 'Haşhaşlı Çörek', 'Çay Bahçesi', 'Plakçı', 'Simit Sarayı', 'Eczane', 'Terzi', 'Sahaf', 'Börekçi',
  'Pastane', 'Oyuncakçı', 'Fotoğraf', 'Kuruyemiş', 'Berber', 'Çiçekçi', 'Bisiklet', 'Künefe', 'Mantı Evi', 'Cam Atölyesi', 'Boza & Salep', 'Tiyatro', 'Sinema', 'Müzik Evi', 'Nargile', 'Turşucu'].map((s) => (s === 'Simit Sarayı' ? 'Simitçi' : s === 'Nargile' ? 'Aktar' : s));
const SC = [['#7c1f2a', '#fff3dc'], ['#1d4d4f', '#ffe9b8'], ['#26262b', '#ffd27a'], ['#e9dcc0', '#6b2418'], ['#30496b', '#ffffff'], ['#c9502f', '#fff6e6'], ['#4b3a68', '#ffe7c4'], ['#f2c14e', '#3a2410']];

function drawSigns(g, w, h) {
  const cw = w / 4, ch = h / 8;
  SIGNS.forEach((t, i) => {
    const x = (i % 4) * cw, y = Math.floor(i / 4) * ch, [bg, fg] = SC[(i * 5 + (i >> 2)) % SC.length];
    g.fillStyle = bg; g.fillRect(x, y, cw, ch); g.strokeStyle = fg; g.globalAlpha = 0.5; g.lineWidth = 4; g.strokeRect(x + 12, y + 12, cw - 24, ch - 24); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 74; g.font = `900 ${s}px "Fraunces Variable", Georgia, serif`;
    while (g.measureText(t).width > cw - 60) g.font = `900 ${--s}px "Fraunces Variable", Georgia, serif`;
    g.fillText(t, x + cw / 2, y + ch / 2 + 4);
  });
}

const FACADE_V = 'attribute vec4 aux; varying vec4 vAux; varying vec2 vF;';
const FACADE_P = /* glsl */`varying vec4 vAux; varying vec2 vF; uniform vec3 uAmb;
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`;
const FACADE_F = /* glsl */`{
  vec2 sz = vAux.xy, cell = floor(vF / sz), p = (fract(vF / sz) - .5) * sz; float sd = vAux.z, ty = vAux.w;
  float r1 = hh(cell + sd), r2 = hh(cell * 1.7 + sd + 3.1), r3 = hh(cell.yx * 2.3 + sd + 7.7);
  float px = max(fwidth(vF.x), fwidth(vF.y));
  vec2 ws = ty < .5 ? vec2(.70, .78) : ty < 1.5 ? vec2(sz.x * .5 - .28, .74) : vec2(.50, 1.05);
  vec2 q = p - vec2(0., ty < 1.5 ? .10 : -.06);
  float d = max(abs(q.x) - ws.x, abs(q.y) - ws.y);
  vec3 wall = diffuseColor.rgb;
  float band = smoothstep(sz.y * .5 - .13 - px, sz.y * .5 - .13, abs(p.y)); wall *= 1. + .10 * band; 
  wall *= .90 + .10 * smoothstep(0., .5, d + .12) ;
  wall *= 1. - .22 * smoothstep(.0, 1.2, -q.y - ws.y) * smoothstep(ws.x + .1, ws.x - .3, abs(q.x)) * r2 * step(0., d);
  float trim = (1. - smoothstep(.11 - px * .5, .11 + px * .5, d)); wall = mix(wall, mix(wall * 1.18, vec3(.86, .84, .80), .6), trim * step(0., d + px));
  diffuseColor.rgb = wall;
  if (d < 0.) {
    vec3 T = normalize(cross(vec3(0., 1., 0.), wN)); vec3 Vw = normalize(vWPos - cameraPosition); vec3 vt = vec3(dot(Vw, T), Vw.y, min(dot(Vw, wN), -.12));
    vec2 qq = q + vt.xy / -vt.z * .17; float dd = max(abs(qq.x) - ws.x, abs(qq.y) - ws.y);
    float nd = mix(1., .0, smoothstep(.12, .4, px));
    if (dd > 0. && nd > .5) { diffuseColor.rgb = wall * (qq.y > ws.y ? .42 : .66); }
    else {
      float mull = min(abs(qq.x), ty < 1.5 ? 9. : 9.); if (ty > .5 && ty < 1.5) mull = min(abs(abs(qq.x) - ws.x * .42), 9.);
      float tr = abs(qq.y - ws.y * .45); float fr = min(min(-dd - .055, mull - .03), ty > 1.5 ? tr - .025 : 9.);
      if (fr < 0. && nd > .3) { diffuseColor.rgb = mix(vec3(.80, .79, .76), vec3(.30, .20, .13), step(.78, hh(vec2(sd, 2.)))); roughnessFactor = .45; }
      else {
        vec3 o = vec3(qq, 0.), dir = vt; vec2 hb = vec2(sz.x * .5, sz.y * .5 - .1); float D = 3.6;
        float tx = ((dir.x > 0. ? hb.x : -hb.x) - o.x) / (abs(dir.x) < 1e-3 ? 1e-3 : dir.x), tyy = ((dir.y > 0. ? hb.y : -hb.y) - o.y) / (abs(dir.y) < 1e-3 ? 1e-3 : dir.y), tz = D / -dir.z;
        float tm = min(min(abs(tx), abs(tyy)), tz); vec3 hp = o + dir * tm;
        vec3 rc = mix(vec3(.75, .66, .52), mix(vec3(.55, .66, .62), vec3(.80, .52, .42), r3), r2);
        if (tm == abs(tyy)) rc = dir.y > 0. ? vec3(.85) : vec3(.38, .25, .16); else if (tm == tz) { float pic = max(abs(hp.x - (r1 - .5)) - .45, abs(hp.y - .2) - .32); if (pic < 0.) rc = vec3(r1, r2, r3) * .7; }
        rc *= mix(1., .45, -hp.z / D);
        float cur = step(.42, r2) * smoothstep(ws.x * (.25 + .6 * r3), ws.x * (.25 + .6 * r3) + .05, abs(qq.x)); rc = mix(rc, vec3(.92, .87, .78) * (.72 + .28 * sin(qq.x * 38.)), cur * .85);
        float on = step(1. - .50 * uNight, r1); vec3 lampC = mix(vec3(1., .62, .28), vec3(1., .82, .58), r3);
        vec3 room = rc * (lampC * on * uNight * (.55 + .8 * r2) + uAmb * .16 * (1. - uNight * .7));
        totalEmissiveRadiance += mix(room, lampC * on * uNight * .35 * vec3(.75,.66,.52), smoothstep(.2, .6, px));
        diffuseColor.rgb = vec3(.36, .42, .46); metalnessFactor = .32; roughnessFactor = .05 + .04 * r1;
        normal = normalize(normal + (viewMatrix * vec4(T * (r1 - .5) * .035 + vec3(0., (r2 - .5) * .03, 0.), 0.)).xyz);
      }
    }
  }
}`;

export function makeMaterials() {
  reg('plaster', std({ tex: TEX.plaster, normalScale: 0.6 }), { tile: 3 });
  reg('stone', std({ tex: TEX.stone }), { tile: 3.2 });
  reg('cobble', std({ tex: TEX.cobble }), { tile: 3 });
  reg('paving', std({ tex: TEX.paving, normalScale: 0.8 }), { tile: 3.2, cast: false });
  reg('roof', std({ tex: TEX.roof, normalScale: 1.2 }), { tile: 1 });
  reg('wood', std({ tex: TEX.wood }), { tile: 1.4 });
  reg('brick', std({ tex: TEX.brick }), { tile: 1.5 });
  reg('rock', std({ tex: TEX.rock, normalScale: 1.3 }), { tile: 11 });
  reg('asphalt', std({ tex: TEX.asphalt }), { tile: 4, cast: false });
  reg('lead', std({ tex: TEX.lead, metal: 0.45, rough: 1 }), { tile: 6 });
  reg('grass', std({ tex: TEX.grass }), { tile: 5, cast: false });
  reg('sand', std({ tex: TEX.sand }), { tile: 6, cast: false });
  reg('plain', std({ rough: 0.78 }));
  reg('gloss', std({ rough: 0.24, metal: 0.05, env: 1.2 }));
  reg('metal', std({ rough: 0.34, metal: 0.85 }));
  reg('gold', std({ rough: 0.24, metal: 1, env: 1.3 }));
  reg('dark', std({ rough: 0.5 }));
  // Cam: gündüz gökyüzünü yansıtır, gece içeriden parlar
  reg('glass', std({ rough: 0.05, metal: 0.4, env: 1.3, frag: 'totalEmissiveRadiance += vec3(1.0, .66, .32) * uNight * .85 * (.7 + .3 * sin(vWPos.x * 1.7 + vWPos.z * 1.3)) + vec3(1., .75, .5) * .03;' }), { cast: false });
  reg('window', std({ rough: 0.06, metal: 0.4, env: 1.3, frag: `float ho = fract(sin(dot(floor(vWPos.xz * .37 + .5), vec2(12.9, 78.2))) * 4375.5); totalEmissiveRadiance += vec3(1.0, .62, .27) * uNight * step(.38, ho) * 1.15;` }), { cast: false });
  reg('glow', std({ rough: 0.6, frag: 'totalEmissiveRadiance += vColor.rgb * (.12 + 6.5 * uNight);' }), { cast: false });
  reg('glowDay', std({ rough: 0.6, frag: 'totalEmissiveRadiance += vColor.rgb * (.55 + 3.2 * uNight);' }), { cast: false });
  reg('fabric', std({ rough: 0.95, side: THREE.DoubleSide, thin: 0.12 }));
  reg('facade', std({ tex: TEX.plaster, normalScale: 0.4, vertPars: FACADE_V, vert: 'vAux = aux; vF = uv;', fragPars: FACADE_P, frag: FACADE_F }), { tile: 1, aux: true });
  M.facade.map.repeat.set(1, 1);
  // Şato ve cami: alttan aydınlatma
  reg('flood', std({ tex: TEX.plaster, normalScale: 0.7, vertPars: 'attribute vec4 aux; varying vec4 vAux;', vert: 'vAux = aux;', fragPars: 'varying vec4 vAux;', frag: `
    float fy = max(vWPos.y - vAux.w, 0.); totalEmissiveRadiance += diffuseColor.rgb * vAux.rgb * uNight * (exp(-fy * .085) * 1.5 + .16) * (.55 + .45 * max(0., .4 - wN.y));` }), { tile: 3, aux: true });
  reg('floodStone', std({ tex: TEX.stone, vertPars: 'attribute vec4 aux; varying vec4 vAux;', vert: 'vAux = aux;', fragPars: 'varying vec4 vAux;', frag: `
    float fy = max(vWPos.y - vAux.w, 0.); totalEmissiveRadiance += diffuseColor.rgb * vAux.rgb * uNight * (exp(-fy * .085) * 1.5 + .16) * (.55 + .45 * max(0., .4 - wN.y));` }), { tile: 3.2, aux: true });
  const signTex = canvasTex(2048, 1024, drawSigns);
  reg('sign', std({ map: signTex, rough: 0.5, frag: 'totalEmissiveRadiance += diffuseColor.rgb * uNight * 1.1;' }), { cast: false });
  // Korkuluk (alfa dokulu şerit)
  const railTex = canvasTex(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 7; g.fillRect(0, 0, w, 11); g.fillRect(0, h - 14, w, 9); g.fillRect(0, 24, w, 5);
    for (let i = 0; i < 8; i++) { const x = i * 32 + 16; g.fillRect(x - 2.5, 24, 5, h - 34); g.lineWidth = 4; g.beginPath(); g.arc(x + 16, h * 0.62, 12, 0, 7); g.stroke(); }
    g.fillRect(0, 0, 9, h); g.fillRect(w - 4, 0, 4, h);
  }, { repeat: true });
  reg('rail', std({ map: railTex, color: 0xffffff, alphaTest: 0.4, a2c: true, side: THREE.DoubleSide, rough: 0.5, metal: 0.3 }), { tile: 1 });
  reg('stripe', std({ rough: 0.95, side: THREE.DoubleSide, fragPars: 'varying vec2 vS;', vertPars: 'varying vec2 vS;', vert: 'vS = uv;', frag: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.90, .86, .78), step(.5, fract(vS.x * 1.6)));', thin: 0.1 }), { tile: 1 });
  return M;
}

/* ---------- yaprak atlası ---------- */
export function leafAtlas() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(7), H = S / 2;
  const leaf = (x, y, l, w, a, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, -l * 0.45, 0, -l); g.quadraticCurveTo(-w, -l * 0.45, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,200,.18)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * 0.9); g.stroke(); g.restore(); };
  const hs = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  // 0: yaprak kümesi (sol üst)
  for (let i = 0; i < 230; i++) { const r = Math.sqrt(R()) * 205, t = R() * 6.283; leaf(H / 2 + Math.cos(t) * r, H / 2 + Math.sin(t) * r, 44 + R() * 34, 13 + R() * 9, R() * 6.283, hs(74 + R() * 34, 42 + R() * 22, 24 + (i / 230) * 26 + R() * 8)); }
  // 1: söğüt dalı (sağ üst)
  for (let k = 0; k < 11; k++) { const x0 = H + 50 + k * 41 + R() * 12; const len = 330 + R() * 160; g.strokeStyle = 'hsl(70,30%,30%)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, 4); g.lineTo(x0 + 8, len); g.stroke();
    for (let y = 4; y < len; y += 11) { const c1 = hs(72 + R() * 26, 44 + R() * 18, 32 + R() * 20); leaf(x0 + (y / len) * 8, y, 36 + R() * 18, 7, Math.PI * 0.82 + R() * 0.25, c1); leaf(x0 + (y / len) * 8, y, 36 + R() * 18, 7, -Math.PI * 0.82 - R() * 0.25, c1); } }
  // 2: çam (sol alt)
  for (let k = 0; k < 9; k++) { const a0 = -1.15 + k * 0.29, ox = H / 2, oy = S - 16; const L = 430 * (1 - Math.abs(a0) * 0.28); for (let t = 0.06; t < 1; t += 0.016) { const x = ox + Math.sin(a0) * L * t, y = oy - Math.cos(a0) * L * t; for (const sg of [-1, 1]) { g.strokeStyle = hs(105 + R() * 35, 26 + R() * 18, 17 + t * 15 + R() * 9); g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a0 + sg * 0.85) * 34, y - Math.cos(a0 + sg * 0.85) * 34); g.stroke(); } } }
  // 3: ot ve çiçek (sağ alt)
  for (let i = 0; i < 95; i++) { const x = H + 40 + R() * 430, h = 130 + R() * 270, b = (R() - 0.5) * 110; g.strokeStyle = hs(68 + R() * 34, 40 + R() * 22, 26 + R() * 24); g.lineWidth = 5 + R() * 5; g.beginPath(); g.moveTo(x, S - 2); g.quadraticCurveTo(x, S - h * 0.6, x + b, S - h); g.stroke(); }
  const id = g.getImageData(0, 0, S, S), d = id.data;
  const avg = [[92, 116, 44], [120, 138, 60], [52, 74, 44], [104, 122, 48]];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; if (d[i + 3] < 40) { const q = avg[(x >= H ? 1 : 0) + (y >= H ? 2 : 0)]; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; } }
  const flip = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) flip.set(d.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
  const t = new THREE.DataTexture(flip, S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export { U };
