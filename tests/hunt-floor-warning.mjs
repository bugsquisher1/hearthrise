#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-floor-warning.mjs — A HUNT'S LEVEL FLOOR IS ONLY A WARNING (Tyler 2026-11-04 UTC: any hero may walk into any ground).
//
//   node tests/hunt-floor-warning.mjs             the arms, on the real modules
//   node tests/hunt-floor-warning.mjs --selftest  every planted defect must turn an arm red
//
// ARMS
//   W1  rangeWords: under band[0] says how many Levels under, what it pays, what it risks and what dying costs (first-week-bands.mjs
//       proves the claims on the real engine); FAR under says only a built hero lasts; at or over the floor, or with no level, says nothing
//   W2  the Hunts window draws rangeWords on every line and never disables Enter on it; the first press arms "Enter anyway" and sends
//       nothing, the second goes (one confirm, never more), and only while the ask still stands on screen (QA pass 9 F1); a successful enter that the server answered below_range repeats the warning
//   W3  CharacterSession hands the server's below_range back to the window
//   W5  no far-stance "few or no kills" line: NK-1 measured ~69 kills/h Steady, ~68 Careful at 27 Levels under (CONFLICTS 2026-12-01)
//   (W4, the harder tier's note in plain words, retired with the tiers: lane/retire-tier-chain 2026-11-26, 12-targets 8.4 item 4)
//   S1  NOTHING REFUSES A LEVEL: the newest hr_hunt_gate body (2027-02-24-risk-no-level-block.sql) never compares a Level with the floor, and the data has
//       no margin; hr_hunt_enter_for answers below_range from hr_hunt_below_range. The executed proof is that file's own self-check in the chain replay.
//   S2  NOTHING IN THE FIGHT READS IT (Tyler 2026-11-04: "They are just simply harder"): no gap row in the data, no Level in damage.js or combat.js; hunt-core/damage.mjs
//       same-blow-at-any-level plays it. The only reader of a unit's Level is the party's level share (xp-share.js), which Tyler is deciding on separately.
//   G1  the ONE recommendation (src/shell/hunt-list.js recommendedHunt) prefers a ground that suits the group
//       (fitsGroup: a lone hero any ground not built for a party, a party its measured line)
//   G8  a party is sent where it is measured to pay: a four at 16, 25 and 28 to the Glade (no note), a four at 13 and a pair at 15
//       to the Sewer; Wickstead (under alone on every tier) never suits a party; a tie of floors goes to the higher measured line
//   G2  a ground with a hall built for a party (forParty: the Rat King) is a party ground: a lone hero
//       is never recommended one; past every solo band the pick is the nearest solo ground below
//       and the Hunts window says so plainly; a party is recommended by its seats' levels
//   G2b a party ground's card never offers it alone below its measured break-even (designer
//       2026-10-21, CONFLICTS item 2): the Warrens reads "Best with 2 to 4, and alone it pays from Level 45"
//       and every ground reads "Players: 1 to N" (the size the server allows)
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SELFTEST = process.argv.includes('--selftest');

async function run(base) {
  const red = [];
  const ok = (id, cond, msg) => { if (!cond) red.push(id + ': ' + msg); };
  const read = (p) => readFileSync(join(base, p), 'utf8').replace(/\r\n/g, '\n');
  const HL = await import(pathToFileURL(join(base, 'src/shell/hunt-list.js')).href + '?t=' + Math.random());
  const STEP = await import(pathToFileURL(join(base, 'src/data/hunt-tutorial.js')).href + '?t=' + Math.random());
  const { SESSION_LIMITS, DEATH_XP_LOSS } = await import(pathToFileURL(join(base, 'src/data/hunt-sessions.js')).href + '?t=' + Math.random());
  ok('W1', !('belowRangeRefuse' in SESSION_LIMITS), 'the data still holds a refuse margin: ' + SESSION_LIMITS.belowRangeRefuse);
  const row = { hunt: 'mosslight_glade', band: [40, 60] };   // (a ground that never loses gold: hunt-list.js LOSES_GOLD_UNDER)
  /* LABELS, one a line (Tyler 2026-11-14: everything outside lore reads like "Recommended: 4+ players") */
  const lost = 'Death: −' + Math.round(DEATH_XP_LOSS * 100) + '% Level XP';
  const one = HL.rangeWords(row, 39), near = HL.rangeWords(row, 34), far = HL.rangeWords(row, 28), at = HL.rangeWords(row, 40);
  ok('W1', typeof one === 'string' && one.startsWith('1 Level under\n'), 'one Level under reads ' + JSON.stringify(one));
  ok('W1', near === '6 Levels under\n' + HL.ABOVE_LEVEL_WORDS + '\n' + lost && /^Higher risk, better loot$/m.test(near) && !/expect losses/.test(near), 'six Levels under reads ' + JSON.stringify(near));
  ok('W1', typeof far === 'string' && far.startsWith('12 Levels under\n') && /^Much higher risk, better loot$/m.test(far) && far.endsWith(lost), 'twelve Levels under reads ' + JSON.stringify(far));
  ok('W1', ![one, near, far].some((w) => /hit (you )?(far )?harder|\d+% harder/.test(w)), 'the warning claims a penalty: ' + near);
  ok('W1', at === null && HL.rangeWords(row, 70) === null && HL.rangeWords(row, null) === null, 'at / over the floor or with no level must say nothing');
  /* W5 (the designer, lane/qa9-far 2026-12-02; tests/far-ground.mjs plays the claim): under the entry a hero's blows land weaker on every stance,
     so Careful and Steady name the kills, never a risk nobody runs there; Bold and no read keep the risk. No separate stance warning */
  { const on = (level, risk) => (HL.rangeWords(row, level, 0, risk) || '').split('\n')[1];
    for (const s of ['careful', 'steady']) ok('W5', on(34, s) === 'Fewer kills, better loot' && on(28, s) === 'Few kills, low pay', 'under the floor on ' + s + ': ' + JSON.stringify([on(34, s), on(28, s)]));
    ok('W5', on(34, 'bold') === 'Higher risk, better loot' && on(28, 'bold') === 'Much higher risk, better loot', 'under the floor on Bold: ' + JSON.stringify([on(34, 'bold'), on(28, 'bold')])); }
  { const words = read('src/data/text/hunts.js') + read('src/shell/hunt-list.js') + read('src/shell/windows/hunts.js') + read('src/shell/windows/company-pane.js');
    ok('W5', !/few or no kills|stance_far|stanceFarWords|hw-stance-warn/i.test(words) && !('stanceFarWords' in HL), 'a far-stance line beside the floor warning is back'); }
  /* F4 (play gate 0e9ad42): Careful and Steady fall back before a death, so the floor warning names no death cost on them; Bold and no read do */
  ok('W6', !/Death/.test(HL.rangeWords(row, 28, 0, 'careful')) && !/Death/.test(HL.rangeWords(row, 28, 0, 'steady')) && /Death/.test(HL.rangeWords(row, 28, 0, 'bold')) && /Death/.test(HL.rangeWords(row, 28)),
    'the death line on a safe stance: ' + JSON.stringify(HL.rangeWords(row, 28, 0, 'careful')));
  ok('W1', HL.fitWords(row, 34).tone === 'above' && HL.fitWords(row, 28).tone === 'far', 'the list line reads ' + JSON.stringify([HL.fitWords(row, 34), HL.fitWords(row, 28)]));

  /* G1 (coordinator 10-18): the one recommendation prefers a ground built for the group; a party ground
     stays listed and enterable and tells a lone hero it is best with a party. */
  const rows = HL.huntRows();
  /* Level 12, with the party ground's band widened to start ABOVE the sewer's (10-50): the real Q9 bands
     (thicket 5-15, sewer 5-25, warrens 32-50) leave no level where a party ground out-ranks a solo one by its floor. */
  const wide = rows.map((r) => (r.groupFit === 'party' ? { ...r, band: [10, 50] } : r));
  const solo12 = HL.recommendedHunt(12, 1, wide), party40 = HL.recommendedHunt(40, 3, rows);
  ok('G1', !!solo12 && solo12.groupFit !== 'party' && solo12.band[0] <= 12 && 12 <= solo12.band[1], 'a lone Level-12 hero is recommended ' + (solo12 && solo12.hunt + ' (' + solo12.groupFit + ')'));
  const pg = rows.find((r) => r.groupFit === 'party');
  /* NO GROUND IS SOLO OR PARTY TO THE PLAYER (Tyler 2026-11-08; a ruled contract change): a ground built tough reads like any other. */
  ok('G1', !!pg && HL.heroWords(pg) === 'Players: 1 to ' + pg.heroes && HL.groupWords === undefined, 'a tough ground still labels who it is for: ' + (pg && HL.heroWords(pg)));
  ok('G1', !!party40 && HL.fitsGroup(party40, 3), 'a party of three at 40 is recommended ' + (party40 && party40.hunt));
  /* G2 (Tyler 2026-10-21: "The Sewer is a party hunt"): a ground with a party-only hall is a party ground to
     the advice; a lone hero is never recommended one, at any level; where no solo ground holds the level the
     pick is the nearest solo ground below and the note says so; a party is recommended by its levels. */
  const { HUNT_GROUNDS } = await import(pathToFileURL(join(base, 'src/data/hunt-grounds.js')).href + '?t=' + Math.random());
  /* a STAGED ground (src/data/grounds, status staged: the Muster Barrows) has no row in the list a player reads, so it gives no advice until it opens */
  const halls = Object.values(HUNT_GROUNDS).filter((g) => rows.some((r) => r.hunt === g.hunt) && g.pockets.some((p) => p.forParty)).map((g) => g.hunt);
  ok('G2', halls.length > 0 && halls.every((h) => (rows.find((r) => r.hunt === h) || {}).groupFit === 'party'), 'a ground with a party-only hall is not a party ground to the advice: ' + halls.join(', '));
  const solo15 = HL.recommendedHunt(15, 1, rows);
  ok('G2', !!solo15 && HL.fitsGroup(solo15, 1) && !halls.includes(solo15.hunt), 'a lone Level-15 hero is recommended ' + (solo15 && solo15.hunt));
  const top = Math.max(...rows.map((r) => r.band[1]));
  for (let lv = 1; lv <= top; lv++) {
    const r = HL.recommendation(lv, 1, rows);
    if (!r.row || !HL.fitsGroup(r.row, 1, lv)) { ok('G2', false, 'a lone Level-' + lv + ' hero is recommended ' + (r.row && r.row.hunt)); break; }
    const inBand = r.row.band[0] <= lv && lv <= r.row.band[1];
    /* G7 (Tyler 2026-11-11): "no good hunt" only when NO ground holds the Level; a ground that does (its row reads "In your range") is named right for it */
    const held = rows.filter((g) => g.band[0] <= lv && lv <= g.band[1]).sort((x, y) => y.band[0] - x.band[0])[0];
    const said = held ? held.name + ': right for Level ' + lv + ', tough monsters · Easier: ' + r.row.name + ' (Levels ' + r.row.band[0] + '–' + r.row.band[1] + ')'
      : 'No good hunt for Level ' + lv + ' yet. Nearest below: ' + r.row.name;
    if (!inBand && !(r.row.band[1] < lv && typeof r.note === 'string' && r.note.startsWith(said))) {
      ok('G2', false, 'a lone Level-' + lv + ' hero is sent to ' + r.row.hunt + ' [' + r.row.band + '] with the note ' + JSON.stringify(r.note)); break;
    }
    if (inBand && r.note !== null) { ok('G2', false, 'a fitting ground still carries a note at Level ' + lv); break; }
  }
  /* the pair's top seat at the party ground's own top, read from the data (the Sewer 5-25 -> 5-19, 12-targets 8.3): 12 and 20 held one
     ground until the re-cut, and now none holds both */
  const hallRow = rows.find((r) => r.hunt === halls[0]), pair = [12, hallRow ? hallRow.band[1] : NaN];
  ok('G2', !!hallRow && hallRow.band[0] <= pair[0] && pair[0] < pair[1], 'the party ground ' + halls[0] + ' does not hold Level 12 under its top: ' + (hallRow && hallRow.band));
  const duo = HL.recommendation(pair, 2, rows);
  ok('G2', !!duo.row && HL.fitsGroup(duo.row, 2) && duo.row.band[0] <= pair[0] && pair[1] <= duo.row.band[1] && duo.note === null, 'a party at Levels ' + pair.join(' and ') + ' is recommended ' + (duo.row && duo.row.hunt));
  /* G4: where a hero alone's advice stands (level-curve reads it), and a pair's first ground is the Sewer. THE WARRENS FITS A LONE HERO FROM ITS
     soloFrom (hunt-grounds.js; the advice reads it, src/shell/hunt-list.js fitsGroup), and that is 45 again (designer ruling 2026-11-19, the board's
     "2026-11-19 Two rulings for v0.2.142": from 36 the lone road reached Level 50 in 123 h against the ruled 168), so no lone Level under it is sent
     there: a lone 44 is held on the Glade with the note. A party's advice was re-measured on 2026-11-18 (G8): a pair from 16 goes to the Glade. */
  const lone = (lv) => HL.recommendation(lv, 1, rows);
  const warrens = rows.find((r) => r.hunt === 'coppercap_warrens') || {};
  const soloAt = warrens.soloFrom;
  ok('G4', Number.isInteger(soloAt) && lone(soloAt - 1).row.hunt === 'mosslight_glade' && lone(soloAt - 1).note === 'Coppercap Warrens: right for Level ' + (soloAt - 1) + ', tough monsters · Easier: Mosslight Glade (Levels 16–31)'
    && !/party|one hero|solo/i.test(lone(soloAt - 1).note || ''), 'a lone Level ' + (soloAt - 1) + ' reads ' + JSON.stringify(Number.isInteger(soloAt) && lone(soloAt - 1).note));
  ok('G4', Number.isInteger(soloAt) && HL.fitsGroup(warrens, 1, soloAt) && !HL.fitsGroup(warrens, 1, soloAt - 1) && !HL.fitsGroup(warrens, 1, null),
    'the Warrens fits a lone hero at ' + [soloAt - 1, soloAt, null].map((lv) => lv + ': ' + HL.fitsGroup(warrens, 1, lv)).join(', ') + ' (from its soloFrom ' + soloAt + ' only)');
  const sentEarly = [];
  for (let lv = 32; lv < 45; lv++) if (lone(lv).row.hunt === 'coppercap_warrens') sentEarly.push(lv);
  ok('G4', sentEarly.length === 0, 'a lone hero under 45 is sent to the Warrens at Levels ' + sentEarly.join(', ') + ' (the ruled pace: alone from 45)');
  const under = soloAt - 2;
  const lostThere = HL.recommendation(under, 1, rows, { minMs: 600000, grounds: { coppercap_warrens: { solo: { xpH: 9000, balanceH: -1250 }, party: null } } });
  const wonThere = HL.recommendation(under, 1, rows, { minMs: 600000, grounds: { coppercap_warrens: { solo: { xpH: 9000, balanceH: 800 }, party: null } } });
  ok('G7', lostThere.note === 'Coppercap Warrens: right for Level ' + under + ', lost 1,250 gp/h solo · Easier: Mosslight Glade (Levels 16–31)'
    && (wonThere.note || '').startsWith('Coppercap Warrens: right for Level ' + under + ', tough monsters · ') && !/no good hunt/i.test(lostThere.note + wonThere.note) && (HL.recommendation(top + 5, 1, rows).note || '').startsWith('No good hunt for Level ' + (top + 5) + ' yet · '),
    'a lone Level ' + under + ' reads ' + JSON.stringify([lostThere.note, wonThere.note]));
  const sewerPair = HL.recommendation([12, 12], 2, rows);
  /* (12-targets 21: a pair's advice is its measured pay, and the Thicket's is the pair's best from 5 to 15) */
  ok('G4', sewerPair.row.hunt === 'meadowbrook_thicket', 'a pair at Level 12 is sent to ' + sewerPair.row.hunt);
  /* G4 THE SEWER FROM 5 (lane/d-party-pace; Tyler 2026-11-18 "Yes, open at 5"): a fresh four or pair at the Thicket's floor is sent below, where a four earns about
     1.6x the same heroes alone in the Thicket; a hero alone at 5 is still sent to the Thicket ("a fresh solo melee should be starting in the thicket", 10-21). */
  for (const [levels, size, want] of [[[5, 5, 5, 5], 4, 'millrace_sewer'], [[5, 5], 2, 'meadowbrook_thicket'], [[7, 6, 5, 5], 4, 'millrace_sewer'], [[5], 1, 'meadowbrook_thicket'], [[4, 4, 4, 4], 4, 'mill_cellar']]) {
    const got = HL.recommendation(levels, size, rows).row.hunt;
    ok('G4', got === want, 'a group of ' + size + ' at ' + levels.join('/') + ' is sent to ' + got + ', wanted ' + want);
  }
  /* G8 A PARTY IS SENT WHERE IT IS MEASURED TO PAY, BY ONE MEASURE (the designer, lane/qa11-design2, 12-targets 21; src/data/ground-pay.js, played again by
     tests/ground-advice.mjs). QA pass 11 A10: a Level 14 to 16 four earned 39,799 XP an hour in the Sewer, 33,588 in Wickstead and 21,227 in the Glade, and
     read three grounds: the list "Recommended" the Sewer, Needs you "Ready for Wickstead", the coach "Next step up: Mosslight Glade" */
  for (const [lv, size, want] of [[16, 4, 'wickstead'], [25, 4, 'mosslight_glade'], [28, 4, 'mosslight_glade'], [20, 2, 'mosslight_glade'], [13, 4, 'meadowbrook_thicket'], [15, 2, 'meadowbrook_thicket'], [19, 4, 'millrace_sewer'], [60, 4, 'muster_barrows']]) {
    const got = HL.recommendation(Array(size).fill(lv), size, rows);
    ok('G8', !!got.row && got.row.hunt === want && got.note === null, 'a group of ' + size + ' at ' + lv + ' is sent to ' + (got.row && got.row.hunt) + (got.note ? ' (' + got.note + ')' : '') + ', wanted ' + want);
  }
  const gladeRow = rows.find((r) => r.hunt === 'mosslight_glade'), wick = rows.find((r) => r.hunt === 'wickstead');
  ok('G8', !!gladeRow && !!wick && rows.every((r) => HL.fitsGroup(r, 4) && HL.fitsGroup(r, 2)) && HL.fitsGroup(gladeRow, 1) && HL.fitsGroup(wick, 1) && !HL.fitsGroup({ ...gladeRow, hunt: 'no_such_ground' }, 4),
    'a party suits every ground measured for one, and no other: ' + rows.filter((r) => !HL.fitsGroup(r, 4)).map((r) => r.hunt).join(', '));
  const GP = await import(pathToFileURL(join(base, 'src/data/ground-pay.js')).href + '?t=' + Math.random());
  const inBand = (lv) => rows.filter((r) => r.band[0] <= lv && lv <= r.band[1] && !(Number.isInteger(r.endsAt) && lv >= r.endsAt));
  const sent = [];
  let pushed = 0, stepped = 0;
  for (const size of [2, 3, 4]) for (let lv = 5; lv <= top; lv++) {
    const at = Array(size).fill(lv), rec = HL.recommendation(at, size, rows).row, most = Math.max(...inBand(lv).map((r) => GP.groundPay(r.hunt, size, lv)));
    if (rec && inBand(lv).length && GP.groundPay(rec.hunt, size, lv) < most - GP.TIE_PM) sent.push(size + ' at ' + lv + ' sent to ' + rec.hunt + ', which pays ' + GP.groundPay(rec.hunt, size, lv) + ' of ' + most);
    /* off every ground they hunt: the summary's Next ground and Needs you's Ready for are one reader, and it never sends them to less pay */
    for (const was of rows) {
      const next = HL.nextGroundFrom(was.hunt, at, size, rows), out = Number.isInteger(was.endsAt) && lv >= was.endsAt;
      if (!next || out) continue;
      pushed++;
      if (GP.groundPay(next.hunt, size, lv) * 1000 < GP.groundPay(was.hunt, size, lv) * GP.MOVE_ON_PM) sent.push(size + ' at ' + lv + ' moved on from ' + was.hunt + ' to ' + next.hunt + ', which pays ' + GP.groundPay(next.hunt, size, lv) + ' of ' + GP.groundPay(was.hunt, size, lv));
    }
    const step = size === 4 ? STEP.nextStepUp(rows, lv, false) : null;
    if (step) { stepped++; const f = step.band[0], best = Math.max(...inBand(f).map((r) => GP.groundPay(r.hunt, 4, f))); if (GP.groundPay(step.hunt, 4, f) < best) sent.push('a four at ' + lv + ' told the next step up is ' + step.hunt + ', ' + GP.groundPay(step.hunt, 4, f) + ' of ' + best + ' at its floor'); }
  }
  ok('G8', !sent.length && pushed > 20 && stepped > 5, (sent.length ? sent.slice(0, 3).join('; ') + ' (' + sent.length + ')' : 'CONTROL: pushed ' + pushed + ', stepped ' + stepped));
  const qa = [14, 15, 16].map((lv) => [HL.nextGroundFrom('millrace_sewer', [lv, lv, lv, lv], 4, rows), (STEP.nextStepUp(rows, lv, false) || {}).hunt]);
  ok('G8', qa.every(([n, s]) => n === null && s !== 'mosslight_glade'), 'the QA four of the Sewer at 14 to 16 is sent to ' + JSON.stringify(qa.map(([n, s]) => [n && n.hunt, s])));
  /* ...and the coach's lines: its Next step up, its Next ground and its Risk card read the same table (played: the card said Meadowbrook Thicket, the list the Sewer) */
  const goal = (lv, inParty) => { const g = STEP.nextGoal({ charLevel: lv, role: 'tank', skillLevel: lv, defenseXp: 90, land: { planted: 0, ready: {} }, inParty, gold: 0, slotCost: 50000, slotsOwned: 4, roster: [0, 1, 2, 3].map((slot) => ({ slot, level: lv, name: 'H' + slot, open: true, hunting: null })),
    visited: new Set(['mill_cellar', 'meadowbrook_thicket', 'millrace_sewer', 'wickstead']), staminaMs: 28800000, refill: null, tally: { held: 1 }, home: null, partyGround: HL.partyGroundFor(lv, 4) }); return g ? [g.text].concat(g.also).join(' | ') : ''; };
  ok('G8', [14, 15].every((lv) => !/Next step up/.test(goal(lv, true)) && /Next ground: Mosslight Glade, Level 20\+/.test(goal(lv, true)) && /Next step up: Mosslight Glade, Level 16/.test(goal(lv, false))), 'the coach tells a four at 14 and 15 ' + JSON.stringify([14, 15].map((lv) => goal(lv, true))) + ' and a hero alone ' + JSON.stringify(goal(14, false)));
  const risk = STEP.HUNT_TUTORIAL.find((r) => r.id === 'risk_pick'), riskSays = (inParty) => (STEP.cardFor(risk, { charLevel: 5, inParty, partyGround: HL.partyGroundFor(5, 4) }) || {}).text;
  ok('G8', riskSays(true) === 'Hunts → The Sewer → Risk' && riskSays(false) === 'Hunts → Meadowbrook Thicket → Risk', 'the Risk card sends a four at 5 to ' + riskSays(true) + ' and a hero alone to ' + riskSays(false));
  ok('G8', (HL.nextGroundFrom('mill_cellar', [5, 5, 5, 5], 4, rows) || {}).hunt === 'millrace_sewer', 'a four out of the Cellar at 5 is sent to ' + JSON.stringify(HL.nextGroundFrom('mill_cellar', [5, 5, 5, 5], 4, rows)));
  /* G5 (first principle, played 11-04): the window opens on the harder ground this hero last hunted and came home from; never on one that killed it, and never on one below the advice. */
  const rec22 = HL.recommendation(22, 1, rows);
  const open = (last) => HL.openingPick(rec22, rows, last).hunt;
  ok('G5', open(null) === 'mosslight_glade', 'no hunt yet opens on ' + open(null));
  ok('G5', open({ huntId: 'coppercap_warrens', endReason: 'left' }) === 'coppercap_warrens', 'a hero home from the Warrens opens on ' + open({ huntId: 'coppercap_warrens', endReason: 'left' }));
  ok('G5', open({ huntId: 'coppercap_warrens', endReason: null }) === 'coppercap_warrens', 'a hero in the Warrens opens on ' + open({ huntId: 'coppercap_warrens', endReason: null }));
  ok('G5', open({ huntId: 'coppercap_warrens', endReason: 'died' }) === 'mosslight_glade', 'a hero the Warrens killed opens on ' + open({ huntId: 'coppercap_warrens', endReason: 'died' }));
  ok('G5', open({ huntId: 'wickstead', endReason: 'left' }) === 'mosslight_glade', 'a hero who has outgrown its last ground opens on ' + open({ huntId: 'wickstead', endReason: 'left' }));
  /* G6: the list's two tags, on the advice and the ground above it; a note means the advice's band doesn't hold, so no Fits. */
  /* the lines below are the BASE world's advice (the literal anchor); a ground pack (src/data/grounds) is read without, so a new
     ground above the top can't turn "nothing above" red outside its lane (lane/b-ground-pack phase 2) */
  const { GROUND_PACKS } = await import(pathToFileURL(join(base, 'src/data/grounds/index.js')).href + '?t=' + Math.random());
  const packIds = new Set(GROUND_PACKS.map((p) => p.id));
  const baseRows = rows.filter((r) => !packIds.has(r.hunt));
  const tagged = (lv) => { const rec = HL.recommendation(lv, 1, baseRows), step = STEP.nextStepUp(baseRows, lv, true); return baseRows.filter((r) => HL.adviceTag(r, rec, step, false)).map((r) => r.hunt + ':' + HL.adviceTag(r, rec, step, false)).join(); };
  ok('G6', tagged(1) === 'mill_cellar:Recommended', 'Level 1 reads ' + tagged(1));
  ok('G6', tagged(11) === 'wickstead:Recommended,mosslight_glade:Next step up', 'Level 11 reads ' + tagged(11));
  ok('G6', tagged(17) === 'mosslight_glade:Recommended,coppercap_warrens:Next step up', 'Level 17 reads ' + tagged(17));
  ok('G6', tagged(16) === 'mosslight_glade:Recommended', 'Level 16 (16 under the Warrens) reads ' + tagged(16));
  ok('G6', tagged(35) === '', 'Level 35 alone, with a note and nothing above, reads ' + tagged(35));
  /* G6 A PARTY READS THE LEVEL TAG, NEVER A PARTY CLAIM (lane/d-party-pace, the full-game sweep's A1: "Recommended for the party" sat on the Mill Cellar,
     where the Party window says a four earns 60% under solo). Four friends at Level 1 and at 11 read what a hero alone reads. */
  const partyTagged = (lv) => { const rec = HL.recommendation([lv, lv, lv, lv], 4, baseRows), step = STEP.nextStepUp(baseRows, lv, true); return baseRows.filter((r) => HL.adviceTag(r, rec, step, true)).map((r) => r.hunt + ':' + HL.adviceTag(r, rec, step, true)).join(); };
  ok('G6', partyTagged(1) === 'mill_cellar:Recommended', 'four friends at Level 1 read ' + partyTagged(1));
  ok('G6', !/party/i.test(partyTagged(1) + partyTagged(11) + partyTagged(17)), 'a party\'s tags claim a party ground: ' + [partyTagged(1), partyTagged(11), partyTagged(17)].join(' | '));
  const war = rows.find((r) => r.hunt === 'coppercap_warrens');
  ok('G2', !!war && HL.heroWords(war) === 'Players: 1 to 4', 'the Warrens card reads ' + JSON.stringify(war && HL.heroWords(war)));
  ok('G2', rows.every((r) => !/party|one hero|solo/i.test(HL.heroWords(r))), 'a ground is labelled solo or party: ' + rows.map((r) => HL.heroWords(r)).join(' | '));
  const solo = rows.find((r) => r.groupFit !== 'party' && r.heroes > 1);
  ok('G2', !!solo && /^Players: 1 to \d$/.test(HL.heroWords(solo)), 'a solo/both ground lost its offer: ' + (solo && HL.heroWords(solo)));
  /* G3 (panel 2026-11-01): the words say what the server allows. It walks in PARTY.maxSize on every ground (hr_hunt_party_start has no
     per-ground size), so no ground may name fewer: the Thicket read "up to 1 more" (now "Players: 1 to N") over its two start tiles, and 3 and 4 walked in. */
  const most = (await import(pathToFileURL(join(base, 'src/data/party.js')).href + '?t=' + Math.random())).PARTY.maxSize;
  for (const r of rows) {
    const said = HL.heroWords(r);
    const named = Number((/^Players: 1 to (\d+)$/.exec(said) || [])[1]);
    ok('G3', named === most, r.hunt + ' reads ' + JSON.stringify(said) + ', and the server walks in ' + most);
  }
  /* THE FIXTURE GROUND: since the Thicket gained four seats (Tyler 2026-11-02) no live ground has fewer start tiles than the party, so the rows above can't tell the party
     from the tiles. A copy of src with the Thicket cut back to the two tiles it had: it must still name the server's party. */
  const two = mkdtempSync(join(tmpdir(), 'hunt-floor-g3-'));
  try {
    cpSync(join(base, 'src'), join(two, 'src'), { recursive: true });
    const grounds = join(two, 'src/data/hunt-grounds.js');
    const FOUR_TILES = 'start: Object.freeze([[1, 19], [1, 18], [2, 19], [1, 20]]),';
    const text = readFileSync(grounds, 'utf8').replace(/\r\n/g, '\n');
    ok('G3', text.includes(FOUR_TILES), 'CONTROL: the Thicket\'s four start tiles moved, so the fixture ground was not built');
    writeFileSync(grounds, text.replace(FOUR_TILES, 'start: Object.freeze([[1, 19], [1, 18]]),'));
    const HL2 = await import(pathToFileURL(join(two, 'src/shell/hunt-list.js')).href + '?t=' + Math.random());
    const thin = HL2.huntRows().find((r) => r.hunt === 'meadowbrook_thicket');
    ok('G3', !!thin && thin.heroes === most, 'a ground of two start tiles names ' + (thin && thin.heroes) + ' heroes, and the server walks in ' + most);
  } finally { rmSync(two, { recursive: true, force: true }); }
  /* The leader's warning (2027-02-18-party-truth.sql): only the OTHER seats under the floor. */
  const glade = { band: [16, 31] };
  const seats = { me: 0, seats: [{ seat: 0, name: 'Wren', level: 5 }, { seat: 1, name: 'Sorrel', level: 9 }, { seat: 2, name: 'Bram', level: 20 }, { seat: 3, name: 'Null', level: null }] };
  const low = HL.seatsUnder(glade, seats);
  ok('G3', low.under.map((s) => s.name).join() === 'Sorrel', 'seatsUnder reads ' + JSON.stringify(low));
  ok('G3', HL.underWords(glade, low.under) === 'Under Level 16 (death risk): Sorrel (9)' && HL.underWords(glade, []) === '', 'the warning reads ' + HL.underWords(glade, low.under));
  /* QA pass 9 F6: a party on Careful or Steady ("No deaths") is never warned of one; on Bold, or with no stance known, it is. And the member's notice,
     which carries no Risk, claims none */
  const safely = ['careful', 'steady'].map((k) => HL.underWords(glade, low.under, k));
  ok('G3', safely.every((w) => w === 'Under Level 16: Sorrel (9)') && /death risk/.test(HL.underWords(glade, low.under, 'bold')), 'the warning reads ' + JSON.stringify(safely) + ' on a safe stance, ' + HL.underWords(glade, low.under, 'bold') + ' on Bold');
  const PW = await import(pathToFileURL(join(base, 'src/data/party-words.js')).href + '?t=' + Math.random());
  const told = PW.noticeWords({ kind: 'ground_warn', who: 'Wren', hunt: 'x' }, { name: 'Sorrel', ground: 'Mosslight Glade' });
  ok('G3', told === 'Wren picked Mosslight Glade, above Sorrel’s Level', 'the member is told ' + JSON.stringify(told));
  /* THE RISK IN IT (12-targets 12; 1112-party-notice-risk.sql): where the notice carries one its name is said, and Bold alone says Death; none, an unknown
     one or one on another kind of notice reads as none. And the leader's ask covers the Risk it was asked on (tests/party-ui.mjs plays it). */
  /* a boss room the leader opens on the one Risk that can kill (BR-1, 12-targets 15.2 part 6): the boss and the Risk, never a Level */
  const RH = await import(pathToFileURL(join(base, 'src/data/boss-halls.js')).href);
  const inRoom = (hunt, risk) => PW.noticeWords({ kind: 'ground_warn', who: 'Wren', hunt, risk }, { name: 'Sorrel', ground: 'x', room: RH.roomOfHunt(hunt) });
  ok('G3', inRoom('millrace_sewer_called', 'bold') === 'Wren calls out the Rat King on Bold · Death risk' && inRoom('krells_hold_hall', 'bold') === 'Wren opens Lord Krell’s hall on Bold · Death risk',
    'a room on Bold reads ' + JSON.stringify([inRoom('millrace_sewer_called', 'bold'), inRoom('krells_hold_hall', 'bold')]));
  ok('G3', inRoom('millrace_sewer_called', 'steady') === 'Wren calls out the Rat King on Steady' && RH.roomOfHunt('mosslight_glade') === null, 'a room on Steady reads ' + inRoom('millrace_sewer_called', 'steady'));
  const onRisk = (risk, kind = 'ground_warn') => PW.noticeWords({ kind, who: 'Wren', hunt: 'x', risk }, { name: 'Sorrel', ground: 'Mosslight Glade' });
  ok('G3', onRisk('careful') === 'Wren picked Mosslight Glade on Careful, above Sorrel’s Level' && onRisk('steady') === 'Wren picked Mosslight Glade on Steady, above Sorrel’s Level',
    'on a safe Risk the member is told ' + JSON.stringify([onRisk('careful'), onRisk('steady')]));
  ok('G3', onRisk('bold') === 'Wren picked Mosslight Glade on Bold, above Sorrel’s Level · Death risk', 'on Bold the member is told ' + JSON.stringify(onRisk('bold')));
  ok('G3', [null, undefined, 'no_such_stance', 'toString', 7].every((r) => onRisk(r) === told) && onRisk('bold', 'left') === 'Wren left the party',
    'with no Risk it knows the member is told ' + JSON.stringify([null, 'no_such_stance', 'toString'].map((r) => onRisk(r))) + ', a leave ' + JSON.stringify(onRisk('bold', 'left')));
  /* QA pass 9 F8: no Level XP held, none to lose ("Death: about −0 Level XP") */
  ok('W1', /\nDeath: No Level XP to lose$/.test(HL.rangeWords(glade, 1, 0, 'bold', 0)) && /\nDeath: No Level XP to lose$/.test(HL.rangeWords(glade, 1, 500, 'bold', 0)) && /\nDeath: about −[1-9]/.test(HL.rangeWords(glade, 5, 0, 'bold', 5000)),
    'a hero at the foot of Level 1 reads ' + JSON.stringify(HL.rangeWords(glade, 1, 0, 'bold', 0)));
  /* QA pass 6: the page's line lists EVERY hero under the floor, the leader too (a Level 5 leader was left off) */
  const all = HL.seatsUnder(glade, seats, 5);
  ok('G3', all.under.map((s) => s.name).join() === 'Wren,Sorrel', 'the page lists the leader too: ' + JSON.stringify(all));
  ok('G3', /seatsUnder\(r, party, level\)/.test(read('src/shell/windows/hunts.js')), 'the page passes this hero Level');
  /* The Hunts window is the list (hunts.js) and the picked ground's page (hunt-detail.js, master-detail 2026-10-22). */
  const win = read('src/shell/windows/hunts.js') + read('src/shell/windows/hunt-detail.js');
  /* G9 AN OUTGROWN GROUND IS NEVER OFFERED (blind playthrough 2026-11-19, P1, played: a Level 5 leader with a Level 1 friend saw the Mill Cellar
     "Outgrown · Recommended" with Enter with party on, and the refusal said "Wren is not ready"; the door refuses the leader `outgrown`). By the
     server's Levels: the advice skips a ground the top Level has outgrown, Enter is off saying who outgrew it, and the server's seat refusal is said
     as outgrown, naming the hero and the ground. A floor is still only a warning (W2): this is the door's exit, not the floor. */
  {
    const cellar = rows.find((r) => r.hunt === 'mill_cellar');
    const duo = { me: 0, seats: [{ seat: 0, name: 'Wren', level: 5 }, { seat: 1, name: 'Pip', level: 1 }] };
    const rec = HL.recommendation(HL.adviceLevels(5, duo), 2, rows);
    ok('G9', !!rec.row && rec.row.hunt !== 'mill_cellar' && rec.row.band[0] <= 5, 'a Level 5 and a Level 1 are advised ' + (rec.row && rec.row.hunt) + ', the ground the leader has outgrown');
    ok('G9', HL.recommendation([4, 1], 2, rows).row.hunt === 'mill_cellar', 'CONTROL: a party under the exit is still advised the Cellar: ' + HL.recommendation([4, 1], 2, rows).row.hunt);
    const has = typeof HL.seatsOutgrown === 'function' && typeof HL.outgrownWords === 'function';
    ok('G9', has, 'hunt-list.js reads no seat that has outgrown a ground (seatsOutgrown, outgrownWords)');
    const grown = has ? HL.seatsOutgrown(cellar, duo, 5) : [];
    if (has) ok('G9', grown.map((s) => s.name).join() === 'Wren' && HL.outgrownWords(cellar, grown, duo) === 'Ground outgrown at Level 5: Wren, Level 5',
      'Enter\'s off line reads ' + JSON.stringify(HL.outgrownWords(cellar, grown, duo)));
    if (has) ok('G9', HL.outgrownWords(cellar, HL.seatsOutgrown(cellar, null, 5), null) === 'Outgrown at Level 5 · Pick a harder ground' && HL.seatsOutgrown(cellar, null, 4).length === 0
      && HL.seatsOutgrown(rows.find((r) => r.hunt === 'meadowbrook_thicket'), duo, 5).length === 0, 'alone, or a ground with no exit, reads wrong');
    ok('G9', win.includes('const off = now ? \'\' : enterOffWords(party, rejoin, r.hunt) || job || outgrownWords(r, grown, party);') && win.includes('if (off) prop(enter, \'disabled\', true);'),
      'the Hunts window does not turn Enter off for an outgrown seat');
    const IW = await import(pathToFileURL(join(base, 'src/shell/intent-words.js')).href + '?t=' + Math.random());
    const said = IW.refusalText({ ok: false, error: 'not_ready', seats: [{ seat: 0, name: 'Wren', error: 'outgrown', hunt: 'mill_cellar' }] });
    ok('G9', said === 'Nobody went in. Wren has outgrown Mill Cellar.', 'the server\'s outgrown seat reads ' + JSON.stringify(said));
  }
  /* the party's Levels: each seat's, this hero's own at the server's Level (hunt-list.js adviceLevels, which the summary's Next ground reads too) */
  ok('G2', JSON.stringify(HL.adviceLevels(7, { me: 0, seats: [{ seat: 0, level: 3 }, { seat: 1, level: 12 }] })) === '[7,12]' && HL.adviceLevels(7, null) === 7,
    'the advice\'s Levels are not every seat\'s: ' + JSON.stringify(HL.adviceLevels(7, { me: 0, seats: [{ seat: 0, level: 3 }, { seat: 1, level: 12 }] })));
  ok('G2', win.includes('recommendation(adviceLevels(level, party), size, list, bests)')
    && win.includes('<p class="hs-note hw-hunts-reco" hidden></p>') && win.includes('text(reco, advice);'), 'the Hunts window does not recommend by the party\'s levels or never says the note');
  ok('W2', win.includes("text(det.querySelector('.hw-hunt-warn'), [rangeWords(r, level, blessed ? blessed.permille : 0, risk, levelXpOf(cs)), underWords(r, under, risk), shareWords(r, party, level), boldFloorWords(r, risk, party, level)].filter(Boolean).join('\\n'));") && win.includes('<p class="hw-hunt-warn"></p>')
    && win.includes("text(det.querySelector('.hw-hd-who'), heroWords(r));"),
    'the Hunts line does not draw rangeWords');
  ok('W2', !/prop\([^)]*'disabled'[^)]*(short|rangeWords)/.test(win), 'Enter must never be disabled by the level warning');
  /* ...and every confirm spoken on a message line is that ask, never a flag kept beside it (the sweep: the summary's Hunt again and its bill, the two-hands
     equip, the outfit bundle's strip) */
  for (const f of ['src/shell/windows/hunts.js', 'src/shell/windows/hunt-summary.js', 'src/shell/carry-on.js', 'src/shell/windows/inventory/actions.js']) {
    const s9 = read(f);
    ok('W2', s9.includes('askStands(') && s9.includes('dropAsk(') && !/\bsc\.(?:warned|billed|handsArm)\b/.test(s9), f + ' keeps a spoken confirm as a flag beside its words');
  }
  /* THE ONE ASK (QA pass 9 F1, P1: a leader alone under the floor armed a key the page never looked for, so the button stayed "Enter with party" over an armed
     confirm; the window closed, the note went, the flag stayed, and one press walked it in). One function says what Enter asks, for the press and the page, and
     the ask stands only while its own words are the line's (src/shell/armed-ask.js). tests/party-ui.mjs UI-ASK plays it. */
  const HW = await import(pathToFileURL(join(base, 'src/shell/go-ask.js')).href + '?t=' + Math.random());
  const AA = await import(pathToFileURL(join(base, 'src/shell/armed-ask.js')).href + '?t=' + Math.random());
  const g16 = { hunt: 'mosslight_glade', band: [16, 31] };
  const asks = (o) => HW.enterAskOf(Object.assign({ r: g16, party: null, level: 10, risk: 'bold', free: [], rejoining: false }, o));
  const lead = (others) => ({ me: 0, isLeader: true, seats: [{ seat: 0, name: 'Wenna', level: 10 }, ...others] });
  ok('W2', !!asks({}) && asks({}).tell === false && asks({ level: 16 }) === null, 'a hero alone under the floor is asked ' + JSON.stringify(asks({})) + ', at it ' + JSON.stringify(asks({ level: 16 })));
  ok('W2', !!asks({ party: lead([]) }) && asks({ party: lead([]) }).tell === false, 'a leader alone under the floor walks in unasked: ' + JSON.stringify(asks({ party: lead([]) })));
  const two1 = asks({ party: lead([{ seat: 1, name: 'Tobin', level: 5 }]) }), two2 = asks({ party: lead([{ seat: 1, name: 'Tobin', level: 5 }, { seat: 2, name: 'Oren', level: 6 }]) });
  ok('W2', !!two1 && two1.tell === true && two2.key !== two1.key && /^Under Level 16 \(death risk\): Wenna \(10\), Tobin \(5\) · Party warned/.test(two1.words), 'a leader\'s other seat under the floor is asked ' + JSON.stringify([two1, two2]));
  /* a leader who changes the Risk after asking has told nobody of the new one: every Risk is its own ask, the same one the same (12-targets 12), and the end
     card's Hunt again (goAskOf) reads the server's the same way */
  {
    const perRisk = (risk) => asks({ party: lead([{ seat: 1, name: 'Tobin', level: 5 }]), risk }).key;
    const keys = ['bold', 'steady', 'careful', null].map(perRisk);
    ok('W2', new Set(keys).size === 4 && perRisk('bold') === keys[0], 'the leader\'s ask reads one key on two Risks: ' + JSON.stringify(keys));
    const card = (risk) => HW.goAskOf({ read: (k) => (k === 'danger' ? { risk, held: {}, playing: null } : k === 'level' ? { xp: 0, level: 10, into: 0, need: 100 } : undefined) },
      'mosslight_glade', { party: lead([{ seat: 1, name: 'Tobin', level: 5 }]) });
    ok('W2', !!card('bold') && card('bold').tell === true && card('bold').key !== card('steady').key && card('bold').key === card('bold').key,
      'the end card\'s Hunt again asks ' + JSON.stringify([card('bold'), card('steady')]));
  }
  ok('W2', asks({ party: Object.assign(lead([]), { isLeader: false, me: 1 }) }) === null && asks({ party: Object.assign(lead([]), { isLeader: false, me: 1 }), rejoining: true }) !== null, 'a member\'s Enter (the leader\'s) or its Rejoin asks wrong');
  ok('W2', /:alone$/.test((asks({ level: 20, free: [{ slot: 1, name: 'Kett' }] }) || {}).key || '') && asks({ level: 20, free: [{ slot: 1, name: 'Kett' }], rejoining: true }) === null, 'a hero leaving its own in town is asked ' + JSON.stringify(asks({ level: 20, free: [{ slot: 1, name: 'Kett' }] })));
  ok('W2', win.includes('if (ask && !askStands(sc, ask.key)) {') && win.includes('const armed = !!ask && askStands(sc, ask.key);') && win.includes("text(enter, armed ? t('controls.enter_anyway') :"), 'the press and the page do not read the one ask');
  {
    const sc = { msg: '' };
    AA.armAsk(sc, 'k', 'Press Enter anyway to go');
    ok('W2', AA.askStands(sc, 'k') && !AA.askStands(sc, 'other'), 'CONTROL: an ask just made does not stand');
    sc.msg = '';
    ok('W2', !AA.askStands(sc, 'k'), 'an ask whose words left the screen still counts as given');
    AA.armAsk(sc, 'k', 'words', 'pick:a'); sc.msgAt = 'pick:b';
    ok('W2', !AA.askStands(sc, 'k'), 'an ask on another line still counts as given here');
    AA.armAsk(sc, 'k', 'words'); sc.msg = 'newer'; AA.dropAsk(sc);
    ok('W2', sc.msg === 'newer' && sc.asked === null, 'dropping an ask took a newer line with it');
  }
  /* AN ASK THAT TELLS THE PARTY STANDS ONLY ONCE IT WAS TOLD (armed-ask.js armTold): a refused or a lost telling arms nothing, its own line stays, and the next
     press asks again; and every press that tells the party answers through it (the sweep: Enter and the end card's Hunt again; Set as next hunt tells nobody),
     the boss panels' press (room-risk.js warnFirst, BR-1) by opening its drawn confirm only once the party was told (confirm-press CP-ROOM plays it) */
  {
    const told1 = { msg: 'Under Level 16 · Party warned', asked: null }, no = { msg: 'Party not warned · Too many changes, try again in a minute', asked: null }, lost = { msg: 'x', asked: null };
    AA.armTold(told1, { key: 'k' }, { ok: true }, told1, () => {}); AA.armTold(no, { key: 'k' }, { ok: false, error: 'rate_limited' }); AA.armTold(lost, { key: 'k' }, undefined);
    ok('W2', AA.askStands(told1, 'k') && !AA.askStands(no, 'k') && no.msg.startsWith('Party not warned') && !AA.askUp(no) && !AA.askUp(lost), 'a telling that did not land still asked: ' + JSON.stringify([told1, no, lost]));
    let tells = 0;
    for (const f of readdirSync(join(base, 'src/shell'), { recursive: true }).map((n) => 'src/shell/' + String(n).replace(/\\/g, '/')).filter((n) => n.endsWith('.js'))) {
      const s8 = read(f);
      tells += (s8.match(/=> warnPartyGround\(/g) || []).length;
      ok('W2', (s8.match(/=> warnPartyGround\(/g) || []).length === (s8.match(/=> warnPartyGround\(ctx\.account, cs, hunt\), t\('hunts\.telling'\), \(\) => ask\.words, cs\)\.then\(\(r\) => \{ armTold\(sc, ask, r, cs, \(\) => dropPartyPick\(ctx\.account, cs\)\); repaint\(\); \}\);/g) || []).length
        + (s8.match(/=> warnPartyGround\(ctx\.account, ctx\.character, room\), t\('hunts\.telling'\), \(\) => t\('hunts\.room_warned'\), ctx\.character\)\s*\.then\(\(r\) => \{ if \(r && r\.ok\) \{ toldDrawn\(sc, ctx\.character, \(\) => !!sc\.warned, \(\) => dropPartyPick\(ctx\.account, ctx\.character\)\); open\(\); \} else repaint\(\); \}\);/g) || []).length,
        f + ' tells the party and arms its ask whatever the answer, or never takes it back');
    }
    ok('W2', tells === 3, 'CONTROL: ' + tells + ' presses tell the party, want Enter, Hunt again and a boss panel');
    /* WHAT IT TOLD ENDS WITH IT (1115-far-pick-taken-back.sql): the ask over by any way out, for TOLD_BACK_MS, takes it back, once; never while it stands, over a press
       in flight, over a refused telling, or over a newer telling of the same leader's from any window */
    const S = AA.TOLD_BACK_MS, T0 = 1e6;
    const scratch = (win) => AA.holdAsks(win, { msg: 'Party warned', asked: null, pending: false }, {});
    const tellIt = (sc, cs, key = 'k', r = { ok: true }) => { const n = { back: 0 }; sc.msg = 'Party warned'; AA.armTold(sc, { key }, r, cs, () => { n.back++; }); return n; };
    for (const [how, over] of [['another line', (sc) => { sc.msg = 'newer'; }], ['a closed window', () => AA.leaveAsks('wA')], ['the press that answered', (sc) => AA.asksFirst(sc, { key: 'k' })], ['another pick', (sc) => AA.dropAsk(sc)]]) {
      const sc = scratch('wA'), n = tellIt(sc, {});
      AA.ageAsks(T0); AA.ageAsks(T0 + S);
      ok('W2', n.back === 0, 'CONTROL: the telling of an ask that stands was taken back (' + how + ')');
      over(sc);
      AA.ageAsks(T0 + S + 1); AA.ageAsks(T0 + 2 * S - 1);
      ok('W2', n.back === 0, how + ' took the telling back at once: a changed Risk would spend two party verbs');
      sc.pending = true; AA.ageAsks(T0 + 3 * S); sc.pending = false;
      ok('W2', n.back === 0, how + ': a press in flight took the telling back');
      AA.ageAsks(T0 + 4 * S); AA.ageAsks(T0 + 9 * S);
      ok('W2', n.back === 1, how + ' took the telling back ' + n.back + ' times, want once');
    }
    { const sc = scratch('wB'), n = tellIt(sc, {}); AA.ageAsks(T0); AA.ageAsks(T0 + AA.ASK_STANDS_MS); AA.ageAsks(T0 + AA.ASK_STANDS_MS + S); ok('W2', n.back === 1, 'an ask that aged out left its telling up (' + n.back + ')'); }
    { const sc = scratch('wC'), n = tellIt(sc, {}, 'k', { ok: false }); AA.ageAsks(T0); AA.ageAsks(T0 + 9 * S); ok('W2', n.back === 0 && !sc.told, 'a telling that did not land was taken back'); }
    { const cs = {}, a = scratch('wD'), b = scratch('wE'), old = tellIt(a, cs), now = tellIt(b, cs, 'k2'); AA.dropAsk(a); AA.ageAsks(T0); AA.ageAsks(T0 + 2 * S);
      ok('W2', old.back === 0 && now.back === 0, 'an older window\'s telling took the newer one back');
      AA.dropAsk(b); AA.ageAsks(T0 + 3 * S); AA.ageAsks(T0 + 5 * S); ok('W2', now.back === 1, 'CONTROL: the newest telling was never taken back'); }
    { const cs = {}, sc = scratch('wF'), first = tellIt(sc, cs); AA.dropAsk(sc); AA.ageAsks(T0); const again = tellIt(sc, cs, 'k2'); AA.ageAsks(T0 + S); AA.ageAsks(T0 + 3 * S);
      ok('W2', first.back === 0 && again.back === 0, 'a pick told again inside the wait took one back'); }
    /* ...and what is sent: the verb's own three arguments with no ground, by a leader whose party is not on a hunt, and never a thrown press */
    const PI = await import(pathToFileURL(join(base, 'src/session/party-intents.js')).href + '?t=' + Math.random());
    const sentBy = async (party, rpc) => {
      const calls = [];
      const srv = { rpc: async (n, a) => { calls.push([n, a]); if (rpc) throw rpc; return { ok: true, body: { ok: true } }; } };
      const seat = (n, hunting) => ({ seat: n, name: 'N' + n, hunting, level: 5, leader: n === 0 });
      const sec = party && { id: '22222222-0000-4000-8000-000000000001', hunt: null, self_seat: party.me, leader_seat: party.lead, members: [seat(0, false), seat(1, party.hunting)] };
      await PI.dropPartyPick({ server: srv }, { slot: 3, status: 'ready', read: (k) => (k === 'party' ? sec : null) });
      return calls;
    };
    const lead = await sentBy({ me: 0, lead: 0, hunting: false });
    ok('W2', lead.length === 1 && lead[0][0] === 'hr_hunt_party_warn' && Object.keys(lead[0][1]).sort().join() === 'p_hunt,p_idem,p_slot' && lead[0][1].p_hunt === null && lead[0][1].p_slot === 3 && /^[0-9a-f-]{36}$/.test(lead[0][1].p_idem),
      'a dropped pick sends ' + JSON.stringify(lead));
    ok('W2', !(await sentBy({ me: 1, lead: 0, hunting: false })).length, 'a member sends a dropped pick');
    ok('W2', !(await sentBy({ me: 0, lead: 0, hunting: true })).length, 'a hunt that began is taken back');
    ok('W2', !(await sentBy(null)).length, 'a hero in no party sends a dropped pick');
    ok('W2', await sentBy({ me: 0, lead: 0, hunting: false }, new Error('network')).then((c) => c.length === 1, () => false), 'a lost drop threw, or was not sent');
  }
  ok('W2', /res && res\.belowRange && row \? '\. ' \+ aboveWords\(row, levelOf\(cs\), riskOn\(cs, hunt\)\)/.test(win), 'a below_range enter does not repeat the warning');
  const cs = read('src/session/character-session.js');
  ok('W3', cs.includes('ans.body.ok === true && ans.body.below_range === true) { await this.load(); return { ok: true, belowRange: true }; }'), 'CharacterSession drops the server\'s below_range');

  const blow = read('src/core/hunt/damage.js') + read('src/core/combat.js');
  ok('S2', !/heroLv|underFloor/.test(blow), 'the fight reads a hero Level against the floor');
  ok('S2', !/underFloorPm|underFloorAtkPm/.test(read('src/data/hunt-grounds.js') + read('src/data/hunt-tuning.js')), 'a level gap row is back in the data');
  const gate = read('supabase/migrations/2027-02-24-risk-no-level-block.sql');
  const body = gate.slice(gate.indexOf('create or replace function public.hr_hunt_gate'), gate.indexOf('revoke execute on function public.hr_hunt_gate'));
  ok('S1', body.length > 100 && !/band_min|combat_level|hr_level_of|below_range_refuse/.test(body) && /'unknown_activity'/.test(body) && /spawn_gate/.test(body),
    'the newest hr_hunt_gate compares a Level with the floor, or lost its other two refusals');
  const pi = read('supabase/migrations/2026-10-25-party-invites.sql');
  ok('S1', pi.includes("'below_range', public.hr_hunt_below_range(v_uid, p_slot, p_hunt)") && pi.includes("'below_range', coalesce((v_r->>'below_range')::boolean, false)"),
    'hr_hunt_enter_for / hr_hunt_enter do not answer below_range');
  return red;
}

/* CONTROLS: plants that must leave every arm GREEN, so the mutant built on them is caught for its own slip. */
const CONTROLS = [
  ['two grounds that pay the same are one pay (a tie of one permille)', 'src/data/ground-pay.js', 'wickstead: row([[8, 660], [13, 750], [18, 740]], [[8, 840], [13, 960], [18, 980]]),', 'wickstead: row([[8, 660], [13, 750], [18, 740]], [[8, 840], [13, 960], [18, 979]]),'],
];
const MUTANTS = [
  ['the death line shows on a safe stance (F4)', 'src/shell/hunt-list.js', "safe ? '' : die]", 'die]'],
  /* G9 (blind playthrough 2026-11-19, P1): an outgrown ground offered to a party with Enter on, its refusal blaming the wrong reason */
  ['the advice keeps a ground the leader has outgrown', 'src/shell/hunt-list.js', 'rows = top === null ? rows : rows.filter(', 'rows = true ? rows : rows.filter('],
  ['Enter stays on for an outgrown seat', 'src/shell/windows/hunts.js', 'enterOffWords(party, rejoin, r.hunt) || job || outgrownWords(r, grown, party);', "enterOffWords(party, rejoin, r.hunt) || job || '';"],
  ['an outgrown seat reads "is not ready"', 'src/shell/intent-words.js', ": x.error === 'outgrown'\n", ": x.error === 'never'\n"],
  ['the leader is left out of who outgrew it', 'src/shell/hunt-list.js', 'level: s.seat === party.me ? level : s.level, me:', 'level: s.seat === party.me ? null : s.level, me:'],
  ['the recommendation ignores the group', 'src/shell/hunt-list.js', 'const fit = rows.filter((r) => fitsGroup(r, partySize, lo));', 'const fit = rows;'],
  ['a lone hero is never sent to a party ground past its soloFrom (the Glade to 44 again)', 'src/shell/hunt-list.js',
    "  if (n < 2) return r.groupFit !== 'party' || (Number.isInteger(r.soloFrom) && Number.isInteger(level) && level >= r.soloFrom);", "  if (n < 2) return r.groupFit !== 'party';"],
  ['the window forgets the harder ground the hero chose', 'src/shell/hunt-list.js', 'return was && advised && was.band[0] > advised.band[0] ? was : advised;', 'return advised;'],
  ['the window re-opens on the ground that killed the hero', 'src/shell/hunt-list.js', "const was = last && last.endReason !== 'died' ? list.find((r) => r.hunt === last.huntId) : null;", 'const was = last ? list.find((r) => r.hunt === last.huntId) : null;'],
  ['a hall built for a party leaves its ground solo (the Sewer)', 'src/shell/hunt-list.js', "groupFit: g.pockets.some((p) => p.forParty) ? 'party' : g.groupFit,", 'groupFit: g.groupFit,'],
  ['the gap falls back to a party ground in band', 'src/shell/hunt-list.js', "    return { row: below, note: [t(key,", "    return { row: inBand, note: [t(key,"],
  ['the gap is not said', 'src/shell/hunt-list.js', "    if (!inBand) return { row: below, note: [t('hunts.no_ground',", "    if (!inBand) return { row: below, note: null && [t('hunts.no_ground',"],
  ['"no good hunt" over a ground in range again (Tyler 2026-11-11)', 'src/shell/hunt-list.js', "    if (!inBand) return { row: below,", "    if (inBand || !inBand) return { row: below,"],
  ['the server\'s loss alone is not said', 'src/shell/hunt-list.js', "const key = lost ? 'hunts.right_but_lost' :", "const key = lost && false ? 'hunts.right_but_lost' :"],
  ['a party is recommended by its own hero\'s level', 'src/shell/windows/hunts.js', 'recommendation(adviceLevels(level, party), size, list, bests)', 'recommendation(level, size, list, bests)'],
  ['a ground says who it is for again (Tyler 2026-11-08: no ground is solo or party)', 'src/shell/hunt-list.js', "  return r.heroes > 1 ? t('hunts.heroes_up_to', { max: r.heroes }) : t('hunts.heroes_one');", "  return r.band[0] >= 32 ? t('hunts.heroes_one') : r.heroes > 1 ? t('hunts.heroes_up_to', { max: r.heroes }) : t('hunts.heroes_one');"],
  ['the warning words are dropped', 'src/shell/hunt-list.js', "  if (!Number.isInteger(level) || level >= r.band[0]) return null;\n  const gap", "  return null;\n  const gap"],
  ['the note sends a lone hero to bring a party again', 'src/data/text/hunts.js', "right_but_tough: '{ground}: right for {levels}, tough monsters',", "right_but_tough: '{ground}: right for {levels}, bring a party',"],
  /* "the Warrens forgets its solo break-even" retired with the words it guarded (Tyler 2026-11-08: no ground is solo or party; the card no longer
     says "alone it pays from Level 45"). soloFrom is the advice's again since 2026-11-19 (the soloFrom mutant above): no card word, a lone hero sent there from it. */
  ['far under reads as near (the words never lean harder)', 'src/shell/hunt-list.js', "(gap >= FAR_UNDER_LEVELS ? FAR_WORDS : ABOVE_LEVEL_WORDS)", 'ABOVE_LEVEL_WORDS'],
  ['a safe stance reads the risk of Bold (QA9 far)', 'src/shell/hunt-list.js', 'if (safeRisk(risk)) return t(gap', 'if (false) return t(gap'],
  ['a safe stance far under reads as near', 'src/shell/hunt-list.js', "if (!far) return t('hunts.above_level_safe');", "return t('hunts.above_level_safe');"],
  ['the words forget what dying costs', 'src/shell/hunt-list.js', ",\n    safe ? '' : die]", "]"],
  ['the fight reads a hero Level again (S2)', 'src/core/hunt/damage.js', 'swing(inst, sc, u, t, monsterAccuracy(blowRow, t.def), monsterMaxHit(blowRow));', 'swing(inst, sc, u, t, monsterAccuracy(blowRow, t.def), monsterMaxHit(blowRow) + (t.heroLv ? 0 : 0));'],
  ['a gap row comes back in the data (S2)', 'src/data/hunt-tuning.js', '  partyShareRangePm: 667,', '  partyShareRangePm: 667,\n  underFloorAtkPm: 50,'],
  ['the warning claims a penalty again', 'src/data/text/hunts.js', "above_level: 'Higher risk, better loot'", "above_level: 'More XP and better loot, but its monsters hit harder'"],
  ['a margin comes back in the data', 'src/data/hunt-sessions.js', '  bagLines: 10,\n', '  bagLines: 10,\n  belowRangeRefuse: 15,\n'],
  ['a lone hero walks in with no confirm press', 'src/shell/go-ask.js', "return rangeWords(r, level) ? { key: r.hunt + ':me', words: t('hunts.enter_anyway_hint'), tell: false } : null;", 'return null;'],
  ['an ask whose words left the screen still counts as given (QA9 F1)', 'src/shell/armed-ask.js', '!!a.words && sc.msg === a.words && ', ''],
  ['a telling that did not land still arms the ask', 'src/shell/armed-ask.js', 'if (r && r.ok) armAsk(sc, ask.key, sc.msg);', 'armAsk(sc, ask.key, sc.msg);'],
  ['the end card arms whatever the telling answered', 'src/shell/windows/hunt-summary.js', 'armTold(sc, ask, r, cs, () => dropPartyPick(ctx.account, cs));', 'armAsk(sc, ask.key, sc.msg);'],
  ['Enter arms whatever the telling answered', 'src/shell/windows/hunts.js', 'armTold(sc, ask, r, cs, () => dropPartyPick(ctx.account, cs));', 'armAsk(sc, ask.key, sc.msg);'],
  ['a far pick\'s line outlives the leader\'s ask (1115)', 'src/shell/armed-ask.js', '    if (sc.told) toldBack(sc, now);\n', ''],
  ['a pick changed at once spends two party verbs (1115)', 'src/shell/armed-ask.js', 'now - told.gone >= TOLD_BACK_MS', 'true'],
  ['a standing ask\'s telling is taken back (1115)', 'src/shell/armed-ask.js', 'if (askStands(sc, told.key)) told.gone = 0;\n  else if (!told.gone)', 'if (!told.gone)'],
  ['an older window takes the newer pick back (1115)', 'src/shell/armed-ask.js', 'if (TOLD.get(cs) === told) back();', 'back();'],
  ['a refused telling is taken back (1115)', 'src/shell/armed-ask.js', 'if (!r || !r.ok || !back) return;', 'if (!back) return;'],
  ['a started hunt is taken back (1115)', 'src/session/party-intents.js', '!p.isLeader || p.anyHunting) return;', '!p.isLeader) return;'],
  ['a member drops the leader\'s pick (1115)', 'src/session/party-intents.js', 'if (!p || !p.isLeader || p.anyHunting) return;', 'if (!p || p.anyHunting) return;'],
  ['a lost drop throws (1115)', 'src/session/party-intents.js', 'try { await account.server.rpc(\'hr_hunt_party_warn\', { p_slot: cs.slot, p_hunt: null, p_idem: newIdem() }); } catch (e) { /* the line fades */ }', 'await account.server.rpc(\'hr_hunt_party_warn\', { p_slot: cs.slot, p_hunt: null, p_idem: newIdem() });'],
  ['the summary keeps its warning as a flag (QA9 F1 sweep)', 'src/shell/windows/hunt-summary.js', '!ask || askStands(sc, ask.key)', '!ask || sc.warned === ask.key'],
  ['the two-hands equip keeps its warning as a flag (QA9 F1 sweep)', 'src/shell/windows/inventory/actions.js', '!askStands(sc, handsKey(slot, id))', "sc.handsArm !== slot + ':' + id"],
  ['a leader alone under the floor is never asked (QA9 F1)', 'src/shell/go-ask.js', "return rangeWords(r, level) ? { key", 'return !party && rangeWords(r, level) ? { key'],
  ['a safe stance is warned of a death (QA9 F6)', 'src/shell/hunt-list.js', "safeRisk(risk) ? 'hunts.seats_under_safe' : 'hunts.seats_under'", "'hunts.seats_under'"],
  ['the member is told of a death risk its leader may not have taken (QA9 F6)', 'src/data/party-words.js', "ground_warn: '{who} picked {ground}, above {name}’s Level'", "ground_warn: '{who} picked {ground}, high death risk for {name}'"],
  ['the Bold words on Steady: every Risk threatens a death (12-targets 12)', 'src/data/party-words.js', "(RISKS[risk].breakOff === false ? RISK_KILLS : '')", 'RISK_KILLS'],
  ['Bold says no death (12-targets 12)', 'src/data/party-words.js', "(RISKS[risk].breakOff === false ? RISK_KILLS : '')", "''"],
  ['no Risk, or one it does not know, is called Steady (12-targets 12)', 'src/data/party-words.js', "Object.prototype.hasOwnProperty.call(RISKS, n.risk) ? n.risk : null;", "Object.prototype.hasOwnProperty.call(RISKS, n.risk) ? n.risk : n && n.kind === 'ground_warn' ? 'steady' : null;"],
  ['the leader\'s ask key without the Risk (12-targets 12)', 'src/shell/go-ask.js', "s.seat).join() + ':' + (risk || 'none');", 's.seat).join();'],
  ['a hero with no Level XP reads "about −0" (QA9 F8)', 'src/shell/hunt-list.js', "xp === 0 ? t('hunts.range_die_none') : ", ''],
  ['the window never draws the warning', 'src/shell/windows/hunts.js', "text(det.querySelector('.hw-hunt-warn'), [rangeWords(r, level, blessed ? blessed.permille : 0, risk, levelXpOf(cs)), underWords(r, under, risk), shareWords(r, party, level), boldFloorWords(r, risk, party, level)].filter(Boolean).join('\\n'));", ''],
  ['a ground names its start tiles, not the party the server allows (G3)', 'src/shell/hunt-list.js', 'heroes: PARTY.maxSize,', 'heroes: Math.min(g.start.length, PARTY.maxSize),'],
  ['the leader\'s warning names the leader too (G3)', 'src/shell/hunt-list.js', '(mine || s.seat !== party.me) && Number.isInteger(s.level)', 'Number.isInteger(s.level)'],
  ['the session drops below_range', 'src/session/character-session.js', 'return { ok: true, belowRange: true };', 'return { ok: true };'],
  ['the gate keeps a hard floor', 'supabase/migrations/2027-02-24-risk-no-level-block.sql', "  -- SECURITY C2: every spawn's OWN gate", "  if public.hr_level_of(p_user, p_slot) < 1 then perform 1; end if;\n  -- SECURITY C2: every spawn's OWN gate"],
  ['the enter answer loses its flag', 'supabase/migrations/2026-10-25-party-invites.sql', "'below_range', public.hr_hunt_below_range(v_uid, p_slot, p_hunt)", "'below_range', false"],
  /* G8 (12-targets 21): one measure, read by the list, the summary's Next ground, Needs you and the Next step up */
  ['a party\'s advice is the highest floor again (the Glade at 16)', 'src/shell/hunt-list.js', 'const best = (l) => (group ? bestPaid', 'const best = (l) => (false ? bestPaid'],
  ['a party is moved on to less pay (Ready for Wickstead)', 'src/shell/hunt-list.js', 'there * 1000 < here * MOVE_ON_PM ? null : rec.row;', 'false ? null : rec.row;'],
  ['a four is kept in the Cellar it has outgrown', 'src/shell/hunt-list.js', '>= 2 && !out && here !== null', '>= 2 && here !== null'],
  ['the next step up pays a party less (the Glade at 14)', 'src/data/hunt-tutorial.js', 'return paysParty(rows, best) ? best : null;', 'return best;'],
  ['the coach\'s next ground is the next floor up, whatever it pays a party', 'src/data/hunt-tutorial.js', 'return { hunt: r.hunt, level: L }; }', 'return { hunt: r.hunt, level: r.band[0] }; }'],
  ['the Risk card names a ground the list does not recommend the party', 'src/data/hunt-tutorial.js', '(f.inParty ? Number(b.id === f.partyGround) - Number(a.id === f.partyGround) : 0) || ', ''],
  ['a tie leaves the ground built for a party (the Sewer at 5)', 'src/data/ground-pay.js', "|| Number(y.groupFit === 'party') - Number(x.groupFit === 'party') ||", '||'],
  ['a ground nobody measured is a party\'s', 'src/shell/hunt-list.js', 'return groundPay(r.hunt, n, Number.isInteger(level) ? level : r.band[0]) !== null;', 'return true;'],
  /* G6 (lane/d-party-pace): the party claim on the Level tag again, where a four earns 60% under solo */
  ['a party\'s advice claims the ground for the party again (A1)', 'src/shell/hunt-list.js', "export function adviceTag(r, rec, step) {\n  if (rec && rec.row && !rec.note && rec.row.hunt === r.hunt) return t('hunts.tag_right_level');",
    "export function adviceTag(r, rec, step, party) {\n  if (rec && rec.row && !rec.note && rec.row.hunt === r.hunt) return party ? 'Recommended for the party' : t('hunts.tag_right_level');"],
];

if (SELFTEST) {
  const clean = await run(ROOT);
  if (clean.length) { console.error('hunt-floor-warning selftest: the CLEAN arm is red\n  ' + clean.join('\n  ')); process.exit(1); }
  /* a planted tree: each [rel, from, to] edit applied in turn; null when an anchor is missing */
  const plantTree = (edits) => {
    const tmp = mkdtempSync(join(tmpdir(), 'hunt-floor-'));
    for (const d of ['src', 'supabase/migrations']) { mkdirSync(join(tmp, d), { recursive: true }); cpSync(join(ROOT, d), join(tmp, d), { recursive: true }); }
    for (const [rel, from, to] of edits) {
      const p = join(tmp, rel);
      const src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
      if (!src.includes(from)) { rmSync(tmp, { recursive: true, force: true }); return null; }
      writeFileSync(p, src.replace(from, to));
    }
    return tmp;
  };
  let held = 0;
  for (const [why, ...edit] of CONTROLS) {
    const tmp = plantTree([edit]);
    if (!tmp) { console.error('  ✗ control anchor missing: ' + why); continue; }
    try {
      const red = await run(tmp);
      if (red.length) console.error('  ✗ CONTROL RED: ' + why + '\n      ' + red.join('\n      ')); else { held++; console.log('  ✓ control green: ' + why); }
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  let caught = 0;
  for (const [why, rel, from, to, more] of MUTANTS) {
    const tmp = plantTree([...(more || []), [rel, from, to]]);
    if (!tmp) { console.error('  ✗ mutant anchor missing: ' + why); continue; }
    try {
      const red = await run(tmp);
      if (red.length) { caught++; console.log('  ✓ caught: ' + why); } else console.error('  ✗ MISSED: ' + why);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log('hunt-floor-warning selftest: ' + caught + '/' + MUTANTS.length + ' planted defects caught, ' + held + '/' + CONTROLS.length + ' controls green');
  process.exit(caught === MUTANTS.length && held === CONTROLS.length ? 0 : 1);
} else {
  const red = await run(ROOT);
  if (red.length) { console.error('hunt-floor-warning: ' + red.length + ' failing\n  ' + red.join('\n  ')); process.exit(1); }
  console.log('hunt-floor-warning: the floor only warns, nothing refuses a Level, one confirm press, the window and the session carry the server\'s flag');
}
