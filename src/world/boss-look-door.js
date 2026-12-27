// src/world/boss-look-door.js — THE DOOR TO ./render/boss-look.js (a boss's enrage and Captain Hask's death, drawn). The first frame that holds one asks
// for it, so a hunt with no boss, and the town, never fetch it. Until it is in, the boss is drawn plain. Lost on the way, the next such frame asks again.
import { lateImport } from '../utils/late-import.js';

/* at this module's own stamp; not a literal import(), so no preload names it (tests/module-preload.mjs) */
const BODY_URL = new URL('./render/boss-look.js', import.meta.url).href + new URL(import.meta.url).search;
let mod = null, coming = null;
/** Fetch it. Resolves when it is in, or lost. */
export const loadBossLook = () => (coming = coming || lateImport(BODY_URL).then((m) => { mod = m; }, () => { coming = null; }));
/** ./render/boss-look.js once it is in, or null. @returns {typeof import('./render/boss-look.js')|null} */
export const bossLook = () => { if (!mod) loadBossLook(); return mod; };
