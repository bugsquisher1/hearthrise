// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/glow-body.js — THE WEAPON GLOW ROW, DRAWN, BOUGHT AND PICKED (the Outfit tab's Glow section, loaded by its
//   door ./glow.js the first time the server sends the section; lane/gl3-glow-client, 12-targets 9.5a, 11-build-audit GL-3).
//
// The gold tiers as ledger lines (owned, the next with the server's price, the later ones by name) and None. Buy asks first (the tier
// and its price), Pay sends ONE hr_weapon_glow_buy at the price the player SAW; Show sends ONE hr_weapon_glow_pick (an owned tier, or
// None). Every control is off while a press is out, and the lines change only from the answer's envelope (rule 11). A refusal is said
// in plain words (src/data/refusal-words.js `weapon_glow_buy`, `weapon_glow_pick`). This module and the tiers' rows
// (src/data/hall-works.js WEAPON_GLOW) stay off the town's boot path. It wears the House's ledger classes, so no stylesheet grows.
// ════════════════════════════════════════════════════════════════════════
import { WEAPON_GLOW } from '../../../data/hall-works.js';
import { weaponGlowOf } from '../../../session/weapon-glow-sections.js';
import { buyWeaponGlow, pickWeaponGlow } from '../../../session/weapon-glow-intents.js';
import { goldOf } from '../../../session/item-sections.js';
import { text, cls, prop, rows, element, attr } from '../../../render/paint.js';
import { whole, gold } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/glow.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { runIntent } from '../../intent-words.js';
import { holdAsks } from '../../armed-ask.js';
import { createWeaponGlow } from '../../../world/weapon-glow.js';

const NAMES = Object.freeze(Object.fromEntries(WEAPON_GLOW.gold.map((g) => [g.id, g.name])));
const ORDER = Object.freeze(WEAPON_GLOW.gold.map((g) => g.id));
/** The name of tier `id`, or null for a tier this build has no row for. */
const glowName = (id) => (typeof id === 'string' && Object.hasOwn(NAMES, id) ? NAMES[id] : null);
const HOURS = Object.freeze(Object.fromEntries(WEAPON_GLOW.gold.map((g) => [g.id, g.hoursPm])));

/** A later tier's line: the tier before it, and its price scaled from the server's quote for the next tier (null: no quote). Pure. */
export function laterNote(id, nx) {
  const i = ORDER.indexOf(id);
  const before = i > 0 ? glowName(ORDER[i - 1]) : null;
  if (!before) return '';
  const price = nx && Number.isFinite(nx.price) && HOURS[nx.tier] > 0 && HOURS[id] > 0 ? Math.round(nx.price * HOURS[id] / HOURS[nx.tier]) : null;
  return price === null ? t('glow.needs_bare', { name: before }) : t('glow.needs', { name: before, price: gold(price) });
}

const SKELETON = '<h3 class="hs-sub">' + esc(t('glow.head')) + '</h3>'
  + '<p class="hs-note">' + esc(t('glow.lead')) + '</p>'
  + '<ol class="hw-ledger gw-list" aria-label="' + esc(t('glow.head')) + '"></ol>'
  + '<p class="hd-next gw-next"></p><p class="hw-why gw-why"></p>'
  + '<div class="gw-confirm" hidden><p class="gw-confirm-q"></p><div class="hw-confirm-do">'
  + '<button type="button" class="hw-primary" data-hs-act="glow-yes"></button>'
  + '<button type="button" class="hh-tool" data-hs-act="glow-no">' + esc(t('controls.cancel')) + '</button></div></div>'
  + '<p class="hh-intent-msg gw-msg" role="status" aria-live="polite"></p>';
const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('character', { ask: null, pending: false, msg: '' }, { ask: null }); SCRATCH.set(cs, s); } return s; };

/**
 * What the row shows, from the server's section `w` (weaponGlowOf), the purse (null unknown) and whether a press is out. Pure.
 * lines: None first, then every tier the server owns or sells, in buying order; state 'shown' | 'owned' | 'next' | 'later'.
 */
export function glowView(w, purse, pending) {
  if (!w) return { shown: false, lines: [], canBuy: false, canPick: false, why: '', next: '' };
  const ids = ORDER.concat(w.owned.filter((id) => !ORDER.includes(id)));
  const nx = w.next;
  const lines = [{ id: null, name: t('glow.none'), state: w.shown === null ? 'shown' : 'owned', note: '' }].concat(ids.filter((id) => glowName(id)).map((id) => ({
    id, name: glowName(id),
    state: w.shown === id ? 'shown' : w.owned.includes(id) ? 'owned' : nx && nx.tier === id ? 'next' : 'later', note: '',
  })));
  /* a later tier says the tier before it and its price (playtest 2026-12-01: Steel Glow showed nothing): the price is the server's next
     price scaled by the tiers' hours of the same wage, display only (no press reads it; its Buy is off until the server quotes it) */
  for (const l of lines) if (l.state === 'later') l.note = laterNote(l.id, nx);
  const short = !!nx && purse !== null && purse < nx.price;
  return {
    shown: true, lines,
    canBuy: !!nx && w.available && !short && !pending && !!glowName(nx.tier),
    canPick: !pending,
    why: short ? t('glow.short', { price: gold(nx.price), purse: whole(purse) }) : '',
    next: !nx ? (w.why === 'glows_complete' ? t('glow.all') : '') : t('glow.next', { name: glowName(nx.tier) || '', price: gold(nx.price) }),
  };
}

/* the glow's own drawing, one a page */
let art = null;

/** The glow the hero in the niche wears, `{ tier, art }`, or null for none: the tier whose Buy is being asked, else the line under the pointer,
    else the one equipped. A look tried on is only drawn: nothing is sent. */
export function glowTried(ctx) {
  const w = weaponGlowOf(ctx.character), sc = scratchOf(ctx.character);
  const tier = !w ? null : sc.ask ? sc.ask.tier : sc.over !== undefined ? sc.over : w.shown;
  if (!tier) return null;
  if (!art) art = createWeaponGlow({ doc: ctx.doc, version: new URL(import.meta.url).searchParams.get('v') || '' });
  return { tier, art };
}

/* a line under the pointer is tried on the hero in the niche until the pointer leaves the list */
function tryOnHover(list, sc, repaint) {
  const over = (tier) => { if (sc.over !== tier) { sc.over = tier; repaint(); } };
  list.addEventListener('pointerover', (ev) => { const li = ev.target.closest('.gw-tier'); if (li) over(li.getAttribute('data-tier') || null); });
  list.addEventListener('pointerleave', () => over(undefined));
}

/** Paint the row into the door's box from the server's section; hidden while the server sends none. */
export function patchGlow(box, ctx, repaint = () => {}) {
  const cs = ctx.character;
  const w = weaponGlowOf(cs);
  const sc = scratchOf(cs);
  const v = glowView(w, goldOf(cs), sc.pending);
  prop(box, 'hidden', !v.shown);
  if (!v.shown) return;
  if (!box.querySelector('.gw-list')) { box.innerHTML = SKELETON; sc.over = undefined; tryOnHover(box.querySelector('.gw-list'), sc, repaint); }
  rows(box.querySelector('.gw-list'), v.lines, {
    key: (l) => l.id || '-',
    build: () => element(ctx.doc, '<li class="hw-line hw-estate gw-tier"><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="glow-do"></button></li>'),
    patch: (li, l) => {
      text(li.querySelector('b'), l.name);
      text(li.querySelector('small'), l.state === 'next' ? gold(w.next.price) : l.state === 'shown' ? t('glow.worn') : l.state === 'owned' && l.id ? t('glow.owned') : l.note || '');
      const btn = li.querySelector('[data-hs-act="glow-do"]');
      attr(btn, 'data-tier', l.id || '');
      attr(li, 'data-tier', l.id || '');
      text(btn, l.state === 'next' || l.state === 'later' ? t('controls.buy') : t('controls.equip'));
      cls(btn, 'is-on', l.state === 'next' || l.state === 'owned');
      /* only the next tier's Buy and an owned tier's Equip show (is-on); Buy says why it is off on the line under the list */
      prop(btn, 'disabled', l.state === 'next' ? !v.canBuy : sc.pending);
      attr(btn, 'aria-pressed', String(l.state === 'shown'));
      cls(li, 'is-next', l.state === 'next');
      cls(li, 'is-locked', l.state === 'later');
    },
  });
  text(box.querySelector('.gw-next'), v.next);
  text(box.querySelector('.gw-why'), v.why);
  /* a quote never outlives the envelope it came from: an ask whose tier or price the server has moved goes */
  if (sc.ask && !(w.next && w.next.tier === sc.ask.tier && w.next.price === sc.ask.price)) sc.ask = null;
  const cf = box.querySelector('.gw-confirm');
  prop(cf, 'hidden', !sc.ask);
  const yes = cf.querySelector('[data-hs-act="glow-yes"]');
  if (sc.ask) {
    text(cf.querySelector('.gw-confirm-q'), t('glow.confirm', { name: glowName(sc.ask.tier) || '' }));
    text(yes, t('glow.pay', { price: gold(sc.ask.price) }));
  }
  prop(yes, 'disabled', sc.pending);
  text(box.querySelector('.gw-msg'), sc.msg);
}

/** A press in the row. True when the action was the row's. */
export function actGlow(ctx, action, el, repaint) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  if (action === 'glow-do') {
    const w = weaponGlowOf(cs);
    const tier = (el && el.getAttribute('data-tier')) || null;
    if (!w || sc.pending) { repaint(); return true; }
    if (w.next && tier === w.next.tier) {
      if (w.available) { sc.ask = { tier: w.next.tier, price: w.next.price }; sc.msg = ''; }
      repaint();
      return true;
    }
    if (tier === w.shown || (tier !== null && !w.owned.includes(tier))) { repaint(); return true; }
    sc.ask = null;
    runIntent(sc, repaint, () => pickWeaponGlow(ctx.account, cs, tier), t('glow.showing'), () => t('glow.shown'), cs);
    return true;
  }
  if (action === 'glow-no') { sc.ask = null; repaint(); return true; }
  if (action === 'glow-yes') {
    const ask = sc.ask;
    sc.ask = null;
    if (!ask) { repaint(); return true; }
    const name = glowName(ask.tier) || '';
    runIntent(sc, repaint, () => buyWeaponGlow(ctx.account, cs, ask.tier, ask.price), t('glow.buying'), () => t('glow.bought', { name }), cs);
    return true;
  }
  return false;
}
