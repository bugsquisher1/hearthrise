// src/data/world/pack-scenes.js — WHAT A PACK IS DOING BEFORE THE HEROES COME (Tyler 2026-12-26: "they're always standing in a circle of 8 ...
// lets have them doing something around the maps").
//
// Of the page alone: the engine stands each of a pack on a tile of its own round the room (src/data/grounds/dens.js) and never reads this.
// tools/packs-at-rest.mjs finds the tile and gives it something from the tool's own lists; src/hunt-view/pack-life.js draws it.
//   lie    lies with its head up, only a body whose fall has such a frame (never as it lies dead)
//   graze  head down, pulling at the ground   talk  stands facing another, a pair
//   spar   a pair, trading snaps or blows   work  swings at what lies before it, now and then     pace  walks a few tiles off and back
//   watch  stands, looking one way and then another    root  stands as it grew or was built, facing one way

/* EVERY PACK, by map: a line a pocket, a row a monster in its pack's order: what it does and the side it faces, or a pacer's far end. The tiles they do it on
   are the engine's (src/data/grounds/dens.js). Both are written by tools/packs-at-rest.mjs from the painted map, then changed by hand where it looks better:
   the wolves of the Thicket at their deer are Tyler's (2026-12-26). */
const SCENES = Object.freeze({
  millrace_sewer: [
    'pace 2 -1, work s, watch se, pace 2 -1, pace -2 0, work w, watch sw, watch e',
    'root se, pace 2 0, root ne, pace -2 1, root w, pace 2 0, root sw, pace 0 2',
    'pace 0 2, watch nw, pace 2 -1, watch s, pace 2 1, watch ne, watch e, watch w',
    'pace 2 1, watch e, pace -3 0, watch w, pace -2 0, watch w, pace -2 1, watch ne',
    'talk e, talk w, pace -3 0, work n, watch ne, talk e, talk w, pace 2 -1',
    'watch s, pace 0 2, work e, watch sw, pace 0 2, watch se, work s, watch sw',
  ],
  meadowbrook_thicket: [
    'spar e, spar w, lie w, pace 0 -2, pace 2 0, lie w, watch e, pace -2 -1',
    'graze e, graze n, graze w, spar e, watch s, spar w, lie w, pace 2 0',
    'graze e, watch w, lie w, pace -2 1, watch w, pace -2 0, spar e, spar w',
    'graze e, graze w, lie w, lie e, watch n, watch w, pace 0 2, lie w',
    'watch s, lie w, lie w, lie e, pace -3 0, lie e, graze w, lie w',   // Grayjaw's: asleep in his sunlight, one at the deer, one by the den (Tyler 2026-12-27)
    'graze e, graze w, watch e, spar e, lie e, spar w, watch ne, pace 2 1',
  ],
  coppercap_warrens: [
    'talk e, talk w, pace 2 0, talk e, work s, watch nw, talk w, watch ne',
    'work n, talk e, talk w, work w, watch nw, pace -2 0, work e, work e',
    'talk e, talk w, talk e, pace -2 1, talk w, work e, pace -3 0, work s',
    'work e, work e, talk e, talk e, work w, talk w, talk w, work e',
    'talk e, work s, work w, talk w, talk e, work s, watch e, talk w',
    'talk e, talk w, talk e, work w, talk w, talk e, pace 2 -1, talk w',
  ],
  mosslight_glade: [
    'pace -2 1, watch e, pace -2 1, talk e, watch w, pace 0 2, watch w, talk w',
    'talk e, pace -3 0, talk w, watch se, root nw, pace -2 -1, watch sw, watch nw',
    'work s, pace -2 -1, watch s, talk e, pace 2 1, root sw, watch sw, talk w',
    'root e, root w, lie e, root w, pace -2 0, work s, root se, watch e',
    'talk e, talk w, pace 2 -1, watch s, watch w, pace -2 -1, root e, watch se',
    'root nw, lie w, pace 2 1, root ne, watch sw, watch ne, pace 0 2, root se',
  ],
  wickstead: [
    'work e, pace -3 0, watch e, pace -3 0, work n, pace 2 -1, watch ne, watch sw',
    'work n, pace -3 0, pace 2 0, watch nw, work n, watch sw, pace 0 -2, watch e',
    'pace 2 0, work w, watch se, pace 0 2, pace -2 0, watch s, pace 0 2, work s',
    'graze s, pace 2 0, pace 0 2, work n, watch sw, pace 3 0, pace -2 -1, pace -2 -1',
    'talk e, work s, pace 2 1, pace 0 2, talk w, watch w, pace 0 2, work w',
    'work n, pace -2 0, watch w, pace 0 -2, watch sw, pace 3 0, work e, watch se',
  ],
  ash_gardens: [
    'root s, root sw, talk e, watch e, root e, root nw, root nw, talk w',
    'root e, root nw, root nw, root se, talk e, root ne, talk w, root w',
    'root s, root sw, talk e, root se, root w, root nw, watch e, talk w',
    'talk e, talk e, root ne, root e, root e, talk w, root nw, talk w',
    'talk e, talk w, watch s, root s, root sw, root s, watch w, root ne',
    'watch s, talk e, talk w, root se, root w, root s, watch s, root s',
  ],
  bellstone_cut: [
    'spar e, spar w, pace -2 -1, talk e, watch s, talk w, watch w, watch ne',
    'talk e, spar e, spar w, pace 0 -2, talk e, talk w, pace -3 0, talk w',
    'pace 2 -1, watch ne, pace -3 0, watch e, watch w, spar e, watch s, spar w',
    'pace -2 0, spar e, watch se, pace 0 2, spar w, talk e, talk w, watch ne',
    'talk e, talk w, spar e, pace -3 0, spar w, pace 2 -1, watch e, watch sw',
    'talk e, spar e, talk w, spar w, pace 2 1, talk e, pace -2 1, talk w',
  ],
  charwood: [
    'pace -2 0, watch s, pace -2 1, pace -2 -1, pace 0 -2, watch e, root se, watch sw',
    'pace 0 2, pace -2 1, root w, watch w, watch e, pace 2 0, pace 2 1, pace -3 0',
    'root ne, pace -2 1, pace 2 0, pace -2 1, watch e, watch sw, root s, pace 2 0',
    'pace 3 0, pace 3 0, watch nw, root ne, watch se, pace -3 0, watch se, pace -2 0',
    'pace 0 -2, pace 2 0, pace 2 0, root sw, watch e, watch sw, watch se, pace 0 2',
    'watch s, watch ne, pace 3 0, pace 2 0, pace -2 -1, watch e, watch nw, root s',
  ],
  cobalt_delvings: [
    'work e, work s, pace 0 2, root sw, watch nw, work n, watch se, work n',
    'root se, work s, pace -2 -1, work s, watch sw, root e, work e, watch s',
    'talk e, work w, root sw, pace 2 0, work e, talk w, root s, work n',
    'root w, work n, pace -2 1, root w, watch e, watch s, work e, root se',
    'talk w, talk e, work s, root ne, work s, pace -2 0, pace 2 -1, root e',
    'talk e, work n, talk w, pace 2 -1, root ne, work n, root s, watch e',
  ],
  gallowgate: [
    'work s, talk e, pace -2 -1, talk w, talk e, work n, watch s, talk w',
    'pace 0 -2, work w, talk e, watch nw, talk w, watch nw, pace -3 0, work s',
    'talk e, work n, graze e, talk e, talk w, talk w, pace -2 -1, work s',
    'graze n, work n, talk e, pace -2 0, watch e, watch s, talk w, watch ne',
    'talk e, talk w, work n, talk e, pace 2 0, talk w, watch ne, watch se',
    'talk e, work e, talk w, talk e, pace 3 0, talk w, watch ne, watch nw',
  ],
  greenfire_smelter: [
    'work n, pace 0 -2, pace 2 0, watch e, work w, pace 2 1, pace 2 -1, watch se',
    'work e, pace 2 0, watch nw, pace -2 0, pace 0 -2, root w, watch ne, work w',
    'root e, watch sw, pace -3 0, watch s, work w, pace 2 1, root e, watch ne',
    'watch s, root se, work e, pace 0 -2, watch sw, pace 0 -2, pace -2 1, work w',
    'pace 0 -2, watch w, pace 3 0, root nw, watch nw, pace 3 0, root ne, watch e',
    'root s, watch ne, root s, work w, pace 2 1, pace 2 1, watch ne, pace 2 0',
  ],
  hasks_ford: [
    'spar e, pace 2 -1, spar w, watch sw, watch ne, work e, pace -2 1, watch w',
    'pace 2 1, spar e, spar w, pace 2 -1, watch s, work n, watch e, pace -3 0',
    'spar e, spar w, work n, pace 0 2, watch e, watch nw, pace -2 1, watch sw',
    'work e, spar e, spar w, pace 2 1, watch s, pace -2 -1, pace -2 1, watch e',
    'spar e, spar w, pace 0 2, work s, watch s, pace 0 2, watch s, watch nw',
    'pace -3 0, spar e, work s, spar w, watch s, watch ne, pace -2 -1, pace 2 1',
  ],
  hobbs_fell: [
    'talk e, talk w, lie w, pace -2 0, watch sw, work n, pace 2 1, watch e',
    'lie w, talk e, talk w, pace 2 1, pace -2 0, watch e, graze n, work n',
    'talk e, talk e, root sw, talk w, talk w, pace 0 -2, lie w, work n',
    'root nw, talk e, talk w, lie w, root s, watch w, pace -2 0, pace -2 0',
    'talk e, talk w, talk e, lie e, talk w, pace 0 -2, pace -3 0, pace 0 2',
    'talk e, talk w, talk e, watch e, lie e, pace 0 2, pace -2 0, talk w',
  ],
  krells_hold: [
    'work s, talk e, talk e, talk w, work w, talk w, talk e, talk w',
    'work e, talk e, talk e, talk w, talk w, work e, watch ne, watch s',
    'talk e, pace -2 0, talk w, work n, watch e, watch nw, watch se, pace -2 1',
    'pace -2 1, watch nw, talk e, pace 2 1, root e, talk w, pace 0 2, watch ne',
    'talk e, talk e, talk w, pace -2 -1, talk w, watch nw, pace 3 0, watch nw',
  ],
  lime_kilns: [
    'pace -3 0, watch sw, work e, pace -3 0, pace 2 -1, watch sw, pace -2 -1, pace -2 0',
    'work n, pace 3 0, watch se, pace 3 0, pace 2 1, pace 2 1, work s, watch nw',
    'pace 0 2, pace -3 0, pace -2 -1, watch se, watch se, pace 2 1, work w, watch e',
    'pace -2 1, pace -3 0, watch ne, work e, watch sw, pace -3 0, pace 2 -1, pace -2 1',
    'pace 2 -1, watch s, pace 0 2, work s, watch se, watch w, pace -2 -1, pace 2 -1',
    'watch s, pace 0 -2, pace -2 -1, watch w, work s, pace -2 0, watch w, watch se',
  ],
  muster_barrows: [
    'spar e, spar w, watch w, pace 2 1, pace 2 -1, pace 2 -1, watch e, watch ne',
    'pace 2 -1, watch se, spar e, spar w, pace -2 0, pace -2 0, watch w, root w',
    'spar e, spar w, pace 0 2, watch n, pace -2 -1, watch sw, watch e, watch ne',
    'spar e, spar w, pace -3 0, watch sw, pace -2 1, watch sw, pace 0 2, watch sw',
    'pace 0 -2, spar e, spar w, pace 2 1, watch w, watch se, watch w, watch s',
    'pace -2 1, spar e, spar w, watch s, pace 0 2, pace 0 2, watch sw, pace 2 1',
    'watch s, pace 2 0, watch nw, spar e, pace 0 -2, pace -2 0, spar w, watch e',
  ],
  pyre_field: [
    'spar e, spar w, graze s, watch e, work s, spar e, pace 0 -2, spar w',
    'pace 2 0, pace 2 -1, spar e, spar w, watch sw, work n, watch ne, graze s',
    'work s, spar e, work n, pace 2 0, spar w, watch se, graze e, watch ne',
    'graze n, spar e, pace -2 1, watch sw, spar w, work w, watch s, graze sw',
    'spar e, pace -2 1, spar w, work e, pace 0 2, watch w, graze nw, watch e',
    'pace -2 0, work s, watch sw, pace -2 0, spar e, spar w, work s, watch ne',
  ],
  quickthorn_maze: [
    'pace 2 0, watch w, root nw, pace -2 1, root se, root s, root sw, pace 2 1',
    'root se, root sw, pace -2 1, root nw, watch w, root se, pace -2 0, root e',
    'pace -2 -1, root se, root e, watch e, root se, pace -2 0, root se, root nw',
    'root nw, pace -2 0, watch ne, root sw, pace 3 0, root s, root e, root w',
    'root se, root sw, root nw, pace 3 0, root e, watch sw, root se, pace 3 0',
    'watch s, root nw, root ne, pace -3 0, root se, root ne, root ne, watch w',
  ],
  sallow_moss: [
    'spar e, spar w, pace 2 -1, pace 0 -2, watch s, pace 3 0, watch w, watch w',
    'pace 2 1, spar e, pace 2 -1, spar w, watch s, watch se, pace -3 0, watch e',
    'spar e, spar e, pace 2 1, pace -2 1, spar w, spar w, watch sw, pace 2 1',
    'pace -2 -1, spar e, pace -2 1, pace -2 0, watch e, watch se, spar w, watch w',
    'spar e, spar w, spar e, pace -3 0, spar w, pace 2 -1, pace 0 -2, watch ne',
    'spar e, spar w, spar e, pace 0 -2, pace -2 -1, watch w, watch w, spar w',
  ],
  the_icehouse: [
    'root nw, root sw, work n, pace -2 1, root nw, work w, root ne, pace 0 -2',
    'work n, root se, root nw, pace 2 0, root nw, pace 2 -1, work n, root nw',
    'root ne, work e, pace -2 -1, root w, work n, root e, pace -2 -1, watch s',
    'pace 3 0, root se, work e, root w, pace 2 -1, root w, work n, root s',
    'work w, pace 0 2, root sw, work s, root sw, pace 2 1, watch e, root e',
    'watch s, pace 0 -2, root se, pace 2 -1, work e, root nw, root ne, work s',
  ],
  the_slake: [
    'spar e, spar w, pace 2 -1, watch ne, pace 2 -1, pace 2 0, watch w, watch w',
    'spar e, pace 2 1, spar w, watch s, watch s, pace 0 -2, watch nw, pace 2 0',
    'spar e, spar w, pace 2 1, watch ne, pace -2 1, pace -2 0, watch s, pace 2 -1',
    'pace 0 2, spar e, watch sw, pace -2 1, pace 3 0, spar w, watch nw, watch s',
    'pace -3 0, spar e, watch s, pace 2 0, spar w, watch s, watch nw, watch sw',
    'pace -2 -1, spar e, pace 0 2, watch e, watch se, spar w, watch nw, pace -2 1',
  ],
  the_tanyards: [
    'pace -3 0, work w, talk e, watch sw, watch w, pace -2 -1, talk w, work n',
    'talk e, pace 0 -2, work w, talk w, watch nw, watch nw, watch sw, pace -2 0',
    'talk e, pace 0 2, graze w, work s, talk w, watch s, watch ne, pace -2 -1',
    'graze w, pace 2 -1, work n, talk e, pace 2 -1, watch w, watch nw, talk w',
    'talk e, talk w, pace 2 0, talk e, work e, watch e, watch ne, talk w',
    'talk e, pace 3 0, talk w, work e, talk e, watch w, talk w, watch w',
  ],
});

/** What each of `map`'s packs does at rest: a list a pocket, [{ what, dir }] or a pacer's { what, dx, dy } a monster; none for a map with no row. */
export const scenesOf = (map) => (SCENES[map] || []).map((l) => l.split(', ').map((r) => {
  const [what, a, b] = r.split(' ');
  return what === 'pace' ? { what, dx: Number(a), dy: Number(b) } : { what, dir: a };
}));
