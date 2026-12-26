import { LEN, at } from '../world/river.js';
import { PEOPLE, STOPS } from '../game/story.js';

const IC = {
  album: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v14H4z"/><path d="m4 16 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8.8" r="1.3"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/></svg>',
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  stone: '<svg viewBox="0 0 26 24"><path d="M5 15 3 9l6-6 8-1 6 6-1 8-7 6-7-2z" fill="#fff" stroke="#8d9a94" stroke-width="1.6"/><path d="m9 3 3 7 11-2M12 10l-1 10M12 10 4 13" fill="none" stroke="#c3ccc4" stroke-width="1.4"/></svg>',
};
const $ = (s, r = document) => r.querySelector(s);
export const stampHTML = (st, i, img) => `<div class="stamp ${img ? '' : 'empty'}">${img ? `<span class="pic" style="background-image:url(${img})"></span>` : `<span class="pic">${i + 1}</span>`}<div class="bt"><span>${st.name}</span><span>${i + 1}</span></div></div>`;

export class UI {
  constructor(h) {
    this.h = h; this.face = {}; const u = (this.root = $('#ui'));
    u.innerHTML = `
    <div id="mark" class="hide"><i></i></div>
    <div id="view" class="hide"><div class="fr"><div class="thirds"></div></div><div class="cap"></div><div class="tip"><span class="kb"><kbd>Fare</kbd> nişan al</span><span class="kb"><kbd>Teker</kbd> yakınlaş</span><span class="kb"><kbd>Boşluk</kbd> çek</span><span class="kb"><kbd>F</kbd> vazgeç</span></div></div>
    <div id="goal" class="hide"><b></b><small></small></div>
    <div id="tools" class="hide"><div id="stones" title="Lületaşı">${IC.stone}<span>0</span></div><button data-a="album" aria-label="Pul albümü ve harita" title="Pul albümü (Tab)">${IC.album}</button><button data-a="set" aria-label="Ayarlar" title="Ayarlar (Esc)">${IC.gear}</button><button data-a="full" class="kb" aria-label="Tam ekran" title="Tam ekran">${IC.full}</button></div>
    <div id="river" class="hide"></div>
    <div id="hint" class="hide"></div>
    <div id="talk" class="hide" role="status"><img alt=""><div><b></b><p></p></div></div>
    <div id="touch"><div id="stick"><i></i></div><div class="bt2"><button class="fl" data-h="rise">Yüksel</button><button class="fl" data-h="sink">Alçal</button><button class="ph" data-t="photo">Foto</button><button data-t="boost">Hızlı</button><button data-t="horn">Korna</button></div></div>
    <div id="bars"></div><div id="flash"></div><div id="big" class="hide"><b>Tuttu!</b></div>
    <div id="card" class="hide"></div>
    <div id="album" class="panel hide" role="dialog" aria-label="Pul albümü"><div class="in"><header><h2>Pul albümü</h2><button class="x" data-a="close" aria-label="Kapat">×</button></header><div class="grid"></div><p class="note">Bir pula basınca tekne o iskeleye gider. Harita bir masaldır: Sazova, Şelale Park ve Yazılıkaya gerçekte Porsuk’un kıyısında değil, ama Eskişehir gezisinde hepsi yolunun üstünde olsun.</p></div></div>
    <div id="set" class="panel hide" role="dialog" aria-label="Ayarlar"><div class="in"><header><h2>Ayarlar</h2><button class="x" data-a="close" aria-label="Kapat">×</button></header><div class="set"><label>Müzik<input id="v-music" type="range" min="0" max="1" step=".05"></label><label>Ses efektleri<input id="v-fx" type="range" min="0" max="1" step=".05"></label><label>Görüntü kalitesi<span class="seg" id="q"></span></label><label id="hourbox">Günün saati<input id="v-hour" type="range" min="15" max="22" step=".1"></label></div><p class="note" id="qnote"></p><div class="klist kb" style="margin-top:20px">${[['W A S D', 'tekneyi sür'], ['Shift', 'tam yol'], ['F', 'fotoğraf makinesi'], ['H', 'korna'], ['Tab', 'pul albümü'], ['Boşluk', 'konuşmayı geç'], ['Fare', 'etrafa bak'], ['R', 'tekneyi düzelt'], ['Q / E', 'alçal / yüksel (uçarken)']].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</div></div></div>
    <div id="end" class="panel hide" role="dialog" aria-label="Yolculuk bitti"><div class="in"></div></div>
    <div id="title" class="hide"><h1>Ya Tutarsa?</h1><p>Porsuk’ta bir tekne, dokuz pulluk bir Eskişehir serisi ve çaya yoğurt mayası çalmaya kararlı bir Nasreddin Hoca. Dümende sen varsın.</p><div class="row"><button class="cta" id="go">Dümene geç</button><div class="keys kb"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> sür</span><span><kbd>Shift</kbd> tam yol</span><span><kbd>F</kbd> fotoğraf</span><span><kbd>H</kbd> korna</span></div></div></div>
    <div id="load"><svg viewBox="0 0 190 150"><g class="spoon"><path d="M95 8v74" stroke="#b9814e" stroke-width="8" stroke-linecap="round"/></g><path d="M18 62h154c0 48-24 78-77 78S18 110 18 62Z" fill="#c77b45"/><clipPath id="k"><path d="M24 60h142c0 44-22 74-71 74S24 104 24 60Z"/></clipPath><g clip-path="url(#k)"><g class="milk" style="transform:translateY(74px)"><path d="M0 66q24-9 48 0t48 0 48 0 48 0v90H0z" fill="#fdf8ea"/></g></g><path d="M12 58h166" stroke="#e29a63" stroke-width="9" stroke-linecap="round"/></svg><p>Kazan ısınıyor</p></div>`;
    this.el = Object.fromEntries(['mark', 'view', 'goal', 'tools', 'river', 'hint', 'talk', 'card', 'album', 'set', 'end', 'title', 'load', 'big', 'bars', 'flash', 'stones', 'touch'].map((k) => [k, $('#' + k)]));
    u.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) { h.click(); const a = b.dataset.a; a === 'close' ? this.close() : a === 'album' ? this.open('album') : a === 'set' ? this.open('set') : a === 'full' ? this.full() : a.startsWith('go:') && h.travel(a.slice(3)); } });
    $('#go').onclick = () => h.play(); this.el.talk.onclick = () => h.skip(); for (const k of ['album', 'set']) this.el[k].addEventListener('pointerdown', (e) => e.target === this.el[k] && this.close());
    this.riverMap(); if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  }
  show(k, on = true) { this.el[k].classList.toggle('hide', !on); }
  progress(f, t) { $('.milk', this.el.load).style.transform = `translateY(${74 * (1 - f)}px)`; if (t) $('p', this.el.load).textContent = t; }
  full() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()?.catch(() => {}); } catch { /* çerçeve izin vermeyebilir */ } }
  riverMap() {
    const X = (s) => { const p = at(s); return [((p.x + 1000) / 2000) * 960 + 20, 28 + p.z * 0.17]; }; let d = ''; for (let s = 60; s <= LEN; s += 22) { const [x, y] = X(s); d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }
    this.X = X; this.el.river.innerHTML = `<svg viewBox="0 0 1000 58"><path d="${d}" fill="none" stroke="#082930" stroke-opacity=".7" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#5fb3ac" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" id="rv"/>${STOPS.map((s, i) => { const [x, y] = X(Math.min(s.s, LEN - 6)); const o = i === 2 ? -5 : i === 3 ? 6 : 0; return `<g id="st${i}" transform="translate(${x + o} ${y})"><circle r="10.5" fill="#0d3a43" stroke="#fdf8ea" stroke-width="2.5"/><text y="4.5" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fdf8ea">${i + 1}</text></g>`; }).join('')}<g id="me"><path d="M12 0-8-7.5-4 0-8 7.5Z" fill="#f6b93b" stroke="#2a1c02" stroke-width="1.8" stroke-linejoin="round"/></g></svg>`; this.me = $('#me'); this.rv = $('#rv');
  }
  boat(s, a, done, cur) { const [x, y] = this.X(s); this.me.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - 0).toFixed(1)}) rotate(${((-a * 180) / Math.PI).toFixed(0)}) scale(1.35)`); const k = done.join() + cur; if (k !== this._k) { this._k = k; STOPS.forEach((st, i) => { const c = $(`#st${i} circle`), t = $(`#st${i} text`), d = done.includes(st.id); c.setAttribute('fill', d ? '#fdf8ea' : st.id === cur ? '#bf3427' : '#0d3a43'); t.setAttribute('fill', d ? '#14272b' : '#fdf8ea'); }); } }
  goal(t, s) { const g = this.el.goal; if (this._g !== t + s) { this._g = t + s; $('b', g).textContent = t; $('small', g).innerHTML = s; } this.show('goal', !!t); }
  hint(html) { if (html !== this._h) { this._h = html; if (html) this.el.hint.innerHTML = html; } this.show('hint', !!html); }
  mark(x, y, t, on) { this.show('mark', on); if (on) { const m = this.el.mark; m.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -130%)`; m.firstChild.textContent = t; } }
  say(who, txt) { const t = this.el.talk; if (!who) return this.show('talk', false); $('img', t).src = this.face[who] || ''; $('b', t).textContent = PEOPLE[who]; $('p', t).textContent = txt; this.show('talk', true); }
  view(on, ok, txt) { this.show('view', on); this.el.view.classList.toggle('ok', !!ok); if (on) $('.cap', this.el.view).textContent = txt; }
  flash() { const f = this.el.flash; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  stones(n, tot) { $('span', this.el.stones).textContent = `${n}/${tot}`; const e = this.el.stones; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  card(i, img, stars, first, cb) { const st = STOPS[i], c = this.el.card; c.innerHTML = `<div class="in">${stampHTML(st, i, img)}<div class="tx"><h2>${st.name}</h2><div class="st" aria-label="${stars} yıldız">${'★'.repeat(stars)}<i>${'★'.repeat(3 - stars)}</i></div><p>${st.fact}</p><button class="cta">${first ? 'Albüme yapıştır' : 'Yenisini yapıştır'}</button></div></div>`; this.show('card', true); const f = () => { this.show('card', false); cb(); }; $('.cta', c).onclick = f; this._card = f; setTimeout(() => $('.cta', c)?.focus({ preventScroll: true }), 60); }
  album(ph) { $('.grid', this.el.album).innerHTML = STOPS.map((s, i) => `<button data-a="go:${s.id}">${stampHTML(s, i, ph[s.id]?.img)}<span class="go">${ph[s.id] ? '★'.repeat(ph[s.id].stars) + ' &nbsp;Tekrar git' : s.hint}</span></button>`).join(''); }
  open(k) { this.h.pause(true, k); this.show(k, true); this.cur = k; $('.x', this.el[k])?.focus({ preventScroll: true }); }
  close() { if (!this.cur) return; this.show(this.cur, false); this.cur = null; this.h.pause(false); }
  end({ rank, ph, stones, tot, stars }, cb) { const e = $('.in', this.el.end); e.innerHTML = `<div class="rank">${rank}</div><dl><div><dt>Yıldız</dt><dd>${stars}/27</dd></div><div><dt>Lületaşı</dt><dd>${stones}/${tot}</dd></div><div><dt>Tutan maya</dt><dd>1/1</dd></div></dl><div class="strip">${STOPS.map((s, i) => stampHTML(s, i, ph[s.id]?.img)).join('')}</div><p class="q">“Sevelim, sevilelim, dünya kimseye kalmaz.”<br><span style="font:600 15px var(--body);color:#cfe3dc">Yunus Emre, Eskişehirli bir komşu</span></p><div class="row"><button class="cta" id="free">Serbest gez ve uç</button></div>`; this.show('end', true); $('#free').onclick = () => { this.show('end', false); cb(); }; }
}
