// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/scene-timing.js — HOW LONG THE HUNT SCENE SHOWS EACH THING (moved out of scene.js, v0.3.36; scene.js re-exports it).
// Display clocks only, in ms (and one dim): a corpse, a fade, a floating number, the Level rise. No rule of the game reads them.
// ════════════════════════════════════════════════════════════════════════
export const SCENE_TIMING = Object.freeze({
  deathFadeMs: 400,     // VW-05: colour to a grey corpse
  corpseMs: 3000,       // how long a monster's corpse lies (ART_DIRECTION §11; 10 s beside its living twins read as a duplicate, owner 2026-12-18)
  corpseFadeMs: 400,    // it fades out over its last moment
  corpseDim: 0.45,      // a fallen monster goes this much darker (opaque: the ground never shows through a body): dead at a glance, its blood and bones still seen
  heroCorpseMs: 10000,  // a fallen hero lies longer, at full colour
  hideAlpha: 0.35,      // a monster that hides (src/data/foe-attacks.js `hides`) is still there to be found, faintly
  riseMs: 400,          // a unit a reconcile finds alive after its drawn death fades back in, never pops up
  staleMs: 1000,        // a scene not drawn for this long (another character viewed, a hidden tab) shows no one fall on its return
  floatMs: 1000,        // a floating number's life
  levelMs: 3000,        // "Level 6" over the hero when the server's Level rises (the earned moment)
});
