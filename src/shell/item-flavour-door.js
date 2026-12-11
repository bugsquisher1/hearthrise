// ════════════════════════════════════════════════════════════════════════
// src/shell/item-flavour-door.js — THE ITEMS' FLAVOUR LINES' DOOR (lane/boot-path-cut-2, the town's boot path, SITE-10).
//
// The one-line descriptions (src/data/item-descriptions.js, every item's "what is it" line: the largest table the town carried for a
// single line of a card) load by URL, never with the town: asked once the town is up and the page is idle, and by the first card that
// wants one, whichever comes first. A card drawn before they have come shows no flavour line, as an item with no line does; the
// tooltip's drawn card (src/shell/windows/item-tip.js keeps it by its item) is dropped when they come, so its next show has the line.
// A lost fetch is asked again by the next card after RETRY_MS (src/utils/late-import.js). Display only: words, never a number.
// ════════════════════════════════════════════════════════════════════════
import { lateImport, RETRY_MS } from '../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('../data/item-descriptions.js', import.meta.url).href + new URL(import.meta.url).search;

let lines = null, asking = false, failedAt = -Infinity;

function want() {
  if (lines || asking || Date.now() - failedAt < RETRY_MS) return;
  asking = true;
  lateImport(BODY_URL).then((m) => {
    lines = m.ITEM_DESC;
    asking = false;
    const doc = globalThis.document;
    if (doc) for (const el of doc.querySelectorAll('.hw-tip')) el.removeAttribute('data-for');
  }, () => { asking = false; failedAt = Date.now(); });
}

/** An item's flavour line once the lines have come, else '' (and they are asked for). */
export function flavourLine(id) {
  if (!lines) { want(); return ''; }
  return lines[id] || '';
}

/* the town's page asks for them once it is idle; a test in Node asks through its first card */
const page = globalThis.document && globalThis.location && /^https?:/.test(String(globalThis.location.protocol));
if (page) {
  const idle = /** @type {any} */ (globalThis).requestIdleCallback;
  if (typeof idle === 'function') idle(want, { timeout: 4000 }); else setTimeout(want, 1500);
}
