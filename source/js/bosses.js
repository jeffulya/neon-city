// Three bosses: a rival as fast as you, a flying serpent, and a walking giant.
import { V, G, THREE, clamp, damp, dampV, rand, pick } from './util.js';
import { Enemy, TYPES, shoot, box } from './enemies.js';
import { Puppet, POSES, MOVES, pose, rgb, LEG } from './puppets.js';
import { C } from './fx.js';
import { PITCH } from './city.js';

const UP = V(0, 1, 0), a = V(), b = V(), c = V(), d = V(), m = V(), q = new THREE.Quaternion();
TYPES.rival = { hp: 9200, dmg: 15, spd: 33, r: 0.75, h: 1.4, look: { body: 'rival', scale: 1.6, col: rgb(0x1a1a26), col2: rgb(0x5a0a1c), glow: rgb(0xff2440), out: rgb(0xff1f3f, 1.3), weapon: { kind: 'blade', len: 1.4, wide: 1.2, col: rgb(0xff3050, 0.95), dual: true } }, score: 4000 };

// ---------- 1. Vanta, the rival ----------
export class Rival extends Enemy {
  constructor(pos, k) { super('rival', pos, { hpK: k * 1.05, dmgK: 1 + (k - 1) * 0.3 }); this.boss = true; this.name = 'Vanta'; this.poise = this.poiseMax = 560 * k; this.n = 0; this.cd = 1.6; this.last = ''; }
  get frac() { return this.hp / this.max; }
  damage(dmg, o = {}) {
    if (!this.alive) return; const down = this.down > 0; dmg *= down ? 1.6 : 0.6; this.hp -= dmg; this.pup.flash = 1; G.stats.dmg += dmg; G.ui.num(this.pos, dmg, o.crit); if (this.hp <= 0) { this.die(o); return; }
    if (down) { this.vel.copy(o.dir || UP).multiplyScalar((o.knock || 0) * 0.6); this.vel.y = (o.up || 0) * 0.55; return; }
    this.poise -= dmg * (o.heavy ? 1.6 : 1) * (G.player.counterT > 0 ? 1.6 : 1); if (this.state === 'move') this.vel.addScaledVector(o.dir || UP, (o.knock || 0) * 0.8);
    if (this.poise <= 0) { this.down = 3.6; this.state = 'down'; this.t = 0; this.threat = 0; this.vel.copy(o.dir || UP).multiplyScalar(18); this.vel.y = 12; G.ui.pop('Guard broken!', 'gold'); G.slowmo(0.3, 0.4); G.snd.play('big'); G.fx.ring(this.pos, 10, C.gold, 0.5); G.shake = 0.6; }
    else if ((this.taken = (this.taken || 0) + 1) > 6 && this.state === 'move') { this.taken = 0; this.escape(); this.cd = Math.min(this.cd, 0.12); }
  }
  escape() { const P = G.player; a.subVectors(this.pos, P.pos).setY(0).normalize(); m.set(-a.z, 0, a.x).multiplyScalar(pick([-1, 1])); this.vel.copy(a.add(m).normalize()).multiplyScalar(62); this.vel.y = 14; this.state = 'hop'; this.t = 0; G.fx.ring(this.pos, 4, C.red, 0.3); G.snd.play('dash'); }
  fighter(dt) {
    const P = G.player, p = this.pos, v = this.vel, D = p.distanceTo(P.pos), rage = this.frac < 0.5, T = G.diff.tele * (rage ? 0.82 : 1); this.taken = Math.max(0, (this.taken || 0) - dt * 0.8); if (this.down > 0) this.down -= dt;
    switch (this.state) {
      case 'spawn': v.set(0, -30, 0); this.walk(dt); if (this.t > 0.6) this.state = 'move'; return;
      case 'down': v.x *= Math.exp(-1.5 * dt); v.z *= Math.exp(-1.5 * dt); v.y -= 24 * dt; this.walk(dt); if (this.down <= 0) { this.poise = this.poiseMax *= 1.12; this.escape(); this.cd = 0.2; } return;
      case 'hop': v.y -= 30 * dt; this.walk(dt); if (this.t > 0.35) this.state = 'move'; return;
      case 'aim': { // a line shows exactly where the dash will go
        const u = this.t / this.wT; this.threat = this.wT - this.t; if (u < 0.72) { a.copy(P.pos).addScaledVector(P.vel, 0.17).sub(p); this.dd = Math.min(46, a.length() + 9); this.aimD.copy(a.normalize()); this.face.copy(a).setY(0).normalize(); } v.multiplyScalar(Math.exp(-4 * dt)); if (D > 34) v.addScaledVector(this.aimD, 130 * dt); this.walk(dt);
        G.fx.line(p, b.copy(p).addScaledVector(this.aimD, this.dd), 0.12 + 0.5 * u * u, C.red, 0.3 + 0.6 * u); if (u >= 1) { this.state = 'cut'; this.t = 0; this.struck = false; this.from = p.clone(); G.snd.play('dash'); G.fx.ring(p, 5, C.red, 0.3, this.aimD.clone()); } return;
      }
      case 'cut': this.threat = 0.1; v.copy(this.aimD).multiplyScalar(125); this.walk(dt); G.fx.line(this.from, p, 0.35, C.red, 0.8); if (!this.struck && D < 3.1) { this.struck = true; P.hurt(this.dmg, p); G.fx.slash(p, this.aimD, 'h', 4, C.red, 0.25); } if (this.t > this.dd / 125 || this.hit.wall) { this.threat = 0; v.multiplyScalar(0.25); if (--this.n > 0) this.aim(0.36 * T); else { this.state = 'move'; this.cd = rage ? 1.1 : 1.7; } } return;
      case 'fan': { const u = this.t / this.wT; this.threat = this.wT - this.t; v.multiplyScalar(Math.exp(-3 * dt)); this.walk(dt); G.fx.glow(p, 5 * u, C.red, 0.7); if (u >= 1) { this.threat = 0; const n = rage ? 7 : 5; b.copy(P.pos).addScaledVector(P.vel, 0.25).sub(p).normalize(); for (let i = 0; i < n; i++) { const k = (i - (n - 1) / 2) * 0.17; shoot(p, c.set(b.x * Math.cos(k) - b.z * Math.sin(k), b.y, b.z * Math.cos(k) + b.x * Math.sin(k)), 54, this.dmg * 0.7, this, { col: C.red, r: 0.7 }); } if (--this.n > 0) { this.t = 0; } else { this.state = 'move'; this.cd = 1.5; } } return; }
      case 'rise': v.set(0, 0, 0); a.copy(P.pos).addScaledVector(P.vel, 0.12); a.y += 24; dampV(p, a, 6, dt); this.threat = 1; if (this.t > 0.55 * T) { this.state = 'drop'; this.t = 0; m.copy(P.pos).addScaledVector(P.vel, 0.36); m.y = G.city.floor(m.x, m.z, P.pos.y + 1) + 0.2; this.land = m.clone(); this.warnR = G.fx.warn(m, 9, C.red, 0.42 * T); this.wT = 0.42 * T; this.from = p.clone(); G.snd.play('warn'); } return;
      case 'drop': this.threat = this.wT - this.t; if (this.t < this.wT * 0.6) return; p.lerpVectors(this.from, a.copy(this.land).setY(this.land.y + this.h), clamp((this.t / this.wT - 0.6) / 0.4, 0, 1)); if (this.t >= this.wT) { this.threat = 0; G.fx.ring(this.land, 10, C.red, 0.45); G.fx.burst(this.land, C.red, 34, 30, { grav: 30 }); G.shake = Math.max(G.shake, 0.6); G.snd.play('big'); if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 9 && P.pos.y - p.y < 5) P.hurt(this.dmg * 1.2, p, true); this.vel.set(0, 0, 0); this.state = 'move'; this.cd = rage ? 1 : 1.6; } return;
      default: this.threat = 0; this.cd -= dt; if (this.cd <= 0 && D < 50) { const o = ['cut', 'fan', 'rise'].filter((x) => x !== this.last), k = this.last = pick(o); if (k === 'cut') { this.n = rage ? 4 : 3; this.aim(0.62 * T); } else if (k === 'fan') { this.n = rage ? 2 : 1; this.state = 'fan'; this.wT = 0.55 * T; this.t = 0; G.snd.play('warn'); } else { this.state = 'rise'; this.t = 0; G.snd.play('jump', 0.7); } return; } { const kc = this.cd; super.fighter(dt); this.cd = kc; if (this.state === 'windup') this.state = 'move'; }
    }
  }
  token() { return false; }
  aim(T) { this.state = 'aim'; this.t = 0; this.wT = T; this.aimD ||= V(0, 0, 1); this.dd = 30; G.snd.play('warn'); }
  pose(dt) { const s = this.state; if (['aim', 'fan', 'cut', 'rise', 'drop', 'down'].includes(s) && this.alive) { const p = this.pup; d.copy(this.face); p.flip = p.spin = p.tw = 0; if (s === 'cut') { p.set(POSES.lunge, 50); d.copy(this.aimD); } else if (s === 'down') { p.set(POSES.hurt, 14); if (this.vel.length() > 9) p.flip = -this.t * 10; } else if (s === 'drop') p.attack(MOVES.blade[3], this.t / this.wT); else p.set(POSES.windup, 16); p.aim(d, UP, 22, dt); p.step(dt); } else super.pose(dt); }
}

// ---------- a glowing weak point on something bigger ----------
export class Core {
  constructor(owner, hp, rad = 1.7) { this.owner = owner; this.type = 'core'; this.pos = V(); this.prev = V(); this.vel = V(); this.rad = rad; this.hp = this.max = hp; this.alive = true; this.boss = true; this.prio = 0.6; this.threat = 0; this.flash = 0; this.floorY = 0; this.hits = 0; this.shield = 0; this.hidden = false; this.burn = 0; this.chill = 0; this.T = { score: 700 }; this.look = { out: rgb(0xffb02a, 1.6) }; this.gooC = [1, 0.5, 0.08, 0.5]; this.h = 0; }
  at(p, dt) { if (this.pos.lengthSq() && dt > 0) { VT.subVectors(p, this.pos).multiplyScalar(1 / dt); if (VT.length() > 90) VT.setLength(90); this.vel.lerp(VT, 0.5); } this.pos.copy(p); }
  damage(dmg, o = {}) { if (!this.alive || this.hidden) return; this.hp -= dmg; if (this.max > 100 && this.hp > 0 && (++this.hits > 5 || (o.heavy && this.hits > 2))) { this.hits = 0; this.shield = 1.9; this.hidden = true; const P = G.player; G.fx.ring(this.pos, 8, C.gold, 0.35); G.snd.play('gate', 0.6); if (P.target === this) { P.exit(); VT.subVectors(P.pos, this.pos).setY(0).normalize(); P.vel.addScaledVector(VT, 34).setY(17); } } this.flash = 1; G.stats.dmg += dmg; G.ui.num(this.pos, dmg, o.crit); if (this.hp <= 0) { this.alive = false; G.fx.burst(this.pos, C.gold, 44, 32, { life: 0.7, size: 0.2 }); G.fx.ring(this.pos, 12, C.gold, 0.5); G.snd.play('ko', 0.7); G.snd.play('big'); G.shake = 0.7; G.slowmo(0.3, 0.35); G.score(700); G.player.gain(0.12); this.owner.lost(this); } }
  update(dt) { this.flash = damp(this.flash, 0, 12, dt); if (this.shield > 0) { this.shield -= dt; if (this.shield <= 0) this.hidden = false; } if (this.burn > 0) { this.burn -= dt; this.hp = Math.max(1, this.hp - this.burnD * dt * 2); } return this.alive; }
  draw(B) { if (this.hidden && this.shield <= 0) return; if (this.hidden) { q.setFromAxisAngle(UP, G.time * 2); box(B, 'octa', this.pos, q, this.rad * 1.5, this.rad * 1.9, this.rad * 1.5, SHUT, SHUTO, this.flash); return; } const s = this.rad * (1.55 + 0.12 * Math.sin(G.time * 8)); q.setFromAxisAngle(UP, G.time * 2); box(B, 'octa', this.pos, q, s, s * 1.25, s, CORE, this.look.out, this.flash); G.fx.glow(this.pos, this.rad * 3.4, C.gold, 0.5); G.fx.glow(this.pos, this.rad * 1.1, C.gold, 0.8, 2, true, 0.018); }
}
const VT = V(), SHUT = rgb(0x4a4460), SHUTO = rgb(0x9a90c8, 1), CORE = rgb(0xffa01f, 1), HIDE = rgb(0x3b1f5e), HIDE2 = rgb(0x1c1034), EDGE = rgb(0xb04cff, 1.4), GLOW = rgb(0xff4fd8, 1);

// ---------- 2. The Leviathan. Also the hunter that chases you in escape stages. ----------
export class Serpent {
  constructor(pos, k, hunt) {
    this.name = 'The Leviathan'; this.hunt = hunt; this.pos = pos.clone(); this.vel = V(0, 0, 20); this.n = hunt ? 16 : 14; this.gap = 4.6; this.path = []; for (let i = 0; i < 400; i++) this.path.push(pos.clone().add(V(0, 0, -i * 0.5))); this.seg = Array.from({ length: this.n }, () => ({ p: V(), q: new THREE.Quaternion() })); this.alive = true; this.t = 0; this.k = k; this.cd = 3; this.state = 'roam'; this.fade = 1; this.jaw = 0; this.dmg = 17 * (1 + (k - 1) * 0.3);
    this.cores = []; if (!hunt) { for (const i of [2, 4, 6, 8, 10, 12]) { const c = new Core(this, 230 * k * G.diff.hp, 1.8); c.i = i; this.cores.push(c); } this.head = new Core(this, 1000 * k * G.diff.hp, 2.6); this.head.hidden = true; this.head.i = 0; this.total = this.cores.reduce((s, c) => s + c.max, 0) + this.head.max; G.enemies.push(...this.cores, this.head); }
  }
  get frac() { return ([...this.cores, this.head].reduce((s, c) => s + Math.max(0, c.hp), 0)) / this.total; }
  lost(c) { if (c === this.head) { this.alive = false; this.dt = 0; G.stage.bossDown(this); return; } this.stun = 1.6; if (this.cores.every((c) => !c.alive)) { this.head.hidden = false; G.ui.pop('Its head is exposed!', 'gold'); this.cd = 1.5; } else G.ui.pop(`${this.cores.filter((c) => c.alive).length} cores left`, 'gold'); }
  update(dt) {
    this.t += dt; const P = G.player, p = this.pos, v = this.vel, D = p.distanceTo(P.pos); if (!this.alive) { this.dt += dt; this.fade = 1 - this.dt / 1.6; if (Math.random() < 0.5) { const s = pick(this.seg); G.fx.burst(s.p, C.gold, 12, 20); if (Math.random() < 0.3) G.snd.play('ko'); } return this.dt < 1.6; }
    let sp = 31; if (this.stun > 0) { this.stun -= dt; sp = 15; }
    if (this.hunt) { // rubber-banded so it is always right behind you
      a.copy(P.pos).addScaledVector(P.vel, 0.08).sub(p); this.rest = (this.rest || 0) - dt; sp = (this.t < 1.5 ? 12 : clamp(20 + D * 0.56, 24, 70)) * (this.rest > 0 ? 0.35 : 1) * (0.9 + 0.1 * G.diff.spd); a.normalize().multiplyScalar(sp); dampV(v, a, 3.2, dt); if (D < 5 && this.rest <= 0) { if (P.hurt(this.dmg * 0.68, p, true)) { P.vel.copy(v).setY(0).normalize().multiplyScalar(48).setY(20); P.state = 'air'; } this.rest = 2.6; } this.jaw = clamp(1 - (D - 6) / 22, 0, 1);
    } else {
      this.cd -= dt * (this.head.hidden ? 1 : 1.4);
      if (this.state === 'aim') { this.threat = this.wT - this.t; const u = this.t / this.wT; if (u < 0.75) this.aimD.subVectors(a.copy(P.pos).addScaledVector(P.vel, 0.3), p).normalize(); G.fx.line(p, b.copy(p).addScaledVector(this.aimD, 75), 0.3 + 1.3 * u, C.red, 0.2 + 0.4 * u); dampV(v, a.copy(this.aimD).multiplyScalar(9), 4, dt); this.jaw = u; if (u >= 1) { this.state = 'charge'; this.t = 0; G.snd.play('boss'); } }
      else if (this.state === 'charge') { v.copy(this.aimD).multiplyScalar(82); if (D < 5.2) P.hurt(this.dmg * 1.2, p, true); if (this.t > 0.95) { this.state = 'roam'; this.jaw = 0; this.cd = rand(2, 3.2); this.goal = null; } }
      else {
        if (!this.goal || p.distanceTo(this.goal) < 14 || (this.gT -= dt) < 0) { const n = G.city.n, i = clamp(Math.round((P.pos.x + G.city.half) / PITCH) + ((Math.random() * 3) | 0) - 1, 1, n - 1), j = clamp(Math.round((P.pos.z + G.city.half) / PITCH) + ((Math.random() * 3) | 0) - 1, 1, n - 1); this.goal = V(G.city.cx(i), clamp(P.pos.y + rand(-6, 14), 9, 60), G.city.cx(j)); this.gT = 4; }
        a.subVectors(this.goal, p).normalize(); a.x += Math.sin(this.t * 2.1) * 0.35; a.z += Math.cos(this.t * 2.1) * 0.35; a.y += Math.sin(this.t * 1.7) * 0.25; if (D > 70) sp *= 1.9; dampV(v, a.normalize().multiplyScalar(sp), 1.7, dt);
        if (this.cd <= 0 && !(this.stun > 0)) { if (Math.random() < 0.45 && D < 75) { this.state = 'aim'; this.t = 0; this.wT = 0.95 * G.diff.tele; this.aimD ||= V(0, 0, 1); G.snd.play('warn'); } else { const n = 3 + (this.head.hidden ? 0 : 2); for (let i = 0; i < n; i++) { const s = this.seg[2 + ((Math.random() * (this.n - 3)) | 0)]; shoot(s.p, a.subVectors(P.pos, s.p).add(b.set(rand(-6, 6), rand(4, 14), rand(-6, 6))), 34, this.dmg * 0.55, null, { home: 1.5, t: 3.4, col: C.violet, r: 0.75 }); } this.cd = rand(2.2, 3.4); } }
      }
    }
    if (p.y < 5) { p.y = 5; if (v.y < 0) v.y *= -0.3; } p.addScaledVector(v, dt); const f = this.path[0]; if (f.distanceTo(p) > 0.5) { const n = this.path.pop(); n.copy(p); this.path.unshift(n); }
    // body follows the exact path of the head
    let acc = 0, k = 0, prev = p; for (let i = 0; i < this.n; i++) { const want = i * this.gap; while (k < this.path.length - 1 && acc < want) { acc += prev.distanceTo(this.path[k]); prev = this.path[k]; k++; } const s = this.seg[i]; if (i === 0) s.p.copy(p); else dampV(s.p, prev, 26, dt); const ah = i === 0 ? a.copy(v) : a.subVectors(this.seg[i - 1].p, s.p); if (ah.lengthSq() > 0.01) { M4.lookAt(ORI, ah.negate(), UP); s.q.slerp(q.setFromRotationMatrix(M4), 1 - Math.exp(-12 * dt)); } }
    for (const c of [...this.cores, this.head]) if (c) { const s = this.seg[c.i]; a.set(0, c.i ? 2.9 : 1.2, c.i ? 0 : 1.5).applyQuaternion(s.q).add(s.p); c.at(a, dt); } return true;
  }
  draw(B) { const f = this.fade, r = this.hunt ? 1.15 : 1; this.seg.forEach((s, i) => { const w = (i === 0 ? 1.25 : 1 - (i / this.n) * 0.55) * r; if (i === 0) {
    box(B, 'box', s.p, s.q, 3.6 * w, 2.6 * w, 4.6 * w, HIDE, EDGE, 0, f); for (const e of [1, -1]) { a.set(1.4 * e * w, 0.9 * w, 1.9 * w).applyQuaternion(s.q).add(s.p); box(B, 'octa', a, s.q, 0.9, 0.9, 1.3, GLOW, EDGE, 0, f); a.set(1.6 * e * w, 1.2 * w, -1.5 * w).applyQuaternion(s.q).add(s.p); q.setFromAxisAngle(b.set(1, 0, 0), -1.9).premultiply(s.q); box(B, 'spike', a, q, 0.9, 5 * w, 0.9, GLOW, EDGE, 0, f); }
    a.set(0, -1.5 * w - this.jaw * 0.8, 1.2 * w).applyQuaternion(s.q).add(s.p); q.setFromAxisAngle(b.set(1, 0, 0), this.jaw * 0.5).premultiply(s.q); box(B, 'box', a, q, 2.6 * w, 0.8 * w, 3.8 * w, HIDE2, EDGE, 0, f); G.fx.glow(a.set(0, -0.4, 3).applyQuaternion(s.q).add(s.p), 3 + 5 * this.jaw, C.pink, 0.8);
  } else { box(B, 'octa', s.p, s.q, 4.6 * w, 3.8 * w, 6.2, i % 2 ? HIDE : HIDE2, EDGE, 0, f); for (const e of [1, -1]) { a.set(1.7 * e * w, 0.4, 0).applyQuaternion(s.q).add(s.p); q.setFromAxisAngle(b.set(0, 0, 1), -1.25 * e).premultiply(s.q); box(B, 'spike', a, q, 0.8 * w, 3.4 * w, 1.6 * w, i % 2 ? HIDE2 : GLOW, EDGE, 0, f); } } }); }
}
const M4 = new THREE.Matrix4(), ORI = V();

// ---------- 3. The Colossus ----------
const STOMP = pose({ RH: 1.5, RK: 1.7, LH: -0.05, LK: 0.1, LO: 0.7, RO: 0.7, sp: -0.1 }), STAND = pose({ LO: 0.45, RO: 0.45, LE: 0.5, RE: 0.5, sp: 0.12, LH: 0.1, LK: 0.2, RH: -0.05, RK: 0.2 }), UPARM = pose({ RA: 2.9, RO: 0.3, RE: 0.4, LO: 0.7, sp: -0.25, st: -0.3, LH: 0.4, LK: 0.4 }), SMASH = pose({ rp: 0.35, sp: 0.6, RA: 1.0, RO: 0, RE: 0, LA: -0.4, LO: 0.6, LH: 1.1, LK: 1.2, RH: -0.5, RK: 0.6, y: -0.25 }), KNEEL = pose({ rp: 0.3, sp: 0.55, LA: 0.5, RA: 0.9, LO: 0.4, RO: 0.4, LE: 0.4, RE: 0.3, LH: 1.5, LK: 1.6, RH: 0.1, RK: 1.6, y: -0.48, hp: 0.3 }), GAZE = pose({ sp: 0.1, LO: 0.8, RO: 0.8, LA: -0.3, RA: -0.3, LE: 0.9, RE: 0.9, hp: 0.1 });
export class Colossus {
  constructor(pos, k) {
    this.name = 'The Colossus'; this.pos = pos.clone().setY(0); this.k = k; this.S = 15.5; this.dmg = 21 * (1 + (k - 1) * 0.25); this.pup = new Puppet({ body: 'titan', scale: this.S, col: rgb(0x56607e), col2: rgb(0x12141f), glow: rgb(0xff5a1a), out: rgb(0xff5a2a, 0.9) }); this.pup.phase = 0; this.face = V(0, 0, 1); this.t = 0; this.state = 'walk'; this.cd = 2.5; this.alive = true; this.fade = 1; this.waves = []; this.f = this.pos.clone();
    this.parts = ['kneeL', 'kneeR', 'handL', 'hand'].map((j) => { const c = new Core(this, 520 * k * G.diff.hp, 2.3); c.j = j; return c; }); this.heart = new Core(this, 1500 * k * G.diff.hp, 2.8); this.heart.j = 'heart'; this.heart.hidden = true; this.total = this.parts.reduce((s, c) => s + c.max, 0) + this.heart.max; G.enemies.push(...this.parts, this.heart); this.stand(0); this.pup.solve(this.body(V())); [...this.parts, this.heart].forEach((c) => c.at(this.joint(c), 0));
  }
  get frac() { return [...this.parts, this.heart].reduce((s, c) => s + Math.max(0, c.hp), 0) / this.total; }
  body(o) { return o.copy(this.pos).setY(LEG * this.S); }
  joint(c) { if (c.j === 'heart') return a.copy(this.pup.chest).addScaledVector(this.face, this.S * 0.34).setY(this.pup.chest.y + this.S * 0.32); a.copy(this.pup[c.j]); if (c.j.startsWith('knee')) a.addScaledVector(this.face, 1.9); return a; }
  lost(c) { if (c === this.heart) { this.alive = false; this.t = 0; G.stage.bossDown(this); return; } this.state = 'kneel'; this.t = 0; this.threat = 0; const n = this.parts.filter((c) => c.alive).length; if (!n) { this.heart.hidden = false; G.ui.pop('Its heart is open!', 'gold'); } else G.ui.pop(`${n} joints left`, 'gold'); }
  stand(dt) { this.pup.aim(this.face, UP, 3, dt || undefined); this.pup.step(dt); }
  update(dt) {
    this.t += dt; const P = G.player, p = this.pos, pu = this.pup; if (!this.alive) { pu.set(POSES.hurt, 2); pu.fade = 1 - this.t / 2.4; if (Math.random() < 0.6) { a.copy(p).add(b.set(rand(-6, 6), rand(2, 28), rand(-6, 6))); G.fx.burst(a, C.orange, 14, 26); if (Math.random() < 0.3) { G.snd.play('ko'); G.shake = 0.5; } } this.stand(dt); return this.t < 2.4; }
    a.subVectors(P.pos, p).setY(0); const H = a.length(); if (H > 0.5) { a.normalize(); if (this.state !== 'kneel') this.face.lerp(a, 1 - Math.exp(-1.3 * dt)).normalize(); } const T = G.diff.tele, rage = !this.heart.hidden;
    switch (this.state) {
      case 'walk': { this.cd -= dt; const s = 9; if (H > 14) { p.addScaledVector(this.face, s * dt); const L = PITCH * 1.35; p.x = clamp(p.x, -L, L); p.z = clamp(p.z, -L, L); pu.phase += dt * 2.3; const w = Math.sin(pu.phase), t = pu.tmp; t.set(STAND); t[16] = 0.15 + w * 0.5; t[18] = 0.25 + Math.max(0, -Math.cos(pu.phase)) * 0.8; t[19] = 0.15 - w * 0.5; t[21] = 0.25 + Math.max(0, Math.cos(pu.phase)) * 0.8; t[8] = -w * 0.4; t[12] = w * 0.4; pu.ref = t; pu.k = 6; const st = Math.floor(pu.phase / Math.PI + 0.5); if (st !== this.st) { this.st = st; G.snd.play('step'); if (H < 60) G.shake = Math.max(G.shake, 0.22); } } else pu.set(STAND, 5);
        if (this.cd <= 0) { const o = ['stomp', 'smash', 'beam', 'miss'].filter((x) => x !== this.last && (x !== 'stomp' || P.pos.y < 16)); this.state = this.last = pick(o); this.t = 0; this.done = false; G.snd.play('warn'); if (this.state === 'smash') { m.copy(P.pos).addScaledVector(P.vel, 0.5); m.y = G.city.floor(m.x, m.z, P.pos.y + 1) + 0.2; b.subVectors(m, p).setY(0); if (b.length() > 48) { b.setLength(48); m.set(p.x + b.x, 0.2, p.z + b.z); } this.tgt = m.clone(); G.fx.warn(m, 11.5, C.red, 1.0 * T); } if (this.state === 'beam') { this.lag = P.pos.clone().addScaledVector(P.vel, -0.8); } } break; }
      case 'stomp': pu.set(this.t < 0.9 * T ? STOMP : STAND, this.t < 0.9 * T ? 5 : 22); if (this.t < 0.9 * T) G.fx.glow(pu.footR, 9, C.red, 0.5 * this.t); if (!this.done && this.t > 1.02 * T) { this.done = true; this.boom(pu.footR); this.waves.push({ p: pu.footR.clone().setY(0.4), r: 3, hit: false }); if (rage) this.waves.push({ p: pu.footR.clone().setY(0.4), r: -14, hit: false }); } if (this.t > 1.5 * T) this.rest(); break;
      case 'smash': this.threat = Math.max(0, T - this.t); pu.set(this.t < 0.82 * T ? UPARM : SMASH, this.t < 0.82 * T ? 6 : 24); if (!this.done && this.t > T) { this.done = true; this.boom(this.tgt); G.fx.ring(this.tgt, 13, C.red, 0.5); if (Math.hypot(P.pos.x - this.tgt.x, P.pos.z - this.tgt.z) < 11.5 && P.pos.y < this.tgt.y + 7) P.hurt(this.dmg, this.tgt, true); } if (this.t > 1.6 * T) this.rest(); break;
      case 'beam': { pu.set(GAZE, 5); const u = this.t / (0.9 * T), on = u > 1; dampV(this.lag, P.pos, on ? 1.75 + (rage ? 0.4 : 0) : 5, dt); a.copy(pu.head).addScaledVector(this.face, this.S * 0.2); b.subVectors(this.lag, a).normalize(); const L = Math.min(170, G.city.ray(a, b, 170)); c.copy(a).addScaledVector(b, L); G.fx.line(a, c, on ? 1.15 : 0.12, on ? C.orange : C.red, on ? 1 : 0.35 + 0.4 * u); if (on) { G.fx.line(a, c, 0.45, C.white, 0.9); G.fx.glow(c, 7, C.orange, 0.9); if (Math.random() < 0.7) G.fx.burst(c, C.orange, 3, 18); d.subVectors(P.pos, a); const s = clamp(d.dot(b), 0, L); d.addScaledVector(b, -s); if (d.length() < 2.2) P.hurt(this.dmg * 0.85, c); if (Math.random() < 0.2) G.snd.play('orb'); } if (this.t > 3.3) this.rest(); break; }
      case 'miss': pu.set(GAZE, 6); if (this.t > 0.5 * T && (this.mT = (this.mT || 0) - dt) < 0 && (this.mN = this.mN ?? (rage ? 8 : 5)) > 0) { this.mT = 0.13; this.mN--; a.copy(pu.chest).addScaledVector(UP, 7).addScaledVector(this.face, -3); shoot(a, b.set(rand(-1, 1), 1.6, rand(-1, 1)), 38, this.dmg * 0.55, null, { home: 1.7, t: 4, col: C.red, r: 0.8 }); } if (this.t > 1.7) { this.mN = undefined; this.rest(); } break;
      case 'kneel': pu.set(KNEEL, 5); if (this.t < 0.3) G.shake = Math.max(G.shake, 0.5); if (this.t > (rage ? 4.5 : 2.4)) this.rest(); break;
    }
    for (let i = this.waves.length - 1; i >= 0; i--) { const w = this.waves[i]; w.r += 38 * dt; if (w.r > 0) { const n = 26; for (let j = 0; j < n; j++) { const q0 = (j / n) * 6.2832, q1 = ((j + 1) / n) * 6.2832; a.set(w.p.x + Math.cos(q0) * w.r, 1.1, w.p.z + Math.sin(q0) * w.r); b.set(w.p.x + Math.cos(q1) * w.r, 1.1, w.p.z + Math.sin(q1) * w.r); G.fx.line(a, b, 0.75, C.orange, 0.95); } const R = Math.hypot(P.pos.x - w.p.x, P.pos.z - w.p.z); if (!w.hit && Math.abs(R - w.r) < 1.6 && P.pos.y - P.h < 1.9) { w.hit = true; P.hurt(this.dmg * 0.8, w.p, true); } } if (w.r > 75) this.waves.splice(i, 1); }
    this.stand(dt); for (const c of [...this.parts, this.heart]) c.at(this.joint(c), dt); return true;
  }
  rest() { this.state = 'walk'; this.t = 0; this.threat = 0; this.cd = this.heart.hidden ? rand(1, 1.9) : rand(0.6, 1.2); }
  boom(p) { G.fx.ring(p, 16, C.orange, 0.5); G.fx.burst(p, C.orange, 40, 34, { grav: 34, life: 0.8, size: 0.22 }); G.shake = Math.max(G.shake, 0.85); G.snd.play('big', 0.55); G.inp.buzz(140, 1); }
  draw(B) { this.pup.draw(B, this.body(m)); }
}

