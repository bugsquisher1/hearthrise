// Render R-party / R-return / R-map states at 1920x1080 and 2560x1440. node r_pm_render.mjs [prefix...]
import { chromium } from '/home/user/hearthrise/node_modules/playwright/index.mjs';
import { readdirSync } from 'node:fs';
const DIR = '/home/user/hearthrise/docs/design/ui-overhaul/';
const want = process.argv.slice(2);
const files = readdirSync(DIR).filter((f) => /^R-(party|return|map)-[a-z]+\.html$/.test(f)).filter((f) => !want.length || want.some((w) => f.startsWith(w)));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--allow-file-access-from-files'] });
for (const f of files) for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  await pg.goto('file://' + DIR + f); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(250);
  const out = DIR + 'shots/' + f.replace('.html', '') + '-' + w + '.png';
  await pg.screenshot({ path: out }); console.log(out); await pg.close();
}
await b.close();
