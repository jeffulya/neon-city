// The swarm: hundreds of small things that die to any hit. They run as one crowd, so hundreds cost about as much as a few normal enemies.
import { THREE, V, G, clamp, rand } from './util.js';
import { C } from './fx.js';
import { LU, LIGHT } from './body.js';

const a = V(), b = V(), c = V(), UP = V(0, 1, 0), MAX = 440, SHOVE = ['dodging', 'dashing', 'slam', 'power', 'blitz', 'pull'];
export class Mite {
  constructor(p, i) {
    this.mite = true; this.type = 'mite'; this.pos = p.clone(); this.vel = V(rand(-3, 3), rand(4, 12), rand(-3, 3)); this.up = V(0, 1, 0); this.fw = V(0, 0, 1); this.r = 0.4; this.h = 0.4; this.rad = 0.45; this.alive = true; this.hp = this.max = 3; this.state = 'move'; this.t = 0; this.life = 0; this.stun = 0; this.threat = 0; this.prio = 1.6; this.burn = this.chill = 0; this.floorY = 0; this.showHp = 0; this.gooC = [1, 0.2, 0.12, 0.3]; this.s = rand(0.85, 1.3); this.ph = rand(6.28); this.g = i % 8; this.k = rand(0.82, 1.18); this.o = V(rand(-1, 1), 0, rand(-1, 1)); this.T = { score: 12 };
  }
  freeze(t) { this.chill = Math.max(this.chill, t * 2); } shock() { this.stun = 0.4; } tough(t) { return t; }
  damage(d, o = {}) {
    if (!this.alive) return; this.hp -= d; G.stats.dmg += d; if (this.hp > 0) return; this.alive = false; this.cl = false; this.t = 0; this.vel.copy(o.dir || UP).multiplyScalar(rand(14, 30)); this.vel.y = Math.abs(this.vel.y) * 0.4 + rand(6, 17); G.swarm.popped(this, o);
    // One goes, and it takes its neighbours along.
    if (!o.sp) { const r = o.heavy ? 4.6 : 3, q = { dir: o.dir, sp: true, heavy: o.heavy }; for (const e of G.swarm.L) if (e.alive && e.pos.distanceToSquared(this.pos) < r * r) e.damage(99, q); }
  }
  update(dt) { this.t += dt; return this.alive || this.t < 0.42; }
  draw() { /* drawn all together below */ }
}

export class Swarm {
  constructor(scene, U) {
    this.L = []; this.n = 0; this.on = 0; this.still = 0; this.bt = 0; this.mk = 0; this.mt = 0; this.c = V(); this.G = Array.from({ length: 8 }, (_, i) => ({ rush: 0, a: (i / 8) * 6.28, t: 1 + i * 0.5, r: 17 })); this.H = new Int32Array(4096); this.N = new Int32Array(MAX);
    // body, two-part legs
    const P = [], Q = [], B = new THREE.IcosahedronGeometry(1, 2), bp = B.attributes.position; for (let i = 0; i < bp.count; i++) { let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i); const tp = z < 0 ? 1 - 0.55 * z * z : 1; P.push(x * 0.3 * tp, y * 0.24 * tp + 0.32, z * 0.52); Q.push(0, 0); }
    for (let l = 0; l < 6; l++) { const s = l % 2 ? 1 : -1, z = (((l / 2) | 0) - 1) * 0.24, K = [[0.18 * s, 0.32, z], [0.52 * s, 0.56, z * 1.7], [0.74 * s, 0, z * 2.3]], w = [0.055, 0.045, 0.008]; for (let k = 0; k < 2; k++) { const A = K[k], E = K[k + 1], r0 = w[k], r1 = w[k + 1], f = (p, r, u, v) => { P.push(p[0] + (u * r * s) * 0.6, p[1] + v * r, p[2] + u * r); Q.push(l + 1, p === K[0] ? 0 : p === K[1] ? 0.55 : 1); }; for (const [u0, v0, u1, v1] of [[-1, -0.6, 1, -0.6], [1, -0.6, 0, 1], [0, 1, -1, -0.6]]) { f(A, r0, u0, v0); f(E, r1, u0, v0); f(A, r0, u1, v1); f(A, r0, u1, v1); f(E, r1, u0, v0); f(E, r1, u1, v1); } } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(Q, 2)); g.computeVertexNormals(); this.A = ['iP', 'iU', 'iF'].map((n) => { const t = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); return t; });
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, ...LU, uK: { value: new THREE.Color(1, 1, 1) } }, vertexShader: `attribute vec2 q;attribute vec4 iP,iU,iF;varying vec3 vP,vN,vL;varying vec2 vQ;varying float vF;
      void main(){vec3 p=position,n=normal;float ph=iU.w;if(q.x>.5){float s=ph+q.x*3.1416+floor((q.x-1.)*.5)*2.1;p.z+=sin(s)*.2*q.y;p.y+=max(0.,cos(s))*.16*q.y;}else{float w=sin(ph*.5+p.z*7.);p.xy*=1.+.09*w;p.x+=sin(ph*.5+p.z*4.)*.05;}
      vec3 u=normalize(iU.xyz),z=normalize(iF.xyz-u*dot(iF.xyz,u)+vec3(1e-4)),x=cross(u,z);mat3 M=mat3(x,u,z);vL=position;vQ=q;vF=iF.w;vN=M*n;vP=iP.xyz+M*p*iP.w;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: `precision highp float;varying vec3 vP,vN,vL;varying vec2 vQ;varying float vF;uniform float uTime;uniform vec3 uK;${LIGHT}
      void main(){vec3 E=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,E)<0.)N=-N;float far=distance(vP,cameraPosition),fr=pow(1.-max(dot(N,E),0.),2.);vec3 alb=vec3(.05,.012,.02);vec3 c=lit(alb,N,E,.92,.2)+pts(vP,N)*alb*3.+env(reflect(-E,N))*.1;
      vec3 hot=mix(vec3(1.,.05,.04),vec3(1.,.20,.05),.5+.5*sin(vL.z*5.+uTime*3.));c+=hot*fr*.5;
      if(vQ.x<.5){float seam=smoothstep(.055,.015,abs(vL.x))*step(.3,vL.y);float rib=smoothstep(.75,1.,sin(vL.z*30.))*smoothstep(.2,.42,vL.y);c+=hot*(seam*1.1+rib*.35);vec2 e=vec2(abs(vL.x)-.13,vL.y-.4);float ey=smoothstep(.055,.035,length(e))*step(.3,vL.z);c=mix(c,vec3(2.,1.2,.4),ey);}else c+=hot*vQ.y*.35;
      c+=hot*.22*smoothstep(12.,40.,far);c=mix(c,uK*1.25+.12,vF);gl_FragColor=vec4(c,1.);}` })); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m);
  }
  reset() { this.L.length = 0; this.sp = null; this.spT = 5; this.n = this.on = this.still = this.mk = 0; this.m.visible = false; }
  spawn(p, n) { for (let i = 0; i < n && this.L.length < MAX; i++) { const r = Math.sqrt(Math.random()) * 5, q = rand(6.28); a.set(p.x + Math.cos(q) * r, 0, p.z + Math.sin(q) * r); a.y = G.city.floor(a.x, a.z, p.y + 1) + 0.1; const e = new Mite(a, (this.sn = (this.sn || 0) + 1) >> 4); this.L.push(e); G.enemies.push(e); } G.fx.ring(b.copy(p), 6, C.red, 0.5); G.fx.burst(p, C.red, 16, 14, { life: 0.5, grav: 20 }); }
  // Everything within reach of a blow. Without `all`, only what is in front.
  sweep(p, r, dir, all, d = 99) { for (const e of this.L) if (e.alive) { a.subVectors(e.pos, p); const l = a.length(); if (l < r && (all || l < 2 || a.dot(dir) > -0.15 * l)) e.damage(d, { dir: a.multiplyScalar(1 / (l || 1)).setY(0.3).clone(), sp: true, heavy: all }); } }
  popped(e, o) {
    const P = G.player; this.mk++; this.mt = 0.32; if ((this.fxN = (this.fxN || 0) + 1) <= 6) { G.fx.burst(e.pos, C.red, 7, 15, { life: 0.42, size: 0.11, grav: 26 }); G.fx.goo(e.pos, e.gooC, 2, 12, o.dir, 0.24); } if (this.fxN <= 3) G.snd.play('squish', 0.85 + Math.min(1, this.mk * 0.018) + rand(-0.06, 0.06));
    G.stats.kills++; G.score(e.T.score); P.combo++; P.comboT = 2.6; P.maxCombo = Math.max(P.maxCombo, P.combo); P.gain(0.0022); const heal = (P.st.leech + (G.diff.heal || 0)) * 0.06; if (heal && !P.dead) G.run.hp = Math.min(P.st.maxHp, G.run.hp + heal); G.stage?.onKill(e);
  }
  update(dt) {
    this.fxN = 0; const L = this.L, P = G.player, p = P.pos; for (let i = L.length - 1; i >= 0; i--) if (!L[i].alive && L[i].t >= 0.42) L.splice(i, 1); if ((this.mt -= dt) <= 0 && this.mk) { const n = this.mk; this.mk = 0; if (n >= 12) { G.ui.pop(`${n} at once${n >= 80 ? '!' : ''}`, 'gold'); P.addStyle(Math.min(1.1, 0.15 + n * 0.008), 'mk' + (this.mn = (this.mn || 0) + 1)); G.inp.buzz(60, 0.6); } }
    if (!L.length) { this.n = this.on = 0; this.sp = null; return; }
    const sp = P.vel.length(), H = this.H, N = this.N, far = P.dead, shove = (sp > 23 && P.state !== 'strike') || SHOVE.includes(P.state); this.still = clamp(this.still + (sp < 8 && P.state !== 'power' ? dt : -dt * 2.5), 0, 4);
    // Groups take turns: most circle you like a whirlpool while one or two crash in. Stand still and they all come.
    for (const g of this.G) { g.t -= dt; g.a += dt * (g.r > 15 ? 0.55 : 0.8); if (g.t <= 0) { g.rush = g.rush ? 0 : 1; g.t = g.rush ? rand(2.5, 4.5) : rand(1.2, 3); g.r = rand(10, 19); } }
    this.spear(dt, P, far);
    H.fill(-1); const key = (x, z) => ((Math.floor(x / 1.7) * 73856093) ^ (Math.floor(z / 1.7) * 19349663)) & 4095; let al = 0, on = 0, near = 1e9; for (let i = 0; i < L.length && i < MAX; i++) { const e = L[i]; if (!e.alive) continue; al++; const k = key(e.pos.x, e.pos.z); N[i] = H[k]; H[k] = i; }
    for (let i = 0; i < L.length; i++) {
      const e = L[i], q = e.pos, v = e.vel; e.life += dt;
      if (e.sp && e.alive) { e.ph += dt * 30; this.touch(e, shove && !this.sp?.fly, sp, P, true); continue; }
      if (!e.alive || e.stun > 0 || e.state === 'hurt') { e.stun -= dt; e.ph += dt * 20; if (e.alive && e.stun <= 0) e.state = 'move'; v.y -= 42 * dt; q.addScaledVector(v, dt); e.up.lerp(a.set(Math.sin(e.ph), Math.cos(e.ph), 0.3), Math.min(1, dt * 14)).normalize(); const f = G.city.floor(q.x, q.z, q.y + 1); if (q.y < f) { q.y = f; v.y *= -0.3; v.x *= 0.6; v.z *= 0.6; } if (e.alive) this.touch(e, shove, sp, P); continue; }
      a.subVectors(p, q); const D = a.length(), hd = Math.hypot(a.x, a.z) || 1; if (D < near) { near = D; this.c.copy(q); }
      if (e.cl) { if (shove || far) { e.cl = false; e.state = 'hurt'; e.stun = 0.5; v.copy(e.o).multiplyScalar(12).addScaledVector(P.vel, 0.35); v.y = 8; } else { on++; b.copy(p).add(e.off); q.lerp(b, Math.min(1, dt * 22)); e.up.lerp(c.copy(e.off).setY(e.off.y * 0.3).normalize(), 0.3); e.fw.set(Math.sin(e.ph * 0.1), 1, 0); e.ph += dt * 24; v.copy(P.vel); this.touch(e, shove, sp, P); } continue; }
      if (D > 105) { const f = G.stage?.around(35, 60); if (f) { q.copy(f); v.set(0, 4, 0); } continue; }
      const g = this.G[e.g], rush = g.rush || this.still > 0.7 || D > 45, slow = e.chill > 0 ? 0.4 : 1; e.chill -= dt;
      if (rush) b.set(p.x + P.vel.x * 0.25 + e.o.x * 2.2, 0, p.z + P.vel.z * 0.25 + e.o.z * 2.2); else { const an = g.a + e.o.x * 0.75, r = g.r + e.o.z * 3.5; b.set(p.x + Math.cos(an) * r, 0, p.z + Math.sin(an) * r); }
      let dx = b.x - q.x, dz = b.z - q.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const w = Math.sin(e.life * 2.3 + e.ph * 0.01 + e.g) * 0.4; [dx, dz] = [dx - dz * w, dz + dx * w]; let S = (D > 45 ? 36 : rush ? 17.5 : 21) * e.k * slow * G.diff.spd; if (l < 1) S *= l;
      // keep a little space
      let sx = 0, sz = 0, m = 0; for (let k = H[key(q.x, q.z)]; k >= 0 && m < 7; k = N[k]) { if (k === i) continue; const o = L[k].pos, x = q.x - o.x, z = q.z - o.z, d2 = x * x + z * z; if (d2 < 1.3 && Math.abs(q.y - o.y) < 1.2) { const d = Math.sqrt(d2) + 0.02; sx += (x / d) * (1.15 - d); sz += (z / d) * (1.15 - d); m++; } }
      const ac = Math.min(1, dt * (e.air ? 1.2 : 7)); v.x += (dx * S + sx * 15 - v.x) * ac; v.z += (dz * S + sz * 15 - v.z) * ac;
      let nx = q.x + v.x * dt, nz = q.z + v.z * dt, h = G.city.floor(nx, nz); e.wall = false;
      if (h > q.y + 0.7) { const above = p.y > q.y + 4; if (!above && G.city.floor(nx, q.z) <= q.y + 0.7) { nz = q.z; h = G.city.floor(nx, nz); v.z *= 0.5; } else if (!above && G.city.floor(q.x, nz) <= q.y + 0.7) { nx = q.x; h = G.city.floor(nx, nz); v.x *= 0.5; } else { e.wall = true; nx = q.x; nz = q.z; h = G.city.floor(nx, nz); v.y = S * 0.85; c.set(-dx, 0, -dz); if (Math.abs(c.x) > Math.abs(c.z)) c.z = 0; else c.x = 0; e.up.lerp(c.normalize(), Math.min(1, dt * 12)); e.fw.set(0, 1, 0); } }
      if (!e.wall) { v.y -= 42 * dt; e.up.lerp(UP, Math.min(1, dt * 10)); if (v.x * v.x + v.z * v.z > 0.5) e.fw.set(v.x, 0, v.z); }
      q.x = nx; q.z = nz; q.y += v.y * dt; e.floorY = h; const grd = q.y <= h + 0.03; if (grd) { q.y = h; v.y = 0; e.air = false; }
      // spring at you from the street or off a wall
      if ((grd || e.wall) && rush && hd < 13 && Math.random() < dt * (hd < 5 ? 3.2 : 1.1)) { const up = clamp(p.y - q.y + 0.6, 0.6, 14), vy = Math.sqrt(84 * up), T = vy / 42 + 0.12; v.y = vy; v.x = clamp((p.x + P.vel.x * T * 0.6 - q.x) / T, -24, 24); v.z = clamp((p.z + P.vel.z * T * 0.6 - q.z) / T, -24, 24); e.air = true; if (e.wall) { q.x += e.up.x * 0.3; q.z += e.up.z * 0.3; } e.wall = false; }
      e.ph += dt * (6 + Math.hypot(v.x, v.z) * 1.5); this.touch(e, shove, sp, P);
    }
    this.n = al; this.on = on; if (far) return;
    // Being covered in them is what kills you.
    if (on && P.inv <= 0) { this.bt -= dt; if (this.bt <= 0) { this.bt = 0.3; const K = { flow: 0.55, hero: 0.85, legend: 1.25 }[G.run.diff] ?? 0.85; P.nibble(Math.min(on, 14) * 0.48 * (0.7 + 0.4 * this.still) * K * (P.chg ? 0.55 : 1) * (G.stage?.dk || 1)); if (on >= 5 && G.time > (this.warnT || 0)) { this.warnT = G.time + 5; G.ui.pop('Dash or swing to shake them off', 'red'); } } }
  }
  // Now and then a few dozen climb over each other into a column, then throw themselves at you as one spear.
  spear(dt, P, far) {
    let S = this.sp; if (!S) { if (far || G.stage?.done) return; this.spT = (this.spT ?? 5) - dt * (this.L.length > 50 ? 1 : 0); if (this.spT > 0) return; const q = rand(6.28), R = rand(17, 24); a.set(P.pos.x + Math.sin(q) * R, 0, P.pos.z + Math.cos(q) * R); a.y = G.city.floor(a.x, a.z); if (a.y > P.pos.y + 14 || !G.city.clear(b.copy(a).setY(a.y + 5), P.pos)) { this.spT = 0.3; return; } const M = this.L.filter((e) => e.alive && !e.cl && e.stun <= 0).sort((x, y) => x.pos.distanceToSquared(a) - y.pos.distanceToSquared(a)).slice(0, 38); if (M.length < 20) { this.spT = 1; return; } for (const e of M) e.sp = true; this.sp = S = { p: a.clone(), t: 0, T: 1.35 * G.diff.tele, M, threat: 1, pos: V(), d: V(), alive: true, vel: V() }; G.snd.play('warn', 0.6); }
    S.t += dt; S.M = S.M.filter((e) => e.alive); const end = () => { for (const e of S.M) { e.sp = false; e.state = 'move'; e.vel.multiplyScalar(0.3); } this.sp = null; this.spT = rand(4, 6.5) / Math.sqrt(G.aggro || 1); }; if (S.M.length < 10 || far) { if (!far) G.ui.pop('Spear broken', 'gold'); end(); return; }
    if (!S.fly) { const u = clamp(S.t / S.T, 0, 1), H = Math.max(6, P.pos.y - S.p.y + 1) * Math.min(1, u * 1.6); S.pos.copy(S.p).y += H; S.threat = S.T - S.t + S.pos.distanceTo(P.pos) / 66; S.M.forEach((e, i) => { const k = i / S.M.length, g = i * 2.4 + G.time * 9, r = 0.5 + 1.1 * (1 - k); b.set(S.p.x + Math.cos(g) * r, S.p.y + k * H, S.p.z + Math.sin(g) * r); e.fw.subVectors(b, e.pos); if (e.fw.lengthSq() < 0.01) e.fw.set(0, 1, 0); e.pos.lerp(b, 1 - Math.exp(-dt * (3 + 9 * u))); e.up.set(Math.cos(g), 0.2, Math.sin(g)); }); G.fx.glow(S.pos, 2.5 + 3 * u, C.red, 0.5 + 0.4 * u); G.fx.line(S.pos, P.pos, 0.05 + 0.08 * u, C.red, 0.25 + 0.5 * u); if (u >= 1) { S.fly = 1; S.t = 0; S.o = S.pos.clone(); S.d.copy(P.pos).addScaledVector(P.vel, 0.22).sub(S.pos).normalize(); S.L = S.pos.distanceTo(P.pos) + 16; G.snd.play('zip', 0.6); } return; }
    S.pos.addScaledVector(S.d, 66 * dt); const D = S.pos.distanceTo(P.pos); S.threat = b.subVectors(P.pos, S.pos).dot(S.d) > 0 ? D / 66 : 0; S.M.forEach((e, i) => { const k = i / S.M.length, g = i * 2.4 + G.time * 16, r = 0.25 + 1.1 * k; c.copy(S.pos).addScaledVector(S.d, -k * 9 * Math.min(1, S.t * 5 + 0.2)); c.x += Math.cos(g) * r; c.y += Math.sin(g) * r; c.z += Math.sin(g + 1.5) * r; e.pos.lerp(c, 1 - Math.exp(-dt * 26)); e.fw.copy(S.d); e.vel.copy(S.d).multiplyScalar(30); }); G.fx.line(S.pos, a.copy(S.pos).addScaledVector(S.d, -7), 0.5, C.red, 0.45);
    if (!S.hit && D < 2.7) { S.hit = true; const hp = G.run.hp; P.hurt(15 * (G.stage?.dk || 1), a.copy(S.pos).addScaledVector(S.d, -3), true); if (G.run.hp === hp) for (const e of S.M.slice(0, 14)) e.damage(99, { dir: S.d.clone(), sp: true }); } if (S.pos.distanceTo(S.o) > S.L || S.pos.y < G.city.floor(S.pos.x, S.pos.z, S.pos.y + 2) - 0.6) { G.fx.ring(S.pos, 5, C.red, 0.3); end(); }
  }
  touch(e, shove, sp, P, inS) {
    if (!e.alive || P.dead) return; b.copy(P.pos); b.y -= 0.35; const dx = e.pos.x - b.x, dy = (e.pos.y - b.y) * 0.62, dz = e.pos.z - b.z, d2 = dx * dx + dy * dy + dz * dz;
    // At speed she goes straight through them.
    if (shove && d2 < 4.6 && !(P.target === e && ['zip', 'strike'].includes(P.state))) { e.damage(99, { dir: a.copy(P.vel).normalize().addScaledVector(c.set(dx, 0.6, dz), 0.35).normalize().clone(), sp: true }); return; }
    if (inS) return; if (!shove && !e.cl && d2 < 1.5 && this.on < 11 && e.stun <= 0 && P.inv <= 0) { e.cl = true; this.on++; const q = Math.atan2(dx, dz) + rand(-0.5, 0.5); e.off = V(Math.sin(q) * 0.34, rand(-1.05, 0.75), Math.cos(q) * 0.34); }
  }
  draw() {
    if (this.on > 3 && !G.player.dead) G.fx.glow(G.player.pos, 2.3, C.hero, 0.55, 0, true); // she always shows through the pile
    const [A, U, F] = this.A; let n = 0; for (const e of this.L) { if (n >= MAX) break; const k = e.alive ? Math.min(1, e.life * 4) : 1 - e.t / 0.42; A.setXYZW(n, e.pos.x, e.pos.y, e.pos.z, e.s * 0.95 * k); U.setXYZW(n, e.up.x, e.up.y, e.up.z, e.ph); F.setXYZW(n, e.fw.x, e.fw.y, e.fw.z, e.alive ? 0 : 0.8 * Math.max(0, 1 - e.t * 3)); n++; }
    this.m.material.uniforms.uK.value.copy(G.player.color()); this.m.geometry.instanceCount = n; this.m.visible = n > 0; for (const t of this.A) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; }
  }
}
