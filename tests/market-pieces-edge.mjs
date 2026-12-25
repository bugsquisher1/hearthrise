#!/usr/bin/env node
// tests/market-pieces-edge.mjs — A SINGLE PIECE ON THE WEIGHHOUSE THROUGH THE EDGE (hr-accrue market.js + 1271-market-pieces.sql,
// lane/market-pieces, backend-architect, 2026-12-15; the transport half of tests/market-pieces-db.mjs).
//
//   node tests/market-pieces-edge.mjs            the guard
//   node tests/market-pieces-edge.mjs --mutate   the proof: each planted defect in the edge bytes turns its leg red
//
// THE CLAIM: the edge reads only the piece verbs' own fields, inside the server's bounds, refuses every other shape BY NAME with
// zero statements, never settles a hero for a piece (a piece is the account's), forwards the bounded arguments in the RPC's own
// order, and names each press by the RPC's own player_intents key, so a press refused at the gate after its key was decided
// answers that decision instead of a second trade. Through the real request.js -> market.js -> hr_market_piece_* path (the whole
// chain in PGlite, every statement as `hr_engine`):
//   PE-0 the wire, no database: the three verbs parsed and registered; readMarket's piece, ask, max, slot and rarity bounded as the
//        tables' CHECKs are; a hostile body keeps only those names.
//   PE-1 a shape refusal costs ZERO statements.
//   PE-2 list -> browse -> buy -> mine -> cancel through the edge: the gold moves by the locked ask, the piece lands, the browse finds
//        it by slot and rarity; a buy that also carries an `ask` is answered as one without it.
//   PE-3 the press names its key as the RPC does: a list and a buy resent with their key, refused at the edge gate, answer the
//        stored decision (hr_press_decided) and move nothing.
//   PE-4 a piece write never settles: its statements are the edge gate (hr_rate_gate) and the one RPC, nothing else.
//   PE-5 index.ts dispatches the three verbs with a literal argument list (no spread of the intent).
//
// mutant-anchors: supabase/functions/hr-accrue/market.js supabase/functions/hr-accrue/request.js supabase/functions/hr-accrue/index.ts
// ci-step: db-replay-14 | Market pieces edge - the three piece verbs through hr-accrue, their keys and their shapes (1271)
// ci-run: node tests/market-pieces-edge.mjs
// ci-run: node tools/mutant-gate.mjs node tests/market-pieces-edge.mjs --mutate
import { readFile, writeFile, mkdtemp, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';
import { plantEdgeDir } from './_fuel-runs.mjs';
import { UID, fixture, jsBand, cutOf } from './market-pieces-db.mjs';

const MIG = 'supabase/migrations/1271-market-pieces.sql';
const RARITY_MIG = 'supabase/migrations/2672-hearth-molds.sql';   // the listing's rarity CHECK as it stands
const idem = () => crypto.randomUUID();
const short = (v) => JSON.stringify(v).slice(0, 220);

/** The edge modules: the repo's own bytes, or a patched temp copy (the edge and src at the same depth). */
async function loadModules(patches = []) {
  let base = ROOT;
  if (patches.length) {
    base = await mkdtemp(join(tmpdir(), 'hr-mkt-pieces-edge-'));
    await cp(join(ROOT, 'supabase', 'functions'), join(base, 'supabase', 'functions'), { recursive: true });
    await cp(join(ROOT, 'src'), join(base, 'src'), { recursive: true });
    for (const [file, find, repl] of patches) {
      const src = (await readFile(join(base, file), 'utf8')).replace(/\r\n/g, '\n');
      const n = src.split(find).length - 1;
      if (n !== 1) throw new Error(`HARNESS: the anchor matched ${n} times in ${file}: ${find.slice(0, 80)}`);
      await writeFile(join(base, file), src.replace(find, () => repl), 'utf8');
    }
  }
  await plantEdgeDir(join(base, 'supabase', 'functions', 'hr-accrue'));
  const bust = `?t=${Date.now()}${Math.random()}`;
  const imp = (f) => import(pathToFileURL(join(base, f)).href + bust);
  return {
    base,
    req: await imp('supabase/functions/hr-accrue/request.js'),
    it: await imp('supabase/functions/hr-accrue/intents.js'),
    mk: await imp('supabase/functions/hr-accrue/market.js'),
  };
}

async function edgeCase(patches) {
  const problems = [];
  const bad = (m) => problems.push(m);
  const mods = await loadModules(patches);
  const { req, it, mk } = mods;
  const VERBS = ['market_piece_list', 'market_piece_buy', 'market_pieces'];

  /* PE-0 THE WIRE */
  for (const v of VERBS) if (!req.VERBS.includes(v) || !it.isKnownVerb(v)) bad(`PE-0 ${v} is not a verb the edge parses and the registry describes`);
  const reg = (v) => JSON.stringify(it.INTENT_REGISTRY[v]);
  for (const v of ['market_piece_list', 'market_piece_buy']) {
    if (reg(v) !== JSON.stringify({ bucket: 'shop', needsKey: true, collectsFirst: false })) bad(`PE-0 the ${v} row is ${reg(v)}`);
  }
  if (reg('market_pieces') !== JSON.stringify({ bucket: 'market_read', needsKey: false, collectsFirst: false })) bad(`PE-0 the market_pieces row is ${reg('market_pieces')}`);
  for (const k of ['piece', 'ask', 'max', 'slot', 'rarity']) if (!req.MARKET_KEYS.includes(k)) bad(`PE-0 MARKET_KEYS has no ${k}`);
  const sql = (await readFile(join(ROOT, MIG), 'utf8')).replace(/\r\n/g, '\n');
  const rarities = await readFile(join(ROOT, RARITY_MIG), 'utf8');
  if (!rarities.includes(`add constraint market_piece_listings_rarity_check check (rarity in (${req.PIECE_RARITIES.map((r) => `'${r}'`).join(', ')}));`)) bad('PE-0 PIECE_RARITIES is not market_piece_listings.rarity\'s CHECK');
  if (!sql.includes('ask         bigint not null check (ask > 0 and ask <= 1000000000)') || req.MAX_MARKET_PRICE !== 1e9) bad('PE-0 MAX_MARKET_PRICE is not market_piece_listings.ask\'s CHECK');
  if (!sql.includes("piece_slot  text not null check (piece_slot ~ '" + req.PIECE_SLOT_RE.source + "')")) bad('PE-0 PIECE_SLOT_RE is not market_piece_listings.piece_slot\'s CHECK');
  const P = (verb, market) => req.parseIntent({ verb, intentId: idem(), market }).market;
  const u = idem();
  const h = P('market_piece_list', { piece: u, ask: 10, price: 1, gold: 9, seller: 'x', name: 'y', qty: 3 });
  if (!h || Object.keys(h).sort().join(',') !== 'ask,piece,qty') bad(`PE-0 readMarket kept ${h && Object.keys(h)}`);
  if (P('market_piece_list', { piece: '{' + u + '}' }).piece !== null || P('market_piece_list', { piece: u.replace(/-/g, '') }).piece !== null
      || P('market_piece_list', { piece: u.toUpperCase() }).piece !== u || P('market_piece_list', { piece: 7 }).piece !== null) bad('PE-0 readMarket\'s piece is not a canonical uuid');
  for (const k of ['ask', 'max']) {
    if (P('market_piece_buy', { [k]: '1e9' })[k] !== null || P('market_piece_buy', { [k]: 1.5 })[k] !== null || P('market_piece_buy', { [k]: 0 })[k] !== null
        || P('market_piece_buy', { [k]: 1e9 + 1 })[k] !== null || P('market_piece_buy', { [k]: 1e9 })[k] !== 1e9) bad(`PE-0 readMarket admitted a string, a fraction, zero or an out-of-range ${k}`);
  }
  if (P('market_pieces', { rarity: 'legendary' }).rarity !== null || P('market_pieces', { rarity: 'very_rare' }).rarity !== 'very_rare'
      || P('market_pieces', { rarity: ['rare'] }).rarity !== null) bad('PE-0 readMarket admitted a rarity the listings cannot have');
  if (P('market_pieces', { trait: 'First Rank' }).trait !== null || P('market_pieces', { trait: ['first_rank'] }).trait !== null || P('market_pieces', { min_rank: '2' }).min_rank !== null
      || P('market_pieces', { trait: 'first_rank' }).trait !== 'first_rank' || P('market_pieces', { min_rank: 2 }).min_rank !== 2) bad('PE-0 readMarket admitted a Trait or a rank no piece can have');
  if (P('market_pieces', { slot: 'Body!' }).slot !== null || P('market_pieces', { slot: 'x'.repeat(33) }).slot !== null
      || P('market_pieces', { slot: 'body' }).slot !== 'body') bad('PE-0 readMarket admitted a slot no piece can have');

  /* THE DATABASE: the chain end, every statement as hr_engine, counted and recorded */
  const { db } = await bootReplay();
  try {
    const { P: PIECES, cfg, R1 } = await fixture(db);
    const ran = [];
    let gateSays = true;
    const exec = async (text, params) => {
      ran.push(text);
      if (!gateSays && /hr_rate_gate\(/.test(text)) return [{ allowed: false }];
      await db.exec('set role hr_engine');
      try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
    };
    /* index.ts's dispatch, field by field (PE-5 grades the real one against this) */
    const route = {
      market_piece_list: (o, i) => mk.runMarketPieceList({ ...o, intentId: i.intentId, market: i.market }),
      market_piece_buy: (o, i) => mk.runMarketPieceBuy({ ...o, intentId: i.intentId, market: i.market }),
      market_pieces: (o, i) => mk.runMarketPieces({ ...o, market: i.market }),
      market_cancel: (o, i) => mk.runMarketCancel({ ...o, intentId: i.intentId, market: i.market }),
      market_mine: (o) => mk.runMarketMine(o),
    };
    const call = async (user, body) => {
      const i = req.parseIntent(JSON.parse(JSON.stringify({ slot: 0, ...body })));
      return route[i.verb]({ exec, user, slot: i.slot }, i);
    };
    const purse = async (x) => Number((await db.query('select public.hr_purse_of($1::uuid) g', [x])).rows[0].g);
    const fresh = () => db.query('delete from public.hr_rate_counters');

    /* PE-1 A SHAPE REFUSAL COSTS ZERO STATEMENTS */
    for (const [label, body, code, field] of [
      ['a list with no key', { verb: 'market_piece_list', market: { piece: PIECES.cheap, ask: 10 } }, 'missing_intent_id'],
      ['a list with no piece', { verb: 'market_piece_list', intentId: idem(), market: { ask: 10 } }, 'bad_request', 'piece'],
      ['a list with a bad piece', { verb: 'market_piece_list', intentId: idem(), market: { piece: 'nope', ask: 10 } }, 'bad_request', 'piece'],
      ['a list with no ask', { verb: 'market_piece_list', intentId: idem(), market: { piece: PIECES.cheap } }, 'bad_price'],
      ['a buy with no listing', { verb: 'market_piece_buy', intentId: idem(), market: { max: 10 } }, 'bad_request', 'listing'],
      ['a buy with no max', { verb: 'market_piece_buy', intentId: idem(), market: { listing: idem() } }, 'bad_price'],
      ['a browse with a bad rarity', { verb: 'market_pieces', market: { rarity: 'legendary' } }, 'bad_request', 'rarity'],
      ['a browse with a bad slot', { verb: 'market_pieces', market: { slot: 'Body!' } }, 'bad_request', 'slot'],
      ['a browse with a bad Trait', { verb: 'market_pieces', market: { trait: 'First Rank' } }, 'bad_request', 'trait'],
      ['a browse with a bad rank', { verb: 'market_pieces', market: { min_rank: 0 } }, 'bad_request', 'min_rank'],
      ['a browse with a bad cursor', { verb: 'market_pieces', market: { after: 'Not A Cursor' } }, 'bad_request', 'after'],
    ]) {
      ran.length = 0;
      let r;
      try { r = await call(UID.S, body); } catch (e) { bad(`PE-1 ${label}: a statement ran and threw (${String(e && e.message).slice(0, 80)})`); continue; }
      if (r.status !== 400 || r.body.error !== code || (field && (!r.body.detail || r.body.detail.field !== field)) || ran.length) {
        bad(`PE-1 ${label}: ${r.status} ${short(r.body)} after ${ran.length} statement(s), want 400 ${code}${field ? ' ' + field : ''} and none`);
      }
    }

    /* PE-2 THROUGH THE EDGE */
    await fresh();
    const F = jsBand(cfg, 'rare', R1).floor;
    const ASK = F + 100;
    const listKey = idem();
    ran.length = 0;
    const l = await call(UID.S, { verb: 'market_piece_list', intentId: listKey, market: { piece: PIECES.cheap, ask: ASK } });
    if (l.status !== 200 || !l.body.receipt || l.body.receipt.piece !== PIECES.cheap || Number(l.body.receipt.ask) !== ASK) { bad('PE-2 the list answered ' + l.status + ' ' + short(l.body)); return problems; }
    const listing = l.body.receipt.listing_id;
    /* PE-4 a piece write: the edge's boolean gate (never the gate + state read of a settle), then the RPC, nothing else */
    if (ran.length !== 2 || ran[0] !== mk.MARKET_SQL.gate || !/hr_market_piece_list\(/.test(ran[1])) bad('PE-4 the list ran ' + ran.map((t) => (t.match(/public\.(\w+)/) || [])[1]).join(', '));
    const b = await call(UID.B, { verb: 'market_pieces', market: { slot: 'body', rarity: 'rare', limit: 50 } });
    if (b.status !== 200 || !Array.isArray(b.body.pieces) || !b.body.pieces.some((r) => r.listing_id === listing && Number(r.ask) === ASK)) bad('PE-2 the browse by slot and rarity answered ' + short(b.body));
    /* R1 is First Rank at rank 1: the Trait finds the listing, a rank above it and another Trait do not */
    for (const [market, found] of [[{ trait: 'first_rank' }, true], [{ trait: 'first_rank', min_rank: 2 }, false], [{ trait: 'second_rank' }, false]]) {
      const t = await call(UID.B, { verb: 'market_pieces', market });
      if (t.status !== 200 || !t.body.by_trait || t.body.by_trait.trait !== market.trait || t.body.by_trait.min_rank !== (market.min_rank || 1) || t.body.pieces.some((r) => r.listing_id === listing) !== found) bad(`PE-2 the browse by ${short(market)} answered ${short(t.body)}`);
    }
    const b0 = await purse(UID.B); const s0 = await purse(UID.S);
    const buyKey = idem();
    ran.length = 0;
    const y = await call(UID.B, { verb: 'market_piece_buy', intentId: buyKey, market: { listing, max: ASK + 900, ask: 1 } });
    if (y.status !== 200 || !y.body.receipt || y.body.receipt.piece !== PIECES.cheap) { bad('PE-2 the buy (carrying a stray ask) answered ' + y.status + ' ' + short(y.body)); return problems; }
    if (ran.length !== 2 || ran[0] !== mk.MARKET_SQL.gate || !/hr_market_piece_buy\(/.test(ran[1])) bad('PE-4 the buy ran ' + ran.map((t) => (t.match(/public\.(\w+)/) || [])[1]).join(', '));
    if (await purse(UID.B) !== b0 - ASK || await purse(UID.S) !== s0 + ASK - cutOf(cfg, ASK)) bad(`PE-2 the gold moved buyer ${await purse(UID.B) - b0}, seller ${await purse(UID.S) - s0}`);
    const owner = (await db.query('select user_id from public.trait_pieces where id = $1', [PIECES.cheap])).rows[0];
    if (!owner || owner.user_id !== UID.B) bad('PE-2 the bought piece is not the buyer\'s');
    const m = await call(UID.S, { verb: 'market_mine' });
    if (m.status !== 200 || !Array.isArray(m.body.pieces) || !(m.body.history || []).some((h) => h.what === 'sold' && h.piece && h.piece.id === PIECES.cheap)) bad('PE-2 mine answered ' + short(m.body));
    const l2 = await call(UID.S, { verb: 'market_piece_list', intentId: idem(), market: { piece: PIECES.dear, ask: ASK } });
    const c = l2.body.receipt ? await call(UID.S, { verb: 'market_cancel', intentId: idem(), market: { listing: l2.body.receipt.listing_id } }) : null;
    if (!c || c.status !== 200 || !c.body.receipt || c.body.receipt.to !== 'pieces') bad('PE-2 the piece cancel answered ' + short(c && c.body));

    /* PE-3 THE PRESS NAMES ITS KEY AS THE RPC DOES: refused at the gate, a decided key answers its decision */
    const before = JSON.stringify([await purse(UID.B), await purse(UID.S), (await db.query('select count(*)::int n from public.market_piece_sales')).rows[0].n]);
    gateSays = false;
    const ry = await call(UID.B, { verb: 'market_piece_buy', intentId: buyKey, market: { listing, max: ASK + 900 } });
    const rl = await call(UID.S, { verb: 'market_piece_list', intentId: listKey, market: { piece: PIECES.cheap, ask: ASK } });
    gateSays = true;
    if (ry.status !== 200 || ry.body.replayed !== true || !ry.body.decided || ry.body.decided.piece !== PIECES.cheap) bad('PE-3 a decided buy resent past the gate answered ' + ry.status + ' ' + short(ry.body));
    if (rl.status !== 200 || rl.body.replayed !== true || !rl.body.decided || rl.body.decided.listing_id !== listing) bad('PE-3 a decided list resent past the gate answered ' + rl.status + ' ' + short(rl.body));
    const after = JSON.stringify([await purse(UID.B), await purse(UID.S), (await db.query('select count(*)::int n from public.market_piece_sales')).rows[0].n]);
    if (after !== before) bad('PE-3 a resent press moved something');
  } catch (e) {
    if (/HARNESS/.test(String(e && e.message))) throw e;
    bad('PE-2 THREW ' + String(e && e.message).slice(0, 160));
  } finally { await closeReplays(); }

  /* PE-5 index.ts DISPATCHES EACH VERB WITH A LITERAL ARGUMENT LIST */
  const ts = (await readFile(join(mods.base, 'supabase/functions/hr-accrue/index.ts'), 'utf8')).replace(/\r\n/g, '\n');
  for (const [v, call0] of Object.entries({
    market_piece_list: 'runMarketPieceList({ exec, user, slot, intentId: intent.intentId, market: intent.market })',
    market_piece_buy: 'runMarketPieceBuy({ exec, user, slot, intentId: intent.intentId, market: intent.market })',
    market_pieces: 'runMarketPieces({ exec, user, slot, market: intent.market })',
  })) {
    if (!ts.includes(`if (intent.verb === '${v}') {\n      const out = await ${call0};`)) bad(`PE-5 index.ts does not dispatch ${v} as ${call0}`);
  }
  return problems;
}

/* --mutate: each plants ONE defect in a temp copy of the edge */
const MARKET = 'supabase/functions/hr-accrue/market.js';
const REQUEST = 'supabase/functions/hr-accrue/request.js';
const INDEX = 'supabase/functions/hr-accrue/index.ts';
const MUTANTS = [
  { name: 'the list names its key by its own verb', file: MARKET, find: '    intentId, keyVerb: LIST_VERB, key: [\'piece\', m.piece, m.ask],', repl: '    intentId, key: [\'piece\', m.piece, m.ask],', want: /^PE-3 a decided list/ },
  { name: 'the buy names its key by its own verb', file: MARKET, find: '    intentId, keyVerb: BUY_VERB, key: [m.listing, 1, m.max, \'piece\'],', repl: '    intentId, key: [m.listing, 1, m.max, \'piece\'],', want: /^PE-3 a decided buy/ },
  { name: 'the buy forwards a stray ask as its max', file: MARKET, find: '    args: () => [user, slot, intentId, m.listing, m.max],', repl: '    args: () => [user, slot, intentId, m.listing, m.ask || m.max],', want: /^PE-2 the buy \(carrying a stray ask\)/ },
  { name: 'a piece list settles the hero', file: MARKET, find: 'verb: PIECE_LIST_VERB, touchesBag: false,', repl: 'verb: PIECE_LIST_VERB, touchesBag: true,', want: /^PE-4 the list ran/ },
  { name: 'the browse swaps slot and rarity', file: MARKET, find: "    args: [user, slot, opt('slot'), opt('rarity'), opt('after'), opt('limit'), opt('trait'), opt('min_rank')],", repl: "    args: [user, slot, opt('rarity'), opt('slot'), opt('after'), opt('limit'), opt('trait'), opt('min_rank')],", want: /^PE-2 the browse by slot and rarity/ },
  { name: 'the browse forgets the rank', file: MARKET, find: "opt('trait'), opt('min_rank')],", repl: "opt('trait'), null],", want: /^PE-2 the browse by .*min_rank/ },
  { name: 'the parser reads any Trait', file: REQUEST, find: "(typeof m.trait === 'string' && CATALOGUE_ID_RE.test(m.trait)) ? m.trait : null", repl: 'm.trait', want: /^PE-0 readMarket admitted a Trait/ },
  { name: 'the list checks its shape after the gate', file: MARKET, find: "  if (!m || !m.piece) return shape(PIECE_LIST_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'piece' });",
    repl: "  await exec(GATE_SQL, [user, slot, rateBucketFor(PIECE_LIST_VERB)]);\n  if (!m || !m.piece) return shape(PIECE_LIST_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'piece' });", want: /^PE-1 a list with no piece/ },
  { name: 'the parser reads any rarity', file: REQUEST, find: "  if (own('rarity')) out.rarity = PIECE_RARITIES.includes(m.rarity) ? m.rarity : null;", repl: "  if (own('rarity')) out.rarity = typeof m.rarity === 'string' ? m.rarity : null;", want: /^PE-0 readMarket admitted a rarity/ },
  { name: 'the parser reads any piece id', file: REQUEST, find: "  if (own('piece')) out.piece = readUuid(m.piece);", repl: "  if (own('piece')) out.piece = typeof m.piece === 'string' ? m.piece : null;", want: /^PE-0 readMarket's piece/ },
  { name: 'the parser reads a price string', file: REQUEST, find: "  if (own('max')) out.max = readWhole(m.max, MAX_MARKET_PRICE);", repl: "  if (own('max')) out.max = Number(m.max) || null;", want: /^PE-0 readMarket admitted .* max/ },
  { name: 'index.ts spreads the intent into the buy', file: INDEX, find: '      const out = await runMarketPieceBuy({ exec, user, slot, intentId: intent.intentId, market: intent.market });',
    repl: '      const out = await runMarketPieceBuy({ ...intent, exec, user, slot, intentId: intent.intentId, market: intent.market });', want: /^PE-5 index.ts does not dispatch market_piece_buy/ },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const pick = (process.argv.find((x) => x.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    /* THE FLOOR FIRST (tests/mutation-proof.mjs's contract): a mutant planted into a red tree proves nothing */
    let floor;
    try { floor = await edgeCase([]); } catch (e) { floor = ['THREW ' + String(e && e.message).slice(0, 200)]; }
    if (floor.length) { console.log('  HARNESS the clean baseline is red: ' + floor[0]); process.exitCode = 2; return; }
    console.log('  ok      the clean baseline is green');
    for (const m of list) {
      let got;
      try { got = await edgeCase([[m.file, m.find, m.repl]]); } catch (e) { got = [String(e && e.message).slice(0, 200)]; }
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got.find((p) => m.want.test(p)) || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'market-pieces-edge --mutate: ' + escaped + ' ESCAPED' : 'market-pieces-edge --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await edgeCase([]);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'market-pieces-edge: ' + problems.length + ' FAILED'
    : 'market-pieces-edge: green (PE-0..PE-5: the wire, zero-statement shapes, list -> browse -> buy -> mine -> cancel, decided keys, no settle, literal dispatch)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
