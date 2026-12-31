// What every element does to the people it hits, and to the street. 13 pure elements and 78 fusions, each with its own
// way of making enemies move, its own ending, and its own patch of changed ground. The weapon decides how it is delivered.
import { V, G, clamp, damp, rand, pick, hlen } from './util.js';
import { C } from './fx.js';
import { HOT, ROCK, STEEL } from './elem.js';
import { ELEMENTS } from './arms.js';
import { partsOf } from './matter.js';
import { bodyOfEl, sprout } from './hybrid.js';
import { POSES } from './puppets.js';

const a = V(), b = V(), c = V(), UP = V(0, 1, 0), YO = (p, y) => p.clone().setY(y);
const floor = (p) => G.city.floor(p.x, p.z, p.y + 1) + 0.1;
const free = (q) => !q.boss && q.type !== 'core' && q.type !== 'courier' && q.type !== 'dummy' && !q.mite;
const near = (p, r, f, skip) => { for (const q of G.enemies.slice()) if (q !== skip && q.alive && !q.hidden && !q.mite && q.pos.distanceTo(p) < r + (q.rad || 0.8)) f(q); };
const closest = (p, r, skip, ok) => { let best = null, bs = r; for (const q of G.enemies) if (q !== skip && q.alive && !q.hidden && !q.mite && (!ok || ok(q))) { const d = q.pos.distanceTo(p); if (d < bs) { bs = d; best = q; } } return best; };

// element: how they react, how it ends
export const RX = Object.fromEntries(`fire panic fire|volt jolt arcs|frost brittle shards|wind kite toss|water slip splash|metal pinned cut|earth domino quake|gravity flat pull|sound chorus beat|shadow terror dark|time age held|plant thorny bloom|poison plague venom
plasma fuse arcs|steam jet splash|glass brittle arcs|wildfire kite fire|boil hop splash|molten melt boom|magma sink boom|thunder jolt toss|livewater bubble arcs|magnet magnet pull|tesla tether arcs|blizzard blind chill|tide surf chill|coldsteel pinned shards|perma statue quake|spout orbit splash|razor spin cut|sand blind quake|mercury plate splash|mud sink splash|ore domino cut
supernova swell boom|blackstorm orbit arcs|deadstar statue pull|weightless float toss|tidal tether splash|densecore magnet cut|belt orbit quake|deepbass flat beat|blackhole shrink dark|dilation held pull|worldroot sink bloom|toxicwell swell venom
firecracker hop boom|amplifier echo arcs|shatter brittle beat|siren charm toss|sonar bounce beat|gong plate beat|aftershock bounce quake|silence sleep dark|loop rewind beat|pollen sleep bloom|rattle drunk venom
blackflame twin fire|darkcurrent tether dark|blackice slip chill|nightwind blink toss|ink blind splash|assassin twin cut|grave sink dark|yesterday rewind dark|nightshade drain bloom|widow charm venom
slowburn age fire|frozenbolt held arcs|iceage age chill|heldbreath held toss|stillwater bubble splash|clockwork jolt cut|fossil statue dark|century age bloom
fireflower fuse bloom|orchid turret arcs|winterrose statue bloom|dandelion float bloom|rainforest surf bloom|razorvine thorny cut|deeproots thorny quake|belladonna drunk bloom
bile panic venom|nerve jolt venom|frostbite shrink chill|plaguewind plague toss|acidrain melt splash|rust plate venom|blight sink venom|decay age venom`.split(/[|\n]/).map((s) => { const [k, v, e] = s.trim().split(' '); return [k, [v, e]]; }));
// seconds, and how much more they are hurt while it lasts
const VERB = { panic: [2.6, 1.1], jolt: [2, 1.15], brittle: [2.8, 1.5], kite: [1.7, 1], slip: [1.8, 1.1], pinned: [2, 1.3], domino: [1.5, 1.25], flat: [1.6, 1.35], chorus: [2.2, 1.1], terror: [2.4, 1.2], age: [3.4, 1], thorny: [3.2, 1.1], plague: [3.2, 1.1], fuse: [1.7, 1], jet: [1.9, 1], hop: [2.2, 1.1], melt: [2.4, 1.45], sink: [2.2, 1.35], bubble: [2.4, 1], magnet: [2.2, 1.1], tether: [2, 1.1], blind: [2.6, 1.2], surf: [1.4, 1], statue: [1.8, 1.4], orbit: [1.8, 1], spin: [1.7, 1], plate: [2.8, 1.2], swell: [1.8, 1], float: [2, 1.15], shrink: [2.8, 1.6], held: [1.2, 1], echo: [3, 1], charm: [2.6, 1], bounce: [2.3, 1], sleep: [2.6, 2], rewind: [1.7, 1], drunk: [2.8, 1.1], twin: [1.9, 1], blink: [1.9, 1.1], drain: [2.2, 1.1], turret: [2.8, 1] };
export const SAY = { panic: 'run about in flames', jolt: 'jerk to a stop, again and again', brittle: 'turn brittle and break', kite: 'get carried off in a spiral', slip: 'slide into each other', pinned: 'are nailed in place', domino: 'topple onto each other', flat: 'are pressed flat', chorus: 'shake with every beat', terror: 'run away in fear', age: 'get slower and slower', thorny: 'grow thorns that hurt whoever is near', plague: 'cough it onto each other', fuse: 'light up like a fuse', jet: 'shoot around like a leaking balloon', hop: 'hop on burning feet', melt: 'melt', sink: 'sink into the ground', bubble: 'float off in a bubble', magnet: 'pull everyone onto themselves', tether: 'snap together in pairs', blind: 'stumble around blind', surf: 'are carried off on a wave', statue: 'turn to statues', orbit: 'circle each other', spin: 'spin like blades', plate: 'are coated in metal that rings', swell: 'swell up and burst', float: 'drift upward, helpless', shrink: 'shrink to half their size', held: 'stop in time', echo: 'feel every hit twice', charm: 'fight their own friends', bounce: 'bounce like balls', sleep: 'fall asleep', rewind: 'snap back to where they were, hurt again', drunk: 'stagger into each other', twin: 'are beaten by their own shadow', blink: 'flicker from place to place', drain: 'feed you their strength', turret: 'sprout a flower that shoots their friends' };
export const GROUND = { fire: 'burns and spreads', volt: 'sends out shocks', frost: 'turns to slick ice', wind: 'throws everyone upward', water: 'floods', metal: 'grows steel spikes', earth: 'breaks into rock', gravity: 'drags them down', sound: 'beats like a drum', shadow: 'holds them back', time: 'slows them', plant: 'grows thorns', poison: 'turns toxic' };
export const rxText = (el) => { const r = RX[el]; if (!r) return ''; const g = [...new Set(partsOf(el))].map((k) => GROUND[k]).filter(Boolean); return `Enemies ${SAY[r[0]]}. The ground ${g.join(' and ')}.`; };
// how much slower a touch of each element leaves them
const SLOW = { time: 0.5, frost: 0.58, shadow: 0.62, volt: 0.68, gravity: 0.65, earth: 0.75, plant: 0.8, water: 0.8, poison: 0.85, metal: 0.88 };
// hits needed, how the reaction travels, how the ground is laid
const WAY = { fists: [4, 'one', 'spot'], daggers: [5, 'pass', 'scatter'], katana: [3, 'cut', 'strip'], staff: [3, 'ring', 'ring'], hammer: [1, 'crater', 'crater'], whip: [3, 'leash', 'trail'], lance: [2, 'row', 'row'] };

export const React = {
  // Damage that ticks away quietly, without knocking anyone about.
  tick(q, d, tag) { if (!q.alive || q.hidden) return; d *= G.nm(q); q.hp -= d; q.showHp = 2; G.stats.dmg += d; q.tkS = (q.tkS || 0) + d; if (!(q.tkT > G.time)) { G.ui.num(q.pos, q.tkS, false, tag); q.tkS = 0; q.tkT = G.time + 0.7; } if (q.hp <= 0) q.die({}); },
  // Every touch of an element counts. Enough of them and it takes hold.
  mark(q, n, D) {
    const S = this.P.st, el = S.el; if (!el || !q.alive || q.hidden || q.mite) return; const lv = S.te; let sl = 1; for (const k of S.els) if (SLOW[k]) sl = Math.min(sl, SLOW[k]); if (sl < 1) { q.sl = sl - 0.02 * lv; q.slT = G.time + (q.boss ? 0.5 : 1.1 + 0.15 * lv); }
    if (S.fire && !(q.burn > 0.8)) { q.burn = 1.6; q.burnD = S.dmg * 0.1 * S.fire; } if (q.type === 'core') return;
    q.mk = (q.mkT > G.time ? q.mk : 0) + n; q.mkT = G.time + 3.6; const B = S.w.base, need = B.reduce((s, x) => s + WAY[x][0], 0) / B.length; if (q.mk < need || q.rx || q.rxC > G.time) return; q.mk = 0;
    const k = 1 / Math.sqrt(B.length), D0 = S.dmg * this.P.power * k; B.forEach((x, i) => { if (i) this.after(0.16 * i, () => this.deliver(WAY[x][1], q, el, D0)); else this.deliver(WAY[x][1], q, el, D0); }); if (S.w.beat) this.after(0.5, () => this.deliver(WAY[B[0]][1], q, el, D0 * 0.6));
  },
  // The weapon's part: who else catches it.
  deliver(way, q, el, D) {
    const P = this.P, p = q.pos.clone(), at = P.atk.clone().setY(0); if (at.lengthSq() < 0.01) at.copy(P.face).setY(0); at.normalize(); const col = P.color(), T = P.st.te, go = (e, k = 1, w) => this.react(e, el, D * k, w); switch (way) {
      case 'one': go(q, 1.4); break;
      case 'pass': go(q, 0.9, { pass: 2 + (T >> 1) }); break;
      case 'cut': { b.set(at.z, 0, -at.x); const sd = b.clone(); go(q); G.fx.line(a.copy(p).addScaledVector(sd, -7), c.copy(p).addScaledVector(sd, 7), 0.12, col, 0.9); this.after(0.22, () => near(p, 8, (e) => { const u = a.subVectors(e.pos, p).dot(sd); if (a.addScaledVector(sd, -u).length() < 2.6) go(e, 0.8); }, q)); break; }
      case 'ring': G.fx.ring(P.pos, 6.5, col, 0.3); near(P.pos, 6 + 0.3 * T, (e) => go(e, 0.75)); go(q, 0.75); break;
      case 'crater': go(q); near(p, 4.5 + 0.3 * T, (e) => go(e, 0.85), q); break;
      case 'leash': { const m = [q]; for (let i = 0; i < 2; i++) { const o = closest(p, 11, q, (e) => !m.includes(e)); if (o) m.push(o); } const L = { m, t: G.time + 2.4 }; for (const e of m) { e.lsh = L; go(e, 0.85); } if (m.length > 1) this.zone({ t: 2.4, step: () => { for (let i = 1; i < m.length; i++) if (m[i].alive && m[0].alive) G.fx.line(m[0].pos, m[i].pos, 0.07, col, 0.8); } }); break; }
      case 'row': go(q, 1.1); near(p, 12, (e) => { const u = a.subVectors(e.pos, P.pos).dot(at); if (u > 0 && a.addScaledVector(at, -u).length() < 2.2 + e.rad) this.after(u * 0.015, () => go(e, 0.8)); }, q); break;
    }
  },
  react(q, el, D, o = {}) {
    if (!q.alive || q.hidden || q.rx || q.rxC > G.time || !RX[el]) return; const [v, end] = RX[el]; if (q.boss) { q.rxC = G.time + 2.6; this.touch(el, q.pos.clone(), 5); this.hurt(q, D * 1.5, { knock: 0, up: 0 }); this.ending(end, q.pos.clone(), D * 0.7, el, q); return; } if (!free(q)) return;
    let n = 0; for (const e of G.enemies) if (e.rx) n++; if (n > (G.low ? 9 : 14)) return; const [T0, soft] = VERB[v], T = q.tough(T0 * (1 + 0.05 * this.P.st.te)) * (q.elite || q.type === 'brute' ? 0.65 : 1); if (T < 0.4) { q.rxC = G.time + 1; return; }
    q.rx = { v, end, el, D, T, t: 0, n: 0, a: rand(6.28), s: pick([-1, 1]), o: q.pos.clone(), dm: 0, sc: q.pup?.scale || 1, ...o }; q.soft = soft; q.threat = 0; if (q.warnR) { q.warnR.t = 1; q.warnR.m.visible = false; q.warnR = null; } if (q.state === 'windup' || q.state === 'lunge') q.state = 'move'; q.climb = false; this.touch(el, q.pos.clone(), 4); if (v === 'slip' || v === 'surf') { a.copy(this.P.atk).setY(0); if (a.lengthSq() < 0.01) a.set(Math.cos(q.rx.a), 0, Math.sin(q.rx.a)); q.rx.d = a.normalize().clone(); }
  },
  // A small flash of the fused matter itself.
  touch(el, p, n) { const E = G.fx.el, B = bodyOfEl(el); if (G.low) n >>= 1; for (let i = 0; i < n; i++) E.solid({ g: B.g, p: p.clone().add(a.set(rand(-0.6, 0.6), rand(-0.6, 0.8), rand(-0.6, 0.6))), v: V(rand(-6, 6), rand(3, 9), rand(-6, 6)), s: B.k === 's' ? [0.12, 0.6, 0.12] : [0.24, 0.24, 0.24], c: B.c, o: B.o, l: rand(0.35, 0.6), gr: 22 }); for (const k of new Set(partsOf(el))) this.bit(k, p.clone(), V(rand(-3, 3), 4, rand(-3, 3)), 1); },
  stop(q) { const r = q.rx; if (!r) return; q.rx = null; q.soft = 1; q.sunk = 0; if (q.pup) { q.pup.scale = r.sc; q.pup.flip = 0; } q.rxC = G.time + 2.2; },
  over(q) {
    const r = q.rx; if (!r) return; this.stop(q); q.state = 'hurt'; q.t = 0; q.stun = 0.35; q.tum = 0; const p = q.pos.clone(); this.ending(r.end, p, r.D, r.el, q); if (r.pass > 0) { const o = closest(p, 13, q, (e) => !e.rx && !(e.rxC > G.time)); if (o) { G.fx.line(p, o.pos, 0.1, this.P.color(), 0.9); this.react(o, r.el, r.D * 0.9, { pass: r.pass - 1 }); } } if (Math.random() < 0.4 && p.y - floor(p) < 4) this.patch(r.el, [p], 2.2, 3.5, r.D);
  },
  // Killed while it still had hold of them: it goes off at once.
  gone(q) { const r = q.rx, p = q.pos.clone(); if (r) { this.stop(q); this.after(0.01, () => this.ending(r.end, p, r.D * 0.8, r.el, null)); } for (const g of this.lands) if (g.k.includes('poison') && this.on(g, q)) { g.t = Math.max(g.t, 3); for (const s of g.S) s.r = Math.min(s.r + 0.4, 5); } },
  // How each reaction ends.
  ending(k, p, D, el, q) {
    const fx = G.fx, E = fx.el, col = this.P.color(), hit = (r, d, o) => near(p, r, (e) => this.hurt(e, D * d, { dir: a.subVectors(e.pos, p).setY(0.1).normalize().clone(), ...o })); switch (k) {
      case 'fire': near(p, 4.5, (e) => { e.burn = 2.6; e.burnD = this.P.st.dmg * 0.24; }); for (let i = 0; i < 5; i++) E.puff(p, b.set(rand(-6, 6), rand(3, 8), rand(-6, 6)), rand(1.2, 2), 0.5, HOT.char, 0.6, HOT.fire); this.patch(el, [p], 2.6, 4.5, D); break;
      case 'boom': fx.light(p, col, 7, 16, 0.35); fx.ring(p, 5.5, col, 0.35); for (let i = 0; i < 6; i++) E.puff(p, b.set(rand(-8, 8), rand(2, 9), rand(-8, 8)), rand(1.4, 2.4), 0.5, HOT.char, 0.7, HOT.fire); hit(5, 1.1, { knock: 24, up: 11, heavy: true }); G.shake = Math.max(G.shake, 0.3); G.snd.play('big', 1.1); break;
      case 'arcs': { let n = 0; near(p, 10, (e) => { if (n++ > 4) return; E.arc(p, e.pos, HOT.volt, { w: 0.13, life: 0.2, fork: 1 }); e.shock?.(0.35); this.hurt(e, D * 0.5, { up: 4 }); }, q); if (q) this.hurt(q, D * 0.6, { up: 6 }); G.snd.play('snap'); break; }
      case 'shards': for (let i = 0; i < 7; i++) { const g = (i / 7) * 6.283; this.dart(p, a.set(Math.cos(g), 0.15, Math.sin(g)), 'frost', D * 0.35); } fx.burst(p, C.frost, 18, 20, { life: 0.5, size: 0.1, grav: 26 }); if (q) this.hurt(q, D * 0.8, { up: 8, heavy: true }); G.snd.play('gate', 1.7); break;
      case 'chill': fx.ring(p, 6, HOT.frost, 0.4); near(p, 5.5, (e) => { e.chill = 2.2; if (e !== q) e.freeze?.(0.7); }); if (q) this.hurt(q, D * 0.6, { up: 5 }); break;
      case 'toss': for (let i = 0; i < 3; i++) E.gust(YO(p, p.y + i), 2 + i, HOT.wind, 0.8, 1.5); hit(5, 0.5, { knock: 14, up: 24 }); G.snd.play('whoosh'); break;
      case 'splash': E.splash(p, 16, 13); near(p, 5.5, (e) => { e.wet = G.time + 4; e.chill = Math.max(e.chill || 0, 0.8); }); hit(5, 0.65, { knock: 20, up: 7 }); break;
      case 'cut': for (let i = 0; i < 3; i++) this.after(i * 0.07, () => { fx.slash(p, a.set(rand(-1, 1), rand(-0.4, 0.4), rand(-1, 1)).normalize().clone(), 'h', 4.6, HOT.steel, 0.2, 0.2); near(p, 4, (e) => { e.frail = G.time + 3; this.hurt(e, D * 0.4, { up: 3 }); }); G.snd.play('cut', 1 + i * 0.1); }); break;
      case 'quake': E.dust(p, 5); E.chunks(p, 8, 14, ROCK, 1.2, 0.45); fx.ring(p, 6, HOT.earth, 0.35); near(p, 6, (e) => { e.stun = Math.max(e.stun || 0, 1); }); hit(6, 0.7, { knock: 8, up: 16, heavy: true }); G.shake = Math.max(G.shake, 0.4); G.snd.play('big', 0.7); break;
      case 'pull': this.zone({ t: 0.5, step: (z, dt) => { this.hoop(p, 0.6 + 8 * (z.t / z.t0), HOT.grav, 0.12, G.time * 8); near(p, 10, (e) => { if (free(e)) { a.subVectors(p, e.pos); e.vel.lerp(a.multiplyScalar(5), Math.min(1, dt * 9)); e.state = 'hurt'; e.stun = Math.max(e.stun, 0.3); } }); }, end: () => hit(4, 0.8, { knock: 6, up: 10 }) }); break;
      case 'beat': this.beat(p, 7, D * 0.6, 1, undefined, 8); this.after(0.3, () => this.beat(p, 9, D * 0.4, 1, undefined, 5)); break;
      case 'dark': for (let i = 0; i < 6; i++) E.puff(p, b.set(rand(-7, 7), rand(0, 5), rand(-7, 7)), rand(1.6, 2.8), 0.7, HOT.dark, 0.85, HOT.none); near(p, 6, (e) => { e.cd = Math.max(e.cd || 0, 1.6); e.threat = 0; }); { const t = q?.alive ? q : closest(p, 7); if (t) this.shade(t, D * 0.8, 'shadow', { knock: 16, heavy: true }); } break;
      case 'held': near(p, 5.5, (e) => e.stasis?.(0.7)); this.clock(p, 4.5, 0.2); if (q) this.hurt(q, D * 0.9, { knock: 20, up: 8, heavy: true }); break;
      case 'bloom': E.bloom(p, 2.6, col); E.leaves(p, 8, 9); near(p, 5, (e) => { this.root(e, 0.6); this.hurt(e, D * 0.45, { knock: 0, up: 0 }); }); this.patch(el, [p], 3, 5, D); this.heal(0.6); break;
      case 'venom': this.cloud(p, 3.4, 6); near(p, 5, (e) => this.venom(e, 4)); break;
    }
  },
  // ---------- how they move while it has hold of them. true means it has taken over their body ----------
  reacting(e, dt) {
    const r = e.rx, P = this.P, E = G.fx.el; r.t += dt; if (r.t >= r.T) { this.over(e); return false; } const u = r.t / r.T, D = r.D, hitN = G.time - (e.hitT ?? -9) < 0.3; e.threat = 0; e.cd = Math.max(e.cd || 0, 0.4); const K = partsOf(r.el);
    if (Math.random() < dt * 9) this.bit(K[(r.n0 = (r.n0 || 0) + 1) % K.length], a.copy(e.pos).add(b.set(rand(-0.6, 0.6), rand(-0.8, 1), rand(-0.6, 0.6))).clone(), V(0, 1.5, 0), 0.7);
    const move = (g = 36) => { e.vel.y -= g * dt; G.city.move(e.pos, e.vel, e.r, e.h, dt, e.hit); e.floorY = G.city.floor(e.pos.x, e.pos.z, e.pos.y); }, walk = (x, z, s, k = 8) => { e.state = 'move'; e.vel.x = damp(e.vel.x, x * s, k, dt); e.vel.z = damp(e.vel.z, z * s, k, dt); e.face.set(x, 0, z); if (e.fly) e.vel.y = damp(e.vel.y, 0, 5, dt); move(e.fly ? 0 : 36); e.pose(dt); return true; }, limp = (g, tum) => { e.state = 'hurt'; e.stun = 0.2; e.tum = tum ? 1 : 0; e.spinA += dt * (tum || 0); move(g); e.pose(dt); return true; }, still = () => { e.vel.x *= Math.exp(-9 * dt); e.vel.z *= Math.exp(-9 * dt); e.state = 'hurt'; e.stun = 0.2; move(e.fly ? 0 : 36); return true; };
    const every = (s) => (r.q = (r.q ?? s) - dt) <= 0 && ((r.q = s), true), away = () => { a.subVectors(e.pos, P.pos).setY(0); const l = a.length() || 1; return a.multiplyScalar(1 / l); };
    switch (r.v) {
      case 'panic': if (hitN) return false; r.a += dt * 5 * Math.sin(r.t * 4 + r.s) + dt * 1.4 * r.s; if (every(0.3)) { near(e.pos, 2.4, (o) => { if (!(o.burn > 0.5)) { o.burn = 2; o.burnD = P.st.dmg * 0.18; } }, e); this.tick(e, D * 0.1, 'fire'); if (!e.alive) return true; } return walk(Math.cos(r.a), Math.sin(r.a), e.spd * 1.15);
      case 'jolt': if (r.t % 0.44 < 0.24) { if (Math.random() < 0.5) e.pup?.poke(a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)), 0.1); if (every(0.4)) { this.tick(e, D * 0.1, 'cut'); if (!e.alive) return true; } e.pup?.set(POSES.star, 40); still(); e.pup?.step(dt); return true; } return false;
      case 'brittle': r.tint = 1; e.sl = 0.6; e.slT = G.time + 0.1; return false;
      case 'kite': { if (hitN) return false; const g = r.a + r.t * 5.5 * r.s, R = 3 + 4 * u; e.vel.set((r.o.x + Math.cos(g) * R - e.pos.x) * 7, 7 * (1 - u), (r.o.z + Math.sin(g) * R - e.pos.z) * 7); if (Math.random() < dt * 8) E.gust(e.pos.clone(), 1.8, HOT.wind, 0.7, 0.8); return limp(0, 7); }
      case 'slip': if (hitN) return false; if (!r.n) { r.n = 1; e.vel.addScaledVector(r.d, 24); } if (e.hit.wall) { e.vel.x += e.hit.nx * 22; e.vel.z += e.hit.nz * 22; } if (every(0.1)) near(e.pos, 1.6, (o) => { if ((o.slpT || 0) < G.time) { o.slpT = G.time + 0.8; this.hurt(o, D * 0.4, { dir: a.copy(e.vel).setY(0).normalize().clone(), knock: 22, up: 5 }); } }, e); e.vel.x *= Math.exp(-0.5 * dt); e.vel.z *= Math.exp(-0.5 * dt); return limp(36, 9);
      case 'pinned': if (!r.n) { r.n = 1; for (let i = 0; i < 4; i++) { const g = rand(6.28); E.crystal(a.set(e.pos.x + Math.cos(g) * 1.3, floor(e.pos) - 0.3, e.pos.z + Math.sin(g) * 1.3).clone(), b.set(-Math.cos(g) * 0.7, 1, -Math.sin(g) * 0.7), 2.8, r.T, null, 'steel'); } } if (every(0.35)) { this.tick(e, D * 0.13, 'cut'); G.fx.goo(e.pos, e.gooC, 2, 5, UP, 0.16); if (!e.alive) return true; } still(); e.pose(dt); return true;
      case 'domino': if (e.pup) { e.pup.set(POSES.layout, 20); e.pup.step(dt); e.pup.flip = -1.45 * Math.min(1, r.t * 4) ** 2; } if (!r.n && r.t > 0.25) { r.n = 1; E.dust(e.pos, 2.5); const o = closest(e.pos, 8, e, (x) => !x.rx && !(x.rxC > G.time) && free(x)); if (o && (r.dm2 = (r.gen || 0) + 1) < 5) { this.hurt(o, D * 0.5, { up: 3 }); this.react(o, r.el, D * 0.95, { gen: r.dm2 }); } } return still();
      case 'flat': e.sunk = e.h * 0.55; e.vel.y = Math.min(e.vel.y, -40); if (e.pup) e.pup.set(POSES.land, 30); if (every(0.3)) { this.hoop(YO(e.pos, floor(e.pos)), 2 - 0.5 * u, HOT.grav, 0.08, G.time * 5); this.tick(e, D * 0.12, 'cut'); if (!e.alive) return true; } still(); e.pup?.step(dt); return true;
      case 'chorus': if (every(0.44)) { G.fx.ring(e.pos, 4.5, HOT.sound, 0.25); e.pup?.poke(UP, 0.5); near(e.pos, 5, (o) => { this.tick(o, D * 0.12, 'cut'); if (free(o) && o.alive && o.state !== 'hurt') { o.cd = Math.max(o.cd || 0, 0.5); o.vel.multiplyScalar(0.2); o.pup?.poke(UP, 0.4); } }); if (!e.alive) return true; } if (hitN) return false; e.pup?.set(POSES.windup, 14); still(); e.pup?.step(dt); return true;
      case 'terror': if (hitN) return false; { const w = away(), s = u < 0.75 ? e.spd * 1.1 : 1; if (e.pos.distanceTo(P.pos) > 26) { e.pup?.set(POSES.tuck, 14); still(); e.pup?.step(dt); return true; } return walk(w.x + Math.sin(r.t * 9) * 0.4, w.z + Math.cos(r.t * 7) * 0.4, s); }
      case 'age': e.sl = 0.75 - 0.65 * u; e.slT = G.time + 0.1; e.soft = 1 + 0.8 * u; if (every(0.5)) G.fx.spark(a.copy(e.pos).setY(e.pos.y + 1.2), b.set(0, 2, 0), HOT.time, 0.8, 0.12, 2, 0.01); return false;
      case 'thorny': if (!r.n) { r.n = 1; for (let i = 0; i < 6; i++) { const g = rand(6.28), y = rand(-0.7, 0.7); E.crystal(a.set(e.pos.x + Math.cos(g) * 0.2, e.pos.y + y * e.h, e.pos.z + Math.sin(g) * 0.2).clone(), b.set(Math.cos(g), rand(0, 0.8), Math.sin(g)), rand(0.8, 1.4), r.T, e, 'thorn'); } } e.sl = 0.6; e.slT = G.time + 0.1; if (every(0.35)) { near(e.pos, 2.6, (o) => { this.tick(o, D * 0.12, 'cut'); }, e); this.tick(e, D * 0.09, 'cut'); if (!e.alive) return true; } return false;
      case 'plague': e.sl = 0.7; e.slT = G.time + 0.1; if (every(0.7)) { this.cloud(e.pos.clone(), 1.6, 2); e.pup?.poke(UP, -0.5); near(e.pos, 4, (o) => this.venom(o, 1.4)); } return false;
      case 'fuse': if (Math.sin(r.t * r.t * 26) > 0) G.fx.glow(e.pos, 2 + 2.4 * u, P.color(), 0.9); if (hitN) return false; { const o = closest(e.pos, 22, e); if (!o || u < 0.25) return walk(Math.cos(r.a), Math.sin(r.a), 5); a.subVectors(o.pos, e.pos).setY(0).normalize(); return walk(a.x, a.z, e.spd); }
      case 'jet': r.a += dt * (9 + 5 * Math.sin(r.t * 11)) * r.s; e.vel.set(Math.cos(r.a) * 17, Math.sin(r.t * 8 + r.a) * 8 + 2, Math.sin(r.a) * 17); if (Math.random() < 0.7) E.puff(e.pos, b.copy(e.vel).multiplyScalar(-0.5), 1, 0.4, HOT.white, 0.35, HOT.none); if (every(0.12)) near(e.pos, 1.8, (o) => { if ((o.slpT || 0) < G.time) { o.slpT = G.time + 0.7; this.hurt(o, D * 0.35, { knock: 14, up: 6 }); } }, e); return limp(0, 16);
      case 'hop': if (hitN) return false; if (e.hit.ground && r.t - (r.h || 0) > 0.12) { r.h = r.t; e.vel.set(rand(-7, 7), 12.5, rand(-7, 7)); this.tick(e, D * 0.16, 'fire'); if (!e.alive) return true; E.splash(YO(e.pos, floor(e.pos)), 3, 5); } e.state = 'move'; move(46); e.pose(dt); return true;
      case 'melt': r.tint = 1; e.armor = 0; e.sunk = e.h * 0.5 * Math.min(1, u * 1.6); if (every(0.4)) { this.tick(e, D * 0.12, 'fire'); this.touch(r.el, YO(e.pos, floor(e.pos) + 0.3), 1); if (!e.alive) return true; } if (hitN) return false; { const w = away(); return walk(w.x, w.z, 2.6); }
      case 'sink': e.sunk = e.h * 1.05 * Math.min(1, r.t * 2.4) * Math.min(1, (r.T - r.t) * 6); if (every(0.4)) { this.tick(e, D * 0.12, 'cut'); G.fx.ring(YO(e.pos, floor(e.pos)), 2, P.color(), 0.35); if (!e.alive) return true; } e.pup?.flail(dt, 12, 1.4); e.vel.y = Math.min(e.vel.y, 0); still(); e.pup?.step(dt); return true;
      case 'bubble': { if (r.pop > 1) { this.over(e); return false; } const y = floor(YO(e.pos, e.pos.y)) + 3.6 + Math.sin(r.t * 3) * 0.5; e.vel.set(Math.cos(r.a + r.t) * 3, (y - e.pos.y) * 3, Math.sin(r.a + r.t) * 3); const c2 = P.color(); for (let i = 0; i < 3; i++) this.hoop(YO(e.pos, e.pos.y - 0.3 + 0.0 * i), 1.75, c2, 0.05, r.t, [0, 0.9, -0.9][i]); G.fx.glow(e.pos, 2.6, c2, 0.22); return limp(0, 1.4); }
      case 'magnet': near(e.pos, 9, (o) => { if (!free(o) || o.rx) return; a.subVectors(e.pos, o.pos); const l = a.length(); o.vel.addScaledVector(a.multiplyScalar(1 / (l || 1)), 70 * dt); o.state = 'hurt'; o.stun = Math.max(o.stun, 0.2); if (l < 2.2 && (o.slpT || 0) < G.time) { o.slpT = G.time + 0.6; this.hurt(o, D * 0.35, { knock: 5, up: 7 }); this.tick(e, D * 0.15, 'cut'); G.snd.play('gate', 1.3); } }, e); if (!e.alive) return true; if (every(0.25)) this.hoop(e.pos, 2 + rand(0, 3), P.color(), 0.07, G.time * 7, rand(-0.6, 0.6)); still(); e.pose(dt); return true;
      case 'tether': { if (!r.m?.alive) r.m = closest(e.pos, 14, e, free); if (!r.m) return false; G.fx.line(e.pos, r.m.pos, 0.1 + 0.05 * Math.sin(G.time * 40), P.color(), 0.95); a.subVectors(r.m.pos, e.pos); const l = a.length() || 1; if (r.t > (r.h || 0.25)) { a.multiplyScalar(1 / l); if (l < 2.2) { r.h = r.t + 0.6; this.hurt(r.m, D * 0.55, { dir: a.clone(), knock: 17, up: 7 }); this.tick(e, D * 0.4, 'cut'); if (!e.alive) return true; e.vel.copy(a).multiplyScalar(-17).setY(6); G.fx.ring(e.pos, 3, C.white, 0.2); G.snd.play('snap'); } else { e.vel.addScaledVector(a, 130 * dt); r.m.vel.addScaledVector(a, -110 * dt); r.m.state = 'hurt'; r.m.stun = Math.max(r.m.stun, 0.2); } } return limp(20, 3); }
      case 'blind': if (Math.random() < dt * 22) E.puff(a.copy(e.pos).setY(e.pos.y + e.h * 0.8), b.set(rand(-1, 1), 0.6, rand(-1, 1)), rand(0.8, 1.3), 0.5, K.includes('shadow') ? HOT.dark : K.includes('earth') ? HOT.sand : HOT.foam, 0.6, HOT.none, 1); if (hitN) return false; r.a += dt * 3.2 * Math.sin(r.t * 2.2 + r.s); if (every(0.2)) { const o = closest(e.pos, 2, e, free); if (o && (o.slpT || 0) < G.time) { o.slpT = G.time + 1; this.hurt(o, D * 0.4, { knock: 12, up: 4 }); } } return walk(Math.cos(r.a), Math.sin(r.a), 8, 4);
      case 'surf': e.vel.x = damp(e.vel.x, r.d.x * 17, 8, dt); e.vel.z = damp(e.vel.z, r.d.z * 17, 8, dt); if (!e.fly) e.vel.y = (floor(e.pos) + 1.9 - (e.pos.y - e.h)) * 7; E.splash(YO(e.pos, e.pos.y - e.h * 0.8), 2, 7, r.d); if (every(0.1)) near(e.pos, 2, (o) => { if (free(o) && !o.rx && (o.slpT || 0) < G.time) { o.slpT = G.time + 1; this.hurt(o, D * 0.35, { dir: r.d, knock: 24, up: 6 }); } }, e); return limp(0, 2);
      case 'statue': r.tint = 1; return still();
      case 'orbit': { const g = (r.a += dt * (4 + 7 * u) * r.s), R = 4.5 * (1 - 0.6 * u) + 0.6; if (u < 0.98) e.vel.set((r.o.x + Math.cos(g) * R - e.pos.x) * 10, (Math.max(r.o.y, floor(r.o) + 1.3) + 1.6 - e.pos.y) * 6, (r.o.z + Math.sin(g) * R - e.pos.z) * 10); if (every(0.35)) { this.tick(e, D * 0.12, 'cut'); near(e.pos, 1.8, (o) => this.tick(o, D * 0.2, 'cut'), e); if (!e.alive) return true; } return limp(0, 10); }
      case 'spin': if (hitN) return false; r.a += dt * 1.7 * r.s; if (every(0.16)) { G.fx.slash(e.pos, a.set(Math.cos(r.t * 20), 0, Math.sin(r.t * 20)).clone(), 'h', 2.8, HOT.steel, 0.14, 0.16); near(e.pos, 2.8, (o) => this.tick(o, D * 0.22, 'cut'), e); this.tick(e, D * 0.05, 'cut'); if (!e.alive) return true; } if (e.pup) { e.pup.set(POSES.spinout, 40); } e.vel.x = damp(e.vel.x, Math.cos(r.a) * 13, 5, dt); e.vel.z = damp(e.vel.z, Math.sin(r.a) * 13, 5, dt); e.state = 'hurt'; e.stun = 0.2; move(e.fly ? 0 : 36); if (e.pup) { e.pup.spin = r.t * 24 * r.s; e.pup.step(dt); } return true;
      case 'plate': r.tint = 1; e.sl = 0.36; e.slT = G.time + 0.1; return false;
      case 'swell': if (e.pup) e.pup.scale = r.sc * (1 + 0.95 * u * u + 0.05 * Math.sin(r.t * 24 * u)); if (hitN) return false; return walk(Math.cos(r.a), Math.sin(r.a), 3);
      case 'float': { if (hitN) return false; const y = r.o.y + 1 + 5.5 * Math.min(1, u * 1.6) + Math.sin(r.t * 2.4 + r.a) * 0.6; e.vel.x *= Math.exp(-2 * dt); e.vel.z *= Math.exp(-2 * dt); e.vel.y = damp(e.vel.y, (y - e.pos.y) * 3, 6, dt); return limp(0, 1.3); }
      case 'shrink': if (e.pup) e.pup.scale = r.sc * (1 - 0.52 * Math.min(1, r.t * 4) * Math.min(1, (r.T - r.t) * 6)); if (hitN) return false; { const w = away(), k = e.pos.distanceTo(P.pos) > 13 ? -0.6 : 1; r.a += dt * 6; return walk(w.x * k + Math.cos(r.a), w.z * k + Math.sin(r.a), e.spd * 0.9); }
      case 'held': if (!r.n) { r.n = 1; e.sta = Math.max(e.sta || 0, G.time + r.T - 0.06); e.bank ||= 0; } return false;
      case 'echo': return false;
      case 'charm': { if (hitN) return false; const o = closest(e.pos, 26, e, free); if (Math.random() < dt * 5) G.fx.spark(a.copy(e.pos).setY(e.pos.y + 1.4), b.set(rand(-1, 1), 2, rand(-1, 1)), HOT.petal, 0.7, 0.16, 1.5, 0.01); if (!o) return false; a.subVectors(o.pos, e.pos); const l = a.length() || 1; a.multiplyScalar(1 / l); if (l < 2.6 && every(0.4)) { G.fx.slash(e.pos, a.clone(), 'h', 2.8, HOT.petal, 0.2, 0.25); this.hurt(o, D * 0.55, { dir: a.clone(), knock: 9, up: 4 }); e.pup?.poke(a, 0.6); } return walk(a.x, a.z, l < 2 ? 1 : e.spd * 1.2); }
      case 'bounce': if (e.hit.ground && r.t - (r.h || -1) > 0.15) { r.h = r.t; r.n++; const o = closest(e.pos, 16, e), p = YO(e.pos, floor(e.pos)); G.fx.ring(p, 3.6, P.color(), 0.25); near(p, 3, (x) => { if (x !== e) this.hurt(x, D * 0.35, { knock: 8, up: 10 }); }); if (o) a.subVectors(o.pos, e.pos).setY(0).multiplyScalar(1.5); else a.set(rand(-8, 8), 0, rand(-8, 8)); if (a.length() > 17) a.setLength(17); e.vel.set(a.x, 17, a.z); this.tick(e, D * 0.14, 'cut'); if (!e.alive) return true; } e.pup?.set(POSES.tuck, 24); e.spinA += dt * 11; e.state = 'hurt'; e.stun = 0.2; move(48); if (e.pup) { e.pup.flip = e.spinA; e.pup.step(dt); } return true;
      case 'sleep': if (e.pup) { e.pup.set(POSES.layout, 8); e.pup.step(dt); e.pup.flip = -1.5 * Math.min(1, r.t * 2.5); } if (every(0.6)) G.fx.spark(a.copy(e.pos).setY(e.pos.y + 0.8), b.set(0.6, 1.6, 0), C.white, 1, 0.12, 1, 0.01); return still();
      case 'rewind': if (r.t > r.T - 0.22) { if (!r.n) { r.n = 1; G.fx.line(e.pos, r.o, 0.14, HOT.time, 0.9); G.snd.play('dash', 0.7); } e.vel.set(0, 0, 0); e.pos.lerp(r.o, 1 - Math.exp(-18 * dt)); e.state = 'hurt'; e.stun = 0.2; e.pose(dt); if (r.t + dt >= r.T && r.dm) { const d = Math.min(r.dm * 0.6, D * 5); r.dm = 0; this.tick(e, d, 'cut'); return true; } return true; } if (every(0.16)) G.fx.spark(e.pos, b.set(0, 0, 0), HOT.time, 0.9, 0.16, 1); return false;
      case 'drunk': if (hitN) return false; r.a += dt * 4 * Math.sin(r.t * 3.1); { const o = closest(e.pos, 2.1, e, free); if (o && (o.slpT || 0) < G.time) { o.slpT = G.time + 0.9; a.subVectors(o.pos, e.pos).setY(0).normalize(); this.hurt(o, D * 0.4, { dir: a.clone(), knock: 13, up: 3 }); this.venom(o, 1); e.vel.addScaledVector(a, -9); } } walk(Math.cos(r.a), Math.sin(r.a), 6.5, 3); if (e.pup) e.pup.flip = 0.35 * Math.sin(r.t * 5); return true;
      case 'twin': if (every(0.4)) this.shade(e, D * 0.32, K[1] === 'shadow' ? K[0] : K.find((x) => x !== 'shadow') || 'shadow', { knock: 2, up: 1 }); return false;
      case 'blink': if (every(0.3)) { E.puff(e.pos, b.set(0, 0, 0), 1.6, 0.4, HOT.dark, 0.8, HOT.none); a.set(rand(-4.5, 4.5), 0, rand(-4.5, 4.5)).add(e.pos); a.y = G.city.floor(a.x, a.z, e.pos.y + 1) + e.h; if (!G.city.near(a.x, a.z, 1, a.y - 1, a.y + 1) && Math.abs(a.y - e.pos.y) < 5) { G.fx.line(e.pos, a, 0.06, HOT.shade, 0.7); e.pos.copy(a); } this.tick(e, D * 0.12, 'cut'); if (!e.alive) return true; } if (hitN) return false; still(); e.pose(dt); return true;
      case 'drain': G.fx.line(e.pos, P.pos, 0.05 + 0.04 * Math.sin(G.time * 14), HOT.leaf, 0.75); if (every(0.35)) { this.tick(e, D * 0.16, 'cut'); this.heal(0.35); if (!e.alive) return true; } e.sl = 0.45; e.slT = G.time + 0.1; return false;
      case 'turret': if (!r.n) { r.n = 1; E.wrap(e, r.T, Math.min(floor(e.pos), e.pos.y)); } G.fx.glow(a.copy(e.pos).setY(e.pos.y + e.h + 0.6), 1.3 + 0.3 * Math.sin(r.t * 14), P.color(), 0.9); if (every(0.42)) { const o = closest(e.pos, 20, e), p = YO(e.pos, e.pos.y + e.h + 0.7); E.bloom(p, 0.9, P.color()); if (o) { this.dart(p, a.subVectors(o.pos, p).normalize().clone(), K.includes('volt') ? 'volt' : K[0], D * 0.4, o, 40); G.orbs[G.orbs.length - 1].hit.add(e); } this.tick(e, D * 0.06, 'cut'); if (!e.alive) return true; } still(); e.pose(dt); return true;
    }
    return false;
  },
  // Hit while it has hold of them.
  rxHit(e, d, o) {
    const r = e.rx; if (e.lsh && e.lsh.t > G.time && !this.inL) { this.inL = true; for (const m of e.lsh.m) if (m !== e && m.alive) this.tick(m, d * 0.3, 'cut'); this.inL = false; } if (!r) return; r.dm += d;
    switch (r.v) {
      case 'echo': if (!o.eko) this.after(0.38, () => { if (e.alive) { G.fx.ring(e.pos, 2.6, HOT.sound, 0.22); this.tick(e, d * 0.5, 'cut'); } }); break;
      case 'plate': if (!(r.h > G.time)) { r.h = G.time + 0.25; G.fx.ring(e.pos, 4.5, HOT.steel, 0.25); G.snd.play('gate', 0.8 + rand(0, 0.3)); near(e.pos, 4.5, (x) => { this.tick(x, r.D * 0.2, 'cut'); if (free(x)) { x.cd = Math.max(x.cd || 0, 0.8); x.pup?.poke(UP, 0.4); } }, e); } break;
      case 'bubble': r.pop = (r.pop || 0) + 1; break;
      case 'sleep': r.t = Math.max(r.t, r.T - 0.06); break;
      case 'statue': if (o.heavy) r.t = Math.max(r.t, r.T - 0.05); break;
      case 'swell': r.t += 0.12; break;
      default:
    }
  },
  // ---------- the street changes ----------
  // Lay down ground. The weapon sets the shape.
  lay(p, size, t, D, dirs) {
    const S = this.P.st, el = S.el; if (!el || !RX[el] || (G.time < (this.layT || 0) && !dirs)) return; this.layT = G.time + 0.55; const f = floor(p); if (p.y - f > 5.5) return; const o = YO(p, f), at = this.P.atk.clone().setY(0); if (at.lengthSq() < 0.01) at.copy(this.P.face).setY(0); at.normalize(); const sd = V(at.z, 0, -at.x), B = S.w.base, way = WAY[B[(this.lw = (this.lw || 0) + 1) % B.length]][2], L = [], at2 = (d, u, w = 0) => L.push(o.clone().addScaledVector(d, u).addScaledVector(d === at ? sd : at, w)); let r = size;
    switch (way) {
      case 'spot': L.push(o); break; case 'scatter': r *= 0.55; for (let i = 0; i < 4; i++) L.push(o.clone().add(a.set(rand(-4, 4), 0, rand(-4, 4)))); break;
      case 'strip': r *= 0.62; for (const u of [-1.5, -0.5, 0.5, 1.5]) at2(sd, u * r * 1.5); break; case 'ring': { r *= 0.6; const h = this.P.pos; for (let i = 0; i < 5; i++) { const g = (i / 5) * 6.283; L.push(V(h.x + Math.cos(g) * 5, o.y, h.z + Math.sin(g) * 5)); } break; }
      case 'crater': r *= 1.5; L.push(o); break; case 'trail': r *= 0.6; for (let i = 0; i < 4; i++) at2(at, -i * r * 1.4, Math.sin(i * 1.4) * 1.3); break; case 'row': r *= 0.62; for (let i = 0; i < 4; i++) at2(at, i * r * 1.6); break;
    } this.patch(el, L, r, t, D);
  },
  patch(el, L, r, t, D) {
    const k = [...new Set(partsOf(el))], S = []; if (!RX[el]) return null; r *= 1 + 0.04 * this.P.st.te; for (const p of L.slice(0, G.low ? 3 : 5)) { const y = G.city.floor(p.x, p.z, p.y + 1.5); if (Math.abs(y - p.y) > 2.5) continue; S.push(this.spot(el, V(p.x, y, p.z), r, t)); } if (!S.length) return null;
    for (const g of this.lands) if (g.el === el && g.S.length < 6 && g.S[0].p.distanceTo(S[0].p) < r * 0.9) { g.t = Math.max(g.t, t * 0.8); for (const s of S) if (s.pr) { s.pr.hold = false; s.pr.d = 0.4; } return g; }
    const g = { el, k, S, t, T: t, D, q: 0, n: 0, hit: new Map(), gen: 0 }; this.lands.push(g); const mx = G.low ? 5 : 9; while (this.lands.length > mx) this.lift(this.lands.shift()); for (const s of S) this.grow(g, s, 1); return g;
  },
  spot(el, p, r, t) { const pr = G.fx.land.put(p, UP, el, r, 1.1, 0.8); pr.hold = true; return { p, r, r0: r, pr, t }; },
  lift(g) { for (const s of g.S) if (s.pr && s.pr.own === s) { s.pr.hold = false; s.pr.d = 1.1; } },
  // Things that rise out of it.
  grow(g, s, big) {
    for (const k of g.k) { const n = { metal: 5, earth: 4, plant: 6, frost: 4, shadow: 4, time: 2, gravity: 2, poison: 2, sound: 1, water: 1, fire: 1, volt: 1, wind: 1 }[k] * (G.low ? 0.5 : 1) * (g.k.length > 1 ? 0.7 : 1) * (s.r / 2.6) * big; for (let i = 0; i < n; i++) { const u = rand(6.28), q = Math.sqrt(Math.random()) * s.r * 0.85, o = V(s.p.x + Math.cos(u) * q, s.p.y, s.p.z + Math.sin(u) * q); sprout(g.el, k, o, UP, { metal: 3, earth: 2.6, plant: 2.2, frost: 2.4, shadow: 2.8 }[k] || 0.9, Math.max(0.8, g.t), { earth: 1.5, plant: 1.5 }[k] || 1.9); } }
  },
  on(g, e) { for (const s of g.S) if (Math.hypot(e.pos.x - s.p.x, e.pos.z - s.p.z) < s.r + (e.rad || 0.5) * 0.5 && Math.abs(e.pos.y - (e.h || 1) - s.p.y) < 3) return s; return null; },
  landing(dt) {
    const P = this.P, E = G.fx.el, S0 = P.st; for (let i = this.lands.length - 1; i >= 0; i--) {
      const g = this.lands[i]; g.t -= dt; if (g.t <= 0) { this.lift(g); this.lands.splice(i, 1); continue; } g.q -= dt; const tick = g.q <= 0; if (tick) { g.q = 0.25; g.n++; } const has = (k) => g.k.includes(k), k0 = g.k.length > 1 ? 0.7 : 1, fade = Math.min(1, g.t);
      for (const s of g.S) { s.pr.own ??= s; if (s.pr.own === s) { if (has('plant') && s.r < s.r0 * 1.35) { s.r += dt * 0.3; s.pr.m.scale.setScalar(s.r); s.pr.u.R.value = s.r; } } }
      if (Math.random() < dt * (G.low ? 7 : 13) * fade) { const s = pick(g.S), k = pick(g.k), u = rand(6.28), q = Math.sqrt(Math.random()) * s.r, o = V(s.p.x + Math.cos(u) * q, s.p.y + 0.1, s.p.z + Math.sin(u) * q); if (k === 'fire') E.puff(o, b.set(rand(-1, 1), rand(3, 6), rand(-1, 1)), rand(1, 1.8), 0.55, HOT.char, 0.55, HOT.fire, 1.2); else if (!['metal', 'earth', 'plant', 'frost'].includes(k)) this.bit(k, o, V(0, 2, 0), 0.8); else if (k === 'plant') sprout(g.el, k, o, UP, 1.7, g.t, 1.4); }
      if (!tick) { if (has('gravity') || has('metal') || has('earth')) for (const e of G.enemies) { if (!e.alive || e.hidden || !free(e)) continue; const s = this.on(g, e); if (!s) continue; a.subVectors(e.pos, s.p).setY(0); const l = a.length() || 1; if (has('gravity')) e.vel.addScaledVector(a, (-22 * dt) / l); else if (e.state !== 'hurt' && !e.rx) { e.vel.addScaledVector(a, (90 * dt) / l); } } continue; }
      // fire creeps outward
      if (has('fire') && g.n % 5 === 0 && g.S.length < (G.low ? 3 : 6) && g.gen < 4) { const s = pick(g.S), u = rand(6.28), o = V(s.p.x + Math.cos(u) * s.r * 1.3, s.p.y, s.p.z + Math.sin(u) * s.r * 1.3), y = G.city.floor(o.x, o.z, s.p.y + 1); if (Math.abs(y - s.p.y) < 0.6) { g.gen++; o.y = y; const n = this.spot(g.el, o, s.r * 0.85, g.t); g.S.push(n); this.grow(g, n, 0.6); } }
      if (has('sound') && g.n % 3 === 0) for (const s of g.S.slice(0, 2)) G.fx.ring(YO(s.p, s.p.y + 0.15), s.r * 1.25, HOT.sound, 0.3);
      let last = null, m = 0; const D = g.D * k0; for (const e of G.enemies.slice()) {
        if (!e.alive || e.hidden || e.type === 'core' || (e.mite && ++m > 20)) continue; const s = this.on(g, e); if (!s) continue; const h = g.hit.get(e) || 0, fresh = h < G.time, f = free(e), fell = e.state === 'hurt' && (e.vel.y < -7 || hlen(e.vel) > 9 || e.spiked); if (fresh) g.hit.set(e, G.time + 1.1); if (e.mite) { if (fresh) this.hurt(e, D * 0.5); continue; }
        for (const k of g.k) { if (!e.alive) break; switch (k) {
          case 'fire': if (!(e.burn > 1)) { e.burn = 2.2; e.burnD = S0.dmg * 0.18; } break;
          case 'volt': if (fresh) { E.arc(a.set(s.p.x, s.p.y + 0.2, s.p.z), e.pos, HOT.volt, { w: 0.12, life: 0.16, fork: 1 }); if (last) E.arc(last.pos, e.pos, HOT.volt, { w: 0.1, life: 0.16, fork: 0 }); e.shock?.(0.3); this.tick(e, D * 0.3, 'cut'); } break;
          case 'frost': e.chill = Math.max(e.chill || 0, 0.5); if (f && fresh && e.icyT > G.time) e.freeze?.(0.8); if (fresh) e.icyT = G.time + 1.6; break;
          case 'water': e.wet = G.time + 2; if (f && fresh && e.state !== 'hurt' && hlen(e.vel) > 5) { e.vel.multiplyScalar(1.5); e.state = 'hurt'; e.stun = 0.5; e.tum = 1; E.splash(e.pos, 5, 7); } break;
          case 'wind': if (f && fresh) { e.state = 'hurt'; e.stun = 0.8; e.jug = 0.5; e.vel.y = 18; E.gust(e.pos.clone(), 2.2, HOT.wind, 0.8, 2); } break;
          case 'metal': if (fell && fresh) { this.impale(e, s, D, 'metal'); } else if (fresh) { e.frail = G.time + 1.5; this.tick(e, D * 0.2, 'cut'); } break;
          case 'earth': if (fell && fresh) { this.impale(e, s, D, 'earth'); g.t -= 0.5; } else { e.sl = 0.7; e.slT = G.time + 0.4; } break;
          case 'plant': if (fell && fresh) { this.impale(e, s, D, 'plant'); this.root(e, 0.7); } else { this.tick(e, D * 0.09, 'cut'); e.sl = 0.65; e.slT = G.time + 0.4; } break;
          case 'gravity': e.sl = 0.5; e.slT = G.time + 0.4; if (f && e.vel.y > -20 && e.state === 'hurt') e.vel.y -= 12; if (fresh) this.tick(e, D * 0.2, 'cut'); break;
          case 'sound': if (g.n % 3 === 0) { a.subVectors(e.pos, s.p).setY(0).normalize(); if (f) e.vel.addScaledVector(a, 9); this.tick(e, D * 0.18, 'cut'); e.pup?.poke(UP, 0.4); } break;
          case 'shadow': e.sl = 0.38; e.slT = G.time + 0.5; e.cd = Math.max(e.cd || 0, 0.7); if (fresh) this.tick(e, D * 0.15, 'cut'); break;
          case 'time': e.sl = 0.25; e.slT = G.time + 0.4; break;
          case 'poison': this.venom(e, 0.7); break;
        } } last = e; if (fresh && e.alive && f && g.k.length > 1 && Math.random() < 0.25) this.react(e, g.el, g.D * 0.7);
      }
      // she can ride the draught
      if (has('wind') && P.state === 'air' && P.heldJ && P.vel.y < 14 && this.on(g, P)) { P.vel.y = 24; E.gust(P.pos.clone(), 2.4, HOT.wind, 0.8, 2); G.snd.play('whoosh'); }
    }
  },
  // Thrown or dropped onto something sharp or hard.
  impale(e, s, D, k) {
    const E = G.fx.el, p = YO(e.pos, s.p.y); if (k === 'metal') { for (let i = 0; i < 3; i++) E.crystal(a.set(p.x + rand(-0.6, 0.6), p.y - 0.3, p.z + rand(-0.6, 0.6)).clone(), b.set(rand(-0.3, 0.3), 1, rand(-0.3, 0.3)), rand(2, 3), 1.1, null, 'steel'); e.frail = G.time + 3.5; E.chunks(p, 4, 12, STEEL, 1, 0.3, 'spike'); } else if (k === 'earth') { E.chunks(p, 9, 13, ROCK, 1.2, 0.5); E.dust(p, 3); } else { for (let i = 0; i < 4; i++) E.thorn(a.set(p.x + rand(-0.8, 0.8), p.y - 0.2, p.z + rand(-0.8, 0.8)).clone(), b.set(rand(-0.4, 0.4), 1, rand(-0.4, 0.4)), rand(1.5, 2.5), 1.4); E.leaves(p, 5, 7); }
    this.hurt(e, D * 1.05, { up: k === 'earth' ? 9 : 4, knock: 2, heavy: k !== 'plant' }); if (free(e) && k !== 'plant') e.stun = Math.max(e.stun, 0.9); G.fx.goo(e.pos, e.gooC, 6, 10, UP, 0.24); G.shake = Math.max(G.shake, 0.25); G.snd.play('big', 1.2);
  },
  // Thrown against a building: the wall is marked too.
  wallMark(e, nx, nz) {
    const el = this.P.st.el; if (!el) return; const n = V(nx, 0, nz), p = e.pos.clone().addScaledVector(n, -(e.r || 0.7)), k = [...new Set(partsOf(el))], pr = G.fx.land.put(p, n, el, 2.6, 3.4, 0.85); void pr; for (let i = 0; i < (G.low ? 3 : 6); i++) { a.set(nz, 0, -nx); sprout(el, pick(k), p.clone().addScaledVector(a, rand(-1.6, 1.6)).add(b.set(0, rand(-1.4, 1.4), 0)), n, 1.4, 2.6); }
    if (k.includes('plant')) for (let i = 1; i < 5; i++) this.after(i * 0.18, () => sprout(el, 'plant', p.clone().add(b.set(rand(-0.6, 0.6) * nz, i * 1.1, rand(-0.6, 0.6) * nx)), n, 1.5, 2.4)); if (k.includes('fire')) { e.burn = 2.4; e.burnD = this.P.st.dmg * 0.2; } if (k.includes('metal') && e.alive && free(e) && !e.rx) this.root(e, 0.6);
  },
};
void clamp; void ELEMENTS;
