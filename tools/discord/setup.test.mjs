#!/usr/bin/env node
// Plays setup.mjs against a made-up Discord server held in memory: node tools/discord/setup.test.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), home = fs.mkdtempSync(path.join(os.tmpdir(), 'discord-'));
const SECRET = 'aaaa.bbbb.cccc'; let next = 200n; const id = () => String(++next);
const ch = (i, name, type, parent_id = null, more = {}) => ({ id: i, name, type, parent_id, topic: null, position: Number(i) - 100, permission_overwrites: [], ...more });
const S = {
  guild: { id: '1', name: 'Hearthrise', owner_id: '7', features: [], verification_level: 0, premium_tier: 0, mfa_level: 0, default_message_notifications: 0, icon: null,
    roles: [{ id: '1', name: '@everyone', position: 0 }, { id: '50', name: 'Hearthrise', position: 1, managed: true, tags: { bot_id: '8' } }] },
  channels: [ch('101', 'Text Channels', 4), ch('102', 'general', 0, '101'), ch('103', 'huntera-guild', 0, '101', { permission_overwrites: [{ id: '1', type: 0, allow: '0', deny: '1024' }] }),
    ch('104', 'changelog', 0, '101'), ch('105', 'bug-reports', 0, '101'), ch('106', 'General', 2), ch('107', 'server-hub', 20), ch('108', 'clan-recruitment', 0, '101'), ch('110', 'suggestions', 0, '101')],
  threads: [],
  messages: { 104: [{ id: '500', type: 0, webhook_id: '9', author: { id: '9', username: 'Changelog' }, content: 'x', timestamp: '2026-12-24T00:00:00Z' }] }, rules: [], emojis: [], onboarding: null,
};
const wrote = []; let limited = false;
const server = http.createServer(async (q, r) => {
  let raw = Buffer.alloc(0); for await (const b of q) raw = Buffer.concat([raw, b]);
  const out = (code, o) => { r.writeHead(code, { 'Content-Type': 'application/json' }); r.end(o === undefined ? '' : JSON.stringify(o)); };
  if (q.headers.authorization !== `Bot ${SECRET}`) return out(401, {});
  const form = /multipart/.test(q.headers['content-type'] || ''), text = raw.toString('latin1');
  const body = !raw.length ? null : form ? JSON.parse(Buffer.from(text.split('name="payload_json"\r\n\r\n')[1].split('\r\n--')[0], 'latin1').toString()) : JSON.parse(raw);
  const [p] = q.url.split('?'), m = q.method, k = `${m} ${p}`;
  if (m !== 'GET') { if (!limited) { limited = true; return out(429, { retry_after: 0.01 }); } wrote.push({ k, body, form }); }
  let x;
  if (k === 'GET /applications/@me') return out(200, { id: '77', verify_key: 'pub', bot_public: true });
  if (k === 'GET /users/@me') return out(200, { id: '8' });
  if (k === 'GET /users/@me/guilds') return out(200, [{ id: '1' }]);
  if (k === 'GET /guilds/1') return out(200, S.guild);
  if (k === 'GET /guilds/1/channels') return out(200, S.channels);
  if (k === 'POST /guilds/1/roles') { x = { id: id(), position: 1, ...body }; S.guild.roles.push(x); return out(200, x); }
  if (k === 'PATCH /guilds/1/roles') return out(400, { message: 'Missing Permissions' });
  if (/^PUT \/guilds\/1\/members\/7\/roles\//.test(k)) return out(204);
  if (k === 'POST /guilds/1/channels') {
    if (/town-crier/.test(body.name) && body.permission_overwrites.some((o) => BigInt(o.deny) & (1n << 38n))) return out(403, { code: 50013 });   // one refusal, see stepwise()
    if (body.type === 5 && !S.guild.features.includes('COMMUNITY')) return out(400, { message: 'needs Community' });
    x = { topic: null, position: 99, ...body, id: id() }; S.channels.push(x); return out(201, x);
  }
  if (k === 'PATCH /guilds/1/channels') { for (const o of body) S.channels.find((c) => c.id === o.id).position = o.position; return out(204); }
  if ((x = /^PUT \/channels\/(\d+)\/permissions\/(\d+)$/.exec(k))) {
    if (BigInt(body.deny) & (1n << 38n)) return out(403, { code: 50013 });
    const l = S.channels.find((c) => c.id === x[1]).permission_overwrites, o = l.find((y) => y.id === x[2]); if (o) Object.assign(o, body); else l.push({ id: x[2], ...body }); return out(204);
  }
  if ((x = /^PATCH \/channels\/(\d+)$/.exec(k)) && S.threads.some((t) => t.id === x[1])) { const t = S.threads.find((y) => y.id === x[1]); t.flags = body.flags; t.thread_metadata.locked = body.locked; return out(200, t); }
  if ((x = /^PATCH \/channels\/(\d+)$/.exec(k)) && body.permission_overwrites && /town-crier/.test(S.channels.find((c) => c.id === x[1]).name)) return out(403, { code: 50013 });
  if ((x = /^PATCH \/channels\/(\d+)$/.exec(k))) return out(200, Object.assign(S.channels.find((c) => c.id === x[1]), body));
  if ((x = /^GET \/channels\/(\d+)\/messages$/.exec(k))) { if (x[1] === '103') return out(500, 'the Huntera channel was read'); return out(200, [...(S.messages[x[1]] || [])].reverse()); }
  if ((x = /^POST \/channels\/(\d+)\/messages$/.exec(k))) { const o = { id: id(), type: 0, author: { id: '8' }, timestamp: '', content: body.content || '', components: body.components }; assert(body.flags & 4096, 'a post was not silent'); (S.messages[x[1]] ||= []).push(o); return out(200, o); }
  if ((x = /^PATCH \/channels\/(\d+)\/messages\/(\d+)$/.exec(k))) return out(200, Object.assign(S.messages[x[1]].find((o) => o.id === x[2]), { content: body.content || '', components: body.components }));
  if (k === 'GET /guilds/1/auto-moderation/rules') return out(200, S.rules);
  if (k === 'POST /guilds/1/auto-moderation/rules') { x = { ...body, id: id(), exempt_channels: S.forget ? [] : body.exempt_channels }; S.rules.push(x); return out(200, x); }
  if ((x = /^PATCH \/guilds\/1\/auto-moderation\/rules\/(\d+)$/.exec(k))) return out(200, Object.assign(S.rules.find((o) => o.id === x[1]), body));
  if (k === 'GET /guilds/1/emojis') return out(200, S.emojis);
  if (k === 'POST /guilds/1/emojis') { assert(body.image.length < 262144 * 4 / 3, `${body.name} is over 256 KB`); x = { id: id(), name: body.name, animated: body.image.startsWith('data:image/gif'), user: { id: '8' } }; S.emojis.push(x); return out(201, x); }
  if ((x = /^DELETE \/guilds\/1\/emojis\/(\d+)$/.exec(k))) { S.emojis = S.emojis.filter((e) => e.id !== x[1]); return out(204); }
  if ((x = /^GET \/channels\/(\d+)\/webhooks$/.exec(k))) return S.hooks ? out(200, []) : out(403, { code: 50013 });
  if ((x = /^POST \/channels\/(\d+)\/webhooks$/.exec(k))) return out(200, { id: id(), token: 'hook-secret', user: { id: '8' } });
  if (k === 'PATCH /guilds/1') { if (body.rules_channel_id && !S.admin) return out(403, { code: 50013 }); const { icon, splash, ...o } = body; Object.assign(S.guild, o); return out(200, {}); }
  if (k === 'GET /guilds/1/threads/active') return out(200, { threads: S.threads.filter((t) => !t.thread_metadata.archived) });
  if ((x = /^GET \/channels\/(\d+)\/threads\/archived\/public$/.exec(k))) { const l = S.threads.filter((t) => t.parent_id === x[1] && t.thread_metadata.archived), i = q.url.includes('before=') ? 1 : 0; return out(200, { threads: l.slice(i, i + 1), has_more: l.length > i + 1 }); }
  if ((x = /^POST \/channels\/(\d+)\/threads$/.exec(k))) {
    assert(body.message.flags & 4096, 'a post was not silent'); assert(body.name.length <= 100 && body.message.content.length <= 2000 && !/\{[#:]/.test(body.message.content)); assert.equal(body.message.attachments.length > 0, form);
    const t = { id: id(), parent_id: x[1], name: body.name, flags: 0, thread_metadata: { archived: false, locked: false }, reactions: [] }; S.threads.push(t); return out(201, t);
  }
  if ((x = /^GET \/channels\/(\d+)\/messages\/(\d+)$/.exec(k))) { const t = S.threads.find((y) => y.id === x[1]); return t.gone ? out(404, { code: 10008 }) : out(200, { id: t.id, reactions: t.reactions }); }
  if ((x = /^PUT \/channels\/(\d+)\/messages\/\d+\/reactions\/([^/]+)\/@me$/.exec(k))) { const t = S.threads.find((y) => y.id === x[1]); if (t.broken) return out(500, {}); t.reactions.push({ me: true, emoji: { name: decodeURIComponent(x[2]) } }); return out(204); }
  if (k === 'GET /guilds/1/onboarding') return out(200, S.onboarding || { enabled: false, prompts: [], default_channel_ids: [] });
  if (k === 'PUT /guilds/1/onboarding') { S.onboarding = body; return out(200, body); }
  return out(404, { k });
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
fs.mkdirSync(path.join(home, 'Documents')); fs.writeFileSync(path.join(home, 'Documents', 'discord-bot-token.txt'), `\uFEFF${SECRET}\r\n`);
const run = (...args) => play('setup.mjs', ...args), play = (file, ...args) => new Promise((done) => {
  const p = spawn(process.execPath, [path.join(HERE, file), ...args], { env: { ...process.env, DISCORD_API: `http://127.0.0.1:${server.address().port}`, DISCORD_HOME: home, DISCORD_PAUSE: '0', NODE_USE_ENV_PROXY: '0' } });
  let out = ''; const quiet = () => assert(!out.includes('hook-secret'), 'a webhook address was printed'); p.on('close', quiet); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => { assert(!out.includes(SECRET), 'the token was printed'); done({ code, out }); });
});
const mapFile = path.join(home, 'map.json'), map = (o) => fs.writeFileSync(mapFile, JSON.stringify(o)), copy = (o) => JSON.parse(JSON.stringify(o));
const start = copy(S.channels), hunt = copy(S.channels[2]), byName = (n) => S.channels.find((c) => c.name === n || c.name.replace(/^[^\p{L}]+/u, '') === n);
let r = await run('read'); assert.equal(r.code, 0, r.out); assert.match(r.out, /huntera-guild {2}\[private\] {2}<- Huntera\? \*\*\*/);
map({ place: {} }); r = await run('apply', '--map', mapFile); assert.equal(r.code, 1); assert.match(r.out, /Huntera/);
map({ huntera: '103' }); r = await run('apply', '--map', mapFile); assert.match(r.out, /place these/);
map({ huntera: '103', place: { 103: 'general' }, leave: ['101'] }); r = await run('apply', '--map', mapFile); assert.match(r.out, /stay as they are/);
map({ huntera: '103', place: { 102: 'general', 104: 'patch-notes', 105: 'bug-reports', 106: 'hearthside', 108: 'clan-recruitment', 110: 'suggestions' }, leave: ['101', '107'] });
r = await run('plan', '--map', mapFile); assert.equal(r.code, 0, r.out); assert.match(r.out, /clan-recruitment  BECOMES PRIVATE/); assert.match(r.out, /webhook Changelog/); assert.equal(wrote.length, 0, 'something was written before apply');
r = await run('apply', '--map', mapFile); assert.equal(r.code, 0, r.out);
const backup = /backup (.+)/.exec(r.out)[1].trim();
const seen = (n) => (BigInt(byName(n).permission_overwrites.find((o) => o.id === '1').deny) & 1024n) === 0n;
assert.equal(byName('patch-notes').id, '104'); assert(!/\{[#:]/.test(JSON.stringify(S.messages[byName('welcome').id][0].components))); assert.match(r.out, /town-crier \(\d+\): the bot needs Manage Webhooks/);
assert.match(r.out, /town-crier: Discord refused deny SEND_IN_THREADS for 1/); assert.notEqual(BigInt(byName('town-crier').permission_overwrites.find((o) => o.id === '1').deny) & 2048n, 0n);
assert(!seen('town-crier') && !seen('leaderboard') && seen('welcome')); S.hooks = true; assert.equal(byName('patch-notes').type, 0);
assert.notEqual(BigInt(byName('staff-chat').permission_overwrites.find((o) => o.id === '1').deny) & 1024n, 0n);
assert.equal(byName('clan-recruitment').parent_id, byName('Archive').id);
S.guild.features = ['COMMUNITY', 'NEWS']; S.guild.rules_channel_id = '109'; S.channels.push(ch('109', 'rules', 0));
r = await run('apply', '--map', mapFile); assert.match(r.out, /place these/);
map({ ...JSON.parse(fs.readFileSync(mapFile)), place: { ...JSON.parse(fs.readFileSync(mapFile)).place, [byName('rules').id]: 'rules', 109: 'rules-spare' } });
r = await run('apply', '--map', mapFile); assert.equal(r.code, 0, r.out); assert.match(r.out, /BY HAND/); assert.equal(S.channels.find((c) => c.id === '109').parent_id, null);
S.admin = true; r = await run('apply', '--map', mapFile, '--onboarding', '--icon'); assert.equal(r.code, 0, r.out);
assert.equal(byName('patch-notes').type, 5); assert.equal(S.guild.rules_channel_id, byName('rules').id); assert.equal(S.guild.public_updates_channel_id, byName('staff-chat').id); assert(!seen('rules-spare') && seen('rules')); assert.equal(S.messages[byName('welcome').id].length, 1);
assert(fs.readFileSync(path.join(home, '.hearthrise', 'discord-feed-webhook'), 'utf8').endsWith('hook-secret'));
assert(S.onboarding.default_channel_ids.every(Boolean)); assert(S.rules.length === 4 && S.rules.every((x) => x.enabled && x.exempt_channels[0] === '103'));
// #proposals: a forum with the pinned guide, the first ideas with both votes, and #suggestions open beside it.
const forum = byName('proposals'), votesOn = (t) => t.reactions.map((x) => x.emoji.name).join(' ');
assert.equal(forum.type, 15); assert.equal(forum.default_reaction_emoji.emoji_name, '✅'); assert(seen('proposals') && seen('suggestions') && byName('suggestions').id === '110');
assert.deepEqual(S.threads.map((t) => [votesOn(t), t.flags, t.thread_metadata.locked]), [['', 2, true], ['✅ ❌', 0, false], ['✅ ❌', 0, false]]);
// #suggestions comes back out of the Archive as it was: its place, its permissions, and new members get it. The join questions keep their answers.
{ const q = S.onboarding, c = S.channels.find((x) => x.id === '110'), was = copy(c), mod = S.guild.roles.find((x) => x.name === 'Moderator').id, v = 1024n;
  c.name = 'suggestions'; c.parent_id = byName('Archive').id;
  for (const o of c.permission_overwrites) { if (o.id === '1') o.deny = String(BigInt(o.deny) | v); if (o.id === mod) o.allow = String(BigInt(o.allow) | v); }
  c.permission_overwrites.push({ id: '50', type: 0, allow: String(v | 2048n), deny: '0' }); assert(!seen('suggestions'));
  q.default_channel_ids = q.default_channel_ids.filter((x) => x !== '110'); const n = q.default_channel_ids.length;
  q.prompts[0].options[0] = { ...q.prompts[0].options[0], emoji: { id: null, name: '📜', animated: false } }; const ids = q.prompts.map((x) => x.id), at = wrote.length;
  const card = S.messages[byName('welcome').id][0], good = copy(card.components); card.components = JSON.parse(JSON.stringify(good).replaceAll(`<#${forum.id}> when`, '<#110> when'));
  r = await run('plan', '--map', mapFile); assert.equal(r.code, 0, r.out); assert.equal(wrote.length, at, 'plan wrote something');
  assert.deepEqual(r.out.split('\n').filter((l) => /^change: (suggestions|welcome post|channels|new|proposals)/.test(l)), ['change: suggestions moves to Help and Feedback', 'change: suggestions permissions', "change: welcome post - :mend: #suggestions when you've got an idea", "change: welcome post + :mend: #proposals when you've got an idea", `change: channels for new members: + #suggestions, the other ${n} and the join questions stay`]);
  r = await run('apply', '--map', mapFile); assert.equal(r.code, 0, r.out); assert.deepEqual(card.components, good); assert.deepEqual({ ...c, position: 0 }, { ...was, position: 0 });
  assert(S.onboarding.default_channel_ids.includes(forum.id) && S.onboarding.default_channel_ids.includes('110') && S.onboarding.default_channel_ids.length === n + 1); assert.deepEqual(S.onboarding.prompts.map((x) => x.id), ids);
  assert(!S.onboarding.prompts[0].options[0].emoji && S.onboarding.prompts[0].options[0].emoji_name === '📜');
  const ks = wrote.slice(at).map((x) => x.k); assert(ks.indexOf('PATCH /channels/110') >= 0 && ks.indexOf('PATCH /channels/110') < ks.indexOf('PUT /guilds/1/onboarding')); }
// A player's post gets both votes once; one that fails holds nobody up and is tried again; a deleted one and another channel's thread are left.
{ const mk = (more) => { const t = { id: id(), parent_id: forum.id, name: 'idea', flags: 0, thread_metadata: { archived: false, locked: false }, reactions: [], ...more }; S.threads.push(t); return t; };
  const bad = mk({ broken: true }), gone = mk({ gone: true }), own = mk({ reactions: [{ me: false, emoji: { name: '✅' } }] }), other = mk({ parent_id: '102' }), at = wrote.length;
  r = await play('votes.mjs'); assert.equal(r.code, 0, r.out); assert.match(r.out, /would add ✅ ❌/); assert.equal(wrote.length, at, 'a dry run voted');
  r = await play('votes.mjs', '--go'); assert.equal(r.code, 1); assert.equal(votesOn(own), '✅ ✅ ❌'); assert.equal(votesOn(other) + votesOn(S.threads[0]) + votesOn(bad), '');
  delete bad.broken; r = await play('votes.mjs', '--go'); assert.equal(r.code, 0, r.out); assert.equal(votesOn(bad), '✅ ❌');
  const quiet = wrote.length; r = await play('votes.mjs', '--go'); assert.equal(r.code, 0, r.out); assert.equal(wrote.length, quiet); assert.equal(r.out, '');
  S.threads = S.threads.filter((t) => t !== gone); S.threads.slice(1, 3).forEach((t) => { t.thread_metadata.archived = true; }); }   // folded away posts are not made again
const n = S.channels.length, w0 = wrote.length; r = await run('apply', '--map', mapFile); assert.equal(r.code, 0, r.out);
assert.equal(S.channels.length, n); assert.deepEqual(wrote.slice(w0).map((x) => x.k.replace(/\d+$/, '').replace(/\d+\/permissions\/$/, '')).sort(), ['PATCH /channels/', 'PATCH /guilds/1/channels', 'PUT /channels/', 'PUT /guilds/1/members/7/roles/'], 'a second run changed something');
assert.deepEqual(S.channels.find((c) => c.id === '103'), hunt); assert(wrote.every((x) => !x.k.startsWith('DELETE')));
const rat = S.emojis.find((e) => e.name === 'rat').id, many = S.emojis.length; r = await run('apply', '--map', mapFile, '--redraw', 'rat'); assert.equal(r.code, 0, r.out);
assert(S.emojis.length === many && !S.emojis.some((e) => e.id === rat)); assert(JSON.stringify(S.messages[byName('welcome').id][0].components).includes(S.emojis.find((e) => e.name === 'rat').id));
r = await run('undo', '--backup', backup); assert.equal(r.code, 0, r.out);
for (const c of start) assert.deepEqual(S.channels.find((x) => x.id === c.id), c);
// A private Huntera channel the list leaves out: no earlier category is edited, and a filter rule that forgets it stays off.
S.channels = copy(start).filter((c) => c.id !== '103'); S.threads = []; S.rules = []; S.guild.features = []; S.forget = true;
map({ huntera: '103', place: { 101: 'town', 102: 'general' }, leave: ['104', '105', '106', '107', '108', '110'] }); r = await run('apply', '--map', mapFile); assert.match(r.out, /no earlier category/);
map({ huntera: '103', place: { 102: 'general' }, leave: ['101', '104', '105', '106', '107', '108', '110'] }); r = await run('apply', '--map', mapFile); assert.equal(r.code, 0, r.out);
assert(S.rules.length === 4 && S.rules.every((x) => !x.enabled)); assert.deepEqual(S.channels.find((c) => c.id === '101'), start[0]);
server.close(); fs.rmSync(home, { recursive: true });
console.log(`ok: ${wrote.length} writes, none to the Huntera channel, second run changed nothing, undo put every earlier channel back`);
