// src/data/world/pack-scenes.js — WHAT EACH OF A PACK IS DOING BEFORE THE HEROES COME (Tyler 2026-12-26), by map id.
//
// A list a pocket and a row a monster, in its pack's order (src/data/hunt-grounds.js den); src/hunt-view/pack-life.js says what a row draws. Of the page
// alone: the engine never reads it, so it stays out of the map's own file, which the edge ships. tests/pack-life.mjs holds each to its ground's floor.
// Put the lying, eating and playing ones where the heroes walk in: a wide screen shows a pack a second or three before it is up.
const rows = (list) => Object.freeze(list.map((pack) => Object.freeze(pack.map((r) => Object.freeze(r)))));

export const PACK_SCENES = Object.freeze({
  meadowbrook_thicket: rows([
    /* P0: two pups scrap and one sleeps by its mother; two more trot round the chopping block */
    [['play', 'e'], ['play', 'w'], ['lie', 'sw'], ['pace', 0, -2], ['pace', 2, 0], ['lie', 'w'], ['lie', 'e'], ['pace', -2, -1]],
    /* P1: three at a fallen deer, a wolf asleep by the path up from the clearing */
    [['eat', 'e'], ['eat', 'n'], ['eat', 'w'], ['play', 'e'], ['watch', 's', 'sw'], ['play', 'w'], ['lie', 's'], ['pace', 2, 0]],
    /* P2: the briarcoats rest along the briars, a wolf asleep on the trail from the bridge */
    [['lie', 'e'], ['lie', 'w'], ['lie', 'sw'], ['pace', -2, 1], ['watch', 'w', 'sw'], ['pace', -2, 0], ['play', 'e'], ['play', 'w']],
    /* P3: the Dire Gray eats first, one wolf let in beside it, the rest waiting */
    [['eat', 'e'], ['eat', 'w'], ['lie', 'sw'], ['lie', 'ne'], ['watch', 'n', 'nw'], ['watch', 'w', 'nw'], ['pace', 0, 2], ['lie', 'nw']],
    /* P4: Old Grayjaw lies by her den, two at her deer, the pups at play */
    [['lie', 'e'], ['eat', 'e'], ['eat', 'w'], ['play', 'e'], ['lie', 'nw'], ['play', 'w'], ['watch', 'ne', 'e'], ['pace', -2, 0]],
    /* P5: two at the deer by the forager's camp, the briarcoats in the ferns, a wolf asleep on the way from the ford */
    [['eat', 'e'], ['eat', 'w'], ['watch', 'e', 'se'], ['play', 'e'], ['lie', 'e'], ['play', 'w'], ['lie', 'ne'], ['pace', 2, 1]],
  ]),
});
