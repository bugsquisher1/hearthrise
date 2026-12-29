// tests/hunt-core/first-week-bands.mjs — THE FIRST WEEK HOLDS ITS BAND, EVERY WAY TO FIGHT (Tyler's balance ruling
// 2026-10-25; lane b-balance-baseline). Run by run-all.mjs; `--only a,b` plays just those cases and their mutants. Plays the REAL engine through tools/balance-sim's cell
// runner (the settle the world tick runs, play-ground.mjs), deterministic on a commit. Every bar is one of the
// ruling's absolute targets, never a pinned number, so a legitimate data change re-pins nothing; a balance move that
// breaks a first-week hard target turns it red.
//
// THE FRESH HERO: the style's practice set (start-kit.js STARTER_SETS: every new hero owns all six) and its set's body piece (START_BODY,
// the designer's NK-1 2026-11-30: the floor kit is a real hero, not a naked one); risk-ladder's unready hero wears the weapons alone,
// every combat skill at its Level, the reference bar and store supplies bought per use (the store bill is the whole
// supply cost). Seven ways to fight: sword + shield, dual axes, hammer, bow, crossbow, wand + spellbook, staff.
//
//   four-<ground>  ONE KIND OF HUNT (Tyler 2026-12-12: every account hunts as its four, never measured on a lone hero): for each ground the
//                  Hunts window sends a company to in the first day (recommendedHunt, Levels 1-15, and every open ground whose floor is 15 or under: the Meadowbrook
//                  Thicket, the Sewer and Wickstead), at its floor, three fours in the practice sets that seat every way to fight play an hour, every hero holding every bar
//   first-hero-<ground>  a first-day ground under the recruits' Level (src/data/recruits.js: the Mill Cellar), the account's one hero before its four
//                  joins: each way to fight plays an hour at its floor and holds every bar
//   above-your-level-words  THE WORDS ON A GROUND ABOVE YOUR LEVEL ARE TRUE (panel 2026-11-01: "expect losses" sat on the best XP on the list):
//                  hunt-list.js ABOVE_LEVEL_WORDS claims more XP, harder hits, and that weak armor can spend more on food than it earns or
//                  die. Each claim is played here against the ground that fits: a balance change that makes one false turns this red.
//   bigger-pulls-words  a harder hunt's words and the coach's "How hard can you hunt?" (more monsters pay more XP once your heroes can hold them), played: a Level 18 hero in Wickstead at 8 each
//                  against as built, and a fresh one who cannot hold them (it dies, dips, or bottoms out under Normal's 60%).
// NO PROFIT MOLDS (Tyler 2026-11-13): no bar here grades gold. The old +25% bar, "the push loses gold" and "a held pull nets more" are
// retired with their gold-only mutant; the words' supply claim ("you'll spend more on supplies") is a store bill, still played.
//   cape-cut       a Wyrmgilt Mantle and a food's buff, played: each reaches the fight and moves damage taken as far as dice allow, the same swings viewed or with the browser closed
//   risk-ladder    THE RISK IS THE MONSTERS (Tyler 2026-11-04): in range is safe; on a harder ground a hero earns well over the ground that fits and its supply bill follows, an unready hero dies and
//                  a built one holds, with no rule behind any of it (hunt-core/damage.mjs same-blow-at-any-level); a watched hunt and a closed browser die alike; a Level 1 behind high friends earns
//                  next to nothing, and a party that pushes together is paid in full.
//   armor-rungs    every armor rung on its upper tier's own grounds, exact: each weight's mean piece takes plate 5-8%, leather 3-8%, cloth 3-9.5% off what reaches HP (12-targets 8.4); only the cloth pieces named here stand still.
//   weapon-rungs   the hammer's and the hatchets' tier 2 and tier 3 each pay at least +5% Level XP an hour over the tier behind, on the first ground the rung is worn for.
//   glade-harder   Tyler's harder monsters (accuracy 0.80), both paths, on the hunt the server starts (Steady from the open step, 2026-12-11): felt at
//                  the floor, no death or dip, pace, a hero past the band climbs to its top step and stops there, and pressing deeper pays more XP.
//   before-bonuses the analyzer's "before bonuses" is the even share, not what was paid.
//   THE BARS (per hero): no death; Level XP an hour at least half the pace of record at that Level (level-pace.json: a way to fight that cannot clear the ground
//   earns nothing near it). ALONE: no dip under 25% HP (a close call; the ruling allows one per 12 h, and the first
//   solo floors measured none in 48 h a way to fight) and the typical encounter at 60% HP or more (Normal or easier).
//   THE STARTER PARTY, whose tank takes every blow in practice gear: at most one dip in the cell (measured 0.25-0.5 per
//   12 h) and the typical encounter at 50% or more (its first hour measured 61%, Normal's lower edge: the bar is the
//   middle of Hard, so a reshuffle of the dice does not trip it and a lethal floor does).
//
// Measured when written (lane b-balance-baseline, 1,146 cells, tools/balance-sim/verdict-summary.json): the worst
// first-day hero is the Healer at 0.82x the pace; the practice sets' twelve-hour hunts finished 112 of 112 alone at the
// first floors and 8 of 8 as a duo or a four at the Sewer floor. About 40 s on one core, mutants included.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { makeReport, ROOT, plant, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const { loadCellRunner } = await import(pathToFileURL(join(ROOT, 'tools/balance-sim/cell.mjs')).href);
const { PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const PACE = JSON.parse(readFileSync(join(ROOT, 'tools/balance-sim/level-pace.json'), 'utf8'));

const WAYS = Object.freeze(['tank', 'axes', 'hammer', 'bow', 'crossbow', 'mage', 'healer']);
const PARTIES = Object.freeze({ duo: ['tank', 'healer'], four: ['tank', 'healer', 'bow', 'mage'] });
/* the first day's fours: every way to fight seated once at least, a tank or a crossbow to lead, a staff to mend */
const FOURS = Object.freeze({ starter: PARTIES.four, melee: ['tank', 'healer', 'axes', 'hammer'], crossbow: ['crossbow', 'healer', 'bow', 'mage'] });
const BAR = Object.freeze({ solo: { minHpP50: 60, dips: 0 }, party: { minHpP50: 50, dips: 1 }, paceShare: 0.5 });
const HOURS = 1, FOUR_SEEDS = 1;
const STARTER = Object.freeze({ starter: true });

/* THE FIRST DAY'S GROUNDS, from the game's own advice (never a typed list): where a company is sent at Levels 1-15 */
const { recommendedHunt } = await import(pathToFileURL(join(ROOT, 'src/shell/hunt-list.js')).href + V);
const G = await import(pathToFileURL(join(ROOT, 'src/data/hunt-grounds.js')).href + V);
const { HUNT_INDEX } = await import(pathToFileURL(join(ROOT, 'src/data/hunts.js')).href + V);
const HL = await import(pathToFileURL(join(ROOT, 'src/shell/hunt-list.js')).href + V);
const DZ = await import(pathToFileURL(join(ROOT, 'src/core/hunt/danger.js')).href + V);
/* THE DANGER ROWS as the played tree has them: this tree's, a mutant's own copy while a mutant plays (a row planted in the copy must be read from the copy) */
const linesAt = async (root) => ({ DZ: await import(pathToFileURL(join(root, 'src/data/danger.js')).href + V) });
let LINES = await linesAt(ROOT);
const groundOf = (hunt) => Object.values(G.OPEN_GROUNDS).find((g) => g.hunt === hunt).id;
const FIRST = [...new Set([...Array.from({ length: 15 }, (_, i) => recommendedHunt(Array(4).fill(i + 1))).filter(Boolean).map((r) => r.hunt),
  /* ...and every open ground a first-day company may walk into at its floor (the Sewer: the road by Level opens on Wickstead past it) */
  ...HL.huntRows().filter((r) => r.band[0] <= 15).map((r) => r.hunt)])].map(groundOf);
/* ONE HERO FIRST (src/data/recruits.js, Tyler RD-Q6 a): an account's recruits join at RECRUITS.atLevel, so a ground whose floor is under it is the first hero's
   own (each way to fight, alone: the account has no other hero yet); every ground from it is the company's four */
const { RECRUITS } = await import(pathToFileURL(join(ROOT, 'src/data/recruits.js')).href + V);
const floorOf = (g) => HUNT_INDEX[G.OPEN_GROUNDS[g].hunt].band[0];

/** The bars, per hero of a played cell: null when every hero holds them, else the first one broken, in words. `bar` (optional): a cell's
    own dips and typical-low bar in place of the party size's (glade-harder's scale bar, SCALE_BAR below); dips null judges none (FIRST_BAR), pace false
    judges no pace (glade-harder reads the pace on the company). */
export function judge(r, level, tag, own = null) {
  const bar = own || (r.heroes.length > 1 ? BAR.party : BAR.solo);
  for (const h of r.heroes) {
    const who = tag + ' ' + h.style + ' at L' + level;
    if (h.deaths) return who + ': ' + h.deaths + ' death(s) in ' + h.hours + ' h (killed by ' + JSON.stringify(h.killers) + ')';
    if (bar.dips !== null && h.closeCallsPer12h.k > bar.dips) return who + ': ' + h.closeCallsPer12h.k + ' dip(s) under 25% HP in ' + h.hours + ' h (the bar is ' + bar.dips + ')';
    if (h.encMinHpPct.p50 !== null && h.encMinHpPct.p50 < bar.minHpP50) return who + ': the typical encounter bottoms out at ' + h.encMinHpPct.p50 + '% HP (the bar is ' + bar.minHpP50 + '%)';
    const pace = PACE.rate[Math.min(level, PACE.ceiling - 1)];
    if (bar.pace !== false && h.levelXpPerH < BAR.paceShare * pace) return who + ': ' + h.levelXpPerH + ' Level XP/h, under half the pace of record (' + pace + ')';
  }
  return null;
}

/* THE HUNT THE PACE WAS MEASURED ON (level-pace.json: the company on the Steady stance, careers open a ground at its open step, Tyler 2026-12-12
   one kind of hunt): a first-day cell plays the same start, or it reads a stance-less hunt against a stanced pace */
const PACE_START = (g) => ({ options: { risk: LINES.DZ.DEFAULT_RISK, danger: LINES.DZ.openStepOf(LINES.DZ.DANGER_GROUNDS[g]) } });
/* ...and so its bars are the scale's (glade-harder's SCALE_BAR, the designer's re-aim of 2026-12-11): no death, the typical pull at or over Steady's clean
   line. Steady climbs a step while pulls end over that line and falls back one at a dip under 25%, so a dip is the climb finding its ceiling, not a
   near death: the first hero alone allows none, a four up to two an hour. MEASURED (set v0.3.9 + Wickstead from 10, start kit, step 0, seeds 0-3,
   the three fours): Thicket, Wickstead and Sewer fronts 0-2 an hour, typical low 46-62%, no death in 36 cell-hours.
   A FOUR ON A STANCE THAT BREAKS OFF (Careful and Steady fall back before a death, RD-Q3 a, Tyler 2026-12-22; src/data/danger.js RISKS) is judged
   by what its players feel, no death and the pace, not by its dips: a dip there is the climb's own fall-back. MEASURED (v0.3.38 freeze, Wickstead
   at 10, the three fours, 8 seeds of an hour each): no death in 24 cell-hours and over two dips in 1 of them; v0.3.37 as live: no death,
   over two dips in 4 of 24, the starter four at 0.71x the XP. Only a stance that can die (Bold, breakOff false) keeps the dip bar. */
/* a four's typical low is read over three seeds (2026-12-22): at Wickstead's floor one hour alone reads the tank 44 to 52%, before the early grounds' Levels and
   after them, so one seed judged the dice. No death is allowed in any of the three */
const FIRST_SEEDS = 3;
const STANCE_DIES = LINES.DZ.RISKS[LINES.DZ.DEFAULT_RISK].breakOff === false;
const FIRST_BAR = (party) => Object.freeze({ minHpP50: SCALE_BAR.minHpP50, dips: party ? (STANCE_DIES ? 2 * HOURS * FIRST_SEEDS : null) : 0 });
const cases = {};
for (const g of FIRST.filter((x) => floorOf(x) < RECRUITS.atLevel)) {
  cases['first-hero-' + g] = (R) => {
    const L = floorOf(g);
    for (const s of WAYS) {
      const why = judge(R.runCell({ id: 'fw:' + g + ':' + s + ':start', ground: g, party: [s], level: L, gear: STARTER, hours: HOURS, seeds: FOUR_SEEDS, ...PACE_START(g) }), L, g + ' the first hero,', FIRST_BAR(false));
      if (why) return why;
    }
    return null;
  };
}
for (const g of FIRST.filter((x) => floorOf(x) >= RECRUITS.atLevel)) {
  cases['four-' + g] = (R) => {
    const L = floorOf(g);
    for (const [k, party] of Object.entries(FOURS)) {
      const why = judge(R.runCell({ id: 'fw:' + g + ':' + k + ':start', ground: g, party, level: L, gear: STARTER, hours: HOURS, seeds: FIRST_SEEDS, ...PACE_START(g) }), L, g + ' ' + k + ' four,', FIRST_BAR(true));
      if (why) return why;
    }
    return null;
  };
}
/* the advice itself: the first day walks a company over three grounds at least, or this guard plays nothing new */
cases['first-day-grounds'] = () => (FIRST.length >= 3 ? null : 'the Hunts window sends a company only to ' + FIRST.join(', ') + ' in Levels 1-15');

/* THE WORDS, PLAYED: a Level 11 sword and shield in the Glade against Wickstead, the ground that fits it, and a hero not ready for it */
cases['above-your-level-words'] = (R) => {
  const words = HL.ABOVE_LEVEL_WORDS;
  if (!/^Higher risk/.test(words) || !/better loot/.test(words)) return 'the words claim something this case does not play: ' + words;
  const L = 11, fits = recommendedHunt([L]);
  const above = G.OPEN_GROUNDS.mosslight_glade;
  if (!String(HL.rangeWords(HL.huntRows().find((r) => r.hunt === above.hunt), L)).includes(words)) return 'a Level ' + L + ' hero is not warned on ' + above.hunt;
  const play = (ground, style, level, gear) => R.runCell({ id: 'words:' + ground + ':' + style + ':' + level, ground, party: [style], level, hours: 1, seeds: 1, ...(gear ? { gear } : {}) }).heroes[0];
  const inFit = play(groundOf(fits.hunt), 'tank', L), inAbove = play(above.id, 'tank', L);
  if (!(inAbove.levelXpPerH > inFit.levelXpPerH)) return 'more XP: ' + inAbove.levelXpPerH + ' Level XP/h above the level, ' + inFit.levelXpPerH + ' on the ground that fits';
  if (!(inAbove.dmgPerMonsterSwing > inFit.dmgPerMonsterSwing)) return 'stronger: ' + inAbove.dmgPerMonsterSwing + ' a monster swing above the level, ' + inFit.dmgPerMonsterSwing + ' on the ground that fits';
  /* 500 g an hour (lane/b-econ2: meals about 0.6x put the Glade's bill at about 870; a store heal at 1 g reads about 110) */
  if (!(inAbove.storePerH > 500 && inAbove.storePerH > inFit.storePerH * 3)) return 'more on supplies: ' + inAbove.storePerH + ' g/h on the store above the level, ' + inFit.storePerH + ' on the ground that fits';
  const dies = play(above.id, 'sword', 2, STARTER);
  if (!dies.deaths) return 'or to die: a Level 2 sword in the practice set lived an hour in the Glade';
  return null;
};

cases['bigger-pulls-words'] = (R) => {
  const play = (level, density, gear) => R.runCell({ id: 'pull:' + level + ':' + density, ground: 'wickstead', party: ['tank'], level, hours: 1, seeds: 1, ...(density ? { density } : {}), ...(gear ? { gear } : {}) }).heroes[0];
  const built = play(18, 0), big = play(18, 8), fresh = play(8, 8, STARTER);
  if (!(big.levelXpPerH > built.levelXpPerH)) return 'a hero who can hold 8 earns ' + big.levelXpPerH + ' XP/h at 8, ' + built.levelXpPerH + ' as built';
  /* a hero who cannot hold them is pushed past Normal: it dies, dips under 25%, or its typical encounter bottoms out under Normal's 60% */
  if (!(fresh.deaths > 0 || fresh.closeCallsPer12h.k > 0 || fresh.encMinHpPct.p50 < BAR.solo.minHpP50)) return 'a fresh hero at 8 held them (typical ' + fresh.encMinHpPct.p50 + '%, no dip, no death): the words say "once your heroes can hold them"';
  return null;
};
/* THE RISK IS THE MONSTERS (Tyler 2026-11-04: "either A. The player or party dies, or B. They have to spend more on supplies to stay alive ... it's inherent in the game, not a penalty driven system").
   tools/balance-sim plans risk and riskclimb have the whole table; this holds its shape. AVERAGE: the Level's helm, body and boots on store food. BUILT: every slot of the Level's best on crafted food,
   eating early. BOTH PATHS: a watched hunt (10 s settles) and a closed browser (10 min). */
const AVERAGE = Object.freeze({ gear: { armourSlots: ['helmet', 'body', 'boots'] } }), BUILT = Object.freeze({ supply: 'own', bar: { eatPct: 70 } });
cases['risk-ladder'] = (R) => {
  const play = (ground, party, level, build, o) => R.runCell({ id: 'risk:' + ground + ':' + party + ':' + level + ':' + JSON.stringify([build, o]), ground, party, level, hours: 1, seeds: 1, windowMs: 120000, ...build, ...(o || {}) }).heroes;
  /* IN RANGE IS SAFE: the top ground, a full mix on store food at its floor. */
  for (const h of play('coppercap_warrens', PARTIES.four, 32, AVERAGE)) if (h.deaths) return 'in range, the Warrens at 32 killed ' + h.style + ' ' + h.deaths + ' time(s)';
  /* A PUSH PAYS AND THE BILL FOLLOWS, ON ITS OWN: a Level 10 tank, six Levels under the Glade, against the Thicket, the ground its Level fits (8 to 14; Wickstead opens at 12). */
  const [avg] = play('mosslight_glade', ['tank'], 10, AVERAGE), [fits] = play('meadowbrook_thicket', ['tank'], 10, AVERAGE);
  if (!(avg.levelXpPerH > fits.levelXpPerH * 1.5)) return 'pushing pays ' + avg.levelXpPerH + ' XP/h against ' + fits.levelXpPerH + ' on the ground that fits: the push is the fastest way up, or there is no reason to try';
  if (!(avg.storePerH > 1000 && avg.storePerH > fits.storePerH * 3)) return 'the push bills ' + avg.storePerH + ' g/h on the store against ' + fits.storePerH + ' on the ground that fits: harder monsters cost supplies, or nothing is at stake';
  /* THE BUILD DECIDES: fifteen Levels under, the practice set dies; ten under, a built hero holds, and eats far more of its own food than on the ground that fits. */
  /* "Dies" (re-derived 2026-11-05 from the rule, with the fixture on the server's map): at least twice an hour on the mean of eight dice. The old "3 in one seed's hour" was a number read off the fixture's old map; here one seed reads anywhere from 0 to 6, so one seed is a coin. These eight read 3.0 an hour, twelve 2.5, eight others 3.5. */
  /* (the unready hero is the practice weapons alone, nothing worn: since NK-1 a new hero also wears its set's body piece, start-kit.js
     START_BODY, which keeps a Level 1 at the Glade alive 15 times in 8 h where this reads the rule's two deaths an hour) */
  const [poor] = play('mosslight_glade', ['tank'], 1, { gear: { ...STARTER, noArmour: true } }, { seeds: 8 }), [built] = play('mosslight_glade', ['tank'], 6, BUILT), [builtFits] = play('meadowbrook_thicket', ['tank'], 6, BUILT);
  if (!(poor.deaths >= 2 * poor.hours)) return 'fifteen Levels under the Glade the practice set died ' + poor.deaths + ' time(s) in ' + poor.hours + ' h (typical ' + poor.encMinHpPct.p50 + '%)';
  if (built.deaths) return 'ten Levels under the Glade a built hero died ' + built.deaths + ' time(s): the build no longer changes the outcome';
  if (!(built.eatsPerH.own >= 20 && built.eatsPerH.own > builtFits.eatsPerH.own * 3)) return 'a built hero ate ' + built.eatsPerH.own + ' of its own meals an hour above its level, ' + builtFits.eatsPerH.own + ' on the ground that fits';
  /* ARMOR READS WHO STRUCK, ON THE DEFAULT FOOD (2026-11-04; the hero who never touched its bar): ten Levels under the Glade each swing that lands is worth far more than at its floor. BOTH PATHS. */
  const SHRIMP = { gear: AVERAGE.gear, startBar: true };
  const [pushed] = play('mosslight_glade', ['tank'], 6, SHRIMP), [floor] = play('mosslight_glade', ['tank'], 16, SHRIMP);
  /* ...and each swing that reaches the pushed hero is worth far more than at the floor (more of them land, and its armor reads the stronger attacker). Measured on the
     formula's rows (lane/b-ground-formula, 2026-11-07): 18.6 against 13.2 a swing, 1.41x; on a curve keyed to the hero's own Level its armor would read 6, not the monster's.
     RE-MEASURED on the clock's REF_HERO (lane/refhero-recut, 2026-11-27): 17.0 against 10.7, 1.58x; armor keyed to the hero's Level reads 1.29x and a Defense
     that turns nothing aside 1.29x (the to-hit gap alone), so the bar is 1.4x, the old bar's share of the clean reading (1.25 of 1.41) */
  if (!(pushed.dmgPerMonsterSwing >= 1.4 * floor.dmgPerMonsterSwing)) return 'ten Levels under the Glade a swing reaches the hero for ' + pushed.dmgPerMonsterSwing + ' against ' + floor.dmgPerMonsterSwing + ' at the floor: under 1.4x, armor is not reading who struck';
  const [armoredView] = play('mosslight_glade', ['tank'], 10, SHRIMP, { windowMs: 10000 }), [armoredClosed] = play('mosslight_glade', ['tank'], 10, SHRIMP, { windowMs: 600000 });
  for (const k of ['deaths', 'levelXpPerH', 'takenPerH', 'storePerH']) if (armoredView[k] !== armoredClosed[k]) return 'armored, ' + k + ': viewed ' + armoredView[k] + ', browser closed ' + armoredClosed[k];
  /* BOTH PATHS: the same hero dies on the same swings, watched or not. */
  const [viewed] = play('mosslight_glade', ['tank'], 1, { gear: STARTER }, { windowMs: 10000 }), [closed] = play('mosslight_glade', ['tank'], 1, { gear: STARTER }, { windowMs: 600000 });
  for (const k of ['deaths', 'levelXpPerH', 'takenPerH', 'storePerH']) if (viewed[k] !== closed[k]) return k + ': viewed ' + viewed[k] + ', browser closed ' + closed[k];
  /* THE LEVEL SHARE, NOT A BLOCK: a Level 1 walks in behind three Level 37s and takes next to nothing; a party under the floor together is paid as one. */
  const [t37, , , lone] = play('coppercap_warrens', ['tank', 'healer', 'mage', 'bow'], [37, 37, 37, 1], {}, { gearBySeat: [{}, {}, {}, STARTER] });
  if (!(lone.levelXpPerH < t37.levelXpPerH * 0.05)) return 'a Level 1 behind three Level 37s earns ' + lone.levelXpPerH + ' XP/h against their ' + t37.levelXpPerH;
  const [, , , lowClosed] = play('coppercap_warrens', ['tank', 'healer', 'mage', 'bow'], [37, 37, 37, 1], {}, { gearBySeat: [{}, {}, {}, STARTER], windowMs: 600000 });
  if (lowClosed.levelXpPerH !== lone.levelXpPerH) return 'the low seat earns ' + lone.levelXpPerH + ' XP/h viewed, ' + lowClosed.levelXpPerH + ' with the browser closed';
  const pushers = play('coppercap_warrens', ['tank', 'healer', 'mage', 'bow'], 29, BUILT);
  const most = Math.max(...pushers.map((h) => h.levelXpPerH));
  if (pushers.some((h) => h.deaths === 0 && Math.abs(h.levelXpPerH - most) > most * 0.02)) return 'a party that pushes together is paid unevenly: ' + pushers.map((h) => h.levelXpPerH).join(', ');
  /* against the 37s of its OWN party: the Level 1's party above restarts at each of its deaths (the Warrens' group spells reach
     every hero, lane/b-area-data: 20 an hour in the practice set), so its 37s are no baseline for a party that lives */
  const [n37, , , near] = play('coppercap_warrens', ['tank', 'healer', 'mage', 'bow'], [37, 37, 37, 25], {}, {});
  if (Math.abs(near.levelXpPerH - n37.levelXpPerH) > n37.levelXpPerH * 0.1) return 'a Level 25 with Level 37s is cut, inside the range: ' + near.levelXpPerH + ' XP/h against ' + n37.levelXpPerH;
  if (G.underFloorSharePm(G.OPEN_GROUNDS.coppercap_warrens, 1, 37) >= 10 || G.underFloorSharePm(G.OPEN_GROUNDS.mill_cellar, 1, 37) !== 1000) return 'the share reads ' + G.underFloorSharePm(G.OPEN_GROUNDS.coppercap_warrens, 1, 37) + ' on the Warrens, ' + G.underFloorSharePm(G.OPEN_GROUNDS.mill_cellar, 1, 37) + ' on a ground in range';
  return null;
};

/* A MEANINGFUL ARMOR UPGRADE IS 3-5% LESS ACTUAL INCOMING DAMAGE (balance ruling 2026-10-25 §9). The unit is a piece a player finds, so the bar reads a rung's mean piece on its own ground. Plate's first rung on the Glade reads 5.1 and
   stays under 5.5. Cloth is over the band on its second rung and stays: its flat ward is worth more against bigger blows, and that step lands it level with leather on its own ground (board 2026-11-05). */
/* ONE GRID TIER A RUNG (12-targets 8.3, the designer 2026-11-23): 5 to 8% a rung for plate and leather (04 section 1 puts a tier at +7.2% of power;
   bronze to iron reads 6.7%); the 3 to 5.5% band was the 15-Level rung. Cloth keeps its own wider bar, its flat ward (above). */
/* RE-RULED (12-targets 8.4, the designer 2026-11-26): each rung is read on its upper tier's own grounds (cell.mjs armorRungs), and leather's piece bar is 3 to 8%.
   Leather's tier is half armor and half aim (gear-profiles.js defB 550, rangeAtkB 500) and its dodge tops out sooner than plate's absorb (650 against 750),
   so its armor rung shrinks first: iron to steel reads 3.3 to 3.4% a piece on the Warrens, the Ford and the Slake, and 14.5 to 14.9% the whole set. Plate
   is all armor and keeps 5 to 8 (5.0 to 5.1 on steel's grounds). The whole set still reads at least twice its mean piece (below): plate 19.3 to 25.8%,
   leather 14.5 to 23.1%. The Glade's 2.6% was a steel piece on a ground that drops none. */
const RUNG_BAR = Object.freeze({ plate: [5, 8], leather: [3, 8], cloth: [3, 9.5] });
const STANDS_STILL = Object.freeze(['cloth:1:boots', 'cloth:1:gloves', 'cloth:1:belt']);
/* EIGHT SEEDS (lane/b-one-difficulty, 2026-11-08): one hour's cut swings 0.8-10.4% seed by seed at the Warrens (seeds 0-7, the same seed bare and caped), so four
   seeds read a 7% cloak anywhere from about 3.5% to 8%; eight pool to 6.1%. The bar is the same 4-10%. */
cases['cape-cut'] = (R) => {
  const play = (o) => R.runCell({ id: 'cape:' + JSON.stringify(o), ground: 'coppercap_warrens', party: ['tank'], level: 40, hours: 1, seeds: 8, windowMs: 120000, ...o }).heroes[0];
  const CAPED = { gear: { also: { cape: 'wyrmgilt_mantle' } } };
  /* 32 seeds for the cut itself (lane/gear-catalogue-steps, 2026-11-23): at 8 an hour's dice moved it 2.5% to 6.5% for a point or two of sword (the gear formula's
     Steel Sword over the old 12/10), and at 32 the same two trees read 5.1% and 6.7%, both inside the band: more seeds, the same bar */
  const bare = play({ seeds: 32 }), caped = play({ ...CAPED, seeds: 32 });
  const cut = 1 - caped.takenPerH / bare.takenPerH;
  if (!(cut > 0.02 && cut < 0.09)) return 'a Wyrmgilt Mantle moved damage taken by ' + (cut * 100).toFixed(1) + '% at the Warrens, not its 5%';
  const viewed = play({ ...CAPED, seeds: 1, windowMs: 10000 }), closed = play({ ...CAPED, seeds: 1, windowMs: 600000 });
  for (const k of ['deaths', 'levelXpPerH', 'takenPerH', 'storePerH']) if (viewed[k] !== closed[k]) return 'caped, ' + k + ': viewed ' + viewed[k] + ', browser closed ' + closed[k];
  /* A FOOD'S CUT REACHES THE FIGHT, the same hook. An hour's dice hide 3-5% (a hero with a cut draws differently, four seeds read -0.3% for a 5% buff), so reach is a buff they cannot hide, on a hero in no armor (in plate a 40% buff meets the 60% cap); the exact mean is temper.mjs's. Both paths on a real size. */
  const buffed = (magnitude) => ({ buffs: [{ type: 'defense', magnitude, until: new Date(Date.UTC(2026, 9, 18, 13, 0, 0)).toISOString() }] });
  const NAKED = { gear: { noArmour: true } };
  const fedCut = 1 - play({ ...NAKED, ...buffed(40), seeds: 4 }).takenPerH / play({ ...NAKED, seeds: 4 }).takenPerH;
  if (!(fedCut > 0.25 && fedCut < 0.55)) return 'a 40% food moved damage taken by ' + (fedCut * 100).toFixed(1) + '% at the Warrens';
  const fedViewed = play({ ...buffed(5), seeds: 1, windowMs: 10000 }), fedClosed = play({ ...buffed(5), seeds: 1, windowMs: 600000 });
  for (const k of ['deaths', 'levelXpPerH', 'takenPerH', 'storePerH']) if (fedViewed[k] !== fedClosed[k]) return 'fed, ' + k + ': viewed ' + fedViewed[k] + ', browser closed ' + fedClosed[k];
  return null;
};
cases['armor-rungs'] = (R) => {
  const rows = R.armorRungs();
  if (rows.length !== 18) return 'the rungs read ' + rows.length + ' rows, not 18';
  for (const r of rows) {
    const tag = r.line + ' tier ' + r.from + ' to ' + r.to + ' on ' + r.ground;
    if (r.mean < RUNG_BAR[r.line][0] || r.mean > RUNG_BAR[r.line][1]) return tag + ': the mean piece takes ' + r.mean + '% off, outside ' + RUNG_BAR[r.line].join('-') + '%';
    if (!(r.set > r.mean * 2)) return tag + ': the whole set takes ' + r.set + '% off against a piece\'s ' + r.mean + '%';
    for (const [slot, pct] of Object.entries(r.pieces)) if (!(pct > 0) && !STANDS_STILL.includes(r.line + ':' + r.from + ':' + slot)) return tag + ': the ' + slot + ' stops no more damage than the tier below';
  }
  return null;
};

/* "LEVEL XP BEFORE BONUSES" IS THE EVEN SHARE (blind party test 2026-11-01: it always equalled what was paid). A mixed party was paid above it, a one-class
   Sewer party under it (a hero alone is no case: one kind of hunt, Tyler 2026-12-12). Both paths: the same totals in 30 s and 10 min cuts. */
cases['before-bonuses'] = () => {
  const totals = (ground, roles, windowMs) => {
    const sum = { raw: 0, paid: 0 };
    PLAY.run(ground, 17, roles, { spanMs: 1800000, windowMs, onWindow: (out) => { for (const p of out.members) { sum.raw += (p.hunt.raw_xp && p.hunt.raw_xp.level) || 0; sum.paid += p.delta.level_xp || 0; } } });
    return sum;
  };
  const mixed = totals('wickstead', ['tank', 'healer'], 30000);
  if (!(mixed.raw > 0 && mixed.paid > mixed.raw)) return 'a mixed party was paid ' + mixed.paid + ' on a share of ' + mixed.raw;
  const again = totals('wickstead', ['tank', 'healer'], 600000);
  if (again.raw !== mixed.raw || again.paid !== mixed.paid) return 'browser closed reads ' + JSON.stringify(again) + ', viewed ' + JSON.stringify(mixed);
  /* one class: the same one party pay over the even share (the class table retired 2026-12-12, one kind of hunt), never the even share itself, so
     "before bonuses" still differs from what was paid */
  const cut = totals('millrace_sewer', ['tank', 'tank'], 30000), onePay = Math.round(1000 * DZ.partyPayOf(2));
  if (!(cut.raw > 0 && cut.paid !== cut.raw && cut.paid <= Math.ceil((cut.raw * onePay) / 1000))) return 'a one-class Sewer party was paid ' + cut.paid + ' on a share of ' + cut.raw + ' (the party pay ' + onePay + ')';
  return null;
};

/* (vs-alone, the Party window's measured line against the same heroes alone, RETIRED with the line's lone half: one kind of hunt, Tyler 2026-12-12) */

/* THE WEAPON LADDER (balance ruling 10-25 §8: a meaningful upgrade is +5-8% measured hunting performance). One tier up, everything else equal, on the first ground the rung is worn for, as built: Level XP an hour
   at least +5%. Only where killing sets the pace: on the Thicket and Wickstead as built the walk does, and a 200/200 weapon moves XP only +1-4% there, so no row can answer and those grounds aren't asked. */
cases['weapon-rungs'] = (R) => {
  const xp = (g, L, s, gear) => R.runCell({ id: 'wr:' + [g, L, s, gear ? 'behind' : 'worn'].join(':'), ground: g, party: [s], level: L, hours: HOURS, seeds: 2, windowMs: 120000, ...(gear ? { gear } : {}) }).heroes[0].levelXpPerH;
  /* the Warrens at 44, under the tier-4 rung's Level (45): since the Barrow March opened (lane/b-open-march) a hero at 45 wears the Ford's Mithril, so 45 measured
     Mithril over Steel and a cut Steel rung read green; 44 is the Warrens' last Level whose best reachable weapon is still the Steel rung */
  for (const [g, L] of [['mosslight_glade', 16], ['coppercap_warrens', 44]]) for (const s of ['hammer', 'axes']) {
    const behind = xp(g, L, s, { tierOffset: -1, only: 'weapon' }), worn = xp(g, L, s, null);
    if (worn < 1.05 * behind) return s + ' at L' + L + ' in ' + g + ': the rung pays ' + worn + ' Level XP/h against ' + behind + ' one tier behind (+' + Math.round((worn / behind - 1) * 1000) / 10 + '%, the bar is +5%)';
  }
  return null;
};

/* HARDER MONSTERS (Tyler 2026-11-02: the Glade's accuracy 0.80 at its own attack), BOTH PATHS. The Glade's floor is felt by melee, nobody dies, XP holds the pace, outgrowing
   the band shows, pressing deeper pays, and a watched hunt (10 s settles) and a closed browser (10 min) walk the same swings.
   RE-AIMED ONTO THE SCALE (the designer, lane/d-tower-dials 2026-12-11; PRIORITY_BOARD 2026-12-11 item 6; CONFLICTS 2026-12-10 lane/ring-dance). Every cell here
   played no Risk, the tier path, where the Glade's hand rows stand. No player can start that hunt: the server freezes Steady on every scale ground whose plan
   names no Risk (1105-first-hunt-floor.sql hr_danger_freeze, 1057's stance rule), from the ground's open step for a hero that never held one (src/data/danger.js
   openStepOf), no client intent sends a density, and the Glade is on the scale (DANGER_GROUNDS monsters 'formula': the formula writes every monster's health,
   blow and aim from its role at the step, so the hand rows and GLADE_SOFT move nothing a player meets). After one claim a tile (lane/ring-dance) the tier path's
   lone healer at 16 went under 25% once in its hour; the hunt the server starts read 0 in 16 seed-hours. So every cell plays what the server starts (SCALE_START,
   read from the played tree), and the bars that were the tier's are the scale's:
     felt      the tank and the hammer at the floor bottom out under 92% (unchanged)
     safe      every way at the floor holds judge() on SCALE_BAR: no death, no dip under 25% (on Steady each one is a fall back), the typical pull at or over
               Steady's clean line (RISKS cleanPm: a pull that ends over it counts toward the climb) where Normal's 60% stood, Level XP at least half the pace
               of record. MEASURED (1 seed, the tank and the hammer 4): the typical low 53.6% to 63.1%, no dip under 25%, no fall, Level XP 37,778 to 61,155
               an hour against the bar's 33,639. The climb presses a hero until its pulls end near the line, so Normal's 60% reads the climb, not the risk
     outgrown  the tier's "the top reads Easy": on the scale a stronger hero climbs, it never eases at a fixed step. A mage past the band climbs to the
               ground's top step in the hour and stops there, the band's real top (Tyler 2026-11-22, "you move on when it tops out").
               RE-AIMED (the designer, lane/v0313-depth 2026-12-15; 12-targets 35, C-10): the top is now where the four the game hands out holds in its
               best kit at the top Level (DEPTH_FOUR, 160 here), not where the mixed four did (130), which a lone mage at the top Level reached in its
               first hour: the very "Depth 20 in the first sitting" C-10 rules out. So the hero who has outgrown the Glade is OUTGROWN_PAST Levels past
               its band (41), back at the reading's middle (refHeld 105, a company that held there before): 160 on 4 seeds of 4, in 35 to 51 minutes.
               MEASURED the same way at the top Level (31): 160 on 3 seeds of 4 (the fourth 150); from the open step in two hours 157 and 160
     deeper    the tier's "a held pull pays more": no player sets a density, the Risk pick is how a company presses. At the top Level Steady pays more than
               Careful, which holds near the floor (46,516 against 36,882 Level XP an hour, steps 130 and 5): power is paid out as depth (04 section 7)
     paths     a watched hunt and a closed browser walk the same swings (unchanged) */
/* (this tree's stance, read once at load: a bar is the guard's, the start and the top are the played tree's) */
/* how far past its band a hero has outgrown the Glade (glade-harder's outgrown arm, lane/v0313-depth) */
const OUTGROWN_PAST = 10;
const SCALE_BAR = Object.freeze({ minHpP50: LINES.DZ.RISKS[LINES.DZ.DEFAULT_RISK].cleanPm / 10, dips: 0 });
cases['glade-harder'] = (R) => {
  const DZ = LINES.DZ, GL = 'mosslight_glade', [FLOOR, TOP] = HUNT_INDEX[G.OPEN_GROUNDS[GL].hunt].band;
  const SCALE_START = (risk) => ({ options: { risk, danger: DZ.openStepOf(DZ.DANGER_GROUNDS[GL]) } });
  const cell = (s, level, o, risk = DZ.DEFAULT_RISK) => R.runCell({ id: 'gh:' + s + ':' + level + ':' + risk + ':' + JSON.stringify(o || {}), ground: GL, party: [s], level, hours: 1, seeds: 1, ...SCALE_START(risk), ...(o || {}) });
  const play = (s, level, o, risk) => cell(s, level, o, risk).heroes[0];
  /* the floor's typical low point on four seeds for the two melee ways (one seed's dice decided the tier's line at its edge, 2026-11-20) */
  for (const s of ['tank', 'hammer']) {
    const h = play(s, FLOOR, { seeds: 4 });
    if (!(h.encMinHpPct.p50 < 92)) return s + ' at the floor: typical ' + h.encMinHpPct.p50 + '%: the hero should feel it';
  }
  /* THE PACE IS THE COMPANY'S (v0.3.39's pace record, 2026-12-23): the Glade's floor is over RECRUITS.atLevel, so a hero there hunts in a four (this
     file's rule above; Tyler 2026-12-12, every account hunts as a four). A lone way read against a company's pace judged the party size: on b4cd672a36
     a lone tank at the floor earns 20,944 Level XP an hour, as before, while the record's four earns 46,960 there and 48,550 at Wickstead, where the
     record now hunts at 16. So the lone hero is judged on death, dips and its typical low, and the way's four (the record's, PACE.careers) on the pace,
     read on its first hero as the record is */
  const pace = PACE.rate[Math.min(FLOOR, PACE.ceiling - 1)];
  for (const s of ['tank', 'hammer', 'bow', 'mage', 'healer']) {
    const h = play(s, FLOOR, s === 'tank' || s === 'hammer' ? { seeds: 4 } : undefined);
    const why = judge({ heroes: [h] }, FLOOR, 'glade floor on ' + DZ.DEFAULT_RISK + ',', { ...SCALE_BAR, pace: false });
    if (why) return why;
    const four = R.runCell({ id: 'gh:four:' + s + ':' + FLOOR, ground: GL, party: PACE.careers[s].party, level: FLOOR, hours: 1, seeds: 1, ...SCALE_START(DZ.DEFAULT_RISK) }).heroes[0];
    if (four.deaths) return 'glade floor on ' + DZ.DEFAULT_RISK + ', the ' + s + ' four: ' + four.deaths + ' death(s) in ' + four.hours + ' h';
    if (four.levelXpPerH < BAR.paceShare * pace) return 'glade floor on ' + DZ.DEFAULT_RISK + ', the ' + s + ' four at L' + FLOOR + ': ' + four.levelXpPerH + ' Level XP/h on its first hero, under half the pace of record (' + pace + ')';
  }
  const viewed = play('tank', FLOOR), closed = play('tank', FLOOR, { windowMs: 600000 });
  for (const k of ['levelXpPerH', 'takenPerH', 'storePerH', 'coinPerH']) if (viewed[k] !== closed[k]) return k + ': viewed ' + viewed[k] + ', browser closed ' + closed[k];
  /* OUTGROWN: to the Depth Limit a hunt starts with (Depth 25, the one Depth rule 2026-12-29) and no step past it. The step each pull ended on (the cell's danger rows [seed, ms, step, to, ...]), its last and its deepest */
  const row = DZ.DANGER_GROUNDS[GL], top = row.topStep + DZ.DEEP.stepsPerDepth * (DZ.DEPTH_LIMIT.start - DZ.DEPTHS), past = TOP + OUTGROWN_PAST;
  const grown = cell('mage', past, { options: { risk: DZ.DEFAULT_RISK, danger: (Number.isInteger(row.refHeld) ? row.refHeld : row.refStep) } });
  const steps = (grown.party.danger || []).map((d) => d[3]), last = steps.length ? steps[steps.length - 1] : null, deepest = Math.max(0, ...steps);
  if (!(last === top && deepest === top)) return 'a mage past the band (Level ' + past + ', back at step ' + (Number.isInteger(row.refHeld) ? row.refHeld : row.refStep) + ') ends on step ' + last + ' (deepest ' + deepest + ') where its Depth Limit is step ' + top + ': outgrowing a ground should show';
  const out = cell('mage', TOP), careful = play('mage', TOP, undefined, 'careful');
  if (!(out.heroes[0].levelXpPerH > careful.levelXpPerH * 1.1)) return 'pressing deeper pays ' + out.heroes[0].levelXpPerH + ' Level XP/h on ' + DZ.DEFAULT_RISK + ', ' + careful.levelXpPerH + ' on careful (the bar is 1.1x)';
  return null;
};

const GLADE_SOFT = [['hp: 33, atk: 13, aim: 44, evasion: 12, def: 1, xp: 101', 'hp: 33, atk: 2, def: 1, xp: 115'], ['hp: 29, atk: 15, aim: 57, evasion: 12, def: 1, xp: 114', 'hp: 29, atk: 2, def: 1, xp: 129'],
  ['hp: 52, atk: 12, aim: 37, evasion: 19, def: 5, xp: 199', 'hp: 52, atk: 2, def: 5, xp: 226'], ['hp: 81, atk: 23, aim: 52, evasion: 23, def: 8, xp: 346', 'hp: 81, atk: 2, def: 8, xp: 393'],
  ['hp: 90, atk: 24, aim: 54, evasion: 25, def: 9, xp: 401', 'hp: 90, atk: 2, def: 9, xp: 456'], ['hp: 57, atk: 17, aim: 38, evasion: 19, def: 6, xp: 225', 'hp: 57, atk: 2, def: 6, xp: 256']].map(([a, b]) => ['src/data/monsters.js', a, b]);
/* THE MUTANTS: each breaks one first-week way to fight, the way a data row would */
const mutants = [
  /* RE-AIMED ONTO THE SCALE (the designer, lane/d-tower-dials 2026-12-11): glade-harder plays the hunt the server starts, where the formula writes the Glade's
     monsters, so its row mutant ("the Glade hits at the old accuracy", GLADE_SOFT at aim 20 and a blow of 2) moved nothing the case reads. Each mutant now
     breaks what the scale reads at the Glade: its row in DANGER_GROUNDS (the company its monsters are cut for, its top) and the pay a step */
  { name: 'the Glade\'s monsters are cut for a Level 100 company: a fresh hero at its floor goes under', case: 'glade-harder', expect: 'glade floor',
    edits: [['src/data/danger.js', "traits: traitPool('mosslight_glade'), entryLevel: 16, refLevel: 23,", "traits: traitPool('mosslight_glade'), entryLevel: 16, refLevel: 100,"]] },
  { name: 'the Glade\'s band has no top: a hero who outgrows it climbs on', case: 'glade-harder', expect: 'a mage past the band',
    edits: [['src/data/danger.js', "mosslight_glade: ground({ refStep: 60, floorStep: 10, topStep: 160,", "mosslight_glade: ground({ refStep: 60, floorStep: 0, topStep: 400,"]] },
  { name: 'a step deeper pays nothing more: pressing earns what holding the floor does', case: 'glade-harder', expect: 'pressing deeper',
    edits: [['src/data/danger.js', 'PAY = Object.freeze({ refKillsHead: 120, payStepXp: 0.007,', 'PAY = Object.freeze({ refKillsHead: 120, payStepXp: 0,']] },
  { name: 'armor reads the hero\'s Level again: a swing ten Levels under lands no harder than at the floor', case: 'risk-ladder',
    edits: [['src/core/hunt/damage.js', "mitigationOf(target.armour, isMonster(source) ? levelAtTier(monsterLevelOf(rowOf(inst, source.kind)), inst.tier) : 1)", 'mitigationOf(target.armour, target.heroLv || 1)']] },
  /* RE-AIMED (12-targets 8.4): at defB 2 the Studded Boots (3) still stop more, so only the 5% leather bar caught it; at 3 the two are one boot, the defect its name says */
  { name: 'Studded Boots stop no more than Leather Boots again', case: 'armor-rungs', expect: 'leather tier 1 to 2', edits: [['src/data/gear-stats.generated.js', '"leather_boots": f({', '"leather_boots": f({ defB: 3, rangeAtkB: 1, critB: 0.002 }), "leather_boots~shipped": f({']] },
  { name: 'Studded leather is thin as cloth: its rung stops being worth finding', case: 'armor-rungs', edits: [
    ['src/data/gear-stats.generated.js', '"studded_body": f({', '"studded_body": f({ defB: 3, rangeAtkB: 6, magicAtkB: -2, critB: 0.004 }), "studded_body~shipped": f({'], ['src/data/gear-stats.generated.js', '"studded_pants": f({', '"studded_pants": f({ defB: 2, rangeAtkB: 4, magicAtkB: -1, critB: 0.004 }), "studded_pants~shipped": f({'],
    ['src/data/gear-stats.generated.js', '"studded_helmet": f({', '"studded_helmet": f({ defB: 2, rangeAtkB: 3, magicAtkB: -1, critB: 0.004 }), "studded_helmet~shipped": f({'], ['src/data/gear-stats.generated.js', '"studded_belt": f({', '"studded_belt": f({ defB: 1, rangeAtkB: 2, magicAtkB: -1, critB: 0.004 }), "studded_belt~shipped": f({'],
    ['src/data/gear-stats.generated.js', '"studded_boots": f({', '"studded_boots": f({ defB: 1, rangeAtkB: 2, magicAtkB: -1, critB: 0.004 }), "studded_boots~shipped": f({'], ['src/data/gear-stats.generated.js', '"studded_gloves": f({', '"studded_gloves": f({ defB: 1, rangeAtkB: 1, critB: 0.004 }), "studded_gloves~shipped": f({']] },
  /* (lane/scale-early-grounds) bronze is tier 0, item Level 0, since the Cellar and the Thicket joined the scale: its body is defB 5, so the flat rung is iron at 5 */
  /* (12-targets 8.4) leather's steel rung, read on the Warrens, the Ford and the Slake: Boarhide's three big pieces a third of the way back to Studded */
  { name: 'Boarhide is barely over Studded: leather\'s steel rung stops being worth finding', case: 'armor-rungs', edits: [
    ['src/data/gear-stats.generated.js', '"boarhide_body": f({', '"boarhide_body": f({ iL: 40, defB: 10, rangeAtkB: 15, magicAtkB: -4, critB: 0.009 }), "boarhide_body~shipped": f({'],
    ['src/data/gear-stats.generated.js', '"boarhide_pants": f({', '"boarhide_pants": f({ iL: 40, defB: 7, rangeAtkB: 10, magicAtkB: -3, critB: 0.009 }), "boarhide_pants~shipped": f({'],
    ['src/data/gear-stats.generated.js', '"boarhide_helmet": f({', '"boarhide_helmet": f({ iL: 40, defB: 5, rangeAtkB: 7, magicAtkB: -2, critB: 0.009 }), "boarhide_helmet~shipped": f({']] },
  { name: 'an Iron Platebody is barely over Bronze: plate\'s first rung goes flat', case: 'armor-rungs', edits: [['src/data/gear-stats.generated.js', '"iron_platebody": f({', '"iron_platebody": f({ defB: 5, rangeAtkB: -3, magicAtkB: -6 }), "iron_platebody~shipped": f({']] },
  { name: 'the level share is gone: a Level 1 earns what its friends earn', case: 'risk-ladder', edits: [['src/core/hunt/xp-share.js', 'const seat = underFloorSharePm(ground, h.heroLv, top);', 'const seat = 1000;']] },
  { name: 'the level share cuts every seat under the floor: a party that pushes is punished', case: 'risk-ladder',
    edits: [['src/data/hunt-grounds.js', "level >= band[0] || level * 1000 >= top * HUNT_TUNING.partyShareRangePm) return 1000;", "level >= band[0]) return 1000;\n  if (level < band[0]) return 500;"]] },
  /* RE-AIMED (lane/c-brook-bear): with the Brook Bear in Vine Hollow as built a Glade kill takes longer, so the rung pays more (the shipped 7/16 +10.2%, was
     +8.5%) and the old 7/12 reads +7.0%, a passing rung. 7/10 reads +3.9% (2 seeds x 1 h at 16), the nearest strength under the bar. */
  /* (at 7/10 the Iron rung paid over +5% once every cast became a share of the blow, lane/c-spell-rule: the weaker rung the guard must catch is 7/8, a point of
     strength over the Bronze 3/7, which pays under +5% on any rule. lane/gear-catalogue-steps: the gear formula made the Stone Maul 3/6, so the plant is 3/7,
     the same point over the Bronze) */
  { name: 'the Iron Warhammer at 3/7: a point over the Stone Maul pays under +5%', case: 'weapon-rungs',
    edits: [['src/data/gear-stats.generated.js', '"iron_warhammer": f({', '"iron_warhammer": f({ atkB: 3, strB: 7 }), "iron_warhammer~shipped": f({']] },
  { name: 'the Steel Warhammer is cut to 10/14: over the Iron it pays under +5%', case: 'weapon-rungs',
    edits: [['src/data/gear-stats.generated.js', '"steel_warhammer": f({', '"steel_warhammer": f({ atkB: 10, strB: 14 }), "steel_warhammer~shipped": f({']] },
  /* (was the 7/7 hatchets: on the to-hit ratio, 2026-11-20, a weapon's accuracy no longer sits on a ceiling, so 7/7 over 4/4 pays its +5%; a rung
     that is the tier below's numbers is the defect the case exists for) */
  { name: 'the Iron Hatchets are the Bronze ones again (4/4): their upgrade pays under +5%', case: 'weapon-rungs',
    edits: [['src/data/gear-stats.generated.js', '"iron_hatchets": f({', '"iron_hatchets": f({ atkB: 4, strB: 4 }), "iron_hatchets~shipped": f({']] },
  { name: '"before bonuses" reads what was paid again', case: 'before-bonuses',
    edits: [['supabase/functions/hr-accrue/accrue-hunt.js', 'if (Number.isInteger(t.rawLevelXp) && t.rawLevelXp > 0) rawXp.level = t.rawLevelXp;', '']] },
  { name: 'a full box brings no more kills than the room as built, and the words still say bigger pulls pay', case: 'bigger-pulls-words',
    edits: [['src/data/hunt-grounds.js', 'const n = Math.min(MAX_HEROES, Math.max(1, Math.floor(Number(partySize) || 1)));\n  const max = Array.isArray(ground && ground.densityMax) ? ground.densityMax[n - 1] : DENSITY_FULL_BOX;', 'const n = Math.min(MAX_HEROES, Math.max(1, Math.floor(Number(partySize) || 1)));\n  const max = 1;']] },
  { name: 'a cape reads nothing on the hook, so it does nothing in a fight', case: 'cape-cut', edits: [['src/core/mitigation.js', 'nat(eq && eq.steadyPm) + ', '']] },
  { name: 'a food reads nothing on the hook, so it does nothing in a fight', case: 'cape-cut', edits: [['src/core/mitigation.js', " + Math.round((Number(bonus && bonus('steady')) || 0) * 1000);", ";"]] },
  /* (guard 20, a shield's: on the to-hit ratio a 4-point guard would hide under the mantle's own 5%, so only a cape that guards like a shield shows in the damage) */
  { name: 'a cape guards like a shield again: damage taken falls by a quarter', case: 'cape-cut', edits: [['src/data/items.js', 'steadyPm: 50, rarity', 'defB: 20, rarity']] },
  { name: 'the unready hero is safe: a hero in no armor takes 60% less from every blow', case: 'risk-ladder', expect: 'fifteen Levels under',
    edits: [['src/core/mitigation.js', 'if (!dodgePm && !absorbPm && !ward) return NO_MITIGATION;', 'if (!dodgePm && !absorbPm && !ward) return Object.freeze({ dodgePm: 0, absorbPm: 600, ward: 0, keepPm: 0 });']] },
  { name: 'the unready hero is nearly safe: a hero in no armor takes 35% less, still dying now and then (25% until the 11-19 step: the monsters hit a tenth harder, and at 25% the practice set still died twice an hour)', case: 'risk-ladder', expect: 'fifteen Levels under',
    edits: [['src/core/mitigation.js', 'if (!dodgePm && !absorbPm && !ward) return NO_MITIGATION;', 'if (!dodgePm && !absorbPm && !ward) return Object.freeze({ dodgePm: 0, absorbPm: 350, ward: 0, keepPm: 0 });']] },
  { name: 'the Glade\'s crows and vines bite no harder than Wickstead\'s rats, so a push costs nothing', case: 'risk-ladder',
    edits: GLADE_SOFT },
  { name: 'the Glade\'s crows and vines bite no harder than Wickstead\'s rats, and the words still say stronger', case: 'above-your-level-words',
    edits: GLADE_SOFT },
  { name: 'store food at the Glade costs next to nothing, and the words still say expect to spend more', case: 'above-your-level-words',
    edits: [['src/data/supply-basics.js', "const heal = (id, n, partner, heals) => Object.freeze({ id, kind: 'heal', n, partner, heals, price: restorePrice(partner, heals, 'heals') });", "const heal = (id, n, partner, heals) => Object.freeze({ id, kind: 'heal', n, partner, heals, price: 1 });"]] },
  /* RE-AIMED (NO PROFIT MOLDS, Tyler 2026-11-13): def 60 was caught only by the retired +25% bar (the kills slowed, the bill stood); twenty times
     the health is a Cellar a fresh hero cannot clear at pace */
  /* RE-AIMED onto the scale (one kind of hunt, 2026-12-12): the first hero plays the Steady start, where the Cellar's rows are the formula's at every
     step, so its hand rows' health moved nothing. Its own health dial is the ground row's hpPm: MEASURED at twenty times (400 -> 8000) the tank, the
     mage and the bow earned 1,006 to 1,252 Level XP an hour against the pace's 21,180. RE-AIMED 2026-12-27: the four start together (Tyler 2026-12-26), so the Cellar is theirs to clear */
  { name: 'the Cellar\'s rats, slimes and wasps with twenty times their health (hpPm 400 -> 8000): a fresh four cannot clear it', case: 'four-mill_cellar',
    edits: [['src/data/danger.js', 'hpPm: 380, openStep: 0,', 'hpPm: 8000, openStep: 0,']] },
  /* RE-AIMED (lane/nk1-fallback-wounds): the fresh hero wears its set's body piece since NK-1, and at atk 14 every way held its bars here */
  /* RE-AIMED (one kind of hunt, Tyler 2026-12-12): Wickstead is played by fours, whose healer held atk 20 */
  /* RE-AIMED onto the scale (2026-12-12, as the Sewer's below): the Granary Rat's hand row moved nothing a four on Steady meets. MEASURED written for
     Level 60 (refLevel 13 -> 60): the starter four's tank dipped 14 times in its hour, the melee four's 6. 2026-12-23: 3 to 4 times, and a four's
     dips on Steady are no longer judged; the typical low catches it. RE-AIMED 60 -> 130 the same day (the healer keeps the tank in reach, roles.js
     leaderInReach): at 60 the starter four's tank reads 43.3% against the bar's 45, thin; at 130 29.1% */
  { name: 'Wickstead\'s monsters are written for a Level 130 hero (refLevel 13 -> 130): a fresh four\'s tank ends the typical fight under Steady\'s clean line', case: 'four-wickstead',
    edits: [['src/data/danger.js', "traits: traitPool('wickstead'), entryLevel: 12, refLevel: 13,", "traits: traitPool('wickstead'), entryLevel: 12, refLevel: 130,"]] },
  /* THE BARS A FOUR ON STEADY FEELS (FIRST_BAR, 2026-12-23): its dips are not judged, so a death and a slow hour are what catch it. The first plants
     the stance that promises no death fighting on past its line like Bold (no fall back, no save; at the floor that alone killed nobody in the
     hour, so its monsters hit harder too), the second a ground a fresh four cannot keep up on. The save itself is hunt-core/danger.mjs nodeath's */
  { name: 'Steady fights on past its line like Bold, against monsters that hit four times as hard: a fresh four dies on the stance that promises it never will', case: 'four-wickstead',
    edits: [['src/data/danger.js', "steady: Object.freeze({ fallPm: 250, cleanPm: 450, afterDeath: 'careful' }),", "steady: Object.freeze({ fallPm: 250, cleanPm: 450, afterDeath: 'careful', breakOff: false, lastPm: 1 }),"], ['src/data/amount.js', "  pressurePm: 450,", "  pressurePm: 1800,"]] },
  { name: 'Wickstead\'s monsters carry four times their Health (hpPm 4000): a fresh four earns under half the pace of record', case: 'four-wickstead',
    edits: [['src/data/danger.js', "wickstead: ground({ refStep: 72,", "wickstead: ground({ hpPm: 4000, refStep: 72,"]] },
  /* THE UNIQUE CATCH (proved when written): at atk 12 drop-tables (floor-hour, caster-floor, ranger-floor), sewer,
     conditions and forest-cave all stay green, since their heroes wear the ladder kit's armour; only a fresh party in the
     practice sets dips (the tank: 3 in 2 h). level-curve C1 asks for a re-measure, not a fix. RE-AIMED on the formula's bat (atk 6 at
     to-hit 0.63, lane/b-ground-formula-2): at 12 the duo's tank dips once (the bar allows one), at 14 three times in 2 h, as the old 12 did. */
  /* a hero's Defense turns no blow aside (src/data/to-hit.js: its rating is the base alone). On the clock's REF_HERO (lane/refhero-recut) a Level 31 hero's
     Defense is 13, so the top of the Glade still reads Easy without it (83.3%, over the sheet's 80); the swing it lets through at the pushed hero
     against the floor is what it moves (1.58x -> 1.29x), so the mutant is read by risk-ladder's swing bar */
  { name: 'Defense turns no blow aside: a swing at the pushed hero is worth no more than at the floor', case: 'risk-ladder',
    edits: [['src/core/combat.js', 'return heldToHit(toHitRatio(monsterAim(monster), TO_HIT.base + (Number(playerDefense) || 0)));', 'return heldToHit(toHitRatio(monsterAim(monster), TO_HIT.base));']] },
  /* (the aim doubles with the blow: on the to-hit ratio an attack alone no longer lands surer) */
  /* RE-AIMED onto the scale (one kind of hunt, 2026-12-12): the cell now plays the Steady start a player gets, and the Sewer's rows are the formula's
     at every step (DANGER_GROUNDS monsters 'formula'), so the Culvert Bat's hand atk 7 -> 18 (and 30) moved nothing a four meets. What a fresh four
     can meet is the ground written too hard at its floor: MEASURED written for Level 60, the starter and melee fours' tank dipped 9-21 times an hour
     (Level 20 and 30: 3, inside the climb's noise). 2026-12-23: a four's dips on Steady are no longer judged; the typical low catches it.
     RE-AIMED 60 -> 130 the same day, as Wickstead's: at 60 the starter four's tank reads 55.2% against the bar's 45 (the melee four's 43.7%), at 130
     28.4% */
  { name: 'the Sewer\'s monsters are written for a Level 130 hero (refLevel 7 -> 130): a fresh four\'s tank ends the typical fight under Steady\'s clean line', case: 'four-millrace_sewer',
    edits: [['src/data/danger.js', "traits: traitPool('millrace_sewer'), entryLevel: 5, refLevel: 7,", "traits: traitPool('millrace_sewer'), entryLevel: 5, refLevel: 130,"]] },
];

const R = makeReport('hunt-core/first-week-bands');
const RUN = await loadCellRunner(ROOT);
const { loadPlay } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
let PLAY = await loadPlay(ROOT);
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
for (const k of ONLY || []) R.ok(!!cases[k], '--only names no case ' + k);
if (!inMutantBatch()) for (const [cn, fn] of Object.entries(cases).filter(([k]) => !ONLY || ONLY.includes(k))) {
  let why = null;
  try { why = fn(RUN); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
const PICKED = mutants.filter((m) => !ONLY || ONLY.includes(m.case));
for (const mu of PICKED) if (!cases[mu.case]) R.ok(false, 'mutant "' + mu.name + '" names no case ' + mu.case);
const NAMED = PICKED.filter((mu) => cases[mu.case]);
/* eight mutants a process (fixtures/h1.js judgeMutants): each copy carries the play trees, ~35 MB, and one process held all 27 at 954 MB */
const WHYS = await judgeMutants(NAMED, async (mu) => {
  const p = plant(mu.edits, [...PLAY_TREES, 'tests/hunt-core/fixtures']);
  const home = PLAY;
  try { PLAY = await loadPlay(p.root); LINES = await linesAt(p.root); return await cases[mu.case](await loadCellRunner(p.root)); } finally { PLAY = home; LINES = await linesAt(ROOT); p.done(); }
}, { per: 8 });
NAMED.forEach((mu, i) => {
  const why = WHYS[i];
  R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
  if (why && mu.expect) R.ok(String(why).startsWith(mu.expect), 'mutant "' + mu.name + '" was caught by the wrong line: ' + String(why).slice(0, 160));
  if (why && process.argv.includes('--verbose')) console.log('  caught: ' + mu.name + ' -> ' + why);
});
if (!R.fails.length) console.log('  ' + (ONLY ? ONLY.length : Object.keys(cases).length) + ' cases (the first day on ' + FIRST.join(', ') + '), ' + PICKED.length + ' mutants caught');
R.finish();
