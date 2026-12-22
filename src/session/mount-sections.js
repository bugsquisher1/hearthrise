// ════════════════════════════════════════════════════════════════════════
// src/session/mount-sections.js — THE TOWN MOUNTS, READ SAFELY (1569-mounts.sql hr_mounts_view).
//
// PURE. { owned: [ids], riding: id | null, mounts: [{ id, name, price }] } from the `mounts` section, or null when the server sent none (the
// `mounts` switch is off: nothing of a mount is shown or sold). Every id and price is the server's; a mount this build has no row for is left out.
// ════════════════════════════════════════════════════════════════════════
import { mountOf } from '../data/mounts.js';

/** This account's mounts and the one hero `cs` rides, or null with no section. */
export function mountsOf(cs) {
  const m = cs && typeof cs.read === 'function' ? cs.read('mounts') : null;
  if (!m || typeof m !== 'object' || !Array.isArray(m.owned) || !Array.isArray(m.mounts)) return null;
  const owned = m.owned.filter(mountOf);
  return {
    owned, riding: owned.includes(m.riding) ? m.riding : null,
    mounts: m.mounts.filter((r) => r && mountOf(r.mount) && Number.isSafeInteger(r.price) && r.price > 0).map((r) => ({ id: r.mount, name: mountOf(r.mount).name, price: r.price })),
  };
}
