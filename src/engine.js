import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, chunkOf, CHUNK, CHUNK0 } from './core/batch.js';
import { bakeTextures } from './core/textures.js';
import { Post } from './core/post.js';
import { Sky } from './core/sky.js';
import { U } from './core/shared.js';
import { Water } from './core/water.js';
import { clamp, damp, nextFrame, smooth } from './core/util.js';
import { makeMaterials } from './world/materials.js';
import { makeTrees } from './world/trees.js';
import { buildTerrain } from './world/terrain.js';
import { buildCity, LAMPS } from './world/city.js';
import { buildLandmarks } from './world/landmarks.js';
import { Life, partU } from './world/life.js';
import { Boat } from './game/boat.js';

/* Küçük parçalar bu uzaklıktan sonra çizilmez */
const REACH = { plain: 460, sign: 240, dark: 280, gold: 330, stripe: 280, fabric: 330, metal: 420, glass: 460, window: 520, lampG: 600, car: 300, umbr: 330, brick: 400, wood: 460 };
/* Kalite kademeleri: ölçek ve efekt bütçesi */
export const TIERS = {
  low: { name: 'Düşük', scale: 0.66, max: 1.0, samples: 0, refl: 0, rfar: 200, every: 1, shadow: 1024, ao: false, dof: false, rays: false, far: 520, span: 60 },
  mid: { name: 'Orta', scale: 0.85, max: 1.0, samples: 2, refl: 0.38, rfar: 380, every: 2, shadow: 2048, ao: false, dof: true, rays: true, far: 760, span: 75 },
  high: { name: 'Yüksek', scale: 1, max: 1.25, samples: 4, refl: 0.5, rfar: 600, every: 1, shadow: 3072, ao: true, dof: true, rays: true, far: 1100, span: 85 },
  ultra: { name: 'En yüksek', scale: 1, max: 2, samples: 4, refl: 0.75, rfar: 900, every: 1, shadow: 4096, ao: true, dof: true, rays: true, far: 1500, span: 95 },
};
const ORDER = ['low', 'mid', 'high', 'ultra'];

export class Engine {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.autoClear = true; r.info.autoReset = false;
    this.canvas = canvas; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, 0.15, 3200); this.cam.layers.enable(1); this.cam.rotation.order = 'YXZ'; this.auto = true; this.tier = 'mid'; this.dyn = 1; this.ema = 16; this.slow = 0; this.fast = 0; this.warm = 0; this.frames = 0;
  }

  async build(progress) {
    const step = async (f, t) => { progress(f, t); await nextFrame(); await nextFrame(); };
    await step(0.05, 'Taşlar diziliyor'); bakeTextures(this.r, 512, Math.min(8, this.r.capabilities.getMaxAnisotropy()));
    await step(0.14, 'Tabelalar yazılıyor'); await Promise.race([Promise.all([document.fonts.load('900 40px "Fraunces Variable"', 'Çibörek ğüşıİ'), document.fonts.load('600 20px "Figtree Variable"', 'ğüşıİ')]), new Promise((r) => setTimeout(r, 4000))]); makeMaterials();
    await step(0.24, 'Ağaçlar dikiliyor'); makeTrees();
    await step(0.34, 'Güneş ayarlanıyor'); this.sky = new Sky(this.r, this.scene); this.water = new Water(this.r, this.scene, this.sky); this.post = new Post(this.r); const root = (this.root = new THREE.Group()); this.scene.add(root); this.sky.setHour(15.6);
    await step(0.42, 'Porsuk dolduruluyor'); buildTerrain(root); const b = new Batch();
    await step(0.52, 'Köprüler kuruluyor'); buildCity(root, b);
    await step(0.64, 'Cumbalar boyanıyor'); buildLandmarks(root, b);
    await step(0.74, 'Şehir toplanıyor'); b.build(root); this.fuse(root); this.lampMap();
    await step(0.82, 'Ördekler uyandırılıyor'); this.life = new Life(root); this.boat = new Boat(root); this.boat.hoist(this.life.sky.fm.tr);
    const own = new Set(this.boat.parts); this.items = []; root.traverse((o) => { if (o.isMesh && o.userData.chunk !== undefined && !own.has(o)) this.items.push(o); }); root.updateMatrixWorld(true);
    this.solo = root.children.filter((o) => o.isMesh && o.userData.chunk === undefined && !o.isInstancedMesh && o.frustumCulled && o.geometry.attributes.position && o !== this.boat.g); this.solo.forEach((o) => { o.geometry.computeBoundingSphere(); });
    this.items.forEach((o) => { o.userData.x0 = CHUNK0 + o.userData.chunk * CHUNK; const k = REACH[o.name.split('#')[0]]; if (k && !o.userData.near) o.userData.near = k; });
    this.setTier(this.guess());
  }

  /** Kıyı şeritlerini malzemeye göre birleştirir: yüzlerce çizim çağrısı yerine onlarca */
  fuse(root) {
    const G = new Map(), box = new THREE.Box3(), c = new THREE.Vector3(); for (const o of [...root.children]) { if (!o.isMesh || o.isInstancedMesh || o.userData.chunk !== undefined || o.name.startsWith('terrain') || o.name === 'midas' || Array.isArray(o.material) || o.geometry.index?.count > 60000) continue; o.updateMatrix(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox).applyMatrix4(o.matrix).getCenter(c); const at = Object.keys(o.geometry.attributes).sort().join(), k = [o.material.uuid, o.castShadow, o.receiveShadow, o.layers.mask, o.renderOrder, at, !!o.geometry.index, Math.floor((c.x + 1100) / 340)].join('|'); let l = G.get(k); if (!l) G.set(k, (l = [])); l.push(o); }
    for (const l of G.values()) { if (l.length < 2) continue; const g = mergeGeometries(l.map((o) => { const q = o.geometry.clone(); q.applyMatrix4(o.matrix); return q; })); if (!g) continue; const m = new THREE.Mesh(g, l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = l[0].receiveShadow; m.layers.mask = l[0].layers.mask; m.renderOrder = l[0].renderOrder; m.name = 'fuse:' + l[0].name; l.forEach((o) => { root.remove(o); o.geometry.dispose(); }); root.add(m); }
  }

  guess() { const g = this.r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; this.gpu = n; if (/SwiftShader|llvmpipe|Basic Render/i.test(n)) return 'low'; if (matchMedia('(pointer: coarse)').matches) return 'mid'; if (/RTX|RX [5-9]\d{3}|Apple M|Arc/i.test(n)) return 'high'; return 'mid'; }

  /** Sokak lambalarının ışığını tek bir dünya haritasına çizer */
  lampMap() {
    const w = 1760, h = 672, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), n = LAMPS.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new Float32Array(n * 4), B = new Float32Array(n * 3); LAMPS.forEach((l, i) => { A.set([l.x, l.z, l.r, l.h], i * 4); B.set(l.c, i * 3); }); g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(B, 3)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ uniforms: { uLampRect: U.uLampRect }, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 a; attribute vec3 b; uniform vec4 uLampRect; varying vec2 v; varying vec4 c; void main(){ v = position.xy; c = vec4(b, a.w); vec2 p = (a.xy + position.xy * a.z * 1.6 - uLampRect.xy) * uLampRect.zw; gl_Position = vec4(p * 2. - 1., 0., 1.); }',
      fragmentShader: 'varying vec2 v; varying vec4 c; void main(){ float d = dot(v, v) * 2.56; float f = max(0., 1. - dot(v, v)); f = f * f / (1. + d * 3.2); vec3 q = c.rgb * f; gl_FragColor = vec4(q, dot(q, vec3(.3333)) * c.a); }' });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; const s = new THREE.Scene(); s.add(me); const cc = this.r.getClearAlpha(); this.r.setClearColor(0x000000, 0); this.r.setRenderTarget(rt); this.r.clear(); this.r.render(s, new THREE.Camera()); this.r.setRenderTarget(null); this.r.setClearColor(0x000000, cc); U.uLamp.value = rt.texture; g.dispose(); m.dispose();
  }

  setTier(k) {
    this.tier = k; const t = (this.t = TIERS[k]); this.dyn = 1; const L = this.sky.sun.shadow; if (L.mapSize.x !== t.shadow) { L.mapSize.set(t.shadow, t.shadow); if (L.map) { L.map.dispose(); L.map = null; } }
    this.sky.shadowSpan = t.span; Object.assign(this.post.opt, { ao: t.ao, dof: t.dof, rays: t.rays, samples: t.samples }); this.water.reflOn = t.refl > 0; this.water.reflScale = t.refl || 0.1; this.water.every = t.every; this.resize(); this.ema = 16; this.slow = this.fast = 0; this.warm = 0; this.water.far = t.rfar;
  }
  resize() {
    const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio || 1, this.t.max) * this.t.scale * this.dyn; if (!w || !h) return; const c = this.canvas; const W = Math.round(w * k), H = Math.round(h * k); if (c.width !== W || c.height !== H) this.r.setSize(W, H, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.post.setSize(W, H); this.water.setSize(W, H); this.post.mOut.uniforms.uSharp.value = k < 0.95 ? 0.55 : 0.18; this.vw = w; this.vh = h;
  }
  /** Kare süresine göre çözünürlüğü ve kademeyi ayarlar. Küçültmek hızlandırmıyorsa (ekran ya da pil kısıtı) geri alır. */
  adapt(ms) {
    this.frames++; if (ms > 250) return; this.warm += ms; this.ema += (ms - this.ema) * 0.05; if (!this.auto || this.warm < 2500 || document.hidden) return; const i = ORDER.indexOf(this.tier);
    if (this.try) { const t = this.try; this.try = null; if (this.ema > t.ema * 0.94) { if (t.tier !== this.tier) { this.setTier(t.tier); this.cap = undefined; } this.dyn = t.dyn; this.resize(); this.warm = 0; this.rest = performance.now() + 45000; return; } }
    if (this.ema > 22.5) { this.slow += ms; this.fast = 0; } else if (this.ema < 17.6) { this.fast += ms; this.slow = 0; } else this.slow = this.fast = 0;
    if (this.slow > 1200 && performance.now() > (this.rest || 0)) { const was = { tier: this.tier, dyn: this.dyn, ema: this.ema }; this.slow = 0; if (this.dyn > 0.74) { this.dyn *= 0.86; this.resize(); this.warm = 600; this.try = was; } else if (i > 0) { this.setTier(ORDER[i - 1]); this.cap = i - 1; this.try = was; } }
    if (this.fast > 5000) { this.fast = 0; if (this.dyn < 0.99) { this.dyn = Math.min(1, this.dyn / 0.93); this.resize(); this.warm = 1200; } else if (i < 2 && !(this.cap <= i)) this.setTier(ORDER[i + 1]); }
  }

  cull() {
    const p = this.cam.position, up = Math.max(0, p.y - 14) * 5, far = this.t.far + up, cx = p.x, lodD = this.tier === 'low' ? 70 : this.tier === 'mid' ? 105 : 150;
    for (const o of this.items) { const u = o.userData, x0 = u.x0, dx = cx < x0 ? x0 - cx : cx > x0 + CHUNK ? cx - x0 - CHUNK : 0; let v = dx < (u.near ? Math.min(u.near + up, far) : far); if (v && u.lod) v = u.lod === 'hi' ? dx < lodD : dx >= lodD; o.visible = v; }
    for (const o of this.solo) { const b = o.geometry.boundingSphere, m = o.matrixWorld.elements, x = m[0] * b.center.x + m[8] * b.center.z + m[12]; o.visible = Math.abs(x - cx) < far + b.radius * Math.max(1, Math.hypot(m[0], m[2])); }
  }

  frame(dt, t) {
    const { r, scene, cam, sky, water, post, boat } = this; r.info.reset(); U.uTime.value = t; partU.uPx.value = this.canvas.height * 0.5 * cam.projectionMatrix.elements[5]; cam.updateMatrixWorld(); this.cull();
    const dir = cam.getWorldDirection(this._d || (this._d = new THREE.Vector3())), f = this._f || (this._f = new THREE.Vector3()), sp = sky.shadowSpan * (1 + clamp((cam.position.y - 18) / 40, 0, 1.4)); f.set(dir.x, 0, dir.z).normalize().multiplyScalar(sp * 0.62).add(cam.position); f.y = Math.min(12, cam.position.y); sky.follow(f, sp);
    scene.matrixWorldAutoUpdate = false; scene.updateMatrixWorld(); water.simulate(dt, boat.x, boat.z); r.shadowMap.needsUpdate = false; water.reflect(cam); sky.update(cam); water.bindShadow(sky.sun);
    const sd = U.uSunDir.value, sv = this._s || (this._s = new THREE.Vector3()); sv.copy(sd).multiplyScalar(1000).add(cam.position).project(cam); const on = sd.dot(dir) > 0.1 ? 1 : 0, off = Math.max(Math.abs(sv.x), Math.abs(sv.y)); const sunK = on * smooth(1.7, 0.9, off) * sky.warm * 0.42 * smooth(-3, 1, sd.y * 57); this.sunUv = this.sunUv || new THREE.Vector2(); this.sunUv.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5);
    const o = post.mOut.uniforms; o.uEx.value = damp(o.uEx.value, sky.exposure * (this.exK || 1), 3, dt); const n = U.uNight.value, w = sky.warm; o.uShadow.value.set(-0.012 + 0.008 * n, 0.004 + 0.01 * w, 0.028 + 0.030 * n); o.uHigh.value.set(0.03 + 0.05 * w, 0.014 + 0.012 * w, -0.02 - 0.025 * w); o.uBloom.value = 0.13 + 0.12 * n; o.uSat.value = 1.17 + 0.03 * w;
    r.shadowMap.needsUpdate = true; post.render(scene, cam, { time: t, sunUv: this.sunUv, sunK });
  }

  /** Gölgelendiricileri görünür olmadan önce derler */
  async compile() { this.items.forEach((o) => (o.visible = true)); this.r.shadowMap.needsUpdate = true; if (this.r.compileAsync) { this.r.setRenderTarget(this.post.scene); await Promise.race([this.r.compileAsync(this.scene, this.cam), new Promise((r) => setTimeout(r, 15000))]); this.r.setRenderTarget(null); } }

  /** Konuşma kutusu için küçük portreler */
  portraits(cast) {
    const N = 192, rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20), out = {}, sun = this.sky.sun, buf = new Uint8Array(N * N * 4), wp = new THREE.Vector3(), q = new THREE.Quaternion(), f = new THREE.Vector3(); cam.layers.set(5); sun.layers.enable(5); sun.target.layers.enable(5); const col = this.r.getClearColor(new THREE.Color()), al = this.r.getClearAlpha(); this.r.setClearColor(0x2b8c8c, 0); const lampI = this.boat.lampG.intensity;
    for (const [id, P] of Object.entries(cast)) { if (id === 'kaptan') continue; const vis = P.g.visible; P.g.visible = true; P.g.updateWorldMatrix(true, true); const small = id === 'mico'; P.head.getWorldPosition(wp); P.g.getWorldQuaternion(q); f.set(0, 0, 1).applyQuaternion(q); const sc = P.g.scale.x || 1; wp.y += (small ? 0.17 : 0.17) * sc; const side = new THREE.Vector3(-f.z, 0, f.x); cam.position.copy(wp).addScaledVector(f, small ? 1.9 : 1.75 * sc).addScaledVector(side, 0.45); cam.position.y += 0.08; cam.lookAt(wp.x, wp.y - 0.02, wp.z); sun.position.copy(wp).addScaledVector(f, 3).addScaledVector(side, -2.4); sun.position.y += 3; sun.target.position.copy(wp); sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
      P.g.traverse((o) => o.layers.enable(5)); this.scene.traverseVisible(() => {}); this.r.shadowMap.needsUpdate = false; this.r.setRenderTarget(rt); this.r.clear(); this.r.render(this.scene, cam); this.r.readRenderTargetPixels(rt, 0, 0, N, N, buf); P.g.traverse((o) => o.layers.disable(5)); P.g.visible = vis;
      const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4; for (let k = 0; k < 3; k++) im.data[b + k] = 255 * Math.pow(Math.min(1, (buf[a + k] / 255) * 1.05), 1 / 2.2); im.data[b + 3] = buf[a + 3]; } g.putImageData(im, 0, 0); out[id] = c.toDataURL('image/png'); }
    this.r.setRenderTarget(null); this.r.setClearColor(col, al); sun.layers.disable(5); rt.dispose(); return out;
  }
  /** Son çizilen kareden 4:3 kesit */
  grab(w = 720) { const c = this.canvas, H = c.height * 0.82, W = Math.min(c.width * 0.78, (H * 4) / 3), h = (W * 3) / 4, o = document.createElement('canvas'); o.width = w; o.height = (w * 3) / 4; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, (c.width - W) / 2, (c.height - h) / 2, W, h, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', 0.86); }
}
