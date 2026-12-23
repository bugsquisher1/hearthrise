// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/page-item.js — ONE ITEM, AND EVERY CREATURE THAT DROPS IT (?ui=iron): what it is for and the grounds to look on at
// the left; each creature with its chance and its ground at the right, by chance or by Level.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import { t } from '../../../render/player-text.js';
import { whole, gold } from '../../../render/format.js';
import { attr } from '../../../render/paint.js';
import { isRemains, namedFuelOf } from '../../bag-model.js';
import { cacheGroundOf } from '../../../data/ground-caches.js';
import { flavourOf, usePlaces } from '../../item-lore.js';
import { huntName } from '../../../session/party-sections.js';
import { slotWord, oddsWords, useLine, span } from './bits.js';
import { headOf } from './pictures.js';

const SORTS = Object.freeze(['chance', 'level']);
const COLUMNS_FROM = 9;   // this many creatures or more stand in two columns

/* what it does, a line a use: the same places an item's own tip names */
function uses(it) {
  const jobs = usePlaces(it.id).filter((p) => p.place && ['job', 'house', 'temper'].includes(p.place.kind)).map((p) => p.words);
  const out = [];
  if (cacheGroundOf(it.id)) out.push(t('book.does_cache'));
  if (isRemains(it.id)) out.push(t('book.does_fuel'));
  if (namedFuelOf(it.id)) out.push(t('book.does_rare_fuel'));
  if (jobs.length) out.push(...jobs);
  return out.length || it.slot ? out : [useLine(it.id)];
}

export function itemPage(k, L, R, o) {
  const { creatures, grounds, items, sources } = k.lib, it = items.get(o.id), sort = o.sort === 'level' ? 'level' : 'chance';
  const from = [...sources.get(o.id)], big = k.plate(o.id);
  if (sort === 'level') from.sort((a, b) => creatures.get(a.creature).level - creatures.get(b.creature).level);
  for (const a of ['data-hs-act', 'data-sec', 'data-pick']) attr(big, a, null);
  big.classList.add('is-big');
  const flavor = flavourOf(o.id);
  L.append(...k.title(it.name, it.slot ? slotWord(it.slot) : t('book.item'), it.slot && it.level ? t('book.required_level', { level: whole(it.level) }) : ''),
    k.el('div', 'bk-item', big, k.el('div', '', ...uses(it).map((w) => k.el('p', '', w)), it.value > 0 && k.row(t('book.sells'), gold(it.value)))));
  if (flavor) L.append(k.note(/[.!?]$/.test(flavor) ? flavor : flavor + '.'));
  const where = [...new Set(from.map((s) => creatures.get(s.creature).homes[0].hunt))].map((h) => grounds.get(h)).filter(Boolean).sort((a, b) => a.band[0] - b.band[0]);
  L.append(k.head(t('book.sec_grounds'), t('book.grounds_n', { count: where.length })), ...where.map((g) => k.ground(g.id, t('book.levels_n', { levels: span(g.band) }))));
  const order = k.el('small', 'bk-sort', ...SORTS.map((s) => { const b = k.act(k.el('button', 'bk-link', t('book.sort_' + s)), 'bk-sort', { by: s }); attr(b, 'aria-pressed', String(s === sort)); return b; }));
  R.append(k.head(t('book.dropped_by'), order), k.note(t('book.dropped_n', { count: from.length })),
    k.el('div', from.length >= COLUMNS_FROM ? 'bk-two' : '', ...from.map(({ creature, chance }) => {
      const c = creatures.get(creature), hunt = c.homes[0].hunt, level = t('book.level_n', { level: whole(c.level) });
      return k.el('div', 'bk-source', k.page(k.el('button', '', headOf(k.doc, creature, o.rec.known(creature) ? 'color' : 'blot')), 'bestiary', creature),
        k.el('div', '', k.link(c.name, 'bestiary', creature), k.el('small', '', (c.boss ? t('book.boss') + ', ' : '') + level + ' ', k.link(huntName(hunt), 'grounds', hunt))), k.el('b', '', oddsWords(chance)));
    })));
}
