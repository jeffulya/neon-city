// Game loop and the flow between menus, stages and rewards.
import { THREE, V, G, clamp, rand } from './util.js';
import { City } from './city.js';
import { Batch, POSES } from './puppets.js';
import { FX, C } from './fx.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Player } from './player.js';
import { Cam } from './camera.js';
import { updateOrbs, Enemy } from './enemies.js';
import { Swarm } from './swarm.js';
import { NAT, natsFor } from './natures.js';
import { bodyHit } from './lances.js';
import { Stage, PLAN, cast, endlessPlan, explorePlan, swarmPlan } from './stages.js';
import { UI, time } from './ui.js';
import { Finale } from './finale.js';
import { TRACKS, medal, medalName, medalCol, clockT } from './modes.js';
import { Post } from './post.js';
import { LU } from './body.js';
import { DIFF, offer, take, WEAPONS, upgrade } from './upgrades.js';
import { SIG, ELEMENTS } from './arms.js';

const root = document.getElementById('g'), canvas = document.getElementById('c');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('nc.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem('nc.' + k) : localStorage.setItem('nc.' + k, JSON.stringify(v)); } catch { /* private mode: play without saving */ } } };
G.opt = { diff: 'flow', look: 'auto', gfx: 'auto', far: 0, follow: 1, mark: true, shake: 1, inv: false, nums: true, holdA: 'charge', pace: 1, sens: 0.5, mus: 0.6, sfx: 0.8, ...store.get('opt', {}) };
if (!DIFF[G.opt.diff]) G.opt.diff = 'flow';
G.diff = DIFF[G.opt.diff]; G.big = []; G.pace = G.opt.pace; G.items = []; G.pups = []; G.tempo = 1; G.stats = { kills: 0, dmg: 0, hurt: 0, style: 0, dodges: 0 };

const mobile = matchMedia('(pointer:coarse)').matches;
const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); const post = new Post(gl); G.setGrade = (T) => { post.fin.uniforms.ex.value = T.ex; post.fin.uniforms.bl.value = T.light > 0.5 ? 0.35 : 0.75; };
const scene = new THREE.Scene(), batch = new Batch(scene), fx = G.fx = new FX(scene), cam = G.cam = new Cam(), inp = G.inp = new Input(root), _s = G.swarm = new Swarm(scene, batch.U), snd = G.snd = new Sound(), ui = G.ui = new UI();
document.body.dataset.dev = inp.dev; G.U = batch.U; G.scene = scene;

// ---------- size and sharpness ----------
let scale = mobile ? 0.86 : 1, ceil = 1; // phones start a little softer and sharpen up if they have room
function fit() {
  const w = innerWidth, h = innerHeight; const rot = inp.rot = mobile && h > w * 1.05; G.W = rot ? h : w; G.H = rot ? w : h; root.classList.toggle('rot', rot);
  root.style.width = G.W + 'px'; root.style.height = G.H + 'px'; root.style.transform = rot ? `translateX(${w}px) rotate(90deg)` : ''; G.portrait = G.H > G.W; cam.c.aspect = G.W / G.H; quality(); inp.layout();
}
function quality() { const q = G.opt.gfx, top = Math.min(devicePixelRatio || 1, q === 'high' ? 3 : 2), k = q === 'low' ? Math.min(1, 1.15 / top) : q === 'high' ? 1 : scale; G.low = q === 'low' || (q === 'auto' && scale < (G.low ? 0.84 : 0.66)); post.mir.uniforms.ao.value = q !== 'auto' || scale > 0.76 ? 1 : 0; const r = Math.max(Math.min(1, top), top * k); gl.setPixelRatio(top); gl.setSize(G.W, G.H, false); post.size(G.W * r, G.H * r, q === 'low' ? 2 : 4); }
// Drop resolution when frames run late, and win it back when there is room.
let fT = 0, fN = 0, good = 0;
function adapt(ms) { if (G.opt.gfx !== 'auto' || ms > 200) return; fT += ms; if (++fN < 45) return; const m = fT / fN; fT = fN = 0; G.ms = m; if (m > 18.6 && scale > 0.55) { if (good > 0) ceil = Math.max(0.55, scale * 0.97); scale = Math.max(0.55, scale * (m > 26 ? 0.8 : 0.9)); good = 0; quality(); } else if (m < 17.4 && scale < ceil && ++good > 5) { good = 1; scale = Math.min(ceil, scale * 1.07); quality(); } }
addEventListener('resize', fit); G.saveOpt = () => { store.set('opt', G.opt); snd.vol.music = G.opt.mus; snd.vol.sfx = G.opt.sfx; snd.levels(); inp.sens = 0.35 + G.opt.sens * 1.3; inp.invert = G.opt.inv; G.far = G.opt.far; quality(); };

// ---------- helpers other files call ----------
G.slowmo = (k, t, p) => { G.slow = k; G.slowT = t; G.pslow = p ?? Math.max(k, k < 0.25 && !G.stage?.done ? 0.68 : k); };
G.score = (n) => { if (G.run) G.run.score += Math.round(n * (1 + (G.player?.style || 0) * 0.35) * G.diff.score); };
G.pause = () => { if (G.state !== 'play' || G.player.dead) return; G.state = 'pause'; inp.live = false; inp.flush(); inp.clearTouch(); document.exitPointerLock?.(); ui.pause({ res: resume, quit: () => { menu(); } }); };
G.lab = () => { if (G.state !== 'play') return; halt(); G.state = 'pause'; ui.lab(resume); };
function resume() { ui.play(true); G.state = 'play'; inp.flush(); inp.live = true; last = performance.now(); }

const freshRun = (mode) => ({ v: 3, sw: 1, sd: 1 + ((Math.random() * 1e6) | 0), mode, diff: G.opt.diff, stage: 0, hp: 100, drive: 0, levels: {}, weapon: 'fists', path: false, elem: null, elem2: null, score: 0, time: 0, kills: 0 });
function theme(p) { if (p.world === 'grove' && !p.fix) return G.opt.look === 'auto' ? p.theme : 'dusk'; return p.fix || G.opt.look === 'auto' ? p.theme || 'neon' : G.opt.look; }
function build(p, seed) { G.city?.dispose(); G.hide?.free(); G.hide = null; G.city = new City(seed ?? (Math.random() * 1e9) | 0, { n: p.n, theme: theme(p), arena: p.arena, world: p.world, rain: G.opt.look === 'auto' && (p.rain ?? Math.random() < 0.3) }); scene.add(G.city.group); const T = G.city.theme, U = batch.U; U.uSunC.value.set(T.sunC); U.uSkyC.value.set(T.skyC); U.uGndC.value.set(T.gndC); U.uHorC.value.set(T.hor); if (G.setGrade) G.setGrade(T); }

let saveAt = null;
// The fusion book remembers every fusion you have used, for good.
const book = () => store.get('book', {}), LAD = [6, 15, 30, 50, 78], tierOf = () => { const n = Object.keys(book()).length; return LAD.filter((x) => n >= x).length; };
G.book = () => ({ got: book(), lad: LAD });
G.found = (el) => { if (!ELEMENTS[el]?.of || SOFT(G.run)) return; const b = book(); if (b[el]) return; b[el] = 1; store.set('book', b); const n = Object.keys(b).length; G.score(2500); setTimeout(() => { ui.pop(`New fusion: ${ELEMENTS[el].name}`, 'gold'); snd.play('power'); setTimeout(() => ui.pop(LAD.includes(n) ? 'Fusion book reward unlocked' : `${n} of 78 found`, 'gold'), 900); }, 400); };
const planAt = (R, s) => cast(R.mode === 'run' ? PLAN[s] : R.mode === 'endless' ? endlessPlan(s) : null, R.sd || 1), natsOf = (R) => natsFor(R.sd || 1, R.stage + 1, planAt(R, R.stage + 1)?.boss);
const nextUp = (R) => { const L = natsOf(R); return L.length ? L.map((k) => `<b style="color:${NAT[k].color}">${NAT[k].name}</b>, weak to ${NAT[k].weak.map((e) => ELEMENTS[e].name.toLowerCase()).join(', ')}`).join('. ') + '.' : ''; };
G.hm = (e) => bodyHit(G.player.st.hits, e);
G.nm = (e) => (e.nat ? G.player.versus(e) : 1);
const wins = () => store.get('wins', { n: 0, by: {} });
function begin(run) { if (!run.stage && !SOFT(run) && run.encAt === undefined && wins().n) run.encAt = 1 + ((Math.random() * (run.mode === 'run' ? 9 : 5)) | 0); if (!run.stage && !run.bk && !SOFT(run)) { run.bk = 1; const t = tierOf(); if (t > 1) { run.levels.vital = 1; run.hp = 125; } if (t > 3) run.drive = 1; if (t > 2) run.levels.dash = 1; } G.run = run; G.diff = DIFF[run.diff]; G.player = new Player(run); G.player.run = run; cityWave = -1; load(); }
let cityWave = -1; const SOFT = (R) => ['free', 'race', 'calm'].includes(R.mode);
const WORLDS = [['city', 'neon', 'City at night'], ['city', 'sunset', 'City at sunset'], ['city', 'day', 'City by day'], ['grove', 'grove', 'Mushroom forest'], ['grove', 'dusk', 'Forest at dusk']], raceTimes = () => store.get('race', {});
G.ghost = (id) => store.get('ghost.' + id, null);
const softPlan = (R) => { if (R.mode === 'race') { const T = TRACKS[R.track]; return { kind: 'race', name: T.name, track: T, n: 13, theme: T.theme, world: T.world, seed: T.seed, rain: false, fix: true }; } const w = WORLDS[R.world || 0]; return { kind: 'calm', name: w[2], lights: 12, n: 11, theme: w[1], world: w[0], fix: true }; };
function races() { const b = raceTimes(); ui.races({ list: TRACKS.map((t, i) => ({ t, i, b: b[t.id], m: b[t.id] ? medal(b[t.id].t, b[t.id].L) : 3 })), go: (i) => begin({ ...freshRun('race'), track: i }), back: menu }); }
function calms() { ui.calms({ list: WORLDS.map((w) => w[2]), go: (i) => begin({ ...freshRun('calm'), world: i }), back: menu }); }
// The finish line: your time, your medal, and how it compares.
function raced() {
  halt(); const st = G.stage, T = st.p.track, b = raceTimes(), old = b[T.id], t = st.time, m = medal(t, st.len), new_ = !old || t < old.t; if (new_) { b[T.id] = { t, L: st.len }; store.set('race', b); store.set('ghost.' + T.id, { t, rec: st.rec }); } snd.mode = 'menu'; const gold = st.len / 38, goal = m === 0 ? '' : ` ${medalName(m - 1)} is under ${clockT(gold * [1, 1.25, 1.7][m - 1])}.`, nx = TRACKS[G.run.track + 1];
  ui.end({ title: clockT(t), text: `<b style="color:${medalCol(m)}">${medalName(m)}.</b> ${new_ ? (old ? `New best, ${(old.t - t).toFixed(1)} seconds faster.` : 'First time on this course.') : `Your best is ${clockT(old.t)}.`}${goal}`, stats: [['shards', `${st.got || 0} of ${st.shN}`], ['time off', `${((st.got || 0) / 2).toFixed(1)} s`], ['rings missed', st.miss]], again: 'Race again', onAgain: () => begin({ ...freshRun('race'), track: G.run.track }), extra: nx ? [`Next: ${nx.name}`, () => begin({ ...freshRun('race'), track: G.run.track + 1 })] : ['All courses', races], menu });
}
function load() {
  const R = G.run, endless = R.mode === 'endless', plan = R.mode === 'race' || R.mode === 'calm' ? softPlan(R) : R.mode === 'free' ? { kind: 'free', name: 'Practice', n: 9, theme: ['neon', 'acid', 'royal'][(Math.random() * 3) | 0] } : endless ? planAt(R, R.stage) : R.mode === 'explore' ? explorePlan(R.stage) : R.mode === 'swarm' ? swarmPlan(R.stage) : planAt(R, R.stage); G.flesh?.forEach((f) => f.free()); G.flesh = []; G.act = endless ? ((R.stage / 5) | 0) % 4 : { neon: 0, acid: 1, royal: 2, grove: 1, dusk: 1 }[plan.theme] || 0; G.enemies.length = G.orbs.length = G.pickups.length = G.big.length = G.items.length = G.pups.length = 0; G.tempo = 1; G.swarm.reset(); fx.reset(); G.time = 0; G.nextAtk = 0;
  const P = G.player; P.refresh(); const fresh = !endless || cityWave !== Math.floor(R.stage / 5) || plan.arena || G.city.arena; if (fresh) { build(plan, plan.seed); cityWave = Math.floor(R.stage / 5); const n = G.city.n, i = Math.floor(n / 2) + (plan.arena ? 1 : 0), j = 1; P.spawn(V(G.city.cx(i), 34, G.city.cx(plan.arena ? 2 : j) - 6), V(0, 0, 1)); P.vel.set(0, 6, 27); P.wait = 0.25; cam.snap(P.pos, 0); } else { const s = P.style; const p = P.pos.clone(), v = P.vel.clone(), f = P.face.clone(); P.spawn(p, f); P.vel.copy(v); P.vel.y = Math.max(12, v.y); P.style = s * 0.5; }
  G.stats = { kills: 0, dmg: 0, hurt: 0, style: 0, dodges: 0 }; G.stage = new Stage(plan, R.stage); G.slow = 1; G.slowT = 0; G.pslow = 1; G.stop = 0; G.shake = 0; ui.gh = R.hp; endT = -1; resume(); G.stage.start(); if (!SOFT(R)) G.stage.hideEncore(); ui.intro(G.stage); ui.flash(0.8, 500); snd.mode = plan.kind === 'calm' ? 'calm' : plan.kind === 'boss' ? 'boss' : plan.kind === 'clear' || plan.kind === 'free' || plan.kind === 'collect' || plan.kind === 'swarm' ? 'fight' : 'chase'; snd.heat = plan.kind === 'free' ? 0.15 : 0.3; tutStart(); if (R.mode === 'free') setTimeout(() => { if (G.run === R && G.state === 'play') G.lab(); }, 60);
  if (!SOFT(R)) { saveAt = JSON.stringify(R); if (R.mode === 'run') store.set('run', JSON.parse(saveAt)); }
}

// ---------- end of a stage ----------
let endT = -1, endFn = null;
G.cleared = (wait) => { endT = wait; endFn = G.stage.p.kind === 'race' ? raced : reward; const ok = G.stage.t < (G.stage.p.par || 0); G.bonus = ok; if (ok) setTimeout(() => ui.pop('Speed bonus', 'gold'), 500); };
const cards = (o) => { o.menu = () => ui.pause({ title: 'Menu', back: 'Back', res: () => cards(o), quit: () => menu() }); ui.cards(o); };
const gotIt = (c) => ui.banner(c.name, c.text.replace(/<[^>]+>/g, '').split('. ').slice(0, 1).join('. ').replace(/\.$/, ''), { fight: '#ff7a8a', move: '#5ff2ff', body: '#5dff9b', element: '#ffb45e', weapon: '#d0a8ff', power: '#ffe05a' }[c.kind]);
G.sigName = (el, b) => SIG[el]?.[b]?.[0] || ELEMENTS[el]?.name || '';
G.over = () => { endT = 1.9; endFn = lose; snd.play('lose'); };
function halt() { G.state = 'menu'; inp.live = false; inp.flush(); inp.clearTouch(); document.exitPointerLock?.(); }
function reward() {
  halt(); const R = G.run, S = G.player.st, st = G.stage, boss = st.p.kind === 'boss'; R.time += st.t; R.kills += G.stats.kills; const rank = clamp(Math.round(G.stats.style - (G.stats.hurt > 60 ? 1 : 0)), 0, 6); G.score(500 + (G.bonus ? 500 : 0) + rank * 150 + (boss ? 1500 : 0)); R.hp = Math.min(S.maxHp, R.hp + S.maxHp * (boss ? 0.6 : 0.25) + (G.bonus ? 15 : 0));
  if (R.mode === 'run' && R.stage === PLAN.length - 1) { won(R, S); return; }
  let left = boss ? 2 : 1; const word = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'][rank]; const ask = (first) => cards({ title: first ? (boss ? `${st.boss.name} is down` : 'Stage clear') : 'Pick one more', sub: left > 1 ? 'Boss reward: pick two upgrades' : G.bonus && !boss ? 'Speed bonus: one extra choice and more health' : '', stats: first ? [['time', time(st.t)], ['knockouts', G.stats.kills], ['best style', word], ['longest combo', G.player.maxCombo]] : null, next: nextUp(R), cards: offer(R, (G.bonus ? 4 : 3) + (tierOf() > 0 ? 1 : 0), natsOf(R), book()), pick: (c) => { take(R, c); G.player.refresh(); if (--left > 0) ask(false); else { R.stage++; load(); setTimeout(() => { if (G.state === 'play') gotIt(c); }, 2700); } } }); ask(true);
}
// You beat the last giant.
let fin = null;
function won(R, S) {
  const prev = store.get('best', {}).score || 0; best(); store.set('run', null); const W = wins(), first = !W.n, D = (W.by[R.diff] ||= { n: 0, t: 1e9 }), rec = !first && R.time < D.t; W.n++; D.n++; D.t = Math.min(D.t, Math.round(R.time)); store.set('wins', W); const el = S.el ? ELEMENTS[S.el].name : '', build = `${WEAPONS[R.weapon].name}${el ? ` and ${el.toLowerCase()}` : ''}`;
  G.state = 'finale'; inp.live = false; inp.flush(); inp.clearTouch(); document.exitPointerLock?.(); document.getElementById('hud').hidden = document.getElementById('touch').hidden = true; ui.hint(''); ui.scr.replaceChildren(); ui.scr.className = ''; G.big.forEach((q) => q.hide?.free()); G.big.length = 0;
  fin = new Finale({ build, end: () => ui.won({ build, color: S.el ? ELEMENTS[S.el].color : '#5ff2ff', first, stats: [['points', R.score.toLocaleString()], ['time', time(R.time)], ['knockouts', R.kills], ['difficulty', DIFF[R.diff].name]], notes: [R.score > prev && !first ? 'Your best score yet.' : '', rec ? `Your fastest win on ${DIFF[R.diff].name}.` : '', W.n > 1 ? `Runs won: ${W.n}.` : ''].filter(Boolean).join(' '), endless: () => { fin.dispose(); fin = null; R.mode = 'endless'; R.stage = 14; R.hp = S.maxHp; R.used = false; if (!R.encore) R.encAt = 15; cityWave = -1; load(); }, again: () => { fin.dispose(); fin = null; begin(freshRun('run')); }, menu: () => { fin.dispose(); fin = null; menu(); } }) });
}
G.live = () => G.state === 'play' || G.state === 'finale';
function bonusPick() { halt(); snd.play('pick'); cards({ title: 'Elite reward', sub: 'Pick one and get back in there', cards: offer(G.run, 2, natsOf(G.run), book()), pick: (c) => { take(G.run, c); G.player.refresh(); G.player.inv = 1.2; resume(); gotIt(c); fx.ring(G.player.pos, 14, C.gold, 0.6); G.player.pup.flash = 1; } }); }
function best() { const R = G.run, b = store.get('best', {}); if (!SOFT(R)) { if (R.score > (b.score || 0)) b.score = R.score; if (R.mode === 'endless') b.wave = Math.max(b.wave || 0, R.stage + 1); store.set('best', b); } return b; }
function lose() { halt(); const R = G.run; if (R.mode === 'run') store.set('run', null); R.time += G.stage.t; R.kills += G.stats.kills; const b = best(); snd.mode = 'menu'; ui.end({ title: 'Knocked out', text: R.mode === 'endless' ? `You reached wave ${R.stage + 1}. Best is ${b.wave}.` : R.mode === 'swarm' ? `You reached swarm ${R.stage + 1} and wiped out ${R.kills}.` : R.mode === 'explore' ? `You were searching city ${R.stage + 1}, ${G.stage.p.name}.` : `You reached stage ${R.stage + 1} of ${PLAN.length}, ${G.stage.p.name}.`, stats: [['points', R.score.toLocaleString()], ['time', time(R.time)], ['knockouts', R.kills], ['longest combo', G.player.maxCombo]], again: 'Run it back', onAgain: () => begin(freshRun(R.mode)), menu }); }
function menu() {
  halt(); G.state = 'title'; ui.play(false); ui.hint(''); snd.mode = 'menu'; G.enemies.length = G.big.length = G.orbs.length = G.pickups.length = G.items.length = G.pups.length = 0; G.stage = null; G.swarm.reset(); fx.reset(); fx.scarf.visible = false; build({ n: 9, theme: ['neon', 'royal', 'acid'][(Math.random() * 3) | 0] }); G.city.U.uHero.value.set(0, -999, 0);
  let s = store.get('run', null); if (s) { s = upgrade(s); if (!s.sw) { s.stage += (s.stage > 10 ? 1 : 0) + (s.stage > 2 ? 1 : 0); s.sw = 1; } } if (s && (s.v !== 3 || !PLAN[s.stage] || !WEAPONS[s.weapon] || !DIFF[s.diff])) s = null; ui.title({ wins: wins(), best: store.get('best', {}), save: s, go: () => begin(s), new: () => begin(freshRun('run')), end: () => begin(freshRun('endless')), exp: () => begin(freshRun('explore')), book: () => ui.book(() => menu()), free: () => begin(freshRun('free')), swm: () => begin(freshRun('swarm')), race: races, calm: calms });
}

// ---------- first-time tips ----------
const TIPS = { touch: { power: 'Tap a <b>gold button</b> for a weapon power, or hold it to charge', pull: '<b>Double tap Swing</b> to yank yourself forward or around a corner', move: 'Drag your <b>left thumb</b> to run', jump: 'Tap <b>Jump</b>, and tap again in the air to flip', swing: '<b>Hold Swing</b> to fly through the streets', perfect: 'Let go of <b>Swing</b> when the cable turns <b>gold</b>', attack: 'Tap <b>Attack</b> to launch at an enemy, and keep tapping', dash: 'Point at an enemy and tap <b>Dash</b> to race over. Hold it to go farther', dodge: 'When light flares over her head, tap <b>Dash</b> to dodge', glide: '<b>Hold Jump</b> while falling to glide', charge: '<b>Hold Attack</b> to charge up. Let go while pushing the stick and it flies that way. Without the stick it hits all around you', focus: 'Tap, tap, then <b>hold Attack</b> to stay on one enemy', combo: 'Mid-combo, tap <b>Slam</b> or <b>Dash</b> for a big hit', break: 'Enemies break free of plain attacks. Mix in <b>Slam</b> or <b>Dash</b>', rail: 'Land on a <b>green rail</b> to ride it', slam: 'High up? Tap <b>Slam</b>', wall: 'Push into a building to <b>run up it</b>' }, keys: { charge: '<b>Hold the left mouse button</b> to charge up. Let go to blast everything around you', power: '<b>R</b> and <b>G</b> are weapon powers. Hold to charge', pull: '<b>Double tap F</b> to yank yourself forward or around a corner', move: '<b>W A S D</b> to run', jump: 'Tap <b>Space</b> to jump, and again in the air to flip', swing: '<b>Hold Space</b> or <b>F</b> to swing', perfect: 'Let go of <b>Space</b> when the cable turns <b>gold</b>', attack: '<b>Left click</b> or <b>J</b> to launch at an enemy, and keep pressing', dash: 'Point at an enemy and press <b>Shift</b> to race over. Hold it to go farther', dodge: 'When light flares over her head, press <b>Shift</b> to dodge', glide: '<b>Hold V</b> while falling to glide', combo: 'Mid-combo, <b>right click</b> or <b>Shift</b> for a big hit', break: 'Enemies break free of plain attacks. Mix in <b>slams</b> or <b>dashes</b>', rail: 'Land on a <b>green rail</b> to ride it', slam: 'High up? <b>Right click</b> or <b>K</b> to slam', wall: 'Push into a building to <b>run up it</b>' }, pad: { charge: '<b>Hold {attack}</b> to charge up. Let go to blast everything around you', power: '<b>{p1}</b> and <b>{p2}</b> are weapon powers. Hold to charge', pull: '<b>Double tap {swing}</b> to yank yourself forward or around a corner', move: '<b>{stick}</b> to run', jump: 'Tap <b>{jump}</b> to jump, and again in the air to flip', swing: '<b>Hold {swing}</b> to swing', perfect: 'Let go of <b>{swing}</b> when the cable turns <b>gold</b>', attack: '<b>{attack}</b> to launch at an enemy, and keep pressing', dash: 'Point at an enemy and press <b>{dash}</b> to race over. Hold it to go farther', dodge: 'When light flares over her head, press <b>{dash}</b> to dodge', glide: '<b>Hold {glide}</b> while falling to glide', combo: 'Mid-combo, <b>{heavy}</b> or <b>{dash}</b> for a big hit', break: 'Enemies break free of plain attacks. Mix in <b>{heavy}</b> or <b>{dash}</b>', rail: 'Land on a <b>green rail</b> to ride it', slam: 'High up? <b>{heavy}</b> to slam', wall: 'Push into a building to <b>run up it</b>' } };
const tipFor = (o) => TIPS[inp.dev][o].replace(/\{(\w+)\}/g, (_, a) => (a === 'stick' ? (G.opt.sticks === 'swap' ? 'Right stick' : 'Left stick') : inp.pads.label(a)));
const seen = new Set(store.get('tips', [])); let tip = null, tipT = 0;
function tutStart() { tip = null; tipT = 1.6; ui.hint(''); }
function tutNext(dt) { tipT -= dt; if (tip) { if (tip === 'move' && Math.hypot(inp.mx, inp.my) > 0.5) G.tut('move'); else if (tipT < -8) { tip = null; tipT = 2; ui.hint(''); } return; } if (tipT > 0) return; const o = ['move', 'jump', 'swing', 'attack', 'charge', 'focus', 'power', 'pull', 'combo', 'dodge', 'dash', 'perfect', 'glide', 'rail', 'wall', 'slam'].find((k) => !seen.has(k) && !(G.stage.p.fix && ['attack', 'charge', 'focus', 'power', 'combo', 'dodge', 'slam'].includes(k))); if (!o || G.stage.done) { ui.hint(''); return; } tip = o; tipT = 0; ui.hint(tipFor(o)); }
G.tut = (k) => { if (!seen.has(k)) { seen.add(k); store.set('tips', [...seen]); } if (tip === k) { tip = null; tipT = 1.1; ui.hint(''); } };
G.onDevice = (d) => { ui.device(d); if (tip) ui.hint(tipFor(tip)); };

// ---------- frame ----------
let last = performance.now(); const o = V();
const hs = (v) => Math.hypot(v.x, v.z);
function sim(real) {
  const P = G.player; if (G.slowT > 0) { G.slowT -= real; if (G.slowT <= 0) { G.slow = 1; G.pslow = 1; } } let k = G.slow, pk = G.pslow ?? 1; if (G.slowT > 0 && G.slowT < 0.15) { const u = 1 - G.slowT / 0.15; k += (1 - k) * u; pk += (1 - pk) * u; } if (G.stop > 0) { G.stop -= real; k *= 0.05; pk *= 0.05; }
  // Travel runs a touch fast; time thickens when you trade blows.
  const eng = P.engage > 0 || P.state === 'zip' ? 0.94 : 1; G.tempo += (eng - G.tempo) * (1 - Math.exp(-real * (eng < G.tempo ? 16 : 6))); k *= G.tempo; pk *= G.tempo < 1 ? 1 - (1 - G.tempo) * 0.6 : G.tempo;
  const w = real * k, pd = real * pk, n = Math.max(1, Math.ceil(Math.max(w, pd) / (1 / 80))), dt = w / n, pdt = pd / n;
  if (G.swarm.L.length) { G.swarm.update(w); }
  for (let i = 0; i < n; i++) {
    G.time += dt; P.update(pdt, inp); G.stage.update(dt); for (let j = G.enemies.length - 1; j >= 0; j--) if (!G.enemies[j].update(dt)) G.enemies.splice(j, 1); for (let j = G.big.length - 1; j >= 0; j--) if (!G.big[j].update(dt)) { G.big[j].hide?.free(); G.big.splice(j, 1); } updateOrbs(dt); if (P.dead) continue;
    for (let j = G.pickups.length - 1; j >= 0; j--) { const q = G.pickups[j]; q.t += dt; o.subVectors(P.pos, q.pos); const D = o.length(); if (q.t > 0.5) q.pos.addScaledVector(o, Math.min(1, dt * (2.5 + q.t * 3))); if (q.t > 0.5 && D < 2.6 && !G.stage.done) { G.pickups.splice(j, 1); bonusPick(); return; } if (G.stage.done) G.pickups.splice(j, 1); }
  }
}
// A big wobbling capsule under a beam of light. Used for anything you should run toward.
const mA = new THREE.Matrix4(), qA = new THREE.Quaternion(), sA = V(), pA = V(), YU = V(0, 1, 0);
function orb(p, s, col, c, t) { const w = Math.sin(t * 5) * 0.12, y = Math.sin(t * 2.2) * 0.35; pA.copy(p).y += y; qA.setFromAxisAngle(YU, t * 1.6); batch.push('octa', mA.compose(pA, qA, sA.set(s * 1.7 * (1 - w), s * 1.7 * (1 + w), s * 1.7 * (1 - w))), col, col, 0, 1); for (const k of [0, 1]) { qA.setFromAxisAngle(sA.set(k, 0, 1 - k).normalize(), t * 2 + k); batch.push('ring', mA.compose(pA, qA, sA.setScalar(s * (3.1 + 0.3 * Math.sin(t * 4 + k)))), col, col, 0, 1); } fx.glow(pA, s * 6, c, 0.55 + 0.15 * Math.sin(t * 6)); fx.line(pA, sA.set(pA.x, pA.y + 70, pA.z), 0.75, c, 0.5); fx.line(pA, sA, 0.16, C.white, 0.7); }
function drawItems() { const P = G.player.pos; for (const q of G.items) { if (q.relic) { orb(q.pos, 1.3, [1, 0.72, 0.15, 1], C.gold, q.t); continue; } const D = q.pos.distanceTo(P); if (D > 240) continue; const s = 0.55 + 0.05 * Math.sin(q.t * 6); qA.setFromAxisAngle(YU, q.t * 3); pA.copy(q.pos).y += Math.sin(q.t * 3) * 0.18; batch.push('octa', mA.compose(pA, qA, sA.set(s * 0.8, s * 1.7, s * 0.8)), SHARD, SHARD, 0, 1); fx.glow(pA, 1.6, C.hero, 0.6, 0, false, 0.012); } }
const SHARD = [0.25, 0.95, 1, 1];
function draw(real) {
  const P = G.player; G.city.update(cam.pos, G.state === 'title' ? o.set(0, -999, 0) : P.pos); batch.U.uTime.value = G.time; batch.begin();
  if (G.state !== 'title') { P.draw(batch, G.live() ? real : 0); fx.mt.trails.draw(cam.c.position); for (const e of G.enemies) e.draw(batch); G.swarm.draw(); for (const b of G.big) b.draw(batch); for (const q of G.pickups) { orb(q.pos, 0.9, [1, 0.72, 0.15, 1], C.gold, q.t); fx.glow(o.copy(q.pos).setY(q.pos.y + 2.4), 0.6, C.gold, 1, 3, true, 0.035); } for (const q of G.pups) { fx.lamp(q.pos, q.c, 3, 16); orb(q.pos, 1.05 * (q.s ?? 1), [q.c.r, q.c.g, q.c.b, 1], q.c, q.t); fx.glow(o.copy(q.pos).setY(q.pos.y + 2.8), 0.6, q.c, 1, 3, true, 0.035); } drawItems(); if (G.stage) { G.stage.drawGhost(batch, G.state === 'play' ? real : 0); G.stage.drawCalm(batch); } fx.drawGoo(batch, G.live() ? real * G.slow * (G.stop > 0 ? 0.1 : 1) : 0); const s = P.soft; if (s && s.alive && !P.dead && P.state !== 'strike' && P.state !== 'power') fx.glow(P.state === 'zip' ? P.target?.pos || s.pos : s.pos, (s.rad || 1) * 1.9, C.hero, 0.9, 1, true, 0.026); }
  fx.update(G.live() ? real * G.slow : 0); fx.end(); batch.end(); const sp = G.state === 'play' ? clamp((P.vel.length() - 34) / 40, 0, 1) : 0; post.fin.uniforms.sp.value += (sp - post.fin.uniforms.sp.value) * Math.min(1, real * 6); fx.relight(cam.pos); post.mir.uniforms.half_.value = G.city.half; post.mir.uniforms.wet.value = G.city.theme.wet ?? (G.city.rain ? 1.35 : 0.8) * (1 - G.city.theme.light * 0.75); post.mir.uniforms.time.value = G.time % 100; post.shadow(batch.bodies.sh, G.state === 'title' ? cam.pos : P.pos, LU, !G.low && G.state !== 'title'); post.render(scene, cam.c, !G.low);
}
export function frame(real) {
  G.real += real; inp.poll(real); fx.begin();
  if (G.state === 'play') {
    if (inp.take('pause')) { G.pause(); } else { sim(real); G.shake = Math.max(0, G.shake - real * 2.1); G.fovKick *= Math.exp(-5 * real); cam.update(real * (G.stop > 0 ? 0.35 : 1), G.player, inp); cam.c.updateMatrixWorld(); if (G.state === 'play') { ui.hud(real); tutNext(real); } snd.wind(G.player.vel.length()); if (endT > 0 && G.state === 'play') { endT -= real; if (endT <= 0) endFn(); } }
  } else if (G.state === 'finale' && fin) { fin.update(real); snd.wind(G.player.vel.length() * 0.6); if (!fin.done) { if (inp.nav.length || inp.take('pause')) { inp.nav.length = 0; if (fin.t > 1.2) fin.skip(); } } else { ui.tick(real); while (inp.nav.length) ui.nav(inp.nav.shift()); } }
  else { ui.tick(real); if (ui.open && inp.take('pause')) ui.open.menu(); if (G.state === 'title') { cam.title(G.real, G.city); G.time += real; } else snd.wind(0); inp.take('pause') && G.state === 'pause' && resume(); while (inp.nav.length) ui.nav(inp.nav.shift()); }
  draw(real); snd.music(real);
}
function loop(now) { requestAnimationFrame(loop); if (G.manual) return; const ms = now - last; last = now; if (document.hidden) return; adapt(ms); frame(clamp(ms / 1000, 0.001, 0.05)); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { G.pause(); snd.suspend(true); } else { last = performance.now(); if (snd.c) snd.suspend(false); } });
addEventListener('pointerdown', () => snd.start(), true); addEventListener('keydown', () => snd.start(), true); { const b = document.getElementById('bP'); let at = -1e9; const go = (e) => { e.preventDefault(); e.stopPropagation(); if (performance.now() - at < 400) return; at = performance.now(); G.pause(); }; b.addEventListener('pointerdown', go); b.addEventListener('touchstart', go, { passive: false }); b.addEventListener('click', go); }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && inp.dev === 'keys' && G.state === 'play') G.pause(); }); // Esc on a computer
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
G.saveOpt(); menu(); fit(); requestAnimationFrame(loop);
window.NC = { ARMS: { WEAPONS, SIG, ELEMENTS }, post, batch, Enemy, POSES, G, frame, begin, freshRun, load, inp, PLAN, THREE, gl, rand, seen, take, cam }; // for testing from the console
