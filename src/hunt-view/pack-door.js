// src/hunt-view/pack-door.js: THE DOOR TO ./pack-life.js. A hunt's scene asks for it, and the page does once it is idle in town, so a hunt started
// there has it and the town never waits for it. Until it is in, a pack stands on its own tiles. Lost on the way, the next scene asks again.
import { lateImport } from '../utils/late-import.js';

/* at this module's own stamp; not a literal import(), so no preload names it (tests/module-preload.mjs) */
const BODY_URL = new URL('./pack-life.js', import.meta.url).href + new URL(import.meta.url).search;
let mod = null, coming = null;
/** Fetch it. Resolves when it is in, or lost. */
export const loadPacks = () => (coming = coming || lateImport(BODY_URL).then((m) => { mod = m; }, () => { coming = null; }));

/** A scene's own packs at rest (pack-life.js createPackLife). */
export function packLife() {
  let life = null;
  const now = () => life || (life = mod && mod.createPackLife());
  loadPacks();
  return {
    of: (u, p, at, o) => (now() ? life.of(u, p, at, o) : null), ahead: (hero, at) => (now() ? life.ahead(hero, at) : null),
    delete: (u) => !!life && life.delete(u), keys: () => (life ? life.keys() : [].values()), get size() { return life ? life.size : 0; },
  };
}
if (typeof window !== 'undefined' && window.requestIdleCallback) window.requestIdleCallback(() => { setTimeout(loadPacks, 3000); });
