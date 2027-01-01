// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-facts.js — THE NEW CHARACTER SCREEN'S READINGS (?ui=iron): what a hero's numbers are, before any markup.
//
// Every figure is a server section's or a catalogue row's (src/data). One the server did not send is null, and its row is not drawn.
//   combatFacts   the engine's sheet (character_sheet, only while fresh)      xpBonuses     what raises XP, and until when
//   milestones    what the next Levels open                                   wornTraitLines    the worn Rares' Traits and Signature
//   records       this hero's best hunts by ground (hunt_bests)               skillFacts    the four combat skills
// WHICH XP A BONUS RAISES (src/core: grantXp takes the perks and the food, addLevelXp takes the event alone): the House, Renown and food raise
// SKILL XP; an event raises Level XP. They are never added into one total.
// NOT DRAWN: Absorb, Dodge, Ward and the old Damage Reduction, which no hunting ground reads (measured 2026-12-22): Physical and
// Elemental Protection stand in their place. A hero's lifetime Kills have no section the client reads.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import '../../../data/text/late/sheet.js';
import { SKILLS_DEF } from '../../../data/skills.js';
import { MATERIAL_TIERS } from '../../../data/gear-tiers.js';
import { ROAD_RULES } from '../../../data/roads.js';
import { playOf, signatureRuleOf } from '../../item-lore.js';
import { huntRows } from '../../hunt-list.js';
import { nextTalent, talentsOf, talentCritPct } from '../../../session/talent-sections.js';
import { characterSheetOf, heroVitalsOf, levelOf, runFallsOf } from '../../../session/character-sections.js';
import { buffsOf, skillLevelsOf, equipmentOf } from '../../../session/item-sections.js';
import { wornPiecesOf } from '../../../session/piece-sections.js';
import { huntBestsOf } from '../../../session/hunt-sections.js';
import { huntName } from '../../../session/party-sections.js';
import { eventWordsOf, liveEventsOf } from '../../../session/live-event-sections.js';
import { serverNowOf } from '../../faction-words.js';
import { itemTraits, nameOf } from '../../../render/source-names.js';
import { traitSentence } from '../../../render/trait-lines.js';
import { pieceName } from '../../piece-words.js';
import { skillWorth } from '../../skill-worth.js';
import { nextSkillUnlock, skillParts, statParts } from '../../stat-parts.js';
import { itemName } from '../../widgets/bits.js';
import { t } from '../../../render/player-text.js';
import { EQUIP_SLOTS } from '../../../data/gathering.js';

/**
 * The engine's combat numbers, or null until its sheet is fresh. The two protections (what the worn gear keeps off a hit on a hunting ground)
 * come with the armor fix of v0.3.37: a server without it sends neither, and their rows are not drawn.
 */
export function combatFacts(cs) {
  const s = characterSheetOf(cs);
  if (!s || !s.combat) return null;
  const sent = (cs.read('character_sheet') || {}).combat || {}, pct = (v) => (Number.isFinite(v) && v >= 0 ? v : null);
  const crit = s.combat.critPct, talents = crit === null || crit === undefined ? 0 : talentCritPct(cs, (levelOf(cs) || {}).level || 1);
  return { ...s.combat, critTalents: talents, physicalPct: pct(sent.physical_pct), elementalPct: pct(sent.elemental_pct) };
}

/** The four combat skills in the sheet's order: [{ id, name, level, frac, left, parts, unlock, worth }]; `left` null once mastered, `parts` the +skill
    worn and `unlock` what its next levels open (stat-parts.js), `worth` what it does for this
    hero on a hunt (skill-worth.js), null for a skill its weapon does not use. */
export function skillFacts(cs) {
  const lv = skillLevelsOf(cs) || {}, me = levelOf(cs), equipment = equipmentOf(cs);
  return ['melee', 'ranged', 'magic', 'defense'].filter((id) => lv[id]).map((id) => {
    const s = lv[id];
    return { id, name: SKILLS_DEF[id].name, level: s.level, frac: s.need > 0 ? s.into / s.need : 1, left: s.need > 0 ? s.need - s.into : null, parts: skillParts(id, equipment), unlock: equipment ? nextSkillUnlock(id, s.level, equipment) : null,
      worth: me && equipment ? skillWorth(id, s.level, { level: me.level, equipment }) : null };
  });
}

/** Where Health, Mana and the combat numbers come from (stat-parts.js statParts), or null before the server's Level, skills and worn set have come. */
export function partsOf(cs) {
  const me = levelOf(cs), lv = skillLevelsOf(cs), equipment = equipmentOf(cs), v = heroVitalsOf(cs), c = combatFacts(cs);
  if (!me || !lv || !equipment) return null;
  return statParts({ level: me.level, xp: Object.fromEntries(Object.entries(lv).map(([k, s]) => [k, s.xp])), defense: lv.defense ? lv.defense.level : 1, equipment, critFood: foodLeft(cs, 'damage_crit') !== null },
    { hpMax: v.hpMax, manaMax: v.manaMax, defence: c && c.defence, accuracyPct: c && c.accuracyPct, critPct: c && c.critPct });
}

/* the soonest a food of this kind runs out, in ms, or null */
const foodLeft = (cs, type) => { const b = (buffsOf(cs) || []).filter((x) => x.type === type).map((x) => x.msLeft); return b.length ? Math.min(...b) : null; };

/**
 * What raises this hero's XP now: [{ id, kind: 'skill' | 'combat' | 'level', name, f, tip, lasts: 'always' | 'left' | 'ends' | '', ms }], or
 * null until the engine's sheet is fresh. A bonus of nothing is left out.
 */
export function xpBonuses(cs) {
  const c = combatFacts(cs);
  if (!c) return null;
  const out = [], x = c.xp, food = foodLeft(cs, 'all_xp'), fight = foodLeft(cs, 'combat_xp'), now = serverNowOf(cs);
  if (x.perks) out.push({ id: 'house', kind: 'skill', name: t('character.house_renown'), f: x.perks, tip: t('character.tip_house'), lasts: 'always', ms: null });
  if (x.buffs) out.push({ id: 'food', kind: 'skill', name: t('sheet.food_and_drink'), f: x.buffs, tip: t('character.tip_food'), lasts: food === null ? '' : 'left', ms: food });
  if (x.combat) out.push({ id: 'combat', kind: 'combat', name: t('character.combat_skills'), f: x.combat, tip: t('character.tip_combat'), lasts: fight === null ? '' : 'left', ms: fight });
  for (const e of liveEventsOf(cs) || []) {
    if (e.dial !== 'xpPm' || !(e.pm > 1000) || !(e.startsMs <= now && now < e.endsMs) || !e.scope.includes('world')) continue;
    const w = eventWordsOf(e);
    if (w) out.push({ id: 'event:' + e.id, kind: 'level', name: w.name, f: (e.pm - 1000) / 1000, tip: t('character.tip_event'), lasts: 'ends', ms: e.endsMs - now });
  }
  return out;
}
/** The sum of one kind's bonuses, as a fraction. */
export const bonusOf = (list, kind) => (list || []).filter((b) => b.kind === kind).reduce((a, b) => a + b.f, 0);

/**
 * WHAT THE NEXT LEVELS OPEN: { talent: { name, level, now } | null, list: [{ name, level }] }, the list lowest first: gear tiers
 * (gear-tiers.js), hunting grounds (hunt-list.js, a ground's lowest recommended Level) and what Talents open (data/roads.js). The talent is the
 * Road's next choice, its recommended Talent, or its Vow; `now` when its Level is reached.
 */
export function milestones(cs) {
  const lv = levelOf(cs);
  if (!lv) return null;
  const at = lv.level, tl = talentsOf(cs), list = [];
  for (const m of MATERIAL_TIERS) if (m.level > at) list.push({ name: t('character.mile_gear', { tier: m.name }), level: m.level });
  for (const h of huntRows()) if (h.band && h.band[0] > at) list.push({ name: h.name, level: h.band[0] });
  if (tl) [['character.mile_favored', ROAD_RULES.favoredLevel], ['character.mile_vow', ROAD_RULES.vowLevel], ['character.mile_road', ROAD_RULES.secondRoadLevel]].forEach(([k, l]) => { if (l > at) list.push({ name: t(k), level: l }); });
  list.sort((a, b) => a.level - b.level);
  return { talent: tl ? nextTalent(tl) : null, list };
}

/** A worn item's name, by its slot: its Rare's own, else the item's. */
export const pieceNameIn = (cs, { slot, item }) => { const p = wornPiecesOf(cs)[slot]; return p ? pieceName(p) : itemName(item); };

/** The worn Traits in slot order: [{ slot, item, piece, id, name, text, tone, from, off }]. A Signature is its one rule and has no Trait name; one the
    server says does not work (another was put on first) is `off`, and stands after everything that does. */
export function wornTraitLines(cs) {
  const eq = equipmentOf(cs) || {}, pieces = wornPiecesOf(cs), out = [];
  for (const slot of EQUIP_SLOTS.filter((s) => eq[s])) {
    const piece = pieces[slot] || null, item = eq[slot], from = piece ? pieceName(piece) : itemName(item);
    const rule = signatureRuleOf(piece ? '' : item, piece, playOf(cs));
    if (rule) out.push({ slot, item, piece, id: 'signature', name: '', text: rule, tone: 'signature', from, off: !!piece && !!piece.worn && piece.worn.active === false });
    for (const tr of piece ? piece.traits || [] : itemTraits(item) || []) {
      const text = traitSentence(tr.id, tr.rank);
      if (text) out.push({ slot, item, piece, id: tr.id, name: nameOf(tr.id) || '', text, tone: piece && (piece.rarity === 'very_rare' || piece.rarity === 'hearthforged') ? piece.rarity : 'rare', from });
    }
  }
  return out.filter((x) => !x.off).concat(out.filter((x) => x.off));
}

/**
 * This hero's whole life, as the server counts it: { hunts, huntMs, rares, deaths }. The first three are rows of its `progress` list
 * (1533-lifetime-hunting.sql) and are all null until one of them has come: a row not written yet reads the same as a server without them.
 * Deaths leave out the Tower's and the Catacombs' knock-outs the log still names: "Deaths 5" stood beside "No Deaths Recorded" (T126).
 */
export function lifetime(cs) {
  const list = cs.read('progress'), st = cs.read('state') || {}, rows = (Array.isArray(list) ? list : []).filter((r) => r && r.kind === 'stat' && !r.period && String(r.key).startsWith('life:') && Number.isSafeInteger(r.value) && r.value >= 0);
  const of = (key) => { const r = rows.find((x) => x.key === 'life:' + key); return r ? r.value : rows.length ? 0 : null; };
  return { hunts: of('hunts'), huntMs: of('hunt_ms'), rares: of('rares'), deaths: Number.isSafeInteger(st.deaths_lifetime) && st.deaths_lifetime >= 0 ? Math.max(0, st.deaths_lifetime - runFallsOf(cs)) : null };
}

/** This hero's best hunts by ground, best XP first: [{ hunt, name, xpH, balanceH }]; each figure its own best, alone or in a party. */
export function records(cs) {
  const b = huntBestsOf(cs);
  if (!b) return [];
  const best = (m, k) => Math.max(...[m.solo, m.party].filter(Boolean).map((x) => x[k]));
  return Object.entries(b.grounds).filter(([, m]) => m.solo || m.party).map(([hunt, m]) => ({ hunt, name: huntName(hunt), xpH: best(m, 'xpH'), balanceH: best(m, 'balanceH') }))
    .sort((a, z) => z.xpH - a.xpH);
}
