// ════════════════════════════════════════════════════════════════════════
// src/data/drop-hours.js — DROPS AUTHORED IN HUNTED HOURS, AND THE RARITY LADDER (systems, lane/drop-formula, 2026-11-22).
//
// docs/design/redesign/04-math-strategy.md sections 10 and 11, 21-flame-temper-imbue-loot.md section 4, 24-content-pipeline.md G8 and G10,
// 12-targets.md sections 3.3 and 8.1, 27-formula-overhaul.md R-1.
//
// ONE MEANING FOR A DROP RATE: "one in about N hunted hours, for a hero of the reference party at the ground's reference step". A row says
// `everyHours: N`; its per-kill chance is never typed, it is DERIVED from the ground's reference kill rate (danger.js DANGER_GROUNDS
// refKillsHead, kills a head an hour at refStep):
//   ch = 1 / (everyHours x refKillsHead x share)        share = the monster's part of the ground's kills at refStep (1 for a ground row)
// so a re-measured kill rate keeps every drop's hours: `node tools/gen-drop-hours.mjs --write` re-derives every `ch`, and
// tests/drop-formula.mjs goes red on a `ch` its hours no longer give. Personal loot (21 section 4) rolls each hero at ch / n (n the heroes
// at the kill), so a party never drops more than its heroes apart and the hours hold at every party size.
// A row that drops on EVERY kill (`ch: 1`, a body's own bones) is a certainty, not a rate, and stays per kill.
// Off the Danger scale a ground has no reference kill rate and its rows keep their typed `ch` until R10 puts it on the scale (the same
// command converts it then: `--convert <ground>`).
//
// THE RARITY LADDER (02 package 2: Plain, Rare, Very Rare, Signature), each in hunted hours a hero at the reference:
//   plain       a base piece of the ground's tier, no Trait: the Scarce band (loot-bands.js BAND_TARGETS.scarce), about one an hour a slot a weight
//   rare        a piece with ONE Trait, ANY slot, rolled by the ground (not by a monster row): one in 8 at depth 1 (lane/hunt-drops)
//   very_rare   TWO Traits (the pair rule, 12-targets 8.1), on every ground a Rare drops on, from Level 1: one in 80, a tenth of the Rares (8.14)
//   signature   ONE given Signature on its home, 15-signature-candidates: 30 to 60. Not built: the ladder holds its hours for the content lane
//               (24 section 3.5) and nothing rolls one. The flame never reads it (21 D-5) and neither does depth
// `band` is each rung's [min, max]: the Lab tunes inside it, a value outside is red (tests/drop-formula.mjs DF-3).
//
// DEPTH RAISES THE RARE ODDS (12-targets 3.3; re-anchored by lane/hunt-drops, 2026-12-20): x1 at depth 1 to x2 at depth 20 (DEPTHS), straight
// in permille, Rare and Very Rare only. The authored hours are DEPTH 1's: a shallow hunt finds a Rare every 8 h and depth only adds to it. (It
// was read against the reference company's own depth, so depth 1, where most heroes hunt, found them half as often as the number said.)
// THE TOP RANK (21 D-4): depth opens ranks (gear-steps.js rankDepths), the flame's luck lifts how often the top open rank lands:
//   topRankPm x (1 + luck), at most topRankMaxPm, else one rank below
// THE TRAIT CELL (24 G8; the designer's GEAR_STEPS.traitRoll, lane/band-floor): the roller rolls the SLOT first, among the Trait slots the
// ground DROPS a piece of and holds a Trait for (its rollable cells), then a Trait of that ground and slot, so a new Trait dilutes only its
// own cell. A Rare's hours are the ground's whatever its cells: every Rare is a Trait piece, none is lost to an empty cell.
// A MADE PIECE (capes and jewelry are bench-made, never dropped: the 14 Traits on those slots roll here; the designer's call, made in this
// lane at the band-floor lane's ask). A cape or a jewel made with a ground's PART (`made.part`: the field on the part one of its bodies drops,
// imbuements.js's one-a-body rule) rolls a Trait from that ground's (ground, slot) cell with the same roller and the same hours: each make is
// worth the hunted hours its part took to find, so a make rolls Rare at partHours / 8 and Very Rare at partHours / 80 (never pity: a bench
// press is not a kill; never depth: a part carries none, so its odds and its rank roll as at depth 1, the flame's luck
// read as on a drop). One Trait piece per 8 hunted hours of parts, made or found: the market sees the same Trait supply either way.
//
// PITY (04 guard 5, 21 section 4.2, gear-steps.js GEAR_STEPS.pity; THE ONE PITY, designer, lane/designer-pity, 2026-11-26, 12-targets 8.6):
// a hero's chance rises with the finds it was owed and missed, reset on a hit, so the long-run rate is the stated one and the unlucky tail
// is short. Personal loot's (src/core/personal-loot.js, src/data/party.js PERSONAL_LOOT): p0 = p x basePm / 1000, x the sum of p0 over
// the misses since the last find, chance p0 x (1 + growPm / 1000 x x) (mean rolls to a hit 1 / p, p90 1.89 x the mean, p10 0.23 x).
// Counted in finds, not kills, so a miss in a party of four, at depth 1 or on a slow ground weighs what it was worth.
//
// STARTING VALUES, NOT RULINGS (the Lab tunes them; in band is enough). PURE ESM. Data only. Imports only loot-bands.js.
// ════════════════════════════════════════════════════════════════════════

import { BAND_TARGETS } from './loot-bands.js';

export const DROP_HOURS = Object.freeze({
  /* significant digits of a derived `ch` (whole rows round once, here: the catalogue and the browser read the same number) */
  chDigits: 3,
  rarity: Object.freeze({
    plain: Object.freeze({ band: BAND_TARGETS.scarce.hours }),
    /* one in 8 hunted hours a hero at DEPTH 1 (lane/hunt-drops 2026-12-20, the approved drops redesign: live heroes found one every 22 h, the
       old 15 being the reference company's deeper pace), so a four finds one about every 2 hunted hours anywhere, two or three an evening. Tyler 2026-12-12: "I want to
       look forward to hopping on to see if I looted xyz item to either a sell or b use". valueHours 20 (was 40): the hours its PRICE reads
       (src/core/piece-value.js), halved as the finds came twice as often and more, so what a hunt's Rares sell for an hour stays within the 5% the
       redesign holds coin to; one sells for about half an hour of pay at its item Level. The Signature's price reads its drop hours */
    rare: Object.freeze({ everyHours: 8, valueHours: 20, band: Object.freeze([6, 12]) }),
    /* one in 80 hunted hours a hero at DEPTH 1 (claude/project-thread-it94d5, 2026-12-23, 12-targets 8.14; owner: "Give the open beta people
       something to be excited about"; it was a planned 400 and rolled nowhere): a four finds one about every 20 hunted hours, every 10 at Depth
       20, on any ground from Level 1, one for every ten Rares. valueHours 40: at the store it brings twice what a Rare of its rank does, which
       keeps the gold ledger in its band (gate 7). What it is worth past that, players set on the Market */
    very_rare: Object.freeze({ everyHours: 80, valueHours: 40, band: Object.freeze([60, 120]) }),
    signature: Object.freeze({ everyHours: 45, band: Object.freeze([30, 60]) }),
  }),
  /* the rarities the Trait roller rolls, rarest first (one draw each, a hit on the rarer ends the kill's roll). A rarity not listed draws no die
     and moves no pity (trait-roll.js). Very Rares joined on 2026-12-23, once V7's pair step had read every open ground (12-targets 8.14) */
  rolls: Object.freeze(['very_rare', 'rare']),
  /* x1 at depth 1, x2 at depth 20 (lane/hunt-drops 2026-12-20; band 1.5 to 3 at the top), permille */
  depthPm: Object.freeze([1000, 2000]),
  topRankPm: 500,
  topRankMaxPm: 800,
  /* A MADE PIECE'S ROLL (the header): the Trait slots the bench makes, and what names a made piece's ground (its part's home) */
  made: Object.freeze({ slots: Object.freeze(['cape', 'necklace', 'ring', 'earrings']), part: 'part' }),
});

/** THE FORMULA: the per-kill chance of a row authored `everyHours`, for a hero who sees `killsHeadHour` of its kills an hour (the ground's
    reference kills a head an hour times the row's share). Never over 1 (a certainty). Null for a row with no hours or no kills. */
export function chanceOf(everyHours, killsHeadHour) {
  const h = Number(everyHours), k = Number(killsHeadHour);
  if (!(h > 0) || !(k > 0)) return null;
  return Math.min(1, 1 / (h * k));
}

/** A chance held to DROP_HOURS.chDigits significant digits: the number a pack row carries. */
export function roundChance(ch) {
  if (!(ch > 0)) return 0;
  if (ch >= 1) return 1;
  return Number(ch.toPrecision(DROP_HOURS.chDigits));
}
