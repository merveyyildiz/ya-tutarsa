import * as THREE from 'three';

/** Bütün gölgelendiricilerin paylaştığı uniform'lar (referansla bağlanır). */
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.6).normalize() },
  uKeyDir: { value: new THREE.Vector3(0.4, 0.6, 0.6).normalize() },
  uKeyCol: { value: new THREE.Color(4, 3.8, 3.4) },
  uAmb: { value: new THREE.Color(0.5, 0.6, 0.7) },
  uZenith: { value: new THREE.Color(0.16, 0.34, 0.72) },
  uHorizon: { value: new THREE.Color(0.62, 0.78, 0.92) },
  uGlow: { value: new THREE.Color(1, 0.85, 0.6) },
  uFog: { value: new THREE.Vector4(0.0011, 0.02, 0, 0) },
  uNight: { value: 0 },
  uLamp: { value: null },
  uLampRect: { value: new THREE.Vector4(-1050, -420, 1 / 2200, 1 / 840) },
  uLampOn: { value: 0 },
  uWind: { value: 1 },
  uYog: { value: new THREE.Vector4(0, 0, 0, 0) }, // merkez x,z, yarıçap, miktar
};

export const GLSL_SKY = /* glsl */`
uniform vec3 uSunDir, uZenith, uHorizon, uGlow;
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.0);
  float t = 1.0 - exp(-y * 3.4);
  vec3 c = mix(uHorizon, uZenith, t);
  float sd = max(dot(d, uSunDir), 0.0);
  c += uGlow * (pow(sd, 5.0) * 0.32 * exp(-y * 4.5) + pow(sd, 40.0) * 0.42 * exp(-y * 1.8));
  return c;
}`;

export const GLSL_FOG = /* glsl */`
uniform vec4 uFog;
vec3 applyFog(vec3 col, vec3 wp){
  vec3 v = wp - cameraPosition;
  float dist = length(v);
  vec3 dir = v / max(dist, 1e-4);
  float b = uFog.y;
  float cy = max(abs(cameraPosition.y), 0.0);
  float dy = dir.y * dist * b;
  float integ = abs(dy) > 1e-3 ? (1.0 - exp(-dy)) / dy : 1.0;
  float od = uFog.x * dist * exp(-b * cy) * clamp(integ, 0.0, 4.0);
  float f = 1.0 - exp(-od - pow(dist * uFog.x * 0.62, 2.0));
  vec3 fc = skyBase(normalize(vec3(dir.x, max(dir.y, 0.015), dir.z)));
  return mix(col, fc, clamp(f, 0.0, 1.0));
}`;

export const GLSL_LAMP = /* glsl */`
uniform sampler2D uLamp; uniform vec4 uLampRect; uniform float uLampOn;
vec3 lampLight(vec3 p, vec3 n){
  if (uLampOn < 0.01) return vec3(0.0);
  vec2 uv = (p.xz - uLampRect.xy) * uLampRect.zw;
  vec4 c = texture2D(uLamp, uv);
  float l = dot(c.rgb, vec3(0.3333));
  if (l < 0.002) return vec3(0.0);
  float h = p.y - c.a / l;
  float att = exp(-max(h - 1.5, 0.0) * 0.17);
  float gx = dot(texture2D(uLamp, uv + vec2(uLampRect.z * 1.6, 0.0)).rgb, vec3(0.3333)) - l;
  float gz = dot(texture2D(uLamp, uv + vec2(0.0, uLampRect.w * 1.6)).rgb, vec3(0.3333)) - l;
  vec3 L = normalize(vec3(gx / l * 3.0, mix(0.85, -0.45, smoothstep(2.5, 8.0, h)), gz / l * 3.0));
  float nl = max(dot(n, L), 0.0) * 0.8 + 0.2;
  return c.rgb * att * nl * uLampOn;
}`;

const WIND_VERT = /* glsl */`
#ifdef USE_INSTANCING
  vec3 wOrg = (modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
#else
  vec3 wOrg = (modelMatrix * vec4(position,1.0)).xyz;
#endif
  float wPh = wOrg.x * 0.13 + wOrg.z * 0.17;
  float wG = sin(uTime * 0.9 + wPh) * 0.6 + sin(uTime * 2.1 + wPh * 2.3) * 0.25;
  vec3 wOff = vec3(wG, 0.0, wG * 0.6) * aWind.x;
  wOff += vec3(sin(uTime*3.1 + position.y*1.7 + position.x*2.0), sin(uTime*2.6 + position.x*2.1)*0.5, cos(uTime*2.8 + position.z*2.3)) * aWind.y;
  transformed += wOff * uWind;
`;

let uid = 0; const KEYS = new Map();
/**
 * Projeye özel MeshStandardMaterial: gökyüzüyle uyumlu sis, fenerlerin ışık haritası,
 * karekök kodlu doku (alfa = pürüzlülük) ve isteğe bağlı rüzgâr.
 */
export function std(o = {}) {
  const {
    tex = null, map = null, color = 0xffffff, rough = 1, metal = 0, vc = true, wind = false, side = THREE.FrontSide,
    alphaTest = 0, a2c = false, transparent = false, opacity = 1, emissive = 0x000000, emissiveIntensity = 1,
    vert = '', vertPars = '', frag = '', fragPars = '', post = '', uniforms = {}, normalScale = 1, env = 1, lamp = true, name = '',
    depthWrite = true, thin = 0,
  } = o;
  const m = new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: metal, vertexColors: vc, side, alphaTest, transparent, opacity,
    map: tex ? tex.map : map, normalMap: tex ? tex.normal : null, emissive, emissiveIntensity, envMapIntensity: env, depthWrite,
  });
  if (tex) m.normalScale.setScalar(normalScale);
  m.alphaToCoverage = a2c;
  m.name = name;
  const src = [vert, vertPars, frag, fragPars, post, wind, !!tex, thin, lamp].join('§'); let key = KEYS.get(src); if (!key) KEYS.set(src, (key = 'std' + (++uid))); // aynı kod → aynı program
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; uniform float uTime; uniform float uWind;
${wind ? 'attribute vec2 aWind;' : ''}
${vertPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${wind ? WIND_VERT : ''}\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 wp4 = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp4 = instanceMatrix * wp4;
  #endif
  vWPos = (modelMatrix * wp4).xyz;`);
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; uniform float uTime; uniform float uNight; uniform vec3 uKeyDir; uniform vec3 uKeyCol;
${GLSL_SKY}${GLSL_FOG}${GLSL_LAMP}
${fragPars}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 wN = inverseTransformDirection(normal, viewMatrix);
  ${frag}
  ${thin > 0 ? `totalEmissiveRadiance += diffuseColor.rgb * uKeyCol * ${thin.toFixed(2)} * pow(max(dot(normalize(vWPos - cameraPosition), uKeyDir), 0.0), 3.0);` : ''}
  ${lamp ? 'totalEmissiveRadiance += diffuseColor.rgb * lampLight(vWPos, wN);' : ''}`)
      .replace('#include <fog_fragment>', `${post}\n gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWPos);`);
    if (tex) {
      f = f.replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); diffuseColor.rgb *= tx.rgb * tx.rgb;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * tx.a;');
    }
    sh.fragmentShader = f;
  };
  return m;
}
