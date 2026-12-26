import '@fontsource-variable/fraunces/soft.css';
import '@fontsource-variable/figtree';
import './ui/style.css';
import { Engine, TIERS } from './engine.js';
import { UI } from './ui/ui.js';
import { Audio } from './audio.js';
import { Game } from './game/game.js';
import { Input } from './game/input.js';
import { clamp } from './core/util.js';
import { query } from './world/river.js';

const canvas = document.getElementById('gl'), au = new Audio(); let G = null, e = null;
const ui = new UI({ click: () => au.click(), play: () => G && G.play(), skip: () => G && G.skip(), pause: (on, k) => { if (!G) return; G.pause(on); if (on && k === 'album') ui.album(G.ph); if (on && k === 'set') settings(); }, travel: (id) => G && G.travel(id) });
const $ = (id) => document.getElementById(id);

function settings() {
  $('v-music').value = au.vol.music; $('v-fx').value = au.vol.fx; $('hourbox').style.display = G.free ? '' : 'none'; $('v-hour').value = G.hour; const opts = [['auto', 'Otomatik'], ...Object.entries(TIERS).map(([k, t]) => [k, t.name])];
  $('q').innerHTML = opts.map(([k, n]) => `<button data-q="${k}" aria-pressed="${e.auto ? k === 'auto' : k === e.tier}">${n}</button>`).join(''); $('qnote').textContent = `Şu an: ${TIERS[e.tier].name.toLocaleLowerCase('tr')} kalite, ${canvas.width}×${canvas.height}, saniyede yaklaşık ${Math.min(240, Math.round(1000 / e.ema))} kare.`;
}
$('v-music').oninput = (x) => { au.vol.music = +x.target.value; au.setVol(); }; $('v-fx').oninput = (x) => { au.vol.fx = +x.target.value; au.setVol(); }; $('v-hour').oninput = (x) => { G.hour = +x.target.value; G.sh = G.hour; e.sky.setHour(G.hour); };
$('q').onclick = (x) => { const k = x.target.dataset.q; if (!k) return; e.auto = k === 'auto'; e.cap = undefined; e.setTier(k === 'auto' ? e.guess() : k); settings(); };

async function boot() {
  try { e = new Engine(canvas); } catch (err) { document.querySelector('#load p').textContent = 'Bu tarayıcıda WebGL açılamadı. Donanım hızlandırmayı açıp sayfayı yenile.'; console.error(err); return; }
  e.q = (x, z) => query(x, z, -1, {}); await e.build((f, t) => ui.progress(f, t)); ui.progress(0.9, 'Tekne suya iniyor'); G = new Game(e, ui, au); G.input = new Input(canvas, (a, x) => G.act(a, x)); if (import.meta.env.DEV) window.__g = { e, G, ui, au };
  addEventListener('resize', () => e.resize()); document.addEventListener('visibilitychange', () => au.suspend(document.hidden)); canvas.addEventListener('webglcontextlost', (x) => { x.preventDefault(); location.reload(); });
  await new Promise((r) => setTimeout(r, 30)); G.title(); await e.compile(); ui.face = e.portraits(e.boat.cast); ui.progress(1, 'Hazır'); let last = performance.now();
  const loop = (now) => { requestAnimationFrame(loop); const ms = now - last; last = now; if (G.hold) return; const rt = clamp(ms / 1000, 0, 0.1), dt = Math.min(rt, 0.05); step(dt, rt); e.adapt(ms); };
  const step = (dt, rt = dt) => { G.update(dt, rt); e.frame(G.paused ? 0 : dt, G.t); if (G.shot) G.took(); }; if (import.meta.env.DEV) window.__step = step; step(0.016); step(0.016); requestAnimationFrame((t) => { last = t; loop(t); }); setTimeout(() => ui.show('load', false), 250); if (import.meta.env.DEV) import('./debug.js').then((m) => m.debug());
}
boot().catch((err) => { console.error(err); document.querySelector('#load p').textContent = 'Tekne suya inemedi. Sayfayı yenile; sürerse tarayıcıyı güncelle.'; });
