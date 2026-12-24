#!/usr/bin/env node
// Draws the Discord server's pictures from the game's own art into tools/discord/art: the moving welcome picture and server icon,
// the invite background and the moving emojis. Whole-pixel sizes only. Still emojis are the game's icons, enlarged here too.
//
//   python3 -m http.server 8099     from the repo root, then
//   node tools/discord/make-art.mjs http://localhost:8099
//
// Needs Playwright's Chromium and ffmpeg.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMOJI } from './layout.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'art'), url = process.argv[2], tmp = path.join(os.tmpdir(), 'discord-art');
const { chromium } = createRequire('/')('playwright');
mkdirSync(path.join(OUT, 'emoji'), { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1366, height: 768 } });
const bytes = (u) => Buffer.from(u.split(',')[1], 'base64');

function gif(frames, ms, file, { clear = false, scale = 1 } = {}) {
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
  frames.forEach((u, i) => writeFileSync(path.join(tmp, `${String(i).padStart(3, '0')}.png`), bytes(u)));
  const pal = clear ? 'palettegen=reserve_transparent=1:stats_mode=full' : 'palettegen=stats_mode=full';
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(1000 / ms), '-i', path.join(tmp, '%03d.png'),
    '-vf', `scale=iw*${scale}:ih*${scale}:flags=neighbor,split[a][b];[a]${pal}[p];[b][p]paletteuse=dither=none${clear ? ':alpha_threshold=128' : ':diff_mode=rectangle'}`,
    ...(clear ? ['-gifflags', '-offsetting'] : []), '-loop', '0', file], { encoding: 'utf8' });
  if (r.status) throw new Error(r.stderr);
  console.log(`${path.relative(OUT, file)}  ${Math.round(readFileSync(file).length / 1024)} KB  ${frames.length} frames`);
}

// The sign-in scene: the Great Hearth at night. Every moving part runs a whole number of rounds, so the loop has no seam.
await p.goto(`${url}/art/ui-concepts/2026-12-21/first-steps/index.html#still=1&rev=0`); await p.waitForFunction('window.READY');
const scene = await p.evaluate(() => {
  window.requestAnimationFrame = () => 0; Math.random = () => 0.99; SC.breeze = () => {}; SC.boost = 0; SC.burn = 0; SC.want = 1; SC.flag = true;
  const N = 32, w = document.getElementById('world');
  SC.figs = [['knight', 742, 722, ['#c23a2a', '#2b4a6a', '#2b4a6a', '#2f2723']], ['ranger', 777, 713], ['druid', 824, 713], ['sorcerer', 860, 722]]
    .map(([who, x, y, dyes], i) => SC.fig({ who, x, y, clip: 'idle:n', ph: [0, 1.3, 2.6, 0.7][i], dyes }));
  const bit = (i, k, m) => ((i * 2654435761 + k * 40503) >>> 7) % m;
  const embers = (i) => { SC.sparks = []; for (let k = 0; k < 14; k++) { const l = 120, a = Math.round((i / N) * l + bit(k, 1, l)) % l, v = 0.3 + bit(k, 2, 30) / 100; SC.sparks.push({ x: 785 + bit(k, 3, 32), y: 600 - a * v, v, s: bit(k, 4, 6), l, a }); } };
  const n0 = document.createElement('canvas'), [W, , mid] = wordmark(n0, 38, 1);
  const shoot = (i) => { embers(i); FLAG.f[Math.floor((i * 125) / 190) % 24] = cloth((i / N) * 24); SC.lit.at(-1); SC.draw(i * 125); };
  FLAG.X = 777;
  SC.view(480, 300, 1, 800, 445, 240, 0); FLAG.Y = 451;
  const banner = []; for (let i = 0; i < N; i++) { shoot(i); w.getContext('2d').drawImage(n0, Math.round(240 - mid), 13); banner.push(w.toDataURL()); }
  FLAG.Y = 360; SC.view(640, 360, 1, 800, 388, 320, 0); shoot(4); const splash = w.toDataURL();
  const h = document.createElement('canvas'), [hw] = wordmark(h, 38, 1, 'H'), icon = [];
  for (let i = 0; i < 24; i++) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 88; x.fillStyle = '#14151b'; x.fillRect(0, 0, 88, 88); x.drawImage(cloth(i), 14, 0); x.drawImage(h, 44 - Math.round(hw / 2), 11);
    for (let k = 0; k < 7; k++) { const q = ((i + bit(k, 5, 24)) % 24) / 24; x.fillStyle = q < 0.3 ? '#ffd994' : q < 0.65 ? '#f0a04a' : '#a8441c'; if (q < 0.95) x.fillRect(12 + bit(k, 6, 64) + Math.round(Math.sin(q * 9 + k) * 2), Math.round(86 - q * 60), 1, 1); }
    icon.push(c.toDataURL()); }
  return { banner, splash, icon, W };
});
gif(scene.banner, 125, path.join(OUT, 'welcome.gif'), { scale: 2 });
gif(scene.icon, 190, path.join(OUT, 'server-icon.gif'), { scale: 6 });
const big = (u, k) => p.evaluate(async ([s, z]) => { const im = new Image(); im.src = s; await im.decode(); const c = document.createElement('canvas'); c.width = im.width * z; c.height = im.height * z; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL(); }, [u, k]);
writeFileSync(path.join(OUT, 'invite-splash.png'), bytes(await big(scene.splash, 3)));

// Emojis. "icon" is one of the game's 32 px icons. "atlas" plays a creature or hero from the world's own sheets, in the directions named.
for (const [name, e] of Object.entries(EMOJI)) {
  const frames = await p.evaluate(async ([root, spec]) => {
    const load = async (s) => { const im = new Image(); im.src = s; await im.decode(); return im; };
    const sheet = async (set) => [await (await fetch(`${root}/assets/world/atlas-${set}.json`)).json(), await load(`${root}/assets/world/atlas-${set}.png`)];
    const steps = (a, dir) => a.dirs[dir].flatMap(([x, y, n = 1, dx = 0, dy = 0]) => Array.from({ length: n }, (_, i) => [x + i * dx, y + i * dy]));
    const pics = []; let S = 64;
    const blank = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
    if (spec.icon) { const c = blank(32); c.getContext('2d').drawImage(await load(`${root}/assets/icons-bundle/pixel/${spec.icon}.png`), 0, 0); pics.push(c); } else if (spec.atlas) {
      const [j, im] = await sheet(spec.atlas), sp = j.sprites[spec.sprite], [w, h] = sp.frame; S = Math.max(w, h);
      for (const dir of (spec.dirs || 's').split(' ')) for (const [x, y] of steps(sp.anims[spec.clip || 'idle'], dir).slice(0, spec.each)) { const c = blank(S); c.getContext('2d').drawImage(im, x, y, w, h, (S - w) >> 1, S - h, w, h); pics.push(c); }
    }
    if (spec.fx) { // an effect played over the picture
      const [j, im] = await sheet('vfx'), f = j.sprites[spec.fx], [w, h] = f.frame, still = pics.splice(0), run = steps(f.anims.play, 's'), n = run.length;
      const at = spec.at || [0.5, 0.5];
      for (let i = 0; i < n + (spec.rest || 0); i++) { const base = still[i % still.length], c = blank(base.width), x = c.getContext('2d'); x.drawImage(base, 0, 0); if (i < n) x.drawImage(im, run[i][0], run[i][1], w, h, Math.round(c.width * at[0] - w / 2), Math.round(c.height * at[1] - h / 2), w, h); pics.push(c); }
    }
    // crop to what is drawn in any frame, then the largest whole size that fits 128
    let l = 1e3, t = 1e3, r = -1, bo = -1;
    for (const c of pics) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) { const q = i >> 2, x = q % c.width, y = (q / c.width) | 0; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); bo = Math.max(bo, y); } }
    const w = r - l + 1, h = bo - t + 1, k = Math.max(1, Math.floor(128 / Math.max(w, h))), side = Math.ceil(Math.max(w, h) * k);
    return pics.map((c) => { const o = blank(side), x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, l, t, w, h, (side - w * k) >> 1, (side - h * k) >> 1, w * k, h * k);
      const D = x.getImageData(0, 0, side, side); if (pics.length > 1) for (let i = 3; i < D.data.length; i += 4) D.data[i] = D.data[i] > 100 ? 255 : 0; x.putImageData(D, 0, 0); return o.toDataURL(); });
  }, [url, e]).catch((x) => { throw new Error(`${name}: ${x.message}`); });
  if (frames.length === 1) writeFileSync(path.join(OUT, 'emoji', `${name}.png`), bytes(frames[0]));
  else gif(frames, e.ms || 120, path.join(OUT, 'emoji', `${name}.gif`), { clear: true });
}
await b.close();
