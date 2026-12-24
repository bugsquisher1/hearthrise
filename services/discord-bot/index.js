// services/discord-bot/index.js — the deployed entry: the settings, the database call and the server. Bundled with book.json by tools/discord-bot.local.mjs.
// Secrets it reads: HR_BOT_KEY (the database's own key for this bot), HR_BOT_FEED_HOOK (the feed channel's webhook address; none, no feed), HR_BOT_BOARD
// (the leaderboard message's address on its channel's webhook; none, no leaderboard), HR_BOT_TOKEN (for the earned roles alone; none, no roles). Settings: HR_BOT_PUBLIC_KEY, HR_BOT_GUILD, HR_BOT_ROLES (role key -> id), HR_BOT_QUIET (channel ids, commas).
import { handle } from './handler.js';
import { projectApiKey } from '../../supabase/functions/bug-report-bridge/api-key.js';
import { parcel } from './words.js';
import book from 'discord-book';
import art from 'discord-art';

const env = (name) => (Deno.env.get(name) || '').trim();
const config = { publicKey: env('HR_BOT_PUBLIC_KEY'), guild: env('HR_BOT_GUILD'), quiet: env('HR_BOT_QUIET').split(',').map((s) => s.trim()).filter(Boolean) };
config.key = env('HR_BOT_KEY');
const REST = env('SUPABASE_URL').replace(/\/+$/, '') + '/rest/v1/rpc/';

/* Discord drops an answer after three seconds, so the database gets two. */
async function rpc(verb, args) {
  try {
    const res = await fetch(REST + verb, { method: 'POST', signal: AbortSignal.timeout(2000), headers: { 'Content-Type': 'application/json', apikey: projectApiKey((n) => Deno.env.get(n)) },
      body: JSON.stringify({ p_key: config.key, ...args }) });
    if (res.ok) return await res.json();
    console.error('[discord-bot] the database answered', res.status);
  } catch { console.error('[discord-bot] the database did not answer'); }
  return { ok: false };
}

/* The address is a secret: it is never logged, and an error says the status alone. */
const HOOK = /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+(\/messages\/\d+)?$/;
async function write(what, address, method, message, file) {
  if (!HOOK.test(address)) return false;
  try {
    const res = await fetch(address, { method, signal: AbortSignal.timeout(5000), ...parcel(message, file) });
    if (!res.ok) console.error('[discord-bot] the', what, 'answered', res.status);
    return res.ok;
  } catch { console.error('[discord-bot] the', what, 'did not answer'); return false; }
}
const send = (message, file) => write('feed channel', env('HR_BOT_FEED_HOOK'), 'POST', message, file);
const pin = (message, file) => write('leaderboard', env('HR_BOT_BOARD'), 'PATCH', message, file);

const ask = (what, name) => rpc('hr_bot_ask', { p_ask: what, p_name: name });
const take = (told, more) => rpc('hr_bot_feed_take', { p_told: told, p_more: more });
const link = (user, code) => rpc('hr_bot_link', { p_discord: user, p_code: code });
const rolesTake = (done) => rpc('hr_bot_roles_take', { p_done: done });
try { config.roles = JSON.parse(env('HR_BOT_ROLES') || '{}'); } catch { config.roles = {}; }

/* THE ONLY USE OF THE BOT'S TOKEN: one earned role on or off one member of our server. tools/discord-bot.local.mjs won't set it while the bot can do more. */
const ID = /^\d{15,22}$/;
async function role(on, member, id) {
  const token = env('HR_BOT_TOKEN');
  if (!token || ![config.guild, member, id].every((x) => ID.test(x))) return 'no';
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${config.guild}/members/${member}/roles/${id}`, { method: on ? 'PUT' : 'DELETE', signal: AbortSignal.timeout(3000), headers: { Authorization: 'Bot ' + token } });
    if (res.ok) return 'ok';
    const said = await res.json().catch(() => ({}));
    if (res.status === 404 && said.code === 10007) return 'gone';   // no longer in the server
    if (res.status === 404 && said.code === 10011 && !on) return 'ok';   // the role itself is gone, so nobody wears it
    console.error('[discord-bot] a role change answered', res.status);
  } catch { console.error('[discord-bot] a role change was not answered'); }
  return 'no';
}
/* work that goes on after the answer: the platform keeps the worker for it */
const later = (work) => { if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime.waitUntil) EdgeRuntime.waitUntil(work); };
Deno.serve((req) => handle(req, { config, ask, take, send, pin, link, rolesTake, role, later, book, art, now: Date.now }));
