// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-hits.js — THE NEW CHARACTER SCREEN'S DAMAGE TAB (?ui=iron; owner 2026-12-25): the least and the most each attack,
// heal and shield lands, how often, what each thing on the hero adds and all of it together, and what more of the weapon's skill does (src/shell/hit-numbers.js, the engine's own amounts).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import '../../../data/text/late/ironhud.js';
import '../../../data/text/late/sheet.js';
import { ABILITIES, moveName } from '../../../data/abilities.js';
import { COMBAT_BALANCE } from '../../../core/combat.js';
import { critChancePm } from '../../../core/hunt/amount.js';
import { SKILLS_DEF } from '../../../data/skills.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import { dec } from '../../../data/lang.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { signedShare, skillWorth } from '../../skill-worth.js';
import { damageParts, heroUnit, hitHeroOf, hitTable } from '../../hit-numbers.js';
import { draw, percent } from './iron-parts.js';

const MORE = [1, 5, 10];
/* the sources of a hero's damage, by damageParts' id. Each stands at 0% too, so what is still empty shows */
const ADDS = Object.freeze({ equipment: 'character.equipment', upgrades: 'character.adds_upgrades', ammo: 'ironhud.slot_ammo', traits: 'character.adds_traits', talents: 'glossary.word_roads',
  food: 'sheet.food_and_drink', imbues: 'character.adds_imbues', world_boss: 'character.adds_world_boss', style: 'character.fight_style' });
const RARE = ['world_boss', 'style'];   // said only while it moves anything
const secs = (ms) => t('ironhud.secs', { n: dec(ms / 1000) }), tenth = (n) => dec(Math.round(n * 10) / 10);
export const hitsTabHtml = () => '<div class="ic-hits"><div class="ic-a"></div><div class="ic-b"></div></div>';

const cells = (r) => '<span>' + esc(r.id === 'basic' ? t('character.basic_attack') : moveName(r.id)) + (r.tier ? ' <i>' + esc(t('character.runes_' + r.tier)) + '</i>' : '') + '</span><b>' + whole(r.min) + '–' + whole(r.max) + (r.hits > 1 ? ' × ' + r.hits : '') + '</b><span>' + tenth(r.avg) + '</span><span>' + esc(secs(r.everyMs)) + '</span><b>' + tenth(r.perSec) + '</b>';
const table = (head, first, list) => (list.length ? IK.sec(t(head)) + '<div class="ic-hit-table">' + [t('character.ability'), t(first), t('character.average'), t('character.cooldown'), t('character.per_second')].map((x) => '<small>' + esc(x) + '</small>').join('') + list.map(cells).join('') + '</div>' : '');

function addsHtml(hero) {
  const { parts, totalPm, allTraitsPm } = damageParts(hero);
  return IK.sec(t('character.sec_adds')) + parts.filter((x) => x.pm || !RARE.includes(x.id)).map((x) => IK.row(t(ADDS[x.id]), signedShare(x.pm / 1000))).join('')
    + '<div class="ic-total"><span>' + esc(t('sheet.total')) + '</span><b>' + signedShare(totalPm / 1000) + '</b></div>'
    + (allTraitsPm > totalPm ? IK.row(t('character.adds_all'), signedShare(allTraitsPm / 1000)) : '');
}

export function patchHitsTab(root, ctx) {
  const hero = hitHeroOf(ctx.character);
  if (!hero) return;
  const list = hitTable(hero), u = heroUnit(hero), worth = (n) => skillWorth(u.skill, hero.levels[u.skill] + n, hero).dealt, name = SKILLS_DEF[u.skill].name;
  draw(root.querySelector('.ic-a'), table('character.sec_damage', 'character.hit', list.filter((r) => r.kind === 'hit')) + '<div class="ic-gap"></div>' + table('character.sec_healing', 'character.amount', list.filter((r) => r.kind !== 'hit'))
    + '<div class="ic-gap"></div><p class="ic-mut">' + esc(t('character.counted_note')) + '</p><p class="ic-mut">' + esc(t('character.crit_note')) + '</p><p class="ic-mut">' + esc(t('character.left_out_note')) + '</p>');
  draw(root.querySelector('.ic-b'), addsHtml(hero)
    + '<div class="ic-gap"></div>' + IK.sec(t('character.sec_basic')) + IK.row(t('sheet.hit_chance'), percent(u.accuracy * 100)) + IK.row(t('sheet.critical_chance'), percent(critChancePm(u) / 10)) + IK.row(t('character.crit_damage'), '+' + percent((COMBAT_BALANCE.critMult - 1) * 100))
    + '<div class="ic-gap"></div>' + IK.sec(t('character.sec_more')) + MORE.map((n) => IK.row('+' + n + ' ' + name, signedShare((1 + worth(n)) / (1 + worth(0)) - 1) + ' ' + t('character.damage'))).join(''));
}
