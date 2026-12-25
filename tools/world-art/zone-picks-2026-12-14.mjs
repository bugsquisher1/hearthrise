// ════════════════════════════════════════════════════════════════════════
// tools/world-art/zone-picks-2026-12-14.mjs — HOBB'S FELL'S AND THE SALTINGS' BODIES AND CLIPS (data for import-zones-2026-12-14.mjs and
// import-clips.mjs, beside catacomb-clips.mjs).
//
// The two grounds of thread "Build the next hunting zones" (src/data/grounds/hobbs_fell, the_saltings), generated on lane/art-gen-2026-12-14
// (batches 4 and 5, re-rolls r2) and read there at x2: art/world-src/gen-2026-12-14/import-list.json holds one row per clip facing. This file
// reads that list and keeps only what the read kept: a pass or a weak pass, never a refusal, never a row a later r2 row replaces. A facing
// the list refused is ABSENT, and the hunt's hook plays nothing there that is not drawn (src/hunt-view/clip-hook.js H2).
//
// Raw layout: <body>/<clip>/<facing>/0.png … 8.png, frame 0 the still the v3 clip started from (so it registers itself).
//   swing   six frames at 10 fps, the blow on index 3: the raw frame furthest from frame 0 (2..n-2), two frames up to it, two after, the last
//   fall    six frames ending on the last raw frame (the corpse is the fall's last frame, import-clips.mjs)
//   flinch  the still and four frames, 12 fps, home by the engine
// Every swing is six frames (anim-audit [frames]): a scripted roll (Hobb's north-west, eight frames: stance 2, swing 4, stance 2) and a
// cut one (the Pan Fire's south, seven) are laid the same way.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG } from './png.mjs';
import { ROOT } from './build.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';

export const G14 = 'art/world-src/gen-2026-12-14';
export const D3 = 'art/world-src/gen-2026-12-05/d3-b50';
export const LIST = `${G14}/import-list.json`;
const SHORT = Object.freeze({ south: 's', east: 'e', north: 'n', west: 'w', 'south-east': 'se', 'south-west': 'sw', 'north-east': 'ne', 'north-west': 'nw' });
export const FACING_NAMES = Object.freeze(Object.keys(SHORT));

/* The bodies ported from their own frames (port-pixellab.mjs unit): set, class (src/data/world/art-budget.js CLASSES, measured on the
   south still: the ogres and the pine 47-51 px brute, the Boiler and Ancel 42-43 brute, the Brine Spirit 40 character, the Pan Fire a
   hovering flame 24 px across (vermin_flier, by its shorter side; as a vermin it measured 24, under 28), the Pan Gull a 44x25 flier), the PixelLab object, the ramps its pixels sit on (each over about 1% of its stills). No lift yet:
   both grounds still stand on the Ford's painted floor; the lift is measured the day their own floors are painted. */
export const ZONE_BODIES = Object.freeze([
  { set: 'fellfolk', id: 'ogre_bucker', cls: 'brute', ramps: 'shadow,stone,earth,bronze,iron', object: '6df98419-8a23-4ce9-85dc-831a46f1234e', name: 'HF Ogre Bucker' },
  { set: 'fellfolk', id: 'ogre_hurler', cls: 'brute', ramps: 'shadow,earth,stone,bronze,bone', object: 'b659bd13-27d8-41bd-9c72-9045a70e8bda', name: 'HF Ogre Hurler',
    torsoLift: { se: 44 } },   // its raw south-east breath lifts the head alone, two poses: the third lifts everything over the belt (row 44) one pixel
  { set: 'fellfolk', id: 'foreman_hobb', cls: 'brute', ramps: 'shadow,earth,stone,bronze,iron,mithril', object: '31abe797-7826-4823-a894-105f4c50600b', name: 'HF Hobb' },
  { set: 'fellfolk', id: 'pitch_pine', cls: 'brute', ramps: 'leaf,shadow,earth,stone', object: '2fad2097-6c58-43fe-8d5e-3d5d21f842ac', name: 'HF Pitch Pine' },
  { set: 'saltfolk', id: 'salt_boiler', cls: 'brute', ramps: 'shadow,earth,bronze,iron,stone,torch,steel,bone', object: 'fba6fb0f-be3b-4c0b-a351-d4402eba3041', name: 'TS Salt Boiler' },
  { set: 'saltfolk', id: 'pan_priest_ancel', cls: 'brute', ramps: 'stone,shadow,bone,cloth,earth,skin', object: 'c8469022-46d2-4d44-91ce-c6657053ca57', name: 'TS Ancel' },
  { set: 'saltfolk', id: 'brine_spirit', cls: 'character', ramps: 'steel,shadow,mithril,water,bone,stone,iron', object: '9a4deb7a-2c6f-4ac2-88df-472ca6fc8456', name: 'TS Brine Spirit' },
  { set: 'saltfolk', id: 'pan_fire', cls: 'vermin_flier', hover: 6, ramps: 'shadow,stone,blood,earth,cloth,torch,gold', object: '4004092f-beef-450f-9d56-a19059bb1f3e', name: 'TS Pan Fire' },
  { set: 'saltfolk', id: 'pan_gull', cls: 'vermin_flier', ramps: '', object: 'f528e3dc-38c6-46e6-be9c-d9cec8fa40c4', name: 'TS Pan Gull', flight: true,
    all: `${G14}/salt-r2/pan_gull` },
  /* WYVERN ROOST (the zones thread, 2026-12-15): the five wyverns drawn on lane/art-gen-2026-12-05 batch 3 (d3-b50; 517 gens then) and
     never imported. Read at x2 here: every facing of each body's own clips (`all`), except the Crag Wyvern's swing (its first roll breathed
     a white plume; the r2 roll, every facing, a small ember) and the Bull's south swing (r3: a clean head-down charge; the first roll threw
     a white shock ring, r2 a gold flash). Classes by the south still: the four grown wyverns 43-48 px tall, brute; the fledgling (v2, the
     reshaped body) 31 px, vermin. Set `roostfolk`, staged with the Roost.
     No flinch (`drop`): the rolls drew it in e, n, w and ne only, and a south-less flinch is anim-audit [facing]; the hook plays nothing
     undrawn, so a wyvern takes its hits without a flinch until a south flinch is drawn (about 1 gen a body).
     `idleKeep`: the raw idle frames (besides the still) a facing's idle may pick from, where the clip's wider frames open the wings past
     anim-audit [box] (ledge w, fledgling s and n) or crouch so the legs re-draw past [feet] (crag w, fledgling nw), measured on the raw box. `holdLegs`: those two still re-drew their legs
     on every kept frame, so their idles hold the still's legs (idle-legs.mjs holdLegs) and breathe from the waist up */
  ...['brood_wyvern', 'bull_wyvern', 'crag_wyvern', 'ledge_wyvern', 'wyvern_fledgling'].map((id) => {
    const dir = id === 'wyvern_fledgling' ? 'fledgling-v2' : id;
    const object = { brood_wyvern: '7ef9d90b-3b8f-4836-83c7-accac25bed4a', bull_wyvern: 'cedc7efe-b6ad-4df1-9c6b-1c34585162a2',
      crag_wyvern: '58fa131b-47f2-4f32-8ab2-a64b0405abbb', ledge_wyvern: 'a47fa97e-384c-416c-96da-9f19017f0bdf', wyvern_fledgling: 'a547be0c-86f3-4fea-9277-65e3baf85f29' }[id];
    const over = id === 'crag_wyvern' ? { attack: Object.fromEntries(FACING_NAMES.map((n) => [SHORT[n], `${D3}/rerolls/crag_wyvern-attack-r2/${n}`])) }
      : id === 'bull_wyvern' ? { attack: { s: `${D3}/rerolls/bull_wyvern-attack-south-r3` } } : {};
    const idleKeep = { ledge_wyvern: { w: [1, 8] }, crag_wyvern: { w: [1, 2, 3, 4] }, wyvern_fledgling: { s: [1, 2], n: [1, 2], nw: [1, 2, 3] } }[id];
    return { set: 'roostfolk', id, cls: id === 'wyvern_fledgling' ? 'vermin' : 'brute', ramps: '', object, name: 'WR ' + id.replace(/_/g, ' '),
      all: `${D3}/${dir}/clips`, over, drop: ['hit'], ...(idleKeep ? { idleKeep } : {}),
      ...(id === 'crag_wyvern' || id === 'wyvern_fledgling' ? { holdLegs: true } : {}) };
  }),
  /* THE TANYARDS (the zones thread, 2026-12-15; lane/art-gen-2026-12-14 dc33893, 380 gens): four bodies drawn whole on the lane and read
     there (the_tanyards/import-list.json: every facing of every clip a pass, Brannock's south-west swing laid as her south-east's mirror),
     finals in the_tanyards-final/<id>/<clip>/<facing>. Classes by the south still: the Flesher 40 px tall, character; the Slinger 42-43
     and Mother Brannock 43, brute; the Yard Bull a beast (54 px nose to tail in profile, beast_wide's frame as the Yoke Ox). Set
     `tanfolk`, staged with the ground. The Pit Rat is a re-pour of hunt/rat (tanyards-pit-rat-2026-12-15.mjs), not a row here.
     `idleKeep` where a breath reaches for the tool (the box swells past anim-audit [box]): only the raw frames within 4 px of the still;
     (`walkKeep`, an index list of raw walk frames, is free for a facing that needs it; the lane re-laid Brannock's south-west walk in 74ef3df.)
     The Bull's north-west idle re-draws its legs
     ([feet]), so its idles hold the still's legs (`holdLegs`). */
  ...[['tanyard_flesher', 'character', 'bb44956d-f12d-4ea8-a31b-a2f056d0608a'], ['hide_slinger', 'brute', 'a7768fa4-1845-4ec4-a125-bb282816e494'],
    ['yard_bull', 'beast_wide', 'b80ef60f-0f05-40ba-acdf-edbfdcec37ff'], ['mother_brannock', 'brute', '2d33998b-acc6-4e30-856c-2492c98b5ae9']]
    .map(([id, cls, object]) => ({ set: 'tanfolk', id, cls, ramps: '', object, name: 'TY ' + id.replace(/_/g, ' '), all: `${G14}/the_tanyards-final/${id}`,
      ...({ hide_slinger: { idleKeep: { ne: [1, 8] } },
        yard_bull: { holdLegs: true } }[id]) })),
  /* LIME KILNS (lane/art-gen-2026-12-14 a7aac9c, 401 gens): five bodies drawn whole and read on the lane (every idle holds [box] there; the
     Mote's swing laid by script, its north-east fall the north-west's mirror, the Burnmaster's east walk a 6-frame loop). Classes by the
     stills: the Burner 42-48, the Wight 44, the Golem 44-49 and the Burnmaster 48 px, brute; the Mote a 21x25 lump of slag that hangs in the
     kiln heat, vermin_flier hovering 6 as the Saltings' Pan Fire, its idle a flight bob from the still (`flight`: its own clip barely moves).
     The Wight's frames came wholly on the palette: its five ramps named (each over 1% of its stills). Set `kilnfolk`, staged with the ground. */
  ...[['lime_burner', 'brute', 'f4ecb45a-48dc-4168-a9b3-a399ccd77b5e'], ['kiln_mote', 'vermin_flier', 'bb7d4aeb-4823-4946-a98e-2a0f44b1ee24'],
    ['chalk_golem', 'brute', '4bdbbac6-4f3d-497a-9471-e050ef387645'], ['quicklime_wight', 'brute', '76a1dd1d-5df7-41cb-a71e-ed70f81ca54c'],
    ['the_burnmaster', 'brute', '49592a7c-7768-4944-be94-5b290852fe5f']]
    .map(([id, cls, object]) => ({ set: 'kilnfolk', id, cls, ramps: '', object, name: 'LK ' + id.replace(/_/g, ' '), all: `${G14}/lime_kilns-final/${id}`,
      ...(id === 'kiln_mote' ? { hover: 6, flight: true } : id === 'quicklime_wight' ? { ramps: 'stone,shadow,bone,iron,earth' } : {}) })),
  /* SALLOW MOSS (lane/art-gen-2026-12-14 88b4d50, 433 gens): six bodies drawn whole and read on the lane (every idle and walk box-checked
     there; the marsh light's swing and falls scripted, its north the south's clips; Old Sallow's east swing the west's mirror). Classes by the
     stills: the Bog Soldier 40-52, the Hag 46-49, the Peat Brute 44-52 and Old Sallow brute; the Turf Imp 31-33 vermin; the marsh light a
     15 px wisp on the palette (its four ramps), a flier hovering 8 with a flight idle; the Hag's north-east breath shifts a foot, so her idles hold the still's legs (and her south-east keeps the raw frames whose box holds, idleKeep); the Imp's south breath hops, so it holds its legs too. Set `mossfolk`, staged with the ground. */
  ...[['turf_imp', 'vermin', '593a4ffe-303f-4157-a4a6-7e54846b98df'], ['bog_soldier', 'brute', 'aeee8e77-ac1c-4ce8-aa01-66cca1a0c434'],
    ['marsh_light', 'flier', '8d1c07e2-6030-46a7-ab09-fd6e80da7913'], ['moss_hag', 'brute', '43b478c0-0176-4135-9bd8-13eeb23bf169'],
    ['peat_brute', 'brute', 'e693663d-3fc4-4397-a747-89bd7bea5e9c'], ['old_sallow', 'brute', 'c9212f5d-dc0a-429c-a24d-b7fc778b7d3f']]
    .map(([id, cls, object]) => ({ set: 'mossfolk', id, cls, ramps: '', object, name: 'SM ' + id.replace(/_/g, ' '), all: `${G14}/sallow_moss-final/${id}`,
      ...(id === 'marsh_light' ? { hover: 8, flight: true, ramps: 'stone,mithril,bone,iron' } : id === 'moss_hag' ? { holdLegs: true, idleKeep: { se: [1, 3, 4, 5, 7, 8] } } : id === 'turf_imp' ? { holdLegs: true } : {}) })),
  /* COBALT DELVINGS (lane/art-gen-2026-12-14 3df0f4b, 377 gens): five bodies drawn whole and read on the lane (every idle [box] and alive,
     every walk [box] and [frames]; the Blue Cap's swing script-laid on all eight facings and its north-west fall the north-east's mirror;
     Nibb's north-west and the Creeper's north-east walks steadied). Classes by the stills: the Lamper 34-36 px, character as the shipped
     kobold; the Blue Cap 26-28 and the Cobalt Beetle 25-29, vermin; the Vein Creeper 48-52 and Gaffer Nibb 46-48, brute. Every pick came
     wholly on the palette, so each names its ramps (each over 1% of its stills); Nibb's south-east and the Lamper's south-west breaths step a foot and the Beetle's legs
     shuffle, so their idles hold the still's legs. The Kobold Delver is a re-pour of hunt/kobold_tosher
     (delvings-kobold-delver-2026-12-15.mjs), not a row here. Set `delvefolk`, staged with the ground. */
  ...[['kobold_lamper', 'character', '57e0ac81-b8ab-4ee6-953a-ac566420f06d', 'shadow,earth,iron,stone,bronze,steel,skin'],
    ['blue_cap', 'vermin', '3bce6dac-9c17-45bc-9cf5-ff7fc51f6cc3', 'frost,mithril,shadow,bone,stone,steel,iron'],
    ['cobalt_beetle', 'vermin', '3a9aa674-bdd4-4260-9b9b-adbfe15203ff', 'water,stone,shadow,frost,mithril,iron'],
    ['vein_creeper', 'brute', 'c18eed02-5c6c-4fdf-857e-181e5e6494b7', 'shadow,stone,bone,steel,earth,iron,mithril,bronze,water'],
    ['gaffer_nibb', 'brute', 'f963ac01-4da8-4f30-ba34-b3c8fe184b98', 'shadow,stone,iron,earth,steel,bone,bronze']]
    .map(([id, cls, object, ramps]) => ({ set: 'delvefolk', id, cls, ramps, object, name: 'CD ' + id.replace(/_/g, ' '), all: `${G14}/cobalt_delvings-final/${id}`,
      ...(id === 'gaffer_nibb' || id === 'kobold_lamper' || id === 'cobalt_beetle' ? { holdLegs: true } : {}) })),
  /* GALLOWGATE (lane/art-gen-2026-12-14 24bf45d + polish 8577fac, 451 gens): four bodies drawn whole and read on the lane (every idle [box]
     and alive, every walk [box] and [frames]; the Body-Taker's west swing the east's mirror, Crale's west and north-east falls mirrors).
     Classes by the stills: the Body-Taker 39-40 and the Resurrection Woman 36, character; the black ox a beast (52 px in profile, the
     Yard Bull's frame); Hangman Crale redrawn at 51-54 px, brute, 12 px over his body-takers. Every pick came wholly on the palette, so each
     names its ramps. The Gibbet Crow is a re-pour of glade/carrion_crow (gallowgate-gibbet-crow-2026-12-15.mjs), not a row here. Set
     `gallowfolk`, staged with the ground. */
  ...[['body_taker', 'character', '2566cbce-310d-4976-91c2-af1b1687c0ae', 'shadow,earth,stone,skin'],
    ['resurrection_woman', 'character', '8a6d5d20-a245-4fcf-a5b3-c8cc6c1b2375', 'shadow,stone,earth,bronze,bone,iron'],
    ['gravedigger_ox', 'beast_wide', '9e4f3be1-7a75-45ae-8e3d-6402de1f3a0f', 'shadow,iron,stone,earth,bronze'],
    ['hangman_crale', 'brute', 'c7da1d12-6d03-4e51-bb8a-87556b54636a', 'shadow,stone,earth']]
    .map(([id, cls, object, ramps]) => ({ set: 'gallowfolk', id, cls, ramps, object, name: 'GG ' + id.replace(/_/g, ' '), all: `${G14}/gallowgate-final/${id}` })),
  /* THE CHARWOOD (lane/art-gen-2026-12-14 d04806a + value pass addaf37 + ash 3200944, 327 gens): four bodies drawn whole and read on the
     lane (every idle [box] and alive, every walk [box] and the stride rule; the soot devil, the reek and the char oak have no legs to split).
     Classes by the stills: the Soot Devil a whirl 34 px, vermin; the Reek 45, the Char Oak 52 and Smolder, brute. Smolder's east walk is a
     6-frame loop the import stretches to his others' count. The value pass lifted the devil, the reek and Smolder a warm-grey step off the
     char floor. Every pick came wholly on the palette, so each names its ramps. The Dead Collier is a re-pour of oxroadfolk/dead_teamster
     (charwood-dead-collier-2026-12-15.mjs), not a row here. Set `charfolk`, staged with the ground. */
  ...[['soot_devil', 'vermin', 'd62b9cde-1b78-4257-8701-aa203f2d3959', 'shadow,stone,earth,bronze'],
    ['reek', 'brute', '4e8f2f5e-fcf1-4a47-8210-b73de0298de0', 'shadow,stone'],
    ['char_oak', 'brute', '21c7d472-17f0-4b55-a5ec-087913ca9a95', 'shadow,stone,bronze,iron,torch'],
    ['smolder', 'brute', '5ab35d99-840a-4dbd-8ebb-7c5599dbd06c', 'shadow,stone,earth,moss,torch']]
    .map(([id, cls, object, ramps]) => ({ set: 'charfolk', id, cls, ramps, object, name: 'CW ' + id.replace(/_/g, ' '), all: `${G14}/charwood-final/${id}`,
      /* the Reek's south-west breath shifts its smoke foot 2 px ([step]): its idles hold the still's base */
      ...(id === 'reek' ? { holdLegs: true } : {}) })),
  /* THE ICEHOUSE (lane/art-gen-2026-12-14 053ff88 + fix pass 86baa15, 428 gens): five bodies drawn whole and read on the lane (idles
     calm where [box] asked, stride 0 of 40 split). Classes by the stills: the Ice Block 34 px, vermin; the Sleet Sprite (49 tall with its arms up), the
     Ice Cutter 42 (redrawn in the fix pass with a toothed ice saw, the first roll read as a swordsman), the Frozen Pikeman and Coldwell, brute.
     The Sleet Sprite is the fix pass's cool grey-white remap. Set `icefolk`, staged with the ground. */
  ...[['ice_block', 'vermin', 'eacda766-9d4d-4947-b4fb-a557ed344ac6', 'shadow,stone,earth,iron,steel,mithril'],
    ['ice_cutter', 'brute', '17d2a2ca-6893-473b-8127-659b70bd0b97', 'shadow,stone,earth,iron,steel,mithril,bronze'],
    ['sleet_sprite', 'brute', '64f28a89-2c19-4499-b559-3fd257a8ac95', 'shadow,stone,iron'],
    ['frozen_pikeman', 'brute', 'ce07984e-2a09-41ea-94bd-951a4114bd23', 'shadow,stone,earth,iron,steel,mithril,cloth,blood'],
    ['coldwell', 'brute', 'efbfb73f-3a68-4afa-94bf-c497e723fbea', 'shadow,stone,earth,iron,steel,mithril,bone']]
    .map(([id, cls, object, ramps]) => ({ set: 'icefolk', id, cls, ramps, object, name: 'IH ' + id.replace(/_/g, ' '), all: `${G14}/the_icehouse-final/${id}` })),  /* THE ASH GARDENS (lane/art-gen-2026-12-14 28fef99, 316 gens): four bodies drawn whole and read on the lane (idles calm, stride 0 of 32
     split). Classes by the stills: the Ash Briar 34 px and the Seed Spitter 32 (the lane's grey-green lay), vermin; the Ash Sower 38,
     character; Sister Marl 53 (a broad root mass) and the Ash Carrier 57 (the Fell's ogre bucker redrawn with a wicker ash basket
     on his back, f8d8980, 51 gens), brute. Set `ashfolk`, staged with the ground. */
  ...[['ash_briar', 'vermin', '83c7a2c1-c1b3-4ffd-9cbc-f6aa8b0c5b77', 'shadow,stone,earth,cloth,blood,iron'],
    ['seed_spitter', 'vermin', '065a33ea-670c-45c1-ac8d-00a85394553e', 'shadow,moss,leaf,stone,mithril'],
    ['ash_sower', 'character', 'f9140ccf-c80a-43cc-bf9c-331181fff76e', 'shadow,stone,earth,bronze,iron,skin,bone'],
    ['sister_marl', 'brute', '56232ca5-7397-4233-a057-f772484855ef', 'shadow,stone,earth,iron'],
    ['ash_carrier', 'brute', '42245189-4bea-4a54-bd63-0f1a0fa24c82', 'shadow,earth,stone,bronze,iron']]
    .map(([id, cls, object, ramps]) => ({ set: 'ashfolk', id, cls, ramps, object, name: 'AG ' + id.replace(/_/g, ' '), all: `${G14}/ash_gardens-final/${id}`,
      /* the Ash Carrier's north idle shifts a foot 2 px ([step]): its idles hold the still's legs */
      ...(id === 'ash_carrier' ? { holdLegs: true } : {}) })),
]);
/* The bodies that come as a finished sheet (a shipped body re-poured by script on the lane, then the r2 collar laid through every frame):
   copied whole into art/world/<set>/. */
export const ZONE_SHEETS = Object.freeze([
]);

let cache = null;
/** The list's kept rows for the zone grounds: { id: { clip: { facing: source } } } (the latest row a facing has, a replaced row dropped). */
export function keptRows() {
  if (cache) return cache;
  const rows = JSON.parse(readFileSync(join(ROOT, LIST), 'utf8')).rows;
  const replaced = new Set(rows.filter((r) => r.replaces).map((r) => Number(String(r.replaces).replace(/\D/g, ''))));
  const out = {};
  rows.forEach((r, i) => {
    if (!/hobbs_fell|the_saltings/.test(r.set || '') || replaced.has(i) || !r.facing) return;
    if (!['idle', 'walk', 'attack', 'hit', 'death'].includes(r.clip)) return;
    const slot = ((out[r.id] = out[r.id] || {})[r.clip] = out[r.id][r.clip] || {});
    if (r.verdict === 'pass' || r.verdict === 'weak') slot[r.facing] = r.source; else delete slot[r.facing];
  });
  return (cache = out);
}

const on = (im, p) => im.data[p + 3] >= ALPHA_CUT;
const frame = (dir, i) => decodePNG(readFileSync(join(ROOT, dir, i + '.png')));
function countFrames(dir) { let n = 0; try { for (;; n++) readFileSync(join(ROOT, dir, n + '.png')); } catch { /* end */ } return n; }
/** The blow: the raw frame (2..n-2) whose opaque pixels differ most from frame 0's. */
function blowOf(dir, n) {
  const f0 = frame(dir, 0);
  let best = 2, most = -1;
  for (let i = 2; i <= n - 2; i++) {
    const f = frame(dir, i);
    let d = 0;
    for (let p = 0; p < f.data.length; p += 4) if (on(f, p) !== on(f0, p)) d++;
    if (d > most) { most = d; best = i; }
  }
  return best;
}
const uniq = (a) => a.map((v, i) => (i && v <= a[i - 1] ? Math.min(a[i - 1] + 1, a[a.length - 1]) : v));
export function swingLay(dir) {
  const n = countFrames(dir), last = n - 1;
  if (n <= 6) return Array.from({ length: n }, (_, i) => i);
  const b = Math.max(3, Math.min(last - 2, blowOf(dir, n)));
  return uniq([0, Math.round(b / 3), Math.round((2 * b) / 3), b, Math.round((b + last) / 2), last]);
}
export function fallLay(dir) {
  const n = countFrames(dir), last = n - 1;
  return n <= 6 ? Array.from({ length: n }, (_, i) => i) : [0, Math.round(last / 4), Math.round(last / 2), Math.round((5 * last) / 8), Math.round((3 * last) / 4), last];
}
const FLINCH = [0, 1, 2, 3, 4];

/** A body's kept sources for one clip, by short facing. A body read whole (one `all` row, the Pan Gull) has every facing of its folder. */
export function sourcesOf(b, clip) {
  if ((b.drop || []).includes(clip)) return {};
  if (b.all) return { ...Object.fromEntries(FACING_NAMES.filter((n) => existsSync(join(ROOT, b.all, clip, n))).map((n) => [SHORT[n], `${b.all}/${clip}/${n}`])),
    ...((b.over || {})[clip] || {}) };
  return (keptRows()[b.id] || {})[clip] || {};
}
const dirsOf = (b, clip, lay) => Object.fromEntries(Object.entries(sourcesOf(b, clip)).map(([f, src]) => [f, { dir: src, lay: lay(src) }]));

/** The clip rows (hunt-clips.mjs shape) of every ported zone body. */
export function zoneClips() {
  return ZONE_BODIES.map((b) => ({ set: b.set, id: b.id, clips: Object.fromEntries(Object.entries({
    attack: { fps: 10, hit: 3, dirs: dirsOf(b, 'attack', swingLay) },
    death: { fps: 10, dirs: dirsOf(b, 'death', fallLay) },
    hit: { fps: 12, dirs: dirsOf(b, 'hit', () => FLINCH) },
  }).filter(([, c]) => Object.keys(c.dirs).length)) }));   // a dropped clip (`drop`) is no row at all
}
export { SHORT };
