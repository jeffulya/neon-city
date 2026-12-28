// The end of a run. The last giant falls, she climbs to the highest roof in the city, and for once she stands still.
// Her light runs out through the streets, the sun comes up, and then she jumps again.
import { THREE, V, G, clamp, lerp, rand, smooth } from './util.js';
import { C } from './fx.js';
import { THEMES } from './city.js';
import { HOT } from './elem.js';

const a = V(), b = V(), c = V(), d = V(), e = V(), UP = V(0, 1, 0), $ = (id) => document.getElementById(id);
const DAWN = { top: 0x2f62c0, hor: 0xffc08c, fog: 0xb893b0, base: 0x8a7478, roof: 0x6a5a68, trimA: 0xffc27a, trimB: 0xff8a8a, winA: 0xffd8a0, winB: 0xffc080, ground: 0x3a3038, sun: 0xfff0c8, light: 0.62, sunC: 0xffb878, skyC: 0x7a86c0, gndC: 0x5a3c44, ex: 0.92 };
const KEYS = { top: 'uTop', hor: 'uHor', fog: 'uFog', base: 'uBase', roof: 'uRoof', trimA: 'uTrimA', trimB: 'uTrimB', winA: 'uWinA', winB: 'uWinB', ground: 'uGround', sun: 'uSun', sunC: 'uSunC', skyC: 'uSkyC', gndC: 'uGndC' };
const SUN = V(0.55, 0, -0.75).normalize();
// when each part starts, in seconds
const T = { land: 3.1, wave: 3.35, dawn: 5.2, line1: 4.6, line2: 8, mark: 11.2, leap: 14.6, end: 16.8 };

export class Finale {
  constructor(o) {
    this.o = o; this.t = 0; this.done = false; this.fw = 0; this.shown = new Set(); const P = G.player, ct = G.city, p = P.pos; P.go('air'); P.glide = false; P.target = null; P.chain = false; P.chg = null; P.driveT = 0; P.hurtT = -9; P.inv = 999; P.mag = 0; P.wish.set(0, 0, 0); P.soft = null; P.held = P.heldJ = P.heldG = P.heldA = false; P.trail.length = 0;
    // The highest roof not too far away.
    let best = null, bs = -1; for (const q of ct.boxes) { if (q.kind === 7 || q.kind === 8 || q.kind === 9 || q.x1 - q.x0 < 9) continue; const x = p.x + ct.wrap((q.x0 + q.x1) / 2 - p.x), z = p.z + ct.wrap((q.z0 + q.z1) / 2 - p.z), D = Math.hypot(x - p.x, z - p.z); if (D < 34 || D > 210) continue; const s = q.y1 - Math.max(0, D - 120) * 0.25; if (s > bs) { bs = s; best = { q, x, z }; } }
    best ||= { q: { x0: 0, x1: 12, z0: 0, z1: 12, y1: 0 }, x: p.x + 40, z: p.z }; const r = Math.min(best.q.x1 - best.q.x0, best.q.z1 - best.q.z0) / 2;
    // Clear the mast and anything else thin off that roof, so nothing gets in the way of the view.
    for (const q of new Set([...ct.boxes, ...(ct.geos || []).flatMap((g) => g.list || [])])) { if (q === best.q || q.y0 < best.q.y1 - 1.5 || q.x1 - q.x0 > 9) continue; const x = ct.wrap((q.x0 + q.x1) / 2 - best.x), z = ct.wrap((q.z0 + q.z1) / 2 - best.z); if (Math.hypot(x, z) < r + 2) { q.y0 = -500; q.y1 = -499; } } ct.sort?.(G.cam.pos);
    // Stand near the edge that faces the sun, on whatever is solid there.
    let at = null; for (let k = 0.78; k >= 0 && !at; k -= 0.13) { a.set(best.x + SUN.x * r * k, 0, best.z + SUN.z * r * k); const y = ct.floor(a.x, a.z); if (Math.abs(y - best.q.y1) < 1.5) at = V(a.x, y + P.h, a.z); } this.top = at || V(best.x, ct.floor(best.x, best.z) + P.h, best.z);
    this.from = p.clone(); const D = this.from.distanceTo(this.top); this.mid = this.from.clone().lerp(this.top, 0.42).setY(Math.max(this.top.y, this.from.y) + 16 + D * 0.12); a.subVectors(this.top, this.from).setY(0); this.dir = (a.lengthSq() > 1 ? a.normalize() : SUN).clone(); this.pv = p.clone(); this.cs = G.cam.pos.clone(); this.cf = G.cam.foc.clone(); this.eye = this.cs.clone(); this.look = this.cf.clone();
    // Never let a camera spot sit inside another tower.
    this.night = { ...ct.theme }; this.th = ct.theme = { ...ct.theme }; const el = P.st.el; this.cols = P.st.els.map((k) => HOT[k === 'metal' ? 'steel' : k === 'plant' ? 'leaf' : k === 'poison' ? 'tox' : k === 'gravity' ? 'grav' : k === 'shadow' ? 'shade' : k]).filter(Boolean); if (!this.cols.length) this.cols = [C.hero]; this.cols.push(C.gold, C.white); void el; this.wc = P.color().clone();
    for (const k in G.city.U) if (k === 'uWaveC') G.city.U[k].value.copy(this.wc).lerp(C.white, 0.15); G.fx.scarf.visible = true; G.snd.mode = 'hush'; G.enemies.length = G.orbs.length = G.pickups.length = G.pups.length = G.items.length = 0; G.swarm.reset(); G.slow = 1; G.slowT = 0; G.stop = 0; G.shake = 0; P.pup.start('gainer');
    const x = this.dom = document.createElement('div'); x.id = 'fin'; x.innerHTML = '<p id="f1"></p><p id="f2"></p><div id="f3"><h1 class="wm">Unstill</h1><p></p></div><small>Tap to skip</small>'; x.querySelector('#f3 p').textContent = o.build; $('scr').before(x); x.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); if (this.t > 1.2) this.skip(); });
  }
  say(id, t, on) { const q = this.dom.querySelector('#' + id); if (t !== null && q.textContent !== t) q.textContent = t; q.classList.toggle('on', on); }
  once(k, f) { if (this.shown.has(k)) return; this.shown.add(k); f(); }
  skip() { if (!this.done) { this.t = Math.max(this.t, T.leap + 0.6); this.finish(); } }
  finish() { if (this.done) return; this.done = true; this.dom.classList.add('off'); const x = this.dom; setTimeout(() => x.remove(), 700); this.o.end(); }
  dispose() { G.player.quiet = G.player.away = false; this.dom.remove(); }
  // Night turns to morning.
  light(u) {
    const U = G.city.U, N = this.night, B = G.U; for (const k in KEYS) { const q = U[KEYS[k]].value; q.set(N[k]).lerp(a1.set(DAWN[k]), u); } U.uHorC?.value.copy(U.uHor.value); U.uDay.value = lerp(N.light, DAWN.light, u); U.uDawn.value = u; U.uFar.value = lerp(1 / 480, 1 / 860, u); B.uSunC.value.copy(U.uSunC.value); B.uSkyC.value.copy(U.uSkyC.value); B.uGndC.value.copy(U.uGndC.value); B.uHorC.value.copy(U.uHor.value); this.th.ex = lerp(N.ex, DAWN.ex, u); this.th.light = U.uDay.value; G.setGrade?.(this.th);
  }
  update(dt) {
    const P = G.player, t = (this.t += dt), fx = G.fx, U = G.city.U; G.time += dt; P.t += dt; P.relT += dt; const w = this.wv ||= { r: 0 };
    // ----- her -----
    if (t < T.land) { const u = smooth(t / T.land) * 0.5 + (t / T.land) * 0.5, i = 1 - u; P.pos.copy(this.from).multiplyScalar(i * i).addScaledVector(this.mid, 2 * u * i).addScaledVector(this.top, u * u); P.vel.subVectors(P.pos, this.pv).multiplyScalar(1 / Math.max(dt, 1e-3)); if (P.vel.length() > 95) P.vel.setLength(95); P.state = 'air'; if (t > 1.5) this.once('flip', () => { P.pup.start('barrel'); G.snd.play('whoosh'); }); P.ghost?.(0.05, dt); }
    else if (t < T.leap) { this.once('land', () => { P.pos.copy(this.top); P.vel.set(0, 0, 0); P.state = 'ground'; P.t = 0; P.landT = 0.45; P.quiet = true; P.away = true; fx.burst(P.pup.hand, this.wc, 40, 9, { life: 1.6, drag: 2.5, size: 0.07 }); P.pup.trick = null; P.pup.poke(UP, -0.8); a.copy(this.top).y -= P.h; fx.ring(a, 11, this.wc, 0.7); fx.burst(a, this.wc, 40, 20, { life: 0.9, drag: 2 }); G.shake = 0.35; G.snd.play('land', 0.8); G.inp.buzz(160, 0.7); }); P.pos.copy(this.top); P.vel.set(0, 0, 0); P.state = 'ground'; a.copy(SUN); P.face.lerp(a, 1 - Math.exp(-2.2 * dt)).normalize(); }
    else { this.once('leap', () => { P.state = 'air'; P.t = 0; P.pup.start('swan'); P.quiet = false; P.away = false; G.snd.play('whoosh'); G.snd.play('drive', 1.3); a.copy(this.top).y -= P.h; fx.ring(a, 9, this.wc, 0.5); fx.burst(a, C.gold, 30, 16, { life: 0.8 }); }); const s = t - T.leap; P.pos.copy(this.top).addScaledVector(SUN, 6 * s + 14 * s * s * (s < 1.4 ? 1 : 1.4 / s) + (s > 1.4 ? (s - 1.4) * 14 : 0)); P.pos.y += 13 * s - (s < 1.6 ? 11 * s * s : 11 * 2.56 + 35.2 * (s - 1.6) * Math.exp(-(s - 1.6) * 1.1) * 0.55); P.pos.y = Math.max(P.pos.y, this.top.y - 16); P.vel.subVectors(P.pos, this.pv).multiplyScalar(1 / Math.max(dt, 1e-3)); if (P.vel.length() > 60) P.vel.setLength(60); P.glide = s > 1.1; P.state = 'air'; }
    this.pv.copy(P.pos); P.pose(dt); if (!P.quiet) P.effects(dt);
    // ----- the city -----
    if (t > T.wave) { this.once('wave', () => { G.snd.play('nova', 0.7); fx.ring(this.top, 30, this.wc, 1.1); }); w.r += dt * (26 + w.r * 0.55); const k = clamp((t - T.wave) * 3, 0, 1) * clamp((430 - w.r) / 160, 0, 1); U.uWave.value.set(this.top.x, this.top.z, w.r, k * 1.5); }
    const day = smooth((t - T.dawn) / 6.6); this.light(day); const rm = G.city.rainM; if (rm) { const g = rm.geometry; this.rn ??= g.instanceCount; if (Number.isFinite(this.rn)) g.instanceCount = Math.round(this.rn * clamp(1 - day * 3, 0, 1)); if (day > 0.33) rm.visible = false; } if (t > T.dawn) this.once('music', () => { G.snd.mode = 'dawn'; });
    // ----- fireworks in her colours -----
    if (t > T.wave + 0.7 && t < T.end + 14) { this.fw -= dt; if (this.fw <= 0) { this.fw = t < T.mark ? rand(0.22, 0.5) : rand(0.5, 1.1); const g = Math.atan2(SUN.x, SUN.z) + rand(-0.95, 0.95) + (t < 6.5 ? Math.PI : 0), r = rand(85, 170), p = V(this.top.x + Math.sin(g) * r, this.top.y + rand(4, 52), this.top.z + Math.cos(g) * r), col = this.cols[(Math.random() * this.cols.length) | 0].clone().multiplyScalar(0.75), n = G.low ? 34 : 64; for (let i = 0; i < n; i++) { a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(17, 25)); fx.spark(p, a.clone(), Math.random() < 0.2 ? C.white : col, rand(1.1, 1.9), 0.75, 1.3, 0.05, 7); } fx.glow(p, 26, col, 0.7); fx.light(p, col, 4, 90, 0.5); if (Math.random() < 0.5) G.snd.play('pop2', rand(0.7, 1.2)); } }
    // ----- the camera -----
    this.shot(t, dt);
    // ----- words -----
    this.say('f1', 'The city goes quiet.', t > T.line1 && t < T.line1 + 2.9); this.say('f2', 'For once, she stands still.', t > T.line2 && t < T.line2 + 2.8); this.say('f3', null, t > T.mark && t < T.leap + 0.15 && !this.done); if (t > T.end && !this.done) this.finish();
  }
  shot(t, dt) {
    const P = G.player, cam = G.cam, y0 = Math.atan2(SUN.x, SUN.z); let k = 3;
    if (t < T.land) { const u = t / T.land; d.copy(P.pos).addScaledVector(this.dir, -8 - 2 * u); d.y += 1.5 + 5.5 * u * u; e.copy(P.pos).addScaledVector(this.dir, 3); k = 6 + 3 * u; }
    else { // from her face, around her shoulder, to the sunrise beyond
      const u = smooth((t - T.land) / 7.2), far = t > T.mark ? smooth((t - T.mark) / 5) : 0, g = y0 + lerp(0.55, Math.PI + 0.42, u) + (t > T.leap ? (t - T.leap) * 0.01 : 0), R = lerp(6.2, 8.6, u) + far * 5; d.set(this.top.x + Math.sin(g) * R, this.top.y + lerp(0.4, 1.9, u) + far * 1.2, this.top.z + Math.cos(g) * R); e.copy(this.top); e.y += lerp(0.5, 1.5, u); e.addScaledVector(SUN, lerp(0, 5, u)); if (t > T.leap) e.lerp(c.copy(this.top).addScaledVector(SUN, 60).setY(this.top.y + 5), smooth((t - T.leap) / 3) * 0.6); k = t < T.land + 0.5 ? 5 : 3.2;
      const f = G.city.floor(d.x, d.z, d.y + 1); if (d.y < f + 1) d.y = f + 1;
    }
    const q = 1 - Math.exp(-k * dt); this.eye.lerp(d, q); this.look.lerp(e, 1 - Math.exp(-(k + 2) * dt)); cam.pos.copy(this.eye); const s = G.shake * G.shake; if (s > 0.001) { cam.pos.y += Math.sin(t * 60) * s * 0.4; } G.shake = Math.max(0, G.shake - dt * 1.6); cam.c.up.copy(UP); cam.c.lookAt(this.look); cam.fov = lerp(cam.fov, t < T.land ? 68 : 54, 1 - Math.exp(-2.5 * dt)); cam.c.fov = cam.fov; cam.c.updateProjectionMatrix(); cam.c.updateMatrixWorld(); cam.foc.copy(P.pos);
  }
}
const a1 = new THREE.Color(); void b; void THEMES;
