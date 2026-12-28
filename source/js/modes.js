// Two ways to play without fighting. Races: rings through the streets, shards that take time off, medals, and a ghost of your best run.
// Calm: no clock, nothing that can hurt you, and lost lights to find.
import { THREE, V, G, clamp, rand, rng } from './util.js';
import { C } from './fx.js';
import { PITCH } from './city.js';
import { Puppet, POSES, rgb } from './puppets.js';

const a = V(), b = V(), c = V(), UP = V(0, 1, 0);
export const TRACKS = [
  { id: 't1', name: 'First light', seed: 1101, n: 36, turn: 0.25, wild: 0.3, world: 'city', theme: 'neon' },
  { id: 't2', name: 'Low bridge', seed: 2207, n: 44, turn: 0.4, wild: 0.55, world: 'city', theme: 'acid' },
  { id: 't3', name: 'Spore run', seed: 3313, n: 42, turn: 0.35, wild: 0.5, world: 'grove', theme: 'grove' },
  { id: 't4', name: 'Needle and thread', seed: 4421, n: 54, turn: 0.55, wild: 0.8, world: 'city', theme: 'royal' },
  { id: 't5', name: 'Under the caps', seed: 5527, n: 54, turn: 0.5, wild: 0.75, world: 'grove', theme: 'dusk' },
  { id: 't6', name: 'No brakes', seed: 6637, n: 76, turn: 0.45, wild: 1, world: 'city', theme: 'neon' },
];
export const clockT = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const MED = ['Gold', 'Silver', 'Bronze'], MCOL = ['#ffd23f', '#d5deee', '#e09a5c'];
export const medal = (t, L) => { const s = L / 38; return t <= s ? 0 : t <= s * 1.25 ? 1 : t <= s * 1.7 ? 2 : 3; };
export const medalName = (m) => MED[m] || 'No medal', medalCol = (m) => MCOL[m] || '#a9b0d8';

export const Modes = {
  // ---------- race ----------
  raceStart() {
    const T = this.p.track, r = rng(T.seed + 9), ct = G.city, P = G.player, pts = []; let i = Math.round(ct.n / 2), j = Math.round(ct.n / 2) - 3, d = [0, 1]; const seen = new Set([i + ',' + j]), S = V(ct.cx(i), 24, ct.cx(j) - 26); this.from = S.clone().setY(20); P.spawn(S, V(0, 0, 1)); P.st.lines = 9; this.hold = S.clone();
    const clear = (p) => { for (let k = 0; k < 14; k++) { const q = ct.near(p.x, p.z, 7, p.y - 7, p.y + 7); if (!q) return p; p.y += k % 2 ? 4 : -2.5; if (p.y < 8) p.y = 30; } return p; }; let h = 18;
    pts.push(clear(V(ct.cx(i), 18, ct.cx(j))));
    while (pts.length < T.n) { const side = r() < 0.5 ? [d[1], d[0]] : [-d[1], -d[0]]; let o = r() < T.turn ? side : d; for (const q of [o, d, side, [-side[0], -side[1]]]) if (!seen.has(i + q[0] + ',' + (j + q[1]))) { o = q; break; } d = o; const x0 = ct.cx(i), z0 = ct.cx(j); i += o[0]; j += o[1]; seen.add(i + ',' + j); h = clamp(h + r.range(-13, 13) * T.wild + (18 - h) * 0.15, 8, 42); const m = clear(V((x0 + ct.cx(i)) / 2 + (o[1] ? r.range(-5, 5) * T.wild : 0), h, (z0 + ct.cx(j)) / 2 + (o[0] ? r.range(-5, 5) * T.wild : 0))); if (r() < 0.45) pts.push(m); h = clamp(h + r.range(-8, 10) * T.wild, 8, 42); pts.push(clear(V(ct.cx(i), h, ct.cx(j)))); }
    this.gates = pts; this.gi = 0; this.len = pts.reduce((s, p, k) => s + (k ? p.distanceTo(pts[k - 1]) : p.distanceTo(S)), 0); this.ribbon();
    // Shards sit just off the fast line: low, high, or against a wall.
    for (let k = 2; k < pts.length - 1; k += 3) { const p = pts[k], q = pts[k + 1], u = V().subVectors(q, p).normalize(), sd = V(-u.z, 0, u.x), w = r() < 0.5 ? 1 : -1, hy = r() < 0.5 ? -7 : 12; for (let m = 0; m < 3; m++) { const o = V().lerpVectors(p, q, 0.3 + m * 0.2).addScaledVector(sd, w * 7.5); o.y = clamp(o.y + hy, 3.5, 60); if (!ct.near(o.x, o.z, 1.6, o.y - 1, o.y + 1)) G.items.push({ pos: o, t: r() * 6, fix: true }); } }
    this.shN = G.items.length; this.cut = 0; this.cd = 3.9; this.rt = 0; this.rec = []; this.ghost = G.ghost?.(T.id) || null; this.gp = null; this.miss = 0; G.cam.snap(P.pos, 0);
  },
  raceTick(dt) {
    const P = G.player; if (this.cd > 0) { const w = Math.ceil(this.cd - 0.6); this.cd -= dt; P.pos.copy(this.hold); P.vel.set(0, 0, 0); P.state = 'air'; P.wait = 0.05; P.inv = 9; if (Math.ceil(this.cd - 0.6) !== w && this.cd > 0) { const n = Math.ceil(this.cd - 0.6); G.ui.pop(n > 0 ? String(n) : 'Go', n > 0 ? 'hero' : 'gold'); G.snd.play('gate', n > 0 ? 0.8 : 1.6); } if (this.cd <= 0.6 && !this.off) { this.off = true; this.cd = 0; P.vel.set(0, 9, 34); G.fovKick = 1; G.snd.play('whoosh'); } return; }
    this.rt += dt; { const q = this.gates[this.gi], n = this.gates[this.gi + 1]; if (q && n) { a.subVectors(n, q).setY(0).normalize(); const past = b.subVectors(P.pos, q).dot(a), D = P.pos.distanceTo(q); if (D > 14.5 && past > 7 && D < 46) { this.gi++; this.cut -= 2; this.miss++; G.snd.play('warn'); G.ui.pop('Missed a ring. 2 seconds added', 'red'); } } } P.lines = Math.max(P.lines, 3); P.inv = 1; const T = this.rt - this.cut; if (this.rt * 10 >= this.rec.length / 3) this.rec.push(Math.round(P.pos.x * 10), Math.round(P.pos.y * 10), Math.round(P.pos.z * 10));
    for (let i = G.items.length - 1; i >= 0; i--) { const q = G.items[i], D = q.pos.distanceTo(P.pos); q.t += dt; if (D < 9) q.pos.addScaledVector(a.subVectors(P.pos, q.pos), Math.min(1, dt * 14)); if (D < 3.6) { G.items.splice(i, 1); this.cut += 0.5; this.got = (this.got || 0) + 1; G.snd.play('shard', 1 + (this.got % 12) * 0.06); G.fx.burst(P.pos, C.hero, 10, 14, { life: 0.35 }); G.ui.pop('Half a second off', 'hero'); P.gain(0.02); } }
    // fell behind the line: rings far away for a while put you back on it
    const g = this.gates[this.gi]; if (g) { const D = g.distanceTo(P.pos); this.lost = D > 95 ? (this.lost || 0) + dt : 0; if (this.lost > 2.6 && this.gi) { const q = this.gates[this.gi - 1]; P.pos.copy(q); a.subVectors(g, q).normalize(); P.vel.copy(a).multiplyScalar(30).setY(8); P.state = 'air'; P.face.copy(a).setY(0).normalize(); this.lost = 0; G.fx.ring(q, 12, C.hero, 0.4); G.ui.pop('Back on track', 'hero'); } }
    void T;
  },
  raceEnd() { if (this.done) return; this.done = true; this.time = Math.max(1, this.rt - this.cut); this.road?.removeFromParent(); G.items.length = 0; G.snd.play('clear'); G.slowmo(0.25, 1.2); G.player.inv = 9; G.fx.ring(G.player.pos, 24, C.gold, 0.8); G.cleared(1.6); },
  // Your best run, running beside you.
  drawGhost(B, real) {
    const R = this.ghost?.rec; if (this.p.kind !== 'race' || !R || this.done || this.cd > 0) return; const f = this.rt * 10, i = Math.floor(f), n = R.length / 3; if (i >= n - 1) return; const at = (k, o) => o.set(R[k * 3] / 10, R[k * 3 + 1] / 10, R[k * 3 + 2] / 10); at(i, a); at(i + 1, b); const v = c.subVectors(b, a).multiplyScalar(10).clone(), p = V().lerpVectors(a, b, f - i), G0 = (this.gp ||= new Puppet({ body: 'grunt', scale: 1.3, col: rgb(0xffd23f), col2: rgb(0x3a2a06), glow: rgb(0xffe9a0), out: rgb(0xffd23f, 0.9) })), sp = v.length(), low = p.y - 1.3 - G.city.floor(p.x, p.z, p.y) < 0.6; if (low) G0.run(sp, real); else G0.set(v.y > 2 ? POSES.sw1 || POSES.glide : POSES.glide, 9); if (sp > 1) G0.aim(v.normalize(), UP, 9, real); G0.step(real); G0.draw(B, p.clone().setY(p.y - 0.2), 0.5); G.fx.glow(p, 1.6, C.gold, 0.35); G.fx.mt.trails.feed(8, p, 'time', 0.16, 0.5, 0.6);
  },
  // ---------- calm ----------
  calmStart() {
    const ct = G.city, r = rng(ct.seed + 3), P = G.player.pos, N = this.p.lights; this.wisps = []; this.found = []; const B = ct.boxes.filter((q) => q.kind === 0 && q.y1 > 12 && q.y1 < 74 && Math.hypot(ct.wrap((q.x0 + q.x1) / 2 - P.x), ct.wrap((q.z0 + q.z1) / 2 - P.z)) < 330), used = [];
    for (let i = 0, g = 0; i < N && g < 500; g++) { const q = B[(r() * B.length) | 0], x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, X = P.x + ct.wrap(x - P.x), Z = P.z + ct.wrap(z - P.z); if (used.some((o) => Math.hypot(o[0] - X, o[1] - Z) < 58)) continue; const y = i % 3 === 0 ? ct.floor(x, z) + 5 : i % 3 === 1 ? clamp(q.y1 * 0.55, 12, 60) : 8, sd = i % 3 ? (q.x1 - q.x0) / 2 + 5 : 0; if (sd && ct.near(X + sd, Z, 2, y - 2, y + 2)) continue; used.push([X, Z]); this.wisps.push({ pos: V(X + sd, y, Z), i, h: i / N, col: new THREE.Color().setHSL((0.45 + i / N) % 1, 0.85, 0.62), t: r() * 6 }); i++; }
    P.lines = 9; this.hist = [];
  },
  calmTick(dt) {
    const P = G.player, W = G.city.W; P.lines = Math.max(P.lines, 4); P.inv = 1; G.run.hp = P.st.maxHp; const H = this.hist; if (!H.length || H[0].distanceTo(P.pos) > 0.55) { H.unshift(P.pos.clone()); if (H.length > 90) H.pop(); }
    for (let i = this.wisps.length - 1; i >= 0; i--) { const q = this.wisps[i]; q.pos.x += W * Math.round((P.pos.x - q.pos.x) / W); q.pos.z += W * Math.round((P.pos.z - q.pos.z) / W); if (q.pos.distanceTo(P.pos) < 6.5) { this.wisps.splice(i, 1); q.k = this.found.length; this.found.push(q); const N = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27][q.k % 12]; G.snd.play('gate', 2 ** (N / 12) * 0.7); G.snd.play('shard', 2 ** (N / 12) * 0.8); G.fx.ring(q.pos, 13, q.col, 0.9); G.fx.burst(q.pos, q.col, 26, 14, { life: 1, size: 0.12, drag: 2 }); const n = this.wisps.length; G.ui.pop(n ? `${n} light${n > 1 ? 's' : ''} left` : 'All of them are home', 'hero'); if (!n) { this.aur = 0; G.snd.play('clear'); G.onCalm?.(); } } }
    this.found.forEach((q, k) => { const g = Math.min(H.length - 1, 4 + k * 5), o = H[g] || P.pos, y = Math.sin(G.time * 2 + k) * 0.4; q.pos.x += W * Math.round((o.x - q.pos.x) / W); q.pos.z += W * Math.round((o.z - q.pos.z) / W); a.copy(o); a.y += 0.6 + y; a.x += Math.cos(G.time * 1.3 + k * 2.4) * 0.8; a.z += Math.sin(G.time * 1.3 + k * 2.4) * 0.8; q.pos.lerp(a, 1 - Math.exp(-dt * 7)); }); if (this.aur !== undefined) this.aur = Math.min(1, this.aur + dt * 0.25);
  },
  drawCalm(B) {
    if (this.p.kind !== 'calm') return; const fx = G.fx, one = (q, s, far) => { const w = 1 + 0.12 * Math.sin(G.time * 3 + q.t); a.copy(q.pos); if (far) a.y += Math.sin(G.time * 1.4 + q.t) * 0.5; const k = [q.col.r * 1.3, q.col.g * 1.3, q.col.b * 1.3, 1]; M.compose(a, Q0, S.set(s * w, s * w, s * w)); B.push('octa', M, k, k, 0, 1); fx.glow(a, s * 7, q.col, 0.4); fx.glow(a, s * 3, C.white, 0.5); if (far) { fx.line(a, b.copy(a).setY(a.y + 46), 0.35, q.col, 0.28); if (Math.random() < 0.3) fx.spark(a, c.set(rand(-1, 1), rand(1, 3), rand(-1, 1)), q.col, 1.2, 0.08, 1.4, 0, 1); fx.lamp(a.clone(), q.col, 2, 16); } }; for (const q of this.wisps) if (q.pos.distanceTo(G.player.pos) < 260) one(q, 0.34, true); for (const q of this.found) one(q, 0.13, false);
    if (this.aur > 0) for (let j = 0; j < 5; j++) { const col = this.found[(j * 2) % this.found.length]?.col || C.hero; for (let i = 0; i <= 18; i++) { const u = i / 18, g = u * 3.2 + j * 0.9 + G.time * 0.03; a.set(G.cam.pos.x + Math.cos(g) * (190 + j * 26), 120 + j * 12 + Math.sin(u * 9 + G.time * 0.4 + j) * 14, G.cam.pos.z + Math.sin(g) * (190 + j * 26)); fx.glow(a, 34 + 12 * Math.sin(i * 1.3 + G.time * 0.5), col, 0.17 * this.aur * Math.sin(u * 3.1416)); } }
  },
};
const M = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), S = V(); void PITCH;
