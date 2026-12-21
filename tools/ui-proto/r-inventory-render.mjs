// Renders R-inventory, R-character and R-heroes states at 1920x1080 and 2560x1440.
// node tools/ui-proto/r-inventory-render.mjs [screen] [state] [width]
// Writes docs/design/ui-overhaul/shots/R-<screen>-<state>-<width>.png
import { chromium } from '/home/user/hearthrise/node_modules/playwright/index.mjs';
const DIR = '/home/user/hearthrise/docs/design/ui-overhaul/';
const ALL = {
  inventory: ['early', 'advanced', 'full', 'hunt', 'storage', 'lootplan', 'search'],
  character: ['early', 'advanced', 'traits', 'deaths'],
  heroes: ['early', 'advanced', 'unopened'],
};
const [only, onlyState, onlyW] = process.argv.slice(2);
const sizes = [[1920, 1080], [2560, 1440]].filter(([w]) => !onlyW || String(w) === onlyW);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--allow-file-access-from-files'] });
for (const [screen, states] of Object.entries(ALL)) {
  if (only && only !== screen) continue;
  for (const state of states) {
    if (onlyState && onlyState !== state) continue;
    for (const [w, h] of sizes) {
      const pg = await b.newPage({ viewport: { width: w, height: h } });
      const errs = [];
      pg.on('pageerror', (e) => errs.push(e.message));
      await pg.goto('file://' + DIR + 'R-' + screen + '.html?state=' + state);
      await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(250);
      const out = DIR + 'shots/R-' + screen + '-' + state + '-' + w + '.png';
      await pg.screenshot({ path: out });
      console.log(out, errs.length ? 'ERRORS ' + errs.join(' | ') : '');
      await pg.close();
    }
  }
}
await b.close();
