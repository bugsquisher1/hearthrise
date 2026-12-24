// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/temper-pane.js — TEMPER, UNDER SERVICES AT THE SHOP (docs/design/redesign/21-flame-temper-imbue-loot.md sections
// 2.1, 2.2, 2.6 and 7.5: "the Temper tab in the client"; hr_temper_rank and hr_temper_seat, 1071-tp-im-server.sql).
//
// Where the smith's crier sends a hero (src/data/town-criers.js: the Shop, its Services tab). One section under Stamina and Blessings,
// drawn only while the server sends the `temper_steps` section (null while its switch is off: the whole section is hidden). Each worn
// piece, in the game's slot order (src/data/gathering.js EQUIP_SLOTS, head to foot), says:
//   its slot's Temper     the ranks bought of five and the item Level they give, or that they wait for a re-seat on a higher tier
//   the next step         a rank: the band's Tempering Salts (how many held, bag plus Storage: the verb takes from both)
//                         and the gold, both the server's quote; a re-seat: its gold; else the Level the next rank opens at, or full
//   the press             Temper for / Re-seat for the quoted gold: the first press asks once with the purse left (12-targets 18), the
//                         next is ONE hr_temper_rank or hr_temper_seat at that price (src/session/temper-intents.js). The rank moves
//                         only by the answer's envelope.
// Off, with why under the row: while a press is out, while the hero hunts (the server answers hunt_open), a kit nobody can make yet
// (kits_owed) and salts short of the quote (with where they are made: a link to the Smithing job); a purse short of the gold reads
// "Need N gp" on the button itself. Every number is the server's; nothing here prices, counts or gates on its own.
// ════════════════════════════════════════════════════════════════════════
import { TEMPER_STEPS } from '../../data/temper.js';
import { EQUIP_SLOTS, EQUIP_SLOT_META } from '../../data/gathering.js';
import { REFUSAL_VERB_WORDS } from '../../data/refusal-words.js';
import { temperStepsOf, equipmentOf, bagOf, bankOf, goldOf } from '../../session/item-sections.js';
import { wornPiecesOf } from '../../session/piece-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { rankTemper, seatTemper } from '../../session/temper-intents.js';
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { gold, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { plusOf } from '../iron-stats.js';
import { itemIconHtml, itemName } from '../widgets/bits.js';
import { wherePlaces } from '../item-lore.js';
import { placesParts, patchParts } from '../goto.js';
import { busyWords } from '../training-words.js';
import { runIntent, purseShort, needGoldWords, sayOff } from '../intent-words.js';
import { holdAsks, asksFirst, askStands } from '../armed-ask.js';
import { moreHtml, showMore } from '../more.js';

const ORDER = EQUIP_SLOTS;
const SCRATCH = new WeakMap();
/* The section's scratch per hero: its own press and its own line (the Services tab's line is Stamina's and Blessings'), held under the Shop
   so leaving the Shop or its tab ends a question (armed-ask.js). */
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('shop', { pending: false, msg: '', msgAt: null, asked: null }); SCRATCH.set(cs, s); } return s; };
const slotWord = (slot) => (EQUIP_SLOT_META[slot] && EQUIP_SLOT_META[slot].label) || slot;

/* how many of item `id` the account holds where the verb takes from: this hero's bag, then the account's Storage (hr_materials_take) */
function heldCount(cs, id) {
  const n = (list) => { const r = (list || []).find((x) => x.id === id); return r ? r.qty : 0; };
  return n(bagOf(cs)) + n(bankOf(cs));
}

/**
 * The section as the server's sections say it, or null when it shows nothing (the `temper_steps` switch off: the section is null).
 * { rows: [{ slot, item, rank, kind, fee, kits, kit, held, level, nextAt, why }], opensAt }, one row a worn piece (none, and `opensAt` the
 * Level, while the hero's Level opens no rank on any slot): `kind` is 'rank' (the next rank is
 * quoted), 'seat' (a re-seat is quoted), 'owed' (the band's salts are no good yet), 'locked' (the hero's Level opens no more) or 'full';
 * `fee` the quoted gold (null with no press), `why` the words that hold the press off ('' when it may go). Pure.
 */
export function temperPaneOf(cs) {
  const steps = temperStepsOf(cs);
  if (!steps) return null;
  /* under the Level the first rank opens at (the server's cap 0 on every slot): one line says when, no row of locks */
  const all = Object.values(steps);
  if (all.every((r) => r.cap === 0 && r.rank === 0)) return { rows: [], opensAt: Math.min(...all.map((r) => r.nextAt || Infinity)) };
  const worn = equipmentOf(cs) || {}, pieces = wornPiecesOf(cs);
  const h = huntOf(cs);
  const hunting = !!h && !h.ended;
  const slots = ORDER.filter((s) => steps[s]).concat(Object.keys(steps).filter((s) => !ORDER.includes(s)).sort());
  const out = [];
  for (const slot of slots) {
    const r = steps[slot], q = r.quote, item = worn[slot] || null;
    if (r.itemLevel === null || !item) continue;
    const kind = q && 'seat' in q ? 'seat' : q && q.kitsOwed ? 'owed' : q ? 'rank' : r.rank >= TEMPER_STEPS.ranks ? 'full' : 'locked';
    const kit = kind === 'rank' || kind === 'owed' ? q.kit : null;
    const held = kit ? heldCount(cs, kit) : 0;
    const fee = kind === 'seat' ? q.seat : kind === 'rank' ? q.fee : null;
    const verb = kind === 'seat' ? 'temper_seat' : 'temper_rank';
    const why = kind === 'locked' || kind === 'full' ? ''
      : kind === 'owed' ? REFUSAL_VERB_WORDS.temper_rank.kits_owed
        : hunting ? busyWords(cs, REFUSAL_VERB_WORDS[verb].hunt_open)
          : kind === 'rank' && held < q.kits ? t('shop.temper_kits_short', { more: whole(q.kits - held), kit: itemName(kit) }) : '';
    /* the piece's rarity and its rank both stand over its tier, as Item Details adds them up */
    const base = r.itemLevel + plusOf(item, pieces[slot]);
    out.push({ slot, item, rank: r.rank, kind, fee, kits: kind === 'rank' || kind === 'owed' ? q.kits : null, kit, held,
      level: base + (r.seated ? r.rank * TEMPER_STEPS.ilPerRank : 0), base, nextAt: r.nextAt, why });
  }
  return { rows: out, opensAt: null };
}

/* the question a press asks first, its key holding the slot, the step and the price: a moved price asks again */
const askKey = (r) => r.kind + ':' + r.slot + ':' + r.rank + ':' + r.fee;
function askWords(cs, r) {
  const left = gold(Math.max(0, (goldOf(cs) || 0) - r.fee));
  return r.kind === 'seat' ? t('shop.temper_seat_ask', { slot: slotWord(r.slot), gold: gold(r.fee), left })
    : t('shop.temper_ask', { slot: slotWord(r.slot), next: r.rank + 1, kits: whole(r.kits), kit: itemName(r.kit), gold: gold(r.fee), left });
}

/** The section's skeleton, inside the Services tab (services.js), hidden until the server sends `temper_steps`. */
export function temperPaneHtml() {
  return '<div class="hw-temper" data-hs-find="temper" hidden>'
    + '<h3 class="hs-sub">' + esc(t('shop.temper_head')) + '</h3>'
    + '<ul class="hw-ledger hw-temper-list"></ul>'
    /* what a rank does, once, behind Details (CLAUDE.md §11: explanations are not standing lines; more.js) */
    + moreHtml('<p class="hs-note hw-temper-what">' + esc(t('shop.temper_note', { count: TEMPER_STEPS.ilPerRank })) + '</p>', 'hw-temper-more')
    + '<p class="hh-empty hw-temper-none">' + esc(t('shop.temper_none')) + '</p>'
    + '<p class="hh-intent-msg hw-temper-msg" role="status" aria-live="polite"></p></div>';
}

/* each row's lines: [the slot's Temper, the next step, the salts it takes] (the gold is the press's own words) */
function linesOf(r) {
  const slot = slotWord(r.slot), max = TEMPER_STEPS.ranks;
  const status = r.kind === 'seat' ? t('shop.temper_status_unseated', { slot, rank: r.rank, max })
    : r.level > r.base ? t('shop.temper_status_plus', { slot, rank: r.rank, max, level: r.level, plus: r.level - r.base }) : t('shop.temper_status', { slot, rank: r.rank, max, level: r.level });
  if (r.kind === 'seat') return [status, t('shop.temper_seat_next'), ''];
  if (r.kind === 'full') return [status, t('shop.temper_full'), ''];
  if (r.kind === 'locked') return [status, r.nextAt ? t('shop.temper_next_at', { level: r.nextAt }) : '', ''];
  /* no "the next rank adds 1 Item Level" line: the section's note says what a rank does once, the press says the price (CLAUDE.md §11).
     The salts it takes, held or not; short of them, the why line says how many more in its place */
  return [status, '', r.kind === 'rank' && r.held >= r.kits ? t('shop.temper_needs', { kits: whole(r.kits), kit: itemName(r.kit), held: whole(r.held) }) : ''];
}

/** Patch the section from the server's sections (the Services tab's patch). Hidden whole while the server sends no `temper_steps`. */
export function patchTemperPane(root, ctx) {
  const box = root.querySelector('.hw-temper');
  const cs = ctx.character;
  const v = temperPaneOf(cs);
  prop(box, 'hidden', !v);
  if (!v) return;
  const sc = scratchOf(cs);
  const none = box.querySelector('.hw-temper-none');
  text(none, v.opensAt && Number.isFinite(v.opensAt) ? t('shop.temper_opens', { level: v.opensAt }) : t('shop.temper_none'));
  cls(none, 'is-on', !v.rows.length);
  /* before its Level the pane only says when it opens */
  showMore(box.querySelector('.hw-temper-more'), !!v.rows.length);
  rows(box.querySelector('.hw-temper-list'), v.rows, {
    key: (r) => r.slot + ':' + r.item,
    build: (r) => element(ctx.doc, '<li class="hw-line hw-temper-row" data-slot="' + esc(r.slot) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, r.item) + '</span>'
      + '<span class="hw-line-name"><b>' + esc(itemName(r.item)) + '</b><small class="hw-temper-now"></small><small class="hw-temper-next"></small>'
      + '<small class="hw-temper-cost"></small><small class="hw-temper-why"></small><small class="hw-temper-where"></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="temper" data-slot="' + esc(r.slot) + '"></button></li>'),
    patch: (li, r) => {
      const [now, next, cost] = linesOf(r);
      text(li.querySelector('.hw-temper-now'), now);
      text(li.querySelector('.hw-temper-next'), next);
      text(li.querySelector('.hw-temper-cost'), cost);
      text(li.querySelector('.hw-temper-why'), r.why);
      /* salts short: where they are made (the Smithing job's row in the Work window), a link */
      patchParts(li.querySelector('.hw-temper-where'), r.kind === 'rank' && r.held < r.kits ? placesParts(wherePlaces(r.kit)) : []);
      /* the row's own press, never the where line's link (a button too) */
      const b = li.querySelector('[data-hs-act="temper"]');
      const press = r.fee !== null;
      const short = press && purseShort(cs, r.fee);
      prop(b, 'hidden', !press);
      text(b, !press ? '' : short ? needGoldWords(r.fee) : askStands(sc, askKey(r)) ? t('controls.sure')
        : t(r.kind === 'seat' ? 'shop.temper_seat_press' : 'shop.temper_press', { gold: gold(r.fee) }));
      /* off while a press is out, for the row's own reason, or short of gold (the button says how much) */
      prop(b, 'disabled', sc.pending || !!r.why || short);
      attr(b, 'data-off-why', r.why || (short ? needGoldWords(r.fee) : null));
    },
  });
  text(box.querySelector('.hw-temper-msg'), sc.msg);
  cls(box, 'is-pending', sc.pending);
}

/** The section's press (the Services tab routes its clicks here first); true when it was the section's. The first press asks once at the
    quoted price, the next is ONE hr_temper_rank or hr_temper_seat at it; the answer's words go on the section's line. */
export function actTemperPane(ctx, body, action, ev, el) {
  if (ev.type !== 'click' || action !== 'temper') return false;
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const repaint = () => patchTemperPane(body, ctx);
  const v = temperPaneOf(cs);
  const r = v ? v.rows.find((x) => x.slot === el.getAttribute('data-slot')) : null;
  if (!r || r.fee === null || sc.pending) return true;
  if (r.why || purseShort(cs, r.fee)) { sayOff(sc, repaint, r.why || needGoldWords(r.fee)); return true; }
  if (asksFirst(sc, { key: askKey(r), words: askWords(cs, r) })) { repaint(); return true; }
  const slot = slotWord(r.slot), account = ctx.account;
  if (r.kind === 'seat') runIntent(sc, repaint, () => seatTemper(account, cs, r.slot, r.fee), t('shop.temper_seat_busy'), () => t('shop.temper_seat_done', { slot }), cs);
  else runIntent(sc, repaint, () => rankTemper(account, cs, r.slot, r.fee), t('shop.temper_busy'), () => t('shop.temper_done', { slot, rank: r.rank + 1 }), cs);
  return true;
}
