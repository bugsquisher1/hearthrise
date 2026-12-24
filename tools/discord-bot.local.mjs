#!/usr/bin/env node
// tools/discord-bot.local.mjs — BUILD, DEPLOY AND REGISTER THE DISCORD BOT (services/discord-bot). Coordinator only, on Tyler's PC.
//
//   node tools/discord-bot.local.mjs                      build it and say what a deploy would do (no network)
//   node tools/discord-bot.local.mjs --out <dir>          keep the build
//   node tools/discord-bot.local.mjs --setup --guild <server id> --quiet <channel id,...> --go
//                                                         the first time, after 2240-discord-bot.sql is applied: a new key, the settings, the
//                                                         function, then Discord's side (the interactions address, the commands)
//   node tools/discord-bot.local.mjs --update --go        every release after: the function with the new book, and the commands
//
// Without --go, --setup and --update only print their steps. The server id and the quiet channels are kept in ~/.hearthrise/discord-bot.json.
//
// THE SECRETS. The bot token (~/.hearthrise/discord-bot-token) and the Supabase token (~/.supabase-token) are read as file bytes, sent only to
// discord.com and api.supabase.com, and never printed or put in argv. The deployed function never has the bot token. The database key is made here,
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
import { discordBook } from './lib/discord-book.mjs';
import { COMMANDS } from '../services/discord-bot/commands.js';
import { isMain } from '../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REF = 'nezapsylztqbbwuwembx', NAME = 'discord-bot';
const ADDRESS = `https://${REF}.supabase.co/functions/v1/${NAME}`;
const HOME = join(homedir(), '.hearthrise'), SETTINGS = join(HOME, 'discord-bot.json');
/* the version the engine's deploy pins, read from its one home (that file deploys when imported) */
const cliVersion = () => /SUPABASE_CLI = '([\d.]+)'/.exec(readFileSync(join(ROOT, 'tools', 'deploy-edge.local.mjs'), 'utf8'))[1];
const ID = /^\d{15,22}$/;

/** The deploy folder at `dir`: one bundled file with the book inside, and the config of this one function. Answers the bundle's bytes. */
export async function build(dir) {
  const { build: esbuild } = await import('esbuild');
  const fn = join(dir, 'supabase', 'functions', NAME), book = join(dir, 'book.json');
  mkdirSync(fn, { recursive: true });
  writeFileSync(book, JSON.stringify(discordBook()));
  await esbuild({ entryPoints: [join(ROOT, 'services', NAME, 'index.js')], outfile: join(fn, 'index.js'), bundle: true, format: 'esm', platform: 'neutral', target: 'es2022',
    alias: { 'discord-book': resolve(book) }, charset: 'utf8', logLevel: 'error' });
  writeFileSync(join(dir, 'supabase', 'config.toml'), `project_id = "${REF}"\n\n[functions.${NAME}]\nverify_jwt = false\nentrypoint = "./functions/${NAME}/index.js"\n`);
  return readFileSync(join(fn, 'index.js'));
}

const secret = (file) => readFileSync(file, 'utf8').trim();
async function api(what, url, method, auth, body) {
  const r = await fetch(url, { method, headers: { Authorization: auth, 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${what}: HTTP ${r.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

async function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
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
      await api('hr_bot_key', `https://api.supabase.com/v1/projects/${REF}/database/query`, 'POST', db,
        { query: `insert into public.hr_bot_key (sha256) values ('${sha}') on conflict (id) do update set sha256 = excluded.sha256, set_at = now();` });
      await api('secrets', `https://api.supabase.com/v1/projects/${REF}/secrets`, 'POST', db, [{ name: 'HR_BOT_KEY', value: key }, { name: 'HR_BOT_PUBLIC_KEY', value: app.verify_key },
        { name: 'HR_BOT_GUILD', value: guild }, { name: 'HR_BOT_QUIET', value: quiet.join(',') }]);
      mkdirSync(HOME, { recursive: true });
      writeFileSync(SETTINGS, JSON.stringify({ guild, quiet }, null, 2) + '\n');
      console.log('key and settings: set');
    }
    /* as tools/deploy-edge.local.mjs: the pinned CLI is fetched with no token in its environment, and only then run with it */
    const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/TOKEN|SECRET|KEY|PASSWORD/i.test(k)));
    const cli = (args, env) => execFileSync('npx', ['--yes', `supabase@${cliVersion()}`, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env, shell: process.platform === 'win32' });
    cli(['--version'], clean);
    try { cli(['functions', 'deploy', NAME, '--workdir', dir, `--remote=${REF}`, '--yes'], { ...clean, SUPABASE_ACCESS_TOKEN: db.slice(7) }); }
    catch (e) { throw new Error('deploy: ' + String(e.stderr || e.message).replaceAll(db.slice(7), '***').slice(-600)); }
    const door = await fetch(ADDRESS, { method: 'POST', body: '{"type":1}' });
    const said = await door.text();
    if (door.status !== 401 || !said.includes('unsigned')) throw new Error(`an unsigned request answered ${door.status} ${said.slice(0, 120)}, not our own 401: Discord's side is left as it was`);
    console.log('deployed; an unsigned request is refused');
    if (setup) await api('interactions address', 'https://discord.com/api/v10/applications/@me', 'PATCH', bot, { interactions_endpoint_url: ADDRESS });
    await api('commands', `https://discord.com/api/v10/applications/${app.id}/guilds/${guild}/commands`, 'PUT', bot, COMMANDS);
    console.log('LIVE: ' + COMMANDS.map((c) => '/' + c.name).join(' '));
    return 0;
  } finally { if (!opt('--out')) rmSync(dir, { recursive: true, force: true }); }
}
if (isMain(import.meta.url)) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error('RED ' + e.message); process.exitCode = 1; });
