// src/world/extras-door.js — THE DOOR TO ./extras.js. world-boot.js waits for it with the first scene's sheets, so every scene is made with it.
// Lost on the way, the town shows its tiles, its workers stay at their stands and heroes wear no edge; the next scene made ready asks again.
import { lateImport } from '../utils/late-import.js';

const BODY_URL = new URL('./extras.js', import.meta.url).href + new URL(import.meta.url).search;
let mod = null, coming = null;

/** ./extras.js once it is in, or null. @returns {typeof import('./extras.js')|null} */
export const extras = () => mod;
/** Fetch it. Always resolves. @returns {Promise<void>} */
export function loadExtras() {
  return mod ? Promise.resolve() : coming = coming || lateImport(BODY_URL).then((m) => { mod = m; }, (e) => { console.warn('[world] the late half did not load', e && e.message); }).then(() => { coming = null; });
}
