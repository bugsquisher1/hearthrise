#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-summary.mjs — THE END-OF-HUNT SUMMARY AND THE DEATH EXPLANATION, IN NODE
//
//   node tests/hunt-summary.mjs             the tests, on the real modules
//   node tests/hunt-summary.mjs --selftest  every planted defect must turn a test red
//
// mutant-anchors: src/hunt-view/death-explain.js src/hunt-view/summary-model.js src/session/hunt-summaries.js src/hunt-view/summary-recorder.js src/session/character-session.js src/session/residue-put.js src/session/residue.js src/shell/back-in-town.js src/shell/next-buy.js src/shell/hunt-list.js src/shell/windows/hunt-summary.js
// mutant-anchors: src/shell/bag-relief.js src/shell/company-chores.js src/shell/crew.js src/shell/windows/away.js src/shell/windows/hunt-summary-lines.js
//
//   D1  a death from a fixture event stream names the killing blows with their
//       amounts, the healing gap, the empty mana, and the heal rule that waited
//   D2  an event id counts once (the same id twice is one hit, not two)
//   D3  events outside the last 10 s are not blamed; with no rule events the
//       explanation still reads, with no rule clause
//   D4  a party wipe explains every hero that fell
//   S1  every END_ORDER reason has a plain sentence
//   S2  the stored history is bounded (8), typed, one entry per session
//   S3  huntSummaries is an allowlisted residue field and a forged value is bounded
//   S4  the summary reads the server's session + analyzer (own vs store supplies)
//       and, for a free character, the session tally
//   S5  Hunt again's arguments are the ended hunt's own
//   S6  a forfeited hunt (the server's `forfeit`) reads why in plain words; a plain server end keeps its own
//   S8  a training session's card is the skill's XP, its levels and the yard's fee (the server's last stop, the tally's XP first),
//       never Monsters / Level XP / Gold zeros; why it ended in the Training window's words; no Hunt again
//   S9  a climb the Burning Tower spat out (a mode whose death takes nothing) reads "Spat out", never "Died", on the card and in Earlier hunts
//   (S7, an ended hunt naming the tier it ran at, left with the tiers: lane/retire-tier-chain 2026-11-26; the card names the ground alone)
//   A1  Hunt again sends ONE hr_hunt_enter with the same ground, set, limits and
//       bag; a call missing its ground sends nothing
//   A9  back into the party's running hunt the press says the seat's word, Rejoin or Join (QA pass 15), never Hunt again
//   A2  an ended session stores its summary ONCE (a second envelope for it adds
//       nothing) and the stored card carries the death explanation
//   A5  a new hunt after an ended one is told once (the shell closes the old summary)
//   A3  a re-read that lands before the debounced residue put keeps the stored
//       card (pending residue outlives a replacing envelope until it is put)
//   T1  BACK IN TOWN (UX flow audit 2026-11-11, flow C): the steps come from the server's sections in the order a player does
//       them, each with its real count and value: Equip names the plan's picks; Sell names every stack the LOOT PLAN marks
//       Sell (never a locked stack, the kit or a stack with no bid, one sale's worth of lines); Deposit names the plan's
//       Deposit stacks with their worth; Bless names the tiers not on, only while the purse covers the next; a step with
//       nothing to do is not listed, and nothing to do at all lists nothing; a FREE Blessing is said on one card a day (critic 1 F20)
//   T2  ONE GOLD PRESS: the first open step is the card's gold press, else Hunt again
//   T3  DONE STAYS: a step pressed on this card that now has nothing left reads Done with the title it was pressed with; one
//       with something left is open again
//   T4  DEPOSIT IS ONE hr_bank_move_many naming the plan's stacks (lane/c-bank-move-many): all of them or none, never a
//       per-stack hr_bank_move; a refusal moves nothing and says so
//   T5  THE NEXT BUY (next-buy.js, lane/a-next-steps; audit 2026-11-15 F12/F20): with gold to spend, ONE line names what the purse covers:
//       a Shop piece better than the worn one (a bare slot first, then the cheapest) ahead of all (the designer's power first, board
//       2026-11-15 F8/F12), then the shelf (T9): the cheapest room rung the
//       house is ready for, the dummy's next skill (a house, nobody on it), the cheapest the purse covers, else the nearest; in label words
//       (Tyler 2026-11-14), never sentences; last on the card, Show its press, never the gold press
//   T6  THE NEXT GROUND (hunt-list.js nextGroundFrom; audit 2026-11-18 A12: on a phone Hunt again kept a hero in the Mill Cellar all night after
//       Level 5 and nothing said so): back from a ground the Hunts list no longer recommends, ONE line names the step up it does recommend, read
//       for the server's Level (its level block, never level_xp) or the party's seats, Show opening that ground; never a step down, never for a
//       ground the list does not hold (the Tower), never the gold press
//   T7  SELL JUNK (balance program L03): the Sell step takes the plan's Sell stacks AND the junk no plan holds (the Shop's own Sell all junk set:
//       never a Material, a locked stack, a planned Deposit, a key, gear or what the House's next step names), ONE sale at the shop's bids, "Sell
//       junk for N" when it is all junk; nothing before the server's plans are read
//   T8  ALWAYS SELL THESE (L03): after that sale, the junk it took with no plan is ONE press (the next gold one) setting the existing per-item plan
//       Sell on each (one hr_loot_rule_set an item, twelve a press), done when the server's re-read plan says Sell; PLAYED on a session: the
//       purse and the bag after the sale are the server's, and the next hunt's junk is the plan's sale
//   T10 THE COMPANY'S ROWS (lane/bag-full-party, QA pass 18 P1-1): Equip, Sell, Always sell and Deposit fold in every other hero of the account home
//       from the same party, one row each with the sums and each hero named, ONE press running each hero's own intent on its own session
//   R1  A RARE FOUND IS TOLD (QA pass 18 P2-5): the card names this hero's Rares and, on the newest card, the crew's on the same ground, with what
//       each Trait does; the away card says what they do too
//   T9  NEXT BUY WALKS THE WHOLE SHELF (L03): after the Shop's gear, each shelf's next rung (rooms, the deed, a chest, the bag, the
//       dummy, a hero slot, a refill after a hunt out of stamina), the cheapest the purse covers, else the nearest with
//       "Need N more"; every price the server's; Show opens where it is bought
//   T11 THE SHOP NAMES THE GOAL (12-targets 26.5 SG-1, next-buy.js shopGoals): the Buy tab's line is the next GOLD buy (the shelf, never a
//       find) and the next hunting block only while the server sells one and the purse holds it, one block row never beside a refill, each
//       Show to where it is bought; nothing before the server's purse is read; labels only
//   T14 IDLE GOLD NAMES THE HALL (newcomer audit v0.3.10): small-change gear yields to the House deed the purse covers (the server's hall_works
//       gate), power leads again once it is owned, and the Shop names the House or the next work the purse covers beside another buy
//   T12 THE ARMORY (designer 2026-12-11, lane/gold-sink): a Level 7 club with 21,590 gold reads "Next buy: Iron Warhammer (21,000 gp, Level 10)",
//       short of it the nearest with how much more, at most three Levels ahead, its own family; the edge sells it at the shown price
//   T12f OUT OF STAMINA, A JOB (Tyler 2026-12-21): a hunt that ended `stamina`, its hero idle and not rested, has Jobs as its first row and Work as
//       the gold press, ahead of the chores (Hunt again is spent); rested, at a job or another end, no such row
// No ?v= on imports here (tests/**).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-5, step "Hunt summary - mutation proof"):
//  The end-of-hunt summary and the death explanation: names the killing
//  blows, an event id counts once, Hunt again is ONE hr_hunt_enter with
//  the same settings, the stored history is bounded.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { judgeMutants, inMutantBatch } from './_mutant-batch.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXPLAIN = 'src/hunt-view/death-explain.js';
const MODEL = 'src/hunt-view/summary-model.js';
const RECORDER = 'src/hunt-view/summary-recorder.js';
const SESSION = 'src/session/character-session.js';
const RESIDUE = 'src/session/residue.js';
const SUMMARIES = 'src/session/hunt-summaries.js';
const TOWN = 'src/shell/back-in-town.js';
const NEXT = 'src/shell/next-buy.js';
const CHORES = 'src/shell/company-chores.js', CREW = 'src/shell/crew.js';
const HLIST = 'src/shell/hunt-list.js';
const clone = (o) => JSON.parse(JSON.stringify(o));

/* The names the recorder stamps on events as they arrive (the pose forgets a unit once it is gone). */
const NAMES = { 1: 'Knight', 2: 'Druid', 101: 'Rat King', 102: 'Slime' };
const names = { name: (u) => NAMES[u] || 'Someone', isHero: (u) => u < 100 };

/* The fixture: Knight (1) is hit by the Rat King (101) three times in the last 6 s, last healed 6 s before the death;
   Druid (2) is nearly dry and its Mend (the rule's label is the action's id, conditions.js noteWait) waited for mana. */
const T = 100000;
const STREAM = [
  { id: (T - 15000) + '.0', type: 'dmg', atMs: T - 15000, u: 102, t: 1, amount: 99 },          // outside the 10 s window
  { id: (T - 8000) + '.0', type: 'heal', atMs: T - 8000, u: 2, t: 1, amount: 60 },
  { id: (T - 7000) + '.0', type: 'dmg', atMs: T - 7000, u: 101, t: 1, amount: 42, ability: 'basic' },
  { id: (T - 6500) + '.0', type: 'rule_wait', atMs: T - 6500, u: 2, t: 1, rule: 'heal_knight_50', rule_label: 'mend', why: 'mana' },
  { id: (T - 5000) + '.0', type: 'dmg', atMs: T - 5000, u: 101, t: 1, amount: 38 },
  { id: (T - 2000) + '.0', type: 'dmg', atMs: T - 2000, u: 101, t: 1, amount: 51 },
  { id: T + '.0', type: 'death', atMs: T, u: 1, monster: 'rat_king', xpLost: { level: 120 } },
];
const VITALS = (u) => ({ self: u === 1 ? { mana: 20, manaMax: 20 } : null, others: [{ name: 'Druid', mana: 4, manaMax: 60 }] });

function recorded(events, mod) {
  const rec = mod.createRecorder({ names });
  for (const e of events) rec.add(e, VITALS);
  return rec;
}
const whoOf = (u, death) => ({ name: death.an, vitals: (death.vitals || {}).self || undefined, others: (death.vitals || {}).others });

async function runTests(M) {
  const fails = [];
  const t = async (name, fn) => { try { await fn(); } catch (e) { fails.push(name + ' — ' + (e && e.message || e)); } };
  const ok = (c, msg) => { if (!c) throw new Error(msg); };
  const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(msg + '\n      got  ' + JSON.stringify(a) + '\n      want ' + JSON.stringify(b)); };
  const { EX, MD, CS, RES, END_ORDER } = M;

  await t('D1 the explanation names the killing blows, the gap, the empty mana and the waiting rule', () => {
    const rec = recorded(STREAM, MD);
    const out = EX.explainDeaths(rec.events(), { whoOf });
    eq(out.kind, 'death', 'one death');
    const f = out.deaths[0];
    ok(f.name === 'Knight', 'names the dead hero: ' + f.name);
    ok(f.lines[0].includes('Rat King hit 3 times (42, 38, 51).'), 'the blows and amounts: ' + f.lines[0]);
    ok(f.lines[0].includes('The last heal was 8 seconds earlier.'), 'the healing gap: ' + f.lines[0]);
    ok(f.lines[0].includes('Druid was at 4 mana.'), 'the empty mana: ' + f.lines[0]);
    ok(f.lines[0].includes('Druid was at 4 mana. Mend was waiting for mana.'), 'the action that waited, its own sentence: ' + f.lines[0]);
    /* every fact a whole sentence (Tyler 2026-12-19): no "Knight died: 3 Rat King hits (42, 38, 51), no heal for 8 s" telegram */
    eq(f.lines[0], 'Knight died. Rat King hit 3 times (42, 38, 51). The last heal was 8 seconds earlier. Druid was at 4 mana. Mend was waiting for mana.', 'the whole explanation');
    ok(!/;/.test(f.lines.join(' ')), 'no semicolon joins the reasons (copy 11-06): ' + f.lines.join(' | '));
    ok(f.lines[1] === 'The killing blow was 51 from Rat King.', 'the killing blow: ' + f.lines[1]);
    eq(f.damageByType, [{ type: 'physical', total: 131 }], 'damage by type');
  });

  await t('D1b a killing blow from a monster spell names the spell (lane/b-area-client)', () => {
    const spellStream = STREAM.map((e) => (e.atMs === T - 2000 ? Object.assign({}, e, { ability: 'tail_lash' }) : e));
    const f = EX.explainDeaths(recorded(spellStream, MD).events(), { whoOf }).deaths[0];
    ok(f.lines[1] === 'The killing blow was 51 from Rat King’s Mace Swing.', 'the spell\'s killing blow: ' + f.lines[1]);
  });

  await t('D2 an event id counts once', () => {
    const rec = recorded(STREAM.concat(STREAM.slice(2, 6)), MD);   // the next settle restates the window's tail
    eq(rec.events().length, STREAM.length, 'a restated event is not kept twice');
    const f = EX.explainDeaths(rec.events(), { whoOf }).deaths[0];
    ok(f.lines[0].includes('Rat King hit 3 times (42, 38, 51).') && !f.lines[0].includes('hit 6 times'), 'three blows, not six: ' + f.lines[0]);
    eq(f.hits, 3, 'hit count');
    /* the timeline's own key form dedupes the same way */
    const r2 = MD.createRecorder({ names });
    ok(r2.add({ key: 'i:5.0', type: 'dmg', atMs: 5, u: 101, t: 1, amount: 1 }) && !r2.add({ key: 'i:5.0', type: 'dmg', atMs: 5, u: 101, t: 1, amount: 1 }), 'a key is kept once');
  });

  await t('D3 only the last 10s is blamed, and no rule events means no rule clause', () => {
    const plain = STREAM.filter((e) => e.type !== 'rule_wait');
    const f = EX.explainDeaths(recorded(plain, MD).events(), { whoOf }).deaths[0];
    ok(!f.lines[0].includes('99'), 'the 15 s old blow is not blamed: ' + f.lines[0]);
    ok(!/was waiting|fired/.test(f.lines[0]), 'no rule clause without rule events: ' + f.lines[0]);
    const bare = EX.explainDeaths(recorded([{ id: '1.0', type: 'death', atMs: 1, u: 5 }], MD).events(), { whoOf }).deaths[0];
    ok(bare.lines[0].startsWith('Someone died. '), 'a bare death still reads: ' + bare.lines[0]);
  });

  await t('D4 a wipe explains every hero that fell', () => {
    const evs = STREAM.concat([{ id: (T + 100) + '.0', type: 'dmg', atMs: T + 100, u: 101, t: 2, amount: 70 },
      { id: (T + 200) + '.0', type: 'death', atMs: T + 200, u: 2, monster: 'rat_king', xpLost: { level: 5 } }, { id: (T + 200) + '.1', type: 'wipe', atMs: T + 200 }]);
    const out = EX.explainDeaths(recorded(evs, MD).events(), { whoOf });
    eq([out.kind, out.deaths.map((f) => f.name)], ['wipe', ['Knight', 'Druid']], 'both heroes, flagged a wipe');
  });

  await t('S1 every END_ORDER reason has a plain sentence', () => {
    eq(Object.keys(MD.END_WORDS), [...END_ORDER], 'END_WORDS covers END_ORDER, in order');
    for (const r of END_ORDER) ok(/^[A-Z][^]*\S$/.test(MD.endWords(r)) && MD.endWords(r) !== 'Hunt ended', r + ' has its own words (a label, Tyler 2026-11-14)');
    ok(MD.endWords('nonsense') === 'Hunt ended', 'an unknown reason still reads');
    /* out of stamina: why, how it comes back, and what the hero has now (panel 2026-11-01: "Your stamina ran out." and nothing else) */
    eq(MD.reasonWords({ reason: 'stamina' }, 'Pip', 5 * 3600000 + 46 * 60000), MD.END_WORDS.stamina + '. Stamina now: 5h 46m. It recovers 1h every hour.', 'the stamina end says what is rested');
    eq(MD.END_WORDS.stamina, 'Ran out of stamina', 'the stamina end says why');
    eq(MD.reasonWords({ reason: 'stamina' }, 'Pip', null), MD.END_WORDS.stamina, 'an older hunt, or a server that has not said: no number');
    eq(MD.reasonWords({ reason: 'left' }, 'Pip', 3600000), MD.END_WORDS.left, 'another end says nothing of stamina');
  });

  await t('S1 a boss room that turned the party back names its hero, its health and the monster (BR-1)', async () => {
    const u = (p) => pathToFileURL(join(M.ROOT, p)).href;
    const HR = await import(u('src/hunt-view/hunt-report.js')), BL = await import(u('src/hunt-view/boss-loss.js')), SUM = await import(u('src/session/hunt-summaries.js'));
    const rep = { low: { pm: 217, by: 'rat_king_called', blow: 'basic' }, close: 1, dry: {}, bar: [], fired: {}, waits: {}, dealt: {}, healed: {}, deep: 0, took: [], sup: [],
      falls: [{ at: 5, from: 0, to: 0, pm: 217, monster: 'rat_king_called', name: 'Bram' }] };
    const facts = HR.reportFacts(rep, { reason: 'fell_back', hunt: 'millrace_sewer_called' });
    eq([facts.fell, facts.depth], [['Bram', 217, 'rat_king_called'], null], 'the facts name the fall, and no depth: a room holds none');
    ok(!('fell' in HR.reportFacts(rep, { reason: 'boss_time', hunt: 'millrace_sewer_called' })), 'another end names no fall');
    const card = SUM.sanitizeSummaries([{ id: 'sess-room', hunt: 'millrace_sewer_called', at: 1, reason: 'fell_back', ms: 1, report: facts }])[0];
    eq(card.report.fell, ['Bram', 217, 'rat_king_called'], 'the card keeps it');
    eq([MD.reasonWords(card, 'Ivo'), MD.reasonWords({ reason: 'fell_back', hunt: 'krells_hold_hall' }, 'Ivo')], ['Retreated when Rat King took Bram to 21% health', 'Party Retreated'], 'the end card');
    eq(BL.lossLine({ hunt: 'millrace_sewer_called', reason: 'fell_back', fight: { boss_pm: 940, fired: { eat: 5 } }, role: 'melee_dps' }).split('\n')[0], 'Lost with the boss at 94% HP', 'the losing line reads it as a loss');
  });

  const entry = (i, over) => Object.assign({ id: 'sess-' + i, hunt: 'mill_cellar', at: 1000 + i, reason: 'left', ms: 60000, kills: i, xp: 10, gold: 5, died: 0,
    loot: [['rat_tail', 3]], supplies: [['wheat_bread', 'own', 2]], preset: 0, hoursLimit: null, bag: [['wheat_bread', 20, 0]], deaths: [] }, over);

  await t('S2 the stored history is bounded, typed and one entry per session', () => {
    const many = Array.from({ length: 30 }, (_, i) => entry(i));
    eq(MD.sanitizeSummaries(many).length, 8, 'at most 8 kept');
    eq(MD.sanitizeSummaries(many)[0].id, 'sess-0', 'newest first, as given');
    eq(MD.sanitizeSummaries([entry(1), entry(1)]).length, 1, 'one per session id');
    const forged = MD.sanitizeSummaries([entry(1, { reason: 'Bad Reason!', hunt: 'BAD ID', loot: [['x y', 1], ['ok_item', 'many']], deaths: ['a'.repeat(5000)], kills: 1.5 })])[0];
    eq([forged.reason, forged.hunt, forged.loot, forged.kills], [null, null, [], null], 'a forged entry is typed');
    ok(forged.deaths[0].length <= 280, 'a death line is bounded');
    const next = MD.withSummary(many, entry(99));
    eq([next.length, next[0].id], [8, 'sess-99'], 'a new summary goes first and the oldest falls off');
  });

  await t('S3 huntSummaries is an allowlisted residue field and a forged value is bounded', () => {
    ok(RES.RESIDUE_FIELDS.includes('huntSummaries'), 'on the allowlist');
    const out = RES.residueOf({ huntSummaries: Array.from({ length: 50 }, (_, i) => entry(i)).concat([{ id: 7 }, null, 'x']), gold: 5 });
    eq(Object.keys(out), ['huntSummaries'], 'only the allowlist');
    eq(out.huntSummaries.length, 8, 'bounded to 8');
  });

  const ended = (over) => Object.assign({ id: 'sess-9', ended: true, hunt: 'mill_cellar', reason: 'died', preset: 1, hoursLimit: 2, enteredMs: 1000, endedMs: 61000,
    bag: [['wheat_bread', 20, 0], ['goldenroot_tea', 10, 1]], tally: { kills: 7, xp: { level: 70, melee: 500, defense: 90 }, coins: 30, loot: { rat_tail: 4 }, supplies: { wheat_bread: 3 }, deaths: 1 }, died: 1 }, over || {});

  await t('S4 the summary reads the analyzer (own vs store) and, for a free character, the tally', () => {
    const an = { sessionMs: 120000, hero: { kills: 164, levelXp: 16311, trainingXp: 40210, gold: 2996, lootValue: 406, supplies: [{ item: 'wheat_bread', source: 'own', count: 12 }, { item: 'wheat_bread', source: 'store', count: 4 }],
      loot: [{ item: 'rat_tail', count: 5 }, { item: 'cheese', count: 9 }], perHour: { levelXp: 489330, rawLevelXp: null, trainingXp: 1206300, gold: 89880, waste: null, balance: 71220 } } };
    const s = MD.buildSummary(ended(), an, ['Knight died.']);
    /* Per hour is the server's figure (designer 2026-10-21): balance for everyone, raw XP only when sent (premium). */
    eq([s.balanceH, s.rawXpH], [71220, null], 'a free character: the server balance per hour, no raw XP per hour');
    const prem = MD.buildSummary(ended(), { ...an, hero: { ...an.hero, perHour: { ...an.hero.perHour, rawLevelXp: 401000 } } }, []);
    eq([prem.balanceH, prem.rawXpH], [71220, 401000], 'a premium character: balance and raw XP per hour');
    eq(MD.sanitizeSummaries([prem])[0].rawXpH, 401000, 'the stored card keeps the per-hour figures');
    /* XP on the card is LEVEL XP, never Level plus training (Tyler 2026-10-22). */
    eq([s.ms, s.kills, s.xp, s.gold, s.reason, s.died], [120000, 164, 16311, 2996, 'died', 1], 'the analyzer numbers, XP = Level XP');
    eq(s.supplies, [['wheat_bread', 'own', 12], ['wheat_bread', 'store', 4]], 'bag vs store');
    /* Brannoc 10-22: gold is the coin received; the loot's shop value is its own line, kept on the stored card. */
    eq([s.lootValue, MD.sanitizeSummaries([s])[0].lootValue, MD.buildSummary(ended(), null, []).lootValue], [406, 406, null], 'loot value (unsold) is its own figure, never in gold');
    /* The hunt's own balance is on the card from the first kill, rated or not (core-loop play 2026-10-30), and kept. */
    const unrated = MD.buildSummary(ended(), { ...an, hero: { ...an.hero, balance: 2228, perHour: { ...an.hero.perHour, balance: null } } }, []);
    eq([unrated.balance, unrated.balanceH, MD.sanitizeSummaries([unrated])[0].balance], [2228, null, 2228], 'the balance shows before the per-hour rate does');
    eq(s.loot[0], ['cheese', 9], 'top loot first');
    /* GEAR AND RARES LEAD, THEN THE SHOP'S BID EACH (designer re-read 2026-11-11: Bones and Rat Tail led by count, the Iron Platebody never got a line) */
    const night = MD.buildSummary(ended(), { ...an, hero: { ...an.hero, loot: [{ item: 'bones', count: 900, value: 900 }, { item: 'rat_tail', count: 300, value: 1800 },
      { item: 'dire_fang', count: 4, value: 600 }, { item: 'iron_platebody', count: 1, value: 100 }, { item: 'wolf_pelt', count: 40, value: null }] } }, []);
    eq(night.loot.map((l) => l[0]), ['iron_platebody', 'dire_fang', 'rat_tail', 'bones', 'wolf_pelt'], 'gear first, then the most each is worth, an unbid row last');
    eq(MD.bestFind([{ item: 'bones', count: 900, value: 900 }, { item: 'iron_platebody', count: 1, value: 400 }]), 'iron_platebody', 'the best find is the gear');
    eq(MD.bestFind([{ item: 'bones', count: 900, value: 900 }]), null, 'Bones are never a best find');
    const free = MD.buildSummary(ended(), null, []);
    eq([free.ms, free.kills, free.xp, free.gold, free.loot, free.supplies], [60000, 7, 70, 30, [['rat_tail', 4]], [['wheat_bread', 'own', 3]]], 'the free character reads the session tally (XP = its Level key, not the skills)');
  });

  await t('S5 Hunt Again is the ended hunt\'s own settings', () => {
    const s = MD.buildSummary(ended(), null, []);
    eq(MD.huntAgainOf(s), { hunt: 'mill_cellar', preset: 1, hours: 2,
      bag: [{ item: 'wheat_bread', qty: 20 }, { item: 'goldenroot_tea', qty: 10, essential: true }] }, 'same ground, set, limits, bag');
    eq(MD.huntAgainOf(Object.assign({}, s, { hunt: null })), null, 'no ground, no card button');
    /* The bag it carries is the one it holds now (blind playtest 2026-10-31: the old hunt's 20 shrimp, all eaten, were refused
       "You no longer have that many."), keeping the old hunt's essential marks. */
    eq(MD.againWithBag(MD.huntAgainOf(s), [{ item: 'goldenroot_tea', qty: 3 }, { item: 'cooked_shrimp', qty: 2 }]).bag,
      [{ item: 'goldenroot_tea', qty: 3, essential: true }, { item: 'cooked_shrimp', qty: 2 }], 'what the bag holds now');
    eq(MD.againWithBag(MD.huntAgainOf(s), []).bag, [], 'an empty bag goes on store supplies, as Enter does');
  });

  await t('S6 a forfeited hunt says why in plain words, and that its last minutes did not count', () => {
    /* The server's session as hr_hunt_view projects it after hr_hunt_forfeit (2026-11-17-hunt-density-home.sql). */
    const csOf = (session) => ({ read: (k) => (k === 'hunt' ? { session, pose: null } : null) });
    const sess = (over) => Object.assign({ id: 'sess-f', hunt: 'mill_cellar', preset: 0, entered_at: '2026-10-18T10:00:00Z',
      ended_at: '2026-10-18T10:20:00Z', end_reason: 'server', phase: 'ended', forfeit: true, bag: [], tally: { kills: 3, xp: 30, coins: 5 } }, over || {});
    const card = (session) => MD.sanitizeSummaries([MD.buildSummary(MD.endedSessionOf(csOf(session)), null, [])])[0];
    const f = card(sess());
    eq([f.reason, f.forfeit], ['server', true], 'the stored card keeps the forfeit');
    eq(MD.endWords(f.reason, f.forfeit), 'The game had to stop this hunt. The last few minutes didn\'t count.', 'the forfeit sentence');
    const plain = card(sess({ forfeit: false }));
    eq([plain.forfeit, MD.endWords(plain.reason, plain.forfeit)], [false, MD.END_WORDS.server], 'a plain server end keeps its own words');
    const left = card(sess({ end_reason: 'left' }));
    ok(/^You left the hunt\. .*didn't count\.$/.test(MD.endWords(left.reason, left.forfeit)), 'a forfeit after Leave says both');
    eq(MD.endWords('died', true), MD.END_WORDS.died, 'a forfeit flag never rewrites another reason');
    for (const w of Object.values(MD.FORFEIT_WORDS).concat(Object.values(MD.END_WORDS))) ok(!/maintenance/i.test(w), 'no maintenance claim: ' + w);
  });

  /* S9 (audit 2026-11-18 A5): the hunt history listed a Burning Tower climb as "Died", though the Tower spits you out and takes nothing. A death in a
     mode that takes nothing for one (session-modes.js deathLossPm 0) reads as the climb's own end, in the summary and in Earlier hunts; a hunt's death keeps "Died". */
  await t('S9 a climb the Tower knocked out never reads Died; a hunt\'s death still does', () => {
    eq(MD.endWords('died', false, null, 'Wren', null, 'the_burning_tower'), 'Knocked out, no XP lost', 'a Tower death');
    eq(MD.reasonWords({ reason: 'died', hunt: 'the_burning_tower' }, 'Wren', null), 'Knocked out, no XP lost', 'the end card\'s reason');
    eq(MD.endWords('died', false, null, 'Wren', null, 'wickstead'), MD.END_WORDS.died, 'a hunt\'s death keeps Died');
    /* ...and a member's fall the server named nobody for (QA pass 11): the run's own words there too */
    eq(MD.endWords('party_member_died', false, null, 'Wren', null, 'the_burning_tower'), 'Your party returned to town. A party member was knocked out and lost no XP.', 'a nameless member\'s fall in a climb');
    eq(MD.endWords('party_member_died', false, null, 'Wren', null, 'wickstead'), MD.END_WORDS.party_member_died, 'a nameless member\'s death in a hunt');
    eq(MD.endWords('died'), MD.END_WORDS.died, 'no hunt named: Died');
    eq(MD.endWords('floor_time', false, null, 'Wren', null, 'the_burning_tower'), MD.END_WORDS.floor_time, 'another Tower end keeps its own words');
  });

  /* S10 (QA pass 15 B: a party member's Rat King card read no Top loot though the ledger paid it Bones): a card stored from the envelope that said
     the hunt ended takes the server's loot of THAT session when it lands later; another session's analyzer, or a card that has loot, takes nothing */
  await t('S10 a card stored before its loot landed takes the server\'s rows of that session', () => {
    const card = { id: 'sess-rk', hunt: 'rat_king_called', at: 1, reason: 'won', ms: 60000, loot: [], supplies: [], bag: [], deaths: [], kills: 1, xp: 10, gold: 0, lootValue: 0 };
    const an = (id, loot) => ({ session: { id }, hero: { loot, lootValue: 4, supplies: [] } });
    const late = MD.withLateLoot(card, an('sess-rk', [{ item: 'bones', count: 1, value: 4 }]));
    eq(late && late.loot, [['bones', 1]], 'the server\'s Bones fill the card');
    eq([MD.withLateLoot(card, an('sess-other', [{ item: 'bones', count: 1 }])), MD.withLateLoot(late, an('sess-rk', [{ item: 'bones', count: 2 }])), MD.withLateLoot(card, an('sess-rk', []))],
      [null, null, null], 'another session\'s loot, a card with loot already, or none: nothing');
  });

  /* S10b (play 2026-12-23: a Mage's first night found a Wasp Sting and no card said so): the card keeps six finds, and a piece that is Rare
     wherever it drops is one of them, however little the shop pays for it */
  await t('S10b a night\'s named find is on the card, over everyday gear the shop pays more for', () => {
    const everyday = ['leather_body_fine', 'bronze_platelegs_fitted', 'apprentice_body_reinforced', 'bronze_platebody_reinforced', 'bronze_helm_fine', 'leather_body_fitted', 'bronze_platelegs'];
    const rows = [...everyday.map((item, i) => ({ item, count: 1, value: 90 - i })), { item: 'cache_wickstead', count: 5, value: 2700 }, { item: 'wasp_sting', count: 1, value: 22 }, { item: 'bones', count: 273, value: 273 }];
    const card = { id: 'sess-ws', hunt: 'wickstead', at: 1, reason: 'stamina', ms: 60000, loot: [], supplies: [], bag: [], deaths: [], kills: 1, xp: 10, gold: 0, lootValue: 0 };
    const late = MD.withLateLoot(card, { session: { id: 'sess-ws' }, hero: { loot: rows, lootValue: 4, supplies: [] } });
    eq(late && late.loot.slice(0, 3), [['cache_wickstead', 5], ['wasp_sting', 1], ['leather_body_fine', 1]], 'the sealed cache, the named find, then the dearest everyday piece');
  });

  /* S8 (the designer's coherence pass 2026-11-15, walk rows 5 and 7): an hour of Defense at the yard read "You left the hunt. Monsters 0,
     Level XP 0, Gold 0 gp" and left out the Defense 18 to 20 and the 176 g; its 12-hour end read "The hunt reached its time limit." */
  await t('S8 a training session\'s card is the skill it gave and the fee it cost, from the server, in the yard\'s own words', () => {
    const csOf = (session) => ({ read: (k) => (k === 'hunt' ? { session, pose: null } : null) });
    const sess = (over) => Object.assign({ id: 'sess-y', hunt: 'training_yard_defense', preset: 0, entered_at: '2026-11-15T10:00:00Z', ended_at: '2026-11-15T11:00:00Z',
      end_reason: 'left', phase: 'ended', bag: [], tally: { kills: 0, xp: { level: 0, defense: 30000 }, coins: 0 } }, over || {});
    /* the `training` section's last stop for this session (2027-04-23-training-gear.sql hr_training_section) */
    const stop = { reason: 'left', skill: 'defense', at: null, session: 'sess-y', xp: 30000, paid: 176, level: 20, from: 18 };
    const card = (session, st) => MD.sanitizeSummaries([MD.buildSummary(MD.endedSessionOf(csOf(session)), null, [], null, st)])[0];
    const c = card(sess(), stop);
    eq(c.train, { skill: 'defense', xp: 30000, fee: 176, from: 18, to: 20 }, 'the skill, its XP, the fee and the levels, each the server\'s');
    eq([c.kills, c.xp, c.gold, c.balance, c.loot, c.supplies], [null, null, null, null, [], []], 'no row of hunting zeros');
    eq(MD.huntAgainOf(c), null, 'never an hr_hunt_enter: training has its own Start');
    /* the `training` section can land after the `hunt` one: the card keeps the tally's XP, then the stop fills the rest */
    const early = card(sess(), null);
    eq(early.train, { skill: 'defense', xp: 30000, fee: null, from: null, to: null }, 'before the stop: the session tally\'s XP');
    eq(MD.withTrainingStop(early, stop).train, c.train, 'the stop fills the fee and levels');
    eq([MD.withTrainingStop(early, { ...stop, session: 'sess-other' }), MD.withTrainingStop(c, stop)], [null, null], 'another session\'s stop, or a card already full: nothing');
    /* why it ended: the Training window's words, never a hunt's */
    eq(MD.endWords('left', false, null, 'Wren', null, 'training_yard_defense'), 'Training stopped', 'stopped');
    eq(MD.reasonWords(card(sess({ end_reason: 'hours' }), stop), 'Wren', 5 * 3600000), 'Training ended (Duration reached)', 'the Duration the player picked: training has no last hour of its own since Tyler 2026-12-21 (1649)');
    eq(MD.endWords('gold_out', false, null, 'Wren', null, 'training_yard_defense'), 'Training ended (no gold for the next hour)', 'out of gold');
    /* Tyler 2026-11-16: a yard session's end read "You went 10 minutes without landing a blow, so you headed home." Every end a
       training session can carry reads as training, never a hunt's words. */
    for (const why of END_ORDER) {
      const w = MD.endWords(why, false, null, 'Wren', null, 'training_yard_ranged');
      ok(/^Training (ended|stopped)/.test(w) && !/hunt|headed home|came home|blow|ammo|stamina/i.test(w), 'a training session ended ' + why + ' reads ' + JSON.stringify(w));
    }
    eq(MD.endWords('hours', false, null, 'Wren', null, 'wickstead'), MD.END_WORDS.hours, 'a hunt keeps its own words');
    eq(card(sess({ hunt: 'wickstead' }), stop).train, null, 'a hunt is no training card');
  });

  const FIX = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
  const endedEnv = (version) => {
    const e = clone(FIX);
    e.version = version;
    e.hunt = { session: { id: 'sess-9', hunt: 'mill_cellar', preset: 1, hours_limit: 2, entered_at: '2026-10-18T10:00:00Z', ended_at: '2026-10-18T10:01:00Z', end_reason: 'died', phase: 'ended',
      bag: [{ item: 'wheat_bread', loaded: 20, left: 4, essential: false }], tally: { kills: 7, xp: 70, coins: 30, loot: { rat_tail: 4 }, supplies: { wheat_bread: 3 }, deaths: 1 } }, pose: null };
    delete e.hunt_analyzer;
    delete e.hunt_events;
    return e;
  };
  CS.observeSessions(M.REC.attach);
  const sessionOn = (calls, body) => new CS.CharacterSession({ slot: 0, uid: 'u', now: () => 0,
    server: { rpc: async (name, args) => { calls.push({ name, args }); return name === 'hr_load' ? { ok: true, body: body() } : { ok: true, body: { ok: true } }; }, accrue: async () => ({ ok: true, body: {} }) },
    setTimer: () => 0, clearTimer: () => {} });

  /* QA pass 15: home from a party hunt the others are still on, the card read "Hunt again" while the seat read "Rejoin": one word, one action */
  await t('A9 back into the party\'s running hunt the press says the seat\'s word', async () => {
    const W = await import(pathToFileURL(join(M.ROOT, 'src/render/player-text.js')).href);
    const party = (ended, others) => ({ me: 0, isLeader: false, hunt: 'millrace_sewer', seats: [{ seat: 0, hunting: false, ended }, { seat: 1, hunting: others }] });
    const word = (p) => W.t(MD.againWord(p, MD.againRoute(p, 'millrace_sewer')));
    eq(word(party(true, true)), 'Rejoin', 'a seat home from its party\'s running hunt');
    eq(word(party(false, true)), 'Join', 'a seat new to the party, its party out');
    eq(word(null), 'Hunt Again', 'a hero alone');
    eq(MD.againWord(party(true, false), MD.againRoute(party(true, false), 'millrace_sewer')), 'controls.hunt_again', 'a member with nobody out (its press is off: the leader picks)');
    ok(readFileSync(join(M.ROOT, 'src/shell/windows/hunt-summary.js'), 'utf8').includes('t(againWord(partyMembershipOf(cs), route))'), 'the card\'s press does not read its word from againWord');
  });

  await t('A1 Hunt Again sends ONE hr_hunt_enter with the same settings', async () => {
    const calls = [];
    const cs = sessionOn(calls, () => endedEnv(8));
    const args = MD.huntAgainOf(MD.buildSummary(ended(), null, []));
    const r = await cs.huntAgain(args);
    ok(r.ok, 'the intent was accepted');
    const enters = calls.filter((c) => c.name === 'hr_hunt_enter');
    eq(enters.length, 1, 'exactly one enter');
    eq(enters[0].args, { p_slot: 0, p_hunt: 'mill_cellar', p_bag: args.bag, p_preset: 1, p_hours: 2, p_idem: enters[0].args.p_idem }, 'the same ground, set, limits and bag');
    const before = calls.length;
    const bad = await cs.huntAgain({ hunt: 'Bad Id', preset: 0, bag: [] });
    ok(!bad.ok && calls.length === before, 'a call missing its ground sends nothing');
  });

  /* GO ALONE LEAVES THE PARTY FIRST, so all that would keep the hero home stops it before the leave: a refused hunt after it stranded the hero with no party */
  await t('A1 Go alone leaves the party only for a hunt that can start, and asks first', async () => {
    const { goAlone } = await import(pathToFileURL(join(M.ROOT, 'src/shell/windows/hunt-alone.js')).href);
    const press = async (over, times = 1, hunt = 'mill_cellar') => {
      const calls = [], e = Object.assign(endedEnv(8), over);
      const cs = sessionOn(calls, () => e);
      await cs._take(e, 'load');
      cs.setResidue('huntSummaries', [Object.assign(MD.buildSummary(ended({ hunt }), null, []), { hunt })]);
      const sc = { pending: false, msg: '', pick: null };
      for (let i = 0; i < times; i++) { goAlone(cs, sc, () => {}); for (let k = 0; k < 40; k++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 5)); }
      return [calls.map((c) => c.name).filter((n) => /hunt_party_leave|hunt_enter$/.test(n)).join(), sc];
    };
    const rested = { hunting: false, ms: 3600000, max_ms: 36000000, at: null }, state = clone(FIX.state || {}), room = { inventory: {}, state: { ...state, bank_cap: 100 }, stamina: rested };
    const [none, asking] = await press(room);
    eq([none, asking.msg], ['', 'Leave the party?'], 'one press asks, with nothing else to warn of (play review 2026-12-28)');
    eq((await press(room, 2))[0], 'hr_hunt_party_leave,hr_hunt_enter', 'CONTROL: a hero free to go leaves, then enters');
    eq((await press({ ...room, trade_jobs: { trades: {}, job: { id: 'j', recipe: 'copper_ore', name: 'Copper Ore', count: 5, started_at: '2026-10-18T10:00:00Z', ends_at: '2026-10-18T12:00:00Z' } } }, 2))[0], '', 'at a job: nothing is sent');
    eq((await press({ ...room, inventory: { rat_tail: 2, bones: 3 }, state: { ...state, bank_cap: 2 } }, 2))[0], '', 'with a full bag: nothing is sent');
    eq((await press({ ...room, stamina: { ...rested, ms: 0 } }, 2))[0], '', 'with no Stamina: nothing is sent');
    const [once, sc] = await press(room, 1, 'pyre_field'), [twice] = await press(room, 2, 'pyre_field');
    eq([once, twice], ['', 'hr_hunt_party_leave,hr_hunt_enter'], 'under the ground\'s Level the first press asks, the second goes');
    ok(sc.asked && /^alone:/.test(sc.asked.key) && sc.msg.length > 10, 'the ask is on the line: ' + JSON.stringify(sc.msg));
  });

  await t('A2 an ended session stores its summary once, with the death explanation', async () => {
    const calls = [];
    let v = 8; let state;
    const cs = sessionOn(calls, () => Object.assign(endedEnv(v), { client_state: state || {} }));
    const store = [];
    const real = cs.setResidue.bind(cs);
    /* the summary's writes (the start stamp, residue huntStart, is its own field: L2) */
    cs.setResidue = (f, val) => { if (f === 'huntSummaries') store.push([f, val]); return real(f, val); };
    /* the hunt was open (session id seen) and its events played */
    const open = clone(FIX); open.version = 7; open.hunt = { session: { id: 'sess-9', hunt: 'mill_cellar', preset: 1, phase: 'hunting', bag: [], tally: {} }, pose: FIX.hunt.pose };
    await cs._take(open, 'load');
    cs.timeline.ingest({ events: STREAM.map((e) => Object.assign({}, e, { atMs: e.atMs })), serverNowMs: T, track: [] }, 0);
    cs.timeline.advance(1e9);
    ok(await cs.load(), 'the ended envelope applied');
    eq(store.length, 1, 'one residue write for the ended session');
    ok(store[0][1][0].id === 'sess-9' && store[0][1][0].reason === 'died', 'the card is for the ended session');
    ok(store[0][1][0].deaths.some((d) => d.includes('hit 3 times (42, 38, 51).')), 'the card carries the explanation: ' + JSON.stringify(store[0][1][0].deaths));
    /* The put goes and the server echoes it, then a later copy has lost the card, so the record holds no card
       and only the recorder's own once-per-session rule can stop a second write. */
    await cs.flushResidue();
    state = clone(calls.find((c) => c.name === 'hr_put_client_states').args.p_puts[0]); v = 9;
    await cs.load();
    state = { huntSummaries: [] }; v = 10;
    await cs.load();
    ok(!M.REC.summariesOf(cs).length, 'the fixture lost the card (else the store check hides the once-rule)');
    eq(store.length, 1, 'a second envelope for the same session adds nothing');
  });

  /* A LOST BOSS ROOM'S TIP NAMES WHAT THE PARTY LACKED (QA pass 12: "Bring a healer" to a party of two healers): the card is made off the
     party the server names, the hero's own role outside one, and nothing is named for a party nobody read. */
  await t('A8 a lost boss room\'s card names what this party lacked, or nothing', async () => {
    const card = async (party, role) => {
      const body = (over) => { const e = endedEnv(over ? 8 : 7);
        const s = { id: 'sess-room', hunt: 'krells_hold_hall', preset: 1, phase: over ? 'ended' : 'hunting', bag: [], tally: { deaths: 0, fight: { boss_pm: 990, fired: { eat: 4 } } },
          ...(over ? { entered_at: '2026-12-03T10:00:00Z', ended_at: '2026-12-03T10:01:00Z', end_reason: 'fell_back' } : {}) };
        e.hunt = { session: s, pose: null };
        delete e.party; if (party !== undefined) e.party = party;
        if (role) e.role = role;
        return e; };
      const cs = sessionOn([], () => body(true));
      await cs._take(body(false), 'load');
      ok(await cs.load(), 'the ended envelope applied');
      return (M.REC.summariesOf(cs)[0] || {}).loss;
    };
    const seats = (...w) => ({ id: '7f000000-0000-4000-a000-000000000001', leader_seat: 0, self_seat: 0, max: 4, members: w.map((weapon, seat) => ({ seat, name: 'H' + seat, weapon, hunting: false })) });
    const lead = 'Lost with the boss at 99% HP\nFood eaten: 4';
    eq(await card(seats('shield', 'staff', 'shield', 'staff')), lead, 'a party with a tank and a healer is told nothing');
    eq(await card(seats('shield', 'bow')), lead + '\nTip: Bring a healer', 'a party with no healer');
    eq(await card(seats('shield', null)), lead, 'a seat whose role the server did not say');
    eq(await card(null, { weapon: 'shield', id: 'tank' }), lead + '\nTip: Bring a healer', 'a hero alone');
    eq(await card(undefined, { weapon: 'shield', id: 'tank' }), lead, 'a server that said nothing of a party');
  });

  /* THE LEVEL LINE (UI audit 2026-11-18 #1: a 6 h hunt never said "Level 5 to 8"), from two server answers: the stamp of the server's Level
     and skill levels while the session had paid nothing, and the server's Level and skill levels as it ends. Never this build's curve. */
  await t('L1 the level line is two server answers: the stamp of this session and the levels now', async () => {
    const start = { s: 'sess-9', lv: 5, sk: { melee: 3, defense: 2, mining: 4 } };
    const now = { melee: { level: 6 }, defense: { level: 2 }, mining: { level: 9 }, magic: { level: 4 } };
    const line = MD.levelLine('sess-9', start, { level: 8, xp: 1 }, now, ['melee', 'defense', 'magic']);
    eq(line, { lvFrom: 5, lvTo: 8, ups: [['melee', 3, 6]] }, 'Level 5 to 8; only a skill the hunt trained AND the stamp knew, raised (mining is not the hunt\'s)');
    eq(MD.levelLine('sess-8', start, { level: 8 }, now, ['melee']), { lvFrom: null, lvTo: 8, ups: [] }, 'another session\'s stamp gives no start');
    eq(MD.levelLine('sess-9', null, null, now, ['melee']), { lvFrom: null, lvTo: null, ups: [] }, 'no Level block: no line');
    ok(MD.atStart({ ended: false, tally: null }) && MD.atStart({ ended: false, tally: { kills: 0, xp: { level: 0 } } }), 'a session that has paid nothing is at its start');
    ok(!MD.atStart({ ended: false, tally: { kills: 4 } }) && !MD.atStart({ ended: false, tally: { xp: { level: 30 } } }) && !MD.atStart({ ended: true, tally: null }), 'one kill or one XP in, or ended: not the start');
    eq(MD.trainedIn({ tally: { xp: { level: 70, melee: 12, defense: 0 } } }, null), ['melee'], 'the skills the tally paid XP to');
    const S = M.RES.sanitizeResidueField('huntStart', { s: 'sess-9', lv: 5, sk: Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['s' + String.fromCharCode(97 + (i % 26)) + 'x'.repeat(Math.floor(i / 26)), 2])) });
    ok(S.lv === 5 && Object.keys(S.sk).length === 32, 'the stamp is bounded: ' + Object.keys(S.sk).length + ' skills');
    eq(M.RES.sanitizeResidueField('huntStart', { s: 'sess-9', lv: 0 }), {}, 'a stamp with no Level is no stamp');
  });

  /* The card played both ways: the hunt viewed (the page saw it start and end) and with the page closed (a new page's first read is the ended
     session, the stamp the first page wrote on the server); and a page that first met the hunt mid-way names only the Level it ended at. */
  const levelled = (v, ended, tally, lv, melee) => {
    const e = clone(FIX); e.version = v;
    e.level = Object.assign({}, e.level, { level: lv });
    e.skill_levels = Object.assign({}, e.skill_levels, { melee: Object.assign({}, e.skill_levels.melee, { level: melee }) });
    e.hunt = { session: Object.assign({ id: 'sess-9', hunt: 'mill_cellar', preset: 1, bag: [], tally },
      ended ? { entered_at: '2026-10-18T10:00:00Z', ended_at: '2026-10-18T16:00:00Z', end_reason: 'stamina', phase: 'ended' } : { phase: 'hunting' }), pose: ended ? null : FIX.hunt.pose };
    delete e.hunt_analyzer; delete e.hunt_events;
    return e;
  };
  const PAID = { kills: 900, xp: { level: 9000, melee: 400 }, coins: 300, loot: { rat_tail: 4 }, supplies: {} };
  await t('L2 the end card says "Level 5 to 8": viewed, and with the page closed', async () => {
    const calls = [];
    let env = levelled(6, false, {}, 4, 2);
    const cs = sessionOn(calls, () => env);
    await cs._take(env, 'load');
    /* ...and moved while the hunt has paid nothing: the last hunt's Level can land after the new hunt does (play review, 2026-12-28) */
    env = levelled(7, false, {}, 5, 3);
    await cs._take(env, 'load');
    const stamp = cs.record.residue.huntStart;
    eq(stamp && [stamp.s, stamp.lv, stamp.sk.melee], ['sess-9', 5, 3], 'the start is stamped from the server\'s Level and skill levels');
    env = levelled(8, false, { kills: 40, xp: { level: 400 } }, 6, 3);
    await cs._take(env, 'load');
    eq(cs.record.residue.huntStart.lv, 5, 'a later read of the same hunt never moves the stamp');
    env = levelled(9, true, PAID, 8, 6);
    ok(await cs.load(), 'the ended envelope applied');
    const card = M.REC.summariesOf(cs)[0];
    eq(card && [card.lvFrom, card.lvTo, card.ups], [5, 8, [['melee', 3, 6]]], 'VIEWED: the card holds Level 5 to 8 and Melee 3 to 6');
    /* the page closed: the stamp is on the server (the put), a new page's first read is the ended hunt */
    await cs.flushResidue();
    const put = calls.filter((c) => c.name === 'hr_put_client_states').map((c) => c.args.p_puts[0]).find((p) => p && p.huntStart);
    ok(put && put.huntStart.lv === 5, 'the stamp went to the server: ' + JSON.stringify(put && put.huntStart));
    const later = levelled(10, true, PAID, 8, 6); later.client_state = { huntStart: put.huntStart };
    const cs2 = sessionOn([], () => later);
    await cs2._take(later, 'load');
    const card2 = M.REC.summariesOf(cs2)[0];
    eq(card2 && [card2.lvFrom, card2.lvTo, card2.ups], [5, 8, [['melee', 3, 6]]], 'CLOSED: the next page\'s card holds the same line');
    /* a page that first read the hunt mid-way stamps nothing, and its card names the Level it ended at, no start */
    let mid = levelled(7, false, { kills: 40, xp: { level: 400 } }, 6, 3);
    const cs3 = sessionOn([], () => mid);
    await cs3._take(mid, 'load');
    ok(!cs3.record.residue.huntStart || !cs3.record.residue.huntStart.s, 'no stamp mid-hunt: ' + JSON.stringify(cs3.record.residue.huntStart));
    mid = levelled(8, true, PAID, 8, 6);
    await cs3.load();
    const card3 = M.REC.summariesOf(cs3)[0];
    eq(card3 && [card3.lvFrom, card3.lvTo, card3.ups], [null, 8, []], 'MID-WAY: Level 8, no start and no skill line');
  });

  /* L3 THE STANDING LINE (the faction QA 2026-11-19 #9: "11 h of standing earned in one hunt does not appear on its summary"): the server's
     standing per side stamped at the start beside the Level, and the `factions` section's at the end; the card says what the hunt raised. */
  await t('L3 the end card says the standing a hunt earned, from the server\'s standing at its start and end', async () => {
    const H = 3600000;
    const sided = (v, ended, tally, flame) => Object.assign(levelled(v, ended, tally, 5, 3), { factions: { faction: 'first_flame', can_join: false,
      joined_at: '2026-10-17T00:00:00Z', swap: null, swap_ready_at: '2026-10-24T00:00:00Z', standing: { last_ember: 2 * H, first_flame: flame },
      today_ms: 0, day_cap_ms: 24 * H, pieces: [{ id: 'flamebearer', faction: 'first_flame', need_ms: 25 * H, held: false }], swap_need_ms: 10 * H, cooldown_ms: 7 * 24 * H } });
    let env = sided(7, false, {}, H);
    const cs = sessionOn([], () => env);
    await cs._take(env, 'load');
    eq(cs.record.residue.huntStart && cs.record.residue.huntStart.fx, { last_ember: 2 * H, first_flame: H }, 'the start stamps the server\'s standing per side');
    env = sided(8, true, PAID, 12 * H);
    ok(await cs.load(), 'the ended envelope applied');
    const card = M.REC.summariesOf(cs)[0];
    eq(card && card.standing, [['first_flame', 11 * H]], 'the card holds First Flame +11 h and nothing for the side the hunt did not raise');
    const W = await import(pathToFileURL(join(ROOT, 'src/shell/windows/hunt-summary.js')).href);
    eq(W.resultOf(card).ups, ['First Flame Standing +11h'], 'the card\'s line');
    eq(MD.standingLine('sess-8', cs.record.residue.huntStart, { first_flame: 12 * H }), [], 'another session\'s stamp gives no line');
    eq(MD.standingLine('sess-9', { s: 'sess-9', lv: 5, sk: {} }, { first_flame: 12 * H }), [], 'a stamp from before the factions gives no line');
    const S = M.RES.sanitizeResidueField('huntStart', { s: 'sess-9', lv: 5, sk: {}, fx: { first_flame: -1, 'x y': 3, last_ember: 5 } });
    eq(S.fx, { last_ember: 5 }, 'the stamp keeps only a side id with a whole, unsigned number');
  });

  /* C4 EVERY HUNT REACHES EARLIER HUNTS (post-140 audit C4: both Wickstead days and the Glade death never did, and "Training Yard ... Training
     stopped" took 5 of 7 rows). Both paths. VIEWED: the hunt ends in view, then the yard its plan opens runs and stops again and again: the hunt
     stays, beside ONE yard row. CLOSED: the hunt ended with the page shut and the yard took over, so the page's first read is the yard; the
     server names the hunt (hunt_after.last while the yard runs, the start stamp once it has stopped too), its card is built from the server's
     answer for that session (summary-recorder.js recordPast, the alert centre's one read), placed by its end time, once; never a yard's. */
  await t('C4 a hunt that ended unseen under the yard reaches Earlier hunts, and yard rows never push hunts out', async () => {
    const HUNT = '00000000-0000-4000-a000-00000000c401', YARD = (n) => '00000000-0000-4000-a000-0000000c40' + String(n).padStart(2, '0');
    const yardEnv = (v, id, ended, after) => {
      const e = clone(FIX); e.version = v;
      e.hunt = { session: Object.assign({ id, hunt: 'training_yard_melee', preset: 0, entered_at: '2026-11-18T08:00:0' + (v % 10) + 'Z', bag: [], tally: { xp: { melee: 500 } } },
        ended ? { ended_at: '2026-11-18T09:00:0' + (v % 10) + 'Z', end_reason: 'left', phase: 'ended' } : { phase: 'hunting' }), pose: ended ? null : FIX.hunt.pose };
      e.hunt_after = { choice: 'train', skill: 'melee', grace_s: 300, job: null, now: ended ? null : { session: id, choice: 'wait', skill: null }, last: after || null };
      delete e.hunt_analyzer; delete e.hunt_events;
      return e;
    };
    /* the server's answer for the Wickstead session (hr_hunt_analyzer, the basic block) */
    const answer = (cs, id, hunt) => M.HS.analyzerFrom(cs, { tier: 'basic', hunt_ms: 6.6 * 3600000,
      session: { id, hunt, entered_at: '2026-11-17T20:00:00Z', ended_at: '2026-11-18T02:36:00Z', end_reason: 'stamina', phase: 'ended' },
      hero: { kills: 2924, xp: { level: 52000 }, coins: 14568, loot_value: 900, balance: 15000, loot: { iron_platebody: 1 }, supplies: { own: {}, store: {} } } });
    /* CLOSED: the first read is the yard running, the hunt it took over is the server's last ended session */
    let env = yardEnv(7, YARD(1), false, { session: HUNT, choice: 'train', skill: 'melee', done: { state: 'started' } });
    env.client_state = { huntStart: { s: HUNT, lv: 9, sk: {} } };
    const cs = sessionOn([], () => env);
    await cs._take(env, 'load');
    eq(M.REC.pastToRead(cs), [HUNT], 'the hunt the yard took over is the one to read');
    ok(!M.REC.recordPast(cs, YARD(9), answer(cs, YARD(9), 'training_yard_melee')), 'a training session read this way is never a row');
    ok(M.REC.recordPast(cs, HUNT, answer(cs, HUNT, 'wickstead')), 'the hunt\'s card went in');
    ok(!M.REC.recordPast(cs, HUNT, answer(cs, HUNT, 'wickstead')) && M.REC.summariesOf(cs).length === 1, 'once');
    const card = M.REC.summariesOf(cs)[0];
    eq(card && [card.id, card.hunt, card.kills, card.gold, card.reason, card.train], [HUNT, 'wickstead', 2924, 14568, 'stamina', null], 'its card is the server\'s tally of that session');
    eq(M.REC.pastToRead(cs), [], 'nothing left to read');
    ok(!M.REC.takeFresh(cs), 'it never opens the summary by itself (the away card is the return\'s notice)');
    /* the yard stops: its card is the newest, the hunt stays under it */
    env = yardEnv(8, YARD(1), true, { session: YARD(1), choice: 'wait', skill: null, done: null });
    await cs.load();
    eq(M.REC.summariesOf(cs).map((x) => x.id), [YARD(1), HUNT], 'the yard\'s card first, the hunt under it (by end time)');
    /* CLOSED, the yard already stopped too: the server's last is the yard, the start stamp still names the hunt */
    const late = yardEnv(9, YARD(2), true, { session: YARD(2), choice: 'wait', skill: null, done: null });
    late.client_state = { huntStart: { s: HUNT, lv: 9, sk: {} } };
    const cs2 = sessionOn([], () => late);
    await cs2._take(late, 'load');
    eq(M.REC.pastToRead(cs2), [HUNT], 'the start stamp names the hunt once the yard has stopped');
    ok(M.REC.recordPast(cs2, HUNT, answer(cs2, HUNT, 'wickstead')), 'its card went in');
    eq(M.REC.summariesOf(cs2).map((x) => x.id), [YARD(2), HUNT], 'under the yard that ended after it, never ahead of it');
    /* a session the server names that is a yard's (an older one the list keeps no row for) is judged once, then never asked again */
    const next = clone(FIX); next.version = 30; next.hunt = { session: { id: 'sess-n', hunt: 'wickstead', preset: 1, phase: 'hunting', bag: [], tally: {} }, pose: FIX.hunt.pose };
    next.hunt_after = { choice: 'wait', skill: null, grace_s: 300, job: null, now: { session: 'sess-n', choice: 'wait', skill: null }, last: { session: YARD(5), choice: 'wait', skill: null, done: null } };
    const cs4 = sessionOn([], () => next);
    await cs4._take(next, 'load');
    eq(M.REC.pastToRead(cs4), [YARD(5)], 'the server\'s last ended session is read');
    ok(!M.REC.recordPast(cs4, YARD(5), answer(cs4, YARD(5), 'training_yard_melee')), 'a yard\'s is no row');
    eq(M.REC.pastToRead(cs4), [], 'and is not read again');
    /* VIEWED: the hunt ended in view (its card), then nine yard sessions run and stop: the hunt keeps its row beside ONE yard row */
    let v = 10;
    const run = clone(FIX); run.version = v++; run.hunt = { session: { id: 'sess-h', hunt: 'wickstead', preset: 1, phase: 'hunting', bag: [], tally: {} }, pose: FIX.hunt.pose };
    let cur = run;
    const cs3 = sessionOn([], () => cur);
    await cs3._take(run, 'load');
    cur = Object.assign(endedEnv(v++), {}); cur.hunt.session.id = 'sess-h'; cur.hunt.session.hunt = 'wickstead';
    await cs3.load();
    for (let n = 1; n <= 9; n++) { cur = yardEnv(v++, YARD(10 + n), false, null); await cs3.load(); cur = yardEnv(v++, YARD(10 + n), true, null); await cs3.load(); }
    const rows = M.REC.summariesOf(cs3);
    eq([rows.filter((x) => x.train).length, rows.some((x) => x.id === 'sess-h'), rows[0] && rows[0].id], [1, true, YARD(19)], 'one yard row (the newest) and the hunt still listed');
  });

  await t('A5 a new hunt after an ended one says so once (the shell closes the old summary: playtest v0.2.127)', async () => {
    const calls = [];
    const cs = sessionOn(calls, () => endedEnv(8));
    const run = (id, v) => { const e = clone(FIX); e.version = v; e.hunt = { session: { id, hunt: 'mill_cellar', preset: 1, phase: 'hunting', bag: [], tally: {} }, pose: FIX.hunt.pose }; return e; };
    await cs._take(run('sess-9', 7), 'load');
    ok(!M.REC.takeStarted(cs), 'the first hunt this page sees is no new start');
    ok(await cs.load(), 'the ended envelope applied');
    ok(M.REC.takeFresh(cs), 'the ended hunt is fresh');
    await cs._take(run('sess-10', 9), 'load');
    ok(M.REC.takeStarted(cs), 'the next hunt starting is told');
    ok(!M.REC.takeStarted(cs), 'and told once');
    /* a party of the player's own four: three are off the screen as the hunt ends and the next one starts; a press on such a hero's card opened the
       last hunt's report over the fight, once for each (hunting review 2026-12-23 H157) */
    const off = sessionOn([], () => endedEnv(8));
    await off._take(run('sess-9', 7), 'load');
    ok(await off.load(), 'the ended envelope applied');
    await off._take(run('sess-10', 9), 'load');
    ok(!M.REC.takeFresh(off), 'a hero shown again in the next hunt opens no report of the last one');
  });

  await t('A5c with a next hunt set, the new report\'s press names it and starts it, never "Hunt Again" (played 2026-12-29)', async () => {
    const at = (f) => import(pathToFileURL(join(M.ROOT, f)).href), SI = await at('src/shell/windows/hunt-summary-iron.js'), pid = '00000000-0000-4000-a000-0000000000aa';
    const hero = (slot, plan, o = {}) => { const s = { company: { wear_upgrades: false, if_one_falls: 'all_home', heroes: 2, ...(plan ? { plan_hunt: plan } : {}) },
      party: o.alone ? undefined : { id: pid, hunt: 'wickstead', max: 4, leader_seat: 0, self_seat: slot, members: [0, 1].map((seat) => ({ seat, name: 'Hero ' + seat, level: 9, weapon: 'shield', hunting: !!o.out && seat === 1, unit: seat + 1, hp: 100, hp_max: 100, away: false })) } }; return { slot, read: (k) => s[k] }; };
    const cur = { hunt: 'wickstead', preset: 0, hoursLimit: null, bag: [], reason: 'left' };
    const sends = (cs, peers, iron = true, c = cur) => { const r = SI.againOf({ doc: { documentElement: { getAttribute: () => (iron ? 'iron' : null) } }, peers: () => peers }, cs, c); return r.hunt + (r.next ? ' ' + SI.againName({}, cs, c, null, null, 'x', r.next) : ''); };
    const lead = hero(0, 'mosslight_glade'), mate = hero(1, null), out = hero(0, 'mosslight_glade', { out: true }), lone = hero(0, 'mosslight_glade', { alone: true });
    eq([sends(lead, [lead, mate]), sends(mate, [lead, mate]), sends(lone, [lone]), sends(out, [out]), sends(mate, [mate]), sends(lead, [lead, mate], false), sends(lead, [lead, mate], true, { ...cur, hunt: 'mosslight_glade' })],
      ['mosslight_glade Start Next Hunt', 'mosslight_glade Start Next Hunt', 'mosslight_glade Start Next Hunt', 'wickstead', 'wickstead', 'wickstead', 'mosslight_glade'], 'what the press sends and says');
  });

  await t('A5b the report of a hunt the party left opens once every hero is home (played 2026-12-29: all dashes, then the heroes one by one)', async () => {
    const at = Date.parse(FIX.now), iso = (ms) => new Date(at + ms).toISOString(), pid = '00000000-0000-4000-a000-0000000000aa';
    const env = (v, slot, o) => { const e = endedEnv(v), n = [0, 1]; e.now = iso(0); e.hunt_server_now_ms = at;
      e.party = { id: pid, hunt: 'mill_cellar', max: 4, leader_seat: 0, self_seat: slot, members: n.map((seat) => ({ seat, name: 'Hero ' + seat, level: 9, weapon: 'shield', hunting: true, unit: seat + 1, hp: 100, hp_max: 100, away: false })) };
      Object.assign(e.hunt.session, { id: 'sess-' + slot, entered_at: iso(-600000), ended_at: o.on ? null : iso(-1000 - (o.late || 0)), end_reason: o.on ? null : o.why || 'left', phase: o.on ? 'hunting' : 'ended' }); return e; };
    const party = async (o = {}) => { const envs = [env(8, 0, o), env(8, 1, {})], two = envs.map((e) => sessionOn([], () => e));
      two[1].slot = 1; two[1].leaveAt = () => (o.stays ? null : at + 4000);
      for (const [i, cs] of two.entries()) await cs._take(env(7, i, { on: true }), 'load');
      await two[0].load(); return two; };
    const two = await party();
    ok(!M.REC.takeFresh(two[0], two), 'a hero of the party is still on its way');
    ok(await two[1].load() && M.REC.takeFresh(two[0], two), 'everyone is home');
    for (const [o, what] of [[{ stays: true }, 'the rest of the party hunts on'], [{ why: 'stamina' }, 'nobody was called home'], [{ late: 60000 }, 'the last hero takes too long']]) {
      const all = await party(o);
      ok(M.REC.takeFresh(all[0], all), what);
    }
  });

  /* A6 SUMMARY IN A HUNT IS THE HUNT ON NOW (UI audit 2026-11-18: pressed mid-hunt it showed the hunt before): the open session's card,
     from the server's analyzer, marked live with the server's start; never stored, and gone once the hunt ends (its stored card takes over). */
  await t('A6 the hunt on now is its own card, from the server\'s analyzer, never stored', async () => {
    const calls = [];
    const cs = sessionOn(calls, () => endedEnv(8));
    const open = clone(FIX); open.version = 7;
    open.hunt = { session: { id: 'sess-9', hunt: 'mill_cellar', preset: 1, phase: 'hunting', entered_at: '2026-10-18T10:00:00Z', bag: [], tally: { kills: 3 } }, pose: FIX.hunt.pose };
    await cs._take(open, 'load');
    const card = M.REC.liveSummaryOf(cs);
    const an = FIX.hunt_analyzer.hero;
    ok(!!card && card.live === true && card.id === 'sess-9' && card.hunt === 'mill_cellar', 'the hunt on now has a live card: ' + JSON.stringify(card && [card.id, card.hunt, card.live]));
    eq(card && [card.kills, card.balance, card.since], [an.kills, an.balance, Date.parse('2026-10-18T10:00:00Z')], 'its figures are the analyzer\'s and its start the server\'s');
    ok(!M.REC.summariesOf(cs).some((x) => x.id === 'sess-9'), 'the live card was stored');
    ok(await cs.load(), 'the ended envelope applied');
    eq(M.REC.liveSummaryOf(cs), null, 'an ended hunt has no live card');
  });

  /* A7 (QA pass 8: the summary with its Equip, Bless and Sell was gone for good after one reload): a card the player has not closed keeps its
     way back (the hunt bar's Summary) across a reload; closed, it stays closed after the next. */
  await t('A7 an unclosed summary stays reachable across a reload, a closed one stays closed', async () => {
    const cs = sessionOn([], () => endedEnv(8));
    const open = clone(FIX); open.version = 7; open.hunt = { session: { id: 'sess-9', hunt: 'mill_cellar', preset: 1, phase: 'hunting', bag: [], tally: {} }, pose: FIX.hunt.pose };
    await cs._take(open, 'load');
    ok(await cs.load(), 'the ended envelope applied');
    ok(M.REC.summariesOf(cs).some((x) => x.id === 'sess-9'), 'the card was stored');
    let v = 20;
    const reload = async (from) => {
      const st = clone(from.record.residue);
      /* the hunt section as hr_state_of names it (huntOf: session_id, ended), beside the session block the recorder reads */
      const s = sessionOn([], () => { const e = Object.assign(endedEnv(++v), { client_state: st }); Object.assign(e.hunt, { session_id: 'sess-9', hunt_id: 'mill_cellar', ended: true }); return e; });
      await s._take(Object.assign(clone(open), { version: ++v, client_state: st }), 'load');
      await s.load();
      return s;
    };
    const cs2 = await reload(cs);
    ok(M.REC.summariesOf(cs2).some((x) => x.id === 'sess-9'), 'the reload holds the card');
    ok(!M.REC.summaryDone(cs2, 'sess-9'), 'after a reload the unclosed summary still has its way back');
    /* fit bar C2 (critic audit 2026-12-11, phone: the second reload left an empty Summary bar): an unclosed summary opens again on every load */
    ok(M.REC.takeFresh(cs2), 'the unclosed summary opens again after a reload');
    ok(M.REC.takeFresh(await reload(cs)), 'and after the next one');
    /* critic iron-play P2-12: once it has been on screen it no longer opens by itself on a load, and its way back (the hunt bar) stays */
    const seen = await reload(cs);
    M.REC.summarySeen(seen);
    const after = await reload(seen);
    ok(!M.REC.takeFresh(after), 'a summary already on screen does not open again on the next load');
    ok(!M.REC.summaryDone(after, 'sess-9'), '...and keeps its way back until it is closed');
    /* a switch to a hero whose hunt had already ended opens nothing, seen or not (playtest loop 5: the four heroes' cards, one a press) */
    const passed = await reload(cs);
    const mate = await reload(cs);
    M.REC.passEnded(passed, [mate]);
    ok(M.REC.takeFresh(passed), 'a hunt no card has told yet opens on the switch');
    const told = await reload(cs);
    ok(M.REC.takeFresh(mate), 'CONTROL: the mate\'s own card opened');
    M.REC.passEnded(told, [mate]);
    ok(!M.REC.takeFresh(told), 'a press on a hero\'s tab opens no summary of a hunt a mate\'s card told');
    /* read on the return while the party was still walking home, it opened once more as Hunt Complete (review 2026-12-31) */
    const read = await reload(cs);
    M.REC.summaryClosedBy(read);
    ok(!M.REC.takeFresh(read), 'a report closed before it opened by itself does not open again');
    /* ...and a day of Work later the return opened it a third time */
    const away = await import('../src/shell/windows/away.js'), line = (o, slot, more) => ({ slot, session: 'sess-9', ended: true, facts: { hunt: 'mill_cellar' }, ...more }), ctx = (o) => ({ peers: () => [Object.assign(o, { slot: 0 })] });
    ok(away.allRead(ctx(read), [line(read, 0), line(read, 1, { session: 'sess-8' })]), 'the return of a party whose report was closed is read');
    ok(!away.allRead(ctx(cs), [line(cs, 0)]) && !away.allRead(ctx(read), [line(read, 0), { slot: 1, work: 'town:job:x', facts: {} }]) && !away.allRead(ctx(read), [line(read, 0, { ended: false })]) && !away.allRead(ctx(read), []),
      'CONTROL: a report not read, a job beside it, and a hunt still on are told');
    M.REC.summaryClosedBy(cs2);
    ok(M.REC.summaryDone(cs2, 'sess-9'), 'closed, it is done');
    const cs3 = await reload(cs2);
    ok(M.REC.summaryDone(cs3, 'sess-9') && M.REC.summaryClosedFor(cs3, 'sess-9'), 'and stays closed after the next reload');
    ok(!M.REC.takeFresh(cs3), 'a closed summary never opens by itself');
  });

  await t('A3 a re-read before the residue put lands keeps the stored card (it never blinks out)', async () => {
    const calls = [];
    let v = 8;
    const cs = sessionOn(calls, () => Object.assign(endedEnv(v), { client_state: {} }));
    /* the server's copy names its client_state (hr_state_of always does): empty, the put has not gone. A frame that names none keeps
       the record's residue (envelope.js, 1184-frame-slim.sql), so a body without it would never test the pending card. */
    const open = clone(FIX); open.version = 7; open.hunt = { session: { id: 'sess-9', hunt: 'mill_cellar', preset: 1, phase: 'hunting', bag: [], tally: {} }, pose: FIX.hunt.pose };
    await cs._take(open, 'load');
    ok(await cs.load(), 'the ended envelope applied');
    ok(M.REC.summariesOf(cs).some((x) => x.id === 'sess-9'), 'the card is stored');
    /* the server's copy (no client_state yet: the debounced put has not gone) replaces the record */
    v = 9;
    ok(await cs.load(), 'the re-read applied');
    ok(M.REC.summariesOf(cs).some((x) => x.id === 'sess-9'), 'the re-read dropped the card the put had not sent yet');
    ok(await cs.flushResidue(), 'the put goes');
    ok(calls.some((c) => c.name === 'hr_put_client_states' && Array.isArray(c.args.p_puts[0].huntSummaries)), 'the put carries the card');
  });

  /* HS-25 (in-page, flaky 2026-10-22): the debounced put went, and a re-read built BEFORE the server stored it
     answered after: its client_state has no card, and nothing was pending any more, so the card blinked out. */
  await t('A4 a re-read that crossed the residue put in flight keeps the card until the server echoes it', async () => {
    const calls = [];
    let v = 8; let state;
    const cs = sessionOn(calls, () => Object.assign(endedEnv(v), { client_state: state || {} }));
    const open = clone(FIX); open.version = 7; open.hunt = { session: { id: 'sess-9', hunt: 'mill_cellar', preset: 1, phase: 'hunting', bag: [], tally: {} }, pose: FIX.hunt.pose };
    await cs._take(open, 'load');
    ok(await cs.load(), 'the ended envelope applied');
    ok(await cs.flushResidue(), 'the put goes (nothing is pending after it)');
    const put = calls.find((c) => c.name === 'hr_put_client_states').args.p_puts[0];
    v = 9;
    ok(await cs.load(), 'a re-read that predates the put applied');
    ok(M.REC.summariesOf(cs).some((x) => x.id === 'sess-9'), 'a re-read that crossed the put in flight dropped the card');
    /* the server echoes it (jsonb re-orders keys: the echo is matched key order aside) */
    const reorder = (o) => (Array.isArray(o) ? o.map(reorder) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).reverse().map((k) => [k, reorder(o[k])])) : o);
    state = reorder(clone(put)); v = 10;
    ok(await cs.load(), 'the echo applied');
    ok(M.REC.summariesOf(cs).some((x) => x.id === 'sess-9'), 'the echoed card is shown');
    /* once echoed, the server's word is the client's again: a later copy without it (another device) is shown as sent */
    state = { huntSummaries: [] }; v = 11;
    ok(await cs.load(), 'the later re-read applied');
    ok(!M.REC.summariesOf(cs).some((x) => x.id === 'sess-9'), 'an echoed field kept overriding the server forever');
  });

  /* ── Back in town (src/shell/back-in-town.js): a Level 5 sword hero home from the Cellar with the alpha fixture's bag, plans and bids ── */
  const { TN, UP } = M;
  const bag = [{ id: 'rat_tail', qty: 31 }, { id: 'iron_ore', qty: 12 }, { id: 'sticky_core', qty: 1 }, { id: 'bones', qty: 8 }, { id: 'wolf_pelt', qty: 3 },
    { id: 'leather_gloves', qty: 1 }, { id: 'bronze_belt', qty: 1 }, { id: 'shrimp', qty: 4 }];
  const rules = { locked: new Set(['sticky_core']), loot: { rat_tail: 'sell', iron_ore: 'sell', sticky_core: 'sell', bones: 'sell', wolf_pelt: 'deposit', shrimp: 'sell' } };
  const bids = new Map([['rat_tail', 6], ['iron_ore', 5], ['sticky_core', 35], ['wolf_pelt', 7], ['shrimp', 2]]);
  const blessings = { tiers: [{ tier: 1, price: 0, held: false }, { tier: 2, price: 0, held: false }, { tier: 3, price: 0, held: false }], freeUntil: 30 };
  const plan = UP.upgradePlan({ equipment: { weapon: 'bronze_sword' }, bag, skills: { defense: { level: 1 }, melee: { level: 1 } }, level: 5 });
  const steps = (over) => TN.townSteps(Object.assign({ plan, bag, rules, bids, blessings, purse: 100, did: new Map() }, over || {}));

  /* T-FIN3 (final walkthrough 2026-12-22): Sell Spare Gear asks first and its question names the pieces; a paid Blessing asks by its price; a free one never */
  await t('T-FIN3 Sell Spare Gear asks with its list first', () => {
    const spare = TN.townAsk({ id: 'spare', count: 3, gold: 120, title: 'Sell 3 spare pieces for 120 gp', words: 'Outgrown: Bronze Helm, Iron Boots and Leather Body' });
    eq(spare, { key: 'spare:3:120', words: 'Sell 3 spare pieces for 120 gp?\nOutgrown: Bronze Helm, Iron Boots and Leather Body' }, 'the spare sale\'s question');
    /* T147: the dearest piece is named, never the "1 more"; the tip names every one */
    const sale = { id: 'spare', count: 4, gold: 97, title: 'Sell 4 spare pieces for 97 gp', words: 'x', pieces: [{ id: 'bronze_belt', bid: 4 }, { id: 'bronze_helm', bid: 6 }, { id: 'iron_boots', bid: 30 }, { id: 'iron_platebody', bid: 57 }] };
    eq(TN.townAsk(sale).words, 'Sell 4 spare pieces for 97 gp?\nOutgrown: Iron Platebody, Iron Boots, Bronze Helm and 1 more', 'the sale\'s question names its dearest pieces');
    eq(TN.spareWords(sale), 'Outgrown: Iron Platebody, Iron Boots, Bronze Helm and Bronze Belt', 'the sale\'s tip names them all');
    eq([TN.townAsk({ id: 'spare', count: 0 }), TN.townAsk({ id: 'bless', cost: 0 }), TN.townAsk({ id: 'sell', count: 2 })], [null, null, null], 'a step with nothing to ask asks');
    eq(TN.townAsk({ id: 'bless', cost: 500, name: 'Aldric' }), { key: 'bless:500', words: 'Bless Aldric for 500 gp? The Blessing is consumed on death.' }, 'a paid Blessing asks by its price, with whose and how long');
  });

  await t('T1 the steps come from the server\'s sections, in order, each with its real count and value', () => {
    const r = steps();
    eq(r.steps.map((s) => s.id), ['equip', 'sell', 'deposit', 'bless'], 'the four steps, in the order a player does them');
    eq(r.steps.map((s) => s.title), ['Equip Upgrades (2)', 'Sell 2 Stacks for 246 gp', 'Deposit 1 Stack Worth 21 gp', 'Bless I, II and III'], 'the titles carry the count and the value');
    eq(r.steps.map((s) => s.verb), ['Equip', 'Sell', 'Deposit', 'Bless'], 'the presses are the glossary\'s words');
    const sell = r.steps[1];
    /* the LOOT PLAN's rule, Dispatch loot's own (Coordinator 2026-11-11): never a locked stack (Sticky Core), the kit (Shrimp) or a stack with no bid (Bones) */
    eq(sell.lines, [{ item: 'rat_tail', qty: 31 }, { item: 'iron_ore', qty: 12 }], 'the sale names the plan\'s Sell stacks whole, and nothing else');
    eq(sell.words, 'Marked Sell: Rat Tail and Iron Ore', 'the sale says whose rule it is');
    eq(r.steps[0].ops, { gloves: 'leather_gloves', belt: 'bronze_belt' }, 'Equip is the plan\'s ONE delta');
    /* the gloves' numbers are the gear formula's (src/data/gear-stats.generated.js: leather is Defense, Ranged and 0.2% Critical Chance), so a
       sword hero's first gain is the Defense */
    eq(r.steps[0].words, 'Upgrade: Leather Gloves (+1 Medium Armor) and Bronze Belt (+2 Heavy Armor)', 'Equip says what goes on');
    eq(r.steps[2].lines, [{ item: 'wolf_pelt', qty: 3 }], 'Deposit names the plan\'s Deposit stacks whole');
    eq(r.steps[2].words, 'Marked Deposit: Wolf Pelt, frees 1 bag space', 'Deposit says what it frees');
    /* a locked stack is never moved by a plan (the server's Dispatch loot skips it too): locked, the Wolf Pelt leaves no Deposit step */
    eq(steps({ rules: { locked: new Set(['sticky_core', 'wolf_pelt']), loot: rules.loot } }).steps.map((s) => s.id), ['equip', 'sell', 'bless'], 'a locked Deposit stack is not a step');
    eq([r.steps[3].tiers, r.steps[3].words], [[1, 2, 3], 'Free Until Level 30'], 'Bless names the tiers not on');
    /* ONE LINE ON WHAT A BLESSING DOES (L03, retention R6), from the server's tier rows: each tier's permille counts the ones under it, so the top
       tier's is the cut with all of them on */
    const said = { tiers: [{ tier: 1, price: 0, held: false, permille: 250 }, { tier: 2, price: 0, held: false, permille: 500 }, { tier: 3, price: 0, held: false, permille: 750 }], freeUntil: 30 };
    /* ...as the row's hover, the price its one fact (critic iron-play P1-4: three sentences under one row) */
    eq([steps({ blessings: said }).steps[3].words, steps({ blessings: said }).steps[3].tip], ['Free Until Level 30', 'A Blessing reduces the XP and skill progress you lose on death by 75%. It is consumed on death.'], 'Bless says what a Blessing does');
    eq(steps({ blessings: { ...said, tiers: said.tiers.map((x) => ({ ...x, price: 1000, held: x.tier === 1 })) }, purse: 5000 }).steps[3].words,
      'Cost 2,000 gp', '...and what the ones not on cost');
    /* ONE BLESSING (lane/level-costs, 2026-11-22): its row reads as a state, "Not blessed", never "Bless I" */
    const one = steps({ blessings: { tiers: [{ tier: 1, price: 0, held: false, permille: 750 }], freeUntil: 30 } }).steps.find((s) => s.id === 'bless');
    eq(one && [one.title, one.verb], ['Receive a Blessing', 'Bless'], 'one Blessing is the objective Receive a Blessing, its press Bless (owner 2026-12-22: never Blessed, the hero\'s status)');
    /* QA pass 9 F4: once pressed and on, the done row said the state it was pressed in ("Not blessed · Done") */
    const on = steps({ blessings: { tiers: [{ tier: 1, price: 90, held: true, permille: 300 }], freeUntil: null }, did: new Map([['bless', 'Receive a Blessing']]) }).steps.find((s) => s.id === 'bless');
    eq(on && [on.done, on.title], [true, 'Receive a Blessing'], 'a Blessing bought from the card keeps its objective, done (the objective is never "Blessed", owner 2026-12-22)');
    /* one sale's worth of lines: 70 planned stacks sell 64 now, the rest on the next press */
    const many = Array.from({ length: 70 }, (_, i) => ({ id: 'stack_' + i, qty: 1 }));
    const r70 = steps({ bag: many, rules: { locked: new Set(), loot: Object.fromEntries(many.map((x) => [x.id, 'sell'])) }, bids: new Map(many.map((x) => [x.id, 3])) });
    const s70 = r70.steps.find((s) => s.id === 'sell');
    eq([s70.count, s70.lines.length, s70.title], [64, 64, 'Sell 64 Stacks for 192 gp'], 'one sale\'s worth of lines');
    /* Bless only while the purse covers the next tier (the server prices each); a purse not read reads as enough */
    const dear = { tiers: [{ tier: 1, price: 500, held: true }, { tier: 2, price: 900, held: false }, { tier: 3, price: 1400, held: false }], freeUntil: null };
    eq(steps({ blessings: dear, purse: 100 }).steps.map((s) => s.id), ['equip', 'sell', 'deposit'], 'short of the next Blessing, no Bless step');
    eq(steps({ blessings: dear, purse: 900 }).steps[3].title + ' · ' + steps({ blessings: dear, purse: 900 }).steps[3].words, 'Bless II and III · Cost 2,300 gp', 'the purse covers the next');
    eq(steps({ blessings: dear, purse: null }).steps.length, 4, 'a purse not read yet is not a refusal');
    /* after a hunt whose death costs nothing (the Tower: QA gate 2026-11-17, the climb's card upsold Bless I/II/III) there is no Bless step */
    eq(steps({ free: true }).steps.map((s) => s.id), ['equip', 'sell', 'deposit'], 'no Bless step after a free-death mode');
    /* critic 1 F20 (2026-12-13): a FREE Blessing is said on one card a day, not on all 15; a press on that card keeps its row, a priced one is
       still offered on every card. blessDay: the first card a hero shows on a UTC day takes it, any other card that day is quiet */
    eq(steps({ blessQuiet: true }).steps.map((s) => s.id), ['equip', 'sell', 'deposit'], 'a free Blessing already said today is not a step');
    eq(steps({ blessQuiet: true, did: new Map([['bless', 'Bless I, II and III']]) }).steps.map((s) => s.id), ['equip', 'sell', 'deposit', 'bless'], 'pressed on this card, its row stays');
    eq(steps({ blessQuiet: true, blessings: dear, purse: 900 }).steps.map((s) => s.id), ['equip', 'sell', 'deposit', 'bless'], 'a priced Blessing is offered on every card');
    const memo = new WeakMap(), hero = {}, D1 = Date.parse('2026-12-13T09:00:00Z'), D2 = Date.parse('2026-12-14T09:00:00Z');
    eq([TN.blessDay(memo, hero, 'a', D1), TN.blessDay(memo, hero, 'a', D1 + 60000), TN.blessDay(memo, hero, 'b', D1 + 3600000), TN.blessDay(memo, hero, 'b', D2), TN.blessDay(memo, {}, 'c', D2)],
      [true, true, false, true, true], 'the first card of a day says it on every repaint, a later card that day does not, the next day does, another hero has its own');
    /* nothing to do at all: no steps, Hunt again is the press (no plan, and no junk: the Rat Tail and the Sticky Core, a part no imbuement
       names, lane/tp-im-steps, are the bag's junk, T7) */
    const none = steps({ plan: { ops: {}, picks: [], choices: [] }, bag: bag.filter((r) => r.id !== 'rat_tail' && r.id !== 'sticky_core'), rules: { locked: new Set(), loot: {} }, blessings: { tiers: dear.tiers.map((x) => ({ ...x, held: true })), freeUntil: null } });
    eq([none.steps.map((s) => s.id), none.primary], [['materials'], 'again'], 'nothing to do lists the materials alone, and Hunt again is the press');
    eq(steps({ plan: null, bag: null, rules: null, bids: null, blessings: null, purse: null }).steps, [], 'sections not read yet list nothing');
  });

  await t('T2 the first open step is the one gold press, else Hunt Again', () => {
    eq(steps().primary, 'equip', 'Equip first');
    eq(steps({ plan: { ops: {}, picks: [] } }).primary, 'sell', 'with nothing to wear, Sell');
    const did = new Map([['equip', 'Equip Upgrades (2)'], ['sell', 'Sell 2 Stacks for 246 gp']]);
    const r = steps({ plan: { ops: {}, picks: [] }, bag: bag.filter((x) => x.id !== 'rat_tail' && x.id !== 'sticky_core'), rules: { locked: new Set(), loot: { wolf_pelt: 'deposit' } }, did });
    eq([r.steps.map((s) => s.id + (s.done ? ':done' : '')), r.primary], [['equip:done', 'sell:done', 'deposit', 'materials', 'bless'], 'deposit'], 'past the done rows, the first open step');
  });

  await t('T3 a pressed step with nothing left reads Done with the title it was pressed with, and stays', () => {
    const did = new Map([['sell', 'Sell 2 Stacks for 246 gp']]);
    const sold = steps({ bag: bag.filter((r) => r.id !== 'rat_tail' && r.id !== 'iron_ore'), did });
    const row = sold.steps.find((s) => s.id === 'sell');
    eq([row.done, row.title, row.words], [true, 'Sell 2 Stacks for 246 gp', ''], 'Done, saying what it did');
    /* pressed, but a refusal left stacks behind: open again with what is left */
    const left = steps({ bag: bag.filter((r) => r.id !== 'rat_tail'), did }).steps.find((s) => s.id === 'sell');
    eq([left.done, left.title], [false, 'Sell 1 Stack for 60 gp'], 'what is left stays a press');
  });

  await t('T4 Deposit is ONE hr_bank_move_many naming the plan\'s stacks, all or nothing', async () => {
    const lines = [{ item: 'wolf_pelt', qty: 3 }, { item: 'bones', qty: 8 }, { item: 'rat_tail', qty: 2 }];
    const calls = [];
    let refuse = null;
    const server = { accrue: async () => ({ ok: true, body: {} }), rpc: async (name, args) => {
      calls.push({ name, args });
      if (name === 'hr_load') return { ok: true, body: endedEnv(8) };
      if (name === 'hr_bank_move_many') return refuse ? { ok: false, body: { ok: false, error: refuse, item: 'bones', index: 1 } } : { ok: true, body: { ok: true, count: 3 } };
      return { ok: true, body: { ok: true } };
    } };
    const cs = new CS.CharacterSession({ slot: 0, uid: 'u', now: () => 0, server, setTimer: () => 0, clearTimer: () => {} });
    const r = await TN.depositPlanned({ server }, cs, lines);
    eq([r.ok, r.moved], [true, 3], 'every stack went, the server\'s count');
    const many = calls.filter((c) => c.name === 'hr_bank_move_many');
    eq([many.length, many[0].args.p_slot, many[0].args.p_items], [1, 0, [{ item: 'wolf_pelt', dir: 'deposit' }, { item: 'bones', dir: 'deposit' }, { item: 'rat_tail', dir: 'deposit' }]], 'ONE bulk move naming the stacks, no counts');
    ok(!calls.some((c) => c.name === 'hr_bank_move'), 'never a per-stack hr_bank_move');
    /* refused: nothing moved, the server's reason stands, still one ask */
    refuse = 'bank_full';
    const no = await TN.depositPlanned({ server }, cs, lines);
    eq([no.ok, no.error, no.moved], [false, 'bank_full', 0], 'a refusal moves nothing');
    eq(calls.filter((c) => c.name === 'hr_bank_move_many').length, 2, 'one ask per press');
  });

  await t('T12 the armory: a Level 7 club with 21,590 gold reads the Iron Warhammer as its next buy and buys it at the price it read', async () => {
    const { NB } = M;
    /* designer 2026-12-11, lane/gold-sink (three playtests: a club swung the Practice Club at 14 with 341,000 gold). The Shop's rows as the
       server lists them (src/data/supply-basics.js SHOP_ARMORY: the plain iron weapon a way, 1.5 h of wage at item Level 20) */
    const SB = await import(pathToFileURL(join(ROOT, 'src/data/supply-basics.js')).href);
    const offers = SB.SUPPLY_SHOP_OFFERS.filter((o) => SB.SHOP_LISTED_OFFER_IDS.has(o.offer)).map((o) => ({ offer: o.offer, item: o.item, kind: o.kind, price: o.price }));
    const shop = { offers, bids: new Map() };
    const club = { weapon: 'practice_club', helmet: 'leather_helmet', gloves: 'leather_gloves', belt: 'bronze_belt', cape: 'traveler_cape', necklace: 'hunter_necklace',
      earrings: 'copper_studs', ring1: 'copper_ring', ring2: 'copper_ring' };
    const sk = { melee: { level: 7, xp: 0 }, defense: { level: 5, xp: 0 } };
    const at = (over) => NB.nextBuy(Object.assign({ purse: 21590, equipment: club, skills: sk, level: 7, prefer: 'medium', chosen: null, shop, dummy: null, home: null, bag: [], bank: [] }, over || {}));
    const price = SB.armoryPrice('iron_warhammer');
    eq(price, 21000, 'the armory\'s price: 1.5 h of wage at item Level 20, as a list price');
    const nb = at();
    eq(nb && [nb.kind, nb.title, nb.icon, nb.place], ['weapon', 'Next Purchase: Iron Warhammer (21,000 gp, Level 10)', 'iron_warhammer', { kind: 'shop', item: 'iron_warhammer' }],
      'a Level 7 club saves for the hammer it wears at 10, its own family');
    ok(/vs Practice Club$/.test(nb.words), 'it says what it beats: ' + nb.words);
    /* power before comfort: a cheaper bag rung the purse also covers waits behind it */
    eq(at({ bagGrow: { next: { gold: 3000, adds: 20 } } }).kind, 'weapon', 'the weapon before a 3,000 gp bag rung');
    /* short of it, the Shop's own goal line (no find: a drop is not bought) names it as the nearest, with how much more */
    const short = NB.shopGoals({ purse: 15000, equipment: club, skills: sk, level: 7, prefer: 'medium', chosen: null, shop, dummy: null, home: null, bag: [], bank: [], block: null })[0];
    eq(short && [short.kind, short.short, short.words.endsWith('Need 6,000 gp more.')], ['weapon', 6000, true], 'short of it: the Shop\'s goal line, with how much more');
    /* at 10 it is gearBuy's plain buy (the armory alone on the shelf here: a cheaper jewel the Level now wears goes first, the cheapest rule) */
    const arms = { offers: offers.filter((o) => SB.SHOP_ARMORY.items.includes(o.item)), bids: new Map() };
    eq(at({ level: 10, shop: arms, skills: { melee: { level: 10, xp: 0 }, defense: { level: 8, xp: 0 } } }).title, 'Next Purchase: Iron Warhammer (21,000 gp)', 'at 10 it is a plain buy');
    /* critics 2026-12-13 C1-F7 / C2-F14: at Level 10 with 83,220 gold the whole Shop named a 390 gp ring over the covered Iron Warhammer (+16 damage):
       the weapon the purse covers comes first. C2-F19: one already in the bag is never the buy again */
    const ten = at({ level: 10, purse: 83220, skills: { melee: { level: 10, xp: 0 }, defense: { level: 8, xp: 0 } } });
    eq(ten && ten.title, 'Next Purchase: Iron Warhammer (21,000 gp)', 'at 10 with the whole Shop, the covered weapon before a ring');
    const held = at({ bag: [{ id: 'iron_warhammer', qty: 1 }] });
    eq(held && held.icon !== 'iron_warhammer', true, 'a hammer already in the bag is never the next buy: ' + (held && held.title));
    eq(at({ level: 5 }) && at({ level: 5 }).kind !== 'weapon', true, 'never more than three Levels ahead');
    eq(at({ equipment: { ...club, weapon: 'iron_warhammer' } }) && at({ equipment: { ...club, weapon: 'iron_warhammer' } }).kind !== 'weapon', true, 'worn already: never again');
    const bow = at({ equipment: { ...club, weapon: 'practice_bow' }, skills: { ranged: { level: 7, xp: 0 }, defense: { level: 5, xp: 0 } } });
    eq(bow && bow.icon, 'longbow', 'a bow reads its own family\'s, never the hammer');
    /* the buy: the edge sells the offer the Shop listed at the price the row showed, and the purse covers it (shop-buy.js, catalogue.js) */
    const CAT = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/catalogue.js')).href);
    const SBUY = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/shop-buy.js')).href);
    const r = SBUY.resolveOffer('supply.iron_warhammer');
    eq([r.ok, r.offer && r.offer.gold, r.offer && SBUY.shownGate(21000, r.offer), CAT.SHOP_LISTED_OFFERS.has('supply.iron_warhammer')],
      [true, 21000, null, true], 'shop_buy sells it (a listed offer), at the price the row showed');
    const d = SBUY.buyDelta(r.offer, 1);
    eq([d.gold, d.items, 21590 + d.gold >= 0], [-21000, { iron_warhammer: 1 }, true], 'one hammer for 21,000 gold, out of 21,590');
  });
  await t('T12d a party\'s climb says its figures once (playtest loop 9): the table holds the Level, the XP and the gold', async () => {
    const { climbResult } = await import(pathToFileURL(join(ROOT, 'src/shell/windows/hunt-summary.js')).href);
    const r = { level: { name: 'Level', from: 17, to: 17 }, ups: ['Melee 1 to 2'], figs: [{ key: 'xp' }, null, { key: 'kills' }] };   // null: a record that never counted its gold (the whole report failed to open on it, 2026-12-23)
    eq([climbResult(r, 4).level, climbResult(r, 4).figs.map((f) => f.key), climbResult(r, 4).ups.length, climbResult(r, 1)], [null, ['kills'], 1, r], 'a party of four, and a lone climber');
  });

  await t('T12e a climb that ended on a fall says the floor\'s Level beside the hero\'s (playtest loop 10)', async () => {
    const { climbEnd, wallWords } = await import(pathToFileURL(join(ROOT, 'src/shell/tower-words.js')).href);
    const tw = { last: { session: 's1', top: 42, start: 41, bestBefore: 42, board: null, firstGold: 0, withheld: 0, keys: [] }, pays: null, chest: null };
    const end = (reason) => climbEnd(tw, { id: 's1', hunt: 'burning_tower', reason }, 'burning_tower');
    eq([wallWords(end('died'), 'Brannoch', 17), wallWords(end('died'), 'Brannoch', 43), wallWords(end('floor_time'), 'Brannoch', 17)],
      ['The monsters on Floor 43 are Level 43, and Brannoch is Level 17. To climb higher, gain Levels or wear better gear.', '', ''], 'under the floor, level with it, and out of time');
  });

  await t('T12f a party\'s climb is told by the hero who climbed highest (play review, 2026-12-28), with the gold every hero\'s first clears paid', async () => {
    const { endOf, partyClimb } = await import(pathToFileURL(join(ROOT, 'src/shell/windows/report-ends.js')).href), { climbEnd } = await import(pathToFileURL(join(ROOT, 'src/shell/tower-words.js')).href);
    const { towerOf } = await import(pathToFileURL(join(ROOT, 'src/session/tower-sections.js')).href), { TOWER_RULES } = await import(pathToFileURL(join(ROOT, 'src/data/tower.js')).href);
    const hunt = TOWER_RULES.hunt, id = (n) => '00000000-0000-4000-8000-00000000000' + n;
    const base = { hunt, rules: { room_size: 5, landing_every: 10, floor_limit_ms: 600000, landing_limit_ms: 900000, floor_top: 1000 } };
    const hero = (slot, top, first) => ({ slot, read: (k) => (k === 'tower' ? Object.assign({}, base, { last: { session: id(slot), start: 61, top, floors: top - 60, end_reason: 'died', keys: [], withheld: 0, first_gold: first, best_before: 60 } }) : undefined) });
    const heroes = [hero(0, 69, 0), hero(1, 99, 123000)], card = (slot) => ({ id: id(slot), hunt, reason: 'died', at: 1, ms: 1000 });
    const cards = new Map(heroes.map((h) => [h.slot, card(h.slot)])), mine = climbEnd(towerOf(heroes[0]), card(0), hunt);
    const end = partyClimb(endOf(card(0), mine), cards, heroes, hunt).climb, row = (k) => (end.rows.find((r) => r.id === k) || {}).v;
    eq([mine.run.top, end.run.top, end.fell.floor, end.by.slot, row('first')], [69, 99, 100, 1, '123,000 gp'], 'the leader fell on Floor 70, the party reached Floor 99');
  });

  await t('T12g an own drink with none from the Shop behind it (play review, 2026-12-28): Hunts says how long it lasts, the report who ran out', async () => {
    const { lastsOf, ranDry } = await import(pathToFileURL(join(ROOT, 'src/shell/supply-dry.js')).href), H = 3600000, own = (n) => ({ own: { id: 'turnip_juice', name: 'Turnip Juice', n }, store: null });
    const hero = (name, supplies, ms = 10 * H) => ({ slot: name === 'Pell' ? 0 : 1, read: (k) => (k === 'name' ? name : k === 'stamina' ? { ms: 12 * H, max_ms: 12 * H, hunting: true } : null), record: { residue: { huntSummaries: [{ id: 'a', ms, supplies }] } } });
    const pell = hero('Pell', [['turnip_juice', 'own', 100], ['cooked_shrimp', 'own', 900]]), hazel = hero('Hazel', []);
    eq([lastsOf(pell, 'drink', own(60)), lastsOf(pell, 'drink', own(150)), lastsOf(pell, 'drink', { ...own(60), store: { id: 'thin_turnip_juice' } }), lastsOf(hazel, 'drink', own(60))], [{ item: 'Turnip Juice', ms: 6 * H }, null, null, null], '60 at 10 an hour last 6h; enough, a Shop drink on the bar or a last hunt that used none says nothing');
    /* the first night, and the one after a night that ran out (reviews, 2026-12-31: 300 food for a hero, gone in under three hours both nights, unsaid) */
    const eats = (id, name, n) => ({ own: { id, name, n }, store: null }), fresh = { ...hero('Orla', []), record: { residue: { huntSummaries: [] } } }, hungry = hero('Orla', [['cooked_trout', 'own', 300]]);
    Object.assign(hungry.record.residue.huntSummaries[0], { report: { dry: [['cooked_trout', 2 * H]] } });
    const first = lastsOf(fresh, 'food', eats('cooked_trout', 'Cooked Trout', 300)), second = lastsOf(hungry, 'food', eats('cooked_trout', 'Cooked Trout', 300));
    eq([first && first.ms > 2 * H && first.ms < 5 * H, second && second.ms, lastsOf(fresh, 'food', eats('cooked_trout', 'Cooked Trout', 3000)), lastsOf(fresh, 'food', eats('salted_shrimp', 'Salted Shrimp', 3)), lastsOf(fresh, 'food', { ...eats('cooked_trout', 'Cooked Trout', 300), store: { id: 'salted_shrimp' } })],
      [true, 2 * H, null, null, null], 'a first hunt goes by what an hour of hunting eats, the next by when it ran out');
    const card = (supplies, at) => ({ id: 'a', supplies, report: { dry: [['turnip_juice', at]] } });
    eq(ranDry(new Map([[0, card([['turnip_juice', 'own', 70]], 5 * H)], [1, card([['turnip_juice', 'own', 70]], 4 * H)]]), [pell, hazel]), [['Turnip Juice Ran Out', 'Pell and Hazel, 4h In', 'loss']], 'two heroes, the first to run out');
    eq(ranDry(new Map([[0, card([['turnip_juice', 'own', 70], ['thin_turnip_juice', 'store', 9]], 5 * H)]]), [pell]), [], 'the Shop took over');
  });

  await t('T12h the report\'s header names the night\'s deepest Depth beside where the hunt stands (reviews, 2026-12-31: "Depth 1" over a night that reached 38)', async () => {
    const { depthSaid } = await import(pathToFileURL(join(ROOT, 'src/shell/windows/report-cards.js')).href);
    eq([depthSaid({ held: 1, deep: 38 }, true), depthSaid({ held: 5, deep: 5 }, true), depthSaid({ held: 2, deep: 25 }, false), depthSaid(null, true)], [{ now: 1, deep: 38 }, { now: 5, deep: 0 }, { now: 0, deep: 25 }, { now: 0, deep: 0 }], 'on: both, one when they are the same; over: the deepest');
  });

  await t('T12c the Burning Tower (playtest loop 9): its first climb is the press once the chores are done, never for a seat its leader moves', async () => {
    const { townSteps } = await import(pathToFileURL(join(ROOT, 'src/shell/back-in-town.js')).href);
    const { targetOf } = await import(pathToFileURL(join(ROOT, 'src/shell/goto.js')).href);
    const base = { plan: null, bag: [], rules: null, bids: null, blessings: null, purse: 0, did: new Map(), buy: null };
    const a = townSteps({ ...base, tower: true }), row = a.steps.find((s) => s.id === 'tower');
    eq([a.primary, row && targetOf(row.place)], ['tower', { win: 'tower', tab: 'climb', find: null }], 'the gold press opens the climb');
    eq(townSteps({ ...base, tower: true, plan: { picks: [{ id: 'iron_sword', slot: 'weapon', drops: [], gains: [] }], ops: {}, choices: [] } }).primary, 'equip', 'the chores first');
    eq([townSteps({ ...base, tower: true, led: true }).steps.length, townSteps(base).primary], [0, 'again'], 'a led seat, and a hero who has climbed, read no such row');
  });

  await t('T12f out of stamina (Tyler 2026-12-21: "if they come back with zero stamina they can go gather/craft"): a job in town is the first row and the press', async () => {
    const { targetOf } = await import(pathToFileURL(join(ROOT, 'src/shell/goto.js')).href);
    const base = { plan: null, bag: [], rules: null, bids: null, blessings: null, purse: 0, did: new Map(), buy: null };
    const a = TN.townSteps({ ...base, work: true }), row = a.steps.find((s) => s.id === 'work');
    eq([a.primary, row && row.verb, row && targetOf(row.place)], ['work', 'Work', { win: 'skills-trade', tab: 'jobs', find: null }], 'the gold press opens Work\'s Jobs');
    /* ...ahead of a chore, at the top of the list (1440x900: a fourth row sat under the fold, behind a gold Equip) */
    const busy = TN.townSteps({ ...base, work: true, plan: { picks: [{ id: 'iron_sword', slot: 'weapon', drops: [], gains: [] }], ops: {}, choices: [] } });
    eq([busy.primary, busy.steps.map((s) => s.id)], ['work', ['work', 'equip']], 'the job first, the chores after it');
    /* FROM A SESSION: the server's end, its stamina and the hero's pointer decide it */
    const home = async (reason, ms, kind) => {
      const e = clone(FIX);
      e.version = 9;
      e.hunt = Object.assign({}, e.hunt, { hunt_id: 'mill_cellar', ended: true, session: { end_reason: reason, ended_at: '2026-10-18T10:01:00Z' } });
      delete e.hunt_analyzer;
      delete e.hunt_events;
      e.stamina = { ms, max_ms: 10 * 3600000, hunting: false, at: '2026-10-18T10:01:00Z' };
      e.state = Object.assign({}, e.state, { active_kind: kind, active_id: kind === 'idle' ? null : 'copper_rock' });
      const cs = sessionOn([], () => e);
      ok(await cs.load(), 'the envelope applied');
      return TN.townStepsOf(cs, new Map());
    };
    const has = (r) => r.steps.some((s) => s.id === 'work');
    eq([has(await home('stamina', 0, 'idle')), (await home('stamina', 0, 'idle')).primary], [true, 'work'], 'out of stamina and idle: Work, never Hunt Again');
    eq([has(await home('stamina', 5 * 3600000, 'idle')), has(await home('stamina', 0, 'gather')), has(await home('heals_out', 0, 'idle'))], [false, false, false],
      'rested again, already at a job, or another end: no such row');
  });

  await t('T12b the banded armor (playtest loop 8): a Level 20 hero in Iron is sold its own weight, every piece under Steel, and the server sells it', async () => {
    const SB = await import(pathToFileURL(join(ROOT, 'src/data/supply-basics.js')).href);
    const BA = await import(pathToFileURL(join(ROOT, 'src/data/banded-armor.js')).href);
    const IT = (await import(pathToFileURL(join(ROOT, 'src/data/items.js')).href)).ITEMS;
    const { shelfFor } = await import(pathToFileURL(join(ROOT, 'src/shell/windows/shop.js')).href);
    const SBUY = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/shop-buy.js')).href);
    const offers = SB.SUPPLY_SHOP_OFFERS.filter((o) => SB.SHOP_LISTED_OFFER_IDS.has(o.offer)).map((o) => ({ offer: o.offer, item: o.item, kind: o.kind, price: o.price }));
    const iron = { weapon: 'iron_sword', helmet: 'iron_helm', body: 'iron_platebody', pants: 'iron_platelegs', boots: 'iron_boots', gloves: 'iron_gauntlets', belt: 'iron_belt' };
    const cs = (equipment) => ({ slot: 0, read: (k) => ({ equipment, level: { level: 20 } }[k] ?? null) });
    const shelf = shelfFor(cs(iron), offers).filter((o) => BA.BANDED_ARMOR.includes(o.item)).map((o) => o.item).sort();
    eq(shelf, ['banded_belt', 'banded_boots', 'banded_gauntlets', 'banded_helm', 'banded_platebody', 'banded_platelegs'], 'a hero in plate reads the six plate pieces');
    eq(shelfFor(cs({}), offers).length, offers.length, 'a hero with no weight yet reads all three');
    eq(shelfFor(cs(iron), offers).filter((o) => !BA.BANDED_ARMOR.includes(o.item)).length, offers.length - 18, 'nothing else leaves the shelf');
    for (const id of BA.BANDED_ARMOR) {
      const it = IT[id], from = IT[BA.bandedArmorFrom(id)], next = Object.values(IT).find((x) => x.slot === it.slot && x.armourClass === it.armourClass && x.step === 2 && !x.cutOf && !x.statsAs);
      const power = (x) => ['defB', 'rangeAtkB', 'magicAtkB', 'magicStrB'].reduce((n, k) => n + Math.max(0, x[k] || 0), 0);
      ok(power(it) > power(from) && power(next) > power(it) && it.reqLv === 20, id + ' stands between ' + from.n + ' and ' + next.n + ': ' + [from, it, next].map(power));
      const r = SBUY.resolveOffer('supply.' + id);
      ok(r.ok && r.offer.gold === SB.armoryPrice(id), id + ' is sold at the armory\'s price');
    }
  });

  await t('T12c the Level 15 step (fit-bar v0.3.36 C3): from Level 12 Next buy names a ring to choose, then the second, then earrings, then nothing, and the server sells each', async () => {
    const { NB } = M;
    const SB = await import(pathToFileURL(join(ROOT, 'src/data/supply-basics.js')).href);
    const JP = await import(pathToFileURL(join(ROOT, 'src/data/journeyman-pieces.js')).href);
    const IT = (await import(pathToFileURL(join(ROOT, 'src/data/items.js')).href)).ITEMS;
    const SBUY = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/shop-buy.js')).href);
    const offers = SB.SUPPLY_SHOP_OFFERS.filter((o) => SB.SHOP_LISTED_OFFER_IDS.has(o.offer)).map((o) => ({ offer: o.offer, item: o.item, kind: o.kind, price: o.price }));
    const worn = { weapon: 'iron_warhammer', helmet: 'iron_helm', body: 'iron_platebody', pants: 'iron_platelegs', boots: 'iron_boots', gloves: 'iron_gauntlets', belt: 'iron_belt',
      cape: 'traveler_cape', necklace: 'wolfbone_torc', earrings: 'fang_studs', ring1: 'banded_signet', ring2: 'banded_signet' };
    const buy = (over, level = 15, purse = 60000, bag = []) => NB.nextBuy({ purse, equipment: { ...worn, ...over }, prefer: 'heavy', chosen: 'heavy', shop: { offers, bids: new Map() },
      skills: { melee: { level: 15, xp: 0 }, defense: { level: 15, xp: 0 } }, level, bag, bank: [], dummy: null, home: null });
    const say = (r) => r && [r.kind, r.title, r.words, r.place && r.place.item];
    eq(say(buy({})), ['perk', 'Next Purchase: Ring with a perk (14,000 gp)', 'Bellows Ring (Surge), Flint Ring (Keen) or Sickle Ring (Follow-through)', 'bellows_ring'], 'two Level 10 rings on');
    eq(say(buy({}, 12)), ['perk', 'Next Purchase: Ring with a perk (14,000 gp, Level 15)', 'Bellows Ring (Surge), Flint Ring (Keen) or Sickle Ring (Follow-through)', 'bellows_ring'], 'three Levels before, a goal');
    eq(buy({}, 11), null, 'four Levels before, nothing yet');
    eq((say(buy({}, 15, 9000)) || [])[2], 'Bellows Ring (Surge), Flint Ring (Keen) or Sickle Ring (Follow-through). Need 5,000 gp more.', 'a short purse saves for it');
    eq((say(buy({ ring1: 'flint_ring' })) || [])[2], 'Bellows Ring (Surge) or Sickle Ring (Follow-through)', 'one worn: the same perk twice is no choice');
    eq((say(buy({ ring1: 'flint_ring', ring2: 'bellows_ring' })) || [])[2], 'Anvil Studs (Steady) or Lantern Drops (Focus)', 'both rings on: the earrings');
    eq(buy({ ring1: 'flint_ring', ring2: 'bellows_ring', earrings: 'lantern_drops' }), null, 'all on: nothing, no perk is traded for another');
    eq(say(buy({}, 15, 60000, [{ id: 'sickle_ring', qty: 1 }]))[1], 'Next Purchase: Earrings with a perk (14,000 gp)', 'a ring in the bag is worn first, never bought twice');
    for (const id of JP.JOURNEYMAN_PIECES) {
      const r = SBUY.resolveOffer('supply.' + id);
      ok(r.ok && r.offer.gold === SB.armoryPrice(id) && r.offer.gold === 14000, id + ' is sold at the armory\'s price: ' + JSON.stringify(r).slice(0, 160));
    }
    ok(JP.JOURNEYMAN_PIECES.every((id) => IT[id].reqLv === 15 && Object.keys(IT[id].jewelPerks).length === 1), 'each is worn from Level 15 and has one perk');
  });

  await t('T12d the Level 30 step: a hero in the Level 15 set is offered each piece from Level 27, the bigger size of a perk it wears included, and the server sells each', async () => {
    const { NB } = M;
    const SB = await import(pathToFileURL(join(ROOT, 'src/data/supply-basics.js')).href);
    const MP = await import(pathToFileURL(join(ROOT, 'src/data/master-pieces.js')).href);
    const IT = (await import(pathToFileURL(join(ROOT, 'src/data/items.js')).href)).ITEMS;
    const SBUY = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/shop-buy.js')).href);
    const offers = SB.SUPPLY_SHOP_OFFERS.filter((o) => SB.SHOP_LISTED_OFFER_IDS.has(o.offer)).map((o) => ({ offer: o.offer, item: o.item, kind: o.kind, price: o.price }));
    const worn = { weapon: 'steel_warhammer', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', gloves: 'steel_gauntlets', belt: 'steel_belt',
      cape: 'traveler_cape', necklace: 'wolfbone_torc', earrings: 'anvil_studs', ring1: 'flint_ring', ring2: 'sickle_ring' };
    const buy = (over, level = 30) => NB.nextBuy({ purse: 300000, equipment: { ...worn, ...over }, prefer: 'heavy', chosen: 'heavy', shop: { offers, bids: new Map() },
      skills: { melee: { level: 30, xp: 0 }, defense: { level: 30, xp: 0 } }, level, bag: [], bank: [], dummy: null, home: null });
    const say = (r) => r && [r.kind, r.title, r.words, r.place && r.place.item];
    for (const id of MP.MASTER_PIECES) {
      const r = SBUY.resolveOffer('supply.' + id);
      ok(r.ok && r.offer.gold === SB.armoryPrice(id) && r.offer.gold === 45000, id + ' is sold at the armory\'s price: ' + JSON.stringify(r).slice(0, 160));
      ok(IT[id].reqLv === 30 && Object.keys(IT[id].jewelPerks).length === 1 && IT[id].tier === 3, id + ' is worn from Level 30 and has one perk');
    }
    eq(say(buy({})), ['gear', 'Next Purchase: Millwheel Ring (45,000 gp)', '+2% Follow-through, +1 Melee Accuracy vs Sickle Ring', 'millwheel_ring'], 'the perk it wears, bigger, named first');
    eq((say(buy({ ring1: 'needle_ring', ring2: 'millwheel_ring' })) || []).slice(1, 3), ['Next Purchase: Plumb Drops (45,000 gp)', '+10% Steady, +1 Melee Accuracy vs Anvil Studs'], 'then the earrings');
    eq(buy({ ring1: 'needle_ring', ring2: 'floodgate_ring', earrings: 'cistern_drops' }), null, 'all on: nothing, no perk is traded for another');
    const plainRings = { ring1: 'seam_jasper_band', ring2: 'seam_jasper_band' };
    eq((say(buy(plainRings, 27)) || []).slice(0, 3), ['perk', 'Next Purchase: Ring with a perk (45,000 gp, Level 30)', 'Floodgate Ring (Surge), Millwheel Ring (Follow-through) or Needle Ring (Keen)'],
      'over plain rings, three Levels before: a ring to choose');
  });

  await t('T13 GOLD WALKS THE BANDS: the Shop names a buy worth the purse and what it saves for next, hour, day two and week two, at the data\'s prices', async () => {
    const { NB } = M;
    /* designer 2026-12-11, lane/gold-economy (fit bar C3; critic 2026-12-11: "Leather Gloves (120 gp)" at 341,023; bot run 4: 9 of 109 sinks bought).
       Every price below is the data's own (the catalogue the server is generated from), so the bands read what a player will read. */
    const { targetOf } = await import(pathToFileURL(join(M.ROOT, 'src/shell/goto.js')).href);
    const SB = await import(pathToFileURL(join(ROOT, 'src/data/supply-basics.js')).href);
    const SH = await import(pathToFileURL(join(ROOT, 'src/data/shops.js')).href);
    const HT = await import(pathToFileURL(join(ROOT, 'src/data/homestead-tiers.js')).href);
    const W = await import(pathToFileURL(join(ROOT, 'src/data/wage.js')).href);
    const HW = await import(pathToFileURL(join(ROOT, 'src/data/hall-works.js')).href);
    const GL = await import(pathToFileURL(join(ROOT, 'src/data/gold-ladders.js')).href);
    const deed = (id) => SH.SHOP_OFFERS.find((o) => o.id === 'property.' + id).cost[0].amount;
    const rung = (room, i) => HT.ROOM_RUNGS[room][i].cost.gold;
    const offers = SB.SUPPLY_SHOP_OFFERS.filter((o) => SB.SHOP_LISTED_OFFER_IDS.has(o.offer)).map((o) => ({ offer: o.offer, item: o.item, kind: o.kind, price: o.price }));
    const shop = { offers, bids: new Map() };
    const club = { weapon: 'practice_club', helmet: 'leather_helmet', gloves: 'leather_gloves', belt: 'bronze_belt', cape: 'traveler_cape', necklace: 'hunter_necklace',
      earrings: 'copper_studs', ring1: 'copper_ring', ring2: 'copper_ring' };
    const see = (g) => g.map((x) => [x.kind, x.title, x.short === undefined ? null : x.short]);
    const goals = (over) => NB.shopGoals(Object.assign({ equipment: club, prefer: 'medium', chosen: null, shop, dummy: null, home: null, bag: [], bank: [], chests: null,
      bagGrow: null, block: null, glow: null, works: null, ring: null }, over));
    const tiers = (owned) => ['homestead', 'farmstead', 'manor'].map((id, i) => ({ offer: 'property.' + id, name: HT.PROPERTY_TIERS[i + 1].name, tier: i + 1, need: i, owned: i < owned, gold: deed(id), items: [] }));
    const room = (r, i, opens) => ({ room: r, name: r === 'cellar' ? 'Cellar' : 'Garden', level: i, rungs: 5, opens, rungName: null,
      next: { offer: 'room.' + r + '.' + (i + 1), name: HT.ROOM_RUNGS[r][i].name, rung: i + 1, need: opens, item: null, gold: rung(r, i), items: [] } });

    /* THE HOUR: Level 7, the critic's 21,590. The armory weapon now, and the House it saves for next (the deed is the only rung past the purse) */
    const hour = goals({ purse: 21590, skills: { melee: { level: 7, xp: 0 }, defense: { level: 5, xp: 0 } }, level: 7, home: { tier: 0, tiers: tiers(0), rooms: [] } });
    eq(see(hour), [['weapon', 'Next Purchase: Iron Warhammer (21,000 gp, Level 10)', null], ['save', 'Saving for: House (' + deed('homestead').toLocaleString('en-US') + ' gp)', deed('homestead') - 21590]],
      'the hour: the weapon, then the House');
    ok(deed('homestead') - 21590 < 30000 / 2, 'the House is under half an hour of a four\'s pay past the weapon: ' + (deed('homestead') - 21590));

    /* DAY TWO: Level 15, the critic's 341,023, the House owned and the hero geared. Never small change: a dearer rung the purse covers holds the line */
    const geared = { ...club, weapon: 'iron_warhammer', earrings: 'anvil_studs', ring1: 'flint_ring', ring2: 'sickle_ring', necklace: 'wolfbone_torc' };
    const sk15 = { melee: { level: 15, xp: 0 }, defense: { level: 12, xp: 0 } };
    const glow15 = { owned: [], shown: null, count: 2, level: 15, available: true, why: null, next: { tier: 'ember', price: W.wagePrice(HW.WEAPON_GLOW.gold[0].hoursPm, 15) } };
    const day2 = { purse: 341023, equipment: geared, skills: sk15, level: 15, home: { tier: 1, tiers: tiers(1), rooms: [room('garden', 0, 1), room('cellar', 0, 1)] },
      bagGrow: { next: { offer: 'bag.r2', gold: 4000, adds: 20 } }, dummy: { hasHome: true, nextPrice: 150000, busy: null }, glow: glow15 };
    /* power before a look (playtest loop 2026-12-20: "Saving for: Weapon Glow (2,010,600 gp)" at Level 17 with 315,000 gold): the hero's next weapon
       and the ground that drops it stand in the look's place; a hero who wears the last weapon of its family saves for the look */
    const last = { ...geared, weapon: 'wolfram_warhammer' };
    const unbanded = { offers: offers.filter((x) => !/^banded_/.test(x.item)), bids: new Map() };
    const nx = goals({ ...day2, shop: unbanded });
    eq(nx.map((g) => g.kind), ['room', 'next'], 'day two: a room rung, then the next weapon');
    ok(glow15.next.price < day2.purse, 'CONTROL: the purse covers the first glow, so nothing is left to save for');
    eq(goals({ ...day2, purse: glow15.next.price - 1000, shop: unbanded }).map((g) => g.kind), ['room', 'next'], 'and in the look\'s place while the purse is short of it');
    eq([nx[1].title, nx[1].place.kind, /^Dropped by /.test(nx[1].words)], ['Next Weapon: Steel Warhammer (Level 30)', 'hunt', true], 'the weapon, its Level and the ground that drops it: ' + JSON.stringify(nx[1]));
    eq(goals({ ...day2, shop: unbanded, bag: [{ id: 'steel_warhammer', qty: 1 }] }).some((g) => g.icon === 'steel_warhammer'), false, 'a weapon the bag holds is never the next one');
    /* the Shop's armor step before the later weapon (playtest loop 10): the body of the hero's own weight, with its price and the Shop's row */
    const na = goals({ ...day2, prefer: 'heavy', chosen: 'heavy' }).find((g) => g.kind === 'next');
    eq([na.title, na.words, na.place], ['Next Armor: Banded Platebody (Level 20)', 'Shop Price: ' + SB.armoryPrice('banded_platebody').toLocaleString('en-US') + ' gp', { kind: 'shop', item: 'banded_platebody' }], 'the armor step');
    const two = goals({ ...day2, purse: glow15.next.price - 1000, shop: unbanded, equipment: last });
    eq(two.map((g) => g.kind), ['room', 'save'], 'day two: a room rung, then what it saves for');
    eq(two[0].title, 'Next Purchase: Cellar Upgrade (' + rung('cellar', 0).toLocaleString('en-US') + ' gp)', 'the cheapest rung worth a twentieth of the purse, never the 4,000 bag rung or the 13,000 Garden');
    eq(two[1].title, 'Saving for: Weapon Glow (' + glow15.next.price.toLocaleString('en-US') + ' gp)', 'the deed, the dummy and the rooms covered: the glow, a look, is the next goal');
    eq(targetOf(two[1].place), { win: 'character', tab: 'outfit', find: null }, 'Show opens the Outfit tab, where the glow is bought');
    /* with half the purse, the Farmstead it cannot reach yet is the goal, and how much more it needs */
    const half = goals({ ...day2, purse: 170000 });
    eq(see(half).map((r) => r.slice(0, 2)), [['room', 'Next Purchase: Garden Upgrade (' + rung('garden', 0).toLocaleString('en-US') + ' gp)'], ['save', 'Saving for: Farmstead (' + deed('farmstead').toLocaleString('en-US') + ' gp)']],
      'a day-one purse: the Garden (worth a twentieth of it) now, the Farmstead next');
    eq(half[1].short, deed('farmstead') - 170000, 'with what it still needs');
    ok(half[1].short / 30000 <= 6, 'the Farmstead is at most six hours of a four\'s pay away: ' + (half[1].short / 30000).toFixed(1) + ' h');

    /* WEEK TWO: Level 40, 900,000, the hall complete: the hall's next work now, the glow saved for */
    const sk40 = { melee: { level: 40, xp: 0 }, defense: { level: 40, xp: 0 } };
    const works = { owned: 0, count: HW.HALL_WORKS.rows.length, open: true, missing: 0, level: 40, perDay: 1, boughtToday: 0, available: true, why: null,
      next: { work: 0, price: W.wagePrice(HW.HALL_WORKS.firstPm, 40) }, last: null, rule: null };
    const glow40 = { ...glow15, owned: ['ember'], shown: 'ember', level: 40, next: { tier: 'steel', price: W.wagePrice(HW.WEAPON_GLOW.gold[1].hoursPm, 40) } };
    const geared40 = { ...geared, ring1: 'needle_ring', ring2: 'millwheel_ring', earrings: 'plumb_drops', ...Object.fromEntries(['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'].map((s) => [s, 'boarhide_' + s])) };
    const geared40last = { ...geared40, weapon: 'wolfram_warhammer' };
    const wk = goals({ purse: 900000, equipment: geared40last, skills: sk40, level: 40, home: { tier: 3, tiers: tiers(3), rooms: [] }, glow: glow40, works });
    eq(see(wk), [['work', 'Next Purchase: Hall work (' + works.next.price.toLocaleString('en-US') + ' gp)', null], ['save', 'Saving for: Weapon Glow (' + glow40.next.price.toLocaleString('en-US') + ' gp)', glow40.next.price - 900000]],
      'week two: a work now, the glow next');
    eq(goals({ purse: 900000, equipment: geared40last, skills: sk40, level: 40, home: { tier: 3, tiers: tiers(3), rooms: [] }, glow: glow40, works: { ...works, open: false } }).map((g) => g.kind),
      ['glow'], 'a hall not yet complete offers no work: the glow alone, the nearest with what it needs (no second row)');

    /* THE KEY RING: only while a chest key sits in the bag */
    const ring = { unlocked: false, offer: { offer: 'key_ring', gold: GL.KEY_RING_GOLD }, keys: [] };
    eq(goals({ purse: 30000, equipment: geared, skills: sk15, level: 15, ring }).map((g) => g.kind), [], 'no key in the bag: no ring');
    const rg = goals({ purse: 30000, equipment: geared, skills: sk15, level: 15, ring, bag: [{ id: 'tower_key_bronze', qty: 1 }] })[0];
    eq(rg && [rg.kind, rg.title, targetOf(rg.place)], ['ring', 'Next Purchase: Key Ring (' + GL.KEY_RING_GOLD.toLocaleString('en-US') + ' gp)', { win: 'inventory', tab: null, find: null }], 'a key in the bag: the ring');
    /* (a room's words carry the server's rung name, "Cellar — Root Cellar", the House catalogue's own: not this line's words) */
    /* (2026-12-19, plain words: two facts under a goal are two sentences, never strung on a dot; the title stays a label) */
    const said = [hour, two, wk].flat().flatMap((g) => [/\.$/.test(g.title) ? g.title : '', g.kind !== 'room' && /;|—| · /.test(g.words) ? g.words : '', /;|—| · /.test(g.title) ? g.title : '']).filter(Boolean);
    eq(said, [], 'every title a label, and no line with a semicolon, a dash or facts strung on a dot');

    /* FROM A SESSION: the server's glow quote reaches the Shop's line */
    const env = () => {
      const e = endedEnv(30);
      e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 60000 });
      e.inventory = {};
      e.equipment = last;
      e.weapon_glow = { owned: [], shown: null, count: 2, level: 15, available: true, why: null, next: { tier: 'ember', hours_pm: 20000, price: glow15.next.price } };
      return e;
    };
    const c = sessionOn([], env);
    ok(await c.load(), 'the envelope applied');
    const fromCs = NB.shopGoalsOf(c, null);
    ok(fromCs.some((g) => g.title.includes('Weapon Glow (' + glow15.next.price.toLocaleString('en-US') + ' gp)')), 'the session\'s glow quote at the server\'s price: ' + JSON.stringify(fromCs.map((g) => g.title)));
    /* a piece put on in a hunt left the bag and is on its way (hunt_equip): never the buy again */
    const bare = async (coming) => {
      const x = sessionOn([], () => { const e = env(); e.equipment = { ...geared, weapon: 'practice_club' }; e.shop = { offers, bids: {} }; if (coming) e.hunt_equip = { pending: coming }; return e; });
      await x.load();
      return x;
    };
    const was = await bare(null), on = await bare([{ equip_slot: 'weapon', item: 'iron_warhammer', lands_at_ms: 9e12 }]);
    const names = (x) => JSON.stringify(NB.shopGoalsOf(x, null).map((g) => g.title));
    ok(/Iron Warhammer/.test(names(was)) && !/Iron Warhammer/.test(names(on)), 'a weapon on its way onto the hero counts as worn: ' + names(was) + ' then ' + names(on));
  });


  await t('T14 IDLE GOLD NAMES THE HALL: small-change gear yields to the House deed the purse covers, and the Shop names the House or the next work beside another buy', async () => {
    const { NB } = M;
    /* newcomer audit v0.3.10 (2026-12-13): 300,000 to 700,000 gold by day two and nothing pointed at the House deed or the Hall's works (1228 opens
       them with the House). Every price is the data's own; the gate is the server's hall_works section (`open`). */
    const SB = await import(pathToFileURL(join(ROOT, 'src/data/supply-basics.js')).href);
    const SH = await import(pathToFileURL(join(ROOT, 'src/data/shops.js')).href);
    const W = await import(pathToFileURL(join(ROOT, 'src/data/wage.js')).href);
    const HW = await import(pathToFileURL(join(ROOT, 'src/data/hall-works.js')).href);
    const house = SH.SHOP_OFFERS.find((o) => o.id === 'property.homestead');
    const houseGold = house.cost[0].amount;
    eq(house.cost.length, 1, 'the House deed asks gold alone');
    const offers = SB.SUPPLY_SHOP_OFFERS.filter((o) => SB.SHOP_LISTED_OFFER_IDS.has(o.offer)).map((o) => ({ offer: o.offer, item: o.item, kind: o.kind, price: o.price }));
    const shop = { offers, bids: new Map() };
    const club = { weapon: 'practice_club', helmet: 'leather_helmet', belt: 'bronze_belt', cape: 'traveler_cape', necklace: 'hunter_necklace',
      earrings: 'copper_studs', ring1: 'copper_ring', ring2: 'copper_ring' };
    const sk = { melee: { level: 7, xp: 0 }, defense: { level: 5, xp: 0 } };
    const tiers = (owned) => [{ offer: 'property.homestead', name: 'House', tier: 1, need: 0, owned: owned > 0, gold: houseGold, items: [] }];
    const workGold = W.wagePrice(HW.HALL_WORKS.firstPm, 7);
    const shut = { owned: 0, count: HW.HALL_WORKS.rows.length, open: false, missing: 1, level: 7, perDay: 5, boughtToday: 0, available: false, why: 'hall_incomplete',
      next: { work: 0, price: workGold }, last: null, rule: null };
    const open = { ...shut, open: true, missing: 0, available: true, why: null };
    const base = { purse: 600000, equipment: club, skills: sk, level: 7, prefer: 'medium', chosen: null, shop, dummy: null, bag: [], bank: [], chests: null,
      bagGrow: null, glow: null, ring: null, home: { tier: 0, tiers: tiers(0), rooms: [] }, works: shut };
    const buy = (over) => NB.nextBuy(Object.assign({}, base, over));
    const goals = (over) => NB.shopGoals(Object.assign({ block: null }, base, over));
    /* the control: with no hall_works section, power leads as it always did (a bare gloves slot, small change at this purse) */
    const gear = buy({ works: null });
    ok(gear && (gear.kind === 'gear' || gear.kind === 'weapon') && gear.gold * 20 < 600000, 'no hall_works section: small-change gear leads, ' + JSON.stringify(gear && [gear.kind, gear.title]));
    /* day two, 600,000 gold, no House: the House leads the card */
    const d2 = buy();
    eq(d2 && [d2.kind, d2.title], ['deed', 'Next Purchase: House (' + houseGold.toLocaleString('en-US') + ' gp)'], 'day two: the House, over small-change gear');
    /* a purse short of the House: power leads, the House is no buy yet */
    const poor = buy({ purse: houseGold - 1 });
    ok(poor && poor.kind !== 'deed', 'short of the House: never the House, ' + JSON.stringify(poor && poor.title));
    /* the Shop: the House is the buy, so no second House row */
    eq(goals().filter((g) => /House/.test(g.title)).length, 1, 'the Shop names the House once');
    eq(goals().filter((g) => /House/.test(g.title)).map((g) => g.title), ['Ready to Buy: House (' + houseGold.toLocaleString('en-US') + ' gp)'], 'the House as the buy reads ready too');
    /* critic 2026-12-13 C1-F13: the House it saved for stays named once the purse covers it, as ready, with where, until it is bought */
    const hg = goals({ purse: houseGold }).find((g) => /House/.test(g.title));
    eq(hg && [hg.title, hg.words.startsWith('Sold in the House')], ['Ready to Buy: House (' + houseGold.toLocaleString('en-US') + ' gp)', true], 'the covered House reads ready: ' + JSON.stringify(hg));
    const beside = goals({ purse: houseGold, level: 10, skills: { melee: { level: 10, xp: 0 }, defense: { level: 8, xp: 0 } } });
    eq(beside.map((g) => g.title).slice(0, 2), ['Next Purchase: Iron Warhammer (21,000 gp)', 'Ready to Buy: House (' + houseGold.toLocaleString('en-US') + ' gp)'], 'beside a weapon the House reads ready');
    /* the House owned, the works open: gear leads the card again (a work never stands over power), and the Shop names the work beside it */
    const owned = { home: { tier: 1, tiers: tiers(1), rooms: [] }, works: open, purse: workGold + 1000 };
    const after = buy(owned);
    ok(after && (after.kind === 'gear' || after.kind === 'weapon'), 'the House owned: power leads the card again, ' + JSON.stringify(after && after.title));
    const sg = goals(owned);
    const hall = sg.find((g) => g.kind === 'hall');
    eq(hall && hall.title, 'Affordable: Hall work (' + workGold.toLocaleString('en-US') + ' gp)', 'the Shop names the next work the purse covers: ' + JSON.stringify(sg.map((g) => g.title)));
    ok(sg.length <= 3 && sg[0].kind !== 'hall', 'at most three rows, the buy first');
    eq(goals({ ...owned, purse: workGold - 1 }).filter((g) => g.kind === 'hall'), [], 'a work the purse does not cover: no hall row');
    eq(goals({ ...owned, works: null }).filter((g) => g.kind === 'hall'), [], 'no hall_works section: no hall row');
  });
  await t('T5 with gold to spend the card names ONE next buy the purse covers, from the server\'s sections, last and never the gold press', async () => {
    const { NB } = M;
    /* audit 2026-11-15 F12/F20 and the Practice Shield worn to 87: a tank at 31 with an Ironbound Shield on offer (the Bronze-Rimmed is the Practice Shield's equal since 28-named-pieces.md) */
    const tank = { weapon: 'steel_sword', shield: 'practice_shield', helmet: 'bronze_helm', body: 'bronze_platebody', pants: 'bronze_platelegs', boots: 'bronze_boots', gloves: 'bronze_gauntlets', belt: 'bronze_belt',
      necklace: 'wolfbone_torc', earrings: 'fang_studs', ring1: 'banded_signet', ring2: 'banded_signet' };
    const noBelt = { ...tank }; delete noBelt.belt;
    const sk = { defense: { level: 31, xp: 0 }, melee: { level: 31, xp: 0 } };
    const shop = (...o) => ({ offers: o.map(([item, price, kind]) => ({ offer: 'shop.' + item, item, kind: kind || 'gear', price })), bids: new Map() });
    const buy = (over) => NB.nextBuy(Object.assign({ purse: 5000, equipment: tank, skills: sk, level: 31, prefer: 'heavy', chosen: 'heavy', shop: shop(['ironbound_shield', 200]),
      dummy: null, home: null, bag: [], bank: [] }, over || {}));
    const shield = buy();
    /* the Ironbound Shield's guard over the Practice Shield's, the catalogue's (the formula's at iron's item Level 20 since 12-targets 8.3) */
    const IT_ = (await import(pathToFileURL(join(ROOT, 'src/data/items.js')).href)).ITEMS, GUARD = '+' + (IT_.ironbound_shield.defB - IT_.practice_shield.defB) + ' Defense vs Practice Shield';
    eq(shield && [shield.kind, shield.title, shield.words, shield.icon, shield.place], ['gear', 'Next Purchase: Ironbound Shield (200 gp)', GUARD, 'ironbound_shield',
      { kind: 'shop', item: 'ironbound_shield' }], 'a Shop piece better than the worn one, its price and what it adds');
    /* a bare slot first, though dearer; a piece worse than the worn one, another style's, or past the purse is never named */
    /* at Level 12, where the Bronze Belt is one tier behind (23.8: past that a bare slot is a find) */
    const bare = buy({ equipment: noBelt, level: 12, shop: shop(['ironbound_shield', 200], ['bronze_belt', 250]) });
    eq(bare && [bare.title, bare.words], ['Next Purchase: Bronze Belt (250 gp)', '+2 Heavy Armor, +12 Health, empty belt slot'], 'an empty slot comes first, though dearer (the Ironbound at 200 is cheaper)');
    /* A TANK'S SHIELD BEHIND ITS LEVEL IS A FIND (12-targets 22.9; QA pass 13: Practice Shield to Level 38, no shield ever suggested): the best it may wear and where
       it drops; none past the worn one's tier */
    const kept = { ...tank, shield: 'coppercap_shield' }, off = buy({ shop: shop() });
    eq(off && [off.kind, off.title, off.icon, off.place], ['find', 'Next upgrade: Coppercap Shield (shield)', 'coppercap_shield', { kind: 'hunt', hunt: 'coppercap_warrens' }], 'the shield its Level wears, and where it drops');
    eq(buy({ level: 12, skills: { defense: { level: 12, xp: 0 }, melee: { level: 12, xp: 0 } }, shop: shop() }).icon, 'ironbound_shield', 'a Level 12 tank: the Glade\'s');
    eq(buy({ shop: shop(), equipment: kept }), null, 'a shield of its tier: nothing');
    eq([buy({ purse: 199 }).kind, buy({ purse: 199, equipment: kept })], ['find', null], 'past the purse: only what drops');
    eq(buy({ equipment: { ...tank, shield: 'ironbound_shield' } }).kind, 'find', 'what is worn already is not bought again');
    eq(buy({ shop: shop(['ironbound_shield', 200, 'tool']), equipment: kept }), null, 'only the Shop\'s gear');
    /* THE PLAN'S WEIGHT RULE, AND WHERE THE HERO'S WEIGHT COMES FROM (the full-game audit's A11, 2026-11-18: Next buy sold Leather Gloves, medium, to
       a heavy hero at Level 9 and they stayed on to 85; designer ruling 2b of 2026-11-18). Next buy reads upgradePlan's rule (upgrade-plan.js
       weightFits), never its own: a bare slot takes any weight, so a heavy hero's bare gloves slot is sold the medium pair, as a medium hero's is;
       a slot worn off the weight chosen at Tamsin's is never sold another piece of that off weight (a better Studded Helmet over a worn Leather
       Helmet), and the line names the heavy piece Equip upgrades would move it to and where it comes from, from the catalogue (item-lore.js
       wherePlaces), its Show opening there; so does a bare slot no Shop piece fills. */
    const { wherePlaces } = await import(pathToFileURL(join(ROOT, 'src/shell/item-lore.js')).href);
    const { ITEMS } = await import(pathToFileURL(join(ROOT, 'src/data/items.js')).href);
    const dressed = tank;
    const noGloves = { ...dressed, shield: 'coppercap_shield' }; delete noGloves.gloves;
    const gloves = shop(['leather_gloves', 160]);
    /* at Level 12, where the tier-1 pair is one tier behind (23.8) */
    eq(buy({ equipment: noGloves, level: 12, shop: gloves }).title, 'Next Purchase: Leather Gloves (160 gp)', 'a heavy hero\'s bare gloves slot is sold the medium pair (a bare slot takes any weight)');
    eq(buy({ equipment: noGloves, level: 12, shop: gloves, prefer: 'medium', chosen: 'medium' }).title, 'Next Purchase: Leather Gloves (160 gp)', 'a medium hero is sold them too');
    const isFind = (find, kind) => { const fit = find && ITEMS[find.icon];
      return [find && find.kind, find && new RegExp('^Next upgrade: .+ \\(' + kind + '\\)$').test(find.title), fit && fit.slot, fit && fit.armourClass, fit && fit.reqLv <= 31, find && find.words, find && find.place]; };
    const want = (find, slot) => ['find', true, slot, 'plate', true, (wherePlaces(find && find.icon)[0] || {}).words, (wherePlaces(find && find.icon)[0] || {}).place];
    const bareFind = buy({ equipment: noGloves, shop: shop() });
    eq(isFind(bareFind, 'heavy gloves'), want(bareFind, 'gloves'), 'a bare slot no Shop piece fills: the heavy gloves it can wear, and where they come from');
    const wornFind = buy({ equipment: { ...dressed, gloves: 'leather_gloves' }, shop: gloves });
    eq(isFind(wornFind, 'heavy gloves'), want(wornFind, 'gloves'), 'a slot worn off the chosen weight names the heavy gloves Equip upgrades would move it to');
    const helmFind = buy({ equipment: { ...dressed, helmet: 'leather_helmet' }, shop: shop(['studded_helmet', 300]) });
    eq(isFind(helmFind, 'heavy helmet'), want(helmFind, 'helmet'), 'a better piece of a worn off weight is never the buy');
    /* the Shop's Bronze Belt moves a worn Leather Belt to the chosen weight, and the line says what the move gives up beside what it adds; a worn
       Studded Leather Belt (tier 2) is never moved to it (a lower tier) */
    const move = buy({ equipment: { ...dressed, belt: 'leather_belt' }, level: 12, shop: shop(['bronze_belt', 220]) });
    eq(move && [move.kind, move.title, move.words], ['gear', 'Next Purchase: Bronze Belt (220 gp)', '+2 Heavy Armor, +12 Health, −1 Medium Armor vs Leather Belt'], 'a move to the chosen weight, its cost said');
    eq(buy({ equipment: { ...dressed, belt: 'studded_belt' }, shop: shop(['bronze_belt', 220]) }).kind, 'find', 'never a lower tier');
    eq(buy({ equipment: { ...dressed, shield: 'coppercap_shield' }, shop: gloves }), null, 'a full set of the hero\'s weight: nothing to find');
    /* the dummy's next skill, a house to hold it, nobody on it */
    const dummy = { needs: null, hasHome: true, owned: ['melee'], ladder: [100000, 250000], nextPrice: 250000, busy: null };
    const dm = buy({ shop: null, purse: 300000, dummy });
    eq(dm && [dm.kind, dm.title, dm.words, dm.place], ['dummy', 'Next Purchase: House Dummy Skill (250,000 gp)', 'Train at home, no hourly fee', { kind: 'house' }], 'the dummy\'s next unlock');
    const bare0 = { shop: null, purse: 300000, equipment: { ...tank, shield: 'coppercap_shield' } };
    eq([buy({ ...bare0, dummy: { ...dummy, hasHome: false } }), buy({ ...bare0, dummy: { ...dummy, busy: 'Ilsa' } }), buy({ ...bare0, dummy: { ...dummy, nextPrice: null } })],
      [null, null, null], 'no house, someone on it, or every skill unlocked: nothing');
    /* the cheapest room rung the house is ready for, gold and material in hand (the bag, then Storage) */
    const room = (r, name, gold, need, opens) => ({ room: r, name, level: 1, rungs: 5, opens: opens || 1, rungName: null, next: { offer: 'home.' + r, name: name + ' II', rung: 2, need: need || 1, item: null, gold, items: [{ id: 'oak_log', qty: 20 }] } });
    const home = { tier: 1, tiers: [], rooms: [room('forge', 'Forge', 9000), room('cellar', 'Cellar', 6000), room('garden', 'Garden', 4000, 2)] };
    const rm = buy({ shop: null, purse: 10000, home, bag: [{ id: 'oak_log', qty: 5 }], bank: [{ id: 'oak_log', qty: 15 }] });
    eq(rm && [rm.kind, rm.title, rm.words, rm.place], ['room', 'Next Purchase: Cellar Upgrade (6,000 gp)', 'Next: Cellar II', { kind: 'house' }], 'the cheapest rung the house is ready for (the Garden waits on the next tier)');
    eq(buy({ shop: null, purse: 10000, home, bag: [{ id: 'oak_log', qty: 5 }], bank: [], equipment: { ...tank, shield: 'coppercap_shield' } }), null, 'short of the logs: nothing');
    /* the order (the designer's, board 2026-11-15 F8/F12): gear, then a room rung, then the dummy; no purse read, nothing. (The smith's old
       Tempering shelf left with its rungs, lane/tp-im-steps: Temper on steps' shelf comes with its tab, HANDOFFS 2026-11-26 TP and IM) */
    eq(buy({ dummy, home, purse: 300000, bag: [{ id: 'oak_log', qty: 20 }] }).kind, 'gear', 'gear first');
    eq(buy({ shop: null, dummy, home, purse: 100000, bag: [{ id: 'oak_log', qty: 20 }] }).kind, 'room', 'then a room rung, ahead of the dummy');
    /* SMALL CHANGE (designer 2026-12-11, lane/gold-economy): at 300,000 a 6,000 rung is under a twentieth of the purse, so the dummy it covers holds the line */
    eq(buy({ shop: null, dummy, home, purse: 300000, bag: [{ id: 'oak_log', qty: 20 }] }).kind, 'dummy', 'a big purse: the dummy over the small change');
    eq(buy({ shop: null, dummy, home, purse: 300000, bag: [] }).kind, 'dummy', 'then the dummy');
    /* label words, never a sentence (Tyler 2026-11-14): no full stop on any line the card can name */
    const said = [shield, bare, dm, rm].flatMap((b) => [b.title, b.words]).filter((w) => /\.$/.test(w));
    eq(said, [], 'every next-buy line is a label');
    eq([buy({ purse: null }), buy({ purse: 0 })], [null, null], 'no purse, nothing');
    /* on the card: one row, last, Show opens where it is bought, and it is never the gold press */
    const none = { ops: {}, picks: [], choices: [] };
    const solo = steps({ plan: none, bag: bag.filter((r) => r.id !== 'rat_tail' && r.id !== 'sticky_core'), rules: { locked: new Set(), loot: {} }, blessings: null, buy: shield });
    eq([solo.steps.filter((s) => s.id !== 'materials').map((s) => [s.id, s.title, s.words, s.verb, s.icon]), solo.primary], [[['buy', 'Next Purchase: Ironbound Shield (200 gp)', GUARD, 'Show', 'ironbound_shield']], 'again'],
      'with the bag sorted the card still names the buy, and Hunt again stays the press');
    const all = steps({ buy: shield });
    eq([all.steps.map((s) => s.id), all.primary], [['equip', 'sell', 'deposit', 'bless', 'buy'], 'equip'], 'after the other steps, never ahead of them');
    /* NEVER A PIECE FAR BEHIND THE HERO (designer, 12-targets 23.8 (1); QA pass 15: "Next buy: Fang Studs (195 gp)" at Level 100 with 17M gold):
       a Shop piece more than one gear tier under what the hero's Level wears is never the buy, and the find names the hero's own piece and
       where it drops; the jewelry slots are read as armor is, and a slot with no fitting piece anywhere names nothing, never a starter piece */
    const rune = { weapon: 'rune_sword', shield: 'runebound_shield', helmet: 'rune_helm', body: 'rune_platebody', pants: 'rune_platelegs', boots: 'rune_boots',
      gloves: 'rune_gauntlets', belt: 'rune_belt', necklace: 'wolfbone_torc', ring1: 'banded_signet', ring2: 'banded_signet' };
    const at100 = (over) => buy(Object.assign({ purse: 17000000, equipment: rune, skills: { defense: { level: 100, xp: 0 }, melee: { level: 100, xp: 0 } }, level: 100,
      shop: shop(['fang_studs', 195], ['seam_jasper_band', 1500]) }, over || {}));
    eq(at100(), null, 'Level 100, earrings bare: never the Fang Studs, nor the Seam Jasper Band over a worn Banded Signet, and no starter piece named as a find');
    const noGl = { ...rune }; delete noGl.gloves;
    const g100 = at100({ equipment: noGl, shop: shop(['leather_gloves', 160], ['fang_studs', 195]) });
    eq(g100 && [g100.kind, g100.title, g100.icon, g100.place], ['find', 'Next upgrade: Emberforged Gauntlets (heavy gloves)', 'ember_gauntlets', { kind: 'hunt', hunt: 'the_tanyards' }],
      'Level 100, gloves bare: the gloves its Level wears and the ground that drops them, not the Shop\'s Leather Gloves');
    const noEar = { ...tank }; delete noEar.earrings;
    const sk40 = { defense: { level: 40, xp: 0 }, melee: { level: 40, xp: 0 } };
    const e40 = buy({ equipment: noEar, skills: sk40, level: 40, shop: shop(['fang_studs', 195]) });
    eq(e40 && [e40.kind, e40.title], ['gear', 'Next Purchase: Fang Studs (195 gp)'], 'Level 40: the Fang Studs are one tier behind, still the buy');
    const f40 = buy({ equipment: noEar, skills: sk40, level: 40, purse: 150, shop: shop(['fang_studs', 195]) });
    eq(f40 && [f40.kind, f40.title, f40.place], ['find', 'Next upgrade: Cistern Drops (earrings)', { kind: 'shop', item: 'cistern_drops' }], 'a bare earrings slot is read as armor is');
  });

  await t('T6 THE NEXT GROUND: back from a ground the Hunts list no longer recommends, the card names the step up it does, by the server\'s Levels, and Show opens it', async () => {
    /* audit 2026-11-18 A12: on a phone "Hunt again" kept a hero in the Mill Cellar all night after Level 5 and the summary never said so */
    const { levelBlock } = await import(pathToFileURL(join(ROOT, 'tests/_server-level.mjs')).href);
    const { charXpForLevel } = await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href);
    const { sectionFor } = await import(pathToFileURL(join(ROOT, 'tests/_ground-pays.mjs')).href);
    /* the hero home from `hunt` at the SERVER's Level `lv` (its level block; level_xp left as the fixture's, so a Level read off it is wrong) */
    const home = async (hunt, lv, party, been) => {
      const e = clone(FIX);
      e.version = 9;
      /* the server's hunt section (hr_hunt_view) for a session it holds ended */
      e.hunt = Object.assign({}, e.hunt, { hunt_id: hunt, ended: true, session: { end_reason: 'left', ended_at: '2026-10-18T10:01:00Z' } });
      delete e.hunt_analyzer;
      delete e.hunt_events;
      e.level = levelBlock(charXpForLevel(lv));
      e.party = party || null;
      if (been) e.hunt_bests = { min_ms: 600000, grounds: { [been]: {} } };   // a ground the server has seen this hero hunt
      /* what the server says each ground pays this company (12-targets 22.5): its lowest Level, its seats */
      e.gold_estimate = await sectionFor(M.ROOT, { level: party ? Math.min(...party.members.map((m) => m.level)) : lv, me: lv, size: party ? party.members.length : 1 });
      const cs = sessionOn([], () => e);
      ok(await cs.load(), 'the envelope applied');
      return TN.townStepsOf(cs, new Map());
    };
    const ground = (r) => { const g = r.steps.find((s) => s.id === 'ground'); return g ? [g.title, g.words, g.verb, g.glyph, g.place] : null; };
    /* a ground's Levels as the data holds them (the Sewer re-cut 5-25 -> 5-19, 12-targets 8.3): the card's words are checked, never its band typed here */
    const { HUNT_INDEX } = await import(pathToFileURL(join(M.ROOT, 'src/data/hunts.js')).href);
    const bandOf = (id) => 'Levels ' + HUNT_INDEX[id].band[0] + '–' + HUNT_INDEX[id].band[1];
    const at7 = await home('mill_cellar', 7);
    /* ONE KIND OF HUNT (Tyler 2026-12-12): the Sewer is no party ground, so a hero at 7 is sent where its hour pays most, the Sewer */
    eq(ground(at7), ['Next Hunting Ground', 'The Sewer · ' + bandOf('millrace_sewer'), 'Show', 'uiMap', { kind: 'hunt', hunt: 'millrace_sewer' }],
      'the Cellar at the server\'s Level 7: the Sewer, the Hunts list\'s Recommended ground, its Show opening it (owner 2026-12-22: "Next Hunting Ground" over the ground and its band, never "recommended for" the heroes\' Levels)');
    ok(at7.primary !== 'ground', 'it points, so it is never the gold press');
    const ids = at7.steps.map((s) => s.id), gi = ids.indexOf('ground');
    ok(ids.slice(0, gi).every((x) => ['equip', 'sell', 'deposit', 'bless'].includes(x)) && ids.slice(gi + 1).every((x) => x === 'buy'), 'after the chores, before the next buy: ' + ids.join());
    /* the server's Level, never one worked out here: a block saying Level 3 over the fixture's level_xp (a Level 7's) keeps the Cellar the advice */
    eq(ground(await home('mill_cellar', 3)), null, 'at Level 3 the Cellar is still the advice: no line');
    /* (Wickstead opens at Level 12 since 2026-12-22: Sewer 5, Thicket 8, Wickstead 12) */
    eq(ground(await home('mill_cellar', 12)).slice(0, 2), ['Next Hunting Ground', 'Wickstead · ' + bandOf('wickstead')], 'at Level 12 the list recommends Wickstead, and so does the card');
    /* never a step down, and never a ground the list does not hold */
    eq(ground(await home('wickstead', 7)), null, 'a ground above the advice names nothing');
    eq(ground(await home('millrace_sewer', 7)), null, 'on the recommended ground already, nothing');
    eq(ground(await home('the_burning_tower', 30)), null, 'the Tower is no ground of the list');
    /* EVERY HERO ABOVE THE GROUND'S LEVELS: under the new interface the next ground leads the foot, Hunt Again beside it (outside audit 2026-12-25: a party back at
       Level 16 was led into the Sewer again). Inside its Levels Hunt Again leads as ever, and a chore never does */
    const { ironTown } = await import(pathToFileURL(join(M.ROOT, 'src/shell/windows/hunt-summary-iron.js')).href);
    const drawn = { doc: { documentElement: { getAttribute: () => 'iron' } } }, foot = (r) => { const x = ironTown(drawn, r); return [x.primary, !!x.beside]; };
    const top = HUNT_INDEX.millrace_sewer.band[1];
    /* (a lone hero's Sewer still pays more than the Thicket at 10 and 11, so the next ground leads from Level 12: docs/design/redesign/12-targets.md section 43) */
    eq([foot(await home('millrace_sewer', top + 3)), foot(await home('millrace_sewer', top))], [['ground', true], ['again', false]], 'back from the Sewer above its Levels, the next ground leads with Hunt Again beside it; at its top Level Hunt Again leads');
    /* a party: every seat's Level, as the Hunts window reads them (one kind of hunt: no tie goes to a party ground; the Thicket and the Sewer pay a four
       within TIE_PM on one floor, so the higher pay decides, as hunt-list.js bestPaid and its SQL twin do) */
    const party = { id: '00000000-0000-4000-8000-000000000001', self_seat: 0, leader_seat: 0,
      members: [{ seat: 0, name: 'Tyler', level: 7, weapon: 'shield' }, { seat: 1, name: 'Mira', level: 6, weapon: 'bow' }, { seat: 2, name: 'Oren', level: 6, weapon: 'staff' }, { seat: 3, name: 'Sef', level: 7, weapon: 'sword' }] };
    /* a NEW four, never below, goes to the Sewer: the first ground after the Cellar, by its Levels alone */
    eq(ground(await home('mill_cellar', 7, party)), ['Next Hunting Ground', 'The Sewer · ' + bandOf('millrace_sewer'), 'Show', 'uiMap', { kind: 'hunt', hunt: 'millrace_sewer' }],
      'a new party of four at 6 and 7: the Sewer first');
    /* been there before, the same order: the Sewer at 6 and 7, the Thicket from 8 */
    const later = { ...party, members: party.members.map((m) => ({ ...m, level: m.level + 2 })) };
    eq(ground(await home('mill_cellar', 7, party, 'millrace_sewer'))[1], 'The Sewer · ' + bandOf('millrace_sewer'), 'a party of four at 6 and 7 that knows the Sewer: still the Sewer');
    eq(ground(await home('mill_cellar', 9, later, 'millrace_sewer')), ['Next Hunting Ground', 'Meadowbrook Thicket · ' + bandOf('meadowbrook_thicket'), 'Show', 'uiMap', { kind: 'hunt', hunt: 'meadowbrook_thicket' }],
      'a party of four at 8 and 9: the Thicket, for the seats\' Levels');
    /* AN OUTGROWN CELLAR (hunt-grounds.js endsAtLevel; the board's 2026-11-19 complete balance look, change 1): the reason names the Level, Hunt
       again has nothing to send (the server refuses it), and once the chores are done the card's press is the next ground, never Hunt Again */
    eq(MD.endWords('outgrown', false, null, 'Tyler', null, 'mill_cellar'), 'Cleared', 'an outgrown Cellar is Cleared, as a finished ground is (played 2026-12-31) (owner 2026-12-22); its Level stays in Maximum Level');
    /* the party's trip ends as the Gnawler dies, and says that */
    const down = (first) => MD.reasonWords({ hunt: 'mill_cellar', reason: 'outgrown', forfeit: false, tally: { first_kills: first } }, 'Tyler');
    eq([down(['rat', 'gnawler']), down(['rat']), down(null)], ['The Gnawler was defeated.', 'Cleared', 'Cleared'], 'the Gnawler\'s death is not said');
    eq(MD.huntAgainOf({ hunt: 'mill_cellar', preset: 0, bag: [], reason: 'outgrown' }), null, 'an outgrown Cellar has a Hunt Again');
    ok(MD.huntAgainOf({ hunt: 'mill_cellar', preset: 0, bag: [], reason: 'stamina' }) !== null, 'CONTROL: a Cellar that ran out of stamina lost its Hunt Again');
    const bare = (outgrown) => TN.townSteps({ plan: null, bag: [], rules: null, bids: null, blessings: null, purse: 0, did: new Map(), buy: null, free: false, outgrown,
      ground: { row: { hunt: 'meadowbrook_thicket', name: 'Meadowbrook Thicket', band: [8, 14] }, levels: [5] } }).primary;
    eq([bare(true), bare(false)], ['ground', 'again'], 'with no chore left, an outgrown card presses the next ground and any other Hunt Again');
    /* audit 2026-11-19 L2 (played, 1440x900): the Cellar's Level 5 end opened on a greyed Hunt again while the chores' gold row and the Next
       ground row lay under the sticky foot. Hunt Again can't go, so the next ground is the press ahead of every chore, which keeps its own */
    const chores = (outgrown) => TN.townSteps({ plan, bag, rules, bids, blessings, purse: 100, did: new Map(), buy: null, free: false, outgrown,
      ground: { row: { hunt: 'meadowbrook_thicket', name: 'Meadowbrook Thicket', band: [8, 14] }, levels: [5] } });
    const out5 = chores(true);
    eq([out5.primary, out5.steps.map((s) => s.id), out5.steps.find((s) => s.id === 'ground').name], ['ground', ['equip', 'sell', 'deposit', 'bless', 'ground'], 'Meadowbrook Thicket'],
      'outgrown with chores open: the next ground is the press, named for the foot, and every chore is still listed');
    eq(chores(false).primary, 'equip', 'CONTROL: any other end keeps the first chore as the press');
    /* RECRUIT YOUR PARTY (designer D-1, the Path's first_level_5; Tyler RD-Q6 a, 1053-recruits.sql): the Cellar outgrown with the server's recruit
       press ready says the recruits' Level as a fact (critic iron-play P1-4), its press opens All characters (the press is there), and the next
       ground stays as the second press, "Go on alone" */
    const partyCard = (o) => TN.townSteps({ plan: null, bag: [], rules: null, bids: null, blessings: null, purse: 0, did: new Map(), buy: null, free: false, outgrown: true,
      ground: { row: { hunt: 'meadowbrook_thicket', name: 'Meadowbrook Thicket', band: [8, 14] }, levels: [5] }, party: o });
    const p3 = partyCard({ name: 'Brenna', ground: 'Mill Cellar', count: 3, level: 5, first: true });
    eq([p3.primary, p3.steps[0].title, p3.steps[0].words, p3.steps[0].verb, p3.steps[0].glyph, p3.steps[0].place, p3.steps.find((s) => s.id === 'ground').title],
      ['party', '3 Heroes Available', 'Recruit Starting Level: 5', 'Recruit Party', 'navProfile',
        { kind: 'recruits' }, 'Next Hunting Ground'],
      'the first Level 5 with the recruits ready: Recruit your party, then the Next Hunting Ground, its press Go (never "Hunt on at", owner 2026-12-22)');
    eq(partyCard({ name: 'Brenna', ground: 'Meadowbrook Thicket', count: 3, level: 8, first: false }).steps[0].words,
      'Recruit Starting Level: 8', 'a later ground says the recruits\' Level');
    eq(partyCard(null).primary, 'ground', 'CONTROL: with no recruit press ready the next ground is the press');
    /* GO ON ALONE PASSES THROUGH TOWN (the designer's 2026-12-10 re-read: a lone hero's Go on alone opened Hunts on the Thicket, and Tamsin's
       wolves, Sell and Bless never had a turn): its press is "Go", a walk through town, never a link straight to Hunts; the plain Next ground
       row is still the Show link. Pressed, it closes into town while the coach holds a town card, and opens Hunts only on the ground's own Enter */
    const alone = p3.steps.find((s) => s.id === 'ground'), plain = partyCard(null).steps.find((s) => s.id === 'ground');
    eq([alone.verb, alone.town, plain.verb, !!plain.town], ['Go', true, 'Show', false], 'Go on alone walks through town, Next ground is a Show');
    const tut = await import(pathToFileURL(join(M.ROOT, 'src/data/hunt-tutorial.js')).href);
    const cardOf = (id) => tut.HUNT_TUTORIAL.find((r) => r.id === id);
    eq(['tamsins_task', 'sell_loot', 'into_the_thicket'].map((id) => TN.aloneWay(cardOf(id))).concat(TN.aloneWay(null)), ['town', 'town', 'hunts', 'hunts'],
      'a town card (Tamsin\'s wolves, Sell junk) keeps the hero in town; the Thicket\'s Enter, or no card, opens Hunts');
    /* audit 2026-11-29 R-12: a one-hero account hunting in a full party of four still has the server's recruit offer, and its card said
       "Recruit your party" and "Go on alone to The Sewer". A hero in a party of two or more is offered neither */
    const inCrew = TN.townSteps({ plan: null, bag: [], rules: null, bids: null, blessings: null, purse: 0, did: new Map(), buy: null, free: false, outgrown: true,
      ground: { row: { hunt: 'millrace_sewer', name: 'The Sewer', band: [5, 9] }, levels: [5] }, party: { name: 'Brenna', ground: 'Mill Cellar', count: 3, level: 5, first: true }, crew: 4 });
    eq([inCrew.primary, inCrew.steps.map((s) => s.id), inCrew.steps.find((s) => s.id === 'ground').title], ['ground', ['ground'], 'Next Hunting Ground'],
      'a hero in a full party gets no Recruit your party and no Go on alone');
    /* friends playthrough 2026-12-13 F6: a member home from the outgrown Cellar read a gold "Go to Meadowbrook Thicket" its leader's pick kept it from */
    const led = TN.townSteps({ plan: null, bag: [], rules: null, bids: null, blessings: null, purse: 0, did: new Map(), buy: null, free: false, outgrown: true,
      ground: { row: { hunt: 'meadowbrook_thicket', name: 'Meadowbrook Thicket', band: [8, 14] }, levels: [4, 5] }, crew: 2, led: true });
    eq([led.primary, led.steps.map((s) => s.id)], ['again', ['ground']], 'a seat its leader moves keeps the next ground as a row, never the gold press');
  });

  /* ── THE END CARD SELLS (balance program L03, 30-plan.md; economy dive change 1: hunt one paid 130 gold in coin and left 501 unsold, and one real
     new player sold nothing in 12 hours) ── a hero home with junk no plan holds, beside a Material, a locked junk stack, a planned Deposit, the Hall
     Key, a gear piece and a junk the House's next step names */
  const jbag = [{ id: 'rat_tail', qty: 31 }, { id: 'goblin_ear', qty: 5 }, { id: 'iron_ore', qty: 12 }, { id: 'bat_wing', qty: 2 }, { id: 'troll_hide', qty: 1 },
    { id: 'hall_key', qty: 1 }, { id: 'leather_gloves', qty: 1 }, { id: 'venom_sac', qty: 4 }];
  const jbids = new Map([['rat_tail', 6], ['goblin_ear', 3], ['iron_ore', 5], ['bat_wing', 4], ['troll_hide', 9], ['hall_key', 400], ['leather_gloves', 20], ['venom_sac', 7]]);
  const jrules = (loot) => ({ locked: new Set(['bat_wing']), loot: Object.assign({ troll_hide: 'deposit' }, loot || {}) });
  const jsteps = (over) => TN.townSteps(Object.assign({ plan: null, bag: jbag, rules: jrules(), bids: jbids, blessings: null, purse: 100, did: new Map(), needs: new Set(['venom_sac']) }, over || {}));
  const row = (r, id) => r.steps.find((s) => s.id === id) || null;

  await t('T7 SELL JUNK: the junk no plan holds sells with the plan\'s Sell stacks, ONE sale at the shop\'s bids, and an all-junk sale says "Sell Junk for N"', async () => {
    const { kindOf, lootSale } = await import(pathToFileURL(join(M.ROOT, 'src/shell/bag-model.js')).href);
    const r = jsteps();
    const sell = row(r, 'sell');
    /* 31 Rat Tail at 6 and 5 Goblin Ear at 3: never the Material (Iron Ore), the locked junk (Bat Wing), the planned Deposit (Troll Hide), the Hall Key,
       the gear, or the junk the House's next step names (Venom Sac) */
    eq(sell && [sell.title, sell.words, sell.lines, sell.fresh, sell.verb], ['Sell Junk for 201 gp', 'Rat Tail and Goblin Ear', [{ item: 'rat_tail', qty: 31 }, { item: 'goblin_ear', qty: 5 }],
      ['rat_tail', 'goblin_ear'], 'Sell'], 'the junk, its value at the shop\'s bids, and what no plan holds yet');
    eq([r.primary, row(r, 'deposit').lines], ['sell', [{ item: 'troll_hide', qty: 1 }]], 'Sell is the gold press, and the planned Deposit stays the Deposit\'s');
    /* A KEY IS NEVER JUNK: the Hall Key opens Krell's Hold; the Shop's Sell all junk reads the same kind (one function, never two rules) */
    ok(kindOf('hall_key') !== 'junk', 'the Hall Key files as junk: ' + kindOf('hall_key'));
    ok(!lootSale(jbag, jrules(), { bids: jbids }, null).lines.some((l) => l.item === 'hall_key'), 'the Shop\'s Sell All junk sells the Hall Key');
    /* a plan's gear beside the junk: the stack count, the plain names; all the junk planned: "Sell junk", and whose rule it is */
    const mixed = row(jsteps({ rules: jrules({ leather_gloves: 'sell' }) }), 'sell');
    eq([mixed.title, mixed.words, mixed.fresh], ['Sell 3 Stacks for 221 gp', 'Rat Tail, Goblin Ear and Leather Gloves', ['rat_tail', 'goblin_ear']], 'gear marked Sell beside the junk');
    const marked = row(jsteps({ rules: jrules({ rat_tail: 'sell', goblin_ear: 'sell' }) }), 'sell');
    eq([marked.title, marked.words, marked.fresh], ['Sell Junk for 201 gp', 'Marked Sell: Rat Tail and Goblin Ear', []], 'the junk the plan holds: the plan\'s words, nothing fresh');
    /* no junk before the server's plans are read (a locked stack is theirs to say), and no Sell step at all then */
    eq(row(jsteps({ rules: null }), 'sell'), null, 'plans not read: no sale');
    /* a House that wants none of it: the Venom Sac sells too */
    eq(row(jsteps({ needs: null }), 'sell').lines.map((l) => l.item), ['rat_tail', 'goblin_ear', 'venom_sac'], 'House not read: its junk sells');
  });

  await t('T8 ALWAYS SELL THESE: after the sale, the junk it sold with no plan is one press that sets the plan Sell on each, done when the server\'s plan says so', async () => {
    const sold = ['rat_tail', 'goblin_ear'];
    const after = jbag.filter((r) => !sold.includes(r.id));
    const did = new Map([['sell', 'Sell Junk for 201 gp']]);
    const r = jsteps({ bag: after, did, sold });
    eq([r.steps.map((s) => s.id + (s.done ? ':done' : '')).slice(0, 2), r.primary], [['sell:done', 'always'], 'always'], 'right after the sale, the next gold press');
    const a = row(r, 'always');
    eq([a.title, a.words, a.verb, a.items, a.icon], ['Always Sell These', 'Set Sell on Rat Tail and Goblin Ear', 'Always Sell', sold, 'rat_tail'], 'the offer names what was just sold');
    /* the plan is the server's: Sell on one, the other still offered; on both, the row is gone (or Done, once pressed on this card) */
    eq(row(jsteps({ bag: after, did, sold, rules: jrules({ rat_tail: 'sell' }) }), 'always').items, ['goblin_ear'], 'what the plan does not hold yet');
    eq(row(jsteps({ bag: after, did, sold, rules: jrules({ rat_tail: 'sell', goblin_ear: 'sell' }) }), 'always'), null, 'every one planned: no offer');
    const pressed = row(jsteps({ bag: after, did: new Map([...did, ['always', 'Always Sell These']]), sold, rules: jrules({ rat_tail: 'sell', goblin_ear: 'sell' }) }), 'always');
    eq(pressed && [pressed.done, pressed.title], [true, 'Always Sell These'], 'pressed on this card: Done');
    /* no plans read: no offer; the kit is never offered (the server refuses a Sell plan on it, hr_loot_plan_refusal start_kit) */
    eq(row(jsteps({ bag: after, did, sold, rules: null }), 'always'), null, 'plans not read: no offer');
    eq(row(jsteps({ bag: after, did, sold: ['shrimp'] }), 'always'), null, 'the starting kit is never offered');
    /* a long list: one press sets what one press may (the server's `hunt` bucket is 30 a minute), the next press the rest */
    const many = Array.from({ length: 14 }, (_, i) => 'junk_' + i);
    const big = row(jsteps({ bag: after, did, sold: many }), 'always');
    eq([big.count, big.items.length, big.items[0]], [14, 12, 'junk_0'], 'twelve a press');

    /* THE PRESS, ONE hr_loot_rule_set an item, the plan Sell; the answer counts what the server took and keeps its refusal */
    const calls = [];
    let refuse = null;
    const fake = { setLootRule: async (item, rule) => { calls.push([item, rule]); return item === refuse ? { ok: false, error: 'item_not_sellable' } : { ok: true }; } };
    eq(await TN.alwaysSell(fake, sold), { set: 2, ok: true }, 'both set');
    eq(calls, [['rat_tail', 'sell'], ['goblin_ear', 'sell']], 'ONE plan an item, Sell');
    refuse = 'goblin_ear';
    eq(await TN.alwaysSell(fake, sold), { set: 1, ok: false, error: 'item_not_sellable' }, 'a refusal stands, with what was set');

    /* PLAYED ON A SESSION (the server's sections in, the server's answers out): a hunt ends with junk in the bag, Sell junk is ONE vendor_sell_many,
       the purse and the bag are then the server's; Always Sell These sets the plans, the re-read says Sell, and the next hunt's junk is the plan's sale */
    const srv = { v: 20, gold: 1200, inv: { rat_tail: 31, goblin_ear: 5, iron_ore: 12 }, loot: {}, bids: { rat_tail: 6, goblin_ear: 3, iron_ore: 5 } };
    const env = () => {
      const e = endedEnv(srv.v);
      e.hunt = Object.assign({}, FIX.hunt, { hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'left', ended_at: '2026-10-18T10:01:00Z' } });
      e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: srv.gold, gold_v: srv.v });
      e.inventory = Object.assign({}, srv.inv);
      e.bag_rules = { locked: [], loot: Object.assign({}, srv.loot), restock: {} };
      e.shop = { offers: [], bids: Object.assign({}, srv.bids) };
      return e;
    };
    const seen = [];
    const server = {
      rpc: async (name, args) => {
        seen.push(name);
        if (name === 'hr_load') return { ok: true, body: env() };
        if (name === 'hr_loot_rule_set') { srv.loot[args.p_item] = args.p_rule; srv.v++; return { ok: true, body: { ok: true } }; }
        return { ok: true, body: { ok: true } };
      },
      accrue: async (body) => {
        if (body.verb !== 'vendor_sell_many') return { ok: true, status: 200, body: {} };
        seen.push('vendor_sell_many');
        let paid = 0;
        for (const l of body.lines) { paid += srv.bids[l.item] * l.qty; srv.inv[l.item] -= l.qty; if (!srv.inv[l.item]) delete srv.inv[l.item]; }
        srv.gold += paid; srv.v++;
        return { ok: true, status: 200, body: Object.assign(env(), { receipt: { gold: paid } }) };
      },
    };
    const cs = new CS.CharacterSession({ slot: 0, uid: 'u', now: () => 0, server, setTimer: () => 0, clearTimer: () => {} });
    ok(await cs.load(), 'the ended hunt\'s envelope applied');
    const IS = await import(pathToFileURL(join(M.ROOT, 'src/session/item-sections.js')).href);
    const home = TN.townStepsOf(cs, new Map(), []);
    const s = row(home, 'sell');
    eq(s && [s.title, s.lines, s.fresh, home.primary], ['Sell Junk for 201 gp', [{ item: 'rat_tail', qty: 31 }, { item: 'goblin_ear', qty: 5 }], ['rat_tail', 'goblin_ear'], 'sell'], 'the card offers the junk at the server\'s bids');
    const sale = await cs.edgeIntent('vendor_sell_many', { lines: s.lines });
    eq([sale.ok, sale.paid], [true, 201], 'ONE sale, paid what the server says');
    eq([IS.goldOf(cs), IS.bagOf(cs)], [srv.gold, Object.entries(srv.inv).map(([id, qty]) => ({ id, qty }))], 'the purse and the bag are the server\'s');
    const did2 = new Map([['sell', s.title]]);
    const offer = row(TN.townStepsOf(cs, did2, s.fresh), 'always');
    eq(offer && offer.items, ['rat_tail', 'goblin_ear'], 'Always Sell These, for what was just sold');
    const set = await TN.alwaysSell(cs, offer.items);
    eq([set.ok, set.set, seen.filter((n) => n === 'hr_loot_rule_set').length], [true, 2, 2], 'the plans went, one ask an item');
    eq(IS.rulesOf(cs).loot, { rat_tail: 'sell', goblin_ear: 'sell' }, 'the plan on screen is the server\'s re-read');
    eq(row(TN.townStepsOf(cs, did2, s.fresh), 'always'), null, 'nothing left to offer');
    /* the next hunt brings Rat Tail again: the card's sale is the plan's now */
    srv.inv.rat_tail = 9; srv.v++;
    ok(await cs.load(), 'the next return applied');
    const next = row(TN.townStepsOf(cs, new Map(), []), 'sell');
    eq(next && [next.title, next.words, next.fresh], ['Sell Junk for 54 gp', 'Marked Sell: Rat Tail', []], 'the next sale is the plan\'s');
  });

  await t('T9 NEXT BUY WALKS THE WHOLE SHELF: each shelf\'s next rung, the cheapest the purse covers, else the nearest with what it needs', async () => {
    const { NB } = M;
    const { targetOf } = await import(pathToFileURL(join(M.ROOT, 'src/shell/goto.js')).href);
    const tank = { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'bronze_helm', body: 'bronze_platebody', pants: 'bronze_platelegs', boots: 'bronze_boots', gloves: 'bronze_gauntlets', belt: 'bronze_belt',
      necklace: 'wolfbone_torc', earrings: 'fang_studs', ring1: 'banded_signet', ring2: 'banded_signet' };
    const sk = { defense: { level: 31, xp: 0 }, melee: { level: 31, xp: 0 }, mining: { level: 1, xp: 0 } };
    const shelf = (over) => NB.nextBuy(Object.assign({ purse: 5000, equipment: tank, skills: sk, level: 31, prefer: 'heavy', chosen: 'heavy', shop: null, dummy: null, home: null,
      bag: [], bank: [], chests: null, bagGrow: null, slot: null, refill: null }, over || {}));
    const see = (b) => b && [b.kind, b.title, b.words, b.place];
    const room = (r, name, opens) => ({ room: r, name, level: 0, rungs: 5, opens, rungName: null, next: null });
    const deedHome = (owned) => ({ tier: owned ? 1 : 0, tiers: [{ offer: 'property.homestead', name: 'House', tier: 1, need: 0, owned, gold: 400, items: [] }],
      rooms: [room('kitchen', 'Kitchen', 1), room('garden', 'Garden', 1), room('forge', 'Forge', 2)] });
    eq(see(shelf({ home: deedHome(false) })), ['deed', 'Next Purchase: House (400 gp)', 'Unlocks Kitchen and Garden', { kind: 'house' }], 'the House\'s next property rung, and the rooms it opens');
    const grow = { cap: 40, rung: 0, max: 10, next: { offer: 'bag.r1', gold: 1000, adds: 10 } };
    const bagRow = shelf({ bagGrow: grow });
    eq(see(bagRow), ['bag', 'Next Purchase: Bag Slots (1,000 gp)', '+10 Bag Slots', { kind: 'storage' }], 'the bag\'s next rung');
    eq(targetOf(bagRow.place), { win: 'storage', tab: null, find: null }, 'Show opens Storage, where the bag grows');
    const chests = { used: 90, cap: 100, chests: [], next: { chest: 'millrace_crate', name: 'Millrace Crate', stacks: 20, tier: 0, built: false, gold: 1500, items: [{ id: 'normal_log', qty: 40 }], canBuild: true } };
    eq(see(shelf({ chests, bag: [{ id: 'normal_log', qty: 40 }] })), ['chest', 'Next Purchase: Millrace Crate (1,500 gp)', '+20 Storage Slots', { kind: 'house' }], 'the next Storage chest, its logs in hand');
    eq([shelf({ chests }), shelf({ chests: { ...chests, next: { ...chests.next, canBuild: false } }, bag: [{ id: 'normal_log', qty: 40 }] })], [null, null], 'short of logs, or the property tier not reached: nothing');
    /* THE CHEAPEST THE PURSE COVERS, across every shelf: a dearer bag rung loses to a cheaper deed */
    const all = { home: deedHome(false), bagGrow: grow, dummy: { hasHome: true, nextPrice: 100000, busy: null } };
    eq(shelf(all).kind, 'deed', 'the cheapest of all, the deed at 400');
    eq(shelf({ ...all, home: deedHome(true) }).kind, 'bag', 'the deed owned: the bag at 1,000');
    eq(shelf({ ...all, home: deedHome(true), bagGrow: null }).kind, 'dummy', 'then the dummy, the nearest past the purse');
    /* never the shelf order: an earlier shelf's dearer rung loses to a later shelf's cheaper one (the Tempering shelf, the old earlier-and-dearer
       row here, left with lane/tp-im-steps; the chest's shelf stands before the bag's) */
    eq(shelf({ chests, bag: [{ id: 'normal_log', qty: 40 }], bagGrow: grow }).kind, 'bag', 'the bag at 1,000 over the chest at 1,500, a shelf before it');
    /* A FULL BAG SENT THE HERO HOME (played 2026-12-23: 627,000 gp, and a 150,000 gp dummy was named over 20 bag spaces for 3,000): room first */
    const rich = { ...all, home: deedHome(true), purse: 627000 };
    eq([shelf(rich).kind, shelf({ ...rich, full: true }).kind], ['dummy', 'bag'], 'small change waits, but not after a hunt a full bag ended');
    eq(shelf({ ...rich, full: true, purse: 900 }).kind, 'bag', 'CONTROL: short of the rung, it is still the nearest');
    eq(shelf({ ...rich, full: true, bagGrow: { ...grow, next: null } }).kind, 'dummy', 'no rung left: the shelf as before');
    /* NONE COVERED: the nearest, and what it still needs (the purse's shortfall at the server's price) */
    eq(shelf({ slot: { slotId: 1, cost: 400000 } }), null, 'no hero slot is ever a next buy: all four are the account\'s from the start');
    eq(shelf({ ...all, purse: 300 }).words, 'Unlocks Kitchen and Garden. Need 100 gp more.', 'short of all of them: the nearest');
    /* (no tool shelf since the bench cut: no tool item and no gathering skill is left in src/data) */
    /* A REFILL, when the caller gives the server's quote (only after a hunt that ran out of stamina, nextBuyOf) */
    /* a bought hunting block (1058-hunting-blocks.sql): item-sections.js huntBlockOf's shape */
    const refill = { available: true, why: null, price: 1600, blockMs: 2 * 3600000, perDay: 2, boughtToday: 0 };
    eq(see(shelf({ refill })), ['refill', 'Next Purchase: Hunting block (1,600 gp)', '+2h of stamina', { kind: 'services' }], 'a hunting block, its hours the server\'s');
    eq(targetOf({ kind: 'services' }), { win: 'shop', tab: 'services', find: null }, 'Show opens the Shop\'s Services');
    eq(shelf({ refill: { ...refill, available: false, price: null } }), null, 'none to buy: nothing');
    /* POWER FIRST: a Shop piece Equip upgrades would put on stays ahead of the whole shelf (the designer's order) */
    const bare = { ...tank }; delete bare.belt;
    /* A FIND NEVER HIDES WHAT GOLD BUYS NOW (12-targets 22.9; QA pass 13: "Iron Gauntlets, Mosslight" from 15 to 30 and no House ever named), and the deed the purse
       covers is named with the materials it waits on, ahead of a find and behind what can be bought this minute; a refill is behind a find */
    const noGloves = { ...tank }; delete noGloves.gloves;
    const short = { tier: 0, tiers: [{ offer: 'property.homestead', name: 'House', tier: 1, need: 0, owned: false, gold: 400, items: [{ id: 'copper_ore', qty: 20 }, { id: 'normal_log', qty: 30 }] }], rooms: [room('garden', 'Garden', 1)] };
    eq(shelf({ equipment: noGloves }).kind, 'find', 'nothing to buy: the find');
    eq(see(shelf({ equipment: noGloves, home: short })), ['deed', 'Next Purchase: House (400 gp)', 'Requires Copper Ore 20 and Normal Log 30', { kind: 'house' }], 'the deed the purse covers, its materials said');
    eq(shelf({ equipment: noGloves, home: short, bagGrow: grow }).kind, 'bag', 'what can be bought now stands first');
    eq(shelf({ equipment: noGloves, home: short, purse: 300 }).kind, 'find', 'a deed past the purse: the find');
    eq(shelf({ home: short, purse: 300 }).words, 'Requires Copper Ore 20 and Normal Log 30. Need 100 gp more.', 'and with no find, the nearest, all it needs');
    eq([shelf({ equipment: noGloves, refill }).kind, shelf({ refill }).kind], ['find', 'refill'], 'a refill behind a find');
    eq(shelf({ ...all, equipment: bare, shop: { offers: [{ offer: 'shop.iron_belt', item: 'iron_belt', kind: 'gear', price: 200 }], bids: new Map() } }).kind, 'gear', 'gear first');
    const said = [shelf(all), bagRow, shelf({ refill })].flatMap((b) => [b.title, b.words]).filter((w) => /\.$/.test(w) || /;|—/.test(w));
    eq(said, [], 'every line a label, no full stop, semicolon or dash');

    /* FROM A SESSION: a refill only after a hunt out of stamina, and never a hero slot */
    const at = (reason) => {
      const e = endedEnv(30);
      /* the server's hunt section (hr_hunt_view) for a session it holds ended, as T6 builds it */
      e.hunt = Object.assign({}, FIX.hunt, { hunt_id: 'mill_cellar', ended: true, session: { end_reason: reason, ended_at: '2026-10-18T10:01:00Z' } });
      e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 2000 });
      e.inventory = {};
      e.equipment = tank;
      e.account = { hero_slot_offer: { slot_id: 1, cost_gold: 400000 }, hero_slots_max: 4 };
      e.time_blocks = { hunt: { kind: 'hunt', available: true, price: 1600, block_ms: 2 * 3600000, n: 1, bought: 0, per_day: 2 } };
      return e;
    };
    const csOf = async (reason) => { const c = sessionOn([], () => at(reason)); ok(await c.load(), 'the envelope applied'); return c; };
    eq((await csOf('stamina')) && NB.nextBuyOf(await csOf('stamina'), null).kind, 'refill', 'out of stamina: the refill');
    const left = NB.nextBuyOf(await csOf('left'), null);
    eq(!left || (left.kind !== 'slot' && left.kind !== 'refill'), true, 'any other end: no refill and no hero slot');
  });

  /* T11 THE SHOP NAMES THE GOAL (12-targets 26.5 SG-1; next-buy.js shopGoals): the Buy tab's line names what the purse is for, the same shelf as
     Back in town but only what gold buys (never a find), and the next hunting block while the purse holds it, each a place Show opens. */
  await t('T11 THE SHOP NAMES THE GOAL: the next gold buy and the hunting block the purse holds, never a find, every price the server\'s', async () => {
    const { NB } = M;
    const { targetOf } = await import(pathToFileURL(join(M.ROOT, 'src/shell/goto.js')).href);
    ok(typeof NB.shopGoals === 'function' && typeof NB.shopGoalsOf === 'function', 'next-buy.js has the Shop\'s goal line');
    const tank = { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'bronze_helm', body: 'bronze_platebody', pants: 'bronze_platelegs', boots: 'bronze_boots', gloves: 'bronze_gauntlets', belt: 'bronze_belt',
      necklace: 'wolfbone_torc', earrings: 'fang_studs', ring1: 'banded_signet', ring2: 'banded_signet' };
    const sk = { defense: { level: 31, xp: 0 }, melee: { level: 31, xp: 0 }, mining: { level: 1, xp: 0 } };
    const goals = (over) => NB.shopGoals(Object.assign({ purse: 200000, equipment: tank, skills: sk, level: 31, prefer: 'heavy', chosen: 'heavy', shop: null, dummy: null, home: null,
      bag: [], bank: [], chests: null, bagGrow: null, refill: null, block: null }, over || {}));
    const see = (g) => g.map((x) => [x.kind, x.title, x.words, targetOf(x.place)]);
    const dummy = { hasHome: true, nextPrice: 150000, busy: null };
    const block = { available: true, why: null, price: 53616, blockMs: 2 * 3600000, perDay: 2, boughtToday: 0 };
    eq(see(goals({ dummy, block })), [['dummy', 'Next Purchase: House Dummy Skill (150,000 gp)', 'Train at home, no hourly fee', { win: 'house', tab: null, find: null }],
      ['block', 'Hunting block (53,616 gp)', '+2h of stamina', { win: 'shop', tab: 'services', find: null }]], 'the dummy\'s next skill, then the block, each Show to where it is bought');
    eq(see(goals({ dummy, block, purse: 50000 })), [['dummy', 'Next Purchase: House Dummy Skill (150,000 gp)', 'Train at home, no hourly fee. Need 100,000 gp more.', { win: 'house', tab: null, find: null }]],
      'a purse short of both: the nearest goal with what it needs, and no block');
    eq(goals({ dummy, block: { ...block, available: false, why: 'block_limit' } }).map((x) => x.kind), ['dummy'], 'no block the server will not sell now, whatever price it carries');
    /* never a find (a drop is not bought): the bare gloves slot names nothing gold buys here, so the line is the deed it waits on */
    const noGloves = { ...tank }; delete noGloves.gloves;
    eq(NB.nextBuy(Object.assign({ purse: 200000, equipment: noGloves, skills: sk, level: 31, prefer: 'heavy', chosen: 'heavy', shop: null, dummy: null, home: null, bag: [], bank: [] })).kind, 'find',
      'Back in town names the find');
    eq(goals({ equipment: noGloves }), [], 'the Shop names no find');
    eq(goals({ equipment: noGloves, dummy }).map((x) => x.kind), ['dummy'], 'a gold goal past the find');
    /* the refill is the block's own row, never the buy line too */
    eq(goals({ refill: block, block }).map((x) => x.kind), ['block'], 'one hunting block row, never a refill beside it');
    eq([goals({ purse: null, dummy, block }), goals({ purse: 0, dummy, block })], [[], []], 'nothing until the server\'s purse is read');
    const said = goals({ dummy, block }).flatMap((g) => [g.title, g.words]).filter((w) => /\.$/.test(w) || /;|—/.test(w));
    eq(said, [], 'every line a label, no full stop, semicolon or dash');
    /* FROM A SESSION: the server's sections, its block quote and its purse */
    const env = () => {
      const e = endedEnv(30);
      e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 60000 });
      e.inventory = {};
      e.equipment = tank;
      e.time_blocks = { hunt: { kind: 'hunt', available: true, price: 53616, block_ms: 2 * 3600000, n: 1, bought: 0, per_day: 2 } };
      return e;
    };
    const c = sessionOn([], env);
    ok(await c.load(), 'the envelope applied');
    const fromCs = NB.shopGoalsOf(c, null);
    eq(fromCs.some((g) => g.kind === 'block' && g.title === 'Hunting block (53,616 gp)'), true, 'the session\'s block quote at the server\'s price: ' + JSON.stringify(fromCs.map((g) => g.title)));
  });

  /* T10 THE COMPANY'S ROWS (lane/bag-full-party, QA pass 18 P1-1: personal loot filled each hero's bag from its own drops, the card offered only the
     leader's Equip and Sell, and a recruit's bag filled unseen in about five days). The card's Equip, Sell, Always sell and Deposit fold in every
     other hero of the account home from the same party: one row each, the counts and values summed, each hero named with its share; ONE press runs
     each hero's own intent on its own session, the first refusal the answer. */
  await t('T10 COMPANY: the end card sells, deposits and equips for every hero home from the party, one row and one press each', async () => {
    const CC = M.CC, CW = M.CW;
    const wbag = [{ id: 'rat_tail', qty: 10 }, { id: 'bat_wing', qty: 3 }, { id: 'troll_hide', qty: 2 }];
    const brannoc = jsteps(), wren = jsteps({ bag: wbag, rules: { locked: new Set(), loot: { troll_hide: 'deposit' } } }), hollis = jsteps({ bag: [{ id: 'iron_ore', qty: 3 }] });
    const list = [{ slot: 0, name: 'Brannoc', town: brannoc }, { slot: 1, name: 'Hollis', town: hollis }, { slot: 2, name: 'Wren', town: wren }];
    const all = CC.companyTown(list);
    const sell = row(all, 'sell'), dep = row(all, 'deposit');
    /* (the words read with their kept spaces as plain ones: each hero's count stays whole on its line, below) */
    const plain = (s) => String(s).replace(/ /g, ' ');
    /* Brannoc 31 Rat Tail at 6 and 5 Goblin Ear at 3 (201), Wren 10 Rat Tail and 3 Bat Wing at 4 (72): 273, all junk, each named with its stacks */
    eq(sell && [sell.title, plain(sell.words), sell.count, sell.per.map((p) => p.slot)], ['Sell Junk for 273 gp', 'Brannoc 2 stacks · Wren 2 stacks', 4, [0, 2]], 'the company\'s sale');
    eq(dep && [dep.title, plain(dep.words), dep.per.map((p) => [p.slot, p.step.lines])], ['Deposit 2 Stacks Worth 27 gp', 'Brannoc 1 stack · Wren 1 stack', [[0, [{ item: 'troll_hide', qty: 1 }]], [2, [{ item: 'troll_hide', qty: 2 }]]]], 'the company\'s Deposit');
    /* EACH HERO'S COUNT IN ITS UNIT (qa-late-1211 c: "Sell junk for 7,803 gp · Hollis 18 · Wren 16" beside a Level column read as Levels):
       Equip in pieces, Sell and Deposit in stacks, Always sell in items, one and many; and a wrap never parts a hero from its count (the
       2026-12-11 render: "Mirela" at a line's end, "6 pieces" on the next): no plain space inside a hero's part, the line breaks after a dot */
    const chore = (id, count) => ({ id, count, title: id, words: id, gold: 0, done: false });
    const mix = CC.companyTown([{ slot: 0, name: 'Hollis', town: { steps: [chore('equip', 3), chore('sell', 18), chore('always', 1), chore('deposit', 1)], primary: 'equip' } },
      { slot: 1, name: 'Wren', town: { steps: [chore('equip', 1), chore('sell', 1), chore('always', 2), chore('deposit', 1200)], primary: 'equip' } }]);
    const mixed = ['equip', 'sell', 'always', 'deposit'].map((id) => row(mix, id).words);
    eq(mixed.map(plain), ['Hollis 3 pieces · Wren 1 piece', 'Hollis 18 stacks · Wren 1 stack', 'Hollis 1 item · Wren 2 items', 'Hollis 1 stack · Wren 1,200 stacks'], 'each hero\'s count with its unit');
    eq(mixed.map((w) => w.split(' · ').map((p) => p.includes(' '))), [[false, false], [false, false], [false, false], [false, false]], 'a hero\'s part breaks inside: ' + JSON.stringify(mixed));
    eq([all.primary, all.steps.map((s) => s.id)], ['sell', brannoc.steps.map((s) => s.id)], 'the gold press and the rows\' order are the card\'s own');
    /* one hero alone with a row: that hero's own words, named; the viewed hero alone: its own words, unchanged */
    const onlyWren = CC.companyTown([{ slot: 0, name: 'Brannoc', town: hollis }, { slot: 2, name: 'Wren', town: wren }]);
    eq(row(onlyWren, 'sell').words, 'Wren · Rat Tail and Bat Wing', 'a row only Wren has');
    eq(row(CC.companyTown([{ slot: 0, name: 'Brannoc', town: brannoc }, { slot: 1, name: 'Hollis', town: hollis }]), 'sell').words, 'Rat Tail and Goblin Ear', 'a row only the viewed hero has');
    eq(CC.companyTown([{ slot: 0, name: 'Brannoc', town: brannoc }]), brannoc, 'a hero alone keeps its own card');
    /* DONE STAYS for the company: pressed on this card and nothing left in any bag */
    const did = new Map([['sell', 'Sell Junk for 273 gp']]);
    const after = CC.companyTown([{ slot: 0, name: 'Brannoc', town: jsteps({ bag: [], did }) }, { slot: 2, name: 'Wren', town: jsteps({ bag: [], did }) }]);
    eq(row(after, 'sell') && [row(after, 'sell').done, row(after, 'sell').title], [true, 'Sell Junk for 273 gp'], 'the company\'s row reads Done');
    /* THE CREW: the account's other open heroes seated in the same party, home (a hero still hunting is not), slot order; none outside a party */
    const PID = '00000000-0000-4000-8000-00000000b002';
    const seat = (slot, hunting, party = PID) => ({ slot, read: (k) => (k === 'party' ? { id: party, self_seat: slot, members: [0, 1, 2, 3].map((s) => ({ seat: s, name: 'H' + s })) }
      : k === 'hunt' ? { session_id: 's' + slot, hunt_id: 'hasks_ford', ended: !hunting } : undefined) });
    const four = [seat(0, false), seat(3, false), seat(1, true), seat(2, false), seat(4, false, '00000000-0000-4000-8000-00000000b003')];
    eq(CW.crewOf(four, four[0]).map((c) => c.slot), [2, 3], 'the crew home from the party');
    eq(CW.crewOf(four, { slot: 9, read: () => undefined }), [], 'a hero in no party has no crew');
    /* THE PRESS: each hero's own sale on its own session, the paid summed; the fresh junk is each hero's; a refusal stops the round */
    const calls = [];
    const hero = (slot, refuse) => ({ slot, edgeIntent: async (verb, args) => { calls.push([slot, verb, args.lines || args.equip]); return refuse ? { ok: false, error: 'item_not_sellable' } : { ok: true, paid: slot === 0 ? 201 : 72 }; } });
    const b = hero(0), w = hero(2);
    const sc = { pending: false, msg: '' };
    const ctx = { peers: () => [b, w], account: null };
    const r = await CC.companyPress(ctx, b, sc, () => {}, sell, () => []);
    eq([r.ok, r.paid, sc.msg, Object.keys(r.fresh)], [true, 273, 'Sold for 273 gp', ['0', '2']], 'the company\'s sale answer');
    eq(calls.map((c) => [c[0], c[1], c[2].map((l) => l.item)]), [[0, 'vendor_sell_many', ['rat_tail', 'goblin_ear']], [2, 'vendor_sell_many', ['rat_tail', 'bat_wing']]], 'ONE sale a hero, its own lines, on its own session');
    calls.length = 0;
    const r2 = await CC.companyPress({ peers: () => [b, hero(2, true)], account: null }, b, sc, () => {}, sell, () => []);
    eq([r2.ok, r2.error, calls.length], [false, 'item_not_sellable', 2], 'a refusal is the answer');
    /* A NEARLY FULL BAG (bag-relief.js, 2026-12-23: hunts ended on a full bag while nobody of 37 heroes had bought a space or used Storage's Deposit
       all materials): from 80 of 100 both stand on the card, whole and priced; under it the materials alone (Tyler 2026-12-23: a faster way to deposit). A stack with a plan is its plan's (Sell and
       Deposit have rows, Keep stays), a locked one stays, and nothing is named before the plans are read. */
    const fill = (n) => Array.from({ length: n }, (_, i) => ({ id: 'filler_' + i, qty: 1 }));
    const mats = [{ id: 'wolf_pelt', qty: 9 }, { id: 'iron_ore', qty: 4 }, { id: 'coal', qty: 2 }, { id: 'copper_ore', qty: 3 }, { id: 'silk_thread', qty: 6 }];
    const full = (used, over) => jsteps(Object.assign({ bag: mats.concat(fill(used - mats.length)), near: { used, cap: 100, near: used >= 80 }, bank: [], depot: { used: 10, cap: 100 }, purse: 3500,
      grow: { next: { offer: 'bank.0', gold: 3000, adds: 20 } }, rules: { locked: new Set(['silk_thread']), loot: { iron_ore: 'deposit', copper_ore: 'keep' } } }, over));
    const near = full(80), m = row(near, 'materials'), rm = row(near, 'room');
    eq(m && [m.title, m.words, m.verb, m.lines], ['Deposit 2 materials', 'Frees 2 bag spaces: Wolf Pelt and Coal', 'Deposit', [{ item: 'wolf_pelt', qty: 9 }, { item: 'coal', qty: 2 }]], 'Deposit materials at 80 of 100');
    eq(rm && [rm.title, rm.words, rm.verb, rm.cost, rm.offer], ['Expand bag: +20 spaces for 3,000 gp', 'Bag space: 80 of 100', 'Expand', 3000, 'bank.0'], 'Expand at 80 of 100: what it gives and what it costs, before the press');
    eq([row(full(79), 'materials').lines, row(full(79), 'room')], [m.lines, undefined], 'at 79 of 100 the materials still go in one press, and no space is sold');
    const free = { locked: new Set(), loot: {} };
    eq([full(79, { rules: free, purse: 0 }).primary, full(80, { rules: free, purse: 0 }).primary], ['again', 'materials'], 'with room left Hunt again is the press, in a nearly full bag the deposit');
    eq(row(full(7, { bag: fill(7) }), 'materials') || null, null, 'a bag with no materials has no such row');
    eq([row(full(80, { rules: null }), 'materials'), row(full(80, { purse: 2999 }), 'room'), row(full(80, { grow: { next: null } }), 'room')], [undefined, undefined, undefined], 'plans unread, a short purse, the last rung');
    eq(row(full(80, { depot: { used: 99, cap: 100 } }), 'materials').lines, [{ item: 'wolf_pelt', qty: 9 }], 'only what Storage has room for');
    eq(full(100, { bag: fill(100), rules: { locked: new Set(), loot: {} } }).primary === 'room', false, 'a press that spends gold is never the gold press');
    const bought = row(full(90, { did: new Map([['room', rm.title]]) }), 'room');
    eq([bought.done, bought.title], [true, rm.title], 'bought once, it is Done on this card, never the next rung');
    eq(row(full(90, { buy: { kind: 'bag', title: 'Next buy: Bag space (3,000 gp)', words: '', place: {} } }), 'buy') || null, null, 'the card names bag space once');
    /* the company: one purse pays for every bag, so a third bag it cannot cover is not on the row */
    const trio = CC.companyTown([0, 1, 2].map((slot) => ({ slot, name: 'H' + slot, town: full(90 + slot, { purse: 6500 }) }))), rooms = row(trio, 'room');
    eq([rooms.title, rooms.words, rooms.cost, rooms.per.map((p) => p.slot)], ['Expand 2 bags for 6,000 gp total: +20 spaces each', 'H0 90 of 100 · H1 91 of 100', 6000, [0, 1]], 'the company\'s bags on one purse');
    eq([row(trio, 'materials').title, plain(row(trio, 'materials').words)], ['Deposit 6 materials', 'H0 2 stacks · H1 2 stacks · H2 2 stacks'], 'the company\'s materials');
    const crew = (a, b) => CC.companyTown([a, b].map((used, slot) => ({ slot, name: 'H' + slot, town: full(used, { rules: free, purse: 0 }) }))).primary;
    eq([crew(20, 30), crew(20, 85)], ['again', 'materials'], 'the company\'s press is the deposit only once one of its bags is nearly full');
    const paid = [], buyer = (slot, r) => ({ slot, edgeIntent: async (verb, args) => { paid.push([slot, verb, args]); return r; } }), rsc = { pending: false, msg: '' };
    const h0 = buyer(0, { ok: true }), h1 = buyer(1, { ok: true });
    await CC.companyPress({ peers: () => [h0, h1], account: null }, h0, rsc, () => {}, rooms, () => []);
    eq([paid, rsc.msg], [[[0, 'unlock_buy', { offer: 'bank.0', shown: 3000 }], [1, 'unlock_buy', { offer: 'bank.0', shown: 3000 }]], '+40 bag spaces'], 'ONE unlock_buy a hero, naming the offer and the price shown');
    const no = await CC.companyPress({ peers: () => [h0], account: null }, buyer(0, { ok: false, error: 'price_changed' }), rsc, () => {}, { ...rm, per: [{ slot: 0, step: rm }] }, () => []);
    eq([no.ok, no.error], [false, 'price_changed'], 'another price is refused and said');
    /* CHOOSE OPENS THE BAG OF THE HERO WHO HOLDS THE PICK (Tyler 2026-12-20: Pellow's platebody, another hero's bag) */
    const pick = (slots) => ({ id: 'choose', per: slots.map((slot) => ({ slot, name: '', step: {} })) });
    eq([CC.bagHeroOf(pick([2]), 0), CC.bagHeroOf(pick([0, 2]), 0), CC.bagHeroOf({ id: 'choose' }, 0), CC.bagHeroOf({ id: 'sell', per: [{ slot: 2 }] }, 0)], [2, null, null, null], 'whose bag a Choose opens');
    /* the window folds the crew in and presses through it */
    const win = readFileSync(join(M.ROOT, 'src/shell/windows/hunt-summary.js'), 'utf8'), townSrc = readFileSync(join(M.ROOT, 'src/shell/windows/hunt-summary-town.js'), 'utf8');
    ok(win.includes("if (at !== null) { if (ctx.goTo) ctx.goTo(at, 'inventory'); return; }"), 'the summary does not go to that hero');
    ok(/if \(ask && !askStands\(sc, ask\.key\)\) \{ armAsk[^\n]*return; \}[\s\S]*companyPress\(ctx, cs, sc/.test(win) && (await import(pathToFileURL(join(M.ROOT, 'src/shell/back-in-town.js')).href)).townAsk({ id: 'room', cost: 3000 }).key === 'room:3000', 'Expand spends gold on one press');
    ok(townSrc.includes('companyRows([cs, ...crewOf(ctx.peers(), cs)]') && win.includes('companyPress(ctx, cs, sc, repaint, { ...s, per },'), 'the summary does not fold the crew in, or its press does not go through it');
    /* THE STORE'S DAY FOR TOWN GOODS IS THE ACCOUNT'S (1288-store-day-budget.sql): each hero's Sell is planned on what the Sells before it leave, so
       the row's gold is what its press gets. 250 gold left at 2 each is 125 ore over the three heroes' 60 each. The hero it leaves ore with says why, in
       the server's own number (the day before any of these presses). */
    const ore = new Map([['iron_ore', 2], ['rat_tail', 1]]), store = { limit: 900, left: 250, goods: new Set(['iron_ore']) };
    const oreBag = [{ id: 'iron_ore', qty: 60 }, { id: 'rat_tail', qty: 5 }], sellOre = { locked: new Set(), loot: { iron_ore: 'sell' } };
    const day = row(CC.companyRows([0, 1, 2].map((slot) => ({ slot, read: () => undefined })),
      (h, spent) => jsteps({ bag: oreBag, rules: sellOre, bids: ore, store, spent })), 'sell');
    eq([day.gold, day.per.map((p) => p.step.lines.map((l) => l.qty)), day.per.map((p) => !!p.step.day), day.words.split('· ').pop()],
      [265, [[60, 5], [60, 5], [5, 5]], [false, false, true], 'Town goods limit: 250 gp left today'], 'three heroes\' ore on one day of the store');
  });

  /* R1 A RARE FOUND IS TOLD (QA pass 18 P2-5: a Trait piece sat as one icon in a "Rares" strip of the bag, its effect only in a title): the card names
     this hero's Rares from its session, and on the newest card the crew's from theirs on the same ground, with what each Trait does; the away card too. */
  await t('R1 RARES: the summary names every Rare the hunt found and what its Traits do', async () => {
    const CC = M.CC;
    const PW = await import(pathToFileURL(join(M.ROOT, 'src/shell/piece-words.js')).href), IL = await import(pathToFileURL(join(M.ROOT, 'src/shell/item-lore.js')).href), SG = await import(pathToFileURL(join(M.ROOT, 'src/data/signatures.js')).href);
    const PID = '00000000-0000-4000-8000-00000000b004';
    const piece = (n, slot, session) => ({ id: '00000000-0000-4000-8000-0000000000' + String(n).padStart(2, '0'), base: 'scholar_slippers', slot: 'boots', rarity: 'rare',
      traits: [{ id: 'carters_flight', rank: 1 }], session, found_by: slot, at_ms: 1000 + n, ground: 'hasks_ford', depth: 9 });
    const pieces = { pieces: [piece(1, 0, 'sB'), piece(2, 2, 'sW'), piece(3, 0, 'sOld'), piece(4, 3, 'sT')], sell_left: 5 };
    const hero = (slot, sid, hunt, name) => ({ slot, read: (k) => (k === 'pieces' ? pieces : k === 'name' ? name
      : k === 'party' ? { id: PID, self_seat: slot, members: [0, 1, 2, 3].map((s) => ({ seat: s, name: 'H' + s })) }
        : k === 'hunt' ? { session_id: sid, hunt_id: hunt, ended: true } : undefined) });
    const b = hero(0, 'sB', 'hasks_ford', 'Brannoc'), w = hero(2, 'sW', 'hasks_ford', 'Wren'), tm = hero(3, 'sT', 'wickstead', 'Tamsyn');
    const card = { id: 'sB', hunt: 'hasks_ford' };
    const told = CC.raresOf([b, w, tm], b, card, true);
    eq(told.map((x) => [x.p.id.slice(-2), x.by]), [['01', ''], ['02', 'Wren']], 'this hero\'s Rare and Wren\'s on the same ground (never an older one, never another ground\'s)');
    eq(CC.raresOf([b, w, tm], b, card, false).map((x) => x.p.id.slice(-2)), ['01'], 'an older card names only this hero\'s');
    ok(PW.traitRules(told[0].p).map((r) => r.text).join('').length > 10, 'Carter\'s Flight I has no rule text: ' + JSON.stringify(PW.traitRules(told[0].p)));
    ok(IL.ruleWords(told[0].p) === PW.traitRules(told[0].p)[0].text, 'the line of a Rare is not its Trait\'s rule: ' + IL.ruleWords(told[0].p));
    ok(IL.ruleWords({ signature: 'cairn_belt' }) === SG.SIGNATURES.cairn_belt.tip, 'a Signature\'s line is not its own effect: ' + IL.ruleWords({ signature: 'cairn_belt' }));
    /* (the rows themselves live in hunt-summary-lines.js since Top loot says who a find is for, 2026-12-13) */
    const win = ['src/shell/windows/hunt-summary.js', 'src/shell/windows/hunt-summary-lines.js'].map((f) => readFileSync(join(M.ROOT, f), 'utf8')).join('\n'), away = readFileSync(join(M.ROOT, 'src/shell/windows/away.js'), 'utf8');
    ok(win.includes('<ul class="hsum-list hsum-rares"></ul>') && win.includes('rareLines(root.querySelector(\'.hsum-rares\'), ctx, rares);')
      && win.includes("text(el.querySelector('.hsum-rule'), ruleWords(x.p, ctx.character));") && win.includes('loot.length + finds.length + rares.length > 0'),
    'the summary does not draw the Rares with their rules');
    /* a big find (a Very Rare, a Signature) leads the card, over the result; a Rare stays under Top loot, and no find is drawn twice */
    ok(win.indexOf('hsum-finds hsum-list') > win.indexOf('hsum-when"></p></header>') && win.indexOf('hsum-finds hsum-list') < win.indexOf('+ partyResultHtml()')
      && win.includes("rareLines(root.querySelector('.hsum-finds'), ctx, all.filter((x) => isBigFind(x.p)));") && win.includes('rares = all.filter((x) => !isBigFind(x.p));'),
    'a Very Rare does not lead the summary');
    const phone = readFileSync(join(M.ROOT, 'src/styles/summary.css'), 'utf8');   /* a phone lays the card out by order: the big find first, a Rare over the rest of the loot (reviews, 2026-12-31) */
    ok(/\.hsum-card > \.hsum-finds \{ order: 0; \}/.test(phone) && /\.hsum-card > \.hsum-rares, \.hsum-card > \.hsum-loot \{ order: 2; \}/.test(phone), 'on a phone the best find lies under the rows');
    for (const l of ['', 'pt-BR/', 'pl-PL/']) ok(/cb_wear: '[^']*\{item\}[^']*\{name\}/.test(readFileSync(join(M.ROOT, 'src/data/text/' + l + 'early.js'), 'utf8')), 'the Cache\'s Equip does not name the item it puts on: ' + (l || 'en'));
    ok(away.includes("text(el.querySelector('.hsum-rule'), ruleWords(p, own(a)));"), 'the away card does not say what a Rare\'s Traits do');
  });

  /* EC-20 THE END CARD'S READS (playtest 2026-12-20): a party's Top loot names every own hero's finds and whose each is; Sell spare gear says what it
     sells; a Rare never reads "Item Level 0"; an item named in the plural takes no "A" ("A leather boots") */
  await t('EC-20 END CARD READS: whose find, what a spare sale sells, a Rare\'s real Level, no "A" before a plural', async () => {
    const u = (f) => pathToFileURL(join(M.ROOT, f)).href;
    const LF = await import(u('src/shell/loot-for.js')), PW = await import(u('src/shell/piece-words.js')), PL = await import(u('src/data/plurals.js'));
    const ID = (await import(u('src/data/item-descriptions.js'))).ITEM_DESC, IT = (await import(u('src/data/items.js'))).ITEMS;
    const top = LF.topLoot([], [['rat_tail', 3]], [{ hero: null, name: 'Wren', loot: [['bat_wing', 2], ['rat_tail', 1]] }], 'Brannoc');
    eq(top.map((x) => [x.it, x.n, x.by, x.use]), [['rat_tail', 3, 'Brannoc', 'Found by Brannoc'], ['bat_wing', 2, 'Wren', 'Found by Wren'], ['rat_tail', 1, 'Wren', 'Found by Wren']], 'the party\'s finds, each with its finder');
    eq(LF.topLoot([], [['rat_tail', 3]]), [{ it: 'rat_tail', n: 3, use: '' }], 'a hero alone names no finder');
    const lines = (ids) => ids.map((item) => ({ item, qty: 1 }));
    const spare = (count, ids) => ({ id: 'spare', count, title: 'spare', words: 'Outgrown: x', gold: 10, done: false, lines: lines(ids) });
    const fold = M.CC.companyTown([{ slot: 0, name: 'Hollis', town: { steps: [spare(3, ['bronze_helm', 'iron_boots', 'leather_body'])], primary: 'spare' } },
      { slot: 1, name: 'Wren', town: { steps: [spare(2, ['bronze_sword', 'iron_helm'])], primary: 'spare' } }]);
    const said = row(fold, 'spare').words.replace(/\u00a0/g, ' ');
    ok(/^Outgrown: .+, .+, .+, .+ and 1 more · Hollis 3 pieces · Wren 2 pieces$/.test(said), 'the company\'s spare sale says what it sells: ' + said);
    eq([PW.pieceLevel({ base: 'iron_boots', il: 0 }) === PW.pieceLevel({ base: 'iron_boots' }), PW.pieceLevel({ base: 'iron_boots', il: 0 }) > 0, PW.pieceLevel({ base: 'nothing_here', il: 0 }),
      PW.levelWords({ base: 'nothing_here', il: 0 }), PW.levelWords({ base: 'iron_boots', il: 42 })], [true, true, null, '', 'Item Level 42'], 'a Rare\'s Level is its own, else its base\'s, never 0');
    eq([PL.aName('Leather Boots'), PL.aName('Iron Helm'), PL.aName('Bronze Cuirass'), PL.aName('Bundle of Bolts')], ['Leather boots', 'An iron helm', 'A bronze cuirass', 'A bundle of bolts'], 'the article');
    const plural = Object.entries(ID).filter(([id]) => /_(reinforced|fitted|true|heavy)$/.test(id)).map(([, d]) => d).filter((d) => /^An? \S+ \S*s (reinforced|fitted|balanced|weighted) /.test(d));
    eq(plural, [], 'a cut of a piece named in the plural reads "A ... boots"');
    ok(IT.iron_boots && /^Iron boots reinforced .+\. They sit /.test(ID.iron_boots_reinforced || '') && /^An iron helm .+\. It /.test(ID.iron_helm_reinforced || ''), 'the reinforced Iron boots read ' + ID.iron_boots_reinforced);
  });

  /* WB-1 THE WORLD BOSS'S HUNT (played 2026-12-23: his Hunt Report named no Event Points, and a hunt his leaving ended read "Left the hunt"): the
     points are the server's (1796, the section's `last`), live and stored; an end the event made says so on every surface; a Leave stays a Leave */
  await t('WB-1 a world boss hunt keeps its Event Points and says the event ended it', async () => {
    const u = (f) => pathToFileURL(join(M.ROOT, f)).href;
    const W = await import(u('src/shell/windows/hunt-summary.js')), PE = await import(u('src/shell/party-end-lines.js')), AH = await import(u('src/shell/after-hunt.js'));
    const SID = '00000000-0000-4000-a000-00000000b055', HOME = '2026-10-18T10:00:30Z';
    let v = 6, last = null;
    const env = (ended, l) => { const e = endedEnv(++v); last = l === undefined ? last : l; if (last) e.world_boss = { live: true, marks: [], points: 0, last };
      Object.assign(e.hunt.session, { id: SID, hunt: 'mill_pond', end_reason: ended ? 'left' : null }); if (!ended) { delete e.hunt.session.ended_at; e.hunt.session.phase = 'hunting'; }
      return Object.assign(e, { hunt: Object.assign(e.hunt, { session_id: SID, hunt_id: 'mill_pond', ended }) }); };
    const play = async (l) => { let next = null; const cs = sessionOn([], () => next); await cs._take(env(false, { session: SID, points: 300, home: null }), 'load');
      const live = M.REC.liveSummaryOf(cs); next = env(true, l); await cs.load(); return { cs, live, card: () => M.REC.summariesOf(cs)[0], again: async (l2) => { next = env(true, l2); await cs.load(); } }; };
    const gone = await play({ session: SID, points: 420, home: HOME });
    eq([gone.live.points, gone.card().points, gone.card().reason], [300, 420, 'event_over'], 'the live report, the stored one, and what ended it');
    const h = M.HS.huntOf(gone.cs);
    eq([M.MD.endWords(gone.card().reason), PE.whyEnded(h), AH.endedAlone(h.endReason)], ['Event ended', 'Event ended', true], 'the summary, the alert, and an end nobody pressed');
    eq(AH.afterHuntOf({ active_kind: 'idle' }, { ended: true, endedAtMs: 1000, endReason: h.endReason, huntId: 'mill_pond' }, 61000 * 60, null).next, 'away.next_gather', 'the tip that names When the hunt ends, which the event\'s end starts (1801)');
    /* the running hunt's own plan: in his room the last job starts when the event ends too, elsewhere when stamina runs out */
    const HF = await import(u('src/shell/hunt-after.js'));
    const plan = (hunt) => HF.thenWords({ read: (k) => ({ hunt: { hunt_id: hunt, session_id: SID, session: { id: SID, phase: 'hunting' } }, hunt_after: { choice: 'job', grace_s: 60, job: { kind: 'trade_job', id: 'ore_b0', left: 1 }, now: { session: SID, choice: 'job' } } })[k] });
    eq([plan('mill_pond'), plan('mill_cellar')], ['When the event ends or stamina runs out, your hero goes back to the last job: Mine Copper Ore.', 'When stamina runs out, your hero repeats the last job: Mine Copper Ore.'], 'the running hunt\'s plan');
    /* a companion\'s end in the seconds the event was sending them home is the event\'s; one while he still stands is the companion\'s */
    const WS = await import(u('src/session/world-boss-sections.js')), wb = (home) => ({ read: () => ({ last: { session: SID, points: 1, home } }) });
    eq(['left', 'party_member_left', 'died'].map((x) => WS.endReasonOf(wb(HOME), SID, x)).concat(WS.endReasonOf(wb(null), SID, 'party_member_left')), ['event_over', 'event_over', 'died', 'party_member_left'], 'whose end it was');
    eq(W.resultOf(gone.card()).figs.map((f) => [f.key, f.value]).slice(-1), [['points', '+420']], 'its figure on the summary');
    /* his room has one door, his panel's, so the card offers no Hunt again that only refuses */
    eq([M.MD.huntAgainOf(gone.card()), !!M.MD.huntAgainOf(Object.assign({}, gone.card(), { hunt: 'mill_cellar' }))], [null, true], 'Hunt Again');
    /* ...and why it is off: while he is here, where the way in is; after his event, that it ended */
    eq([true, false].map((live) => W.againOffWords(gone.card(), { read: (k) => (k === 'world_boss' ? { live, min_level: 13, marks: [], points: 420 } : null) })), ['Enter from the World Boss panel', 'Event ended'], 'why Hunt Again is off');
    /* THE RETURN CARD (played 2026-12-23: 11 h 37 min against him said only what the supplies cost): what ended the hunts, said once for a four of
       whom one has gone on to train, and the account's points with whether a reward waits */
    const AP = await import(u('src/shell/away-party.js'));
    const homeCs = (slot, o = {}) => ({ slot, read: (k) => ({ hunt: { session_id: SID + slot, hunt_id: 'mill_pond', ended: true, session: { end_reason: 'left' } },
      world_boss: { live: false, min_level: 13, marks: [], points: 9178, due: o.due || 0, last: o.other ? null : { session: SID + slot, points: 9178, home: HOME } } })[k] });
    const four = [0, 1, 2, 3].map((slot) => ({ slot, session: SID + slot, facts: { name: 'H' + slot, kills: 5 } })), eachCs = (o) => (a) => homeCs(a.slot, o);
    eq([AP.endedLineOf(four.slice(0, 1), eachCs()), AP.endedLineOf(four, eachCs()), AP.endedLineOf(four, (a) => (a.slot === 2 ? homeCs(9) : homeCs(a.slot)))], ['The event ended.', 'The event ended.', 'The event ended.'], 'what ended them, once');
    eq([AP.bossLineOf(four, eachCs()), AP.bossLineOf(four, eachCs({ due: 2 })), AP.bossLineOf(four, eachCs({ other: true }))], ['Event Points: 9,178.', 'Event Points: 9,178. Claim rewards in Hunts.', ''], 'its points line');
    /* a Leave pressed while he stands is a Leave */
    const own = await play({ session: SID, points: 420, home: null });
    eq([own.card().reason, own.card().points], ['left', 420], 'a pressed Leave');
    /* the end read before his section caught up (an answer that carried the older one) is put right by the next */
    const late = await play({ session: SID, points: 300, home: null });
    await late.again({ session: SID, points: 420, home: HOME });
    eq([late.card().points, late.card().reason], [420, 'event_over'], 'a late section');
    /* another hunt has none, whatever his section still says of the last one */
    const other = await play({ session: '00000000-0000-4000-a000-00000000ffff', points: 420, home: HOME });
    eq([other.card().points, other.card().reason, W.resultOf(other.card()).figs.length], [null, 'left', 3], 'a hunt elsewhere');
  });

  /* PT-1 (playtest 2026-12-01): the hunt's gain reads Profit (Balance read as the purse), from the text home, and the base XP row is short */
  await t('PT-1 the summary names the hunt gain Profit and keeps its labels in the text home', async () => {
    const W = await import(pathToFileURL(join(M.ROOT, 'src/render/player-text.js')).href);
    eq([W.t('hud.an_balance'), W.t('hud.an_balance_h')], ['Profit', 'Profit/h'], 'the gain labels');
    ok(W.t('hud.an_raw_xp_h').length <= 40, 'the base XP row is a short label: ' + W.t('hud.an_raw_xp_h'));
    ok(!/'Balance/.test(readFileSync(join(M.ROOT, 'src/shell/windows/hunt-summary.js'), 'utf8')), 'the summary spells a Balance label of its own');
    ok(!/no room/.test(W.t('work.block_day_ending', { hours: '2h', left: '4h' })), 'the work block day-end line: ' + W.t('work.block_day_ending', { hours: '2h', left: '4h' }));
  });

  return fails;
}

async function load(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  /* The recorder names heroes off the character's own sections, so the A2 stream's names come from the fixture party. */
  return {
    EX: await import(u(EXPLAIN)), MD: await import(u(MODEL)), REC: await import(u(RECORDER)),
    CS: Object.assign({}, await import(u(SESSION))), RES: await import(u(RESIDUE)),
    ROOT: base, TN: await import(u(TOWN)), UP: await import(u('src/shell/upgrade-plan.js')), NB: await import(u(NEXT)),
    END_ORDER: (await import(u('src/data/hunt-sessions.js'))).END_ORDER,
    HS: await import(u('src/session/hunt-sections.js')),
    CC: await import(u(CHORES)), CW: await import(u(CREW)),
  };
}

const MUTANTS = [
  /* WB-1: the event's end read as a Leave, a Leave read as the event's, the points off the live card, the stored one or the figures, a late section ignored */
  { test: 'WB-1', file: 'src/session/world-boss-sections.js', from: 'b && b.sentHome ? EVENT_OVER : why', to: 'why' },
  { test: 'WB-1', file: 'src/session/world-boss-sections.js', from: 'b && b.sentHome ?', to: 'b ?' },
  { test: 'WB-1', file: 'src/session/world-boss-sections.js', from: ' || l.session !== session', to: '' },
  { test: 'WB-1', file: 'src/hunt-view/summary-model.js', from: 'report: report || null, points: s.points,', to: 'report: report || null,' },
  { test: 'WB-1', file: 'src/session/hunt-summaries.js', from: 'points: int(v.points) !== null && v.points >= 0 ? v.points : null,', to: 'points: null,' },
  { test: 'WB-1', file: 'src/shell/windows/hunt-summary.js', from: "[{ key: 'points', label: t('boss.points'), value: plus(cur.points, whole) }]", to: '[]' },
  { test: 'WB-1', file: 'src/hunt-view/summary-recorder.js', from: ' fillEvent(cs, s);', to: '' },
  { test: 'WB-1', file: 'src/hunt-view/summary-model.js', from: '  if (isEventRoom(summary.hunt)) return null;\n', to: '' },
  /* the return card repeats one event's end for every hero, has no words for it, or leaves the points out; Hunt again sends the player to a door that has gone */
  { test: 'WB-1', file: 'src/shell/away-party.js', from: "return Array.from(new Set(out)).join(' ');", to: "return out.join(' ');" },
  { test: 'WB-1', file: 'src/shell/away-party.js', from: "'bag_full', 'outgrown', EVENT_OVER]", to: "'bag_full', 'outgrown']" },
  { test: 'WB-1', file: 'src/shell/away-party.js', from: "b.due > 0 ? 'away.boss_ready' : 'away.boss_points'", to: "'away.boss_points'" },
  { test: 'WB-1', file: 'src/shell/away-party.js', from: '(a) => bossHuntOf(heroOf(a), a.session)', to: "(a) => bossHuntOf(heroOf(a), heroOf(a).read('world_boss').last.session)" },
  { test: 'WB-1', file: 'src/shell/windows/hunt-summary.js', from: '(worldBossOf(cs) || {}).live ?', to: 'true ?' },
  { test: 'WB-1', file: 'src/shell/after-hunt.js', from: ' || reason === EVENT_OVER', to: '' },
  { test: 'WB-1', file: 'src/session/world-boss-sections.js', from: " || why === 'party_member_left'", to: '' },
  { test: 'WB-1', file: 'src/shell/hunt-after.js', from: "event ? 'away.then_work_event' : 'away.then_work'", to: "'away.then_work'" },
  /* a Very Rare back under Top loot, below the fold (played 2026-12-23) */
  { test: 'R1', file: 'src/shell/windows/hunt-summary.js', from: "    + '<ul class=\"hsum-finds hsum-list\"></ul>'\n", to: '' },
  { test: 'R1', file: 'src/styles/summary.css', from: '.hsum-card > .hsum-finds { order: 0; }', to: '' },
  { test: 'T-FIN3', file: 'src/shell/back-in-town.js', from: '.sort((a, b) => b.bid - a.bid)', to: '' },
  { test: 'T-FIN3', file: 'src/shell/back-in-town.js', from: "(s.pieces ? spareWords(s, Array.isArray(s.per) && s.per.length > 1 ? 2 : 3) : s.words)", to: 's.words' },
  { test: 'A5', file: 'src/hunt-view/summary-recorder.js', from: 'if (a.sid !== s.id && !trainedBy(s.hunt)) a.fresh = null;', to: '' },
  /* A7 (fit bar C2): an unclosed summary opens again on a reload, a closed one never */
  { test: 'A7', file: 'src/hunt-view/summary-recorder.js', from: '{ if (!summaryClosedFor(cs, s.id) && !seenCard(cs, s.id)) a.fresh = s.id; return; }', to: 'return;' },
  { test: 'A7', file: 'src/hunt-view/summary-recorder.js', from: '{ if (!summaryClosedFor(cs, s.id) && !seenCard(cs, s.id)) a.fresh = s.id; return; }', to: '{ if (!seenCard(cs, s.id)) a.fresh = s.id; return; }' },
  { test: 'A7', file: 'src/hunt-view/summary-recorder.js', from: '{ if (!summaryClosedFor(cs, s.id) && !seenCard(cs, s.id)) a.fresh = s.id; return; }', to: '{ if (!summaryClosedFor(cs, s.id)) a.fresh = s.id; return; }' },
  { test: 'A7', file: 'src/hunt-view/summary-recorder.js', from: 'return f !== null && f !== a.passed;', to: 'return f !== null;' },
  { test: 'T10', file: CHORES, from: '? s.per[0].slot : me;', to: '? me : me;' },
  /* T10 the company's rows (lane/bag-full-party): the crew forgotten, a hunting hero swept in, the sum lost, one hero's press only, a refusal lost */
  { test: 'T10', file: 'src/shell/windows/hunt-summary-town.js', from: 'companyRows([cs, ...crewOf(ctx.peers(), cs)]', to: 'companyRows([cs' },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: "filter((r) => !plans[r.id])", to: "filter(() => true)" },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: "const near = !!(o.near && o.near.near)", to: "const near = !!o.near" },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: "near && !o.did.has('room')", to: "near" },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: " && next.gold <= o.purse", to: "" },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: 'lines, later: !near }', to: 'lines }' },
  { test: 'T10', file: 'src/shell/company-chores.js', from: 'later: open.every((p) => p.step.later),', to: 'later: false,' },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: "const ids = o.rules ?", to: "const ids = true ?" },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: "const ids = o.rules ?", to: "const ids = near && o.rules ?" },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: "if (p.step.cost > left) return false; ", to: "" },
  { test: 'T10', file: 'src/shell/bag-relief.js', from: "shown: step.cost", to: "shown: 0" },
  { test: 'T10', file: 'src/shell/back-in-town.js', from: " && s.id !== 'room' && s.id !== 'ground'", to: " && s.id !== 'ground'" },
  { test: 'T10', file: 'src/shell/back-in-town.js', from: "!(o.buy.kind === 'bag' && ", to: '!(false && ' },
  { test: 'T10', file: 'src/shell/company-chores.js', from: "    spent += (town.steps.find((s) => s.id === 'sell' && !s.done) || {}).storeGold || 0;\n", to: '' },
  { test: 'T10', file: TOWN, from: 'store: lessSpent(store, o && o.spent) });', to: 'store });' },
  { test: 'T10', file: CHORES, from: '.concat(open.map((p) => p.step.day).find(Boolean) || [])', to: '' },
  { test: 'T10', file: CREW, from: ' && !outHunting(o)', to: '' },
  { test: 'T10', file: CHORES, from: 'worth = open.reduce((n, p) => n + (Number(p.step.gold) || 0), 0);', to: 'worth = Number(open[0].step.gold) || 0;' },
  { test: 'T10', file: CHORES, from: '  const per = s.per.map((p) => ({ h: heroAt(p.slot), step: p.step })).filter((p) => p.h);', to: '  const per = s.per.slice(0, 1).map((p) => ({ h: heroAt(p.slot), step: p.step })).filter((p) => p.h);' },
  { test: 'T10', file: CHORES, from: "      if (!a || !(a.ok || a.moved > 0)) return a || { ok: false, error: 'network' };", to: '      if (!a) continue;' },
  /* ...and each hero's count said bare again, or every count in one unit (qa-late-1211 c) */
  { test: 'T10', file: 'src/data/text/summary.js', from: "  crew_stacks: { one: '{name} 1 stack', other: '{name} {n} stacks' },", to: "  crew_stacks: '{name} {n}'," },
  { test: 'T10', file: CHORES, from: "{ equip: 'summary.crew_pieces', choose: 'summary.crew_pieces', sell: 'summary.crew_stacks',", to: "{ equip: 'summary.crew_stacks', choose: 'summary.crew_pieces', sell: 'summary.crew_stacks'," },
  { test: 'T10', file: CHORES, from: 'n: whole(p.step.count) }).replace(/ /g, NBSP))', to: 'n: whole(p.step.count) }))' },
  /* R1 the Rares told (lane/bag-full-party): the crew's finds dropped, another ground's counted, the rule text gone from the card or the away card */
  { test: 'R1', file: CHORES, from: '  if (!newest) return own;', to: '  return own;' },
  { test: 'R1', file: CHORES, from: 'h.huntId === cur.hunt && ', to: '' },
  { test: 'R1', file: 'src/shell/windows/hunt-summary-lines.js', from: "text(el.querySelector('.hsum-rule'), ruleWords(x.p, ctx.character));", to: "text(el.querySelector('.hsum-rule'), '');" },
  { test: 'R1', file: 'src/shell/item-lore.js', from: "signatureRuleOf('', p, playOf(cs)) || traitRules", to: 'traitRules' },
  { test: 'R1', file: 'src/shell/windows/away.js', from: "text(el.querySelector('.hsum-rule'), ruleWords(p, own(a)));", to: '' },
  /* QA pass 15: the press back into the party's running hunt says the seat's word */
  { test: 'A9', file: MODEL, from: "  return party && route && route.how === 'enter' ? rejoinWord(party) : 'controls.hunt_again';", to: "  return 'controls.hunt_again';" },
  { test: 'A9', file: 'src/shell/windows/hunt-summary.js', from: ': t(againWord(partyMembershipOf(cs), route)), again && again.next));', to: ": t('controls.hunt_again'), again && again.next));" },
  { test: 'A8', file: RECORDER, from: 'factsOf(cs, huntReportOf(cs), s), rolesOf(cs))));', to: 'factsOf(cs, huntReportOf(cs), s))));' },
  { test: 'A8', file: RECORDER, from: "return p ? p.seats.map((s) => s.role) : cs.read('party') === undefined ? null : [roleIdOf(cs)];", to: "return p ? p.seats.map((s) => s.role) : [roleIdOf(cs)];" },
  { test: 'A8', file: RECORDER, from: "return p ? p.seats.map((s) => s.role) : ", to: 'return ' },
  { test: 'S1', file: MODEL, from: "    : s.reason === 'fell_back' && s.report && s.report.fell && s.forfeit !== true ? fellWords(s.report.fell)\n", to: '' },
  { test: 'L3', file: MODEL, from: '    if (ID.test(side) && from !== null && Number.isSafeInteger(ms) && ms > from) out.push([side, ms - from]);', to: '    if (ID.test(side) && Number.isSafeInteger(ms) && ms > 0) out.push([side, ms]);' },
  { test: 'L3', file: RECORDER, from: "cs.setResidue('huntStart', f ? { s: s.id, lv: lv.level, sk, fx: Object.assign({}, f.standing) } : { s: s.id, lv: lv.level, sk });", to: "cs.setResidue('huntStart', { s: s.id, lv: lv.level, sk });" },
  { test: 'A6', file: RECORDER, from: "return card ? Object.assign(card, { live: true, since: s.enteredMs, saved: an ? an.settledMs : null }) : null;", to: 'return null;' },
  { test: 'A6', file: RECORDER, from: "  if (!s || s.ended) return null;\n  const an = analyzerOf(cs);", to: "  if (!s) return null;\n  const an = analyzerOf(cs);" },
  { test: 'A3', file: SESSION, from: 'for (const [f, v] of Object.entries({ ...this._sent, ...this._pending })) this._record', to: 'for (const [f, v] of Object.entries({ ...this._sent })) this._record' },
  { test: 'A4', file: 'src/session/residue-put.js', from: 'cs._pending = {}; cs._sent = Object.assign({}, cs._sent, patch);', to: 'cs._pending = {};' },
  { test: 'A4', file: RESIDUE, from: 'if (back === undefined || sameText(back) !== sameText(v)) out[f] = v;', to: 'out[f] = v;' },
  { test: 'D1', file: EXPLAIN, from: "t('battle.hit_times', { count: g.amounts.length,", to: "t('battle.hit_times', { count: 1," },
  { test: 'D1', file: EXPLAIN, from: "else if (to - lastHeal >= 3000)", to: "else if (false)" },
  { test: 'D1', file: EXPLAIN, from: "for (const o of who.others || []) if", to: "for (const o of []) if" },
  { test: 'D1', file: EXPLAIN, from: "rules.push(t('battle.rule_was_waiting', { w: ruleName(w)", to: "rules.push(t('battle.rule_fired', { count: 1, n: 1, w: ruleName(w)" },
  { test: 'D1b', file: EXPLAIN, from: "const cast = killingBlow && spellRow(killingBlow.ability);", to: "const cast = null;" },
  { test: 'D2', file: MODEL, from: "if (key === null || seen.has(key)) return false;", to: "if (key === null) return false;" },
  { test: 'D3', file: EXPLAIN, from: "e.atMs >= from && e.atMs <= to)", to: "e.atMs <= to)" },
  { test: 'D4', file: EXPLAIN, from: "kind: wipe ? 'wipe'", to: "kind: false ? 'wipe'" },
  { test: 'S1', file: MODEL, from: "if (s.reason !== 'stamina' || !Number.isFinite(msLeft)) return why;", to: 'return why;' },
  { test: 'S1', file: MODEL, from: "  stamina: t('summary.end_stamina'),\n", to: '' },
  { test: 'S2', file: SUMMARIES, from: "    if (out.length >= HISTORY_MAX) break;", to: '' },
  { test: 'S2', file: SUMMARIES, from: "if (!s || seen.has(s.id) || (s.train && yard)) continue;", to: "if (!s || (s.train && yard)) continue;" },
  /* C4: every hunt reaches Earlier hunts (post-140 audit C4) */
  { test: 'C4', file: SUMMARIES, from: "if (!s || seen.has(s.id) || (s.train && yard)) continue;", to: "if (!s || seen.has(s.id)) continue;" },
  { test: 'C4', file: RECORDER, from: "  const ids = [after && after.last ? after.last.session : null, st ? st.s : null, a ? a.prevStart : null];", to: "  const ids = [];" },
  { test: 'C4', file: RECORDER, from: "  const ids = [after && after.last ? after.last.session : null, st ? st.s : null, a ? a.prevStart : null];", to: "  const ids = [after && after.last ? after.last.session : null];" },
  { test: 'C4', file: RECORDER, from: " || trainedBy(f.hunt) || ", to: ' || ' },
  { test: 'C4', file: RECORDER, from: "withPastSummary(summariesOf(cs), card)", to: "withSummary(summariesOf(cs), card)" },
  { test: 'C4', file: RECORDER, from: "  if (a) a.pastDone.add(id);\n", to: '' },
  { test: 'S3', file: RESIDUE, from: "  huntSummaries: sanitizeSummaries,", to: "  huntSummaries: (v) => v," },
  { test: 'S4', file: MODEL, from: ".map((x) => [x.item, x.source, x.count])", to: ".map((x) => [x.item, 'own', x.count])" },
  { test: 'S4', file: MODEL, from: "(standout(b.item) - standout(a.item)) || ", to: '' },
  { test: 'S4', file: MODEL, from: '(each(b) - each(a)) || ', to: '' },
  { test: 'S4', file: MODEL, from: 'balanceH: ph ? ph.balance : null,', to: 'balanceH: ph ? ph.gold : null,' },
  { test: 'S4', file: SUMMARIES, from: 'lootValue: num(v.lootValue), ', to: '' },
  { test: 'S4', file: SUMMARIES, from: 'balance: num(v.balance), ', to: '' },
  { test: 'S4', file: MODEL, from: 'balance: hero ? hero.balance : null,', to: 'balance: null,' },
  { test: 'S4', file: SUMMARIES, from: 'balanceH: num(v.balanceH), rawXpH: num(v.rawXpH),', to: 'balanceH: num(v.balanceH),' },
  { test: 'S4', file: MODEL, from: 'isObj(tl.xp) ? num(tl.xp.level) : num(tl.xp)', to: 'num(tl.xp)' },
  { test: 'S5', file: MODEL, from: "hunt: summary.hunt, preset: summary.preset, hours: summary.hoursLimit,", to: "hunt: summary.hunt, preset: 0, hours: summary.hoursLimit," },
  { test: 'S6', file: MODEL, from: "return (forfeit === true && FORFEIT_WORDS[reason]) || endLabel(reason)", to: "return endLabel(reason)" },
  { test: 'S6', file: MODEL, from: "    forfeit: s.forfeit === true,\n", to: '' },
  { test: 'S6', file: SUMMARIES, from: "reason, forfeit: v.forfeit === true,", to: "reason," },
  { test: 'S8', file: MODEL, from: "  if (train && reason && !forfeit) return trainingEndWords({ reason, skill: train.skill });\n", to: '' },
  { test: 'S9', file: MODEL, from: "const run = reason === 'died' ? runFallWords(hunt) : null;", to: "const run = null;" },
  { test: 'S9', file: MODEL, from: "  if (fell) return fell;\n", to: '' },
  { test: 'S8', file: MODEL, from: "fee: mine ? mine.paid : null,", to: "fee: null," },
  { test: 'S8', file: MODEL, from: "  if (train) {\n    const dur", to: "  if (false) {\n    const dur" },
  { test: 'S8', file: SUMMARIES, from: "    train: trainOf(v.train),\n", to: '' },
  { test: 'A1', file: SESSION, from: "p_hunt: a.hunt, p_bag: a.bag, p_preset: a.preset,", to: "p_hunt: a.hunt, p_bag: [], p_preset: a.preset," },
  { test: 'A1', file: SESSION, from: "if (!a || !ITEM.test(String(a.hunt)) ||", to: "if (!a ||" },
  { test: 'A5c', file: 'src/shell/windows/hunt-summary-iron.js', from: 'return next ? Object.assign({}, args, { hunt: next, next }) : args;', to: 'return args;' },
  { test: 'A5c', file: 'src/shell/go-ask.js', from: ' && !(p && p.anyHunting) ? plan.planHunt', to: ' ? plan.planHunt' },
  { test: 'A5c', file: 'src/shell/go-ask.js', from: 'const lead = starterOf(cs, peers), plan', to: 'const lead = cs, plan' },
  { test: 'A5b', file: RECORDER, from: 'if (a.fresh !== null && partyComing(', to: 'if (false && partyComing(' },
  { test: 'A5b', file: RECORDER, from: "cur.reason === 'left' && ", to: '' },
  { test: 'A5b', file: RECORDER, from: 'HOME_WAIT_MS = 12000', to: 'HOME_WAIT_MS = 1e9' },
  { test: 'A5b', file: RECORDER, from: " && (typeof o.leaveAt !== 'function' || o.leaveAt() !== null)", to: '' },
  { test: 'A5', file: RECORDER, from: 'a.started = a.sid !== null || a.done.size > 0;', to: 'a.started = false;' },
  { test: 'A2', file: RECORDER, from: "    if (a.done.has(s.id)) return fillTraining(cs, stop);\n    a.done.add(s.id);", to: "    a.done.add(s.id);" },
  { test: 'S10b', file: MODEL, from: ' || (Number(isRareOnly(b.item)) - Number(isRareOnly(a.item)))', to: '' },
  { test: 'S10', file: MODEL, from: '  if (!summary || summary.train || (summary.loot && summary.loot.length) || !hero || !an.session || an.session.id !== summary.id) return null;', to: '  return null;' },
  { test: 'A2', file: RECORDER, from: "const ex = a.sid === s.id ? explainDeaths(a.rec.events(), { whoOf, words: fallWordsOf(s.hunt) }) : { deaths: [] };", to: "const ex = { deaths: [] };" },
  /* the level line (L1, L2) */
  { test: 'L1', file: MODEL, from: "const mine = isObj(start) && start.s === sessionId ? start : null;", to: "const mine = isObj(start) ? start : null;" },
  { test: 'L1', file: MODEL, from: "if (was !== null && now !== null && now > was) ups.push", to: "if (now !== null) ups.push" },
  { test: 'L1', file: MODEL, from: "return !!s && !s.ended && !(int(paid.kills) > 0) && !(xp > 0);", to: "return !!s && !s.ended;" },
  { test: 'L1', file: RESIDUE, from: '.slice(0, HUNT_START_SKILLS)', to: '' },
  { test: 'L2', file: RECORDER, from: "if (!lv || !atStart(s) || typeof cs.setResidue !== 'function') return;", to: "if (!lv || typeof cs.setResidue !== 'function') return;" },
  { test: 'L2', file: RECORDER, from: "      stampStart(cs, s);\n      return;\n", to: "      return;\n" },
  { test: 'L2', file: SUMMARIES, from: "lvFrom: level(v.lvFrom), lvTo: level(v.lvTo),", to: "lvFrom: null, lvTo: level(v.lvTo)," },
  { test: 'L2', file: RESIDUE, from: "  huntStart: sanitizeHuntStart, ", to: "  huntStartGone: sanitizeHuntStart, " },
  /* Back in town (T1..T4) */
  { test: 'T1', file: TOWN, from: "rules.loot[r.id] === rule && !rules.locked.has(r.id) &&", to: "rules.loot[r.id] === rule &&" },
  { test: 'T1', file: TOWN, from: " && !(rule === 'sell' && isStartKit(r.id))", to: '' },
  /* one sale's worth of lines: sellPlan stops at SELL_LINES_MAX (audit F18 moved the cap there, where every bulk sale reads it) */
  { test: 'T1', file: 'src/shell/bag-model.js', from: "    if (lines.length >= SELL_LINES_MAX) { more++; continue; }\n", to: '' },
  { test: 'T1', file: TOWN, from: "const can = missing.length > 0 && (purse === null || purse >= missing[0].price);", to: "const can = missing.length > 0;" },
  { test: 'T1', file: TOWN, from: 'const offer = can && !(o && o.free) && ', to: 'const offer = can && ' },
  { test: 'T1', file: TOWN, from: '&& !(cost === 0 && o && o.blessQuiet && ', to: '&& !(o && o.blessQuiet && ' },
  { test: 'T1', file: TOWN, from: "if (step.count > 0) out.push(Object.assign(step, { done: false }));", to: "if (step.count >= 0) out.push(Object.assign(step, { done: false }));" },
  { test: 'T2', file: TOWN, from: "const first = out.find((s) => !s.done && !s.later && s.id !== 'buy' && s.id !== 'room' && s.id !== 'ground' && s.id !== 'choose');", to: "const first = out[0];" },
  { test: 'T5', file: TOWN, from: "const first = out.find((s) => !s.done && !s.later && s.id !== 'buy' && s.id !== 'room' && s.id !== 'ground' && s.id !== 'choose');", to: "const first = out.find((s) => !s.done && !s.later && s.id !== 'room' && s.id !== 'ground' && s.id !== 'choose');" },
  { test: 'T5', file: TOWN, from: "  if (buy) out.push(", to: "  if (false) out.push(" },
  { test: 'T6', file: TOWN, from: 'free, ground: groundOf(cs, h),', to: 'free, ground: null,' },
  { test: 'T6', file: TOWN, from: "const first = out.find((s) => !s.done && !s.later && s.id !== 'buy' && s.id !== 'room' && s.id !== 'ground' && s.id !== 'choose');", to: "const first = out.find((s) => !s.done && !s.later && s.id !== 'buy' && s.id !== 'room' && s.id !== 'choose');" },
  { test: 'T6', file: TOWN, from: 'levels: advice.levels, past', to: 'levels: [], past' },
  { test: 'T6', file: TOWN, from: 'Math.min(...advice.levels) > was.band[1]', to: 'false' },
  /* T6 the outgrown card (lane/d-first-day-path): its press, its Hunt again, its reason */
  { test: 'T6', file: TOWN, from: "  if (o && o.outgrown && out.some((s) => s.id === 'ground')) return { steps: out, primary: 'ground' };\n", to: '' },
  /* audit 2026-11-19 L2: the chores went back ahead of the next ground on an outgrown card (its gold row under the sticky foot) */
  { test: 'T6', file: TOWN, from: "  if (o && o.outgrown && out.some((s) => s.id === 'ground')) return", to: "  if (o && o.outgrown && !first && out.some((s) => s.id === 'ground')) return" },
  { test: 'T6', file: MODEL, from: "  if (summary.reason === 'outgrown') return null;\n", to: '' },
  { test: 'T6', file: MODEL, from: "if (Number.isInteger(ends) && forfeit !== true) return t('summary.end_outgrown');", to: '' },
  { test: 'T6', file: HLIST, from: '!(advice.row.band[0] > was.band[0])) return null;', to: 'false) return null;' },
  /* the designer's 2026-12-10 re-read: Go on alone a link straight to Hunts, or Hunts opened over a town card */
  { test: 'T6', file: TOWN, from: "icon: null, glyph: 'uiMap', town: !!party,", to: "icon: null, glyph: 'uiMap', town: false," },
  { test: 'T6', file: TOWN, from: "return card && coachWindow(card) !== 'hunts' ? 'town' : 'hunts';", to: "return 'hunts';" },
  { test: 'T12', file: NEXT, from: 'level: level + WEAPON_AHEAD,\n    pieces: o.pieces || null, prefer: o.prefer, chosen: o.chosen });\n  const p = plan.picks.find', to: 'level,\n    pieces: o.pieces || null, prefer: o.prefer, chosen: o.chosen });\n  const p = plan.picks.find' },
  { test: 'T12', file: NEXT, from: "if (ahead && ahead.gold <= o.purse && !small(ahead)) return ahead;", to: '' },
  { test: 'T5', file: NEXT, from: "(Number(!!a.replaces) - Number(!!b.replaces)) || ", to: '' },
  { test: 'T5', file: NEXT, from: "x.kind === 'gear' && x.price <= o.purse && ", to: "x.kind === 'gear' && " },
  { test: 'T5', file: NEXT, from: "if (!d || !d.hasHome || ", to: "if (!d || " },
  { test: 'T5', file: NEXT, from: "&& r.next.need <= h.tier && ", to: '&& ' },
  { test: 'T5', file: NEXT, from: "&& roomDoes(r.room) && holds(r.next.items, o.bag, o.bank))", to: '&& roomDoes(r.room))' },
  /* power first: the whole shelf went ahead of the Shop's gear */
  { test: 'T5', file: NEXT, from: "  if (power && !small(power)) return power;\n", to: '' },
  /* a shelf none of whose rungs the purse covers still offers its first (the nearest, with what it needs). (Its other half, "the first the purse
     covers, not the first at all", is an equivalent mutant since lane/tp-im-steps retired the Tempering shelf, the one that answered weapon
     then armor: every shelf now answers one row or cheapest first, so both picks are the same row. A shelf in its own order brings it back.) */
  { test: 'T9', file: NEXT, from: "|| c.find((x) => x.gold <= o.purse) || c[0];", to: '|| c.find((x) => x.gold <= o.purse);' },
  /* none covered: nothing named (the nearest and its shortfall gone) */
  { test: 'T5', file: NEXT, from: "  if (!fronts.length) return null;\n  const near = fronts[0].row", to: "  if (fronts.length) return null;\n  const near = fronts[0].row" },
  /* T9 the whole shelf: across shelves the cheapest the purse covers, never the shelf order; the deed's gates;
     the hero slot from the account section; a refill only after a hunt out of stamina */
  { test: 'T9', file: NEXT, from: "  fronts.sort((a, b) => (a.row.gold - b.row.gold) || (a.rank - b.rank));\n", to: '' },
  { test: 'T9', file: NEXT, from: "const SHELF = Object.freeze([weaponRows, perkRows, roomRows, deedRows, chestRows,", to: "const SHELF = Object.freeze([weaponRows, perkRows, roomRows, chestRows," },
  { test: 'T12c', file: NEXT, from: "fitsLevel(ITEMS[id], level)) && !c.ids.some((id) => inBag(o, id)));", to: "fitsLevel(ITEMS[id], level)));" },
  { test: 'T9', file: NEXT, from: "if (!c || !c.canBuild || !holds(c.items, o.bag, o.bank)) return [];", to: 'if (!c) return [];' },
  { test: 'T9', file: NEXT, from: "refill: h && h.ended && h.endReason === 'stamina' ? huntBlockOf(cs) : null,", to: 'refill: huntBlockOf(cs),' },
  /* GOLD WALKS THE BANDS (designer 2026-12-11, lane/gold-economy): small change, the Saving for row, the late shelf and its gates */
  { test: 'T13', file: NEXT, from: "const covered = big.concat(all.filter((r) => !big.includes(r)));", to: 'const covered = all;' },
  { test: 'T13', file: NEXT, from: "const front = c.find((x) => x.gold <= o.purse && worthIt(o.purse)(x)) || ", to: 'const front = ' },
  { test: 'T13', file: NEXT, from: "  return [ready(buy), next || hall || save, block].filter(Boolean);", to: '  return [ready(buy), next || hall, block].filter(Boolean);' },
  /* T14 idle gold names the hall (newcomer audit v0.3.10): small-change gear holds the line again, the deed left to the shelf, an uncovered deed named, no Shop row */
  { test: 'T14', file: NEXT, from: "  const small = (r) => !!deed && !worthIt(o.purse)(r);", to: '  const small = () => false;' },
  { test: 'T14', file: NEXT, from: "  if (deed) return deed;\n", to: '' },
  { test: 'T14', file: NEXT, from: "deedRows(o).filter((r) => !r.waits)).filter((r) => r.gold <= o.purse);", to: 'deedRows(o).filter((r) => !r.waits));' },
  { test: 'T14', file: NEXT, from: "  return [ready(buy), next || hall || save, block].filter(Boolean);", to: '  return [ready(buy), next || save, block].filter(Boolean);' },
  /* the look holds the line over the next weapon; a piece on its way in a hunt is named again */
  { test: 'T13', file: NEXT, from: 'goal ? LOOKS.includes(goal.kind) : ', to: 'goal ? false : ' },
  { test: 'T13', file: NEXT, from: ' && glowRows(shelf).length > 0;', to: ' && false;' },
  { test: 'T12d', file: NEXT, from: 'p.gains.filter((g) => g.perk).concat(p.gains.filter((g) => !g.perk))', to: 'p.gains' },
  { test: 'T13', file: NEXT, from: "else eq[p.slot] = p.item;", to: ';' },
  { test: 'T13', file: NEXT, from: "Number.isSafeInteger(r.offer.gold) && keyed ?", to: 'Number.isSafeInteger(r.offer.gold) ?' },
  { test: 'T13', file: NEXT, from: "w && w.open && w.next", to: 'w && w.next' },
  { test: 'T13', file: NEXT, from: "glow: weaponGlowOf(cs),", to: 'glow: null,' },
  { test: 'T13', file: NEXT, from: "ringRows, glowRows, workRows, refillRows]", to: 'refillRows]' },
  { test: 'T9', file: NEXT, from: "opens.length ? t('summary.buy_deed_words', { rooms: listWords(opens) }) : '',", to: "''," },
  { test: 'T9', file: 'src/shell/goto.js', from: "  if (place.kind === 'storage') return { win: 'storage', tab: null, find: null };\n", to: '' },
  /* T7 the end card's junk sale: none of it, the House's needs swept, a planned Deposit sold too, a mixed sale called junk, a key swept, nothing fresh */
  { test: 'T7', file: TOWN, from: "const junk = new Set(rules ? lootToSell(bag, (o && o.needs) || null).filter((id) => !rules.loot[id] && !isStartKit(id)) : []);", to: 'const junk = new Set();' },
  { test: 'T7', file: TOWN, from: "lootToSell(bag, (o && o.needs) || null)", to: 'lootToSell(bag, null)' },
  { test: 'T7', file: TOWN, from: ".filter((id) => !rules.loot[id] && !isStartKit(id))", to: ".filter((id) => !isStartKit(id))" },
  { test: 'T7', file: TOWN, from: "lines.every((l) => kindOf(l.item) === 'junk')", to: 'true' },
  { test: 'T7', file: TOWN, from: "fresh: lines.filter((l) => !marked.has(l.item)).map((l) => l.item) });", to: 'fresh: [] });' },
  { test: 'T7', file: 'src/shell/bag-model.js', from: "  if (it.opens) return 'other';\n", to: '' },
  /* T8 Always sell these: still offered once the server's plan says Sell, a long list in one press, the kit offered, the wrong plan sent, a refusal lost */
  { test: 'T8', file: TOWN, from: "filter((id) => rules.loot[id] !== 'sell' && !isStartKit(id))", to: "filter((id) => !isStartKit(id))" },
  { test: 'T8', file: TOWN, from: "items: want.slice(0, ALWAYS_PER_PRESS) });", to: 'items: want });' },
  { test: 'T8', file: TOWN, from: "filter((id) => rules.loot[id] !== 'sell' && !isStartKit(id))", to: "filter((id) => rules.loot[id] !== 'sell')" },
  { test: 'T8', file: TOWN, from: "cs.setLootRule(id, 'sell')", to: "cs.setLootRule(id, 'keep')" },
  { test: 'T8', file: TOWN, from: "  const no = answers.find((r) => !(r && r.ok));", to: '  const no = null;' },
  /* T1 a Blessing's one line: gone, or the lowest tier's cut said as the whole */
  { test: 'T1', file: TOWN, from: "const does = Number.isSafeInteger(top) && top > 0 ? t('summary.bless_does', { pct: Math.round(top / 10) + '%' }) : '';", to: "const does = '';" },
  { test: 'T1', file: TOWN, from: "const top = b && b.tiers.length ? b.tiers[b.tiers.length - 1].permille : null;", to: 'const top = b && b.tiers.length ? b.tiers[0].permille : null;' },
  /* the full-game audit's A11 under designer ruling 2b: Next buy off the plan's weight rule (a better piece of a worn off weight sold), and nothing
     saying where the hero's own weight comes from */
  { test: 'T5', file: NEXT, from: "pieces: o.pieces || null,\n    prefer: o.prefer, chosen: o.chosen });", to: "pieces: o.pieces || null,\n    prefer: o.prefer });" },
  { test: 'T5', file: NEXT, from: " : findPiece(o) || findOffhand(o))", to: " : findOffhand(o))" },
  { test: 'T5', file: NEXT, from: " : findPiece(o) || findOffhand(o))", to: " : findPiece(o))" },
  { test: 'T5', file: NEXT, from: "(it.tier || 1) > (worn.tier || 1) && ", to: '' },
  { test: 'T9', file: NEXT, from: "  const buy = covered.find((r) => !r.waits && r.kind !== 'refill')", to: "  const buy = findPiece(o) || covered.find((r) => !r.waits && r.kind !== 'refill')" },
  { test: 'T9', file: NEXT, from: "!r.waits && r.kind !== 'refill') || covered.find((r) => r.waits)", to: "!r.waits && r.kind !== 'refill')" },
  { test: 'T9', file: NEXT, from: "!r.waits && r.kind !== 'refill')", to: "r.kind !== 'refill')" },
  { test: 'T9', file: NEXT, from: "!r.waits && r.kind !== 'refill')", to: "!r.waits)" },
  { test: 'T5', file: NEXT, from: 'const p = now.concat(later).find(', to: 'const p = later.concat(now).find(' },
  { test: 'T5', file: NEXT, from: "&& offWeight(ITEMS[eq[s]], o.chosen)) : []);", to: '&& false) : []);' },
  { test: 'T5', file: NEXT, from: '.concat((p.costs || []).slice(0, 1))', to: '' },
  { test: 'T5', file: NEXT, from: 'price.has(p.id) && fitsLevel(ITEMS[p.id], o.level)', to: 'price.has(p.id)' },
  { test: 'T5', file: NEXT, from: 'price.has(p.id) && fitsLevel(ITEMS[p.id], o.level)', to: 'price.has(p.id) && (p.replaces || fitsLevel(ITEMS[p.id], o.level))' },
  { test: 'T5', file: NEXT, from: 'pool.filter((id) => fitsLevel(ITEMS[id], level))', to: 'pool.filter(() => true)' },
  { test: 'T5', file: NEXT, from: '.concat(jewelSlots().filter((s) => !eq[s]))', to: '' },
  { test: 'T5', file: NEXT, from: 'const TIERS_BEHIND = 1;', to: 'const TIERS_BEHIND = 0;' },
  { test: 'T3', file: TOWN, from: "else if (did.has(step.id)) out.push(Object.assign(step, { done: true, title: did.get(step.id) || step.title, words: '' }));", to: '' },
  { test: 'T3', file: TOWN, from: "done: true, title: did.get(step.id) || step.title, words: ''", to: "done: true, words: ''" },
  { test: 'T9', file: NEXT, from: '  if (bag && bag.gold <= o.purse) return bag;\n', to: '' },
  { test: 'T4', file: TOWN, from: "lines.map((l) => l.item), 'deposit');", to: "lines.map((l) => l.item), 'withdraw');" },
  { test: 'T4', file: TOWN, from: "return Object.assign({ moved: r && r.ok ? r.count : 0 }, r", to: "return Object.assign({ moved: lines.length }, r" },
  /* T14 the covered House reads ready until bought (critic 2026-12-13 C1-F13) */
  { test: 'T14', file: NEXT, from: "  return [ready(buy), next || hall || save, block].filter(Boolean);", to: "  return [buy, next || hall || save, block].filter(Boolean);" },
  { test: 'T14', file: NEXT, from: "Object.assign({}, ready(h), { kind: 'hall' }", to: "Object.assign({}, h, { kind: 'hall' }" },
  /* T12 power first and never a piece the bag holds (critics 2026-12-13 C1-F7, C2-F19) */
  { test: 'T12', file: NEXT, from: "(Number(b.slot === 'weapon') - Number(a.slot === 'weapon')) || ", to: '' },
  { test: 'T12', file: NEXT, from: "ITEMS[x.id].slot === 'weapon' && !inBag(o, x.id));", to: "ITEMS[x.id].slot === 'weapon');" },
  /* T11 the Shop's goal line (12-targets 26.5 SG-1) */
  { test: 'T11', file: NEXT, from: "Object.assign({}, o, { refill: null, finds: false })", to: "Object.assign({}, o, { refill: null })" },
  { test: 'T11', file: NEXT, from: "Object.assign({}, o, { refill: null, finds: false })", to: "Object.assign({}, o, { finds: false })" },
  { test: 'T11', file: NEXT, from: ' && q.price <= o.purse', to: '' },
  { test: 'T11', file: NEXT, from: "q && q.available === true && ", to: 'q && ' },
  { test: 'T11', file: NEXT, from: '  return [ready(buy), next || hall || save, block].filter(Boolean);', to: '  return [ready(buy), next || hall || save].filter(Boolean);' },
  { test: 'T11', file: NEXT, from: '(o.finds === false ? null : findPiece(o) || findOffhand(o))', to: '(findPiece(o) || findOffhand(o))' },
];

/* ONE MODULE GRAPH A BATCH (lane/sweep-reds-1211): each mutant imports a planted copy of src and ES modules never unload, so the
   one-process loop held 145 copies and died at GitHub Node 20's 2,048 MB heap (full sweep 48671811780, client-guards-5, OOM at 57 s).
   tests/_mutant-batch.mjs judges MUTANT_PER a child. */
const MUTANT_PER = 10;
async function selftest() {
  const tmp = mkdtempSync(join(tmpdir(), 'hunt-summary-'));
  let n = 0;
  try {
    const whys = await judgeMutants(MUTANTS, async (m) => {
      const base = join(tmp, String(n++));
      const skip = new Set(['styles', 'vendor'].map((d) => join(ROOT, 'src', d)));
      mkdirSync(join(base, 'src'), { recursive: true });
      mkdirSync(join(base, 'tests/fixtures'), { recursive: true });
      cpSync(join(ROOT, 'src'), join(base, 'src'), { recursive: true, filter: (x) => !skip.has(x) });
      mkdirSync(join(base, 'src/styles')); cpSync(join(ROOT, 'src/styles/summary.css'), join(base, 'src/styles/summary.css'));   // R1 reads it
      const p = join(base, m.file);
      const src = readFileSync(p, 'utf8');
      if (!src.includes(m.from)) return 'anchor not found in ' + m.file + ': ' + m.from;
      writeFileSync(p, src.replace(m.from, m.to));
      const fails = await runTests(await load(base));
      rmSync(base, { recursive: true, force: true });
      return fails.some((f) => f.startsWith(m.test + ' ')) ? true : 'stayed green';
    }, { per: MUTANT_PER });
    let caught = 0;
    MUTANTS.forEach((m, i) => {
      if (whys[i] === true) { caught++; console.log('  caught  ' + m.test + '  (' + m.file + ')'); }
      else console.error('  MISSED: ' + m.test + ' (' + m.file + '): ' + whys[i]);
    });
    console.log('hunt-summary selftest: ' + caught + '/' + MUTANTS.length + ' planted defects caught');
    if (caught !== MUTANTS.length) process.exit(1);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv.includes('--selftest')) {
  if (!inMutantBatch()) {
    const clean = await runTests(await load(ROOT));
    if (clean.length) { console.error('hunt-summary selftest: the CLEAN arm is red\n  ' + clean.join('\n  ')); process.exit(1); }
  }
  await selftest();
} else {
  const fails = await runTests(await load(ROOT));
  if (fails.length) { console.error('hunt-summary: ' + fails.length + ' failing\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log('hunt-summary: explanation, dedupe, bounded history, hunt-again intent and once-only storage green');
}
