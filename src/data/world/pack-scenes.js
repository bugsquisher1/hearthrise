// src/data/world/pack-scenes.js — WHAT A PACK IS DOING BEFORE THE HEROES COME (Tyler 2026-12-26: "they're always standing in a circle of 8 ...
// lets have them doing something around the maps").
//
// Of the page alone: the engine stands every pack where it always did (src/data/hunt-grounds.js) and never reads this. src/hunt-view/pack-spots.js
// finds each monster of a pack a place on its map's open floor, and gives it something from its list here; src/hunt-view/pack-life.js draws it.
//   lie    lies with its head up, only a body whose fall has such a frame (never as it lies dead)
//   graze  head down, pulling at the ground   talk  stands facing another, a pair
//   spar   a pair, trading snaps or blows   work  swings at what lies before it, now and then     pace  walks a few tiles off and back
//   watch  stands, looking one way and then another    root  stands as it grew or was built, facing one way
// A list is read in the pack's order: the first of a kind takes its first, the next its second, round again. A pair left without a mate watches.
const list = (s) => Object.freeze(s.split(' '));

/** By the monster's class (src/data/monsters.js `className`). */
export const CLASS_MANNERS = Object.freeze({
  Mammal: list('graze pace watch'),
  Vermin: list('pace watch'),
  Humanoid: list('talk talk pace work watch'),
  Human: list('talk talk watch pace'),
  Troll: list('talk talk pace watch'),
  Undead: list('pace watch pace root'),
  Elemental: list('pace watch'),
  Demon: list('spar spar pace watch'),
  Plant: list('root'),
  Construct: list('root'),
  Dragon: list('watch pace spar spar'),
});

/** By the monster, where its class says too little. */
export const MANNERS = Object.freeze({
  gray_whelp: list('spar spar watch pace pace'), gray_wolf: list('lie pace graze watch'),
  briarcoat_wolf: list('watch graze pace'), dire_gray: list('watch graze'), grayjaw: list('lie'),
  brook_bear: list('lie pace graze watch'), camp_boar: list('lie pace graze watch'),
  drain_rat: list('pace work watch pace'), granary_rat: list('work pace watch'), pit_rat: list('pace work watch'), cellar_rat: list('pace'),
  sump_slime: list('root pace'), goblin_digger: list('work'), goblin_coaler: list('work pace'), goblin_sluicer: list('work talk talk'), kobold_delver: list('work'),
  ice_cutter: list('work'), troll_picker: list('work talk talk'), stoker: list('work'), lime_burner: list('work pace'), farmhand: list('work talk talk'),
  body_taker: list('work talk talk'), charred_pikeman: list('spar spar watch'), barrow_pikeman: list('spar spar watch pace'),
  banded_deserter: list('spar spar talk talk'), banded_pikeman: list('spar spar watch pace'), greened_pikeman: list('spar spar watch pace'),
  yoke_ox: list('graze watch'), gravedigger_ox: list('graze watch'), topiary_bull: list('root'), ice_block: list('root'), crucible: list('root'),
  sister_marl: list('pace'), sir_yew: list('watch'), vault_leech: list('pace'), pyre_wraith: list('pace'), ledger_wight: list('work pace'),
});

/** What monster `id` of class `cls` does, the `n`th of its kind in its pack. */
export const mannerOf = (id, cls, n) => { const l = MANNERS[id] || CLASS_MANNERS[cls] || CLASS_MANNERS.Construct; return l[n % l.length]; };

/* PLACED BY HAND: a map's own places, a list a pocket and a row a monster in its pack's order: [x, y, what it does, the side it faces (or a pacer's
   far end)]. A pocket left null is worked out like any other. Owner-approved on film (2026-12-26): the wolves of the Thicket at their deer. */
const rows = (l) => Object.freeze(l.map((pack) => pack && Object.freeze(pack.map((r) => Object.freeze(r)))));
export const PLACED = Object.freeze({
  meadowbrook_thicket: rows([
    /* two pups scrap and one stands by its mother; two more trot round the chopping block */
    [[14, 16, 'spar', 'e'], [15, 16, 'spar', 'w'], [18, 16, 'lie', 'w'], [12, 22, 'pace', 0, -2], [13, 22, 'pace', 2, 0], [19, 20, 'lie', 'w'], [17, 17, 'watch', 'e'], [17, 22, 'pace', -2, -1]],
    /* three at a fallen deer, a wolf lying below them */
    [[19, 3, 'graze', 'e'], [20, 4, 'graze', 'n'], [21, 3, 'graze', 'w'], [14, 3, 'spar', 'e'], [21, 6, 'watch', 's'], [15, 3, 'spar', 'w'], [19, 6, 'lie', 'w'], [15, 6, 'pace', 2, 0]],
    /* the briarcoats nose along the briars, a wolf lies on the trail from the bridge */
    [[48, 8, 'graze', 'e'], [52, 9, 'watch', 'w'], [46, 4, 'lie', 'w'], [54, 6, 'pace', -2, 1], [53, 3, 'watch', 'w'], [49, 3, 'pace', -2, 0], [51, 4, 'spar', 'e'], [52, 4, 'spar', 'w']],
    /* the Dire Gray eats first, one wolf let in beside it, the rest waiting */
    [[41, 21, 'graze', 'e'], [43, 21, 'graze', 'w'], [44, 19, 'lie', 'w'], [48, 18, 'lie', 'e'], [49, 23, 'watch', 'n'], [44, 23, 'watch', 'w'], [50, 20, 'pace', 0, 2], [46, 23, 'lie', 'w']],
    null,
    /* two at the deer by the forager's camp, the briarcoats in the ferns, a wolf lying on the way from the ford */
    [[13, 31, 'graze', 'e'], [15, 31, 'graze', 'w'], [7, 31, 'watch', 'e'], [12, 36, 'spar', 'e'], [16, 33, 'lie', 'e'], [13, 36, 'spar', 'w'], [7, 35, 'watch', 'ne'], [9, 30, 'pace', 2, 1]],
  ]),
});
