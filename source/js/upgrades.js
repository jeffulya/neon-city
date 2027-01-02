import { G } from './util.js';
import { FORM, TAIL, MASTER } from './tricks3.js';
import { SIGN } from './signs.js';
import { HIT, BLEND, blends } from './lances.js';
import { match, NAT } from './natures.js';
import { rxText } from './react.js';
import { WEAPONS, POWER, ELEMENTS, PURE, BASES, fuseWeapon, fuseElement, sigs, heftOf, moveOf, feelOf } from './arms.js';
export { WEAPONS, POWER, ELEMENTS };
// Weapons, upgrades, and how they add up into the hero's numbers.
// kind: fight, move, body, element, weapon. max = how many times it can be taken.
export const UPGRADES = {
  power:   { name: 'Heavy hands', kind: 'fight', max: 6, text: 'Every hit does 20% more damage.' },
  speed:   { name: 'Fast hands', kind: 'fight', max: 5, text: 'Attack 13% faster.' },
  combo:   { name: 'Longer combo', kind: 'fight', max: 4, text: 'One more hit in every combo, and a stronger finisher.' },
  reach:   { name: 'Long launch', kind: 'fight', max: 3, text: 'Launch at enemies from 25% farther away.' },
  cleave:  { name: 'Wide arc', kind: 'fight', max: 3, text: 'Each hit also strikes enemies standing close by.' },
  wave:    { name: 'Third-hit wave', kind: 'fight', max: 3, text: 'Every 3rd hit of a combo throws an energy blade.' },
  burst:   { name: 'Finisher blast', kind: 'fight', max: 3, text: 'Combo finishers explode and hit everything around you.' },
  crit:    { name: 'Weak spots', kind: 'fight', max: 4, text: '10% more chance to land a critical hit for double damage.' },
  slam:    { name: 'Meteor slam', kind: 'fight', max: 3, text: 'Slams hit a 35% bigger area and do 40% more damage.' },
  after:   { name: 'Aftershock', kind: 'fight', max: 3, text: 'When a slam lands, the ground around it explodes a moment later.' },
  focus:   { name: 'Sharper focus', kind: 'power', max: 4, text: 'Your focused power does 35% more damage.' },
  area:    { name: 'Bigger blast', kind: 'power', max: 4, text: 'Your area power reaches 20% farther and does 25% more damage.' },
  cool:    { name: 'Quick charge', kind: 'power', max: 4, text: 'Powers recharge 16% faster and charge up quicker.' },
  echo:    { name: 'Echo', kind: 'power', max: 2, text: 'Every power sets off a second explosion where it landed.' },
  ram:     { name: 'Ram dash', kind: 'move', max: 3, text: 'Dashing through enemies hurts them and knocks them aside.' },
  swift:   { name: 'Quick feet', kind: 'move', max: 5, text: 'Run, wall-run and swing 8% faster.' },
  lines:   { name: 'More cable', kind: 'move', max: 4, text: 'Two more swings before you need to touch down or land a hit.' },
  dash:    { name: 'Extra dash', kind: 'move', max: 3, text: 'One more dash, and dashes recharge faster.' },
  hop:     { name: 'Air jump', kind: 'move', max: 2, text: 'One more jump in mid-air.' },
  sling:   { name: 'Slingshot', kind: 'move', max: 3, text: 'After a perfect release, your next hit does 60% more damage.' },
  vital:   { name: 'Tougher', kind: 'body', max: 5, text: '25 more health, and heal 25 now.' },
  guard:   { name: 'Armor', kind: 'body', max: 5, text: 'Take 13% less damage.' },
  leech:   { name: 'Second wind', kind: 'body', max: 3, text: 'Knocking out an enemy heals 2 health.' },
  counter: { name: 'Perfect counter', kind: 'body', max: 2, text: 'A perfect dodge blasts everything near you.' },
  drive:   { name: 'Overdrive', kind: 'body', max: 3, text: 'Overdrive fills 30% faster and lasts 1.5 seconds longer.' },
};
export const KIND_COLOR = { fight: '#ff5a6e', move: '#5ff2ff', body: '#5dff9b', element: '#ffa14a', weapon: '#c79bff', power: '#ffe05a' };
export const KIND_NAME = { fight: 'Attack', move: 'Movement', body: 'Survival', element: 'Element', weapon: 'Weapon', power: 'Power' };

export const DIFF = {
  flow:   { name: 'Flow', text: 'Forgiving. Heal with every knockout, and get one second chance per run.', hurt: 0.6, tele: 1.2, hp: 1, heal: 1, lines: 2, auto: true, sky: true, score: 1, spd: 1 },
  hero:   { name: 'Hero', text: 'The intended challenge. Tap out your combos, and dodge at the last moment to nearly stop time.', hurt: 1.05, tele: 1, hp: 1.15, lines: 0, auto: false, sky: true, score: 1.5, spd: 1 },
  legend: { name: 'Legend', text: 'Full control. Time every hit yourself, and cables only grab real buildings.', hurt: 1.45, tele: 0.8, hp: 1.15, lines: 0, auto: false, sky: false, score: 2.5, spd: 1.08 },
};

// The two trunks of the tree. Each level changes how every attack behaves.
export const MASTERY = ['Your weapon grows. 16% more damage and longer reach.', 'Finishers hit a wider area, and the ending trick reaches farther.', 'Every swing lands one more quick hit.', 'Combos get one hit longer, with a bigger ending.', 'Timed powers fire a second wave.', 'Mastered. Tricks go off far more often.'];
export const ATTUNE = ['', 'Your trick reaches farther and hits harder.', 'Dashes and slams set off your trick too.', 'Timed powers set off your trick on everyone they hit.', 'Your trick happens twice.', 'Mastered. Your trick goes off constantly.'];
export const WMAX = 6, EMAX = 6, FMAX = 10;
// Each element has a level of its own. Runs saved before that keep what they had in both.
export const elLv = (r, i) => (i ? (r.elem2 ? r.levels.el2 ?? r.levels.el ?? 1 : 0) : r.elem ? r.levels.el || 1 : 0);
// Alone, an element is mastered at 6. A fused pair adds both levels together and is mastered at 10.
const pairLv = (a, b) => (!b ? a : a + b >= FMAX ? EMAX : Math.min(EMAX - 1, Math.ceil((a + b) / 2)));
export function stats(run) {
  const L = (k) => (run.levels[k] || 0) + (run.inf?.[k] || 0), w = WEAPONS[run.weapon] || WEAPONS.fists, D = DIFF[run.diff], tw = L('wp'), els = [run.elem, run.elem2].filter(Boolean), up = run.inf?.el || 0, l1 = run.elem ? elLv(run, 0) + up : 0, l2 = run.elem2 ? elLv(run, 1) + up : 0, te = pairLv(l1, l2), full = run.elem2 && l1 + l2 >= FMAX, lv = { [run.elem]: full ? Math.max(EMAX, l1) : l1, [run.elem2]: full ? Math.max(EMAX, l2) : l2 }, masters = els.filter((k) => lv[k] >= EMAX), el = els.length > 1 ? fuseElement(...els) : els[0] || null, has = (k) => (els.includes(k) ? Math.min(3, 1 + (lv[k] >> 1)) : 0);
  return {
    el, te, tw, els, lv, masters, heft: heftOf(els), mv: moveOf(els), wind: has('wind'), water: has('water'), metal: has('metal'), earth: has('earth'), gravity: has('gravity'), sound: has('sound'), shadow: has('shadow'), time: has('time'), plant: has('plant'), poison: has('poison'), len: tw * 0.8, size: 1 + 0.085 * tw, pw: w.pw.map((id) => ({ id, ...POWER[id], cd: POWER[id].cd * 0.84 ** L('cool') })), focus: 1 + 0.35 * L('focus'), area: 1 + 0.2 * L('area'), areaD: 1 + 0.25 * L('area'), chg: 1 + 0.25 * L('cool'), echo: L('echo') + (tw >= 5 ? 1 : 0), after: L('after'), ram: L('ram'),
    w, hits: w.hits, flex: w.flex, blends: blends(w), armed: !!w.look, maxHp: 100 + 25 * L('vital'), hurt: D.hurt * 0.87 ** L('guard'), beat: w.beat + (tw >= 3 ? 1 : 0), every: Math.max(2, 6 - (tw >= 6 ? 2 : tw >= 3 ? 1 : 0) - (te >= 6 ? 2 : te >= 3 ? 1 : 0)),
    run: 19.5 * moveOf(els).run * G.pace * (1 + 0.08 * L('swift')), swing: 40 * moveOf(els).swing * G.pace * (1 + 0.08 * L('swift')), lines: 4 + D.lines + 2 * L('lines'), dashes: 2 + L('dash'), dashCd: 0.95 * 0.82 ** L('dash'), hops: 2 + L('hop'),
    dmg: 11 * (1 + 0.05 * has('metal') + 0.06 * has('earth')) * w.dmg * 1.2 ** L('power') * 1.16 ** tw, spd: w.spd * 1.13 ** L('speed'), combo: 4 + L('combo') + (tw >= 4 ? 1 : 0),
    range: 13.5 * (1 + 0.25 * L('reach')) + w.reach, reach: 2.7 + w.reach + tw * 0.16, cleave: Math.max(w.cleave ? w.cleave + tw * 0.3 : tw >= 2 ? 3 : 0, L('cleave') ? 3 + 1.3 * L('cleave') : 0) + (w.cleave && L('cleave') ? L('cleave') : 0),
    wave: L('wave'), burst: L('burst'), crit: 0.05 + w.crit + (blends(w).includes('needle') ? 0.12 : 0) + 0.1 * L('crit'), slam: L('slam'), sling: L('sling'), leech: L('leech') * 2, counter: L('counter'),
    drive: 1 + 0.3 * L('drive'), driveT: 6 + 1.5 * L('drive'), fire: has('fire'), volt: has('volt'), frost: has('frost'), knock: w.knock,
  };
}
const pickN = (a, n) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).slice(0, n).map((x) => x[1]);
const elOf = (r) => (r.elem2 ? fuseElement(r.elem, r.elem2) : r.elem);
const says = (w, el) => sigs(w, el).map(([n, t]) => `<b>${n}.</b> ${t}`).join(' ');
export const kinds = (w) => { const W = WEAPONS[w], t = `${W.hits.map((h) => HIT[h].toLowerCase()).join(' and ')}, ${W.len}${W.flex ? ', flexible' : ''}`; return t[0].toUpperCase() + t.slice(1); };
const weaponCard = (r, w, tag) => ({ id: w, set: 'weapon', kind: 'weapon', tag, name: WEAPONS[w].name, text: `${WEAPONS[w].note}. <i>${kinds(w)}.</i> <b>${SIGN[w][0]}.</b> ${SIGN[w][1]}${blends(WEAPONS[w]).map((x) => ` <u>${BLEND[x][0]}: ${BLEND[x][1]}</u>`).join('')}${r.elem ? ` <b>${sigs(w, elOf(r)).map((x) => x[0]).join(' and ')}</b>` : ''}` });
// The tree. First a weapon, then an element. After that every reward shows one step on each branch:
// your weapon, your element, and a technique. At level 2 a branch can fuse.
// Elements that beat what is coming next, and fusions you have not found yet, turn up more often.
const rank = (L, n, els, nats, book) => L.map((k) => { const E = [...els, k], f = els.length ? fuseElement(els[0], k) : k; let s = Math.random(); for (const x of nats) s += match(E, x) > 1.1 ? 0.4 : 0; if (els.length && book && !book[f]) s += 0.25; return [s, k]; }).sort((x, y) => y[0] - x[0]).slice(0, n).map((x) => x[1]);
const fits = (els, nats) => { const g = nats.filter((x) => match(els, x) > 1.1), b = nats.filter((x) => match(els, x) < 0.8), nm = (l) => l.map((x) => NAT[x].name.toLowerCase()).join(' and '); return (g.length ? ` <u>Strong against ${nm(g)} enemies, next.</u>` : '') + (b.length ? ` <s>Weak against ${nm(b)} enemies, next.</s>` : ''); };
export function offer(run, n, nats = [], book = {}) {
  const L = run.levels, out = [], extra = n > 3;
  if (!run.path) return ['fists', ...pickN(BASES, n > 2 ? n - 1 : 1)].map((w) => weaponCard(run, w, 'Choose your weapon'));
  if (!run.elem) return rank(PURE, Math.min(5, Math.max(2, n)), [], nats, null).map((k) => ({ id: k, set: 'elem', kind: 'element', tag: 'Choose your element', name: ELEMENTS[k].name, color: ELEMENTS[k].color, text: `${rxText(k)} ${says(run.weapon, k)} <i>${ELEMENTS[k].feel}.</i>${fits([k], nats)}` }));
  const W = WEAPONS[run.weapon], wl = L.wp || 0, el = L.el || 1;
  if (W.base.length === 1 && wl >= 2) { const o = pickN(['fists', ...BASES].filter((x) => x !== run.weapon), 3), F = o.flatMap((x) => pickN(fuseWeapon(run.weapon, x), 1)); if (run.weapon === 'daggers' || run.weapon === 'staff') F.unshift(...pickN(['glaive', 'chucks'], 1)); for (const w of [...new Set(F)].slice(0, extra ? 2 : 1)) out.push(weaponCard(run, w, `${WEAPONS[WEAPONS[w].base[0]].name} + ${WEAPONS[WEAPONS[w].base[1]].name.toLowerCase()}`)); }
  else if (wl < WMAX) out.push({ id: 'wp', kind: 'weapon', tag: 'Weapon', name: `${W.name} ${wl + 1}`, max: WMAX, text: wl === WMAX - 1 ? `Mastered. A fourth charge level: ${W.base.map((b) => `<b>${FORM[b][2]}.</b> ${FORM[b][3]}`).join(' ')}` : MASTERY[wl] });
  if (!run.elem2 && el >= 2) for (const k of rank(PURE.filter((x) => x !== run.elem), extra ? 2 : 1, [run.elem], nats, book)) { const f = fuseElement(run.elem, k); out.push({ id: k, set: 'elem2', kind: 'element', tag: `${ELEMENTS[run.elem].name} + ${ELEMENTS[k].name}${book[f] ? '' : ', new'}`, name: ELEMENTS[f].name, color: ELEMENTS[f].color, text: `${ELEMENTS[f].text || says(run.weapon, f)} ${rxText(f)} <i>She ${feelOf([run.elem, k]).replace('faster', 'is faster').replace('quick', 'is quick').replace('slow to', 'is slow to').replace('heavy', 'is heavy').replace('evenly', 'is evenly')}. ${ELEMENTS[k].name} starts at level 1.</i>${fits([run.elem, k], nats)}` }); }
  // Each element is raised on its own.
  const A = elLv(run, 0), B = elLv(run, 1), t0 = pairLv(A, B);
  [run.elem, run.elem2].forEach((k, i) => { const v = i ? B : A, id = i ? 'el2' : 'el'; if (!k || v >= EMAX || (B && A + B >= FMAX)) return; const t1 = i ? pairLv(A, v + 1) : pairLv(v + 1, B), nm = ELEMENTS[k].name; out.push({ id, kind: 'element', tag: B ? `${ELEMENTS[elOf(run)].name}, ${A + B + 1} of ${FMAX}` : 'Element', name: `${nm} ${v + 1}`, color: ELEMENTS[k].color, max: EMAX, text: B && t1 >= EMAX ? `<b>${ELEMENTS[elOf(run)].name} mastered.</b> Overdrive turns into <b>${MASTER[run.elem][0]}</b> and <b>${MASTER[run.elem2][0]}</b>, and nothing resists you while it lasts. ${ATTUNE[EMAX - 1].replace('Mastered. ', '')}` : v === EMAX - 1 ? `Mastered. Overdrive turns into <b>${MASTER[k][0]}.</b> ${MASTER[k][1]} Nothing resists you while it lasts.${B ? '' : ` ${ATTUNE[EMAX - 1].replace('Mastered. ', '')}`}` : `${B ? `${nm} tricks hit harder and reach farther. ` : ''}${t1 > t0 && (!B || t1 > 2) ? ATTUNE[t1 - 1] : ''}`.trim() }); });
  // A fused build can trade either element for another one. That is the whole reward: the new one keeps the old one's level.
  if (run.elem2 && n > 2) { const s = Math.random() < 0.5 ? 1 : 0, keep = s ? run.elem : run.elem2, old = s ? run.elem2 : run.elem; for (const k of rank(PURE.filter((x) => x !== run.elem && x !== run.elem2), 1, [keep], nats, book)) { const f = fuseElement(keep, k); out.push({ id: k, set: 'swap', slot: s, kind: 'element', tag: `Swap ${ELEMENTS[old].name.toLowerCase()} for ${ELEMENTS[k].name.toLowerCase()}${book[f] ? '' : ', new'}`, name: ELEMENTS[f].name, color: ELEMENTS[f].color, text: `${ELEMENTS[f].text || says(run.weapon, f)} ${rxText(f)} <i>${ELEMENTS[k].name} takes over at level ${elLv(run, s)}. No level is added.</i>${fits([keep, k], nats)}` }); } }
  if (n < 3 && out.length > 1) return pickN(out, 1).concat(tech(run, 1));
  out.push(...tech(run, Math.max(1, n - out.length)));
  if (out.length < n) out.push({ id: 'mend', name: 'Full repair', kind: 'body', max: 1, text: 'Restore all of your health.' }); if (out.length < n) out.push({ id: 'bank', name: 'High roller', kind: 'fight', max: 1, text: 'Add 5,000 points to your score.' });
  return out;
}
// Techniques lean toward what you already own, so builds come together.
function tech(run, n) {
  const out = [], pool = Object.entries(UPGRADES).filter(([k, u]) => (run.levels[k] || 0) < u.max).map(([k, u]) => [k, u, run.levels[k] ? 1.9 : 1]);
  while (out.length < n && pool.length) { let r = Math.random() * pool.reduce((s, p) => s + p[2], 0), i = 0; while (i < pool.length - 1 && (r -= pool[i][2]) > 0) i++; const [k, u] = pool.splice(i, 1)[0]; if (out.some((o) => o.kind === u.kind)) continue; out.push({ id: k, ...u, tag: KIND_NAME[u.kind] }); } return out;
}
export function take(run, c) {
  if (c.id === 'mend') { run.hp = 999; return; } if (c.id === 'bank') { run.score += 5000; return; }
  if (c.set === 'weapon') { run.weapon = c.id; run.path = true; run.levels.wp ||= 1; return; }
  if (c.set === 'elem') { run.elem = c.id; run.levels.el = 1; return; } if (c.set === 'elem2') { run.elem2 = c.id; run.levels.el2 = 1; return; }
  if (c.set === 'swap') { run.levels.el2 = elLv(run, 1); if (c.slot) run.elem2 = c.id; else run.elem = c.id; return; }
  if (c.id === 'el2') { run.levels.el2 = Math.min(EMAX, elLv(run, 1) + 1); return; } if (c.id === 'el' && run.elem2) run.levels.el2 = elLv(run, 1);
  run.levels[c.id] = (run.levels[c.id] || 0) + 1; if (c.id === 'vital') run.hp += 25;
}
// Runs saved before the tree existed: keep the weapon and the strongest element.
export function upgrade(r) { if (r.v !== 2) return r; const L = r.levels, e = ['fire', 'volt', 'frost'].sort((a, b) => (L[b] || 0) - (L[a] || 0))[0]; if (L[e]) { r.elem = e; L.el = Math.min(3, L[e]); } if (r.weapon !== 'fists' || r.stage > 1) { r.path = true; L.wp = Math.min(3, 1 + (L.harder || 0)); } for (const k of ['fire', 'volt', 'frost', 'longer', 'harder']) delete L[k]; delete r.weapons; r.v = 3; return r; }
