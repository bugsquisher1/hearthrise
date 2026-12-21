// Renders every shell-pass page and state at 1920x1080 and 2560x1440 into docs/design/ui-overhaul/shots/.
// node tools/ui-proto/shell-render.mjs [filter...]   (a filter matches the shot name, e.g. R-party or -2560)
import { chromium } from '/home/user/hearthrise/node_modules/playwright/index.mjs';
const DIR = '/home/user/hearthrise/docs/design/ui-overhaul/';
const Q = (file, states) => states.map((s) => [file, s ? 'state=' + s : '', file.replace('.html', '') + (s ? '-' + s : '')]);
const ONE = (file) => [[file, '', file.replace('.html', '')]];
const JOBS = [
  ...Q('SHELL.html', ['hunt', 'town', 'rail', 'none', 'pair', 'settings']),
  ...ONE('MATERIALS.html'),
  ...Q('R-hunt.html', ['early', 'orders', 'advanced', 'bar2', 'multi', 'low', 'fellback', 'ranger']),
  ...Q('R-report.html', ['early', 'advanced', 'bar', 'supplies', 'taken', 'dealt', 'training']),
  ...Q('R-rules.html', ['early', 'advanced', 'ammo']),
  ...Q('R-inventory.html', ['early', 'advanced', 'full', 'hunt', 'storage', 'lootplan', 'search', 'upgrades', 'slot', 'ammo', 'cache', 'menu']),
  ...Q('R-character.html', ['early', 'advanced', 'traits', 'deaths']),
  ...Q('R-heroes.html', ['early', 'advanced', 'unopened']),
  ...Q('R-work.html', ['early', 'advanced', 'short', 'trades', 'hover']),
  ...Q('R-market.html', ['browse', 'sell', 'mine', 'wanted']),
  ...Q('R-bestiary.html', ['early', 'unslain', 'advanced', 'formulas']),
  ...['party-early', 'party-advanced', 'party-supply', 'return-early', 'return-advanced', 'return-proposal', 'return-quiet',
    'map-early', 'map-advanced', 'map-locked', 'roads-early', 'roads-advanced', 'roads-taken', 'roads-brannoc'].flatMap((n) => ONE('R-' + n + '.html')),
];
const want = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--allow-file-access-from-files'] });
const work = [];
for (const [w, h] of [[1920, 1080], [2560, 1440]]) for (const [file, q, base] of JOBS) {
  const name = base + '-' + w;
  if (want.length && !want.some((f) => name.includes(f))) continue;
  work.push([file, q, name, w, h]);
}
async function one([file, q, name, w, h]) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  pg.on('requestfailed', (r) => errs.push('failed ' + r.url().replace(/^.*\//, '')));
  await pg.goto('file://' + DIR + file + (q ? '?' + q : ''));
  await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
  await pg.screenshot({ path: DIR + 'shots/' + name + '.png' });
  console.log(name, errs.length ? 'ERR ' + errs.join(' | ') : '');
  await pg.close();
}
const N = 6;
for (let i = 0; i < work.length; i += N) await Promise.all(work.slice(i, i + N).map(one));
await b.close();
