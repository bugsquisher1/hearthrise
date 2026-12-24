// ════════════════════════════════════════════════════════════════════════
// tools/world-art/wardrobe-weapons.mjs — THE 16 WARDROBE LOOKS' WEAPON KEYS (lane/wardrobe-art, 2026-12-14; read through weapon-masks.mjs WEAPON_MASKS).
//
// The same spec shape as the shipped heroes' (weapon-masks.mjs): per outfit, materials, `use`, and shapes per facing. A look's weapon is the pixels of
// the material that is the weapon's own (a lantern's glow, a sickle's steel, a bow's bone) under shapes that keep the body's same-colored pixels out:
// BOX the whole frame where the weapon's colour is nowhere else on the figure, `out(x0, x1)` the columns outside the figure's torso where the plate or
// the cloth shares it, and CUT the apron, the shirt front or the legs where they do. One box set answers every clip of a facing (the swings are
// covered by the same boxes), so a swing frame may drop the pixels of a blade that crosses the body, and a weapon drawn only in the swing (the
// Roost Drakehide's bone sword) has a key for the swing alone. Written by eye from the idle, walk and swing frames at x3 (review: weapon key over
// the art, 8 facings x idle, blow, walk), each look read once or twice; the keys are a glow, not a hitbox.
// ════════════════════════════════════════════════════════════════════════
const OUTLINE = (v) => ['outline', { v: [0, v] }];
const BOX = (x0, y0, x1, y1) => ['box', x0, y0, x1, y1];
const CUT = (x0, y0, x1, y1) => ['cut', x0, y0, x1, y1];

export const WARDROBE_WEAPONS = Object.freeze({
  grave_warden: (() => {
    return {
      materials: [OUTLINE(0.14), ['glow', { h: [25, 50], s: [0.5, 1], v: [0.85, 1] }]],
      use: ['glow'],
      rects: { s: [BOX(4, 20, 60, 60)], e: [BOX(4, 20, 60, 60)], n: [BOX(4, 20, 60, 60)], w: [BOX(4, 20, 60, 60)], se: [BOX(4, 20, 60, 60)], sw: [BOX(4, 20, 60, 60)], ne: [BOX(4, 20, 60, 60)], nw: [BOX(4, 20, 60, 60)] },
    };
  })(),
  copper_delver: (() => {
    /* picks held at the sides: steel outside the torso's columns, and over the head */
    const out=(x0,x1)=>[BOX(0,20,x0-1,58),BOX(x1+1,20,63,58),BOX(0,0,63,24)];
    return {
      materials: [OUTLINE(0.12), ['steel', { h: [200, 240], s: [0, 0.14], v: [0.44, 1] }], ['steel', { h: [0, 70], s: [0, 0.14], v: [0.6, 1] }]],
      use: ['steel'],
      rects: { s: out(25,41), e: out(24,36), n: out(24,40), w: out(24,37), se: out(24,41), sw: out(24,40), ne: out(24,38), nw: out(24,38) },
    };
  })(),
  harvest_reeve: (() => {
    const ALL=[BOX(0,16,63,60)];
    return {
      materials: [OUTLINE(0.12), ['steel', { s: [0, 0.16], v: [0.3, 1] }]],
      use: ['steel'],
      rects: { s: ALL, e: ALL, n: ALL, w: ALL, se: ALL, sw: ALL, ne: ALL, nw: ALL },
    };
  })(),
  bargeman_oilskins: (() => {
    const ALL=[BOX(0,16,63,62), CUT(22,52,42,63)];
    return {
      materials: [OUTLINE(0.12), ['iron', { s: [0, 0.12], v: [0.36, 1] }], ['yellow', { h: [48, 70], s: [0.3, 1], v: [0.8, 1] }]],
      use: ['iron', 'yellow'],
      rects: { s: ALL, e: ALL, n: ALL, w: ALL, se: ALL, sw: ALL, ne: ALL, nw: ALL },
    };
  })(),
  pine_feller: (() => {
    const ALL=[BOX(0,12,63,62), CUT(22,50,42,63), CUT(23,31,42,49)];
    return {
      materials: [OUTLINE(0.12), ['steel', { s: [0, 0.14], v: [0.5, 0.82] }]],
      use: ['steel'],
      rects: { s: ALL, e: ALL, n: ALL, w: ALL, se: ALL, sw: ALL, ne: ALL, nw: ALL },
    };
  })(),
  salt_boiler_garb: (() => {
    const ALL=[BOX(0,12,63,62), CUT(22,35,35,53)];
    return {
      materials: [OUTLINE(0.12), ['wood', { h: [26, 34], s: [0.62, 0.8], v: [0.44, 0.52] }]],
      use: ['wood'],
      rects: { s: ALL, e: ALL, n: ALL, w: ALL, se: ALL, sw: ALL, ne: ALL, nw: ALL },
    };
  })(),
  bellstone_quarryman: (() => {
    /* the sledge's head hangs low at the hip: its steel down there only (the plate above is the same grey) */
    const out=(x0,x1)=>[BOX(0,40,63,62),CUT(x0,40,x1,62)];
    return {
      materials: [OUTLINE(0.12), ['steel', { s: [0, 0.14], v: [0.38, 0.95] }], ['haft', { h: [18, 40], s: [0.4, 0.7], v: [0.38, 0.6] }]],
      use: ['steel', 'haft'],
      rects: { s: out(26,38), e: [BOX(0,53,63,62)], n: out(26,38), w: [BOX(0,53,63,62)], se: [BOX(0,53,63,62)], sw: out(26,38), ne: out(26,38), nw: [BOX(0,53,63,62)] },
    };
  })(),
  pyre_stoker: (() => {
    const out=(x0,x1)=>[BOX(0,16,x0-1,62),BOX(x1+1,16,63,62)];
    /* the poker is black iron outside the body's columns: the dark pixels there (its own pixels, with the body's outline kept off by the columns) */
    return {
      materials: [['pole', { v: [0, 0.14] }]],
      use: ['pole'],
      rects: { s: out(24,40), e: out(25,37), n: out(24,41), w: out(25,37), se: out(24,40), sw: out(24,41), ne: out(24,41), nw: out(24,39) },
    };
  })(),
  bellstone_champion: (() => {
    /* the two-hander's blade: its pale steel outside the figure's torso columns (the plate shares the colour) */
    const out=(x0,x1)=>[BOX(0,34,x0-1,62),BOX(x1+1,34,63,62)];
    return {
      materials: [OUTLINE(0.12), ['blade', { h: [150, 200], s: [0.04, 0.22], v: [0.86, 1] }], ['blade', { s: [0, 0.12], v: [0.3, 1] }]],
      use: ['blade'],
      rects: { s: out(24,38), e: out(25,37), n: out(24,38), w: out(25,37), se: out(24,38), sw: out(24,38), ne: out(24,38), nw: out(24,38) },
    };
  })(),
  muster_warlord: (() => {
    /* the great axe's steel outside the armour's columns (the plate is the same grey) */
    const out=(x0,x1)=>[BOX(0,36,63,62),CUT(x0,36,x1,62)];
    return {
      materials: [OUTLINE(0.12), ['steel', { s: [0, 0.14], v: [0.38, 1] }], ['haft', { h: [18, 40], s: [0.4, 0.7], v: [0.38, 0.6] }]],
      use: ['steel', 'haft'],
      rects: { s: out(23,39), e: out(27,36), n: out(23,39), w: out(27,36), se: out(24,38), sw: out(24,38), ne: out(23,39), nw: out(23,39) },
    };
  })(),
  glade_staghunter: (() => {
    /* the horn bow is bone-pale like the antlers on the hood: only below the antlers' rows */
    const ALL=[BOX(0,33,63,62)];
    return {
      materials: [OUTLINE(0.12), ['bone', { s: [0, 0.3], v: [0.8, 1] }]],
      use: ['bone'],
      rects: { s: ALL, e: ALL, n: ALL, w: ALL, se: ALL, sw: ALL, ne: ALL, nw: ALL,
        /* the redrawn swings: the raised bow's horn stands over the hood; elsewhere it is wood, or behind the cloak */
        'attack.e': null, 'attack.n.2': [BOX(28,2,36,20)], 'attack.n.3': [BOX(28,2,36,20)], 'attack.n.4': [BOX(28,2,36,20)], 'attack.n.5': null, 'attack.ne.1': [BOX(34,10,39,24)], 'attack.ne.2': [BOX(32,2,37,18)], 'attack.ne.3': [BOX(32,2,37,18)], 'attack.ne.4': [BOX(37,14,42,28)] },
    };
  })(),
  hold_captain: (() => {
    /* the sword's pale steel below the fur collar */
    const ALL=[BOX(0,33,63,62)];
    return {
      materials: [OUTLINE(0.12), ['blade', { h: [150, 235], s: [0.03, 0.2], v: [0.72, 1] }], ['blade', { s: [0, 0.03], v: [0.97, 1] }]],
      use: ['blade'],
      rects: { s: ALL, e: ALL, n: ALL, w: ALL, se: ALL, sw: ALL, ne: [BOX(0,10,63,62), CUT(20, 22, 37, 34)], nw: ALL,
        'attack.n.1': [BOX(26,2,37,21)], 'attack.n.2': [BOX(26,2,37,21)], 'attack.n.3': [BOX(41,38,56,48)], 'attack.n.4': [BOX(41,38,56,48)], 'attack.n.5': [BOX(41,38,56,48)] },
    };
  })(),
  barrow_graveknight: (() => {
    /* the bone blade (and the shield on his arm) outside the body's columns: the bones of the figure are the same pale */
    const out=(x0,x1)=>[BOX(0,30,x0-1,62),BOX(x1+1,30,63,62)];
    return {
      materials: [OUTLINE(0.12), ['bone', { h: [30, 60], s: [0, 0.25], v: [0.74, 1] }]],
      use: ['bone'],
      rects: { s: out(24,39), e: out(25,37), n: out(21,41), w: out(26,36), se: out(24,38), sw: out(24,38), ne: out(21,41), nw: out(24,38) },
    };
  })(),
  slake_corsair: (() => {
    /* the cutlass's pale steel; the cream shirt front is cut out */
    const ALL=[BOX(0,28,63,62), CUT(26,32,38,45)];
    return {
      materials: [OUTLINE(0.12), ['blade', { h: [150, 235], s: [0, 0.2], v: [0.7, 1] }]],
      use: ['blade'],
      rects: { s: ALL, e: ALL, n: ALL, w: ALL, se: ALL, sw: ALL, ne: ALL, nw: ALL },
    };
  })(),
  hearth_flamewarden: (() => {
    /* the staff and its iron basket: the dark iron outside the robe's columns */
    const out=(x0,x1)=>[BOX(0,16,x0-1,62),BOX(x1+1,16,63,62)];
    return {
      materials: [OUTLINE(0.12), ['iron', { s: [0, 0.1], v: [0.2, 0.5] }]],
      use: ['iron'],
      rects: { s: out(25,40), e: out(26,37), n: out(24,41), w: out(26,37), se: out(25,38), sw: out(25,38), ne: out(24,41), nw: out(24,39) },
    };
  })(),
});
