// ════════════════════════════════════════════════════════════════════════
// src/render/motion.js — LESS MOTION: THE DEVICE'S SETTING, OR THE PLAYER'S OWN OVER IT.
//
// The player's pick (src/data/play-switches.js MOTION) stands on <html> as data-motion="on" or "off"; none is the device's own answer
// (prefers-reduced-motion). Code asks motionReduced. The stylesheets ask the device in their @media rules, so a pick answers those rules in
// its place: each rule's condition becomes one that always or never holds, and its own words come back when the pick is Device Setting. A
// sheet that arrives later (a window's, src/shell/lazy-sheet.js) is answered as it loads. With no pick nothing here touches a rule.
// ════════════════════════════════════════════════════════════════════════
const QUERY = '(prefers-reduced-motion: reduce)';
const ASKS = /\(\s*prefers-reduced-motion\s*:\s*(reduce|no-preference)\s*\)/;

/** Whether the player wants less motion. */
export function motionReduced(win) {
  const pick = win && win.document && win.document.documentElement ? win.document.documentElement.getAttribute('data-motion') : null;
  return pick ? pick === 'on' : !!(win && typeof win.matchMedia === 'function' && win.matchMedia(QUERY).matches);
}

const WAS = new WeakMap();   // a rule answered here -> its own condition
let hears = null;            // the document whose late sheets are answered

function answer(rules, pick) {
  for (const r of rules) {
    if (r.media && r.cssRules) {
      const own = WAS.get(r) || r.media.mediaText, m = ASKS.exec(own);
      if (m) {
        WAS.set(r, own);
        const holds = (pick === 'on') === (m[1] === 'reduce');
        const said = !pick ? own : own.replace(m[0], holds ? '(min-width: 0px)' : '(max-width: 0px)');
        if (r.media.mediaText !== said) r.media.mediaText = said;
      }
    }
    if (r.cssRules) answer(r.cssRules, pick);
    if (r.styleSheet) readSheet(r.styleSheet, pick);
  }
}
function readSheet(sheet, pick) { try { answer(sheet.cssRules, pick); } catch (e) { /* another site's sheet: not ours to read */ } }
const answerAll = (doc) => { const pick = doc.documentElement.getAttribute('data-motion'); for (const s of doc.styleSheets) readSheet(s, pick); };
const onLoad = (e) => { const el = e.target; if (el && el.tagName === 'LINK' && el.sheet) readSheet(el.sheet, el.ownerDocument.documentElement.getAttribute('data-motion')); };

/** Stand `pick` ('on', 'off', or null: the device's own) on the page. Writes only a change. */
export function setMotion(doc, pick) {
  const root = doc.documentElement;
  if ((root.getAttribute('data-motion') || null) === (pick || null)) return;
  if (pick) root.setAttribute('data-motion', pick); else root.removeAttribute('data-motion');
  answerAll(doc);
  if (pick && hears !== doc) { hears = doc; doc.addEventListener('load', onLoad, true); }
  else if (!pick && hears) { hears.removeEventListener('load', onLoad, true); hears = null; }
}
