// ════════════════════════════════════════════════════════════════════════
// src/data/mounts.js — THE TOWN MOUNTS (owner, 2026-12-14: town only, only while moving, never on the battlefield).
//
// A mount is a look: it gives no speed, no stat and no reward. One purchase serves every hero of the account; each hero rides one or none.
// The server's catalogue is generated from this file (tools/gen-mounts.mjs → supabase/migrations/1617-mounts-dear-catalogue.generated.sql), and
// the client shows only what the server's `mounts` section names. A mount is a long-term goal (owner,
// 2026-12-22: "way more expensive"): its price is hours of one hero's wage at a Level, as a list price (wage.js), so it moves with the pay.
// A mount's art: art/world/mounts/mount_<id> (src/data/world/atlas-sets.js MOUNT_SETS), its seat in that atlas's manifest (`seats`).
// ════════════════════════════════════════════════════════════════════════
import { wageListPrice } from './wage.js';

const row = (id, name, hours, level) => Object.freeze({ id, name, price: wageListPrice(hours * 1000, level) });
export const MOUNTS = Object.freeze([
  row('bellstone_ram', 'Bellstone Ram', 180, 20),    // 2,500,000
  row('mosslight_elk', 'Mosslight Elk', 365, 60),    // 6,000,000
  row('hold_charger', 'Hold Charger', 625, 100),     // 12,000,000
  row('war_bull', 'War Bull', 1065, 150),            // 25,000,000
]);
const BY_ID = new Map(MOUNTS.map((m) => [m.id, m]));

/** The mount `id` names, or null. */
export const mountOf = (id) => (typeof id === 'string' && BY_ID.get(id)) || null;
/** A mount id as the server sent it, or null when it names none this build has. */
export const mountKeyOf = (id) => (mountOf(id) ? id : null);
/** The world sprite of mount `id`, or null. */
export const mountSprite = (id) => (mountOf(id) ? 'mount_' + id : null);
