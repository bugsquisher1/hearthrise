// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/action-iron/page.js — CONFIGURE ACTION'S BODY UNDER ?ui=iron: ONE SLOT OF THE ACTION BAR (the owner's leftover screens, 2026-12-22).
//
//   the strip    where the slot stands among the ones it takes turns with (./strip.js); another cell opens in place, and the changes made so far are kept;
//                a pick of another kind (food with an ability's slot open) opens the slot that holds it, or takes a free one
//   the list     what the hero can use, two columns of abilities or a table of supplies (./list.js)
//   Use When     up to three conditions, a line each (./when.js)
//   the facts    the row under the pointer, else the pick, in its niche (./facts.js, ./alcove.js); a spell's runes; what the hunt can still carry in
//   the foot     the answer, Clear Slot, Discard (once something changed), Save
// The slot's draft is today's window's (../../bar-draft.js, ../configure-action.js act); every change lands in a copy of the bar as it is made (./copy.js, or
// the loadout's while Loadouts hosts the window), so several slots are set before the one Save, which closes the window or goes back to Loadouts. Every press
// is off while the server answers, and a refusal keeps the changes and marks its condition.
// The window keeps one size, and the list its top row, whatever is picked or pointed at.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import '../../../data/text/late/configure.js';
import '../../../data/text/late/ironhud.js';
import { isUltimate, rivalsOf } from '../../../data/abilities.js';
import { biggestBlowOn } from '../../../core/hunt/pull-cycle.js';
import { runeSupplyOf } from '../../../core/hunt/conditions.js';
import { huntOf, partyOf } from '../../../session/hunt-sections.js';
import { treesOf } from '../../../session/played-slot.js';
import { bankOf, equipmentOf, skillsOf, usableOf } from '../../../session/item-sections.js';
import { vitalsOf } from '../../../session/party-sections.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import { phoneLook } from '../../../render/phone-look.js';
import { attr, cls, markup, prop, text } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { actionName, healRisk, sharedCooldownWith, tabOf } from '../../action-facts.js';
import { statusCard } from '../../status-words.js';
import { rowIn, tableOf } from '../../action-table.js';
import { draftOf, editBar, editSet, hosted, keepInHost, moveSlot, openOther, rivalSlots } from '../../bar-draft.js';
import { abilitySlots, roomAtEnd } from '../../bar-groups.js';
import { carryFor } from '../../carry-in.js';
import { startSupply, withSupply } from '../../rune-supply.js';
import { setupState } from '../../slot-waits.js';
import { redrawn } from '../../window-fit.js';
import { abilityName, actionIconHtml, itemIconHtml, itemName } from '../../widgets/bits.js';
import { readBar, slotTip } from '../hunt-prep/loadout-bar.js';
import { hideTip, showHtml } from '../item-tip.js';
import { drawFor } from '../town-iron/brush.js';
import { alcove } from './alcove.js';
import { holdCopy } from './copy.js';
import { factsHtml, runeTip, runesHtml } from './facts.js';
import { keyOf, patchList, seePick, shownRows, tabsHtml } from './list.js';
import { freeFor, groupsHtml, priorityHtml, readStrip } from './strip.js';
import { condTip, metricOf, momentOf, noteName, whenHtml, within } from './when.js';

/* the niche, art px (iron-action.css .cfa-wall draws it at x2) */
const WALL = Object.freeze({ w: 166, h: 36 });
/* a dragged gauge moves in the steps − and + move in */
const DRAG_STEP = 5;

const FRAME = '<div class="cfa"><div class="cfa-strip"><div class="cfa-groups" role="group"></div><div class="cfa-prio"></div></div>'
  + '<div class="cfa-mid"><div class="cfa-left"><div class="cfa-tabs"></div><div class="cfa-list" role="listbox" data-hs-act="cfg-list"></div><div class="cfa-when"><div class="cfa-when-h"></div><ol></ol></div></div>'
  + '<div class="cfa-side"><div class="cfa-top"><div class="cfa-wall" aria-hidden="true"></div><span class="ik-sock cfa-big" aria-hidden="true"></span><div class="cfa-name"><b></b><span></span></div></div>'
  + '<div class="cfa-facts"></div><div class="cfa-runes"></div><div class="cfa-carry"></div></div></div>'
  + '<div class="cfa-foot"><p class="cfa-say" role="status" aria-live="polite"></p></div></div>';
const press = (x, key, primary) => IK.btn(t(key), { act: 'cfg', primary, attrs: { 'data-x': x, 'data-focus': x } });

/* everything the window draws, read once a patch */
function read(ctx, v, s, lastTab) {
  const cs = ctx.character, d = s.draft, set = editSet(cs), tab = lastTab(), skills = skillsOf(cs), worn = /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo;
  /* what this hero can use, Storage counted, or food kept there reads 0 and stands behind Show All */
  const facts = { bag: usableOf(cs), bank: bankOf(cs), store: set.store, skills, trees: treesOf(cs), set, worn };
  const rowsOf = (kind) => tableOf(kind, { ...facts, discipline: set.discipline, role: set.role, picked: d.action }), table = rowsOf(tab), listed = rowIn(table, d.action), hover = v.hover ? rowIn(table, v.hover) : null;
  /* the pick stands in the facts whichever list is on show */
  const picked = listed || !d.action.id ? listed : rowIn(rowsOf(tabOf(d.action)), d.action);
  const strip = readStrip(cs, s, set.role, tab, v.grp || s.grp), p = partyOf(cs), h = huntOf(cs), vitals = vitalsOf(cs);
  const wires = strip.wires.slice();
  wires[s.open] = d.action.id ? d : null;
  const blow = h && h.huntId ? biggestBlowOn(h.huntId) : null, risk = healRisk(d, blow, vitals.hpMax), party = p ? p.members.length : 1, shown = shownRows(table, listed, v.all);
  return { cs, set, tab, facts, table, picked, hover, strip, wires, vitals, shown, risk: risk && Number.isFinite(risk.at) ? { ...risk, max: vitals.hpMax } : null, alone: party < 2,
    note: setupState(d, party, set.role, wires), shares: sharedCooldownWith(wires, s.open), open: shown.rows.filter((r) => !r.locked && !r.none).length, carry: d.action.id ? (carryFor(cs, d.action) || [])[0] || null : null,
    /* the abilities this one competes with, and whether a Save takes one off another slot of the bar. An Ultimate names what it blocks: that a hero has one of
       them is a row of its own (facts.js) */
    rivalOf: (id) => { const all = rivalsOf(id), on = rivalSlots(wires, s.open, { type: 'ability', id }).map((k) => wires[k].action.id), out = on.concat(s.out.map((o) => o.slot.action.id).filter((x) => all.includes(x) && !on.includes(x)));
      return { rival: (out.length ? out : all.filter((x) => !isUltimate(id) || !isUltimate(x))).map(abilityName).join(', '), replaces: out.length > 0 }; },
    /* what a Save takes off the bar for the pick: the action its slot held, and each rival out of its own */
    gone: [s.was && d.action.id && keyOf(s.was.action) !== keyOf(d.action) ? s.was.action : null, ...s.out.map((o) => o.slot.action)].filter(Boolean).map((a) => actionName(a)),
    /* the pick casts on its own runes, another row on what a pick starts with */
    actionOf: (r) => (picked && r === picked ? d.action : startSupply(r.action, set.store)),
    /* the share of Health (or Mana) the slot's own first test uses it at */
    share: (kind) => { const c = d.conditions.find((x) => x.metric === (kind === 'drink' ? 'self_mana_pct' : 'self_hp_pct') && (x.op === 'lt' || x.op === 'lte')); return c && Number.isFinite(c.value) ? c.value : null; } };
}

function patchSide(host, ctx, q, s) {
  const row = q.hover || q.picked, pick = !!row && row === q.picked, a = row ? q.actionOf(row) : null, f = factsHtml(q, row, pick), wall = host.querySelector('.cfa-wall');
  if (wall.getAttribute('data-glow') !== f.glow) { drawFor(ctx.doc); wall.replaceChildren(alcove(WALL.w, WALL.h, f.glow)); attr(wall, 'data-glow', f.glow); }
  markup(host.querySelector('.cfa-big'), a ? actionIconHtml(ctx.glyphs, a.type === 'attack_with_item' && a.id === 'loaded' && q.facts.worn ? { type: a.type, id: q.facts.worn } : a) : '');
  text(host.querySelector('.cfa-name b'), f.name);
  text(host.querySelector('.cfa-name span'), f.sub);
  const facts = host.querySelector('.cfa-facts'), was = facts.getAttribute('data-for');
  markup(facts, f.html);
  if (was !== keyOf(a)) { facts.scrollTop = 0; attr(facts, 'data-for', keyOf(a)); }
  /* the pick's runes: another row's spell says its rune in the facts */
  markup(host.querySelector('.cfa-runes'), pick ? runesHtml(ctx, a, q.facts) : '');
  const c = pick || !row ? q.carry : null;
  markup(host.querySelector('.cfa-carry'), c ? '<div class="cfa-out">' + IK.sec(t('annex.ld_supplies')) + IK.btn(t('annex.ld_carry'), { act: 'cfg', link: true, attrs: { 'data-x': 'carry', 'data-item': c.id, 'data-focus': 'carry' } }) + '</div>'
    + '<div class="cfa-carry-l"><i role="img" data-hs-act="cfg-tip" data-tip="item.' + esc(c.id) + '" aria-label="' + esc(itemName(c.id)) + '">' + itemIconHtml(ctx.glyphs, c.id) + '</i><span>' + esc(t('annex.ld_in_bag')) + ' <b>' + whole(c.have) + '</b></span><span>' + esc(t('annex.ld_in_hunt')) + ' <b>' + whole(c.inHunt) + '</b></span></div>'
    + (c.wait ? '<small class="cfa-wait">' + esc(c.wait) + '</small>' : '') : '');
  cls(host.querySelector('.cfa-side'), 'is-hover', !!row && !pick);
}

/** Draw the window. `v`: its display scratch; `lastTab`: which list is on show. */
export function patchAction(host, ctx, v, lastTab) {
  const cs = ctx.character, s = draftOf(cs), on = !!editSet(cs) && s.open !== null && !!s.draft;
  if (!on) { if (!host.firstElementChild) text(host, t('controls.loading')); return; }
  if (!host.querySelector('.cfa')) {
    host.innerHTML = FRAME;
    /* a phone's details hold when it is used and its order too: one sheet says all of the pick (src/styles/phone-lists.css) */
    if (phoneLook(ctx.doc)) host.querySelector('.cfa-side').append(host.querySelector('.cfa-when'), host.querySelector('.cfa-prio'));
    attr(host.querySelector('.cfa-groups'), 'aria-label', t('configure.slots'));
    attr(host.querySelector('.cfa-list'), 'aria-label', t('configure.list'));
    host.querySelector('.cfa-foot').insertAdjacentHTML('beforeend', press('clear', 'ironhud.clear') + press('cancel', 'ironhud.discard') + press('save', 'ironhud.save', true));
  }
  const copy = holdCopy(cs, !!host.closest('.is-page')), changed = !!copy && copy.changed();
  /* a refusal is read on its own slot, under its own list */
  if (s.error && v.error !== s.error) { v.tab = null; v.hover = null; }
  v.error = s.error;
  const q = read(ctx, v, s, lastTab), d = s.draft, off = s.pending, list = host.querySelector('.cfa-list'), lit = ctx.doc.activeElement;
  if (off && lit && host.contains(lit)) v.focus = lit.getAttribute('data-focus') || v.focus;
  markup(host.querySelector('.cfa-groups'), groupsHtml(ctx, q.strip, s.open));
  markup(host.querySelector('.cfa-prio'), priorityHtml(q.strip, s.open));
  markup(host.querySelector('.cfa-tabs'), tabsHtml(q.tab, q.shown, v.all));
  const onBar = new Set(q.wires.filter((w, i) => w && i !== s.open).map((w) => keyOf(w.action)));
  patchList(list, ctx, { tab: q.tab, shown: q.shown, groups: q.strip.lanes, worn: q.facts.worn, pick: keyOf(d.action), onBar, outOf: (id) => { const o = q.rivalOf(id); return o.replaces ? o.rival : ''; }, empty: q.table.empty });
  const w = whenHtml(d, { risk: q.risk, note: q.note, bad: s.error && Number.isInteger(s.error.condition) ? s.error.condition : null, discipline: q.set.discipline });
  prop(host.querySelector('.cfa-when'), 'hidden', !d.action.id);
  markup(host.querySelector('.cfa-when-h'), w.head);
  markup(host.querySelector('.cfa-when ol'), w.list);
  /* another list or another slot starts at its top; a pick only comes into view. A condition more or less is other room for the list: it lets go of the
     height the shell fitted it to (window-fit.js), or it stood at one row over an empty half */
  const at = q.tab + '|' + s.open, room = at + '|' + d.conditions.length, now = room + '|' + keyOf(d.action);
  if (list.getAttribute('data-room') !== room) { attr(list, 'data-room', room); list.style.maxHeight = ''; redrawn(list); }
  if (v.seen !== now) { seePick(list, !v.seen || !v.seen.startsWith(at + '|')); v.seen = now; }
  patchSide(host, ctx, q, s);
  const say = host.querySelector('.cfa-say'), foot = (x) => host.querySelector('.cfa-foot [data-x="' + x + '"]');
  /* the X with changes asks, large, until the player answers or goes on (review 2026-12-31: a small gray "Unsaved Changes" blinked, and the X seemed dead) */
  if (s.ask) v.asked = s.open; else if (!changed || v.asked !== s.open) v.asked = null;
  const asks = changed && !s.msg && v.asked !== null && v.asked !== undefined;
  text(say, s.msg || (changed ? t(asks ? 'ironhud.save_ask' : 'ironhud.unsaved') : ''));
  cls(say, 'is-asked', asks);
  cls(say, 'is-bad', !!s.error);
  cls(say, 'is-ask', !s.msg && changed);
  for (const b of host.querySelectorAll('button, select, input')) prop(b, 'disabled', off || b.hasAttribute('data-off'));
  /* a page of Loadouts leaves without its change by Cancel; the window by its X, or by Discard once something changed */
  text(foot('cancel'), t(copy ? 'ironhud.discard' : 'controls.cancel'));
  prop(foot('cancel'), 'hidden', !!copy && !changed);
  prop(foot('clear'), 'hidden', !q.strip.wires[s.open]);
  prop(foot('save'), 'disabled', off || (!copy && !d.action.id));
  attr(foot('save'), 'data-idle', copy && !changed ? '' : null);   // a lesson points at Save only once there is something to save (launcher-coach.js)
  if (s.ask) { s.ask = false; answerShut(say, foot('save')); }
  if (!off && v.focus) { focusBack(host, ctx.doc, v.focus, s.open); v.focus = null; }
}

/* The X, Escape or the window's key with changes not saved: every try is answered as Supplies answers it (widgets/iron-bar.js asked), the words light up
   again and Save has the focus. */
function answerShut(say, save) {
  if (say.animate) say.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 220, iterations: 2, easing: 'steps(4)' });
  save.focus({ preventScroll: true });
}

/* a press that is off loses the keyboard's place: once the server has answered it goes back there, or to the open slot */
function focusBack(host, doc, key, open) {
  const at = doc.activeElement;
  if (at && at !== doc.body && !at.disabled) return;
  const to = [key, 'slot.' + open].map((k) => host.querySelector('[data-focus="' + k + '"]:not([disabled], [hidden])')).find(Boolean);
  if (to) to.focus();
}

/* ── THE TOOLTIPS ── */

/* does the choice of this box not fit it? A select scrolls nothing, so its words are measured in its own face. */
let pen = null;
function isCut(el) {
  const g = el.ownerDocument.defaultView.getComputedStyle(el), words = el.options[el.selectedIndex];
  pen = pen || el.ownerDocument.createElement('canvas').getContext('2d');
  pen.font = g.font;
  return !!words && pen.measureText(words.text).width + parseFloat(g.paddingLeft) + parseFloat(g.paddingRight) > el.clientWidth + 0.5;
}
const label = (words) => () => '<b class="hw-tip-name">' + esc(words) + '</b>';
/** @returns {[() => string, boolean]|null} what writes the tooltip, and whether it is only a name */
function tipOf(ctx, v, s, lastTab, key, el) {
  const dot = key.indexOf('.'), kind = dot < 0 ? key : key.slice(0, dot), id = key.slice(dot + 1), d = s.draft, cs = ctx.character, set = editSet(cs);
  if (kind === 'slot') {
    if (Number(id) === s.open) return null;   // the open slot's facts stand beside the list
    return [() => slotTip(ctx, readBar(cs, { slots: readStrip(cs, s, set.role, lastTab(), v.grp || s.grp).wires }, set), Number(id)), false];
  }
  if (kind === 'free') return [label(t('ironhud.slot_open')), true];
  if (kind === 'earlier' || kind === 'later') return [label(kind === 'earlier' ? t('ironhud.earlier') : t('ironhud.later')), true];
  if (kind === 'held') return [label(t('ironhud.on_bar')), true];
  if (kind === 'item') return [label(itemName(id)), true];
  if (kind === 'kw') { const c = statusCard(id); return [() => IK.tip({ name: c.name, sub: c.sub }, '<p>' + esc(c.lines[0]) + '</p>'), false]; }
  if (kind === 'cond') return d.conditions[Number(id)] && isCut(el) ? [() => condTip(d.conditions[Number(id)]), false] : null;
  if (kind === 'leave') return [() => IK.tip({ name: t('configure.leave') }, '<p>' + esc(t(runeSupplyOf(d.action).own.length ? 'configure.leave_tip' : 'configure.leave_off')) + '</p>'), false];
  const q = read(ctx, v, s, lastTab);
  if (kind === 'risk') return q.risk ? [() => IK.tip({ name: t('configure.risk') }, '<p>' + esc(t('configure.risk_tip')) + '</p>'), false] : null;
  if (kind === 'note') return q.note.k ? [() => IK.tip({ name: noteName(q.note) }, '<p>' + esc(q.note.text || t('configure.kept_tip')) + '</p>'), false] : null;
  return kind === 'rune' || kind === 'store' ? [() => runeTip(d.action, q.facts, id, kind === 'store'), false] : null;
}

/* ── THE PRESSES ── */

/* a share's gauge follows the pointer until it is let go; the page listens only while it does */
function dragGauge(ctx, cs, s, i, ev, el, repaint) {
  const c = s.draft.conditions[i], box = el.getBoundingClientRect(), doc = ctx.doc;
  if (!c || !(box.width > 0)) return;
  const to = (e) => {
    const n = within(c, Math.round(((e.clientX - box.left) / box.width) * (100 / DRAG_STEP)) * DRAG_STEP);
    if (s.draft && !s.pending && n !== c.value) { c.value = n; repaint(); }
  };
  const end = () => {
    for (const [type, fn] of [['pointermove', to], ['pointerup', end], ['pointercancel', end]]) doc.removeEventListener(type, fn);
    if (s.draft && s.draft.conditions[i] === c) { keepInHost(cs); repaint(); }
  };
  for (const [type, fn] of [['pointermove', to], ['pointerup', end], ['pointercancel', end]]) doc.addEventListener(type, fn);
  to(ev);
}

/* A new ability goes under every one already on the bar. Its + opens such a slot; on a bar whose last slots are full the only gap can stand before some of
   them, and it closes first. A slot emptied by Clear Slot keeps its place for the next pick (v.kept). */
function goUnder(cs, v, s, action) {
  const bar = hosted(cs), now = editBar(cs), last = now && abilitySlots(now).pop();
  if (tabOf(action) !== 'spells' || !bar || now[s.open] || v.kept === s.open || !(last > s.open)) return;
  const room = roomAtEnd(now);
  room.bar.forEach((w, i) => { if (w !== now[i]) bar.write(i, w); });
  openOther(cs, room.slot, 'spells');
}

/** A press, a key or a pointer: true or false when it is answered here, undefined for what today's window answers (a pick, a tab, a condition, Save). */
export function actAction(host, ctx, v, lastTab, action, ev, hit, repaint) {
  const cs = ctx.character, s = draftOf(cs);
  if (ev.type === 'mouseover' || ev.type === 'focusin') {
    if (!s.draft) return false;
    const on = ev.target.closest('[data-tip]'), key = on && host.contains(on) && (ev.type === 'mouseover' || on.matches(':focus-visible')) ? on.getAttribute('data-tip') : null;
    const tip = key ? tipOf(ctx, v, s, lastTab, key, on) : null;
    if (tip) showHtml(ctx.doc, on, 'cfa|' + key + '|' + s.open + '|' + JSON.stringify(s.draft), tip[0], tip[1]);
    const row = ev.target.closest('[data-x="pick"]'), k = row ? { type: row.getAttribute('data-type'), id: row.getAttribute('data-id') } : null;
    /* the list moved under a pointer that rests where it pressed: the facts stay the pick's (a fresh player, 2026-12-31: Full Circle picked, Reap read) */
    const rests = ev.type === 'mouseover' && !!v.at && ev.clientX === v.at[0] && ev.clientY === v.at[1];
    if (k && !rests && keyOf(v.hover) !== keyOf(k)) { v.hover = k; repaint(); }
    return false;
  }
  if (ev.type === 'mouseout' || ev.type === 'focusout') {
    const to = ev.relatedTarget, tipped = ev.target.closest('[data-tip]'), list = host.querySelector('.cfa-list');
    if (tipped && !tipped.contains(to)) hideTip(ctx.doc);
    /* between two rows the facts keep the last one; off the list they are the pick's again */
    if (v.hover && list.contains(ev.target) && !list.contains(to)) { v.hover = null; repaint(); }
    return false;
  }
  if (s.pending || !s.draft) return true;
  if (action === 'cfg-drag') { if (ev.type !== 'pointerdown' || ev.button) return false; dragGauge(ctx, cs, s, Number(hit.getAttribute('data-i')), ev, hit, repaint); return true; }
  if (ev.type === 'pointerdown' || action === 'cfg-list' || action === 'cfg-tip') return false;
  if (action === 'cfg-f' && ev.type === 'change' && hit.getAttribute('data-f') === 'value') {
    /* a typed value is kept inside its test's range, and the box says what was kept */
    const c = s.draft.conditions[Number(hit.getAttribute('data-i'))];
    if (c && metricOf(c).range) hit.value = String(/\d/.test(hit.value) ? within(c, hit.value, s.draft.action) : c.value);
    return undefined;
  }
  if (action !== 'cfg' || ev.type !== 'click') return undefined;
  const x = hit.getAttribute('data-x'), d = s.draft, store = (editSet(cs) || {}).store;
  hideTip(ctx.doc);
  v.at = x === 'pick' && ev.detail > 0 ? [ev.clientX, ev.clientY] : null;
  if (v.at) v.hover = null;
  if (x === 'slot') {
    const i = Number(hit.getAttribute('data-slot')), grp = hit.getAttribute('data-grp');
    v.grp = grp;
    if (i !== s.open) { v.kept = null; openOther(cs, i, ['food', 'drink'].includes(grp) ? 'food' : grp === 'ammo' ? 'ammo' : 'spells'); v.tab = null; v.hover = null; }
    repaint();
    return true;
  }
  /* a pick of another kind never takes the open slot's place: in an ability's slot, food did, while the strip had moved on to Food (player review 2026-12-23,
     T165). One the bar holds opens its own slot; any other takes a free one, where today's act then puts it. */
  if (x === 'pick' && d.action.id) {
    const a = { type: hit.getAttribute('data-type'), id: hit.getAttribute('data-id') };
    if (tabOf(a) === tabOf(d.action)) return undefined;
    const held = (editBar(cs) || []).findIndex((w) => w && keyOf(w.action) === keyOf(a)), i = held < 0 ? freeFor(cs, (editSet(cs) || {}).role, a) : held;
    /* the same list, which stays where it was pressed: another slot's would start at its top, under a pointer that never moved */
    if (i !== null) { openOther(cs, i, tabOf(a)); v.tab = null; v.hover = null; v.seen = tabOf(a) + '|' + i + '|'; }
    if (held < 0) { goUnder(cs, v, s, a); return undefined; }
    repaint();
    return true;
  }
  if (x === 'pick') { goUnder(cs, v, s, { type: hit.getAttribute('data-type'), id: hit.getAttribute('data-id') }); return undefined; }
  const bar = hosted(cs);
  if (x === 'cancel' && bar && bar.drop) bar.drop();
  /* emptied in the copy, under the list it stood in, and still the slot that is open */
  if (x === 'clear' && bar && bar.send) {
    const p = readStrip(cs, s, (editSet(cs) || {}).role, lastTab(), v.grp || s.grp), own = p.groups.find((g) => g.at.includes(s.open));
    if (own) v.grp = own.id;
    v.hover = null;
    v.focus = x;
    bar.write(s.open, null);
    v.kept = s.open;
    openOther(cs, s.open, p.kind);
    repaint();
    return true;
  }
  if (x === 'move') { moveSlot(cs, s.open, Number(hit.getAttribute('data-to')) - s.open, repaint); return true; }
  if (x === 'way') {
    const two = momentOf(d.action, d.conditions), to = hit.getAttribute('data-way') === 'ready' ? [] : two && !d.conditions.length ? two.conds : d.conditions;
    if (two) { d.conditions = to; keepInHost(cs); v.focus = hit.getAttribute('data-focus'); repaint(); }
    return true;
  }
  if (x === 'every') { v.all = !v.all; v.seen = null; repaint(); return true; }
  if (x !== 'rune' && x !== 'store' && x !== 'leave') return undefined;
  if (hit.getAttribute('aria-disabled') !== 'true') {
    const id = hit.getAttribute('data-' + x);
    d.action = withSupply(d.action, x === 'rune' ? { tick: id, on: !runeSupplyOf(d.action).own.includes(id) } : x === 'store' ? { store: id } : { onEmpty: runeSupplyOf(d.action).onEmpty === 'leave' ? 'store' : 'leave' }, store);
    keepInHost(cs);
    repaint();
  }
  return true;
}
