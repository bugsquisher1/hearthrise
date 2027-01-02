// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron.js — SETTINGS (?ui=iron; the owner's approved Settings, 2026-12-22): the pages down the left, whose each
// setting is on its section, one page at a time on the right, and Restore Defaults at the foot.
//
// ./settings.js fetches this body, its words and its sheet (src/styles/iron-settings.css) the first time it is drawn under the new interface.
// What stands on which page is src/data/settings-iron.js; reading and writing a setting is ../settings-model.js, the live window's own. The
// parts that are not plain rows: settings-iron/combat.js (presets and their table), plan.js (the HUD), keys.js, guide.js, account.js, and
// preview.js, the small fight that shows Combat Text, Effects and Accessibility at work.
//
// A page is built once, when it or the search changes, then patched in place. `v` is this opening's own state: the page, the words searched,
// the open question, what Undo would put back. Nothing in it is a setting.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/setwin.js';
import { ADVANCED, PAGES, PAGE_INDEX, PAGE_OF, ROWS } from '../../data/settings-iron.js';
import { nameOf } from '../../session/item-sections.js';
import { read, visible, write } from '../settings-model.js';
import { IK } from '../../render/iron-kit.js';
import { attr, markup, prop, text } from '../../render/paint.js';
import { MINUS } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { ACCOUNT_GRACE_DAYS } from '../../data/account-rules.js';
import { patchRows, pressOf, rowHtml } from './settings-iron/control.js';
import { actCombat, combatHtml, patchCombat } from './settings-iron/combat.js';
import { actPlan, patchPlan, planHtml } from './settings-iron/plan.js';
import { actKeys, keysHtml } from './settings-iron/keys.js';
import { guideHtml } from './settings-iron/guide.js';
import { actAccount, changeHtml, patchAccount, signHtml, wipeHtml, dataHtml } from './settings-iron/account.js';
import { footHtml, actRestore } from './settings-iron/restore.js';
import { findHtml } from './settings-iron/find.js';
import { actDesk, deskHtml, patchDesk } from './settings-iron/desk.js';
import { patchSize } from './settings-iron/size.js';
import { actPrivacy, patchPrivacy, privacyHtml } from './settings-iron/privacy.js';
import { discordHtml, discordSig, patchDiscord } from './settings-iron/discord.js';
import { actDiscord, pressDiscord } from './settings-discord.js';
import { previewHtml, mountPreview } from './settings-iron/preview.js';
import { whileOpen } from '../while-open.js';

const VIEW = new WeakMap();   // the window's root -> this opening's state
const viewOf = (root) => { let v = VIEW.get(root); if (!v) { v = { cat: 'common', adv: false, q: '', guide: 0, ask: false, undo: null, copied: '', key: '', note: '', form: '', code: '', said: {}, busy: '', sig: '', hero: null }; VIEW.set(root, v); } return v; };
/* another page, or another hero: what was asked of the last one is over */
const settle = (v) => Object.assign(v, { ask: false, undo: null, copied: '', key: '', note: '', form: '', code: '', said: {} });
const go = (v, cat) => { settle(v); v.cat = PAGE_INDEX[cat] ? cat : 'common'; v.q = ''; v.adv = v.adv || ADVANCED.includes(v.cat); };

/* The help shows under the label where a page is read rather than flipped through; Interface keeps it on the hover, as approved. */
const TOLD = new Set(['display', 'sound', 'alerts', 'social', 'account', 'access']);
/* a page whose settings show in the small fight above them */
const SHOWS = new Set(['combat', 'effects', 'access']);

const scopeWords = (id, name) => (id === 'hero' ? [t('setwin.hero_only', { name }), t('setwin.hero_tip')] : id === 'all' ? [t('setwin.all_heroes'), t('setwin.all_tip')]
  : id === 'account' ? [t('setwin.account'), t('setwin.account_tip')] : [t('setwin.device'), t('setwin.device_tip')]);
const scopeHtml = (id, name) => { const [said, tip] = scopeWords(id, name); return '<span class="si-scope is-' + id + '" title="' + esc(tip) + '"><i></i>' + esc(said) + '</span>'; };
const headHtml = (s, name) => '<div class="ik-sec si-sec"><span>' + esc(t('setwin.sec_' + s.id)) + '</span>' + (s.scope ? scopeHtml(s.scope, name) : '') + '</div>';

const catHtml = (p) => '<button type="button" class="si-cat' + (ADVANCED.includes(p.id) ? ' is-adv' : '') + '" data-hs-act="cat" data-cat="' + p.id + '">' + esc(t('setwin.cat_' + p.id)) + '</button>';
function build(root) {
  root.innerHTML = '<div class="si-side">' + IK.search({ placeholder: t('setwin.search'), label: t('setwin.search_label'), attrs: { 'data-hs-act': 'search' } })
    + '<nav class="si-cats" aria-label="' + esc(t('panes.setting_categories')) + '">' + PAGES.filter((p) => !ADVANCED.includes(p.id)).map(catHtml).join('')
    + '<button type="button" class="si-cat is-fold" data-hs-act="advanced" aria-expanded="false">' + esc(t('setwin.advanced')) + '<i aria-hidden="true"></i></button>' + PAGES.filter((p) => ADVANCED.includes(p.id)).map(catHtml).join('') + '</nav>' + '</div>'
    + '<div class="si-page" tabindex="-1"></div><div class="si-foot"></div>';
}

function relatedHtml(ctx, v) {
  const said = (id) => { const x = read(ctx, ROWS[id]); return x === true ? t('setwin.on') : x === false ? t('setwin.off') : x + '%'; };
  return [['ui.idleMotion', 'interface'], ['ui.windowOpacity', 'interface'], ['', 'combat'], ['fx.marks', 'effects'], ['fx.monster', 'effects']].map(([id, cat]) =>
    '<div class="si-row"><span class="si-label">' + esc(id ? t('setwin.row_' + ROWS[id].k) : t('setwin.cat_combat')) + '</span><span class="si-go"><b>' + esc(id ? said(id) : combatHtml.current(ctx)) + '</b>'
    + IK.btn(t('setwin.view'), { act: 'cat', link: true, attrs: { 'data-cat': cat } }) + '</span></div>').join('');
}

/* a section that is not plain rows: its rows, drawn its own way */
const PARTS = Object.freeze({
  plan: planHtml, presets: combatHtml,
  related: () => '<div data-part="related"></div>', keys: () => '<div data-part="keys"></div>', guide: () => '<div data-part="guide" class="si-guide"></div>',
  sign: signHtml, data: dataHtml, desk: deskHtml, privacy: privacyHtml, discord: discordHtml,
});
const DRAWN = Object.freeze({ related: relatedHtml, keys: keysHtml, guide: guideHtml });

function pageHtml(ctx, v, name) {
  const p = PAGE_INDEX[v.cat];
  if (v.form) return v.form === 'delete' ? wipeHtml() : changeHtml(v);
  return (SHOWS.has(v.cat) ? previewHtml(v.cat) : '') + p.sections.filter((s) => s.part !== 'discord' || s.rows.every((id) => visible(ctx, ROWS[id]))).map((s) => (s.id === 'guide' ? '' : headHtml(s, name))
    + (s.part ? PARTS[s.part](ctx, v, s) : s.rows.filter((id) => visible(ctx, ROWS[id])).map((id) => rowHtml(ROWS[id], { told: TOLD.has(v.cat), press: pressOf(ROWS[id]), say: { days: ACCOUNT_GRACE_DAYS } })).join(''))).join('');
}

/** Draw the window into its root. `want`: the live category a press elsewhere asked for. */
export function patchIron(root, ctx, want) {
  const v = viewOf(root), name = nameOf(ctx.character) || '';
  if (!root.firstElementChild) {
    build(root);
    /* full screen can end without this window (Esc, F11): its switch follows */
    whileOpen(root, ctx.doc, 'fullscreenchange', () => ctx.refresh('settings'));
  }
  if (want) go(v, PAGE_OF[want] || want);
  if (v.hero !== ctx.character) { settle(v); v.hero = ctx.character; }
  const page = root.querySelector('.si-page'), find = root.querySelector('[data-hs-act="search"]');
  attr(root, 'data-cat', v.q ? 'find' : v.cat);
  if (root.ownerDocument.activeElement !== find) prop(find, 'value', v.q);
  for (const b of root.querySelectorAll('.si-cats > button')) { attr(b, 'aria-current', !v.q && b.getAttribute('data-cat') === v.cat ? 'page' : null); if (b.classList.contains('is-adv')) prop(b, 'hidden', !v.adv); }
  const fold = root.querySelector('.si-cat.is-fold'); attr(fold, 'aria-expanded', String(v.adv)); text(fold.lastElementChild, v.adv ? MINUS : '+');
  const shown = v.q ? '' : PAGE_INDEX[v.cat].sections.flatMap((s) => s.rows).filter((id) => visible(ctx, ROWS[id])).join();
  const sig = [v.q, v.cat, v.form, name, shown, discordSig(ctx, v)].join('|');
  if (sig !== v.sig) {
    const kept = v.sig.startsWith([v.q, v.cat].join('|') + '|');
    v.sig = sig;
    page.innerHTML = v.q ? findHtml(ctx, v.q) : pageHtml(ctx, v, name);
    if (!kept) page.scrollTop = 0;
    const box = page.querySelector('.si-preview');
    if (box) mountPreview(box, ctx);
  }
  patchRows(page, ctx, ROWS, (r) => ['sound.volume', 'sound.fight', 'sound.loot', 'sound.ui'].includes(r.id) && !read(ctx, ROWS['sound.on']));
  for (const part of page.querySelectorAll('[data-part]')) { const id = part.getAttribute('data-part'); if (DRAWN[id]) markup(part, DRAWN[id](ctx, v)); }
  if (page.querySelector('.si-plan')) patchPlan(page, ctx);
  if (page.querySelector('.si-presets')) patchCombat(page, ctx, v);
  patchDesk(page, ctx);
  patchSize(page, ctx);
  patchPrivacy(page, ctx, v);
  patchDiscord(page, ctx, v);
  if (!v.q && v.cat === 'account') patchAccount(page, ctx, v);
  markup(root.querySelector('.si-foot'), v.q ? '' : footHtml(ctx, v, name));
}

/** Every press in the window. True: the window is drawn again. */
export function actIron(ctx, root, action, ev, el, repaint) {
  const v = viewOf(root), click = ev.type === 'click';
  if (action === 'search') { if (ev.type !== 'input') return false; v.q = el.value.trim(); if (v.q) settle(v); return true; }
  if (action === 'set') {
    if (ev.type !== 'change' && !(ev.type === 'input' && el.type === 'range')) return false;
    const r = ROWS[el.getAttribute('data-sid')];
    if (!r) return false;
    v.undo = null; v.copied = '';
    if (!actPrivacy(ctx, v, r, el.value, repaint)) write(ctx, r, r.type === 'slider' ? Number(el.value) : el.value);
    return true;
  }
  if (action.startsWith('acc-')) return actAccount(ctx, root, v, action, ev, repaint);
  if (!click) return false;
  if (action === 'tog') {
    const r = ROWS[el.getAttribute('data-sid')];
    if (!r) return false;
    v.undo = null; v.copied = '';
    if (actDesk(ctx, r, el.getAttribute('aria-checked') !== 'true', repaint) || actPrivacy(ctx, v, r, el.getAttribute('aria-checked') !== 'true', repaint)
      || actDiscord(ctx, v, r, el.getAttribute('aria-checked') !== 'true', repaint)) return true;
    write(ctx, r, el.getAttribute('aria-checked') !== 'true');
    return true;
  }
  if (action === 'cat') { const at = el.getAttribute('data-guide'); go(v, el.getAttribute('data-cat')); if (at) v.guide = Number(at); return true; }
  if (action === 'advanced') { v.adv = !v.adv; if (!v.adv && ADVANCED.includes(v.cat)) { settle(v); v.cat = 'common'; } return true; }
  if (action === 'discord') return pressDiscord(ctx, v, repaint);
  if (action === 'guide') { v.guide = Number(el.getAttribute('data-n')) || 0; return true; }
  if (action === 'open') { const r = ROWS[el.getAttribute('data-sid')]; if (r && r.open && r.tab) ctx.wm.openTab(r.open, r.tab); else if (r && r.open) ctx.show(r.open); return false; }
  return actRestore(ctx, v, action) || actCombat(ctx, v, action, el) || actPlan(ctx, v, action, el) || actKeys(ctx, v, action, el);
}
