// ════════════════════════════════════════════════════════════════════════
// services/discord-bot/handler.js — ONE DISCORD INTERACTION IN, ONE ANSWER OUT.
//
// Discord POSTs every slash command here and waits three seconds. There is no gateway connection: Discord signs each request with the
// application's Ed25519 key, and that signature is the only thing that opens this door. It is also the only thing that says who pressed: /link trusts
// the member id inside a signed body and nothing else.
//
// WHY THIS FUNCTION RUNS WITHOUT THE GATEWAY'S JWT CHECK. Discord cannot send a Supabase token, so services/discord-bot/ deploys on its own
// (tools/discord-bot.local.mjs) and not from supabase/functions/, where every function must have the check on. What stands in its place, in order:
//   1  a POST with both signature headers, or 401 before the body is read
//   2  a body of at most MAX_BODY bytes, counted as it arrives
//   3  the timestamp within MAX_SKEW_S, so an old request can't be sent again
//   4  the signature over timestamp + body, checked before the body is parsed
//   5  our server only (HR_BOT_GUILD), and never in a channel on the quiet list (HR_BOT_QUIET)
// A missing setting shuts the bot: it answers 503 and reads nothing.
//
// THE ONE OTHER CALLER is our own database, when a moment is due or the leaderboard is ten minutes old (./feed.js, ./board.js): its mark is checked in the signature's place, its body is never read, and
// all it can do is make the bot look for what to write. It answers nothing about a player.
//
// It holds no player secret, changes nothing in the game but a player's own Discord link, and logs no name. `deps` is everything outside this file, so tests/discord-bot.mjs plays
// the shipped code: { config: { publicKey, guild, quiet: [ids], key }, ask(what, name), take(told, more), send(message, file), pin(message, file),
// link(member, code), rolesTake(done), role(on, member, roleId), later(promise), book, art, now() }.
// ════════════════════════════════════════════════════════════════════════
import { COMMANDS, answer, suggest } from './commands.js';
import { board } from './board.js';
import { isOurs, tell } from './feed.js';
import { syncRoles } from './roles.js';
import { parcel } from './words.js';

export const MAX_BODY = 32 * 1024, MAX_SKEW_S = 300;
const PER_MINUTE = 6, KEPT = 2000;
const EPHEMERAL = 64;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const bytesOf = (hex, n) => (typeof hex === 'string' && hex.length === n * 2 && /^[0-9a-f]+$/i.test(hex) ? Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16)) : null);

/** The body as bytes, or null once it passes MAX_BODY. */
async function readBody(req) {
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader(), parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

async function signed(publicKey, signature, timestamp, body) {
  const stamp = new TextEncoder().encode(timestamp), message = new Uint8Array(stamp.length + body.length);
  message.set(stamp); message.set(body, stamp.length);
  const key = await crypto.subtle.importKey('raw', publicKey, { name: 'Ed25519' }, false, ['verify']);
  return crypto.subtle.verify('Ed25519', key, signature, message);
}

/* Six a minute a member, in this worker's memory: a brake on one person holding a key down. The database has the bot's own cap. */
const presses = new Map();
function tooMany(user, now) {
  const recent = (presses.get(user) || []).filter((t) => t > now - 60000);
  if (recent.length >= PER_MINUTE) return true;
  recent.push(now);
  presses.delete(user); presses.set(user, recent);
  if (presses.size > KEPT) presses.delete(presses.keys().next().value);
  return false;
}

function say(data, hidden, file) {
  const { body, headers } = parcel({ type: 4, data: { ...(typeof data === 'string' ? { content: data } : data), allowed_mentions: { parse: [] }, ...(hidden ? { flags: EPHEMERAL } : {}) } }, file, (b) => b.data);
  return new Response(body, { status: 200, headers });
}

/* THE DATABASE'S CALL: what is due goes to the feed, then the leaderboard is written again and the earned roles are put right. It is answered BEFORE any
   of that: the call shares pg_net's one queue with the hunts' saves, and a queue waits for its slowest call, so a slow Discord must never be waited on. */
function ours(deps) {
  const rounds = async () => {
    await tell(deps);
    const post = await board(await deps.ask('board', null), { ...deps, now: deps.now() });
    if (post) await deps.pin(post.message, post.file);
    await syncRoles(deps);
  };
  deps.later(rounds().catch(() => console.error('[discord-bot] a round was not finished')));
  return json({ ok: true });
}

export async function handle(req, deps) {
  const { config } = deps, publicKey = bytesOf(config.publicKey, 32);
  if (req.method !== 'POST') return json({ error: 'post_only' }, 405);
  if (!publicKey || !config.guild || !config.quiet.length) return json({ error: 'not_set_up' }, 503);

  const mark = req.headers.get('x-hr-feed');
  if (mark !== null) return (await isOurs(mark, config.key)) ? ours(deps) : json({ error: 'not_ours' }, 401);

  const signature = bytesOf(req.headers.get('x-signature-ed25519'), 64), timestamp = req.headers.get('x-signature-timestamp') || '';
  if (!signature || !/^\d{1,12}$/.test(timestamp)) return json({ error: 'unsigned' }, 401);
  if (Math.abs(deps.now() / 1000 - Number(timestamp)) > MAX_SKEW_S) return json({ error: 'stale' }, 401);
  const body = await readBody(req);
  if (!body) return json({ error: 'too_large' }, 413);
  if (!(await signed(publicKey, signature, timestamp, body))) return json({ error: 'bad_signature' }, 401);

  let i;
  try { i = JSON.parse(new TextDecoder().decode(body)); } catch { return json({ error: 'bad_json' }, 400); }
  if (i.type === 1) return json({ type: 1 });
  if (i.type !== 2 && i.type !== 4) return json({ error: 'bad_type' }, 400);

  const typing = i.type === 4, choices = (list) => json({ type: 8, data: { choices: list } });
  const channel = i.channel || {}, here = [i.channel_id, channel.id, channel.parent_id];
  if (i.guild_id !== config.guild) return typing ? choices([]) : say('I only work in the Hearthrise server.', true);
  if (config.quiet.some((id) => here.includes(id))) return typing ? choices([]) : say('Not in this channel. Try me in another one.', true);

  const name = i.data && i.data.name, options = (i.data && i.data.options) || [];
  if (!COMMANDS.some((c) => c.name === name)) return typing ? choices([]) : say("I don't know that one.", true);
  const typed = String((options.find((o) => o.name === 'name' || o.name === 'code') || {}).value || '').slice(0, 100);
  if (typing) return choices(suggest(deps.book, name, typed));

  const user = String((i.member && i.member.user && i.member.user.id) || '');
  if (tooMany(user, deps.now())) return say('Easy. Give me a minute.', true);
  const said = await answer(deps, name, typed, user);
  return say(said.data, said.hidden, said.file);
}
