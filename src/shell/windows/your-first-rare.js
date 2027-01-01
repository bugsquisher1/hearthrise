// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/your-first-rare.js — YOUR FIRST RARE (?ui=iron; the design Tyler approved for building, 2026-12-30: "Make the first Rare feel like a genuinely
// exciting discovery"). It stands over the World once the first Rare of a new account is open and nobody wears it: the piece against an ordinary one of its kind, what its
// Trait does, and who should wear it, with the reason. ../first-rare-door.js says when.
//
//   wearersOf(ctx, p)     who can put `p` on now and is better for it, the best first, two at most (pure): [{ cs, slot, name, gains: [[words, tone]], why }]
//   openRare(ctx, o)      draws it and keeps it to the server's sections; true while it stands, false with nobody it would be better on. o: { piece, later() }. Its one press equips the piece on the hero picked; Later, or
//                         Escape, leaves it in the Inventory
//   closeRare()           put away
//
// Display only: the server judges the wear. Nothing here sells or salvages.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/bossfight.js';
import '../../data/text/late/details.js';
import '../../data/text/late/early.js';
import '../../data/text/late/quests.js';
import { ITEMS } from '../../data/items.js';
import { traitUse } from '../../render/source-names.js';
import { traitHelps } from '../../core/upgrade-pick.js';
import { whole } from '../../render/format.js';
import { IK } from '../../render/iron-kit.js';
import { markup, prop, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { equipmentOf, nameOf, roleOf } from '../../session/item-sections.js';
import { pieceById, wornPiecesOf } from '../../session/piece-sections.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { heroesOf } from '../boss-reports.js';
import { huntGear, wearBlock } from '../gear-gate.js';
import { refusalText } from '../intent-words.js';
import { anyoneWears, pieceSeats, wearsWeight, wields } from '../piece-suits.js';
import { pieceLevel, pieceName, pieceTier, titleOf, traitRules } from '../piece-words.js';
import { upgradePlan } from '../upgrade-plan.js';
import { itemIconHtml } from '../widgets/bits.js';
import { wearInput } from '../widgets/upgrade-line.js';
import { heroFrames, lookOf } from './boss-room.js';
import { statName, statText, statsOf, typeWords } from './inventory/item-facts.js';
import { putOn } from './inventory/piece-acts.js';

const SHOWN = 2, STATS = 2;
const roleIn = (cs) => (roleOf(cs) || {}).id || null;

/* gear of the kind the hero already uses: its weapon, a shield where it holds one, its role's armor weight, a jewel or a cape */
function kindFits(cs, p) {
  if (p.slot === 'weapon') return wields(cs, p.base) === true;
  if (p.slot === 'shield') return !!(equipmentOf(cs) || {}).shield;
  return wearsWeight(cs, p.base) || anyoneWears(p.base);
}
/* the one reason that is true of this hero: what its role does, and the part of the piece that does more for it */
function whyOf(role, p) {
  const row = p.traits.map((x) => traitUse(x.id)).find((r, i) => r && traitHelps(p.traits[i].id, role));
  if (row && row.raises === 'heal' && role === 'healer') return t('early.yr_heal');
  if (row && row.raises !== 'heal' && row.raises !== 'defense' && role !== 'tank' && role !== 'healer') return t('early.yr_off');
  return role === 'tank' && ITEMS[p.base] && ITEMS[p.base].type === 'armor' ? t('early.yr_armor') : '';
}
/* the numbers of the two ways of fighting a hero does not use say nothing to it: an axe's Ranged Attack is no loss */
const WAYS = Object.freeze({ melee: ['atkB', 'strB', 'meleePlus'], ranged: ['rangeAtkB', 'rangeStrB', 'rangedPlus'], magic: ['magicAtkB', 'magicStrB', 'magicPlus'] });
const wayOf = (role) => (['ranger', 'skirmisher'].includes(role) ? 'ranged' : ['mage', 'healer'].includes(role) ? 'magic' : 'melee');
function gainsOf(cs, p) {
  const mine = wayOf(roleIn(cs)), idle = Object.keys(WAYS).filter((w) => w !== mine).flatMap((w) => WAYS[w]);
  const id = (equipmentOf(cs) || {})[p.slot] || null, on = statsOf(id, wornPiecesOf(cs)[p.slot] || null), it = statsOf(p.base, p);
  const up = (/** @type {any[]} */ [k, v]) => (k.startsWith('resistPm') ? v < 0 : v > 0);   // less of an element's damage is a gain
  const rows = [...new Set([...it.keys(), ...on.keys()])].map((k) => [k, (it.get(k) || 0) - (on.get(k) || 0)]).filter(([k, v]) => v !== 0 && !idle.includes(k))
    .sort((a, b) => Number(up(b)) - Number(up(a))).slice(0, STATS).map(([k, v]) => [statName(k) + '\u00a0' + statText(k, v), up([k, v]) ? 'gain' : 'loss']);
  /* better for its Trait alone: the Trait leads, or the card recommends a hero and shows only what is lost (seen in play 2026-12-31) */
  return rows.some(([, tone]) => tone === 'gain') ? rows : [...traitRules(p).map((r) => [r.head, 'gain']), ...rows].slice(0, STATS);
}

/* Equip Upgrades would put it on this hero (../upgrade-plan.js, the one rule for gear): a Level 170 party was told to wear a first Rare 15 points under its own (2026-12-30) */
function betterOn(cs, p) {
  const hero = wearInput(cs);
  return upgradePlan({ ...hero, bag: [], free: hero.free.filter((x) => x.id === p.id) }).wear.some((w) => w.piece === p.id);
}

export function wearersOf(ctx, p) {
  const seats = pieceSeats(p), all = heroesOf(ctx).filter((cs) => !wearBlock(cs, p.base, p.slot, p.id) && betterOn(cs, p)), fit = all.filter((cs) => kindFits(cs, p));
  const rank = (cs) => { const r = roleIn(cs); return (p.traits.some((x) => traitHelps(x.id, r)) ? 4 : 0) + (seats.includes(r) ? 2 : 0) + (cs.slot === p.foundBy ? 1 : 0); };
  return (fit.length ? fit : all).map((cs) => ({ cs, n: rank(cs) })).sort((a, b) => b.n - a.n || a.cs.slot - b.cs.slot).slice(0, SHOWN)
    .map(({ cs }) => ({ cs, slot: cs.slot, name: nameOf(cs) || '', gains: gainsOf(cs, p), why: whyOf(roleIn(cs), p) }));
}

/* an ordinary one of its kind beside it */
function rowsOf(p) {
  const plain = statsOf(p.base), it = statsOf(p.base, p), rules = traitRules(p);
  return [...[...it].filter(([k, v]) => v > (plain.get(k) || 0)).slice(0, 3).map(([k, v]) => [statName(k), plain.has(k) ? statText(k, plain.get(k)) : '–', statText(k, v)]),
    ...(pieceLevel(p) && pieceTier({ base: p.base }) ? [[t('item.item_level'), whole(pieceTier({ base: p.base })), whole(pieceLevel(p))]] : []),
    [t('details.trait'), t('details.no_value'), rules.map((r) => r.head).join(', ')]];
}

const shell = () => '<div class="yr-pan"><i class="m-cap tl"></i><i class="m-cap tr"></i><i class="m-cap bl"></i><i class="m-cap br"></i><h2 id="yr-title">' + esc(t('early.fs_rare')) + '</h2>'
  + '<div class="yr-top"><i class="yr-art" aria-hidden="true"></i><div><h3></h3><p></p><table><thead><tr><td></td><th scope="col">' + esc(t('early.yr_plain')) + '</th><th scope="col">' + esc(t('early.yr_this')) + '</th></tr></thead><tbody></tbody></table></div></div>'
  + '<div class="yr-trait"></div>' + IK.sec(t('early.yr_who')) + '<div class="yr-who" role="radiogroup" aria-label="' + esc(t('early.yr_who')) + '"></div>'
  + '<footer><button type="button" class="hh-tool is-link" data-yr="later">' + esc(t('quests.later')) + '</button>' + IK.btn('', { primary: true, attrs: { 'data-yr': 'on' } }) + '<p role="status" aria-live="polite"></p></footer></div>';
const whoHtml = (w, i, on) => '<button type="button" class="yr-to" role="radio" aria-checked="' + on + '" data-yr="pick" data-slot="' + w.slot + '"><canvas width="1" height="1" aria-hidden="true"></canvas><span><b>' + esc(w.name) + '</b>' + (i ? '' : '<small>' + esc(t('details.verdict_best')) + '</small>') + '</span>'
  + '<em>' + w.gains.map(([s, tone]) => '<i class="is-' + tone + '">' + esc(s) + '</i>').join(' · ') + '</em><u>' + esc(w.why) + '</u></button>';

let up = null;   // the one that stands: { el, o, ctx, pick, busy, msg }
const shut = () => { if (up) { up.el.remove(); up = null; } };

function patch() {
  const { el, ctx, o } = up, p = o.piece, $ = (q) => el.querySelector(q), who = wearersOf(ctx, p), mine = who.find((w) => w.slot === up.pick) || who[0] || null;
  markup($('.yr-art'), itemIconHtml(ctx.glyphs, p)); text($('h3'), pieceName(p)); text($('.yr-top p'), titleOf(p, typeWords(p.base, null)));
  markup($('tbody'), rowsOf(p).map(([k, a, b]) => '<tr><th scope="row">' + esc(k) + '</th><td>' + esc(a) + '</td><td>' + esc(b) + '</td></tr>').join(''));
  markup($('.yr-trait'), traitRules(p).map((r) => '<b>' + esc(r.head) + '</b><p>' + esc(r.text) + '</p>').join('') + '<small>' + esc(t(p.traits.length > 1 ? 'early.yr_traits' : 'early.yr_trait')) + '</small>');
  const box = $('.yr-who');
  markup(box, who.map((w, i) => whoHtml(w, i, w === mine)).join(''));
  for (const w of who) {
    const cv = box.querySelector('[data-slot="' + w.slot + '"] > canvas');
    if (cv.width > 1) continue;
    heroFrames(ctx.doc, lookOf({ cs: w.cs })).then((f) => { if (!f || cv.width > 1) return; const s = f[0]; cv.width = s.width; cv.height = s.height; cv.style.width = s.width * 2 + 'px'; cv.getContext('2d').drawImage(s, 0, 0); }).catch(() => {});
  }
  const press = $('[data-yr="on"]'), hunt = mine && huntGear(mine.cs);
  prop(press, 'disabled', up.busy || !mine); text(press, t('bossfight.fr_equip', { name: mine ? mine.name : '' }));
  text($('footer > p'), up.msg || (hunt ? t('early.yr_hunt', { name: mine.name }) : ''));
  return mine;
}

export function openRare(ctx, o) {
  const doc = ctx.doc;
  if (!(up && up.busy) && !wearersOf(ctx, o.piece).length) { shut(); return false; }
  if (up && (!up.el.isConnected || up.o.piece.id !== o.piece.id)) shut();
  if (!up) {
    const el = doc.createElement('div');
    el.className = 'yr'; el.setAttribute('data-rar', o.piece.rarity || 'rare'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'yr-title');
    el.innerHTML = shell();
    up = { el, o, ctx, pick: null, busy: false, msg: '' };
    doc.body.appendChild(el);
    const later = () => { const mine = up.o; shut(); mine.later(); };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-yr]'), act = b && b.getAttribute('data-yr');
      if (!act || !up) return;
      if (act === 'later') { later(); return; }
      if (act === 'pick') { up.pick = Number(b.getAttribute('data-slot')); up.msg = ''; patch(); const now = el.querySelector('[data-slot="' + up.pick + '"]'); if (now) now.focus({ preventScroll: true }); return; }
      if (up.busy) return;
      const w = patch(), p = up.o.piece, me = up;
      if (!w) return;
      me.busy = true; me.msg = ''; patch();
      const done = (r) => { if (up !== me) return; if (r && r.ok) { later(); return; } me.busy = false; me.msg = refusalText(r || {}); patch(); };
      putOn(me.ctx.account, w.cs, pieceById(w.cs, p.id) || p, p.slot).then(done, () => done(null));
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); later(); return; }
      if (e.key === 'Tab') {
        const all = [...el.querySelectorAll('button:not([disabled])')], at = all.indexOf(doc.activeElement);
        e.preventDefault(); if (all.length) all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); }
    });
    patch();
    el.querySelector('[data-yr="on"]').focus({ preventScroll: true });
    return true;
  }
  Object.assign(up, { o, ctx });
  patch();
  return true;
}
export const closeRare = shut;
