// Touch, keyboard + mouse, and game controller, merged into one set of controls.
import { G, clamp } from './util.js';
import { Pads } from './pad.js';

export class Input {
  constructor(root) {
    this.root = root; this.mx = this.my = 0; this.lx = this.ly = 0; this.keys = new Set(); this.press = {}; this.hold = {}; this.dev = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
    this.rot = false; this.ptr = new Map(); this.stick = null; this.pads = new Pads(); this.nav = []; this.rep = { q: '', t: 0 }; this.navT = {}; this.scroll = 0; this.sens = 1; this.invert = false; this.live = false;
    this.els = { base: root.querySelector('#stick'), knob: root.querySelector('#knob') };
    this.btns = [...root.querySelectorAll('.tb')].map((el) => ({ el, id: el.dataset.b }));
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => { this.keys.clear(); }); // losing focus is normal on phones, so it must never pause the game or drop a finger
    const o = { passive: false };
    root.addEventListener('pointerdown', (e) => this.down(e), o); addEventListener('pointermove', (e) => this.move(e), o); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => this.up(e));
    root.addEventListener('contextmenu', (e) => e.preventDefault()); root.addEventListener('touchstart', (e) => { if (this.live && !e.target.closest('button') && !this.pads.home) e.preventDefault(); }, o); root.addEventListener('touchmove', (e) => { if (this.live) e.preventDefault(); }, o);
  }
  static MAP = { Space: 'jump', KeyF: 'swing', KeyC: 'dash', KeyQ: 'dash', KeyJ: 'attack', KeyK: 'heavy', KeyL: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'drive', KeyR: 'p1', KeyG: 'p2', KeyT: 'lock', Tab: 'lock', Digit1: 'p1', Digit2: 'p2', Escape: 'pause', KeyP: 'pause' };
  key(e, on) {
    if (e.repeat) { if (this.live) e.preventDefault(); return; }
    if (on) { this.keys.add(e.code); this.setDev('keys'); } else this.keys.delete(e.code);
    const a = Input.MAP[e.code]; if (a && on) this.press[a] = true;
    if (this.live && (a || /^Arrow|^Key[WASD]|Tab/.test(e.code))) e.preventDefault();
    if (!this.live && on) { const q = /^Arrow/.test(e.code) ? e.code.slice(5).toLowerCase() : e.code === 'Enter' || e.code === 'NumpadEnter' || (e.code === 'Space' && e.target.tagName !== 'INPUT') ? 'ok' : ''; if (q) { this.menu(q, 'key'); e.preventDefault(); } }
  }
  // Some phones report one controller press twice: once as a controller and once as a key. Only the first counts.
  menu(q, src) { const n = performance.now(), l = this.navT[q]; if (l && l.src !== src && n - l.t < 160) return; this.navT[q] = { src, t: n }; this.nav.push(q); }
  setDev(d) { if (this.dev !== d) { this.dev = d; document.body.dataset.dev = d; if (G.onDevice) G.onDevice(d); } }
  // Screen position to game position. The game turns itself sideways on an upright phone.
  at(e) { return this.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; }
  layout() { for (const b of this.btns) { const l = b.el; b.x = l.offsetLeft + l.offsetWidth / 2 + l.offsetParent?.offsetLeft; b.y = l.offsetTop + l.offsetHeight / 2 + l.offsetParent?.offsetTop; b.r = l.offsetWidth / 2; } }
  btnAt(x, y) { let best = null, bd = 1.35; for (const b of this.btns) { if (b.id === 'drive' && !G.driveReady) continue; if (b.id === 'lock' && !G.lockUi) continue; const d = Math.hypot(x - b.x, y - b.y) / b.r; if (d < bd) { bd = d; best = b; } } return best; }
  down(e) {
    if (!this.live || e.target.closest('button')) return; const [x, y] = this.at(e);
    if (e.pointerType === 'mouse') { this.setDev('keys'); if (!document.pointerLockElement && this.root.requestPointerLock) { try { const p = this.root.requestPointerLock(); p?.catch?.(() => {}); } catch { /* not allowed here: the camera steers itself */ } } const a = e.button === 0 ? 'attack' : e.button === 2 ? 'heavy' : 'dash'; this.press[a] = true; this.keys.add('m' + e.button); return; }
    this.setDev('touch'); if (!this.pads.home) e.preventDefault(); this.lastT = performance.now(); try { if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId); } catch { /* nothing to release */ } const p = { x, y, sx: x, sy: y, kind: 'look' }; const W = this.rot ? innerHeight : innerWidth;
    const b = this.btnAt(x, y);
    if (b) { p.kind = 'btn'; p.b = b.id; this.press[b.id] = true; b.el.classList.add('on'); }
    else if (x < W * 0.46 && !this.stick) { p.kind = 'stick'; this.stick = p; this.els.base.style.transform = `translate(${x}px,${y}px)`; this.els.base.classList.add('on'); }
    if (p.kind === 'look') { const n = performance.now(); if (n - (this.tapAt || 0) < 300) this.press.recenter = true; this.tapAt = n; }
    this.ptr.set(e.pointerId, p);
  }
  move(e) {
    if (e.pointerType === 'mouse') { if (this.live && document.pointerLockElement) { this.lx += e.movementX * 0.0024 * this.sens; this.ly += e.movementY * 0.0024 * this.sens; } return; }
    const p = this.ptr.get(e.pointerId); if (!p) return; e.preventDefault(); const [x, y] = this.at(e);
    // Any finger that is not on the stick can turn the view, even one holding a button. Faster swipes turn further.
    if (p.kind === 'btn' && !p.turn && Math.hypot(x - p.sx, y - p.sy) > 15) p.turn = true;
    if (p.kind === 'look' || p.turn) { const dx = x - p.x, dy = y - p.y, k = 0.0088 * (1 + Math.min(1.1, Math.hypot(dx, dy) * 0.045)) * this.sens; this.lx += dx * k; this.ly += dy * k * 0.8; }
    if (p.kind === 'stick') { const R = 52, dx = x - p.sx, dy = y - p.sy, d = Math.hypot(dx, dy); if (d > R * 1.5) { p.sx += (dx / d) * (d - R * 1.5); p.sy += (dy / d) * (d - R * 1.5); this.els.base.style.transform = `translate(${p.sx}px,${p.sy}px)`; } }
    p.x = x; p.y = y;
  }
  up(e) {
    if (e.pointerType === 'mouse') { this.keys.delete('m' + e.button); return; }
    const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId);
    if (p.kind === 'btn') this.btns.find((q) => q.id === p.b).el.classList.remove('on'); if (p === this.stick) { this.stick = null; this.els.base.classList.remove('on'); this.els.knob.style.transform = ''; }
  }
  clearTouch() { this.ptr.clear(); this.stick = null; this.els.base.classList.remove('on'); this.btns.forEach((b) => b.el.classList.remove('on')); }
  get looking() { for (const p of this.ptr.values()) if (p.kind === 'look' || p.turn) return true; return false; }
  touchHeld(id) { for (const p of this.ptr.values()) if (p.kind === 'btn' && p.b === id) return true; return false; }

  poll(dt) {
    const k = this.keys, d = (a) => (k.has(a) ? 1 : 0); let x = 0, y = 0;
    x = d('KeyD') + d('ArrowRight') - d('KeyA') - d('ArrowLeft'); y = d('KeyW') + d('ArrowUp') - d('KeyS') - d('ArrowDown'); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (this.stick) { const R = 52, p = this.stick, dx = p.x - p.sx, dy = p.y - p.sy, q = Math.hypot(dx, dy) || 1, m = clamp(q / R, 0, 1), c = Math.min(q, R); this.els.knob.style.transform = `translate(${(dx / q) * c}px,${(dy / q) * c}px)`; const a = m < 0.16 ? 0 : Math.min(1, (m - 0.16) / 0.6); x = (dx / q) * a; y = (-dy / q) * a; }
    this.spT = d('Space') ? (this.spT || 0) + dt : 0; this.hold.jump = !!d('Space') || this.touchHeld('jump'); this.hold.attack = !!(d('KeyJ') || d('m0')) || this.touchHeld('attack'); this.hold.swing = this.touchHeld('swing') || this.spT > 0.2 || !!d('KeyF'); this.hold.glide = this.touchHeld('jump') || !!d('KeyV'); this.hold.dash = !!(d('KeyC') || d('KeyQ') || d('KeyL') || d('ShiftLeft') || d('ShiftRight') || d('m1')) || this.touchHeld('dash'); this.hold.p1 = !!(d('KeyR') || d('Digit1')) || this.touchHeld('p1'); this.hold.p2 = !!(d('KeyG') || d('Digit2')) || this.touchHeld('p2');
    // game controller, with whatever layout the player has chosen
    const C = this.pads; this.scroll = 0; if (C.poll()) {
      this.pad = C.g; const dz = (a, b) => { const m = Math.hypot(a, b); if (m < 0.18) return [0, 0]; const s = Math.min(1, (m - 0.18) / 0.72) / m; return [a * s, b * s]; }, sw = this.live && G.opt?.sticks === 'swap' ? 2 : 0, A = C.ax;
      const [gx, gy] = dz(A[sw], A[sw + 1]), [rx, ry] = dz(A[2 - sw], A[3 - sw]), B = C.binds; if (gx || gy || rx || ry || C.now.some(Boolean)) this.setDev('pad');
      const N = C.now, R = this.rep, q = N[12] ? 'up' : N[13] ? 'down' : N[14] ? 'left' : N[15] ? 'right' : Math.hypot(A[0], A[1]) > (R.q ? 0.35 : 0.55) ? (Math.abs(A[1]) >= Math.abs(A[0]) ? (A[1] < 0 ? 'up' : 'down') : A[0] < 0 ? 'left' : 'right') : '';
      if (this.live) {
        if (gx || gy) { x = gx; y = -gy; } this.lx += rx * Math.abs(rx) * 3.4 * dt * this.sens; this.ly += ry * Math.abs(ry) * 2.4 * dt * this.sens;
        for (const a in B) { for (const i of B[a]) { if (C.hit(i)) this.press[a] = true; if (C.now[i]) { if (a in this.hold) this.hold[a] = true; if (a === 'jump' && !B.glide.length) this.hold.glide = true; } } } R.q = q; R.t = 0.7;
      } else if (C.cap) { const i = C.any(); if (i >= 0) { const f = C.cap; C.cap = null; f(i); } R.q = q; R.t = 0.7; } else {
        // In menus the buttons never change, so no layout can lock you out.
        if (q !== R.q) { R.q = q; R.t = 0.38; if (q) this.menu(q, 'pad'); } else if (q && (R.t -= dt) <= 0) { R.t = 0.11; this.nav.push(q); }
        if (C.hit(0)) this.menu('ok', 'pad'); if (C.hit(1)) this.menu('back', 'pad'); if (C.hit(9)) this.press.pause = true; this.scroll = ry;
      }
    } else this.pad = null;
    this.mx = x; this.my = y;
  }
  take(a) { const v = this.press[a]; this.press[a] = false; return !!v; }
  flush() { this.press = {}; this.lx = this.ly = 0; this.nav.length = 0; }
  buzz(ms, s = 0.5) { if (G.opt?.buzz === false) return; try { if (this.dev === 'pad') this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s }); else if (this.dev === 'touch') navigator.vibrate?.(ms * 0.4); } catch { /* optional */ } }
}
