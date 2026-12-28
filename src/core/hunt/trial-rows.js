// ============================================================
// src/core/hunt/trial-rows.js — A BOSS TRIAL'S ROOM AND ITS BOSS (src/data/trials.js; src/core/arena/trial.js plays it)
//
//   trialGround(room, group, board)  the ground row a trial is fought on: the boss's own room, one spawn, `trial: true`. A room read at everyone's own
//                                    Level (amount.js atOwnLevel) with gear counted against the group's Level (`gearLevel`, `gearTimes`), supplies free, no pay,
//                                    no floor under a hero (practice.js, floorPm 0) and a boss who never falls. `risePm`: what his blows are worth now
//   trialTable(groundId)             the instance's one door (play-rows.js): the catalogue with that boss on the stat formula at the group's Level
//   trialPm(inst)                    a monster's blow in a trial as it stands, permille; 1000 in every hunt
//
// Only src/core/arena/trial.js builds such a row, so every hunt plays exactly as it did. PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { MONSTERS } from '../../data/monsters.js';
import { TRIAL, TRIAL_BOSSES, TRIAL_GROUPS, TRIAL_BOARDS } from '../../data/trials.js';
import { MONSTER_ROLES, formulaStats } from '../../data/balance-sheet.js';
import { BOSS_KINDS, bossRole } from '../../data/bosses.js';

/* he never falls: more health than any party deals in a fight */
const TRIAL_HP = 1000000000;
const KIND = 'trial', ROLES = Object.freeze({ ...MONSTER_ROLES, [KIND]: bossRole(MONSTER_ROLES[BOSS_KINDS[KIND].role], KIND) });
const PREFIX = 'trial:';

export function trialGround(room, group, board) {
  const id = PREFIX + room.boss + ':' + group.id;
  return { id, hunt: id, map: room.map, trial: true, gearLevel: group.level, gearTimes: TRIAL.gearTimes, freeSupplies: true, practice: { floorPm: 0 }, risePm: TRIAL_BOARDS[board].blowPm,
    start: room.start, pockets: [{ room: room.room, spawns: [{ monster: room.boss, x: room.at[0], y: room.at[1] }] }], route: [0], respawnMs: 600000, pullDist: 1.5, groupFit: 'party' };
}

const TABLES = new Map();
export function trialTable(groundId) {
  if (typeof groundId !== 'string' || !groundId.startsWith(PREFIX)) return null;
  if (TABLES.has(groundId)) return TABLES.get(groundId);
  const [boss, groupId] = groundId.slice(PREFIX.length).split(':');
  const group = TRIAL_GROUPS.find((g) => g.id === groupId);
  if (!group || !TRIAL_BOSSES.some((r) => r.boss === boss)) return null;
  const row = { ...MONSTERS[boss] };
  const s = formulaStats({ level: group.level, role: KIND, tier: row.tier, floor: group.level, fit: 'party' }, { roles: ROLES });
  /* (his own look, elements and spells; no health lines, so no helpers and no rage: the rise is the whole of it) */
  delete row.phases;
  const table = Object.assign({}, MONSTERS, { [boss]: Object.freeze({ ...row, level: group.level, bossKind: KIND, hp: TRIAL_HP, armorPm: BOSS_KINDS[KIND].armorPm, atk: s.atk, aim: s.aim, evasion: s.evasion, def: s.def }) });
  TABLES.set(groundId, table);
  return table;
}

export const trialPm = (inst) => (inst.ground && inst.ground.trial === true ? inst.ground.risePm : 1000);
