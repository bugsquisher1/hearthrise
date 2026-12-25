#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-zones-2026-12-14.mjs — HOBB'S FELL'S AND THE SALTINGS' BODIES, HEADS AND PART ICONS → art/world/<set>/ and the icon bundle;
// and (2026-12-15) the Wyvern Roost's five wyverns and their heads (set roostfolk; zone-picks-2026-12-14.mjs ZONE_BODIES' last five rows).
//
//   node tools/world-art/import-zones-2026-12-14.mjs [--only bodies|heads|icons] [--id <body>]
//
// Imports what art/world-src/gen-2026-12-14/import-list.json KEPT for the two grounds of thread "Build the next hunting zones" (lane/
// art-gen-2026-12-14 batches 4 and 5 and their r2 re-rolls; zone-picks-2026-12-14.mjs reads the list). Two sets: `fellfolk` (the Fell's
// ogres and its Pitch Pine; its Camp Boar, for the Fell Hound, is tools/world-art/no-dogs-2026-12-15.mjs's) and `saltfolk` (the Saltings' Boiler, Ancel, the two spirits, the Pan Gull). A driver like
// import-catacombs-2026-11-16.mjs: every pixel goes through port-pixellab.mjs unit / idle and import-clips.mjs (zone-picks rows), never by
// hand. Repeatable: every file it writes is a function of art/world-src. Then: build.mjs --set fellfolk / saltfolk, tests/world-assets.mjs.
//
//   BODIES   rotations: each facing's kept idle frame 0 (the Gull: its own rotations); walk: the kept walk less its still; idle: the kept
//            idle clip (the Gull's is its flight clip); then its swing, fall and flinch (import-clips.mjs --id). The Fell Hound, a finished
//            sheet copied whole, is cut (no dogs, the owner 2026-12-15); ZONE_SHEETS is empty until a ground needs one again.
//   HEADS    nine 32 px heads, the three Saltings r2 heads over their first rolls; each 32x32, on the palette, binary alpha.
//   ICONS    the eleven parts and named pieces (they replaced the re-dyed placeholders of hobbs-fell-part-icons.mjs, now deleted); Hobb's Crosscut is r2.
// NOT YET: the two grounds' painted floors, signature pieces and props (they stand on the Ford's floor and walk until their maps are drawn).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { inPalette } from './lock.mjs';
import { CLASSES } from '../../src/data/world/art-budget.js';
import { ZONE_BODIES, ZONE_SHEETS, G14, FACING_NAMES, SHORT, sourcesOf } from './zone-picks-2026-12-14.mjs';
import { holdLegs } from './idle-legs.mjs';
import { PICKED } from './import-item-icons-2026-12-05.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const abs = (p) => join(ROOT, p);
const TOOL = (name) => join(ROOT, 'tools', 'world-art', name);

function run(tool, argv) {
  const r = spawnSync(process.execPath, [TOOL(tool), ...argv], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  if (r.status !== 0) { process.stderr.write(r.stderr || ''); throw new Error(tool + ' ' + argv.slice(0, 6).join(' ') + ' … exit ' + r.status); }
}
const pngs = (dir) => readdirSync(abs(dir)).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));

/** An idle row's third pose: the still (cell 0) with every row above `belt` one pixel higher, the belt's own row held. */
function liftTorso(img, row, belt, fw, fh) {
  for (let y = 0; y < fh; y++) {
    const from = y < belt - 1 ? y + 1 : y;
    for (let x = 0; x < fw; x++) {
      const src = ((row * fh + from) * img.width + x) * 4, to = ((row * fh + y) * img.width + 2 * fw + x) * 4;
      for (let k = 0; k < 4; k++) img.data[to + k] = img.data[src + k];
    }
  }
}

/** One body: staged as port-pixellab.mjs unit reads it (<facing>.png rotations, walk/<facing>/<i>.png), ported, then its idle. */
function body(b) {
  const idle = sourcesOf(b, 'idle'), walk = sourcesOf(b, 'walk');
  const stage = mkdtempSync(join(tmpdir(), 'hr-zones-'));
  /* THE STRIDE CUT (the owner 2026-12-15, "the splitting of the legs"; lane stride-check.mjs, 9a5d533/9164c40): a facing whose split frames
     the lane dropped loops shorter than its siblings, and anim-audit [frames] wants one count a walk. Each facing's laid frames are stretched
     in time to the longest facing's count by holding frames evenly (nearest frame, never a new pixel), so every facing keeps one cadence */
  const laidOf = (d) => { const raw = pngs(walk[d]), wk = (b.walkKeep || {})[d]; return wk ? wk.map((i) => raw[i]) : raw.slice(1); };
  const walkLen = Math.max(...FACING_NAMES.map((f) => (walk[SHORT[f]] ? laidOf(SHORT[f]).length : 0)));
  const fit = (list) => (list.length === walkLen ? list : Array.from({ length: walkLen }, (_, i) => list[Math.floor((i * list.length) / walkLen)]));
  try {
    for (const f of FACING_NAMES) {
      const d = SHORT[f];
      if (!b.flight && !idle[d]) throw new Error(b.id + ': no kept idle ' + d);
      if (!walk[d]) throw new Error(b.id + ': no kept walk ' + d);
      copyFileSync(abs(b.flight ? `${b.all}/rot/${f}.png` : `${idle[d]}/0.png`), join(stage, f + '.png'));
      mkdirSync(join(stage, 'walk', f), { recursive: true });
      // walkKeep: the raw frames (past the still) a facing's walk lays, in order; then stretched to the body's one count (above)
      fit(laidOf(d)).forEach((file, i) => copyFileSync(abs(`${walk[d]}/${file}`), join(stage, 'walk', f, i + '.png')));
      if (!b.flight) {
        mkdirSync(join(stage, 'idle', f), { recursive: true });
        const keep = (b.idleKeep || {})[d];
        pngs(idle[d]).filter((_, i) => !keep || i === 0 || keep.includes(i)).forEach((file, i) => copyFileSync(abs(`${idle[d]}/${file}`), join(stage, 'idle', f, 'frame_' + String(i).padStart(3, '0') + '.png')));
      }
    }
    run('port-pixellab.mjs', ['unit', '--set', b.set, '--id', b.id, '--class', b.cls, '--dir', stage, '--object', b.object, '--name', b.name, '--hit', '3',
      ...(b.ramps ? ['--ramps', b.ramps] : []), ...(b.material ? ['--material', b.material] : []), ...(b.hover ? ['--hover', String(b.hover)] : [])]);
    run('port-pixellab.mjs', ['idle', '--set', b.set, '--id', b.id, ...(b.flight ? ['--flight'] : ['--clip', join(stage, 'idle')])]);
    if (b.torsoLift) {
      const sc = JSON.parse(readFileSync(join(ART_DIR, b.set, b.id + '.json'), 'utf8'));
      const file = join(ART_DIR, b.set, sc.source), img = decodePNG(readFileSync(file));
      const [fw, fh] = CLASSES[sc.class].frame;
      for (const [d, belt] of Object.entries(b.torsoLift)) liftTorso(img, Object.keys(sc.anims.find((a) => a.name === 'idle').dirs).indexOf(d), belt, fw, fh);
      writeFileSync(file, encodePNG(img));
    }
    if (b.holdLegs) {
      /* idle-legs.mjs holdLegs, as idle-feet.mjs holds a stepping sheet: every idle frame takes the still's pixels from the knee down */
      const sc = JSON.parse(readFileSync(join(ART_DIR, b.set, b.id + '.json'), 'utf8'));
      const file = join(ART_DIR, b.set, sc.source), img = decodePNG(readFileSync(file));
      const [fw, fh] = CLASSES[sc.class].frame;
      console.log('  ✓ ' + b.set + '/' + b.id + ': ' + holdLegs(img, sc, fw, fh) + ' idle leg channel(s) held on the still');
      writeFileSync(file, encodePNG(img));
    }
  } finally { rmSync(stage, { recursive: true, force: true }); }
}

/* The r2 collar was laid through every frame by a silhouette match round the neck; on the falls and corpses, where the hound lies flat, a
   few collar pixels landed under its feet (validate.mjs [feet], [below-anchor]). Its silhouette is the shipped body's (`of`) plus the
   collar, so a pixel lower in its cell than that body's own lowest row, and not on it, is one of those strays and is cleared. */
function trimUnder(img, base, fw, fh) {
  const on = (im, x, y) => im.data[(y * im.width + x) * 4 + 3] >= 128;
  let cleared = 0;
  for (let cy = 0; cy < img.height / fh; cy++) for (let cx = 0; cx < img.width / fw; cx++) {
    let low = -1;
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (on(base, cx * fw + x, cy * fh + y)) low = y;
    if (low < 0) continue;
    for (let y = low + 1; y < fh; y++) for (let x = 0; x < fw; x++) {
      const X = cx * fw + x, Y = cy * fh + y;
      if (on(img, X, Y) && !on(base, X, Y)) { img.data[(Y * img.width + X) * 4 + 3] = 0; cleared++; }
    }
  }
  return cleared;
}

function sheet(s) {
  const dir = join(ART_DIR, s.set);
  mkdirSync(dir, { recursive: true });
  copyFileSync(abs(`${s.src}/${s.id}.json`), join(dir, `${s.id}.json`));
  const img = decodePNG(readFileSync(abs(`${s.src}/${s.id}.png`)));
  const sc = JSON.parse(readFileSync(abs(`${s.src}/${s.id}.json`), 'utf8'));
  const base = decodePNG(readFileSync(join(ART_DIR, s.of + '.png')));
  if (base.width !== img.width || base.height !== img.height) throw new Error(s.id + ': not the size of ' + s.of);
  const [fw, fh] = CLASSES[sc.class].frame;
  const cleared = trimUnder(img, base, fw, fh);
  writeFileSync(join(dir, `${s.id}.png`), encodePNG(img));
  console.log('  ✓ ' + s.set + '/' + s.id + ' (finished sheet, ' + cleared + ' stray collar px under the feet cleared)');
}

/* ── HEADS AND ICONS: [id, pick]. r2 picks stand over the first rolls. ── */
export const HEADS = Object.freeze([
  ...['foreman_hobb', 'ogre_bucker', 'ogre_hurler', 'pitch_pine'].map((id) => [id, `${G14}/fell-final/heads/${id}.png`]),
  ...['pan_gull', 'pan_priest_ancel'].map((id) => [id, `${G14}/salt-final/heads/${id}.png`]),
  ...['brine_spirit', 'pan_fire', 'salt_boiler'].map((id) => [id, `${G14}/salt-r2/heads/${id}.png`]),
  /* the Wyvern Roost's five (lane/art-gen-2026-12-05 d3-heads picks) */
  ...['brood_wyvern', 'bull_wyvern', 'crag_wyvern', 'ledge_wyvern', 'wyvern_fledgling'].map((id) => [id, `art/world-src/gen-2026-12-05/d3-heads/picks/${id}.png`]),
  /* the last pool's grounds, each as its art lands (lane/art-gen-2026-12-14; <ground>/icon-picks.json reads every pick) */
  ...['pit_rat', 'tanyard_flesher', 'hide_slinger', 'yard_bull', 'mother_brannock'].map((id) => [id, `${G14}/the_tanyards/picks/icons/${id}.png`]),
  /* the Lime Kilns' (a06170e): the five (a7aac9c: the four warmed heads snapped back on the palette) */
  ...['kiln_mote', 'lime_burner', 'chalk_golem', 'quicklime_wight', 'the_burnmaster'].map((id) => [id, `${G14}/lime_kilns/picks/icons/${id}.png`]),
  /* Sallow Moss's six (b52efeb; the marsh light's ice cast turned cold green on the lane) */
  ...['marsh_light', 'turf_imp', 'moss_hag', 'bog_soldier', 'peat_brute', 'old_sallow'].map((id) => [id, `${G14}/sallow_moss/picks/icons/${id}.png`]),
  /* the Cobalt Delvings' five drawn heads (efe6c99); the Delver's is a re-pour of the Tosher's, with its body */
  ...['kobold_lamper', 'blue_cap', 'cobalt_beetle', 'vein_creeper', 'gaffer_nibb'].map((id) => [id, `${G14}/cobalt_delvings/picks/icons/${id}.png`]),
  /* Gallowgate's four drawn heads (b1f45ba; the ox drawn new, black in harness); the Gibbet Crow's is a re-pour of the Carrion Crow's, with its body */
  ...['body_taker', 'resurrection_woman', 'gravedigger_ox', 'hangman_crale'].map((id) => [id, `${G14}/gallowgate/picks/icons/${id}.png`]),
  /* the Charwood's four drawn heads (lane f73f506); the Dead Collier's comes with its re-poured body */
  ...['soot_devil', 'reek', 'char_oak', 'smolder'].map((id) => [id, `${G14}/charwood/picks/icons/${id}.png`]),
  /* the Icehouse's five (lane 10a3fc2, pushed early ahead of the bodies) */
  ...['ice_block', 'ice_cutter', 'sleet_sprite', 'frozen_pikeman', 'coldwell'].map((id) => [id, `${G14}/the_icehouse/picks/icons/${id}.png`]),  /* the Ash Gardens' five (lane a34d18b; the Ash Carrier's f8d8980, a crop of his drawn body until his drawn head lands) */
  ...['ash_briar', 'seed_spitter', 'ash_sower', 'sister_marl', 'ash_carrier'].map((id) => [id, `${G14}/ash_gardens/picks/icons/${id}.png`]),
]);
export const ICONS = Object.freeze([
  ...['buckers_wedge', 'hobbs_salt', 'hurlers_splinter', 'pitch_knot'].map((id) => [id, `${G14}/fell-final/parts/${id}.png`]),
  ['hobbs_crosscut', `${G14}/fell-r2/parts/hobbs_crosscut.png`],
  ...['ancels_censer', 'ancels_ladle', 'boilers_rake', 'brine_crust', 'gull_quill', 'scald_salt'].map((id) => [id, `${G14}/salt-final/parts/${id}.png`]),
  /* the Tanyards' seven (7e3e8fc; flesher_blade read weak, its second handle does not show, kept: one curved knife reads the part) */
  ...['flesher_blade', 'lime_ball', 'pit_rat_tail', 'nose_ring', 'brannocks_tallow', 'oak_bark', 'brannocks_hornbow'].map((id) => [id, `${G14}/the_tanyards/picks/icons/${id}.png`]),
  /* the Lime Kilns' six (a06170e) */
  ...['slag_core', 'burners_rake_tine', 'chalk_heart', 'lime_shroud', 'kiln_door_hinge', 'burnmasters_maul'].map((id) => [id, `${G14}/lime_kilns/picks/icons/${id}.png`]),
  /* Sallow Moss's seven (b52efeb; Sallow's Lantern the healer's staff, an iron lantern on a bog oak pole) */
  ...['wisp_glass', 'peat_brick', 'soldiers_badge', 'hag_spade_head', 'bog_oak_root', 'sallows_cotton', 'sallows_lantern'].map((id) => [id, `${G14}/sallow_moss/picks/icons/${id}.png`]),
  /* the Cobalt Delvings' seven (efe6c99; Nibb's Pickblade a straight notched blade with blue rivets) */
  ...['candle_cap', 'lamp_oil_flask', 'spore_sac', 'prop_root', 'nibbs_ore', 'beetle_shell', 'nibbs_pickblade'].map((id) => [id, `${G14}/cobalt_delvings/picks/icons/${id}.png`]),
  /* Gallowgate's six (b1f45ba; Crale's Drop a black-wood crossbow with an iron stirrup and a knot on the string) */
  ...['oilskin_scarf', 'crossbow_bolt_bundle', 'gibbet_feather', 'ox_yoke_pin', 'crales_noose', 'crales_drop'].map((id) => [id, `${G14}/gallowgate/picks/icons/${id}.png`]),
  ...['soot_knot', 'collier_rake_tine', 'reek_jar', 'char_oak_knot', 'smolder_coal', 'smolders_poker', 'colliers_hood'].map((id) => [id, `${G14}/charwood/picks/icons/${id}.png`]),
  /* the Icehouse's seven (lane 10a3fc2; Coldwell's Daybook a black daybook on an iron chain, Cutter's Mitts wool with leather palms) */
  ...['ice_shard', 'cutters_tongs', 'sleet_ball', 'pikemans_tabard', 'coldwell_key', 'coldwells_daybook', 'cutters_mitts'].map((id) => [id, `${G14}/the_icehouse/picks/icons/${id}.png`]),  /* the Ash Gardens' seven (lane a34d18b; Marl's Billhooks two crossed grey billhooks on green-stained handles) */
  ...['briar_hook', 'spitter_seed', 'sowers_bag', 'carrier_strap', 'marls_thorn_crown', 'marls_billhooks', 'sowers_apron'].map((id) => [id, `${G14}/ash_gardens/picks/icons/${id}.png`]),
  /* the early gaps' three (lane art-gen-2026-12-14, items-gaps/icon-picks.json): Wickstead's Wasp Sting and Farmhouse Crook, Bellstone Cut's Quarry Chain */
  ...['wasp_sting', 'farmhouse_crook'].map((id) => [id, `${G14}/items-gaps/picks/${id}.png`]),
].filter(([id]) => !PICKED.has(id)));
function icon32(id, rel) {
  const img = decodePNG(readFileSync(abs(rel)));
  if (img.width !== 32 || img.height !== 32) throw new Error(id + ' is ' + img.width + 'x' + img.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3];
    if (a !== 0 && a !== 255) throw new Error(id + ' has partial alpha');
    if (a === 255 && !inPalette(img.data[i], img.data[i + 1], img.data[i + 2])) throw new Error(id + ' has an off-palette pixel');
  }
  return encodePNG(img);
}
function copyIcons(list, dir) {
  for (const [id, rel] of list) writeFileSync(abs(`assets/icons-bundle/pixel/${dir}/${id}.png`), icon32(id, rel));
  console.log('  ✓ ' + list.length + ' ' + dir + ' -> assets/icons-bundle/pixel/' + dir);
}

function main(argv) {
  const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
  const id = argv.includes('--id') ? argv[argv.indexOf('--id') + 1] : null;
  const want = (part) => !only || only === part;
  if (want('bodies')) {
    for (const s of ZONE_SHEETS) if (!id || s.id === id) sheet(s);
    for (const b of ZONE_BODIES) {
      if (id && b.id !== id) continue;
      body(b);
      run('import-clips.mjs', ['--id', b.id]);
    }
  }
  if (want('heads') && !id) copyIcons(HEADS, 'heads');
  if (want('icons') && !id) copyIcons(ICONS, 'items');
}

if (isMain(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error('import-zones: ' + (e && e.message || e)); process.exit(2); }
}
