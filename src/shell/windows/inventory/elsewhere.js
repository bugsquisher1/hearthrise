// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/elsewhere.js — "FIND AN ITEM": WHERE ELSE IT IS.
//
// Finding an item is the Inventory's own search (Tyler 10-18: not a window of
// its own). The grid shows the matches in this bag; under it, this part lists
// where ELSE the item is: the account's storage (ONE for every character,
// 2026-11-27-account-depot.sql) and every other character's bag and worn set.
// The list is ONLY the server's account-wide read (AccountSession.findItems →
// hr_account_items, 2026-10-25-account-items.sql): until it answers this search
// the list says "Searching…", and a refused or lost read says so with no rows.
// Nothing here builds a list from the envelopes open on this page (§1, §6).
// Read only.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, element } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { withNeed } from '../../gear-gate.js';
import { ITEMS } from '../../../data/items.js';
import { LANG, fold } from '../../../data/lang.js';
import { t } from '../../../render/player-text.js';
import { uiIron } from '../../../render/ui-skin.js';
import { piecesOf } from '../../../session/piece-sections.js';
import { nameOf } from '../../../session/item-sections.js';
import { pieceName, traitWords } from '../../piece-words.js';

/* A TRAIT'S NAME FINDS ITS PIECES (a hunt-drops blind playtest at Level 16: "Search misses worn Traits"): the account's pieces as the server's own section
   lists them, worn by any hero or free, whose Traits read like the search. `heroes`: the open heroes, for names. `worn` (?ui=iron): the worn ones
   alone, since its bag shows the free ones itself (rare-picks.js rareShown). Pure. */
export function traitHits(cs, heroes, q, worn = false) {
  const sec = piecesOf(cs), want = fold(q);
  if (!sec || !want) return [];
  const who = (slot) => (slot === cs.slot ? t('satchel.this_character') : nameOf((heroes || []).find((h) => h && h.slot === slot)) || t('satchel.character', { slot: slot + 1 }));
  return sec.pieces.filter((p) => !p.escrow && (!worn || p.worn) && fold(traitWords(p)).includes(want))
    .map((p) => ({ id: p.id, base: p.base, name: pieceName(p), where: traitWords(p) + ', ' + (p.worn ? who(p.worn.slot) + ', ' + t('satchel.worn') : t('satchel.piece_free')) }));
}

const WHERE = Object.freeze({ bag: t('satchel.in_the_bag'), worn: t('satchel.worn').toLowerCase() });
/* THE SERVER KNOWS THE ENGLISH NAMES: in another language the items whose name reads like the search are found here, and it is asked for the
   words their ids share ("espada": sword), at most ASKS of them; the rows of any other item are dropped. */
const ASKS = 5;
export function serverSearch(q) {
  const ids = new Set(Object.keys(ITEMS).filter((id) => fold(itemName(id)).includes(fold(q))));
  const left = new Set(ids), words = [];
  while (left.size && words.length < ASKS) {
    const n = new Map();
    for (const id of left) for (const w of new Set([id, ...id.split('_')])) if (w.length > 1) n.set(w, (n.get(w) || 0) + 1);
    const best = Array.from(n).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    words.push(best);
    for (const id of left) if (id.includes(best)) left.delete(id);
  }
  return { words, ids, all: !left.size };
}
async function find(account, q) {
  if (LANG() === 'en') return account.findItems(q);
  const s = serverSearch(q), rows = new Map();
  for (const w of s.words) {
    const r = await account.findItems(w.slice(0, 40));
    if (!r.ok) return r;
    for (const x of r.rows) if (s.ids.has(x.item)) rows.set(x.slot + ':' + x.where + ':' + x.item, x);
  }
  return { ok: s.all || rows.size > 0, rows: Array.from(rows.values()) };
}
const DEBOUNCE_MS = 300;
const MIN_QUERY = 2;
const SEARCHING = t('satchel.searching');
const FROM_SERVER = t('satchel.all_characters');
const NO_ANSWER = t('satchel.search_failed_try_again');
const SCRATCH = new WeakMap();
/* `want`: the search last sent; `asked` and `rows`: the search the server answered and its rows (null: refused or lost). */
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = { rows: null, timer: null, asked: '', want: '' }; SCRATCH.set(cs, s); } return s; };

/** The list's skeleton, inside the bag pane under the grid. */
export function elsewhereHtml() {
  return '<div class="hw-elsewhere"><h3 class="hw-ledger-head is-on">' + t('satchel.also_found') + '</h3><p class="hw-cap"><span class="hw-find-from"></span></p>'
    + '<ul class="hw-ledger hw-found-traits"></ul><ul class="hw-ledger hw-found"></ul><p class="hh-empty hw-found-none"></p></div>';
}

/** Draw where else `query` is; nothing at all under two letters. The open bag's own stacks are the grid's. */
export function patchElsewhere(pane, ctx, query) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const box = pane.querySelector('.hw-elsewhere');
  const q = String(query || '').trim().toLowerCase();
  cls(box, 'is-on', q.length >= MIN_QUERY);
  if (q.length < MIN_QUERY) return;
  const answered = sc.asked === q;
  const list = answered && sc.rows ? sc.rows.filter((r) => !(r.slot === cs.slot && r.where === 'bag')) : [];
  text(box.querySelector('.hw-find-from'), !answered ? SEARCHING : sc.rows ? FROM_SERVER : NO_ANSWER);
  const traits = traitHits(cs, [cs, ...(ctx.peers ? ctx.peers() : [])], q, uiIron(ctx.doc));
  rows(box.querySelector('.hw-found-traits'), traits, {
    key: (p) => 'piece:' + p.id,
    build: (p) => element(ctx.doc, '<li class="hw-line"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, p.base) + '</span><span class="hw-line-name"><b></b><small></small></span></li>'),
    patch: (li, p) => { text(li.querySelector('b'), p.name); text(li.querySelector('small'), p.where); },
  });
  rows(box.querySelector('.hw-found'), list, {
    key: (r) => (r.slot === null ? 'account' : r.slot) + ':' + r.where + ':' + r.item,
    build: (r) => element(ctx.doc, '<li class="hw-line"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, r.item) + '</span><span class="hw-line-name"><b>' + esc(itemName(r.item)) + '</b><small></small></span></li>'),
    patch: (li, r) => text(li.querySelector('small'), withNeed(cs, r.item, (r.where === 'bank' ? t('satchel.in_storage_shared')
      : (r.slot === cs.slot ? t('satchel.this_character') : (r.name || t('satchel.character', { slot: r.slot + 1 }))) + ', ' + WHERE[r.where]) + (r.where === 'worn' ? '' : ', ×' + whole(r.qty)))),
  });
  /* "Nowhere else." comes only from the server's answer: never while it searches, never after a read that failed. */
  const none = box.querySelector('.hw-found-none');
  cls(none, 'is-on', answered && !!sc.rows && !list.length && !traits.length);
  text(none, t('satchel.nowhere_else'));
}

/** The search text changed: ask the server's account-wide read once the typing pauses. Only the last search's answer is kept. */
export function askElsewhere(ctx, query, repaint) {
  const sc = scratchOf(ctx.character);
  clearTimeout(sc.timer);
  const q = String(query || '').trim().toLowerCase();
  if (q.length < MIN_QUERY) return;
  sc.want = q;
  if (!ctx.account) { sc.asked = q; sc.rows = null; repaint(); return; }
  sc.timer = setTimeout(async () => {
    const r = await find(ctx.account, q);
    if (sc.want !== q) return;
    sc.asked = q;
    sc.rows = r.ok ? r.rows : null;
    repaint();
  }, DEBOUNCE_MS);
}
