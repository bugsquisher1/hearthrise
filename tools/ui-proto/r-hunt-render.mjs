// Renders the R-hunt, R-report and R-rules states at 1920x1080 and 2560x1440 into docs/design/ui-overhaul/shots/.
// node tools/ui-proto/r-hunt-render.mjs [filter]
import { chromium } from '/home/user/hearthrise/node_modules/playwright/index.mjs';
const DIR = '/home/user/hearthrise/docs/design/ui-overhaul/';
const JOBS = [
  ['R-hunt', ['early', 'orders', 'advanced', 'bar2', 'multi', 'low', 'fellback']],
  ['R-report', ['early', 'advanced', 'bar', 'supplies', 'taken', 'dealt', 'training']],
  ['R-rules', ['early', 'advanced']],
];
const f = process.argv[2] || '';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--allow-file-access-from-files'] });
for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  for (const [file, states] of JOBS) for (const st of states) {
    const name = `${file}-${st}-${w}`;
    if (f && !name.includes(f)) continue;
    await pg.goto(`file://${DIR}${file}.html?state=${st}`); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(250);
    await pg.screenshot({ path: `${DIR}shots/${name}.png` }); console.log(name);
  }
  await pg.close();
}
await b.close();
