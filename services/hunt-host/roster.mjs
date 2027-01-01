// ============================================================================
// services/hunt-host/roster.mjs — WHICH HUNT GOES TO WHICH PROCESS, AND WHEN. No clock, database or process of its own: main.mjs passes them.
//
// Every ask renews the one lease (4100-hunt-host-lease.sql hr_hunt_host_due) and names the hunts due. A hunt is out to one process at a
// time; one whose save failed waits FAULT_MS before it is tried again, so a broken party never holds the rest up.
// ============================================================================
export const FAULT_MS = 30000;

export function createRoster({ perWorker = 2, now = Date.now } = {}) {
  /* instance -> worker · instance -> sent at · instance -> free again at · worker -> hunts out */
  const out = new Map(), since = new Map(), rest = new Map(), load = new Map(), resting = new Set();
  let queue = [], held = false;
  const counts = { saves: 0, nothing: 0, failed: 0, lost: 0, reasons: Object.create(null) };
  const give = (inst) => { const w = out.get(inst); out.delete(inst); since.delete(inst); if (load.has(w)) load.set(w, load.get(w) - 1); };
  return {
    counts,
    get held() { return held; },
    get out() { return out.size; },
    get waiting() { return queue.length; },
    join(w) { load.set(w, 0); },
    /** No new hunts for this process; it is done once what it has out is back (`idle`). */
    retire(w) { resting.add(w); },
    idle() { return [...resting].filter((w) => !load.get(w)); },
    /** A process ended: what it had out is free at once. Its save landed or it did not; the next ask's due list knows. */
    gone(w) { load.delete(w); resting.delete(w); for (const [i, x] of out) if (x === w) { out.delete(i); since.delete(i); counts.lost += 1; } },
    /** The database's answer to an ask. Without the lease nothing new goes out. */
    due(ans) {
      held = !!(ans && ans.held);
      const t = now();
      for (const [i, at] of rest) if (at <= t) rest.delete(i);
      queue = held ? ans.due.filter((d) => !out.has(d.instance) && !rest.has(d.instance)) : [];
    },
    /** The next hunt and the least busy process with room, or null. */
    next() {
      if (!queue.length) return null;
      let best = null;
      for (const [w, n] of load) if (n < perWorker && !resting.has(w) && (best === null || n < load.get(best))) best = w;
      if (best === null) return null;
      const hunt = queue.shift();
      out.set(hunt.instance, best); since.set(hunt.instance, now()); load.set(best, load.get(best) + 1);
      return { worker: best, hunt };
    },
    /** The processes with a hunt out longer than `ms`. */
    stuck(ms) { return [...new Set([...since].filter(([, at]) => now() - at > ms).map(([i]) => out.get(i)))]; },
    done(w, instance, v) {
      if (out.get(instance) !== w) return;
      give(instance);
      const k = v.outcome === 'paid' ? 'saves' : v.outcome === 'nothing' || v.outcome === 'none' ? 'nothing' : 'failed';
      counts[k] += 1;
      if (k !== 'saves' && v.reason) counts.reasons[v.reason] = (counts.reasons[v.reason] || 0) + 1;
      if (k === 'failed' && v.reason !== 'session_moved') rest.set(instance, now() + FAULT_MS);
    },
  };
}
