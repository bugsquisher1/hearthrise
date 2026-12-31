#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-report.mjs — THE HUNT REPORT ON THE END CARD READS ONLY THE SERVER'S COUNTERS (lane/c-hunt-report, build plan FB-7; GR-66).
//   src/session/report-sections.js (the server's report, typed), src/hunt-view/hunt-report.js (the facts a card keeps),
//   src/session/hunt-summaries.js (the residue's bound), src/shell/hunt-report.js (the words).
//
//   node tests/hunt-report.mjs            the guard (pure Node: the real modules, no browser, no database)
//   node tests/hunt-report.mjs --mutate   every planted defect must turn its arm red
//
// mutant-anchors: src/shell/windows/report-last.js src/styles/report.css src/shell/upgrade-plan.js src/shell/loot-for.js src/shell/windows/hunt-summary-iron.js src/session/tutorial-sections.js src/hunt-view/hunt-report.js src/shell/hunt-report.js src/session/report-sections.js src/session/hunt-summaries.js src/hunt-view/summary-model.js src/session/hunt-sections.js src/hunt-view/summary-recorder.js src/shell/windows/away.js src/data/text/report.js src/shell/windows/report-live.js src/shell/windows/report-details.js src/shell/windows/report-stage.js src/shell/windows/report-side.js src/shell/window-fit.js src/shell/windows/report-find.js
// ci-step: client-guards | The hunt report reads the server's counters, the same card viewed and closed, plain words, bounded in the residue
// ci-run: node tests/hunt-report.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-report.mjs --mutate
//
//   HR-ORDER     CRITIC 2 F24: the end card shows its loot and the steps home before the risk block (a 900 px screen opened on numbers)
//   HR-FACTS     one server report, its death row and its end: the word, the lowest health with monster and blow, the close calls, what
//                ran dry and how far in, each death's Level XP with what Blessings saved, each bar slot's uses, share of the damage or the
//                healing, and why a slot never fired (a blocking wait: the gold reserve, none left, the skill; else its most frequent wait; else
//                its condition was never true; QA pass 6)
//   HR-DOORS     THE SAME BLOCK VIEWED AND CLOSED: the report read off the `hunt` section (the card recorded at the end, the hunt
//                viewed) and off the free analyzer's session block (an earlier hunt's card read on return, the browser closed) give the
//                same facts and the same lines; an old hunt with no report shows no block
//   HR-WORDS     the lines are genre labels (no semicolon or dash; a colon only as "Label: value", never joining clauses, Tyler
//                2026-11-14, the GE-WORDS rule: the earned line's "Coins and loot/hr: 4,812" passes), the word first, the swing and the spell in the house's
//                voice, a death's hunting time from the hunt's own Level XP an hour, the change line with what the slot did before
//   HR-DETAILS   under ?ui=iron the report's Details are label and value rows for the whole party: each hero's lowest health, no "Safe" or "Never under 25%"
//                beside a party's Retreats (H48), the supplies and what ran out for whom, and the picked hero's abilities with why one was never used
//   HR-ROOM      under ?ui=iron the report's left column grows into the World's room to show what it holds, and gives it back
//   HR-PRESS     the heroes' drawings, wider than their places, take no press meant for Break Seal or Open All over them (played 2026-12-28)
//   HR-PICK      under ?ui=iron Loot Kept's pick starts over with the next hunt's report, and with the window unless the player made it
//   HR-LIVE      under ?ui=iron a running hunt's totals and loot are the Hunt Analyzer's (review 2026-12-23 H32: 7 kills beside its 20): the party's
//                view when every seat is this account's, else each hero's own; an ended hunt keeps its cards; no share of the party while the
//                heroes' own saves stand over a minute apart (src/shell/windows/report-live.js)
//   HR-CAUSE     THE CAUSE LINE on the Danger scale (lane R5): from a fixture hunt section with the report's `deep` and two `falls` and the
//                session's risk_end / danger_end, "Held Depth 12 of 20 (Steady) · Deepest Depth 14 of 20 · Retreated 2 times (last Bran
//                at 23%, Giant Rat)" (depths read off src/core/bands.js depthAt, never hand-computed), the same off the free analyzer (browser closed), off the
//                stored card and on the return card, the open hunt's from the `danger` section; a death, a nameless fall, none, the
//                cap's "or more"; nothing off the scale; depths only (a forged step-sized depth is dropped by the residue)
//   HR-FELL      after a death the report offers the limit the hunt went on under, never below the safe Depth, only for a death of this hunt and a limit above it
//   HR-LAST      a hunt's hourly XP and profit against the hero's hunt before it on the same ground: the one just before, alone and in a party apart, a hunt too
//                short for a rate passed over, none on a first hunt nor a running one, asked once a report
//   HR-LEDGER    THE LEDGER LINES (19-power-ledger L7): the server's report `heal`, `took` (with hr_hunt_view's `seats` names) and `sup`
//                read the same off the `hunt` section and the free analyzer (browser closed): "Healing: Mend 41% · Greater Mend 30% ·
//                Shelter 19%", "Damage taken: Bran 64% · Ash 36%", "Supplies/hr at Depth 12: 4,180" (a depth held under supMinMs left out), on
//                the end card's risk block, through the residue and on the return card; a seat with no name reads "Seat N"; none off the scale;
//                the supplies an hour said once: beside the depth lines the earned line is "Coins and loot/hr" alone (QA pass 9)
//   HR-PARTY     QA PASS 14: a party member's death makes the leader's word Near death and its line "Yeva died" (never "Never under 25%
//                health"), through the residue; a seat whose share rounds to nothing is no row ("Maelis 0%"); a count over a thousand has
//                its comma ("used 6,573 times"). QA-LATE-1211 d: a party's card names the hero on its own lowest health ("Bran's lowest
//                health 44%", "Bran took no damage") and the party on the falls ("Party fell back 2 times (last Yeva at 28%, ...)"), the
//                card naming its hero when its party table stands or its own report hurt two seats or more (a live card, no table, too);
//                a hero alone keeps the bare words
//   HR-OPEN      the report never holds the page: a plan and a hero are read once while nothing moved and again once it did, and the bags are weighed behind the
//                first paint, a hero a task
//   HR-RESIDUE   the card keeps the facts through the residue's bound, and a forged or oversized report is cut to its bound or dropped
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { harnessFail, verdict } from './_mutant-verdict.mjs';
import { judgeMutants, inMutantBatch } from './_mutant-batch.mjs';
import { depthAt } from '../src/core/bands.js';
import { HUNT_REPORT } from '../src/data/hunt-report.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

async function load(root) {
  const u = (p) => import(pathToFileURL(join(root, p)).href);
  return { RS: await u('src/session/report-sections.js'), HR: await u('src/hunt-view/hunt-report.js'), HSUM: await u('src/session/hunt-summaries.js'),
    W: await u('src/shell/hunt-report.js'), HSEC: await u('src/session/hunt-sections.js'), SM: await u('src/hunt-view/summary-model.js'),
    REC: await u('src/hunt-view/summary-recorder.js'), AWAY: await u('src/shell/windows/away.js'), SUMW: await u('src/shell/windows/hunt-summary.js'), SUMT: await u('src/shell/windows/hunt-summary-town.js'),
    HEAL: await u('src/core/hunt/heal-rules.js'), TS: await u('src/session/tutorial-sections.js'), LAST: await u('src/shell/windows/report-last.js'), ROOT: root };
}

/* NOT A LABEL (Tyler 2026-11-14, as tests/gold-estimate.mjs GE-WORDS): a semicolon or a dash, or a colon that joins clauses (lower case after it).
   "Coins and loot/hr: 4,812" and "Held Depth 14 of 20" pass; "used 6 times: it did 30% of healing" does not. */
const unplain = (s) => typeof s !== 'string' || /[;—–]/.test(s) || /:\s+[a-z]/.test(s);

const START = Date.UTC(2026, 10, 22, 8, 0, 0);
/* The server's report as 1053-hunt-report.sql stores it and hr_hunt_view projects it (with the shares' maps). */
const SERVER = Object.freeze({
  low: { pm: 63, by: 'rat', blow: 'basic', at: START + 3600000 }, close: 2,
  fired: { e0001aa01: 40, d_food: 6 }, waits: { e0001bb02: { mana: 1, cooldown: 3 }, d_drink: {} },
  bar: [['e0001aa01', 'power_strike', 0], ['e0001bb02', 'mend', 1], ['d_food', 'cooked_shrimp', 2], ['d_drink', 'thin_turnip_juice', 3]],
  gear: { w: 2, a: 9, n: 4 }, dry: { cooked_shrimp: START + 4500000 },
  dealt: { basic: 600, power_strike: 400 }, healed: { cooked_shrimp: 300, mend: 0 },
});
/* `xp` is the row's sum over Level and skills; the card says the Level XP alone (QA pass 4: summary 31,181 vs card 29,043) */
const DEATHS = [{ id: 9, session: 's1', xp: 5400, xpLost: { level: 5000, melee: 400 }, saved: { level: 1250 }, blessings: 1 }];
/* ON THE DANGER SCALE (1057-danger-falls.sql): the same report on Muster Barrows with its deepest step and two falls back, as hr_hunt_view
   projects them (each fall's seat named), and the session's end stance. Depths are read off the one depth home (src/core/bands.js depthAt,
   the band cut evenly in ABSOLUTE steps since lane/foundations-block), never hand-computed: this guard checks the report says depths, not
   where the band's cuts fall (tests of bands.js own that). The supplies buckets are read at their middles (HUNT_REPORT.supStep). */
const MUSTER = 'muster_barrows';
const D = (step) => depthAt(MUSTER, step);
const MID = (bucket) => D(bucket + Math.floor(HUNT_REPORT.supStep / 2));
const [D632, D650, B600, B630, B650] = [D(632), D(650), MID(600), MID(630), MID(650)];
/* the fixture must still tell the depths apart, or every line below could pass on a scale that reads one depth everywhere */
if (![D632, D650, B600, B630, B650].every((d) => Number.isInteger(d) && d >= 1 && d <= 20) || !(D632 < D650) || !(B600 < B630) || !(B630 < B650)) {
  console.error('hunt-report: harness: Muster Barrows depths no longer separate the fixture steps: ' + JSON.stringify({ D632, D650, B600, B630, B650 }));
  process.exit(2);
}
const SCALE = Object.freeze(Object.assign({}, SERVER, { deep: 650, falls: [
  { at: START + 600000, from: 640, to: 622, hero: 1, pm: 300, monster: 'rat', name: 'Ash' },
  { at: START + 900000, from: 650, to: 632, hero: 0, pm: 230, monster: 'rat', name: 'Bran' }] }));
const HUNT_VIEW = Object.freeze({ session_id: 's7', ended: true, session: { id: 's7', hunt_id: MUSTER, ended_at: new Date(START + 7200000).toISOString(),
  end_reason: 'stamina', risk_end: 'steady', danger_end: 632, tally: { kills: 50, report: SCALE } } });
/* the cause facts, one a row on the hunt summary (causeParts); the return card's one line says each as a sentence (causeLine) */
const CAUSE_ROWS = [`Held Depth ${D632}`, `Deepest reached: Depth ${D650}`, 'Retreated 2 times, last when Giant Rat took Bran to 23% health'];
const CAUSE = CAUSE_ROWS.map((x) => x + '.').join(' ');

const ARMS = {
  /* CRITIC 2 F24 (2026-12-13): the end card's risk block stood over Top loot and Back in town, so a 900 px screen opened on numbers. The
     result, the loot and the steps home come first; the report's risk block follows them, with the details. */
  'HR-ORDER': async (X) => {
    const html = X.SUMW.renderHuntSummary();
    const at = (c) => html.indexOf(c);
    const [risk, loot, town] = [at('hsum-report-risk'), at('hsum-h-loot'), at('hsum-town')];
    return risk > 0 && loot > 0 && town > 0 && risk > loot && risk > town ? [] : ['the risk block stands before the loot or the steps home ' + JSON.stringify({ risk, loot, town })];
  },
  'HR-FACTS': async (X) => {
    const out = [];
    const f = X.HR.reportFacts(X.RS.reportFrom(SERVER), { deaths: DEATHS, reason: 'heals_out', enteredMs: START });
    const want = {
      word: 'near', low: [63, 'rat', 'basic'], close: 2, dry: [['cooked_shrimp', 4500000]], ranOut: 'heals_out', deaths: [[5000, 1250, 1, 1]],
      rules: [['e0001aa01', 'power_strike', 0, 40, '', 'd', 400], ['e0001bb02', 'mend', 1, 0, 'cooldown', '', -1],
        ['d_food', 'cooked_shrimp', 2, 6, '', 'h', 1000], ['d_drink', 'thin_turnip_juice', 3, 0, 'never_true', '', -1]],
      depth: null,
    };
    if (JSON.stringify(f) !== JSON.stringify(want)) out.push('the facts read ' + JSON.stringify(f) + '\n      want ' + JSON.stringify(want));
    if (X.HR.reportFacts(null, {}) !== null || X.RS.reportFrom({}) !== null) out.push('no report made facts');
    const close = X.HR.reportFacts(X.RS.reportFrom({ low: { pm: 400, by: 'rat', blow: 'basic', at: 1 } }), {});
    if (!close || close.word !== 'close' || close.close !== 0) out.push('a fall to 40% reads ' + JSON.stringify(close));
    /* QA pass 6: a rune spell that never fired, its store runes under the gold reserve, waiting for a target more often between: the
       reserve is why (a blocking wait is named however often it also waited for a target), and the words say the reserve */
    const kept = X.HR.reportFacts(X.RS.reportFrom(Object.assign({}, SERVER, { waits: { e0001bb02: { no_target: 3, gold_short: 1 }, d_drink: {} } })), {});
    const mend = kept && kept.rules.find((r) => r[0] === 'e0001bb02');
    if (!mend || mend[4] !== 'gold_short') out.push('a slot that waited on the gold reserve and for a target reads ' + JSON.stringify(mend));
    const said = X.W.rulesLines(kept, null).map((l) => l.text);
    if (!said.includes('Mend never used (Gold Reserve reached)')) out.push('the reserve\'s slot reads ' + JSON.stringify(said));
    /* QA pass 10 F14: a move above the hero's skill read "not enough mana" (the engine asks its mana first), a Party only move alone "condition never
       met" (the engine never asks it): the move's own rule against the server's skills and party is the reason. Skill enough, in a party, or a counted
       wait: the counters'. (The move alone only, Undertow, is cut: a lone hunt's Frost Slam is the party rule's case.) */
    const bar = [['r1', 'spring_tide', 0], ['r2', 'frost_slam', 1]];
    const why = (o, waits = { r1: { mana: 9 } }) => X.W.rulesLines(X.HR.reportFacts(X.RS.reportFrom(Object.assign({}, SERVER, { bar, fired: {}, waits })), o), null).map((l) => l.text).join(' / ');
    const low = { skills: { magic: { level: 8 }, melee: { level: 20 } }, party: false }, high = { skills: { magic: { level: 20 }, melee: { level: 20 } }, party: true };
    if (why(low) !== 'Spring Tide never used (requires Magic 20) / Frost Slam never used (party only)') out.push('F14 a locked and a party move read ' + JSON.stringify(why(low)));
    if (why(high) !== 'Spring Tide never used (not enough mana) / Frost Slam never used (condition never met)') out.push('F14 the same two, unlocked and in a party, read ' + JSON.stringify(why(high)));
    if (!/Frost Slam never used \(no target\)/.test(why(low, { r1: { mana: 9 }, r2: { no_target: 2 } }))) out.push('F14 a party move the engine did ask reads ' + JSON.stringify(why(low, { r1: { mana: 9 }, r2: { no_target: 2 } })));
    if (!/Spring Tide never used \(not enough mana\)/.test(why({}))) out.push('F14 with no skills sent, Spring Tide reads ' + JSON.stringify(why({})));
    return out;
  },
  'HR-DOORS': async (X) => {
    const out = [];
    /* the card recorded at the end: the `hunt` section's session tally (hr_hunt_view) */
    const viewed = X.RS.huntReportOf({ read: (k) => (k === 'hunt' ? { session_id: 's1', ended: true, session: { id: 's1', tally: { kills: 9, report: SERVER } } } : null) });
    /* the card read on return: the free analyzer's session block (hr_hunt_analyzer_basic `session.report`) through the analyzer's reader */
    const an = X.HSEC.analyzerFrom({ read: () => null }, { tier: 'basic', session: { id: 's1', hunt: 'mill_cellar', report: SERVER }, hero: { kills: 9, xp: { level: 100 } } });
    const closed = X.RS.reportFrom(an && an.session ? an.session.report : null);
    /* ...and the premium block, whose session is the whole hr_hunt_view */
    const prem = X.HSEC.analyzerFrom({ read: () => null }, { tier: 'premium', session: { id: 's1', tally: { report: SERVER } }, hero: { kills: 9 } });
    const premR = X.RS.reportFrom(prem && prem.session ? prem.session.report : null);
    const facts = (r) => JSON.stringify(X.HR.reportFacts(r, { deaths: DEATHS, reason: 'stamina', enteredMs: START }));
    if (!viewed || facts(viewed) !== facts(closed) || facts(viewed) !== facts(premR)) out.push('viewed ' + facts(viewed) + ' closed ' + facts(closed) + ' premium ' + facts(premR));
    const lines = (r) => JSON.stringify([X.W.riskLines(X.HR.reportFacts(r, { deaths: DEATHS, enteredMs: START }), 5000), X.W.rulesLines(X.HR.reportFacts(r, {}), null)]);
    if (lines(viewed) !== lines(closed)) out.push('the two doors draw different lines');
    const old = X.RS.huntReportOf({ read: (k) => (k === 'hunt' ? { session: { id: 's0', tally: { kills: 3 } } } : null) });
    if (old !== null || X.W.riskLines(X.HR.reportFacts(old, {}), 100).length || X.W.rulesLines(null, null).length) out.push('an old hunt with no report shows a block');
    return out;
  },
  'HR-WORDS': async (X) => {
    const out = [];
    const f = X.HR.reportFacts(X.RS.reportFrom(SERVER), { deaths: DEATHS, reason: 'heals_out', enteredMs: START });
    const risk = X.W.riskLines(f, 10000).map((l) => l.text), rules = X.W.rulesLines(f, null).map((l) => l.text);
    const want = ['Near Death', 'Lowest Health: 6% (Giant Rat)', '2 close calls under 25% health', 'Out of Cooked Shrimp at 1h 15m',
      'The hunt ended when you ran out of food', 'Death cost 5,000 Level XP + skill XP (about 30m of hunting)', 'Saved by Blessings: 1,250 Level XP'];
    if (JSON.stringify(risk) !== JSON.stringify(want)) out.push('the risk block reads ' + JSON.stringify(risk) + '\n      want ' + JSON.stringify(want));
    if (!X.W.riskLines(f, 10000)[0].word) out.push('the word is not the first line');
    if (rules.length !== 4 || rules[0] !== 'Power Strike used 40 times, for 40% of damage dealt' || rules[2] !== 'Mend never used (on cooldown)'
        || !/ never used \(condition never met\)$/.test(rules[3])) out.push('the rules block reads ' + JSON.stringify(rules));
    const spell = X.W.riskLines(X.HR.reportFacts(X.RS.reportFrom({ low: { pm: 900, by: 'rat', blow: 'gnaw', at: 1 } }), {}), null).map((l) => l.text);
    if (spell[0] !== 'Safe' || !/^Lowest Health: 90% \(Giant Rat, .+\)$/.test(spell[1]) || spell[2] !== 'Never under 25% health') out.push('a spell\'s fall reads ' + JSON.stringify(spell));
    /* the change line: slot 1's rule is new since the last hunt here, and the old hunt's Power Strike did 14% */
    const prev = { rules: [['e0000old1', 'power_strike', 0, 10, '', 'd', 140], ['e0001bb02', 'mend', 1, 2, '', 'h', 500]] };
    const ch = X.W.rulesLines(f, prev).map((l) => l.text);
    if (ch[ch.length - 1] !== 'Slot 1 changed to Power Strike, now 40% of damage dealt (was 14%)') out.push('the change line reads ' + JSON.stringify(ch[ch.length - 1]));
    if (X.W.rulesLines(f, { rules: f.rules }).length !== 4) out.push('an unchanged bar has a change line');
    /* a Label: value colon is the genre's own (the earned line), so it is in the list and must pass */
    const all = [...risk, ...rules, ...spell, ...ch, X.W.earnedLine({ goldH: 4812, wasteH: 950 })];
    if (all.some(unplain)) out.push('a line has a semicolon, a dash or a colon joining clauses: ' + all.find(unplain));
    return out;
  },
  'HR-CAUSE': async (X) => {
    const out = [];
    /* the ended hunt's card, from the `hunt` section (hr_hunt_view: its report's deep and falls, its risk_end and danger_end) */
    const csOf = (sections, cards) => ({ slot: 0, read: (k) => sections[k], record: { residue: { huntSummaries: cards || [] } } });
    const cs = csOf({ hunt: HUNT_VIEW });
    const s = X.SM.endedSessionOf(cs);
    if (!s || s.riskEnd !== 'steady' || s.dangerEnd !== 632 || s.hunt !== MUSTER) out.push('the ended session reads ' + JSON.stringify(s && { riskEnd: s.riskEnd, dangerEnd: s.dangerEnd, hunt: s.hunt }));
    const viewed = X.REC.depthFactsOf(cs, 's7');
    const want = { risk: 'steady', held: D632, deep: D650, of: 20, n: 2, last: ['Bran', 230, 'rat'], heal: [], took: [], sup: [] };
    if (JSON.stringify(viewed) !== JSON.stringify(want)) out.push('the depth facts read ' + JSON.stringify(viewed) + '\n      want ' + JSON.stringify(want));
    if (X.W.causeLine(viewed) !== CAUSE) out.push('the cause line reads ' + JSON.stringify(X.W.causeLine(viewed)) + '\n      want ' + JSON.stringify(CAUSE));
    /* the browser closed: the free analyzer's session block (risk_end / danger_end beside the report) gives the same facts */
    const an = X.HSEC.analyzerFrom({ read: () => null }, { tier: 'basic', session: { id: 's7', hunt: MUSTER, report: SCALE, risk_end: 'steady', danger_end: 632 }, hero: { kills: 50, xp: { level: 100 } } });
    const closed = an && an.session ? X.HR.reportFacts(X.RS.reportFrom(an.session.report), { hunt: an.session.hunt, risk: an.session.riskEnd, step: an.session.dangerEnd }) : null;
    if (!closed || JSON.stringify(closed.depth) !== JSON.stringify(want)) out.push('the closed door reads ' + JSON.stringify(closed && closed.depth));
    /* the risk block ends on the cause line, and the card keeps it through the residue */
    const f = X.HR.reportFacts(X.RS.reportFrom(SCALE), { hunt: MUSTER, risk: 'steady', step: 632 });
    const lines = X.W.riskLines(f, null).map((l) => l.text);
    if (JSON.stringify(lines.slice(-3)) !== JSON.stringify(CAUSE_ROWS)) out.push('the risk block ends on ' + JSON.stringify(lines.slice(-3)));
    const card = X.HSUM.sanitizeSummary({ id: 's7', hunt: MUSTER, report: f });
    if (JSON.stringify(card.report.depth) !== JSON.stringify(want)) out.push('the residue changed the depth facts: ' + JSON.stringify(card.report.depth));
    const stored = X.REC.depthFactsOf(csOf({}, [card]), 's7');
    if (X.W.causeLine(stored) !== CAUSE) out.push('the card\'s stored facts read ' + JSON.stringify(X.W.causeLine(stored)));
    /* the return card's hero row says it (src/shell/windows/away.js awayBlockOf `cause`); a work line has none */
    const back = X.AWAY.awayBlockOf(csOf({}, [card]), { session: 's7', facts: { hunt: MUSTER } });
    if (back.cause !== CAUSE) out.push('the return card reads ' + JSON.stringify(back.cause));
    if (X.AWAY.awayBlockOf(csOf({}, [card]), { session: 's7', work: 'w1', facts: {} }).cause !== '') out.push('a work line on the return card has a cause line');
    /* the open hunt (the return card while it still runs): the `danger` section's playing Risk and step */
    const open = csOf({ hunt: { session_id: 's8', session: { id: 's8', hunt_id: MUSTER, tally: { report: SCALE } } },
      danger: { risk: 'bold', held: {}, playing: { hunt: MUSTER, from: 'bold', risk: 'steady', start: 600, step: 650, cool: 0 } } });
    const live = X.W.causeLine(X.REC.depthFactsOf(open, 's8'));
    if (!live.startsWith(`Held Depth ${D650}, the deepest of the hunt. Retreated 2 times, last when `)) out.push('the open hunt reads ' + JSON.stringify(live));
    /* THE ABSENCE'S FALLS (QA pass 11's class): the return card counts the falls after its stamp, the depth still said */
    const told = SCALE.falls, since = (at) => X.W.causeLine(X.REC.depthFactsOf(open, 's8', at));
    const later = [since(told[0].at), since(told[told.length - 1].at)];
    if (told.length !== 2 || !/^Held Depth \d+, the deepest of the hunt\. (Retreated once|\w+ was killed by)/.test(later[0]) || !/^Held Depth \d+, the deepest of the hunt\. Never retreated/.test(later[1])) out.push('the falls since a stamp read ' + JSON.stringify(later));
    /* one fall that was a death, a fall with no name and an unknown monster, none at all */
    const one = (fall) => X.W.causeLine(X.HR.depthFacts(X.RS.reportFrom({ deep: 650, falls: [fall] }), { hunt: MUSTER, risk: 'careful', step: 650 }));
    if (one({ at: 1, from: 650, to: 530, hero: 2, pm: 0, monster: 'rat', name: 'Cole' }) !== `Held Depth ${D650}, the deepest of the hunt. Cole was killed by Giant Rat.`) out.push('a death reads ' + JSON.stringify(one({ at: 1, from: 650, to: 530, pm: 0, monster: 'rat', name: 'Cole' })));
    const DIED = [{ at: 1, from: 650, to: 530, hero: 2, pm: 0, monster: 'rat', name: 'Cole' }], BACK = [{ at: 1, from: 650, to: 632, hero: 2, pm: 230, monster: 'rat', name: 'Cole' }];
    /* the coach's "Backed off a depth to stay alive" never follows a hunt somebody died in (QA pass 11 A12, in town right after a death) */
    const falls = [BACK, DIED, BACK.concat(DIED)].map((x) => X.TS.tutorialFactsOf(csOf({ level: { level: 9, xp: 100, into: 1, need: 99 }, state: { level_xp: 100 }, hunt: { ...HUNT_VIEW, hunt_id: MUSTER, session: { ...HUNT_VIEW.session, tally: { kills: 5, report: { deep: 650, falls: x } } } } }), {}).falls);
    if (falls.join() !== '1,0,0') out.push('the coach counts falls ' + falls.join() + ' of a fall back, a death and both, want 1,0,0');
    if (!/\. Retreated once, when an unknown creature took Hero to 9% health\.$/.test(one({ at: 1, from: 650, to: 632, pm: 95, monster: 'unknown' }))) out.push('a nameless fall reads ' + JSON.stringify(one({ at: 1, from: 650, to: 632, pm: 95, monster: 'unknown' })));
    if (!/Never retreated\.$/.test(X.W.causeLine(X.HR.depthFacts(X.RS.reportFrom({ deep: 650 }), { hunt: MUSTER, risk: 'steady', step: 640 })))) out.push('no falls says nothing of them');
    /* the cap: the server keeps the last 12, so 12 reads as "or more" */
    const twelve = Array.from({ length: 12 }, (_, i) => ({ at: i + 1, from: 650, to: 632, pm: 200, monster: 'rat', name: 'Bran' }));
    if (!/Retreated 12\+ times, last when /.test(X.W.causeLine(X.HR.depthFacts(X.RS.reportFrom({ deep: 650, falls: twelve }), { hunt: MUSTER, risk: 'steady', step: 640 })))) out.push('the cap is not said');
    /* off the scale, or a forged step-sized depth in the residue: no line */
    /* (lane/scale-early-grounds) a ground off the scale for good: the Tower (the Cellar joined the scale) */
    if (X.HR.reportFacts(X.RS.reportFrom(SCALE), { hunt: 'the_burning_tower', risk: 'steady', step: 632 }).depth !== null) out.push('a tier ground has depth facts');
    if (X.W.causeLine(null) !== '') out.push('no facts make a line');
    const forged = X.HSUM.sanitizeSummary({ id: 's7', report: Object.assign({}, f, { depth: Object.assign({}, want, { held: 632, deep: 650 }) }) });
    if (forged.report.depth !== null) out.push('the residue kept a raw step as a depth: ' + JSON.stringify(forged.report.depth));
    /* depths only, plain words */
    const all = [CAUSE, live];
    if (all.some((x) => unplain(x) || /\b6[0-9]{2}\b/.test(x))) out.push('a cause line has a step, a semicolon, a dash or a colon joining clauses: ' + JSON.stringify(all));
    return out;
  },
  'HR-LEDGER': async (X) => {
    const out = [];
    /* Muster Barrows: the bucket 600 reads at its middle (B600, depthAt), the bucket 630 at the step the hunt stands at (632, its own "Held Depth");
       the bucket 650 held 5 minutes is left out, and Cooked Shrimp, a fourth source, out of the line but not of the shares */
    const LEDGER = Object.assign({}, SCALE, { heal: { mend: 410, greater_mend: 300, shelter: 190, cooked_shrimp: 100 }, took: { 0: 640, 1: 360 },
      sup: { 630: [4180, 3600000], 600: [2000, 1800000], 650: [900, 300000] }, attacks: { roost: 12, gnawing_lunge: 3, no_such_move: 3, feed: 2 }, countered: { roost: 7, gnawing_lunge: 2, feed: 2 }, seats: { 0: 'Bran', 1: 'Ash' } });
    const csOf = (sections, cards) => ({ slot: 0, read: (k) => sections[k], record: { residue: { huntSummaries: cards || [] } } });
    const view = { session_id: 's7', ended: true, session: Object.assign({}, HUNT_VIEW.session, { tally: { kills: 50, report: LEDGER } }) };
    const viewed = X.REC.depthFactsOf(csOf({ hunt: view }), 's7');
    /* QA pass 7: two seats make it the party's healing, never beside a slot's "% of own healing" as one whole */
    const LINES = ['Party Healing Done: Mend 41%, Greater Mend 30%, Shelter 19%', 'Damage Taken: Bran 64%, Ash 36%', `Supplies Purchased per Hour at Depth ${B600}: 4,000`, `Supplies Purchased per Hour at Depth ${D632}: 4,180`,
      /* (an attack with a Counter: `attacks` holds all the party met, so 12 with 7 countered landed 5; a word the game has no attack for is left out; a boss's own wind-up, interrupted twice of three, comes after) */
      'Roost: Landed 5, Countered 7', 'Feed: Landed 0, Countered 2', 'Gnawing Lunge: Landed 1, Countered 2',
      /* QA pass 11 A13: 21,928 XP beside three mates' 26,300 from one hunt, and nothing said why */
      'Each hero\'s Level XP for a kill depends on their own Level'];
    const got = X.W.ledgerLines(viewed);
    if (JSON.stringify(got) !== JSON.stringify(LINES)) out.push('the ledger reads ' + JSON.stringify(got) + '\n      want ' + JSON.stringify(LINES));
    /* the browser closed: the free analyzer's session block carries the same report */
    const an = X.HSEC.analyzerFrom({ read: () => null }, { tier: 'basic', session: { id: 's7', hunt: MUSTER, report: LEDGER, risk_end: 'steady', danger_end: 632 }, hero: { kills: 50, xp: { level: 100 } } });
    const closed = an && an.session ? X.HR.reportFacts(X.RS.reportFrom(an.session.report), { hunt: an.session.hunt, risk: an.session.riskEnd, step: an.session.dangerEnd }) : null;
    if (!closed || JSON.stringify(X.W.ledgerLines(closed.depth)) !== JSON.stringify(LINES)) out.push('the closed door reads ' + JSON.stringify(closed && X.W.ledgerLines(closed.depth)));
    /* the end card's risk block ends on them, the residue keeps them, the return card shows them */
    const f = X.HR.reportFacts(X.RS.reportFrom(LEDGER), { hunt: MUSTER, risk: 'steady', step: 632 });
    const lines = X.W.riskLines(f, null).map((l) => l.text);
    if (JSON.stringify(lines.slice(-11)) !== JSON.stringify([...CAUSE_ROWS, ...LINES])) out.push('the risk block ends on ' + JSON.stringify(lines.slice(-11)));
    const card = X.HSUM.sanitizeSummary({ id: 's7', hunt: MUSTER, report: f });
    if (JSON.stringify(X.W.ledgerLines(card.report.depth)) !== JSON.stringify(LINES)) out.push('the residue changed the ledger: ' + JSON.stringify(card.report.depth));
    const back = X.AWAY.awayBlockOf(csOf({}, [card]), { session: 's7', facts: { hunt: MUSTER } });
    if (JSON.stringify(back.ledger) !== JSON.stringify(LINES)) out.push('the return card reads ' + JSON.stringify(back.ledger));
    /* a seat the server named nobody for, one seat alone (no split to say), and a tier ground */
    const nameless = X.W.ledgerLines(X.HR.depthFacts(X.RS.reportFrom(Object.assign({}, LEDGER, { seats: {} })), { hunt: MUSTER, risk: 'steady', step: 632 }));
    if (nameless[1] !== 'Damage Taken: Hero 1 64%, Hero 2 36%') out.push('a nameless seat reads ' + JSON.stringify(nameless[1]));
    const solo = X.W.ledgerLines(X.HR.depthFacts(X.RS.reportFrom(Object.assign({}, LEDGER, { took: { 0: 5 } })), { hunt: MUSTER, risk: 'steady', step: 632 }));
    if (solo.some((l) => /^Damage Taken|^Each hero's Level XP/.test(l))) out.push('one seat reads a split: ' + JSON.stringify(solo));
    /* a depth held five minutes is no hour to read: left out even with room for it */
    const brief = X.W.ledgerLines(X.HR.depthFacts(X.RS.reportFrom(Object.assign({}, LEDGER, { sup: { 630: [4180, 3600000], 650: [900, 300000] } })), { hunt: MUSTER, risk: 'steady', step: 632 }));
    /* (its bucket reads at the deepest step reached, 650, not past it: D650) */
    if (brief.some((l) => l.includes(`Depth ${B650}:`) || l.includes(`Depth ${D650}:`))) out.push('a depth held five minutes reads an hour: ' + JSON.stringify(brief));
    /* QA pass 8: the depth the hunt stands at is said, however briefly held ("Supplies/hr at Depth 2" beside a hunt at Depth 12) */
    const here = X.W.ledgerLines(X.HR.depthFacts(X.RS.reportFrom(Object.assign({}, LEDGER, { sup: { 630: [4180, 3600000], 650: [900, 300000] } })), { hunt: MUSTER, risk: 'steady', step: 655 }));
    if (!here.some((l) => l.includes(`Depth ${B650}:`))) out.push('the depth the hunt stands at is left out: ' + JSON.stringify(here));
    /* QA pass 9 F5: a hunt that never left Depth 1 read "Supplies/hr at Depth 2" (a bucket spans two depths of a short band and its middle was
       taken for where the hunt stood): the bucket the hunt stands in reads the depth it stands at, and none reads past the deepest reached */
    /* (Wickstead's band moved: floor 35 since lane set-reds' re-measure, so its first bucket is all Depth 1. The fixture is the first of its
       buckets whose middle reads a deeper depth than its first step, found off the one depth home, never typed) */
    const CELLAR = 'wickstead', HALF = Math.floor(HUNT_REPORT.supStep / 2);
    let SPAN = null;
    for (let b = 0; b <= 200 && SPAN === null; b += HUNT_REPORT.supStep) if (depthAt(CELLAR, b) >= 1 && depthAt(CELLAR, b + HALF) > depthAt(CELLAR, b)) SPAN = b;
    const first = (deep, o) => X.HR.depthFacts(X.RS.reportFrom({ deep, sup: { [SPAN]: [160, 3600000] } }), Object.assign({ hunt: CELLAR, risk: 'steady' }, o)).sup.map((x) => x[0]);
    if (SPAN === null) out.push('harness: no bucket of the Cellar spans two depths');
    else {
      const DS = String(depthAt(CELLAR, SPAN));
      /* stood at the bucket's first step, deeper reached past its middle: the step it stands at, not the middle */
      if (first(SPAN + HUNT_REPORT.supStep - 1, { step: SPAN }).join() !== DS) out.push('a hunt that stood at Depth ' + DS + ' says its supplies at Depth ' + first(SPAN + HUNT_REPORT.supStep - 1, { step: SPAN }));
      /* the deepest reached is the bucket's first step: never past it */
      if (first(SPAN, {}).join() !== DS) out.push('a hunt whose deepest was Depth ' + DS + ' says its supplies at Depth ' + first(SPAN, {}));
    }
    /* QA pass 9: the supplies an hour are said ONCE. With the ledger's depth lines on the card the earned line is coins and loot only, on the
       end card and the return card ("Supplies/hr: 2,832" beside "Supplies/hr at Depth 2: 2,830"); with no depth line it keeps its supplies */
    const RATES = { goldH: 4812, wasteH: 4170 };
    const said = (ls) => ls.filter((l) => /supplies (?:purchased )?(?:an|per) hour/i.test(l));
    const endCard = X.W.riskLines(f, null, RATES).map((l) => l.text);
    if (JSON.stringify(said(endCard)) !== JSON.stringify(LINES.slice(2, 4)) || !endCard.includes('Gold and Loot per Hour: 4,812'))
      out.push('the end card says the supplies ' + JSON.stringify(said(endCard)) + ' (want only the depth lines, beside "Gold and Loot per Hour: 4,812")');
    const rated = X.HSUM.sanitizeSummary({ id: 's7', hunt: MUSTER, report: f, goldH: RATES.goldH, wasteH: RATES.wasteH });
    const ret = X.AWAY.awayBlockOf(csOf({}, [rated]), { session: 's7', facts: { hunt: MUSTER } });
    if (said([ret.cause, ...ret.ledger]).length !== LINES.slice(2, 4).length || !ret.cause.endsWith('. Gold and Loot per Hour: 4,812.'))
      out.push('the return card says the supplies ' + JSON.stringify(said([ret.cause, ...ret.ledger])) + ' beside ' + JSON.stringify(ret.cause));
    const noSup = X.HR.depthFacts(X.RS.reportFrom(Object.assign({}, LEDGER, { sup: {} })), { hunt: MUSTER, risk: 'steady', step: 632 });
    if (X.W.earnedLine(RATES, noSup) !== 'Gold and Loot per Hour: 4,812. Supplies Purchased per Hour: 4,170.') out.push('with no depth line the earned line reads ' + JSON.stringify(X.W.earnedLine(RATES, noSup)));
    if (X.HR.reportFacts(X.RS.reportFrom(LEDGER), { hunt: 'the_burning_tower', risk: 'steady', step: 632 }).depth !== null) out.push('a tier ground has a ledger');
    /* a forged residue: shares past a whole, a depth past the band */
    const forged = X.HSUM.sanitizeSummary({ id: 's7', hunt: MUSTER, report: Object.assign({}, f, { depth: Object.assign({}, f.depth, { heal: [['mend', 5000]], sup: [[99, 5], [14, 4180]] }) }) });
    if (JSON.stringify(forged.report.depth.heal) !== '[]' || JSON.stringify(forged.report.depth.sup) !== '[[14,4180]]') out.push('the residue kept a forged ledger: ' + JSON.stringify(forged.report.depth));
    return out;
  },
  /* QA pass 8: a solo healer's ledger read "Healing: Heal 100%" while the bar read "Greater Mend used 108 times". A cast's heal names its spell,
     so the ledger's source (src/core/hunt/report.js, `ev.ability`) is the bar's word. */
  'HR-HEAL-NAME': async (X) => {
    const evs = [];
    const sc = { atMs: 1000, emit: (e) => evs.push(e) };
    const u = { id: 1, hp: 50, maxHp: 100 }, tgt = { id: 1, hp: 50, maxHp: 100 };
    X.HEAL.landHeal(u, tgt, 20, sc, false, { id: 'greater_mend' }, false, null);
    const h = evs.find((e) => e.type === 'heal');
    return h && h.ability === 'greater_mend' ? [] : ['a cast heal names ' + JSON.stringify(h)];
  },
  /* QA PASS 14: a leader's card read "Safe · Never under 25% health" on a hunt where Yeva died (her own card was right); a hero kicked in
     the first minutes read "Maelis 0%" under Damage Taken on a 12 h card; "Power Strike used 6573 times" beside "2,353" kills */
  'HR-PARTY': async (X) => {
    const out = [];
    const rep = X.RS.reportFrom(Object.assign({}, SERVER, { low: { pm: 900, by: 'rat', blow: 'basic', at: START }, close: 0, fired: { e0001aa01: 6573, d_food: 6 },
      deep: 650, falls: [{ at: START + 600000, from: 640, to: 622, hero: 1, pm: 0, monster: 'rat', name: 'Yeva' }],
      took: { 0: 500000, 1: 400000, 2: 12 }, seats: { 0: 'Bran', 1: 'Yeva', 2: 'Maelis' } }));
    const f = X.HR.reportFacts(rep, { hunt: MUSTER, risk: 'steady', step: 632, enteredMs: START });
    const kept = X.HSUM.sanitizeSummary({ id: 's1', hunt: MUSTER, report: f }).report;
    const risk = X.W.riskLines(kept, null).map((l) => l.text);
    if (risk[0] !== 'Near Death' || risk[2] !== 'Yeva died' || risk.includes('Never under 25% health')) out.push('the leader\'s card with Yeva dead reads ' + JSON.stringify(risk.slice(0, 3)));
    if (risk.some((l) => /Maelis/.test(l)) || !risk.some((l) => /^Damage Taken: Bran \d+%, Yeva \d+%$/.test(l))) out.push('the seats read ' + JSON.stringify(risk.filter((l) => /Damage Taken/.test(l))) + ', want Bran and Yeva, never Maelis 0%');
    if (!X.W.rulesLines(kept, null).some((l) => l.text === 'Power Strike used 6,573 times, for 100% of damage dealt' || /^Power Strike used 6,573 times/.test(l.text))) out.push('a count over a thousand reads ' + JSON.stringify(X.W.rulesLines(kept, null)[0]));
    const alone = X.W.riskLines(X.HR.reportFacts(X.RS.reportFrom(Object.assign({}, SERVER, { low: { pm: 900, by: 'rat', blow: 'basic', at: START }, close: 0 })), {}), null).map((l) => l.text);
    if (alone[0] !== 'Safe' || alone[2] !== 'Never under 25% health') out.push('CONTROL: a hunt with no death reads ' + JSON.stringify(alone.slice(0, 3)));
    /* QA-LATE-1211 d: "Lowest health 44%" (the viewed hero's) stood beside "Retreated 12+ times (last Wren at 28%)" (the party's) with no
       scope word. A party's card names the hero on its own lowest health and the party on the falls; a hero alone keeps the bare words. */
    const falls = [400, 280].map((pm, i) => ({ at: START + (i + 1) * 300000, from: 640, to: 622, hero: 1, pm, monster: 'rat', name: 'Yeva' }));
    const scaled = (over) => X.HR.reportFacts(X.RS.reportFrom(Object.assign({}, SERVER, { close: 0, deep: 650 }, over)), { hunt: MUSTER, risk: 'steady', step: 632, enteredMs: START });
    const hurt = scaled({ low: { pm: 440, by: 'rat', blow: 'basic', at: START }, falls }), quiet = scaled({ low: null, falls: [] });
    const said = (f, who) => X.W.riskLines(f, null, null, who).map((l) => l.text);
    const party = said(hurt, 'Bran'), solo = said(hurt, ''), calm = said(quiet, 'Bran');
    if (party[1] !== "Bran's Lowest Health: 44% (Giant Rat)" || !party.includes('The party retreated 2 times, last when Giant Rat took Yeva to 28% health')) out.push('a party\'s card names no scope: ' + JSON.stringify(party.slice(0, 4)));
    if (calm[1] !== 'Bran took no damage' || !calm.includes('The party never retreated')) out.push('a party\'s quiet card reads ' + JSON.stringify(calm.slice(0, 4)));
    if (solo[1] !== 'Lowest Health: 44% (Giant Rat)' || !solo.includes('Retreated 2 times, last when Giant Rat took Yeva to 28% health')) out.push('a hero alone reads ' + JSON.stringify(solo.slice(0, 4)));
    if (party.concat(calm).some(unplain)) out.push('a scoped line is not a label: ' + JSON.stringify(party.concat(calm).filter(unplain)));
    /* ...the scope is the hero's name on a party's card: the window's party table standing (an ended card), or the report's own seats (the
       2026-12-11 render: a LIVE party card, no table, read "Lowest Health: 21%" over "Retreated 9 times (last Brask at 16%)" and "Party healing") */
    const scope = [X.W.partyScopeName(kept, 'Bran'), X.W.partyScopeName(hurt, 'Bran'), X.W.partyScopeName(hurt, 'Bran', true), X.W.partyScopeName(kept, ''), X.W.partyScopeName(null, 'Bran')];
    if (JSON.stringify(scope) !== JSON.stringify(['Bran', '', 'Bran', '', ''])) out.push('the card\'s scope reads ' + JSON.stringify(scope) + ', want a party\'s report (two seats hurt) or table named, a hero alone not');
    const live = said(kept, X.W.partyScopeName(kept, 'Bran'));
    if (live[1] !== "Bran's Lowest Health: 90% (Giant Rat)") out.push('a live party card reads ' + JSON.stringify(live.slice(0, 2)));
    /* ...and the card hands its report the hero's name and whether its party table stands */
    const win = readFileSync(join(X.ROOT, 'src/shell/windows/hunt-summary.js'), 'utf8');
    if (!win.includes("x.report) || null, nameOf(cs) || '', crew.length > 1);") || !win.includes('ctx.doc, crew, partySpotHead(cur.hunt), partyTimes(cs, cur, ctx.peers(), summariesOf));')) out.push('the end card does not name its hero on a party\'s report');
    const blocks = readFileSync(join(X.ROOT, 'src/shell/hunt-report.js'), 'utf8');
    if (!blocks.includes('cur ? cur.xpH : null, cur, partyScopeName(r, name, party))')) out.push('the report block does not scope its risk lines by partyScopeName');
    return out;
  },
  'HR-LIVE': async (X) => {
    const out = [], RL = await import(pathToFileURL(join(X.ROOT, 'src/shell/windows/report-live.js')).href);
    const NOW = '2026-11-22T10:00:00.000Z', PID = '00000000-0000-4000-8000-00000000000a';
    const view = (kills, xp, coins, loot) => ({ kills, xp: { level: xp }, coins, loot_value: 10 * loot, balance: coins + 10 * loot, waste: 0, supplies: {}, taken: {}, dealt: {}, loot: { rat_tail: loot } });
    const analyzer = (kills, xp) => ({ hunt_ms: 600000, hero: view(kills, xp, 40, 3), party: view(kills, 4 * xp, 160, 12), session: { id: 's7', hunt: MUSTER, settled_to: NOW } });
    const seats = [0, 1].map((n) => ({ seat: n, name: 'Hero ' + n, level: 9, weapon: 'shield', hunting: true, unit: n + 1, hp: 100, hp_max: 100, away: false }));
    const hero = (slot, kills, xp) => { const s = { now: NOW, party: { id: PID, hunt: MUSTER, max: 4, leader_seat: 0, self_seat: slot, members: seats }, hunt_analyzer: analyzer(kills, xp) }; return { slot, read: (k) => s[k], serverNow: () => Date.parse(NOW), record: { residue: {} } }; };
    const lead = hero(0, 20, 900), mate = hero(1, 7, 300), card = (kills, xp, ms, more) => Object.assign({ hunt: MUSTER, kills, xp, gold: 10, ms, live: true, saved: 1000000 + ms }, more);
    const cur = card(20, 900, 600000), cards = new Map([[0, cur], [1, card(7, 300, 200000)]]);
    const say = (peers, c = cur, l = cards) => { const r = RL.toldOf({ character: lead, peers: () => peers }, c, l); return r.list.map((x) => [x.kills, x.xp, x.gold].join('/')).join(' ') + ' ' + (r.loot ? r.loot.map((x) => x.item + x.count).join() : 'cards'); };
    const got = { all: say([lead, mate]), friend: say([lead]), over: say([lead, mate], card(20, 900, 600000, { live: false })) };
    const want = { all: '20/3600/160 rat_tail12', friend: '20/900/40 7/300/10 cards', over: '20/900/10 7/300/10 cards' };
    for (const k of Object.keys(want)) if (got[k] !== want[k]) out.push('the totals of ' + k + ' read ' + got[k] + ', want ' + want[k]);
    /* the hero on screen fell and rejoined: the party's kills, XP and time are the party's own, never cut to the hours since it came back (played 2026-12-25) */
    const rejoined = Object.assign({}, lead, { read: (k) => (k === 'hunt_analyzer' ? { ...lead.read(k), party: { ...lead.read(k).party, hunt_ms: 21600000, room_kills: 990, per_hour: { xp: 600 } } } : lead.read(k)) });
    const whole6h = (peers) => RL.toldOf({ character: rejoined, peers: () => peers }, cur, cards).list.map((x) => [x.kills, x.ms, x.xpH].join('/')).join(' ');
    if (whole6h([rejoined, mate]) !== '990/21600000/600' || !whole6h([rejoined]).startsWith('20/600000/')) out.push('beside a hero who rejoined the party reads ' + whole6h([rejoined, mate]) + ' and with a friend along ' + whole6h([rejoined]));
    const wentIn = (h, at) => Object.assign({}, h, { read: (k) => (k === 'hunt' ? { id: '00000000-0000-4000-8000-00000000000' + h.slot, hunt: MUSTER, entered_at: at, ended_at: null } : h.read(k)) });
    const back8 = wentIn(lead, '2026-11-22T09:00:00.000Z'), stayed = wentIn(mate, '2026-11-22T04:00:00.000Z'), at9 = card(20, 900, 600000, { since: Date.parse('2026-11-22T09:00:00.000Z') });
    const began = [[back8, stayed], [back8]].map((peers) => new Date(RL.sinceOf({ character: back8, peers: () => peers }, at9)).toISOString().slice(11, 16)).join();
    if (began !== '04:00,09:00') out.push('a hero who rejoined says the hunt began at ' + began + ', want the party\'s 04:00, and its own 09:00 with a friend along');
    const even = [RL.evenOf(cards), RL.evenOf(new Map([[0, cur], [1, card(7, 300, 560000)]])), RL.evenOf(new Map([[0, cur], [1, card(7, 300, 20000, { live: false })]]))];
    if (even.join() !== 'false,true,true') out.push('a share of the party shows for ' + even.join() + ', want only saves of one moment (one who fell is not behind)');
    /* played 2026-12-24: the party left, one hero stood in town and the rest were on their way; a hero who stayed out by choice holds nothing for long */
    const out2 = (h, on) => Object.assign({}, h, { read: (k) => (k === 'hunt' ? { id: '00000000-0000-4000-8000-000000000007', hunt: MUSTER, entered_at: '2026-11-22T09:00:00.000Z', ended_at: on ? null : NOW } : h.read(k)) }), left = (more) => card(20, 900, 600000, Object.assign({ live: false, reason: 'left', at: Date.parse(NOW) - 9000 }, more));
    const come = (on, more) => RL.comingHome({ character: lead, peers: () => [lead, out2(mate, on)] }, left(more));
    const waits2 = [come(true), come(false), come(true, { reason: 'stamina' }), come(true, { at: Date.parse(NOW) - 60000 }), come(true, { hunt: 'elsewhere' }), RL.comingHome({ character: lead, peers: () => [lead] }, left())].join();
    /* the 50-party audit's 91: one hero left, the rest hunt on, and its report read a dash for 40 s */
    const goes = (at) => RL.comingHome({ character: lead, peers: () => [lead, Object.assign(out2(mate, true), { leaveAt: () => at })] }, left());
    if (goes(null) || !goes(Date.parse(NOW) + 5000)) out.push('a report waits for a party that hunts on, or not for one coming home: ' + [goes(null), goes(Date.parse(NOW) + 5000)]);
    if (waits2 !== 'true,false,false,false,false,false') out.push('the totals wait for a hero on its way: ' + waits2);
    if (!/told: sums, coming: newest && !end && comingHome\(ctx, cur\)/.test(readFileSync(join(X.ROOT, 'src/shell/windows/report-stage.js'), 'utf8'))) out.push('the report never asks whether the party is home');
    /* H138: a hero who went back in with Rejoin Party is hours behind the one who stayed; the moment of the save is what counts, never the length of the hunt */
    const back = [600000, 200000].map((at) => RL.evenOf(new Map([[0, cur], [1, card(348, 9000, 8100000, { saved: 1000000 + at })]])));
    if (back.join() !== 'true,false') out.push('beside a hero who stayed hours longer the saves are one moment\'s: ' + back.join());
    if ([RL.counted(card(0, 0, 9000)), RL.counted(card(0, 0, 9000, { healed: 4 })), RL.counted(card(0, 0, 9000, { live: false }))].join() !== 'false,true,true') out.push('a hero before its first save counts as told (T108)');
    /* WITH A FRIEND ALONG (hunting review 2026-12-23 H128, H129): a third seat is another account's. Each own hero counts what the kills since the save paid it, a hero left
       on an old save is read once for each save of the hero on screen, and no hero has a part "of Party Total" */
    const HL = await import(pathToFileURL(join(X.ROOT, 'src/hunt-view/hud-ledger.js')).href), asked = [];
    const three = seats.concat({ seat: 2, name: 'Friend', level: 9, weapon: 'shield', hunting: true, unit: 3, hp: 100, hp_max: 100, away: false });
    const sat = (h, live) => { const r = h.read; return Object.assign({}, h, { read: (k) => (k === 'party' ? Object.assign({}, r(k), { members: three }) : r(k)), load: () => { asked.push(h.slot); return Promise.resolve(true); } }, live); };
    const gains = { lx: 50, kills: { rat: 2 }, coin: {} }, seen = sat(lead, { liveLink: { engine: { gainsSince: () => ({ figures: () => HL.gainsFigures(gains) }) } } }), other = sat(mate, null);
    const ctx = (peers) => ({ character: seen, peers: () => peers }), even2 = new Map([[0, cur], [1, card(7, 300, 590000)]]), both = RL.toldOf(ctx([seen, other]), cur, even2).list.map((x) => x.kills + '/' + x.xp).join(' ');
    if (both !== '22/950 9/350') out.push('with a friend along the two heroes read ' + both + ', want 22/950 9/350');
    for (const l of [cards, cards, even2, new Map([[0, card(24, 990, 690000)], [1, card(348, 9000, 8100000, { saved: 1200000 })]])]) RL.readMates(ctx([seen, other]), cur, l);
    RL.readMates({ character: lead, peers: () => [lead, Object.assign({}, mate, { load: () => { asked.push('own four'); return Promise.resolve(true); } })] }, cur, cards);
    /* ...and in the player's own four a hero the server saved with the rest, not told here yet: read once, never before the hero on screen has a save (H156) */
    const mine = [lead, sat(mate, null)], fours = { character: lead, peers: () => mine }, before = asked.length, blank = card(0, 0, 9000);
    mine[1].read = mate.read;
    for (const l of [[card(0, 0, 9000), blank], [cur, card(7, 300, 90000)], [cur, blank], [cur, blank]]) RL.readMates(fours, l[0], new Map([[0, l[0]], [1, l[1]]]));
    const dashed = asked.splice(before).length;
    if (dashed !== 1) out.push('an own hero still on a dash was read ' + dashed + ' times, want once after the first save (H156)');
    if (asked.join() !== '1,1') out.push('a hero on an old save was read for ' + (asked.join() || 'nothing') + ', want once for each of two saves');
    if (RL.allOwn(ctx([seen, other])) || !RL.allOwn({ character: lead, peers: () => [lead, mate] }) || !/evenOf\(cards\) && allOwn\(ctx, cards\) && /.test(readFileSync(join(X.ROOT, 'src/shell/windows/report-stage.js'), 'utf8'))) out.push('a part of the party is told with a friend along');
    /* ...nor on the finished hunt's report once the friend has left: its seats that took damage name them (play 2026-12-23) */
    const named = [lead, mate].map((h, n) => Object.assign({}, h, { read: (k) => (k === 'name' ? 'Hero ' + n : h.read(k)) })), alone = { character: named[0], peers: () => named };
    const past = (...names) => new Map([[0, card(20, 900, 600000, { live: false, report: { depth: { took: names.map((n, i) => [n, i, 300]) } } })], [1, card(7, 300, 600000, { live: false })]]);
    const whole = [past('Hero 0', 'Hero 1'), past('Hero 0', 'Hero 1', 'Friend'), past('Hero 0', ''), new Map([[0, cur]])].map((l) => RL.allOwn(alone, l)).join();
    if (whole !== 'true,false,true,true') out.push('a finished hunt is the player\'s own party: ' + whole + ', want the one with a friend in it not');
    return out;
  },
  /* HR-DETAILS (?ui=iron; hunting review 2026-12-23 H48: "Safe", "Never under 25% health", then "The party fell back 5 times ... took Una to 4% health") */
  'HR-DETAILS': async (X) => {
    const out = [], u = (p) => import(pathToFileURL(join(X.ROOT, p)).href), RD = await u('src/shell/windows/report-details.js'), RC = await u('src/shell/windows/report-cards.js'), { ABILITIES } = await u('src/data/abilities.js');
    const rule = (uses, place, fired, why = '', kind = '', pm = -1) => ['r' + place, uses, place, fired, why, kind, pm];
    const rep = (o) => Object.assign({ word: 'safe', low: null, close: 0, dry: [], ranOut: null, deaths: [], rules: [], depth: null }, o);
    const depth = { risk: 'steady', held: 1, deep: 4, of: 20, n: 5, last: ['Una', 40, 'rat'], heal: [['mend', 640], ['cooked_shrimp', 180]], took: [], sup: [[1, 757]] };
    const card = (id, o) => Object.assign({ id, hunt: 'mill_cellar', at: 9000, ms: 9000, xp: 2000, supplies: [], loot: [] }, o);
    const ivo = card('i', { report: rep({ depth, low: [610, 'rat', 'basic'], rules: [rule('spring_tide', 1, 0, 'unlock'), rule('power_strike', 0, 34, '', 'd', 310), rule('cooked_shrimp', 2, 3), rule('thin_turnip_juice', 3, 0, 'never_true')] }),
      supplies: [['cooked_shrimp', 'own', 3]] });
    const hers = Object.assign({}, depth, { sup: [[1, 243], [4, 90]] });
    const una = RC.joinCards(card('u2', { at: 9000, ms: 5000, xp: 500 , report: rep({ low: [400, 'rat', 'basic'], depth: hers }), supplies: [['cooked_shrimp', 'store', 9]] }),
      [card('u2', { at: 9000, ms: 5000, xp: 500, report: rep({ low: [400, 'rat', 'basic'], depth: hers }), supplies: [['cooked_shrimp', 'store', 9]] }),
        card('u1', { at: 3000, ms: 3000, xp: 100, report: rep({ word: 'near', low: [40, 'rat', 'power_strike'], close: 2, dry: [['cooked_shrimp', 180000]] }) })]);
    const party = [{ slot: 0, name: 'Ivo', card: ivo }, { slot: 1, name: 'Una', card: una }];
    const read = (o) => Object.fromEntries(RD.detailsOf(Object.assign({ cur: ivo, party, hero: 0, prev: null, d: depth }, o)).map((s) => [s.id + (s.of ? ' ' + s.of : ''), s.rows.map((r) => r[0] + ' = ' + r[1] + (r[2] ? ' (' + r[2] + ')' : '')).join('; ')]));
    const got = read({}), want = {
      low: 'Ivo = 61% · Giant Rat; Una = 4% · Giant Rat (loss); Times Under 25% Health = 2',
      depth: 'Depth at End = 1; Deepest Depth = 4; Retreats = 5; Last Retreat = Una at 4% Health (loss); Caused By = Giant Rat',
      xp: 'Ivo = 2,000 XP; Una = 600 XP', heal: 'Mend = 64%; Cooked Shrimp = 18%',
      sup: 'Cooked Shrimp = ×12; Cooked Shrimp Ran Out = Una, 3m In (loss); Supply Cost/h at Depth 1 = 1,000 gp',
      'use Ivo': 'Power Strike = ×34 · 31% of Damage; Cooked Shrimp = ×3; Spring Tide = Requires Magic ' + ABILITIES.spring_tide.unlock + ' (off); Thin Turnip Juice = Condition Never Met (off)',
    };
    for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) if (got[k] !== want[k]) out.push('Details\' ' + k + ' reads "' + got[k] + '", want "' + want[k] + '"');
    /* a hero alone has no table of heroes' XP and no name over its abilities; a slot changed since the last hunt here says what it was */
    const was = rep({ rules: [['old', 'power_strike', 0, 9, '', 'd', 200]] }), solo = read({ party: [party[0]], prev: was });
    if (solo.xp || !/; Slot 1 Changed To = Power Strike$/.test(solo.use || '')) out.push('a hero alone reads ' + JSON.stringify([solo.xp, solo.use]));
    /* WHO LEFT, WHEN AND WHY (owner 2026-12-23: one hero of four hunted on alone all night and no report said so): in the order they went, the ones still out
       last; a companion known only by another card's `ends`; nothing at all for a party that went home as one */
    const endOf = (await u('src/hunt-view/summary-model.js')).endLabel, HT = await u('src/shell/hunt-times.js'), H1 = 3600000, end = (n, o) => ({ name: n, card: card(n, Object.assign({ at: 9 * H1, ms: 3 * H1 }, o)) }), says = (party, out) => HT.timesOf({ cur: party[0].card, party, out }).map((r) => r.join(': ')).join(' | ');
    const died = end('Una', { at: 2 * H1, ms: 1.5 * H1, reason: 'died' }), bag = end('Ivo', { reason: 'bag_full', ends: [['Rook', 'left', H1, 1.5 * H1], ['Una', 'died', 1.5 * H1, 2 * H1 + 400]] });
    for (const [what, is, wants] of [['a death, a full bag, a friend who left and one still out', says([bag, died], ['Shoota']), 'Rook: 1h · Left the hunt | Una: 1h 30m · Died | Ivo: 3h · Bag full | Shoota: Hunting'],
      ['one death that brought everyone back', says([end('Ivo', { reason: 'party_member_died' }), end('Una', { reason: 'died' })]), 'Una: 3h · Died | Ivo: 3h · Returned with party'],
      ['a party that went home as one', says([end('Ivo', { reason: 'stamina' }), end('Una', { reason: 'stamina' })]), ''], ['a hero alone', says([end('Ivo', { reason: 'died' })]), '']]) if (is !== wants) out.push('Time in Hunt for ' + what + ' reads ' + JSON.stringify(is) + ', want ' + JSON.stringify(wants));
    /* ...and the top of the report of the hero that stayed says it (the second party audit, 2026-12-27: three bags filled in the first hours, "Ran out of stamina" on top) */
    const stay = card('s', { at: 9 * H1, ms: 9 * H1, reason: 'stamina' }), full = [1, 2, 5].map((h) => card('b' + h, { at: h * H1, ms: h * H1, reason: 'bag_full' }));
    for (const [what, is, wants] of [['three full bags', HT.leftEarly(stay, [stay, ...full]), '3 heroes left early: ' + endOf('bag_full')], ['one full bag in a hunt still on', HT.leftEarly({ ...stay, live: true, reason: '' }, [full[0]]), '1 hero left early: ' + endOf('bag_full')],
      ['a full bag, no Stamina and a death', HT.leftEarly(stay, [full[0], card('n', { at: H1, ms: H1, reason: 'stamina' }), card('d', { at: 2 * H1, ms: 2 * H1, reason: 'died' })]), '1 hero left early: ' + endOf('bag_full') + ' · 1 hero left early: ' + endOf('stamina')],
      ['a party home as one', HT.leftEarly(stay, [stay, card('x', { at: 9 * H1, ms: 9 * H1, reason: 'stamina' })]), ''], ['the hero whose bag filled', HT.leftEarly(full[0], [stay, full[0]]), '']]) if (is !== wants) out.push('Left early for ' + what + ' reads ' + JSON.stringify(is) + ', want ' + JSON.stringify(wants));
    if (Object.keys(read({ party: [{ slot: 0, name: 'Ivo', card: card('n', {}) }], d: null })).length) out.push('a hunt with nothing counted has Details');
    return out;
  },
  /* HR-ROOM (?ui=iron; final play-through 2026-12-22 f06): the report's left column shows what it holds while the World has room */
  'HR-ROOM': async (X) => {
    const out = [], { leftRoom } = await import(pathToFileURL(join(X.ROOT, 'src/shell/windows/hunt-summary-iron.js')).href);
    if (leftRoom(321, 725, 188) !== 509) out.push('at 1366 the report\'s column stays ' + leftRoom(321, 725, 188) + ' px tall with 188 px of World under the window, not 509');
    if (leftRoom(321, 400, 188) !== 400 || leftRoom(509, 400, 0) !== 400) out.push('the column grows past what it holds, or never gives it back: ' + [leftRoom(321, 400, 188), leftRoom(509, 400, 0)]);
    if (leftRoom(321, 725, -20) !== 321) out.push('a window already at the World\'s edge grows ' + leftRoom(321, 725, -20));
    /* ...and gives the room back as drawn (final walkthrough 2026-12-22 #9): a column grown once reads scrollHeight as full, so it is its rows' height that
       shrinks it; the report then scrolled with its header cut and an empty band under the foot */
    const { growLeft } = await import(pathToFileURL(join(X.ROOT, 'src/shell/windows/hunt-summary-iron.js')).href);
    const left = { clientHeight: 509, scrollHeight: 509, children: [{ offsetTop: 0, offsetHeight: 300 }, { offsetTop: 300, offsetHeight: 100 }] };
    let most = '', above = '';
    const world = { clientHeight: 700 }, win = { offsetHeight: 600, parentElement: world, style: { maxHeight: '', getPropertyValue: (k) => ({ '--hs-most': most, '--hs-above': above })[k] || '', setProperty: () => {} } }, body = { scrollHeight: 600, clientHeight: 560 };
    const cols = { ownerDocument: { defaultView: { getComputedStyle: () => ({ marginBottom: '0px' }) } }, clientHeight: 509, style: { minHeight: '509px' }, classList: { contains: () => true }, querySelector: (q) => (/rr-left/.test(q) ? left : null), closest: (q) => (q === '.hs-win' ? win : body) };
    growLeft(cols);
    if (cols.style.minHeight !== '400px') out.push('a column grown once keeps ' + cols.style.minHeight + ' for 400 px of rows');
    /* ...and under a hunt's bar it grows no further than the bar leaves (2026-12-23: Details open in a hunt scrolled the report's header away) */
    left.children[1].offsetHeight = 900; body.clientHeight = 600; win.offsetHeight = 540; most = '560px';
    growLeft(cols);
    if (cols.style.minHeight !== '529px') out.push('a report under the hunt\'s bar grows its column to ' + cols.style.minHeight + ', want the 20 px the bar leaves');
    win.offsetHeight = 560; body.scrollHeight = 656;
    growLeft(cols);
    if (cols.style.minHeight !== '453px') out.push('a report whose body scrolls 56 px keeps its column at ' + cols.style.minHeight);
    /* ...and one the shell holds above the action bar for a few px asks for nothing past that (hunting review 2026-12-23 H146: 146 px of nothing under a second scrollbar) */
    const { roomFor } = await import(pathToFileURL(join(X.ROOT, 'src/shell/window-fit.js')).href), band = [[669, 0], [700, 0], [717, 0], [718, 0], [700, 690]].map(([h, least]) => roomFor(h, 669, 815, least)).join();
    if (band !== '815,669,669,815,815') out.push('a report of 669, 700, 717 and 718 px, and one whose stage alone takes 690, has the room ' + band);
    left.children[1].offsetHeight = 240; cols.clientHeight = 540; body.clientHeight = 600; body.scrollHeight = 612; win.offsetHeight = 669; win.style.maxHeight = '669px'; most = '815px'; above = '669px';
    growLeft(cols);
    if (cols.style.minHeight !== '528px' || win.style.maxHeight !== '669px') out.push('a report 12 px too tall for the room above the action bar asks for ' + cols.style.minHeight + ' of column, held at ' + win.style.maxHeight + ', want 528px in 669px');
    left.children[1].offsetHeight = 320;
    growLeft(cols);
    /* (the 815 px under the hunt's bar, never no cap: with none it stood over that bar until the shell's next pass, 2026-12-24) */
    if (cols.style.minHeight !== '620px' || win.style.maxHeight !== '815px') out.push('a report 92 px too tall for it asks for ' + cols.style.minHeight + ' held at "' + win.style.maxHeight + '", want 620px in 815px');
    return out;
  },
  'HR-PRESS': async (X) => {
    const css = readFileSync(join(X.ROOT, 'src/styles/report.css'), 'utf8');
    return /\.rr-heroes canvas \{ pointer-events: none; \}/.test(css) ? [] : ['the heroes\' drawings take the presses over them'];
  },

  /* HR-PICK (?ui=iron; the owner's notes replayed 2026-12-23): Bones picked on the first hunt's report stayed picked on The Sewer's, two rows out of
     sight, with a Strongbox leading the shelf */
  'HR-PICK': async (X) => {
    const out = [], u = (p) => import(pathToFileURL(join(X.ROOT, 'src/shell/windows', p)).href), { stagePick } = await u('report-stage.js'), { lootPick } = await u('report-side.js');
    const st = { pick: undefined, opened: [], loot: null, lootLed: null }, row = (it) => ({ it }), all = () => true;
    const paint = (card, items, again = false, held = all) => { stagePick(st, card, [], [], [], again); return lootPick(st, items.map(row), held); };
    if (paint('a', ['bones', 'hide']) !== 'bones') out.push('a first report picks ' + st.loot + ', want the first find');
    if (paint('a', ['box', 'bones']) !== 'bones') out.push('the pick moves to ' + st.loot + ' while the report is being read');
    if (paint('a', ['box', 'bones'], true) !== 'box') out.push('a report opened again keeps ' + st.loot + ', which nobody picked');
    st.loot = 'bones'; st.lootLed = null;
    if (paint('a', ['box', 'bones'], true) !== 'bones') out.push('a report opened again forgets the find the player picked');
    if (paint('b', ['box', 'bones']) !== 'box') out.push('the next hunt\'s report opens on ' + st.loot + ', picked on the last one\'s');
    if (paint('c', ['box', 'bones'], false, (r) => r.it === 'bones') !== 'bones') out.push('a new report leads with ' + st.loot + ', which no hero has any more');
    /* one selection over the Seals and Loot Kept (owner 2026-12-23): the square pressed last, put away by a second press, and the next hunt's report starts over */
    const F = await u('report-find.js'), one = { side: null, pick: 'hat', loot: 'helm', lootLed: 'helm' }, says = (press, want) => { press(); const got = F.sideOf(one, one.side === null) + ' ' + one.pick + ' ' + one.loot; if (got !== want) out.push('the presses leave ' + got + ', want ' + want); };
    says(() => {}, 'seal hat helm');
    says(() => F.pickFind(one, 'helm'), 'loot hat helm');
    says(() => F.pickFind(one, 'bones'), 'loot hat bones');
    says(() => F.pickFind(one, 'bones'), 'none hat bones');
    says(() => F.pickPiece(one, 'hat'), 'seal hat bones');
    says(() => F.pickPiece(one, 'cloak'), 'seal cloak bones');
    says(() => F.pickPiece(one, 'cloak'), 'none cloak bones');
    says(() => { F.pickSeals(one, 'seal'); F.pickSeals(one, 'seal'); }, 'seal seal bones');
    const loreOf = () => F.findFacts(F.findOf({ it: 'silk_thread', n: 5 })).rules.map((r) => r.text).join(' ');   // its row in the data has no full stop (played 2026-12-23)
    for (let k = 0; k < 100 && !loreOf(); k++) await new Promise((r) => setTimeout(r, 20));   // the lines load for the first card that asks (item-flavour-door.js)
    const lore = loreOf();
    if (!/ Lathe\.$/.test(lore)) out.push('a find\'s lore ends ' + JSON.stringify(lore.slice(-24)) + ', without its full stop');
    if (F.sideOf({ side: null }, false) !== 'loot') out.push('with nothing on the stage the find that leads is not ringed');
    st.side = 'none'; paint('d', ['box']); if (st.side !== null) out.push('the next hunt\'s report keeps the last one\'s pick put away');
    return out;
  },
  /* THE REPORT NEVER HOLDS THE PAGE (2026-12-27: 390 ms as it opened on a geared four, then 105 ms of every 250 while it stood open) */
  'HR-OPEN': async (X) => {
    const out = [], u = (p) => import(pathToFileURL(join(X.ROOT, p)).href);
    const { upgradePlan } = await u('src/shell/upgrade-plan.js'), { judgeFor } = await u('src/shell/loot-for.js');
    const hero = (level, weapon = 'bronze_sword') => ({ bag: [{ id: 'steel_sword', qty: 1 }], equipment: { weapon }, skills: null, level, pieces: null, free: [], prefer: null, chosen: null });
    const one = upgradePlan(hero(60));
    if (one.picks.map((p) => p.id).join() !== 'steel_sword') out.push('CONTROL: a Level 60 hero with a Bronze Sword is not offered the Steel one');
    if (upgradePlan(hero(60)) !== one) out.push('Equip Upgrades is worked out again though nothing moved');
    if (upgradePlan(hero(5)).picks.length || upgradePlan(hero(60, 'steel_sword')).picks.length) out.push('a kept plan answers for another Level or another sword');
    /* a find read for a hero: his sections once a record, and again with the next one */
    let reads = 0;
    const cs = { slot: 0, status: 'open', record: {}, serverNow: () => START, read: (k) => { reads++; return cs.now[k]; }, now: { equipment: { weapon: 'bronze_sword' }, level: { level: 60, xp: 0, into: 0, need: 9 } } };
    const first = judgeFor(cs, 'steel_sword'), n = reads;
    judgeFor(cs, 'iron_sword'); judgeFor(cs, 'steel_helm');
    if (!first || first.verdict !== 'upgrade' || !n) out.push('CONTROL: the Steel Sword reads ' + JSON.stringify(first) + ' in ' + n + ' reads');
    if (reads !== n) out.push('every find reads the whole hero again: ' + (reads - n) + ' reads more');
    cs.record = {}; cs.now = { ...cs.now, equipment: { weapon: 'steel_sword' } };
    const next = judgeFor(cs, 'steel_sword');
    if (next && next.verdict === 'upgrade') out.push('a hero who put the sword on is still told it is an upgrade');
    /* the first paint leaves the bags unweighed; each hero is weighed in a task of its own, then the card is painted whole, once */
    const jobs = [], took = [], view = { requestAnimationFrame: (f) => jobs.push(f), setTimeout: (f) => jobs.push(f) };
    const ctx = { character: cs, iron: () => true, doc: { defaultView: view, documentElement: { getAttribute: () => 'iron' } }, peers: () => [cs], refresh: (id) => took.push(id), account: null };
    const sc = { did: new Map(), sold: { id: null, bySlot: {} } }, open = () => X.SUMT.townIn(ctx, cs, sc, 's1');
    if (!open().waits || !open().waits) out.push('the first paint weighs every bag');
    let tasks = 0;
    while (jobs.length && tasks < 20) { jobs.shift()(); tasks++; }
    if (took.join() !== 'hunt-summary' || tasks < 4) out.push('the card is painted whole ' + took.length + ' times, after ' + tasks + ' tasks');
    if (open().waits) out.push('the bags stay unweighed once they are');
    return out;
  },
  'HR-RESIDUE': async (X) => {
    const out = [];
    const f = X.HR.reportFacts(X.RS.reportFrom(SERVER), { deaths: DEATHS, reason: 'heals_out', enteredMs: START });
    const kept = X.HSUM.sanitizeSummary({ id: 's1', hunt: 'mill_cellar', report: f });
    if (JSON.stringify(kept.report) !== JSON.stringify(f)) out.push('the residue changed the facts: ' + JSON.stringify(kept.report));
    const forged = X.HSUM.sanitizeSummary({ id: 's1', report: Object.assign({}, f, { word: 'fine' }) });
    if (forged.report !== null) out.push('a report with no word of the three survived');
    const big = X.HSUM.sanitizeSummary({ id: 's1', report: Object.assign({}, f, {
      rules: Array.from({ length: 40 }, (_, i) => ['r' + i, 'mend', i, 1, '', 'h', 2000]).concat(Array.from({ length: 40 }, (_, i) => ['q' + i, 'mend', i, 1, '', 'h', 5])),
      low: [5000, 'rat', 'basic'], dry: Array.from({ length: 30 }, (_, i) => ['bread', i]) }) });
    if (!big.report || big.report.rules.length > 16 || big.report.low !== null || big.report.dry.length > 8 || big.report.rules.some((r) => r[6] > 1000)) {
      out.push('an oversized report passed: ' + JSON.stringify(big.report).slice(0, 200));
    }
    return out;
  },
  'HR-FELL': async ({ LAST }) => {
    const red = [], hour = 3600000, card = { at: START + 9 * hour, ms: 9 * hour }, of = (depth, at, limit) => LAST.lowerAfter({ depth, at }, [card], limit);
    const got = [of(41, START + hour, 50), of(28, START + hour, 50), of(41, START - hour, 50), of(41, START + hour, 36), of(41, START - 30000, 50), LAST.lowerAfter(null, [card], 50)].join('|');
    if (got !== '36|25|||36|') red.push('the lower limit after a death reads ' + got);
    /* the leader died and went back in: its own card starts after that death, its party's does not (party review 2026-12-30: Hunt Again went back to 120 twice) */
    const back = { at: START + 9 * hour, ms: 2 * hour }, died = { depth: 41, at: START + 6 * hour };
    if (LAST.lowerAfter(died, [back, card], 50) !== 36 || LAST.lowerAfter(died, [back], 50) !== null || LAST.lowerAfter(died, [], 50) !== null) red.push('a death before its hero went back in is not this hunt\'s');
    /* the leader's limit is the party's: the press is the leader's from any of its own heroes, and nobody's under a friend */
    const seat = (slot, me, lead, id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301') => ({ slot, status: 'open', record: { residue: {} }, read: (k) => (k === 'party' ? { id, hunt: null, max: 4, open: false, leader_seat: lead, self_seat: me, members: [{ seat: 0, name: 'A' }, { seat: 1, name: 'B' }] } : null) });
    const lead = seat(0, 0, 0), mate = seat(1, 1, 0), friends = seat(1, 1, 0), alone = { slot: 3, status: 'open', record: { residue: {} }, read: () => null }, held = (cs, all) => { const o = LAST.limitHolder({ character: cs, peers: () => all }); return o ? o.slot : null; };
    const who = [held(lead, [lead, mate]), held(mate, [lead, mate]), held(friends, [friends]), held(mate, [mate, seat(2, 0, 0, '3f2504e0-4f89-41d3-9a0c-0305e82c3302')]), held(alone, [alone])].join();
    if (who !== '0,0,,,3') red.push('the hero whose limit is lowered reads ' + who);
    return red;
  },
  'HR-LAST': async ({ LAST }) => {
    const red = [], at = (h) => new Date(START + h * 3600000).toISOString(), row = (h, xpH, profitH, mode = 'party') => ({ at: at(h), mode, risk: 'steady', ms: 1200000, deep: 12, xpH, profitH });
    const rows = [row(9, 1200, 90), row(8, 5000, 5000, 'solo'), row(7, null, null), row(6, 1000, 100), row(5, 400, 400)];
    const d = LAST.againstLast(rows, START + 9 * 3600000 + 400);
    if (!d || d.xp !== 20 || d.profit !== -10) red.push('the hunt before it reads ' + JSON.stringify(d));
    if (LAST.againstLast(rows, START + 5 * 3600000) || LAST.againstLast(rows, START) || LAST.againstLast(null, START)) red.push('a first hunt is compared with one');
    let asks = 0, again = 0;
    const body = { ok: true, hunts: rows.map((r) => ({ at: r.at, mode: r.mode, risk: r.risk, ms: r.ms, end: null, deep: r.deep, xp_h: r.xpH, profit_h: r.profitH })) };
    const ctx = { character: { slot: 0, status: 'live' }, account: { server: { rpc: async () => { asks++; return { ok: true, body }; } } } };
    const card = { id: 's9', hunt: 'mosslight_glade', at: START + 9 * 3600000, xpH: 1200 }, read = (c, more = []) => LAST.lastLines(ctx, [{ cs: ctx.character, card: c }, ...more], () => { again++; }).map((l) => l[1] + ' ' + l[2]).join(' | ');
    if (read({ ...card, live: true }) || asks) red.push('a running hunt is compared');
    read(card); read(card); await new Promise((ok) => setTimeout(ok));
    if (asks !== 1 || again !== 1) red.push('one report asked ' + asks + ' times and painted again ' + again);
    if (read(card) !== '+20% gold | \u221210% loss') red.push('the rows read "' + read(card) + '"');
    /* the party's sum, whichever hero is on screen (review 2026-12-31: +30% on one hero, +11% on the next); a hero without that hunt before it, no line */
    const one = { rows, at: START + 9 * 3600000 }, two = { rows: [row(9, 1000, 300), row(6.05, 1000, 100)], at: one.at }, both = LAST.partyLast([one, two]), back = LAST.partyLast([two, one]);
    if (!both || both.xp !== 10 || both.profit !== 95 || back.xp !== both.xp || back.profit !== both.profit) red.push('a party reads ' + JSON.stringify([both, back]));
    if (LAST.partyLast([one, { rows: [row(9, 1000, 300)], at: one.at }]) || LAST.partyLast([one, { rows: [row(9, 1000, 300), row(2, 1000, 100)], at: one.at }]) || LAST.partyLast([])) red.push('heroes with different hunts behind them are compared');
    return red;
  },
};

const MUTANTS = [
  ['a death lowers the limit under the safe Depth', 'HR-FELL', 'src/shell/windows/report-last.js', 'Math.max(SAFE_DEPTH, fell.depth - FALLEN.limitDrop)', 'fell.depth - FALLEN.limitDrop'],
  ['another hunt\'s death lowers this one\'s limit', 'HR-FELL', 'src/shell/windows/report-last.js', ' || fell.at < began - EARLY_MS', ''],
  ['the leader\'s death is judged by its newest card', 'HR-FELL', 'src/shell/windows/report-last.js', 'Math.min(...parts.filter', 'Math.max(...parts.filter'],
  ['a member lowers its own limit', 'HR-FELL', 'src/shell/windows/report-last.js', '!seat || seat.isLeader ? cs', 'true ? cs'],
  ['a limit as low already is offered again', 'HR-FELL', 'src/shell/windows/report-last.js', 'return to < limit ? to : null;', 'return to;'],
  ['a hunt alone is the last one of a party', 'HR-LAST', 'src/shell/windows/report-last.js', 'r.mode === mine.mode && ', ''],
  ['a hunt too short for a rate hides the comparison', 'HR-LAST', 'src/shell/windows/report-last.js', ' && r.xpH).sort(', ').sort('],
  ['one hero speaks for the party', 'HR-LAST', 'src/shell/windows/report-last.js', 'const each = list.map(', 'const each = list.slice(0, 1).map('],
  ['the server is asked at every paint', 'HR-LAST', 'src/shell/windows/report-last.js', '!had || had.id !== card.id', 'true'],
  ['a slot that never fired reads its first wait, not its most frequent', 'HR-FACTS', 'src/hunt-view/hunt-report.js', '(best === null || w[why] > w[best])', '(best === null)'],
  /* QA pass 6 */
  ['a locked move reads the mana it was asked first (F14)', 'HR-FACTS', 'src/hunt-view/hunt-report.js', "return 'unlock';", "return '';"],
  ['a party move alone reads "condition never met" (F14)', 'HR-FACTS', 'src/hunt-view/hunt-report.js', "  return o.party === false && partyOnly(r, o.role) ? 'party_only' : '';\n", "  return '';\n"],
  ['a wait the engine counted is thrown away (F14)', 'HR-FACTS', 'src/hunt-view/hunt-report.js', "  if (isObj(w)) return '';\n", ''],
  ['a blocking wait loses to a more frequent wait for a target', 'HR-FACTS', 'src/hunt-view/hunt-report.js', '  if (blocked) return blocked;\n', ''],
  ['the reserve reads "not enough gold"', 'HR-FACTS', 'src/data/text/report.js', "why_gold_short: 'Gold Reserve reached',", "why_gold_short: 'not enough gold',"],
  ['the party ledger reads as one hero healing', 'HR-LEDGER', 'src/shell/hunt-report.js', "d.took.length > 1 ? 'report.ledger_heal_party' : 'report.ledger_heal'", "'report.ledger_heal'"],
  ['a death reads as a fall back', 'HR-CAUSE', 'src/data/text/report.js', "fell_one_died: '{name} was killed by {monster}',", "fell_one_died: 'Retreated once, when {name} was killed by {monster}',"],
  ['the healing share is read off the damage', 'HR-FACTS', 'src/hunt-view/hunt-report.js', "if (nat(healed[uses]) > 0) return ['h', Math.round((healed[uses] * 1000) / Math.max(1, sum(healed)))];", "if (nat(healed[uses]) > 0) return ['h', Math.round((healed[uses] * 1000) / Math.max(1, sum(dealt)))];"],
  ['a dry stack is timed from the epoch, not the hunt', 'HR-WORDS', 'src/hunt-view/hunt-report.js', '[item, start !== null ? Math.max(0, at - start) : -1]', '[item, at]'],
  ['the free analyzer\'s report is not read', 'HR-DOORS', 'src/session/hunt-sections.js', 'report: isObj(s.report) ? s.report : ', 'report: '],
  ['a death\'s hunting time divides the wrong way', 'HR-WORDS', 'src/shell/hunt-report.js', '(xp / xpH) * 3600000', '(xpH / xp) * 3600000'],
  ['the change line forgets the old share', 'HR-WORDS', 'src/hunt-view/hunt-report.js', 'wasPm: then ? then[6] : -1', 'wasPm: -1'],
  ['the residue keeps a forged word', 'HR-RESIDUE', 'src/session/hunt-summaries.js', "if (!isObj(v) || !WORDS.includes(v.word)) return null;", 'if (!isObj(v)) return null;'],
  ['the residue keeps every rule', 'HR-RESIDUE', 'src/session/hunt-summaries.js', "? [p[0], p[1], p[2], p[3], p[4], p[5], p[6]] : null), 16),", "? [p[0], p[1], p[2], p[3], p[4], p[5], p[6]] : null), 99),"],
  ['the cause line names the oldest fall, not the newest', 'HR-CAUSE', 'src/hunt-view/hunt-report.js', 'const f = falls[falls.length - 1];', 'const f = falls[0];'],
  ['the return card counts the whole hunt\'s falls (QA pass 11)', 'HR-CAUSE', 'src/hunt-view/hunt-report.js', 'all.filter((x) => !(x.at <= o.since))', 'all'],
  ['the held depth is the raw step', 'HR-CAUSE', 'src/hunt-view/hunt-report.js', 'held: held ? held.depth : null', 'held: held ? o.step : null'],
  ['the server\'s falls are not read', 'HR-CAUSE', 'src/session/report-sections.js', 'falls: fallsOf(raw.falls)', 'falls: []'],
  ['the ended session\'s stance is not read', 'HR-CAUSE', 'src/hunt-view/summary-model.js', 'riskEnd: id(s.risk_end)', 'riskEnd: null'],
  ['the closed door\'s stance is not read', 'HR-CAUSE', 'src/session/hunt-sections.js', 'riskEnd: word(s.risk_end)', 'riskEnd: null'],
  ['the open hunt ignores the danger section', 'HR-CAUSE', 'src/hunt-view/summary-recorder.js', 'live = p && p.hunt === s.hunt ? p : null', 'live = null'],
  ['the cap is not said', 'HR-CAUSE', 'src/shell/hunt-report.js', 'd.n >= HUNT_REPORT.fallsMax', 'd.n > HUNT_REPORT.fallsMax'],
  ['the residue keeps a step as a depth', 'HR-CAUSE', 'src/session/hunt-summaries.js', 'n >= 1 && n <= of ? n : null', 'n >= 1 ? n : null'],
  ['the return card drops the cause line', 'HR-CAUSE', 'src/shell/windows/away.js', 'depthWords = causeLine(depth);', "depthWords = '';"],
  ['a line joins clauses on a colon (labels, Tyler 2026-11-14)', 'HR-WORDS', 'src/data/text/report.js', "other: '{what} used {n} times, for {pct}% of healing done' }", "other: '{what} used {n} times: it did {pct}% of healing done' }"],
  /* THE LEDGER (19-power-ledger L7) */
  ['a party\'s card says nothing of the XP split', 'HR-LEDGER', 'src/shell/hunt-report.js', "if (Array.isArray(d.took) && d.took.length > 1) out.push(t('report.ledger_xp'));", ''],
  ['a hero alone is told of a split', 'HR-LEDGER', 'src/shell/hunt-report.js', "if (Array.isArray(d.took) && d.took.length > 1) out.push(t('report.ledger_xp'));", "out.push(t('report.ledger_xp'));"],
  ['the coach calls a hunt with a death a fall back', 'HR-CAUSE', 'src/session/tutorial-sections.js', 'r.falls.some((x) => x.pm === 0) ? 0 : r.falls.length', 'r.falls.filter((x) => x.pm > 0).length'],
  ['the healing shares are of the shown sources only', 'HR-LEDGER', 'src/hunt-view/hunt-report.js', '.map(([src, n]) => [src, permille(n, healAll)])', '.map(([src, n], _i, a) => [src, permille(n, a.reduce((x, y) => x + y[1], 0))])'],
  ['the seats are not named by the server', 'HR-LEDGER', 'src/session/report-sections.js', 'took: tookOf(raw.took, raw.seats)', 'took: tookOf(raw.took, null)'],
  ['the supplies read past the deepest depth reached', 'HR-LEDGER', 'src/hunt-view/hunt-report.js', 'Math.min(mid, top)', 'mid'],
  ['the bucket the hunt stands in reads its middle', 'HR-LEDGER', 'src/hunt-view/hunt-report.js', 'heldStep !== null && heldStep >= step && heldStep < step + HUNT_REPORT.supStep', 'false'],
  ['a depth held a moment is said', 'HR-LEDGER', 'src/hunt-view/hunt-report.js', 'x[1] > 0 && (d === heldDepth || x[1] >= HUNT_REPORT.supMinMs))', 'x[1] > 0)'],
  ['the supplies are an hour of the whole hunt', 'HR-LEDGER', 'src/hunt-view/hunt-report.js', 'Math.round((g * 3600000) / ms)', 'Math.round(g)'],
  ['the residue drops the ledger', 'HR-LEDGER', 'src/session/hunt-summaries.js', "heal: pairs(v.heal, (p) => (Array.isArray(p) && id(p[0]) && pm(p[1]) ? [p[0], p[1]] : null), 8),", 'heal: [],'],
  ['an attack met counts as landed (HR-LEDGER)', 'HR-LEDGER', 'src/hunt-view/hunt-report.js', "Math.max(0, (met[id] || 0) - (beat[id] || 0))", '(met[id] || 0)'],
  ['the return card shows no ledger', 'HR-LEDGER', 'src/shell/windows/away.js', 'const ledger = depthWords ? ledgerLines(depth) : [];', 'const ledger = [];'],
  ['the end card shows no ledger', 'HR-LEDGER', 'src/shell/hunt-report.js', '  if (cause.length) for (const l of ledgerLines(r.depth)) out.push({ text: l });', ''],
  /* QA pass 9: the whole hunt's supplies an hour beside the depth line's */
  ['the supplies are said twice (QA pass 9)', 'HR-LEDGER', 'src/shell/hunt-report.js', '  const saidByDepth = !!d && Array.isArray(d.sup) && d.sup.length > 0;', '  const saidByDepth = false;'],
  ['the end card says the supplies twice (QA pass 9)', 'HR-LEDGER', 'src/shell/hunt-report.js', 'for (const l of earnedParts(rates, r.depth)) out.push({ text: l });', 'for (const l of earnedParts(rates)) out.push({ text: l });'],
  ['the return card says the supplies twice (QA pass 9)', 'HR-LEDGER', 'src/shell/windows/away.js', 'earnedLine(earnRatesOf(cs, a.session), depth)', 'earnedLine(earnRatesOf(cs, a.session))'],
  /* QA pass 14 */
  ['a party\'s death leaves the leader\'s word Safe', 'HR-PARTY', 'src/hunt-view/hunt-report.js', "word: died.length ? 'near' : riskWord(", 'word: riskWord('],
  ['the leader\'s card says Never under 25% beside a death', 'HR-PARTY', 'src/shell/hunt-report.js', ": died || t('report.close_none') });", ": t('report.close_none') });"],
  ['the residue forgets the party\'s deaths', 'HR-PARTY', 'src/session/hunt-summaries.js', '...(Array.isArray(v.died) && v.died.length', '...(false && v.died.length'],
  ['a seat that took nothing reads 0%', 'HR-PARTY', 'src/hunt-view/hunt-report.js', '.map(([seat, n, name]) => [name || \'\', seat, permille(n, tookAll)]).filter((x) => x[2] > 0);', '.map(([seat, n, name]) => [name || \'\', seat, permille(n, tookAll)]);'],
  ['a count over a thousand has no comma', 'HR-PARTY', 'src/shell/hunt-report.js', '{ count: n, n: whole(n), what: what(uses), pct: pct(pm) }', '{ count: n, n, what: what(uses), pct: pct(pm) }'],
  /* qa-late-1211 d */
  ['a party\'s card names no hero on its lowest health', 'HR-PARTY', 'src/shell/hunt-report.js', '  out.push({ text: who ? (low ?', '  out.push({ text: false ? (low ?'],
  ['a party\'s falls read as one hero\'s', 'HR-PARTY', 'src/shell/hunt-report.js', 'const cause = causeParts(r.depth, !!who);', 'const cause = causeParts(r.depth);'],
  ['the party\'s fall words never picked', 'HR-PARTY', 'src/shell/hunt-report.js', " + (party ? '_party' : '')];", '];'],
  ['the end card hands its report no name', 'HR-PARTY', 'src/shell/windows/hunt-summary.js', "x.report) || null, nameOf(cs) || '', crew.length > 1);", "x.report) || null, '', crew.length > 1);"],
  ['the end card never says its party table stands', 'HR-PARTY', 'src/shell/windows/hunt-summary.js', "x.report) || null, nameOf(cs) || '', crew.length > 1);", "x.report) || null, nameOf(cs) || '', false);"],
  ['a live party card names no scope (its report\'s seats unread)', 'HR-PARTY', 'src/shell/hunt-report.js', '(party || (!!r && !!r.depth && Array.isArray(r.depth.took) && r.depth.took.length > 1))', '(party)'],
  ['a hero alone\'s card is named too', 'HR-PARTY', 'src/shell/hunt-report.js', 'return name && (party ||', 'return name && (true ||'],
  ['the report block takes the name unscoped', 'HR-PARTY', 'src/shell/hunt-report.js', 'cur ? cur.xpH : null, cur, partyScopeName(r, name, party))', 'cur ? cur.xpH : null, cur, name)'],
  ['the report\'s column stays the stage\'s height (f06)', 'HR-ROOM', 'src/shell/windows/hunt-summary-iron.js', 'Math.round(row + Math.min(Math.max(0, spare), rows - row))', 'Math.round(row)'],
  ['only the hero on screen is told under Details (H48)', 'HR-DETAILS', 'src/shell/windows/report-details.js', 'const told = party.filter((x) => reported(x.card));', 'const told = party.slice(0, 1).filter((x) => reported(x.card));'],
  ['a friend who went home first is left out of Time in Hunt', 'HR-DETAILS', 'src/shell/hunt-times.js', 'of c.ends || []) {', 'of []) {'],
  ['one end read on two cards stands twice', 'HR-DETAILS', 'src/shell/hunt-times.js', 'Math.abs(r.at - at) < SAME_MS)) gone', 'r.at === at)) gone'],
  ['the top of the report never says who left early', 'HR-DETAILS', 'src/shell/hunt-times.js', 'cur.at - c.at >= SAME_MS)) why', 'false)) why'],
  ['a hero still out is not told', 'HR-DETAILS', 'src/shell/hunt-times.js', '    ...on.map((r)', '    ...[].map((r)'],
  ['the session a hero fell in is left out of its lowest health', 'HR-DETAILS', 'src/shell/windows/report-details.js', '(b[0] < a[0] ? b : a)', '(b[0] > a[0] ? b : a)'],
  ['an ability never used gives no reason', 'HR-DETAILS', 'src/shell/windows/report-details.js', "WHY.includes(why) ? t('early.rd_why_' + why) : ", ''],
  ['what ran out names no hero', 'HR-DETAILS', 'src/shell/windows/report-details.js', "t('early.rd_dry_at', { name, time: shortTime(ms) })", 'shortTime(ms)'],
  ['the report grows past what a hunt\'s bar leaves', 'HR-ROOM', 'src/shell/windows/hunt-summary-iron.js', "px('--hs-most') || world.clientHeight - 16", 'world.clientHeight - 16'],
  ['the report grows past the action bar it is held above (H146)', 'HR-ROOM', 'src/shell/windows/hunt-summary-iron.js', "roomFor(rest + rows, px('--hs-above') || whole, whole, least)", 'whole'],
  ['a stage that cannot shrink is held above the action bar', 'HR-ROOM', 'src/shell/window-fit.js', ' && least <= above ? above', ' ? above'],
  ['a report held above the action bar never lets go', 'HR-ROOM', 'src/shell/windows/hunt-summary-iron.js', "if (room === whole && frame.style.maxHeight) frame.style.maxHeight = px('--hs-most') ? whole + 'px' : '';", ''],
  ['a report that grows has no cap for a moment', 'HR-ROOM', 'src/shell/windows/hunt-summary-iron.js', "px('--hs-most') ? whole + 'px' : ''", "''"],
  ['a Depth\'s Supply Cost is one hero\'s', 'HR-DETAILS', 'src/shell/windows/report-details.js', 'gold(each.reduce((n, x) => n + x[1], 0))', 'gold(each[0][1])'],
  ['the report grows past the World', 'HR-ROOM', 'src/shell/windows/hunt-summary-iron.js', 'Math.round(row + Math.min(Math.max(0, spare), rows - row))', 'Math.round(rows)'],
  ['the drawings cover the presses', 'HR-PRESS', 'src/styles/report.css', '.rr-heroes canvas { pointer-events: none; }', '.rr-heroes canvas { }'],
  ['the last report\'s find stays picked on the next one', 'HR-PICK', 'src/shell/windows/report-stage.js', 'st.loot = null; st.side = null;', 'st.side = null;'],
  ['a find\'s lore ends without its full stop', 'HR-PICK', 'src/shell/windows/report-find.js', ".replace(/([^.!?])$/, '$1.')", ''],
  ['a Rare pressed again stays on the sheet', 'HR-PICK', 'src/shell/windows/report-find.js', 'st.side === null && st.pick === id', 'false'],
  ['a report opened again keeps a find nobody picked', 'HR-PICK', 'src/shell/windows/report-stage.js', 'if (again && st.loot === st.lootLed) st.loot = null;', ''],
  ['a find no hero has leads a new report', 'HR-PICK', 'src/shell/windows/report-side.js', '(kept.find(held) || kept[0]', '(kept[0]'],
  ['the running report sums each hero\'s last save (H32)', 'HR-LIVE', 'src/shell/windows/report-live.js', 'const view = whole ? partyNow(cs, a.party) : heroNow(cs, a.hero)', 'const view = heroNow(cs, a.hero)'],
  ['the party of a hero who rejoined is told over that hero\'s hours', 'HR-LIVE', 'src/shell/windows/report-live.js', 'serverNowOf(cs), whole)', 'serverNowOf(cs))'],
  ['...and with that hero\'s kills', 'HR-LIVE', 'src/session/hunt-sections.js', 'num(v.room_kills) ?? hero.kills', 'hero.kills'],
  ['the hunt of a hero who rejoined began when it came back', 'HR-LIVE', 'src/shell/windows/report-live.js', 'return Math.min(cur.since, ', 'return Math.max(cur.since, '],
  ['half the hunt is told while a hero is on its way home', 'HR-LIVE', 'src/hunt-view/summary-recorder.js', 'return !!c && c.hunt === cur.hunt &&', 'return false &&'],
  ['a report waits for a party that hunts on (audit 91)', 'HR-LIVE', 'src/hunt-view/summary-recorder.js', " && (typeof o.leaveAt !== 'function' || o.leaveAt() !== null)", ''],
  ['a friend\'s party reads as this account\'s own', 'HR-LIVE', 'src/shell/windows/report-live.js', '.length >= p.seats.length)', '.length > 0)'],
  ['with a friend along only the hero on screen counts the kills since the save (H128)', 'HR-LIVE', 'src/shell/windows/report-live.js', 'return v ? asCard(mateNow(cs, v.hero), ms) : c;', 'return c;'],
  ['a hero there longer is never on an old save (H138)', 'HR-LIVE', 'src/shell/windows/report-live.js', '.map((c) => c.saved);', '.map((c) => c.ms);'],
  ['a hero on an old save is never read (H128)', 'HR-LIVE', 'src/shell/windows/report-live.js', 'o.load().catch', 'Promise.resolve().catch'],
  ['an own hero on a dash is never read again (H156)', 'HR-LIVE', 'src/shell/windows/report-live.js', ': saved) ||', ': false) ||'],
  ['four own heroes are read at every save', 'HR-LIVE', 'src/shell/windows/report-live.js', '? !own && top', '? top'],
  ['a hero on an old save is read at every paint', 'HR-LIVE', 'src/shell/windows/report-live.js', ' || READ.get(o) === key', ''],
  ['the player\'s two heroes read as the whole party (H129)', 'HR-LIVE', 'src/shell/windows/report-stage.js', 'evenOf(cards) && allOwn(ctx, cards)', 'evenOf(cards)'],
  ['a friend who has left since is forgotten', 'HR-LIVE', 'src/shell/windows/report-live.js', '.every(([name]) => !name || own.includes(name))', '.every(() => true)'],
  ['a share of two moments shows', 'HR-LIVE', 'src/shell/windows/report-live.js', '<= TOGETHER_MS', '<= Infinity'],
  ['Equip Upgrades is worked out at every ask', 'HR-OPEN', 'src/shell/upgrade-plan.js', 'plan = had || freshPlan(o)', 'plan = freshPlan(o)'],
  ['a kept plan forgets the Level', 'HR-OPEN', 'src/shell/upgrade-plan.js', 'const key = JSON.stringify(o)', 'const key = JSON.stringify({ ...o, level: 0 })'],
  ['a find reads the whole hero', 'HR-OPEN', 'src/shell/loot-for.js', '  if (had) return had;\n', ''],
  ['a find is judged by the record before', 'HR-OPEN', 'src/shell/loot-for.js', '.filter((r) => r.record === cs.record)', ''],
  ['the report weighs every bag as it opens', 'HR-OPEN', 'src/shell/windows/hunt-summary-town.js', "return { steps: [], primary: 'again', waits: true };", 'return townOf(ctx, cs, sc, id);'],
  ['the card is never painted whole', 'HR-OPEN', 'src/shell/windows/hunt-summary-town.js', "      view.setTimeout(() => ctx.refresh('hunt-summary'));", ''],
  ['a report with only a low reads as none','HR-FACTS', 'src/session/report-sections.js', "if (!isObj(raw) || !Object.keys(raw).length) return null;", "if (!isObj(raw) || !raw.fired) return null;"],
];

async function runAll(X, only) {
  const fails = [];
  for (const [id, arm] of Object.entries(ARMS)) {
    if (only && id !== only) continue;
    let got;
    /* a throw is HARNESS, never its arm's red (tests/_mutant-verdict.mjs): a crash cannot score a mutant */
    try { got = await arm(X); } catch (e) { fails.push(harnessFail(id, e)); continue; }
    for (const g of got) fails.push(id + ' ' + g);
  }
  return fails;
}

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await runAll(await load(ROOT));
    for (const f of fails) console.log('✗ ' + f);
    console.log(fails.length ? `hunt-report: ${fails.length} RED` : `hunt-report: green (${Object.keys(ARMS).join(', ')})`);
    process.exit(fails.length ? 1 : 0);
  }
  const clean = inMutantBatch() ? [] : await runAll(await load(ROOT));
  if (clean.length) { console.error('hunt-report --mutate: the clean tree is red: ' + clean.join(' | ')); process.exit(2); }
  let escaped = 0, harness = 0;
  /* in batches (tests/_mutant-batch.mjs): 94 planted copies of src in one process took 3 GB, over Node 20's heap on GitHub (run 52086270521) */
  const said = await judgeMutants(MUTANTS, async ([, arm, file, find, repl]) => {
    const dir = mkdtempSync(join(tmpdir(), 'hr-rep-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true, filter: (s) => !/\.(png|webp|jpg|ogg|mp3)$/.test(s) });
      const f = join(dir, file);
      const src = readFileSync(f, 'utf8').split(String.fromCharCode(13)).join('');
      if (src.split(find).length !== 2) return { kind: 'harness', why: `${file} has no single ${JSON.stringify(find.slice(0, 60))}` };
      writeFileSync(f, src.replace(find, () => repl));
      /* caught only by a line its arm named; a throw is HARNESS (exit 2), nothing at all an escape */
      return verdict(await runAll(await load(dir), arm));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  MUTANTS.forEach(([name, arm], i) => {
    const v = said[i];
    if (v && v.kind === 'caught') console.log(`  caught  ${name} (${v.rule}): ${v.line.slice(0, 140)}`);
    else if (!v || typeof v === 'string' || v.kind === 'harness') { console.log(`  HARNESS ${name} (${arm}): ${String((v && v.why) || v).slice(0, 140)}`); harness++; }
    else { console.log(`  ESCAPED ${name} (${arm})`); escaped++; }
  });
  console.log(escaped || harness ? `hunt-report --mutate: ${escaped} ESCAPED, ${harness} HARNESS`
    : `hunt-report --mutate: ${MUTANTS.length}/${MUTANTS.length} caught, each by its named arm`);
  process.exit(escaped ? 1 : harness ? 2 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
