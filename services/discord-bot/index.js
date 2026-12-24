// services/discord-bot/index.js — the deployed entry: the settings, the database call and the server. Bundled with book.json by tools/discord-bot.local.mjs.
// Secrets it reads: HR_BOT_KEY (the database's own key for this bot), HR_BOT_FEED_HOOK (the feed channel's webhook address; none, no feed), HR_BOT_BOARD
// (the leaderboard message's address on its channel's webhook; none, no leaderboard). Settings: HR_BOT_PUBLIC_KEY, HR_BOT_GUILD, HR_BOT_QUIET (channel ids, commas).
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
Deno.serve((req) => handle(req, { config, ask, take, send, pin, book, art, now: Date.now }));
