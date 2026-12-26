// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/page-ground.js — A HUNTING GROUND'S PAGE (?ui=iron): the World Map round it, what it is and this hero's count of it;
// then its creatures in a row, what it drops and the Traits its Rare Seals carry.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { dec } from '../../../data/lang.js';
import { traitRule } from '../../../render/source-names.js';
import { hover, tipCard, tipLine, span, slotWord, oddsWords } from './bits.js';
import { freq } from './page-creature.js';
import { chart } from './journal.js';
import { groupBy } from './model.js';
import { pose } from './pictures.js';

const MAP = Object.freeze({ short: 216, tall: 320, least: 130 });
const seenOn = (rec, lib) => (hunt) => !rec.log || ((lib.grounds.get(hunt) || {}).creatures || []).some(rec.known);
/** The map with ground `hunt` ringed, or nothing where no map shows it. Places this hero has not hunted are in pencil. */
export const mapOf = (k, hunt, w, h, rec) => chart(k.doc, hunt, w, h, seenOn(rec, k.lib));

export function groundPage(k, L, R, o) {
  const { rec, short } = o, g = k.lib.grounds.get(o.id), all = g.creatures.map((id) => k.lib.creatures.get(id)), levels = all.map((c) => c.level), tall = short ? MAP.short : MAP.tall, map = mapOf(k, g.id, o.w, tall, rec);
  L.append(...k.title(g.name, g.region ? t('hunts.region_' + g.region) : '', t('book.recommended_n', { levels: span(g.band) })));
  if (map) L.append(map);
  if (g.theme) L.append(k.note(g.theme));
  L.append(k.head(t('book.overview')), g.rating && k.row(t('book.rating'), dec(g.rating)), k.row(t('book.damage_types'), k.elements(g.deals)), k.row(t('book.creature_levels'), span([Math.min(...levels), Math.max(...levels)])));
  if (rec.log) L.append(k.row(t('book.discovered'), whole(all.filter((c) => rec.known(c.id)).length) + '/' + whole(all.length)), k.row(t('book.kills'), whole(all.reduce((n, c) => n + rec.kills(c.id), 0))));
  L.append(k.toHunts(g.id, 'hh-tool bk-open'));
  /* a page a little too long gives up some of the map: its last line, the press, always shows whole */
  const over = L.scrollHeight - L.clientHeight, less = map && over > 0 ? mapOf(k, g.id, o.w, Math.max(MAP.least, (tall - over - 2) & ~1), rec) : null;
  if (less) map.replaceWith(less);
  R.append(k.head(t('book.creatures')), lineUp(k, all, rec, short, o.rw));
  let first = true;
  for (const [words, list, from] of [['book.rare_drops', g.drops.filter((d) => d.from), true], ['book.common_materials', g.drops.filter((d) => !d.from), false]]) {
    if (!list.length) continue;
    R.append(k.head(t(words), first && t('book.chance_per_kill')), k.el(list.length > 1 ? 'section' : 'div', 'bk-two', ...list.map((d) => k.loot(d.id, d.chance, { under: from ? d.from : null }))));
    first = false;
  }
  const here = k.lib.traits.filter((x) => x.home && x.home.hunt === g.id);
  if (!here.length) return;
  R.append(k.head(t('book.seal_traits'), g.seal ? t('book.seal_chance', { chance: oddsWords(g.seal) }) : null));
  R.append(k.el('div', 'bk-seal', ...[...groupBy(here, (x) => x.slot)].flatMap(([slot, list]) => [k.el('span', '', slotWord(slot)),
    k.el('div', '', ...list.flatMap((x, i) => { const b = k.link(x.name, 'traits', slot); b.setAttribute('data-hl', x.id); hover(b, () => tipCard(x.name, t('book.worn_trait', { slot: slotWord(slot) }), tipLine(traitRule(x.id, 1)))); return i ? [', ', b] : [b]; }))])));
}

const NAME_W = 84;
/* the creatures standing on one line, two screen px an art px where they fit */
function lineUp(k, all, rec, short, width) {
  const art = all.map((c) => pose(k.doc, c.id, 's', rec.known(c.id) ? 'color' : 'blot')), across = art.reduce((n, a) => n + (a ? a.width : 32) * 2 + 14, 0);
  const scale = all.length <= 3 || (!short && across < width) || across < width ? 2 : 1, row = k.el('div', 'bk-line');
  /* a page too narrow for them all side by side stands them in rows of even length, a name to each NAME_W */
  const most = Math.max(2, Math.floor(width / NAME_W)), each = all.length > most ? Math.ceil(all.length / Math.ceil(all.length / most)) : all.length;
  row.style.setProperty('--bk-each', (all.length > 6 && most > 4 ? 22 : Math.floor(100 / each) - 3) + '%');
  row.append(...all.map((c, i) => k.page(k.el('button', '', art[i] && k.picture(art[i], scale), k.el('i'), k.el('b', '', c.name), k.el('small', '', t('book.level_n', { level: whole(c.level) })), k.el('small', '', freq(c.homes[0].how))), 'bestiary', c.id)));
  return row;
}
