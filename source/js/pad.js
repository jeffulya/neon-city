// Game controllers: reads any of them into one standard set of buttons, names the buttons, and keeps your own layout.
import { G } from './util.js';

// what can be mapped: name, and whether it may be left without a button
export const ACTIONS = { jump: ['Jump'], swing: ['Swing'], attack: ['Attack'], heavy: ['Slam or uppercut'], dash: ['Dash or dodge'], p1: ['First power'], p2: ['Second power'], drive: ['Overdrive'], lock: ['Lock on to a boss'], pause: ['Pause'], glide: ['Glide', 'Same as Jump'], recenter: ['Look straight ahead', 'None'] };
export const LAYOUTS = {
  standard: ['Standard', { jump: [0], swing: [7], attack: [2], heavy: [3], dash: [1, 6], p1: [4], p2: [5], drive: [11], lock: [10], pause: [9], glide: [], recenter: [] }],
  sticks: ['Thumbs stay on the sticks', { jump: [5], swing: [7], attack: [6], heavy: [11], dash: [4, 1], p1: [2], p2: [3], drive: [0], lock: [10], pause: [9], glide: [], recenter: [] }],
};
const D = ['D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick click', 'Right stick click', ...D, 'Xbox button'],
  ps: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', ...D, 'PS button', 'Touchpad'],
  nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'Left stick click', 'Right stick click', ...D, 'Home', 'Capture'],
};
const brand = (id = '') => (/054c|dualshock|dualsense|playstation|sony/i.test(id) || /^wireless controller/i.test(id) ? 'ps' : /057e|nintendo|joy-con|pro controller/i.test(id) ? 'nin' : 'xbox');
const copy = (o) => JSON.parse(JSON.stringify(o));
const val = (b) => !!b && (b.pressed || b.value > 0.35);
// Not every browser numbers the buttons the same way.
const HAT = [[1, 0, 0, 0], [1, 0, 0, 1], [0, 0, 0, 1], [0, 1, 0, 1], [0, 1, 0, 0], [0, 1, 1, 0], [0, 0, 1, 0], [1, 0, 1, 0]]; // up, down, left, right
function read(g) {
  const A = g.axes, b = Array.from(g.buttons, val); let ax = [A[0] || 0, A[1] || 0, A[2] || 0, A[3] || 0];
  if (g.mapping !== 'standard') {
    if (A.length === 8 && b.length <= 15) { // Xbox pads in Firefox on Linux
      const s = b.slice(); b.length = 0; [0, 1, 2, 3, 4, 5].forEach((i) => { b[i] = !!s[i]; }); b[6] = A[2] > 0.1; b[7] = A[5] > 0.1; b[8] = !!s[6]; b[9] = !!s[7]; b[10] = !!s[9]; b[11] = !!s[10]; b[16] = !!s[8]; b[12] = A[7] < -0.5; b[13] = A[7] > 0.5; b[14] = A[6] < -0.5; b[15] = A[6] > 0.5; ax = [A[0], A[1], A[3], A[4]];
    } else if (A.length >= 10) { const h = A[9], i = Math.round((h + 1) * 3.5); if (h >= -1.02 && h <= 1.02 && (h !== 0 || g.hatOn)) { const v = HAT[i]; for (let k = 0; k < 4; k++) b[12 + k] = b[12 + k] || !!v?.[k]; } ax = [A[0], A[1], A[2], A[5] ?? A[3]]; }
  }
  for (let i = 0; i < 18; i++) b[i] = !!b[i]; return { b, ax };
}

export class Pads {
  // On an iPhone, a game opened from its icon gets no controller input until the phone itself has registered a normal tap on the page.
  get home() { return !this.ever && (navigator.standalone === true || (matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches && !document.fullscreenElement && matchMedia('(pointer:coarse)').matches)); }
  constructor() { addEventListener('gamepadconnected', () => { this.poll(); }); this.was = Array(18).fill(false); this.now = this.was; this.ax = [0, 0, 0, 0]; this.g = null; this.kind = 'xbox'; this.cap = null; }
  get binds() { const o = G.opt?.pad; const s = LAYOUTS.standard[1]; if (!o) return s; if (this.src !== o) { this.src = o; this.fix = Object.fromEntries(Object.keys(ACTIONS).map((k) => [k, (Array.isArray(o[k]) ? o[k] : s[k]).filter((x) => Number.isInteger(x) && x >= 0 && x < 18).slice(0, 2)])); if (!this.fix.pause.length) this.fix.pause = [9]; } return this.fix; }
  // Several controllers can be listed at once. The one being used is the one that counts.
  poll() {
    let L = []; try { L = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch { /* blocked by the viewer */ }
    L = L.filter((q) => q && q.connected !== false && q.buttons.length > 5); if (!L.length) { this.g = null; this.now = this.was = Array(18).fill(false); this.ax = [0, 0, 0, 0]; return false; }
    let r = null, g = L.find((q) => q.index === this.idx) || null; if (g) r = read(g); const busy = (x) => x.b.some(Boolean) || Math.hypot(x.ax[0], x.ax[1]) > 0.5; if (!g || (L.length > 1 && !busy(r))) for (const q of L) { const x = read(q); if (!g || busy(x)) { g = q; r = x; if (busy(x)) break; } }
    if (this.idx !== g.index || !this.g) { this.idx = g.index; this.kind = brand(g.id); this.was = Array(18).fill(false); } else this.was = this.now; this.g = g; this.ever = true; this.now = r.b; this.ax = r.ax; return true;
  }
  hit(i) { return this.now[i] && !this.was[i]; }
  any() { for (let i = 0; i < 18; i++) if (this.hit(i)) return i; return -1; }
  name(i) { return NAMES[this.kind][i] || `Button ${i + 1}`; }
  // What to call an action's button in tips.
  label(a) { const B = this.binds, q = B[a]?.length ? B[a] : a === 'glide' ? B.jump : []; return q.length ? this.name(q[0]) : 'its button'; }
  all(a) { return this.binds[a].map((i) => this.name(i)).join(' or '); }
  save(o) { G.opt.pad = o; G.saveOpt(); }
  is(id) { return Object.keys(ACTIONS).every((k) => this.binds[k].join() === LAYOUTS[id][1][k].join()); }
  use(id) { this.save(copy(LAYOUTS[id][1])); }
  // Put a button on an action. Whatever had it before gets the old button in return, so nothing is lost by accident.
  bind(a, slot, i) {
    const B = copy(this.binds), L = B[a], had = L[slot]; if (had === i) { if (a === 'pause' && L.length < 2) return 'Pause always needs a button.'; L.splice(slot, 1); this.save(B); return `${this.name(i)} removed from ${ACTIONS[a][0]}.`; }
    if (L.includes(i)) return `${this.name(i)} already does that.`; let msg = `${this.name(i)} is now ${ACTIONS[a][0]}.`;
    for (const k in B) { const j = B[k].indexOf(i); if (j < 0) continue; if (k === 'pause' && had === undefined && B[k].length < 2) return `${this.name(i)} is Pause, and Pause always needs a button.`; if (had !== undefined) { B[k][j] = had; msg += ` ${ACTIONS[k][0]} moved to ${this.name(had)}.`; } else { B[k].splice(j, 1); msg += B[k].length ? ` ${ACTIONS[k][0]} is still on ${this.name(B[k][0])}.` : k === 'glide' ? ' Glide is back on Jump.' : ` ${ACTIONS[k][0]} has no button now.`; } }
    if (had === undefined) L.push(i); else L[slot] = i; this.save(B); return msg;
  }
  clear(a, slot) { return this.binds[a][slot] === undefined ? '' : this.bind(a, slot, this.binds[a][slot]); }
}
