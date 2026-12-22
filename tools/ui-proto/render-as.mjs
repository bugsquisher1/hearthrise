import { chromium } from '/home/user/hearthrise/node_modules/playwright/index.mjs';
// node render-as.mjs <abs.html> <w> <h> <outname>
const [path,w,h,name]=process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--allow-file-access-from-files'] });
const pg = await b.newPage({ viewport: { width: +w, height: +h } });
await pg.goto('file://' + path); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
const out = path.replace(/[^/]+\.html$/, 'shots/'+name+'.png'); await pg.screenshot({ path: out }); console.log(out); await b.close();
