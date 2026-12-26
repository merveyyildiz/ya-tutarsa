import * as THREE from 'three';
import { U, GLSL_SKY } from './shared.js';
import { TEX } from './textures.js';
import { clamp, lerp, smooth } from './util.js';

/* Günün saatleri: öğleden sonra → altın saat → gün batımı → mavi saat → gece */
const K = [
  // saat, güneş yüksekliği°, güneş azimutu°, zenit, ufuk, parıltı, güneş rengi, şiddet, çevre, sis, pozlama, bulutAydınlık, bulutKoyu
  { h: 15.0, el: 44, az: 100, z: [.13, .31, .70], o: [.56, .75, .92], g: [.75, .70, .55], s: [1, .94, .82], i: 4.6, env: .95, fog: .00095, ex: 1.30, cl: [1.25, 1.22, 1.18], cd: [.52, .60, .72] },
  { h: 17.2, el: 22, az: 72, z: [.13, .27, .60], o: [.80, .74, .66], g: [1.2, .85, .48], s: [1, .80, .54], i: 4.8, env: .92, fog: .00115, ex: 1.30, cl: [1.45, 1.20, .92], cd: [.52, .50, .60] },
  { h: 18.4, el: 9, az: 50, z: [.12, .21, .50], o: [1.00, .64, .42], g: [1.7, .85, .34], s: [1, .60, .28], i: 4.4, env: .88, fog: .0014, ex: 1.30, cl: [1.75, 1.02, .60], cd: [.50, .36, .46] },
  { h: 19.2, el: 1.8, az: 40, z: [.095, .13, .36], o: [.95, .43, .28], g: [2.1, .66, .22], s: [1, .42, .16], i: 2.6, env: .85, fog: .0015, ex: 1.42, cl: [1.9, .72, .42], cd: [.34, .22, .36] },
  { h: 19.8, el: -5, az: 36, z: [.040, .065, .205], o: [.40, .22, .30], g: [1.0, .30, .20], s: [1, .35, .14], i: 0, env: .95, fog: .0014, ex: 1.95, cl: [.62, .26, .30], cd: [.12, .10, .20] },
  { h: 20.6, el: -11, az: 32, z: [.013, .028, .098], o: [.075, .095, .20], g: [.20, .08, .11], s: [1, .3, .1], i: 0, env: 1.15, fog: .0012, ex: 2.65, cl: [.10, .11, .20], cd: [.035, .045, .10] },
  { h: 22.0, el: -30, az: 25, z: [.0055, .0125, .044], o: [.026, .046, .105], g: [.02, .02, .04], s: [1, .3, .1], i: 0, env: 1.35, fog: .0010, ex: 3.0, cl: [.055, .070, .125], cd: [.015, .022, .050] },
];
const mixA = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export class Sky {
  constructor(renderer, scene) {
    this.renderer = renderer; this.scene = scene;
    this.hour = 15.4; this.exposure = 1; this.moon = new THREE.Vector3(0.25, 0.42, -0.86).normalize();
    this.sun = new THREE.DirectionalLight(0xffffff, 4);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.00035; this.sun.shadow.normalBias = 0.06; this.sun.shadow.radius = 2.2;
    this.shadowSpan = 85;
    scene.add(this.sun, this.sun.target);
    this.u = {
      ...U, uNoise: { value: TEX.noise }, uCloudL: { value: new THREE.Color() }, uCloudD: { value: new THREE.Color() },
      uMoon: { value: this.moon }, uStars: { value: 0 }, uSunVis: { value: 1 }, uSunCol: { value: new THREE.Color() }, uMilk: { value: 0 }, uConst: { value: 0 }, uEnvMode: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.u,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
        varying vec3 vD; uniform float uTime, uStars, uSunVis, uMilk, uNight, uEnvMode; uniform sampler2D uNoise; uniform vec3 uCloudL, uCloudD, uMoon, uSunCol;
        ${GLSL_SKY}
        float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        vec3 h33(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
        float stars(vec3 d, float s, float th){ vec3 p = d * s, i = floor(p), f = fract(p) - .5; vec3 r = h33(i); vec3 o = (r - .5) * .6; float b = step(th, h31(i + 9.1));
          float tw = .65 + .35 * sin(uTime * (1.5 + r.x * 3.) + r.y * 40.); return b * tw * smoothstep(.13 * (0.5 + r.z), 0., length(f - o)); }
        void main(){
          vec3 d = normalize(vD);
          vec3 c = skyBase(d);
          float up = smoothstep(-.02, .12, d.y);
          // yıldızlar ve Samanyolu
          if (uStars > .01) {
            vec3 ax = normalize(vec3(.35, .55, .76));
            vec3 t1 = normalize(cross(ax, vec3(0., 0., 1.))), t2 = cross(ax, t1); float band = dot(d, ax); float an = atan(dot(d, t2), dot(d, t1)) / 6.2831853;
            float n = textureLod(uNoise, vec2(an * 4., band * .72), 0.).r, n2 = textureLod(uNoise, vec2(an * 9., band * 1.7 + .3), 0.).g;
            float mw = exp(-band * band * 13.) * smoothstep(.22, .85, n * .7 + n2 * .5);
            float dust = smoothstep(.45, .75, n2) * exp(-band * band * 60.);
            vec3 mwc = mix(vec3(.30, .36, .62), vec3(.95, .78, .66), n) * mw * (1. - .6 * dust);
            c += (mwc * (.085 + uMilk * .26) + vec3(.9, .95, 1.1) * (stars(d, 110., .93) * 1.0 + stars(d, 210., .955 - mw * .10) * .55 + stars(d, 46., .975) * 2.6)) * uStars * up;
          }
          // güneş diski
          float sd = dot(d, uSunDir);
          if (uEnvMode < .5) c += uSunCol * uSunVis * (smoothstep(.99985, .99995, sd) * 60. + pow(max(sd, 0.), 900.) * 2.5);
          // ay: "aya bak, çibörek gibi"
          vec3 mr = normalize(cross(uMoon, vec3(0., 1., 0.))), mu = cross(mr, uMoon);
          vec2 mp = vec2(dot(d, mr), dot(d, mu)) / .034; float md = length(mp);
          if (dot(d, uMoon) > 0. && uStars > .01) {
            float disc = smoothstep(1., .96, md);
            float ph = smoothstep(-.12, .16, mp.x * .8 + mp.y * .45 + .12 * sqrt(max(0., 1. - md * md)));
            float cr = texture2D(uNoise, mp * .16 + .3).r * .8 + .45 * texture2D(uNoise, mp * .3 + .1).g;
            c = mix(c, vec3(1.0, .94, .80) * (.55 + .75 * cr) * (1.9 * ph + .03), disc * uStars);
            c += vec3(.55, .62, .85) * (.05 / (1. + md * md * .35) + .012 / (1. + md * .3)) * uStars * (1. - disc);
          }
          // bulutlar
          if (d.y > .005) {
            vec2 uv = d.xz / (d.y + .16) * .085 + vec2(uTime * .0011, uTime * .0004);
            float a = texture2D(uNoise, uv).r, b = texture2D(uNoise, uv * 3.1 + .2).g, w = texture2D(uNoise, uv * 1.7).b;
            float den = a * .72 + b * .34 - w * .10;
            float cov = smoothstep(.47, .74, den);
            vec2 sdv = normalize(uSunDir.xz + 1e-4) * .018;
            float a2 = texture2D(uNoise, uv + sdv).r * .72 + texture2D(uNoise, (uv + sdv) * 3.1 + .2).g * .34 - w * .10;
            float lit = clamp(.55 + (den - a2) * 4.5, 0., 1.);
            float sil = pow(max(sd, 0.), 8.) * (1. - cov) * 1.3;
            vec3 cc = mix(uCloudD, uCloudL, lit * .85 + sil);
            c = mix(c, cc, cov * smoothstep(.01, .20, d.y) * mix(.82, .5, uNight));
            // ince sirüs
            float ci = smoothstep(.52, .8, texture2D(uNoise, d.xz / (d.y + .3) * vec2(.09, .38) + .4).r);
            c = mix(c, uCloudL, ci * .22 * smoothstep(.08, .4, d.y) * (1. - uNight));
          }
          if (d.y < 0.) c = mix(c, uHorizon * .55, smoothstep(0., -.25, d.y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat);
    this.dome.frustumCulled = false; this.dome.renderOrder = 50;
    scene.add(this.dome);
    this.envScene = new THREE.Scene();
    this.envDome = new THREE.Mesh(this.dome.geometry, mat); this.envDome.frustumCulled = false;
    this.envScene.add(this.envDome);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = null; this.envHour = -1; this.shadowSnap = new THREE.Vector3();
  }

  setHour(h) {
    this.hour = h;
    let i = 0; while (i < K.length - 2 && h > K[i + 1].h) i++;
    const a = K[i], b = K[i + 1], t = clamp((h - a.h) / (b.h - a.h));
    const el = lerp(a.el, b.el, t) * Math.PI / 180, az = lerp(a.az, b.az, t) * Math.PI / 180;
    U.uSunDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    U.uZenith.value.setRGB(...mixA(a.z, b.z, t)); U.uHorizon.value.setRGB(...mixA(a.o, b.o, t)); U.uGlow.value.setRGB(...mixA(a.g, b.g, t));
    U.uFog.value.set(lerp(a.fog, b.fog, t), 0.014, 0, 0);
    this.exposure = lerp(a.ex, b.ex, t);
    const night = smooth(19.05, 20.1, h), inten = lerp(a.i, b.i, t) * smooth(-1.5, 1.2, lerp(a.el, b.el, t));
    U.uNight.value = night; U.uLampOn.value = smooth(18.7, 19.5, h) * 1.0;
    const moonI = 1.15 * smooth(19.7, 20.8, h);
    const useMoon = inten < 0.02;
    U.uKeyDir.value.copy(useMoon ? this.moon : U.uSunDir.value);
    this.sun.color.setRGB(...(useMoon ? [.52, .68, 1] : mixA(a.s, b.s, t)));
    this.sun.intensity = useMoon ? moonI : inten;
    U.uKeyCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity);
    U.uAmb.value.copy(U.uZenith.value).lerp(U.uHorizon.value, 0.45);
    this.scene.environmentIntensity = lerp(a.env, b.env, t);
    this.u.uCloudL.value.setRGB(...mixA(a.cl, b.cl, t)); this.u.uCloudD.value.setRGB(...mixA(a.cd, b.cd, t));
    this.u.uStars.value = smooth(19.5, 20.7, h);
    this.u.uSunCol.value.setRGB(...mixA(a.s, b.s, t)); this.u.uSunVis.value = smooth(-2, 0.5, lerp(a.el, b.el, t));
    this.warm = smooth(16.5, 18.6, h) * (1 - smooth(19.3, 20.2, h));
    if (Math.abs(h - this.envHour) > 0.09) this.updateEnv();
  }

  updateEnv() {
    this.envHour = this.hour;
    this.u.uEnvMode.value = 1;
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 100);
    this.u.uEnvMode.value = 0;
    this.scene.environment = rt.texture;
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
  }

  /** Gölge haritasını odak noktasının çevresinde, teksele kilitli kaydırır. */
  follow(focus, span = this.shadowSpan) {
    const s = this.sun, cam = s.shadow.camera, size = s.shadow.mapSize.x;
    if (cam.right !== span) { cam.left = -span; cam.right = span; cam.top = span; cam.bottom = -span; cam.near = 1; cam.far = 520; cam.updateProjectionMatrix(); }
    const dir = U.uKeyDir.value, tx = (span * 2) / size;
    const m = this._m || (this._m = new THREE.Matrix4()), im = this._im || (this._im = new THREE.Matrix4());
    m.lookAt(new THREE.Vector3(), dir.clone().negate(), new THREE.Vector3(0, 1, 0)); im.copy(m).invert();
    const p = this.shadowSnap.copy(focus).applyMatrix4(im);
    p.x = Math.round(p.x / tx) * tx; p.y = Math.round(p.y / tx) * tx; p.applyMatrix4(m);
    s.target.position.copy(p); s.position.copy(p).addScaledVector(dir, 240);
    s.updateMatrixWorld(); s.target.updateMatrixWorld();
  }

  update(camera) { this.dome.position.copy(camera.position); this.dome.updateMatrixWorld(); }
}
