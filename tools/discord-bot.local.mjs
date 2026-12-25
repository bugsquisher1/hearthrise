#!/usr/bin/env node
// tools/discord-bot.local.mjs — BUILD, DEPLOY AND REGISTER THE DISCORD BOT (services/discord-bot). Coordinator only, on Tyler's PC.
//
//   node tools/discord-bot.local.mjs                      build it and say what a deploy would do (no network)
//   node tools/discord-bot.local.mjs --out <dir>          keep the build
//   node tools/discord-bot.local.mjs --setup --guild <server id> --quiet <channel id,...> --go
//                                                         the first time, after 2240-discord-bot.sql is applied: a new key, the settings, the
//                                                         function, then Discord's side (the interactions address, the commands)
//   node tools/discord-bot.local.mjs --feed on --go       once #town-crier and #leaderboard have their webhooks and 2241-discord-feed.sql is applied:
//                                                         the two channels' addresses, the leaderboard's one message, the boss list, and the feed on
//   node tools/discord-bot.local.mjs --feed off --go      the feed stops at once and the leaderboard message is taken down
//   node tools/discord-bot.local.mjs --roles on --go      once 2242-discord-link.sql is applied and the bot has only Manage Roles left: makes the
//                                                         earned roles (no permissions), and gives the function their ids and the bot's token
//   node tools/discord-bot.local.mjs --roles off --go     the function forgets the token; the roles stay as they are
//   node tools/discord-bot.local.mjs --update --go        every release after: the function with the new book and art, the commands, the boss list
//
// Without --go every one only prints its steps. The server id and the quiet channels are kept in ~/.hearthrise/discord-bot.json.
//
// THE SECRETS. The bot token (~/.hearthrise/discord-bot-token), the channels' webhook addresses (discord-feed-webhook, discord-leaderboard-webhook, same
// folder) and the Supabase token (~/.supabase-token) are read as file bytes, sent only to discord.com and api.supabase.com, and never printed or put in argv. The deployed function has the bot token only once --roles is on,
// and --roles refuses while the bot can do anything in the server beyond Manage Roles, reading and writing. The database key is made here,
// goes to the function's secrets and is kept nowhere else: the database gets its sha256, and --setup makes a new one.
//
// THE GATEWAY'S JWT CHECK IS OFF FOR THIS ONE FUNCTION, by the config.toml written into its own deploy folder: Discord cannot send our token. The
// signature check in services/discord-bot/handler.js stands in for it. supabase/config.toml and the game's functions are not touched.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discordArt } from './lib/discord-art.mjs';
import { bossIds, discordBook } from './lib/discord-book.mjs';
import { COMMANDS } from '../services/discord-bot/commands.js';
import { ROLES } from '../services/discord-bot/roles.js';
import { isMain } from '../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REF = 'nezapsylztqbbwuwembx', NAME = 'discord-bot';
const ADDRESS = `https://${REF}.supabase.co/functions/v1/${NAME}`;
const HOME = join(homedir(), '.hearthrise'), SETTINGS = join(HOME, 'discord-bot.json');
/* the version the engine's deploy pins, read from its one home (that file deploys when imported) */
const cliVersion = () => /SUPABASE_CLI = '([\d.]+)'/.exec(readFileSync(join(ROOT, 'tools', 'deploy-edge.local.mjs'), 'utf8'))[1];
const ID = /^\d{15,22}$/;

/** The deploy folder at `dir`: one bundled file with the book and the art inside, and the config of this one function. Answers the bundle's bytes. */
export async function build(dir) {
  const { build: esbuild } = await import('esbuild');
  const fn = join(dir, 'supabase', 'functions', NAME), book = join(dir, 'book.json'), art = join(dir, 'art.json');
  mkdirSync(fn, { recursive: true });
  writeFileSync(book, JSON.stringify(discordBook()));
  writeFileSync(art, JSON.stringify(discordArt(bossIds())));
  await esbuild({ entryPoints: [join(ROOT, 'services', NAME, 'index.js')], outfile: join(fn, 'index.js'), bundle: true, format: 'esm', platform: 'neutral', target: 'es2022',
    alias: { 'discord-book': resolve(book), 'discord-art': resolve(art) }, charset: 'utf8', logLevel: 'error' });
  writeFileSync(join(dir, 'supabase', 'config.toml'), `project_id = "${REF}"\n\n[functions.${NAME}]\nverify_jwt = false\nentrypoint = "./functions/${NAME}/index.js"\n`);
  return readFileSync(join(fn, 'index.js'));
}

/* one run of printable characters or nothing: an error that quotes a header would print a secret with a line break in it */
export const clean = (text) => { const s = text.trim(); if (!/^[\x21-\x7e]+$/.test(s)) throw new Error('a secret file is empty or holds more than one line'); return s; };
const secret = (file) => clean(readFileSync(file, 'utf8'));
async function api(what, url, method, auth, body) {
  const r = await fetch(url, { method, headers: { Authorization: auth, 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${what}: HTTP ${r.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const sql = (db, what, query) => api(what, `https://api.supabase.com/v1/projects/${REF}/database/query`, 'POST', db, { query });
const setSecrets = (db, list) => api('secrets', `https://api.supabase.com/v1/projects/${REF}/secrets`, 'POST', db, list);
/** The bosses whose first kill is told, as rows (hr_bot_boss). The world boss is told as his own moment. */
export const bossSql = () => { const ids = bossIds().filter((id) => id !== 'mossback'); return `delete from public.hr_bot_boss; insert into public.hr_bot_boss (monster_id) values ${ids.map((id) => `('${id}')`).join(', ')};`; };

/** The leaderboard's message taken down: nothing writes it again once the feed is off, so a hero who left would stay on it. `address` is never printed. */
export async function unpin(address, ask = fetch) {
  const r = await ask(address, { method: 'DELETE' });
  if (!r.ok && r.status !== 404) throw new Error('the leaderboard message was not taken down: HTTP ' + r.status);
}

/** The feed goes off FIRST, whatever the settings file holds; then the leaderboard message. `kept` reads the file, `take` takes the message down, `save` writes the file. */
export async function feedOff({ stop, kept, take, save }) {
  await stop();
  const { board, ...rest } = kept();
  if (board) { await take(board); save(rest); }
}

const HOOK = /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/;
async function feed(on, go) {
  const steps = on ? ['the leaderboard gets its one message', 'both addresses to the function', 'the boss list', 'the feed goes on'] : ['the feed goes off', 'the leaderboard message is taken down'];
  if (!go) { console.log(steps.map((s, i) => `${i + 1}. ${s}`).join('\n') + '\nDry run. Add --go.'); return 0; }
  const db = 'Bearer ' + secret(join(homedir(), '.supabase-token'));
  const read = () => JSON.parse(readFileSync(SETTINGS, 'utf8')), save = (o) => writeFileSync(SETTINGS, JSON.stringify(o, null, 2) + '\n');
  if (!on) {
    await feedOff({ stop: async () => { await sql(db, 'feed off', 'select public.hr_bot_feed_switch(false);'); console.log('the feed is off'); }, kept: read, save,
      take: (id) => unpin(`${secret(join(HOME, 'discord-leaderboard-webhook'))}/messages/${id}`) });
    console.log('the leaderboard is down'); return 0;
  }
  const kept = read(), [crier, board] = ['discord-feed-webhook', 'discord-leaderboard-webhook'].map((f) => secret(join(HOME, f)));
  if (![crier, board].every((h) => HOOK.test(h))) { console.error('REFUSED: a webhook file does not hold a Discord webhook address'); return 2; }
  if (!kept.board) {
    const r = await fetch(board + '?wait=true', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: 'Leaderboard on the way.', flags: 4096 }) });
    if (!r.ok) throw new Error('the leaderboard channel answered ' + r.status);   // never the address
    kept.board = (await r.json()).id;
    save(kept);
  }
  await setSecrets(db, [{ name: 'HR_BOT_FEED_HOOK', value: crier }, { name: 'HR_BOT_BOARD', value: `${board}/messages/${kept.board}` }]);
  await sql(db, 'boss list', bossSql());
  await sql(db, 'feed on', 'select public.hr_bot_feed_switch(true);');
  console.log('the feed is on; the leaderboard fills in within a minute');
  return 0;
}

/* View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Use External Emojis, Manage Roles, Use Application Commands, Send in Threads */
const MAY = [10, 11, 14, 15, 16, 18, 28, 31, 38].reduce((m, b) => m | (1n << BigInt(b)), 0n);
/** What a bot whose roles add up to `held` could do beyond its job: '' when nothing. */
export const beyondJob = (held) => { const more = BigInt(held) & ~MAY; return more ? '0x' + more.toString(16) : ''; };

/** The roles the bot could hand out (they stand under its own) that can do more than @everyone. */
export const strongUnder = (all, top, everyone) => all.filter((r) => r.id !== everyone.id && r.position < top && BigInt(r.permissions) & ~BigInt(everyone.permissions)).map((r) => `"${r.name}"`);

/** The channels where a role is let in by name: a role of the server's own that opens one is not the bot's to hand out. */
export const opensDoor = (channels, role) => channels.filter((c) => (c.permission_overwrites || []).some((o) => o.id === role && BigInt(o.allow) !== 0n)).map((c) => `#${c.name}`);

async function roles(on, go) {
  if (!go) { console.log((on ? ['the bot holds nothing beyond Manage Roles, reading and writing', `${ROLES.length} earned roles on the server, with no permissions`, 'their ids and the bot token to the function'] : ['the function forgets the bot token']).map((s, i) => `${i + 1}. ${s}`).join('\n') + '\nDry run. Add --go.'); return 0; }
  const db = 'Bearer ' + secret(join(homedir(), '.supabase-token'));
  if (!on) { await api('secrets', `https://api.supabase.com/v1/projects/${REF}/secrets`, 'DELETE', db, ['HR_BOT_TOKEN', 'HR_BOT_ROLES']); console.log('the function has no token'); return 0; }
  const token = secret(join(HOME, 'discord-bot-token')), bot = 'Bot ' + token, { guild } = JSON.parse(readFileSync(SETTINGS, 'utf8')), at = `https://discord.com/api/v10/guilds/${guild}`;
  const me = await api('Discord bot', 'https://discord.com/api/v10/users/@me', 'GET', bot), all = await api('server roles', `${at}/roles`, 'GET', bot), mine = await api('the bot in the server', `${at}/members/${me.id}`, 'GET', bot);
  /* @everyone's own permissions are everyone's: what the bot's token adds is its roles' */
  const own = all.filter((r) => mine.roles.includes(r.id)), more = beyondJob(own.reduce((m, r) => m | BigInt(r.permissions), 0n) & ~BigInt(all.find((r) => r.id === guild).permissions));
  if (more) { console.error(`REFUSED: the bot can still do more than its job in the server (${more}). Leave its role Manage Roles alone first.`); return 2; }
  const top = Math.max(...own.map((r) => r.position)), ids = {}, everyone = all.find((r) => r.id === guild);
  /* Manage Roles hands out any role under the bot's own, so one with powers there is a power the token has */
  const strong = strongUnder(all, top, everyone);
  if (strong.length) { console.error(`REFUSED: move the bot's role under ${strong.join(', ')}: whoever held the token could give those out`); return 2; }
  const channels = await api('server channels', `${at}/channels`, 'GET', bot);
  for (const r of ROLES) {
    let had = all.find((x) => x.name === r.name);
    if (had && (had.permissions !== '0' || had.managed || had.position >= top)) { console.error(`REFUSED: the server's "${r.name}" role has permissions or stands above the bot`); return 2; }
    const doors = had ? opensDoor(channels, had.id) : [];
    if (doors.length) { console.error(`REFUSED: the server's "${r.name}" role opens ${doors.join(', ')}: whoever earns it would get in`); return 2; }
    if (!had) had = await api('role ' + r.name, `${at}/roles`, 'POST', bot, { name: r.name, color: r.color, permissions: '0', hoist: false, mentionable: false });
    ids[r.key] = had.id;
  }
  await setSecrets(db, [{ name: 'HR_BOT_ROLES', value: JSON.stringify(ids) }, { name: 'HR_BOT_TOKEN', value: token }]);
  console.log('the earned roles are on: ' + ROLES.map((r) => r.name).join(', '));
  return 0;
}

async function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
  if (argv.includes('--feed')) { const to = opt('--feed'); if (to !== 'on' && to !== 'off') { console.error('REFUSED: --feed on or --feed off'); return 2; } return feed(to === 'on', argv.includes('--go')); }
  if (argv.includes('--roles')) { const to = opt('--roles'); if (to !== 'on' && to !== 'off') { console.error('REFUSED: --roles on or --roles off'); return 2; } return roles(to === 'on', argv.includes('--go')); }
  const setup = argv.includes('--setup'), go = argv.includes('--go') && (setup || argv.includes('--update'));
  const dir = opt('--out') ? resolve(opt('--out')) : mkdtempSync(join(tmpdir(), 'hr-discord-bot-'));
  try {
    const bytes = await build(dir);
    console.log(`built: ${Math.round(bytes.length / 1024)} KB, ${COMMANDS.map((c) => '/' + c.name).join(' ')}`);
    if (!setup && !argv.includes('--update')) return 0;

    let kept = null;
    if (!setup) kept = JSON.parse(readFileSync(SETTINGS, 'utf8'));
    const guild = setup ? opt('--guild') : kept.guild, quiet = setup ? String(opt('--quiet') || '').split(',').filter(Boolean) : kept.quiet;
    if (!ID.test(guild || '') || !quiet.length || !quiet.every((q) => ID.test(q))) {
      console.error('REFUSED: --guild <server id> and --quiet <channel id,...> are both needed. The Huntera guild channel goes in --quiet.'); return 2; }
    const steps = [...(setup ? ['a new database key: its sha256 to hr_bot_key, the key and settings to the function'] : []), `deploy ${NAME}`, 'an unsigned request is refused',
      ...(setup ? ['the interactions address, on the Discord app'] : []), `${COMMANDS.length} commands on server ${guild}`];
    if (!go) { console.log(steps.map((s, i) => `${i + 1}. ${s}`).join('\n') + '\nDry run. Add --go.'); return 0; }

    const bot = 'Bot ' + secret(join(HOME, 'discord-bot-token')), db = 'Bearer ' + secret(join(homedir(), '.supabase-token'));
    const app = await api('Discord app', 'https://discord.com/api/v10/applications/@me', 'GET', bot);
    if (setup) {
      const key = randomBytes(32).toString('hex'), sha = createHash('sha256').update(key).digest('hex');
      await sql(db, 'hr_bot_key', `insert into public.hr_bot_key (sha256) values ('${sha}') on conflict (id) do update set sha256 = excluded.sha256, set_at = now();`);
      await setSecrets(db, [{ name: 'HR_BOT_KEY', value: key }, { name: 'HR_BOT_PUBLIC_KEY', value: app.verify_key },
        { name: 'HR_BOT_GUILD', value: guild }, { name: 'HR_BOT_QUIET', value: quiet.join(',') }]);
      mkdirSync(HOME, { recursive: true });
      writeFileSync(SETTINGS, JSON.stringify({ guild, quiet }, null, 2) + '\n');
      console.log('key and settings: set');
    }
    /* as tools/deploy-edge.local.mjs: the pinned CLI is fetched with no token in its environment, and only then run with it */
    const bare = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/TOKEN|SECRET|KEY|PASSWORD/i.test(k)));
    const cli = (args, env) => execFileSync('npx', ['--yes', `supabase@${cliVersion()}`, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env, shell: process.platform === 'win32' });
    cli(['--version'], bare);
    try { cli(['functions', 'deploy', NAME, '--workdir', dir, `--remote=${REF}`, '--yes'], { ...bare, SUPABASE_ACCESS_TOKEN: db.slice(7) }); }
    catch (e) { throw new Error('deploy: ' + String(e.stderr || e.message).replaceAll(db.slice(7), '***').slice(-600)); }
    const door = await fetch(ADDRESS, { method: 'POST', body: '{"type":1}' });
    const said = await door.text();
    if (door.status !== 401 || !said.includes('unsigned')) throw new Error(`an unsigned request answered ${door.status} ${said.slice(0, 120)}, not our own 401: Discord's side is left as it was`);
    console.log('deployed; an unsigned request is refused');
    if (setup) await api('interactions address', 'https://discord.com/api/v10/applications/@me', 'PATCH', bot, { interactions_endpoint_url: ADDRESS });
    await api('commands', `https://discord.com/api/v10/applications/${app.id}/guilds/${guild}/commands`, 'PUT', bot, COMMANDS);
    if (!setup) await sql(db, 'boss list', `do $$ begin if to_regclass('public.hr_bot_boss') is not null then ${bossSql()} end if; end $$;`);
    console.log('LIVE: ' + COMMANDS.map((c) => '/' + c.name).join(' '));
    return 0;
  } finally { if (!opt('--out')) rmSync(dir, { recursive: true, force: true }); }
}
if (isMain(import.meta.url)) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error('RED ' + e.message); process.exitCode = 1; });
