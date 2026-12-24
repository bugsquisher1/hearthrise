// gen-2026-12-24-redraws/plan.mjs (0 cost): the animation audit's redraw list (Tyler's yes 2026-12-24, up to $5 of PixelLab credits).
// Cuts each piece's shipped idle frame 0 into stills/ and writes jobs.json for run.mjs. Rerolls: add rows to rerolls.json.  node plan.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { decodePNG, encodePNG, crop } from '../../../tools/world-art/png.mjs';
const R = new URL('../../../', import.meta.url), HERE = (p) => new URL(p, import.meta.url);
const FACE = { s: 'It faces the viewer the whole time.', n: 'It is seen from behind the whole time, facing straight away from the viewer; its face never shows.', e: 'It stands side-on in profile facing right the whole time.', w: 'It stands side-on in profile facing left the whole time.',
  se: 'It faces down and to the right the whole time.', sw: 'It faces down and to the left the whole time.', ne: 'It is seen from behind at an angle, facing up and to the right the whole time; its face never shows.', nw: 'It is seen from behind at an angle, facing up and to the left the whole time; its face never shows.' };
const TOWARD = { s: 'down toward the viewer', n: 'up, away from the viewer', e: 'to the right', w: 'to the left', se: 'down and to the right', sw: 'down and to the left', ne: 'up and to the right', nw: 'up and to the left' };
const KEEP = ' It keeps facing exactly the same direction and never turns. Same body, same gear, same colours, same size in every frame. A plain body animation: no impact flash, no sparks, no fire, no glow, no motion lines, nothing new appears in the frame.';
const CALM = ' It keeps facing exactly the same direction and never turns. Same body, same gear, same colours, same size in every frame. Only the body and what it holds move; the space around it stays completely empty.';
const ALL = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'];
const swing = (w) => `raises the ${w} high, then brings it down in one hard clear strike {to}, the ${w} fully in view past the body at the blow, then returns to its stance, both feet planted.`;
const thrust = (w) => `draws the ${w} back, then thrusts its point hard and far {to}, the whole ${w} in view pointing {to} at full reach, then returns to its stance, both feet planted. The ${w} stays one straight unbroken pole.`;
const flinch = (b) => `is struck and flinches hard: ${b} jerks back away from the blow, the body recoils a little, then it settles back to its stance, feet planted.`;
// set, id, clip, facings, action
export const PIECES = [
  ['heroes', 'outfit_dawnward', 'attack', ['ne', 'nw', 'sw', 'e', 'se'], swing('mace') + ' The shield stays held still.'],
  ['wardrobe6', 'outfit_bellfounder_staff', 'attack', ALL, thrust('staff')],
  ['wardrobe3', 'outfit_roost_drakehide', 'attack', ['ne', 'w', 'nw'], 'draws a broad steel sword and ' + swing('sword')],
  ['wardrobe2', 'outfit_pyre_stoker', 'attack', ['w', 'sw'], swing('iron poker')],
  ['wardrobe3', 'outfit_glade_staghunter', 'attack', ['e', 'ne', 'n'], 'lifts the bow {to} at arm\'s length, draws the string back to the cheek, looses, then lowers the bow, both feet planted. The whole bow stays in view.'],
  ['wardrobe4', 'outfit_hold_captain', 'attack', ['n'], swing('sword') + ' The sword is seen above the shoulder at the top of the swing and past the side of the body at the blow.'],
  ['wardrobe5', 'outfit_barrow_king', 'attack', ['n'], swing('sword') + ' The sword is seen above the shoulder at the top of the swing and past the side of the body at the blow.'],
  ['heroes', 'outfit_knight', 'attack', ['nw'], swing('sword') + ' The shield stays held still.'],
  ['roostfolk', 'brood_wyvern', 'hit', ALL, flinch('the head and long neck')], ['roostfolk', 'bull_wyvern', 'hit', ALL, flinch('the horned head')],
  ['roostfolk', 'crag_wyvern', 'hit', ALL, flinch('the head and neck')], ['roostfolk', 'ledge_wyvern', 'hit', ALL, flinch('the head and neck')],
  ['roostfolk', 'wyvern_fledgling', 'hit', ALL, flinch('the head')], ['tanfolk', 'pit_rat', 'hit', ALL, flinch('the head and shoulders')], ['hunt', 'rat', 'hit', ['ne', 'n', 'nw'], flinch('the head and shoulders')],
  ['forest', 'grayjaw', 'attack', ALL, 'crouches back, then lunges its head and shoulders hard {to} with jaws wide open and snaps them shut in a savage bite, then draws back to its stance, hind paws planted.'],
  ['morrowfolk', 'the_landlord', 'attack', ['se', 'ne', 'nw'], 'heaves the wooden barrel off its shoulder high over its head, then slams it down hard on the ground {to}, bending low over it at the blow, then lifts it back onto its shoulder.'], ['holdkeep', 'lord_krell', 'attack', ['n', 'e'], swing('sword')],
  ['bellstone', 'sergeant_brill', 'attack', ['n', 'ne'], swing('short sword')], ['fellfolk', 'foreman_hobb', 'attack', ['w', 'sw'], swing('great sword')],
  ['gallowfolk', 'hangman_crale', 'attack', ['n'], 'lifts a heavy crossbow up {to} to the shoulder, its bow arms in view past both sides of the body, fires with a hard kick back, then lowers it, both feet planted.'], ['hunt', 'rat_king', 'attack', ['nw'], 'rears back and swipes one clawed hand hard {to}, the claws in view past the robe at the blow, then returns to its stance.'],
  ['kilnfolk', 'the_burnmaster', 'attack', ['nw'], swing('hammer') + ' The hammer lands in front, never behind.'], ['ashfolk', 'sister_marl', 'attack', ['w'], swing('long curved iron hook') + ' There is only ever one hook.'],
  ['charfolk', 'reek', 'death', ALL, 'dies: its smoky body sags, folds down and collapses into a low flat heap of grey ash spread on the ground, and lies there. In the last frames no figure stands, only the low flat heap.'],
  ['forest', 'gray_whelp', 'death', ['e', 'w'], 'dies: its legs give way, it topples onto its side and lies flat on the ground, legs limp, eyes shut. In the last frames it lies flat and still.'],
  ['slake', 'greened_pikeman', 'death', ['w'], 'dies: it crumples to the ground and lies flat, and its pike falls with it and lies flat along the ground beside it. In the last frames nothing stands upright.'],
  ['slake', 'greened_pikeman', 'attack', ['nw', 'ne', 'e', 'w'], thrust('pike')], ['icefolk', 'frozen_pikeman', 'attack', ['e', 'nw'], thrust('pike')], ['muster', 'barrow_pikeman', 'attack', ['nw'], thrust('pike')],
  ['march', 'banded_pikeman', 'attack', ['nw'], thrust('pike')], ['pyrefolk', 'charred_pikeman', 'attack', ['nw'], thrust('pike')],
  ['saltfolk', 'salt_boiler', 'attack', ['w', 'sw', 'nw', 'se'], swing('long rake') + ' The rake head lands in front, never behind.'], ['holdguard', 'grave_guard', 'attack', ['w', 'nw'], swing('sword') + ' The sword strikes past the front edge of the shield.'],
  ['oxroadfolk', 'drover', 'attack', ['n', 'ne'], thrust('spear')], ['charfolk', 'reek', 'attack', ['n', 's'], 'draws one long arm back and swings its fist hard {to}, the arm fully stretched at the blow, then returns to its stance.'],
  ['hunt', 'kobold_tosher', 'attack', ['nw'], thrust('spear')], ['delvefolk', 'kobold_delver', 'attack', ['nw'], thrust('spear')], ['warren', 'hobgoblin_foreman', 'attack', ['n'], swing('pick')],
  ['bellstone', 'pit_drowned', 'attack', ['w'], 'raises one arm high overhead, then swipes its open hand down hard {to}, the arm fully stretched past the body at the blow, then returns to its stance, both feet planted.'], ['glade', 'glade_poacher', 'attack', ['s'], swing('knife')],
  ['farheroes', 'outfit_druid', 'idle', ['se', 'sw', 'nw'], 'stands still at ease, both feet planted and never lifting, only breathing: the chest slowly swells and settles and the cloak sways a little, a calm seamless loop.'],
  ['wardrobe10', 'outfit_javelin', 'idle', ['e'], 'stands still at ease, both feet planted and never lifting, only breathing: the chest slowly swells and settles. The javelin stays exactly the same length and does not move.'],
  // the bow look has no still with its bow: roll from the drawn bow down to a rest, and keep the rest
  ['wardrobe8', 'outfit_mosslight_stalker_bow', 'rest', ALL, 'slowly lowers the bow and lets the string go slack, the arrow gone, then stands at rest with the bow held low at the side in one hand, the whole bow in view, both feet planted.', 'attack', 3],
];
export function still(set, id, from, f, k) {
  const sc = JSON.parse(readFileSync(new URL(`art/world/${set}/${id}.json`, R))), sheet = decodePNG(readFileSync(new URL(`art/world/${set}/${sc.source}`, R)));
  const cw = sheet.width / Math.max(...sc.anims.flatMap((a) => Object.values(a.dirs))), rows = sc.anims.flatMap((a) => Object.keys(a.dirs).map((d) => [a.name, d])), ch = sheet.height / rows.length;
  const r = rows.findIndex(([a, d]) => a === from && d === f);
  if (r < 0 || cw % 1 || ch % 1) throw new Error(`${id} ${from} ${f}: no row (${cw}x${ch})`);
  return crop(sheet, k * cw, r * ch, cw, ch);
}
const jobs = [];
const REST = { s: 7, e: 7, n: 7, w: 7, se: 7, sw: 7, ne: 5, nw: 6 };
const extra = existsSync(HERE('rerolls.json')) ? JSON.parse(readFileSync(HERE('rerolls.json'))) : [];
for (const [set, id, clip, fs, act, from = 'idle', k = 0] of PIECES) for (const f of fs) {
  const im = still(set, id, from, f, k); mkdirSync(HERE(`stills/${id}/`), { recursive: true });
  const p = `stills/${id}/${from}-${f}.png`; writeFileSync(HERE(p), encodePNG(im));
  const body = (a, keep = KEEP) => a.replaceAll('{to}', TOWARD[f]) + ' ' + FACE[f] + keep;
  jobs.push({ key: `${id}/${clip}/${f}/r1`, still: p, w: im.width, h: im.height, action: body(act), seed: 11 });
  for (const x of extra) if (x.key === `${id}/${clip}/${f}`) x.actions.forEach((a, i) => jobs.push({ key: `${x.key}/r${i + 2}`, still: p, w: im.width, h: im.height, action: body(a, CALM), seed: 23 + 12 * i }));
}
for (const f of ALL) { const p = `raw/outfit_mosslight_stalker_bow/rest/${f}/r1/${REST[f]}.png`, im = decodePNG(readFileSync(HERE(p)));
  jobs.push({ key: `outfit_mosslight_stalker_bow/walk/${f}/r1`, still: p, w: im.width, h: im.height, seed: 11, action: `walks in place at a steady pace ${TOWARD[f]}, the left and right legs alternating clearly with each foot lifting in turn, the bow held low at the side in one hand the whole time, the cloak swaying, a seamless loop. ${FACE[f]}${CALM}` }); }
// third round: the bow look's flinch and fall from the same rest frames (theirs held the staff), and its south walk again, from a rest with a clean crown
for (const f of ALL) { const k = f === 's' ? 8 : REST[f], p = `raw/outfit_mosslight_stalker_bow/rest/${f}/r1/${k}.png`, im = decodePNG(readFileSync(HERE(p)));
  const add = (key, action, seed = 11) => jobs.push({ key: `outfit_mosslight_stalker_bow/${key}`, still: p, w: im.width, h: im.height, seed, action: `${action} ${FACE[f]}${CALM}` });
  add(`hit/${f}/r1`, 'is startled: it leans its head and shoulders back, shifts its weight back, then settles into its first pose, feet planted, the bow held low the whole time.');
  if ('senw'.includes(f)) add(`death/${f}/r1`, 'slumps, sinks to its knees, then falls and lies flat along the ground, limp, the bow lying flat on the ground beside it. In the last frames nothing stands upright.');
  if (f === 's') for (const [r, seed] of [[2, 23], [3, 35]]) add(`walk/s/r${r}`, 'walks in place at a steady pace down toward the viewer, the left and right legs alternating clearly with each foot lifting in turn, the bow held low at the side in one hand the whole time, the horned hood staying the same, a seamless loop.', seed); }
if (new Set(jobs.map((j) => j.key)).size !== jobs.length) throw new Error('two jobs share a key');
writeFileSync(HERE('jobs.json'), JSON.stringify(jobs, null, 1) + '\n');
console.log(jobs.length, 'jobs', JSON.stringify(jobs.reduce((a, j) => ((a[j.w + 'x' + j.h] = (a[j.w + 'x' + j.h] || 0) + 1), a), {})), 'longest action', Math.max(...jobs.map((j) => j.action.length)));
