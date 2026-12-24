// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/boss-iron.js — CALL OUT AND BOSS HALL IN THE NEW HUNTS WINDOW (?ui=iron; the owner-approved prototype, 2026-12-23,
// art/ui-concepts/2026-12-23/boss-fights).
//
// On a ground with a boss fight of its own, Preparation has two pages: Hunt, and the boss. The boss's page brings its own foot, so one Risk and one main press
// stand at a time. From the top: the boss's room (./boss-room.js), what the boss does at each health mark, then
//   Call Out    the fights in a row and their Stamina, or the wins still owed; what needs attention; what a win can drop
//   Boss Hall   the key, the day's loot and the chance of a piece; what needs attention; the pieces; the hall's measured advice
// It draws only what the two panels of today's window already know (boss-call-pane.js and boss-hall-pane.js readOf: the server's quote, gate and day) and sends
// their intents by their names, so the two interfaces play by one rule. ./boss-door.js loads it on the first ground that has a boss and keeps which page is up.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/bossfight.js';
import '../../data/text/late/depth.js';
import { rows, text, cls, prop, attr, element, markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { chance, gold, listWords, secondsWords, shortTime, timeLeft, whole, DASH } from '../../render/format.js';
import { t, hasText } from '../../render/player-text.js';
import { putIn } from '../../data/lang.js';
import { manyName } from '../../data/plurals.js';
import { IK } from '../../render/iron-kit.js';
import { BOSS_CALLS, BOSS_CALL_RULES, BOSS_CALL_WORDS, callFromGround } from '../../data/boss-calls.js';
import { BOSS_HALL_RULES, BOSS_HALL_WORDS, hallFromGround, hallBossOf } from '../../data/boss-halls.js';
import { BOSS_ROOMS, HALL_ADVICE } from '../../data/boss-rooms.js';
import { CALLED_GROUNDS, HALL_GROUNDS } from '../../data/hunt-grounds.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { MONSTERS, shownLevelOf } from '../../data/monsters.js';
import { spellOn } from '../../data/monster-spells.js';
import { hastenOf, isAttack } from '../../data/foe-attacks.js';
import { ABILITIES } from '../../data/abilities.js';
import { ITEMS } from '../../data/items.js';
import { CONSUMABLES } from '../../data/consumables.js';
import { landShares } from '../../data/gear-cuts.js';
import { RISKS, HOLDER } from '../../data/danger.js';
import { prizeChance, prizeSlices } from '../../core/drops.js';
import { prizeFitOf } from '../../core/prize-fit.js';
import { huntPlayOf } from '../../core/hunt/play-rows.js';
import { blessingsOf, equipmentOf } from '../../session/item-sections.js';
import { settingsOf, serverNowOf } from '../../session/hunt-sections.js';
import { hallStateOf } from '../../session/boss-quote.js';
import { itemIconHtml, itemName, monsterName } from '../widgets/bits.js';
import { isRareRow, statLines } from '../bag-model.js';
import { kindWords } from '../item-lore.js';
import { rowNeed } from '../gear-gate.js';
import { hallFood } from '../weak-food.js';
import { storeName } from '../bar-draft.js';
import { STANCE_IDS } from '../../session/danger-sections.js';
import { stanceName } from './company-pane.js';
import { stripSeats, staminaWords } from './hunt-strip.js';
import { faceHtml, patchFace } from './hunt-iron-face.js';
import { head, slotWord } from './hunt-loot.js';
import { lossRows, patchPenalty, penaltyHtml } from './hunt-facts.js';
import { hover, tipCard, tipLine, tipRow } from './depth-bits.js';
import { riskState } from './room-risk.js';
import { asksCall, lostWith, pickOf, readOf as readCall, underHim } from './boss-call-pane.js';
import { keyDropper, readOf as readHall, weakFoods } from './boss-hall-pane.js';
import { mountRoom, roomFit } from './boss-room.js';

export { actCall, callRefusal } from './boss-call-pane.js';
export { actHall, hallRefusal } from './boss-hall-pane.js';

const kills = (risk) => !!risk && RISKS[risk].breakOff === false;

/* ── THE FIGHT, from the game's own rows ── */
const FIGHTS = new Map();
/**
 * The boss fight ground `hunt` leads to: { kind: 'call' | 'hall', row (its BOSS_CALLS or BOSS_HALLS row), room (the hunt it is fought in), boss, adds (monster ids, one
 * each), name, said (as a sentence names him), level, waves [{ id, n, level }], spells [{ id, n, shape, element, cdMs }], at: { adds, rage } and rage, guard in percent,
 * haste: { id, times } | null, drops }, or null. A Level is the one every page shows for that creature. Pure.
 */
export function fightOn(hunt) {
  if (FIGHTS.has(hunt)) return FIGHTS.get(hunt);
  const call = callFromGround(hunt), hall = call ? null : hallFromGround(hunt), row = call || hall, ground = call ? CALLED_GROUNDS[call.hunt] : hall ? HALL_GROUNDS[hall.hunt] : null;
  const boss = call ? call.monster : hallBossOf(ground), m = boss ? (huntPlayOf(row.hunt).monsters || MONSTERS)[boss] : null;   // (the room's own row: his attacks with a Counter once they are on)
  if (!m || !BOSS_ROOMS[hunt]) return null;
  const adds = ground.pockets.flatMap((p) => p.adds || []).map((a) => a.monster), shown = (id) => shownLevelOf(MONSTERS[id]), p = m.phases;
  const fight = Object.freeze({ kind: call ? 'call' : 'hall', row, room: row.hunt, boss, adds, name: monsterName(boss), said: row.boss, level: shown(boss),
    waves: [...new Set(adds)].map((id) => ({ id, n: adds.filter((x) => x === id).length, level: shown(id) })),
    spells: (m.spells || []).map((id) => ({ id, ...spellOn(m, id) })), at: { adds: p.addsPm / 10, rage: p.enragePm / 10 },
    rage: Math.round(p.enrageAtkPm / 10 - 100), guard: p.guardPm ? Math.round(100 - p.guardPm / 10) : 0, haste: hastenOf(boss, p) ? { id: p.hasten.spell, times: 1000 / p.hasten.cdPm } : null, drops: m.drops || [] });
  FIGHTS.set(hunt, fight);
  return fight;
}
const spellOf = (F, id) => F.spells.find((s) => s.id === id);
/** A length with its seconds where it has any: "2m 30s". Pure. */
export const fightTime = (ms) => (ms % 60000 ? (ms >= 60000 ? shortTime(ms) + '\u00a0' : '') + secondsWords(Math.round((ms % 60000) / 1000)) : shortTime(ms));

/* ── TOOLTIPS: a place says its key, and the page's own table answers for it, so a repaint never binds twice ── */
const TIPS = new WeakMap(), WIRED = new WeakSet();
function tipsOn(det, more) {
  const all = TIPS.get(det) || {};
  TIPS.set(det, Object.assign(all, more));
  for (const el of det.querySelectorAll('[data-bf]')) {
    if (WIRED.has(el)) continue;
    WIRED.add(el);
    hover(el, () => { const say = all[el.getAttribute('data-bf')]; return say ? say() : ''; });
  }
}

/* ── THE PAGE'S SKELETON ── */
const plate = (side, inner) => '<button type="button" class="bf-side" data-hs-act="boss-side" data-side="' + side + '" aria-pressed="false">' + inner + '</button>';
const switchHtml = () => '<div class="bf-switch" role="group" aria-label="' + esc(t('bossfight.pages')) + '" hidden>' + plate('hunt', '<span>' + esc(t('bossfight.hunt')) + '</span>') + plate('boss', '<img alt="" width="32" height="28"><span></span>') + '</div>';
const figure = (k) => '<div class="bf-fig" data-bf="' + k + '" data-k="' + k + '" tabindex="0"><i class="bf-key" hidden></i><span class="bf-l"></span><b></b><small></small></div>';
const pageHtml = () => '<section class="bf-page" hidden><div class="bf-room" aria-hidden="true"><canvas></canvas></div><div class="bf-name"><h4></h4><span></span></div><div class="bf-marks"></div>'
  + '<div class="bf-figs">' + figure('a') + figure('b') + figure('c') + '</div>'
  + '<div class="bf-slide" hidden><button type="button" class="hh-tool" data-step="-1" aria-label="' + esc(t('bossfight.fewer')) + '">−</button><input type="range" min="1" max="1" step="1" value="1" data-hs-act="call-fights" aria-label="' + esc(BOSS_CALL_WORDS.series.pick) + '">'
  + '<button type="button" class="hh-tool" data-step="1" aria-label="' + esc(t('bossfight.more')) + '">+</button><button type="button" class="hh-tool" data-step="max">' + esc(t('bossfight.max')) + '</button></div>'
  + '<section class="bf-owed" hidden><div class="hl-sec"></div><ul class="bf-wins"></ul></section>'
  + '<section class="bf-needs" hidden>' + head(t('depth.needs')) + '<ul class="hi-lines"></ul></section><section class="bf-drops"></section><section class="bf-advice"></section></section>';
const riskPlate = (id) => '<button type="button" class="hh-tool hf-risk-go" data-hs-act="room-risk" data-risk="' + id + '" data-bf="risk-' + id + '" aria-pressed="false"><b>' + esc(stanceName(id)) + '</b><span>'
  + esc(kills(id) ? t('bossfight.short_bold') : t('bossfight.short_safe', { pct: RISKS[id].fallPm / 10 })) + '</span><span class="' + (kills(id) ? 'is-warn' : '') + '">' + esc(t(kills(id) ? 'depth.death_possible' : 'depth.no_deaths')) + '</span></button>';
const footHtml = () => '<section class="bf-foot" hidden><div class="hf-risk-head">' + IK.sec('', { attrs: { role: 'heading', 'aria-level': 4 } }) + '</div>'
  + penaltyHtml(true) + '<p class="hw-stance-note" role="status"></p><div class="hf-risks" role="group">' + STANCE_IDS.map(riskPlate).join('') + '</div>'
  + '<p class="bf-ask" role="status"></p><div class="bf-do"><button type="button" class="hw-primary is-on bf-go"></button><button type="button" class="hh-tool bf-no">' + esc(BOSS_CALL_WORDS.cancel) + '</button><div class="bf-cost"><b></b><span></span></div></div></section>';

/* Put in once, beside the page's own: the two plates under the tabs, the page last in Preparation, its foot in the foot. */
function mount(det) {
  if (det.querySelector('.bf-switch')) return;
  const doc = det.ownerDocument;
  det.insertBefore(element(doc, switchHtml()), det.querySelector('.hw-hd-page'));
  det.querySelector('[data-pane="prepare"]').appendChild(element(doc, pageHtml()));
  det.querySelector('.hw-hd-foot').appendChild(element(doc, footHtml()));
  stepsOn(det.querySelector('.bf-slide'));
}

/* THE SLIDER'S THREE BUTTONS: a press moves it one fight, a held one goes on (350 ms, then every 60). Each only moves the range beside it, whose own `input` is
   what the window hears, as for a drag or an arrow key. */
const HOLD_MS = 350, EACH_MS = 60;
function stepsOn(box) {
  const range = box.querySelector('input'), view = box.ownerDocument.defaultView;
  const go = (by) => {
    const at = by === 'max' ? Number(range.max) : Math.max(1, Math.min(Number(range.max), Number(range.value) + Number(by)));
    if (at === Number(range.value)) return;
    range.value = String(at);
    range.dispatchEvent(new view.Event('input', { bubbles: true }));
  };
  for (const b of box.querySelectorAll('[data-step]')) {
    const by = b.getAttribute('data-step');
    let held = 0;
    const stop = () => { view.clearTimeout(held); view.clearInterval(held); held = 0; };
    b.addEventListener('pointerdown', (ev) => {
      if (ev.button || b.disabled) return;
      go(by);
      if (by !== 'max') { stop(); held = view.setTimeout(() => { held = view.setInterval(() => (b.isConnected && !b.disabled ? go(by) : stop()), EACH_MS); }, HOLD_MS); }
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
    b.addEventListener('click', (ev) => { if (!ev.detail) go(by); });   // by key: a pointer's press has answered already
  }
}

/* ── WHAT THE BOSS DOES: one column a health mark ── */
const markHtml = (at, k, lines) => '<div class="bf-mark" data-bf="' + k + '" data-k="' + k + '" tabindex="0"><i class="bf-hp" style="--at:' + at / 100 + '"></i><span>' + esc(t('bossfight.hp', { pct: at })) + '</span>'
  + lines.map(([words, sub]) => '<b' + (sub ? ' class="is-sub"' : '') + '>' + esc(words) + '</b>').join('') + '</div>';
const waveName = (x) => (x.n > 1 ? x.n + ' ' + manyName(monsterName(x.id), x.n) : monsterName(x.id));
function marksHtml(F) {
  return markHtml(100, 'full', F.spells.map((s) => [s.n]))
    + markHtml(F.at.adds, 'adds', [...F.waves.map((x) => [waveName(x)]), [F.guard ? t('bossfight.shielded', { pct: F.guard }) : t('bossfight.attack_others'), true]])
    + markHtml(F.at.rage, 'rage', [[t('bossfight.enraged')], [t('bossfight.more_damage', { pct: F.rage }), true], ...(F.haste ? [[t('bossfight.twice', { spell: spellOf(F, F.haste.id).n }), true]] : [])]);
}
const every = (ms) => t('bossfight.every', { time: secondsWords(ms / 1000) });
const markTips = (F) => ({
  full: () => tipCard(t('bossfight.attacks'), F.name, F.spells.map((s) => tipRow(s.n, every(s.cdMs)) + (isAttack(s.id) ? '' : tipRow(t('bossfight.hits'), t('bossfight.shape_' + s.shape)) + tipRow(t('bossfight.damage'), t('monster.el_' + (s.element || 'physical'))))).join('')),
  adds: () => tipCard(t('bossfight.summon_at', { pct: F.at.adds }), F.name, F.waves.map((x) => tipRow(waveName(x), t('hunting.level', { level: x.level }))).join('')
    + tipLine(t('bossfight.adds_rule') + (F.guard ? ' ' + t('bossfight.shield_rule', { boss: F.said, pct: F.guard }) : ''))),
  rage: () => tipCard(t('bossfight.enraged_at', { pct: F.at.rage }), F.name, tipRow(t('bossfight.damage'), '+' + F.rage + '%') + (F.haste ? tipRow(spellOf(F, F.haste.id).n, every(spellOf(F, F.haste.id).cdMs / F.haste.times)) : '')),
});

/* ── THE THREE FIGURES ── */
function figures(det, list, tips) {
  [...det.querySelectorAll('.bf-fig')].forEach((el, i) => {
    const [label, value, under, tone] = list[i];
    text(el.querySelector('.bf-l'), label); text(el.querySelector('b'), value); text(el.querySelector('small'), under);
    attr(el, 'data-tone', tone || null);
  });
  tipsOn(det, tips);
}

/* ── NEEDS ATTENTION ── */
/* An own hero whose bar is set and has no food on: the server counts the same (hr_boss_call_quote `danger.no_food`). */
function noFood(cs) {
  const s = settingsOf(cs), on = s ? s.slots.filter((x) => !x.empty) : [];
  return on.length > 0 && !on.some((x) => x.enabled !== false && x.action.type === 'consume' && (CONSUMABLES[x.action.id] || {}).kind === 'food');
}
/** The lines, the ones that cost the fight first: [{ key, head, say, hot, act, slot, words }]. `v`: { F, seats, risk, q, weak (boss-hall-pane.js weakFoods) }. */
export function needsOf(v) {
  const { F, seats, risk, q } = v, out = [], own = seats.filter((s) => s.cs), named = (who, k) => who + ' · ' + t(k);
  const kit = (s) => ({ act: 'boss-loadout', slot: s.cs.slot, words: t('hunts.edit_loadouts') }), d = q && q.danger;
  if (F.kind === 'call' && d) {
    if (underHim(q, F.row)) { const low = seats.filter((s) => s.level === d.lowest); out.push({ key: 'under', head: t('bossfight.under'), hot: true, say: low.length === 1 ? t('bossfight.under_who', { name: low[0].name, level: d.lowest }) : t('bossfight.under_say', { level: d.lowest }) }); }
    const bare = d.noFood > 0 ? own.filter((s) => noFood(s.cs)).slice(0, d.noFood) : [], more = d.noFood - bare.length;
    for (const s of bare) out.push({ key: 'food:' + s.key, head: named(s.name, 'bossfight.no_food'), say: t('bossfight.no_food_say'), hot: true, ...kit(s) });
    if (more > 0) out.push({ key: 'food', head: t('bossfight.no_food'), say: t('bossfight.no_food_count', { count: more }), hot: true });
    if (!d.tank) out.push({ key: 'tank', head: t('bossfight.no_tank'), say: t('bossfight.no_tank_say') });
    if (!d.healer) out.push({ key: 'healer', head: t('bossfight.no_healer'), say: t('bossfight.no_healer_say') });
  }
  for (const x of v.weak || []) {
    const s = own.find((y) => y.cs === x.cs);
    if (s) out.push({ key: 'weak:' + s.key, head: named(s.name, 'bossfight.weak_food'), say: t('bossfight.weak_food_say', { food: storeName(x.weak.food), heal: whole(x.weak.heal), hp: whole(x.hpMax) }), hot: true, ...kit(s) });
  }
  if (kills(risk)) {
    const bare = own.filter((s) => { const b = blessingsOf(s.cs); return !!b && b.tiers.length > 0 && !(b.permille > 0); });
    if (bare.length) out.push({ key: 'bless', head: named(listWords(bare.map((s) => s.name), 4), 'bossfight.unblessed'), say: t('bossfight.unblessed_say'), hot: true, act: 'hunt-bless', words: t('hunts.f_blessings') });
  }
  return out.sort((a, b) => Number(!!b.hot) - Number(!!a.hot));
}
function patchNeeds(det, list) {
  const box = det.querySelector('.bf-needs');
  prop(box, 'hidden', !list.length);
  rows(box.querySelector('.hi-lines'), list, {
    key: (l) => l.key,
    build: () => element(det.ownerDocument, '<li class="hp-need"><b></b><span></span><button type="button" class="hh-tool hi-line-do" hidden></button></li>'),
    patch: (li, l) => {
      cls(li, 'is-short', !!l.hot);
      text(li.children[0], l.head); text(li.children[1], l.say); text(li.children[2], l.words || '');
      prop(li.children[2], 'hidden', !l.act); attr(li.children[2], 'data-hs-act', l.act || null); attr(li.children[2], 'data-slot', l.slot === undefined ? null : String(l.slot));
    },
  });
}

/* ── THE DROPS ── */
const STEP = Object.freeze({ mythic: 5, legendary: 4, epic: 3, rare: 2, uncommon: 1 });
/** What one win of the call can drop, what a player comes for first: [{ id, p, only, rare, cuts: [[id, share]] }]. `said`: the server's list ([{ item, ppm }]), else the rows'. Pure. */
export function callDrops(F, said) {
  const own = F.kind === 'call' ? BOSS_CALLS[F.row.id].callOnly : null, list = said && said.length ? said.map((d) => ({ id: d.item, p: d.ppm / 1000000 })) : F.drops.map((d) => ({ id: d.id, p: d.ch }));
  const rank = (d) => (d.only ? 100 : 0) + (STEP[(ITEMS[d.id] || {}).rarity] || 0) * 10 + (ITEMS[d.id] && ITEMS[d.id].slot ? 5 : 0) - d.p;
  return list.map((d) => { const cuts = landShares(d.id), row = F.drops.find((x) => x.id === d.id); return { ...d, only: d.id === own, rare: !!row && isRareRow(row), cuts: cuts.length > 1 ? cuts : [] }; }).sort((a, b) => rank(b) - rank(a));
}
/* under one in a hundred a chance reads "1 in 667", as on the Loot tab (hunt-loot.js oddsWords) */
const odds = (p) => (p >= 1 ? t('bossfight.every_win') : p > 0 && p < 0.01 ? t('hunts.odds_in', { n: whole(Math.round(1 / p)) }) : chance(p));
const kindOf = (id) => { const it = ITEMS[id]; return it && it.slot ? t('bossfight.gear', { slot: slotWord(it.slot), level: it.reqLv || 1 }) : kindWords(id); };
/* a drop's card: what it is, what it gives, its chance here, and what it asks of the hero on screen that they lack */
const itemTip = (cs, id, more) => tipCard(itemName(id), kindOf(id), (ITEMS[id] && ITEMS[id].slot ? statLines(id).map((l) => tipRow(l.label, l.text)).join('') : '') + more + (rowNeed(cs, id) ? tipLine(rowNeed(cs, id)) : ''));
const sock = (ctx, id) => '<span class="ik-sock">' + itemIconHtml(ctx.glyphs, id) + '</span>';
const dropHtml = (ctx, d) => '<li class="hl-item' + (d.rare ? ' is-rare' : '') + '" data-item="' + esc(d.id) + '" data-bf="item-' + esc(d.id) + '" tabindex="0">' + sock(ctx, d.id) + '<span><b>' + esc(itemName(d.id)) + '</b><small>' + esc(odds(d.p))
  + (d.only || d.cuts.length ? ' <i>' + esc(d.only ? t('bossfight.call_only') : t('bossfight.versions', { n: d.cuts.length })) + '</i>' : '') + '</small></span></li>';
const callTip = (cs, d, n) => itemTip(cs, d.id, tipRow(t('bossfight.per_win'), odds(d.p)) + d.cuts.map(([id, share]) => tipRow(itemName(id), odds(d.p * share / 1000))).join('')
  + (d.p < 1 && n > 1 ? tipRow(t('bossfight.in_wins', { n }), odds(1 - Math.pow(1 - d.p, n))) : ''));

/* the hall's pieces, weapons first: a few letters under each socket, the whole name in its tooltip */
const PRIZE_ORDER = Object.freeze(['dawn_warhammer', 'dawn_sword', 'dawn_hatchets', 'duskwood_bow', 'duskwood_crossbow', 'duskwood_staff', 'duskwood_wand', 'duskwood_codex', 'dawn_platebody', 'dawnhide_body', 'duskweave_body', 'dawn_helm', 'dawnhide_helmet', 'duskweave_helmet', 'banded_legguards', 'krells_tollgate']);
/** [{ id, p (one roll's share), first (the first win's, for this hero) }] in the page's order; a piece the order does not name stands last. Pure. */
export function prizesOf(F, hero) {
  const all = prizeSlices(F.drops, false), sure = prizeSlices(F.drops, true, hero ? prizeFitOf(F.drops, hero) : null), place = (id) => { const i = PRIZE_ORDER.indexOf(id); return i < 0 ? PRIZE_ORDER.length : i; };
  return all.map((d, i) => ({ id: d.id, p: d.ch, first: sure[i].ch })).sort((a, b) => place(a.id) - place(b.id));
}
const capOf = (id) => (hasText('bossfight.cap_' + id) ? t('bossfight.cap_' + id) : itemName(id));
const prizeHtml = (ctx, d) => '<li class="bf-prize" data-item="' + esc(d.id) + '" data-bf="item-' + esc(d.id) + '" tabindex="0">' + sock(ctx, d.id) + '<small>' + esc(capOf(d.id)) + '</small></li>';

/* ── CALL OUT ── */
function callSide(det, ctx, F, read, v) {
  const { call, sc, q, gate } = read, seats = v.seats, wins = (q && q.wins) || gate || null, page = det.querySelector('.bf-page');
  /* the wins still owed: this hero's own count, then each other seat the server names short; the rest have theirs */
  const have = (s) => { if (s.cs === ctx.character) return wins.have; const x = wins.short.find((y) => y.name === s.name); return x ? x.have : wins.need; };
  const owed = !!wins && (wins.have < wins.need || wins.short.length > 0), top = q ? Math.max(1, Math.min(q.maxFights, q.covers)) : 1;
  /* what shows is what is sent: a pick over what the Stamina now covers comes down with it */
  const n = Math.min(top, pickOf(sc, q));
  if (q) sc.fights = n;
  const each = q ? q.staminaMs : call.fight.staminaMs, need = q ? q.totals.staminaMs[n - 1] : null, fee = q ? q.totals.fee[n - 1] : 0, limit = shortTime(q ? q.limitMs : BOSS_CALL_RULES.limitMs);
  const known = seats.filter((s) => Number.isInteger(s.staminaMs)), low = known.reduce((a, s) => (!a || s.staminaMs < a.staminaMs ? s : a), null);
  prop(page.querySelector('.bf-figs'), 'hidden', owed); prop(page.querySelector('.bf-slide'), 'hidden', owed); prop(page.querySelector('.bf-owed'), 'hidden', !owed);
  if (owed) {
    markup(page.querySelector('.bf-owed > .hl-sec'), '<div class="ik-sec" role="heading" aria-level="4">' + esc(t('bossfight.wins', { boss: F.name })) + '</div><small>' + esc(t('bossfight.wins_from')) + '</small>');
    rows(page.querySelector('.bf-wins'), seats, {
      key: (s) => s.key,
      build: () => element(ctx.doc, '<li>' + faceHtml() + '<div><b></b><span></span></div><i class="bf-won"></i></li>'),
      patch: (li, s) => {
        const got = Math.min(have(s), wins.need), done = got >= wins.need;
        patchFace(li.querySelector('.hi-face'), ctx, s.cs, s.look);
        text(li.querySelector('b'), s.name);
        text(li.querySelector('div > span'), (done ? '✓ ' : '') + t('bossfight.of', { n: got, of: wins.need }));
        attr(li, 'data-tone', done ? 'ok' : null);
        li.querySelector('.bf-won').style.setProperty('--at', 100 * got / wins.need + '%');
      },
    });
  } else {
    figures(det, [[t('bossfight.fights'), String(n), q ? t('bossfight.up_to', { n: top }) : ''], [t('bossfight.stamina'), need === null ? DASH : fightTime(need), low ? t('bossfight.has', { name: low.name, time: staminaWords(low.staminaMs) }) : ''], [t('bossfight.limit'), limit, t('bossfight.each_fight')]], {
      a: () => tipCard(t('bossfight.fights'), t('bossfight.fights_sub'), (q ? tipRow(t('bossfight.most_now'), whole(q.covers)) : '') + tipRow(t('bossfight.ends_early'), t('bossfight.ends_stamina')) + tipRow('', t(kills(v.risk) ? 'bossfight.ends_dies' : 'bossfight.ends_falls'))),
      b: () => tipCard(t('bossfight.stamina'), t('bossfight.count', { count: n, n }), tipRow(t('bossfight.each_fight'), fightTime(each)) + known.map((s) => tipRow(s.name, staminaWords(s.staminaMs))).join('')),
      c: null,
    });
    const range = page.querySelector('.bf-slide input');
    attr(range, 'max', String(top));
    if (range.value !== String(n)) range.value = String(n);
    attr(range, 'aria-valuetext', t('bossfight.count', { count: n, n }));
    range.style.setProperty('--f', String(top > 1 ? (n - 1) / (top - 1) : 0));
    const off = !q || !read.open;
    prop(range, 'disabled', off);
    for (const b of page.querySelectorAll('[data-step]')) prop(b, 'disabled', off || (b.getAttribute('data-step') === '-1' ? n <= 1 : n >= top));
  }
  const list = callDrops(F, q && q.drops);
  markup(page.querySelector('.bf-drops'), head(t('bossfight.drops'), t('bossfight.no_pay')) + '<ul class="hl-grid">' + list.map((d) => dropHtml(ctx, d)).join('') + '</ul>');
  tipsOn(det, Object.fromEntries(list.map((d) => ['item-' + d.id, () => callTip(ctx.character, d, owed ? 1 : n)])));
  return { n, cost: [t('bossfight.count', { count: n, n }), need === null ? '' : t('bossfight.for_stamina', { time: fightTime(need) }) + (fee > 0 ? ' · ' + gold(fee) : '')], wins, owed };
}

/* why Call Out is off, beside it; '' while it can be pressed */
const WHY = Object.freeze({
  call_leader: () => t('bossfight.leader'), call_stamina: (q) => t('bossfight.need_stamina', { time: fightTime(q.staminaMs) }), insufficient_gold: (q) => t('bossfight.need_gold', { gold: gold(q.price) }),
  party_stamina: (q) => (q.who ? t('bossfight.need_stamina_who', { name: q.who, time: fightTime(q.staminaMs) }) : t('bossfight.need_stamina', { time: fightTime(q.staminaMs) })),
  party_gold: (q) => (q.who ? t('bossfight.need_gold_who', { name: q.who, gold: gold(q.price) }) : t('bossfight.need_gold', { gold: gold(q.price) })),
});
/* what holds any boss's door: a hunt, a job, another's lead */
const held = (v) => (v.yard ? [v.yard, v.job].filter(Boolean).join(' ') : v.now ? t('bossfight.in_town') : v.out ? t('bossfight.party_out') : v.job ? v.job : v.party && !v.party.isLeader ? t('bossfight.leader') : '');
const callWhy = (F, { q, sc }, v, side) => held(v) || (side.owed ? t('bossfight.need_wins', { n: side.wins.need, boss: F.name }) : !q ? (sc.asking ? t('controls.loading') : t('bossfight.not_now')) : q.available ? '' : Object.hasOwn(WHY, q.why) ? WHY[q.why](q) : t('bossfight.not_now'));

/* ── BOSS HALL ── */
function hallSide(det, ctx, F, read, v) {
  const { hall, keys, st, seatKey } = read, page = det.querySelector('.bf-page'), seats = v.seats, has = keys > 0 || !!seatKey, dropper = keyDropper(hall), key = itemName(hall.key), name = (HUNT_INDEX[hall.hunt] || {}).name || hall.Boss;
  for (const [k, on] of [['.bf-figs', true], ['.bf-slide', false], ['.bf-owed', false]]) prop(page.querySelector(k), 'hidden', !on);
  const of = st ? st.seats || 1 : 0, left = st ? (st.left === null ? Number(!st.taken) : st.left) : 0, now = serverNowOf(ctx.character), wait = st && st.nextAtMs !== null && Number.isFinite(now) && st.nextAtMs > now ? timeLeft(st.nextAtMs - now) : '';
  const any = chance(Math.round(prizeChance(F.drops) * 100) / 100), first = !!st && st.first, icon = page.querySelector('.bf-key');
  figures(det, [[key, whole(keys || (seatKey ? 1 : 0)), seatKey ? t('bossfight.key_held', { name: seatKey.name || BOSS_HALL_WORDS.someHero }) : has ? t('bossfight.key_uses') : dropper ? t('bossfight.key_from', { name: dropper.name }) : '', has ? '' : 'warn'],
    [t('bossfight.loot'), st ? t('bossfight.of', { n: left, of }) : DASH, !st ? '' : left > 0 ? t('bossfight.loot_today') : wait ? t('bossfight.loot_resets', { time: wait }) : '', st && !left ? 'warn' : ''], [t('bossfight.chance'), any, first ? t('bossfight.first') : t('bossfight.each_roll')]], {
    a: () => tipCard(key, t('bossfight.key_opens', { hall: name }), (dropper ? tipRow(t('depth.dropped_by'), dropper.name) : '') + tipRow(t('bossfight.key_used'), t('bossfight.key_used_say')) + tipLine(t('bossfight.key_any'))),
    b: () => tipCard(t('bossfight.loot'), t('bossfight.loot_sub'), seats.filter((s) => s.cs).map((s) => { const x = hallStateOf(s.cs, hall.id); return x ? tipRow(s.name, t(x.taken ? 'bossfight.loot_claimed' : 'bossfight.loot_ready')) : ''; }).join('') + tipLine(t('bossfight.loot_rule'))),
    c: () => tipCard(t('bossfight.chance'), F.name, tipRow(t('bossfight.each_roll'), any) + (first ? tipRow(t('bossfight.first_win'), t('bossfight.first_win_say')) : '') + tipRow(t('bossfight.xp_gold'), t('bossfight.every_win'))),
  });
  markup(icon, itemIconHtml(ctx.glyphs, hall.key));
  cls(icon, 'is-none', !has);
  const lead = seats.find((s) => s.cs === ctx.character), list = prizesOf(F, first ? { equipment: equipmentOf(ctx.character), level: lead ? lead.level : null } : null);
  markup(page.querySelector('.bf-drops'), head(t('bossfight.drops'), t('bossfight.a_day')) + '<ul class="bf-prizes">' + list.map((d) => prizeHtml(ctx, d)).join('') + '</ul>');
  tipsOn(det, Object.fromEntries(list.map((d) => ['item-' + d.id, () => itemTip(ctx.character, d.id, tipRow(t('bossfight.per_roll'), chance(d.p)) + (first ? tipRow(t('bossfight.first_win'), chance(d.first)) : ''))])));
  const a = HALL_ADVICE[hall.id], foods = [...new Set(seats.filter((s) => Number.isInteger(s.level)).map((s) => storeName(hallFood(hall, s.level))))];
  markup(page.querySelector('.bf-advice'), head(t('bossfight.strategy')) + (a ? IK.row(t('bossfight.eat'), t('bossfight.under_hp', { pct: a.eat })) + IK.row(ABILITIES.circle_of_renewal.n, t('bossfight.heroes_under', { count: a.circle.heroes, pct: a.circle.under }))
    + IK.row(ABILITIES.greater_mend.n, t('bossfight.heroes_under', { count: 1, pct: a.mend })) + (a.party ? IK.row(t('bossfight.party'), t('bossfight.party_say')) : '') : '')
    + (foods.length ? IK.row(t('bossfight.food'), listWords(foods)) : '') + IK.row(t('bossfight.limit'), shortTime(BOSS_HALL_RULES.limitMs)));
  return { cost: [t('bossfight.for_item', { item: key }), t('bossfight.win_or_lose')], has, key, name, none: !!st && left === 0 };
}

/* ── THE FOOT: the room's own Risk, what Bold costs, and one press ── */
const riskTip = (det, F, id) => {
  const r = RISKS[id], hp = (pm) => t('bossfight.hp', { pct: Math.floor(pm / 10) });
  return tipCard(stanceName(id), t('bossfight.risk_' + F.kind), tipLine(t('bossfight.about_' + id))
    + (kills(id) ? lossRows(det, true) : tipRow(t('depth.retreats_below'), hp(r.fallPm)) + tipRow(t('depth.tank_retreats'), hp(r.fallPm * HOLDER.linePm / 1000)) + tipRow(t('depth.death_risk'), t('depth.risk_none')))
    + tipLine(t('bossfight.apart', { boss: F.said })));
};
function askWords(F, side, bold, lost) {
  if (F.kind === 'call') return bold && lost ? t('bossfight.ask_lost_bold') : t(bold ? 'bossfight.ask_bold' : 'bossfight.ask_lost', { boss: F.said });
  return [t('bossfight.ask_hall', { hall: side.name, item: side.key }), side.none ? t('bossfight.ask_no_loot') : '', bold ? t('bossfight.ask_dies') : ''].filter(Boolean).join(' ');
}
function patchFoot(det, ctx, F, read, v, side) {
  const foot = det.querySelector('.bf-foot'), sc = read.sc, bold = kills(v.risk), hall = F.kind === 'hall', r = riskState(ctx, { room: F.room, sc, party: v.party, off: v.pending });
  attr(foot, 'data-kind', F.kind);
  text(foot.querySelector('.ik-sec'), t('bossfight.risk_' + F.kind));
  attr(foot.querySelector('.hf-risks'), 'aria-label', t('bossfight.risk_' + F.kind));
  for (const b of foot.querySelectorAll('[data-risk]')) { attr(b, 'aria-pressed', String(v.risk === b.getAttribute('data-risk'))); prop(b, 'disabled', r.off); }
  text(foot.querySelector('.hw-stance-note'), r.said);
  patchPenalty(det, foot.querySelector('.hf-pen'), bold);
  tipsOn(det, Object.fromEntries(STANCE_IDS.map((id) => ['risk-' + id, () => riskTip(det, F, id)])));
  const why = hall ? held(v) || (side.has ? '' : t('bossfight.need_item', { item: side.key })) : callWhy(F, read, v, side), asking = !!sc.warned && read.open && !why, lost = !hall && lostWith(read.q, F.row);
  const go = foot.querySelector('.bf-go'), no = foot.querySelector('.bf-no'), cost = foot.querySelector('.bf-cost');
  text(foot.querySelector('.bf-ask'), asking ? askWords(F, side, bold, lost) : '');
  cls(foot, 'is-asking', asking);
  text(go, hall ? putIn(BOSS_HALL_WORDS.press, { hall: side.name }) : putIn(BOSS_CALL_WORDS.press, { boss: F.said }));
  attr(go, 'data-hs-act', hall ? (asking ? 'hall-go' : 'hall-warn') : asking ? 'call-go' : asksCall(ctx, sc) ? 'call-warn' : 'call-now');
  prop(go, 'disabled', !!why || !read.open);
  attr(no, 'data-hs-act', hall ? 'hall-no' : 'call-no');
  prop(no, 'hidden', !asking); prop(cost, 'hidden', asking);
  cls(cost, 'is-why', !!why);
  text(cost.firstElementChild, why || side.cost[0]); text(cost.lastElementChild, why ? '' : side.cost[1]);
}

/* ── THE PAGE ── */
/* the room's height by the page's own: a short window keeps its rows, a tall one gives the picture more */
const ROOM_HIGH = Object.freeze([[620, 116], [760, 144], [1000, 192], [Infinity, 224]]);
const tankFirst = (seats) => { const holds = (s) => { const set = s.cs ? settingsOf(s.cs) : null, r = HUNT_ROLES[set ? set.role : (s.look || {}).role]; return !!r && !!r.tank; }; return [...seats].sort((a, b) => Number(holds(b)) - Number(holds(a))); };
function patchRoom(det, ctx, F, hunt, seats) {
  const box = det.querySelector('.bf-room'), wide = box.clientWidth;
  if (!wide) return;
  const high = (ROOM_HIGH.find(([under]) => det.clientHeight < under) || ROOM_HIGH[0])[1];
  mountRoom(box.firstElementChild, { ground: hunt, size: roomFit(wide, high), boss: F.boss, adds: F.adds, heroes: tankFirst(seats).map((s) => ({ cs: s.cs, look: s.look })), still: ctx.reducedMotion() });
}

/**
 * Write the boss's half of Preparation for ground `v.hunt`. `v`: { hunt, party, now, pending, other, tab, side ('hunt' | 'boss'), out (the leader's party still on a
 * hunt), job (what a job in the party holds it with, or ''), yard (the same of the hero's own training) }. The page's own rows stand under `is-boss` (boss-iron.css), so it is said on the page `det` itself.
 */
export function patchBossPage(det, ctx, v) {
  const F = fightOn(v.hunt), here = v.tab === 'prepare';
  mount(det);
  const plates = det.querySelector('.bf-switch'), page = det.querySelector('.bf-page'), foot = det.querySelector('.bf-foot'), on = here && !!F && v.side === 'boss';
  prop(plates, 'hidden', !here || !F); prop(page, 'hidden', !on); prop(foot, 'hidden', !on);
  if (det.classList.contains('is-boss') !== on) { cls(det, 'is-boss', on); det.querySelector('.hw-hd-page').scrollTop = 0; }
  if (!here || !F) return;
  for (const b of plates.children) attr(b, 'aria-pressed', String((b.getAttribute('data-side') === 'boss') === on));
  const face = plates.querySelector('img'), src = 'assets/icons-bundle/pixel/heads/' + (F.kind === 'call' ? F.row.of : F.boss) + '.png';
  if (face.getAttribute('src') !== src) face.setAttribute('src', src);
  text(plates.lastElementChild.lastElementChild, F.kind === 'call' ? t('bossfight.call') : BOSS_HALL_WORDS.heading);
  /* the server's quote is asked for as Preparation opens, so the boss's page has its numbers when its plate is pressed */
  const read = F.kind === 'call' ? readCall(ctx, { ...v, shown: true }) : readHall(ctx, v, F.row);
  if (!on) return;
  const seats = stripSeats(ctx.character, typeof ctx.peers === 'function' ? ctx.peers() : []).filter((s) => s.name), all = { ...v, seats, risk: riskState(ctx, { room: F.room, sc: read.sc, party: v.party }).risk };
  text(page.querySelector('.bf-name > h4'), F.name);
  text(page.querySelector('.bf-name > span'), t('bossfight.level', { level: F.level }));
  markup(page.querySelector('.bf-marks'), marksHtml(F));
  tipsOn(det, markTips(F));
  prop(page.querySelector('.bf-key'), 'hidden', F.kind !== 'hall');
  prop(page.querySelector('.bf-advice'), 'hidden', F.kind !== 'hall');
  attr(page, 'aria-label', F.name);
  const side = (F.kind === 'call' ? callSide : hallSide)(det, ctx, F, read, all);
  patchNeeds(det, needsOf({ F, seats, risk: all.risk, q: 'q' in read ? read.q : null, weak: F.kind === 'hall' && F.row.storeFloor && !v.other ? weakFoods(ctx.character, ctx, v, F.row) : [] }));
  patchFoot(det, ctx, F, read, all, side);
  patchRoom(det, ctx, F, v.hunt, seats);
}
