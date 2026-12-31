// tools/lang/not-read.mjs — WORDS IN THE DATA NO PLAYER EVER READS: notes a row keeps for whoever tunes it. [where, why]
// `where` is a place tools/lang/kit.mjs gives: "src/data/items.js ITEMS.bronze_sword.n". tests/lang-pack.mjs fails on a rule that matches nothing.
export const NOT_READ = Object.freeze([
  [/ FORMULA_EXCEPTIONS\./, 'why a monster sits off the stat formula'],
  [/ (ENGINE_SKILL_CONSUMERS|UNREACHABLE_FATES|CODED_SOURCES|CODED_USES)\./, 'the catalogue guard\'s labels'],
  [/ (TRAIT_FIND|SIGNATURE)_DOOR$/, 'the catalogue guard\'s labels'],
  [/\.(xpFit|gpFit|blowCap)\.why$/, 'why a ground\'s pay or a boss\'s blow is fitted'],
  [/ TUTORIAL_ANCHORS\.\w+\.about$/, 'what a tutorial mark points at, for the code\'s reader'],
  [/ TUTORIAL_ANCHORS\./, 'selectors'],
  [/ HUNT_TUTORIAL\.\d+\.hooks\./, 'selectors'],
  [/ PAGES\.\w+\.\d+\.hooks$/, 'selectors: what a tutorial page outlines'],
  [/ FIRE_REFERENCE_DAY\./, 'where a number came from'],
  [/ NO_STORE_PARTNER\./, 'why a supply has no store row'],
  [/ HOTKEYS\.\d+\.code$/, 'a key\'s code'],
  [/ (DISTRICTS|WAYS)\./, 'the town map\'s own notes'],
  [/^src\/data\/credits\.js /, 'names, licences and copyright lines: they stand as their owners write them (src/render/credits.js words the page)'],
  [/^src\/data\/gm-notices\.js /, 'the Announce page\'s starting texts: each holds its three languages itself, and the Discord post is the owner\'s own English (tests/gm-notices-page.mjs NP-8)'],
  [/^src\/data\/gm-events\.js /, 'the Game Master\'s ready events: each holds its three languages itself (tests/gm-events-page.mjs EP-4, EP-8)'],
  [/ ARENA_HOUSE\.\d+\.heroes\.\d+\.name$/, 'the given names of the arena\'s house heroes: a name stands as it is in every language, as a player\'s hero\'s does'],
  [/^src\/data\/grounds\/dens\.js /, 'the tiles a pack stands on, two digits a monster'],
  [/ SANDBOX|sandbox\.js |maps\/index\.js WORLD_MAPS\.sandbox/, 'the art team\'s map'],
]);
