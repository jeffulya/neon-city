// Weapons, how they fuse, how elements fuse, and what every weapon does with every element.
// Two weapons melt into one new one. Two elements melt into a third. Each fused weapon keeps the tricks of both parents.
// mv = how the element moves her. run, acc (how fast she gets going), swing, grav, jump, air (steering in the air), slide (1 = grippy), land (how hard she lands).
const MV = (o) => ({ run: 1, acc: 1, swing: 1, grav: 1, jump: 1, air: 1, slide: 1, land: 1, ...o });
export const ELEMENTS = {
  fire:   { name: 'Fire', color: '#ff8a3a', feel: 'Quick off the mark, light in the air', mv: MV({ run: 1.04, acc: 1.45, swing: 1.06, grav: 0.92, jump: 1.08, land: 0.9 }) },
  volt:   { name: 'Lightning', color: '#8fb0ff', feel: 'Runs faster than anything', mv: MV({ run: 1.2, acc: 1.8, swing: 1.04 }) },
  frost:  { name: 'Frost', color: '#9ff0ff', feel: 'Slides on ice, fast and far', mv: MV({ run: 1.12, slide: 0.24, acc: 0.85 }) },
  wind:   { name: 'Wind', color: '#c8ffe8', feel: 'Jumps higher, floats longer, flies farther', mv: MV({ run: 1.04, acc: 1.4, swing: 1.1, grav: 0.72, jump: 1.16, air: 1.35, land: 0.5 }) },
  water:  { name: 'Water', color: '#4aa8ff', feel: 'Glides and surfs along the ground', mv: MV({ run: 1.1, slide: 0.36, swing: 1.05, air: 1.1, land: 0.8 }) },
  metal:  { name: 'Metal', color: '#dfe6f4', feel: 'Heavy. Slow to start, hits the ground like a truck', mv: MV({ run: 0.95, acc: 0.42, swing: 0.9, grav: 1.24, jump: 0.95, air: 0.85, land: 2 }) },
  earth:  { name: 'Earth', color: '#e0a052', feel: 'The heaviest. Slow swings, thunderous landings', mv: MV({ run: 0.93, acc: 0.48, swing: 0.87, grav: 1.3, jump: 0.93, air: 0.85, land: 2.4 }) },
  plasma: { name: 'Plasma', of: ['fire', 'volt'], color: '#ff6ad8' }, steam: { name: 'Steam', of: ['fire', 'frost'], color: '#ffd9c8' }, glass: { name: 'Stormglass', of: ['volt', 'frost'], color: '#b8c8ff' },
  wildfire: { name: 'Wildfire', of: ['fire', 'wind'], color: '#ffb14a', text: 'A burning whirlwind wanders off on its own and sets fire to whatever it catches.' },
  boil:   { name: 'Boiling point', of: ['fire', 'water'], color: '#ff9a8a', text: 'The ground floods with boiling water. Bubbles swell and burst under their feet.' },
  molten: { name: 'Molten steel', of: ['fire', 'metal'], color: '#ffa04a', text: 'Red-hot slugs rain down and weld enemies to the spot.' },
  magma:  { name: 'Magma', of: ['fire', 'earth'], color: '#ff5a2a', text: 'A small volcano opens and lobs lava bombs at everyone nearby.' },
  thunder: { name: 'Thunderhead', of: ['volt', 'wind'], color: '#a8b8ff', text: 'A storm cloud forms overhead, follows them, and keeps striking.' },
  livewater: { name: 'Live water', of: ['volt', 'water'], color: '#5ac8ff', text: 'A pool spreads out and electrifies everyone standing in it.' },
  magnet: { name: 'Magnetism', of: ['volt', 'metal'], color: '#b8a8ff', text: 'Drags everyone together, crushes them into a ball, then flings them apart.' },
  tesla:  { name: 'Tesla stones', of: ['volt', 'earth'], color: '#d8b0ff', text: 'Stone pillars rise and throw lightning to each other.' },
  blizzard: { name: 'Blizzard', of: ['frost', 'wind'], color: '#d8f6ff', text: 'A wall of snow blasts forward, slowing and freezing everything in it.' },
  tide:   { name: 'Frozen tide', of: ['frost', 'water'], color: '#7fd8ff', text: 'A wave rolls out and freezes solid with enemies inside it.' },
  coldsteel: { name: 'Cold steel', of: ['frost', 'metal'], color: '#c0e0f4', text: 'Icicle swords form in the air, aim, and drop one by one.' },
  perma:  { name: 'Permafrost', of: ['frost', 'earth'], color: '#a8d0d8', text: 'The ground freezes in plates, then each plate blows upward.' },
  spout:  { name: 'Waterspout', of: ['wind', 'water'], color: '#7fe0f0', text: 'Sucks them up a spinning column of water and drops them.' },
  razor:  { name: 'Razor wind', of: ['wind', 'metal'], color: '#dff4ee', text: 'A whirl of steel splinters spins outward, cutting as it grows.' },
  sand:   { name: 'Sandstorm', of: ['wind', 'earth'], color: '#f0cc88', text: 'Blinds everyone nearby. They cannot attack, and the sand wears them down.' },
  mercury: { name: 'Quicksilver', of: ['water', 'metal'], color: '#c8dcf8', text: 'A blob of liquid metal leaps from enemy to enemy as a spike.' },
  mud:    { name: 'Quicksand', of: ['water', 'earth'], color: '#c8925a', text: 'The street turns soft. They sink, get stuck, then get spat out.' },
  ore:    { name: 'Iron spine', of: ['metal', 'earth'], color: '#d0a890', text: 'A ridge of raw ore tears up through the street in every direction.' },
};
export const PURE = ['fire', 'volt', 'frost', 'wind', 'water', 'metal', 'earth'];
// Two elements average out, so wind and metal together feel close to normal.
export function moveOf(els) { const o = MV({}); if (els.length) for (const k in o) o[k] = Math.pow(els.reduce((p, e) => p * ELEMENTS[e].mv[k], 1), 1 / els.length); return o; }
export function feelOf(els) { const m = moveOf(els), t = []; if (m.run > 1.07) t.push('faster on foot'); if (m.acc > 1.25) t.push('quick to start'); if (m.acc < 0.75) t.push('slow to start'); if (m.grav < 0.9) t.push('floats'); if (m.jump > 1.05) t.push('jumps higher'); if (m.slide < 0.6) t.push('slides'); if (m.grav > 1.12) t.push('heavy'); if (m.land > 1.4) t.push('lands hard'); return t.length ? t.slice(0, 3).join(', ') : 'evenly balanced'; }
export const fuseElement = (a, b) => Object.keys(ELEMENTS).find((k) => ELEMENTS[k].of?.includes(a) && ELEMENTS[k].of.includes(b));

// base = the parents whose tricks it uses. dmg, spd, reach, cleave, crit, knock shape every swing. beat = small extra hits inside each swing.
const W = (name, base, note, moves, s, pw, look) => ({ name, base, note, moves, dmg: 1, spd: 1, reach: 0, cleave: 0, crit: 0, knock: 1, beat: 0, ...s, pw, look });
// Look: parts are [shape, x, y, z, width, height, depth, colour (m metal, g glow), tilt]. rope = a soft line with something on the end.
const blade = (y, l, w = 1) => ['blade', 0, y, 0, 0.022, l, 0.085 * w, 'g'], grip = (y, l) => ['rod', 0, y, 0, 0.038, l, 0.042, 'm'], ring = (y, s = 0.13) => ['ring', 0, y, 0, s, s, s, 'g'], ball = (y, s) => ['octa', 0, y, 0, s, s, s, 'g'], head = (y, w, h, d = w) => ['box', 0, y, 0, d, h, w, 'm'];
export const WEAPONS = {
  fists:   W('Bare hands', ['fists'], 'Fists that swell into blocks. Balanced and quick', 'fists', { spd: 1.08 }, ['rush', 'pulse']),
  daggers: W('Knives', ['daggers'], 'Very fast, with frequent critical hits', 'dual', { dmg: 0.74, spd: 1.42, reach: 0.2, crit: 0.18, knock: 0.7 }, ['flurry', 'storm'], { dual: true, parts: [grip(-0.1, 0.2), blade(0.08, 0.6)] }),
  katana:  W('Long sword', ['katana'], 'Wide slashes that hit whole groups', 'blade', { dmg: 1.2, reach: 1, cleave: 4.2, crit: 0.05 }, ['crest', 'verdict'], { parts: [grip(-0.12, 0.24), ring(0.1), blade(0.1, 1.2)] }),
  staff:   W('Battle staff', ['staff'], 'Long sweeps all around you, and it knocks shots away', 'pole', { dmg: 1.12, spd: 0.96, reach: 1.7, cleave: 5.2, knock: 1.6 }, ['lance', 'cyclone'], { parts: [grip(-0.7, 1.9), ['rod', 0, 0.82, 0, 0.09, 0.36, 0.09, 'g'], ['rod', 0, -0.68, 0, 0.09, 0.36, 0.09, 'g']] }),
  hammer:  W('War hammer', ['hammer'], 'Slow and enormous. Every finisher shakes the street', 'heavy', { dmg: 1.95, spd: 0.68, reach: 1, cleave: 4.4, knock: 2.4 }, ['throw', 'quake'], { parts: [grip(-0.35, 1.25), head(0.98, 0.66, 0.36, 0.36), ['box', 0, 0.98, 0.34, 0.3, 0.3, 0.06, 'g'], ['box', 0, 0.98, -0.34, 0.3, 0.3, 0.06, 'g']] }),
  whip:    W('Whip', ['whip'], 'Cracks from far away and drags them in', 'lash', { dmg: 0.86, spd: 1.12, reach: 3.4, cleave: 3.4, crit: 0.06, knock: 0.6 }, ['reel', 'lash'], { parts: [grip(-0.12, 0.26)], rope: { n: 13, len: 2.6, w: 0.045, end: null } }),

  claws:   W('Talons', ['fists', 'daggers'], 'Three hooks on each hand. Tears twice with every swing', 'dual', { dmg: 0.62, spd: 1.38, crit: 0.14, reach: 0.3, beat: 1 }, ['flurry', 'pulse'], { dual: true, parts: [-0.07, 0, 0.07].map((x) => ['blade', x, 0.02, 0, 0.02, 0.62, 0.06, 'g']) }),
  arms:    W('Arm blades', ['fists', 'katana'], 'Blades grow straight out of her forearms', 'dual', { dmg: 1.02, spd: 1.14, reach: 0.8, cleave: 3.6, crit: 0.08 }, ['rush', 'crest'], { dual: true, parts: [blade(-0.1, 1.05, 1.5)] }),
  tonfa:   W('Twin batons', ['fists', 'staff'], 'Short, spinning and relentless. Blocks shots as she swings', 'fists', { dmg: 0.8, spd: 1.28, reach: 0.4, cleave: 3.2, knock: 1.2, beat: 1 }, ['rush', 'cyclone'], { dual: true, parts: [grip(-0.35, 0.95), ['rod', 0, 0.38, 0, 0.08, 0.24, 0.08, 'g']] }),
  titan:   W('Titan fists', ['fists', 'hammer'], 'Her own hands, the size of cars', 'heavy', { dmg: 1.7, spd: 0.82, reach: 0.7, cleave: 4, knock: 2.6, fist: 1.75 }, ['rush', 'quake']),
  lashers: W('Living whips', ['fists', 'whip'], 'Both arms become long, soft whips', 'lash', { dmg: 0.78, spd: 1.25, reach: 3.2, cleave: 4.2, knock: 0.8, beat: 1, lash: true }, ['rush', 'lash']),
  sabers:  W('Twin sabers', ['daggers', 'katana'], 'A sword in each hand, always turning', 'dual', { dmg: 0.88, spd: 1.24, reach: 0.8, cleave: 4, crit: 0.14 }, ['flurry', 'verdict'], { dual: true, parts: [grip(-0.1, 0.22), ring(0.08, 0.1), blade(0.08, 0.95)] }),
  glaive:  W('Bladed staff', ['daggers', 'staff'], 'A blade on both ends. It spins and never stops cutting', 'pole', { dmg: 0.98, spd: 1.12, reach: 1.7, cleave: 5.4, crit: 0.12, beat: 1 }, ['throw', 'cyclone'], { parts: [grip(-0.6, 1.3), blade(0.68, 0.72, 1.3), ['blade', 0, -0.58, 0, 0.022, -0.72, 0.11, 'g']] }),
  chucks:  W('Nunchucks', ['daggers', 'staff'], 'The staff, snapped in two and joined by light. Three hits in a blink', 'dual', { dmg: 0.6, spd: 1.42, reach: 0.9, cleave: 3.4, knock: 0.9, beat: 2 }, ['flurry', 'cyclone'], { parts: [['rod', 0, -0.3, 0, 0.06, 0.5, 0.06, 'm']], rope: { n: 5, len: 0.42, w: 0.03, end: ['rod', 0.075, 0.55, 'm'] } }),
  axes:    W('Twin axes', ['daggers', 'hammer'], 'Quick hands, heavy heads', 'dual', { dmg: 1.16, spd: 1.02, reach: 0.4, cleave: 3.6, crit: 0.12, knock: 1.7 }, ['flurry', 'quake'], { dual: true, parts: [grip(-0.2, 0.72), ['octa', 0, 0.42, 0.12, 0.05, 0.4, 0.34, 'g']] }),
  dart:    W('Rope dart', ['daggers', 'whip'], 'A knife on a long line. Throw it, pull it, throw it again', 'lash', { dmg: 0.8, spd: 1.3, reach: 3.8, cleave: 2.8, crit: 0.2, knock: 0.5 }, ['reel', 'storm'], { parts: [grip(-0.1, 0.16)], rope: { n: 11, len: 2.7, w: 0.03, end: ['blade', 0.1, 0.55, 'g'] } }),
  spear:   W('Dragon spear', ['katana', 'staff'], 'The reach of a staff with a sword at the tip', 'pole', { dmg: 1.24, spd: 0.98, reach: 2.2, cleave: 4.8, crit: 0.08, knock: 1.4 }, ['lance', 'crest'], { parts: [grip(-0.85, 2.05), ring(1.2, 0.14), blade(1.2, 0.85, 1.4)] }),
  cleaver: W('Great cleaver', ['katana', 'hammer'], 'A slab of light taller than she is', 'heavy', { dmg: 1.85, spd: 0.76, reach: 1.5, cleave: 5.6, knock: 1.9, crit: 0.05 }, ['crest', 'quake'], { parts: [grip(-0.2, 0.34), ['box', 0, 0.86, 0.0, 0.07, 1.45, 0.36, 'm'], ['box', 0, 0.86, 0.17, 0.045, 1.5, 0.07, 'g']] }),
  snake:   W('Snake sword', ['katana', 'whip'], 'A sword that comes apart into a whip of blades', 'lash', { dmg: 1.05, spd: 1.04, reach: 3, cleave: 5, crit: 0.08 }, ['verdict', 'lash'], { parts: [grip(-0.12, 0.24), ring(0.08, 0.12)], rope: { n: 11, len: 2.4, w: 0.028, link: ['blade', 0.09, 0.26, 'g'], end: ['blade', 0.1, 0.42, 'g'] } }),
  maul:    W('Pillar maul', ['staff', 'hammer'], 'A hammer head on each end of a long pole', 'heavy', { dmg: 1.72, spd: 0.8, reach: 1.9, cleave: 6, knock: 2.6 }, ['lance', 'quake'], { parts: [grip(-0.75, 1.75), head(1.05, 0.44, 0.34, 0.34), head(-0.75, 0.44, 0.34, 0.34), ['octa', 0, 1.05, 0, 0.2, 0.42, 0.2, 'g'], ['octa', 0, -0.75, 0, 0.2, 0.42, 0.2, 'g']] }),
  sansetsu: W('Three-part staff', ['staff', 'whip'], 'Three rods that fold, wrap and unfold', 'pole', { dmg: 0.94, spd: 1.16, reach: 2.4, cleave: 5.4, knock: 1.1, beat: 1 }, ['reel', 'cyclone'], { parts: [['rod', 0, -0.35, 0, 0.055, 0.7, 0.055, 'm']], rope: { n: 7, len: 1.5, w: 0.05, seg: true, end: ['rod', 0.07, 0.6, 'g'] } }),
  flail:   W('Meteor flail', ['hammer', 'whip'], 'A burning-bright weight on a long chain', 'heavy', { dmg: 1.55, spd: 0.86, reach: 2.8, cleave: 5, knock: 2.2 }, ['reel', 'quake'], { parts: [grip(-0.3, 0.7)], rope: { n: 9, len: 1.7, w: 0.035, link: ['octa', 0.07, 0.07, 'm'], end: ['octa', 0.42, 0.42, 'g'] } }),
};
export const BASES = ['daggers', 'katana', 'staff', 'hammer', 'whip'];
// Everything two weapons can become. Knives and staff can go two ways.
export const fuseWeapon = (a, b) => Object.keys(WEAPONS).filter((k) => WEAPONS[k].base.length === 2 && WEAPONS[k].base.includes(a) && WEAPONS[k].base.includes(b));

// Timed powers. Each weapon has two, borrowed from its parents and changed by its element.
export const POWER = {
  rush:    { s: 'Rush', name: 'Piston rush', cd: 7, text: 'Ten blows in a blink, then one huge straight.' },
  pulse:   { s: 'Pulse', name: 'Shockwave', cd: 11, text: 'She freezes into a bead, then every limb fires outward.' },
  flurry:  { s: 'Flurry', name: 'Flurry', cd: 6, text: 'Flickers around one enemy, cutting from every side.' },
  storm:   { s: 'Storm', name: 'Knife storm', cd: 11, text: 'Spins and throws blades that chase nearby enemies.' },
  crest:   { s: 'Crescent', name: 'Crescent', cd: 7, text: 'A long slash that flies forward and cuts through everything.' },
  verdict: { s: 'Verdict', name: 'Verdict', cd: 12, text: 'Time stops. Every enemy near you is cut. Then time starts again.' },
  lance:   { s: 'Thrust', name: 'Long thrust', cd: 8, text: 'Shoots out and skewers everyone in a line.' },
  cyclone: { s: 'Cyclone', name: 'Cyclone', cd: 12, text: 'A spinning storm that drags enemies in.' },
  throw:   { s: 'Throw', name: 'Boomerang', cd: 8, text: 'Her weapon flies out, hits everything both ways, and comes back.' },
  quake:   { s: 'Quake', name: 'Earthbreaker', cd: 14, text: 'Leap and smash. The street erupts in a ring.' },
  reel:    { s: 'Reel', name: 'Reel in', cd: 9, text: 'Catches everyone in front, yanks them together, then slams them.' },
  lash:    { s: 'Lash', name: 'Thousand lash', cd: 11, text: 'Winds up tight, then whips the whole block around her.' },
};
// What each kind of weapon does with each element. [name, what happens]
export const SIG = {
  fire: {
    fists:   ['Pressure cooker', 'Heavy blows leave a fuse in them. A moment later they blow up and hurt the others.'],
    daggers: ['Ember thorns', 'Cuts leave glowing splinters behind. Enough of them go off one after another.'],
    katana:  ['Burning cut', 'The slash hangs in the air as a sheet of fire, then tears open.'],
    staff:   ['Wheel of fire', 'Swings throw off a ring of flame that rolls outward along the ground.'],
    hammer:  ['Fault line', 'A crack races ahead of you and lava bursts out of it.'],
    whip:    ['Comet drag', 'Pulled enemies trail fire and explode when they reach you.'],
  },
  volt: {
    fists:   ['Overload', 'Every hit stores charge. Heavy blows let it all go into everyone nearby.'],
    daggers: ['Lightning rods', 'Knives stay stuck in them, and lightning keeps jumping between every marked enemy.'],
    katana:  ['Late thunder', 'The cut lands twice. Half a second later, lightning follows the same line.'],
    staff:   ['Dynamo', 'Spinning pulls enemies into a ball, then discharges into it.'],
    hammer:  ['Thunder call', 'The blow calls bolts down from the sky, walking outward.'],
    whip:    ['Live wire', 'Ties enemies together. Whatever hurts one hurts them all.'],
  },
  frost: {
    fists:   ['Shatter', 'Freezes them solid, then breaks them into flying ice that cuts the others.'],
    daggers: ['Needles', 'Ice needles burst from the wound and chase whoever is close.'],
    katana:  ['Frozen moment', 'Everyone cut stops dead. Then every wound opens at the same time.'],
    staff:   ['Snow ring', 'A ring of ice shards orbits you and grinds down anyone who comes close.'],
    hammer:  ['Glacier', 'Ice spikes rise in a widening line and throw them into the air.'],
    whip:    ['Frostbite chain', 'Roots them where they stand. The cold spreads to their neighbors.'],
  },
  wind: {
    fists:   ['Air cannon', 'A palm strike sends a cone of air that throws everyone in it.'],
    daggers: ['Cutting breeze', 'Every wound lets out a breeze that curves around to cut the others.'],
    katana:  ['Vacuum cut', 'The cut leaves empty air behind. It snaps shut and pulls them all in.'],
    staff:   ['Tailspin', 'Lifts everyone around you into a spinning updraft.'],
    hammer:  ['Downburst', 'Slams the air itself down, flattening them before it blasts outward.'],
    whip:    ['Slipstream', 'Whips them into the air and keeps them there for you to follow.'],
  },
  water: {
    fists:   ['Breaker', 'A wave rolls out from the punch and carries enemies with it.'],
    daggers: ['Riptide', 'Wounds pull on each other. Cut enemies are dragged into one spot.'],
    katana:  ['Tide line', 'A blade of water flies out, turns around and comes back through them.'],
    staff:   ['Whirlpool', 'Spins enemies around you in a tightening circle.'],
    hammer:  ['Depth charge', 'Traps them in a bubble that lifts, squeezes and bursts.'],
    whip:    ['Undertow', 'Sweeps their legs and drags the whole group toward you, soaked.'],
  },
  metal: {
    fists:   ['Iron skin', 'Heavy blows ring like a bell, and steel covers you to block the next hit.'],
    daggers: ['Shrapnel', 'Steel splinters burst out and tear through whoever stands behind.'],
    katana:  ['Thousand edges', 'Swords form in the air around you and fire one after another.'],
    staff:   ['Rebar', 'Steel rods punch up through the street and pin them in place.'],
    hammer:  ['Anvil', 'An anvil the size of a car drops on them.'],
    whip:    ['Chain gang', 'Chains lash them together, then snap tight and smash them into each other.'],
  },
  earth: {
    fists:   ['Boulder', 'Punches a boulder loose. It rolls on and flattens everything in the way.'],
    daggers: ['Obsidian', 'Black glass grows from the wound, then shatters.'],
    katana:  ['Split earth', 'The street opens along the cut and two walls of rock slam shut.'],
    staff:   ['Standing stones', 'A ring of pillars shoots up around you, then topples outward.'],
    hammer:  ['Tremor', 'Three rings roll out through the ground, each bigger than the last.'],
    whip:    ['Rip up', 'Tears a slab out of the road and flings it.'],
  },
  plasma: {
    fists:   ['Hand of the sun', 'Punches loose a slow ball of plasma that zaps everything it passes.'],
    daggers: ['Arc mines', 'Leaves hovering mines that fire beams to each other. Enemies caught between burn.'],
    katana:  ['Sun line', 'A white-hot line stays where you cut, and flicks lightning at anyone near it.'],
    staff:   ['Twin suns', 'Two small suns circle you, scorching and zapping.'],
    hammer:  ['Storm forge', 'Opens a crater with a pillar of lightning standing in it.'],
    whip:    ['Solar flare', 'The crack of the whip throws a loop of plasma that whirls outward.'],
  },
  steam: {
    fists:   ['Pressure burst', 'Frozen, then boiled. They burst in a cone of scalding steam.'],
    daggers: ['Hot and cold', 'Hits switch between ice and fire. Every switch cracks them for extra damage.'],
    katana:  ['Mist step', 'The cut leaves a cloud that scalds enemies and hides you from their attacks.'],
    staff:   ['Geysers', 'Jets of steam shoot up around you and launch everyone they touch.'],
    hammer:  ['Boiler shot', 'Pumps them full of pressure. They fly like rockets and blow up on landing.'],
    whip:    ['Scald trail', 'Leaves a line of hissing steam that pushes and burns.'],
  },
  glass: {
    fists:   ['Prism', 'Turns them to glass, and lightning splits through them into everyone else.'],
    daggers: ['Hail circuit', 'Hail falls on them, and every stone carries a spark to the next.'],
    katana:  ['Shard storm', 'The cut breaks into flying glass that arcs as it goes.'],
    staff:   ['Weightless', 'Enemies float up, helpless, then drop all at once.'],
    hammer:  ['Absolute zero', 'Freezes the whole area, then one bolt shatters all of it.'],
    whip:    ['Rail line', 'Lines them up on a magnetic rail and fires them along it.'],
  },
};
// Fused elements either have their own trick for each weapon, or mix both parents' tricks and add one of their own.
export const sigs = (w, el) => { if (!el) return []; if (SIG[el]) return WEAPONS[w].base.map((b) => SIG[el][b]); const E = ELEMENTS[el]; return [[E.name, E.text], ...WEAPONS[w].base.flatMap((b) => E.of.map((k) => SIG[k][b]))]; };
