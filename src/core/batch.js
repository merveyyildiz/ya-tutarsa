import * as THREE from 'three';

/* Yüzlerce küçük parçayı (malzeme, bölge) başına tek ağa birleştirir. */
export const CHUNK = 170, CHUNK0 = -1040;
export const chunkOf = (x) => Math.max(0, Math.min(13, Math.floor((x - CHUNK0) / CHUNK)));

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), WHITE = new THREE.Color(1, 1, 1);

class Buf {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.x = []; this.i = []; this.count = 0; }
}

export class Batch {
  constructor() { this.map = new Map(); this.inst = new Map(); }

  buf(mat, chunk) {
    let m = this.map.get(mat); if (!m) this.map.set(mat, (m = new Map()));
    let b = m.get(chunk); if (!b) m.set(chunk, (b = new Buf()));
    return b;
  }

  /** uv: 'box' → metre cinsinden kutu izdüşümü (malzemenin tile değeriyle ölçeklenir) */
  add(mat, geo, m, color = WHITE, { uv = 'box', chunk, aux = null, local = null, shade = null } = {}) {
    const e = m.elements, b = this.buf(mat, chunk ?? chunkOf(e[12]));
    const P = geo.attributes.position, Nn = geo.attributes.normal, T = geo.attributes.uv, CC = geo.attributes.color, I = geo.index;
    const base = b.count, tile = 1 / (mat.userData.tile || 1);
    _nm.getNormalMatrix(m);
    // Yerel ölçek: döndürmeden bağımsız metre cinsinden UV için
    const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]);
    const ox = local ? local[0] : 0, oy = local ? local[1] : 0, oz = local ? local[2] : 0;
    for (let k = 0; k < P.count; k++) {
      const lx = P.getX(k), ly = P.getY(k), lz = P.getZ(k), nx = Nn.getX(k), ny = Nn.getY(k), nz = Nn.getZ(k);
      _v.set(lx, ly, lz).applyMatrix4(m); _n.set(nx, ny, nz).applyMatrix3(_nm).normalize();
      b.p.push(_v.x, _v.y, _v.z); b.n.push(_n.x, _n.y, _n.z);
      if (uv === 'box') {
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), X = lx * sx + ox, Y = ly * sy + oy, Z = lz * sz + oz;
        if (ay >= ax && ay >= az) b.t.push(X * tile, Z * tile); else if (ax > az) b.t.push(Z * tile, Y * tile); else b.t.push(X * tile, Y * tile);
      } else b.t.push(T ? T.getX(k) : 0, T ? T.getY(k) : 0);
      let r = color.r, g = color.g, bl = color.b;
      if (CC) { r *= CC.getX(k); g *= CC.getY(k); bl *= CC.getZ(k); }
      if (shade) { const s = shade(_v, _n); r *= s; g *= s; bl *= s; }
      b.c.push(r, g, bl);
      if (mat.userData.aux) { const a = aux || [0, 0, 0, 0]; b.x.push(a[0], a[1], a[2], a[3]); }
    }
    const flip = m.determinant() < 0;
    if (I) for (let k = 0; k < I.count; k += 3) { const a = I.getX(k) + base, c = I.getX(k + 1) + base, d = I.getX(k + 2) + base; flip ? b.i.push(a, d, c) : b.i.push(a, c, d); }
    else for (let k = 0; k < P.count; k += 3) flip ? b.i.push(base + k, base + k + 2, base + k + 1) : b.i.push(base + k, base + k + 1, base + k + 2);
    b.count += P.count;
  }

  /** Örneklenmiş nesneler: aynı geometri çok kez */
  addInst(key, geo, mat, m, color, opt = {}) {
    let g = this.inst.get(key); if (!g) this.inst.set(key, (g = { geo, mat, opt, chunks: new Map() }));
    const c = chunkOf(m.elements[12]); let l = g.chunks.get(c); if (!l) g.chunks.set(c, (l = []));
    l.push([m, color]);
  }

  /** scene'e ekler; {near:true} olanlar yalnızca yakın bölgelerde görünür */
  build(root) {
    const out = [];
    for (const [mat, chunks] of this.map) for (const [ch, b] of chunks) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      if (b.x.length) g.setAttribute('aux', new THREE.Float32BufferAttribute(b.x, 4));
      g.setIndex(b.count > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1));
      const me = new THREE.Mesh(g, mat), u = mat.userData;
      me.castShadow = u.cast !== false; me.receiveShadow = u.receive !== false; me.matrixAutoUpdate = false;
      if (u.noReflect) me.layers.set(1);
      if (u.order) me.renderOrder = u.order;
      me.userData.chunk = ch; me.userData.near = u.near || 0; me.name = mat.name + '#' + ch;
      root.add(me); out.push(me);
    }
    for (const [key, { geo, mat, opt, chunks }] of this.inst) for (const [ch, list] of chunks) {
      const me = new THREE.InstancedMesh(geo, mat, list.length);
      const hasC = list.some((l) => l[1]);
      list.forEach(([m, c], i) => { me.setMatrixAt(i, m); if (hasC) me.setColorAt(i, c || WHITE); });
      me.castShadow = opt.cast !== false; me.receiveShadow = opt.receive !== false; me.matrixAutoUpdate = false;
      if (opt.noReflect) me.layers.set(1);
      me.computeBoundingSphere(); if (opt.pad) me.boundingSphere.radius += opt.pad;
      me.userData.chunk = ch; me.userData.near = opt.near || 0; me.userData.lod = opt.lod; me.name = key + '#' + ch;
      if (opt.depth) me.customDepthMaterial = opt.depth;
      root.add(me); out.push(me);
    }
    this.map.clear(); this.inst.clear();
    return out;
  }
}

/* ---------- Kurucu: yerel eksende kolay modelleme ---------- */
const cache = new Map();
const cg = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
const box = () => cg('box', () => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; });
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export class Builder {
  constructor(batch) { this.b = batch; this.f = new THREE.Matrix4(); this.st = []; this.chunk = undefined; }
  push(x, y, z, ry = 0, s = 1) { this.st.push(this.f.clone()); this.f.multiply(this.M(x, y, z, 0, ry, 0, s, s, s)); return this; }
  pop() { this.f = this.st.pop(); return this; }
  M(x, y, z, rx, ry, rz, sx, sy, sz) { return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); }
  geo(mat, col, g, x, y, z, { rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, ...opt } = {}) {
    const m = this.f.clone().multiply(this.M(x, y, z, rx, ry, rz, sx, sy, sz));
    this.b.add(mat, g, m, col, { chunk: this.chunk, ...opt }); return this;
  }
  /** Tabanı y'de olan kutu */
  box(mat, col, x, y, z, w, h, d, o = {}) { return this.geo(mat, col, box(), x, y, z, { ...o, sx: w, sy: h, sz: d, local: o.local || [x, y, z] }); }
  cyl(mat, col, x, y, z, rt, rb, h, seg = 12, o = {}) {
    const g = cg(`c${rt}|${rb}|${h}|${seg}|${o.open ? 1 : 0}`, () => { const q = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open); q.translate(0, h / 2, 0); wrapUV(q, Math.max(rt, rb), h); return q; });
    return this.geo(mat, col, g, x, y, z, { uv: 'keep', ...o, sx: o.sc || 1 });
  }
  cone(mat, col, x, y, z, r, h, seg = 16, o = {}) { return this.cyl(mat, col, x, y, z, 0.001, r, h, seg, o); }
  sph(mat, col, x, y, z, r, o = {}) { const g = cg('s' + (o.seg || 14), () => new THREE.SphereGeometry(1, o.seg || 14, Math.ceil((o.seg || 14) * 0.7))); return this.geo(mat, col, g, x, y, z, { ...o, sx: r, sy: r * (o.fy || 1), sz: r * (o.fz || 1) }); }
  /** profil: [[r,y],...] */
  lathe(mat, col, x, y, z, prof, seg = 24, o = {}) {
    const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.0001), h)), seg);
    let R = 0, H = 0; prof.forEach(([r, h]) => { R = Math.max(R, r); H = Math.max(H, h); }); wrapUV(g, R, H);
    return this.geo(mat, col, g, x, y, z, { uv: 'keep', ...o });
  }
  dome(mat, col, x, y, z, r, k = 0.8, seg = 28, o = {}) {
    const p = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; p.push([r * Math.cos(a), r * k * Math.sin(a)]); }
    return this.lathe(mat, col, x, y, z, p, seg, o);
  }
  /** Kırma çatı: taban w×d, saçak dahil; mahya otomatik */
  hip(mat, col, x, y, z, w, d, h, o = {}) { return this.geo(mat, col, hipRoof(w, d, h, o.t || 0.18), x, y, z, { ...o, uv: 'keep' }); }
  gable(mat, col, x, y, z, w, d, h, o = {}) { return this.geo(mat, col, gableRoof(w, d, h), x, y, z, { ...o, uv: 'keep' }); }
}
function wrapUV(g, r, h) { const t = g.attributes.uv, u = Math.max(1, Math.round((r * 6.283) / 4)); for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * u, t.getY(i) * Math.max(h, r) / 4); }

function quadGeo(quads) { // [[a,b,c,d,uw,uh]]
  const p = [], t = [], ix = [];
  for (const q of quads) {
    const [a, b, c, d, uv] = q, k = p.length / 3; for (const v of [a, b, c, d]) p.push(...v);
    t.push(...uv.flat()); ix.push(k, k + 1, k + 2); if (d !== c) ix.push(k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix);
  const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
}
const RT = 1 / 2.4; // kiremit dokusunun metre başına ölçeği
export function hipRoof(w, d, h, t = 0.18) {
  const W = w / 2, D = d / 2, r = Math.max(0, W - D), rz = Math.max(0, D - W), sl = Math.hypot(Math.min(W, D), h) * RT;
  const A = [-W, 0, D], B = [W, 0, D], CC = [W, 0, -D], E = [-W, 0, -D], P = [-r, h, rz], Q = [r, h, rz], P2 = [-r, h, -rz], Q2 = [r, h, -rz];
  const u = (v) => v * RT, qs = [
    [A, B, Q, P, [[u(-W), 0], [u(W), 0], [u(r), sl], [u(-r), sl]]], [CC, E, P2, Q2, [[u(-W), 0], [u(W), 0], [u(r), sl], [u(-r), sl]]],
    [B, CC, Q2, Q, [[u(-D), 0], [u(D), 0], [u(rz), sl], [u(-rz), sl]]], [E, A, P, P2, [[u(-D), 0], [u(D), 0], [u(rz), sl], [u(-rz), sl]]],
  ];
  const lo = (v) => [v[0], -t, v[2]], ed = (a, b) => [lo(a), lo(b), b, a, [[0, 0], [1, 0], [1, 0.05], [0, 0.05]]];
  qs.push(ed(A, B), ed(B, CC), ed(CC, E), ed(E, A), [lo(E), lo(CC), lo(B), lo(A), [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]]);
  return quadGeo(qs);
}
export function gableRoof(w, d, h) {
  const W = w / 2, D = d / 2, sl = Math.hypot(D, h) * RT, u = (v) => v * RT;
  const A = [-W, 0, D], B = [W, 0, D], CC = [W, 0, -D], E = [-W, 0, -D], P = [-W, h, 0], Q = [W, h, 0];
  return quadGeo([[A, B, Q, P, [[u(-W), 0], [u(W), 0], [u(W), sl], [u(-W), sl]]], [CC, E, P, Q, [[u(-W), 0], [u(W), 0], [u(W), sl], [u(-W), sl]]],
    [B, CC, Q, Q, [[0, 0], [u(d), 0], [u(D), u(h)], [u(D), u(h)]]], [E, A, P, P, [[0, 0], [u(d), 0], [u(D), u(h)], [u(D), u(h)]]], [E, CC, B, A, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]]]);
}
export { quadGeo };
