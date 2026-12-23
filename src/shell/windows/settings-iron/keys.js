// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/keys.js — CONTROLS (?ui=iron): every key, what it opens, and changing one.
//
// The keys are the windows' own rows with the player's over them (../../key-map.js). A press on a key waits for the next one, heard before
// anything else on the page so it opens no window: a key another window holds is swapped with it, a key that cannot move is refused by name, and
// Esc or a press anywhere else gives up. The pick is one word for every hero (src/data/key-picks.js).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { SHELL_WINDOWS } from '../../../data/shell-windows.js';
import { KEY_OWNERS, KEY_PICK, keysOf, mayTake, wordOfKeys } from '../../../data/key-picks.js';
import { serverNowOf } from '../../../session/hunt-sections.js';
import { setSwitchWord, switchWord } from '../../../session/player-switch.js';
import { keyLabel } from '../../launcher.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';

const wordNow = (ctx) => (switchWord(ctx.peers(), KEY_PICK) || { v: '' }).v;
const keysNow = (ctx) => Object.assign({}, KEY_OWNERS, keysOf(wordNow(ctx)));

/** The key that opens window `id`. */
export const keyFor = (ctx, id) => keysNow(ctx)[id] || (SHELL_WINDOWS.find((w) => w.id === id) || {}).key || '';

/* the windows whose new title is not the one the live window keeps */
const NAMED = Object.freeze({ 'hunt-prep': 'setwin.key_prep', 'hunt-summary': 'panes.hunt_summary', 'configure-action': 'setwin.key_action' });

/** Every key a player can press, in the order the windows are listed: [{ id, name, key, label, fixed }]. */
export function keyList(ctx) {
  /** @type {any} */
  const now = keysNow(ctx);
  /** @type {any[]} */
  const out = SHELL_WINDOWS.filter((w) => w.key && !Object.hasOwn(w, 'escape')).map((w) => ({ id: w.id, name: NAMED[w.id] ? t(NAMED[w.id]) : w.label, key: now[w.id] || w.key, fixed: !now[w.id] }));
  out.splice(out.findIndex((k) => k.id === 'shop') + 1, 0, { id: 'shop:services', name: t('setwin.key_services'), key: now['shop:services'], fixed: false });
  return out.concat([{ id: 'escape', name: t('setwin.key_escape'), key: 'esc', fixed: true }, { id: 'leave', name: t('setwin.key_leave'), key: 'backspace', fixed: true }])
    .map((k) => Object.assign(k, { label: keyLabel(k.key) }));
}

export function keysHtml(ctx, v) {
  const list = keyList(ctx), on = list.find((k) => k.id === v.key);
  return '<p class="si-note" role="status">' + esc(on ? t('setwin.keys_wait', { name: on.name }) : v.note || t('setwin.keys_view')) + '</p><div class="si-keys">'
    + list.map((k) => '<div class="si-row"><span class="si-label">' + esc(k.name) + '</span>' + (k.fixed ? '<kbd class="si-key is-fixed">' + esc(k.label) + '</kbd>'
      : '<button type="button" class="si-key' + (k === on ? ' is-on' : '') + '" data-hs-act="key" data-key-of="' + esc(k.id) + '" aria-label="' + esc(t('setwin.keys_edit', { name: k.name, key: k.label })) + '">' + esc(k === on ? t('setwin.keys_press') : k.label) + '</button>') + '</div>').join('') + '</div>';
}

/** What Restore Defaults writes, how many keys stand off their own, and the write; it answers what they were (Undo). */
export const keyDefaults = () => ({});
export const keysChanged = (ctx) => Object.keys(keysOf(wordNow(ctx)) || {}).length;
export function setKeys(ctx, map) {
  const was = keysOf(wordNow(ctx)) || {};
  setSwitchWord(ctx.peers(), KEY_PICK, wordOfKeys(map), serverNowOf(ctx.character));
  return was;
}

/* The key pressed for window `id`: kept, swapped with the window that holds it, or refused. Answers the note. */
function take(ctx, id, k) {
  const list = keyList(ctx), me = list.find((x) => x.id === id), other = list.find((x) => x.key === k && x.id !== id);
  if (!mayTake(k)) return t(/^([wasd]|arrow)/.test(k) ? 'setwin.keys_no_walk' : 'setwin.keys_no', { key: k === ' ' ? t('setwin.key_space') : keyLabel(k) });
  setKeys(ctx, Object.assign(keysNow(ctx), { [id]: k }, other ? { [other.id]: me.key } : null));
  return other ? t('setwin.keys_swap', { name: me.name, key: keyLabel(k), other: other.name, own: me.label }) : t('setwin.keys_set', { name: me.name, key: keyLabel(k) });
}

const BARE = new Set(['shift', 'control', 'alt', 'meta', 'altgraph', 'capslock', 'dead', 'process', 'unidentified']);
export function actKeys(ctx, v, action, el) {
  if (action !== 'key') return false;
  const id = el.getAttribute('data-key-of'), win = ctx.doc.defaultView, root = el.closest('.si');
  Object.assign(v, { key: id, note: '', undo: null });
  const over = () => { win.removeEventListener('keydown', heard, true); win.removeEventListener('pointerdown', away, true); };
  /* another page, another key, or the window gone: this wait is over */
  const live = () => v.key === id && root.isConnected && !root.closest('[hidden]');
  function heard(e) {
    if (!live()) { over(); return; }
    const k = String(e.key || '').toLowerCase();
    if (BARE.has(k)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    over();
    v.key = '';
    v.note = k === 'escape' ? '' : take(ctx, id, k);
    ctx.refresh('settings');
    const b = root.querySelector('[data-key-of="' + id + '"]');
    if (b) b.focus({ preventScroll: true });
  }
  function away(e) { over(); if (live() && !(e.target.closest && e.target.closest('[data-key-of]'))) { v.key = ''; ctx.refresh('settings'); } }
  win.addEventListener('keydown', heard, true);
  win.addEventListener('pointerdown', away, true);
  return true;
}
