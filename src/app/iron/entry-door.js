// ════════════════════════════════════════════════════════════════════════
// src/app/iron/entry-door.js — THE DOOR TO THE NEW FIRST SCREENS (?ui=iron): their code (./entry.js) and stylesheet come only to a page that draws
// them, beside the game half, so no player with the switch off carries them (tools/build-site.mjs SITE-10). If they do not come, today's screens stand.
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../../render/ui-skin.js';
import { lateImport } from '../../utils/late-import.js';

const STAMP = new URL(import.meta.url).search;
const BODY_URL = new URL('./entry.js', import.meta.url).href + STAMP;
const SHEET_URL = new URL('../../styles/iron-door.css', import.meta.url).href + STAMP;
/** @type {ReturnType<typeof import('./entry.js').createEntry> | null} */
let entry = null;

const sheet = (doc) => new Promise((done, lost) => {
  if (doc.querySelector('link[data-ui-sheet="iron-door"]')) { done(); return; }
  const link = doc.createElement('link');
  link.rel = 'stylesheet'; link.href = SHEET_URL; link.setAttribute('data-ui-sheet', 'iron-door');
  link.onload = () => done(); link.onerror = () => { link.remove(); lost(new Error('iron-door.css')); };
  doc.head.appendChild(link);
});

/** Resolves once `doc` has the first screens its skin draws, or has failed to get them. */
export const loadEntry = (doc) => (entry || !uiIron(doc) ? Promise.resolve() : Promise.all([lateImport(BODY_URL), sheet(doc)])
  .then(([m]) => { entry = entry || m.createEntry(doc.defaultView); }, (e) => { console.error('[entry] the new first screens did not load', e); }));

/** The new first screens while `doc` draws the new interface, else null. */
export const entryOf = (doc) => (uiIron(doc) ? entry : null);
