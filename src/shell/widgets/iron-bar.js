// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-bar.js — THE ACTION BAR UNDER ?ui=iron (the approved Hunting HUD, owner 2026-12-21; its inside is version A, "Refined",
// owner 2026-12-22), drawn over the same twenty slots, options and presses action-bar.js always had.
//
//   medallion  iron-medal.js at the centre, set through the bar's top edge; the hero's name and the way to the next Level above it, Health and
//              Mana as numbers under it (a press shows them as a share)
//   groups     Supplies (food and drink) and Offense on its left, Support and Equipment (ammunition) on its right (../bar-groups.js). The
//              second row opens upward and never moves the first; the press that opens it counts the abilities it hides
//   a slot     iron-slots.js. A press opens its short menu, a right press turns its automation on or off
//   supplies   one socket a kind; a press on food or drink opens the Supplies window (iron-supplies.js), on Equipment its own (iron-equip.js)
//   an empty   available for an ability the hero can add, or the next ones still locked, else spare (bar-groups.js groupOffers)
//   controls   Combat Rules: target, fighting style, preset and movement as one rail of pop-ups, closed until the press under the medallion opens it
//
// Every value is the server's; what is open or closed is display state (../hud-folds.js). The switch-off bar is action-bar.js's own markup.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { castAt, hitHeroOf } from '../hit-numbers.js';
import { castView, conditionsNow, restores as restoredBy } from '../../hunt-view/cast-door.js';
import { IK } from '../../render/iron-kit.js';
import { text, attr, cls, prop, style } from '../../render/paint.js';
import { whole, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { TARGET_MODES, HUNT_STANCES } from '../../data/rule-subjects.js';
import { heldDistance } from '../../data/hunt-roles.js';
import { ABILITY_LANES } from '../../data/abilities.js';
import { CONSUMABLES, CONSUMABLE_RULES } from '../../data/consumables.js';
import { ATTACK_KINDS } from '../../data/condition-metrics.js';
import { RISKS, HOLDER } from '../../data/danger.js';
import { USE_LINES, BAR_ANSWER_MS } from '../../data/hunt-hud.js';
import { sheafOfStore } from '../../data/supply-basics.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { huntOf, huntBagOf, staminaOf, analyzerOf } from '../../session/hunt-sections.js';
import { bankOf, equipmentOf, skillsOf, nameOf, usableOf } from '../../session/item-sections.js';
import { riskOn } from '../../session/danger-sections.js';
import { switchOn } from '../../session/player-switch.js';
import { vitalsNow, stockNow } from '../hud-predict.js';
import { foldOpen, setFold } from '../hud-folds.js';
import { roleName } from '../role-name.js';
import { slotWhy } from '../slot-waits.js';
import { castOf } from '../cast-facts.js';
import { serverBar, sendBar, answerWithin, settingsInHunt } from '../bar-draft.js';
import { actionName } from '../action-facts.js';
import { refusalWords } from '../intent-words.js';
import { BAR_SUPPLIES, barGroups, groupCells, groupOffers, hiddenCount, mayMove, withPriority, belowOf, PER_ROW } from '../bar-groups.js';
import { nameEditorHtml } from '../inline-name.js';
import { targetButtonsHtml, stanceButtonsHtml, distanceHtml, goldReserveHtml, effectsDoorHtml, followOf } from './settings-intent.js';
import { firstTargetHtml } from './first-target.js';
import { staminaRowHtml, workRowHtml, patchWorkRow } from './iron-stamina.js';
import { medalHtml, patchMedal } from './iron-medal.js';
import { rowsHtml, patchCell, slotState, coolOf, filledNow, slotTipHtml } from './iron-slots.js';
import { emptyTipHtml, unmetOf } from './iron-waits.js';
import { supplyPlan, supplyHtml, patchSupply, supplyTipHtml, suppliesHtml, patchSupplies, fillOffers, lastSlotOf, WINDOW_KINDS, foodTipHtml, stockWords } from './iron-supplies.js';
import { startDraft, dropDraft, draftSet, editDraft, saveDraft, mayClose, withPress, withSupply, setOn } from './iron-draft.js';
import { equipHtml, patchEquip, equipTipHtml, emptySocketTip, wearAmmo } from './iron-equip.js';
import { openLayer, closeLayer, layerOpen, standOver, standClear, standAlone, showIronTip, hideIronTip, patchIronTip, onHover } from './iron-layers.js';
import { effectsHtml, effectsRowHtml, patchEffects, effectTip, flipEffects } from './iron-effects.js';
import { canUndo, shareSupplies, undoShare } from '../party-supply.js';
import { outHunting } from '../training-words.js';
import { hudSheet } from './iron-hud-sheet.js';
import { bodyLoader } from '../body-loader.js';

/* THE CHARM SOCKET waits for the game's first charm (coordinator 2026-12-22): true draws it beside the ammunition again (gl-charm.png is its picture). */
const CHARMS = false;
const POPS = Object.freeze(['target', 'stance', 'preset', 'move', 'more']);
const GLYPH = Object.freeze({ target: 'target', stance: 'style', preset: 'preset', move: 'move', more: 'more' });
const SETS = bodyLoader(new URL('./iron-loadouts.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');   // the Loadout menu's lines, fetched as it first opens
const NOW = new WeakMap();      // the bar widget -> what its last patch read: { ctx, set, slots, groups, supplies, count, view(i) }
const PLAN = new WeakMap();     // a group's rows -> the key of the cells they hold
const SAYS = new WeakMap();     // the bar widget -> the Supplies window's own line
const RIGHT = new WeakSet();    // the bar widgets that listen for the right press

const share = (cur, max) => (Number.isFinite(cur) && Number.isFinite(max) && max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0);
const secsOf = (ms) => t('ironhud.secs', { n: dec(ms / 1000) });

/* one rail press and the pop-up it opens; `tip` is its tooltip (fight-tips.js), `hook` the coach's */
const popHtml = (id, label, body, hook = '', cls2 = '') => '<div class="hi-pop is-' + id + '"><button type="button" class="hh-tool hi-pop-go" data-hs-act="hi-pop" data-x="' + id + '" aria-expanded="false" aria-haspopup="true"'
  + (hook ? ' data-coach-hook="' + hook + '"' : '') + ' aria-label="' + esc(label) + '"><i class="hi-g" data-g="' + GLYPH[id] + '" aria-hidden="true"></i>' + (id === 'more' ? '' : '<small>' + esc(label) + '</small> ') + '<span></span></button>'
  + '<div class="ik-panel hi-pop-list ' + cls2 + '" role="group" aria-label="' + esc(label) + '"><b class="hi-pop-h">' + esc(label) + '</b>' + body + '</div></div>';

const groupHtml = (side, body, id, label = '') => '<div class="hi-gp is-' + id + '"><h3 class="hi-gh" data-hs-act="hi-head" data-x="' + side + '">' + label + '</h3>' + body + '</div>';
const wellHtml = (kinds) => '<div class="hi-well">' + kinds.map(supplyHtml).join('') + '</div>';
const keyHtml = (x, word) => '<button type="button" class="hi-key" data-hs-act="hi-fold" data-x="' + x + '"><i class="hi-g" aria-hidden="true"></i><span>' + word + '</span><u class="hi-more-n"></u></button>';
const DIVIDER = '<i class="hi-dvd" aria-hidden="true"></i>';

/** The bar's skeleton (built once). `prepDoor` is action-bar.js's door to Hunt Prep. */
export function ironBarHtml(ctx, { prepDoor }) {
  hudSheet(ctx.doc);
  const vital = (k, name) => '<button type="button" class="hi-vital is-' + k + '" data-hs-act="hi-pct" title="' + name + '"><i aria-hidden="true"></i><span data-v="' + k + '"><b></b><small></small></span></button>';
  const railL = popHtml('target', t('widgets.target'), targetButtonsHtml()) + popHtml('stance', t('prep.stance'), stanceButtonsHtml(), 'stance');
  const railR = popHtml('preset', t('ironhud.loadout'), '<span class="hb-set" data-coach-hook="preset">' + nameEditorHtml('set-rename', '', t('ironhud.loadout_name')) + '</span><div class="hi-sets"></div>' + prepDoor)
    + popHtml('move', t('hud.movement'), '<button type="button" class="hh-seg hb-chase" data-opt="chase" data-hs-act="opt" data-tip-for="chase" aria-pressed="false">' + t('widgets.chase') + '</button>'
      + '<span class="hb-dist" data-hs-act="tip" data-tip-for="distance"><span class="hb-label">' + t('widgets.distance') + '</span>' + distanceHtml() + '</span>', 'distance')
    + popHtml('more', t('ironhud.combat_more'), firstTargetHtml() + goldReserveHtml(t('ironhud.gold_reserve')) + effectsRowHtml() + effectsDoorHtml(), '', 'is-wide');
  const supplies = groupHtml('supplies', wellHtml(['food', 'drink']), 'supplies', t('ironhud.supplies'));
  const equipped = groupHtml('equipped', wellHtml(CHARMS ? ['ammo', 'charm'] : ['ammo']), 'equipped');   // its heading names the slot by the hero's weapon (patchLastSlot)
  const rows = (side) => groupHtml(side, '<div class="hi-rows"></div>', 'abilities is-' + side);
  return '<section class="hb-bar hi-bar ik-win ik" role="group" aria-label="' + t('widgets.action_bar') + '">' + IK.fire()
    + '<span class="hi-trail" aria-hidden="true"><i class="is-cold"></i><i class="is-hot"></i><i class="is-wave"></i></span>'
    + '<div class="hb-plaque hi-controls" role="group" aria-label="' + t('ironhud.combat_settings') + '"><div class="hi-rail is-l">' + railL + '</div><div class="hi-rail is-r">' + railR + '</div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>'
    + '<div class="hi-row">' + supplies + DIVIDER + rows('l')
    + '<div class="hi-core">' + medalHtml() + vital('hp', t('hud.hp')) + vital('mana', t('hud.mana'))
    + '<span class="hi-keeper" data-coach-hook="fight-settings">' + keyHtml('hb.second', t('ironhud.abilities')) + keyHtml('hb.controls', t('ironhud.combat_rules')) + '</span></div>'
    + rows('r') + DIVIDER + equipped + '</div>'
    + suppliesHtml() + equipHtml()
    + '<div class="ik-panel hi-menu" role="menu"><b class="hi-pop-h"></b>' + ['edit', 'toggle', 'clear'].map((x) => '<button type="button" class="hh-seg" role="menuitem" data-hs-act="hi-menu" data-x="' + x + '"></button>').join('') + '</div>'
    + effectsHtml() + '<div class="hb-tip" role="tooltip"></div><div class="ik-panel hi-town">' + staminaRowHtml() + workRowHtml() + '</div>'
    + '<div class="hb-drop" role="menu" aria-label="' + t('widgets.drop_the_action') + '"><b class="hb-drop-t"></b>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="swap"></button>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="insert">' + t('widgets.insert_here') + '</button>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="cancel">' + t('controls.cancel') + '</button></div></section>';
}

function patchControlsRail(el, cs, s) {
  const follow = followOf(cs);
  const word = (id, v) => text(el.querySelector('.hi-pop.is-' + id + ' .hi-pop-go span'), v);
  const mode = s ? follow.shown(s.targetMode) : null;
  const set = s && s.presets.find((p) => p.preset === s.preset);
  word('target', !s ? '–' : mode === 'follow' ? follow.words : (TARGET_MODES[mode] || { label: '–' }).label);
  word('stance', s && HUNT_STANCES[s.stance] ? HUNT_STANCES[s.stance].label : '–');
  const unnamed = !set || /^Preset \d+$/.test(set.name);
  word('preset', !s ? '–' : unnamed ? String(s.preset + 1) : set.name);   // under its label Loadout
  word('move', !s ? '–' : s.chase ? t('widgets.chase') : t('hud.keep_distance', { n: heldDistance(s.role, s.distance) }));
  word('more', t('hud.more'));
  const pop = el.querySelector('.hi-pop.is-preset');
  if (SETS.body && pop.classList.contains('is-open')) SETS.body.patchLoadouts(pop.querySelector('.hi-sets'), NOW.get(el).ctx);
}

/**
 * The percents the medallion's lines stand at: { food, drink, fall }, each null with none. Food and drink: the highest percent any rule that is
 * on and has something to spend uses its supply at, which is where the first one is used. Fall: where the party falls back on this hero's Health
 * (danger.js RISKS; the tank holding the pack has HOLDER's share of it). Pure.
 */
export function useLines(supplies, risk, role) {
  const top = (p) => { const at = p.rules.filter((r) => r.on && r.some).map((r) => belowOf(r.sl)).filter((n) => n !== null); return at.length ? Math.max(...at) : null; };
  const pm = risk && RISKS[risk] ? RISKS[risk].fallPm : null;
  return { food: top(supplies.food), drink: top(supplies.drink), fall: pm === null ? null : Math.floor(role === 'tank' ? (pm * HOLDER.linePm) / 10000 : pm / 10) };
}

/* What the hero can spend for a supply slot, Storage counted (usableOf): `all` for the bag's items. Before Storage is known, the server's own count for the
   slot less what the screen has played since. */
function counterOf(cs, facts, all) {
  const of = (list, id) => { const l = (list || []).find((x) => x.id === id); return l ? l.qty : 0; }, hunting = !!huntBagOf(cs), town = !hunting && !!bankOf(cs);
  const told = (sl, id) => (sl.twin && sl.twin.id === id ? sl.twin.n : sl.action.id === id ? sl.count : null);
  return (sl, id) => (!town && Number.isInteger(told(sl, id)) && !Object.hasOwn(ATTACK_KINDS, sl.action.id) ? stockNow(told(sl, id), facts.used, id) + (hunting ? of(all, id) - of(facts.bag, id) : 0) : of(all, id));
}

/* The conditions the supply used next waits for, by the engine's own test (none in town). */
const unmetSupply = (n, k) => { const r = n.supplies[k] && n.supplies[k].next; return r && r.sl && n.hero ? unmetOf(r.sl, conditionsNow(n.ctx.character.live, n.hero.unit, r.sl)) : []; };

function patchGroups(el, n, two) {
  n.plan.groups.forEach((g, k) => {
    const gp = el.querySelector('.hi-gp.is-' + 'lr'[k]), rows = gp.querySelector('.hi-rows'), label = t('ironhud.group_' + g.id);
    text(gp.querySelector('.hi-gh'), label);
    attr(gp, 'data-lanes', g.lanes.join(' '));   // where a tip's free slot is: a healer's damage abilities stand on the right (iron-coach.js ring)
    const cells = groupCells(g.at, n.plan.next, two, n.offers[k]), key = g.id + ':' + cells.map((c) => (c.plus ? '+' : c.later ? c.later.id + '@' : c.empty ? '-' : '') + c.slot).join();
    if (PLAN.get(rows) !== key) { rows.innerHTML = rowsHtml(cells, PER_ROW, label, g.id); PLAN.set(rows, key); }
  });
  for (const li of el.querySelectorAll('.hi-rows .hb-slot:not(.is-empty)')) patchCell(li, n.ctx, n.view(Number(li.getAttribute('data-slot'))));
}

/**
 * Patch everything the bar draws. `b`: action-bar.js's own reading of the bar: { slots, conflicts, facts (slot-waits.js), casts, now }.
 */
export function patchIronBar(el, ctx, b) {
  const cs = ctx.character, bar = el.querySelector('.hi-bar'), set = settingsInHunt(cs), role = set ? set.role : null;
  const v = vitalsNow(cs, heroVitalsOf(cs));   // display only (../hud-predict.js)
  const h = huntOf(cs), hero = h && !h.ended ? h.hero : null, pct = foldOpen(cs, 'hb.pct');
  const two = foldOpen(cs, 'hb.second'), ctl = foldOpen(cs, 'hb.controls');
  const plan = barGroups(b.slots, role), skills = skillsOf(cs), worn = /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo || null;
  const all = usableOf(cs, b.facts.bag), facts = { ...b.facts, bag: all }, count = set ? counterOf(cs, b.facts, all) : null, supplies = /** @type {Record<string, ReturnType<typeof supplyPlan>>} */ ({});
  if (set) for (const k of BAR_SUPPLIES) supplies[k] = supplyPlan(k, plan.supplies[k], set, { count, worn, bag: all, skills });
  const castCtx = { bag: all, store: set ? set.store : [], skills, set };
  /* one slot as it stands: read again by the tooltip while it shows */
  const view = (i) => {
    const sl = b.slots[i], why = slotWhy(sl, facts), conflict = b.conflicts.get(i) || null;
    return { i, sl, why, conflict, rank: plan.rank.get(i) || 0, conflictRank: conflict ? plan.rank.get(conflict.by) || null : null, cast: castOf(sl.action, castCtx), filled: filledNow(cs, sl), st: slotState(sl, why, coolOf(cs, sl, b.casts, b.now), conflict) };
  };
  const offers = groupOffers(plan.groups, b.slots, set ? set.discipline : null, skills);
  const n = { ctx, set, role, plan, offers, supplies, view, hero, castCtx, v, facts, carried: b.facts, left: 0, lines: /** @type {any} */ (null) };
  NOW.set(el, n);
  watchRight(el);

  const xp = v.xpPct === null || v.xpPct === undefined ? null : Math.max(0, Math.min(1, v.xpPct));
  const hp = share(v.hp, v.hpMax), mana = share(v.mana, v.manaMax);
  n.lines = set ? useLines(supplies, hero ? riskOn(cs, h.huntId) : null, role) : null;   // its tooltip says them always, the rings draw them when asked
  const lines = switchOn(ctx.peers(), USE_LINES) ? n.lines : null;
  patchMedal(el.querySelector('.hi-medal'), bar, cs, { hp, mana, xp, due: v.due, level: v.level, name: nameOf(cs), lines }, b.now);
  attr(bar, 'style', '--hi-heat:' + Math.round((xp || 0) * 50) / 50);
  cls(bar, 'is-idle', !hero);   // home from a hunt: Stamina stands here, not in the Analyzer
  if (!hero) patchWorkRow(el, ctx);
  const says = (k, cur, max, f) => {
    const at = el.querySelector('[data-v="' + k + '"]'), known = Number.isFinite(cur) && Number.isFinite(max);
    text(at.firstChild, !known ? '–' : pct ? Math.round(f * 100) + '%' : whole(cur));
    text(at.lastChild, known && !pct ? ' / ' + whole(max) : '');
  };
  says('hp', v.hp, v.hpMax, hp);
  says('mana', v.mana, v.manaMax, mana);
  const rate = (r) => (Number.isFinite(r) && r > 0 ? ' · +' + (r >= 5 ? Math.round(r) : dec(r.toFixed(1))) + '/s' : '');
  attr(el.querySelector('.hi-vital.is-hp'), 'title', t('hud.hp') + rate(hero && hero.hpPerS));
  attr(el.querySelector('.hi-vital.is-mana'), 'title', t('hud.mana') + rate(hero && hero.manaPerS));
  attr(el.querySelector('.hi-medal'), 'aria-label', v.level === null ? t('hud.level') : t('hud.level') + ' ' + v.level);
  const stam = staminaOf(cs);
  cls(bar, 'is-spent', !!stam && stam.shownMs === 0);
  cls(bar, 'has-two', two);
  cls(bar, 'has-controls', ctl);
  const key = (x, on, label, more) => {
    const k = el.querySelector('.hi-key[data-x="' + x + '"]');
    attr(k, 'aria-pressed', String(on)); attr(k, 'aria-label', label); attr(k, 'title', label);
    text(k.querySelector('.hi-more-n'), more ? '+' + more : '');
  };
  key('hb.second', two, t(two ? 'ironhud.hide_second' : 'ironhud.show_second'), two ? 0 : hiddenCount(plan.groups));
  key('hb.controls', ctl, t(ctl ? 'ironhud.hide_controls' : 'ironhud.show_controls'), 0);

  patchGroups(el, n, two);
  /* food and drink share one cooldown: the hero's last bite or drink, as the scene played it (action-bar.js watchCasts) */
  const ate = b.casts.at.get('supply'), left = Number.isFinite(ate) ? CONSUMABLE_RULES.laneMs - Math.max(0, b.now - ate) : 0;
  n.left = Math.max(0, left);
  for (const s of el.querySelectorAll('.hi-sup')) {
    const k = s.getAttribute('data-kind');
    prop(s, 'disabled', !set);
    if (supplies[k]) patchSupply(s, ctx, supplies[k], k === 'ammo' ? 0 : left, unmetSupply(n, k).length > 0);
  }
  patchLastSlot(el, bar, role);
  if (layerOpen(el, 'supplies')) {
    const win = el.querySelector('.hi-supwin.is-open');
    if (!set || (win.classList.contains('is-equip') && !lastSlotOf(role))) closeLayer(el, 'supplies');
    else if (win.classList.contains('is-equip')) patchEquip(win, ctx, { plan: supplies.ammo, role, arm: set.arm, set, bag: b.facts.bag, all }, SAYS.get(el));
    else patchSupplies(win, ctx, draftPlans(n), restores(n), SAYS.get(el), canUndo(n.ctx.character, n.ctx.peers ? n.ctx.peers() : []));
  }
  comeBack(ctx, el, b.repaint);
  patchEffects(el, ctx, hero);
  patchControlsRail(el, cs, set);
  /* the rail's presses stand once the hero's settings section has come (hidden before it, never an off press with no reason: tests/say-why.mjs SW-2) */
  for (const p of el.querySelectorAll('.hi-rail > .hi-pop')) prop(p, 'hidden', !set);
  patchIronTip(el);
}

/* The bar's last group: "Ammo" or "Whetstone" over its slot, and no slot at all for a hero whose weapon spends neither (owner 2026-12-23). The
   sheet holds its room, so the slots never move under the pointer when the bar turns to another hero. */
function patchLastSlot(el, bar, role) {
  const of = lastSlotOf(role);
  text(el.querySelector('.hi-gp.is-equipped > .hi-gh'), of ? t('ironhud.head_' + of) : '');
  cls(bar, 'has-no-last', !of && !CHARMS);
}

/* The food and drink plans of the open Supplies window: its unsaved copy of the bar (iron-draft.js), with the same counts. */
function draftPlans(n) {
  const cs = n.ctx.character, set = draftSet(cs, n.set), at = barGroups(set.slots, n.role).supplies, count = counterOf(cs, n.carried, n.facts.bag);
  return { food: supplyPlan('food', at.food, set, { count }), drink: supplyPlan('drink', at.drink, set, { count }) };
}

/* ── tooltips: each is written from what the bar last read ── */

const restores = (n) => (kind, amount) => (n.hero ? restoredBy(n.ctx.character.live, n.hero.unit, kind === 'food' ? 'hp' : 'mana', amount) : null) ?? amount;

function tipOfSlot(el, i) {
  const n = NOW.get(el), v = n.view(i), k = v.cast, id = v.sl.action.id;
  /* (a hunt's own reading while one runs, else the hero as it stands) */
  const live = !k ? null : (n.hero && castView(n.ctx.character.live, n.hero.unit, id, k.version, k.pm)) || castAt(hitHeroOf(n.ctx.character), id, k.version, k.pm);
  return slotTipHtml({ ...v, role: n.role, store: n.castCtx.store, facts: n.castCtx, live, manaNow: n.v.mana, read: n.hero ? conditionsNow(n.ctx.character.live, n.hero.unit, v.sl) : null });
}

/* An empty cell: a locked ability to come reads as it would on the bar; else what the cell could take. */
function tipOfEmpty(el, hit) {
  const n = NOW.get(el), id = hit.getAttribute('data-later'), o = n.offers[hit.closest('.hi-gp.is-r') ? 1 : 0];
  if (!id) return emptyTipHtml(hit.classList.contains('is-plus') ? o.add.map((x) => actionName({ type: 'ability', id: x })) : []);
  const sl = { action: { type: 'ability', id }, conditions: [], join: 'and' }, why = slotWhy(sl, n.facts), cast = castOf(sl.action, n.castCtx);
  return why ? slotTipHtml({ sl, why, st: slotState(sl, why, null, null), cast, rank: null, role: n.role, store: n.castCtx.store, facts: n.castCtx, live: cast && castAt(hitHeroOf(n.ctx.character), id, cast.version, cast.pm), read: null }) : emptyTipHtml([actionName(sl.action)]);
}

function tipOfHead(el, x) {
  const n = NOW.get(el), of = { offense: 'attack', support: 'support', heal: 'healing' };
  if (x === 'supplies') return IK.tip({ name: t('ironhud.supplies'), sub: t('ironhud.shared_cooldown') }, IK.row(t('ironhud.food_drink'), secsOf(CONSUMABLE_RULES.laneMs)));
  if (x === 'equipped') return null;
  const g = n.plan.groups[x === 'l' ? 0 : 1];
  return IK.tip({ name: t('ironhud.group_' + g.id), sub: t('ironhud.shared_cooldown') }, g.lanes.map((l) => IK.row(t('ironhud.group_' + of[l]), secsOf(ABILITY_LANES[l]))).join(''));
}

function tipOfMedal(el) {
  const n = NOW.get(el), cs = n.ctx.character, v = n.v, a = n.hero ? analyzerOf(cs) : null, stam = staminaOf(cs), l = n.lines || {};
  const pair = (c, m) => (Number.isFinite(c) && Number.isFinite(m) ? whole(c) + ' / ' + whole(m) : '–');
  const at = (label, what, pc) => (pc === null || pc === undefined ? '' : IK.row(t(label), t('ironhud.is_lt', { what: t(what), n: pc })));
  const body = IK.row(t('hud.hp'), pair(v.hp, v.hpMax)) + IK.row(t('hud.mana'), pair(v.mana, v.manaMax)) + (stam && Number.isFinite(stam.shownMs) ? IK.row(t('ironhud.stamina'), shortTime(stam.shownMs)) : '')
    + at('ironhud.food_used', 'hud.hp', l.food) + at('ironhud.drink_used', 'hud.mana', l.drink) + at('ironhud.falls_back', 'hud.hp', l.fall);
  const foot = (v.xpPct === null || v.xpPct === undefined ? '' : IK.row(t('ironhud.xp_label'), Math.floor(v.xpPct * 100) + '%'))
    + (a && a.nextLevelMs !== null ? IK.row(t('ironhud.next_level'), shortTime(a.nextLevelMs)) : '');
  return IK.tip({ name: nameOf(cs) || t('hud.level'), sub: (v.level === null ? '' : t('hud.level') + ' ' + v.level) + (roleName(n.role) ? ' ' + roleName(n.role) : '') }, body, foot);
}

/* A food, drink or ammunition in the open window: a rule's row, one on offer, or one that fits the Equipment slot. */
function tipOfItem(el, row) {
  const n = NOW.get(el), k = row.getAttribute('data-kind'), of = row.getAttribute('data-rule'), id = row.getAttribute('data-id');
  const has = (x) => ((n.facts.bag || []).find((r) => r.id === x) || { qty: 0 }).qty;
  if (of !== null) {
    const rule = () => (k === 'ammo' ? NOW.get(el).supplies : draftPlans(NOW.get(el)))[k].rules.find((r) => r.slot === Number(of));
    const r = rule();
    if (!r || !r.id) return null;
    return k === 'ammo' ? () => { const x = rule() || r; return equipTipHtml(n.ctx, x.id || r.id, has(x.id || r.id), x.price === null ? '' : stockWords(x)); } : () => { const x = rule() || r; return foodTipHtml(n.ctx, { kind: k, id: x.id, n: x.n, price: x.price }, restores(NOW.get(el)), x.sl); };
  }
  if (k === 'ammo') {
    const from = row.getAttribute('data-from'), sold = from === 'shop' ? n.set.store.find((x) => x.id === id) : null, stored = from === 'storage';
    return () => equipTipHtml(n.ctx, id, stored ? ((bankOf(n.ctx.character) || []).find((r) => r.id === id) || { qty: 0 }).qty : has(id), sold ? stockWords({ price: sold.price, sheaf: sheafOfStore(sold), n: null }) : '', stored);
  }
  const c = CONSUMABLES[id], sold = c && c.source === 'store' ? n.set.store.find((x) => x.id === id) : null;
  return () => foodTipHtml(n.ctx, { kind: k, id, n: has(id), price: sold ? sold.price : null }, restores(NOW.get(el)));
}

/* The hover of `hit`, or null for a thing with none. */
function tipFor(el, action, hit) {
  const i = Number(hit.getAttribute('data-slot'));
  if (action === 'slot') return hit.classList.contains('is-empty') ? () => tipOfEmpty(el, hit) : () => tipOfSlot(el, i);
  if (action === 'hi-supply') {
    const k = hit.getAttribute('data-kind');
    return () => { const n = NOW.get(el), p = n.supplies[k]; if (k === 'ammo' && !p.next && !p.rules.length) return emptySocketTip(p.of, p.dry, p.arm); return supplyTipHtml(n.ctx, p, restores(n), { left: k === 'ammo' ? 0 : n.left, unmet: unmetSupply(n, k) }); };
  }
  if (action === 'hi-item' || (action === 'hi-rule' && (['edit', 'pick'].includes(hit.getAttribute('data-x')) || hit.closest('.is-eq')))) return tipOfItem(el, hit.closest('[data-kind]'));
  if (action === 'hi-medal') return () => tipOfMedal(el);
  if (action === 'hi-fx') return effectTip(el, hit);
  if (action === 'hi-head' && hit.getAttribute('data-x') !== 'equipped') return () => tipOfHead(el, hit.getAttribute('data-x'));
  return null;
}

/* ── presses ── */

/** Close the open pop-up or slot menu, if any. */
export const closePop = (el) => closeLayer(el, 'pop');

function openPop(ctx, el, id) {
  const pop = POPS.includes(id) ? el.querySelector('.hi-pop.is-' + id) : null, was = !!pop && pop.classList.contains('is-open');
  closePop(el);
  if (!pop || was) return;
  openLayer(el, 'pop', pop, { doc: ctx.doc, go: pop.querySelector('.hi-pop-go') });
  if (id !== 'preset') return;
  const draw = () => { if (SETS.body && NOW.has(el)) SETS.body.patchLoadouts(pop.querySelector('.hi-sets'), NOW.get(el).ctx); };
  if (SETS.body) draw(); else SETS.load(draw);
}

function openMenu(ctx, el, li) {
  const menu = el.querySelector('.hi-menu'), i = li.getAttribute('data-slot'), again = menu.classList.contains('is-open') && menu.getAttribute('data-slot') === i;
  closePop(el);
  if (again) return;
  const v = NOW.get(el).view(Number(i)), word = (x, w) => text(menu.querySelector('[data-x="' + x + '"]'), w);
  attr(menu, 'data-slot', i);
  attr(menu, 'data-id', v.sl.action.id);
  text(menu.firstChild, actionName(v.sl.action));
  word('edit', t('ironhud.change_ability'));
  word('toggle', t(v.sl.enabled === false ? 'ironhud.enable' : 'ironhud.disable'));
  prop(menu.querySelector('[data-x="toggle"]'), 'hidden', v.st.k === 'lock');
  word('clear', t('ironhud.clear'));
  openLayer(el, 'pop', menu, { doc: ctx.doc, go: li });
  standOver(el, menu, li);
  menu.querySelector('[data-x="edit"]').focus({ preventScroll: true });
}

const barSay = (el, w) => text(el.querySelector('.hb-plaque .hh-intent-msg'), w);

/* One change to one slot of the bar, as ONE intent: `make(bar)` edits the wire bar in place. */
function change(ctx, el, i, id, make, repaint) {
  const cs = ctx.character, bar = serverBar(cs);
  if (!bar || !bar[i] || bar[i].action.id !== id) return;   // the server's bar moved on under the menu
  make(bar);
  sendBar(cs, bar, repaint).then((r) => { barSay(el, r.ok ? '' : refusalWords(r.error)); });
}
const flip = (ctx, el, i, id, repaint) => change(ctx, el, i, id, (bar) => setOn(bar, i, bar[i].enabled === false), repaint);

/* A right press on an ability turns its automation on or off (a locked one has none to turn). */
function watchRight(el) {
  if (RIGHT.has(el)) return;
  RIGHT.add(el);
  el.addEventListener('contextmenu', (e) => {
    const li = e.target instanceof el.ownerDocument.defaultView.Element ? e.target.closest('.hi-rows .hb-slot:not(.is-empty)') : null, n = NOW.get(el);
    if (!li || !n) return;
    e.preventDefault();
    closePop(el);
    const i = Number(li.getAttribute('data-slot')), v = n.view(i);
    if (v.st.k !== 'lock') flip(n.ctx, el, i, v.sl.action.id, () => patchAgain(el));
  });
}
const AGAIN = new WeakMap();   // the bar widget -> the widget's own patch (action-bar.js), for a press that arrives outside its events
const patchAgain = (el) => { const f = AGAIN.get(el); if (f) f(); };

/* May the open window close? With unsaved changes it stays, and every try is answered (hunting review 2026-12-23 H43): the words light up again and Save has the focus. */
function asked(cs, el) {
  if (mayClose(cs)) return true;
  const win = el.querySelector('.hi-supwin.is-open'), says = win.querySelector('.hi-ask');
  if (says.animate) says.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 220, iterations: 2, easing: 'steps(4)' });
  win.querySelector('[data-hs-act="hi-sup-save"]').focus({ preventScroll: true });
  return false;
}

/* Close the open Supplies or Equipment window, unless its unsaved changes keep it. True when it closed. */
function leave(ctx, el) {
  const ok = asked(ctx.character, el);
  if (ok) closeLayer(el, 'supplies'); else closePop(el);
  return ok;
}

/* A press on a socket opens the window of its own kind: food and drink the Supplies window, Equipment what fits that slot. A second press closes it. */
function openSupplies(ctx, el, hit, repaint) {
  const equip = hit.getAttribute('data-kind') === 'ammo', win = el.querySelector(equip ? '.hi-supwin.is-equip' : '.hi-supwin:not(.is-equip)'), cs = ctx.character;
  if (layerOpen(el, 'supplies')) {
    const same = win.classList.contains('is-open');
    if (same && !equip && hit.getAttribute('data-kind') !== win.getAttribute('data-of')) { attr(win, 'data-of', hit.getAttribute('data-kind')); return; }   // Food, then Drink: the one window holds both
    if (!leave(ctx, el) || same) return;
  }
  attr(win, 'data-of', hit.getAttribute('data-kind'));
  if (!equip) startDraft(cs);
  closePop(el);
  SAYS.set(el, '');
  const place = () => { if (typeof ctx.place === 'function') ctx.place(); };   // a tip that stands where the window opens waits for it (hud-room.js dockTownCoach)
  /* the bar's own sockets keep it open: a press on another kind is still a press in Supplies */
  let back = () => {};
  /* a link in it (goto.js, which the shell follows after this): the window it opens takes its place */
  const went = (e) => { if (e.target.closest('[data-hs-goto]')) closeLayer(el, 'supplies'); };
  win.addEventListener('click', went);
  openLayer(el, 'supplies', win, { doc: ctx.doc, keeps: (n) => !!n.closest && !!n.closest('.hi-sup'), onClose: () => { win.removeEventListener('click', went); back(); closePop(el); if (mayClose(cs)) dropDraft(cs); place(); }, mayClose: () => asked(cs, el) });
  repaint();
  standClear(el, win);
  back = standAlone(win);
  place();
  win.querySelector('.ik-cell').focus({ preventScroll: true });
}

/* A hero back on screen with unsaved Supplies: the window stands open on them again, as Configure Action does. Asked once for each bar drawn. */
const DRAWN = new WeakSet();
function comeBack(ctx, el, repaint) {
  if (DRAWN.has(el) || !el.isConnected) return;
  DRAWN.add(el);
  const food = el.querySelector('.hi-sup[data-kind="food"]');
  if (!mayClose(ctx.character) && food && !food.disabled) queueMicrotask(() => { if (el.isConnected && !layerOpen(el, 'supplies')) openSupplies(ctx, el, food, repaint); });
}

/* USE FOR ALL HEROES (Tyler 2026-12-30: "set them for your whole party with one button"): this hero's food and drink in the place of the others', and Undo. */
let sharing = false;
async function shareAll(ctx, el, repaint, undo) {
  if (sharing) return;
  sharing = true;
  SAYS.set(el, t('shell.saving')); repaint();
  const r = await (undo ? undoShare(ctx.character, ctx.peers()) : shareSupplies(ctx.character, ctx.peers())), out = [];
  if (r.set.length) out.push(t(undo ? 'ironhud.share_undone' : 'ironhud.share_done', { count: r.set.length }) + (r.later ? ' ' + t('ironhud.share_next') : ''));
  if (r.full.length) out.push(t('ironhud.share_full', { names: r.full.map((h) => nameOf(h) || '').join(', ') }));
  if (r.without.length) out.push(t('ironhud.share_without', { names: r.without.map((h) => nameOf(h) || '').join(', ') }));
  const shut = !undo && ctx.account ? ctx.account.notOpen().filter((h) => h.name) : [];
  if (shut.length) out.push(t('ironhud.share_shut', { names: shut.map((h) => h.name).join(', ') }));
  if (r.error) out.push(refusalWords(r.error));
  sharing = false;
  SAYS.set(el, out.join(' ') || t('ironhud.share_same')); repaint();
}

function actSupplies(ctx, el, hit, { repaint, openOn }) {
  const cs = ctx.character, x = hit.getAttribute('data-x'), slot = Number(hit.getAttribute('data-n')), win = hit.closest('.hi-supwin');
  const say = (r) => { SAYS.set(el, !r || r.ok || r.error === 'busy' ? '' : r.words || refusalWords(r.error)); repaint(); };
  if (x === 'add') {
    const page = win.querySelector('.hi-add'), was = page.classList.contains('is-open');
    closePop(el);
    if (was) return;
    fillOffers(win, ctx, draftSet(cs, NOW.get(el).set), NOW.get(el).facts.bag, restores(NOW.get(el)), bankOf(cs));
    style(page, '--hi-was', win.querySelector('.hi-rules').offsetHeight + 'px');   // never shorter than the rules it takes the place of
    openLayer(el, 'pop', page, { doc: ctx.doc, go: hit, keeps: (n) => win.contains(n), onClose: repaint });
    repaint();
  } else if (x === 'pick') {
    closePop(el);
    const id = hit.getAttribute('data-id');
    SAYS.set(el, editDraft(cs, (bar) => withSupply(bar, id, barGroups(bar, null).supplies[CONSUMABLES[id].kind])) ? '' : refusalWords('bar_full'));
    repaint();
    const rows = [...win.querySelectorAll('.hi-rule[data-kind="' + CONSUMABLES[id].kind + '"]')], last = rows[rows.length - 1];
    if (last) last.scrollIntoView({ block: 'nearest' });
    win.querySelector('[data-x="add"]').focus({ preventScroll: true });   // the offer it was pressed on is put away
  } else if (x === 'wear') {
    SAYS.set(el, t('bag.equipping'));
    repaint();
    answerWithin(() => wearAmmo(cs, hit.getAttribute('data-id'), hit.getAttribute('data-from')), 3 * BAR_ANSWER_MS).then(say);   // up to three asks: out of Storage, on, the bar
  } else if (x === 'choose') {   // the equipped one pressed: on to what can take its place
    const first = win.querySelector('.is-pick button.hi-r-edit');
    if (first) { first.scrollIntoView({ block: 'nearest' }); first.focus({ preventScroll: true }); }
  } else if (x === 'edit') { if (leave(ctx, el)) openOn(ctx, slot); }
  else if (win.classList.contains('is-equip')) {   // an ammunition rule changes at once, as Equip does
    const bar = serverBar(cs), next = bar && withPress(bar, x, slot, NOW.get(el).plan.supplies.ammo);
    if (next) sendBar(cs, next, repaint).then(say);
  } else {
    SAYS.set(el, '');
    editDraft(cs, (bar) => { const g = barGroups(bar, null).supplies; return withPress(bar, x, slot, g[WINDOW_KINDS.find((k) => g[k].includes(slot))] || []); });
    repaint();
  }
}

/**
 * What dropping slot `from` on the cell `hit` can do, or null when it is no place for it: { slot (the ability there, null for an empty cell), says (the press that
 * gives it the priority of that ability, or the last), plan (the bar with it, from the server's) }. Both groups, one order (../bar-groups.js withPriority).
 */
export function dropAt(el, from, hit) {
  const n = NOW.get(el), slot = hit.classList.contains('is-empty') ? null : Number(hit.getAttribute('data-slot'));
  if (!n || !hit.closest('.hi-rows') || !mayMove(n.plan, from, slot)) return null;
  const to = slot === null ? n.plan.rank.size : n.plan.rank.get(slot);
  return { slot, says: t('ironhud.set_priority', { n: to }), plan: (bar) => withPriority(bar, from, to) };
}

/** The iron bar's own presses. True when the event was one of them. `drop(ev, hit)` is action-bar.js's drop. */
export function actIronBar(ctx, el, action, ev, hit, { repaint, openOn, drop }) {
  const slot = action === 'slot';
  if (!slot && !action.startsWith('hi-')) return false;
  AGAIN.set(el, repaint);
  const cs = ctx.character, li = slot ? hit : null, empty = slot && hit.classList.contains('is-empty');
  switch (ev.type) {
    case 'mouseover': case 'focusin': {
      const build = NOW.has(el) && !(ev.type === 'focusin' && !ev.target.matches(':focus-visible')) ? tipFor(el, action, hit) : null;
      if (build && (!closedOver(el) || hit.closest('.hi-supwin'))) onHover(ev, hit, () => showIronTip(el, hit, build));
      return true;
    }
    case 'mouseout': case 'focusout': if (!hit.contains(ev.relatedTarget)) hideIronTip(el); return true;
    case 'dragstart': case 'dragend': hideIronTip(el); closePop(el); return !slot;
    case 'dragover': case 'dragleave': case 'drop': if (slot || action === 'hi-supply') drop(ev, hit); return true;
    case 'keydown': if (!slot || !(ev.key === 'Enter' || ev.key === ' ')) return true; ev.preventDefault(); break;
    case 'click': break;
    default: return true;
  }
  hideIronTip(el);
  if (slot) {
    if (!empty) openMenu(ctx, el, li);
    else if (hit.hasAttribute('data-slot')) openOn(ctx, Number(hit.getAttribute('data-slot')), 'spells', hit.getAttribute('data-grp'));
    return true;
  }
  if (action === 'hi-pop') openPop(ctx, el, hit.getAttribute('data-x'));
  if (action === 'hi-loadout' && SETS.body) { closePop(el); SETS.body.wearLoadout(ctx, Number(hit.getAttribute('data-preset')), repaint, (w) => barSay(el, w)); }
  if (action === 'hi-fx-switch') { flipEffects(cs); repaint(); }
  if (action === 'hi-pct') { setFold(cs, 'hb.pct', !foldOpen(cs, 'hb.pct')); repaint(); }
  if (action === 'hi-fold') {
    const key = hit.getAttribute('data-x');
    closePop(el);
    setFold(cs, key, !foldOpen(cs, key));
    repaint();
    if (typeof ctx.place === 'function') ctx.place();   // the panels over the bar stand clear of its new height
  }
  if (action === 'hi-supply') openSupplies(ctx, el, hit, repaint);
  if (action === 'hi-sup-close') leave(ctx, el);
  if (action === 'hi-sup-all' || action === 'hi-sup-undo') shareAll(ctx, el, repaint, action === 'hi-sup-undo');
  if (action === 'hi-sup-discard') { dropDraft(cs); closeLayer(el, 'supplies'); }
  if (action === 'hi-sup-save') {
    closePop(el);
    SAYS.set(el, t('shell.saving'));
    saveDraft(cs, repaint).then((r) => { SAYS.set(el, r.ok ? '' : refusalWords(r.error)); if (r.ok) { dropDraft(cs); closeLayer(el, 'supplies'); } repaint(); });
    repaint();
  }
  if (action === 'hi-rule') actSupplies(ctx, el, hit, { repaint, openOn });
  if (action === 'hi-menu') {
    const menu = el.querySelector('.hi-menu'), i = Number(menu.getAttribute('data-slot')), id = menu.getAttribute('data-id'), x = hit.getAttribute('data-x');
    closePop(el);
    if (x === 'edit') openOn(ctx, i);
    if (x === 'toggle') flip(ctx, el, i, id, repaint);
    if (x === 'clear') change(ctx, el, i, id, (bar) => { bar[i] = null; }, repaint);
  }
  return true;
}
/* a tooltip never covers an open menu */
const closedOver = (el) => layerOpen(el, 'pop');
