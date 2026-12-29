// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/page-collection.js — THE COLLECTION'S PAGES (?ui=iron): everything one ground has to find, what was found and what was
// not, or every ground's together with the newest finds and a case of every Signature and Rare Drop. The rows are ./collection.js.
// A find not made yet stands as a dark shape with its name and its odds: what is still out there is the point of the page.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import { t } from '../../../render/player-text.js';
import { whole, localDay } from '../../../render/format.js';
import { attr } from '../../../render/paint.js';
import { traitRule } from '../../../render/source-names.js';
import { hover, tipCard, tipLine, tipRow, span, slotWord } from './bits.js';
import { stamp } from './marks.js';
import { groupBy } from './model.js';
import { ALL_FINDS, CHEST, shelves, countOf, countAll, foundOf, newestOf } from './collection.js';

const NEWEST = Object.freeze({ short: 8, tall: 12 });
/** "3/12", or the whole alone until the server has said what was found. @param {any[]} counts */
export const share = ([n, of]) => (n === null ? whole(of) : whole(n) + '/' + whole(of));
const isWhole = ([n, of]) => n !== null && of > 0 && n >= of;
const times = (n) => (n > 1 ? t('book.times_n', { n: whole(n) }) : '');
const factsOf = (f) => (f ? tipRow(t('book.times_found'), whole(f.n)) + tipRow(t('book.first_found'), localDay(f.at)) + (f.level ? tipRow(t('book.level'), whole(f.level)) : '') : tipLine(t('book.not_found')));

export function collectionPage(k, L, R, o) { (o.id === ALL_FINDS ? allFinds : oneShelf)(k, L, R, o); }

const totals = (k, c) => [['trait', c.traits], ['signatures', c.signs], ['rare_drops', c.rares]].filter(([, x]) => x[1] > 0).map(([word, x]) => k.row(t(word === 'trait' ? 'book.sec_traits' : 'book.' + word), share(x)));
const headed = (word, x) => t(word) + ' ' + share(x);
/* one of a kind on its plate, dark until it was found */
const dark = (row, found) => { row.classList.toggle('is-unfound', !found); return row; };

function oneShelf(k, L, R, o) {
  const { rec } = o, s = shelves().get(o.id), g = k.lib.grounds.get(o.id), c = countOf(s, rec);
  const says = (on, n) => (rec.finds ? { on, words: on ? (n > 1 ? times(n) : t('book.found')) : t('book.not_found') } : null);
  L.append(...k.title(s.name, t('book.found_n', { n: share(c.all) }), g ? t('book.recommended_n', { levels: span(g.band) }) : ''));
  if (s.signs.length) L.append(k.head(headed('book.signatures', c.signs), t(o.id === CHEST ? 'book.chance_per_key' : 'book.chance_per_kill')), ...s.signs.map((d) => { const f = foundOf(rec, 'signature', d.id); return dark(k.loot(d.id, d.chance, { found: says(!!f, f ? f.n : 0) }), !rec.finds || !!f); }));
  if (s.rares.length) L.append(k.head(headed('book.rare_drops', c.rares), !s.signs.length && t('book.chance_per_kill')), ...s.rares.map((d) => { const on = rec.obtained(d.id) === true; return dark(k.loot(d.id, d.chance, { under: d.from, found: says(on, 1) }), !rec.finds || on); }));
  if (g) L.append(k.toHunts(g.id, 'hh-tool bk-open'));
  if (s.traits.length) {
    R.append(k.head(t('book.seal_traits'), share(c.traits)));
    for (const [slot, list] of groupBy(s.traits, (x) => x.slot)) R.append(k.el('div', 'bk-find-slot', slotWord(slot)), ...list.map((x) => traitRow(k, x, rec)));
  }
  if (isWhole(c.all)) R.append(k.el('div', 'bk-whole', k.picture(stamp(k.doc, t('book.complete'), t('book.sec_collection')))));
}

function traitRow(k, x, rec) {
  const f = foundOf(rec, 'trait', x.id), link = k.link(x.name, 'traits', x.slot);
  attr(link, 'data-hl', x.id);
  const row = k.el('div', 'bk-find' + (f ? ' is-on' : ''), rec.finds && k.el('i'), k.el('div', '', link, k.el('p', '', traitRule(x.id, 1))), k.el('b', '', f ? times(f.n) : ''));
  if (rec.finds) hover(row, () => tipCard(x.name, t('book.worn_trait', { slot: slotWord(x.slot) }), factsOf(f)));
  return row;
}

function allFinds(k, L, R, o) {
  const { rec } = o, c = countAll(rec), list = newestOf(rec, o.short ? NEWEST.short : NEWEST.tall), all = [...shelves().values()];
  L.append(...k.title(t('book.sec_collection'), t('book.found_n', { n: share(c.all) }), ''), ...totals(k, c));
  L.append(k.head(t('book.newest_finds')));
  if (!list.length) L.append(k.note(t('book.none')));
  for (const f of list) L.append(k.el('div', 'bk-newest', k.el('div', '', k.link(f.name, 'collection', f.shelf), k.el('small', '', t(f.kind === 'trait' ? 'book.trait_at' : 'book.signature_at', { place: shelves().get(f.shelf).name }))), k.el('small', '', localDay(f.at))));
  const wall = (words, kind, has) => R.append(k.head(t(words), share(c[kind])), k.el('div', 'bk-case', ...all.flatMap((s) => s[kind].map((d) => caseOf(k, s, d, !rec.finds || has(d.id), kind === 'signs' ? foundOf(rec, 'signature', d.id) : null, rec)))));
  wall('book.signatures', 'signs', (id) => !!foundOf(rec, 'signature', id));
  wall('book.rare_drops', 'rares', (id) => rec.obtained(id) === true);
}

/* one thing in the case: a press turns to its ground's own page */
function caseOf(k, s, d, on, f, rec) {
  const b = k.page(k.el('button', 'bk-plate' + (on ? '' : ' is-unfound'), k.icon(d.id)), 'collection', s.id), name = k.lib.items.get(d.id).name;
  attr(b, 'aria-label', name);
  hover(b, () => tipCard(name, s.name, f ? factsOf(f) : rec.finds ? tipLine(t(on ? 'book.found' : 'book.not_found')) : ''));
  return b;
}
