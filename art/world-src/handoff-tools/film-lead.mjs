// real hunt on the new interface: a pack fight (A), then the leader's fight (B), each its own clip
import { openStress } from '/tmp/stress-iron.mjs';
import { mkdirSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [g, depth, leader, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const t0 = Date.now(), log = (m) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's ' + m);
const s = await openStress({ ground: g, depth: +depth });
const p = await s.watch('1920x1080');
log('ui ' + (await p.page.evaluate(() => document.documentElement.getAttribute('data-ui'))));
const got = await s.film(p, 30, out + '/' + g + '-pack');
log('pack ' + JSON.stringify(got));
const dir = out + '/' + g + '-ring'; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
let shots = [], n = 0, keep = false;
const cdp = await p.page.context().newCDPSession(p.page);
cdp.on('Page.screencastFrame', (f) => {
  const file = dir + '/' + String(n++).padStart(6, '0') + '.jpg';
  writeFileSync(file, Buffer.from(f.data, 'base64')); shots.push([file, f.metadata.timestamp]);
  while (!keep && shots.length && f.metadata.timestamp - shots[0][1] > 9) unlinkSync(shots.shift()[0]);
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
const re = new RegExp(leader, 'i'); let seen = false;
for (let i = 0; i < 1000 && !seen; i++) {
  await p.page.waitForTimeout(500);
  const t = await p.text(); seen = re.test(t);
  if (i % 60 === 0) log('waiting, target ' + ((/\n([^\n]+)\n+Level \d+\n/.exec(t) || [])[1] || '?'));
}
keep = true; log('leader seen ' + seen);
await p.page.waitForTimeout(38000);
await cdp.send('Page.stopScreencast');
const list = shots.map(([f, at], i) => "file '" + f + "'\nduration " + (i + 1 < shots.length ? shots[i + 1][1] - at : 0.05).toFixed(4)).join('\n');
writeFileSync(dir + '/list.txt', 'ffconcat version 1.0\n' + list + '\n');
await s.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', dir + '/list.txt', '-vf', 'fps=30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out + '/' + g + '-leader.mp4']);
rmSync(dir, { recursive: true, force: true });
log('done errors ' + p.errors.length + ' ' + p.errors.slice(0, 2).join('|')); process.exit(0);
