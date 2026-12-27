// Everything on top of the 3D view: the in-game display, menus, and upgrade cards.
import { V, G, clamp } from './util.js';
import { UPGRADES, WEAPONS, KIND_COLOR, KIND_NAME, DIFF } from './upgrades.js';
import { KIND } from './stages.js';

const $ = (i) => document.getElementById(i), v = V();
const RANK = [['D', 'Warming up', '#a9b0d8'], ['C', 'Moving', '#5ff2ff'], ['B', 'Flowing', '#5dff9b'], ['A', 'Blazing', '#ffd23f'], ['S', 'Savage', '#ff8a1f'], ['SS', 'Unreal', '#ff2f7e'], ['SSS', 'Untouchable', '#ffffff']];
export const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const lv = (n, max, add) => `<span class="lv">${Array.from({ length: max }, (_, i) => `<u class="${i < n ? 'on' : i === n && add ? 'new' : ''}"></u>`).join('')}</span>`;
const btn = (id, t, c = '') => `<button class="btn ${c}" id="${id}"><span>${t}</span></button>`;

export class UI {
  constructor() {
    this.scr = $('scr'); this.c = {}; this.nums = Array.from({ length: 16 }, () => { const e = document.createElement('div'); e.style.opacity = 0; $('nums').append(e); return { e, t: 9, p: V(), dx: 0 }; }); this.ni = 0;
    this.arr = Array.from({ length: 5 }, () => { const e = document.createElement('div'); e.innerHTML = '<svg viewBox="0 0 26 26"><path d="M13 2.5c.8 0 1.5.5 1.9 1.2l8 15.4c.8 1.6-.7 3.3-2.4 2.7L13 19l-7.5 2.8c-1.700.6-3.200-1.100-2.400-2.700l8-15.400c.4-.7 1.100-1.200 1.900-1.200z"/></svg><b></b>'; e.a = e.firstChild; e.b = e.lastChild; $('arrows').append(e); return e; });
    this.scr.addEventListener('pointerover', (e) => { if (e.target.closest?.('button') && e.pointerType === 'mouse') G.snd.play('ui'); });
  }
  set(k, x) { if (this.c[k] !== x) { this.c[k] = x; return true; } return false; }
  text(id, t) { if (this.set(id, t)) $(id).textContent = t; }
  fill(id, k) { k = clamp(k, 0, 1); if (this.set(id, Math.round(k * 400))) $(id).style.transform = `scaleX(${k})`; }
  play(on) { $('hud').hidden = !on; $('touch').hidden = !on; if (on) { this.scr.replaceChildren(); this.scr.className = ''; G.inp.layout(); } }

  hud(dt) {
    const P = G.player, R = G.run, S = P.st, h = G.stage.hud(); this.fill('hpF', R.hp / S.maxHp); this.gh = Math.max(R.hp, (this.gh ?? R.hp) - dt * 38); this.fill('hpG', this.gh / S.maxHp); this.text('hpT', `${Math.ceil(R.hp)}`); this.fill('drF', R.drive); G.driveReady = R.drive >= 1 && P.driveT <= 0; if (this.set('dr', G.driveReady)) { document.querySelector('.dr').classList.toggle('full', G.driveReady); $('tO').classList.toggle('up', G.driveReady); }
    if (this.set('pl', P.lines * 100 + S.lines)) $('pl').innerHTML = '<s></s>'.repeat(S.lines).replace(/<s>/g, ((i) => () => (i++ < P.lines ? '<s class="on">' : '<s>'))(0)); if (this.set('pd', P.dashes * 100 + S.dashes)) $('pd').innerHTML = '<s></s>'.repeat(S.dashes).replace(/<s>/g, ((i) => () => (i++ < P.dashes ? '<s class="on">' : '<s>'))(0));
    this.text('oM', h.main); this.text('oS', h.sub); this.fill('oF', h.k); if (this.set('ob', !!h.boss + !!h.free * 2)) { $('obj').classList.toggle('boss', !!h.boss); document.querySelector('.ob').hidden = !!h.free; } this.text('oT', h.free ? '' : h.par ? `${time(h.time)}${h.time < h.par ? `, bonus under ${time(h.par)}` : ''}` : time(h.time)); if (this.set('ow', !!h.warn)) $('oT').classList.toggle('warn', !!h.warn);
    if (this.set('win', P.state === 'swing' && P.win)) $('tJ').classList.toggle('win', P.state === 'swing' && P.win);
    const r = Math.min(6, Math.floor(P.style)); if (this.set('sR', r)) { $('sR').textContent = RANK[r][0]; $('sW').textContent = RANK[r][1]; $('sty').style.color = RANK[r][2]; $('sR').animate?.([{ transform: 'scale(1.6)' }, { transform: 'none' }], 160); } this.fill('sF', P.style - r); if (this.set('so', P.style > 0.12)) $('sty').classList.toggle('on', P.style > 0.12); this.text('cb', P.combo > 1 ? `${P.combo} hits` : '');
    const low = R.hp / S.maxHp < 0.3 && !P.dead; this.vg = Math.max((this.vg || 0) - dt * 2.4, low ? 0.35 + 0.15 * Math.sin(G.real * 6) : 0); if (this.set('vg', Math.round(this.vg * 40))) $('vig').style.opacity = this.vg;
    this.numbers(dt); this.arrows(); this.radar();
  }
  // Where a point in the world lands on screen.
  proj(p) { const c = G.cam.c; v.copy(p).applyMatrix4(c.matrixWorldInverse); const back = v.z > -0.5; v.applyMatrix4(c.projectionMatrix); return [(v.x * 0.5 + 0.5) * G.W, (-v.y * 0.5 + 0.5) * G.H, back]; }
  num(p, n, crit, kind) { if (G.opt.nums === false) return; const q = this.nums[this.ni = (this.ni + 1) % 16]; q.t = 0; q.p.copy(p); q.p.y += 1.2; q.dx = (Math.random() - 0.5) * 70; q.e.textContent = Math.max(1, Math.round(n)); q.e.style.color = kind === 'fire' ? '#ff9a4a' : crit ? '#ffd23f' : '#fff'; q.s = crit ? 1.5 : kind ? 0.8 : 1; }
  numbers(dt) { for (const q of this.nums) { if (q.t > 0.65) { if (!q.off) { q.off = true; q.e.style.opacity = 0; } continue; } q.off = false; q.t += dt; const [x, y, b] = this.proj(q.p), u = q.t / 0.65; q.e.style.opacity = b ? 0 : 1 - u * u; q.e.style.transform = `translate(${x + q.dx * u}px,${y - 46 * Math.sqrt(u)}px) scale(${q.s * (1 + 0.6 * Math.max(0, 1 - u * 6))})`; } }
  arrows() {
    const P = G.player.pos, L = [], off = (x, y, b) => b || x < 20 || y < 20 || x > G.W - 20 || y > G.H - 20, add = (p, rank, col) => { const [x, y, b] = this.proj(p); if (off(x, y, b)) { let dx = x - G.W / 2, dy = y - G.H / 2; if (b) { dx = -dx; dy = Math.abs(dy) + 60; } L.push([rank, p.distanceTo(P), Math.atan2(dx, -dy), 1, 0, col]); } };
    for (const e of G.enemies) if (e.alive && !e.hidden && e.type !== 'dummy') add(e.pos, e.threat > 0 ? 0 : e.target || e.boss ? 1 : 2, e.target || e.elite ? '#ffd23f' : '#ff4a3a'); L.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (let i = 0; i < L.length; i++) for (let j = L.length - 1; j > i; j--) if (Math.abs(Math.atan2(Math.sin(L[i][2] - L[j][2]), Math.cos(L[i][2] - L[j][2]))) < 0.36) { L[i][3]++; L[i][1] = Math.min(L[i][1], L[j][1]); L.splice(j, 1); } if (L.length > 4) L.length = 4;
    const hu = G.stage.hunter; if (hu && !G.stage.done) add(hu.pos, 1, '#ff4fd8'); const g = G.stage.gates[G.stage.gi]; if (g) add(g, 0, '#5dff9b');
    this.arr.forEach((e, i) => { const q = L[i]; if (!q) { if (this.set('a' + i, 0)) e.style.opacity = 0; return; } const an = q[2], dx = Math.sin(an), dy = -Math.cos(an), rx = G.W * 0.27, ry = G.H * 0.35, k = 1 / Math.hypot(dx / rx, dy / ry); this.c['a' + i] = 1; e.style.opacity = 1; e.style.color = q[5]; e.style.transform = `translate(${G.W / 2 + dx * k}px,${G.H / 2 + dy * k}px)`; e.a.style.transform = `rotate(${an}rad) scale(${q[0] === 0 ? 1.2 : 0.9})`; e.b.style.transform = `translate(${-Math.sin(an) * 25}px,${Math.cos(an) * 23}px)`; const m = `${Math.round(q[1])}m${q[3] > 1 ? ` ×${q[3]}` : ''}`; if (e.m !== m) { e.m = m; e.b.textContent = m; } });
  }
  // Round map of everything near you. Up is the way the camera faces.
  radar() {
    const c = this.rc ||= $('rad').getContext('2d'), P = G.player.pos, y = G.cam.yaw, S = 104, R = 94, K = R / 120; c.clearRect(0, 0, 208, 208); c.beginPath(); c.arc(S, S, R, 0, 7); c.fillStyle = '#070620a8'; c.fill(); c.strokeStyle = '#ffffff30'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.arc(S, S, R * 0.5, 0, 7); c.strokeStyle = '#ffffff18'; c.stroke();
    c.beginPath(); c.moveTo(S, S); c.arc(S, S, R, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); c.fillStyle = '#ffffff12'; c.fill();
    const dot = (p, col, r) => { const dx = p.x - P.x, dz = p.z - P.z, f = Math.sin(y) * dx + Math.cos(y) * dz, s = -Math.cos(y) * dx + Math.sin(y) * dz, l = Math.hypot(f, s) * K, k = l > R - 9 ? (R - 9) / l : 1, X = S + s * K * k, Y = S - f * K * k, up = p.y - P.y; c.globalAlpha = k < 1 ? 0.75 : 1; c.fillStyle = col; c.beginPath(); if (up > 9) { c.moveTo(X, Y - r * 1.5); c.lineTo(X + r * 1.2, Y + r); c.lineTo(X - r * 1.2, Y + r); } else if (up < -9) { c.moveTo(X, Y + r * 1.5); c.lineTo(X + r * 1.2, Y - r); c.lineTo(X - r * 1.2, Y - r); } else c.arc(X, Y, r, 0, 7); c.fill(); c.globalAlpha = 1; };
    const g = G.stage.gates[G.stage.gi]; if (g) dot(g, '#5dff9b', 9); for (const e of G.enemies) if (e.alive && !e.hidden) dot(e.pos, e.target || e.elite || e.type === 'core' ? '#ffd23f' : e.type === 'dummy' ? '#ff9a3a' : '#ff4a3a', e.boss || e.elite || e.target || e.type === 'brute' ? 9 : 6.5); if (G.stage.hunter && !G.stage.done) dot(G.stage.hunter.pos, '#ff4fd8', 11);
    c.fillStyle = '#5ff2ff'; c.beginPath(); c.moveTo(S, S - 11); c.lineTo(S + 8, S + 8); c.lineTo(S, S + 4); c.lineTo(S - 8, S + 8); c.fill();
  }
  pop(t, c = 'hero') { const now = G.real; if (this.lp === t && now - this.lpt < 0.5) return; this.lp = t; this.lpt = now; const e = document.createElement('div'); e.textContent = t; e.className = c === 'gold' ? 'goldc' : c; const p = $('pops'); p.append(e); while (p.children.length > 2) p.firstChild.remove(); setTimeout(() => e.remove(), 950); }
  hurt() { this.vg = 1; }
  flash(a = 0.7, d = 350) { $('flash').animate?.([{ opacity: a }, { opacity: 0 }], d); }
  hint(h) { const e = $('hint'); if (h) { e.innerHTML = h; e.classList.add('on'); } else e.classList.remove('on'); }
  intro(st) { const e = $('card'); e.classList.remove('on'); void e.offsetWidth; e.innerHTML = `<h2>${st.p.name}</h2><p>${st.p.kind === 'free' ? 'Practice moving. Nothing here can hurt you.' : st.p.boss ? st.tip : KIND[st.p.kind][0] + '. ' + st.tip}</p>`; e.classList.add('on'); }

  // ---------- menus ----------
  show(html, on = {}, cls = '') {
    $('touch').hidden = $('hud').hidden = true; this.scr.className = cls; this.scr.innerHTML = html; this.scr.scrollTop = 0; const at = performance.now(); for (const id in on) { const e = $(id); if (e) e.onclick = () => { if (performance.now() - at < (cls === 'guard' ? 420 : 120)) return; G.snd.start(); G.snd.play('ok'); on[id](); }; } const f = this.scr.querySelector('.main,.pick,button'); if (G.inp.dev !== 'touch') f?.focus({ preventScroll: true });
  }
  nav(q) {
    const B = [...this.scr.querySelectorAll('button,input')]; if (!B.length) return; let c = document.activeElement; if (!B.includes(c)) { B[0].focus(); return; } if (q === 'ok') { c.click(); return; } if (q === 'back') { this.scr.querySelector('[data-back]')?.click(); return; }
    if (c.type === 'range' && (q === 'left' || q === 'right')) { c.value = +c.value + (q === 'left' ? -1 : 1) * (+c.step || 1) * 2; c.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const mid = (e) => { let x = 0, y = 0, n = e; while (n && n !== this.scr) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x + e.offsetWidth / 2, y + e.offsetHeight / 2]; }, [x, y] = mid(c), D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[q]; let best = null, bs = 1e9; for (const e of B) if (e !== c) { const [a, b] = mid(e), dx = a - x, dy = b - y, f = dx * D[0] + dy * D[1], s = Math.abs(dx * D[1]) + Math.abs(dy * D[0]); if (f > 6 && f + s * 2 < bs) { bs = f + s * 2; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); G.snd.play('ui'); }
  }
  title(o) {
    const b = o.best, D = G.opt.diff; this.show(`<section class="panel title"><h1>Neon City</h1><p class="lead">Swing. Launch. Never stop moving.</p>
      <div class="row" role="group" aria-label="Difficulty">${Object.entries(DIFF).map(([k, d]) => `<button class="btn sm" id="d_${k}" aria-pressed="${k === D}"><span>${d.name}</span></button>`).join('')}</div><p class="lead" id="dT" style="font-size:18px;min-height:2.7em">${DIFF[D].text}</p>
      <div class="row">${o.save ? btn('go', `Continue, stage ${o.save.stage + 1}`, 'main') + btn('new', 'New run') : btn('new', 'Start run', 'main')}${btn('end', 'Endless')}${btn('free', 'Practice')}</div>
      <div class="row" style="margin-top:10px">${btn('how', 'Controls', 'sm')}${btn('opt', 'Settings', 'sm')}</div>${b.score ? `<p class="note">Best run ${b.score.toLocaleString()} points${b.wave ? `, best endless wave ${b.wave}` : ''}</p>` : ''}</section>`,
      { go: o.go, new: o.new, end: o.end, free: o.free, how: () => this.how(() => this.title(o)), opt: () => this.settings(() => this.title(o)), ...Object.fromEntries(Object.keys(DIFF).map((k) => ['d_' + k, () => { G.opt.diff = k; G.saveOpt(); for (const q in DIFF) $('d_' + q).setAttribute('aria-pressed', q === k); $('dT').textContent = DIFF[k].text; }])) }, 'clear');
  }
  cards(o) {
    const L = G.run.levels; this.show(`<section class="panel"><h2>${o.title}</h2>${o.sub ? `<p class="bon">${o.sub}</p>` : ''}${o.stats ? `<div class="st4">${o.stats.map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('')}</div>` : ''}<div class="cards" style="--n:${o.cards.length}">${o.cards.map((c, i) => `<button class="pick" id="p${i}" style="--k:${KIND_COLOR[c.kind]}"><small>${c.weapon ? 'New weapon' : KIND_NAME[c.kind]}</small><strong>${c.name}</strong><p>${c.text}</p>${c.weapon ? '' : lv(L[c.id] || 0, c.max, true)}</button>`).join('')}</div></section>`, Object.fromEntries(o.cards.map((c, i) => ['p' + i, () => o.pick(c)])), 'guard');
  }
  pause(o) {
    const R = G.run, S = G.player.st, own = Object.entries(R.levels).filter((x) => x[1]); this.show(`<section class="panel"><h2>Paused</h2><div class="row" style="margin:8px 0 14px">${btn('res', 'Keep going', 'main')}${btn('how', 'Controls')}${btn('opt', 'Settings')}${btn('quit', 'Leave')}</div>
      <div class="two"><div><strong>Weapon</strong><div class="row" style="margin:6px 0 12px">${R.weapons.map((w) => `<button class="btn sm" id="w_${w}" aria-pressed="${w === R.weapon}"><span>${WEAPONS[w].name}</span></button>`).join('')}</div><p class="note" style="margin:0" id="wN">${WEAPONS[R.weapon].note}. ${R.weapons.length < 2 ? 'Find more weapons in upgrade picks.' : ''}</p>
      <div class="st4" style="margin-top:12px"><div><b>${Math.round(S.dmg)}</b>damage a hit</div><div><b>${S.combo}</b>hits a combo</div><div><b>${S.lines}</b>swings</div><div><b>${S.maxHp}</b>max health</div></div></div>
      <div><strong>Upgrades</strong><div class="owned">${own.map(([k, n]) => `<span style="--k:${KIND_COLOR[UPGRADES[k].kind]}">${UPGRADES[k].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('') || '<p class="note" style="margin:0">None yet. You pick one after every stage.</p>'}</div></div></div></section>`,
      { res: o.res, how: () => this.how(() => this.pause(o)), opt: () => this.settings(() => this.pause(o)), quit: o.quit, ...Object.fromEntries(R.weapons.map((w) => ['w_' + w, () => { R.weapon = w; G.player.refresh(); this.pause(o); }])) }); $('res').dataset.back = 1;
  }
  how(back) {
    this.show(`<section class="panel"><div class="top"><h2>Controls</h2>${btn('bk', 'Back', 'main sm')}</div><div class="two"><div><strong>Touch</strong><div class="keys"><b>Left thumb</b>Move<b>Jump</b>Tap to jump. Tap again in the air to flip higher.<b>Swing</b>Hold to swing<b>Attack</b>Tap to launch at an enemy. Keep tapping to combo.<b>Dash</b>Burst forward, or dodge<b>Slam</b>Uppercut on the ground, slam from the air<b>Drag right side</b>Look around</div>
      <strong>Xbox controller</strong><div class="keys"><b>A</b>Jump, and again in the air<b>RT</b>Hold to swing<b>X</b>Attack<b>B or LT</b>Dash<b>Y</b>Uppercut or slam<b>RB</b>Overdrive<b>Right stick</b>Look</div></div>
      <div><strong>Keyboard and mouse</strong><div class="keys"><b>W A S D</b>Move<b>Space</b>Jump, and again in the air<b>Hold Space or F</b>Swing<b>Left click or J</b>Attack<b>Right click or K</b>Uppercut or slam<b>Shift or L</b>Dash<b>E</b>Overdrive<b>Esc</b>Pause</div>
      <strong>Get better</strong><div class="keys"><b>Perfect release</b>Let go when the cable turns gold for a burst of speed.<b>Perfect dodge</b>Dash just before a hit to slow time.<b>Walls</b>Push into a building to run straight up it.</div></div></div></section>`, { bk: back }); $('bk').dataset.back = 1;
  }
  settings(back) {
    const O = G.opt, tog = (id, a) => `<div class="row">${a.map(([v, t]) => `<button class="btn sm" id="${id}_${v}" aria-pressed="${String(O[id]) === String(v)}"><span>${t}</span></button>`).join('')}</div>`, rg = (id) => `<input type="range" id="${id}" min="0" max="10" step="1" value="${Math.round(O[id] * 10)}" aria-label="${id}">`;
    this.show(`<section class="panel"><div class="top"><h2>Settings</h2>${btn('bk', 'Done', 'main sm')}</div><div class="opt"><label>Look</label>${tog('look', [['auto', 'Neon night'], ['sunset', 'Sunset'], ['day', 'Daylight']])}<label>Graphics</label>${tog('gfx', [['auto', 'Automatic'], ['low', 'Fastest'], ['high', 'Sharpest']])}<label>Camera distance</label>${tog('far', [[0, 'Close'], [3, 'Far']])}<label>Screen shake</label>${tog('shake', [[1, 'Full'], [0.4, 'Less'], [0, 'Off']])}<label>Look up and down</label>${tog('inv', [[false, 'Normal'], [true, 'Inverted']])}<label>Damage numbers</label>${tog('nums', [[true, 'On'], [false, 'Off']])}<label for="sens">Look speed</label>${rg('sens')}<label for="mus">Music</label>${rg('mus')}<label for="sfx">Sound effects</label>${rg('sfx')}</div>${document.fullscreenEnabled ? btn('fs', 'Full screen') : ''}<p class="note">A new look appears when the next city loads.</p></section>`,
      { bk: back, fs: () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }, ...Object.fromEntries([['look', ['auto', 'sunset', 'day']], ['gfx', ['auto', 'low', 'high']], ['far', [0, 3]], ['shake', [1, 0.4, 0]], ['inv', [false, true]], ['nums', [true, false]]].flatMap(([k, a]) => a.map((x) => [`${k}_${x}`, () => { O[k] = x; G.saveOpt(); for (const y of a) $(`${k}_${y}`).setAttribute('aria-pressed', y === x); }]))) });
    for (const k of ['sens', 'mus', 'sfx']) $(k).oninput = (e) => { O[k] = e.target.value / 10; G.saveOpt(); }; $('bk').dataset.back = 1;
  }
  end(o) { this.show(`<section class="panel"><h2 style="font-size:clamp(44px,9vw,84px)">${o.title}</h2><p class="lead">${o.text}</p><div class="st4">${o.stats.map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('')}</div><div class="row" style="margin-top:16px">${btn('ag', o.again, 'main')}${btn('mn', 'Main menu')}</div></section>`, { ag: o.onAgain, mn: o.menu }, 'guard'); }
}
