// tests/_tower-world.mjs — A HERO AT THE BURNING TOWER AND THE CATACOMBS as the server's envelope says it: both runs' sections, the chest's keys,
// the party's seats and floors. Read by tests/tower-iron.mjs (a computer) and tests/phone-moments.mjs (a phone).
export const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
export const SID = '0c0c0c0c-0000-4000-8000-00000000c11b', BONE = 'unmarked_bone_wing', FLOODED = 'unmarked_flooded_wing';
export const METALS = [['bronze', 40], ['silver', 80], ['gold', 120], ['platinum', 140]];
export const PAYS = { xp_pm: 375, coin: false, drops: false, bestiary: false, death_loss_pm: 0, blessings: false, stamina: true };
export const keyRow = (key, item, name, from, family, ground, held) => ({ key, item, name, from, family, ground, skill_plus: 1, held: { bag: held, storage: 0, ring: 0 }, base_pm: 160, chance_ppm: 160000, stokes_default: 0, stokes: [], inside: {}, ready: true, gear: family === 'tower' ? 'weapon' : 'armor' });
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const chest = () => ({ on: true, dry: 0, opens: 0, per_call: 20, own_pm: 500, own_family: 'sword', warmth_pm: 1000, week_ends: new Date(Date.now() + 3 * 864e5).toISOString(), cinders: { bag: 0, storage: 0, ring: 0 },
  families: [{ family: 'tower', name: 'Tower', max: 6, held_max: 120, opened: 1, held: 0 }, { family: 'catacomb', name: 'Catacomb', max: 6, held_max: 120, opened: 2, held: 2 }],
  keys: METALS.map(([m, f]) => keyRow(m, 'tower_key_' + m, cap(m) + ' Key', f, 'tower', 'the_burning_tower', 0))
    .concat(METALS.map(([m, f], i) => keyRow('waterlogged_' + m, 'waterlogged_key_' + m, cap(m) + ' Waterlogged Key', f, 'catacomb', FLOODED, i ? 0 : 2)), METALS.map(([m, f]) => keyRow('bone_' + m, 'bone_key_' + m, cap(m) + ' Bone Key', f, 'catacomb', BONE, 0))) });
export const steps = (best) => Array.from({ length: Math.floor(best / 10) + 1 }, (_, i) => i * 10);
export const NAMES = ['Brannoc', 'Maela', 'Tamsin'], FITS = ['berserker', 'sorcerer', 'ranger'];
/* the envelope of `me` with the other seats at `others`, both runs at the same numbers unless said */
export const world = ({ me = 37, others = [37, 31, 24], run = null, leader = 0, short = [], level = 25, paid, cat = [26, 26, 21, 14], top = 300 } = {}) => (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  e.company = { wear_upgrades: true, keep_going: true, heroes: others.length + 1 };
  const seats = others.map((f, i) => ({ seat: i + 1, name: NAMES[i], outfit: FITS[i] }));
  if (others.length) e.party = { id: '0a0a0a0a-0000-4000-8000-0000000a7a17', members: [{ seat: 0, name: 'Tyler' }, ...seats], self_seat: 0, leader_seat: leader, max: 4 };
  e.tower = { hunt: 'the_burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: top }, pays: PAYS, best_floor: me, record: me, checkpoints: steps(Math.min(me, ...others)),
    run: run === null ? null : { session: SID, start: 21, top: run - 1, floors: 4, floor: run }, last: null, party: seats.map((s, i) => ({ ...s, floor: run === null ? others[i] : run })), chest: chest(),
    field: { rank: 214, above: [{ name: 'Osric', floor: 41, outfit: 'knight' }], below: [] }, ...(paid === undefined ? {} : { first_paid: paid }) };
  e.catacomb = { wings: [{ wing: 'flooded', hunt: FLOODED, name: 'Flooded Wing', best: cat[0], record: cat[0], checkpoints: steps(Math.min(cat[0], ...cat.slice(1, 1 + others.length))), last_start: null }, { wing: 'bone', hunt: BONE, name: 'Bone Wing', best: 12, record: 12, checkpoints: [0, 10], last_start: null }],
    last_wing: 'flooded', rules: { room_size: 5, door_every: 10, room_limit_ms: 180000, door_limit_ms: 600000, room_top: 300 }, gate: { need: 10, level, ok: level >= 10 && !short.length, short }, pays: PAYS, run: null,
    last: { session: SID, wing: 'flooded', start: 11, top: 26, floors: 16, end_reason: 'died', ended_at: new Date().toISOString(), keys: [], withheld: 0 },
    party: seats.map((s, i) => ({ ...s, best: { flooded: cat[i + 1], bone: 12 } })), field: { solo: { rank: 88, above: [], below: [] }, party: { rank: 41, above: [], below: [] } }, chest: chest() };
  e.entry_gates = { tower: { need: 10, level, ok: level >= 10 && !short.length, short }, calls: {} };
  e.hunt_after = { choice: 'wait', skill: null, grace_s: 60, job: null, now: null, last: null };
  if (run !== null) e.hunt = { session_id: SID, hunt_id: 'the_burning_tower', ended: false, session: { id: SID, hunt: 'the_burning_tower', phase: 'live', preset: 0, entered_at: new Date(Date.now() - 6e5).toISOString() } };
};
