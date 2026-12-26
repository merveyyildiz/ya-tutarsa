import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/* Bütün dokular açılışta ekran kartında üretilir: harici dosya yok. */

const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p, float per){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  float a=h21(mod(i,per)), b=h21(mod(i+vec2(1,0),per)), c=h21(mod(i+vec2(0,1),per)), d=h21(mod(i+vec2(1,1),per));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 uv, float per){ float s=0., a=.5; for(int i=0;i<6;i++){ s+=a*vn(uv*per+float(i)*7.3*0.0, per); per*=2.; a*=.5; } return s; }
vec3 wor(vec2 uv, float per){ vec2 p=uv*per, i=floor(p), f=fract(p); float d1=9., d2=9., id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,per); vec2 o=h22(c)*.8+.1; float d=length(g+o-f);
    if(d<d1){ d2=d1; d1=d; id=h21(c+3.7);} else if(d<d2) d2=d; }
  return vec3(d1,d2,id); }
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
`;

const RECIPES = {
  plaster: [`float n=fbm(uv,4.), m=fbm(uv+.37,24.); h=n*.4+m*.6; a=vec3(.93+.1*(n-.5)-.05*smoothstep(.55,.75,fbm(uv+.7,3.))); r=.88+.1*m;`, 0.8],
  cobble: [`vec3 w=wor(uv,14.); float e=smoothstep(.02,.2,w.y-w.x); float n=fbm(uv,32.); h=e*(.75-w.x*.55)+n*.12; a=mix(vec3(.16,.14,.12), mix(vec3(.42,.39,.36),vec3(.62,.57,.5),w.z)*(.8+.4*n), e); r=mix(1.,.62,e);`, 5.0],
  paving: [`vec2 p=uv*vec2(8.,16.); p.x+=.5*mod(floor(p.y),2.); vec2 i=floor(p), f=fract(p)-.5; float id=h21(vec2(mod(i.x,8.),i.y)); float d=box(f*vec2(2.,1.),vec2(.97,.47),.05); float e=smoothstep(0.,-.06,d); float n=fbm(uv,24.); h=e*(.8+.1*id)+n*.12; a=mix(vec3(.34,.31,.28), mix(vec3(.63,.57,.50),vec3(.80,.72,.62),id)*(.85+.3*n), e); a=mix(a,vec3(.62,.36,.28)*(.85+.3*n),e*step(.86,id)); r=mix(1.,.72,e);`, 2.4],
  stone: [`vec2 p=uv*vec2(4.,8.); float row=floor(p.y); p.x+=.5*mod(row,2.)+.13*sin(row*2.4); vec2 i=floor(p), f=fract(p)-.5; float id=h21(vec2(mod(i.x,4.),row)); float n=fbm(uv,16.), n2=fbm(uv+.5,48.); float d=box(f*vec2(2.,1.)+(n-.5)*.05,vec2(.965,.465),.06); float e=smoothstep(.01,-.07,d); h=e*(.7+.25*id)+n*.25+n2*.15; a=mix(vec3(.38,.34,.29), mix(vec3(.62,.56,.47),vec3(.86,.79,.68),id)*(.7+.6*n), e); r=.85+.12*n;`, 3.2],
  roof: [`vec2 p=uv*vec2(12.,8.); float row=floor(p.y); float id=h21(vec2(mod(floor(p.x),12.),row)); float fx=fract(p.x)-.5; float fy=fract(p.y); float c=sqrt(max(0.,1.-4.*fx*fx)); float n=fbm(uv,24.); h=c*.8+(1.-fy)*.45; float gap=smoothstep(.0,.35,c); float lap=smoothstep(0.,.14,fy); a=mix(vec3(.62,.25,.14),vec3(.84,.42,.24),id)*(.72+.5*n)*(.4+.6*gap)*(.55+.45*lap); a=mix(a,vec3(.45,.40,.28),smoothstep(.62,.8,fbm(uv+.3,6.))*.4); r=.86;`, 6.0],
  wood: [`vec2 p=uv*vec2(6.,1.); float id=h21(vec2(mod(floor(p.x),6.),1.)); float fx=fract(p.x)-.5; float g=fbm(vec2(uv.x*1.,uv.y*.125+id)*1.,48.); float g2=vn(vec2(uv.x*96.+3.*vn(uv*6.,6.),uv.y*6.),96.); float e=smoothstep(.5,.455,abs(fx)); h=e*.8+g2*.18; a=mix(vec3(.62,.42,.25),vec3(.86,.64,.42),id)*(.68+.34*g+.24*g2)*(.3+.7*e); r=.5+.28*g2;`, 2.6],
  grass: [`float n=fbm(uv,8.), m=fbm(uv+.21,64.), k=vn(uv*vec2(160.,90.),256.); h=m+k*.6; a=mix(vec3(.17,.27,.07),vec3(.38,.46,.14),n*.7+m*.4)*(.72+.6*k); a=mix(a,vec3(.5,.46,.24),smoothstep(.6,.85,fbm(uv+.6,5.))*.45); r=.96;`, 2.4],
  rock: [`float n=fbm(uv,4.); vec2 q=uv+.06*vec2(vn(uv*6.,6.),vn(uv*6.+3.,6.)); float st=fbm(vec2(q.x*.25,q.y),12.); vec3 w=wor(uv,9.); float cr=smoothstep(.0,.12,w.y-w.x); float m=fbm(uv+.4,40.); h=n*.9+st*.7+cr*.35+m*.3; a=mix(vec3(.50,.38,.27),vec3(.90,.76,.58),clamp(st*.9+n*.35-.1,0.,1.))*(.62+.45*cr)*(.8+.4*m); r=.95;`, 5.5],
  asphalt: [`float n=fbm(uv,6.), m=vn(uv*256.,256.); h=m*.5; a=vec3(.17,.17,.18)*(.8+.35*n+.3*m); r=.9;`, 1.0],
  brick: [`vec2 p=uv*vec2(6.,18.); float row=floor(p.y); p.x+=.5*mod(row,2.); vec2 i=floor(p), f=fract(p)-.5; float id=h21(vec2(mod(i.x,6.),row)); float n=fbm(uv,32.); float d=box(f*vec2(3.,1.),vec2(1.44,.42),.05); float e=smoothstep(.01,-.05,d); h=e*(.8+.1*id)+n*.2; a=mix(vec3(.62,.57,.50),mix(vec3(.50,.20,.13),vec3(.72,.34,.22),id)*(.75+.5*n),e); r=.92;`, 3.0],
  sand: [`float n=fbm(uv,6.), m=vn(uv*220.,220.), w=sin((uv.y+.03*vn(uv*5.,5.))*6.2832*22.+4.*vn(uv*4.,4.)); h=n*.8+w*.06+m*.18; a=mix(vec3(.80,.67,.46),vec3(.96,.86,.66),n)*(.88+.18*m); r=.97;`, 1.6],
  lead: [`vec2 p=uv*vec2(10.,5.); vec2 f=fract(p)-.5; float seam=smoothstep(.40,.49,abs(f.x))+.7*smoothstep(.45,.49,abs(f.y)); float n=fbm(uv,10.); h=seam*.9+n*.15; a=mix(vec3(.45,.49,.53),vec3(.66,.71,.75),n)*(1.-.25*seam); r=.42+.25*n;`, 2.6],
};

export const TEX = {};

export function bakeTextures(renderer, size = 512, aniso = 8) {
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const quad = new FullScreenQuad(null);
  const prev = renderer.getRenderTarget();
  const mk = () => {
    const rt = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso,
    });
    return rt;
  };
  for (const [name, [body, str]] of Object.entries(RECIPES)) {
    const common = `precision highp float; varying vec2 vUv; ${NOISE}
      void surf(vec2 uv, out vec3 a, out float h, out float r){ ${body} }`;
    const mats = [
      new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `${common} void main(){ vec3 a; float h, r; surf(vUv, a, h, r); gl_FragColor = vec4(sqrt(clamp(a,0.,1.)), clamp(r,0.,1.)); }` }),
      new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `${common} void main(){ vec3 a; float h, hx, hy, r; float e = ${(1 / size).toFixed(8)};
        surf(vUv, a, h, r); surf(vUv + vec2(e, 0.), a, hx, r); surf(vUv + vec2(0., e), a, hy, r);
        vec3 n = normalize(vec3((h - hx) * ${str.toFixed(2)}, (h - hy) * ${str.toFixed(2)}, 1.0)); gl_FragColor = vec4(n * .5 + .5, h); }` }),
    ];
    const out = mats.map((m) => { const rt = mk(); quad.material = m; renderer.setRenderTarget(rt); quad.render(renderer); m.dispose(); return rt.texture; });
    TEX[name] = { map: out[0], normal: out[1] };
  }
  // Bulut + genel amaçlı gürültü: R=fbm büyük, G=fbm ince, B=worley, A=hash
  {
    const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `precision highp float; varying vec2 vUv; ${NOISE}
      void main(){ vec2 q = vUv + .035*vec2(fbm(vUv,5.), fbm(vUv+.5,5.)); gl_FragColor = vec4(fbm(q,4.), fbm(q+.31,16.), wor(vUv,16.).x, fbm(vUv+.13,64.)); }` });
    const rt = mk(); quad.material = m; renderer.setRenderTarget(rt); quad.render(renderer); m.dispose();
    TEX.noise = rt.texture;
  }
  // Su normali: farklı yönlerde ilerleyen dalgacıkların toplamı
  {
    const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `precision highp float; varying vec2 vUv; ${NOISE}
      float H(vec2 u){ float s = 0.; for (int i = 0; i < 18; i++){ float f = float(i); float ang = f * 2.39996; float k = floor(2. + f * .85);
          vec2 d = floor(vec2(cos(ang), sin(ang)) * k + .5); float ph = h21(vec2(f, 4.)) * 6.283; float w = dot(d, u) * 6.28318 + ph + 1.2 * vn(u * 6., 6.);
          s += pow(.5 + .5 * sin(w), 1.8) / (1.5 + f * .55); } return s + fbm(u, 12.) * .8; }
      void main(){ float e = ${(1 / size).toFixed(8)}; float h = H(vUv); vec3 n = normalize(vec3((h - H(vUv + vec2(e,0.))) * 9., (h - H(vUv + vec2(0.,e))) * 9., 1.)); gl_FragColor = vec4(n * .5 + .5, clamp(h * .22, 0., 1.)); }` });
    const rt = mk(); quad.material = m; renderer.setRenderTarget(rt); quad.render(renderer); m.dispose();
    TEX.water = rt.texture;
  }
  renderer.setRenderTarget(prev);
  quad.dispose();
}

/** 2B kanvasla çizilen dokular (yaprak, tabela, bayrak...) */
export function canvasTex(w, h, draw, { srgb = true, aniso = 8, repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
