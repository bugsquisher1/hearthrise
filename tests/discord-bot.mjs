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
//   DB-SLOW     a database that doesn't answer is said, to the asker alone; the seventh press in a minute is held back
//   DB-KEY      hr_bot_ask on the chain: no key set, a wrong key, or a signed-in player: refused. The key's row is closed to every request role
//   DB-FIELDS   a hero's answer holds the listed fields and no id, email, gold, bag, place or second hero
//   DB-HIDDEN   a hero that hides, a banned account and a Game Master read exactly as a name nobody has
//   DB-PICTURE  /hero comes with a picture in the form Discord takes; every outfit in every role is drawn, every boss too; no art leaves the words
//   DB-CALL     the database's call: without the key's mark 401 and nothing is taken; with it the feed is written, silent, pinging nobody
//   DB-QUEUE    the database's call is answered before any of the work: Discord hanging holds up no hunt's save, which waits in the same queue
//   DB-SINCE    nothing from before a player turned Show in Discord on is told: records, Levels, and what was filed before it went off and on
//   DB-TOLD     a moment Discord refused is not reported told, and the round stops there; the leaderboard's message is edited, never sent anew
//   DB-FEED     on the chain: off until switched on; what was already done is never told; each moment once; a sealed find waits for its player;
//               a hero that hides after the moment is left out; an account's fifth in an hour waits; a broken feed never stops a settle
//   DB-LINK     /link sends the id inside the signed body and only the asker reads the answer; on the chain a code is one use, ten minutes, five tries,
//               its account's own; one game account to one Discord account; no Discord id is ever sent to a player
//   DB-ROLES    a linked player gets what the account earned and nothing after unlinking, hiding or deletion; only the listed roles move; the deploy
//               tool refuses a bot that can do more than its job
//   DB-HOURS    an account online counts five minutes a run, once however often it runs; twelve hours of a day count toward a rank; the renewals of a
//               sign-in from before become hours, a closed night does not; a second apply adds nothing; the five marks each earn their one role
//   DB-BETA     a beta player is an account with a confirmed email from before the day set: no banned one, none being deleted, no maker's, no test, however many hours or none;
//               one person with two tagged addresses is one row of the list; no request role reads any of it
//   DB-EVENTS   an event that is only for testers is never listed; one for everyone is
//
// mutant-anchors: services/discord-bot/handler.js services/discord-bot/commands.js services/discord-bot/feed.js services/discord-bot/picture.js services/discord-bot/roles.js supabase/migrations/2240-discord-bot.sql supabase/migrations/2241-discord-feed.sql supabase/migrations/2242-discord-link.sql supabase/migrations/2920-online-hours.sql supabase/migrations/2921-beta-players.sql
// ci-step: db-replay-11 | The Discord bot - only Discord gets in, quiet channels stay quiet, no private data in an answer
// ci-run: node tests/discord-bot.mjs
// ci-run: node tools/mutant-gate.mjs node tests/discord-bot.mjs --mutate
// ═════════════════════════════════════════════════════════════════
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { discordArt } from '../tools/lib/discord-art.mjs';
import { bossIds, discordBook } from '../tools/lib/discord-book.mjs';
import { OUTFITS, OUTFIT_VERSIONS, outfitSprite } from '../src/data/hunt-outfits.js';
import { ROLES as BOT_ROLES } from '../services/discord-bot/roles.js';
import { HUNT_ROLES } from '../src/data/hunt-roles.js';
import { beyondJob, bossSql, clean, feedOff, opensDoor, strongUnder, unpin } from '../tools/discord-bot.local.mjs';
import { OPEN_GROUNDS } from '../src/data/hunt-grounds.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), BOT = join(ROOT, 'services', 'discord-bot');
const MIG = '2240-discord-bot.sql', FEED = '2241-discord-feed.sql', LINK = '2242-discord-link.sql', HOURS = '2920-online-hours.sql', BETA = '2921-beta-players.sql';
const js = JSON.stringify, hex = (b) => Buffer.from(b).toString('hex');
const GUILD = '100000000000000001', QUIET = '100000000000000002', OPEN = '100000000000000003', NOW = Date.parse('2026-12-27T12:00:00Z');
const book = discordBook(), art = discordArt(bossIds());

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
    gear: [{ slot: 'weapon', item: 'iron_sword', rarity: 'rare', signature: null, traits: [{ id: 'rams_head', rank: 2 }] }, { slot: 'body', item: 'not_an_item', traits: [] }],
    look: { outfit: null, role: 'tank', colors: { head: 3, body: 9, legs: 1, feet: 0 } }, best: { hunt: 'millrace_sewer', deep: 9 } },
  board: { ok: true, level: [{ name: '*Top*', level: 40, role: 'mage', look: { outfit: null, role: 'mage', colors: null } }], events: [], climbs: { tower: [{ name: 'Climber', score: 12 }], catacomb: [] } },
};
const LOOK = { outfit: null, role: 'healer', colors: null };
const at = '2026-12-27T11:59:00Z', who = [{ name: '__Aldric__', look: LOOK }];
const MOMENTS = [
  [{ id: 1, kind: 'find', at, heroes: who, level: 20, role: 'healer', facts: { item: 'iron_sword', rarity: 'very_rare', signature: null, traits: [{ id: 'rams_head', rank: 2 }], place: 'millrace_sewer' } }, /Aldric.* found a Very Rare Iron Sword[^]*Ram's Head 2[^]*The Sewer · Level 20 Healer/],
  [{ id: 2, kind: 'boss', at, heroes: who, level: 9, role: 'healer', facts: { monster: 'rat_king' } }, /beat Rat King for the first time[^]*The Sewer/],
  [{ id: 3, kind: 'climb', at, heroes: [...who, { name: 'Bram', look: LOOK }], level: 9, role: 'healer', facts: { place: 'tower', score: 14, was: 12 } }, /New record in the Tower: Floor 14[^]*and Bram[^]*Floor 12/],
  [{ id: 4, kind: 'level', at, heroes: who, level: 30, role: 'healer', facts: { level: 30 } }, /hit Level 30/],
  [{ id: 5, kind: 'worldboss', at, heroes: [], facts: {} }, /Mossback is down/],
  [{ id: 6, kind: 'depth', at, heroes: who, level: 30, role: 'healer', facts: { place: 'millrace_sewer', score: 60, was: 1 } }, /New record in The Sewer: Depth \d+[^]*The old record was Depth 1/],
];

const isPng = (b) => b.length > 2000 && hex(b.subarray(0, 8)) === '89504e470d0a1a0a';

async function handlerRules({ handle, answer, heroCard, momentStrip, syncRoles, ROLES, board }) {
  const out = [], fail = (m) => out.push(m);
  let asked = [];
  const deps = (o = {}) => ({ config: { publicKey, guild: GUILD, quiet: [QUIET], key: 'the key', ...o.config }, book, art: o.art === undefined ? art : o.art, now: () => NOW, ask: async (what, name) => { asked.push([what, name]); return o.down ? { ok: false } : ANSWERS[what]; } });
  const play = async (req, o) => { asked = []; const r = await handle(req, deps(o)); 
    if (!/^multipart/.test(r.headers.get('content-type') || '')) return { status: r.status, body: await r.json() };
    const form = await r.formData();
    return { status: r.status, body: JSON.parse(form.get('payload_json')), file: new Uint8Array(await form.get('files[0]').arrayBuffer()) }; };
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
  const hero = js(inLimits(await shown('hero', 'x'), '/hero').embeds);
  if (hero.includes('__@everyone__') || !hero.includes('Level 23 Tank') || !hero.includes("Iron Sword**: Ram's Head 2") || hero.includes('not_an_item')) fail('DB-WORDS /hero says ' + hero);

  const card = await plays(command('hero', 'x', { user: 'card' })), plain = await plays(command('hero', 'x', { user: 'words' }), { art: null });
  if (!card.file || !isPng(card.file) || js(card.body.data.attachments) !== js([{ id: 0, filename: 'hero.png', description: '__@everyone__, Level 23 Tank' }]) || card.body.data.embeds[0].image.url !== 'attachment://hero.png') fail('DB-PICTURE /hero has no picture: ' + js(card.body).slice(0, 300));
  if (plain.file || !js(plain.body).includes('Melee 21') || !js(plain.body).includes('Best hunt')) fail('DB-PICTURE /hero without the art loses its words: ' + js(plain.body).slice(0, 300));
  const looks = Object.keys(OUTFITS).flatMap((outfit) => Object.keys(HUNT_ROLES).map((role) => ({ outfit, role, colors: { head: 1, body: 2, legs: 3, feet: 4 } })));
  const undrawn = [...new Set(looks.map((l) => outfitSprite(l.outfit, l.role)).concat(Object.values(OUTFIT_VERSIONS).flatMap((v) => Object.values(v))))].filter((id) => !art.index['hero:' + id]).concat(bossIds().filter((id) => !art.index['boss:' + id]));
  if (undrawn.length) fail('DB-PICTURE no art for ' + undrawn.join(', '));
  const dyed = async (colors) => hex(await heroCard(art, { name: 'x', line: '', look: { outfit: null, role: 'tank', colors }, skills: [], gear: [] }));
  if (await dyed({ head: 1, body: 2, legs: 3, feet: 4 }) === await dyed({ head: 9, body: 11, legs: 3, feet: 4 })) fail('DB-PICTURE two heroes in other colors look the same');
  if (!isPng(await heroCard(art, { name: 'Żółć 漢 '.repeat(12), line: 'x'.repeat(300), look: null, skills: [], gear: [] })) || await momentStrip(art, { looks: [] })) fail('DB-PICTURE an odd name or an empty moment');

  const call = async (mark, o = {}) => {
    const seen = { took: [], sent: [], pinned: [] }, posts = MOMENTS.map(([p]) => p).slice(o.from || 0), work = [];
    asked = [];
    const r = await handle(new Request('https://bot.test/', { method: 'POST', body: '{"feed":true}', headers: { 'x-hr-feed': mark } }), { ...deps(o), later: (w) => work.push(w),
      take: async (told, more) => { seen.took.push([told, more]); return { ok: true, posts: more ? posts.splice(0, 5) : [] }; },
      rolesTake: async () => ({ ok: true, members: [] }), send: async (message, file) => { seen.sent.push({ message, file }); return seen.sent.length !== o.refuse; }, pin: async (message, file) => { seen.pinned.push({ message, file }); return true; } });
    const early = seen.sent.length;
    await Promise.all(work);
    return { status: r.status, body: await r.text(), early, ...seen };
  };
  const mark = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('the key')));
  for (const [why, m, o] of [['a wrong mark', '0'.repeat(64)], ['no mark in it', ''], ['the key itself', 'the key'], ['no key set', hex(await crypto.subtle.digest('SHA-256', new Uint8Array())), { config: { key: '' } }]]) {
    const r = await call(m, o);
    if (r.status !== 401 || r.took.length || r.sent.length || asked.length) fail(`DB-CALL ${why} answered ${r.status}`);
  }
  const fed = await call(mark), rest = await call(mark, { from: 5 });
  if (fed.sent.length !== 5) fail(`DB-TOLD one call wrote ${fed.sent.length}, not five`);
  const never = () => new Promise(() => {}), hung = await Promise.race([handle(new Request('https://bot.test/', { method: 'POST', headers: { 'x-hr-feed': mark } }), { ...deps(), later: () => {}, take: async () => ({ ok: true, posts: [MOMENTS[0][0]] }), send: never, pin: never, rolesTake: never }), new Promise((ok) => setTimeout(ok, 500))]);
  if (!hung || hung.status !== 200) fail('DB-QUEUE with Discord hanging the database is not answered');
  fed.sent.push(...rest.sent); fed.took.push(...rest.took);
  if (fed.status !== 200 || fed.sent.length !== MOMENTS.length || js(fed.took.flatMap(([t]) => t)) !== js(MOMENTS.map(([p]) => p.id))) fail(`DB-TOLD ${fed.sent.length} written, reported ${js(fed.took)}`);
  MOMENTS.forEach(([p, want], i) => {
    const { message, file } = fed.sent[i] || { message: {} }, e = (message.embeds || [{}])[0];
    if (message.flags !== 4096) fail(`DB-CALL a ${p.kind} makes a sound`);
    if (!want.test(`${e.title}\n${e.description}`)) fail(`DB-WORDS a ${p.kind} reads ${e.title} / ${e.description}`);
    if (js(message.embeds || '').includes('__Aldric__')) fail(`DB-WORDS a ${p.kind} leaves a name as formatting`);
    if (!file || !isPng(file.bytes)) fail(`DB-PICTURE a ${p.kind} has no picture`);
    inLimits(message, 'a ' + p.kind);
  });
  const refused = await call(mark, { refuse: 3 });
  if (js(refused.took) !== js([[[], true], [[1, 2], false]]) || refused.sent.length !== 3) fail('DB-TOLD after a refusal it reported ' + js(refused.took));
  const up = (fed.pinned[0] || {}).message;
  if (fed.pinned.length !== 1 || !up || !/\\\*Top\\\*\*\* Level 40 Mage/.test(up.embeds[0].description) || !js(up).includes('Floor 12') || !isPng(fed.pinned[0].file.bytes)) fail('DB-TOLD the leaderboard reads ' + js(up));
  else inLimits(up, 'the leaderboard');
  const bare = await board({ ok: true, level: [], climbs: {}, events: [] }, { book, art, now: NOW });
  if (js(bare.message.attachments) !== '[]' || bare.file) fail('DB-TOLD with nobody on the podium the old picture stays: ' + js(bare.message.attachments));
  for (const [status, ok] of [[204, true], [404, true], [500, false]]) { let did = '', threw = false; try { await unpin('https://hook.test/x', async (_, o) => { did = o.method; return { ok: status < 300, status }; }); } catch (e) { threw = !e.message.includes('hook.test'); } if (did !== 'DELETE' || threw === ok) fail('DB-TOLD the leaderboard message is not taken down on ' + status); }
  const off = async (kept) => { const did = []; let threw = false; try { await feedOff({ stop: async () => { did.push('stop'); }, kept, take: async (id) => { did.push('take ' + id); }, save: (o) => { did.push(js(o)); } }); } catch { threw = true; } return js([did, threw]); };
  if (await off(() => { throw new Error('no file'); }) !== js([['stop'], true])) fail('DB-TOLD a broken settings file keeps the feed on');
  if (await off(() => ({ guild: '1', board: '7' })) !== js([['stop', 'take 7', js({ guild: '1' })], false]) || await off(() => ({ guild: '1' })) !== js([['stop'], false])) fail('DB-TOLD --feed off leaves the leaderboard message or forgets a setting');
  if ((await call(mark, { down: true })).pinned.length) fail('DB-TOLD the leaderboard was written over with nothing');

  const linked = [], link = (reply) => ({ link: async (user, code) => { linked.push([user, code]); return reply; } });
  const linking = async (name, code, reply, user) => { const c = command(name, undefined, { user }); if (code) c.data.options = [{ name: 'code', type: 3, value: code }];
    c.user = { id: '666' }; c.data.target_id = '666';   // what a client could add is not who Discord says pressed
    return (await (await handle(await request(c), { ...deps(), ...link(reply) })).json()).data; };
  for (const [name, code, reply, want] of [['link', 'ABCD2345', { ok: true, changed: true }, /^Linked/], ['link', 'WRONG', { ok: false, error: 'bad_code' }, /didn't work/], ['link', 'WRONG', { ok: false, error: 'rate_limited' }, /Too many/],
    ['unlink', null, { ok: true, changed: true }, /^Unlinked/], ['unlink', null, { ok: true, changed: false }, /weren't/], ['link', 'ABCD2345', { ok: false }, /didn't answer/]]) {
    const d = await linking(name, code, reply, '42');
    if (d.flags !== 64 || !want.test(d.content) || js(linked.pop()) !== js(['42', code])) fail(`DB-LINK /${name} says ${js(d)}`);
  }
  const moves = [], ids = { level_10: '11', boss_slayer: '12' }, roles = async (members, said = () => 'ok') => { const done = []; moves.length = 0;
    await syncRoles({ config: { roles: ids }, rolesTake: async (d) => { done.push(d); return { ok: true, members: d.length ? [] : members }; }, role: async (on, m, id) => { moves.push([on, m, id]); return said(id); } }); return js(done[1]); };
  if (await roles([{ id: '1', has: ['level_10'], add: ['boss_slayer', 'level_25'], drop: ['level_10'] }]) !== js([{ id: '1', roles: ['boss_slayer'] }]) || js(moves) !== js([[false, '1', '11'], [true, '1', '12']])) fail('DB-ROLES the changes were ' + js(moves));
  if (await roles([{ id: '1', has: [], add: ['level_10', 'boss_slayer'], drop: [] }], (id) => (id === '12' ? 'no' : 'ok')) !== js([{ id: '1', roles: ['level_10'] }])) fail('DB-ROLES a refused role is said to be worn');
  if (await roles([{ id: '1', has: [], add: ['level_10'], drop: [] }, { id: '2', has: [], add: ['level_10'], drop: [] }], () => 'no') !== js([{ id: '1', roles: [] }, { id: '2', roles: [] }]) || moves.length !== 2) fail('DB-ROLES one refusal held up the next member');
  await roles(['1', '2', '3', '4', '5'].map((id) => ({ id, has: [], add: ['level_10'], drop: [] })), () => 'no');
  if (moves.length !== 3) fail(`DB-ROLES Discord said no and the bot asked ${moves.length} times`);
  if (await roles([{ id: '1', has: ['level_10'], add: [], drop: ['level_10'] }], () => 'gone') !== js([{ id: '1', roles: [] }])) fail('DB-ROLES someone who left still wears a role');
  if (beyondJob(0x10000000n) || !beyondJob(8n) || !beyondJob(0x20n) || !beyondJob(0x10000000n | 4n) || !beyondJob(1n << 40n)) fail('DB-ROLES the deploy tool lets a bot with other powers hand its token over');
  const everyone = { id: '0', name: '@everyone', position: 0, permissions: '1024' }, under = (position, permissions) => strongUnder([everyone, { id: '1', name: 'Mods', position, permissions }], 5, everyone).length;
  if (!under(3, '8') || under(3, '1024') || under(7, '8')) fail('DB-ROLES the deploy tool misses a strong role the bot could hand out');
  if (js(opensDoor([{ name: 'staff', permission_overwrites: [{ id: '7', allow: '1024', deny: '0' }] }, { name: 'general', permission_overwrites: [{ id: '7', allow: '0', deny: '2048' }] }, { name: 'plain' }], '7')) !== js(['#staff'])) fail('DB-ROLES the deploy tool reuses a role that opens a private channel');
  for (const bad of ['a\nb', '', 'a b']) { let threw = false; try { clean(bad); } catch (e) { threw = !e.message.includes(bad || 'x\n'); } if (!threw) fail('DB-ROLES a broken secret file is used or quoted'); }
  if (clean(' ok.1-2_3\n') !== 'ok.1-2_3') fail('DB-ROLES a good secret file is refused');
  if (new Set(ROLES.map((x) => x.key)).size !== ROLES.length || ROLES.some((x) => !/^[a-z]+_[a-z0-9]+$/.test(x.key))) fail('DB-ROLES the list of roles');

  /* /item shows its picture from the site, so it must be one of the folders the site publishes (build-site.mjs PUBLISH) */
  for (const i of book.items) if (!i.art.startsWith('assets/icons-bundle/pixel/items/') || !existsSync(join(ROOT, i.art))) { fail('DB-BOOK ' + i.id + ' has a picture the site does not serve: ' + i.art); break; }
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
  for (let n = 0; n < 6; n++) await plays(command('online', undefined, { user: 'fast' }));
  const held = await plays(command('online', undefined, { user: 'fast' }));
  if (held.body.data.flags !== 64 || asked.length) fail('DB-SLOW a seventh press in a minute was answered');
  return out;
}

const A = '0000000a-0000-4000-a000-000000002240';
async function chainRules(patches, last) {
  const { bootReplay } = await import('./schema-replay.mjs');
  const out = [], fail = (m) => out.push(m), { db } = await bootReplay(patches ? { patches, upTo: last } : {});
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

  const never = sorted(await ask('hero', 'firstbot'));
  if (never !== sorted(await ask('hero', 'nobody at all'))) fail('DB-HIDDEN a player who never turned Show in Discord on reads ' + never);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [A]);
  if (((await as('authenticated', 'select public.hr_discord_show_set(0, true)')) || {}).discord !== true) fail('DB-HIDDEN Show in Discord did not turn on');
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  const hero = await ask('hero', 'firstbot');
  if (js(Object.keys(hero).sort()) !== js(['best', 'gear', 'level', 'look', 'name', 'ok', 'role', 'skills', 'title']) || !(hero.gear || []).some((g) => g.item === 'iron_sword')) fail('DB-FIELDS the hero reads ' + js(hero));
  if ((hero.gear || []).some((g) => js(Object.keys(g).sort()) !== js(['item', 'rarity', 'signature', 'slot', 'traits']))) fail('DB-FIELDS a worn piece carries more than its list');
  if (/[0-9a-f]{8}-[0-9a-f]{4}|7654321|secret-address|Secondbot/i.test(js(hero))) fail('DB-FIELDS the hero carries something private: ' + js(hero));
  const nobody = sorted(await ask('hero', 'nobody at all'));
  if (nobody !== js({ error: 'no_hero', ok: false })) fail('DB-HIDDEN a name nobody has reads ' + nobody);
  for (const [why, on, off, untriggered, called] of [['a hero that hides', 'update public.player_state set presence_quiet = true where user_id = $1', 'update public.player_state set presence_quiet = false where user_id = $1'],
    ['an account that turned Show in Discord off', 'update public.account_contact set discord_since = null where user_id = $1', null],
    ['a hero kept off the leaderboards', "insert into public.hr_lb_hidden (user_id, slot, reason, note) values ($1, 0, 'name', 'probe')", null],
    ['a hero whose name the game hides', "update public.character_names set name = 'Fuckbot', canonical = public.hr_canon_display_name('Fuckbot') where user_id = $1 and slot = 0", null, 'the name was given before the word was refused', 'Fuckbot'],
    ['a banned account', "insert into public.hr_bans (user_id) values ($1)", null],
    ['a Game Master', "insert into public.hr_gm_accounts (user_id, note) values ($1, 'probe')", null, 'a Game Master account starts empty: the trigger that says so is off for this one row']]) {
    await db.exec('begin');
    try { if (untriggered) await db.exec('set local session_replication_role = replica'); await db.query(on, [A]); await db.exec('set local session_replication_role = origin'); const got = sorted(await ask('hero', called || 'Firstbot')); if (got !== nobody) fail(`DB-HIDDEN ${why} reads ${got}`); } finally { await db.exec('rollback'); }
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
  await db.exec('set session_replication_role = replica');
  await db.query('update public.player_state set level_xp = 5000 where user_id = $1 and slot = 0', [A]);
  await db.exec('set session_replication_role = origin');
  await db.exec('refresh materialized view public.leaderboard_ranked');
  const board = await ask('board');
  if (board.ok !== true || !board.level.some((h) => h.name === 'Firstbot') || /[0-9a-f]{8}-[0-9a-f]{4}|7654321|secret-address/i.test(js(board))) fail('DB-FIELDS the leaderboard reads ' + js(board));
  await db.query('update public.player_state set presence_quiet = true where user_id = $1 and slot = 0', [A]);
  if ((await ask('board')).level.some((h) => h.name === 'Firstbot')) fail('DB-HIDDEN a hero that hides is on the leaderboard in Discord');
  await db.query('update public.player_state set presence_quiet = false where user_id = $1', [A]);
  if ((await ask('gold', 'Firstbot')).error !== 'bad_ask') fail('DB-FIELDS an ask that is not on the list was answered');
  if (last !== MIG) await feedRules(db, { one, as, fail });
  if (!last || last === LINK) await linkRules(db, { one, as, fail });
  if (!last || last === BETA) await betaRules(db, { one, as, fail, hoursText: (patches && patches.get(HOURS)) || [] });
  return out;
}

async function feedRules(db, { one, as, fail }) {
  const tick = () => one('select public.hr_bot_feed_tick()'), sweep = async () => { await db.exec('update public.hr_bot_feed_state set swept_at = null'); return tick(); };
  const take = (told = [], more = true) => as('anon', 'select public.hr_bot_feed_take($1, $2::bigint[], $3)', ['the key', '{' + told + '}', more]);
  const again = () => db.exec("update public.hr_bot_feed set state = 'told', sent_at = now() - interval '2 hours' where state = 'sent'");
  /* rows a settle writes, laid down as they are read: their own keys and triggers are not this guard's */
  const lay = async (sql, p) => { await db.exec('set session_replication_role = replica'); try { return await one(sql, p); } finally { await db.exec('set session_replication_role = origin'); } };
  const kinds = (r) => js((r.posts || []).map((p) => p.kind));
  const kill = (slot, key) => db.query("insert into public.player_progress (user_id, slot, kind, key, value, period_key, updated_at) values ($1, $2, 'stat', $3, 1, '', now()) on conflict do nothing", [A, slot, 'ev:kill_monster:' + key]);
  const find = async (rarity, unopened) => {
    const piece = await lay(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, unopened)
      values ($1, 0, 'iron_sword', 'weapon', 10, $2, case when $2 = 'very_rare' then '[{"id":"rams_head","rank":1},{"id":"rams_head","rank":1}]'::jsonb else '[{"id":"rams_head","rank":1}]'::jsonb end, null, 'millrace_sewer', 1, 1, gen_random_uuid(), (random() * 1e6)::int, 1, $3) returning id`, [A, rarity, unopened]);
    const event = await lay("insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values (gen_random_uuid(), $1, 0, 'rare_drop', now(), jsonb_build_object('piece', $2::text)) returning id", [A, piece]);
    await lay("insert into public.hr_world_notices (kind, event_id, session_id, user_id, slot, item_id, hunt_id, found_at, status, message_id) values ('rare_drop', $1::bigint, gen_random_uuid(), $2, 0, 'iron_sword', 'millrace_sewer', now(), 'posted', gen_random_uuid()) returning id", [event, A]);
    return piece;
  };
  const best = (hunt, deep) => lay("insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session, deep) values ($1, 0, $2, 'solo', 1, gen_random_uuid(), 1, gen_random_uuid(), $3) on conflict (user_id, slot, hunt_id, mode) do update set deep = excluded.deep returning deep", [A, hunt, deep]);

  await db.exec(bossSql());
  await kill(0, 'rat_king'); await find('very_rare', false); await best('millrace_sewer', 20);
  if ((await tick()).on !== false || (await one('select count(*)::int from public.hr_bot_feed')) !== 0) fail('DB-FEED a feed nobody switched on filed something');
  for (const role of ['anon', 'authenticated', 'service_role']) if (!(await as(role, 'select public.hr_bot_feed_switch(true)')).raised) fail('DB-FEED ' + role + ' switches the feed');
  if ((await as('anon', "select public.hr_bot_feed_take('the kex')")).error !== 'refused') fail('DB-FEED a wrong key took the feed');
  await one('select public.hr_bot_feed_switch(true)'); await sweep();
  if (kinds(await take()) !== '[]') fail('DB-FEED what was done before the switch was told');

  await kill(1, 'rat_king'); await kill(0, 'grayjaw_called'); await kill(1, 'grayjaw'); await kill(0, 'giant_rat');
  const bosses = await take();
  if (kinds(bosses) !== '["boss"]' || bosses.posts[0].facts.monster !== 'grayjaw' || bosses.posts[0].heroes[0].name !== 'Firstbot') fail('DB-FEED the first kills read ' + js(bosses));
  if (js(bosses).includes(A) || js(Object.keys(bosses.posts[0].heroes[0]).sort()) !== '["look","name"]') fail('DB-FIELDS a moment carries ' + js(bosses));
  if (kinds(await take()) !== '[]') fail('DB-FEED a moment was handed out twice within two minutes');
  await db.exec("update public.hr_bot_feed set sent_at = now() - interval '3 minutes' where state = 'sent'");
  const retry = await take();
  if (kinds(retry) !== '["boss"]') fail('DB-FEED a moment Discord never took is not handed out again');
  await take([retry.posts[0].id], false);
  await db.exec("update public.hr_bot_feed set sent_at = now() - interval '3 minutes'");
  if (kinds(await take()) !== '[]') fail('DB-FEED a told moment came again');
  await again();

  await db.query("update public.account_contact set discord_since = now() + interval '1 hour' where user_id = $1", [A]);
  await find('very_rare', false); await tick();
  if (kinds(await take()) !== '[]') fail('DB-FEED a find from before the player turned Show in Discord on was told');
  await db.exec('delete from public.hr_world_notices');
  await db.query("update public.account_contact set discord_since = now() - interval '1 day' where user_id = $1", [A]);
  await find('rare', false); const sealed = await find('very_rare', true); await tick();
  if (kinds(await take()) !== '[]') fail('DB-FEED a sealed find or a plain Rare was told');
  await lay('update public.trait_pieces set unopened = false where id = $1 returning id', [sealed]); await tick(); await tick();
  const opened = await take();
  if (kinds(opened) !== '["find"]' || opened.posts[0].facts.item !== 'iron_sword' || opened.posts[0].facts.piece) fail('DB-FEED an opened find reads ' + js(opened));
  await again();

  await best('millrace_sewer', 25); await sweep(); await sweep();
  const deep = await take();
  if (kinds(deep) !== '["depth"]' || deep.posts[0].facts.score !== 25 || deep.posts[0].facts.was !== 20 || js(deep).includes(A)) fail('DB-FEED the record reads ' + js(deep));
  await again();
  await best('millrace_sewer', 30); await sweep();
  await db.query('update public.player_state set presence_quiet = true where user_id = $1', [A]);
  if (kinds(await take()) !== '[]') fail('DB-FEED a hero that hid after its record was named');
  await best('millrace_sewer', 35); await sweep();
  await db.query('update public.player_state set presence_quiet = false where user_id = $1', [A]);
  await sweep();
  if (kinds(await take()) !== '[]') fail('DB-FEED a record made while hiding was told later');

  /* off, something happens, on again: the real press, and nothing from before it is told */
  const show = async (on) => { await db.exec('delete from public.hr_rate_counters'); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [A]); const r = await as('authenticated', `select public.hr_discord_show_set(0, ${on})`); await db.query("select set_config('request.jwt.claim.sub', '', false)"); if (!r || r.ok !== true) throw new Error('HARNESS: Show in Discord answered ' + js(r)); };
  const quietly = async (what) => { await db.exec('delete from public.hr_rate_counters'); const got = kinds(await take()); if (got !== '[]') fail(`DB-SINCE ${what} was told: ${got}`); };
  const climb = (score) => lay("insert into public.hr_mode_board (mode_id, user_id, slot, score, reached_at) values ('tower', $1, 0, $2, now()) on conflict (mode_id, user_id, slot) do update set score = excluded.score, reached_at = now() returning score", [A, score]);
  const xp = async (n) => { await lay('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0 returning slot', [A, n]); await db.exec('refresh materialized view public.leaderboard_ranked'); };
  await climb(3); await sweep(); await again(); await db.exec("update public.hr_bot_feed set state = 'told' where state in ('due', 'waits')");
  await show(false); await best('millrace_sewer', 40); await climb(9); await xp(3000000); await show(true); await sweep();
  await quietly('a record or a Level from while it was off');
  await best('millrace_sewer', 45); await climb(12); await xp(30000000); await sweep();
  const since = kinds(await take());
  if (since !== '["depth","climb","level"]') fail('DB-SINCE CONTROL: what came after it was turned on reads ' + since);
  await again();
  await find('very_rare', false); const shut = await find('very_rare', true); await kill(0, 'captain_hask'); await tick();
  await db.query("update public.hr_bot_feed set sent_at = null where state = 'due'");
  await show(false); await show(true);
  await lay('update public.trait_pieces set unopened = false where id = $1 returning id', [shut]); await sweep();
  await quietly('a moment filed before it was turned off and on');
  await db.query("insert into public.hr_bot_feed (kind, key, data, state) values ('depth', 'shared', jsonb_build_object('place', 'x', 'by', jsonb_build_array(jsonb_build_object('u', $1::text, 's', 0), jsonb_build_object('u', gen_random_uuid(), 's', 0))), 'due')", [A]);
  await show(false); await show(true);
  if (await one("select count(*)::int from public.hr_bot_feed where key = 'shared' and state = 'due' and jsonb_array_length(data->'by') = 1") !== 1) fail('DB-SINCE a record shared with another hero still names the one who turned it off and on');
  await best('millrace_sewer', 50); await xp(0);

  await db.exec("delete from public.hr_bot_feed");
  for (const b of ['smolder', 'coldwell', 'sir_yew', 'old_sallow', 'sister_marl', 'gaffer_nibb']) await kill(0, b);
  if ((await take()).posts.length !== 4 || (await take()).posts.length !== 0) fail('DB-FEED an account passed its four an hour');
  await db.exec("delete from public.hr_bot_feed; insert into public.hr_bot_feed (key, kind, data) select 'flood ' || n, 'worldboss', '{}' from generate_series(1, 40) n");
  let out = 0;
  for (let n = 0; n < 8; n++) out += (await take()).posts.length;
  if (out !== 20) fail(`DB-FEED ${out} moments went out in an hour`);
  await db.exec("update public.hr_bot_feed set due_at = now() - interval '7 hours', sent_at = null where state = 'due'"); await tick();
  if (await one("select count(*)::int from public.hr_bot_feed where state = 'due' and kind = 'worldboss'")) fail('DB-FEED a seven-hour-old moment still waits');

  await db.exec('alter table public.hr_bot_feed rename to hr_bot_feed_gone');
  try { await kill(0, 'mother_brannock'); if (!(await one("select count(*)::int from public.player_progress where key = 'ev:kill_monster:mother_brannock'"))) fail('DB-FEED a kill was lost with the feed broken'); }
  catch (e) { fail('DB-FEED a broken feed stops a settle: ' + e.message); } finally { await db.exec('alter table public.hr_bot_feed_gone rename to hr_bot_feed'); }
  await one('select public.hr_bot_feed_switch(false)');
  if ((await one("select count(*)::int from public.hr_bot_feed where state in ('due', 'sent', 'waits')")) !== 0 || (await tick()).on) fail('DB-FEED switched off, something still waits');
}

async function linkRules(db, { one, as, fail }) {
  const B = '0000000b-0000-4000-a000-000000002242', D = '900000000000000001', E = '900000000000000002';
  const player = async (id, sql) => { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]); try { return await as('authenticated', sql); } finally { await db.query("select set_config('request.jwt.claim.sub', '', false)"); } };
  const code = async (id) => { const r = await player(id, 'select public.hr_discord_code_new(0)'); if (!r.ok) throw new Error('HARNESS: no code: ' + js(r)); return r.code; };
  const link = (discord, c, key = 'the key') => as('anon', 'select public.hr_bot_link($1, $2, $3)', [key, discord, c]);
  const take = (done = []) => as('anon', 'select public.hr_bot_roles_take($1, $2::jsonb)', ['the key', js(done)]);
  const due = () => db.exec('update public.hr_discord_link set checked_at = null'), calm = () => db.exec('delete from public.hr_rate_counters');
  const who = (id) => one('select discord_id from public.hr_discord_link where user_id = $1', [id]);

  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [B]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'probe') on conflict (user_id) do nothing", [B]);
  const made = await player(B, 'select public.hr_create_character(0)');
  if (made.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + js(made));
  const first = await code(A);
  if (!(await as('anon', 'select public.hr_discord_code_new(0)')).raised || (await player('', 'select public.hr_discord_code_new(0)')).ok) fail('DB-LINK a code was given to nobody');
  if (await one('select count(*)::int from public.hr_discord_code where sha256 = $1', [first])) fail('DB-LINK the code is kept as it is typed');
  if ((await link(D, first, 'the kex')).error !== 'refused' || (await link('1; drop', first)).error !== 'bad_id') fail('DB-LINK a wrong key or a made-up id linked');
  const second = await code(A);
  if ((await link(D, first)).ok) fail('DB-LINK a replaced code still works');
  await db.exec("update public.hr_discord_code set expires_at = now() - interval '1 second'");
  if ((await link(D, second)).ok) fail('DB-LINK an old code works');
  const third = await code(A);
  if ((await link(D, ` ${third.slice(0, 4).toLowerCase()}-${third.slice(4)}`)).ok !== true || await who(A) !== D) fail('DB-LINK a good code did not link');
  if ((await link(E, third)).ok) fail('DB-LINK a code worked twice');
  await calm();
  for (let n = 0; n < 5; n++) await link(E, 'AAAAAAAA');
  if ((await link(E, 'AAAAAAAA')).error !== 'rate_limited') fail('DB-LINK a sixth guess in ten minutes was judged');
  for (let n = 0; n < 60; n++) await link(E, 'AAAAAAAA');
  if ((await link('900000000000000003', 'AAAAAAAA')).error !== 'bad_code') fail('DB-LINK one member\'s tries shut /link for everyone');
  await calm();
  const seen = await player(A, 'select public.hr_presence_quiet_set(0, false)'), mine = js(seen);
  if (mine.includes(D) || !mine.includes('"discord_linked":true')) fail('DB-LINK the envelope says ' + js(seen.envelope && seen.envelope.presence));

  const roles = async () => { await due(); const r = await take(); return (r.members || []).find((m) => m.id === D); };
  if (js(((await roles()) || {}).add) !== js(['boss_slayer', 'record_holder'])) fail('DB-ROLES five bosses and a record earn ' + js(await roles()));
  await db.exec('set session_replication_role = replica');
  await db.query('update public.player_state set level_xp = 30000000 where user_id = $1 and slot = 0', [A]);
  await db.exec("update public.trait_pieces set rarity = 'signature', traits = '[]', signature = 'probe' where not unopened and rarity = 'very_rare'");
  await db.exec('set session_replication_role = origin');
  const level = await one('select public.hr_level_of($1, 0)', [A]), tier = [75, 50, 25, 10].find((n) => level >= n);
  const got = await roles();
  if (!got || js([...got.add].sort()) !== js(['boss_slayer', 'level_' + tier, 'record_holder', 'signature_finder'].sort()) || got.drop.length || js(got).includes(A)) fail(`DB-ROLES at Level ${level} the player is owed ${js(got)}`);
  await take([{ id: D, roles: got.add }]);
  await db.query('update public.account_contact set discord_since = null where user_id = $1', [A]);
  if (await roles()) fail('DB-ROLES a linked player who is not shown in Discord loses the roles');
  await db.query('update public.account_contact set discord_since = now() where user_id = $1', [A]);
  if (await roles()) fail('DB-ROLES a member with every role is still owed one');
  await db.query('update public.player_state set presence_quiet = true where user_id = $1', [A]);
  const hid = await roles();
  if (!hid || hid.drop.length !== 4) fail('DB-ROLES a player who hides keeps the roles: ' + js(hid));
  await db.query('update public.player_state set presence_quiet = false where user_id = $1', [A]);

  if ((await link(E, await code(A))).ok !== true || await who(A) !== E) fail('DB-LINK a second link did not replace the first');
  if ((((await take()).members || []).find((m) => m.id === D) || { drop: [] }).drop.length !== 4) fail('DB-ROLES the old Discord account keeps the roles');
  if ((await link(E, await code(B))).ok !== true || await who(A) || await who(B) !== E) fail('DB-LINK one Discord account holds two game accounts');
  await link(D, await code(A)); await take([{ id: D, roles: ['boss_slayer'] }]);
  const out = await player(A, 'select public.hr_discord_unlink(0)');
  if (out.ok !== true || await who(A) || out.envelope.presence.discord_linked !== false) fail('DB-LINK unlinking in the game left the link');
  if (!((await take()).members || []).some((m) => m.id === D && m.drop.includes('boss_slayer'))) fail('DB-ROLES an unlinked player keeps a role');
  await take([{ id: D, roles: [] }]);
  if (await one('select count(*)::int from public.hr_discord_strip')) fail('DB-ROLES a Discord id is kept once its roles are off');
  await calm(); await take([{ id: D, roles: ['level_50'] }]);
  if (!((await take()).members || []).some((m) => m.id === D && m.drop.includes('level_50'))) fail('DB-ROLES a role given as the link ended is nobody\'s to take off');
  await take([{ id: D, roles: [] }]);
  await db.exec("insert into public.hr_discord_strip (discord_id, roles, at) values ('900000000000000009', '{level_10}', now() - interval '31 days'); insert into public.hr_bot_feed (key, kind, state, data) values ('tidy', 'depth', 'dropped', '{\"by\": []}')");
  await one('select public.hr_discord_tidy()::text');
  if (await one("select (select count(*) from public.hr_discord_strip where at < now() - interval '30 days') + (select count(*) from public.hr_bot_feed where data ? 'by' and state in ('told', 'dropped'))") > 0) fail('DB-ROLES what is kept 30 days outlives them');
  await take([{ id: E, roles: ['level_10'] }]);
  await db.query('delete from public.hr_discord_link where user_id = $1', [B]);   // as deleting the account does, by its foreign key
  if (!((await take()).members || []).some((m) => m.id === E && m.drop.includes('level_10'))) fail('DB-ROLES a deleted account keeps its role');
}

async function betaRules(db, { one, as, fail, hoursText }) {
  const id = (n) => `000000${n}-0000-4000-a000-000000002921`, NAMES = ['P', 'TWO', 'GM', 'MINE', 'LATE', 'RAW', 'BAD', 'SLOW', 'GOING', 'TEST'], IDS = NAMES.map((_, i) => id('c' + i)), [P, TWO, GM, MINE, LATE, RAW, BAD, SLOW, GOING, TEST] = IDS;
  await db.exec(`alter table auth.users add column if not exists email_confirmed_at timestamptz; alter table auth.users add column if not exists created_at timestamptz;
    create table if not exists auth.refresh_tokens (id bigserial primary key, user_id varchar, session_id uuid, created_at timestamptz)`);
  for (const [u, email, made, confirmed] of [[P, 'ann@gmail.com', '2026-12-01', true], [TWO, 'A.nn+two@googlemail.com', '2026-12-02', true], [GM, 'maker+gm@example.test', '2026-12-01', true],
    [MINE, 'maker+qa@example.test', '2026-12-01', true], [LATE, 'late@example.test', '2027-02-10', true], [RAW, 'raw@example.test', '2026-12-01', false], [BAD, 'bad@example.test', '2026-12-01', true],
    [SLOW, 'slow@example.test', '2026-12-01', '2027-02-10'], [GOING, 'going@example.test', '2026-12-01', true], [TEST, 'test@example.test', '2026-12-01', true]])
    await db.query('insert into auth.users (id, email, created_at, email_confirmed_at) values ($1, $2, $3, $4)', [u, email, made, confirmed === true ? made : confirmed || null]);
  await db.query("insert into public.hr_gm_accounts (user_id, note) values ($1, 'probe')", [GM]);
  await db.query('insert into public.hr_bans (user_id) values ($1)', [BAD]);

  await db.query("insert into public.hr_account_deletions (user_id, stand_in, requested_at, purge_at) values ($1, gen_random_uuid(), now(), now() + interval '7 days')", [GOING]);
  await db.query("insert into public.hr_lb_hidden (user_id, slot, reason, note) values ($1, null, 'test', 'probe')", [TEST]);

  /* ── the hours ── */
  const row = async (u) => (await db.query('select open_min::int as open, ranked_min::int as ranked, day_min as day from public.hr_online_time where user_id = $1', [u])).rows[0] || null;
  const count = async () => { await db.exec("update public.hr_online_time set counted_at = now() - interval '5 minutes'"); return one('select public.hr_online_count()'); };
  await db.exec('delete from public.social_presence; delete from public.hr_online_time');
  await db.query("insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now() - interval '55 seconds'), ($2, 0, now() - interval '3 minutes')", [P, LATE]);
  await count(); await one('select public.hr_online_count()');
  if (js(await row(P)) !== js({ open: 5, ranked: 5, day: 5 }) || await row(LATE)) fail('DB-HOURS five minutes read ' + js(await row(P)) + ', a closed page ' + js(await row(LATE)));
  await db.query("update public.hr_online_time set open_min = 720, ranked_min = 720, day_min = 720, day = (now() at time zone 'UTC')::date where user_id = $1", [P]); await count();
  if (js(await row(P)) !== js({ open: 725, ranked: 720, day: 725 })) fail('DB-HOURS past twelve hours the day reads ' + js(await row(P)));
  await db.query('update public.hr_online_time set day = day - 1 where user_id = $1', [P]); await count();
  if (js(await row(P)) !== js({ open: 730, ranked: 725, day: 5 })) fail('DB-HOURS the next day reads ' + js(await row(P)));
  for (const role of ['anon', 'authenticated', 'service_role']) if (!(await as(role, 'select public.hr_online_count()')).raised || !(await as(role, 'select count(*)::int from public.hr_online_time')).raised) fail('DB-HOURS ' + role + ' reaches the hours');

  /* before the file: 20 hours without a break on two devices at once, a night away, half an hour */
  let past = readFileSync(join(ROOT, 'supabase/migrations', HOURS), 'utf8').replace(/\r\n/g, '\n').split('-- ── the hours from before this file ──\n')[1].split('$mig$;')[0] + '$mig$;';
  for (const [from, to] of hoursText) past = past.replace(from, () => to);
  for (const s of ['0000000a-0000-4000-a000-00000000000a', '0000000a-0000-4000-a000-00000000000b'])
    await db.query("insert into auth.refresh_tokens (user_id, session_id, created_at) select $1, $2::uuid, '2026-12-03 00:00+00'::timestamptz + n * interval '1 hour' from generate_series(0, 20) n union all select $1, $2::uuid, '2026-12-04 12:00+00'", [P, s]);
  await db.exec('delete from public.hr_online_time'); await db.exec(past);
  const then = await row(P);
  if (js(then) !== js({ open: 1260, ranked: 750, day: 30 })) fail('DB-HOURS twenty hours, a night away and one visit read ' + js(then));
  await db.query('update public.hr_online_time set open_min = 9999 where user_id = $1', [P]); await db.exec(past);
  if ((await row(P)).open !== 9999) fail('DB-HOURS a second apply wrote over the hours');

  /* ── who is a beta player ── */
  const beta = async () => { const out = []; for (const [n, u] of NAMES.map((n, i) => [n, IDS[i]])) if (await one('select public.hr_beta_player($1)', [u])) out.push(n); return out.join(); };
  if (await beta() !== 'P,TWO,LATE,SLOW') fail('DB-BETA while the beta is on: ' + await beta());
  await db.exec("update public.hr_beta_rule set before = '2027-01-28'");
  if (await beta() !== 'P,TWO') fail('DB-BETA once it is over: ' + await beta());
  await db.exec('delete from public.hr_online_time');
  if (await beta() !== 'P,TWO') fail('DB-BETA the hours decide it: ' + await beta());
  await db.query("insert into public.hr_online_time (user_id, open_min, ranked_min, day, day_min, counted_at) values ($1, 6000, 4500, current_date, 0, now()), ($2, 60, 60, current_date, 0, now())", [TWO, P]);
  const list = (await db.query('select * from public.hr_beta_list()')).rows.filter((r) => [P, TWO].includes(r.account));
  if (list.length !== 1 || list[0].account !== TWO || list[0].accounts.length !== 2 || list[0].banned || Number(list[0].hours) !== 101 || list[0].rank !== 3 || js(list).includes('@')) fail('DB-BETA one person with two accounts reads ' + js(list));
  await db.query('insert into public.hr_bans (user_id) values ($1)', [TWO]);
  const [left] = (await db.query('select * from public.hr_beta_list() where account = $1', [P])).rows;
  if (!left || left.accounts.length !== 1 || left.banned !== true) fail('DB-BETA a banned player\'s other account reads ' + js(left));
  await db.query('delete from public.hr_bans where user_id = $1', [TWO]);
  for (const role of ['anon', 'authenticated', 'service_role']) for (const sql of ['select count(*)::int from public.hr_beta_list()', `select public.hr_beta_player('${P}')`, 'select count(*)::int from public.hr_beta_rule'])
    if (!(await as(role, sql)).raised) fail(`DB-BETA ${role} may run ${sql}`);

  /* ── what a linked account wears ── */
  const wears = () => one('select to_jsonb(public.hr_discord_roles_of($1))', [P]);
  if (js(await wears()) !== js(['beta_tester'])) fail('DB-BETA with no hero the account wears ' + js(await wears()));
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'probe') on conflict (user_id) do nothing", [P]);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [P]);
  const made = await as('authenticated', 'select public.hr_create_character(0)');
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  if (made.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + js(made));
  for (const [min, want] of [[299, []], [300, ['play_1']], [1500, ['play_2']], [4500, ['play_3']], [12000, ['play_4']], [29999, ['play_4']], [30000, ['play_5']]]) {
    await db.query('update public.hr_online_time set open_min = 99999, ranked_min = $2 where user_id = $1', [P, min]);
    if (js(await wears()) !== js(['beta_tester', ...want])) fail(`DB-HOURS ${min} minutes earn ${js(await wears())}`);
  }
  for (const key of ['play_1', 'play_2', 'play_3', 'play_4', 'play_5', 'beta_tester']) if (!BOT_ROLES.some((r) => r.key === key)) fail('DB-HOURS the bot has no role for ' + key);
  await db.query('update public.player_state set presence_quiet = true where user_id = $1', [P]);
  if (js(await wears()) !== js(['beta_tester'])) fail('DB-HOURS a player who hides wears ' + js(await wears()));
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
  ['DB-WORDS', 'events.js', 'if (head) { head.ends = Date.parse(e.ends); continue; }', ''],
  ['DB-BOOK', 'commands.js', 'find((r) => r.id === typed)', 'find(() => false)'],
  ['DB-SLOW', 'handler.js', 'recent.length >= PER_MINUTE', 'false'],
  ['DB-CALL', 'handler.js', '(await isOurs(mark, config.key))', 'true'],
  ['DB-CALL', 'feed.js', '!!key && same(', 'same('],
  ['DB-CALL', 'feed.js', ', flags: SILENT', ''],
  ['DB-TOLD', 'feed.js', 'if (!(await post(p, deps))) break;', 'await post(p, deps);'],
  ['DB-TOLD', 'board.js', '...(file ? {} : { attachments: [] }), ', ''],
  ['DB-QUEUE', 'handler.js', 'function ours(deps) {', 'async function ours(deps) {\n  await tell(deps);'],
  ['DB-TOLD', 'handler.js', 'await deps.pin(', 'await deps.send('],
  ['DB-WORDS', 'feed.js', 'heroes.map((h) => plain(h.name))', 'heroes.map((h) => h.name)'],
  ['DB-LINK', 'handler.js', "(i.member && i.member.user && i.member.user.id)", '(i.user && i.user.id)'],
  ['DB-LINK', 'commands.js', "return quietly(code === null", "return ((data) => ({ data }))(code === null"],
  ['DB-ROLES', 'roles.js', ' || refused >= REFUSALS', ''],
  ['DB-ROLES', 'roles.js', "Object.hasOwn(ids, key) ?", 'true ?'],
  ['DB-PICTURE', 'picture.js', 'if (mask && colors) recolourPixels(', 'if (false) recolourPixels('],
];
const CHAIN = [
  ['DB-KEY', "k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')", 'true'],
  ['DB-FIELDS', "return jsonb_build_object('ok', true, 'name',", "return jsonb_build_object('ok', true, 'id', v_u, 'name',"],
  ['DB-HIDDEN', ' and not ps.presence_quiet)', ')'],
  ['DB-HIDDEN', 'coalesce(public.hr_admitted(p_user), false)', 'true'],
  ['DB-HIDDEN', 'not public.hr_name_blocked(public.hr_character_name(p_user, p_slot))', 'true'],
  ['DB-HIDDEN', 'g.user_id = p_user', 'false'],
  ['DB-HIDDEN', 'where c.user_id = p_user and c.discord_since is not null)', ')'],
  ['DB-HIDDEN', '(h.slot is null or h.slot = p_slot)', 'false'],
];

const FEEDS = [
  ['DB-FEED', ' and c.discord_since <= least(w.found_at, w.created_at)', ''],
  ['DB-SINCE', "where f.user_id = new.user_id and f.state in ('waits', 'due', 'sent')", 'where false'],
  ['DB-SINCE', 'from public.hr_bot_held(new.user_id) h group by', 'from public.hr_bot_held(new.user_id) h where false group by'],
  ['DB-SINCE', 'from public.player_state ps where ps.user_id = new.user_id\n', 'from public.player_state ps where false\n'],
  ['DB-SINCE', "where b.v->>'u' <> new.user_id::text", ''],
  ['DB-FEED', "s.id and s.on_since is not null)\n     or not exists", "s.id)\n     or not exists"],
  ['DB-FEED', "perform public.hr_bot_records(false);", ''],
  ['DB-FEED', "case when r.unopened then 'waits' else 'due' end", "'due'"],
  ['DB-FEED', "and p.period_key = '' and p.value > 0 and p.updated_at < now()", 'and false'],
  ['DB-FEED', "if not public.hr_bot_shown(r.user_id, r.slot) then update", 'if false then update'],
  ['DB-FEED', 'continue when v_mine >= c_account;', ''],
  ['DB-FEED', ' or v_hour >= c_hour', ''],
  ['DB-FEED', 'exception when others then', "exception when sqlstate 'HR000' then"],
  ['DB-FEED', "and f.state = 'sent';\n  if p_more", "and false;\n  if p_more"],
  ['DB-FEED', "r.data - 'by' - 'piece'", 'r.data'],
];
const LINKS = [
  ['DB-ROLES', 'and public.hr_bot_may(ps.user_id, ps.slot)', 'and public.hr_bot_shown(ps.user_id, ps.slot)'],
  ['DB-LINK', "    and c.expires_at > now() returning", '    returning'],
  ['DB-LINK', "'discord_link', 5, interval '10 minutes'", "'discord_link', 5000, interval '10 minutes'"],
  ['DB-LINK', "where user_id = p_user or discord_id = p_discord returning", 'where user_id = p_user returning'],
  ['DB-ROLES', "if not found and cardinality(r.roles) > 0 then", 'if false then'],
  ['DB-ROLES', "and public.hr_bot_may(ps.user_id, ps.slot);", ';'],
  ['DB-ROLES', "if cardinality(old.roles) > 0 then", 'if false then'],
  ['DB-ROLES', "if cardinality(r.roles) = 0 then delete", 'if false then delete'],
];

/* 2920's defects are judged with 2921 on top of it: what the hours are for */
const HOURLY = [
  ['DB-HOURS', "where t.counted_at < now() - interval '4 minutes'", 'where true'],
  ['DB-HOURS', "sp.seen_at > now() - interval '2 minutes'", 'true'],
  ['DB-HOURS', 'greatest(0, c_day - case', 'greatest(0, 99999 - case'],
  ['DB-HOURS', "      day_min = case when t.day = excluded.day then t.day_min else 0 end + c_step", '      day_min = t.day_min + c_step'],
  ['DB-HOURS', "case when x.next - x.at <= interval '66 minutes' then x.next else", 'case when x.next is not null then x.next else'],
  ['DB-HOURS', 'sum(least(d.mins, 720))', 'sum(d.mins)'],
];
const BETAS = [
  ['DB-BETA', "or v_u->>'email_confirmed_at' is null", ''],
  ['DB-BETA', '>= v_before, true)', '>= v_before, true) and false'],
  ['DB-BETA', "greatest((v_u->>'created_at')::timestamptz, (v_u->>'email_confirmed_at')::timestamptz)", "(v_u->>'created_at')::timestamptz"],
  ['DB-BETA', 'd.user_id = p_user)', 'false)'],
  ['DB-BETA', "h.reason = 'test')", 'false)'],
  ['DB-BETA', "replace(x.name, '.', '')", 'x.name'],
  ['DB-BETA', 'where public.hr_beta_person(xu.email) = p.person)', 'where false)'],
  ['DB-BETA', 'where b.user_id = p_user)', 'where false)'],
  ['DB-BETA', "g.user_id = p_user or public.hr_beta_person(gu.email) = public.hr_beta_person(v_u->>'email')", 'g.user_id = p_user'],
  ['DB-BETA', 'coalesce(public.hr_beta_person(u.email), u.id::text)', 'u.id::text'],
  ['DB-HOURS', 'array[5, 25, 75, 200, 500]::bigint[]), 0);', 'array[5, 25, 75, 200, 499]::bigint[]), 0);'],
  ['DB-HOURS', 'public.hr_play_rank((select t.ranked_min', 'public.hr_play_rank((select t.open_min'],
];

const BOT_FILES = readdirSync(BOT);
const rulesOf = async (dir) => handlerRules(Object.assign({}, ...await Promise.all(['handler.js', 'commands.js', 'picture.js', 'roles.js', 'board.js'].map((f) => import(pathToFileURL(join(dir, f)).href)))));

async function handlerWith(file, from, to) {
  const dir = mkdtempSync(join(ROOT, 'services', '.bot-mutant-'));   // beside the shipped one: it reads ../../src
  try {
    for (const f of BOT_FILES) {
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
  for (const [mig, rows] of [[MIG, CHAIN], [FEED, FEEDS], [LINK, LINKS], [HOURS, HOURLY], [BETA, BETAS]]) {
    const text = readFileSync(join(ROOT, 'supabase/migrations', mig), 'utf8').replace(/\r\n/g, '\n'), check = text.indexOf('do $chk$');
    for (const [rule, from, to] of rows) {
      if (text.slice(0, check).split(from).length !== 2) { red.push('the anchor is not in ' + mig + ' once: ' + from); continue; }
      /* the file's own self-check would refuse the mutant: it is cut, so this guard is what is proven */
      let got;
      try { got = await chainRules(new Map([[mig, [[from, to], [text.slice(check), '']]]]), mig === HOURS ? BETA : mig); } catch (e) { got = [`the replay stopped: ${e.message}`]; }
      if (!got.some((m) => m.startsWith(rule))) red.push(`SURVIVED ${rule}: ${from}${got.length ? ' (it read: ' + got[0].slice(0, 200) + ')' : ''}`);
    }
  }
  console.log(red.length ? red.join('\n') : `discord-bot --mutate: ${HANDLER.length + CHAIN.length + FEEDS.length + LINKS.length + HOURLY.length + BETAS.length} planted defects, every one caught`);
} else {
  red = await rulesOf(BOT);
  if (!process.argv.includes('--static')) red.push(...await chainRules());
  console.log(red.length ? red.map((r) => '✗ ' + r).join('\n') : `discord-bot: green (${book.items.length} items, ${book.grounds.length} grounds)`);
}
process.exit(red.length ? 1 : 0);
