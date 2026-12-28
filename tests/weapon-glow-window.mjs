#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/weapon-glow-window.mjs — THE WEAPON GLOW ROW, PLAYED AGAINST THE REPLAY, AND SEEN BY OTHERS (lane/gl3-glow-client; 12-targets 9.5a,
//   11-build-audit GL-3; CLAUDE.md §6 rules 6 and 11).
//
//   node tests/weapon-glow-window.mjs
//
// ci-step: db-replay-16 | Weapon glow - the Glow row buys and picks at the server's word, and the town and party see it (GL-3)
// ci-run: node tests/weapon-glow-window.mjs
//
// The client half of the glow on the real modules (src/session/weapon-glow-sections.js, weapon-glow-intents.js, hero-look.js heroGlow,
// town-presence.js walkerOf, party-sections.js partyPeopleOf, src/shell/windows/character/glow-body.js glowView, src/data/refusal-words.js)
// and the real server (the replayed chain, PGlite, the verbs called as PostgREST calls them). The character is a test double that holds the
// envelope it was given, as CharacterSession does: load(env) replaces it, resync() re-reads hr_load.
//   WG-PLAY   a new hero's row: None shown, the first tier next at the server's price, Buy on. The press sends ONE hr_weapon_glow_buy at that
//             price; the answer's envelope (rule 11) shows the tier owned AND shown, the next priced, the purse down by exactly the price;
//             the hero's own look (heroGlow) is the tier; a reload says the same
//   WG-PICK   Equip None sends ONE hr_weapon_glow_pick(null): the envelope shows none; Equip the tier shows it again; a tier not owned is
//             refused (glow_not_owned) in the verb's words and re-reads the hero once
//   WG-STALE  a press at a price the server has moved is refused (quote_changed), said in words, moves no gold
//   WG-OFF    Buy is off while a press is out and while the purse is short (with the why); every tier owned says so
//   WG-SEEN   another player's town read (hr_town_look as a walker) and the party's seats carry the shown tier; the readers take it
//   WG-WORDS  every refusal the row can meet has its own words under its verb (no fallback)
// Exit: 0 green · 1 a red arm · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { WEAPON_GLOW } = await mod('src/data/hall-works.js');
const { REFUSAL_VERB_WORDS } = await mod('src/data/refusal-words.js');
const { weaponGlowOf } = await mod('src/session/weapon-glow-sections.js');
const { buyWeaponGlow, pickWeaponGlow } = await mod('src/session/weapon-glow-intents.js');
const { heroGlow } = await mod('src/session/hero-look.js');
const { walkerOf } = await mod('src/session/town-presence.js');
const { partyPeopleOf } = await mod('src/session/party-sections.js');
const { glowView } = await mod('src/shell/windows/character/glow-body.js');
const { refusalText } = await mod('src/shell/intent-words.js');

const UID = '000000c0-0000-4000-a000-00000000a3a1';
const OTHER = '000000c0-0000-4000-a000-00000000a3a2';
const [FIRST, SECOND] = WEAPON_GLOW.gold.map((g) => g.id);
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };
const purseOf = async (db, uid = UID) => Number(await one(db, 'select coalesce((select gold from public.account_wallet where user_id = $1), 0)::text', [uid]));

/* As PostgREST calls it: the JWT subject set and `set role authenticated`, in a savepoint. */
async function as(db, sql, params, uid = UID) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.query('savepoint wg_as');
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint wg_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint wg_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}

async function account(db, gold, uid = UID, name = 'Glowkeep') {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'weapon-glow-window test') on conflict (user_id) do nothing", [uid]);
  const v = await as(db, 'select public.hr_create_character(0)', [], uid);
  if (!v || v.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + JSON.stringify(v).slice(0, 200));
  await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, $2, public.hr_canon_display_name($2))', [uid, name]);
  await db.query('update public.account_wallet set gold = $2::bigint where user_id = $1', [uid, String(gold)]);
}

/* The character double: holds the envelope it was given (CharacterSession's load(held) / resync()). */
async function session(db) {
  const rpcs = [];
  const cs = {
    slot: 0, status: 'open', env: null, resyncs: 0,
    read(k) { return this.env ? this.env[k] : undefined; },
    async load(held) { this.env = held || await as(db, 'select public.hr_load(0)', []); return true; },
    async resync() { this.resyncs++; return this.load(); },
  };
  const acct = {
    characters: () => [cs],
    server: { rpc: async (name, args) => {
      rpcs.push({ name, args });
      let body;
      if (name === 'hr_weapon_glow_buy') body = await as(db, 'select public.hr_weapon_glow_buy($1, $2, $3::bigint, $4::uuid)', [args.p_slot, args.p_tier, String(args.p_price), args.p_idem]);
      else if (name === 'hr_weapon_glow_pick') body = await as(db, 'select public.hr_weapon_glow_pick($1, $2)', [args.p_slot, args.p_tier]);
      else return { ok: false, error: 'not_in_test' };
      return body && body.thrown ? { ok: false, error: 'http', status: 400 } : { ok: true, body };
    } },
  };
  await cs.load();
  return { cs, account: acct, rpcs };
}
const purseIn = (cs) => (cs.env && cs.env.state && Number.isFinite(Number(cs.env.state.gold)) ? Number(cs.env.state.gold) : null);
async function inTx(db, fn) { await db.exec('begin'); try { return await fn(); } finally { await db.exec('rollback'); } }
const stateOf = (v, id) => (v.lines.find((l) => l.id === id) || {}).state;

const ARMS = {
  'WG-PLAY': (db) => inTx(db, async () => {
    const p = [];
    await account(db, 5000000000);
    const { cs, account: acct, rpcs } = await session(db);
    const w = weaponGlowOf(cs);
    const v = glowView(w, purseIn(cs), false);
    if (!w || !w.next || w.next.tier !== FIRST || w.shown !== null || !v.shown || !v.canBuy) { p.push('WG-PLAY a new hero reads ' + JSON.stringify({ w, canBuy: v.canBuy })); return p; }
    if (stateOf(v, null) !== 'shown' || stateOf(v, FIRST) !== 'next' || stateOf(v, SECOND) !== 'later') p.push('WG-PLAY the lines read ' + JSON.stringify(v.lines));
    if (heroGlow(cs) !== null) p.push('WG-PLAY a hero with none draws ' + heroGlow(cs));
    const price = w.next.price, before = purseIn(cs);
    const r = await buyWeaponGlow(acct, cs, FIRST, price);
    if (!r || r.ok !== true || r.gold !== price) { p.push('WG-PLAY the buy answered ' + JSON.stringify(r)); return p; }
    if (rpcs.length !== 1 || rpcs[0].name !== 'hr_weapon_glow_buy' || rpcs[0].args.p_price !== price || rpcs[0].args.p_tier !== FIRST) p.push('WG-PLAY sent ' + JSON.stringify(rpcs));
    const after = weaponGlowOf(cs), v2 = glowView(after, purseIn(cs), false);
    if (!after || after.shown !== FIRST || !after.owned.includes(FIRST) || !after.next || after.next.tier !== SECOND) p.push('WG-PLAY after the buy the row reads ' + JSON.stringify(after));
    if (stateOf(v2, FIRST) !== 'shown' || stateOf(v2, null) !== 'owned' || stateOf(v2, SECOND) !== 'next') p.push('WG-PLAY after the buy the lines read ' + JSON.stringify(v2.lines));
    if (heroGlow(cs) !== FIRST) p.push('WG-PLAY the hero draws ' + heroGlow(cs) + ' after the buy');
    if (purseIn(cs) !== before - price) p.push(`WG-PLAY the envelope's purse reads ${purseIn(cs)}, want ${before - price}`);
    if (await purseOf(db) !== before - price) p.push(`WG-PLAY the server's purse holds ${await purseOf(db)}, want ${before - price}`);
    const reload = await as(db, 'select public.hr_load(0)', []);
    if (!reload || !reload.weapon_glow || reload.weapon_glow.shown !== FIRST) p.push('WG-PLAY a reload reads ' + JSON.stringify(reload && reload.weapon_glow));
    return p;
  }),

  'WG-PICK': (db) => inTx(db, async () => {
    const p = [];
    await account(db, 5000000000);
    const { cs, account: acct, rpcs } = await session(db);
    const w = weaponGlowOf(cs);
    await buyWeaponGlow(acct, cs, FIRST, w.next.price);
    rpcs.length = 0;
    const off = await pickWeaponGlow(acct, cs, null);
    if (!off.ok || rpcs.length !== 1 || rpcs[0].name !== 'hr_weapon_glow_pick' || rpcs[0].args.p_tier !== null) p.push('WG-PICK None answered ' + JSON.stringify({ off, rpcs }));
    if (weaponGlowOf(cs).shown !== null || heroGlow(cs) !== null) p.push('WG-PICK after None the hero shows ' + heroGlow(cs));
    const on = await pickWeaponGlow(acct, cs, FIRST);
    if (!on.ok || weaponGlowOf(cs).shown !== FIRST || heroGlow(cs) !== FIRST) p.push('WG-PICK the owned tier answered ' + JSON.stringify(on) + ', shows ' + heroGlow(cs));
    const resyncs = cs.resyncs;
    const no = await pickWeaponGlow(acct, cs, SECOND);
    if (no.ok !== false || no.error !== 'glow_not_owned' || no.verb !== 'weapon_glow_pick') p.push('WG-PICK a tier not owned answered ' + JSON.stringify(no));
    if (cs.resyncs !== resyncs + 1) p.push('WG-PICK the refusal re-read the hero ' + (cs.resyncs - resyncs) + ' times');
    if (refusalText(no, cs) !== REFUSAL_VERB_WORDS.weapon_glow_pick.glow_not_owned) p.push('WG-PICK the refusal said ' + JSON.stringify(refusalText(no, cs)));
    if (weaponGlowOf(cs).shown !== FIRST) p.push('WG-PICK the refused pick moved the shown tier');
    return p;
  }),

  'WG-STALE': (db) => inTx(db, async () => {
    const p = [];
    await account(db, 5000000000);
    const { cs, account: acct } = await session(db);
    const seen = weaponGlowOf(cs).next;
    const purse = await purseOf(db);
    const r = await buyWeaponGlow(acct, cs, seen.tier, seen.price + 1);
    if (r.ok !== false || r.error !== 'quote_changed' || r.verb !== 'weapon_glow_buy') p.push('WG-STALE a moved price answered ' + JSON.stringify(r));
    if (refusalText(r, cs) !== REFUSAL_VERB_WORDS.weapon_glow_buy.quote_changed) p.push('WG-STALE the refusal said ' + JSON.stringify(refusalText(r, cs)));
    if (await purseOf(db) !== purse || weaponGlowOf(cs).owned.length !== 0) p.push('WG-STALE the stale press moved gold or a glow');
    return p;
  }),

  'WG-OFF': async () => {
    const p = [];
    const w = { owned: [], shown: null, count: 2, level: 1, available: true, why: null, next: { tier: FIRST, price: 1000 } };
    if (!glowView(w, 1000, false).canBuy) p.push('WG-OFF a purse that holds the price has Buy off');
    if (glowView(w, 1000, true).canBuy || glowView(w, 1000, true).canPick) p.push('WG-OFF a control is on while a press is out');
    const short = glowView(w, 999, false);
    if (short.canBuy || !short.why) p.push('WG-OFF a purse one gold short has Buy on or no why');
    const done = glowView({ ...w, owned: [FIRST, SECOND], shown: SECOND, available: false, why: 'glows_complete', next: null }, 1e9, false);
    if (done.canBuy || !done.next || done.lines.some((l) => l.state === 'next' || l.state === 'later')) p.push('WG-OFF every tier owned reads ' + JSON.stringify(done));
    if (glowView(null, 1e9, false).shown) p.push('WG-OFF the row shows with no section');
    /* WG-LATER (playtest 2026-12-01): a later tier names the tier it needs and its price (Steel Glow said nothing) */
    const later = glowView(w, 1000, false).lines.find((l) => l.id === SECOND);
    if (!later || later.state !== 'later' || !/^Needs .+ first \(21,?500 gp\)$/.test(later.note || '')) p.push('WG-LATER the later tier reads ' + JSON.stringify(later));
    return p;
  },

  'WG-SEEN': (db) => inTx(db, async () => {
    const p = [];
    await account(db, 5000000000);
    await account(db, 0, OTHER, 'Lookon');
    const { cs, account: acct } = await session(db);
    const look0 = await one(db, 'select public.hr_town_look($1::uuid, 0)', [UID]);
    if (!look0 || look0.glow !== null) p.push('WG-SEEN a hero with none looks ' + JSON.stringify(look0 && look0.glow));
    await buyWeaponGlow(acct, cs, FIRST, weaponGlowOf(cs).next.price);
    const look = await one(db, 'select public.hr_town_look($1::uuid, 0)', [UID]);
    const walker = walkerOf({ id: UID, slot: 0, x: 2, y: 2, gx: 2, gy: 2, dir: 's', ...look });
    if (!walker || walker.glow !== FIRST) p.push('WG-SEEN a stranger reads the walker ' + JSON.stringify(walker && walker.glow) + ' from ' + JSON.stringify(look));
    const party = await one(db, "insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ('glow_test', $1, 0, 2) returning id", [UID]);
    await db.query("insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 0, 0), ($1, $3, 0, 1)", [party, UID, OTHER]);
    const seats = await one(db, 'select public.hr_social_party_view($1::uuid, 0)', [OTHER]);
    const people = partyPeopleOf({ read: (k) => (k === 'party_people' ? seats : undefined) });
    if (!people.get(0) || people.get(0).glow !== FIRST || !people.get(1) || people.get(1).glow !== null) p.push('WG-SEEN the seats read ' + JSON.stringify(seats));
    return p;
  }),

  'WG-WORDS': async () => {
    const b = REFUSAL_VERB_WORDS.weapon_glow_buy || {}, k = REFUSAL_VERB_WORDS.weapon_glow_pick || {};
    return [...['bad_tier', 'glow_owned', 'unknown_tier', 'glow_out_of_order', 'quote_changed', 'insufficient_gold'].filter((c) => typeof b[c] !== 'string' || !b[c].trim()).map((c) => 'buy ' + c),
      ...['bad_tier', 'glow_not_owned'].filter((c) => typeof k[c] !== 'string' || !k[c].trim()).map((c) => 'pick ' + c)].map((x) => 'WG-WORDS no words for ' + x);
  },
};

async function main() {
  if (!FIRST || !SECOND) { console.error('HARNESS: fewer than two gold glow tiers'); process.exit(2); }
  const { db } = await bootReplay();
  const problems = [];
  for (const [, arm] of Object.entries(ARMS)) problems.push(...await arm(db));
  for (const x of problems) console.log('FAIL  ' + x);
  console.log(problems.length ? 'weapon-glow-window: ' + problems.length + ' FAILED' : `weapon-glow-window: green (${Object.keys(ARMS).length} arms)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
