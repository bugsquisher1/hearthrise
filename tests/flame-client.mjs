#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/flame-client.mjs — THE INNER FLAME IN THE BROWSER: THE SECTION'S READER AND THE RETURN CARD'S LINE (lane/f1-inner-flame,
// 2026-11-27; 21-flame-temper-imbue-loot.md section 1.5; the server half is tests/flame-settle-db.mjs).
//
//   node tests/flame-client.mjs            the rules
//   node tests/flame-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Inner Flame in the browser - the flame section's reader and the return card's line
// ci-run: node tests/flame-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/flame-client.mjs --mutate
//
// mutant-anchors: src/session/flame-sections.js src/shell/windows/away.js src/shell/hearth-model.js src/session/flame-intents.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   FC-1  THE READER (src/session/flame-sections.js): dark (no section) reads null and no hunt; lit, the section reads as the server sent it,
//         a malformed hunt row is dropped, and a hunt's flame is the row of ITS session (the luck it froze, the Remains it burned)
//   FC-2  THE RETURN CARD (src/shell/windows/away.js awayBlockOf): a hunt's block says what it burned and the Rare chance it rolled at, the
//         server's numbers ("Hearth: burned 41 Remains · Luck: +26%"); only the burn, or only the chance, when the other is none;
//         nothing for a hunt the section does not list, a town job or a dark section
//   FC-3  THE HEARTH PANEL (src/shell/hearth-model.js, lane/cloud-company-flame): the head reads the section as sent (Level, height / room to
//         the tenth, floored, the Rare chance, the burn an hour from the server's rate), the Remains the bag holds best band first and never
//         a good the fire does not take, Burn off while full or while a press is in flight, the stoke rule's target on and the others offered
//   FC-4  THE TWO PRESSES (src/session/flame-intents.js): hr_flame_burn names only the item, count, slot and key; hr_flame_stoke_set sends
//         the server's rule with its one changed part; the answer's envelope is the hero and the account's other open heroes are read
//         again (the flame is the account's); a refusal re-reads once and says the server's code; a malformed press never leaves
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

const S1 = '11111111-1111-4111-8111-111111111111', S2 = '22222222-2222-4222-8222-222222222222', S3 = '33333333-3333-4333-8333-333333333333';
const S4 = '44444444-4444-4444-8444-444444444444';
const SECTION = { level: 7, points: 41000, height: 14200, room: 19660, luck_pm: 217, burn_ppm: 79000, stoke: { keep: 'full' }, fuel: { bones: 45 },
  hunts: [
    { session: S1, slot: 0, luck_pm: 257, units: 41, sold_gold: 90 },
    { session: S2, slot: 1, luck_pm: 0, units: 12 },
    { session: S3, slot: 0, luck_pm: 200, units: 0 },
    { session: 'not-a-uuid', slot: 0, luck_pm: 300, units: 5 },
    { session: S4, slot: 0, luck_pm: -1, units: 5 },
  ] };
const csOf = (data) => ({ slot: 0, status: 'ready', read: (k) => data[k], record: { residue: {} } });

async function pure(base) {
  const out = [];
  const u = async (p) => import(pathToFileURL(join(base, p)).href);
  const FS = await u('src/session/flame-sections.js'), AW = await u('src/shell/windows/away.js');
  const lit = csOf({ flame: SECTION, hunt: { session_id: S1, ended: true } });
  const dark = csOf({ flame: null });

  /* FC-1 */
  if (FS.flameOf(dark) !== null || FS.flameHuntOf(dark, S1) !== null) out.push('FC-1 a dark section reads something');
  const f = FS.flameOf(lit);
  if (!f || f.level !== 7 || f.height !== 14200 || f.room !== 19660 || f.luckPm !== 217) out.push('FC-1 the section reads ' + JSON.stringify(f));
  if (!f || f.hunts.map((h) => h.session).join(',') !== [S1, S2, S3].join(',')) out.push('FC-1 the hunts read ' + JSON.stringify(f && f.hunts.map((h) => h.session)));
  const h1 = FS.flameHuntOf(lit, S1), h2 = FS.flameHuntOf(lit, S2);
  if (!h1 || h1.luckPm !== 257 || h1.units !== 41 || !h2 || h2.luckPm !== 0 || h2.units !== 12) out.push('FC-1 a hunt reads ' + JSON.stringify([h1, h2]));
  if (FS.flameHuntOf(lit, '55555555-5555-4555-8555-555555555555') !== null || FS.flameHuntOf(lit, S4) !== null) out.push('FC-1 an unlisted or malformed hunt reads a flame');

  /* FC-2 */
  const block = (cs, sid, o = {}) => AW.awayBlockOf(cs, { session: sid, facts: { hunt: 'muster_barrows' }, ...o });
  const both = block(lit, S1).flame, burned = block(lit, S2).flame, luck = block(lit, S3).flame;
  if (both !== 'The Great Hearth burned 41 Remains for +26% Luck.') out.push('FC-2 the burn and the chance read ' + JSON.stringify(both));
  if (burned !== 'The Great Hearth burned 12 Remains.') out.push('FC-2 a burn with no chance reads ' + JSON.stringify(burned));
  if (luck !== 'The Great Hearth gave +20% Luck.') out.push('FC-2 a chance with no burn reads ' + JSON.stringify(luck));
  if (block(lit, '55555555-5555-4555-8555-555555555555').flame !== '' || block(dark, S1).flame !== '') out.push('FC-2 an unlisted hunt or a dark section says a flame');
  if (AW.awayBlockOf(lit, { session: S1, work: 'w1', facts: {} }).flame !== '') out.push('FC-2 a town job\'s card says a flame');
  /* THE ABSENCE'S BURN (QA pass 11's class): what the hunt burned past its stamp, and nothing where it burned none since */
  const since = [block(lit, S1, { stamp: { s: S1, n: 30 } }).flame, block(lit, S1, { stamp: { s: S1, n: 41 } }).flame];
  if (since.join('|') !== 'The Great Hearth burned 11 Remains for +26% Luck.|The Great Hearth gave +26% Luck.') out.push('FC-2 the burn since the stamp reads ' + JSON.stringify(since));
  /* FC-2 SELL THE REST (1250-flame-sell-rest.sql): the gold since a stamp that kept it; a stamp without it says no sale (it would be the hunt's) */
  const sale = [block(lit, S1, { stamp: { s: S1, n: 41, sg: 30 } }).flame, block(lit, S1, { stamp: { s: S1, n: 30, sg: 30 } }).flame,
    block(lit, S1, { stamp: { s: S1, n: 41, sg: 90 } }).flame, block(lit, S2, { stamp: { s: S2, n: 12, sg: 0 } }).flame];
  if (sale.join('|') !== 'The Great Hearth gave +26% Luck. The rest sold for 60 gp.|The Great Hearth burned 11 Remains for +26% Luck. The rest sold for 60 gp.|The Great Hearth gave +26% Luck.|')
    out.push('FC-2 the sale since the stamp reads ' + JSON.stringify(sale));
  if (FS.flameHuntOf(lit, S1).soldGold !== 90 || FS.flameHuntOf(lit, S2).soldGold !== 0) out.push('FC-1 a hunt\'s sale reads ' + JSON.stringify(FS.flameHuntOf(lit, S1)));

  /* FC-3 THE HEARTH PANEL (src/shell/hearth-model.js): the section's numbers as sent, the Remains the bag holds best band first, Burn and
     the stoke rule off while a press is in flight, Burn off while the fire is full, nothing while dark */
  const HM = await u('src/shell/hearth-model.js');
  const bag = [{ id: 'bones', qty: 30 }, { id: 'oak_logs', qty: 5 }, { id: 'grave_dust', qty: 2 }];
  const lit3 = csOf({ flame: { ...SECTION, fuel: { bones: 1, grave_dust: 45 }, stoke: { keep: 'two_thirds', own_first: true } } });
  const m = HM.hearthModel(FS.flameOf(lit3), bag, false);
  if (!m || m.title !== 'Hearth Level 7. Fire capacity rises with Level.' || m.height !== 'Fire: 14.2 / 19.6' || m.luck !== 'Luck: +21.7% Rare Drop Chance') out.push('FC-3 the head reads ' + JSON.stringify(m && [m.title, m.height, m.luck]));
  /* the plain lead line and the luck readout (lane/hearth-clarity, Tyler 2026-12-07: the window explained itself in invented words): the
     skeleton leads with what the window is for, the luck is the envelope's permille as a percent at the tenth, and the bar is its share of the room */
  const HW = await u('src/shell/windows/hearth.js');
  const lead = 'Burn monster Remains here to raise Rare Drop Chance.';
  if (m.lead !== lead || !HW.renderHearth().includes('<p class="hfl-lead">' + lead + '</p>') || /Inner Flame|Stoke/.test(HW.renderHearth())) out.push('FC-3 the lead line reads ' + JSON.stringify(m && m.lead));
  /* Auto-Burn's fuel in two lists: never what a trade makes things from (tests/flame-settle-db.mjs FS-2 holds the server to the same) */
  const af = HM.autoFuelOf({ fuel: { bones: 24, big_bones: 24, bone_chips: 24, grave_dust: 24, razor_claw: 70, wraith_veil: 70 } });
  if (af.drops.join() !== 'bone_chips,razor_claw,wraith_veil' || af.hand.join() !== 'big_bones,bones,grave_dust') out.push('FC-3 Auto-Burn\'s fuel reads ' + JSON.stringify(af));
  /* THE SPARE BONES (3186): with an amount named, Bones move to the start's list, and back by hand when the switch is off; no amount, no control */
  const spareOf = (stoke) => { const f = FS.flameOf(csOf({ flame: { ...SECTION, fuel: { bones: 24, big_bones: 24, bone_chips: 24 }, stoke: { keep: 'full', ...stoke } } })), a = HM.autoFuelOf(f); return [a.start.join(), a.hand.join(), HM.hearthModel(f, bag, false).bones]; };
  const spared = [spareOf({ keep_bones: 1500, burn_bones: true }), spareOf({ keep_bones: 1500, burn_bones: false }), spareOf({})];
  if (JSON.stringify(spared) !== JSON.stringify([['bones', 'big_bones', { on: true, keep: 1500, can: true }], ['', 'big_bones,bones', { on: false, keep: 1500, can: true }], ['', 'big_bones,bones', null]])) out.push('FC-3 the spare Bones read ' + JSON.stringify(spared));
  if ([HM.keepTyped('2,500'), HM.keepTyped('0'), HM.keepTyped(''), HM.keepTyped('abc'), HM.keepTyped('999999999')].join() !== '2500,0,,,1000000') out.push('FC-3 a typed amount reads ' + JSON.stringify([HM.keepTyped('2,500'), HM.keepTyped('0'), HM.keepTyped('')]));
  if (Math.abs(m.fill - 14200 / 19660) > 1e-9) out.push('FC-3 the bar reads ' + m.fill);
  const ember1 = HM.hearthModel(FS.flameOf(csOf({ flame: { ...SECTION, luck_pm: 1 } })), [], false);
  if (ember1.luck !== 'Luck: +0.1% Rare Drop Chance') out.push('FC-3 a first burn luck reads ' + JSON.stringify(ember1.luck));
  /* the burn an hour is the height times the server's rate: 14,200 x 79,000 / 1,000,000 = 1,121 milli-points */
  if (!m || m.burns !== 'Fire Used per Hunting Hero: 1.1/h') out.push('FC-3 the burn reads ' + JSON.stringify(m && m.burns));
  if (!m || m.remains.map((r) => r.id + ':' + r.qty).join(',') !== 'grave_dust:2,bones:30' || !m.remains.every((r) => r.canBurn)) out.push('FC-3 the Remains read ' + JSON.stringify(m && m.remains));
  if (!m || m.keeps.map((k) => k.keep + (k.on ? '*' : '') + (k.can ? '' : '-')).join(',') !== 'full,two_thirds*-,off') out.push('FC-3 the stoke reads ' + JSON.stringify(m && m.keeps));
  const busy = HM.hearthModel(FS.flameOf(lit3), bag, true);
  if (busy.remains.some((r) => r.canBurn) || busy.keeps.some((k) => k.can)) out.push('FC-3 a press in flight leaves a control on');
  const fullFire = HM.hearthModel(FS.flameOf(csOf({ flame: { ...SECTION, height: 19660 } })), bag, false);
  if (!fullFire.full || fullFire.remains.some((r) => r.canBurn) || !fullFire.keeps.some((k) => k.can)) out.push('FC-3 a full fire offers a burn, or holds the stoke');
  if (HM.hearthModel(FS.flameOf(dark), bag, false) !== null) out.push('FC-3 a dark section shows a panel');
  /* FC-3 SELL THE REST (1250): the switch reads the server's rule, off while a press is in flight */
  const sellOn = HM.hearthModel(FS.flameOf(csOf({ flame: { ...SECTION, stoke: { keep: 'full', sell_rest: true } } })), bag, false);
  if (!sellOn.sellRest.on || !sellOn.sellRest.can || m.sellRest.on || busy.sellRest.can || sellOn.sellRest.label !== 'Sell the Rest') out.push('FC-3 the Sell the Rest switch reads ' + JSON.stringify([sellOn.sellRest, m.sellRest, busy.sellRest]));
  const cold = HM.hearthModel(FS.flameOf(csOf({ flame: { ...SECTION, height: 0, luck_pm: 0 } })), [], false);
  if (cold.burns !== '' || cold.luck !== 'Luck: +0% Rare Drop Chance' || cold.remains.length !== 0) out.push('FC-3 an empty fire reads ' + JSON.stringify(cold));
  /* a fire a few Bones high burns under a tenth an hour: no "Burns 0 an hour" line (lane/sig-flame visual gate: 6 Big Bones, 60 milli-points) */
  const ember = HM.hearthModel(FS.flameOf(csOf({ flame: { ...SECTION, height: 60, luck_pm: 0 } })), [], false);
  if (ember.burns !== '') out.push('FC-3 a fire under a tenth of a point an hour reads ' + JSON.stringify(ember.burns));

  /* FC-4 THE TWO PRESSES (src/session/flame-intents.js): each names only the item, the count, the slot and a key (or the rule with its one
     changed part); the answer's envelope is the hero, the account's other heroes are read again; a refusal says the server's code */
  const FI = await u('src/session/flame-intents.js');
  const calls = [];
  const loaded = [];
  const hero = (slot, data) => ({ slot, status: 'ready', read: (k) => data[k], load: async (env) => { loaded.push([slot, env ? 'env' : 'read']); }, resync: async () => { loaded.push([slot, 'resync']); } });
  const h0 = hero(0, { flame: { ...SECTION, stoke: { keep: 'full', own_first: false, buy_per_day: 3 } } }), hB = hero(1, {}), gone = { ...hero(2, {}), status: 'closed' };
  const acct = (answer) => ({ characters: () => [h0, hB, gone], server: { rpc: async (fn, args) => { calls.push([fn, args]); return answer; } } });
  const ENV = { slot: 0, flame: SECTION };
  let r = await FI.burnRemains(acct({ ok: true, body: { ok: true, burned: 20, kept: 10, envelope: ENV } }), h0, 'bones', 30);
  const c0 = calls[0];
  if (!r.ok || r.burned !== 20 || r.kept !== 10 || !c0 || c0[0] !== 'hr_flame_burn' || Object.keys(c0[1]).sort().join(',') !== 'p_count,p_idem,p_item,p_slot'
      || c0[1].p_item !== 'bones' || c0[1].p_count !== 30 || c0[1].p_slot !== 0) out.push('FC-4 the burn sent ' + JSON.stringify(c0) + ' and read ' + JSON.stringify(r));
  if (loaded.map((x) => x.join(':')).join(',') !== '0:env,1:read') out.push('FC-4 after a burn the heroes read ' + JSON.stringify(loaded));
  calls.length = 0; loaded.length = 0;
  r = await FI.setStoke(acct({ ok: true, body: { ok: true, stoke: { keep: 'off' }, envelope: ENV } }), h0, 'off');
  const c1 = calls[0];
  if (!r.ok || !c1 || c1[0] !== 'hr_flame_stoke_set' || JSON.stringify(c1[1].p_rule) !== JSON.stringify({ keep: 'off', own_first: false, buy_per_day: 3 })) out.push('FC-4 the stoke sent ' + JSON.stringify(c1));
  if (loaded.map((x) => x.join(':')).join(',') !== '0:env,1:read') out.push('FC-4 after a stoke the heroes read ' + JSON.stringify(loaded));
  calls.length = 0; loaded.length = 0;
  r = await FI.setStoke(acct({ ok: true, body: { ok: false, error: 'hunt_open' } }), h0, 'full');
  if (r.ok || r.error !== 'hunt_open' || r.verb !== 'flame_stoke' || loaded.map((x) => x.join(':')).join(',') !== '0:resync') out.push('FC-4 a refused stoke reads ' + JSON.stringify(r) + ' ' + JSON.stringify(loaded));
  calls.length = 0; loaded.length = 0;
  /* FC-4 SELL THE REST (1250): the rule goes back whole with sell_rest changed, the target kept */
  r = await FI.setSellRest(acct({ ok: true, body: { ok: true, envelope: ENV } }), h0, true);
  const c2 = calls[0];
  if (!r.ok || r.sellRest !== true || !c2 || c2[0] !== 'hr_flame_stoke_set' || JSON.stringify(c2[1].p_rule) !== JSON.stringify({ keep: 'full', own_first: false, buy_per_day: 3, sell_rest: true })) out.push('FC-4 Sell the Rest sent ' + JSON.stringify(c2));
  calls.length = 0;
  /* FC-4 THE SPARE BONES (3186): the rule goes back whole with the one part changed; an amount that is none never leaves */
  await FI.setSpareBones(acct({ ok: true, body: { ok: true, envelope: ENV } }), h0, { keep: 2500 });
  await FI.setSpareBones(acct({ ok: true, body: { ok: true, envelope: ENV } }), h0, { on: false });
  if (JSON.stringify(calls.map((c) => c[1].p_rule)) !== JSON.stringify([{ keep: 'full', own_first: false, buy_per_day: 3, keep_bones: 2500 }, { keep: 'full', own_first: false, buy_per_day: 3, burn_bones: false }])) out.push('FC-4 the spare Bones sent ' + JSON.stringify(calls));
  calls.length = 0;
  for (const bad of [{ keep: -1 }, { keep: 1.5 }, { keep: null }, {}, { keep: 1000001 }]) if ((await FI.setSpareBones(acct({}), h0, bad)).error !== 'bad_intent') out.push('FC-4 the spare Bones took ' + JSON.stringify(bad));
  if (calls.length) out.push('FC-4 a malformed amount reached the server');
  if ((await FI.setSellRest(acct({}), h0, 'yes')).error !== 'bad_intent' || calls.length) out.push('FC-4 a malformed Sell the Rest press reached the server');
  calls.length = 0;
  /* EVERY HERO'S REMAINS IN ONE PRESS (playtest loop 12): one burn a hero, the others read again once, and a full fire half way keeps the rest */
  const turns = [];
  const turn = (answers) => ({ characters: () => [h0, hB], server: { rpc: async (fn, args) => { turns.push([fn, args]); return answers.shift(); } } });
  const both2 = [{ cs: h0, qty: 30 }, { cs: hB, qty: 12 }], okBurn = (burned, kept) => ({ ok: true, body: { ok: true, burned, kept, envelope: ENV } }), fullNow = { ok: true, body: { ok: false, error: 'flame_full' } };
  let all = await FI.burnRemainsOfAll(turn([okBurn(30, 0), okBurn(12, 0)]), both2, 'bones');
  if (!all.ok || all.burned !== 42 || all.kept !== 0 || turns.map(([f, a]) => f + ':' + a.p_slot + ':' + a.p_count).join() !== 'hr_flame_burn:0:30,hr_flame_burn:1:12') out.push('FC-4 Burn all for two heroes did ' + JSON.stringify([all, turns]));
  all = await FI.burnRemainsOfAll(turn([okBurn(30, 0), fullNow]), both2, 'bones');
  if (!all.ok || all.burned !== 30 || all.kept !== 12) out.push('FC-4 a fire full half way reads ' + JSON.stringify(all));
  /* ...AND STORAGE'S, through the hero on screen: out of Storage, burned, and what the fire left goes back (a hunt-drops playtest: 165 there unseen) */
  const moved = [], keeper = Object.assign(Object.create(h0), { moveStorage: async (item, qty, dir) => { moved.push(dir + ':' + item + ':' + qty); return { ok: true }; } });
  turns.length = 0;
  all = await FI.burnRemainsOfAll(turn([okBurn(30, 0), okBurn(100, 65)]), [{ cs: h0, qty: 30 }, { cs: keeper, qty: 165, stored: true }], 'bones');
  if (!all.ok || all.burned !== 130 || all.kept !== 65 || moved.join() !== 'withdraw:bones:165,deposit:bones:65' || turns.map(([, a]) => a.p_count).join() !== '30,165') out.push('FC-4 Burn all with Storage did ' + JSON.stringify([all, moved, turns.length]));
  moved.length = 0;
  all = await FI.burnRemainsOfAll(turn([fullNow]), [{ cs: keeper, qty: 165, stored: true }], 'bones');
  if (all.ok || moved.join() !== 'withdraw:bones:165,deposit:bones:165') out.push('FC-4 a full fire keeps Storage\'s Remains in the bag: ' + JSON.stringify([all, moved]));
  all = await FI.burnRemainsOfAll(turn([fullNow]), both2, 'bones');
  if (all.ok || all.error !== 'flame_full') out.push('FC-4 a full fire reads ' + JSON.stringify(all));
  for (const bad of [() => FI.burnRemains(acct({}), h0, 'bones', 0), () => FI.burnRemains(acct({}), h0, 'Bones!', 3), () => FI.setStoke(acct({}), h0, 'half')]) {
    const x = await bad();
    if (x.ok || x.error !== 'bad_intent') out.push('FC-4 a malformed press reads ' + JSON.stringify(x));
  }
  if (calls.length) out.push('FC-4 a malformed press reached the server: ' + JSON.stringify(calls));
  /* the refusals the panel can meet read in the Hearth's own words (src/data/refusal-words.js) */
  const RW = await u('src/data/refusal-words.js');
  if (RW.REFUSAL_VERB_WORDS.flame_burn.flame_full !== 'The Flame is full, so nothing was burned.' || !RW.REFUSAL_VERB_WORDS.flame_stoke.hunt_open) out.push('FC-4 the refusal words are missing');
  return out;
}

const MUTANTS = [
  ['the panel shows the fire\'s height past the room', 'src/shell/hearth-model.js', 'const full = flame.room !== null && flame.height >= flame.room;', 'const full = false;'],
  ['the panel rounds the height up', 'src/shell/hearth-model.js', 'const d = Math.floor(Math.max(0, Number(mpts) || 0) / 100);', 'const d = Math.ceil(Math.max(0, Number(mpts) || 0) / 100);'],
  ['the panel says a fire burns 0 an hour', 'src/shell/hearth-model.js', 'burns: burnMpts >= 100 ?', 'burns: burnMpts > 0 ?'],
  ['the panel offers wood to the fire', 'src/shell/hearth-model.js', "filter((r) => r && Object.hasOwn(flame.fuel, r.id) &&", 'filter((r) => r &&'],
  ['a press in flight leaves Burn on', 'src/shell/hearth-model.js', 'canBurn: !full && !pending', 'canBurn: !full'],
  ['the stoke on the server\'s target can be pressed again', 'src/shell/hearth-model.js', 'can: !pending && k !== flame.keep', 'can: !pending'],
  ['the stoke forgets the rest of the rule', 'src/session/flame-intents.js', 'return sendRule(account, cs, { ...((f && f.stoke) || {}), keep }, { keep });', 'return sendRule(account, cs, { keep }, { keep });'],
  ['a fire full half way says the first burn never was', 'src/session/flame-intents.js', 'return bad && !burned ? bad :', 'return bad ? bad :'],
  ['Storage\'s Remains stay in the bag the fire left them in', 'src/session/flame-intents.js', "if (back > 0) await h.cs.moveStorage(item, back, 'deposit');", ''],
  ['a burn re-reads no other hero', 'src/session/flame-intents.js', '  if (!more) await rereadOthers(account, cs);\n}', '}'],
  ['a burn drops its envelope', 'src/session/flame-intents.js', 'await cs.load(isObj(b.envelope) ? b.envelope : null);', 'await cs.load(null);'],
  ['the section forgets the stoke', 'src/session/flame-sections.js', "keep: stoke && STOKE_KEEPS.includes(stoke.keep) ? stoke.keep : null,", 'keep: null,'],
  ['the card drops the flame', 'src/shell/windows/away.js', "flame: told && cs && a.session ? flameLine(flameHuntOf(cs, a.session), a.stamp) : '',", "flame: '',"],
  ['the chance is the permille', 'src/shell/windows/away.js', 'const pct = Math.round(h.luckPm / 10);', 'const pct = h.luckPm;'],
  ['a burn with no chance says nothing', 'src/shell/windows/away.js', "    : units > 0 ? t('away.card_flame_burned', { n: whole(units) }) : pct > 0", "    : pct > 0"],
  /* 1250: the return card says the whole hunt's sale, not the one since the stamp */
  ['the sale ignores the stamp', 'src/shell/windows/away.js', 'Math.max(0, (h.soldGold || 0) - was.sg)', '(h.soldGold || 0)'],
  /* 1250: Sell the rest sends the rule without the switch */
  ['Sell the Rest drops its part', 'src/session/flame-intents.js', 'keep: f.keep, sell_rest: on }, { sellRest: on }', 'keep: f.keep }, { sellRest: on }'],
  ['the whole hunt\'s burn is the absence\'s', 'src/shell/windows/away.js', 'const units = h.units - ((was && was.n) || 0);', 'const units = h.units;'],
  ['any hunt reads the first one', 'src/session/flame-sections.js', 'const h = f.hunts.find((x) => x.session === sid);', 'const h = f.hunts[0];'],
  ['a malformed hunt row is kept', 'src/session/flame-sections.js', "typeof h.session === 'string' && ID.test(h.session) && whole(h.luck_pm) && whole(h.units))", "typeof h.session === 'string')"],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/flame-client.mjs', pure, mutants: MUTANTS,
  green: 'the flame section reads as the server sent it and the return card says what each hunt burned and rolled at' });
