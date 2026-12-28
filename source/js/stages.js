// What each stage asks for, how enemies arrive, and when it ends.
import { V, G, THREE, clamp, rand, pick, hlen } from './util.js';
import { Enemy } from './enemies.js';
import { Brood } from './swarm.js';
import { NAT, natsFor, share } from './natures.js';
import { GIANTS, TIPS, order, spawn } from './kaiju.js';
import { Rival, Serpent, Colossus } from './bosses.js';
import { C } from './fx.js';
import { PITCH } from './city.js';
import { Modes, clockT } from './modes.js';

// Where things happen: city, city, forest, over and over in different light.
export const place = (k) => [{ theme: 'neon' }, { theme: 'royal' }, { theme: 'grove', world: 'grove' }, { theme: 'acid' }, { theme: 'neon' }, { theme: 'dusk', world: 'grove' }][k % 6];
// A full run: three acts. par = seconds for the speed bonus.
export const PLAN = [
  { kind: 'clear', name: 'First blood', quota: 24, cap: 8, mix: { runner: 5, drone: 1 }, par: 84, n: 7, theme: 'neon' },
  { kind: 'chase', name: 'Catch the couriers', targets: 2, cap: 3, mix: { runner: 3, drone: 1 }, time: 162, par: 84, n: 9, theme: 'neon' },
  { kind: 'collect', name: 'Lost signal', shards: 34, need: 22, relics: 2, cap: 4, mix: { runner: 4, drone: 2 }, par: 154, n: 9, theme: 'neon' },
  { kind: 'swarm', name: 'The swarm', broods: 3, live: 260, tough: 0.05, par: 90, n: 7, theme: 'neon' },
  { kind: 'clear', name: 'Rooftop brawl', quota: 40, cap: 10, mix: { runner: 5, drone: 2, blade: 1 }, elite: 1, par: 114, n: 7, theme: 'neon' },
  { kind: 'boss', name: 'Vanta', boss: 'rival', cap: 0, par: 120, n: 7, theme: 'neon' },
  { kind: 'clear', name: 'Heavy company', quota: 46, cap: 11, mix: { runner: 5, drone: 2, brute: 1.4 }, elite: 1, par: 120, n: 7, theme: 'grove', world: 'grove' },
  { kind: 'escape', name: 'Outrun the Leviathan', gates: 17, cap: 2, mix: { drone: 1 }, par: 86, n: 11, theme: 'grove', world: 'grove' },
  { kind: 'clear', name: 'Blade gang', quota: 54, cap: 12, mix: { runner: 4, drone: 2, blade: 2.5, brute: 0.6 }, elite: 2, par: 138, n: 7, theme: 'grove', world: 'grove' },
  { kind: 'boss', name: 'Giant', boss: 'giant', gi: 0, cap: 2, mix: { drone: 1, runner: 1 }, par: 156, n: 9, theme: 'grove', world: 'grove' },
  { kind: 'clear', name: 'Lockdown', quota: 62, cap: 13, mix: { runner: 4, drone: 3, blade: 2.5, brute: 1.6 }, elite: 2, brood: 1, par: 150, n: 7, theme: 'royal' },
  { kind: 'collect', name: 'City of secrets', shards: 50, need: 32, relics: 3, cap: 5, mix: { runner: 3, drone: 2, blade: 2, brute: 0.6 }, par: 224, n: 11, theme: 'royal' },
  { kind: 'swarm', name: 'The flood', broods: 5, live: 420, tough: 0.16, cap: 3, mix: { runner: 2, blade: 1 }, par: 150, n: 7, theme: 'royal' },
  { kind: 'chase', name: 'No one gets away', targets: 4, cap: 5, mix: { runner: 2, blade: 2, drone: 1 }, time: 202, par: 133, n: 9, theme: 'royal' },
  { kind: 'clear', name: 'The whole city', quota: 76, cap: 15, mix: { runner: 4, drone: 3, blade: 3, brute: 2 }, elite: 3, brood: 2, par: 180, n: 9, theme: 'royal' },
  { kind: 'boss', name: 'Giant', boss: 'giant', gi: 1, cap: 3, mix: { runner: 2, drone: 1 }, par: 204, n: 9, theme: 'royal' },
];
{ let c = 0; for (const p of PLAN) { p.lv = c; if (p.kind !== 'swarm') c++; } }
export function swarmPlan(w) { return { kind: 'swarm', name: ['First wave', 'The nest wakes', 'Red tide', 'No ground left', 'The flood'][w] || `Wave ${w + 1}`, broods: Math.min(7, 3 + w), live: Math.min(560, 240 + w * 70), tough: Math.min(0.4, 0.05 + w * 0.06), cap: w > 1 ? Math.min(6, w) : 0, mix: { runner: 3, blade: 1 + w * 0.2, brute: w > 3 ? 0.7 : 0 }, par: 85 + w * 22, n: 7, ...place(w) }; }
export const KIND = {
  race: ['Every ring counts', 'Shards take time off.'],
  calm: ['Just swing', 'No clock and no enemies. Find the lost lights if you like.'],
  swarm: ['Survive the swarm', 'Kill the mothers or it keeps growing.'],
  clear: ['Knock out everyone', 'Finish fast for a better reward.'],
  chase: ['Run them down', 'They split up and slip away once. Pick one and stay on it.'],
  collect: ['Search the city', 'Shards line the rails, walls and rooftops.'],
  escape: ['Do not stop', 'Swing through every gate. It is right behind you.'],
  boss: ['Boss fight', 'Watch for the red warnings, and dodge at the last moment.'],
};
// Which giant shows up is different every run.
export function cast(p, seed) { if (!p || p.boss !== 'giant') return p; const L = order(seed), id = L[p.gi % L.length]; return { ...p, boss: id, name: GIANTS[id][0], arena: id === 'colossus' ? 2 : 0 }; }

export const PUPS = { encore: ['Encore', 'Get back up once if you are knocked out', '#ffffff', C.white], rage: ['Rage', 'Double damage', '#ff5a4a', C.red], haste: ['Haste', 'Everything faster', '#5dff9b', C.green], shield: ['Shield', 'Blocks two hits', '#9ff0ff', C.frost], heal: ['Repair', 'Health back', '#ff7ad0', C.pink], surge: ['Surge', 'Powers recharge at once', '#ffe05a', C.gold], catalyst: ['Catalyst', 'Your element is two levels stronger', '#ff9af0', C.plasma], edge: ['Edge', 'Your weapon is two levels stronger', '#d0a8ff', C.violet] };
export function explorePlan(w) { return { kind: 'collect', name: ['The old quarter', 'Glass heights', 'The spore woods', 'The undercity', 'Midnight mile', 'Under the ringed moon'][w % 6], shards: 40 + Math.min(40, w * 5), need: 30 + Math.min(34, w * 4), relics: 3 + Math.min(3, (w / 2) | 0), cap: Math.min(11, 4 + w), mix: { runner: 4, drone: 2, blade: w > 0 ? 1 + w * 0.3 : 0, brute: w > 1 ? 0.6 + w * 0.15 : 0 }, par: 235 + w * 15, n: 11, ...place(w) }; }

export function endlessPlan(w) {
  const b = w % 5 === 4; if (b) return { kind: 'boss', name: `Wave ${w + 1}`, boss: ((w / 5) | 0) % 4 === 3 ? 'rival' : 'giant', gi: ((w / 5) | 0) - (((w / 5) | 0) >> 2), cap: 3, mix: { runner: 2, drone: 1 }, par: 150, n: 9, ...place((w / 5) | 0) };
  if (w % 5 === 2) return { ...swarmPlan((w / 5) | 0), ...place((w / 5) | 0), name: `Wave ${w + 1}: swarm` };
  return { kind: 'clear', name: `Wave ${w + 1}`, quota: 20 + w * 5, cap: Math.min(15, 6 + (w * 0.7 | 0)), mix: { runner: 5, drone: 1 + w * 0.25, blade: w > 1 ? 0.8 + w * 0.2 : 0, brute: w > 2 ? 0.6 + w * 0.15 : 0 }, elite: w > 1 ? 1 + ((w / 4) | 0) : 0, par: 55 + w * 7, n: 7, ...place((w / 5) | 0) };
}

const a = V(), b = V(), m = V(), MAXS = () => (G.low ? 260 : 640);
export class Stage {
  constructor(plan, idx) {
    this.si = idx; this.nats = ['free', 'race', 'calm'].includes(plan.kind) ? [] : natsFor(G.run.sd || 1, idx, plan.boss); idx = plan.lv ?? idx;
    this.p = plan; this.i = idx; this.t = 0; this.kills = 0; this.spawned = 0; this.sT = 0.6; this.done = false; this.eliteN = 0; this.gates = []; this.gi = 0; this.k = 1 + idx * 0.4 + Math.max(0, idx - 9) * 0.16; this.dk = 1 + idx * 0.1; if (idx > 13) { const x = idx - 13; this.k *= 1.045 ** x; this.dk *= 1.05 ** x; }
    G.maxAtk = 2 + Math.min(5, Math.floor(idx / 2)); G.aggro = 0.95 + Math.min(1.3, idx * 0.085); G.nextAtk = 3.5; this.caught = 0; this.got = 0; this.relics = 0; this.pT = 11;
  }
  start() {
    const p = this.p, P = G.player; if (p.kind === 'race') return this.raceStart(); if (p.kind === 'calm') return this.calmStart(); if (p.kind === 'chase') this.scatterCouriers(p.targets);
    if (p.kind === 'boss') { const at = V(P.pos.x + P.face.x * 45, 0, P.pos.z + P.face.z * 45), k = (1.35 + (this.i - 4) * 0.2) * 1.04 ** Math.max(0, this.i - 13); if (p.boss === 'rival') { this.boss = new Rival(G.city.spot(at.x, at.z, V()).setY(30), this.i < 5 ? (G.diff.heal ? 1.1 : 1.35) : (1.2 + this.i * 0.26) * 1.04 ** Math.max(0, this.i - 13)); G.enemies.push(this.boss); } else { this.boss = spawn(p.boss, at, k); G.big.push(this.boss); } G.snd.play('boss'); }
    if (p.kind === 'escape') { this.route(); this.hunter = new Serpent(V(P.pos.x - P.face.x * 55, 26, P.pos.z - P.face.z * 55), 1 + this.i * 0.05, true); G.big.push(this.hunter); G.snd.play('boss'); }
    if (p.boss) for (const e of G.enemies) if (e.boss) e.nat = this.nats[0];
    // A giant wanders through free exploring. Fight it or leave it.
    if (G.run.mode === 'explore') { const id = pick(['maw', 'vesper', 'weaver', 'serpent']), g = this.roam = spawn(id, V(P.pos.x + 128, 0, P.pos.z + 128), 0.7 + this.i * 0.15); G.big.push(g); const L = Object.keys(NAT), n = pick(L); for (const e of G.enemies) if (e.owner === g) e.nat = n; }
    if (p.kind === 'collect') this.scatter();
    if (p.kind === 'free') { for (let i = 0; i < 8; i++) this.add('dummy', this.around(18, 70)); this.route(true); }
  }
  get tip() { return this.p.boss ? TIPS[this.p.boss] : KIND[this.p.kind]?.[1] || ''; }
  // Hide shards in trails that show off the city: along rails, up walls, over roofs and through swing arcs.
  scatter() {
    const c = G.city, P0 = G.player.pos, RR = 190 + this.p.shards * 1.6, off = (x, z) => Math.hypot(c.wrap(x - P0.x), c.wrap(z - P0.z)), near = (b) => off((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) < RR, rails = c.rails.filter((R) => off(R.ax ? (R.a + R.b) / 2 : R.c, R.ax ? R.c : (R.a + R.b) / 2) < RR), B = c.boxes.filter((b) => b.kind === 0 && b.y0 === 0 && b.y1 > 18 && b.y1 < 95 && near(b)), used = new Set(), put = (x, y, z, relic) => G.items.push({ pos: V(x, y, z), relic, t: Math.random() * 6, bx: x, by: y, bz: z }); let left = this.p.shards, k = 0; const spot = () => { for (let i = 0; i < 40; i++) { const b = pick(B); if (!used.has(b)) { used.add(b); return b; } } return pick(B); };
    while (left > 0) { const m = Math.min(left, 5), t = k++ % 4; left -= m;
      if (t === 0 && rails.length) { const R = pick(rails); for (let i = 0; i < m; i++) { c.railAt(R, (i + 0.5) / m, a); put(a.x, a.y + 1.6, a.z); } }
      else if (t === 1) { const b = spot(), x = (b.x0 + b.x1) / 2, s = Math.random() < 0.5 ? b.z0 - 1.5 : b.z1 + 1.5; for (let i = 0; i < m; i++) put(x, 5 + (i / m) * (Math.min(b.y1, 60) - 4), s); }
      else if (t === 2) { const b = spot(), x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; let y = b.y1; for (const q of c.boxes) if (q.y0 >= b.y1 - 1 && x > q.x0 - 4 && x < q.x1 + 4 && z > q.z0 - 4 && z < q.z1 + 4) y = Math.max(y, q.y1); for (let i = 0; i < m; i++) { const q = (i / m) * 6.283; put(x + Math.cos(q) * 3.4, y + 2.2, z + Math.sin(q) * 3.4); } }
      else { const at = (x) => Math.round((x + c.half) / PITCH + rand(-3, 3)), i0 = at(P0.x), j0 = at(P0.z), ax = Math.random() < 0.5, h = rand(12, 26); for (let i = 0; i < m; i++) { const u = i / (m - 1 || 1), s = -26 + 52 * u, y = h - Math.sin(u * Math.PI) * 7; ax ? put(c.cx(i0) + s, y, c.cx(j0)) : put(c.cx(i0), y, c.cx(j0) + s); } } }
    const far = B.filter((b) => !used.has(b) && off((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) > 80); for (let i = 0; i < this.p.relics; i++) { const b = far.length ? far.splice((Math.random() * far.length) | 0, 1)[0] : spot(), x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; put(x, c.floor(x, z) + 3.2, z, true); }
  }
  nextItem() { if (this.p.kind === 'calm') return this.wisps.reduce((m, q) => (!m || q.pos.distanceToSquared(G.player.pos) < m.pos.distanceToSquared(G.player.pos) ? q : m), null); if (this.p.kind !== 'collect' || this.done) return null; const P = G.player.pos, need = this.got < this.p.need; let b = null, d = 1e9; for (const q of G.items) { if (!q.relic && !need) continue; const D = q.pos.distanceTo(P) * (q.relic && need ? 1.5 : 1); if (D < d) { d = D; b = q; } } return b; }
  collect(dt) {
    const P = G.player, W = G.city.W; for (let i = G.items.length - 1; i >= 0; i--) { const q = G.items[i]; q.pos.x += W * Math.round((P.pos.x - q.pos.x) / W); q.pos.z += W * Math.round((P.pos.z - q.pos.z) / W); const D = q.pos.distanceTo(P.pos); q.t += dt; if (q.wait > 0) { q.wait -= dt; q.v.y -= 30 * dt; q.pos.addScaledVector(q.v, dt); const f = G.city.floor(q.pos.x, q.pos.z, q.pos.y + 1) + 1.4; if (q.pos.y < f) { q.pos.y = f; q.v.set(0, 0, 0); } continue; }
      if (q.relic) { if (!q.guard && D < 62) { q.guard = true; G.ui.pop('Guarded relic', 'gold'); for (let k = 0; k < 3 + Math.min(3, (this.i / 3) | 0); k++) this.add(k === 0 && this.i > 3 ? 'blade' : this.pickType(), G.city.spot(q.pos.x + rand(-13, 13), q.pos.z + rand(-13, 13), V())); } if (D < 4.4) { G.items.splice(i, 1); this.relics++; G.snd.play('power'); G.fx.ring(q.pos, 16, C.gold, 0.7); G.fx.goo(q.pos, [1, 0.75, 0.15, 0.9], 22, 20, null, 0.4); G.ui.pop(`Relic ${this.relics} of ${this.p.relics}`, 'gold'); G.slowmo(0.35, 0.4); P.gain(0.35); G.score(1500); G.run.hp = Math.min(P.st.maxHp, G.run.hp + 15); } continue; }
      if (D < 13) q.pos.addScaledVector(a.subVectors(P.pos, q.pos), Math.min(1, dt * (20 - D) * 0.75)); if (D < 3.4) { G.items.splice(i, 1); this.got++; this.cs = this.t - (this.ct || 0) < 2 ? (this.cs || 0) + 1 : 0; this.ct = this.t; G.snd.play('shard', 1 + Math.min(12, this.cs) * 0.06); G.fx.burst(P.pos, C.hero, 9, 13, { life: 0.35 }); P.gain(0.02); P.touch(); G.score(80 + this.cs * 15); P.addStyle(0.05, 'shard' + (this.cs % 2)); G.run.hp = Math.min(P.st.maxHp, G.run.hp + 0.5); } }
    if (this.got >= this.p.need && this.relics >= this.p.relics) this.finish();
  }
  // Getting hit knocks shards loose. They land nearby, so you can grab them again.
  onHurt() { if (this.p.kind !== 'collect' || this.got < 1) return; const n = Math.min(3, this.got), P = G.player; this.got -= n; for (let i = 0; i < n; i++) { const q = Math.random() * 6.283; G.items.push({ pos: P.pos.clone(), t: 0, wait: 1.1, v: V(Math.cos(q) * 15, 16, Math.sin(q) * 15) }); } G.ui.pop(`Dropped ${n} shards`, 'red'); }
  // Timed boosts appear ahead of you as bright capsules under a beam of light.
  powerups(dt) {
    const P = G.player; if (this.enT > 0 && (this.enT -= dt) <= 0) G.ui.pop('An Encore is up on a roof', 'gold'); this.pT -= dt; if (this.pT <= 0 && G.pups.filter((q) => !q.hold).length < 2 && this.p.kind !== 'free') { this.pT = rand(11, 17); const low = G.run.hp / P.st.maxHp < 0.45, k = low && Math.random() < 0.65 ? 'heal' : pick(['rage', 'haste', 'shield', 'surge', ...(G.run.elem ? ['catalyst', 'catalyst'] : []), ...(G.run.path ? ['edge', 'edge'] : [])]), v0 = P.vel, h0 = hlen(v0), f0 = h0 > 5 ? Math.atan2(v0.x, v0.z) : G.cam.yaw, dd = 20 + h0 * 0.5, p = V(P.pos.x + Math.sin(f0) * dd, 0, P.pos.z + Math.cos(f0) * dd); { const q = G.city.near(p.x, p.z, 3, 0, 4); if (q) { p.x += G.city.nx * (3.5 - G.city.nd); p.z += G.city.nz * (3.5 - G.city.nd); } } p.y = Math.max(G.city.floor(p.x, p.z) + 2.4, Math.min(P.pos.y, 34)); G.pups.push({ k, pos: p, t: 0, col: PUPS[k][2], c: PUPS[k][3] }); G.ui.pop(`${PUPS[k][0]} nearby`, 'green'); }
    for (let i = G.pups.length - 1; i >= 0; i--) { const q = G.pups[i], D = q.pos.distanceTo(P.pos); q.t += dt; if (q.hold ? D < 15 : D < 34 || q.t > 0.8) q.go = (q.go || 0) + dt; if (q.go) { const s = P.vel.length() + 24 + q.go * 80; q.pos.addScaledVector(a.subVectors(P.pos, q.pos).normalize(), Math.min(D, s * dt)); G.fx.spark(q.pos, a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)), q.c, 0.35, 0.16, 1); } q.s = clamp((D - 2) / 12, 0.3, 1); if (D < 5.5) { G.pups.splice(i, 1); this.boost(q.k, q.pos); } }
  }
  boost(k, p) { const P = G.player, B = P.boost, [n, t, , c] = PUPS[k]; if (k === 'encore') { G.run.encore = 1; G.run.encAt = -1; } else if (k === 'heal') G.run.hp = Math.min(P.st.maxHp, G.run.hp + 40); else if (k === 'shield') B.shield = 2; else if (k === 'surge') { B.surge = 10; P.pcd[0] = P.pcd[1] = 0; } else if (k === 'catalyst' || k === 'edge') { G.run.inf = { [k === 'edge' ? 'wp' : 'el']: 2 }; B.inf = 16; B.infK = k; P.refresh(); P.pcd[0] = P.pcd[1] = Math.min(P.pcd[0], P.pcd[1], 0.01); } else B[k] = 12; G.snd.play('power'); G.fx.ring(p, 14, c, 0.6); G.fx.burst(p, c, 14, 26, { life: 0.6, size: 0.12 }); G.fx.goo(p, [c.r * 0.7, c.g * 0.7, c.b * 0.7, 0.4], 14, 20, null, 0.3); P.pup.poke(b.set(0, 1, 0), 0.9); P.pup.flash = 1; G.slowmo(0.3, 0.45); G.fovKick = 1; G.shake = Math.max(G.shake, 0.4); G.inp.buzz(120, 0.8); G.ui.banner(n, t, PUPS[k][2]); }
  // Gates: a path along the streets, one or two blocks apart.
  route(loop) {
    const P = G.player, r = []; let i = Math.round((P.pos.x + G.city.half) / PITCH), j = Math.round((P.pos.z + G.city.half) / PITCH), dir = Math.abs(P.face.x) > Math.abs(P.face.z) ? [Math.sign(P.face.x), 0] : [0, Math.sign(P.face.z) || 1], last = null; const seen = new Set([i + ',' + j]);
    while (r.length < (loop ? 10 : this.p.gates)) { const side = Math.random() < 0.5 ? [dir[1], dir[0]] : [-dir[1], -dir[0]]; let o = Math.random() < 0.42 && r.length ? side : dir; for (const q of [o, dir, side, [-side[0], -side[1]]]) if (!seen.has(i + q[0] + ',' + (j + q[1]))) { o = q; break; } dir = o; i += o[0]; j += o[1]; seen.add(i + ',' + j); r.push(V(G.city.cx(i), rand(9, 25), G.city.cx(j))); } void last;
    this.gates = r; this.ribbon();
  }
  // A lit path from ring to ring, with arrows flowing the way you should go. Corners are rounded so you see them early.
  ribbon() {
    this.road?.removeFromParent(); this.road?.geometry.dispose(); const g = this.gates, S = this.from || (this.from = G.player.pos.clone().setY(16)), pts = [], K = [S, ...g]; for (let i = 0; i < K.length - 1; i++) { const p = K[i], q = K[i + 1], n = K[i + 2], L = p.distanceTo(q); const din = V().subVectors(q, p).normalize(), dout = n ? V().subVectors(n, q).normalize() : din, turn = din.dot(dout) < 0.8, cut = turn ? 13 : 4, s0 = i && this.lastCut ? this.lastCut : 0; for (let s = s0; s < L - cut; s += 2.5) pts.push([p.clone().addScaledVector(din, s), 0]); const A = q.clone().addScaledVector(din, -cut), Z = q.clone().addScaledVector(dout, n ? cut : 0); for (let u = 0; u < 1; u += turn ? 0.08 : 0.34) pts.push([A.clone().multiplyScalar((1 - u) ** 2).addScaledVector(q, 2 * u * (1 - u)).addScaledVector(Z, u * u), turn ? 1 : 0]); this.lastCut = cut; }
    this.from = g[g.length - 1].clone(); this.lastCut = 0; const P = [], U = [], I = []; let s = 0; this.gs = []; let gi = 0; pts.forEach(([p, t], i) => { const a0 = pts[Math.max(0, i - 1)][0], b0 = pts[Math.min(pts.length - 1, i + 1)][0]; a.subVectors(b0, a0).setY(0).normalize(); b.set(-a.z, 0, a.x); if (i) s += p.distanceTo(pts[i - 1][0]); while (gi < g.length && p.distanceTo(g[gi]) < 9) this.gs[gi++] = s; for (const x of [-1, 1]) { P.push(p.x + b.x * x * 3.4, 0.35, p.z + b.z * x * 3.4); U.push(x, s, t); } for (const x of [-1, 1]) { P.push(p.x + b.x * x * 0.22, p.y, p.z + b.z * x * 0.22); U.push(x * 0.9, s, t); } if (i) for (const o of [0, 2]) { const k = i * 4 + o; I.push(k - 4, k - 3, k, k - 3, k + 1, k); } });
    const G0 = new THREE.BufferGeometry(); G0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G0.setAttribute('uu', new THREE.Float32BufferAttribute(U, 3)); G0.setIndex(I); this.road = new THREE.Mesh(G0, this.roadM ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, at: { value: 0 } }, vertexShader: 'attribute vec3 uu;varying vec3 v;void main(){v=uu;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform float t,at;void main(){float d=v.y-at;float a=smoothstep(-6.,6.,d)*smoothstep(230.,90.,d);if(a<.01)discard;float x=abs(v.x);float c=fract((v.y+x*2.6)*.16-t*2.4);float f=fwidth((v.y+x*2.6)*.16);float ch=smoothstep(.0,f+.04,c)*smoothstep(.42+f,.36,c)*smoothstep(1.,.86,x);float ed=smoothstep(.86,.94,x)*smoothstep(1.,.97,x);vec3 col=mix(vec3(.22,1.,.55),vec3(1.,.78,.16),v.z);gl_FragColor=vec4(col*(ch*1.15+ed*1.3+.07)*a,1.);}' })); this.road.frustumCulled = false; this.road.renderOrder = 27; G.city.group.add(this.road);
  }
  // Which way the course goes after ring i: -1 left, 0 straight on, 1 right.
  turnAt(i) { const g = this.gates, p = g[i - 1] || this.start0 || G.player.pos, q = g[i], n = g[i + 1]; if (!q || !n) return 0; const ax = q.x - p.x, az = q.z - p.z, bx = n.x - q.x, bz = n.z - q.z, c = (ax * bz - az * bx) / ((Math.hypot(ax, az) || 1) * (Math.hypot(bx, bz) || 1)); return c > 0.5 ? 1 : c < -0.5 ? -1 : 0; }
  around(min, max) { const P = G.player, f = hlen(P.vel) > 5 ? Math.atan2(P.vel.x, P.vel.z) : G.cam.yaw; for (let i = 0; i < 14; i++) { const q = f + rand(-1.3, 1.3) * (i > 6 ? 2.4 : 1), r = rand(min, max), x = P.pos.x + Math.sin(q) * r, z = P.pos.z + Math.cos(q) * r; const y = G.city.floor(x, z); if (y > P.pos.y + 32 && i < 12) continue; return V(x, y + 2, z); } return G.city.spot(P.pos.x, P.pos.z, V()); }
  // Once you have beaten the game, one Encore waits on a roof somewhere in every run. Miss it and it moves to the next stage.
  hideEncore() {
    const R = G.run, P = G.player.pos, ct = G.city; if (R.encore || !(R.encAt >= 0) || R.stage < R.encAt || this.p.kind === 'escape' || this.p.kind === 'boss') return; let best = null, bs = 1e9; for (const q of ct.boxes) { if (q.kind === 9 || q.y1 < 9 || q.y1 > 58) continue; const x = P.x + ct.wrap((q.x0 + q.x1) / 2 - P.x), z = P.z + ct.wrap((q.z0 + q.z1) / 2 - P.z), D = Math.hypot(x - P.x, z - P.z), s = Math.abs(D - 85) + Math.random() * 45; if (s < bs && ct.floor(x, z) < 62) { bs = s; best = [x, z]; } }
    if (!best) return; const p = V(best[0], ct.floor(best[0], best[1]) + 2.6, best[1]); G.pups.push({ k: 'encore', pos: p, t: 0, c: C.white, col: '#ffffff', hold: true }); this.enT = 4;
  }
  // Couriers start a couple of blocks out, fanned around you, each with its own way to run.
  scatterCouriers(n) {
    const P = G.player.pos, ct = G.city, f = G.cam.yaw, side = Math.random() < 0.5 ? 1 : -1, fan = n < 3 ? [0.55, -0.75] : [0.5, -0.65, 1.5, -1.7], used = new Set();
    for (let i = 0; i < n; i++) {
      const h = f + side * fan[i % fan.length] + rand(-0.15, 0.15), D = 104 + (i % 2) * 14, wx = P.x + Math.sin(h) * D, wz = P.z + Math.cos(h) * D, I = Math.round((wx + ct.half) / PITCH), J = Math.round((wz + ct.half) / PITCH); let at = null, bs = 1e9;
      for (let u = -2; u <= 2; u += 0.5) for (let w = -2; w <= 2; w += 0.5) { if (u % 1 && w % 1) continue; const x = ct.cx(I) + u * PITCH, z = ct.cx(J) + w * PITCH, d = Math.hypot(x - P.x, z - P.z), k = `${I + u},${J + w}`; if (d < 90 || d > 132 || used.has(k)) continue; const s = Math.hypot(x - wx, z - wz); if (s < bs) { bs = s; at = [x, z, k]; } }
      at ||= [wx, wz, '']; used.add(at[2]); const e = this.add('courier', V(at[0], ct.floor(at[0], at[1]) + 2, at[1])); e.target = true; e.lane = Math.atan2(at[0] - P.x, at[1] - P.z) + side * (i % 2 ? -0.7 : 0.7);
    }
  }
  // What a new enemy is made of, if anything.
  roll(sh = share(this.si)) { const L = this.nats; return L.length && Math.random() < sh ? pick(L) : undefined; }
  hatch(at, i) { const k = (1 + (this.k - 1) * 0.6) * G.diff.hp; const e = new Brood(at, 620 * k, i); e.nat = this.nats.length ? this.nats[i % this.nats.length] : undefined; G.enemies.push(e); G.fx.line(at, a.copy(at).setY(at.y + 80), 1, C.orange, 1); return e; }
  add(type, pos, o = {}) { const e = new Enemy(type, pos, { hpK: this.k, dmgK: this.dk, nat: type === 'courier' ? undefined : type === 'dummy' ? pick([undefined, ...Object.keys(NAT)]) : this.roll(), ...o }); G.enemies.push(e); if (e.fly) e.pos.y += 8; a.copy(e.pos); G.fx.ring(a, 5, type === 'courier' ? C.gold : C.red, 0.4); G.fx.line(a, b.copy(a).setY(a.y + 60), 0.6, C.red, 0.8); return e; }
  place(e) { const p = this.around(40, 75); e.pos.copy(p); if (e.fly) e.pos.y += 8; e.vel.set(0, 0, 0); e.climb = false; e.state = 'spawn'; e.t = 0; if (e.pup) e.pup.fade = 0; else e.fade = 0; G.fx.ring(e.pos, 5, C.red, 0.4); }
  pickType() { const m = Object.entries(this.p.mix || { runner: 1 }).filter((x) => x[1] > 0); let r = Math.random() * m.reduce((s, x) => s + x[1], 0); for (const [k, w] of m) if ((r -= w) <= 0) return k; return m[0][0]; }

  update(dt) {
    if (this.done) return; this.t += dt; if (this.p.kind === 'race') { this.raceTick(dt); this.gate(dt); return; } if (this.p.kind === 'calm') { this.calmTick(dt); return; } const p = this.p, P = G.player; let alive = 0; for (const e of G.enemies) if (e.alive && !e.mite && !e.boss && e.type !== 'courier' && e.type !== 'dummy') alive++;
    if (p.kind === 'swarm') { const S = G.swarm; S.tough = p.tough; S.cap = Math.min(MAXS(), (p.live + this.t * 2.4 + S.rage * 45) | 0); if (!this.bs) { this.bs = true; const q0 = G.cam.yaw; for (let i = 0; i < p.broods; i++) { const g = q0 + (i / p.broods) * 6.283 + rand(-0.4, 0.4) * (i ? 1 : 0.5), r = i ? rand(48, 75) : 42; let at = null; for (let k = 0; k < 24; k++) { const x = P.pos.x + Math.sin(g + k * 0.22) * (r + k), z = P.pos.z + Math.cos(g + k * 0.22) * (r + k); if (G.city.floor(x, z) < 1) { at = V(x, 0, z); break; } } this.hatch(at || G.city.spot(P.pos.x + 30, P.pos.z + 30, V()), i); } S.spawn(this.around(26, 40).setY(0.2), 60); } if (!this.done && this.bs && !G.enemies.some((e) => e.brood && e.alive) && !S.doom.length) this.finish(); }
    if (p.brood && !this.done) { const S = G.swarm; S.tough = 0.08; S.cap = Math.min(MAXS(), 110); const need = ((this.bn || 0) + 1) / (p.brood + 1); if ((this.bn || 0) < p.brood && this.kills > p.quota * need * 0.8) { this.bn = (this.bn || 0) + 1; const at = this.around(38, 60); at.y = G.city.floor(at.x, at.z); this.hatch(at, 0); G.ui.pop('A brood mother is here', 'red'); } }
    if (p.cap) { // squads arrive a swing or two away, so you travel between fights
      this.sT -= dt; const clear = p.kind === 'clear', left = clear ? p.quota - this.kills - alive : 99;
      if (left > 0 && alive < p.cap && (this.sT <= 0 || (clear && alive < 2 && this.sT < 6.4))) {
        const n = Math.min(left, p.cap - alive, clear ? 3 + ((Math.random() * (p.cap / 3)) | 0) : 2), hot = this.t < 2 ? this.around(34, 55) : clear ? this.around(38, 78) : this.around(35, 70);
        for (let i = 0; i < n; i++) { let o = {}; if (p.elite && this.eliteN < p.elite && this.kills >= ((this.eliteN + 1) * p.quota) / (p.elite + 1) - 1) { this.eliteN++; o = { elite: true }; G.ui.pop('Elite incoming', 'gold'); } const q = i ? G.city.spot(hot.x + rand(-11, 11), hot.z + rand(-11, 11), V()) : hot; if (Math.abs(q.y - hot.y) > 25) q.copy(hot).add(a.set(rand(-3, 3), 1, rand(-3, 3))); this.add(o.elite ? pick(['runner', 'blade']) : this.pickType(), q, o); }
        this.sT = clear ? 7.2 : p.kind === 'boss' ? rand(8, 12) : p.kind === 'collect' ? rand(7, 11) + this.t * 0.07 : rand(4, 7); } }
    if (p.kind === 'clear' && this.kills >= p.quota) this.finish();
    if (p.kind === 'chase') { if (this.caught >= p.targets) this.finish(); else if (this.t > p.time) { this.over = true; if (!P.dead) { G.run.hp -= 2 * dt; if (G.run.hp <= 1) { G.run.hp = 1; P.inv = 0; P.perf = 0; P.hurt(999, P.pos); } } } }
    if (this.gates.length) this.gate(dt); if (p.kind === 'collect') this.collect(dt); this.powerups(dt);
    if (p.kind === 'free' && G.enemies.filter((e) => e.alive).length < 8) this.add('dummy', this.around(20, 60));
  }
  gate(dt) {
    const g = this.gates, P = G.player, cur = g[this.gi], nx2 = g[this.gi + 1]; if (this.roadM) { this.roadM.uniforms.t.value = G.time; const s1 = this.gs[this.gi] ?? 0; this.roadM.uniforms.at.value = s1 - Math.min(cur.distanceTo(P.pos), 90); }
    if (nx2 && this.turnAt(this.gi)) { m.subVectors(nx2, cur).setY(0).normalize(); for (let k = 0; k < 3; k++) { const w = 0.55 + 0.45 * Math.sin(G.time * 9 - k * 1.3), s = 3 + k * 4.5; a.copy(cur).addScaledVector(m, s + 3); for (const y of [-1, 1]) { b.copy(cur).addScaledVector(m, s).setY(cur.y + y * 3.2); G.fx.line(a, b, 0.55, C.gold, w); } } } for (let i = 0; i < 3 && this.gi + i < g.length; i++) { const q = g[this.gi + i], al = [1, 0.4, 0.2][i], col = i ? C.hero : C.green; const nx = g[this.gi + i - 1] || P.pos; const along = Math.abs(q.x - nx.x) > Math.abs(q.z - nx.z); const R = 9, N = 14; for (let k = 0; k < N; k++) { const u = (k / N) * 6.2832 + G.time * 0.8, v = ((k + 0.72) / N) * 6.2832 + G.time * 0.8; a.set(along ? 0 : Math.cos(u) * R, Math.sin(u) * R, along ? Math.cos(u) * R : 0).add(q); b.set(along ? 0 : Math.cos(v) * R, Math.sin(v) * R, along ? Math.cos(v) * R : 0).add(q); G.fx.line(a, b, i ? 0.2 : 0.42, col, al); } if (!i) G.fx.glow(q, 1.4, C.green, 1, 3, true, 0.028); }
    if (P.pos.distanceTo(cur) < 14.5) { this.gi++; G.snd.play('gate', 1 + (this.gi % 8) * 0.07); G.fx.ring(cur, 14, C.green, 0.5, a.copy(P.vel).normalize().clone()); const s = P.vel.length(); if (s > 5) P.vel.multiplyScalar(Math.min(1.25, (s + 10) / s)); P.touch(); P.gain(0.03); G.fovKick = 1; G.score(150); if (this.gi >= g.length) { if (this.p.kind === 'race') this.raceEnd(); else if (this.p.kind === 'free') { this.gi = 0; this.route(true); } else { this.road?.removeFromParent(); this.finish(); } } }
  }
  onKill(e) {
    if (e.type === 'courier') { this.caught++; for (const q of G.enemies) if (q !== e && q.alive && q.type === 'courier' && q.pos.distanceTo(G.player.pos) < 130) { q.spook = G.time + 3.5; q.node = null; } G.ui.pop(`Caught ${this.caught} of ${this.p.targets}`, 'gold'); G.run.hp = Math.min(G.player.st.maxHp, G.run.hp + 8); return; } if (e === this.boss) { this.bossDown(e); return; } if (this.done || this.p.kind === 'free') return;
    this.kills++; if (e.brood) { if (this.p.kind !== 'swarm') this.kills--; else this.bk = (this.bk || 0) + 1; return; } if (e.mite && this.p.kind !== 'swarm') { this.kills--; return; } if (e.mite) { if (this.kills % 75 === 40 && G.pups.length < 3) this.pT = Math.min(this.pT, 0.01); return; } if (this.p.kind === 'swarm') this.kills--; if ((this.kills % 9 === 4 || e.type === 'brute') && G.pups.length < 3 && !e.elite) this.pT = Math.min(this.pT, 0.01); if (this.p.kind === 'clear' && this.kills === this.p.quota) G.slowmo(0.2, 0.9); if (e.elite) { G.pickups.push({ pos: e.pos.clone(), t: 0 }); }
  }
  bossDown(e) { if (e === this.roam) { G.slowmo(0.2, 0.9); G.ui.pop(`${e.name} is down`, 'gold'); G.score(4000); G.run.hp = Math.min(G.player.st.maxHp, G.run.hp + 40); G.pickups.push({ pos: e.pos.clone().setY(Math.max(3, e.pos.y)), t: 0 }); return; } G.slowmo(0.15, 1.6); this.finish(2.6); }
  finish(wait = 1.5) { if (this.done) return; this.done = true; if (this.hunter) { this.hunter.alive = false; this.hunter.dt = 0; } G.orbs.length = G.items.length = G.pups.length = 0; for (const e of G.enemies) if (e.alive && (!e.boss || e.brood)) { e.hp = 0; e.elite = false; e.alive = false; e.t = 0; e.vel.set(rand(-8, 8), 12, rand(-8, 8)); e.threat = 0; } G.snd.play('clear'); G.player.inv = 9; G.cleared(wait); }
  // Where to go right now, and what to do there, in plain words.
  get goal() {
    const P = G.player.pos, near = (L) => L.reduce((m, e) => (!m || e.pos.distanceToSquared(P) < m.pos.distanceToSquared(P) ? e : m), null), k = this.p.kind, foes = G.enemies.filter((e) => e.alive && !e.hidden && !e.mite); if (this.done || k === 'free') return null; if (k === 'race') return { p: this.gates[this.gi], col: '#5dff9b', t: this.cd > 0 ? 'Get ready' : `Ring ${this.gi + 1} of ${this.gates.length}` }; if (k === 'calm') { const q = this.nextItem(); return q ? { p: q.pos, col: '#5ff2ff', t: `${this.wisps.length} lost light${this.wisps.length > 1 ? 's' : ''} out there` } : null; } if (G.pickups.length) return { p: G.pickups[0].pos, col: '#ffd23f', t: 'Grab the gold reward' };
    if (k === 'clear') { const e = near(foes), n = Math.max(0, this.p.quota - this.kills); return { p: e?.pos, col: '#ff5a4a', t: n === 1 ? 'Knock out the last one' : `Knock out ${n} more enemies` }; }
    if (k === 'swarm') { const n = Math.max(0, this.p.quota - this.kills); void n; const B = G.enemies.filter((e) => e.brood && e.alive), m = near(B); return { p: m?.pos, col: '#ffd23f', t: G.swarm.on > 4 ? 'Shake them off: dash or swing' : `Kill the brood mother${B.length > 1 ? `s. ${B.length} left` : ''}` }; }
    if (k === 'chase') { const L = foes.filter((e) => e.type === 'courier'), e = near(L), n = this.p.targets - this.caught; return { p: e?.pos, col: '#ffd23f', t: `Catch the gold courier${n > 1 ? `s. ${n} to go` : ''}` }; }
    if (k === 'collect') { const q = this.nextItem(), n = this.p.need - this.got, m = this.p.relics - this.relics; return { p: q?.pos, col: q?.relic ? '#ffd23f' : '#5ff2ff', t: n > 0 ? `Collect ${n} more blue shards` : `Find the ${m > 1 ? `${m} gold relics` : 'last gold relic'} on the rooftops` }; }
    if (k === 'escape') return { p: this.gates[this.gi], col: '#5dff9b', t: `Reach the green ring. ${this.p.gates - this.gi} to go` };
    if (k === 'boss') { const c = foes.filter((e) => e.type === 'core'), e = c.length ? near(c) : this.boss; return { p: e?.pos, col: '#ff8a1f', t: this.p.boss === 'rival' ? (this.boss.state === 'down' ? 'She is open. Hit her with everything' : 'Keep hitting to break her guard') : this.p.boss === 'serpent' ? (this.boss.head.hidden ? 'Smash the glowing cores on its back' : 'Attack its head') : this.boss.heart.hidden ? 'Smash the glowing weak points' : this.p.boss === 'colossus' ? 'Climb up and hit its heart' : 'Finish it. Hit the last glowing core' }; }
    return null;
  }
  // Shown at the top of the screen.
  hud() {
    const p = this.p; if (p.kind === 'race') return { main: clockT(Math.max(0, this.rt - this.cut)), sub: this.ghost ? `best ${clockT(this.ghost.t)}` : '', k: this.gi / this.gates.length, notime: true }; if (p.kind === 'calm') return { main: 'Calm', sub: this.found.length ? `${this.found.length} light${this.found.length > 1 ? 's' : ''} with you` : '', k: 0, free: true }; if (p.kind === 'swarm') { const B = G.enemies.filter((e) => e.brood && e.alive), T = p.broods; return { main: '', sub: `${G.swarm.n} in the swarm${G.swarm.n >= G.swarm.cap * 0.95 ? '' : ' and growing'}`, k: 1 - B.reduce((s, e) => s + e.hp / e.max, 0) / T, time: this.t, par: p.par }; }
    if (p.kind === 'clear') return { main: `${Math.max(0, p.quota - this.kills)}`, sub: '', k: this.kills / p.quota, time: this.t, par: p.par };
    if (p.kind === 'chase') return { main: `${this.caught}/${p.targets}`, sub: this.over ? 'Overtime: you are losing health' : '', k: clamp(1 - this.t / p.time, 0, 1), time: Math.max(0, p.time - this.t), warn: p.time - this.t < 15 };
    if (p.kind === 'collect') return { main: `${Math.min(this.got, p.need)}/${p.need}`, sub: `${this.relics} of ${p.relics} relics found`, k: (Math.min(1, this.got / p.need) * 2 + this.relics / p.relics) / 3, time: this.t, par: p.par };
    if (p.kind === 'escape') return { main: `${this.gi}/${p.gates}`, sub: `It is ${Math.max(0, Math.round(this.hunter.pos.distanceTo(G.player.pos) / 3) * 3)} m behind you`, k: this.gi / p.gates, time: this.t, par: p.par };
    if (p.kind === 'boss') return { main: this.boss?.name || p.name, sub: '', k: this.boss?.frac ?? 0, boss: true, time: this.t, par: p.par }; return { main: 'Free roam', sub: 'no danger here', k: 0, free: true };
  }
}

for (const k of Object.keys(Modes)) Stage.prototype[k] = Modes[k];
