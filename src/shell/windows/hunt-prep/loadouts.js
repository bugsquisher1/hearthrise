// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-prep/loadouts.js — LOADOUTS (?ui=iron; the owner's leftover screens, 2026-12-22): HUNT PREP IN THE NEW INTERFACE.
//
// The hero stands on the boards once in each saved loadout; the picked one's gear, Action Bar and combat rules are under them, on one page. The page
// draws and asks: every press is Hunt Prep's own (./setups.js, ./builder.js, ./grid.js), so the copy, the one Save and the server's rules in a hunt are
// the ones it always had. Only this page's own:
//   an ask     Delete, Overwrite and changes not saved are asked in the foot; the header's presses wait for the answer
//   leaving    another loadout, New Loadout and closing ask first while the copy has changes (sc.leave; hunt-prep.js mayShutPrep)
//   the form   New Loadout is the same page dimmed over the gear and bar it will save; it stands by itself while nothing is saved
//   supplies   in a hunt, the bag's supplies and what the hunt holds, a page of its own behind Hunt Supplies
//   in use     in town the one in use is what it SAVED, gear and bar, whatever its hero wears (Unsaved Gear); in a hunt it is what the hunt plays
// Counts, gear, roles and readiness are the server's projection. Nothing here gates or spends.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import '../../../data/text/late/ironhud.js';
import '../../../data/text/late/estate.js';
import '../../../data/text/late/roads.js';
import { GOLD_FLOOR } from '../../../data/hunt-sessions.js';
import { ACTION_SET_LIMITS, HERO_DISTANCE, HUNT_STANCES } from '../../../data/rule-subjects.js';
import { heldDistance, maxDistance } from '../../../data/hunt-roles.js';
import { heroDye, heroSprite } from '../../../session/hero-look.js';
import { settingsOf } from '../../../session/hunt-sections.js';
import { openJobOf } from '../../../session/trade-sections.js';
import { lootRoomOf, presetsOf, setupSlotsOf } from '../../../session/item-sections.js';
import { levelOf, outfitOf } from '../../../session/character-sections.js';
import { SPIRIT_BLADES, SWORD_ALONE } from '../../../data/spirit-blades.js';
import { outfitSprite } from '../../../data/hunt-outfits.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, cls, markup, prop, text } from '../../../render/paint.js';
import { gold, whole, MINUS, capital } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { roleOfSet, weaponOfSet } from '../../bag-model.js';
import { barKind, addWeaponMoves } from '../../bar-assign.js';
import { huntSupplyRows } from '../../carry-in.js';
import { setupsOf } from '../../hunt-go.js';
import { refusalWords, runIntent } from '../../intent-words.js';
import { heroNameAt } from '../../setup-words.js';
import { nameKey } from '../../inline-name.js';
import { draftKey } from '../../prep-draft.js';
import { readinessOf } from '../../readiness.js';
import { roleName } from '../../role-name.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { loadoutName } from '../../widgets/iron-slots.js';
import { targetOptionsHtml } from '../../widgets/settings-intent.js';
import { figureHtml, paintFigures } from '../social-iron/figures.js';
import { drawFor } from '../town-iron/brush.js';
import { loadoutRack } from '../town-iron/loadout-rack.js';
import { hideTip, showHtml } from '../item-tip.js';
import { basicPress, draftDirty, dropDraft, gearOf, patchDraftTarget, pickSetup, readPicked, saveDraft as saveCopy } from './builder.js';
import { awayOf, changesOf, differs, freeTip, gearHtml, gearOfLoadout, gearTip, onHands, patchBar, readBar, slotTip } from './loadout-bar.js';
import { openChoice } from '../../company-chores.js';
import { firstFree, keepPick, midHuntUse, useSetup, sendName } from './setups.js';
import { outHunting } from '../../training-words.js';

const STANDS = ACTION_SET_LIMITS.presets;
/* the boards' height at each step of room (fit below), art px; the figures stand on the step's front */
const TALL = Object.freeze([56, 45, 45, 45]);
/* which weapons a combat role takes, for the role's tooltip */
/** @type {ReadonlyArray<[string, () => string]>} */
const WAYS = Object.freeze([['tank', () => t('annex.ld_arm_shield')], ['skirmisher', () => t('annex.ld_arm_javelin')], ['melee_dps', () => t('annex.ld_arm_melee')], ['ranger', () => t('annex.ld_arm_shoots')], ['mage', () => t('annex.ld_arm_casts')],
  ['healer', () => t('annex.ld_arm_restoration')]]);
const ARMS = Object.freeze(['shield', ...(SWORD_ALONE.archived ? [] : ['sword']), 'dual_axe', 'club', 'scythe', SPIRIT_BLADES.key, 'javelin', 'ranged', 'crossbow', 'destruction', 'grimoire', 'restoration']);
const SHORT = Object.freeze({ loading: () => t('annex.ld_rd_loading'), weapon: () => t('annex.ld_rd_weapon'), ammo: () => t('annex.ld_rd_ammo'), stamina: () => t('annex.ld_rd_stamina'),
  food_weak: () => t('annex.ld_rd_food_weak') });

/* ── WHAT IS SO: the hero's loadouts, the picked one, and what the page is asking ── */
function readOf(ctx, sc, repaint) {
  const cs = ctx.character, set = settingsOf(cs), saved = presetsOf(cs), hunting = outHunting(cs), inUse = set ? set.preset : null;
  keepPick(sc, saved, inUse);
  const rowOf = (n) => (saved || []).find((p) => p.preset === n) || null;
  /* the one in use stands on the boards too when the server keeps no loadout for it, except in town with none saved: there the form asks for the first */
  const list = !saved ? [] : (setupsOf(cs) || []).filter((x) => rowOf(x.preset) || hunting || saved.length)
    .map((x) => ({ preset: x.preset, name: rowOf(x.preset) || saved.length ? loadoutName(x.name) : t('annex.ld_n', { n: x.preset + 1 }), role: (!(hunting && x.inUse) && roleOfSet((rowOf(x.preset) || {}).gear)) || x.role, wears: x.role, row: rowOf(x.preset), inUse: x.inUse }));
  const slots = setupSlotsOf(cs), count = Math.min(slots ? slots.count : 0, STANDS), full = !!saved && firstFree(saved) >= count;
  const form = !!saved && !!slots && !hunting && !full && (sc.adding || !saved.length);
  const at = form ? list.length : list.findIndex((x) => x.preset === sc.picked), on = form ? null : list[at] || null;
  /* THE ONE IN USE. In town it is what it saved: its gear, and its own bar when that is another weapon type's than its hero wears (builder.js viewOf).
     In a hunt it is what the hunt plays, and unsaved only then: the hunt's end saves its own weapon type (1794-setup-keeps-gear.sql) */
  const mine = !!on && isWorn(on), other = mine && !!on.row.discipline && !!set.discipline && on.row.discipline !== set.discipline;
  sc.apart = other && !hunting;
  const { view, reading } = readPicked(ctx, sc, repaint);
  const own = form || !on || !on.row || (mine && hunting), worn = gearOfLoadout(cs, null, true);
  const gear = own ? worn : onHands(gearOfLoadout(cs, on.row, false), worn), changes = own || hunting ? [] : changesOf(gear, worn), unsaved = mine && (hunting ? other : differs(gear, worn));
  return { cs, set, saved, hunting, inUse, view, reading, list, slots, count, full, form, at, on, dirty: !form && draftDirty(sc),
    gear, changes, unsaved, away: awayOf(cs, gear, changes, (n) => heroNameAt(ctx, n)), next: saved ? firstFree(saved) + 1 : 1 };
}
const lookFor = (s, x) => {
  const outfit = outfitOf(s.cs);
  return { sprite: (x.inUse && x.role === x.wears) || !x.role ? heroSprite(s.cs) : outfitSprite(outfit && outfit.worn, x.role, weaponOfSet((x.row || {}).gear)), dye: heroDye(s.cs) };
};
/* the loadout in use, its own gear on: after a swap in a hunt the bar alone is its (setups.js midHuntUse) */
const isWorn = (x) => x.inUse && !!x.row && x.row.wearing !== false;
/* the gear drawn is what the hero wears or goes back to: New Loadout's, and the one in use, in town. Another loadout's is changed once it is equipped */
const wears = (s) => !s.hunting && (s.form || (!!s.on && isWorn(s.on)));
const asking = (sc, s) => (sc.leave && s.dirty ? 'leave' : s.on && sc.arming === s.on.preset ? 'delete' : sc.armingEquipped && s.on ? 'overwrite' : '');

/* ── THE BOARDS ── */
function standsHtml(s) {
  let h = '';
  for (let i = 0; i < STANDS; i++) {
    const x = s.list[i], next = i === s.list.length && !s.full;
    const bar = !!x && !!x.row && x.row.wearing === false;   // a swap in a hunt moved the bar alone
    h += x ? '<button type="button" class="ld-stand" data-hs-act="pick" data-preset="' + x.preset + '"' + (x.inUse ? ' data-tip="' + (bar ? 'bar-only' : 'in-use') + '"' : '') + '>' + figureHtml(lookFor(s, x), { cls: 'ld-hero' })
        + (x.inUse ? '<em>' + esc(t(bar ? 'annex.ld_bar_only' : 'annex.ld_in_use')) + '</em>' : '') + '<span>' + esc(x.name) + '</span></button>'
      : next ? '<button type="button" class="ld-stand is-new" data-hs-act="new" data-tip="new"' + (s.form ? '' : ' data-coach-hook="setup-save"') + ' aria-label="' + esc(t('annex.ld_new')) + '"><span>' + esc(t('annex.ld_new_s')) + '</span></button>'
        : '<span class="ld-stand is-none"><span>' + esc(t('annex.ld_empty')) + '</span></span>';
  }
  return h;
}
function patchRack(host, ctx, sc, s, low) {
  const doc = ctx.doc, wall = host.querySelector('.ld-wall'), stands = host.querySelector('.ld-stands'), sig = [TALL[low], s.at, s.list.length, s.full].join('|');
  if (wall.getAttribute('data-sig') !== sig) {
    attr(wall, 'data-sig', sig);
    drawFor(doc);
    wall.replaceChildren(loadoutRack(TALL[low], { picked: s.at, kits: s.list.length, spare: !s.full, stands: STANDS }));
  }
  if (markup(stands, standsHtml(s))) paintFigures(stands, doc);
  Array.from(stands.children).forEach((b, i) => {
    cls(b, 'is-on', i === s.at);
    if (b.tagName !== 'BUTTON') return;
    const fresh = b.classList.contains('is-new'), off = sc.pending || (fresh && (s.hunting || !s.saved || !s.slots));
    attr(b, 'aria-pressed', String(i === s.at));
    prop(b, 'disabled', off);
    attr(b, 'data-off-why', fresh && s.hunting ? t('annex.ld_town') : null);
  });
}

/* PARTY READINESS: one row a hero, the first thing it is short of; the checklist is its tooltip. A bar of another weapon type (readiness.js) reads as the press that
   mends it: Add Abilities, for that hero */
function shortWord(cs, r) {
  if (r.ready) return t(openJobOf(cs) ? 'ironhud.now_working' : 'annex.ld_ok');   // its job holds the hunt back
  const c = r.checks.find((x) => !x.ok), room = lootRoomOf(cs);
  return !c ? t('annex.ld_rd_other') : c.id === 'bag' ? t(room && room.full ? 'annex.ld_rd_bag_full' : 'annex.ld_rd_bag') : (SHORT[c.id] || (() => t('annex.ld_rd_other')))();
}
const readyHtml = (ctx, sc) => IK.sec(t('annex.ld_ready')) + ctx.peers().map((cs) => {
  const r = readinessOf(cs), c = r.checks.find((x) => !x.ok), bar = !!c && c.id === 'bar';
  return IK.row(r.name, bar ? IK.btn(t('prep.add_abilities'), { link: true, act: 'ld-moves', off: sc.pending, attrs: { 'data-slot': cs.slot } }) : shortWord(cs, r), { html: bar, tone: !r.ready ? 'loss' : openJobOf(cs) ? '' : 'gain', attrs: { 'data-hs-act': 'ld-tip', 'data-tip': 'ready.' + cs.slot } });
}).join('');
/* a readiness line is "Label: value" (prep.ready_*): the two halves of a row, or a line alone */
function checkRow(c) {
  const at = c.text.indexOf(': ');
  return at > 0 ? IK.row(c.text.slice(0, at), capital(c.text.slice(at + 2)), c.ok ? {} : { tone: 'loss' }) : '<p' + (c.ok ? '' : ' class="is-short"') + '>' + esc(c.text) + '</p>';
}

/* ── THE PICKED ONE: its name, its role, what can be done to it ── */
function headHtml(sc, s) {
  const held = sc.pending || !!asking(sc, s), x = s.on;
  if (s.form) return '<label class="ld-name-l" for="ld-new-name">' + esc(t('annex.ld_name')) + '</label><span class="ld-well"><input type="text" id="ld-new-name" class="hw-preset-name" maxlength="24" autocomplete="off" data-hs-act="preset-name" placeholder="'
    + esc(t('annex.ld_n', { n: s.next })) + '"></span>';
  if (!x) return '<p class="ld-quiet">' + esc(t('annex.ld_all_loading')) + '</p>';
  if (sc.naming === x.preset) return '<span class="ld-well"><input type="text" class="ld-rename" maxlength="24" autocomplete="off" data-hs-act="ld-name" value="' + esc(x.name) + '" aria-label="' + esc(t('annex.ld_name')) + '"></span>'
    + IK.btn(t('controls.cancel'), { act: 'ld-unname' }) + IK.btn(t('controls.rename'), { act: 'ld-named' });
  /* what stands beside the name: a sold or an absent piece, what Equip Loadout would change; on the one in use, that its hero wears something not saved
     in it (1794-setup-keeps-gear.sql) */
  const n = s.changes.length, gone = Object.keys(s.away).length, at = { 'data-preset': x.preset }, sold = !!x.row && x.row.gone.length > 0;
  const [tipOf, said] = s.unsaved ? ['in-use', t('annex.ld_unsaved')] : sold ? ['sold', t('annex.ld_sold')] : gone ? ['away', t('annex.ld_away', { count: gone })] : ['', n ? t('annex.ld_changes', { count: n }) : ''];
  const town = s.hunting ? { 'data-off-why': t('annex.ld_town') } : {};
  return '<h3 class="ld-name">' + esc(x.name) + '</h3>' + (x.role ? '<span class="ld-role" data-hs-act="ld-tip" data-tip="role" tabindex="0">' + esc(roleName(x.role)) + '</span>' : '')
    + '<span class="ld-note' + (tipOf === 'sold' || tipOf === 'away' ? ' is-short' : '') + '"' + (tipOf ? ' data-hs-act="ld-tip" data-tip="' + tipOf + '"' : '') + '>' + esc(said) + '</span>'
    + (!x.row ? '' : IK.btn(t('controls.rename'), { act: 'ld-rename', off: held })
      + (isWorn(x) && !s.unsaved && !sold ? '' : IK.btn(t('annex.ld_overwrite'), { act: 'use-equipped', off: held || s.hunting, attrs: { 'data-tip': 'overwrite', ...town } }))
      + (x.inUse ? '' : IK.btn(t('controls.delete'), { act: 'delete', off: held, attrs: at })));
}

/* ── THE COMBAT RULES: built once, patched, so a field under the caret is never redrawn ── */
const group = (cl, title, inner, tip) => '<div class="' + cl + '"><h4' + (tip ? ' data-hs-act="ld-tip" data-tip="' + tip + '"' : '') + '>' + esc(title) + '</h4><div class="ld-line"' + (tip ? ' data-hs-act="ld-tip" data-tip="' + tip + '"' : '') + '>' + inner + '</div></div>';
function rulesHtml() {
  const step = (by, sign, label) => IK.btn(sign, { act: 'd-dist', cls: 'ld-step', attrs: { 'data-val': by, 'data-tip': 'distance', 'aria-label': t(label) } });
  return group('ld-target', t('prep.target'), '<select class="hh-select" data-hs-act="d-target" aria-label="' + esc(t('prep.target')) + '">' + targetOptionsHtml() + '</select>')
    + group('ld-style', t('prep.stance'), Object.entries(HUNT_STANCES).map(([id, x]) => IK.btn(x.label, { act: 'd-stance', attrs: { 'data-val': id, 'data-tip': 'style.' + id, 'aria-pressed': 'false' } })).join(''))
    + group('ld-move', t('annex.ld_movement'), IK.btn(t('prep.chase'), { act: 'd-chase', attrs: { 'data-tip': 'chase', 'aria-pressed': 'false' } }))
    + group('ld-far', t('prep.distance'), step(-1, MINUS, 'prep.closer') + '<output class="ld-dist" data-hs-act="ld-tip" data-tip="distance"></output>' + step(1, '+', 'prep.farther'), 'distance')
    + group('ld-gold', t('annex.ld_reserve'), '<label class="ld-well"><input type="text" inputmode="numeric" autocomplete="off" data-hs-act="d-gold" data-tip="reserve" aria-label="' + esc(t('annex.ld_reserve')) + '"><small>' + esc(t('prep.gold_word')) + '</small></label>', 'reserve');
}
function patchRules(host, ctx, sc, s) {
  if (!host.firstChild) markup(host, rulesHtml());
  const d = sc.draft, off = sc.pending || s.form, blank = (v) => !d || v === null;   // under New Loadout they are what it will save, not a thing to change
  patchDraftTarget(host.querySelector('select'), d, off, s.cs);
  for (const b of host.querySelectorAll('[data-hs-act="d-stance"]')) { attr(b, 'aria-pressed', String(!!d && d.stance === b.getAttribute('data-val'))); prop(b, 'disabled', off || blank(d && d.stance)); }
  const chase = host.querySelector('[data-hs-act="d-chase"]');
  attr(chase, 'aria-pressed', String(!!d && d.chase === true));
  prop(chase, 'disabled', off || blank(d && d.chase));
  sc.role = s.on ? s.on.role : s.set ? s.set.role : null;   // the picked loadout's, which its Distance is held to (builder.js: a press on a step)
  const dist = d ? heldDistance(sc.role, d.distance) : null;
  for (const b of host.querySelectorAll('.ld-step')) { const to = d ? dist + Number(b.getAttribute('data-val')) : 0; prop(b, 'disabled', off || blank(d && d.distance) || to < HERO_DISTANCE.min || to > maxDistance(sc.role)); }
  text(host.querySelector('.ld-dist'), blank(dist) ? '' : String(dist));
  const g = host.querySelector('.ld-gold input');
  prop(g, 'disabled', off || blank(d && d.goldFloor));
  if (!blank(d && d.goldFloor) && ctx.doc.activeElement !== g) prop(g, 'value', whole(d.goldFloor));
}

/* ── THE FOOT: one line of what is so, then the presses. One is lit: what the player came for ── */
function footHtml(sc, s) {
  const x = s.on, ask = asking(sc, s), P = (words, o) => IK.btn(words, { ...o, off: sc.pending || o.off }), say = (words, tone = '') => '<p class="ld-say' + tone + '" role="status" aria-live="polite">' + esc(words) + '</p>';
  const cancel = (act) => P(t('controls.cancel'), { act });
  if (sc.page === 'supplies' && s.hunting) return say(sc.msg) + P(t('controls.back'), { act: 'ld-back' });
  if (s.form) return say(sc.msg || t('annex.ld_saves_line')) + (s.saved.length ? cancel('ld-noform') : '') + P(t('annex.ld_save_new'), { act: 'save-new', primary: true, attrs: { 'data-coach-hook': 'setup-save' } });
  if (!x) return say(sc.msg);
  if (ask === 'delete') return say(t('annex.ld_delete_ask', { name: x.name }), ' is-ask') + cancel('keep') + P(t('controls.delete'), { act: 'delete', primary: true, attrs: { 'data-preset': x.preset } });
  if (ask === 'overwrite') return say(t('annex.ld_overwrite_ask', { name: x.name }), ' is-ask') + cancel('keep-equipped') + P(t('annex.ld_overwrite'), { act: 'use-equipped', primary: true });
  if (ask === 'leave') return say(t('annex.ld_leave_ask', { name: x.name }), ' is-ask') + cancel('ld-stay') + P(t('ironhud.discard'), { act: 'ld-discard' }) + P(t('prep.save'), { act: 'ld-save-go', primary: true, off: sc.stale });
  const swap = s.hunting && !x.inUse ? midHuntUse(x.row, s.inUse, s.set) : null, arm = x.row && ARMS.includes(x.row.discipline) ? x.row.discipline : 'other';
  /* gear that is not at hand: the first piece and where it is; the rest are marked on their sockets */
  const [lacks] = Object.values(s.away), worn = isWorn(x);
  const requires = swap && !swap.ok ? t('annex.ld_requires', { weapon: t('annex.ld_arm_' + arm) }) : lacks ? t('annex.ld_away_line', { item: lacks.name, where: lacks.where }) : '';
  const words = sc.msg ? [sc.msg] : s.reading === 'refused' ? [refusalWords(sc.read.error), ' is-bad'] : s.reading ? [t('annex.ld_loading')] : sc.stale ? [t('prep.changed'), ' is-bad'] : s.dirty ? [t('ironhud.unsaved')]
    : requires && !worn ? [requires, ' is-bad'] : s.hunting ? [t('annex.ld_town')] : s.full && s.saved.length ? [t('annex.ld_full', { n: s.count })] : [''];
  /* the one in use has its saved gear to put back on while its hero wears something else; never the lit press: the change was the player's own */
  const wear = worn ? s.changes.length > 0 && !s.dirty : !x.inUse || (!!x.row && !s.hunting);
  return say(...words) + (s.hunting ? P(t('annex.ld_supplies'), { act: 'ld-supplies' }) : '')
    + (sc.stale ? P(t('prep.load_again'), { act: 'load-again' }) : s.dirty ? P(t('annex.ld_revert'), { act: 'load-again' }) : '')
    + P(t('prep.save'), { act: 'save', off: !s.dirty || sc.stale, primary: (!wear || !!lacks) && s.dirty && !sc.stale })
    + (!wear ? '' : s.hunting ? P(t('annex.ld_swap'), { act: 'apply', primary: swap.ok && !s.dirty, off: !swap.ok || s.dirty, attrs: { 'data-preset': x.preset, 'data-off-why': requires || (s.dirty ? t('annex.ld_save_first') : null) } })
      : s.dirty ? P(t('annex.ld_save_equip'), { act: 'save-use', primary: !sc.stale && !lacks, off: sc.stale || !!lacks, attrs: { 'data-off-why': requires || null } })
        : P(t('annex.ld_equip'), { act: 'apply', primary: !worn && !s.reading && !lacks, off: !!s.reading || !!lacks, attrs: { 'data-preset': x.preset, 'data-off-why': requires || null } }));
}

/* ── HUNT SUPPLIES: what the bag and the hunt hold, side by side; Carry brings the bag's (../../carry-in.js) ── */
function suppliesHtml(ctx, sc) {
  const list = huntSupplyRows(ctx.character);
  if (!list.length) return IK.sec(t('annex.ld_supplies')) + '<p class="ld-quiet">' + esc(t('annex.ld_no_supplies')) + '</p>';
  return IK.sec(t('annex.ld_supplies')) + '<div class="ld-sup-head"><span></span><span></span><span>' + esc(t('annex.ld_in_bag')) + '</span><span>' + esc(t('annex.ld_in_hunt')) + '</span></div><ul>' + list.map((r) => {
    const k = barKind(r.id), idle = !r.named && (k === 'food' || k === 'drink'), at = { 'data-item': r.id };
    return '<li class="ld-sup-row"><span class="ik-sock" data-hs-act="ld-tip" data-tip="item.' + esc(r.id) + '">' + itemIconHtml(ctx.glyphs, r.id) + '</span><span><b>' + esc(itemName(r.id)) + '</b>' + (r.wait || idle ? '<small>' + esc(r.wait || t('annex.ld_not_on_bar')) + '</small>' : '')
      + '</span><span>' + whole(r.have) + '</span><span>' + whole(r.inHunt) + '</span><span class="ld-sup-do">' + (idle ? IK.btn(t('annex.ld_to_bar'), { act: 'carry-bar', off: sc.pending, attrs: at }) : '') + (r.max ? IK.btn(t('annex.ld_carry'), { act: 'carry', off: sc.pending, attrs: at }) : '') + '</span></li>';
  }).join('') + '</ul>';
}

/* ── THE PAGE ── */
const PAGE = '<div class="ld"><div class="ld-rack"><div class="ld-wall" aria-hidden="true"></div><div class="ld-stands"></div><section class="ld-ready"></section></div>'
  + '<div class="ld-mid"><div class="ld-page"><header class="ld-head"></header><div class="ld-gear"></div><div class="ld-barwrap"><div class="ld-bar"></div><div class="ld-edits"></div></div><div class="ld-rules"></div></div>'
  + '<section class="ld-sup" hidden></section></div><footer class="ld-foot"></footer></div>';

/* AN ANSWER LEAVES ONCE THE COPY MOVES ON: "Saved Packs" is not said over a bar changed after it */
function agesMsg(sc) {
  const key = sc.draft ? draftKey(sc.draft) : '';
  if (sc.saidAt !== key && sc.saidMsg === sc.msg && !sc.pending) sc.msg = '';
  sc.saidAt = key; sc.saidMsg = sc.msg;
}

/** Draw the page into `host`; `repaint` draws the window again. */
export function patchLoadouts(host, ctx, sc, repaint) {
  if (!host.querySelector('.ld')) markup(host, PAGE);
  const root = host.querySelector('.ld'), s = readOf(ctx, sc, repaint), q = (c) => root.querySelector(c), sup = sc.page === 'supplies' && s.hunting;
  agesMsg(sc);
  cls(root, 'is-form', s.form);
  cls(root, 'is-pending', sc.pending);
  /* under New Loadout the bar and the rules are what it will save (patchRules), not a thing to change */
  for (const c of ['.ld-bar', '.ld-rules']) attr(q(c), 'inert', s.form ? '' : null);
  cls(root, 'is-supplies', sup);
  prop(q('.ld-sup'), 'hidden', !sup);
  markup(q('.ld-ready'), readyHtml(ctx, sc));
  if (sup) markup(q('.ld-sup'), suppliesHtml(ctx, sc));
  else {
    markup(q('.ld-head'), headHtml(sc, s));
    sc.unnamed = s.form ? t('annex.ld_n', { n: s.next }) : '';   // what a loadout saved with no name is called (setups.js saveNew)
    const field = q('.ld-head .hw-preset-name');
    if (field) prop(field, 'disabled', sc.pending);
    markup(q('.ld-gear'), gearHtml(ctx, s.gear, s.changes, s.away, wears(s)));
    const bar = readBar(s.cs, sc.draft, s.view);
    patchBar(q('.ld-bar'), ctx, bar, sc.drag, sc.pending || !sc.draft);
    cls(q('.ld-barwrap'), 'is-named-long', bar.groups[bar.groups.length - 1].id === 'group_support_attack');
    const bp = basicPress(s.view, sc.draft, gearOf(s.cs, sc)), off = sc.pending || !sc.draft;
    markup(q('.ld-edits'), s.form ? '' : IK.btn(t('annex.ld_basic'), { act: 'basic', link: true, off: off || bp.off, cls: bp.lead ? 'is-lead' : '', attrs: { 'data-tip': 'basic', 'data-off-why': bp.off && sc.draft ? t('prep.basic_none') : null } })
      + IK.btn(t('controls.sort'), { act: 'sort', link: true, off, attrs: { 'data-tip': 'sort' } }) + IK.btn(t('controls.clear'), { act: 'clear', link: true, off, attrs: { 'data-tip': 'clear' } }));
    patchRules(q('.ld-rules'), ctx, sc, s);
  }
  markup(q('.ld-foot'), footHtml(sc, s));
  fit(root, (low) => patchRack(root, ctx, sc, s, low));
}

/* NO ROW IS CUT: on a low screen, and in a hunt where the window hangs under the plate, the boards show the heroes to the waist, then the rows close up
   (src/styles/iron-loadouts.css [data-low]). Measured once a room, so nothing moves under the pointer. */
function fit(root, rack) {
  const box = root.closest('.hs-win-body') || root.parentElement, room = box.clientHeight + 'x' + box.clientWidth;
  let low = Number(root.getAttribute('data-low')) || 0;
  if (root.getAttribute('data-room') !== room || !root.hasAttribute('data-low')) {
    for (low = 0; low < TALL.length; low++) { attr(root, 'data-low', String(low)); if (box.scrollHeight <= box.clientHeight + 1) break; }
    low = Math.min(low, TALL.length - 1);
    attr(root, 'data-room', box.clientHeight + 'x' + box.clientWidth);
  }
  rack(low);
}

/* ── WHAT A THING MEANS ── */
const tip = (name, sub, rows) => IK.tip({ name, sub }, rows.map(([k, v, o]) => IK.row(k, v, o || {})).join(''));
const moved = (pm) => { const by = Math.round((pm - 1000) / 10); return by ? (by > 0 ? '+' : MINUS) + Math.abs(by) + '%' : t('annex.ld_normal'); };
function tipFor(ctx, sc, s, el, key) {
  const [kind, id] = key.split('.'), only = s.hunting ? [[t('annex.ld_when'), t('annex.ld_in_town'), { tone: 'loss' }]] : [], saves = [t('annex.ld_saves'), t('annex.ld_saves_v')];
  if (kind === 'gear') return gearTip(ctx, el, s.gear, id, s.changes, s.away);
  if (kind === 'slot') return () => slotTip(ctx, readBar(s.cs, sc.draft, s.view), Number(id));
  if (kind === 'free') return () => freeTip(readBar(s.cs, sc.draft, s.view), id);
  if (kind === 'item') return () => tip(itemName(id), '', huntSupplyRows(s.cs).filter((r) => r.id === id).flatMap((r) => [[t('annex.ld_in_bag'), whole(r.have)], [t('annex.ld_in_hunt'), whole(r.inHunt)]]));
  if (kind === 'ready') {
    const cs = ctx.peers().find((c) => String(c.slot) === id), r = cs && readinessOf(cs), lv = cs && levelOf(cs);
    return r ? () => IK.tip({ name: r.name, sub: lv ? t('annex.ld_level', { n: lv.level }) : '' }, r.checks.map(checkRow).join('')) : null;
  }
  if (kind === 'style') return HUNT_STANCES[id] ? () => tip(HUNT_STANCES[id].label, t('prep.stance'), [[t('estate.damage_dealt'), moved(HUNT_STANCES[id].dealt)], [t('roads.fx_taken'), moved(HUNT_STANCES[id].taken)]]) : null;
  if (kind === 'role') return () => tip(t('annex.ld_role'), t('annex.ld_role_sub'), WAYS.map(([r, w]) => [roleName(r), w()]));
  if (kind === 'new') return () => tip(t('annex.ld_new'), '', [saves, [t('annex.ld_cost'), t('annex.ld_free')], [t('annex.ld_limit'), whole(s.count)]].concat(only));
  if (kind === 'overwrite') return () => tip(t('annex.ld_overwrite'), s.on ? s.on.name : '', [saves].concat(only));
  if (kind === 'sold') return () => tip(s.on ? s.on.name : t('annex.ld_sold'), '', [[t('annex.ld_sold'), t('annex.ld_sold_v')]]);
  if (kind === 'away') return () => tip(s.on ? s.on.name : '', '', Object.values(s.away).map((a) => [a.name, a.where, { tone: 'loss' }]));
  if (kind === 'in-use') { const x = s.list.find((k) => k.inUse); return () => tip(t('annex.ld_in_use'), x ? x.name : '', [[t('annex.ld_gear'), t('annex.ld_gear_v')], [t('annex.ld_other'), t('annex.ld_other_v')]]); }
  if (kind === 'bar-only') return () => tip(t('annex.ld_bar_only'), s.on ? s.on.name : '', [[t('annex.ld_in_use'), t('annex.ld_bar_only_v')]]);
  if (kind === 'basic') return () => tip(t('annex.ld_basic'), s.on ? basicPress(s.view, sc.draft, gearOf(s.cs, sc)).weapon : '', [[t('annex.ld_replaces'), t('annex.ld_replaces_v')]]);
  if (kind === 'sort') return () => tip(t('controls.sort'), '', [[t('annex.ld_sort'), t('annex.ld_sort_v')]]);
  if (kind === 'clear') return () => tip(t('controls.clear'), '', [[t('annex.ld_clears'), t('annex.ld_clears_v')]]);
  if (kind === 'chase') return () => tip(t('prep.chase'), '', [[t('roads.on'), t('prep.chase_on')]].concat(sc.draft && sc.draft.distance !== null ? [[t('roads.off'), t('prep.chase_off', { count: heldDistance(sc.role, sc.draft.distance) })]] : []));
  if (kind === 'distance') return () => tip(t('prep.distance'), '', [[t('annex.ld_tiles'), sc.draft && sc.draft.distance !== null ? whole(heldDistance(sc.role, sc.draft.distance)) : ''], [t('annex.ld_most'), whole(maxDistance(sc.role))]]);
  if (kind === 'reserve') return () => tip(t('annex.ld_reserve'), '', [[t('annex.ld_reserve_buys'), t('annex.ld_reserve_v')], [t('annex.ld_most'), gold(GOLD_FLOOR.max)]]);
  return null;
}

/* ── THE PRESSES THAT ARE THIS PAGE'S OWN ── */
const settle = (sc) => { sc.leave = null; sc.naming = null; sc.page = ''; sc.msg = ''; };
/* where the player was going when the changes were asked about */
function goOn(ctx, sc, to) {
  settle(sc);
  if (to.to === 'close') { dropDraft(sc); ctx.wm.close('hunt-prep'); return; }
  dropDraft(sc);
  sc.adding = to.to === 'new';
  const set = settingsOf(ctx.character);
  pickSetup(sc, to.to === 'new' ? (set ? set.preset : sc.picked) : to.preset);
}
const focusOn = (host, what, all) => { const f = host.querySelector(what); if (f && !f.disabled) { f.focus(); if (all) f.select(); } };

/** A press, a key or a pointer. True or false when it is answered here; undefined: Hunt Prep's own acts have it. */
export function actLoadouts(host, ctx, sc, action, ev, el, repaint) {
  const cs = ctx.character, click = ev.type === 'click';
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  if (ev.type === 'mouseover') {
    const on = ev.target && ev.target.closest ? ev.target.closest('[data-tip]') : null, key = on && host.contains(on) ? on.getAttribute('data-tip') : null;
    if (!key || on.disabled || (sc.drag && sc.drag.on)) return false;
    const s = readOf(ctx, sc, repaint), html = tipFor(ctx, sc, s, on, key);
    if (html) showHtml(ctx.doc, on, 'ld|' + key + '|' + sc.picked + '|' + (sc.draft ? draftKey(sc.draft) : '') + '|' + s.hunting, html);
    return false;
  }
  /* a press on its gear opens that slot in the Inventory (2026-12-24: it answered none) */
  if (action === 'ld-tip') {
    const slot = /^gear\.(.+)$/.exec(el.getAttribute('data-tip') || ''), key = ev.type === 'keydown' && (ev.key === 'Enter' || ev.key === ' ');
    if (!slot || !(click || key) || !wears(readOf(ctx, sc, repaint))) return click;
    if (key) ev.preventDefault();
    hideTip(ctx.doc, true);
    openChoice(ctx, { place: { slot: slot[1] } }, null);
    return true;
  }
  if (action === 'ld-name') {
    const k = nameKey(ev);
    if (!k) return false;
    const preset = sc.naming, name = el.value;
    sc.naming = null;
    repaint();
    if (k === 'commit') sendName(ctx, sc, repaint, preset, name);
    return true;
  }
  /* with none saved the form is all there is: Escape shuts the window, as anywhere */
  if (action === 'preset-name') return nameKey(ev) === 'cancel' && !(presetsOf(cs) || []).length ? false : undefined;
  if (action === 'd-gold' && ev.type === 'change') { el.value = el.value.replace(/[^0-9]/g, ''); return undefined; }
  if (!click) return undefined;
  hideTip(ctx.doc, true);
  const s = readOf(ctx, sc, repaint), x = s.on;
  const go = (to) => { if (s.dirty) { settle(sc); sc.leave = to; } else goOn(ctx, sc, to); repaint(); };
  switch (action) {
    case 'pick': {
      const preset = Number(el.getAttribute('data-preset'));
      sc.arming = null; sc.armingEquipped = false;
      if (preset === sc.picked && !s.form) { pickSetup(sc, preset); settle(sc); repaint(); } else go({ to: 'pick', preset });
      return true;
    }
    case 'new':
      sc.arming = null; sc.armingEquipped = false;
      if (!s.form) go({ to: 'new' });
      focusOn(host, '.hw-preset-name');
      return true;
    case 'ld-noform': sc.adding = false; sc.msg = ''; repaint(); return true;
    case 'ld-rename': sc.msg = ''; sc.naming = x ? x.preset : null; repaint(); focusOn(host, '.ld-rename', true); return true;
    case 'ld-unname': sc.naming = null; repaint(); return true;
    case 'ld-named': {
      const f = host.querySelector('.ld-rename'), preset = sc.naming;
      sc.naming = null;
      repaint();
      if (f) sendName(ctx, sc, repaint, preset, f.value);
      return true;
    }
    case 'ld-stay': sc.leave = null; repaint(); return true;
    case 'ld-discard': if (sc.leave) goOn(ctx, sc, sc.leave); repaint(); return true;
    case 'ld-save-go': {
      const to = sc.leave;
      sc.leave = null;
      saveCopy(ctx, sc, repaint, false).then((r) => { if (to && r && r.ok) { goOn(ctx, sc, to); repaint(); } });
      return true;
    }
    case 'ld-moves': {
      const to = ctx.peers().find((c) => String(c.slot) === el.getAttribute('data-slot'));
      if (to) runIntent(sc, repaint, () => addWeaponMoves(to), t('prep.saving'), () => '', to);
      return true;
    }
    case 'ld-supplies': sc.page = 'supplies'; sc.msg = ''; repaint(); return true;
    case 'ld-back': sc.page = ''; sc.msg = ''; repaint(); return true;
    case 'apply': if (x) useSetup(ctx, sc, repaint, x.preset, t('annex.ld_equipping', { name: x.name }), t('annex.ld_equipped', { name: x.name })); return true;
    case 'load-again': case 'delete': case 'use-equipped': sc.msg = ''; return undefined;
    default: return undefined;
  }
}
