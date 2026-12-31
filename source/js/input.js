// Touch, keyboard + mouse, and game controller, merged into one set of controls.
import { G, clamp } from './util.js';

export class Input {
  constructor(root) {
    this.root = root; this.mx = this.my = 0; this.lx = this.ly = 0; this.keys = new Set(); this.press = {}; this.hold = {}; this.dev = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
    this.rot = false; this.ptr = new Map(); this.stick = null; this.pads = {}; this.nav = []; this.sens = 1; this.invert = false; this.live = false;
    this.els = { base: root.querySelector('#stick'), knob: root.querySelector('#knob') };
    this.btns = [...root.querySelectorAll('.tb')].map((el) => ({ el, id: el.dataset.b }));
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => { this.keys.clear(); }); // losing focus is normal on phones, so it must never pause the game or drop a finger
    const o = { passive: false };
    root.addEventListener('pointerdown', (e) => this.down(e), o); addEventListener('pointermove', (e) => this.move(e), o); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => this.up(e));
    root.addEventListener('contextmenu', (e) => e.preventDefault()); root.addEventListener('touchstart', (e) => { if (this.live && !e.target.closest('button')) e.preventDefault(); }, o); root.addEventListener('touchmove', (e) => { if (this.live) e.preventDefault(); }, o);
  }
  static MAP = { Space: 'jump', KeyF: 'swing', KeyC: 'dash', KeyQ: 'dash', KeyJ: 'attack', KeyK: 'heavy', KeyL: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'drive', KeyR: 'p1', KeyG: 'p2', KeyT: 'lock', Tab: 'lock', Digit1: 'p1', Digit2: 'p2', Escape: 'pause', KeyP: 'pause' };
  key(e, on) {
    if (e.repeat) { if (this.live) e.preventDefault(); return; }
    if (on) { this.keys.add(e.code); this.setDev('keys'); } else this.keys.delete(e.code);
    const a = Input.MAP[e.code]; if (a && on) this.press[a] = true;
    if (this.live && (a || /^Arrow|^Key[WASD]|Tab/.test(e.code))) e.preventDefault();
    if (!this.live && on && /^Arrow/.test(e.code)) { this.nav.push(e.code.slice(5).toLowerCase()); e.preventDefault(); }
  }
  setDev(d) { if (this.dev !== d) { this.dev = d; document.body.dataset.dev = d; if (G.onDevice) G.onDevice(d); } }
  // Screen position to game position. The game turns itself sideways on an upright phone.
  at(e) { return this.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; }
  layout() { for (const b of this.btns) { const l = b.el; b.x = l.offsetLeft + l.offsetWidth / 2 + l.offsetParent?.offsetLeft; b.y = l.offsetTop + l.offsetHeight / 2 + l.offsetParent?.offsetTop; b.r = l.offsetWidth / 2; } }
  btnAt(x, y) { let best = null, bd = 1.35; for (const b of this.btns) { if (b.id === 'drive' && !G.driveReady) continue; if (b.id === 'lock' && !G.lockUi) continue; const d = Math.hypot(x - b.x, y - b.y) / b.r; if (d < bd) { bd = d; best = b; } } return best; }
  down(e) {
    if (!this.live || e.target.closest('button')) return; const [x, y] = this.at(e);
    if (e.pointerType === 'mouse') { this.setDev('keys'); if (!document.pointerLockElement && this.root.requestPointerLock) { try { const p = this.root.requestPointerLock(); p?.catch?.(() => {}); } catch { /* not allowed here: the camera steers itself */ } } const a = e.button === 0 ? 'attack' : e.button === 2 ? 'heavy' : 'dash'; this.press[a] = true; this.keys.add('m' + e.button); return; }
    this.setDev('touch'); e.preventDefault(); this.lastT = performance.now(); try { if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId); } catch { /* nothing to release */ } const p = { x, y, sx: x, sy: y, kind: 'look' }; const W = this.rot ? innerHeight : innerWidth;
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
    // game controller (Xbox layout)
    let pads = []; try { pads = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch { /* blocked by the viewer */ }
    const g = pads.find((q) => q && q.connected && q.buttons.length > 9);
    this.pad = g || null;
    if (g) {
      const dz = (a, b) => { const m = Math.hypot(a, b); if (m < 0.18) return [0, 0]; const s = Math.min(1, (m - 0.18) / 0.72) / m; return [a * s, b * s]; };
      const [gx, gy] = dz(g.axes[0], g.axes[1]), [rx, ry] = dz(g.axes[2] || 0, g.axes[3] || 0), B = (i) => g.buttons[i]?.pressed || (g.buttons[i]?.value || 0) > 0.35;
      if (gx || gy || rx || ry || g.buttons.some((b) => b.pressed)) this.setDev('pad');
      if (gx || gy) { x = gx; y = -gy; } this.lx += rx * Math.abs(rx) * 3.4 * dt * this.sens; this.ly += ry * Math.abs(ry) * 2.4 * dt * this.sens;
      const was = this.pads, now = { a: B(0), b: B(1), x: B(2), y: B(3), lb: B(4), rb: B(5), lt: B(6), rt: B(7), st: B(9), r3: B(11), l3: B(10), up: B(12) || g.axes[1] < -0.6, down: B(13) || g.axes[1] > 0.6, left: B(14) || g.axes[0] < -0.6, right: B(15) || g.axes[0] > 0.6 }, hit = (q) => now[q] && !was[q];
      if (hit('a')) this.press.jump = true; if (hit('rt')) this.press.swing = true; if (hit('x')) this.press.attack = true; if (hit('y')) this.press.heavy = true; if (hit('b')) this.press.dash = true; if (hit('lt')) this.press.dash = true; if (hit('lb')) this.press.p1 = true; if (hit('rb')) this.press.p2 = true; if (hit('r3')) this.press.drive = true; if (hit('st')) this.press.pause = true; if (hit('l3')) this.press.lock = true;
      this.hold.jump ||= now.a; this.hold.glide ||= now.a; this.hold.swing ||= now.rt; this.hold.attack ||= now.x; this.hold.dash ||= now.b || now.lt; this.hold.p1 ||= now.lb; this.hold.p2 ||= now.rb;
      if (!this.live) { for (const q of ['up', 'down', 'left', 'right']) if (hit(q)) this.nav.push(q); if (hit('a')) this.nav.push('ok'); if (hit('b')) this.nav.push('back'); }
      this.pads = now;
    }
    this.mx = x; this.my = y;
  }
  take(a) { const v = this.press[a]; this.press[a] = false; return !!v; }
  flush() { this.press = {}; this.lx = this.ly = 0; this.nav.length = 0; }
  buzz(ms, s = 0.5) { if (G.opt?.buzz === false) return; try { if (this.dev === 'pad') this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s }); else if (this.dev === 'touch') navigator.vibrate?.(ms * 0.4); } catch { /* optional */ } }
}
