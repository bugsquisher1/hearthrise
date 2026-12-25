// ════════════════════════════════════════════════════════════════════════
// src/data/slayer-titles.js — THE BESTIARY'S SLAYER TITLES: one title a creature, earned by its Slayer rank (owner-approved 2026-12-22: the ranks
// pay in looks alone).
//
// A row for every creature that lives on an open ground, so a new ground brings its own. The kills are the creature's Slayer rank (src/data/
// mastery.js: 10,000, a boss 1,000) and the price is 0: hr_title_buy counts them, and gives the title (1678-slayer-titles.sql). The five titles
// gold buys and Call Out's two prizes are src/data/titles.js; tools/gen-title-catalogue.mjs writes all of them to the one server catalogue.
//
//   { "slayer_<monster>": { words, price: 0, kills, monsters: [id] } }, words as they stand beside a hero's name ("the Gray Wolf Slayer")
// Kept out of the edge bundle: nothing under src/core or the edge imports it. PURE ESM.
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS } from './monsters.js';
import { OPEN_GROUNDS } from './hunt-grounds.js';
import { MASTERY, masteryKills } from './mastery.js';

const RANK = MASTERY.findIndex((r) => r.id === 'slayer');
/* one of a kind, so the title names the creature itself: "the Slayer of Old Grayjaw" */
const ONE = Object.freeze({
  grayjaw: 'Old Grayjaw', rook_poacher: 'Rook', chief_coppercap: 'Chief Coppercap', sister_marl: 'Sister Marl', sergeant_brill: 'Sergeant Brill', smolder: 'Smolder',
  gaffer_nibb: 'Gaffer Nibb', hangman_crale: 'Hangman Crale', captain_hask: 'Captain Hask', old_sallow: 'Old Sallow', coldwell: 'Coldwell', mother_brannock: 'Mother Brannock',
  sir_yew: 'Sir Yew', the_old_furnace: 'the Old Furnace', foreman_hobb: 'Hobb', pan_priest_ancel: 'Ancel',
});
/* a name that doesn't stand before "Slayer" as it is written */
const SAID = Object.freeze({ gnawler: 'Gnawler', the_burnmaster: 'Burnmaster', hasks_lookout: 'Lookout', the_landlord: 'Landlord' });

export const slayerTitleId = (monster) => 'slayer_' + monster;
/** A title by itself, as a heading or a row says it: "Gray Wolf Slayer". */
export const titleName = (words) => words.replace(/^the /, '');

const ids = [...new Set(Object.values(OPEN_GROUNDS).flatMap((g) => g.pockets.flatMap((p) => [...p.spawns, ...(p.pack || [])].map((s) => s.monster))))];
export const SLAYER_TITLES = Object.freeze(Object.fromEntries(ids.map((id) => {
  const name = ONE[id] ? 'Slayer of ' + ONE[id] : (SAID[id] || MONSTERS[id].name) + ' Slayer';
  return [slayerTitleId(id), Object.freeze({ words: 'the ' + name, price: 0, kills: masteryKills(id)[RANK], monsters: Object.freeze([id]) })];
})));
