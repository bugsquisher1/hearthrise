#!/usr/bin/env node
// tools/lib/discord-letters.mjs — THE LETTERS ON THE DISCORD BOT'S PICTURES: the game's own two fonts, drawn once by a browser into services/discord-bot/letters.json.
//
//   node tools/lib/discord-letters.mjs        write it again (only when a face, a size or the letters below change)
//
// The bot runs where no font can be loaded, so each letter is kept as its shape in 16 grays with its width and the pairs that sit closer (kerning).
// mutant-anchors: none — an art tool; tests/discord-bot.mjs plays what it wrote
import { deflateSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FACES = { title: ['cinzel', 700, 36], head: ['cinzel', 700, 25], lead: ['alegreya-sans', 700, 25], text: ['alegreya-sans', 500, 21] };
const LETTERS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '·…’–×' + 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝßàáâãäåæçèéêëìíîïñòóôõöøùúûüýÿ' + 'ĄĆĘŁŃŚŹŻąćęłńśźż';

async function main() {
  const { chromium } = await import('playwright'), browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), page = await browser.newPage();
  const out = {}, parts = [];
  for (const [face, [font, weight, size]] of Object.entries(FACES)) {
    const src = ['latin', 'latin-ext'].map((set) => readFileSync(join(ROOT, 'assets', 'fonts', `${font}-${set}-${weight}-normal.woff2`)).toString('base64'));
    const drawn = await page.evaluate(async ({ src, size, letters }) => {
      const names = src.map((_, i) => `F${i}-${size}-${src[0].length}`);
      for (const [i, b] of src.entries()) document.fonts.add(await new FontFace(names[i], `url(data:font/woff2;base64,${b})`).load());
      const g = Object.assign(document.createElement('canvas'), { width: size * 4, height: size * 3 }).getContext('2d', { willReadFrequently: true });
      g.font = `${size}px ${names.map((n) => `"${n}"`).join(', ')}`; g.fillStyle = '#fff';
      const wide = (s) => g.measureText(s).width, glyphs = [], kern = {}, dots = [];
      for (const ch of letters) {
        g.clearRect(0, 0, size * 4, size * 3); g.fillText(ch, size, size * 2);
        const { data, width, height } = g.getImageData(0, 0, size * 4, size * 3);
        let x0 = width, y0 = height, x1 = 0, y1 = 0;
        for (let i = 0; i < width * height; i++) if (data[i * 4 + 3] > 7) { const x = i % width, y = (i / width) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
        const w = Math.max(0, x1 - x0), h = Math.max(0, y1 - y0);
        glyphs.push([ch, +wide(ch).toFixed(2), w, h, w ? x0 - size : 0, h ? y0 - size * 2 : 0]);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) dots.push(Math.round(data[(y * width + x) * 4 + 3] / 17));
      }
      const pairs = letters.slice(0, 95).replace(/[^A-Za-z.,' ]/g, '');
      for (const a of pairs) for (const b of pairs) { const k = wide(a + b) - wide(a) - wide(b); if (Math.abs(k) >= 0.3) kern[a + b] = +k.toFixed(1); }
      return { glyphs, kern, dots };
    }, { src, size, letters: LETTERS });
    out[face] = { size, glyphs: drawn.glyphs, kern: drawn.kern };
    if (drawn.dots.length % 2) drawn.dots.push(0);
    parts.push(Buffer.from(Array.from({ length: drawn.dots.length / 2 }, (_, i) => (drawn.dots[i * 2] << 4) | drawn.dots[i * 2 + 1])));
    out[face].bytes = drawn.dots.length / 2;
  }
  await browser.close();
  writeFileSync(join(ROOT, 'services', 'discord-bot', 'letters.json'), JSON.stringify({ faces: out, data: deflateSync(Buffer.concat(parts), { level: 9 }).toString('base64') }) + '\n');
}
if (isMain(import.meta.url)) await main();
