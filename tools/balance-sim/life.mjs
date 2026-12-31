#!/usr/bin/env node
// tools/balance-sim/life.mjs — A PLAYED LIFE on the real engine: a hero or a party from Level 1, hour by hour, on a tier
// (lane/d-balance-audit-2, 2026-11-19; the board's "2026-11-19 Complete balance look").
//
// career.mjs measures the plain hero on Normal for the pace of record. A life measures what players do: the played profile
// (played.mjs: the recorded bars, accessories, spent ammo), a tier, and every supply bought at the store, with Level XP and skill
// XP carried from chunk to chunk less what each death took back. It reproduced real accounts on 2026-11-19: the newest player's
// first 12 hours to the Level, and the busiest four's Level 25 / 50 / 70 within 10%. A what-if tool: it writes nothing under src/.
// playLife() is the same life for a caller (tests/start-kit-pace.mjs plays the start-kit hero with it, 2026-11-20).
//
//   node tools/balance-sim/life.mjs --party mage --policy dangerous --to 70 [--max 220] [--monsters hp=1.1,atk=1.1] [--plain] [--risk steady] [--recruits] [--rares] [--out file.json]
//
//   --party    styles, comma separated (styles.mjs): hammer | tank,healer,bow,mage | ...
//   --policy   rec        the ground the Hunts window advises (src/shell/hunt-list.js recommendedHunt), Normal
//              dangerous  the advised ground on Dangerous, from its floor up
//              deadly     the advised ground on its hardest tier
//              push       the highest open ground whose floor is at most 10 Levels over the party, on its hardest tier
//              idle       the start kit and the start bar, 6 hours in the Mill Cellar (or until its hunt ends at its endsAtLevel), then the advised ground (the idle newcomer)
//              new        the new player as PLAYED (lane/c-levels-7-9 recalibration, 2026-11-20): the start kit and the start bar, the Mill Cellar
//                         until its hunt ends, then the ground its end card names (the advised ground at that Level), KEPT with Hunt again until
//                         the hero passes the top of that ground's band, then the advised ground. The retention dive's blind play stayed in the
//                         Thicket with Wickstead open (17,200 Level XP an hour, Level 10 projected at about 11 h: 27-retention.md:31) and the
//                         real light player P3 pressed Hunt again six times and stopped at Level 9 after 12 h (10-real-players.md §7); idle's
//                         move to Wickstead at Level 8 read Level 10 at half that
//   --monsters every monster row scaled for this run (calibrate.mjs scaleMonsters): a stand-in for a STAT_FORMULA change
//   --plain    the harness's plain hero instead of the played one
//
// Prints hours, net gold, deaths and combat skills at each Level mark, then one line a Level band (hours, Level XP an hour, gold in
// and out, deaths). Chunks are 15 minutes under Level 8, 30 under 12, then an hour. Exit 0 when it ran, 2 on a bad argument.
import { writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadCellRunner } from './cell.mjs';
import { sourceQuery } from '../lib/version-stamp.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const POLICIES = Object.freeze(['rec', 'dangerous', 'deadly', 'push', 'idle', 'new']);
/** The trees a life reads from its `root` beyond src/core and src/data: what a planted copy needs (tests/hunt-core/fixtures/h1.js plant;
    the settle, the cell's fixture and the Hunts window's advice, src/shell/hunt-list.js). */
export const LIFE_TREES = Object.freeze(['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures', 'src/shell', 'src/session', 'src/render']);

/** THE SERVER'S TRAIT ROLL FOR NEW HEROES (hunt-settle.js traitDropsOf: no flame), for playLife's `traitDrops`: each hero's pity starts where
    the server seeds a hero it makes (src/core/first-rare.js freshPity, 1409-first-rare-hours.sql), so a life finds its first Rare when
    a new hero would. `fresh` false starts every hero at none (a hero that has found one before). Lane v0311-rare-rate. */
export async function newHeroRoll(root = ROOT, fresh = true) {
  const { freshPity } = await import(pathToFileURL(join(root, 'src/core/first-rare.js')).href + sourceQuery(root));
  const pity = new Proxy({}, { get: (t, k) => (typeof k !== 'string' || Object.prototype.hasOwnProperty.call(t, k) ? t[k] : (t[k] = fresh ? freshPity() : {})) });
  return { luckPm: {}, pity, found: [] };
}

let loaded = null;
/* the engine and the data a life reads, loaded once a process (a caller plays several lives) */
async function world(root) {
  if (loaded && loaded.root === root) return loaded;
  const u = (p) => pathToFileURL(join(root, p)).href;
  const R = await loadCellRunner(root);
  const { BUILD } = await import(u('src/build-info.js'));
  const { recommendedHunt } = await import(u('src/shell/hunt-list.js') + sourceQuery(root));
  const G = await import(u('src/data/hunt-grounds.js'));
  const { HUNT_INDEX } = await import(u('src/data/hunts.js'));
  const { contractXpPerH } = await import(u('src/data/balance-sheet.js'));
  const { hoursForLevel } = await import(u('src/core/hunt/danger.js') + sourceQuery(root));
  const huntOf = (g) => HUNT_INDEX[G.HUNT_GROUNDS[g].hunt || g];
  const OPEN = (Array.isArray(G.OPEN_GROUNDS) ? G.OPEN_GROUNDS : Object.keys(G.OPEN_GROUNDS)).filter((g) => !huntOf(g).staged);
  const { DANGER_GROUNDS } = await import(u('src/data/danger.js') + sourceQuery(root));
  /* the step a hunt opens at for a hero who never held one on the ground: its openStep, else its band's floor (1105-first-hunt-floor.sql) */
  const floorStepOf = (g) => { const r = DANGER_GROUNDS[g]; return !r ? 0 : Number.isInteger(r.openStep) ? r.openStep : Number.isInteger(r.floorStep) ? r.floorStep : 0; };
  loaded = { root, R, BUILD, recommendedHunt, G, OPEN, floorOf: (g) => huntOf(g).band[0], topOf: (g) => huntOf(g).band[1], floorStepOf, contractXpPerH, hoursForLevel };
  return loaded;
}

/** One life: `party` (styles) on `policy` from Level 1 until every seat reaches `to` or `maxHours` pass. `xp` ({ charLevelFromXp,
    charXpForLevel }) reads Levels on another curve than the game's (a caller's planted curve; the engine keeps the game's).
    Returns { hours, reached, miles, trace, bank, contractXpPerH }: miles['seat:Level'] = { h, bank, ground, tier, skills }. */
export async function playLife({ party, policy = 'rec', to = 50, maxHours = 300, plain = false, xp = null, root = ROOT, seedBase = 7000, risk = null, startMargin = 20, onChunk = null, recruits = null, traitDrops = null, fine = false, stop = null }) {
  if (!Array.isArray(party) || !party.length || !POLICIES.includes(policy) || !(to > 1) || !(maxHours > 0)) throw new Error('playLife: bad arguments');
  const W = await world(root), { R, recommendedHunt, T, G, OPEN, floorOf, topOf, floorStepOf } = W, XP = xp || R.XP;
  const seats = party.map(() => ({ levelXp: 0, skills: {} }));
  /* recruits { atLevel, levelsUnder, maxLevel } (src/data/recruits.js RECRUITS; career.mjs, one kind of hunt 2026-12-12): party[0] hunts alone
     until it reaches atLevel, then the rest join at its Level (less levelsUnder, never past maxLevel) with no skill XP; at Level 1 the four start together */
  let on = recruits && party.length > 1 && recruits.atLevel > 1 ? 1 : party.length;
  const hunting = () => seats.slice(0, on);
  const bank = party.map(() => ({ coin: 0, loot: 0, store: 0, deaths: 0 }));
  const lv = (s) => XP.charLevelFromXp(s.levelXp);
  /* XP as the hours the table gives it: a kill pays a share of the hero's own Level, so inside a chunk the hours go evenly, the XP does not */
  const refHours = (x) => { const L = R.XP.charLevelFromXp(x), a = R.XP.charXpForLevel(L), b = R.XP.charXpForLevel(L + 1);
    let t = b > a ? ((x - a) / (b - a)) * W.hoursForLevel(L) : 0;
    for (let q = 1; q < L; q++) t += W.hoursForLevel(q);
    return t; };
  const trace = [], miles = {};
  let hours = 0, chunk = 0, held = null;
  /* risk: the life plays the Danger scale as the server does (a stance, each hunt opening startMargin steps under the step last held on that
     ground, the band's floorStep on a ground never held: src/data/danger.js DANGER.startMargin, 1105-first-hunt-floor.sql); null plays every
     ground's rows as written. A chunk is the simulator's cut, not a new hunt: the next chunk on the same ground, the hunt not ended, goes on at the step it held (lane/early-pace: it
     re-opened 20 steps under every quarter hour, so a fresh hero on the Thicket never climbed past step 15 and a Level 9 read a cheaper
     Level 10 than a Level 8 did) */
  const heldStep = {};
  let going = null;
  while (hours < maxHours && Math.min(...hunting().map(lv)) < to) {
    const levels = hunting().map(lv), L = Math.min(...levels);
    /* fine (tests/early-pace.mjs): three minutes under Level 8. A quarter hour keeps the first hero alone past the recruits' Level 5, and dates the
       Levels it spans by raw XP, which reads Level 7 at 3x Level 6's time on a curve whose XP an hour is level from 5 on (2026-12-20) */
    let chunkH = L < 5 && fine ? 0.02 : L < 8 ? (fine ? 0.05 : 0.25) : L < 12 ? 0.5 : 1;
    /* the ground goes by the engine's Levels: on a planted curve (xp) a hero the Cellar has ended for would else replay an empty hunt for ever */ const engineLv = hunting().map((s) => R.XP.charLevelFromXp(s.levelXp));
    let ground = recommendedHunt(engineLv).hunt, tier = 'normal', extra = {};
    /* the idle newcomer stays in the Cellar for its first 6 hours, or until the Cellar's hunt ends for it (hunt-grounds.js endsAtLevel: the
       end card then names the advised ground, which it takes) */
    if (policy === 'idle') {
      const exit = G.HUNT_GROUNDS.mill_cellar.endsAtLevel;
      if (hours < 6 && !(Number.isInteger(exit) && Math.max(...engineLv) >= exit)) ground = 'mill_cellar';
      extra = { startBar: true, gear: { starter: true }, profile: undefined };
    }
    /* the new player as played: the Cellar until it ends, then the end card's ground with Hunt again until the hero passes its band */
    if (policy === 'new') {
      const exit = G.HUNT_GROUNDS.mill_cellar.endsAtLevel, top = Math.max(...engineLv);
      if (!(Number.isInteger(exit) && top >= exit)) ground = 'mill_cellar';
      else {
        if (held === null || top > topOf(held)) held = ground;
        ground = held;
      }
      extra = { startBar: true, gear: { starter: true }, profile: undefined };
    }
    if (policy === 'push') { const ok = OPEN.filter((g) => floorOf(g) <= L + 10).sort((a, b) => floorOf(b) - floorOf(a)); if (ok.length) ground = ok[0]; }
    /* (the deadly and dangerous policies' harder tiers left with the tier rows, lane/retire-tier-chain: every chunk plays the ground as built) */
    /* a party walks a ground of rooms once and its end sends it home (hunt-grounds.js `rooms`): three minutes is the Cellar's whole walk (7,181 Level XP each, as
       played 2026-12-26), where a longer chunk went back in and paid it twice */
    if (on > 1 && G.HUNT_GROUNDS[ground].rooms === true) chunkH = 0.05;
    const cell = { id: 'life:' + chunk, ground, party: party.slice(0, on), startBySeat: hunting().map((s) => ({ levelXp: s.levelXp, skills: { ...s.skills } })), hours: chunkH, seeds: 1,
      seedBase: seedBase + chunk, segmentH: chunkH, windowMs: 600000, supply: 'store', ...(plain ? {} : { profile: 'played' }),
      /* traitDrops: the server's Trait roll (hunt-settle.js traitDropsOf), one object the whole life, so pity carries chunk to chunk (lane v0311-rare-rate) */
      ...(traitDrops ? { traitDrops } : {}),
      ...extra, ...(risk ? { options: { risk, danger: going === ground ? heldStep[ground]
        : Number.isInteger(heldStep[ground]) ? Math.max(0, heldStep[ground] - startMargin) : floorStepOf(ground) } } : {}) };
    const m = R.runCell(cell), h = m.party.hours, before = hunting().map((s) => s.levelXp);
    m.heroes.forEach((x, i) => {
      const s = seats[i], b = bank[i];
      s.levelXp = Math.max(XP.charXpForLevel(lv(s)), s.levelXp + x.raw.levelXp - x.raw.xpLostLevel);
      for (const k of Object.keys({ ...x.raw.skillXp, ...x.raw.xpLostSkill })) s.skills[k] = Math.max(0, (s.skills[k] || 0) + (x.raw.skillXp[k] || 0) - (x.raw.xpLostSkill[k] || 0));
      b.coin += x.raw.coin; b.loot += x.raw.income - x.raw.coin; b.store += x.raw.store; b.deaths += x.deaths;
    });
    /* a Level crossed inside the chunk is dated by linear interpolation of the chunk's XP (career.mjs), or of the hours that XP is worth (fine) */
    hunting().forEach((s, i) => {
      for (let q = XP.charLevelFromXp(before[i]) + 1; q <= lv(s); q++) {
        const need = XP.charXpForLevel(q), clock = fine ? refHours : (x) => x, t0 = clock(before[i]), f = s.levelXp > before[i] ? (clock(need) - t0) / (clock(s.levelXp) - t0) : 1;
        if (miles[i + ':' + q] === undefined) miles[i + ':' + q] = { h: Math.round((hours + f * h) * 100) / 100, exactH: hours + f * h, bank: { ...bank[i] }, ground, tier,
          skills: Object.fromEntries(R.COMBAT_SKILLS.map((k) => [k, R.XP.skillLevelFromXp(k, s.skills[k] || 0)])) };
      }
    });
    /* a caller's read of each chunk (tests/tally-ladder.mjs: kills by monster on the ground the hero stood on) */
    if (onChunk) onChunk({ m, ground, hoursBefore: hours, levels });
    hours += h;
    if (risk && Array.isArray(m.party.danger) && m.party.danger.length) heldStep[ground] = m.party.danger[m.party.danger.length - 1][3];
    /* the hunt goes on unless a hero's ended it (an outgrown Cellar, a death that ends it: cell.mjs heroes[].ended, a reason map) */
    going = Number.isInteger(heldStep[ground]) && !m.heroes.some((x) => x.ended && Object.keys(x.ended).length) ? ground : null;
    trace.push({ chunk, h, hours: Math.round(hours * 100) / 100, ground, tier, levels, deaths: m.heroes.map((x) => x.deaths), xpPerH: m.heroes.map((x) => x.levelXpPerH),
      coinPerH: m.heroes.map((x) => x.coinPerH), incomePerH: m.heroes.map((x) => x.incomePerH), storePerH: m.heroes.map((x) => x.storePerH), lowHp: m.heroes.map((x) => x.encMinHpPct.p50) });
    chunk++;
    /* stop(): a caller's early end, read after each chunk (tests/first-rare.mjs: every hero has found its first Rare) */
    if (stop && stop()) break;
    if (on < party.length && lv(seats[0]) >= recruits.atLevel) {
      const at = Math.max(1, Math.min(recruits.maxLevel ?? Infinity, lv(seats[0]) - (recruits.levelsUnder || 0)));
      for (let i = 1; i < party.length; i++) seats[i] = { levelXp: XP.charXpForLevel(at), skills: {} };
      on = party.length;
    }
  }
  return { hours, reached: seats.map(lv), miles, trace, bank, contractXpPerH: W.contractXpPerH };
}

async function main() {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
  const policy = arg('policy', 'rec'), party = String(arg('party', '')).split(',').filter(Boolean);
  const target = Number(arg('to', 50)), maxHours = Number(arg('max', 300)), plain = process.argv.includes('--plain');
  if (!party.length || !POLICIES.includes(policy) || !(target > 1) || !(maxHours > 0)) {
    console.error('usage: node tools/balance-sim/life.mjs --party <style,...> --policy ' + POLICIES.join('|') + ' --to <Level> [--max hours] [--monsters hp=1.1,atk=1.1] [--plain] [--risk <stance>] [--recruits] [--rares] [--out file.json]');
    process.exit(2);
  }
  await world(ROOT);
  if (arg('monsters', null)) {
    const { scaleMonsters } = await import('./calibrate.mjs');
    await scaleMonsters(Object.fromEntries(arg('monsters').split(',').map((p) => p.split('=')).map(([k, x]) => [k, Number(x)])));
  }
  /* --risk <stance> plays the Danger scale on that stance; --recruits brings the rest of the party in at src/data/recruits.js RECRUITS (one kind
     of hunt, 2026-12-12): what LEVEL_PACE.newPlayer names, so tests/balance-guard.mjs G6 plays the same life tests/start-kit-pace.mjs does */
  const risk = arg('risk', null), recruits = process.argv.includes('--recruits') ? (await import(pathToFileURL(join(ROOT, 'src/data/recruits.js')).href)).RECRUITS : null;
  /* --rares: the server's Trait roll on (hunt-settle.js traitDropsOf: no flame, each hero's pity where the server seeds a new hero,
     newHeroRoll), so the life counts the Rares its heroes find and when each finds its first (lane v0311-rare-rate) */
  const rares = process.argv.includes('--rares') ? await newHeroRoll(ROOT) : null, seen = [];
  const { hours, reached, miles, trace, contractXpPerH } = await playLife({ party, policy, to: target, maxHours, plain, risk, recruits, traitDrops: rares,
    onChunk: rares ? () => seen.push(rares.found.length) : null });
  const k = (n) => Math.round(n / 1000) + 'k';
  console.log(`${party.join('+')} (${policy}${risk ? ', ' + risk : ''}${recruits ? ', recruits' : ''}${policy === 'idle' || policy === 'new' ? ', start kit' : plain ? ', plain' : ', played'}${arg('monsters', null) ? ', monsters ' + arg('monsters') : ''}): ${hours.toFixed(1)} h -> Level ${reached.join('/')}`);
  for (const Lm of [5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110]) {
    const r = party.map((_, i) => miles[i + ':' + Lm]);
    if (!r.every(Boolean)) continue;
    console.log(`  Level ${Lm} at ${r[0].h} h on ${r[0].ground} (${r[0].tier}): ` + r.map((x, i) => `${party[i]} net ${k(x.bank.coin + x.bank.loot - x.bank.store)} (store ${k(x.bank.store)}), ${x.bank.deaths} deaths, ` +
      Object.entries(x.skills).filter(([, v]) => v > 1).map(([s, v]) => s + ' ' + v).join(' ')).join(' | '));
  }
  const EDGES = [1, 10, 25, 40, 55, 70, 85, 100, 1e9], n = party.length, mean = (a) => a.reduce((s, x) => s + x, 0) / n;
  console.log('  band | hours | Level XP an hour a hero (x the pace contract at the band\'s middle) | coin / income / store an hour a hero | deaths | first seat\'s typical low HP');
  for (let b = 0; b < EDGES.length - 1; b++) {
    const tr = trace.filter((t) => Math.min(...t.levels) >= EDGES[b] && Math.min(...t.levels) < EDGES[b + 1]);
    if (!tr.length) continue;
    const H = tr.reduce((s, t) => s + t.h, 0), w = (f) => tr.reduce((s, t) => s + t.h * mean(f(t)), 0) / H;
    const mid = (EDGES[b] + Math.min(EDGES[b + 1], Math.max(...reached))) / 2, low = tr.map((t) => t.lowHp[0]).sort((a, c) => a - c);
    console.log(`  ${EDGES[b]}-${EDGES[b + 1] > 999 ? '' : EDGES[b + 1] - 1} | ${H.toFixed(1)} | ${k(w((t) => t.xpPerH))} (${(w((t) => t.xpPerH) / contractXpPerH(mid)).toFixed(2)}) | ${k(w((t) => t.coinPerH))} / ${k(w((t) => t.incomePerH))} / ${k(w((t) => t.storePerH))} | ${tr.reduce((s, t) => s + t.deaths.reduce((a, x) => a + x, 0), 0)} | ${low[low.length >> 1]}%`);
  }
  if (rares) {
    /* hero-hours (the chunk's hours x the heroes hunting) and the Rares found in each Level band. After a find pity starts at 0, so a
       short band reads under the long-run rate (personal-loot.js: its first hours roll at 0.341 x the chance) */
    for (let b = 0; b < EDGES.length - 1; b++) {
      let H = 0, f = 0;
      trace.forEach((t, i) => { if (Math.min(...t.levels) >= EDGES[b] && Math.min(...t.levels) < EDGES[b + 1]) { H += t.h * t.levels.length; f += seen[i] - (i ? seen[i - 1] : 0); } });
      if (H) console.log(`  Rares ${EDGES[b]}-${EDGES[b + 1] > 999 ? '' : EDGES[b + 1] - 1}: ${f} in ${H.toFixed(1)} hero-hours`);
    }
    const firsts = rares.found.filter((x, i, a) => a.findIndex((y) => y.key === x.key) === i).map((x) => x.key);
    console.log(`  first Rare: ${firsts.length} of ${party.length} heroes found one`);
  }
  if (arg('out', null)) writeFileSync(resolve(arg('out')), JSON.stringify({ policy, party, hours, reached, miles, trace }));
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
