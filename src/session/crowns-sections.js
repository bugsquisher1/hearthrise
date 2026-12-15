// ════════════════════════════════════════════════════════════════════════
// src/session/crowns-sections.js — THE ACCOUNT'S CROWNS AND THE CROWNS STORE, READ SAFELY (1251-crowns-book.sql hr_crowns_view).
//
// PURE. Reads the `crowns` section (the same on every hero of the account) and answers in the shape the Shop's Wardrobe draws, or null
// when the server sent none (no price, no balance, nothing to buy):
//   { open, balance, owned: Set<look>, store: Map<look, { item, crowns }>, perDay, today }
// Every number is the server's and is REPLACED by each envelope (CLAUDE.md §6). `open` is the server's switch for this account: while it
// is not exactly true the Wardrobe shows no price at all. A malformed field reads as unknown, which turns Keep off.
// ════════════════════════════════════════════════════════════════════════
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const LOOK = /^[a-z0-9_]{1,32}$/;
const ITEM = /^[a-z0-9_]{1,40}$/;
const READ = new WeakMap();

/** `crowns` as the Wardrobe draws it, or null with no section. */
export function crownsOf(cs) {
  const c = cs && typeof cs.read === 'function' ? cs.read('crowns') : null;
  if (!isObj(c)) return null;
  let r = READ.get(c);
  if (r) return r;
  const store = new Map();
  for (const s of Array.isArray(c.store) ? c.store : []) {
    if (isObj(s) && s.kind === 'look' && LOOK.test(String(s.look)) && ITEM.test(String(s.item)) && count(s.crowns) && !store.has(s.look)) {
      store.set(s.look, Object.freeze({ item: s.item, crowns: s.crowns }));
    }
  }
  r = Object.freeze({
    open: c.open === true,
    balance: count(c.balance),
    owned: new Set(Array.isArray(c.owned) ? c.owned.filter((l) => LOOK.test(String(l))) : []),
    store,
    perDay: count(c.per_day),
    today: count(c.today),
  });
  READ.set(c, r);
  return r;
}
