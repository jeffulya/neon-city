// Weapons, how they fuse, how elements fuse, and what every weapon does with every element.
// Two weapons melt into one new one. Two elements melt into a third. Each fused weapon keeps the tricks of both parents.
export const ELEMENTS = {
  fire:   { name: 'Fire', word: 'burn', color: '#ff8a3a', text: 'Embers and black smoke. Damage that keeps going after you move on.' },
  volt:   { name: 'Lightning', word: 'stun', color: '#8fb0ff', text: 'Current that jumps. One hit becomes many, and dashes and powers stun.' },
  frost:  { name: 'Frost', word: 'freeze', color: '#9ff0ff', text: 'Ice that grows. Slow them, freeze them, then break them.' },
  plasma: { name: 'Plasma', of: ['fire', 'volt'], color: '#ff6ad8', text: 'Fire and lightning. White-hot energy that hangs in the air and keeps arcing.' },
  steam:  { name: 'Steam', of: ['fire', 'frost'], color: '#ffd9c8', text: 'Fire and frost. Hot meets cold, and the pressure has to go somewhere.' },
  glass:  { name: 'Stormglass', of: ['volt', 'frost'], color: '#b8c8ff', text: 'Lightning and frost. Ice that conducts. Every crystal is a lightning rod.' },
};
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
export const sigs = (w, el) => (el ? WEAPONS[w].base.map((b) => SIG[el][b]) : []);
