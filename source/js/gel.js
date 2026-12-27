// The hero's body. It has no fixed shape: a handful of soft masses strung along springy chains, melted into one
// surface on the graphics chip every frame. Actions push mass around: fists swell into blocks, dashes pull it into a needle.
import { THREE, V, G, clamp, damp, smooth } from './util.js';
import { hair, sash, SheetView } from './silk.js';
import { LU, LIGHT, NOISE, LINK, TAIL, TN, ARM, LEGL, TL } from './body.js';

export const NN = 6 + 2 + 2 + 2 + 4 + 7 * 4 + (TN + 1) * TAIL.length, LIMB = [3, 6, 9, 12];
// Thickness from root to tip: relaxed, heavy, needle-thin.
const A0 = [0.047, 0.043, 0.036, 0.0345, 0.029, 0.024, 0.014], A1 = [0.12, 0.13, 0.115, 0.115, 0.125, 0.13, 0.1], A2 = [0.044, 0.034, 0.028, 0.024, 0.021, 0.018, 0.012];
const L0 = [0.066, 0.066, 0.048, 0.05, 0.036, 0.021, 0.009], L1 = [0.13, 0.135, 0.125, 0.12, 0.125, 0.135, 0.11], L2 = [0.058, 0.048, 0.039, 0.032, 0.027, 0.022, 0.014];
export const BASE = { arm: 0.07, leg: 0.08 };
// What can change: hv heavy limbs, fi block fists, ex stretch, ga stream behind, then body-wide values.
const K = { hv: 0, fi: 4, ex: 8, ga: 12, tor: 16, thin: 17, coil: 18, ball: 19, web: 20, flat: 21, melt: 22, amp: 23 }, NF = 24;
const mt2 = new THREE.Matrix4(), tmpS = V(), a = V(), b = V(), c = V(), d = V(), x = V(), y = V(), z = V(), q = V(), P4 = [V(), V(), V(), V()], mx = new THREE.Matrix4(), UP = V(0, 1, 0);

export class Gel {
  constructor() {
    this.f = new Float32Array(NF); this.v = new Float32Array(NF); this.g = new Float32Array(NF); this.k = 20; this.links = LIMB.map(() => Array.from({ length: 7 }, () => ({ p: V(), v: V(), q: V() }))); this.tails = TAIL.map(() => Array.from({ length: TN + 1 }, () => ({ p: V(), o: V() })));
    this.grab = LIMB.map(() => ({ p: V(), w: 0, to: 0, on: false })); this.dir = V(0, 0, 1); this.t = 0; this.fresh = true; this.N = Array.from({ length: NN }, () => new THREE.Vector4()); this.T = new Float32Array(NN); this.H = [0, 1, 2, 3].map(() => new THREE.Vector4()); this.Hx = [0, 1, 2, 3].map(() => V()); this.Hy = [0, 1, 2, 3].map(() => V()); this.head = new THREE.Matrix3(); this.hp = V(); this.o = V();
    this.bo = Array.from({ length: 6 }, () => ({ o: V(), v: V() })); this.tq = [0, 0, 0, 0]; this.lw = LIMB.map(() => []); this.pv = V(); this.lp = V(); this.ac = V(); this.und = 0; this.hair = hair(); this.sash = sash(); this.webs = new Float32Array(2 * WU * WV * 3); this.webW = 0;
  }
  // Start describing the shape wanted this frame. k = how snappily it gets there.
  want(k = 20) { this.g.fill(0); this.k = k; for (const h of this.grab) h.on = false; return this; }
  set(name, v, i) { const o = K[name]; if (o < 16) { if (i === undefined) for (let j = 0; j < 4; j++) this.g[o + j] = v; else this.g[o + i] = v; } else this.g[o] = v; return this; }
  reach(i, p, w = 1) { const h = this.grab[i]; h.p.copy(p); h.to = w; h.on = true; return this; }
  kick(name, v, i = 0) { this.v[K[name] + i] += v; }
  // A crack of the whip. The chest leads, hips kick back against it, shoulders and hips wring, and a wave runs out every limb.
  whip(dir, amt = 1, twist = 0, lead = -1) {
    const W = [-0.95, -0.35, 0.55, 1, 0.75, -0.5]; for (let i = 0; i < 6; i++) this.bo[i].v.addScaledVector(dir, amt * 7.5 * W[i]); this.tq[1] += twist * 15; this.tq[3] -= twist * 13; x.crossVectors(UP, dir); if (x.lengthSq() < 0.05) x.set(1, 0, 0); x.normalize();
    for (let l = 0; l < 4; l++) { const L = this.lw[l]; if (L.length > 3) L.shift(); const s = l % 2 ? -1 : 1, q = l === lead ? 1 : l < 2 ? -0.95 : 0.8; L.push({ t: 0, d: V().copy(dir).multiplyScalar(q).addScaledVector(x, s * (l < 2 ? 0.75 : 0.55)).addScaledVector(UP, l < 2 ? 0.45 : l === lead ? 0.5 : -0.05 * s), a: amt * (l === lead ? 0.35 : l < 2 ? 0.62 : 0.5) }); }
    this.hair.kick(dir, amt); this.sash.kick(dir, amt * 0.8);
  }
  val(name, i = 0) { return this.f[K[name] + i]; }

  update(pup, pos, S, dt, cam) {
    const m = pup.m, f = this.f, F = this.links, fresh = this.fresh; this.fresh = false; this.t += dt; const T = this.t; this.o.copy(pos);
    if (dt > 0) { // the body is a loose chain: it lags, swings past, and settles
      a.subVectors(pos, this.lp).multiplyScalar(1 / dt); if (a.length() > 200 || fresh) a.set(0, 0, 0); this.ac.lerp(b.subVectors(a, this.pv).multiplyScalar(1 / dt), 0.35); if (this.ac.length() > 260) this.ac.setLength(260); this.pv.copy(a); this.lp.copy(pos); const B = this.bo, I = [0.75, 0.35, 0, 0.3, 0.6, 1.1], h = dt / 2;
      for (let s = 0; s < 2; s++) { for (let i = 0; i < 6; i++) { const e = B[i]; b.copy(e.o).multiplyScalar(-330).addScaledVector(e.v, -11).addScaledVector(this.ac, -0.34 * I[i]); if (i) b.addScaledVector(c.subVectors(B[i - 1].o, e.o), 190); if (i < 5) b.addScaledVector(c.subVectors(B[i + 1].o, e.o), 190); e.v.addScaledVector(b, h); } for (const e of B) { e.o.addScaledVector(e.v, h); const D = e.o.length(), M = 0.3 * S; if (D > M) { e.o.multiplyScalar(M / D); e.v.multiplyScalar(0.7); } } for (const k of [0, 2]) { this.tq[k + 1] += (-this.tq[k] * 420 - this.tq[k + 1] * 14) * h; this.tq[k] = clamp(this.tq[k] + this.tq[k + 1] * h, -1.25, 1.25); } }
      for (const L of this.lw) for (let i = L.length - 1; i >= 0; i--) if ((L[i].t += dt) > 0.75) L.splice(i, 1);
    }
    if (dt > 0) { const n = 2, h = dt / n, w = this.k * 1.25; for (let s = 0; s < n; s++) for (let i = 0; i < NF; i++) { this.v[i] = (this.v[i] + (this.g[i] - f[i]) * w * w * h) / (1 + 0.95 * w * h + w * w * h * h); f[i] += this.v[i] * h; } for (const g of this.grab) g.w = damp(g.w, g.on ? g.to : 0, g.on ? 42 : 13, dt); }
    const tor = f[K.tor], thin = clamp(f[K.thin], 0, 1.1), coil = clamp(f[K.coil], 0, 1), ball = clamp(f[K.ball], -0.4, 1.1), th = clamp(thin * (1 - clamp(tor, 0, 1)), 0, 1), hz = clamp(tor, -0.3, 1.25), flat = f[K.flat];
    let n = 0; const N = this.N, put = (p, r, t, start) => { N[n].set(p.x - pos.x, p.y - pos.y, p.z - pos.z, start ? -r : r); this.T[n++] = t; }, sq = (p, r, k = 0.55) => { if (ball) p.lerp(pos, ball * k); return r * (1 + ball * 0.55); }, R3 = (r0, r1, r2) => (r0 + (r1 - r0) * hz + (r2 - r0) * th) * S * 1.1, br = 1 + 0.03 * Math.sin(T * 2.6);
    const FAT = S * 1.13, at = (o, i, X, Y, Z, n = -1) => { o.set(X, Y, Z).applyMatrix4(m[i]); if (n >= 0) { o.add(this.bo[n].o); const u = this.und; if (u) o.addScaledVector(tmpS.set(1, 0, 0).transformDirection(m[15]), Math.sin(this.uph - n * 0.85) * u * 0.1 * S * (n === 2 ? 0.4 : 1)); } return o; };
    // spine, shoulders, hips, head
    let r; r = sq(at(a, 0, 0, -0.03, 0, 0), R3(0.066, 0.13, 0.048)); put(a, r, 0.35, true); r = sq(at(a, 15, 0, 0.06, 0, 1), R3(0.0545, 0.115, 0.043)); put(a, r, 0.18); r = sq(at(a, 1, 0, 0.045, 0.004, 2), R3(0.069, 0.15, 0.05) * br); put(a, r, 0.05); r = sq(at(a, 1, 0, 0.19, 0, 3), R3(0.068, 0.165, 0.05) * br); put(a, r, 0); r = sq(at(a, 1, 0, 0.32, 0, 4), R3(0.028, 0.085, 0.029), 0.45); put(a, r, 0.05); r = sq(at(a, 2, 0, 0.06, 0, 5), R3(0.031, 0.07, 0.031), 0.35); put(a, r, 0.05);
    const sx = 0.135 + 0.085 * hz - 0.05 * th, sy = 0.225 + 0.03 * hz, root = []; for (const s of [1, -1]) { r = sq(at(a, 1, s * sx * Math.cos(this.tq[0]), sy, -0.005 - s * sx * Math.sin(this.tq[0]) * 1.25, 3), R3(0.05, 0.115, 0.04)); put(a, r, 0.08, s > 0); root.push(a.clone()); }
    for (const s of [1, -1]) { r = sq(at(a, 1, s * (0.043 + 0.02 * hz), 0.128, 0.043 + 0.02 * hz, 3), R3(0.043, 0.085, 0.034) * br); put(a, r, 0.03, s > 0); }
    const hx = 0.052 + 0.048 * hz - 0.03 * th; for (const s of [1, -1]) { r = sq(at(a, 0, s * hx * Math.cos(this.tq[2]), -0.065, -s * hx * Math.sin(this.tq[2]) * 1.6, 0), R3(0.046, 0.11, 0.04)); put(a, r, 0.4, s > 0); root.push(a.clone()); }
    r = sq(at(a, 2, 0, 0.044, 0.036, 5), 0.033 * S, 0.3); put(a, r, 0.05, true); r = sq(at(a, 2, 0, 0.096, 0.016, 5), 0.066 * S, 0.3); put(a, r, 0.05); r = sq(at(a, 2, 0, 0.15, -0.006, 5), 0.085 * S, 0.3); this.hr = Math.min(1.1, (typeof r === 'number' ? r : 0.085 * S) / (0.085 * S)); put(a, r, 0.05); r = sq(at(a, 2, 0, 0.176, -0.052 - 0.05 * th, 5), 0.071 * S, 0.3); put(a, r, 0.12);
    // body axis, for streaming and coiling
    z.copy(this.dir); if (z.lengthSq() < 0.1) z.set(0, 0, 1); x.crossVectors(UP, z); if (x.lengthSq() < 0.05) x.set(1, 0, 0); x.normalize(); y.crossVectors(z, x);
    for (let l = 0; l < 4; l++) {
      const L = LIMB[l], arm = l < 2, G = this.grab[l], C = F[l], b0 = LINK[L], ex = Math.max(-0.45, f[K.ex + l]), hv = clamp(f[K.hv + l], -0.4, 1.3), fi = Math.max(0, f[K.fi + l]), ga = clamp(f[K.ga + l], 0, 1), len = (arm ? ARM : LEGL) * S, plant = arm ? 0 : (pup.gw || 0) * (pup.ft?.[L]?.w ?? 0) * (1 - ga);
      P4[0].copy(root[l]); P4[1].setFromMatrixPosition(m[L + 1]); P4[2].setFromMatrixPosition(m[L + 2]); arm ? P4[3].set(0, -0.1, 0.012).applyMatrix4(m[L + 2]) : P4[3].set(0, -0.045, 0.165).applyMatrix4(m[L + 2]);
      if (plant < 0.5) { a.setFromMatrixPosition(m[L]); b.subVectors(P4[0], a).multiplyScalar(0.85); for (let i = 1; i < 4; i++) P4[i].add(b); }
      if (Math.abs(ex) > 0.01 && plant < 0.5) for (let i = 1; i < 4; i++) P4[i].sub(P4[0]).multiplyScalar(1 + ex).add(P4[0]);
      const l1 = P4[0].distanceTo(P4[1]), l2 = P4[1].distanceTo(P4[2]), l3 = P4[2].distanceTo(P4[3]), LT = l1 + l2 + l3, cur = (s, o) => { const D = clamp(s, 0, 1) * LT; return D < l1 ? o.lerpVectors(P4[0], P4[1], D / l1) : D < l1 + l2 ? o.lerpVectors(P4[1], P4[2], (D - l1) / l2) : o.lerpVectors(P4[2], P4[3], (D - l1 - l2) / l3); };
      const gw = G.w, side = l % 2 ? -1 : 1, gl = G.p.distanceTo(P4[0]);
      for (let i = 0; i < 7; i++) {
        const e = C[i], s = i / 6, w = 0.12 * Math.min(1, 3.4 * Math.min(s, 1 - s)); e.q.set(0, 0, 0); for (let k = -2; k <= 2; k++) e.q.addScaledVector(cur(s + k * w, a), 0.2);
        if (ga > 0.01) { const sp = (arm ? 0.95 : 1.25) * S, wv = Math.sin(T * 9 - s * 5 + l * 1.7) * 0.07 * s * S; a.copy(P4[0]).addScaledVector(z, -s * sp).addScaledVector(x, (pos.x - P4[0].x) * x.x * s * 0.8 + (pos.z - P4[0].z) * x.z * s * 0.8 + side * 0.03 * S * s + wv).addScaledVector(y, wv * 0.7); e.q.lerp(a, ga * smooth(s * 3)); }
        if (coil > 0.01) { const g = s * 4.6 + l * 1.571 + T * 15, rr = (0.16 + 0.2 * Math.sin(s * 3.1)) * S; a.copy(pos).addScaledVector(UP, ((arm ? 0.38 : -0.1) - s * (arm ? 0.75 : 0.55)) * S).addScaledVector(x, Math.cos(g) * rr).addScaledVector(z, Math.sin(g) * rr); e.q.lerp(a, coil * smooth(s * 2.5)); }
        if (ball > 0.02) { const g = s * 3.4 + l * 1.571; a.copy(pos).addScaledVector(x, Math.cos(g) * 0.2 * S * side).addScaledVector(y, (0.24 - 0.48 * s) * S * (arm ? 1 : -1)).addScaledVector(z, Math.sin(g) * 0.2 * S); e.q.lerp(a, clamp(ball, 0, 1) * smooth(s * 2.5)); }
        for (const w of this.lw[l]) { const X = w.t * 6.2 - s * 0.9; if (X > 0) e.q.addScaledVector(w.d, w.a * S * Math.pow(s, 0.7) * Math.sin(X * 2.9) * Math.exp(-X * 1.15) * (1 - 0.8 * plant)); }
        if (gw > 0.005) { a.lerpVectors(P4[0], G.p, s); const sg = Math.sin(s * 3.1416) * Math.min(0.9, gl * 0.03) * (0.4 + 0.6 * Math.sin(T * 7 + l)); a.addScaledVector(x, sg * 0.5).y += sg * 0.6; e.q.lerp(a, gw); }
        e.q.sub(pos); if (fresh) { e.p.copy(e.q); e.v.set(0, 0, 0); }
      }
      if (dt > 0) { const h = dt / 2, base = clamp(pup.k * 1.35, 24, 150); for (let i = 1; i < 7; i++) { const e = C[i], u = i / 6, w = ((base * (1 - 0.55 * u)) * (1 - plant * u) + 95 * plant * u) * (1 - gw) + 130 * gw; for (let s = 0; s < 2; s++) { a.subVectors(e.q, e.p).multiplyScalar(w * w * h).add(e.v).multiplyScalar(1 / (1 + (1.25 + 0.5 * gw) * w * h + w * w * h * h)); e.v.copy(a); e.p.addScaledVector(e.v, h); } a.subVectors(e.p, e.q); const mxl = (0.5 + 5 * gw * (1 - gw)) * S * u * (1 + Math.max(0, ex)), D = a.length(); if (D > mxl) { e.p.copy(e.q).addScaledVector(a, mxl / D); e.v.multiplyScalar(0.8); } } }
      C[0].p.copy(C[0].q); const lx = len * 1.35 * (1 + Math.max(0, ex)) + gw * gl * 0.4 + (1 - gw) * 0, ln = len * (0.55 + Math.min(0, ex) * 0.5) * (1 - 0.7 * Math.max(ball, 0)); if (gw < 0.02) for (let i = 1; i < 7; i++) { a.subVectors(C[i].p, C[i - 1].p); const D = a.length() || 1e-4, c2 = clamp(D, ln, lx); if (Math.abs(c2 - D) > 1e-5 && plant < 0.5) C[i].p.copy(C[i - 1].p).addScaledVector(a, c2 / D); }
      // thickness, with slow swells that travel out toward the tip
      const W0 = arm ? A0 : L0, W1 = arm ? A1 : L1, W2 = arm ? A2 : L2, tn = clamp(thin * (1 - clamp(hv, 0, 1)), 0, 1); vz.set(m[L].elements[8], m[L].elements[9], m[L].elements[10]).normalize(); const rad = [], Z = this.Z ||= Array.from({ length: 7 }, () => V()); for (let i = 0; i < 7; i++) { Z[i].copy(C[i].p); if (i && i < 6) Z[i].multiplyScalar(0.5).addScaledVector(C[i - 1].p, 0.25).addScaledVector(C[i + 1].p, 0.25); } // round off every bend
      for (let i = 0; i < 7; i++) { const s = i / 6; let w = W0[i] + (W1[i] - W0[i]) * hv + (W2[i] - W0[i]) * tn; w *= 1 + (0.06 + 0.06 * gw) * Math.sin(s * 4.6 - T * 4.2 + l * 1.9) * smooth(s * 4); const st = 1 + Math.max(0, ex) * 0.5 + gw * clamp(gl / (len * 6) - 1, 0, 3) * 0.25; w *= FAT / Math.sqrt(st); a.copy(Z[i]).add(pos); if (cam && gl > 6 && gw > 0.3) w = Math.max(w, 0.0022 * a.distanceTo(cam)); if (gw > 0.3 && i === 6 && fi < 0.05) w *= 2.4; w = Math.max(w, 0.008); rad.push(w); put(a, w, arm ? 0.1 + 0.9 * s : 0.35 + 0.65 * s, i === 0); }
      for (let i = 0; i < 6; i++) { vy.subVectors(Z[i], Z[i + 1]); const D = vy.length() || 1e-4; vy.multiplyScalar(1 / D); vz.addScaledVector(vy, -vz.dot(vy)); if (vz.lengthSq() < 1e-4) vz.set(vy.y, -vy.x, 0.01); vz.normalize(); vx.crossVectors(vy, vz); const n0 = arm ? ARM : LEGL, ys = i === 0 || i === 5 ? Math.min(D / n0, 1.5 * S) : D / n0, tk = ((rad[i] + rad[i + 1]) * 0.5) / (arm ? BASE.arm : BASE.leg); m[b0 + i].makeBasis(a.copy(vx).multiplyScalar(tk), b.copy(vy).multiplyScalar(ys), c.copy(vz).multiplyScalar(tk)).setPosition(i === 5 ? d.copy(Z[6]).addScaledVector(vy, n0 * ys).add(pos) : d.copy(Z[i]).add(pos)); }
      const H = this.H[l]; if (fi > 0.02) { H.set(C[6].p.x, C[6].p.y, C[6].p.z, fi * S); a.set(C[5].p.x, C[5].p.y, C[5].p.z).lerp(C[6].p, 0.55); H.x = a.x; H.y = a.y; H.z = a.z; this.Hx[l].copy(vx); this.Hy[l].copy(vy); } else H.w = 0;
      m[L + 2].setPosition(d.copy(C[5].p).lerp(C[6].p, 0.35).add(pos)); m[L + 1].setPosition(d.copy(C[3].p).add(pos));
    }
    // four tendrils that swim behind the head
    TAIL.forEach((t, j) => {
      const Q = this.tails[j], s = j % 2 ? -1 : 1, low = j > 1, len = TL * S * (low ? 0.82 : 1.05) * (1 + 0.5 * thin); at(d, 2, s * (low ? 0.06 : 0.03), low ? 0.12 : 0.215, low ? -0.085 : -0.12, 5); if (ball) d.lerp(pos, ball * 0.3); b.set(s * (low ? 0.75 : 0.3), low ? -0.25 : 0.12, -1).transformDirection(m[2]); c.set(1, 0, 0).transformDirection(m[2]);
      if (fresh || Q[0].p.distanceTo(d) > 9) Q.forEach((e, i) => { e.p.copy(d).addScaledVector(b, i * len); e.o.copy(e.p); }); Q[0].p.copy(d);
      if (dt > 0) for (let i = 1; i <= TN; i++) { const e = Q[i]; a.subVectors(e.p, e.o).multiplyScalar(0.88); e.o.copy(e.p); const w = Math.sin(T * 7 - i * 1.15 + j * 1.7); e.p.add(a).addScaledVector(b, dt * (i === 1 ? 1.5 : 0.25 / i)).addScaledVector(c, w * dt * 0.2 * i); e.p.y -= dt * dt * 17 + Math.cos(T * 5.3 - i + j) * dt * 0.06 * i; }
      for (let k = 0; k < 4; k++) for (let i = 1; i <= TN; i++) { a.subVectors(Q[i].p, Q[i - 1].p); const D = a.length() || 1e-4; Q[i].p.copy(Q[i - 1].p).addScaledVector(a, len / D); if (i > 1) { a.subVectors(Q[i].p, Q[i - 2].p); const e = a.length(); if (e < len * 1.6) Q[i].p.addScaledVector(a, ((len * 1.6 - e) / (e || 1)) * 0.5); } }
      const TR = low ? [0.03, 0.026, 0.021, 0.016, 0.009] : [0.046, 0.04, 0.032, 0.022, 0.01]; for (let i = 0; i <= TN; i++) put(Q[i].p, TR[i] * S * (1 + 0.12 * Math.sin(T * 5 - i * 1.6 + j)), 0.4 + (0.6 * i) / TN, i === 0);
      vz.set(0, 1, 0).transformDirection(m[2]); for (let i = 0; i < TN; i++) { vy.subVectors(Q[i].p, Q[i + 1].p); const D = vy.length() || 1e-4; vy.multiplyScalar(1 / D); vz.addScaledVector(vy, -vz.dot(vy)); if (vz.lengthSq() < 1e-4) vz.set(vy.y, -vy.x, 0.01); vz.normalize(); vx.crossVectors(vy, vz); m[t + i].makeBasis(a.copy(vx).multiplyScalar(S), b.copy(vy).multiplyScalar(D / TL), c.copy(vz).multiplyScalar(S)).setPosition(Q[i].p); }
    });
    const h = mx.copy(m[2]).invert().elements; this.head.set(h[0], h[4], h[8], h[1], h[5], h[9], h[2], h[6], h[10]); this.hp.setFromMatrixPosition(m[2]).add(this.bo[5].o).sub(pos); { const u = this.und; if (u) this.hp.addScaledVector(d.set(1, 0, 0).transformDirection(m[15]), Math.sin(this.uph - 4.25) * u * 0.1 * S); } const bl = ball ? ball * 0.3 : 0; this.hp.multiplyScalar(1 - bl); // the head sinks in as she curls up
    // hair and sash ride on the same loose body
    { const hm = mx.copy(m[2]); this.hair.fit = this.hr ?? 1; hm.elements[12] = this.hp.x + pos.x; hm.elements[13] = this.hp.y + pos.y; hm.elements[14] = this.hp.z + pos.z; const B = this.balls ||= [0, 1, 2, 3].map(() => ({ p: V(), r: 0 })); at(B[0].p, 2, 0, 0.13, -0.01, 5).lerp(pos, bl); B[0].r = 0.094 * S * (this.hr ?? 1); at(B[1].p, 1, 0, 0.17, 0, 3); B[1].r = (0.105 + 0.08 * hz) * S; at(B[2].p, 15, 0, 0.05, 0, 1); B[2].r = 0.082 * S; at(B[3].p, 0, 0, -0.04, 0, 0); B[3].r = 0.108 * S; const w = this.lite ?? 1; this.hair.step(hm, S, dt, [B[0], B[1]], 0.55 * w, thin); const pm = mt2.copy(m[0]); a.copy(this.bo[0].o); pm.elements[12] += a.x; pm.elements[13] += a.y; pm.elements[14] += a.z; this.sash.step(pm, S, dt, [B[2], B[3]], 0.7 * w, thin); if (ball > 0.4) { for (const Z of [this.hair, this.sash]) for (const L of Z.P) for (let i = 1; i < Z.N; i++) L[i].p.lerp(pos, 0.3 * ball); } }
    // webbing between arms and legs, like an octopus opening up
    const wb = this.webW = clamp(f[K.web], 0, 1.05); if (wb > 0.03) { let k = 0; for (const s of [0, 1]) { const A = F[s], Lg = F[s + 2]; for (let i = 0; i < WU; i++) { const u = i / (WU - 1), al = A[0].p.distanceTo(A[6].p); link(A, u * (0.35 + 0.5 * wb) * Math.min(1, (1.25 * S) / al), x); link(Lg, u * (0.25 + 0.45 * wb), y); for (let j = 0; j < WV; j++) { const v = j / (WV - 1); a.lerpVectors(x, y, v); q.set((A[0].p.x + Lg[0].p.x) * 0.5, (A[0].p.y + Lg[0].p.y) * 0.5, (A[0].p.z + Lg[0].p.z) * 0.5); a.lerp(q, Math.sin(v * 3.1416) * (0.5 - 0.22 * wb)); a.addScaledVector(z, -Math.sin(v * 3.1416) * u * 0.12 * S * (1 + 0.4 * Math.sin(T * 14 + u * 5))); this.webs[k++] = a.x + pos.x; this.webs[k++] = a.y + pos.y; this.webs[k++] = a.z + pos.z; } } } }
  }
}
const vx = V(), vy = V(), vz = V(), WU = 8, WV = 7;
const link = (C, u, o) => { const s = clamp(u, 0, 0.999) * 6, i = s | 0; return o.lerpVectors(C[i].p, C[i + 1].p, s - i); };

// Distance to the body, and which way its surface faces. Links in one chain blend without bulging; chains melt together.
const FIELD = `uniform vec4 uN[${NN}];uniform float uT[${NN}];uniform vec3 uO;uniform vec4 uH[4];uniform vec3 uHx[4],uHy[4];uniform float uMelt,uTime,uAmp,uSc;
  float F(vec3 p,out vec3 g,out float tn){float S=0.,t=0.,cs=0.,cd=0.,ct=0.;vec3 G=vec3(0.),cg=vec3(0.);vec4 a=vec4(uN[0].xyz,-uN[0].w);float ta=uT[0],K1=46./uSc;
    for(int i=1;i<=${NN};i++){bool e=i==${NN};vec4 b=e?vec4(0.,0.,0.,-1.):uN[i];
      if(b.w<0.){float d=cd/cs,w=exp(-min(d*uMelt,60.));S+=w;G+=w*cg/cs;t+=w*ct/cs;cs=cd=ct=0.;cg=vec3(0.);a=vec4(b.xyz,-b.w);if(!e)ta=uT[i];continue;}
      vec3 ba=b.xyz-a.xyz,pa=p-a.xyz;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-7),0.,1.);vec3 q=pa-ba*h;float l=length(q)+1e-5,d=l-mix(a.w,b.w,h),w=exp(-min(d*K1,60.));cs+=w;cd+=w*d;cg+=w*q/l;ct+=w*mix(ta,uT[i],h);a=b;ta=uT[i];}
    for(int k=0;k<4;k++){float s=uH[k].w;if(s<.02)continue;vec3 q=p-uH[k].xyz,X=uHx[k],Y=uHy[k],Z=cross(X,Y),l=vec3(dot(q,X),dot(q,Y),dot(q,Z));float r=s*.42;vec3 e=abs(l)-(vec3(1.,.95,1.)*s-r),m=max(e,0.);float o=length(m);float d=o+min(max(e.x,max(e.y,e.z)),0.)-r;vec3 n=o>1e-4?m/o:step(e.yzx,e)*step(e.zxy,e);n*=sign(l);float w=exp(-min(d*uMelt,60.));S+=w;G+=w*(X*n.x+Y*n.y+Z*n.z);t+=w*.9;}
    g=normalize(G+vec3(1e-7));tn=t/S;return -log(S)/uMelt;}
  float rp(vec3 p,out vec3 g){vec3 q=p*vec3(6.5,5.5,6.5)/uSc+vec3(uTime*7.,-uTime*9.,uTime*6.),s=sin(q),c=cos(q);g=vec3(c.x*s.y*s.z,s.x*c.y*s.z,s.x*s.y*c.z)*6./uSc;return s.x*s.y*s.z;}`;

export class GelView {
  constructor(scene, geo, U, bones, row) {
    const u = this.u = { ...U, ...LU, uB: { value: bones }, uRow: row, uN: { value: [] }, uT: { value: [] }, uO: { value: V() }, uH: { value: [] }, uHx: { value: [] }, uHy: { value: [] }, uMelt: { value: 20 }, uAmp: { value: 0 }, uSc: { value: 1.34 }, uHM: { value: new THREE.Matrix3() }, uHP: { value: V() }, uDeep: { value: new THREE.Color() }, uTip: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uEl: { value: new THREE.Vector4() }, uE2: { value: new THREE.Vector4() }, uBg: { value: null }, uBgOn: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uLid: { value: 1 }, uFl: { value: 0 }, uFade: { value: 1 }, uBlink: { value: 1 }, uPw: { value: 0 } };
    const vs = `precision highp float;precision highp sampler2D;invariant gl_Position;attribute vec4 bI,bW;uniform sampler2D uB;uniform float uRow;varying vec3 vP;${FIELD}
      void main(){int r=int(uRow+.5);vec4 A=vec4(0.),B=vec4(0.),C=vec4(0.);for(int i=0;i<4;i++){float w=bW[i];int b=int(bI[i]+.5)*3;A+=w*texelFetch(uB,ivec2(b,r),0);B+=w*texelFetch(uB,ivec2(b+1,r),0);C+=w*texelFetch(uB,ivec2(b+2,r),0);}
        vec4 q=vec4(position,1.);vec3 p=vec3(dot(A,q),dot(B,q),dot(C,q))-uO,n,g;float t,d;for(int i=0;i<3;i++){d=F(p,n,t);p-=n*clamp(d,-.4,.4)*(i<1?.9:1.);}if(uAmp>.001)p+=n*rp(p,g)*uAmp;vP=p+uO;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
    const near = 'float nr=clamp((distance(vP,cameraPosition)-1.2)/2.4,0.,1.);';
    this.pre = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, colorWrite: false, transparent: true, fragmentShader: `precision highp float;varying vec3 vP;uniform float uFade;void main(){${near}if(nr*uFade<.4)discard;gl_FragColor=vec4(0.);}` }));
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, transparent: true, fragmentShader: `precision highp float;varying vec3 vP;${LIGHT}${NOISE}${FIELD}uniform mat3 uHM;uniform vec3 uHP,uDeep,uTip,uGlow;uniform vec4 uEl,uE2;uniform float uFl,uFade,uBlink,uPw,uBgOn,uLid;uniform sampler2D uBg;uniform vec2 uRes;
      float rg(vec3 p){return 1.-abs(2.*ns(p)-1.);}
      float el(vec2 p,vec2 c,vec2 r){p=(p-c)/r;return exp(-dot(p,p));}
      // The shape of her face, as a height map: brow, eye sockets, nose, cheekbones, lips, chin.
      float face(vec2 q){float x=abs(q.x);float h=0.;h+=.0085*el(vec2(x,q.y),vec2(0.,.116),vec2(.0085,.024));h+=.0062*el(vec2(x,q.y),vec2(0.,.0975),vec2(.012,.0085));h-=.0068*el(vec2(x,q.y),vec2(.036,.136),vec2(.024,.0125));h+=.0052*el(vec2(x,q.y),vec2(.034,.1575),vec2(.030,.0085));h+=.0060*el(vec2(x,q.y),vec2(.046,.100),vec2(.021,.017));h-=.0036*el(vec2(x,q.y),vec2(.040,.070),vec2(.016,.018));h+=.0060*el(vec2(x,q.y),vec2(0.,.0765),vec2(.0185,.0042));h+=.0064*el(vec2(x,q.y),vec2(0.,.0675),vec2(.0165,.0046));h-=.0042*el(vec2(x,q.y),vec2(0.,.0722),vec2(.021,.0016));h-=.0030*el(vec2(x,q.y),vec2(0.,.0565),vec2(.013,.0052));h+=.0046*el(vec2(x,q.y),vec2(0.,.0400),vec2(.014,.011));return h;}
      vec3 bg(vec2 o,float sp){vec2 u=gl_FragCoord.xy/uRes;return vec3(texture2D(uBg,u+o).r,texture2D(uBg,u+o*(1.+sp)).g,texture2D(uBg,u+o*(1.+2.*sp)).b);}
      void main(){${near}vec3 p=vP-uO,N,rn;float tn,d=F(p,N,tn);vec3 E=normalize(cameraPosition-vP),R=-E;float far=distance(vP,cameraPosition);
        if(uAmp>.001){rp(p,rn);N=normalize(N-(rn-N*dot(rn,N))*uAmp);}
        vec3 q=uHM*(p-uHP);float hd=step(length(q-vec3(0.,.12,.0)),.135)*smoothstep(-.01,.03,q.z);
        vec3 fl=p/uSc;float sw=ns(fl*vec3(5.,3.6,5.)+vec3(0.,uTime*1.1,0.)),s2=ns(fl*11.-vec3(0.,uTime*1.7,uTime*.6));
        if(uEl.z>.01){vec3 cl=floor(fl*15.+s2*.7);vec3 h=vec3(hh(cl),hh(cl+7.),hh(cl+13.))-.5;N=normalize(N+h*.7*uEl.z*(.25+.75*tn)*(1.-hd));}
        if(uE2.w>.01){vec3 cl=floor(fl*9.+(s2-.5)*1.1);vec3 h=vec3(hh(cl),hh(cl+5.),hh(cl+11.))-.5;N=normalize(N+h*.85*uE2.w*smoothstep(.05,.45,tn)*(1.-hd));} // earth: broken stone
        N=normalize(N+(vec3(sw,s2,ns(fl*5.+9.))-.5)*.10*(1.-uEl.z)*(1.-hd)+(vec3(s2,sw,s2)-.5)*.26*uE2.y);
        vec3 fN=vec3(0.);if(hd>.01){vec2 e=vec2(.0016,0.);float h0=face(q.xy),hx=(face(q.xy+e.xy)-h0)/e.x,hy=(face(q.xy+e.yx)-h0)/e.x;mat3 W=transpose(uHM);N=normalize(N-(normalize(W[0])*hx+normalize(W[1])*hy)*hd*1.15);}
        float nv=clamp(dot(N,E),0.,1.),fr=pow(1.-nv,2.8);vec2 vN=(viewMatrix*vec4(N,0.)).xy;
        // look inside: a bright nerve runs through every limb, seen at its true depth
        vec3 ro=cameraPosition-uO,wob=(vec3(sw,s2,1.-sw)-.5)*.05*uSc;float tz=dot(p-ro,R),core=0.,halo=0.,th=0.;vec4 a=vec4(uN[0].xyz,-uN[0].w);float ta=uT[0];
        for(int i=1;i<${NN};i++){vec4 b=uN[i];if(b.w<0.){a=vec4(b.xyz,-b.w);ta=uT[i];continue;}vec3 ba=b.xyz-a.xyz,oa=ro-a.xyz+wob;float bb=dot(ba,ba),br=dot(ba,R),bo=dot(ba,oa),ro2=dot(R,oa),h=clamp((bo-br*ro2)/max(bb-br*br,1e-5),0.,1.);vec3 g=oa-ba*h;float t=-dot(g,R),D=length(g+R*t),r=mix(a.w,b.w,h);
          float k=smoothstep(-.02,.02,t-tz+r*.9)*smoothstep(r*4.+.12,r*1.5,t-tz);float u=mix(ta,uT[i],h);float pl=.5+.5*sin(u*15.-uTime*6.);float e=D/(r*.15+.0025);core=max(core,exp(-e*e)*k*(.3+.9*pl*pl));halo=max(halo,exp(-D*D/(r*r*.36))*k*(.6+.4*pl));th=max(th,r);a=b;ta=uT[i];}
        float tt=clamp(tn*1.05+(sw-.5)*.45,0.,1.);vec3 alb=mix(uDeep,uTip,smoothstep(.05,.95,tt));float sh=mix(1.,shade(vP+N*.08),.6);
        // gel: soft light from above wraps round and glows through the thin parts
        float wrap=.5+.5*dot(N,uSunD);vec3 c=lit(alb,N,E,.95,.0)*(.45+.55*sh)+alb*(.32+.5*wrap*wrap)+alb*uGlow*pow(1.-nv,1.4)*.5;vec3 pt=pts(vP,N);c+=(alb+.06)*pt/(1.+.25*max(pt.r,max(pt.g,pt.b)));
        vec3 rd=reflect(R,N),rf=env(rd+(sw-.5)*.08);if(uBgOn>.5){vec2 rv=(viewMatrix*vec4(rd,0.)).xy;rf=mix(rf,bg(rv*.24,.0)*1.15,.6);}
        c+=rf*(.05+.85*fr);
        vec3 ir=.5+.5*cos(6.283*(nv*.85+sw*.4+tn*.35+vec3(0.,.3,.62)));c+=ir*pow(1.-nv,1.9)*.30;                       // oil-on-water edges
        c+=mix(uTip*1.6,uGlow,halo)*halo*.10+uGlow*core*(.32+.3*uPw)+vec3(1.)*core*core*(.05+.1*uPw);
        float cau=pow(rg(fl*vec3(6.,5.,6.)+vec3(0.,uTime*.5,s2)),16.)*pow(nv,1.5);c+=mix(uGlow,vec3(1.),.4)*cau*.22;                            // light bending into bright threads
        c+=uGlow*fr*.34;vec3 H=normalize(uSunD+E);c+=vec3(.95,.98,1.)*pow(max(dot(N,H),0.),420.)*2.6+vec3(.6,.7,.9)*pow(max(dot(N,H),0.),46.)*.16+vec3(.5,.6,.8)*pow(max(dot(N,normalize(vec3(-.35,.9,.2)+E*.7)),0.),90.)*.45;
        // fine jewelled lines at the wrists, ankles and collar
        float fw=fwidth(tn)+.0008,ln=0.;ln+=smoothstep(.0016+fw,.0016,abs(tn-.80))+smoothstep(.0007+fw,.0007,abs(tn-.812))*.6;ln+=0.*smoothstep(.06,.0,abs(fract((tn-.70)*0.+atan(N.x,N.z)*3.82)-.5)-.12)*step(abs(tn-.848),.013)*.6;ln*=min(1.,.004/fw)*(1.-hd);c=mix(c,mix(uGlow,vec3(1.),.45)*1.5,clamp(ln,0.,1.)*.55);
        float al=clamp(.50+.5*fr+.12*halo+.4*core+.16*smoothstep(.05,.16,th)+ln*.5+hd*.12,0.,1.);
        if(uEl.x>.01){float k=uEl.x*smoothstep(.0,.55,tn+.12)*(1.-hd*.7);float cr=pow(rg(fl*6.5+vec3(0.,-uTime*.55,0.)),9.)+pow(rg(fl*14.-vec3(0.,uTime*.9,0.)),12.)*.6;c=mix(c,vec3(.035,.02,.02)+c*.16,k*.85);c+=(vec3(3.2,.75,.08)*cr+vec3(1.1,.16,.02)*pow(sw,3.))*k*(.8+.5*uPw);al=mix(al,.97,k*.8);} // fire: black crust over embers
        if(uEl.y>.01){float tk=floor(uTime*17.),ar=pow(rg(fl*4.2+hh(vec3(tk))*9.),26.)+pow(rg(fl*8.5+hh(vec3(tk+3.))*9.),34.)*.8;c+=vec3(.9,1.25,2.6)*ar*uEl.y*(.35+1.1*tn)*(1.+uPw);}                     // lightning crawls over the skin
        if(uEl.z>.01){float k=uEl.z*smoothstep(.05,.6,tn+.1)*(1.-hd*.6);c=mix(c,vec3(.3,.52,.68)*(.3+.75*max(dot(N,normalize(vec3(.3,.9,.2))),0.))+rf*.5+c*.25,k*.62);c+=vec3(.4,.7,.9)*(fr*.5+pow(rg(fl*9.),14.)*.5)*k;al=mix(al,.94,k*.7);}
        if(uE2.x>.01){float w=pow(ns(fl*vec3(3.,9.,3.)+vec3(uTime*1.6,-uTime*2.4,0.)),2.);c+=vec3(.6,1.,.85)*w*uE2.x*.5;al*=1.-uE2.x*.42*smoothstep(.1,.7,tn)*(1.-w)*(1.-hd);}                     // wind: she thins into moving air
        if(uE2.y>.01){float ca=pow(rg(fl*8.+vec3(uTime*.6,uTime*.9,0.)),10.);vec3 bp=fl*17.+vec3(0.,-uTime*3.,0.);float bb=length(fract(bp)-.5),bs=step(.86,hh(floor(bp)));c+=vec3(.55,.9,1.)*ca*uE2.y*.5+vec3(.8,.95,1.)*bs*smoothstep(.05,.0,abs(bb-.26)-.03)*uE2.y*.6+vec3(1.)*pow(max(dot(N,H),0.),120.)*uE2.y;al*=1.-uE2.y*.2*(1.-fr);} // water: ripples and bubbles
        if(uE2.z>.01){float k=uE2.z*(.55+.45*smoothstep(.0,.35,tn));vec3 m=rf*1.55+vec3(.03,.035,.05)+uSunC*pow(max(dot(N,H),0.),90.)*2.4+pt*.7;m*=mix(vec3(.82,.88,1.),vec3(1.),fr);m*=.82+.36*smoothstep(.35,.65,sw);c=mix(c,m+uGlow*core*.12+uGlow*fr*.14,k*.94);al=mix(al,1.,k);}                                                    // metal: liquid chrome
        if(uE2.w>.01){float k=uE2.w*smoothstep(.02,.42,tn+.06)*(1.-hd*.75);float ck=pow(rg(fl*7.),20.)+pow(rg(fl*13.+3.),24.)*.6;vec3 st=mix(vec3(.10,.075,.055),vec3(.23,.16,.10),s2)*(.35+1.1*wrap)+pt*.12;c=mix(c,st+vec3(.9,.95,1.)*pow(max(dot(N,H),0.),30.)*.12,k*.9);c+=vec3(1.7,.85,.2)*ck*k*(.55+.45*sin(uTime*2.+tn*9.)+uPw*.6);al=mix(al,1.,k);}               // earth: stone with gold running through it
        // eyes
        if(hd>.01){float x=abs(q.x);vec2 ep=vec2(x-.0385,q.y-.1345-(x-.0385)*.30);float lid=.0118*max(uBlink,.06)*uLid;float up2=lid*(1.-pow(abs(ep.x)/.0215,2.)),dn=-lid*.62*(1.-pow(abs(ep.x)/.0215,2.));float in_=smoothstep(.0009,-.0009,ep.y-up2)*smoothstep(-.0009,.0009,ep.y-dn)*step(abs(ep.x),.0215);
          float ln2=(smoothstep(.0032,.0006,abs(ep.y-up2))*step(-.021,ep.x)*step(ep.x,.027)+smoothstep(.0016,.0003,abs(ep.y-dn))*.5)*step(abs(ep.x),.027);c=mix(c,uDeep*.12,clamp(ln2,0.,1.)*hd*.9);c*=1.-.35*el(ep,vec2(0.,.006),vec2(.026,.010))*(1.-in_)*hd;
          float ir2=length(ep-vec2(-.001,.0006));vec3 ey=mix(vec3(1.)*1.5+uGlow*.4,uGlow*(1.5+.9*sin(atan(ep.y,ep.x)*14.)*.3),smoothstep(.0112,.0085,ir2));ey=mix(ey,vec3(1.)*2.6+uGlow*1.6,smoothstep(.0046,.0028,ir2));ey+=vec3(2.)*smoothstep(.0022,.0008,length(ep-vec2(.0036,.0042)));c=mix(c,ey*(1.+.6*uPw),in_*hd);al=max(al,in_*hd);
          float lp=smoothstep(1.,.75,length((q.xy-vec2(0.,.0722))/vec2(.0205,.0092)));c=mix(c,mix(uTip,uGlow,.35)*(.55+.8*wrap)+vec3(1.)*pow(max(dot(N,H),0.),70.)*.8,lp*hd*.5);}
        c=mix(c,vec3(1.5),uFl*.6);
        {float fk=smoothstep(3.5,8.,far);al=max(al,fk*.86);c+=(uGlow*.42+alb*.35)*fk*(.35+fr)*(1.-hd*.3);} // from the playing camera she stays solid and bright
        if(uBgOn>.5){vec3 g=bg(-vN*(.085/max(1.,far*.22)),.10);g=min(g,vec3(5.))*mix(vec3(1.),alb*2.2+.32,.62);c=c*al+g*(1.-al)*.92;al=1.;}
        gl_FragColor=vec4(c,al*nr*uFade);}` }));
    const wg = new THREE.BufferGeometry(); this.wa = new THREE.BufferAttribute(new Float32Array(2 * WU * WV * 3), 3).setUsage(THREE.DynamicDrawUsage); wg.setAttribute('position', this.wa); const uv = [], ix = []; for (let s = 0; s < 2; s++) for (let i = 0; i < WU; i++) for (let j = 0; j < WV; j++) { uv.push(i / (WU - 1), j / (WV - 1)); if (i < WU - 1 && j < WV - 1) { const o = s * WU * WV + i * WV + j; ix.push(o, o + 1, o + WV, o + 1, o + WV + 1, o + WV); } } wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setIndex(ix);
    this.web = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: { ...u, uW: this.uW = { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 q;varying vec3 vP;void main(){q=uv;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `precision highp float;varying vec2 q;varying vec3 vP;uniform vec3 uGlow,uTip,uDeep;uniform float uW,uTime,uFade;${NOISE}void main(){vec3 N=cross(dFdx(vP),dFdy(vP));N/=max(length(N),1e-9);vec3 E=normalize(cameraPosition-vP);float fr=pow(1.-abs(dot(N,E)),2.);float e=max(smoothstep(.86,1.,q.x),0.);float v=pow(.5+.5*cos(q.y*31.4),18.)*smoothstep(0.,.3,q.x);float n=ns(vP*3.+uTime);vec3 c=mix(uDeep,uTip,q.x)*1.3+uGlow*(fr*.7+e*1.2+v*.55*(.5+n));gl_FragColor=vec4(c,(.3+.35*fr+.4*e+.25*v)*uW*uFade);}` }));
    for (const [m, o] of [[this.pre, 26], [this.web, 25], [this.mesh, 27]]) { m.frustumCulled = false; m.renderOrder = o; m.visible = false; scene.add(m); } this.hv = new SheetView(scene, hair(), u, 'hair'); this.sv = new SheetView(scene, sash(), u, 'sash');
  }
  show(g, S, look, flash, fade, pw) {
    const u = this.u; u.uN.value = g.N; u.uT.value = g.T; u.uO.value.copy(g.o); u.uH.value = g.H; u.uHx.value = g.Hx; u.uHy.value = g.Hy; u.uSc.value = S; u.uMelt.value = 1 / ((0.026 + 0.045 * clamp(g.val('melt'), 0, 1) + 0.012 * clamp(g.val('ball'), 0, 1)) * S); u.uAmp.value = clamp(Math.abs(g.val('amp')), 0, 1) * 0.07 * S; u.uHM.value.copy(g.head); u.uHP.value.copy(g.hp); u.uFl.value = flash; u.uFade.value = fade; u.uPw.value = pw; const b = (g.t * 0.27) % 1; u.uBlink.value = b > 0.965 ? Math.abs(b - 0.9825) / 0.0175 : 1;
    for (const k of ['uDeep', 'uTip', 'uGlow']) u[k].value.fromArray(look[k]); u.uEl.value.fromArray(look.el); u.uE2.value.fromArray(look.el, 4); u.uLid.value = 1 - 0.42 * clamp(pw * 1.5, 0, 1); u.uBg.value = G.bg || null; u.uBgOn.value = G.bg && !G.low ? 1 : 0; if (G.bg) u.uRes.value.set(G.bgW, G.bgH); g.hair.weave(); g.sash.weave(); this.hv.show(g.hair); this.sv.show(g.sash); this.uW.value = clamp(g.webW * 1.3, 0, 1); this.wa.array.set(g.webs); this.wa.needsUpdate = true; this.on = true;
  }
  end() { this.hv.m.visible = this.sv.m.visible = !!this.on; this.pre.visible = this.mesh.visible = !!this.on; this.web.visible = !!this.on && this.uW.value > 0.04; this.on = false; }
}
void UP;
