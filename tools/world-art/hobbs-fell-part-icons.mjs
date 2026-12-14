#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/hobbs-fell-part-icons.mjs — HOBB'S FELL'S AND THE SALTINGS' PARTS AND NAMED PIECES: PLACEHOLDER ICONS, RE-DYED FROM SHIPPED ONES
// (the designer, 2026-12-14; the Art Director judges each and replaces it with bespoke art when each ground's art lands).
//
// Every ITEMS key needs a 32x32 pixel icon (tests/pixel-icons.mjs). Each part is a shipped part's shape re-dyed by rank into a ramp of
// step-tier-icons.mjs, so it reads as its own thing on the palette until the art lane draws it:
//   buckers_wedge      the Barge Nail in wolfram gray (an iron splitting wedge)
//   pitch_knot         the Ford Weed in juniper brown-green (a knot of pitch pine)
//   hound_collar       the Kennel Tag in cobalt (a spiked iron collar)
//   hurlers_splinter   the Rake Tine in rowan red-brown (a long pine splinter)
//   hobbs_salt         the Grave Dust in cerecloth's pale gray (a bag of salt)
//   hobbs_crosscut     the Mithril Sword in ember red (Hobb's named sword, a bane on the dead)
//   brine_crust        the Sluice Crust in samite white (a cold salt plate)       the Saltings, from here down
//   gull_quill         the Crow Quill in dawn (a salt-stiff gull quill)
//   scald_salt         the Sluice Crust in ember (hot spat salt)
//   boilers_rake       the Pike Ferrule in drakehide (an iron rake head)
//   ancels_ladle       the Warrant Seal in archmage (a brass ladle)
//   ancels_censer      the Yew Wand in ember (Ancel's named wand, a bane on men)
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/hobbs-fell-part-icons.mjs     write the twelve PNGs into assets/icons-bundle/pixel/items/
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
  buckers_wedge: ['barge_nail', 'wolfram'],
  pitch_knot: ['ford_weed', 'juniper'],
  hound_collar: ['kennel_tag', 'cobalt'],
  hurlers_splinter: ['rake_tine', 'rowan'],
  hobbs_salt: ['grave_dust', 'cerecloth'],
  hobbs_crosscut: ['mithril_sword', 'ember'],
  brine_crust: ['sluice_crust', 'samite'],
  gull_quill: ['crow_quill', 'dawn'],
  scald_salt: ['sluice_crust', 'ember'],
  boilers_rake: ['pike_ferrule', 'drakehide'],
  ancels_ladle: ['warrant_seal', 'archmage'],
  ancels_censer: ['yew_wand', 'ember'],
});
/** id -> () => the icon. */
export const DRAW = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, [src, ramp]]) => {
  if (!RAMPS[ramp]) throw new Error('hobbs-fell-part-icons: ' + id + ' names no ramp ' + ramp);
  return [id, () => dye(src, RAMPS[ramp])];
})));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('hobbs-fell-part-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
