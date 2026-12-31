// ════════════════════════════════════════════════════════════════════════
// src/shell/long-goals.js — WHAT A HERO IS WORKING TOWARD OVER DAYS (live data 2026-12-31: the quests end at Level 18, and past them no screen named a goal
// further off than the next hunt. 23 of 26 accounts owned no title, some with the kills for one).
//
//   goalsOf(cs, o)   [{ id, name, what, have, need, more?, by?, icon, to }], one of each kind, in KINDS' order. `o`: { log (windows/hunt-log.js, null until it is in),
//                    shelf (this ground's [found, of], ./windows/quests.js; null: not known), shown (path-sections.js pathShows) }
//     ultimate   the Talent Tree the hero is on, up to the point that teaches its Ultimate Ability
//     rank       the creature of its last hunting ground nearest its next Bestiary rank
//     title      the title nearest to earned, of another creature than the one above; one that only lacks its gold comes first, once the hero has it
//     tower      the next landing that pays the account gold, else the next that gives a key
//     found      what its last hunting ground has to find
//     ground     the next hunting ground, by Level
//     gear       the next tier of equipment, by Level
// `have` and `need` are the server's count and the rule's own number. Nothing here gates, pays or stores, and a kind the server has not said is left out.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/quests.js';
import { ABILITIES, TREE_SKILL_STEP } from '../data/abilities.js';
import { roadOf } from '../data/roads.js';
import { MATERIAL_TIERS } from '../data/gear-tiers.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { groundOfHunt } from '../data/hunt-grounds.js';
import { MONSTERS } from '../data/monsters.js';
import { MASTERY, masteryKills, masteryRank } from '../data/mastery.js';
import { SLAYER_TITLES, slayerTitleId, titleName } from '../data/slayer-titles.js';
import { TITLES } from '../data/titles.js';
import { TOWER_FIRST_GOLD } from '../data/tower.js';
import { headPathFor } from '../data/monster-art.js';
import { levelOf, titlesOf } from '../session/character-sections.js';
import { goldOf } from '../session/item-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { talentsOf, roadNow } from '../session/talent-sections.js';
import { towerOf, nextKeyLanding } from '../session/tower-sections.js';
import { t } from '../render/player-text.js';
import { gold, whole } from '../render/format.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { itemIconHtml, actionIconHtml, signHtml } from './widgets/bits.js';
import { factsTarget, targetOf } from './goto.js';
import { nextPlace } from './next-unlock.js';

/** The kinds, nearest to a day's play first: the Tasks list has room for the first few. */
export const KINDS = Object.freeze(['ultimate', 'rank', 'title', 'tower', 'found', 'ground', 'gear']);

/* the last hunting ground the hero was on, running or over: never a room, the Tower or a training place */
const groundNow = (cs) => { const h = huntOf(cs), g = h && HUNT_INDEX[h.huntId] ? groundOfHunt(h.huntId) : null; return g && g.pockets && !g.rooms ? g : null; };
export const lastGround = (cs) => { const g = groundNow(cs); return g ? g.hunt : null; };
const livesOn = (g) => [...new Set(g.pockets.flatMap((p) => [...p.spawns, ...(p.pack || [])].map((s) => s.monster)))];
/* the one nearest to done by its share, a tie to the first */
const nearest = (rows) => rows.reduce((a, b) => (!a || b.have / b.need > a.have / a.need ? b : a), null);
const ULTIMATE_OF = new Map(Object.values(ABILITIES).filter((a) => a.tree).map((a) => [a.tree, a]));

function ultimate(cs) {
  const tl = talentsOf(cs), on = tl && roadNow(tl), a = on && ULTIMATE_OF.get(on.id);
  if (!a || on.at >= TREE_SKILL_STEP) return null;
  return { name: a.n, what: t('quests.goal_ultimate'), have: on.at, need: TREE_SKILL_STEP, more: t('quests.goal_points', { tree: roadOf(on.id).n }), icon: { ability: a.id }, to: { win: 'talents', tab: null, find: null } };
}

function rank(cs, { log }) {
  const mine = log && log.kills[cs.slot], g = mine && groundNow(cs);
  if (!g) return null;
  const best = nearest(livesOn(g).filter((id) => MONSTERS[id] && mine[id] > 0 && masteryRank(id, mine[id]) < MASTERY.length).map((id) => ({ id, have: mine[id], need: masteryKills(id)[masteryRank(id, mine[id])] })));
  if (!best) return null;
  const next = MASTERY[masteryRank(best.id, best.have)].id;
  return { have: best.have, need: best.need, name: MONSTERS[best.id].name, what: t('quests.goal_rank', { rank: t('quests.rank_' + next) }), more: t('quests.goal_reward', { reward: t('quests.reward_' + next) }), of: best.id, icon: { src: headPathFor(best.id) }, to: factsTarget(best.id) };
}

function title(cs, { log, chased }) {
  const list = titlesOf(cs), mine = (list && list.slayer && log && log.kills[cs.slot]) || {}, purse = goldOf(cs);
  if (!list) return null;
  const held = new Set(list.rows.filter((r) => r.held).map((r) => r.id)), page = { win: 'character', tab: 'titles', find: null };
  /* one win in a hall is no count to follow */
  const bought = list.rows.filter((r) => !r.held && r.kills > 1 && Object.hasOwn(TITLES, r.id)).map((r) => ({ name: TITLES[r.id].name, label: TITLES[r.id].label, have: Math.min(r.have, r.kills), need: r.kills, price: r.price, icon: { src: headPathFor(TITLES[r.id].monsters[0]) }, to: page }));
  const earned = bought.filter((r) => r.have >= r.need && (purse === null || purse >= r.price)).sort((a, b) => a.price - b.price)[0];
  const slain = Object.entries(mine).filter(([id, n]) => n > 0 && id !== chased && Object.hasOwn(SLAYER_TITLES, slayerTitleId(id)) && !held.has(slayerTitleId(id)))
    .map(([id, n]) => { const r = SLAYER_TITLES[slayerTitleId(id)]; return { name: titleName(r.words), have: Math.min(n, r.kills), need: r.kills, price: 0, icon: { src: headPathFor(id) }, to: factsTarget(id) }; });
  const r = earned || nearest([...bought, ...slain].filter((x) => x.have > 0 && x.have < x.need));
  return r && { name: r.name, what: t('quests.goal_title'), have: r.have, need: r.need,
    more: r.price ? t('quests.goal_kills', { creature: r.label }) + '\n' + t('quests.goal_costs', { gold: gold(r.price) }) : '', icon: r.icon, to: r.to };
}

function tower(cs) {
  const tw = towerOf(cs);
  if (!tw) return null;
  const paid = TOWER_FIRST_GOLD.find((x) => x.landing > (tw.firstPaid ?? tw.bestFloor)), landing = paid ? paid.landing : nextKeyLanding(tw);
  return landing && { name: t('quests.goal_floor', { floor: landing }), what: t('quests.goal_tower'), have: Math.min(tw.bestFloor, landing), need: landing, more: paid ? t('quests.goal_pays', { gold: gold(paid.gold) }) : t('quests.goal_key'),
    icon: { sign: 'navDungeons' }, to: targetOf({ kind: 'tower' }) };
}

function found(cs, { shelf }) {
  const id = lastGround(cs);
  return !id || !shelf || shelf[0] === null || shelf[0] >= shelf[1] ? null
    : { name: HUNT_INDEX[id].name, what: t('quests.goal_found'), have: shelf[0], need: shelf[1], icon: { sign: 'uiTrophy' }, to: { win: 'wiki', tab: 'collection', find: id } };
}

function ground(cs) {
  const { level } = levelOf(cs), p = nextPlace(level);
  return p && p.ground ? { name: p.name, what: t('quests.goal_ground'), have: level, need: p.level, by: 'level', icon: { sign: 'uiMap' }, to: targetOf({ kind: 'hunt', hunt: p.hunt }) } : null;
}

function gear(cs) {
  const { level } = levelOf(cs), m = MATERIAL_TIERS.find((x) => x.level > level);
  return m ? { name: t('quests.goal_gear', { level: m.level }), what: t('quests.goal_tier'), have: level, need: m.level, by: 'level', icon: { item: m.id + '_helm' }, to: { win: 'shop', tab: 'buy', find: null } } : null;
}

/** A goal's picture, 32 px. */
export const goalIconHtml = (glyphs, i) => (i.item ? itemIconHtml(glyphs, i.item) : i.ability ? actionIconHtml(glyphs, { type: 'ability', id: i.ability }) : i.sign ? signHtml(glyphs, i.sign)
  : i.src ? '<img src="' + esc(i.src) + '" alt="" width="32" height="32" decoding="async">' : '');
/** How far it is: "7,464 / 10,000", or by Level "Level 17 / 18". */
export const goalCount = (g) => (g.by === 'level' ? t('quests.goal_level', { have: g.have, need: g.need }) : whole(g.have) + ' / ' + whole(g.need));

const OF = Object.freeze({ ultimate, rank, title, tower, found, ground, gear });
export function goalsOf(cs, { log = null, shelf = null, shown = () => true } = {}) {
  if (!cs || !cs.record || !levelOf(cs)) return [];
  let chased = null;   // one creature stands for one goal
  return KINDS.flatMap((id) => {
    const g = OF[id](cs, { log, shelf, chased });
    if (!g || !g.to || !shown(g.to.win)) return [];
    if (g.of) chased = g.of;
    return [{ more: '', ...g, id }];
  });
}
