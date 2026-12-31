// ════════════════════════════════════════════════════════════════════════
// src/data/outfits.js — THE OUTFITS A HERO CAN WEAR, AND THE DYES.
//
// The sprite of each outfit is src/data/hunt-outfits.js OUTFITS (one look in
// town and in a hunt); this file adds what the Character window and the
// server need about it:
//   label     its name: what the clothes ARE, never a role or class word
//             (designer 2026-10-22: "Knight, Ranger, Sorcerer, Druid" read as a
//             class pick at creation's next screen; a look changes nothing, the
//             weapon is the role. The ids stay: the server keys on them.)
//   premium   owned while the character's premium is active (PREMIUM_PERKS.outfits);
//             a free outfit is everyone's. Ownership is the SERVER's (hr_outfit_owned).
//   regions   which of the hero's four colors this outfit's art can show, in picker
//             order: exactly the regions its mask keys (tests/hero-colors.mjs reads the
//             art). A hero's colors are ONE set, worn across every outfit (board 11-04).
//   parts     what each of those regions IS on this outfit: the word the picker shows,
//             so the free try-on says exactly what a paid save changes here.
//   plain     an outfit with no regions says why (a wardrobe look in its drawn colors).
//   own       the dyes that land nearest this outfit's drawn colors (compared on its frames, 2026-12-23), a region each: what it wears
//             while its hero's shown colors are still the creation default (lookColors), so a hero nobody has recolored looks as its
//             outfit was drawn. null: it wears the default.
//   shop      a wardrobe look's shelf: 'place' (the places' own clothes) or 'show' (a showpiece); null on every other row.
//   swing     the weapon class a wardrobe look's attack follows (sword, axe, bow, staff, mace: the glossary word); null on every other row.
//   versions  role -> sprite id: the weapon versions of a look (src/data/hunt-outfits.js OUTFIT_VERSIONS, owner 2026-12-14). Worn and
//             drawn only by a hero whose role (the server's) has one; null = every role's (the base outfits). The server holds the roles
//             (hr_outfits.roles, tools/gen-outfits.mjs) and hr_outfit_set refuses `no_version` (1265-outfit-versions.sql).
//   bundle    the bag item whose use makes the outfit the hero's own (the Key Warden, the Hearth Chest's super-rare: the Burning
//             Tower board §5; src/data/chests.js CHEST_OUTFITS rolls it). Owned only through it, never by premium or by everyone:
//             hr_outfits carries the bundle (tools/gen-outfits.mjs), hr_outfit_owned owns such a row only for a hero with its
//             player_cosmetics 'outfit' row, written once by hr_outfit_bundle_use (2027-04-30-sweeps-coat.sql), and the Character
//             window lists it only once the server says the hero owns it.
//   gift      the instant (ISO, UTC) a gift look is for: an account made before it picks ONE of them (hr_gift_look_pick, 2970-gift-looks.sql;
//             src/shell/windows/gift.js), every hero's for good; the first players own all of them
//             (3220-gift-looks-all.sql holds their cutoff). PROMISED TO PLAYERS (owner 2026-12-25): never sold, bundled or given again
//             (tests/gift-looks-db.mjs GL-SOLD). Listed, like a bundle row, only once owned. null: no gift.
//   pieces    the faction pieces (src/data/factions.js FACTION_OUTFITS) a hero must hold, EVERY one, to own this look: claimed with
//             standing (hr_faction_claims), never taken back, kept across a swap. hr_outfit_owned reads the claims for such a row
//             (2027-05-19-faction-outfit-path.sql); never premium, never a bundle; listed, like a bundle row, only once owned.
// DYES are the colours a region may take: DYE_COUNT tokens --dye-N in
// src/styles/tokens.css, each a colour of the world palette. A saved colour is an
// INDEX; the server checks it against hr_outfit_dyes.
// The server's rows are generated from these (tools/gen-outfits.mjs --check, held by
// tests/character-window.mjs CW-D1): regenerate after any edit.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { OUTFITS, OUTFIT_VERSIONS, ROLE_OUTFIT, WEAPON_ROLE } from './hunt-outfits.js';

const row = (label, premium, parts, plain, bundle, pieces, shop, swing) => Object.freeze({
  label, premium, regions: Object.freeze(Object.keys(parts)), parts: Object.freeze(parts), plain: plain || null, bundle: bundle || null,
  pieces: pieces ? Object.freeze([...pieces]) : null, shop: shop || null, swing: swing || null, own: null, gift: null,
});
const drawn = (r, own) => Object.freeze({ ...r, own: Object.freeze(own) });
/* a wardrobe look (lane/wardrobe-art 2026-12-14): a shop look, premium; nine take the hero's dyes in the regions named (lane/wardrobe-dyes 2026-12-15), the rest keep their drawn colors (no regions); `shop` is its shelf ('place': the places' own
   clothes, 'show': a showpiece) and `swing` the weapon class its attack follows (the glossary word) */
const look = (label, shop, swing, parts = {}) => row(label, true, parts, Object.keys(parts).length ? null : 'Drawn colors', null, null, shop, swing);

/* THE CHRISTMAS GIFT (owner 2026-12-25: "give everyone a Free Christmas skin"): every account made through January 6, US Central */
export const CHRISTMAS_GIFT_UNTIL = '2027-01-07T06:00:00Z';
const gift = (label) => Object.freeze({ ...row(label, false, {}, 'Drawn colors'), gift: CHRISTMAS_GIFT_UNTIL });

const ROWS = Object.freeze({
  knight: row('Plate Harness', false, { head: 'Plume', body: 'Waist Cloth' }),
  berserker: row('Fur Wraps', false, { head: 'Helmet', body: 'Tunic', feet: 'Boots' }),
  ranger: drawn(row('Hooded Leathers', false, { head: 'Hair', legs: 'Skirt Panel', feet: 'Boots' }), { feet: 4 }),
  sorcerer: row('Scholar’s Robe', false, { head: 'Hat', body: 'Robe', feet: 'Boots' }),
  druid: drawn(row('Grove Robe', false, { head: 'Hood', body: 'Robe', feet: 'Boots' }), { head: 9, body: 11, feet: 4 }),
  /* the six women beside them (owner 2026-12-30: "we need female versions"): the knight, the berserker, the ranger, the sorcerer, the druid, the javelin */
  shieldmaiden: drawn(row('Shieldmaiden’s Plate', false, { head: 'Hair', body: 'Waist Cloth' }), { head: 6, body: 13 }),
  wolfmane: drawn(row('Wolfmane Furs', false, { head: 'Hair', body: 'Tunic' }), { head: 8, body: 5 }),
  wayfarer: drawn(row('Wayfarer’s Leathers', false, { head: 'Hair', body: 'Cloth' }), { head: 8, body: 13 }),
  stargazer: drawn(row('Stargazer’s Robe', false, { head: 'Hat', body: 'Robe', feet: 'Trim' }), { head: 13, body: 13, feet: 2 }),
  wildwood: drawn(row('Wildwood Robe', false, { head: 'Hair', body: 'Robe' }), { head: 3, body: 10 }),
  ridgerunner: drawn(row('Ridgerunner’s Furs', false, { body: 'Fur', legs: 'Skirt' }), { body: 0, legs: 12 }),
  /* a second plate look, every hero's, beside the Plate Harness (owner 2026-12-30: "don’t remove the original") */
  veteran: drawn(row('Veteran’s Plate', false, { head: 'Plume', body: 'Waist Cloth' }), { head: 6, body: 13 }),
  brute: row('Quarry Brute', true, { head: 'Cap', body: 'Shirt' }),
  witch: row('Hedge Witch', true, { head: 'Hat', body: 'Robe', feet: 'Trim' }),
  dawnward: row('Dawnward', true, { body: 'Cape' }),
  /* round 6 (Tyler's hooded keeper): the hood and its cape, the robe, the apron with the boots; the key, the singed edges and the rope stay as drawn, so no legs */
  sweeps_coat: row('Key Warden', false, { head: 'Hood', body: 'Robe', feet: 'Apron and Boots' }, null, 'sweeps_coat_bundle'),
  /* the faction outfits (the designer 2026-11-18, ./outfits.js STAGED_OUTFITS below for their add-ons): owned while the hero holds the outfit's own
     piece (hr_faction_claims), listed once owned or, locked, while the factions are on. The dye keys the cloth only: the Flamebearer's antique gold
     tabard and trim, the Emberkeeper's crimson cloth (the steel, the charcoal plate, the neck cloth, the flame and the lit eyes stay as drawn) */
  flamebearer: row('Flamebearer', false, { body: 'Tabard' }, null, null, ['flamebearer']),
  emberkeeper: row('Emberkeeper', false, { body: 'Cloth' }, null, null, ['emberkeeper']),
  grave_warden: look('Grave Warden', 'place', 'staff', { body: 'Apron', legs: 'Cloak' }),
  copper_delver: look('Copper Delver', 'place', 'axe'),
  harvest_reeve: look('Harvest Reeve', 'place', 'axe'),
  bargeman_oilskins: look('Bargeman’s Oilskins', 'place', 'staff', { legs: 'Oilskin' }),
  pine_feller: look('Pine Feller', 'place', 'axe', { body: 'Vest', legs: 'Wraps' }),
  salt_boiler_garb: look('Salt Boiler', 'place', 'staff', { body: 'Apron', legs: 'Shirt' }),
  bellstone_quarryman: look('Bellstone Quarryman', 'place', 'mace', { body: 'Leathers', legs: 'Vest' }),
  pyre_stoker: look('Pyre Stoker', 'place', 'staff', { body: 'Apron', legs: 'Hood' }),
  roost_drakehide: look('Roost Drakehide', 'show', 'sword'),
  bellstone_champion: look('Bellstone Champion', 'show', 'sword'),
  muster_warlord: look('Muster Warlord', 'show', 'axe', { body: 'Armor', legs: 'Leather' }),
  glade_staghunter: look('Glade Stag-Hunter', 'show', 'bow'),
  hold_captain: look('Hold Captain', 'show', 'sword'),
  barrow_graveknight: look('Barrow Grave-Knight', 'show', 'sword', { body: 'Armor' }),
  slake_corsair: look('Slake Corsair', 'show', 'sword'),
  hearth_flamewarden: look('Hearth Flamewarden', 'show', 'staff', { body: 'Robe', legs: 'Stripes' }),
  /* the five all-weapon looks (2026-12-15): a version for every role, so the swing named is the sword-and-shield version's */
  barrow_king: look('Barrow King', 'show', 'sword', { head: 'Gold Trim', body: 'Armor and Cape' }),
  bellfounder: look('Bellfounder', 'show', 'sword', { body: 'Bronze', legs: 'Cloth' }),
  pyre_sworn: look('Pyre-Sworn', 'show', 'sword', { head: 'Plume', body: 'Armor', legs: 'Cloak' }),
  mosslight_stalker: look('Mosslight Stalker', 'show', 'sword', { body: 'Leathers', legs: 'Moss' }),
  frost_reaver: look('Frost Reaver', 'show', 'sword', { body: 'Armor', legs: 'Fur' }),
  /* the new weapon types' own looks (2026-12-24), every hero's who holds that weapon */
  reaper: row('Reaper’s Shroud', false, {}, 'Drawn colors'),
  javelin: drawn(row('Wolf Pelt', false, { legs: 'Skirt' }), { legs: 12 }),
  grimoire: drawn(row('Crimson Robe', false, { body: 'Robe' }), { body: 5 }),
  bladecaller: row('Bladecaller’s Coat', false, {}, 'Drawn colors'),
  santa: gift('Santa'),
  krampus: gift('Krampus'),
  snowman: gift('Snowman'),
});
/* every row with its weapon versions (null: every role's) */
export const OUTFIT_ROWS = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, r]) =>
  [id, Object.freeze({ ...r, versions: Object.hasOwn(OUTFIT_VERSIONS, id) ? OUTFIT_VERSIONS[id] : null })])));

/* The roles a version is drawn for (src/data/hunt-roles.js ROLE_ORDER; hunt-outfits.js ROLE_OUTFIT keys them). */
export const VERSION_ROLES = Object.freeze(Object.keys(ROLE_OUTFIT));
/* The weapons with a look of their own, each counted as its role (hunt-outfits.js WEAPON_ROLE). */
export const VERSION_WEAPONS = Object.freeze(Object.keys(WEAPON_ROLE));

/** The roles outfit `id` has a version for, in role order, or null: every role's. A version for a weapon with a look of its own counts as that weapon's role. Pure. */
export const versionRoles = (id) => { const r = OUTFIT_ROWS[id], of = r && r.versions && Object.keys(r.versions).map((k) => WEAPON_ROLE[k] || k); return of ? VERSION_ROLES.filter((k) => of.includes(k)) : null; };
/** The weapon keys outfit `id` has no version for (WEAPON_ROLE's, and the javelin's by its role), in one order: [] for an outfit every weapon wears. Pure. */
export const versionLacks = (id) => { const r = OUTFIT_ROWS[id]; return r && r.versions ? [['javelin', 'skirmisher'], ...Object.keys(WEAPON_ROLE).map((w) => [w, w])].filter(([, k]) => !Object.hasOwn(r.versions, k)).map(([w]) => w) : []; };

/* THE FACTION LOOKS, STAGED (Tyler 2026-11-14: "more paladin like outfits vs grim reaper type outfit unlocks. (Both can be unlocked by
   swapping factions)"; the board's "2026-11-14 The Morrow Hills" §6). Look id -> the pieces it needs. AN ADD-ON IS PART OF ITS OUTFIT
   (the designer 2026-11-18): the outfit alone and the outfit with ONE of its add-ons are each a look on its own sheet, owned while the
   hero holds every piece it names. A hero holding both add-ons shows one, by choice: the Outfit tab's one card for the outfit picks the
   look (Add-on: None, Shield, Light), worn through hr_outfit_set. The first piece is the outfit's own. The glows (the ring, the coals)
   are lit palette pixels on the sheets, not effects. The two base looks are listed above (their sheets in `factionwear`, 2026-11-18).
   The add-on looks here are served by the server now (tools/gen-outfits.mjs, hr_outfits.pieces) and listed by no page until their
   sheets land after art review (validate: every OUTFIT_ROWS row has a sprite; CLAUDE.md §3.5): as one lands, its id goes into
   hunt-outfits.js OUTFITS and its row moves from here into OUTFIT_ROWS with its label, regions and parts, and the same pieces. */
export const STAGED_OUTFITS = Object.freeze({
  flamebearer_shield: Object.freeze(['flamebearer', 'flamebearer_shield']),
  flamebearer_light: Object.freeze(['flamebearer', 'flamebearer_light']),
  emberkeeper_lantern: Object.freeze(['emberkeeper', 'emberkeeper_lantern']),
  emberkeeper_coal: Object.freeze(['emberkeeper', 'emberkeeper_coal']),
});

/** Is this row a find, an earning or a gift (a bundle, faction pieces, the day it is for): listed only once the server says the hero owns it? Pure. */
export const earnedOnly = (r) => !!r && (!!r.bundle || !!r.pieces || !!r.gift);

/** The outfit a look is worn on: for an add-on's look, the listed look owned by its first piece alone; else the look itself. Pure. */
export function outfitOfLook(id, rows = OUTFIT_ROWS) {
  const r = rows[id];
  if (!r || !r.pieces || r.pieces.length < 2) return id;
  const base = Object.keys(rows).find((k) => rows[k].pieces && rows[k].pieces.length === 1 && rows[k].pieces[0] === r.pieces[0]);
  return base || id;
}

/** The add-on looks of the outfit `base`, in row order: [{ look, piece }] (the add-on's piece is the look's second). Pure. */
export function addonLooks(base, rows = OUTFIT_ROWS) {
  const b = rows[base];
  if (!b || !b.pieces || b.pieces.length !== 1) return [];
  return Object.keys(rows).filter((k) => rows[k].pieces && rows[k].pieces.length === 2 && rows[k].pieces[0] === b.pieces[0])
    .map((k) => ({ look: k, piece: rows[k].pieces[1] }));
}

/* A region's name in the creation step. */
export const REGION_LABEL = Object.freeze({ head: 'Head', body: 'Body', legs: 'Legs', feet: 'Feet' });
/* A region's piece where the outfit shown leaves it as drawn, so every legend names a piece (playtest 2026-12-01: "Legs: other outfits"). */
export const REGION_PIECE = Object.freeze({ head: 'Hat', body: 'Shirt', legs: 'Pants', feet: 'Boots' });

/* THE COLORS ARE SHOWN (lane/c-hero-colors, 2026-11-05): the World draws dyes in town and in hunts (src/world/hero-dye.js) and the creation step previews the real
   sprite. When false, the step shows no strips and no preview and a new hero takes BASE_DEFAULT_COLORS (CLAUDE.md §3.5, half-built stays hidden). */
export const HERO_DYES_SHOWN = true;

/* THE HERO's recolour regions, in picker order (Tyler 2026-10-20: a new hero picks a colour for each at creation; board 11-04: one set, worn across every
   outfit). The server's hr_base_regions() (2026-11-02-hero-creation.sql) is held equal by tests/hero-creation.mjs. A saved colour is a dye INDEX. */
export const BASE_REGIONS = Object.freeze(['head', 'body', 'legs', 'feet']);

/* The colours the creation step opens on (dye indices): a blue hood, a red tunic, brown legs, dark boots. */
export const BASE_DEFAULT_COLORS = Object.freeze({ head: 13, body: 5, legs: 3, feet: 0 });

/* How many dyes there are. Dye N's colour is the token --dye-N (src/styles/tokens.css):
   each a world palette colour, held equal to the server's rows by tests/character-window.mjs. */
export const DYE_COUNT = 16;

/* A region mask's colours: region BASE_REGIONS[i] is painted MASK_COLOURS[i] in the mask art, whatever the outfit. */
export const MASK_COLOURS = Object.freeze([[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0]]);

/* A weapon key's colour: `<sprite>_weapon`, beside `<sprite>_mask` in the mask set, paints the weapon the hero holds this colour in every frame
   (tools/world-art/weapon-masks.mjs); the weapon glow (src/world/weapon-glow.js) reads it. Not a region: a dye never reads it. */
export const WEAPON_KEY = Object.freeze([255, 0, 255]);

/**
 * A hero's four colors as the look's key, "head.body.legs.feet", or null when the server sent no whole set of dye indices (drawn undyed, never guessed). Pure.
 * @param {*} c  { head, body, legs, feet }
 */
export function dyeKeyOf(c) {
  if (!c || typeof c !== 'object') return null;
  const { head, body, legs, feet } = c;
  for (const v of [head, body, legs, feet]) if (!Number.isInteger(v) || v < 0 || v >= DYE_COUNT) return null;
  return head + '.' + body + '.' + legs + '.' + feet;
}

/** A weapon glow tier as the server names it (1101-weapon-glow.sql: ^[a-z0-9_]{1,32}$), or null: no glow. The renderer draws only the
 *  tiers it has rings for (PALETTE_RGB.weaponGlow); any other word draws nothing. Pure. */
export const glowKeyOf = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,32}$/.test(v) ? v : null);

/* sprite id -> outfit id, for a reader that holds only the sprite (the World's units, a portrait) */
const OUTFIT_OF_SPRITE = Object.freeze(Object.fromEntries(Object.entries(OUTFITS).map(([id, s]) => [s, id])));

const rowOf = (look) => OUTFIT_ROWS[look] || OUTFIT_ROWS[OUTFIT_OF_SPRITE[look]];

/**
 * A LOOK STILL ON THE CREATION DEFAULT WEARS ITS OWN COLORS. A faction look (blind faction QA 2026-11-19 #5: a default Flamebearer took the default's
 * crimson body dye and stood red beside a red Emberkeeper) and an outfit with `own` colors keep what their art was drawn in while every region they
 * show still holds BASE_DEFAULT_COLORS; a dye the player chose there wins and recolors the look as any outfit. `look`: an outfit id or its sprite id;
 * `colors`: { head, body, legs, feet } dye indices. Returns the colors to draw with, or null: draw it as drawn. Pure.
 */
export function lookColors(look, colors) {
  if (!colors) return null;
  const r = rowOf(look);
  if (!r || !(r.pieces || r.own) || !r.regions.length || !r.regions.every((g) => colors[g] === BASE_DEFAULT_COLORS[g])) return colors;
  return r.own && r.regions.some((g) => !(g in r.own)) ? { ...colors, ...r.own } : null;
}

/** The World's form of lookColors: the dye key ("head.body.legs.feet") sprite `sprite` is drawn with for a hero whose key is `key`, or null when it draws as drawn. Pure. */
export function lookDyeKey(sprite, key) {
  if (!key) return null;
  const [head, body, legs, feet] = String(key).split('.').map(Number), held = { head, body, legs, feet }, worn = lookColors(sprite, held);
  return worn === held ? key : dyeKeyOf(worn);
}

/** The dyes a picker marks for `look` on a hero with `colors`, and the set a press there changes one region of: what the look wears, its `own`
 *  dyes standing in for its drawn colors; null where nothing stands in (a faction look as drawn, a hero with no colors). Pure. */
export function swatchColors(look, colors) {
  const r = rowOf(look);
  return lookColors(look, colors) || (colors && r && r.own ? { ...colors, ...r.own } : null);
}

/** A new hero's four colors in `look` with `picks` ({ region: dye }, the ones the player pressed): one press leaves the look's other parts in its own colors. Pure. */
export function startColors(look, picks) {
  const r = rowOf(look);
  return { ...BASE_DEFAULT_COLORS, ...(r && r.own && r.regions.some((g) => g in picks) ? r.own : null), ...picks };
}

/* The shelves of the shop's wardrobe and the weapon classes a look's swing may follow (the glossary words of src/data/hunt-roles.js's weapons). */
export const WARDROBE_SHOPS = Object.freeze(['place', 'show']);
export const WARDROBE_SWINGS = Object.freeze(['sword', 'axe', 'bow', 'wand', 'staff', 'mace']);

/** The outfit ids in display order. */
export const OUTFIT_IDS = Object.freeze(Object.keys(OUTFIT_ROWS));

/* A look's pieces: one to four piece ids, none twice (hr_outfits_pieces_shape holds the server's copy to the same). */
function piecesProblems(id, pieces) {
  if (!Array.isArray(pieces) || pieces.length < 1 || pieces.length > 4) return [id + ': its pieces are not one to four piece ids'];
  const out = [];
  for (const p of pieces) if (typeof p !== 'string' || !/^[a-z0-9_]{1,32}$/.test(p)) out.push(id + ': ' + p + ' is not a piece id');
  if (new Set(pieces).size !== pieces.length) out.push(id + ': it names a piece twice');
  return out;
}

/** Every problem with the table, as strings. Empty = valid. */
export function validate() {
  const out = [];
  for (const id of OUTFIT_IDS) if (!OUTFITS[id]) out.push(id + ': no sprite in hunt-outfits.js OUTFITS');
  for (const id of Object.keys(OUTFITS)) if (!OUTFIT_ROWS[id]) out.push(id + ': a sprite with no outfit row');
  for (const [id, r] of Object.entries(OUTFIT_ROWS)) {
    if (typeof r.label !== 'string' || !r.label) out.push(id + ': no label');
    if (typeof r.premium !== 'boolean') out.push(id + ': premium must be true or false');
    for (const g of r.regions) {
      if (!BASE_REGIONS.includes(g)) out.push(id + ': region ' + g + ' is not one of the hero\'s four');
      if (typeof r.parts[g] !== 'string' || !r.parts[g]) out.push(id + ': region ' + g + ' does not say what it is');
    }
    if (r.own) for (const [g, d] of Object.entries(r.own)) if (!r.regions.includes(g) || !Number.isInteger(d) || d < 0 || d >= DYE_COUNT) out.push(id + ': its own color for ' + g + ' is not a dye on a region it shows');
    if (!r.regions.length && !r.plain) out.push(id + ': no regions, and no words saying why');
    if (r.regions.length && r.plain) out.push(id + ': it has regions, and words saying it has none');
    if (r.bundle !== null && (typeof r.bundle !== 'string' || !/^[a-z0-9_]{1,40}$/.test(r.bundle))) out.push(id + ': its bundle is not an item id');
    if (r.bundle && r.premium) out.push(id + ': owned through its bundle, so premium cannot own it too');
    if (r.gift !== null && (typeof r.gift !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:00:00Z$/.test(r.gift) || Number.isNaN(Date.parse(r.gift)))) out.push(id + ': its gift day is not a whole UTC hour');
    if (r.gift !== null && (r.premium || r.bundle || r.pieces || r.shop)) out.push(id + ': a gift, so neither premium, a bundle, faction pieces nor a shelf can own it too');
    if ((r.shop === null) !== (r.swing === null)) out.push(id + ': a wardrobe look has a shelf and a swing, or neither');
    if (r.shop !== null && !WARDROBE_SHOPS.includes(r.shop)) out.push(id + ': its shelf ' + r.shop + ' is not one of ' + WARDROBE_SHOPS.join(', '));
    if (r.swing !== null && !WARDROBE_SWINGS.includes(r.swing)) out.push(id + ': its swing ' + r.swing + ' is not one of ' + WARDROBE_SWINGS.join(', '));
    if (r.shop !== null && (!r.premium || r.bundle || r.pieces)) out.push(id + ': a wardrobe look is premium with no bundle or pieces');
    if (r.pieces !== null) out.push(...piecesProblems(id, r.pieces));
    if (r.versions !== null) {
      const ks = Object.keys(r.versions);
      if (!ks.length) out.push(id + ': its versions name no role (no versions at all is every role\'s)');
      for (const k of ks) {
        if (!VERSION_ROLES.includes(k) && !Object.hasOwn(WEAPON_ROLE, k)) out.push(id + ': a version for ' + k + ', which is no role');
        if (typeof r.versions[k] !== 'string' || !/^outfit_[a-z0-9_]{1,40}$/.test(r.versions[k])) out.push(id + ': its ' + k + ' version is no sprite id');
      }
    }
    if (r.shop !== null && r.versions === null) out.push(id + ': a wardrobe look is drawn with one weapon, so it names the roles it has a version for');
    if (r.pieces && (r.premium || r.bundle)) out.push(id + ': owned through faction pieces, so neither premium nor a bundle can own it too');
  }
  const single = new Set(Object.values(STAGED_OUTFITS).concat(OUTFIT_IDS.map((id) => OUTFIT_ROWS[id].pieces))
    .filter((p) => p && p.length === 1).map((p) => p[0]));
  for (const id of Object.keys(OUTFIT_VERSIONS)) if (!OUTFIT_ROWS[id]) out.push(id + ': versions for no outfit row');
  for (const [id, pieces] of Object.entries(STAGED_OUTFITS)) {
    if (!/^[a-z0-9_]{1,32}$/.test(id)) out.push(id + ': not an outfit id');
    if (OUTFIT_ROWS[id]) out.push(id + ': staged and listed both');
    if (OUTFITS[id]) out.push(id + ': its sheet has landed, so its row moves into OUTFIT_ROWS with its label, regions and parts');
    out.push(...piecesProblems(id, pieces));
  }
  /* an add-on is worn on its outfit: a look of several pieces starts with the piece a one-piece look is owned by; and it shows ONE
     add-on (the designer 2026-11-18: both add-ons held, one shown, by choice) */
  for (const [id, pieces] of Object.entries(STAGED_OUTFITS).concat(OUTFIT_IDS.map((id) => [id, OUTFIT_ROWS[id].pieces]))) {
    if (Array.isArray(pieces) && pieces.length > 1 && !single.has(pieces[0])) out.push(id + ': its first piece ' + pieces[0] + ' owns no outfit of its own');
    if (Array.isArray(pieces) && pieces.length > 2) out.push(id + ': it shows ' + (pieces.length - 1) + ' add-ons, and a look shows one');
  }
  if (BASE_REGIONS.length !== MASK_COLOURS.length) out.push('a mask key for each of the hero\'s regions');
  if (!Number.isInteger(DYE_COUNT) || DYE_COUNT < 1 || DYE_COUNT > 64) out.push('DYE_COUNT must be 1..64');
  for (const g of BASE_REGIONS) {
    if (!REGION_LABEL[g]) out.push('base region ' + g + ' has no label');
    const d = BASE_DEFAULT_COLORS[g];
    if (!Number.isInteger(d) || d < 0 || d >= DYE_COUNT) out.push('base region ' + g + ' opens on no dye');
  }
  return out;
}
