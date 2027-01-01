// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-statistics.js — THE NEW CHARACTER SCREEN'S STATISTICS (?ui=iron): every number the server knows about this
// hero, in three columns: Offense and Survival, Resources and XP Bonuses, Hunting Statistics and Records.
// A number marked * is priced against a creature of the hero's own Level (hr-accrue character-sheet.js accuracy_pct).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import '../../../data/text/late/sheet.js';
import { IK } from '../../../render/iron-kit.js';
import { bagRoomOf } from '../../../session/item-sections.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { bonus, draw, fact, percent, time } from './iron-parts.js';
import { bonusOf, combatFacts, lifetime, records, xpBonuses } from './iron-facts.js';
import { CARDS, combatRows, heroRows, huntingRows, lastsWords } from './iron-overview.js';

const SHOWN_RECORDS = 8;
const GAP = '<div class="ic-gap"></div>';

export const statisticsHtml = () => '<div class="ic-stats"><div class="ic-a"></div><div class="ic-b"></div><div class="ic-c"></div></div>';

function resources(cs, book) {
  const c = combatFacts(cs), bag = bagRoomOf(cs);
  return heroRows(cs, book, ['health', 'mana', 'stamina'])
    + (c && c.regenPct !== null ? fact(t('character.regeneration'), percent(c.regenPct), { lines: [t('character.tip_regeneration')] }, book) : '')
    + (c && c.moveSpeed !== null ? fact(t('character.move_speed'), t('sheet.tiles_s', { math: Math.round(c.moveSpeed / 100) / 10 }), { lines: [t('character.tip_speed')] }, book) : '')
    + (bag && bag.cap ? fact(t('character.bag_space'), t('character.used_of', { used: whole(bag.used), cap: whole(bag.cap) }), CARDS.bag, book) : '')
    + heroRows(cs, book, ['il', 'role']);
}

function bonusRows(cs, book) {
  const list = xpBonuses(cs);
  if (!list || !list.length) return '';
  const row = (b) => {
    const lasts = lastsWords(b);
    return fact(b.name, (lasts ? '<i>' + esc(lasts) + '</i>' : '') + bonus(b.f), { sub: bonus(b.f), lines: [b.tip], rows: lasts ? [[t('character.duration'), lasts]] : [] }, book, { html: true, key: 'bonus:' + b.id, cls: 'ic-bonus' });
  };
  const of = (kind) => list.filter((b) => b.kind === kind), skill = of('skill');
  return GAP + IK.sec(t('character.xp_bonuses')) + of('level').map(row).join('') + skill.map(row).join('')
    + (skill.length > 1 ? IK.row(t('character.skill_xp_bonus'), bonus(bonusOf(list, 'skill'))) : '') + of('combat').map(row).join('');
}

function recordsHtml(cs) {
  const list = records(cs).slice(0, SHOWN_RECORDS);
  if (!list.length) return '<p class="ic-mut">' + esc(t('character.no_records')) + '</p>';
  return '<div class="ic-table"><small>' + esc(t('character.location')) + '</small><small>' + esc(t('character.rec_xp')) + '</small><small>' + esc(t('character.rec_profit')) + '</small>'
    + list.map((r) => '<span>' + esc(r.name) + '</span><b>' + whole(r.xpH) + '</b><b>' + whole(r.balanceH) + ' gp</b>').join('') + '</div>';
}

export function patchStatistics(root, ctx, sc, book) {
  const cs = ctx.character, c = combatFacts(cs), life = lifetime(cs), of = (label, n) => (n === null ? '' : IK.row(t(label), whole(n)));
  draw(root.querySelector('.ic-a'), IK.sec(t('character.sec_offense')) + combatRows(cs, book, sc, ['damage', 'hit*', 'crit'])
    + (c ? GAP + IK.sec(t('character.sec_survival')) + combatRows(cs, book, sc, ['defense', 'physical', 'elemental']) + GAP + '<p class="ic-mut">* ' + esc(t('character.same_level')) + '</p>' : ''));
  draw(root.querySelector('.ic-b'), IK.sec(t('character.sec_resources')) + resources(cs, book) + bonusRows(cs, book));
  draw(root.querySelector('.ic-c'), IK.sec(t('character.sec_hunting')) + of('character.hunts', life.hunts)
    + (life.huntMs === null ? '' : IK.row(t('character.hunting_time'), time(life.huntMs))) + of('character.rare_drops', life.rares)
    + huntingRows(ctx, book) + of('sheet.deaths', life.deaths)
    + GAP + IK.sec(t('character.sec_records')) + recordsHtml(cs));
}
