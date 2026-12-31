// tools/world-art/first-grounds-picks-2026-12-25.mjs — WHICH DRAWINGS THE FIRST GROUNDS' CREATURES WEAR (import-first-grounds-2026-12-25.mjs lays them).
//   from    the folder under moves/ · set, cls  its atlas set and size class (src/data/world/art-budget.js) · hover  a flier's height
//   takes   { clip: { facing | all: take } }, the second or third drawing where the first went wrong
//   newest  every facing lays the last take drawn of it, unless `takes` names one · shrink  a drawing made too large for its kind, brought to this share of it · strand  a thin tail keeps its colour through a shrink
//   clips   { clip: { lay, by: { facing: lay }, fps, hit } }, over the importer's own defaults · extra  clips past the five every creature has
//   swap    { clip: { facing: other clip } } · mirror  { clip: { facing: facing } }, for a creature the same on both sides
//   turn    { clip: { facing: facing } }, another facing's drawing as it is · melt  a body of ooze that sinks in these steps in place of a drawn death
//   lift    whole value steps up its ramps, for a body that sinks into its dark floor (build.mjs lockOf)
//   rim     [steps, stone steps, ...ramps]: the ring just inside the outline lifted that far, for a dark body on the darkest floors; [-steps]: darkened, for a light floor (lock.mjs rimLight)
//   stir    how few pixels of its idle may move (idle-clip.mjs MIN_MOTION asks 12) · spindly  legs too thin to be read as feet: how far their tips may reach under the contact row
//   mark    [dx, dy]: the creature was drawn without its mark; moves/<from>/mark.json holds it on the still, whose corner sits here on the clips' canvas
//   also    palette colours its stills don't wear and its clips may (the inside of a mouth) · crumb  the smallest loose piece kept, a share of the body

/* a wide body fighting up and across turns its side to the fight, so its face and teeth show: from behind he was a brown back over the heroes */
const SIDE_ON = Object.freeze({ ne: 'e', nw: 'w' });

export const PICKS = Object.freeze({
  /* its flinch grew ears like a hare's from the third drawing on */
  cellar_rat: { from: 'cellar_rat', set: 'cellarfolk', cls: 'small_vermin', clips: { hit: { by: { s: [1, 2, 2, 1, 0], e: [1, 2, 3, 2, 1], ne: [1, 1, 0, 1, 0] } } } },
  /* a standing rat seen from behind threw its head back, and its bite turned it round (attack.2 is drawn again for that facing) */
  giant_rat: { from: 'giant_rat', set: 'cellarfolk', cls: 'hound', swap: { idle: { n: 'walk' } }, mirror: { death: { e: 'w' } } },
  /* it grew a horn at rest, a mouth of teeth in its south bite, and stood through its death on five facings: the same on both sides, it lays its west drawings there */
  grain_beetle: { from: 'grain_beetle', set: 'cellarfolk', cls: 'small_vermin', spindly: 5, swap: { idle: { s: 'walk', n: 'walk', nw: 'walk' }, attack: { s: 'hit' } },
    mirror: { idle: { se: 'sw', e: 'w', ne: 'nw' }, walk: { se: 'sw', e: 'w', ne: 'nw' }, attack: { se: 'sw' }, death: { s: 'sw', se: 'sw', n: 'w', ne: 'w', nw: 'e' } } },
  /* seen from behind its bite put a mouth on the wrong end, so it rears there instead; its south-east walk grew a hat */
  cellar_spider: { from: 'cellar_spider', set: 'cellarfolk', cls: 'hound', spindly: 6, takes: { death: { all: 2 } }, swap: { attack: { n: 'hit', ne: 'hit', nw: 'hit' } }, mirror: { walk: { se: 'sw' }, death: { ne: 'nw' } } },
  /* the boss a new hero learns the interrupt on. Seen from behind his strikes grew sparks and a second tail: there he rears (his own idle) and drops. His west bites
     blew fire and his front rear-up stood up as another beast, so those lay the other side's. */
  gnawler: { from: 'gnawler_s', set: 'cellarfolk', cls: 'miniboss', extra: ['windup', 'lunge', 'stagger'],
    takes: { windup: { s: 2 }, lunge: { s: 2 }, stagger: { s: 2 } },
    swap: { attack: { n: 'idle' }, hit: { n: 'idle' }, windup: { n: 'idle' }, lunge: { n: 'idle' }, stagger: { n: 'idle' } },
    mirror: { attack: { w: 'e', sw: 'se' }, hit: { e: 'w' }, lunge: { sw: 'se' }, stagger: { sw: 'se' } }, turn: { idle: SIDE_ON, attack: SIDE_ON, hit: SIDE_ON, windup: SIDE_ON, lunge: SIDE_ON, stagger: SIDE_ON },
    clips: { attack: { by: { n: [1, 2, 3, 2, 1, 0] } }, hit: { by: { n: [1, 2, 2, 1, 0] } }, windup: { lay: [1, 2, 3, 4, 5, 6], by: { s: [2, 3, 4, 5, 6, 7], n: [1, 2, 3, 4, 3, 4] } },
      lunge: { hit: 3, by: { s: [1, 2, 2, 4, 5, 6, 7, 8], n: [4, 3, 2, 1, 0, 0, 0, 1] } }, stagger: { by: { n: [4, 3, 2, 1, 0, 1, 0, 0] } } } },
  /* Tyler, 2026-12-25: "All the tails are disgusting let's remove that everything else is great". A plain red cloak falls down his back in every view. */
  rat_king_clan: { from: 'rat_king_plain', set: 'clanboss', cls: 'boss', crumb: 0.01, holdLegs: true,
    takes: { idle: { all: 3, e: '', n: '', w: '', se: '' }, walk: { all: 2, s: 3, sw: 3 }, attack: { all: 3 }, hit: { e: 3, nw: 3 }, death: { all: 2, s: 3, sw: 3 } },
    mirror: { attack: { e: 'w' } } },   // facing east the mace came out of his mouth
  /* THE SEWER. Eyes opened on the Drain Rat's back when it walked away, and a moon rose over two of its deaths. */
  sewer_rat: { from: 'drain_rat', set: 'sewerfolk', cls: 'hound', lift: 1, swap: { attack: { n: 'hit' } }, mirror: { idle: { ne: 'nw' } },
    clips: { walk: { by: { n: [1, 1, 0, 0, 1, 1, 0, 0] } }, attack: { by: { se: [1, 2, 3, 5, 6, 0] } }, death: { by: { n: [1, 2, 3, 4, 5, 6], se: [1, 2, 3, 4, 5, 6], sw: [1, 2, 3, 4, 5, 6] } } } },
  /* its wings turned brown from the side, and it never fell seen from behind */
  sewer_bat: { from: 'culvert_bat', set: 'sewerfolk', cls: 'great_flier', hover: 8, swap: { attack: { e: 'walk' } }, mirror: { attack: { w: 'e' }, hit: { w: 'e' }, death: { se: 'sw', nw: 'sw' } }, turn: { death: { ne: 'e', n: 's' } } },
  /* its death flashed blue and grew horns: it sinks into its own puddle instead */
  sewer_slime: { from: 'sump_slime', set: 'sewerfolk', cls: 'hound', lift: 1, melt: [0.94, 0.8, 0.64, 0.5, 0.38, 0.3, 0.24], swap: { idle: { ne: 'walk', nw: 'walk' } },
    mirror: { idle: { sw: 'se' }, walk: { sw: 'se' }, attack: { w: 'e' }, hit: { sw: 'se' } }, clips: { attack: { by: { nw: [1, 2, 2, 6, 7, 8] } }, hit: { by: { s: [4, 4, 5, 6, 0] } } } },
  /* three facings lost the lantern or the pole: each lays its other side's */
  sewer_kobold: { from: 'sewer_kobold', set: 'sewerfolk', cls: 'poled', mirror: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { sw: 'se', e: 'w', ...(c === 'attack' ? {} : { ne: 'nw' }) }])),
    turn: { attack: { nw: 'w', ne: 'e' } }, clips: { attack: { by: { n: [1, 2, 4, 8, 8, 0], se: [1, 2, 2, 5, 5, 8], w: [1, 2, 3, 6, 7, 8] } } } },
  /* drawn without the green glass on its back, which no clip could hold still, and marked again here; a flash burst from its flinch, so it ducks as its bite starts */
  sewer_spider: { from: 'cistern_plain', set: 'sewerfolk', cls: 'hound', spindly: 6, mark: [8, 12], mirror: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { se: 'sw', e: 'w', ne: 'nw' }])),
    swap: { hit: { s: 'attack' } }, clips: { walk: { by: { s: [1, 2, 3, 4, 4, 3, 2, 1], sw: [0, 4, 4, 5, 6, 7, 8, 8] } }, attack: { by: { w: [1, 2, 3, 5, 7, 8], sw: [1, 3, 4, 5, 5, 8] } }, hit: { by: { s: [1, 2, 2, 1, 0], sw: [1, 2, 2, 1, 0] } } } },
  /* MEADOWBROOK THICKET. */
  gray_whelp: { from: 'gray_whelp_b', set: 'forest', cls: 'vermin', newest: true, shrink: 2 / 3 },
  gray_wolf: { from: 'gray_wolf', set: 'forest', cls: 'beast', newest: true, shrink: 3 / 4 },
  briarcoat_wolf: { from: 'briarcoat_b', set: 'forest', cls: 'beast', newest: true, shrink: 3 / 4 },
  dire_gray: { from: 'dire_gray_b', set: 'forest', cls: 'beast_wide', newest: true, shrink: 7 / 8, lift: 2, mirror: { idle: { se: 'sw' } } },
  /* puffs of breath and a second tusk grew on three facings, and her harness came off as she bit: each of those lays its other side's */
  grayjaw: { from: 'grayjaw', set: 'forest', cls: 'miniboss', newest: true, mirror: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { se: 'sw', e: 'w', nw: 'ne' }])) },
  /* a plain wild boar, drawn beside the one with apple boughs on its back (moves/orchard_boar); from straight behind an ear grew into a paddle */
  orchard_boar: { from: 'orchard_boar_b', set: 'forest', cls: 'beast_wide', newest: true, shrink: 7 / 8, turn: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { n: 'ne' }])) },
  /* WICKSTEAD. */
  granary_rat: { from: 'granary_rat_b', set: 'stead', cls: 'hound', newest: true, shrink: 3 / 4, strand: true, spindly: 4 },
  barn_wasp: { from: 'barn_wasp', set: 'stead', cls: 'vermin_flier', newest: true, shrink: 5 / 8, hover: 6, mirror: { hit: { ne: 'nw' } } },
  barn_spider: { from: 'barn_spider', set: 'stead', cls: 'hound', newest: true, shrink: 3 / 4, spindly: 6, mirror: { hit: { se: 'sw' } } },
  turncoat: { from: 'turncoat_b', set: 'stead', cls: 'brute', newest: true, shrink: 3 / 4 },
  /* MOSSLIGHT GLADE. */
  carrion_crow: { from: 'carrion_crow', set: 'glade', cls: 'great_flier', lift: 1, rim: [2, 3], newest: true, shrink: 3 / 4, hover: 8 },
  glade_poacher: { from: 'glade_poacher', set: 'glade', cls: 'brute', lift: 1, rim: [1, 2], newest: true, holdLegs: true, shrink: 3 / 4 },
  walking_vine: { from: 'walking_vine', set: 'glade', cls: 'brute', newest: true, shrink: 3 / 4 },
  goblin_sluicer: { from: 'goblin_sluicer', set: 'glade', cls: 'hound', newest: true, shrink: 5 / 8 },
  /* its walk up and to the right was drawn from straight behind, though it stands and strikes there from the side */
  brook_bear: { from: 'brook_bear', set: 'glade', cls: 'beast_wide', newest: true, shrink: 7 / 8, turn: { walk: { ne: 'e' } } },
  /* down and to the right he stood with the bow in his other hand and set it down between shots */
  rook_poacher: { from: 'rook_poacher', set: 'glade', cls: 'champion', lift: 1, rim: [1, 2], newest: true, holdLegs: true, mirror: Object.fromEntries(['idle', 'death', 'hit'].map((c) => [c, { se: 'sw' }])), clips: { attack: { by: { se: [3, 3, 5, 6, 6, 3], sw: [3, 3, 5, 6, 6, 3] } } } },
  /* THE MAZE. */
  lost_visitor: { from: 'lost_visitor', set: 'mazefolk', cls: 'brute', lift: 1, rim: [2, 3], newest: true, shrink: 3 / 4 },
  quickthorn: { from: 'quickthorn', set: 'mazefolk', cls: 'hound', newest: true, shrink: 3 / 4, spindly: 3 },
  rosehip: { from: 'rosehip', set: 'mazefolk', cls: 'hound', newest: true, shrink: 3 / 4, swap: { idle: { n: 'walk' } } },
  topiary_bull: { from: 'topiary_bull', set: 'mazefolk', cls: 'beast_wide', newest: true, shrink: 7 / 8 },
  sir_yew: { from: 'sir_yew', set: 'mazefolk', cls: 'champion', newest: true, shrink: 7 / 8 },
  /* BELLSTONE CUT. */
  pit_drowned: { from: 'pit_drowned', set: 'bellstone', cls: 'brute', newest: true, shrink: 3 / 4 },
  /* up and to the left he walked with the axe in his other hand */
  banded_deserter: { from: 'banded_deserter', set: 'bellstone', cls: 'brute_wide', newest: true, shrink: 7 / 8, turn: { walk: { nw: 'n' } } },
  cut_jackdaw: { from: 'cut_jackdaw', set: 'bellstone', cls: 'hound', newest: true, shrink: 3 / 4, mirror: { idle: { e: 'w' } } },
  turncoat_bowman: { from: 'turncoat_bowman', set: 'bellstone', cls: 'brute', newest: true, holdLegs: true, shrink: 3 / 4 },
  sergeant_brill: { from: 'sergeant_brill', set: 'bellstone', cls: 'champion', newest: true },
  /* THE COPPERCAP WARRENS. */
  goblin_scavenger: { from: 'goblin_scavenger', set: 'warren', cls: 'hound', lift: 1, rim: [1, 3], newest: true, shrink: 5 / 8 },
  goblin_skulker: { from: 'goblin_skulker', set: 'warren', cls: 'hound', lift: 2, rim: [2, 4], newest: true, shrink: 3 / 4 },
  goblin_digger: { from: 'goblin_digger', set: 'warren', cls: 'hound', newest: true, shrink: 5 / 8, stir: 9 },
  chief_coppercap: { from: 'chief_coppercap', set: 'warren', cls: 'champion', newest: true, holdLegs: true, shrink: 3 / 4 },
  hobgoblin_foreman: { from: 'hobgoblin_foreman', set: 'warren', cls: 'brute_wide', newest: true, holdLegs: true, shrink: 3 / 4 },
  /* THE OLD SMELTER. */
  slagling: { from: 'slagling', set: 'smeltfolk', cls: 'hound', newest: true, shrink: 3 / 4, spindly: 5 },
  goblin_coaler: { from: 'goblin_coaler', set: 'smeltfolk', cls: 'hound', lift: 1, rim: [1, 3], newest: true, shrink: 3 / 4 },
  crucible: { from: 'crucible', set: 'smeltfolk', cls: 'hound', newest: true, shrink: 3 / 4 },
  turncoat_smelter: { from: 'turncoat_smelter', set: 'smeltfolk', cls: 'brute_wide', newest: true, shrink: 7 / 8, stir: 5 },
  the_old_furnace: { from: 'the_old_furnace', set: 'smeltfolk', cls: 'champion', newest: true, shrink: 7 / 8 },
  /* HASK'S FORD. */
  banded_pikeman: { from: 'banded_pikeman', set: 'march', cls: 'brute_wide', newest: true, shrink: 3 / 4, lift: 1, rim: [1, 8] },
  fordsunk: { from: 'fordsunk', set: 'march', cls: 'brute_wide', newest: true, shrink: 7 / 8, lift: 1, rim: [3, 8] },
  /* the Ledger Wight: the march set's id for him (monster-art.js HUNT_ART_ALIAS) */
  wight: { from: 'ledger_wight', set: 'march', cls: 'brute', newest: true, shrink: 3 / 4, lift: 1, rim: [2, 8] },
  bannerman: { from: 'bannerman', set: 'march', cls: 'champion', newest: true, shrink: 7 / 8, lift: 1, rim: [1, 7, 'cloth'] },
  /* THE ICEHOUSE. */
  /* three of its falls left the block standing, so it melts where it stands, as the Sewer's slime does */
  ice_block: { from: 'ice_block', set: 'icefolk', cls: 'hound', newest: true, shrink: 3 / 4, melt: [0.94, 0.8, 0.64, 0.5, 0.38, 0.3, 0.24] },
  /* up and to the left his back hid the saw, so he takes his other side there */
  ice_cutter: { from: 'ice_cutter', set: 'icefolk', cls: 'brute_wide', newest: true, shrink: 3 / 4, lift: 1, rim: [1, 8], mirror: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { nw: 'ne' }])) },
  sleet_sprite: { from: 'sleet_sprite', set: 'icefolk', cls: 'brute', newest: true, shrink: 3 / 4, rim: [3, 8] },
  frozen_pikeman: { from: 'frozen_pikeman', set: 'icefolk', cls: 'brute_wide', newest: true, shrink: 7 / 8, rim: [1, 8] },
  /* his left side barely lifted a hand to strike, and a scrap of coat flew off it as he walked: both take his right side's */
  coldwell: { from: 'coldwell', set: 'icefolk', cls: 'champion', newest: true, lift: 1, rim: [1, 8], mirror: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { w: 'e', sw: 'se' }])) },
  /* THE SLAKE. */
  /* two shoots grew out of his back as he walked down the screen */
  greened_pikeman: { from: 'greened_pikeman', set: 'slake', cls: 'brute_wide', newest: true, shrink: 3 / 4, lift: 1, rim: [1, 8], turn: { walk: { s: 'se' } } },
  bargeman: { from: 'bargeman', set: 'slake', cls: 'brute_wide', newest: true, shrink: 3 / 4, lift: 1, rim: [2, 8] },
  mudlark: { from: 'mudlark', set: 'slake', cls: 'hound', newest: true, shrink: 3 / 4, lift: 1, rim: [1, 8] },
  /* Tyler, 2026-12-25: he and the Bannerman read as twins. He went into the river wrapped in the flag and came out the same way (note_color_sergeant):
     low, wide, on four fists, and no pole */
  color_sergeant: { from: 'color_sergeant_b', set: 'slake', cls: 'miniboss', newest: true, shrink: 5 / 6, lift: 1, rim: [2, 8] },
  /* THE MUSTER BARROWS. */
  barrow_pikeman: { from: 'barrow_pikeman_b', set: 'muster', cls: 'brute_wide', lift: 1, rim: [1, 5, 'earth', 'bronze'], newest: true, shrink: 3 / 4 },
  cairn_wight: { from: 'cairn_wight_b', set: 'muster', cls: 'brute_wide', lift: 1, rim: [2, 8], newest: true, shrink: 5 / 6 },
  /* the ground's leader, the Barrow Knight, stands a head over them */
  barrow_knight: { from: 'muster_knight_b', set: 'muster', cls: 'champion', lift: 1, rim: [1, 8], newest: true, shrink: 5 / 6, turn: { attack: { s: 'se' } },
    clips: { attack: { by: { e: [0, 0, 1, 4, 5, 7], w: [0, 0, 1, 4, 5, 7] } } } },
  /* his cloak blew out twice his width as he walked to the right */
  captain_hask: { from: 'captain_hask', set: 'muster', cls: 'boss', lift: 1, rim: [1, 5, 'cloth'], newest: true, mirror: { walk: { e: 'w' } } },
  /* HOBB'S FELL. Foreman Hobb rides on the thing he works; the others are his crew and the wood itself. */
  foreman_hobb: { from: 'foreman_hobb', set: 'fellfolk', cls: 'boss', lift: 1, rim: [2, 8], newest: true, takes: { attack: { e: 1, w: 1, ne: 1 } }, mirror: { attack: { nw: 'ne' } },
    /* side on, his swing began with a gray crescent in the air */
    clips: { attack: { by: { e: [0, 0, 7, 4, 5, 7], w: [0, 0, 7, 4, 5, 7], ne: [0, 1, 3, 3, 7, 8] } } } },
  ogre_bucker: { from: 'ogre_bucker', set: 'fellfolk', cls: 'brute_wide', rim: [2, 8], newest: true },
  ogre_hurler: { from: 'ogre_hurler', set: 'fellfolk', cls: 'brute_wide', rim: [3, 8], newest: true, shrink: 5 / 6, clips: { attack: { by: { e: [1, 3, 4, 5, 7, 8], w: [1, 3, 4, 5, 7, 8] } } } },
  camp_boar: { from: 'camp_boar', set: 'fellfolk', cls: 'beast_wide', lift: 2, rim: [1, 8], newest: true },
  pitch_pine: { from: 'pitch_pine', set: 'fellfolk', cls: 'brute_wide', lift: 2, rim: [1, 8], newest: true, shrink: 7 / 8,
    clips: { attack: { by: { e: [0, 2, 3, 7, 1, 8], w: [0, 2, 3, 7, 1, 8] } } } },
  /* THE PYRE FIELD. What the fires left: three men burned into one, a man who carries his furnace, a hound with coals in its ribs, and smoke that lies down like a snake. */
  provost: { from: 'provost', set: 'pyrefolk', cls: 'boss', lift: 1, rim: [-1], newest: true },
  charred_pikeman: { from: 'charred_pikeman', set: 'pyrefolk', cls: 'beast_wide', lift: 2, newest: true, holdLegs: true, shrink: 7 / 8 },
  stoker: { from: 'stoker', set: 'pyrefolk', cls: 'brute_wide', lift: 2, newest: true, shrink: 7 / 8 },
  lurcher: { from: 'lurcher', set: 'pyrefolk', cls: 'beast_wide', rim: [-1], newest: true, shrink: 7 / 8 },
  pyre_wraith: { from: 'pyre_wraith', set: 'pyrefolk', cls: 'brute_wide', rim: [-2], newest: true, shrink: 7 / 8 },
  /* KRELL'S HOLD. */
  gatekeeper: { from: 'gatekeeper', set: 'holdkeep', cls: 'boss', lift: 1, rim: [2, 5], newest: true },
  /* Lord Krell, the Burning Book (Tyler's pick, 2026-12-27); stray fire taken off by krell-clean-2026-12-27.mjs. Up and to the left he fell in a heap, so he falls as he does facing up */
  lord_krell: { from: 'krell_crowned', set: 'holdkeep', cls: 'boss', lift: 1, rim: [2, 6], newest: true, crumb: 0.06, turn: { death: { nw: 'n' } },
    clips: { attack: { by: { s: [1, 2, 3, 5, 6, 1], se: [1, 3, 4, 7, 8, 0], e: [3, 4, 5, 8, 2, 1], ne: [2, 3, 4, 7, 8, 1], n: [2, 4, 5, 7, 1, 8], nw: [2, 4, 5, 2, 1, 8], w: [3, 4, 6, 7, 1, 8], sw: [2, 3, 4, 7, 8, 1] } },
      idle: { by: { w: [0, 1, 4] } },
      /* a ring of fire left his book as he flinched */
      hit: { by: { se: [1, 2, 2, 1, 0], e: [1, 2, 2, 1, 0], ne: [1, 6, 6, 6, 0], n: [1, 2, 3, 2, 1], sw: [1, 2, 2, 1, 0] } } } },
  pyre_priest: { from: 'pyre_priest', set: 'holdkeep', cls: 'brute_wide', lift: 2, rim: [3, 7], newest: true, shrink: 5 / 6 },
  farmhand: { from: 'farmhand', set: 'holdguard', cls: 'brute_wide', lift: 2, rim: [3, 4], newest: true, shrink: 5 / 6 },
  grave_guard: { from: 'grave_guard', set: 'holdguard', cls: 'brute_wide', lift: 2, rim: [3, 4], newest: true, shrink: 7 / 8 },
  hasks_lookout: { from: 'hasks_lookout', set: 'holdguard', cls: 'brute_wide', lift: 2, rim: [3, 6], newest: true, shrink: 5 / 6 },
  /* THE ASH GARDENS. A cage of thorns that bites, a seed pod grown out of a dead horse, an ogre under his basket, a sower with a tray of hands, and the nun the garden grew through. */
  /* a wisp rose out of the cage on three of its falls, and from behind a bone stood up out of its bite */
  ash_briar: { from: 'ash_briar', set: 'ashfolk', cls: 'brute_wide', newest: true, shrink: 5 / 6, turn: { attack: { n: 'ne' }, hit: { s: 'se', e: 'se', w: 'sw' }, death: { s: 'se', e: 'se', w: 'sw' } },
    clips: { death: { by: { n: [1, 2, 3, 3, 6, 7, 8] } } } },
  /* side-on the skull bit and the pod looked up, and from the front the stem let go: it is the pod that spits */
  seed_spitter: { from: 'seed_spitter', set: 'ashfolk', cls: 'brute_wide', rim: [-2], newest: true, shrink: 7 / 8, turn: { attack: { e: 'se', ne: 'se', w: 'sw', nw: 'sw' } },
    clips: { attack: { by: { s: [1, 2, 3, 3, 2, 0], se: [1, 2, 4, 5, 5, 8], sw: [1, 2, 4, 5, 5, 8] } } } },
  /* a curl of smoke rose off his ash as he fell, and side-on a strap stood up by itself */
  ash_carrier: { from: 'ash_carrier', set: 'ashfolk', cls: 'brute_wide', rim: [-1], newest: true, shrink: 7 / 8, crumb: 0.03, turn: { death: { e: 'se', w: 'sw' } },
    clips: { attack: { by: { ne: [2, 3, 4, 7, 7, 8], nw: [2, 3, 4, 7, 7, 8] } }, death: { by: { ne: [0, 4, 4, 5, 6, 7, 8], nw: [0, 4, 4, 5, 6, 7, 8] } } } },
  /* from the front he only sat down: those falls lay the side's */
  ash_sower: { from: 'ash_sower', set: 'ashfolk', cls: 'brute_wide', rim: [-1], newest: true, shrink: 5 / 6, turn: { death: { s: 'e', se: 'e', sw: 'w' } } },
  /* from the front, the side and behind she only knelt: every fall lays the two where she goes down in her own branches */
  sister_marl: { from: 'sister_marl', set: 'ashfolk', cls: 'boss', spindly: 3, rim: [-1], newest: true, turn: { death: { s: 'se', e: 'se', n: 'se', ne: 'se', w: 'sw', nw: 'sw' } },
    clips: { attack: { by: { s: [1, 2, 3, 4, 7, 8], n: [1, 2, 3, 4, 7, 8] } } } },
  /* THE TANYARDS. A bald rat cured to leather, a small man under a whole cow, a hide swung overhead, a bull still in its mill, and a mistress who wears her candles. */
  /* from behind its fangs showed on the back of its head */
  pit_rat: { from: 'pit_rat', set: 'tanfolk', cls: 'beast_wide', lift: 1, rim: [3, 1], newest: true, shrink: 3 / 4, turn: { attack: { n: 'ne' } } },
  tanyard_flesher: { from: 'tanyard_flesher', set: 'tanfolk', cls: 'brute_wide', lift: 1, rim: [2, 4], newest: true, shrink: 7 / 8 },
  hide_slinger: { from: 'hide_slinger', set: 'tanfolk', cls: 'brute_wide', lift: 1, rim: [1, 4], newest: true, shrink: 5 / 6, turn: { death: { s: 'e', n: 'ne' } } },
  /* rearing up away from the camera his head turned round and grew antlers */
  yard_bull: { from: 'yard_bull', set: 'tanfolk', cls: 'beast_wide', lift: 1, rim: [3, 1], newest: true, shrink: 7 / 8, turn: { attack: SIDE_ON } },
  mother_brannock: { from: 'mother_brannock', set: 'tanfolk', cls: 'boss', lift: 1, rim: [2, 1], newest: true, turn: { death: { n: 'e', ne: 'e', nw: 'w' } } },
  /* THE LIME KILNS. A snail of molten slag, a dead man still bricked into his wall, a shroud set hard with nobody in it, an oven that walks, and the master his kiln grew into. */
  /* from the front the slag held him off the floor, and from the back it grew wings; the shell lies flattest from the side behind */
  kiln_mote: { from: 'kiln_mote', set: 'kilnfolk', cls: 'hound', rim: [4, 8], newest: true, shrink: 2 / 3, turn: { attack: { s: 'se', n: 'ne' }, death: { s: 'ne', e: 'ne', n: 'ne', se: 'ne', w: 'nw', sw: 'nw' } } },
  /* seen from the front his wall let go of him and hung in the air: every fall is the one where it comes down on his back */
  lime_burner: { from: 'lime_burner', set: 'kilnfolk', cls: 'brute_wide', rim: [3, 8], newest: true, shrink: 7 / 8, turn: { death: { s: 'ne', e: 'ne', n: 'ne', se: 'ne', w: 'nw', sw: 'nw' } } },
  /* nobody is in it: side-on it walked on two feet, and from the front its hood floated off as it fell */
  quicklime_wight: { from: 'quicklime_wight', set: 'kilnfolk', cls: 'brute_wide', rim: [2, 8], newest: true, shrink: 5 / 6, turn: { walk: { e: 'se', w: 'sw' }, death: { s: 'se' } } },
  chalk_golem: { from: 'chalk_golem', set: 'kilnfolk', cls: 'brute_wide', rim: [2, 8], newest: true, shrink: 7 / 8 },
  the_burnmaster: { from: 'the_burnmaster', set: 'kilnfolk', cls: 'boss', rim: [3, 8], newest: true },
});
