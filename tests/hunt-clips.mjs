#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-clips.mjs — THE ANIMATION HOOK: A CLIP PLAYS ONLY ON ITS EVENT, AND ONLY ON A FACING IT HAS.
//
//   node tests/hunt-clips.mjs           the rules
//   node tests/hunt-clips.mjs --mutate  every planted defect must turn a NAMED rule RED; a copy that cannot load, a throw or a line with
//                                       no HC id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//
// mutant-anchors: src/hunt-view/clip-hook.js src/world/core/facing.js src/hunt-view/scene.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/
//
// The REAL timeline (src/hunt-view/timeline.js), scene (scene.js) and hook (clip-hook.js) over the SHIPPED atlas
// manifests, driven by hand-made server batches (CLAUDE.md §1: the client only shows what the timeline says happened):
//   HC-1  THE FACING RULE (core/facing.js clipFacing), over every shipped sprite's swing, flinch and fall and every one of
//         the eight facings: the answer is the unit's own facing when the clip has it, else a facing the clip HAS no more
//         than `reach` 45° steps round, else none. Never the south clip for a missing north, never a facing the clip lacks.
//   HC-2  NO CLIP ON A FACING THE SPRITE LACKS: every unit drawn in a one-shot clip at every instant of a fight draws a facing
//         that clip has, exactly (no book fallback reached); the rat facing north with its north three flinches taken out
//         (tests/_art-without.mjs: every shipped combatant has one near every facing now) gives the 1 art px recoil instead, and the rat king facing south swings in its own drawn south (its swing came with batch 7, 2026-12-06; a neighbour stood in until then).
//   HC-3  NO CLIP WITHOUT ITS EVENT: with no events nobody swings, flinches or falls; a blow's swing shows its `hit` frame at
//         the blow's own instant, winds up only while the blow is queued, and ends with its frames; a blow a rebase drops
//         takes its wind-up with it; a status tick and a heal on a friend move nobody, a follow-through swings nobody; a
//         fall starts at its kill, never before, and lies as its corpse in a facing the fall has.
//   HC-9  A MONSTER'S SPECIAL BLOW WINDS UP (hunt-motion.js SKILL_MOTION.monster): longer than its plain swing, its blow frame on the event.
//   HC-10 A BOW SHOOTS THE WAY IT IS DRAWN (STANCE aim): the looks whose north and south shots lose the bow aim east or west.
//   HC-8  AN ABILITY'S OWN CLIP (clip-hook.js H8): the scythe's pull and spin play a look's `reap` and `circle` where it has them.
//   HC-12 A LEAP AND A GATHER (big-moves.js): a leap is one swing that lands with the hero, a gathering Fireball one cast and one blast.
//   HC-7  THE KNIGHT STRIKES WITH THE SWORD (Tyler 2026-12-20: "the animation attacks with the shield more than the sword in some angles"):
//         its south-east and south-west swings are the a1 r1 sword thrusts (the r2 rolls punched out the shield arm and flung the shield),
//         and its north-west swing, like the Dawnward's, is the 12-24 redraw (the earlier rolls punched with an empty hand). Its east swing is the 12-20 re-roll
//         (sword raised and thrust at the foe), not brief 40's, which drew the sword back and shoved the shield out.
//   HC-11 EVERY REDRAW IS IN THE GAME (tools/world-art/clip-picks-2026-12-24.mjs): its facing is in the shipped atlas, frame for frame, and the
//         sheet names its raw roll. The wyverns and the pit rat, which had no flinch at all, have one on all eight facings.
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { withoutFacings } from './_art-without.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = sourceQuery(ROOT);

async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href + V);
  const M = {
    T: await u('src/hunt-view/timeline.js'), S: await u('src/hunt-view/scene.js'), H: await u('src/hunt-view/clip-hook.js'),
    F: await u('src/world/core/facing.js'), B: await u('src/world/core/book.js'), SETS: await u('src/data/world/atlas-sets.js'),
    MO: await u('src/data/hunt-motion.js'),
    /* the drawing the Rat wears (src/data/monster-art.js) */
    RAT: (await u('src/data/monster-art.js')).HUNT_ART_ALIAS.rat || 'rat',
  };
  const manifests = {};
  for (const set of M.SETS.ATLAS_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8')));
  M.manifests = manifests;
  M.book = M.B.createBook(manifests);
  return M;
}

const S0 = 5000000;   // server clock; the client clock is the same number (offset 0, no playback delay)
const RING = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
const steps = (a, b) => { const d = Math.abs(RING.indexOf(a) - RING.indexOf(b)); return Math.min(d, 8 - d); };
const drawn = (u) => u.diag || u.dir;

/* One fight: the knight (unit 1) and the monsters `mons` ({ u, kind, x, y, from?: [x, y] }), the batch's events, and a scene. */
function fight(M, mons, events, hero = { outfit: 'knight', role: 'tank' }) {
  const tl = M.T.createTimeline({ delayMs: 0, tileMs: 312 });
  const track = [{ u: 1, x: 10, y: 10, atMs: S0 - 9000 }];
  for (const m of mons) {
    if (m.from) track.push({ u: m.u, x: m.from[0], y: m.from[1], atMs: S0 - 9000 });
    track.push({ u: m.u, x: m.x, y: m.y, atMs: S0 - 8000 });
  }
  if (hero.track) track.push(...hero.track);
  const units = { 1: ['knight', 200, 200] };
  for (const m of mons) units[m.u] = [m.kind, 50, 50];
  tl.ingest({ serverNowMs: S0 - 9000, fromMs: S0 - 9000, units, track, events: events.map((e, i) => Object.assign({ id: 'e' + i }, e)) }, S0 - 9000);
  const read = () => ({
    units: new Map(mons.map((m) => [m.u, { kind: m.kind, side: 'monster', hp: 50, hpMax: 50, alive: true }])),
    heroes: new Map([[1, { name: 'Brannoc', role: hero.role, seat: 0, outfit: hero.outfit, look: 'outfit_' + hero.outfit, hp: 200, hpMax: 200 }]]),
    people: new Map(), viewed: 1, viewedShield: 0, poseAtMs: null, entrance: null, huntName: null, huntFromMs: null,
    self: null, look: 'outfit_' + hero.outfit, dye: null, level: null, title: null, shown: () => true,
  });
  const scene = M.S.createHuntScene({ timeline: tl, book: M.book, read });
  tl.subscribe((ev) => scene.onEvent(ev, S0));
  return { tl, scene, at(now) { tl.advance(now); const f = scene.frame(now); return [f.hero, ...f.units].filter(Boolean); } };
}
const unit = (list, u) => list.find((d) => d.unit === u);
const SHOTS = ['attack', 'skill', 'hit', 'death', 'corpse'];

async function rules(M) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + ': ' + msg); };

  { // HC-1: the pure rule over every shipped clip
    let n = 0, bad = null;
    for (const [id, s] of Object.entries(M.book.sprites)) {
      for (const name of ['attack', 'hit', 'death']) {
        const c = s.anims && s.anims[name];
        if (!c) continue;
        for (const want of RING) for (const reach of [0, 1, 4]) for (const [hx, hy] of [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]) {
          const dir = want.length === 2 ? want[0] : want, diag = want.length === 2 ? want : null;
          const f = M.F.clipFacing(c.dirs, dir, diag, reach, hx, hy);
          n++;
          if (c.dirs[want] && f !== want) bad = bad || [id, name, want, reach, f, 'its own facing'];
          else if (f !== null && (!c.dirs[f] || steps(f, want) > reach)) bad = bad || [id, name, want, reach, f, 'a facing it lacks or too far'];
          else if (f === null && reach >= 4) bad = bad || [id, name, want, reach, f, 'none at all'];
        }
      }
    }
    ok('HC-1', n > 1000 && !bad, 'the facing rule broke on ' + JSON.stringify(bad) + ' (' + n + ' cases)');
    const ratHit = M.B.createBook(withoutFacings(M.manifests, M.RAT, 'hit', ['n', 'ne', 'nw'])).sprite(M.RAT).anims.hit;
    ok('HC-1', ratHit && !ratHit.dirs.n && M.F.clipFacing(ratHit.dirs, 'n', null, M.H.CLIP_RULES.reach, 0, -1) === null,
      'the rat facing north has no flinch within reach: the rule must answer none, never its south clip');
    ok('HC-1', M.F.clipFacing({ s: [1], e: [1] }, 's', 'se', 1, 1, 0.9) === 'e' && M.F.clipFacing({ s: [1], e: [1] }, 's', 'se', 1, 0.9, 1) === 's',
      'a diagonal between two drawn facings takes the one nearer its heading');
  }

  { // HC-2: a whole fight, every instant: a one-shot only on a facing its clip has
    const mons = [
      { u: 101, kind: 'rat', x: 12, y: 10, from: [12, 11] },        // walked north onto its tile: faces north; two tiles off, past a melee blow's own push (melee-hit.js)
      { u: 102, kind: 'rat_king', x: 10, y: 9 },                     // north of the knight: swings south at it
      { u: 103, kind: 'slime', x: 9, y: 10 },                        // west of the knight
    ];
    const ev = [
      { type: 'dmg', atMs: S0 + 1000, u: 1, t: 101, amount: 6, ability: 'basic', element: null },
      { type: 'dmg', atMs: S0 + 1500, u: 102, t: 1, amount: 9, ability: 'basic', element: null },
      { type: 'dmg', atMs: S0 + 2000, u: 103, t: 1, amount: 4, ability: 'basic', element: null },
      { type: 'dmg', atMs: S0 + 2500, u: 1, t: 103, amount: 7, ability: 'basic', element: null },
      { type: 'kill', atMs: S0 + 3000, u: 1, t: 103 },
      { type: 'dmg', atMs: S0 + 3500, u: 1, t: 102, amount: 7, ability: 'basic', element: null },
      { type: 'kill', atMs: S0 + 4000, u: 1, t: 102 },
    ];
    const N = Object.assign({}, M, { book: M.B.createBook(withoutFacings(M.manifests, M.RAT, 'hit', ['n', 'ne', 'nw'])) });
    const f = fight(N, mons, ev);
    let bad = null, recoiled = false, ratHit = false, kingSwing = null;
    for (let now = S0 + 500; now <= S0 + 7000 && !bad; now += 7) {
      for (const d of f.at(now)) {
        if (d.unit === 101 && d.anim === 'hit') ratHit = true;
        if (d.unit === 101 && d.recoil) recoiled = true;
        if (d.unit === 102 && d.anim === 'attack') kingSwing = drawn(d);
        if (!SHOTS.includes(d.anim)) continue;
        const dirs = N.book.sprite(d.id).anims[d.anim].dirs;
        if (!dirs[drawn(d)]) bad = { now, unit: d.unit, id: d.id, anim: d.anim, facing: drawn(d), has: Object.keys(dirs) };
      }
    }
    ok('HC-2', !bad, 'a one-shot drew a facing its clip does not have: ' + JSON.stringify(bad));
    ok('HC-2', !ratHit && recoiled, 'the rat facing north must recoil, never flinch in a clip it lacks: ' + JSON.stringify({ ratHit, recoiled }));
    ok('HC-2', kingSwing === 's', 'the rat king swinging south swings in its own drawn south (batch 7, 2026-12-06: d7-a; before it a neighbour stood in), got ' + kingSwing);
  }

  { // HC-3: the timeline drives every clip
    const quiet = fight(M, [{ u: 101, kind: 'rat', x: 11, y: 10 }], []);
    let moved = null;
    for (let now = S0; now <= S0 + 3000 && !moved; now += 16) for (const d of quiet.at(now)) if (SHOTS.includes(d.anim) || d.recoil) moved = [now, d.unit, d.anim];
    ok('HC-3', !moved, 'nobody may swing, flinch or fall with no event: ' + JSON.stringify(moved));

    const T = S0 + 2000;
    const blow = { type: 'dmg', atMs: T, u: 101, t: 1, amount: 9, ability: 'basic', element: null };
    const atk = M.book.sprite(M.RAT).anims.attack, lead = (atk.hit * 1000) / atk.fps, span = (M.book.frames(M.RAT, 'attack', 'w') * 1000) / atk.fps;
    const f = fight(M, [{ u: 101, kind: 'rat', x: 11, y: 10 }], [blow]);
    const r = (now) => unit(f.at(now), 101), k = (now) => unit(f.at(now), 1);
    const before = r(T - lead - 5), first = r(T - lead + 5), onBlow = r(T + 1), done = r(T - lead + span + 5);
    ok('HC-3', before && before.anim !== 'attack', 'no swing before its wind-up: ' + JSON.stringify(before && before.anim));
    ok('HC-3', first && first.anim === 'attack' && first.frame === 0 && drawn(first) === 'w', 'the swing winds up from frame 0, toward the knight (west): ' + JSON.stringify(first && [first.anim, first.frame, drawn(first)]));
    ok('HC-3', onBlow && onBlow.anim === 'attack' && onBlow.frame === atk.hit, 'the swing shows its hit frame at the blow\'s own instant: ' + JSON.stringify(onBlow && [onBlow.anim, onBlow.frame, atk.hit]));
    ok('HC-3', done && done.anim !== 'attack', 'the swing ends with its frames: ' + JSON.stringify(done && done.anim));
  { // HC-5 (H5): a skill blow plays its role's held wind-up (hunt-motion.js SKILL_MOTION), its blow frame still on the event
    const T = S0 + 2000;
    const seq = M.MO.SKILL_MOTION.tank, katk = M.book.sprite('outfit_knight').anims.attack;
    const lead = (seq.indexOf(katk.hit) * 1000) / katk.fps;
    const f = fight(M, [{ u: 101, kind: 'rat', x: 11, y: 10 }], [{ type: 'dmg', atMs: T, u: 1, t: 101, amount: 9, ability: 'power_strike', element: null }]);
    const k = (now) => unit(f.at(now), 1);
    const start = k(T - lead + 5), onBlow = k(T + 1);
    ok('HC-5', lead > (katk.hit * 1000) / katk.fps && start && start.anim === 'attack' && start.frame === seq[0],
      'a skill winds up longer than a basic swing, from its first frame: ' + JSON.stringify(start && [start.anim, start.frame, lead]));
    ok('HC-5', onBlow && onBlow.anim === 'attack' && onBlow.frame === katk.hit, 'the skill\'s blow frame shows on its event: ' + JSON.stringify(onBlow && [onBlow.anim, onBlow.frame]));
  }
  { // HC-9 (2026-12-24): a monster's spell or special blow winds up longer than its plain swing, its blow frame still on the event
    const T = S0 + 2000, seq = M.MO.SKILL_MOTION.monster, ratk = M.book.sprite(M.RAT).anims.attack;
    const start = (ability) => unit(fight(M, [{ u: 101, kind: 'rat', x: 11, y: 10 }], [{ type: 'dmg', atMs: T, u: 101, t: 1, amount: 9, ability, element: null }]).at(T - (ratk.hit * 1000) / ratk.fps - 60), 101);
    const special = start('web_spit'), basic = start('basic');
    ok('HC-9', seq && seq.indexOf(ratk.hit) > ratk.hit && special && special.anim === 'attack' && basic && basic.anim !== 'attack',
      'a monster\'s special blow must be winding up while a plain one still stands: ' + JSON.stringify([special && special.anim, basic && basic.anim]));
  }
  { // HC-10 (2026-12-24): the bows that loose cleanly east and west only (hunt-motion.js STANCE) aim there, and the art has both facings
    for (const id of ['outfit_bellfounder_bow', 'outfit_pyre_sworn_bow', 'outfit_frost_reaver_bow']) {
      const st = M.MO.STANCE[id], atk = M.book.sprite(id).anims.attack;
      ok('HC-10', st && st.aim.join() === 'e,w' && st.aim.every((d) => atk.dirs[d] && st.muzzle[d]), id + ' must aim east or west, from facings its shot is drawn in: ' + JSON.stringify(st));
    }
  }
  { // HC-6 (H6, lane/combat-anim-art): a sprite with a drawn skill clip plays it on a skill blow, its blow frame on the event; a basic blow swings
    const T = S0 + 2000, sk = M.book.sprite('outfit_berserker').anims.skill;
    const b = (ability) => fight(M, [{ u: 101, kind: 'rat', x: 11, y: 10 }], [{ type: 'dmg', atMs: T, u: 1, t: 101, amount: 9, ability, element: null }], { outfit: 'berserker', role: 'melee_dps' });
    const onBlow = unit(b('cleave').at(T + 1), 1), basic = unit(b('basic').at(T + 1), 1);
    ok('HC-6', sk && onBlow && onBlow.anim === 'skill' && onBlow.frame === sk.hit, 'the berserker\'s skill plays its own cross-slash clip on its blow frame: ' + JSON.stringify(onBlow && [onBlow.anim, onBlow.frame]));
    ok('HC-6', basic && basic.anim === 'attack', 'a basic blow keeps the swing: ' + JSON.stringify(basic && basic.anim));
  }
  { // HC-12 A LEAP AND A GATHER (big-moves.js HM-3): a leaping hero is in the air, weapon raised, and its one swing comes down as it lands; a mage whose
    // Fireball gathers casts once, and the blast is one, drawn where it goes off, never a burst on every monster at once
    const T = S0 + 2000, mons = [{ u: 101, kind: 'rat', x: 15, y: 10 }, { u: 102, kind: 'rat', x: 15, y: 11 }], land = 520, boom = 1060;
    const strip = (d) => d && [d.anim, d.frame, d.hop || 0];
    const leap = fight(M, mons, [{ type: 'cast', atMs: T, u: 1, t: 101, ability: 'anvil_drop', leap: land }, { type: 'dmg', atMs: T + land, hitMs: T, u: 1, t: 101, amount: 9, ability: 'anvil_drop' }],
      { outfit: 'berserker', role: 'melee_dps', track: [{ u: 1, x: 14, y: 10, atMs: T, dur: land, pull: true }] });
    const [off, up, down, stood] = [T - 40, T + land / 2, T + land + 1, T + land + 900].map((t) => unit(leap.at(t), 1)), hit = M.book.sprite('outfit_berserker').anims.attack.hit ?? 3;
    ok('HC-12', off && !off.hop && !/attack|skill/.test(off.anim) && up.hop > 20 && up.anim === 'attack' && up.x > 11 && up.x < 13 && !down.hop && down.x === 14 && /attack|skill/.test(down.anim) && down.frame >= 2 && !stood.hop && stood.anim !== 'attack',
      'one leap, raised, landing on its blow (frame ' + hit + '): ' + JSON.stringify([off, up, down, stood].map(strip)));
    const cast = (over) => fight(M, mons, [{ type: 'cast', atMs: T, u: 1, t: 101, ability: 'fireball', ...(over ? { gather: { x: 15, y: 10 } } : {}) },
      ...mons.map((m) => ({ type: 'dmg', atMs: T + (over ? boom : 0), u: 1, t: m.u, amount: 9, ability: 'fireball', element: 'fire', ...(over ? { hitMs: T, burst: true } : {}) }))], { outfit: 'sorcerer', role: 'mage' });
    const g = cast(true), poses = Array.from({ length: 60 }, (_, i) => unit(g.at(T - 300 + i * 30), 1)), late = poses.slice(38).filter((d) => /attack|skill/.test(d.anim)).length;
    ok('HC-12', poses.some((d) => /attack|skill/.test(d.anim)) && late === 0, 'the mage casts once, not again as it goes off: ' + late + ' frames of a second cast');
    const drawnAt = (f, t) => { f.at(t - 40); f.tl.advance(t); return f.scene.frame(t).fx; };
    const bursts = drawnAt(cast(true), T + boom + 40).filter((e) => e.id === 'fx_fire_rune_burst').length, plain = drawnAt(cast(false), T + 40).filter((e) => e.id === 'fx_fire_rune_burst').length, one = drawnAt(cast(true), T + boom + 40).filter((e) => e.pixels).length;
    ok('HC-12', bursts === 0 && plain === 2 && one === 1, 'one blast for a gather, a burst on each for a plain Fireball: ' + JSON.stringify([bursts, plain, one]));
  }

  { // HC-8 (H8): a look drawn with an ability's own clip plays it for that ability, on its own blow frame; a look without it swings as ever
    const T = S0 + 2000, bz = M.book.sprite('outfit_berserker').anims, spun = { ...bz.attack, fps: 16, hit: 0 };
    const own = { ...M.book, sprite: (id) => { const s = M.book.sprite(id); return id === 'outfit_berserker' ? { ...s, anims: { ...s.anims, reap: bz.attack, circle: spun } } : s; },
      frames: (id, a, d) => M.book.frames(id, id === 'outfit_berserker' && (a === 'reap' || a === 'circle') ? 'attack' : a, d) };
    const at = (book, ability, now) => unit(fight(Object.assign({}, M, { book }), [{ u: 101, kind: 'rat', x: 11, y: 10 }],
      [{ type: 'dmg', atMs: T, u: 1, t: 101, amount: 9, ability, element: null }], { outfit: 'berserker', role: 'melee_dps' }).at(now), 1);
    const seen = (d) => d && d.anim + ' ' + d.frame, got = [at(own, 'reap', T + 1), at(own, 'far_hook', T - 5), at(own, 'full_circle', T + 1), at(own, 'harvest_ring', T + 130), at(own, 'full_circle', T - 20)].map(seen);
    const hit = bz.attack.hit;
    ok('HC-8', got[0] === 'reap ' + hit && got[1] === 'reap ' + (hit - 1) && got[2] === 'circle 0' && got[3] === 'circle 2' && !/circle/.test(got[4]),
      'the pull and the spin play their own clips, each blow frame on its event: ' + JSON.stringify(got));
    /* H10: on its own hook the hero holds that throw the whole way, whatever it strikes meanwhile, and its feet never run */
    const ride = fight(Object.assign({}, M, { book: own }), [{ u: 101, kind: 'rat', x: 15, y: 10 }],
      [{ type: 'dmg', atMs: T, u: 1, t: 101, amount: 9, ability: 'far_hook', element: null }, { type: 'dmg', atMs: T + 100, u: 1, t: 101, amount: 9, ability: 'basic', element: null }],
      { outfit: 'berserker', role: 'melee_dps', track: [{ u: 1, x: 14, y: 10, atMs: T, dur: 320, pull: true }] });
    const poses = [5, 60, 120, 180, 240, 310].map((ms) => unit(ride.at(T + ms), 1));
    ok('HC-8', poses.every((d, i) => d && d.anim === 'reap' && d.x > 10 && d.x < 14 && (!i || (d.x > poses[i - 1].x && d.frame >= poses[i - 1].frame))),
      'a hook\'s ride is one throw, held to the landing: ' + JSON.stringify(poses.map((d) => d && [d.anim, d.frame, d.x])));
    /* killed on the chain, the body still slides in to where the chain sets it down, with no jump */
    const caught = fight(M, [{ u: 101, kind: 'rat', x: 15, y: 10 }], [{ type: 'kill', atMs: T + 100, u: 1, t: 101 }],
      { outfit: 'berserker', role: 'melee_dps', track: [{ u: 101, x: 11, y: 10, atMs: T, dur: 320, pull: true }] });
    const path = Array.from({ length: 40 }, (_, i) => unit(caught.at(T + i * 16), 101)), leaps = path.map((d, i) => (i ? Math.abs(d.x - path[i - 1].x) : 0));
    ok('HC-8', path[39].under && path[39].x === 11 && Math.max(...leaps) < 0.35, 'a monster killed on the chain lies where it lands: at ' + path[39].x + ', ' + Math.max(...leaps).toFixed(2) + ' tiles its longest frame');
    const plain = [at(own, 'cleave', T + 1), at(M.book, 'reap', T + 1), at(own, 'basic', T + 1)].map((d) => d && d.anim);
    ok('HC-8', plain[0] === 'skill' && plain[1] === 'skill' && plain[2] === 'attack', 'another ability, or a look without the clip, plays as before: ' + JSON.stringify(plain));
  }
    const knight = k(T + 1);
    ok('HC-3', knight && knight.anim === 'hit' && knight.frame === 0 && M.book.sprite('outfit_knight').anims.hit.dirs[drawn(knight)],
      'the knight flinches from the blow\'s instant in a facing its flinch has: ' + JSON.stringify(knight && [knight.anim, knight.frame, drawn(knight)]));

    const g = fight(M, [{ u: 101, kind: 'rat', x: 11, y: 10 }], [blow]);
    const wound = unit(g.at(T - 100), 101);
    g.tl.rebase(T - 150, new Map());
    const after = [T - 90, T + 1, T + 200].map((now) => unit(g.at(now), 101)), struck = unit(g.at(T + 50), 1);
    ok('HC-3', wound && wound.anim === 'attack' && after.every((d) => d && d.anim !== 'attack') && struck && struck.anim !== 'hit',
      'a blow a rebase drops takes its wind-up and its flinch with it: ' + JSON.stringify([wound && wound.anim, after.map((d) => d && d.anim), struck && struck.anim]));

    const noise = fight(M, [{ u: 101, kind: 'rat', x: 11, y: 10 }, { u: 102, kind: 'rat', x: 12, y: 10 }], [
      { type: 'dmg', atMs: T, u: 102, t: 101, amount: 3, ability: 'rend', element: null, dot: true },
      { type: 'cast', atMs: T + 1600, u: 101, t: 102, ability: 'rat_heal' },
    ]);
    let stirred = null;
    for (let now = T - 1000; now <= T + 2600 && !stirred; now += 10) {
      for (const d of noise.at(now)) if (d.unit !== 1 && (SHOTS.includes(d.anim) || d.recoil)) stirred = [now, d.unit, d.anim, !!d.recoil];
    }
    ok('HC-3', !stirred, 'a status tick and a cast on a friend move nobody: ' + JSON.stringify(stirred));
    /* a follow-through's second number lands on a second monster (it may flinch), but its dealer swung once */
    const foes = () => true;
    ok('HC-3', M.H.swingerOf({ type: 'dmg', u: 1, t: 102, amount: 4, follow: true }, foes) === null && M.H.swingerOf({ type: 'dmg', u: 1, t: 102, amount: 4, dot: true }, foes) === null
      && M.H.swingerOf({ type: 'dmg', u: 1, t: 102, amount: 4 }, foes) === 1 && M.H.struckBy({ type: 'dmg', t: 102, amount: 4, follow: true }) === 102,
      'a follow-through or a tick is no swing; a follow-through that lands is a blow on its target');

    const K = S0 + 1500;
    const death = fight(M, [{ u: 101, kind: 'rat', x: 11, y: 10 }], [{ type: 'kill', atMs: K, u: 1, t: 101 }]);
    const pre = unit(death.at(K - 10), 101), fell = unit(death.at(K + 10), 101), lay = unit(death.at(K + 2000), 101);   // a corpse lies 3 s (scene.js corpseMs)
    const dclip = M.book.sprite(M.RAT).anims;
    ok('HC-3', pre && pre.anim !== 'death' && fell && fell.anim === 'death' && fell.frame === 0 && dclip.death.dirs[drawn(fell)]
      && lay && lay.anim === 'corpse' && dclip.corpse.dirs[drawn(lay)] && drawn(lay) === drawn(fell),
      'a fall starts at its kill and lies as its corpse in a facing it has: ' + JSON.stringify([pre && pre.anim, fell && [fell.anim, fell.frame, drawn(fell)], lay && [lay.anim, drawn(lay)]]));
  }
  { // HC-7: the knight's swing leads with the sword on every facing it draws
    const { R10C_PICKS } = await import(pathToFileURL(join(ROOT, 'tools/world-art/clip-picks-2026-12-10c.mjs')).href);
    const pick = (f) => R10C_PICKS.find((r) => r[1] === 'outfit_knight' && r[2] === 'attack' && r[3] === f);
    const atk = M.manifests.heroes.sprites.outfit_knight.anims.attack.dirs;
    for (const f of ['se', 'sw']) ok('HC-7', pick(f) && /-r1$/.test(pick(f)[4]) && atk[f], 'the knight\'s ' + f + ' swing must be the r1 sword thrust, got ' + JSON.stringify(pick(f) && pick(f)[4]));
const { withRedraws, REDRAWS } = await import(pathToFileURL(join(ROOT, 'tools/world-art/clip-picks-2026-12-24.mjs')).href);
    const redrawn = withRedraws([]), rowOf = (id) => redrawn.find((q) => q.id === id), sprite = (q) => (M.manifests[q.set] || openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + q.set + '.json'), 'utf8')))).sprites[q.id];
    for (const id of ['outfit_knight', 'outfit_dawnward']) ok('HC-7', !pick('nw') && rowOf(id).clips.attack.dirs.nw && M.manifests.heroes.sprites[id].anims.attack.dirs.nw, id + ' must swing north-west with the 12-24 redraw, weapon in hand');
    const { HUNT_CLIPS } = await import(pathToFileURL(join(ROOT, 'tools/world-art/hunt-clips.mjs')).href);
    const east = HUNT_CLIPS.find((r) => r.id === 'outfit_knight').clips.attack.dirs.e;
    ok('HC-7', east && /gen-2026-12-20\/knight-east\//.test(east.dir) && atk.e, 'the knight\'s east swing must be the 12-20 sword strike, not brief 40\'s shield shove, got ' + JSON.stringify(east && east.dir));
    // HC-11: every redrawn facing is what the game ships
    for (const [id, clip, f] of REDRAWS) {
      const q = rowOf(id), src = q.clips[clip].dirs[f], sc = JSON.parse(readFileSync(join(ROOT, 'art/world', q.set, id + '.json'), 'utf8'));
      const sp = sprite(q), at = sp && sp.anims[clip] && sp.anims[clip].dirs[f], made = ((sc.pixellab.clips || {})[clip] || {})[f];
      ok('HC-11', at && at.length === src.lay.length && made === src.dir + ' lay ' + src.lay.join(' '), id + ' ' + clip + '/' + f + ' is not the redraw: ' + JSON.stringify([at && at.length, made]));
    }
    for (const id of ['brood_wyvern', 'bull_wyvern', 'crag_wyvern', 'ledge_wyvern', 'wyvern_fledgling', 'pit_rat']) {
      const sp = sprite(rowOf(id) || { set: 'tanfolk', id }), hit = sp.anims.hit;   // the Pit Rat was drawn again on Dec 26 and has no redraw row
      ok('HC-11', hit && Object.keys(hit.dirs).length === 8, id + ' must flinch on all eight facings, got ' + (hit ? Object.keys(hit.dirs).join() : 'none'));
    }
  }
  return fails;
}

const MUTANTS = [
  ['a missing facing falls back to the south clip (HC-1, HC-2)', 'src/world/core/facing.js', '  if (dirs[want]) return want;\n  const at = RING.indexOf(want);', '  if (dirs[want]) return want;\n  if (dirs.s) return \'s\';\n  const at = RING.indexOf(want);'],
  ['a clip may turn its unit any distance (HC-2)', 'src/hunt-view/clip-hook.js', '  reach: 1, ', '  reach: 4, '],
  ['the reach is not held (HC-1)', 'src/world/core/facing.js', 'for (let k = 1; k <= Math.min(4, reach); k++) {', 'for (let k = 1; k <= 4; k++) {'],
  ['a dropped blow keeps its wind-up (HC-3)', 'src/hunt-view/clip-hook.js', '    look(now) {\n      ahead = new Map();', '    look(now) {\n      ahead = ahead || new Map();'],
  ['a swing starts on its blow, not before it (HC-3)', 'src/hunt-view/clip-hook.js', 'const lead = c ? Math.min(CLIP_RULES.leadCapMs, ((use ? k : hit) * 1000) / c.fps) : 0;', 'const lead = 0;'],
  ['the pull plays no clip of its own (HC-8)', 'src/hunt-view/scene.js', 'clip: (ev) => (isHero(ev.u) && ABILITY_CLIP[ev.ability]) || null', 'clip: () => null'],
  ['the next blow takes over the hook\'s ride (HC-8)', 'src/hunt-view/scene.js', '(slides && hook.throwAt(u, id, tl.clientAt(p.pull))) || ', ''],
  ['a body killed on the chain stops halfway (HC-8)', 'src/hunt-view/scene.js', 'if (fell.until !== null) {', 'if (false) {'],
  ['a hooked hero runs on air (HC-8)', 'src/hunt-view/scene.js', 'walks = p.moving && !slides;', 'walks = p.moving;'],
  ['a queued pull winds up as a plain blow (HC-8)', 'src/hunt-view/clip-hook.js', 'push({ t: ev.t, at, seq: seqOf(u, ev), clip: clipFor(ev) });', 'push({ t: ev.t, at, seq: seqOf(u, ev) });'],
  ['a look without the clip is asked for it (HC-8)', 'src/hunt-view/clip-hook.js', 'clip && clipOf(id, clip) ? clip', 'clip ? clip'],
  ['a skill swings as a basic blow (HC-5)', 'src/hunt-view/clip-hook.js', "(isSkill(ev) && typeof o.motion === 'function' ? o.motion(u) || null : null)", 'null'],
  ['a monster\'s spell swings as a plain blow (HC-9)', 'src/data/hunt-motion.js', '  monster: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),', ''],
  ['a drawn bow aims north again (HC-10)', 'src/data/hunt-motion.js', "['bellfounder', 'pyre_sworn', 'frost_reaver']", "['bellfounder', 'frost_reaver']"],
  ['a skill lands its blow at the end of its order (HC-5)', 'src/hunt-view/clip-hook.js', 'const k = seq ? seq.indexOf(hit) : -1;', 'const k = seq ? seq.length - 1 : -1;'],
  ['a status tick flinches (HC-3)', 'src/hunt-view/clip-hook.js', '&& ev.amount > 0 && !ev.dot ? ev.t : null;', '&& ev.amount > 0 ? ev.t : null;'],
  ['a cast on a friend swings (HC-3)', 'src/hunt-view/clip-hook.js', "if (ev.type === 'cast') return !ev.leap && foes(ev.u, ev.t) ? ev.u : null;", "if (ev.type === 'cast') return ev.u;"],
  ['a leap swings as it takes off (HC-12)', 'src/hunt-view/clip-hook.js', '!ev.leap && foes(ev.u, ev.t)', 'foes(ev.u, ev.t)'],
  ['a gather\'s blast swings the mage again (HC-12)', 'src/hunt-view/clip-hook.js', '|| ev.follow || ev.burst', '|| ev.follow'],
  ['a gather flashes a burst on every monster (HC-12)', 'src/hunt-view/scene.js', 'if (!ev.burst) for (const fx of', 'for (const fx of'],
  ['a leaping hero stays on the ground (HC-12)', 'src/hunt-view/scene.js', 'if (up) out.hop = up;', ''],
  ['a swing counts its frames from the blow, not its wind-up (HC-3)', 'src/hunt-view/clip-hook.js', 'const i = Math.floor(((now - act.w.start) * act.w.fps) / 1000);', 'const i = Math.max(0, Math.floor(((now - act.at) * act.w.fps) / 1000));'],
  ['the wind-up is drawn from nothing queued (HC-3)', 'src/hunt-view/clip-hook.js', 'for (const ev of tl.upcoming(now, CLIP_RULES.leadCapMs)) {', 'for (const ev of [{ type: \'miss\', u: 101, t: 1, atMs: now + 100 }]) {'],
  ['the recoil is dropped where no flinch is drawn (HC-2)', 'src/hunt-view/clip-hook.js', 'return now - h.at < CLIP_RULES.recoilMs ? { recoil: [h.dx, h.dy] } : null;', 'return null;'],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(await load(ROOT));
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'hunt-clips: ' + fails.length + ' rule(s) RED' : 'hunt-clips: every clip on its event, every clip on a facing it has, the rule held over every shipped clip');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(async () => rules(await load(ROOT)));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (HC-n); a copy that cannot load, a run that throws, or a line with no rule id is HARNESS,
     never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: this loop scored ANY fail line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-huntclips-'));
    try {
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => rules(await load(tmp))), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log(exitOf(counts) ? 'hunt-clips --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'hunt-clips --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}
main();
