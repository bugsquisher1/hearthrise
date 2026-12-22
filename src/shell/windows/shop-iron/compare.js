// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/compare.js — WHAT A PIECE IS TO EACH HERO OF THE PARTY (?ui=iron): the Equipment Comparison at the counter.
//
// One verdict a hero, each from the rule the game already keeps:
//   up      Equip Upgrades would put it on (../../loot-for.js judgeFor)          best   the one hero it helps most, with the number that says so
//   side    better at one number and worse at another                            down   worse than the worn piece
//   role    it changes how the hero fights (bag-model.js roleOfSet), or takes the other hand's piece off
//   no      over the hero's Level (gear-gate.js rowNeed)                         worn   already on          same   no number moves
// Pure over the heroes' own sections; nothing is priced or sent here.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import { ITEMS } from '../../../data/items.js';
import { HUNT_ROLES } from '../../../data/hunt-roles.js';
import { EQUIP_SLOT_META } from '../../../data/gathering.js';
import { equipmentOf, nameOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { wornPieceOf } from '../../../session/piece-sections.js';
import { compare, equipOps, equipSlotFor, handsDropped, roleOfSet } from '../../bag-model.js';
import { gainsOf } from '../../upgrade-plan.js';
import { judgeFor } from '../../loot-for.js';
import { rowNeed } from '../../gear-gate.js';
import { pieceName, traitWords } from '../../piece-words.js';
import { itemName } from '../../widgets/bits.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';

const roleWord = (r) => (HUNT_ROLES[r] ? HUNT_ROLES[r].label : '');
export const slotWord = (slot) => (EQUIP_SLOT_META[slot] && EQUIP_SLOT_META[slot].label) || slot || '';
const bare = (s) => String(s).replace(/\.$/, '');

/* how weapon `id` is held against the worn one: another grip first, since it frees or fills the other hand */
const gripWord = (id, worn) => (!!ITEMS[id].twoHanded !== !!ITEMS[worn].twoHanded ? t(ITEMS[id].twoHanded ? 'stall.why_two' : 'stall.why_one') : t('stall.why_kind'));

/** Would Equip Upgrades put `id` on `cs` now? */
export const wantsIt = (cs, id) => { const j = ITEMS[id] && ITEMS[id].slot ? judgeFor(cs, id) : null; return !!j && j.verdict === 'upgrade'; };

/* how much an upgrade adds to what the hero hits with and holds against: only ever compared with another hero's */
const gainSize = (j) => ['acc', 'dmg', 'def'].reduce((n, k) => n + Math.max(0, (j.after[k] || 0) - (j.before[k] || 0)), 0);

/* the numbers of the ways this hero does not fight: an all-round ring's six gains read as the two that hero uses */
const OF_STYLE = Object.freeze({ melee: ['atkB', 'strB'], ranged: ['rangeAtkB', 'rangeStrB'], magic: ['magicAtkB', 'magicStrB'] });
const unused = (style) => (OF_STYLE[style] ? Object.keys(OF_STYLE).filter((s) => s !== style).flatMap((s) => OF_STYLE[s]) : []);

/** One hero's reading of item `id`: { cs, name, slot, worn, verdict, why, diffs: [{ text, up }], judged }. Pure. */
export function fitOf(cs, id) {
  const eq = equipmentOf(cs) || {}, lv = levelOf(cs), judged = judgeFor(cs, id);
  const on = Object.keys(eq).find((k) => eq[k] === id);
  const slot = (judged && judged.slot) || on || equipSlotFor(id, eq), wornId = (slot && eq[slot]) || null, piece = wornPieceOf(cs, slot);
  const base = { cs, name: nameOf(cs) || '', slot, worn: wornId ? (piece ? pieceName(piece) : itemName(wornId)) : '', why: '', diffs: [], judged, say: '' };
  const other = unused(judged && judged.after ? judged.after.style : '');
  /** @type {{ text: string, up: boolean }[]} */
  const diffs = compare(id, wornId, { level: lv ? lv.level : null, equipment: eq }).filter((d) => !other.includes(d.key)).map((d) => ({ text: d.label + ' ' + d.text, up: d.delta > 0 }));
  const lost = piece ? traitWords(piece) : '';
  if (lost) diffs.push({ text: t('stall.lost', { traits: lost }), up: false });
  if (judged && judged.verdict === 'upgrade') return Object.assign(base, { verdict: 'up', diffs });
  if (on) return Object.assign(base, { verdict: 'worn' });
  const need = rowNeed(cs, id);
  if (need) return Object.assign(base, { verdict: 'no', why: bare(need) });
  const ops = slot ? equipOps(slot, id, eq) : {}, off = handsDropped(slot, ops, eq);
  const from = roleOfSet(eq), to = roleOfSet(Object.assign({}, eq, ops));
  if (from && to && from !== to) return Object.assign(base, { verdict: 'role', why: t('stall.why_role', { from: roleWord(from), to: roleWord(to) }) });
  if (off) return Object.assign(base, { verdict: 'role', why: t('stall.why_drop', { item: itemName(off) }) });
  if (!diffs.length) return Object.assign(base, { verdict: 'same' });
  /* better at every number and still no upgrade: it plays another way (upgrade-pick.js: another family, another grip, another weight), so that is said, never a trade */
  if (diffs.every((d) => d.up)) return Object.assign(base, { verdict: 'role', diffs, why: slot === 'weapon' && wornId ? gripWord(id, wornId) : '' });
  return Object.assign(base, { verdict: diffs.some((d) => d.up) ? 'side' : 'down', diffs });
}

/** Item `id` read for every hero, the one it helps most marked `best` with why: only a gain clearly over every other hero's is one. Pure. */
export function fitsOf(heroes, id) {
  const all = heroes.map((h) => fitOf(h, id));
  const ups = all.filter((f) => f.verdict === 'up' && f.judged.before && f.judged.after).sort((a, b) => gainSize(b.judged) - gainSize(a.judged));
  const [first, next] = ups;
  if (first && next && gainSize(first.judged) > gainSize(next.judged)) {
    first.verdict = 'best';
    const lead = gainsOf(first.judged.before, first.judged.after)[0];
    first.say = !first.worn && ups.slice(1).every((f) => f.worn) ? t('stall.best_empty', { slot: slotWord(first.slot) }) : lead ? t('stall.best_gain', { stat: lead.label }) : '';
  }
  return all;
}

/** Whose Inventory a purchase of `id` goes to unless the player says otherwise: the viewed hero while it has a use for it or nobody has, else
    the hero it helps most. Pure. */
export function buyerOf(fits, viewed) {
  const use = (f) => f.verdict === 'best' || f.verdict === 'up';
  const mine = fits.find((f) => f.cs === viewed);
  if (!mine || use(mine)) return viewed;
  const best = fits.find((f) => f.verdict === 'best') || fits.find(use);
  return best ? best.cs : viewed;
}

const MARK = Object.freeze({ best: 'up', up: 'up', side: 'side', down: 'down', role: 'side', no: 'no', worn: 'side', same: 'no' });

/** The comparison's rows. `to`: the hero a purchase goes to (its row lit, each row a press that picks it), or null where nothing is bought. */
export function fitsHtml(fits, to) {
  return '<div class="sp-fits">' + fits.map((f) => {
    const tag = to ? 'button' : 'div';
    return '<' + tag + (to ? ' type="button" data-hs-act="deliver" data-slot="' + f.cs.slot + '" aria-pressed="' + (f.cs === to) + '" aria-label="' + esc(t('stall.give_to', { name: f.name }) + ', ' + t('stall.verdict_' + f.verdict)) + '"' : '')
      + ' class="sp-fit"><b class="sp-fit-n">' + esc(f.name) + '</b><span class="sp-fit-w">' + esc(f.why || f.worn || t('stall.empty_slot')) + '</span>'
      + '<span class="sp-v is-' + MARK[f.verdict] + (f.verdict === 'best' ? ' is-best' : '') + '"><i></i>' + esc(t('stall.verdict_' + f.verdict)) + '</span>'
      + (f.diffs.length ? '<span class="sp-fit-d">' + f.diffs.slice(0, 4).map((d) => '<span class="' + (d.up ? 'is-gain' : 'is-loss') + '">' + esc(d.text) + '</span>').join('') + '</span>' : '')
      + (f.say ? '<span class="sp-fit-s">' + esc(f.say) + '</span>' : '') + '</' + tag + '>';
  }).join('') + '</div>';
}
