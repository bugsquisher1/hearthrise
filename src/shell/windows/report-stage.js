// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-stage.js — THE HUNT REPORT'S STAGE (?ui=iron; owner's Hunt Report design and 2026-12-22 ruling on opening Rares).
//
//   THE SHEET    unopened Rares lie as rolled parchments under wax, one stack a rarity with its count. Break Seal opens the oldest of the
//                picked stack, Open All a whole rarity or everything, and only the server's answer breaks the wax: the sheet unrolls on the
//                item, its Traits and where it was found. Under it, Equip on the chosen hero, Deposit and the next seal.
//   THE HEROES   the account's heroes on one hearthstone: what this hunt gave each, or with a Rare open what each wears there now, what
//                changes and what that comes to. The header, the left column and the foot are ./report-side.js.
// Display and presses only. A verdict is Equip upgrades' own pick (core/upgrade-pick.js) read for this one piece; the server judges every press.
//
//   stageHtml() · patchStage(root, el, ctx, v) · actStage(ctx, el, action, target, repaint) · verdictFor(cs, p, best)
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { ITEMS } from '../../data/items.js';
import { SOUND_CUE } from '../../data/sound-switches.js';
import { rows, text, prop, cls, attr, style, element } from '../../render/paint.js';
import { whole, gold, shortTime } from '../../render/format.js';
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
import { moveStorageMany } from '../../session/storage-intents.js';
import { pickUpgrades } from '../../core/upgrade-pick.js';
import { expandItemSlot } from '../../data/gathering.js';
import { wearInput } from '../widgets/upgrade-line.js';
import { itemName, itemIconHtml } from '../widgets/bits.js';
import { compare, statLines } from '../bag-model.js';
import { pieceSeats, pieceSuits } from '../piece-suits.js';
import { pieceName, pieceLevel, standingWord, traitRules } from '../piece-words.js';
import { putOn } from './inventory/piece-acts.js';
import { wearBlock } from '../gear-gate.js';
import { storeOffWhy } from '../storage-model.js';
import { ironStat } from '../iron-stats.js';
import { huntEquipOf } from '../../session/hunt-equip-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { needOf, signatureRuleOf } from '../item-lore.js';
import { runIntent } from '../intent-words.js';
import { asksFirst, holdAsks } from '../armed-ask.js';
import { leaveNow } from '../return-report.js';
import '../../data/text/late/early.js';
import { skillWord } from '../training-words.js';
import { takeSquareWish } from '../rare-square.js';
import { IK } from '../../render/iron-kit.js';
import { SHEET, LEDGE_H, PLACE, SHEET_INK, SHEET_DONE, SHEET_BREAK, isGrand, layOf, drawSheet, drawLedge } from './report-parchment.js';
import { actReportCache } from './report-cache.js';
import { nextHtml, wayOn, patchNext, paidTasksOf } from './report-next.js';
import { evenOf } from './report-live.js';
import { spriteOf as roleSprite, wayWord } from './recruit.js';
import { recruitsOf } from '../../session/recruit-sections.js';
import { tallyOf } from '../../session/tally-sections.js';
import { dressReport, patchSide, netOf, gemOf } from './report-side.js';
import { cardsOf, deathsOf, findsOf, idsOf } from './report-cards.js';
import { patchDetails } from './report-details.js';

const SEAL = 'seal', KINDS = Object.freeze(['rare', 'very_rare', 'signature']);
/* how many Rares the shelf keeps, and how many lines a comparison shows on a short and a tall screen (the last one opens the rest) */
const SHELF_MAX = 24, LINES = Object.freeze([4, 8]), TALL_PX = 900;
/* one account's stage: `pick` SEAL, a piece's id or null (the hunt's figures); `kind` the picked stack's rarity; `opened` the ids opened here,
   newest first; `hold` the ids a press has asked for, off the shelf until the sheet is open; `lay` the stacks as drawn and `from` the pressed
   one; `broke` when the wax gave (ms), null when nothing moves; `hero` the chosen hero's slot; `tab` gear or res; `loot` the picked find.
   Display only: a reload forgets it, the Rares are the server's */
const STAGES = new WeakMap();
const stageOf = (ctx) => {
  const key = ctx.account || ctx.character;
  let s = STAGES.get(key);
  if (!s) { s = holdAsks('hunt-summary', { pick: undefined, kind: null, opened: [], hold: new Set(), lay: [], from: null, broke: null, hero: null, tab: 'gear', loot: null, stow: [], box: null, pending: false, msg: '', msgAt: null, asked: null }); STAGES.set(key, s); }
  return s;
};
const heroesOf = (ctx) => (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [ctx.character]).filter((o) => !!nameOf(o)).slice(0, 4);
const clock = (doc) => doc.defaultView.performance.now();
const slotOf = (p) => { const it = ITEMS[p.base]; return it && it.slot ? expandItemSlot(it.slot)[0] || null : null; };

/** What stands in the stage's place (./hunt-summary-iron.js), built once. */
export function stageHtml() {
  const press = (act, words, more = '') => '<button type="button" class="hh-tool ' + more + '" data-hs-act="' + act + '" hidden>' + words + '</button>';
  return '<div class="rr-sheet" hidden><canvas class="rr-paper" data-hs-act="rare-break" width="' + SHEET[0] + '" height="' + SHEET[1] + '"></canvas><ul class="rr-stacks"></ul>'
    + '<div class="rr-ink" hidden><span class="rr-item"></span><div class="rr-name"><span class="rr-kick"></span><b></b><ul class="rr-traits"></ul></div><dl class="rr-stats"></dl></div>'
    + '<div class="rr-presses is-next">' + press('rare-next', t('summary.rp_next')) + '</div>'
    + '<div class="rr-presses">' + press('rare-break', t('summary.rr_break'), 'is-primary rr-break') + press('rare-all', '', 'rr-all-kind') + press('rare-all', '', 'rr-all')
    + press('rare-wear', '', 'is-primary rr-wear') + press('rare-store', '', 'rr-store') + '</div></div>'
    + nextHtml() + '<div class="rr-tabs" hidden>' + IK.tabs(IK.tab(t('sheet.equipment'), { act: 'rare-tab', attrs: { 'data-id': 'gear' } }) + IK.tab(t('summary.rp_tab_res'), { act: 'rare-tab', attrs: { 'data-id': 'res' } })) + '</div>'
    + '<div class="rr-row"><ul class="rr-heroes"></ul><canvas class="rr-ledge" width="' + SHEET[0] + '" height="' + LEDGE_H + '" aria-hidden="true"></canvas><div class="rr-facts"></div></div><p class="rr-msg" role="status" aria-live="polite"></p>';
}

/* A NEW REPORT STARTS OVER: what was opened on another hunt's is in the Inventory (review 2026-12-23 H41: two minutes into a hunt that had found
   nothing, its report showed the last one's Rare as if it had just dropped). */
const newReport = (st, card) => { if (card && st.card !== card) { st.card = card; st.pick = undefined; st.opened = []; } };

/**
 * THE SHEET'S PICK on a first look, a new report, or a pick that is gone (sold, given, opened elsewhere): what waits, else this hunt's first Rare
 * (`here`, its ids), else any opened here, else the hunt's figures. A new report starts over (final walkthrough 2026-12-22 #4: a Rare opened on an
 * earlier hunt led, ahead of this hunt's unopened Seal). `card`: the report's id, null for none. Writes and returns st.pick. Pure but for `st`.
 */
export function stagePick(st, card, wait, finds, here) {
  newReport(st, card);
  const gone = (st.pick === SEAL && !wait.length) || (!!st.pick && st.pick !== SEAL && !finds.some((p) => p.id === st.pick));
  if (st.pick === undefined || gone) st.pick = wait.length ? SEAL : (finds.find((p) => here.includes(p.id)) || finds[0] || { id: null }).id;
  return st.pick;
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
  /* the same stats and a Trait more is never a Downgrade: an Upgrade over a plain piece, a Trade-off against another Rare */
  const loses = d.length > 0 && d.every((x) => x.delta < 0), gains = d.some((x) => x.delta > 0) || !d.length;
  if (gains && !worn && d.every((x) => x.delta > 0)) return { key: 'up', words: t('summary.rr_up') };
  return !gains && (loses || !mine) ? { key: 'down', words: t('summary.rr_down') } : { key: 'side', words: t('summary.rr_side') };
}

/**
 * THE HERO A NEWLY OPENED RARE STANDS ON, whose Equip the sheet offers: the one it suits best, else one it is an Upgrade for (the hero on screen
 * first), else the one its Traits suit, else the hero on screen (final walkthrough 2026-12-22 #5: "Equip on Brannoch" under Una's Upgrade). `verdicts`
 * { slot: verdictFor }. A slot. Pure.
 */
export function heroFor(heroes, verdicts, suit, viewed) {
  const by = (k) => [viewed].concat(heroes.filter((o) => o !== viewed)).find((o) => o && heroes.includes(o) && (verdicts.get(o.slot) || {}).key === k);
  const o = by('best') || by('up') || (suit ? suit.cs : null) || viewed;
  return o.slot;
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

/* a role to come, drawn as its starting look (report.css shades it) */
function drawRole(canvas, set) {
  const sprite = roleSprite(set), sig = sprite + '|' + gen;
  if (ART && canvas.getAttribute('data-sig') !== sig && drawOutfit(canvas, ART, sprite, { dir: 's', scale: 1, crop: FIGURE })) attr(canvas, 'data-sig', sig);
}

/* a bonus every fighting style shares is one row ("All accuracy +1"), so a necklace's six say themselves in two */
/** @type {[string, [string, string][]][]} */
const STYLES = [['summary.rr_all_accuracy', [['atkB', 'shell.melee_accuracy'], ['rangeAtkB', 'shell.ranged_accuracy'], ['magicAtkB', 'shell.magic_accuracy']]],
  ['summary.rr_all_damage', [['strB', 'shell.melee_damage'], ['rangeStrB', 'shell.ranged_damage'], ['magicStrB', 'shell.magic_damage']]]];
export function foldStyles(list) {
  let out = list;
  for (const [all, each] of STYLES) {
    const names = each.map(([k, today]) => ironStat(k) || t(today)), same = names.map((n) => out.find((x) => x.label === n));
    if (same.every((x) => x && x.text === same[0].text)) out = out.flatMap((x) => (x === same[0] ? [Object.assign({}, x, { label: t(all) })] : same.includes(x) ? [] : [x]));
  }
  return out;
}
const fact = (label, value, tone = '', trait = '') => ({ label, value, tone, trait });   // `trait`: a Trait's name, in its piece's rarity
/* THE HERO'S OWN PART (owner-approved report): what its role is there for leads, the damage it took for a Tank, the healing it did for a Healer, the
   damage it dealt for the rest. A card from before the server said them leads with its XP. */
const WORDS = Object.freeze({ dealt: 'ironhud.dealt', healed: 'ironhud.healed', taken: 'ironhud.taken' });
export const leadOf = (cs, card) => { const r = (roleOf(cs) || {}).id, k = r === 'tank' ? 'taken' : r === 'healer' ? 'healed' : 'dealt'; return card && Number.isInteger(card[k]) ? k : null; };
const rate = (n, ms) => whole(Math.round(n * 1000 / ms));
/* what the hunt gave one hero, from its own card: the skills it raised, what a death took, its damage or healing a second */
export function huntFacts(cs, card) {
  if (!card) return [];
  const k = leadOf(cs, card);
  if (k) {
    const lost = deathsOf(cs, card).reduce((n, d) => n + d.xp, 0), heals = k === 'healed', out = (card.ups || []).slice(0, 2).map(([sk, from, to]) => fact(skillWord(sk), t('summary.rr_from_to', { from, to })));
    if (lost > 0) out.push(fact(t('summary.rp_xp_lost'), '−' + whole(lost), 'is-loss'));
    if (card.ms > 0) out.push(heals ? fact(t('glossary.word_hps'), rate(card.healed, card.ms)) : fact(t('glossary.word_dps'), rate(card.dealt, card.ms)));
    const other = k === 'dealt' ? 'taken' : 'dealt';
    if (out.length < 3 && Number.isInteger(card[other])) out.push(fact(t(WORDS[other]), whole(card[other])));
    return out.slice(0, 4);
  }
  const lost = deathsOf(cs, card).reduce((n, d) => n + d.xp, 0), net = netOf(card);
  return [net !== null ? fact(t('summary.rr_gold'), gold(net)) : null, lost > 0 ? fact(t('summary.rp_xp_lost'), '−' + whole(lost), 'is-loss') : null,
    ...(card.ups || []).map(([sk, from, to]) => fact(skillWord(sk), t('summary.rr_from_to', { from, to })))].filter(Boolean).slice(0, 4);
}
/* what the picked piece changes for one hero: the numbers, then the Traits gained and lost */
function swapFacts(cs, p) {
  const slot = slotOf(p), eq = equipmentOf(cs) || {}, lv = levelOf(cs), worn = wornPieceOf(cs, slot);
  if (p.worn && p.worn.slot === cs.slot) return [];
  return foldStyles(compare(p.base, eq[slot] || null, lv ? { level: lv.level, equipment: eq } : undefined)).map((d) => fact(d.label, d.text, d.delta > 0 ? 'is-gain' : 'is-loss'))
    .concat(rulesOfPiece(p).map((r) => fact(r.head || t('summary.rp_effect'), t('summary.rr_gained'), 'is-gain', p.rarity)), worn ? rulesOfPiece(worn).map((r) => fact(r.head || t('summary.rp_effect'), t('summary.rr_lost'), 'is-loss', worn.rarity)) : []);
}

const factRows = (host, doc, list) => rows(host, list.map((f, i) => Object.assign({ i }, f)), { key: (f) => String(f.i), build: () => element(doc, '<div><dt></dt><dd></dd></div>'),
  patch: (el, f) => { const dt = el.querySelector('dt'); text(dt, f.label); cls(dt, 'rr-trait-name', !!f.trait); attr(dt, 'data-r', f.trait || null); attr(el, 'title', f.label); const dd = el.querySelector('dd'); text(dd, f.value); cls(dd, 'is-gain', f.tone === 'is-gain'); cls(dd, 'is-loss', f.tone === 'is-loss'); } });

/* the wax breaking and the sheet unrolling: its own frames for a second and a half, then the window's own tick moves the embers */
function play(el, ctx, st, repaint) {
  const win = ctx.doc.defaultView;
  if (ctx.reducedMotion && ctx.reducedMotion()) { st.broke = null; st.hold.clear(); repaint(); return; }
  st.broke = clock(ctx.doc); st.fresh = st.pick;
  let inked = false, heard = false;
  const step = () => {
    if (st.broke === null || !el.isConnected) { st.broke = null; st.hold.clear(); return; }
    const at = (clock(ctx.doc) - st.broke) / 1000;
    if (at >= SHEET_DONE) st.broke = null;
    if (!heard && at >= SHEET_BREAK) { heard = true; if (st.shown && isGrand(st.shown.rarity)) win.dispatchEvent(new win.CustomEvent(SOUND_CUE, { detail: { find: 'find' } })); }   // the find's own chime (sound-watch.js)
    if (!inked && at >= SHEET_INK) { inked = true; st.hold.clear(); repaint(); } else paintSheet(el, ctx, st);
    if (st.broke !== null) win.requestAnimationFrame(step);
  };
  win.requestAnimationFrame(step);
}
function paintSheet(el, ctx, st) {
  const p = st.shown, now = clock(ctx.doc);
  if (p) drawSheet(el.querySelector('.rr-paper'), { lay: st.lay, from: st.from, rarity: p.rarity, at: st.pick === SEAL ? null : st.broke === null ? SHEET_DONE : (now - st.broke) / 1000, now });
}

/* what a piece does: its Traits by name, or a Signature's one fixed rule, which has none */
const rulesOfPiece = (p) => (p.rarity === 'signature' ? [{ head: '', text: signatureRuleOf('', p) || (traitRules(p)[0] || { text: '' }).text }].filter((r) => r.text) : traitRules(p));
/* a name and its Traits end above the buttons (report.css .rr-presses): else the name is smaller, then each Trait runs on from its own name, then
   they take the whole sheet and the item's stats are left to the heroes' columns under it. Measured once a piece and a width */
const PRESS_TOP = 80 / SHEET[1], TIGHTER = Object.freeze(['is-long', 'is-tight', 'is-wide']);
export function fitWords(ink, p) {
  const name = ink.querySelector('.rr-name'), key = p.id + ' ' + ink.offsetWidth;
  if (!ink.offsetHeight || ink.getAttribute('data-fit') === key) return;
  attr(ink, 'data-fit', key);
  for (const step of TIGHTER) cls(name, step, step === 'is-long' && pieceName(p).length > 19);
  for (const step of TIGHTER) if (name.offsetTop + name.offsetHeight > ink.offsetHeight * PRESS_TOP) name.classList.add(step);
}
function patchInk(ink, ctx, p, fresh) {
  const item = ink.querySelector('.rr-item');
  if (item.getAttribute('data-id') !== p.id) { attr(item, 'data-id', p.id); item.innerHTML = itemIconHtml(ctx.glyphs, p); }
  attr(ink, 'data-r', p.rarity);
  cls(ink, 'is-fresh', fresh && isGrand(p.rarity));   // its Traits come up one after the other (report.css)
  text(ink.querySelector('.rr-kick'), standingWord(p));
  text(ink.querySelector('.rr-name b'), pieceName(p));
  rows(ink.querySelector('.rr-traits'), rulesOfPiece(p), { key: (r) => r.head || 'rule', build: () => element(ctx.doc, '<li><b class="rr-trait-name"></b><span></span></li>'),
    patch: (li, r) => { text(li.querySelector('b'), r.head); text(li.querySelector('span'), r.text); } });
  fitWords(ink, p);
  const need = ITEMS[p.base], found = heroesOf(ctx).find((o) => o.slot === p.foundBy);
  factRows(ink.querySelector('.rr-stats'), ctx.doc, foldStyles(statLines(p.base)).slice(0, 3).map((s) => fact(s.label, s.text)).concat([
    pieceLevel(p) ? fact(t('summary.rr_item_level'), whole(pieceLevel(p))) : null, need && need.reqLv > 1 ? fact(t('summary.rr_req'), whole(need.reqLv)) : null,
    p.ground ? fact(t('summary.rr_ground'), huntName(p.ground)) : null, found ? fact(t('summary.ir_found_by'), nameOf(found)) : null].filter(Boolean)));
}

/* the stacks waiting: a rarity, how many, how many of them this hunt found */
const stacksOf = (wait, cards) => {
  const now = new Set([...cards.values()].flatMap(idsOf).map((id) => String(id).toLowerCase()));
  return KINDS.map((r) => { const of = wait.filter((p) => p.rarity === r); return { r, n: of.length, now: of.filter((p) => p.session && now.has(p.session.toLowerCase())).length }; }).filter((s) => s.n);
};
/** How many Rares this hunt found: the ones it tells (`rares`, opened) and the ones of it still under a seal, each once (review 2026-12-23 H41: the
 *  count fell from 5 to 3 as they were opened). Pure. */
export function foundIn(wait, cards, rares) {
  const now = new Set([...cards.values()].flatMap(idsOf).map((id) => String(id).toLowerCase()));
  return new Set(rares.map((x) => x.p.id).concat(wait.filter((p) => p.session && now.has(p.session.toLowerCase())).map((p) => p.id))).size;
}
const MARKS = Object.freeze({ best: 'up', up: 'up', side: 'side', down: 'down', no: 'no', worn: '' });

/**
 * Paint the whole report. `cur` the card told (null: none, or a climb's), `rares` the Rares it tells ([{ p, by }], company-chores.js raresOf),
 * `mates` its party's other own cards, `loot` its Top loot rows, `newest` whether it is the last hunt, `town` the Town Tasks.
 */
export function patchStage(root, el, ctx, { cur, rares: told, mates, loot: kept, newest, town, sc, risk, first }) {
  dressReport(root, ctx);
  const st = stageOf(ctx), cs = ctx.character, sec = piecesOf(cs), cards = cardsOf(ctx, cur, mates), account = heroesOf(ctx);
  const { loot, rares } = findsOf(ctx, cards, { loot: kept, rares: told, newest });
  const wait = unopenedOf(cs), byId = new Map((sec ? sec.pieces : []).map((p) => [p.id, p])), busy = st.broke !== null || (st.pending && st.hold.size > 0);
  if (!busy) newReport(st, cur ? cur.id : null);
  const finds = [...new Set(st.opened.concat(rares.map((x) => x.p.id)))].filter((id) => !st.hold.has(id)).map((id) => byId.get(id)).filter(Boolean).slice(0, SHELF_MAX);
  const stacks = stacksOf(wait, cards), wish = takeSquareWish(ctx.account);
  if (wish !== null && wait.length && !busy) { st.pick = SEAL; st.kind = wish || null; }
  if (!busy) stagePick(st, cur ? cur.id : null, wait, finds, rares.map((x) => x.p.id));
  if (!busy) { if (!stacks.some((s) => s.r === st.kind)) st.kind = stacks.length ? stacks[stacks.length - 1].r : null;   // the best that waits leads
    st.lay = layOf(stacks); }
  const sealed = st.pick === SEAL, p = busy ? byId.get(st.pick) || st.shown : sealed ? wait.find((x) => x.rarity === st.kind) || null : byId.get(st.pick) || null;
  st.shown = p;
  const inked = !!p && !sealed && !!p.base && (st.broke === null || (clock(ctx.doc) - st.broke) / 1000 >= SHEET_INK), still = sealed && !busy;
  prop(el.querySelector('.rr-sheet'), 'hidden', !p);
  cls(el.querySelector('.rr-sheet'), 'is-sealed', sealed || busy); cls(el.querySelector('.rr-sheet'), 'is-inked', inked);
  cls(el, 'is-alone', !p);
  rows(el.querySelector('.rr-stacks'), still ? st.lay : [], { key: (s) => s.r, build: () => element(ctx.doc, '<li><span></span><b></b></li>'),
    patch: (li, s) => { attr(li, 'data-r', gemOf(s.r)); cls(li, 'is-sel', s.r === st.kind); style(li, 'left', (s.cx / SHEET[0] * 100).toFixed(2) + '%'); text(li.firstElementChild, standingWord({ rarity: s.r })); text(li.lastElementChild, s.n > 1 ? '×' + whole(s.n) : ''); } });
  const ink = el.querySelector('.rr-ink');
  prop(ink, 'hidden', !inked);
  if (inked) patchInk(ink, ctx, p, st.fresh === p.id);
  paintSheet(el, ctx, st);
  /* the heroes: the ones who were in this hunt, a recruit who joined after it is not one of them (review 2026-12-23 H03); a Rare is weighed on the whole account */
  const went = account.filter((o) => cards.has(o.slot)), heroes = inked || !went.length ? account : went;
  const suit = inked ? pieceSuits(heroes, p, cs) : null;
  const verdicts = new Map(inked ? heroes.map((o) => [o.slot, verdictFor(o, p, !!suit && suit.cs === o)]) : []);
  if (!heroes.some((o) => o.slot === st.hero)) st.hero = cs.slot;
  if (inked && st.suited !== p.id) { st.suited = p.id; st.hero = heroFor(heroes, verdicts, suit, cs); }
  /* where the party goes from here, in the parchment's place while no Rare holds it (./report-next.js) */
  const way = newest && cur && !cur.live ? wayOn(cs, town) : { ground: null, offer: null, lead: false }, paid = first ? paidTasksOf(tallyOf(cs), cur) : [], offer = recruitsOf(cs);
  wantArt(ctx.doc, account.map(heroSprite).concat(offer ? offer.sets.map(roleSprite) : []));
  const on2 = patchNext(el, ctx, { way, card: cur, open: !p, paid, heroes: account, nameOf, wordOf: wayWord, drawHero: (c, o) => drawHero(c, o, ctx.doc), drawRole });
  prop(el.querySelector('.rr-row'), 'hidden', on2.party);
  cls(root, 'is-way', on2.next || on2.party); cls(root, 'is-recruiting', on2.party);
  const on = (o) => o.slot === st.hero, act = ' data-hs-act="rare-hero"', comparing = inked && st.tab === 'gear';
  prop(el.querySelector('.rr-tabs'), 'hidden', !inked);
  for (const b of el.querySelectorAll('.rr-tabs button')) { const picked = b.getAttribute('data-id') === st.tab; cls(b, 'is-on', picked); attr(b, 'aria-selected', picked ? 'true' : 'false'); }
  style(el.querySelector('.rr-row'), '--rr-n', String(Math.max(1, heroes.length)));
  rows(el.querySelector('.rr-heroes'), heroes, { key: (o) => String(o.slot),
    build: (o) => element(ctx.doc, '<li' + act + ' data-slot="' + o.slot + '"><b></b><canvas width="' + FIGURE[2] + '" height="' + FIGURE[3] + '" aria-hidden="true"></canvas></li>'),
    patch: (li, o) => { cls(li, 'is-sel', on(o)); cls(li, 'is-fallen', deathsOf(o, cards.get(o.slot)).length > 0); text(li.querySelector('b'), nameOf(o)); drawHero(li.querySelector('canvas'), o, ctx.doc); } });
  drawLedge(el.querySelector('.rr-ledge'), heroes.length, heroes.findIndex(on), Math.floor(clock(ctx.doc) / 420));
  rows(el.querySelector('.rr-facts'), heroes, { key: (o) => String(o.slot),
    build: (o) => element(ctx.doc, '<section' + act + ' data-slot="' + o.slot + '"><div class="rr-res"><p class="rr-lv"><span>' + t('summary.rr_level') + '</span><b></b></p>' + IK.bar('xp', 0, '') + '<p class="rr-lead"><small>' + t('summary.rr_xp') + '</small><b></b><em hidden></em></p></div>'
      + '<div class="rr-cmp"><p class="rr-worn"><span class="ik-sock is-eq"></span><span><small>' + t('summary.rr_worn') + '</small><b></b></span></p><p class="rr-verdict"><i aria-hidden="true"></i><b></b></p></div><dl></dl><p class="rr-more" hidden></p></section>'),
    patch: (li, o) => {
      cls(li, 'is-sel', on(o));
      prop(li.querySelector('.rr-res'), 'hidden', comparing); prop(li.querySelector('.rr-cmp'), 'hidden', !comparing);
      if (comparing) patchGear(li, ctx, o, p, verdicts.get(o.slot)); else patchResult(li, ctx, o, cards, !cur || newest);
    } });
  /* the presses under the sheet, for the hero lit on the stone */
  const show = (q, open, words) => { const b = el.querySelector(q); prop(b, 'hidden', !open); prop(b, 'disabled', st.pending); if (words !== undefined) text(b, words); return b; };
  const n = wait.filter((x) => x.rarity === st.kind).length, who = heroes.find(on), v = who && verdicts.get(who.slot), loose = inked && !p.worn && !p.escrow && !heroes.some((o) => comingOf(o, p));
  show('.rr-break', still);
  show('.rr-all-kind', still && stacks.length > 1 && n > 1, still ? t('summary.rp_all_kind', { rarity: standingWord({ rarity: st.kind }), count: whole(n) }) : '');
  show('.rr-all', still && wait.length > 1, t('summary.rp_all', { count: whole(wait.length) }));
  show('.is-next button', inked && wait.length > 0);
  const why = loose && who && v.key !== 'no' ? wearBlock(who, p.base, slotOf(p), p.id) : '', wear = show('.rr-wear', loose && !!who && v.key !== 'no', who ? t('bag.piece_wear_on', { name: nameOf(who) }) : '');
  if (why) prop(wear, 'disabled', true);
  attr(wear, 'title', why || null); attr(wear, 'data-off-why', why || null);
  /* Storage is in town, for a Rare too (1627): the press is off during a hunt and says so, as the Inventory's is */
  const away = loose ? storeOffWhy(cs) : '', store = show('.rr-store', loose, t(p && p.stored ? 'controls.withdraw' : 'controls.deposit'));
  if (away) prop(store, 'disabled', true);
  attr(store, 'title', away || null); attr(store, 'data-off-why', away || null);
  patchDetails(root, ctx, { cur, cards, heroes, hero: st.hero });
  patchSide(root, ctx, { cur, cards, heroes, loot: loot || [], newest, first, way: on2.next || on2.party, town, sc, risk, recruiting: on2.party, st, stacks, found: foundIn(wait, cards, rares), finds, sealed: sealed || busy, sec });
  /* the message line: the last press's answer, else why the chosen hero's Equip is off */
  text(el.querySelector('.rr-msg'), st.msg || why);
}

/* the piece on its way to this hero in a hunt (the server's `hunt_equip` section), or null */
const comingOf = (o, p) => huntEquipOf(o).find((x) => x.piece === p.id) || null;
/* a hero under the open Rare: what it wears there, what the swap comes to, and each change (numbers, Traits gained, Traits lost) */
function patchGear(li, ctx, o, p, v) {
  const slot = slotOf(p), coming = comingOf(o, p), left = coming ? coming.landsAtMs - (serverNowOf(o) ?? Date.now()) : 0, mine = !!coming || (!!p.worn && p.worn.slot === o.slot), worn = mine ? p : wornPieceOf(o, slot) || (equipmentOf(o) || {})[slot] || null, sock = li.querySelector('.rr-worn .ik-sock');
  const key = worn ? (typeof worn === 'string' ? worn : worn.id) : '-';
  if (sock.getAttribute('data-ico') !== key) {
    attr(sock, 'data-ico', key); sock.innerHTML = worn ? itemIconHtml(ctx.glyphs, worn) : '';
    sock.className = 'ik-sock is-eq' + (!worn ? ' is-empty' : typeof worn === 'string' ? '' : ' r-' + gemOf(worn.rarity));
  }
  const name = worn ? (typeof worn === 'string' ? itemName(worn) : pieceName(worn)) : t('summary.rr_empty');
  text(li.querySelector('.rr-worn b'), name); attr(li.querySelector('.rr-worn'), 'title', name);
  prop(li.querySelector('.rr-worn small'), 'hidden', !worn); text(li.querySelector('.rr-worn small'), t(coming ? 'summary.rr_coming' : 'summary.rr_worn'));
  cls(sock, 'is-coming', !!coming);
  const line = li.querySelector('.rr-verdict'), mark = MARKS[v.key];
  /* a piece put on in a hunt goes on at the next save: the hero it is for says so, and how long (review 2026-12-23 H20) */
  prop(line, 'hidden', mine && !(left > 0)); text(line.querySelector('b'), coming ? t('summary.rr_coming_in', { time: left < 60000 ? t('ironhud.secs', { n: Math.max(1, Math.ceil(left / 1000)) }) : shortTime(left) }) : v.words);
  attr(line, 'data-mark', coming ? 'soon' : mark || null); cls(line, 'is-gain', !coming && mark === 'up'); cls(line, 'is-loss', !coming && mark === 'down');
  const all = v.key === 'no' ? [] : swapFacts(o, p), max = LINES[ctx.doc.defaultView.innerHeight >= TALL_PX ? 1 : 0], cut = all.length > max ? max - 1 : all.length;
  factRows(li.querySelector('dl'), ctx.doc, all.slice(0, cut));
  const more = li.querySelector('.rr-more');
  prop(more, 'hidden', cut === all.length); text(more, cut < all.length ? t('summary.rp_more', { count: all.length - cut }) : '');
  attr(more, 'title', cut < all.length ? all.map((f) => f.label + '  ' + f.value).join('\n') : null);
}
/* a hero's own hunt: the Level it went from and to, its way to the next, its XP, then the rest */
function patchResult(li, ctx, o, cards, newest) {
  const card = cards.get(o.slot);
  const lv = levelOf(o), from = card && Number.isInteger(card.lvFrom) ? card.lvFrom : null, to = card && Number.isInteger(card.lvTo) ? card.lvTo : lv ? lv.level : null, up = from !== null && to > from, moved = up || (from !== null && to !== null && to < from);   // a death takes a Level too (H56: "Level 5 to 4" read "Level 4")
  const level = li.querySelector('.rr-lv b'), bar = li.querySelector('.ik-bar'), lead = li.querySelector('.rr-lead');
  text(level, moved ? t('summary.rr_from_to', { from, to }) : to === null ? '–' : whole(to)); cls(level, 'is-up', up); cls(level, 'is-loss', moved && !up);
  /* the bar is the hero's Level now, so only the last hunt draws it */
  prop(bar, 'hidden', !newest || !lv);
  if (lv) { style(bar.firstElementChild, 'width', Math.min(100, lv.into * 100 / lv.need).toFixed(2) + '%'); attr(bar, 'title', t('summary.rp_to_next', { level: lv.level + 1, pct: Math.floor(lv.into * 100 / lv.need) })); }
  const k = leadOf(o, card), xp = k ? card[k] : card && Number.isFinite(card.xp) ? card.xp : null;
  prop(lead, 'hidden', xp === null); text(lead.querySelector('b'), xp === null ? '' : whole(xp)); text(lead.querySelector('small'), t(k ? WORDS[k] : 'summary.rr_xp'));
  /* its part of the party's, where every hero's card says its own, all of one moment */
  const all = k && cards.size > 1 && evenOf(cards) ? [...cards.values()].map((c) => c[k]) : [], sum = all.every((n) => Number.isInteger(n)) ? all.reduce((a, b) => a + b, 0) : 0, share = lead.querySelector('em');
  prop(share, 'hidden', !(sum > 0)); text(share, sum > 0 ? t('summary.rp_share', { pct: Math.round(card[k] * 100 / sum) }) : '');
  attr(li.querySelector('.rr-res'), 'title', k ? [['summary.rr_xp', card.xp], ['summary.rr_gold', netOf(card)], ...Object.entries(WORDS).map(([key, w]) => [w, card[key]])].filter(([, n]) => Number.isFinite(n))
    .map(([w, n]) => t(w) + '  ' + (w === 'summary.rr_gold' ? gold(n) : whole(n))).join('\n') : null);
  factRows(li.querySelector('dl'), ctx.doc, huntFacts(o, card));
  prop(li.querySelector('.rr-more'), 'hidden', true);
}

/** A press on the report; true when it was the stage's. `pressed`: where across the page it landed, for the stack under it. */
export function actStage(ctx, el, action, target, repaint, pressed = null) {
  if (!action.startsWith('rare-') && !action.startsWith('cache-')) return false;
  const st = stageOf(ctx), cs = ctx.character, slot = Number(target.getAttribute('data-slot'));
  const moving = st.broke !== null, pick = (id) => { if (!moving && !st.pending) { st.pick = id; st.msg = ''; repaint(); } };
  if (action === 'rare-square') { const r = target.getAttribute('data-r'); if (!moving && !st.pending) { if (r) st.kind = r; st.pick = SEAL; st.msg = ''; repaint(); } return true; }
  if (actReportCache(ctx, st, action, target, repaint)) return true;
  if (action === 'rare-next') { pick(SEAL); return true; }
  if (action === 'rare-show') { pick(target.getAttribute('data-piece')); return true; }
  if (action === 'rare-hero') { st.hero = slot; repaint(); return true; }
  if (action === 'rare-tab') { st.tab = target.getAttribute('data-id') === 'res' ? 'res' : 'gear'; repaint(); return true; }
  if (action === 'rare-loot') { st.loot = target.getAttribute('data-it'); repaint(); return true; }
  if (actSide(ctx, st, action, repaint)) return true;
  if (action === 'rare-on') { ctx.wm.close('hunt-summary'); return true; }
  if (action === 'rare-auto') {
    const sec = piecesOf(cs), waits = unopenedOf(cs).map((p) => p.id);
    if (!sec || typeof sec.autoOpen !== 'boolean' || moving) return true;
    const on = !sec.autoOpen;
    runIntent(st, repaint, () => setAutoOpen(ctx.account, cs, on), '', () => { if (on) st.opened = waits.concat(st.opened); return ''; }, cs);
    return true;
  }
  if (action === 'rare-break' || action === 'rare-all') {
    /* a press while the wax breaks goes straight to the open sheet */
    if (moving) { st.broke = null; st.hold.clear(); repaint(); return true; }
    if (st.pick !== SEAL || st.pending) return true;
    /* another stack under the pointer is picked first */
    const near = target.classList.contains('rr-paper') && pressed ? stackAt(target, st.lay, pressed) : null;
    if (near && near !== st.kind) { st.kind = near; repaint(); return true; }
    const wait = unopenedOf(cs), first = wait.find((p) => p.rarity === st.kind);
    if (!first) return true;
    const all = action === 'rare-all', kind = all && target.classList.contains('rr-all-kind'), ids = (!all ? [first] : kind ? wait.filter((p) => p.rarity === st.kind) : wait);
    st.hold = new Set(ids.map((p) => p.id)); st.from = st.lay.find((s) => s.r === st.kind) || null;
    const done = new Set();
    /* everything is one press of the server's; one rarity is its Rares one after another, and one it refuses stops there */
    const send = async () => {
      if (all && !kind) { const r = await openRare(ctx.account, cs, null); if (r.ok) for (const p of ids) done.add(p.id); return r; }
      let r = { ok: false, error: 'bad_intent' };
      for (const p of ids) { r = await openRare(ctx.account, cs, p); if (!r.ok) return done.size ? Object.assign({}, r, { ok: true }) : r; done.add(p.id); }
      return r;
    };
    runIntent(st, repaint, send, t('summary.rr_opening'), () => {
      const gone = ids.filter((p) => done.has(p.id)).map((p) => p.id).sort((a, b) => Number(b === first.id) - Number(a === first.id));
      st.opened = gone.concat(st.opened); st.pick = gone[0]; st.tab = 'gear';
      play(el, ctx, st, repaint);
      return '';
    }, cs).then((r) => { if (!(r && r.ok)) { st.hold.clear(); repaint(); } });
    return true;
  }
  if (action === 'rare-store') {
    const p = pieceById(cs, st.pick);
    if (p && !p.worn && !p.escrow && !storeOffWhy(cs)) runIntent(st, repaint, () => storePieces(ctx.account, cs, [p], !p.stored), t(p.stored ? 'bag.store_taking' : 'bag.store_putting'),
      () => t(p.stored ? 'bag.store_took_rare' : 'bag.store_put_rare', { item: pieceName(p) }), cs);
    return true;
  }
  if (action === 'rare-stow') {
    /* the picked find, out of each bag that holds it; the server refuses it during a hunt, and the press is off then */
    const it = st.loot, from = st.stow.slice();
    if (!it || !from.length || st.pending) return true;
    runIntent(st, repaint, async () => { let r = { ok: false, error: 'bad_intent' }; for (const o of from) { r = /** @type {any} */ (await moveStorageMany(ctx.account, o, [it], 'deposit')); if (!r.ok) return r; } return r; },
      t('summary.depositing'), () => t('bag.store_put_rare', { item: itemName(it) }), cs);
    return true;
  }
  if (action === 'rare-wear') {
    const o = heroesOf(ctx).find((x) => x.slot === st.hero), p = pieceById(cs, st.pick);
    if (!o || !p || p.worn || st.pending || wearBlock(o, p.base, slotOf(p), p.id)) return true;
    runIntent(st, repaint, () => putOn(ctx.account, o, p, slotOf(p)), t('bag.equipping'), () => '', o);
    return true;
  }
  return false;
}
/* the stack nearest a press on the sheet */
const stackAt = (canvas, lay, x) => {
  const b = canvas.getBoundingClientRect(), at = (x - b.left) / (b.width || 1) * SHEET[0];
  return lay.length ? lay.slice().sort((p, q) => Math.abs(p.cx - at) - Math.abs(q.cx - at))[0].r : null;
};

/** The foot's own presses: Leave Hunt (asked first) and Return to Town. True when it was one of them. */
function actSide(ctx, st, action, repaint) {
  if (action === 'rare-home') { ctx.wm.close('hunt-summary'); return true; }
  if (action !== 'rare-leave') return false;
  if (st.pending || asksFirst(st, { key: 'leave', words: t('early.wb_leave_ask') })) { repaint(); return true; }
  runIntent(st, repaint, () => leaveNow(ctx), t('early.wb_leaving'), () => '', ctx.character);
  return true;
}
