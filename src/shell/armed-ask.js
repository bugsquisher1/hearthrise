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
//   armTold(sc, ask, r)         an ask that had to tell someone first (hr_hunt_party_warn): asked only if `r`, the server's answer, says it was
//   dropAsk(sc)                 forget the ask, and take its words down if they are still the line's
//   asksFirst(sc, ask, at)      one press: true when it only asked `ask` ({ key, words }, or null: nothing to ask), false when it may go
// LEAVING ENDS IT (QA pass 10 F4: the Shop's "Buy for 53,616 gp" and Bless all, and the bag's two-hand Equip, stood across a close and a reopen,
// one press from paying; their words came back with them, so the rule above passed it). Every confirm of every window, spoken or drawn, is held
// under its window's id, and the shell ends what a window holds as it closes, shows another page in its place, or the hero on screen changes
// (shell.js): the next opening asks again. A confirm drawn from its own state keeps the question it asked too, and a patch whose question moved
// (its price, its target) drops it.
//   holdAsks(win, sc, rest)     `sc` is a scratch window `win` asks from; `rest` its drawn confirms, each at nothing asked
//   leaveAsks(win)              the window was left: every ask it holds ends
//   followAsks(wm)              the shell's mount: every window left from now on; answers the unmount, which leaves them all
// A DOUBLE-CLICK ANSWERS NOTHING (F15): the press that answers is a press of its own, for every control at once (press-ack.js).
// No DOM, no clock.
// ════════════════════════════════════════════════════════════════════════

/** Ask `key`: its words go on the window's line, and are what keeps it asked. */
export function armAsk(sc, key, words, at) {
  sc.msg = words;
  if (at !== undefined) sc.msgAt = at;
  sc.asked = { key, words, at: at === undefined ? null : at };
}

/** AN ASK THAT TELLS SOMEONE FIRST STANDS ONLY ONCE THEY WERE TOLD (a leader's far pick): `r` is the telling's answer, its words are the line's already. Refused
    or lost (a rate limit, the network), the line says why, nothing is asked, and the next press asks and tells again. */
export function armTold(sc, ask, r) {
  if (r && r.ok) armAsk(sc, ask.key, sc.msg);
}

/** Was `key` asked, with its words still on the line? */
export function askStands(sc, key) {
  const a = sc.asked;
  return !!a && a.key === key && !!a.words && sc.msg === a.words && (a.at === null || sc.msgAt === a.at);
}

/** Is some ask still asked, its words still on the line? */
export const askUp = (sc) => !!sc.asked && askStands(sc, sc.asked.key);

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

const HELD = new Map();   // a window's id -> the scratches it asks from: Map(scratch -> its drawn confirms at nothing asked)

/** `sc` asks in window `win`. Answers `sc`. */
export function holdAsks(win, sc, rest = {}) {
  if (!HELD.has(win)) HELD.set(win, new Map());
  HELD.get(win).set(sc, rest);
  return sc;
}

/** Window `win` was left: nothing it asked is asked any more, for any hero. */
export function leaveAsks(win) {
  for (const [sc, rest] of HELD.get(win) || []) {
    dropAsk(sc);
    Object.assign(sc, rest);
  }
}

/** Follow the windows of one shell (window-manager.js): one that closes, or that shows a page in its place, was left; the unmount (a hero switch, a sign-out) leaves
    every one. Answers the unmount. */
export function followAsks(wm) {
  let was = new Set();
  const left = (now) => { for (const id of was) if (!now.has(id)) leaveAsks(id); was = now; };
  const off = wm.subscribe(() => left(new Set(wm.openIds().filter((id) => !wm.pageIn(id)))));
  return () => { off(); left(new Set()); };
}
