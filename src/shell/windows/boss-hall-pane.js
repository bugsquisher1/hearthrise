// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/boss-hall-pane.js — A KEYED HALL ON ITS GROUND'S PAGE (src/data/boss-halls.js; the Krell's Hold design's engine piece 5).
//
// One section under Go as, on a ground whose hall a key opens: how many of its keys this hero holds (the server's bag, as every envelope
// replaces it), the press, then the warning with its one confirm (the 11-04 risk ruling: a warned choice, one confirm press). The press
// stays off with no key, while the hero hunts and for a party's member; the server decides the rest (hr_boss_hall_enter) and its refusal
// keeps the key. hunts.js owns the window, its status line and the run of the press. A ground with no hall shows nothing.
// ANY SEAT'S KEY OPENS IT, AND THE PRIZE IS ONCE A DAY (lane/c-krell-daily): the server's `boss_halls` section (boss-quote.js hallStateOf)
// says whose key an open would take and whether this hero, and how many of its party, can still take today's prize. The press comes on for
// a leader whose party holds a key in another seat, and one label line says the loot. A server that has not said shows neither.
// ════════════════════════════════════════════════════════════════════════
import { text, prop, cls, rows, element } from '../../render/paint.js';
import { BOSS_HALL_RULES, BOSS_HALL_WORDS, hallFromGround, roomOfHunt } from '../../data/boss-halls.js';
import { isGuarded, BOSS_CALL_WORDS } from '../../data/boss-calls.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { MONSTERS } from '../../data/monsters.js';
import { hastenOf } from '../../data/foe-attacks.js';
import { spellRow } from '../../data/monster-spells.js';
import { bagOf, nameOf, equipmentOf } from '../../session/item-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { settingsOf, serverNowOf } from '../../session/hunt-sections.js';
import { hallStateOf } from '../../session/boss-quote.js';
import { hoursWords } from '../../render/format.js';
import { weakFoodOf, weakFoodWords, groundFloor, hallFloor, hallFood, notSaid } from '../weak-food.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { storeName } from '../bar-draft.js';
import { openHall } from '../../session/boss-intents.js';
import { itemName } from '../widgets/bits.js';
import { prizeSlices } from '../../core/drops.js';
import { prizeFitOf } from '../../core/prize-fit.js';
import { riskHtml, riskPress, patchRisk, actRisk, warnFirst, whileOut } from './room-risk.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { t } from '../../render/player-text.js';
import { holdAsks } from '../armed-ask.js';
import { dec, putIn } from '../../data/lang.js';

const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('hunts', { hall: null, warned: false, pending: false, msg: '', party: null }, { warned: false }); SCRATCH.set(cs, s); } return s; };

/* How a hall's tip opens when it names a party (its pack's `bars`, data). */
const PARTY_TIP = t('hunts.hall_party_tip');
/** The hall's tip lines, then the party it would take as the server's seats say, each role from that hero's own kit (QA pass 5: a ranger
    read as "a hammer"). Pure; exported for tests. */
export function tipLines(hall, party) {
  /* the measured four is advice, never a reading of this party: "Party: ..." reads "Recommended: ..." */
  const out = ((hall && hall.bars) || []).map((x) => (x.startsWith(PARTY_TIP) ? t('hunts.hall_recommended', { who: x.slice(PARTY_TIP.length) }) : x));
  const roles = party && party.seats.length > 1 ? party.seats.map((s) => (HUNT_ROLES[s.role] || {}).label).filter(Boolean) : [];
  return roles.length ? out.concat(t('hunts.hall_your_party', { roles: roles.join(', ') })) : out;
}

/** The creature whose drops name `hall`'s key, or null. */
export const keyDropper = (hall) => Object.values(MONSTERS).find((m) => m && Array.isArray(m.drops) && m.drops.some((d) => d.id === hall.key)) || null;

/** {Boss}, {boss}, {key}, {hall}, {minutes}, {guard} and {haste} in one of the table's lines, for hall `hall`. */
export function hallWords(line, hall) {
  const room = roomOfHunt(hall.hunt);
  const row = room ? MONSTERS[room.monster] : null;
  const h = row ? hastenOf(room.monster, row.phases) : null;
  const sp = h ? spellRow(h.spell) : null;
  const dropper = line.includes('{source}') ? keyDropper(hall) : null;
  return line.replace('{source}', dropper ? BOSS_HALL_WORDS.source.replace('{dropper}', dropper.name) : '')
    .replace('{Boss}', hall.Boss).replace('{boss}', hall.boss).replace('{key}', itemName(hall.key))
    .replace('{hall}', (HUNT_INDEX[hall.hunt] || {}).name || hall.Boss).replace('{minutes}', String(BOSS_HALL_RULES.limitMs / 60000))
    .replace('{guard}', isGuarded(row) ? BOSS_HALL_WORDS.warnGuard : '').replace('{haste}', sp ? BOSS_HALL_WORDS.warnHaste.replace('{spell}', sp.n) : '');
}
/** The words for a refusal of this hall (the table's), or null: the status line's general reader takes the rest. */
export function hallRefusal(r, hall) {
  const line = r && Object.hasOwn(BOSS_HALL_WORDS.refused, r.error) ? BOSS_HALL_WORDS.refused[r.error] : null;
  return line ? hallWords(line, hall) : null;
}
/* This hero's keys for `hall`, from the server's bag. */
const keysOf = (cs, hall) => ((bagOf(cs) || []).find((x) => x.id === hall.key) || { qty: 0 }).qty;
/* ANOTHER SEAT'S KEY the open would take (the server's own rule, the `boss_halls` section): { name } in a party whose key is not this
   hero's own, else null. Never read from another hero's bag here: another account's is not in this browser. */
const seatKeyOf = (st, party) => (party && st && st.key && st.key.own !== true ? st.key : null);
/* THE LOOT LINES, one label each (boss-halls.js loot): this hero's own day, the wait to the next when taken (the server's clock), and in
   a party how many of the heroes walking in can still take today's. None when the server has not said. */
function lootLines(cs, st) {
  if (!st) return [];
  const W = BOSS_HALL_WORDS.loot;
  /** @type {string[]} */
  const out = [st.taken ? W.taken : W.left];
  /* the first win is still ahead of this hero (the server's word): its roll always lands a piece */
  if (st.first) out.push(W.first);
  const now = serverNowOf(cs);
  if (st.taken && st.nextAtMs !== null && Number.isFinite(now) && st.nextAtMs > now) out.push(W.next.replace('{in}', hoursWords(st.nextAtMs - now)));
  if (st.seats !== null && st.seats > 1 && st.left !== null) out.push(W.party.replace('{n}', String(st.left)).replace('{m}', String(st.seats)));
  return out;
}

/** A share of one roll as the page says it: "2.9", "3", "6.7" (one decimal, no trailing zero). */
const pctWords = (ch) => dec(Math.round(ch * 1000) / 10);
/**
 * THE PRIZE TABLE of `hall`, one label a piece, in the rows' order: the numbers the server rolls (drops.js prizeSlices over the boss's own
 * rows, the data the engine is built from), never a number typed here. `first`: the server says this hero's first win is ahead, so each
 * line carries that roll's number too. `hero` ({ equipment, level }, the server's): the first win's numbers are this hero's own (prize-fit.js:
 * the pieces its way wears share the sure roll, a piece it cannot use reads 0).
 */
export function prizeLines(hall, first, hero) {
  const room = hall ? roomOfHunt(hall.hunt) : null;
  const rowsOf = room && MONSTERS[room.monster] ? MONSTERS[room.monster].drops || [] : [];
  const every = prizeSlices(rowsOf, false), sure = prizeSlices(rowsOf, true, first && hero ? prizeFitOf(rowsOf, hero) : null);
  const W = BOSS_HALL_WORDS.loot;
  return every.map((d, i) => (first && sure[i].ch !== d.ch ? W.rowFirst.replace('{first}', pctWords(sure[i].ch)) : W.row).replace('{item}', itemName(d.id)).replace('{pct}', pctWords(d.ch)));
}

export function hallHtml() {
  return '<section class="hw-hd-call hw-hd-hall" aria-label="' + BOSS_HALL_WORDS.heading + '" hidden><h4 class="hw-hd-h"></h4>'
    /* HIS PRIZE TABLE, folded, under the name and above the door: what he can drop is read before the key is spent, and one line here
       is one line less under the press, so at the page's end a 423 px phone still shows the press whole (tests/phone-touch.mjs PH-32) */
    + '<details class="hw-hall-table"><summary class="hh-tool is-link"></summary><ul class="hw-before hw-hall-drops"></ul></details>'
    /* THE DOOR FIRST, THEN WHAT WINS: the key line, this bar's red food line and the press stand together under the head, so the
       press and its warning are in view at once on a 423 px phone, never the press under Enter with its warning a screen above */
    + '<p class="hw-call-line"></p><p class="hw-before-line is-short hw-hall-food" hidden></p>'
    /* the room's Risk and what it means (BR-1; ./room-risk.js), above the press and again in the confirm */
    + riskHtml('<button type="button" class="hh-tool hw-call-press" data-hs-act="hall-warn"></button>', t('hunts.hall_risk'))
    + '<div class="hw-confirm hw-call-warn" role="group" aria-label="' + BOSS_HALL_WORDS.sure + '"><p class="hw-confirm-q"></p><p class="hw-confirm-note hw-hall-note-a"></p><p class="hw-confirm-note hw-room-note-die hw-before-line is-short"></p><p class="hw-confirm-note hw-hall-note-b"></p>'
    /* nobody walking in can take today's prize: said in the confirm, where the key is about to be used */
    + '<p class="hw-confirm-note hw-hall-note-loot" hidden></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary is-on" data-hs-act="hall-go"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="hall-no"></button></div></div>'
    /* the day's prize, label lines under the door (the door itself stays where a 423 px phone shows it whole) */
    + '<ul class="hw-before hw-hall-loot" aria-label="' + BOSS_HALL_WORDS.loot.label + '"></ul>'
    + '<p class="hs-note hw-hall-bars" hidden></p><ul class="hw-before hw-hall-tips" aria-label="' + BOSS_HALL_WORDS.tipsLabel + '"></ul></section>';
}

/**
 * WHAT THE PAGE KNOWS OF THE HALL A GROUND'S KEY OPENS, for this panel and the new interface's page (./boss-iron.js): { hall, sc, v, keys (this hero's own),
 * member, st (the server's own word on this door, the `boss_halls` section: whose key, and the day's prize), seatKey, open }, or null with no hall.
 */
export function readOf(ctx, at, hall = hallFromGround(at.hunt)) {
  if (!hall) return null;
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const v = whileOut(at, sc);
  if (sc.hall !== hall) { sc.hall = hall; sc.warned = false; }
  sc.party = v.party || null;
  const keys = keysOf(cs, hall), member = !!v.party && !v.party.isLeader, st = hallStateOf(cs, hall.id), seatKey = seatKeyOf(st, v.party);
  return { hall, sc, v, keys, member, st, seatKey, open: (keys > 0 || !!seatKey) && !v.now && !v.pending && !member };
}

/** Write the section for ground `at.hunt` ({ hunt, party, now, pending, other: another setup picked under Go as }); `hall` the hall its page
    opens (the data's, by default). */
export function patchHall(det, ctx, at, hall = hallFromGround(at.hunt)) {
  const box = det.querySelector('.hw-hd-hall'), read = readOf(ctx, at, hall);
  prop(box, 'hidden', !read);
  if (!read) return;
  const cs = ctx.character;
  const { sc, v, keys, member, st, seatKey, open } = read;
  text(box.querySelector('.hw-hd-h'), BOSS_HALL_WORDS.heading);
  const W = BOSS_HALL_WORDS;
  const held = seatKey ? W.have.party.replace('{name}', seatKey.name || W.someHero) : null;
  const said = (v.now ? W.hunting : member ? (keys > 0 ? W.memberKey : held || W.refused.hall_leader) : keys === 0 ? held || W.have.none : keys === 1 ? W.have.one : W.have.other).replace('{n}', String(keys));
  text(box.querySelector('.hw-call-line'), hallWords(said, hall));
  rows(box.querySelector('.hw-hall-loot'), lootLines(cs, st), { key: (x) => x, build: () => element(box.ownerDocument, '<li class="hw-before-line"></li>'), patch: (li, x) => text(li, x) });
  const lv = heroVitalsOf(cs).level;
  const table = prizeLines(hall, !!st && st.first, { equipment: equipmentOf(cs), level: Number.isInteger(lv) ? lv : null });
  prop(box.querySelector('.hw-hall-table'), 'hidden', !table.length);
  text(box.querySelector('.hw-hall-table summary'), putIn(W.loot.table, { n: table.length }));
  rows(box.querySelector('.hw-hall-drops'), table, { key: (x) => x, build: () => element(box.ownerDocument, '<li class="hw-before-line"></li>'), patch: (li, x) => text(li, x) });
  /* WHAT WINS HERE (the hall's measured food and bar line, boss-halls.js food and words.bars): said before the key is spent, red when this bar's food is under it */
  /* ...the food this hero needs here (weak-food.js hallFood: the stronger of the hall's own floor and its Level's, the one food every page names) */
  const advice = hall.storeFloor ? hallWords(W.food, hall).replace('{food}', storeName(hallFood(hall, heroVitalsOf(cs).level))) + (hall.bars ? '\n' + W.tips : '') : hall.bars ? W.tips : '';
  const bars = box.querySelector('.hw-hall-bars');
  text(bars, advice);
  prop(bars, 'hidden', !advice);
  /* the measured good bar as label lines, one change each ("Everyone: Eat under 75%"): tuning is the way through (Tyler 2026-11-14) */
  rows(box.querySelector('.hw-hall-tips'), tipLines(hall, v.party), { key: (x) => x, build: () => element(box.ownerDocument, '<li class="hw-before-line"></li>'), patch: (li, x) => text(li, x) });
  /* this hero's bar, then every hero of this account in the same party (their bars are in this browser; another account's are not projected
     to it, CLAUDE.md §2 live-engine rule, so a seat of another account is the server's to flag: handed to Systems) */
  /* ...the bar in use only when it is the bar that walks in: with another setup picked under Go as, its own bar goes (hunts.js asChosen) and
     Before you go names that setup, so the bar on now is not judged here (the full-game audit's A26: one bar truth) */
  const short = hall.storeFloor && !v.other ? foodShortWords(cs, ctx, v, hall) : '';
  const food = box.querySelector('.hw-hall-food');
  text(food, short);
  prop(food, 'hidden', !short);
  const r = patchRisk(box, ctx, { room: hall.hunt, sc, party: v.party, now: v.now, off: v.pending });
  const press = box.querySelector('.hw-call-press');
  text(press, hallWords(W.press, hall));
  prop(press, 'disabled', !open);
  prop(press, 'hidden', sc.warned && open);
  const warn = box.querySelector('.hw-call-warn');
  cls(warn, 'is-on', sc.warned && open);
  if (sc.warned && open) {
    text(warn.querySelector('.hw-confirm-q'), hallWords(W.warnTitle, hall));
    text(warn.querySelector('.hw-hall-note-a'), hallWords(W.warn[0], hall).replace('{ends}', r.safe ? BOSS_CALL_WORDS.warnEnds.falls : BOSS_CALL_WORDS.warnEnds.dies));
    text(warn.querySelector('.hw-room-note-die'), r.lines.join('\n'));
    cls(warn.querySelector('.hw-room-note-die'), 'is-short', !r.safe);
    /* whose key it uses up: this hero's own, or the seat's the server names */
    const whose = keys > 0 || !seatKey ? W.whose.own : W.whose.seat.replace('{name}', seatKey.name || W.someHero);
    text(warn.querySelector('.hw-hall-note-b'), hallWords(W.warn[1], hall).replace('{whose}', whose));
    /* ...and when nobody walking in can take today's prize, its own label says so before the key is used */
    const none = !!st && st.left === 0;
    const nl = warn.querySelector('.hw-hall-note-loot');
    prop(nl, 'hidden', !none);
    text(nl, none ? W.loot.none : '');
    text(warn.querySelector('[data-hs-act="hall-go"]'), hallWords(W.confirm, hall));
    text(warn.querySelector('[data-hs-act="hall-no"]'), W.cancel);
  }
}

/* THE ONE WEAK-FOOD RULE at the hall's door (weak-food.js, the ground pages' own sentence): this hero's bar ("Slot 4: Salted Shrimp heals 72
   of 1,208 HP. Pick Salted Swordfish"), then each own hero of this party whose bar is under it, by name ("Bryony's slot 4: ..."), or ''. The
   hall's floor speaks in the hall's band (hallFloor), and ONCE PER SLOT (the 139 audit's B2): a slot this hero's Before you go already names for
   the ground ("Pick Salted Trout") is not named again here; the hall's "Requires ... on every bar" line above still says what the hall asks. */
function foodShortWords(cs, ctx, v, hall) {
  return weakFoods(cs, ctx, v, hall).map((x) => weakFoodWords('prep', x.weak, x.hpMax, x.cs === cs ? null : x.name)).join(' ');   // each is a sentence with its own full stop (H168: "Use Salted Shark.. Salted Lobster in Piet's slot 4")
}

/** Each own hero walking in whose bar's store food is under the hall's floor, this one first: [{ cs, name, weak (weak-food.js), hpMax }]. */
export function weakFoods(cs, ctx, v, hall) {
  const said = (p, ground) => { const lv = heroVitalsOf(p), weak = notSaid(weakFoodOf(settingsOf(p), hallFloor(hall, lv.level)), ground); return weak ? [{ cs: p, name: nameOf(p) || BOSS_HALL_WORDS.someHero, weak, hpMax: lv.hpMax }] : []; };
  const pid = v.party && v.party.id, peers = pid && typeof ctx.peers === 'function' ? ctx.peers() || [] : [];
  return said(cs, weakFoodOf(settingsOf(cs), groundFloor(v.hunt, heroVitalsOf(cs).level)))
    .concat(peers.filter((p) => p && p !== cs && (partyMembershipOf(p) || {}).id === pid).flatMap((p) => said(p, null)));
}

/**
 * The section's presses. `run(send, busy, done)` is hunts.js's: the status line, the setup Go as chose, the close on a hunt under way.
 * Answers true when the action was this section's.
 */
export function actHall(ctx, action, repaint, run, el) {
  if (action !== 'hall-warn' && action !== 'hall-no' && action !== 'hall-go' && !riskPress(action, el, true)) return false;
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const room = sc.hall ? sc.hall.hunt : null;
  if (action === 'room-risk') { actRisk(ctx, sc, repaint, el, room); return true; }
  if (action === 'hall-warn') { warnFirst(ctx, sc, repaint, room, sc.party); return true; }
  if (action === 'hall-no') { sc.warned = false; repaint(); return true; }
  const { hall } = sc;
  if (!sc.warned || sc.pending) return true;   // only while the question is up
  /* a key of this hero's own, or one the server says the open would take from another seat of its party */
  if (!hall || (keysOf(cs, hall) < 1 && !seatKeyOf(hallStateOf(cs, hall.id), partyMembershipOf(cs)))) return true;
  sc.warned = false; sc.out = true;   // what it told stands while the Start waits for the friends told (room-risk.js)
  run((told) => openHall(ctx.account, cs, hall.id, told), hallWords(BOSS_HALL_WORDS.opening, hall),
    (r) => hallWords(r && r.alone === false ? BOSS_HALL_WORDS.opened.party : BOSS_HALL_WORDS.opened.alone, hall))
    .then(() => { sc.out = false; repaint(); });
  return true;
}
