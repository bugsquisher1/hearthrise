#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/link-build/build.mjs — THE GAME AS A FOLDER OF STATIC FILES THAT NEEDS NO SERVER, so a build can be played from a private link.
//
//   node tools/build-site.mjs --out SITE            the pictures, sheets and sounds, as the site serves them (its size budget may complain)
//   npm i --prefix DEPS buffer@6 @noble/hashes@1    two small libraries for the worker; nothing is added to the repository's own
//   node tools/qa/link-build/build.mjs --site SITE --deps DEPS --out OUT
//
// OUT/index.html is the page. The browser itself is the server: a worker holds PGlite with the replayed chain (./dump-world.mjs: empty, no player's
// data), the real hr-accrue engine and tools/qa/local-world.mjs's own routes and world tick. The game's client is the source of this checkout, bundled;
// its calls to the server, its pictures and its stylesheets are answered in the page (page/patch.js). No network, no secrets, no production address:
// the build fails if any file it writes still names the project. A reload is a new world.
// Manual tool, not a CI guard; it changes nothing outside --out.
// ════════════════════════════════════════════════════════════════════════
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { readBuild } from '../../lib/version-stamp.mjs';
import { SESSION_CONFIG } from '../../../src/session/config.js';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../../..');
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? resolve(process.argv[i + 1]) : null; };
const SITE = arg('site'), OUT = arg('out'), DEPS = arg('deps');
if (!SITE || !OUT || !DEPS) { console.error('link-build: --site SITE --deps DEPS --out OUT (see the header)'); process.exit(2); }
const V = readBuild(ROOT).version, PRODUCTION = 'nezapsylztqbbwuwembx';
const posix = (p) => p.split('\\').join('/');
const read = (p) => readFileSync(p, 'utf8');
const must = (text, from, to, what) => { const out = text.replace(from, to); if (out === text) throw new Error('link-build: no anchor in ' + what + ': ' + from); return out; };
if (!process.argv.includes('--keep')) rmSync(join(OUT, 'f'), { recursive: true, force: true });
mkdirSync(join(OUT, 'f'), { recursive: true });

// ── the client ──
const named = new Set();
const SRC = join(ROOT, 'src');
(function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js') && !p.includes('vendor')) for (const m of read(p).matchAll(/new URL\(\s*'([^']+\.js)'\s*,\s*import\.meta\.url/g)) { const q = resolve(d, m[1]); if (existsSync(q)) named.add(q); } } })(SRC);
named.delete(join(SRC, 'build-info.js')); named.delete(join(SRC, 'data/glyphs.js')); named.delete(join(SRC, 'platform/turn-phone.js'));
const clientPlugin = { name: 'client', setup(b) {
  b.onResolve({ filter: /^hr:game$/ }, () => ({ path: 'game', namespace: 'hr' }));
  b.onLoad({ filter: /.*/, namespace: 'hr' }, () => ({ resolveDir: ROOT, contents: `import './src/data/glyphs.js';\nconst MODULES = {\n` + [...named].map((p) => { const r = posix(relative(ROOT, p)); return `  ${JSON.stringify(r)}: () => import('./${r}'),`; }).join('\n')
    + `\n};\nglobalThis.__hrImport = (url) => { const p = String(url).replace(window.__HR.base, '').replace(/[?#].*$/, ''); return MODULES[p] ? MODULES[p]() : Promise.reject(new Error('not in this build: ' + p)); };\nimport('./src/app/boot.js');` }));
  b.onLoad({ filter: /src[\\/].*\.js$/ }, (a) => {
    const rel = posix(relative(ROOT, a.path)); let t = read(a.path);
    if (rel === 'src/app/game-modules.js') t = 'export const GAME_MODULES = [];';
    if (rel === 'src/net/supabase-bootstrap.js') { t = must(t, /url: 'https:\/\/[a-z0-9]+\.supabase\.co'/, "url: 'https://hr.test'", rel); t = must(t, /publishableKey: '[^']+'/, "publishableKey: 'local-world-publishable'", rel); }
    t = t.replace(/\bimport\.meta\.url\b/g, `(window.__HR.base + ${JSON.stringify(rel + '?v=' + V)})`);
    t = t.replace(/(^|[^.\w'"`*])import\((?=\s*[^'"`\s)])/gm, '$1globalThis.__hrImport(');
    return { contents: t, loader: 'js' };
  });
} };
const common = { bundle: true, write: false, minify: true, legalComments: 'none', logLevel: 'warning', absWorkingDir: ROOT };
const game = (await build({ ...common, entryPoints: ['hr:game'], format: 'iife', target: 'es2022', plugins: [clientPlugin] })).outputFiles[0].text;

// ── the world ──
const STUBS = join(HERE, 'page/node-stubs.js');
const worldPlugin = { name: 'world', setup(b) {
  b.onResolve({ filter: /^node:/ }, () => ({ path: STUBS }));
  b.onResolve({ filter: /^npm:postgres/ }, () => ({ path: 'postgres', namespace: 'hr' }));
  b.onLoad({ filter: /.*/, namespace: 'hr' }, () => ({ contents: 'export default (...a) => globalThis.__hrLocalPostgres(...a);' }));
  b.onResolve({ filter: /^(buffer|@noble\/hashes\/.*)$/ }, (a) => (a.pluginData ? null : b.resolve(a.path, { resolveDir: DEPS, kind: a.kind, pluginData: 1 })));
  b.onLoad({ filter: /(version-stamp|site-status)\.mjs$/ }, () => ({ contents: "export const readBuild = () => ({}), stampFile = (r, t) => t, stampKind = () => null, testStatus = () => '{\"ui\":\"iron\"}';" }));
  b.onLoad({ filter: /_pglite-clock\.mjs$|world-tick-token-shims\.mjs$/ }, (a) => ({ contents: `import { process } from ${JSON.stringify(STUBS)};\n` + read(a.path), loader: 'js', resolveDir: dirname(a.path) }));
  b.onLoad({ filter: /qa[\\/]local-world\.mjs$/ }, (a) => {
    let t = read(a.path).replace(/^#!.*/, '');
    const w = 'local-world.mjs';
    t = t.slice(0, t.indexOf('const { isMain } = await import('));   // its command line
    t = must(t, /await import\(pathToFileURL\(join\(ROOT, 'tests\/[^']+'\)\)\.href\)/g, '{}', w);   // the replay: the dump took its place
    t = must(t, /import\(pathToFileURL\(join\(ROOT, '([^']+)'\)\)\.href\)/g, (_, p) => `import(${JSON.stringify(posix(join(ROOT, p)))})`, w);
    t = must(t, "origin = 'http://127.0.0.1:' + server.address().port;", "origin = 'https://hr.test';", w);
    t = must(t, 'drop constraint hr_tick_config_edge_url_ck', 'drop constraint if exists hr_tick_config_edge_url_ck', w);
    t = must(t, 'const frame = (text) => {', 'const frame = (text) => { return text;', w);
    t = must(t, 'function onData(s, chunk) {', 'function onData(s, chunk) { return onMessage(s, chunk);', w);
    t = must(t, /const PRODUCTION_REF = '[^']+';/, "const PRODUCTION_REF = 'no-production-here';", w);
    t = t.replace(/\bimport\.meta\.url\b/g, "'file:///w/tools/qa/x.mjs'").replace(/await import\(['"]playwright[^)]*\)|import\((?!["'])/g, (m) => (m.startsWith('await') ? 'null' : 'Promise.reject('));
    return { contents: `import { Buffer, process } from ${JSON.stringify(STUBS)};\n` + t, loader: 'js', resolveDir: dirname(a.path) };
  });
} };
const world = (await build({ ...common, entryPoints: [join(HERE, 'page/world.js')], format: 'iife', platform: 'browser', target: 'es2022', plugins: [worldPlugin], external: ['module', 'fs', 'path', 'url', 'crypto', 'fs/promises', 'playwright', 'playwright-core'],
  define: { 'import.meta.url': '"https://hr.test/w.js"' } })).outputFiles[0].text;

// ── the files ──
/* Every file is of a kind a page host serves as it is: scripts, .wasm, and JSON arrays with a record a line (a picture is [path, type, 'base64', body]). */
const files = {};   // what the loader fetches itself, with sizes for its bar; the scripts load by tag
const put = (name, bytes, fetched) => { writeFileSync(join(OUT, 'f', name), bytes); if (fetched) files[name] = Buffer.byteLength(bytes); };
const lines = (rows) => '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n';
const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', css: 'text/css', json: 'application/json', mp3: 'audio/mpeg', ogg: 'audio/ogg', woff2: 'font/woff2', md: 'text/markdown', html: 'text/html', js: 'text/javascript' };
const site = [[]]; let size = 0;
(function walk(d) { for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
  const p = join(d, e.name), rel = posix(relative(SITE, p)), ext = rel.split('.').pop();
  if (e.isDirectory()) { walk(p); continue; }
  if (!TYPES[ext] || (ext === 'js' && rel !== 'src/build-info.js') || (ext === 'html' && !rel.startsWith('legal/')) || rel === 'sw.js') continue;
  const text = /^(svg|css|json|md|html|js)$/.test(ext), body = readFileSync(p).toString(text ? 'utf8' : 'base64');
  if (size + body.length > 9e6) { site.push([]); size = 0; }
  site[site.length - 1].push([rel, TYPES[ext], text ? 'text' : 'base64', body]); size += body.length;
} })(SITE);
site.forEach((rows, i) => put('site-' + i + '.json', lines(rows), true));
const P = join(ROOT, 'node_modules/@electric-sql/pglite/dist');
put('pglite.wasm', readFileSync(join(P, 'pglite.wasm')), true); put('initdb.wasm', readFileSync(join(P, 'initdb.wasm')), true);
put('pglite-files.json', lines([deflateRawSync(readFileSync(join(P, 'pglite.data')), { level: 9 }).toString('base64')]), true);
const dump = join(OUT, 'f', 'world.json');
if (!(process.argv.includes('--keep') && existsSync(dump))) { const r = spawnSync(process.execPath, [join(HERE, 'dump-world.mjs'), dump], { stdio: 'inherit' }); if (r.status) process.exit(r.status); }
files['world.json'] = statSync(dump).size;
put('world.js', world); put('game.js', game); put('patch.js', readFileSync(join(HERE, 'page/patch.js')));
for (const [n, p] of [['storage', 'src/platform/storage.js'], ['language', 'src/platform/language.js'], ['sdk', 'src/vendor/supabase-js-2.103.0.umd.js']]) put(n + '.js', read(join(ROOT, p)));

const play = read(join(ROOT, 'play.html'));
const sheets = [...play.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
const body = must(play.slice(play.indexOf('<body') + 1).replace(/^[^>]*>/, '').replace(/<\/body>[\s\S]*$/, ''), /<script[\s\S]*?<\/script>/g, '', 'play.html').replace(/<!--[\s\S]*?-->/g, '');
const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const loader = read(join(HERE, 'page/loader.js')).replace('/*FILES*/null', () => js(files)).replace('/*SHEETS*/null', () => js(sheets)).replace('/*BODY*/null', () => js(body))
  .replace('/*TAB*/false', String(SESSION_CONFIG.authStore === 'tab')).replace("/*AUTHKEY*/''", () => js(SESSION_CONFIG.authKey));
const html = read(join(HERE, 'page/index.html')).replace('/*LOADER*/', () => loader);
writeFileSync(join(OUT, 'index.html'), html);
for (const [n, t] of Object.entries({ game, world, html })) if (t.includes(PRODUCTION)) throw new Error('link-build: ' + n + ' names production');
const each = Object.fromEntries(readdirSync(join(OUT, 'f')).map((n) => [n, statSync(join(OUT, 'f', n)).size]));
console.log(JSON.stringify({ version: V, files: Object.keys(each).length + 1, bytes: Object.values(each).reduce((n, b) => n + b, html.length), each }));
