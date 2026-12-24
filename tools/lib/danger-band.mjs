// ════════════════════════════════════════════════════════════════════════
// tools/lib/danger-band.mjs — A DANGER BAND FROM LAB RUNS, AND THE PRINT OF WHAT WAS MEASURED (lane/content-pipeline, 2026-11-22).
//
// docs/design/redesign/24-content-pipeline.md section 2 (a ground on the scale). Pure: no I/O, no engine. Two readers:
//   tools/new-ground.mjs         cuts a ground's band from three v1-climb reports and pins it
//   tests/content-coherence.mjs  holds every DANGER_GROUNDS row to its pin (CC-2): a band is a measurement of the ground's own
//                                rows, so a changed pack or monster row means the band was measured on a ground that no longer exists
//
// THE CUT (src/data/danger.js BAND_RULE, the designer's, lane/band-floor 2026-11-22; R10's ref and top), the Steady mixed four
// (v1-climb.mjs base:steady), read from the held step:
//   refStep      the MID four at the band's middle Level, to the nearest rule.refTo
//   topStep      the BIS four at the ground's top Level, to the nearest rule.topTo, held to refStep + PAY.gapMax (the pay stops there too)
//   floorStep    the LOW four (a fresh company at the entry Level): its LOWEST seed's held step less rule.floorUnder, down to rule.floorTo
//                (12-targets 3.1: depth 1 is where a fresh company holds). R10 cut it as 2 x refStep - topStep, which put Muster's floor
//                160 steps over its fresh four (24-content-pipeline.md G3). THE MARGIN IS NEVER MORE THAN ONE DEPTH (lane/tuning-pass,
//                the designer, 2026-11-23; 29-tuning-pass.md, NG-3): under the amount pipeline a band is about one tier wide (27 K-6), so
//                a depth is 5 own steps, not 20, and floorUnder's 10 put a fresh four at depth 4. The margin is min(floorUnder, one depth
//                of the band it cuts), one depth = (topStep - lowest seed) / (depths - 2), so the lowest fresh seed sits at depth 2
//   refKillsHead the MID four's kills a head an hour at its held reference, to the nearest 5; omitted (PAY.refKillsHead reads) when
//                not over PAY.refKillsHead, the server's one ceiling a kill
// A GROUND ON THE MONSTER FORMULA (lane/depth-reading-fix, 2026-11-23; 12-targets 3.1a, 29-tuning-pass 3.5): its refStep anchors every
// monster and the pay, so it is chosen, never measured (moved, the monsters move with it and the four holds the same distance over it).
// Given that anchor (`anchorStep`), the cut keeps it as refStep, caps the top at anchor + PAY.gapMax (the pay stops there), and the MID
// four's hold, cut as refStep would be, is `refHeld`: the bridge's middle point (src/core/bands.js refHeldOf), so the reference company
// reads its own share of the band. A formula ground whose anchor is its own DANGER_GROUNDS formulaStep (lane/monster-roles-ford-wings:
// the wings' company holds 60 to 80 steps under the anchor, so the pay reads the hold) has its refStep cut from the hold like a rows
// ground's: anchorOf names the anchor a cut keeps, or none. THE READING'S MIDDLE is the hold at the band's own grain (BAND_RULE.topTo),
// not the pay's (refTo): on the Flooded Wing's narrow top (15 steps for 9 depths) the pay's rounding, 453.5 to 450, read the reference
// four 2 depths deep (bands BD-9). refHeld is pinned wherever that hold is not refStep. Three readers, two overrides: the pay reads
// refStep, the monsters formulaStep ?? refStep, the depth reading refHeld ?? refStep.
// THE CLIMB IS MEASURED FREE (lane/designer-bd9, topFreeCandidate): the three cells play with the engine's cap at the scale's
// stepMax, so the top is where the strong four holds, not the cap it was cut at last time.
// The floor needs the LOW cell: no band is cut without it. C-3 (12-targets: Steady dies never) is the open gate: any death in any of
// the three cells holds the ground off.
// ════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';

const round = (x, to) => Math.round(x / to) * to;


/** THE GROUNDS THAT HAND OVER TO `id` (27 K-6; tests/bands.mjs BD-7 and tools/new-ground.mjs read this one list): the grounds one gear tier
    under it, and the grounds of its OWN tier that open at an earlier Level. A tier can hold several grounds down the road (the Ford 40, the
    Icehouse 45, the Slake 50 on steel): the company at 45 comes from the Ford in steel, so the Ford's top hands over as well as the iron
    grounds'. A ground that opens at the same Level or later never counts, and neither does one of base tier 0 (29 7.5: out of the starting
    kit the handover is Levels). Pure. rows = DANGER_GROUNDS' shape, tierSteps = GEAR_STEPS.tierSteps. */
export const feedersOf = (id, rows, tierSteps) => Object.keys(rows).filter((k) => k !== id && rows[k].gearLevel >= tierSteps
  && (rows[k].gearLevel === rows[id].gearLevel - tierSteps || (rows[k].gearLevel === rows[id].gearLevel && rows[k].entryLevel < rows[id].entryLevel)));

/** The Steady cell of a v1-climb report (`--only base:steady`), or the first cell. */
export function steadyCell(report) {
  if (!report || !report.cells) throw new Error('not a v1-climb report (no cells)');
  const c = report.cells['base:steady'] || Object.values(report.cells)[0];
  if (!c || !c.held || !Number.isFinite(c.held.mean)) throw new Error('v1-climb report has no held step for base:steady');
  return c;
}

/** The depth (1..depths) a step sits at on a band. */
export function depthOf(step, band, depths) {
  const span = (band.topStep - band.floorStep) / (depths - 1);
  return Math.max(1, Math.min(depths, 1 + Math.round((step - band.floorStep) / span)));
}

/** The lowest held step any seed of a cell reached (its per-seed holds; the mean when a report carries none). */
export const lowestSeed = (c) => (Array.isArray(c.held.perSeed) && c.held.perSeed.length ? Math.min(...c.held.perSeed) : c.held.mean);

/** The margin under the fresh four's lowest seed (danger.js BAND_RULE floorUnder, never more than one depth of the band whose top is
    `topStep`, with `depths` depths: the lowest seed then sits at depth 2). */
export const floorMarginOf = (F, rule, topStep, depths) => (Number.isFinite(topStep) && depths > 2 && topStep > lowestSeed(F)
  ? Math.min(rule.floorUnder, (topStep - lowestSeed(F)) / (depths - 2)) : rule.floorUnder);
/** The floor a fresh company's cell gives (danger.js BAND_RULE), never under step 0 (lane/scale-early-grounds: the Mill Cellar's fresh four at
    Level 1 holds at the bottom of the scale, where every hunt begins, so its floor is the first step itself). */
export const floorOf = (F, rule, topStep, depths) => Math.max(0, Math.floor((lowestSeed(F) - floorMarginOf(F, rule, topStep, depths)) / rule.floorTo) * rule.floorTo);

/** The floor under a HAND reference (v0.3.21, Bellstone Cut: the reference set at 85, under its fresh four's measured floor of 100, so the
    four's Level XP keeps up with the Glade's, S-126). A band is floor < ref < top (tools/gen-danger.mjs refuses any other), so a measured
    floor at or over the reference stands at the last rule.floorTo step under it; a floor already under it is the measured one, untouched. */
export const floorUnderRef = (floorStep, refStep, rule) => (floorStep < refStep ? floorStep : Math.max(0, (Math.ceil(refStep / rule.floorTo) - 1) * rule.floorTo));

/* THE GROUND'S COIN LEVEL (lane/scale-early-grounds; src/core/hunt/danger.js coinLevelOf, a bridge until 27 stage 9 writes coin in hours):
   the reference company's hour, coin and loot at the store's price (the wage's own definition, src/data/wage.js; EL-PAY), read against the
   wage at the ground's refLevel. In band (COIN_BAND) the row carries none and PAY.coinPm stands; out of it the one coin multiple that puts
   the hour on the wage, to the nearest COIN_TO: coin a kill is linear in the level and loot is not, so
     coinPm = the level the cell played x (wage - loot) / coin */
export const COIN_BAND = Object.freeze([0.95, 1.05]);
const COIN_TO = 100;
export function coinLevelFrom(R, coin) {
  const g = R && R.gold, c = g && g.coinPerHeroH && g.coinPerHeroH.mean, inc = g && g.incomePerHeroH && g.incomePerHeroH.mean;
  if (!coin || !(c > 0) || !Number.isFinite(inc) || !(coin.wage > 0) || !(coin.played > 0)) return null;
  const ratio = inc / coin.wage;
  if (ratio >= COIN_BAND[0] && ratio <= COIN_BAND[1]) return { ratio, coinPm: coin.played === coin.payCoinPm ? null : coin.played };
  return { ratio, coinPm: Math.max(COIN_TO, round((coin.played * (coin.wage - (inc - c))) / c, COIN_TO)) };
}

/** The refStep a cut keeps for a DANGER_GROUNDS row (above): a formula ground's, unless its formulaStep anchors the monsters apart from
    it. Null: the cut measures refStep from the MID four's hold. */
export const anchorOf = (row) => (row && row.monsters === 'formula' && !Number.isInteger(row.formulaStep) ? row.refStep : null);

/**
 * The band from three reports: `ref` (MID kits, middle Level), `top` (BIS kits, top Level), `floor` (LOW kits, entry Level), all on the mixed
 * four, and two played on danger.js DEPTH_FOUR, the four the game hands every account (lane/v0313-depth, 12-targets 35): `held` (MID kits,
 * middle Level) and `deep` (BIS kits, top Level). Where they are given the depth reading's middle (refHeld) is `held`'s hold and the top
 * (topStep) is `deep`'s; `ref` keeps the pay anchors (refStep, refKillsHead, coinPm) and the floor keeps its margin on the mixed four's own
 * band (`top`), so the depth four moves no opening step. Without them (a ground hunted alone: the Mill Cellar) the three cut it all.
 * `pay` is danger.js PAY, `depths` danger.js DEPTHS, `rule` danger.js BAND_RULE. `anchorStep`: a formula ground's chosen refStep (above),
 * kept. refHeld: the MID four's hold at the band's grain where it is not refStep. `coin`: the ground's coin read (coinLevelFrom). Returns { band, verdict, notes, info, cells }.
 */
export function bandFromReports({ ref, top, floor, held: heldReport = null, deep = null }, pay, depths, rule, abs = null, { anchorStep = null, coin = null } = {}) {
  if (!floor) throw new Error('bandFromReports: no LOW cell (the floor is where a fresh company at the entry Level holds, 12-targets 3.1)');
  if (!rule || ![rule.floorUnder, rule.floorTo, rule.refTo, rule.topTo].every((x) => Number.isInteger(x) && x >= 0) || !(rule.floorTo > 0 && rule.refTo > 0 && rule.topTo > 0)) throw new Error('bandFromReports: no band rule (src/data/danger.js BAND_RULE)');
  if (anchorStep !== null && !Number.isInteger(anchorStep)) throw new Error('bandFromReports: the anchor ' + anchorStep + ' is not a whole step');
  const R = steadyCell(ref), T = steadyCell(top), F = steadyCell(floor), H = heldReport ? steadyCell(heldReport) : R, D = deep ? steadyCell(deep) : T;
  const held = round(R.held.mean, rule.refTo), heldAt = round(H.held.mean, rule.topTo);
  const refStep = anchorStep === null ? held : anchorStep;
  const topStep = Math.min(round(D.held.mean, rule.topTo), refStep + pay.gapMax);
  /* the floor's margin is one depth of the MIXED four's band (its own top), as it was cut before the depth four: the fresh company it stands
     under is the mixed four's LOW cell, so a deeper top read on another four does not move where a first hunt opens */
  const floorStep = floorOf(F, rule, Math.min(round(T.held.mean, rule.topTo), refStep + pay.gapMax), depths);
  const kills = round(R.killsPerH / 4, 5);
  const cl = coinLevelFrom(R, coin);
  const band = { refStep, floorStep, topStep, ...(kills > pay.refKillsHead ? { refKillsHead: kills } : {}), ...(heldAt === refStep ? {} : { refHeld: heldAt }),
    ...(cl && cl.coinPm !== null ? { coinPm: cl.coinPm } : {}) };
  const notes = [], info = [];
  if (cl) info.push('the reference hour pays ' + cl.ratio.toFixed(2) + ' of the wage at its refLevel (coin and loot at the store\'s price; EL-PAY ' + COIN_BAND.join(' to ')
    + '): ' + (cl.coinPm === null ? 'PAY.coinPm stands' : 'coin level ' + cl.coinPm + (coin.played === cl.coinPm ? ' (as played)' : ' (played at ' + coin.played + ': re-run to read it back)')));
  const deaths = [['MID', R], ['BIS', T], ['LOW', F], ...(heldReport ? [['depth four MID', H]] : []), ...(deep ? [['depth four BIS', D]] : [])].filter(([, c]) => c.deaths > 0);
  for (const [k, c] of deaths) notes.push('C-3: the ' + k + ' four died ' + c.deaths + ' times at Level ' + c.L + ' (Steady must not die)');
  if (!(floorStep < refStep && refStep < topStep)) notes.push('the band is not floor < ref < top (' + floorStep + ' / ' + refStep + ' / ' + topStep + '): the LOW four holds at or over the MID four, so the Level band reads too narrow');
  else if (!(floorStep < heldAt && heldAt < topStep)) notes.push('the reference four holds ' + heldAt + ', outside the band ' + floorStep + '..' + topStep + ': the depth reading has no middle point');
  else if (topStep - floorStep < depths - 1) notes.push('the band ' + floorStep + '..' + topStep + ' is under one step a depth');
  if (D.held.mean > refStep + pay.gapMax) info.push('the BIS four held ' + D.held.mean + ', past refStep + gapMax: the top is the pay cap, not the four');
  /* (own steps cut evenly: the wave-1 reading; with the absolute band the game cuts depths in absolute steps, src/core/bands.js depthAt) */
  if (!abs && floorStep < refStep && refStep < topStep) info.push('the fresh four holds depth ' + depthOf(lowestSeed(F), band, depths) + ' (its lowest seed), the MID four depth ' + depthOf(R.held.mean, band, depths) + ', ' + ((topStep - floorStep) / (depths - 1)).toFixed(1) + ' steps a depth');
  band._lowDepth = depthOf(lowestSeed(F), band, depths);
  if (abs) absoluteChecks(abs, R, notes, info);
  const verdict = deaths.length ? 'STAGED' : notes.length ? 'REVIEW' : 'OPEN';
  return { band, verdict, notes, info, cells: { ref: { L: R.L, held: R.held.mean, killsPerH: R.killsPerH, ...(R.sustain ? { sustain: R.sustain } : {}) }, top: { L: T.L, held: T.held.mean }, held: { L: H.L, held: H.held.mean }, deep: { L: D.L, held: D.held.mean }, floor: { L: F.L, held: F.held.mean, lowest: lowestSeed(F) } } };
}

/* THE ABSOLUTE BAND'S CHECKS (lane/foundations-block; src/data/bands.js, src/core/bands.js bandAbs). The band is a FORMULA of the ground's
   entry Level, top Level and tier in absolute steps; the three cells measure where its three companies hold on the ground's own rows (the
   bridge). `abs` (absent: the wave-1 cut alone, as R10's and band-floor's evidence was read):
     band       { floorPm, refPm, topPm } the formula's band (thousandths of a Level)
     prevTopPm  the highest top of the grounds that hand over to this one (feedersOf; null: none), for 27 K-6's handover
     refLevel   the row's refLevel (27 K-5): the MID cell must be measured there, or the bridge's reference point is another company
     sustain    src/data/sustain.js SUSTAIN: the reference company's sustain shares on Steady inside their bands (04 section 3)
   Each failure is a note (REVIEW), never a silent pass. */
function absoluteChecks(abs, R, notes, info) {
  const b = abs.band, L = (pm) => (pm / 1000).toFixed(1);
  if (!b) { notes.push('no absolute band (src/core/bands.js bandAbs: the row needs entryLevel, refLevel and gearLevel, its hunt a Level band)'); return; }
  info.push('absolute band (Levels of reference strength, src/core/bands.js): floor ' + L(b.floorPm) + ', reference ' + L(b.refPm) + ', top ' + L(b.topPm));
  if (!(b.floorPm < b.refPm && b.refPm < b.topPm)) notes.push('the absolute band is not floor < reference < top (' + L(b.floorPm) + ' / ' + L(b.refPm) + ' / ' + L(b.topPm) + ')');
  if (Number.isFinite(abs.prevTopPm) && abs.prevTopPm < b.floorPm) notes.push('27 K-6: the highest ground that hands over to this one tops out at ' + L(abs.prevTopPm) + ', under this floor ' + L(b.floorPm) + ': moving on would skip strength');
  if (Number.isInteger(abs.refLevel) && R.L !== abs.refLevel) notes.push('the MID cell was measured at Level ' + R.L + ', the row refLevel is ' + abs.refLevel + ' (27 K-5)');
  const S = abs.sustain, got = R.sustain;
  if (S && got) {
    for (const [k, have] of [['freePm', got.freePm], ['healerPm', got.spellPm], ['supplyPm', got.foodPm]]) {
      const [lo, hi] = S[k].band;
      if (!(have >= lo && have <= hi)) notes.push('04 section 3: the reference company ' + k + ' reads ' + have + ', its band is ' + lo + ' to ' + hi + ' (src/data/sustain.js)');
    }
    info.push('sustain at the reference: regeneration ' + got.freePm + ', heal spells ' + got.spellPm + ', food ' + got.foodPm + ' permille of ' + got.takenPmS + ' permille of max HP taken a hero-second');
  }
}

/* THE PRINT: what a band is a measurement of. The ground's route and pockets (who stands where, how many, what joins), its pull and
   respawn rules, and every monster row it can meet minus its words and its drops (a name, an icon and a loot table do not move the
   held step). A change here is a change to the ground's question, so the band must be measured again. */
const MONSTER_WORDS = new Set(['name', 'shownLevel', 'icon', 'drops', 'family', 'className', 'lore', 'desc', 'blurb']);
function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined && typeof v[k] !== 'function').map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}
export function packPrint(ground, monsters, monstersOn, switchOf = null, formulaStep = null) {
  if (!ground) throw new Error('packPrint: no ground row');
  const shape = {
    route: ground.route,
    pockets: ground.route.map((i) => { const p = ground.pockets[i]; return { pull: p.pull, pack: p.pack || null, spawns: p.spawns, adds: p.adds || null }; }),
    respawnMs: ground.respawnMs, pullDist: ground.pullDist, groupFit: ground.groupFit, densityMax: ground.densityMax,
    /* THE MONSTERS' SWITCH (src/data/danger.js DANGER_GROUNDS `monsters`, lane/monster-formula): a ground on the formula plays other numbers
       than its rows, so the print carries it; on its rows (or with no switch named) the print is what it always was */
    ...(switchOf === 'formula' ? { monsters: 'formula' } : {}),
    /* THE FORMULA'S ANCHOR (DANGER_GROUNDS `formulaStep`, lane/monster-roles-ford-wings; src/core/hunt/danger.js formulaStepOf): where a
       formula ground's monsters stand on its own steps, so a moved anchor moves every hold the band was cut from. A row with none anchors at
       its refStep, which the band itself carries */
    ...(switchOf === 'formula' && Number.isInteger(formulaStep) ? { formulaStep } : {}),
  };
  const ids = [...monstersOn(ground)].sort();
  const rows = Object.fromEntries(ids.map((id) => [id, Object.fromEntries(Object.entries(monsters[id] || { missing: true }).filter(([k]) => !MONSTER_WORDS.has(k)))]));
  return createHash('sha256').update(stable({ shape, rows })).digest('hex').slice(0, 16);
}

/** The band fields a DANGER_GROUNDS row carries, compared with a pin's. */
export const BAND_KEYS = Object.freeze(['refStep', 'floorStep', 'topStep', 'refKillsHead', 'refHeld', 'coinPm']);
export const sameBand = (row, pin) => BAND_KEYS.every((k) => (row[k] === undefined ? null : row[k]) === (pin[k] === undefined ? null : pin[k]));

/**
 * Rewrite the band numbers on an EXISTING DANGER_GROUNDS row in danger.js's source text (the row is one line:
 * `  <id>: <wrapper>({ refStep: N, floorStep: N, topStep: N, [refKillsHead: N, ][refHeld: N, ]...`, the wrapper `ground` or
 * `Object.freeze`, whichever the file uses today). The optional fields are added or dropped as the band carries them. Every band field
 * on the row is taken out wherever it stands and the band is written once, in BAND_KEYS order, after the head: a row whose own fields sit
 * between its band fields (the Mill Cellar's rowsKillsHead and hpPm before its coinPm, lane/levers-1208) was given a second coinPm, and
 * the later key, the old one, won. Returns the new text, or null when the row is not there (a new ground's row is a design decision: its
 * gear base, drop home and Trait pool are written by hand).
 */
const BAND_FIELD = new RegExp('\\b(?:' + BAND_KEYS.join('|') + '): \\d+, ', 'g');
export function rewriteRow(src, id, band) {
  const re = new RegExp('^(  ' + id + ': [\\w.]+\\(\\{ )(refStep: \\d+, .*)$', 'm');
  if (!re.test(src)) return null;
  return src.replace(re, (_, head, rest) => head + 'refStep: ' + band.refStep + ', floorStep: ' + band.floorStep + ', topStep: ' + band.topStep + ', '
    + (band.refKillsHead !== undefined ? 'refKillsHead: ' + band.refKillsHead + ', ' : '')
    + (band.refHeld !== undefined ? 'refHeld: ' + band.refHeld + ', ' : '')
    + (band.coinPm !== undefined ? 'coinPm: ' + band.coinPm + ', ' : '')
    + rest.replace(BAND_FIELD, ''));
}

/**
 * A STAGED GROUND OPENS (lane/v0312-grounds-design, the designer 2026-12-15): the band numbers it moves on open grounds the day it opens
 * (src/data/danger.js OPENING_MOVES[ground], { openGround: { bandKey: value } }) written onto those rows' lines. Each row keeps every band
 * field it carries, the moved keys take their new values, and no other row moves. Returns the new source, or null when a moved ground has
 * no one-line row or a key is not a band field (tests/new-ground.mjs NG-10).
 */
export function applyOpening(src, rows, moves) {
  let out = src;
  for (const [og, keys] of Object.entries(moves || {})) {
    const row = rows[og];
    if (!row || Object.keys(keys).some((k) => !BAND_KEYS.includes(k))) return null;
    const band = Object.fromEntries(BAND_KEYS.filter((k) => row[k] !== undefined).map((k) => [k, row[k]]));
    out = rewriteRow(out, og, { ...band, ...keys });
    if (out == null) return null;
  }
  return out;
}

/**
 * THE CLIMB IS MEASURED FREE (the designer, lane/designer-bd9, 2026-11-27; 12-targets 8.10). The engine climbs no step past a row's
 * topStep (src/core/hunt/danger.js stepOn), so a cell played on the tree measures the old top, not the four: the strong four holds a few
 * steps under the cap it falls from and climbs back to, every re-cut rounds that down, and the top ratchets (Carter's Rest 75 -> 70 while
 * its strong four holds 98 with nothing over it). Every cell is played on a copy whose climb stops only at the scale's DANGER.stepMax: the
 * one edit a Lab candidate makes (tools/balance-program/candidates.mjs `edits`), on the engine's cap line alone, the tree never written.
 * The row itself is untouched, so the depth reading and the drop odds it feeds (src/core/bands.js depthAt, drop-rate.js) and the pay's
 * gap read the band as it stands: lifting the row's topStep instead read the Flooded Wing's reference loot 7% low (every step a shallower
 * depth). Returns the manifest, or null when `engineSrc` (src/core/hunt/danger.js) has no such line (the guard, tests/new-ground.mjs NG-9).
 */
export const TOP_FREE_ID = 'top-free';
export const TOP_CAP_LINE = '  return Math.min(row && Number.isInteger(row.topStep) ? row.topStep + deepStepsOf(ground, DEPTH_LIMIT.max) : DANGER.stepMax, clampStep(s));';
export function topFreeCandidate(engineSrc) {
  if (typeof engineSrc !== 'string' || engineSrc.split(TOP_CAP_LINE).length !== 2) return null;
  return { schema: 'hearthrise.balance-candidate/1', id: TOP_FREE_ID, base: 'tree',
    why: 'the cells measure where each company holds with nothing over it: the climb stops only at the scale\'s stepMax',
    edits: [{ file: 'src/core/hunt/danger.js', from: TOP_CAP_LINE, to: '  return clampStep(s);' }] };
}
