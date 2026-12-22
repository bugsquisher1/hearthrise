// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/mount.js — THE MOUNT ROW (a section of the Outfit tab, loaded with it; hidden while the account owns no mount, and always while the
// `mounts` switch is off: the server sends no section, 1569-mounts.sql).
//
// None and every mount the account owns, each with Equip or, on the ridden one, Equipped. A press sends ONE hr_mount_pick; the lines change only
// from the answer's envelope (rule 11). Buying is the shop's. It wears the Glow row's ledger classes, so no stylesheet grows.
// ════════════════════════════════════════════════════════════════════════
import { mountsOf } from '../../../session/mount-sections.js';
import { pickMount } from '../../../session/mount-intents.js';
import { mountOf } from '../../../data/mounts.js';
import { text, cls, prop, rows, element, attr } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { say } from '../../../data/lang.js';
import '../../../data/text/late/mounts.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { runIntent } from '../../intent-words.js';

const SKELETON = '<h3 class="hs-sub">' + esc(t('mounts.head')) + '</h3>'
  + '<p class="hs-note">' + esc(t('mounts.lead')) + '</p>'
  + '<ol class="hw-ledger gw-list" aria-label="' + esc(t('mounts.head')) + '"></ol>'
  + '<p class="hh-intent-msg gw-msg" role="status" aria-live="polite"></p>';
export const MOUNT_HTML = '<section class="gw-mount" hidden></section>';
const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = { pending: false, msg: '' }; SCRATCH.set(cs, s); } return s; };

/** The row's lines from the server's section (mountsOf): None, then what the account owns; empty when it owns none. Pure. */
export function mountLines(m) {
  if (!m || !m.owned.length) return [];
  return [{ id: null, name: t('mounts.none'), on: m.riding === null }].concat(m.owned.map((id) => ({ id, name: say(mountOf(id).name), on: m.riding === id })));
}

/** Paint the row; hidden while the account owns no mount. */
export function patchMount(root, ctx) {
  const box = root.querySelector('.gw-mount');
  if (!box) return;
  const lines = mountLines(mountsOf(ctx.character)), sc = scratchOf(ctx.character);
  prop(box, 'hidden', !lines.length);
  if (!lines.length) return;
  if (!box.querySelector('.gw-list')) box.innerHTML = SKELETON;
  rows(box.querySelector('.gw-list'), lines, {
    key: (l) => l.id || '-',
    build: () => element(ctx.doc, '<li class="hw-line hw-estate gw-tier"><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="mount-do"></button></li>'),
    patch: (li, l) => {
      text(li.querySelector('b'), l.name);
      text(li.querySelector('small'), l.on ? t('mounts.worn') : '');
      const btn = li.querySelector('[data-hs-act="mount-do"]');
      attr(btn, 'data-mount', l.id || '');
      text(btn, t('controls.equip'));
      cls(btn, 'is-on', !l.on);
      prop(btn, 'disabled', sc.pending);
      attr(btn, 'aria-pressed', String(l.on));
    },
  });
  text(box.querySelector('.gw-msg'), sc.msg);
}

/** A press in the row. True when the action was the row's. `sc`: where its wait and its words are kept (the new interface's is the window's own). */
export function actMount(ctx, action, el, repaint, sc = scratchOf(ctx.character)) {
  if (action !== 'mount-do') return false;
  const cs = ctx.character, m = mountsOf(cs), id = (el && el.getAttribute('data-mount')) || null;
  if (!m || sc.pending || id === m.riding || (id !== null && !m.owned.includes(id))) { repaint(); return true; }
  runIntent(sc, repaint, () => pickMount(ctx.account, cs, id), t('mounts.showing'), () => t('mounts.shown'), cs);
  return true;
}
