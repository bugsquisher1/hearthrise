// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/contents.js — THE INDEX DOWN THE BOOK'S MARGIN, AND ITS SEARCH (?ui=iron).
//
//   contents(k, box, o)   the open section's pages, or what the search finds in every section. o: { sec, id, q, rec, shut }
//   PAGE_NAME             a page's name in each section
// A creature this hero has never killed shows as a silhouette with no count; with no kill log every one shows plainly.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import '../../../data/text/late/depth.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { attr } from '../../../render/paint.js';
import { MASTERY } from '../../../data/mastery.js';
import { ITEMS } from '../../../data/items.js';
import { traitRule } from '../../../render/source-names.js';
import { slotWord, span, oddsWords } from './bits.js';
import { LISTS, HOW_TO, DEPTH_PAGES, TARGETS, isGuidePage, library, groupBy, wordOf, tipOf } from './model.js';
import { headOf, itemPicture } from './pictures.js';
import { formulaName } from './page-formula.js';
import { armsOf, skillWord, howWord } from './page-reading.js';
import { depthName } from './page-depth.js';
import { ALL_FINDS, shelves, countOf, countAll } from './collection.js';
import { share } from './page-collection.js';
import { targetsName, targetsWords } from './page-targets.js';

const guideName = (id) => (id === TARGETS ? targetsName() : depthName(id));

const nameIn = (kind) => (id) => library()[kind].get(id).name;
export const PAGE_NAME = Object.freeze({ bestiary: nameIn('creatures'), collection: (id) => (id === ALL_FINDS ? t('book.all_grounds') : shelves().get(id).name), grounds: (id) => (isGuidePage(id) ? guideName(id) : nameIn('grounds')(id)), items: nameIn('items'), traits: (id) => (HOW_TO.includes(id) ? howWord(id) : slotWord(id)), skills: skillWord, glossary: wordOf, formulas: formulaName });

/* a slot's picture: the first plain piece worn there */
const PIECE = new Map();
function pieceFor(slot) {
  if (!PIECE.size) for (const [id, it] of Object.entries(ITEMS)) if (it.slot && !PIECE.has(it.slot)) PIECE.set(it.slot, id);
  return PIECE.get(slot) || null;
}

export function contents(k, box, o) {
  const { sec, rec } = o, lib = k.lib, q = o.q.trim().toLowerCase();
  const row = (to, name, /** @type {{ pic?: any, faint?: boolean, under?: string, waits?: boolean, count?: string, pips?: any, hl?: string }} */ r = {}) => {
    const e = k.page(k.el('button', 'bk-entry-row' + (r.pic ? '' : ' is-plain') + (r.faint ? ' is-faint' : '') + (r.waits ? ' is-waits' : '') + (to[0] === sec && to[1] === o.id ? ' is-on' : ''), r.pic, k.el('span', 'bk-who', k.el('b', '', name), r.under && k.el('small', '', r.under)), k.el('span', 'bk-count', r.count === undefined ? '' : r.count, r.pips)), to[0], to[1]);
    if (r.hl) attr(e, 'data-hl', r.hl);
    if (to[0] === sec && to[1] === o.id) attr(e, 'aria-current', 'page');
    return e;
  };
  const head = (words, count) => k.el('div', 'bk-group', k.el('span', '', words), k.el('span', '', count));
  const creature = (id) => {
    const c = lib.creatures.get(id), known = rec.known(id), kills = rec.kills(id), rank = rec.rank(id);
    const pips = rec.log && known && (rank > 0 || !c.once) && k.el('span', 'bk-pips' + (rank >= MASTERY.length ? ' is-all' : ''), ...MASTERY.slice(0, c.once ? rank : MASTERY.length).map((_, i) => k.el('i', rank > i ? 'is-on' : '')));
    return row(['bestiary', id], c.name, { pic: headOf(k.doc, id, known ? 'color' : 'blot'), under: rec.ready.includes(id) ? t('book.title_waits') : (c.boss ? t('book.boss') + ', ' : '') + t('book.level_n', { level: whole(c.level) }), waits: rec.ready.includes(id), faint: !known, count: rec.log && known ? whole(kills) : '', pips });
  };
  const ground = (id) => { const g = lib.grounds.get(id); return row(['grounds', id], g.name, { count: span(g.band) }); };
  const item = (id, count) => row(['items', id], lib.items.get(id).name, { pic: itemPicture(k.doc, id), ...count });
  const plainIn = (at, id) => row([at, id], PAGE_NAME[at](id)), plain = (id) => plainIn(sec, id);

  if (q) {
    const has = (words) => String(words || '').toLowerCase().includes(q), out = [];
    const matches = (words, rows) => { if (rows.length) out.push(head(words, whole(rows.length)), ...rows); };
    matches(t('book.sec_bestiary'), LISTS.bestiary().filter((id) => has(lib.creatures.get(id).name) || has(lib.creatures.get(id).family)).map(creature));
    matches(t('book.items'), LISTS.items().filter((id) => has(lib.items.get(id).name)).map((id) => { const s = lib.sources.get(id); return item(id, { under: t('book.creatures_n', { count: s.length }), count: s.length === 1 ? oddsWords(s[0].chance) : '' }); }));
    matches(t('book.sec_grounds'), LISTS.grounds().filter((id) => { if (id === TARGETS) return targetsWords().some(has); if (isGuidePage(id)) return has(depthName(id)) || has(t('depth.guide')); const g = lib.grounds.get(id); return has(g.name) || has(g.theme) || (g.region && has(t('hunts.region_' + g.region))); }).map((id) => (isGuidePage(id) ? plainIn('grounds', id) : ground(id))));
    matches(t('book.sec_chronicle'), rec.story.pages.filter((p) => has(p.title) || p.paras.some(has)).map((p) => row(['chronicle', p.id], p.title, { faint: !p.open })));
    matches(t('book.sec_traits'), [...lib.traits.filter((x) => has(x.name) || has(traitRule(x.id, 1)) || has(slotWord(x.slot))).map((x) => row(['traits', x.slot], x.name, { under: slotWord(x.slot), hl: x.id })), ...HOW_TO.filter((id) => has(howWord(id))).map((id) => row(['traits', id], howWord(id)))]);
    matches(t('book.sec_skills'), LISTS.skills().filter((id) => has(skillWord(id))).map((id) => row(['skills', id], skillWord(id))));
    matches(t('book.sec_glossary'), LISTS.glossary().filter((id) => has(wordOf(id)) || has(tipOf(id))).map((id) => row(['glossary', id], wordOf(id))));
    matches(t('book.sec_formulas'), LISTS.formulas().filter((id) => has(formulaName(id))).map((id) => row(['formulas', id], formulaName(id))));
    box.replaceChildren(...(out.length ? out : [k.note(t('book.nothing'))]));
    return;
  }
  ({
    bestiary() {
      for (const g of lib.grounds.values()) {
        const shut = o.shut.has(g.id), of = whole(g.creatures.length), n = rec.log ? whole(g.creatures.filter(rec.known).length) + '/' + of : of;
        const h = k.act(k.el('button', 'bk-group' + (shut ? ' is-shut' : ''), k.el('span', '', g.name), k.el('span', '', n)), 'bk-fold', { pick: g.id });
        attr(h, 'aria-expanded', String(!shut));
        box.append(h, ...(shut ? [] : g.creatures.map(creature)));
      }
    },
    grounds() { box.append(head(t('depth.guide')), ...DEPTH_PAGES.map(plain), head(t('book.combat')), plain(TARGETS)); for (const [region, list] of groupBy(lib.grounds.values(), (g) => g.region)) box.append(head(region ? t('hunts.region_' + region) : t('book.sec_grounds'), t('book.level')), ...list.map((g) => ground(g.id))); },
    collection() {
      box.append(row(['collection', ALL_FINDS], PAGE_NAME.collection(ALL_FINDS), { count: share(countAll(rec).all) }), head(t('book.sec_grounds'), t('book.found')),
        ...[...shelves().values()].map((s) => { const c = countOf(s, rec).all; return row(['collection', s.id], s.name, { count: share(c), faint: c[0] === 0 }); }));
    },
    items() { box.append(head(t('book.items'), whole(LISTS.items().length)), ...LISTS.items().map((id) => item(id, { count: whole(lib.sources.get(id).length) }))); },
    traits() {
      for (const id of LISTS.traits()) box.append(HOW_TO.includes(id) ? plain(id) : row(['traits', id], slotWord(id), { pic: pieceFor(id) && itemPicture(k.doc, pieceFor(id)), count: whole(lib.traits.filter((x) => x.slot === id).length) }));
    },
    chronicle() { rec.story.pages.forEach((p, i) => box.append(row(['chronicle', p.id], p.title, { count: whole(i + 1), faint: !p.open }))); },
    skills() { for (const id of LISTS.skills()) { const arm = armsOf(id)[0]; box.append(row(['skills', id], skillWord(id), { pic: arm && itemPicture(k.doc, arm) })); } },
    glossary() { box.append(...LISTS.glossary().map(plain)); },
    formulas() { box.append(...LISTS.formulas().map(plain)); },
  })[sec]();
}
