// ════════════════════════════════════════════════════════════════════════
// src/session/flame-sections.js — THE ACCOUNT'S INNER FLAME, AS THE SERVER SENDS IT (the `flame` section, 1063-flame-temper.sql
//   hr_flame_view, restated by 1074-inner-flame-luck.sql with `hunts`; 21-flame-temper-imbue-loot.md section 1.5).
//
//   flameOf(cs)             { level, height, room, luckPm, burnPpm, keep, sellRest, burnBones, keepBones, stoke, fuel, hunts } or null (no section: the inner_flame switch
//                           is off, so nothing shows). height and room are milli-points, burnPpm the share of the height a hunted
//                           hero-hour burns (parts per million), keep the stoke rule's target ('full' | 'two_thirds' | 'off', null when
//                           the server sent another word), stoke the rule as the server holds it (sent back whole when one part
//                           changes), fuel { item: band } the goods the fire takes
//   flameHuntOf(cs, sid)    { luckPm, units, soldGold } for hunt session `sid`: the luck that hunt rolled its Rares at (frozen when it
//                           began), the Remains its settles burned and the gold "Sell the rest" paid (the return card's line), or null
// A read of the envelope only, REPLACED by each envelope (CLAUDE.md §6). Nothing here computes a number.
// ════════════════════════════════════════════════════════════════════════

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const whole = (n) => Number.isSafeInteger(n) && n >= 0;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ITEM = /^[a-z0-9_]{1,64}$/;
/* the stoke rule's three targets (src/data/inner-flame.js FLAME.stokeKeeps; the server's hr_flame_stoke_clamp refuses any other) */
export const STOKE_KEEPS = Object.freeze(['full', 'two_thirds', 'off']);

/** The section, or null (no section yet, or the switch is off). */
export function flameOf(cs) {
  const raw = cs && typeof cs.read === 'function' ? cs.read('flame') : undefined;
  if (!isObj(raw) || !whole(raw.level) || !whole(raw.height)) return null;
  const hunts = Array.isArray(raw.hunts) ? raw.hunts.filter((h) => isObj(h) && typeof h.session === 'string' && ID.test(h.session) && whole(h.luck_pm) && whole(h.units))
    .map((h) => Object.freeze({ session: h.session, slot: Number.isInteger(h.slot) ? h.slot : null, luckPm: h.luck_pm, units: h.units,
      soldGold: whole(h.sold_gold) ? h.sold_gold : 0 })) : [];
  const stoke = isObj(raw.stoke) ? Object.freeze({ ...raw.stoke }) : null;
  const fuel = {};
  if (isObj(raw.fuel)) for (const [item, band] of Object.entries(raw.fuel)) if (ITEM.test(item) && whole(band) && band > 0) fuel[item] = band;
  return Object.freeze({ level: raw.level, height: raw.height, room: whole(raw.room) ? raw.room : null, luckPm: whole(raw.luck_pm) ? raw.luck_pm : 0,
    burnPpm: whole(raw.burn_ppm) ? raw.burn_ppm : null, keep: stoke && STOKE_KEEPS.includes(stoke.keep) ? stoke.keep : null,
    /* the stoke rule's "Sell the rest" (1250-flame-sell-rest.sql: the settle sells the Remains the fire did not take) */
    sellRest: !!stoke && stoke.sell_rest === true, stoke,
    /* the Bones a hunt's start may burn (3186-hearth-spare-bones.sql): on or off, and how many stay; null while the server names no amount */
    burnBones: !!stoke && stoke.burn_bones !== false, keepBones: stoke && whole(stoke.keep_bones) ? stoke.keep_bones : null,
    fuel: Object.freeze(fuel), hunts: Object.freeze(hunts) });
}

/** What hunt session `sid` rolled at and burned, as the server holds it, or null (the switch is off, or the section does not list it). */
export function flameHuntOf(cs, sid) {
  const f = flameOf(cs);
  if (!f || typeof sid !== 'string') return null;
  const h = f.hunts.find((x) => x.session === sid);
  return h ? Object.freeze({ luckPm: h.luckPm, units: h.units, soldGold: h.soldGold }) : null;
}
