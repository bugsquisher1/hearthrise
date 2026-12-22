// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/settings-intent.js — HUNT SETTINGS ARE INTENTS (parity HS-01..HS-09).
//
// The action bar's control panel (target, stance, chase, distance, the gold to keep) is built from these.
// Every control SHOWS the server's `hunt_settings` section and nothing else. In town the server projects the pick
// the engine would make for an option the player never set (hr_hunt_settings_view over hr_hunt_role_defaults,
// 2027-01-25-town-defaults.sql), so the bar is configurable in town too (Tyler 10-25); an option the server still
// leaves unset is off, never filled with a client copy of that rule (CLAUDE.md §6).
// A change is an INTENT: the controls of that panel go disabled at once, one
// hr_action_set_options call is sent (CharacterSession.setHuntOptions), and
// they come back only when the server has answered and the re-read envelope
// has replaced the section — so a control never shows a value the server has
// not confirmed (CLAUDE.md §6, HS-07). A refusal leaves the server's value in
// place and says why in plain words.
//
// Controls are marked `data-opt="<key>"`; buttons carry `data-val`.
// ════════════════════════════════════════════════════════════════════════
import { TARGET_MODES, HUNT_STANCES, HERO_DISTANCE, DEFAULT_TARGET_MODE } from '../../data/rule-subjects.js';
import { GOLD_FLOOR, STAMINA_KEEP } from '../../data/hunt-sessions.js';
import { settingsOf, partyOf, goldFloorOf, staminaKeepOf } from '../../session/hunt-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { text, attr, prop, cls } from '../../render/paint.js';
import { answerWithin } from '../bar-draft.js';
import { refusalText } from '../intent-words.js';
import { t } from '../../render/player-text.js';

/* The server's refusal reads from the one table (src/data/refusal-words.js via intent-words.js refusalText). */

/** The <option>s for the target select. */
export function targetOptionsHtml() {
  return Object.entries(TARGET_MODES).map(([id, m]) => '<option value="' + esc(id) + '">' + esc(m.label) + '</option>').join('');
}

/** The same modes as presses, one a row (the new action bar's Target list); their pressed state and Follow's words are patchControls'. */
export function targetButtonsHtml() {
  return Object.entries(TARGET_MODES).map(([id, m]) => '<button type="button" class="hh-seg" data-opt="target_mode" data-val="' + esc(id) + '" data-hs-act="opt" aria-pressed="false">' + esc(m.label) + '</button>').join('');
}

/** The fight setting's buttons; with `group` (a class), inside their group named "Fighting style" (prep.stance: never "stance" to a
    player, Steam EA fit bar B5, Risk being the other choice). */
export function stanceButtonsHtml(group = '') {
  const buttons = Object.entries(HUNT_STANCES).map(([id, s]) => '<button type="button" class="hh-seg" data-opt="stance" data-val="' + esc(id) + '" data-hs-act="opt" data-tip-for="stance" aria-pressed="false">' + esc(s.label) + '</button>').join('');
  return group ? '<span class="hh-segs ' + esc(group) + '" role="group" aria-label="' + esc(t('prep.stance')) + '" data-coach-hook="stance">' + buttons + '</span>' : buttons;
}

/** The distance stepper: minus, the server's value, plus. */
export function distanceHtml() {
  return '<span class="hh-step" role="group" aria-label="' + t('widgets.distance_in_tiles') + '">'
    + '<button type="button" class="hh-seg" data-opt="distance" data-val="-1" data-hs-act="opt" aria-label="' + t('widgets.closer') + '">−</button>'
    + '<output class="hh-step-val" data-show="distance"></output>'
    + '<button type="button" class="hh-seg" data-opt="distance" data-val="1" data-hs-act="opt" aria-label="' + t('widgets.farther') + '">+</button></span>';
}

/** The fight settings' door to Settings > Effects (playtest v0.2.127: the effect sliders were found only in Settings). */
export function effectsDoorHtml() {
  return '<button type="button" class="hh-tool hb-effects" data-hs-act="effects" aria-label="' + esc(t('bar.effects_door_label')) + '">' + esc(t('bar.effects_door')) + '</button>';
}

/** The gold-to-keep field:a whole number of gold, the server's own range (GOLD_FLOOR, hr_hunt_limits gold_floor_*). */
function goldFloorHtml() {
  return '<input type="number" class="hh-num hb-gold" min="' + GOLD_FLOOR.min + '" max="' + GOLD_FLOOR.max + '" step="50" inputmode="numeric"'
    + ' data-opt="gold_floor" data-hs-act="opt" aria-label="' + t('prep.keep_at_least') + '">';
}

/** The bar's Gold reserve row: the label, the field and its unit. What it does is the bar's tooltip (fight-tips.js 'gold'), never a standing
    paragraph under it (iron play-test P1-4, CLAUDE.md §11). */
export function goldReserveHtml(label = t('prep.gold')) {
  return '<label class="hb-pl-row is-gold" data-hs-act="tip" data-tip-for="gold"><span class="hb-label">' + label + '</span>' + goldFloorHtml() + '<span class="hb-label">' + t('prep.gold_word') + '</span></label>';
}

/** The bar's Stamina to keep row: whole hours from none to the catalogue's top (STAMINA_KEEP); what it does is the tooltip (fight-tips.js). */
export function staminaKeepHtml(label = t('prep.stamina')) {
  const hours = Array.from({ length: (STAMINA_KEEP.max - STAMINA_KEEP.min) / STAMINA_KEEP.step + 1 }, (_, i) => STAMINA_KEEP.min + i * STAMINA_KEEP.step);
  return '<label class="hb-pl-row is-stamina" data-hs-act="tip" data-tip-for="stamina"><span class="hb-label">' + label + '</span><select class="hh-select" data-opt="stamina_keep" data-hs-act="opt" aria-label="' + label + '">'
    + hours.map((m) => '<option value="' + m + '">' + (m ? t('prep.stamina_hours', { count: m / 60 }) : t('prep.stamina_none')) + '</option>').join('') + '</select></label>';
}

/** Patch every [data-opt] control under `root` to the server's settings; off while pending or unknown. */
export function patchControls(root, cs) {
  const s = settingsOf(cs);
  const party = partyOf(cs);
  const pending = root.hasAttribute('data-pending');
  const follow = followOf(cs, party);
  for (const el of root.querySelectorAll('[data-opt]')) {
    const key = el.getAttribute('data-opt');
    const v = s ? valueOf(s, key, cs) : null;
    prop(el, 'disabled', pending || v === null);
    /* A field shows the server's value, in flight too (nothing new shows before the server confirms); only a
       field the player is typing in, with nothing in flight, is left alone. */
    if (el.tagName === 'INPUT') { if (v !== null && (pending || el.ownerDocument.activeElement !== el)) prop(el, 'value', String(v)); }
    else if (el.tagName === 'SELECT') { if (v !== null && !pending) prop(el, 'value', String(key === 'target_mode' ? follow.shown(v) : v)); }
    else if (key === 'stance') attr(el, 'aria-pressed', String(v === el.getAttribute('data-val')));
    else if (key === 'chase') attr(el, 'aria-pressed', String(v === true));
    else if (key === 'target_mode') {
      const id = el.getAttribute('data-val');
      attr(el, 'aria-pressed', String(v !== null && follow.shown(v) === id));
      if (id === 'follow') { prop(el, 'hidden', follow.alone); text(el, follow.words); }
    }
  }
  for (const out of root.querySelectorAll('[data-show]')) {
    const v = s ? valueOf(s, out.getAttribute('data-show'), cs) : null;
    text(out, v === null ? '–' : v);
  }
  patchFollow(root.querySelector('select[data-opt="target_mode"]'), follow, s ? valueOf(s, 'target_mode', cs) : null);
  cls(root, 'is-pending', pending);
}

/**
 * THE ONE READING OF A TARGET THAT FOLLOWS, the bar's and Hunt prep's alike (QA pass 11: prep still said Follow the leader): { alone, words,
 * shown(mode) }. Pure over the server's sections.
 *   ALONE THERE IS NO LEADER TO FOLLOW (QA pass 6: after a disband the bar still said Follow the leader): the engine fights a lone hero's
 *   "follow" as its own nearest (core/hunt/targeting.js), so it reads Nearest and no Follow is offered.
 *   THE LEADER FOLLOWS NOBODY EITHER (QA pass 10: forming a party turned its leader's Nearest into Follow the leader): the engine fights
 *   its "follow" as its own nearest too (targeting.js followed), so it reads Nearest.
 *   Every other seat's Follow names the hero it follows (HS-02).
 */
export function followOf(cs, party = partyOf(cs)) {
  const lead = leadOf(cs, party), alone = soloOf(cs, party) || (!!lead && lead.seat === party.selfSeat);
  return { alone, words: lead && !alone ? t('widgets.follow', { name: lead.name }) : TARGET_MODES.follow.label,
    shown: (mode) => (alone && mode === 'follow' ? DEFAULT_TARGET_MODE : mode) };
}

/** Patch a Target select's Follow option from followOf's reading, and its tooltip: the stored pick `mode` in full, since a closed select cuts a long name. */
export function patchFollow(select, follow, mode) {
  const opt = select && select.querySelector('option[value="follow"]');
  if (!opt) return;
  prop(opt, 'hidden', follow.alone);
  text(opt, follow.words);
  const as = follow.shown(mode);
  attr(select, 'title', as === 'follow' ? follow.words : (TARGET_MODES[as] || { label: null }).label);
}

/** The member a "follow" hero follows: in a hunt the one who walks in front (the server's pull leader), in town the party's leader; null alone. Pure. */
export function leadOf(cs, party) {
  if (!party || soloOf(cs, party)) return null;
  return (party.leader !== null && party.members.find((m) => m.unit === party.leader)) || party.members.find((m) => m.seat === party.leaderSeat) || null;
}

/** No other hero to follow: no hunt party of two or more and no town party of two or more. Pure over the server's sections. */
export function soloOf(cs, party) {
  const town = partyMembershipOf(cs);
  return !(party && party.members.length > 1) && !(town && town.seats.length > 1);
}

/* CONFIGURABLE IN TOWN (Tyler 2026-10-25: "people don't want to go into a hunt to configure their bar"). The server
   projects the engine's pick for an unset option out of a hunt too (role and party, hr_hunt_role_defaults), so the
   control is live before a hunt: a press sends an absolute value, the server stores it in the setup's options and
   the re-read envelope projects it. A value the server does not send is unknown: its control is off. */
function valueOf(s, key, cs) {
  if (key === 'gold_floor') return goldFloorOf(cs);
  if (key === 'stamina_keep') return staminaKeepOf(cs);
  const map = { target_mode: s.targetMode, stance: s.stance, distance: s.distance, chase: s.chase };
  const v = map[key];
  return v === undefined || v === null ? null : v;
}

/** The option a control's gesture asks for, or null (no change / out of the range the server takes). */
function optionFor(el, cs) {
  const s = settingsOf(cs);
  if (!s) return null;
  const key = el.getAttribute('data-opt');
  if (key === 'distance') {
    const d = valueOf(s, key, cs);
    const n = (d || 0) + Number(el.getAttribute('data-val'));
    return d === null || n < HERO_DISTANCE.min || n > HERO_DISTANCE.max ? null : { distance: n };
  }
  if (key === 'chase') { const c = valueOf(s, key, cs); return c === null ? null : { chase: !c }; }
  if (key === 'stance') return el.getAttribute('data-val') === valueOf(s, key, cs) ? null : { stance: el.getAttribute('data-val') };
  if (key === 'gold_floor') {
    const now = goldFloorOf(cs);
    const n = Number(el.value);
    /* Only a whole number in the server's range is sent; anything else snaps back to the server's value. */
    return now === null || !Number.isSafeInteger(n) || n < GOLD_FLOOR.min || n > GOLD_FLOOR.max || n === now ? null : { gold_floor: n };
  }
  if (key === 'stamina_keep') {
    const now = staminaKeepOf(cs), n = Number(el.value);
    return now === null || !Number.isSafeInteger(n) || n < STAMINA_KEEP.min || n > STAMINA_KEEP.max || n === now ? null : { stamina_keep: n };
  }
  if (key === 'target_mode') {
    const id = el.tagName === 'SELECT' ? el.value : el.getAttribute('data-val');
    return TARGET_MODES[id] && id !== valueOf(s, key, cs) ? { target_mode: id } : null;
  }
  return null;
}

/**
 * Send one settings intent from a control under `root`. Resolves when the
 * server has answered (and, on ok, the character was re-read).
 * @param {object} ctx   the shell context (ctx.character is the CharacterSession)
 * @param {Element} root the panel the controls live in (it goes pending)
 * @param {Element} el   the control
 * @param {() => void} repaint
 */
export async function sendOption(ctx, root, el, repaint) {
  const cs = ctx.character;
  const opts = optionFor(el, cs);
  const s = settingsOf(cs);
  if (!opts || !s || root.hasAttribute('data-pending')) { if (el.tagName === 'INPUT') el.blur(); repaint(); return false; }
  attr(root, 'data-pending', true);
  text(root.querySelector('.hh-intent-msg'), t('widgets.saving'));
  repaint();
  /* Never left pending: the answer, a refusal or the timeout always turns the controls back on. */
  const r = await answerWithin(() => cs.setHuntOptions(s.preset, opts));
  attr(root, 'data-pending', null);
  text(root.querySelector('.hh-intent-msg'), r.ok ? '' : refusalText(r, cs));
  repaint();
  return r.ok;
}
