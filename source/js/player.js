// The hero: running, wall-running, swinging, dashing, and every attack.
import { MASTER } from './tricks3.js';
import { match } from './natures.js';
import { blendMul, blendHit } from './lances.js';
import { remains } from './matter.js';
import { HOT } from './elem.js';
import { dress } from './dress.js';
import { halo, footing, bodyOfEl } from './hybrid.js';
import { THREE, V, G, clamp, damp, dampV, hlen, rand, pick } from './util.js';
import { Puppet, POSES, MOVES, FINISH, LAUNCH, SLAM, SPIKE, AIR, AIRFIN, rgb, LEG } from './puppets.js';
import { C } from './fx.js';
import { Powers } from './powers.js';
import { sign } from './signs.js';
import { STYLE, moveFor, oneOff, mainKind, stride, guide, across, land, FEEL2 } from './blades.js';
import { shape, SKIN } from './forms.js';
import { stats, ELEMENTS } from './upgrades.js';
import { Tricks, trait } from './tricks.js';

const UP = V(0, 1, 0), a = V(), b = V(), c = V(), d = V(), e = V(), w = V();
const GRAV = 38, METHOD = { air: 'air_', strike: 'strikeState', power: 'power_' };
export const LOOK = () => ({ body: 'hero', scale: 1.34, col: rgb(0x62ccff), col2: rgb(0x3a1fc0), glow: rgb(0x46e8ff), out: rgb(0x38c8ff, 0.9), add: 0.012, uDeep: [0, 0, 0], uTip: [0, 0, 0], uGlow: [0, 0, 0], el: Array(13).fill(0) });

export class Player extends Powers {
  constructor(run) {
    super(); this.run = run; this.pos = V(0, 3, 0); this.vel = V(); this.r = 0.7; this.h = 1.25; this.hit = {}; this.pup = new Puppet(LOOK()); this.wish = V(); this.face = V(0, 0, 1);
    this.sw = { A: V(), vis: V(), L: 20, t: 0 }; this.wn = V(); this.dashD = V(); this.atk = V(0, 0, 1); this.trail = []; this.tr = new Tricks(this); this.refresh(); this.spawn(V(0, 3, 0));
  }
  refresh() { this.mt = {};  const ye = this.run.elem && this.run.elem2 && [this.run.elem, this.run.elem2].sort().join() === 'earth,volt'; HOT.volt.setRGB(...(ye ? [1, 0.78, 0.16] : VOLT0)); queueMicrotask(() => { this.run.hp = Math.min(this.run.hp, this.st.maxHp); }); this.st = stats(this.run); const l = this.st.w.look; this.pup.look.weapon = l ? { ...l, size: this.st.size, col: rgb({ fire: 0xff7a2a, volt: 0x7f9cff, frost: 0x9fecff, plasma: 0xff5ad0, steam: 0xffc4a8, glass: 0xa8b8ff }[this.st.el] ?? (this.st.el ? parseInt(ELEMENTS[this.st.el].color.slice(1), 16) : 0x9fe4ff), this.st.metal ? 0.25 : 0.5) } : null; this.run.hp = Math.min(this.run.hp, this.st.maxHp); }
  spawn(p, face) {
    this.pos.copy(p); this.vel.set(0, 0, 0); if (face) this.face.copy(face); this.state = 'air'; this.t = 0; this.lines = this.st.lines; this.dashes = this.st.dashes; this.hops = this.st.hops; this.dashT = 0; this.dashCd = 0; this.inv = 0; this.perf = 0; this.buf = {}; this.target = null; this.soft = null; this.ci = 0; this.saved = 0; this.wait = 0; this.heavyCd = 0; this.coy = 0; this.relT = 9; this.sling = false; this.airSw = 0; this.counterT = 0; this.style = 0; this.combo = 0; this.comboT = 0; this.maxCombo = 0; this.lastMove = ''; this.stepT = 0; this.dead = false; this.hurtT = -9; this.driveT = 0; this.trail.length = 0; this.air = 0; this.boost = { rage: 0, haste: 0, shield: 0 }; this.dodgeCd = 0; this.dashHit = 0; this.guide = null; this.grindCd = 0; this.glide = false; this.slamHit = 0; this.engage = 0; this.auto = false; this.resetPowers(); this.airS = false; this.airN = 0; this.tapS = -9;
  }
  // How well her element works on this enemy.
  versus(q) { if (!q.nat) return 1; const k = q.nat; let m = this.mt[k] ??= match(this.st.els, k); if (this.asc) m = Math.max(1, m); return q.boss ? Math.sqrt(m) : m; }
  // Bitten by the swarm: small, steady damage that never knocks her about.
  nibble(d) { if (this.dead || this.inv > 0 || G.state !== 'play') return; d *= this.st.hurt; this.run.hp -= d; G.stats.hurt += d; G.ui.vg = Math.max(G.ui.vg || 0, 0.5); G.snd.play('bite'); this.pup.flash = Math.max(this.pup.flash, 0.25); if (this.run.hp <= 0) { this.run.hp = 0.01; this.perf = 0; this.boost.shield = 0; this.hurt(999, this.pos); } }
  get speedK() { return (1 - 0.022 * Math.min(14, G.swarm?.on || 0)) * (this.driveT > 0 ? 1.18 : 1) * (this.boost.haste > 0 ? 1.25 : 1); }

  // ---------- main update ----------
  update(dt, inp) {
    const S = this.st, P = this.pos, vel = this.vel; if (this.dead) { vel.y -= GRAV * dt; vel.x *= 0.98; vel.z *= 0.98; G.city.move(P, vel, this.r, this.h, dt, this.hit); this.pup.set(POSES.hurt, 10); this.pose(dt); return; }
    // buffered buttons, so an early press still counts
    for (const k of ['jump', 'attack', 'heavy', 'dash', 'swing', 'dodge']) { if (inp.take(k)) this.buf[k] = k === 'attack' ? 0.28 : 0.16; else if (this.buf[k] > 0) this.buf[k] -= dt; }
    const cf = G.cam.flat(a), cr = b.set(-cf.z, 0, cf.x); this.wish.set(0, 0, 0).addScaledVector(cf, inp.my).addScaledVector(cr, inp.mx); this.mag = Math.min(1, this.wish.length()); if (this.mag > 0.01) this.wish.normalize();
    this.held = inp.hold.swing; this.heldJ = inp.hold.jump; this.heldG = inp.hold.glide; this.heldA = inp.hold.attack; this.powerInput(dt, inp);
    if (this.buf.swing > 0.159) { if (G.real - this.tapS < 0.32) { this.buf.pull = 0.18; this.buf.swing = 0; this.tapS = -9; } else this.tapS = G.real; } else if (this.buf.pull > 0) this.buf.pull -= dt;
    this.t += dt; this.relT += dt; this.heavyCd -= dt; this.inv -= dt; this.hurtT -= dt; this.counterT -= dt; this.wait -= dt; this.perf -= dt; this.dodgeCd -= dt; this.dashHit -= dt; this.grindCd -= dt; this.slamHit -= dt; this.engage -= dt; this.boost.rage -= dt; this.boost.haste -= dt;
    if (this.dashes < S.dashes) { this.dashCd -= dt; if (this.dashCd <= 0) { this.dashes++; this.dashCd = S.dashCd; } }
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; this.style = Math.max(0, this.style - dt * (0.05 + this.style * 0.028));
    if (this.driveT > 0) { this.driveT -= dt; this.run.drive = Math.max(0, this.driveT / S.driveT); this.lines = S.lines; if (this.asc && (this.ascT -= dt) <= 0) { this.ascT = 0.8; this.tr.ascend(); } if (this.driveT <= 0) { this.run.drive = 0; this.asc = false; } }
    if (inp.take('drive') && this.run.drive >= 1 && this.driveT <= 0) this.overdrive();
    this.feel(dt); if ((this.scanT = (this.scanT || 0) - dt) <= 0) { this.scanT = 0.06; this.soft = this.acquire(); } this.lockOn(dt);

    if (this.buf.jump > 0 && ['strike', 'swipe', 'zip', 'dashing', 'blitz', 'pull'].includes(this.state)) { this.carry(1.6, 0); this.target = null; this.chain = false; this.jump(21.5); }
    if (this.state === 'power') { /* committed */ } else if (this.buf.pull > 0 && this.lines > 0 && !['slam', 'dodging', 'pull', 'strike'].includes(this.state)) this.webPull();
    else if ((this.buf.dodge > 0 || (this.buf.dash > 0 && this.danger)) && this.dodgeCd <= 0.22) { this.buf.dash = 0; this.dodge(); }
    else if (this.state === 'strike' && this.target?.alive && this.did && this.buf.heavy > 0) this.special();
    else if (this.state === 'strike' && this.target?.alive && this.did && this.buf.dash > 0 && this.dashes > 0) this.blitzStart();
    else if (this.buf.dash > 0 && this.dashes > 0) this.dash();
    else if (this.buf.heavy > 0 && this.heavyCd <= 0) this.heavy();
    else if (this.buf.attack > 0 && !['zip', 'strike', 'slam', 'swipe', 'blitz'].includes(this.state)) this.attack();
    if (this.state === 'air' && vel.y < 9 && this.wait <= 0 && this.grindCd <= 0 && this.mag > 0.1) { a.copy(P).y -= this.h; const q = G.city.rail(a, 1.7); if (q) this.grab(q, G.city.rt); }

    this[METHOD[this.state] || this.state](dt);
    if (this.state !== 'air' && this.state !== 'swing') this.air = Math.max(0, this.air - dt); else this.air += dt;
    this.predict(); this.pose(dt); this.effects(dt);
    if (P.y < -20) P.y = 5;
  }
  go(s) { if (s !== 'air') this.glide = false; this.state = s; this.t = 0; }
  // The only way a move hands speed back: along the stick, as far as the stick is pushed. No stick, no drift.
  carry(max = 1.5, up) { const S = this.st, k = this.mag > 0.1 ? this.mag : 0, s = clamp(this.saved, S.run * 0.8, S.run * max) * k; this.vel.set(this.wish.x * s, up ?? this.vel.y, this.wish.z * s); }
  keep() { return Math.min(hlen(this.vel), this.st.swing * 1.1); }
  get low() { return this.pos.y - this.h - G.city.floor(this.pos.x, this.pos.z, this.pos.y) < 0.7; }
  touch() { this.airSw = 0; this.lines = this.st.lines; this.hops = this.st.hops; }
  steer(rate, dt) { // turn horizontal velocity toward the stick without losing speed
    if (this.mag < 0.1) return; const s = hlen(this.vel); if (s < 0.5) return; const v = this.vel, k = 1 - Math.exp(-rate * dt); let x = v.x / s + (this.wish.x - v.x / s) * k, z = v.z / s + (this.wish.z - v.z / s) * k; const l = Math.hypot(x, z) || 1; v.x = (x / l) * s; v.z = (z / l) * s;
  }

  ground(dt) {
    const v = this.vel, S = this.st, top = S.run * this.speedK * (this.mag > 0.1 ? 0.12 + 0.88 * this.mag : 0), s = hlen(v);
    if (this.mag > 0.1) { const dot = s > 1 ? (v.x * this.wish.x + v.z * this.wish.z) / s : 1; if (dot < -0.5) { const br = Math.exp(-16 * S.mv.slide * dt), ac = 150 * Math.min(1.2, S.mv.acc) * (0.45 + 0.55 * S.mv.slide); v.x *= br; v.z *= br; v.x += this.wish.x * ac * dt; v.z += this.wish.z * ac * dt; } else { this.steer(6 + 14 * S.mv.slide, dt); const n = s < top ? Math.min(top, s + (s < 9 ? 150 : 150 * Math.min(1, S.mv.acc ** 2)) * S.mv.acc * dt) : damp(s, top, 2.4, dt); if (s < 1) { v.x = this.wish.x * n; v.z = this.wish.z * n; } else { const q = hlen(v); v.x *= n / q; v.z *= n / q; } } }
    else { const br = Math.exp(-11 * S.mv.slide * dt); v.x *= br; v.z *= br; }
    v.y = -6; const H = G.city.move(this.pos, v, this.r, this.h, dt, this.hit); this.touch();
    if (H.wall && this.mag > 0.1 && this.wish.x * H.nx + this.wish.z * H.nz < -0.3) { this.onWall(H, Math.max(s, S.run)); return; }
    if (!H.ground && G.city.world === 'grove') { const f = G.city.floor(this.pos.x, this.pos.z, this.pos.y - this.h + 0.5), g = this.pos.y - this.h - f; if (f > 0 && g < 1) { this.pos.y = f + this.h; H.ground = true; } }
    if (!H.ground) { v.y = 0; this.coy = 0.1; this.go('air'); }
    if (this.buf.jump > 0) this.jump(); else if (this.buf.swing > 0) { this.buf.swing = 0; this.jump(16); this.wait = 0.08; }
    if ((this.stepT -= dt * hlen(v)) < 0 && hlen(v) > 6) { this.stepT = 5.2; G.snd.play('step'); { a.copy(this.pos).y -= this.h - 0.08; if (G.city.rain || S.water || this.pos.y < 2) { G.fx.ring(a, 1.1, G.fx.el.hot.foam, 0.4); for (let i = 0; i < 4; i++) G.fx.spark(a, b.set(rand(-2.4, 2.4), rand(1.5, 3.6), rand(-2.4, 2.4)), G.fx.el.hot.foam, 0.3, 0.035, 1, 0.02, 26); } } if (hlen(v) > 30) { a.copy(this.pos).y -= this.h; G.fx.burst(a, C.hero, 2, 5, { life: 0.3, size: 0.09 }); } }
  }
  jump(power = 22.5, trick) { this.buf.jump = 0; this.vel.y = power * this.st.mv.jump; this.coy = 0; this.go('air'); this.wait = 0.17; this.jumpT = 0; this.pup.start(trick || 'leap', Math.random() < 0.5 ? 1 : -1); G.snd.play('jump'); this.pup.poke(UP, 0.45); a.copy(this.pos).y -= this.h; G.fx.ring(a, 2.6, C.hero, 0.28); G.tut?.('jump'); }

  air_(dt) {
    const v = this.vel, S = this.st; this.coy -= dt; v.y -= (v.y > 0 ? (this.heldJ || this.held ? GRAV * 0.88 : GRAV * 1.3) : GRAV) * S.mv.grav * dt * (this.chg && this.chg.t > 0.2 ? this.chgPull() : 1); if (this.chg && this.chg.t > 0.2) this.chgFall(dt);
    if (this.pos.y > G.city.maxH + 25) v.y -= 40 * dt; this.glide = this.heldG && v.y < 2 && this.t > 0.22 && !G.city.near(this.pos.x, this.pos.z, 1, this.pos.y - 3, this.pos.y); if (this.glide) { v.y = damp(v.y, -5.5, 13, dt); const gs = hlen(v); if (gs < S.run * 1.15 && this.mag > 0.1) { v.x += this.wish.x * 40 * dt; v.z += this.wish.z * 40 * dt; } G.tut?.('glide'); } if (v.y < -62) v.y = -62;
    if (this.mag > 0.1) { const s = hlen(v), top = S.run * 1.1 * this.speedK, cap = Math.max(damp(s, top, this.held ? 0.12 : 0.5, dt), top * this.mag); { const s1 = hlen(v), al = s1 > 1 ? (v.x * this.wish.x + v.z * this.wish.z) / s1 : 1, q = (al < 0.2 && !this.held ? 1.7 : 1) * 88 * S.mv.air; v.x += this.wish.x * q * this.mag * dt; v.z += this.wish.z * q * this.mag * dt; if (al < -0.2 && !this.held) { const e2 = Math.exp(-3 * dt); v.x *= e2; v.z *= e2; } } const n = hlen(v); if (n > cap) { v.x *= cap / n; v.z *= cap / n; } this.steer(5.5, dt); } else if (!this.held) { const k = Math.exp(-1.9 * dt); v.x *= k; v.z *= k; }
    const H = G.city.move(this.pos, v, this.r, this.h, dt, this.hit);
    if (H.ground) { this.land(); return; }
    if (H.wall && (this.held || this.mag > 0.1 ? this.wish.x * H.nx + this.wish.z * H.nz < 0.35 : H.impact > 14)) { this.onWall(H, Math.max(H.impact, hlen(v), S.run)); return; }
    if (this.buf.jump > 0) { if (this.coy > 0) { this.jump(); return; } if (this.hops > 0) { this.hops--; this.jump(21.5, pick(['front', 'cork', 'barrel', 'cartwheel', 'kick', 'ribbon', 'pike', 'pinwheel'])); return; } }
    if (this.buf.swing > 0 && this.wait <= 0 && this.lines > 0 && this.canAnchor()) { this.buf.swing = 0; this.startSwing(); return; }
    if (this.held && this.wait <= 0 && this.lines > 0 && v.y < clamp(5 - (this.pos.y - 18) * 0.85, -48, 5) && this.canAnchor()) this.startSwing();
  }
  // Gathering power on the way down. Heavy elements drag her down, light ones let her hang and sway.
  chgPull() { const h = this.st.heft; return h > 0 ? 1.05 + 0.75 * h : 1.05 + 0.6 * h; }
  chgFall(dt) { const h = this.st.heft, v = this.vel, cap = h > 0 ? 27 + 33 * h : 27 + 18.5 * h; if (v.y < -cap) v.y = damp(v.y, -cap, 6, dt); if (h < -0.25) v.y += Math.sin(this.chg.t * 5.5) * 16 * -h * dt; }
  land() {
    const on = this.hit.on, fall = this.heldJ ? Math.max(this.hit.fall, 18) : this.hit.fall; if (on?.soft && fall > 16 && !this.dead && this.state !== 'slam') return this.bounce(on, fall); this.landT = 0.2; if (this.air > 0.7 && hlen(this.vel) > 19) this.pup.start('roll'); else this.pup.trick = null; this.pup.poke(UP, -0.35 - Math.min(0.35, this.air * 0.25)); if (this.air > 0.8) { a.copy(this.pos).y -= this.h; G.fx.ring(a, 3, C.hero, 0.3); G.fx.burst(a, C.hero, 6, 9, { life: 0.3 }); G.shake = Math.max(G.shake, 0.12 * this.st.mv.land); } if ((this.st.mv.land > 1.3 || this.st.sound) && this.air > 0.75) this.crash(); this.touch(); this.go('ground'); }
  // Mushroom caps give way, then throw you back up. Hold Jump to go higher.
  bounce(b, fall) {
    const up = Math.min(46, (fall * 0.74 + (this.held || this.heldJ ? 13 : 2)) * (b.soft || 1)), v = this.vel; v.y = up; const s = hlen(v); if (s > 4 && s < 34) { v.x *= 1.12; v.z *= 1.12; } G.city.hop?.(b, this.pos, Math.min(1.5, fall * 0.05)); a.copy(this.pos).y -= this.h; G.fx.ring(a, 4 + up * 0.12, this.color(), 0.4); G.fx.burst(a, C.green, 14, 12, { life: 0.8, drag: 2 }); G.snd.play('boing', 0.8 + up * 0.012); G.inp.buzz(40, 0.5); this.pup.poke(UP, -0.7); this.touch(); this.pup.start(this.air > 0.9 ? 'gainer' : 'vault'); this.addStyle(0.06, 'bounce'); this.go('air'); this.wait = 0.16;
  }
  // Heavy elements turn an ordinary landing into a hit.
  crash() { const S = this.st, k = Math.min(1, this.air / 2.2), r = (3.5 + 3.5 * k) * Math.sqrt(Math.max(1.4, S.mv.land)); a.copy(this.pos).y -= this.h * 0.9; const p = a.clone(); G.fx.el.dust(p, r); G.fx.el.scar(p, r * 0.9, 0, 1.1, this.color()); G.fx.ring(p, r, this.color(), 0.35); G.snd.play('big', 0.6); G.inp.buzz(70, 0.8); for (const q of G.enemies.slice()) if (q.alive && !q.hidden && q.pos.distanceTo(p) < r + q.rad) q.damage(S.dmg * (0.5 + 0.7 * k), { dir: w.subVectors(q.pos, p).setY(0).normalize().clone(), knock: 14, up: 12, special: true }); }

  // ---------- swinging ----------
  dir(out) { if (this.mag > 0.1) return out.copy(this.wish); const s = hlen(this.vel); if (s > 6) return out.set(this.vel.x / s, 0, this.vel.z / s); return G.cam.flat(out); }
  canAnchor() {
    const f = this.dir(c), P = this.pos, city = G.city; let best = 1e9; const cand = this.cand ||= V(); this.anchorOK = false;
    for (const yaw of [0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 0]) for (const pit of [0.45, 0.75, 1.02]) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit); d.set((f.x * cy - f.z * sy) * cp, Math.sin(pit), (f.z * cy + f.x * sy) * cp); const t = city.ray(P, d, 75, true); if (t === Infinity || t < 9) continue;
      const y = t * d.y; const sc = Math.abs(t - 32) + Math.abs(yaw) * 9 + (y < 11 ? 25 : 0) + (this.lastSide * yaw > 0 ? 7 : 0); if (sc < best) { best = sc; cand.copy(P).addScaledVector(d, t); this.candYaw = yaw; this.anchorOK = true; }
    }
    if (this.anchorOK) return true; const D = G.diff; if (!D.sky || P.y > city.maxH + 8) return false;
    const side = this.lastSide > 0 ? -1 : 1; cand.set(P.x + f.x * 22 - f.z * 9 * side, Math.min(P.y + 30, city.maxH + 26), P.z + f.z * 22 + f.x * 9 * side); this.candYaw = side; return cand.y > P.y + 9;
  }
  startSwing() {
    const w = this.sw, P = this.pos, v = this.vel, f = this.dir(c); this.lines--; w.vis.copy(this.cand); w.sky = !this.anchorOK; this.lastSide = Math.sign(this.candYaw) || 1;
    a.subVectors(this.cand, P); const hi = clamp((P.y - 30) / 50, 0, 1), fw = clamp(a.x * f.x + a.z * f.z, 18, 27), lat = clamp(-a.x * f.z + a.z * f.x, -32, 32) * 0.34, up = clamp(Math.max(a.y, 26) * (1 - 0.6 * hi), 12, 32); // the pull point is pulled toward your path so swings carry you forward
    w.A.set(P.x + f.x * fw - f.z * lat, P.y + up, P.z + f.z * fw + f.x * lat); let fl = 0; for (const k of [0, 12, 26]) fl = Math.max(fl, G.city.floor(P.x + f.x * k, P.z + f.z * k, P.y));
    w.L = P.distanceTo(w.A); w.goal = clamp(Math.min(w.L * (1.05 + 0.75 * hi), w.A.y - fl - 2.2), 9, 68); w.top = this.st.swing;
    const s = hlen(v), min = this.st.swing * 0.62 * this.speedK; if (s < min) { const k = Math.max(s, min); v.x = v.x * 0.4 + f.x * k * 0.8; v.z = v.z * 0.4 + f.z * k * 0.8; } if (v.y < -39) v.y = -39;
    this.go('swing'); G.snd.play('line'); G.inp.buzz(25, 0.2); G.fx.burst(w.vis, C.hero, 7, 9, { life: 0.3 }); G.tut?.('swing');
  }
  swing(dt) {
    const w = this.sw, P = this.pos, v = this.vel, S = this.st; let top; w.L += clamp(w.goal - w.L, -29 * dt, 27 * dt); w.top = Math.min(S.swing * 1.28, w.top + 9 * S.mv.acc * dt); top = Math.max(w.top * this.speedK, 1);
    v.y -= 47 * S.mv.swing ** 2.4 * dt; this.steer(3.4, dt); const s0 = v.length(), rise = v.y > 0; // you drop fast, whip through the bottom, and float at the top
    if (!rise && s0 < top * 1.3) v.multiplyScalar(1 + (22 * dt) / Math.max(s0, 12)); else if (rise && s0 < top * 0.86) v.multiplyScalar(1 + (34 * dt) / Math.max(s0, 12)); else if (s0 > top * 1.5) v.multiplyScalar(1 - 0.6 * dt);
    a.subVectors(P, w.A); const dist = a.length(); if (dist > w.L) { a.multiplyScalar(1 / dist); const out = v.dot(a); if (out > 0) { const s = v.length(); v.addScaledVector(a, -out); const n = v.length(); if (n > 1) v.multiplyScalar((s * 0.997) / n); } b.copy(w.A).addScaledVector(a, w.L).sub(P); const m = b.length(), mx = 40 * dt; if (m > mx) b.multiplyScalar(mx / m); v.addScaledVector(b, 1 / Math.max(dt, 0.004) * 0.12); P.add(b.multiplyScalar(0.88)); }
    const H = G.city.move(P, v, this.r, this.h, dt, this.hit);
    if (H.wall) { this.onWall(H, Math.max(H.impact, v.length())); return; } if (H.ground && this.t > 0.12) { this.land(); return; }
    if (this.buf.dash > 0) return;
    const el = Math.atan2(v.y, hlen(v)); this.win = el > 0.5 && el <= 1.12; // sweet spot: about 30 to 65 degrees upward
    if (this.buf.jump > 0) { this.buf.jump = 0; this.release(this.win); v.y = Math.max(v.y + 6, 19); return; }
    if (!this.held) { this.release(this.win); return; }
    if ((P.y > w.A.y - w.L * 0.06 && v.y > 0) || el > 1.1 - 0.5 * this.tall || this.t > 3.4) this.release(false, true);
  }
  get tall() { return clamp((this.pos.y - 42) / 45, 0, 1); } // 0 among the towers, 1 far above them
  release(perfect, auto) {
    const v = this.vel, s = v.length(); this.go('air'); const th = this.tall; this.wait = auto ? 0.2 + th * 0.9 : 0.06; if (th > 0 && v.y > 12) { const cut = (v.y - 12) * th * 0.75, h = hlen(v) || 1; v.y -= cut; v.x *= 1 + (cut * 0.5) / h; v.z *= 1 + (cut * 0.5) / h; } this.relT = 0; this.win = false; this.flourish(perfect, auto);
    if (perfect) { v.multiplyScalar(Math.min(1.14, (s + 6) / s)); v.y += 5 + 7 * (1 - this.st.mv.grav); if (this.lines < this.st.lines) this.lines++; this.sling = true; this.addStyle(0.18, 'sling'); G.snd.play('perfect'); G.fovKick = 1; G.inp.buzz(50, 0.4); a.copy(v).normalize(); G.fx.ring(this.pos, 5, C.gold, 0.4, a); G.fx.burst(this.pos, C.gold, 14, 14, { dir: a, bias: -0.7 }); G.ui.pop('Perfect release', 'gold'); G.tut?.('perfect'); } else { if (auto) { v.y *= 0.86; const h = hlen(v) || 1; const k = Math.max(1 + 3 / h, Math.min(2.2, (this.st.swing * 0.74) / h)); v.x *= k; v.z *= k; } else v.y += 2; G.snd.play('release'); }
  }

  // Every let-go looks different: how fast, which way, how high, and what she is made of all have a say. Sometimes she just flows.
  flourish(perfect, small) {
    const v = this.vel, hs = hlen(v), s = v.length(), h = this.st.heft, el = Math.atan2(v.y, hs), L = []; const side = this.mag > 0.1 && hs > 5 ? Math.abs(v.x * this.wish.z - v.z * this.wish.x) / hs : 0;
    const add = (n, ...k) => { for (const q of k) for (let i = 0; i < n; i++) L.push(q); };
    if (perfect) add(2, 'triple', 'corks', 'double', 'windmill', 'helix', 'cork', 'ribbon'); else if (small) add(2, 'drift', 'recline', 'swan', 'butterfly', 'superman', 'gainer', 'kick'); else { add(2, 'drift', 'recline', 'superman', 'swan'); add(1, 'barrel', 'back', 'gainer', 'front', 'cartwheel', 'butterfly', 'pinwheel', 'ribbon', 'pike', 'kick', 'sidewind'); }
    if (el > 0.6) add(1, 'layback', 'double', 'back', 'gainer'); if (s > 44) add(1, 'helix', 'corks', 'superman'); if (side > 0.45) add(3, 'cartwheel', 'sidewind', 'windmill', 'butterfly');
    if (h < -0.4) add(2, 'pinwheel', 'ribbon', 'drift', 'butterfly', 'recline'); if (h > 0.5) add(2, 'pike', 'double', 'front', 'windmill'); if (this.st.volt) add(2, 'helix', 'triple'); if (this.st.water || this.st.wind) add(2, 'ribbon', 'corks');
    const M = this.recT ||= [], ok = L.filter((q) => !M.includes(q)), n = pick(ok.length ? ok : L); M.push(n); if (M.length > 5) M.shift(); this.pup.start(n, this.lastSide || 1);
  }
  // Double tap: throw lines ahead and yank yourself forward. Steering sideways makes it a tight turn around a corner instead.
  webPull() {
    this.buf.pull = 0; this.buf.swing = 0; this.lines--; const f = this.dir(c).clone(), v = this.vel, s = hlen(v), P = this.pos; this.pf = f; this.saved = clamp(s, 24, 44); this.pA ||= [V(), V()]; const cs = s > 14 ? (v.x * f.x + v.z * f.z) / s : 1, ang = Math.acos(clamp(cs, -1, 1)); if (this.state === 'ground') P.y += 0.3;
    if (ang > 0.5) { const sg = Math.sign(v.x * f.z - v.z * f.x) || 1; this.cr = { s: sg, left: ang, sp: clamp(s * 1.05, 37, 50) }; a.set(-v.z * -sg, 0, v.x * -sg).normalize(); this.pA[0].copy(P).addScaledVector(a, 13).addScaledVector(f, 5); this.pA[0].y += 7; G.ui.pop('Corner whip', 'hero'); }
    else { this.cr = null; for (const i of [0, 1]) { const q = i ? 0.17 : -0.17; b.set(f.x * Math.cos(q) - f.z * Math.sin(q), 0.2, f.z * Math.cos(q) + f.x * Math.sin(q)).normalize(); const L = Math.min(46, G.city.ray(P, b, 46, true)); this.pA[i].copy(P).addScaledVector(b, L); } }
    this.go('pull'); this.touchPull = true; G.snd.play('line'); G.snd.play('zip'); G.fovKick = 1.3; G.fx.ring(P, 3.4, C.hero, 0.3, f); this.pup.poke(f, 0.8); G.inp.buzz(40, 0.4); this.addStyle(0.12, 'pull'); G.tut?.('pull');
  }
  pull(dt) {
    const v = this.vel, P = this.pos, K = this.speedK;
    if (this.cr) { const k = this.cr, da = Math.min(k.left, (k.sp / 9.7) * dt), n = hlen(v) || 1, x = v.x / n, z = v.z / n, q = -da * k.s; v.x = (x * Math.cos(q) - z * Math.sin(q)) * k.sp * K; v.z = (z * Math.cos(q) + x * Math.sin(q)) * k.sp * K; k.left -= da; v.y = damp(v.y, this.t < 0.18 ? -3 : 9, 8, dt); }
    else { const u = this.t / 0.34, s = (u < 0.25 ? 48 + 100 * u : 73 - 30 * (u - 0.25)) * K * G.pace; v.set(this.pf.x * s, 7 - 6 * u, this.pf.z * s); if (this.mag > 0.2) { this.pf.lerp(this.wish, 1 - Math.exp(-3 * dt)).normalize(); } }
    this.ghost(0.03, dt); const H = G.city.move(P, v, this.r, this.h, dt, this.hit); if (H.wall) { this.onWall(H, 40); return; }
    if (this.cr ? this.cr.left <= 0.02 || this.t > 0.9 : this.t > 0.34) { const s = (this.cr ? this.cr.sp : this.mag > 0.1 ? 45 * G.pace : 26) * K, n = hlen(v) || 1; v.x *= s / n; v.z *= s / n; v.y = this.cr ? 9 : 8; this.go('air'); this.wait = 0.1; this.pup.start(pick(['barrel', 'front', 'cork', 'swan']), this.cr ? this.cr.s : 1); }
  }

  // ---------- walls ----------
  onWall(H, speed) { this.wn.set(H.nx, 0, H.nz); this.wb = H.wall; this.ws = clamp(speed, this.st.run, this.st.swing); this.go('wall'); this.touch(); this.vel.y = Math.max(this.vel.y, 0); G.snd.play('step'); a.copy(this.pos).addScaledVector(this.wn, -this.r); G.fx.ring(a, 2.6, C.hero, 0.28, this.wn); this.pup.trick = null; G.tut?.('wall'); }
  wall(dt) {
    const v = this.vel, n = this.wn, P = this.pos, S = this.st, top = S.run * 1.1 * this.speedK; this.ws = damp(this.ws, top, 1.4, dt);
    const into = this.mag > 0.1 ? -(this.wish.x * n.x + this.wish.z * n.z) : 0; c.copy(this.wish).addScaledVector(n, into); if (this.mag < 0.1) c.set(0, 0, 0);
    if (into < -0.45 && this.t > 0.12) { this.pushOff(0.75); return; }
    let up = Math.max(0, into); if (this.mag > 0.1 && into < 0.35) up = 0.12; d.set(c.x, up, c.z);
    if (this.mag < 0.1) { d.set(0, this.held ? 1 : 0, 0); if (!this.held) { v.x = v.z = 0; v.y = damp(v.y, -14, 4, dt); d.set(0, 0, 0); } }
    if (d.lengthSq() > 0) { d.normalize().multiplyScalar(this.ws); dampV(v, d, 13, dt); }
    v.addScaledVector(n, -v.dot(n)); const H = G.city.move(P, v, this.r, this.h, dt, this.hit); if (H.ceil && this.toLip()) return;
        const q = G.city.near(P.x, P.z, this.r + 0.9, P.y - this.h, P.y + this.h * 0.2); if (q) { const nx = G.city.nx, nz = G.city.nz, gap = G.city.nd - this.r; if (gap > 0.01) { P.x -= nx * gap; P.z -= nz * gap; } n.set(nx, 0, nz); this.wb = q; }
    if (this.buf.jump > 0 || this.buf.swing > 0) { this.buf.swing = 0; this.pushOff(1); return; }
    if (!q) { const over = v.y > 4 && this.wb && P.y > this.wb.y1 - 0.8; if (over) { v.y = Math.max(13, v.y * 0.45); v.addScaledVector(n, -Math.max(9, this.ws * 0.5)); G.fx.burst(P, C.hero, 6, 10, { life: 0.3 }); G.snd.play('whoosh'); this.pup.start('vault'); } else v.y += 4; this.go('air'); this.wait = 0.12; return; }
    if (H.ground && v.y <= 0.1 && into < 0.3) { this.go('ground'); return; }
    if ((this.stepT -= dt * v.length()) < 0) { this.stepT = 7; G.snd.play('step'); a.copy(P).addScaledVector(n, -0.6); G.fx.burst(a, C.hero, 2, 5, { life: 0.25, size: 0.08 }); }
  }
  // Ran up a stalk into the cap: dash out along the gills, flip around the edge and come down on top.
  toLip() {
    const P = this.pos, Ct = G.city, b = Ct.near(P.x, P.z, 0.3, P.y + this.h, P.y + this.h + 1.6); if (!b?.dome) return false; const w = Ct.wrap((b.x0 + b.x1) / 2 - P.x), q = Ct.wrap((b.z0 + b.z1) / 2 - P.z), cx = P.x + w, cz = P.z + q, R = (b.x1 - b.x0) / 2, n = c.set(P.x - cx, 0, P.z - cz); if (n.lengthSq() < 0.01) n.copy(this.wn); n.normalize();
    const at = (r, y) => V(cx + n.x * r, y, cz + n.z * r), r0 = Math.hypot(P.x - cx, P.z - cz), y0 = P.y; this.lp = [P.clone(), at((r0 + R) / 2, y0 - 0.6), at(R + 2.2, y0 - 0.4), at(R + 3, (b.y0 + b.y1) / 2 + 1.5), at(R * 0.72, b.y1 + 5)]; this.lpD = 0.26 + R * 0.017; this.go('lip'); this.pup.start('gainer'); G.snd.play('whoosh'); this.addStyle(0.12, 'lip'); return true;
  }
  lip(dt) {
    const L = this.lp, u = Math.min(1, this.t / this.lpD), P = this.pos, x = u * 4, i = Math.min(3, x | 0), f = x - i, A = L[Math.max(0, i - 1)], B = L[i], C2 = L[i + 1], D = L[Math.min(4, i + 2)], o = a.copy(P); P.set(0, 0, 0); const f2 = f * f, f3 = f2 * f; P.addScaledVector(A, -0.5 * f3 + f2 - 0.5 * f).addScaledVector(B, 1.5 * f3 - 2.5 * f2 + 1).addScaledVector(C2, -1.5 * f3 + 2 * f2 + 0.5 * f).addScaledVector(D, 0.5 * f3 - 0.5 * f2); if (dt > 0) this.vel.subVectors(P, o).multiplyScalar(1 / dt); this.ghost(0.04, dt);
    if (u >= 1) { this.touch(); this.vel.multiplyScalar(0.3); if (this.mag > 0.1) { this.vel.x += this.wish.x * 16; this.vel.z += this.wish.z * 16; } this.vel.y = 4; this.go('air'); this.wait = 0.1; }
  }
  pushOff(k) { this.buf.jump = 0; const v = this.vel; c.copy(v).setY(0); v.copy(c).multiplyScalar(0.8).addScaledVector(this.wn, 14 * k); if (this.mag > 0.1) { v.x += this.wish.x * 8.5; v.z += this.wish.z * 8.5; } v.y = 18; this.go('air'); this.wait = 0.16; this.pup.start('cork', Math.random() < 0.5 ? 1 : -1); G.snd.play('jump'); a.copy(this.pos).addScaledVector(this.wn, -this.r); G.fx.ring(a, 3, C.hero, 0.3, this.wn); }

  // ---------- danger sense ----------
  // Knows a hit is coming before it lands: from where, and how soon. While it is on, Dash becomes a dodge.
  feel(dt) {
    let T = 9, src = null; const P = this.pos; const see = (p, eta) => { if (eta < T) { T = eta; src = p; } };
    for (const L of [G.enemies, G.big]) for (const q of L) if (q.alive && !q.hidden && q.threat > 0 && q.pos) { const D = q.pos.distanceTo(P), far = q.boss || L === G.big ? 60 : q.type === 'brute' ? 30 : 19; if (q.type === 'drone' || D > far) continue; if (!q.boss && L === G.enemies) { const h = Math.min(0.5, q.threat) + 0.1; a.copy(P).addScaledVector(this.vel, h).sub(q.pos); if (q.vel) a.addScaledVector(q.vel, -h); if (a.length() > (q.type === 'brute' ? 17 : 13)) continue; } see(q.pos, q.threat + (q.state === 'windup' ? Math.min(0.2, D / 60) : 0)); }
    { const s = G.swarm.sp; if (s && s.threat > 0) see(s.pos, s.threat); }
    for (const o of G.orbs) if (!o.mine) { a.subVectors(P, o.pos); const D = a.length(), sp = o.vel.length() || 1, c1 = a.dot(o.vel) / (D * sp || 1); if (D < 34 && c1 > 0.965) see(o.pos, D / sp); }
    const near = T < 0.56; this.danger = T < 0.46 ? src : null; const S = this.sen ||= { k: 0, d: V(), t: 9 }; S.t = T; if (near) { S.d.subVectors(src, P).normalize(); if (!S.on) { S.on = true; G.snd.play('sense'); G.inp.buzz(35, 0.35); } if (T < 0.3 && !S.hot) { S.hot = true; if (G.run.diff !== 'legend' && G.slowT <= 0 && this.inv <= 0) G.slowmo(0.62, 0.16, 0.9); } } else { S.on = S.hot = false; } S.k = damp(S.k, near ? 1 : 0, near ? 30 : 9, dt);
  }
  drawSense(p) {
    const S = this.sen; if (!S || S.k < 0.03 || this.dead) return; const hot = S.t < 0.3, col = hot ? C.red : C.gold, h = a.copy(p.head).clone(), cam = G.cam.c, rt = b.set(1, 0, 0).applyQuaternion(cam.quaternion).clone(), up = c.set(0, 1, 0).applyQuaternion(cam.quaternion).clone(), x = S.d.dot(rt), y = S.d.dot(up), an = Math.atan2(y, x);
    // a fan of light shards over her head, leaning toward the danger
    for (let i = -3; i <= 3; i++) { const g = an + i * 0.27, fl = 0.75 + 0.25 * Math.sin(G.real * 38 + i * 2), r0 = 0.62, r1 = r0 + (0.62 - Math.abs(i) * 0.11) * fl * (hot ? 1.35 : 1); d.copy(h).addScaledVector(rt, Math.cos(g) * r0).addScaledVector(up, Math.sin(g) * r0); e.copy(h).addScaledVector(rt, Math.cos(g) * r1).addScaledVector(up, Math.sin(g) * r1); G.fx.line(d, e, 0.075 * S.k, col, S.k); G.fx.line(d, e, 0.02, C.white, S.k); }
    // and a ring that closes in. When it touches her, the hit lands.
    const u = clamp(S.t / 0.56, 0, 1), R = 1.1 + 2.6 * u, N = 26; for (let i = 0; i < N; i++) { const g = (i / N) * 6.2832, q = ((i + 1) / N) * 6.2832; d.copy(this.pos).addScaledVector(rt, Math.cos(g) * R).addScaledVector(up, Math.sin(g) * R); e.copy(this.pos).addScaledVector(rt, Math.cos(q) * R).addScaledVector(up, Math.sin(q) * R); G.fx.line(d, e, hot ? 0.075 : 0.045, col, 0.85 * S.k); }
  }
  // ---------- where you will come down ----------
  predict() {
    const M = this.mark ||= { p: V(), n: V(), on: 0, wall: false, pts: Array.from({ length: 40 }, () => V()), c: 0 }, air = ['air', 'swing', 'swipe', 'pull', 'dodging'].includes(this.state) || (this.state === 'dashing' && this.air > 0.1); const fl = G.city.floor(this.pos.x, this.pos.z, this.pos.y); if (!air || this.dead || this.pos.y - this.h - fl < 3.5) { M.on = damp(M.on, 0, 14, 1 / 60); return; }
    const q = w.copy(this.pos), v = e.copy(this.vel), S = this.st, top = S.run * 1.1 * this.speedK, gr = GRAV * S.mv.grav; let hit = false; M.c = 0; M.wall = false; const s = 0.05;
    for (let i = 0; i < 90; i++) { v.y -= (v.y > 0 ? gr * 1.2 : gr) * s; if (this.glide) v.y = Math.max(v.y, -5.5); if (v.y < -62) v.y = -62; if (this.mag > 0.1) { v.x += this.wish.x * 88 * this.mag * s; v.z += this.wish.z * 88 * this.mag * s; const n = hlen(v), cap = Math.max(damp(n, top, 0.6, s), top * this.mag); if (n > cap) { v.x *= cap / n; v.z *= cap / n; } } else { const k = Math.exp(-1.9 * s); v.x *= k; v.z *= k; }
      q.addScaledVector(v, s); if (i % 2 === 0 && M.c < 40) M.pts[M.c++].copy(q); const f = G.city.floor(q.x, q.z, q.y - this.h + 1.6 - v.y * s); if (q.y - this.h <= f) { q.y = f + 0.08; hit = true; break; } if (G.city.near(q.x, q.z, this.r, q.y - 1, q.y + 1)) { M.wall = true; M.n.set(G.city.nx, 0, G.city.nz); hit = true; break; } }
    if (hit) { M.on < 0.05 ? M.p.copy(q) : M.p.lerp(q, 0.4); M.on = damp(M.on, 1, 12, 1 / 60); } else M.on = damp(M.on, 0, 10, 1 / 60);
  }
  drawMark() {
    const M = this.mark; if (!M || M.on < 0.04 || G.opt.mark === false) return; const D = M.p.distanceTo(this.pos), r = 1.25 + clamp(D * 0.025, 0, 1.6), col = M.wall ? C.gold : C.hero, N = 22, al = 0.75 * M.on; if (M.wall) { a.set(M.n.z, 0, -M.n.x); b.set(0, 1, 0); } else { a.set(1, 0, 0); b.set(0, 0, 1); }
    for (const [R, k] of [[r, 1], [r * 0.45, 0.7]]) for (let i = 0; i < N; i++) { if (R === r && i % 11 > 8) continue; const g = (i / N) * 6.2832 + G.time * 0.7, h = ((i + 1) / N) * 6.2832 + G.time * 0.7; c.copy(M.p).addScaledVector(a, Math.cos(g) * R).addScaledVector(b, Math.sin(g) * R).addScaledVector(M.n, M.wall ? 0.15 : 0); d.copy(M.p).addScaledVector(a, Math.cos(h) * R).addScaledVector(b, Math.sin(h) * R).addScaledVector(M.n, M.wall ? 0.15 : 0); G.fx.line(c, d, 0.05 + D * 0.0009, col, al * k); }
    if (!M.wall) { c.copy(M.p); d.copy(M.p).setY(M.p.y + Math.min(5, D * 0.2)); G.fx.line(c, d, 0.04, col, al * 0.6); } for (let i = 2; i < M.c; i += 2) G.fx.glow(M.pts[i], 0.16, col, al * 0.55 * (1 - i / 44), 0, false, 0.004);
  }

  // ---------- dash and perfect dodge ----------
  dash() {
    this.buf.dash = 0; this.dashes--; if (this.dashCd <= 0) this.dashCd = this.st.dashCd; const f = this.dir(c).clone();
    this.saved = this.keep(); this.dset = new Set(); this.swQ = 0; this.dashL = 0; this.dashD.copy(f); if (this.state === 'wall') { this.dashD.copy(this.vel); if (this.dashD.lengthSq() < 9) this.dashD.copy(this.wn); this.dashD.normalize(); }
    let g = null, gs = 1e9; for (const q of G.enemies) if (q.alive && !q.hidden) { a.subVectors(q.pos, this.pos); const D = a.length() - q.rad, h = hlen(a) || 1, dot = (a.x * f.x + a.z * f.z) / h; if (D < 29 && D > 3 && dot > 0.58 && D * (1.8 - dot) < gs && G.city.clear(this.pos, q.pos)) { gs = D * (1.8 - dot); g = q; } } this.guide = g;
    this.go('dashing'); this.inv = Math.max(this.inv, 0.16); this.target = null; this.chain = false; G.snd.play('dash'); G.fovKick = Math.max(G.fovKick, 0.5); G.fx.ring(this.pos, 3, this.elemental ? this.color() : C.hero, 0.25, this.dashD); this.pup.poke(this.dashD, 0.5); if (g) G.fx.line(this.pos, g.pos, 0.1, C.hero, 0.8); G.tut?.('dash');
  }
  // Dodge: swirl around the danger while time slows. Do it at the last moment and time nearly stops.
  dodge() {
    this.buf.dodge = 0; this.dodgeCd = 0.62; this.saved = this.keep(); let th = null, td = 1e9; for (const q of G.enemies) if (q.threat > 0) { const D = q.pos.distanceTo(this.pos); if (D < td) { td = D; th = q; } } for (const o of G.orbs) if (!o.mine) { const D = o.pos.distanceTo(this.pos); if (D < td) { td = D; th = o; } }
    const D = this.dodgeD ||= V(); if (this.mag > 0.15) D.copy(this.wish); else if (th) { a.subVectors(this.pos, th.pos).setY(0).normalize(); D.set(-a.z, 0, a.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1).addScaledVector(a, 0.35).normalize(); } else this.dir(D); this.dodgeS = Math.random() < 0.5 ? 1 : -1; if (th) { b.subVectors(th.pos, this.pos); this.dodgeS = D.x * b.z - D.z * b.x > 0 ? -1 : 1; }
    this.go('dodging'); this.inv = Math.max(this.inv, 0.5); this.perf = 0.42; this.wasPerf = false; this.target = null; this.chain = false; G.slowmo(0.5, 0.3, 0.85); G.snd.play('dash'); this.pup.poke(D, 0.55); G.fx.ring(this.pos, 4, C.violet, 0.35); G.tut?.('dodge');
    if (th && td < 13 && (th.vel === undefined || th.threat === undefined || th.threat < 0.5)) this.perfect();
  }
  dodging(dt) {
    const u = this.t / 0.44, D = this.dodgeD, sp = 35 * (1 - u * u) + 6, w = Math.cos(u * Math.PI * 1.5) * 17 * this.dodgeS * (1 - u); this.vel.set(D.x * sp - D.z * w, 5 * Math.sin(u * Math.PI) + 1.5, D.z * sp + D.x * w); const H = G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.ghost(0.022, dt);
    if (Math.random() < dt * 90) G.fx.spark(this.pos, a.set(rand(-6, 6), rand(-4, 6), rand(-6, 6)), C.violet, 0.45, 0.13, 3);
    if (this.t > 0.12 && this.buf.attack > 0) { this.attack(); return; } if (u >= 1) { this.carry(1.5, 0); this.touch(); if (H.ground || this.low) this.go('ground'); else { this.vel.y = 4; this.go('air'); } }
  }
  perfect() { if (this.wasPerf) return; this.wasPerf = true; G.slowmo(0.13, 1.05 + 0.35 * this.st.time, 0.7); if (this.st.time) this.tr.clock(this.pos, 6, G.time); this.counterT = 2.4; this.dashes = Math.min(this.st.dashes, this.dashes + 1); this.inv = 0.8; this.dodgeCd = 0.2; this.addStyle(0.35, 'dodge'); this.gain(0.08); G.snd.play('dodge'); G.fx.ring(this.pos, 9, C.violet, 0.6); G.ui.pop('Perfect dodge', 'violet'); G.inp.buzz(80, 0.5); if (this.st.counter) this.blast(this.pos, 7 + 2 * this.st.counter, this.st.dmg * (1 + this.st.counter), C.violet); G.stats.dodges++; }
  // A tap is a short burst. Hold to go farther. Light elements go the longest; heavy ones go straight through people.
  get dashMax() { const h = this.st.heft; return h > 0 ? 0.31 - 0.09 * h : 0.31 - 0.19 * h; }
  dashing(dt) {
    const S = this.st, h = S.heft, hold = G.inp.hold.dash && this.t < this.dashMax; if (!hold && !this.dashL) this.dashL = Math.max(this.t, 0.16);
    this.dashHurt(); const u = this.t / this.dashMax; let g = this.guide; if (hold && this.t > 0.2 && g) g = this.guide = null;
    const sp = (g ? 66 : h > 0 ? 56 - 3 * h : 56 - 9 * h) * (1 - 0.18 * clamp(u - 0.4, 0, 0.6)) * G.pace * this.speedK;
    if (g?.alive) { a.copy(g.pos).addScaledVector(g.vel, 0.05).sub(this.pos); const D = a.length(); this.dashD.lerp(a.multiplyScalar(1 / (D || 1)), 1 - Math.exp(-16 * dt)).normalize(); if (D - g.rad < S.reach + 1.6) { if (hold) { this.guide = null; this.dashD.setY(clamp(this.dashD.y, -0.2, 0.25)).normalize(); } else { this.dashHit = 0.45; this.vel.copy(this.dashD).multiplyScalar(10); if (this.buf.attack > 0) { this.attack(); return; } this.vel.y = Math.max(this.vel.y, 4); this.touch(); this.go('air'); return; } } }
    else if (this.mag > 0.2) { this.dashD.addScaledVector(this.wish, (h > 0 ? 3 : 5 - 4 * h) * dt).normalize(); }
    this.vel.copy(this.dashD).multiplyScalar(sp); const H = G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.ghost(0.03, dt);
    if (h > 0.3) { G.shake = Math.max(G.shake, 0.1 * h); if ((this.swQ -= dt) < 0) { this.swQ = 0.05; if (G.swarm.n) G.swarm.sweep(this.pos, 3 + 2.5 * h, this.dashD, true); a.copy(this.pos).y -= this.h; if (H.ground || this.low) G.fx.el.dust(a, 2 + 1.5 * h); } }
    if (H.wall) { this.onWall(H, 32); return; } if (this.buf.attack > 0 && this.t > 0.05) { this.dashHit = 0.3; this.attack(); return; }
    if (g ? this.t > 0.42 : this.dashL && this.t >= this.dashL) { this.dashHit = 0.25; const y = this.dashD.y * 12; this.carry(1.7 - 0.3 * h, y); if (H.ground) this.go('ground'); else { this.vel.y = Math.max(this.vel.y, h > 0.3 ? 1 : 3 - 3 * h); this.go('air'); this.wait = 0; if (this.t > 0.22 && this.mag > 0.2) this.flourish(false, true); } }
  }

  // ---------- rails ----------
  grab(R, t) { this.rl = R; this.rt = t; const along = R.ax ? this.vel.x : this.vel.z, f = this.dir(c), w = R.ax ? f.x : f.z; this.rd = Math.abs(along) > 6 ? Math.sign(along) : Math.sign(w) || 1; this.rs = clamp(Math.abs(along) + 5, 27, 48); this.go('grind'); this.touch(); this.pup.settle(1); this.pup.poke(UP, -0.4); G.snd.play('gate', 1.3); G.fx.ring(this.pos, 3, C.green, 0.3); this.addStyle(0.14, 'grind'); G.ui.pop('Rail ride', 'hero'); G.tut?.('rail'); }
  grind(dt) {
    const v = this.vel, R = this.rl; this.touch(); this.rs = damp(this.rs, (this.mag > 0.1 ? 41 * G.pace : 12) * this.speedK, this.mag > 0.1 ? 1.4 : 2.4, dt); this.rt += (this.rd * this.rs * dt) / (R.b - R.a); if (this.mag > 0.3) { const w = R.ax ? this.wish.x : this.wish.z; if (w * this.rd < -0.75 && this.t > 0.3) { this.rd *= -1; this.t = 0; this.rs = 22; this.pup.poke(UP, -0.3); } }
    a.copy(this.pos); G.city.railAt(R, clamp(this.rt, 0, 1), this.pos).y += this.h + 0.05; v.subVectors(this.pos, a).multiplyScalar(1 / Math.max(dt, 1e-3)); const s = v.length(); if (s > this.rs * 1.3 || s < 1) { v.set(R.ax ? this.rd * this.rs : 0, 0, R.ax ? 0 : this.rd * this.rs); }
    b.copy(this.pos).y -= this.h; for (let i = 0; i < 2; i++) if (Math.random() < dt * 80) G.fx.spark(b, c.set(rand(-8, 8), rand(2, 12), rand(-8, 8)).addScaledVector(v, -0.12), C.green, 0.4, 0.1, 2, 0.04, 20);
    if (this.buf.jump > 0 || this.buf.swing > 0) { const sw = this.buf.swing > 0 && !(this.buf.jump > 0); this.buf.swing = 0; this.grindCd = 0.35; this.steer(20, 0.05); this.jump(sw ? 15 : 23, sw ? 'leap' : pick(['cork', 'double', 'front'])); this.wait = sw ? 0.05 : 0.17; return; }
    if (this.rt < 0 || this.rt > 1) { const n = G.city.nextRail(R, this.rd); if (n) { this.rt = this.rd > 0 ? this.rt - 1 : this.rt + 1; this.rl = n; } else { this.grindCd = 0.3; v.set(R.ax ? this.rd * this.rs : 0, 13, R.ax ? 0 : this.rd * this.rs); this.go('air'); this.wait = 0.05; this.flourish(true); } }
  }

  // ---------- fighting ----------
  // Lock on: she keeps after one weak point, and the camera keeps it in view.
  lockOn(dt) {
    const ok = G.stage?.p.boss || G.stage?.roam?.alive; if (G.inp.take('lock') && ok) { if (G.opt.lock !== false) { G.opt.lock = false; G.ui.pop('Lock-on off', 'hero'); } else { G.opt.lock = true; G.ui.pop('Lock-on', 'hero'); } G.saveOpt?.(); G.snd.play('gate', 1.4); }
    G.lock = null; if (!ok || G.opt.lock === false || G.stage.done) { this.lk = null; return; } const see = (q) => q.alive && (!q.hidden || q.shield > 0 || q.type === 'rival'); let best = null, bs = 1e9; for (const q of G.enemies) { if (!q.boss || q.brood || !see(q)) continue; let s = q.pos.distanceTo(this.pos) + (q.shield > 0 ? 25 : 0); if (q === this.lk) s = s * 0.55 - 6; if (s < bs) { bs = s; best = q; } } if (best && best.pos.distanceTo(this.pos) > 95) best = null; this.lk = best; G.lock = best; if (!best) return;
    const R = best.rad * 1.9 + 0.6, D = G.cam.pos.distanceTo(best.pos), cq = G.cam.c.quaternion, w = clamp(D * 0.006, 0.07, 0.4), x1 = a.set(1, 0, 0).applyQuaternion(cq), y1 = b.set(0, 1, 0).applyQuaternion(cq), col = best.shield > 0 ? C.white : C.gold, k = R * (1 + 0.05 * Math.sin(G.time * 6)), g = G.time * 0.7, co = Math.cos(g), si = Math.sin(g); for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, pt = (u, v) => V().copy(best.pos).addScaledVector(x1, u * co - v * si).addScaledVector(y1, u * si + v * co); G.fx.line(pt(sx * k, sy * k), pt(sx * k * 0.5, sy * k), w, col, 0.95); G.fx.line(pt(sx * k, sy * k), pt(sx * k, sy * k * 0.5), w, col, 0.95); }
  }
  acquire(range = this.st.range, not) {
    { const q = G.lock; if (q && q !== not && q.alive && !q.hidden) { const D = q.pos.distanceTo(this.pos) - q.rad; if (D < range * 2.4 && G.city.clear(this.pos, q.pos)) return q; } }
    const f = this.dir(c), P = this.pos; let best = null, bs = 1e9;
    for (const q of G.enemies) {
      if (!q.alive || q.hidden || q === not || q.cl) continue; const dx = q.pos.x - P.x, dy = q.pos.y - P.y, dz = q.pos.z - P.z, D = Math.sqrt(dx * dx + dy * dy + dz * dz) - q.rad; if (D > (q.boss ? range * 1.5 : range)) continue;
      const hz = Math.hypot(dx, dz) || 1, dot = hz < 2 ? 0.7 : (dx * f.x + dz * f.z) / hz; if (D > 8 && dot < (this.mag > 0.1 ? 0.15 : 0)) continue;
      let s = (D + 3) * (1.75 - dot); if (q === this.target) s *= 0.6; if (q.prio) s *= q.prio; if (s < bs && (D < 5 || (q.mite && D < 15) || G.city.clear(P, q.pos))) { bs = s; best = q; }
    }
    return best;
  }
  attack() {
    this.buf.attack = 0; const S = this.st, t = this.acquire(); if (this.state !== 'strike') this.rush = this.vel.length(); if (this.state !== 'strike') this.saved = this.keep(); this.target = t; if (this.t > 0.6 || !this.chain) this.ci = 0; this.chain = true;
    if (t && this.slamHit > 0) { this.strikeAs('rebound'); return; } if (t && this.counterT > 0.9) { this.strikeAs('counter'); return; } if (t && this.dashHit > 0 && !t.boss) { this.strikeAs('whip'); return; }
    if (!t) { this.dir(this.atk); this.swipeM = moveFor(S.w, this.ci, false); this.sliced = false; this.swA = this.state !== 'ground'; this.ci = (this.ci + 1) % 3; this.go('swipe'); if (this.mag > 0.1) this.vel.addScaledVector(this.atk, 2); this.airSw = (this.airSw || 0) + 1; if (this.vel.y < 2 && this.airSw < 3) this.vel.y = 2; G.snd.play('whoosh'); this.did = false; return; }
    const D = t.pos.distanceTo(this.pos) - t.rad; if (D > S.reach + 0.6) { this.go('zip'); this.zk = !this.zk; G.snd.play('zip'); G.fovKick = Math.max(G.fovKick, 0.45); a.subVectors(t.pos, this.pos).normalize(); G.fx.ring(this.pos, 2.5, C.hero, 0.22, a); G.tut?.('attack'); } else this.strike();
  }
  zip(dt) {
    const t = this.target, S = this.st; if (!t || !t.alive) { this.exit(); return; } a.copy(t.pos).addScaledVector(t.vel, 0.04).sub(this.pos); const D = a.length(), sp = Math.min(72, 40 + this.t * 340) * G.pace * this.speedK; a.multiplyScalar(1 / (D || 1)); this.atk.copy(a); this.vel.copy(a).multiplyScalar(Math.min(sp, (D * 1) / Math.max(dt, 0.004)));
    G.city.move(this.pos, this.vel, this.r * 0.6, this.h * 0.7, dt, this.hit); if (this.hit.wall && this.t > 0.05) this.pos.y += 26 * dt; this.ghost(0.03, dt);
    if (D - t.rad <= S.reach + 0.5) this.strike(); else if (this.t > (t === G.lock ? 1 : 0.6)) this.exit();
  }
  strike() {
    const S = this.st, n = S.combo; this.fin = this.ci >= n - 1; const set = STYLE[S.w.id].seq; this.move = moveFor(S.w, this.ci, this.fin); this.sliced = false; this.dur = STYLE[S.w.id].pace * (this.fin ? 0.5 : 0.32) / (S.spd * (this.driveT > 0 ? 1.35 : 1)) * (this.auto ? 1.12 : 1); if (this.fin) this.dur = Math.max(this.dur, 0.3); this.engage = 0.35; this.go('strike'); this.did = false; this.kind = 'hit'; this.lift(set);
    const t = this.target; a.subVectors(t.pos, this.pos).setY(0); if (a.lengthSq() < 0.05) a.copy(this.face); a.normalize(); this.atk.copy(a); this.drive_ = this.mag > 0.1 ? this.wish.clone().lerp(a, 0.35).normalize() : a.clone();
  }
  // Off the ground, every hit swoops in from a new side while you both fall.
  lift(set) {
    const t = this.target; this.airS = !t.boss && this.pos.y - this.h - G.city.floor(this.pos.x, this.pos.z, this.pos.y) > 2.1 && (t.fly || t.pos.y - t.h - t.floorY > 1.4 || this.pos.y - t.pos.y > 2); if (!this.airS) { this.airN = 0; return; }
    this.move = this.fin ? oneOff(this.st.w, 'down') : moveFor(this.st.w, this.airN, false); this.airN++; const s = this.airN % 2 ? 1 : -1, an = s * rand(0.7, 1.25); a.subVectors(this.pos, t.pos).setY(0); if (a.lengthSq() < 0.05) a.set(1, 0, 0); a.normalize(); this.aO ||= V(); this.aO.set(a.x * Math.cos(an) - a.z * Math.sin(an), 0, a.z * Math.cos(an) + a.x * Math.sin(an)); this.aY = this.fin ? 2.0 : [1.5, -0.7, 0.8, 0.1][this.airN % 4]; this.aR = s; this.dur *= 1.06; void set;
  }
  launch() { this.strikeAs('launch'); }
  // Special hits. Each one also wipes an enemy's chance to break free.
  strikeAs(k) {
    const N = { launch: 'Riser', spike: 'Meteor', whip: 'Whip strike', rebound: 'Rebound', counter: 'Counter' }; if (!this.target) return; this.buf.attack = this.buf.heavy = 0; this.auto = false; this.strike(); this.kind = k; this.fin = false; if (k === 'launch' || k === 'rebound') this.airS = false; if (!(this.airS && k !== 'spike')) this.move = oneOff(this.st.w, k === 'spike' ? 'down' : k === 'whip' || k === 'counter' ? 'side' : 'up'); this.dur = k === 'spike' ? 0.42 : 0.36; this.dashHit = this.slamHit = 0; G.ui.pop(N[k], k === 'counter' ? 'violet' : 'gold'); this.addStyle(0.3, k); this.gain(0.03); G.tut?.('combo');
  }
  // Slam in the middle of a combo: pop them up, or if they are already airborne, spike them down.
  special() { const t = this.target; this.buf.heavy = 0; this.heavyCd = 0.25; this.strikeAs(!t.boss && t.pos.y - t.h - t.floorY < 3.2 ? 'launch' : 'spike'); }
  // Dash in the middle of a combo: tear straight through, or whip across to the enemy you point at.
  blitzStart() {
    const t = this.target; if (this.mag > 0.4) { a.subVectors(t.pos, this.pos).setY(0).normalize(); if (a.dot(this.wish) < 0.35) { this.dash(); return; } }
    this.buf.dash = 0; this.dashes--; if (this.dashCd <= 0) this.dashCd = this.st.dashCd; this.dashD.subVectors(t.pos, this.pos).setY(clamp((t.pos.y - this.pos.y) * 0.5, -1, 1)).normalize(); this.go('blitz'); this.bz = 0; this.inv = Math.max(this.inv, 0.3); this.engage = 0.4; G.ui.pop('Blitz', 'gold'); this.addStyle(0.3, 'blitz'); G.snd.play('zip'); this.pup.poke(this.dashD, 0.7); G.tut?.('combo');
  }
  blitz(dt) {
    this.dashHurt(true); this.vel.copy(this.dashD).multiplyScalar(52); G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.ghost(0.018, dt); const S = this.st;
    if (this.t > 0.04 + this.bz * 0.055 && this.bz < 3) { this.bz++; for (const q of G.enemies.slice()) if (q.alive && !q.hidden && q.pos.distanceTo(this.pos) < 6 + q.rad) { q.damage(S.dmg * 0.95 * this.power, { dir: this.dashD, knock: 9, up: 5, heavy: this.bz === 3, special: true }); G.fx.slash(q.pos, a.set(rand(-1, 1), rand(-0.4, 0.4), rand(-1, 1)).normalize(), 'h', 3.4, this.color(), 0.2, 0.3); G.fx.goo(q.pos, q.gooC || q.look.out, 4, 12, this.dashD, 0.22); this.combo++; this.comboT = 2.6; } this.maxCombo = Math.max(this.maxCombo, this.combo); G.stop = 0.03; G.shake = Math.max(G.shake, 0.25); G.snd.play('cut', 1 + this.bz * 0.12); }
    if (this.t > 0.24) { this.saved = 0; this.carry(1.2, 4); this.touch(); this.dashHit = 0.5; this.go('air'); this.wait = 0.05; this.pup.start('front'); }
  }
  get power() { return (this.driveT > 0 ? 1.5 : 1) * (this.boost.rage > 0 ? 2 : 1) * (1 + Math.min(0.5, this.style * 0.08)); }
  // An enemy bursts out of your combo and throws you back.
  thrown(e) { a.subVectors(this.pos, e.pos).setY(0).normalize(); this.vel.set(a.x * 23, 12, a.z * 23); this.target = null; this.chain = false; this.ci = 0; this.go('air'); this.wait = 0.05; this.touch(); this.pup.start('back'); this.pup.poke(a, -0.6); G.ui.pop('Broke free!', 'red'); G.shake = 0.5; G.tut?.('break'); }
  strikeState(dt) {
    const t = this.target, S = this.st, u = this.t / this.dur; if (!t) { this.exit(); return; }
    if ((t.mite && !t.alive) || t.tow > G.time) { this.vel.multiplyScalar(Math.exp(-7 * dt)); G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); } else {
    // stay locked on while both of you keep moving
    a.subVectors(this.pos, t.pos).setY(0); if (a.lengthSq() < 0.02) a.copy(this.atk).negate(); a.normalize(); if (this.airS) { a.copy(this.aO); a.y = this.aY / (t.rad + S.reach * 0.72); } a.multiplyScalar(t.rad + S.reach * 0.72 * stride(S.w, this.move, u)); a.add(t.pos).sub(this.pos); if (t.rad > 2) a.y *= 0.5; if (t.type === 'rival') a.y = clamp(a.y, -0.8, 0.8); b.copy(a).multiplyScalar(this.airS ? 13 : 17); if (b.length() > 58) b.setLength(58); this.vel.copy(b).addScaledVector(t.vel, 0.9); if (t.type === 'rival') this.vel.y = clamp(this.vel.y, -22, 9); G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit);
    c.subVectors(t.pos, this.pos).setY(0); const gap = c.length(); if (gap > 0.3) { this.atk.copy(c.multiplyScalar(1 / gap)); if (!t.boss && t.vel) { const q = t.vel.x * this.atk.x + t.vel.z * this.atk.z, w = Math.max(0, t.rad + S.reach * 0.6 - gap) * 22; if (q < w && gap < 7) { t.vel.x += this.atk.x * (w - q); t.vel.z += this.atk.z * (w - q); } } } }
    if (S.w.look?.rope && !this.did) this.pup.lashTo = t.pos; this.pup.lashD.subVectors(t.pos, this.pos).normalize(); if (!this.sliced && u >= (this.move.k === 'slash' ? 0.25 : 0.3)) { this.sliced = true; this.swipeFx(t); } if (!this.did && u >= 0.36) { this.did = true; this.connect(t); if (this.state !== 'strike') return; }
    if (u >= (this.fin ? 0.95 : 0.82)) {
      const tap = this.buf.attack > 0, more = tap || (this.heldA && G.diff.auto); this.auto = more && !tap;
      if (!more && u < 1.25) return; // a short grace period to continue the combo
      if (more) { this.buf.attack = 0; this.ci = this.fin ? 0 : this.ci + 1; let n = t.alive && !this.fin ? t : this.acquire(S.range, this.fin ? t : null) || (t.alive ? t : this.acquire()); if (this.mag > 0.4 && t.alive && !this.fin && !t.boss) { const alt = this.acquire(S.range * 0.7, t); if (alt) { c.subVectors(alt.pos, this.pos).setY(0).normalize(); const d1 = c.dot(this.wish); c.subVectors(t.pos, this.pos).setY(0).normalize(); if (d1 > 0.75 && c.dot(this.wish) < 0.1) n = alt; } } if (n) { this.target = n; if (n.pos.distanceTo(this.pos) - n.rad > S.reach + 0.6) { this.go('zip'); G.snd.play('zip'); } else this.strike(); return; } }
      this.exit();
    }
  }
  exit() { // back in your hands: he goes where you point, or stays put
    this.carry(1.5, 0); this.target = null; this.chain = false; this.ci = 0; this.auto = false; this.touch(); if (this.low) { this.go('ground'); return; } this.vel.y = 3; this.go('air'); this.wait = 0.08; if (this.mag > 0.4) this.pup.start(pick(['back', 'cork', 'front', 'butterfly', 'kick', 'cartwheel', 'layback']), pick([-1, 1]));
  }
  // The swing itself, drawn in the same plane the weapon travels.
  swipeFx(t) {
    const S = this.st, mv = this.move, col = this.color(), big = this.fin || this.kind !== 'hit', D = t ? t.pos.distanceTo(this.pos) : S.reach + 1, RG = S.w.ranged, hk = mv.k || mainKind(S.w), d = t ? V().subVectors(t.pos, this.pos).normalize() : this.atk.clone(); if (RG) { G.fx.slash(this.pos, d, 'jab', 3.4, col, 0.2, 0.3, { hk: 2 }); return; }
    const r = Math.min(D + (t ? t.rad * 0.5 : 0) + 0.5, S.reach + 4.5) * (big ? 1.22 : 1), o = this.pos.clone(); o.y += 0.25; if (hk === 'stab') { G.fx.slash(o, d, 'jab', r * (mv.big || 1) * 0.82, col, big ? 0.3 : 0.2, 0.3, { hk: 2, one: true }); return; }
    const k = hk === 'slash' ? 1 : 3, go = (tilt) => G.fx.slash(o, d, mv.arc === 'jab' ? 'h' : mv.arc, r, col, big ? 0.3 : 0.2, 0.4, { tilt, hk: k, one: mv.h !== 'B', sw: mv.sw }); if (mv.h === 'B' && S.w.id !== 'sabers') { go(mv.tilt); go(Math.PI - mv.tilt); } else go(mv.tilt || 0); G.snd.play('whoosh', hk === 'slash' ? 1.25 : 0.75);
  }
  // Everything one hit does.
  connect(t) {
    const S = this.st, fin = this.fin, K = this.kind, launch = K === 'launch' || K === 'rebound', sp = K !== 'hit', col = this.color(); let m = fin ? 2.1 + 0.12 * (S.combo - 4) : { hit: 1, launch: 1.5, rebound: 1.8, spike: 2.6, whip: 2.1, counter: 2.6 }[K]; if (this.sling && S.sling) m *= 1 + 0.6 * S.sling; m *= this.power * blendMul(this, t); this.engage = 0.3; const RG = S.w.ranged;
    this.sling = false; const list = [t]; if (S.cleave) for (const q of G.enemies) if (q !== t && q.alive && !q.hidden && q.pos.distanceTo(this.pos) < S.cleave + q.rad) list.push(q);
    const big = fin || sp; if ((this.move.k || mainKind(S.w)) === 'stab' && !RG) { const o = this.pos.clone(), d = V().subVectors(t.pos, o).normalize(); this.tr.skewer(o, d, o.distanceTo(t.pos) + 2.5 + S.reach * (S.w.id === 'lance' ? 1.9 : 1), S.w.id === 'lance' ? 1.5 : 0.8, (q) => { if (!list.includes(q) && !q.mite) list.push(q); }); } if (RG) { b.subVectors(t.pos, this.pup.hand).normalize(); for (let i = 0; i < (big ? 3 : 1); i++) { c.copy(b); const g = big ? (i - 1) * 0.1 : 0; c.set(b.x * Math.cos(g) - b.z * Math.sin(g), b.y, b.z * Math.cos(g) + b.x * Math.sin(g)); this.tr.jav(this.pup.hand, c, S.dmg * m * (big ? 0.4 : 0.45), 34, this.tr.nk(), big ? 1.35 : 1); } G.snd.play('whoosh', 1.3); } const mv = this.move, hk = mv.k || mainKind(S.w), FL = FEEL2[hk], cut = across(mv, this.atk, V());
    const dir = this.drive_.clone(); if (G.swarm.n) G.swarm.sweep(this.pos, big ? 8.5 + Math.min(4, S.reach) : 4.2 + Math.min(4, S.reach), this.atk, big);
    let lands = 0; for (const q of list) {
      const crit = Math.random() < S.crit; const dmg = S.dmg * m * (crit ? 2 : 1) * (q === t ? 1 : 0.65) * rand(0.92, 1.08);
      const knock = (fin || K === 'whip' || K === 'counter' ? 40 * S.knock : K === 'spike' ? 14 : 11 + hlen(t.vel) * 0.2) * (fin && hk === 'stab' ? 0.8 : FL.kn); q.damage(dmg, { dir: hk === 'slash' ? b.subVectors(q.pos, this.pos).normalize().addScaledVector(cut, 0.55).setY(Math.min(0.3, b.y)).normalize() : q === t ? dir : b.subVectors(q.pos, this.pos).normalize(), knock, special: sp || fin, auto: this.auto, air: this.airS && !launch, up: launch || (mv.hoist && !q.boss) ? (launch ? 27 : 17) : K === 'spike' || (this.airS && fin) ? -72 : fin ? 10 * FL.up : this.pos.y - q.floorY > 4 ? 5.5 : 3.5 * FL.up, heavy: big, crit }); if (mv.pin && !q.boss && q.alive) q.root = Math.max(q.root || 0, G.time + 0.45);
      b.copy(q.pos).lerp(this.pos, 0.25); if (lands++ < 5) land(this, q, b.copy(q.pos).addScaledVector(this.atk, -(q.rad || 0.8) * 0.45).clone(), this.atk.clone(), mv.k ? mv : { ...mv, k: hk }, big, q === t); b.copy(q.pos).lerp(this.pos, 0.25); if (crit) G.fx.burst(b, C.gold, 10, 22, { life: 0.32, size: 0.13 }); G.fx.glow(b, big ? 3.4 : 2, col, 0.7); this.element(q, dmg); G.fx.el.hit(S, b, dir, big); if (q.pup) q.pup.poke(hk === 'slash' ? cut : dir, hk === 'blunt' ? (big ? -1.1 : -0.8) : hk === 'stab' ? (big ? 0.9 : 0.55) : big ? 0.7 : 0.4);
    }
    blendHit(this, t, fin, S.dmg * m); if (S.el) remains(b, dir, S.el, big ? 3 + Math.round(S.te * 0.7) : 1 + (S.te >> 2), big ? 1.3 : 0.9);
    if (K === 'spike' || (this.airS && fin && t.alive)) t.spiked = true; G.fx.light(b, col, big ? 8 : 4, big ? 22 : 14, big ? 0.42 : 0.22); this.pup.poke(this.atk, big ? 0.4 : 0.22);
    if (launch) this.launchUp = true; G.stop = Math.max(G.stop, (big ? 0.13 : 0.062) * FL.stop); G.shake = Math.max(G.shake, (big ? 0.55 : 0.22) * FL.shake); G.cam.punch(this.atk, big ? 0.85 : 0.32); if (big) { G.fovKick = -0.55; G.snd.play('snap'); G.fx.ring(b, 5, C.white, 0.22, this.atk.clone()); } if (K === 'spike' || (this.airS && fin)) { this.vel.y = 18; } G.snd.play(FL.snd, (big ? 0.85 : 1) + this.ci * 0.05); if (big) G.snd.play('big'); G.inp.buzz(big ? 70 : 28, big ? 0.9 : 0.4); G.snd.heat = Math.min(1, G.snd.heat + 0.035);
    this.touch(); this.combo++; this.comboT = 2.6; this.maxCombo = Math.max(this.maxCombo, this.combo); this.hitN = (this.hitN || 0) + 1; this.addStyle(big ? 0.16 : 0.06, this.move.arc + (fin ? 'f' : '')); if (S.plant) this.tr.heal(0.22 * S.plant * list.length); this.gain(0.011 * list.length * (big ? 1.6 : 1));
    if (S.wave && this.hitN % 3 === 0) for (let i = 0; i < S.wave; i++) { const q = (i - (S.wave - 1) / 2) * 0.28; b.set(this.atk.x * Math.cos(q) - this.atk.z * Math.sin(q), clamp(t.pos.y - this.pos.y, -1, 1) * 0.1, this.atk.z * Math.cos(q) + this.atk.x * Math.sin(q)); G.orbs.push({ mine: true, blade: true, pos: this.pos.clone(), vel: b.clone().multiplyScalar(85), t: 0.7, dmg: S.dmg * 0.9, col, hit: new Set([t]) }); G.snd.play('whoosh'); }
    const wb = S.w.base, D0 = S.dmg * this.power; this.hits = (this.hits || 0) + 1; if (S.el) for (const x of wb) this.tr.tap(S.el, x, t, D0);
    if (fin || K === 'whip' || K === 'counter' || K === 'rebound') sign(this, t, D0 * (wb.length > 1 ? 1.6 : 1.5) * (fin ? 1 : 0.8)); if (S.el && (fin || K === 'whip' || K === 'spike')) this.tr.lay(t.pos, 2.5, 4 + 0.35 * S.te, D0);
    if (S.el) { if (fin && wb.length > 1) { this.fire1(wb[0], t, D0, true); this.delay(0.16, () => this.fire1(wb[1], t, D0, true)); } else if (fin || sp || this.hits % S.every === 0) this.fire1(wb[(this.tk = (this.tk || 0) + 1) % wb.length], t, D0, fin || sp); }
    for (let i = 0; i < S.beat; i++) this.delay(0.05 + i * 0.055, () => { if (!t.alive || t.hidden) return; const c2 = Math.random() < S.crit; t.damage(D0 * 0.32 * (c2 ? 2 : 1), { dir, knock: 5, up: 2.5, crit: c2, auto: this.auto, special: sp }); G.fx.slash(t.pos, w.set(rand(-1, 1), rand(-0.6, 0.6), rand(-1, 1)).normalize().clone(), 'h', 2.6 + S.reach * 0.2, col, 0.14, 0.25); this.pup.gel.whip(this.atk, 0.55, i % 2 ? 1 : -1, i % 2); G.snd.play(S.armed ? 'cut' : 'hit', 1.25 + i * 0.12); this.combo++; this.comboT = 2.6; });
    if (fin && S.burst) this.blast(t.pos, 5 + 1.6 * S.burst, S.dmg * (0.7 + 0.5 * S.burst), col, t); 
  }
  // Set off the trick for this weapon and element, twice if the element is far enough along.
  fire1(base, t, D, big) { const S = this.st; if (!S.el || !t) return; this.tr.trick(S.el, base, t, D * 0.8, big); if (t.mite && !big) return; if (S.te >= 5) this.delay(0.3, () => { const q = t.alive ? t : this.acquire(16); if (q) this.tr.trick(S.el, base, q, D * 0.5, false); }); if (big && G.time - (this.said || -9) > 7) { this.said = G.time; G.ui.pop(G.sigName(S.el, base), 'gold'); } }
  color() { const c = this.color0(), S = this.st; if (S.el) G.fx.mt.know(EC[S.el] || c, S.el); G.fx.hero = { col: c, el: S.el, shape: S.w.id, lv: S.tw }; return c; }
  color0() { const S = this.st; return this.driveT > 0 && !this.asc ? C.gold : S.el ? EC[S.el] || (EC[S.el] = new C.red.constructor(ELEMENTS[S.el].color)) : C.hero; }
  element(q, dmg, sure) { if (q.mite || G.nm(q) < 0.8) return; this.tr.mark(q, sure ? 3 : 1, dmg);
    const S = this.st; if (S.wind && (sure || Math.random() < 0.3) && !q.boss) q.vel.y = Math.max(q.vel.y, sure ? 13 : 7); if (S.water && (sure || Math.random() < 0.4)) { q.wet = G.time + 4; q.chill = Math.max(q.chill, 0.9); } if (S.metal && (sure || Math.random() < 0.35)) { q.frail = G.time + 3.5; if (q.armor > 0) q.armor = Math.max(0.01, q.armor - 0.25); } if (S.earth && (sure || Math.random() < 0.3)) { if (!q.boss) q.stun = Math.max(q.stun || 0, 0.7); G.fx.el.chunks(q.pos, sure ? 5 : 2, 9); } if (sure) { if (S.gravity && !q.boss) { for (const o of G.enemies) if (o !== q && o.alive && !o.boss && !o.hidden && o.pos.distanceTo(q.pos) < 8) { o.vel.addScaledVector(w.subVectors(q.pos, o.pos).normalize(), 15); } } if (S.sound) this.tr.pay('sound', q, dmg * 0.6, this.pos); if (S.shadow) this.tr.pay('shadow', q, dmg * 0.6); if (S.time && q.stasis) q.stasis(0.35 + 0.12 * S.time); if (S.plant) this.tr.root(q, 0.5 + 0.15 * S.plant); if (S.poison) this.tr.venom(q, 3); if (S.fire) { q.burn = 3.4; q.burnD = S.dmg * 0.26 * S.fire; } if (S.frost) { q.freeze ? q.freeze(0.9 + 0.35 * S.frost) : (q.chill = 2); } if (S.volt) { q.shock ? q.shock(0.7 + 0.25 * S.volt) : 0; let n = S.volt; for (const o of G.enemies) if (n > 0 && o !== q && o.alive && !o.hidden && o.pos.distanceTo(q.pos) < 15) { n--; G.fx.bolt(q.pos, o.pos, C.volt); o.damage(dmg * 0.35, { dir: UP, knock: 2, up: 3 }); o.shock?.(0.4); } } return; }
    if (S.fire && Math.random() < 0.2 + 0.15 * S.fire) { q.burn = 3; q.burnD = S.dmg * 0.22 * S.fire; } if (S.frost && Math.random() < 0.18 + 0.14 * S.frost) q.chill = 1.6 + 0.6 * S.frost;
    if (S.sound && Math.random() < 0.3) { G.fx.ring(q.pos, 3, G.fx.el.hot.sound, 0.22); this.tr.pay('sound', q, dmg * 0.5, this.pos); } if (S.shadow && Math.random() < 0.28) this.tr.pay('shadow', q, dmg * 0.8); if (S.time && Math.random() < 0.2) q.stasis?.(0.3); if (S.plant && Math.random() < 0.25) this.tr.root(q, 0.5); if (S.poison && Math.random() < 0.6) this.tr.venom(q, 1); if (S.gravity && Math.random() < 0.3 && !q.boss) for (const o of G.enemies) if (o !== q && o.alive && !o.boss && o.pos.distanceTo(q.pos) < 7) o.vel.addScaledVector(w.subVectors(q.pos, o.pos).normalize(), 9);
    if (S.volt && Math.random() < 0.2 + 0.12 * S.volt) { let n = 1 + S.volt; for (const o of G.enemies) if (n > 0 && o !== q && o.alive && !o.hidden && o.pos.distanceTo(q.pos) < 14) { n--; G.fx.bolt(q.pos, o.pos, C.volt); o.damage(dmg * 0.5, { dir: b.subVectors(o.pos, q.pos).normalize(), knock: 6, up: 2 }); } }
  }
  blast(p, r, dmg, col, skip) { G.fx.light(p, col, 9, r * 2.4, 0.45); G.fx.ring(p, r, col, 0.42); G.fx.burst(p, col, 22, 24, { life: 0.45, size: 0.16 }); for (const q of G.enemies.slice()) if (q !== skip && q.alive && !q.hidden && q.pos.distanceTo(p) < r + q.rad) q.damage(dmg, { dir: w.subVectors(q.pos, p).normalize(), knock: 24, up: 13, heavy: true, special: true }); }
  swipe(dt) {
    const v = this.vel, S = this.st; v.y -= GRAV * (this.airSw < 2 ? 0.7 : 1) * dt; this.steer(4, dt); const H = G.city.move(this.pos, v, this.r, this.h, dt, this.hit); const u = this.t / 0.24;
    if (!this.did && u > 0.28) { this.did = true; if (S.w.ranged) this.tr.jav(this.pup.hand, this.atk, S.dmg * this.power, 34, this.tr.nk()); this.move = this.swipeM; this.kind = 'hit'; this.fin = false; this.swipeFx(null); const q = this.acquire(S.reach + 2.5); if (q) { this.target = q; this.strike(); return; } }
    if (H.wall && this.mag > 0.1) { this.onWall(H, this.saved); return; } if (u >= 1) this.go(H.ground ? 'ground' : 'air');
  }
  heavy() {
    this.buf.heavy = 0; const S = this.st, high = this.pos.y - this.h - G.city.floor(this.pos.x, this.pos.z, this.pos.y) > 2.2;
    if (this.dashHit > 0) { this.dashHit = 0; G.ui.pop('Comet', 'gold'); this.addStyle(0.3, 'comet'); this.comet = true; }
    if (!high && !this.comet) { const t = this.acquire(13); this.heavyCd = 0.5; if (this.state !== 'strike') this.saved = this.keep(); if (t && !t.boss) { this.target = t; if (t.pos.distanceTo(this.pos) - t.rad > S.reach + 1) { this.pos.addScaledVector(a.subVectors(t.pos, this.pos).normalize(), 0.5); this.vel.copy(a).multiplyScalar(64); } this.launch(); } else { this.jump(24); G.fx.slash(this.pos, this.dir(this.atk), 'up', 3.6, this.color(), 0.25); } G.tut?.('heavy'); return; }
    this.heavyCd = 0.7; this.slamFrom = this.pos.y; const t = this.soft; this.saved = this.keep(); this.go('slam'); if (t && t.pos.y < this.pos.y + 2) { a.subVectors(t.pos, this.pos); const T = Math.max(0.12, -a.y / 85); this.vel.set(clamp(a.x / T, -44, 44), -92, clamp(a.z / T, -44, 44)); } else { const f = this.dir(c); this.vel.set(f.x * 18 * this.mag, -92, f.z * 18 * this.mag); } G.snd.play('zip', 0.7);
  }
  slam(dt) {
    const H = G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.inv = Math.max(this.inv, 0.1); this.ghost(0.025, dt); if (this.vel.y > -80) this.vel.y = -85;
    let near = null; for (const q of G.enemies) if (q.alive && !q.hidden && q.pos.distanceTo(this.pos) < q.rad + 2.2) { near = q; break; }
    if (H.ground || near || this.t > 1.6) {
      const S = this.st, cm = this.comet ? 1.7 : 1; this.comet = false; this.slamHit = 0.75; const fall = clamp((this.slamFrom - this.pos.y) / 45, 0, 1.3), r = (7 + fall * 5) * (1 + 0.35 * S.slam), k = (1.5 + fall * 1.6) * (1 + 0.4 * S.slam) * this.power * cm; a.copy(this.pos).y -= this.h * 0.8;
      this.blast(a, r, S.dmg * k, this.color()); G.fx.ring(a, r * 0.6, C.white, 0.3); this.aftershock(a, r); G.fx.el.area(S, a, r * 0.95); if (S.el && S.te >= 3) { const q = this.acquire(14); if (q) this.fire1(S.w.base[(this.tk = (this.tk || 0) + 1) % S.w.base.length], q, S.dmg * this.power * k, true); } if (S.fire) this.ignite(a, 3); if (S.el) this.tr.lay(a, 2.8 + fall, 4.5 + 0.35 * S.te, S.dmg * this.power, true); G.shake = 0.6 + fall * 0.3; G.stop = 0.1; this.pup.poke(UP, -0.7); G.snd.play('big', 0.7); G.inp.buzz(110, 1); this.addStyle(0.12 + fall * 0.15, 'slam');
      this.carry(1.5, near ? 13 : 9); this.go('air'); this.wait = 0.1; if (near) this.pup.start('back'); this.touch(); G.tut?.('slam');
    }
  }
  addStyle(x, id) { const k = id === this.lastMove ? 0.45 : 1; this.lastMove = id; this.style = Math.min(6.99, this.style + x * k * (this.air > 0.5 ? 1.25 : 1)); G.stats.style = Math.max(G.stats.style, this.style); }
  gain(x) { if (this.driveT > 0) return; const was = this.run.drive; this.run.drive = Math.min(1, was + x * this.st.drive); if (was < 1 && this.run.drive >= 1) { G.ui.pop('Overdrive ready', 'gold'); G.snd.play('pick'); } }
  overdrive() { this.driveT = this.st.driveT; this.run.drive = 1; G.snd.play('drive'); G.slowmo(0.3, 0.45); G.fovKick = 1.2; G.shake = 0.5; G.fx.ring(this.pos, 16, C.gold, 0.7); this.blast(this.pos, 9, this.st.dmg * 1.5, C.gold); const M = S6(this.st); G.ui.pop(M ? M + '!' : 'Overdrive!', 'gold'); if (M) { this.asc = true; this.ascT = 0.5; this.tr.ascend(true); G.snd.play('nova', 0.7); G.slowmo(0.2, 0.6); } this.inv = 1; this.dashes = this.st.dashes; }
  hurt(dmg, from, heavy) {
    if (this.dead || G.state !== 'play') return false; if (this.caught(from)) return false; if (this.perf > 0 && this.inv > 0) { this.perfect(); return false; } if (this.inv > 0) return false; if (this.boost.shield > 0) { this.boost.shield--; this.inv = 0.8; G.fx.ring(this.pos, 7, C.frost, 0.4); G.snd.play('gate', 0.5); G.ui.pop('Shield took it', 'hero'); return false; }
    dmg *= this.st.hurt * (this.driveT > 0 ? 0.5 : 1); this.run.hp -= dmg; this.inv = 0.75; this.hurtT = 0.28; this.style = Math.max(0, this.style - 1.1); this.combo = 0; G.stats.hurt += dmg; this.pup.flash = 1; a.subVectors(this.pos, from).normalize(); this.pup.poke(a, -0.6); G.stage?.onHurt?.(); G.shake = Math.max(G.shake, 0.6); G.stop = 0.08; G.snd.play('hurt'); G.inp.buzz(120, 1); G.ui.hurt(); G.fx.burst(this.pos, C.red, 16, 16);
    a.subVectors(this.pos, from).setY(0).normalize(); if (['strike', 'zip'].includes(this.state) || heavy) { this.vel.set(a.x * 15, 9, a.z * 15); this.go('air'); this.target = null; this.chain = false; this.wait = 0.1; } else this.vel.addScaledVector(a, 5);
    if (this.run.hp <= 0 && G.diff.heal && !this.run.used) { this.run.used = true; this.run.hp = this.st.maxHp * 0.6; this.inv = 2.5; G.slowmo(0.2, 0.8); this.blast(this.pos, 16, this.st.dmg * 3, C.gold); G.snd.play('drive'); G.ui.pop('Second chance!', 'gold'); return true; }
    if (this.run.hp <= 0 && this.run.encore) { this.run.encore = 0; this.run.hp = this.st.maxHp * 0.7; this.inv = 3; this.dashes = this.st.dashes; this.lines = this.st.lines; G.slowmo(0.12, 1.1); this.blast(this.pos, 22, this.st.dmg * 5, C.white); G.fx.ring(this.pos, 30, C.gold, 0.9); G.fx.ring(this.pos, 18, C.white, 0.6); G.fx.burst(this.pos, C.white, 60, 30, { life: 1 }); G.snd.play('nova', 0.8); G.snd.play('drive', 1.2); G.fovKick = 1.4; G.ui.banner('Encore', 'You are back on your feet', '#ffffff'); return true; }
    if (this.run.hp <= 0) { this.run.hp = 0; this.dead = true; this.vel.set(a.x * 18, 16, a.z * 18); G.slowmo(0.2, 1.4); G.over(); } return true;
  }

  // ---------- looks ----------
  ghost(gap, dt) { this.gT = (this.gT || 0) - dt; if (this.gT > 0) return; this.gT = gap * 0.6; this.trail.push({ m: this.pup.snapshot(this.body(V())), t: 0.24 }); if (this.trail.length > 9) this.trail.shift(); }
  // A copy of her, standing somewhere else for a moment.
  shadeAt(at) { const o = this.body(V()), M = this.pup.m.map((m) => { const k = m.clone(); k.elements[12] += at.x - this.pos.x; k.elements[13] += at.y - this.pos.y; k.elements[14] += at.z - this.pos.z; return k; }); void o; this.trail.push({ m: M, t: 0.34, sh: true }); if (this.trail.length > 14) this.trail.shift(); }
  body(out) { if (this.state === 'wall') return out.copy(this.pos).addScaledVector(this.wn, -this.r + LEG * this.pup.scale); return out.copy(this.pos).setY(this.pos.y - this.h + LEG * this.pup.scale); }
  pose(dt) {
    const p = this.pup, gnd = (this.state === 'ground' && hlen(this.vel) < 3.5) || (['strike', 'swipe', 'power'].includes(this.state) && !this.airS && this.pos.y - this.h - G.city.floor(this.pos.x, this.pos.z, this.pos.y) < 0.35); p.floor = gnd ? G.city.floor(this.pos.x, this.pos.z, this.pos.y) : null; this.poseIn(dt); }
  steerW(m, u, t) { const p = this.pup; if (!this.st.w.look?.parts) return; if (t) a.subVectors(t.pos, p.hand).normalize(); else a.copy(this.atk); if (a.lengthSq() < 0.5) a.copy(this.face); m.g = STYLE[this.st.w.id].grow * (this.fin && t ? 1.15 : 1); guide(p, m, u, a); }
  poseIn(dt) {
    if (this.pup.wg) this.pup.wg.on = 0; const p = this.pup, v = this.vel, hs = hlen(v), S = this.state; e.copy(UP); if (hs > 2) this.face.set(v.x / hs, 0, v.z / hs); d.copy(this.face); let k = 12; this.landT = (this.landT || 0) - dt;
    // lean into every change of direction
    const L = this.lean ||= V(), O = this.lv ||= V(); if (dt > 0) { a.subVectors(v, O).setY(0).multiplyScalar(0.0105 / Math.max(dt, 0.004)); if (a.length() > 0.62) a.setLength(0.62); dampV(L, a, 5.5, dt); O.copy(v); }
    switch (S) {
      case 'ground': if (p.trick) { p.air(dt); k = 20; break; } p.settle(dt); if (this.landT > 0) p.set(POSES.land, 26); else if (hs > 2.5) p.run(hs, dt); else p.sway(dt); e.add(L).normalize(); break;
      case 'wall': p.settle(dt, 9); p.run(v.length(), dt, true); if (v.lengthSq() > 4) d.copy(v).normalize(); else d.copy(UP); e.copy(this.wn).addScaledVector(UP, 0.28 * (1 - Math.abs(d.y))).normalize(); k = 13; break;
      case 'swing': { p.settle(dt, 7); const s = this.lastSide > 0; a.subVectors(this.sw.A, this.pos).normalize(); const u = clamp((Math.atan2(v.y, hs) + 0.85) / 1.75, 0, 1), P = POSES; if (this.t < 0.13) p.set(p.mirrored(P.cast, !s), 30); else { const q = p.tmp, A = u < 0.4 ? P.sw0 : u < 0.74 ? P.sw1 : P.sw2, B = u < 0.4 ? P.sw1 : u < 0.74 ? P.sw2 : P.sw3, w0 = u < 0.4 ? u / 0.4 : u < 0.74 ? (u - 0.4) / 0.34 : (u - 0.74) / 0.26; for (let i = 0; i < q.length; i++) q[i] = A[i] + (B[i] - A[i]) * w0; q[4] += Math.sin(this.t * 5) * 0.12; p.set(p.mirrored(q, !s), 12); } e.copy(a).lerp(UP, 0.08).addScaledVector(L, 0.8).normalize(); d.copy(v).addScaledVector(e, -v.dot(e)); if (d.lengthSq() < 4) d.copy(this.face); d.normalize(); k = 9; break; }
      case 'grind': p.settle(dt); p.set(POSES.rail, 14); e.add(L).normalize(); k = 16; break;
      case 'dodging': { const u = clamp(this.t / 0.44, 0, 1); p.trick = null; p.set(u < 0.75 ? POSES.swirl : POSES.fallA, 26); p.tw = this.dodgeS * Math.PI * 4 * (1 - (1 - u) ** 2.2); p.flip = 0; p.spin = 0; k = 14; break; }
      case 'blitz': p.settle(dt, 20); p.set(this.bz % 2 ? POSES.lunge : POSES.zip, 44); p.tw = (this.t / 0.24) * Math.PI * 4; d.copy(this.dashD); k = 40; break;
      case 'dashing': p.settle(dt, 6); p.set(POSES.dash, 34); { const q = clamp(this.t / this.dashMax, 0, 1); p.tw = this.st.heft > 0.4 ? 0 : (this.st.heft < -0.4 ? 3 : 2) * Math.PI * (1 - (1 - q) ** 1.6) * (this.lastSide || 1); if (this.st.heft > 0.4) p.set(POSES.lunge, 34); } d.copy(this.dashD); if (Math.abs(this.dashD.y) > 0.5) { d.copy(this.dashD); e.copy(this.wn); } k = 26; break;
      case 'zip': p.settle(dt, 20); p.set(this.zk ? POSES.zipK : POSES.zip, 34); d.copy(this.atk); if (Math.abs(d.y) > 0.95) e.copy(this.face); k = 24; break;
      case 'strike': p.trick = null; p.attack(this.move, this.t / this.dur); this.steerW(this.move, this.t / this.dur, this.target); d.copy(this.atk); k = 24; if (this.airS && this.target) { p.adrift(dt); d.subVectors(this.target.pos, this.pos).normalize(); a.crossVectors(UP, d).normalize(); e.addScaledVector(a, this.aR * 0.75 * Math.cos((this.t / this.dur) * 2.4)).addScaledVector(L, 0.8).normalize(); k = 17; } break;
      case 'swipe': p.trick = null; p.attack(this.swipeM, this.t / 0.24); this.steerW(this.swipeM, this.t / 0.24, null); d.copy(this.atk); if (this.swA) p.adrift(dt, 0.7); k = 22; break;
      case 'pull': { p.settle(dt, 9); if (this.cr) { p.set(p.mirrored(POSES.whip, this.cr.s < 0), 20); e.addScaledVector(a.set(v.z, 0, -v.x).normalize(), this.cr.s * -0.9).normalize(); } else p.set(this.t < 0.13 ? POSES.pull : POSES.yank, this.t < 0.13 ? 34 : 24); d.copy(v).normalize(); if (Math.abs(d.y) > 0.9) d.copy(this.face); k = 18; break; }
      case 'power': k = this.powerPose(dt, d, e) || 20; break;
      case 'slam': p.settle(dt); p.set(SLAM, 26); break;
      default:
        if (this.hurtT > 0) { p.settle(dt, 8); p.set(POSES.hurt, 24); break; } e.addScaledVector(L, 1.2).normalize(); k = 8;
        if (this.glide) { p.settle(dt, 7); p.set(POSES.glide, 11); d.y = 0; k = 7; break; }
        if (p.air(dt)) { this.still = 0; break; } this.still = (this.still || 0) + dt;
        if (v.y < -33) { this.roll = (this.roll || 0) + dt; p.set(POSES.dive, 9); p.tw = Math.sin(this.roll * 2.2) * 0.7; p.flip *= Math.exp(-8 * dt); } else { this.roll = 0; p.settle(dt, 8); p.flail(dt); if (this.still > 0.55 && v.y > -28) { this.lastSide = pick([-1, 1]); this.flourish(false, this.still > 5); } }
    }
    p.aim(d, e, k, dt); p.step(dt); if (dt > 0) shape(this, p.gel, dt); p.eye = G.cam.pos; p.gel.lite = this.state === 'air' || this.state === 'swing' ? this.st.mv.grav * 0.8 : this.st.mv.grav;
  }
  effects(dt) {
    const s = this.vel.length(), fx = G.fx, P = this.pos; if (s > 27 && Math.random() < (s - 24) * dt * 1.1 && !G.low) { a.copy(this.vel).multiplyScalar(1 / s); b.copy(G.cam.pos).addScaledVector(a, rand(14, 34)).add(c.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(9)); fx.spark(b, a.multiplyScalar(-26), C.white, 0.24, 0.02, 0.5, 0.07); }
    const B = this.boost, st = this.st, st0 = 0; if (dt > 0) fx.el.aura(this, dt); void st; void st0;
    if (B.rage > 0 && Math.random() < dt * 70) fx.spark(a.copy(P).add(c.set(rand(-0.8, 0.8), rand(-1.2, 1), rand(-0.8, 0.8))), c.set(0, 7, 0), C.red, 0.4, 0.17, 2); if (B.haste > 0 && Math.random() < dt * 70) fx.spark(a.copy(P).add(c.set(rand(-0.8, 0.8), rand(-1.2, 1), rand(-0.8, 0.8))), c.copy(this.vel).multiplyScalar(0.1), C.green, 0.45, 0.13, 2);
    if (this.glide) for (const h of [this.pup.hand, this.pup.handL]) if (Math.random() < dt * 70) fx.spark(h, c.set(rand(-2, 2), -14, rand(-2, 2)), C.hero, 0.3, 0.13, 3);
    if (this.driveT > 0 && Math.random() < dt * 60) { a.copy(P).add(c.set(rand(-1, 1), rand(-1, 1), rand(-1, 1))); fx.spark(a, c.set(0, 6, 0), C.gold, 0.4, 0.12, 2); } if (this.relT < 0.35 && this.sling && Math.random() < dt * 90) fx.spark(P, c.copy(this.vel).multiplyScalar(0.2), C.gold, 0.4, 0.12, 2);
  }
  // Ribbons that follow her weapon, hands and feet. Every level adds more, and makes them wider and longer.
  trails(p, bp) {
    const S = this.st, F = G.fx.mt.trails, el = S.el, te = S.te, tw = S.tw, v = this.vel.length(), act = ['strike', 'swipe', 'power', 'zip', 'blitz', 'slam', 'dashing'].includes(this.state), go = act || v > 24, L = p.bases || [], w = 0.055 + 0.012 * tw + 0.011 * te, life = (0.15 + 0.022 * tw + 0.026 * te) * (act ? 0.75 : 1.15), k = act ? 0.75 : clamp((v - 22) / 18, 0, 0.75); if (!go || this.dead) return;
    if (p.wg?.on > 0.2) return; if (L[0]) F.feed(0, L[0].tip, el, w, life, k); if (L[1]) F.feed(1, L[1].tip, el, w, life, k); else if (tw >= 3 && L[0]) F.feed(1, a.set(0, L[0].y0, 0).applyMatrix4(L[0].m), el, w * 0.7, life * 0.8, k * 0.8);
    if (act && this.state !== 'dashing' && this.state !== 'zip') return; if (el && te >= 2) F.feed(2, p.footR, el, w * 0.75, life, k * 0.8); if (el && te >= 3) F.feed(3, p.footL, el, w * 0.75, life, k * 0.8); if (el && te >= 4) F.feed(4, p.chest, el, w * 1.1, life, k * 0.38);
    if (el && te >= 6) for (let i = 0; i < 2; i++) { const g = G.time * 6 + i * 3.1416; a.copy(this.vel).normalize(); b.crossVectors(a, UP); if (b.lengthSq() < 0.05) b.set(1, 0, 0); b.normalize(); c.crossVectors(b, a); d.copy(bp).addScaledVector(b, Math.cos(g) * 1.35).addScaledVector(c, Math.sin(g) * 1.35); F.feed(5 + i, d, S.els[i % S.els.length], w * 0.7, life, k * 0.6); }
  }
  draw(B, dt) {
    const p = this.pup, bp = this.body(w), dr = this.driveT > 0 && !this.asc, col = dr ? C.gold : C.hero; p.look.out = dr ? GOLD : BLUE; p.look.glow = dr ? GLG : GLB; SKIN(this, p, dt); if (this.hurtT > -0.47 && this.hurtT < 0.2) p.flash = 0.35 + 0.35 * Math.sin(G.real * 40);
    for (let i = this.trail.length - 1; i >= 0; i--) { const g = this.trail[i]; g.t -= dt; if (g.t <= 0) { this.trail.splice(i, 1); continue; } B.bodies.add('hero', g.m, { a: p.look.col, b: p.look.col2, glow: p.look.glow, rim: g.sh ? [1.1, 0.35, 1.6] : dr ? GOLD : this.st.el ? [p.look.uGlow[0], p.look.uGlow[1], p.look.uGlow[2], 0.8] : BLUE, fade: g.sh ? Math.min(0.95, g.t * 5) : (g.t / 0.24) ** 1.5 * 0.55, ghost: true }); }
    p.away = this.away; if (this.state !== 'strike' || this.t / this.dur > 0.62) p.lashTo = this.state === 'power' && this.pw?.k === 'reel' && this.pw.L?.[0] ? this.pw.L[0].pos : null; p.draw(B, bp); if (!this.st.w.look?.parts) { const L = p.bases ||= []; L.length = 2; [p.hand, p.handL].forEach((h, i) => { const o = L[i] ||= { m: new THREE.Matrix4(), tip: V() }, m = p.m[i ? 5 : 8]; o.m.copy(m); o.m.setPosition(h); const s = 1 / (o.m.getMaxScaleOnAxis() || 1) * p.scale; o.m.scale(a.set(s, s, s)); o.y0 = -0.16; o.y1 = 0.2; o.r = 0.12 + 0.05 * (this.st.w.fist || 1); o.tip.copy(h); }); } if (G.state !== 'title') { dress(this, B); this.trails(p, bp); halo(this, B, bp, dt); footing(this, dt); } b.copy(this.vel); if (b.lengthSq() < 9) b.copy(this.face); b.normalize().negate(); G.fx.cloth(p.neck, this.vel, b, dt, false);
    if (this.state === 'swing') { const s = this.sw, h = this.lastSide > 0 ? p.handL : p.hand; void h; G.fx.glow(s.vis, 2.2, this.win ? C.gold : C.hero, 0.8); }
    { const f = G.city.floor(this.pos.x, this.pos.z, this.pos.y), y = this.pos.y - this.h - f, k = clamp(1 - y / 5, 0, 1), c0 = p.look.uGlow; if (k > 0.02) G.fx.floorGlow(this.pos.x, this.pos.z, 2.6 + y * 0.4, 2.6 + y * 0.4, 0, c0[0], c0[1], c0[2], 0.2 * k, f + 0.075); }
    this.drawPowers(B, dt); this.drawSense(p); this.drawMark(); G.fx.lamp(bp, this.boost.rage > 0 ? C.red : dr ? C.gold : C.hero, dr || this.boost.rage > 0 ? 1.6 : 0.5, dr ? 13 : 9);
    if (this.state === 'pull') for (const s of this.cr ? [0] : [0, 1]) { const h = this.cr ? (this.cr.s > 0 ? p.handL : p.hand) : s ? p.hand : p.handL, q = this.pA[s]; if (this.t < 0.24) { void h; G.fx.glow(q, 1.6, C.hero, 0.8); } }
    if (dr) G.fx.glow(bp, 2.6, col, 0.22); if (this.boost.rage > 0) G.fx.glow(bp, 3, C.red, 0.3); if (this.boost.shield > 0) { G.fx.glow(bp, 2.1, C.frost, 0.8, 2); G.fx.glow(bp, 2.6, C.frost, 0.16); }
    if (this.state === 'dashing' && this.guide?.alive) G.fx.glow(this.guide.pos, (this.guide.rad || 1) * 2.4, C.hero, 0.9, 1, true, 0.03);
    // an arrow beside you that always points at the nearest enemy
    let n = null, nd = 1e9; for (const q of G.enemies) if (q.alive && !q.hidden && q.type !== 'dummy') { const D = q.pos.distanceTo(this.pos) * (q.target ? 0.3 : 1); if (D < nd) { nd = D; n = q; } }
    if (n && !this.dead) { a.subVectors(n.pos, this.pos); const far = a.length(), al = clamp((far - 12) / 10, 0, 1); if (al > 0) { a.normalize(); b.crossVectors(a, UP).normalize(); const t = c.copy(bp).addScaledVector(a, 3.3), A1 = d.copy(t).addScaledVector(a, -0.62).addScaledVector(b, 0.5); G.fx.line(t, A1, 0.1, C.red, al); G.fx.line(t, e.copy(A1).addScaledVector(b, -1), 0.1, C.red, al); } }
  }
}
// A mastered element turns Overdrive into something of its own.
const S6 = (S) => S.masters.map((k) => MASTER[k][0]).join(' and ');
const EC = { gravity: C.grav, sound: C.sound, shadow: C.shade, time: C.time, plant: C.leaf, poison: C.tox, wind: C.wind, water: C.water, metal: C.steel, earth: C.earth, fire: C.fire, volt: C.volt, frost: C.frost, plasma: C.plasma, steam: C.steam, glass: C.glass };
const VOLT0 = HOT.volt.toArray();
const BLUE = rgb(0x38c8ff, 0.9), GOLD = rgb(0xffb93f, 1.4), GLB = rgb(0x3fe4ff), GLG = rgb(0xffc23f);
