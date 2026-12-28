// Random city: layout, collision, ray casting and the single-draw-call city renderer.
import { V, G, rng, clamp } from './util.js';
import { drawCity, driveCars } from './cityview.js';
import { plantGrove, topAt } from './grove.js';

export const PITCH = 64, LOT = 40, STREET = 24;
const CELL = 32;

export const THEMES = {
  neon:   { top: 0x03040f, hor: 0x2a2a56, fog: 0x161a30, base: 0x4a4e5a, roof: 0x2a2d38, trimA: 0x2f8bff, trimB: 0xd23cff, winA: 0xffc078, winB: 0x9fcaff, ground: 0x14161f, sun: 0xdfe4ff, light: 0, sunC: 0x8494c0, skyC: 0x18213c, gndC: 0x2a1a20, ex: 1.35 },
  acid:   { top: 0x020a10, hor: 0x1c464c, fog: 0x10262c, base: 0x474e50, roof: 0x262e30, trimA: 0x1fe0b8, trimB: 0x3a8dff, winA: 0xffcf8a, winB: 0xb0fff0, ground: 0x10181a, sun: 0xdffff6, light: 0, sunC: 0x86b0b0, skyC: 0x12282f, gndC: 0x1e2220, ex: 1.35 },
  royal:  { top: 0x08030f, hor: 0x5e2c44, fog: 0x2a1628, base: 0x544a50, roof: 0x302a30, trimA: 0xff4a9a, trimB: 0x8a6cff, winA: 0xffb06a, winB: 0xffd0e4, ground: 0x18121c, sun: 0xffe0ee, light: 0, sunC: 0xb294b4, skyC: 0x231830, gndC: 0x341c20, ex: 1.35 },
  sunset: { top: 0x2a3a7a, hor: 0xff9058, fog: 0xc07068, base: 0x6a5668, roof: 0x5a4860, trimA: 0xffb46a, trimB: 0xff7a7a, winA: 0xffd090, winB: 0xffb070, ground: 0x2c2430, sun: 0xffe6b0, light: 0.45, sunC: 0xffa060, skyC: 0x5a5a98, gndC: 0x4a2c3c, ex: 0.95 },
  grove:  { top: 0x04030f, hor: 0x1c5a5e, fog: 0x0f2a34, base: 0x6a5a68, roof: 0x3a2a44, trimA: 0x2affd0, trimB: 0xc65cff, winA: 0xff8a5c, winB: 0x5cc8ff, ground: 0x12241c, sun: 0xc8fff0, light: 0.08, sunC: 0x6fb4b0, skyC: 0x1a2450, gndC: 0x14403a, ex: 1.35, wet: 0.12 },
  dusk:   { top: 0x2a1a5a, hor: 0xf09a78, fog: 0x5a4a7a, base: 0x8a6a62, roof: 0x5a3a4a, trimA: 0xffd05a, trimB: 0xff5a9a, winA: 0xff7a4a, winB: 0x8a7aff, ground: 0x2a2a1c, sun: 0xffe0b0, light: 0.4, sunC: 0xffb070, skyC: 0x4a5a9a, gndC: 0x3a4440, ex: 0.95, wet: 0.08 },
  day:    { top: 0x2a6ac8, hor: 0xc4dcf0, fog: 0xa8c4dc, base: 0xb8bec8, roof: 0x9aa4b0, trimA: 0xffffff, trimB: 0xe8f0ff, winA: 0x5a7ea0, winB: 0x6a8eb0, ground: 0x565c64, sun: 0xffffff, light: 1, sunC: 0xfff0d8, skyC: 0x6a98cc, gndC: 0x6a6a68, ex: 0.72 },
};

export class City {
  constructor(seed, opt = {}) {
    this.seed = seed;
    this.n = Math.max(13, opt.n || 13); // the city repeats every n blocks, forever in every direction
    this.theme = THEMES[opt.theme] || THEMES.neon;
    this.world = opt.world; this.arena = opt.arena || 0; this.rain = opt.rain;
    this.half = (this.n * PITCH) / 2; this.W = this.n * PITCH; this.nc = this.n * 2;
    this.boxes = []; this.deco = [];
    this.grid = new Map();
    this.maxH = 0;
    this.top = 0; if (this.world === 'grove') plantGrove(this, rng(this.seed)); else this.build();
    this.index(); this.makeRails(rng(this.seed + 5));
    this.mesh();
  }

  // Centre of block (i, j), and the crossing at its low corner.
  bx(i) { return -this.half + (i + 0.5) * PITCH; }
  cx(i) { return -this.half + i * PITCH; }

  build() {
    const r = rng(this.seed), n = this.n, mid = (n - 1) / 2;
    const tall = [];
    const add = (x, z, w, d, y0, y1, kind = 0) => {
      const m = Math.min(w, d), q = r(); const rad = kind === 9 ? 0 : kind === 1 ? 2.2 : q < 0.42 ? m * 0.5 : q < 0.72 ? m * 0.36 : Math.min(m * 0.26, 7); const b = { rad, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, kind, seed: r() * 97, mix: r() };
      this.boxes.push(b); this.maxH = Math.max(this.maxH, kind === 9 ? 0 : y1); return b;
    };
    const deco = (x, z, w, d, y0, y1, kind) => this.deco.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, kind, seed: r() * 97, mix: r() });
    this.heights = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = this.bx(i), z = this.bx(j);
      const c = Math.max(Math.abs(i - mid), Math.abs(j - mid));
      const down = 0.5 + 0.28 * Math.cos((i - mid) / n * 6.283) + 0.22 * Math.cos((j - mid) / n * 6.283 * 2 + 1); // districts rise and fall
      if (this.arena && c < this.arena) { this.heights[i * n + j] = 0; continue; }
      const roll = r();
      let top = 0;
      if (roll < 0.09) {                                    // park with low pavilions
        for (let k = 0; k < 3; k++) add(x + r.range(-13, 13), z + r.range(-13, 13), r.range(5, 9), r.range(5, 9), 0, r.range(3, 8));
        top = 6;
      } else if (roll < 0.34) {                             // stepped tower
        const h = r.range(60, 95) + down * 55;
        const q = r() < 0.6 ? 0.5 : 0.34; [[38, 0, 0.3], [28, 0.3, 0.72], [18, 0.72, 1]].forEach(([w, a, b]) => { add(x, z, w, w, h * a, h * b).rad = w * q; });
        deco(x, z, 0.8, 0.8, h, h + 16, 3); top = h * 0.3; tall.push([x, z]);
      } else if (roll < 0.58) {                             // two slabs with an alley to swing through
        const v = r() < 0.5, h1 = r.range(28, 80) + down * 35, h2 = r.range(28, 80) + down * 35;
        if (v) { add(x - 12, z, 14, 38, 0, h1); add(x + 12, z, 14, 38, 0, h2); }
        else { add(x, z - 12, 38, 14, 0, h1); add(x, z + 12, 38, 14, 0, h2); }
        top = Math.min(h1, h2);
      } else if (roll < 0.8) {                              // four small blocks
        top = 99;
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const h = r.range(14, 48) + down * 22; top = Math.min(top, h); add(x + a * 11.5, z + b * 11.5, 15, 15, 0, h); }
      } else {                                              // one big block
        const h = r.range(34, 88) + down * 40, w = r.range(26, 38), d = r.range(26, 38);
        add(x, z, w, d, 0, h); top = h;
        if (r() < 0.6) add(x + r.range(-5, 5), z + r.range(-5, 5), 10, 10, h, h + r.range(5, 14));
      }
      this.heights[i * n + j] = top;
    }
    // Sky bridges over some streets: landing spots, and things to swing under.
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) {
      const a = this.heights[i * n + j];
      if (r() < 0.2) { const b = this.heights[(i + 1) * n + j], h = Math.min(a, b); if (h > 26) add(this.bx(i) + PITCH / 2, this.bx(j), STREET + 6, 5, h * 0.7, h * 0.7 + 3, 1); }
      if (r() < 0.2) { const b = this.heights[i * n + j + 1], h = Math.min(a, b); if (h > 26) add(this.bx(i), this.bx(j) + PITCH / 2, 5, STREET + 6, h * 0.7, h * 0.7 + 3, 1); }
    }
    // Signs on walls and clutter on roofs (scenery only).
    for (const b of this.boxes.slice()) {
      const w = b.x1 - b.x0, d = b.z1 - b.z0, h = b.y1 - b.y0;
      if (b.kind === 0 && h > 22 && r() < 0.55) {
        const side = r.int(0, 3), sw = r.range(3, 5), sh = Math.min(h * 0.5, r.range(9, 22)), y = b.y0 + r.range(h * 0.25, h - sh - 1);
        const ox = r.range(-0.3, 0.3);
        if (side < 2) { const s = side ? b.x1 + 0.25 : b.x0 - 0.25; deco(s, (b.z0 + b.z1) / 2 + ox * d, 0.5, sw, y, y + sh, 2); }
        else { const s = side === 3 ? b.z1 + 0.25 : b.z0 - 0.25; deco((b.x0 + b.x1) / 2 + ox * w, s, sw, 0.5, y, y + sh, 2); }
      }
    }
    for (const b of this.boxes.slice()) if (b.kind === 0 && b.x1 - b.x0 > 12 && r() < 0.8) for (let q = r.int(1, 3); q > 0; q--) { const w = r.range(1.6, 3.6), d = r.range(1.6, 3.6), x = r.range(b.x0 + 4, b.x1 - 4), z = r.range(b.z0 + 4, b.z1 - 4); if (!this.boxes.some((o) => o !== b && x > o.x0 - 2 && x < o.x1 + 2 && z > o.z0 - 2 && z < o.z1 + 2 && o.y0 <= b.y1 && o.y1 > b.y1)) deco(x, z, w, d, b.y1, b.y1 + r.range(0.9, 2.1), 5); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const q of [-8, 8]) for (const sd of [-1, 1]) { const e = this.cx(i) + sd * 12.9, al = this.bx(j) + q; for (const v of [0, 1]) { const x = v ? al : e, z = v ? e : al, hx = v ? 0 : -sd * 0.9, hz = v ? -sd * 0.9 : 0; deco(x, z, 0.2, 0.2, 0, 6.6, 6); deco(x + hx, z + hz, v ? 0.35 : 1.7, v ? 1.7 : 0.35, 6.5, 6.75, 6); } }
    // Far skyline, so the city never seems to end.
    for (let k = 0; k < 170; k++) {
      const a = (k / 170) * Math.PI * 2 + r.range(-0.02, 0.02), R = 470 + r.range(0, 230); // moves with you, always on the horizon
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      deco(x, z, r.range(24, 46), r.range(24, 46), 0, r.range(40, 170), 4);
    }
  }

  index() {
    this.boxes.forEach((b) => {
      for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++) for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
        const k = i * 4096 + j; let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); a.push(b);
      }
    });
  }

  // The city is a tile that repeats. Cells wrap, and boxes come back shifted into the copy you are standing in.
  cell(i, j) { const n = this.nc, h = this.n, I = ((((i + h) % n) + n) % n) - h, J = ((((j + h) % n) + n) % n) - h; this.ox = (i - I) * CELL; this.oz = (j - J) * CELL; return this.grid.get(I * 4096 + J); }
  wrap(d) { return d - this.W * Math.round(d / this.W); }
  hit(x0, y0, z0, x1, y1, z1) {
    const i1 = Math.floor(x1 / CELL), j1 = Math.floor(z1 / CELL);
    for (let i = Math.floor(x0 / CELL); i <= i1; i++) for (let j = Math.floor(z0 / CELL); j <= j1; j++) {
      const a = this.cell(i, j); if (!a) continue; const X = this.ox, Z = this.oz;
      for (let k = 0; k < a.length; k++) { const b = a[k]; if (x0 - X < b.x1 && x1 - X > b.x0 && z0 - Z < b.z1 && z1 - Z > b.z0 && y0 < b.y1 && y1 > b.y0) return b; }
    }
    return null;
  }

  // Ray against the buildings and the ground, walking cell by cell. Returns distance, or Infinity.
  ray(o, d, max) {
    let best = max, box = null, ax = 0, sg = 0; const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
    let i = Math.floor(o.x / CELL), j = Math.floor(o.z / CELL), tx = ((d.x > 0 ? i + 1 : i) * CELL - o.x) * ix, tz = ((d.z > 0 ? j + 1 : j) * CELL - o.z) * iz, t = 0; const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, dx = Math.abs(CELL * ix), dz = Math.abs(CELL * iz);
    for (let g = 0; g < 80 && t < best; g++) {
      const A = this.cell(i, j); if (A) { const px = o.x - this.ox, pz = o.z - this.oz; for (let k = 0; k < A.length; k++) {
        const b = A[k]; let a = (b.x0 - px) * ix, c = (b.x1 - px) * ix, t0 = Math.min(a, c), t1 = Math.max(a, c), x = 0; a = (b.z0 - pz) * iz; c = (b.z1 - pz) * iz;
        const z0 = Math.min(a, c); if (z0 > t0) { t0 = z0; x = 2; } t1 = Math.min(t1, Math.max(a, c)); if (t0 > t1 || t0 > best || t1 < 0) continue;
        a = (b.y0 - o.y) * iy; c = (b.y1 - o.y) * iy; const y0 = Math.min(a, c); if (y0 > t0) { t0 = y0; x = 1; } t1 = Math.min(t1, Math.max(a, c)); if (t0 > t1 || t0 < 0 || t0 >= best) continue;
        best = t0; box = b; ax = x; sg = x === 0 ? -Math.sign(d.x) : x === 1 ? -Math.sign(d.y) : -Math.sign(d.z);
      } }
      if (tx < tz) { t = tx; tx += dx; i += sx; } else { t = tz; tz += dz; j += sz; }
    }
    if (d.y < 0) { const q = -o.y * iy; if (q >= 0 && q < best) { best = q; box = null; ax = 1; sg = 1; } }
    this.rayBox = box; this.rayAxis = ax; this.raySign = sg; return best < max ? best : Infinity;
  }

  clear(a, b) { const d = V().subVectors(b, a), l = d.length(); if (l < 0.01) return true; d.multiplyScalar(1 / l); return this.ray(a, d, l - 0.5) === Infinity; }

  // Highest surface under a point (ignoring anything above y).
  floor(x, z, y = 1e9) {
    let h = 0; const a = this.cell(Math.floor(x / CELL), Math.floor(z / CELL)); x -= this.ox; z -= this.oz;
    if (a) for (const b of a) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 > h && this.edge(b, x, z) < 0) { const q = b.dome ? topAt(b, x, z) : b.y1; if (q <= y + 0.5 && q > h) h = q; }
    return h;
  }

  // Distance from a point to a rounded building outline (negative inside). Fills this.sx / this.sz with the way out.
  edge(b, x, z) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, dx = x - cx, dz = z - cz, qx = Math.abs(dx) - (b.x1 - cx - b.rad), qz = Math.abs(dz) - (b.z1 - cz - b.rad), gx = dx < 0 ? -1 : 1, gz = dz < 0 ? -1 : 1;
    if (qx > 0 && qz > 0) { const l = Math.hypot(qx, qz) || 1e-6; this.sx = (gx * qx) / l; this.sz = (gz * qz) / l; return l - b.rad; } if (qx > qz) { this.sx = gx; this.sz = 0; return qx - b.rad; } this.sx = 0; this.sz = gz; return qz - b.rad;
  }
  // Building closest to swallowing an upright body. Fills this.nd (distance), this.nx, this.nz.
  near(x, z, r, y0, y1) {
    let best = null; this.nd = r; const i1 = Math.floor((x + r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = Math.floor((x - r) / CELL); i <= i1; i++) for (let j = Math.floor((z - r) / CELL); j <= j1; j++) { const a = this.cell(i, j); if (!a) continue; const X = x - this.ox, Z = z - this.oz; for (const b of a) if (y0 < b.y1 && y1 > b.y0 && X + r > b.x0 && X - r < b.x1 && Z + r > b.z0 && Z - r < b.z1) { const d = this.edge(b, X, Z); if (d < this.nd) { if (b.dome) { const q = topAt(b, X, Z); if (y0 >= q) continue; this.top = q; } else this.top = b.y1; this.nd = d; best = b; this.nx = this.sx; this.nz = this.sz; } } }
    return best;
  }
  // Move a body (radius r, half height h) and slide along whatever it touches.
  // out: { ground, nx, nz, wall, ceil }
  move(pos, vel, r, h, dt, out) {
    out.ground = false; out.wall = null; out.nx = out.nz = 0; out.ceil = false; out.step = false; out.impact = 0; out.on = null; out.fall = 0;
    const sp = vel.length(), n = Math.max(1, Math.ceil((sp * dt) / (r * 0.8))), s = dt / n;
    for (let i = 0; i < n; i++) {
      pos.x += vel.x * s; pos.z += vel.z * s;
      for (let q = 0; q < 3; q++) {
        const b = this.near(pos.x, pos.z, r, pos.y - h + 0.03, pos.y + h - 0.03); if (!b) break; const nx = this.nx, nz = this.nz, push = r - this.nd + 0.002, top = this.top;
        if (top - (pos.y - h) < (b.dome ? 2.4 : 1.3) && !this.near(pos.x, pos.z, r, top + 0.03 + (b.dome ? 0.7 : 0), top + h * 2)) { pos.y = top + h + 0.02; if (b.dome) out.ground = true, out.on = b; if (vel.y < 0) vel.y = 0; out.step = true; continue; }
        pos.x += nx * push; pos.z += nz * push; const vn = vel.x * nx + vel.z * nz; if (vn < 0) { vel.x -= nx * vn; vel.z -= nz * vn; out.impact = Math.max(out.impact, -vn); } out.wall = b; out.nx = nx; out.nz = nz;
      }
      const f0 = pos.y - h, c0 = pos.y + h; pos.y += vel.y * s; const b = this.near(pos.x, pos.z, r * 0.8, pos.y - h, pos.y + h);
      if (b) { const top = this.top; if (vel.y <= 0 && f0 >= top - (b.dome ? 1.6 : 0.7)) { pos.y = top + h; out.ground = true; out.on = b; out.fall = Math.max(out.fall, -vel.y); vel.y = 0; } else if (vel.y > 0 && c0 <= b.y0 + 0.7) { pos.y = b.y0 - h - 0.002; out.ceil = true; vel.y = 0; } }
      if (pos.y - h < 0) { pos.y = h; if (vel.y < 0) vel.y = 0; out.ground = true; }
    }
    return out;
  }

  // Light rails strung along the streets. Land on one and you ride it.
  makeRails(r) {
    this.rails = []; const n = this.n; for (const ax of [0, 1]) for (let i = 0; i < n; i++) { let j = r.int(0, 2); while (j < n - 1) { const len = r.int(2, 4), h = r.range(9, 30), side = r.pick([-6.5, 6.5]); if (r() < 0.62) for (let k = j; k < Math.min(n, j + len); k++) { const c = this.cx(i) + side, a = this.cx(k), b = this.cx(k + 1), P = (t) => ax ? V(a + (b - a) * t, h - Math.sin(t * Math.PI) * 2.6, c) : V(c, h - Math.sin(t * Math.PI) * 2.6, a + (b - a) * t); let ok = true; for (let t = 0; t <= 1; t += 0.05) { const p = P(t); if (this.hit(p.x - 1.4, p.y - 1, p.z - 1.4, p.x + 1.4, p.y + 4, p.z + 1.4)) { ok = false; break; } } if (ok) this.rails.push({ ax, a, b, c, h, k, id: `${ax}:${i}:${side}:${h}` }); } j += len + r.int(1, 2); } }
  }
  railAt(R, t, o) { const s = R.a + (R.b - R.a) * t, y = R.h - Math.sin(t * Math.PI) * 2.6; return R.ax ? o.set(s, y, R.c) : o.set(R.c, y, s); }
  // Rail close enough to grab, with where along it.
  rail(p, reach) { for (const R of this.rails) { const s = R.ax ? p.x : p.z, c = R.ax ? p.z : p.x, dc = this.wrap(c - R.c); if (Math.abs(dc) > reach) continue; const oc = c - dc - R.c, m = (R.a + R.b) / 2, ds = this.wrap(s - m), os = s - ds - m; if (Math.abs(ds) > (R.b - R.a) / 2) continue; const t = 0.5 + ds / (R.b - R.a), y = R.h - Math.sin(t * Math.PI) * 2.6; if (Math.abs(p.y - y) < reach) { this.rt = t; return this.shift(R, os, oc); } } return null; }
  shift(R, os, oc) { return { ...R, a: R.a + os, b: R.b + os, c: R.c + oc, os, oc }; }
  // The rail that carries on from this one, if there is one.
  nextRail(R, dir) { const q = this.rails.find((x) => x.id === R.id && x.k === (((R.k + dir) % this.n) + this.n) % this.n); return q && this.shift(q, (dir > 0 ? R.b : R.a - PITCH) - q.a, R.oc || 0); }

  mesh() { drawCity(this); }
  update(cam, hero) { if ((this.sN = (this.sN || 0) - 1) < 0) { this.sN = 40; this.sort(cam); } this.U.uTime.value = G.time % 3600; this.U.uCam.value.copy(cam); this.ground.position.set(cam.x, 0, cam.z); this.tick?.(cam);  this.U.uHero.value.copy(hero); driveCars(this, cam, G.time % 3600, G.fx); }
  // Nearest buildings are drawn first, so hidden ones cost almost nothing.
  sort(cam) {
    for (const g of this.geos) { const L = g.list; for (const b of L) { const x = Math.abs(this.wrap((b.x0 + b.x1) / 2 - cam.x)) - (b.x1 - b.x0) / 2, z = Math.abs(this.wrap((b.z0 + b.z1) / 2 - cam.z)) - (b.z1 - b.z0) / 2; b.d = b.kind === 4 || b.far ? 1e9 : Math.max(x, 0) ** 2 + Math.max(z, 0) ** 2; } L.sort((a, b) => a.d - b.d); const LD = g.lod ? L.filter((b) => (b.d < 105 * 105) === (g.lod === 1)) : L; if (g.lod) g.instanceCount = LD.length; const P = g.attributes.aPos, S = g.attributes.aSize, I = g.attributes.aInfo; LD.forEach((b, i) => { P.setXYZ(i, b.x0, b.y0, b.z0); S.setXYZ(i, b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0); this.info ? I.setXYZW(i, ...this.info(b)) : I.setXYZW(i, b.seed, b.mix, b.kind, b.rad ?? -1); }); P.needsUpdate = S.needsUpdate = I.needsUpdate = true; if (g.near) g.instanceCount = L.filter((b) => b.d < 170 * 170).length; }
  }
  dispose() { this.group.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); this.group.removeFromParent(); }

  // Open spot at street level or on a roof near (x, z).
  spot(x, z, out) {
    return out.set(x, this.floor(x, z) + 1.5, z);
  }
}
