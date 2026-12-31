// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/find.js — THE SEARCH (?ui=iron): every setting, panel, combat text type, key and guide page that holds the words,
// each with the page it is on. A setting is changed right here; the rest have View.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { FLOATS, PAGES, PLAN, ROWS } from '../../../data/settings-iron.js';
import { fold } from '../../../data/lang.js';
import { pageShown, visible } from '../../settings-model.js';
import { IK } from '../../../render/iron-kit.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { ACCOUNT_GRACE_DAYS } from '../../../data/account-rules.js';
import { helpOf, labelOf, lineHtml, rowHtml } from './control.js';
import { keyList } from './keys.js';
import { guidePages } from './guide.js';

const PAGE_FOR = new Map(PAGES.flatMap((p) => p.sections.flatMap((s) => s.rows.map((id) => [id, p.id]))));

export function findHtml(ctx, q) {
  const words = fold(q).split(/\s+/).filter(Boolean), say = { days: ACCOUNT_GRACE_DAYS };
  const has = (...said) => { const hay = fold(said.join(' ')); return words.every((w) => hay.includes(w)); };
  const tag = (cat) => t('setwin.cat_' + cat), view = (cat, more) => IK.btn(t('setwin.view'), { act: 'cat', attrs: Object.assign({ 'data-cat': cat }, more) });
  const out = [];
  for (const r of Object.values(ROWS)) {
    const cat = PAGE_FOR.get(r.id);
    if (!cat || !visible(ctx, r) || PLAN[r.id] || r.bind.store === 'float' || cat === 'help') continue;
    /* the live window's own words count too, so a player who reads the language's row in another tongue still finds it */
    if (has(labelOf(r), helpOf(r, say), r.label || '', r.help || '')) out.push(rowHtml(r, { tag: tag(cat), told: true, say, press: r.type === 'action' || r.bind.store === 'server' ? view(cat) : '' }));
  }
  for (const [k, cat] of [['email', 'account'], ['password', 'account'], ['out', 'account'], ['others', 'account']]) if (has(t('setwin.row_' + k), t('setwin.row_' + k + '_h'))) out.push(lineHtml(t('setwin.row_' + k), t('setwin.row_' + k + '_h'), view(cat), { tag: tag(cat), told: true }));
  for (const id of Object.keys(PLAN)) if (visible(ctx, ROWS[id]) && has(labelOf(ROWS[id]))) out.push(lineHtml(t('setwin.hud_find', { name: labelOf(ROWS[id]) }), helpOf(ROWS[id]), view('hud'), { tag: tag('hud') }));
  for (const f of FLOATS) if (has(t('setwin.flt_' + f), t('setwin.monsters'), t('setwin.bosses'))) out.push(lineHtml(t('setwin.flt_' + f), '', view('combat'), { tag: tag('combat') }));
  if (pageShown(ctx, 'controls')) for (const k of keyList(ctx)) if (has(k.name)) out.push(lineHtml(k.name, '', '<kbd class="si-key">' + esc(k.label) + '</kbd>', { tag: tag('controls') }));
  /* a topic the words name comes before one that only speaks of them */
  const pages = guidePages(ctx).map((p, i) => ({ p, i, named: has(p.name) })).filter((x) => x.named || x.p.lines.some((l) => has(l)));
  for (const x of pages.sort((a, b) => Number(b.named) - Number(a.named) || a.i - b.i)) out.push(lineHtml(x.p.name, '', view('help', { 'data-guide': String(x.i) }), { tag: tag('help') }));
  return out.join('') || '<p class="si-none">' + esc(t('setwin.none')) + '</p>';
}
