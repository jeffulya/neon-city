// Everyone you fight. Enemies run, climb and leap with the same city physics you use.
import { THREE, V, G, clamp, damp, dampV, hlen, rand, pick } from './util.js';
import { Puppet, POSES, MOVES, rgb, LEG } from './puppets.js';
import { C } from './fx.js';
import { PITCH } from './city.js';
import { NAT } from './natures.js';
import { bodyOfEl } from './hybrid.js';

const UP = V(0, 1, 0), a = V(), b = V(), c = V(), d = V(), m = V();
const RED = 0xff3b2a;
export const TYPES = {
  runner:  { grit: 5, hp: 50, dmg: 11, spd: 18.5, r: 0.7, h: 1.25, look: { body: 'grunt', scale: 1.32, col: rgb(0xc22a1e), col2: rgb(0x1c0a10), glow: rgb(0xff9a2f), out: rgb(RED, 0.9) }, score: 100 },
  blade:   { grit: 4, hp: 74, dmg: 14, spd: 22, r: 0.7, h: 1.3, look: { body: 'blade', scale: 1.4, col: rgb(0xd0187c), col2: rgb(0x1c0820), glow: rgb(0xff8fe0), out: rgb(0xff2fa0, 1), weapon: { kind: 'blade', len: 1.0, wide: 1, col: rgb(0xff5fc0, 0.8) } }, score: 180 },
  drone:   { hp: 30, dmg: 9, spd: 21, r: 0.9, h: 0.9, fly: true, look: { col: rgb(0xe06a12), col2: rgb(0x2a1608), glow: rgb(0xffc04a, 1), out: rgb(0xff8a1f, 1) }, score: 130 },
  brute:   { grit: 6, hp: 240, dmg: 22, spd: 14, r: 1.3, h: 2.1, rad: 1.5, armor: true, look: { body: 'brute', scale: 2.1, col: rgb(0x6a22b8), col2: rgb(0x140a24), glow: rgb(0xd68aff), out: rgb(0xa040ff, 1.1) }, score: 320 },
  courier: { hp: 190, dmg: 0, spd: 27, r: 0.7, h: 1.3, look: { body: 'courier', scale: 1.36, col: rgb(0xffae12), col2: rgb(0x2c1a06), glow: rgb(0xfff2c0), out: rgb(0xffd23f, 1.3), boardOn: true }, score: 600 },
  dummy:   { hp: 60, dmg: 0, spd: 9, r: 0.7, h: 1.25, look: { body: 'grunt', scale: 1.32, col: rgb(0xb86a2a), col2: rgb(0x24140a), glow: rgb(0xffd08a), out: rgb(0xff9a3a, 0.8) }, score: 0 },
};
let uid = 0;

export class Enemy {
  // Being held over and over wears off: each time lasts shorter than the last.
  tough(t) { const now = G.time; if (now - (this.hAt || -9) > 7) this.hN = 0; this.hAt = now; return t * 0.68 ** this.hN++; }
  // Stopped in time. Every hit is saved up and lands at once when time starts again.
  stasis(t) { if (!this.alive) return; t = this.boss ? t * 0.3 : this.tough(t); if (t < 0.1) return; this.sta = Math.max(this.sta || 0, G.time + t); this.bank ||= 0; this.threat = 0; }
  freeze(t) { if (!this.alive || this.boss) { this.chill = 2; return; } t = this.tough(t); if (t < 0.12) return; this.ice = Math.max(this.ice || 0, t * (this.elite || this.type === 'brute' ? 0.6 : 1)); this.threat = 0; if (this.warnR) { this.warnR.t = 1; this.warnR.m.visible = false; this.warnR = null; } G.fx.burst(this.pos, C.frost, 14, 10, { life: 0.5 }); }
  shock(t) { if (!this.alive || this.boss) return; t = this.tough(t); if (t < 0.1) return; this.zapT = Math.max(this.zapT || 0, t); this.threat = 0; }
  constructor(type, pos, o = {}) {
    const T = this.T = TYPES[type]; this.type = type; this.id = uid++; this.pos = pos.clone(); this.vel = V(); this.r = T.r; this.h = T.h; this.rad = T.rad || 0.8; this.alive = true; this.elite = o.elite; const k = (o.hpK || 1) * G.diff.hp * (o.elite ? 3.2 : 1);
    this.hp = this.max = T.hp * k; this.dmg = T.dmg * (o.dmgK || 1) * (o.elite ? 1.2 : 1); this.spd = T.spd * G.diff.spd * (o.elite ? 1.12 : 1) * rand(0.94, 1.06); this.fly = T.fly; this.hit = {}; this.state = 'spawn'; this.t = 0; this.threat = 0; this.cd = rand(0.5, 1.8); if (type === 'courier') this.prio = 0.5; this.leapCd = rand(0.3, 1.2); this.orb = rand(6.28); this.orbS = pick([-1, 1]) * rand(0.5, 1.1); this.armor = T.armor ? 1 : 0; this.burn = this.chill = 0; this.stun = 0; this.floorY = 0; this.face = V(0, 0, 1); this.want = V(); this.showHp = 0; this.fade = 0;
    const look = { ...T.look }; if (o.elite) { look.scale = (look.scale || 1.3) * 1.22; look.out = rgb(0xffd23f, 1.7); look.glow = rgb(0xffe08a); this.r *= 1.15; this.h *= 1.2; this.rad *= 1.2; this.armor = 1; this.prio = 0.9; }
    if (o.nat) { this.nat = o.nat; const [c1, c2, c3, c4] = NAT[o.nat].rgb; look.col = rgb(c1); look.col2 = rgb(c2); look.glow = rgb(c3, T.fly ? 1 : undefined); if (!o.elite) look.out = rgb(c4, 1.1); }
    this.look = look; const gc = look.out; this.gooC = [gc[0] * 0.75, gc[1] * 0.75, gc[2] * 0.75, 0.25]; if (!T.fly) { this.pup = new Puppet(look); this.pup.fade = 0; } else { this.sc = o.elite ? 1.7 : 1.15; this.flash = 0; } this.spinA = 0;
  }
  // ---------- being hit ----------
  damage(dmg, o = {}) {
    if (!this.alive) return; let nk; if (this.nat && !o.raw) { const m = G.nm(this); dmg *= m; nk = m > 1.1 ? 'weak' : m < 0.9 ? 'res' : undefined; if (nk === 'weak') { this.wk = (this.wk || 0) + dmg; if (!this.brk && this.wk > this.max * 0.4 && this.hp > dmg) { this.brk = true; G.player.tr.crack(this, dmg); } } }
    if (!o.raw) { const h = G.hm(this); dmg *= h; if (h > 1.1) nk ??= 'weak'; else if (h < 0.9) nk ??= 'res'; }
    if (this.sta > G.time && !this.boss) { this.bank += dmg; this.bankO = o; if (this.pup) this.pup.flash = 0.3; G.ui.num(this.pos, dmg); return; } if (this.ice > 0) { dmg *= 1.3; if (o.heavy) { dmg *= 1.35; this.ice = 0; G.fx.burst(this.pos, C.frost, 34, 26, { life: 0.6, size: 0.2, grav: 30 }); G.snd.play('gate', 1.8); G.ui.pop('Shattered', 'hero'); } } if (this.guard > 0) { dmg *= 0.15; this.hp -= dmg; G.ui.num(this.pos, dmg); return; } if (this.state === 'spawn') this.state = 'move'; if (o.special) this.grit = 0; else if (o.auto !== undefined) this.grit = (this.grit || 0) + (o.auto ? 1.7 : 1); let armored = this.armor > 0; if (armored) { dmg *= o.heavy ? 1 : 0.55; this.armor -= o.heavy ? 0.5 : 0.08; if (this.armor <= 0) { armored = false; this.armorT = 5; G.ui.pop('Armor broken', 'violet'); G.fx.burst(this.pos, C.violet, 26, 22); G.snd.play('big', 1.3); } }
    if (this.frail > G.time) dmg *= 1.25; if (this.rx) dmg *= this.soft || 1; this.hitT = G.time;
    if (this.type === 'courier' && !this.slip && this.hp - dmg < this.max * 0.5) { // the first catch never sticks: it wriggles out and bolts
      this.slip = true; G.ui.num(this.pos, dmg); this.hp = this.max * 0.5; this.showHp = 3; this.guard = 1.3; this.slipT = G.time + 1.7; this.state = 'move'; this.t = 0; this.stun = 0; this.burstT = 1.7; this.tired = 0; this.node = this.prev = null; this.goal = null; a.subVectors(this.pos, G.player.pos).setY(0).normalize(); this.vel.copy(a).multiplyScalar(40).setY(14); this.lane = Math.atan2(a.x, a.z); G.fx.ring(this.pos, 8, C.gold, 0.4); G.fx.burst(this.pos, C.gold, 20, 20); G.snd.play('dash'); G.ui.pop('Slipped away', 'gold'); return;
    }
    this.hp -= dmg; if (this.rx || this.lsh) G.player.tr.rxHit(this, dmg, o); this.showHp = 3; if (this.pup) this.pup.flash = o.heavy ? 0.7 : 0.38; else this.flash = 0.7; G.stats.dmg += dmg; G.ui.num(this.pos, dmg, o.crit, nk);
    if (!armored || o.heavy) { const w = this.type === 'brute' ? 0.55 : 1; this.vel.copy(o.dir || UP).multiplyScalar((o.knock || 0) * w); this.vel.y = (o.up || 0) * w + Math.max(0, (o.dir?.y || 0) * 4); this.fallT = 0; if (o.air && o.up > -20) { this.vel.multiplyScalar(0.3); this.vel.y = -3.5; this.fallT = 0.5; } this.state = 'hurt'; this.t = 0; this.stun = o.heavy ? 0.75 : 0.5; this.threat = 0; this.tum = o.heavy ? 1 : 0; this.jug = 0.3; if (this.warnR) { this.warnR.t = 1; this.warnR.m.visible = false; this.warnR = null; } }
    if (this.hp <= 0) { this.die(o); return; } if ((this.grit || 0) > (this.T.grit || 5) * (this.elite ? 0.8 : 1) && !this.fly && this.type !== 'courier' && this.type !== 'dummy') this.breakFree();
  }
  // Tired of being hit the same way: bursts out, shrugs off damage for a moment, then swings back.
  breakFree() { this.grit = 0; this.guard = 0.75; this.vel.set(0, 3, 0); this.state = 'break'; this.t = 0; this.stun = 0; this.pup?.poke(UP, 0.9); if (this.pup) this.pup.flash = 1; const c2 = new C.red.constructor().setRGB(...this.look.out.slice(0, 3)); G.fx.ring(this.pos, 9, c2, 0.45); G.fx.ring(this.pos, 5, C.white, 0.25); G.fx.goo(this.pos, this.gooC, 14, 20, null, 0.3); G.snd.play('big', 1.4); G.player.thrown(this); }
  die(o = {}) {
    if (this.ven > 2) G.player.tr.spill(this); this.alive = false; G.player.tr.gone(this); this.threat = 0; this.t = 0; const col = new C.red.constructor().setRGB(...this.look.out.slice(0, 3)); this.vel.copy(o.dir || UP).multiplyScalar(26).add(a.set(0, 9, 0)); G.fx.burst(this.pos, col, this.type === 'brute' || this.elite ? 40 : 22, 24, { life: 0.6, size: 0.17, grav: 20 }); G.fx.burst(this.pos, C.white, 6, 30, { life: 0.25 }); G.fx.ring(this.pos, this.elite ? 9 : 5, col, 0.35); G.fx.goo(this.pos, this.gooC, this.type === 'brute' || this.elite ? 30 : 16, 22, o.dir, this.type === 'brute' ? 0.6 : 0.42); G.snd.play('ko', rand(0.9, 1.2)); G.stats.kills++; G.score(this.T.score * (this.elite ? 4 : 1)); const S = G.player.st; const heal = S.leech + (G.diff.heal || 0); if (heal && !G.player.dead) G.run.hp = Math.min(S.maxHp, G.run.hp + heal); G.player.gain(0.03); G.stage?.onKill(this); if (this.elite) G.slowmo(0.3, 0.5);
  }

  update(dt) {
    if (this.alive && this.bank !== undefined && this.sta > G.time && !this.boss) { G.fx.el.onFoe(this, dt); return true; } if (this.bank > 0 && !(this.sta > G.time) && this.alive) { const d = this.bank * 1.2, o = this.bankO || {}; this.bank = 0; G.fx.ring(this.pos, 3.5, G.fx.el.hot.time, 0.25); this.damage(d, { ...o, raw: true, special: true, heavy: true, knock: Math.max(24, o.knock || 0), up: 9 }); }
    if (this.root > G.time && !this.boss) { this.vel.x = this.vel.z = 0; if (this.vel.y > 0) this.vel.y = 0; if (this.state !== 'hurt') { this.state = 'hurt'; this.stun = 0; this.jug = 0; } this.stun = Math.max(this.stun, 0.1); this.threat = 0; }
    this.t += dt; this.showHp -= dt; if (this.pup) this.pup.fade = this.alive ? Math.min(1, this.pup.fade + dt * 4) : 1 - this.t / 0.55; else { this.fade = this.alive ? Math.min(1, this.fade + dt * 4) : 1 - this.t / 0.5; this.flash = damp(this.flash, 0, 24, dt); }
    if (!this.alive) { this.vel.y -= 30 * dt; G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.spinA += dt * 13; this.pose(dt); return this.t < 0.55; }
    if (this.burn > 0) { this.burn -= dt; this.bt = (this.bt || 0) - dt; if (this.bt <= 0) { this.bt = 0.4; this.hp -= this.burnD; this.showHp = 2; G.ui.num(this.pos, this.burnD, false, 'fire'); if (this.hp <= 0) { this.die({}); return true; } } }
    if (this.cutD && this.cutT > G.time && G.time > (this.cutQ || 0)) { this.cutQ = G.time + 0.35; const d = this.cutD * this.cuts; this.hp -= d; this.showHp = 2; G.stats.dmg += d; G.ui.num(this.pos, d, false, 'cut'); G.fx.goo(this.pos, this.gooC || this.look?.out || [1, 0.2, 0.2, 0], 3, 6, UP, 0.16); if (this.hp <= 0) { this.die({}); return true; } }
    if (this.ven > 0 && G.time > this.venT) { this.venT = G.time + 0.4; const d = this.ven * this.venD * G.nm(this); this.hp -= d; this.showHp = 2; G.stats.dmg += d; G.ui.num(this.pos, d, false, 'tox'); this.ven -= 0.7; if (this.ven >= 9 && this.armor > 0) this.armor = 0.01; if (this.hp <= 0) { this.die({}); return true; } }
    G.fx.el.onFoe(this, dt); if (this.armorT > 0) { this.armorT -= dt; if (this.armorT <= 0 && this.T.armor) this.armor = 1; }
    if (this.ice > 0 || this.zapT > 0) { // held in place: frozen solid, or shaking with current
      const z = this.zapT > 0; this.ice = Math.max(0, (this.ice || 0) - dt); this.zapT = Math.max(0, (this.zapT || 0) - dt); this.vel.x *= Math.exp(-5 * dt); this.vel.z *= Math.exp(-5 * dt); if (!this.fly) this.vel.y -= 30 * dt; else this.vel.y *= Math.exp(-5 * dt); G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.floorY = G.city.floor(this.pos.x, this.pos.z, this.pos.y); if (z && this.pup) { this.pup.poke(a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)), 0.08); this.pup.set(POSES.star, 30); this.pup.step(dt); } this.state = 'hurt'; this.stun = 0.15; return true;
    }
    if (this.rx && G.player.tr.reacting(this, dt)) return this.alive || this.t < 0.55;
    const k = Math.min(this.chill > 0 ? 0.45 : 1, this.slT > G.time ? this.sl : 1); if (this.chill > 0) { this.chill -= dt; if (Math.random() < dt * 14) G.fx.spark(a.copy(this.pos).add(b.set(rand(-0.6, 0.6), rand(-1, 1), rand(-0.6, 0.6))), b.set(0, 1, 0), C.frost, 0.5, 0.14, 1); }
    if (this.guard > 0) this.guard -= dt; const dd = dt * k; this.floorY = G.city.floor(this.pos.x, this.pos.z, this.pos.y);
    if (this.state === 'hurt') this.hurtState(dd); else if (this.type === 'drone') this.drone(dd); else if (this.type === 'courier') this.courier(dd); else this.fighter(dd);
    // too far away: rejoin the fight ahead of you
    if (this.pos.distanceTo(G.player.pos) > (this.type === 'courier' ? 1e9 : 125) && this.state !== 'hurt') G.stage?.place(this);
    this.pose(dt); return true;
  }
  hurtState(dt) {
    this.jug -= dt; this.stun -= dt; this.fallT -= dt; if (this.fallT > 0 && this.vel.y < -15) this.vel.y = -15; this.vel.y -= (this.fallT > 0 ? 24 : this.jug > 0 ? 6 : this.fly ? 4 : 34) * dt; const s = this.vel.length(), k = Math.exp(-(this.fly ? 2.4 : 1.1) * dt); this.vel.x *= k; this.vel.z *= k; if (this.fly) this.vel.y *= k; G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.spinA += dt * 12 * (this.tum || 0); if (this.spiked && (this.hit.ground || this.pos.y - this.h < 0.2)) { this.spiked = false; a.copy(this.pos).y -= this.h - 0.1; G.fx.ring(a, 9, C.white, 0.35); G.fx.goo(a, this.gooC, 16, 20, null, 0.36); G.shake = Math.max(G.shake, 0.6); G.snd.play('big', 0.6); this.pup?.poke(UP, -0.9); this.vel.y = 17; G.player.blast(a, 7, G.player.st.dmg * 0.9, C.gold, this); this.damage(G.player.st.dmg * 0.8, { special: true, up: 15, heavy: true }); if (!this.alive) return; }
    if (this.hit.wall && this.hit.impact > 19 && !this.splat) { this.splat = 0.8; G.fx.ring(a.copy(this.pos).add(b.set(-this.hit.nx, 0, -this.hit.nz).multiplyScalar(this.r)), 5, C.white, 0.35, b.set(this.hit.nx, 0, this.hit.nz)); G.shake = Math.max(G.shake, 0.4); G.snd.play('big', 1.2); G.player.tr.wallMark(this, this.hit.nx, this.hit.nz); this.damage(G.player.st.dmg * 1.4, { dir: b.set(this.hit.nx, 0, this.hit.nz), knock: 5, up: 7 }); G.ui.pop('Wall slam', 'hero'); if (!this.alive) return; } if (this.splat) this.splat = Math.max(0, this.splat - dt);
    if (this.stun <= 0 && (this.hit.ground || this.fly || s < 4 || this.stun < -1.2)) { this.state = 'move'; this.t = 0; this.cd = Math.max(this.cd, rand(0.5, 1.1)); this.spinA = 0; this.tum = 0; }
  }
  token() { let n = 0; for (const e of G.enemies) if (e.alive && e.threat > 0) n++; return n < G.maxAtk && G.time > (G.nextAtk || 0); }

  // ---------- ground fighters ----------
  fighter(dt) {
    const P = G.player, p = this.pos, v = this.vel, dx = P.pos.x - p.x, dy = P.pos.y - p.y, dz = P.pos.z - p.z, H = Math.hypot(dx, dz), D = Math.hypot(H, dy), brute = this.type === 'brute';
    this.cd -= dt; this.leapCd -= dt; this.orb += this.orbS * dt;
    if (this.type === 'dummy') { v.x = Math.cos(this.orb) * this.spd; v.z = Math.sin(this.orb) * this.spd; v.y -= 36 * dt; G.city.move(p, v, this.r, this.h, dt, this.hit); return; }
    switch (this.state) {
      case 'spawn': v.set(0, this.t < 0.35 ? v.y - 30 * dt : v.y - 36 * dt, 0); G.city.move(p, v, this.r, this.h, dt, this.hit); if (this.t > 0.45) this.state = 'move'; return;
      case 'break': v.x *= Math.exp(-6 * dt); v.z *= Math.exp(-6 * dt); v.y -= 36 * dt; this.walk(dt); if (this.t > 0.22) this.wind(0.42 * G.diff.tele); return;
      case 'windup': {
        const T = this.wT; this.threat = T - this.t; a.set(P.pos.x + P.vel.x * 0.3 - p.x, 0, P.pos.z + P.vel.z * 0.3 - p.z).normalize(); this.face.copy(a);
        if (brute) { v.x *= Math.exp(-5 * dt); v.z *= Math.exp(-5 * dt); } else { const s = Math.min(this.spd * 1.15, hlen(P.vel) + 4); v.x = damp(v.x, a.x * (H > 9 ? s : 4), 7, dt); v.z = damp(v.z, a.z * (H > 9 ? s : 4), 7, dt); }
        v.y -= 36 * dt; this.walk(dt); if (this.t >= T) this.strike(); return;
      }
      case 'lunge': {
        this.threat = 0.12; if (brute) { v.y -= 46 * dt; G.city.move(p, v, this.r, this.h, dt, this.hit); if ((this.hit.ground || this.hit.wall) && this.t > 0.25) this.quake(); return; }
        if (this.t < 0.22) { a.subVectors(P.pos, p).normalize().multiplyScalar(this.lsp); dampV(v, a, 10, dt); } G.city.move(p, v, this.r, this.h, dt, this.hit); if (Math.random() < 0.6) G.fx.spark(p, a.copy(v).multiplyScalar(0.1), C.red, 0.3, 0.2, 2);
        if (!this.struck && D < 3.1) { this.struck = true; G.fx.slash(p, this.face, 'h', 3, C.red, 0.2); P.hurt(this.dmg, p); }
        if (this.t > 0.36) { this.threat = 0; if (this.type === 'blade' && !this.again) { this.again = true; this.wind(0.34); } else { this.again = false; this.state = 'flee'; this.t = 0; this.fl = rand(0.7, 1.5); } } return;
      }
      case 'flee': a.set(-dx / (H || 1), 0, -dz / (H || 1)); m.set(-a.z, 0, a.x).multiplyScalar(Math.sign(this.orbS)); a.add(m).normalize(); this.goTo(a, this.spd * 1.12, dt, false); if (this.t > this.fl) this.state = 'move'; return;
      default: {
        this.threat = 0; const R = brute ? 5 : 8.5; a.set(P.pos.x + P.vel.x * 0.35 + Math.cos(this.orb) * R - p.x, 0, P.pos.z + P.vel.z * 0.35 + Math.sin(this.orb) * R - p.z); const l = a.length(); if (l > 1) a.multiplyScalar(1 / l); this.goTo(a, l > 26 ? this.spd * 1.35 : l > 3 ? this.spd : this.spd * 0.5, dt, true);
        if (this.leapCd <= 0 && (this.hit.ground || this.climb) && (D > 20 || dy > 5) && D < 85) { this.leap(P); return; }
        if (this.cd <= 0 && D < (brute ? 30 : 17) && Math.abs(dy) < (brute ? 14 : 11) && this.token()) this.wind((brute ? 0.85 : this.type === 'blade' ? 0.5 : 0.6) * G.diff.tele * rand(0.95, 1.12));
      }
    }
  }
  wind(T) { this.state = 'windup'; this.t = 0; this.wT = T; this.threat = T; this.struck = false; this.cd = rand(1.3, 2.8) / G.aggro; G.nextAtk = G.time + 0.26 / G.aggro; G.snd.play('warn'); const s = G.fx.ring(this.pos, 3.4, C.red, T); s.grow = false; s.m.scale.setScalar(2.6); s.follow = this.pos; }
  strike() {
    const P = G.player; this.state = 'lunge'; this.t = 0; if (this.type === 'brute') { const T = 0.62; a.copy(P.pos).addScaledVector(P.vel, 0.3); a.y = G.city.floor(a.x, a.z, P.pos.y + 2); b.subVectors(a, this.pos); const h = Math.hypot(b.x, b.z), mx = 34; if (h > mx) { b.x *= mx / h; b.z *= mx / h; a.set(this.pos.x + b.x, 0, this.pos.z + b.z); a.y = G.city.floor(a.x, a.z, P.pos.y + 2); } this.vel.set(b.x / T, clamp((a.y + this.h - this.pos.y) / T + 23 * T, 12, 46), b.z / T); a.y += 0.15; this.warnR = G.fx.warn(a, 8.5, C.red, T); G.snd.play('jump', 0.6); }
    else { a.copy(P.pos).addScaledVector(P.vel, 0.12).sub(this.pos); const l = a.length(); this.lsp = clamp(l / 0.2, 34, 64); this.vel.copy(a.multiplyScalar(this.lsp / (l || 1))); G.snd.play('whoosh'); }
  }
  quake() { const P = G.player; a.copy(this.pos).y -= this.h - 0.15; G.fx.ring(a, 9.5, C.red, 0.45); G.fx.ring(a, 6, C.orange, 0.3); G.fx.burst(a, C.orange, 24, 22, { grav: 30, life: 0.6 }); G.snd.play('big', 0.7); const dst = P.pos.distanceTo(this.pos); G.shake = Math.max(G.shake, clamp(1 - dst / 45, 0, 0.6)); if (Math.hypot(P.pos.x - a.x, P.pos.z - a.z) < 8.5 && P.pos.y - a.y < 4.5) P.hurt(this.dmg, this.pos, true); this.state = 'flee'; this.fl = 0.9; this.t = 0; this.threat = 0; this.vel.multiplyScalar(0.2); this.warnR = null; }
  goTo(dir, sp, dt, climbOk) {
    const v = this.vel; this.face.lerp(dir, 1 - Math.exp(-9 * dt)); if (this.climb) { v.y = this.spd * 0.95; v.x = -this.cn.x * 4 + dir.x * 5; v.z = -this.cn.z * 4 + dir.z * 5; G.city.move(this.pos, v, this.r, this.h, dt, this.hit); this.climbT -= dt; if (!this.hit.wall || this.climbT <= 0) { this.climb = false; if (this.climbT > 0) { v.y = 12; v.x = -this.cn.x * 14; v.z = -this.cn.z * 14; } else { v.x = this.cn.x * 14; v.z = this.cn.z * 14; } } return; }
    const g = this.hit.ground, k = g ? 7 : 1.6; v.x = damp(v.x, dir.x * sp, k, dt); v.z = damp(v.z, dir.z * sp, k, dt); v.y -= 36 * dt; this.walk(dt);
    if (this.hit.wall && climbOk && dir.x * this.hit.nx + dir.z * this.hit.nz < -0.25) { if (G.player.pos.y > this.pos.y + 5 || this.hit.wall.y1 - this.pos.y < 24) { this.climb = true; this.climbT = 3.2; this.cn = V(this.hit.nx, 0, this.hit.nz); } else { v.x += this.hit.nz * sp * Math.sign(this.orbS); v.z += this.hit.nx * sp * Math.sign(this.orbS); } }
  }
  walk(dt) { G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); }
  leap(P) { const T = clamp(this.pos.distanceTo(P.pos) / 42, 0.5, 1.35); a.copy(P.pos).addScaledVector(P.vel, T * 0.75); b.subVectors(a, this.pos); const h = Math.hypot(b.x, b.z), mx = 62 * T; if (h > mx) { b.x *= mx / h; b.z *= mx / h; } this.vel.set(b.x / T, clamp(b.y / T + 18 * T, 10, 48), b.z / T); this.climb = false; this.leapCd = rand(1.4, 3); this.hit.ground = false; this.pos.y += 0.1; a.copy(this.pos).y -= this.h; G.fx.ring(a, 3, C.red, 0.3); }

  // ---------- flying shooters ----------
  drone(dt) {
    const P = G.player, p = this.pos, v = this.vel; this.cd -= dt; this.orb += this.orbS * dt * 0.8; a.set(P.pos.x + P.vel.x * 0.5 + Math.cos(this.orb) * 15, Math.max(G.city.floor(p.x, p.z, p.y) + 4, P.pos.y + 3 + Math.sin(this.orb * 2.3) * 4), P.pos.z + P.vel.z * 0.5 + Math.sin(this.orb) * 15).sub(p); const l = a.length(); a.multiplyScalar(Math.min(this.spd * (l > 35 ? 1.7 : 1), l * 2.2) / (l || 1)); dampV(v, a, this.state === 'windup' ? 1.2 : 3.2, dt); G.city.move(p, v, this.r, this.h, dt, this.hit); if (this.hit.wall) { v.y += 60 * dt; v.x += this.hit.nx * 14; v.z += this.hit.nz * 14; } this.face.subVectors(P.pos, p).normalize();
    if (this.state === 'spawn' && this.t > 0.5) this.state = 'move';
    if (this.state === 'windup') { this.threat = 0.5; G.fx.glow(p, 1 + 3 * (this.t / this.wT), C.orange, 0.8); G.fx.line(p, a.copy(this.face).multiplyScalar(26).add(p), 0.03, C.orange, 0.5 * (this.t / this.wT)); if (this.t > this.wT) { this.state = 'move'; this.threat = 0; const n = this.elite ? 3 : 1; const lead = p.distanceTo(P.pos) / 46; b.copy(P.pos).addScaledVector(P.vel, lead * 0.75).sub(p).normalize(); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * 0.22; shoot(p, c.set(b.x * Math.cos(q) - b.z * Math.sin(q), b.y, b.z * Math.cos(q) + b.x * Math.sin(q)), 46, this.dmg, this); } v.addScaledVector(b, -12); } }
    else { this.threat = 0; if (this.cd <= 0 && l < 40 && this.token() && G.city.clear(p, P.pos)) { this.state = 'windup'; this.t = 0; this.wT = 0.62 * G.diff.tele; this.cd = rand(2.2, 3.6) / G.aggro; G.nextAtk = G.time + 0.3 / G.aggro; } }
  }

  // ---------- the one that runs away ----------
  courier(dt) {
    const P = G.player, p = this.pos, v = this.vel; const D = p.distanceTo(P.pos); if (this.state === 'spawn') this.state = 'move';
    const node = (i, j, o) => o.set(G.city.cx(i), this.alt || 8, G.city.cx(j));
    if (!this.node || Math.hypot(p.x - this.goal.x, p.z - this.goal.z) < 8 || (this.nodeT = (this.nodeT || 0) - dt) < 0) { // choose the next crossing, away from you
      const i = this.node ? this.node[0] : Math.round((p.x + G.city.half) / PITCH), j = this.node ? this.node[1] : Math.round((p.z + G.city.half) / PITCH); let best = null, bs = -1e9; for (const [q, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + q, z = j + w; node(x, z, a); const away = a.distanceTo(P.pos) - D; let s = away * (this.spook > G.time ? 1.4 : D > 120 ? -1.3 : D > 95 ? -0.2 : 1) + rand(0, 24); if (this.lane !== undefined && D < 110) s += 34 * (q * Math.sin(this.lane) + w * Math.cos(this.lane)); for (const e of G.enemies) if (e !== this && e.alive && e.type === 'courier') { const now = p.distanceTo(e.pos), then = a.distanceTo(e.pos); s += (then - now) * (now < 110 ? 0.6 : now > 150 ? -0.9 : 0); } if (this.prev && x === this.prev[0] && z === this.prev[1]) s -= 70; if (s > bs) { bs = s; best = [x, z]; } }
      this.prev = this.node; this.node = best || [i, j]; this.alt = pick([3, 9, 16, 24, 32]); this.goal = node(...this.node, V()); this.nodeT = 5; if (this.lane !== undefined && Math.random() < 0.3) this.lane += rand(-0.9, 0.9);
    }
    this.burstT = (this.burstT ?? 0) - dt; if (D < 13 && this.burstT < -2) { this.burstT = 0.9; G.fx.ring(p, 4, C.gold, 0.3); G.snd.play('dash'); } const near = clamp((D - 70) / 70, 0, 1), sp = (this.burstT > 0 ? (this.slipT > G.time ? 48 : 40) : this.spook > G.time ? 38 : 32 - near * 10) * (G.diff.spd * 0.5 + 0.5) * (this.tired > 0 ? 0.55 : 1) * (G.stage.i < 5 ? 0.93 : 1) * (1 - 0.5 * clamp((G.stage.t - 30) / (G.stage.p.time || 100), 0, 1.7)); this.tired = (this.tired || 0) - dt; if (this.burstT > -0.05 && this.burstT < 0) this.tired = 1.7;
    a.subVectors(this.goal, p); a.y *= 1.3; a.normalize().multiplyScalar(sp); dampV(v, a, 3.4, dt); G.city.move(p, v, this.r, this.h, dt, this.hit); if (this.hit.wall) { v.y += 120 * dt; v.x += this.hit.nx * 8; v.z += this.hit.nz * 8; } if (hlen(v) > 2) this.face.set(v.x, 0, v.z).normalize(); if (Math.random() < 0.7) G.fx.spark(a.copy(p).add(b.set(0, -1.2, 0)), b.copy(v).multiplyScalar(-0.15), C.gold, 0.6, 0.22, 2); this.threat = 0;
  }

  // ---------- drawing ----------
  pose(dt) {
    const p = this.pup; if (!p) return; p.floor = this.alive && !this.look.boardOn && this.hit.ground && (this.state === 'windup' || (this.state === 'break') || (hlen(this.vel) < 4 && this.state !== 'hurt')) ? this.floorY : null; const v = this.vel, hs = hlen(v); let k = 14; c.copy(UP); d.copy(this.face).setY(0); if (d.lengthSq() < 0.01) d.set(0, 0, 1); p.spin = p.flip = p.tw = 0;
    if (!this.alive) { p.set(POSES.hurt, 14); p.flip = -this.spinA; } else switch (this.state) {
      case 'hurt': p.set(POSES.hurt, 30); d.set(-v.x, 0, -v.z); if (d.lengthSq() < 1) d.copy(this.face); if (this.tum) p.flip = -this.spinA; break;
      case 'break': p.set(POSES.star, 30); break;
      case 'windup': p.set(POSES.windup, 16); k = 20; break;
      case 'lunge': if (this.type === 'brute') p.set(v.y > 0 ? POSES.rise : POSES.windup, 14); else if (this.struck) p.attack(MOVES.blade[0], 0.6); else p.set(POSES.lunge, 34); d.set(v.x, 0, v.z); break;
      default: if (this.type === 'courier') { p.set(POSES.board, 10); c.addScaledVector(b.set(-this.face.z, 0, this.face.x), 0).normalize(); }
        else if (this.climb) { p.run(this.spd, dt, true); d.copy(UP); c.copy(this.cn); } else if (this.hit.ground || this.hit.step) p.run(hs, dt); else if (v.y > 0) p.set(POSES.rise, 10); else p.flail(dt, 9, 0.6); if (!this.climb && hs > 3) d.set(v.x, 0, v.z);
    }
    p.aim(d, c, k, dt); p.step(dt);
  }
  draw(B) {
    const fx = G.fx, p = this.pos; if (this.pup) { const s = this.pup.scale; m.copy(p); if (this.climb) m.addScaledVector(this.cn, -this.r + LEG * s); else m.y += -this.h + LEG * s + (this.look.boardOn ? 0.16 : 0) - (this.sunk || 0);  const L = this.pup.look; if (this.ice > 0) this.pup.look = { ...L, col: ICE, col2: ICE2, glow: ICE, out: ICE3 }; else if (this.rx?.tint) { const w = bodyOfEl(this.rx.el); this.pup.look = { ...L, col: w.c, col2: w.c, glow: w.o, out: [w.o[0], w.o[1], w.o[2], 1] }; } this.pup.draw(B, m); this.pup.look = L; if (this.ice > 0) { G.fx.glow(this.pos, 2.6, C.frost, 0.35); } }
    else drawDrone(B, this);
    if (!this.alive) return; const col = this.look.out; T_.setRGB(col[0], col[1], col[2]);
    if (this.state === 'windup') { const u = this.t / this.wT; fx.glow(a.copy(p).setY(p.y + this.h + 1.4), 0.5 + 0.15 * Math.sin(G.time * 30), C.red, 1, 3, true, 0.024); fx.glow(p, 3 + 3 * u, C.red, 0.5 * u); }
    const far = p.distanceTo(G.player.pos), big = this.elite || this.type === 'courier'; fx.glow(a.copy(p).setY(p.y + this.h + 1.05), 0.3, T_, clamp((far - 9) / 12, big ? 0.9 : 0.15, 1), 3, true, big ? 0.026 : 0.017);
    if (this.nat) sign(this, far);
    if (far > 34) fx.line(a.copy(p).setY(p.y + this.h + 2), b.copy(a).setY(a.y + 22), 0.16, T_, clamp((far - 34) / 30, 0, 1) * 0.42);
    if (this.showHp > 0 && !this.boss) hpBar(p, this.h + 0.75, this.elite || this.type === 'brute' ? 1.6 : 0.95, this.hp / this.max, this.armor > 0 ? C.violet : C.red);
  }
}
const ICE = [0.62, 0.86, 1, 0], ICE2 = [0.3, 0.6, 0.85, 0], ICE3 = [0.6, 0.95, 1, 1.6], T_ = new C.red.constructor(), BK = new C.red.constructor(0x331118);
function hpBar(p, y, w, k, col) { const r = b.set(1, 0, 0).applyQuaternion(G.cam.c.quaternion); a.copy(p).setY(p.y + y); c.copy(a).addScaledVector(r, -w); d.copy(a).addScaledVector(r, w); G.fx.line(c, d, 0.1, BK, 1, 1); d.copy(c).addScaledVector(r, 2 * w * clamp(k, 0, 1)); if (k > 0) G.fx.line(c, d, 0.1, col, 1, 1); }

const mm = new THREE.Matrix4(), mq = new THREE.Quaternion(), ms = V(), q2 = new THREE.Quaternion(), YY = V(0, 1, 0), m4 = new THREE.Matrix4();
export const box = (B, g, p, q, sx, sy, sz, col, out, fl = 0, fade = 1) => { mm.compose(p, q, ms.set(sx, sy, sz)); B.push(g, mm, col, out, fl, fade); };
function drawDrone(B, e) {
  const L = e.look, s = e.sc, f = e.face, fl = e.flash, fd = e.fade; if (fd <= 0.02) return; m4.lookAt(e.pos, a.copy(e.pos).sub(f), YY); mq.setFromRotationMatrix(m4); q2.setFromAxisAngle(a.set(0, 0, 1), clamp(-(e.vel.x * f.z - e.vel.z * f.x) * 0.025, -0.7, 0.7)); mq.multiply(q2); if (e.state === 'hurt' || !e.alive) { q2.setFromAxisAngle(a.set(1, 0, 0), e.t * 12); mq.multiply(q2); }
  box(B, 'octa', e.pos, mq, 1.25 * s, 1.05 * s, 1.35 * s, L.col, L.out, fl, fd); a.set(0, 0.02, 0.4 * s).applyQuaternion(mq).add(e.pos); box(B, 'octa', a, mq, 0.62 * s, 0.62 * s, 0.6 * s, L.col2, L.out, fl, fd); a.set(0, 0.02, 0.6 * s).applyQuaternion(mq).add(e.pos); box(B, 'octa', a, mq, 0.34 * s, 0.34 * s, 0.24 * s, L.glow, L.out, fl, fd);
  q2.setFromAxisAngle(a.set(1, 0, 0), Math.sin(G.time * 2.2 + e.id) * 0.35).premultiply(mq); box(B, 'ring', e.pos, q2, 2.3 * s, 2.0 * s, 2.3 * s, L.col2, L.out, fl, fd); for (const q of [0, 2.094, 4.189]) { const g = q + G.time * 3.4; a.set(Math.cos(g) * 1.15 * s, 0, Math.sin(g) * 1.15 * s).applyQuaternion(q2).add(e.pos); box(B, 'octa', a, q2, 0.24 * s, 0.24 * s, 0.24 * s, L.glow, L.out, fl, fd); }
}

// ---------- energy balls and blades ----------
export function shoot(p, dir, sp, dmg, from, o = {}) { G.orbs.push({ pos: p.clone(), vel: dir.clone().normalize().multiplyScalar(sp), t: o.t || 2.2, dmg, from, r: o.r || 0.55, home: o.home || 0, col: o.col || C.orange }); G.snd.play('orb'); }
// A small mark over the head says what an enemy is made of. A bright ring means your element beats it, a cross means it shrugs you off.
const GLY = { ember: [[-0.5, -0.5, -0.15, 0.55], [-0.15, 0.55, 0.1, 0.05], [0.1, 0.05, 0.3, 0.75], [0.3, 0.75, 0.55, -0.5], [0.55, -0.5, -0.5, -0.5]], ice: [[0, -0.7, 0, 0.7], [-0.6, -0.35, 0.6, 0.35], [-0.6, 0.35, 0.6, -0.35]], storm: [[0.3, 0.75, -0.3, 0.05], [-0.3, 0.05, 0.3, 0.05], [0.3, 0.05, -0.3, -0.75]], stone: [[-0.5, -0.45, -0.6, 0.25], [-0.6, 0.25, 0, 0.6], [0, 0.6, 0.6, 0.15], [0.6, 0.15, 0.45, -0.5], [0.45, -0.5, -0.5, -0.45]], bloom: [[0, -0.7, -0.5, 0], [-0.5, 0, 0, 0.7], [0, 0.7, 0.5, 0], [0.5, 0, 0, -0.7], [0, -0.7, 0, 0.7]], chrome: [[-0.55, -0.3, -0.55, 0.3], [-0.55, 0.3, 0, 0.62], [0, 0.62, 0.55, 0.3], [0.55, 0.3, 0.55, -0.3], [0.55, -0.3, 0, -0.62], [0, -0.62, -0.55, -0.3]], shade: [[0.35, 0.65, -0.35, 0.4], [-0.35, 0.4, -0.35, -0.4], [-0.35, -0.4, 0.35, -0.65], [0.35, -0.65, 0, 0], [0, 0, 0.35, 0.65]] };
const NC = {}; export function sign(e, far) { if (far > 60) return; const fx = G.fx, cam = G.cam.c, rt = sA.set(1, 0, 0).applyQuaternion(cam.quaternion), up = sB.set(0, 1, 0).applyQuaternion(cam.quaternion), D = cam.position.distanceTo(e.pos), s = Math.max(0.3, D * 0.021) * (e.brood ? 2 : 1), col = NC[e.nat] ||= new C.red.constructor(NAT[e.nat].color), o = sC.copy(e.pos); o.y += e.h + 1.5 + s + (e.brood ? 3.4 : 0); const L = (x0, y0, x1, y1, w, c1, al) => fx.line(a.copy(o).addScaledVector(rt, x0 * s).addScaledVector(up, y0 * s), b.copy(o).addScaledVector(rt, x1 * s).addScaledVector(up, y1 * s), w * s, c1, al); for (const g of GLY[e.nat]) L(...g, 0.2, col, 1); const m = G.nm(e); if (m > 1.1) { const n = 12; for (let i = 0; i < n; i++) { const g = (i / n) * 6.283 + G.time * 2, h = g + 0.4; L(Math.cos(g) * 1.15, Math.sin(g) * 1.15, Math.cos(h) * 1.15, Math.sin(h) * 1.15, m > 2 ? 0.3 : 0.17, C.green, 1); } } else if (m < 0.9) L(-0.9, -0.9, 0.9, 0.9, 0.16, C.white, 0.75); }
const sA = V(), sB = V(), sC = V();
export function updateOrbs(dt) {
  const P = G.player; for (let i = G.orbs.length - 1; i >= 0; i--) {
    const o = G.orbs[i]; if (!o) continue; o.t -= dt; if (o.home && !o.mine) { a.subVectors(P.pos, o.pos).normalize().multiplyScalar(o.vel.length()); dampV(o.vel, a, o.home, dt); } b.copy(o.pos); o.pos.addScaledVector(o.vel, dt); let dead = o.t <= 0; if (o.seek?.alive && !o.seek.hidden && !o.hit.has(o.seek)) { a.subVectors(o.seek.pos, o.pos).normalize().multiplyScalar(o.vel.length()); dampV(o.vel, a, 9, dt); } G.fx.lamp(o.pos, o.col, o.crest ? 9 : o.mine ? 2 : 2.6, o.crest ? 24 : 11);
    if (!o.ghost && G.city.hit(o.pos.x - 0.2, o.pos.y - 0.2, o.pos.z - 0.2, o.pos.x + 0.2, o.pos.y + 0.2, o.pos.z + 0.2) || o.pos.y < 0) dead = true;
    if (o.mine) { for (const e of G.enemies) if (e.alive && !e.hidden && !o.hit?.has(e) && e.pos.distanceTo(o.pos) < e.rad + (o.crest ? o.crest + 0.6 : o.blade ? 2.2 : 1.4)) { e.damage(o.dmg, { dir: a.copy(o.vel).normalize(), knock: o.crest ? 36 : 12, up: o.crest ? 10 : 4, heavy: !!o.crest, special: o.pow || o.tr }); if (o.pow) P.element(e, o.dmg, true); if (o.arc) for (const q of G.enemies) if (q !== e && q.alive && !q.hidden && q.pos.distanceTo(e.pos) < 8) { G.fx.el.arc(e.pos, q.pos, o.col, { w: 0.1, life: 0.16, fork: 1 }); q.damage(o.dmg * 0.4, { up: 2, special: true }); break; } if (o.crest) { G.stop = Math.max(G.stop, 0.05); G.snd.play('big', 1.2); } G.fx.burst(o.pos, o.col, 10, 16); if (o.blade) o.hit.add(e); else dead = true; } }
    else { const D = o.pos.distanceTo(P.pos); if (P.state === 'dodging' && D < 11) { a.subVectors(o.pos, P.pos).normalize(); o.vel.addScaledVector(a, 160 * dt); o.home = 0; } else if (D < 3.6 && ['strike', 'swipe', 'slam', 'blitz'].includes(P.state)) { o.mine = true; o.hit = new Set(); o.t = 1.4; o.dmg = P.st.dmg * 2.2; const e = o.from?.alive ? o.from : null; o.vel.copy(e ? a.subVectors(e.pos, o.pos).normalize() : P.atk).multiplyScalar(95); o.col = C.hero; G.ui.pop('Returned!', 'hero'); G.snd.play('perfect'); G.fx.ring(o.pos, 3, C.hero, 0.3); P.addStyle(0.2, 'ret'); } else if (D < o.r + 1.15) { P.hurt(o.dmg, b); dead = true; } }
    if (G.orbs[i] !== o) continue; // the stage ended on this hit and cleared the air
    if (o.crest) { // a crescent of light, wide as a car
      const R = o.crest, n = 16; a.crossVectors(o.vel, UP).normalize(); d.crossVectors(a, o.vel).normalize(); const cr = Math.cos(o.roll), sr = Math.sin(o.roll), f = Math.min(1, o.t * 4); m.copy(o.vel).normalize(); let pv = null; for (let k = 0; k <= n; k++) { const u = k / n * 2 - 1, an = u * 1.25, x = Math.sin(an) * R, z = (Math.cos(an) - 1) * R * 0.95; const pt = V().copy(o.pos).addScaledVector(a, x * cr).addScaledVector(d, x * sr).addScaledVector(m, z + 0.8); if (pv) { const w = 0.62 * (1 - u * u * 0.92) * Math.min(1, pt.distanceTo(G.cam.c.position) / 9); G.fx.line(pv, pt, w, o.col, f * 0.75); G.fx.line(pv, pt, w * 0.2, C.white, f * 0.8); } pv = pt; } if (Math.random() < 0.8) G.fx.spark(b.copy(o.pos).addScaledVector(a, rand(-R, R) * 0.8), c.copy(o.vel).multiplyScalar(-0.1), o.col, 0.4, 0.2, 2);
    } else if (o.dart) { c.copy(o.vel).normalize(); G.fx.line(m.copy(o.pos).addScaledVector(c, -1.5), d.copy(o.pos).addScaledVector(c, 0.7), 0.13, o.col, 1); G.fx.line(o.pos, d, 0.07, C.white, 1); }
    else if (o.blade) { a.crossVectors(o.vel, UP).normalize(); c.copy(o.pos).addScaledVector(a, 2.1); d.copy(o.pos).addScaledVector(a, -2.1); m.copy(o.pos).addScaledVector(o.vel, 0.014); G.fx.line(c, m, 0.24, o.col, 1); G.fx.line(m, d, 0.24, o.col, 1); }
    else { G.fx.glow(o.pos, o.r * 4.2, o.col, 0.9); G.fx.glow(o.pos, o.r * 1.8, C.white, 1); if (Math.random() < 0.6) G.fx.spark(o.pos, a.copy(o.vel).multiplyScalar(0.1), o.col, 0.35, 0.2, 2); }
    if (dead) { G.fx.burst(o.pos, o.col, 8, 12, { life: 0.3 }); G.orbs.splice(i, 1); }
  }
}
