#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/qa12-words.mjs — WHAT A SCREEN SAYS IS WHAT HAPPENS (QA pass 12 players A and B).
//
//   node tests/qa12-words.mjs                          the rules
//   node tests/qa12-words.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | QA pass 12 words - a death's one unit, the dummy's price once, carried up, rooms on the return card, System by time, party controls
// ci-run: node tests/qa12-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/qa12-words.mjs --mutate
//
// mutant-anchors: src/core/combat.js src/data/gear-steps.js src/hunt-view/ src/shell/hunt-report.js src/shell/needs-you/death.js src/shell/death-popup.js src/shell/windows/character/deaths.js src/shell/windows/house-dummy.js src/shell/windows/away.js src/social/chat-store.js src/shell/widgets/party-panel.js src/shell/menu-providers.js src/shell/windows/havora/works.js src/data/
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   QV-DEATH   B3: a death that took skill XP says "+ skill XP" on the Hunt summary, the Deaths tab's closed row and Needs you, and only that death does; what a
//              Blessing kept reads the same; the popup lists them
//   QV-DUMMY   B5: short of gold, the House's dummy says the next price once
//   QV-CARRY   B6: a fall in the Catacombs is one verb on every surface, the return card says the rooms its end card does, and a hero that stays in town is never "him"
//   QV-SYSTEM  B7: a System line pushed late stands at its own time, and an alert's at the server's clock
//   QV-PARTY   B4: the leader's menu removes another hero of its party and nobody else; Leave and Disband are off mid-hunt with their why
//   QV-WORKS   B2: a gift of more than half the purse asks, a smaller one does not (the presses: tests/confirm-press.mjs CP-GOLD)
//   QV-RATE    a number a tip writes out is the game's own: Critical Chance's 50% more damage, and a Tempering rank's Item Levels
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/qa12-words.mjs';
const U = (n) => '00000000-0000-4000-8000-00000000000' + n;

async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
  const cs = (o) => ({ slot: 0, read: (k) => o[k], record: { residue: {} }, serverNow: () => 0 });
  const PO = await imp('src/session/character-sections.js'), DE = await imp('src/shell/death-popup.js');

  { // QV-DEATH
    const HR = await imp('src/hunt-view/hunt-report.js'), RS = await imp('src/session/report-sections.js'), RP = await imp('src/shell/hunt-report.js');
    const DT = await imp('src/shell/windows/character/deaths.js'), ND = (await imp('src/shell/needs-you/death.js')).default;
    const rep = RS.reportFrom({ low: { pm: 63, by: 'rat', blow: 'basic', at: 1 }, close: 1 });
    const row = (o) => ({ id: 9, at: '2026-11-01T00:00:00Z', hunt: 'millrace_sewer', session: U(1), monster: 'rat_king', xp: 16349, xp_lost: { level: 15149, melee: 1200 }, saved: null, ...o });
    const both = row({}), bare = row({ xp: 15149, xp_lost: { level: 15149 } }), blest = row({ saved: { level: 300, melee: 20 }, blessings: 1 });
    const parsed = (r) => PO.deathLogOf(cs({ death_log: [r] }))[0];
    const summary = (r) => RP.riskLines(HR.reportFacts(rep, { deaths: [parsed(r)], enteredMs: 0 }), null).map((l) => l.text).filter((x) => /Death cost|Saved by Blessings/.test(x));
    is('QV-DEATH', summary(both), ['Death cost 15,149 Level XP + skill XP'], 'the Hunt Summary of a death that took Melee XP');
    is('QV-DEATH', summary(bare), ['Death cost 15,149 Level XP'], 'the Hunt Summary of a death that took Level XP alone');
    is('QV-DEATH', summary(blest), ['Death cost 15,149 Level XP + skill XP', 'Saved by Blessings: 300 Level XP + skill XP'], 'the Hunt Summary of a blessed death');
    is('QV-DEATH', [both, bare].map((r) => DT.lostWords(parsed(r))), ['15,149 Level XP + skill XP lost', '15,149 Level XP lost'], 'the Deaths tab, closed');
    const dead = (r) => ND.rowOf({ peers: () => [cs({ name: 'Rook', death_log: [r], blessings: { held: [], tiers: [{ tier: 1, permille: 320, price: 110, held: false }], permille: 0 },
      hunt: { ended: true, session: { id: U(1), hunt: 'millrace_sewer', end_reason: 'died', phase: 'ended', entered_at: '2026-11-01T00:00:00Z', ended_at: '2026-11-01T00:20:00Z' }, session_id: U(1), hunt_id: 'millrace_sewer' } })] });
    const need = [both, bare].map((r) => { const d = dead(r); return d ? d.text : null; });
    is('QV-DEATH', need, ['Rook died and lost 15,149 Level XP + skill XP. No Blessing was active.', 'Rook died and lost 15,149 Level XP. No Blessing was active.'], 'Needs you');
    is('QV-DEATH', DE.deathWords(cs({ name: 'Rook', death_log: [both] }), { session: U(1), row: parsed(both) }).lost, '15,149 Level XP and 1,200 Melee XP lost', 'the popup');
    is('QV-DEATH', DE.deathBlessingWords(parsed(blest)), 'A Blessing saved 300 Level XP + skill XP and is now used up.', 'the Blessing\'s label');
  }

  { // QV-DUMMY
    const HD = await imp('src/shell/windows/house-dummy.js');
    const d = { hasHome: true, nextPrice: 250000, owned: [] };
    is('QV-DUMMY', [HD.unlockBlock(d, 189000), HD.unlockBlock(d, 250000)], ['Need 61,000 gp more', ''], 'the dummy\'s why under its price');
  }

  { // QV-CARRY
    const SM = await imp('src/hunt-view/summary-model.js'), AW = await imp('src/shell/windows/away.js'), IW = await imp('src/shell/intent-words.js');
    const w = SM.runFallWords('unmarked_bone_wing');
    const said = [w.seat, w.own, w.fell('Beryl'), w.home('Beryl'), (await imp('src/render/player-text.js')).t('catacomb.alert_carried', { name: 'Beryl' })];
    for (const s of said) if (!/carried up/i.test(s)) fails.push('QV-CARRY a fall in the Catacombs reads ' + JSON.stringify(s));
    const cat = { catacomb: { wings: [{ wing: 'bone', hunt: 'unmarked_bone_wing', name: 'Bone Wing', best: 7, record: 7, checkpoints: [0], last_start: 0 }],
      rules: { room_size: 8, door_every: 10, room_limit_ms: 600000, door_limit_ms: 900000, room_top: 60 }, last: { session: U(1), wing: 'bone', start: 1, top: 7, end_reason: 'died', keys: [] } } };
    const CS = await imp('src/session/catacomb-sections.js');
    const run = CS.catacombOf(cs({ catacomb: cat.catacomb }));
    const line = SM.roomsCleared({ last: { session: U(1), start: 1, top: 7 } }, { id: U(1).toUpperCase(), hunt: 'unmarked_bone_wing' });
    is('QV-CARRY', line, 'Rooms Cleared: 1 to 7', 'a descent\'s rooms');
    if (run && run.last) {
      const block = AW.awayBlockOf(cs({ name: 'Torr', catacomb: cat.catacomb }), { key: 'k', slot: 0, session: U(1), facts: { name: 'Torr', place: 'The Bone Wing', hunt: 'unmarked_bone_wing', xp: 5, kills: 3 } });
      is('QV-CARRY', block.cause, SM.roomsCleared(run, { id: U(1), hunt: 'unmarked_bone_wing' }), 'the return card\'s rooms');
      if (!/^Rooms Cleared/.test(block.cause)) fails.push('QV-CARRY the return card of a descent says no rooms: ' + JSON.stringify(block.cause));
    } else fails.push('QV-CARRY CONTROL: the catacomb section fixture is not the server\'s shape');
    if (/\b(him|her)\b/i.test(IW.refusalWords('call_only'))) fails.push('QV-CARRY the room\'s refusal reads as calling the hero: ' + IW.refusalWords('call_only'));
  }

  { // QV-SYSTEM
    const CT = await imp('src/social/chat-store.js');
    const store = new CT.ChatStore({ account: { userId: U(9), viewed: 0, character: () => ({ serverNow: () => Date.parse('2026-11-01T01:03:00Z'), subscribe: () => () => {} }), server: { rpc: async () => ({ ok: false }) } }, realtime: null, later: () => {}, now: () => Date.parse('2026-11-02T09:00:00Z') });
    const push = (n, at, words) => store._take({ id: U(n), channel: 'system', from_name: 'Mira', body: words, created_at: '2026-11-01T' + at + 'Z' }, true);
    push(1, '01:05:00', 'five'); push(2, '01:07:00', 'seven'); push(3, '01:01:00', 'one'); push(4, '01:07:00', 'seven too');
    const alerts = { list: () => [{ id: 'a1', text: 'home' }], subscribe: () => () => {} };
    store.followAlerts(alerts);
    is('QV-SYSTEM', store.lines('system').map((l) => l.parts.map((p) => p.text).join('').replace(/^Mira /, '')), ['one', 'home', 'five', 'seven', 'seven too'], 'the System tab\'s order');
  }

  { // QV-PARTY
    const PP = await imp('src/shell/widgets/party-panel.js'), MP = await imp('src/shell/menu-providers.js');
    const r = (self, other) => ({ selfSeat: 0, anyHunting: self || other, members: [{ seat: 0, hunting: self }, { seat: 1, hunting: other }] });
    is('QV-PARTY', [r(false, false), r(false, true), r(true, true)].map((x) => [PP.leaveOff(x), PP.disbandOff(x)]),
      [['', ''], ['', 'Party still hunting'], ['Not during a hunt', 'Party still hunting']], 'Leave and Disband, off before the press');
    const party = (leaderSeat) => ({ id: U(7), hunt: null, max: 4, leader_seat: leaderSeat, self_seat: 0, self: null, leader: null, members: [{ seat: 0, name: 'Ann', weapon: 'sword', unit: null, hunting: false }, { seat: 1, name: 'Bo', weapon: 'bow', unit: null, hunting: false }] });
    const hero = (leaderSeat) => Object.assign(cs({ name: 'Ann', party: party(leaderSeat), party_people: [{ seat: 0, user: U(1), slot: 0, name: 'Ann' }, { seat: 1, user: U(2), slot: 2, name: 'Bo' }] }), { kickSeat: async () => ({ ok: true }) });
    const menu = (leaderSeat) => { const h = hero(leaderSeat); return MP.menuProvidersOf({ account: { userId: U(1) }, character: h, peers: () => [h] }).party['party-remove']; };
    const bo = { kind: 'player', id: U(2), slot: 2, name: 'Bo' };
    is('QV-PARTY', [menu(0).when(bo), menu(1).when(bo), menu(0).when({ ...bo, slot: 1 }), menu(0).when({ kind: 'player', id: U(1), slot: 0, name: 'Ann' })], [true, false, false, false], 'Remove from party on the leader\'s menu, a member\'s, another hero of Bo\'s and its own');
  }

  { // QV-WORKS
    const W = await imp('src/shell/windows/havora/works.js');
    is('QV-WORKS', [[27449, 27449], [13725, 27449], [13724, 27449], [1000, 500000], [1000, null]].map(([a, p]) => W.giftAsks(a, p)), [true, true, true, true, true], 'every gift asks first (live audit 2026-12-07)');
    is('QV-WORKS', /data-hs-act="works-give"/.test(W.worksHtml()) && !/is-primary hv-buy" data-hs-act="works-give"/.test(W.worksHtml()), true, 'a gift is a secondary press');
  }

  { // QV-RATE
    const { COMBAT_BALANCE } = await imp('src/core/combat.js');
    const C = (await imp('src/data/text/character.js')).CHARACTER_TEXT;
    const crit = Math.round((COMBAT_BALANCE.critMult - 1) * 100);
    is('QV-RATE', [C.tip_crit, C.tip_crit_2].map((l) => l.match(/\d+(?=%)/g)), [[String(crit)], null], 'the Critical Chance tip');
    const { TEMPER_STEPS } = await imp('src/data/temper.js'), per = String(TEMPER_STEPS.ilPerRank);
    /* the Book and the glossary each hold the tip, in three languages (the Book stayed at +2 when a rank went to +4, 2026-12-27) */
    for (const dir of ['', 'pt-BR/', 'pl-PL/']) for (const file of ['glossary', 'book']) {
      const table = Object.values(await imp('src/data/text/' + dir + file + '.js'))[0];
      is('QV-RATE', table.tip_temper.match(/\d+/g), [per], 'the Tempering tip in ' + dir + file + '.js');
    }
  }
  return fails;
}

const MUTANTS = [
  ['QV-DEATH the summary drops the skills', 'src/shell/hunt-report.js', "t('report.death', { xp: deathXp(xp, (skills & 1) > 0) })", "t('report.death', { xp: deathXp(xp, false) })"],
  ['QV-DEATH the report keeps no skills', 'src/hunt-view/hunt-report.js', 'return n ? [n] : []; };', 'return []; };'],
  ['QV-DEATH every death says skill XP', 'src/hunt-view/death-explain.js', "Object.keys(map).some((k) => k !== 'level' && map[k] > 0)", 'Object.keys(map).length > 0'],
  ['QV-DEATH the Deaths row drops the skills', 'src/shell/windows/character/deaths.js', 'deathXp(level, anySkill(r.xpLost))', 'deathXp(level, false)'],
  ['QV-DEATH Needs you drops the skills', 'src/shell/needs-you/death.js', 'deathXp(xp, anySkill(row.xpLost))', 'deathXp(xp, false)'],
  ['QV-DEATH the Blessing drops the skills', 'src/shell/death-popup.js', 'deathXp(row.saved.level, anySkill(row.saved))', 'deathXp(row.saved.level, false)'],
  ['QV-DUMMY the price is said twice', 'src/shell/windows/house-dummy.js', "t('house.dummy_need', { gold: gold(d.nextPrice - purse) })", "t('training.dummy_short', { price: whole(d.nextPrice), purse: gold(purse) })"],
  ['QV-CARRY two verbs', 'src/data/text/town.js', "seat_carried: 'Carried Up'", "seat_carried: 'Carried out'"],
  ['QV-CARRY the return card says no rooms', 'src/shell/windows/away.js', "? roomsCleared(catacombOf(cs), { id: a.session, hunt: f.hunt }) : '';", "? '' : '';"],
  ['QV-CARRY the room calls the hero', 'src/data/refusal-words.js', "call_only: 'This is a boss room.", "call_only: 'Call him out, boss room."],
  ['QV-SYSTEM a late line stands last', 'src/social/chat-store.js', 'while (at && list[at - 1].at > l.at) at--;', ''],
  ['QV-SYSTEM an alert stands at this browser\'s clock', 'src/social/chat-store.js', "a.text, this._serverNow())", "a.text, this._now())"],
  ['QV-PARTY Leave stays on mid-hunt', 'src/shell/widgets/party-panel.js', 'm.seat === r.selfSeat && m.hunting', 'false'],
  ['QV-PARTY Disband stays on mid-hunt', 'src/shell/widgets/party-panel.js', "r.anyHunting ? refusalWords('party_hunting') : ''", "''"],
  ['QV-PARTY a member reads Remove', 'src/shell/menu-providers.js', 'if (!p || !p.isLeader || ', 'if (!p || '],
  ['QV-PARTY the menu removes another hero of that player', 'src/shell/menu-providers.js', 'who.id === tg.id && who.slot === tg.slot &&', 'who.id === tg.id &&'],
  ['QV-WORKS a small gift asks nothing', 'src/shell/windows/havora/works.js', 'Number.isSafeInteger(amount) && amount > 0;', 'amount > 5000;'],
  ['QV-RATE a critical hit deals more than its tip', 'src/core/combat.js', 'critMult: 1.5,', 'critMult: 1.75,'],
  ['QV-RATE a Tempering rank adds more than its tip', 'src/data/temper.js', 'ilPerRank: 4,', 'ilPerRank: 5,'],
  ['QV-RATE the Book keeps an old Tempering rank', 'src/data/text/book.js', 'each rank is +4 Item Levels', 'each rank is +2 Item Levels'],
  ['QV-WORKS a gift is the gold press again', 'src/shell/windows/havora/works.js', 'is-primary is-second hv-buy" data-hs-act="works-give"', 'is-primary hv-buy" data-hs-act="works-give"'],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'a death\'s unit, the dummy\'s price, the Catacombs\' verb and rooms, System by time and the party\'s controls read as they happen',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
