// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/keys.js — CONTROLS (?ui=iron): every key and what it opens, read from the windows' own rows.
// ════════════════════════════════════════════════════════════════════════
import { SHELL_WINDOWS } from '../../../data/shell-windows.js';
import { keyLabel } from '../../launcher.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';

/** The key that opens window `id`. */
export const keyFor = (ctx, id) => (SHELL_WINDOWS.find((w) => w.id === id) || {}).key || '';

/** Every key a player can press, in the order the windows are listed: [{ id, name, key, label, fixed }]. */
export function keyList(ctx) {
  const out = SHELL_WINDOWS.filter((w) => w.key && !('escape' in w && w.escape)).map((w) => ({ id: w.id, name: w.label, key: w.key, fixed: w.key === 'enter' || w.id === 'report' }));
  out.splice(out.findIndex((k) => k.id === 'shop') + 1, 0, { id: 'shop:services', name: t('setwin.key_services'), key: 'r', fixed: false });
  return out.concat([{ id: 'escape', name: t('setwin.key_escape'), key: 'esc', fixed: true }, { id: 'leave', name: t('setwin.key_leave'), key: 'backspace', fixed: true }])
    .map((k) => Object.assign(k, { label: keyLabel(k.key) }));
}

export const keysHtml = (ctx) => '<p class="si-note">' + esc(t('setwin.keys_view')) + '</p><div class="si-keys">'
  + keyList(ctx).map((k) => '<div class="si-row"><span class="si-label">' + esc(k.name) + '</span><kbd class="si-key">' + esc(k.label) + '</kbd></div>').join('') + '</div>';

export const keyDefaults = () => ({});
export const keysChanged = (ctx) => 0;
export const setKeys = (ctx, map) => map;
export const actKeys = (ctx, v, action, el) => false;
