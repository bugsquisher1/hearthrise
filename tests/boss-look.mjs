#!/usr/bin/env node
// ci-step: client-guards-5 | A boss's big moments - enraged on his own body, Captain Hask's death, the close fight drawn apart, a find's pillar
// ci-run: node tests/boss-look.mjs
// ci-run: node tools/world-art/boss-eyes.mjs --check
// ci-run: node tools/mutant-gate.mjs node tests/boss-look.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/boss-look.mjs — A BOSS'S BIG MOMENTS, AS DRAWN (Tyler 2026-12-27, on Captain Hask's fight). The scene's own half is tests/hunt-scene.mjs SC-46.
//   BL-1  a boss is enraged from the frame his bar crosses his line, with a first flare; one already under it (a reload) burns without the flare; one over it, or down, does not
//   BL-2  every boss that enrages has his eyes placed in every clip he fights in, and Captain Hask his blade
//   BL-3  the fire reaches past his outline and is gone with Particles Off; Reduced Motion holds it on one step; a frame between two steps is the same record
//   BL-4  Captain Hask kneels, lets go of his sword, is still for a second, then breaks up: whole until then, nothing left at the end, his sword the last of him
//   BL-5  the fight dims round every boss that dies and is light again after; it is never dark while nobody dies
//   BL-6  his death's sounds are the kneel, the blade, the ashes and the bell, in that order, each on its frame
//   BL-7  bodies in one row stand apart in a close fight, never half a tile from their own (a big one that clears a hero: a tile), and come to rest; one away from the fight keeps its place
//   BL-8  every seal stands in a pillar of gold, taller the rarer; an item in none, though the drop table calls it rare (Tyler 2027-01-01, "Finds only")
//   BL-9  Captain Hask's loot, the line that names him and the report all wait for the end of his death
//   node tests/boss-look.mjs [--mutate]
// mutant-anchors: src/hunt-view/boss-moments.js src/data/boss-look.js src/world/core/boss-state.js src/world/render/boss-look.js src/hunt-view/stand-aside.js src/hunt-view/loot-fall.js src/session/boss-hold.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/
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
const muster = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-muster.json'), 'utf8')));

async function rules(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href + V);
  const [D, M, S, L, A, F, HV, MON, ART, EYES, SND, HOLD, RARE] = await Promise.all(['src/data/boss-look.js', 'src/hunt-view/boss-moments.js', 'src/world/core/boss-state.js', 'src/world/render/boss-look.js', 'src/hunt-view/stand-aside.js',
    'src/hunt-view/loot-fall.js', 'src/data/hunt-vfx.js', 'src/data/monsters.js', 'src/data/monster-art.js', 'src/data/world/boss-eyes.js', 'src/data/sounds.js', 'src/session/boss-hold.js', 'src/core/rare-items.js'].map(u));
  const fails = [], ok = (id, is, said) => { if (!is && !fails.some((f) => f.startsWith(id))) fails.push(id + ' ' + said); };
  const mad = Object.keys(MON.MONSTERS).filter((k) => (MON.MONSTERS[k].phases || {}).enragePm);

  ok('BL-1', mad.length >= 9, 'CONTROL: only ' + mad.length + ' bosses enrage');
  for (const kind of mad) {
    const line = MON.MONSTERS[kind].phases.enragePm / 1000, b = M.createBossMoments(), seen = [b.rage(5, kind, line + 0.01, 1000), b.rage(5, kind, line, 1100), b.rage(5, kind, line / 2, 1500), b.rage(5, kind, 0.9, 1600), b.rage(5, kind, line, 1700)];
    ok('BL-1', JSON.stringify(seen) === '[null,0,400,null,0]', kind + ' burns for ' + JSON.stringify(seen) + ' ms, over his line, on it, under it, healed and on it again');
    ok('BL-1', M.createBossMoments().rage(5, kind, line / 2, 9000) >= D.RAGE_LOOK.burstMs, kind + ' flares again on a reload');
  }
  ok('BL-1', M.createBossMoments().rage(5, 'rat', 0.01, 0) === null && M.createBossMoments().rage(5, 'captain_hask', 0, 0) === null, 'a rat, or a boss with no health, is enraged');

  for (const kind of mad) { const e = EYES.BOSS_EYES[ART.HUNT_ART_ALIAS[kind] || kind]; ok('BL-2', e && ['idle', 'walk', 'attack', 'hit'].every((a) => !e.eyes[a] ? a === 'hit' : Object.values(e.eyes[a]).some((d) => d.some((f) => f && f.length >= 2))), kind + ' has no eyes to light'); }
  ok('BL-2', Object.keys(D.RAGE_BLADE).every((k) => EYES.BOSS_EYES[k].blade.idle.s[0].length === 4), 'a burning blade has no place');

  const W = 24, H = 30, solid = (x, y) => x >= 6 && x < 18 && y >= 8 && y < 28, { ring, tops } = L.ringOf(solid, W, H);
  const f0 = (step, big, share) => L.fireOf(tops, step, big, share ?? 1, D.RAGE_LOOK), high = (list) => Math.max(0, ...list.map(([, y]) => 8 - y));
  ok('BL-3', ring.length > 60 && ring.every(([x, y]) => !solid(x, y)) && tops.length === 12, 'the ring is ' + ring.length + ' px, the fire stands on ' + tops.length);
  const steps = [...Array(D.RAGE_LOOK.steps).keys()];
  ok('BL-3', Math.max(...steps.map((s) => high(f0(s, 0, 1)))) >= 8 && Math.max(...steps.map((s) => high(f0(s, 1, 1)))) > Math.max(...steps.map((s) => high(f0(s, 0, 1)))) && !f0(3, 1, 0).length, 'the fire is ' + high(f0(3, 0, 1)) + ' px high, or burns with Particles Off');
  const clip = { anim: 'idle', dir: 's', i: 0 }, rec = (t, more) => JSON.stringify(S.rageOf(5000, clip, { t, ...more }));
  ok('BL-3', rec(900) === rec(900 + D.RAGE_LOOK.stepMs - 1) && rec(900) !== rec(900 + D.RAGE_LOOK.stepMs) && rec(0, { stillIdle: true }) === rec(5555, { stillIdle: true }), 'the fire moves between its steps, stands still, or moves with Reduced Motion');
  ok('BL-3', S.rageOf(0, clip, { t: 0 }).big > S.rageOf(400, clip, { t: 0 }).big && S.rageOf(5000, clip, { t: 0 }).big === 0 && S.rageOf(0, clip, { t: 0, stillIdle: true }).big === 0, 'the first flare never comes, never ends or comes with Reduced Motion');

  const row = D.BOSS_FALL.captain_hask, n = muster.sprites.captain_hask.anims[row.clip].dirs[row.dir].length, pose = (ms) => M.fallPose('captain_hask', ms);
  ok('BL-4', JSON.stringify(row.frames.map(([f]) => f)) === JSON.stringify([...Array(n).keys()]) && row.frames.at(-1)[1] >= 1000, 'his death shows ' + JSON.stringify(row.frames) + ' of ' + n + ' frames, the last held under a second');
  ok('BL-4', pose(0).frame === 0 && pose(row.heldMs).frame === n - 1 && pose(row.heldMs).ash === 0 && pose(row.heldMs + row.ashMs / 2).ash === 0.5 && pose(row.allMs).ash === 1 && pose(0).dir === 's', 'he breaks up too soon or never: ' + JSON.stringify([pose(0), pose(row.heldMs), pose(row.allMs)]));
  ok('BL-4', M.fallPose('rat', 5) === null && M.fallRow(ART.HUNT_ART_ALIAS.hall_hask) === row, 'a rat dies his death, or Hask in the hall does not');
  const cells = L.ashCells((x, y) => (x >= 20 && x < 60 && y >= 20 && y < 60) || (x >= 0 && x < 16 && y >= 64 && y < 68), 64, 70, [0, 62, 16, 69]), left = (k) => L.ashAt(cells, k).body, isBlade = (c) => c.y >= 62;
  ok('BL-4', left(0).length === cells.length && !L.ashAt(cells, 0).specks.length && !left(1).length && !L.ashAt(cells, 1).specks.length, 'something of him is gone at the start (' + left(0).length + '/' + cells.length + ') or left at the end (' + left(1).length + ')');
  const last = cells.reduce((m, c) => (c.at > m.at ? c : m)); ok('BL-4', isBlade(last) && left(0.45).some(([c]) => isBlade(c)) && left(0.3).length > left(0.5).length, 'his sword goes before he does');
  ok('BL-4', L.ashAt(cells, 0.6).specks.length > 20 && L.ashAt(cells, 0.6).specks.every(([, y]) => y < 70) && !L.ashAt(cells, 0.6, 0).specks.length, 'no specks fly, they sink, or they fly with Particles Off');

  ok('BL-5', D.veilAt(null, 0) === 0 && D.veilAt(null, 900) === 1 && D.veilAt(null, 9000) === 0 && D.veilAt(row, row.heldMs) === 1 && D.veilAt(row, row.allMs) === 0 && D.BOSS_VEIL.most <= 0.6, 'the fight is dark at ' + JSON.stringify([D.veilAt(null, 0), D.veilAt(null, 900), D.veilAt(null, 9000), D.veilAt(row, row.heldMs), D.veilAt(row, row.allMs)]));

  const kill = { type: 'kill', key: 'k', u: 1, t: 9 }, cues = M.bossCues(kill, row), names = cues.map(([e]) => e.sound || (e.own ? 'boss_end' : e.type));
  const began = (f) => row.frames.slice(0, f).reduce((s, [, ms]) => s + ms, 0);
  ok('BL-6', names.join() === 'boss_kneel,boss_blade,boss_ashes,boss_end' && names.every((s) => SND.SOUNDS[s]) && SND.SOUNDS.enrage && SND.SOUNDS.pillar && cues.every(([, ms], i) => !i || ms > cues[i - 1][1]), 'he dies to ' + names);
  ok('BL-6', cues[0][1] === began(2) && cues[1][1] >= began(4) && cues[1][1] <= began(5) && cues[2][1] === row.heldMs, 'the sounds are at ' + cues.map(([, ms]) => ms) + ', the frames at ' + [2, 4, 5].map(began) + ' and ' + row.heldMs);
  ok('BL-6', M.bossCues(kill, null).length === 1 && M.bossCues({ type: 'dmg' }, row)[0][1] === 0, 'another death, or a blow on him, waits');

  /* bodies [unit, x, y, wide, clear] round heroes, settled over 3 s of frames: where each is drawn */
  const settle = (bodies, heroes, moves = false) => { const a = A.createStandAside(); let at = [], was = []; for (let t = 0; t <= 3000; t += 50) { was = at; at = bodies.map(([v, x, y, wide, clear]) => x + a.shiftOf(v, { x, y, moving: moves }, undefined, heroes, t, clear || 0, wide)); } return { at, still: at.every((x, i) => Math.abs(x - was[i]) < 1e-9) }; };
  const hero = [{ unit: 1, x: 5, y: 5 }], K = A.BODY_WIDE.champion;
  const two = settle([[7, 5, 4, K, 1.4], [8, 6, 4, K, 1.4]], hero), side = settle([[7, 6, 5, A.BODY_WIDE.brute_wide]], hero), row3 = settle([[7, 4, 5, 1.2], [8, 6, 5, 1.2], [9, 7, 5, 1.2]], hero), tight = settle([[7, 5.2, 5, 1.5]], hero), far = settle([[7, 15, 5, 1.2], [8, 15.5, 5, 1.2]], hero), run = settle([[7, 6, 5, 1.2]], hero, true);
  ok('BL-7', Math.abs(two.at[1] - two.at[0]) >= 0.95, 'two knights over one hero are drawn ' + Math.abs(two.at[1] - two.at[0]).toFixed(2) + ' tiles apart');
  ok('BL-7', side.at[0] === 6 || side.at[0] > 6, 'a monster beside a hero is drawn toward him'); ok('BL-7', row3.at[2] - row3.at[1] > 1 && row3.at[1] >= 6 - 1e-9 && row3.at[0] <= 4, 'three in a row are drawn at ' + row3.at.map((x) => x.toFixed(2)));
  ok('BL-7', [two, side, row3].every((r) => r.still) && row3.at.every((x, i) => Math.abs(x - [4, 6, 7][i]) < 0.5), 'a body never comes to rest, or leaves its tile: ' + JSON.stringify([two, side, row3]));
  ok('BL-7', far.at[0] === 15 && run.at[0] === 6, 'one far from the fight, or running, is moved: ' + [far.at[0], run.at[0]]);
  ok('BL-7', tight.at[0] > 5.4 && tight.at[0] < 5.7, 'one on top of a hero is drawn ' + (tight.at[0] - 5.2).toFixed(2) + ' tiles from its place');

  const { ITEMS } = await u('src/data/items.js'), rare = Object.keys(ITEMS).find(RARE.isRareItem), drops = F.dropsOf([rare, 'bones', F.sealId('rare'), F.sealId('very_rare'), F.sealId('signature')], 0, { x: 0, y: 0 }), T = HV.MOMENT_LIGHT;
  ok('BL-8', drops.map((d) => (d.beam ? d.rare : '-')).join() === '-,-,rare,epic,unique', 'the lights are ' + drops.map((d) => d.beam + d.rare));
  ok('BL-8', ['rare', 'epic', 'unique'].every((k) => T[k].gold) && !T.level.gold && T.rare.tall < T.epic.tall && T.epic.tall < T.unique.tall && T.rare.tall >= 100, 'a find has no pillar of gold, or a common one stands taller');

  const BR9 = await u('src/shell/boss-reports.js');
  ok('BL-9', JSON.stringify(BR9.LOOT_LATE_MS) === JSON.stringify(Object.fromEntries(Object.entries(D.BOSS_FALL).map(([k, r]) => [k, r.lootMs]))), 'the report waits for other falls than the World draws: ' + JSON.stringify(BR9.LOOT_LATE_MS));
  ok('BL-9', row.lootMs > row.heldMs && row.lootMs < row.allMs, 'his loot falls at ' + row.lootMs);
  const left9 = (late) => { const c = { read: (k) => (k === 'hunt' ? { session_id: 's', hunt_id: 'muster_barrows', ended: true, session: { end_reason: 'boss_felled' } } : null) }; HOLD.noteBossFell(c, 's', 1000, late); return HOLD.bossHoldLeft(c, 1000); };
  ok('BL-9', left9() > 0 && left9(row.lootMs) === left9() + row.lootMs, 'the report opens ' + left9() + ' ms after a boss, ' + left9(row.lootMs) + ' after Hask');
  return fails;
}

const BM = 'src/hunt-view/boss-moments.js', BD = 'src/data/boss-look.js', BR = 'src/world/render/boss-look.js', SA = 'src/hunt-view/stand-aside.js', MUTANTS = [
  ['he is enraged from the first blow (BL-1)', BM, 'share * 1000 > line', 'share * 1000 > 1000'],
  ['a reload flares again (BL-1)', BM, 'since: now - RAGE_LOOK.burstMs', 'since: now'],
  ['the fire never leaves his outline (BL-3)', BR, 'Math.round((0.25 + 0.75 * near) * tall', 'Math.round((0.25 + 0.75 * near) * 2'],
  ['Reduced Motion still burns (BL-3)', 'src/world/core/boss-state.js', 'step: state.stillIdle === true ? 0 :', 'step: state.stillIdle === 1 ? 0 :'],
  ['he breaks up as he kneels (BL-4)', BD, '(age - row.heldMs) / row.ashMs', 'age / row.ashMs'],
  ['no pause (BL-4)', BD, '[6, 1000]]', '[6, 100]]'],
  ['his sword goes first (BL-4)', BR, 'inBlade ? 0.72 + 0.28', 'inBlade ? 0.02 + 0.28'],
  ['the ashes sink (BL-4)', BR, 'c.y - Math.round(ASH.rise', 'c.y + Math.round(ASH.rise'],
  ['the fight stays dark (BL-5)', BD, '(till + BOSS_VEIL.outMs - age) / BOSS_VEIL.outMs', '1'],
  ['the sword is heard before it falls (BL-6)', BD, "[960, 'boss_blade']", "[300, 'boss_blade']"],
  ['two knights are one body (BL-7)', SA, 'heroes.some((h) => Math.hypot', 'heroes.some((h) => 9 + Math.hypot'],
  ['a crowd pushes a monster off its tile (BL-7)', SA, 'const APART_MOST = 0.45;', 'const APART_MOST = 2;'],
  ['a pack at rest is moved (BL-7)', SA, 'const NEAR_FIGHT = 2.5;', 'const NEAR_FIGHT = 99;'],
  ['plain gear stands in a Seal\'s light (BL-8)', 'src/hunt-view/loot-fall.js', 'beam: !!sealOf(drop)', "beam: !!sealOf(drop) || drop !== 'bones'"],
  ['the report covers his loot (BL-9)', 'src/session/boss-hold.js', 'first: at + late', 'first: at'],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(ROOT);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'boss-look: ' + fails.length + ' RED' : 'boss-look: enraged bosses burn, Captain Hask kneels and breaks up, a close fight is read apart, a find stands in gold');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(async () => rules(ROOT));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-bosslook-'));
    try {
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => rules(tmp)), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log('boss-look --mutate: ' + counts.caught + '/' + MUTANTS.length + ' caught, ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS');
  process.exit(exitOf(counts));
}
main();
