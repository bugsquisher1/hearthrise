// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hearth-forge.js — THE FORGING AT THE GREAT HEARTH (docs/design/hearthforged.md, 2672-hearth-molds.sql).
//
// A full mold and a Rare or a Very Rare go in; two Traits come out over the fire, and the player takes one. ./hearth-iron.js draws it in the firebox
// (its Fire and Forge tabs), ./hearth.js under the fire in the other look; both hand every `forge-` press here.
//   forging(cs, sc) · tabsHtml(cs, sc)     is the Forge page up; the two tabs, '' while the Great Hearth does not forge
//   sceneHtml(ctx, sc)      over the fire: the mold and the item, the two Traits to choose from, or the item just forged
//   panHtml(ctx, sc) · pressHtml(ctx, sc)  the molds, the items one fits, what it makes and costs; the paid press
//   wholeHtml(ctx, sc)      the three together
// The two Traits come up one after another; a press anywhere over the fire shows both at once.
//   actForge(ctx, sc, action, el, repaint, lit)   `lit` runs when the fire has given two Traits
// The fee, the two Traits, their rank and who forged it are the server's. Gold and the mold are spent by one press that asks first; the item then waits
// at the Hearth until a Trait is taken, whatever closes in between.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/forge.js';
import '../../data/text/late/details.js';
import { MOLD } from '../../data/hearth-molds.js';
import { IK } from '../../render/iron-kit.js';
import { gold, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { forgeOpen, freePiecesOf, moldsOf, pieceById, piecesOf } from '../../session/piece-sections.js';
import { lockPieces } from '../../session/piece-intents.js';
import { forgePiece, pickForged } from '../../session/hearth-forge.js';
import { itemIconHtml } from '../widgets/bits.js';
import { pieceName, standingWord, traitRules, traitWords } from '../piece-words.js';
import { traitAttr } from '../trait-tip.js';
import { hitOnPiece } from '../trait-stack.js';
import { needGoldWords, purseShort, runIntent } from '../intent-words.js';
import { armAsk, askStands, dropAsk } from '../armed-ask.js';
import { outHunting } from '../training-words.js';
import { MOLD_ART } from './inventory/mold-door.js';
import { fitsWords, ownWords } from '../mold-words.js';

const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
const sumOf = (m, k) => m.mold.piles.reduce((n, p) => n + p[k], 0);
const isFull = (m) => m.mold.piles.every((p) => p.have >= p.need);
const fits = (m, p) => m.mold.top === null || (p.il || 0) <= m.mold.top;
const bestRank = (p) => Math.max(...p.traits.map((x) => x.rank));

/* what stands on the page, read once a paint: the item the Hearth holds, else the mold and the item chosen */
function readOf(ctx, sc) {
  const cs = ctx.character, sec = piecesOf(cs), held = sec ? sec.pieces.find((p) => p.forge) || null : null;
  const molds = moldsOf(cs).filter((m) => !m.unopened && !m.escrow).sort((a, b) => Number(isFull(b)) - Number(isFull(a)) || sumOf(b, 'have') / sumOf(b, 'need') - sumOf(a, 'have') / sumOf(a, 'need'));
  const mold = molds.find((m) => m.id === sc.fMold) || molds.find(isFull) || null;
  const items = mold ? freePiecesOf(cs).filter((p) => p.forgeFee && fits(mold, p)) : [], item = items.find((p) => p.id === sc.fItem) || null;
  return { cs, held, molds, mold, items, item, done: held ? null : pieceById(cs, sc.fDone), out: outHunting(cs) };
}
const askKey = (s) => 'forge:' + s.mold.id + ':' + s.item.id + ':' + s.item.forgeFee;
/* why the paid press is off, or '' */
const offWhy = (s) => (s.out ? t('forge.forge') : !s.mold ? t('forge.pick_mold') : !isFull(s.mold) ? t('forge.not_full') : !s.item ? t('forge.pick_item') : s.item.locked ? t('details.why_locked') : purseShort(s.cs, s.item.forgeFee) ? needGoldWords(s.item.forgeFee) : '');

/* an item waiting for its Trait opens the window on the Forge */
const onForge = (cs, sc) => sc.forge ?? (piecesOf(cs)?.pieces || []).some((p) => p.forge);
export const forging = (cs, sc) => onForge(cs, sc) && forgeOpen(cs);
export const tabsHtml = (cs, sc) => (forgeOpen(cs) ? IK.tabs([['fire', false, t('forge.fire')], ['forge', true, t('forge.forge')]].map(([id, on, words]) => IK.tab(words, { act: 'forge-tab', on: onForge(cs, sc) === on, attrs: { 'data-tab': id } })).join('')) : '');

const moldPic = '<img src="' + MOLD_ART + '" alt="" width="32" height="32" draggable="false">';
const well = (html, words) => '<span class="hg-well"><span class="hg-ico">' + html + '</span><b>' + esc(words) + '</b></span>';
const traitHtml = (r, extra = '', c = '') => '<li class="hg-trait' + c + '"><b>' + esc(r.head) + '</b><span>' + esc(r.text) + '</span>' + extra + '</li>';

export function sceneHtml(ctx, sc) {
  const s = readOf(ctx, sc), { held, done } = s;
  if (held) {
    /* a Trait that would count for nothing on this hero says so beside its Pick */
    const account = ctx.account, heroes = account && typeof account.characters === 'function' ? account.characters() : [ctx.character];
    const clash = (id) => { const hit = hitOnPiece(id, { ...held, traits: held.traits.concat({ id, rank: held.forge.rank }) }, heroes, ctx.character); return hit ? IK.row(t('details.no_stack'), hit, { tone: 'loss' }) : ''; };
    return '<div class="hg-offer' + (sc.fShow ? ' is-shown' : '" data-hs-act="forge-skip') + '"><h4>' + esc(t('forge.choose')) + '</h4><ul class="hg-cards">' + traitRules({ traits: held.forge.offer.map((id) => ({ id, rank: held.forge.rank })) }).map((r, i) => traitHtml(r,
      clash(r.id) + IK.btn(sc.pending && sc.fPick === held.forge.offer[i] ? t('forge.picking') : t('forge.pick'), { act: 'forge-pick', primary: true, off: sc.pending || s.out, attrs: { 'data-trait': held.forge.offer[i], 'aria-label': t('forge.pick') + ': ' + r.head } }))).join('')
      + '</ul>' + well(itemIconHtml(ctx.glyphs, held), pieceName(held)) + '</div>';
  }
  if (done) {
    const last = done.traits.length - 1;
    return '<div class="hg-offer hg-done is-' + esc(done.rarity) + '">' + well(itemIconHtml(ctx.glyphs, done), pieceName(done)) + '<small>' + esc(standingWord(done)) + '</small><ul class="hg-list">'
      + traitRules(done).map((r, i) => traitHtml(r, '', i === last ? ' is-new' : '')).join('') + '</ul>' + (done.forgedBy ? IK.row(t('item.forged_by'), done.forgedBy) : '') + '</div>';
  }
  return '<div class="hg-set">' + well(s.mold ? moldPic : '', t('forge.mold')) + well(s.item ? itemIconHtml(ctx.glyphs, s.item) : '', s.item ? pieceName(s.item) : t('forge.item')) + '</div>';
}

const pickRow = (act, id, on, pic, name, small, side, off, more = '') => '<button type="button" class="hg-pick" data-hs-act="' + act + '" data-id="' + esc(id) + '" aria-pressed="' + on + '"' + (off ? ' disabled' : '') + more + '><span class="hg-ico">' + pic + '</span><span><b>' + esc(name) + '</b><small>' + esc(small) + '</small></span><em>' + esc(side) + '</em></button>';
const bare = (head, words) => '<div class="hg-bare"><b>' + esc(head) + '</b><small>' + esc(words) + '</small></div>';

export function panHtml(ctx, sc) {
  const s = readOf(ctx, sc), { held, molds, mold, items, item } = s;
  if (held) return IK.sec(t('forge.item')) + pickRow('forge-held', held.id, true, itemIconHtml(ctx.glyphs, held), pieceName(held), standingWord(held), '', true) + '<ul class="hg-list">' + traitRules(held).map((r) => traitHtml(r)).join('') + '</ul>'
    + IK.row(t('forge.result'), t('forge.result_of', { from: standingWord(held), to: standingWord({ rarity: MOLD.makes[held.rarity] }) }));
  return IK.sec(t('forge.mold')) + (molds.length ? molds.map((m) => pickRow('forge-mold', m.id, m === mold, moldPic, isFull(m) ? t('forge.full') : t('item.hearth_mold'), fitsWords(m.mold), t('forge.count', { have: whole(sumOf(m, 'have')), need: whole(sumOf(m, 'need')) }), sc.pending)).join('') : bare(t('forge.no_molds'), t('forge.molds_from')))
    + IK.sec(t('forge.item')) + (items.length ? items.map((p) => pickRow('forge-item', p.id, p === item, itemIconHtml(ctx.glyphs, p), pieceName(p), standingWord(p) + ' · ' + traitWords(p), '', sc.pending, traitAttr(p.traits))).join('') : bare(t(mold ? 'forge.no_items' : 'forge.pick_mold'), t('forge.items_need')))
    + (item && mold ? IK.sec(t('forge.result')) + IK.row(pieceName(item), t('forge.result_of', { from: standingWord(item), to: standingWord({ rarity: MOLD.makes[item.rarity] }) }))
      + IK.row(t('forge.new_trait'), t('forge.trait_rank', { rank: ROMAN[bestRank(item)] })) + IK.row(t('forge.fee'), gold(item.forgeFee), { tone: 'gold' }) : '');
}

export function pressHtml(ctx, sc) {
  const s = readOf(ctx, sc), said = sc.msg && sc.fSaid ? '<p class="hg-said" role="status" aria-live="polite">' + esc(sc.msg) + '</p>' : '';
  if (s.held) return said || (s.out ? '<p class="hg-said">' + esc(t('forge.forge')) + '</p>' : '');
  /* a locked Rare is not forged: its press unlocks it (2950-rare-lock.sql) */
  if (!s.out && s.mold && isFull(s.mold) && s.item && s.item.locked) return said + IK.row(t('details.why_locked'), pieceName(s.item)) + IK.btn(t('details.unlock'), { act: 'forge-unlock', off: sc.pending, cls: 'is-wide' });
  const why = offWhy(s), asking = !why && askStands(sc, askKey(s));
  return said + IK.btn(why || (sc.pending ? t('forge.forging') : t(asking ? 'forge.sure' : 'forge.press', { gold: gold(s.item.forgeFee) })), { act: 'forge-pay', primary: !why, off: !!why || sc.pending, cls: 'is-wide' });
}
export const wholeHtml = (ctx, sc) => IK.sec(t('forge.forge')) + '<div class="hg-scene">' + sceneHtml(ctx, sc) + '</div>' + panHtml(ctx, sc) + pressHtml(ctx, sc);

export function actForge(ctx, sc, action, el, repaint, lit) {
  if (sc.pending || el.disabled) return true;
  const s = readOf(ctx, sc), id = el.getAttribute('data-id');
  const send = (fn, busy, done) => { sc.fSaid = true; return runIntent(sc, repaint, fn, busy, done, s.cs).then((r) => ownWords(sc, repaint, r)); };
  if (action === 'forge-tab') Object.assign(sc, { forge: el.getAttribute('data-tab') === 'forge', msg: '', fSaid: false, fDone: null });
  else if (action === 'forge-skip') sc.fShow = true;
  else if (action === 'forge-mold') Object.assign(sc, { fMold: id, fDone: null, msg: '', fSaid: false });
  else if (action === 'forge-item') Object.assign(sc, { fMold: s.mold ? s.mold.id : null, fItem: id, fDone: null, msg: '', fSaid: false });
  else if (action === 'forge-unlock' && s.item) { sc.fItem = s.item.id; sc.fMold = s.mold.id; send(() => lockPieces(ctx.account, s.cs, [s.item], false), t('satchel.unlocking'), () => ''); return true; }
  else if (action === 'forge-pay' && !s.held && !offWhy(s)) {
    const key = askKey(s), { mold, item } = s;
    if (!askStands(sc, key)) { armAsk(sc, key, t('forge.spends')); sc.fSaid = true; sc.fItem = item.id; sc.fMold = mold.id; }
    else { dropAsk(sc); Object.assign(sc, { fDone: null, fShow: false }); send(() => forgePiece(ctx.account, s.cs, mold, item), t('forge.forging'), () => { if (lit) lit(); return ''; }); return true; }
  } else if (action === 'forge-pick' && s.held) {
    const trait = el.getAttribute('data-trait'), { held } = s;
    Object.assign(sc, { fPick: trait, fShow: true });
    send(() => pickForged(ctx.account, s.cs, held, trait), t('forge.picking'), () => { Object.assign(sc, { fDone: held.id, fItem: null, fMold: null }); if (lit) lit(); return ''; });
    return true;
  } else return true;
  repaint();
  return true;
}
