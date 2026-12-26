// ════════════════════════════════════════════════════════════════════════
// tools/lib/ground-rates.mjs — WHAT A HUNTING GROUND PAYS, FROM ONE RULE (claude/project-thread-66k4qs, 2026-12-24; 27-formula-overhaul.md M-5 step 3).
//
// Every ground pays by RATE_RULE and none has a number of its own. Two ordinary parties hunt it on Steady at its reference Level, at the depth they
// hold; what they make is set against the hours table (Level XP) and the wage (gold), and the numbers the engine reads are solved from that:
//   refKillsHead  the kills a head an hour the hours table is split over
//   coinPm        the ground's coin level
//   xpPm          a leaning ground's Level XP, permille of the rule's; absent, 1000
//   fadeSteps     the steps of pay each Level past the ground's last one takes, on every ground with a last Level (danger.js topLevel)
//   entrySteps    the steps of pay each Level under the reference adds, on a ground that would pay its first Levels under the rule; absent, PAY.levelSteps
// They live in src/data/ground-rates.js (tools/ground-rates.mjs writes it), beside the readings they came from (tools/balance-program/ground-pay-rates.json).
// Coin a kill is linear in coinPm, a kill's Level XP and its drop chances in 1 / refKillsHead, and no fight reads either, so one play solves both.
//
//   gold      1.33 of the wage, a head an hour, coin and sold loot. It is what the open grounds paid these two parties on average on 2026-12-24 by
//             v0.3.46's hand numbers (1.327; 0.93 to 1.67 each), so the rule moves gold between grounds and not in the game as a whole. (It first read
//             1.10, on test heroes with far lower combat skills than live ones: tools/balance-sim/skill-lines.mjs asLived)
//   goldBand  a ground whose play strays further than this from the rule is solved again; inside it nothing moves (a number in its band is done)
//   xp        1.37 of the hours table (the same reading, 1.372). PAY.partyPay is 1.15 of it
//   xpBand    tests/level-curve.mjs C7's: a kill rate moves only past it, because every drop chance on the ground moves with it
//   lean      A GROUND'S CHARACTER (owner 2026-12-24, "it's a lever we're pulling on both things, not hand writing it"): this much more gold and this much
//             less Level XP where the creatures carry money, the reverse where they don't, one dial for both. Nobody picks a ground's side: leansOf reads
//             who lives there (`purse`: the families that carry money; `purseShare`: how many of its spawns must), and a ground leans only while an open
//             ground of the other kind shares some of its Levels, so a lean is always a choice between two grounds. Level XP leans by the row's
//             `xpPm` (danger.js levelShareXp), never its kill rate, so no drop chance moves
// THE FIRST LEVELS. A party at a ground's entry Level holds shallower than at its reference, so the ground can pay it under the rule and under the ground it
// came from. The same two parties hunt it at its entry Level, and where their gold there is under the reference Level's by more than the band, the pay
// of the Levels between rises to it, Level XP and gold alike. Never typed: three grounds carried a hand's number until 2026-12-25, and one paid 1.9 of the wage at its entry.
// PAST ITS LAST LEVEL (owner 2026-12-25) a ground pays less with every Level, by as little as lets the next one be the better hunt: at every Level an open
// ground of a higher gear tier takes the party past this one's last, that ground pays `stepUp` of staying. Pay is what the Hunts list tells the four back at its
// hold (src/data/ground-pay.js, played by ground-pay.mjs): half Level XP, half gold after supplies. So where the next ground opens Levels later the pay falls over all of them, and a party between two grounds is not cut to
// half with nowhere to go. `fadeLeast` is the least a Level takes, everywhere (about 4%): at 3 a lone hero at 15 to 18 was told more by the Sewer, eight Levels
// outgrown, than by Wickstead. But no ground drops faster than it did before the rule (FADE_MOST; the owner: a player is never punished for
// staying with something). Never typed: 21 grounds carried a hand's number, 3 to 75, until 2026-12-25.
// THE START GROUND (a row with openStep) is hunted in minutes and has its own clock (Tyler 2026-12-19, "3-5 minutes ish"): a kill there pays the most a
// kill may (PAY.refKillsHead) and its gold keeps pace with its Level XP.
// MORE MONSTER HEALTH IS NEVER PAID BACK (Tyler 2026-12-26, "monsters should get more health from lvl 50", so that leveling does not speed up): a kill on a
// later ground pays what it paid, and takes longer. A reading carries the Health it was played at (`played.healthPm`, src/data/danger.js lateHealthPm; absent,
// 1000), and the rule asks that much less of its hour. Without it a ground whose gold fell more than the band would be solved back to the old hour.
// PARTIES ARE PLAYED WITH NO LEARNED TALENTS, as the hours table and the wage were cut: Talents lift every ground of a Level alike (2026-12-24: x1.2
// at 10, x1.6 from 40 on), so they change what a Level pays and not which ground pays it.
// Pure: no I/O, no engine.
// ════════════════════════════════════════════════════════════════════════
export const RATE_RULE = Object.freeze({ gold: 1.33, goldBand: 0.1, xp: 1.37, xpBand: 0.2, hours: 2, seeds: 4, lean: 0.15, stepUp: 1.1, fadeLeast: 6,
  purse: Object.freeze(['Human', 'Humanoid', 'Troll', 'Dragon']), purseShare: 0.4,
  parties: Object.freeze([Object.freeze(['tank', 'bow', 'mage', 'healer']), Object.freeze(['hammer', 'bow', 'mage', 'healer'])]) });

const COIN_TO = 10;
/* the share of the rule's hour a reading is held to: monsters with a quarter more Health are asked four fifths of it */
const healthShare = (reading) => 1000 / ((reading.played && reading.played.healthPm) || 1000);
/**
 * What ground `next` is asked to pay of `g`, permille of what it would be on monsters of one Health: the next ground's are tougher by design, so an hour there is asked
 * that much less of the step up. `rows`: DANGER_GROUNDS, `health`: danger.js lateHealthPm. The next ground must still pay more than staying (tests/ground-advice.mjs GA-STEP).
 */
export const tougherPm = (g, next, rows, health) => Math.round((1000 * health(rows[g].refLevel)) / health(rows[next].refLevel));
export const isStart = (row) => Number.isInteger(row.openStep);

/** Which way each ground leans: { ground: 1 to gold, -1 to Level XP, 0 even }. `hunts`: id -> { band, spawns: [{ monster, w }] }, `open`: the ids players can hunt. */
export function leansOf(rows, hunts, open, monsters, rule = RATE_RULE) {
  const can = new Set(open), at = {};
  for (const g of Object.keys(rows)) {
    if (!can.has(g) || isStart(rows[g]) || !hunts[g]) continue;
    const all = hunts[g].spawns.reduce((a, s) => a + s.w, 0), purses = hunts[g].spawns.reduce((a, s) => a + (rule.purse.includes(monsters[s.monster].family) ? s.w : 0), 0);
    at[g] = { side: purses >= rule.purseShare * all ? 1 : -1, from: hunts[g].band[0], to: hunts[g].band[1] };
  }
  const meets = (a, b) => a.side !== b.side && Math.min(a.to, b.to) > Math.max(a.from, b.from);
  return Object.fromEntries(Object.keys(rows).map((g) => [g, at[g] && Object.values(at).some((b) => meets(at[g], b)) ? at[g].side : 0]));
}

/** What a reading pays against the rule and the ground's lean: { xp, gold }, 1 where it is met. `wage`: the gold an hour at the ground's reference Level. */
export function againstRule(reading, row, wage, lean = 0, rule = RATE_RULE) {
  const xp = reading.xp / (rule.xp * healthShare(reading));
  return { xp: isStart(row) ? 1 : xp / (1 - rule.lean * lean), gold: (reading.coinH + reading.lootH) / (wage * rule.gold * healthShare(reading) * (isStart(row) ? xp : 1 + rule.lean * lean)) };
}

/**
 * The ground's two numbers from one reading. `reading`: { xp (Level XP over the hours table), coinH, lootH (gold a head an hour), played: { refKillsHead,
 * coinPm, xpPm (absent: 1000), healthPm (absent: 1000) } }, the mean of the rule's parties. `floor`: PAY.refKillsHead, the server's one ceiling a kill, which no ground's kill rate goes under.
 * `lean`: the ground's side (leansOf).
 */
export function solveRates(reading, row, wage, floor, lean = 0, rule = RATE_RULE) {
  const { xp, coinH, lootH, played } = reading;
  if (![xp, coinH, played.refKillsHead, played.coinPm, wage].every((n) => Number.isFinite(n) && n > 0) || !(lootH >= 0)) throw new Error('ground-rates: not a reading: ' + JSON.stringify(reading));
  const off = xp / (rule.xp * healthShare(reading)) / ((played.xpPm ?? 1000) / 1000), xpPm = Math.round(1000 * (1 - rule.lean * lean));
  const refKillsHead = isStart(row) ? floor : Math.abs(off - 1) <= rule.xpBand ? played.refKillsHead : Math.max(floor, Math.round(played.refKillsHead * off));
  /* the start ground's gold keeps pace with the Level XP it pays at its NEW kill rate */
  const want = wage * rule.gold * healthShare(reading) * (isStart(row) ? (off * played.refKillsHead) / refKillsHead : 1 + rule.lean * lean), loot = (lootH * played.refKillsHead) / refKillsHead;
  if (!(want > loot)) throw new Error('ground-rates: the loot alone is worth ' + Math.round(loot) + ' an hour, over the ' + Math.round(want) + ' the ground pays');
  return { refKillsHead, coinPm: Math.max(COIN_TO, Math.round((played.coinPm * (want - loot)) / coinH / COIN_TO) * COIN_TO), ...(xpPm === 1000 ? {} : { xpPm }) };
}

/** `ofRef`, what the entry Level's gold is of the reference Level's (each over its own Level's wage), as it would read with no steps of the ground's own. */
export const bareEntry = (ofRef, row, pay) => ofRef / (1 + pay.payStepXp) ** (((row.entrySteps ?? pay.levelSteps) - pay.levelSteps) * (row.refLevel - row.entryLevel));

/**
 * The steps of pay each Level under `row.refLevel` adds, or null where the ground keeps `pay.levelSteps`: the fewest whole steps that bring the entry
 * Level's gold to the reference Level's. `entry`: a bareEntry reading. `pay`: PAY (levelSteps, payStepXp).
 */
export function solveEntrySteps(entry, row, pay, rule = RATE_RULE) {
  const under = row.refLevel - row.entryLevel;
  if (isStart(row) || !(under > 0)) return null;
  if (!(Number.isFinite(entry) && entry > 0)) throw new Error('ground-rates: not an entry reading: ' + JSON.stringify(entry));
  return entry >= 1 - rule.goldBand ? null : pay.levelSteps + Math.ceil(-Math.log(entry) / Math.log(1 + pay.payStepXp) / under - 1e-9);
}

/**
 * The Levels ground `g`'s drop is judged at: [{ level, next: [ids] }], every Level past its last one that open grounds of a higher gear tier take ([] where none
 * does). `hunts`: id -> { band }, `open`: the ids players can hunt.
 */
export function nextPast(g, rows, hunts, open) {
  const row = rows[g], out = [];
  if (!open.includes(g) || !Number.isInteger(row.topLevel)) return out;
  const up = open.filter((n) => rows[n] && !isStart(rows[n]) && rows[n].gearLevel > row.gearLevel).sort();
  for (let level = row.topLevel + 1; level <= row.topLevel + PAST_LEVELS; level++) {
    const next = up.filter((n) => hunts[n].band[0] <= level && level <= hunts[n].band[1]);
    if (next.length) out.push({ level, next });
  }
  return out;
}
const PAST_LEVELS = 40;

/** The steps each ground took on the day the rule came (2026-12-25; the Pyre Field none of its own). No ground drops faster than it did, so nobody is paid less for
 *  staying than before: the solved number stops here. A ground opened later has no line. */
export const FADE_MOST = Object.freeze({ muster_barrows: 30, hasks_ford: 3, meadowbrook_thicket: 75, wickstead: 52, millrace_sewer: 6, mosslight_glade: 22, quickthorn_maze: 18, bellstone_cut: 60, hobbs_fell: 32, coppercap_warrens: 3,
  greenfire_smelter: 3, the_slake: 3, the_saltings: 3, pyre_field: 2, the_icehouse: 20, krells_hold: 14, ash_gardens: 20, the_tanyards: 20, lime_kilns: 20, ox_road: 3, wyvern_roost: 5, sallow_moss: 20, cobalt_delvings: 20, charwood: 20, gallowgate: 20 });

/** `stay`, an hour past the last Level, as it would read with no steps of the ground's own (`played`: the fadeSteps it was played on). */
export const barePast = (stay, played, level, row, pay) => stay * (1 + pay.payStepXp) ** (((played ?? pay.levelSteps) - pay.levelSteps) * (level - row.topLevel));

/**
 * The steps each Level past `row.topLevel` takes, or null on a ground with no last Level: the fewest whole steps, never under rule.fadeLeast, that leave the best
 * next ground paying rule.stepUp of staying at every Level, and never over `most` (FADE_MOST). `past`: [{ level, stay (a barePast reading), best (what the best next ground pays) }].
 */
export function solveFadeSteps(past, row, pay, rule = RATE_RULE, most = Infinity) {
  if (!Number.isInteger(row.topLevel)) return null;
  return Math.min(most, Math.max(rule.fadeLeast, ...past.map(({ level, stay, best }) => {
    if (!(stay > 0 && best > 0 && level > row.topLevel)) throw new Error('ground-rates: not a reading past the last Level: ' + JSON.stringify({ level, stay, best }));
    return pay.levelSteps + Math.ceil(Math.log((stay * rule.stepUp) / best) / Math.log(1 + pay.payStepXp) / (level - row.topLevel) - 1e-9);
  })));
}
