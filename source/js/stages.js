// What each stage asks for, how enemies arrive, and when it ends.
import { V, G, clamp, rand, pick, hlen } from './util.js';
import { Enemy } from './enemies.js';
import { Rival, Serpent, Colossus } from './bosses.js';
import { C } from './fx.js';
import { PITCH } from './city.js';

// A full run: three acts of four stages. par = seconds for the speed bonus.
export const PLAN = [
  { kind: 'clear', name: 'First blood', quota: 18, cap: 6, mix: { runner: 5, drone: 1 }, par: 70, n: 7, theme: 'neon' },
  { kind: 'chase', name: 'Catch the couriers', targets: 2, cap: 3, mix: { runner: 3, drone: 1 }, time: 120, par: 60, n: 9, theme: 'neon' },
  { kind: 'clear', name: 'Rooftop brawl', quota: 30, cap: 8, mix: { runner: 5, drone: 2, blade: 1 }, elite: 1, par: 95, n: 7, theme: 'neon' },
  { kind: 'boss', name: 'Vanta', boss: 'rival', cap: 0, par: 100, n: 7, theme: 'neon' },
  { kind: 'clear', name: 'Heavy company', quota: 34, cap: 9, mix: { runner: 5, drone: 2, brute: 1.4 }, elite: 1, par: 100, n: 7, theme: 'acid' },
  { kind: 'escape', name: 'Outrun the Leviathan', gates: 17, cap: 2, mix: { drone: 1 }, par: 62, n: 11, theme: 'acid' },
  { kind: 'clear', name: 'Blade gang', quota: 40, cap: 10, mix: { runner: 4, drone: 2, blade: 2.5, brute: 0.6 }, elite: 2, par: 115, n: 7, theme: 'acid' },
  { kind: 'boss', name: 'The Leviathan', boss: 'serpent', cap: 2, mix: { drone: 1, runner: 1 }, par: 130, n: 9, theme: 'acid' },
  { kind: 'clear', name: 'Lockdown', quota: 46, cap: 11, mix: { runner: 4, drone: 3, blade: 2.5, brute: 1.6 }, elite: 2, par: 125, n: 7, theme: 'royal' },
  { kind: 'chase', name: 'No one gets away', targets: 4, cap: 5, mix: { runner: 2, blade: 2, drone: 1 }, time: 150, par: 95, n: 9, theme: 'royal' },
  { kind: 'clear', name: 'The whole city', quota: 56, cap: 13, mix: { runner: 4, drone: 3, blade: 3, brute: 2 }, elite: 3, par: 150, n: 9, theme: 'royal' },
  { kind: 'boss', name: 'The Colossus', boss: 'colossus', cap: 3, mix: { runner: 2, drone: 1 }, par: 170, n: 9, arena: 2, theme: 'royal' },
];
export const KIND = {
  clear: ['Knock out everyone', 'Finish fast for a better reward.'],
  chase: ['Run them down', 'They tire after every burst of speed. Launch when you get close.'],
  escape: ['Do not stop', 'Swing through every gate. It is right behind you.'],
  boss: ['Boss fight', 'Watch for the red warnings, and dodge at the last moment.'],
};
const BOSS_TIP = { rival: 'Keep hitting to break its guard, then unload.', serpent: 'Destroy the glowing cores along its back.', colossus: 'Break the glowing joints, then hit the heart.' };

export function endlessPlan(w) {
  const b = w % 5 === 4; if (b) return { kind: 'boss', name: `Wave ${w + 1}`, boss: ['rival', 'serpent', 'colossus'][((w / 5) | 0) % 3], cap: 3, mix: { runner: 2, drone: 1 }, par: 150, n: 9, arena: ((w / 5) | 0) % 3 === 2 ? 2 : 0, theme: ['neon', 'acid', 'royal'][((w / 5) | 0) % 3] };
  return { kind: 'clear', name: `Wave ${w + 1}`, quota: 16 + w * 4, cap: Math.min(13, 5 + (w * 0.7 | 0)), mix: { runner: 5, drone: 1 + w * 0.25, blade: w > 1 ? 0.8 + w * 0.2 : 0, brute: w > 2 ? 0.6 + w * 0.15 : 0 }, elite: w > 1 ? 1 + ((w / 4) | 0) : 0, par: 55 + w * 7, n: 7, theme: ['neon', 'acid', 'royal'][((w / 5) | 0) % 3] };
}

const a = V(), b = V();
export class Stage {
  constructor(plan, idx) {
    this.p = plan; this.i = idx; this.t = 0; this.kills = 0; this.spawned = 0; this.sT = 0.6; this.done = false; this.eliteN = 0; this.gates = []; this.gi = 0; this.k = 1 + idx * 0.2 + Math.max(0, idx - 11) * 0.12; this.dk = 1 + idx * 0.075;
    G.maxAtk = 2 + Math.min(4, Math.floor(idx / 2.5)); G.aggro = 0.85 + Math.min(1.1, idx * 0.055); G.nextAtk = 3.5; this.caught = 0;
  }
  start() {
    const p = this.p, P = G.player; if (p.kind === 'chase') for (let i = 0; i < p.targets; i++) { const e = this.add('courier', this.around(45 + i * 12, 70 + i * 12)); e.target = true; }
    if (p.kind === 'boss') { const at = V(P.pos.x + P.face.x * 45, 0, P.pos.z + P.face.z * 45), k = 1 + (this.i - 3) * 0.11; if (p.boss === 'rival') { this.boss = new Rival(G.city.spot(at.x, at.z, V()).setY(30), this.i < 5 ? (G.diff.heal ? 0.8 : 1) : 1 + this.i * 0.17); G.enemies.push(this.boss); } else { this.boss = p.boss === 'serpent' ? new Serpent(at.setY(40), k) : new Colossus(V(0, 0, 0), k); G.big.push(this.boss); } G.snd.play('boss'); }
    if (p.kind === 'escape') { this.route(); this.hunter = new Serpent(V(P.pos.x - P.face.x * 55, 26, P.pos.z - P.face.z * 55), 1 + this.i * 0.05, true); G.big.push(this.hunter); G.snd.play('boss'); }
    if (p.kind === 'free') { for (let i = 0; i < 8; i++) this.add('dummy', this.around(18, 70)); this.route(true); }
  }
  get tip() { return this.p.boss ? BOSS_TIP[this.p.boss] : KIND[this.p.kind]?.[1] || ''; }
  // Gates: a path along the streets, one or two blocks apart.
  route(loop) {
    const n = G.city.n, P = G.player, r = []; let i = clamp(Math.round((P.pos.x + G.city.half) / PITCH), 1, n - 1), j = clamp(Math.round((P.pos.z + G.city.half) / PITCH), 1, n - 1), dir = Math.abs(P.face.x) > Math.abs(P.face.z) ? [Math.sign(P.face.x), 0] : [0, Math.sign(P.face.z) || 1];
    while (r.length < (loop ? 10 : this.p.gates)) { const turn = Math.random() < 0.42 && r.length; const o = turn ? pick([[dir[1], dir[0]], [-dir[1], -dir[0]]]) : dir; const x = i + o[0], z = j + o[1]; if (x < 1 || z < 1 || x > n - 1 || z > n - 1) { const s = pick([[dir[1], dir[0]], [-dir[1], -dir[0]]]); const x2 = i + s[0], z2 = j + s[1]; if (x2 < 1 || z2 < 1 || x2 > n - 1 || z2 > n - 1) { dir = [-s[0], -s[1]]; continue; } dir = s; continue; } dir = o; i = x; j = z; r.push(V(G.city.cx(i), rand(9, 25), G.city.cx(j))); }
    this.gates = r;
  }
  around(min, max) { const P = G.player, f = hlen(P.vel) > 5 ? Math.atan2(P.vel.x, P.vel.z) : G.cam.yaw; const L = G.city.half - 8; for (let i = 0; i < 14; i++) { const q = f + rand(-1.3, 1.3) * (i > 6 ? 2.4 : 1), r = rand(min, max), x = P.pos.x + Math.sin(q) * r, z = P.pos.z + Math.cos(q) * r; if (Math.abs(x) > L || Math.abs(z) > L) continue; const y = G.city.floor(x, z); if (y > P.pos.y + 32 && i < 12) continue; return V(x, y + 2, z); } return G.city.spot(P.pos.x * 0.5, P.pos.z * 0.5, V()); }
  add(type, pos, o = {}) { const e = new Enemy(type, pos, { hpK: this.k, dmgK: this.dk, ...o }); G.enemies.push(e); if (e.fly) e.pos.y += 8; a.copy(e.pos); G.fx.ring(a, 5, type === 'courier' ? C.gold : C.red, 0.4); G.fx.line(a, b.copy(a).setY(a.y + 60), 0.6, C.red, 0.8); return e; }
  place(e) { const p = this.around(40, 75); e.pos.copy(p); if (e.fly) e.pos.y += 8; e.vel.set(0, 0, 0); e.climb = false; e.state = 'spawn'; e.t = 0; if (e.pup) e.pup.fade = 0; else e.fade = 0; G.fx.ring(e.pos, 5, C.red, 0.4); }
  pickType() { const m = Object.entries(this.p.mix || { runner: 1 }).filter((x) => x[1] > 0); let r = Math.random() * m.reduce((s, x) => s + x[1], 0); for (const [k, w] of m) if ((r -= w) <= 0) return k; return m[0][0]; }

  update(dt) {
    if (this.done) return; this.t += dt; const p = this.p, P = G.player; let alive = 0; for (const e of G.enemies) if (e.alive && !e.boss && e.type !== 'courier' && e.type !== 'dummy') alive++;
    if (p.cap) { // squads arrive a swing or two away, so you travel between fights
      this.sT -= dt; const clear = p.kind === 'clear', left = clear ? p.quota - this.kills - alive : 99;
      if (left > 0 && alive < p.cap && (this.sT <= 0 || (clear && alive < 2 && this.sT < 6.4))) {
        const n = Math.min(left, p.cap - alive, clear ? 3 + ((Math.random() * (p.cap / 3)) | 0) : 2), hot = this.t < 2 ? this.around(34, 55) : clear ? this.around(38, 78) : this.around(35, 70);
        for (let i = 0; i < n; i++) { let o = {}; if (p.elite && this.eliteN < p.elite && this.kills >= ((this.eliteN + 1) * p.quota) / (p.elite + 1) - 1) { this.eliteN++; o = { elite: true }; G.ui.pop('Elite incoming', 'gold'); } const q = i ? G.city.spot(hot.x + rand(-11, 11), hot.z + rand(-11, 11), V()) : hot; if (Math.abs(q.y - hot.y) > 25) q.copy(hot).add(a.set(rand(-3, 3), 1, rand(-3, 3))); this.add(o.elite ? pick(['runner', 'blade']) : this.pickType(), q, o); }
        this.sT = clear ? 7.2 : p.kind === 'boss' ? rand(8, 12) : rand(4, 7); } }
    if (p.kind === 'clear' && this.kills >= p.quota) this.finish();
    if (p.kind === 'chase') { if (this.caught >= p.targets) this.finish(); else if (this.t > p.time) { this.over = true; if (!P.dead) { G.run.hp -= 2 * dt; if (G.run.hp <= 1) { G.run.hp = 1; P.inv = 0; P.perf = 0; P.hurt(999, P.pos); } } } }
    if (this.gates.length) this.gate(dt);
    if (p.kind === 'free' && G.enemies.filter((e) => e.alive).length < 8) this.add('dummy', this.around(20, 60));
  }
  gate(dt) {
    const g = this.gates, P = G.player, cur = g[this.gi]; for (let i = 0; i < 3 && this.gi + i < g.length; i++) { const q = g[this.gi + i], al = [1, 0.4, 0.2][i], col = i ? C.hero : C.green; const nx = g[this.gi + i - 1] || P.pos; const along = Math.abs(q.x - nx.x) > Math.abs(q.z - nx.z); const R = 9, N = 14; for (let k = 0; k < N; k++) { const u = (k / N) * 6.2832 + G.time * 0.8, v = ((k + 0.72) / N) * 6.2832 + G.time * 0.8; a.set(along ? 0 : Math.cos(u) * R, Math.sin(u) * R, along ? Math.cos(u) * R : 0).add(q); b.set(along ? 0 : Math.cos(v) * R, Math.sin(v) * R, along ? Math.cos(v) * R : 0).add(q); G.fx.line(a, b, i ? 0.2 : 0.42, col, al); } if (!i) G.fx.glow(q, 1.4, C.green, 1, 3, true, 0.028); }
    if (P.pos.distanceTo(cur) < 14.5) { this.gi++; G.snd.play('gate', 1 + (this.gi % 8) * 0.07); G.fx.ring(cur, 14, C.green, 0.5, a.copy(P.vel).normalize().clone()); const s = P.vel.length(); if (s > 5) P.vel.multiplyScalar(Math.min(1.25, (s + 10) / s)); P.touch(); P.gain(0.03); G.fovKick = 1; G.score(150); if (this.gi >= g.length) { if (this.p.kind === 'free') { this.gi = 0; this.route(true); } else { this.finish(); } } }
  }
  onKill(e) {
    if (e.type === 'courier') { this.caught++; G.ui.pop(`Caught ${this.caught} of ${this.p.targets}`, 'gold'); G.run.hp = Math.min(G.player.st.maxHp, G.run.hp + 8); return; } if (e === this.boss) { this.bossDown(e); return; } if (this.done || this.p.kind === 'free') return;
    this.kills++; if (this.p.kind === 'clear' && this.kills === this.p.quota) G.slowmo(0.2, 0.9); if (e.elite) { G.pickups.push({ pos: e.pos.clone(), t: 0 }); }
  }
  bossDown() { G.slowmo(0.15, 1.6); this.finish(2.6); }
  finish(wait = 1.5) { if (this.done) return; this.done = true; if (this.hunter) { this.hunter.alive = false; this.hunter.dt = 0; } G.orbs.length = 0; for (const e of G.enemies) if (e.alive && !e.boss) { e.hp = 0; e.elite = false; e.alive = false; e.t = 0; e.vel.set(rand(-8, 8), 12, rand(-8, 8)); e.threat = 0; } G.snd.play('clear'); G.player.inv = 9; G.cleared(wait); }
  // Shown at the top of the screen.
  hud() {
    const p = this.p; if (p.kind === 'clear') return { main: `${Math.max(0, p.quota - this.kills)}`, sub: 'left', k: this.kills / p.quota, time: this.t, par: p.par };
    if (p.kind === 'chase') return { main: `${this.caught}/${p.targets}`, sub: this.over ? 'Overtime: you are losing health' : 'caught', k: clamp(1 - this.t / p.time, 0, 1), time: Math.max(0, p.time - this.t), warn: p.time - this.t < 15 };
    if (p.kind === 'escape') return { main: `${this.gi}/${p.gates}`, sub: `gates. It is ${Math.max(0, Math.round(this.hunter.pos.distanceTo(G.player.pos) / 3) * 3)} m behind you`, k: this.gi / p.gates, time: this.t, par: p.par };
    if (p.kind === 'boss') return { main: this.boss?.name || p.name, sub: '', k: this.boss?.frac ?? 0, boss: true, time: this.t, par: p.par }; return { main: 'Free roam', sub: 'no danger here', k: 0, free: true };
  }
}
