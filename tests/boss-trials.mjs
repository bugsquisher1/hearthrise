// tests/boss-trials.mjs — BOSS TRIALS: THE FIGHT, ITS THREE SCORES AND WHAT THEY ARE WORTH (src/core/arena/trial.js, src/data/trials.js)
//
//   node tests/boss-trials.mjs             plain
//   node tests/boss-trials.mjs --mutate    break the rules one at a time; each break must turn a check red
//
//   BT-1 the same try is the same score, and a hero handed in is not changed by it
//   BT-2 the boss hits harder every step, and only in a trial
//   BT-3 armor decides Damage Absorbed, a healer's gear decides Healing, a weapon decides Damage (real players' heroes, tools/real-parties)
//   BT-4 the blow that fells a hero scores nothing, and nothing scores past the end
//   BT-5 every group's allies wear pieces the game has and every Level has one group
//   BT-6 an ordinary hero stands on the Damage board to the end; no hero outlasts the other two
//   BT-7 a bow with nothing it can shoot fights with the free arrows
//
// ci-step: db-replay-4 | Boss Trials - the fight and its scores
// ci-run: node tests/boss-trials.mjs
// ci-run: node tools/mutant-gate.mjs node tests/boss-trials.mjs --mutate
import { isMain } from './_is-main.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ITEMS } from '../src/data/items.js';
import { TRIAL, TRIAL_BOARDS, TRIAL_BOARD_IDS, TRIAL_BOSSES, TRIAL_GROUPS, trialKitOf } from '../src/data/trials.js';
import { trialFight, trialTry, trialScores } from '../src/core/arena/trial.js';
import { trialPm } from '../src/core/hunt/trial-rows.js';
import { charLevelFromXp } from '../src/core/xp.js';
import { trialHeroOf } from '../supabase/functions/hr-accrue/trial-hero.js';

/* what the database must also say (3281-boss-trials.sql hr_trial_group, hr_trial_week; TS-ROWS holds the two together): a Level's group, and the week an
   instant falls in, Monday to Monday 00:00 UTC, with its boss */
export const trialGroupOf = (level) => TRIAL_GROUPS.find((g) => level >= g.from && (g.to === null || level <= g.to)) || null;
export function trialWeekOf(ms) {
  const week = Math.floor((ms - Date.UTC(1970, 0, 5)) / 604800000);
  return { week, boss: TRIAL_BOSSES[week % TRIAL_BOSSES.length] };
}

const parties = JSON.parse(readFileSync(fileURLToPath(new URL('../tools/real-parties/parties.json', import.meta.url)), 'utf8'));
const seatOf = (party, role) => parties.find((p) => p.id === party).read.members.find((m) => trialHeroOf(m).hero.role === role);
const worn = (m, change) => { const c = structuredClone(m); Object.assign(c.state.equipment, change); c.worn_traits = c.worn_signature = null; return c; };

export function check({ fight = trialFight, scores = trialScores, boards = TRIAL_BOARDS } = {}) {
  const bad = [], need = (ok, why) => { if (!ok) bad.push(why); };
  const [room] = TRIAL_BOSSES;
  const go = (m, board, seed = 'a', more = {}) => fight({ hero: () => trialHeroOf(m), room, group: trialGroupOf(charLevelFromXp(trialHeroOf(m).levelXp)), board, seed, rules: boards[board], ...more });
  const mean = (m, board) => [0, 1, 2, 3].reduce((a, i) => a + go(m, board, 's' + i).score, 0) / 4;
  const tank = seatOf('P7', 'tank'), dps = seatOf('P7', 'melee_dps'), healer = seatOf('P5', 'healer');

  const before = JSON.stringify(tank), one = go(tank, 'absorbed', 'a', { keep: true });
  need(one.score === go(tank, 'absorbed').score && JSON.stringify(tank) === before, 'BT-1 the same fight scored twice');

  const atHero = one.events.filter((e) => e.type === 'dmg' && e.t === one.heroId && e.raw && e.ability === 'basic'), t0 = one.events[0].atMs - (one.events[0].atMs % TRIAL.stepMs);
  const avg = (from, to) => { const r = atHero.filter((e) => e.atMs - t0 >= from && e.atMs - t0 < to); return r.reduce((a, e) => a + e.raw, 0) / r.length; };
  need(avg(60000, 90000) > 2.5 * avg(0, 30000), 'BT-2 his blows a minute in are ' + avg(60000, 90000) + ' against ' + avg(0, 30000));
  need(trialPm({ ground: { risePm: 5000 } }) === 1000, 'BT-2 a hunt reads a rise');

  const bare = { helmet: null, body: null, pants: null, boots: null, gloves: null };
  need(mean(tank, 'absorbed') > 1.2 * mean(worn(tank, bare), 'absorbed'), 'BT-3 armor');
  need(mean(dps, 'damage') > 1.1 * mean(worn(dps, { weapon: 'iron_warhammer' }), 'damage'), 'BT-3 weapon');
  const cloth = (t, weapon) => worn(healer, { weapon, ...Object.fromEntries(['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'].map((k) => [k, t + '_' + k])) });
  need(mean(cloth('warlock', 'maple_staff'), 'healing') > 1.15 * mean(cloth('apprentice', 'practice_staff'), 'healing'), 'BT-3 staff');

  const ev = [{ type: 'dmg', u: 9, t: 1, amount: 5, raw: 8, atMs: 1 }, { type: 'dmg', u: 9, t: 1, amount: 6, raw: 100, held: 4, by: 1, atMs: 2 }, { type: 'heal', u: 1, t: 2, amount: 7, atMs: 2 },
    { type: 'heal', u: 1, t: 1, amount: 50, item: 'bread', atMs: 2 }, { type: 'dmg', u: 1, t: 9, amount: 11, atMs: 2 }];
  need(JSON.stringify(scores(ev, 1, true)) === JSON.stringify({ damage: 11, absorbed: 8, healing: 11 }) && scores(ev, 1, false).absorbed === 108, 'BT-4 what each board counts: ' + JSON.stringify(scores(ev, 1, true)));
  need(one.fell && one.events.at(-1).type === 'kill' && one.events.at(-1).atMs - t0 === one.ms && one.track === undefined || one.track.every((t) => t.atMs - t0 <= one.ms), 'BT-4 something after the end');

  for (const g of TRIAL_GROUPS) for (const b of TRIAL_BOARD_IDS) for (const w of boards[b].allies) for (const id of Object.values(trialKitOf(w, g.gear).equipment)) need(!!ITEMS[id], 'BT-5 no such piece ' + id);
  for (let l = 1; l <= 300; l++) need(TRIAL_GROUPS.filter((g) => l >= g.from && (g.to === null || l <= g.to)).length === 1, 'BT-5 Level ' + l);

  need(go(dps, 'damage').ended === 'time' && go(seatOf('P1', 'melee_dps'), 'damage').ended === 'time', 'BT-6 Damage ended early');
  /* an empty quiver, or the wrong shots in it: the free arrows */
  const archer = parties.find((p) => p.id === 'P1').read.members.find((m) => m.state.equipment.weapon === 'practice_bow'), full = go(archer, 'damage').score;
  for (const ammo of [null, 'bronze_bolts', 'coarse_whetstone']) need(go(worn(archer, { ammo }), 'damage').score === full, 'BT-7 a bow with ' + ammo + ' scored ' + go(worn(archer, { ammo }), 'damage').score + ' of ' + full);
  need(one.ended === 'fell' && go(healer, 'healing').ended === 'fell', 'BT-6 a hero outlasted the boss');
  return bad;
}

const MUTANTS = {
  'the boss never gets harder': { boards: Object.fromEntries(TRIAL_BOARD_IDS.map((k) => [k, { ...TRIAL_BOARDS[k], growPm: 0 }])) },
  'the last blow counts': { scores: (e, id) => trialScores(e, id, false) },
  'food counts as healing': { scores: (e, id, f) => trialScores(e.map((x) => ({ ...x, item: undefined })), id, f) },
  'a boss who does not hit': { boards: Object.fromEntries(TRIAL_BOARD_IDS.map((k) => [k, { ...TRIAL_BOARDS[k], blowPm: 10 }])) },
  'luck instead of a seed': { fight: (o) => trialFight({ ...o, seed: o.seed + (luck += 1) }) },
};
let luck = 0;

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, m] of Object.entries(MUTANTS)) { const bad = check(m); console.log((bad.length ? '  caught  ' : '  MISSED  ') + name + (bad.length ? ': ' + bad[0] : '')); if (!bad.length) missed++; }
    process.exit(missed ? 1 : 0);
  }
  const bad = check(), t = trialTry({ hero: () => trialHeroOf(seatOf('P7', 'tank')), room: TRIAL_BOSSES[0], group: TRIAL_GROUPS[2], board: 'absorbed', seed: 'try' });
  const rest = trialTry({ hero: () => trialHeroOf(seatOf('P7', 'tank')), room: TRIAL_BOSSES[0], group: TRIAL_GROUPS[2], board: 'absorbed', seed: 'try', done: t.fights.slice(0, 3) });
  if (JSON.stringify(rest) !== JSON.stringify(t)) bad.push('BT-1 a try played in two calls is another score');
  if (t.fights.length !== TRIAL.fights || !(t.score > 0)) bad.push('BT-1 a try');
  if (bad.length) { console.error('boss-trials: RED\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('boss-trials: PASS (a try of ' + TRIAL.fights + ' scored ' + t.score + ')');
}
