#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tests/discord-bot.mjs — THE DISCORD BOT (services/discord-bot, 2240-discord-bot.sql): only Discord gets in, it never speaks in a quiet channel, and
// no answer holds a player's private data.
//
//   node tests/discord-bot.mjs            the guard: the shipped handler with the real book, then hr_bot_ask on the replayed chain
//   node tests/discord-bot.mjs --static   the handler alone, no database (seconds)
//   node tests/discord-bot.mjs --mutate   every planted defect must turn its rule red
//
//   DB-SIGNED   a request with no signature, a wrong one, another key's, a changed body, an old timestamp: 401, and nothing is read or asked
//   DB-SHUT     a missing setting (public key, server, quiet list) answers 503; a body past the cap 413; a GET 405
//   DB-PLACE    another server, a DM, a quiet channel and a thread inside one: a line only the asker sees, no lookup; no names suggested there
//   DB-WORDS    every command answers inside Discord's limits, pings nobody, and escapes a name a player chose
//   DB-BOOK     every item listed says where it comes from; every open ground is there; a pick from the list opens that very row
//   DB-SLOW     a database that doesn't answer is said, to the asker alone; the sixteenth press in a minute is held back
//   DB-KEY      hr_bot_ask on the chain: no key set, a wrong key, or a signed-in player: refused. The key's row is closed to every request role
//   DB-FIELDS   a hero's answer holds the listed fields and no id, email, gold, bag, place or second hero
//   DB-HIDDEN   a hero that hides, a banned account and a Game Master read exactly as a name nobody has
//   DB-EVENTS   an event that is only for testers is never listed; one for everyone is
//
// mutant-anchors: services/discord-bot/handler.js services/discord-bot/commands.js supabase/migrations/2240-discord-bot.sql
// ci-step: db-replay-11 | The Discord bot - only Discord gets in, quiet channels stay quiet, no private data in an answer
// ci-run: node tests/discord-bot.mjs
// ci-run: node tools/mutant-gate.mjs node tests/discord-bot.mjs --mutate
// ═════════════════════════════════════════════════════════════════
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { discordBook } from '../tools/lib/discord-book.mjs';
import { OPEN_GROUNDS } from '../src/data/hunt-grounds.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), BOT = join(ROOT, 'services', 'discord-bot');
const MIG = '2240-discord-bot.sql';
const js = JSON.stringify, hex = (b) => Buffer.from(b).toString('hex');
const GUILD = '100000000000000001', QUIET = '100000000000000002', OPEN = '100000000000000003', NOW = Date.parse('2026-12-27T12:00:00Z');
const book = discordBook();

const pair = () => crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const keys = await pair(), other = await pair();
const publicKey = hex(await crypto.subtle.exportKey('raw', keys.publicKey));

async function request(body, o = {}) {
  const text = typeof body === 'string' ? body : js(body), stamp = String(Math.floor((o.at || NOW) / 1000));
  const signature = hex(await crypto.subtle.sign('Ed25519', (o.keys || keys).privateKey, new TextEncoder().encode(stamp + text)));
  return new Request('https://bot.test/', { method: 'POST', body: o.sent || text,
    headers: o.bare ? {} : { 'x-signature-ed25519': o.signature || signature, 'x-signature-timestamp': stamp } });
}
const command = (name, typed, o = {}) => ({ type: o.type || 2, guild_id: o.guild === undefined ? GUILD : o.guild, channel_id: o.channel || OPEN, channel: { id: o.channel || OPEN, parent_id: o.parent },
  member: { user: { id: o.user || '7' } }, data: { name, options: typed === undefined ? [] : [{ name: 'name', type: 3, value: typed }] } });

const ANSWERS = {
  online: { ok: true, players: 6, heroes: 14, by: { hunting: 9, tower: 0, crafting: 3, gathering: 0, training: 0, hearth: 0, town: 2 } },
  events: { ok: true, events: [
    { id: 'christmas', dial: 'xpPm', pm: 1250, scope: ['world'], starts: '2026-12-25T06:00:00Z', ends: '2026-12-29T06:00:00Z' },
    { id: 'christmas_rest', dial: 'xpPm', pm: 1250, scope: ['world'], starts: '2026-12-29T06:00:00Z', ends: '2027-01-02T06:00:00Z' },
    { id: 'mossback', dial: null, pm: 0, scope: ['world'], starts: '2027-01-01T12:00:00Z', ends: '2027-01-04T12:00:00Z' }] },
  hero: { ok: true, name: '__@everyone__', title: 'Rat Catcher', level: 23, role: 'tank', skills: { melee: 21, ranged: 1, magic: 1, defense: 24 },
    gear: [{ slot: 'weapon', item: 'iron_sword', rarity: 'rare', signature: null, traits: [{ id: 'rams_head', rank: 2 }] }, { slot: 'body', item: 'not_an_item', traits: [] }] },
};

async function handlerRules(handle, answer) {
  const out = [], fail = (m) => out.push(m);
  let asked = [];
  const deps = (o = {}) => ({ config: { publicKey, guild: GUILD, quiet: [QUIET], ...o.config }, book, now: () => NOW, ask: async (what, name) => { asked.push([what, name]); return o.down ? { ok: false } : ANSWERS[what]; } });
  const play = async (req, o) => { asked = []; const r = await handle(req, deps(o)); return { status: r.status, body: await r.json() }; };
  const plays = async (c, o) => play(await request(c), o);

  const ping = await play(await request({ type: 1 }));
  if (ping.status !== 200 || js(ping.body) !== '{"type":1}') fail('DB-SIGNED CONTROL: a signed ping answered ' + js(ping));
  const hello = command('online');
  for (const [why, req] of [['no signature', await request(hello, { bare: true })], ['a wrong signature', await request(hello, { signature: '0'.repeat(128) })], ['another key\'s signature', await request(hello, { keys: other })],
    ['a body changed after signing', await request(hello, { sent: js(command('events')) })], ['a six-minute-old request', await request(hello, { at: NOW - 360000 })], ['one from the future', await request(hello, { at: NOW + 360000 })]]) {
    const r = await play(req);
    if (r.status !== 401 || asked.length) fail(`DB-SIGNED ${why} answered ${r.status} and asked ${js(asked)}`);
  }
  for (const [why, config] of [['no public key', { publicKey: '' }], ['no server', { guild: '' }], ['no quiet list', { quiet: [] }]]) {
    const r = await plays(hello, { config });
    if (r.status !== 503 || asked.length) fail(`DB-SHUT ${why} answered ${r.status}`);
  }
  const big = await play(await request(js({ ...hello, pad: 'x'.repeat(40000) })));
  if (big.status !== 413) fail('DB-SHUT a 40 KB body answered ' + big.status);
  if ((await play(new Request('https://bot.test/'))).status !== 405) fail('DB-SHUT a GET was answered');

  for (const [why, o] of [['another server', { guild: '9' }], ['a DM', { guild: null }], ['the quiet channel', { channel: QUIET }], ['a thread in the quiet channel', { parent: QUIET }]]) {
    const r = await plays(command('hero', 'Aldric', o));
    if (!r.body.data || r.body.data.flags !== 64 || asked.length) fail(`DB-PLACE ${why}: ${js(r.body)}, asked ${js(asked)}`);
    const typing = await plays(command('item', 'iron', { ...o, type: 4 }));
    if (typing.body.type !== 8 || typing.body.data.choices.length) fail(`DB-PLACE ${why} was given suggestions`);
  }

  const shown = async (name, typed, o) => (await plays(command(name, typed, { user: name + typed + js(o || '') }), o)).body.data;
  const inLimits = (d, why) => {
    if (js(d.allowed_mentions) !== '{"parse":[]}') fail(`DB-WORDS ${why} can ping`);
    if ((d.content || '').length > 2000 || (!d.content && !(d.embeds || []).length)) fail(`DB-WORDS ${why}: a message of ${(d.content || '').length}`);
    for (const e of d.embeds || []) {
      const all = [e.title, e.description, ...(e.fields || []).flatMap((f) => [f.name, f.value]), e.footer && e.footer.text].filter(Boolean).join('');
      if (!e.title || e.title.length > 256 || (e.description || '').length > 4096 || all.length > 6000 || (e.fields || []).some((f) => !f.name || !f.value || f.value.length > 1024)) fail(`DB-WORDS ${why} is past Discord's limits`);
      if (/undefined|NaN|\[object/.test(all)) fail(`DB-WORDS ${why} reads ${all.slice(0, 200)}`);
    }
    if (/undefined|NaN/.test(d.content || '')) fail(`DB-WORDS ${why} reads ${d.content}`);
    return d;
  };
  const online = inLimits(await shown('online'), '/online');
  if (!/\*\*6 players\*\*.*\*\*14 heroes\*\*/.test(online.content || '') || /Tower/.test(online.content)) fail('DB-WORDS /online says ' + online.content);
  const events = js(inLimits(await shown('events'), '/events'));
  if (events.split('Christmas Event').length !== 2 || !events.includes(`<t:${Date.parse('2027-01-02T06:00:00Z') / 1000}:R>`) || !events.includes('+25% Level XP') || !events.includes('Mossback')) fail('DB-WORDS /events says ' + events);
  const hero = js(inLimits(await shown('hero', 'x'), '/hero'));
  if (hero.includes('__@everyone__') || !hero.includes('Level 23 Tank') || !hero.includes("Iron Sword**: Ram's Head 2") || hero.includes('not_an_item')) fail('DB-WORDS /hero says ' + hero);

  if (book.items.length < 400 || book.items.some((i) => !i.name || !i.from.length)) fail('DB-BOOK an item has no name or no source, of ' + book.items.length);
  const open = Object.values(OPEN_GROUNDS).map((g) => g.hunt).sort();
  if (js(book.grounds.map((g) => g.id).sort()) !== js(open)) fail('DB-BOOK the grounds are not the open ones');
  for (const [name, rows] of [['item', book.items], ['ground', book.grounds]]) for (const row of rows) {
    const said = await answer(deps(), name, row.id);
    if (said.hidden || said.data.embeds[0].title !== row.name) { fail(`DB-BOOK ${row.id} opens ${js(said).slice(0, 120)}`); continue; }
    inLimits({ ...said.data, allowed_mentions: { parse: [] } }, row.id);
  }
  const list = (await plays(command('item', 'iron sw', { type: 4 }))).body.data.choices;
  if (!list.length || list.length > 25 || list[0].value !== 'iron_sword') fail('DB-BOOK "iron sw" suggests ' + js(list.slice(0, 3)));
  if ((await plays(command('ground', '', { type: 4 }))).body.data.choices.length !== Math.min(25, open.length)) fail('DB-BOOK an empty box does not list the grounds');
  const typed = js(await shown('ground', 'the sewer')), none = await shown('item', 'zzzz');
  if (!typed.includes('The Sewer') || none.flags !== 64) fail('DB-BOOK a typed name: ' + typed.slice(0, 80) + ' / ' + js(none));

  for (const name of ['online', 'events', 'hero']) { const d = await shown(name, 'x', { down: true }); if (d.flags !== 64 || !/didn't answer/.test(d.content)) fail(`DB-SLOW /${name} with no database says ${js(d)}`); }
  for (let n = 0; n < 15; n++) await plays(command('online', undefined, { user: 'fast' }));
  const held = await plays(command('online', undefined, { user: 'fast' }));
  if (held.body.data.flags !== 64 || asked.length) fail('DB-SLOW a sixteenth press in a minute was answered');
  return out;
}

const A = '0000000a-0000-4000-a000-000000002240';
async function chainRules(patches) {
  const { bootReplay } = await import('./schema-replay.mjs');
  const out = [], fail = (m) => out.push(m), { db } = await bootReplay(patches ? { patches, upTo: MIG } : {});
  const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] || {})[0];
  const as = async (role, sql, p) => { await db.exec('set role ' + role); try { return await one(sql, p); } catch (e) { return { raised: e.message }; } finally { await db.exec('reset role'); } };
  const ask = (what, name = null, key = 'the key') => as('anon', 'select public.hr_bot_ask($1, $2, $3)', [key, what, name]);
  const REFUSED = js({ ok: false, error: 'refused' }), sorted = (v) => js(v && Object.fromEntries(Object.entries(v).sort()));
  const refused = (v) => sorted(v) === js({ error: 'refused', ok: false });

  if (!refused(await ask('online'))) fail('DB-KEY with no key set the door answers ' + js(await ask('online')) + ', not ' + REFUSED);
  await db.exec("insert into public.hr_bot_key (sha256) values (encode(sha256(convert_to('the key', 'UTF8')), 'hex'))");
  for (const k of ['the kex', '', null, 'x'.repeat(5000)]) if (!refused(await ask('events', null, k))) fail('DB-KEY a wrong key answered');
  for (const role of ['authenticated', 'service_role']) if (!(await as(role, 'select public.hr_bot_ask($1, $2, null)', ['the key', 'events'])).raised) fail('DB-KEY ' + role + ' runs hr_bot_ask');
  for (const role of ['anon', 'authenticated', 'service_role']) if (!(await as(role, 'select sha256 from public.hr_bot_key')).raised) fail('DB-KEY ' + role + ' reads the key row');

  await db.query('insert into auth.users (id, email) values ($1, $2) on conflict (id) do nothing', [A, 'secret-address@example.test']);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'probe') on conflict (user_id) do nothing", [A]);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [A]);
  for (const [slot, name] of [[0, 'Firstbot'], [1, 'Secondbot']]) {
    if (slot) await db.query("insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at) values ($1, 0, 'flag', 'character_slot:1', 1, '', null, now()) on conflict do nothing", [A]);
    const made = await as('authenticated', 'select public.hr_create_character($1)', [slot]);
    if (!made || made.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + js(made));
    const named = await as('authenticated', 'select public.hr_character_name_set($1, $2, gen_random_uuid())', [slot, name]);
    if (!named || named.ok !== true) throw new Error('HARNESS: the name was refused: ' + js(named));
  }
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  await db.query('insert into public.account_wallet (user_id, gold) values ($1, 7654321) on conflict (user_id) do update set gold = excluded.gold', [A]);
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'iron_sword') on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [A]);

  const hero = await ask('hero', 'firstbot');
  if (js(Object.keys(hero).sort()) !== js(['gear', 'level', 'name', 'ok', 'role', 'skills', 'title']) || !(hero.gear || []).some((g) => g.item === 'iron_sword')) fail('DB-FIELDS the hero reads ' + js(hero));
  if ((hero.gear || []).some((g) => js(Object.keys(g).sort()) !== js(['item', 'rarity', 'signature', 'slot', 'traits']))) fail('DB-FIELDS a worn piece carries more than its list');
  if (/[0-9a-f]{8}-[0-9a-f]{4}|7654321|secret-address|Secondbot/i.test(js(hero))) fail('DB-FIELDS the hero carries something private: ' + js(hero));
  const nobody = sorted(await ask('hero', 'nobody at all'));
  if (nobody !== js({ error: 'no_hero', ok: false })) fail('DB-HIDDEN a name nobody has reads ' + nobody);
  for (const [why, on, off, untriggered] of [['a hero that hides', 'update public.player_state set presence_quiet = true where user_id = $1', 'update public.player_state set presence_quiet = false where user_id = $1'],
    ['a banned account', "insert into public.hr_bans (user_id) values ($1)", null],
    ['a Game Master', "insert into public.hr_gm_accounts (user_id, note) values ($1, 'probe')", null, 'a Game Master account starts empty: the trigger that says so is off for this one row']]) {
    await db.exec('begin');
    try { if (untriggered) await db.exec('set local session_replication_role = replica'); await db.query(on, [A]); await db.exec('set local session_replication_role = origin'); const got = sorted(await ask('hero', 'Firstbot')); if (got !== nobody) fail(`DB-HIDDEN ${why} reads ${got}`); } finally { await db.exec('rollback'); }
    if (off) await db.query(off, [A]);
  }

  const listed = async (scope) => { await db.exec('begin'); try { await db.query('update public.hr_feature_switches set scope = $1', [scope]); return await ask('events'); } finally { await db.exec('rollback'); } };
  const testers = await listed('testers'), all = await listed('everyone');
  if (testers.ok !== true || testers.events.length) fail('DB-EVENTS a testers\' event is listed: ' + js(testers).slice(0, 200));
  if (all.ok !== true || !all.events.length) fail('DB-EVENTS CONTROL: nothing is listed for everyone: ' + js(all));
  await db.exec("update public.hr_players_online_cache set players = 3, n = 5, hunting = 4, tower = 0, gathering = 0, crafting = 0, training = 0, hearth = 0, town = 1, at = now() where id");
  const online = await ask('online');
  if (online.players !== 3 || online.heroes !== 5) fail('DB-FIELDS the count reads ' + js(online));
  await db.exec("update public.hr_players_online_cache set at = now() - interval '2 minutes' where id");
  if ((await ask('online')).ok) fail('DB-FIELDS an old count is given as now');
  if ((await ask('gold', 'Firstbot')).error !== 'bad_ask') fail('DB-FIELDS an ask that is not on the list was answered');
  return out;
}

const HANDLER = [
  ['DB-SIGNED', 'handler.js', "if (!(await signed(publicKey, signature, timestamp, body)))", 'if (false)'],
  ['DB-SIGNED', 'handler.js', '> MAX_SKEW_S', '> 1e9'],
  ['DB-SHUT', 'handler.js', ' || !config.quiet.length', ''],
  ['DB-SHUT', 'handler.js', 'size > MAX_BODY', 'size > 1e9'],
  ['DB-PLACE', 'handler.js', 'i.guild_id !== config.guild', 'false'],
  ['DB-PLACE', 'handler.js', ', channel.parent_id]', ']'],
  ['DB-PLACE', 'handler.js', 'config.quiet.some((id) => here.includes(id))', 'false'],
  ['DB-WORDS', 'handler.js', 'allowed_mentions: { parse: [] }, ', ''],
  ['DB-WORDS', 'commands.js', 'title: plain(r.name)', 'title: r.name'],
  ['DB-WORDS', 'commands.js', 'if (head) { head.ends = Date.parse(e.ends); continue; }', ''],
  ['DB-BOOK', 'commands.js', 'find((r) => r.id === typed)', 'find(() => false)'],
  ['DB-SLOW', 'handler.js', 'recent.length >= PER_MINUTE', 'false'],
];
const CHAIN = [
  ['DB-KEY', "k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')", 'true'],
  ['DB-FIELDS', "return jsonb_build_object('ok', true, 'name',", "return jsonb_build_object('ok', true, 'id', v_u, 'name',"],
  ['DB-HIDDEN', ' and not ps.presence_quiet)', ')'],
  ['DB-HIDDEN', 'not public.hr_admitted(v_u)', 'false'],
  ['DB-HIDDEN', 'exists (select 1 from public.hr_gm_accounts g where g.user_id = v_u)', 'false'],
];

const rulesOf = async (dir) => handlerRules((await import(pathToFileURL(join(dir, 'handler.js')).href)).handle, (await import(pathToFileURL(join(dir, 'commands.js')).href)).answer);

async function handlerWith(file, from, to) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-bot-'));
  try {
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    for (const f of ['handler.js', 'commands.js']) {
      const src = readFileSync(join(BOT, f), 'utf8').replace(/\r\n/g, '\n');
      if (f === file && src.split(from).length !== 2) throw new Error(`the anchor is not in ${f} once: ${from}`);
      writeFileSync(join(dir, f), f === file ? src.replace(from, () => to) : src);
    }
    return await rulesOf(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

let red = [];
if (process.argv.includes('--mutate')) {
  for (const [rule, file, from, to] of HANDLER) { const got = await handlerWith(file, from, to); if (!got.some((m) => m.startsWith(rule))) red.push(`SURVIVED ${rule}: ${from}`); }
  const text = readFileSync(join(ROOT, 'supabase/migrations', MIG), 'utf8').replace(/\r\n/g, '\n');
  const check = text.indexOf('do $chk$');
  for (const [rule, from, to] of CHAIN) {
    if (text.slice(0, check).split(from).length !== 2) { red.push('the anchor is not in ' + MIG + ' once: ' + from); continue; }
    /* the file's own self-check would refuse the mutant: it is cut, so this guard is what is proven */
    const got = await chainRules(new Map([[MIG, [[from, to], [text.slice(check), '']]]]));
    if (!got.some((m) => m.startsWith(rule))) red.push(`SURVIVED ${rule}: ${from}`);
  }
  console.log(red.length ? red.join('\n') : `discord-bot --mutate: ${HANDLER.length + CHAIN.length} planted defects, every one caught`);
} else {
  red = await rulesOf(BOT);
  if (!process.argv.includes('--static')) red.push(...await chainRules());
  console.log(red.length ? red.map((r) => '✗ ' + r).join('\n') : `discord-bot: green (${book.items.length} items, ${book.grounds.length} grounds)`);
}
process.exit(red.length ? 1 : 0);
