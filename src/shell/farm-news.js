// ════════════════════════════════════════════════════════════════════════
// src/shell/farm-news.js — THE FIELD IS READY, SAID ONCE (new-player test 2026-12-22: only the Farm window said a crop was ripe).
//
// The alert centre (src/shell/alerts.js) asks news(cs) on every change of a character's record. The field is the ACCOUNT's (farm-sections.js), so
// four heroes' envelopes hold four copies: only the newest one read, by the server's clock (`now`), is judged. When plots stand ready where none
// did, ONE line says how many (kind 'crops', src/data/alerts.js) with Open Farm; once the field has none ready the line goes and the next batch is news
// again. Told once a page: a reload with crops still standing tells it again, as the asks that wait do (alerts.js WAITS).
// THE COUNTDOWN ASKS, NEVER TELLS: with nothing ready, dueMs says when the server's own seconds run out, and the centre then reads the hero once.
// Only that answer raises the line. Display only.
//   cropWatch()   { news(cs), standing(), dueMs(cs) } per alert centre
// ════════════════════════════════════════════════════════════════════════
import { farmFieldOf } from '../session/farm-sections.js';
import { t } from '../render/player-text.js';

/** One watcher per alert centre. */
export function cropWatch() {
  let newest = -Infinity, batch = 0, up = false;
  const timed = new WeakSet();   // the sections whose countdown is set: an envelope that carries the same one never starts it again
  const plotsOf = (cs) => { const f = farmFieldOf(cs); return f ? [...f.plots.values()] : null; };
  return {
    /** The line this record raises, or null. */
    news(cs) {
      const plots = plotsOf(cs), at = Date.parse(String(cs.read('now')));
      if (!plots || !(at >= newest)) return null;
      newest = at;
      const ready = plots.filter((p) => p.ready).length;
      if (!ready || up) { up = ready > 0; return null; }
      up = true;
      return { id: 'crops:' + (++batch), kind: 'crops', session: null, text: t('heroes.crops_ready', { count: ready }) };
    },
    /** Does the field still hold a ready crop? */
    standing: () => up,
    /** Milliseconds until the first growing plot is due, once a field section; null while a crop stands ready, nothing grows or it is set already. */
    dueMs(cs) {
      const plots = plotsOf(cs), raw = cs.read('farm_land');
      if (!plots || timed.has(raw)) return null;
      timed.add(raw);
      return !plots.length || plots.some((p) => p.ready) ? null : Math.min(...plots.map((p) => p.readyInS)) * 1000;
    },
  };
}
