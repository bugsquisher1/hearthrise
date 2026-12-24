#!/usr/bin/env node
// Makes the Hearthrise Discord server match layout.mjs, through the Hearthrise bot. It adds and edits, never deletes.
//
//   node tools/discord/setup.mjs read                          every channel, and which looks like the Huntera guild chat
//   node tools/discord/setup.mjs plan  --map <file>            what apply would do, nothing sent
//   node tools/discord/setup.mjs apply --map <file> [--onboarding]
//   node tools/discord/setup.mjs undo  --backup <file>         old names, places, topics and permissions back
//
// The map file says where each existing channel goes: { "huntera": "<id>", "place": { "<id>": "<layout key>" }, "leave": ["<id>"] }.
// The Huntera channel is never written to: send() refuses any request that names it, and apply compares it before and after.
// The bot token is read from a file on Tyler's PC and is never printed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROLES, CATEGORIES, POSTS, FILTER, EMOJI, ONBOARDING, bits } from './layout.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const API = process.env.DISCORD_API || 'https://discord.com/api/v10';
const HOME = process.env.DISCORD_HOME || os.homedir();
const TOKEN_FILES = [path.join(HOME, '.hearthrise', 'discord-bot-token'), path.join(HOME, 'Documents', 'discord-bot-token.txt')];
const TEXT = 0, VOICE = 2, CATEGORY = 4, NEWS = 5;
const TYPE = { 0: 'text', 2: 'voice', 4: 'category', 5: 'news', 13: 'stage', 15: 'forum', 16: 'media' };

const [mode, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(`--${name}`);
const value = (name) => { const i = rest.indexOf(`--${name}`); return i < 0 ? null : rest[i + 1]; };
const stop = (why) => { console.error(`STOPPED: ${why}`); process.exit(1); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function token() {
  const file = TOKEN_FILES.find((f) => fs.existsSync(f));
  if (!file) stop(`no bot token file. Looked for ${TOKEN_FILES.join(' and ')}`);
  const raw = fs.readFileSync(file);
  const text = raw[0] === 0xff && raw[1] === 0xfe ? raw.toString('utf16le') : raw.toString('utf8');
  const t = text.replace(/[\uFEFF\s]/g, '');
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(t)) stop('the token file does not hold a bot token');
  return t;
}

const AUTH = `Bot ${token()}`;
let huntera = null;   // the one channel nothing may touch
let dry = mode !== 'apply' && mode !== 'undo';

async function send(method, route, body, files) {
  if (method !== 'GET') {
    if (method === 'DELETE') throw new Error('this script does not delete');
    const said = route + JSON.stringify(body ?? {}, (k, v) => (k === 'exempt_channels' ? undefined : v));
    if (huntera && said.includes(huntera)) throw new Error(`refused: ${method} ${route} names the Huntera channel`);
    if (dry) throw new Error(`refused: ${method} ${route} outside apply`);
  }
  for (let go = 0; go < 6; go++) {
    const headers = { Authorization: AUTH, 'User-Agent': 'DiscordBot (https://hearthrise.net, 1)' };
    let payload;
    if (files) {
      payload = new FormData();
      payload.set('payload_json', JSON.stringify(body));
      files.forEach((f, i) => payload.set(`files[${i}]`, new Blob([fs.readFileSync(f)], { type: 'image/png' }), path.basename(f)));
    } else if (body !== undefined) { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
    const res = await fetch(API + route, { method, headers, body: payload });
    if (res.status === 429) { await wait(1000 * ((await res.json()).retry_after || 2) + 250); continue; }
    if (!res.ok) throw new Error(`${method} ${route}: HTTP ${res.status} ${(await res.text()).slice(0, 400)}`);
    if (method !== 'GET') await wait(Number(process.env.DISCORD_PAUSE ?? 350));
    return res.status === 204 ? null : res.json();
  }
  throw new Error(`${method} ${route}: still rate limited`);
}

const get = (route) => send('GET', route);

async function world() {
  const app = await get('/applications/@me'), me = await get('/users/@me'), guilds = await get('/users/@me/guilds');
  const id = value('guild') || (guilds.length === 1 ? guilds[0].id : null);
  if (!id) {
    console.log(`application id ${app.id}\npublic key ${app.verify_key}`);
    stop(guilds.length ? `the bot is on ${guilds.length} servers, name one with --guild` : 'the bot is not on a server yet');
  }
  const guild = await get(`/guilds/${id}`), channels = await get(`/guilds/${id}/channels`);
  const mine = guild.roles.find((r) => r.tags?.bot_id === me.id);
  return { app, me, guild, channels, mine, community: guild.features.includes('COMMUNITY') };
}

const sorted = (cs) => [...cs].sort((a, b) => a.position - b.position || (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
const hidden = (c, g) => (BigInt(c.permission_overwrites?.find((o) => o.id === g.id)?.deny || 0) & bits('VIEW')) !== 0n;
const guess = (c) => (c.type === CATEGORY ? 0 : /huntera/i.test(`${c.name} ${c.topic || ''}`) ? 3 : /guild|clan/i.test(c.name) ? 2 : /hunt/i.test(c.name) ? 1 : 0);

function show(w) {
  const row = (c, pad) => console.log(`${pad}${c.id}  ${(TYPE[c.type] || `type ${c.type}`).padEnd(8)} ${c.name}${hidden(c, w.guild) ? '  [private]' : ''}${guess(c) ? `  <- Huntera? ${'*'.repeat(guess(c))}` : ''}${c.topic ? `  (${c.topic.slice(0, 80)})` : ''}`);
  for (const c of sorted(w.channels.filter((x) => !x.parent_id && x.type !== CATEGORY))) row(c, '');
  for (const cat of sorted(w.channels.filter((x) => x.type === CATEGORY))) { row(cat, ''); for (const c of sorted(w.channels.filter((x) => x.parent_id === cat.id))) row(c, '    '); }
}

async function read() {
  const w = await world(), g = w.guild;
  console.log(`server ${g.id} "${g.name}"\napplication id ${w.app.id}\npublic key ${w.app.verify_key}\npublic bot ${w.app.bot_public}`);
  console.log(`Community ${w.community ? 'on' : 'off'} · verification level ${g.verification_level} · boost level ${g.premium_tier} · 2FA for moderators ${g.mfa_level ? 'on' : 'off'} · default notifications ${g.default_message_notifications ? 'mentions' : 'all'} · join messages in ${g.system_channel_id || 'no channel'}`);
  console.log(`features ${g.features.join(' ') || 'none'}\nroles ${[...g.roles].sort((a, b) => b.position - a.position).map((r) => `${r.name}(${r.position})`).join(' ')}\n`);
  show(w);
  const ask = async (route) => { try { return await get(route); } catch (e) { return { error: e.message.slice(0, 200) }; } };
  const all = await ask(`/guilds/${g.id}?with_counts=true`), invite = await ask('/invites/NH44eMUYDK?with_counts=true'), threads = await ask(`/guilds/${g.id}/threads/active`);
  console.log(`\nmembers ${all.approximate_member_count} · the game's invite goes to ${invite.error || `${invite.guild?.id} "${invite.guild?.name}" #${invite.channel?.name} (${invite.approximate_member_count} members)`}`);
  console.log(`threads ${threads.error || threads.threads.map((t) => `${t.id} "${t.name}" under ${w.channels.find((c) => c.id === t.parent_id)?.name || t.parent_id}`).join(' · ') || 'none open'}`);
  for (const c of w.channels.filter((x) => (x.type === TEXT || x.type === NEWS))) { const one = await ask(`/channels/${c.id}`); if (one.error) console.log(`the bot cannot open #${c.name}`); }
}

// Where every existing channel goes. A channel nobody placed stops the run, so nothing is moved or missed by accident.
function placing(w) {
  if (!value('map')) stop('--map <file> is needed');
  const map = JSON.parse(fs.readFileSync(value('map'), 'utf8'));
  const by = new Map(w.channels.map((c) => [c.id, c]));
  // "hidden": Discord leaves private channels out of the list a bot gets, so the bot cannot reach this one at all.
  // Then no category from before may be edited either, because the hidden channel sits in one of them.
  if (map.huntera !== 'hidden' && !by.has(map.huntera)) stop('the map does not name an existing Huntera channel');
  if (map.huntera !== 'hidden') huntera = map.huntera; else if (w.channels.some((c) => guess(c) === 3)) stop('the Huntera channel is in the list, name it');
  const keep = map.huntera === 'hidden' ? Object.keys(map.place || {}).filter((id) => by.get(id)?.type === CATEGORY) : [];
  if (keep.length) stop('with the Huntera channel hidden, no earlier category may be placed');
  const want = new Map(CATEGORIES.flatMap((cat) => [[cat.key, { ...cat, type: CATEGORY, cat: null }], ...cat.channels.map((c) => [c.key, { type: TEXT, ...c, staff: cat.staff, cat: cat.key }])]));
  const at = new Map();
  const put = (key, c) => {
    const x = want.get(key); if (!x) stop(`the layout has no "${key}"`);
    if (at.has(key)) stop(`two channels are placed at "${key}"`);
    if (huntera && (c.id === huntera || c.id === by.get(huntera).parent_id)) stop('the Huntera channel and its category stay as they are');
    const text = (t) => t === TEXT || t === NEWS;
    if (c.type !== x.type && !(text(c.type) && text(x.type))) stop(`#${c.name} is ${TYPE[c.type]}, "${key}" is ${TYPE[x.type]}`);
    at.set(key, c);
  };
  for (const [id, key] of Object.entries(map.place || {})) { if (!by.has(id)) stop(`no channel ${id}`); put(key, by.get(id)); }
  const placed = new Set([...at.values()].map((c) => c.id)), left = new Set([...(huntera ? [huntera] : []), ...(map.leave || [])]);
  const lost = [];
  for (const c of w.channels) {
    if (placed.has(c.id) || left.has(c.id)) continue;
    const key = [...want].find(([k, x]) => !at.has(k) && x.name === c.name && x.type === (c.type === NEWS ? TEXT : c.type) && (!x.cat || at.get(x.cat)?.id === c.parent_id || by.get(c.parent_id)?.name === want.get(x.cat).name))?.[0];
    if (key) put(key, c); else lost.push(c);
  }
  if (lost.length) stop(`place these or list them under "leave":\n${lost.map((c) => `  ${c.id} ${TYPE[c.type]} ${c.name}`).join('\n')}`);
  return { want, at };
}

function overwrites(x, old, w, roles) {
  const set = new Map((old || []).map((o) => [o.id, { id: o.id, type: o.type, allow: BigInt(o.allow), deny: BigInt(o.deny) }]));
  const add = (id, allow, deny) => {
    const o = set.get(id) || { id, type: 0, allow: 0n, deny: 0n };
    set.set(id, { ...o, allow: (o.allow | allow) & ~deny, deny: (o.deny | deny) & ~allow });
  };
  let deny = bits('MENTION_EVERYONE');
  if (x.readOnly) deny |= bits('SEND', 'PUBLIC_THREADS', 'SEND_IN_THREADS');
  if (x.staff) deny |= bits('VIEW');
  add(w.guild.id, 0n, deny);
  if (x.staff) add(roles.mod, bits('VIEW'), 0n);
  add(roles.mod, bits('MANAGE_MESSAGES', 'MANAGE_THREADS', 'PIN'), 0n);
  if (x.staff || x.readOnly) add(w.mine.id, bits('VIEW', 'SEND'), 0n);
  return [...set.values()].map((o) => ({ id: o.id, type: o.type, allow: String(o.allow), deny: String(o.deny) }));
}
const same = (a, b) => { const k = (l) => JSON.stringify((l || []).map((o) => [o.id, o.type, String(o.allow), String(o.deny)]).sort()); return k(a) === k(b); };

const tags = (x) => (x.tags || []).map((t) => ({ name: t.replace('!', ''), moderated: t.startsWith('!') }));

async function plan() {
  const w = await world(), { want, at } = placing(w), hunt = w.channels.find((c) => c.id === huntera);
  console.log(hunt ? `LEFT ALONE  #${hunt.name} (Huntera guild chat)` : 'LEFT ALONE  the Huntera guild chat, which is private and out of the bot\'s reach');
  for (const [key, x] of want) {
    const c = at.get(key), pad = x.cat ? '    ' : '';
    if (c) console.log(`${pad}keep   ${c.name === x.name ? x.name : `${c.name} -> ${x.name}`}${x.staff && !hidden(c, w.guild) ? '  BECOMES PRIVATE' : ''}`);
    else if (x.optional && !(want.has(key) && [...want].some(([k, y]) => y.cat === key && at.has(k)))) continue;
    else console.log(`${pad}${x.community && !w.community ? 'later ' : 'new   '} ${x.name}${x.community && !w.community ? '  (needs Community)' : ''}`);
  }
  // What posts into the channels already there, by looking at who sent the latest messages. Never the Huntera channel.
  for (const c of w.channels.filter((x) => (x.type === TEXT || x.type === NEWS) && x.id !== huntera)) {
    try {
      const ms = await get(`/channels/${c.id}/messages?limit=50`), hooks = [...new Set(ms.filter((m) => m.webhook_id).map((m) => m.author.username))];
      console.log(`#${c.name}: ${ms.length >= 50 ? '50+' : ms.length} messages by ${new Set(ms.filter((m) => !m.webhook_id && !m.author.bot).map((m) => m.author.id)).size} people, last ${ms[0]?.timestamp.slice(0, 10) || 'never'}${hooks.length ? `, webhook ${hooks.join(' and ')}` : ''}`);
    } catch (e) { console.log(`#${c.name}: ${/50001/.test(e.message) ? 'the bot cannot see it' : e.message}`); }
  }
}

async function apply() {
  const w = await world(), g = w.guild, { want, at } = placing(w);
  if (!w.mine) stop('the bot has no role of its own; invite it with the permissions link');
  const before = w.channels.find((c) => c.id === huntera);
  const dir = path.join(HOME, '.hearthrise'); fs.mkdirSync(dir, { recursive: true });
  const backup = path.join(dir, `discord-backup-${Date.now()}.json`);
  fs.writeFileSync(backup, JSON.stringify({ guild: g, channels: w.channels, huntera, at: new Date().toISOString() }, null, 1));
  console.log(`backup ${backup}`);

  const roles = {}; let made = false;
  for (const r of ROLES) {
    let have = g.roles.find((x) => x.name === r.name && !x.managed);
    if (!have) { have = await send('POST', `/guilds/${g.id}/roles`, { name: r.name, color: r.color || 0, hoist: !!r.hoist, mentionable: !!r.mentionable, permissions: String(r.perms || 0n) }); made = true; console.log(`role ${r.name}`); }
    roles[r.key] = have.id;
  }
  if (made) await send('PATCH', `/guilds/${g.id}/roles`, ROLES.map((r, i) => ({ id: roles[r.key], position: ROLES.length - i })));
  await send('PUT', `/guilds/${g.id}/members/${g.owner_id}/roles/${roles.dev}`);

  const news = g.features.includes('NEWS'), ids = {};
  for (const [key, x] of want) {
    const c = at.get(key);
    if (!c && ((x.optional && ![...want].some(([k, y]) => y.cat === key && at.has(k))) || (x.community && !w.community))) continue;
    const parent = x.cat ? ids[x.cat] : null, type = x.news && news ? NEWS : x.type;
    const perms = overwrites(x, c?.permission_overwrites, w, roles);
    if (!c) {
      const body = { name: x.name, type, permission_overwrites: perms, parent_id: parent };
      if (x.topic) body.topic = x.topic;
      if (x.limit) body.user_limit = x.limit;
      if (x.type === 15) Object.assign(body, { available_tags: tags(x), default_reaction_emoji: { emoji_name: x.emoji }, default_forum_layout: 1 });
      ids[key] = (await send('POST', `/guilds/${g.id}/channels`, body)).id;
      console.log(`new  ${x.name}`);
      continue;
    }
    ids[key] = c.id;
    const edit = {};
    if (c.name !== x.name) edit.name = x.name;
    if (x.topic && c.topic !== x.topic) edit.topic = x.topic;
    if (x.cat && c.parent_id !== parent) edit.parent_id = parent;
    if (c.type !== type && type === NEWS) edit.type = NEWS;
    if (!same(perms, c.permission_overwrites)) edit.permission_overwrites = perms;
    if (Object.keys(edit).length) { await send('PATCH', `/channels/${c.id}`, edit); console.log(`edit ${c.name}: ${Object.keys(edit).join(', ')}`); }
  }
  // Our categories in order, then our channels in order inside each. Nobody else's channel is named here.
  const order = [];
  CATEGORIES.filter((cat) => ids[cat.key]).forEach((cat, i) => { order.push({ id: ids[cat.key], position: i }); cat.channels.filter((c) => ids[c.key]).forEach((c, j) => order.push({ id: ids[c.key], position: j })); });
  await send('PATCH', `/guilds/${g.id}/channels`, order);

  for (const [key, posts] of Object.entries(POSTS)) {
    if (!ids[key]) continue;
    const mine = (await get(`/channels/${ids[key]}/messages?limit=100`)).filter((m) => m.author.id === w.me.id && m.type === 0).reverse();
    for (const [i, p] of posts.entries()) {
      const content = p.text.split('\n').filter((l) => [...l.matchAll(/\{#([\w-]+)\}/g)].every((m) => ids[m[1]])).join('\n').replace(/\{#([\w-]+)\}/g, (_, k) => `<#${ids[k]}>`);
      if (content.length > 2000) stop(`the ${key} post is over 2000 characters`);
      const body = { content, flags: 4, allowed_mentions: { parse: [] } };
      if (mine[i]) { if (mine[i].content !== content) { await send('PATCH', `/channels/${ids[key]}/messages/${mine[i].id}`, body); console.log(`post ${key} updated`); } } else {
        await send('POST', `/channels/${ids[key]}/messages`, body, p.picture ? [path.join(HERE, 'art', p.picture)] : undefined); console.log(`post ${key}`);
      }
    }
  }

  // The filter covers a whole server, so it waits until the Huntera channel's id is known and can be left out of it.
  const spare = huntera || value('spare'), rules = await get(`/guilds/${g.id}/auto-moderation/rules`);
  if (!spare) console.log('word filter left off: it needs the Huntera channel\'s id (--spare <id>)');
  for (const f of spare ? FILTER : []) {
    if (rules.some((r) => r.name === f.name || (f.trigger_type !== 1 && r.trigger_type === f.trigger_type))) continue;
    await send('POST', `/guilds/${g.id}/auto-moderation/rules`, { name: f.name, event_type: 1, trigger_type: f.trigger_type, trigger_metadata: f.trigger_metadata, enabled: true,
      actions: [{ type: 1, metadata: { custom_message: f.say } }, { type: 2, metadata: { channel_id: ids['mod-log'] } }], exempt_channels: [spare], exempt_roles: [roles.dev, roles.mod] });
    console.log(`filter ${f.name}`);
  }

  const emoji = await get(`/guilds/${g.id}/emojis`), png = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
  for (const [name, file] of Object.entries(EMOJI)) {
    if (emoji.some((e) => e.name === name)) continue;
    await send('POST', `/guilds/${g.id}/emojis`, { name, image: png(path.join(HERE, '..', '..', 'assets', 'icons-bundle', 'pixel', `${file}.png`)), roles: [] }); console.log(`emoji ${name}`);
  }
  if (flag('icon')) {
    if (g.icon) { const old = await fetch(`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=1024`); if (!old.ok) stop('could not save the old server icon'); fs.writeFileSync(`${backup}.icon.png`, Buffer.from(await old.arrayBuffer())); }
    await send('PATCH', `/guilds/${g.id}`, { icon: png(path.join(HERE, 'art', 'server-icon.png')) }); console.log('server icon');
  }
  if (flag('onboarding')) {
    if (!w.community) stop('the join questions need Community');
    let n = (BigInt(Date.now()) - 1420070400000n) << 22n; const id = () => String(n++);
    await send('PUT', `/guilds/${g.id}/onboarding`, { enabled: true, mode: 0, default_channel_ids: ONBOARDING.defaults.map((k) => ids[k]),
      prompts: ONBOARDING.prompts.map((p) => ({ id: id(), type: 0, title: p.title, single_select: false, required: false, in_onboarding: true,
        options: p.options.map((o) => ({ id: id(), title: o.title, description: o.description, emoji_name: o.emoji, role_ids: [roles[o.role]], channel_ids: o.channel ? [ids[o.channel]] : [] })) })) });
    console.log('join questions');
  }

  const now = await get(`/guilds/${g.id}/channels`), strip = ({ position, last_message_id, ...o }) => JSON.stringify(o);
  if (before && strip(before) !== strip(now.find((c) => c.id === huntera))) stop('the Huntera channel is not what it was before this run');
  const gone = w.channels.filter((c) => !now.some((x) => x.id === c.id));
  if (gone.length) stop(`missing afterwards: ${gone.map((c) => c.name).join(', ')}`);
  console.log(`\ndone. The Huntera channel was not touched and all ${w.channels.length} earlier channels are still there.${w.community ? '' : ' Next: Community, then run this again.'}`);
}

async function undo() {
  const old = JSON.parse(fs.readFileSync(value('backup') || stop('--backup <file> is needed'), 'utf8')); huntera = old.huntera;
  const now = new Map((await get(`/guilds/${old.guild.id}/channels`)).map((c) => [c.id, c]));
  for (const c of old.channels) {
    const n = now.get(c.id); if (!n || c.id === huntera) continue;
    const edit = {};
    for (const k of ['name', 'topic', 'parent_id']) if ((n[k] ?? null) !== (c[k] ?? null)) edit[k] = c[k] ?? null;
    if (n.type !== c.type) edit.type = c.type;
    if (!same(n.permission_overwrites, c.permission_overwrites)) edit.permission_overwrites = c.permission_overwrites.map(({ id, type, allow, deny }) => ({ id, type, allow, deny }));
    if (Object.keys(edit).length) { await send('PATCH', `/channels/${c.id}`, edit); console.log(`back ${c.name}: ${Object.keys(edit).join(', ')}`); }
  }
  await send('PATCH', `/guilds/${old.guild.id}/channels`, old.channels.filter((c) => c.id !== huntera && now.has(c.id)).map((c) => ({ id: c.id, position: c.position })));
  console.log('Earlier channels are back as they were. What setup added is still there.');
}

const run = { read, plan, apply, undo }[mode];
if (!run) stop('use read, plan, apply or undo');
await run().catch((e) => stop(e.message));
