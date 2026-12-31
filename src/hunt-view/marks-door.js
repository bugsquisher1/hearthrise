// src/hunt-view/marks-door.js: THE DOOR TO ../render/late-marks.js, as pack-door.js is a pack's. A hunt's scene asks for it, and the page does once it is idle in town, so a
// hunt started there has it and the town never waits for it. Until it is in, these pictures draw nothing. Lost on the way, the next scene asks again.
import { lateImport } from '../utils/late-import.js';

/* at this module's own stamp; not a literal import(), so no preload names it (tests/module-preload.mjs) */
const BODY_URL = new URL('../render/late-marks.js', import.meta.url).href + new URL(import.meta.url).search;
let mod = null, coming = null;
/** Fetch it. Resolves when it is in, or lost. */
export const loadMarks = () => (coming = coming || lateImport(BODY_URL).then((m) => { mod = m; }, () => { coming = null; }));

/** The painter `name` of late-marks.js: its pixels, or none until the file is in. @param {string} name @returns {(...args: any[]) => any[]} */
export const late = (name) => (...args) => (mod ? mod[name](...args) : []);
if (typeof window !== 'undefined' && window.requestIdleCallback) window.requestIdleCallback(() => { setTimeout(loadMarks, 3000); });
