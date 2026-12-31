// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/compare.js — WHAT A PIECE IS TO EACH HERO OF THE PARTY (?ui=iron): the Equipment Comparison at the counter.
//
// One verdict a hero, and it is Item Details' own (../../item-verdicts.js; gear check G14: a shield for a wand's free hand was a Different Build here
// and Recommended there), under the counter's shorter names:
//   up      an Upgrade          best   the hero it is Recommended for, with the number that says so      side   a Trade-off      down   a Downgrade
//   role    a Different Build: another role, or no weapon in hand                no     over the hero's Level, or no weapon that uses it
//   worn    already on          same   no number moves
// The shelves' green arrow and Party Upgrades ask another question, what Equip Upgrades would put on by itself (wantsIt).
// Pure over the heroes' own sections; nothing is priced or sent here.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import '../../../data/text/late/details.js';
import { ITEMS } from '../../../data/items.js';
import { roleName } from '../../role-name.js';
import { EQUIP_SLOT_META } from '../../../data/gathering.js';
import { wornPieceOf } from '../../../session/piece-sections.js';
import { heroFacts, itemOf, rowsFor, verdictFor } from '../../item-verdicts.js';
import { pairBtn } from '../../pair-view.js';
import { changePct, groundHit } from '../../hit-swap.js';
import { HUNT_INDEX } from '../../../data/hunts.js';
import { bothWays, statName, statText } from '../../stat-names.js';
import { levelStep } from '../../iron-stats.js';
import { judgeFor } from '../../loot-for.js';
import { rowNeed } from '../../gear-gate.js';
import { pieceName, traitWords } from '../../piece-words.js';
import { traitAttr } from '../../trait-tip.js';
import { itemName } from '../../widgets/bits.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';

export const slotWord = (slot) => (EQUIP_SLOT_META[slot] && EQUIP_SLOT_META[slot].label) || slot || '';
const bare = (s) => String(s).replace(/\.$/, '');


/** Would Equip Upgrades put `id` on `cs` now, or on it wearing `equipment`? */
export const wantsIt = (cs, id, equipment) => { const j = ITEMS[id] && ITEMS[id].slot ? judgeFor(cs, id, equipment) : null; return !!j && j.verdict === 'upgrade'; };

const NAMED = Object.freeze({ best: 'best', upgrade: 'up', tradeoff: 'side', downgrade: 'down', build: 'role', cannot: 'no', worn: 'worn', same: 'same' });

/* one of item-verdicts.js' rows as the counter shows it: { cs, name, slot, worn, verdict, why, diffs: [{ text, up, traits }], say } */
function fitFrom(r, id) {
  const { cs } = r.hero, piece = wornPieceOf(cs, r.slot), verdict = r.copy && r.verdict === 'same' ? 'worn' : NAMED[r.verdict];
  const fit = { cs, item: id, name: r.hero.name, slot: r.slot, worn: r.worn ? (piece ? pieceName(piece) : itemName(r.worn.id)) : '', verdict, why: '', diffs: [], say: '' };
  if (verdict === 'no') fit.why = r.ammo ? t('details.no_weapon') : bare(rowNeed(cs, id) || '');
  else if (verdict === 'role' && r.role) fit.why = t('stall.why_role', { from: roleName(r.hero.role), to: roleName(r.role) });
  else if (r.off) fit.why = t('stall.why_drop', { item: itemName(r.off.id) });
  if (['no', 'role', 'worn'].includes(verdict)) return fit;
  const used = (list) => list.filter((x) => x.used), gains = used(r.gain), gain = gains.length, lost = used(r.lost), traits = traitWords({ traits: lost.filter((x) => !x.signature) });
  fit.diffs = r.changes.filter((c) => c.main).map((c) => ({ text: statName(c.key) + ' ' + statText(c.key, c.delta), up: c.delta > 0 }));
  /* on the first grounds a real weapon is most of a hero's damage: that number leads (src/data/amount.js firstArm) */
  const there = groundHit(r, itemOf(id));
  if (there) fit.diffs.unshift({ text: t('details.ground_damage', { ground: HUNT_INDEX[there.ground].name }) + ' ' + changePct(there.pm), up: there.pm > 0 });
  if (r.levels) fit.diffs.push({ text: t('item.item_level') + ' ' + levelStep(r.levels), up: r.levels > 0 });
  if (gain) fit.diffs.push({ text: t('details.gain_trait', { count: gain }), up: true, traits: gains });
  if (lost.length) fit.diffs.push({ text: t('stall.lost', { traits: [traits, lost.some((x) => x.signature) ? t('item.rarity_signature') : ''].filter(Boolean).join(' · ') }), up: false, traits: lost });
  if (r.freed) fit.diffs.push({ text: t('details.offhand_empty'), up: false });
  if (r.otherArm && r.verdict === 'tradeoff') fit.diffs.push({ text: t('details.why_weapon'), up: false });
  return fit;
}

/** One hero's reading of item `id` with no other hero beside it, or null while the server has not said who it is. Pure. */
export function fitOf(cs, id) { const hero = heroFacts(cs); return hero ? fitFrom(verdictFor(itemOf(id), hero), id) : null; }

/** Item `id` read for every hero, in the order given; the one it is Recommended for says which number put it first, when no other hero gains as much of it. Pure. */
export function fitsOf(heroes, id) {
  const rows = rowsFor(id, heroes), all = heroes.map((h) => rows.find((r) => r.hero.cs === h)).filter(Boolean);
  return all.map((r) => {
    const fit = fitFrom(r, id);
    if (fit.verdict === 'best') {
      const most = r.changes.find((c) => c.main && c.delta > 0 && all.every((o) => o === r || !o.changes.some((x) => x.key === c.key && x.delta >= c.delta)));
      fit.say = !fit.worn && all.every((o) => o === r || o.worn || o.verdict !== 'upgrade') ? t('stall.best_empty', { slot: slotWord(fit.slot) }) : most ? t('stall.best_gain', { stat: statName(most.key) }) : '';
    }
    return fit;
  });
}

/** Whose Inventory a purchase of `id` goes to unless the player says otherwise: the viewed hero while it has a use for it or nobody has, else
    the hero it helps most. A ring, necklace, earrings or cape always stays with the viewed hero: a perk against better numbers is the player's own choice, and a perk
    ring over a better plain one went to another hero's Inventory (a player's report, 2026-12-24), as did a copy of a ring it wears, for its other hand, and one kept for a later Level (2026-12-26). Pure. */
const WORN_ON = Object.freeze(['ring1', 'ring2', 'necklace', 'earrings', 'cape']);
export function buyerOf(fits, viewed) {
  const use = (f) => f.verdict === 'best' || f.verdict === 'up';
  const mine = fits.find((f) => f.cs === viewed);
  if (!mine || use(mine) || WORN_ON.includes(mine.slot)) return viewed;
  const best = fits.find((f) => f.verdict === 'best') || fits.find(use);
  return best ? best.cs : viewed;
}

const MARK = Object.freeze({ best: 'up', up: 'up', side: 'side', down: 'down', role: 'side', no: 'no', worn: 'side', same: 'no' });

/** The comparison's rows. `to`: the hero a purchase goes to (its row lit, each row a press that picks it), or null where nothing is bought. */
export function fitsHtml(fits, to) {
  return '<div class="sp-fits">' + fits.map((f) => {
    const tag = to ? 'button' : 'div';
    /* a Trade-off is the Compare press alone (owner 2026-12-25; ../../pair-view.js) */
    const word = f.verdict === 'side' ? '' : t('stall.verdict_' + f.verdict);
    return '<div class="sp-fit-row"><' + tag + (to ? ' type="button" data-hs-act="deliver" data-slot="' + f.cs.slot + '" aria-pressed="' + (f.cs === to) + '" aria-label="' + esc([t('stall.give_to', { name: f.name }), word].filter(Boolean).join(', ')) + '"' : '')
      + ' class="sp-fit"><b class="sp-fit-n">' + esc(f.name) + '</b>'
      + (f.verdict === 'worn' ? '' : '<i class="sp-fit-gap" aria-hidden="true">' + esc(t('details.pair_open')) + '</i>')   // the room Compare lies in: no button stands in a button
      + (word ? '<span class="sp-v is-' + MARK[f.verdict] + (f.verdict === 'best' ? ' is-best' : '') + '"><i></i>' + esc(word) + '</span>' : '')
      + ' <span class="sp-fit-w">' + esc(f.why || f.worn || t('stall.empty_slot')) + '</span>'
      + (f.diffs.length ? '<span class="sp-fit-d">' + bothWays(f.diffs, 4, (d) => d.up).map((d) => '<span class="' + (d.up ? 'is-gain' : 'is-loss') + '"' + traitAttr(d.traits) + '>' + esc(d.text) + '</span>').join('') + '</span>' : '')
      + (f.say ? '<span class="sp-fit-s">' + esc(f.say) + '</span>' : '') + '</' + tag + '>' + (f.verdict === 'worn' ? '' : pairBtn({ slot: f.cs.slot, eq: f.slot, x: f.item }, 'is-link')) + '</div>';
  }).join('') + '</div>';
}
