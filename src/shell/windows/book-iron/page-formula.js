// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/page-formula.js — A FORMULA AND ITS WORKED EXAMPLE (?ui=iron): the rule at the left as a player would write it down,
// the engine's own answer for one example at the right. Every constant and result is wiki-model.js formulaPages; only the words are here.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { dec } from '../../../data/lang.js';
import { formulaPages } from '../../wiki-model.js';
import { xpTable } from './page-reading.js';
import { span } from './bits.js';

export const formulaName = (id) => t('book.formula_' + id);
const pct = (share) => t('book.pct', { n: dec(Number((share * 100).toPrecision(3))) });

export function formulaPage(k, L, R, o) {
  const f = /** @type {any} */ (formulaPages(o.rec.level).find((x) => x.id === o.id)), T = f.terms, x = f.example && f.example.inputs, made = f.example && f.example.result;
  const over = (a, b) => k.el('span', 'bk-over', k.el('span', '', a), k.el('span', '', b)), raised = (a, b) => k.el('span', '', a, k.el('sup', '', b));
  const rule = (...parts) => L.append(k.el('div', 'bk-rule', ...parts)), head = (id, vars) => L.append(k.head(t(id, vars))), row = (label, value) => L.append(k.row(label, value));
  const result = (label, value) => k.el('div', 'bk-result', k.el('span', '', label), k.el('b', '', value));
  const example = (rows, label, value) => R.append(k.head(t('book.example')), ...rows.map(([a, b]) => k.row(a, b)), k.head(t('book.result')), result(label, value));
  const hit = (creature) => {
    const [aim, guard] = creature ? [t('book.aim'), t('book.defense_rating')] : [t('book.attack_rating'), t('book.evasion')];
    head(creature ? 'book.defense_rating' : 'book.attack_rating'); rule(t(creature ? 'book.rule_defense' : 'book.rule_attack', { base: T.base }));
    L.append(k.head(t('book.at_or_above', { a: aim, b: guard }))); rule('100% − ', over(guard, '2 × ' + aim));
    L.append(k.head(t('book.below', { a: aim, b: guard }))); rule(over(aim, '2 × ' + guard));
    head('book.limits');
    if (!creature) row(t('book.weakness'), '+' + pct(T.weak - 1));
    row(t('book.minimum'), pct(T.min)); row(t('book.maximum'), pct(T.max));
    example(creature ? [[t('book.creature'), x.monster], [aim, whole(x.aim)], [t('book.defense_level'), whole(x.defense)], [t('book.guard'), '0'], [guard, whole(T.base + x.defense)]]
      : [[t('book.creature'), x.monster], [guard, whole(x.evasion)], [t('book.weapon_skill'), whole(x.level)], [t('book.accuracy'), '0'], [aim, whole(T.base + x.level)]], t('book.formula_hit'), pct(made));
  };
  const halls = () => { head('book.applies_to'); L.append(k.note(t('book.halls'))); head('book.max_hit'); };
  const curve = (level) => {
    const rows = f.rows, half = Math.ceil(rows.length / 2), first = t(level ? 'book.level' : 'book.skill_level'), part = (list) => k.head(t(level ? 'book.levels_n' : 'book.skill_levels_n', { levels: span([list[0].level, list[list.length - 1].level]) }));
    L.append(part(rows.slice(0, half)), xpTable(k, rows.slice(0, half), first)); R.append(part(rows.slice(half)), xpTable(k, rows.slice(half), first));
    if (!level) { head('book.limits'); row(t('book.combat_skills'), t('book.no_limit')); row(t('book.trade_skills'), f.cap ? t('book.level_n', { level: whole(f.cap) }) : t('book.no_limit')); }
  };
  L.append(...k.title(formulaName(o.id), '', ''));
  ({
    hit: () => hit(false), mon_hit: () => hit(true), level_curve: () => curve(true), skill_xp: () => curve(false),
    rating() {
      head('book.formula_rating'); rule(t('book.rule_rating')); head('book.item_level'); row(t('book.each_il_over'), '+' + dec(T.over)); row(t('book.each_il_under'), '−' + dec(T.under));
      head('book.expected_skill'); row(t('book.weapon_skill'), t('book.of_level', { pct: pct(T.usual.weapon) })); row(t('book.weapon_skill_shield'), t('book.of_level', { pct: pct(T.usual.shield) })); row(t('book.defense_level'), t('book.of_level', { pct: pct(T.usual.defense) })); row(t('book.defense_shield'), t('book.of_level', { pct: pct(T.usual.guard) }));
      head('book.skill_difference'); row(t('book.each_skill_over'), '+' + dec(T.skill)); row(t('book.each_skill_first', { n: T.full }), '−' + dec(T.skill)); row(t('book.each_skill_past'), '−' + dec(T.past)); row(t('book.each_skill_gear'), '+' + dec(T.skill)); head('book.armor'); row(t('book.heavy'), t('book.heavy_does')); row(t('book.light'), t('book.light_does'));
      example([[t('book.level'), whole(x.level)], [t('book.item_level'), whole(x.il)], [t('book.weapon_skill'), whole(x.skill)]], t('book.formula_rating'), dec(made));
    },
    blow() {
      head('book.average_hit'); rule(raised(t('book.rule_blow', { step: dec(T.step) }), t('book.gap'))); head('book.base_health'); rule(t('book.rule_health', { hp: T.hp, per: T.per, level: t('book.ground_level') })); head('book.weapon_share');
      for (const kind of ['sword', 'axe', 'hammer', 'ranged', 'magic']) if (T.swings[kind]) row(t('book.arm_' + kind), t('book.pct', { n: dec(Number((T.swings[kind] * 100).toFixed(1))) }));
      R.append(k.head(t('book.bonuses')), k.row(t('book.weakness'), '+' + t('book.pct', { n: dec(T.weak) })), k.row(t('book.resistance'), '−' + t('book.pct', { n: dec(T.resist) })), k.row(t('book.damage_range'), t('book.pct', { n: span([Math.round(100 - T.spread * 100), Math.round(100 + T.spread * 100)]) })));
      example([[t('book.ground'), x.name], [t('book.ground_level'), whole(x.level)], [t('book.rating_ground'), dec(x.ground)], [t('book.formula_rating'), dec(x.rating)], [t('book.weapon'), t('book.arm_sword')]], t('book.average_hit'), whole(made));
    },
    mon_blow() {
      head('book.max_hit'); rule(pct(T.share) + ' × ' + t('book.creature_damage') + ' × ', over(t('book.hero_health'), t('book.ground_health')), raised(' ÷ ' + dec(T.step), t('book.gap'))); head('book.base_health'); rule(t('book.rule_health', { hp: T.hp, per: T.per, level: t('book.level') }));
      example([[t('book.creature'), x.monster], [t('book.ground'), x.name], [t('book.creature_damage'), whole(Math.round(x.base))], [t('book.rating_ground'), dec(x.ground)], [t('book.level'), whole(x.me)], [t('book.formula_rating'), dec(x.rating)]], t('book.max_hit'), whole(made));
    },
    party_xp() {
      const time = (h) => { const m = Math.round(h * 60); return t('book.hours_mins', { h: Math.floor(m / 60), m: m % 60 }); };
      head('book.base_xp'); rule(over(t('book.to_next'), t('book.rule_kills', { kills: whole(T.kills) }))); head('book.xp_hero'); rule(t('book.rule_party') + ' × ', over(t('book.party_bonus'), t('book.heroes_alive')));
      head('book.bonuses'); row(t('book.party_bonus'), '× ' + dec(T.party)); row(t('book.party_players'), '× ' + dec(T.coop)); row(t('book.each_depth', { n: T.deep.from }), '+' + pct(Number(T.deep.more.toFixed(3))));
      R.append(k.head(t('book.example')), k.row(t('book.ground'), x.ground), k.row(t('book.heroes'), whole(x.heroes)), ...[[x.lo, made], [x.hi, f.example.other]].flatMap(([h, xp]) => [k.head(t('book.level_n', { level: whole(h.level) })), k.row(t('book.to_next'), whole(h.need)), k.row(t('book.hours_level'), time(h.hours)), result(t('book.xp_kill'), whole(xp))]));
    },
    max() {
      halls(); for (const line of ['book.rule_max_1', 'book.rule_max_2', 'book.rule_max_3', 'book.rule_max_4']) rule(t(line, { lvl: dec(T.lvl), str: dec(T.str), flat: dec(T.flat), cut: dec(T.cut) }));
      head('book.bonuses'); row(t('book.weakness'), '+' + pct(T.weak - 1)); row(t('book.resistance'), '−' + pct(1 - T.resist)); row(t('book.min_damage'), '1');
      example([[t('book.creature'), x.monster], [t('book.creature_defense'), whole(x.defScore)], [t('book.weapon_skill'), whole(x.level)], [t('book.strength'), '0']], t('book.max_hit'), whole(made));
    },
    mon_max() {
      halls(); rule(t('book.rule_attack_n', { n: dec(T.scale) })); head('book.tougher');
      for (const v of [...new Set(Object.values(T.byTier))].sort((a, b) => a - b)) rule(t('book.rule_attack_n', { n: dec(v) }));
      example([[t('book.creature'), x.monster], [t('book.attack'), whole(x.atk)]], t('book.max_hit'), whole(made));
    },
    death() {
      head('book.level_lost'); rule(t('book.rule_level_lost', { pct: pct(T.share) })); row(t('book.max_loss'), t('book.hunt_hours', { h: dec(T.hours) })); head('book.skill_lost'); rule(t('book.rule_skill_lost', { pct: pct(T.share) }));
      head('book.bonuses'); row(t('book.blessing'), t('book.less_loss', { pct: t('book.pct', { n: dec(T.cuts[0] / 10) }) })); row(t('book.min_level'), '1');
      example([[t('book.level'), whole(x.level)], [t('book.total_xp'), whole(x.xp)], [t('book.xp_lost'), t('book.xp_n', { n: whole(made) })]], t('book.with_blessing'), t('book.xp_n', { n: whole(f.example.blessed) }));
    },
  })[o.id]();
}
