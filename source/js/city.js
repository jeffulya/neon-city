// Random city: layout, collision, ray casting and the single-draw-call city renderer.
import { V, G, rng, clamp } from './util.js';
import { drawCity } from './cityview.js';

export const PITCH = 64, LOT = 40, STREET = 24;
const CELL = 32;

export const THEMES = {
  neon:   { top: 0x03040f, hor: 0x2c2468, fog: 0x141638, base: 0x39415e, roof: 0x232942, trimA: 0x2f8bff, trimB: 0xd23cff, winA: 0xffc078, winB: 0x9fcaff, ground: 0x14161f, sun: 0xdfe4ff, light: 0, sunC: 0x7088d8, skyC: 0x131a44, gndC: 0x231238, ex: 1.35 },
  acid:   { top: 0x020a10, hor: 0x125058, fog: 0x0a2a33, base: 0x33474c, roof: 0x1c2f33, trimA: 0x1fe0b8, trimB: 0x3a8dff, winA: 0xffcf8a, winB: 0xb0fff0, ground: 0x10181a, sun: 0xdffff6, light: 0, sunC: 0x66b8b8, skyC: 0x0c2c38, gndC: 0x10262a, ex: 1.35 },
  royal:  { top: 0x08030f, hor: 0x6a2050, fog: 0x2c1034, base: 0x4a3c56, roof: 0x2c2036, trimA: 0xff4a9a, trimB: 0x8a6cff, winA: 0xffb06a, winB: 0xffd0e4, ground: 0x18121c, sun: 0xffe0ee, light: 0, sunC: 0xb080c8, skyC: 0x24123c, gndC: 0x341428, ex: 1.35 },
  sunset: { top: 0x2a3a7a, hor: 0xff9058, fog: 0xc07068, base: 0x6a5668, roof: 0x5a4860, trimA: 0xffb46a, trimB: 0xff7a7a, winA: 0xffd090, winB: 0xffb070, ground: 0x2c2430, sun: 0xffe6b0, light: 0.45, sunC: 0xffa060, skyC: 0x5a5a98, gndC: 0x4a2c3c, ex: 0.95 },
  day:    { top: 0x2a6ac8, hor: 0xc4dcf0, fog: 0xa8c4dc, base: 0xb8bec8, roof: 0x9aa4b0, trimA: 0xffffff, trimB: 0xe8f0ff, winA: 0x5a7ea0, winB: 0x6a8eb0, ground: 0x565c64, sun: 0xffffff, light: 1, sunC: 0xfff0d8, skyC: 0x6a98cc, gndC: 0x6a6a68, ex: 0.72 },
};

export class City {
  constructor(seed, opt = {}) {
    this.seed = seed;
    this.n = opt.n || 9;
    this.theme = THEMES[opt.theme] || THEMES.neon;
    this.arena = opt.arena || 0;
    this.half = (this.n * PITCH) / 2;
    this.boxes = []; this.deco = [];
    this.grid = new Map();
    this.maxH = 0;
    this.build();
    this.index();
    this.mesh();
  }

  // Centre of block (i, j), and the crossing at its low corner.
  bx(i) { return -this.half + (i + 0.5) * PITCH; }
  cx(i) { return -this.half + i * PITCH; }

  build() {
    const r = rng(this.seed), n = this.n, mid = (n - 1) / 2;
    const tall = [];
    const add = (x, z, w, d, y0, y1, kind = 0) => {
      const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, kind, seed: r() * 97, mix: r() };
      this.boxes.push(b); this.maxH = Math.max(this.maxH, kind === 9 ? 0 : y1); return b;
    };
    const deco = (x, z, w, d, y0, y1, kind) => this.deco.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, kind, seed: r() * 97, mix: r() });
    this.heights = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = this.bx(i), z = this.bx(j);
      const c = Math.max(Math.abs(i - mid), Math.abs(j - mid));
      const down = 1 - c / (mid + 1);                      // taller toward the centre
      if (this.arena && c < this.arena) { this.heights[i * n + j] = 0; continue; }
      const roll = r();
      let top = 0;
      if (roll < 0.09) {                                    // park with low pavilions
        for (let k = 0; k < 3; k++) add(x + r.range(-13, 13), z + r.range(-13, 13), r.range(5, 9), r.range(5, 9), 0, r.range(3, 8));
        top = 6;
      } else if (roll < 0.34) {                             // stepped tower
        const h = r.range(60, 95) + down * 55;
        add(x, z, 38, 38, 0, h * 0.3); add(x, z, 28, 28, h * 0.3, h * 0.72); add(x, z, 18, 18, h * 0.72, h);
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
    for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) for (const q of [-8, 8]) for (const sd of [-1, 1]) { const e = this.cx(i) + sd * 12.9, al = this.bx(j) + q; for (const v of [0, 1]) { const x = v ? al : e, z = v ? e : al, hx = v ? 0 : -sd * 0.9, hz = v ? -sd * 0.9 : 0; deco(x, z, 0.2, 0.2, 0, 6.6, 6); deco(x + hx, z + hz, v ? 0.35 : 1.7, v ? 1.7 : 0.35, 6.5, 6.75, 6); } }
    // Invisible city limit. It shows itself only when you get close.
    const H = this.half + 14, T = 20;
    this.limit = H;
    add(-H - T / 2, 0, T, H * 2 + T * 2, 0, 600, 9); add(H + T / 2, 0, T, H * 2 + T * 2, 0, 600, 9);
    add(0, -H - T / 2, H * 2, T, 0, 600, 9); add(0, H + T / 2, H * 2, T, 0, 600, 9);
    // Far skyline, so the city never seems to end.
    for (let k = 0; k < 170; k++) {
      const a = (k / 170) * Math.PI * 2 + r.range(-0.02, 0.02), R = this.half * 1.42 + r.range(20, 230);
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      if (Math.max(Math.abs(x), Math.abs(z)) < H + 30) continue;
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

  // First box that overlaps the given bounds.
  hit(x0, y0, z0, x1, y1, z1) {
    const i1 = Math.floor(x1 / CELL), j1 = Math.floor(z1 / CELL);
    for (let i = Math.floor(x0 / CELL); i <= i1; i++) for (let j = Math.floor(z0 / CELL); j <= j1; j++) {
      const a = this.grid.get(i * 4096 + j); if (!a) continue;
      for (let k = 0; k < a.length; k++) { const b = a[k]; if (x0 < b.x1 && x1 > b.x0 && z0 < b.z1 && z1 > b.z0 && y0 < b.y1 && y1 > b.y0) return b; }
    }
    return null;
  }

  // Ray against every box and the ground. Returns distance, or Infinity. Fills this.rayBox / this.rayN.
  ray(o, d, max, skipLimit = false) {
    let best = max, box = null, ax = 0, sg = 0;
    const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9), B = this.boxes;
    for (let k = 0; k < B.length; k++) {
      const b = B[k]; if (skipLimit && b.kind === 9) continue;
      let a = (b.x0 - o.x) * ix, c = (b.x1 - o.x) * ix, t0 = Math.min(a, c), t1 = Math.max(a, c), x = 0;
      a = (b.z0 - o.z) * iz; c = (b.z1 - o.z) * iz;
      const z0 = Math.min(a, c); if (z0 > t0) { t0 = z0; x = 2; } t1 = Math.min(t1, Math.max(a, c)); if (t0 > t1 || t0 > best || t1 < 0) continue;
      a = (b.y0 - o.y) * iy; c = (b.y1 - o.y) * iy;
      const y0 = Math.min(a, c); if (y0 > t0) { t0 = y0; x = 1; } t1 = Math.min(t1, Math.max(a, c));
      if (t0 > t1 || t0 < 0 || t0 >= best) continue;
      best = t0; box = b; ax = x; sg = x === 0 ? -Math.sign(d.x) : x === 1 ? -Math.sign(d.y) : -Math.sign(d.z);
    }
    if (d.y < 0) { const t = -o.y * iy; if (t >= 0 && t < best) { best = t; box = null; ax = 1; sg = 1; } }
    this.rayBox = box; this.rayAxis = ax; this.raySign = sg;
    return best < max ? best : Infinity;
  }

  clear(a, b) { const d = V().subVectors(b, a), l = d.length(); if (l < 0.01) return true; d.multiplyScalar(1 / l); return this.ray(a, d, l - 0.5) === Infinity; }

  // Highest surface under a point (ignoring anything above y).
  floor(x, z, y = 1e9) {
    let h = 0; const a = this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
    if (a) for (const b of a) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y + 0.5 && b.y1 > h) h = b.y1;
    return h;
  }

  // Move a body (half extents r, h) and slide along whatever it touches.
  // out: { ground, nx, nz, wall, ceil }
  move(pos, vel, r, h, dt, out) {
    out.ground = false; out.wall = null; out.nx = out.nz = 0; out.ceil = false; out.step = false;
    // Already overlapping something (a cable pull or a boss shoved us)? Leave by the nearest face.
    const e = 0.004, B = this.hit(pos.x - r, pos.y - h, pos.z - r, pos.x + r, pos.y + h, pos.z + r);
    if (B && B.kind !== 9) {
      const d = [pos.x + r - B.x0, B.x1 - pos.x + r, pos.z + r - B.z0, B.z1 - pos.z + r, B.y1 - pos.y + h], k = d.indexOf(Math.min(...d));
      if (k === 0) pos.x = B.x0 - r - e; else if (k === 1) pos.x = B.x1 + r + e; else if (k === 2) pos.z = B.z0 - r - e; else if (k === 3) pos.z = B.z1 + r + e; else pos.y = B.y1 + h + e;
    }
    const L = this.limit - r - e; pos.x = clamp(pos.x, -L, L); pos.z = clamp(pos.z, -L, L);
    const sp = vel.length(), n = Math.max(1, Math.ceil((sp * dt) / (r * 0.8))), s = dt / n;
    for (let i = 0; i < n; i++) {
      for (const ax of ['x', 'z']) {
        const v = vel[ax]; if (!v) continue;
        pos[ax] += v * s;
        const b = this.hit(pos.x - r, pos.y - h, pos.z - r, pos.x + r, pos.y + h, pos.z + r);
        if (!b) continue;
        if (b.y1 - (pos.y - h) < 1.3 && b.kind !== 9 && !this.hit(pos.x - r, b.y1 + 0.02, pos.z - r, pos.x + r, b.y1 + h * 2, pos.z + r)) { pos.y = b.y1 + h + 0.02; if (vel.y < 0) vel.y = 0; out.step = true; continue; }
        const sg = v > 0 ? -1 : 1;
        pos[ax] = sg < 0 ? b[ax + '0'] - r - 0.002 : b[ax + '1'] + r + 0.002;
        out.wall = b; if (ax === 'x') { out.nx = sg; out.nz = 0; } else { out.nz = sg; out.nx = 0; }
        out.impact = Math.abs(v); vel[ax] = 0;
      }
      pos.y += vel.y * s;
      const b = this.hit(pos.x - r, pos.y - h, pos.z - r, pos.x + r, pos.y + h, pos.z + r);
      if (b) {
        if (vel.y <= 0) { pos.y = b.y1 + h; out.ground = true; } else { pos.y = b.y0 - h - 0.002; out.ceil = true; }
        vel.y = 0;
      }
      if (pos.y - h < 0) { pos.y = h; if (vel.y < 0) vel.y = 0; out.ground = true; }
    }
    return out;
  }

  mesh() { drawCity(this); }
  update(cam, hero) { if ((this.sN = (this.sN || 0) - 1) < 0) { this.sN = 40; this.sort(cam); } this.U.uTime.value = G.time % 3600; this.U.uCam.value.copy(cam); this.U.uHero.value.copy(hero); }
  // Nearest buildings are drawn first, so hidden ones cost almost nothing.
  sort(cam) {
    for (const g of this.geos) { const L = g.list; for (const b of L) b.d = Math.max(b.x0 - cam.x, 0, cam.x - b.x1) ** 2 + Math.max(b.z0 - cam.z, 0, cam.z - b.z1) ** 2; L.sort((a, b) => a.d - b.d); const P = g.attributes.aPos, S = g.attributes.aSize, I = g.attributes.aInfo; L.forEach((b, i) => { P.setXYZ(i, b.x0, b.y0, b.z0); S.setXYZ(i, b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0); I.setXYZ(i, b.seed, b.mix, b.kind); }); P.needsUpdate = S.needsUpdate = I.needsUpdate = true; }
  }
  dispose() { this.group.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); this.group.removeFromParent(); }

  // Open spot at street level or on a roof near (x, z).
  spot(x, z, out) {
    const lim = this.half - 6; x = clamp(x, -lim, lim); z = clamp(z, -lim, lim);
    return out.set(x, this.floor(x, z) + 1.5, z);
  }
}
