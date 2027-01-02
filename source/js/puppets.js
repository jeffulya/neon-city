// Characters: skeleton, animation, and the smaller smooth parts such as weapons and drones.
import { THREE, V, damp, clamp, smooth } from './util.js';
import { Bodies, JOINT, LIGHT, LU, NB, NJ, LINK, TAIL, TN, ARM, LEGL, TL } from './body.js';
import { Gel, GelView } from './gel.js';

// ---------- smooth parts ----------
function lathe(rings, sides = 20) { // rings: height, width, depth, x offset, z offset
  const P = [], I = [], n = rings.length; for (const r of rings) for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2; P.push(Math.cos(a) * r[1] * 0.5 + (r[3] || 0), r[0], Math.sin(a) * r[2] * 0.5 + (r[4] || 0)); }
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < sides; i++) { const a = k * (sides + 1) + i, b = a + sides + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let k = 0; k < n; k++) { const a = k * (sides + 1), b = a + sides; const v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g;
}
const steps = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
function pebble(round) { const g = new THREE.BoxGeometry(1, 1, 1, 8, 8, 8), p = g.attributes.position, n = g.attributes.normal, v = V(), c = V(), h = 0.5 - round; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -h, h), clamp(v.y, -h, h), clamp(v.z, -h, h)); v.sub(c); if (v.lengthSq() < 1e-8) v.fromBufferAttribute(n, i); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(round).add(c); p.setXYZ(i, v.x, v.y, v.z); } return g; }
const GEO = {
  octa: new THREE.SphereGeometry(0.5, 26, 18), box: pebble(0.24), ring: new THREE.TorusGeometry(0.5, 0.05, 10, 44).rotateX(Math.PI / 2),
  spike: lathe([[0, 0.001, 0.001], ...steps(12, (t) => [t, 1 * (1 - t) ** 0.8 + 0.015, (1 - t) ** 0.8 + 0.015, 0, t * t * 0.25]), [1.01, 0.001, 0.001, 0, 0.25]], 16),
  ice: (() => { const g = new THREE.CylinderGeometry(0.42, 0.5, 0.72, 6, 1).toNonIndexed(), t = new THREE.ConeGeometry(0.42, 0.28, 6, 1).toNonIndexed(); g.translate(0, 0.36, 0); t.translate(0, 0.86, 0); const P = [...g.attributes.position.array, ...t.attributes.position.array], o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(P.filter((_, i) => i % 3 === 0).map((_, i) => i)); o.computeVertexNormals(); return o; })(),
  rock: (() => { const g = new THREE.IcosahedronGeometry(0.56, 1), p = g.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!m.has(k)) m.set(k, 0.72 + Math.random() * 0.45); const s = m.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } g.setIndex([...Array(p.count).keys()]); g.computeVertexNormals(); return g; })(),
  rod: lathe([[0, 0.001, 0.001], [0, 0.8, 0.8], [0.02, 1, 1], [0.98, 1, 1], [1, 0.8, 0.8], [1, 0.001, 0.001]], 14),
  blade: lathe([[0, 0.001, 0.001], [0, 1, 1], ...steps(14, (t) => [0.02 + t * 0.9, 0.95 - 0.35 * t, 1 - 0.25 * t, 0, -0.55 * t * t]), [1, 0.05, 0.05, 0, -0.95]], 12),
};

const METAL = [0.09, 0.1, 0.15, 0], hd2 = new THREE.Matrix4(), ra = V(), rb = V(), rc = V();
const STRIDE = 28, CAP = 220;
export class Batch {
  constructor(scene) {
    this.parts = {}; const c = (h) => ({ value: new THREE.Color(h) });
    this.U = { uSunD: { value: V(0.55, 0.62, -0.55).normalize() }, uSunC: c(0x8fa8ff), uSkyC: c(0x1a2050), uGndC: c(0x2a1048), uHorC: c(0x5a2a90), uTime: { value: 0 }, ...LU };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.U, alphaToCoverage: true,
      vertexShader: 'attribute vec4 m0,m1,m2,m3,iCol,iOut,iFx;varying vec4 vC,vO,vF;varying vec3 vN,vP;void main(){mat4 M=mat4(m0,m1,m2,m3);vec4 w=M*vec4(position,1.);vP=w.xyz;vec3 s=vec3(dot(M[0].xyz,M[0].xyz),dot(M[1].xyz,M[1].xyz),dot(M[2].xyz,M[2].xyz));vN=normalize(mat3(M)*(normal/s));vC=iCol;vO=iOut;vF=iFx;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `precision highp float;varying vec4 vC,vO,vF;varying vec3 vN,vP;${LIGHT}
        void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vP);vec3 c=lit(vC.rgb,N,E,.65,.4)+(vC.rgb*1.5+.05)*pts(vP,N);float r=pow(1.-max(dot(N,E),0.),2.6);c+=vO.rgb*vO.a*r*.7;c=mix(c,vC.rgb*(2.2+1.6*max(dot(N,E),0.)),vC.a);c=mix(c,vec3(1.7),vF.x*.8);float a=min(vF.y,clamp((distance(vP,cameraPosition)-1.3)/2.6,0.,1.));if(a<.02)discard;gl_FragColor=vec4(c,a);}`,
    });
    this.bodies = new Bodies(scene, (k) => { const s = Array.from({ length: NB }, () => new THREE.Matrix4()); skeleton(s, new THREE.Matrix4(), BIND, JOINT(k), 0, 0, 0); if (k === 'hero') rest(s); return s; }, this.U, GelView);
    for (const k in GEO) {
      const g = new THREE.InstancedBufferGeometry(); for (const a of ['position', 'normal']) g.setAttribute(a, GEO[k].attributes[a]); g.setIndex(GEO[k].index);
      const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(STRIDE * CAP), STRIDE, 1); buf.setUsage(THREE.DynamicDrawUsage);
      ['m0', 'm1', 'm2', 'm3', 'iCol', 'iOut', 'iFx'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
      const a = new THREE.Mesh(g, this.mat); a.frustumCulled = false; a.renderOrder = 2; scene.add(a); const sm = new THREE.Mesh(g, this.shm ||= new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec4 m0,m1,m2,m3,iCol,iFx;varying float k;void main(){k=iFx.y-iCol.a;gl_Position=projectionMatrix*viewMatrix*mat4(m0,m1,m2,m3)*vec4(position,1.);}', fragmentShader: 'precision highp float;varying float k;void main(){if(k<.15)discard;gl_FragColor=vec4(1.);}' })); sm.frustumCulled = false; this.bodies.sh.add(sm); this.parts[k] = { g, buf, a, n: 0, sm };
    }
  }
  begin() { for (const k in this.parts) this.parts[k].n = 0; this.bodies.begin(); }
  // col: [r,g,b,glow], out: [r,g,b,rim strength], flash 0..1, fade 0..1
  push(k, m, col, out, flash = 0, fade = 1) {
    const p = this.parts[k]; if (p.n >= CAP) return; const A = p.buf.array, o = p.n++ * STRIDE; A.set(m.elements, o); A[o + 16] = col[0]; A[o + 17] = col[1]; A[o + 18] = col[2]; A[o + 19] = col[3] || 0; A[o + 20] = out[0]; A[o + 21] = out[1]; A[o + 22] = out[2]; A[o + 23] = out[3]; A[o + 24] = flash; A[o + 25] = fade;
  }
  end() { for (const k in this.parts) { const p = this.parts[k]; p.g.instanceCount = p.n; p.a.visible = p.sm.visible = p.n > 0; if (p.n) { p.buf.clearUpdateRanges(); p.buf.addUpdateRange(0, p.n * STRIDE); p.buf.needsUpdate = true; } } this.bodies.end(); }
}
export const rgb = (h, a = 0) => { const c = new THREE.Color(h); return [c.r, c.g, c.b, a]; };

// ---------- poses ----------
// Angles in radians. A = arm forward, O = arm out, T = arm swing sideways, E = elbow, W = wrist, H = hip forward, S = hip out, K = knee, F = toes pointed.
const KEYS = ['rp', 'rr', 'ry', 'sp', 'st', 'sr', 'hp', 'hy', 'LA', 'LO', 'LT', 'LE', 'RA', 'RO', 'RT', 'RE', 'LH', 'LS', 'LK', 'RH', 'RS', 'RK', 'y', 'RW', 'LF', 'RF'];
const IX = Object.fromEntries(KEYS.map((k, i) => [k, i])), NK = KEYS.length;
export const pose = (o) => { const a = new Float32Array(NK); a[IX.LO] = a[IX.RO] = 0.18; a[IX.LE] = a[IX.RE] = 0.35; a[IX.RW] = 0.5; for (const k in o) a[IX[k]] = o[k]; return a; };
const mirror = (o) => { const m = {}; for (const k in o) { const f = k[0]; m[f === 'L' ? 'R' + k.slice(1) : f === 'R' && k !== 'RW' ? 'L' + k.slice(1) : k] = ['rr', 'ry', 'st', 'sr', 'hy'].includes(k) ? -o[k] : o[k]; } return m; };
const SWAP = KEYS.map((k) => (k === 'RW' ? IX.RW : k[0] === 'L' ? IX['R' + k.slice(1)] : k[0] === 'R' ? IX['L' + k.slice(1)] : IX[k])), NEG = KEYS.map((k) => (['rr', 'ry', 'st', 'sr', 'hy'].includes(k) ? -1 : 1));
const BIND = (() => { const a = new Float32Array(NK); a[IX.LO] = a[IX.RO] = 0.85; a[IX.LS] = a[IX.RS] = 0.12; return a; })();

const AIRF = { LF: 0.75, RF: 0.75 };
export const POSES = {
  idle: pose({ sp: 0.16, st: 0.25, LA: 0.75, LE: 1.55, RA: 0.35, RE: 1.7, LH: 0.4, LK: 0.5, RH: -0.25, RK: 0.35, y: -0.05, LO: 0.3, RO: 0.32, LS: 0.08, RS: 0.1, hp: -0.05, hy: -0.15 }),
  rise: pose({ sp: -0.12, rp: 0.12, LA: 2.6, LO: 0.35, LE: 0.35, RA: -0.7, RO: 0.5, RE: 0.7, LH: 1.45, LK: 1.75, RH: -0.35, RK: 0.35, hp: -0.25, LF: 0.5, RF: 1 }),
  fallA: pose({ sp: -0.18, rp: 0.35, st: 0.18, LA: 1.0, LO: 1.35, LE: 0.55, RA: 0.4, RO: 1.5, RE: 0.4, LH: 0.95, LK: 1.25, RH: -0.15, RK: 0.75, hp: -0.25, ...AIRF }),
  fallB: pose({ sp: -0.12, rp: 0.35, st: -0.18, LA: 0.4, LO: 1.5, LE: 0.4, RA: 1.0, RO: 1.35, RE: 0.55, LH: -0.1, LK: 0.7, RH: 0.9, RK: 1.2, hp: -0.25, ...AIRF }),
  dive: pose({ rp: 1.95, sp: -0.08, LA: -0.35, LO: 0.22, LE: 0.08, RA: -0.35, RO: 0.22, RE: 0.08, LH: -0.02, LK: 0.1, RH: -0.12, RK: 0.32, hp: -0.5, LF: 1.1, RF: 1.1 }),
  tuck: pose({ sp: 0.75, hp: 0.45, LA: 1.35, LO: 0.2, LE: 1.5, RA: 1.35, RO: 0.2, RE: 1.5, LH: 2.1, LK: 2.2, RH: 1.95, RK: 2.1, ...AIRF }),
  layout: pose({ sp: -0.5, hp: -0.4, LA: 2.4, LO: 1.0, LE: 0.12, RA: 2.5, RO: 0.9, RE: 0.12, LH: -0.4, LK: 0.2, RH: -0.3, RK: 0.45, LF: 1.1, RF: 1.1 }),
  swan: pose({ rp: 1.05, sp: -0.45, hp: -0.55, LA: 0.25, LO: 1.6, LE: 0.12, RA: 0.25, RO: 1.6, RE: 0.12, LH: -0.35, LK: 0.35, RH: -0.15, RK: 0.12, LF: 1.1, RF: 1.1 }),
  wrap: pose({ sp: 0.05, LA: 1.45, LO: -0.35, LE: 1.9, RA: 1.4, RO: -0.35, RE: 1.9, LH: -0.05, LK: 0.12, RH: 0.05, RK: 0.12, LF: 1.1, RF: 1.1 }),
  spinH: pose({ rp: 1.25, sp: 0.0, LA: 1.45, LO: -0.3, LE: 1.95, RA: 1.4, RO: -0.3, RE: 1.95, LH: -0.1, LK: 0.12, RH: 0.05, RK: 0.12, hp: -0.3, LF: 1.1, RF: 1.1 }),
  split: pose({ sp: -0.15, rp: 0.2, LA: 0.3, LO: 1.45, LE: 0.2, RA: 1.6, RO: 0.9, RE: 0.2, LH: 1.65, LK: 0.12, RH: -0.95, RK: 0.35, hp: -0.1, LF: 1, RF: 1 }),
  cast: pose({ sp: -0.25, st: 0.55, LA: 2.55, LO: 0.15, LE: 0.05, RA: -0.6, RO: 0.8, RE: 0.9, LH: 0.7, LK: 1.2, RH: -0.3, RK: 0.9, hp: -0.35, ...AIRF }),
  sw0: pose({ rp: 0.3, sp: -0.3, st: 0.35, LA: 3.0, LO: 0.05, LE: 0.25, RA: 2.3, RO: 0.35, RE: 0.8, LH: -0.55, LK: 1.35, RH: 0.35, RK: 1.7, hp: -0.35, ...AIRF }),
  sw1: pose({ rp: 0.1, sp: -0.45, st: 0.3, sr: 0.12, LA: 3.12, LO: 0.03, LE: 0.02, RA: -0.4, RO: 1.1, RE: 0.25, LH: -0.35, LK: 0.12, RH: -0.75, RK: 0.55, hp: -0.1, LF: 1.1, RF: 1.1 }),
  sw2: pose({ rp: -0.25, sp: 0.2, st: -0.3, LA: 2.95, LO: 0.1, LE: 0.3, RA: 0.4, RO: 1.2, RE: 0.3, LH: 1.6, LK: 0.12, RH: 1.05, RK: 0.9, hp: 0.15, ...AIRF }),
  sw3: pose({ rp: -0.4, sp: 0.55, st: -0.45, LA: 2.5, LO: 0.1, LE: 1.25, RA: 2.0, RO: 0.2, RE: 1.4, LH: 2.0, LK: 1.5, RH: 1.75, RK: 1.95, hp: 0.1, ...AIRF }),
  recl: pose({ rp: -0.95, sp: 0.25, st: 0.35, hp: 0.2, LA: 2.7, LO: 0.7, LE: 1.5, RA: 0.5, RO: 1.2, RE: 0.4, LH: 1.35, LK: 1.5, RH: 0.35, RK: 0.35, LF: 0.4, RF: 0.4 }),
  star: pose({ sp: -0.4, hp: -0.4, LA: 0.5, LO: 1.9, LE: 0.1, RA: 0.5, RO: 1.9, RE: 0.1, LH: 0.2, LS: 0.6, LK: 0.3, RH: 0.2, RS: 0.6, RK: 0.3, y: 0.1 }),
  pull: pose({ rp: 1.35, sp: -0.25, st: 0, LA: 2.7, LO: 0.25, LE: 0.15, RA: 2.7, RO: 0.25, RE: 0.15, LH: -0.3, LK: 0.5, RH: 0.1, RK: 0.95, hp: -0.9, LF: 1.1, RF: 1.1 }),
  yank: pose({ rp: 1.15, sp: -0.4, LA: -0.5, LO: 0.55, LE: 0.4, RA: -0.5, RO: 0.55, RE: 0.4, LH: 0.8, LK: 1.7, RH: -0.4, RK: 0.6, hp: -0.8, LF: 1.1, RF: 1.1 }),
  whip: pose({ rp: 0.5, rr: 0.75, sp: -0.35, st: 0.4, LA: 2.2, LO: 0.9, LE: 0.05, RA: 0.2, RO: 1.5, RE: 0.3, LH: 0.6, LK: 1.3, RH: -0.5, RK: 0.35, hp: -0.2, LF: 1.1, RF: 1.1 }),
  coil: pose({ rp: 0.25, sp: 0.45, st: -0.9, RA: -0.6, RO: 0.6, RE: 2.0, LA: 1.0, LO: 0.4, LE: 1.5, LH: 1.1, LK: 1.5, RH: -0.3, RK: 1.0, y: -0.22 }),
  burst: pose({ rp: 0.1, sp: 0.35, LA: 1.0, LO: 1.4, LE: 0, RA: 1.0, RO: 1.4, RE: 0, LH: 0.8, LS: 0.4, LK: 1.1, RH: -0.2, RS: 0.5, RK: 0.6, y: -0.15 }),
  spinout: pose({ rp: 0.15, sp: 0.05, LA: 1.5, LO: 1.5, LE: 0, RA: 1.5, RO: 1.5, RE: 0, LH: 0.5, LK: 1.2, RH: -0.3, RK: 0.6, RW: 1.5, LF: 0.8, RF: 0.8 }),
  thrust: pose({ rp: 0.55, sp: 0.2, st: 1.0, RA: 1.6, RO: 0, RE: 0, LA: 1.3, LO: -0.1, LE: 0.7, LH: 1.3, LK: 1.2, RH: -0.9, RK: 0.25, RW: 1.55 }),
  over: pose({ rp: -0.3, sp: -0.5, RA: 3.0, RO: 0.1, RE: 0.6, LA: 3.0, LO: 0.1, LE: 0.6, LH: 1.0, LK: 1.7, RH: -0.3, RK: 1.4, RW: 0, LF: 0.8, RF: 0.8 }),
  glide: pose({ rp: 0.55, sp: -0.35, hp: -0.45, LA: -0.25, LO: 1.05, LE: 0.25, RA: -0.25, RO: 1.05, RE: 0.25, LH: -0.1, LK: 0.65, RH: -0.35, RK: 0.35, LF: 1, RF: 1 }),
  rail: pose({ ry: -0.75, rp: 0.1, sp: 0.4, LA: 0.5, LO: 1.25, LE: 0.4, RA: -0.2, RO: 1.3, RE: 0.4, LH: 1.05, LS: 0.25, LK: 1.35, RH: 0.45, RS: 0.35, RK: 1.3, y: -0.3, hy: 0.7, LF: 0.2, RF: 0.4 }),
  swirl: pose({ sp: -0.35, sr: 0.35, rr: 0.5, hp: -0.3, LA: 2.0, LO: 1.1, LE: 0.5, RA: 0.4, RO: 1.3, RE: 0.7, LH: 0.9, LK: 1.5, RH: -0.5, RK: 0.6, LF: 1, RF: 1 }),
  dash: pose({ rp: 1.0, sp: 0.1, LA: -0.8, LO: 0.35, LE: 0.15, RA: 1.9, RO: 0.1, RE: 0.1, LH: 0.9, LK: 1.6, RH: -0.4, RK: 0.25, hp: -0.75, ...AIRF }),
  zip: pose({ rp: 1.1, sp: 0.05, st: -0.55, LA: 1.9, LO: 0.1, LE: 0.15, RA: -0.6, RO: 0.6, RE: 1.9, LH: -0.25, LK: 0.35, RH: 0.75, RK: 1.7, hp: -0.8, ...AIRF }),
  zipK: pose({ rp: -0.35, sp: 0.2, st: 0.35, LA: 0.6, LO: 0.9, LE: 1.0, RA: -0.5, RO: 0.8, RE: 0.6, LH: 0.8, LK: 1.9, RH: 1.75, RK: 0.05, hp: 0.25, LF: 0.6, RF: -0.1 }),
  land: pose({ rp: 0.35, sp: 0.55, LA: 0.5, LO: 0.7, LE: 0.7, RA: -0.6, RO: 0.6, RE: 0.6, LH: 1.5, LK: 1.75, RH: 0.6, RK: 1.7, y: -0.42, hp: -0.4 }),
  hurt: pose({ rp: -0.7, sp: -0.4, LA: 1.0, LO: 0.9, LE: 0.3, RA: 1.0, RO: 0.9, RE: 0.3, LH: 0.9, LK: 0.6, RH: 0.6, RK: 0.8, hp: 0.4, ...AIRF }),
  windup: pose({ sp: -0.25, st: -0.7, LA: 1.2, LE: 0.9, RA: 2.5, RO: 0.6, RE: 1.5, LH: 0.7, LK: 0.8, RH: -0.4, RK: 0.5, RW: -0.4 }),
  lunge: pose({ rp: 0.7, sp: 0.35, st: 0.8, LA: -0.6, LE: 0.8, RA: 1.6, RO: 0.1, RE: 0.05, LH: -0.7, LK: 0.4, RH: 1.2, RK: 0.9, RW: 1.3 }),
  board: pose({ ry: -1.1, sp: 0.35, LA: 0.6, LO: 1.0, LE: 0.5, RA: 0.3, RO: 1.1, RE: 0.6, LH: 0.5, LS: 0.35, LK: 0.8, RH: 0.4, RS: 0.35, RK: 0.8, y: -0.12, hy: 1.0 }),
  win: pose({ sp: -0.1, RA: 3.0, RO: 0.2, RE: 0.1, LA: 0.2, LO: 0.7, LE: 1.7, LH: 0.2, LK: 0.2, RH: -0.1, RK: 0.1, RW: 1.4 }),
};
POSES.fall = POSES.fallA;

// Attack moves. a = wind-up, b = contact. spin / flip = full turns during the move. arc = slash drawing.
export const M = (a, b, x = {}) => ({ a: pose(a), b: pose(b), spin: 0, flip: 0, ...x });
const jabA = { sp: 0.1, st: -0.6, RA: 0.6, RO: 0.5, RE: 2.1, LA: 1.2, LE: 1.4, LH: 0.8, LK: 0.8, RH: -0.5, RK: 0.6 };
const jabB = { rp: 0.35, sp: 0.2, st: 0.8, RA: 1.6, RO: 0, RE: 0, LA: 0.2, LO: 0.6, LE: 1.9, LH: 1.0, LK: 1.0, RH: -0.8, RK: 0.3 };
const kickA = { rp: 0.1, st: -0.7, LA: 1.0, LO: 0.7, LE: 1.0, RA: 0.4, RO: 0.9, RE: 1.0, RH: 0.6, RK: 1.9, LH: 0.1, LK: 0.3 };
const kickB = { rp: -0.45, st: 0.5, LA: 0.2, LO: 1.0, LE: 0.5, RA: -0.6, RO: 0.9, RE: 0.4, RH: 1.75, RK: 0, LH: -0.2, LK: 0.3 };
const upA = { rp: 0.4, sp: 0.5, st: -0.5, RA: -0.3, RO: 0.2, RE: 1.2, LA: 1.0, LE: 1.6, LH: 1.2, LK: 1.6, RH: 0.7, RK: 1.7, y: -0.3 };
const upB = { rp: -0.25, sp: -0.35, st: 0.6, RA: 2.8, RO: 0.05, RE: 0.25, LA: -0.4, LO: 0.4, LE: 1.0, LH: 1.5, LK: 1.8, RH: -0.3, RK: 0.2, y: 0.1, RW: 1.2 };
const slA = { sp: -0.05, st: -0.9, RA: 1.9, RO: 0.4, RT: 1.3, RE: 0.9, LA: 0.9, LE: 1.2, LH: 0.8, LK: 0.8, RH: -0.5, RK: 0.6, RW: 0.4 };
const slB = { rp: 0.3, sp: 0.2, st: 0.9, RA: 1.45, RO: 0, RT: -0.9, RE: 0.1, LA: -0.4, LO: 0.8, LE: 0.7, LH: 1.1, LK: 1.0, RH: -0.8, RK: 0.3, RW: 1.3 };
const chA = { sp: -0.3, RA: 3.0, RO: 0.2, RE: 0.8, LA: 2.6, LO: 0.1, LE: 0.9, LH: 0.8, LK: 1.2, RH: 0.2, RK: 1.3, RW: 0.1 };
const chB = { rp: 0.5, sp: 0.55, RA: 0.9, RO: 0, RE: 0.1, LA: 0.7, LO: 0, LE: 0.5, LH: 1.1, LK: 1.1, RH: -0.7, RK: 0.5, RW: 1.1 };
export const MOVES = {
  fists: [
    M(jabA, jabB, { arc: 'jab' }), M(mirror(jabA), mirror(jabB), { arc: 'jab' }), M(kickA, kickB, { arc: 'h', spin: 0 }),
    M(mirror(kickA), mirror(kickB), { arc: 'h2', spin: 1 }), M(upA, upB, { arc: 'up' }), M(chA, chB, { arc: 'down', flip: 1 }),
    M(jabA, jabB, { arc: 'jab', spin: 1 }), M(kickA, kickB, { arc: 'h', spin: 1, flip: 0 }),
  ],
  blade: [
    M(slA, slB, { arc: 'h' }), M(slB, slA, { arc: 'h2' }), M(upA, upB, { arc: 'up' }), M(chA, chB, { arc: 'down' }),
    M(slA, slB, { arc: 'h', spin: 1 }), M(slB, slA, { arc: 'h2', spin: -1 }), M(chA, chB, { arc: 'down', flip: 1 }), M(slA, slB, { arc: 'h', spin: 2 }),
  ],
};
const thA = { rp: 0.1, sp: 0.4, st: -1.1, RA: -0.6, RO: 0.4, RE: 2.1, LA: 1.4, LE: 0.5, LH: 1.0, LK: 1.4, RH: -0.6, RK: 0.9, RW: 1.5, y: -0.18 }, thB = { rp: 0.65, sp: 0.15, st: 1.1, RA: 1.6, RO: 0, RE: 0, LA: 0.1, LO: 1.0, LE: 0.5, LH: 1.4, LK: 1.2, RH: -1.05, RK: 0.15, RW: 1.55, y: -0.12 };
const gA = { rp: 0.5, sp: 0.7, st: -1.2, RA: -0.7, RO: 0.8, RE: 0.2, LA: 0.3, LE: 0.9, LH: 1.1, LK: 1.5, RH: -0.3, RK: 1.1, RW: 0.2, y: -0.3 }, gB = { rp: -0.4, sp: -0.5, st: 1.0, RA: 2.8, RO: 0.2, RE: 0.1, LA: 2.1, LO: 0.4, LE: 0.4, LH: -0.4, LK: 0.2, RH: 1.2, RK: 1.0, RW: 1.3, y: 0.12 };
const xA = { rp: -0.15, sp: -0.45, LA: 1.5, LO: 1.7, LE: 0.5, RA: 1.5, RO: 1.7, RE: 0.5, LH: 0.9, LK: 1.2, RH: -0.6, RK: 0.8, RW: 0.6, y: -0.1 }, xB = { rp: 0.5, sp: 0.5, LA: 1.35, LO: -0.5, LE: 0.15, RA: 1.2, RO: -0.5, RE: 0.15, LH: 1.2, LK: 1.2, RH: -0.9, RK: 0.3, RW: 1.3 };
Object.assign(MOVES, {
  dual: [M(slA, slB, { arc: 'h' }), M(mirror(slA), mirror(slB), { arc: 'h2' }), M(xA, xB, { arc: 'h' }), M(slA, slB, { arc: 'h', spin: 1 }), M(mirror(upA), mirror(upB), { arc: 'up' }), M(kickA, kickB, { arc: 'h2', spin: 1 }), M(xA, xB, { arc: 'down', flip: 1 }), M(mirror(slA), mirror(slB), { arc: 'h2', spin: -2 })],
  pole: [M(thA, thB, { arc: 'jab' }), M(slA, slB, { arc: 'h', spin: 1 }), M(slB, slA, { arc: 'h2' }), M(kickA, kickB, { arc: 'h', spin: 1 }), M(gA, gB, { arc: 'up' }), M(slA, slB, { arc: 'h', spin: 2 }), M(thA, thB, { arc: 'jab', spin: 1 }), M(chA, chB, { arc: 'down', flip: 1 })],
  heavy: [M(slA, slB, { arc: 'h' }), M(gA, gB, { arc: 'up' }), M(chA, chB, { arc: 'down' }), M(slB, slA, { arc: 'h2', spin: -1 }), M(chA, chB, { arc: 'down', flip: 1 }), M(gA, gB, { arc: 'up', spin: 1 })],
  lash: [M(slA, slB, { arc: 'h' }), M(slB, slA, { arc: 'h2' }), M(gA, gB, { arc: 'up' }), M(slA, slB, { arc: 'h', spin: 1 }), M(chA, chB, { arc: 'down' }), M(xA, xB, { arc: 'h', spin: -1 }), M(slB, slA, { arc: 'h2', spin: -2 })],
});
// In the air there is nothing to stand on: the whole body throws itself into each hit, legs trailing and folding.
const ap = { rp: 0.75, sp: -0.35, st: -1.0, RA: -0.7, RO: 0.9, RE: 2.1, LA: 1.4, LO: 0.6, LE: 0.4, LH: 0.3, LK: 1.8, RH: -0.75, RK: 1.3, hp: -0.55, LF: 1, RF: 1 }, bp = { rp: 1.3, sp: 0.1, st: 1.0, RA: 1.8, RO: 0, RE: 0, LA: -0.8, LO: 0.8, LE: 0.8, LH: -0.6, LK: 0.45, RH: 0.55, RK: 1.8, hp: -1.05, LF: 1.1, RF: 1.1 };
const ak = { rp: 0.2, sp: 0.7, st: -0.4, LA: 1.0, LO: 1.0, LE: 1.4, RA: 0.4, RO: 1.0, RE: 1.4, RH: 1.9, RK: 2.2, LH: 1.5, LK: 2.1, LF: 1, RF: 0.6 }, bk = { rp: -1.15, sp: 0.15, st: 0.45, LA: -0.1, LO: 1.5, LE: 0.3, RA: -0.6, RO: 1.4, RE: 0.4, RH: 1.6, RK: 0, LH: 1.15, LK: 2.1, hp: 0.85, LF: 1, RF: 0.2 };
const aw = { rp: 0.5, rr: 0.95, sp: 0.4, st: -0.5, LA: 1.0, LO: 0.6, LE: 1.5, RA: 1.0, RO: 0.6, RE: 1.5, RH: 1.6, RK: 2.0, LH: 1.3, LK: 2.0, LF: 1, RF: 1 }, bw = { rp: 0.15, rr: 1.25, sp: -0.3, st: 0.5, LA: 0.3, LO: 1.7, LE: 0.2, RA: 0.2, RO: 1.6, RE: 0.3, RH: 1.4, RS: 0.4, RK: 0, LH: -0.35, LK: 1.5, LF: 1.1, RF: 0.5 };
const ad = { rp: 0.4, sp: 0.8, LA: 1.4, LE: 1.5, RA: 1.4, RE: 1.5, RH: 2.2, RK: 1.6, LH: 1.9, LK: 2.2, LF: 1, RF: 0.3 }, bd = { rp: 0.25, sp: 0.45, LA: 0.2, LO: 1.7, LE: 0.2, RA: -0.2, RO: 1.7, RE: 0.2, RH: 1.05, RK: 0, LH: -0.7, LK: 1.0, LF: 1.1, RF: -0.1 };
const as = { rp: 0.65, rr: 0.35, sp: -0.4, st: -1.1, RA: 2.3, RO: 0.6, RT: 1.3, RE: 0.8, LA: 0.3, LO: 1.4, LE: 0.4, LH: 1.0, LK: 1.8, RH: -0.5, RK: 1.5, RW: 0.4, LF: 1, RF: 1 }, bs = { rp: 1.1, rr: -0.4, sp: 0.25, st: 1.1, RA: 1.4, RO: 0, RT: -1.0, RE: 0.05, LA: -0.5, LO: 1.4, LE: 0.5, LH: -0.5, LK: 0.6, RH: 0.7, RK: 1.9, RW: 1.3, LF: 1.1, RF: 1.1 };
export const AIR = {
  fists: [M(ap, bp, { arc: 'jab' }), M(mirror(ap), mirror(bp), { arc: 'jab', tw: 0 }), M(ak, bk, { arc: 'jab' }), M(aw, bw, { arc: 'h', spin: 1 }), M(ap, bp, { arc: 'jab', tw: 1 }), M(mirror(aw), mirror(bw), { arc: 'h2', spin: -1 })],
  blade: [M(as, bs, { arc: 'h' }), M(bs, as, { arc: 'h2' }), M(as, bs, { arc: 'h', spin: 1 }), M(aw, bw, { arc: 'h', spin: 1 }), M(as, bs, { arc: 'up', tw: 1 }), M(bs, as, { arc: 'h2', spin: -1 })],
};
Object.assign(AIR, { dual: [M(as, bs, { arc: 'h' }), M(mirror(as), mirror(bs), { arc: 'h2' }), M(aw, bw, { arc: 'h', spin: 1 }), M(mirror(as), mirror(bs), { arc: 'h2', tw: 1 }), M(ak, bk, { arc: 'jab' })], pole: [M(ap, bp, { arc: 'jab' }), M(as, bs, { arc: 'h', spin: 1 }), M(bs, as, { arc: 'h2', tw: 1 }), M(aw, bw, { arc: 'h', spin: 2 }), M(as, bs, { arc: 'up' })], heavy: [M(as, bs, { arc: 'h', spin: 1 }), M(bs, as, { arc: 'h2', spin: -1 }), M(as, bs, { arc: 'up', tw: 1 })], lash: [M(as, bs, { arc: 'h' }), M(bs, as, { arc: 'h2' }), M(as, bs, { arc: 'h', spin: 1 }), M(bs, as, { arc: 'h2', tw: 1 })] });
export const AIRFIN = M(ad, bd, { arc: 'down', flip: 1 });
export const FINISH = { fists: M(kickA, kickB, { arc: 'h', spin: 1 }), blade: M(slA, slB, { arc: 'h', spin: 1.0 }) };
Object.assign(FINISH, { dual: M(xA, xB, { arc: 'h', spin: 1 }), pole: M(slA, slB, { arc: 'h', spin: 2 }), heavy: M(chA, chB, { arc: 'down', flip: 1 }), lash: M(slA, slB, { arc: 'h', spin: 2 }) });
Object.assign(MOVES, { thrust: [M(thA, thB, { arc: 'jab' }), M(gB, thB, { arc: 'jab' }), M(slA, slB, { arc: 'h' }), M(thA, thB, { arc: 'jab', spin: 1 }), M(gA, gB, { arc: 'up' }), M(thA, thB, { arc: 'jab' }), M(chA, thB, { arc: 'jab', flip: 1 }), M(thA, thB, { arc: 'jab', spin: 2 })], prong: [M(thA, thB, { arc: 'jab' }), M(mirror(thA), mirror(thB), { arc: 'jab' }), M(xA, xB, { arc: 'h' }), M(thA, thB, { arc: 'jab', spin: 1 }), M(mirror(upA), mirror(upB), { arc: 'up' }), M(kickA, kickB, { arc: 'h2', spin: 1 }), M(mirror(thA), mirror(thB), { arc: 'jab', spin: -1 })] });
Object.assign(AIR, { thrust: [M(ap, bp, { arc: 'jab' }), M(as, bs, { arc: 'h', spin: 1 }), M(ap, bp, { arc: 'jab', tw: 1 }), M(ap, bp, { arc: 'jab', spin: 1 })], prong: [M(ap, bp, { arc: 'jab' }), M(mirror(ap), mirror(bp), { arc: 'jab' }), M(aw, bw, { arc: 'h', spin: 1 }), M(ap, bp, { arc: 'jab', tw: 1 }), M(mirror(as), mirror(bs), { arc: 'h2', tw: 1 })] });
Object.assign(FINISH, { thrust: M(thA, { ...thB, rp: 0.8 }, { arc: 'jab', spin: 1 }), prong: M(xA, xB, { arc: 'jab', spin: 1 }) });
// The same throws of the body by name, for blades.js.
const lgA = { ...thA, rp: -0.1, st: -1.3, LH: 1.5, LK: 1.9, RH: -0.3, RK: 1.6, y: -0.3 }, lgB = { ...thB, rp: 0.85, st: 1.2, LH: 1.75, LK: 1.5, RH: -1.25, RK: 0.05, y: -0.3 }, fkB = { rp: -0.25, sp: -0.25, st: 0.6, RA: 2.1, RO: 0, RE: 0.25, LA: 1.7, LO: -0.1, LE: 0.6, LH: 0.6, LK: 0.7, RH: -0.4, RK: 0.5, RW: 1.5 };
export const BODY = { j: [jabA, jabB], jm: [mirror(jabA), mirror(jabB)], k: [kickA, kickB], km: [mirror(kickA), mirror(kickB)], up: [upA, upB], ch: [chA, chB], sl: [slA, slB], ls: [slB, slA], sm: [mirror(slA), mirror(slB)], g: [gA, gB], x: [xA, xB], th: [thA, thB], gt: [gB, thB], dt: [chA, thB], lg: [lgA, lgB], fk: [thA, fkB] };
export const LAUNCH = M(upA, upB, { arc: 'up' });
export const SPIKE = M(chA, { ...chB, rp: 0.85, sp: 0.8 }, { arc: 'down', flip: 1 });
export const SLAM = pose({ LF: 0.6, RF: 0.6, rp: 0.6, sp: 0.5, RA: 2.7, RO: 0.1, RE: 0.4, LA: 2.7, LO: 0.1, LE: 0.4, LH: 1.2, LK: 1.8, RH: 1.0, RK: 1.8, RW: 0.6 });


// ---------- skeleton ----------
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = V(), v2 = V(), one = V(1, 1, 1);
const mt = new THREE.Matrix4(), mo = new THREE.Matrix4(), rootM = new THREE.Matrix4(), hold = new THREE.Matrix4();
const vx = V(), vy = V(), vz = V(), mb = new THREE.Matrix4(), q3 = new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
function skeleton(m, base, c, J, spin, flip, tw, rl = 0) {
  const node = (i, parent, x, y, z) => m[i].multiplyMatrices(parent, mt.compose(v1.set(x, y, z), q1, one));
  q1.setFromAxisAngle(Y, c[2] + spin); q1.multiply(q2.setFromAxisAngle(X, c[0] + flip)); q1.multiply(q2.setFromAxisAngle(Z, c[1] + rl)); q1.multiply(q2.setFromAxisAngle(Y, tw)); node(0, base, 0, c[22], 0);
  q1.setFromEuler(e1.set(c[3] * 0.45, c[4] * 0.4, c[5] * 0.5, 'YXZ')); node(15, m[0], 0, 0.085, 0); q1.setFromEuler(e1.set(c[3] * 0.55, c[4] * 0.6, c[5] * 0.5, 'YXZ')); node(1, m[15], 0, 0.17, 0);
  q1.setFromEuler(e1.set(c[6] - c[3] * 0.5, c[7] - c[4] * 0.7, -c[5] * 0.4, 'YXZ')); node(2, m[1], 0, 0.385, 0.008);
  for (const s of [1, -1]) {
    const o = s > 0 ? 8 : 12, h = s > 0 ? 16 : 19, A = s > 0 ? 3 : 6, L = s > 0 ? 9 : 12, lift = clamp(c[o] - 1.1, 0, 2) * 0.026 + clamp(c[o + 1] - 0.8, 0, 1) * 0.02;
    q1.setFromAxisAngle(Y, s * c[o + 2]); q1.multiply(q2.setFromAxisAngle(Z, s * c[o + 1])); q1.multiply(q2.setFromAxisAngle(X, -c[o])); node(A, m[1], s * (J.sx - lift * 0.5), 0.262 + lift, -0.01);
    q1.setFromAxisAngle(X, -c[o + 3]); node(A + 1, m[A], 0, -0.285, 0); q1.setFromAxisAngle(X, -0.12 * c[o + 3]); node(A + 2, m[A + 1], 0, -0.265, 0);
    q1.setFromAxisAngle(Z, s * c[h + 1]); q1.multiply(q2.setFromAxisAngle(X, -c[h])); node(L, m[0], s * J.hx, -0.045, 0);
    q1.setFromAxisAngle(X, c[h + 2]); node(L + 1, m[L], 0, -0.44, 0); q1.setFromAxisAngle(X, c[s > 0 ? 24 : 25]); node(L + 2, m[L + 1], 0, -0.44, 0);
  }
}
// Boneless limbs at rest: straight chains, used once when the body is sculpted.
function rest(m) { const p = V(), d = V(), z = V(), y = V(), x = V(); const lay = (b, n, len) => { for (let i = 0; i < n; i++) { y.copy(d).negate(); z.set(0, 0, 1).addScaledVector(y, -y.z); if (z.lengthSq() < 0.01) z.set(0, 1, 0); z.normalize(); x.crossVectors(y, z); m[b + i].makeBasis(x, y, z).setPosition(p); p.addScaledVector(d, len); } };
  for (const k in LINK) { p.setFromMatrixPosition(m[k]); d.set(0, -1, 0).transformDirection(m[k]); lay(LINK[k], 6, k < 9 ? ARM : LEGL); } TAIL.forEach((t, i) => { const s = i % 2 ? -1 : 1, lo = i > 1; p.set(s * (lo ? 0.06 : 0.03), lo ? 0.12 : 0.215, lo ? -0.085 : -0.12).applyMatrix4(m[2]); d.set(s * (lo ? 0.6 : 0.2), lo ? -0.25 : 0.15, -1).normalize(); lay(t, TN, TL); }); }
// How stiff each joint is. Hands, feet and head lag behind the body, which is what makes motion flow.
const STIFF = KEYS.map((k) => (/^[LR][EKF]|RW|hy|hp/.test(k) ? 0.72 : /^[LR][AOT]/.test(k) ? 0.86 : /^[LR][HS]/.test(k) ? 0.9 : 1)), DAMP = KEYS.map((k) => (/^[LR][EKF]|RW/.test(k) ? 0.6 : /^[LR][AOT]|hy|hp/.test(k) ? 0.7 : 0.88));
const mix = (o, a, b, t) => { for (let i = 0; i < NK; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };

// Moves in the air. Each is a list of [time 0..1, pose], plus whole turns: f flips, t twists, s spins.
export const TRICKS = {
  leap: { d: 0.62, k: [[0, 'rise'], [0.35, 'split'], [1, 'fallA']] },
  front: { d: 0.6, f: 1, k: [[0, 'rise'], [0.2, 'tuck'], [0.62, 'tuck'], [1, 'fallB']] },
  double: { d: 0.95, f: 2, k: [[0, 'layout'], [0.16, 'tuck'], [0.72, 'tuck'], [1, 'swan']] },
  back: { d: 0.8, f: -1, k: [[0, 'rise'], [0.3, 'layout'], [0.75, 'layout'], [1, 'fallA']] },
  cork: { d: 0.95, f: -1, t: 1, k: [[0, 'layout'], [0.25, 'wrap'], [0.65, 'wrap'], [1, 'fallB']] },
  barrel: { d: 0.9, t: 2, k: [[0, 'swan'], [0.2, 'spinH'], [0.7, 'spinH'], [1, 'swan']] },
  swan: { d: 1.1, k: [[0, 'layout'], [0.25, 'swan'], [0.8, 'swan'], [1, 'fallA']] },
  gainer: { d: 1.0, f: -1, t: 0.0, k: [[0, 'sw2'], [0.25, 'split'], [0.6, 'layout'], [1, 'fallA']] },
  roll: { d: 0.46, f: 1, k: [[0, 'land'], [0.2, 'tuck'], [0.7, 'tuck'], [1, 'land']] },
  // f: somersaults, r: cartwheels, t: twists, s: flat spins, y: how far she turns sideways first, which makes a somersault a cartwheel
  pike: { d: 0.78, f: 1, k: [[0, 'layout'], [0.3, 'sw3'], [0.62, 'tuck'], [1, 'fallB']] },
  triple: { d: 1.15, f: 3, k: [[0, 'layout'], [0.12, 'tuck'], [0.78, 'tuck'], [1, 'star']] },
  layback: { d: 1.25, f: -1, k: [[0, 'sw2'], [0.3, 'layout'], [0.7, 'star'], [1, 'fallA']] },
  helix: { d: 1.1, t: 3, k: [[0, 'swan'], [0.16, 'spinH'], [0.74, 'spinH'], [1, 'star']] },
  corks: { d: 1.15, f: 1, t: 2, k: [[0, 'layout'], [0.2, 'wrap'], [0.7, 'wrap'], [1, 'swan']] },
  cartwheel: { d: 0.95, r: 1, y: 0.25, k: [[0, 'rise'], [0.25, 'star'], [0.75, 'star'], [1, 'fallA']] },
  windmill: { d: 1.2, r: 2, y: 0.25, k: [[0, 'split'], [0.25, 'star'], [0.7, 'split'], [1, 'fallB']] },
  sidewind: { d: 1.0, r: -1, y: 0.25, t: 1, k: [[0, 'whip'], [0.3, 'swirl'], [0.72, 'layout'], [1, 'fallA']] },
  pinwheel: { d: 1.15, s: 2, k: [[0, 'swirl'], [0.25, 'star'], [0.7, 'star'], [1, 'glide']] },
  butterfly: { d: 1.0, s: 1, t: 1, k: [[0, 'whip'], [0.3, 'split'], [0.65, 'swan'], [1, 'fallB']] },
  ribbon: { d: 1.3, f: 1, s: 1, k: [[0, 'swirl'], [0.35, 'layout'], [0.7, 'swirl'], [1, 'swan']] },
  kick: { d: 0.75, s: 1, k: [[0, 'coil'], [0.35, 'whip'], [0.7, 'split'], [1, 'fallA']] },
  superman: { d: 1.2, t: 1, k: [[0, 'layout'], [0.2, 'zip'], [0.75, 'swan'], [1, 'fallB']] },
  drift: { d: 1.4, k: [[0, 'sw2'], [0.25, 'star'], [0.55, 'swan'], [0.8, 'glide'], [1, 'fallA']] },
  recline: { d: 1.3, k: [[0, 'sw3'], [0.3, 'layout'], [0.6, 'recl'], [1, 'fallB']] },
  vault: { d: 0.6, f: 1, t: 0.0, k: [[0, 'rise'], [0.25, 'split'], [0.6, 'tuck'], [1, 'fallA']] },
};

// How loosely each bone hangs. Hips barely move; hands and feet whip around.
const JELLY = [0.06, 0.22, 0.42, 0.3, 0.68, 1.0, 0.3, 0.68, 1.0, 0.24, 0.55, 0.9, 0.24, 0.55, 0.9, 0.12], vb2 = V(), vb3 = V(), ax1 = V(), ax2 = V(), az2 = V();
// The limb that travels farthest in a move is the one that whips out. Returns its first bone.
export function limbOf(m) { const d = (a, n) => { let s = 0; for (let i = a; i < a + n; i++) s += Math.abs(m.b[i] - m.a[i]); return s; }; const L = [[3, d(8, 4)], [6, d(12, 4)], [9, d(16, 3) * 1.25], [12, d(19, 3) * 1.25]].sort((a, b) => b[1] - a[1]); return L[0][0]; }

// The part of a weapon that does the work: where it starts, where it ends, how thick it is.
const extent = (W) => { let lo = 9, hi = -9, r = 0; for (const [g, x, y, , w, h] of W.parts) { const c = g === 'octa' || g === 'box' || g === 'ring', a = c ? y - h / 2 : Math.min(y, y + h), b = c ? y + h / 2 : Math.max(y, y + h); lo = Math.min(lo, a); hi = Math.max(hi, b); r = Math.max(r, Math.min(0.24, Math.abs(x) + w * 0.4)); } return [Math.max(lo, hi - Math.max(0.5, (hi - lo) * 0.62)), hi, Math.max(0.04, r * 0.7)]; };
const aP = V(), aS = V(), aX = V(), aZ = V(), aQ = new THREE.Quaternion(), aQ2 = new THREE.Quaternion();
export class Puppet {
  constructor(look) {
    this.look = look; this.type = look.body || 'grunt'; this.J = JOINT(this.type); this.soft = this.type === 'hero'; if (this.soft) { this.gel = new Gel(); this.want = pose({}); } this.cur = pose({}); this.vel = new Float32Array(NK); this.ref = POSES.idle; this.tmp = pose({}); this.tm2 = pose({}); this.phase = Math.random() * 6; this.clock = Math.random() * 9;
    this.quat = new THREE.Quaternion(); this.rl = 0; this.spin = 0; this.flip = 0; this.tw = 0; this.flash = 0; this.fade = 1; this.k = 18; this.side = 1; this.m = Array.from({ length: NB }, () => new THREE.Matrix4());
    this.hand = V(); this.handL = V(); this.chest = V(); this.head = V(); this.kneeL = V(); this.kneeR = V(); this.footL = V(); this.footR = V(); this.neck = V(); this.stA = V(0, 1, 0); this.st = 0; this.stV = 0; this.lash = 0; this.lashD = V(0, 0, 1); this.jd = 0; this.jp = new Float32Array(NB * 3); this.jv = new Float32Array(NB * 3); this.lastP = V(); this.vb = V(); this.scale = look.scale || 1.3; this.trick = null;
  }
  // Running: the stride lengthens and the body leans in as you speed up.
  run(speed, dt, climb = false) {
    this.phase += dt * (this.soft ? clamp(4.5 + speed * 0.55, 5, 16) : clamp(5.5 + speed * 0.5, 5.5, 17.5)); const f = this.phase, s = Math.sin(f), c = Math.cos(f), a = clamp(speed / 14.5, 0.3, 1.2), t = this.tmp, fast = clamp((speed - 17) / 14, 0, 1); t.fill(0);
    const leg = (p) => { const S = Math.sin(p), C = Math.cos(p); return [0.38 * a + S * (0.95 + 0.2 * fast) * a + 0.1 * Math.sin(2 * p) * a, 0.28 + (0.95 - 0.95 * Math.sin(p + 0.9)) * 0.98 * a * (C > 0 ? 0.72 : 1), 0.25 - 0.5 * S + 0.35 * Math.max(0, -S)]; }, L = leg(f), R = leg(f + Math.PI);
    t[IX.LH] = L[0]; t[IX.LK] = L[1]; t[IX.LF] = L[2]; t[IX.RH] = R[0]; t[IX.RK] = R[1]; t[IX.RF] = R[2];
    t[IX.rp] = (climb ? 0.12 : 0.14 + 0.24 * fast + 0.1 * a); t[IX.sp] = 0.14 * a + 0.05 * Math.sin(2 * f + 0.6); t[IX.st] = -s * 0.34 * a; t[IX.ry] = s * 0.13 * a; t[IX.rr] = c * 0.05 * a; t[IX.sr] = -c * 0.06 * a; t[IX.hp] = -0.2 * a - 0.18 * fast; t[IX.hy] = 0;
    const arm = (S) => [0.12 - S * 1.05 * a, 0.2 + 0.05 * S, -0.12 - 0.14 * S, 1.45 - 0.42 * S], la = arm(s), ra = arm(-s); t.set(la, IX.LA); t.set(ra, IX.RA); t[IX.RW] = 0.45; t[IX.y] = -0.05 + 0.055 * a * Math.cos(2 * f + 0.5); if (this.soft) { t[IX.rr] = c * 0.11 * a; t[IX.sr] = -c * 0.16 * a; t[IX.ry] = s * 0.24 * a; t[IX.st] = -Math.sin(f - 0.5) * 0.5 * a; t[IX.LE] -= 0.35; t[IX.RE] -= 0.35; t[IX.LO] += 0.18 + 0.12 * c; t[IX.RO] += 0.18 - 0.12 * c; t[IX.LK] *= 1.12; t[IX.RK] *= 1.12; } this.ref = t; this.k = this.soft ? 30 : 34;
  }
  set(p, k = 16) { this.ref = p; this.k = k; }
  mirrored(p, on) { if (!on) return p; const o = this.tm2; for (let i = 0; i < NK; i++) o[i] = p[SWAP[i]] * NEG[i]; return o; }
  // Play an attack at progress u (0..1): a slow coil, then everything releases at once and overshoots, like a whip.
  attack(m, u) {
    const t = this.tmp, A = m.a, B = m.b, r0 = this.soft ? 0.19 : 0.3, r1 = this.soft ? 0.27 : 0.4; if (u < r0) { const w = smooth(u / r0); for (let i = 0; i < NK; i++) t[i] = A[i] - (B[i] - A[i]) * (this.soft ? 0.42 : 0.22) * w; this.k = this.soft ? 44 : 34; }
    else if (u < r1) { const w = ((u - r0) / (r1 - r0)) ** 2; for (let i = 0; i < NK; i++) t[i] = A[i] + (B[i] - A[i]) * (0.3 + w); this.k = 84; }
    else { const q = u - r1, f = (this.soft ? 0.48 : 0.25) * Math.exp(-q * 9) * Math.cos(q * 26) - smooth((u - 0.62) / 0.38) * (this.soft ? 0.1 : 0.5), rs = this.soft ? smooth((u - 0.55) / 0.3) * 0.8 : 0, I = POSES.idle; for (let i = 0; i < NK; i++) { const e = B[i] + (B[i] - A[i]) * f; t[i] = e + (I[i] - e) * rs; } this.k = u < 0.5 && this.soft ? 72 : 46; }
    this.ref = t; const e = u < 0.3 ? -0.05 * smooth(u / 0.3) : u < 0.55 ? -0.05 + 0.95 * (1 - (1 - (u - 0.3) / 0.25) ** 2.4) : 0.9 + 0.1 * smooth((u - 0.55) / 0.35); const e2 = m.set ? smooth(u / 0.34) : e; this.spin = -m.spin * Math.PI * 2 * e2; this.flip = m.flip * Math.PI * 2 * e2; this.tw = (m.tw || 0) * Math.PI * 2 * e;
    const l0 = this.soft ? 0.25 : 0.32, q = u < l0 ? -0.16 * smooth(u / l0) : Math.exp(-Math.max(0, u - 0.36) * 11) * Math.cos((u - 0.38) * 17) * (this.soft ? 1.25 : 1); this.lash = q; this.limb = m.limb ??= limbOf(m);
  }
  // A shove that ripples through the body. axis = direction, amt > 0 stretches, < 0 squashes.
  poke(axis, amt) { this.stA.copy(axis).normalize(); this.stV += amt * 24; }
  start(name, dir = 1) { this.trick = { n: TRICKS[name], t: 0, dir, f0: this.flip, t0: this.tw, s0: this.spin }; }
  // Advance the current air move. Returns false once it is over.
  air(dt) {
    const T = this.trick; if (!T) return false; T.t += dt; const n = T.n, u = clamp(T.t / n.d, 0, 1), K = n.k; let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; mix(this.tmp, POSES[K[i][1]], POSES[K[i + 1][1]], smooth((u - K[i][0]) / (K[i + 1][0] - K[i][0]))); this.ref = this.mirrored(this.tmp, T.dir < 0); this.k = 17;
    const e = u * u * (3 - 2 * u) * 0.75 + u * 0.25; this.flip = T.f0 * (1 - smooth(u * 3)) + (n.f || 0) * Math.PI * 2 * e; this.tw = T.t0 * (1 - smooth(u * 3)) + (n.t || 0) * T.dir * Math.PI * 2 * e; this.rl = (n.r || 0) * T.dir * Math.PI * 2 * e; this.spin = n.s || n.y ? T.s0 * (1 - smooth(u * 3)) + (n.s || 0) * T.dir * Math.PI * 2 * e + (n.y || 0) * T.dir * Math.PI * 2 * smooth(Math.min(1, u * 5)) * smooth(Math.min(1, (1 - u) * 5)) : this.spin * Math.exp(-10 * dt); if (u >= 1) { this.trick = null; this.flip = this.tw = this.rl = 0; if (n.s) this.spin = 0; } return true;
  }
  // Unwind any leftover turn the short way round.
  settle(dt, k = 13) { this.trick = null; for (const q of ['flip', 'tw', 'spin']) { let r = this[q] % (Math.PI * 2); if (r > Math.PI) r -= Math.PI * 2; if (r < -Math.PI) r += Math.PI * 2; this[q] = r * Math.exp(-k * dt); } }
  // Falling: never still. Arms circle for balance and the legs cycle through the air.
  flail(dt, k = 9, amt = 1) { this.clock += dt * 5.2; const u = 0.5 + 0.5 * Math.sin(this.clock), t = mix(this.tmp, POSES.fallA, POSES.fallB, u), c = this.clock; t[IX.LA] += Math.sin(c * 1.31) * 0.35 * amt; t[IX.RA] += Math.sin(c * 1.17 + 2) * 0.35 * amt; t[IX.LO] += Math.cos(c * 1.31) * 0.2; t[IX.RO] += Math.cos(c * 1.17 + 2) * 0.2; t[IX.rr] = Math.sin(c * 0.61) * 0.16; t[IX.ry] = Math.sin(c * 0.47) * 0.2; this.ref = t; this.k = k; }
  // Fighting in mid-air: loose legs, and the body rolls with the fall.
  adrift(dt, amt = 1) { this.clock += dt * 4.4; const t = this.ref === this.tmp ? this.tmp : (this.tmp.set(this.ref), (this.ref = this.tmp)), c = this.clock; t[IX.LH] += Math.sin(c * 1.3) * 0.3 * amt; t[IX.RH] += Math.sin(c * 1.3 + 2.4) * 0.3 * amt; t[IX.LK] += Math.sin(c * 1.7 + 1) * 0.25 * amt; t[IX.RK] += Math.cos(c * 1.5) * 0.25 * amt; t[IX.rr] += Math.sin(c * 0.8) * 0.22 * amt; t[IX.ry] += Math.cos(c * 0.6) * 0.16 * amt; }
  // Feet that stay where they are put. Each leg bends to reach its foothold, and takes a quick step when the body moves on.
  stance(S) {
    const on = this.floor != null; this.gw = damp(this.gw || 0, on ? 1 : 0, on ? 20 : 26, Math.min(this.jd, 0.04)); if (this.gw < 0.03) { this.ft = null; return; } const F = this.ft ||= { 9: { p: V(), t: 1, a: V(), b: V(), n: true, w: 1 }, 12: { p: V(), t: 1, a: V(), b: V(), n: true, w: 1 } }, dt = Math.min(this.jd, 0.04), m = this.m; vz.set(0, 0, 1).applyQuaternion(this.quat).setY(0); if (vz.lengthSq() < 0.05) vz.set(0, 0, 1); vz.normalize(); const fy = (this.floor ?? this.lastF) + 0.1 * S; if (on) this.lastF = this.floor;
    for (const L of [9, 12]) {
      const f = F[L], hip = v1.setFromMatrixPosition(m[L]), foot = v2.setFromMatrixPosition(m[L + 2]), kick = foot.y > fy + 0.42 * S; f.w = damp(f.w, kick ? 0 : 1, kick ? 40 : 16, dt); vb2.copy(foot).setY(fy); if (f.n || f.p.distanceTo(vb2) > 1.6 * S) { f.p.copy(vb2); f.n = false; f.t = 1; }
      const other = F[L === 9 ? 12 : 9]; if (f.t >= 1 && (kick ? false : Math.hypot(f.p.x - vb2.x, f.p.z - vb2.z) > 0.36 * S) && other.t >= 0.6) { f.a.copy(f.p); f.b.copy(vb2); f.t = 0; } if (f.t < 1) { f.t = Math.min(1, f.t + dt / 0.11); f.b.lerp(vb2, 0.3); f.p.lerpVectors(f.a, f.b, smooth(f.t)); } f.p.y = fy + Math.sin(f.t * Math.PI) * 0.16 * S * (f.t < 1 ? 1 : 0);
      const w = f.w * this.gw; if (w < 0.03) continue; foot.lerp(f.p, w); const l = 0.44 * S, D = vx.subVectors(foot, hip), d = clamp(D.length(), 0.12 * S, 1.985 * l); D.normalize(); foot.copy(hip).addScaledVector(D, d);
      vy.copy(vz).addScaledVector(D, -vz.dot(D)); if (vy.lengthSq() < 0.01) continue; vy.normalize(); const h = Math.sqrt(Math.max(0, l * l - d * d * 0.25)), K = vb3.copy(hip).addScaledVector(D, d * 0.5).addScaledVector(vy, h);
      const bone = (M, a, b, z) => { ax2.subVectors(a, b).normalize(); az2.copy(z).addScaledVector(ax2, -z.dot(ax2)).normalize(); ax1.crossVectors(ax2, az2); M.makeBasis(ax1.multiplyScalar(S), ax2.multiplyScalar(S), az2.multiplyScalar(S)); M.setPosition(a); }; bone(m[L], hip, K, vy); bone(m[L + 1], K, foot, vy);
      if (w > 0.4) { ax2.set(0, 1, 0); az2.copy(vz); ax1.crossVectors(ax2, az2); m[L + 2].makeBasis(ax1.multiplyScalar(S), ax2.multiplyScalar(S), az2.multiplyScalar(S)); } m[L + 2].setPosition(foot);
    }
  }
  // Turn the body so it faces f with its head toward u.
  aim(f, u, k, dt) {
    if (f.lengthSq() < 1e-4) return; vz.copy(f).normalize(); vx.crossVectors(u, vz); if (vx.lengthSq() < 1e-3) return; vx.normalize(); vy.crossVectors(vz, vx);
    mb.makeBasis(vx, vy, vz); q3.setFromRotationMatrix(mb); this.quat.slerp(q3, dt === undefined ? 1 : 1 - Math.exp(-k * dt));
  }
  // Every joint is a spring chasing the pose, so it swings through and settles instead of stopping dead.
  step(dt) {
    let r = this.ref; if (this.soft) { const g = this.want, e = 1 - Math.exp(-dt * (this.k > 60 ? 70 : 9 + this.k * 0.75)); for (let i = 0; i < NK; i++) g[i] += (r[i] - g[i]) * e; r = g; }
    const c = this.cur, v = this.vel, w0 = clamp(this.k * 1.05 + 4, 6, this.soft ? 96 : 62), n = dt > 0.009 ? 2 : 1, h = dt / n;
    for (let s = 0; s < n; s++) for (let i = 0; i < NK; i++) { const w = w0 * STIFF[i]; v[i] = (v[i] + (r[i] - c[i]) * w * w * h) / (1 + 2 * DAMP[i] * w * h + w * w * h * h); c[i] += v[i] * h; } this.flash = damp(this.flash, 0, 24, dt); this.jd += dt; if (!this.trick && this.rl) { this.rl -= Math.round(this.rl / 6.2832) * 6.2832; this.rl *= Math.exp(-14 * dt); if (Math.abs(this.rl) < 0.01) this.rl = 0; }
  }
  solve(pos) {
    const S = this.scale; skeleton(this.m, rootM.compose(pos, this.quat, v2.set(S, S, S)), this.cur, this.J, this.spin, this.flip, this.tw, this.rl); this.stance(S); const fdt = Math.min(this.jd, 0.04); this.jelly(pos, S); if (this.soft) this.gel.update(this, pos, S, fdt, this.eye); const m = this.m, g = (o, i, x = 0, y = 0, z = 0) => o.set(x, y, z).applyMatrix4(m[i]); g(this.head, 2, 0, 0.14, 0); this.chest.setFromMatrixPosition(m[15]); g(this.handL, 5, 0, -0.07, 0); g(this.hand, 8, 0, -0.07, 0); g(this.kneeL, 10); g(this.kneeR, 13); g(this.footL, 11, 0, -0.05, 0.05); g(this.footR, 14, 0, -0.05, 0.05); g(this.neck, 1, 0, 0.32, -0.085); return m; }
  // Liquid motion. Hands, feet and head are springs that trail behind and catch up late; the body stretches along its
  // path and squashes when it stops; the striking limb shoots out and recoils.
  jelly(pos, S) {
    const m = this.m, dt = Math.min(this.jd, 0.04), P = this.jp, W = this.jv; this.jd = 0; const big = S > 6 ? 0.25 : 1;
    if (dt > 0) {
      vy.copy(this.vb); vb2.subVectors(pos, this.lastP); if (vb2.length() > 9) { vb2.set(0, 0, 0); P.fill(0); W.fill(0); } vb2.multiplyScalar(1 / dt); this.vb.lerp(vb2, 0.5); this.lastP.copy(pos); vx.subVectors(this.vb, vy).multiplyScalar(1 / dt); const al = vx.length(); if (al > 700) vx.multiplyScalar(700 / al);
      const n = dt > 0.012 ? 3 : 2, h = dt / n; for (let i = 0; i < NJ; i++) { const g = JELLY[i] * (i > 8 && i < 15 && this.gw > 0.3 ? 1 - 0.9 * this.gw : 1), w = 25 - 6 * g, e = m[i].elements, k = i * 3; const ox = (e[12] - pos.x) - (this.jr?.[k] ?? e[12] - pos.x), oy = (e[13] - pos.y) - (this.jr?.[k + 1] ?? e[13] - pos.y), oz = (e[14] - pos.z) - (this.jr?.[k + 2] ?? e[14] - pos.z); P[k] -= ox * 0.62 * g; P[k + 1] -= oy * 0.62 * g; P[k + 2] -= oz * 0.62 * g;
        for (let s = 0; s < n; s++) for (let q = 0; q < 3; q++) { const A = q === 0 ? vx.x : q === 1 ? vx.y : vx.z; W[k + q] = (W[k + q] + (-P[k + q] * w * w - A * 0.055 * g) * h) / (1 + 0.62 * w * h); P[k + q] += W[k + q] * h; }
        const l = Math.hypot(P[k], P[k + 1], P[k + 2]), mx = 0.3 * S * g * big; if (l > mx) { const f = mx / l; P[k] *= f; P[k + 1] *= f; P[k + 2] *= f; W[k] *= 0.8; W[k + 1] *= 0.8; W[k + 2] *= 0.8; } }
      const R = this.jr ||= new Float32Array(NB * 3); for (let i = 0; i < NJ; i++) { const e = m[i].elements; R[i * 3] = e[12] - pos.x; R[i * 3 + 1] = e[13] - pos.y; R[i * 3 + 2] = e[14] - pos.z; }
      const sp = this.vb.length(), goal = clamp((sp - 22) / 330, 0, 0.17) * big; if (sp > 24 && Math.abs(this.st) < 0.1) this.stA.lerp(vb2.copy(this.vb).multiplyScalar(1 / sp), 0.3).normalize(); for (let s = 0; s < n; s++) { this.stV += ((goal - this.st) * 620 - this.stV * 13) * h; this.st += this.stV * h; } this.st = clamp(this.st, -0.34, 0.5); this.lash *= Math.exp(-dt * 7);
    }
    const drag = clamp(this.vb.length() / 60, 0, 1) * 0.05 * S * big; vb2.copy(this.vb); if (vb2.lengthSq() > 1) vb2.normalize(); for (let i = 0; i < NJ; i++) { const e = m[i].elements, k = i * 3, g = (this.soft && i > 2 && i < 15 ? 0.35 : 1) * JELLY[i] * (i > 8 && i < 15 && this.gw > 0.3 ? 0.1 : 1); e[12] += P[k] * big - vb2.x * drag * g; e[13] += P[k + 1] * big - vb2.y * drag * g; e[14] += P[k + 2] * big - vb2.z * drag * g; }
    if (Math.abs(this.lash) > 0.01 && this.limb && !(this.limb > 8 && this.ft && this.ft[this.limb].w > 0.5)) { const L = this.limb, D = this.lashD, r = this.lash * 0.62 * S; [0.12, 0.5, 1].forEach((f, i) => { const e = m[L + i].elements; e[12] += D.x * r * f; e[13] += D.y * r * f; e[14] += D.z * r * f; }); }
    if (Math.abs(this.st) > 0.004) { const a = this.stA, k = 1 + this.st, c = 1 / Math.sqrt(k), f = k - c; hold.set(c + f * a.x * a.x, f * a.x * a.y, f * a.x * a.z, 0, f * a.y * a.x, c + f * a.y * a.y, f * a.y * a.z, 0, f * a.z * a.x, f * a.z * a.y, c + f * a.z * a.z, 0, 0, 0, 0, 1); for (let i = 0; i < NJ; i++) { const e = m[i].elements; e[12] -= pos.x; e[13] -= pos.y; e[14] -= pos.z; m[i].premultiply(hold); e[12] += pos.x; e[13] += pos.y; e[14] += pos.z; } }
  }
  // Standing still is never still: a slow sway that travels up from the hips to the hands.
  sway(dt) { this.clock += dt * 1.9; const c = this.clock, t = this.tmp; t.set(POSES.idle); t[IX.y] += Math.sin(c * 2) * 0.022; t[IX.hy] += Math.sin(c * 0.7) * 0.12; t[IX.sr] = Math.sin(c) * 0.09; t[IX.rr] = -Math.sin(c) * 0.045; t[IX.st] += Math.sin(c - 0.6) * 0.1; t[IX.sp] += Math.sin(c * 2 - 0.8) * 0.05; for (const [k, o] of [['L', 0], ['R', 1.4]]) { t[IX[k + 'A']] += Math.sin(c - 1.1 - o) * 0.16; t[IX[k + 'O']] += Math.sin(c * 0.9 - 1.5 - o) * 0.12; t[IX[k + 'E']] += Math.sin(c - 2 - o) * 0.28; } this.ref = t; this.k = 9; }
  // Build a weapon out of its parts at a point in space.
  build(B, hold, W, o, fl, fd) { for (const [g, x, y, z, w, h, d, c, t] of W.parts) { q1.setFromAxisAngle(X, t || 0); mt.compose(v1.set(x, y, z), q1, v2.set(w, h, d)); B.push(g, mo.multiplyMatrices(hold, mt), c === 'g' ? W.col : METAL, c === 'g' ? W.col : o, fl, fd); } q1.identity(); }
  free(B, p, q, size) { const L = this.look, W = L.weapon; if (!W?.parts) return; const S = this.scale * size; hold.compose(p, q, v2.set(S, S, S)); this.build(B, hold, W, L.out, 0, 1); }
  // Weapons in hand. Whips, chains and jointed staffs are real ropes that crack toward whatever you hit.
  arm(B, W, o, fl, fd) {
    this.bases ||= []; const yy = W.ext ||= extent(W); this.bases.length = W.dual ? 2 : 1;
    const Z = W.size || 1; (W.dual ? [-1, 1] : [-1]).forEach((s, hi) => {
      q1.setFromAxisAngle(X, Math.PI / 2 + (s < 0 ? this.cur[IX.RW] : 0.9)); hold.multiplyMatrices(this.m[s < 0 ? 8 : 5], mt.compose(v1.set(0, -0.075, 0.012), q1, v2.set(Z, Z, Z))); q1.identity(); const AM = this.wg, AH = AM && AM.on > 0 ? AM[s < 0 ? 'R' : 'L'] : null;
      if (AH?.on) { const u2 = this.scale * Z; hold.decompose(aP, aQ, aS); aX.crossVectors(AH.d, AH.t).normalize(); hold.makeBasis(aX, AH.d, aZ.crossVectors(aX, AH.d)); aQ2.setFromRotationMatrix(hold); aQ.slerp(aQ2, AM.on); aP.addScaledVector(AH.d, AH.s * AM.on * this.scale * 0.6); hold.compose(aP, aQ, aS.set(u2, u2 * (1 + (AM.grow - 1) * AM.on), u2 * (1 + (AM.grow - 1) * 1.6 * AM.on))); } const base = hd2.copy(hold); this.build(B, base, W, o, fl, fd); { const h = this.bases[hi] ||= { m: new THREE.Matrix4(), tip: V() }; h.m.copy(base); h.y0 = yy[0]; h.y1 = yy[1]; h.r = yy[2]; h.tip.set(0, yy[1], 0).applyMatrix4(base); } const R = W.rope; if (!R) return;
      const S = this.scale * Z, N = R.n, T = this.gel?.t ?? 0, K = (this.rope ||= [])[hi] ||= { p: Array.from({ length: N }, () => V()), o: Array.from({ length: N }, () => V()), t: T, x: 0, w: 0 }; if (K.p.length !== N) { this.rope[hi] = null; return; } const dt = Math.min(0.04, T - K.t); K.t = T; const top = ra.set(0, Math.max(...W.parts.map((p) => p[2] + (p[0] === 'octa' || p[0] === 'box' || p[0] === 'ring' ? 0 : p[5]))), 0).applyMatrix4(base), dir = rb.set(0, 1, 0).transformDirection(base), seg = (R.len * S) / (N - 1); if (K.p[0].distanceTo(top) > 12) K.p.forEach((p, i) => { p.copy(top).addScaledVector(dir, i * seg); K.o[i].copy(p); });
      const to = this.lashTo; K.w += ((to ? 1 : 0) - K.w) * Math.min(1, dt * (to ? 34 : 9)); if (to) (K.q ||= V()).copy(to); K.p[0].copy(top);
      if (dt > 0) for (let i = 1; i < N; i++) { const p = K.p[i], q = K.o[i]; v1.subVectors(p, q).multiplyScalar(0.93); q.copy(p); p.add(v1).addScaledVector(dir, i < 3 ? dt * 3 : 0); p.y -= dt * dt * 30; if (K.w > 0.02) { const u = i / (N - 1); v2.lerpVectors(top, K.q, u); v2.y += Math.sin(u * 3.14) * (0.5 + 0.8 * Math.sin(T * 26 - u * 7)) * (1 - 0.5 * u); v2.addScaledVector(rc.crossVectors(dir, v1.set(0, 1, 0)), Math.sin(u * 6.28 - T * 22) * 0.5 * (1 - u)); p.lerp(v2, K.w * 0.55); } }
      const far = K.w > 0.05 ? Math.max(seg, (K.q.distanceTo(top) / (N - 1)) * 1.08) : seg; for (let k = 0; k < 4; k++) for (let i = 1; i < N; i++) { v1.subVectors(K.p[i], K.p[i - 1]); const d = v1.length() || 1e-4; if (d > far || !R.seg && d < seg * 0.4) K.p[i].copy(K.p[i - 1]).addScaledVector(v1, Math.min(d, far) / d); }
      const lay = (g, a, b, w, d, c) => { v1.subVectors(b, a); const l = v1.length() || 1e-4; q2.setFromUnitVectors(Y, v1.multiplyScalar(1 / l)); mt.compose(a, q2, v2.set(w, l, d)); B.push(g, mt, c, W.col, fl, fd); };
      for (let i = 1; i < N; i++) { const a = K.p[i - 1], b = K.p[i], w = R.w * S * (1.25 - (0.7 * i) / N); if (R.link) { lay('rod', a, b, w * 0.6, w * 0.6, METAL); const [g, lw, ll, c] = R.link; v1.subVectors(b, a).normalize(); q2.setFromUnitVectors(Y, v1); mt.compose(a, q2, v2.set(lw * S, ll * S, lw * S * (g === 'blade' ? 0.3 : 1))); B.push(g, mt, c === 'g' ? W.col : METAL, W.col, fl, fd); } else if (R.seg) lay('rod', a, b, w, w, i % 3 ? METAL : W.col); else lay('rod', a, b, w, w, W.col); }
      if (R.end) { const [g, w, l, c] = R.end, a = K.p[N - 1]; v1.subVectors(a, K.p[N - 2]).normalize(); q2.setFromUnitVectors(Y, v1); mt.compose(g === 'octa' ? v2.copy(a).addScaledVector(v1, l * S * 0.4) : a, q2, rc.set(w * S, l * S, g === 'blade' ? w * S * 0.4 : w * S)); B.push(g, mt, c === 'g' ? W.col : METAL, W.col, fl, fd); this.tip = (this.tip || V()).copy(a); this.bases[hi].tip.copy(a); const h = this.bases[hi]; h.m.compose(a, q2, v2.set(S, S, S)); h.y0 = -0.35; h.y1 = Math.max(0.3, l * 0.9); h.r = Math.max(0.05, w * 0.35); }
    });
  }
  snapshot(pos) { this.solve(pos); return this.m.map((m) => m.clone()); }

  draw(B, pos, fadeOverride) {
    const L = this.look, fl = this.flash, fd = fadeOverride ?? this.fade, o = L.out, k = Math.min(2.2, o[3]); this.solve(pos); if (fd <= 0.02) return;
    if (this.soft) B.bodies.gel.show(this.gel, this.scale, L, fl, fd, this.pw || 0); B.bodies.add(this.type, this.m, { a: L.col, b: L.col2, glow: L.glow, rim: [o[0] * k, o[1] * k, o[2] * k], flash: fl, fade: fd, add: L.add || 0 });
    const put = (g, m, x, y, z, sx, sy, sz, cc) => { mt.compose(v1.set(x, y, z), q1, v2.set(sx, sy, sz)); B.push(g, mo.multiplyMatrices(m, mt), cc, o, fl, fd); };
    if (L.weapon?.parts) { if (!this.away) this.arm(B, L.weapon, o, fl, fd); } else if (L.weapon) for (const s of L.weapon.dual ? [-1, 1] : [-1]) {
      const W = L.weapon; q1.setFromAxisAngle(X, Math.PI / 2 + (s < 0 ? this.cur[IX.RW] : 0.9)); hold.multiplyMatrices(this.m[s < 0 ? 8 : 5], mt.compose(v1.set(0, -0.075, 0.012), q1, one)); q1.identity();
      if (W.kind === 'staff') { put('rod', hold, 0, -W.len * 0.55, 0, 0.042, W.len * 1.5, 0.042, L.col2); for (const q of [0.68, -0.55]) put('rod', hold, 0, W.len * q, 0, 0.07 * W.wide, W.len * 0.28, 0.07 * W.wide, W.col); put('octa', hold, 0, W.len * 0.98, 0, 0.11 * W.wide, 0.11 * W.wide, 0.11 * W.wide, W.col); }
      else { put('rod', hold, 0, -0.12, 0, 0.036, 0.23, 0.042, L.col2); put('ring', hold, 0, 0.1, 0, 0.13, 0.13, 0.15, W.col); put('blade', hold, 0, 0.1, 0, 0.022, W.len, 0.085 * W.wide, W.col); }
    }
    if (L.boardOn) { q1.identity(); mt.compose(pos, this.quat, v2.set(this.scale, this.scale, this.scale)); hold.copy(mt); const b = (g, ...a) => { mt.compose(v1.set(a[0], a[1], a[2]), q1, v2.set(a[3], a[4], a[5])); B.push(g, mo.multiplyMatrices(hold, mt), a[6], o, fl, fd); }; b('octa', 0, -1.04, 0, 0.42, 0.09, 1.45, L.col); b('octa', 0, -1.09, 0, 0.26, 0.07, 1.15, L.glow); }
  }
}
// Distance from the body centre to the soles at scale 1.
export const LEG = 1.0;
