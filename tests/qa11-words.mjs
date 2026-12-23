#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/qa11-words.mjs — WHAT A SCREEN SAYS IS WHAT HAPPENS (QA pass 11 player B, the designer's findings; 12-targets sections 15 to 18).
//
//   node tests/qa11-words.mjs                          the rules
//   node tests/qa11-words.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | QA pass 11 words - the death cost, a far ground's gold, store prices, out of gold and the home's signs read as they happen
// ci-run: node tests/qa11-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/qa11-words.mjs --mutate
//
// mutant-anchors: src/shell/windows/company-pane.js src/shell/windows/hunts.js src/shell/hunt-list.js src/shell/hunt-go.js src/shell/room-death.js src/hunt-view/summary-model.js src/shell/after-hunt.js src/shell/needs-you/cannot-start.js src/world/home-scene.js src/data/world/house-layouts.js src/shell/windows/tally.js src/shell/windows/character/deaths.js src/shell/windows/hunt-summary.js src/shell/windows/training.js src/shell/hunt-report.js src/shell/back-in-town.js src/social/players-online.js src/app/slot-offer.js src/data/hunt-tutorial.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   QW-DIE    F1's sweep: a Bold ground in the hero's range names what a death takes, in the engine's own loss with the server's Blessing cut; Careful and Steady
//             name none; a boss room names it on Bold, and on a safe Risk where it falls back (BR-1), for this hero and each own hero beside it (the page half: confirm-press CP-ROOM)
//   QW-RISK   pass 12: under a ground's entry neither Careful's line nor Bold's says a pay the hero does not get
//   QW-GOLD   F2, pass 12: a ground so far above a hero that it loses gold says so, by that ground's own measured lines (tests/far-ground.mjs FG-6 plays them)
//   QW-TALLY  F3: every task a lone hero and a four can both take says both times, the four's never the longer, and no row says one time for all
//   QW-PRICE  F5: before Enter a store supply is priced by the ground's whole range, the server's rule; with no ground picked by its own row
//   QW-BROKE  F6: a reserve of 0 and an empty purse reads Out of gold on the end card, the return card and Needs you, with no reserve to lower
//   QW-HOME   F7: the home shows the deed's name on a signpost, the crates of each chest built and the dummy, only on the server's word
//   QW-UNIT   F8: a death's row says Level XP, its skills when it opens; the counter says heroes; one hero reads how the rest come; her tally is a town errand;
//             a descent's card says its rooms
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/qa11-words.mjs';

async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const HL = await imp('src/shell/hunt-list.js'), AR = await imp('src/core/action-rules.js'), { charXpForLevel } = await imp('src/core/xp.js');
  const rows = HL.huntRows(), row = (h) => rows.find((r) => r.hunt === h);
  const whole = (n) => n.toLocaleString('en-US');
  const cs = (o) => ({ read: (k) => o[k], record: { residue: {} }, serverNow: () => 0 });

  { // QW-DIE
    const xp = charXpForLevel(95) + 77, loss = AR.levelDeathLoss(xp), hold = row('krells_hold');
    const full = HL.boldDieWords(hold, 'bold', 95, 0, xp), half = HL.boldDieWords(hold, 'bold', 95, 500, xp);
    if (full !== 'Death: about −' + whole(loss) + ' Level XP + skill XP' || half !== 'Death: about −' + whole(loss - Math.floor(loss / 2)) + ' Level XP + skill XP (with Blessings)') fails.push('QW-DIE a Bold ground in range reads ' + JSON.stringify([full, half]));
    for (const risk of ['careful', 'steady', null]) if (HL.boldDieWords(hold, risk, 95, 0, xp) !== '') fails.push('QW-DIE ' + risk + ' names a death on a ground in range');
    if (HL.boldDieWords(hold, 'bold', 60, 0, xp) !== '' || !/\nDeath: about −/.test(HL.rangeWords(hold, 60, 0, 'bold', xp))) fails.push('QW-DIE under the entry the death is said ' + JSON.stringify(HL.boldDieWords(hold, 'bold', 60, 0, xp)) + ' beside rangeWords');
    /* THE DEAREST DEATH OF THE PARTY (2026-12-18: "about −22,421 (with Blessings)" over a recruit with none, who lost 44,848): the hero that would lose
       most is the line, by name; this hero's own line where it is the dearest, and alone. The page and Hunt again read the same */
    {
      const GA = await imp('src/shell/go-ask.js');
      const of = (name, slot, level, permille) => ({ ...cs({ level: { xp: charXpForLevel(level) + 5, level, into: 1, need: 9 }, name, danger: { risk: 'bold', held: {}, playing: null }, inventory: {},
        blessings: { held: [], permille, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 900, held: permille > 0 }] } }), slot });
      const lead = of('Wren', 0, 17, 500), osric = of('Osric', 1, 17, 0), maud = of('Maud', 2, 16, 0), xp17 = charXpForLevel(17) + 5, l17 = AR.levelDeathLoss(xp17);
      const want = 'Death, Osric: about −' + whole(l17) + ' Level XP + skill XP', own = 'Death: about −' + whole(l17 - Math.floor(l17 / 2)) + ' Level XP + skill XP (with Blessings)';
      const copper = row('coppercap_warrens'), glade = row('mosslight_glade'), others = GA.stakesOf([lead, osric, maud], lead);
      const under = HL.rangeWords(copper, 17, 500, 'bold', xp17, others).split('\n').pop(), inBand = HL.boldDieWords(glade, 'bold', 17, 500, xp17, others);
      const again = (GA.goAskOf(lead, 'coppercap_warrens', { heroes: [lead, osric, maud] }) || { words: '' }).words;
      if (under !== want || inBand !== want || !again.includes(want)) fails.push('QW-DIE a blessed leader with an unblessed recruit reads ' + JSON.stringify([under, inBand, again]) + ', want ' + want);
      const alone = HL.rangeWords(copper, 17, 500, 'bold', xp17, GA.stakesOf([lead], lead)).split('\n').pop(), cheap = HL.rangeWords(copper, 17, 500, 'bold', xp17, GA.stakesOf([of('Tilda', 3, 9, 0)], lead)).split('\n').pop();
      if (alone !== own || cheap !== own) fails.push('QW-DIE a hero whose own death is the dearest reads ' + JSON.stringify([alone, cheap]) + ', want ' + own);
      const page = readFileSync(join(base, 'src/shell/windows/hunts.js'), 'utf8');
      if ((page.match(/levelXpOf\(cs\), stakes[,) ]/g) || []).length !== 3) fails.push('QW-DIE the hunt page does not read the party\'s deaths');
    }
    const RD = await imp('src/shell/room-death.js');
    const hero = (level, held) => cs({ level: { xp: charXpForLevel(level) + 5, level, into: 1, need: 9 }, name: 'Fenn', blessings: { held: [], permille: held ? 500 : 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 900, held }] } });
    const said = RD.roomDeathLines({ character: hero(40, true), peers: () => [] }, null, 'bold');
    const l40 = AR.levelDeathLoss(charXpForLevel(40) + 5);
    if (said[0] !== 'Death: Possible' || said[1] !== 'Death: about −' + whole(l40 - Math.floor(l40 / 2)) + ' Level XP + skill XP (with Blessings)' || !/^Blessings: 1 \/ 1/.test(said[2])) fails.push('QW-DIE a boss room reads ' + JSON.stringify(said));
    if (!/^Blessings: None\. Next Blessing: 900 gp \(Shop › Services\)$/.test(RD.roomDeathLines({ character: hero(40, false), peers: () => [] }, null, 'bold')[2] || '')) fails.push('QW-DIE a boss room with no Blessing reads ' + JSON.stringify(RD.roomDeathLines({ character: hero(40, false), peers: () => [] }, null, 'bold')));
    /* BR-1: a boss room on a safe Risk says where its party falls back, the stance's own line and the holding tank's, and no death; under another account's leader it says the one Risk that kills */
    const safe = ['careful', 'steady'].map((r) => RD.roomDeathLines({ character: hero(40, true), peers: () => [] }, null, r).join('|'));
    if (safe.join(' / ') !== 'Retreat: Below 45% Health (Tank 31%) / Retreat: Below 25% Health (Tank 17%)') fails.push('QW-DIE a boss room on Careful and Steady reads ' + safe.join(' / '));
    if (RD.roomDeathLines({ character: hero(40, true), peers: () => [] }, { id: 'p', isLeader: false }, null).join('|') !== 'Death: Bold Only') fails.push('QW-DIE a room another account leads reads ' + JSON.stringify(RD.roomDeathLines({ character: hero(40, true), peers: () => [] }, { id: 'p', isLeader: false }, null)));
  }

  { // QW-CHAT a chat line sent too fast says it is messages; every other chat refusal keeps its own words
    const IW = await imp('src/shell/intent-words.js'), send = readFileSync(join(base, 'src/shell/windows/chat.js'), 'utf8');
    const said = ['rate_limited', 'http_429'].map((c) => IW.refusalWords(c, 'chat'));
    if (said.join('|') !== 'Too many messages at once. Try again in a moment.|Too many messages at once. Try again in a moment.' || IW.refusalWords('too_many_links', 'chat') !== IW.refusalWords('too_many_links') || !send.includes("refusalWords(r.error, 'chat')"))
      fails.push('QW-CHAT the chat rate limit reads ' + JSON.stringify(said));
  }
  { // QW-CHAT an empty channel names itself (owner 2026-12-22: "No party messages yet."): the party, Global and clan tabs each say their own line
    const { t } = await imp('src/data/player-text.js'), chat = readFileSync(join(base, 'src/shell/windows/chat.js'), 'utf8');
    const said = ['social.no_party_messages', 'social.no_global_messages', 'social.no_clan_messages'].map((k) => t(k));
    if (said.join('|') !== 'No party messages yet.|No Global messages yet.|No clan messages yet.' || !/t\(NONE_YET\[tab\] \|\| 'social\.no_messages_yet'\)/.test(chat)
      || !chat.includes("party: 'social.no_party_messages'")) fails.push('QW-CHAT an empty channel reads ' + JSON.stringify(said));
    /* the bag's count reads count first: "14 / 100 Slots" */
    if (t('satchel.of_spaces', { used: '14', cap: '100' }) !== '14 / 100 Slots') fails.push('QW-CHAT the bag\'s slots read ' + t('satchel.of_spaces', { used: '14', cap: '100' }));
  }

  { // QW-GOLD
    const at = (hunt, under, risk) => (HL.rangeWords(row(hunt), row(hunt).band[0] - under, 0, risk) || '').split('\n')[1];
    const NEAR = 'Fewer kills, better loot', LOW = 'Few kills, little XP or gold', CAN = 'Few kills, can lose gold', LOSES = 'Few kills, loses gold';
    const want = [['krells_hold', 'steady', [[9, NEAR], [10, CAN], [24, CAN], [25, LOSES], [80, LOSES]]], ['krells_hold', 'careful', [[9, NEAR], [10, CAN], [34, CAN], [35, LOSES]]],
      ['krells_hold', 'bold', [[80, 'Much higher risk, better loot']]], ['muster_barrows', 'steady', [[25, CAN], [29, CAN], [30, LOSES]]], ['muster_barrows', 'careful', [[10, CAN], [54, CAN]]],
      ['hasks_ford', 'careful', [[10, LOW], [11, CAN], [44, CAN]]], ['hasks_ford', 'steady', [[22, CAN], [23, LOSES]]], ['the_slake', 'careful', [[10, CAN], [29, CAN], [30, LOSES]]],
      ['mosslight_glade', 'steady', [[9, NEAR], [11, CAN], [15, CAN]]], ['mosslight_glade', 'careful', [[12, LOW], [13, CAN]]], ['pyre_field', 'steady', [[19, CAN], [20, LOSES]]], ['pyre_field', 'careful', [[29, CAN], [30, LOSES]]], ['coppercap_warrens', 'careful', [[26, CAN], [27, LOSES]]],
      ['the_icehouse', 'steady', [[9, NEAR], [15, CAN], [16, LOSES]]], ['the_icehouse', 'careful', [[10, CAN], [44, CAN]]], ['ash_gardens', 'steady', [[15, CAN], [16, LOSES]]], ['ash_gardens', 'careful', [[10, CAN], [34, CAN], [35, LOSES]]]];
    for (const [hunt, risk, list] of want) for (const [under, words] of list) if (at(hunt, under, risk) !== words) fails.push('QW-GOLD ' + under + ' Levels under ' + hunt + ' on ' + risk + ' reads ' + JSON.stringify(at(hunt, under, risk)));
    /* every ground a hero can stand 10 Levels under has its own lines, and one with none promises no pay */
    for (const r of rows) if (r.band[0] > 10 && !HL.LOSES_GOLD_UNDER[r.hunt]) fails.push('QW-GOLD ' + r.hunt + ' has no measured lines');
    if (HL.aboveWords({ hunt: 'unmeasured', band: [60] }, 40, 'careful') !== CAN) fails.push('QW-GOLD an unmeasured ground promises ' + HL.aboveWords({ hunt: 'unmeasured', band: [60] }, 40, 'careful'));
  }

  { // QW-RISK: under the entry no Risk's line promises pay (Careful out-earned Steady there, Bold dies); at the entry it does
    const PANE = await imp('src/shell/windows/company-pane.js');
    const el = (a = {}) => ({ a, textContent: '', hidden: false, disabled: false, getAttribute(k) { return k in this.a ? this.a[k] : null; }, setAttribute(k, v) { this.a[k] = String(v); }, hasAttribute(k) { return k in this.a; }, removeAttribute(k) { delete this.a[k]; } });
    const line = (risk, level) => {
      const small = [el(), el()], press = Object.assign(el({ 'data-risk': risk }), { querySelectorAll: () => small });
      const box = Object.assign(el(), { querySelectorAll: () => [press], querySelector: (q) => (/note|depth|gold|die/.test(q) ? el() : null) });
      PANE.patchStance({ querySelector: () => box }, { character: cs({ danger: { risk, held: {}, playing: null }, gold_estimate: level === null ? undefined : { level, grounds: {} } }) }, { hunt: 'muster_barrows', pending: false, follower: false });
      return small.map((e) => e.textContent).join(' · ');
    };
    const reads = [['careful', 54, 'No Death · Retreats'], ['careful', 55, 'No Death · Shallow'], ['bold', 30, 'Death Risk · Rares +25%'], ['bold', 60, 'Death Risk · Rares +25%'],
      ['steady', 30, 'No Death · Safe Depth'], ['steady', 60, 'No Death · Deeper'], ['careful', null, 'No Death · Shallow']];
    for (const [risk, level, want] of reads) if (line(risk, level) !== want) fails.push('QW-RISK ' + risk + ' at Level ' + level + ' reads ' + JSON.stringify(line(risk, level)));
  }

  { // QW-TALLY
    const { TALLY_TASKS } = await imp('src/data/tally-tasks.js'), TW = await imp('src/shell/windows/tally.js'), { HUNT_INDEX } = await imp('src/data/hunts.js');
    for (const t of TALLY_TASKS) {
      const words = TW.rowLevelParts({ task: t.id, bandMin: HUNT_INDEX[t.hunt].band[0] }).join(' · ');
      /* the Mill Cellar ends at Level 5, before the party comes: one time is its whole story */
      if (t.hunt === 'mill_cellar') { if (!/, about 3m$/.test(words)) fails.push('QW-TALLY ' + t.id + ' reads ' + JSON.stringify(words)); continue; }
      /* the daily board's tasks are counted for a four alone (owner 2026-12-12: nothing is tuned on a lone hero): a party reads its time, a hero alone its Level */
      if (t.daily) {
        const party = TW.rowLevelParts({ task: t.id, bandMin: HUNT_INDEX[t.hunt].band[0] }, { party: true }).join(' · ');
        if (t.soloPm !== null || !(t.fourPm > 0 && t.fourPm <= 1000) || !/^Level \d+$/.test(words) || !/^Level \d+, about (?:\d+h(?: \d+m)?|\d+m)$/.test(party)) fails.push('QW-TALLY ' + t.id + ' reads ' + JSON.stringify([t.soloPm, t.fourPm, words, party]));
        continue;
      }
      if (!(Array.isArray(t.soloPm) && t.soloPm.length === 2 && t.soloPm[0] < t.soloPm[1] && t.fourPm > 0 && t.fourPm <= t.soloPm[0])) fails.push('QW-TALLY ' + t.id + ' holds no two times: ' + JSON.stringify([t.soloPm, t.fourPm]));
      /* one time a row, the one for how the hero plays now (Tyler 2026-12-19) */
      const four = TW.rowLevelParts({ task: t.id, bandMin: HUNT_INDEX[t.hunt].band[0] }, { party: true }).join(' · ');
      if (!/^Level \d+, about (?:\d+h(?: \d+m)?|\d+m)$/.test(words) || !/^Level \d+, about (?:\d+h(?: \d+m)?|\d+m)$/.test(four)) fails.push('QW-TALLY ' + t.id + ' reads ' + JSON.stringify([words, four]));
    }
    const wolves = TW.rowLevelParts({ task: 'thicket_gray_wolves', bandMin: 5 }).join(' · ');
    if (wolves !== 'Level 5, about 45m') fails.push('QW-TALLY the Gray Wolves read ' + JSON.stringify(wolves));
    /* TL-2 (12-targets 22): a task past the rats is an evening's goal for a four and at most 2.5 h alone, whichever way it fights; her gold is the task's hours of wage, so a
       count never moves it. tests/tally-hours.mjs plays the hours */
    const tl1 = Object.fromEntries(TALLY_TASKS.map((t) => [t.id, t])), counts = [tl1.thicket_gray_wolves.count, tl1.wickstead_turncoats.count, tl1.glade_poachers.count];
    if (counts.join() !== '20,12,24') fails.push('QW-TALLY the three counts read ' + counts);
    const gold = [tl1.thicket_gray_wolves.gold, tl1.wickstead_turncoats.gold, tl1.glade_poachers.gold];
    if (gold.join() !== '3800,4700,4900') fails.push('QW-TALLY her gold moved with the counts: ' + gold);
    for (const t of TALLY_TASKS.filter((x) => x.soloPm)) if (t.soloPm[1] > 2500 || t.fourPm > 1000) fails.push('QW-TALLY ' + t.id + ' takes ' + t.soloPm[1] / 1000 + ' h alone, ' + t.fourPm / 1000 + ' h in a four');
  }

  { // QW-PRICE
    const HG = await imp('src/shell/hunt-go.js'), SB = await imp('src/data/supply-basics.js'), W = await imp('src/core/wage.js'), { DANGER_GROUNDS, DANGER } = await imp('src/data/danger.js');
    const store = [{ id: 'salted_shrimp', kind: 'heal', partner: 'cooked_shrimp', heals: 72, mana: 0, price: 4 }];
    const slot = { slot: 0, action: { type: 'consume', id: 'salted_shrimp' }, conditions: [], join: 'and', usable: true };
    const food = (o, hunt) => (HG.beforeLines(cs(Object.assign({ hunt_settings: { preset: 0, presets: [], slots: [slot], store }, state: { gold: 5000 }, inventory: {}, equipment: { weapon: 'practice_sword' } }, o)), { hunt }) || []).find((l) => l.id === 'food') || {};
    const g = DANGER_GROUNDS.krells_hold, use = (step) => SB.storeUsePrice('salted_shrimp', W.depthStep('krells_hold', step));
    const open = food({ danger: { risk: 'steady', held: {}, playing: null } }, 'krells_hold').text;
    if (!(use(g.topStep) > use(g.floorStep)) || open !== 'Food: Salted Shrimp (' + use(g.floorStep) + ' to ' + use(g.topStep) + ' gp)') fails.push('QW-PRICE a ground not yet held prices the food ' + JSON.stringify(open));
    const deep = food({ danger: { risk: 'steady', held: { krells_hold: g.topStep }, playing: null } }, 'krells_hold').text, from = use(g.topStep - DANGER.startMargin);
    if (deep !== 'Food: Salted Shrimp (' + (from < use(g.topStep) ? from + ' to ' : '') + use(g.topStep) + ' gp)') fails.push('QW-PRICE a ground held at its top prices the food ' + JSON.stringify(deep));
    if (food({}, null).text !== 'Food: Salted Shrimp (4 gp)') fails.push('QW-PRICE with no ground picked the food reads ' + JSON.stringify(food({}, null).text));
  }

  { // QW-BROKE
    const MD = await imp('src/hunt-view/summary-model.js'), AH = await imp('src/shell/after-hunt.js'), NY = (await imp('src/shell/needs-you/cannot-start.js')).default;
    const s = { reason: 'gold_out', gold: 400, lootValue: 100, balance: -700 };
    const at = (floor) => MD.reasonWords(s, 'Wren', null, floor);
    if (at(0) !== 'You ran out of gold. Supplies cost 1,200 gp and the hunt earned 400 gp in coins.' || MD.goldOutWords({}, 0) !== 'You ran out of gold, so you stopped buying supplies.') fails.push('QW-BROKE a reserve of 0 reads ' + JSON.stringify([at(0), MD.goldOutWords({}, 0)]));
    if (!/^You're down to the 300 gp you wanted to keep\./.test(at(300)) || MD.goldOutWords({}, null) !== 'Down to the gold you wanted to keep') fails.push('QW-BROKE a reserve of 300 reads ' + JSON.stringify([at(300), MD.goldOutWords({}, null)]));
    const ended = { ended: true, endedAtMs: 0, endReason: 'gold_out', huntId: 'meadowbrook_thicket', sessionId: 'x' };
    const tip = (floor) => (AH.afterHuntOf({ active_kind: 'idle' }, Object.assign({}, ended, { goldFloor: floor }), 3600000, null, true) || {}).next;
    if (tip(0) !== 'away.next_gold_gone' || tip(300) !== 'away.next_gold' || tip(null) !== 'away.next_gold') fails.push('QW-BROKE the tip reads ' + JSON.stringify([tip(0), tip(300), tip(null)]));
    const card = AH.endCardAfter(cs({ state: { active_kind: 'idle' }, hunt: { session_id: '5d1c0f2e-0000-4000-8000-0000000000aa', hunt_id: 'meadowbrook_thicket', ended: true, hero: {}, session: { id: '5d1c0f2e-0000-4000-8000-0000000000aa', hunt: 'meadowbrook_thicket', end_reason: 'gold_out', preset: 0, phase: 'ended', entered_at: '1969-12-31T20:00:00Z', ended_at: '1969-12-31T23:59:00Z' } }, hunt_settings: { preset: 0, presets: [], slots: [], store: [], gold_floor: 0 } }), '5d1c0f2e-0000-4000-8000-0000000000aa');
    if (card !== 'Sell some loot, or pack your own supplies.') fails.push('QW-BROKE the end card\'s tip over a reserve of 0 reads ' + JSON.stringify(card));
    const RP = await imp('src/shell/hunt-report.js'), rep = { word: 'safe', low: null, close: 0, dry: [], ranOut: 'gold_out', deaths: [], rules: [], depth: null };
    const ran = (floor) => RP.riskLines(rep, null, { floor }).map((l) => l.text).find((x) => /^The hunt ended/.test(x));
    if (ran(0) !== 'The hunt ended when you ran out of gold' || ran(300) !== 'The hunt ended when you were down to the gold you wanted to keep') fails.push('QW-BROKE the report reads ' + JSON.stringify([ran(0), ran(300)]));
    const sid = '5d1c0f2e-0000-4000-8000-0000000000aa';
    const hero = (floor) => cs({ name: 'Wren', hunt: { session_id: sid, hunt_id: 'meadowbrook_thicket', ended: true, hero: {}, session: { id: sid, hunt: 'meadowbrook_thicket', end_reason: 'gold_out', preset: 0, phase: 'ended' } }, hunt_settings: { preset: 0, presets: [], slots: [], store: [], gold_floor: floor } });
    const need = (floor) => (NY.rowOf({ peers: () => [hero(floor)], plan: null }) || {}).text;
    if (need(0) !== 'Wren ran out of gold.' || !/^Wren won't spend the 300 gp you wanted to keep\.$/.test(need(300))) fails.push('QW-BROKE Needs you reads ' + JSON.stringify([need(0), need(300)]));
  }

  { // QW-HOME
    const HS = await imp('src/world/home-scene.js'), HX = await imp('src/session/home-sections.js'), TR = await imp('src/session/training-sections.js'), { PROPERTY_TIERS } = await imp('src/data/homestead-tiers.js'), HY = await imp('src/data/world/house-layouts.js');
    const chest = (id, built) => ({ chest: id, name: id, stacks: 20, tier: 0, built, gold: 100, items: {} });
    const own = (tier, chests, dummy) => cs({ home: { tier, tiers: [], rooms: [] }, depot: { used: 1, cap: 40, chests: chests.map((b, i) => chest('c' + i, b)), next: null }, training: { skills: ['melee'], quotes: [], dummy: { needs: null, has_home: true, owned: dummy, ladder: [1], next_price: 1, busy: null } } });
    const draw = (c) => { const e = HS.homeEnv(HX.homeOf(c), HX.chestsOf(c), TR.trainingOf(c)); return HS.furnish('home_cottage', e.rooms, null, e.roomName).concat(HS.boughtProps('home_cottage', e.bought)); };
    const is = (p, id, ref) => p.id === id && p.ref && (p.ref.room === ref || p.ref.sign === ref);
    const plate = (p) => (p.find((x) => is(x, 'signpost', 'deed')) || {}).plate;
    const camp = draw(own(0, [false, false], [])), deed = draw(own(1, [true, false], ['melee'])), none = HS.boughtProps('home_cottage', HS.homeEnv(null, null, null).bought);
    if (!plate(camp) || plate(camp).text !== "Cottage" || PROPERTY_TIERS[0].name !== "Cottage") fails.push('QW-HOME the first rung\'s sign reads ' + JSON.stringify(plate(camp)));
    if (!plate(deed) || plate(deed).text !== PROPERTY_TIERS[1].name) fails.push('QW-HOME a deed\'s sign reads ' + JSON.stringify(plate(deed)));
    const n = (p, id, ref) => p.filter((x) => is(x, id, ref)).length;
    if (n(camp, 'crates', 'chest') !== 0 || n(camp, 'dummy', 'dummy') !== 0 || n(deed, 'crates', 'chest') !== 1 || n(deed, 'dummy', 'dummy') !== 1) fails.push('QW-HOME the crates and the dummy drawn: ' + JSON.stringify([n(camp, 'crates', 'chest'), n(camp, 'dummy', 'dummy'), n(deed, 'crates', 'chest'), n(deed, 'dummy', 'dummy')]));
    if (n(draw(own(3, [true, true, true, true], [])), 'crates', 'chest') !== 4) fails.push('QW-HOME four chests built draw ' + n(draw(own(3, [true, true, true, true], [])), 'crates', 'chest'));
    if (plate(none) || n(none, 'crates', 'chest') || n(none, 'dummy', 'dummy')) fails.push('QW-HOME a home the server has not said draws what it holds');
    if (HY.roomWindowOf('deed') !== 'house' || HY.roomWindowOf('chest') !== 'storage' || HY.roomWindowOf('dummy') !== 'training') fails.push('QW-HOME a tap opens ' + [HY.roomWindowOf('deed'), HY.roomWindowOf('chest'), HY.roomWindowOf('dummy')]);
  }

  { // QW-UNIT
    const DT = await imp('src/shell/windows/character/deaths.js');
    const lost = [{ xp: 281201, xpLost: { level: 270536, melee: 10665 } }, { xp: 40, xpLost: { melee: 40 } }, { xp: 0, xpLost: {} }, { xp: null, xpLost: {} }].map(DT.lostWords);
    if (lost.join(' | ') !== '270,536 Level XP + skill XP lost | 40 skill XP lost | No XP lost | ') fails.push('QW-UNIT the Deaths rows read ' + JSON.stringify(lost));
    /* the pre-launch copy list (audit 2026-12-18): a hero's weapon by the word it was picked under, and one rule for a name */
    const clubWhy = (await imp('src/shell/windows/character/outfit-looks.js')).versionWhy('grave_warden', { id: 'melee_dps', weapon: 'hammer' });
    if (clubWhy !== "No Club version") fails.push('QW-UNIT a Club hero reads ' + JSON.stringify(clubWhy));
    const ON = await imp('src/social/players-online.js');
    /* the new UI's short count says nothing before the server's first answer (copy-tonight QA #11: "— online") */
    if (ON.onlineShort(null) !== '' || ON.onlineShort(214) !== '214 Players Online') fails.push('QW-UNIT the short counter reads ' + JSON.stringify([ON.onlineShort(null), ON.onlineShort(214)]));
    if (ON.onlineWords(1) !== '1 player online' || ON.onlineWords(4) !== '4 players online' || ON.onlineWords(null) !== '— players online') fails.push('QW-UNIT the counter reads ' + JSON.stringify([ON.onlineWords(1), ON.onlineWords(4), ON.onlineWords(null)]));
    /* the press's Level is the server's (the roster row's `recruits` offer, 1136-recruit-any-count.sql), never a copy in the client */
    const SO = await imp('src/app/slot-offer.js');
    const offer = (ready, n) => ({ ready, at: 5, level: 5, first: 0, slots: [1, 2, 3].slice(n - 1), sets: ['tank', 'healer', 'ranger'].slice(n - 1) });
    const line = (ready, ...levels) => SO.playLineOf(4, 4, levels.map((level, slot) => ({ slot, exists: true, level, recruits: ready === null ? null : offer(ready, levels.length) })));
    const lines = [line(false, 3), line(true, 5), line(true, 5, 5), line(null, 5, 5, 5, 5)];
    if (lines.join(' | ') !== 'Heroes: 1 of 4. You recruit more at Level 5. | Heroes: 1 of 4. Open Heroes in the game to recruit more. | Heroes: 2 of 4. Open Heroes in the game to recruit more. | ') fails.push('QW-UNIT the Characters line reads ' + JSON.stringify(lines));
    const { nextGoal } = await imp('src/data/hunt-tutorial.js');
    const goals = (huntId) => { const c = nextGoal({ charLevel: 12, role: 'melee_dps', skillLevel: 12, defenseXp: 999, land: null, inParty: true, gold: 0, roster: [], visited: new Set(), tally: { held: 0 }, huntId }); return c ? [c.text].concat(c.also || []).join(' | ') : ''; };
    if (!/Tamsin/.test(goals(null)) || /Tamsin/.test(goals('millrace_sewer'))) fails.push('QW-UNIT her tally is asked for ' + JSON.stringify([goals(null), goals('millrace_sewer')]));
    /* QA blind 12-11: the first deed is the House itself, so it is not bought "in the House" */
    const deedGoal = (name) => { const c = nextGoal({ charLevel: 12, role: 'melee_dps', skillLevel: 12, defenseXp: 999, land: null, inParty: true, gold: 9000, roster: [], visited: new Set(), huntId: 'x', home: { next: { name, gold: 100, items: [] } } }); return c ? [c.text].concat(c.also || []).join(' | ') : ''; };
    if (/the House in the House/.test(deedGoal('House')) || !/Buy the House/.test(deedGoal('House')) || !/Buy the Cellar in the House/.test(deedGoal('Cellar'))) fails.push('QW-UNIT the deed goal reads ' + JSON.stringify([deedGoal('House'), deedGoal('Cellar')]));
    const TN = await imp('src/shell/windows/training.js');
    const fig = [TN.gearPriceWords(250000, 189000), TN.gearPriceWords(250000, 250000), TN.gearPriceWords(250000, null)];
    if (fig.join(' | ') !== '250,000 gp, need 61,000 more | 250,000 gp | 250,000 gp') fails.push('QW-UNIT a training item reads ' + JSON.stringify(fig));
    const HX = await imp('src/shell/windows/hunt-summary.js'), SM = await imp('src/hunt-view/summary-model.js');
    const held = { rat_tail: 2345, bones: 10, silk_thread: 5 }, sales = [];
    const sell = async (lines) => { let paid = 0; sales.push(lines.map((l) => l.item + ':' + l.qty).join(',')); for (const l of lines) { held[l.item] -= l.qty; paid += l.qty; } return { ok: true, paid }; };
    const left = () => ['rat_tail', 'silk_thread'].filter((i) => held[i] > 0).map((item) => ({ item, qty: Math.min(1000, held[item]) }));
    const BT = await imp('src/shell/back-in-town.js');
    const sale = BT.townSteps({ bag: [{ id: 'rat_tail', qty: 2345 }], rules: { loot: {}, locked: new Set() }, bids: new Map([['rat_tail', 2]]) }).steps.find((x) => x.id === 'sell');
    if (!sale || sale.title !== 'Sell junk for 4,690 gp') fails.push('QW-UNIT a stack of 2,345 is offered as ' + JSON.stringify(sale && sale.title));
    const r = await HX.sellOut(sell, left, [{ item: 'rat_tail', qty: 1000 }]);
    if (sales.join(' / ') !== 'rat_tail:1000 / rat_tail:1000 / rat_tail:345' || r.paid !== 2345 || held.silk_thread !== 5) fails.push('QW-UNIT one press of Sell junk sold ' + JSON.stringify([sales, r]));
    let n = 0;
    const stop = await HX.sellOut(async () => (n++ ? { ok: false, error: 'network' } : { ok: true, paid: 7 }), () => [{ item: 'rat_tail', qty: 1 }], [{ item: 'rat_tail', qty: 1 }]);
    if (n !== 2 || !stop.ok || stop.paid !== 7) fails.push('QW-UNIT a sale refused midway answers ' + JSON.stringify([n, stop]));
    const cat = { last: { session: 'abc', start: 1, top: 7 } };
    const rooms = [SM.roomsCleared(cat, { id: 'ABC', hunt: 'unmarked_bone_wing' }), SM.roomsCleared(cat, { id: 'zzz', hunt: 'unmarked_bone_wing' }), SM.roomsCleared(cat, { id: 'ABC', hunt: 'millrace_sewer' }), SM.roomsCleared(null, { id: 'ABC', hunt: 'unmarked_bone_wing' })];
    if (rooms.join(' | ') !== 'Rooms cleared: 1 to 7 |  |  | ') fails.push('QW-UNIT a descent\'s rooms read ' + JSON.stringify(rooms));
  }
  return fails;
}

const MUTANTS = [
  ['Bold promises a pay it does not bring (QW-RISK)', 'src/data/text/hunts.js', "stance_line_bold: 'Death Risk · Rares +25%'", "stance_line_bold: 'Death Risk · High Pay'"],
  ['QW-UNIT the House is bought in the House', 'src/data/hunt-tutorial.js', "t(deed.name === say('House') ? 'coach.goal_house' : 'coach.goal_deed'", "t('coach.goal_deed'"],
  ['QW-DIE a Bold ground in range names no death', 'src/shell/hunt-list.js', "  return r && risk === 'bold' && Number.isInteger(level) && level >= r.band[0] ?", "  return false ?"],
  ['QW-DIE a Steady ground names a death', 'src/shell/hunt-list.js', "r && risk === 'bold' && Number.isInteger(level) && level >= r.band[0] ?", "r && Number.isInteger(level) && level >= r.band[0] ?"],
  ['QW-DIE a Bold ground says it twice under the entry', 'src/shell/hunt-list.js', "Number.isInteger(level) && level >= r.band[0] ? worstDieWords", "Number.isInteger(level) ? worstDieWords"],
  ['QW-DIE the page quotes the leader\'s blessed death for the party', 'src/shell/hunt-list.js', "  return worst ? seatDieWords(", "  return false ? seatDieWords("],
  ['QW-CHAT a chat line sent too fast is a change', 'src/shell/windows/chat.js', "refusalWords(r.error, 'chat')", 'refusalWords(r.error)'],
  ['QW-CHAT the party tab says "No messages yet"', 'src/shell/windows/chat.js', "t(NONE_YET[tab] || 'social.no_messages_yet')", "t('social.no_messages_yet')"],
  ['QW-DIE the hunt page forgets the party', 'src/shell/windows/hunts.js', "levelXpOf(cs), stakes });", "levelXpOf(cs), stakes: [] });"],
  ['QW-DIE Hunt again forgets the party', 'src/shell/go-ask.js', "lv.xp : null, stakesOf(how.heroes, cs));", "lv.xp : null);"],
  ['QW-DIE a boss room forgets its Blessings', 'src/shell/room-death.js', "  if (said) out.push(said);\n", ''],
  ["QW-DIE the tank's own line is the party's", 'src/shell/room-death.js', 'RISKS[risk].fallPm * HOLDER.linePm / 10000', 'RISKS[risk].fallPm / 10'],
  ['QW-GOLD a far Steady ground hides its loss', 'src/shell/hunt-list.js', "sure && gap >= sure ? 'hunts.far_loses_gold' :", "false ? 'hunts.far_loses_gold' :"],
  ['QW-GOLD a far Careful ground hides its risk', 'src/shell/hunt-list.js', "may && (risk === 'steady' || gap >= may)", "may && risk === 'steady'"],
  ['QW-GOLD one rule for every ground', 'src/shell/hunt-list.js', 'LOSES_GOLD_UNDER[r.hunt] || [0, 0, 1]', '[20, 60, 20]'],
  ['QW-GOLD an unmeasured ground promises pay', 'src/shell/hunt-list.js', '|| [0, 0, 1]', '|| [0, 0, 0]'],
  ['QW-RISK a Risk promises pay under the entry', 'src/shell/windows/company-pane.js', "lv < DANGER_GROUNDS[o.hunt].entryLevel", 'false'],
  ['QW-RISK no Risk ever says its pay', 'src/shell/windows/company-pane.js', "lv < DANGER_GROUNDS[o.hunt].entryLevel", 'true'],
  ['QW-TALLY a day of wolves for a lone hero', 'src/data/tally-tasks.js', "label: 'Gray Wolves', count: 20, hoursPm: 800, party: false, soloPm: [500, 1000]", "label: 'Gray Wolves', count: 200, hoursPm: 800, party: false, soloPm: [6000, 7000]"],
  ['QW-TALLY a daily task takes a four half its day', 'src/data/tally-tasks.js', "label: 'Orchard Boars', count: 8, party: false, turns: true, daily: true, soloPm: null,", "label: 'Orchard Boars', count: 80, party: false, turns: true, daily: true, soloPm: null, fourPm: 5000,"],
  ['QW-TALLY her gold follows the count', 'src/data/tally-tasks.js', "gold: goldOf(r, hoursPm) }", "gold: Math.round(goldOf(r, hoursPm) * r.count / 60) }"],
  ['QW-TALLY one time for a lone hero and a four', 'src/shell/windows/tally.js', "const both = !!row && Array.isArray(row.soloPm) && row.fourPm > 0;", "const both = false;"],
  ['QW-PRICE the town price before Enter', 'src/shell/hunt-go.js', "supplyWords(onGround(s, cs, o && o.hunt), cs,", "supplyWords(s, cs,"],
  ['QW-PRICE the range starts at the opening step whatever is held', 'src/shell/hunt-go.js', "Math.max(open, held - DANGER.startMargin)", "open"],
  ['QW-BROKE a reserve of 0 is a reserve', 'src/hunt-view/summary-model.js', 'const gone = floor === 0;', 'const gone = false;'],
  ['QW-BROKE the tip lowers a reserve of 0', 'src/shell/after-hunt.js', "h.endReason === 'gold_out' && h.goldFloor === 0 ? 'away.next_gold_gone' : ", ''],
  ['QW-BROKE Needs you names a reserve of 0', 'src/shell/needs-you/cannot-start.js', "floor === 0 ? t('away.needs_gold_gone', { name }) : ", ''],
  ['QW-BROKE the report names a reserve of 0', 'src/shell/hunt-report.js', "r.ranOut === 'gold_out' && rates && rates.floor === 0 ?", 'false ?'],
  ['QW-HOME the deed has no sign', 'src/world/home-scene.js', "if (bought.deed) out.push(", "if (false) out.push("],
  ['QW-HOME an unbuilt chest stands', 'src/world/home-scene.js', "depot.chests.filter((c) => c.built).length", "depot.chests.length"],
  ['QW-HOME the dummy stands unbought', 'src/world/home-scene.js', "training.dummy && training.dummy.owned.length", "training.dummy"],
  ['QW-HOME a crate opens the House', 'src/data/world/house-layouts.js', "{ chest: 'storage', dummy", "{ dummy"],
  ['QW-UNIT the Deaths tab adds the skills up', 'src/shell/windows/character/deaths.js', "return level > 0 ? t('death.lost_level', { xp: deathXp(level, anySkill(r.xpLost)) }) :", "return"],
  ['QW-UNIT players read as a bare number', 'src/social/players-online.js', "t('hud.online_n', { count: n, n: whole(n) })", "whole(n) + ' online'"],
  ['QW-UNIT one hero reads a limit and no way on', 'src/app/slot-offer.js', "  if (offer && most > 1)", "  if (false)"],
  ['QW-UNIT her tally is asked for mid-hunt', 'src/data/hunt-tutorial.js', "facts.tally.held === 0 && facts.tally.capped !== true && !facts.huntId", "facts.tally.held === 0"],
  ['QW-UNIT the title says one sale only', 'src/shell/back-in-town.js', 'const pays = pressPays(bag, sale, terms), total = pays.gold;', 'const pays = { gold: sale.total, town: sale.town }, total = pays.gold;'],
  ['QW-UNIT one sale and the rest stays', 'src/shell/company-chores.js', 'lines = (leftOf() || []).filter((l) => named.has(l.item));', 'lines = [];'],
  ['QW-UNIT the press sells what it did not name', 'src/shell/company-chores.js', '(leftOf() || []).filter((l) => named.has(l.item))', '(leftOf() || [])'],
  ['QW-UNIT a short purse reads only the price', 'src/shell/windows/training.js', '(purse !== null && purse < price ?', '(false ?'],
  ['QW-UNIT another run\'s rooms on the card', 'src/hunt-view/summary-model.js', "cat.last.session === String(cur.id).toLowerCase() ?", "true ?"],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'the death cost, a far ground\'s gold, the Tally\'s hours, store prices, out of gold, the home\'s signs and the small words read as they happen',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
