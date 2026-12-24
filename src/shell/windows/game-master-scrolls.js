// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-scrolls.js — THE GAME MASTER WINDOW'S DEATHS PAGE (2380-death-scrolls.sql): a Scroll of Wrongful Death for each death the
// game caused.
//
// Pick how far back to look: every death of that stretch that cost something, all of them ticked, the ones without a scroll first (500 a page: after a press the list brings the next). Untick any, or type a hero, a monster or a ground to see
// some of them; what is listed and ticked is what the press gives, death by death, as the count beside it says. A death already given is said and never given again.
// The amounts are the server's record; none is typed here. Give and Take Back each ask for a new two-step code.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmtools.js';
import { attr, cls, element, markup, prop, rows, text } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { localWhen, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gmDeaths, gmScrollGive, gmScrollTake } from '../../session/gm-intents.js';
import { monsterName } from '../widgets/bits.js';
import { asker, gmRefusal, groundName, pageState } from './game-master-parts.js';

const SPANS = Object.freeze([[1, 'gmtools.ds_1h'], [6, 'gmtools.ds_6h'], [24, 'gmtools.ds_24h'], [72, 'gmtools.ds_3d'], [168, 'gmtools.ds_7d'], [720, 'gmtools.ds_30d']]);
const STATES = Object.freeze({ new: '', given: 'gmtools.ds_s_given', used: 'gmtools.ds_s_used', own: 'gmtools.ds_s_own' });
const stateOf = pageState(() => ({ hours: 24, filter: '', list: null, rest: 0, off: new Set(), taking: false }));

const skillXp = (d) => Object.entries(d.xp || {}).reduce((s, [k, n]) => s + (k === 'level' ? 0 : Number(n)), 0);
const levelXp = (d) => Number((d.xp || {}).level) || 0;
/** The deaths a filter leaves. Pure. */
export function deathsShown(list, filter) {
  const like = filter.trim().toLowerCase();
  return (list || []).filter((d) => !like || [d.hero, d.monster ? monsterName(d.monster) : '', groundName(d.hunt)].some((w) => String(w).toLowerCase().includes(like)));
}
/** What the press would name: the listed deaths still ticked that can be given one (or, taking back, that hold one unused). Pure. */
export const deathsPicked = (shown, off, taking) => shown.filter((d) => d.state === (taking ? 'given' : 'new') && !off.has(d.id));

const SKELETON = () => '<div class="gd"><div class="gd-list"><div class="gi-tools">' + IK.search({ placeholder: t('gmtools.ds_find'), label: t('gmtools.ds_find'), attrs: { 'data-hs-act': 'gd-find' } })
  + '<div class="ik-choices gd-spans" role="group">' + SPANS.map(([h, label]) => IK.btn(t(label), { act: 'gd-span', attrs: { 'data-id': h } })).join('') + '</div></div>'
  + '<div class="gt gd-table"><div class="gt-head"><input type="checkbox" class="gd-all" data-hs-act="gd-all" aria-label="' + esc(t('gmtools.ds_all')) + '"><span>'
  + ['gmtools.when', 'gmtools.hero', 'gmtools.ds_death', 'gmtools.ds_level_xp', 'gmtools.ds_skill_xp', 'gmtools.ds_scroll'].map((k) => esc(t(k))).join('</span><span>') + '</span></div><ul class="gt-rows gd-rows"></ul></div><p class="hh-empty gd-none"></p></div>'
  + '<div class="gd-side"><div class="ik-choices" role="group">' + IK.btn(t('gmtools.ds_give'), { act: 'gd-mode', attrs: { 'data-id': 'give' } }) + IK.btn(t('gmtools.ds_take'), { act: 'gd-mode', attrs: { 'data-id': 'take' } }) + '</div>'
  + '<h3 class="ik-sec">' + esc(t('gmtools.ds_title')) + '</h3><div class="gd-facts"></div><input class="hh-num gm-field gi-why gd-why" type="text" maxlength="200" aria-label="' + esc(t('gmtools.reason')) + '" placeholder="' + esc(t('gmtools.reason')) + '">'
  + IK.btn('', { primary: true, act: 'gd-go', cls: 'gl-full' }) + '<p class="gi-said gd-said" role="status" aria-live="polite"></p></div></div>';

function factsHtml(picked, taking) {
  const sum = (f) => whole(picked.reduce((s, d) => s + f(d), 0));
  return IK.row(t('gmtools.ds_n_deaths'), whole(picked.length)) + IK.row(t('gmtools.ds_n_players'), whole(new Set(picked.map((d) => d.player)).size)) + IK.row(t('gmtools.ds_level_xp'), sum(levelXp)) + IK.row(t('gmtools.ds_skill_xp'), sum(skillXp))
    + IK.row(t('gmtools.ds_blessings'), sum((d) => (d.blessing ? 1 : 0))) + (taking ? '' : IK.row(t('gmtools.ds_limit'), t('gmtools.ds_once')));
}

export function patchScrollsPage(root, ctx) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q);
  if (!root.firstChild) root.innerHTML = SKELETON();
  if (!st.list && !st.pending && !st.said) { run(root, ctx, (s) => read(ctx, s)); return; }
  for (const b of root.querySelectorAll('[data-hs-act="gd-span"]')) { attr(b, 'aria-pressed', String(Number(b.getAttribute('data-id')) === st.hours)); prop(b, 'disabled', st.pending); }
  for (const b of root.querySelectorAll('[data-hs-act="gd-mode"]')) attr(b, 'aria-pressed', String((b.getAttribute('data-id') === 'take') === st.taking));
  const shown = deathsShown(st.list, st.filter), can = deathsPicked(shown, new Set(), st.taking), picked = deathsPicked(shown, st.off, st.taking), now = Date.now();
  rows($('.gd-rows'), shown, {
    key: (d) => d.id,
    build: (d) => element(ctx.doc, '<li><label class="gt-row"><input type="checkbox" data-hs-act="gd-tick" data-id="' + d.id + '" aria-label="' + esc(d.hero) + '"><span>' + esc(localWhen(Date.parse(d.at), now)) + '</span><span>' + esc(d.hero) + '</span><span>'
      + esc([d.monster ? monsterName(d.monster) : '', groundName(d.hunt)].filter(Boolean).join(' · ')) + '</span><span>' + whole(levelXp(d)) + (d.level_from > d.level_to ? ' <small>' + esc(t('gmtools.ds_levels', { from: whole(d.level_from), to: whole(d.level_to) })) + '</small>' : '')
      + '</span><span>' + whole(skillXp(d)) + '</span><span></span></label></li>'),
    patch: (li, d) => {
      const box = li.querySelector('input'), may = d.state === (st.taking ? 'given' : 'new');
      prop(box, 'checked', may && !st.off.has(d.id)); prop(box, 'disabled', !may || st.pending);
      cls(li.firstElementChild, 'is-off', !may);
      text(li.firstElementChild.lastElementChild, STATES[d.state] ? t(STATES[d.state]) : '');
    },
  });
  const all = $('.gd-all');
  prop(all, 'checked', can.length > 0 && picked.length === can.length); prop(all, 'indeterminate', picked.length > 0 && picked.length < can.length); prop(all, 'disabled', !can.length || st.pending);
  text($('.gd-none'), !st.list ? t('gmtools.reading') : !shown.length ? t('gmtools.ds_none') : st.rest ? t('gmtools.ds_rest', { n: whole(st.rest) }) : ''); cls($('.gd-none'), 'is-on', !st.list || !shown.length || st.rest > 0);
  markup($('.gd-facts'), factsHtml(picked, st.taking));
  const go = $('[data-hs-act="gd-go"]');
  text(go, t(st.taking ? 'gmtools.ds_take_n' : 'gmtools.ds_give_n', { count: picked.length, n: whole(picked.length) })); prop(go, 'disabled', st.pending || !picked.length);
  text($('.gd-said'), st.said);
}
const run = asker(stateOf, patchScrollsPage);

async function read(ctx, st) {
  const r = await gmDeaths(ctx.account, st.hours, st.taking);
  if (!r.ok) { st.said = gmRefusal(r, ctx.character); return; }
  st.list = r.rows || []; st.rest = Number(r.rest) || 0;
}
/* a refusal of these calls in this page's words */
const refused = (r, ctx) => (r.error === 'no_deaths' ? t('gmtools.ds_no_deaths') : r.error === 'no_scrolls' ? t('gmtools.ds_no_scrolls') : gmRefusal(r, ctx.character));

function actScrollsPage(ctx, root, action, ev, btn) {
  const st = stateOf(ctx), again = () => { if (!st.pending) patchScrollsPage(root, ctx); };
  if (action === 'gd-find') { if (ev.type === 'input') { st.filter = btn.value; again(); } return false; }
  if (ev.type !== 'click' || st.pending) return false;
  if (action === 'gd-span') { Object.assign(st, { hours: Number(btn.getAttribute('data-id')), list: null, off: new Set(), said: '' }); again(); }
  if (action === 'gd-mode') { Object.assign(st, { taking: btn.getAttribute('data-id') === 'take', list: null, off: new Set(), said: '' }); again(); }
  if (action === 'gd-tick') { const id = Number(btn.getAttribute('data-id')); if (btn.checked) st.off.delete(id); else st.off.add(id); again(); }
  if (action === 'gd-all') { for (const d of deathsPicked(deathsShown(st.list, st.filter), new Set(), st.taking)) { if (btn.checked) st.off.delete(d.id); else st.off.add(d.id); } again(); }
  if (action === 'gd-go') run(root, ctx, async (s) => {
    const ids = deathsPicked(deathsShown(s.list, s.filter), s.off, s.taking).map((d) => d.id), why = root.querySelector('.gd-why'), taking = s.taking;
    if (!ids.length) return;
    const r = await (taking ? gmScrollTake : gmScrollGive)(ctx.account, ids, why.value.trim());
    if (!r.ok) { s.said = refused(r, ctx); return; }
    why.value = '';
    await read(ctx, s);
    if (!s.said) s.said = taking ? t('gmtools.ds_taken', { count: r.taken, n: whole(r.taken) }) : t('gmtools.ds_given', { count: r.given, n: whole(r.given) });
  });
  return false;
}
export const SCROLLS = Object.freeze({ id: 'deaths', label: 'gmtools.tab_deaths', acts: Object.freeze(['gd-']), patch: patchScrollsPage, act: actScrollsPage, opened: (ctx) => { Object.assign(stateOf(ctx), { list: null, said: '', off: new Set() }); } });
