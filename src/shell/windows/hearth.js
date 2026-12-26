// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hearth.js — THE HEARTH PANEL: THE COMPANY'S INNER FLAME (loaded on its first open: ./hearth-door.js; lane/cloud-company-flame,
//   21-flame-temper-imbue-loot.md section 1.5).
//
// One panel, a window on the desktop and a sheet on a phone (the shell's own frame). The account's one flame: its Level, its height
// against the room, the Rare chance the height gives and what it burns an hour while heroes hunt; the Remains every hero's bag holds,
// each with its Burn (one hr_flame_burn a hero, src/session/flame-intents.js burnRemainsOfAll: the whole stacks offered, the server takes what fits
// the room); the stoke rule, Keep full / Keep 2/3 / Off and Sell the rest (ONE hr_flame_stoke_set each). Every number is the server's `flame` section
// (../hearth-model.js), replaced by each envelope; nothing is predicted, every control is off while a press is in flight, and the answer's
// envelope (or the server's refusal, in its own words) is what moves the panel. Shown only while the server sends the section
// (src/data/shell-windows.js `section: 'flame'`): dark, the Hearth's stands open the bag as before.
// ════════════════════════════════════════════════════════════════════════
import { flameOf, STOKE_KEEPS } from '../../session/flame-sections.js';
import { bagOf, bankOf } from '../../session/item-sections.js';
import { burnRemainsOfAll, setStoke, setSellRest, setSpareBones } from '../../session/flame-intents.js';
import { hearthModel, keepTyped } from '../hearth-model.js';
import { rows, text, cls, attr, prop, style, element, markup } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { runIntent } from '../intent-words.js';
import { t } from '../../render/player-text.js';
import { moreHtml } from '../more.js';
import '../../data/text/late/hearth.js';
import { glossHtml } from '../../render/gloss.js';
import { uiIron } from '../../render/ui-skin.js';
import { bodyLoader } from '../body-loader.js';
import { holdAsks } from '../armed-ask.js';
import { lazySheet, sheets } from '../lazy-sheet.js';
import { forgeOpen } from '../../session/piece-sections.js';

const forgeSheet = lazySheet(new URL('../../styles/forge.css', import.meta.url).href + new URL(import.meta.url).search, 'forge');
/* THE NEW INTERFACE (?ui=iron): the Hearth as a look into its fire (./hearth-iron.js), its words and its sheet fetched with it the first time it is
   drawn. The presses below stay the only ones that send anything. */
const IRON = bodyLoader(new URL('./hearth-iron.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  sheets(lazySheet(new URL('../../styles/iron-town.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-town'), forgeSheet));
/* ...and in the other look the forging stands under the fire, fetched once the Great Hearth forges */
const FORGE = bodyLoader(new URL('./hearth-forge.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading', forgeSheet);

const SCRATCH = new WeakMap();
/* Display scratch per CharacterSession: a press in flight and the last answer's words (never a number the server owns). */
const scratchOf = (cs) => {
  let s = SCRATCH.get(cs);
  if (!s) { s = holdAsks('hearth', { pending: false, msg: '' }); SCRATCH.set(cs, s); }
  return s;
};

/* the house's ledger line (windows.css .hw-line): the name takes the row, the Burn sits at its end. Its own hfl- hooks: the friends list
   owns .hf-row, whose dot column squeezed a Remains' name under its Burn (lane/sig-flame visual gate) */
const rowHtml = () => '<li class="hw-line hfl-row"><span class="hw-line-name hfl-item"></span>'
  + '<button type="button" class="hh-tool" data-hs-act="flame-burn">' + esc(t('hearth.burn_all')) + '</button></li>';

/* THE ONE FIRE TAKES EVERY HERO'S REMAINS (playtest loop 12): the account's open heroes, the one on screen first, their bags and Storage as one list */
export const heroesOf = (ctx, cs) => [cs, ...(ctx.peers ? ctx.peers() : []).filter((p) => p && p !== cs)];
export function allRemains(heroes) {
  const sum = new Map();
  for (const r of [...heroes.flatMap((h) => bagOf(h) || []), ...(bankOf(heroes[0]) || [])]) sum.set(r.id, (sum.get(r.id) || 0) + r.qty);
  return [...sum].map(([id, qty]) => ({ id, qty }));
}
/* ...and the account's Storage, through the hero on screen, last */
export const holdersOf = (heroes, item) => [...heroes.map((h) => ({ cs: h, qty: ((bagOf(h) || []).find((r) => r.id === item) || { qty: 0 }).qty })),
  { cs: heroes[0], qty: ((bankOf(heroes[0]) || []).find((r) => r.id === item) || { qty: 0 }).qty, stored: true }].filter((h) => h.qty > 0);

/** The skeleton (built once per opening). */
export function renderHearth(ctx) {
  if (ctx && uiIron(ctx.doc)) return '<div class="hw-hearth is-iron ti ti-hearth"></div>';
  const segs = STOKE_KEEPS.map((k) => '<button type="button" class="hh-seg" data-hs-act="flame-keep" data-keep="' + esc(k) + '">'
    + esc(t('hearth.keep_' + k)) + '</button>').join('');
  /* the lead line first (lane/hearth-clarity): what the window is for, then the luck it gives, the fire as a bar, what hunting uses */
  return '<div class="hw-hearth">'
    + '<p class="hfl-lead">' + esc(t('hearth.lead')) + '</p>'
    + '<h3 class="hw-ledger-head is-on hfl-luck"></h3>'
    + '<span class="hw-skill-bar hfl-bar" role="meter" aria-label="' + esc(t('hearth.fire_meter')) + '" aria-valuemin="0" aria-valuemax="100"><i class="hw-skill-fill"></i></span>'
    + '<p class="hs-note hfl-full"></p>'
    + '<h3 class="hw-ledger-head is-on">' + esc(t('hearth.remains_head')) + '</h3>'
    + '<ul class="hw-ledger hfl-remains" aria-label="' + esc(t('hearth.remains_head')) + '"></ul><p class="hh-empty hfl-none">' + esc(t('hearth.remains_none')) + '</p>'
    /* DETAILS (Tyler 2026-12-19): the fire's own numbers and the burning a hunt does by itself */
    + moreHtml('<p class="hs-note hfl-height"></p><p class="hs-note hfl-burns"></p><p class="hs-note hfl-title"></p>'
    + '<p class="hs-note hfl-stoke">' + glossHtml('stoke', t('hearth.stoke_label')) + ' <span class="hh-segs" role="group" aria-label="' + esc(t('hearth.stoke_label')) + '">'
    + segs + '</span></p><p class="hs-note hfl-sell"><button type="button" class="hh-seg" data-hs-act="flame-sell-rest">' + esc(t('hearth.sell_rest')) + '</button></p>'
    + '<p class="hs-note hfl-bones"><button type="button" class="hh-seg" data-hs-act="flame-bones">' + esc(t('hearth.bones')) + '</button> <label>' + esc(t('hearth.bones_keep'))
    + ' <input class="hh-num" type="text" inputmode="numeric" autocomplete="off" maxlength="9" data-hs-act="flame-bones-keep"></label></p>'
    + '<p class="hs-note">' + esc(t('hearth.stoke_note')) + '</p>')
    + '<section class="hfl-forge" hidden></section><p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';
}

renderHearth.patch = function patchHearth(body, ctx) {
  const cs = ctx.character;
  const root = body.querySelector('.hw-hearth');
  if (!cs || !root) return;
  const sc = scratchOf(cs);
  if (root.classList.contains('is-iron')) {
    const again = () => { if (body.isConnected !== false) renderHearth.patch(body, ctx); };
    if (IRON.body) IRON.body.patchIron(root, ctx, sc, again); else { text(root, IRON.words()); IRON.load(again); }
    return;
  }
  const m = hearthModel(flameOf(cs), allRemains(heroesOf(ctx, cs)), sc.pending);
  attr(root, 'hidden', m ? null : '');
  if (!m) return;
  text(root.querySelector('.hfl-luck'), m.luck);
  text(root.querySelector('.hfl-title'), m.title);
  text(root.querySelector('.hfl-height'), m.height);
  const bar = root.querySelector('.hfl-bar');
  const pct = Math.round(m.fill * 1000) / 10;
  attr(bar, 'aria-valuenow', String(pct));
  style(bar.firstChild, 'width', pct + '%');
  const burns = root.querySelector('.hfl-burns');
  text(burns, m.burns);
  attr(burns, 'hidden', m.burns ? null : '');
  const full = root.querySelector('.hfl-full');
  text(full, m.full ? t('hearth.full') : '');
  attr(full, 'hidden', m.full ? null : '');
  rows(root.querySelector('.hfl-remains'), m.remains, {
    key: (r) => r.id, build: () => element(ctx.doc, rowHtml()),
    patch: (li, r) => {
      text(li.querySelector('.hfl-item'), whole(r.qty) + ' ' + r.name);
      const b = li.querySelector('[data-hs-act="flame-burn"]');
      attr(b, 'data-item', r.id);
      attr(b, 'aria-label', t('hearth.burn_label', { item: r.name }));
      /* off while a press is in flight, or while the fire is full: the "Flame is full" line above says so (say-why SW-2) */
      prop(b, 'disabled', sc.pending || m.full);
    },
  });
  cls(root.querySelector('.hfl-none'), 'is-on', m.remains.length === 0);
  for (const b of root.querySelectorAll('[data-hs-act="flame-keep"]')) {
    const k = m.keeps.find((x) => x.keep === b.getAttribute('data-keep'));
    attr(b, 'aria-pressed', String(!!(k && k.on)));
    /* the pressed target stays a live button that does nothing (aria-pressed says it is the rule; act reads k.can) */
    prop(b, 'disabled', sc.pending);
  }
  const sell = root.querySelector('[data-hs-act="flame-sell-rest"]');
  attr(sell, 'aria-pressed', String(m.sellRest.on));
  /* off only while a press is in flight, as the stoke targets (act reads sellRest.can) */
  prop(sell, 'disabled', sc.pending);
  const bones = root.querySelector('.hfl-bones'), keepField = bones.querySelector('input');
  prop(bones, 'hidden', !m.bones);
  if (m.bones) {
    attr(bones.querySelector('button'), 'aria-pressed', String(m.bones.on));
    prop(bones.querySelector('button'), 'disabled', sc.pending);
    prop(keepField, 'disabled', sc.pending || !m.bones.on);
    if (keepField !== ctx.doc.activeElement) prop(keepField, 'value', whole(m.bones.keep));
  }
  const forge = root.querySelector('.hfl-forge'), on = forgeOpen(cs);
  prop(forge, 'hidden', !on);
  if (on && !FORGE.body) FORGE.load(() => ctx.refresh('hearth'));
  if (on && FORGE.body) markup(forge, FORGE.body.wholeHtml(ctx, sc));
  text(root.querySelector('.hh-intent-msg'), sc.msg);
};

/* the new drawing alone answers the pointer (its tooltips) */
Object.defineProperty(renderHearth, 'events', { get: () => (IRON.body ? ['mouseover', 'mouseout', 'input'] : []) });

renderHearth.act = function actHearth(ctx, body, action, ev, el) {
  const cs = ctx.character;
  if (cs && body.querySelector('.hw-hearth.is-iron') && (!IRON.body || IRON.body.actIron(ctx, body, scratchOf(cs), action, ev, el, () => ctx.refresh('hearth')))) return true;
  if (cs && action.startsWith('forge-')) return !FORGE.body || ev.type !== 'click' || FORGE.body.actForge(ctx, scratchOf(cs), action, el, () => ctx.refresh('hearth'));
  if (!cs || !['flame-burn', 'flame-keep', 'flame-sell-rest', 'flame-bones', 'flame-bones-keep'].includes(action)) return false;
  const sc = scratchOf(cs);
  const repaint = () => ctx.refresh('hearth');
  const m = hearthModel(flameOf(cs), allRemains(heroesOf(ctx, cs)), sc.pending);
  if (!m) return true;
  if (action === 'flame-burn') {
    const r = m.remains.find((x) => x.id === el.getAttribute('data-item'));
    if (!r || !r.canBurn) return true;
    runIntent(sc, repaint, () => burnRemainsOfAll(ctx.account, holdersOf(heroesOf(ctx, cs), r.id), r.id), t('hearth.burning'),
      (a) => (a.kept > 0 ? t('hearth.burned_kept', { n: whole(a.burned || 0), kept: whole(a.kept) }) : t('hearth.burned', { n: whole(a.burned || 0) })), cs);
    return true;
  }
  const quiet = uiIron(ctx.doc);   // the new window's lit row and its mark are the answer (hearth-iron.js)
  if (action === 'flame-sell-rest') {
    if (!m.sellRest.can) return true;
    const on = !m.sellRest.on;
    runIntent(sc, repaint, () => setSellRest(ctx.account, cs, on), t('hearth.stoke_setting'), () => (quiet ? '' : t(on ? 'hearth.sell_rest_on' : 'hearth.sell_rest_off')), cs);
    return true;
  }
  if (action === 'flame-bones' || action === 'flame-bones-keep') {
    if (!m.bones || !m.bones.can || (action === 'flame-bones-keep' && ev.type !== 'change')) return true;
    const keep = action === 'flame-bones-keep' ? keepTyped(el.value) : undefined, on = !m.bones.on;
    sc.typed = null;
    if (keep === null || keep === m.bones.keep) { el.value = whole(m.bones.keep); return true; }
    runIntent(sc, repaint, () => setSpareBones(ctx.account, cs, keep === undefined ? { on } : { keep }), t('hearth.stoke_setting'),
      () => (quiet ? '' : keep === undefined ? t(on ? 'hearth.bones_on' : 'hearth.bones_off') : t('hearth.bones_kept', { n: whole(keep) })), cs);
    return true;
  }
  const k = m.keeps.find((x) => x.keep === el.getAttribute('data-keep'));
  if (!k || !k.can) return true;
  runIntent(sc, repaint, () => setStoke(ctx.account, cs, k.keep), t('hearth.stoke_setting'), () => (quiet ? '' : t('hearth.stoke_set', { rule: k.label })), cs);
  return true;
};
