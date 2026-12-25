// ════════════════════════════════════════════════════════════════════════
// src/social/friend-more.js — WHAT THE NEW FRIENDS AND PROFILE WINDOWS ASK OF THE SERVER ABOUT ONE PLAYER (1650-friend-marks.sql): their heroes, and
// this account's own star and note on them. Its own file, so the town's load never carries it: only the windows' new bodies import it.
//
//   heroesOf(account, id)              a player's heroes, [{ slot, name, level, role, weapon, outfit, dye }], or null until the answer is in
//   askHeroes(account, id, now, done)  hr_friend_heroes, once a picked row and kept HEROES_MS: a friend's, or the one hero a request names
//   mark(account, id, { favorite?, note? })  hr_friend_mark; its answer is applied to the list, nothing is read again
// ════════════════════════════════════════════════════════════════════════
import { askVia } from '../session/intent-ledger.js';
import { dyeKeyOf } from '../data/outfits.js';
import { NOTE_MAX } from './friends.js';

const HEROES_MS = 60000;
const ID = /^[a-z0-9_]{1,40}$/;
const idOf = (v) => (typeof v === 'string' && ID.test(v) ? v : null);
/* an account -> a player's id -> { at, list, asking } */
const HELD = new WeakMap();
const heldOf = (account) => { let m = HELD.get(account); if (!m) HELD.set(account, m = new Map()); return m; };

/* One hero as the server names it: outfit null is its role's own look. */
function heroOf(h) {
  if (!h || !Number.isInteger(h.slot) || h.slot < 0 || h.slot > 5) return null;
  return { slot: h.slot, name: typeof h.name === 'string' ? h.name.trim().slice(0, 24) : '', level: Number.isInteger(h.level) ? h.level : null, role: idOf(h.role), weapon: idOf(h.weapon), outfit: idOf(h.outfit), dye: dyeKeyOf(h.colors) };
}

export function heroesOf(account, id) { const h = heldOf(account).get(id); return h ? h.list : null; }

export function askHeroes(account, id, now, done) {
  const held = heldOf(account), had = held.get(id), list = had ? had.list : null;
  if (had && (had.asking || now - had.at < HEROES_MS)) return;
  const keep = (l) => { held.set(id, { at: now, list: l, asking: false }); };
  held.set(id, { at: now, list, asking: true });
  askVia(account, 'friend_heroes', async () => {
    const ans = await account.server.rpc('hr_friend_heroes', { p_target: String(id) }), b = ans.body, ok = !!(ans.ok && b && b.ok === true && Array.isArray(b.heroes));
    keep(ok ? b.heroes.slice(0, 6).map(heroOf).filter(Boolean) : list);
    return { ok };
  }).then(done, () => keep(list));
}

export function mark(account, id, o) {
  return askVia(account, 'friend_mark', async () => {
    const ans = await account.server.rpc('hr_friend_mark', { p_target: String(id), p_favorite: typeof o.favorite === 'boolean' ? o.favorite : null,
      p_note: typeof o.note === 'string' ? o.note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX) : null });
    const b = ans.body;
    if (!(ans.ok && b && b.ok === true)) return { ok: false, error: (b && typeof b.error === 'string' && b.error) || ans.error || 'refused' };
    account.social.friends.marked(id, b);
    return { ok: true };
  });
}
