#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gold-estimate.mjs — WHAT AN HOUR OF EACH GROUND PAYS THIS COMPANY, AND WHAT THE HUNT EARNED (lane/gold-per-hour, Tyler 2026-11-22; 12-targets 22.5).
//   src/core/gold-estimate.js (the rule; its SQL twin is generated and pinned by tools/gen-gold-estimate.mjs), src/session/gold-estimate-sections.js
//   (the `gold_estimate` section, read), src/shell/windows/company-pane.js (the Hunts window's line), src/hunt-view/summary-model.js and
//   src/session/hunt-summaries.js (the card keeps the server's per-hour gold and supplies), src/shell/hunt-report.js and
//   src/shell/windows/away.js (the earned line on the report and the return card).
//
//   node tests/gold-estimate.mjs            the guard (pure Node: the real modules over fixture envelopes, no browser, no database)
//   node tests/gold-estimate.mjs --mutate   every planted defect must turn its arm red
//
// mutant-anchors: src/core/gold-estimate.js src/session/gold-estimate-sections.js src/shell/windows/company-pane.js src/hunt-view/summary-model.js src/session/hunt-summaries.js src/shell/windows/away.js src/shell/hunt-report.js
// ci-step: client-guards | Gold an hour - the Hunts window shows the server's estimate, the report and the return card what the hunt earned
// ci-run: node tools/gen-gold-estimate.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-gold-estimate.mjs --selftest
// ci-run: node tests/gold-estimate.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gold-estimate.mjs --mutate
//
//   GE-RULE    the estimate is the measured rows (src/data/ground-pay.js; tests/ground-advice.mjs plays them): the row itself at a measured Level, straight between
//              two, none under the floor, past the last measured Level, off the scale or for no role; a company that opens deeper reads its hold's row, held at
//              both ends; three heroes the mean of two and four; a bar of its own half way to the played one, a hero at a time, and no number shown where that
//              is not within a quarter of both; the pick's number is its next two hours; two figures
//   GE-READ    the section reads exactly what the server sent, and a missing, negative, fractional or string value reads null; a pay under zero is a pay
//   GE-HUNTS   the Hunts window draws "Est. 31,000 Level XP/h · 10,000 gp/h each (before supplies)" under the Risk pick: no "each" alone, "On Steady: " on the
//              other two Risks (it was measured on Steady), and nothing before the section comes or where nobody measured
//   GE-REPORT  the end card keeps the server's per-hour gold and supplies through the residue, and its risk block ends on "Coins and loot/hr: 4,812 · Supplies/hr: 950
//              an hour. Supplies used 950 gold an hour." on a scale ground; the return card says the same, from the stored card or from the
//              analyzer while it reads that session; none off the scale, none for an unrated hunt
//   GE-WORDS   the player sees gold, never the word wage; genre labels (no semicolon or dash; a colon only as Label: value, never joining clauses, Tyler 2026-11-14)
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { harnessFail, verdict } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

async function load(root) {
  const u = (p) => import(pathToFileURL(join(root, p)).href);
  return { GE: await u('src/core/gold-estimate.js'), W: await u('src/core/wage.js'), GES: await u('src/session/gold-estimate-sections.js'),
    PANE: await u('src/shell/windows/company-pane.js'), SM: await u('src/hunt-view/summary-model.js'), HSUM: await u('src/session/hunt-summaries.js'),
    HSEC: await u('src/session/hunt-sections.js'), RS: await u('src/session/report-sections.js'), HR: await u('src/hunt-view/hunt-report.js'),
    REP: await u('src/shell/hunt-report.js'), REC: await u('src/hunt-view/summary-recorder.js'), AWAY: await u('src/shell/windows/away.js'),
    DS: await u('src/session/danger-sections.js'), DD: await u('src/data/danger.js'), GP: await u('src/data/ground-pay.js'), XP: await u('src/core/xp.js'), DG: await u('src/core/hunt/danger.js'), HT: await u('src/data/text/hunts.js'), RT: await u('src/data/text/report.js') };
}

const M = 'muster_barrows';
/* THE FIXTURE ENVELOPE: the sections as hr_state_of sends them (1056 `danger`, 1119 `gold_estimate`) for a Level 63 hero */
const GOLD = Object.freeze({ level: 63, grounds: { [M]: { open: 520, pay: 413, xp: 140000, gold: 7200, cost: 900 } } });
const UNDER = Object.freeze({ level: 30, grounds: { mosslight_glade: { open: 0, pay: 600, xp: 60000, gold: 8400 } } });
const csOf = (sections, cards) => ({ slot: 0, status: 'ready', read: (k) => sections[k], record: { residue: { huntSummaries: cards || [] } } });
const START = Date.UTC(2026, 10, 22, 8, 0, 0);
/* an ended Muster hunt (hr_hunt_view) with its report, and the analyzer's hero with the server's per-hour figures (hr_hunt_stats_of per_hour) */
const REPORT = Object.freeze({ low: { pm: 400, by: 'rat', blow: 'basic', at: START + 60000 }, close: 0, deep: 640, falls: [] });
const HUNT_VIEW = Object.freeze({ session_id: 's7', ended: true, session: { id: 's7', hunt_id: M, ended_at: new Date(START + 7200000).toISOString(),
  entered_at: new Date(START).toISOString(), end_reason: 'stamina', risk_end: 'steady', danger_end: 632, tally: { kills: 50, report: REPORT } } });
const HERO = Object.freeze({ kills: 50, xp: { level: 9000 }, coins: 7000, loot_value: 2624, waste: 1900, balance: 7724,
  per_hour: { xp: 4500, gold: 4812, waste: 950, balance: 3862 } });
/* the earned facts, one a row on the hunt summary (earnedParts); the return card's one line says each as a sentence (earnedLine) */
const EARNED_ROWS = ['Coins and loot per hour: 4,812', 'Supplies bought per hour: 950'];
const EARNED = EARNED_ROWS.map((x) => x + '.').join(' ');

/* the Hunts window's Risk pick, as tests/danger-client.mjs DC-9 draws it: a box with its buttons and lines */
const el = (a = {}) => ({ a: Object.assign({}, a), textContent: '', hidden: false, disabled: false,
  getAttribute(k) { return k in this.a ? this.a[k] : null; }, setAttribute(k, v) { this.a[k] = String(v); }, hasAttribute(k) { return k in this.a; }, removeAttribute(k) { delete this.a[k]; } });
function goldLineOf(X, sections, hunt = M) {
  const lines = { '.hw-stance-note': el(), '.hw-stance-depth': el(), '.hw-stance-gold': el() };
  const box = Object.assign(el(), { querySelectorAll: () => [], querySelector: (q) => lines[q] || null });
  X.PANE.patchStance({ querySelector: () => box }, { character: csOf(sections) }, { hunt, pending: false, follower: false });
  return lines['.hw-stance-gold'].textContent;
}

const ARMS = {
  'GE-RULE': async (X) => {
    const out = [];
    const rows = X.GP.GROUND_PAY[M].four, own = X.GP.GROUND_PAY_OWN[M].four, floor = X.DD.DANGER_GROUNDS[M].floorStep;
    const at = (c) => X.GE.payPm(M, { level: rows[0][0], size: 4, role: null, own: 0, open: floor, ...c });
    const same = (p, w) => !!p && [p.xp, p.gold, p.net].join() === w.join();
    for (const r of rows) {
      if (!same(at({ level: r[0] }), r.slice(1, 4))) out.push('a four new at Level ' + r[0] + ' reads ' + JSON.stringify(at({ level: r[0] })) + ', its row ' + r.slice(1, 4));
      if (!same(at({ level: r[0], open: r[7] }), r.slice(4, 7)) || !same(at({ level: r[0], open: 3999 }), r.slice(4, 7)) || !same(at({ level: r[0], open: 0 }), r.slice(1, 4))) out.push('a four back at Level ' + r[0] + ' reads ' + JSON.stringify(at({ level: r[0], open: r[7] })) + ', its row ' + r.slice(4, 7));
    }
    const [a, b] = rows, mid = Math.floor((a[0] + b[0]) / 2), between = [1, 2, 3].map((k) => a[k] + Math.trunc(((b[k] - a[k]) * (mid - a[0])) / (b[0] - a[0])));
    if (!same(at({ level: mid }), between)) out.push('between Levels ' + a[0] + ' and ' + b[0] + ' it reads ' + JSON.stringify(at({ level: mid })) + ', want ' + between);
    const last = rows[rows.length - 1][0];
    if (at({ level: rows[0][0] - 1 }) || at({ level: last + 1 }) || X.GE.payPm('the_burning_tower', { level: 60, size: 4, role: null, own: 0, open: 0 }) || X.GE.payPm(M, { level: 60, size: 1, role: 'nobody', own: 0, open: 0 })
      || X.GE.payPm('toString', { level: 60, size: 4, role: null, own: 0, open: 0 })) out.push('a pay under the floor, past the last measured Level, off the scale or for no role');
    if (!X.GE.payPm('mill_cellar', { level: 1, size: 1, role: 'tank', own: 0, open: 0 })) out.push('a Level 1 reads nothing in the Cellar, whose first measured Level is 2');
    const two = at({ size: 2 }), three = at({ size: 3 }), four = at({});
    if (!same(three, ['xp', 'gold', 'net'].map((k) => Math.trunc((two[k] + four[k]) / 2)))) out.push('three heroes read ' + JSON.stringify(three) + ', between two ' + JSON.stringify(two) + ' and four ' + JSON.stringify(four));
    const mine = at({ own: 4 }), one = at({ own: 1 });
    const half = (n) => [0, 1, 2].map((k) => rows[0][1 + k] + Math.trunc(Math.trunc((own[0][1 + k] * n) / 4) / 2));
    if (!same(mine, half(4)) || !same(one, half(1))) out.push('bars of their own read ' + JSON.stringify([mine, one]) + ' over ' + JSON.stringify(four) + ', the played bar adds ' + own[0]);
    /* a whole company's own bars worth two fifths of the given one's hour again are no number anyone is sure of; one of four is (since the Level's food, 12-targets
       22.8, a played bar is within it nearly everywhere: the row is found, never named) */
    const odd = Object.keys(X.GP.GROUND_PAY).flatMap((g) => ['four', 'pair'].flatMap((s) => X.GP.GROUND_PAY[g][s].map((r) => ({ g, size: s === 'four' ? 4 : 2, L: r[0] }))))
      .find((r) => { const p = (n) => X.GE.payPm(r.g, { level: r.L, size: r.size, role: null, own: n, open: 4000 }); return p(r.size) && p(r.size).sure === false && p(1).sure === true; });
    const unsure = odd && X.GE.estimate(odd.g, { level: odd.L, size: odd.size, role: null, own: odd.size, open: 4000 });
    if (!odd) out.push('CONTROL: no row holds a bar of its own nobody is sure of');
    if (four.sure !== true || one.sure !== true || !unsure || unsure.xp !== null || unsure.gold !== null || !Number.isInteger(unsure.pay)) out.push('a company nobody is sure of is shown ' + JSON.stringify(unsure) + ' (sure ' + [four.sure, one.sure, mine.sure] + ')');
    const p = rows.find((r) => r[1] + 20 < r[4]), c = { level: p[0], me: p[0] + 4, size: 4, role: null, own: 0, open: floor }, e = X.GE.estimate(M, c), me = c.me;
    const wantXp = X.GE.roundAbout(X.GE.levelXpIn(X.XP.charXpForLevel(me), p[1])), wantGold = X.GE.roundAbout(Math.floor((X.W.wage(c.level) * p[2]) / 1000));
    if (!e || e.open !== floor || e.pay !== Math.trunc((p[1] + p[3] + p[4] + p[6]) / 4) || e.xp !== wantXp || e.gold !== wantGold) out.push('the window is sent ' + JSON.stringify(e) + ', want ' + JSON.stringify({ open: floor, pay: Math.trunc((p[1] + p[3] + p[4] + p[6]) / 4), xp: wantXp, gold: wantGold }));
    /* THE CLIMB (2026-12-22): the hour is walked minute by minute here, each at the rate of the Level the hero has reached; a company told its first
       Level's rate all hour was promised 100,000 where 63,000 was paid. An hour that ends inside its Level is that one rate */
    const rate = (L) => (X.XP.charXpForLevel(L + 1) - X.XP.charXpForLevel(L)) / X.DG.hoursForLevel(L);
    const walk = (xp, pm) => { let at = xp; for (let i = 0; i < 36000; i++) at += (rate(X.XP.charLevelFromXp(Math.floor(at))) * pm) / 36e6; return at - xp; };
    for (const [L, pm] of [[5, 710], [6, 720], [8, 830], [10, 1020], [20, 900], [60, 1000]]) {
      const from = X.XP.charXpForLevel(L), got = X.GE.levelXpIn(from, pm), want = walk(from, pm);
      if (!(Math.abs(got - want) <= want * 0.005)) out.push(`THE CLIMB: an hour at ${pm} of the table from Level ${L} is told ${got}, a minute-by-minute walk pays ${Math.round(want)}`);
    }
    const early = X.GE.estimate('millrace_sewer', { level: 6, me: 6, xp: X.XP.charXpForLevel(6), size: 4, role: null, own: 0, open: 0 });
    if (!(early && early.xp < rate(6) * 0.6)) out.push('THE CLIMB: a new Level 6 four on the Sewer is told ' + (early && early.xp) + ', its first Level\'s rate all hour');
    /* THE STORE'S BILL (1530): gold less net, two figures; a bar of its own is told it only where the bill and what is left both stand within a quarter of
       the given bar's and the played one's, and the XP and gold beside it are shown all the same */
    const bill = X.GE.roundAbout(Math.floor((X.W.wage(c.level) * (p[2] - p[3])) / 1000));
    if (!e || e.cost !== bill || !(bill > 0)) out.push('the bill reads ' + (e && e.cost) + ', want ' + bill);
    const grid = Object.keys(X.GP.GROUND_PAY).flatMap((g) => X.GP.GROUND_PAY[g].four.flatMap((r) => { const o = X.GP.GROUND_PAY_OWN[g].four.find((w) => w[0] === r[0]); return o ? [{ g, r, o }] : []; }));
    let kept = 0, hid = 0;
    for (const { g, r, o } of grid) {
      const est = X.GE.estimate(g, { level: r[0], size: 4, role: null, own: 4, open: 0 });
      if (!est || est.xp === null) { if (est && 'cost' in est) out.push(g + ' ' + r[0] + ': a bill where no number is sure'); continue; }
      const ends = [[r[3], r[3] + o[3]], [r[2] - r[3], r[2] + o[2] - r[3] - o[3]]];
      const near = ends.every(([x, y]) => Math.abs(y - x) / 2 <= Math.abs(x) / 4 && Math.abs(y - x) / 2 <= Math.abs(y) / 4);
      if (near !== ('cost' in est)) out.push(g + ' ' + r[0] + ': a bill between ' + JSON.stringify(ends) + ' reads ' + est.cost);
      if (near) kept++; else hid++;
    }
    if (!kept || !hid) out.push('CONTROL: the played bars keep ' + kept + ' bills and hide ' + hid);
    if (X.GE.estimate(M, { ...c, level: 1 }) !== null) out.push('an estimate under the floor');
    if (X.GE.roundAbout(4886) !== 4900 || X.GE.roundAbout(640) !== 640 || X.GE.roundAbout(12345) !== 12000 || X.GE.roundAbout(99) !== 99 || X.GE.roundAbout(4850) !== 4900) {
      out.push('two figures reads ' + [4886, 640, 12345, 99, 4850].map(X.GE.roundAbout));
    }
    return out;
  },
  'GE-READ': async (X) => {
    const out = [];
    const cs = csOf({ gold_estimate: GOLD });
    if (JSON.stringify(X.GES.estimateOf(cs, M)) !== JSON.stringify({ open: 520, xp: 140000, gold: 7200, cost: 900 }) || JSON.stringify(X.GES.paysOf(cs)) !== JSON.stringify({ [M]: 413 }) || X.GES.goldEstimateLevelOf(cs) !== 63) out.push('the section reads ' + JSON.stringify([X.GES.estimateOf(cs, M), X.GES.paysOf(cs)]));
    for (const bad of [{ xp: -5 }, { xp: 140000.5 }, { xp: '140000' }, { gold: -1 }, { open: null }, { gold: undefined }]) if (X.GES.estimateOf(csOf({ gold_estimate: { level: 63, grounds: { [M]: { ...GOLD.grounds[M], ...bad } } } }), M) !== null) out.push('a bad value reads as pay: ' + JSON.stringify(bad));
    for (const bad of [-1, 1.5, '900', null]) { const e = X.GES.estimateOf(csOf({ gold_estimate: { level: 63, grounds: { [M]: { ...GOLD.grounds[M], cost: bad } } } }), M); if (!e || 'cost' in e) out.push('a bad bill reads ' + JSON.stringify(e)); }
    if (X.GES.estimateOf(csOf({}), M) !== null || X.GES.paysOf(csOf({})) !== null || X.GES.estimateOf(cs, 'the_burning_tower') !== null || X.GES.estimateOf(cs, 'toString') !== null) out.push('no section, another ground or a prototype key reads as pay');
    if (JSON.stringify(X.GES.paysOf(csOf({ gold_estimate: { level: 63, grounds: { a: { pay: -12 }, b: { pay: 1.5 }, c: {} } } }))) !== '{"a":-12}') out.push('the pays read ' + JSON.stringify(X.GES.paysOf(csOf({ gold_estimate: { level: 63, grounds: { a: { pay: -12 }, b: { pay: 1.5 }, c: {} } } }))));
    return out;
  },
  'GE-HUNTS': async (X) => {
    const out = [];
    const on = (risk) => ({ danger: { risk, held: {}, playing: null }, gold_estimate: GOLD });
    const EST = 'About 140,000 Level XP and 7,200 gp an hour, before supplies.';
    const steady = goldLineOf(X, on(null));
    if (steady !== EST || goldLineOf(X, on('steady')) !== EST) out.push('a plan with no Risk reads ' + JSON.stringify(steady));
    for (const r of ['careful', 'bold']) if (goldLineOf(X, on(r)) !== 'On Steady, about 140,000 Level XP and 7,200 gp an hour, before supplies.') out.push(r + ' reads ' + JSON.stringify(goldLineOf(X, on(r))));
    if (goldLineOf(X, { danger: { risk: 'steady', held: {}, playing: null } }) !== '') out.push('a line before the section came');
    if (goldLineOf(X, { gold_estimate: GOLD }) !== '') out.push('a line before the danger section came (no Risk known)');
    if (goldLineOf(X, { danger: { risk: 'steady', held: {}, playing: null }, gold_estimate: UNDER }) !== '') out.push('a line where nobody measured');
    const seats = (n) => ({ id: '11111111-0000-4000-8000-00000000000a', hunt: M, max: 4, open: true, self_seat: 0, leader_seat: 0, members: Array.from({ length: n }, (_, i) => ({ seat: i, name: 'H' + i, level: 63, weapon: 'shield', hunting: false })) });
    const inParty = goldLineOf(X, { ...on('steady'), party: seats(4) }), byItself = goldLineOf(X, { ...on('steady'), party: seats(1) });
    if (inParty !== 'About 140,000 Level XP and 7,200 gp an hour each, before supplies.' || byItself !== steady) out.push('a party reads ' + JSON.stringify([inParty, byItself]));
    return out;
  },
  'GE-REPORT': async (X) => {
    const out = [];
    const cs = csOf({ hunt: HUNT_VIEW });
    const s = X.SM.endedSessionOf(cs);
    const an = X.HSEC.analyzerFrom(csOf({}), { tier: 'basic', session: { id: 's7', hunt: M, report: REPORT }, hero: HERO });
    const f = X.HR.reportFacts(X.RS.reportFrom(REPORT), { hunt: M, risk: 'steady', step: 632, enteredMs: START });
    const card = X.HSUM.sanitizeSummary(X.SM.buildSummary(s, an, [], null, null, null, f));
    if (!card || card.goldH !== 4812 || card.wasteH !== 950) out.push('the card keeps ' + JSON.stringify(card && { goldH: card.goldH, wasteH: card.wasteH }));
    const lines = X.REP.riskLines(card.report, card.xpH, card).map((l) => l.text);
    if (JSON.stringify(lines.slice(-2)) !== JSON.stringify(EARNED_ROWS)) out.push('the risk block ends on ' + JSON.stringify(lines.slice(-2)));
    const cause = X.REP.causeParts(card.report.depth);
    if (!cause.length || !/^Held Depth/.test(cause[0]) || JSON.stringify(lines.slice(-2 - cause.length, -2)) !== JSON.stringify(cause)) out.push('the earned rows do not follow the cause rows: ' + JSON.stringify(lines));
    /* off the scale: no cause line, so no earned line beside a number the Hunts window never showed */
    const tier = X.HR.reportFacts(X.RS.reportFrom(REPORT), { hunt: 'the_burning_tower', risk: null, step: null, enteredMs: START });
    if (X.REP.riskLines(tier, null, card).some((l) => EARNED_ROWS.includes(l.text))) out.push('an earned line off the scale');
    /* the return card: from the stored card, and from the analyzer while it reads the session (no card yet) */
    const back = X.AWAY.awayBlockOf(csOf({}, [card]), { session: 's7', facts: { hunt: M } });
    if (!back.cause.endsWith(' ' + EARNED) || !/^Held Depth/.test(back.cause)) out.push('the return card reads ' + JSON.stringify(back.cause));
    const live = X.REC.earnRatesOf(csOf({ hunt_analyzer: { tier: 'basic', session: { id: 's8', hunt: M }, hero: HERO } }), 's8');
    if (!live || live.goldH !== 4812 || live.wasteH !== 950) out.push('the open hunt reads ' + JSON.stringify(live));
    if (X.REC.earnRatesOf(csOf({ hunt_analyzer: { tier: 'basic', session: { id: 's9', hunt: M }, hero: HERO } }), 's8') !== null) out.push('another session\'s rates were read');
    const unrated = Object.assign({}, HERO); delete unrated.per_hour;
    if (X.REC.earnRatesOf(csOf({ hunt_analyzer: { tier: 'basic', session: { id: 's8', hunt: M }, hero: unrated } }), 's8') !== null) out.push('an unrated hunt has rates');
    if (X.REP.earnedLine({ goldH: 4812, wasteH: null }) !== 'Coins and loot per hour: 4,812.' || X.REP.earnedLine(null) !== '') out.push('no supplies or no rates read wrong');
    const forged = X.HSUM.sanitizeSummary({ id: 's7', goldH: 'lots', wasteH: Infinity });
    if (forged.goldH !== null || forged.wasteH !== null) out.push('the residue kept a forged rate: ' + JSON.stringify(forged));
    return out;
  },
  'GE-WORDS': async (X) => {
    const out = [];
    const words = [X.HT.HUNTS_TEXT.est_hour, X.HT.HUNTS_TEXT.est_steady, X.HT.HUNTS_TEXT.est_each, X.RT.REPORT_TEXT.earned, X.RT.REPORT_TEXT.earned_only, EARNED];
    if (words.some((w) => typeof w !== 'string' || /wage/i.test(w) || /[;—–]/.test(w) || /:\s+[a-z]/.test(w))) out.push('a line says wage or is not plain: ' + JSON.stringify(words));
    return out;
  },
};

const MUTANTS = [
  ['an hour is paid at the Level it starts on (2026-12-22)', 'GE-RULE', 'src/core/gold-estimate.js', 'if (left <= rest) return', 'if (true) return'],
  ['a climbing hero is told its Level\'s start', 'GE-RULE', 'src/core/gold-estimate.js', 'left -= rest; at = next;', 'at = next;'],
  ['a hero under the floor is paid', 'GE-RULE', 'src/core/gold-estimate.js', 'c.level < floor || ', ''],
  ['a Level nobody measured is paid', 'GE-RULE', 'src/core/gold-estimate.js', ' || c.level > rows[rows.length - 1][0]) return null;', ') return null;'],
  ['the reader steps between Levels', 'GE-RULE', 'src/core/gold-estimate.js', 'return (k) => lerp(a[k], b[k], n, d);', 'return (k) => a[k];'],
  ['every company reads its hold (QA pass 12)', 'GE-RULE', 'src/core/gold-estimate.js', 'Math.max(0, c.open - from));', 'span);'],
  ['a new company and an old one read the same hour', 'GE-RULE', 'src/core/gold-estimate.js', 'Math.max(0, c.open - from));', '0);'],
  ['three heroes read the pair', 'GE-RULE', 'src/core/gold-estimate.js', "size === 3 ? ['pair', 'four'] : size === 2", 'size >= 2'],
  ['every bar is the played one (QA pass 12)', 'GE-RULE', 'src/core/gold-estimate.js', 'return v + Math.trunc(more / 2);', 'return v + more;'],
  ['a bar of its own reads the given one', 'GE-RULE', 'src/core/gold-estimate.js', 'return v + Math.trunc(more / 2);', 'return v;'],
  ['an hour nobody is sure of is shown', 'GE-RULE', 'src/core/gold-estimate.js', 'if (k < 2 && !(5 * more <= 2 * v && -4 * more <= v)) sure = false;', ''],
  ['a bill nobody is sure of is shown', 'GE-RULE', 'src/core/gold-estimate.js', '...(p.costSure ?', '...(p.sure ?'],
  ['the bill is asked of what is left alone', 'GE-RULE', 'src/core/gold-estimate.js', ' && nearBoth(base[1] - base[2], adds[1] - adds[2])', ''],
  ['the bill is the gold', 'GE-RULE', 'src/core/gold-estimate.js', '(p.gold - p.net)', 'p.gold'],
  ['a bad bill is read', 'GE-READ', 'src/session/gold-estimate-sections.js', '...(nat(g.cost) ? { cost: g.cost } : {})', 'cost: g.cost'],
  ['the pick reads the first hour alone', 'GE-RULE', 'src/core/gold-estimate.js', 'Math.trunc((p.xp + p.net + h.xp + h.net) / 4)', 'Math.trunc((p.xp + p.net) / 2)'],
  ['the XP is the lowest hero\'s', 'GE-RULE', 'src/core/gold-estimate.js', 'Number.isInteger(c.me) ? c.me : c.level', 'c.level'],
  ['a negative value reads as pay', 'GE-READ', 'src/session/gold-estimate-sections.js', 'const nat = (n) => Number.isSafeInteger(n) && n >= 0;', "const nat = (n) => typeof n === 'number';"],
  ['a pay under zero is dropped', 'GE-READ', 'src/session/gold-estimate-sections.js', 'isObj(g) && Number.isSafeInteger(g.pay))', 'isObj(g) && nat(g.pay))'],
  ['a prototype key reads as a ground', 'GE-READ', 'src/session/gold-estimate-sections.js', "grounds && typeof hunt === 'string' && Object.hasOwn(grounds, hunt) ? grounds[hunt] : null;", "grounds ? grounds[hunt] || { open: 0, xp: 0, gold: 0 } : null;"],
  ['Bold and Careful read Steady\'s hour as their own', 'GE-HUNTS', 'src/shell/windows/company-pane.js', "risk === 'steady' ? 'hunts.est_hour' : 'hunts.est_steady'", "'hunts.est_hour'"],
  ['a party is not told it is a head\'s', 'GE-HUNTS', 'src/shell/windows/company-pane.js', "party && party.seats.length > 1 ? t('hunts.est_each') : ''", "''"],
  ['a hero alone reads each', 'GE-HUNTS', 'src/shell/windows/company-pane.js', "party && party.seats.length > 1 ? t('hunts.est_each') : ''", "t('hunts.est_each')"],
  ['the card keeps the balance as the gold', 'GE-REPORT', 'src/hunt-view/summary-model.js', 'goldH: ph ? ph.goldAndLoot : null', 'goldH: ph ? ph.balance : null'],
  ['the residue drops the gold an hour', 'GE-REPORT', 'src/session/hunt-summaries.js', 'goldH: num(v.goldH)', 'goldH: null'],
  ['the return card drops the earned line', 'GE-REPORT', 'src/shell/windows/away.js', 'earnedLine(earnRatesOf(cs, a.session), depth)', "''"],
  ['the report drops the earned line', 'GE-REPORT', 'src/shell/hunt-report.js', '  if (cause.length) for (const l of earnedParts(rates, r.depth)) out.push({ text: l });\n', ''],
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
    console.log(fails.length ? `gold-estimate: ${fails.length} RED` : `gold-estimate: green (${Object.keys(ARMS).join(', ')})`);
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await runAll(await load(ROOT));
  if (clean.length) { console.error('gold-estimate --mutate: the clean tree is red: ' + clean.join(' | ')); process.exit(2); }
  let escaped = 0, harness = 0;
  for (const [name, arm, file, find, repl] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'gold-est-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true, filter: (s) => !/\.(png|webp|jpg|ogg|mp3)$/.test(s) });
      const f = join(dir, file);
      const src = readFileSync(f, 'utf8').split(String.fromCharCode(13)).join('');
      if (src.split(find).length !== 2) { console.error(`HARNESS: ${file} has no single ${JSON.stringify(find.slice(0, 60))}`); process.exit(2); }
      writeFileSync(f, src.replace(find, () => repl));
      /* caught only by a line its arm named; a throw is HARNESS (exit 2), nothing at all an escape */
      const v = verdict(await runAll(await load(dir), arm));
      if (v.kind === 'caught') console.log(`  caught  ${name} (${v.rule}): ${v.line.slice(0, 140)}`);
      else if (v.kind === 'harness') { console.log(`  HARNESS ${name} (${arm}): ${v.why.slice(0, 140)}`); harness++; }
      else { console.log(`  ESCAPED ${name} (${arm})`); escaped++; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(escaped || harness ? `gold-estimate --mutate: ${escaped} ESCAPED, ${harness} HARNESS`
    : `gold-estimate --mutate: ${MUTANTS.length}/${MUTANTS.length} caught, each by its named arm`);
  process.exit(escaped ? 1 : harness ? 2 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
