#!/usr/bin/env node
// ci-step: client-guards-5 | Combat effect settings - small effects go first, danger marks and numbers never do
// ci-run: node tests/fx-settings.mjs
// ci-run: node tools/mutant-gate.mjs node tests/fx-settings.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/fx-settings.mjs — WHAT A CROWDED FIGHT SHOWS AT EACH EFFECT SETTING (owner 2026-12-25: opacity, party effects, particles, basic attacks,
// flashing, motion; "Critical gameplay warnings must remain clearly visible regardless of cosmetic effect settings").
//
//   node tests/fx-settings.mjs              the rules
//   node tests/fx-settings.mjs --mutate     every planted defect must turn a NAMED rule red (tests/_mutant-verdict.mjs)
//
// mutant-anchors: src/hunt-view/fx-queue.js src/hunt-view/scene-fx.js src/hunt-view/scene.js src/data/fx-tier.js src/hunt-view/melee-hit.js src/render/melee-marks.js src/hunt-view/strong-hit.js src/render/power-marks.js src/data/fx-sets.js src/shell/settings-model.js src/world/core/pool-light.js src/world/core/hunt-atmos.js src/world/core/compose.js src/session/residue.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/
//
// The real CharacterSession, timeline and scene over the shipped atlases, one crowded instant: a tank's plain blow and Power Strike, a ranger's
// shot, a big ability of each, a rat's bite, a boss's spell with its mark on the ground, and a Level.
//   FS-1  TIERS: a plain blow under a monster's under an ability of a few seconds under a crit under a 10 s one under an 18 s one under a boss's spell
//   FS-2  ROOM: a boss's effect lives through two hundred small ones; one body wears at most three small effects and six in all; chips count for none
//   FS-3  PARTY EFFECTS at Strong Abilities Only: another hero's plain shot leaves nothing, its strong ability shows, the viewed hero's own all show
//   FS-4  BASIC ATTACK EFFECTS off: a plain blow leaves no mark and no chips, any hero's or monster's; its arrow still flies, a boss's blow shows
//   FS-5  PARTICLES: fewer chips and motes, then none
//   FS-6  FLASHING EFFECTS off: every strong effect fades in, one body shows one of them whole, and none lights the ground
//   FS-7  NOTHING HIDES A WARNING: at Minimal with every opacity at its least and flashes off, the danger mark stands at the same tiles with its fill at
//         half or more, the attack's name is said, every number floats and a Level shows; the danger mark's own setting is in no set
//   FS-8  THE ONE PICK: Full for a player who never touched it; a press writes every setting and is read back off them; a setting moved by hand is
//         Custom; it survives the residue; it never writes Danger Marks, Flashing Effects or Reduced Motion
//   FS-9  A MELEE BLOW IS FELT (src/hunt-view/melee-hit.js, owner 2026-12-26: "the tank's attacks are harder to appreciate in a crowd"): the tank's blow draws one
//         arc across the struck body, turned to the swing, with sparks past it, and that body gives way and comes back; a shot, a tick and a blow from afar do
//         not, an ability or a second foe gets the sparks alone, a big body gives 1 px; Basic Attack Effects, Particles, the opacity slider and
//         Reduced Motion each hold; the numbers, their places and the bars are the same with it and without
//   FS-10 A STRONG ABILITY LANDS HARDER (src/hunt-view/strong-hit.js, owner 2026-12-26: "slightly more visual impact on powerful abilities"): one used every 10
//         seconds or more breaks one crown out of the ground a landing, in its element's tones, a longer one a wider; every foe throws shards and gives way; a quick ability, a
//         tick, a gather, a monster and a big move with a landing of its own have none; it is gone in half a second and Particles holds the shards
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = sourceQuery(ROOT);
const FIXTURE = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const S0 = 2000000, C0 = 100000;

async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href + V);
  const M = { C: await u('src/session/character-session.js'), CFG: await u('src/session/config.js'), S: await u('src/hunt-view/scene.js'), Q: await u('src/hunt-view/fx-queue.js'), T: await u('src/data/fx-tier.js'), FS: await u('src/data/fx-sets.js'),
    PS: await u('src/data/play-switches.js'), B: await u('src/world/core/book.js'), K: await u('src/world/core/compose.js'), MC: await u('src/world/core/map-compile.js'), MAPS: await u('src/data/world/maps/index.js'),
    TER: await u('src/data/world/drawn.js'), SETS: await u('src/data/world/atlas-sets.js'), PL: await u('src/world/core/pool-light.js'), AT: await u('src/world/core/hunt-atmos.js'), SD: await u('src/data/settings.js'), SM: await u('src/shell/settings-model.js'),
    RS: await u('src/session/residue.js') };
  const manifests = {};
  for (const set of M.SETS.ATLAS_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8')));
  M.book = M.B.createBook(manifests);
  M.tables = { materials: M.TER.MATERIALS, sprites: new Proxy(M.book.sprites, { get: (t, k) => t[k] || M.B.STUB_SPRITE }), openClasses: M.TER.OPEN_CLASSES, lights: M.TER.LIGHTS };
  M.delay = M.CFG.SESSION_CONFIG.huntPlaybackDelayMs;
  return M;
}

/* The instant: hero 1 (viewed, the tank) and hero 2 (a ranger) fight rat 101 and boss 103. */
function envelope(residue) {
  const e = clone(FIXTURE), at = S0 + 100;
  Object.assign(e, { version: 7, hunt_server_now_ms: S0, client_state: residue });
  e.hunt.pose = { at_ms: S0 + 5000, units: [{ u: 1, side: 'hero', x: 13, y: 9 }, { u: 2, side: 'hero', x: 8, y: 9 }, { u: 101, side: 'monster', kind: 'rat', x: 14, y: 9, hp: 3000, hp_max: 3000 },
    { u: 103, side: 'monster', kind: 'hive_wasp', boss: true, name: 'Hive Queen', x: 15, y: 7, hp: 8000, hp_max: 9000 }] };
  e.hunt_track = [[1, 13, 9], [2, 8, 9], [101, 14, 9], [103, 15, 7]].map(([u, x, y]) => ({ u, x, y, atMs: S0 - 1000 }));
  const hit = (id, u, t, ability, more) => ({ id: 'f:' + id, type: 'dmg', atMs: at, u, t, amount: 20, ability, element: null, ...more });
  e.hunt_events = [hit('own', 1, 101, 'basic'), hit('strike', 1, 103, 'power_strike'), hit('stagger', 1, 103, 'stagger'), hit('shot', 2, 101, 'basic'), hit('rake', 2, 103, 'barbed_arrow'), hit('volley', 2, 103, 'arrowfall'), hit('bite', 101, 1, 'basic'),
    hit('queen', 103, 2, 'basic'), { id: 'f:mark', type: 'spell', atMs: at, u: 103, t: 1, spell: 'venom_spray', shape: 'ring', x: 13, y: 9, dx: 0, dy: 0, r: 1, len: 0, ms: 1600 },
    { id: 'f:name', type: 'spell', atMs: at, u: 103, t: 1, spell: 'thick_skin', shape: 'self', x: 15, y: 7, dx: 0, dy: 0, r: 0, len: 0, ms: 1600 },
    { id: 'f:level', type: 'level', atMs: at, u: 1, level: 25 }];
  return e;
}
/* The scene of that instant with these picks, `age` ms after it, and what the canvas is told to paint. */
async function fight(M, residue = {}, age = 40) {
  const clock = { t: C0 };
  const server = { rpc: async () => ({ ok: true, body: envelope(residue) }), accrue: async () => ({ ok: false }) };
  const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server, setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
  await cs.load();
  const scene = M.S.createHuntScene({ timeline: cs.timeline, book: M.book, read: () => M.S.readHunt(cs) });
  cs.timeline.subscribe((ev) => scene.onEvent(ev, cs.now()));
  let f = null;
  for (const t of [100, 100 + age]) { clock.t = C0 + M.delay + t; cs.timeline.advance(clock.t); f = scene.frame(clock.t); }
  const chips = f.fx.filter((e) => e.chip), ids = f.fx.filter((e) => e.id).map((e) => e.id);
  return { cs, f, chips, ids, on: (u) => f.fx.filter((e) => e.id && u.x === e.x && u.y === e.y) };
}
const on = (v) => ({ v, at: 5 }), flip = (b) => ({ on: b, at: 5 });

async function rules(M) {
  const fails = [], ok = (id, cond, msg) => { if (!cond) fails.push(id + ' ' + msg); };
  const { FX_TIER: T, FX_ROOM, tierOf } = M.T;

  { const hero = (ability, more) => tierOf({ ability, ...more }, { hero: true, boss: false, skill: ability !== 'basic' }), foe = (skill, boss) => tierOf({}, { hero: false, boss, skill });
    const up = [hero('basic', { dot: true }), hero('basic'), foe(false, false), hero('power_strike'), hero('basic', { crit: true }), hero('stagger'), hero('iron_wall'), foe(true, true)];
    ok('FS-1', up.every((t, i) => i === 0 || t > up[i - 1]), 'the tiers read ' + up.join() + ', want each over the last: a tick, a plain blow, a monster\'s, Power Strike (6 s), a crit, Stagger (10 s), Iron Wall (20 s), a boss\'s spell'); }

  { const q = M.Q.createFxQueue(), small = (i, u, more) => ({ id: 'fx_hit_physical', start: 1000 + i, life: 600, follow: u, by: 101, tier: T.monster, ...more });
    q.push({ id: 'fx_boss_impact', start: 900, life: 900, follow: 1, by: 103, tier: T.boss }, 'monster');
    q.push({ id: 'fx_level_up', start: 900, life: 900, follow: 1, tier: T.keep });
    for (let i = 0; i < 200; i++) q.push(small(i, 200 + i), 'monster');
    for (let i = 0; i < 20; i++) q.push(small(300 + i, 1), 'monster');
    const live = q.live(1350);
    ok('FS-2', live.length <= FX_ROOM.all && live.some((e) => e.id === 'fx_boss_impact') && live.some((e) => e.id === 'fx_level_up'), 'after two hundred small hits ' + live.length + ' are live and the boss\'s blow or the Level is gone');
    ok('FS-2', live.filter((e) => e.follow === 1 && e.tier === T.monster).length === FX_ROOM.small, 'one body wears ' + live.filter((e) => e.follow === 1 && e.tier === T.monster).length + ' small effects, want ' + FX_ROOM.small);
    const p = M.Q.createFxQueue();
    for (let i = 0; i < 12; i++) p.push(small(i, 1, { tier: T.strong }), 'self');
    ok('FS-2', p.live(1100).length === FX_ROOM.body, 'one body wears ' + p.live(1100).length + ' strong effects, want ' + FX_ROOM.body);
    const c = M.Q.createFxQueue();
    for (let i = 0; i < 9; i++) c.push(small(i, 1, { id: undefined, chip: { tone: 'blood', n: 5, seed: 1 } }), 'monster');
    ok('FS-2', c.live(1100).length === 9, 'chips are counted as effects on a body'); }

  const full = await fight(M), landed = await fight(M, {}, 260);
  const rat = { x: 14, y: 9 }, me = { x: 13, y: 9 }, mate = { x: 8, y: 9 };
  ok('FS-3', landed.on(rat).length >= 1 && full.on({ x: 15, y: 7 }).some((e) => e.id === 'fx_power_strike'), 'fixture: the full fight shows ' + landed.ids.join());

  { const f = await fight(M, { fxParty: on('strong') }), l = await fight(M, { fxParty: on('strong') }, 260);
    ok('FS-3', f.ids.filter((i) => i === 'fx_crossbow_bolt_projectile').length === 3, 'another hero\'s arrows went, so their hits land out of nowhere: ' + f.ids.join());
    const marks = ['fx_crossbow_bolt_impact', 'fx_hit_barbed_arrow', 'fx_hit_arrowfall'], bolts = (r) => r.ids.filter((i) => marks.includes(i)).length;   // the plain shot's, Barbed Arrow's, Arrowfall's: each its own (hunt-vfx.js)
    ok('FS-3', bolts(landed) === 3 && bolts(l) === 1 && l.ids.includes('fx_hit_arrowfall'), 'the ranger\'s three hits leave ' + bolts(landed) + ' marks at All and ' + bolts(l) + ' at Strong Abilities Only, want 3 and Arrowfall\'s alone');
    ok('FS-3', f.on(rat).length === full.on(rat).length && ['fx_power_strike', 'fx_hit_stagger'].every((x) => f.ids.filter((i) => i === x).length === 1) && f.on(me).length === full.on(me).length, 'the viewed hero\'s own effects or the monsters\' went with the party\'s: ' + f.ids.join() + ' of ' + full.ids.join()); }

  { const f = await fight(M, { fxBasic: flip(false) });
    ok('FS-4', f.on(rat).length === 1 && f.on(rat)[0].id === 'fx_target_lock' && !f.ids.includes('fx_hit_physical'), 'plain blows still leave ' + JSON.stringify([f.on(rat).map((e) => e.id), f.on(me).map((e) => e.id)]));
    ok('FS-4', full.on(rat).some((e) => e.id === 'fx_target_lock') && full.f.fx.some((e) => e.pixels && e.x === rat.x) && full.ids.includes('fx_hit_physical'), 'fixture: at On the plain blows leave ' + JSON.stringify(full.ids));
    ok('FS-4', f.ids.filter((i) => i === 'fx_crossbow_bolt_projectile').length === 3 && f.on(mate).some((e) => e.id === 'fx_boss_impact'), 'an arrow or the boss\'s blow went too: ' + f.ids.join());
    ok('FS-4', f.chips.length < full.chips.length && f.chips.every((c) => !(c.x === 14 && c.y === 9)), 'a plain blow still throws chips'); }

  { const n = (r) => r.chips.reduce((s, c) => s + c.chip.n, 0), less = await fight(M, { fxBits: on('less') }), off = await fight(M, { fxBits: on('off') });
    ok('FS-5', n(full) > 0 && n(less) > 0 && n(less) < n(full) && n(off) === 0 && off.chips.length === 0 && off.ids.length === full.ids.length, 'chips at Full, Reduced and Off: ' + [n(full), n(less), n(off)]);
    const map = M.MC.compileMap(M.MAPS.WORLD_MAPS.find((m) => m.id === 'millrace_sewer'), M.tables), view = { ox: 0, oy: 0, w: map.w * 32, h: map.h * 32 };
    const air = (r) => { const l = M.K.composeFrame(map, M.book, { t: 0, roofAlpha: {}, hero: null, bits: r.f.bits }, view, M.tables, 32).atmos; return [l.air.length, l.floor.length]; };
    const [a, b, c] = [full, less, off].map(air);
    ok('FS-5', a[0] > 5 && b[0] > 0 && b[0] < a[0] / 2 && c[0] === 0 && a[1] === c[1], 'the Sewer\'s motes at Full, Reduced and Off: ' + JSON.stringify([a, b, c]) + ' (motes, water)'); }

  { const f = await fight(M, { flashFx: flip(false) }, 30), g = await fight(M, {}, 30), boss = (r) => r.on({ x: 15, y: 7 }).map((e) => e.alpha), w = await fight(M, { flashFx: flip(false) }, 170), bw = boss(w);
    ok('FS-6', f.f.fx.find((e) => e.id === 'fx_boss_impact').alpha < 0.4 && g.f.fx.find((e) => e.id === 'fx_boss_impact').alpha === 1 && f.f.fx.find((e) => e.id === 'fx_level_up').alpha < 0.4, 'a strong effect comes in at ' + f.f.fx.filter((e) => e.id).map((e) => e.id + ' ' + e.alpha.toFixed(2)).join());
    ok('FS-6', M.PL.flashesOf(g.f.fx).length > 0 && M.PL.flashesOf(f.f.fx).length === 0, 'the ground is lit by ' + M.PL.flashesOf(g.f.fx).length + ' flashes at On and ' + M.PL.flashesOf(f.f.fx).length + ' at Off');
    const two = M.Q.createFxQueue(); for (const [i, tier] of [T.strong, T.boss, T.long].entries()) two.push({ id: 'fx_power_strike', start: 1000 + i, life: 400, follow: 1, by: 1, tier }, 'self');
    const { effectsAt } = await import(pathToFileURL(join(M.base, 'src/hunt-view/scene-fx.js')).href + V);
    const drawn = effectsAt(two.live(1300), 1300, { first: [], drawn: new Map([[1, { x: 1, y: 1 }]]), tl: { positionAt: () => null }, alphaOf: () => 1, soft: true }).map((e) => +e.alpha.toFixed(2));
    ok('FS-6', drawn.filter((x) => x > 0.5).length === 1 && drawn[1] > 0.5, 'three strong effects on one body show at ' + drawn.join() + ', want the boss\'s alone whole' + (bw.length ? '' : ' (none on the boss)')); }

  { const least = { fxSelf: on(0), fxPeer: on(0), fxMonster: on(0), fxMarks: on(50), fxParty: on('strong'), fxBasic: flip(false), fxBits: on('off'), flashFx: flip(false) };
    const f = await fight(M, least), tiles = (r) => JSON.stringify(r.f.marks.map((m) => [m.kind, m.tiles, m.x, m.y, m.fill]));
    ok('FS-7', full.f.marks.length > 0 && tiles(f) === tiles(full) && f.f.marks.every((m) => m.alpha >= 0.5), 'the danger marks at every setting\'s least are ' + tiles(f) + ' at ' + f.f.marks.map((m) => m.alpha) + ', want ' + tiles(full));
    const said = (r) => r.f.floats.map((x) => x.kind + ':' + x.text).sort().join();
    ok('FS-7', full.f.floats.length >= 6 && said(f) === said(full), 'the numbers and names read ' + said(f) + ', want ' + said(full));
    ok('FS-7', f.ids.includes('fx_level_up'), 'a Level is hidden with the effects');
    const { FX_ALPHA_ROW } = await import(pathToFileURL(join(M.base, 'src/data/fx-alpha.js')).href + V);
    ok('FS-7', M.FS.FX_SETS.every((s) => s.picks.every(([sw]) => sw !== FX_ALPHA_ROW.marks && !['fxMarks', 'flashFx', 'motion'].includes(sw.field))), 'a set writes Danger Marks, Flashing Effects or Reduced Motion'); }

  { const { cs } = full, mate = (await fight(M)).cs, row = (id) => M.SD.SETTINGS.find((r) => r.id === id), ctx = { character: cs, peers: () => [cs, mate], hud: {} }, one = row('fx.set'), now = () => M.SM.read(ctx, one);
    ok('FS-8', now() === 'full', 'a player who never picked reads ' + now());
    ok('FS-8', M.SM.write(ctx, one, 'min') && now() === 'min' && M.SM.read(ctx, row('fx.basic')) === false && M.SM.read(ctx, row('fx.party')) === 'strong' && M.SM.read(ctx, row('fx.bits')) === 'off' && M.SM.read(ctx, row('fx.peer')) === 30, 'Minimal is read back as ' + now());
    ok('FS-8', ['fxMarks', 'flashFx', 'motion'].every((f) => !(f in cs.record.residue)), 'the pick wrote ' + Object.keys(cs.record.residue).join());
    ok('FS-8', mate.record.residue.fxBasic && mate.record.residue.fxBasic.on === false, 'another open hero was not given the pick');
    const kept = M.RS.residueOf ? clone(cs.record.residue) : {};
    ok('FS-8', ['fxParty', 'fxBasic', 'fxBits'].every((f) => M.RS.RESIDUE_FIELDS.includes(f) && JSON.stringify(M.RS.sanitizeResidueField(f, kept[f])) === JSON.stringify(kept[f])) && M.RS.sanitizeResidueField('fxParty', on('none')) === undefined, 'the picks do not come back from the residue');
    M.SM.write(ctx, row('fx.basic'), true);
    ok('FS-8', now() === 'custom' && !M.SM.write(ctx, one, 'custom') && now() === 'custom', 'a setting moved by hand reads ' + now());
    M.SM.write(ctx, one, 'full');
    ok('FS-8', now() === 'full' && M.SM.read(ctx, row('fx.self')) === 100, 'Full after it reads ' + now());
    ok('FS-8', one.options.map((o) => [o.value, !!o.off].join(':')).join() === 'full:false,less:false,min:false,custom:true', 'the options are ' + JSON.stringify(one.options)); }
  { const { createMeleeHits } = await import(pathToFileURL(join(M.base, 'src/hunt-view/melee-hit.js')).href + V), { MELEE_LOOK: L } = await import(pathToFileURL(join(M.base, 'src/render/melee-marks.js')).href + V);
    const by = { role: 'tank', weapon: 'sword', skill: false, big: false, tier: T.basic, plain: true, lift: 0.5, owner: 'self', show: { party: 'all', basic: true, bits: 'full' } }, C = { x: 5, y: 5 };
    const ev = (more) => ({ type: 'dmg', u: 1, t: 101, amount: 9, ability: 'basic', ...more }), blow = (e, to, how) => { const m = createMeleeHits(), fx = m.land(ev(e), 1000, C, { x: C.x + to[0], y: C.y + to[1] }, { ...by, ...how }); return { m, fx, px: fx ? fx.paint([0, 0], 70, 1) : [] }; };
    const blade = (px) => px.filter((p) => p.tone === 'steel' || p.tone === 'steel-lit'), mid = (px) => [0, 1].map((i) => px.reduce((s, p) => s + (i ? p.y : p.x), 0) / Math.max(1, px.length));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
      const { m, px } = blow({}, [dx, dy]), arc = blade(px), hot = px.filter((p) => p.tone === 'ember'), along = (l) => { const [x, y] = mid(l); return (x * dx + y * dy) / Math.hypot(dx, dy); }, g = m.giveAt(101, 1001);
      ok('FS-9', arc.length > 40 && hot.length > 5 && along(hot) > 6 && Math.abs(along(arc)) < L.tank.r * 0.6, 'a blow to ' + [dx, dy] + ' draws ' + arc.length + ' pixels of blade at ' + mid(arc).map(Math.round) + ' and its sparks at ' + mid(hot).map(Math.round));
      ok('FS-9', g && g[0] * dx + g[1] * dy >= 3 && g.every(Number.isInteger) && m.giveAt(101, 1000 + L.giveMs) === null, 'the body struck to ' + [dx, dy] + ' gives ' + g + ' and then ' + m.giveAt(101, 1000 + L.giveMs));
      const wide = Math.max(...px.map((p) => Math.hypot(p.x, p.y)));
      ok('FS-9', wide < 40, 'a blow\'s marks reach ' + wide.toFixed(0) + ' art px, past the bodies round it'); }
    const no = [blow({ dot: true }, [1, 0]), blow({ burst: true }, [1, 0]), blow({ amount: 0 }, [1, 0]), blow({}, [3, 0]), blow({}, [1, 0], { role: 'ranger' }), blow({}, [1, 0], { role: 'monster' })];
    ok('FS-9', no.every((r) => !r.fx && !r.m.giveAt(101, 1001)), 'a tick, a gather, a blow that did no harm, one from afar, an arrow or a monster\'s bite is drawn as a melee blow: ' + no.map((r) => !!r.fx));
    const skill = blow({ ability: 'shield_bash' }, [1, 0], { skill: true, plain: false }), other = blow({}, [1, 0], { role: 'melee_dps' }), club = blow({}, [1, 0], { weapon: 'hammer' }), big = blow({}, [1, 0], { big: true });
    ok('FS-9', skill.fx && !blade(skill.px).length && skill.px.length > 10, 'an ability draws an arc over its own art, or no sparks');
    ok('FS-9', blade(other.px).length > 20 && blade(other.px).length < blade(blow({}, [1, 0]).px).length && other.m.giveAt(101, 1001)[0] < 4, 'the tank\'s blow is not the largest');
    ok('FS-9', !blade(club.px).length && club.px.some((p) => p.tone === 'dust') && club.px.length > 40, 'a hammer draws a blade\'s arc, or nothing');
    ok('FS-9', big.m.giveAt(101, 1001).join() === '1,0', 'a big body gives ' + big.m.giveAt(101, 1001));
    const ring = createMeleeHits(), two = [101, 102].map((t) => ring.land(ev({ t }), 1000, C, { x: 6, y: 5 }, by).paint([0, 0], 70, 1));
    ok('FS-9', blade(two[0]).length && !blade(two[1]).length && two[1].length, 'one swing at two foes draws ' + two.map((p) => blade(p).length) + ' pixels of blade, want one arc');
    /* on the real scene: the tank at 13,9 strikes the rat at 14,9 */
    const off = await fight(M, { fxBasic: flip(false) }), bare = await fight(M, { fxBits: on('off') }), dim = await fight(M, { fxSelf: on(0) }), mark = (r) => r.f.fx.filter((e) => e.pixels && e.x === rat.x && e.y === rat.y), body = (r) => r.f.units.find((u) => u.unit === 101);
    const px = (r) => mark(r).flatMap((e) => e.pixels(() => [0, 0])), hot = (r) => px(r).filter((p) => p.tone === 'ember').length;
    ok('FS-9', mark(full).length === 1 && body(full).recoil && body(full).recoil[0] >= 3 && !full.on(rat).some((e) => ['fx_weapon_trail', 'fx_melee_slash', 'fx_hit_blunt'].includes(e.id)), 'the tank\'s blow on the rat draws ' + mark(full).length + ' marks, moves it ' + body(full).recoil + ', beside ' + full.ids.join());
    ok('FS-9', mark(off).length === 0 && !(body(off).recoil && Math.hypot(...body(off).recoil) > 1.5), 'with Basic Attack Effects off it draws ' + mark(off).length + ' and moves the rat ' + body(off).recoil);
    ok('FS-9', hot(full) > 0 && px(bare).length > 0 && hot(bare) === 0, 'sparks at Particles Full and Off: ' + [hot(full), hot(bare)]);
    const least = { basic: false, party: 'strong', bits: 'off' }, few = { basic: true, party: 'strong', bits: 'less' }, slam = { skill: true, plain: false, tier: T.frequent }, seen = (how) => { const r = blow({}, [1, 0], how); return [blade(r.px).length > 0, r.px.some((p) => p.tone === 'ember'), !!r.m.giveAt(101, 1001)].join(); };
    ok('FS-9', [seen({ show: least }), seen({ ...slam, show: least })].every((s) => s === 'false,false,false'), 'Combat Effects at Minimal still draws a blow (arc, sparks, push): ' + [seen({ show: least }), seen({ ...slam, show: least })].join(' '));
    ok('FS-9', seen({ show: few }) === 'true,true,true' && seen({ show: few, owner: 'peer' }) === 'false,false,false', 'Reduced (arc, sparks, push) draws ' + seen({ show: few }) + ' for the viewed hero and ' + seen({ show: few, owner: 'peer' }) + ' for another');
    ok('FS-9', px(dim).length === 0, 'at 0 opacity it still paints ' + px(dim).length + ' pixels');
    const still = (r) => JSON.stringify([r.f.floats.map((x) => [x.text, x.x, x.y, x.age]), r.f.units.map((u) => [u.unit, u.x, u.y, u.bar])]);
    ok('FS-9', still(full) === still(off), 'a number, a place or a bar changed with the melee effect');
    const map = M.MC.compileMap(M.MAPS.WORLD_MAPS.find((m) => m.id === 'millrace_sewer'), M.tables), view = { ox: 0, oy: 0, w: map.w * 32, h: map.h * 32 };
    const at = (rec, calm) => { const l = M.K.composeFrame(map, M.book, { t: 0, roofAlpha: {}, hero: null, units: [{ ...body(full), bar: 0.5, recoil: rec }], stillIdle: calm }, view, M.tables, 32), d = l.sprites.find((x) => x.kind === 'unit'); return [d.x, l.bars.map((b) => b.x).join()]; };
    const [a, b, c] = [at(null, false), at([4, 0], false), at([4, 0], true)];
    ok('FS-9', b[0] - a[0] === 4 && c[0] - a[0] === 1 && a[1] === b[1], 'a rat pushed 4 px is drawn ' + (b[0] - a[0]) + ' over, ' + (c[0] - a[0]) + ' with Reduced Motion, its bar at ' + b[1] + ' from ' + a[1]); }
  { const { createStrongHits } = await import(pathToFileURL(join(M.base, 'src/hunt-view/strong-hit.js')).href + V), { POWER_LOOK: P } = await import(pathToFileURL(join(M.base, 'src/render/power-marks.js')).href + V);
    const show = { party: 'all', basic: true, bits: 'full' }, by = { tier: T.strong, big: false, lift: 0.5, owner: 'self', show }, A = { x: 5, y: 5 }, B = { x: 9, y: 5 };
    const ev = (more) => ({ type: 'dmg', u: 1, t: 101, amount: 9, ability: 'stagger', element: null, ...more }), land = (e, how, h = createStrongHits()) => h.land(ev(e), 1000, A, B, { ...by, ...how });
    const px = (e, age = 120) => e.paint([0, 0], age, 1), wide = (l) => Math.max(...l.map((p) => Math.abs(p.x))), tones = (l) => new Set(l.map((p) => p.tone)), hit = land({});
    ok('FS-10', hit && hit.first && hit.fx.length === 2 && px(hit.fx[0]).length > 80 && px(hit.fx[1]).length > 8 && hit.push.dx === 1 && hit.push.far === 2, 'a strong ability lands as ' + JSON.stringify(hit && [hit.first, hit.fx.map((e) => px(e).length), hit.push]));
    ok('FS-10', wide(px(land({}, { tier: T.long }).fx[0], 300)) > wide(px(hit.fx[0], 300)) + 6 && wide(px(land({}, { tier: T.long }).fx[0], P.lifeMs - 1)) < 48, 'an ability waited for longest opens no wider crown, or one past the pack');
    ok('FS-10', hit.fx.every((e) => e.life <= 600 && !px(e, P.lifeMs).length), 'its marks outstay 0.6 seconds');
    ok('FS-10', [['ember', 'ember'], ['frost', 'frost'], ['poison', 'venom']].every(([element, tone]) => tones(px(land({ element }).fx[0])).has(tone)) && !tones(px(hit.fx[0])).has('ember'), 'the crown is not in its element\'s tones');
    ok('FS-10', [land({}, { tier: T.frequent }), land({ dot: true }), land({ burst: true }), land({ amount: 0 })].every((r) => r === null), 'a quick ability, a tick, a gather or a blow that did no harm lands as a strong one');
    const pack = createStrongHits(), rings = [101, 102, 103].map((t) => land({ t }, {}, pack));
    ok('FS-10', rings.map((r) => [r.first, r.fx.length].join()).join(' ') === 'true,2 false,1 false,1', 'one landing on three foes: ' + rings.map((r) => [r.first, r.fx.length].join()).join(' '));
    const own = createStrongHits(); own.drawn({ u: 1, ability: 'stagger' });
    ok('FS-10', land({}, {}, own) === null && land({ ability: 'siege_bolt' }, {}, own) !== null, 'a big move is drawn landing twice, or takes the others\' landing');
    ok('FS-10', land({}, { show: { ...show, bits: 'off' } }) === null && px(land({}, { show: { ...show, bits: 'less' } }).fx[1]).length < px(hit.fx[1]).length && land({}, { big: true }).push.far === 1, 'Particles never reaches the landing, or a big body is thrown about');
    /* on the real scene: the viewed hero's Stagger and its party's Arrowfall on the queen */
    const queen = { x: 15, y: 7 }, ground = (r) => r.f.fx.filter((e) => e.pixels && e.lift === 0 && e.x === queen.x && e.y === queen.y).length, dim = await fight(M, { fxSelf: on(0) }, 90), all = await fight(M, {}, 90);
    ok('FS-10', ground(all) >= 1 && ground(all) <= 2 && ground(dim) === ground(all) - 1, 'the strong abilities on the queen open ' + ground(all) + ' crowns, ' + ground(dim) + ' with the hero\'s own effects at 0');
    ok('FS-10', all.f.kick && (all.f.kick.x || all.f.kick.y), 'the viewed hero\'s strong ability never moves the screen: ' + JSON.stringify(all.f.kick)); }
  return fails;
}

const Q = 'src/hunt-view/fx-queue.js', MUTANTS = [
  ['a six second ability counts as strong (FS-1)', 'src/data/fx-tier.js', 'strong: 10000', 'strong: 4000'],
  ['the oldest goes first whatever it is (FS-2)', Q, 'tierOfFx(b) < tierOfFx(a) || (tierOfFx(b) === tierOfFx(a) && b.start < a.start)', 'b.start < a.start'],
  ['a body wears any number of small effects (FS-2)', Q, 'small.length > FX_ROOM.small', 'false'],
  ['Party Effects hides nothing (FS-3)', Q, "owner === 'peer' && e.tier < STRONG_FROM", 'false'],
  ['Party Effects takes the arrows in the air (FS-3)', Q, ' && e.tx === undefined', ''],
  ['Party Effects hides the viewed hero\'s own (FS-3)', Q, "show.party === 'strong' && owner === 'peer'", "show.party === 'strong'"],
  ['a plain blow keeps its mark (FS-4)', Q, 'if (!show.basic && e.tier <= FX_TIER.monster && e.plain) return true;', ''],
  ['the arrow goes with the mark (FS-4)', 'src/hunt-view/scene.js', 'PROJECTILE.flightMs, ev.u, ev.u, tier);', 'PROJECTILE.flightMs, ev.u, ev.u, tier, plain);'],
  ['Particles Off throws chips (FS-5)', Q, "if (e.chip && show.bits === 'off') return true;", ''],
  ['Particles never reaches the air (FS-5)', 'src/world/core/compose.js', ', bits: state.bits,', ','],
  ['the ground still flashes (FS-6)', 'src/world/core/pool-light.js', '!e.id || e.calm ||', '!e.id ||'],
  ['a strong ability flashes in whole (FS-6)', 'src/hunt-view/scene-fx.js', 'e.tier >= FLASH_FROM', 'e.tier > 8'],
  ['bright effects pile up with flashes off (FS-6)', 'src/hunt-view/scene-fx.js', '? 1 : UNDER)', '? 1 : 1)'],
  ['a set turns the danger marks down (FS-7)', 'src/data/fx-sets.js', '[FX_ALPHA_ROW.self, self],', '[FX_ALPHA_ROW.self, self], [FX_ALPHA_ROW.marks, 50],'],
  ['Monster Spell Effects at 0 hides the danger marks (FS-7)', 'src/hunt-view/scene.js', 'alpha: read.fx ? read.fx.marks : 1', 'alpha: read.fx ? read.fx.monster : 1'],
  ['the numbers go with Basic Attack Effects (FS-7)', 'src/hunt-view/scene.js', 'if (!read.shown(type, isBoss(u), u, by)) return;', 'if (!read.shown(type, isBoss(u), u, by) || !read.show.basic) return;'],
  ['a quick ability lands as a strong one (FS-10)', 'src/hunt-view/strong-hit.js', 'by.tier < STRONG_FROM || ', ''],
  ['a tick lands as a strong ability (FS-10)', 'src/hunt-view/strong-hit.js', 'ev.dot || ', ''],
  ['every foe opens a crown (FS-10)', 'src/hunt-view/strong-hit.js', 'landed.get(ev.u) !== key', 'true'],
  ['a big move lands twice (FS-10)', 'src/hunt-view/strong-hit.js', ' || (drawn.has(ev.u) && drawn.get(ev.u).has(ev.ability))', ''],
  ['Particles never reaches the shards (FS-10)', 'src/hunt-view/strong-hit.js', 'CHIPS_AT[by.show.bits] / CHIPS_AT.full', '1'],
  ['a boss is thrown by an ability (FS-10)', 'src/hunt-view/strong-hit.js', 'by.big ? 1 : PUSH', 'PUSH'],
  ['the crown is one color for every element (FS-10)', 'src/hunt-view/strong-hit.js', 'POWER_TONES[ev.element] || ', ''],
  ['the longest abilities open no wider crown (FS-10)', 'src/render/power-marks.js', 'S = long ? L.long : L.strong, k', 'S = L.strong, k'],
  ['the crown never goes (FS-10)', 'src/render/power-marks.js', 'if (!(k >= 0) || k >= 1) return [];', ''],
  ['the scene never opens the crown (FS-10)', 'src/hunt-view/scene.js', 'for (const e of hard.fx) push(e);', ''],
  ['a strong ability never moves the screen (FS-10)', 'src/hunt-view/scene.js', 'if (hard.first && ev.u === read.viewed) kicks.push({ at: land, amp: SCREEN_KICK.dealt });', ''],
  ['the arc is never turned to the swing (FS-9)', 'src/render/melee-marks.js', 'a0 = Math.atan2(hit.dy, hit.dx)', 'a0 = 0'],
  ['a struck body stays pushed (FS-9)', 'src/render/melee-marks.js', 'if (!(age >= 0) || age >= MELEE_LOOK.giveMs) return null;', 'if (age >= MELEE_LOOK.giveMs) return [1, 0];'],
  ['every foe of one swing gets an arc (FS-9)', 'src/hunt-view/melee-hit.js', '!ev.follow && swings.get(ev.u) !== at', '!ev.follow'],
  ['an arrow draws a blade (FS-9)', 'src/hunt-view/melee-hit.js', '!ROLES.has(/** @type {string} */ (by.role)) || ', ''],
  ['a blow from afar draws a blade (FS-9)', 'src/hunt-view/melee-hit.js', 'd > BESIDE || ', ''],
  ['a tick is a blow (FS-9)', 'src/hunt-view/melee-hit.js', 'ev.dot || ', ''],
  ['a boss is thrown about (FS-9)', 'src/hunt-view/melee-hit.js', 'by.big ? 1 : ', ''],
  ['Basic Attack Effects never reaches the push (FS-9)', 'src/hunt-view/melee-hit.js', ' || hiddenFx({ tier: by.tier, plain: by.plain }, by.owner, by.show)', ''],
  ['Particles never reaches the sparks (FS-9)', 'src/hunt-view/melee-hit.js', 'sparks: share,', 'sparks: 1,'],
  ['Minimal still pushes the monsters (FS-9)', 'src/hunt-view/melee-hit.js', 'if (share > 0) given.set(', 'given.set('],
  ['the old spark is drawn under the arc (FS-9)', 'src/hunt-view/scene.js', 'blades || (own && plain && !ev.element && !ev.crit) ? null : id', 'id'],
  ['the struck body never moves (FS-9)', 'src/hunt-view/scene.js', 'under || hero ? null : melee.giveAt(u, now)', 'null'],
  ['Reduced Motion pushes it as far (FS-9)', 'src/world/core/compose.js', 'state.stillIdle === true ? u.recoil.map(Math.sign) : u.recoil', 'u.recoil'],
  ['a pick reads Full for ever (FS-8)', 'src/shell/settings-model.js', 'return at ? at.id : b.other;', 'return b.sets[0].id;'],
  ['Party Effects is lost on a reload (FS-8)', 'src/session/residue.js', '  fxParty: wordPick(FX_PARTY),', '  fxPartyX: wordPick(FX_PARTY),'],
];

async function main() {
  const run = async (base) => rules(Object.assign(await load(base), { base }));
  if (!process.argv.includes('--mutate')) {
    const fails = await run(ROOT);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'fx-settings: ' + fails.length + ' RED' : 'fx-settings: small effects go first, each setting hides what it says, and no setting hides a danger mark, a number or an attack\'s name');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(async () => run(ROOT));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-fxset-'));
    try {
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => run(tmp)), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log('fx-settings --mutate: ' + counts.caught + '/' + MUTANTS.length + ' caught, ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS');
  process.exit(exitOf(counts));
}
main();
