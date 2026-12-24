// ════════════════════════════════════════════════════════════════════════
// src/shell/armed-ask.js — A CONFIRM STANDS ONLY WHILE ITS WORDS DO, AND ONLY IN THE OPENING IT WAS ASKED IN.
//
// QA pass 9 F1 (P1): Enter's "Press Enter anyway to go" was kept as a flag beside the line that said it. The window closed, the line went, the
// flag stayed, and one press of "Enter with party" walked a Level 10 into Level 70 and killed it. A warning that is not on screen was never
// given. So a two-press confirm that asks in `sc.msg` (a window's scratch, shown on its .hh-intent-msg or the line `sc.msgAt` names) keeps the
// WORDS it asked with, and is answered only while those very words are the line's: a newer answer, a line that aged out
// (intent-words.js ANSWER_STANDS_MS), another pick that cleared it, each take the ask with them. One thing to forget, never two.
//   armAsk(sc, key, words, at)  ask `key` in `words` on the line (`at`: the line the press was on, inventory/actions.js say)
//   askStands(sc, key)          the next press of `key` is the answer: it was asked, and its words still stand
//   askUp(sc)                   some ask stands now (the button reads its answer)
//   armTold(sc, ask, r, cs, back)  an ask that had to tell someone first (hr_hunt_party_warn): asked only if `r`, the server's answer, says it was;
//                               `back` takes `cs`'s telling back once the ask has ended and no newer telling of its took its place (ageAsks)
//   dropAsk(sc)                 forget the ask, and take its words down if they are still the line's
//   asksFirst(sc, ask, at)      one press: true when it only asked `ask` ({ key, words }, or null: nothing to ask), false when it may go
// LEAVING ENDS IT (QA pass 10 F4: the Shop's "Buy for 53,616 gp" and Bless all, and the bag's two-hand Equip, stood across a close and a reopen,
// one press from paying; their words came back with them, so the rule above passed it). Every confirm of every window, spoken or drawn, is held
// under its window's id, and the shell ends what a window holds as it closes, shows another page in its place, or the hero on screen changes
// (shell.js): the next opening asks again. A confirm drawn from its own state keeps the question it asked too, and a patch whose question moved
// (its price, its target) drops it.
//   holdAsks(win, sc, rest, open)  `sc` is a scratch window `win` asks from; `rest` its drawn confirms, each at nothing asked; `open` what else ends as
//                               the window is left and never by age: what it is open on
//   leaveAsks(win)              the window was left: every ask it holds ends
//   forgetSaid(win)             ...and what it answered: a window opened again says nothing old (the new interface; town review: Storage still said the last deposit)
//   followAsks(wm, forgets)     the shell's mount: every window left from now on; answers the unmount, which leaves them all
// ONE AGE FOR ALL (QA pass 11 F4, designer, 12-targets 18: Enter anyway stood 14 s in Hunts and 49 s on the end card, the 53,616 gp block 35 s, Disband 10 s): a question
// nobody answers in ASK_STANDS_MS is asked no more, and its button is its first words again, wherever it stands. An answer line stands as long (intent-words.js).
//   ageAsks(now)                the shell's display tick and every press: ends what has stood too long (a purchase in flight is no question); true when one ended
// A DOUBLE-CLICK ANSWERS NOTHING (F15): the press that answers is a press of its own, for every control at once (press-ack.js).
// No DOM, no clock: `now` is the shell's.
// ════════════════════════════════════════════════════════════════════════

/** How long a question, and an answer line, stands unanswered. */
export const ASK_STANDS_MS = 30000;

/** Ask `key`: its words go on the window's line, and are what keeps it asked. */
export function armAsk(sc, key, words, at) {
  sc.msg = words;
  if (at !== undefined) sc.msgAt = at;
  sc.asked = { key, words, at: at === undefined ? null : at };
}

/** AN ASK THAT TELLS SOMEONE FIRST STANDS ONLY ONCE THEY WERE TOLD (a leader's far pick): `r` is the telling's answer, its words are the line's already. Refused
    or lost (a rate limit, the network), the line says why, nothing is asked, and the next press asks and tells again. WHAT IT TOLD ENDS WITH IT: the seats read the
    far pick until `back` (1115-far-pick-taken-back.sql), once the ask is over by any way out (aged, another ground, a closed window, a press that went nowhere). */
export function armTold(sc, ask, r, cs, back) {
  if (r && r.ok) armAsk(sc, ask.key, sc.msg);
  if (!r || !r.ok || !back) return;
  tell(sc, cs, { key: ask.key }, back);
}

const TOLD = new WeakMap();   // a leader's session -> its newest telling: an older one, of any window, takes nothing back
/** How long a told ask has been over before its telling is taken back: a changed pick or Risk asks and tells again at once, which is one party verb and not two. */
export const TOLD_BACK_MS = 2000;

/** ...and what a DRAWN confirm told (a boss panel's, windows/room-risk.js: its own `up()` says it stands; nothing is asked on the line) ends with it the same way. */
export function toldDrawn(sc, cs, up, back) {
  tell(sc, cs, { key: null, up }, back);
}

/* `sc`'s telling, its leader's newest. */
function tell(sc, cs, ask, back) {
  const told = Object.assign(ask, { gone: 0, back: () => { if (TOLD.get(cs) === told) back(); } });
  TOLD.set(cs, told);
  sc.told = told;
}

/* One scratch's telling at `now`: taken back once its ask has been over TOLD_BACK_MS. */
function toldBack(sc, now) {
  const { told } = sc;
  if (told.up && told.up()) { told.gone = 0; return; }
  if (askStands(sc, told.key)) told.gone = 0;
  else if (!told.gone) told.gone = now;
  else if (now - told.gone >= TOLD_BACK_MS) { sc.told = null; told.back(); }
}

/** Was `key` asked, with its words still on the line? */
export function askStands(sc, key) {
  const a = sc.asked;
  return !!a && a.key === key && !!a.words && sc.msg === a.words && (a.at === null || sc.msgAt === a.at);
}

/** Is some ask still asked, its words still on the line? */
export const askUp = (sc) => !!sc.asked && askStands(sc, sc.asked.key);
/** ...one of the asks whose keys begin with `lead` (Rejoin's, whose key holds the Risk it named: a Risk that rose since is asked again)? */
export const askUpOf = (sc, lead) => askUp(sc) && sc.asked.key.startsWith(lead);

/** Forget the ask; its words leave the line with it (a newer line stays). */
export function dropAsk(sc) {
  if (sc.asked && sc.msg === sc.asked.words) sc.msg = '';
  sc.asked = null;
}

/** One press with `ask` ({ key, words }, or null) in its way: true when it asked just now, false when it may go (nothing to ask, or this is the answer). */
export function asksFirst(sc, ask, at) {
  if (!ask || askStands(sc, ask.key)) { dropAsk(sc); return false; }
  armAsk(sc, ask.key, ask.words, at);
  return true;
}

const OPEN = new WeakMap();   // a scratch -> what ends with its window and has no age (holdAsks `open`)
const HELD = new Map();   // a window's id -> the scratches it asks from: Map(scratch -> its drawn confirms at nothing asked)

/** `sc` asks in window `win`. Answers `sc`. */
export function holdAsks(win, sc, rest = {}, open = null) {
  if (!HELD.has(win)) HELD.set(win, new Map());
  HELD.get(win).set(sc, rest);
  if (open) OPEN.set(sc, open);
  return sc;
}

/** Window `win` was left: nothing it asked is asked any more, for any hero. */
export function leaveAsks(win) {
  for (const [sc, rest] of HELD.get(win) || []) {
    dropAsk(sc);
    Object.assign(sc, rest);
    Object.assign(sc, OPEN.get(sc));
  }
}

/** The answers window `win` holds leave with it; one still on its way is said when the window opens again. */
export function forgetSaid(win) {
  for (const sc of (HELD.get(win) || new Map()).keys()) if (!sc.pending && sc.msg) sc.msg = '';
}

/* When each question was first seen up: a spoken ask by its own object, a drawn one by its scratch, key and value (a new value is a new question). */
const SPOKEN = new WeakMap();
const DRAWN = new WeakMap();
const old = (at, now) => now - at >= ASK_STANDS_MS;

/** Every question up at `now` (ms): one that has stood ASK_STANDS_MS ends, its words and its button's with it. True when one ended. */
export function ageAsks(now) {
  let ended = false;
  for (const held of HELD.values()) for (const [sc, rest] of held) {
    if (sc.pending) continue;
    if (sc.asked) {
      if (!SPOKEN.has(sc.asked)) SPOKEN.set(sc.asked, now);
      else if (old(SPOKEN.get(sc.asked), now)) { dropAsk(sc); ended = true; }
    }
    if (sc.told) toldBack(sc, now);
    for (const k of Object.keys(rest)) {
      let seen = DRAWN.get(sc);
      if (!seen) { seen = new Map(); DRAWN.set(sc, seen); }
      const up = seen.get(k);
      if (sc[k] === rest[k]) seen.delete(k);
      else if (!up || up.v !== sc[k]) seen.set(k, { v: sc[k], at: now });
      else if (old(up.at, now)) { sc[k] = rest[k]; seen.delete(k); ended = true; }
    }
  }
  return ended;
}

/** Follow the windows of one shell (window-manager.js): one that closes, or that shows a page in its place, was left; the unmount (a hero switch, a sign-out) leaves
    every one. `forgets()`: its answers go too (forgetSaid). Answers the unmount. */
export function followAsks(wm, forgets = () => false) {
  let was = new Set();
  const left = (now) => { for (const id of was) if (!now.has(id)) { leaveAsks(id); if (forgets()) forgetSaid(id); } was = now; };
  const off = wm.subscribe(() => left(new Set(wm.openIds().filter((id) => !wm.pageIn(id)))));
  return () => { off(); left(new Set()); };
}
