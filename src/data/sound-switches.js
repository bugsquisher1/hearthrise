// ════════════════════════════════════════════════════════════════════════
// src/data/sound-switches.js — THE SOUND VOLUME AND THE CUE EVENT (the sounds themselves: src/data/sounds.js).
//
//   SOUND_ON        the one switch over every sound. Off until the player asks for it (owner 2026-12-25: "default have it muted"); one who had
//                   already set a volume was listening, and stays on (`heldBy`, src/session/player-switch.js)
//   SOUND_VOLUME    the player's value switch: the volume in whole percents
//   SOUND_CUE       the page event a hunt cue ({ ev, at, heavy }; src/hunt-view/sound-cues.js) or a big find ({ find: a sound's id };
//                   src/shell/alerts.js) raises, and the sound watch plays (src/shell/sound-watch.js)
//
// Apart from src/data/sounds.js because the residue (src/session/residue.js) and the hunt scene read these on the boot
// path, and the sound rows load only with the sound watch, behind an import() (src/shell/watch-doors.js, SITE-10).
// Display only: nothing reads these to gate or spend (CLAUDE.md §6). PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const SOUND_VOLUME = Object.freeze({ field: 'sfxVol', min: 0, max: 100, step: 10, initial: 60 });

export const SOUND_ON = Object.freeze({ field: 'sfxOn', defaultOn: false, heldBy: Object.freeze(['sfxVol', 'sfxFight', 'sfxLoot', 'sfxUi', 'ambVol', 'musVol']) });

export const SOUND_CUE = 'hr-sfx';
