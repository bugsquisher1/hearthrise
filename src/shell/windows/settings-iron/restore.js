// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/restore.js — THE FOOT OF A PAGE (?ui=iron): how many settings stand off their defaults, and the way back.
//
// Restore Defaults is one page's: it asks first, then writes every changed setting's default the way a press would, and Undo writes back what
// they were. The language and the session recording are never among them (src/data/settings-iron.js KEEP), and the account's page has none.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { restorable } from '../../../data/settings-iron.js';
import { read } from '../../settings-model.js';
import { choose, visible } from '../../settings-shown.js';
import { IK } from '../../../render/iron-kit.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { keyDefaults, keysChanged, setKeys } from './keys.js';
import { guideFoot } from './guide.js';

/* What a setting is for a player who never touched it, on this device now. */
const defaultOf = (ctx, r) => (r.bind.sw && typeof r.bind.sw.reducedOn === 'boolean' && ctx.reducedMotion() ? r.bind.sw.reducedOn : r.default);
/** The page's settings that stand off their defaults: [{ row, was, back }]. */
const changedOn = (ctx, cat) => restorable(cat).filter((r) => visible(ctx, r)).map((row) => ({ row, was: read(ctx, row), back: defaultOf(ctx, row) })).filter((c) => c.was !== c.back);
const countOf = (ctx, cat) => (cat === 'controls' ? keysChanged(ctx) : changedOn(ctx, cat).length);

const tipOf = (cat, name) => {
  const page = t('setwin.cat_' + cat), first = t('setwin.restore_tip', { page });
  if (cat === 'hud') return t('setwin.restore_tip_combat', { name }) + ' ' + t('setwin.restore_tip_hud');
  return cat === 'combat' ? first + ' ' + t('setwin.restore_tip_combat', { name }) : ['interface', 'social'].includes(cat) ? first + ' ' + t('setwin.restore_tip_' + cat) : first;
};

export function footHtml(ctx, v, name) {
  if (v.cat === 'help') return guideFoot(ctx);
  if (v.cat === 'account') return '<span class="si-dim">' + esc(t('setwin.restore_never')) + '</span>';
  const page = t('setwin.cat_' + v.cat), n = countOf(ctx, v.cat);
  if (v.ask && n) return '<span>' + esc(t('setwin.restore_ask', { page, n })) + '</span>' + IK.btn(t('setwin.restore'), { act: 'restore-yes', primary: true }) + IK.btn(t('setwin.cancel'), { act: 'restore-no' });
  return (v.undo ? '<span class="si-gold" role="status">' + esc(t('setwin.restored', { page })) + '</span>' + IK.btn(t('setwin.undo'), { act: 'undo' })
    : '<span class="si-dim">' + esc(n ? t('setwin.changed', { n }) : t('setwin.at_defaults')) + '</span>')
    + IK.btn(t('setwin.restore_all'), { act: 'restore', off: !n, attrs: { title: tipOf(v.cat, name) } });
}

export function actRestore(ctx, v, action) {
  if (action === 'restore') { v.ask = true; return true; }
  if (action === 'restore-no') { v.ask = false; return true; }
  if (action === 'restore-yes') {
    const done = v.cat === 'controls' ? setKeys(ctx, keyDefaults()) : changedOn(ctx, v.cat).map((c) => { choose(ctx, c.row, c.back); return c; });
    Object.assign(v, { ask: false, undo: done, copied: '', note: '' });
    return true;
  }
  if (action === 'undo' && v.undo) {
    if (v.cat === 'controls') setKeys(ctx, v.undo); else for (const c of v.undo) choose(ctx, c.row, c.was);
    v.undo = null;
    return true;
  }
  return false;
}
