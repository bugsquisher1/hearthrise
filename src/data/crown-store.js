// ════════════════════════════════════════════════════════════════════════
// src/data/crown-store.js — THE CROWNS STORE: WHAT CROWNS BUY, AND AT WHAT PRICE (data; lane/crowns-book, backend-architect, 2026-12-14;
//   docs/design/redesign/10-premium.md section 4, the wardrobe calls of 2026-12-14).
//
// CROWNS are bought with real money (Steam, a later lane) or from players for gold, never earned in play (CLAUDE.md section 1). The
//   server owns the balance and its append-only journal (supabase/migrations/1251-crowns-book.sql). Everything bought with Crowns binds
//   to the ACCOUNT: every hero of it may use it, and it never trades (10-premium section 4: "Only Crowns trade").
//
// CROWN_STORE. One row a thing the store sells, in shelf order:
//   item    the id the buy verb takes (hr_crown_store_buy p_item): kind + '_' + what it names, a short lower-case word
//   kind    'look' only, today: a wardrobe look (an hr_outfits row, drawn whole, cosmetic). The account keeps it for good, so every hero
//           of it may wear it with or without Premium (hr_outfit_owned's account door). A look the store sells is a PREMIUM outfit row
//           (worn by any hero while its Premium runs), never a free one, a bundle's or a faction look's (tools/gen-crown-store.mjs refuses)
//   look    the outfit id (src/data/outfits.js OUTFIT_ROWS, the sprite outfit_<look>)
//   shelf   'place' (a worker's look of one of the world's places) or 'showpiece' (a prestige look): the Shop's two shelves
//   crowns  the price in Crowns, a whole number. Place looks 400, showpieces 800 (the wardrobe call, 2026-12-14; the real-money rate is
//           Tyler's: a proposed 100 Crowns = $1)
// CROWN_STORE_RULE.perDay. The most things one ACCOUNT may buy from the store a UTC day: a blast radius against a runaway client, not a
//   price lever (16 looks are 9,600 Crowns).
//
// The server's copy is GENERATED (tools/gen-crown-store.mjs --check) into hr_crown_store_items and hr_crown_store_rule. Whether the
//   store is open is the SERVER's switch (hr_feature_switches 'crowns', off until Steam purchases land), never a client constant.
// PURE ESM DATA. Node and Deno both.
// ════════════════════════════════════════════════════════════════════════

export const CROWN_KINDS = Object.freeze(['look']);
export const CROWN_SHELVES = Object.freeze(['place', 'showpiece']);
/* an item or look id as the server keys it: the verb refuses any other shape before a lock is taken */
export const CROWN_ITEM_ID = /^[a-z0-9_]{1,40}$/;
export const CROWN_LOOK_ID = /^[a-z0-9_]{1,32}$/;
/* the dearest a row may be: the verb's shape check and the table's CHECK use the same bound */
export const CROWN_PRICE_MAX = 100000;

const look = (id, shelf, crowns) => Object.freeze({ item: 'look_' + id, kind: 'look', look: id, shelf, crowns });

export const CROWN_STORE = Object.freeze([
  /* place looks: a worker of one of the world's places */
  look('grave_warden', 'place', 400),
  look('copper_delver', 'place', 400),
  look('harvest_reeve', 'place', 400),
  look('bargeman_oilskins', 'place', 400),
  look('pine_feller', 'place', 400),
  look('salt_boiler_garb', 'place', 400),
  look('bellstone_quarryman', 'place', 400),
  look('pyre_stoker', 'place', 400),
  /* showpieces: prestige */
  look('roost_drakehide', 'showpiece', 800),
  look('bellstone_champion', 'showpiece', 800),
  look('muster_warlord', 'showpiece', 800),
  look('glade_staghunter', 'showpiece', 800),
  look('hold_captain', 'showpiece', 800),
  look('barrow_graveknight', 'showpiece', 800),
  look('slake_corsair', 'showpiece', 800),
  look('hearth_flamewarden', 'showpiece', 800),
]);

export const CROWN_STORE_RULE = Object.freeze({ perDay: 10 });

/** Every problem with the store's rows, as strings. Empty = valid. Pure. */
export function crownStoreProblems(rows = CROWN_STORE, rule = CROWN_STORE_RULE) {
  const out = [];
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 500) return ['the store must hold 1 to 500 rows'];
  const items = new Set();
  const looks = new Set();
  rows.forEach((r, n) => {
    const at = 'row ' + n + ' (' + (r && r.item) + ')';
    if (!r || typeof r !== 'object') { out.push(at + ': not a row'); return; }
    if (typeof r.item !== 'string' || !CROWN_ITEM_ID.test(r.item)) out.push(at + ': its item is not a short lower-case id');
    if (!CROWN_KINDS.includes(r.kind)) out.push(at + ': kind ' + JSON.stringify(r.kind) + ' is not one the store sells');
    if (typeof r.look !== 'string' || !CROWN_LOOK_ID.test(r.look)) out.push(at + ': its look is not an outfit id');
    else if (r.item !== r.kind + '_' + r.look) out.push(at + ': its item must be ' + r.kind + '_' + r.look);
    if (!CROWN_SHELVES.includes(r.shelf)) out.push(at + ': shelf ' + JSON.stringify(r.shelf) + ' is not a shelf');
    if (!Number.isSafeInteger(r.crowns) || r.crowns < 1 || r.crowns > CROWN_PRICE_MAX) out.push(at + ': its price must be 1 to ' + CROWN_PRICE_MAX + ' whole Crowns');
    if (items.has(r.item)) out.push(at + ': item listed twice');
    if (looks.has(r.look)) out.push(at + ': look sold twice');
    items.add(r.item);
    looks.add(r.look);
  });
  if (!rule || !Number.isSafeInteger(rule.perDay) || rule.perDay < 1 || rule.perDay > 100) out.push('CROWN_STORE_RULE.perDay must be 1 to 100');
  return out;
}
