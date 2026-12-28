// Which shape the hero takes for each action, and what colour runs through it.
import { V, G, clamp, damp, hlen, smooth } from './util.js';
import { limbOf } from './puppets.js';

const a = V(), b = V(), b2 = V(), UPV = V(0, 1, 0), IDX = { 3: 0, 6: 1, 9: 2, 12: 3 };
export function shape(P, g, dt) {
  const S = P.state, v = P.vel, sp = v.length(), hs = hlen(v), t = P.t, T = G.time, p = P.pup, st = P.st; if (sp > 3) g.dir.lerp(a.copy(v).multiplyScalar(1 / sp), 1 - Math.exp(-14 * dt)).normalize(); else g.dir.lerp(P.face, 1 - Math.exp(-5 * dt)).normalize();
  const brawl = clamp(P.engage * 3, 0, 1), ln = P.pos; g.want(20);
  // in a fight he bulks up: broad, square, planted
  const bulk = (k = 1) => { g.set('tor', 0.92 * k).set('hv', 0.62 * k).set('hv', 0.38 * k, 2).set('hv', 0.38 * k, 3); if (!st.armed) g.set('fi', 0.14 * k, 0).set('fi', 0.14 * k, 1); };
  // undulation: her whole spine snakes while she travels
  const und = S === 'ground' || S === 'wall' ? clamp(sp / 16, 0, 1.25) : S === 'swing' ? 0.9 : S === 'air' ? clamp(sp / 30, 0.25, 1) : S === 'grind' ? 0.8 : 0; g.und = damp(g.und, sp < 3 && S === 'ground' ? 0.28 : und, 9, dt); g.uph = S === 'ground' || S === 'wall' ? (sp < 3 ? T * 2.2 : p.phase) : T * 6.5; if ((S === 'ground' || S === 'wall') && sp > 3) { const q = clamp(sp / 18, 0, 1.2); g.tq[1] += Math.sin(p.phase) * q * 95 * dt; g.tq[3] -= Math.sin(p.phase) * q * 80 * dt; }
  switch (S) {
    case 'ground': case 'wall': {
      if (brawl > 0.05 && hs < 9) { bulk(0.35 * brawl); break; }
      if (sp < 3.5) { for (let i = 0; i < 4; i++) g.set('hv', 0.3 * Math.sin(T * 1.5 + i * 2.1) - 0.06, i); g.set('tor', 0.12 * Math.sin(T * 1.1)).set('ex', 0.12 + 0.1 * Math.sin(T * 0.9), 2).set('ex', 0.12 - 0.1 * Math.sin(T * 0.9), 3); g.set('melt', 0.2).set('ex', 0.1 * Math.sin(T * 1.3), 0).set('ex', 0.1 * Math.sin(T * 1.3 + 2), 1).set('amp', 0.12); break; }
      // the weight pours into whichever leg is down
      const f = p.phase, q = clamp(sp / 18, 0, 1.2); g.k = 26; g.set('hv', q * (0.2 * Math.max(0, -Math.cos(f)) - 0.1), 2).set('hv', q * (0.2 * Math.max(0, Math.cos(f)) - 0.1), 3).set('ex', 0.22 * q * Math.max(0, Math.sin(f)), 2).set('ex', 0.22 * q * Math.max(0, -Math.sin(f)), 3).set('ex', 0.25 * q, 0).set('ex', 0.25 * q, 1).set('ga', 0.42 * q, 0).set('ga', 0.42 * q, 1).set('thin', 0.38 * q).set('melt', 0.4); break;
    }
    case 'swing': { const s = P.lastSide > 0 ? 0 : 1; g.set('thin', 0.62).set('ex', 0.55).set('ga', 0.35, 2).set('ga', 0.55, 3).set('ga', 0.15, 1 - s).set('web', 0.25).set('tor', -0.15).reach(s, P.sw.vis); break; }
    case 'grind': g.set('hv', 0.3, 2).set('hv', 0.3, 3).set('ex', 0.35, 0).set('ex', 0.35, 1).set('web', 0.35).set('thin', 0.2); break;
    case 'dashing': { // one arm shoots ahead, takes hold, and the rest is dragged after it
      const u = clamp(t / 0.19, 0, 1), i = P.dashSide ? 0 : 1; g.k = 48; g.set('thin', 1).set('ga', 1).set('melt', 1).set('tor', -0.3); a.copy(ln).addScaledVector(P.dashD, 5.2 * (1 - u * u) + 1.1); if (P.guide?.alive && a.distanceTo(P.guide.pos) > 0) { const D = P.guide.pos.distanceTo(ln); if (D < 7) a.copy(P.guide.pos); } g.reach(i, a); break;
    }
    case 'blitz': g.k = 50; g.set('thin', 0.9).set('ga', 1).set('melt', 1); break;
    case 'zip': { g.k = 46; g.set('thin', 0.85).set('ga', 0.9).set('melt', 0.8); const q = P.target; if (q?.alive) { b.subVectors(q.pos, ln); const D = b.length() || 1; g.reach(P.zk ? 0 : 1, a.copy(ln).addScaledVector(b, Math.max(0.2, 1 - (q.rad || 0.7) / D)), clamp(t * 14, 0, 1)); } break; }
    case 'pull': g.k = 40; g.set('thin', 0.85).set('ga', 0.8).set('melt', 0.7); if (t < 0.26) { if (P.cr) g.reach(P.cr.s > 0 ? 0 : 1, P.pA[0]); else g.reach(0, P.pA[0]).reach(1, P.pA[1]); } break;
    case 'dodging': { const u = clamp(t / 0.44, 0, 1); g.k = 40; g.set('coil', u < 0.72 ? 1 : 0).set('thin', 0.55).set('melt', 1).set('amp', 0.5 * (1 - u)); break; }
    case 'slam': // both arms fuse into one square hammer, and the rest streams up behind it
      g.k = 36; g.set('hv', 0.8, 0).set('hv', 0.8, 1).set('fi', 0.36, 0).set('ga', 0.8, 2).set('ga', 0.8, 3).set('ex', 0.3, 2).set('ex', 0.3, 3).set('thin', 0.3).set('melt', 1).set('tor', 0.75).set('web', 0.7); a.copy(ln).addScaledVector(b.copy(v).normalize(), 1.3).addScaledVector(P.face, 0.25); g.reach(0, a).reach(1, a); break;
    case 'strike': case 'swipe': {
      const m = S === 'strike' ? P.move : P.swipeM, u = S === 'strike' ? t / P.dur : t / 0.24, i = IDX[(m.limb ??= limbOf(m))] ?? 1, big = S === 'strike' && (P.fin || P.kind !== 'hit'), q = P.target; bulk(u < 0.62 ? 1 : 0.22); g.k = u < 0.62 ? 46 : 26; if (P.airS) g.set('ga', 0.25, 2).set('ga', 0.25, 3);
      const lim = [i]; if (m.arc === 'down') lim.push(i ^ 1); if (st.armed) lim[0] = lim[0] > 1 ? lim[0] : 1;
      if (S !== P.lastS || t < P.lastT) { P.beat = 0; } const fk = st.w.fist || 1, lsh = st.w.lash; if (P.beat === 0 && u > 0.02) { P.beat = 1; g.whip(b.copy(P.atk).multiplyScalar(-1).addScaledVector(b2.set(P.atk.z, 0, -P.atk.x), (P.ws2 = -(P.ws2 || 1)) * 0.6), big ? 0.75 : 0.5, 0.75 * P.ws2); } if (P.beat === 1 && u > 0.2) { P.beat = 2; const sd = i === 0 || i === 2 ? 1 : -1; g.whip(b.copy(P.atk).addScaledVector(UPV, m.arc === 'up' ? 0.9 : m.arc === 'down' ? -0.8 : 0.15), big ? 1.7 : 1.15, -(big ? 1.7 : 1.25) * sd, i); } if (P.beat === 2 && u > 0.6) { P.beat = 3; g.whip(b.copy(P.atk).multiplyScalar(-0.8), big ? 0.9 : 0.55, 0.4 * P.ws2); }
      if (u < 0.2) { for (const l of lim) g.set('hv', 0.95, l).set('ex', -0.25, l).set('fi', st.armed && l < 2 ? 0 : 0.17 * fk, l); g.set('tor', 1.15); } // mass gathers
      else if (u < 0.66) { const w = smooth((u - 0.18) / 0.16) * (1 - smooth((u - 0.46) / 0.2)); for (const l of lim) { const bl = st.armed && l < 2; g.set('hv', bl ? 0.8 : 0.85, l).set('ex', bl ? 0.65 : 0.4, l).set('fi', bl ? 0 : (big ? 0.36 : 0.26) * fk, l); if (lsh && q) { for (const y of [0, 1]) { const g2 = (y ? 1 : -1) * (1.5 - smooth(u / 0.36) * 1.5 + Math.max(0, u - 0.36) * 2.4); b.subVectors(q.pos, ln); a.set(b.x * Math.cos(g2) - b.z * Math.sin(g2), b.y, b.z * Math.cos(g2) + b.x * Math.sin(g2)).add(ln); g.set('fi', 0, y); g.set('hv', 0.1, y); g.reach(y, a, w); } } else if (q && !bl && S === 'strike') { b.subVectors(q.pos, ln); const D = b.length() || 1; a.copy(ln).addScaledVector(b, Math.max(0.35, (D - (q.rad || 0.7) * 0.55) / D)); if (l > 1) a.y -= 0.15; g.reach(l, a, w); } } g.set('tor', 0.85).set('melt', 0.25); } // and is thrown
      break;
    }
    case 'power': {
      const w = P.pw, q = w?.t; if (!w) break; bulk(1); g.k = 44; const at = (i, k) => { if (q?.alive) { b.subVectors(q.pos, ln); const D = b.length() || 1; g.reach(i, a.copy(ln).addScaledVector(b, Math.max(0.4, 1 - (q.rad || 0.7) * 0.5 / D)), k); } };
      switch (w.k === 'focus' ? 'rush' : w.k) {
        case 'rush': { const i = w.n % 2; g.k = 80; if (w.n > 10) { g.set('hv', 1.2, 1).set('fi', 0.46, 1).set('ex', 1.4, 1); at(1, 1); } else { g.set('fi', 0.27, i).set('ex', 0.9, i).set('ex', -0.3, 1 - i).set('hv', 0.95, i); at(i, 0.95); } break; }
        case 'pulse': case 'lash': // dead still, wound into a bead, then every limb fires out at once and cracks back
          if (t < 0.2) { g.want(44).set('ball', 1.05).set('melt', 1); g.und = 0; } else { const y = clamp((t - 0.2) / 0.34, 0, 1), R = (w.k === 'lash' ? 0.75 : 0.55) * 12 * (w.r || 1) * Math.max(0, Math.sin(Math.min(1, y * 1.35) * 3.1416)) ** 0.6 + 0.6; g.want(70).set('ex', 1.2).set('hv', 0.45).set('web', 0.8 * (1 - y)).set('melt', 0.4); for (let l = 0; l < 4; l++) { const q2 = w.a0 + l * 1.571 + y * (w.k === 'lash' ? 5 : 1.6); a.set(Math.cos(q2) * R, l < 2 ? 0.35 : -0.2, Math.sin(q2) * R).add(ln); if (y < 0.85) g.reach(l, a, 1); } if (!w.bang) { w.bang = 1; g.whip(b.set(0, 1, 0), 2.2, 2.4); for (const Q of g.tails) Q.forEach((e, k) => e.o.addScaledVector(b2.subVectors(ln, e.p).setY(-0.2).normalize(), 0.35 * k)); } } break;
        case 'flurry': g.want(60).set('thin', 0.7).set('ex', 0.5, 0).set('ex', 0.5, 1).set('ga', 0.7, 2).set('ga', 0.7, 3).set('melt', 0.7); break;
        case 'storm': case 'cyclone': g.want(40).set('hv', 0.4).set('web', 0.5).set('melt', 0.6).set('ex', 0.6, 2).set('ex', 0.6, 3); for (const l of [0, 1]) { const q2 = -t * 27 + l * 3.1416, R = (w.k === 'cyclone' ? 5.2 : 3) * (0.7 + 0.3 * Math.sin(t * 9)); g.reach(l, a.set(Math.sin(q2) * R, 0.3 * Math.sin(t * 13 + l * 3), Math.cos(q2) * R).add(ln)); } g.tq[1] += 60 * dt; break;
        case 'lance': g.set('ex', t < 0.19 ? -0.3 : 1.3, 1).set('hv', 0.9, 1).set('thin', 0.4); break;
        case 'joust': g.set('ex', t < 0.17 ? -0.3 : 1.1, 1).set('hv', 0.9, 1).set('thin', 0.5).set('melt', 0.4); break;
        case 'volley': g.set('hv', 0.9, 1).set('ex', (t % 0.17) < 0.08 ? -0.2 : 1, 1); break;
        case 'crest': g.set('ex', t < 0.17 ? -0.2 : 0.9, 1).set('hv', 0.9, 1); break;
        case 'verdict': g.set('hv', 0.8, 1).set('thin', 0.3).set('ex', t < 0.62 ? -0.2 : 1.1, 1).set('web', 0.4); break;
        case 'throw': g.set('hv', 0.9, 1).set('ex', t < 0.15 ? -0.3 : t < 0.3 ? 1.5 : 0.5, 1); if (t > 0.6 && w.p) g.reach(1, a.copy(w.p).sub(ln).clampLength(0, 5).add(ln), 0.8); break;
        case 'reel': g.set('hv', 0.7, 0).set('hv', 0.7, 1); if (w.L?.length && t < 0.44) for (const l of [0, 1]) { const q2 = w.L[l % w.L.length]; if (!st.armed || l === 0) g.reach(l, q2.pos, 1); } break;
        case 'quake': g.set('hv', 1.1, 0).set('hv', 1.1, 1).set('fi', st.armed ? 0.12 : 0.36, 0).set('fi', st.armed ? 0.12 : 0.36, 1).set('ex', 0.5, 0).set('ex', 0.5, 1).set('ga', 0.6, 2).set('ga', 0.6, 3); break;
      } break;
    }
    default: {
      if (P.hurtT > 0) { g.k = 34; g.set('ball', 0.45).set('amp', 0.9).set('melt', 0.8); break; }
      if (P.glide) { g.k = 16; g.set('web', 1).set('ex', 0.55, 0).set('ex', 0.55, 1).set('ex', 0.25, 2).set('ex', 0.25, 3).set('tor', -0.2).set('thin', 0.3).set('melt', 0.8); break; }
      const up = clamp(v.y / 24, 0, 1), dn = clamp((-v.y - 14) / 28, 0, 1), tr = p.trick ? 1 : 0; g.k = 17; g.set('thin', 0.25 + 0.4 * up + 0.4 * dn).set('ex', 0.18 + 0.2 * tr).set('web', 0.5 * (1 - up) * (1 - dn) + 0.12).set('ga', 0.35 * up + 0.5 * dn, 2).set('ga', 0.45 * up + 0.5 * dn, 3).set('ga', 0.6 * dn, 0).set('ga', 0.6 * dn, 1).set('melt', 0.5); if (brawl > 0.05) g.set('tor', 0.5 * brawl).set('hv', 0.35 * brawl);
    }
  }
  if (P.chg && P.chg.t > 0.12) { const u = clamp((P.chg.t - 0.15) / 0.8, 0, 1); g.k = Math.max(g.k, 26); g.set('hv', 0.5 + 0.7 * u, 0).set('hv', 0.5 + 0.7 * u, 1).set('fi', 0.1 + 0.12 * u, 0).set('fi', 0.1 + 0.12 * u, 1).set('amp', 0.25 + 0.5 * u).set('tor', 0.4 + 0.5 * u); }
  { const f = (st.fire || st.volt) && (S === 'dashing' || S === 'blitz') ? 0.22 : 1; p.fade = damp(p.fade, f, f < 1 ? 40 : 16, dt); } p.pw = damp(p.pw || 0, S === 'power' || P.chg ? 1 : S === 'strike' || S === 'dashing' || S === 'slam' ? 0.55 : 0, 12, dt); if (S === 'dashing' && P.lastS !== 'dashing') P.dashSide = !P.dashSide; if (S !== P.lastS) { const w = { dashing: 1.5, pull: 1.6, blitz: 1.3, zip: 1.1, dodging: 1.2, slam: 1.3, swing: 1.0, grind: 0.8, wall: 0.8, power: 1 }[S]; if (w) g.whip(b.copy(v).normalize().addScaledVector(UPV, S === 'slam' ? 0.6 : 0.1), w, (Math.random() < 0.5 ? 1 : -1) * w * 0.8); else if (S === 'air') g.whip(b.set(0, Math.sign(v.y || 1), 0).addScaledVector(P.face, 0.4), P.lastS === 'swing' ? 1.4 : 1, (Math.random() - 0.5) * 2); else if (S === 'ground' && P.air > 0.25) g.whip(b.set(0, -1, 0).addScaledVector(P.face, 0.3), clamp(0.6 + P.air, 0.6, 1.8), (Math.random() - 0.5)); if (['dashing', 'dodging', 'pull', 'blitz'].includes(S) || (P.lastS === 'slam' && S === 'air') || (S === 'ground' && P.air > 0.6)) G.fx.goo(P.pos, DROP(p.look), S === 'dodging' || P.lastS === 'slam' ? 9 : 5, 9, a.copy(g.dir).multiplyScalar(-0.5), 0.2); if (P.lastS === 'slam' && S === 'air') { g.kick('ball', 14); g.kick('amp', 22); } if (S === 'ground' && P.air > 0.6) { g.kick('ball', 5); g.kick('amp', 9); } P.lastS = S; } P.lastT = t;
  if (P.hurtT > 0.27) g.whip(b.copy(v).normalize(), 0.5, Math.random() - 0.5); if (S === 'power' && P.pw && P.pw.n !== P.lastN) { P.lastN = P.pw.n; if (!['pulse', 'lash'].includes(P.pw.k)) g.whip(P.atk, ['rush', 'flurry', 'storm'].includes(P.pw.k) ? 0.8 : 1.7, (P.pw.n % 2 ? 1 : -1) * 1.2, P.pw.n % 2); }
}
// Colours: body, tips, light inside, and how much of each element shows on the skin.
const SOL = [0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0];
const PAL = { poison: [[0.05, 0.08, 0.01], [0.26, 0.4, 0.03], [0.8, 1, 0.14]], gravity: [[0.03, 0.01, 0.1], [0.2, 0.07, 0.42], [0.62, 0.36, 1]], sound: [[0.26, 0.02, 0.12], [0.8, 0.16, 0.3], [1, 0.4, 0.5]], shadow: [[0.02, 0.008, 0.04], [0.09, 0.02, 0.16], [0.72, 0.26, 1]], time: [[0.24, 0.13, 0.05], [0.66, 0.44, 0.2], [1, 0.78, 0.42]], plant: [[0.03, 0.16, 0.05], [0.2, 0.5, 0.1], [0.55, 1, 0.3]], wind: [[0.02, 0.2, 0.2], [0.3, 0.62, 0.52], [0.5, 1, 0.82]], water: [[0, 0.09, 0.34], [0.02, 0.3, 0.72], [0.18, 0.66, 1]], metal: [[0.16, 0.18, 0.24], [0.42, 0.47, 0.58], [0.7, 0.84, 1]], earth: [[0.16, 0.08, 0.04], [0.36, 0.2, 0.09], [1, 0.6, 0.2]], plasma: [[0.2, 0.02, 0.22], [0.75, 0.06, 0.5], [1, 0.3, 0.85]], steam: [[0.2, 0.1, 0.12], [0.8, 0.42, 0.34], [1, 0.72, 0.58]], glass: [[0.06, 0.1, 0.42], [0.45, 0.5, 1], [0.7, 0.8, 1]], none: [[0.0, 0.17, 0.4], [0.36, 0.02, 0.62], [0.1, 0.85, 0.95]], fire: [[0.16, 0.03, 0.05], [0.42, 0.07, 0.02], [1, 0.4, 0.08]], volt: [[0.02, 0.05, 0.36], [0.1, 0.12, 0.85], [0.28, 0.5, 1]], frost: [[0.05, 0.24, 0.42], [0.42, 0.75, 0.95], [0.62, 0.97, 1]], gold: [[0.3, 0.1, 0.02], [0.8, 0.35, 0.05], [1, 0.74, 0.2]] };
export function SKIN(P, p, dt) {
  const s = P.st, L = p.look, k = P.driveT > 0 && !P.asc ? 'gold' : s.el || 'none', Q = PAL[k] || (PAL[k] = [0, 1, 2].map((u) => [0, 1, 2].map((j) => (PAL[s.els[u === 1 ? 1 : 0]][u][j] + PAL[s.els[u === 1 ? 1 : (u === 2 ? 1 : 0)]][u][j]) / 2))), n = P.skinned ? 1 - Math.exp(-7 * dt) : 1; P.skinned = true; ['uDeep', 'uTip', 'uGlow'].forEach((u, i) => { for (let j = 0; j < 3; j++) L[u][j] += (Q[i][j] - L[u][j]) * n; }); const E = [s.fire, s.volt, s.frost, s.plant, s.wind, s.water, s.metal, s.earth, s.gravity, s.sound, s.shadow, s.time, s.poison]; for (let j = 0; j < 13; j++) L.el[j] += ((E[j] ? P.asc ? 1 : (SOL[j] ? 0.8 + 0.05 * Math.min(4, s.te) : 0.42 + 0.1 * Math.min(6, s.te)) * (SOL[j] && s.els.length > 1 ? 0.72 : 1) : 0) * (s.el === 'steam' && j === 2 ? 0.45 : 1) - L.el[j]) * n;
}
const DROP = (L) => [L.uGlow[0] * 0.55 + L.uDeep[0], L.uGlow[1] * 0.55 + L.uDeep[1], L.uGlow[2] * 0.55 + L.uDeep[2], 0.12];
