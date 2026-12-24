// services/discord-bot/index.js — the deployed entry: the settings, the database call and the server. Bundled with book.json by tools/discord-bot.local.mjs.
// Secrets it reads: HR_BOT_KEY (the database's own key for this bot). Settings: HR_BOT_PUBLIC_KEY, HR_BOT_GUILD, HR_BOT_QUIET (channel ids, commas).
import { handle } from './handler.js';
import { projectApiKey } from '../../supabase/functions/bug-report-bridge/api-key.js';
import book from 'discord-book';

const env = (name) => (Deno.env.get(name) || '').trim();
const config = { publicKey: env('HR_BOT_PUBLIC_KEY'), guild: env('HR_BOT_GUILD'), quiet: env('HR_BOT_QUIET').split(',').map((s) => s.trim()).filter(Boolean) };
const URL_ = env('SUPABASE_URL').replace(/\/+$/, '') + '/rest/v1/rpc/hr_bot_ask';

/* Discord drops an answer after three seconds, so the database gets two. */
async function ask(what, name) {
  try {
    const res = await fetch(URL_, { method: 'POST', signal: AbortSignal.timeout(2000), headers: { 'Content-Type': 'application/json', apikey: projectApiKey((n) => Deno.env.get(n)) },
      body: JSON.stringify({ p_key: env('HR_BOT_KEY'), p_ask: what, p_name: name }) });
    if (res.ok) return await res.json();
    console.error('[discord-bot] the database answered', res.status);
  } catch { console.error('[discord-bot] the database did not answer'); }
  return { ok: false };
}

Deno.serve((req) => handle(req, { config, ask, book, now: Date.now }));
