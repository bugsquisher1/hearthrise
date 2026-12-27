// ════════════════════════════════════════════════════════════════════════
// src/shell/town-criers.js — THE TOWN CRIERS' CLOCK: WHO CALLS OUT WHAT, AND WHEN.
//
// Tyler 2026-11-11: NPCs that yell tips in chat periodically (in Global since there is no Local tab, GR-69). The rows are
// src/data/town-criers.js; the facts a line keys on are the server's projection
// (src/session/crier-facts.js). While the viewed hero stands in town and the
// page is showing, the clock looks every tickMs and, once the gaps have passed
// (CRIER_CLOCK and the crier's own everyMs), puts ONE line into the chat's Global
// tab as a named speaker with a link that opens the place (src/shell/goto.js).
// Never two in a row from the same crier; a line that can't wait goes first, then
// the one this device has heard the fewest times (HEARD_KEY, so a reload carries on
// through the tips and never starts them over: Tyler 2026-12-23, it only ever talked
// about Blessings), a tie by lot; a line is said once while its situation stands (factMark). Quiet while a hunt is viewed, and quiet when "Show tips" is off
// (src/data/tips.js, the player's switch for every hero) or the Town Crier is muted (CRIER_SHOWN). A line is this client's and
// display-only: it is never sent to the server and no other player sees it
// (ChatStore.tell), and nothing here gates or spends anything.
// Loaded by an import() after sign-in (src/shell/watch-doors.js), never on the town's load: the first line is 40 s off (SITE-10).
//   lineFact(line, facts)                the fact the line stands on for this hero, or false
//   pickCry(criers, facts, clock, now)   the pure pick: { crier, line } or null
//   crierTarget(crier, line, fact)       the link's goto target, from the stand
//   mountTownCriers(win, account, o)     the clock; o.timers / o.now / o.hidden for a test
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/criers.js';
import { TOWN_CRIERS, CRIER_CLOCK, POINTER } from '../data/town-criers.js';
import { STATION_BY_ID } from '../data/world/stations.js';
import { TIPS } from '../data/tips.js';
import { CRIER_SHOWN } from '../data/play-switches.js';
import { crierFactsOf } from '../session/crier-facts.js';
import { gmOf } from '../session/character-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { switchOn } from '../session/player-switch.js';
import { npcLine } from '../social/chat-lines.js';
import { t } from '../render/player-text.js';
import { BLESSING } from '../data/blessings.js';
import { BOSS_CALLS } from '../data/boss-calls.js';
import { PAY, RISKS } from '../data/danger.js';
import { TALENT_RESET } from '../data/talent-reset.js';

/** The numbers the lines say, each from its own system's row, so a crier and the screen it points to never say two. `hours` is the one typed
    here: src/core/farm.js WATER_WINDOW_H loads with the Farm, never on the town's load (tests/town-criers.mjs TC-10 holds the two equal). */
export const NUMBERS = Object.freeze({
  cut: Math.round(BLESSING.cutPm / 10), bless_level: BLESSING.freeUntilLevel, finds: Math.round((RISKS.bold.findPm - 1000) / 10),
  coop: Math.round(PAY.friendPay * 100), talent_level: TALENT_RESET.freeUntilLevel, hours: 2, wins: BOSS_CALLS.rat_king.wins,
});

/* How often this device has heard each line: { 'crier/line': times }. A display aid: lost, the tips start over. */
const HEARD_KEY = 'hr-crier-heard';
const store = () => globalThis.HearthriseStorage || null;
function heard() {
  const s = store(), v = s && typeof s.getJSON === 'function' ? s.getJSON(HEARD_KEY, null) : null, out = {};
  if (v && typeof v === 'object') for (const c of TOWN_CRIERS) for (const l of c.lines) { const n = v[c.id + '/' + l.id]; if (Number.isSafeInteger(n) && n > 0) out[c.id + '/' + l.id] = n; }
  return out;
}

/** The fact `line` stands on for this hero, or false: its `when`, inside its Levels. */
export const lineFact = (line, facts) => (facts && !(facts.level < line.from) && !(facts.level >= line.below) && facts[line.when]) || false;

/** The goto target of a line: its own window (`win`), or its `at` station (else the crier's stand), on its tab (`tab`, or the fact's `tabOf` field), at its row (`find`). */
export function crierTarget(crier, line, fact) {
  if (line.win) return { win: line.win, tab: line.tab || null, find: line.find || null };
  const st = STATION_BY_ID[line.at || crier.stand];
  const opens = st && st.opens;
  if (!opens) return null;
  const tab = line.tab || (line.tabOf && fact && typeof fact === 'object' ? fact[line.tabOf] || null : null);
  return opens.open === 'window' ? { win: opens.window, tab, find: line.find || null } : null;
}

/** A fact's situation as a mark: its words (a task's label, ground and hunt), never a number that counts on (her task's kills), so a line said
    of one task is not said again as its count moves, and is said of the next. A plain fact is 'on'. Pure. */
export function factMark(fact) {
  if (!fact || typeof fact !== 'object') return 'on';
  return JSON.stringify(Object.keys(fact).sort().filter((k) => typeof fact[k] === 'string').map((k) => [k, fact[k]]));
}

/**
 * The pure pick. `clock`: { lastCrier, lastAt, saidAt: { crierId: ms }, said: { 'crier/line': n }, told: { 'crier/line': the factMark
 * it was said under }, started: ms the hero was first seen in town }. A line told under its fact's mark is not said again until that
 * fact goes (mountTownCriers forgets it) or its mark moves. `rand` breaks a tie. Null when nothing is due or no line fits the facts.
 */
export function pickCry(criers, facts, clock, now, rand = Math.random) {
  if (!facts) return null;
  const gap = clock.lastAt === null ? CRIER_CLOCK.firstMs : CRIER_CLOCK.everyMs;
  if (now - (clock.lastAt === null ? clock.started : clock.lastAt) < gap) return null;
  /* the turn goes round from the crier after the last one, so the last one is last in line */
  const from = criers.findIndex((c) => c.id === clock.lastCrier);
  const turn = from < 0 ? criers.slice() : criers.slice(from + 1).concat(criers.slice(0, from + 1));
  const fits = [];
  for (const crier of turn) {
    const at = clock.saidAt[crier.id];
    if (Number.isFinite(at) && now - at < crier.everyMs) continue;
    for (const line of crier.lines) {
      const fact = lineFact(line, facts), key = crier.id + '/' + line.id;
      if (line.when === POINTER && clock.lastAt !== null && now - clock.lastAt < CRIER_CLOCK.pointerMs) continue;
      /* A TIP IS SAID ONCE WHILE ITS SITUATION STANDS (QA pass 16 A: the Blessing line three times in one sitting) */
      if (fact && !(clock.told && clock.told[key] === factMark(fact))) fits.push({ crier, line, fact, n: clock.said[key] || 0 });
    }
  }
  /* never two in a row from the same crier while another has a line; then a line that can't wait, then the one said the fewest times. Of those the crier whose turn it is speaks, a line by lot */
  const others = fits.filter((f) => f.crier.id !== clock.lastCrier);
  const pool = others.length ? others : fits;
  const urgent = pool.filter((f) => f.line.first), first = urgent.length ? urgent : pool;
  const least = Math.min(...first.map((f) => f.n)), even = first.filter((f) => f.n === least), tied = even.filter((f) => f.crier === even[0].crier);
  const best = tied.length ? tied[Math.min(tied.length - 1, Math.floor(rand() * tied.length))] : null;
  return best ? { crier: best.crier, line: best.line, fact: best.fact } : null;
}

/** The chat line for a pick: the words from the text home, the link to the place. `at`: the player's clock (ms). */
export function cryLine(pick, at, n, o = {}) {
  const vars = { ...(pick.fact && typeof pick.fact === 'object' ? pick.fact : {}), ...NUMBERS };
  /** @type {{ text: string, goto?: any }[]} */
  const parts = [{ text: t('criers.say_' + pick.line.id, vars) }];
  const target = crierTarget(pick.crier, pick.line, pick.fact);
  if (target) parts.push({ text: ' ' }, { text: t('criers.go_' + pick.line.id, vars), goto: target });
  return npcLine('crier:' + pick.crier.id + ':' + pick.line.id + ':' + n, pick.crier.name, parts, at, o);
}

/**
 * Mount the clock once per signed-in page. `o.timers`: { setTimer, clearTimer } (setInterval's shape), `o.now` the clock (ms),
 * `o.hidden` whether the page is hidden, `o.rand` the lot between lines heard as often. @returns {{ destroy(): void, tick?: () => void }}
 */
/** @param {*} win @param {*} account @param {{ timers?: { setTimer?: Function, clearTimer?: Function }, now?: () => number, hidden?: () => boolean, rand?: () => number }} [o] */
export function mountTownCriers(win, account, o = {}) {
  const set = o.timers && o.timers.setTimer ? o.timers.setTimer : (fn, ms) => win.setInterval(fn, ms);
  const clear = o.timers && o.timers.clearTimer ? o.timers.clearTimer : (h) => win.clearInterval(h);
  const now = o.now || (() => Date.now());
  const hidden = o.hidden || (() => !!win.document && win.document.hidden === true);
  const clock = { lastCrier: null, lastAt: null, saidAt: {}, said: heard(), told: {}, started: null };
  let n = 0;
  const viewed = () => (account.viewed !== null && account.viewed !== undefined ? account.character(account.viewed) : null);
  /* A LINE GOES WITH WHAT IT SPOKE OF (playtest loop 2026-12-20: "You still have a task of mine open" stood over the chat for 19 minutes after the
     task was paid): once the hero it was said to no longer has that situation, in a hunt too. Another hero viewed keeps it. */
  const shown = new Map();   // line key -> { id, mark, slot }
  function takeBack(cs) {
    const chat = account.social && account.social.chat, facts = cs && cs.record && shown.size ? crierFactsOf(cs) : null;
    if (!facts || !chat || typeof chat.untell !== 'function') return;
    for (const [key, s] of shown) {
      const line = TOWN_CRIERS.flatMap((c) => c.lines.map((l) => ({ key: c.id + '/' + l.id, line: l }))).find((l) => l.key === key), fact = line && lineFact(line.line, facts);
      if (s.slot !== cs.slot || (fact && factMark(fact) === s.mark)) continue;
      chat.untell('global', s.id);
      shown.delete(key);
    }
  }
  function tick() {
    const cs = viewed();
    const h = cs ? huntOf(cs) : null;
    takeBack(cs);
    /* in town, on a showing page, with tips on and the Town Crier not muted: else the clock holds, and a hero back from a hunt starts the first gap again */
    if (!cs || !cs.record || gmOf(cs) || hidden() || (h && !h.ended) || !switchOn(account.characters(), TIPS) || !switchOn(account.characters(), CRIER_SHOWN)) { clock.started = null; return; }
    const at = now();
    if (clock.started === null) clock.started = at;
    const social = account.social;
    if (!social || !social.chat || typeof social.chat.tell !== 'function') return;
    const facts = crierFactsOf(cs);
    /* a situation that has passed lets its line be said again when it comes back (a Blessing that ran out, a new task) */
    if (facts) for (const c of TOWN_CRIERS) for (const l of c.lines) if (!lineFact(l, facts)) delete clock.told[c.id + '/' + l.id];
    const pick = pickCry(TOWN_CRIERS, facts, clock, at, o.rand);
    if (!pick) return;
    clock.lastCrier = pick.crier.id;
    clock.lastAt = at;
    clock.saidAt[pick.crier.id] = at;
    const key = pick.crier.id + '/' + pick.line.id;
    clock.said[key] = (clock.said[key] || 0) + 1;
    clock.told[key] = factMark(pick.fact);
    const kept = store();
    if (kept && typeof kept.setJSON === 'function') kept.setJSON(HEARD_KEY, clock.said);
    const line = cryLine(pick, at, ++n);
    if (shown.has(key) && typeof social.chat.untell === 'function') social.chat.untell('global', shown.get(key).id);   // the same line again: one copy
    shown.set(key, { id: line.id, mark: factMark(pick.fact), slot: cs.slot });
    social.chat.tell('global', line);
  }
  const timer = set(tick, CRIER_CLOCK.tickMs);
  return { destroy() { clear(timer); }, tick };
}
