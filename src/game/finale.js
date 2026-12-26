import * as THREE from 'three';
import { U } from '../core/shared.js';
import { TEX } from '../core/textures.js';
import { clamp, damp, angDiff, lerp, smooth } from '../core/util.js';
import { LEN, at } from '../world/river.js';
import { CASTLE, MIDAS } from '../world/landmarks.js';
import { LINES } from './story.js';

const V = (s, d, y) => { const p = at(s, d); return new THREE.Vector3(p.x, y, p.z); };
export const SPLASH = 142;

/** Göğe yükselen yoğurt nehri: Yazılıkaya'dan Adalar'a, şehrin üstünden */
export class SkyRiver {
  constructor(root) {
    const c = CASTLE.p, P = (x, y, z) => new THREE.Vector3(c.x + x, y, c.z + z);
    this.curve = new THREE.CatmullRomCurve3([V(LEN - 60, 0, -0.4), V(LEN - 95, 2, 1.5), V(LEN - 150, 6, 12), V(LEN - 240, 0, 33), V(1650, 4, 55), V(1540, -8, 66), V(1430, 6, 62), P(84, 55, 34), P(66, 52, -34), P(2, 54, -68), P(-66, 57, -36), P(-84, 55, 30), V(1090, 16, 48), V(960, -14, 46), V(850, -58, 54), V(760, -70, 58), V(660, -22, 48), V(540, 10, 38), V(430, -4, 32), V(340, 4, 27), V(265, 0, 25), V(205, 0, 15), V(168, 0, 4), V(SPLASH, 0, -0.4)], false, 'centripetal');
    this.curve.arcLengthDivisions = 900; this.len = this.curve.getLength(); const N = 620, M = 10, p = [], uv = [], ix = [], hw = 9.5, a = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= N; i++) { const u = i / N; this.curve.getPointAt(u, a); this.curve.getTangentAt(u, t); n.crossVectors(t, up).normalize(); for (let k = 0; k <= M; k++) { const q = (k / M) * 2 - 1; p.push(a.x + n.x * q * hw, a.y - 0.25 + q * q * 0.9, a.z + n.z * q * hw); uv.push(u * this.len, q); } if (i) for (let k = 0; k < M; k++) { const b = (i - 1) * (M + 1) + k, d = i * (M + 1) + k; ix.push(b, b + 1, d, b + 1, d + 1, d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.u = { uTime: U.uTime, tN: { value: TEX.noise }, uHead: { value: 0 }, uTail: { value: -200 }, uBoatS: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; uniform float uTime; void main(){ vU = uv; vec3 p = position; p.y += sin(uv.x * .12 - uTime * 1.6) * .22 + sin(uv.x * .31 + uv.y * 2. + uTime * 2.1) * .10; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: `varying vec2 vU; uniform float uTime, uHead, uTail, uBoatS; uniform sampler2D tN; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 q = vec2(vU.x * .021 - uTime * .05, vU.y * .34); float a = texture2D(tN, q).r, b = texture2D(tN, q * vec2(2.7, 1.9) + a * .35 + uTime * .02).g; float e = 1. - abs(vU.y); float edge = smoothstep(0., .55, e + (b - .5) * .55); float sw = smoothstep(.32, .72, a * .55 + b * .55);
        vec3 neb = mix(vec3(.10, .15, .52), vec3(.36, .20, .60), smoothstep(.38, .68, b)); neb = mix(neb, vec3(1.15, .66, .34), smoothstep(.55, .8, a) * .75); float cr = smoothstep(.50, .80, a * .5 + b * .5) * smoothstep(1., .35, abs(vU.y)); vec3 milk = mix(neb, vec3(1.08, 1.02, .93), cr); vec2 g = vec2(vU.x * 2.2, vU.y * 13.); vec2 c = floor(g); vec2 f = fract(g) - .5; float r = h(c); float st = step(.86, r) * smoothstep(.24, 0., length(f - (vec2(h(c + 3.), h(c + 7.)) - .5) * .5)) * (.55 + .45 * sin(uTime * (2. + r * 9.) + r * 60.)); float wake = exp(-abs(abs(vU.y) - clamp((uBoatS - vU.x) * .016, 0., .8)) * 16.) * step(vU.x, uBoatS) * exp(-(uBoatS - vU.x) * .025);
        float rim = smoothstep(.0, .16, e) * (1. - smoothstep(.16, .42, e)); vec3 col = milk * (.55 + .55 * sw) + rim * vec3(.35, .5, 1.1) * .6 + st * vec3(1.8, 1.7, 2.2) * 2. + wake * vec3(.8, .85, 1.) * .8; float al = edge * mix(.55, .94, sw); al *= smoothstep(uHead, uHead - 60., vU.x) * smoothstep(uTail, uTail + 80., vU.x); float hd = smoothstep(uHead - 34., uHead - 4., vU.x) * smoothstep(uHead + 1., uHead - 6., vU.x); col += hd * vec3(.9, 1.1, 2.) * 2.; if (al < .004) discard; gl_FragColor = vec4(col, al); }` }));
    this.mesh.renderOrder = 55; this.mesh.frustumCulled = false; this.mesh.visible = false; root.add(this.mesh);
    // akıntıdan dökülen yıldız tozu
    const K = 2600, dp = new Float32Array(K * 3), da = new Float32Array(K * 3); for (let i = 0; i < K; i++) { const u = Math.random(); this.curve.getPointAt(u, a); this.curve.getTangentAt(u, t); n.crossVectors(t, up).normalize(); const q = (Math.random() * 2 - 1) * hw * 1.05; dp.set([a.x + n.x * q, a.y, a.z + n.z * q], i * 3); da.set([u * this.len, Math.random(), 0.5 + Math.random()], i * 3); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aD', new THREE.BufferAttribute(da, 3)); this.du = { ...this.u, uPx: { value: 900 } };
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: this.du, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 aD; uniform float uTime, uHead, uTail, uPx; varying float vA; void main(){ float t = fract(uTime * .13 * aD.z + aD.y); vec3 p = position; p.y += 1.2 - t * 17.; p.x += sin(uTime + aD.y * 40.) * 1.2; float on = step(aD.x, uHead) * step(uTail, aD.x); vA = on * smoothstep(0., .08, t) * (1. - t) * (.6 + .4 * sin(uTime * 7. + aD.y * 90.)); vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = vA > 0. ? clamp(aD.z * .32 * uPx / max(-mv.z, 1.), 1., 16.) : 0.; }', fragmentShader: 'varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., r); gl_FragColor = vec4(vec3(1.5, 1.6, 2.3) * a * a * vA * 1.6, 1.); }' }));
    this.dust.frustumCulled = false; this.dust.visible = false; this.dust.renderOrder = 56; root.add(this.dust);
  }
}

/** Finalin sahne sırası: maya → "Tuttu!" → uçuş → Adalar'a iniş */
export class Finale {
  constructor(G) { this.G = G; this.on = false; this.t = 0; this.ph = ''; }
  start() {
    const { G } = this, { e } = G; this.on = true; this.ph = 'talk'; this.t = 0; if (!this.river) this.river = new SkyRiver(e.root); e.boat.v = 0; G.mode = 'finale'; G.ui.goal('', ''); G.ui.show('river', false); G.say(LINES.finale, () => { this.ph = 'drop'; this.t = 0; }); this.a0 = e.boat.a; this.camA = e.boat.a + 0.9; this.camT = new THREE.Vector3().copy(e.cam.position); if (!this.blob) { this.blob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.4) })); this.blob.visible = false; e.scene.add(this.blob); }
  }
  update(dt) {
    const { G } = this, { e, ui, au } = G, b = e.boat, u = U.uYog.value; this.t += dt; const t = this.t, H = b.cast.hoca;
    MIDAS.fire && (MIDAS.fire.value = damp(MIDAS.fire.value, 1, 1, dt));
    if (this.ph === 'talk') { b.v = damp(b.v, 0, 1, dt); this.orbit(dt, 7.5, 3.0, 0.05); }
    else if (this.ph === 'drop') {
      ui.show('goal', false); H.armR.rotation.x = -2.2 + Math.sin(Math.min(t, 1.2) * 2.6) * 1.0; H.talkT = 0; const k = clamp((t - 0.7) / 1.1); const p0 = new THREE.Vector3(2.4, 1.6, 0.4).applyMatrix4(b.g.matrixWorld), p1 = new THREE.Vector3(2.4, 0, 3.1).applyMatrix4(b.g.matrixWorld); p1.y = 0; this.blob.visible = k > 0 && k < 1; this.blob.position.lerpVectors(p0, p1, k); this.blob.position.y += Math.sin(k * Math.PI) * 1.1;
      if (k >= 1 && !this.hit) { this.hit = 1; e.water.drop(p1.x, p1.z, 0.5, -0.4, 0.8); au.tone(420, 160, 0.16, 0.25); this.p1 = p1.clone(); } this.orbit(dt, 5.4, 2.0, 0.03);
      if (t > 4.6) { this.ph = 'tut'; this.t = 0; au.magic(); u.set(this.p1.x, this.p1.z, 0, 1); }
    } else if (this.ph === 'tut') {
      u.z = 2 + 13 * t + 9 * t * t; e.sky.u.uMilk.value = damp(e.sky.u.uMilk.value, 1, 0.6, dt); const tgt = at(b.s).ry + Math.PI; b.a += angDiff(b.a, tgt) * (1 - Math.exp(-dt * smooth(0.5, 3, t) * 1.4)); const m = at(LEN - 60); b.x = damp(b.x, m.x, 0.7 * smooth(1, 3, t), dt); b.z = damp(b.z, m.z, 0.7 * smooth(1, 3, t), dt);
      if (Math.random() < 0.9) { const a = Math.random() * 6.28, r = 3 + Math.random() * 14; e.water.drop(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r, 0.8, 0.09, 0); } if (t > 1.5 && !this.big) { this.big = 1; ui.show('big', true); ui.el.big.classList.add('go'); au.boom(1.2); G.shake = 1; for (const k of Object.keys(b.cast)) b.cast[k].waveT = 5; for (let i = 0; i < 6; i++) { const p = at(LEN - 40, -40 + i * 16); setTimeout(() => { e.life.fw.burst(p.x, 34 + Math.random() * 14, p.z, 20); au.boom(0.5); }, 400 + i * 260); } setTimeout(() => ui.show('big', false), 3700); }
      this.orbit(dt, 11 + t * 1.2, 4 + t * 0.7, 0.16); if (t > 5.6) { this.ph = 'sky'; this.t = 0; this.d = 0; this.v = 2; this.li = 0; this.river.mesh.visible = this.river.dust.visible = true; ui.el.bars.classList.add('on'); this.yaw = 0; this.pit = 0; }
    } else if (this.ph === 'sky') this.fly(dt);
    G.fin = damp(G.fin, this.ph === 'talk' ? 0.25 : this.ph === 'drop' ? 0.1 : 1, this.ph === 'drop' ? 3 : 0.8, dt);
  }
  orbit(dt, r, h, w) { const { cam, boat: b } = this.G.e; this.camA += w * dt; const p = new THREE.Vector3(b.x + Math.cos(this.camA) * r, h, b.z - Math.sin(this.camA) * r); this.camT.lerp(p, 1 - Math.exp(-dt * 1.8)); cam.position.copy(this.camT); this.G.look(new THREE.Vector3(b.x, 1.5, b.z), dt, 4); this.G.fov(48, dt); this.G.e.post.dof.focus = cam.position.distanceTo(new THREE.Vector3(b.x, 1.5, b.z)); }
  fly(dt) {
    const { G } = this, { e, ui, au } = G, b = e.boat, R = this.river, L = R.len, t = this.t, inp = G.inp; const sp = 21.5 * (1 + 0.25 * (inp.t || 0)) * (inp.boost ? 1.25 : 1); this.v = damp(this.v, this.d > L - 90 ? 25 : sp, 0.8, dt); this.d += this.v * dt; const k = clamp(this.d / L, 0, 0.9999), p = R.curve.getPointAt(k), q = R.curve.getTangentAt(k), q2 = R.curve.getTangentAt(clamp(k + 14 / L, 0, 0.9999)); this.off = damp(this.off || 0, (inp.r || 0) * 4.5, 1.6, dt); const nx = -q.z, nz = q.x, nl = Math.hypot(nx, nz);
    b.x = p.x + (nx / nl) * this.off; b.z = p.z + (nz / nl) * this.off; b.y = p.y + 0.35; b.a += angDiff(b.a, Math.atan2(-q.z, q.x)) * (1 - Math.exp(-dt * 5)); b.rud = damp(b.rud, clamp(-angDiff(Math.atan2(-q.z, q.x), Math.atan2(-q2.z, q2.x)) * 3 + (inp.r || 0) * 0.5, -1, 1), 2, dt); b.v = this.v * 0.6; b.pitchT = q.y * 0.75; b.s = lerp(b.s, e.q(b.x, b.z).s, 1);
    R.u.uHead.value = this.d + 60 + 120 * smooth(0, 5, t); R.u.uTail.value = this.d - 210; R.u.uBoatS.value = this.d - 2; R.du.uPx.value = e.canvas.height; U.uYog.value.w = 1 - smooth(5, 14, t); U.uYog.value.z += dt * 40; e.sky.u.uMilk.value = damp(e.sky.u.uMilk.value, 1, 0.5, dt); G.ev.lanterns = 1;
    // kamera: arkadan, arada yana süzülen
    this.yaw = damp(this.yaw, Math.sin(t * 0.16) * 0.75, 0.8, dt); G.oy += -inp.dx * 0.004; G.op = clamp(G.op + inp.dy * 0.003, -0.5, 0.9); if (!G.input.drag) { G.oy = damp(G.oy, 0, 0.6, dt); G.op = damp(G.op, 0, 0.6, dt); } const a = b.a + Math.PI + this.yaw + G.oy, r = 14.5, pi = 0.33 + G.op + 0.08 * Math.sin(t * 0.21); const c = new THREE.Vector3(b.x + Math.cos(a) * Math.cos(pi) * r, b.y + Math.sin(pi) * r, b.z - Math.sin(a) * Math.cos(pi) * r); if (c.y < 1.2) c.y = 1.2; const cp = e.cam.position; cp.lerp(c, 1 - Math.exp(-dt * 3.2)); const f = new THREE.Vector3(b.x + q.x * 9, b.y + 1.0 + q.y * 5, b.z + q.z * 9); G.look(f, dt, 5); G.fov(60, dt); e.post.dof.focus = cp.distanceTo(new THREE.Vector3(b.x, b.y + 1, b.z));
    while (this.li < LINES.sky.length && t > LINES.sky[this.li][0]) { const [, w, s] = LINES.sky[this.li++]; if (w === 'mico' || w === 'hoca' || w === 'elif' || b.aboard.has(w)) G.say([[w, s]]); }
    const cd = Math.hypot(b.x - CASTLE.p.x, b.z - CASTLE.p.z); this.ft = (this.ft || 0) - dt; if (this.ft < 0 && (cd < 240 || this.d > L - 330)) { this.ft = 0.32 + Math.random() * 0.4; const c2 = cd < 240 ? CASTLE.p : V(290, 0, 0); e.life.fw.burst(c2.x + (Math.random() - 0.5) * 70, 58 + Math.random() * 34, c2.z + (Math.random() - 0.5) * 70, 18 + Math.random() * 16); au.boom(0.45); }
    if (this.d >= L - 1) { this.on = false; b.y = 0; b.pitchT = 0; b.v = 11; b.vs = 0; b.a = at(SPLASH).ry + Math.PI; const F = e.q(b.x, b.z); b.s = F.s; b.d = F.d; for (let i = 0; i < 34; i++) { const a2 = Math.random() * 6.28, r2 = Math.random() * 6; e.water.drop(b.x + Math.cos(a2) * r2, b.z + Math.sin(a2) * r2, 1.3, 0.35 * (Math.random() - 0.4), 1.0); } au.splash(1); G.shake = 1.2; b.shake = 1; ui.el.bars.classList.remove('on'); R.mesh.visible = R.dust.visible = false; G.home(); }
  }
}
