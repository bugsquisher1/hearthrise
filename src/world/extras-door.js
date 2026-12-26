// src/world/extras-door.js — THE DOOR TO ./extras.js. The town's art asks for it at sign-in (prewarm.js); world-boot.js waits for it with the
// atlas manifests, so no scene is ever made without it. A lost file is asked for again every RETRY_MS until it comes, as the hunting grounds'
// half is (hunt-door.js); a file a new release replaced raises the Reload banner (utils/late-import.js).
import { lateImport, RETRY_MS } from '../utils/late-import.js';

/* at this module's own stamp; not a literal import(), so no preload names it (tests/module-preload.mjs) */
const BODY_URL = new URL('./extras.js', import.meta.url).href + new URL(import.meta.url).search;
let mod = null, coming = null;

/** ./extras.js once it is in, or null. @returns {typeof import('./extras.js')|null} */
export const extras = () => mod;
/** Fetch it, once a page. Resolves when it is in. @returns {Promise<typeof import('./extras.js')>} */
export function loadExtras() {
  const ask = () => lateImport(BODY_URL).then((m) => (mod = m), () => new Promise((again) => setTimeout(again, RETRY_MS + 100)).then(ask));
  return coming = coming || ask();
}
