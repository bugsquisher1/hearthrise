// ════════════════════════════════════════════════════════════════════════
// src/session/storage-chests.js — STORAGE CHESTS THAT HOLD THEIR OWN ITEMS (1540-storage-chests-apart.sql; owner, 2026-12-22): READ, PUT, NAME.
//
//   chestStoreOf(cs)                     the account's chests off the server's `depot`: which are built, what each holds and is called, the next one
//   putInChest(account, cs, chest, o)    hr_storage_chest_put: stored stacks (`items`) and the account's free or stored Rares (`pieces`) into one
//                                        chest, all or none. In town for stacks, any time for Rares.
//   nameChest(account, cs, chest, name)  hr_storage_chest_name: 3 to 20 characters; null restores the chest's own name
// Both answer the envelope (rule 11), taken as the character. A kind the section does not place is in the starter chest. A server before that file
// sends no `in`: `apart` is false then, and Storage reads as the one shared space it is.
// ════════════════════════════════════════════════════════════════════════
import { chestLadder } from './home-sections.js';
import { accountSection } from './item-sections.js';
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

/** The chest every account has, by the server's word for it. */
export const STARTER = 'starter_chest';
const CHEST = /^[a-z0-9_]{1,40}$/, ITEM = /^[a-z0-9_]{1,64}$/, PIECE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PUT_MAX = 200;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * The account's Storage: { apart, used, cap, reserved, chests, next, chestOf }, or null while unread. `chests` in the server's order, the starter
 * first: { id, own (its own name, null for the starter's), name (the player's, or null), cap, built }; `next` the one that can be built after them
 * (chestLadder's row), or null; `chestOf(item)` the chest a stored kind is in. Pure.
 */
export function chestStoreOf(cs) {
  const d = accountSection(cs, 'depot'), l = chestLadder(d);
  if (!l) return null;
  const names = isObj(d.names) ? d.names : {}, where = new Map();
  if (isObj(d.in)) for (const [chest, items] of Object.entries(d.in)) if (CHEST.test(chest) && Array.isArray(items)) for (const i of items) where.set(i, chest);
  const named = (id) => (typeof names[id] === 'string' && names[id].trim() ? names[id].trim().slice(0, 20) : null);
  const built = l.chests.filter((c) => c.built);
  const chests = [{ id: STARTER, own: null, name: named(STARTER), cap: l.cap - built.reduce((n, c) => n + c.stacks, 0), built: true }]
    .concat(l.chests.map((c) => ({ id: c.chest, own: c.name, name: named(c.chest), cap: c.stacks, built: c.built })));
  const here = new Set(built.map((c) => c.chest));
  return { apart: isObj(d.in), used: l.used, cap: l.cap, reserved: Number.isSafeInteger(d.reserved) && d.reserved > 0 ? d.reserved : 0, chests, next: l.next,
    chestOf: (item) => { const c = where.get(item); return c && here.has(c) ? c : STARTER; } };
}

/* ONE ask answered with the envelope, taken like a load; a refusal re-reads once, since the screen was behind the server */
function ask(account, cs, verb, send, reword) {
  if (!account || !account.server || !cs || cs.status === 'closed') return Promise.resolve({ ok: false, error: 'bad_intent', verb });
  return askVia(cs, verb, async () => {
    const ans = await send(account.server), b = ans && isObj(ans.body) ? ans.body : {};
    if (ans && ans.ok && b.ok === true) { if (cs.status !== 'closed') await cs.load(b); return { ok: true }; }
    const r = refusalOf(ans || {});
    await afterRefusal(cs, ans);
    return Object.assign(r, { verb }, reword ? reword(b) : null);
  });
}

const list = (v, shape) => (Array.isArray(v) && v.every((x) => shape.test(String(x))) && new Set(v).size === v.length ? v : null);

/** Stored stacks and Rares into one chest. @param {{ items?: string[], pieces?: string[] }} o ids */
export function putInChest(account, cs, chest, o) {
  const items = list(o.items || [], ITEM), pieces = list(o.pieces || [], PIECE), n = items && pieces ? items.length + pieces.length : 0;
  if (!CHEST.test(String(chest)) || n < 1 || n > PUT_MAX) return Promise.resolve({ ok: false, error: 'bad_intent', verb: 'storage_chest_put' });
  return ask(account, cs, 'storage_chest_put', (server) => server.rpc('hr_storage_chest_put', { p_slot: cs.slot, p_chest: chest, p_items: items, p_pieces: pieces }));
}

/** Name a chest, or give it back its own name (null). A name the server's list refuses answers `name_blocked`, one of the wrong shape `bad_name`. */
export function nameChest(account, cs, chest, name) {
  if (!CHEST.test(String(chest)) || !(name === null || (typeof name === 'string' && name.length <= 20))) return Promise.resolve({ ok: false, error: 'bad_name', verb: 'storage_chest_name' });
  return ask(account, cs, 'storage_chest_name', (server) => server.rpc('hr_storage_chest_name', { p_slot: cs.slot, p_chest: chest, p_name: name }),
    (b) => (b.reason === 'blocked' || b.reason === 'reserved' ? { error: 'name_blocked' } : null));
}
