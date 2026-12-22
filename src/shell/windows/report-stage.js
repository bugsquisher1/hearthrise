// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-stage.js — THE HUNT REPORT'S STAGE (?ui=iron; owner's Hunt Report design and 2026-12-22 ruling on opening Rares).
//
//   THE SHEET    an unopened Rare is a rolled parchment under wax. Break Seal opens the oldest one waiting (one hr_piece_open), and only the
//                server's answer breaks the wax: the sheet unrolls on the item, its Traits and where it was found.
//   THE BAR      the one square of unopened Rares with its count, each Rare opened here or found by this hunt, and Auto Open.
//   THE HEROES   the account's heroes on one hearthstone. With no Rare picked: Level, XP and Profit of this hunt, each hero's own card's.
//                With one picked: what the hero wears there now, what changes, and Equip.
// Display and presses only. A verdict is Equip upgrades' own pick (core/upgrade-pick.js) read for this one piece; the server judges every press.
//
//   stageHtml() · patchStage(el, ctx, v) · actStage(ctx, el, action, target, repaint) · verdictFor(cs, p, best)
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../data/items.js';
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { outfitArt, outfitMasks, drawOutfit, dyesOf, FIGURE } from '../../render/outfit-sprite.js';
import { lookColors } from '../../data/outfits.js';
import { heroSprite } from '../../session/hero-look.js';
import { outfitOf, levelOf } from '../../session/character-sections.js';
import { nameOf, equipmentOf, skillsOf, roleOf } from '../../session/item-sections.js';
import { piecesOf, pieceById, unopenedOf, wornPieceOf } from '../../session/piece-sections.js';
import { storePieces } from '../../session/piece-intents.js';
import { openRare, setAutoOpen } from '../../session/rare-open.js';
import { huntName } from '../../session/party-sections.js';
import { goldKeptOf } from '../../hunt-view/summary-model.js';
import { pickUpgrades } from '../../core/upgrade-pick.js';
import { expandItemSlot } from '../../data/gathering.js';
import { wearInput } from '../widgets/upgrade-line.js';
import { itemName, itemIconHtml } from '../widgets/bits.js';
import { compare, statLines } from '../bag-model.js';
import { pieceSeats, pieceSuits } from '../piece-suits.js';
import { pieceName, standingWord, traitRules } from '../piece-words.js';
import { putOn } from './inventory/piece-acts.js';
import { huntGear, wearBlock } from '../gear-gate.js';
import { needOf } from '../item-lore.js';
import { runIntent } from '../intent-words.js';
import { rareSquareHtml, patchRareSquare, takeSquareWish } from '../rare-square.js';
import { SHEET, LEDGE_H, SHEET_INK, SHEET_DONE, drawSheet, drawLedge } from './report-parchment.js';

const SEAL = 'seal';
/* one account's stage: `pick` SEAL, a piece's id or null (the hunt's figures); `opened` the ids opened here, newest first; `broke` when the
   wax gave (ms), null when nothing moves; `hero` the chosen hero's slot. Display only: a reload forgets it, the Rares are the server's */
const STAGES = new WeakMap();
const stageOf = (ctx) => {
  const key = ctx.account || ctx.character;
  let s = STAGES.get(key);
  if (!s) { s = { pick: undefined, opened: [], broke: null, hero: null, pending: false, msg: '' }; STAGES.set(key, s); }
  return s;
};
const heroesOf = (ctx) => (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [ctx.character]).filter((o) => !!nameOf(o)).slice(0, 4);
const clock = (doc) => doc.defaultView.performance.now();
const slotOf = (p) => { const it = ITEMS[p.base]; return it && it.slot ? expandItemSlot(it.slot)[0] || null : null; };

/** What stands in the stage's place (./hunt-summary-iron.js), built once. */
export function stageHtml() {
  return '<div class="rr-sheet" hidden><canvas class="rr-paper" data-hs-act="rare-break" width="' + SHEET[0] + '" height="' + SHEET[1] + '"></canvas>'
    + '<button type="button" class="hh-tool rr-break" data-hs-act="rare-break">' + t('summary.rr_break') + '</button>'
    + '<div class="rr-ink" hidden><span class="rr-item"></span><div class="rr-name"><span class="rr-kick"></span><b></b><ul class="rr-traits"></ul></div><dl class="rr-stats"></dl></div></div>'
    + '<div class="rr-bar">' + rareSquareHtml() + '<ul class="rr-finds"></ul><p class="rr-msg" role="status" aria-live="polite"></p>'
    + '<button type="button" class="hh-tool rr-store" data-hs-act="rare-store" hidden></button>'
    + '<button type="button" class="hh-tool rr-auto" data-hs-act="rare-auto" hidden><span></span><b></b></button></div>'
    + '<ul class="rr-heroes"></ul><canvas class="rr-ledge" width="' + SHEET[0] + '" height="' + LEDGE_H + '" aria-hidden="true"></canvas><div class="rr-facts"></div>';
}

/** Whether a Rare was opened here, so the stage stands on with no hunt beside it. */
export const openedHere = (ctx) => stageOf(ctx).opened.length > 0;

/** What the picked piece is to this hero: { key, words }. `best`: the hero it suits most is this one. Pure over the sections. */
export function verdictFor(cs, p, best) {
  const slot = slotOf(p), eq = equipmentOf(cs) || {}, lv = levelOf(cs);
  if (p.worn && p.worn.slot === cs.slot) return { key: 'worn', words: t('summary.rr_worn') };
  const need = needOf(p.base, skillsOf(cs), lv ? lv.level : null);
  if (need && need.short) return { key: 'no', words: need.brief };
  const it = ITEMS[p.base], cur = ITEMS[eq[slot]] || null;
  if (slot === 'weapon' && cur && cur.weaponType !== it.weaponType) return { key: 'no', words: t('summary.rr_type') };
  const seat = (roleOf(cs) || {}).id, mine = !!seat && (!pieceSeats(p).length || pieceSeats(p).includes(seat));
  /* Equip upgrades' own answer, with this one Rare the only thing to pick from */
  const plan = mine ? pickUpgrades(Object.assign({}, wearInput(cs), { bag: [], free: [p] })) : null;
  if (plan && plan.picks.some((x) => x.piece === p.id)) return best ? { key: 'best', words: t('summary.rr_best') } : { key: 'up', words: t('summary.rr_up') };
  const d = compare(p.base, eq[slot] || null), worn = wornPieceOf(cs, slot);
  const loses = d.every((x) => x.delta < 0) && (d.length > 0 || !!worn), gains = d.some((x) => x.delta > 0);
  if (gains && !worn && d.every((x) => x.delta > 0)) return { key: 'up', words: t('summary.rr_up') };
  return !gains && (loses || !mine) ? { key: 'down', words: t('summary.rr_down') } : { key: 'side', words: t('summary.rr_side') };
}

/* the hero art this page has asked for, one ask a set of sprites */
let ART = null, MASKS = null, artKey = '', gen = 0;
function wantArt(doc, sprites) {
  const key = [...new Set(sprites)].sort().join('|');
  if (!doc.baseURI || artKey === key) return;
  artKey = key;
  const v = new URL(import.meta.url).searchParams.get('v') || '', list = key.split('|');
  outfitArt(doc, v, list).then((a) => { if (artKey === key) { ART = a; gen++; } }).catch(() => { if (artKey === key) artKey = ''; });
  outfitMasks(doc, v, list).then((m) => { if (artKey === key) { MASKS = m; gen++; } }).catch(() => {});
}
function drawHero(canvas, cs, doc) {
  const sprite = heroSprite(cs), dyes = /** @type {string[]} */ (dyesOf(lookColors(sprite, (outfitOf(cs) || {}).base || null), doc)), sig = sprite + '|' + dyes.join(',') + '|' + gen;
  if (ART && canvas.getAttribute('data-sig') !== sig && drawOutfit(canvas, ART, sprite, { dir: 's', scale: 1, dyes, masks: MASKS, crop: FIGURE })) attr(canvas, 'data-sig', sig);
}

/* a bonus every fighting style shares is one row ("All accuracy +1"), so a necklace's six say themselves in two */
/** @type {[string, string[]][]} */
const STYLES = [['summary.rr_all_accuracy', ['shell.melee_accuracy', 'shell.ranged_accuracy', 'shell.magic_accuracy']],
  ['summary.rr_all_damage', ['shell.melee_damage', 'shell.ranged_damage', 'shell.magic_damage']]];
export function foldStyles(list) {
  let out = list;
  for (const [all, each] of STYLES) {
    const names = each.map((k) => t(k)), same = names.map((n) => out.find((x) => x.label === n));
    if (same.every((x) => x && x.text === same[0].text)) out = out.flatMap((x) => (x === same[0] ? [Object.assign({}, x, { label: t(all) })] : same.includes(x) ? [] : [x]));
  }
  return out;
}
const fact = (label, value, tone = '', trait = '') => ({ label, value, tone, trait });   // `trait`: a Trait's name, in its piece's rarity
/* this hunt's figures for one hero, from its own card (party-result.js rows, or the card itself for a hero alone) */
function huntFacts(cs, ctx, cur, crew) {
  const row = crew.find((r) => r.own && r.slot === cs.slot) || (cur && cs === ctx.character ? { lvFrom: cur.lvFrom, lvTo: cur.lvTo, xp: cur.xp, gold: (goldKeptOf(cur) || { net: cur.gold }).net } : null);
  const lv = levelOf(cs);
  if (!row) return [fact(t('summary.rr_level'), lv ? whole(lv.level) : '–')];
  const same = !Number.isInteger(row.lvFrom) || row.lvFrom === row.lvTo;
  return [fact(t('summary.rr_level'), Number.isInteger(row.lvTo) ? (same ? whole(row.lvTo) : t('summary.rr_from_to', { from: row.lvFrom, to: row.lvTo })) : lv ? whole(lv.level) : '–'),
    fact(t('summary.rr_xp'), Number.isFinite(row.xp) ? whole(row.xp) : '–'), fact(t('summary.rr_gold'), Number.isFinite(row.gold) ? gold(row.gold) : '–')];
}
/* what the picked piece changes for one hero: the numbers, then the Traits gained and lost */
function swapFacts(cs, p) {
  const slot = slotOf(p), eq = equipmentOf(cs) || {}, lv = levelOf(cs), worn = wornPieceOf(cs, slot);
  if (p.worn && p.worn.slot === cs.slot) return [];
  return foldStyles(compare(p.base, eq[slot] || null, lv ? { level: lv.level, equipment: eq } : undefined)).slice(0, 4).map((d) => fact(d.label, d.text, d.delta > 0 ? 'is-gain' : 'is-loss'))
    .concat(traitRules(p).map((r) => fact(r.head, t('summary.rr_gained'), 'is-gain', p.rarity)), worn ? traitRules(worn).map((r) => fact(r.head, t('summary.rr_lost'), 'is-loss', worn.rarity)) : []);
}

const factRows = (host, doc, list) => rows(host, list.map((f, i) => Object.assign({ i }, f)), { key: (f) => String(f.i), build: () => element(doc, '<div><dt></dt><dd></dd></div>'),
  patch: (el, f) => { const dt = el.querySelector('dt'); text(dt, f.label); cls(dt, 'rr-trait-name', !!f.trait); attr(dt, 'data-r', f.trait || null); attr(el, 'title', f.label); const dd = el.querySelector('dd'); text(dd, f.value); cls(dd, 'is-gain', f.tone === 'is-gain'); cls(dd, 'is-loss', f.tone === 'is-loss'); } });

/* the wax breaking and the sheet unrolling: its own frames for a second and a half, then the window's own tick moves the embers */
function play(el, ctx, st, repaint) {
  const win = ctx.doc.defaultView;
  if (ctx.reducedMotion && ctx.reducedMotion()) { st.broke = null; repaint(); return; }
  st.broke = clock(ctx.doc);
  let inked = false;
  const step = () => {
    if (st.broke === null || !el.isConnected) { st.broke = null; return; }
    const at = (clock(ctx.doc) - st.broke) / 1000;
    if (at >= SHEET_DONE) st.broke = null;
    if (!inked && at >= SHEET_INK) { inked = true; repaint(); } else paintSheet(el, ctx, st);
    if (st.broke !== null) win.requestAnimationFrame(step);
  };
  win.requestAnimationFrame(step);
}
function paintSheet(el, ctx, st) {
  const p = st.shown, now = clock(ctx.doc);
  if (p) drawSheet(el.querySelector('.rr-paper'), { rarity: p.rarity, at: st.pick === SEAL ? null : st.broke === null ? SHEET_DONE : (now - st.broke) / 1000, now });
}

function patchInk(ink, ctx, p) {
  const item = ink.querySelector('.rr-item');
  if (item.getAttribute('data-id') !== p.id) { attr(item, 'data-id', p.id); item.innerHTML = itemIconHtml(ctx.glyphs, p); }
  attr(ink, 'data-r', p.rarity);
  text(ink.querySelector('.rr-kick'), standingWord(p));
  text(ink.querySelector('.rr-name b'), pieceName(p));
  rows(ink.querySelector('.rr-traits'), traitRules(p), { key: (r) => r.head, build: () => element(ctx.doc, '<li><b class="rr-trait-name"></b><span></span></li>'),
    patch: (li, r) => { text(li.querySelector('b'), p.rarity === 'signature' ? '' : r.head); text(li.querySelector('span'), r.text); } });
  const need = ITEMS[p.base], found = heroesOf(ctx).find((o) => o.slot === p.foundBy);
  factRows(ink.querySelector('.rr-stats'), ctx.doc, foldStyles(statLines(p.base)).slice(0, 4).map((s) => fact(s.label, s.text)).concat([
    Number.isInteger(p.il) ? fact(t('summary.rr_item_level'), whole(p.il)) : null, need && need.reqLv > 1 ? fact(t('summary.rr_req'), whole(need.reqLv)) : null,
    p.ground ? fact(t('summary.rr_ground'), huntName(p.ground)) : null, found ? fact(t('summary.ir_found_by'), nameOf(found)) : null].filter(Boolean)));
}

/**
 * Paint the stage. `cur` the card shown, `rares` the Rares it tells ([{ p, by }], company-chores.js raresOf), `crew` its party rows.
 */
export function patchStage(el, ctx, { cur, rares, crew }) {
  const st = stageOf(ctx), cs = ctx.character, sec = piecesOf(cs), wait = unopenedOf(cs);
  const byId = new Map((sec ? sec.pieces : []).map((p) => [p.id, p]));
  const finds = [...new Set(st.opened.concat(rares.map((x) => x.p.id)))].map((id) => byId.get(id)).filter(Boolean).slice(0, 8);
  if (takeSquareWish(ctx.account) && wait.length && st.broke === null) st.pick = SEAL;
  /* first look, or the pick is gone (sold, given, opened elsewhere): what waits, else this hunt's first Rare, else the hunt's figures */
  if (st.pending && st.pick === SEAL && st.shown) { /* the answer is on its way: the seal stands until the wax gives */ }
  else if (st.pick === undefined || (st.pick === SEAL && !wait.length) || (st.pick && st.pick !== SEAL && !finds.some((p) => p.id === st.pick))) st.pick = wait.length ? SEAL : finds.length ? finds[0].id : null;
  const sealed = st.pick === SEAL, p = sealed ? (st.pending && st.shown) || wait[0] : finds.find((x) => x.id === st.pick) || null;
  st.shown = p;
  const inked = !!p && !sealed && (st.broke === null || (clock(ctx.doc) - st.broke) / 1000 >= SHEET_INK);
  prop(el.querySelector('.rr-sheet'), 'hidden', !p);
  cls(el.querySelector('.rr-sheet'), 'is-sealed', sealed);
  const brk = el.querySelector('.rr-break');
  prop(brk, 'hidden', !sealed); prop(brk, 'disabled', st.pending);
  const ink = el.querySelector('.rr-ink');
  prop(ink, 'hidden', !inked);
  if (inked) patchInk(ink, ctx, p);
  paintSheet(el, ctx, st);
  /* the bar */
  patchRareSquare(el.querySelector('.rr-square'), ctx, sealed);
  rows(el.querySelector('.rr-finds'), finds, { key: (x) => x.id,
    build: (x) => element(ctx.doc, '<li><button type="button" class="m-socket" data-hs-act="rare-show" data-piece="' + x.id + '">' + itemIconHtml(ctx.glyphs, x) + '</button></li>'),
    patch: (li, x) => { const b = li.firstElementChild, on = x.id === st.pick; cls(b, 'is-sel', on); attr(b, 'aria-pressed', on ? 'true' : 'false'); attr(b, 'title', pieceName(x)); attr(b, 'aria-label', pieceName(x)); } });
  const put = el.querySelector('.rr-store');   // the picked Rare into Storage, or out of it (1512-rare-storage.sql)
  prop(put, 'hidden', !inked || !!p.worn || !!p.escrow); prop(put, 'disabled', st.pending);
  text(put, t(p && p.stored ? 'controls.withdraw' : 'controls.deposit'));
  const auto = el.querySelector('.rr-auto'), can = !!sec && typeof sec.autoOpen === 'boolean';
  prop(auto, 'hidden', !can); prop(auto, 'disabled', st.pending);
  text(auto.querySelector('span'), t('summary.rr_auto')); text(auto.querySelector('b'), t(can && sec.autoOpen ? 'summary.rr_on' : 'summary.rr_off'));
  attr(auto, 'aria-pressed', can && sec.autoOpen ? 'true' : 'false'); attr(auto, 'title', t('summary.rr_auto_tip'));
  /* the heroes */
  const heroes = heroesOf(ctx), suit = inked ? pieceSuits(heroes, p, cs) : null;
  if (!heroes.some((o) => o.slot === st.hero)) st.hero = cs.slot;
  if (inked && st.suited !== p.id) { st.suited = p.id; if (suit) st.hero = suit.cs.slot; }
  wantArt(ctx.doc, heroes.map(heroSprite));
  const on = (o) => o.slot === st.hero, act = ' data-hs-act="rare-hero"';
  rows(el.querySelector('.rr-heroes'), heroes, { key: (o) => String(o.slot),
    build: (o) => element(ctx.doc, '<li' + act + ' data-slot="' + o.slot + '"><b></b><canvas width="' + FIGURE[2] + '" height="' + FIGURE[3] + '" aria-hidden="true"></canvas></li>'),
    patch: (li, o) => { cls(li, 'is-sel', on(o)); text(li.querySelector('b'), nameOf(o)); drawHero(li.querySelector('canvas'), o, ctx.doc); } });
  /* the message line: the last press's answer, else why the chosen hero's Equip is off */
  let offWhy = '';
  drawLedge(el.querySelector('.rr-ledge'), heroes.length, heroes.findIndex(on), Math.floor(clock(ctx.doc) / 420));
  rows(el.querySelector('.rr-facts'), heroes, { key: (o) => String(o.slot),
    build: (o) => element(ctx.doc, '<section' + act + ' data-slot="' + o.slot + '"><p class="rr-worn"><span class="m-socket"></span><span><small></small><b></b></span></p><dl></dl>'
      + '<p class="rr-verdict"><b></b><button type="button" class="hh-tool" data-hs-act="rare-wear" data-slot="' + o.slot + '">' + t('controls.equip') + '</button></p></section>'),
    patch: (li, o) => {
      cls(li, 'is-sel', on(o));
      prop(li.querySelector('.rr-worn'), 'hidden', !inked); prop(li.querySelector('.rr-verdict'), 'hidden', !inked);
      if (!inked) { factRows(li.querySelector('dl'), ctx.doc, huntFacts(o, ctx, cur, crew)); return; }
      const slot = slotOf(p), mine = !!p.worn && p.worn.slot === o.slot, worn = mine ? p : wornPieceOf(o, slot) || (equipmentOf(o) || {})[slot] || null, sock = li.querySelector('.rr-worn .m-socket');
      const key = worn ? (typeof worn === 'string' ? worn : worn.id) : '';
      if (sock.getAttribute('data-ico') !== key) { attr(sock, 'data-ico', key); sock.innerHTML = worn ? itemIconHtml(ctx.glyphs, worn) : ''; }
      text(li.querySelector('.rr-worn small'), t('summary.rr_worn'));
      text(li.querySelector('.rr-worn b'), worn ? (typeof worn === 'string' ? itemName(worn) : pieceName(worn)) : t('summary.rr_empty'));
      factRows(li.querySelector('dl'), ctx.doc, swapFacts(o, p));
      const v = verdictFor(o, p, !!suit && suit.cs === o), word = li.querySelector('.rr-verdict b'), wear = li.querySelector('.rr-verdict button');
      text(word, v.words); cls(word, 'is-gain', v.key === 'best' || v.key === 'up' || v.key === 'worn'); cls(word, 'is-loss', v.key === 'down');
      const why = wearWhy(o, p, slot);
      prop(wear, 'hidden', !!p.worn || !!p.escrow || v.key === 'no' || !on(o));
      prop(wear, 'disabled', st.pending || !!why);
      attr(wear, 'title', why || null); attr(wear, 'data-off-why', why || null);
      if (why && !wear.hidden) offWhy = why;
    } });
  text(el.querySelector('.rr-msg'), st.msg || offWhy);
}
const wearWhy = (o, p, slot) => wearBlock(o, p.base, slot, p.id);

/** A press on the stage; true when it was the stage's. */
export function actStage(ctx, el, action, target, repaint) {
  if (!action.startsWith('rare-')) return false;
  const st = stageOf(ctx), cs = ctx.character, slot = Number(target.getAttribute('data-slot'));
  if (action === 'rare-square') { if (st.broke === null) { st.pick = st.pick === SEAL ? null : SEAL; st.msg = ''; repaint(); } return true; }
  if (action === 'rare-show') { const id = target.getAttribute('data-piece'); if (st.broke === null) { st.pick = st.pick === id ? null : id; st.msg = ''; repaint(); } return true; }
  if (action === 'rare-hero') { st.hero = slot; repaint(); return true; }
  if (action === 'rare-auto') {
    const sec = piecesOf(cs), waits = unopenedOf(cs).map((p) => p.id);
    if (!sec || typeof sec.autoOpen !== 'boolean') return true;
    const on = !sec.autoOpen;
    runIntent(st, repaint, () => setAutoOpen(ctx.account, cs, on), '', () => { if (on) st.opened = waits.concat(st.opened); return ''; }, cs);
    return true;
  }
  if (action === 'rare-break') {
    const p = unopenedOf(cs)[0];
    if (st.pick !== SEAL || !p || st.pending || st.broke !== null) return true;
    runIntent(st, repaint, () => openRare(ctx.account, cs, p), t('summary.rr_opening'), () => {
      st.opened.unshift(p.id); st.pick = p.id; st.shown = p;
      play(el, ctx, st, repaint);
      return '';
    }, cs);
    return true;
  }
  if (action === 'rare-store') {
    const p = pieceById(cs, st.pick);
    if (p && !p.worn && !p.escrow) runIntent(st, repaint, () => storePieces(ctx.account, cs, [p], !p.stored), t(p.stored ? 'bag.store_taking' : 'bag.store_putting'),
      () => t(p.stored ? 'bag.store_took_rare' : 'bag.store_put_rare', { item: pieceName(p) }), cs);
    return true;
  }
  if (action === 'rare-wear') {
    const o = heroesOf(ctx).find((x) => x.slot === slot), sec = piecesOf(cs), p = sec ? sec.pieces.find((x) => x.id === st.pick) : null;
    if (!o || !p || p.worn || wearWhy(o, p, slotOf(p))) return true;
    runIntent(st, repaint, () => putOn(ctx.account, o, p, slotOf(p)), t('bag.equipping'), () => (huntGear(o) ? t('bag.hunt_goes_on') : ''), o);
    return true;
  }
  return false;
}
