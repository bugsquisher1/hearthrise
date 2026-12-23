// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/bits.js — THE PIECES EVERY PAGE OF THE BOOK IS SET FROM (?ui=iron): headings, label and value rows, inked item plates,
// loot rows, links. A press names a page (data-hs-act="bk-go", read by ./book.js); a link out of the Book is the shell's own (goto.js).
//
// ink(doc) makes them for one document: `el(tag, class, ...kids)` where a string is always text, never markup.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import { attr } from '../../../render/paint.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { isRemains, namedFuelOf, houseSpends, carrySpends, temperSpends } from '../../bag-model.js';
import { cacheGroundOf } from '../../../data/ground-caches.js';
import { MASTERY } from '../../../data/mastery.js';
import { ITEMS } from '../../../data/items.js';
import { PIXEL_DIR } from '../../../data/item-art.js';
import { elementName, skillName } from '../../widgets/bits.js';
import { huntName } from '../../../session/party-sections.js';
import { usePlaces } from '../../item-lore.js';
import { gotoKey, targetOf } from '../../goto.js';
import { hover, tipCard, tipRow, tipLine } from '../depth-bits.js';
import { showTip, hideTip } from '../item-tip.js';
import { oddsWords } from '../hunt-loot.js';
import { copyOf, show } from './inks.js';
import { sign } from './marks.js';
import { library } from './model.js';

export { hover, tipCard, tipRow, tipLine, oddsWords };
export const rankName = (i) => t('book.rank_' + MASTERY[i].id);
export const slotWord = (slot) => t('book.slot_' + slot);
export const span = ([a, b]) => (a === b ? whole(a) : whole(a) + '–' + whole(b));

/** What an item is, in one short line: the kind of material, then fuel or food, or its price when a sale is all it is for. */
export function useLine(id) {
  if (cacheGroundOf(id)) return t('book.use_cache');
  const it = ITEMS[id] || {}, jobs = usePlaces(id).filter((p) => p.place && p.place.kind === 'job'), trades = jobs.filter((p) => /** @type {any} */ (p.place).trade), uses = [], also = [];
  if (trades.length) uses.push(trades.length > 1 ? t('book.use_crafting') : t('book.use_trade', { trade: skillName(/** @type {any} */ (trades[0].place).trade) }));
  if (jobs.length > trades.length) uses.push(t('book.use_bench'));   // the Workstations' row names no trade
  if (houseSpends(id)) uses.push(t('book.use_house'));
  if (temperSpends(id)) uses.push(t('book.use_temper'));
  if (carrySpends(id)) uses.push(t('book.use_carry'));
  if (isRemains(id)) also.push(t('book.use_fuel'));
  if (namedFuelOf(id)) also.push(t('book.use_rare_fuel'));
  if (it.heals) also.push(t('book.use_food'));
  if (uses.length > 2 || (uses.length > 1 && also.length)) also.push(t('book.use_crafting'));
  else also.push(...uses);
  return also.length ? also.join(', ') : t('book.sells_for', { gold: gold(it.v || 0) });
}

export function ink(doc) {
  const el = (tag, cls = '', ...kids) => {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (tag === 'button') { e.type = 'button'; if (!/\bhh-tool\b/.test(cls)) e.classList.add('bk-press'); }   // a press on paper; a tool keeps the skin's own look
    e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
    return e;
  };
  const act = (e, name, data = {}) => { attr(e, 'data-hs-act', name); for (const [k, v] of Object.entries(data)) attr(e, 'data-' + k, v); return e; };
  /* a press that turns to page `id` of section `sec` */
  const page = (e, sec, id) => act(e, 'bk-go', { sec, pick: id });
  const link = (words, sec, id) => page(el('button', 'bk-link', words), sec, id);
  const head = (words, note) => el('h4', 'bk-h', el('span', '', words), note && (typeof note === 'string' ? el('small', '', note) : note));
  const row = (label, value, mark) => el('div', 'bk-row', mark && copyOf(doc, sign(doc, mark)), typeof label === 'string' ? el('span', '', label) : label, el('i'), el('b', '', value));
  const note = (words, cls = '') => el('p', 'bk-note ' + cls, words);
  const title = (name, left, right) => [el('h3', 'bk-title', name), el('div', 'bk-sub', el('span', '', left || ''), el('span', '', right || ''))];
  /* the Hunts window, open on this ground (goto.js) */
  const toHunts = (hunt, cls = 'bk-link') => { const b = el('button', cls, t('book.view_hunts')); attr(b, 'data-hs-goto', gotoKey(targetOf({ kind: 'hunt', hunt }))); return b; };
  /* a ground by its name, and its recommended Levels under it */
  const ground = (hunt, value) => { const r = row(link(huntName(hunt), 'grounds', hunt), value); r.classList.add('is-ground'); return r; };

  const icon = (id) => { const i = el('img'); attr(i, 'src', PIXEL_DIR + id + '.png'); attr(i, 'alt', ''); return i; };
  /* an item on paper sits in an inked plate; a press opens its page, a hover its card, with this creature's chance on it */
  const plate = (id, chance = null) => {
    const it = library().items.get(id), has = library().sources.has(id), p = el(has ? 'button' : 'span', 'bk-plate' + (it.rarity ? ' is-gem r-' + it.rarity : ''));
    p.append(icon(id));
    if (has) page(p, 'items', id);
    attr(p, 'aria-label', it.name);
    const rows = chance === null ? [] : [[t('book.drop_chance'), oddsWords(chance)]];
    const on = () => showTip(doc, p, id, { rows });
    p.addEventListener('mouseenter', on); p.addEventListener('focus', on);
    p.addEventListener('mouseleave', () => hideTip(doc)); p.addEventListener('blur', () => hideTip(doc));
    return p;
  };
  const kindLine = (it) => (it.signature ? t('book.signature_slot', { slot: slotWord(it.slot) }) : it.slot ? (it.level > 1 ? t('book.worn_level', { slot: slotWord(it.slot), level: whole(it.level) }) : slotWord(it.slot)) : useLine(it.id));
  const named = (id) => (library().sources.has(id) ? link(library().items.get(id).name, 'items', id) : el('b', '', library().items.get(id).name));
  const loot = (id, chance, /** @type {{ under?: string | null, found?: { on: boolean, words: string } | null }} */ o = {}) => { const it = library().items.get(id);
    return el('div', 'bk-loot', plate(id, chance), el('div', '', named(id), el('small', '', o.under || kindLine(it))), el('div', 'bk-odds', oddsWords(chance), o.found && el('small', o.found.on ? 'is-on' : '', o.found.words))); };
  /* many pieces at one chance stand on one shelf, the chance written once */
  const shelf = (drops) => {
    const by = new Map();
    for (const d of drops) { const k = oddsWords(d.chance); by.set(k, [...(by.get(k) || []), d]); }
    return [...by].map(([odds, list]) => el('div', 'bk-shelf', el('div', '', ...list.map((d) => plate(d.id, d.chance))), el('div', 'bk-odds', odds, list.length > 1 && el('small', '', t('book.each')))));
  };
  const picture = (cv, scale = 2) => show(copyOf(doc, cv), scale);
  const elements = (ids) => ids.map(elementName).join(', ');
  return { doc, el, act, page, link, icon, lib: library(), head, row, note, title, toHunts, ground, plate, loot, shelf, picture, elements };
}
