// tools/lib/open-gear.mjs: THE GEAR A BAND 5+ GROUND MAY BE MEASURED ON (09-crafting.md 4.13, re-ruled 2026-12-17; 4.21, 2026-12-23).
// The Level 100 to 160 jewelry and the four high cloaks land only on a Rare, where a ground is home to their Trait, and none is yet. A ground of
// band 5 or deeper may open if its companies were measured on gear an open ground drops as a plain row or the Shop sells, so grid-kit.mjs dresses an open one's companies in that gear
// alone, v1-climb.mjs writes what they wore into the report (`worn`), and tests/hunt-core/danger.mjs traitorder checks every piece has one.
// A Hearth Chest piece is neither: few companies own one, and a band cut on it would read a typical four short.
/* the November Trait craft's kinds: never built (4.21), so the rule below stands */
export const TRAIT_CRAFT_KINDS = Object.freeze(['jewel_ring', 'jewel_earrings', 'jewel_necklace', 'cloak', 'setting']);
export const TRAIT_CRAFT_BAND = 5;
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The Trait craft's kinds that are not shipping rows of trades.js KINDS ([] once the craft has shipped). */
export const craftMissing = (kinds) => TRAIT_CRAFT_KINDS.filter((k) => !(own(kinds, k) && kinds[k] && kinds[k].ships !== 'later'));
/** A ground's gear band on the Danger scale, or null off it. */
export const gearBandOf = (danger, id, tierSteps) => (own(danger, id) && Number.isFinite(danger[id].gearLevel) ? Math.floor(danger[id].gearLevel / tierSteps) : null);
/** The item ids an open ground drops or the Shop sells, from catalogue-coherence.js reachableSources() (it puts those doors first). */
export const openGearIds = (sources) => new Set([...sources].filter(([, door]) => /^(drops (from|on)|shop) /.test(door)).map(([id]) => id));
/** The worn pieces of a company's plans (grid-kit kitFor `kit`), ammo aside, as a sorted list of ids. */
export const wornOf = (kits) => [...new Set(kits.flatMap((k) => Object.entries(k).filter(([slot, id]) => slot !== 'ammo' && id).map(([, id]) => id)))].sort();
