import { clamp, lerp, rng } from './core/util.js';

/* Bütün sesler anında sentezlenir: bağlama (Karplus-Strong), ney, davul, su, kuş, motor, konuşma mırıltısı. */
const D4 = 293.66;
// Hüseynî'ye yakın dizi (sent). 1. ve 5. perdeler hafif pes: Anadolu tadı.
const SC = [0, 168, 300, 498, 702, 880, 996];
const deg = (n) => { const o = Math.floor(n / 7), k = ((n % 7) + 7) % 7; return D4 * Math.pow(2, o + SC[k] / 1200); };
const SONG = [ // 9/8 (2+2+2+3): [perde, süre]
  [[4, 2], [4, 2], [3, 1], [4, 1], [5, 3], [4, 2], [3, 2], [2, 2], [3, 3]],
  [[4, 2], [4, 2], [3, 1], [4, 1], [5, 3], [4, 1], [3, 1], [2, 2], [1, 2], [0, 3]],
  [[7, 2], [7, 2], [6, 1], [5, 1], [6, 3], [5, 2], [4, 2], [5, 1], [6, 1], [4, 3]],
  [[4, 1], [5, 1], [6, 2], [5, 1], [4, 1], [3, 3], [4, 1], [3, 1], [2, 1], [1, 1], [2, 1], [1, 1], [0, 3]],
  [[0, 2], [2, 2], [3, 2], [4, 3], [6, 2], [5, 1], [4, 1], [3, 2], [4, 3]],
  [[7, 1], [8, 1], [9, 2], [8, 1], [7, 1], [6, 3], [7, 1], [6, 1], [5, 1], [4, 1], [5, 2], [4, 3]],
];
const FORM = [0, 1, 0, 1, 2, 3, 2, 3, 4, 1, 5, 3];
const NIGHT = [[[4, 6], [5, 3], [4, 9]], [[3, 4], [2, 2], [3, 3], [1, 6], [0, 3]], [[7, 6], [6, 3], [4, 9]], [[5, 3], [4, 3], [3, 3], [2, 3], [1, 2], [0, 4]]];

export class Audio {
  constructor() { this.on = false; this.vol = { music: 0.7, fx: 0.8 }; this.mood = 0; this.fin = 0; this.speed = 0; }
  start() {
    if (this.on) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = (this.ctx = new A()); this.on = true;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; this.master = c.createGain(); this.master.gain.value = 1.8; this.master.connect(comp).connect(c.destination);
    this.music = c.createGain(); this.fx = c.createGain(); this.music.connect(this.master); this.fx.connect(this.master); this.rev = c.createConvolver(); this.rev.buffer = this.ir(2.6); const rg = c.createGain(); rg.gain.value = 0.55; this.rev.connect(rg).connect(this.master); this.mRev = c.createGain(); this.mRev.gain.value = 0.35; this.music.connect(this.mRev).connect(this.rev); this.setVol();
    this.noise = this.nbuf(4); this.pl = new Map(); this.ambience(); this.next = c.currentTime + 0.6; this.bar = 0; this.queue = []; this.timer = setInterval(() => this.sched(), 60);
  }
  setVol() { if (!this.on) return; const t = this.ctx.currentTime; this.music.gain.setTargetAtTime(this.vol.music * 0.62, t, 0.1); this.fx.gain.setTargetAtTime(this.vol.fx, t, 0.1); }
  suspend(p) { if (this.on) p ? this.ctx.suspend() : this.ctx.resume(); }
  ir(len) { const c = this.ctx, n = Math.floor(c.sampleRate * len), b = c.createBuffer(2, n, c.sampleRate), R = rng(5); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((R() * 2 - 1) - lp) * lerp(0.75, 0.12, t); d[i] = lp * Math.pow(1 - t, 2.6) * 0.5; } } return b; }
  nbuf(len) { const c = this.ctx, n = c.sampleRate * len, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), R = rng(8); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1; return b; }
  /** Karplus-Strong tel; bağlama gibi çift tel + üst oktav */
  pluck(f) {
    const k = f.toFixed(2); if (this.pl.has(k)) return this.pl.get(k); const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * 1.7), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), R = rng(f | 0);
    for (const [ff, g] of [[f, 0.5], [f * 1.0035, 0.42], [f * 2.003, 0.22]]) { const P = sr / ff, N = Math.floor(P), fr = P - N, r = new Float32Array(N + 1); let l = 0; for (let i = 0; i < N; i++) { const x = R() * 2 - 1; l = l * 0.35 + x * 0.65; r[i] = l - (i > N * 0.17 ? 0 : 0); } for (let i = 0; i < N; i++) r[i] -= 0.75 * r[(i + Math.floor(N * 0.18)) % N]; let p = 0, z = 0; const dc = Math.pow(0.001, 1 / (ff * 1.25)); for (let i = 0; i < n; i++) { const a = r[p], q = r[(p + 1) % N], y = a * (1 - fr) + q * fr; const o = (y * 0.62 + z * 0.38) * dc; z = y; r[p] = o; d[i] += y * g; p = (p + 1) % N; } }
    let m = 0; for (let i = 0; i < n; i++) { const e = Math.min(1, (n - i) / (sr * 0.2)); d[i] *= e; m = Math.max(m, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= m; this.pl.set(k, b); return b;
  }
  tel(t, f, v = 0.3, pan = 0) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.pluck(f); const g = c.createGain(); g.gain.value = v; const e = c.createBiquadFilter(); e.type = 'peaking'; e.frequency.value = 900; e.gain.value = 5; e.Q.value = 0.8; const p = c.createStereoPanner(); p.pan.value = pan; s.connect(e).connect(g).connect(p).connect(this.music); s.start(t); }
  ney(t, f, dur, v = 0.12) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), vib = c.createOscillator(), vg = c.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * 0.975, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12); o2.frequency.value = f * 2; vib.frequency.value = 5.1; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.011, t + Math.min(0.7, dur * 0.6)); vib.connect(vg); vg.connect(o.frequency); const g2 = c.createGain(); g2.gain.value = 0.16; const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; const ng = c.createGain(); ng.gain.value = 0.35; n.connect(bp).connect(ng).connect(g); o.connect(g); o2.connect(g2).connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.14); g.gain.setValueAtTime(v, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.18); g.connect(this.music); const s = c.createGain(); s.gain.value = 0.8; g.connect(s).connect(this.rev); for (const x of [o, o2, vib, n]) { x.start(t); x.stop(t + dur + 0.25); }
  }
  dum(t, v = 0.5) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.13); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34); o.connect(g).connect(this.music); o.start(t); o.stop(t + 0.36); }
  tek(t, v = 0.2, f = 2600) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.6; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); s.connect(b).connect(g).connect(this.music); s.start(t, Math.random() * 3); s.stop(t + 0.09); }
  pad(t, fs, dur, v = 0.05) { const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(lerp(900, 2600, this.fin), t + dur * 0.5); lp.frequency.linearRampToValueAtTime(500, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.15); lp.connect(g).connect(this.music); for (const f of fs) for (const d of [-7, 5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur * 1.2); } }
  sched() {
    const c = this.ctx; if (c.state !== 'running') return; while (this.next < c.currentTime + 0.35) {
      const n = this.mood, F = this.fin, e = F > 0.4 ? 0.175 : lerp(0.185, 0.26, n), T = this.next, i = this.bar++; const L = 18 * e;
      if (F > 0.4) { const ph = SONG[FORM[i % FORM.length]]; let t = T; for (const [d, l] of ph) { this.tel(t, deg(d), 0.26, -0.2); this.tel(t + 0.012, deg(d + 7), 0.15, 0.3); if (l > 1) this.ney(t, deg(d) * 2, l * e, 0.045); t += l * e; } for (let k = 0; k < 2; k++) { const b = T + k * 9 * e; this.dum(b, 0.6); this.tek(b + 2 * e, 0.2); this.dum(b + 4 * e, 0.4); this.tek(b + 6 * e, 0.22); this.tek(b + 8 * e, 0.16); this.pad(b, [[D4 / 2, D4 * 0.75, D4 * 1.1892], [D4 * 0.445, D4 * 0.667, D4 * 0.891], [D4 * 0.595, D4 * 0.891, D4 * 1.1892], [D4 / 2, D4 * 0.75, D4]][(i * 2 + k) % 4], 9 * e, 0.05); } }
      else if (n < 0.55) { const rest = i % 14 > 11; if (!rest) { const ph = SONG[FORM[i % FORM.length]]; let t = T; for (const [d, l] of ph) { this.tel(t + (Math.random() - 0.5) * 0.008, deg(d), 0.30 + Math.random() * 0.05, -0.15); if (l > 1 && Math.random() < 0.55) this.tel(t + e, deg(d), 0.13, -0.1); if (l === 3 && Math.random() < 0.4) { this.tel(t + e * 2, deg(d + 1), 0.12); } t += l * e; } } for (let k = 0; k < 2; k++) { const b = T + k * 9 * e; this.tel(b, D4 / 2, 0.2, 0.2); this.tel(b + 6 * e, D4 * 0.75, 0.12, 0.2); this.dum(b, 0.34); this.tek(b + 2 * e, 0.09); this.tek(b + 4 * e, 0.09); this.dum(b + 6 * e, 0.2); this.tek(b + 8 * e, 0.07); } }
      else { const ph = NIGHT[i % 4]; let t = T; for (const [d, l] of ph) { this.ney(t, deg(d), l * e * 0.98, 0.10); t += l * e; } this.pad(T, [D4 / 4, D4 * 0.375, D4 / 2], L, 0.035); for (let k = 0; k < 6; k++) this.tel(T + k * 3 * e, deg([0, 4, 7, 4, 2, 4][k]) / (k % 2 ? 1 : 2), 0.10, 0.25); }
      this.next += L;
    }
  }
  loop(type, f, q, v, rate = 1) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b).connect(g).connect(this.fx); s.start(); return { g: g.gain, f: b.frequency, s }; }
  ambience() {
    const c = this.ctx; this.a = { water: this.loop('bandpass', 520, 0.6, 0.02, 0.6), wake: this.loop('bandpass', 900, 0.5, 0), wind: this.loop('lowpass', 240, 0.4, 0.05, 0.4), falls: this.loop('lowpass', 1500, 0.3, 0), crowd: this.loop('bandpass', 480, 1.6, 0, 0.35) };
    const m = (this.motor = { o: c.createOscillator(), o2: c.createOscillator(), g: c.createGain(), lp: c.createBiquadFilter() }); m.o.type = 'sawtooth'; m.o2.type = 'square'; m.lp.type = 'lowpass'; m.lp.frequency.value = 260; m.g.gain.value = 0; m.o.connect(m.lp); m.o2.connect(m.lp); m.lp.connect(m.g).connect(this.fx); m.o.start(); m.o2.start(); this.bt = 2; this.ct = 0;
  }
  update(dt, st) {
    if (!this.on || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, set = (p, v, k = 0.25) => p.setTargetAtTime(v, t, k), sp = Math.abs(st.v); this.mood = st.night; this.fin = st.fin;
    set(this.a.water.g, st.fly > 0.5 ? 0.004 : 0.022 + 0.01 * Math.sin(t * 1.7)); set(this.a.wake.g, st.fly > 0.5 ? 0.02 : clamp(sp / 15) * 0.075); set(this.a.wake.f, 700 + sp * 60); set(this.a.wind.g, 0.03 + 0.10 * st.fly); set(this.a.falls.g, 0.34 * Math.pow(clamp(1 - st.falls / 110), 2)); set(this.a.crowd.g, 0.05 * st.crowd * (0.8 + 0.2 * Math.sin(t * 0.7)));
    const f = 34 + sp * 3.6 + st.thr * 7; set(this.motor.o.frequency, f, 0.15); set(this.motor.o2.frequency, f * 0.502, 0.15); set(this.motor.g.gain, st.fly > 0.5 ? 0 : 0.018 + 0.035 * clamp(Math.abs(st.thr) + sp / 20), 0.2); set(this.motor.lp.frequency, 170 + sp * 22);
    this.bt -= dt; if (this.bt < 0) { this.bt = 0.8 + Math.random() * 3; if (st.night < 0.4) this.bird(); else if (st.fin < 0.3) this.cricket(); }
  }
  tone(f0, f1, dur, v, type = 'sine', t0 = 0, dest = this.fx) { if (!this.on) return; const c = this.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.03); }
  puff(f, dur, v, type = 'bandpass', q = 1, t0 = 0, f1 = f) { if (!this.on) return; const c = this.ctx, t = c.currentTime + t0, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.connect(b).connect(g).connect(this.fx); g.connect(this.rev); s.start(t, Math.random() * 3); s.stop(t + dur + 0.05); }
  bird() { const f = 2300 + Math.random() * 1900, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * 0.2), f * (0.75 + Math.random() * 0.6), 0.07 + Math.random() * 0.06, 0.012, 'sine', i * 0.12); }
  cricket() { for (let i = 0; i < 9; i++) this.tone(4300, 4250, 0.025, 0.008, 'triangle', i * 0.045); }
  quack() { for (let i = 0; i < 2 + Math.random() * 2; i++) { this.tone(520 + Math.random() * 90, 330, 0.12, 0.06, 'sawtooth', i * 0.16 + Math.random() * 0.03); } }
  horn() { for (const f of [233, 293, 349]) this.tone(f, f * 0.985, 0.75, 0.10, 'sawtooth'); this.tone(466, 460, 0.7, 0.04, 'square'); }
  tram() { for (let i = 0; i < 2; i++) for (const f of [1240, 2480, 3310]) this.tone(f, f * 0.995, 0.7, 0.02 / (f / 1240), 'sine', i * 0.28); }
  shutter() { this.puff(3800, 0.05, 0.5); this.puff(1500, 0.07, 0.45, 'bandpass', 1, 0.09); this.tone(180, 90, 0.05, 0.12, 'square', 0.02); }
  stamp() { this.tone(150, 55, 0.18, 0.5, 'sine'); this.puff(700, 0.12, 0.4, 'lowpass'); [0, 2, 4, 7].forEach((d, i) => this.tel(this.on ? this.ctx.currentTime + 0.12 + i * 0.09 : 0, deg(d) * 2, 0.28)); }
  pick() { this.tone(1150, 1160, 0.5, 0.09); this.tone(1725, 1735, 0.6, 0.06, 'sine', 0.06); this.tone(2310, 2320, 0.7, 0.04, 'sine', 0.12); }
  bump() { this.tone(110, 42, 0.28, 0.6, 'triangle'); this.puff(420, 0.22, 0.5, 'lowpass'); this.puff(1600, 0.35, 0.12, 'bandpass', 0.7, 0.05); }
  click() { this.tone(620, 480, 0.05, 0.08, 'triangle'); }
  splash(v = 0.6) { this.puff(1800, 0.9, v, 'lowpass', 0.5, 0, 300); this.puff(5000, 0.5, v * 0.3, 'highpass', 0.5, 0.05, 2500); }
  boom(d = 1) { this.tone(95, 34, 0.7, 0.4 * d, 'sine'); this.puff(900, 0.9, 0.22 * d, 'lowpass', 0.6, 0, 160); this.puff(5200, 0.8, 0.05 * d, 'highpass', 0.6, 0.25); }
  magic() { if (!this.on) return; for (let i = 0; i < 26; i++) this.tone(deg(i % 14) * 2, deg(i % 14) * 2.01, 1.4, 0.035, 'sine', i * 0.085); this.puff(200, 3.4, 0.35, 'bandpass', 0.7, 0, 3800); this.tone(48, 90, 3.2, 0.4, 'sine'); }
  /** Karaktere göre mırıltı */
  talk(f, n) { if (!this.on) return; const c = this.ctx; for (let i = 0; i < Math.min(n, 26); i++) { const t = c.currentTime + i * 0.085 + Math.random() * 0.02, o = c.createOscillator(), g = c.createGain(), b = c.createBiquadFilter(), fr = f * (0.86 + Math.random() * 0.34) * (i === n - 1 ? 0.85 : 1); o.type = 'sawtooth'; o.frequency.setValueAtTime(fr, t); o.frequency.linearRampToValueAtTime(fr * (0.92 + Math.random() * 0.16), t + 0.07); b.type = 'bandpass'; b.Q.value = 3.2; b.frequency.value = [560, 820, 1150, 1700, 700][Math.floor(Math.random() * 5)] * (f > 250 ? 1.25 : 1); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.014); g.gain.linearRampToValueAtTime(0.0001, t + 0.078); o.connect(b).connect(g).connect(this.fx); o.start(t); o.stop(t + 0.09); } }
}
