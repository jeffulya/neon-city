// Effects: sparks, slashes, shock rings, cables, glows, the scarf. Pooled, so nothing is allocated mid-fight.
import { Impacts } from './blades.js';
import { THREE, V, G, rand, clamp } from './util.js';
import { LU, NLT } from './body.js';
import { Elem } from './elem.js';
import { Matter } from './matter.js';
import { Prints } from './hybrid.js';

const NP = 900, NL = 460, NG = 120;
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const inst = (g, n, names) => { const a = {}; for (const [k, s] of names) { a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); } return a; };
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const CS = '\n#include <colorspace_fragment>\n';

export class FX {
  constructor(scene) {
    this.scene = scene; this.U = { uT: { value: 0 }, uAsp: { value: 1 } }; this.pi = 0;
    // sparks and shards: motion is computed on the graphics chip from the spawn values
    let g = quad(); this.P = inst(g, NP, [['p0', 3], ['v0', 3], ['cl', 3], ['mi', 4], ['m2', 2]]); g.instanceCount = NP; for (let i = 0; i < NP; i++) this.P.mi.array[i * 4 + 1] = -1;
    const pm = new THREE.ShaderMaterial({
      uniforms: this.U, ...ADD, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 p0,v0,cl;attribute vec4 mi;attribute vec2 m2;uniform float uT;varying vec2 vQ;varying vec4 vC;
        void main(){float t=uT-mi.x;float L=mi.y;if(t<0.||t>L){gl_Position=vec4(0.,0.,-9.,1.);return;}
          float k=mi.w;float e=exp(-k*t);vec3 p=p0+v0*(1.-e)/k;p.y-=.5*m2.y*t*t;vec3 v=v0*e;v.y-=m2.y*t;
          vec4 q=viewMatrix*vec4(p,1.);vec3 vv=mat3(viewMatrix)*v;float u=t/L;float s=mi.z*(1.-u*u);
          vec3 ax=length(vv)>.01?normalize(vv):vec3(0.,1.,0.);vec3 sd=normalize(cross(ax,normalize(q.xyz)));
          q.xyz+=sd*position.x*s*.5+ax*position.y*(s*.6+length(v)*m2.x*1.15);vQ=position.xy;vC=vec4(cl,1.-u*u);gl_Position=projectionMatrix*q;}`,
      fragmentShader: `varying vec2 vQ;varying vec4 vC;void main(){float a=max(0.,(1.-abs(vQ.x))*(1.-vQ.y*vQ.y));a*=a;gl_FragColor=vec4(mix(vC.rgb,vec3(1.),a*.5)*vC.a*a*3.4,1.);${CS}}`,
    });
    this.pm = this.add(g, pm, 30);
    // straight glowing lines: cables, beams, warnings
    g = quad(); this.L = inst(g, NL, [['a', 3], ['b', 3], ['cw', 4], ['al', 2]]); this.lg = g;
    this.lm = this.add(g, new THREE.ShaderMaterial({
      ...ADD, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 a,b;attribute vec4 cw;attribute vec2 al;varying vec2 vQ;varying vec4 vC;
        void main(){vec4 A=viewMatrix*vec4(a,1.),B=viewMatrix*vec4(b,1.);vec4 q=mix(A,B,position.y*.5+.5);vec3 d=normalize(B.xyz-A.xyz);vec3 s=normalize(cross(d,normalize(q.xyz)));float w=max(cw.w,length(q.xyz)*.0016);q.xyz+=s*position.x*w;vQ=vec2(position.x,al.y);vC=vec4(cw.rgb,al.x);gl_Position=projectionMatrix*q;}`,
      fragmentShader: `varying vec2 vQ;varying vec4 vC;void main(){float x=clamp(1.-abs(vQ.x),0.,1.);float a=mix(x*x*1.7,smoothstep(0.,.3,x),vQ.y);gl_FragColor=vec4((vC.rgb+vec3(x*x*x*.8*(1.-vQ.y)))*a*vC.a,1.);${CS}}`,
    }), 31);
    // glows, target rings and warning marks
    const gv = `attribute vec3 p;attribute vec4 cs;attribute vec3 ak;varying vec2 vQ;varying vec4 vC;varying vec2 vK;
        void main(){vec4 q=viewMatrix*vec4(p,1.);float s=max(cs.w,-q.z*ak.z);float r=ak.y>2.5?3.14159:0.;q.xy+=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy*s;vQ=position.xy;vC=vec4(cs.rgb,ak.x);vK=ak.yz;gl_Position=projectionMatrix*q;}`;
    const gf = `varying vec2 vQ;varying vec4 vC;varying vec2 vK;
        void main(){float r=length(vQ),f=fwidth(r)*1.4+.004,a;
        if(vK.x<.5){a=max(0.,1.-r);a=a*a*a*1.6;}
        else if(vK.x<1.5){float g=abs(sin(atan(vQ.y,vQ.x)*2.));a=smoothstep(f,-f,abs(r-.86)-.035)*smoothstep(.35,.6,g)*1.6;}
        else if(vK.x<2.5){a=smoothstep(f,-f,abs(r-.86)-.045)*1.6;}
        else {vec2 q=vQ;q.y+=.12;float d=max(abs(q.x)*.86+q.y*.5,-q.y)-.5;float e=fwidth(d)+.004;a=smoothstep(e,-e,d+.02)*1.7;a=max(a,.35*exp(-max(d,0.)*9.));}
        if(a<.004)discard;gl_FragColor=vec4(vC.rgb*a*vC.a,1.);${CS}}`;
    const mk = (extra, order) => { const q = quad(), A = inst(q, NG, [['p', 3], ['cs', 4], ['ak', 3]]); const m = this.add(q, new THREE.ShaderMaterial({ ...ADD, vertexShader: gv, fragmentShader: gf, ...extra }), order); return { g: q, A, m, n: 0 }; };
    this.G0 = mk({}, 32); this.G1 = mk({ depthTest: false }, 40);
    // soft light lying flat on the road
    { const q = quad(), A = this.FA = inst(q, 130, [['p', 3], ['sz', 3], ['cl', 4]]); this.fg = q; this.fn = 0; this.fm = this.add(q, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, vertexShader: 'attribute vec3 p,sz;attribute vec4 cl;varying vec2 q;varying vec4 c;void main(){q=position.xy;c=cl;float s=sin(sz.z),k=cos(sz.z);vec2 a=position.xy*sz.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p.x+a.x*k+a.y*s,p.y,p.z-a.x*s+a.y*k,1.);}', fragmentShader: `varying vec2 q;varying vec4 c;void main(){float r=length(q);float a=max(0.,1.-r);gl_FragColor=vec4(c.rgb*a*a*c.a,1.);${CS}}` }), 3); }
    // slash arcs
    const sg = new THREE.PlaneGeometry(1, 1, 56, 3);
    this.S = Array.from({ length: 12 }, () => {
      const m = new THREE.Mesh(sg, new THREE.ShaderMaterial({
        ...ADD, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color() }, sp: { value: 2.6 }, w: { value: 0.35 } },
        vertexShader: 'uniform float sp,w;varying vec2 vQ;void main(){vQ=uv;float a=(uv.x-.5)*sp;float r=1.-w*(1.-uv.y)*sin(uv.x*3.1416);gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,0.,cos(a)*r,1.);}',
        fragmentShader: `uniform float t;uniform vec3 c;varying vec2 vQ;void main(){float h=t*1.95;float d=h-vQ.x;float a=smoothstep(0.,.05,d)*exp(-d*2.7)*(1.-smoothstep(.45,1.,t))*smoothstep(0.,.1,vQ.x)*smoothstep(1.,.9,vQ.x);float e=clamp(vQ.y,0.,1.);float s=.75+.25*sin(e*42.+vQ.x*5.);float b=pow(e,3.)*smoothstep(1.,.965,e);gl_FragColor=vec4((c*(e*e*.55*s+b*2.4)+vec3(pow(e,14.)*smoothstep(1.,.97,e)*2.6))*a,1.);${CS}}`,
      })); m.visible = false; m.renderOrder = 33; m.frustumCulled = false; scene.add(m); return { m, t: 1, d: 0.2 };
    }); this.si = 0;
    // shock rings and flat warning discs
    const rg = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.R = Array.from({ length: 14 }, () => {
      const m = new THREE.Mesh(rg, new THREE.ShaderMaterial({
        ...ADD, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color() }, k: { value: 0 } },
        vertexShader: 'varying vec2 vQ;void main(){vQ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform float t,k;uniform vec3 c;varying vec2 vQ;void main(){float r=length(vQ);float a;if(r>1.)discard;
          float f=fwidth(r)+.002;if(k<.5){float w=.05+.2*(1.-t);float q=max(0.,(r-(.97-w))/w);a=q*q*q*smoothstep(1.,.965,r)*(1.-t)*(1.-t)*1.5;}else{a=.10+.22*smoothstep(f,-f,r-t)+smoothstep(f,-f,abs(r-.965)-.014)*1.1+smoothstep(f,-f,abs(r-t)-.012)*.8;}
          gl_FragColor=vec4((c+vec3(k<.5?a*.25:0.))*a*1.5,1.);${CS}}`,
      })); m.visible = false; m.renderOrder = 29; m.frustumCulled = false; scene.add(m); return { m, t: 1, d: 1, r: 1 };
    }); this.ri = 0;
    // scarf
    const n = this.sn = 10; this.sp = Array.from({ length: n }, () => V()); this.sq = Array.from({ length: n }, () => V());
    const SN = this.SN = 34, s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 9), 3).setUsage(THREE.DynamicDrawUsage)); s.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(SN * 9), 3).setUsage(THREE.DynamicDrawUsage)); s.setAttribute('u', new THREE.Float32BufferAttribute(Array.from({ length: SN * 3 }, (_, i) => Math.floor(i / 3) / (SN - 1)), 1));
    const ix = []; for (let i = 0; i < SN - 1; i++) for (const q of [0, 1]) { const a = i * 3 + q, b = a + 3; ix.push(a, a + 1, b, a + 1, b + 1, b); } s.setIndex(ix);
    this.scarf = new THREE.Mesh(s, new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: 'attribute float u;varying float vU;varying vec3 vP,vN;void main(){vU=u;vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `varying float vU;varying vec3 vP,vN;void main(){vec3 E=cameraPosition-vP;float d=length(E);E/=d;vec3 N=normalize(vN);float l=abs(dot(N,normalize(vec3(.55,.62,-.55))));float f=pow(1.-abs(dot(N,E)),2.);vec3 c=mix(vec3(1.,.03,.16),vec3(1.,.16,.4),vU);gl_FragColor=vec4(c*(.35+.75*l)+vec3(1.,.25,.45)*f*.55,clamp((d-2.)/2.,0.,1.));${CS}}` }));
    this.scarf.frustumCulled = false; this.scarf.renderOrder = 4; scene.add(this.scarf);
    this.el = new Elem(scene, this); this.mt = new Matter(scene, this); this.prints = new Prints(scene, this); this.land = new Prints(scene, this, 34); this.imp = new Impacts(scene, this.U); for (const [k, c] of [['fire', C.fire], ['volt', C.volt], ['frost', C.frost], ['wind', C.wind], ['water', C.water], ['metal', C.steel], ['earth', C.earth], ['gravity', C.grav], ['sound', C.sound], ['shadow', C.shade], ['time', C.time], ['plant', C.leaf], ['poison', C.tox], ['plasma', C.plasma], ['steam', C.steam], ['glass', C.glass]]) this.mt.know(c, k); this.hero = null;
  }
  add(g, m, order) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; this.scene.add(o); return o; }

  spark(p, v, c, life = 0.4, size = 0.1, drag = 3, stretch = 0.04, grav = 0) {
    const i = this.pi = (this.pi + 1) % NP, P = this.P; P.p0.setXYZ(i, p.x, p.y, p.z); P.v0.setXYZ(i, v.x, v.y, v.z); P.cl.setXYZ(i, c.r, c.g, c.b); P.mi.setXYZW(i, G.time, life, size, drag); P.m2.setXY(i, stretch, grav); this.pd = true;
  }
  burst(p, c, n = 14, sp = 16, o = {}) { if (G.swarm?.n > 30 && (this.bN = (this.bN || 0) + 1) > 9) return; 
    n = Math.ceil(n * (G.low ? 0.6 : 1));
    for (let i = 0; i < n; i++) { const a = rand(6.283), y = rand(-1, 1), r = Math.sqrt(1 - y * y), s = sp * rand(0.35, 1); T1.set(Math.cos(a) * r * s, y * s, Math.sin(a) * r * s); if (o.dir) T1.addScaledVector(o.dir, sp * (o.bias ?? 0.8)); this.spark(p, T1, c, (o.life || 0.4) * rand(0.6, 1.2), (o.size || 0.12) * rand(0.6, 1.3), o.drag || 4, o.stretch ?? 0.035, o.grav || 0); }
  }
  // Slash arc. dir = attack direction, kind = plane of the swing.
  slash(p, dir, kind, radius, c, dur = 0.2, wide = 0.38, o) {
    const H = this.hero, el = this.mt.map.get(c); if (H && (el || c === H.col)) { this.mt.slash(p, dir, kind, radius, c === H.col ? H.el : el, dur, { shape: H.shape, lv: c === H.col ? H.lv : 0, gold: c === C.gold, big: dur > 0.24, ...o }); return; }
    const s = this.S[this.si = (this.si + 1) % this.S.length]; s.t = 0; s.d = dur; const m = s.m; m.visible = true; m.position.copy(p); m.scale.setScalar(radius);
    m.rotation.set(-Math.asin(clamp(dir.y, -1, 1)), Math.atan2(dir.x, dir.z), 0, 'YXZ');
    const tilt = { h: 0.35 + rand(-0.15, 0.15), h2: Math.PI - 0.35 + rand(-0.15, 0.15), up: Math.PI / 2 + 0.2, down: -Math.PI / 2 + 0.25, jab: rand(-1, 1) }[kind] ?? 0; m.rotateZ(tilt);
    m.material.uniforms.c.value.copy(c); m.material.uniforms.sp.value = kind === 'jab' ? 1.5 : 3.3; m.material.uniforms.w.value = wide; m.material.uniforms.t.value = 0;
  }
  ring(p, r, c, dur = 0.4, normal, raw) {
    if (!raw && r > 2.3) { const el = this.mt.map.get(c); if (el) return this.mt.ring(p, r, el, dur, normal); }
    const s = this.R[this.ri = (this.ri + 1) % this.R.length]; s.t = 0; s.d = dur; s.r = r; s.grow = true; const m = s.m; m.visible = true; m.position.copy(p); m.rotation.set(0, 0, 0); if (normal) m.quaternion.setFromUnitVectors(UP, normal); m.scale.setScalar(0.01); m.material.uniforms.c.value.copy(c); m.material.uniforms.k.value = 0; m.material.uniforms.t.value = 0; return s;
  }
  // A disc that fills up to show where and when a hit lands.
  warn(p, r, c, dur) { const s = this.ring(p, r, c, dur, undefined, true); s.grow = false; s.m.scale.setScalar(r); s.m.material.uniforms.k.value = 1; return s; }
  line(a, b, w, c, alpha = 1, flat = 0) { const n = this.ln; if (n >= NL) return; this.ln++; const L = this.L; L.a.setXYZ(n, a.x, a.y, a.z); L.b.setXYZ(n, b.x, b.y, b.z); L.cw.setXYZW(n, c.r, c.g, c.b, w); L.al.setXY(n, alpha, flat); }
bolt(a, b, c) { this.el.arc(a, b, c, { w: 0.17, life: 0.26, fork: 3, jag: 0.14 }); }
  bolts = [];
  // Blobs of goo: thrown out by hits, they stretch as they fly, bounce once and melt away.
  blobs = [];
  goo(p, col, n, sp, dir, size = 0.3) { if (G.low) n = Math.ceil(n * 0.6); for (let i = 0; i < n && this.blobs.length < 110; i++) { const a = rand(6.283), y = rand(-0.4, 1), r = Math.sqrt(1 - Math.min(1, y * y)), s = sp * rand(0.3, 1), v = V(Math.cos(a) * r * s, y * s, Math.sin(a) * r * s); if (dir) v.addScaledVector(dir, sp * rand(0.3, 1.1)); this.blobs.push({ p: p.clone().addScaledVector(v, 0.012), v, t: 0, l: rand(0.45, 0.95), s: size * rand(0.45, 1.25), c: col }); } }
  drawGoo(B, dt) {
    this.el.draw(B, dt);
    for (let i = this.blobs.length - 1; i >= 0; i--) { const b = this.blobs[i]; b.t += dt; if (b.t > b.l) { this.blobs.splice(i, 1); continue; } b.v.y -= 42 * dt; b.v.multiplyScalar(Math.exp(-0.9 * dt)); b.p.addScaledVector(b.v, dt); if (dt > 0 && !b.hit && b.v.y < 0) { const f = G.city.floor(b.p.x, b.p.z, b.p.y + 1); if (b.p.y < f + 0.1) { b.p.y = f + 0.1; b.v.y *= -0.3; b.v.x *= 0.4; b.v.z *= 0.4; b.hit = true; } }
      const s = b.v.length(), u = b.t / b.l, k = b.s * (1 - u * u) * Math.min(1, b.t * 22 + 0.3), st = b.hit ? 0.5 : 1 + Math.min(1.6, s * 0.035); T1.copy(b.v); if (b.hit || s < 0.5) T1.copy(UP); T1.normalize(); Q1.setFromUnitVectors(UP, T1); M1.compose(b.p, Q1, T2.set(k / Math.sqrt(st), k * st, k / Math.sqrt(st))); B.push('octa', M1, b.c, b.c, 0, 1); }
  }
  // kind 0 glow, 1 brackets, 2 ring, 3 diamond. min keeps marks readable far away.
  glow(p, s, c, alpha = 1, kind = 0, top = false, min = 0) { const q = top ? this.G1 : this.G0; if (q.n >= NG) return; const i = q.n++; q.A.p.setXYZ(i, p.x, p.y, p.z); q.A.cs.setXYZW(i, c.r, c.g, c.b, s); q.A.ak.setXYZ(i, alpha, kind, min); }
  floorGlow(x, z, w, l, yaw, r, g, b, a, y = 0.07) { if (this.fn >= 130) return; const i = this.fn++, A = this.FA; A.p.setXYZ(i, x, y, z); A.sz.setXYZ(i, w, l, yaw); A.cl.setXYZW(i, r, g, b, a); }
  // A light that flares and fades. It lands on walls, streets and bodies nearby.
  lights = [];
  light(p, c, power = 3, range = 16, dur = 0.25) { this.lights.push({ p: p.clone(), c, k: power, r: range, t: 0, d: dur }); if (this.lights.length > 14) this.lights.shift(); }
  // Same, for things that glow every frame.
  lamp(p, c, power, range) { (this.now ||= []).push({ p, c, k: power, r: range, now: true }); }
  relight(cam) { const L = [...this.lights.map((l) => ({ ...l, k: l.k * (1 - l.t / l.d) ** 1.5 })), ...(this.now || [])].sort((a, b) => b.k / (12 + b.p.distanceTo(cam)) - a.k / (12 + a.p.distanceTo(cam))); for (let i = 0; i < NLT; i++) { const l = L[i]; if (l) { LU.uLP.value[i].set(l.p.x, l.p.y, l.p.z, l.r); LU.uLC.value[i].set(l.c.r * l.k, l.c.g * l.k, l.c.b * l.k); } else { LU.uLP.value[i].set(0, -999, 0, 1); LU.uLC.value[i].set(0, 0, 0); } } if (this.now) this.now.length = 0; }
  begin() { this.bN = 0; this.fn = 0; this.ln = 0; this.G0.n = this.G1.n = 0; }

  update(dt) {
    this.U.uT.value = G.time; this.el.update(dt); this.mt.update(dt); this.prints.update(dt); this.land.update(dt); for (let i = this.lights.length - 1; i >= 0; i--) if ((this.lights[i].t += dt) >= this.lights[i].d) this.lights.splice(i, 1);
    for (const s of this.S) if (s.t < 1) { s.t += dt / s.d; s.m.material.uniforms.t.value = s.t; if (s.t >= 1) s.m.visible = false; }
    for (const s of this.R) if (s.t < 1) { s.t += dt / s.d; s.m.material.uniforms.t.value = clamp(s.t, 0, 1); if (s.grow) s.m.scale.setScalar(s.r * (1 - (1 - clamp(s.t, 0, 1)) ** 3) + 0.01); if (s.follow) s.m.position.copy(s.follow); if (s.t >= 1) { s.m.visible = false; s.follow = null; } }
    for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b[3] -= dt; if (b[3] <= 0) this.bolts.splice(i, 1); else this.line(b[0], b[1], 0.16, b[2], b[3] / 0.16); }
  }
  // Scarf: a chain pulled behind the neck, so your speed is always visible.
  cloth(neck, vel, back, dt, vis) {
    this.scarf.visible = vis; if (!vis) return; const n = this.sn, p = this.sp; if (p[0].distanceTo(neck) > 12) p.forEach((q, i) => { q.copy(neck).addScaledVector(back, i * 0.3); this.sq[i].copy(q); });
    p[0].copy(neck);
    for (let i = 1; i < n; i++) {
      const q = this.sq[i]; T1.subVectors(p[i], q).multiplyScalar(0.86); q.copy(p[i]); const w = Math.sin(G.time * 13 - i * 0.9) * 0.02 * i;
      p[i].add(T1).addScaledVector(back, dt * 5); p[i].y -= dt * dt * 26; p[i].x += w * back.z; p[i].z -= w * back.x; p[i].y += Math.sin(G.time * 9 - i) * 0.006 * i;
    }
    for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) { T1.subVectors(p[i], p[i - 1]); const l = T1.length() || 1; p[i].copy(p[i - 1]).addScaledVector(T1, 0.33 / l); }
    const A = this.scarf.geometry.attributes.position; T2.crossVectors(back, UP); if (T2.lengthSq() < 0.15) T2.set(1, 0, 0).applyQuaternion(G.cam.c.quaternion); T2.normalize();
    const Nm = this.scarf.geometry.attributes.normal, S = this.SN; for (let i = 0; i < S; i++) {
      const f = (i / (S - 1)) * (n - 1), k = Math.min(n - 2, Math.floor(f)), t = f - k, a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(n - 1, k + 2)], t2 = t * t, t3 = t2 * t; for (const q of ['x', 'y', 'z']) { T3[q] = 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); T1[q] = c[q] - a[q]; }
      T1.normalize(); const u = i / (S - 1), an = 0.35 + Math.sin(G.time * 5 - u * 5) * 0.55 * u + u * 0.9, w = 0.05 + 0.085 * Math.sin(Math.min(1, u * 1.15) * 2.7); T4.crossVectors(T1, T2).normalize(); T5.copy(T2).multiplyScalar(Math.cos(an)).addScaledVector(T4, Math.sin(an)); T6.crossVectors(T1, T5).normalize(); const o = i * 3;
      A.setXYZ(o, T3.x + T5.x * w, T3.y + T5.y * w, T3.z + T5.z * w); A.setXYZ(o + 1, T3.x + T6.x * w * 0.22, T3.y + T6.y * w * 0.22, T3.z + T6.z * w * 0.22); A.setXYZ(o + 2, T3.x - T5.x * w, T3.y - T5.y * w, T3.z - T5.z * w); for (const [q, h] of [[0, 0.5], [1, 0], [2, -0.5]]) Nm.setXYZ(o + q, T6.x + T5.x * h, T6.y + T5.y * h, T6.z + T5.z * h);
    }
    A.needsUpdate = Nm.needsUpdate = true; void vel;
  }
  end() {
    if (this.pd) { for (const k in this.P) this.P[k].needsUpdate = true; this.pd = false; }
    this.fg.instanceCount = this.fn; this.fm.visible = this.fn > 0; for (const k in this.FA) this.FA[k].needsUpdate = true;
    this.lg.instanceCount = this.ln; this.lm.visible = this.ln > 0; for (const k in this.L) this.L[k].needsUpdate = true;
    for (const q of [this.G0, this.G1]) { q.g.instanceCount = q.n; q.m.visible = q.n > 0; for (const k in q.A) q.A[k].needsUpdate = true; }
  }
  reset() { this.el.clear(); this.mt.trails.clear(); this.prints.clear(); this.land.clear(); this.imp.clear(); this.P.mi.array.fill(-1); for (let i = 0; i < NP; i++) this.P.mi.setXYZW(i, -99, 0.01, 0, 1); this.pd = true; this.bolts.length = this.blobs.length = this.lights.length = 0; [...this.S, ...this.R].forEach((s) => { s.t = 1; s.m.visible = false; }); }
}
const Q1 = new THREE.Quaternion(), M1 = new THREE.Matrix4(), T1 = V(), T2 = V(), T3 = V(), T4 = V(), T5 = V(), T6 = V(), UP = V(0, 1, 0);
export const C = Object.fromEntries(Object.entries({ white: 0xffffff, hero: 0x5ff2ff, pink: 0xff2f7e, red: 0xff3a2a, orange: 0xff8a1f, gold: 0xffd23f, fire: 0xff6a1a, volt: 0x8fb4ff, frost: 0x9ff0ff, green: 0x5dff9b, violet: 0xb46bff, plasma: 0xff5ad0, steam: 0xffc8b0, glass: 0xa8b8ff, wind: 0xb8ffe0, water: 0x3a9cff, steel: 0xcfd8ea, grav: 0x9a66ff, sound: 0xff5f84, shade: 0xb040ff, time: 0xffc865, leaf: 0x74e040, tox: 0xc8ff20, earth: 0xd8943f }).map(([k, h]) => [k, new THREE.Color(h)]));
