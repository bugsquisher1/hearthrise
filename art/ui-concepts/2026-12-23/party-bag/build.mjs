/* Builds the prototype into one folder that opens from anywhere: node build.mjs <out dir>. Needs esbuild (NODE_PATH or a node_modules above this folder).
   GAME=<another checkout> takes the rules and pictures from there: built on claude/project-thread-djrvqr (v0.3.42: imbuements without a fee, stats by rarity).
   rules.js is the game's own code (rules.entry.js), pack.js every picture the sample party can show, as data. */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const { build } = createRequire(process.env.ESBUILD_FROM || import.meta.url)('esbuild');
const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(process.env.GAME || path.join(here, '../../../..')), old = path.join(here, '../../2026-12-21'), out = path.resolve(process.argv[2] || 'dist');
fs.mkdirSync(out, { recursive: true });
/* the game's imports carry a ?v= cache buster, which esbuild does not strip */
const strip = { name: 'v', setup(b) { b.onResolve({ filter: /^(\.\.\/){4}src\// }, (a) => ({ path: path.join(repo, a.path.replace(/^(\.\.\/)+/, '')) })); b.onResolve({ filter: /\?v=/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?.*/, '')) })); } };
await build({ entryPoints: [path.join(here, 'rules.entry.js')], bundle: true, format: 'iife', globalName: 'HR', outfile: path.join(out, 'rules.js'), plugins: [strip], minify: true, target: 'es2022', define: { 'import.meta.url': '"https://x.test/"' }, logLevel: 'warning' });

const read = (f) => fs.readFileSync(f, 'utf8'), pack = {}, meta = {}, gone = [];
const put = (key, file) => { pack[key] = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'); };
const kit = read(path.join(old, 'kit/hearth-kit.js')), css = read(path.join(old, 'kit/hearth-kit.css'));
/* the window kit's own art */
for (const f of ['window-frame/B4-01', 'title-plate/B4-01', 'gen-hud/picks/coin-12']) put('a/' + f + '.png', path.join(old, f + '.png'));
for (const [, p] of kit.matchAll(/'((?:hearthfire|pixel)\/[\w/]+)'/g)) put('r/assets/icons-bundle/' + p + '.png', path.join(repo, 'assets/icons-bundle', p + '.png'));
for (const v of ['up', 'down', 'side', 'no']) put('v-' + v, path.join(repo, 'assets/ui/iron/shop/v-' + v + '.png'));
put('town', path.join(old, 'early/town.png')); put('hunt', path.join(repo, 'art/world/forest-floor/meadowbrook_ground.png'));
/* every item, and every Trait and Signature, the party names */
const w = {}; vm.runInNewContext(read(path.join(here, 'data.js')), { window: w }); const P = w.PARTY;
const box = vm.createContext({ console, URL, setTimeout, clearTimeout }); vm.runInContext(read(path.join(out, 'rules.js')) + ';this.R=HR', box); const HR = box.R;
for (const h of P.heroes) { const s = 'art/world/heroes/' + h.sheet; put('r/' + s + '.png', path.join(repo, s + '.png')); meta[s] = JSON.parse(read(path.join(repo, s + '.json'))); }
const all = [...P.heroes.flatMap((h) => [...Object.values(h.eq), ...h.bag]), ...P.rares, ...P.storage, ...P.keys.flat().filter(Boolean)];
for (const x of all) {
  const id = typeof x === 'string' ? x.split('*')[0] : x.base;
  if (!HR.ITEMS[id]) gone.push('no item ' + id);
  for (const tr of x.traits || []) if (!HR.TRAITS[tr.id] || HR.TRAITS[tr.id].slot !== HR.ITEMS[id].slot) gone.push('Trait ' + tr.id + ' does not go on ' + id);
  if (x.signature && !HR.SIGNATURES[x.signature]) gone.push('no Signature ' + x.signature);
  const dir = ['pixel/items', 'hearthfire/armour', 'hearthfire/weapons', 'hearthfire/items', 'hearthfire/food'].find((d) => fs.existsSync(path.join(repo, 'assets/icons-bundle', d, id + '.png')));
  if (!dir) gone.push('no picture ' + id); else put('i/' + id, path.join(repo, 'assets/icons-bundle', dir, id + '.png'));
}
for (const id of Object.keys(HR.IMBUE_RULES)) put('i/imbue_' + id, path.join(repo, 'assets/icons-bundle/pixel/items/imbue_' + id + '.png')); // the Imbue view lists every one
if (gone.length) { console.error(gone.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(out, 'pack.js'), 'window.PACK=' + JSON.stringify(pack) + ';\nwindow.HK_META=' + JSON.stringify(meta) + ';');
fs.writeFileSync(path.join(out, 'kit.js'), kit.replace('i.src=src}', 'i.src=(window.PACK||{})[src]||src}'));
fs.writeFileSync(path.join(out, 'kit.css'), css.replace(/url\((\.\.\/)+assets\/fonts\/([\w.-]+)\)/g, (_, __, f) => 'url(data:font/woff2;base64,' + fs.readFileSync(path.join(repo, 'assets/fonts', f)).toString('base64') + ')'));
for (const f of ['index.html', 'page.css', 'data.js', 'state.js', 'app.js']) fs.copyFileSync(path.join(here, f), path.join(out, f));
console.log(Object.keys(pack).length, 'pictures,', (fs.readdirSync(out).reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0) / 1e6).toFixed(1), 'MB');
