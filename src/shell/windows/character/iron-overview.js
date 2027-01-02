// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-overview.js — THE NEW CHARACTER SCREEN'S OVERVIEW (?ui=iron, approved 2026-12-22): the worn set round the
// hero in its niche, Level and the next milestone, the hero's and the engine's numbers with the combat skills, then the Traits at work.
//
// The sockets and the hero are built once and patched; the facts beside them are redrawn only when their words change (iron-parts.js draw).
// ════════════════════════════════════════════════════════════════════════
import { COMBAT_BALANCE } from '../../../core/combat.js';
import '../../../data/text/late/character.js';
import '../../../data/text/late/roads.js';
import '../../../data/text/late/sheet.js';
import { IK } from '../../../render/iron-kit.js';
import { roleName } from '../../role-name.js';
import { characterSheetOf, heroVitalsOf, levelOf, wornTitleOf } from '../../../session/character-sections.js';
import { nameOf, equipmentOf, temperStepsOf } from '../../../session/item-sections.js';
import { staminaOf, analyzerOf } from '../../../session/hunt-sections.js';
import { wornPiecesOf } from '../../../session/piece-sections.js';
import { roleIdOf } from '../../../session/party-sections.js';
import { attr, cls, markup, text } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t, hasText } from '../../../render/player-text.js';
import { DOLL } from '../inventory/doll.js';
import { wornItemLevel } from '../inventory/iron-sums.js';
import { lightWords, litNumbers, statusCard } from '../../status-words.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { bestiaryOf } from '../hunt-log.js';
import { signedShare } from '../../skill-worth.js';
import { buildOf, talentsOf } from '../../../session/talent-sections.js';
import { sourcesCard } from '../talents/panel.js';
import { forParty, fxName, goodOf, signed, totalsOf } from '../talents/reading.js';
import { basicHit, hitHeroOf } from '../../hit-numbers.js';
import { added, bonus, draw, fact, gem, nicheHtml, percent, span, time } from './iron-parts.js';
import { QUILL } from './iron-rename.js';
import { bonusOf, combatFacts, lifetime, milestones, partsOf, pieceNameIn, records, skillFacts, wornTraitLines, xpBonuses } from './iron-facts.js';

const at = (level) => t('character.at_level', { level: whole(level) });

export function overviewHtml() {
  return '<div class="ic-over"><div class="ic-a"><div class="ic-doll">' + nicheHtml('ic-portrait') + '<b class="ic-name"></b><span class="ic-title"></span>' + QUILL
    + DOLL.map(([id, label]) => '<button type="button" class="ik-sock is-eq is-empty" data-hs-open="inventory" data-slot="' + id + '" aria-label="' + esc(label) + '"><span class="hw-ico"></span><span class="ik-sil" data-sil="' + id + '"></span></button>').join('')
    + '</div><div class="ic-level"></div><div class="ic-xp"></div></div><div class="ic-b"><div class="ic-hero-facts"></div><div class="ic-skills"></div></div><div class="ic-d"></div><div class="ic-c"></div></div>';
}

function patchDoll(root, cs, glyphs) {
  const eq = equipmentOf(cs) || {}, pieces = wornPiecesOf(cs);
  const name = nameOf(cs) || '', title = root.querySelector('.ic-title');
  text(root.querySelector('.ic-name'), name);
  cls(root.querySelector('.ic-name'), 'is-long', name.length > 6);
  cls(root.querySelector('.ic-name'), 'is-full', name.length > 13);
  text(title, wornTitleOf(cs) || '');
  for (const b of root.querySelectorAll('.ic-doll > .ik-sock')) {
    const slot = b.getAttribute('data-slot'), id = eq[slot] || null, piece = pieces[slot] || null, label = (DOLL.find(([k]) => k === slot) || [])[1];
    attr(b, 'class', 'ik-sock is-eq' + (id ? gem(piece, id) : ' is-empty'));
    markup(b.querySelector('.hw-ico'), id ? itemIconHtml(glyphs, piece || id) : '');
    attr(b, 'data-item', id);
    attr(b, 'aria-label', label + ': ' + (id ? itemName(id) : t('character.slot_empty')));
  }
}

/** Until when a bonus lasts, in words ('' when the server does not say). */
const lastsWords = (b) => (b.lasts === 'always' ? t('character.permanent') : b.lasts === 'left' ? t('character.time_left', { time: span(b.ms) }) : b.lasts === 'ends' ? t('character.ends_in', { time: span(b.ms) }) : '');

/* the pace of this hunt to the next Level, as the server prices it ('' out of one) */
const nextOf = (cs) => { const a = analyzerOf(cs); return a && a.nextLevelMs > 0 ? span(a.nextLevelMs) : ''; };

function levelHtml(cs) {
  const v = heroVitalsOf(cs), next = nextOf(cs);
  return v.level === null ? '' : '<div class="ic-lv"><span>' + esc(t('character.level')) + ' <b>' + whole(v.level) + '</b></span><span class="ic-next">' + esc(next && t('character.next_level', { time: next })) + '</span></div>'
    + IK.bar('xp', v.xpPct || 0, Math.floor((v.xpPct || 0) * 100) + '%');
}

function xpHtml(cs, book) {
  const v = heroVitalsOf(cs);
  if (v.level === null) return '';
  const list = xpBonuses(cs), skill = bonusOf(list, 'skill'), level = bonusOf(list, 'level'), fight = bonusOf(list, 'combat');
  const lines = (kind) => list.filter((b) => b.kind === kind).map((b) => [b.name + ' ' + bonus(b.f), lastsWords(b)]);
  let h = '<div class="ic-under">' + IK.row(t('character.xp'), whole(v.into) + ' / ' + whole(v.need));
  if (level) h += fact(t('character.level_xp_bonus'), bonus(level), { rows: lines('level') }, book);
  if (skill) h += fact(t('character.skill_xp_bonus'), bonus(skill), { rows: lines('skill') }, book);
  if (fight) h += fact(t('character.combat_skills'), bonus(fight), { lines: [t('character.tip_combat')], rows: lines('combat') }, book);
  h += '</div>';
  const m = milestones(cs);
  if (m && (m.talent || m.list.length)) {
    const said = m.talent ? [m.talent.name, m.talent.now ? t('character.now') : at(m.talent.level)] : null, rest = m.list.map((x) => [x.name, at(x.level)]);
    const tip = book.add('milestones', { name: t('character.milestones'), sub: at(v.level), rows: (said ? [said] : []).concat(rest.slice(0, 5)) });
    h += '<div class="ic-mile" data-ic-tip="' + tip['data-ic-tip'] + '">' + IK.sec(t('character.milestone')) + (said ? IK.row(said[0], said[1], { tone: m.talent.now ? 'gold' : '' }) : '')
      + rest.slice(0, said ? 1 : 2).map((r) => IK.row(r[0], r[1])).join('') + '</div>';
  }
  return h;
}

/** What each number means, by its row (the approved cards). */
const CARDS = Object.freeze(Object.fromEntries(['health', 'mana', 'stamina', 'item_level', 'damage', 'hit', 'crit', 'defense', 'physical', 'elemental', 'bestiary']
  .map((k) => [k, { lines: ['', '_2'].filter((n) => hasText('character.tip_' + k + n)).map((n) => t('character.tip_' + k + n)) }])));

/* A row whose total stands beside what it is made of ("780 + 78", then 858): the hero's own part and what is worn. `p` null, or nothing worn adds to it: the total alone. */
/** @typedef {Partial<ReturnType<typeof import('../../stat-parts.js').statParts>>} Parts */
const split = (label, total, say, p, card, book, o = {}) => fact(label, (p && p.items > 0 ? '<i class="ic-from">' + esc(say(p.base) + ' + ' + say(p.items)) + '</i>' : '') + esc(total), { sub: total, ...card }, book, { ...o, html: true });
const armorRows = (level, p, key) => (p ? { rows: [[at(level), whole(p.base)], [t(key, { n: p.count }), added(whole(p.items))]] } : {});

/** Health, Mana, Stamina, Item Level and Role, each only when the server sent it. `only`: the rows asked for. */
function heroRows(cs, book, only) {
  const v = heroVitalsOf(cs), st = staminaOf(cs), c = combatFacts(cs), role = (c && c.role) || roleIdOf(cs);
  const p = /** @type {Parts} */ (partsOf(cs) || {}), il = wornItemLevel(equipmentOf(cs) || {}, wornPiecesOf(cs), temperStepsOf(cs) || {});
  const all = {
    health: () => (v.hpMax === null ? '' : split(t('character.health'), whole(v.hpMax), whole, p.health, { ...CARDS.health, ...armorRows(v.level, p.health, 'character.heavy_n') }, book)),
    mana: () => (v.manaMax === null ? '' : split(t('character.mana'), whole(v.manaMax), whole, p.mana, { ...CARDS.mana, ...armorRows(v.level, p.mana, 'character.light_n') }, book)),
    stamina: () => (!st ? '' : fact(t('sheet.stamina'), span(st.shownMs), CARDS.stamina, book)),
    il: () => (il === null ? '' : fact(t('character.item_level'), whole(il), CARDS.item_level, book)),
    role: () => (roleName(role) ? IK.row(t('character.role'), roleName(role)) : ''),
  };
  return only.map((k) => all[k]()).join('');
}

/* the engine's sheet has no Talents in it; the fight adds theirs and holds the two to its most */
const critShown = (gear, talents) => Math.min(COMBAT_BALANCE.critCap * 100, Math.round((gear + (talents || 0)) * 10) / 10);
const dealt = (r) => r.min + '–' + r.max;

/** The engine's numbers; while its sheet is on the way, what the wait says (with Retry once an ask was lost). */
export function combatRows(cs, book, sc, only) {
  const sh = characterSheetOf(cs), c = combatFacts(cs), p = /** @type {Parts} */ (partsOf(cs) || {}), hero = c && hitHeroOf(cs);
  if (!c) return !sh ? '' : '<p class="ic-wait" role="status">' + esc(t(sc.sheetFailed ? 'heroes.sheet_failed' : 'heroes.sheet_loading')) + '</p>' + (sc.sheetFailed ? IK.btn(t('controls.retry'), { act: 'cs-sheet-retry' }) : '');
  const all = {
    /* the Damage tab's Basic Attack, Talents and Traits counted (hit-numbers.js): the server's own row leaves both out, and stands until they have come.
       A called boss's range is the server's, on the card */
    damage: () => (c.damage ? fact(t('sheet.damage'), dealt(hero ? basicHit(hero) : c.damage), { ...CARDS.damage,
      rows: (hero ? [[t('character.no_items_food'), dealt(basicHit(hero, true))]] : []).concat(c.damageHalls ? [[t('character.damage_halls'), dealt(c.damageHalls)]] : []) }, book) : ''),
    hit: () => (c.accuracyPct === null ? '' : split(t('sheet.hit_chance'), percent(c.accuracyPct), percent, p.hit, { lines: CARDS.hit.lines.concat(t('character.same_level')),
      rows: p.hit ? [[t('character.no_items'), percent(p.hit.base)], [t('character.equipment'), added(percent(p.hit.items))]].concat(p.hit.max ? [[t('character.maximum'), percent(p.hit.max)]] : []) : [] }, book)),
    crit: () => (c.critPct === null ? '' : fact(t('sheet.critical_chance'), percent(critShown(c.critPct, c.critTalents)), { ...CARDS.crit, rows: p.crit ? [[t('character.equipment'), added(percent(p.crit.gear))], [t('character.set_bonus'), added(percent(p.crit.set))]]
      .concat(p.crit.food ? [[t('sheet.food_and_drink'), added(percent(p.crit.food))]] : [], c.critTalents ? [[t('glossary.word_roads'), added(percent(c.critTalents))]] : [], [[t('character.maximum'), percent(p.crit.max)]]) : [] }, book)),
    defense: () => (c.defence === null ? '' : split(t('sheet.defense'), whole(c.defence), whole, p.defense, { ...CARDS.defense,
      rows: p.defense ? [[t('character.defense_skill'), whole(p.defense.base)]].concat(p.defense.list.map((x) => [pieceNameIn(cs, x), added(whole(x.n))])) : [] }, book)),
    physical: () => (c.physicalPct === null ? '' : fact(t('character.physical'), percent(c.physicalPct), CARDS.physical, book)),
    elemental: () => (c.elementalPct === null ? '' : fact(t('character.elemental'), percent(c.elementalPct), CARDS.elemental, book)),
  };
  return only.map((k) => all[k]()).join('');
}

function skillsHtml(cs, book) {
  const list = skillFacts(cs), plus = list.some((s) => s.parts.plus > 0);
  return list.map((s) => {
    /* the card (owner 2026-12-25: "I don't really understand what this is trying to tell me"): the total in its name, then only what a player acts on.
       An unlock says "train", because worn +skill never counts toward one (stat-parts.js) */
    const n = s.parts.plus, rows = n ? [[t('character.trained'), whole(s.level)], ...s.parts.items.map((x) => [pieceNameIn(cs, x), added(whole(x.n))])] : [];
    if (s.left !== null) rows.push([t('character.skill_need', { skill: s.name, level: whole(s.level + 1) }), whole(s.left)]);
    if (s.unlock) rows.push([t('character.skill_unlock', { level: whole(s.unlock.level) }), s.unlock.runeTier ? t('character.runes_' + s.unlock.runeTier) : s.unlock.name]);
    /* on a hunt: what being over or under the skill expected of this Level (with the +skill worn) does */
    if (s.worth) rows.push(s.worth.taken === undefined ? [t('character.skill_dealt'), signedShare(s.worth.dealt)] : [t('character.skill_taken'), signedShare(s.worth.taken)]);
    return '<div class="ic-skill' + (plus ? ' is-plus' : '') + '" data-ic-tip="' + book.add('skill:' + s.id, { name: s.name + ' ' + whole(s.level + n), sub: t('character.skill_kind'), rows })['data-ic-tip'] + '"><i data-skill="' + s.id + '" aria-hidden="true"></i><span>' + esc(s.name) + '</span><b>' + whole(s.level) + '</b>' + (plus ? '<em>' + (n ? added(whole(n)) : '') + '</em>' : '')
      + IK.bar('xp', s.frac, '') + '</div>';
  }).join('');
}

/* two worn pieces with the same Trait at the same numbers are one entry and its count: both printed the whole sentence (studio screens check, 2027-01-01) */
function oncePer(list) {
  const by = new Map();
  for (const x of list) { const k = [x.id, x.text, x.tone, !!x.off, x.name ? '' : x.from].join('|'), had = by.get(k); if (had) had.worn.push(x.from); else by.set(k, Object.assign({}, x, { worn: [x.from] })); }
  return [...by.values()];
}

function traitsHtml(cs, book, glyphs) {
  const list = oncePer(wornTraitLines(cs));
  if (!list.length) return IK.sec(t('character.sec_traits')) + '<p class="ic-mut">' + esc(t('character.no_traits')) + '</p>';
  return IK.sec(t('character.sec_traits')) + list.map((x, i) => {
    const tip = book.add('trait:' + i, { name: x.name || x.from, sub: x.name ? x.worn.join(', ') : '', tone: x.tone, lines: [x.text], rows: x.off ? [[t('details.signature'), t('details.signature_off')], [t('item.sig_limit'), t('item.sig_one')]] : [] })['data-ic-tip'];
    /* a Signature that does not work: its name and that it is off, its rule under the pointer; it read as one more effect (a player, 2026-12-29) */
    if (x.off) return '<div class="ic-trait is-off" data-ic-tip="' + tip + '"><span class="ik-sock v' + (i % 3) + gem(x.piece, x.item) + '"><span class="hw-ico">' + itemIconHtml(glyphs, x.piece || x.item) + '</span></span>'
      + '<span><b>' + esc(x.from) + '</b><span class="ic-trait-does">' + esc(t('character.signature_off')) + '</span></span></div>';
    return '<div class="ic-trait" data-ic-tip="' + tip + '"><span class="ik-sock v' + (i % 3) + gem(x.piece, x.item) + '"><span class="hw-ico">' + itemIconHtml(glyphs, x.piece || x.item) + '</span></span>'
      + '<span>' + '<b class="rr-trait-name" data-r="' + x.tone + '">' + esc(x.name || x.from) + (x.worn.length > 1 ? ' ×' + x.worn.length : '') + '</b>' + '<span class="ic-trait-does">' + lightWords(litNumbers(x.text), (id) => ' tabindex="0" data-ic-tip="' + book.add('kw:' + id, statusCard(id))['data-ic-tip'] + '"') + '</span></span></div>';
  }).join('');
}

/* with this many Traits or fewer the column has room under them for the next two */
const FEW_TRAITS = 3, TALENTS_SHOWN = 5;
/** What the hero's Talents add up to with the weapon in hand, largest first, as the Talents window counts them; '' with none. */
function talentsHtml(cs, book) {
  const tl = talentsOf(cs);
  if (!tl || !tl.hand) return '';
  const list = [...totalsOf(buildOf(tl, tl.hand)).values()].filter((x) => !forParty(x.key)).sort((a, b) => Math.abs(b.bp) - Math.abs(a.bp)).slice(0, TALENTS_SHOWN);
  return list.length ? IK.sec(t('roads.from_talents')) + list.map((x) => fact(fxName(x.key), signed(x.bp), sourcesCard(x), book, { key: 'talent:' + x.key, tone: goodOf(x.key, x.bp) > 0 ? 'gain' : 'loss' })).join('') : '';
}
/* the hero's own hunts so far */
function careerRows(cs) {
  const life = lifetime(cs), of = (label, n) => (n === null ? '' : IK.row(t(label), whole(n)));
  return (life.hunts ? of('character.hunts', life.hunts) : '') + (!life.huntMs ? '' : IK.row(t('character.hunting_time'), time(life.huntMs))) + of('character.rare_drops', life.rares) + of('sheet.deaths', life.deaths);
}

/* a best hour's card tells the grounds it was beaten on, best first */
const RECORDS = 8;
/** Bestiary (the Book's own count, blank until it is known) and this hero's best hour, as rows; '' with neither known. */
function huntingRows(ctx, book) {
  const cs = ctx.character, b = bestiaryOf(ctx, () => ctx.refresh('character')), best = records(cs), paid = best.filter((r) => r.balanceH > 0).sort((a, z) => z.balanceH - a.balanceH);
  const card = (list, say) => ({ rows: list.slice(0, RECORDS).map((r) => [r.name, say(r)]) }), xp = (r) => whole(r.xpH), money = (r) => whole(r.balanceH) + ' gp';
  return (best.length ? fact(t('character.best_xp'), xp(best[0]), { sub: '', ...card(best, xp) }, book) + (paid.length ? fact(t('character.best_profit'), money(paid[0]), { sub: '', ...card(paid, money) }, book) : '') : '')
    + (b ? fact(t('sheet.bestiary'), b.slain === null ? '' : whole(b.slain) + ' / ' + whole(b.total), CARDS.bestiary, book) : '');
}

/** The parts a small screen stands in a column of their own (iron.js fitIron): the combat skills, then what the XP bar counts. */
export function formOverview(pane, short) {
  const skills = pane.querySelector('.ic-skills'), xp = pane.querySelector('.ic-xp'), d = pane.querySelector('.ic-d');
  if ((skills.parentElement === d) === short) return;
  if (short) d.append(skills, xp); else { pane.querySelector('.ic-b').append(skills); pane.querySelector('.ic-a').append(xp); }
}

export function patchOverview(root, ctx, sc, book) {
  const cs = ctx.character, gap = '<div class="ic-gap"></div>', room = wornTraitLines(cs).length <= FEW_TRAITS, talents = room ? talentsHtml(cs, book) : '', hunting = careerRows(cs) + huntingRows(ctx, book);
  patchDoll(root, cs, ctx.glyphs);
  draw(root.querySelector('.ic-level'), levelHtml(cs));
  draw(root.querySelector('.ic-xp'), xpHtml(cs, book));
  draw(root.querySelector('.ic-hero-facts'), IK.sec(t('character.sec_hero')) + heroRows(cs, book, ['health', 'mana', 'stamina', 'il', 'role']) + gap + IK.sec(t('character.sec_combat'))
    + combatRows(cs, book, sc, ['damage', 'hit', 'crit', 'defense', 'physical', 'elemental']));
  draw(root.querySelector('.ic-skills'), IK.sec(t('character.sec_skills')) + skillsHtml(cs, book));
  draw(root.querySelector('.ic-c'), traitsHtml(cs, book, ctx.glyphs) + (talents && '<div class="ic-roomy">' + gap + talents + '</div>') + (hunting ? gap + IK.sec(t('character.sec_hunting')) + hunting : ''));
}
