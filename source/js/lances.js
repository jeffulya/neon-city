// Stabbing: the lance and everything made from it, the three kinds of hit, and what happens when opposite traits meet in one weapon.
import { THREE, V, G, clamp, rand } from './util.js';
import { C } from './fx.js';
import { mark } from './signs.js';
import { STEEL, STEELO } from './elem.js';

const a = V(), b = V(), c = V(), UP = V(0, 1, 0), YO = (p, y) => p.clone().setY(y), rnd = () => V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
const floor = (p) => G.city.floor(p.x, p.z, p.y + 1) + 0.12, free = (q) => !q.boss && q.type !== 'core';
const near = (p, r, n, no) => G.enemies.filter((q) => q !== no && q.alive && !q.hidden && q.pos.distanceTo(p) < r + q.rad).sort((x, y) => x.pos.distanceToSquared(p) - y.pos.distanceToSquared(p)).slice(0, n);

// ---------- kinds of hit ----------
export const HIT = { slash: 'Slash', stab: 'Stab', blunt: 'Bludgeon' };
// Which kind works on which body. [name, strong, weak]
export const BODY = { brute: ['Brute', 'blunt', 'slash'], blade: ['Sword fighter', 'slash', 'stab'], drone: ['Flyer', 'stab', 'blunt'], mother: ['Brood mother', 'slash', 'blunt'], core: ['Boss weak point', 'stab', null] };
export const bodyOf = (q) => (q.brood ? 'mother' : q.type);
// The best kind in your hands counts.
export function bodyHit(hits, q) { const B = BODY[bodyOf(q)]; if (!B || !hits) return 1; return hits.includes(B[1]) ? 1.35 : hits.every((h) => h === B[2]) ? 0.8 : 1; }

// ---------- pairings ----------
export const BLEND = {
  far:    ['Long + short', 'Fights up close, but every finisher shoots out and hits everyone in a line.'],
  swing:  ['Flexible + bludgeon', 'Builds momentum. Every hit without a break lands harder, up to 60% more.'],
  shred:  ['Flexible + slash', 'Wraps around them. Every hit leaves a deep cut that keeps bleeding.'],
  hook:   ['Flexible + stab', 'Barbed. Hits hook other enemies and drag them to you.'],
  wound:  ['Slash + stab', 'Opens wounds. Each cut makes the next stab hurt more.'],
  sunder: ['Slash + bludgeon', 'Splits armor open and staggers whoever wore it.'],
  nail:   ['Stab + bludgeon', 'Drives the point in. Finishers go through armor and pin them in place.'],
  double: ['Bludgeon + bludgeon', 'Double weight. Finishers send out a shock wave.'],
  needle: ['Stab + stab', 'Finds every gap. 12% more critical hits.'],
};
const OF = { fists: ['blunt', 'short'], daggers: ['stab', 'short'], katana: ['slash', 'mid'], staff: ['blunt', 'long'], hammer: ['blunt', 'mid'], whip: ['slash', 'long', 'flex'], lance: ['stab', 'long'] };
export function blends(W) { if (W.base.length < 2) return []; const [x, y] = W.base.map((k) => OF[k]), has = (p, q) => (x.includes(p) && y.includes(q)) || (x.includes(q) && y.includes(p)), flex = x.includes('flex') || y.includes('flex'), o = []; if (has('short', 'long')) o.push('far'); if (flex) o.push(has('flex', 'blunt') ? 'swing' : has('flex', 'stab') ? 'hook' : 'shred'); else if (has('slash', 'stab')) o.push('wound'); else if (has('slash', 'blunt')) o.push('sunder'); else if (has('stab', 'blunt')) o.push('nail'); else if (x[0] === 'blunt') o.push('double'); else if (x[0] === 'stab') o.push('needle'); return o; }

// The pairing at work, on every hit she lands. Returns how much harder this hit is.
export function blendMul(P, q) {
  const S = P.st, L = S.blends; let m = 1; if (L.includes('swing')) { P.swg = G.time - (P.swT || -9) < 1.6 ? Math.min(10, (P.swg || 0) + 1) : 0; P.swT = G.time; m *= 1 + 0.06 * P.swg; if (P.swg === 10 && !P.swP) { P.swP = true; G.ui.pop('Full momentum', 'gold'); } if (P.swg < 3) P.swP = false; }
  if (L.includes('wound') && q.cuts) m *= 1 + 0.1 * q.cuts;
  if (S.w.ramp) { P.rN = P.rT === q ? Math.min(10, (P.rN || 0) + 1) : 0; P.rT = q; m *= 1 + 0.08 * P.rN; if (P.rN === 10 && !P.rP) { P.rP = true; G.ui.pop('Perfect focus', 'gold'); } if (P.rN < 3) P.rP = false; }
  if (S.w.tilt && P.ci === 0 && P.rush) { const u = clamp((P.rush - 14) / 34, 0, 1) * S.w.tilt; m *= 1 + 1.1 * u; P.tiltU = u; P.rush = 0; if (u > 0.6) { G.ui.pop('Full tilt', 'gold'); G.fx.ring(q.pos, 7, C.white, 0.3, P.atk.clone()); G.shake = Math.max(G.shake, 0.6); G.snd.play('big', 0.8); } } else P.tiltU = 0;
  return m;
}
export function blendHit(P, q, fin, D) {
  const S = P.st, L = S.blends, col = P.color(), tr = P.tr;
  if (P.tiltU > 0.35 && free(q)) { q.vel.copy(P.atk).multiplyScalar(30 + 50 * P.tiltU).setY(8); q.stun = 0.9; for (const e of near(q.pos, 5, 6, q)) tr.hurt(e, D * P.tiltU, { dir: P.atk.clone(), knock: 34, up: 8, heavy: true }); }
  if (S.w.snag && !q.dis && free(q) && !q.mite && Math.random() < 0.3) { q.dis = true; q.dmg *= 0.55; q.threat = 0; q.stun = Math.max(q.stun || 0, 0.8); G.fx.burst(q.pos, C.gold, 14, 16, { life: 0.4 }); if (q.look?.weapon) { q.look.weapon = null; if (q.pup?.look) q.pup.look.weapon = null; G.fx.el.solid({ g: 'spike', p: q.pos.clone(), v: V(rand(-6, 6), 15, rand(-6, 6)), w: V(rand(-14, 14), 4, rand(-14, 14)), s: [0.1, 1.3, 0.1], c: STEEL, o: STEELO, l: 1.2, gr: 34 }); G.ui.pop('Disarmed', 'gold'); } G.snd.play('gate', 1.6); }
  if (S.flex && q.fly && free(q)) { q.vel.y = -46; q.state = 'hurt'; q.stun = Math.max(q.stun || 0, 0.8); G.fx.line(P.pup.hand, q.pos, 0.08, col, 0.9); }
  if (L.includes('shred') || L.includes('wound')) if (!q.mite) { q.cuts = Math.min(5, (G.time < (q.cutT || 0) ? q.cuts || 0 : 0) + 1); q.cutT = G.time + 3; if (L.includes('shred')) q.cutD = S.dmg * 0.07; }
  if (L.includes('hook')) { let n = 0; for (const e of near(q.pos, 11, 6, q)) if (free(e) && n++ < 2 + (fin ? 3 : 0)) { a.subVectors(P.pos, e.pos); const l = a.length() || 1; if (l < 4) continue; e.vel.copy(a.multiplyScalar(Math.min(34, l * 3) / l)).setY(6); e.state = 'hurt'; e.stun = Math.max(e.stun || 0, 0.5); G.fx.line(P.pup.hand, e.pos, 0.06, col, 0.85); } }
  if (L.includes('sunder')) { if (q.armor > 0) { q.armor -= 0.22; if (q.armor <= 0) { q.armor = 0.01; q.stun = Math.max(q.stun || 0, 1); } } if (fin && free(q)) q.stun = Math.max(q.stun || 0, 1.1); }
  if (!fin) return; const at = P.atk.clone();
  if (L.includes('nail')) { if (q.armor > 0) q.armor = 0.01; if (free(q)) { P.delay(0.12, () => { if (!q.alive) return; const f = floor(q.pos); q.vel.set(0, -50, 0); q.root = Math.max(q.root || 0, G.time + 1.1); for (let i = 0; i < 3; i++) G.fx.el.crystal(YO(q.pos, f - 0.3).add(a.set(rand(-1, 1), 0, rand(-1, 1))), V(rand(-0.3, 0.3), 1, rand(-0.3, 0.3)), 1.9, 1, null, 'steel'); }); } }
  if (L.includes('double')) { const o = q.pos.clone(); G.fx.ring(o, 8, C.white, 0.3); G.fx.ring(o, 10, col, 0.42); for (const e of near(o, 8, 14, q)) tr.hurt(e, D * 0.55, { dir: b.subVectors(e.pos, o).setY(0.2).normalize().clone(), knock: 32, up: 9, heavy: true }); }
  if (L.includes('far')) { const L2 = 15 + S.tw, o = P.pos.clone(); G.fx.line(o, b.copy(o).addScaledVector(at, L2), 0.9, col, 0.7); G.fx.line(o, b, 0.22, C.white, 1); tr.skewer(o, at, L2, 1.8, (e) => { if (e !== q) tr.hurt(e, D * 0.8, { dir: at, knock: 24, up: 6, heavy: true }); }); for (let s = 4; s < L2; s += 4) G.fx.ring(c.copy(o).addScaledVector(at, s).clone(), 2, col, 0.22, at.clone()); G.snd.play('zip', 0.8); }
}

// ---------- the lance with each element ----------
const Q = new THREE.Quaternion();
export const Lances = {
  // Everyone on a line.
  skewer(o, d, L, W, f) { let m = 0; for (const q of G.enemies.slice()) { if (!q.alive || q.hidden) continue; b.subVectors(q.pos, o); const s = clamp(b.dot(d), 0, L); if (c.copy(o).addScaledVector(d, s).distanceTo(q.pos) < W + q.rad) { if (q.mite && ++m > 24) continue; f(q, s); } } },
  // A thrown spear. Goes through people, sticks in walls.
  jav(o, d, D, L, k, w = 1) {
    d = d.clone().normalize(); const p = o.clone(), hit = new Set(), col = this.kc(k), sp = 105; let far = 0; Q.setFromUnitVectors(UP, d); const q0 = Q.clone();
    this.zone({ t: L / sp + 0.02, step: (z, dt) => { const s = sp * dt; for (const q of G.enemies.slice()) { if (!q.alive || q.hidden || hit.has(q)) continue; b.subVectors(q.pos, p); const u = clamp(b.dot(d), 0, s + 1); if (c.copy(p).addScaledVector(d, u).distanceTo(q.pos) < 0.7 * w + q.rad) { hit.add(q); this.hurt(q, D * 0.88 ** (hit.size - 1), { dir: d, knock: 15, up: 4, heavy: w > 1.2 }); G.fx.burst(q.pos, col, 7, 16, { dir: d, bias: 0.6, life: 0.3, size: 0.11 }); if (k !== 'neon' && Math.random() < 0.3) this.pay(k, q, D * 0.3, p); } } p.addScaledVector(d, s); far += s; G.fx.el.solid({ g: 'spike', p: p.clone().addScaledVector(d, -Math.min(1, far)), v: V(), w: V(), q: q0, s: [0.11 * w, 2.5 * w, 0.11 * w], c: [col.r * 0.5, col.g * 0.5, col.b * 0.5, 0.5], o: [1, 1, 1, 1.6], once: true }); G.fx.line(a.copy(p).addScaledVector(d, -Math.min(far, 6 * w)), p, 0.1 * w, col, 0.45); if (Math.random() < 0.6) this.spark1(k, p.clone(), rnd().multiplyScalar(3), 0.6);
      if (far > 2 && G.city.near(p.x, p.z, 0.25, p.y - 0.2, p.y + 0.2)) { z.t = 0; G.fx.el.solid({ g: 'spike', p: p.clone().addScaledVector(d, -1.4), v: V(), w: V(), q: q0, s: [0.1 * w, 2.4 * w, 0.1 * w], c: STEEL, o: STEELO, l: 1.2, gr: 0 }); } else if (p.y < floor(p) - 0.2) z.t = 0; } });
  },
  // A great spear standing in the air for a moment, from o along d.
  spire(o, d, L, w, k, t = 0.32) { { const q = G.cam.c.position, u = clamp(a.subVectors(q, o).dot(d), 0, L), g = c.copy(o).addScaledVector(d, u).distanceTo(q); w *= clamp((g - 2) / 5, 0.12, 1); } const col = this.kc(k); Q.setFromUnitVectors(UP, d); const q0 = Q.clone(), solid = k === 'metal' ? STEEL : k === 'earth' ? [0.3, 0.24, 0.19, 0] : k === 'gravity' || k === 'shadow' ? [0.02, 0.01, 0.04, 0] : [col.r * 0.45, col.g * 0.45, col.b * 0.45, 0.45]; this.zone({ t, step: (z) => { const u = 1 - z.t / z.t0, s = Math.min(1, u * 5) * (u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1); G.fx.el.solid({ g: 'spike', p: o.clone(), v: V(), w: V(), q: q0, s: [w * s, L * Math.min(1, u * 6), w * s], c: solid, o: k === 'metal' ? STEELO : [1, 0.95, 0.9, 1.4], once: true }); } }); G.fx.light(o, col, 5, L, 0.3); },
  trickL(el, q, D, big, X) {
    const { P, S, T, R, fx, E, p, sd, N } = X, at = P.atk.clone().setY(clamp(P.atk.y, -0.4, 0.4)).normalize(), L = (13 + 2 * N) * R, o = P.pos.clone().addScaledVector(at, 1), all = (w, f) => this.skewer(o, at, L, w, f), pay = (e, m = 1) => this.pay(el, e, D * 0.5 * m, o), step = (n, dt, f) => { for (let i = 0; i < n; i++) this.after(i * dt, () => f(i, V().copy(o).addScaledVector(at, 2 + (i / n) * L))); }; void S; void sd;
    const poke = (m = 1, k = 24, up = 6) => all(1.7, (e) => { this.hurt(e, D * m, { dir: at, knock: k, up, heavy: true }); pay(e); }); G.snd.play('zip', 0.8);
    switch (el) {
      case 'fire': step(9, 0.02, (i, c2) => { E.puff(c2, at.clone().multiplyScalar(26), 1 + i * 0.22, 0.5, HOTC(), 0.6, this.kc('fire'), 1.6); fx.lamp(c2, this.kc('fire'), 3, 10); }); poke(0.75); this.after(0.12, () => this.linger('fire', o.clone().addScaledVector(at, L * 0.5), L * 0.5, 1.6 + 0.2 * T, D * 0.35, at)); break;
      case 'volt': case 'glass': { const Z = o.clone().addScaledVector(at, L * 1.5); for (let i = 0; i < 3; i++) this.after(i * 0.05, () => E.arc(o, Z, this.kc(el === 'glass' ? 'frost' : 'volt'), { w: 0.42 - i * 0.1, life: 0.2, fork: 5, jag: 0.05 })); this.skewer(o, at, L * 1.5, 1.8, (e) => { this.hurt(e, D * 0.9, { dir: at, knock: 18, up: 5, heavy: true }); this.pay(el === 'glass' ? 'frost' : 'volt', e, D * 0.5, o); if (el === 'glass') this.after(0.35, () => { if (e.alive) { fx.burst(e.pos, C.frost, 16, 20); this.hurt(e, D * 0.6, { heavy: true, up: 6 }); } }); }); break; }
      case 'frost': step(8, 0.03, (i, c2) => { const f = floor(c2); for (const s of [-1, 1]) E.crystal(V().copy(c2).setY(f - 0.3).addScaledVector(sd, s * 0.7), V(at.x * 0.7 + sd.x * s * 0.3, 1, at.z * 0.7 + sd.z * s * 0.3), 1.5 + i * 0.22, 1.3); }); this.spire(o, at, L * 0.7, 0.8, 'frost'); poke(0.8, 8, 3); break;
      case 'wind': step(6, 0.03, (i, c2) => { fx.ring(c2, 2.4 + i * 0.3, this.kc('wind'), 0.4, at.clone()); E.gust(c2, 2.6, this.kc('wind'), 1, 1.6); }); all(2.8, (e) => { this.hurt(e, D * 0.7, { dir: at, knock: 46, up: 9 }); }); if (big) { P.boostV = 1; P.vel.addScaledVector(at, 8); } break;
      case 'water': step(8, 0.02, (i, c2) => E.splash(c2, 7, 9, at)); fx.line(o, a.copy(o).addScaledVector(at, L), 1.1, this.kc('water'), 0.7); all(1.8, (e) => { this.hurt(e, D * 0.7, { dir: at, knock: 52, up: 5, heavy: true }); pay(e); }); this.after(0.2, () => { const z = o.clone().addScaledVector(at, L); E.splash(z, 30, 14); this.linger('water', z, 4 * R, 2.4, D * 0.25); }); break;
      case 'metal': step(3 + (N >> 1), 0.09, (i, c2) => { const f = floor(c2); this.spire(YO(c2, f - 0.4), V(at.x * 0.35, 1, at.z * 0.35).normalize(), 6.5, 0.6, 'metal', 0.6); for (const e of near(c2, 3 * R, 5)) { this.hurt(e, D * 0.6, { up: 15, heavy: true }); pay(e); } G.snd.play('gate', 1.2 + i * 0.1); }); break;
      case 'earth': { const f = floor(p); this.spire(YO(p, f - 0.5), V(at.x * 0.25, 1, at.z * 0.25).normalize(), 9, 2.2, 'earth', 0.7); E.dust(YO(p, f), 5); G.shake = Math.max(G.shake, 0.6); for (const e of near(p, 4.4 * R, 9)) { this.hurt(e, D * 1.2, { up: 27, knock: 4, heavy: true }); pay(e, 0.6); } G.snd.play('big', 0.7); break; }
      case 'gravity': { const Z = L; this.zone({ t: 0.55, step: (z, dt) => { fx.line(o, a.copy(o).addScaledVector(at, Z), 0.5, this.kc('gravity'), 0.6); for (const e of G.enemies) if (e.alive && !e.hidden && free(e)) { b.subVectors(e.pos, o); const s = clamp(b.dot(at), 0, Z); c.copy(o).addScaledVector(at, s).sub(e.pos); const l = c.length(); if (l < 8 * R && l > 0.4) { e.vel.addScaledVector(c.multiplyScalar(1 / l), 95 * dt); e.state = 'hurt'; e.stun = Math.max(e.stun || 0, 0.3); } } }, end: () => { this.spire(o, at, Z, 0.7, 'gravity', 0.25); this.skewer(o, at, Z, 2.6, (e) => { this.hurt(e, D * 1.15, { dir: at, knock: 30, up: 6, heavy: true }); }); G.snd.play('big', 0.7); } }); break; }
      case 'sound': for (let i = 0; i < 2 + (N >> 2); i++) this.after(i * 0.2, () => { for (let j = 0; j < 5; j++) fx.ring(V().copy(o).addScaledVector(at, 2 + j * L * 0.18), 1.4 + j * 0.9, this.kc('sound'), 0.3, at.clone()); this.skewer(o, at, L, 3, (e) => this.hurt(e, D * 0.55, { dir: at, knock: 26, up: 6, heavy: i > 0 })); G.snd.play('beat', 1 + i * 0.2); }); break;
      case 'shadow': { let from = p; for (const [i, e] of near(p, 14 * R, 3 + (N >> 1), q).entries()) this.after(0.08 + i * 0.09, () => { if (!e.alive) return; const d = b.subVectors(e.pos, from).normalize().clone(), l = from.distanceTo(e.pos) + 2; this.spire(from.clone(), d, l, 0.55, 'shadow', 0.3); this.hurt(e, D * 0.8, { dir: d, knock: 14, up: 6, heavy: true }); this.pay('shadow', e, D * 0.4, from); from = e.pos.clone(); G.snd.play('cut', 0.7); }); break; }
      case 'time': { const L2 = near(p, 7 * R, 5); for (const e of L2) e.stasis?.(0.7); this.clock(YO(p, p.y - 0.6), 3.4, 0.3, 0.9); for (let i = 0; i < 3; i++) this.after(0.12 + i * 0.13, () => { const d = V(Math.cos(i * 2.1), 0.15, Math.sin(i * 2.1)); this.spire(p.clone().addScaledVector(d, -5), d, 10, 0.4, 'time', 0.5); for (const e of L2) this.hurt(e, D * 0.45, { dir: d, knock: 14, up: 5, heavy: true }); G.snd.play('cut', 1.4); }); break; }
      case 'plant': step(9, 0.025, (i, c2) => { const f = floor(c2); E.thorn(YO(c2, f - 0.2).addScaledVector(sd, i % 2 ? 0.8 : -0.8), V(at.x * 0.6, 1, at.z * 0.6), 1.8 + i * 0.12, 1.4); }); poke(0.75, 6, 3); this.after(0.25, () => this.flower(p, 2 + 0.2 * T, 'plant')); break;
      case 'poison': this.venom(q, 5 + (N >> 1)); this.hurt(q, D * 0.7, { dir: at, knock: 5, up: 3 }); this.after(0.9, () => { const z = q.pos.clone(); this.cloud(z, 5 * R, 7); fx.ring(z, 5 * R, this.kc('poison'), 0.35); for (const e of near(z, 5 * R, 9)) { this.hurt(e, D * 0.8, { up: 8, heavy: true, knock: 12 }); this.venom(e, 3); } G.snd.play('squish', 0.7); }); break;
      case 'plasma': { const z = o.clone().addScaledVector(at, L); for (let i = 0; i < 3; i++) this.after(i * 0.07, () => E.arc(o, z, C.red, { w: 0.4, life: 0.22, fork: 4, jag: 0.06 })); poke(0.8); this.after(0.15, () => this.linger('fire', o.clone().addScaledVector(at, L * 0.5), L * 0.5, 1.6, D * 0.3, at)); break; }
      case 'steam': step(7, 0.05, (i, c2) => { for (let j = 0; j < 3; j++) E.puff(YO(c2, floor(c2)), b.set(rand(-2, 2), rand(9, 18), rand(-2, 2)), 2, 0.7, this.kc('frost'), 0.22, HOTC(), 1.4); for (const e of near(c2, 2.6, 4)) { this.hurt(e, D * 0.35, { up: 17 }); this.pay(i % 2 ? 'fire' : 'frost', e, D * 0.2, o); } }); break;
    }
  },
  // ---------- charged ----------
  f_lance(lv, D, o0) {
    const P = this.P, k = this.nk(), F = SPEED[k] || 1, col = this.kc(k); if (lv > 3) { for (const [i, e] of near(o0 || P.pos, 34, 12).entries()) this.after(0.05 + i * 0.09, () => { if (!e.alive) return; const k2 = this.nk(), f = floor(e.pos), p = YO(e.pos, f), h = V(p.x + rand(-3, 3), f + 30, p.z + rand(-3, 3)); G.fx.line(h, p, 0.18, this.kc(k2), 0.8); this.after(0.16, () => { const q = e.alive ? e.pos : p, z = YO(q, Math.max(floor(q), 0)); this.spire(z.clone().add(a.set(0, 9, 0)), V(0, -1, 0), 9.4, 1.1, k2, 0.5); G.fx.ring(z, 5, C.white, 0.25); G.fx.ring(z, 6.5, this.kc(k2), 0.4); for (const x of near(z, 4.6, 8)) { this.hurt(x, D * (x === e ? 0.62 : 0.34), { up: 9, knock: 10, heavy: true }); if (k2 !== 'neon') this.pay(k2, x, D * 0.2, z); } if (i % 3 === 0) this.linger(k2, z, 3.4, 2.4, D * 0.18); G.shake = Math.max(G.shake, 0.45); G.snd.play('big', rand(0.9, 1.2)); }); }); G.snd.play('drive', 0.8); return; }
    const d = P.atk.clone().setY(clamp(P.atk.y, -0.4, 0.3)).normalize(), p = (o0 || P.pos).clone().addScaledVector(d, 3.5 + 0.8 * lv), L = 4 + 1.6 * lv, w = 0.6 + 0.28 * lv, sp = 60 * F ** 0.7, on = new Map(); Q.setFromUnitVectors(UP, d); const q0 = Q.clone(); G.snd.play('whoosh', 0.6); G.snd.play('zip', 0.6);
    this.zone({ t: (22 + 7 * lv) / sp, step: (z, dt) => {
      p.addScaledVector(d, sp * dt); const f = floor(p) + 0.9; if (p.y < f) p.y = f; G.fx.el.solid({ g: 'spike', p: p.clone().addScaledVector(d, -L * 0.5), v: V(), w: V(), q: q0, s: [w, L, w], c: k === 'metal' ? STEEL : [col.r * 0.5, col.g * 0.5, col.b * 0.5, k === 'shadow' || k === 'gravity' ? 0 : 0.5], o: k === 'metal' ? STEELO : [1, 0.95, 0.9, 1.6], once: true }); for (let j = 0; j < 3; j++) this.spark1(k, a.copy(p).addScaledVector(d, rand(-L * 0.6, L * 0.4)).clone(), rnd().multiplyScalar(5), 0.8); if (Math.random() < dt * 14) G.fx.ring(p, 1.6 + lv * 0.5, col, 0.2, d.clone()); G.fx.lamp(p.clone(), col, 3, 13);
      for (const e of near(p, 1.6 + lv * 0.45, 14)) { if (!on.has(e)) { on.set(e, 1); this.hurt(e, D * 0.55, { dir: d, knock: sp * 0.5, up: 3, heavy: true }); mark(P, e, 'stab', d, true); } }
      for (const e of on.keys()) if (e.alive && free(e)) { a.copy(p).addScaledVector(d, 0.6).sub(e.pos); e.vel.copy(d).multiplyScalar(sp).addScaledVector(a, 9); e.state = 'hurt'; e.stun = Math.max(e.stun || 0, 0.35); }
      if (G.city.near(p.x, p.z, 0.6, p.y - 0.4, p.y + 0.4)) { z.wall = true; z.t = 0; }
    }, end: (z) => { const r = 4 + 1.5 * lv, m = z.wall ? 1.35 : 1; G.fx.ring(p, r, C.white, 0.3); G.fx.ring(p, r * 1.25, col, 0.45); G.fx.light(p, col, 6, r * 2, 0.4); for (let j = 0; j < 14; j++) this.spark1(k, p.clone(), rnd().multiplyScalar(rand(8, 22)), 1.4); for (const e of near(p, r, 16)) { this.hurt(e, D * 0.75 * m, { dir: d.clone(), knock: 26, up: 11, heavy: true }); if (k !== 'neon') this.pay(k, e, D * 0.4, p); } if (z.wall) { G.ui.pop('Nailed to the wall', 'gold'); G.shake = 0.9; } G.snd.play('big', 0.75); if (lv > 1) this.linger(k, p, 2.6 + lv, 2 + lv * 0.6, D * 0.3); } });
  },
};
const HOTC = () => C.red, SPEED = { fire: 1.05, volt: 1.6, frost: 0.9, wind: 1.4, water: 0.95, metal: 1.15, earth: 0.7, gravity: 0.6, sound: 1.3, shadow: 1.2, time: 0.55, plant: 0.9, poison: 0.8 };
