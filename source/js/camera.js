// Chase camera: trails behind, opens up with speed, frames the fight, never goes through walls.
import { THREE, V, G, clamp, damp, dampAng, dampV, hlen, angDiff } from './util.js';
const a = V(), b = V(), d = V();
export class Cam {
  constructor() { this.c = new THREE.PerspectiveCamera(66, 1, 0.2, 1500); this.yaw = 0; this.pitch = 0.2; this.dist = 9; this.foc = V(); this.pos = this.c.position; this.man = 0; this.kick = V(); this.fov = 66; this.seed = 0; }
  flat(o) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  snap(p, yaw) { this.yaw = yaw; this.pitch = 0.2; this.foc.copy(p); this.man = 0; this.dist = 9; this.dd = 9; }
  punch(dir, k) { this.kick.addScaledVector(dir, k); }
  update(dt, pl, inp) {
    const v = pl.vel, hs = hlen(v), sp = v.length(), fight = ['strike', 'zip', 'swipe'].includes(pl.state);
    if (inp.lx || inp.ly) { this.yaw -= inp.lx; this.pitch = clamp(this.pitch + inp.ly * (inp.invert ? -1 : 1), -1.05, 1.25); this.man = 2.2; inp.lx = inp.ly = 0; } if (inp.looking) this.man = Math.max(this.man, 1.4); if (inp.take('recenter')) { this.man = 0; this.turnTo = hs > 4 ? Math.atan2(v.x, v.z) : Math.atan2(pl.face.x, pl.face.z); this.turnT = 0.35; }
    if (this.turnT > 0) { this.turnT -= dt; this.yaw = dampAng(this.yaw, this.turnTo, 14, dt); this.pitch = damp(this.pitch, 0.2, 10, dt); }
    this.man -= dt;
    const fol = G.opt.follow ?? 1; if (this.man <= 0 && fol) {
      if (G.lock && pl.state !== 'slam') { a.subVectors(G.lock.pos, pl.pos); const h = hlen(a), y = Math.atan2(a.x, a.z), q = angDiff(this.yaw, y); if (h > 3) this.yaw = dampAng(this.yaw, y + clamp(q, -1, 1) * -0.12, (Math.abs(q) > 1.2 ? 3.4 : 2.4) * fol, dt); this.pitch = damp(this.pitch, clamp(0.16 - Math.atan2(a.y, Math.max(h, 5)) * 0.62, -0.75, 0.8), 3, dt); }
      else if (pl.state === 'slam') this.pitch = damp(this.pitch, 0.8, 7, dt);
      else if (pl.state === 'wall') { // look along the wall, or up it
        const up = v.y / (sp || 1); let y = Math.atan2(v.x, v.z); if (up > 0.6 || hs < 6) { y = Math.atan2(-pl.wn.x, -pl.wn.z); y += angDiff(y, this.yaw) < 0 ? -0.55 : 0.55; } this.yaw = dampAng(this.yaw, y, up > 0.6 ? 2.2 : 2.6, dt); this.pitch = damp(this.pitch, up > 0.6 ? -0.5 : 0.12, 3, dt);
      } else if (fight && pl.target) { a.subVectors(pl.target.pos, pl.pos); const y = Math.atan2(a.x, a.z), q = angDiff(y, this.yaw), z = pl.state === 'zip'; if (hlen(a) > 1 && (Math.abs(q) > 0.95 || (!z && Math.abs(q) < 0.6))) this.yaw = dampAng(this.yaw, y + (q < 0 ? -0.75 : 0.75), Math.abs(q) > 0.95 ? 2.2 : 1.7, dt); this.pitch = damp(this.pitch, 0.27, 2.5, dt); }
      else if (hs > 7) { const y = Math.atan2(v.x, v.z), q = Math.abs(angDiff(this.yaw, y)); const k = pl.state === 'pull' ? 4.5 : q > 2.3 ? 0.2 : pl.state === 'swing' || pl.state === 'grind' ? 1.9 : 0.65 + Math.min(1, hs / 40); this.yaw = dampAng(this.yaw, y, k * fol, dt); this.pitch = damp(this.pitch, clamp(0.2 - v.y * (pl.state === 'swing' ? 0.0075 : 0.0055), -0.2, 0.66), pl.state === 'swing' ? 3.6 : 2.6, dt); }
      else this.pitch = damp(this.pitch, 0.2, 2, dt);
    }
    // On ring courses the view starts turning before you reach the corner.
    const S = G.stage; if (this.man <= 0 && S?.p.kind === 'escape' && !S.done && S.gates[S.gi]) { const g = S.gates[S.gi], n = S.gates[S.gi + 1] || g, D = Math.hypot(g.x - pl.pos.x, g.z - pl.pos.z), u = clamp(1 - (D - 10) / 34, 0, 1) * 0.75; a.set((g.x - pl.pos.x) / (D || 1), 0, (g.z - pl.pos.z) / (D || 1)); if (n !== g) { const l = Math.hypot(n.x - g.x, n.z - g.z); a.multiplyScalar(1 - u); a.x += ((n.x - g.x) / l) * u; a.z += ((n.z - g.z) / l) * u; } this.yaw = dampAng(this.yaw, Math.atan2(a.x, a.z), 2.6, dt); }
    a.copy(pl.pos); a.y += 1.5; if (fight && pl.target) { b.copy(pl.target.pos).sub(pl.pos); const l = b.length(); if (l < 40) a.addScaledVector(b, Math.min(0.3, 2.6 / l)); }
    if (G.lock) { b.subVectors(G.lock.pos, pl.pos); const l = b.length(); if (l > 1) a.addScaledVector(b, Math.min(0.22, 3.2 / l)); } dampV(this.foc, a, fight ? 13 : 15, dt); b.subVectors(a, this.foc); if (b.length() > 6) this.foc.copy(a).addScaledVector(b.normalize(), -6);
    const big = G.lock ? (G.lock.type === 'rival' ? 3 : 7) : pl.target?.boss && fight ? 5 : 0; this.dd = damp(this.dd, (fight ? 7.3 : 7.8) + clamp(sp - 15, 0, 40) * (fight ? 0.02 : 0.06) + big + (G.portrait ? 1.5 : 0) + (G.far || 0), 3, dt);
    const cp = Math.cos(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); d.set(-sy * cp, Math.sin(this.pitch), -cy * cp); // from focus to camera
    let L = this.dd; b.copy(pl.pos); b.y += 1.2; const hit = Math.min(G.city.ray(this.foc, d, L + 1.2), G.city.ray(b, a.copy(this.foc).addScaledVector(d, L).sub(b).normalize(), L + 1.2)); if (hit < L + 1.2) L = Math.max(2.4, hit - 0.9);
    // squeezed against a wall: drift toward whichever side has more room
    if (L < 6 && this.man <= 0) { const room = (o) => { const q = this.yaw + o; return G.city.ray(this.foc, b.set(-Math.sin(q) * cp, Math.sin(this.pitch), -Math.cos(q) * cp), 12); }; const l = Math.min(12, room(0.6)), r = Math.min(12, room(-0.6)); if (Math.max(l, r) > L + 1) this.side = l > r ? 1 : -1; this.yaw += (this.side || 0) * dt * (6 - L) * 0.55; } else this.side = 0;
    this.dist = L < this.dist ? damp(this.dist, L, 26, dt) : damp(this.dist, L, 4.5, dt);
    this.kick.multiplyScalar(Math.exp(-11 * dt)); this.pos.copy(this.foc).addScaledVector(d, this.dist).add(this.kick); if (this.pos.y < 0.6) this.pos.y = 0.6;
    this.c.up.set(0, 1, 0); this.c.lookAt(a.copy(this.foc).addScaledVector(d, -3));
    const s = G.shake * G.shake * (G.opt.shake ?? 1); if (s > 0.001) { this.seed += dt * 34; const n = (k) => Math.sin(this.seed * 1.3 + k * 9) * Math.sin(this.seed * 2.1 + k * 5); this.c.rotateX(n(1) * s * 0.075); this.c.rotateY(n(2) * s * 0.075); this.c.rotateZ(n(3) * s * 0.06); }
    // bank gently into turns
    this.bank = damp(this.bank || 0, clamp((-v.x * cy + v.z * sy) / 45, -1, 1) * (pl.state === 'swing' || pl.state === 'pull' ? 0.24 : 0.08) + (pl.state === 'strike' && pl.airS ? pl.aR * 0.1 : 0), 4, dt); this.c.rotateZ(this.bank);
    this.fov = damp(this.fov, 62 + clamp(sp - 15, 0, 35) * 0.34 + G.fovKick * 5, 7, dt); this.c.fov = this.fov; this.c.updateProjectionMatrix();
  }
  // Slow flight for the title screen.
  title(t, city) { const r = 95, h = 46 + Math.sin(t * 0.1) * 12; this.pos.set(Math.cos(t * 0.045) * r, h, Math.sin(t * 0.045) * r); a.set(Math.cos(t * 0.045 + 0.9) * r * 0.6, h - 4, Math.sin(t * 0.045 + 0.9) * r * 0.6); const f = city.floor(this.pos.x, this.pos.z); if (f + 6 > this.lift) this.lift = f + 6; this.lift = Math.max(h, (this.lift || h) - 0.2); this.pos.y = this.lift; this.c.up.set(0, 1, 0); this.c.lookAt(a); this.c.fov = 62; this.c.updateProjectionMatrix(); }
}
