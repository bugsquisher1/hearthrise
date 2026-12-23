// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-side.js — THE NEW TALENTS WINDOW'S SIDE PANEL (?ui=iron): the picked talent in full, and what the build gives.
//
//   Talent           the picked one: a choice's three cards, a passive, a Vow, or its ability with the numbers a cast lands; what learning it
//                    changes; the one press that spends the point; what the recommended path takes next
//   Active Bonuses   what the learned talents add up to, ability by ability
//   sideHtml(ctx, sc, v, book)   fitSide(host) keeps the recommended list to the room left under the press
// Everything is one reading (iron-facts.js): a sentence is the rule's own (render/talent-lines.js), a number the server's sheet.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES } from '../../../data/abilities.js';
import { NODE_INDEX, TALENT_NODES, TALENT_RULES } from '../../../data/talents.js';
import { RISKS } from '../../../data/danger.js';
import { NEAR_FALL_PM } from '../../../core/hunt/talent-rows.js';
import { borrowBand } from '../../../core/talents.js';
import { IK } from '../../../render/iron-kit.js';
import { MINUS, whole, secondsWords } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import { dec, joinWords } from '../../../data/lang.js';
import { addedUp, firstLevel, pct, talentLines, usesLow, fullRanks } from '../../../render/talent-lines.js';
import { fact } from '../character/iron-parts.js';
import { abilityIcon, pieceUrl, talentIcon } from './iron-art.js';
import { abilityLine } from './iron-map.js';
import { abilityRows, borrowedCount, branchOf, canLearn, canUse, countryName, crossingNodes, idleEach, idleOf, inReach, isBranch, isPick, leadsTo, nameOf, needName, nextSlotAt,
  nextGain, optionOf, optionsOf, own, pathPick, pays, rankBonus, rankOf, toneOf, upcoming, weaponsOf, whenOf, VOW_LEVEL } from './iron-facts.js';

/** The Level the preview shows: every talent at its full size. */
const FULL = TALENT_RULES.pointLevels[TALENT_RULES.pointLevels.length - 1];
const RISK_NAMES = Object.freeze([['careful', t('hunts.stance_careful')], ['steady', t('hunts.stance_steady')], ['bold', t('hunts.stance_bold')]]);

/* a sentence with its numbers lit */
const lit = (line) => line.split(/((?:[+\u2212])?\d+(?:[.,]\d+)*%?)/).map((part, i) => (i % 2 ? '<b>' + part + '</b>' : esc(part))).join('');
const says = (lines, c = '') => lines.map((l) => '<p class="itl-fx' + c + '">' + lit(l) + '</p>').join('');
const gap = () => '<div class="itl-gap"></div>';

const head = (v, id, icon, name, kind, state, small) => '<div class="itl-head"><span class="ik-sock v0' + (own(v.nodes, id) ? ' is-eq' : '') + '"><img class="itl-art' + (small ? ' is-small' : '') + '" src="' + (icon || '') + '" alt=""></span><div><h3>' + esc(name) + '</h3>'
  + '<p class="itl-kind"><span>' + esc(kind) + '</span>' + (state ? '<b class="is-' + toneOf(v, id) + '">' + esc(state) + '</b>' : '') + '</p></div></div>';

/* the effect at this Level, or with every talent at its full size */
function levels(v, sc, book, vow) {
  const now = vow ? Math.max(VOW_LEVEL, v.level) : v.level;
  const one = (far, label, tip) => '<button type="button" class="itl-level' + (!!sc.far === far ? ' is-on' : '') + '" data-hs-act="itl-far" data-far="' + far + '" aria-pressed="' + (!!sc.far === far) + '" data-ic-tip="' + book.add('far|' + far, { name: label, lines: [tip] })['data-ic-tip'] + '">' + esc(label) + '</button>';
  return '<div class="itl-levels">' + one(false, t('roads.current', { level: now }), now > v.level ? t('roads.current_vow_tip', { level: now }) : t('roads.current_tip')) + one(true, t('roads.preview', { level: FULL }), t('roads.preview_tip', { level: FULL })) + '</div>';
}
const levelShown = (v, sc, vow) => (sc.far ? FULL : vow ? Math.max(VOW_LEVEL, v.level) : v.level);

/* what a talent says at the Level shown: its benefit, or the Level it starts at, then what it costs */
function effect(n, o, L) {
  const l = talentLines(n, o, L), from = firstLevel(n, o);
  return from > L ? '<p class="itl-fx is-late">' + esc(t('roads.no_benefit', { level: from })) + '</p>' + says(l.cost, ' is-cost') : says(l.gain) + says(l.cost, ' is-cost');
}
const lowRow = (book, list) => (!list.some(([n, o]) => usesLow(n, o)) ? '' : fact(t('roads.low'), t('roads.low_by'), { sub: '', lines: [t('roads.low_tip', { p: pct(NEAR_FALL_PM) })],
  rows: RISK_NAMES.map(([id, name]) => [name, t('roads.below', { p: pct(RISKS[id].fallPm + NEAR_FALL_PM) })]) }, book));

// ── A TALENT'S OWN PANEL ────────────────────────────────────────────────
/** The option the panel stands on at a choice: the hero's, the plan's, the one pressed, else the path's. */
export function pickedAt(v, sc, n) {
  if (!isPick(n)) return null;
  const held = v.nodes[n.id] || (v.plan && v.plan[n.id]);
  if (typeof v.nodes[n.id] === 'string') return held;
  if (sc.pick && optionOf(n, sc.pick)) return sc.pick;
  return typeof held === 'string' ? held : pathPick(n) || optionsOf(n)[0].id;
}

/* an ability no more than borrowed at full strength says so: the price is part of the choice */
const bandOf = (n, o) => { const e = o.effects.find((x) => x.kind === 'borrow'); return e ? borrowBand(e.move, n.kind === 'crossing' ? 'havora' : 'border') : undefined; };

function choicePanel(ctx, sc, v, book, n) {
  const held = typeof v.nodes[n.id] === 'string' ? v.nodes[n.id] : null, picked = pickedAt(v, sc, n), o = optionOf(n, picked), L = levelShown(v, sc), nm = n.move ? ABILITIES[n.move].n : null, branch = branchOf(n.id), path = pathPick(n);
  const kind = held ? (nm ? t('roads.move_talent', { move: nm }) : nameOf(n)) : nm && branch ? t('roads.move_choose', { move: nm }) : t('roads.choose');
  const list = n.kind === 'crossing' ? optionsOf(n).filter((x) => { const b = bandOf(n, x); return !!b; }) : optionsOf(n);
  let html = head(v, n.id, held || !nm ? talentIcon(ctx.doc, n, o) : abilityIcon(n.move), held ? nameOf(n, held) : nm && !branch ? t('roads.move_talent', { move: nm }) : nameOf(n), kind, whenOf(v, n.id)) + levels(v, sc, book);
  for (const x of list) {
    const on = x.id === picked, from = firstLevel(n, x), best = !held && x.id === path, band = bandOf(n, x), name = band === undefined ? x.n : nameOf(n, x.id);
    const mark = band === null ? t('roads.not_offered') : band && band.penaltyPm ? t('roads.power') + ' ' + MINUS + pct(band.penaltyPm) : best ? (pays(v, n, x) ? t('roads.recommended') : t('roads.recommended_from', { level: from })) : '';
    html += '<button type="button" class="ik-panel itl-option' + (on ? ' is-sel' : '') + (held && !on ? ' is-dim' : '') + '" data-hs-act="itl-option" data-pick="' + esc(x.id) + '" aria-pressed="' + on + '"' + (held ? ' disabled' : '') + '><span class="itl-option-head"><img src="' + (talentIcon(ctx.doc, n, x, true) || '') + '" alt=""><b>' + esc(name) + '</b><em'
      + (best && pays(v, n, x) ? ' class="is-best"' : '') + '>' + esc(mark) + '</em></span>' + effect(n, x, L) + '</button>';
  }
  return html + lowRow(book, list.map((x) => [n, x]));
}

function passivePanel(ctx, sc, v, book, n) {
  return head(v, n.id, talentIcon(ctx.doc, n, null, true), n.n, t('roads.move_passive', { move: ABILITIES[n.move].n }), whenOf(v, n.id), true) + levels(v, sc, book) + '<div class="ik-panel itl-option is-still">' + effect(n, null, levelShown(v, sc)) + '</div>' + lowRow(book, [[n, null]]);
}

function slotRows(v, book) {
  const slot = nextSlotAt(v), tip = { sub: t('roads.slots_used', { held: v.vows.held, open: v.vows.open }), name: t('roads.vow_slots'), lines: [t('roads.vow_tip', { list: joinWords(TALENT_RULES.vowSlots.map(whole)) })] };
  return IK.sec(t('roads.vow_slots')) + fact(t('roads.used'), v.vows.held + '/' + v.vows.open, tip, book, { key: 'slots' }) + (slot ? fact(t('roads.next_slot'), t('roads.level', { level: slot }), tip, book, { key: 'slots2' }) : '');
}
function vowPanel(ctx, sc, v, book, n) {
  const l = talentLines(n, null, levelShown(v, sc, true)), far = sc.far ? ' is-far' : '';
  return head(v, n.id, talentIcon(ctx.doc, n), n.n, n.countries ? t('roads.two_countries', { a: countryName(n.countries[0]), b: countryName(n.countries[1]) }) : t('roads.vow'), whenOf(v, n.id)) + levels(v, sc, book, true)
    + IK.sec(t('roads.benefit')) + says(l.gain, far) + gap() + IK.sec(t('roads.drawback')) + says(l.cost, ' is-cost' + far) + lowRow(book, [[n, null]]) + gap() + slotRows(v, book);
}

function idleRows(v, book) {
  const idle = idleOf(v), p = dec(Math.round(idleEach() * 100) / 100) + '%', card = { lines: [t('roads.idle_tip', { p })] }, off = (x) => dec(Math.round(x * 10) / 10) + '%';
  if (!idle.any) return '';
  return IK.sec(t('roads.idle')) + fact(t('roads.unspent'), whole(idle.left), card, book) + (idle.wasted ? fact(t('roads.ranks_idle'), whole(idle.wasted), card, book) : '')
    + fact(t('roads.damage'), MINUS + off(idle.damage), card, book, { tone: 'loss', key: 'idle-damage' }) + fact(t('roads.damage_taken'), '+' + off(idle.taken), card, book, { tone: 'loss' });
}

function abilityPanel(sc, v, book, n) {
  const m = n.move, nm = ABILITIES[m].n, rank = rankOf(v.nodes, m), use = canUse(v, m), stop = n.id.slice(m.length + 1), one = rankBonus(m, 1), full = one && fullRanks();
  let html = head(v, m + '.r1', abilityIcon(m), nm, rank ? t('roads.rank_n', { n: rank }) : t('roads.ability'), rank ? t('roads.learned') : whenOf(v, n.id)) + says([abilityLine(v, m)]) + gap();
  html += abilityRows(v, m).map(([, l, x]) => IK.row(l, x)).join('');
  if (!use && v.disc) html += IK.row(t('roads.requires'), weaponsOf(m), { tone: 'loss' });
  else if (v.bar && !v.bar.has(m)) html += IK.row(t('roads.on_bar'), t('roads.not_equipped'), { tone: 'loss' });
  html += gap();
  if (one) {
    const a = rankBonus(m, use ? rank : 0), next = use ? nextGain(m, rank) : rank + 1, b = rankBonus(m, use ? next : 0);
    html += IK.sec(t('roads.rank_bonus')) + '<div class="itl-ranks"><span></span><small>' + esc(t('roads.rank_n', { n: rank })) + '</small><i></i><small>' + esc(t('roads.rank_n', { n: next })) + '</small><span>' + esc(a.label) + '</span><b>' + esc(a.value) + '</b><i>\u203a</i><b class="is-next">' + esc(b.value) + '</b></div>';
  } else html += IK.sec(t('roads.ranks_head'));
  html += IK.row(t('roads.leads_to'), leadsTo(v, m, stop)) + fact(t('roads.max_rank'), t('roads.none'), { name: t('roads.ranks_head'), sub: t('roads.no_max'), lines: [one && full ? t('roads.ranks_tip_bonus', { move: nm, n: full.full, count: full.every }) : t('roads.ranks_tip', { move: nm })] }, book);
  const idle = idleRows(v, book);
  return html + (idle ? gap() + idle : '');
}

// ── THE HAVORA CROSSING ─────────────────────────────────────────────────
function crossingPanel(ctx, v, book) {
  const held = borrowedCount(v.nodes), nodes = v.disc ? crossingNodes(v.disc) : [];
  let html = '<div class="itl-head"><span class="ik-sock v0' + (held ? ' is-eq' : '') + '"><img class="itl-art" src="' + (pieceUrl(ctx.doc, 'sign') || '') + '" alt=""></span><div><h3>' + esc(t('roads.crossing')) + '</h3><p class="itl-kind"><span>' + esc(t('roads.crossing_sub')) + '</span></p></div></div>'
    + IK.row(t('roads.borrowed_label'), whole(held) + '/' + whole(TALENT_RULES.maxBorrowed)) + IK.row(t('roads.cost'), t('roads.each_point')) + gap();
  const pairs = [...new Set(nodes.filter((n) => n.countries).map((n) => n.countries.join('+')))];
  const press = (n) => '<button type="button" class="itl-way is-' + toneOf(v, n.id) + '" data-hs-act="itl-pick" data-node="' + n.id + '"><span>' + esc(typeof v.nodes[n.id] === 'string' ? nameOf(n, v.nodes[n.id]) : nameOf(n)) + '</span><b>' + esc(whenOf(v, n.id)) + '</b></button>';
  html += nodes.filter((n) => n.kind === 'crossing').map(press).join('');
  for (const p of pairs) html += IK.sec(t('roads.two_countries', { a: countryName(p.split('+')[0]), b: countryName(p.split('+')[1]) })) + nodes.filter((n) => n.countries && n.countries.join('+') === p).map(press).join('');
  return html;
}

// ── WHAT THE PRESS DOES ─────────────────────────────────────────────────
/** Why the talent can't be learned now, or '' when it can. */
function whyNot(v, n) {
  if (n.kind === 'vow' && !v.vows.open) return t('roads.requires_what', { what: t('roads.level', { level: VOW_LEVEL }) });
  if (n.kind === 'vow' && v.vows.held >= v.vows.open) return t('roads.no_slots');
  if (!inReach(v, n.id)) return t('roads.requires_what', { what: needName(n.id) });
  if (v.left <= 0) return t('roads.no_points');
  return whenOf(v, n.id);
}
function action(sc, v, n, pick) {
  const held = own(v.nodes, n.id) && n.kind !== 'open', offered = !pick || bandOf(n, optionOf(n, pick)) !== null;
  if (held) return gap();
  if (v.plan) {
    const on = v.planned.has(n.id);
    return '<div class="itl-act"><p class="itl-why">' + esc(sc.planWhy || t(on ? 'roads.planned_not' : 'roads.not_planned')) + '</p>' + IK.btn(t(on ? 'roads.remove_plan' : 'roads.add_plan'), { act: 'itl-plan', primary: !on, off: !on && !offered, attrs: { 'data-node': n.id, 'data-pick': pick || false } }) + '</div>';
  }
  const can = canLearn(v, n.id) && offered && !sc.pending;
  return '<div class="itl-act"><p class="itl-why">' + (canLearn(v, n.id) && offered ? esc(t('roads.cost')) + ' <b>' + esc(t('roads.one_point')) + '</b>' : esc(offered ? whyNot(v, n) : t('roads.not_offered'))) + '</p>'
    + IK.btn(t(n.kind === 'vow' ? 'roads.take_vow' : ['rank', 'open'].includes(n.kind) ? 'roads.rank_up' : 'roads.learn'), { act: 'itl-take', primary: can, off: !can, attrs: { 'data-node': n.id, 'data-pick': pick || false } }) + '</div>';
}
/* what changes the moment the point is spent, read from the same numbers the ability shows */
function afterLearning(v, sc, n, pick) {
  if (!n.move || sc.far || own(v.nodes, n.id) || !inReach(v, n.id) || !(isBranch(n) || n.kind === 'waystone')) return '';
  const a = abilityRows(v, n.move), b = abilityRows(v, n.move, { ...v.nodes, [n.id]: pick || true }), moved = a.filter((r) => { const x = b.find(([k]) => k === r[0]); return x && x[2] !== r[2]; });
  return '<p class="itl-after"><em>' + esc(t('roads.after')) + '</em>' + (moved.length ? moved.map((r) => '<span>' + esc(r[1]) + ' <b>' + esc(r[2]) + '</b> <i>\u203a</i> <b class="is-next">' + esc(b.find(([k]) => k === r[0])[2]) + '</b></span>').join('') : '<span>' + esc(a.map((r) => r[1]).join(', ')) + ' <b>' + esc(t('roads.unchanged')) + '</b></span>') + '</p>';
}

/** The path's next steps, each a press that shows it. */
function unlocks(v) {
  const list = v.disc ? upcoming(v, 5) : [];
  if (!list.length) return '';
  return '<div class="itl-next">' + IK.sec(t('roads.upcoming')) + list.map((u) => {
    const n = NODE_INDEX[u.id], open = n.kind === 'open';
    return '<button type="button" class="itl-way" data-hs-act="itl-goto" data-node="' + u.id + '"><span>' + esc(nameOf(n, u.pick)) + '</span><b' + (!open && u.level <= v.level ? ' class="is-now"' : '') + '>' + esc(open ? t('roads.per_level') : u.level <= v.level ? t('roads.available') : t('roads.level', { level: u.level })) + '</b></button>';
  }).join('') + '</div>';
}

// ── ACTIVE BONUSES ──────────────────────────────────────────────────────
/* the talents that only move an ability's own numbers add up in rows; any other is said by its own sentence */
const PLAIN = new Set(['kind', 'move', 'outPm', 'cdMs', 'cdPm', 'mana', 'manaPm']);
function bonusesHtml(ctx, v, book) {
  const learned = TALENT_NODES.filter((n) => own(v.nodes, n.id)), moves = [...new Set(learned.map((n) => n.move).filter(Boolean))], idle = idleRows(v, book);
  const optOf = (n) => (typeof v.nodes[n.id] === 'string' ? optionOf(n, v.nodes[n.id]) : null), does = (n) => ((optOf(n) || n).effects || []), plain = (n) => does(n).length > 0 && does(n).every((e) => e.kind === 'mod' && e.move === n.move && Object.keys(e).every((k) => PLAIN.has(k)));
  const named = (n) => '<div class="itl-gives"><b>' + esc(nameOf(n, v.nodes[n.id])) + '</b>' + effect(n, optOf(n), Math.max(v.level, n.kind === 'vow' ? VOW_LEVEL : 1)) + '</div>';
  const signed = (x, s) => (x < 0 ? MINUS : '+') + s;
  let html = idle ? idle + gap() : '';
  if (!learned.length) return html + '<p class="itl-none">' + esc(t('roads.no_learned')) + '</p>';
  for (const m of moves) {
    const mine = learned.filter((n) => n.move === m), sums = mine.filter(plain), a = ABILITIES[m], rank = rankOf(v.nodes, m), give = canUse(v, m) ? rankBonus(m, rank) : null;
    html += IK.sec(a.n) + IK.row(t('roads.rank_n', { n: rank }), give ? give.label + ' ' + give.value : t('roads.learned'));
    if (sums.length) {
      const { row: r, outPm: out } = addedUp(m, sums.map((n) => [n, optOf(n)]), v.level);
      if (Math.round(out)) html += IK.row(t(Number.isInteger(a.shieldPm) ? 'roads.shield' : Number.isInteger(a.hitPm) ? 'roads.damage' : 'roads.healing'), signed(out, pct(Math.abs(out))));
      if (r.cdMs !== a.cdMs) html += IK.row(t('roads.cooldown'), signed(r.cdMs - a.cdMs, secondsWords(Math.round(Math.abs(r.cdMs - a.cdMs) / 100) / 10)));
      if (r.mana !== a.mana) html += IK.row(t('roads.mana_cost'), signed(r.mana - a.mana, whole(Math.abs(r.mana - a.mana))));
    }
    html += mine.filter((n) => !plain(n) && does(n).length).map(named).join('') + gap();
  }
  const rest = learned.filter((n) => !n.move && does(n).length);
  for (const [title, list] of [[t('roads.vows'), rest.filter((n) => n.kind === 'vow')], [t('roads.crossing'), rest.filter((n) => n.kind !== 'vow')]]) if (list.length) html += IK.sec(title) + list.map(named).join('') + gap();
  return html;
}

/** The panel. */
export function sideHtml(ctx, sc, v, book) {
  const tabs = IK.tabs([['talent', t('roads.tab_talent')], ['bonuses', t('roads.tab_bonuses')]].map(([id, label]) => IK.tab(label, { act: 'itl-side', on: sc.side === id, attrs: { 'data-side': id } })).join(''));
  if (sc.side === 'bonuses') return tabs + '<div class="itl-body">' + bonusesHtml(ctx, v, book) + '</div>';
  if (sc.sel === 'havora') return tabs + '<div class="itl-body">' + crossingPanel(ctx, v, book) + '</div>';
  const n = NODE_INDEX[sc.sel], pick = pickedAt(v, sc, n);
  const body = isPick(n) ? choicePanel(ctx, sc, v, book, n) : n.kind === 'waystone' ? passivePanel(ctx, sc, v, book, n) : n.kind === 'vow' ? vowPanel(ctx, sc, v, book, n) : abilityPanel(sc, v, book, n);
  return tabs + '<div class="itl-body' + (isPick(n) ? ' is-choice' : '') + (sc.far ? ' is-far' : '') + '">' + body + afterLearning(v, sc, n, pick) + '</div>' + action(sc, v, n, pick) + (isPick(n) && !own(v.nodes, n.id) ? '' : unlocks(v));
}

/** The recommended list shows whole rows only: what the room under the press holds. */
export function fitSide(host) {
  const list = host.querySelector('.itl-next');
  if (!list) return;
  const all = [...list.children];
  for (const e of all) e.hidden = false;
  const floor = host.getBoundingClientRect().bottom + 1;
  for (let i = all.length - 1; i > 0 && all[i].getBoundingClientRect().bottom > floor; i--) all[i].hidden = true;
  if (all.length < 2 || all[1].hidden) all[0].hidden = true;
}
