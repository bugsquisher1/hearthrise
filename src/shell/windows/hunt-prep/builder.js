// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-prep/builder.js — THE BUILDER: ONE SETUP'S COPY, EDITED, THEN SAVED AS ONE INTENT.
//
// The right column of Hunt prep. The picked setup's state is the SERVER's: the envelope's hunt_settings
// for the setup in use, ONE hr_hunt_preset_read for another (session/preset-read.js). The builder edits
// a COPY of it (prep-draft.js): Fights as (read only), stance, target, chase and distance, the gold to
// keep, and the slot grid (grid.js). Save sends the copy as ONE hr_action_set_options with every key;
// Save and use then ONE hr_hunt_preset_apply. Basic setup (Tyler 2026-11-16) fills the copy's bar with the basic
// setup of the weapon type the picked setup fights as (src/shell/basic-setup.js, src/data/basic-setups.js), against
// the server's skills and carried stock; like Sort and Clear it sends nothing until Save. Its press names that weapon type
// ("Basic setup" over "Sword") in the setups column beside Use equipped; on an empty bar it is the window's one gold press (Tyler
// 2026-11-17: "i thought we were adding some defaults to this page?", the small word beside Sort went unseen).
// If the envelope changes the picked setup under a dirty draft (the HUD bar edited it), the builder says so and Save
// waits until the draft is loaded again.
// A clean draft always follows the server. Nothing here spends or gates anything (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { treesOf } from '../../../session/played-slot.js';
import { settingsOf, huntBagOf, goldFloorOf } from '../../../session/hunt-sections.js';
import { heroVitalsOf } from '../../../session/character-sections.js';
import { presetsOf, equipmentOf, skillsOf, carriedOf, bankOf, setupSlotsOf } from '../../../session/item-sections.js';
import { text, cls, prop, attr } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { runIntent, refusalWords } from '../../intent-words.js';
import { heldBy } from '../../setup-words.js';
import { HUNT_ROLES, ROLE_ORDER, heldDistance, maxDistance } from '../../../data/hunt-roles.js';
import { HUNT_STANCES, TARGET_MODES, HERO_DISTANCE } from '../../../data/rule-subjects.js';
import { targetOptionsHtml, followOf, patchFollow } from '../../widgets/settings-intent.js';
import { GOLD_FLOOR } from '../../../data/hunt-sessions.js';
import { itemName } from '../../widgets/bits.js';
import { setupsOf } from '../../hunt-go.js';
import { settleTownActivity } from '../../../session/party-intents.js';
import { readPreset } from '../../../session/preset-read.js';
import { setCompanyLine } from '../../../session/carry-on-intents.js';
import { draftFrom, draftKey, isDirty, rebaseDraft, optionsOf, clearedBar, stepDistance, goldFloorFrom } from '../../prep-draft.js';
import { sortBar } from '../../bar-sort.js';
import { basicBar, basicSetupOf, basicStance } from '../../basic-setup.js';
import { t } from '../../../render/player-text.js';
import { gold } from '../../../render/format.js';
import { gridHtml, patchGrid, actGrid } from './grid.js';
import { moreHtml } from '../../more.js';
import { outHunting } from '../../training-words.js';

/** Throw the draft away: the next patch builds it again from the server's row. */
export function dropDraft(sc) {
  sc.draft = null; sc.draftFor = null; sc.base = ''; sc.read = null; sc.stale = false; sc.sorted = false; sc.cleared = false; sc.basic = false; sc.roleHint = null; sc.drag = null;
}

/** Pick setup `n` for editing (the draft of the old pick is thrown away). A press on the one picked asks again for a read that was refused. */
export function pickSetup(sc, n) {
  if (sc.picked === n) { if (sc.read && sc.read.state === 'refused') sc.read = null; return; }
  sc.picked = n;
  dropDraft(sc);
}

/** Has the player changed the picked setup's copy? */
export function draftDirty(sc) {
  return isDirty(sc.draft, sc.base);
}

function head(key) { return '<h3 class="hw-ledger-head is-on">' + t(key) + '</h3>'; }

/** BASIC SETUP'S PRESS: in the setups column beside Use equipped (hunt-prep.js; Tyler 2026-11-17 did not find it as a word beside Sort, and the
    head of the builder grew the window past its last bar row). Three lines: the feature's name, the weapon type it loads, what it replaces. */
export function basicPressHtml() {
  return '<button type="button" class="hh-tool hpb-basic" data-hs-act="basic"><b>' + t('controls.basic_setup') + '</b><small></small><small>' + t('prep.basic_replaces') + '</small></button>';
}

/** The column's skeleton. */
export function builderHtml() {
  const roles = ROLE_ORDER.map((r) => '<button type="button" class="hh-seg" data-hs-act="role" data-role="' + r + '" aria-pressed="false">' + esc(HUNT_ROLES[r].label) + '</button>').join('');
  const stances = Object.entries(HUNT_STANCES).map(([id, s]) => '<button type="button" class="hh-seg" data-hs-act="d-stance" data-val="' + id + '" aria-pressed="false">' + esc(s.label) + '</button>').join('');
  return '<div class="hpb-edit">'
    + '<p class="hs-note hpb-read" hidden></p>'
    + '<div class="hpb-plays-box">' + head('prep.fights_as') + '<div class="hpb-plays"><p class="hpb-plays-line"></p></div></div>'
    + '<div class="hpb-three">'
    + '<div>' + head('prep.stance') + '<span class="hh-segs hpb-stance" role="group" aria-label="' + t('prep.stance') + '">' + stances + '</span><p class="hpb-stance-line"></p></div>'
    + '<div>' + head('prep.target') + '<select class="hh-select hpb-target" data-hs-act="d-target" aria-label="' + t('prep.target') + '">' + targetOptionsHtml() + '</select><p>' + t('prep.target_line') + '</p></div>'
    + '<div>' + head('prep.distance') + '<div class="hpb-move"><button type="button" class="hh-seg hpb-chase" data-hs-act="d-chase" aria-pressed="false">' + t('prep.chase') + '</button>'
    + '<span class="hh-step" role="group" aria-label="' + t('prep.distance') + '"><button type="button" class="hh-seg" data-hs-act="d-dist" data-val="-1" aria-label="' + t('prep.closer') + '">−</button>'
    + '<output class="hh-step-val hpb-dist"></output><button type="button" class="hh-seg" data-hs-act="d-dist" data-val="1" aria-label="' + t('prep.farther') + '">+</button></span></div><p class="hpb-move-line"></p></div>'
    + '</div>'
    + '<div class="hpb-barhead">' + head('prep.bar')
    + '<button type="button" class="hh-tool" data-hs-act="sort">' + t('controls.sort') + '</button><button type="button" class="hh-tool" data-hs-act="clear">' + t('controls.clear') + '</button></div>'
    + gridHtml()
    /* DETAILS (Tyler 2026-12-19, one headline and one next step): the gold reserve and the other ways to fight, each with its line.
       Target and Distance stay in view: this is where a fight is set up (Tyler 2026-12-20) */
    + moreHtml('<p class="hpb-under">' + t('prep.bar_hint') + '</p>'
    + '<div class="hpb-three">'
    + '<div>' + head('prep.gold') + '<label class="hpb-gold">'
    + '<input type="number" class="hh-num hpb-floor" min="' + GOLD_FLOOR.min + '" max="' + GOLD_FLOOR.max + '" step="50" inputmode="numeric" data-hs-act="d-gold" aria-label="' + t('prep.keep_at_least') + '">'
    + '<span class="hb-label">' + t('prep.gold_word') + '</span></label><p class="hpb-gold-line">' + t('prep.gold_line_max', { gold: gold(GOLD_FLOOR.max) }) + '</p></div>'
    + '</div>'
    + '<div class="hpb-roles">' + head('prep.roles') + '<span class="hh-segs" role="group" aria-label="' + t('prep.roles') + '">' + roles + '</span><p class="hpb-role-hint"></p></div>', 'hpb-more')
    + '</div>';
}

/* THE PICKED SETUP'S VIEW: the envelope's projection for the setup in use (always fresh), else the read's answer; a read is
   asked once per pick and the column says it is reading. null while there is nothing to show. `sc.apart` (./loadouts.js): the one in use was
   saved with another weapon type than its hero wears, so its own bar is read too, and again once the bar in use changes (`at`). */
function viewOf(ctx, sc, repaint) {
  const cs = ctx.character;
  const live = settingsOf(cs);
  if (!live) return null;
  const inUse = sc.picked === live.preset;
  if (inUse && !sc.apart) return live;
  const preset = sc.picked, at = inUse ? draftKey(draftFrom(live)) : '';
  if (sc.read && sc.read.preset === preset && sc.read.at === at) return sc.read.state === 'ok' ? sc.read.set : null;
  sc.read = { preset, at, state: 'reading', set: null, error: null };
  readPreset(ctx.account, cs, preset, inUse).then((r) => {
    if (!sc.read || sc.read.preset !== preset || sc.read.at !== at) return;
    sc.read = r.ok ? { preset, at, state: 'ok', set: r.set, error: null } : { preset, at, state: 'refused', set: null, error: r.error || 'refused' };
    repaint();
  });
  return null;
}

/* THE DRAFT FOLLOWS THE SERVER: built from the view on the first look, rebuilt when the server's row changes under a clean
   draft. Under a dirty one the server's change is folded in where the player changed nothing (prep-draft.js rebaseDraft: a slot set on
   the HUD bar shows here at once, the audit's A26); only when both changed the same slot is the copy held (and marked stale). */
function syncDraft(sc, view) {
  if (!view) return;
  const key = draftKey(draftFrom(view));
  if (!sc.draft || sc.draftFor !== sc.picked) { sc.draft = draftFrom(view); sc.base = key; sc.draftFor = sc.picked; sc.stale = false; return; }
  if (key === sc.base) { sc.stale = false; return; }
  if (!draftDirty(sc)) { sc.draft = draftFrom(view); sc.base = key; sc.stale = false; return; }
  const merged = rebaseDraft(sc.draft, sc.base, draftFrom(view));
  if (merged) { sc.draft = merged; sc.base = key; sc.stale = false; return; }
  sc.stale = true;
}

/* The picked setup's worn gear: the server's equipment for the setup in use, its saved gear row for another. */
export function gearOf(cs, sc) {
  const mine = (setupsOf(cs) || []).find((x) => x.preset === sc.picked) || null;
  const saved = (presetsOf(cs) || []).find((p) => p.preset === sc.picked);
  return mine && mine.inUse ? equipmentOf(cs) || {} : saved ? saved.gear : {};
}

/* FIGHTS AS: the setup's role from the worn weapon (the server's for the setup in use, its gear row for another), and the
   line under it: what is worn, or, after a press on a dim role, how to get that role. */
function patchPlays(root, cs, sc, view) {
  const mine = (setupsOf(cs) || []).find((x) => x.preset === sc.picked) || null;
  const role = mine && mine.role ? mine.role : view && view.role && HUNT_ROLES[view.role] ? view.role : null;
  sc.role = role;   // the picked setup's, which its Distance is held to (patchOptions, a press on a step)
  for (const b of root.querySelectorAll('.hpb-roles .hh-seg')) attr(b, 'aria-pressed', String(b.getAttribute('data-role') === role));
  text(root.querySelector('.hpb-plays-line'), (role ? HUNT_ROLES[role].label + '. ' : '') + fightsLine(null, role, gearOf(cs, sc)));
  text(root.querySelector('.hpb-role-hint'), sc.roleHint && sc.roleHint !== role ? fightsLine(sc.roleHint, role, null) : '');
}

/** THE BASIC SETUP PRESS: { weapon, words, lead, off }. The weapon names the weapon type it loads, the server's discipline for the setup
    (bare hands play the club's list and say so), or that the type is unknown, and is '' before the setup is read; the words are the whole
    label for a reader. It leads (the window's gold press) while the copy's bar is empty: the obvious next step. Off with no copy or no
    type. Pure. */
export function basicPress(view, draft, gear) {
  const d = view && view.discipline;
  const known = !!basicSetupOf(d);
  const weapon = !view ? '' : !known ? t('prep.basic_none') : t('prep.basic_weapon_' + (d === 'club' && !(gear && gear.weapon) ? 'bare' : d));
  const empty = !!draft && Array.isArray(draft.slots) && draft.slots.every((s) => !s);
  return { weapon, words: weapon ? t('prep.basic_for', { weapon }) : t('controls.basic_setup'), lead: known && empty, off: !draft || !known };
}

/** The line under Fights as: how to get the role pressed (a dim one), else what is worn (the weapon and the shield beside it), else bare hands. Pure. */
export function fightsLine(roleHint, role, gear) {
  if (roleHint && roleHint !== role && HUNT_ROLES[roleHint]) return t('prep.fights_' + roleHint);
  const g = gear || {};
  const weapon = g.weapon ? itemName(g.weapon) : null;
  const shield = g.shield ? itemName(g.shield) : null;
  return !weapon ? t('prep.fights_none') : shield ? t('prep.fights_weapon_shield', { weapon, shield }) : t('prep.fights_weapon', { weapon });
}

const pct = (pm) => Math.abs(Math.round((pm - 1000) / 10));

/** The copy's TARGET, in the bar's own words and by its one rule for a target that follows (settings-intent.js followOf): the copy keeps the stored
    pick, it only reads as it fights. Exported for tests/party-ui.mjs (FOLLOW). */
export function patchDraftTarget(select, d, off, cs) {
  const follow = followOf(cs);
  prop(select, 'disabled', off || !d || d.targetMode === null);
  patchFollow(select, follow, d ? d.targetMode : null);
  if (d && d.targetMode !== null) prop(select, 'value', follow.shown(d.targetMode));
}

/* STANCE, TARGET, DISTANCE, GOLD from the draft; each control is off until the draft holds that value (the server never sent one). */
function patchOptions(root, sc, off, cs) {
  const d = sc.draft;
  for (const b of root.querySelectorAll('.hpb-stance .hh-seg')) { attr(b, 'aria-pressed', String(!!d && b.getAttribute('data-val') === d.stance)); prop(b, 'disabled', off || !d || d.stance === null); }
  const st = d && d.stance ? HUNT_STANCES[d.stance] : null;
  text(root.querySelector('.hpb-stance-line'), !st ? '' : st.dealt === 1000 && st.taken === 1000 ? t('prep.stance_balanced')
    : st.dealt >= 1000 ? t('prep.stance_more', { dealt: pct(st.dealt), taken: pct(st.taken) }) : t('prep.stance_less', { dealt: pct(st.dealt), taken: pct(st.taken) }));
  patchDraftTarget(root.querySelector('.hpb-target'), d, off, cs);
  const chase = root.querySelector('.hpb-chase');
  attr(chase, 'aria-pressed', String(!!d && d.chase === true));
  prop(chase, 'disabled', off || !d || d.chase === null);
  const dist = d ? heldDistance(sc.role, d.distance) : null;
  for (const b of root.querySelectorAll('[data-hs-act="d-dist"]')) {
    const by = Number(b.getAttribute('data-val'));
    prop(b, 'disabled', off || !d || d.distance === null || dist + by < HERO_DISTANCE.min || dist + by > maxDistance(sc.role));
  }
  text(root.querySelector('.hpb-dist'), dist !== null ? String(dist) : '–');
  text(root.querySelector('.hpb-move-line'), !d || d.chase === null || dist === null ? '' : d.chase ? t('prep.chase_on') : t('prep.chase_off', { count: dist }));
  const floor = root.querySelector('.hpb-floor');
  const keep = goldFloorOf(cs);   // the account's one reserve, sent as it is set: no part of the copy
  prop(floor, 'disabled', off || keep === null);
  if (keep !== null && (off || floor.ownerDocument.activeElement !== floor)) prop(floor, 'value', String(keep));
  text(root.querySelector('.hpb-gold-line'), t(sc.goldCapped ? 'prep.gold_max' : 'prep.gold_line_max', { gold: gold(GOLD_FLOOR.max) }));
}

/** THE PICKED SETUP AND ITS COPY, brought up to the server: { view, reading }, what a drawing of the builder starts from (this column, and the new
    interface's page: ./loadouts.js). `reading`: 'reading', 'refused' (sc.read.error says why) or null. */
export function readPicked(ctx, sc, repaint) {
  const view = viewOf(ctx, sc, repaint);
  syncDraft(sc, view);
  sc.view = view;
  return { view, reading: !view && sc.read && sc.read.preset === sc.picked ? sc.read.state : null };
}

/** Patch the column: the view, the draft, every control, the grid and the footer's Save buttons. */
export function patchBuilder(root, ctx, sc, hunting, repaint) {
  const cs = ctx.character;
  const { view, reading } = readPicked(ctx, sc, repaint);
  const live = settingsOf(cs);
  const current = !!live && sc.picked === live.preset;
  const off = sc.pending;
  const readLine = root.querySelector('.hpb-read');
  /* A refused read says the server's why in the one table's words (rate_limited, no_character, a network miss). */
  text(readLine, reading === 'reading' ? t('prep.reading_setup') : reading === 'refused' ? refusalWords(sc.read.error) : '');
  prop(readLine, 'hidden', !reading);
  cls(root.querySelector('.hpb-edit'), 'is-blank', !sc.draft);
  patchPlays(root, cs, sc, view);
  patchOptions(root, sc, off, cs);
  patchGrid(root, ctx, sc, view, off);
  for (const b of root.querySelectorAll('[data-hs-act="sort"], [data-hs-act="clear"]')) prop(b, 'disabled', off || !sc.draft);
  /* Basic setup needs the weapon type the server says this setup fights as: its second line says which, or that it is unknown (and the
     read line says the setup is still being read). */
  const bp = basicPress(view, sc.draft, gearOf(cs, sc));
  const basic = root.querySelector('[data-hs-act="basic"]');
  text(basic.querySelector('small'), bp.weapon);
  attr(basic, 'aria-label', bp.words);
  cls(basic, 'is-primary', bp.lead);
  prop(basic, 'disabled', off || bp.off);
  attr(basic, 'data-off-why', !sc.draft ? t('prep.reading_setup') : bp.off ? t('prep.basic_none') : null);
  const dirty = draftDirty(sc);
  /* The state line: what just happened to the copy, else that it is not saved yet. */
  text(root.querySelector('.hpb-state'), sc.stale ? t('prep.changed') : sc.basic ? t('prep.basic_loaded') : sc.sorted ? t('prep.sorted') : sc.cleared ? t('prep.cleared') : dirty ? t('prep.unsaved') : '');
  /* THE FOOTER'S SAVES. Save keeps the copy on the server; Save and use keeps it and puts that setup on (town only). On the setup in
     use Save alone is the primary: there is nothing to switch to. */
  const foot = root.querySelector('.hpb-foot');
  const save = foot.querySelector('.hpb-save'), saveUse = foot.querySelector('.hpb-save-use');
  prop(save, 'disabled', off || !sc.draft || sc.stale);
  cls(save, 'is-primary', current);
  prop(saveUse, 'hidden', current);
  prop(saveUse, 'disabled', off || !sc.draft || sc.stale || hunting);
  prop(foot.querySelector('.hpb-load'), 'hidden', !sc.stale);
}

/** SAVE: ONE hr_action_set_options with every key of the copy; and use: then ONE hr_hunt_preset_apply (a town activity settled
    first, as Use does). The copy is dropped on ok, so the next patch shows the server's row. A stale copy sends nothing.
    ONE BAR TRUTH (the full-game audit's A26, 2026-11-18: Save left "Not saved: Preset 1"): the bar in use is the setup this window names,
    so when the server holds no setup row for it, Save also keeps it as one, ONE hr_hunt_preset_save under its own name after the bar
    (keepAsSetup: in town, and only on a number the server lets this hero open). */
export async function saveDraft(ctx, sc, repaint, andUse) {
  const cs = ctx.character;
  if (!sc.draft || sc.pending || sc.stale) return;
  const preset = sc.picked;
  const opts = optionsOf(sc.draft);
  const keep = keepAsSetup(cs, preset);
  const name = ((presetsOf(cs) || []).find((p) => p.preset === preset) || keep || {}).name || t('prep.setup_n', { n: preset + 1 });
  const send = async () => {
    const r = await cs.setHuntOptions(preset, opts);
    if (!r.ok) return r;
    if (keep) { const k = await cs.savePreset(preset, keep.name); if (!k || !k.ok) return k || { ok: false, error: 'network' }; }
    if (!andUse) return r;
    await settleTownActivity(cs);
    return cs.applyPreset(preset);
  };
  return runIntent(sc, repaint, () => send().then((r) => heldBy(r, ctx)), t('prep.saving'), () => { dropDraft(sc); return savedWords(name, andUse, outHunting(cs)); }, cs);
}

/** The Save answer. Mid-hunt it says when the hunt takes the change (designer 2026-12-02, QA pass 6): the server plays a setup saved
    mid-hunt from the first window past its hold (about 34 s, against the death dodge), so "Saved" alone said one thing while the hunt
    played another. Pure. */
export function savedWords(name, andUse, isHunting) {
  if (andUse) return t('prep.saved_on', { name });
  return isHunting ? t('prep.saved_live', { name }) : t('prep.saved', { name });
}

/** THE BAR IN USE WITH NO SETUP ROW: { name } when Save should also keep setup `preset` as one, else null. Only the setup in use (the server's
    hunt_settings.preset, named by its own row there), only with no saved row (hunt_presets), only in town (the server refuses hunt_open), and
    only on a number under this hero's count (setup_slots; unknown is no, §6 fail safe): past it the column's full line says why. Pure. */
export function keepAsSetup(cs, preset) {
  const live = settingsOf(cs), saved = presetsOf(cs), slots = setupSlotsOf(cs);
  if (!live || live.preset !== preset || !saved || saved.some((p) => p.preset === preset) || outHunting(cs) || !slots || preset >= slots.count) return null;
  const row = live.presets.find((p) => p.preset === preset);
  return { name: row ? row.name : t('prep.setup_n', { n: preset + 1 }) };
}

/** BASIC SETUP: the copy's bar becomes the basic setup of the weapon type the picked setup fights as (its discipline, the server's),
    with the moves the server's skill levels allow and the hero's own food and drink, carried or in Storage (basic-setup.js), and its style the
    role's own (the decision audit, 2026-12-22). Target, distance and the gold reserve stay. */
function loadBasic(ctx, sc) {
  const cs = ctx.character;
  const bar = sc.draft && sc.view ? basicBar({ discipline: sc.view.discipline, skills: skillsOf(cs), carried: carriedOf(cs), stored: bankOf(cs), hunting: !!huntBagOf(cs), level: heroVitalsOf(cs).level, trees: treesOf(cs) }) : null;
  if (!bar) return false;
  sc.draft.slots = bar;
  sc.draft.stance = basicStance(sc.view.discipline) || sc.draft.stance;
  sc.basic = true; sc.sorted = false; sc.cleared = false;
  return true;
}

/** The column's presses and changes. Returns true/false when handled, undefined when it is not the column's. */
export function actBuilder(ctx, body, sc, repaint, action, ev, el) {
  if (action === 'b-slot') return actGrid(ctx, body, sc, repaint, ev, el, () => saveDraft(ctx, sc, repaint, false));
  const d = sc.draft;
  const change = ev.type === 'change', click = ev.type === 'click';
  if (action === 'role' && click) { sc.roleHint = el.getAttribute('data-role'); repaint(); return true; }
  if (action === 'save' && click) { saveDraft(ctx, sc, repaint, false); return true; }
  if (action === 'save-use' && click) { saveDraft(ctx, sc, repaint, true); return true; }
  if (action === 'load-again' && click) { sc.draft = null; repaint(); return true; }
  if (action === 'd-gold' && change && !sc.pending) {
    const now = goldFloorOf(ctx.character), typed = goldFloorFrom(el.value), n = typed === null ? now : typed;
    /* a number past the server's range is held at its end, and the line under the field says the cap until the next change */
    sc.goldCapped = typed !== null && typed !== Math.round(Number(el.value));
    el.value = n === null ? '' : String(n);
    el.blur();
    if (n === null || n === now) repaint();
    else runIntent(sc, repaint, () => setCompanyLine(ctx.account, ctx.character, 'gold_reserve', String(n)), t('prep.saving'), () => '', ctx.character);
    return true;
  }
  if (!d || sc.pending) return click || change ? true : undefined;
  const touched = () => { sc.sorted = false; sc.cleared = false; sc.basic = false; repaint(); };
  if (action === 'd-stance' && click) { if (HUNT_STANCES[el.getAttribute('data-val')]) d.stance = el.getAttribute('data-val'); touched(); return true; }
  if (action === 'd-target' && change) { if (TARGET_MODES[el.value]) d.targetMode = el.value; touched(); return true; }
  if (action === 'd-chase' && click) { if (d.chase !== null) d.chase = !d.chase; touched(); return true; }
  if (action === 'd-dist' && click) { d.distance = stepDistance(d, Number(el.getAttribute('data-val')), sc.role); touched(); return true; }
  if (action === 'sort' && click) { d.slots = sortBar(d.slots); sc.sorted = true; sc.cleared = false; sc.basic = false; repaint(); return true; }
  if (action === 'clear' && click) { d.slots = clearedBar(); sc.cleared = true; sc.sorted = false; sc.basic = false; repaint(); return true; }
  if (action === 'basic' && click) { loadBasic(ctx, sc); repaint(); return true; }
  return undefined;
}
