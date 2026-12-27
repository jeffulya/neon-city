// Smooth characters. Each body is sculpted from soft, blended shapes, turned into one continuous
// surface when the game loads, then bent by a 16-bone skeleton on the graphics chip.
import { THREE, V, clamp } from './util.js';

// Bones: 0 hips, 1 chest, 2 head, 3-5 left arm, 6-8 right arm, 9-11 left leg, 12-14 right leg, 15 belly
// The hero also has boneless limbs: six soft links per arm and leg (16-39), and two tendrils from the head (40-49).
const PARENT = [-1, 15, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13, 0];
export const LINK = { 3: 16, 6: 22, 9: 28, 12: 34 }, TAIL = [40, 45]; for (const k in LINK) for (let i = 0; i < 6; i++) PARENT[LINK[k] + i] = i ? LINK[k] + i - 1 : k < 9 ? 1 : 0; for (const t of TAIL) for (let i = 0; i < 5; i++) PARENT[t + i] = i ? t + i - 1 : 2;
export const NB = 50, NJ = 16, ARM = 0.108, LEGL = 0.176, TL = 0.17;
const near = PARENT.map((p, i) => PARENT.map((q, j) => i === j || p === j || q === i)), near2 = near.map((r, i) => r.map((v, j) => v || (i > 15 && j > 15 && Math.abs(i - j) === 2 && r.some((x, k) => x && near[k][j]))));

// Proportions. sh shoulders, ar arm thickness, lg leg thickness, ch chest, ha hands, hd head, ft feet, wa waist
const DIMS = {
  hero:    { sh: 1, ar: 1, lg: 1, ch: 1, ha: 1.05, hd: 1, ft: 1.08, wa: 0.92, cell: 0.0185, soft: 1 },
  grunt:   { sh: 1.02, ar: 1.08, lg: 1.04, ch: 1.03, ha: 1.2, hd: 1, ft: 1.15, wa: 1, cell: 0.029, hood: 1 },
  blade:   { sh: 0.9, ar: 0.84, lg: 0.94, ch: 0.9, ha: 0.95, hd: 0.97, ft: 1, wa: 0.82, cell: 0.027, tail: 1 },
  brute:   { sh: 1.42, ar: 1.75, lg: 1.38, ch: 1.5, ha: 2.0, hd: 0.88, ft: 1.5, wa: 1.45, cell: 0.036, horn: 1, pads: 1 },
  courier: { sh: 0.98, ar: 0.98, lg: 1.02, ch: 1, ha: 1.05, hd: 1.08, ft: 1.2, wa: 0.95, cell: 0.029, pack: 1 },
  rival:   { sh: 1.08, ar: 1.05, lg: 1.02, ch: 1.05, ha: 1.05, hd: 1, ft: 1.08, wa: 0.88, cell: 0.022, horn: 1.3, pads: 0.7, fin: 0.8 },
  titan:   { sh: 1.5, ar: 1.7, lg: 1.5, ch: 1.6, ha: 1.75, hd: 0.8, ft: 1.7, wa: 1.5, cell: 0.031, horn: 1.1, pads: 1.35, pack: 1.4 },
};
export const JOINT = (k) => { const d = DIMS[k]; return { sx: 0.205 * d.sh, hx: 0.098 * (0.5 + 0.5 * d.lg) }; };

// The hero: no joints and no muscles, just one body that thins and thickens as it flows out to the tips.
function flowing() {
  const P = [], c = (b, a, e, r0, r1 = r0, k = 0.09) => P.push({ b, a, e, r0, r1, k });
  c(0, [-0.05, -0.01, 0], [0.05, -0.01, 0], 0.078, 0.078, 0.1); c(15, [-0.02, 0, 0.004], [-0.022, 0.15, 0.008], 0.086, 0.092, 0.1); c(15, [0.02, 0, 0.004], [0.022, 0.15, 0.008], 0.086, 0.092, 0.1); c(1, [-0.045, 0.06, 0], [0.045, 0.06, 0], 0.092, 0.092, 0.1); c(1, [-0.115, 0.2, -0.01], [0.115, 0.2, -0.01], 0.1, 0.1, 0.1); c(1, [0, 0.27, -0.006], [0, 0.41, 0.006], 0.05, 0.043, 0.07);
  c(2, [0, 0.142, 0.004], [0, 0.175, -0.05], 0.1, 0.094, 0.06); c(2, [0, 0.045, 0.036], [0, 0.1, 0.03], 0.043, 0.072, 0.07); c(2, [0, 0.19, -0.07], [0, 0.2, -0.13], 0.074, 0.052, 0.08);
  const A = [0.082, 0.062, 0.052, 0.045, 0.036, 0.043, 0.02], L = [0.08, 0.083, 0.073, 0.061, 0.045, 0.046, 0.024], T = [0.05, 0.05, 0.043, 0.033, 0.02, 0.006];
  for (const s of [1, -1]) { c(1, [s * 0.06, 0.24, -0.008], [s * 0.18, 0.255, -0.01], 0.07, 0.072, 0.1); c(0, [s * 0.04, -0.03, 0.004], [s * 0.07, -0.07, 0.004], 0.076, 0.076, 0.1); }
  for (const k in LINK) for (let i = 0; i < 6; i++) { const R = k < 9 ? A : L, n = k < 9 ? ARM : LEGL; c(LINK[k] + i, [0, 0, 0], [0, -n, 0], R[i], R[i + 1], i ? 0.008 : 0.08); }
  for (const t of TAIL) for (let i = 0; i < 5; i++) c(t + i, [0, 0, 0], [0, -TL, 0], T[i], T[i + 1], i ? 0.008 : 0.05); return P;
}
function shapes(d) {
  const P = [], c = (b, a, e, r0, r1 = r0, k = 0.075) => P.push({ b, a, e, r0: r0 * 1.03, r1: r1 * 1.03, k: Math.max(k, 0.045) }), both = (f) => { f(1, 3, 9); f(-1, 6, 12); };
  const T = d.ch, W = d.wa;
  c(0, [-0.06 * W, -0.005, 0], [0.06 * W, -0.005, 0], 0.103 * W); c(15, [0, 0.0, 0.002], [0, 0.15, 0.004], 0.1 * W, 0.108 * W); c(15, [-0.035 * W, 0.08, 0], [0.035 * W, 0.08, 0], 0.092 * W);
  c(1, [-0.055 * T, 0.06, -0.002], [0.055 * T, 0.06, -0.002], 0.118 * T); c(1, [-0.1 * T, 0.19, -0.012], [0.1 * T, 0.19, -0.012], 0.105 * T);
  c(1, [0, 0.29, -0.012], [0, 0.4, 0.008], 0.06 * (0.6 + 0.4 * T), 0.053 * (0.7 + 0.3 * T));
  both((s, A, L) => {
    c(1, [s * 0.072 * T, 0.165, 0.055 * T], [s * 0.1 * T, 0.18, 0.05 * T], 0.068 * T); c(1, [s * 0.115 * T, 0.12, -0.03], [s * 0.075 * T, -0.04, -0.015], 0.07 * T, 0.055 * T); c(1, [s * 0.04, 0.31, -0.02], [s * 0.15 * d.sh, 0.262, -0.015], 0.045 * T, 0.055 * T);
    c(0, [s * 0.062 * W, -0.055, -0.04], [s * 0.062 * W, -0.075, -0.035], 0.088 * d.lg, 0.084 * d.lg);
    const a = d.ar, l = d.lg; c(A, [0, -0.015, 0], [s * 0.012, -0.08, 0], 0.078 * a, 0.066 * a); c(A, [0, -0.1, 0.012], [0, -0.19, 0.012], 0.055 * a, 0.054 * a); c(A, [0, -0.12, -0.014], [0, -0.27, -0.002], 0.052 * a, 0.041 * a);
    c(A + 1, [0, 0, 0], [0, -0.085, 0.002], 0.042 * a, 0.053 * a); c(A + 1, [0, -0.085, 0.002], [0, -0.25, 0], 0.053 * a, 0.034 * a);
    const h = d.ha; c(A + 2, [0, -0.03, 0], [s * -0.004, -0.075 * h, 0.012], 0.034 * h, 0.044 * h, 0.03); c(A + 2, [s * -0.01, -0.06 * h, 0.03 * h], [s * -0.012, -0.095 * h, 0.03 * h], 0.022 * h, 0.02 * h, 0.022); c(A + 1, [0, -0.2, 0], [0, -0.245, 0], 0.04 * a, 0.041 * a, 0.05);
    c(L, [0, 0.0, 0], [0, -0.17, 0.014], 0.096 * l, 0.09 * l); c(L, [s * 0.008, -0.17, 0.016], [0, -0.41, 0.006], 0.088 * l, 0.06 * l); c(L + 1, [0, 0.0, 0.008], [0, -0.03, 0.008], 0.06 * l, 0.056 * l);
    c(L + 1, [0, -0.07, -0.016], [0, -0.17, -0.02], 0.058 * l, 0.063 * l); c(L + 1, [0, -0.17, -0.016], [0, -0.42, 0], 0.062 * l, 0.039 * l); c(L + 1, [0, -0.3, 0], [0, -0.35, 0], 0.05 * l, 0.05 * l, 0.05);
    const f = d.ft; c(L + 2, [0, -0.03, -0.035], [0, -0.046, 0.05 * f], 0.044 * f, 0.043 * f, 0.03); c(L + 2, [0, -0.048, 0.05 * f], [0, -0.054, 0.135 * f], 0.043 * f, 0.033 * f, 0.03);
    if (d.pads) { const p = d.pads; c(A, [s * 0.02, 0.035, 0], [s * 0.07 * p, -0.03, 0], 0.095 * p * (0.6 + 0.4 * a), 0.075 * p * (0.6 + 0.4 * a), 0.02); c(L + 1, [0, 0.0, 0.05 * l], [0, -0.05, 0.05 * l], 0.045 * l, 0.03 * l, 0.02); }
    if (d.horn) c(2, [s * 0.062, 0.2, 0.01], [s * 0.115 * d.horn, 0.32 + 0.03 * d.horn, -0.07], 0.034, 0.01, 0.025);
  });
  const H = d.hd; c(2, [0, 0.142 * H, -0.02], [0, 0.15 * H, 0.004], 0.104 * H, 0.1 * H); c(2, [0, 0.055 * H, 0.03 * H], [0, 0.1 * H, 0.045 * H], 0.054 * H, 0.062 * H, 0.06);
  if (d.fin) c(2, [0, 0.205, -0.03], [0, 0.265 * d.fin, -0.2 * d.fin], 0.045, 0.012, 0.03);
  if (d.hood) { c(2, [0, 0.17, -0.05], [0, 0.03, -0.075], 0.112, 0.085, 0.05); c(1, [-0.05, 0.33, -0.045], [0.05, 0.33, -0.045], 0.07, 0.07, 0.04); }
  if (d.tail) { c(2, [0, 0.21, -0.07], [0, 0.17, -0.2], 0.042, 0.036, 0.02); c(2, [0, 0.17, -0.2], [0, -0.02, -0.29], 0.036, 0.012, 0.02); }
  if (d.pack) c(1, [0, 0.2, -0.15 * d.pack], [0, 0.03, -0.14 * d.pack], 0.085 * d.pack, 0.075 * d.pack, 0.025);
  return P;
}

// Surface of the blended shapes, found on a grid and then pulled exactly onto the shape.
function sculpt(prims, bind, cell, soft) {
  const p = V(), T = prims.map((s) => { const m = bind[s.b], a = V(...s.a).applyMatrix4(m), e = V(...s.e).applyMatrix4(m), d = e.clone().sub(a); return { ...s, ax: a.x, ay: a.y, az: a.z, dx: d.x, dy: d.y, dz: d.z, l2: d.lengthSq() + 1e-9, e }; }), n = T.length;
  const one = (s, x, y, z) => { const px = x - s.ax, py = y - s.ay, pz = z - s.az, t = clamp((px * s.dx + py * s.dy + pz * s.dz) / s.l2, 0, 1), qx = px - s.dx * t, qy = py - s.dy * t, qz = pz - s.dz * t; return Math.sqrt(qx * qx + qy * qy + qz * qz) - (s.r0 + (s.r1 - s.r0) * t); };
  const f = (x, y, z) => { let d = 9; for (let i = 0; i < n; i++) { const e = one(T[i], x, y, z), k = T[i].k, h = k - Math.abs(d - e); d = Math.min(d, e) - (h > 0 ? (h * h) / (4 * k) : 0); } return d; };
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const s of T) for (const [q, r] of [[[s.ax, s.ay, s.az], s.r0], [[s.e.x, s.e.y, s.e.z], s.r1]]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - r - 0.05); hi[i] = Math.max(hi[i], q[i] + r + 0.05); }
  const N = lo.map((v, i) => 4 * Math.ceil((hi[i] - v) / cell / 4) + 1), [nx, ny, nz] = N, D = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k), B = cell * 4;
  for (let k = 0; k < nz; k += 4) for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) { // skip blocks that are clearly empty or solid
    const c = f(lo[0] + i * cell + B / 2, lo[1] + j * cell + B / 2, lo[2] + k * cell + B / 2), far = Math.abs(c) > B * 1.1; for (let c2 = k; c2 < Math.min(nz, k + 4); c2++) for (let b = j; b < Math.min(ny, j + 4); b++) for (let a = i; a < Math.min(nx, i + 4); a++) D[at(a, b, c2)] = far ? c : f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c2 * cell);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = []; for (let q = 0; q < 8; q++) { const d = D[at(i + C[q][0], j + C[q][1], k + C[q][2])]; v.push(d); if (d < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; c++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / c) * cell, lo[1] + (j + y / c) * cell, lo[2] + (k + z / c) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = D[at(i, j, k)] < 0;
    if (s !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s); }
  const M = pos.length / 3, nor = new Float32Array(M * 3), bi = new Float32Array(M * 4), bw = new Float32Array(M * 4), grp = new Float32Array(M * 4), h = cell * 0.4;
  const along = (v, A) => { const j0 = p.setFromMatrixPosition(bind[A]).clone(), j2 = p.setFromMatrixPosition(bind[A + 2]).clone().sub(j0); return v.clone().sub(j0).dot(j2) / j2.lengthSq(); };
  for (let q = 0; q < M; q++) {
    let x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2], gx, gy, gz; for (let r = 0; r < 3; r++) { const d = f(x, y, z); gx = f(x + h, y, z) - f(x - h, y, z); gy = f(x, y + h, z) - f(x, y - h, z); gz = f(x, y, z + h) - f(x, y, z - h); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (r < 2) { x -= gx * d; y -= gy * d; z -= gz * d; } }
    pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z; nor.set([gx, gy, gz], q * 3);
    const dist = new Array(NB).fill(9); for (const s of T) dist[s.b] = Math.min(dist[s.b], one(s, x, y, z)); let m = 0; for (let b = 1; b < NB; b++) if (dist[b] < dist[m]) m = b;
    const w = dist.map((d, b) => [b, (soft ? near2 : near)[m][b] ? Math.exp(-(d - dist[m]) / (soft ? 0.05 : 0.034)) : 0]).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((s, e) => s + e[1], 0); w.forEach(([b, v], i) => { bi[q * 4 + i] = b; bw[q * 4 + i] = v / t; const g = (b >= 3 && b <= 8) || (b > 15 && b < 28) ? 0 : (b >= 9 && b <= 14) || (b > 27 && b < 40) ? 1 : b === 2 || b > 39 ? 2 : -1; if (g >= 0) grp[q * 4 + g] += v / t; });
    const vv = V(x, y, z); grp[q * 4 + 3] = grp[q * 4] > grp[q * 4 + 1] ? along(vv, x > 0 ? 3 : 6) : along(vv, x > 0 ? 9 : 12);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('bI', new THREE.BufferAttribute(bi, 4)); g.setAttribute('bW', new THREE.BufferAttribute(bw, 4)); g.setAttribute('aG', new THREE.BufferAttribute(grp, 4)); g.setIndex(idx); return g;
}

// Shared light: moonlight, sky and street glow, and a soft reflection of the city around you.
export const NLT = 6;
export const LU = { uLP: { value: Array.from({ length: NLT }, () => new THREE.Vector4(0, -999, 0, 1)) }, uLC: { value: Array.from({ length: NLT }, () => new THREE.Vector3()) }, uShT: { value: null }, uShM: { value: new THREE.Matrix4() }, uShK: { value: 0 } };
export const LIGHT = `precision highp sampler2D;uniform vec3 uSunD,uSunC,uSkyC,uGndC,uHorC;uniform vec4 uLP[${NLT}];uniform vec3 uLC[${NLT}];uniform sampler2D uShT;uniform mat4 uShM;uniform float uShK;
  // Light from fights, powers and the hero falls on whatever is close by.
  vec3 pts(vec3 P,vec3 N){vec3 s=vec3(0.);for(int i=0;i<${NLT};i++){vec3 L=uLP[i].xyz-P;float d2=dot(L,L),r=uLP[i].w;if(d2<r*r){float d=sqrt(d2),a=1.-d/r;s+=uLC[i]*a*a*(.25+.75*max(0.,dot(N,L)/(d+.05)))/(1.+d2*.05);}}return s;}
  // Characters throw a shadow from the lamps and sky above. It is sharp at the feet and softens with distance.
  float shade(vec3 P){if(uShK<.01)return 1.;vec3 q=(uShM*vec4(P,1.)).xyz;if(abs(q.x-.5)>.49||abs(q.y-.5)>.49||q.z>1.||q.z<0.)return 1.;float n=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))*6.283,s=0.,m=0.;
    for(int i=0;i<4;i++){float a=n+float(i)*1.571;float z=texture2D(uShT,q.xy+vec2(cos(a),sin(a))*.006).r;m=max(m,step(z,q.z-.0006)*(q.z-z));}float g=clamp(m*90.,0.,26.);if(m<=0.&&texture2D(uShT,q.xy).r>q.z-.0006)return 1.;
    float rad=.0007+g*.00034;for(int i=0;i<9;i++){float a=n+float(i)*2.4,r=sqrt((float(i)+.5)/9.);float z=texture2D(uShT,q.xy+vec2(cos(a),sin(a))*r*rad).r;s+=step(z,q.z-.0006);}
    float e=smoothstep(.5,.4,max(abs(q.x-.5),abs(q.y-.5)));return 1.-s/9.*e*uShK*(1.-smoothstep(9.,24.,g));}
  vec3 env(vec3 r){float y=r.y;vec3 c=mix(uHorC,uSkyC,smoothstep(0.,.75,y));c=mix(uGndC,c,smoothstep(-.35,.06,y));float b=sin(atan(r.z,r.x)*9.)*.5+.5;c+=uHorC*.9*b*b*exp(-abs(y-.04)*9.);return c+uSunC*pow(max(dot(r,uSunD),0.),90.)*3.;}
  vec3 lit(vec3 alb,vec3 N,vec3 E,float gloss,float metal){float l=dot(N,uSunD);float d=smoothstep(-.35,1.,l);vec3 a=mix(uGndC,uSkyC*1.1+uHorC*.35,N.y*.5+.5);a=mix(vec3(dot(a,vec3(.4))),a,.55)+.035;
    float f=pow(clamp(1.-dot(N,E),0.,1.),4.);vec3 h=normalize(uSunD+E);float s=pow(max(dot(N,h),0.),mix(14.,130.,gloss))*mix(.25,1.6,gloss)*step(0.,l);
    vec3 r=env(reflect(-E,N));return alb*(a*1.45+uSunC*d*1.6)+uSunC*s*mix(vec3(1.),alb*2.,metal)+r*mix(.04+.4*f,.13+.7*f,gloss)*mix(vec3(1.),alb*1.6,metal);}`;

const ROW = NB * 3 + 4, MAX = 56;
const VERT = `precision highp float;precision highp sampler2D;attribute vec4 bI,bW,aG;uniform sampler2D uB;uniform float uRow;varying vec3 vN,vP,vR;varying vec4 vG;flat varying vec4 c0,c1,c2,c3;
  void main(){int r=int(uRow+.5)+gl_InstanceID;vec4 A=vec4(0.),B=vec4(0.),C=vec4(0.);
    for(int i=0;i<4;i++){float w=bW[i];int b=int(bI[i]+.5)*3;A+=w*texelFetch(uB,ivec2(b,r),0);B+=w*texelFetch(uB,ivec2(b+1,r),0);C+=w*texelFetch(uB,ivec2(b+2,r),0);}
    vec4 q=vec4(position,1.);vec3 p=vec3(dot(A,q),dot(B,q),dot(C,q));vN=normalize(vec3(dot(A.xyz,normal),dot(B.xyz,normal),dot(C.xyz,normal)));vP=p;vR=position;vG=aG;
    c0=texelFetch(uB,ivec2(${NB * 3},r),0);c1=texelFetch(uB,ivec2(${NB * 3 + 1},r),0);c2=texelFetch(uB,ivec2(${NB * 3 + 2},r),0);c3=texelFetch(uB,ivec2(${NB * 3 + 3},r),0);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const VARY = 'precision highp float;varying vec3 vN,vP,vR;varying vec4 vG;flat varying vec4 c0,c1,c2,c3;';
const NOISE = `float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

export class Bodies {
  constructor(scene, bindOf, U) {
    this.data = new Float32Array(ROW * MAX * 4); this.tex = new THREE.DataTexture(this.data, ROW, MAX, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.U = U; this.parts = {};
    this.inv = {};
    const mk = (k, o, uni) => new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...LU, uB: { value: this.tex }, uRow: uni, uHeadY: { value: 0 } }, vertexShader: VERT });
    for (const k in DIMS) {
      const bind = bindOf(k); this.inv[k] = bind.map((m) => m.clone().invert()); const soft = !!DIMS[k].soft, g = sculpt(soft ? flowing() : shapes(DIMS[k]), bind, DIMS[k].cell, soft), row = { value: 0 }, row2 = { value: 0 }, hy = new THREE.Vector3().setFromMatrixPosition(bind[2]).y;
      this.sh ||= new THREE.Scene(); { const s = new THREE.Mesh(g, mk(k, { side: THREE.DoubleSide, fragmentShader: `${VARY}void main(){if(c3.a<.5)discard;gl_FragColor=vec4(1.);}` }, row)); s.frustumCulled = false; this.sh.add(s); (this.shp ||= {})[k] = s; }
      const body = new THREE.Mesh(g, mk(k, { alphaToCoverage: true, fragmentShader: `${soft ? '#define FLOW\n' : ''}${VARY}${LIGHT}${NOISE}uniform float uHeadY,uTime;
        float ln(float d,float w){float f=fwidth(d)+.0004;return 1.-smoothstep(w-f*.5,w+f,abs(d));}
        float st(float d){float f=fwidth(d)+.0004;return smoothstep(-f,f,d);}
        void main(){
          vec3 N=normalize(vN),E=normalize(cameraPosition-vP),p=vR;float ax=abs(p.x);float s=vG.w;float arm=st(vG.x-.5),leg=st(vG.y-.5),hd=st(vG.z-.5),tor=(1.-arm)*(1.-leg)*(1.-hd);
          // one flowing surface: colour melts from the core out to the hands and feet
          float dk=arm*smoothstep(.30,1.02,s)+leg*smoothstep(.34,1.0,s)+tor*(smoothstep(.02,.16,ax-.04-.10*smoothstep(.1,.5,p.y))*.75+smoothstep(.12,-.1,p.y)*.6+smoothstep(.02,-.1,p.z)*.35)+hd*smoothstep(.02,.12,.13-(p.y-uHeadY))*.6;dk=clamp(dk,0.,1.);
          float run=max(arm,leg);float wave=pow(.5+.5*sin(s*7.-uTime*6.+ax*3.),7.)*run*smoothstep(0.,.3,s);float vein=tor*exp(-abs(ax-.012-.05*sin(p.y*16.+uTime*2.))*60.)*st(p.z)*smoothstep(-.05,.1,p.y)*smoothstep(.52,.36,p.y);
          vec3 h=vec3(p.x,p.y-uHeadY,p.z);float ey=h.y-.128-ax*.42;float eye=hd*smoothstep(.006,-.004,length(vec2((ax-.046)/1.75,ey))-.0175)*st(h.z-.02);
          
          #ifdef FLOW
          dk=clamp(arm*smoothstep(.12,.95,s)+leg*smoothstep(.1,.9,s)+tor*smoothstep(.2,-.12,p.y)*.35+hd*smoothstep(-.12,-.75,p.z)*1.1,0.,1.);wave=0.;vein=tor*exp(-pow(length(vec2(p.x,(p.y-.2)*.6))*13.,2.))*st(p.z)*.55;
          eye=hd*st(h.z-.02)*smoothstep(.007,-.003,length(vec2((ax-.045)/1.9,h.y-.135-ax*.5))-.0165);
          #endif
          vec3 alb=mix(c0.rgb,c1.rgb,dk);float nv=max(dot(N,E),0.);
          float sh=mix(1.,shade(vP+N*.07),.75);vec3 c=lit(alb,N,E,.86,.05)*(.35+.65*sh);{vec3 q=pts(vP,N);c+=(alb*.8+.05)*q/(1.+.25*max(q.r,max(q.g,q.b)));}
          #ifdef FLOW
          // liquid metal: the city slides over him, colours shift at the edges, light swims inside
          {vec3 R=reflect(-E,N);float sw=ns(vR*vec3(7.,5.,7.)+vec3(0.,uTime*.9,0.));vec3 rf=env(R+(sw-.5)*.12);float fe=.22+.78*pow(1.-nv,3.);c=c*mix(.6,.5,dk)+rf*mix(vec3(.75,.95,1.1),vec3(1.),fe)*(.55+1.5*fe)+uHorC*.5*smoothstep(.1,.0,abs(R.y-.12))*nv;
          vec3 ir=.5+.5*cos(6.283*(nv*.9+s*.22+sw*.25+vec3(.0,.28,.58)));c+=ir*pow(1.-nv,1.5)*.34;c+=c2.rgb*pow(smoothstep(.42,.72,sw),2.)*(.10+.16*dk);}
          #endif
          float thin=pow(1.-nv,1.6);c+=c2.rgb*(.05+.30*thin)*mix(.6,1.,dk)*.55;           // light glowing through the edges, like gel
          vec3 H=normalize(uSunD+E);c+=vec3(.9,.95,1.)*pow(max(dot(N,H),0.),240.)*1.8;    // wet highlight
          float top=pow(max(dot(N,normalize(vec3(-.35,.9,.2)+E*.6)),0.),60.);c+=vec3(.55,.65,.8)*top*.5;
          float fr=pow(clamp(1.-nv,0.,1.),2.4);c+=c3.rgb*fr*(.3+.8*smoothstep(-.5,.8,N.y));
          c+=c2.rgb*(wave*.55+vein*1.3)*c0.a;c=mix(c,c2.rgb*4.4,eye);
          c+=c2.rgb*c1.a;c=mix(c,mix(c3.rgb,vec3(1.),.6)*1.5,c2.a*.55);
          float fade=c3.a;float a=1.;if(fade<.995){float n=ns(p*13.)*.75+ns(p*31.)*.25;float e=fade*1.12-n;if(e<0.)discard;c+=c3.rgb*5.*exp(-e*22.);}
          a=clamp((distance(vP,cameraPosition)-1.3)/2.6,0.,1.);if(a<.02)discard;
          gl_FragColor=vec4(c,a);
        }` }, row));
      body.material.uniforms.uHeadY.value = hy; body.frustumCulled = false; body.renderOrder = 2;
      // Seen through buildings: enemies show as a soft red shape so you always know where they are.
      const xr = k === 'hero' ? null : new THREE.Mesh(g, mk(k, { depthWrite: false, depthFunc: THREE.GreaterDepth, blending: THREE.AdditiveBlending, fragmentShader: `${VARY}void main(){float f=1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)));float d=distance(vP,cameraPosition);gl_FragColor=vec4(c3.rgb*(.16+.95*f*f)*smoothstep(260.,60.,d)*smoothstep(.3,.9,c3.a)*.8,1.);}` }, row)); if (xr) { xr.frustumCulled = false; xr.renderOrder = 1; scene.add(xr); }
      let gh = null; const g2 = g.clone(); g2.instanceCount = 0;
      if (k === 'hero') { gh = new THREE.Mesh(g2, mk(k, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fragmentShader: `${VARY}void main(){float f=1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)));gl_FragColor=vec4(c3.rgb*(f*f*1.1+.05)*c3.a,1.);}` }, row2)); gh.frustumCulled = false; gh.renderOrder = 28; scene.add(gh); }
      scene.add(body); this.parts[k] = { g, g2, body, xr, gh, row, row2, list: [], ghosts: [] };
    }
  }
  begin() { for (const k in this.parts) { this.parts[k].list.length = 0; this.parts[k].ghosts.length = 0; } this.n = 0; }
  // mats: 16 bone matrices in world space. o: { a, b, glow, rim, flash, fade, add, lines, ghost }
  add(k, mats, o) {
    if (this.n >= MAX) return; this.n++; const r = new Float32Array(ROW * 4), I = this.inv[k]; for (let i = 0; i < (k === 'hero' ? NB : NJ); i++) { const e = M.multiplyMatrices(mats[i], I[i]).elements, q = i * 12; r[q] = e[0]; r[q + 1] = e[4]; r[q + 2] = e[8]; r[q + 3] = e[12]; r[q + 4] = e[1]; r[q + 5] = e[5]; r[q + 6] = e[9]; r[q + 7] = e[13]; r[q + 8] = e[2]; r[q + 9] = e[6]; r[q + 10] = e[10]; r[q + 11] = e[14]; }
    const q = NB * 12; r.set([o.a[0], o.a[1], o.a[2], o.lines ?? 1, o.b[0], o.b[1], o.b[2], o.add || 0, o.glow[0], o.glow[1], o.glow[2], o.flash || 0, o.rim[0], o.rim[1], o.rim[2], o.fade ?? 1], q); (o.ghost ? this.parts[k].ghosts : this.parts[k].list).push(r);
  }
  end() {
    let n = 0; for (const k in this.parts) { const p = this.parts[k]; p.row.value = n; for (const r of p.list) this.data.set(r, n++ * ROW * 4); p.g.instanceCount = p.list.length; p.body.visible = p.list.length > 0; this.shp[k].visible = p.body.visible; if (p.xr) p.xr.visible = p.body.visible; if (p.gh) { p.row2.value = n; for (const r of p.ghosts) this.data.set(r, n++ * ROW * 4); p.g2.instanceCount = p.ghosts.length; p.gh.visible = p.ghosts.length > 0; } } if (n) this.tex.needsUpdate = true;
  }
}
const M = new THREE.Matrix4();
