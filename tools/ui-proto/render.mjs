import { chromium } from '/home/user/hearthrise/node_modules/playwright/index.mjs';
const files = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--allow-file-access-from-files'] });
for (const f of files) {
  const [path, w, h] = f.split(':');
  const pg = await b.newPage({ viewport: { width: +w || 1440, height: +h || 900 } });
  await pg.goto('file://' + path);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(300);
  const out = path.replace(/\.html$/, '.png').replace('/ui-overhaul/', '/ui-overhaul/shots/');
  await pg.screenshot({ path: out, fullPage: true });
  console.log(out);
  await pg.close();
}
await b.close();
