import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, GLSL_SKY, GLSL_FOG } from './shared.js';
import { TEX } from './textures.js';
import { at, LEN } from '../world/river.js';

const SIM = 448, SPAN = 84; // dalga simülasyonu: teknenin çevresinde kayan pencere
const MAXD = 28;

export class Water {
  constructor(renderer, scene, sky) {
    this.r = renderer; this.scene = scene; this.sky = sky;
    this.reflScale = 0.5; this.reflOn = true; this.every = 1; this.frame = 0;
    this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 0 });
    this.rcam = new THREE.PerspectiveCamera(); this.rcam.layers.set(0);
    this.texM = new THREE.Matrix4();
    // --- dalga simülasyonu
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.simA = new THREE.WebGLRenderTarget(SIM, SIM, o); this.simB = this.simA.clone();
    this.center = new THREE.Vector2(1e6, 0); this.drops = []; this.acc = 0;
    this.simMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { t: { value: null }, uOff: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector2() }, uD: { value: Array.from({ length: MAXD }, () => new THREE.Vector4()) }, uF: { value: new Float32Array(MAXD) }, uN: { value: 0 }, uTime: U.uTime },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 uOff, uC; uniform vec4 uD[${MAXD}]; uniform float uF[${MAXD}]; uniform int uN; uniform float uTime;
        void main(){ vec2 u = vUv + uOff; float e = 1. / ${SIM}.; vec4 c = texture2D(t, u);
          float a = texture2D(t, u + vec2(e, 0.)).r + texture2D(t, u - vec2(e, 0.)).r + texture2D(t, u + vec2(0., e)).r + texture2D(t, u - vec2(0., e)).r;
          float h = (c.r + (c.r - c.g) * .992 + (a * .25 - c.r) * .52 - c.r * .0035);
          float f = max(c.b * .9875 - .0009, 0.); f = mix(f, (texture2D(t, u + vec2(e, e)).b + texture2D(t, u - vec2(e, e)).b) * .5, .12);
          vec2 w = uC + (vUv - .5) * ${SPAN}.;
          for (int i = 0; i < ${MAXD}; i++) { if (i >= uN) break; vec2 d = w - uD[i].xy; float g = exp(-dot(d, d) / (uD[i].z * uD[i].z)); h += g * uD[i].w; f += g * uF[i]; }
          vec2 q = abs(u - .5); float ed = smoothstep(.5, .46, max(q.x, q.y)); float hp = c.r;
          gl_FragColor = vec4(clamp(h * .9985, -1.5, 1.5) * ed, hp * ed, min(f, 1.05) * ed, 1.); }`,
    });
    this.q = new FullScreenQuad(this.simMat);
    // --- yüzey
    this.u = {
      ...U, tRefl: { value: this.rt.texture }, uTexM: { value: this.texM }, tN: { value: TEX.water }, tNoise: { value: TEX.noise }, tSim: { value: this.simA.texture }, uSimC: { value: this.center },
      uReflOn: { value: 1 }, uShadowMap: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: false,
      vertexShader: `attribute vec4 aFlow; varying vec3 vW; varying vec4 vF; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vF = aFlow; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; precision highp sampler2DShadow;
        varying vec3 vW; varying vec4 vF; // s, d, yarıGenişlik, açı
        uniform sampler2D tRefl, tN, tNoise, tSim; uniform mat4 uTexM, uShadowM; uniform vec2 uSimC; uniform float uTime, uNight, uReflOn, uShadowOn; uniform vec3 uKeyDir, uKeyCol, uAmb; uniform vec4 uYog; uniform sampler2DShadow uShadowMap;
        ${GLSL_SKY}${GLSL_FOG}
        void main(){
          vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
          float ca = cos(vF.w), sa = sin(vF.w); vec2 T = vec2(ca, -sa), Nn = vec2(sa, ca);
          vec2 r = vec2(vF.x - uTime * .55, vF.y);
          float mid = 1. - smoothstep(vF.z * .55, vF.z, abs(vF.y));
          vec3 n1 = texture2D(tN, r * .055).xyz * 2. - 1., n2 = texture2D(tN, (r * mat2(.8, .6, -.6, .8) + vec2(uTime * .22, uTime * .35)) * .135).xyz * 2. - 1., n3 = texture2D(tN, (r + vec2(-uTime * .4, uTime * .18)) * .41).xyz * 2. - 1.;
          float ruf = texture2D(tNoise, r * .007 + uTime * .002).r;
          vec2 nr = n1.xy * .55 + n2.xy * .55 + n3.xy * .35 * smoothstep(90., 10., dist);
          nr *= .30 * mix(.45, 1.35, smoothstep(.35, .65, ruf)) * mix(1., .35, smoothstep(60., 420., dist));
          vec2 g = T * nr.x + Nn * nr.y;
          // dalga simülasyonu
          float foam = 0., simH = 0.; vec2 su = (vW.xz - uSimC) / ${SPAN}. + .5; vec2 se = abs(su - .5);
          if (max(se.x, se.y) < .485) { float e = 1. / ${SIM}.; vec4 c = texture2D(tSim, su); float hx = texture2D(tSim, su + vec2(e, 0.)).r - texture2D(tSim, su - vec2(e, 0.)).r, hz = texture2D(tSim, su + vec2(0., e)).r - texture2D(tSim, su - vec2(0., e)).r;
            float k = smoothstep(.485, .42, max(se.x, se.y)); vec2 ws = vec2(-hx, -hz) * 2.4; g += ws / (1. + length(ws) * 1.1) * k; foam = c.b * k; simH = c.r * k; }
          // yoğurt!
          float yd = distance(vW.xz, uYog.xy); float edgeN = texture2D(tNoise, vW.xz * .02).r * 14.; float yog = uYog.w * (1. - smoothstep(uYog.z - 9., uYog.z, yd + edgeN));
          g *= mix(1., .42, yog);
          vec3 N = normalize(vec3(g.x, 1., g.y));
          float nv = max(dot(N, V), 0.02); float F = .02 + .98 * pow(1. - nv, 5.); F = mix(F, F * .55 + .02, yog);
          // yansıma
          vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 refl = skyBase(R);
          if (uReflOn > .5) { vec4 p = uTexM * vec4(vW.x, 0., vW.z, 1.); vec2 uv = p.xy / p.w; vec2 off = g * vec2(.55, .9) / (1. + dist * .018); vec2 o2 = off * vec2(1., 1.);
            float st = .010 + .012 * uNight; refl = texture2D(tRefl, clamp(uv + o2, .002, .998)).rgb * .4 + texture2D(tRefl, clamp(uv + o2 + vec2(0., st), .002, .998)).rgb * .3 + texture2D(tRefl, clamp(uv + o2 - vec2(0., st), .002, .998)).rgb * .3; }
          // gölge
          float sh = 1.; if (uShadowOn > .5) { vec4 sc = uShadowM * vec4(vW + vec3(g.x, 0., g.y) * .8, 1.); vec3 s3 = sc.xyz / sc.w; if (all(greaterThan(s3, vec3(0.))) && all(lessThan(s3, vec3(1.)))) sh = texture(uShadowMap, vec3(s3.xy, s3.z - .0006)); }
          // su gövdesi: Porsuk yeşili
          float edge = vF.z - abs(vF.y); float dep = clamp(edge / 7., 0., 1.);
          vec3 body = mix(vec3(.190, .235, .105), vec3(.044, .150, .112), dep); body *= .8 + .4 * texture2D(tNoise, r * .02).r;
          vec3 light = uAmb * 1.15 + uKeyCol * max(uKeyDir.y, 0.) * .32 * mix(.35, 1., sh);
          float sss = pow(max(dot(-V, uKeyDir), 0.), 3.) * .35; vec3 col = body * (light + uKeyCol * sss * sh * .25) + vec3(.05, .13, .08) * max(simH, 0.) * light;
          // yoğurt gövdesi
          if (yog > .001) { vec2 yuv = vW.xz * .035; vec2 wv = vec2(texture2D(tNoise, yuv + uTime * .006).r, texture2D(tNoise, yuv * 1.3 - uTime * .005).g); float sw = texture2D(tNoise, yuv * .8 + wv * .5).r; float swr = smoothstep(.35, .7, sw);
            vec3 y = mix(vec3(.88, .855, .80), vec3(1., .98, .935), swr); y *= .82 + .18 * clamp(1. + (g.x * uKeyDir.x + g.y * uKeyDir.z) * 5., 0., 1.6);
            vec3 yc = y * (light * 1.1 + vec3(.30, .30, .34) * uNight * (.82 + .28 * swr)) + vec3(.55, .66, 1.) * uNight * .10 * pow(swr, 3.);
            float front = smoothstep(uYog.z - 16., uYog.z - 3., yd + edgeN); yc += vec3(1., .86, .55) * front * 1.4 * uYog.w; col = mix(col, yc, yog); }
          col = mix(col, refl, F);
          // güneş/ay parıltısı
          vec3 H = normalize(V + uKeyDir); float nh = max(dot(N, H), 0.); float a2 = mix(.0022, .02, yog); float dn = nh * nh * (a2 - 1.) + 1.; float D = a2 / (3.1416 * dn * dn); col += uKeyCol * min(D * F * .24, 14.) * sh;
          // köpük
          float nz = texture2D(tNoise, vW.xz * .32 + uTime * .02).g * .6 + texture2D(tNoise, vW.xz * .9 - uTime * .03).r * .55;
          float lace = smoothstep(.34, .80, nz * .75 + .25 * texture2D(tNoise, vW.xz * .16 - uTime * .01).b + .04); float fm = smoothstep(0., .30, foam * 1.12 - (1.02 - lace * .92)); col = mix(col, col * 1.25 + vec3(.05, .11, .10) * light, clamp(foam * .55, 0., .5) * (1. - yog)); float shore = smoothstep(.55, .05, edge + (nz - .5) * .7 + sin(uTime * .8 + vF.x * .3) * .08) * .55 * step(-.3, edge);
          fm = max(fm * .85, shore * smoothstep(.4, .75, nz)); vec3 fc = vec3(.92, .95, .93) * (uAmb * 1.1 + uKeyCol * max(uKeyDir.y, .08) * .32 * sh); col = mix(col, fc, fm * .85 * (1. - yog * .6));
          gl_FragColor = vec4(applyFog(col, vW), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(this.strip(), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.layers.set(1);
    scene.add(this.mesh);
  }

  strip() {
    const P = [], F = [], I = [], m = 10, st = 3; let n = 0;
    for (let s = -6; s <= LEN + 72; s += st) {
      const p = at(s); const over = s > LEN ? s - LEN : s < 0 ? s : 0; const hw = p.w / 2 + 4; const ey = s > LEN ? Math.max(4, Math.sqrt(Math.max(0, hw * hw - over * over))) : hw;
      for (let k = 0; k <= m; k++) { const d = (k / m * 2 - 1) * ey; P.push(p.x + p.tx * over + p.nx * d, 0, p.z + p.tz * over + p.nz * d); const eff = over > 0 ? Math.hypot(d, over) * Math.sign(d || 1) : d; F.push(s, eff, p.w / 2, p.ry); }
      if (n) for (let k = 0; k < m; k++) { const a = (n - 1) * (m + 1) + k, b = n * (m + 1) + k; I.push(a, a + 1, b, a + 1, b + 1, b); }
      n++;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(F, 4)); g.setIndex(I); return g;
  }

  /** x,z,yarıçap,kuvvet,köpük */
  drop(x, z, r, k, foam = 0) { if (this.drops.length < 90) this.drops.push([x, z, r, k, foam]); }

  simulate(dt, fx, fz) {
    this.acc = Math.min(this.acc + dt, 0.05); const cell = SPAN / SIM, step = 1 / 60;
    let first = true;
    while (this.acc >= step * 0.98) {
      this.acc -= step; const u = this.simMat.uniforms, nx = Math.round(fx / cell) * cell, nz = Math.round(fz / cell) * cell;
      u.uOff.value.set((nx - this.center.x) / SPAN, (nz - this.center.y) / SPAN); if (Math.abs(u.uOff.value.x) > 1 || Math.abs(u.uOff.value.y) > 1) u.uOff.value.set(2, 2);
      this.center.set(nx, nz); u.uC.value.copy(this.center);
      const list = first ? this.drops.splice(0, MAXD) : []; first = false;
      list.forEach((d, i) => { u.uD.value[i].set(d[0], d[1], d[2], d[3]); u.uF.value[i] = d[4]; }); u.uN.value = list.length;
      u.t.value = this.simA.texture; this.r.setRenderTarget(this.simB); this.q.render(this.r);
      [this.simA, this.simB] = [this.simB, this.simA];
    }
    this.u.tSim.value = this.simA.texture; this.r.setRenderTarget(null);
  }

  setSize(w, h) { const k = this.reflScale; const W = Math.max(64, Math.round(w * k)), H = Math.max(64, Math.round(h * k)); if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H); }

  reflect(camera) {
    this.u.uReflOn.value = this.reflOn ? 1 : 0; if (!this.reflOn) return;
    if (this.frame++ % this.every) return;
    const c = this.rcam, pos = camera.getWorldPosition(new THREE.Vector3()), dir = camera.getWorldDirection(new THREE.Vector3());
    c.position.set(pos.x, -pos.y, pos.z); c.up.set(0, 1, 0).applyQuaternion(camera.quaternion); c.up.y *= -1; c.up.negate();
    c.lookAt(pos.x + dir.x, -pos.y - dir.y, pos.z + dir.z);
    c.near = camera.near; c.far = this.far || 900; c.fov = camera.fov; c.aspect = camera.aspect; c.zoom = camera.zoom; c.updateMatrixWorld(); c.updateProjectionMatrix();
    this.texM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); this.texM.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // eğik yakın düzlem (su altını kırpar)
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.02).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1 - 0.003; e[14] = cp.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const r = this.r, sm = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    this.sky.dome.position.copy(c.position); this.sky.dome.updateMatrixWorld();
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c); r.setRenderTarget(null);
    r.shadowMap.needsUpdate = sm;
  }

  bindShadow(light) { const s = light.shadow, on = !!(s.map && s.map.depthTexture); this.u.uShadowOn.value = on ? 1 : 0; if (on) { this.u.uShadowMap.value = s.map.depthTexture; this.u.uShadowM.value.copy(s.matrix); } }
}
