#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/carry-over-client.mjs — CARRY-OVER IN THE BROWSER: IT READS THE SERVER'S QUOTE, KEEPS EVERY CARRY OVER OFF UNTIL THE SERVER SAYS
// IT MAY GO, AND SENDS ONLY IDS AND THE SERVER'S FEE (lane/carry-over, backend-architect, 2026-12-05; 1144-carry-over.sql, CLAUDE.md §6).
//
//   node tests/carry-over-client.mjs            the rules
//   node tests/carry-over-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Carry-over in the browser - the read, the press, every Carry over off until the server confirms
// ci-run: node tests/carry-over-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/carry-over-client.mjs --mutate
//
// mutant-anchors: src/session/carry-over.js src/shell/windows/inventory/carry.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   CC-1  THE READ (src/session/carry-over.js): one ask names the hero's slot and the piece and nothing else; before its answer the quote
//         reads loading with no target; the answer reads as the server sent it (a malformed target dropped, the work, the day); a second
//         ask at once asks nothing; a record newer than the answer asks again; a refusal reads off with the server's word
//   CC-2  THE PRESS: one hr_carry_over naming the slot, the piece, the base, the FEE THE SERVER QUOTED for that base and a fresh key, nothing
//         else; an ok answer IS the character (taken, never read again: rule 11) and the held quote goes; a refusal carrying a fresh quote
//         puts it in the base's place and re-reads the hero once; a base the server refused is never sent
//   CC-3  OFF UNTIL THE SERVER CONFIRMS (src/shell/windows/inventory/carry.js carryOffWhy): while the ask is out, after a refusal, for the
//         piece's own word, the base's refusal, the day's carries spent, the town day short, the purse short, a hunt running, each with its
//         words; on for a quote the server said may go
//   CC-4  THE PAGE (docs/design/redesign/carry-and-traits-ui.md): the server's Traits after the move and the ranks gained reach the page; what may
//         go stands first (the higher item Level, and so rank, then the cheaper), then what is short of parts or gold, and a piece that can
//         never take it stands apart; a Trait that gains a rank says its new sentence and what it was, one that does not says what the next asks
// ════════════════════════════════════════════════════════════════════════
import { runPureGuard } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const P = '11111111-1111-4111-8111-111111111111';
const ANSWER = {
  ok: true, piece: P, why: null, at: '2026-12-05T12:00:00Z', version: 7,
  work: { need_ms: 3600000, left_ms: 30000000 }, day: { done: 1, max: 60 },
  targets: [
    { base: 'mithril_platebody', quote: { ok: true, il: 60, tier: 3, steps: 7, fee: 57278, parts: [{ ground: 'muster_barrows', need: 4, have: 7 }], bag: 1, storage: 0, take: { urn_shard: 4 },
      traits: [{ id: 'first_rank', rank: 2 }], gained: 1 } },
    { base: 'bronze_platebody', quote: { ok: false, error: 'lower_tier', il: 0, tier: 0, piece_tier: 2 } },
    { base: 'rune_platebody', quote: { ok: false, error: 'short_parts', il: 80, tier: 4, steps: 7, fee: 62041, parts: [{ ground: 'muster_barrows', need: 4, have: 1 }], short: { ground: 'muster_barrows', need: 4, have: 1 } } },
    { base: 'NOT VALID', quote: { ok: true, fee: 1 } },
  ],
};

async function pure(base) {
  const out = [];
  const u = async (p) => import(pathToFileURL(join(base, p)).href);
  const CO = await u('src/session/carry-over.js'), CA = await u('src/shell/windows/inventory/carry.js');
  let now = 1_000_000, gold = 1_000_000;
  const sent = [];
  const answers = [];
  const server = { rpc: async (name, args) => { sent.push([name, args]); return answers.length ? answers.shift() : { ok: true, body: ANSWER }; } };
  const account = { server };
  const record = { version: 7 };
  let loaded = null, resynced = 0;
  const cs = { slot: 0, status: 'ready', record, now: () => now, read: (k) => (k === 'state' ? { gold, gold_v: 1 } : k === 'bank' ? {} : undefined),
    load: async (b) => { loaded = b === undefined ? 'read' : b; return true; }, resync: async () => { resynced++; return true; } };
  const settle = () => new Promise((r) => setTimeout(r, 0));

  /* CC-1 */
  const asked = CO.askCarry(account, cs, P, true, null);
  const pending = CO.carryOf(cs, P);
  if (!asked || !pending.loading || pending.targets.length) out.push('CC-1 before the answer the quote reads ' + JSON.stringify(pending));
  await settle(); await settle();
  const [n0, a0] = sent[0] || [];
  if (n0 !== 'hr_carry_quotes' || JSON.stringify(a0) !== JSON.stringify({ p_slot: 0, p_piece: P })) out.push('CC-1 the read sent ' + JSON.stringify(sent[0]));
  const c = CO.carryOf(cs, P);
  const m = c.targets.find((x) => x.base === 'mithril_platebody');
  if (c.loading || c.off || c.targets.length !== 3 || !m || m.quote.fee !== 57278 || m.quote.il !== 60 || m.quote.parts[0].have !== 7
      || c.work.needMs !== 3600000 || c.work.leftMs !== 30000000 || c.day.done !== 1 || c.day.max !== 60) out.push('CC-1 the answer reads ' + JSON.stringify(c));
  const r = c.targets.find((x) => x.base === 'rune_platebody');
  if (!r || r.quote.ok !== false || r.quote.error !== 'short_parts' || !r.quote.short || r.quote.short.have !== 1) out.push('CC-1 a refused base reads ' + JSON.stringify(r));
  if (CO.askCarry(account, cs, P, false, null)) out.push('CC-1 a second ask at once asked again');
  now += 11000;
  if (CO.askCarry(account, cs, P, false, null)) out.push('CC-1 an ask with nothing owed and nothing moved asked again');
  record.version = 8; now += 6000;
  if (!CO.askCarry(account, cs, P, false, null)) out.push('CC-1 a record newer than the answer asked nothing');
  await settle(); await settle();
  answers.push({ ok: true, body: { ok: false, error: 'rate_limited' } });
  record.version = 9; now += 6000;
  CO.askCarry(account, cs, P, false, null);
  await settle(); await settle();
  const off = CO.carryOf(cs, P);
  if (!off.off || off.why !== 'rate_limited') out.push('CC-1 a refused read reads ' + JSON.stringify({ off: off.off, why: off.why }));

  /* CC-2 (a fresh answer held first) */
  now += 31000;
  CO.askCarry(account, cs, P, true, null);
  await settle(); await settle();
  const held = CO.carryOf(cs, P), tm = held.targets.find((x) => x.base === 'mithril_platebody');
  sent.length = 0;
  const env = { ok: true, version: 10, pieces: { pieces: [], sell_left: 20 } };
  answers.push({ ok: true, body: env });
  const ok = await CO.carryOver(account, cs, P, tm);
  const [n1, a1] = sent[0] || [];
  if (!ok.ok || n1 !== 'hr_carry_over' || JSON.stringify(Object.keys(a1 || {}).sort()) !== JSON.stringify(['p_base', 'p_fee', 'p_idem', 'p_piece', 'p_slot'])
      || a1.p_slot !== 0 || a1.p_piece !== P || a1.p_base !== 'mithril_platebody' || a1.p_fee !== 57278 || !/^[0-9a-f-]{36}$/.test(String(a1.p_idem))) out.push('CC-2 the press sent ' + JSON.stringify(sent[0]));
  if (loaded !== env) out.push('CC-2 an ok press did not take its answer as the character (' + JSON.stringify(loaded) + ')');
  if (!CO.carryOf(cs, P).loading) out.push('CC-2 the quote an ok press spent is still held');
  /* a refusal with a fresh quote: the base's row takes it, the hero is re-read once */
  now += 6000;
  CO.askCarry(account, cs, P, true, null);
  await settle(); await settle();
  const t2 = CO.carryOf(cs, P).targets.find((x) => x.base === 'mithril_platebody');
  answers.push({ ok: true, body: { ok: false, error: 'quote_changed', fee: 60000, quote: { ok: true, il: 60, tier: 3, steps: 7, fee: 60000, parts: [{ ground: 'muster_barrows', need: 4, have: 7 }], bag: 1, storage: 0, traits: [{ id: 'first_rank', rank: 2 }], gained: 1 } } });
  const before = resynced;
  const ref = await CO.carryOver(account, cs, P, t2);
  const t3 = CO.carryOf(cs, P).targets.find((x) => x.base === 'mithril_platebody');
  if (ref.ok || ref.error !== 'quote_changed' || !t3 || t3.quote.fee !== 60000 || resynced !== before + 1) out.push('CC-2 a refused press answered ' + JSON.stringify(ref) + ', the row reads ' + JSON.stringify(t3 && t3.quote) + ', ' + (resynced - before) + ' re-read(s)');
  sent.length = 0;
  /* (a refused base with a fee on it: parts short) */
  const no = await CO.carryOver(account, cs, P, CO.carryOf(cs, P).targets.find((x) => x.base === 'rune_platebody'));
  if (no.ok || sent.length) out.push('CC-2 a base the server refused was sent');

  /* CC-3 */
  const st = { cs };
  const o = { locked: false, lockWhy: '' };
  const fresh = CO.carryOf(cs, P), goodT = fresh.targets.find((x) => x.base === 'mithril_platebody');
  if (!goodT) return [...out, 'CC-2 the held quote is gone after a press that should have sent nothing'];
  const good = goodT.quote;
  const why = (cc, q, oo = o) => CA.carryOffWhy(st, cc, q, oo);
  if (why(fresh, good) !== '') out.push('CC-3 a quote the server said may go reads off: ' + why(fresh, good));
  const offs = [
    ['the ask out', why({ ...fresh, loading: true }, good)],
    ['a refused read', why({ ...fresh, off: true, why: 'rate_limited' }, good)],
    ['the piece worn', why({ ...fresh, pieceWhy: 'piece_worn' }, good)],
    ['a lower tier', why(fresh, fresh.targets.find((x) => x.base === 'bronze_platebody').quote)],
    ['parts short', why(fresh, fresh.targets.find((x) => x.base === 'rune_platebody').quote)],
    ['the day\'s carries spent', why({ ...fresh, day: { done: 60, max: 60 } }, good)],
    ['the town day short', why({ ...fresh, work: { needMs: 3600000, leftMs: 60000 } }, good)],
    ['a hunt running', why(fresh, good, { locked: true, lockWhy: 'Hunting' })],
  ];
  for (const [name, w] of offs) if (!w) out.push('CC-3 ' + name + ' leaves Carry over on');
  gold = 100;
  if (!why(fresh, good)) out.push('CC-3 a purse short of the fee leaves Carry over on');
  const short = why(fresh, fresh.targets.find((x) => x.base === 'rune_platebody').quote);
  if (short !== 'You need 3 more parts.') out.push('CC-3 parts short reads ' + JSON.stringify(short));
  /* CC-4 */
  if (JSON.stringify(good.traits) !== JSON.stringify([{ id: 'first_rank', rank: 2 }]) || good.gained !== 1) out.push('CC-4 the Traits after the move read ' + JSON.stringify([good.traits, good.gained]));
  gold = 60000;
  const q = (base, il, fee, rank, more = {}) => ({ base, quote: { ok: true, il, fee, traits: [{ id: 'first_rank', rank }], parts: [], ...more } });
  const rows = CA.carryRows(st, { targets: [q('a', 60, 500, 2), q('b', 80, 70000, 3), q('c', 40, 400, 2), q('d', 60, 300, 2), q('e', 80, 900, 3), q('f', 80, 800, 3, { ok: false, error: 'short_parts' }), q('g', 0, null, 1, { ok: false, error: 'lower_tier' })] });
  const order = rows.go.map((x) => x.base + (x.state ? ':' + x.state : '')).join(' ');
  if (order !== 'e d a c f:parts b:gold') out.push('CC-4 the rows stand ' + order);
  if (rows.cant.map((x) => x.base).join() !== 'g') out.push('CC-4 the pieces that can never take it read ' + rows.cant.map((x) => x.base).join());
  const up = CA.traitHtml({ id: 'first_rank', rank: 3 }, 1), same = CA.traitHtml({ id: 'first_rank', rank: 2 }, 2), top = CA.traitHtml({ id: 'first_rank', rank: 3 }, 3);
  if ((up.match(/is-new/g) || []).length !== 2 || !/Up from \S*\d/.test(up) || /needs Item Level/.test(up)) out.push('CC-4 a Trait going from I to III reads ' + up);
  if (/is-new|Up from/.test(same) || !same.includes('Rank III needs Item Level 80 or higher.')) out.push('CC-4 a Trait that stays at II reads ' + same);
  if (/is-new|Up from|needs Item Level/.test(top)) out.push('CC-4 a Trait at its top rank reads ' + top);
  return out;
}

const MUTANTS = [
  ['the read names more than the piece', 'src/session/carry-over.js', "{ p_slot: cs.slot, p_piece: piece }", "{ p_slot: cs.slot, p_piece: piece, p_fee: 0 }"],
  ['every patch asks', 'src/session/carry-over.js', 'if (!owed && h.moved === movedOf(cs)) return false;', ''],
  ['a newer record never asks', 'src/session/carry-over.js', 'const newer = v !== null && (h.version === null || v > h.version);', 'const newer = false;'],
  ['the press sends its own fee', 'src/session/carry-over.js', 'p_fee: q.fee,', 'p_fee: q.fee + 1,'],
  ['a refused base is sent', 'src/session/carry-over.js', '|| !q || q.ok !== true ||', '|| !q ||'],
  ['an ok answer is read again', 'src/session/carry-over.js', 'if (cs.status !== \'closed\') await cs.load(b);', 'if (cs.status !== \'closed\') await cs.load();'],
  ['a spent quote is kept', 'src/session/carry-over.js', 'if (m) m.delete(piece);', ''],
  ['a fresh quote is dropped', 'src/session/carry-over.js', 'if (isObj(b.quote)) replaceQuote(cs, piece, target.base, b.quote);', ''],
  ['a refusal is not re-read', 'src/session/carry-over.js', 'await afterRefusal(cs, ans);   // the screen', 'void ans;   // the screen'],
  ['on while the ask is out', 'src/shell/windows/inventory/carry.js', "if (c.loading) return t('carry.asking');", ''],
  ['on after a refusal', 'src/shell/windows/inventory/carry.js', 'if (c.off) return refusalWords(c.why);', ''],
  ['on for a worn piece', 'src/shell/windows/inventory/carry.js', 'if (c.pieceWhy) return refusalWords(c.pieceWhy);', ''],
  ['on for a refused base', 'src/shell/windows/inventory/carry.js', '  if (!q.ok) return', '  if (false) return'],
  ['on past the day\'s carries', 'src/shell/windows/inventory/carry.js', "if (c.day.max !== null && c.day.done >= c.day.max) return refusalWords('carry_day_cap');", ''],
  ['on past the town day', 'src/shell/windows/inventory/carry.js', "if (c.work.needMs !== null && c.work.leftMs !== null && c.work.leftMs < c.work.needMs) return t('carry.no_work');", ''],
  ['on with the purse short', 'src/shell/windows/inventory/carry.js', "if (purseShort(st.cs, q.fee)) return t('carry.short_gold', { gold: gold(q.fee - (goldOf(st.cs) || 0)) });", ''],
  ['on in a hunt', 'src/shell/windows/inventory/carry.js', 'if (o.locked) return o.lockWhy;', ''],
  ['the Traits after the move are dropped', 'src/session/carry-over.js', 'traits: traitsOf(', 'traits: [].concat && (() => [])('],
  ['the rows are not sorted', 'src/shell/windows/inventory/carry.js', 'b.quote.il - a.quote.il ||', ''],
  ['a short row stands first', 'src/shell/windows/inventory/carry.js', 'Number(!!a.state) - Number(!!b.state) ||', ''],
  ['a piece that can never take it is offered', 'src/shell/windows/inventory/carry.js', "q.ok || q.error === 'short_parts'", 'true'],
  ['a gained rank is not marked', 'src/shell/windows/inventory/carry.js', '{ from: was, label', '{ label'],
  ['the next rank is never said', 'src/shell/windows/inventory/carry.js', 'next <= RANKS ?', 'false ?'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/carry-over-client.mjs', pure, mutants: MUTANTS,
  green: 'Carry-over in the browser: the server\'s quote read, every Carry over off until it confirms, ids and the server\'s fee only' });
