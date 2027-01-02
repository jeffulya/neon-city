// How weapons move and land. Every weapon has its own sequence of cuts, stabs and blows. The weapon itself is steered
// along the path of each one, so it always meets the enemy, and each kind of hit leaves its own unmistakable mark.
import { THREE, V, G, clamp, smooth, rand, hlen } from './util.js';
import { BODY, M, MOVES } from './puppets.js';
import { C } from './fx.js';
import { WEAPONS, ELEMENTS } from './arms.js';
import { STEEL, STEELO } from './elem.js';

const a = V(), b = V(), c = V(), d = V(), X = V(), Y = V(), UP = V(0, 1, 0), R = Math.PI / 180;
// k: what kind of hit. body: how she throws herself into it. tilt: which way the weapon travels, in degrees
// (0 right to left, 90 rising, 180 left to right, -90 straight down). h: which hands. sp, fl: full turns on the way in.
const mk = (k) => (body, tilt = 0, o = {}) => { const [A, B] = BODY[body], t = ((tilt % 360) + 360) % 360; return M(A, B, { k, tilt: tilt * R, h: 'R', sw: k === 'blunt' ? 3.3 : 3.1, arc: k === 'stab' ? 'jab' : t > 50 && t < 130 ? 'up' : t > 230 && t < 310 ? 'down' : t > 90 && t < 270 ? 'h2' : 'h', spin: o.sp || 0, flip: o.fl || 0, ...o, set: true }); };
const S = mk('slash'), T = mk('stab'), B = mk('blunt'), L = { h: 'L' }, H2 = { h: 'B' };

// seq: the combo. fin: how it ends. pace: longer is slower. step: how far she draws back and drives through with each hit.
export const STYLE = {
  fists:   { seq: [B('j'), B('jm', 0, L), B('k', 10), B('km', 170, L), B('up', 85), B('ch', -90, { ...H2, fl: 1 })], fin: B('k', 0, { sp: 1 }) },
  daggers: { seq: [T('j'), T('jm', 0, L), S('sl', 40), S('sm', 140, L), T('x', 0, H2), S('sl', 20, { sp: 1 })], fin: S('x', -50, { ...H2, sp: 1 }), step: [0.1, 0.3] },
  katana:  { seq: [S('sl', 14), S('ls', 200), S('ch', -62), S('g', 66), S('sl', 0, { sp: 1 }), S('ls', 166)], fin: S('ch', -58, { sp: 1, sw: 3.9 }), step: [0.12, 0.1], grow: 1.3 },
  staff:   { seq: [B('th', 0, { poke: 1 }), B('sl', 6, { sp: 1 }), B('ls', 176), B('g', 85), B('sl', 0, { sp: 2 }), B('ch', -88)], fin: B('sl', 0, { sp: 2, sw: 5 }) },
  hammer:  { seq: [B('ch', -84), B('g', 78), B('sl', 4, { sp: 1 })], fin: B('ch', -90, { fl: 1, sw: 4.2 }), step: [0.1, 0], grow: 1.15 },
  whip:    { seq: [S('sl', 20), S('ls', 160), S('ch', -80), S('sl', 0, { sp: 1 })], fin: S('sl', 10, { sp: 2 }) },
  claws:   { seq: [S('sl', 35), S('sm', 145, L), S('x', -35, H2), S('up', 75), S('sm', 180, { ...L, sp: -1 })], fin: S('x', -60, { ...H2, fl: 1 }), step: [0.1, 0.25] },
  arms:    { seq: [S('sl', 8), S('sm', 172, L), S('x', 0, H2), S('sl', 50, { sp: 1 })], fin: S('x', -45, { ...H2, sp: 1 }), step: [0.1, 0.2] },
  tonfa:   { seq: [B('j'), B('jm', 0, L), B('sl', 0, { sp: 1 }), B('sm', 180, { ...L, sp: -1 }), B('up', 85)], fin: B('x', 0, { ...H2, sp: 2 }) },
  titan:   { seq: [B('sl', -15), B('sm', 195, L), B('g', 80)], fin: B('ch', -90, H2) },
  lashers: { seq: [B('sl', 15), B('sm', 165, L), B('x', 0, H2)], fin: B('x', 20, { ...H2, sp: 2 }) },
  sabers:  { seq: [S('sl', 25), S('sm', 155, L), S('sl', -40, { sp: 1 }), S('sm', 220, { ...L, sp: -1 }), S('x', -50, H2)], fin: S('x', -45, { ...H2, fl: 1 }), step: [0.1, 0.25], grow: 1.15 },
  glaive:  { seq: [S('sl', 0, { sp: 1 }), S('ls', 180, { sp: -1 }), S('g', 85), T('th')], fin: S('sl', 8, { sp: 2, sw: 5.6 }), grow: 1.1 },
  chucks:  { seq: [B('sl', 30), B('ls', 150), B('ch', -75), B('sl', 0, { sp: 1 }), B('up', 80)], fin: B('sl', -20, { sp: 2 }) },
  axes:    { seq: [S('ch', -72), S('sm', 205, L), S('sl', -12, { sp: 1 }), S('up', 75)], fin: S('ch', -88, { ...H2, fl: 1 }), step: [0.1, 0.1], grow: 1.15 },
  dart:    { seq: [T('th'), T('gt'), T('th', 0, { sp: 1 }), T('dt')], fin: T('th', 0, { sp: 1 }) },
  spear:   { seq: [T('th'), S('sl', 12, { sp: 1 }), T('dt'), T('th')], fin: T('dt', 0, { fl: 1, big: 1.3 }), step: [0.25, 0.1], grow: 1.1 },
  cleaver: { seq: [S('ch', -86), S('sl', 2), S('g', 78)], fin: S('ch', -90, { fl: 1, sw: 4.4 }), step: [0.1, 0], pace: 1.08, grow: 1.25 },
  snake:   { seq: [S('sl', 20), S('ls', 200), S('g', 70), S('sl', -5, { sp: 1 })], fin: S('sl', -25, { sp: 2 }) },
  maul:    { seq: [B('sl', 0, { sp: 1 }), B('ls', 184, { sp: -1 }), B('ch', -86)], fin: B('ch', -90, { fl: 1, sw: 4.4 }), grow: 1.1 },
  sansetsu: { seq: [B('sl', 15), B('ls', 165), B('ch', -70), B('sl', 0, { sp: 1 })], fin: B('sl', 5, { sp: 2 }) },
  flail:   { seq: [B('sl', -10, { sp: 1 }), B('ch', -85), B('g', 75)], fin: B('sl', 0, { sp: 3 }) },
  // The lance only ever thrusts: she draws far back, then drives her whole weight through on one point.
  lance:   { seq: [T('th'), T('dt'), T('th', 0, { sp: 1 })], fin: T('lg', 0, { big: 1.7 }), pace: 1.06, step: [0.6, 0.45], grow: 1.2 },
  sai:     { seq: [T('j'), T('jm', 0, L), T('x', 0, H2), T('fk', 0, { hoist: 1 }), T('jm', 0, L)], fin: T('x', 0, { ...H2, sp: 1 }), step: [0.15, 0.25] },
  rapier:  { seq: [T('th'), T('gt'), T('th'), T('dt'), T('th', 0, { sp: 1 }), T('gt')], fin: T('lg', 0, { big: 1.25 }), step: [0.45, 0.3], grow: 1.15 },
  piston:  { seq: [B('j'), T('jm', 0, L), T('j'), B('up', 85)], fin: T('lg', 0, { big: 1.4 }), step: [0.2, 0.2] },
  javelins: { seq: [T('dt'), T('th'), T('gt')], fin: T('dt', 0, { fl: 1, big: 1.2 }) },
  // The trident plants, hoists and sweeps: jab, lift them on the fork, spin the shaft, pin them down.
  trident: { seq: [T('th'), T('fk', 0, { hoist: 1 }), B('sl', 2, { sp: 1 }), T('dt', 0, { pin: 1 })], fin: T('dt', 0, { fl: 1, big: 1.25, pin: 1 }), step: [0.1, 0], grow: 1.1 },
  drill:   { seq: [T('th'), T('th', 0, { sp: 1 }), B('g', 80)], fin: T('lg', 0, { big: 1.5 }), step: [0.2, 0.3], pace: 1.06 },
  harpoon: { seq: [T('th'), T('dt'), T('gt')], fin: T('th', 0, { sp: 1, big: 1.2 }) },
};
for (const k in WEAPONS) { const Q = STYLE[k] ||= { seq: MOVES[WEAPONS[k].moves] }; Q.pace ||= 1; Q.step ||= [0, 0]; Q.grow ||= 1; }
// What a weapon does when it has to launch, spike or answer a blow.
const ONE = { slash: { up: S('g', 88, { sw: 3.6 }), down: S('ch', -90, { fl: 1, sw: 4 }), side: S('sl', 4, { sp: 1, sw: 3.8 }) }, stab: { up: T('fk', 0, { hoist: 1, big: 1.2 }), down: T('dt', 0, { fl: 1, big: 1.3 }), side: T('lg', 0, { big: 1.3 }) }, blunt: { up: B('g', 88), down: B('ch', -90, { fl: 1 }), side: B('sl', 0, { sp: 1 }) } };
export const mainKind = (w) => STYLE[w.id].seq[0].k || 'blunt';
export function moveFor(w, n, fin) { const Q = STYLE[w.id]; return fin ? Q.fin || Q.seq[0] : Q.seq[n % Q.seq.length]; }
export const oneOff = (w, k) => { const m = ONE[mainKind(w)][k]; return w.look?.dual && m.k !== 'stab' ? (m.dual ||= { ...m, h: 'B' }) : m; };

// Where she stands during a hit, as a factor on the usual distance: back first, then through.
export function stride(w, m, u) { const [k, f] = STYLE[w.id].step; if (!m?.set) return 1; const B2 = m.k === 'stab' || m.big ? 1 : 0.6, F = m.big ? 1.25 : 1; return u < 0.24 ? 1 + k * B2 * F * smooth(u / 0.16) : u < 0.42 ? 1 + (k * B2 * F) * (1 - smooth((u - 0.24) / 0.1)) - f * smooth((u - 0.24) / 0.12) : 1 - f * (1 - smooth((u - 0.62) / 0.3)); }

// Steers the weapon. dir = toward the enemy, u = how far through the hit.
export function guide(pup, m, u, dir) {
  const A = pup.wg ||= { on: 0, R: { d: V(), t: V(), s: 0, on: 0 }, L: { d: V(), t: V(), s: 0, on: 0 }, grow: 1 }; A.on = 0; if (!m?.set) return; const w = smooth(u / 0.1) * (1 - smooth((u - 0.74) / 0.24)); if (w <= 0) return; A.on = w; Y.copy(dir); X.crossVectors(UP, Y); if (X.lengthSq() < 0.02) X.set(1, 0, 0); X.normalize(); b.crossVectors(Y, X); A.grow = 1 + ((m.g || 1) - 1) * smooth((u - 0.16) / 0.12) * (1 - smooth((u - 0.6) / 0.25));
  for (const q of ['R', 'L']) {
    const H = A[q]; H.on = m.h === 'B' || m.h === q ? 1 : 0; if (!H.on) continue; const tl = q === 'L' && m.h === 'B' ? Math.PI - m.tilt : m.tilt, cx = Math.cos(tl), cy = Math.sin(tl);
    if (m.k === 'stab' || m.poke) { // straight down the line: drawn back, driven in, held for a beat
      const z = u < 0.25 ? -0.75 * smooth(u / 0.22) : u < 0.38 ? -0.75 + 1.55 * smooth((u - 0.25) / 0.11) : 0.8 - 0.8 * smooth((u - 0.56) / 0.26); H.s = z * (m.big || 1); const lift = m.hoist ? 1.25 * smooth((u - 0.4) / 0.22) - 0.35 * (1 - smooth(u / 0.34)) : m.pin ? 0.5 * (1 - smooth((u - 0.1) / 0.24)) : 0; H.d.copy(Y).addScaledVector(b, lift).normalize(); H.t.copy(X); continue;
    }
    const W = m.sw / 2; let g; if (m.k === 'blunt') g = u < 0.25 ? -W * (0.5 + 0.5 * smooth(u / 0.25)) - 0.35 : u < 0.37 ? -(W + 0.35) * (1 - ((u - 0.25) / 0.12) ** 1.7) : 0.06 - 0.5 * smooth((u - 0.4) / 0.14) * (1 - smooth((u - 0.6) / 0.2)); // winds up far, then stops dead on what it hits and bounces
    else g = u < 0.25 ? -W * (0.6 + 0.4 * smooth(u / 0.2)) : u < 0.5 ? -W + 2 * W * ((u - 0.25) / 0.25) ** 1.05 : W + 0.15 * (u - 0.5); // passes clean through and out the other side
    g += m.k === 'slash' ? 0.06 : 0; H.s = 0.1; H.d.copy(Y).multiplyScalar(Math.cos(g)).addScaledVector(X, cx * Math.sin(g)).addScaledVector(b, cy * Math.sin(g)).normalize(); H.t.copy(Y).multiplyScalar(-Math.sin(g)).addScaledVector(X, cx * Math.cos(g)).addScaledVector(b, cy * Math.cos(g)).normalize();
  }
}
// The direction a cut travels across an enemy.
export function across(m, dir, out) { X.crossVectors(UP, dir); if (X.lengthSq() < 0.02) X.set(1, 0, 0); X.normalize(); b.crossVectors(dir, X); return out.copy(X).multiplyScalar(Math.cos(m.tilt || 0)).addScaledVector(b, Math.sin(m.tilt || 0)).normalize(); }

// ---------- the marks hits leave ----------
const NI = 72;
export class Impacts {
  constructor(scene, U) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = {}; for (const [k, s] of [['p0', 3], ['ax', 4], ['mi', 4], ['ca', 3], ['cb', 3]]) { const q = this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(NI * s), s); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); } g.instanceCount = NI; this.i = 0; this.clear();
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: U.uT },
      vertexShader: `attribute vec3 p0,ca,cb;attribute vec4 ax,mi;uniform float uT;varying vec2 q;varying float t,md,sd;varying vec3 A,B;
        void main(){t=(uT-mi.y)/mi.z;if(t<0.||t>=1.){gl_Position=vec4(0.,0.,-9.,1.);return;}md=mi.x;sd=ax.w;A=ca;B=cb;vec4 c=viewMatrix*vec4(p0,1.);vec2 d=(viewMatrix*vec4(ax.xyz,0.)).xy;float l=length(d);d=l>.12?d/l:vec2(cos(sd*6.),sin(sd*6.));
          float s=min(mi.w,max(.3,-c.z*(md<.5?.34:.30)));q=position.xy;vec2 o=position.xy*s;if(md>.5&&md<1.5)o.x*=1.+.75*smoothstep(.1,.8,l);c.xy+=d*o.x+vec2(-d.y,d.x)*o.y;c.xyz*=1.-min(3.6,-c.z*.35)/max(.5,length(c.xyz));gl_Position=projectionMatrix*c;}`,
      fragmentShader: `precision highp float;varying vec2 q;varying float t,md,sd;varying vec3 A,B;float h1(float n){return fract(sin(n*91.7+sd*37.1)*4758.5);}
        void main(){vec3 c=vec3(0.);float a=0.;float r=length(q),g=atan(q.y,q.x);float fw=fwidth(r)+.004;
        if(md<.5){ // a cut: one long clean line that opens, then closes
          float gr=smoothstep(0.,.16,t),x=q.x,hd=-1.+2.15*gr;float op=(t<.22?smoothstep(0.,.16,t):1.-smoothstep(.22,1.,t));float w=.105*op*pow(max(0.,1.-x*x),.8);float y=abs(q.y-.10*(1.-x*x)+.05);float on=step(x,hd);float f=fwidth(q.y)+.003;
          float co=smoothstep(f,-f,y-w*.3)*on,md2=smoothstep(f,-f,y-w)*on,ou=smoothstep(f*2.,-f*2.,y-w-.035*op)*on*step(.001,w);c=mix(vec3(.01,.0,.03),mix(A,B,smoothstep(-.35,.45,x))*1.05,md2);c=mix(c,vec3(1.45),co);a=ou;float gl=exp(-y*9.)*pow(max(0.,1.-x*x),2.)*op*.3*on;c=c*a+A*gl;a=max(a,gl*.25);
        }else if(md<1.5){ // a stab: needle points shooting out of one small hole
          float k=t<.14?t/.14:1.;float n=7.;float id=floor(g/6.2832*n+.5),s=abs(fract(g/6.2832*n+.5)-.5)*2.;float ln=(.60+.38*h1(id+3.));float along=abs(cos(g));ln=mix(ln,1.,pow(along,26.));float wd=mix(.34,.13,pow(along,20.));
          float R2=ln*k;float pt=(1.-r/max(R2,.001))*wd*(1.-.55*t);float inner=.30*smoothstep(0.,.7,t*t);float f=.05;float on=smoothstep(-f*.4,f*.4,pt-s*min(1.,.18+r*1.25))*step(r,R2);on*=smoothstep(inner-.02,inner+.02,r+(1.-t)*.001);float fa=1.-smoothstep(.5,1.,t);
          float core=smoothstep(.45,.0,r/max(R2,.001));c=mix(A*1.05,vec3(1.45),core*core);a=on*fa;c*=a;float ho=smoothstep(fw*2.,0.,abs(r-.16-.22*t)-.007)*(1.-smoothstep(.2,.6,t));c+=B*.6*ho;c+=A*.1*exp(-r*5.)*fa;
        }else if(md<2.5){ // a blow: a fat comic-book burst
          float k=t<.16?1.15*smoothstep(0.,.16,t):1.15-.15*smoothstep(.16,.3,t)+.08*t;float n=9.;float z=g/6.2832*n+sd*5.;float h=3.1416/n,id=mod(floor(z+.5),n),th=abs(fract(z+.5)-.5)*2.*h;float tip=.62+.38*h1(id+1.),va=.40;float E=tip*va*sin(h)/(tip*sin(th)+va*sin(h-th))*k;float hole=smoothstep(.3,1.,t)*1.1;
          float o0=smoothstep(fw,-fw,r-E),o1=smoothstep(fw,-fw,r-E*.90+.02),o2=smoothstep(fw,-fw,r-E*.62),o3=smoothstep(fw,-fw,r-E*.34);c=vec3(.012,.0,.03);c=mix(c,A*.95,o1);c=mix(c,B*1.05,o2);c=mix(c,vec3(1.35),o3);a=o0*smoothstep(hole-.06,hole+.02,r);c*=a;
        }else{ // the air it pushes away
          float R3=.2+.78*pow(t,.45);float w=.075*(1.-t);float d=abs(r-R3);a=smoothstep(w,w*.2,d)*(1.-t);c=mix(A,vec3(1.),.3)*a*.8;a*=.5;float sp=smoothstep(.86,.97,abs(cos(g*9.+sd)))*smoothstep(R3-.3,R3,r)*smoothstep(R3+.02,R3-.02,r)*(1.-t);c+=vec3(.5)*sp;}
        if(a<.004&&max(c.r,max(c.g,c.b))<.004)discard;gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
        }` });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 41; scene.add(this.m); this.end = 0;
  }
  clear() { for (let i = 0; i < NI; i++) this.A.mi.array.set([0, -99, 0.001, 1], i * 4); this.A.mi.needsUpdate = true; }
  // md 0 cut, 1 stab, 2 blow, 3 air
  add(md, p, ax, size, ca, cb, life, wait = 0) { const i = this.i = (this.i + 1) % NI, A = this.A; A.p0.setXYZ(i, p.x, p.y, p.z); A.ax.setXYZW(i, ax.x, ax.y, ax.z, Math.random()); A.mi.setXYZW(i, md, G.time + wait - life * 0.11, life, size); A.ca.setXYZ(i, ca.r, ca.g, ca.b); A.cb.setXYZ(i, cb.r, cb.g, cb.b); for (const k in A) A[k].needsUpdate = true; }
}

// Clean, full-strength colors: the first element leads, the second answers it.
const EK = {}, ec = (k) => EK[k] ||= new THREE.Color(ELEMENTS[k].color);
const TA = new THREE.Color(), TB = new THREE.Color(), pure = (o, c2) => { const x = Math.max(c2.r, c2.g, c2.b, 0.01), n = Math.min(c2.r, c2.g, c2.b) / x * 0.45; o.setRGB(Math.max(0, c2.r / x - n), Math.max(0, c2.g / x - n), Math.max(0, c2.b / x - n)); return o; };
function tones(P, k) { const L2 = P.st.els; pure(TA, L2[0] ? ec(L2[0]) : C.hero); if (L2[1]) pure(TB, ec(L2[1])); else if (k === 'blunt') TB.setRGB(1, 0.72, 0.12); else TB.copy(TA).lerp(C.white, L2[0] ? 0.35 : 0.1); return [TA, TB]; }
// Everything that shows what kind of hit that was. q = who, p = where, dir = toward them.
export function land(P, q, p, dir, m, big, first) {
  const S2 = P.st, I = G.fx.imp, W = S2.w, k = m.k, [ca, cb] = tones(P, k), sz = (q.rad || 0.9) * 0.55 + 0.75, B2 = big ? 1.5 : 1, lv = 1 + 0.05 * S2.tw; if (!I) return; across(m, dir, d);
  if (k === 'slash') {
    const n = W.id === 'claws' ? 3 : m.h === 'B' ? 2 : 1, L2 = sz * 1.85 * (first ? 1 : 0.72) * (big ? 1.35 : 1) * lv * (W.reach > 1.3 || W.id === 'cleaver' ? 1.25 : 1); for (let i = 0; i < n; i++) { const e = a.copy(d); if (m.h === 'B' && n === 2 && i) { X.crossVectors(UP, dir).normalize(); e.addScaledVector(X, -2 * e.dot(X)); } c.copy(p); if (n === 3) { b.crossVectors(dir, d).normalize(); c.addScaledVector(b, (i - 1) * 0.55); } I.add(0, c, e, L2, ca, cb, big ? 0.42 : 0.3, i * 0.03); }
    G.fx.burst(p, ca, first ? (big ? 18 : 9) : 4, big ? 30 : 20, { dir: d, bias: 1.5, life: 0.28, size: 0.07, stretch: 0.06 }); G.fx.goo(p, q.gooC || q.look?.out || [1, 0.3, 0.2, 0], big ? 10 : 4, big ? 20 : 12, d, big ? 0.3 : 0.2);
  } else if (k === 'stab') {
    const pts = W.id === 'trident' ? 3 : W.id === 'sai' ? 2 : 1, s1 = sz * (W.id === 'lance' || W.id === 'drill' ? 2.1 : W.id === 'rapier' || W.id === 'daggers' ? 1.4 : 1.6) * B2 * lv * (pts > 1 ? 0.8 : 1); X.crossVectors(UP, dir).normalize(); const E = G.fx.el; for (let i = 0; i < pts; i++) { c.copy(p).addScaledVector(X, (i - (pts - 1) / 2) * 0.75); I.add(1, c, dir, s1, ca, cb, big ? 0.4 : 0.28, i * 0.025);
      // the point comes out of their back
      if (first || big) { const o = c.clone().addScaledVector(dir, (q.rad || 0.8) * 0.5), l = (big ? 3.4 : 1.9) * s1 * 0.55, wd = (W.id === 'lance' || W.id === 'drill' ? 0.34 : 0.17) * (big ? 1.4 : 1); if (!q.boss) P.tr.spire(o, dir, l, wd, 'neon', big ? 0.26 : 0.16); } void E; }
    G.fx.burst(p, ca, first ? (big ? 12 : 6) : 3, big ? 40 : 28, { dir, bias: 2.6, life: 0.2, size: 0.05, stretch: 0.045 }); G.fx.goo(p, q.gooC || q.look?.out || [1, 0.3, 0.2, 0], big ? 12 : 5, big ? 26 : 17, dir, big ? 0.24 : 0.16);
  } else {
    const H = ['hammer', 'titan', 'maul', 'flail'].includes(W.id) ? 1.45 : 1.05, s1 = sz * 1.12 * H * (big ? 1.3 : 1) * lv; I.add(2, p, UP, s1, ca, cb, big ? 0.42 : 0.3); if (big || H > 1.2) I.add(3, p, UP, s1 * 1.5, ca, cb, big ? 0.38 : 0.26, 0.02); G.fx.goo(p, q.gooC || q.look?.out || [1, 0.3, 0.2, 0], big ? 14 : 5, big ? 18 : 10, dir, big ? 0.42 : 0.28); if (first && (big || H > 1.2)) { const f = G.city.floor(q.pos.x, q.pos.z, q.pos.y); if (q.pos.y - f < 4) { c.copy(q.pos).setY(f + 0.2); G.fx.el.dust(c, big ? 3.4 : 2); if (big) G.fx.el.scar(c, 3.6 * H, 0, 0.9, ca); } }
  }
}
// How enemies take it: cuts turn them, stabs run them through and hold them, blows send them flying.
export const FEEL2 = { slash: { kn: 1, up: 1, stop: 0.85, shake: 0.8, snd: 'cut' }, stab: { kn: 0.55, up: 0.6, stop: 1.15, shake: 0.7, snd: 'stab' }, blunt: { kn: 1.45, up: 1.3, stop: 1.5, shake: 1.5, snd: 'thud' } };
void clamp; void rand; void hlen; void STEEL; void STEELO;
