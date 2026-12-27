// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/boss-call-pane.js — CALL OUT ON A GROUND'S PAGE (src/data/boss-calls.js; Tyler 2026-11-04, the series 2026-11-14).
//
// One section under Go as, on a ground whose boss can be called: what a fight costs, the press, then the warning with the
// SLIDER (how many fights in a row) and its one confirm (the 11-04 risk ruling: a warned choice, one confirm press).
// EVERY NUMBER IS THE SERVER'S QUOTE (hr_boss_call_view, read when the page opens on it; CLAUDE.md §6): one fight's stamina and
// gold, its time limit, the slider's top, what the room's stamina and gold cover right now, and the picked count's total, which
// is the quote's own entry for that count (`totals`), never a sum made here. The only number this pane holds is the count the
// slider picked, sent as it is; the server bounds it and compares the price (a stale one only earns quote_changed). The press
// stays off until a quote says yes, and says why when it doesn't. hunts.js owns the window, its status line and the run of the press.
// WHAT A WIN EARNS AND WHAT THE ROOM RISKS, BEFORE THE PRESS (audit F24, 2026-11-15): the section lists what a win can drop, his table with
// each row's odds as the quote hands them (`drops`; this file never reads monsters.js for it), and one line for each danger the server read
// of the room (`danger`: a hero under his Level, no tank, no healer, a bar with no food). Food, a healer, a tank: never Challenge.
// A fight that costs no gold reads the no-gold labels (Call out costs no gold since 2026-11-20, src/data/boss-calls.js; Open Halls, the
// event that once waived the fee, is retired by the calendar's ruling D-7, 1043-hearthrise.sql).
// THE ROOM'S RISK (BR-1; ./room-risk.js): Careful, Steady or Bold, remembered for this room, and what it means, over the press.
// NATURAL WINS BEFORE THE CALL (2027-05-05-entry-gates.sql, Tyler 2026-11-18): "Rat King wins: 2/10" and each seat still short, from the quote's
// `wins`, or before a quote and after a reload from the envelope's `entry_gates` section; a gate the server says is shut holds the press off.
// ════════════════════════════════════════════════════════════════════════
import { text, prop, cls, attr, rows, element } from '../../render/paint.js';
import { itemName, monsterName } from '../widgets/bits.js';
import { whole } from '../../render/format.js';
import { BOSS_CALL_RULES, BOSS_CALL_WORDS, callFromGround, isGuarded } from '../../data/boss-calls.js';
import { MONSTERS, shownLevelOf } from '../../data/monsters.js';
import { leftWords } from '../go-ask.js';
import { callOut } from '../../session/boss-intents.js';
import { readCall } from '../../session/boss-quote.js';
import { callGateOf } from '../../session/gate-sections.js';
import { tallyOf, tallyLine, heldOn } from '../../session/tally-sections.js';
import { holdAsks } from '../armed-ask.js';
import { riskHtml, riskPress, patchRisk, actRisk, warnFirst, whileOut, riskOfRoom } from './room-risk.js';
import { titlesOf } from '../../session/character-sections.js';
import { TITLES } from '../../data/titles.js';
import { BOSS_ODDS, HUNGRY_LEVELS } from '../../data/boss-odds.js';
import { roomRiskKills } from '../../session/room-risk.js';
import { t } from '../../render/player-text.js';
import { dec, putIn } from '../../data/lang.js';

const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('hunts', { call: null, key: '', quote: null, asking: false, warned: false, fights: 1, pending: false, msg: '', party: null }, { warned: false }); SCRATCH.set(cs, s); } return s; };
/* A quote is read again on a new ground or a new party, or once this old: the room's stamina and gold may have moved on another hero. */
const QUOTE_STANDS_MS = 60000;
const S = BOSS_CALL_WORDS.series;

/* Milliseconds as minutes, the way a label says them: 2, 2.5, 10. */
const minutesOf = (ms) => { const m = ms / 60000; return dec(Number.isInteger(m) ? m : (Math.round(m * 10) / 10).toFixed(1)); };

/**
 * {Boss}, {boss} and {guard} (his adds shield him, or nothing) from the call; every number from `x`, the server's:
 * { fee, staminaMs, limitMs, n, stamina (ms), gold, covers, max, who, heroes, have, need }. A number the server has not said is left unfilled by the caller's choice of line.
 * @param {string} line
 * @param {{Boss: string, boss: string, monster: string, of: string}} call
 * @param {{fee?: number, staminaMs?: number, limitMs?: number, n?: number, stamina?: number, gold?: number, covers?: number, max?: number, who?: string|null, heroes?: number, have?: number, need?: number}} [x]
 */
export function callWords(line, call, x = {}) {
  const num = (v, words) => (Number.isFinite(v) ? words(v) : null);   // null: the {placeholder} stands
  return putIn(line, {
    Boss: call.Boss, boss: call.boss, guard: isGuarded(MONSTERS[call.monster]) ? BOSS_CALL_WORDS.warnGuard : '',
    /* the natural wins (2027-05-05-entry-gates.sql): the boss by his own name ("Rat King"), the server's count and number */
    name: monsterName(call.of), need: num(x.need, whole), have: num(x.have, whole),
    fee: num(x.fee, whole), staminaMin: num(x.staminaMs, minutesOf), minutes: num(x.limitMs, minutesOf), n: num(x.n, String),
    stamina: num(x.stamina, minutesOf), gold: num(x.gold, whole), covers: num(x.covers, String), max: num(x.max, String), heroes: num(x.heroes, String),
    who: typeof x.who === 'string' && x.who ? x.who : null,
  });
}
/* The natural wins of quote `q` for callWords: its number, and the count of `who` (a seat short of it, by the server's name) or this hero's. */
function winsFacts(q, who) {
  if (!q || !q.wins) return {};
  const seat = who ? q.wins.short.find((s) => s.name === who) : null;
  return { need: q.wins.need, ...(who ? (seat ? { have: seat.have } : {}) : { have: q.wins.have }) };
}
/* One fight's numbers of quote `q`, for callWords (and the wins its `why` names). */
const fightOf = (q) => (q ? { fee: q.price, staminaMs: q.staminaMs, limitMs: q.limitMs, max: q.maxFights, who: q.who, heroes: q.heroes,
  ...winsFacts(q, q.why === 'party_wins' ? q.who : null) } : {});

/** The words for a refusal of this call (the designer's table), or null: the status line's general reader takes the rest.
    `r` the refusal (its own `quote`, `who` and `max` are the server's); a line whose number the server did not say is not used. */
export function callRefusal(r, call) {
  const line = r && Object.hasOwn(BOSS_CALL_WORDS.refused, r.error) ? BOSS_CALL_WORDS.refused[r.error] : null;
  if (!line) return null;
  const said = callWords(line, call, { ...fightOf(r.quote || null), ...(r.who ? { who: r.who } : {}), ...(Number.isFinite(r.max) ? { max: r.max } : {}),
    ...winsFacts(r.quote || null, r.error === 'party_wins' ? r.who || (r.quote && r.quote.who) : null) });
  return /\{[a-zA-Z]+\}/.test(said) ? null : said;
}

/* A row's odds as words: the server's parts per million as a percent of at most two decimals (1,000,000 is every win). */
const oddsWords = (ppm) => (ppm >= 1000000 ? S.odds.always : S.odds.pct.replace('{pct}', dec(Math.round(ppm / 100) / 100)));

/** Is the room's lowest hero under the Level every page shows for him? The server's count and Levels (the quote's `danger`). Pure. */
export const underHim = (q, call) => { const d = q && q.danger; return !!d && d.under > 0 && d.lowest !== null && d.lowest < shownLevelOf(MONSTERS[call.of]); };

/** THE DANGER LINES for quote `q` (its `danger`, the server's reading of the room), in the order a player fixes them: Level, a tank, a healer, food.
    His Level is the one every page shows (played 2026-12-23: the Rat King was Level 16 here and Level 10 in Enemies), and a hero who has it reads no line. `lost`: the fight is likely lost (lostWith), which the Level line says. */
function dangerLines(q, call, lost) {
  const d = q && q.danger;
  if (!d) return [];
  const W = BOSS_CALL_WORDS.danger, out = [], level = shownLevelOf(MONSTERS[call.of]);
  if (lost && underHim(q, call)) out.push(W.under.replace('{Boss}', call.Boss).replace('{bossLevel}', String(level)).replace('{lowest}', String(d.lowest)));
  if (!d.tank) out.push(W.tank);
  if (!d.healer) out.push(W.healer);
  if (d.noFood > 0) out.push(d.noFood === 1 ? W.food.one : putIn(W.food.other, { n: d.noFood }));
  return out;
}

/* Why the press is off, beside it (the quote's own `why`, before anything was pressed), or null for a code with no line or a number the server did not say. */
function cantWords(q, call) {
  const line = Object.hasOwn(BOSS_CALL_WORDS.cant, q.why) ? BOSS_CALL_WORDS.cant[q.why] : null;
  const said = line ? callWords(line, call, fightOf(q)) : null;
  return said && !/\{[a-zA-Z]+\}/.test(said) ? said : null;
}

/** THE NATURAL WINS LINES (2027-05-05-entry-gates.sql, Tyler 2026-11-18): the server's count, from quote `q` or else the envelope's gate (before a
    quote and after a reload): this hero's own while it falls short ("Rat King wins: 2/10"), then each other seat that does, but the one the quote's
    own line already names. [] when the server says nothing or nobody falls short. */
function winsLines(q, gate, call) {
  const w = q && q.wins ? q.wins : gate || null;
  if (!w) return [];
  const named = q && q.why === 'party_wins' ? q.who : null;
  const out = w.have < w.need ? [callWords(BOSS_CALL_WORDS.wins, call, { have: w.have, need: w.need })] : [];
  for (const s of w.short) if (s.name !== named) out.push(callWords(BOSS_CALL_WORDS.cant.party_wins, call, { who: s.name, have: s.have, need: w.need }));
  return out;
}

/* How many fights the slider holds for quote `q`: the pick, inside the server's range. */
export const pickOf = (sc, q) => Math.max(1, Math.min(q ? q.maxFights : 1, Number.isInteger(sc.fights) ? sc.fights : 1));

export function callHtml() {
  return '<section class="hw-hd-call" aria-label="' + t('town.call_out') + '" hidden><h4 class="hw-hd-h">' + t('town.call_out') + '</h4>'
    + '<p class="hw-call-line"></p><ul class="hw-before hw-call-wins"></ul>'
    /* WHAT A WIN CAN DROP (the server's list and odds) and THE DANGER (the server's reading of the room): both stand above the press, so they are read before it */
    + '<p class="hw-call-drops-h" hidden></p><ul class="hw-call-drops"></ul>'
    + '<ul class="hw-before hw-call-danger" aria-label="' + BOSS_CALL_WORDS.danger.label + '"></ul>'
    + riskHtml('<button type="button" class="hh-tool hw-call-press" data-hs-act="call-warn"></button>', t('hunts.call_risk'))
    + '<div class="hw-confirm hw-call-warn" role="group" aria-label="' + t('town.confirm') + '"><p class="hw-confirm-q"></p><p class="hw-confirm-note hw-call-note-a"></p><p class="hw-confirm-note hw-room-note-die hw-before-line is-short"></p>'
    /* THE SLIDER: how many fights in a row, 1 to the server's top. It answers as it moves (hunts.js names `input` in its events) and sends nothing until the confirm. */
    + '<label class="hw-call-pick"><span class="hw-call-pick-l"></span>'
    + '<input type="range" class="hw-call-n" min="1" max="1" step="1" value="1" data-hs-act="call-fights">'
    + '<b class="hw-call-count"></b></label>'
    + '<ul class="hw-call-facts"><li class="hw-call-f-stamina"></li><li class="hw-call-f-cost"></li><li class="hw-call-f-limit"></li><li class="hw-call-f-pay"></li><li class="hw-call-f-task" hidden></li>'
    + '<li class="hw-call-f-total"></li><li class="hw-call-f-covers"></li><li class="hw-call-f-heroes" hidden></li><li class="hw-call-f-ends"></li></ul>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary is-on" data-hs-act="call-go"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="call-no"></button></div></div></section>';
}

/**
 * WHAT THE PAGE KNOWS OF THE CALL ON GROUND `at.hunt`, for this panel and the new interface's page (./boss-iron.js): { call, sc, v, q, gate, open }, or null on
 * a ground with no call. Asks the server once when the page opens on it. `at.shown`: also during a hunt, where the new page stands with its press off.
 */
export function readOf(ctx, at) {
  const call = callFromGround(at.hunt);
  if (!call) return null;
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const v = whileOut(at, sc);
  /* A seat taken or left moves the quote: the key changes with it, so the quote is read again at once. */
  const key = call.id + ':' + (v.party ? v.party.id + ':' + v.party.seats.length : '');
  if (sc.key !== key) { sc.key = key; sc.quote = null; sc.at = 0; sc.warned = false; sc.fights = 1; }
  sc.call = call;
  sc.party = v.party || null;
  const now = Date.now();
  /* One ask a minute, answered or not: a server that says nothing is not asked again on every repaint its own answer causes. */
  if (!sc.asking && (!v.now || at.shown) && now - sc.at > QUOTE_STANDS_MS) {
    sc.asking = true;
    sc.at = now;
    const asked = key;
    /* ...and a fight at another price is another question (armed-ask.js): the warning goes */
    readCall(ctx.account, cs, call.id).then((q) => { if (sc.key === asked) { if (sc.quote && q && q.price !== sc.quote.price) sc.warned = false; sc.quote = q; } }, () => null)
      .finally(() => { sc.asking = false; ctx.refresh('hunts'); });
  }
  const q = sc.quote;
  /* the natural wins as the envelope states them (entry_gates.calls): a gate the server says is shut holds the press off whatever an older quote said */
  const gate = callGateOf(cs, call.id);
  return { call, sc, v, q, gate, open: !!q && q.available && !v.now && !v.pending && !(gate && !gate.ok) };
}

/** Write the section for ground `at.hunt`. */
export function patchCall(det, ctx, at) {
  const box = det.querySelector('.hw-hd-call'), read = readOf(ctx, at);
  prop(box, 'hidden', !read);
  if (!read) return;
  const { call, sc, v, q, gate, open } = read;
  const one = fightOf(q);
  const free = !!q && q.price === 0;
  const said = v.now ? BOSS_CALL_WORDS.hunting : !q ? BOSS_CALL_WORDS.noQuote
    : q.available ? callWords(free ? S.eachFree : S.each, call, one) : (cantWords(q, call) || BOSS_CALL_WORDS.noQuote);
  /* No quote yet: the press names him, off, until the server has said; off, it always says why, beside it. */
  text(box.querySelector('.hw-call-line'), said);
  /* the natural wins still owed, one red line a hero, under the line that says why the press is off */
  rows(box.querySelector('.hw-call-wins'), v.now ? [] : winsLines(q, gate, call).map((line, i) => ({ k: i + ':' + line, line })), { key: (x) => x.k,
    build: () => element(box.ownerDocument, '<li class="hw-before-line is-short"></li>'), patch: (li, x) => text(li, x.line) });
  /* what a win can drop: the quote's rows, in its order, each with its odds; nothing while the server has not said */
  const drops = !v.now && q ? q.drops : [];
  const head = box.querySelector('.hw-call-drops-h');
  text(head, drops.length ? S.dropsHead : '');
  prop(head, 'hidden', !drops.length);
  rows(box.querySelector('.hw-call-drops'), drops, { key: (x) => x.item,
    build: () => element(box.ownerDocument, '<li class="hw-call-drop"><b></b><span></span></li>'),
    patch: (li, x) => { text(li.querySelector('b'), itemName(x.item)); text(li.querySelector('span'), oddsWords(x.ppm)); } });
  /* the danger: one red line a fact, above the press and still there while the slider shows */
  /* ...and the room's Risk with what it means (room-risk.js), said whatever the quote says */
  const r = patchRisk(box, ctx, { room: call.hunt, sc, party: v.party, now: v.now, off: v.pending });
  rows(box.querySelector('.hw-call-danger'), v.now ? [] : dangerLines(q, call, lostNow(ctx, v.party, q, call)), { key: (x) => x,
    build: () => element(box.ownerDocument, '<li class="hw-before-line is-short"></li>'), patch: (li, x) => text(li, x) });
  const press = box.querySelector('.hw-call-press');
  text(press, callWords(BOSS_CALL_WORDS.press, call));
  prop(press, 'disabled', !open);
  prop(press, 'hidden', sc.warned && open);
  const warn = box.querySelector('.hw-call-warn');
  cls(warn, 'is-on', sc.warned && open);
  if (sc.warned && open) {
    const n = pickOf(sc, q);
    /* the picked count's bill: the server's own entry for it */
    const bill = { ...one, n, stamina: q.totals.staminaMs[n - 1], gold: q.totals.fee[n - 1], covers: q.covers };
    text(warn.querySelector('.hw-confirm-q'), callWords(BOSS_CALL_WORDS.warnTitle, call));
    text(warn.querySelector('.hw-call-note-a'), callWords(BOSS_CALL_WORDS.warn[0], call).replace('{ends}', r.safe ? BOSS_CALL_WORDS.warnEnds.falls : BOSS_CALL_WORDS.warnEnds.dies));
    text(warn.querySelector('.hw-room-note-die'), r.lines.join('\n'));
    cls(warn.querySelector('.hw-room-note-die'), 'is-short', !r.safe);
    text(warn.querySelector('.hw-call-pick-l'), S.pick);
    const slider = warn.querySelector('.hw-call-n');
    attr(slider, 'max', String(q.maxFights));
    attr(slider, 'aria-label', S.pick);
    attr(slider, 'aria-valuetext', callWords(S.fights, call, bill));
    if (Number(slider.value) !== n) slider.value = String(n);
    text(warn.querySelector('.hw-call-count'), callWords(S.fights, call, bill));
    text(warn.querySelector('.hw-call-f-stamina'), callWords(S.stamina, call, bill));
    text(warn.querySelector('.hw-call-f-cost'), callWords(free ? S.costFree : S.cost, call, bill));
    text(warn.querySelector('.hw-call-f-limit'), callWords(S.limit, call, bill));
    text(warn.querySelector('.hw-call-f-pay'), S.drops + '. ' + S.none + '.');
    /* Tamsin's task on him, the server's count: a win adds one to it (1943-tally-called-wins.sql), so the count to pick is in sight */
    const task = heldOn(tallyOf(ctx.character), call.hunt).find((x) => !x.done), taskLi = warn.querySelector('.hw-call-f-task');
    prop(taskLi, 'hidden', !task);
    text(taskLi, task ? putIn(S.task, { task: tallyLine(task) }) : '');
    text(warn.querySelector('.hw-call-f-total'), callWords(bill.gold === 0 ? S.totalFree : S.total, call, bill));
    text(warn.querySelector('.hw-call-f-covers'), callWords(q.covers === 0 ? S.covers.none : q.covers === 1 ? S.covers.one : S.covers.other, call, bill));
    const heroes = warn.querySelector('.hw-call-f-heroes');
    prop(heroes, 'hidden', !(q.heroes > 1));
    text(heroes, q.heroes > 1 ? callWords(S.heroes, call, bill) : '');
    text(warn.querySelector('.hw-call-f-ends'), r.safe ? S.endsFalls : S.ends);
    text(warn.querySelector('[data-hs-act="call-go"]'), callWords(n === 1 ? S.confirmOne : S.confirm, call, bill));
    text(warn.querySelector('[data-hs-act="call-no"]'), BOSS_CALL_WORDS.cancel);
  }
}

/* the shape of a room for ../../data/boss-odds.js */
const shapeOf = (d, heroes) => (heroes < 2 ? 'alone' : d.tank && d.healer ? (heroes < 4 ? 'small' : 'full') : d.tank ? 'noHealer' : d.healer ? 'noTank' : 'neither');
/** Has this hero beaten him in his hall before (the title only that win gives, the server's count)? */
export const wonBefore = (cs, call) => { const all = titlesOf(cs), id = Object.keys(TITLES).find((k) => TITLES[k].monsters.includes(call.monster)), r = all && all.rows.find((x) => x.id === id); return !!r && r.have > 0; };
/** Is the fight likely lost? The server's reading of the room `q` (its lowest Level, tank, healer, bars with no food) against what parties of that shape won
    in played fights, on `risk`, `heroes` strong. A party with a tank and a healer whose hero has won it before (`won`) is not told so. Pure. */
export function lostWith(q, call, { risk, heroes, won = false }) {
  const d = q && q.danger, need = levelNeeded(q, call, { risk, heroes });
  return need !== null && d.lowest !== null && !(won && d.tank && d.healer) && d.lowest < need;
}
/** The Level the lowest hero of such a party needs for a fair chance (Infinity: no Level played was enough), or null when the server said nothing of the room. Pure. */
export function levelNeeded(q, call, { risk, heroes }) {
  const d = q && q.danger, odds = BOSS_ODDS[call.id];
  return !d || !odds ? null : odds[roomRiskKills(risk) ? 'bold' : 'safe'][shapeOf(d, heroes)] + (d.noFood > 0 ? HUNGRY_LEVELS : 0);
}
/* the hero on screen and its party, as the two above read them */
const roomNow = (ctx, party, call) => ({ risk: riskOfRoom(ctx, party, call.hunt), heroes: party ? party.seats.length : 1, won: wonBefore(ctx.character, call) });
/** Is it likely lost for them now? And the Level they need when it is, else null. */
export const lostNow = (ctx, party, q, call) => lostWith(q, call, roomNow(ctx, party, call));
export const needNow = (ctx, party, q, call) => (lostNow(ctx, party, q, call) ? levelNeeded(q, call, roomNow(ctx, party, call)) : null);
/** Does Call Out ask before it goes (the new interface's page)? On a Risk that can kill, or into a fight likely lost; else one press goes. */
export const asksCall = (ctx, sc) => roomRiskKills(riskOfRoom(ctx, sc.party, sc.call.hunt)) || lostNow(ctx, sc.party, sc.quote, sc.call);

/**
 * The section's presses. `run(send, busy, done)` is hunts.js's: the status line, the setup Go as chose, the close on a hunt under way.
 * `el` the control pressed (the slider's own value is the count). Answers true when the action was this section's.
 */
export function actCall(ctx, action, repaint, run, el) {
  if (!['call-warn', 'call-no', 'call-go', 'call-now', 'call-fights'].includes(action) && !riskPress(action, el, false)) return false;
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const room = sc.call ? sc.call.hunt : null;
  if (action === 'room-risk') { actRisk(ctx, sc, repaint, el, room); return true; }
  /* one press that goes (the new page draws it only where nothing is asked): a danger that came since is asked about all the same */
  const goes = action === 'call-now' && !!sc.call && !asksCall(ctx, sc);
  if (action === 'call-warn' || (action === 'call-now' && !goes)) { warnFirst(ctx, sc, repaint, room, sc.party); return true; }
  if (action === 'call-no') { sc.warned = false; repaint(); return true; }
  if (action === 'call-fights') {
    /* the slider's pick: display scratch until the confirm sends it; held to the server's range here, bounded again there */
    const n = el ? Math.floor(Number(el.value)) : NaN;
    if (Number.isFinite(n)) { sc.fights = Math.max(1, Math.min(sc.quote ? sc.quote.maxFights : 1, n)); if (sc.warned) sc.warned = Number(sc.warned) + 1; repaint(); }
    return true;
  }
  const { call, quote } = sc;
  if (!call || !quote || !quote.available || !(sc.warned || goes) || sc.pending) return true;   // ...only while the question is up
  const n = pickOf(sc, quote);
  sc.warned = false; sc.out = true;   // what it told stands while the Start waits for the friends told (room-risk.js)
  const answered = quote.alone ? BOSS_CALL_WORDS.answered.alone : BOSS_CALL_WORDS.answered.party;
  run((told) => callOut(ctx.account, cs, call.id, n, quote.price, told), callWords(BOSS_CALL_WORDS.calling, call), (r) => [callWords(answered, call), leftWords(r, true)].filter(Boolean).join('. '))
    .then((r) => { sc.out = false; if (r && r.quote) sc.quote = r.quote; else sc.at = 0; repaint(); });
  return true;
}
