import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const mat = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + fs, uniforms, defines, depthTest: false, depthWrite: false });
const DEPTH = /* glsl */`
uniform sampler2D tDepth; uniform vec2 uNF; uniform vec4 uProj;
float rawD(vec2 uv){ return texture2D(tDepth, uv).x; }
float linZ(float d){ return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
vec3 vpos(vec2 uv, float z){ return vec3((uv * 2.0 - 1.0) * uProj.xy * z, -z); }`;

export class Post {
  constructor(renderer) {
    this.r = renderer; this.q = new FullScreenQuad(null);
    this.opt = { ao: true, bloom: true, rays: true, dof: true, samples: 4 };
    this.dof = { focus: 20, amount: 0 };
    const nf = { value: new THREE.Vector2(0.1, 3000) }, proj = { value: new THREE.Vector4() }, td = { value: null };
    this.nf = nf; this.proj = proj; this.td = td;
    const px = () => ({ value: new THREE.Vector2() });
    this.mAO = mat(/* glsl */`${DEPTH} uniform vec2 uPx; uniform float uRad;
      void main(){
        float d = rawD(vUv); if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
        float z = linZ(d); vec3 P = vpos(vUv, z);
        vec3 R = vpos(vUv + vec2(uPx.x, 0.), linZ(rawD(vUv + vec2(uPx.x, 0.)))) - P, L = P - vpos(vUv - vec2(uPx.x, 0.), linZ(rawD(vUv - vec2(uPx.x, 0.))));
        vec3 T = vpos(vUv + vec2(0., uPx.y), linZ(rawD(vUv + vec2(0., uPx.y)))) - P, B = P - vpos(vUv - vec2(0., uPx.y), linZ(rawD(vUv - vec2(0., uPx.y))));
        vec3 dx = abs(R.z) < abs(L.z) ? R : L, dy = abs(T.z) < abs(B.z) ? T : B;
        vec3 N = normalize(cross(dx, dy));
        float phi = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
        float rs = min(uRad / (uProj.y * z) * .5, .22); float s = 0.;
        for (int i = 0; i < AO_N; i++) {
          float a = (float(i) + .5) / float(AO_N); float an = a * 6.2832 * 2.6 + phi; float r = rs * a;
          vec2 uv = vUv + vec2(cos(an) * uProj.y / uProj.x, sin(an)) * r;
          vec3 v = vpos(uv, linZ(rawD(uv))) - P; float vv = dot(v, v), vN = dot(v, N) - .012 * z * .12 - .01;
          float f = max(uRad * uRad - vv, 0.) / (uRad * uRad); s += f * f * max(vN / (vv + .02), 0.) * sqrt(vv + .02);
        }
        float ao = max(0., 1. - s * 2.1 / float(AO_N));
        gl_FragColor = vec4(mix(ao, 1., smoothstep(90., 240., z)), z, 0., 1.);
      }`, { tDepth: td, uNF: nf, uProj: proj, uPx: px(), uRad: { value: 1.5 } }, { AO_N: 10 });
    this.mAOB = mat(`uniform sampler2D t; uniform vec2 uPx; void main(){ vec2 c = texture2D(t, vUv).rg; float s = c.r * 1.5, w = 1.5;
        for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { if (x == 0 && y == 0) continue; vec2 v = texture2D(t, vUv + vec2(x, y) * uPx).rg; float k = max(0., 1. - abs(v.g - c.g) / (.03 * c.g + .08)); s += v.r * k; w += k; }
        gl_FragColor = vec4(s / w, c.g, 0., 1.); }`, { t: { value: null }, uPx: px() });
    this.mDown = mat(`uniform sampler2D t; uniform vec2 uPx; uniform float uFirst;
      vec3 S(vec2 o){ vec3 c = texture2D(t, vUv + o * uPx).rgb; if (uFirst > .5) { c = min(c, vec3(40.)); float l = max(c.r, max(c.g, c.b)); c *= max(l - 1.05, 0.) / max(l, 1e-3); c /= 1. + l * .06; } return c; }
      void main(){ vec3 a = S(vec2(0.)) * .125; a += (S(vec2(-1.,-1.)) + S(vec2(1.,-1.)) + S(vec2(-1.,1.)) + S(vec2(1.,1.))) * .125; a += (S(vec2(-2.,0.)) + S(vec2(2.,0.)) + S(vec2(0.,-2.)) + S(vec2(0.,2.))) * .0625; a += (S(vec2(-2.,-2.)) + S(vec2(2.,-2.)) + S(vec2(-2.,2.)) + S(vec2(2.,2.))) * .03125; gl_FragColor = vec4(a, 1.); }`,
      { t: { value: null }, uPx: px(), uFirst: { value: 0 } });
    this.mUp = mat(`uniform sampler2D t, tB; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 a = texture2D(t, vUv).rgb * 4.; for (int i = 0; i < 4; i++) { float s = i < 2 ? -1. : 1., q = (i == 0 || i == 2) ? -1. : 1.; a += texture2D(t, vUv + vec2(s, q) * uPx).rgb; } a += 2. * (texture2D(t, vUv + vec2(uPx.x, 0.)).rgb + texture2D(t, vUv - vec2(uPx.x, 0.)).rgb + texture2D(t, vUv + vec2(0., uPx.y)).rgb + texture2D(t, vUv - vec2(0., uPx.y)).rgb);
        gl_FragColor = vec4(texture2D(tB, vUv).rgb + a / 16. * uK, 1.); }`, { t: { value: null }, tB: { value: null }, uPx: px(), uK: { value: 0.85 } });
    this.mRay = mat(`uniform sampler2D t, tDepth; uniform vec2 uSun; uniform float uMode;
      void main(){ vec2 d = (uSun - vUv) / 14. * (uMode < .5 ? .75 : .055); vec2 u = vUv; vec3 s = vec3(0.); float w = 1., W = 0.;
        for (int i = 0; i < 14; i++) { if (uMode < .5) { float sky = step(.99999, texture2D(tDepth, u).x); vec3 c = min(texture2D(t, u).rgb, vec3(6.)) * sky; c *= smoothstep(.55, .0, length((u - uSun) * vec2(1.6, 1.))); s += c * w; } else s += texture2D(t, u).rgb * w; W += w; w *= uMode < .5 ? .93 : .97; u += d; }
        gl_FragColor = vec4(s / W, 1.); }`, { t: { value: null }, tDepth: td, uSun: { value: new THREE.Vector2() }, uMode: { value: 0 } });
    this.mDof = mat(/* glsl */`${DEPTH} uniform sampler2D t; uniform vec2 uPx; uniform vec2 uDof;
      float coc(vec2 uv){ float z = linZ(rawD(uv)); return clamp(abs(z - uDof.x) / max(z, .5) * uDof.y, 0., 1.); }
      void main(){ float c0 = coc(vUv); float z0 = linZ(rawD(vUv)); vec3 s = texture2D(t, vUv).rgb; float W = 1.;
        for (int i = 0; i < 28; i++) { float f = float(i) + .5; float r = sqrt(f / 28.); float a = f * 2.399963; vec2 o = vec2(cos(a), sin(a)) * r * 13. * uPx; float c = coc(vUv + o); float z = linZ(rawD(vUv + o));
          float k = z > z0 + 1. ? min(c, c0) : c; float w = smoothstep(r - .12, r + .12, k * 1.15); vec3 q = min(texture2D(t, vUv + o * max(c0, .35)).rgb, vec3(14.)); w *= 1. + .35 * max(q.r, max(q.g, q.b)); s += q * w; W += w; }
        gl_FragColor = vec4(s / W, c0); }`, { t: { value: null }, tDepth: td, uNF: nf, uProj: proj, uPx: px(), uDof: { value: new THREE.Vector2(20, 0) } });
    this.mOut = mat(/* glsl */`uniform sampler2D t, tAO, tBloom, tRay, tDof; uniform float uEx, uBloom, uRay, uAO, uDofOn, uTime, uVig, uSat, uFade, uCA, uSharp; uniform vec3 uShadow, uHigh, uFadeCol; uniform vec2 uPx;
      vec3 aces(vec3 v){ v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v; vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * (a / b), 0., 1.); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 src(vec2 uv){ return texture2D(t, uv).rgb; }
      void main(){
        vec2 c = vUv - .5; float r2 = dot(c, c); vec3 col;
        vec2 ca = c * r2 * uCA; col = vec3(src(vUv + ca).r, src(vUv).g, src(vUv - ca).b);
        if (uSharp > 0.) { vec3 bl = (src(vUv + vec2(uPx.x, 0.)) + src(vUv - vec2(uPx.x, 0.)) + src(vUv + vec2(0., uPx.y)) + src(vUv - vec2(0., uPx.y))) * .25; vec3 df = col - bl; col = max(col + clamp(df, -.25 * col, .25 * col) * uSharp, 0.); }
        if (uAO > 0.) { float ao = texture2D(tAO, vUv).r; float l = dot(col, vec3(.33)); ao = mix(ao, 1., smoothstep(1.2, 4., l)); col *= mix(vec3(1.), mix(vec3(ao * .92, ao * .95, ao) , vec3(1.), ao), uAO); }
        if (uDofOn > 0.) { vec4 d = texture2D(tDof, vUv); col = mix(col, d.rgb, smoothstep(.05, .28, d.a) * step(.001, uDofOn)); }
        col += texture2D(tBloom, vUv).rgb * uBloom + texture2D(tRay, vUv).rgb * uRay;
        col *= uEx; col = aces(col * .92);
        float l = dot(col, vec3(.2126, .7152, .0722));
        col = mix(vec3(l), col, uSat);
        col += uShadow * (1. - smoothstep(0., .45, l)) * .5 + uHigh * smoothstep(.45, 1., l) * .5;
        col = mix(col, smoothstep(0., 1., col), .22);
        col *= 1. - uVig * smoothstep(.12, .62, r2 * 1.35);
        col = mix(uFadeCol, col, uFade);
        col = pow(clamp(col, 0., 1.), vec3(1. / 2.2));
        col += (hash(vUv * 917. + fract(uTime)) - .5) * .018;
        gl_FragColor = vec4(col, 1.);
      }`, {
      t: { value: null }, tAO: { value: null }, tBloom: { value: null }, tRay: { value: null }, tDof: { value: null }, uEx: { value: 1 }, uBloom: { value: 0.16 }, uRay: { value: 0 }, uAO: { value: 1 }, uDofOn: { value: 0 }, uTime: { value: 0 },
      uVig: { value: 0.26 }, uSat: { value: 1.1 }, uFade: { value: 1 }, uCA: { value: 0.0035 }, uSharp: { value: 0 }, uShadow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() }, uFadeCol: { value: new THREE.Color(0, 0, 0) }, uPx: px(),
    });
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.mips = [];
  }

  setSize(w, h) {
    w = Math.max(320, Math.round(w)); h = Math.max(180, Math.round(h));
    if (this.w === w && this.h === h && this.s === this.opt.samples) return;
    this.w = w; this.h = h; this.s = this.opt.samples;
    [this.scene, this.ao, this.ao2, this.ray, this.ray2, this.dofRT, ...this.mips].forEach((t) => t && t.dispose());
    const H = THREE.HalfFloatType, o = { type: H, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.scene = new THREE.WebGLRenderTarget(w, h, { type: H, samples: this.opt.samples, depthBuffer: true });
    this.scene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const hw = w >> 1, hh = h >> 1;
    this.ao = new THREE.WebGLRenderTarget(hw, hh, { ...o, format: THREE.RGFormat }); this.ao2 = this.ao.clone();
    this.ray = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o); this.ray2 = this.ray.clone();
    this.dofRT = new THREE.WebGLRenderTarget(hw, hh, o);
    this.mips = []; let mw = hw, mh = hh; for (let i = 0; i < 6 && mh > 8; i++) { this.mips.push(new THREE.WebGLRenderTarget(mw, mh, o)); mw >>= 1; mh >>= 1; }
    this.ups = this.mips.slice(0, -1).map((m) => m.clone()); this.mips.push(...this.ups); this.nm = this.ups.length + 1;
  }

  pass(m, target) { this.q.material = m; this.r.setRenderTarget(target); this.q.render(this.r); }

  render(scene, camera, { time, sunUv, sunK }) {
    const r = this.r;
    this.nf.value.set(camera.near, camera.far);
    const t = Math.tan((camera.fov * Math.PI) / 360) / (camera.zoom || 1); this.proj.value.set(t * camera.aspect, t, 0, 0);
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    this.td.value = this.scene.depthTexture;
    const o = this.mOut.uniforms, src = this.scene.texture;
    if (this.opt.ao) {
      this.mAO.uniforms.uPx.value.set(1 / this.w, 1 / this.h); this.pass(this.mAO, this.ao);
      this.mAOB.uniforms.t.value = this.ao.texture; this.mAOB.uniforms.uPx.value.set(1 / this.ao.width, 1 / this.ao.height); this.pass(this.mAOB, this.ao2);
    }
    if (this.opt.bloom) {
      let s = src, sw = this.w, sh = this.h;
      for (let i = 0; i < this.nm; i++) { const m = this.mips[i]; this.mDown.uniforms.t.value = s; this.mDown.uniforms.uPx.value.set(1 / sw, 1 / sh); this.mDown.uniforms.uFirst.value = i === 0 ? 1 : 0; this.pass(this.mDown, m); s = m.texture; sw = m.width; sh = m.height; }
      for (let i = this.nm - 2; i >= 0; i--) { this.mUp.uniforms.t.value = s; this.mUp.uniforms.tB.value = this.mips[i].texture; this.mUp.uniforms.uPx.value.set(1 / sw, 1 / sh); this.pass(this.mUp, this.ups[i]); s = this.ups[i].texture; sw = this.ups[i].width; sh = this.ups[i].height; }
      o.tBloom.value = s;
    } else o.tBloom.value = this.black;
    const rays = this.opt.rays && sunK > 0.01;
    if (rays) {
      const u = this.mRay.uniforms; u.uSun.value.copy(sunUv); u.t.value = src; u.uMode.value = 0; this.pass(this.mRay, this.ray);
      u.t.value = this.ray.texture; u.uMode.value = 1; this.pass(this.mRay, this.ray2);
    }
    const dof = this.opt.dof && this.dof.amount > 0.01;
    if (dof) { const u = this.mDof.uniforms; u.t.value = src; u.uPx.value.set(1 / this.dofRT.width * 0.8, 1 / this.dofRT.height * 0.8); u.uDof.value.set(this.dof.focus, this.dof.amount); this.pass(this.mDof, this.dofRT); }
    o.t.value = src; o.tAO.value = this.ao2.texture; o.uAO.value = this.opt.ao ? 0.85 : 0; o.tRay.value = rays ? this.ray2.texture : this.black; o.uRay.value = rays ? sunK : 0;
    o.tDof.value = this.dofRT.texture; o.uDofOn.value = dof ? 1 : 0; o.uTime.value = time; o.uPx.value.set(1 / this.w, 1 / this.h);
    this.pass(this.mOut, null);
  }
}
