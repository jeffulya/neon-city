// The hero: running, wall-running, swinging, dashing, and every attack.
import { V, G, clamp, damp, dampV, hlen, rand, pick } from './util.js';
import { Puppet, POSES, MOVES, FINISH, LAUNCH, SLAM, rgb, LEG } from './puppets.js';
import { C } from './fx.js';
import { stats } from './upgrades.js';

const UP = V(0, 1, 0), a = V(), b = V(), c = V(), d = V(), e = V(), w = V();
const GRAV = 38, METHOD = { air: 'air_', strike: 'strikeState' };
export const LOOK = () => ({ body: 'hero', scale: 1.34, col: rgb(0xdfe8ff), col2: rgb(0x141a3a), glow: rgb(0x3fe4ff), out: rgb(0x38c8ff, 0.9), add: 0.012 });

export class Player {
  constructor(run) {
    this.run = run; this.pos = V(0, 3, 0); this.vel = V(); this.r = 0.7; this.h = 1.25; this.hit = {}; this.pup = new Puppet(LOOK()); this.wish = V(); this.face = V(0, 0, 1);
    this.sw = { A: V(), vis: V(), L: 20, t: 0 }; this.wn = V(); this.dashD = V(); this.atk = V(0, 0, 1); this.trail = []; this.refresh(); this.spawn(V(0, 3, 0));
  }
  refresh() { this.st = stats(this.run); const l = this.st.w.look; this.pup.look.weapon = l ? { ...l, len: l.len + this.st.len * 0.28, wide: l.wide * (1 + this.st.len * 0.12), col: this.st.fire ? rgb(0xff8a3a, 0.9) : this.st.frost ? rgb(0xaef4ff, 0.9) : this.st.volt ? rgb(0x9fb8ff, 0.9) : rgb(0xd6fbff, 0.85) } : null; this.run.hp = Math.min(this.run.hp, this.st.maxHp); }
  spawn(p, face) {
    this.pos.copy(p); this.vel.set(0, 0, 0); if (face) this.face.copy(face); this.state = 'air'; this.t = 0; this.lines = this.st.lines; this.dashes = this.st.dashes; this.hops = this.st.hops; this.dashT = 0; this.dashCd = 0; this.inv = 0; this.perf = 0; this.buf = {}; this.target = null; this.soft = null; this.ci = 0; this.saved = 0; this.wait = 0; this.heavyCd = 0; this.coy = 0; this.relT = 9; this.sling = false; this.airSw = 0; this.counterT = 0; this.style = 0; this.combo = 0; this.comboT = 0; this.maxCombo = 0; this.lastMove = ''; this.stepT = 0; this.dead = false; this.hurtT = -9; this.driveT = 0; this.trail.length = 0; this.air = 0;
  }
  get speedK() { return this.driveT > 0 ? 1.28 : 1; }

  // ---------- main update ----------
  update(dt, inp) {
    const S = this.st, P = this.pos, vel = this.vel; if (this.dead) { vel.y -= GRAV * dt; vel.x *= 0.98; vel.z *= 0.98; G.city.move(P, vel, this.r, this.h, dt, this.hit); this.pup.set(POSES.hurt, 10); this.pose(dt); return; }
    // buffered buttons, so an early press still counts
    for (const k of ['jump', 'attack', 'heavy', 'dash', 'swing']) { if (inp.take(k)) this.buf[k] = k === 'attack' ? 0.28 : 0.16; else if (this.buf[k] > 0) this.buf[k] -= dt; }
    const cf = G.cam.flat(a), cr = b.set(-cf.z, 0, cf.x); this.wish.set(0, 0, 0).addScaledVector(cf, inp.my).addScaledVector(cr, inp.mx); this.mag = Math.min(1, this.wish.length()); if (this.mag > 0.01) this.wish.normalize();
    this.held = inp.hold.swing; this.heldJ = inp.hold.jump; this.heldA = inp.hold.attack;
    this.t += dt; this.relT += dt; this.heavyCd -= dt; this.inv -= dt; this.hurtT -= dt; this.counterT -= dt; this.wait -= dt; this.perf -= dt;
    if (this.dashes < S.dashes) { this.dashCd -= dt; if (this.dashCd <= 0) { this.dashes++; this.dashCd = S.dashCd; } }
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; this.style = Math.max(0, this.style - dt * (0.05 + this.style * 0.028));
    if (this.driveT > 0) { this.driveT -= dt; this.run.drive = Math.max(0, this.driveT / S.driveT); this.lines = S.lines; if (this.driveT <= 0) this.run.drive = 0; }
    if (inp.take('drive') && this.run.drive >= 1 && this.driveT <= 0) this.overdrive();
    if ((this.scanT = (this.scanT || 0) - dt) <= 0) { this.scanT = 0.06; this.soft = this.acquire(); }

    if (this.buf.jump > 0 && ['strike', 'swipe', 'zip', 'dashing'].includes(this.state)) { const s = clamp(this.saved, S.run, 60), f = this.dir(c); vel.set(f.x * s, 0, f.z * s); this.target = null; this.chain = false; this.jump(23); }
    if (this.buf.dash > 0 && this.dashes > 0) this.dash();
    else if (this.buf.heavy > 0 && this.heavyCd <= 0) this.heavy();
    else if (this.buf.attack > 0 && !['zip', 'strike', 'slam', 'swipe'].includes(this.state)) this.attack();

    this[METHOD[this.state] || this.state](dt);
    if (this.state !== 'air' && this.state !== 'swing') this.air = Math.max(0, this.air - dt); else this.air += dt;
    this.pose(dt); this.effects(dt);
    if (P.y < -20) P.y = 5;
  }
  go(s) { this.state = s; this.t = 0; }
  touch() { this.airSw = 0; this.lines = this.st.lines; this.hops = this.st.hops; }
  steer(rate, dt) { // turn horizontal velocity toward the stick without losing speed
    if (this.mag < 0.1) return; const s = hlen(this.vel); if (s < 0.5) return; const v = this.vel, k = 1 - Math.exp(-rate * dt); let x = v.x / s + (this.wish.x - v.x / s) * k, z = v.z / s + (this.wish.z - v.z / s) * k; const l = Math.hypot(x, z) || 1; v.x = (x / l) * s; v.z = (z / l) * s;
  }

  ground(dt) {
    const v = this.vel, S = this.st, top = S.run * this.speedK * (this.mag > 0.1 ? 0.45 + 0.55 * this.mag : 0), s = hlen(v);
    if (this.mag > 0.1) { const dot = s > 1 ? (v.x * this.wish.x + v.z * this.wish.z) / s : 1; if (dot < -0.5) { v.x *= Math.exp(-9 * dt); v.z *= Math.exp(-9 * dt); v.x += this.wish.x * 90 * dt; v.z += this.wish.z * 90 * dt; } else { this.steer(11, dt); const n = s < top ? Math.min(top, s + 85 * dt) : damp(s, top, 0.75, dt); if (s < 1) { v.x = this.wish.x * n; v.z = this.wish.z * n; } else { const q = hlen(v); v.x *= n / q; v.z *= n / q; } } }
    else { v.x *= Math.exp(-3.6 * dt); v.z *= Math.exp(-3.6 * dt); }
    v.y = -6; const H = G.city.move(this.pos, v, this.r, this.h, dt, this.hit); this.touch();
    if (H.wall && this.mag > 0.1 && this.wish.x * H.nx + this.wish.z * H.nz < -0.3) { this.onWall(H, Math.max(s, S.run)); return; }
    if (!H.ground) { v.y = 0; this.coy = 0.1; this.go('air'); }
    if (this.buf.jump > 0) this.jump(); else if (this.buf.swing > 0) { this.buf.swing = 0; this.jump(16); this.wait = 0.08; }
    if ((this.stepT -= dt * hlen(v)) < 0 && hlen(v) > 6) { this.stepT = 7; G.snd.play('step'); if (hlen(v) > 30) { a.copy(this.pos).y -= this.h; G.fx.burst(a, C.hero, 2, 5, { life: 0.3, size: 0.09 }); } }
  }
  jump(power = 24, trick) { this.buf.jump = 0; this.vel.y = power; this.coy = 0; this.go('air'); this.wait = 0.17; this.jumpT = 0; this.pup.start(trick || 'leap', Math.random() < 0.5 ? 1 : -1); G.snd.play('jump'); a.copy(this.pos).y -= this.h; G.fx.ring(a, 2.6, C.hero, 0.28); G.tut?.('jump'); }

  air_(dt) {
    const v = this.vel, S = this.st; this.coy -= dt; v.y -= (v.y > 0 ? (this.heldJ || this.held ? GRAV * 0.88 : GRAV * 1.3) : GRAV) * dt; if (this.pos.y > G.city.maxH + 25) v.y -= 40 * dt; if (v.y < -62) v.y = -62;
    if (this.mag > 0.1) { const s = hlen(v), cap = Math.max(s, S.run * this.speedK); v.x += this.wish.x * 46 * this.mag * dt; v.z += this.wish.z * 46 * this.mag * dt; const n = hlen(v); if (n > cap) { v.x *= cap / n; v.z *= cap / n; } this.steer(1.6, dt); }
    const H = G.city.move(this.pos, v, this.r, this.h, dt, this.hit);
    if (H.ground) { this.land(); return; }
    if (H.wall && (this.held || this.mag > 0.1 ? this.wish.x * H.nx + this.wish.z * H.nz < 0.35 : H.impact > 14)) { this.onWall(H, Math.max(H.impact, hlen(v), S.run)); return; }
    if (this.buf.jump > 0) { if (this.coy > 0) { this.jump(); return; } if (this.hops > 0) { this.hops--; this.jump(23, pick(['front', 'cork', 'barrel'])); return; } }
    if (this.buf.swing > 0 && this.wait <= 0 && this.lines > 0 && this.canAnchor()) { this.buf.swing = 0; this.startSwing(); return; }
    if (this.held && this.wait <= 0 && this.lines > 0 && v.y < clamp(5 - (this.pos.y - 18) * 0.7, -36, 5) && this.canAnchor()) this.startSwing();
  }
  land() { this.landT = 0.2; if (this.air > 0.5 && hlen(this.vel) > 24) this.pup.start('roll'); else this.pup.trick = null; if (this.air > 0.8) { a.copy(this.pos).y -= this.h; G.fx.ring(a, 3, C.hero, 0.3); G.fx.burst(a, C.hero, 6, 9, { life: 0.3 }); G.shake = Math.max(G.shake, 0.12); } this.touch(); this.go('ground'); }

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
    a.subVectors(this.cand, P); const hi = clamp((P.y - 26) / 45, 0, 1), fw = clamp(a.x * f.x + a.z * f.z, 17, 30), lat = clamp(-a.x * f.z + a.z * f.x, -40, 40) * 0.22, up = clamp(Math.min(a.y, 30 - 19 * hi), 10, 32); // the pull point is pulled toward your path so swings carry you forward
    w.A.set(P.x + f.x * fw - f.z * lat, P.y + up, P.z + f.z * fw + f.x * lat); let fl = 0; for (const k of [0, 12, 26]) fl = Math.max(fl, G.city.floor(P.x + f.x * k, P.z + f.z * k, P.y));
    w.L = P.distanceTo(w.A); w.goal = clamp(Math.min(w.L * (0.96 + 0.1 * hi), w.A.y - fl - 3.6), 8, 60);
    const s = hlen(v), min = this.st.swing * 0.62 * this.speedK; if (s < min) { const k = Math.max(s, min); v.x = v.x * 0.4 + f.x * k * 0.8; v.z = v.z * 0.4 + f.z * k * 0.8; } if (v.y < -46) v.y = -46;
    this.go('swing'); G.snd.play('line'); G.inp.buzz(25, 0.2); G.fx.burst(w.vis, C.hero, 7, 9, { life: 0.3 }); G.tut?.('swing');
  }
  swing(dt) {
    const w = this.sw, P = this.pos, v = this.vel, S = this.st, top = S.swing * this.speedK; w.L = Math.max(w.goal, w.L - 34 * dt);
    v.y -= GRAV * 0.92 * dt; this.steer(2.1, dt); const s0 = v.length(); if (s0 < top) v.multiplyScalar(1 + ((v.y < 0 ? 34 : 24) * dt) / Math.max(s0, 12)); else if (s0 > top * 1.35) v.multiplyScalar(1 - 0.5 * dt);
    a.subVectors(P, w.A); const dist = a.length(); if (dist > w.L) { a.multiplyScalar(1 / dist); const out = v.dot(a); if (out > 0) { const s = v.length(); v.addScaledVector(a, -out); const n = v.length(); if (n > 1) v.multiplyScalar((s * 0.997) / n); } b.copy(w.A).addScaledVector(a, w.L).sub(P); const m = b.length(), mx = 40 * dt; if (m > mx) b.multiplyScalar(mx / m); v.addScaledVector(b, 1 / Math.max(dt, 0.004) * 0.12); P.add(b.multiplyScalar(0.88)); }
    const H = G.city.move(P, v, this.r, this.h, dt, this.hit);
    if (H.wall) { this.onWall(H, Math.max(H.impact, v.length())); return; } if (H.ground && this.t > 0.12) { this.land(); return; }
    if (this.buf.dash > 0) return;
    const el = Math.atan2(v.y, hlen(v)); this.win = el > 0.36 && el <= 0.95; // sweet spot: about 20 to 55 degrees upward
    if (this.buf.jump > 0) { this.buf.jump = 0; this.release(this.win); v.y = Math.max(v.y + 8, 22); return; }
    if (!this.held) { this.release(this.win); return; }
    if ((P.y > w.A.y - w.L * 0.3 && v.y > 0) || el > 0.92 || this.t > 2.6) this.release(false, true);
  }
  release(perfect, auto) {
    const v = this.vel, s = v.length(); this.go('air'); this.wait = auto ? 0.2 : 0.06; this.relT = 0; this.win = false; this.pup.start(pick(perfect ? ['cork', 'double', 'gainer'] : ['swan', 'barrel', 'back', 'gainer', 'front']), this.lastSide || 1);
    if (perfect) { v.multiplyScalar(Math.min(1.16, (s + 9) / s)); v.y += 7; if (this.lines < this.st.lines) this.lines++; this.sling = true; this.addStyle(0.18, 'sling'); G.snd.play('perfect'); G.fovKick = 1; G.inp.buzz(50, 0.4); a.copy(v).normalize(); G.fx.ring(this.pos, 5, C.gold, 0.4, a); G.fx.burst(this.pos, C.gold, 14, 14, { dir: a, bias: -0.7 }); G.ui.pop('Perfect release', 'gold'); G.tut?.('perfect'); } else { if (auto) { v.y *= 0.82; const h = hlen(v) || 1; v.x *= 1 + 3 / h; v.z *= 1 + 3 / h; } else v.y += 2; G.snd.play('release'); }
  }

  // ---------- walls ----------
  onWall(H, speed) { this.wn.set(H.nx, 0, H.nz); if (H.wall.kind === 9) { if (this.state === 'dashing') this.dashD.copy(this.wn); this.vel.addScaledVector(this.wn, 6); this.pushOff(1.3); this.touch(); return; } this.wb = H.wall; this.ws = clamp(speed, this.st.run, this.st.swing * 1.15); this.go('wall'); this.touch(); this.vel.y = Math.max(this.vel.y, 0); G.snd.play('step'); a.copy(this.pos).addScaledVector(this.wn, -this.r); G.fx.ring(a, 2.6, C.hero, 0.28, this.wn); this.pup.trick = null; G.tut?.('wall'); }
  wall(dt) {
    const v = this.vel, n = this.wn, P = this.pos, S = this.st, top = S.run * 1.1 * this.speedK; this.ws = damp(this.ws, top, 0.8, dt);
    const into = this.mag > 0.1 ? -(this.wish.x * n.x + this.wish.z * n.z) : 0; c.copy(this.wish).addScaledVector(n, into); if (this.mag < 0.1) c.set(0, 0, 0);
    if (into < -0.45 && this.t > 0.12) { this.pushOff(0.75); return; }
    let up = Math.max(0, into); if (this.mag > 0.1 && into < 0.35) up = 0.12; d.set(c.x, up, c.z);
    if (this.mag < 0.1) { d.set(0, this.held ? 1 : 0, 0); if (!this.held) { v.x = v.z = 0; v.y = damp(v.y, -14, 4, dt); d.set(0, 0, 0); } }
    if (d.lengthSq() > 0) { d.normalize().multiplyScalar(this.ws); dampV(v, d, 13, dt); }
    v.addScaledVector(n, -v.dot(n)); const H = G.city.move(P, v, this.r, this.h, dt, this.hit);
    if (H.wall && (H.nx !== n.x || H.nz !== n.z)) { this.wn.set(H.nx, 0, H.nz); this.wb = H.wall; return; }
    const q = G.city.hit(P.x - this.r - 0.3, P.y - this.h, P.z - this.r - 0.3, P.x + this.r + 0.3, P.y + this.h * 0.2, P.z + this.r + 0.3);
    if (this.buf.jump > 0 || this.buf.swing > 0) { this.buf.swing = 0; this.pushOff(1); return; }
    if (!q) { const over = v.y > 4 && this.wb && P.y > this.wb.y1 - 0.8; if (over) { v.y = Math.max(13, v.y * 0.45); v.addScaledVector(n, -Math.max(16, this.ws * 0.75)); G.fx.burst(P, C.hero, 6, 10, { life: 0.3 }); G.snd.play('whoosh'); this.pup.start('vault'); } else v.y += 4; this.go('air'); this.wait = 0.12; return; }
    if (H.ground && v.y <= 0.1 && into < 0.3) { this.go('ground'); return; }
    if ((this.stepT -= dt * v.length()) < 0) { this.stepT = 7; G.snd.play('step'); a.copy(P).addScaledVector(n, -0.6); G.fx.burst(a, C.hero, 2, 5, { life: 0.25, size: 0.08 }); }
  }
  pushOff(k) { this.buf.jump = 0; const v = this.vel; c.copy(v).setY(0); v.copy(c).multiplyScalar(0.85).addScaledVector(this.wn, 17 * k); if (this.mag > 0.1) { v.x += this.wish.x * 10; v.z += this.wish.z * 10; } v.y = 18; this.go('air'); this.wait = 0.16; this.pup.start('cork', Math.random() < 0.5 ? 1 : -1); G.snd.play('jump'); a.copy(this.pos).addScaledVector(this.wn, -this.r); G.fx.ring(a, 3, C.hero, 0.3, this.wn); }

  // ---------- dash and perfect dodge ----------
  dash() {
    this.buf.dash = 0; this.dashes--; if (this.dashCd <= 0) this.dashCd = this.st.dashCd; const f = this.dir(c); if (this.mag < 0.1 && this.state === 'strike') f.multiplyScalar(-1);
    this.saved = clamp(Math.max(hlen(this.vel), this.saved * 0.8), this.st.run, 66); this.dashD.copy(f); if (this.state === 'wall') { this.dashD.copy(this.vel); if (this.dashD.lengthSq() < 9) this.dashD.copy(this.wn); this.dashD.normalize(); }
    this.go('dashing'); this.inv = Math.max(this.inv, 0.32); this.perf = 0.3; this.wasPerf = false; G.snd.play('dash'); G.fovKick = Math.max(G.fovKick, 0.5); G.fx.ring(this.pos, 3, C.hero, 0.25, this.dashD); G.tut?.('dash');
    for (const q of G.enemies) if (q.threat > 0 && q.threat < 0.3 && q.pos.distanceTo(this.pos) < 12 + (q.rad || 0)) { this.perfect(); break; }
    if (!this.wasPerf) for (const o of G.orbs) if (!o.mine && o.pos.distanceTo(this.pos) < 7) { this.perfect(); break; }
  }
  perfect() { if (this.wasPerf) return; this.wasPerf = true; G.slowmo(0.22, 0.75); this.counterT = 2; this.dashes = Math.min(this.st.dashes, this.dashes + 1); this.inv = 0.7; this.addStyle(0.35, 'dodge'); this.gain(0.08); G.snd.play('dodge'); G.fx.ring(this.pos, 9, C.violet, 0.6); G.ui.pop('Perfect dodge', 'violet'); G.inp.buzz(80, 0.5); if (this.st.counter) this.blast(this.pos, 7 + 2 * this.st.counter, this.st.dmg * (1 + this.st.counter), C.violet); G.stats.dodges++; }
  dashing(dt) {
    const sp = Math.max(58, this.saved + 16) * this.speedK; this.vel.copy(this.dashD).multiplyScalar(sp); const H = G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.ghost(0.035, dt);
    if (H.wall) { this.onWall(H, this.saved + 8); return; }
    if (this.buf.attack > 0 && this.t > 0.05) { this.attack(); return; }
    if (this.t > 0.19) { this.vel.copy(this.dashD).multiplyScalar(this.saved + 6); if (H.ground) this.go('ground'); else { this.vel.y = Math.max(this.vel.y, 3); this.go('air'); this.wait = 0; } }
  }

  // ---------- fighting ----------
  acquire(range = this.st.range, not) {
    const f = this.dir(c), P = this.pos; let best = null, bs = 1e9;
    for (const q of G.enemies) {
      if (!q.alive || q.hidden || q === not) continue; const dx = q.pos.x - P.x, dy = q.pos.y - P.y, dz = q.pos.z - P.z, D = Math.sqrt(dx * dx + dy * dy + dz * dz) - q.rad; if (D > (q.boss ? range * 1.5 : range)) continue;
      const hz = Math.hypot(dx, dz) || 1, dot = hz < 2 ? 0.7 : (dx * f.x + dz * f.z) / hz; if (D > 8 && dot < (this.mag > 0.1 ? 0.15 : 0)) continue;
      let s = (D + 3) * (1.75 - dot); if (q === this.target) s *= 0.6; if (q.prio) s *= q.prio; if (s < bs && (D < 5 || G.city.clear(P, q.pos))) { bs = s; best = q; }
    }
    return best;
  }
  attack() {
    this.buf.attack = 0; const S = this.st, t = this.acquire(); if (this.state !== 'strike') this.saved = clamp(hlen(this.vel), S.run, 62); this.target = t; if (this.t > 0.6 || !this.chain) this.ci = 0; this.chain = true;
    if (!t) { this.dir(this.atk); this.swipeM = MOVES[S.w.moves][this.ci % 3]; this.ci = (this.ci + 1) % 3; this.go('swipe'); this.vel.addScaledVector(this.atk, 7); this.airSw = (this.airSw || 0) + 1; if (this.vel.y < 2 && this.airSw < 3) this.vel.y = 2; G.snd.play('whoosh'); this.did = false; return; }
    const D = t.pos.distanceTo(this.pos) - t.rad; if (D > S.reach + 0.6) { this.go('zip'); this.zk = !this.zk; G.snd.play('zip'); G.fovKick = Math.max(G.fovKick, 0.45); a.subVectors(t.pos, this.pos).normalize(); G.fx.ring(this.pos, 2.5, C.hero, 0.22, a); G.tut?.('attack'); } else this.strike();
  }
  zip(dt) {
    const t = this.target, S = this.st; if (!t || !t.alive) { this.exit(); return; } a.copy(t.pos).addScaledVector(t.vel, 0.04).sub(this.pos); const D = a.length(), sp = (96 + this.saved * 0.35) * this.speedK; a.multiplyScalar(1 / (D || 1)); this.atk.copy(a); this.vel.copy(a).multiplyScalar(Math.min(sp, (D * 1) / Math.max(dt, 0.004)));
    G.city.move(this.pos, this.vel, this.r * 0.6, this.h * 0.7, dt, this.hit); if (this.hit.wall && this.t > 0.05) this.pos.y += 26 * dt; this.ghost(0.03, dt);
    if (D - t.rad <= S.reach + 0.5) this.strike(); else if (this.t > 0.6) this.exit();
  }
  strike() {
    const S = this.st, n = S.combo; this.fin = this.ci >= n - 1; const set = MOVES[S.w.moves]; this.move = this.fin ? FINISH[S.w.moves] : set[this.ci % set.length]; this.dur = (this.fin ? 0.4 : 0.235) / (S.spd * (this.driveT > 0 ? 1.35 : 1)); if (this.fin) this.dur = Math.max(this.dur, 0.24); this.go('strike'); this.did = false; this.kind = 'hit';
    const t = this.target; a.subVectors(t.pos, this.pos).setY(0); if (a.lengthSq() < 0.05) a.copy(this.face); a.normalize(); this.atk.copy(a); this.drive_ = this.mag > 0.1 ? this.wish.clone().lerp(a, 0.35).normalize() : a.clone();
  }
  launch() { this.strike(); this.move = LAUNCH; this.kind = 'launch'; this.fin = false; this.dur = 0.3; }
  strikeState(dt) {
    const t = this.target, S = this.st, u = this.t / this.dur; if (!t) { this.exit(); return; }
    // stay locked on while both of you keep moving
    a.subVectors(this.pos, t.pos).setY(0); if (a.lengthSq() < 0.02) a.copy(this.atk).negate(); a.normalize().multiplyScalar(t.rad + S.reach * 0.55); a.add(t.pos).sub(this.pos); if (t.rad > 2) a.y *= 0.5; b.copy(a).multiplyScalar(17); if (b.length() > 75) b.setLength(75); this.vel.copy(b).addScaledVector(t.vel, 0.9); G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit);
    c.subVectors(t.pos, this.pos).setY(0); if (c.lengthSq() > 0.1) this.atk.copy(c.normalize());
    if (!this.did && u >= 0.28) { this.did = true; this.connect(t); if (this.state !== 'strike') return; }
    if (u >= (this.fin ? 0.95 : 0.82)) {
      const more = this.buf.attack > 0 || (this.heldA && G.diff.auto);
      if (!more && u < 1.25) return; // a short grace period to continue the combo
      if (more) { this.buf.attack = 0; this.ci = this.fin ? 0 : this.ci + 1; let n = t.alive && !this.fin ? t : this.acquire(S.range, this.fin ? t : null) || (t.alive ? t : this.acquire()); if (this.mag > 0.4 && t.alive && !this.fin && !t.boss) { const alt = this.acquire(S.range * 0.7, t); if (alt) { c.subVectors(alt.pos, this.pos).setY(0).normalize(); const d1 = c.dot(this.wish); c.subVectors(t.pos, this.pos).setY(0).normalize(); if (d1 > 0.75 && c.dot(this.wish) < 0.1) n = alt; } } if (n) { this.target = n; if (n.pos.distanceTo(this.pos) - n.rad > S.reach + 0.6) { this.go('zip'); G.snd.play('zip'); } else this.strike(); return; } }
      this.exit();
    }
  }
  exit() { // leave a fight with the speed you came in with
    const v = this.vel, s = clamp(this.saved, this.st.run * 1.1, 60), f = this.dir(c); v.set(f.x * s, 10, f.z * s); this.target = null; this.chain = false; this.ci = 0; this.go('air'); this.wait = 0.08; this.pup.start(pick(['back', 'cork', 'front'])); this.touch();
  }
  // Everything one hit does.
  connect(t) {
    const S = this.st, fin = this.fin, launch = this.kind === 'launch', col = this.color(); let m = fin ? 2.1 + 0.12 * (S.combo - 4) : launch ? 1.3 : 1; if (this.sling && S.sling) m *= 1 + 0.6 * S.sling; if (this.counterT > 0) m *= 1.6; if (this.driveT > 0) m *= 1.5; m *= 1 + Math.min(0.5, this.style * 0.08);
    this.sling = false; const list = [t]; if (S.cleave) for (const q of G.enemies) if (q !== t && q.alive && !q.hidden && q.pos.distanceTo(this.pos) < S.cleave + q.rad) list.push(q);
    a.copy(t.pos).lerp(this.pos, 0.4); const big = fin || launch; G.fx.slash(this.pos, this.atk, this.move.arc, (S.reach + 1.1) * (big ? 1.35 : 1), col, big ? 0.3 : 0.2, S.armed ? 0.42 : 0.3);
    const dir = this.drive_;
    for (const q of list) {
      const crit = Math.random() < S.crit; const dmg = S.dmg * m * (crit ? 2 : 1) * (q === t ? 1 : 0.65) * rand(0.92, 1.08);
      const knock = fin ? 34 * S.knock : 13 + hlen(t.vel) * 0.2; q.damage(dmg, { dir: q === t ? dir : b.subVectors(q.pos, this.pos).normalize(), knock, up: launch ? 25 : fin ? 9 : this.pos.y - q.floorY > 4 ? 5.5 : 3.5, heavy: big, crit });
      b.copy(q.pos).lerp(this.pos, 0.25); G.fx.burst(b, crit ? C.gold : col, big ? 20 : 9, big ? 26 : 17, { dir, bias: 0.6, life: 0.32, size: 0.13 }); G.fx.glow(b, big ? 4 : 2.5, col, 1); this.element(q, dmg);
    }
    if (launch) this.launchUp = true; G.stop = Math.max(G.stop, big ? 0.075 : 0.038); G.shake = Math.max(G.shake, big ? 0.42 : 0.16); G.cam.punch(this.atk, big ? 0.5 : 0.18); G.snd.play(big ? 'big' : S.armed ? 'cut' : 'hit', 1 + this.ci * 0.05); G.inp.buzz(big ? 70 : 28, big ? 0.9 : 0.4); G.snd.heat = Math.min(1, G.snd.heat + 0.035);
    this.touch(); this.combo++; this.comboT = 2.6; this.maxCombo = Math.max(this.maxCombo, this.combo); this.hitN = (this.hitN || 0) + 1; this.addStyle(big ? 0.16 : 0.06, this.move.arc + (fin ? 'f' : '')); this.gain(0.011 * list.length * (big ? 1.6 : 1));
    if (S.wave && this.hitN % 3 === 0) for (let i = 0; i < S.wave; i++) { const q = (i - (S.wave - 1) / 2) * 0.28; b.set(this.atk.x * Math.cos(q) - this.atk.z * Math.sin(q), clamp(t.pos.y - this.pos.y, -1, 1) * 0.1, this.atk.z * Math.cos(q) + this.atk.x * Math.sin(q)); G.orbs.push({ mine: true, blade: true, pos: this.pos.clone(), vel: b.clone().multiplyScalar(85), t: 0.7, dmg: S.dmg * 0.9, col, hit: new Set([t]) }); G.snd.play('whoosh'); }
    if (fin && S.burst) this.blast(t.pos, 5 + 1.6 * S.burst, S.dmg * (0.7 + 0.5 * S.burst), col, t); if (launch) G.ui.pop('Launch', 'hero');
  }
  color() { const S = this.st; return this.driveT > 0 ? C.gold : S.fire ? C.fire : S.frost ? C.frost : S.volt ? C.volt : C.hero; }
  element(q, dmg) {
    const S = this.st; if (S.fire && Math.random() < 0.2 + 0.15 * S.fire) { q.burn = 3; q.burnD = S.dmg * 0.22 * S.fire; } if (S.frost && Math.random() < 0.18 + 0.14 * S.frost) q.chill = 1.6 + 0.6 * S.frost;
    if (S.volt && Math.random() < 0.2 + 0.12 * S.volt) { let n = 1 + S.volt; for (const o of G.enemies) if (n > 0 && o !== q && o.alive && !o.hidden && o.pos.distanceTo(q.pos) < 14) { n--; G.fx.bolt(q.pos, o.pos, C.volt); o.damage(dmg * 0.5, { dir: b.subVectors(o.pos, q.pos).normalize(), knock: 6, up: 2 }); } }
  }
  blast(p, r, dmg, col, skip) { G.fx.ring(p, r, col, 0.42); G.fx.burst(p, col, 22, 24, { life: 0.45, size: 0.16 }); for (const q of G.enemies.slice()) if (q !== skip && q.alive && !q.hidden && q.pos.distanceTo(p) < r + q.rad) q.damage(dmg, { dir: w.subVectors(q.pos, p).normalize(), knock: 22, up: 11, heavy: true }); }
  swipe(dt) {
    const v = this.vel, S = this.st; v.y -= GRAV * (this.airSw < 3 ? 0.55 : 1) * dt; this.steer(4, dt); const H = G.city.move(this.pos, v, this.r, this.h, dt, this.hit); const u = this.t / 0.24;
    if (!this.did && u > 0.28) { this.did = true; G.fx.slash(this.pos, this.atk, this.swipeM.arc, S.reach + 1.2, this.color(), 0.2, 0.36); const q = this.acquire(S.reach + 2.5); if (q) { this.target = q; this.strike(); return; } }
    if (H.wall && this.mag > 0.1) { this.onWall(H, this.saved); return; } if (u >= 1) this.go(H.ground ? 'ground' : 'air');
  }
  heavy() {
    this.buf.heavy = 0; const S = this.st, high = this.pos.y - this.h - G.city.floor(this.pos.x, this.pos.z, this.pos.y) > 2.2;
    if (!high) { const t = this.acquire(16); this.heavyCd = 0.5; if (this.state !== 'strike') this.saved = clamp(hlen(this.vel), S.run, 62); if (t && !t.boss) { this.target = t; if (t.pos.distanceTo(this.pos) - t.rad > S.reach + 1) { this.pos.addScaledVector(a.subVectors(t.pos, this.pos).normalize(), 0.5); this.vel.copy(a).multiplyScalar(90); } this.launch(); } else { this.jump(27); G.fx.slash(this.pos, this.dir(this.atk), 'up', 3.6, this.color(), 0.25); } G.tut?.('heavy'); return; }
    this.heavyCd = 0.7; this.slamFrom = this.pos.y; const t = this.soft; this.saved = clamp(hlen(this.vel), S.run, 62); this.go('slam'); if (t && t.pos.y < this.pos.y + 2) { a.subVectors(t.pos, this.pos); const T = Math.max(0.12, -a.y / 85); this.vel.set(clamp(a.x / T, -60, 60), -85, clamp(a.z / T, -60, 60)); } else { const f = this.dir(c); this.vel.set(f.x * 24, -85, f.z * 24); } G.snd.play('zip', 0.7);
  }
  slam(dt) {
    const H = G.city.move(this.pos, this.vel, this.r, this.h, dt, this.hit); this.inv = Math.max(this.inv, 0.1); this.ghost(0.025, dt); if (this.vel.y > -80) this.vel.y = -85;
    let near = null; for (const q of G.enemies) if (q.alive && !q.hidden && q.pos.distanceTo(this.pos) < q.rad + 2.2) { near = q; break; }
    if (H.ground || near || this.t > 1.6) {
      const S = this.st, fall = clamp((this.slamFrom - this.pos.y) / 45, 0, 1.3), r = (7 + fall * 5) * (1 + 0.35 * S.slam), k = (1.5 + fall * 1.6) * (1 + 0.4 * S.slam) * (this.driveT > 0 ? 1.5 : 1); a.copy(this.pos).y -= this.h * 0.8;
      this.blast(a, r, S.dmg * k, this.color()); G.fx.ring(a, r * 0.6, C.white, 0.3); G.shake = 0.6 + fall * 0.3; G.stop = 0.07; G.snd.play('big', 0.8); G.inp.buzz(110, 1); this.addStyle(0.12 + fall * 0.15, 'slam');
      const f = this.dir(c), s = Math.max(this.saved, S.run); this.vel.set(f.x * s, near ? 17 : 14, f.z * s); this.go('air'); this.wait = 0.1; this.pup.start('back'); this.touch(); G.tut?.('slam');
    }
  }
  addStyle(x, id) { const k = id === this.lastMove ? 0.45 : 1; this.lastMove = id; this.style = Math.min(6.99, this.style + x * k * (this.air > 0.5 ? 1.25 : 1)); G.stats.style = Math.max(G.stats.style, this.style); }
  gain(x) { if (this.driveT > 0) return; const was = this.run.drive; this.run.drive = Math.min(1, was + x * this.st.drive); if (was < 1 && this.run.drive >= 1) { G.ui.pop('Overdrive ready', 'gold'); G.snd.play('pick'); } }
  overdrive() { this.driveT = this.st.driveT; this.run.drive = 1; G.snd.play('drive'); G.slowmo(0.3, 0.45); G.fovKick = 1.2; G.shake = 0.5; G.fx.ring(this.pos, 16, C.gold, 0.7); this.blast(this.pos, 9, this.st.dmg * 1.5, C.gold); G.ui.pop('Overdrive!', 'gold'); this.inv = 1; this.dashes = this.st.dashes; }
  hurt(dmg, from, heavy) {
    if (this.dead || G.state !== 'play') return false; if (this.perf > 0 && this.inv > 0) { this.perfect(); return false; } if (this.inv > 0) return false;
    dmg *= this.st.hurt * (this.driveT > 0 ? 0.5 : 1); this.run.hp -= dmg; this.inv = 0.75; this.hurtT = 0.28; this.style = Math.max(0, this.style - 1.1); this.combo = 0; G.stats.hurt += dmg; this.pup.flash = 1; G.shake = Math.max(G.shake, 0.5); G.stop = 0.05; G.snd.play('hurt'); G.inp.buzz(120, 1); G.ui.hurt(); G.fx.burst(this.pos, C.red, 16, 16);
    a.subVectors(this.pos, from).setY(0).normalize(); if (['strike', 'zip'].includes(this.state) || heavy) { this.vel.set(a.x * 22, 13, a.z * 22); this.go('air'); this.target = null; this.chain = false; this.wait = 0.1; } else this.vel.addScaledVector(a, 7);
    if (this.run.hp <= 0 && G.diff.heal && !this.run.used) { this.run.used = true; this.run.hp = this.st.maxHp * 0.6; this.inv = 2.5; G.slowmo(0.2, 0.8); this.blast(this.pos, 16, this.st.dmg * 3, C.gold); G.snd.play('drive'); G.ui.pop('Second chance!', 'gold'); return true; }
    if (this.run.hp <= 0) { this.run.hp = 0; this.dead = true; this.vel.set(a.x * 18, 16, a.z * 18); G.slowmo(0.2, 1.4); G.over(); } return true;
  }

  // ---------- looks ----------
  ghost(gap, dt) { this.gT = (this.gT || 0) - dt; if (this.gT > 0) return; this.gT = gap * 0.6; this.trail.push({ m: this.pup.snapshot(this.body(V())), t: 0.24 }); if (this.trail.length > 9) this.trail.shift(); }
  body(out) { if (this.state === 'wall') return out.copy(this.pos).addScaledVector(this.wn, -this.r + LEG * this.pup.scale); return out.copy(this.pos).setY(this.pos.y - this.h + LEG * this.pup.scale); }
  pose(dt) {
    const p = this.pup, v = this.vel, hs = hlen(v), S = this.state; e.copy(UP); if (hs > 2) this.face.set(v.x / hs, 0, v.z / hs); d.copy(this.face); let k = 12; this.landT = (this.landT || 0) - dt;
    // lean into every change of direction
    const L = this.lean ||= V(), O = this.lv ||= V(); if (dt > 0) { a.subVectors(v, O).setY(0).multiplyScalar(0.0105 / Math.max(dt, 0.004)); if (a.length() > 0.62) a.setLength(0.62); dampV(L, a, 5.5, dt); O.copy(v); }
    switch (S) {
      case 'ground': if (p.trick) { p.air(dt); k = 20; break; } p.settle(dt); if (this.landT > 0) p.set(POSES.land, 26); else if (hs > 2.5) p.run(hs, dt); else p.set(POSES.idle, 11); e.add(L).normalize(); break;
      case 'wall': p.settle(dt, 9); p.run(v.length(), dt, true); if (v.lengthSq() > 4) d.copy(v).normalize(); else d.copy(UP); e.copy(this.wn).addScaledVector(UP, 0.28 * (1 - Math.abs(d.y))).normalize(); k = 13; break;
      case 'swing': { p.settle(dt, 7); const s = this.lastSide > 0; a.subVectors(this.sw.A, this.pos).normalize(); const u = clamp((Math.atan2(v.y, hs) + 0.85) / 1.75, 0, 1), P = POSES; if (this.t < 0.13) p.set(p.mirrored(P.cast, !s), 30); else { const q = p.tmp, A = u < 0.4 ? P.sw0 : u < 0.74 ? P.sw1 : P.sw2, B = u < 0.4 ? P.sw1 : u < 0.74 ? P.sw2 : P.sw3, w0 = u < 0.4 ? u / 0.4 : u < 0.74 ? (u - 0.4) / 0.34 : (u - 0.74) / 0.26; for (let i = 0; i < q.length; i++) q[i] = A[i] + (B[i] - A[i]) * w0; q[4] += Math.sin(this.t * 5) * 0.12; p.set(p.mirrored(q, !s), 12); } e.copy(a).lerp(UP, 0.08).addScaledVector(L, 0.8).normalize(); d.copy(v).addScaledVector(e, -v.dot(e)); if (d.lengthSq() < 4) d.copy(this.face); d.normalize(); k = 9; break; }
      case 'dashing': p.settle(dt, 6); p.set(POSES.dash, 34); p.tw = this.t < 0.19 ? (this.t / 0.19) * Math.PI * 2 : 0; if (Math.abs(this.dashD.y) > 0.5) { d.copy(this.dashD); e.copy(this.wn); } k = 26; break;
      case 'zip': p.settle(dt, 20); p.set(this.zk ? POSES.zipK : POSES.zip, 34); d.copy(this.atk); if (Math.abs(d.y) > 0.95) e.copy(this.face); k = 24; break;
      case 'strike': p.trick = null; p.attack(this.move, this.t / this.dur); d.copy(this.atk); k = 24; break;
      case 'swipe': p.trick = null; p.attack(this.swipeM, this.t / 0.24); d.copy(this.atk); k = 22; break;
      case 'slam': p.settle(dt); p.set(SLAM, 26); break;
      default:
        if (this.hurtT > 0) { p.settle(dt, 8); p.set(POSES.hurt, 24); break; } e.addScaledVector(L, 1.2).normalize(); k = 8;
        if (p.air(dt)) { this.still = 0; break; } this.still = (this.still || 0) + dt;
        if (v.y < -33) { this.roll = (this.roll || 0) + dt; p.set(POSES.dive, 9); p.tw = Math.sin(this.roll * 2.2) * 0.7; p.flip *= Math.exp(-8 * dt); } else { this.roll = 0; p.settle(dt, 8); p.flail(dt); if (this.still > 0.9 && v.y > -26) p.start(pick(['barrel', 'swan', 'front', 'cork']), pick([-1, 1])); }
    }
    p.aim(d, e, k, dt); p.step(dt);
  }
  effects(dt) {
    const s = this.vel.length(), fx = G.fx, P = this.pos; if (s > 34 && Math.random() < (s - 30) * dt * 1.1 && !G.low) { a.copy(this.vel).multiplyScalar(1 / s); b.copy(G.cam.pos).addScaledVector(a, rand(14, 34)).add(c.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(9)); fx.spark(b, a.multiplyScalar(-26), C.white, 0.24, 0.02, 0.5, 0.07); }
    if (this.driveT > 0 && Math.random() < dt * 60) { a.copy(P).add(c.set(rand(-1, 1), rand(-1, 1), rand(-1, 1))); fx.spark(a, c.set(0, 6, 0), C.gold, 0.4, 0.12, 2); } if (this.relT < 0.35 && this.sling && Math.random() < dt * 90) fx.spark(P, c.copy(this.vel).multiplyScalar(0.2), C.gold, 0.4, 0.12, 2);
  }
  draw(B, dt) {
    const p = this.pup, bp = this.body(w), dr = this.driveT > 0, col = dr ? C.gold : C.hero; p.look.out = dr ? GOLD : BLUE; p.look.glow = dr ? GLG : GLB; if (this.hurtT > -0.47 && this.hurtT < 0.2) p.flash = 0.35 + 0.35 * Math.sin(G.real * 40);
    for (let i = this.trail.length - 1; i >= 0; i--) { const g = this.trail[i]; g.t -= dt; if (g.t <= 0) { this.trail.splice(i, 1); continue; } B.bodies.add('hero', g.m, { a: p.look.col, b: p.look.col2, glow: p.look.glow, rim: dr ? GOLD : BLUE, fade: (g.t / 0.24) ** 1.5 * 0.55, ghost: true }); }
    p.draw(B, bp); b.copy(this.vel); if (b.lengthSq() < 9) b.copy(this.face); b.normalize().negate(); G.fx.cloth(p.neck, this.vel, b, dt, true);
    if (this.state === 'swing') { const s = this.sw, h = this.lastSide > 0 ? p.handL : p.hand; G.fx.line(h, s.vis, 0.035, this.win ? C.gold : C.hero, 0.95); G.fx.glow(s.vis, 1.8, this.win ? C.gold : C.hero, 0.8); }
    if (dr) G.fx.glow(bp, 2.6, col, 0.22);
    // an arrow beside you that always points at the nearest enemy
    let n = null, nd = 1e9; for (const q of G.enemies) if (q.alive && !q.hidden && q.type !== 'dummy') { const D = q.pos.distanceTo(this.pos) * (q.target ? 0.3 : 1); if (D < nd) { nd = D; n = q; } }
    if (n && !this.dead) { a.subVectors(n.pos, this.pos); const far = a.length(), al = clamp((far - 12) / 10, 0, 1); if (al > 0) { a.normalize(); b.crossVectors(a, UP).normalize(); const t = c.copy(bp).addScaledVector(a, 3.3), A1 = d.copy(t).addScaledVector(a, -0.62).addScaledVector(b, 0.5); G.fx.line(t, A1, 0.1, C.red, al); G.fx.line(t, e.copy(A1).addScaledVector(b, -1), 0.1, C.red, al); } }
  }
}
const BLUE = rgb(0x38c8ff, 0.9), GOLD = rgb(0xffb93f, 1.4), GLB = rgb(0x3fe4ff), GLG = rgb(0xffc23f);
