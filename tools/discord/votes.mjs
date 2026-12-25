#!/usr/bin/env node
// Puts a yes and a no vote on every post in #proposals, through the Hearthrise bot.
//
//   node tools/discord/votes.mjs          what it would do, nothing sent
//   node tools/discord/votes.mjs --go     one pass: every open post still missing a vote gets it
//
// Run it every minute. It keeps nothing but a list of finished posts, so a pass that was missed is made up by the next one.
// Discord only lets a forum have one vote of its own, so ✅ is there without this and ❌ is what waits for it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, VOTES } from './layout.mjs';

const FORUM = 15, PINNED = 2;
const GONE = /HTTP 404|"code": ?(10008|10003|90001|50083)\b/;   // deleted, closed, or its writer blocked the bot: asking again won't help

/** Adds the votes a post is missing. `send(method, route)` answers Discord's JSON. Says which were added. */
export async function vote(send, post, go = true) {
  const first = await send('GET', `/channels/${post}/messages/${post}`);
  const missing = VOTES.filter((v) => !first.reactions?.some((r) => r.me && r.emoji.name === v));
  if (go) for (const v of missing) await send('PUT', `/channels/${post}/messages/${post}/reactions/${encodeURIComponent(v)}/@me`);
  return missing;
}

/** One pass over the open posts. `done` holds the posts that need no second look and is added to. */
export async function pass(send, guild, done, { go = true, log = console.log } = {}) {
  const name = CATEGORIES.flatMap((c) => c.channels).find((c) => c.type === FORUM).name;
  const forum = (await send('GET', `/guilds/${guild}/channels`)).find((c) => c.type === FORUM && c.name.endsWith(name));
  if (!forum) throw new Error(`no #${name} forum on the server`);
  const open = (await send('GET', `/guilds/${guild}/threads/active`)).threads.filter((t) => t.parent_id === forum.id && !(t.flags & PINNED) && !t.thread_metadata?.locked);
  let failed = 0;
  for (const t of open.filter((x) => !done.has(x.id))) {
    try {
      const added = await vote(send, t.id, go);
      if (added.length) log(`${go ? 'added' : 'would add'} ${added.join(' ')} to "${t.name}"`);
      if (go) done.add(t.id);
    } catch (e) {
      if (GONE.test(e.message)) { if (go) done.add(t.id); } else { failed++; log(`"${t.name}": ${e.message}`); }   // the others still get theirs
    }
  }
  return failed;
}

async function main() {
  const home = path.join(process.env.DISCORD_HOME || os.homedir(), '.hearthrise'), file = path.join(home, 'discord-votes.json');
  const api = process.env.DISCORD_API || 'https://discord.com/api/v10';
  const raw = [path.join(home, 'discord-bot-token'), path.join(home, '..', 'Documents', 'discord-bot-token.txt')].find((f) => fs.existsSync(f));
  if (!raw) throw new Error('no bot token file');
  const bytes = fs.readFileSync(raw), token = bytes.toString(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf16le' : 'utf8').replace(/[\uFEFF\s]/g, '');
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw new Error('the token file does not hold a bot token');
  const send = async (method, route) => {
    for (let n = 0; n < 5; n++) {
      const r = await fetch(api + route, { method, headers: { Authorization: `Bot ${token}`, 'User-Agent': 'DiscordBot (https://hearthrise.net, 1)' }, signal: AbortSignal.timeout(15000) });
      if (r.status === 429) { const { retry_after: s } = await r.json(); await new Promise((ok) => setTimeout(ok, 1000 * (s || 1) + 100)); continue; }
      if (!r.ok) throw new Error(`${method} ${route}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
      return r.status === 204 ? null : r.json();
    }
    throw new Error(`${method} ${route}: still rate limited`);
  };
  const go = process.argv.includes('--go'), guilds = await send('GET', '/users/@me/guilds');
  if (guilds.length !== 1) throw new Error(`the bot is on ${guilds.length} servers, not one`);
  const done = new Set(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []), had = done.size;
  const failed = await pass(send, guilds[0].id, done, { go });
  if (go && done.size !== had) fs.writeFileSync(file, JSON.stringify([...done].slice(-2000)));
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main().catch((e) => { console.error(`STOPPED: ${e.message}`); process.exitCode = 1; });
