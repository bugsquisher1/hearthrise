// tools/world-art/clip-picks-2026-12-24.mjs — the redraws the animation audit asked for (Tyler's yes 2026-12-24; art/world-src/gen-2026-12-24-redraws/plan.mjs).
// One v3 roll a facing from the shipped still, read frame by frame. Each lay puts the blow on place 3 (clip-hook.js CLIP_RULES.hitFrame) and leaves out
// every frame that drew a flash of its own. A flinch goes out and comes back; a fall ends on the frame that lies.
// [set, sprite id, clip, { facing: lay (raw frame indices in play order), or [roll, lay] for a retry }]. They replace the shipped facing.
const TABLE = [
  ['heroes', 'outfit_dawnward', 'attack', { ne: '012678', se: '012458', sw: '012678', nw: [2, '012678'], e: [1, '012378'] }],
  ['wardrobe5', 'outfit_barrow_king', 'attack', { n: '023678' }],
  ['wardrobe4', 'outfit_hold_captain', 'attack', { n: '023568' }],
  ['heroes', 'outfit_knight', 'attack', { nw: '023568' }],
  ['wardrobe2', 'outfit_pyre_stoker', 'attack', { sw: '023678', w: [3, '012458'] }],
  ['wardrobe3', 'outfit_glade_staghunter', 'attack', { e: '014567', n: '013457', ne: '023468' }],
  ['wardrobe3', 'outfit_roost_drakehide', 'attack', { ne: '013458', nw: '023780', w: [3, '012458'] }],
  ['wardrobe6', 'outfit_bellfounder_staff', 'attack', { e: '012451', n: '023470', s: '013670', sw: '012660', ne: [2, '012478'], nw: [2, '012458'], se: [2, '012478'], w: [2, '012578'] }],
  ['farheroes', 'outfit_druid', 'idle', { se: '0242', sw: '0242', nw: '0232' }],
  ['roostfolk', 'brood_wyvern', 'hit', { e: '02457', n: '02346', ne: '02346', nw: '01257', s: '02347', se: '02357', sw: '02457', w: '02357' }],
  ['roostfolk', 'bull_wyvern', 'hit', { e: '02457', n: '04568', ne: '02458', se: '02457', sw: '04568', w: '02457', nw: [3, '02457'], s: [3, '02457'] }],
  ['roostfolk', 'crag_wyvern', 'hit', { e: '04568', n: '05678', ne: '04568', nw: '05678', s: '02457', se: '02347', sw: '05678', w: '01678' }],
  ['roostfolk', 'ledge_wyvern', 'hit', { e: '04561', nw: '01231', s: '02341', se: '02458', w: '01231', n: [3, '02457'], ne: [2, '02457'], sw: [2, '02457'] }],
  ['roostfolk', 'wyvern_fledgling', 'hit', { e: '02457', n: '02346', ne: '02457', nw: '02457', s: '02457', se: '02347', sw: '02347', w: '02347' }],
  ['tanfolk', 'pit_rat', 'hit', { e: '02457', n: '04568', ne: '02347', nw: '05678', s: '02457', se: '01221', sw: '02457', w: '02457' }],
  ['hunt', 'rat', 'hit', { n: '05678', ne: '02347', nw: '04568' }],
  ['forest', 'grayjaw', 'attack', { e: '012468', n: '013468', ne: '013468', nw: '013468', s: '011567', se: '012468', sw: '012468', w: '013468' }],
  ['fellfolk', 'foreman_hobb', 'attack', { sw: '034678', w: '017881' }],
  ['gallowfolk', 'hangman_crale', 'attack', { n: '012321' }],
  ['bellstone', 'sergeant_brill', 'attack', { ne: '012568', n: [2, '012458'] }],
  ['ashfolk', 'sister_marl', 'attack', { w: '023678' }],
  ['morrowfolk', 'the_landlord', 'attack', { ne: '011678', nw: '088457', se: '012567' }],
  ['charfolk', 'reek', 'attack', { n: '013468', s: '012578' }],
  ['charfolk', 'reek', 'death', { e: '024578', n: '034678', ne: '024678', nw: '024678', s: '025678', w: '035678', se: [2, '023578'], sw: [2, '023578'] }],
  ['forest', 'gray_whelp', 'death', { e: '023468', w: '023467' }],
  ['slake', 'greened_pikeman', 'attack', { nw: '012457', e: [2, '012458'], ne: [3, '012458'], w: [3, '012458'] }],
  ['slake', 'greened_pikeman', 'death', { w: '024568' }],
  ['icefolk', 'frozen_pikeman', 'attack', { nw: '013468', e: [2, '012458'] }],
  ['muster', 'barrow_pikeman', 'attack', { nw: '012458' }],
  ['march', 'banded_pikeman', 'attack', { nw: '012458' }],
  ['saltfolk', 'salt_boiler', 'attack', { se: '013568', sw: [3, '012478'] }],
  ['holdguard', 'grave_guard', 'attack', { nw: '014670', w: [3, '012458'] }],
  ['oxroadfolk', 'drover', 'attack', { n: '016348', ne: '011568' }],
  ['hunt', 'kobold_tosher', 'attack', { nw: '012780' }],
  ['delvefolk', 'kobold_delver', 'attack', { nw: '011568' }],
  ['warren', 'hobgoblin_foreman', 'attack', { n: '023780' }],
  ['bellstone', 'pit_drowned', 'attack', { w: '023678' }],
  ['glade', 'glade_poacher', 'attack', { s: '023568' }],
  ['kilnfolk', 'the_burnmaster', 'attack', { nw: [3, '023578'] }],
  ['hunt', 'rat_king', 'attack', { nw: [3, '012678'] }],
  ['holdkeep', 'lord_krell', 'attack', { e: [3, '012458'], n: [3, '012458'] }],
  ['pyrefolk', 'charred_pikeman', 'attack', { nw: [3, '012458'] }],
];
const GEN = 'art/world-src/gen-2026-12-24-redraws/raw/';
const TIDY_PX = 8;   // loose specks up to this size, touching nothing, are left out of a roll
const FPS = { attack: 10, hit: 12, death: 10, idle: 5, walk: 10 };
/** import-clips.mjs rows with these facings laid over the shipped ones. */
export function withRedraws(rows) {
  for (const [set, id, clip, faces] of TABLE) {
    let row = rows.find((r) => r.set === set && r.id === id);
    if (!row) rows.push(row = { set, id, clips: {}, own: true });
    const c = row.clips[clip] || { fps: FPS[clip] }, dirs = { ...c.dirs };
    for (const [f, pick] of Object.entries(faces)) {
      const [roll, lay] = Array.isArray(pick) ? pick : [1, pick];
      dirs[f] = { dir: `${GEN}${id}/${clip === 'idle' && id === 'outfit_mosslight_stalker_bow' ? 'rest' : clip}/${f}/r${roll}`, lay: [...lay].map(Number), tidy: TIDY_PX };
    }
    row.clips[clip] = { ...c, dirs, ...(clip === 'idle' || clip === 'walk' ? { loop: true } : {}) };
  }
  return rows;
}
export const REDRAWS = Object.freeze(TABLE.flatMap(([, id, clip, faces]) => Object.keys(faces).map((f) => [id, clip, f])));
