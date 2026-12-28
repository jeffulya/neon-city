// Her hair and sash. Loose strands hang on simulated threads, and a smooth sheet is woven across them every frame.
import { THREE, V, clamp } from './util.js';
import { LIGHT, NOISE, LU } from './body.js';

const a = V(), b = V(), c = V(), d = V(), up = V(0, 1, 0);
const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
const SUBU = 4, SUBV = 3;
export class Sheet {
  // K threads of N beads. root(i, out, dir) places each thread on the body.
  constructor(K, N, len, opt) { Object.assign(this, { K, N, len, ...opt }); this.P = Array.from({ length: K }, () => Array.from({ length: N }, () => ({ p: V(), o: V() }))); this.fresh = true; this.U = (K - 1) * SUBU + 1; this.R = (N - 1) * SUBV + 1; this.pos = new Float32Array(this.U * this.R * 3); this.nor = new Float32Array(this.U * this.R * 3); this.tan = new Float32Array(this.U * this.R * 3); this.t = 0; }
  kick(dir, amt) { for (const L of this.P) for (let i = 1; i < this.N; i++) L[i].o.addScaledVector(dir, amt * 0.07 * i).y -= amt * 0.02 * i; }
  step(m, S, dt, balls, grav, free) {
    this.t += dt; const { K, N } = this, T = this.t, h = Math.min(dt, 0.04); for (let k = 0; k < K; k++) {
      const L = this.P[k], u = (k / (K - 1)) * 2 - 1, seg = (this.len(u) * S * (1 + 0.25 * free)) / (N - 1); this.root(u, a, b); if (this.fit) { a.y = 0.15 + (a.y - 0.15) * this.fit * 0.97; a.x *= this.fit * 0.97; a.z *= this.fit * 0.97; } a.applyMatrix4(m); b.transformDirection(m); if (this.fresh || L[0].p.distanceTo(a) > 9) L.forEach((e, i) => { e.p.copy(a).addScaledVector(b, i * seg); e.o.copy(e.p); }); L[0].p.copy(a);
      if (h > 0) for (let i = 1; i < N; i++) { const e = L[i], s = i / (N - 1); c.subVectors(e.p, e.o).multiplyScalar(0.905); const l = c.length(); if (l > 1.2) c.multiplyScalar(1.2 / l); e.o.copy(e.p); const w1 = Math.sin(T * 2.3 - i * 0.62 + u * 1.7), w2 = Math.sin(T * 5.1 - i * 0.9 - u * 3.1); e.p.add(c).addScaledVector(b, h * (i < 3 ? 1.7 / i : 0.1)); e.p.x += (w1 * 0.24 + w2 * 0.1) * s * h; e.p.z += (Math.cos(T * 1.9 - i * 0.7 + u) * 0.2 + w2 * 0.08) * s * h; e.p.y -= h * h * 30 * grav - w1 * s * h * 0.16; }
    }
    this.fresh = false; if (h > 0) for (let q = 0; q < 4; q++) for (let k = 0; k < K; k++) { const L = this.P[k], u = (k / (K - 1)) * 2 - 1, seg = (this.len(u) * S * (1 + 0.25 * free)) / (N - 1); for (let i = 1; i < N; i++) { const e = L[i].p; if (this.scalp && i < 3) { this.scalp(u, i, d); const f = this.fit ?? 1; d.set(d.x * f, 0.15 + (d.y - 0.15) * f, d.z * f).applyMatrix4(m); e.lerp(d, i === 1 ? 0.9 : 0.4); if (i === 1) continue; } c.subVectors(e, L[i - 1].p); const l = c.length() || 1e-4; e.copy(L[i - 1].p).addScaledVector(c, seg / l); if (i > 1) { c.subVectors(e, L[i - 2].p); const l2 = c.length() || 1e-4; if (l2 < seg * 1.62) e.addScaledVector(c, ((seg * 1.62 - l2) / l2) * 0.35); } if (k) { const o = this.P[k - 1][i].p, mx = this.gap * S * (1 + i * this.fan); c.subVectors(e, o); const g = c.length() || 1e-4; if (g > mx) { const f = ((g - mx) / g) * 0.5; e.addScaledVector(c, -f); o.addScaledVector(c, f); } else if (g < mx * 0.45) { const f = ((mx * 0.45 - g) / g) * 0.3; e.addScaledVector(c, f); o.addScaledVector(c, -f); } } for (const B of balls) { c.subVectors(e, B.p); const g = c.length(); if (g < B.r) e.addScaledVector(c, (B.r - g) / (g || 1e-4)); } } }
  }
  weave() {
    const { K, N, U, R, pos: P, nor: Q, tan: T } = this, A = this.P; for (let r = 0; r < R; r++) { const v = r / SUBV, i = Math.min(N - 2, v | 0), t = v - i, i0 = Math.max(0, i - 1), i2 = i + 1, i3 = Math.min(N - 1, i + 2); const row = (this.row ||= Array.from({ length: K }, () => V())); for (let k = 0; k < K; k++) { const L = A[k]; for (const x of ['x', 'y', 'z']) row[k][x] = cr(L[i0].p[x], L[i].p[x], L[i2].p[x], L[i3].p[x], t); }
      for (let q = 0; q < U; q++) { const w = q / SUBU, k = Math.min(K - 2, w | 0), s = w - k, k0 = Math.max(0, k - 1), k3 = Math.min(K - 1, k + 2), o = (r * U + q) * 3; P[o] = cr(row[k0].x, row[k].x, row[k + 1].x, row[k3].x, s); P[o + 1] = cr(row[k0].y, row[k].y, row[k + 1].y, row[k3].y, s); P[o + 2] = cr(row[k0].z, row[k].z, row[k + 1].z, row[k3].z, s); } }
    for (let r = 0; r < R; r++) for (let q = 0; q < U; q++) { const o = (r * U + q) * 3, e = (r * U + Math.min(U - 1, q + 1)) * 3, w = (r * U + Math.max(0, q - 1)) * 3, n = (Math.max(0, r - 1) * U + q) * 3, s = (Math.min(R - 1, r + 1) * U + q) * 3; a.set(P[e] - P[w], P[e + 1] - P[w + 1], P[e + 2] - P[w + 2]); b.set(P[s] - P[n], P[s + 1] - P[n + 1], P[s + 2] - P[n + 2]); d.crossVectors(a, b).normalize(); b.normalize(); Q[o] = d.x; Q[o + 1] = d.y; Q[o + 2] = d.z; T[o] = b.x; T[o + 1] = b.y; T[o + 2] = b.z; }
  }
}
export const hair = () => new Sheet(9, 10, (u) => 1.3 - 0.3 * Math.abs(u), { gap: 0.036, fan: 0.3, scalp: (u, i, o) => { const c = 1 - u * u, s = Math.sin(u * 1.5); i === 1 ? o.set(s * 0.082, 0.112 + 0.118 * c, -0.07 - 0.012 * c) : o.set(s * 0.055, 0.04 + 0.09 * c, -0.102 - 0.03 * c); }, root: (u, o, dr) => { const q = u * 1.5; o.set(Math.sin(q) * 0.083, 0.152 + 0.072 * Math.cos(q), -0.012 + 0.052 * Math.cos(q)); dr.set(Math.sin(q) * 0.35, 0.5 * Math.cos(q) - 0.1, -1); } });
export const sash = () => new Sheet(7, 8, (u) => 0.86 - 0.3 * Math.abs(u), { gap: 0.05, fan: 0.12, root: (u, o, dr) => { const q = u * 1.75; o.set(Math.sin(q) * 0.105, -0.012 + 0.03 * Math.abs(u), -0.088 * Math.cos(q)); dr.set(Math.sin(q) * 0.55, -0.5, -Math.cos(q) - 0.15); } });

export class SheetView {
  constructor(scene, sh, u, kind) {
    const { U, R } = sh, g = new THREE.BufferGeometry(), uv = [], ix = []; for (let r = 0; r < R; r++) for (let q = 0; q < U; q++) { uv.push(q / (U - 1), r / (R - 1)); if (r < R - 1 && q < U - 1) { const o = r * U + q; ix.push(o, o + 1, o + U, o + 1, o + U + 1, o + U); } }
    for (const [n, s] of [['position', 'pos'], ['normal', 'nor'], ['tg', 'tan']]) { const at = new THREE.BufferAttribute(new Float32Array(U * R * 3), 3); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); (this.at ||= []).push([at, s]); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const isHair = kind === 'hair';
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: !isHair, alphaToCoverage: isHair, depthWrite: isHair, vertexShader: 'attribute vec3 tg;varying vec2 q;varying vec3 vP,vN,vT;void main(){q=uv;vP=position;vN=normal;vT=tg;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `precision highp float;varying vec2 q;varying vec3 vP,vN,vT;uniform vec3 uDeep,uTip,uGlow;uniform vec4 uEl,uE2,uE3;uniform float uTx;uniform float uTime,uFade,uFl,uPw;${LIGHT}${NOISE}
      void main(){vec3 E=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,E)<0.)N=-N;vec3 T=normalize(vT);float nr=clamp((distance(vP,cameraPosition)-1.2)/2.4,0.,1.);float v=q.y;
        ${isHair ? `float x=q.x*64.+(ns(vec3(q.x*9.,v*2.4,1.))-.5)*5.*v;float id=floor(x),f=abs(fract(x)-.5)*2.,h1=hh(vec3(id,3.,1.)),h2=hh(vec3(id,9.,4.));float fw=fwidth(x);float len=.70+.30*h1;float thin=mix(1.25,.42,smoothstep(.42,1.,v/len));float s=smoothstep(thin+fw,thin-fw-.05,f)*smoothstep(len,len-.10,v);s=mix(s,thin*.85*step(v,len),smoothstep(.55,1.4,fw));
        s*=smoothstep(0.,.03,min(q.x,1.-q.x)+.012);vec3 H=normalize(uSunD+E);T=normalize(T+N*(h2-.5)*.35);float th=dot(T,H),sp=pow(sqrt(max(0.,1.-th*th)),90.),th2=dot(normalize(T+N*.22),H),sp2=pow(sqrt(max(0.,1.-th2*th2)),26.);float rim=pow(1.-abs(dot(N,E)),2.);
        vec3 base=mix(uDeep*.9,uTip*1.15,smoothstep(.0,.6,v+(h2-.5)*.3));base=mix(base,uGlow,smoothstep(.55,1.05,v)*.55);vec3 c=base*(.34+.5*h1)*(.55+.7*max(0.,N.y*.5+.5))+uSunC*sp*1.1+mix(uGlow,vec3(1.),.35)*sp2*.34*(.5+h1)+uGlow*rim*.42;
        float pl=smoothstep(.93,1.,sin(v*7.-uTime*3.4+h2*6.28))*step(.88,h1);c+=uGlow*pl*1.1+uGlow*smoothstep(.65,1.,v/len)*.5*h2;vec3 pt=pts(vP,N);c+=(base+.05)*pt/(1.+.3*max(pt.r,max(pt.g,pt.b)));c+=env(reflect(-E,N))*.16;
        if(uEl.x>.01){float n=ns(vec3(q.x*11.,v*5.-uTime*4.6,uTime));float k=uEl.x*smoothstep(.12,.7,v);c=mix(c,mix(vec3(1.1,.16,.02),vec3(2.4,1.1,.25),n)*(.35+1.3*n),k*.85);s*=mix(1.,smoothstep(v*1.05-.35,v*1.05-.1,n),k);}
        if(uEl.y>.01){float tk=floor(uTime*18.);c+=vec3(.8,1.1,2.4)*step(.9,hh(vec3(id,tk,2.)))*uEl.y*(.4+v)*1.4;}
        if(uEl.z>.01)c=mix(c,vec3(.55,.82,.95)*(.4+.8*h1)+vec3(1.)*step(.94,ns(vec3(x*2.,v*50.,1.)))*.9,uEl.z*.6*smoothstep(.1,.8,v));
        if(uE2.z>.01){vec3 rf=env(reflect(-E,normalize(N+T*(h1-.5)*.5)));c=mix(c,rf*1.7+vec3(.5,.55,.65)*sp2*1.6+vec3(1.)*sp*1.4,uE2.z*.85);}
        if(uE2.w>.01)c=mix(c,vec3(.13,.075,.035)*(.6+h1)+vec3(1.,.55,.15)*(step(.93,h2)*(.5+.5*sin(uTime*2.+id))*1.2+sp2*.4),uE2.w*.75);
        if(uE2.y>.01)c+=vec3(.5,.8,1.)*pow(max(dot(N,normalize(uSunD+E)),0.),60.)*uE2.y*1.6;
        if(uE2.x>.01)s*=1.-uE2.x*.45*smoothstep(.2,.9,v);
        if(uEl.w>.01)c=mix(c,mix(vec3(.07,.24,.04),vec3(.9,.16,.36),smoothstep(.62,.95,v+(h2-.5)*.25))*(.5+1.1*h1)+vec3(.5,1.,.3)*sp2*.35,uEl.w*.85);
        if(uTx>.01)c=mix(c,vec3(.05,.08,.01)*(.6+h1)+vec3(.65,1.,.05)*(smoothstep(.35,1.,v)*h2*.9+sp2*.35+rim*.3),uTx*.85);
        if(uE3.x>.01)c=mix(c,vec3(.012,.006,.035)+vec3(.45,.2,1.)*(rim*.9+sp2*.5)+vec3(1.,.9,.8)*step(.965,hh(vec3(id,floor(v*40.),1.)))*(.5+.5*sin(uTime*4.+id))*1.6,uE3.x*.9);
        if(uE3.y>.01)c+=vec3(1.,.25,.38)*smoothstep(.8,.98,sin(v*20.-uTime*13.))*uE3.y*.9;
        if(uE3.z>.01){c=mix(c,vec3(.008,.004,.014)+vec3(.62,.2,1.)*(rim*1.1+sp2*.7),uE3.z*.95);s*=1.-uE3.z*.4*smoothstep(.5,1.,v)*h2;}
        if(uE3.w>.01)c=mix(c,vec3(.42,.27,.1)*(.5+h1)+vec3(1.2,.85,.4)*(sp2*.8+sp),uE3.w*.7);
        c=mix(c,vec3(1.5),uFl*.5);gl_FragColor=vec4(c,s*nr*uFade);if(gl_FragColor.a<.03)discard;`
        : `float ed=min(q.x,1.-q.x),fr=pow(1.-abs(dot(N,E)),1.7);float wv=ns(vec3(q.x*6.,v*4.-uTime*.7,uTime*.4));vec3 ir=.5+.5*cos(6.283*(fr*.9+v*.5+wv*.3+vec3(0.,.3,.62)));vec3 c=mix(uDeep*1.4,uTip*1.3,v)*(.5+.6*wv)+ir*fr*.4+env(reflect(-E,N))*(.18+.5*fr)+uGlow*fr*.34;
        float hem=smoothstep(.055,.035,ed)-smoothstep(.02,.006,ed),wv2=fract(v*17.),lace=smoothstep(.10,.075,abs(ed-.105-.022*sin(v*70.)))*smoothstep(.02,.0,abs(abs(ed-.105-.022*sin(v*70.))-.004)-.002);float end=smoothstep(.985,.96,v)-smoothstep(.95,.925,v);c+=uGlow*(hem*1.1+lace*.7+max(end,0.)*1.2);
        vec3 H=normalize(uSunD+E);c+=vec3(.9,.95,1.)*pow(max(dot(N,H),0.),48.)*.7;vec3 pt=pts(vP,N);c+=(uTip+.05)*pt/(1.+.3*max(pt.r,max(pt.g,pt.b)));if(uE2.z>.01)c=mix(c,env(reflect(-E,N))*1.6+.06,uE2.z*.7);if(uEl.x>.01)c=mix(c,mix(vec3(.05),vec3(1.8,.5,.08),pow(ns(vec3(q.x*12.,v*9.-uTime*1.4,3.)),3.)*2.),uEl.x*.6*v);
        float al=(.36+.34*fr+.3*hem+.2*lace)*smoothstep(1.,.985,v)*(1.-.35*v);al*=smoothstep(v*.75-.12,v*.75+.06,wv+.32);gl_FragColor=vec4(c,clamp(al,0.,1.)*nr*uFade);`}
        void(wv_());}`.replace('void(wv_());', '') }));
    this.m.frustumCulled = false; this.m.renderOrder = isHair ? 23 : 24.5; this.m.visible = false; scene.add(this.m);
  }
  show(sh) { for (const [at, s] of this.at) { at.array.set(sh[s]); at.needsUpdate = true; } }
}
void clamp; void up; void LU;
