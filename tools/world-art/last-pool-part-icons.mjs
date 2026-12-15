#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/last-pool-part-icons.mjs — THE FIVE LAST-POOL GROUNDS' PARTS AND NAMED PIECES: PLACEHOLDER ICONS, RE-DYED FROM SHIPPED
// ONES (the designer, 2026-12-15; with their five Signatures; the Tanyards, the Lime Kilns, Sallow Moss, the Cobalt Delvings and Gallowgate, all staged). The Art
// Director judges each and replaces it with bespoke art when its ground's art lands (art/briefs/ground-<id>.txt draws every part icon);
// then its row leaves this script.
//
// Every ITEMS key needs a 32x32 pixel icon (tests/pixel-icons.mjs). Each is a shipped icon's shape re-dyed by rank into a ramp of the
// locked palette (step-tier-icons.mjs dye) that reads its story, never its source's own ramp (the duplicate rule). Read ROWS: id, the
// shipped icon its shape is, the ramp its colour is.
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/last-pool-part-icons.mjs     write the PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { encodePNG } from './png.mjs';
import { dye, RAMPS } from './step-tier-icons.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');

/* id -> [the shipped icon its shape is, the ramp its colour is] */
const ROWS = Object.freeze({
  /* the Tanyards */
  pit_rat_tail: ['rat_tail', 'rowan'],               // a pit rat's tail, stained with tan liquor
  flesher_blade: ['skulkers_shiv', 'wolfram'],       // the curved knife that scrapes hides
  lime_ball: ['sticky_core', 'cerecloth'],           // a ball of quicklime, pale gray
  nose_ring: ['pike_band', 'ember'],                 // the yard bull's iron ring, rusted red
  brannocks_tallow: ['coppercaps_tallow', 'dawn'],   // Mother Brannock's rendered fat
  oak_bark: ['maple_plank', 'juniper'],              // a strip of tanning bark
  brannocks_hornbow: ['longbow', 'rowan'],           // Mother Brannock's horn bow
  /* the Lime Kilns */
  slag_core: ['slagheart_core', 'cobalt'],           // a kiln mote's cooled heart
  burners_rake_tine: ['rake_tine', 'wolfram'],       // a lime burner's rake prong
  lime_shroud: ['paupers_shroud', 'cerecloth'],      // a wight's lime-white wrap
  chalk_heart: ['emberheart', 'cerecloth'],             // a chalk golem's pale heart
  kiln_door_hinge: ['wagon_pin', 'rowan'],           // the Burnmaster's kiln door hinge
  burnmasters_maul: ['stone_maul', 'ember'],         // the Burnmaster's named maul
  /* Sallow Moss */
  peat_brick: ['coal', 'juniper'],                   // a cut brick of peat
  soldiers_badge: ['torn_company_badge', 'duskweave'], // a drowned soldier's badge, bog-dark
  wisp_glass: ['wraithglass_drops', 'dawn'],         // a marsh light's glass
  hag_spade_head: ['old_ash_rake', 'duskweave'],     // the moss hag's peat spade
  bog_oak_root: ['mosslight_tendril', 'juniper'],    // a root of black bog oak
  sallows_cotton: ['stolen_fleece', 'cerecloth'],    // Old Sallow's bog cotton
  sallows_lantern: ['first_keepers_staff', 'dawn'],  // Sallow's Lantern, a healer's staff
  /* the Cobalt Delvings */
  candle_cap: ['the_cold_candle', 'cobalt'],         // a kobold's candle hat
  beetle_shell: ['void_chitin', 'cobalt'],           // a cobalt beetle's back
  spore_sac: ['venom_sac', 'dawn'],                  // a blue cap's spores
  lamp_oil_flask: ['mirewort_drops', 'ember'],       // a lamper's oil
  prop_root: ['duskwood_log', 'eelskin'],              // a vein creeper's root, thick as a pit prop
  nibbs_ore: ['seam_jasper', 'cobalt'],              // Gaffer Nibb's blue ore
  nibbs_pickblade: ['mithril_sword', 'cobalt'],      // Nibb's named sword
  /* Gallowgate */
  oilskin_scarf: ['sweeps_coat_bundle', 'eelskin'],      // a body taker's oilskin scarf
  gibbet_feather: ['crow_quill', 'wolfram'],         // a gibbet crow's feather
  crossbow_bolt_bundle: ['iron_bolts', 'wolfram'],   // the resurrection woman's bolts
  ox_yoke_pin: ['barrow_nail', 'rowan'],             // the gravedigger ox's yoke pin
  crales_noose: ['snare_wire', 'juniper'],           // Hangman Crale's noose
  crales_drop: ['drovers_crossbow', 'wolfram'],      // Crale's Drop, his named ranged piece
  /* the five grounds' Signatures (src/data/signatures.js batch 6; ITEM_ART_AHEAD until their ITEMS rows land with the drop) */
  fleshers_strop: ['dragonhide_belt', 'rowan'],      // Mother Brannock's honing strop
  burnmasters_tally: ['ledger_leaf', 'ember'],       // the Burnmaster's tally of the burned
  sallows_wreath: ['mosslight_clump', 'dawn'],       // Old Sallow's bog cotton wreath
  kobold_idol: ['goblin_totem', 'cobalt'],           // Gaffer Nibb's idol
  grave_lantern: ['the_cold_candle', 'wolfram'],     // Hangman Crale's lantern
});
/** id -> () => the icon. */
export const DRAW = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, [src, ramp]]) => {
  if (!RAMPS[ramp]) throw new Error('last-pool-part-icons: ' + id + ' names no ramp ' + ramp);
  return [id, () => dye(src, RAMPS[ramp])];
})));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('last-pool-part-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
