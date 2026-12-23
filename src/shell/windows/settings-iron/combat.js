// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/combat.js — COMBAT TEXT (?ui=iron): the presets, whose text shows, and the table over monsters and bosses.
//
// A preset (src/data/settings-iron.js PRESETS) is its set of switches and whose text shows, written into the viewed hero's own settings; any
// switch thrown by hand makes it Custom, since the lit preset is always worked out from what stands. Apply to All Heroes copies the viewed
// hero's to every hero this account has open, and says so when one is not.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { FLOATS, PRESETS, ROWS } from '../../../data/settings-iron.js';
import { nameOf } from '../../../session/item-sections.js';
import { peersOf, read } from '../../settings-model.js';
import { floatShown } from '../../../hunt-view/float-prefs.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { rowHtml, switchHtml } from './control.js';

const standing = (cs) => Object.fromEntries(FLOATS.map((f) => [f, { regular: floatShown(cs, f, 'regular'), boss: floatShown(cs, f, 'boss') }]));
const same = (p, shows, from) => p.from === from && FLOATS.every((f) => p.shows[f].regular === shows[f].regular && p.shows[f].boss === shows[f].boss);
const lit = (ctx) => { const shows = standing(ctx.character), from = read(ctx, ROWS['text.from']); return PRESETS.find((p) => same(p, shows, from)) || null; };

export function combatHtml() {
  return '<div class="si-presets" role="group" aria-label="' + esc(t('setwin.sec_presets')) + '">' + PRESETS.map((p) => IK.btn(t('setwin.pre_' + p.id), { act: 'preset', attrs: { 'data-id': p.id, title: t('setwin.pre_' + p.id + '_h') } })).join('') + '</div>'
    + '<div class="si-copy"></div>' + '<div class="si-pair">' + rowHtml(ROWS['text.from']) + rowHtml(ROWS['loot.ground']) + '</div>'
    + '<div class="si-table"><b>' + esc(t('setwin.show_over')) + '</b><b>' + esc(t('setwin.monsters')) + '</b><b>' + esc(t('setwin.bosses')) + '</b>'
    + FLOATS.map((f) => '<span>' + esc(t('setwin.flt_' + f)) + '</span><span>' + switchHtml(ROWS['float.' + f + '.regular']) + '</span><span>' + switchHtml(ROWS['float.' + f + '.boss']) + '</span>').join('') + '</div>';
}
/** The name of the preset the viewed hero's settings are, or Custom. */
combatHtml.current = (ctx) => { const p = lit(ctx); return t('setwin.pre_' + (p ? p.id : 'custom')); };

export function patchCombat(page, ctx, v) {
  const on = lit(ctx);
  for (const b of page.querySelectorAll('[data-hs-act="preset"]')) attr(b, 'aria-pressed', String(!!on && b.getAttribute('data-id') === on.id));
  markup(page.querySelector('.si-copy'), (v.copied ? '<span class="si-gold" role="status">' + esc(t(v.copied)) + '</span>' : '<span class="si-dim">' + esc(t('setwin.current', { name: combatHtml.current(ctx) })) + '</span>')
    + IK.btn(t('setwin.copy'), { act: 'copy', off: !!v.copied, attrs: { title: t('setwin.copy_h', { name: nameOf(ctx.character) || '' }) } }));
}

export function actCombat(ctx, v, action, el) {
  if (action === 'preset') {
    const p = PRESETS.find((x) => x.id === el.getAttribute('data-id'));
    if (!p) return false;
    ctx.character.setResidue('combatText', p.shows);
    ctx.character.setResidue('textFrom', p.from);
    v.copied = ''; v.undo = null;
    return true;
  }
  if (action !== 'copy') return false;
  const heroes = peersOf(ctx), shows = standing(ctx.character), from = read(ctx, ROWS['text.from']);
  for (const cs of heroes) if (cs !== ctx.character) { cs.setResidue('combatText', shows); cs.setResidue('textFrom', from); }
  const all = ((ctx.account && ctx.account.lastRoster && ctx.account.lastRoster()) || []).filter((r) => r.exists).length;
  v.copied = all > heroes.length ? 'setwin.copy_closed' : 'setwin.copied';
  return true;
}
