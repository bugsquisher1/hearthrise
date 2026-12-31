#!/usr/bin/env node
// ci-step: client-guards-5 | The weight of a fight - a heavy blow bites, a kill throws the body, a boss roars and falls slowly, a number is as loud as its blow
// ci-run: node tests/fight-feel.mjs
// ci-run: node tools/mutant-gate.mjs node tests/fight-feel.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/fight-feel.mjs — THE WEIGHT OF A FIGHT, AS DRAWN (2026-12-31; src/hunt-view/fight-feel.js). The scene's own half is tests/hunt-scene.mjs SC-36, SC-37 and SC-48.
//   FT-1  the viewed hero's critical hit, strong ability or killing blow holds both poses from the instant it lands, then they catch up and are on time; a plain blow, a tick
//         and a party member's blow hold nobody
//   FT-2  a kill throws the body along the blow, a heavy one further, and it stays where it came to rest; a tick throws nobody, nor does a boss's death
//   FT-3  a boss's last blow holds, then he falls slower than his clip; the light of it comes first, the dust as he lands, the motes after
//   FT-4  with Particles off nothing bites and nothing is thrown
//   FT-5  a shot's kill waits for the shot, and no longer; a blow long past, or another's, delays nothing
//   FT-6  a boss roars once, as his fight begins in front of the player; one already worn down as the page opens does not, then or later; the dim round him ends
//   FT-7  a number that is next to nothing of its monster's health is faint, whatever the monster, and goes first when there are too many
//   FT-8  the camera stays on a boss that just fell, and not on one across the map
//   FT-10 the hero on screen falls slowly after a held blow and the fight dims round the body; a party member falls at the art's own speed
//   FT-11 a called boss's pack runs from his body once he has landed, and is gone; on an open ground nothing runs
//   FT-12 a ground's leader: the blow that kills it holds whoever struck it, a plain monster killed by a party member holds nothing; its dust comes as it lands
//   FT-13 (stance-fx.js ST-1 to ST-3) every ability that strikes nobody has a picture shared with no other; it stands round the hero, its back half under the units, on
//         whoever the ability is for
//   FT-9  every mark is whole art px in the palette's own tones, and is gone by its end
//   node tests/fight-feel.mjs [--mutate]
// mutant-anchors: src/hunt-view/fight-feel.js src/data/fight-feel.js src/render/boss-fall-marks.js src/hunt-view/combat-juice.js src/world/core/plates.js src/hunt-view/scene-pose.js src/hunt-view/stance-fx.js src/render/stance-marks.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VQ = sourceQuery(ROOT);

async function rules(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href + VQ);
  await (await u('src/hunt-view/marks-door.js')).loadMarks();   // the pictures that load after the town, in before the first frame
  const [F, D, R, J, P, S, T, ST, A, V] = await Promise.all(['src/hunt-view/fight-feel.js', 'src/data/fight-feel.js', 'src/render/boss-fall-marks.js', 'src/hunt-view/combat-juice.js', 'src/world/core/plates.js', 'src/hunt-view/scene-pose.js', 'src/data/fx-tier.js', 'src/hunt-view/stance-fx.js', 'src/data/abilities.js', 'src/data/hunt-vfx.js'].map(u));
  const fails = [], ok = (id, is, said) => { if (!is && !fails.some((f) => f.startsWith(id))) fails.push(id + ' ' + said); };
  const { FX_TIER } = T, me = 1, mate = 2, rat = 101, at = 1000, on = true;
  const blow = (more, by = {}) => { const f = F.createFightFeel(); f.blow({ u: me, t: rat, amount: 9, ...more }, at, { own: true, tier: FX_TIER.basic, on, ...by }); return f; };
  const held = (f, who = me) => f.clock(who, at + 40) === at;

  ok('FT-1', held(blow({ crit: true })) && held(blow({ crit: true }), rat) && held(blow({}, { tier: FX_TIER.strong })), 'a critical hit or a strong ability holds nobody');
  ok('FT-1', !held(blow({})) && !held(blow({ crit: true, dot: true })) && !held(blow({ crit: true }, { own: false })) && !held(blow({ crit: true, amount: 0 })), 'a plain blow, a tick, a party member or a blow for nothing holds a pose');
  { const f = blow({ crit: true }), end = D.HIT_STOP.crit + D.HIT_STOP.backMs; let was = -1, back = false; for (let a = 0; a <= end + 50; a += 10) { const c = f.clock(me, at + a); if (c < was || c > at + a) back = true; was = c; }
    ok('FT-1', !back && f.clock(me, at + D.HIT_STOP.crit + 80) > at + 80 && f.clock(me, at + end) === at + end && f.clock(me, at - 5) === at - 5, 'the pose runs backward, ahead, or is never on time again'); }

  const a = { x: 5, y: 5 }, b = { x: 6, y: 5 }, fell = (f, more = {}) => { f.fell(rat, me, at, a, b, { viewed: me, big: false, boss: false, on, ...more }); return f; }, far = (f, ms = 900) => (f.thrownAt(rat, at + ms) || [0, 0])[0];
  ok('FT-2', far(fell(blow({ crit: true }))) > far(fell(blow({}))) && far(fell(blow({}))) >= 4 && far(fell(blow({})), 900) === far(fell(blow({})), 2900), 'a body is thrown ' + [far(fell(blow({ crit: true }))), far(fell(blow({})))]);
  ok('FT-2', fell(blow({ crit: true })).thrownAt(rat, at + 900)[1] === 0 && !far(fell(blow({ dot: true }))) && !far(fell(blow({}), { boss: true })), 'it is thrown aside, by a tick, or a boss is thrown');
  ok('FT-2', held(fell(blow({}))) && F.createFightFeel().thrownAt(rat, 5) === null, 'the killing blow holds nobody');

  const land = F.bossLandMs(600), fx = F.bossFallFx({ x: 1, y: 2 }, at, land, 7);
  ok('FT-3', F.bossFallAge(D.BOSS_DOWN.stopMs) === 0 && F.bossFallAge(D.BOSS_DOWN.stopMs + 600) < 400 && D.BOSS_DOWN.stopMs >= 250, 'he falls at once, or as fast as a rat');
  ok('FT-3', land > D.BOSS_DOWN.stopMs + 300 && land < 1800 && fx[0].start === at && fx[1].start === at + land && fx[2].start > fx[1].start, 'the light, the dust and the motes come at ' + fx.map((e) => e.start - at) + ', his weight at ' + land);
  { const f = blow({ crit: true }, { own: false }); f.fell(rat, me, at, a, b, { viewed: mate, big: true, boss: true, on }); ok('FT-3', f.clock(me, at + D.BOSS_DOWN.stopMs - 20) === at, 'whoever struck the last blow is not held in it'); }

  ok('FT-4', !held(blow({ crit: true }, { on: false })) && !far(fell(blow({}, { on: false }), { on: false })), 'with Particles off it bites or throws');

  const shot = F.createFightFeel(); shot.blow({ u: me, t: rat, amount: 5 }, at + 220, { own: true, tier: 1, on });
  ok('FT-5', shot.landed(rat, me, at) === at + 220 && shot.landed(rat, mate, at) === at && shot.landed(rat, me, at - 500) === at - 500 && shot.landed(102, me, at) === at && blow({}).landed(rat, me, at) === at, 'a shot\'s kill lands at ' + shot.landed(rat, me, at));

  const f6 = F.createFightFeel(), worn = F.createFightFeel(), away = F.createFightFeel();
  ok('FT-6', f6.meets(rat, at, true, 1) && !f6.meets(rat, at + 50, true, 1) && f6.meetVeil(rat, at + 300) > 0.5 && f6.meetVeil(rat, at + 5000) === 0, 'he roars never, twice, or the fight stays dark');
  ok('FT-6', !worn.meets(rat, at, true, 0.3) && !worn.meets(rat, at + 50, true, 1) && worn.meetVeil(rat, at + 300) === 0 && !away.meets(rat, at, false, 1), 'a boss worn down, or one nobody sees, roars');
  { const late = F.createFightFeel(); ok('FT-6', !late.meets(rat, at, false, 0.95) && late.meets(rat, at + 900, true, 0.85) && !late.meets(rat, at + 1800, true, 0.8), 'a hunt still opening misses the roar for good, or hears it twice'); }

  ok('FT-7', J.faintOf(2, 700) && !J.faintOf(2, 20) && !J.faintOf(60, 700) && !J.faintOf(2, undefined), 'a 2 off 700 is as loud as a 60, or a 2 off 20 is not');
  { const kept = P.budgetFloats([{ unit: 1, age: 9 }, { unit: 1, age: 1, faint: true }, { unit: 1, age: 2, faint: true }, { unit: 1, age: 3, faint: true }]); ok('FT-7', kept.length === 3 && kept.some((q) => q.age === 9), 'three faint numbers push out a real one'); }

  const hero = { unit: 1, x: 5, y: 5 }, foe = { unit: 101, x: 6, y: 5 }, look = (spot) => S.fightOf(hero, [foe], (q) => q === 1, null, spot).fight;
  ok('FT-8', look({ x: 4, y: 3 }).length === 1 && look({ x: 4, y: 3 })[0].x === 4 && look({ x: 90, y: 3 })[0].x === 6 && look(null)[0].x === 6, 'the camera looks at ' + JSON.stringify(look({ x: 4, y: 3 })));

  { // FT-10
    const f = blow({ u: rat, t: me }), m = blow({ u: rat, t: mate }); for (const [g, t] of [[f, me], [m, mate]]) g.fell(t, rat, at, { x: 6, y: 5 }, { x: 5, y: 5 }, { viewed: me, big: false, boss: false, on });
    ok('FT-10', f.clock(rat, at + 200) === at && m.clock(rat, at + 200) === at + 200, 'the blow that kills the hero on screen holds nothing, or a party member\'s does');
    ok('FT-10', F.heroFallAge(200) === 0 && Math.abs(F.heroFallAge(F.heroFallMs(700)) - 700) < 2 && F.heroLandMs(700) < F.heroFallMs(700) && F.heroFallMs(700) > 1000, 'the hero falls as fast as a rat, or its clip is not done when the fall is');
    ok('FT-10', F.heroVeil(0) === 0 && F.heroVeil(1000) > 0.8 && F.heroVeil(9000) === 0, 'the fight round the body never dims, or stays dark');
  }

  { // FT-11
    const body = { spot: { x: 5, y: 5 }, start: at, after: 1000, room: true }, walk = { fps: 8 }, p = { x: 7, y: 5 }, run = (t, b = body) => F.scatterOf(rat, p, b, at + t, walk, S.facingOf), late = 1000 + D.SCATTER.waitMs + D.SCATTER.apartMs;
    ok('FT-11', run(900) === null && run(late + 500)?.dx > 0.5 && run(late + 500).dy === 0 && run(late + 500).anim === 'walk' && run(late + 500).fade > 0 && run(late + D.SCATTER.runMs).fade === 0, 'the pack stands round its dead boss, runs at him, or never goes');
    ok('FT-11', run(late + 500, { ...body, room: false }) === null && run(late + 500, null) === null, 'a pack runs on a ground the hunt goes on in');
  }
  { // FT-12
    const fell = (big) => { const f = blow({ u: mate }, { own: false }); f.fell(rat, mate, at, { x: 5, y: 5 }, { x: 6, y: 5 }, { viewed: me, big, boss: false, on }); return f; }, fx = F.leaderFallFx({ x: 6, y: 5 }, at, 700, 3);
    ok('FT-12', fell(true).clock(mate, at + 100) === at && fell(false).clock(mate, at + 100) === at + 100, 'a leader drops like its pack, or every kill of the party holds the fight');
    ok('FT-12', fx.start > at + 300 && fx.start < at + 700 && fx.low === true && fx.paint([100, 100], 200, 1).length > 20, 'no dust as a leader lands, or it comes before it falls, or lies over the fighters');
  }
  ok('FT-10', P.staysLit({ unit: me, kind: 'hurt' }, [me]) && !P.staysLit({ unit: me, kind: 'ability' }, [me]) && !P.staysLit({ unit: mate, kind: 'hurt' }, [me]) && P.staysLit({ big: true, kind: 'xp' }, []), 'the blow that felled him goes dim with the rest, or the rest stays bright');

  const css = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8'), clean = (px) => px.every((q) => Number.isInteger(q.x) && Number.isInteger(q.y) && q.n >= 1 && q.n <= 16 && css.includes('--world-chip-' + q.tone + ':'));
  { // FT-13. Not asked for one: a heal (its size says it, HEAL_FX), and what is told another way (`TOLD`)
    const TOLD = { challenge: 'EVENT_FX.challenge', hunters_mark: 'EVENT_FX.mark', shackle: 'STATUS_FX.shackled', arcane_barrier: 'the bubble itself, EVENT_FX.shield' };
    const still = Object.values(A.ABILITIES).filter((a) => !a.tree && (a.disciplines || []).length && !a.healPm && !a.healHpPm && !V.HIT_FX.ability[a.id] && !V.CAST_FX.ability[a.id] && !a.disciplines.includes('spirit_blades') && !TOLD[a.id]).map((a) => a.id);
    const bare = still.filter((id) => !ST.STANCE_FX[id]), seen = new Map(), key = (px) => px.map((q) => [q.x, q.y, q.tone]).sort().join(';');
    ok('FT-13', still.length >= 10 && !bare.length, 'only a name shows for ' + bare.join(', '));
    for (const id of Object.keys(ST.STANCE_FX)) {
      const fx = ST.stanceFx({ ability: id, u: me, t: mate }, at) || [], all = fx.flatMap((e) => e.paint([100, 100], 300, 1)), k = key(all);
      ok('FT-13', fx.length === 2 && fx[0].low === true && !fx[1].low && fx.every((e) => e.start === at && e.lift === 0 && e.by === me), id + ' is drawn over its hero, late, or as nobody\'s');
      ok('FT-13', all.length > 60 && clean(all) && fx[0].paint([100, 100], 300, 1).every((q) => q.y <= 102), id + ' draws ' + all.length + ' px, one off the grid or the palette, or its back half before the hero');
      ok('FT-13', !fx.some((e) => e.paint([100, 100], e.life, 1).length || e.paint([100, 100], 300, 0).length), id + ' is still there at its end, or with its owner\'s effects off');
      ok('FT-13', !seen.has(k), id + ' looks just like ' + seen.get(k)); seen.set(k, id);
    }
    ok('FT-13', ST.stanceFx({ ability: 'thorn_ward', u: me, t: mate }, at)[0].follow === mate && ST.stanceFx({ ability: 'grudge', u: me, t: me }, at)[0].follow === me && ST.stanceFx({ ability: 'fireball', u: me, t: rat }, at) === null, 'a ward stands round its caster and not the hero it guards, or a blow has a stance');
  }
    for (const [name, paint, life] of [['lastBlowPixels', R.lastBlowPixels, D.BOSS_DOWN.blowMs], ['motePixels', R.motePixels, D.BOSS_DOWN.motesMs], ['roarPixels', R.roarPixels, D.BOSS_MEET.roarMs]]) {
    const mid = paint(100, 100, life * 0.4, 1);
    ok('FT-9', mid.length > 20 && mid.every((q) => Number.isInteger(q.x) && Number.isInteger(q.y) && q.n >= 1 && q.n <= 16 && css.includes('--world-chip-' + q.tone + ':')), name + ' draws ' + mid.length + ' px, or one off the grid or the palette');
    ok('FT-9', !paint(100, 100, life, 1).length && !paint(100, 100, life * 0.4, 0).length, name + ' is still there at its end, or with its owner\'s effects off');
  }
  return fails;
}

const FF = 'src/hunt-view/fight-feel.js', MUTANTS = [
  ['a stance is only a name (FT-13)', 'src/hunt-view/stance-fx.js', "  bristle: pieces('spike'),\n", ''],
  ['two stances look alike (FT-13)', 'src/hunt-view/stance-fx.js', "bristle: pieces('spike')", "bristle: pieces('plank')"],
  ['a ward stands round its caster (FT-13)', 'src/hunt-view/stance-fx.js', "S && S.on === 't'", 'false'],
  ['a stance hides its hero (FT-13)', 'src/hunt-view/stance-fx.js', "low: half === 'back'", 'low: false'],
  ['a leader drops like its pack (FT-12)', FF, 'if (boss || big || by', 'if (boss || by'],
  ['a leader\'s dust comes before it lands (FT-12)', 'src/data/fight-feel.js', 'stopMs: 180, landAt: 0.7', 'stopMs: 180, landAt: 0'],
  ['a plain blow bites (FT-1)', FF, 'if (on && own && hard && !ev.burst)', 'if (on && own && !ev.burst)'],
  ['a party member\'s blow bites (FT-1)', FF, 'if (on && own && hard', 'if (on && hard'],
  ['the pose never catches up (FT-1)', FF, 's.at + ((age - s.ms) * (s.ms + HIT_STOP.backMs)) / HIT_STOP.backMs', 's.at'],
  ['a tick throws the body (FT-2)', FF, '|| last.dot ', ''],
  ['the hero on screen falls as fast as a rat (FT-10)', 'src/data/fight-feel.js', 'slow: 0.6', 'slow: 1'],
  ['a party member\'s death holds the fight (FT-10)', FF, '|| u === viewed)', '|| u !== viewed)'],
  ['the blow that felled the hero goes dim (FT-10)', 'src/world/core/plates.js', '&& fallen.includes(f.unit)', '&& false'],
  ['the pack stands round its dead boss (FT-11)', FF, 'if (t < 0) return null;', 'if (t < 1e9) return null;'],
  ['a pack runs in the middle of a hunt (FT-11)', FF, '!body.room || ', ''],
  ['a boss falls as fast as a rat (FT-3)', 'src/data/fight-feel.js', 'slow: 0.55', 'slow: 1'],
  ['the last blow does not hold (FT-3)', 'src/data/fight-feel.js', 'stopMs: 360', 'stopMs: 0'],
  ['Particles off still bites (FT-4)', FF, 'if (on && own', 'if (own'],
  ['the body falls before the arrow (FT-5)', FF, '? last.at : start; }', '? start : start; }'],
  ['a hunt slow to open never hears him (FT-6)', FF, '(!sees && share >= BOSS_MEET.fresh)', 'false'],
  ['a boss half dead roars on a reload (FT-6)', FF, 'sees && !(share < BOSS_MEET.fresh)', 'sees'],
  ['a tiny number is as loud as any (FT-7)', 'src/hunt-view/combat-juice.js', 'amount < HIT_WEIGHT.faintShare * hpMax', 'amount < 0'],
  ['tiny numbers push out real ones (FT-7)', 'src/world/core/plates.js', '(f.big ? 2 : f.heavy ? 1 : f.faint ? -1 : 0)', '(f.big ? 2 : f.heavy ? 1 : 0)'],
  ['the camera leaves a fallen boss (FT-8)', 'src/hunt-view/scene-pose.js', 'if (fallen && hero &&', 'if (false && hero &&'],
  ['a mark never goes (FT-9)', 'src/render/boss-fall-marks.js', 'if (q < 0 || q >= 1) continue;', ''],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(ROOT);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'fight-feel: ' + fails.length + ' RED' : 'fight-feel: heavy blows bite, kills throw, bosses roar and fall slowly, small numbers stay small');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(async () => rules(ROOT));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-fightfeel-'));
    try {
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => rules(tmp)), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log('fight-feel --mutate: ' + counts.caught + '/' + MUTANTS.length + ' caught, ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS');
  process.exit(exitOf(counts));
}
main();
