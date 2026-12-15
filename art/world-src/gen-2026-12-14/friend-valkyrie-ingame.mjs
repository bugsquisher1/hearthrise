// friend-valkyrie-ingame.mjs (0 gens): Jamal's valkyrie as it looks in game. Backdrop = a 480x270 crop of the shipped Mosslight Glade
// painted ground (art/world/glade-floor) with shipped glade props; the shipped knight (heroes/outfit_knight, idle) and glade poacher +
// carrion crow stand on it for size. Shown at x2 (the desktop view), nearest-neighbour, no smoothing.
// jamal-valkyrie-ingame-x2.gif: the 3 versions walk a loop on 3 lanes (east, south-east, south, west, north) at the knight's walk rate
// (8 fps), skin fx on. jamal-valkyrie-ingame-fight-x2.gif: sword+shield idle, attack east, attack south, hit, beside the poacher.
// jamal-valkyrie-ingame-x1.png: one still of the 3 versions at true 1x.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs'; import { frames, blit } from './ward3-fx-lib.mjs';
import { encodeGIF } from './gif.mjs'; import { withSkinFx } from './skins5-fx.mjs';
const W = 'R:/the game/wt-art-gen-2026-12-14/art/world/', R = '../../review/gen-2026-12-14', D = 'friend-valkyrie/final', FIN = JSON.parse(readFileSync(`${D}/fixes-fin.json`, 'utf8'));
const VS = ['sword', 'spear', 'twohand'], SH = { south: 's', 'south-west': 'sw', west: 'w', 'north-west': 'nw', north: 'n', 'north-east': 'ne', east: 'e', 'south-east': 'se' };
const crop = (im, x, y, w, h) => { const o = { width: w, height: h, data: new Uint8Array(w * h * 4) }; for (let j = 0; j < h; j++) o.data.set(im.data.subarray(((y + j) * im.width + x) * 4, ((y + j) * im.width + x + w) * 4), j * w * 4); return o; };
const G = crop(decodePNG(readFileSync(W + 'glade-floor/mosslight_ground.png')), 200, 840, 480, 270);
// shipped unit sheets: rows = anims in order x their dirs in order, cells square-ish (width / most frames)
function unit(p) { const j = JSON.parse(readFileSync(W + p + '.json', 'utf8')), im = decodePNG(readFileSync(W + p + '.png')), rows = []; let mx = 0; for (const a of j.anims) for (const [d, n] of Object.entries(a.dirs)) { rows.push([a.name, d, n]); mx = Math.max(mx, n); }
  const cw = im.width / mx, ch = im.height / rows.length; return { anchor: j.anchor_px, hover: j.hover_px || 0, fps: Object.fromEntries(j.anims.map((a) => [a.name, a.fps])), get(a, d, t) { const r = rows.findIndex((q) => q[0] === a && q[1] === d), n = rows[r][2]; return crop(im, (t % n) * cw, r * ch, cw, ch); } }; }
const knight = unit('heroes/outfit_knight'), poacher = unit('glade/glade_poacher'), crow = unit('glade/carrion_crow');
const prop = (p) => { const j = JSON.parse(readFileSync(W + p + '.json', 'utf8')); return { im: decodePNG(readFileSync(W + p + '.png')), anchor: j.anchor_px }; };
const PROPS = [['glade/mg_moss_lantern', 300, 70], ['glade/mg_glow_mushrooms', 40, 250], ['glade/mg_fallen_cairn', 440, 250], ['glade/mg_carved_stump', 270, 252], ['glade/mg_herb_basket', 455, 80]].map(([p, x, y]) => ({ ...prop(p), x, y }));
const feet = (im) => { for (let y = im.height - 1; y >= 0; y--) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) return y; return im.height - 1; };
const vclip = (v, c, d) => frames(`${D}/clean/${FIN[`${v}/${c}/${d}`]}`);
function scene(actors) { const cv = { width: 480, height: 270, data: new Uint8Array(G.data) }; const all = [...PROPS.map((p) => ({ im: p.im, x: p.x - p.anchor[0], y: p.y - p.anchor[1], fy: p.y })), ...actors].sort((a, b) => a.fy - b.fy); for (const a of all) blit(cv, a.im, Math.round(a.x), Math.round(a.y)); return cv; }
const unitActor = (u, a, d, t, x, y) => ({ im: u.get(a, d, t), x: x - u.anchor[0], y: y - u.anchor[1] - u.hover, fy: y });
const valk = (v, c, d, t, x, y, g) => { const F = vclip(v, c, d), k = c === 'walk' || c === 'idle' ? t % F.length : Math.min(t, F.length - 1), im = withSkinFx('jamal_valkyrie', F[k], g, SH[d], { c, i: k, n: F.length }); return { im, x: x - (im.width >> 1), y: y - feet(F[0]), fy: y }; };
const bystanders = (t) => [unitActor(knight, 'idle', 'w', Math.floor(t * 5 / 8), 380, 150), unitActor(poacher, 'idle', 'w', Math.floor(t * 5 / 8), 430, 165), unitActor(crow, 'idle', 'w', Math.floor(t * 10 / 8), 420, 215)];
// walk loop: legs of [facing, dx, dy, steps]; 3 px a frame along each axis moved
const LEGS = [['east', 3, 0, 50], ['south-east', 3, 3, 7], ['south', 0, 3, 7], ['west', -3, 0, 57], ['north', 0, -3, 14]], path = [];
{ let x = 0, y = 0; for (const [d, dx, dy, n] of LEGS) for (let i = 0; i < n; i++) { path.push([d, x, y]); x += dx; y += dy; } }
const LANES = [[40, 50], [40, 128], [40, 206]], walkF = path.map(([d, x, y], t) => scene([...VS.map((v, i) => valk(v, 'walk', d, t, LANES[i][0] + x, LANES[i][1] + y, t)), ...bystanders(t)]));
writeFileSync(`${R}/jamal-valkyrie-ingame-x2.gif`, encodeGIF(walkF, 12, 2));
// x1 still: the three versions facing south-east on the ground, beside the knight
writeFileSync(`${R}/jamal-valkyrie-ingame-x1.png`, encodePNG(scene([...VS.map((v, i) => valk(v, 'idle', 'south', 0, 120 + i * 70, 140, 0)), ...bystanders(0)])));
// fight: sword+shield next to the poacher. idle 16, attack east 9, idle 6, attack south 9, idle 6, hit, idle 8; poacher idles (east-facing poacher on the right)
const fseq = []; const add = (c, d, n, poseD) => { for (let i = 0; i < n; i++) fseq.push([c, d, i]); };
add('idle', 'east', 16); add('attack', 'east', 10); add('idle', 'east', 6); add('attack', 'south', 10); add('idle', 'south', 6); add('hit', 'east', 8); add('idle', 'east', 8);
const fightF = fseq.map(([c, d, i], g) => scene([valk('sword', c, d, i, 330, 170, g), unitActor(poacher, i < 6 && c === 'attack' ? 'hit' : 'idle', 'w', Math.floor(g * 5 / 8), 368, 170), unitActor(knight, 'idle', 'e', Math.floor(g * 5 / 8), 250, 120), unitActor(crow, 'idle', 'w', g, 420, 230)]));
writeFileSync(`${R}/jamal-valkyrie-ingame-fight-x2.gif`, encodeGIF(fightF, 10, 2));
console.log('walk', walkF.length, 'fight', fightF.length);
if (process.env.DUMP) { const pick = [walkF[20], walkF[75], walkF[125], fightF[20], fightF[37]], o = { width: 480 * 2 + 8, height: 270 * 3 + 16, data: new Uint8Array((480 * 2 + 8) * (270 * 3 + 16) * 4) }; pick.forEach((f, i) => blit(o, f, (i % 2) * 488, ((i / 2) | 0) * 278)); writeFileSync('_t/ingame-dump.png', encodePNG(o)); }
