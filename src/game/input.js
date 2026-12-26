import { clamp } from '../core/util.js';

/* Klavye, fare, dokunma ve oyun kolu */
export class Input {
  constructor(canvas, on) {
    this.k = new Set(); this.on = on; this.dx = this.dy = 0; this.wheel = 0; this.sx = this.sy = 0; this.tb = false; this.drag = false; this.edge = [0, 0]; this.pad = {};
    const map = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'boost', ShiftRight: 'boost', KeyE: 'rise', KeyQ: 'sink' };
    const act = { KeyF: 'photo', KeyH: 'horn', Space: 'ok', Enter: 'ok', Tab: 'album', KeyM: 'album', Escape: 'esc', KeyR: 'reset' };
    addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const inUI = e.target.closest && e.target.closest('input'); if (map[e.code] && !inUI) { this.k.add(map[e.code]); if (e.code.startsWith('Arrow')) e.preventDefault(); } if (act[e.code] && !(inUI && e.code !== 'Escape')) { const btn = e.target.tagName === 'BUTTON' && act[e.code] === 'ok'; if (!btn) { e.preventDefault(); if (!e.repeat) on(act[e.code]); } } });
    addEventListener('keyup', (e) => map[e.code] && this.k.delete(map[e.code])); addEventListener('blur', () => { this.k.clear(); this.drag = false; });
    canvas.addEventListener('pointerdown', (e) => { this.drag = true; this.px = e.clientX; this.py = e.clientY; this.moved = 0; this.t0 = performance.now(); this.type = e.pointerType; try { canvas.setPointerCapture(e.pointerId); } catch { /* yok say */ } this.pid = e.pointerId; });
    canvas.addEventListener('pointermove', (e) => { if (document.pointerLockElement === canvas) { this.dx += e.movementX; this.dy += e.movementY; return; } this.edge = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; if (this.drag && e.pointerId === this.pid) { const x = e.clientX - this.px, y = e.clientY - this.py; this.moved += Math.abs(x) + Math.abs(y); this.dx += x * (this.type === 'touch' ? 1.5 : 1); this.dy += y * (this.type === 'touch' ? 1.5 : 1); this.px = e.clientX; this.py = e.clientY; } else if (this.free && e.pointerType === 'mouse') { this.dx += e.movementX * 0.8; this.dy += e.movementY * 0.8; } });
    const up = (e) => { if (this.drag && e.type === 'pointerup' && this.moved < 8 && performance.now() - this.t0 < 350) on('tap', e.pointerType); this.drag = false; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 60); }, { passive: false }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    const st = document.getElementById('stick'), nub = st.firstElementChild; const mv = (e) => { const r = st.getBoundingClientRect(), x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1), y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1); this.sx = Math.abs(x) < 0.12 ? 0 : x; this.sy = Math.abs(y) < 0.12 ? 0 : -y; nub.style.transform = `translate(${x * 38}px, ${y * 38}px)`; };
    st.addEventListener('pointerdown', (e) => { st.setPointerCapture(e.pointerId); mv(e); this.st = true; }); st.addEventListener('pointermove', (e) => this.st && mv(e)); const off = () => { this.st = false; this.sx = this.sy = 0; nub.style.transform = ''; }; st.addEventListener('pointerup', off); st.addEventListener('pointercancel', off);
    document.querySelectorAll('[data-t]').forEach((b) => { const a = b.dataset.t; b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (a === 'boost') { this.tb = !this.tb; b.style.background = this.tb ? '#f6b93b' : ''; b.style.color = this.tb ? '#2a1c02' : ''; } else on(a === 'photo' ? 'photoTouch' : a); }); });
    document.querySelectorAll('[data-h]').forEach((b) => { const a = b.dataset.h; b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* yok say */ } this.k.add(a); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => this.k.delete(a)); });
  }
  poll() {
    const k = this.k, h = (a) => (k.has(a) ? 1 : 0); let t = h('up') - h('down') + this.sy, r = h('right') - h('left') + this.sx, boost = k.has('boost') || this.tb, v = h('rise') - h('sink');
    const p = navigator.getGamepads && [...navigator.getGamepads()].find((g) => g && g.connected); if (p) { const dz = (x) => (Math.abs(x) < 0.15 ? 0 : x); r += dz(p.axes[0] || 0); t += (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0) - dz(p.axes[1] || 0); this.dx += dz(p.axes[2] || 0) * 9; this.dy += dz(p.axes[3] || 0) * 7; boost ||= p.buttons[5]?.pressed; for (const [i, a] of [[0, 'ok'], [2, 'photo'], [3, 'album'], [1, 'horn'], [9, 'esc']]) { const d = p.buttons[i]?.pressed; if (d && !this.pad[i]) this.on(a); this.pad[i] = d; } }
    const o = { t: clamp(t, -1, 1), r: clamp(r, -1, 1), boost, v, dx: this.dx, dy: this.dy, wheel: this.wheel }; this.dx = this.dy = this.wheel = 0; return o;
  }
}
