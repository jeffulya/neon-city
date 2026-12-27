import { G } from './util.js';
// Weapons, upgrades, and how they add up into the hero's numbers.
export const WEAPONS = {
  fists:   { name: 'Fists', note: 'Balanced and quick', moves: 'fists', dmg: 1, spd: 1.08, reach: 0, cleave: 0, crit: 0, knock: 1 },
  daggers: { name: 'Twin knives', note: 'Very fast, with frequent critical hits', moves: 'blade', dmg: 0.78, spd: 1.42, reach: 0.2, cleave: 0, crit: 0.18, knock: 0.7, look: { kind: 'blade', len: 0.55, wide: 0.9, dual: true } },
  katana:  { name: 'Long sword', note: 'Wide slashes that hit whole groups', moves: 'blade', dmg: 1.2, spd: 1, reach: 1, cleave: 4.2, crit: 0.05, knock: 1, look: { kind: 'blade', len: 1.15, wide: 1 } },
  staff:   { name: 'Battle staff', note: 'Longest reach and huge knockback', moves: 'blade', dmg: 1.3, spd: 0.86, reach: 1.8, cleave: 5.2, crit: 0, knock: 1.9, look: { kind: 'staff', len: 1.2, wide: 1.3 } },
};

// Two powers per weapon: [0] hits what is in front of you, [1] hits everyone around. cd = seconds to recharge.
export const POWERS = {
  fists: [{ id: 'rush', s: 'Rush', name: 'Piston rush', cd: 7, text: 'Ten punches in a blink, then one huge straight.' }, { id: 'pulse', s: 'Pulse', name: 'Shockwave', cd: 11, text: 'A pulse that throws back everyone around you.' }],
  daggers: [{ id: 'flurry', s: 'Flurry', name: 'Flurry', cd: 6, text: 'You flicker around one enemy, cutting from every side.' }, { id: 'storm', s: 'Knives', name: 'Knife storm', cd: 11, text: 'Spin and throw knives that chase nearby enemies.' }],
  katana: [{ id: 'crest', s: 'Slash', name: 'Crescent', cd: 7, text: 'A long slash that flies forward and cuts through everything.' }, { id: 'cyclone', s: 'Cyclone', name: 'Cyclone', cd: 12, text: 'A spinning storm that drags enemies in and cuts them up.' }],
  staff: [{ id: 'lance', s: 'Thrust', name: 'Long thrust', cd: 8, text: 'The staff shoots out and skewers everyone in a line.' }, { id: 'quake', s: 'Quake', name: 'Earthbreaker', cd: 14, text: 'Leap and smash. The street erupts in a ring around you.' }],
};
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
  fire:    { name: 'Fire', kind: 'element', max: 3, text: 'Hits can set enemies on fire. Dashes leave a burning trail, and powers always ignite.' },
  volt:    { name: 'Lightning', kind: 'element', max: 3, text: 'Hits can arc to nearby enemies. Dashes and powers stun.' },
  frost:   { name: 'Frost', kind: 'element', max: 3, text: 'Hits can slow enemies. Dashes and powers freeze them solid.' },
  longer:  { name: 'Longer weapon', kind: 'weapon', max: 3, needs: true, text: 'Your weapon grows: more reach and a wider arc.' },
  harder:  { name: 'Harder weapon', kind: 'weapon', max: 4, needs: true, text: 'Your weapon does 25% more damage.' },
};
export const KIND_COLOR = { fight: '#ff5a6e', move: '#5ff2ff', body: '#5dff9b', element: '#ffa14a', weapon: '#c79bff', power: '#ffe05a' };
export const KIND_NAME = { fight: 'Attack', move: 'Movement', body: 'Survival', element: 'Element', weapon: 'Weapon', power: 'Power' };

export const DIFF = {
  flow:   { name: 'Flow', text: 'Forgiving. Heal with every knockout, and get one second chance per run. Holding attack works, but enemies break free of it.', hurt: 0.6, tele: 1.2, hp: 1, heal: 1, lines: 2, auto: true, sky: true, score: 1, spd: 1 },
  hero:   { name: 'Hero', text: 'The intended challenge. Tap out your combos, and dodge at the last moment to nearly stop time.', hurt: 1.05, tele: 1, hp: 1.15, lines: 0, auto: false, sky: true, score: 1.5, spd: 1 },
  legend: { name: 'Legend', text: 'Full control. Time every hit yourself, and cables only grab real buildings.', hurt: 1.45, tele: 0.8, hp: 1.15, lines: 0, auto: false, sky: false, score: 2.5, spd: 1.08 },
};

export function stats(run) {
  const L = (k) => (run.levels[k] || 0) + (run.inf?.[k] || 0), w = WEAPONS[run.weapon], armed = run.weapon !== 'fists', len = armed ? L('longer') : 0, D = DIFF[run.diff];
  return {
    pw: POWERS[run.weapon].map((p) => ({ ...p, cd: p.cd * 0.84 ** L('cool') })), focus: 1 + 0.35 * L('focus'), area: 1 + 0.2 * L('area'), areaD: 1 + 0.25 * L('area'), chg: 1 + 0.25 * L('cool'), echo: L('echo'), after: L('after'), ram: L('ram'),
    w, armed, maxHp: 100 + 25 * L('vital'), hurt: D.hurt * 0.87 ** L('guard'),
    run: 19.5 * G.pace * (1 + 0.08 * L('swift')), swing: 40 * G.pace * (1 + 0.08 * L('swift')), lines: 4 + D.lines + 2 * L('lines'), dashes: 2 + L('dash'), dashCd: 0.95 * 0.82 ** L('dash'), hops: 2 + L('hop'),
    dmg: 11 * w.dmg * 1.2 ** L('power') * (armed ? 1.25 ** L('harder') : 1), spd: w.spd * 1.13 ** L('speed'), combo: 4 + L('combo'),
    range: 13.5 * (1 + 0.25 * L('reach')), reach: 2.7 + w.reach + len * 0.6, cleave: Math.max(w.cleave ? w.cleave + len * 0.8 : 0, L('cleave') ? 3 + 1.3 * L('cleave') : 0) + (w.cleave && L('cleave') ? L('cleave') : 0),
    wave: L('wave'), burst: L('burst'), crit: 0.05 + w.crit + 0.1 * L('crit'), slam: L('slam'), sling: L('sling'), leech: L('leech') * 2, counter: L('counter'),
    drive: 1 + 0.3 * L('drive'), driveT: 6 + 1.5 * L('drive'), fire: L('fire'), volt: L('volt'), frost: L('frost'), knock: w.knock, len,
  };
}

// Cards to offer. Later picks lean on what you already own, so builds come together.
export function offer(run, n, weaponChance = 0.25) {
  const out = [], armed = run.weapon !== 'fists';
  const free = Object.keys(WEAPONS).filter((w) => !run.weapons.includes(w));
  if (free.length && Math.random() < weaponChance) { const w = free[(Math.random() * free.length) | 0]; out.push({ id: w, weapon: true, ...WEAPONS[w], text: WEAPONS[w].note + '.', kind: 'weapon' }); }
  const pool = Object.entries(UPGRADES).filter(([k, u]) => (run.levels[k] || 0) < u.max && (!u.needs || armed)).map(([k, u]) => [k, u, (run.levels[k] ? 1.5 : 1) * (u.kind === 'fight' || u.kind === 'power' ? 1.2 : 1)]);
  while (out.length < n && pool.length) {
    let r = Math.random() * pool.reduce((s, p) => s + p[2], 0), i = 0; while (i < pool.length - 1 && (r -= pool[i][2]) > 0) i++;
    const [k, u] = pool.splice(i, 1)[0]; if (out.filter((o) => o.kind === u.kind).length >= 2) continue; out.push({ id: k, ...u, lv: (run.levels[k] || 0) + 1 });
  }
  // Everything maxed out (a long endless run): there is always something to take.
  if (out.length < n) out.push({ id: 'mend', name: 'Full repair', kind: 'body', max: 1, text: 'Restore all of your health.' }); if (out.length < n) out.push({ id: 'bank', name: 'High roller', kind: 'fight', max: 1, text: 'Add 5,000 points to your score.' });
  return out.sort(() => Math.random() - 0.5);
}
export function take(run, c) {
  if (c.id === 'mend') { run.hp = 999; return; } if (c.id === 'bank') { run.score += 5000; return; }
  if (c.weapon) { run.weapons.push(c.id); run.weapon = c.id; } else { run.levels[c.id] = (run.levels[c.id] || 0) + 1; if (c.id === 'vital') run.hp += 25; }
}
