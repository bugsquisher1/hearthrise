// ════════════════════════════════════════════════════════════════════════
// services/discord-bot/picture.js — THE BOT'S PICTURES: a hero's card, and the strip under a moment in the feed.
//
// Drawn here from the game's own art, dot by dot at a whole scale: the outfit a hero wears in its own colors (src/world/hero-dye.js recolors it as the
// town does), the bosses, the item icons, the square by the Hearth. The art is cut from the shipped sheets when the bot is deployed
// (tools/lib/discord-art.mjs), the letters from the game's fonts (letters.json). Nothing is fetched: no address in here, and no picture a player can send.
// Every answer is PNG bytes, or null when the art to draw it is missing, and the message goes out in words alone.
// ════════════════════════════════════════════════════════════════════════
import { MASK_COLOURS, BASE_REGIONS, lookColors } from '../../src/data/outfits.js';
import { outfitSprite } from '../../src/data/hunt-outfits.js';
import { recolourPixels } from '../../src/world/hero-dye.js';
import letters from './letters.json' with { type: 'json' };

const PX = 3;   // one art dot, on every scene
/* src/styles/tokens.css: the kit's ink, bronze and ground, and the rarities */
const INK = '#e6dcbc', TITLE = '#ead9ad', LABEL = '#a89f8d', BRONZE = '#8f7445', GROUND = '#16181a', GROOVE = '#24272c', DEEP = '#0b0c0d';
const RARITY = { uncommon: '#73944c', rare: '#4fa8e8', very_rare: '#9b72d0', signature: '#e8c547' };
const SLOTS = ['weapon', 'shield', 'helmet', 'body', 'gloves', 'pants', 'boots', 'cape', 'necklace', 'earrings', 'ring1', 'ring2', 'belt', 'ammo'];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const pipe = async (bytes, through) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());
const unpack = (b64) => pipe(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), new DecompressionStream('deflate'));

/* the art, opened once a worker: key -> [width, height, colors, where its bytes start] */
const opened = new WeakMap();
function open(art) {
  if (!opened.has(art)) opened.set(art, unpack(art.data).then((bytes) => {
    const at = new Map(); let n = 0;
    for (const [key, [w, h, colors]] of Object.entries(art.index)) { at.set(key, [w, h, colors, n]); n += colors * 3 + w * h; }
    return { bytes, at, dyes: art.dyes };
  }));
  return opened.get(art);
}
/** One piece of art as RGBA, or null. */
function piece(pack, key) {
  const row = pack.at.get(key);
  if (!row) return null;
  const [w, h, colors, at] = row, data = new Uint8ClampedArray(w * h * 4), dots = at + colors * 3;
  for (let i = 0; i < w * h; i++) {
    const c = pack.bytes[dots + i];
    if (c) data.set([pack.bytes[at + c * 3 - 3], pack.bytes[at + c * 3 - 2], pack.bytes[at + c * 3 - 1], 255], i * 4);
  }
  return { w, h, data };
}
/** A hero as the town draws it: `look` is { outfit, role, weapon, colors } as the server holds it. */
function figure(pack, look) {
  const id = outfitSprite(look && look.outfit, look && look.role, look && look.weapon), hero = piece(pack, 'hero:' + id), mask = hero && piece(pack, 'mask:' + id);
  const colors = lookColors((look && look.outfit) || id, look && look.colors);
  if (mask && colors) recolourPixels(hero.data, mask.data, BASE_REGIONS.slice(0, MASK_COLOURS.length).map((r) => pack.dyes[colors[r]] || null));
  return hero;
}

function sheet(w, h, ground) {
  const data = new Uint8Array(w * h * 3), s = { w, h, data };
  box(s, 0, 0, w, h, ground);
  return s;
}
function box(s, x, y, w, h, hex) {
  const [r, g, b] = rgb(hex);
  for (let j = Math.max(0, y); j < Math.min(s.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(s.w, x + w); i++) { const p = (j * s.w + i) * 3; s.data[p] = r; s.data[p + 1] = g; s.data[p + 2] = b; }
}
const frame = (s, x, y, w, h, hex) => { box(s, x, y, w, 1, hex); box(s, x, y + h - 1, w, 1, hex); box(s, x, y, 1, h, hex); box(s, x + w - 1, y, 1, h, hex); };
/* `cut`: [x, y, w, h] of the art; `dim`: how much of its light is kept */
function put(s, img, x, y, scale, cut, dim = 1) {
  const [cx, cy, cw, ch] = cut || [0, 0, img.w, img.h];
  for (let j = 0; j < ch * scale; j++) for (let i = 0; i < cw * scale; i++) {
    const X = x + i, Y = y + j;
    if (X < 0 || Y < 0 || X >= s.w || Y >= s.h) continue;
    const from = ((cy + Math.floor(j / scale)) * img.w + cx + Math.floor(i / scale)) * 4;
    if (!img.data[from + 3]) continue;
    const to = (Y * s.w + X) * 3;
    for (let k = 0; k < 3; k++) s.data[to + k] = img.data[from + k] * dim;
  }
}
function shade(s, cx, cy, rx, ry) {   // the flat shadow the game sets under a unit, in art dots
  for (let j = -ry; j <= ry; j++) { const half = Math.floor(rx * Math.sqrt(1 - (j * j) / (ry * ry + 1)));
    for (let Y = cy + j * PX; Y < cy + j * PX + PX; Y++) for (let X = cx - half * PX; X < cx + half * PX; X++) { if (X < 0 || Y < 0 || X >= s.w || Y >= s.h) continue; const p = (Y * s.w + X) * 3; for (let k = 0; k < 3; k++) s.data[p + k] *= 0.55; } }
}
const HERO_X = 34;   // the column of a hero's frame its body stands on: hats, wings and blades reach to either side of it
const stand = (s, img, cx, feet, low, mid = Math.floor(img.w / 2)) => { shade(s, cx, feet - PX, 13, 3); put(s, img, cx - mid * PX, feet - (img.h - low) * PX, PX); };
/** How far a hero's art reaches left and right of its body, in the picture's px. */
function reach(img) {
  let l = img.w, r = 0;
  for (let i = 0; i < img.w * img.h; i++) if (img.data[i * 4 + 3]) { l = Math.min(l, i % img.w); r = Math.max(r, i % img.w + 1); }
  return [(HERO_X - l) * PX, (r - HERO_X) * PX];
}
/** Where each hero of a strip stands between `from` and `to`: 34 dots apart, closer where a blade at either end would leave the picture. */
function places(heroes, from, to) {
  const half = (heroes.length - 1) * 51, mid = (from + to) / 2;
  const first = Math.max(mid - half, from + reach(heroes[0])[0]), last = Math.min(mid + half, to - reach(heroes[heroes.length - 1])[1]);
  return heroes.map((_, i) => Math.round(heroes.length > 1 ? first + ((last - first) * i) / (heroes.length - 1) : mid));
}

/* the letters, opened once: every glyph's grays are packed two to a byte in the order of its face's list */
let faces = null;
async function openLetters() {
  if (faces) return faces;
  const bytes = await unpack(letters.data), out = {};
  let at = 0;
  for (const [name, f] of Object.entries(letters.faces)) {
    let n = at * 2;
    const glyphs = {};
    for (const [ch, ...g] of f.glyphs) { glyphs[ch] = [...g, n]; n += g[1] * g[2]; }
    out[name] = { ...f, glyphs, gray: (i) => (i & 1 ? bytes[i >> 1] & 15 : bytes[i >> 1] >> 4) };
    at += f.bytes;
  }
  return (faces = out);
}
const glyph = (f, ch) => f.glyphs[ch] || f.glyphs[ch.normalize('NFD')[0]] || f.glyphs['?'];
function wide(f, text) { let w = 0; const all = [...text]; all.forEach((ch, i) => { w += glyph(f, ch)[0] + (f.kern[ch + all[i + 1]] || 0); }); return w; }
/** Writes `text` with its baseline at y, cut to `max` with an ellipsis; answers where it ends. */
function write(s, f, text, x, y, hex, max = s.w - x) {
  let all = [...text];
  while (all.length > 1 && wide(f, all.join('')) > max) all = [...all.slice(0, all[all.length - 1] === '…' ? -2 : -1), '…'];
  const ink = rgb(hex);
  let pen = x;
  all.forEach((ch, n) => {
    const [adv, w, h, left, top, from] = glyph(f, ch), X = Math.round(pen) + left;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = f.gray(from + j * w + i) / 15, px = X + i, py = y + top + j;
      if (!a || px < 0 || py < 0 || px >= s.w || py >= s.h) continue;
      const p = (py * s.w + px) * 3;
      for (let k = 0; k < 3; k++) s.data[p + k] = Math.round(s.data[p + k] * (1 - a) + ink[k] * a);
    }
    pen += adv + (f.kern[ch + all[n + 1]] || 0);
  });
  return pen;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function chunk(type, body) {
  const out = new Uint8Array(body.length + 12), view = new DataView(out.buffer);
  view.setUint32(0, body.length); out.set([...type].map((c) => c.charCodeAt(0)), 4); out.set(body, 8);
  let c = 0xffffffff;
  for (let i = 4; i < body.length + 8; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  view.setUint32(body.length + 8, (c ^ 0xffffffff) >>> 0);
  return out;
}
async function png(s) {
  const raw = new Uint8Array(s.h * (s.w * 3 + 1)), head = new Uint8Array(13), view = new DataView(head.buffer);
  for (let y = 0; y < s.h; y++) raw.set(s.data.subarray(y * s.w * 3, (y + 1) * s.w * 3), y * (s.w * 3 + 1) + 1);
  view.setUint32(0, s.w); view.setUint32(4, s.h); head.set([8, 2, 0, 0, 0], 8);
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head), chunk('IDAT', await pipe(raw, new CompressionStream('deflate'))), chunk('IEND', new Uint8Array())];
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/**
 * A hero's card. `h`: { name, line, look, skills: [[label, value]], gear: [{ slot, item, rarity }], best }, every word already the game's.
 * @returns {Promise<Uint8Array|null>}
 */
export async function heroCard(art, h) {
  const pack = await open(art), f = await openLetters(), hero = figure(pack, h.look), hearth = piece(pack, 'hearth');
  if (!hero || !hearth) return null;
  const s = sheet(800, 360, GROUND), left = 292, right = 772;
  put(s, hearth, 0, 0, PX, [56, 0, 88, 120]);
  stand(s, hero, 44 * PX, 345, 2, HERO_X);
  box(s, 264, 0, 2, 360, BRONZE);
  write(s, f.title, h.name, left, 50, TITLE, right - left);
  write(s, f.text, h.line, left, 82, INK, right - left);
  box(s, left, 98, right - left, 1, BRONZE);
  h.skills.forEach(([label, value], i) => { const x = left + i * 122; write(s, f.text, label, x, 126, LABEL); write(s, f.lead, String(value), x, 153, INK); });
  const worn = new Map(h.gear.map((g) => [g.slot, g]));
  SLOTS.forEach((slot, i) => {
    const x = left + (i % 7) * 69, y = 172 + Math.floor(i / 7) * 69, g = worn.get(slot), icon = g && piece(pack, 'item:' + g.item);
    box(s, x, y, 66, 66, DEEP);
    if (icon) put(s, icon, x + 33 - icon.w, y + 33 - icon.h, 2);
    frame(s, x, y, 66, 66, (g && RARITY[g.rarity]) || GROOVE);
    if (g && RARITY[g.rarity]) frame(s, x + 1, y + 1, 64, 64, RARITY[g.rarity]);
  });
  if (h.best) write(s, f.text, h.best, write(s, f.text, 'Best hunt  ', left, 341, LABEL), 341, INK, right - left - 90);
  return png(s);
}

/**
 * The strip under a moment: up to four heroes in front of the Hearth, with what they found or beat beside them.
 * `m`: { looks: [look], item, boss, rarity, big: [number, label] }
 */
export async function momentStrip(art, m) {
  const pack = await open(art), f = await openLetters(), heroes = (m.looks || []).slice(0, 4).map((l) => figure(pack, l)).filter(Boolean), hearth = piece(pack, 'hearth');
  const boss = m.boss && piece(pack, 'boss:' + m.boss), icon = m.item && piece(pack, 'item:' + m.item);
  if ((!heroes.length && !boss) || !hearth) return null;
  const s = sheet(600, 216, GROUND), feet = 198;
  const alone = !heroes.length;
  put(s, hearth, 0, 0, PX, alone ? [0, 48, 200, 72] : [28, 48, 144, 72]);
  if (!alone) box(s, 432, 0, 2, 216, BRONZE);
  if (alone) stand(s, boss, 300, feet, 0);
  else places(heroes, 6, 426).forEach((x, i) => stand(s, heroes[i], x, feet, 2, HERO_X));
  const cx = 517;
  if (boss && heroes.length) { const k = Math.max(1, Math.min(PX, Math.floor(150 / boss.w), Math.floor(190 / boss.h))); put(s, boss, cx - Math.floor((boss.w * k) / 2), 108 - Math.floor((boss.h * k) / 2), k); }
  else if (icon) { box(s, cx - 60, 48, 120, 120, DEEP); frame(s, cx - 60, 48, 120, 120, RARITY[m.rarity] || GROOVE); frame(s, cx - 59, 49, 118, 118, RARITY[m.rarity] || GROOVE); put(s, icon, cx - Math.floor((icon.w * PX) / 2), 108 - Math.floor((icon.h * PX) / 2), PX); }
  else if (m.big) { const [n, label] = m.big; write(s, f.text, label, cx - Math.round(wide(f.text, label) / 2), 92, LABEL); write(s, f.title, String(n), cx - Math.round(wide(f.title, String(n)) / 2), 132, TITLE); }
  return png(s);
}
