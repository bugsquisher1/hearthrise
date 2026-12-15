// skin-masks.mjs <skin>: pickable colour areas by script, written as the game's region masks next to the clean frames
// (<dir>/<version>/mask/<clip>/<facing>/<i>.png): ARMOR = body key (green), CLOTH = legs key (blue), HAIR/WINGS/CREST = head key
// (red), WEAPON = WEAPON_KEY (magenta, never dyed); glow is not masked (the scripted effect owns its tint). Rules per skin below.
// Weapon by position where it shares the armour colours: the largest glow cluster (hammer head) grown 3 px over armour colours.
// Frames: fixes-fin.json (the finished, baked frames) when the skin has one. Hair (valkyrie) = MASK_COLOURS[3]; it also holds the
// red wing shadows, so a hair pick retints them (by design). Bleed check per clip frame: the weapon area is missing (no glow cluster), or its pixel count is off the clip median by >50%.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
import { MASK_COLOURS, WEAPON_KEY } from '../../../src/data/outfits.js';
export const hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, M ? d / M : 0, M]; };
const glow = ([h, s, v]) => h > 8 && h < 40 && s > 0.6 && v > 0.75;
export const RULES = {
  andy_paladin: { dir: 'founder-club/andy/full', vers: ['sword', 'twohand'], weaponByGlow: true,
    px: ([h, s, v]) => (glow([h, s, v]) ? 'glow' : s < 0.2 && v > 0.6 && ((h > 120 && h < 220) || s < 0.06) ? 'legs' : h >= 25 && h <= 58 && s > 0.35 && v > 0.3 ? 'body' : null) },
  jamal_valkyrie: { dir: 'friend-valkyrie/final', vers: ['sword', 'spear', 'twohand'],
    px: ([h, s, v]) => ((h < 18 || h > 340) && s > 0.45 && v > 0.25 && v < 0.85 ? 'hair' : h >= 190 && h <= 235 && s > 0.25 && v > 0.3 ? 'legs' : v > 0.5 && (s < 0.06 || (s < 0.2 && h > 150 && h < 250)) ? 'head' : h >= 25 && h <= 60 && s > 0.12 && v > 0.45 ? 'body' : s < 0.15 && v > 0.15 && v < 0.5 ? 'weapon' : null) },
};
const KEY = { head: MASK_COLOURS[0], body: MASK_COLOURS[1], legs: MASK_COLOURS[2], hair: MASK_COLOURS[3], weapon: WEAPON_KEY };
export function classify(skin, im) { const R = RULES[skin], W = im.width, cls = new Array(W * im.height).fill(null);
  for (let i = 0; i < cls.length; i++) { const p = im.data.subarray(i * 4, i * 4 + 4); if (p[3]) cls[i] = R.px(hsv(p[0], p[1], p[2])); }
  let weaponN = null; if (R.weaponByGlow) { const G = []; cls.forEach((c, i) => { if (c === 'glow') G.push(i); }); const seen = new Set(); let best = [];
    for (const g of G) { if (seen.has(g)) continue; const comp = [], st = [g]; seen.add(g); while (st.length) { const a = st.pop(); comp.push(a); for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const b = a + d; if (cls[b] === 'glow' && !seen.has(b)) { seen.add(b); st.push(b); } } } if (comp.length > best.length) best = comp; }
    weaponN = 0; if (best.length >= 3) { let front = new Set(best); for (let r = 0; r < 3; r++) { const nx = new Set(front); for (const a of front) for (const d of [1, -1, W, -W]) if (cls[a + d] === 'body' || cls[a + d] === 'glow') nx.add(a + d); front = nx; } for (const a of front) { if (cls[a] === 'body') { cls[a] = 'weapon'; weaponN++; } } weaponN += best.length; } }
  else weaponN = cls.filter((c) => c === 'weapon').length; return { cls, weaponN }; }
export function maskOf(im, cls) { const o = { width: im.width, height: im.height, data: new Uint8Array(im.data.length) }; cls.forEach((c, i) => { if (c && KEY[c]) { o.data.set(KEY[c], i * 4); o.data[i * 4 + 3] = 255; } }); return o; }
if ((process.argv[1] || '').endsWith('skin-masks.mjs')) { const skin = process.argv[2], R = RULES[skin], rep = {};
  for (const v of R.vers) { let frames = 0, bleed = 0; const per = {}; const base = `${R.dir}/clean/${v}`; if (!existsSync(base)) continue;
    const FIN = existsSync(`${R.dir}/fixes-fin.json`) ? JSON.parse(readFileSync(`${R.dir}/fixes-fin.json`, 'utf8')) : {};
    for (const c of readdirSync(base)) { if (!/^(idle|walk|attack|hit|death)$/.test(c)) continue; for (const d of readdirSync(`${base}/${c}`)) { const sd = FIN[`${v}/${c}/${d}`] ? `${R.dir}/clean/${FIN[`${v}/${c}/${d}`]}` : `${base}/${c}/${d}`; const fs = readdirSync(sd).filter((f) => f.endsWith('.png')); const ns = [];
      const out = `${R.dir}/${v}/mask/${c}/${d}`; mkdirSync(out, { recursive: true });
      for (const f of fs) { const im = decodePNG(readFileSync(`${sd}/${f}`)); const { cls, weaponN } = classify(skin, im); const wk = `${sd}/wkey/${parseInt(f)}.bin`; if (existsSync(wk)) { const k = readFileSync(wk); for (let i = 0; i < k.length; i++) if (k[i]) cls[i] = k[i] === 2 ? 'hair' : 'weapon'; } writeFileSync(`${out}/${f}`, encodePNG(maskOf(im, cls))); ns.push(weaponN); }
      const med = ns.slice().sort((a, b) => a - b)[ns.length >> 1]; const b = ns.filter((n) => n === 0 || Math.abs(n - med) > med * 0.5).length; frames += ns.length; bleed += b; if (['idle', 'walk', 'attack'].includes(c)) per[c] = (per[c] || 0) + b; } }
    rep[v] = { frames, bleed, ...per }; }
  console.log(skin, JSON.stringify(rep)); }
