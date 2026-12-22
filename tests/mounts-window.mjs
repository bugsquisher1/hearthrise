#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/mounts-window.mjs — THE MOUNT ROW, PLAYED AGAINST THE REPLAY, AND SEEN BY OTHERS (1568-1570; CLAUDE.md §6 rules 6 and 11).
//
//   node tests/mounts-window.mjs
//
// ci-step: db-replay-16 | Town mounts - bought and picked at the server's word, seen in town (1569, 1570)
// ci-run: node tests/mounts-window.mjs
//
// The client half on the real modules (mount-sections.js, mount-intents.js, hero-look.js heroMount, town-presence.js walkerOf,
// character/mount-body.js mountLines, refusal-words.js) and the real server (the replayed chain, PGlite, each verb called as PostgREST calls
// it). The character is a double that holds the envelope it was given, as CharacterSession does.
//   MW-DARK   the switch off: no section, no row, no mount drawn, and a buy is refused in the verb's own words
//   MW-PLAY   the shelf at the server's prices; ONE hr_mount_buy at the seen price; the answer's envelope owns it, this hero rides it, the
//             row reads None and the mount, the purse is down by exactly the price; a reload says the same
//   MW-PICK   None and back, ONE hr_mount_pick each; an unowned mount is refused, in words, and the hero read again once
//   MW-STALE  a moved price is refused (quote_changed) in words and moves no gold
//   MW-SEEN   another player's town read carries the ridden mount and the walker takes it; a mount this build lacks is none
//   MW-WORDS  every refusal the two verbs can answer has its own words
// Exit: 0 green · 1 a red arm · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { bootReplay } from './schema-replay.mjs';
import { MOUNTS } from '../src/data/mounts.js';
import { REFUSAL_VERB_WORDS } from '../src/data/refusal-words.js';
import { mountsOf } from '../src/session/mount-sections.js';
import { pickMount } from '../src/session/mount-intents.js';
import { heroMount } from '../src/session/hero-look.js';
import { walkerOf } from '../src/session/town-presence.js';
import { mountLines } from '../src/shell/windows/character/mount-body.js';
import { refusalText } from '../src/shell/intent-words.js';

/* the shop's press is the shop lane's (hr_mount_buy, no client caller yet): the verb as the server answers it, its envelope taken */
async function buyMount(account, cs, p_mount, p_price) {
  const r = await account.server.rpc('hr_mount_buy', { p_slot: cs.slot, p_mount, p_price, p_idem: crypto.randomUUID() }), b = r.body || {};
  if (b.ok !== true) return { ok: false, error: b.error, verb: 'mount_buy' };
  await cs.load(b);
  return { ok: true, gold: b.charged.gold };
}

const UID = '000000c0-0000-4000-a000-00000000a2f1';
const [A, B] = MOUNTS;
const GOLD = 1000000;
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; };

/* As PostgREST calls it: the JWT subject set and `set role authenticated`, in a savepoint. */
async function as(db, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [UID, JSON.stringify({ sub: UID, role: 'authenticated' })]);
  await db.query('savepoint mw_as');
  await db.exec('set role authenticated');
  try { const v = await one(db, sql, params); await db.exec('reset role'); await db.query('release savepoint mw_as'); return v; }
  catch (e) { await db.query('rollback to savepoint mw_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}

async function session(db, open) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [UID]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'mounts-window test') on conflict (user_id) do nothing", [UID]);
  const v = await as(db, 'select public.hr_create_character(0)', []);
  if (!v || v.ok !== true) throw new Error('hr_create_character answered ' + JSON.stringify(v).slice(0, 200));
  await db.query("insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, 'Ridermere', public.hr_canon_display_name('Ridermere'))", [UID]);
  await db.query('update public.account_wallet set gold = $2 where user_id = $1', [UID, GOLD]);
  if (open) await db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id = 'mounts'");
  const rpcs = [];
  const cs = {
    slot: 0, status: 'open', env: null, resyncs: 0,
    read(k) { return this.env ? this.env[k] : undefined; },
    async load(held) { this.env = held || await as(db, 'select public.hr_load(0)', []); return true; },
    async resync() { this.resyncs++; return this.load(); },
  };
  const account = { characters: () => [cs], server: { rpc: async (name, a) => {
    rpcs.push({ name, a });
    const body = name === 'hr_mount_buy' ? await as(db, 'select public.hr_mount_buy($1, $2, $3::bigint, $4::uuid)', [a.p_slot, a.p_mount, a.p_price, a.p_idem])
      : name === 'hr_mount_pick' ? await as(db, 'select public.hr_mount_pick($1, $2)', [a.p_slot, a.p_mount]) : { thrown: 'not in this test' };
    return body && body.thrown ? { ok: false, error: 'http', status: 400 } : { ok: true, body };
  } } };
  await cs.load();
  if (!cs.env || cs.env.ok !== true) throw new Error('hr_load answered ' + JSON.stringify(cs.env).slice(0, 200));
  return { cs, account, rpcs };
}
const purse = async (db) => Number(await one(db, 'select gold::text from public.account_wallet where user_id = $1', [UID]));
const lines = (cs) => mountLines(mountsOf(cs)).map((l) => (l.on ? '*' : '') + l.name).join(' | ');

const ARMS = {
  async 'MW-DARK'(db, ok) {
    const { cs, account } = await session(db, false);
    ok(mountsOf(cs) === null && lines(cs) === '' && heroMount(cs) === null, 'a dark account reads ' + JSON.stringify(mountsOf(cs)));
    const r = await buyMount(account, cs, A.id, A.price);
    ok(!r.ok && r.error === 'mounts_closed' && refusalText(r, cs) === REFUSAL_VERB_WORDS.mount_buy.mounts_closed, 'a dark buy answered ' + JSON.stringify(r));
    ok(await purse(db) === GOLD, 'a dark buy moved gold');
  },
  async 'MW-PLAY'(db, ok) {
    const { cs, account, rpcs } = await session(db, true);
    const m = mountsOf(cs);
    ok(m && m.owned.length === 0 && m.riding === null && JSON.stringify(m.mounts.map((x) => [x.id, x.price])) === JSON.stringify(MOUNTS.map((x) => [x.id, x.price])), 'the shelf reads ' + JSON.stringify(m));
    ok(lines(cs) === '', 'the row shows before a mount is owned: ' + lines(cs));
    const r = await buyMount(account, cs, A.id, m.mounts[0].price);
    ok(r.ok && r.gold === A.price && rpcs.length === 1 && rpcs[0].a.p_price === A.price, 'the buy answered ' + JSON.stringify(r) + ' after ' + rpcs.length + ' calls');
    ok(heroMount(cs) === A.id && lines(cs) === 'None | *' + A.name, 'after the buy the row reads ' + lines(cs) + ', the hero rides ' + heroMount(cs));
    ok(await purse(db) === GOLD - A.price && Number(cs.read('state').gold) === GOLD - A.price, 'the purse holds ' + await purse(db));
    await cs.load();
    ok(heroMount(cs) === A.id, 'a reload loses the mount');
  },
  async 'MW-PICK'(db, ok) {
    const { cs, account, rpcs } = await session(db, true);
    await buyMount(account, cs, A.id, A.price);
    rpcs.length = 0;
    ok((await pickMount(account, cs, null)).ok && heroMount(cs) === null && lines(cs) === '*None | ' + A.name, 'None reads ' + lines(cs));
    ok((await pickMount(account, cs, A.id)).ok && heroMount(cs) === A.id && rpcs.length === 2, 'the owned mount reads ' + lines(cs));
    const n = cs.resyncs, no = await pickMount(account, cs, B.id);
    ok(!no.ok && no.error === 'mount_not_owned' && refusalText(no, cs) === REFUSAL_VERB_WORDS.mount_pick.mount_not_owned, 'an unowned mount answered ' + JSON.stringify(no));
    ok(cs.resyncs === n + 1 && heroMount(cs) === A.id, 'the refusal read the hero ' + (cs.resyncs - n) + ' times');
  },
  async 'MW-STALE'(db, ok) {
    const { cs, account } = await session(db, true);
    const r = await buyMount(account, cs, A.id, A.price + 1);
    ok(!r.ok && r.error === 'quote_changed' && refusalText(r, cs) === REFUSAL_VERB_WORDS.mount_buy.quote_changed, 'a moved price answered ' + JSON.stringify(r));
    ok(await purse(db) === GOLD && mountsOf(cs).owned.length === 0, 'a stale press moved gold or a mount');
  },
  async 'MW-SEEN'(db, ok) {
    const { cs, account } = await session(db, true);
    const seen = async () => ({ id: '000000c0-0000-4000-a000-00000000a2f2', slot: 0, name: 'Peer', x: 5, y: 5, gx: 5, gy: 5, dir: 's', ...await one(db, 'select public.hr_town_look($1, 0)', [UID]) });
    ok(walkerOf(await seen()).mount === null, 'a hero with none is seen riding');
    await buyMount(account, cs, B.id, B.price);
    ok(walkerOf(await seen()).mount === B.id, 'the walker rides ' + walkerOf(await seen()).mount);
    ok(walkerOf({ ...await seen(), mount: 'no_such_mount' }).mount === null, 'a mount this build lacks is ridden');
  },
  async 'MW-WORDS'(db, ok) {
    for (const [verb, fn] of [['mount_buy', 'public.hr_mount_buy(integer,text,bigint,uuid)'], ['mount_pick', 'public.hr_mount_pick(integer,text)']]) {
      const src = await one(db, 'select prosrc from pg_proc where oid = $1::regprocedure', [fn]);
      const codes = new Set([...src.matchAll(/'error',\s*'([a-z_]+)'/g)].map((m) => m[1]));
      ok(codes.size >= 3, fn + ' names ' + codes.size + ' refusals: the reader has gone stale');
      const fallback = refusalText({ ok: false, error: 'zz_no_such_code', verb }, null);
      for (const c of codes) ok(refusalText({ ok: false, error: c, verb }, null) !== fallback, verb + ' says nothing of its own for ' + c);
    }
  },
};

const { db, failure } = await bootReplay();
if (failure) { console.error('mounts-window: HARNESS replay failed: ' + JSON.stringify(failure).slice(0, 400)); process.exit(2); }
let red = 0;
for (const [name, arm] of Object.entries(ARMS)) {
  const bad = [];
  await db.exec('begin');
  try { await arm(db, (c, m) => { if (!c) bad.push(m); }); } catch (e) { bad.push('threw ' + (e && e.stack || e)); } finally { await db.exec('rollback'); }
  console.log(`  ${bad.length ? '✗' : '✓'} ${name}${bad.map((b) => '\n      ' + b).join('')}`);
  red += bad.length ? 1 : 0;
}
console.log(red ? `mounts-window: RED — ${red}` : `mounts-window: green (${Object.keys(ARMS).length} arms)`);
await db.close();
process.exit(red ? 1 : 0);
