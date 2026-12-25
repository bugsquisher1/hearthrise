// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-hits.js — THE NEW CHARACTER SCREEN'S DAMAGE TAB (?ui=iron; owner 2026-12-25): the least and the most each attack,
// heal and shield lands, how often, and what more of the weapon's skill does to them (src/shell/hit-numbers.js, the engine's own amounts).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import { ABILITIES, moveName } from '../../../data/abilities.js';
import { COMBAT_BALANCE } from '../../../core/combat.js';
import { SKILLS_DEF } from '../../../data/skills.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import { dec } from '../../../data/lang.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { levelOf } from '../../../session/character-sections.js';
import { equipmentOf, skillLevelsOf } from '../../../session/item-sections.js';
import { signedShare, skillWorth } from '../../skill-worth.js';
import { heroUnit, hitTable } from '../../hit-numbers.js';
import { draw, percent } from './iron-parts.js';

const MORE = [1, 5, 10];
const secs = (ms) => t('ironhud.secs', { n: dec(ms / 1000) }), tenth = (n) => dec(Math.round(n * 10) / 10);
export const hitsTabHtml = () => '<div class="ic-hits"><div class="ic-a"></div><div class="ic-b"></div></div>';

const cells = (r) => '<span>' + esc(r.id === 'basic' ? t('character.basic_attack') : moveName(r.id)) + (r.tier ? ' <i>' + esc(t('character.runes_' + r.tier)) + '</i>' : '') + '</span><b>' + whole(r.min) + '–' + whole(r.max) + (r.hits > 1 ? ' × ' + r.hits : '') + '</b><span>' + tenth(r.avg) + '</span><span>' + esc(secs(r.everyMs)) + '</span><b>' + tenth(r.perSec) + '</b>';
const table = (head, first, list) => (list.length ? IK.sec(t(head)) + '<div class="ic-hit-table">' + [t('character.ability'), t(first), t('character.average'), t('character.cooldown'), t('character.per_second')].map((x) => '<small>' + esc(x) + '</small>').join('') + list.map(cells).join('') + '</div>' : '');

export function patchHitsTab(root, ctx) {
  const cs = ctx.character, me = levelOf(cs), lv = skillLevelsOf(cs), equipment = equipmentOf(cs);
  if (!me || !lv || !equipment) return;
  const levels = Object.fromEntries(Object.entries(lv).map(([k, s]) => [k, s.level])), hero = { level: me.level, levelXp: me.xp, xp: Object.fromEntries(Object.entries(lv).map(([k, s]) => [k, s.xp])), levels, equipment };
  const list = hitTable(hero), u = heroUnit(hero), worth = (n) => skillWorth(u.skill, levels[u.skill] + n, hero).dealt, name = SKILLS_DEF[u.skill].name;
  draw(root.querySelector('.ic-a'), table('character.sec_damage', 'character.hit', list.filter((r) => r.kind === 'hit')) + '<div class="ic-gap"></div>' + table('character.sec_healing', 'character.amount', list.filter((r) => r.kind !== 'hit')));
  draw(root.querySelector('.ic-b'), IK.sec(t('character.sec_target')) + IK.row(t('character.level'), whole(me.level)) + IK.row(t('character.armor'), '0%') + IK.row(t('character.resistance'), '0%')
    + '<div class="ic-gap"></div>' + IK.sec(t('character.sec_basic')) + IK.row(t('sheet.hit_chance'), percent(u.accuracy * 100)) + IK.row(t('sheet.critical_chance'), percent(u.critPm / 10)) + IK.row(t('character.crit_damage'), '+' + percent((COMBAT_BALANCE.critMult - 1) * 100))
    + '<div class="ic-gap"></div>' + IK.sec(t('character.sec_more', { skill: name })) + MORE.map((n) => IK.row('+' + n + ' ' + name, signedShare((1 + worth(n)) / (1 + worth(0)) - 1) + ' ' + t('character.damage'))).join('')
    + '<div class="ic-gap"></div><p class="ic-mut">' + esc(t('character.crit_note')) + '</p>');
}
