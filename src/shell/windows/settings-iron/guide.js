// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/guide.js — HELP (?ui=iron): how the game works, a page a topic, and the doors to the Book, the problem report and
// the credits at the foot.
//
// The words are src/data/text/setguide.js: <topic> its name, <topic>_1.. its sentences, <topic>_r1.. the rows' names and _v1.. what each says.
// Every number in them is the rules' own (`facts`), never typed twice.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import '../../../data/text/late/setguide.js';
import { ROWS } from '../../../data/settings-iron.js';
import { STAMINA_MAX_MS, DEATH_XP_LOSS, DEATH_HOURS } from '../../../data/hunt-sessions.js';
import { FALLEN } from '../../../data/danger.js';
import { RULED } from '../../../data/time-blocks.js';
import { DEPTHS } from '../../../data/danger.js';
import { ROAD_RULES } from '../../../data/roads.js';
import { TALENT_RESET } from '../../../data/talent-reset.js';
import { VITALS } from '../../../data/core-model.js';
import { WATER_WINDOW_H } from '../../../core/farm.js';
import { TRAINING_RULES, trainingXpPerHour } from '../../../data/training.js';
import { TOWER_RULES, TOWER_FIRST_GOLD } from '../../../data/tower.js';
import { CHEST_KEYS, CHEST_LUCK, KEY_FAMILIES } from '../../../data/chests.js';
import { RECRUITS } from '../../../data/recruits.js';
import { BLESSING } from '../../../data/blessings.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import { dec } from '../../../data/lang.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { keyLabel } from '../../launcher.js';
import { keyFor } from './keys.js';

/* topic: [sentences, rows]. A row whose value is a key or a list of the rules' is written in `said` below. */
const TOPICS = Object.freeze({ fight: [2, 0], away: [2, 0], stamina: [1, 2], depth: [2, 3], talents: [3, 0], weapon: [1, 6], food: [3, 0], bar: [3, 0], loot: [3, 2], gold: [1, 2],
  armor: [2, 3], farm: [2, 3], levels: [2, 0], work: [3, 1], training: [3, 4], tower: [3, 5], chest: [3, 3], recruits: [2, 0], death: [2, 3] });
const HOUR = 3600000, pct = (pm) => dec(pm / 10), times = (pm) => dec(pm / 1000);

function facts() {
  const c = CHEST_KEYS, b = CHEST_LUCK.stokes, gold = TOWER_FIRST_GOLD;
  return { max: STAMINA_MAX_MS.free / HOUR, premium: STAMINA_MAX_MS.premium / HOUR, block: RULED.hunt.blockMin / 60, blocks: RULED.hunt.perDay, depths: DEPTHS, opens: ROAD_RULES.opensAt,
    resetFree: TALENT_RESET.freeUntilLevel, steady: ROAD_RULES.steadyTo, heavy: VITALS.heavyHpPermille / 10, light: VITALS.lightManaPermille / 10, water: WATER_WINDOW_H, trainXp: whole(trainingXpPerHour(false, 'melee')), defenseXp: whole(trainingXpPerHour(false, 'defense')),
    feeBase: whole(TRAINING_RULES.feeBase), feeLevel: whole(TRAINING_RULES.feePerLevel), floorMin: TOWER_RULES.floorLimitMs / 60000, keeperMin: TOWER_RULES.landingLimitMs / 60000,
    goldFrom: gold[0].landing, goldTo: gold[gold.length - 1].landing, warmStep: times(CHEST_LUCK.warmthStepPm), warmCap: times(CHEST_LUCK.warmthCapPm), c1: pct(c[0].weaponPm), c2: pct(c[1].weaponPm), c3: pct(c[2].weaponPm), c4: pct(c[3].weaponPm),
    b1: times(b[0].pm), b2: times(b[1].pm), b3: times(b[2].pm), towerWeek: KEY_FAMILIES.tower.opensPerWeek, crypts: KEY_FAMILIES.catacomb.opensPerWeek, recruitN: RECRUITS.count, heroes: RECRUITS.count + 1,
    lossPct: dec(DEATH_XP_LOSS * 100), lossHours: dec(DEATH_HOURS), backMin: FALLEN.backS / 60, blessPct: BLESSING.cutPm / 10, blessFree: BLESSING.freeUntilLevel };
}
/** The guide's pages: [{ id, name, lines: [sentence], rows: [[name, value]] }]. `ctx` for the keys it names. */
export function guidePages(ctx) {
  const f = facts(), key = (id) => keyLabel(keyFor(ctx, id));
  const said = { farm_v1: key('farm'), work_v1: key('skills-trade'), training_v1: String(TRAINING_RULES.minLevel) };
  CHEST_KEYS.forEach((k, i) => { said['tower_v' + (i + 1)] = t('setguide.tower_from', { n: k.from }); });
  return Object.entries(TOPICS).map(([id, [lines, rows]]) => ({ id, name: t('setguide.top_' + id), lines: Array.from({ length: lines }, (_, i) => t('setguide.top_' + id + '_' + (i + 1), f)),
    rows: Array.from({ length: rows }, (_, i) => [t('setguide.top_' + id + '_r' + (i + 1)), said[id + '_v' + (i + 1)] || t('setguide.top_' + id + '_v' + (i + 1), f)]) }));
}

export function guideHtml(ctx, v) {
  const all = guidePages(ctx), p = all[v.guide] || all[0];
  return '<nav class="si-topics">' + all.map((x, i) => '<button type="button" class="si-cat" data-hs-act="guide" data-n="' + i + '"' + (x === p ? ' aria-current="page"' : '') + '>' + esc(x.name) + '</button>').join('') + '</nav>'
    + '<article><h3>' + esc(p.name) + '</h3>' + p.lines.map((l) => '<p>' + esc(l) + '</p>').join('') + (p.rows.length ? '<div class="si-facts">' + p.rows.map(([k, x]) => IK.row(k, x)).join('') + '</div>' : '') + '</article>';
}

export const guideFoot = (ctx) => ['help.wiki', 'help.report', 'help.credits'].map((id) => IK.btn(ROWS[id].label, { act: 'open', attrs: { 'data-sid': id, title: t('setwin.row_' + ROWS[id].k + '_h', { key: keyLabel(keyFor(ctx, 'report')) }) } })).join('');
