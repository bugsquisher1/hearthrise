// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/cast-door.js — WHAT THE NEW ACTION BAR ASKS OF A RUNNING HUNT (./cast-view.js), fetched once a hunt runs.
//
// Every answer is null with no hunt running, and the fight's rules it reads come with the hunt's own engine (src/session/live-link.js). Asked by the
// bar's own files, it put 69 KB of them on every computer's first load. Until it has come each answer is null too: the bar then shows the
// numbers it shows in town, and its next tick asks again.
// ════════════════════════════════════════════════════════════════════════
import { supplyOn } from '../core/hunt/amount.js';
import { lateImport } from '../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('./cast-view.js', import.meta.url).href + new URL(import.meta.url).search;
/** @type {typeof import('./cast-view.js') | null} */
let body = null;
let coming = false;

/* The module while `live` (live-engine.js) runs a hunt, else null. A lost file is asked for again by a later tick (utils/late-import.js). */
function of(live) {
  if (!live || !live.peek || !live.peek()) return null;
  if (!body && !coming) { coming = true; lateImport(BODY_URL).then((m) => { body = m; }, () => { coming = false; }); }
  return body;
}

export function castView(live, unit, id, version, pm) { const m = of(live); return m && m.castView(live, unit, id, version, pm); }
export function cooldownOf(live, unit, id) { const m = of(live); return m && m.cooldownOf(live, unit, id); }
export function filledOf(live, unit, id) { const m = of(live); return m && m.filledOf(live, unit, id); }
export function restores(live, unit, stat, n) { const m = of(live); return m && m.restores(live, unit, stat, n); }
export function conditionsNow(live, unit, sl) { const m = of(live); return m && m.conditionsNow(live, unit, sl); }

/** What a food or a drink of `n` restores before the hunt (cast-view.js restores is a running one's): to a hero of `level` on ground `hunt`. The
    engine's own rule on every Risk; `n` itself on a ground off the scale. */
export const restoresOn = (hunt, level, stat, n) => supplyOn({ world: { risk: 'steady' }, ground: { id: hunt } }, { heroLv: level }, stat, n);
