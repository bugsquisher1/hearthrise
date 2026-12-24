// tools/world-art/strike-lays.mjs — THE ORDER A SWING'S DRAWN FRAMES PLAY IN, PER FACING.
//
// The hunt shows a blow's spark and number on frame 3 of the attack clip (clip-hook.js CLIP_RULES.hitFrame), in every
// facing. A generated roll lands its weapon on whichever frame it likes: overhead at 3 and down at 4, or already swung
// round behind the body. Each row here is the raw frames' order (indices into the source row) that puts the weapon's
// landing on place 3, drops a frame that breaks the figure (a turn to the camera, a second weapon, a loose glow), and
// ends near the idle. No pixel is drawn or moved: build.mjs reads the row, so the source sheet stays the drawing.
//
//   LAYS    sprite -> facing -> order, six places as a rule (hunt-motion.js SKILL_MOTION names places 0 to 5)
//   FLINCHES the same for the `hit` clip, five places: a roll that drew its own burst, flame or flash over the struck body
//           (the hunt draws the spark itself) plays its clean frames; 00000 is a facing with none, which stands as it is struck
//   FALLS   sprite -> facing -> the facing whose fall it plays: a beast whose own fall never lies down lies as its neighbour does
//   TIDY    sprite -> facing -> n: loose specks of up to n pixels touching nothing are left out of that facing's attack
// A mask or weapon sheet follows its hero (its sidecar's mask_of), so a dye and a glow stay on the frame they were cut for.
// tests/strike-lays.mjs holds the table to the art.

const reskin = (ids, rows) => Object.fromEntries(ids.map((id) => [id, rows]));

export const LAYS = Object.freeze({
  /* heroes */
  outfit_frost_reaver: { se: '023410', e: '043210', w: '024105', sw: '023105', n: '023540', ne: '043210' },
  outfit_frost_reaver_twohand: { s: '023150', se: '023540', nw: '023105' },
  outfit_barrow_king: { e: '011340', ne: '013410', nw: '012340', w: '034150' },
  outfit_barrow_king_twohand: { s: '023450', se: '023510', w: '023500' },
  outfit_barrow_graveknight: { w: '023150', sw: '012500' },
  outfit_bellfounder: { sw: '023150', w: '034150', s: '123450' },
  outfit_bellstone_champion: { w: '033250', se: '013245', sw: '034150' },
  outfit_bellstone_quarryman: { e: '023450', w: '023540', sw: '034210' },
  outfit_copper_delver: { s: '134520', se: '034520', e: '023450', sw: '013250' },
  outfit_harvest_reeve: { e: '011000', ne: '044210', nw: '022140', sw: '011000' },
  outfit_hearth_flamewarden: { w: '011550' },
  outfit_hold_captain: { ne: '023410', w: '023150', sw: '034210', nw: '023150' },
  outfit_mosslight_stalker: { w: '022100', nw: '011000' },
  outfit_mosslight_stalker_scythe: { se: '012340' },
  outfit_pine_feller: { s: '012310', se: '012310', sw: '023540', e: '012341', w: '012351', n: '012341', nw: '012340' },
  outfit_pyre_sworn_scythe: { n: '013430', nw: '012340' },
  outfit_pyre_sworn_twohand: { s: '023410', se: '023450', ne: '012450' },
  outfit_roost_drakehide: { ne: '000110', nw: '011000', w: '011220' },
  outfit_slake_corsair: { ne: '001250' },
  outfit_druid: { se: '011345' },
  /* monsters */
  ...reskin(['barrow_knight', 'provost'], { e: '023100', w: '022100', sw: '013010' }),
  ...reskin(['sir_yew', 'captain_hask'], { w: '032100', sw: '022105', ne: '023105' }),
  ...reskin(['lost_visitor', 'dead_collier', 'dead_teamster'], { ne: '023500', n: '023500', nw: '023500' }),
  ...reskin(['stoker', 'turncoat_smelter'], { w: '034550' }),
  ...reskin(['pan_fire', 'crucible'], { s: '001234', se: '001234', e: '002145', nw: '002120', w: '001230', sw: '001230' }),
  ...reskin(['goblin_scavenger', 'goblin_coaler'], { sw: '023150' }),
  ...reskin(['pit_drowned'], { s: '023450', se: '023450', ne: '023450', nw: '023450', sw: '023450' }),
  the_burnmaster: { s: '123450', se: '123450', e: '034150', ne: '034150', n: '123450', nw: '012310', w: '024150', sw: '023150' },
  tanyard_flesher: { s: '123450', se: '123450', e: '023450', ne: '023450', n: '123450', nw: '023150', w: '023450', sw: '023140' },
  hide_slinger: { s: '123450', se: '123450', e: '034510', ne: '023150', n: '123450', nw: '023415', w: '034510', sw: '134510' },
  frozen_pikeman: { n: '011245', ne: '011245', nw: '011215' },
  lime_burner: { s: '034210', nw: '032105', w: '044150', sw: '032005', se: '012045' },
  foreman_hobb: { w: '032100', sw: '032105' },
  mother_brannock: { n: '011240', w: '012240', sw: '012340', se: '012340', e: '012240', nw: '012240', ne: '012340' },
  bargeman: { e: '122450', w: '031050' },
  bog_soldier: { ne: '011340', w: '122010' },
  charred_pikeman: { e: '023450', w: '033110' },
  hobgoblin_foreman: { e: '002420', se: '011245' },
  sleet_sprite: { e: '011210', sw: '011510', n: '012245' },
  sergeant_brill: { e: '023510', sw: '023140' },
  gaffer_nibb: { sw: '033210', ne: '023100' },
  wagonmaster: { e: '023450', sw: '013510', w: '012435' },
  ash_carrier: { sw: '013210' },
  rook_poacher: { n: '012330' },
  ice_cutter: { e: '014240' },
  ledge_wyvern: { se: '023540' },
  body_taker: { n: '023500', sw: '043150', ne: '043210' },
  banded_deserter: { w: '023105' },
  ash_sower: { s: '023410', se: '013240' },
  salt_boiler: { s: '123450', ne: '123410', e: '012340' },
  moss_hag: { n: '023410', sw: '123540' },
  chief_coppercap: { w: '023150', sw: '043210', n: '012320' },
  goblin_skulker: { w: '023100', se: '023540' },
  cistern_spider: { s: '013210' },
  pan_priest_ancel: { s: '023450', nw: '023450' },
  glade_poacher: { nw: '222345' },
  goblin_sluicer: { ne: '022450' },
  ogre_hurler: { s: '123450' },
  troll_brewer: { se: '034510' },
  troll_picker: { se: '034510' },
  grave_guard: { e: '023100', sw: '023100' },
  gatekeeper: { w: '023110' },
  reek: { n: '011210', s: '012341' },
  char_oak: { s: '012325', nw: '012325' },
  bannerman: { nw: '012340' },
  hasks_lookout: { sw: '01230' },
});

/** The flinches whose rolls drew a burst of their own: sprite -> facing -> the clean frames, in order. */
export const FLINCHES = Object.freeze({
  ash_sower: { s: '01110', se: '01344', e: '01344', ne: '04440', n: '00000', nw: '03344', w: '01221', sw: '01441' },
  resurrection_woman: { s: '04440', se: '01110', e: '01110', ne: '03344', n: '00000', nw: '03344', sw: '03344' },
  body_taker: { s: '01441', se: '01441', e: '01110', ne: '04440', n: '01221', nw: '01441', w: '04440', sw: '01441' },
  lime_burner: { s: '00000', se: '01110', nw: '01221', sw: '02220' },
  quicklime_wight: { se: '01110', e: '01110', ne: '01441', n: '01441', nw: '01110', w: '01110', sw: '01110' },
  the_burnmaster: { s: '01221', ne: '01221', n: '01221', sw: '01221' },
  hide_slinger: { s: '01441', se: '01441', e: '01221', ne: '01110', n: '01221', nw: '01221', sw: '00000' },
  tanyard_flesher: { s: '04440', se: '01221', e: '01110', ne: '00000', n: '01221', nw: '01221', w: '01441', sw: '01441' },
  mother_brannock: { w: '00000', sw: '01341' },
  peat_brute: { s: '00000', se: '04440', e: '00000', n: '01110', w: '01441', sw: '04440' },
  bog_soldier: { s: '04440', se: '04440', ne: '01221', nw: '04440', w: '04440', sw: '04440' },
  ice_cutter: { s: '01110', se: '01110', e: '04440', ne: '01110', n: '01110', nw: '00000', w: '01441', sw: '02344' },
  ...reskin(['chalk_golem', 'the_old_furnace'], { s: '00000', se: '01110', e: '01110', sw: '01110' }),
  ...reskin(['yard_bull', 'topiary_bull'], { w: '03443' }),
  char_oak: { n: '00000' },
  gaffer_nibb: { s: '04440', sw: '03330', e: '01110', w: '01110', nw: '01110', ne: '01220' },
  reek: { s: '01440', sw: '01110', se: '01440', e: '01341' },
  old_sallow: { n: '01231', nw: '01231' },
});

/** A fall that never lies down plays its neighbour's: sprite -> facing -> the facing it falls as (its corpse with it). */
export const FALLS = Object.freeze({
  ...reskin(['dire_gray', 'lurcher'], { s: 'se', n: 'e', ne: 'e', nw: 'sw', w: 'sw' }),
  grayjaw: { s: 'se', n: 'ne', nw: 'sw', w: 'sw' },
  briarcoat_wolf: { nw: 'sw', w: 'sw' },
  brook_bear: { s: 'nw', se: 'ne', e: 'ne', n: 'nw', w: 'nw', sw: 'nw' },
});

/** Facings whose attack frames carry loose specks: sprite -> facing -> the largest speck, in pixels, that is left out. */
export const TIDY = Object.freeze({
  ...reskin(['camp_boar', 'orchard_boar'], { se: 12, sw: 12 }),
  rook_poacher: { nw: 14 },
  hasks_lookout: { s: 10, se: 6 },
  bone_wall: { nw: 8 },
  granary_rat: { ne: 6, nw: 6, w: 6 },
  lord_krell: { w: 14, sw: 14 },
});

const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const ORDERS = { attack: LAYS, hit: FLINCHES };

/** The raw frame order of `id`'s swing or flinch in facing `d`, or null: it plays as drawn. */
export function layOf(id, anim, d) {
  const row = ORDERS[anim] && ORDERS[anim][id] && ORDERS[anim][id][d];
  return row ? [...row].map(Number) : null;
}

/** The facing whose drawn row `id` plays for clip `anim` in facing `d`: its own, but for a fall in FALLS. */
export const rowOf = (id, anim, d) => ((anim === 'death' || anim === 'corpse') && FALLS[id] && FALLS[id][d]) || d;

/** The largest loose speck left out of `id`'s attack in facing `d` (0: none). */
export const tidyOf = (id, anim, d) => (anim === 'attack' && TIDY[id] && TIDY[id][d]) || 0;

/** `img` with every island of at most `max` pixels cleared, the figure (its largest island) always kept. */
export function dropSpecks(img, max) {
  const { width: w, height: h } = img, seen = new Uint8Array(w * h), islands = [];
  const lit = (i) => img.data[i * 4 + 3] > 0;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !lit(start)) continue;
    const island = [start];
    seen[start] = 1;
    for (let k = 0; k < island.length; k++) {
      const x = island[k] % w, y = (island[k] - x) / w;
      for (const [dx, dy] of DIRECTIONS) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[j] && lit(j)) { seen[j] = 1; island.push(j); }
      }
    }
    islands.push(island);
  }
  const body = Math.max(0, ...islands.map((a) => a.length));
  const data = img.data.slice();
  for (const a of islands) if (a.length <= max && a.length < body) for (const i of a) data.fill(0, i * 4, i * 4 + 4);
  return { ...img, data };
}
