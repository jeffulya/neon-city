// What enemies are made of, and what beats it.
export const NAT = {
  ember:  { name: 'Burning', color: '#ffb028', rgb: [0xffa21a, 0x3a1204, 0xffe08a, 0xffb028], weak: ['water', 'frost', 'wind', 'shadow'], res: ['fire', 'plant'] },
  ice:    { name: 'Frozen', color: '#a6ecff', rgb: [0x9fdcf4, 0x1c3a52, 0xffffff, 0xa6ecff], weak: ['fire', 'metal', 'earth', 'sound'], res: ['frost', 'water'] },
  storm:  { name: 'Charged', color: '#6f8cff', rgb: [0x2c49e0, 0x080c30, 0xd4deff, 0x7f9aff], weak: ['earth', 'gravity', 'shadow', 'plant'], res: ['volt', 'time'] },
  stone:  { name: 'Stone', color: '#c79a62', rgb: [0x76624c, 0x241c14, 0xffc27a, 0xc79a62], weak: ['water', 'gravity', 'plant'], res: ['fire', 'earth', 'poison'] },
  bloom:  { name: 'Overgrown', color: '#6fd04a', rgb: [0x3f8f2a, 0x10240a, 0xd6ff8a, 0x7fe056], weak: ['fire', 'frost', 'metal', 'poison'], res: ['water', 'earth', 'plant', 'sound'] },
  chrome: { name: 'Steel', color: '#dfe7f2', rgb: [0xb9c4d2, 0x2a323e, 0xffffff, 0xdfe7f2], weak: ['volt', 'time', 'poison'], res: ['metal', 'wind', 'shadow'] },
  shade:  { name: 'Shadow', color: '#c06bff', rgb: [0x2a1040, 0x08030f, 0xe2a8ff, 0xb45cff], weak: ['volt', 'wind', 'sound', 'time'], res: ['shadow', 'gravity', 'poison'] },
};
export const NATS = Object.keys(NAT), BOSS_NAT = { rival: 'shade', serpent: 'storm', colossus: 'stone' };
// One element: 1.6 strong, 0.55 resisted. Two that both work: 2.2. One of each: slightly strong.
export function match(els, nat) { const N = NAT[nat]; if (!N || !els.length) return 1; let w = 0, r = 0; for (const e of els) { if (N.weak.includes(e)) w++; else if (N.res.includes(e)) r++; } return w > 1 ? 2.2 : w && r ? 1.2 : w ? 1.6 : r > 1 ? 0.5 : r ? (els.length > 1 ? 0.75 : 0.55) : 1; }
const hash = (a, b) => { let x = (a * 374761393 + b * 668265263) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
// Every run has its own order. The first stage is always plain.
export function natsFor(seed, stage, boss) { if (boss) return [boss === 'rival' ? 'shade' : NATS[(hash(seed + 11, stage) * NATS.length) | 0]]; if (stage < 1) return []; const L = NATS.slice(), a = L.splice((hash(seed, stage) * L.length) | 0, 1)[0]; return stage < 2 ? [a] : [a, L[(hash(seed, stage + 500) * L.length) | 0]]; }
export const share = (stage) => (stage < 1 ? 0 : stage < 2 ? 0.35 : stage < 6 ? 0.5 : 0.62);
