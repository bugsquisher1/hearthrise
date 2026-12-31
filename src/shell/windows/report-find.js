// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-find.js — ONE SELECTION OVER THE HUNT REPORT (?ui=iron; owner 2026-12-23, a Rare just equipped: "i am trying to click other
// items and it's stuck on the apprentice robe top"). Seals and Loot Kept each kept their own pick, and a Rare's always held the sheet.
//
//   The square pressed last holds the sheet and the heroes' columns, whichever row it stands in; pressed again it is put away, and the stage is the
//   hunt's again. `st.side`: 'loot' once the player pressed a find under Loot Kept, 'none' once they put their pick away, null while the stage's own
//   pick (./report-stage.js stagePick) leads. A find the report picked for the player (Loot Kept's first) never takes the stage from the way on.
//
//   findOf(row)                  a find of Loot Kept as the sheet reads a piece: { id, base, plain: true, … }
//   sideOf(st, piece)            which row's pick is ringed: 'seal', 'loot' or 'none'
//   pickFind(st, item) · pickPiece(st, id) · pickSeals(st, seal)   the presses; the first two true when the pick was put away
//   findFacts(p)                 its kind, what it does, and the sheet's rows
//   placeFacts(p, fact)          the rows that say where a Rare or Signature comes from
// Display only.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/details.js';
import { ITEMS } from '../../data/items.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { huntName } from '../../session/party-sections.js';
import { flavourOf } from '../item-lore.js';
import { signaturesOn } from '../loot-odds.js';
import { pieceLevel, traitRules } from '../piece-words.js';
import { effectsOf, isWorn, skillWord, typeWords } from './inventory/item-facts.js';

/** @returns {any} */
export const findOf = (row) => ({ id: 'loot:' + row.it, base: row.it, plain: true, gear: isWorn(row.it), n: row.n, rarity: null, traits: [], signature: null, il: 0, worn: null, escrow: null, stored: false, ground: null, foundBy: null });

/** `piece`: whether a Rare or a Seal holds the sheet. Pure. */
export const sideOf = (st, piece) => (st.side === 'loot' || st.side === 'none' ? st.side : piece ? 'seal' : 'loot');

/** A press on a find. Pure but for `st`. */
export function pickFind(st, item) {
  const again = st.side === 'loot' && st.loot === item;
  st.side = again ? 'none' : 'loot';
  st.loot = item; st.lootLed = null;
  return again;
}
/** A press on a Rare's square. Pure but for `st`. */
export function pickPiece(st, id) {
  const again = st.side === null && st.pick === id;
  st.side = again ? 'none' : null;
  st.pick = id;
  return again;
}
/** A press on the Seals, whose sheet is the one that breaks: never put away. `seal`: the stage's word for them. */
export function pickSeals(st, seal) { st.side = null; st.pick = seal; }

/** { kind, rules: [{ head, text }], rows: [[label, value]] }: a plain piece's own Traits, else what a stack is and does. */
export function findFacts(p) {
  const it = ITEMS[p.base] || {}, own = traitRules(p.base), words = p.gear ? '' : flavourOf(p.base).replace(/([^.!?])$/, '$1.');   // the lore rows end without a stop (item-tip.js adds it too)
  const il = p.gear ? pieceLevel(p) : null, need = p.gear && it.reqLv > 1 ? (!it.reqSkill || it.reqSkill === 'level' ? t('details.need_level') : t('details.need_skill', { skill: skillWord(it.reqSkill) })) : '';
  return { kind: typeWords(p.base, null), rules: own.length || !words ? own : [{ head: '', text: words }],
    rows: [...(p.gear ? [] : effectsOf(p.base)), ...(il ? [[t('item.item_level'), whole(il)]] : []), ...(need ? [[need, whole(it.reqLv)]] : []), ...(p.n > 1 ? [[t('details.quantity'), whole(p.n)]] : [])] };
}

/* WHAT A SIGNATURE DROPS FROM AND HOW OFTEN, as the Loot tab says it, so the player knows how rare the find is and where the next one is; any other piece, its ground */
export function placeFacts(p, fact) {
  const x = p.signature && p.ground ? signaturesOn(p.ground).find((s) => s.id === p.signature) : null;
  return x ? [fact(t('summary.rr_from'), x.monster), fact(t('summary.rr_odds'), t('hunts.odds_in', { n: whole(Math.round(1 / x.chance)) }))] : p.ground ? [fact(t('summary.rr_ground'), huntName(p.ground))] : [];
}
