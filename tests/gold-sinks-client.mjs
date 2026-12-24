#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/gold-sinks-client.mjs — THE TRAIT REROLL AND THE PARTY GUIDE IN THE BROWSER: EACH READS THE SERVER'S QUOTE, KEEPS ITS PRESS OFF UNTIL
// THE SERVER SAYS IT MAY GO, AND SENDS ONLY IDS AND THE SERVER'S FEE (lane/trait-reroll, 2026-12-19; 1368-trait-reroll.sql, 1369-party-guide.sql, CLAUDE.md §6).
//
//   node tests/gold-sinks-client.mjs            the rules
//   node tests/gold-sinks-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | The Trait reroll and the party guide in the browser - the read, the press, off until the server confirms
// ci-run: node tests/gold-sinks-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gold-sinks-client.mjs --mutate
//
// mutant-anchors: src/session/held-quote.js src/session/trait-reroll.js src/session/party-guide.js src/shell/windows/inventory/reroll.js src/shell/windows/party-guide.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   GC-1  THE READ: one ask names the slot and the piece; loading before its answer; nothing asked again with nothing owed; a newer record asks
//         again; a refusal reads off with the server's word; an answer that crossed a press's own quote never replaces it
//   GC-2  THE REROLL'S PRESSES: one hr_trait_reroll at the fee the server quoted and a fresh key; an ok answer IS the character and its quote the
//         held one; a refusal's fresh quote takes its place and the hero is read once; a pick sends only a Trait the offer holds, or null
//   GC-3  OFF UNTIL THE SERVER CONFIRMS: rerollOffWhy for the ask out, a refused read, the piece's word, the day, the purse, a hunt; the offer's
//         rows end with the piece's own Trait
//   GC-4  THE GUIDE: one hr_guide_hire at the quoted fee; none for a guide the party did not pick; the rows before and after the first share
// ════════════════════════════════════════════════════════════════════════
import { runPureGuard } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const P = '11111111-1111-4111-8111-111111111111';
const QUOTE = { ok: true, piece: P, why: null, traits: [{ trait: 'first_rank', rank: 2, fee: 60000, pool: 4, shows: 2 }, { trait: 'field_dressing', rank: 1, fee: 30000, pool: 3, shows: 2 }], times: 0, offer: null, offer_for: null, day: { done: 0, max: 60 }, version: 7 };
const OFFER = { ...QUOTE, times: 1, offer: ['candle_stub', 'pyre_tender'], offer_for: 'first_rank', day: { done: 1, max: 60 } };
const GUIDE = { ok: true, why: null, state: 'none', guide: null, shares: 0, share_max: 4, fee: 16365, guides: [{ guide: 'tracker', luck_pm: 60, xp_pm: 0 }, { guide: 'drillmaster', luck_pm: 0, xp_pm: 40 }], paid: [] };
const HIRED = { ...GUIDE, state: 'waiting', guide: 'tracker', shares: 1, fee: 24548, paid: [{ name: 'Wenna', n: 1 }] };

async function pure(base) {
  const out = [];
  const u = async (p) => import(pathToFileURL(join(base, p)).href);
  const RR = await u('src/session/trait-reroll.js'), PG = await u('src/session/party-guide.js');
  const RW = await u('src/shell/windows/inventory/reroll.js'), GW = await u('src/shell/windows/party-guide.js');
  let now = 1_000_000, gold = 1_000_000, loaded = null, resynced = 0;
  const sent = [], answers = [], record = { version: 7 };
  const ok = (body) => ({ ok: true, body });
  const account = { server: { rpc: async (name, args) => { sent.push([name, args]); const a = answers.shift(); return a && typeof a.then === 'function' ? a : a || ok(QUOTE); } } };
  const party = { id: P, hunt: null, max: 5, self_seat: 0, leader_seat: 0, members: [{ seat: 0, name: 'Wenna', level: 60, weapon: 'blade' }, { seat: 1, name: 'Bram', level: 58, weapon: 'blade' }] };
  const cs = { slot: 0, status: 'ready', record, now: () => now, read: (k) => (k === 'state' ? { gold, gold_v: 1 } : k === 'party' ? party : undefined),
    load: async (b) => { loaded = b; return true; }, resync: async () => { resynced++; return true; } };
  const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0)); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* GC-1 */
  if (!RR.askReroll(account, cs, P, true, null) || !RR.rerollOf(cs, P).loading) out.push('GC-1 before its answer the quote reads ' + JSON.stringify(RR.rerollOf(cs, P)));
  await settle();
  if (!same(sent[0], ['hr_reroll_quote', { p_slot: 0, p_piece: P }])) out.push('GC-1 the read sent ' + JSON.stringify(sent[0]));
  const c = RR.rerollOf(cs, P);
  if (c.off || !c.q || c.q.traits.map((x) => x.fee).join() !== '60000,30000' || c.q.offer !== null || c.q.traits[0].shows !== 2 || c.q.day.max !== 60) out.push('GC-1 the answer reads ' + JSON.stringify(c));
  now += 60000;
  if (RR.askReroll(account, cs, P, false, null)) out.push('GC-1 an ask with nothing owed asked again');
  record.version = 8;
  if (!RR.askReroll(account, cs, P, false, null)) out.push('GC-1 a record newer than the answer asked nothing');
  await settle();
  now += 60000; answers.push(ok({ ok: false, error: 'rate_limited' }));
  RR.askReroll(account, cs, P, true, null); await settle();
  const off = RR.rerollOf(cs, P);
  if (!off.off || off.why !== 'rate_limited') out.push('GC-1 a refused read reads ' + JSON.stringify(off));

  /* GC-2, with a read sent before the press and answered after it */
  now += 60000; RR.askReroll(account, cs, P, true, null); await settle();
  let late; answers.push(new Promise((r) => { late = r; }));
  now += 60000; RR.askReroll(account, cs, P, true, null); await settle();
  sent.length = 0;
  const env = { ok: true, version: 10, reroll: OFFER };
  answers.push(ok(env));
  const paid = await RR.rerollTrait(account, cs, P, 'first_rank'), a1 = (sent[0] || [])[1] || {};
  if (!paid.ok || sent[0][0] !== 'hr_trait_reroll' || !same(Object.keys(a1).sort(), ['p_fee', 'p_idem', 'p_piece', 'p_slot', 'p_times', 'p_trait']) || a1.p_times !== 0 || a1.p_fee !== 60000 || a1.p_trait !== 'first_rank' || !/^[0-9a-f-]{36}$/.test(String(a1.p_idem))) out.push('GC-2 the paid press sent ' + JSON.stringify(sent[0]));
  if (loaded !== env) out.push('GC-2 an ok press did not take its answer as the character');
  late(ok({ ...QUOTE, version: 99 })); await settle();
  const held = RR.rerollOf(cs, P);
  if (!held.q || !same(held.q.offer, OFFER.offer) || held.q.offerFor !== 'first_rank') out.push('GC-2 the press\'s own quote is not held: ' + JSON.stringify(held.q));
  sent.length = 0;
  const no = await RR.pickTrait(account, cs, P, 'long_draw');
  if (no.ok || sent.length) out.push('GC-2 a Trait the offer does not hold was sent');
  const gone = await RR.rerollTrait(account, cs, P, 'long_draw');
  if (gone.ok || sent.length) out.push('GC-2 a Trait the piece lacks was sent');
  /* a refusal carrying a fresh quote */
  const before = resynced;
  answers.push(ok({ ok: false, error: 'quote_changed', quote: { ...OFFER, traits: [{ ...QUOTE.traits[0], fee: 70000 }, QUOTE.traits[1]] } }));
  const ref = await RR.rerollTrait(account, cs, P, 'first_rank');
  if (ref.ok || ref.error !== 'quote_changed' || ref.verb !== 'trait_reroll' || RR.rerollOf(cs, P).q.traits[0].fee !== 70000 || resynced !== before + 1) out.push('GC-2 a refused press answered ' + JSON.stringify(ref) + ', holds ' + JSON.stringify(RR.rerollOf(cs, P).q) + ', read again ' + (resynced - before));
  const good = RR.rerollOf(cs, P);
  sent.length = 0; answers.push(ok({ ok: true, version: 11, reroll: { ...OFFER, offer: null, offer_for: null } }));
  const kept = await RR.pickTrait(account, cs, P, null), a2 = (sent[0] || [])[1] || {};
  if (!kept.ok || sent[0][0] !== 'hr_reroll_pick' || !same(Object.keys(a2).sort(), ['p_idem', 'p_piece', 'p_slot', 'p_trait']) || a2.p_trait !== null || RR.rerollOf(cs, P).q.offer !== null) out.push('GC-2 Keep sent ' + JSON.stringify(sent[0]));

  /* GC-3 */
  const st = { cs }, o = { locked: false, lockWhy: '' }, why = (cc, oo = o) => RW.rerollOffWhy(st, cc, oo);
  if (why(good) !== '') out.push('GC-3 a quote the server said may go reads off: ' + why(good));
  for (const [name, w] of [
    ['the ask out', why({ ...good, loading: true })], ['a refused read', why({ ...good, off: true, why: 'rate_limited' })],
    ['a worn piece', why({ ...good, q: { ...good.q, why: 'piece_worn' } })], ['the day spent', why({ ...good, q: { ...good.q, day: { done: 60, max: 60 } } })],
    ['a hunt running', why(good, { locked: true, lockWhy: 'Hunting' })]]) if (!w) out.push('GC-3 ' + name + ' leaves Reroll on');
  gold = 100;
  if (!why(good)) out.push('GC-3 a short purse leaves Reroll on');
  gold = 1_000_000;
  const rows = RW.offerRows(good.q);
  if (!same(rows.map((r) => [r.id, r.mine]), [['candle_stub', false], ['pyre_tender', false], ['first_rank', true]]) || rows.some((r) => !r.head || !r.rule)) out.push('GC-3 the offer\'s rows read ' + JSON.stringify(rows));

  /* a Very Rare with no offer open: each Trait its own price, off on its own reason */
  const free = { ...good, q: { ...good.q, offer: null, offerFor: null } }, own = RW.traitRows(free.q);
  if (!same(own.map((r) => [r.id, r.fee]), [['first_rank', 70000], ['field_dressing', 30000]]) || RW.traitRows(good.q).length || RW.offerRows(free.q).length) out.push('GC-3 the piece\'s own rows read ' + JSON.stringify(own));
  gold = 40_000;
  if (!RW.rerollOffWhy(st, free, o, own[0].at) || RW.rerollOffWhy(st, free, o, own[1].at) || why(free)) out.push('GC-3 a purse for one Trait and not the other reads otherwise');
  gold = 1_000_000;
  if (!RW.rerollOffWhy(st, free, o, { ...own[0].at, shows: 0 })) out.push('GC-3 a Trait with no other to show leaves its Reroll on');

  /* GC-4 */
  sent.length = 0; answers.push(ok(GUIDE)); now += 60000;
  PG.askGuide(account, cs, true, null); await settle();
  const g = PG.guideOf(cs), list = GW.guideRows(cs, g);
  if (!same(sent[0], ['hr_guide_quote', { p_slot: 0 }]) || list.length !== 2 || list.some((r) => r.off || r.mine) || !/6%/.test(list[0].gain) || !/4%/.test(list[1].gain)) out.push('GC-4 the first rows read ' + JSON.stringify(list) + ' from ' + JSON.stringify(sent[0]));
  gold = 100;
  if (GW.guideRows(cs, g).some((r) => !r.off)) out.push('GC-4 a short purse leaves Hire on');
  gold = 1_000_000;
  if (GW.guideRows(cs, { ...g, q: { ...g.q, why: 'party_hunting' } }).some((r) => !r.off)) out.push('GC-4 a hunting party leaves Hire on');
  sent.length = 0; answers.push(ok({ ok: true, version: 12, guide: HIRED }));
  const h = await PG.hireGuide(account, cs, 'tracker'), a3 = (sent[0] || [])[1] || {};
  if (!h.ok || sent[0][0] !== 'hr_guide_hire' || !same(Object.keys(a3).sort(), ['p_fee', 'p_guide', 'p_idem', 'p_slot']) || a3.p_fee !== 16365 || a3.p_guide !== 'tracker') out.push('GC-4 the hire sent ' + JSON.stringify(sent[0]));
  const after = GW.guideRows(cs, PG.guideOf(cs));
  if (after.length !== 1 || after[0].id !== 'tracker' || !after[0].mine || !/1 of 4/.test(after[0].gain) || after[0].off) out.push('GC-4 after the first share the rows read ' + JSON.stringify(after));
  sent.length = 0;
  const other = await PG.hireGuide(account, cs, 'drillmaster');
  if (other.ok || sent.length) out.push('GC-4 a share of a guide the party did not pick was sent');
  return out;
}

const HQ = 'src/session/held-quote.js', TR = 'src/session/trait-reroll.js', SG = 'src/session/party-guide.js', RL = 'src/shell/windows/inventory/reroll.js', GL = 'src/shell/windows/party-guide.js';
const MUTANTS = [
  ['every patch asks', HQ, 'const owed = opened ||', 'const owed = true ||'],
  ['a newer record never asks', HQ, '|| (versioned && v !== null && (h.version === null || v > h.version))', ''],
  ['a crossed read takes the press\'s quote back', HQ, 'q && seq > h.took &&', 'q &&'],
  ['a refused read reads on', HQ, 'h.off = true; h.why = whyOf(ans);', 'h.why = whyOf(ans);'],
  ['the press sends its own fee', TR, 'p_fee: row.fee,', 'p_fee: row.fee + 1,'],
  ['the press names no Trait', TR, ', p_trait: trait, p_times', ', p_times'],
  ['the press hides how old its quote is', TR, ', p_times: q.times }', ' }'],
  ['a Trait the piece lacks is sent', TR, 'q.traits.find((x) => x.trait === trait) : null', '(q.traits.find((x) => x.trait === trait) || q.traits[0]) : null'],
  ['an ok answer is read again', TR, 'await cs.load(b);', 'await cs.load();'],
  ['the answer\'s quote is dropped', TR, "HOLD.take(cs, piece, b.reroll, '');", ''],
  ['a fresh quote is dropped', TR, "HOLD.take(cs, piece, b.quote, '');", ''],
  ['a refusal is not re-read', TR, 'await afterRefusal(cs, ans);', ''],
  ['any Trait is picked', TR, '|| (trait !== null && !q.offer.includes(trait))', ''],
  ['on while the ask is out', RL, "if (c.loading) return t('sinks.asking');", ''],
  ['on after a refusal', RL, 'if (c.off || !c.q) return refusalWords(c.why, VERB);', ''],
  ['on for a refused piece', RL, 'if (c.q.why) return refusalWords(c.q.why, VERB);', ''],
  ['on past the day', RL, "if (c.q.day.max !== null && c.q.day.done >= c.q.day.max) return refusalWords('reroll_day_cap', VERB);", ''],
  ['on with the purse short', RL, 'if (purseShort(st.cs, at.fee)) return needGoldWords(at.fee);', ''],
  ['every Trait at the first one\'s price', RL, 'const at = row || openRow', 'const at = openRow'],
  ['on with no other Trait', RL, "if (!at || at.shows < 1) return refusalWords('no_other_trait', VERB);", ''],
  ['on in a hunt', RL, 'if (o.locked) return o.lockWhy;', ''],
  ['no way to keep the Trait', RL, '[...q.offer, own.trait].map', '[...q.offer].map'],
  ['the guide\'s own fee', SG, 'p_fee: q.fee,', 'p_fee: q.fee + 1,'],
  ['a share of the other guide', SG, "|| (q.state === 'waiting' && q.guide !== guide)", ''],
  ['the other guide stays listed', GL, '.filter((g) => !held || g.guide === held)', ''],
  ['Hire on with the purse short', GL, ': purseShort(cs, q.fee) ? needGoldWords(q.fee) : ', ': '],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/gold-sinks-client.mjs', pure, mutants: MUTANTS,
  green: 'The Trait reroll and the party guide in the browser: the server\'s quote read, each press off until it confirms, ids and the server\'s fee only' });
