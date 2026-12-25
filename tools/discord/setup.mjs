#!/usr/bin/env node
// Makes the Hearthrise Discord server match layout.mjs, through the Hearthrise bot. It adds and edits, and never deletes
// a channel or a message. The one thing it can take away is an emoji the bot itself made, to put a better drawing in its place.
//
//   node tools/discord/setup.mjs read                          every channel, and which looks like the Huntera guild chat
//   node tools/discord/setup.mjs plan  --map <file>            what apply would do, nothing sent
//   node tools/discord/setup.mjs apply --map <file> [--onboarding]
//        --icon        server icon and invite background too
//        --redraw a,b  replace these emojis with the pictures in art/emoji now
//   node tools/discord/setup.mjs undo  --backup <file>         old names, places, topics and permissions back
//
// The map file says where each existing channel goes: { "huntera": "<id>", "place": { "<id>": "<layout key>" }, "leave": ["<id>"] }.
// The Huntera channel is never written to: send() refuses any request that names it, and apply compares it before and after.
// The bot token is read from a file on Tyler's PC and is never printed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROLES, CATEGORIES, POSTS, PROPOSALS, VOTES, FILTER, EMOJI, ONBOARDING, P, bits } from './layout.mjs';
import { vote } from './votes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const API = process.env.DISCORD_API || 'https://discord.com/api/v10';
const HOME = process.env.DISCORD_HOME || os.homedir();
const TOKEN_FILES = [path.join(HOME, '.hearthrise', 'discord-bot-token'), path.join(HOME, 'Documents', 'discord-bot-token.txt')];
const TEXT = 0, VOICE = 2, CATEGORY = 4, NEWS = 5, FORUM = 15, PINNED = 2;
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
    if (method === 'DELETE' && !/^\/guilds\/\d+\/emojis\/\d+$/.test(route)) throw new Error('this script does not delete');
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
      files.forEach((f, i) => payload.set(`files[${i}]`, new Blob([fs.readFileSync(f)], { type: `image/${path.extname(f).slice(1)}` }), path.basename(f)));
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
// Newest talk on top, as a list, ✅ ready to press, and a week before a quiet post folds away.
const FORUM_LOOK = { default_reaction_emoji: { emoji_id: null, emoji_name: VOTES[0] }, default_sort_order: 0, default_forum_layout: 1, default_auto_archive_duration: 10080 };
const hidden = (c, g) => (BigInt(c.permission_overwrites?.find((o) => o.id === g.id)?.deny || 0) & bits('VIEW')) !== 0n;
const bare = (name) => name.replace(/^[^\p{L}\p{N}]+/u, '');   // the name without the little picture in front
const called = (x) => (x.mark ? `${x.mark}${x.type === VOICE ? ' ' : '・'}${x.name}` : x.name);
const plain = (name) => name.replace(/\uFE0F/g, '');
const guess = (c) => (c.type === CATEGORY ? 0 : /huntera/i.test(`${c.name} ${c.topic || ''}`) ? 3 : /guild|clan/i.test(c.name) ? 2 : /hunt/i.test(c.name) ? 1 : 0);

function show(w) {
  const row = (c, pad) => console.log(`${pad}${c.id}  ${(TYPE[c.type] || `type ${c.type}`).padEnd(8)} ${c.name}${hidden(c, w.guild) ? '  [private]' : ''}${guess(c) ? `  <- Huntera? ${'*'.repeat(guess(c))}` : ''}${c.topic ? `  (${c.topic.slice(0, 80)})` : ''}`);
  for (const c of sorted(w.channels.filter((x) => !x.parent_id && x.type !== CATEGORY))) row(c, '');
  for (const cat of sorted(w.channels.filter((x) => x.type === CATEGORY))) { row(cat, ''); for (const c of sorted(w.channels.filter((x) => x.parent_id === cat.id))) row(c, '    '); }
}

async function read() {
  const w = await world(), g = w.guild;
  console.log(`server ${g.id} "${g.name}"\napplication id ${w.app.id}\npublic key ${w.app.verify_key}\npublic bot ${w.app.bot_public}`);
  console.log(`Community ${w.community ? 'on' : 'off'} · verification level ${g.verification_level} · boost level ${g.premium_tier} from ${g.premium_subscription_count || 0} boosts · 2FA for moderators ${g.mfa_level ? 'on' : 'off'} · default notifications ${g.default_message_notifications ? 'mentions' : 'all'} · join messages in ${g.system_channel_id || 'no channel'} · rules ${g.rules_channel_id} · Discord notices ${g.public_updates_channel_id}`);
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
  // Discord leaves private channels out of the list a bot gets, so the bot may not see this one at all.
  // Then no category from before may be edited either, because the hidden channel sits in one of them.
  if (!/^\d+$/.test(map.huntera || '')) stop('the map does not name the Huntera channel');
  if (!by.has(map.huntera) && w.channels.some((c) => guess(c) === 3)) stop('another channel looks like the Huntera channel');
  huntera = map.huntera;
  const keep = by.has(huntera) ? [] : Object.keys(map.place || {}).filter((id) => by.get(id)?.type === CATEGORY);
  if (keep.length) stop('with the Huntera channel hidden, no earlier category may be placed');
  const want = new Map(CATEGORIES.flatMap((cat) => [[cat.key, { ...cat, type: CATEGORY, cat: null }], ...cat.channels.map((c) => [c.key, { type: TEXT, ...c, staff: cat.staff, cat: cat.key }])]));
  const at = new Map();
  const put = (key, c) => {
    const x = want.get(key); if (!x) stop(`the layout has no "${key}"`);
    if (at.has(key)) stop(`two channels are placed at "${key}"`);
    if (c.id === huntera || c.id === by.get(huntera)?.parent_id) stop('the Huntera channel and its category stay as they are');
    const text = (t) => t === TEXT || t === NEWS;
    if (c.type !== x.type && !(text(c.type) && text(x.type))) stop(`#${c.name} is ${TYPE[c.type]}, "${key}" is ${TYPE[x.type]}`);
    at.set(key, c);
  };
  for (const [id, key] of Object.entries(map.place || {})) { if (!by.has(id)) stop(`no channel ${id}`); put(key, by.get(id)); }
  const placed = new Set([...at.values()].map((c) => c.id)), left = new Set([huntera, ...(map.leave || [])]);
  const lost = [];
  for (const c of w.channels) {
    if (placed.has(c.id) || left.has(c.id)) continue;
    const key = [...want].find(([k, x]) => !at.has(k) && x.name === bare(c.name) && x.type === (c.type === NEWS ? TEXT : c.type) && (!x.cat || at.get(x.cat)?.id === c.parent_id || by.get(c.parent_id)?.name === want.get(x.cat).name))?.[0];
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
  // Once @everyone has lost this for the whole server, nobody needs it denied here, and Discord refuses a new channel that tries.
  const everyone = w.guild.roles.find((r) => r.id === w.guild.id);
  let deny = BigInt(everyone.permissions || 0) & bits('MENTION_EVERYONE');
  if (x.readOnly) deny |= bits('SEND', 'PUBLIC_THREADS', 'SEND_IN_THREADS');
  if (x.staff || x.soon) deny |= bits('VIEW');
  add(w.guild.id, 0n, deny);
  if (x.soon === false) {   // it was hidden and opens now: what hiding it added goes too
    set.get(w.guild.id).deny &= ~bits('VIEW');
    for (const [id, had] of [[roles.mod, bits('VIEW')], ...(x.readOnly ? [] : [[w.mine.id, bits('VIEW', 'SEND')]])]) if (set.has(id)) set.get(id).allow &= ~had;
    if (!x.readOnly && set.get(w.mine.id)?.allow === 0n && set.get(w.mine.id).deny === 0n) set.delete(w.mine.id);
  }
  if (x.staff || x.soon) add(roles.mod, bits('VIEW'), 0n);
  add(roles.mod, bits('MANAGE_MESSAGES', 'MANAGE_THREADS', 'PIN'), 0n);
  if (x.staff || x.readOnly) add(w.mine.id, bits('VIEW', 'SEND'), 0n);
  return [...set.values()].map((o) => ({ id: o.id, type: o.type, allow: String(o.allow), deny: String(o.deny) }));
}
const same = (a, b) => { const k = (l) => JSON.stringify((l || []).map((o) => [o.id, o.type, String(o.allow), String(o.deny)]).sort()); return k(a) === k(b); };

async function stepwise(channel, name, have, want) {
  for (const o of want) {
    const at = have.find((h) => h.id === o.id) || { allow: '0', deny: '0' }; let allow = BigInt(at.allow), deny = BigInt(at.deny);
    for (const [k, n] of Object.entries(P)) for (const side of ['allow', 'deny']) {
      const b = 1n << n; if (!(BigInt(o[side]) & b) || ((side === 'allow' ? allow : deny) & b)) continue;
      const a = side === 'allow' ? allow | b : allow & ~b, d = side === 'deny' ? deny | b : deny & ~b;
      try { await send('PUT', `/channels/${channel}/permissions/${o.id}`, { type: o.type, allow: String(a), deny: String(d) }); allow = a; deny = d; } catch (e) { if (!/50013/.test(e.message)) throw e; console.log(`${name}: Discord refused ${side} ${k} for ${o.id}`); }
    }
  }
}

// Every post in a forum, the ones that folded away too.
async function posts(guild, forum) {
  const open = (await get(`/guilds/${guild}/threads/active`)).threads.filter((t) => t.parent_id === forum), old = [];
  for (let more = true, before = ''; more;) {
    const page = await get(`/channels/${forum}/threads/archived/public?limit=100${before}`);
    old.push(...page.threads); more = page.has_more && page.threads.length > 0;
    if (more) before = `&before=${encodeURIComponent(page.threads.at(-1).thread_metadata.archive_timestamp)}`;
  }
  return [...open, ...old];
}

// Every line of text in a card, with channel and emoji ids turned back into names, so two versions can be laid side by side.
const lines = (cs, w) => (cs || []).flatMap((c) => [...(c.content ? c.content.split('\n') : []), ...(c.label ? [`[${c.label}] ${c.url}`] : []), ...lines(c.components, w)])
  .map((l) => l.replace(/<#(\d+)>/g, (_, id) => `#${bare(w.channels.find((c) => c.id === id)?.name || id)}`).replace(/<a?:(\w+):\d+>/g, ':$1:').trim()).filter(Boolean);
const drafted = (p) => p.card.flatMap((x) => (x === 'line' ? [] : typeof x === 'string' ? x.split('\n') : x.buttons.map((q) => `[${q.label}] ${q.url}`)))
  .map((l) => l.replace(/\{#([\w-]+)\}/g, (_, k) => `#${CATEGORIES.flatMap((c) => c.channels).find((c) => c.key === k).name}`).replace(/\{:(\w+)\}/g, ':$1:').trim()).filter(Boolean);

async function plan() {
  const w = await world(), { want, at } = placing(w), hunt = w.channels.find((c) => c.id === huntera);
  console.log(hunt ? `LEFT ALONE  #${hunt.name} (Huntera guild chat)` : 'LEFT ALONE  the Huntera guild chat, which is private and out of the bot\'s reach');
  for (const [key, x] of want) {
    const c = at.get(key), pad = x.cat ? '    ' : '';
    if (c) console.log(`${pad}keep   ${plain(c.name) === plain(called(x)) ? called(x) : `${c.name} -> ${called(x)}`}${x.staff && !hidden(c, w.guild) ? '  BECOMES PRIVATE' : ''}`);
    else if (x.optional && !(want.has(key) && [...want].some(([k, y]) => y.cat === key && at.has(k)))) continue;
    else console.log(`${pad}new    ${called(x)}${x.type === FORUM ? '  (forum)' : ''}${x.soon ? '  (hidden for now)' : ''}`);
  }
  // What apply would change in what is already there.
  const roles = Object.fromEntries(ROLES.map((r) => [r.key, w.guild.roles.find((x) => x.name === r.name && !x.managed)?.id]));
  for (const r of ROLES) if (!roles[r.key]) console.log(`change: new role ${r.name}`);
  for (const [key, x] of want) {
    const c = at.get(key); if (!c) continue;
    if (x.topic && c.topic !== x.topic) console.log(`change: ${key} topic "${c.topic || ''}" -> "${x.topic}"`);
    if (x.cat && c.parent_id !== at.get(x.cat)?.id) console.log(`change: ${key} moves to ${want.get(x.cat).name}`);
    if (roles.mod && w.mine && !same(overwrites(x, c.permission_overwrites, w, roles), c.permission_overwrites)) console.log(`change: ${key} permissions`);
  }
  for (const [key, ps] of Object.entries(POSTS)) {
    if (!at.has(key)) continue;
    const mine = (await get(`/channels/${at.get(key).id}/messages?limit=100`)).filter((m) => m.author.id === w.me.id && m.type === 0).reverse();
    for (const [i, p] of ps.entries()) {
      const was = lines(mine[i]?.components, w), will = drafted(p);
      for (const l of was.filter((y) => !will.includes(y))) console.log(`change: ${key} post - ${l}`);
      for (const l of will.filter((y) => !was.includes(y))) console.log(`change: ${key} post + ${l}`);
    }
  }
  const join = w.community ? await get(`/guilds/${w.guild.id}/onboarding`) : null;
  if (join?.enabled) {
    const { add, drop } = joining(join, (k) => at.get(k)?.id), line = [...drop.map((x) => `- #${x.k}`), ...add.map((x) => `+ #${x.k}`)].join(' ');
    if (line) console.log(`change: channels for new members: ${line}, the other ${join.default_channel_ids.length - drop.length} and the join questions stay`);
  }
  const emoji = (await get(`/guilds/${w.guild.id}/emojis`)).map((e) => e.name), rules = await get(`/guilds/${w.guild.id}/auto-moderation/rules`);
  for (const n of Object.keys(EMOJI)) if (!emoji.includes(n)) console.log(`change: new emoji ${n}`);
  for (const f of FILTER) if (!rules.some((x) => x.name === f.name || (f.trigger_type !== 1 && x.trigger_type === f.trigger_type))) console.log(`change: new filter ${f.name}`);
  const said = at.has('proposals') ? await posts(w.guild.id, at.get('proposals').id) : [];
  for (const p of PROPOSALS) console.log(`${said.some((t) => t.name === p.title) ? 'there' : 'post '}  #proposals "${p.title}"${p.pinned ? ', pinned' : `, votes ${VOTES.join(' ')}`}${p.pictures ? `, ${p.pictures.length} pictures` : ''}`);
  // What posts into the channels already there, by looking at who sent the latest messages. Never the Huntera channel.
  for (const c of w.channels.filter((x) => (x.type === TEXT || x.type === NEWS) && x.id !== huntera)) {
    try {
      const ms = await get(`/channels/${c.id}/messages?limit=50`), hooks = [...new Set(ms.filter((m) => m.webhook_id).map((m) => m.author.username))];
      console.log(`#${c.name}: ${ms.length >= 50 ? '50+' : ms.length} messages by ${new Set(ms.filter((m) => !m.webhook_id && !m.author.bot).map((m) => m.author.id)).size} people, last ${ms[0]?.timestamp.slice(0, 10) || 'never'}${hooks.length ? `, webhook ${hooks.join(' and ')}` : ''}`);
    } catch (e) { console.log(`#${c.name}: ${/50001/.test(e.message) ? 'the bot cannot see it' : e.message}`); }
  }
}

// The channels everybody gets on joining: only these two are put in or taken out, as ONBOARDING.defaults says. The rest of the list,
// the questions and their answers go back exactly as they are, so nobody is asked again.
const IDEAS = ['proposals', 'suggestions'];
function joining(have, id) {
  const swap = IDEAS.map((k) => ({ k, id: id(k), wanted: ONBOARDING.defaults.includes(k) })).filter((x) => have.default_channel_ids.includes(x.id) !== x.wanted);
  return { add: swap.filter((x) => x.wanted), drop: swap.filter((x) => !x.wanted) };
}
async function defaults(w, ids, at) {
  if (!w.community) return;
  try {
    const have = await get(`/guilds/${w.guild.id}/onboarding`), { add, drop } = joining(have, (k) => ids[k] || at.get(k)?.id);
    if (!have.enabled || !(add.length + drop.length) || add.some((x) => !x.id)) return;
    const now = [...have.default_channel_ids.filter((c) => !drop.some((x) => x.id === c)), ...add.map((x) => x.id)];
    const prompts = have.prompts.map((p) => ({ ...p, options: p.options.map(({ emoji, ...o }) => ({ ...o, emoji_id: emoji?.id ?? null, emoji_name: emoji?.name ?? null, emoji_animated: !!emoji?.animated })) }));
    await send('PUT', `/guilds/${w.guild.id}/onboarding`, { enabled: true, mode: have.mode, default_channel_ids: now, prompts });
    console.log('channels for new members updated');
  } catch (e) { console.log(`channels for new members, BY HAND: ${e.message}`); }
}

async function apply() {
  const w = await world(), g = w.guild, { want, at } = placing(w);
  if (!w.mine) stop('the bot has no role of its own; invite it with the permissions link');
  const before = w.channels.find((c) => c.id === huntera);
  const dir = path.join(HOME, '.hearthrise'); fs.mkdirSync(dir, { recursive: true });
  const backup = path.join(dir, `discord-backup-${Date.now()}.json`);
  fs.writeFileSync(backup, JSON.stringify({ guild: g, channels: w.channels, huntera, at: new Date().toISOString() }, null, 1));
  console.log(`backup ${backup}`);

  const roles = {};
  for (const r of ROLES) {
    let have = g.roles.find((x) => x.name === r.name && !x.managed);
    if (!have) { have = await send('POST', `/guilds/${g.id}/roles`, { name: r.name, color: r.color || 0, hoist: !!r.hoist, mentionable: !!r.mentionable, permissions: String(r.perms || 0n) }); console.log(`role ${r.name}`); }
    roles[r.key] = have.id;
  }
  // New roles share position 1 with the bot's own, and Discord then ranks the older role higher: the bot first, ours in the order made.
  // So they are already in order, and moving them would push them above the bot, which Discord refuses.
  await send('PUT', `/guilds/${g.id}/members/${g.owner_id}/roles/${roles.dev}`).catch((e) => console.log(`give the Developer role by hand: ${e.message}`));

  // Community names one rules channel and one for Discord's own notices. Point both at ours first: a named channel cannot be hidden.
  const ours = { rules_channel_id: at.get('rules')?.id, public_updates_channel_id: at.get('staff-chat')?.id };
  for (const k of Object.keys(ours)) if (!ours[k] || g[k] === ours[k]) delete ours[k];
  // Discord lets only an administrator change these, which the bot is not. Refused, the run goes on and says what to set by hand.
  let held = null;
  if (w.community && Object.keys(ours).length) {
    try { await send('PATCH', `/guilds/${g.id}`, ours); console.log(Object.keys(ours).map((k) => `${k} ${g[k]} -> ${ours[k]}`).join('\n')); } catch (e) {
      if (!/50013/.test(e.message)) throw e;
      held = g.rules_channel_id; console.log('BY HAND: Server Settings, Community, Overview: rules channel = the #rules under Start Here, updates channel = #staff-chat');
    }
  }

  // The Archive goes last, once the join questions no longer open any channel that is about to be hidden.
  const news = g.features.includes('NEWS'), ids = {};
  let asked = false;
  for (const [key, x] of want) {
    if (key === 'archive' && !asked) { asked = true; await defaults(w, ids, at); }
    const c = at.get(key);
    if (c && c.id === held && x.staff) { console.log(`left ${c.name} (${c.id}): Community still uses it`); continue; }
    if (!c && x.optional && ![...want].some(([k, y]) => y.cat === key && at.has(k))) continue;
    const parent = x.cat ? ids[x.cat] : null, type = x.news && news ? NEWS : x.type;
    const perms = overwrites(x, c?.permission_overwrites, w, roles);
    if (!c) {
      const body = { name: called(x), type, permission_overwrites: perms, parent_id: parent };
      if (x.topic) body.topic = x.topic;
      if (x.limit) body.user_limit = x.limit;
      if (type === FORUM) Object.assign(body, FORUM_LOOK);
      const made = await send('POST', `/guilds/${g.id}/channels`, body).catch((e) => { if (!/50013/.test(e.message)) throw e; return null; });
      if (made) { ids[key] = made.id; console.log(`new  ${x.name}`); continue; }
      if (!x.staff && !x.soon) { console.log(`NOT MADE ${x.name}: Discord refused its permissions`); continue; }
      // Refused as a whole. Make it hidden and nothing else, then add each permission alone, so one refusal costs one permission and names itself.
      const hide = [{ id: g.id, type: 0, allow: '0', deny: String(bits('VIEW')) }, { id: w.mine.id, type: 0, allow: String(bits('VIEW')), deny: '0' }];
      const bare_ = await send('POST', `/guilds/${g.id}/channels`, { ...body, permission_overwrites: hide }).catch((e) => { console.log(`NOT MADE ${x.name}: ${e.message}`); return null; });
      if (!bare_) continue;
      ids[key] = bare_.id; console.log(`new  ${x.name}, hidden first`);
      await stepwise(bare_.id, x.name, hide, perms);
      continue;
    }
    ids[key] = c.id;
    const edit = {};
    if (plain(c.name) !== plain(called(x))) edit.name = called(x);
    if (x.topic && c.topic !== x.topic) edit.topic = x.topic;
    if (x.cat && c.parent_id !== parent) edit.parent_id = parent;
    if (c.type !== type && type === NEWS) edit.type = NEWS;
    if (type === FORUM && c.default_reaction_emoji?.emoji_name !== VOTES[0]) edit.default_reaction_emoji = FORUM_LOOK.default_reaction_emoji;
    if (!same(perms, c.permission_overwrites)) edit.permission_overwrites = perms;
    if (edit.permission_overwrites) {
      const ok = await send('PATCH', `/channels/${c.id}`, { permission_overwrites: perms }).catch((e) => { if (!/50013/.test(e.message)) throw e; return null; });
      if (!ok) await stepwise(c.id, x.name, c.permission_overwrites, perms); else console.log(`edit ${c.name}: permissions`);
      delete edit.permission_overwrites;
    }
    if (Object.keys(edit).length) { await send('PATCH', `/channels/${c.id}`, edit); console.log(`edit ${c.name}: ${Object.keys(edit).join(', ')}`); }
  }
  // Our categories in order, then our channels in order inside each. Nobody else's channel is named here.
  const order = [];
  CATEGORIES.filter((cat) => ids[cat.key]).forEach((cat, i) => { order.push({ id: ids[cat.key], position: i }); cat.channels.filter((c) => ids[c.key]).forEach((c, j) => order.push({ id: ids[c.key], position: j })); });
  await send('PATCH', `/guilds/${g.id}/channels`, order);

  const picture = (f) => `data:image/${path.extname(f).slice(1)};base64,${fs.readFileSync(f).toString('base64')}`;
  const drawn = (name) => ['gif', 'png'].map((x) => path.join(HERE, 'art', 'emoji', `${name}.${x}`)).find((f) => fs.existsSync(f)) || stop(`no picture for the emoji ${name}`);
  const emoji = Object.fromEntries((await get(`/guilds/${g.id}/emojis`)).map((e) => [e.name, e]));
  const redraw = (value('redraw') || '').split(',').filter((n) => EMOJI[n] && emoji[n]?.user?.id === w.me.id);
  for (const name of Object.keys(EMOJI)) {
    if (emoji[name] && !redraw.includes(name)) continue;
    if (emoji[name]) await send('DELETE', `/guilds/${g.id}/emojis/${emoji[name].id}`);
    try { emoji[name] = await send('POST', `/guilds/${g.id}/emojis`, { name, image: picture(drawn(name)), roles: [] }); console.log(`emoji ${name}${redraw.includes(name) ? ' redrawn' : ''}`); } catch (e) { delete emoji[name]; console.log(`emoji ${name}: ${e.message}`); }
  }

  // Cards. 32768: built from parts. 4096: a silent post, since every member gets a notice for each message here. An edit notifies nobody.
  const fill = (t) => t.replace(/\{#([\w-]+)\}/g, (_, k) => (ids[k] ? `<#${ids[k]}>` : stop(`no channel "${k}"`))).replace(/\{:(\w+)\} ?/g, (_, k) => (emoji[k] ? `<${emoji[k].animated ? 'a' : ''}:${k}:${emoji[k].id}> ` : ''));
  const built = (p) => [{ type: 17, accent_color: p.color, components: [
    ...(p.picture ? [{ type: 12, items: [{ media: { url: `attachment://${p.picture}` }, description: 'The Great Hearth at night, with four heroes in front of the fire' }] }] : []),
    ...p.card.map((x) => (x === 'line' ? { type: 14, divider: true, spacing: 1 } : typeof x === 'string' ? { type: 10, content: fill(x) }
      : { type: 1, components: x.buttons.map((q) => ({ type: 2, style: 5, label: q.label, url: q.url, ...(emoji[q.emoji] ? { emoji: { id: emoji[q.emoji].id, name: q.emoji } } : {}) })) }))] }];
  const said = (cs) => JSON.stringify((cs || []).flatMap(function flat(c) { return [c.content, c.type === 2 && [c.url, c.emoji?.id], c.items?.map((i) => i.media.url.split('?')[0].split('/').pop()), ...(c.components || []).flatMap(flat)]; }).filter(Boolean));
  for (const [key, posts] of Object.entries(POSTS)) {
    if (!ids[key]) continue;
    const mine = (await get(`/channels/${ids[key]}/messages?limit=100`)).filter((m) => m.author.id === w.me.id && m.type === 0).reverse();
    for (const [i, p] of posts.entries()) {
      const components = built(p), files = p.picture ? [path.join(HERE, 'art', p.picture)] : undefined;
      if (mine[i] && said(mine[i].components) === said(components)) continue;
      const body = { components, flags: 32768 | (mine[i] ? 0 : 4096), allowed_mentions: { parse: [] }, attachments: files ? [{ id: 0, filename: p.picture }] : [], ...(mine[i] ? { content: null, embeds: [] } : {}) };
      await send(mine[i] ? 'PATCH' : 'POST', `/channels/${ids[key]}/messages${mine[i] ? `/${mine[i].id}` : ''}`, body, files); console.log(`post ${key}${mine[i] ? ' updated' : ''}`);
    }
  }

  if (ids.proposals) {
    const there = await posts(g.id, ids.proposals);
    for (const p of PROPOSALS) {
      let t = there.find((x) => x.name === p.title);
      if (!t) {
        const files = (p.pictures || []).map((f) => path.join(HERE, 'art', 'proposals', f));
        t = await send('POST', `/channels/${ids.proposals}/threads`, { name: p.title, auto_archive_duration: 10080,
          message: { content: fill(p.text), flags: 4096, allowed_mentions: { parse: [] }, attachments: files.map((f, i) => ({ id: i, filename: path.basename(f) })) } }, files.length ? files : undefined);
        console.log(`post proposals: ${p.title}`);
      }
      if (!p.pinned) { if (!t.thread_metadata?.archived) await vote(send, t.id); continue; }
      if ((t.flags & PINNED) && t.thread_metadata?.locked) continue;
      try { await send('PATCH', `/channels/${t.id}`, { flags: (t.flags || 0) | PINNED, locked: true }); console.log(`pinned: ${p.title}`); } catch (e) {
        if (!/50013|50001/.test(e.message)) throw e; console.log(`BY HAND: pin and lock the post "${p.title}" in #proposals`);
      }
    }
  }

  // The addresses the game posts to. Anyone holding one can post there, so each goes in a file on this PC and is never printed.
  for (const [key, x] of want) {
    if (!x.webhook || !ids[key]) continue;
    const file = path.join(dir, x.webhook.file); if (fs.existsSync(file)) continue;
    try {
      const have = (await get(`/channels/${ids[key]}/webhooks`)).find((h) => h.user?.id === w.me.id && h.token);
      const hook = have || await send('POST', `/channels/${ids[key]}/webhooks`, { name: x.webhook.name, avatar: picture(drawn(x.webhook.picture)) });
      fs.writeFileSync(file, `https://discord.com/api/webhooks/${hook.id}/${hook.token}`, { mode: 0o600 }); console.log(`webhook for ${x.name} (${ids[key]}) saved in ${x.webhook.file}`);
    } catch (e) { console.log(/50013/.test(e.message) ? `webhook for ${x.name} (${ids[key]}): the bot needs Manage Webhooks` : `webhook for ${x.name}: failed`); }
  }

  // The filter covers a whole server. A rule is made switched off, and goes on only once Discord confirms the Huntera channel is left out.
  const rules = await get(`/guilds/${g.id}/auto-moderation/rules`);
  for (const f of FILTER) {
    if (rules.some((r) => r.name === f.name || (f.trigger_type !== 1 && r.trigger_type === f.trigger_type))) continue;
    const rule = await send('POST', `/guilds/${g.id}/auto-moderation/rules`, { name: f.name, event_type: 1, trigger_type: f.trigger_type, trigger_metadata: f.trigger_metadata, enabled: false,
      actions: [{ type: 1, metadata: { custom_message: f.say } }, { type: 2, metadata: { channel_id: ids['mod-log'] } }], exempt_channels: [huntera], exempt_roles: [roles.dev, roles.mod] });
    if (!rule.exempt_channels?.includes(huntera)) { console.log(`filter ${f.name}: LEFT OFF, Discord did not keep the Huntera exception`); continue; }
    await send('PATCH', `/guilds/${g.id}/auto-moderation/rules/${rule.id}`, { enabled: true });
    console.log(`filter ${f.name}: on, Huntera channel left out`);
  }

  if (flag('icon')) {
    if (g.icon) { const old = await fetch(`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=1024`); if (!old.ok) stop('could not save the old server icon'); fs.writeFileSync(`${backup}.icon.png`, Buffer.from(await old.arrayBuffer())); }
    const has = (x) => g.features.includes(x), look = { icon: picture(path.join(HERE, 'art', has('ANIMATED_ICON') ? 'server-icon.gif' : 'server-icon.png')) };
    if (has('INVITE_SPLASH')) look.splash = picture(path.join(HERE, 'art', 'invite-splash.png'));
    await send('PATCH', `/guilds/${g.id}`, look); console.log(`server ${Object.keys(look).join(' and ')}`);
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
