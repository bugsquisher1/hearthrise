// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-stage.js — THE HUNT REPORT'S STAGE (?ui=iron; owner's Hunt Report design and 2026-12-22 ruling on opening Rares).
//
//   THE SHEET    unopened Rares lie as rolled parchments under wax, one stack a rarity with its count. Break Seal opens the oldest of the
//                picked stack, Open All a whole rarity or everything, and only the server's answer breaks the wax: the sheet unrolls on the
//                item, its Traits and where it was found. Under it, Equip on the chosen hero, Deposit and the next seal.
//   THE HEROES   the account's heroes on one hearthstone: what this hunt gave each, or with a Rare open what each wears there now, what
//                changes and what that comes to. The header, the left column and the foot are ./report-side.js.
// Display and presses only. A verdict is Item Details' own (../item-verdicts.js), so one Rare never gets two answers; the server judges every press.
//
//   stageHtml() · patchStage(root, el, ctx, v) · actStage(ctx, el, action, target, repaint) · verdictsOf(heroes, p)
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { ITEMS } from '../../data/items.js';
import { SOUND_CUE } from '../../data/sound-switches.js';
import { rows, text, prop, cls, attr, style, element } from '../../render/paint.js';
import { whole, gold, listWords, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { phoneLook } from '../../render/phone-look.js';
import { FIGURE } from '../../render/outfit-sprite.js';
import { heroSprite } from '../../session/hero-look.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf, equipmentOf, roleOf } from '../../session/item-sections.js';
import { piecesOf, pieceById, unopenedOf, wornPieceOf } from '../../session/piece-sections.js';
import { storePieces } from '../../session/piece-intents.js';
import { openRare, setAutoOpen } from '../../session/rare-open.js';
import { moveStorageMany } from '../../session/storage-intents.js';
import { expandItemSlot } from '../../data/gathering.js';
import { itemName, itemIconHtml } from '../widgets/bits.js';
import { statLines } from '../bag-model.js';
import { armAsk, armRows, askWords } from '../arm-change.js';
import { itemOf, ledTo, rowsFor } from '../item-verdicts.js';
import { pieceName, pieceLevel, rareTitle, standingWord, titleOf, traitRules } from '../piece-words.js';
import { firstFound, logHeld, renewLog } from './hunt-log.js';
import { putOn } from './inventory/piece-acts.js';
import { statName, statText, roleWords, huntHold } from './inventory/item-facts.js';
import { storeOffWhy } from '../storage-model.js';
import { ironStat, levelStep } from '../iron-stats.js';
import { huntEquipOf } from '../../session/hunt-equip-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { playOf, signatureRuleOf } from '../item-lore.js';
import { runIntent } from '../intent-words.js';
import { asksFirst, askStands, holdAsks } from '../armed-ask.js';
import { leaveNow } from '../return-report.js';
import '../../data/text/late/early.js';
import { skillWord } from '../training-words.js';
import { takeSquareWish } from '../rare-square.js';
import { IK } from '../../render/iron-kit.js';
import { SHEET, LEDGE_H, PLACE, SHEET_INK, SHEET_DONE, SHEET_BREAK, isGrand, layOf, drawSheet, drawLedge } from './report-parchment.js';
import { drawHero, drawRole, wantArt } from './report-heroes.js';
import { actReportCache } from './report-cache.js';
import { placedOf, wearAll, sideFor, otherActive } from './report-wear.js';
import { actPair, pairAttrs, pairBtn } from '../pair-view.js';
import { traitMark } from '../trait-tip.js';
import { roomUnder } from './hunt-summary-iron.js';
import { nextHtml, wayOn, patchNext, paidTasksOf } from './report-next.js';
import { allOwn, comingHome, counted, evenOf, readMates, toldOf } from './report-live.js';
import { spriteOf as roleSprite, wayWord } from './recruit.js';
import { recruitsOf } from '../../session/recruit-sections.js';
import { tallyOf } from '../../session/tally-sections.js';
import { dressReport, patchSide, netOf, gemOf, lootKept, STEADY_MS } from './report-side.js';
import { findFacts, findOf, pickFind, pickPiece, pickSeals, sideOf, placeFacts } from './report-find.js';
import { actGear } from './report-gear.js';
import { actSalvage, actSell, patchSalvage, patchSell, twoLines } from './report-sell.js';
import { cardsOf, deathsOf, findsOf, sessionsOf } from './report-cards.js';
import { wentFirst } from '../hunt-times.js';
import { END_WORDS } from './party-iron.js';
export { historyOf } from './report-cards.js';
import { patchDetails } from './report-details.js';
import { heldCard, tipsOn } from '../launcher-coach.js';
import { reportStep } from '../iron-steps.js';
import { endOf, endCards, partyClimb, patchEnd, readClimbers } from './report-ends.js';
import '../../data/text/late/details.js';
const SEAL = 'seal', KINDS = Object.freeze(['rare', 'very_rare', 'signature']);
/* how many Rares the shelf keeps, and how many lines a comparison shows on a short and a tall screen (the last one opens the rest) */
const SHELF_MAX = 24, LINES = Object.freeze([4, 8]), TALL_PX = 900, NAME_CH = 14;
/* one account's stage: `pick` SEAL, a piece's id or null (the hunt's figures); `kind` the picked stack's rarity; `opened` the ids opened here,
   newest first; `led` the pick made for the player, not by them; `hold` the ids a press has asked for, off the shelf until the sheet is open;
   `lay` the stacks as drawn and `from` the pressed one; `broke` when the wax gave (ms), null when nothing moves; `hero` the chosen hero's slot; `tab` gear or res; `loot` the picked find,
   `lootLed` when it was picked for the player; `side` whose pick holds the sheet (./report-find.js).
   Display only: a reload forgets it, the Rares are the server's */
const STAGES = new WeakMap(), DRAWN = new WeakSet();   // DRAWN: the open windows' stages, so a window opened again is known
const stageOf = (ctx) => {
  const key = ctx.account || ctx.character;
  let s = STAGES.get(key);
  if (!s) { s = holdAsks('hunt-summary', { pick: undefined, led: undefined, kind: null, opened: [], hold: new Set(), lay: [], from: null, broke: null, hero: null, tab: 'gear', loot: null, given: new Map(), lootLed: null, side: null, row: [], decided: new Set(), known: new Set(), shelf: false, stow: [], wear: null, box: null, pending: false, msg: '', msgAt: null, asked: null }); STAGES.set(key, s); }
  return s;
};
const heroesOf = (ctx) => (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [ctx.character]).filter((o) => !!nameOf(o)).slice(0, 4);
const clock = (doc) => doc.defaultView.performance.now();
const slotOf = (p) => { const it = ITEMS[p.base]; return it && it.slot ? expandItemSlot(it.slot)[0] || null : null; };

/** What stands in the stage's place (./hunt-summary-iron.js), built once. */
export function stageHtml() {
  const press = (act, words, more = '') => '<button type="button" class="hh-tool ' + more + '" data-hs-act="' + act + '" hidden>' + words + '</button>';
  return press('rare-shut', t('controls.back'), 'is-link rr-back') + '<div class="rr-sheet" hidden><canvas class="rr-paper" data-hs-act="rare-break" width="' + SHEET[0] + '" height="' + SHEET[1] + '"></canvas><ul class="rr-stacks"></ul>'
    + '<div class="rr-ink" hidden><span class="rr-item"></span><div class="rr-name"><span class="rr-kick"></span><b></b><ul class="rr-traits"></ul></div><dl class="rr-stats"></dl></div>'
    + '<div class="rr-presses is-next">' + press('rare-next', t('summary.rp_next')) + '</div>'
    + '<div class="rr-presses">' + press('rare-break', t('summary.rr_break'), 'is-primary rr-break') + press('rare-all', '', 'rr-all-kind') + press('rare-all', '', 'rr-all')
    + press('rare-wear', '<b></b><small></small>', 'is-primary rr-two rr-wear') + press('rare-sell', '<b></b><small></small>', 'rr-two rr-sell') + press('rare-salvage', '<b></b><small></small>', 'rr-two rr-salvage') + press('rare-store', '<b></b><small></small>', 'rr-two rr-store') + '</div></div>'
    + nextHtml() + '<div class="rr-tabs" hidden>' + IK.tabs(IK.tab(t('sheet.equipment'), { act: 'rare-tab', attrs: { 'data-id': 'gear' } }) + IK.tab(t('summary.rp_tab_res'), { act: 'rare-tab', attrs: { 'data-id': 'res' } })) + '</div>'
    + '<div class="rr-row"><ul class="rr-heroes"></ul><canvas class="rr-ledge" width="' + SHEET[0] + '" height="' + LEDGE_H + '" aria-hidden="true"></canvas><div class="rr-facts"></div></div><p class="rr-msg" role="status" aria-live="polite"></p>';
}

/* A NEW REPORT STARTS OVER: what was opened on another hunt's is in the Inventory (review 2026-12-23 H41: two minutes into a hunt that had found
   nothing, its report showed the last one's Rare as if it had just dropped; 2026-12-23: Loot Kept opened on the last hunt's Bones, two rows out of
   sight, and not on the Strongbox). */
const newReport = (st, card) => { if (card && st.card !== card) { st.card = card; st.hero = null; st.pick = undefined; st.opened = []; st.loot = null; st.side = null; st.known = new Set(); st.shelf = false; } };

/**
 * THE SHEET'S PICK on a first look, a new report, or a pick that is gone (sold, given, opened elsewhere): what waits, else this hunt's first Rare
 * (`here`, its ids), else any opened here, else the hunt's figures. A new report starts over (final walkthrough 2026-12-22 #4: a Rare opened on an
 * earlier hunt led, ahead of this hunt's unopened Seal). The figures are nobody's pick, so the first find takes their place, and a window opened again
 * (`again`) keeps only what the player pressed (review 2026-12-23 H89: a report first opened on an empty hunt never showed a Seal's Break Seal), in
 * Loot Kept too (./report-side.js lootPick).
 * A Rare that has left the row (stillToDecide) hands its place to the next one of the row as it stood (`st.row`), else the one before it, else a Seal.
 * `card`: the report's id, null for none. `fold`: nothing is picked for the player, only by them (a running hunt on a 1366x641 screen: the Seals took the
 * room of every hero's gains). Writes and returns st.pick. Pure but for `st`.
 */
export function stagePick(st, card, wait, finds, here, again = false, fold = false) {
  newReport(st, card);
  if (again && st.loot === st.lootLed) st.loot = null;
  if (again && st.side === 'none') st.side = null;
  if (again) { st.hero = null; st.suited = null; }   // the hero on screen is lit, never the one lit when it was last open
  const gone = (st.pick === SEAL && !wait.length) || (!!st.pick && st.pick !== SEAL && !finds.some((p) => p.id === st.pick));
  if (st.pick === undefined || st.pick === null || gone || ((again || fold) && st.pick === st.led)) {
    const row = st.row || [], at = gone && st.pick !== SEAL ? row.indexOf(st.pick) : -1, next = at < 0 ? null : row.slice(at + 1).concat(row.slice(0, at).reverse()).find((id) => finds.some((p) => p.id === id));
    st.pick = next ? next : fold ? null : wait.length ? SEAL : (finds.find((p) => here.includes(p.id)) || finds[0] || { id: null }).id;
    st.led = st.pick;   // chosen for the player, not by them
    if (gone && st.side === 'none') st.side = null;
  }
  return st.pick;
}

/**
 * THE ROW HOLDS WHAT IS STILL TO DECIDE (owner 2026-12-25: "if i equip them to a character, don't leave them in this menu it's super confusing"): of the
 * opened Rares `list`, the ones no hero wears or has on the way (`going`, their ids), nothing holds for a sale and Storage does not. One that was worn or
 * stored stays off the row once it is free again (`decided`, the ids; a reload forgets them, and the Inventory holds every piece); one that only waited, for a
 * hunt to put it on or for a buyer, is back when that is called off. What was sold or given is in nobody's list. Pure but for `decided`.
 */
export function stillToDecide(list, going, decided) {
  for (const p of list) if (p.worn || p.stored) decided.add(p.id);
  return list.filter((p) => !decided.has(p.id) && !p.escrow && !going.has(p.id));
}

/** Whether a Rare was opened here, so the stage stands on with no hunt beside it. */
export const openedHere = (ctx) => stageOf(ctx).opened.length > 0;

/* a verdict's mark on the report, and the ones whose press is lit */
const READ = Object.freeze({ worn: 'worn', best: 'best', upgrade: 'up', tradeoff: 'side', build: 'side', downgrade: 'down', same: 'same', cannot: 'no' });
/**
 * WHAT THE PICKED PIECE IS TO EACH HERO: Map slot -> { key, words, row }, `row` item-verdicts.js's own, so the report and Item Details give one answer
 * (review 2026-12-23 H76: a Trade-off for all four here, a Downgrade for the tank and Recommended for the healer there). `placed`: it is worn or on its
 * way to a hero, so it is Recommended for nobody else. Pure over the sections.
 */
export function verdictsOf(heroes, p, placed = !!p.worn) {
  const out = new Map();
  for (const row of rowsFor(p.plain ? p.base : p, heroes, p.worn ? { hero: p.worn.slot, slot: p.worn.equipSlot } : null)) {
    const v = placed && row.verdict === 'best' ? 'upgrade' : row.verdict, { need } = row;
    out.set(row.hero.slot, { key: READ[v], row, words: !need ? t('details.verdict_' + v) : need.req === 'level' ? t('item.need_level', { level: need.level }) : t('item.need_skill', { skill: skillWord(need.req), level: need.level }) });
  }
  return out;
}

/* the ask before Rare `p` changes hero `o`'s role or locks its abilities */
const roleKey = (o, p) => 'role:' + (o ? o.slot : '') + ':' + (p ? p.id : '');

/* a piece that changes a hero's role (item-verdicts.js `build`) is a Trade-off nobody is led to (review 2026-12-23 H139: a shield no hero gains from
   offered "Equip on Liss", the healer, "Removes Practice Staff"), and so is one that costs a hero more than it gives (playtest 2026-12-24: "Equip on
   Maela" lit under Item Level −10, Magic Attack −4) */
/* a step's own card stands on the report and says what is next (../quest-card.js): the foot follows it without a line of its own */
const QUIET = Object.freeze({ title: '', text: '' });
const leads = (v, k) => !!v && v.key === k && ledTo(v.row || {});

/**
 * THE HERO A NEWLY OPENED RARE STANDS ON, whose Equip the sheet offers: the one it is Recommended for, else one it is a Trade-off for (the hero on
 * screen first, unless another plays its Signature or gains more: report-wear.js sideFor), else one of its role though it gains nothing (2026-12-27, 32: a mage's robe said "Equip on Aldric", the knight), else the hero on
 * screen (final walkthrough 2026-12-22 #5: "Equip on Brannoch" under Una's Upgrade). A slot. Pure.
 */
export function heroFor(heroes, verdicts, viewed) {
  const order = [viewed].concat(heroes.filter((o) => o !== viewed)).filter((o) => o && heroes.includes(o));
  const by = (k) => order.find((o) => leads(verdicts.get(o.slot), k)), suits = (v) => !!v && (v.key === 'down' || v.key === 'same') && !!v.row && !v.row.offRole && !v.row.otherArm;
  return (by('best') || sideFor(order.filter((o) => leads(verdicts.get(o.slot), 'side')), verdicts) || order.find((o) => suits(verdicts.get(o.slot))) || viewed).slot;
}

/* a bonus every fighting style shares is one row ("All accuracy +1"), so a necklace's six say themselves in two */
/** @type {[string, [string, string][]][]} */
const STYLES = [['summary.rr_all_accuracy', [['atkB', 'shell.melee_accuracy'], ['rangeAtkB', 'shell.ranged_accuracy'], ['magicAtkB', 'shell.magic_accuracy']]],
  ['summary.rr_all_damage', [['strB', 'bag.iv_strength'], ['rangeStrB', 'bag.iv_ranged_str'], ['magicStrB', 'bag.iv_magic_str']]]];
export function foldStyles(list) {
  let out = list;
  for (const [all, each] of STYLES) {
    const names = each.map(([k, today]) => ironStat(k) || t(today)), same = names.map((n) => out.find((x) => x.label === n));
    if (same.every((x) => x && x.text === same[0].text)) out = out.flatMap((x) => (x === same[0] ? [Object.assign({}, x, { label: t(all) })] : same.includes(x) ? [] : [x]));
  }
  return out;
}
const fact = (label, value, tone = '', trait = '', mark = '') => ({ label, value, tone, trait, mark });   // `trait`: a Trait's name, in its piece's rarity; `mark`: what its hover card says (../trait-tip.js)
/* THE HERO'S OWN PART (owner-approved report): what its role is there for leads, the damage it took for a Tank, the healing it did for a Healer, the
   damage it dealt for the rest. A card from before the server said them leads with its XP. */
const WORDS = Object.freeze({ dealt: 'ironhud.dealt', healed: 'ironhud.healed', taken: 'ironhud.taken' });
export const leadOf = (cs, card) => { const r = (roleOf(cs) || {}).id, k = r === 'tank' ? 'taken' : r === 'healer' ? 'healed' : 'dealt'; return card && Number.isInteger(card[k]) ? k : null; };
const rate = (n, ms) => whole(Math.round(n * 1000 / ms));
/* what the hunt gave one hero, from its own card: the skills it raised, what a death took, its damage or healing a second */
export function huntFacts(cs, card, cards = []) {
  if (!card) return [];
  /* a hero that went home before the rest, or that they went home for, says why and after how long (owner 2026-12-23: one of four hunted on alone all night) */
  const first = wentFirst(card, cards), gone = first && END_WORDS[first.why] ? fact(t(END_WORDS[first.why]), shortTime(first.ms)) : null;
  /* a climb's: the floor (room) it reached, then what it paid */
  if (card.spot !== undefined) return [Number.isInteger(card.spot) ? fact(t(card.room ? 'early.re_room' : 'early.re_floor'), whole(card.spot)) : null, Number.isFinite(card.xp) ? fact(t('summary.rr_xp'), whole(card.xp)) : null,
    netOf(card) !== null ? fact(t('summary.rr_gold'), gold(netOf(card))) : null, ...(card.ups || []).slice(0, 2).map(([sk, from, to]) => fact(skillWord(sk), t('summary.rr_from_to', { from, to })))].filter(Boolean);
  const k = leadOf(cs, card);
  if (k) {
    const lost = deathsOf(cs, card).reduce((n, d) => n + d.xp, 0), heals = k === 'healed', out = (card.ups || []).slice(0, 2).map(([sk, from, to]) => fact(skillWord(sk), t('summary.rr_from_to', { from, to })));
    if (gone) out.unshift(gone);
    if (lost > 0) out.push(fact(t('summary.rp_xp_lost'), '−' + whole(lost), 'is-loss'));
    if (card.ms > 0) out.push(heals ? fact(t('glossary.word_hps'), rate(card.healed, card.ms)) : fact(t('glossary.word_dps'), rate(card.dealt, card.ms)));
    const other = k === 'dealt' ? 'taken' : 'dealt';
    if (out.length < 3 && Number.isInteger(card[other])) out.push(fact(t(WORDS[other]), whole(card[other])));
    return out.slice(0, 4);
  }
  const lost = deathsOf(cs, card).reduce((n, d) => n + d.xp, 0), net = netOf(card);
  return [gone, net !== null ? fact(t('summary.rr_gold'), gold(net)) : null, lost > 0 ? fact(t('summary.rp_xp_lost'), '−' + whole(lost), 'is-loss') : null,
    ...(card.ups || []).map(([sk, from, to]) => fact(skillWord(sk), t('summary.rr_from_to', { from, to })))].filter(Boolean).slice(0, 4);
}
/* what the picked piece changes for one hero, as Item Details reads it: the numbers its role fights with, then the Traits it can use, gained and lost */
const traitName = (tr) => (tr.signature ? '' : (traitRules({ base: '', traits: [tr] })[0] || { head: '' }).head) || t('summary.rp_effect');
export function swapFacts(cs, p, row) {
  if (!row || row.verdict === 'worn' || row.verdict === 'cannot') return [];
  const arm = armRows(row, itemOf(p.plain ? p.base : p)).map((r) => fact(r[0], r[1], r[2])), was = wornPieceOf(cs, row.slot), traits = (list, words, tone, rarity) => list.filter((tr) => tr.used).map((tr) => fact(traitName(tr), ...(tr.signature && tone === 'is-gain' && otherActive(cs, row) ? [t('details.signature_off'), ''] : [t(words), tone]), rarity, traitMark([tr])));
  if (row.verdict === 'build') return [fact(roleWords(row), '')].concat(arm);
  return arm.concat(row.levels ? [fact(t('item.item_level'), levelStep(row.levels), row.levels > 0 ? 'is-gain' : 'is-loss')] : [])
    .concat(row.changes.filter((c) => c.main).map((c) => fact(statName(c.key), statText(c.key, c.delta), c.delta > 0 ? 'is-gain' : 'is-loss')), traits(row.gain, 'summary.rr_gained', 'is-gain', p.rarity || 'rare'), traits(row.lost, 'summary.rr_lost', 'is-loss', was ? was.rarity : 'rare'));
}

const factRows = (host, doc, list) => rows(host, list.map((f, i) => Object.assign({ i }, f)), { key: (f) => String(f.i), build: () => element(doc, '<div><dt></dt><dd></dd></div>'),
  patch: (el, f) => { const dt = el.querySelector('dt'); text(dt, f.label); cls(dt, 'rr-trait-name', !!f.trait); attr(dt, 'data-r', f.trait || null); attr(el, 'data-traits', f.mark || null); attr(el, 'title', f.mark ? null : f.label); const dd = el.querySelector('dd'); text(dd, f.value); cls(dd, 'is-gain', f.tone === 'is-gain'); cls(dd, 'is-loss', f.tone === 'is-loss'); } });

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
  if (p) drawSheet(el.querySelector('.rr-paper'), { lay: st.lay, from: st.from, rarity: p.rarity, at: !p.plain && st.pick === SEAL ? null : st.broke === null ? SHEET_DONE : (now - st.broke) / 1000, now });
}

/* what a piece does: its Traits by name, or a Signature's one fixed rule, which has none */
const rulesOfPiece = (p, cs) => (p.rarity === 'signature' ? [{ head: '', text: signatureRuleOf('', p, playOf(cs)) || (traitRules(p)[0] || { text: '' }).text }].filter((r) => r.text) : traitRules(p));
/* a name and its Traits end above the buttons (report.css .is-inked > .rr-presses, 73 art px down): else the name is smaller, then each Trait runs on from its own name, then
   they take the whole sheet and the item's stats are left to the heroes' columns under it. Measured once a piece and a width */
const PRESS_TOP = 74 / SHEET[1], TIGHTER = Object.freeze(['is-long', 'is-tight', 'is-wide', 'is-least']);
export function fitWords(ink, p) {
  const name = ink.querySelector('.rr-name'), key = p.id + ' ' + ink.offsetWidth;
  if (!ink.offsetHeight || ink.getAttribute('data-fit') === key) return;
  attr(ink, 'data-fit', key); cls(name, 'is-pair', !!rareTitle(p) && p.traits.length > 1);
  for (const step of TIGHTER) cls(name, step, step === 'is-long' && (rareTitle(p) || pieceName(p)).length > 19);
  for (const step of TIGHTER) if (name.offsetTop + name.offsetHeight > ink.offsetHeight * PRESS_TOP) name.classList.add(step);
}
/** An item's stats for the sheet's free rows, in their own order: what it gives before what it costs (a hat's +2 Magic Attack was the one left out). Pure. */
export function sheetStats(list, room) {
  const kept = new Set(list.filter((s) => s.value > 0).concat(list.filter((s) => !(s.value > 0))).slice(0, room));
  return list.filter((s) => kept.has(s));
}
const SHEET_ROWS = 6;   // above the presses: a seventh ran under the paper's edge (2026-12-29)
function patchInk(ink, ctx, p, fresh, cs) {
  const item = ink.querySelector('.rr-item');
  const find = p.plain ? findFacts(p) : null;   // an ordinary find's own words (./report-find.js)
  if (item.getAttribute('data-id') !== p.id) { attr(item, 'data-id', p.id); item.innerHTML = itemIconHtml(ctx.glyphs, find ? p.base : p); }
  attr(ink, 'data-r', p.rarity);
  cls(ink, 'is-fresh', fresh && isGrand(p.rarity));   // its Traits come up one after the other (report.css)
  /* a Rare is named by its Trait, the item under its rarity: one Trait's rule stands with no second heading of the same words */
  const named = find ? '' : rareTitle(p), rules = find ? find.rules : rulesOfPiece(p, cs);
  const kind = find ? find.kind : named ? titleOf(p) : standingWord(p), first = find ? '' : firstFound(logHeld(ctx.account), p);
  text(ink.querySelector('.rr-kick'), first === 'signature' ? t('summary.rr_new_signature') : first ? kind + ' · ' + t('summary.rr_new_trait') : kind);
  text(ink.querySelector('.rr-name b'), named || pieceName(p));
  rows(ink.querySelector('.rr-traits'), named && rules.length === 1 ? [{ head: '', text: rules[0].text }] : rules, { key: (r) => r.head || 'rule', build: () => element(ctx.doc, '<li><b class="rr-trait-name"></b><span></span></li>'),
    patch: (li, r) => { text(li.querySelector('b'), r.head); text(li.querySelector('span'), r.text); } });
  fitWords(ink, p);
  const need = ITEMS[p.base], found = heroesOf(ctx).find((o) => o.slot === p.foundBy);
  const about = find ? find.rows.map(([label, value]) => fact(label, value)) : [pieceLevel(p) ? fact(t('summary.rr_item_level'), whole(pieceLevel(p))) : null, need && need.reqLv > 1 ? fact(t('summary.rr_req'), whole(need.reqLv)) : null,
    ...placeFacts(p, fact), found ? fact(t('summary.ir_found_by'), nameOf(found)) : null].filter(Boolean);
  factRows(ink.querySelector('.rr-stats'), ctx.doc, sheetStats(foldStyles(statLines(p.base, p)), SHEET_ROWS - about.length).map((s) => fact(s.label, s.text)).concat(about));
}

/* the stacks waiting: a rarity, how many, how many of them this hunt found (`now`: its sessions, ./report-cards.js sessionsOf) */
const stacksOf = (wait, now) => KINDS.map((r) => { const of = wait.filter((p) => p.rarity === r); return { r, n: of.length, now: of.filter((p) => p.session && now.has(p.session.toLowerCase())).length }; }).filter((s) => s.n);
/** How many Rares this hunt found: the ones it tells (`rares`, opened) and the ones of it still under a seal, each once (review 2026-12-23 H41: the
 *  count fell from 5 to 3 as they were opened). `now`: the hunt's sessions. `known`: the ids counted so far,
 *  so one sold or given since is still one found. Pure but for `known`. */
export function foundIn(wait, now, rares, known = new Set()) {
  for (const id of rares.map((x) => x.p.id).concat(wait.filter((p) => p.session && now.has(p.session.toLowerCase())).map((p) => p.id))) known.add(id);
  return known.size;
}
const MARKS = Object.freeze({ best: 'up', up: 'up', side: 'side', down: 'down', no: 'no', same: 'none', worn: '' });

/**
 * Paint the whole report. `cur` the card told (null: none, or a climb's), `rares` the Rares it tells ([{ p, by }], company-chores.js raresOf),
 * `mates` its party's other own cards, `loot` its Top loot rows, `newest` whether it is the last hunt, `town` the Town Tasks, `climb` what a climb came
 * to (../tower-words.js climbEnd; ./report-ends.js draws it and a training session).
 */
export function patchStage(root, el, ctx, { cur, rares: told, mates, loot: kept, newest, town, sc, risk, first, climb = null }) {
  dressReport(root, ctx);
  const st = stageOf(ctx), cs = ctx.character, sec = piecesOf(cs), account = heroesOf(ctx), told0 = cardsOf(ctx, cur, mates), end = partyClimb(endOf(cur, climb), told0, account, cur && cur.hunt), cards = endCards(end, told0, account);
  readClimbers(ctx, cur, end, account);
  const { loot, rares } = findsOf(ctx, cards, { loot: kept, rares: told, newest });
  readMates(ctx, cur, cards);
  /* a training finds no Rare: the ones that wait hold its stage only when their square in the Inventory was pressed (T112: they stood where its skill is told) */
  const wish = takeSquareWish(ctx.account);
  if (wish !== null) st.wished = cur ? cur.id : null;
  const wait = end && end.kind === 'train' && st.wished !== cur.id ? [] : unopenedOf(cs), byId = new Map((sec ? sec.pieces : []).map((p) => [p.id, p])), busy = st.broke !== null || (st.pending && st.hold.size > 0);
  if (!busy) newReport(st, cur ? cur.id : null);
  const shelf = [...new Set(st.opened.concat(rares.map((x) => x.p.id)))].filter((id) => !st.hold.has(id)).map((id) => byId.get(id)).filter(Boolean);
  const finds = stillToDecide(shelf, placedOf(account), st.decided).slice(0, SHELF_MAX);
  const now = sessionsOf(ctx, cur, cards), stacks = stacksOf(wait, now);
  if (wish !== null && wait.length && !busy) { st.pick = SEAL; st.kind = wish || null; st.side = null; }
  st.fold = !!cur && !!cur.live && !!el.closest('.is-squat');
  if (!busy) { stagePick(st, cur ? cur.id : null, wait, finds, rares.map((x) => x.p.id), !DRAWN.has(el), st.fold); DRAWN.add(el); st.row = finds.map((p) => p.id); }
  if (!busy) { if (!stacks.some((s) => s.r === st.kind)) st.kind = stacks.length ? stacks[stacks.length - 1].r : null;   // the best that waits leads
    st.lay = layOf(stacks); }
  const sums = toldOf(ctx, cur, cards), haul = cur ? lootKept(cards, loot || [], sums.loot) : [], find = !busy && st.side === 'loot' ? haul.find((r) => r.it === st.loot) || null : null;
  if (!busy && st.side === 'loot' && !find) st.side = null;
  const away = !busy && st.side !== null, sealed = !away && st.pick === SEAL;
  const p = busy ? byId.get(st.pick) || st.shown : find ? findOf(find) : away ? null : sealed ? wait.find((x) => x.rarity === st.kind) || null : byId.get(st.pick) || null, weighs = !!p && (!p.plain || p.gear);
  st.shown = p;
  const inked = !!p && !sealed && !!p.base && (st.broke === null || (clock(ctx.doc) - st.broke) / 1000 >= SHEET_INK), still = sealed && !busy;
  prop(el.querySelector('.rr-sheet'), 'hidden', !p);
  cls(el.querySelector('.rr-sheet'), 'is-sealed', sealed || busy); cls(el.querySelector('.rr-sheet'), 'is-inked', inked);
  /* a find is a phone's whole page, read from its top, with the way back to the report on it */
  const back = /** @type {any} */ (el.querySelector('.rr-back')), page = inked && phoneLook(ctx.doc);
  if (page && back.hidden) el.parentElement.scrollTop = 0;
  prop(back, 'hidden', !page); cls(el.parentElement, 'is-find', page);
  cls(el, 'is-alone', !p);
  rows(el.querySelector('.rr-stacks'), still ? st.lay : [], { key: (s) => s.r, build: () => element(ctx.doc, '<li><span></span><b></b></li>'),
    patch: (li, s) => { attr(li, 'data-r', gemOf(s.r)); cls(li, 'is-sel', s.r === st.kind); style(li, 'left', (s.cx / SHEET[0] * 100).toFixed(2) + '%'); text(li.firstElementChild, standingWord({ rarity: s.r })); text(li.lastElementChild, s.n > 1 ? '×' + whole(s.n) : ''); } });
  const ink = el.querySelector('.rr-ink');
  prop(ink, 'hidden', !inked);
  paintSheet(el, ctx, st);
  /* the heroes: the ones who were in this hunt, a recruit who joined after it is not one of them (review 2026-12-23 H03); a Rare is weighed on the whole account */
  const went = account.filter((o) => cards.has(o.slot)), heroes = (inked && weighs) || !went.length ? account : went;
  const going = inked && heroes.some((o) => comingOf(o, p)), verdicts = inked && weighs ? verdictsOf(heroes, p, going || !!p.worn) : new Map();
  if (!heroes.some((o) => o.slot === st.hero)) st.hero = cs.slot;
  if (inked && weighs && st.suited !== p.id) { st.suited = p.id; st.hero = heroFor(heroes, verdicts, cs); }
  if (inked) patchInk(ink, ctx, p, st.fresh === p.id, heroes.find((o) => o.slot === st.hero) || cs);   // its Signature is told to the hero picked, whose abilities it names
  /* where the party goes from here, in the parchment's place while no Rare holds it (./report-next.js) */
  /** @type {{ ground: any, offer: any, lead: boolean }} */
  const way = newest && cur && !cur.live && !end ? wayOn(cs, town) : { ground: null, offer: null, lead: false }, paid = first ? paidTasksOf(tallyOf(cs), cur) : [], offer = recruitsOf(cs);
  /* a new party's first steps lead out of the report first (../iron-steps.js): its Close is the main press then, never Travel */
  /* a boss called out, a climb or a training
     session leads nowhere (tests/tower-iron.mjs TI-10) */
  const guide = newest && cur && !cur.live && !end ? heldCard(ctx) : null, step = guide && guide.quest && guide.part === 'shut' ? QUIET : newest && cur && !cur.live && !end && !p && cur.hunt === 'mill_cellar' ? reportStep(ctx, guide, tipsOn(ctx)) : null;
  if (step) { way.lead = false; way.ground = null; }
  wantArt(ctx.doc, account.map(heroSprite).concat(offer ? offer.sets.map(roleSprite) : []));
  const on2 = patchNext(el, ctx, { way, card: cur, open: !p, paid, heroes: account, nameOf, wordOf: wayWord, drawHero: (c, o) => drawHero(c, o, ctx.doc), drawRole });
  prop(el.querySelector('.rr-row'), 'hidden', on2.party);
  cls(el, 'is-put', !p && (st.side === 'none' || (st.shelf && !st.fold && !wait.length && !finds.length)) && !end && !on2.party);   // a pick put away, or the last Rare put on: the window keeps the sheet's height, so the square under the hand stays there
  patchEnd(root, el, ctx, { end, cur, open: !p, newest });
  cls(root, 'is-way', on2.next || on2.party); cls(root, 'is-recruiting', on2.party);
  const on = (o) => o.slot === st.hero, act = ' data-hs-act="rare-hero"', comparing = inked && weighs && st.tab === 'gear';
  prop(el.querySelector('.rr-tabs'), 'hidden', !inked); cls(el.querySelector('.rr-tabs'), 'is-away', !weighs);   // a find nobody wears keeps their room, so no square moves
  for (const b of el.querySelectorAll('.rr-tabs button')) { const picked = b.getAttribute('data-id') === st.tab; cls(b, 'is-on', picked); attr(b, 'aria-selected', picked ? 'true' : 'false'); }
  style(el.querySelector('.rr-row'), '--rr-n', String(Math.max(1, heroes.length))); cls(el.querySelector('.rr-row'), 'is-weighed', comparing);   // a phone's heroes stand on one line then (phone-pages.css)
  rows(el.querySelector('.rr-heroes'), heroes, { key: (o) => String(o.slot),
    build: (o) => element(ctx.doc, '<li' + act + ' data-slot="' + o.slot + '"><b></b><canvas width="' + FIGURE[2] + '" height="' + FIGURE[3] + '" aria-hidden="true"></canvas></li>'),
    patch: (li, o) => { cls(li, 'is-sel', on(o)); cls(li, 'is-fallen', deathsOf(o, cards.get(o.slot)).length > 0); text(li.querySelector('b'), nameOf(o)); drawHero(li.querySelector('canvas'), o, ctx.doc); } });
  cls(el, 'is-short', heroesSmall(ctx.doc.defaultView.innerHeight, !!cur && account.length > 1 && (inked || el.classList.contains('is-put') ? (cur.live ? 'hunt' : 'town') : (wait.length > 0 || on2.next || !!root.querySelector('.rp-back:not([hidden]), .re-top:not([hidden], [data-kind="train"])')) && 'back')));   // every find pressed, and one put away: no square moves under the hand
  cls(el, 'is-tall-page', ctx.doc.defaultView.innerHeight >= SHORT_PX);
  drawLedge(el.querySelector('.rr-ledge'), heroes.length, heroes.findIndex(on), Math.floor(clock(ctx.doc) / 420));
  const tall = comparing ? Math.max(0, ...heroes.map((o) => pastTwo(wornName(wornFor(o, p, verdicts.get(o.slot)))))) : 0;
  cls(el.querySelector('.rr-facts'), 'is-tall', tall > 0);
  /* ...and on a low window a hero's own name on two lines is one row more: with four changes under it the report needed 10 px it had not, and jumped between two heights */
  const most = lowOf(ctx) ? LINES[0] - (comparing && [...el.querySelectorAll('.rr-heroes b')].some(onTwo) ? 1 : 0) : LINES[1];
  const facts = el.querySelector('.rr-facts'), columns = (room) => rows(facts, heroes, { key: (o) => String(o.slot),
    build: (o) => element(ctx.doc, '<section' + act + ' data-slot="' + o.slot + '"><div class="rr-res"><p class="rr-lv"><span>' + t('summary.rr_level') + '</span><b></b></p>' + IK.bar('xp', 0, '') + '<p class="rr-lead"><small>' + t('summary.rr_xp') + '</small><b></b><em hidden></em></p></div>'
      + '<div class="rr-cmp"><p class="rr-worn" data-hs-act="rare-hero" data-slot="' + o.slot + '"><span class="ik-sock is-eq"></span><span><small>' + t('summary.rr_worn') + '</small><b></b></span></p><p class="rr-verdict"><i aria-hidden="true"></i><b></b>' + pairBtn({ slot: o.slot, x: '' }, 'is-link') + '</p></div><dl></dl><p class="rr-more" hidden></p></section>'),
    patch: (li, o) => {
      cls(li, 'is-sel', on(o));
      prop(li.querySelector('.rr-res'), 'hidden', comparing); prop(li.querySelector('.rr-cmp'), 'hidden', !comparing);
      if (comparing) patchGear(li, ctx, o, p, verdicts.get(o.slot), room - tall); else patchResult(li, ctx, o, cards, !cur || newest);
    } });
  const longest = () => Math.max(0, ...[...facts.querySelectorAll('dl')].map((d) => d.children.length + (d.nextElementSibling.hidden ? 0 : 1)));
  if (!comparing || lowOf(ctx)) columns(most);
  else {
    /* the lines the World has room for, never one under the foot (owner 2026-12-25: a Trait's line was cut in two there): the rest is behind Compare */
    columns(st.lines || most);
    const line = facts.querySelector('dl > div'), left = line ? roomUnder(el) : null, fits = left === null ? most : Math.max(LINES[0], Math.min(most, longest() + tall + Math.floor(left / Math.max(1, line.offsetHeight))));
    if (fits !== (st.lines || most)) columns(st.lines = fits);
  }
  /* the presses under the sheet, for the hero lit on the stone */
  const show = (q, open, words) => { const b = el.querySelector(q); prop(b, 'hidden', !open); prop(b, 'disabled', st.pending); if (words !== undefined) text(b, words); return b; };
  const n = wait.filter((x) => x.rarity === st.kind).length, who = heroes.find(on), v = who && verdicts.get(who.slot), loose = inked && !p.plain && !p.worn && !p.escrow && !going, can = loose && !!v && v.key !== 'no';
  show('.rr-break', still);
  show('.rr-all-kind', still && stacks.length > 1 && n > 1, still ? t('summary.rp_all_kind', { rarity: standingWord({ rarity: st.kind }), count: whole(n) }) : '');
  show('.rr-all', still && wait.length > 1, t('summary.rp_all', { count: whole(wait.length) }));
  show('.is-next button', inked && wait.length > 0);
  /* the hunt's rule that holds Equip off, in Item Details' two words, and where it can be done (review 2026-12-23 H78: a sentence lay over the hero's
     name); it is lit only for the hero it is Recommended for, or a Trade-off while it is Recommended for nobody */
  const hold = can ? huntHold(v.row, p.base, p) : null, why = hold ? [hold.why, hold.town ? t('details.why_town') : ''].filter(Boolean).join(' · ') : '', wear = show('.rr-wear', can);
  if (can) twoLines(wear, t(askStands(st, roleKey(who, p)) ? 'controls.sure' : 'controls.equip'), nameOf(who), t('bag.piece_wear_on', { name: nameOf(who) }));
  cls(wear, 'is-primary', can && (leads(v, 'best') || (leads(v, 'side') && ![...verdicts.values()].some((x) => x.key === 'best'))));
  if (hold) prop(wear, 'disabled', true);
  attr(wear, 'title', why || null); attr(wear, 'data-off-why', why || null);
  /* Storage is in town, for a Rare too (1627): the press is off during a hunt and says so, as the Inventory's is */
  const shut = loose ? storeOffWhy(cs) : '', store = show('.rr-store', loose);
  twoLines(store, t(p && p.stored ? 'controls.withdraw' : 'controls.deposit'), '');
  if (shut) prop(store, 'disabled', true);
  attr(store, 'title', shut || null); attr(store, 'data-off-why', shut || null);
  patchSell(el.querySelector('.rr-sell'), st, cs, p, loose); patchSalvage(el.querySelector('.rr-salvage'), st, cs, p, loose);
  patchDetails(root, ctx, { cur, cards, heroes, hero: st.hero });
  patchSide(root, ctx, { cur, cards, heroes, account, kept: haul, told: sums, coming: newest && !end && comingHome(ctx, cur), side: sideOf(st, !!p), newest, first, end, way: on2.next || on2.party, step, town, sc, risk, recruiting: on2.party, st, stacks, found: foundIn(wait, now, rares, st.known), finds, sealed: sealed || busy, folded: st.fold && (!p || !!find), sec });
  /* the message line: the last press's answer, else why the chosen hero's Equip is off */
  text(el.querySelector('.rr-msg'), st.msg || (hold ? t('details.why_equip', { why: hold.town ? t('details.why_town') : hold.why }) : ''));
}

/* the piece on its way to this hero in a hunt (the server's `hunt_equip` section), or null */
const comingOf = (o, p) => huntEquipOf(o).find((x) => x.piece === p.id) || null;
const wearsIt = (o, p) => !!comingOf(o, p) || (!!p.worn && p.worn.slot === o.slot);
/* a hero out hunting off screen sends no Equipment: the verdict beside it already read its hunt's gear (../item-verdicts.js heroFacts), so its square reads the same piece ("Empty" over worn legs, played 2026-12-24) */
const wornInHunt = (v) => { const w = v && v.row && v.row.worn; return w ? w.piece || w.id : null; };
/* what a hero wears where the open Rare goes: the Rare itself, another piece, an item id, or null for an empty slot */
export const wornFor = (o, p, v) => { const slot = (v && v.row && v.row.slot) || slotOf(p); return wearsIt(o, p) ? p : wornPieceOf(o, slot) || (equipmentOf(o) || {})[slot] || wornInHunt(v) || null; };
const wornName = (worn) => (worn ? (typeof worn === 'string' ? itemName(worn) : pieceName(worn)) : t('summary.rr_empty'));
/* the lines a name takes past two in a hero's column, about 14 letters to a line: the party's changes give up as many, so a whole name makes no window taller */
const pastTwo = (name) => { let lines = 1, at = 0; for (const w of name.split(' ')) { const next = at ? at + 1 + w.length : w.length; if (at && next > NAME_CH) { lines += 1; at = w.length; } else at = next; } return Math.max(0, lines - 2); };
const lowOf = (ctx) => ctx.doc.defaultView.innerHeight < TALL_PX;
const SHORT_PX = 700, OPEN_SHORT_PX = { hunt: 930, town: 860, back: 800 };   // a small laptop with its browser's bars on (1366x641): the heroes stand as one short row, so what each wears and the verdict show without a scroll
/** Do the heroes stand small? `under`: an open Rare's comparison stands under them, in a 'hunt', whose bars take the room of its last Trait (played 2026-12-29:
    cut off at 1440x900), or in 'town', where 1366x768 cut the comparison off at the pieces' names (played 2026-12-30). 'back': a return's own lines, a Seal, the next ground or a climb's floor stand over them, and at 1366x768 they
    pushed each hero's damage and healing under the buttons (played in Portuguese and Polish 2026-12-30). */
export const heroesSmall = (high, under) => high < (OPEN_SHORT_PX[under] || SHORT_PX);
const onTwo = (b) => b.offsetHeight > 1.5 * (parseFloat(b.ownerDocument.defaultView.getComputedStyle(b).lineHeight) || Infinity);
/* a hero under the open Rare: `max` the lines it has for changes, what it wears there, what the swap comes to, and each change (numbers, Traits gained, Traits lost) */
function patchGear(li, ctx, o, p, v, max) {
  const row = v && v.row, coming = comingOf(o, p), left = coming ? coming.landsAtMs - (serverNowOf(o) ?? Date.now()) : 0, mine = wearsIt(o, p), worn = wornFor(o, p, v), sock = li.querySelector('.rr-worn .ik-sock');
  const key = worn ? (typeof worn === 'string' ? worn : worn.id) : '-';
  if (sock.getAttribute('data-ico') !== key) {
    attr(sock, 'data-ico', key); sock.innerHTML = worn ? itemIconHtml(ctx.glyphs, worn) : '';
    sock.className = 'ik-sock is-eq' + (!worn ? ' is-empty' : typeof worn === 'string' ? '' : ' r-' + gemOf(worn.rarity));
  }
  const name = wornName(worn);
  text(li.querySelector('.rr-worn b'), name);
  /* the two items side by side: the press, and the pointer over the worn one. A Trade-off is the press alone (owner 2026-12-25: "instead of Trade-off, hit "compare"") */
  const press = li.querySelector('.rr-verdict > button'), pair = !!row && !mine && row.verdict !== 'worn', over = pairAttrs({ slot: o.slot, eq: pair ? row.slot || '' : '', x: p.plain ? p.base : p.id });
  prop(press, 'hidden', !pair);
  for (const [k, value] of Object.entries(over)) { attr(press, k, value); attr(li.querySelector('.rr-worn'), k, pair ? value : null); }
  prop(li.querySelector('.rr-worn small'), 'hidden', !worn); text(li.querySelector('.rr-worn small'), t(coming ? 'summary.rr_coming' : 'summary.rr_worn'));
  cls(sock, 'is-coming', !!coming);
  const line = li.querySelector('.rr-verdict'), mark = v ? MARKS[v.key] : '';
  /* a piece put on in a hunt goes on at the next save: the hero it is for says so, and how long (review 2026-12-23 H20) */
  prop(line, 'hidden', !v || (mine && !(left > 0))); text(line.querySelector('b'), coming ? t('summary.rr_coming_in', { time: left < 60000 ? t('ironhud.secs', { n: Math.max(1, Math.ceil(left / 1000)) }) : shortTime(left) }) : v && row.verdict !== 'tradeoff' ? v.words : '');
  cls(line, 'is-bare', !coming && !!row && row.verdict === 'tradeoff');
  cls(line, 'is-long', pair && !coming && v.words.length > 8);   // four columns: a long word and Compare fill the line without its arrow
  attr(line, 'data-mark', coming ? 'soon' : mark || null); cls(line, 'is-gain', !coming && mark === 'up'); cls(line, 'is-loss', !coming && mark === 'down');
  const all = coming ? [] : swapFacts(o, p, row);
  /* a low window keeps to three where it can: the Item Level gives way first (four others sit closer: report.css, EI-23) */
  if (row && row.levels && all.length > (lowOf(ctx) ? Math.min(max, LINES[0] - 1) : max)) all.shift();
  const cut = all.length > max ? max - 1 : all.length;
  factRows(li.querySelector('dl'), ctx.doc, all.slice(0, cut));
  const more = li.querySelector('.rr-more');
  prop(more, 'hidden', cut === all.length); text(more, cut < all.length ? t('summary.rp_more', { count: all.length - cut }) : '');
  const rest = all.slice(cut);   // the ones it stands for: a line each, and what each Trait does
  attr(more, 'data-lines', rest.map((f) => f.label + '\t' + f.value).join('\n') || null); attr(more, 'data-traits', rest.map((f) => f.mark).filter(Boolean).join(' ') || null);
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
  const seen = !card || counted(card);   // a hero not counted yet reads "–", and has no part of the party's
  prop(lead, 'hidden', xp === null); text(lead.querySelector('b'), xp === null ? '' : seen ? whole(xp) : '–'); text(lead.querySelector('small'), t(k ? WORDS[k] : 'summary.rr_xp'));
  /* its part of the party's, where every hero's card says its own, all of one moment; a friend's heroes have none here (H129: 61% of the player's two was 32% of the four) */
  const all = k && cards.size > 1 && evenOf(cards) && allOwn(ctx, cards) && [...cards.values()].every(counted) ? [...cards.values()].map((c) => c[k]) : [], sum = all.every((n) => Number.isInteger(n)) ? all.reduce((a, b) => a + b, 0) : 0, share = lead.querySelector('em');
  prop(share, 'hidden', !(sum > 0)); text(share, sum > 0 ? t('summary.rp_share', { pct: Math.round(card[k] * 100 / sum) }) : '');
  attr(li.querySelector('.rr-res'), 'title', k && seen ? [['summary.rr_xp', card.xp], ['summary.rr_gold', netOf(card)], ...Object.entries(WORDS).map(([key, w]) => [w, card[key]])].filter(([, n]) => Number.isFinite(n))
    .map(([w, n]) => t(w) + '  ' + (w === 'summary.rr_gold' ? gold(n) : whole(n))).join('\n') : null);
  factRows(li.querySelector('dl'), ctx.doc, seen ? huntFacts(o, card, [...cards.values()]) : []);
  prop(li.querySelector('.rr-more'), 'hidden', true);
}

export const pairIn = actPair;

/** A press on the report; true when it was the stage's. `pressed`: where across the page it landed, for the stack under it; `sc` the card's scratch, whose line stands in the foot. */
export function actStage(ctx, el, action, target, repaint, pressed = null, sc = null) {
  if (action === 'pair') return true;   // (../pair-view.js took it)
  if (!action.startsWith('rare-')) return false;
  const st = stageOf(ctx), cs = ctx.character, slot = Number(target.getAttribute('data-slot')), foot = sc || st;   // Loot Kept's presses answer in the foot: "Deposited Wheat" lay over the skill gains (review 2026-12-23 T114)
  /* where the Seals start folded (stagePick), the lit Seal pressed again folds them back; any other pick is put away by its own press (./report-find.js) */
  const lit = st.fold && target.getAttribute('aria-pressed') === 'true';
  const moving = st.broke !== null, pick = (press) => { if (!moving && !st.pending) { press(); st.msg = ''; repaint(); } };
  if (action === 'rare-square') { const r = target.getAttribute('data-r'); if (!moving && !st.pending) { if (r) st.kind = r; pick(() => pickSeals(st, lit ? null : SEAL)); } return true; }
  if (actReportCache(ctx, st, action, target)) return true;
  if (action === 'rare-next') { pick(() => pickSeals(st, SEAL)); return true; }
  if (action === 'rare-show') { pick(() => pickPiece(st, target.getAttribute('data-piece'))); return true; }
  if (action === 'rare-hero') { st.hero = slot; repaint(); return true; }
  if (action === 'rare-tab') { st.tab = target.getAttribute('data-id') === 'res' ? 'res' : 'gear'; repaint(); return true; }
  if (action === 'rare-shut') { pick(() => { st.side = 'none'; st.loot = null; }); return true; }
  if (action === 'rare-loot') { pick(() => pickFind(st, target.getAttribute('data-it'))); return true; }
  if (actSide(ctx, foot, action, repaint) || actGear(ctx, action, foot, repaint)) return true;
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
    if (st.pick !== SEAL || st.side !== null || st.pending) return true;   // the sheet of another find is no seal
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
      st.opened = gone.concat(st.opened); st.pick = gone[0]; st.side = null; st.tab = 'gear';
      play(el, ctx, st, repaint);
      renewLog(ctx, repaint);   // whether it is the first ever found is the server's to say, and the count held may be older than this Rare
      return '';
    }, cs).then((r) => { if (!(r && r.ok)) { st.hold.clear(); repaint(); } });
    return true;
  }
  if (action === 'rare-store') {
    const p = pieceById(cs, st.pick);
    if (p && !p.worn && !p.escrow && !storeOffWhy(cs)) runIntent(st, repaint, () => storePieces(ctx.account, cs, [p], !p.stored), t(p.stored ? 'bag.store_taking' : 'bag.store_putting'),
      () => { const words = t(p.stored ? 'bag.store_took_rare' : 'bag.store_put_rare', { item: pieceName(p) }); if (foot === st) return words; foot.msg = words; return ''; }, cs);
    return true;
  }
  if (action === 'rare-sell' || action === 'rare-salvage') { (action === 'rare-sell' ? actSell : actSalvage)(st, foot, repaint, ctx, cs); return true; }
  if (action === 'rare-stow') {
    /* the picked find, out of each bag that holds it; the server refuses it during a hunt, and the press is off then */
    const it = st.loot, from = st.stow.slice();
    if (!it || !from.length || st.pending) return true;
    runIntent(foot, repaint, async () => { let r = { ok: false, error: 'bad_intent' }; for (const o of from) { r = /** @type {any} */ (await moveStorageMany(ctx.account, o, [it], 'deposit')); if (!r.ok) return r; } return r; },
      t('summary.depositing'), () => t('bag.store_put_rare', { item: itemName(it) }), cs);
    return true;
  }
  if (action === 'rare-don' || action === 'rare-don-all') {
    const all = action === 'rare-don-all', p = st.wear, left = all ? st.plans : () => (p ? [p] : []), first = left()[0];
    const given = (/** @type {any} */ g) => { st.given.set(g.item, [...(st.given.get(g.item) || []), g.hero.slot]); };
    /* worn, the next find that waits is picked (report-side.js lootPick) */
    if (first && !st.pending) runIntent(foot, repaint, async () => { st.looked = true; st.wornIn = st.card; const r = /** @type {any} */ (await wearAll(ctx, left, given, all ? st.rares : [])); if (r && r.ok) { st.loot = null; st.wornAt = Date.now(); setTimeout(repaint, STEADY_MS + 50); } return r; }, t('bag.equipping'), (r) => (r.full ? t('summary.don_full', { names: listWords(r.full) }) : ''), first.hero);
    return true;
  }
  if (action === 'rare-wear') {
    const o = heroesOf(ctx).find((x) => x.slot === st.hero), p = pieceById(cs, st.pick);
    const v = o && p ? verdictsOf(heroesOf(ctx), p).get(o.slot) : null;
    /* the item leaves the row, so the foot says where it went */
    const tell = (word) => { if (foot !== st) foot.msg = word + ': ' + pieceName(p) + ' (' + nameOf(o) + ')'; return ''; };
    if (!v || v.key === 'no' || p.worn || st.pending || huntHold(v.row, p.base, p)) return true;
    const arm = armAsk(v.row, itemOf(p.plain ? p.base : p));
    if (asksFirst(st, arm && { key: roleKey(o, p), words: nameOf(o) + ': ' + askWords(arm) })) { repaint(); return true; }
    runIntent(st, repaint, () => putOn(ctx.account, o, p, v.row.slot), t('bag.equipping'), () => tell(t(huntEquipOf(o).some((x) => x.piece === p.id) ? 'summary.rr_coming' : 'summary.rr_worn')), o);
    return true;
  }
  return false;
}
/* the stack nearest a press on the sheet */
const stackAt = (canvas, lay, x) => {
  const b = canvas.getBoundingClientRect(), at = (x - b.left) / (b.width || 1) * SHEET[0];
  return lay.length ? lay.slice().sort((p, q) => Math.abs(p.cx - at) - Math.abs(q.cx - at))[0].r : null;
};

/** The foot's own presses: Leave Hunt and Return to Town. True when it was one of them. Leave Hunt asks on the foot's own line, beside its Confirm (H136: the question stood 420 px above it). */
function actSide(ctx, sc, action, repaint) {
  if (action === 'rare-home') { ctx.wm.close('hunt-summary'); return true; }
  if (action !== 'rare-leave') return false;
  if (sc.pending || asksFirst(sc, { key: 'leave', words: t('early.wb_leave_ask') })) { repaint(); return true; }
  runIntent(sc, repaint, () => leaveNow(ctx), t('early.wb_leaving'), () => '', ctx.character);
  return true;
}
