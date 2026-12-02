// ════════════════════════════════════════════════════════════════════════
// src/shell/armed-ask.js — A CONFIRM SPOKEN ON A WINDOW'S MESSAGE LINE STANDS ONLY WHILE ITS WORDS DO.
//
// QA pass 9 F1 (P1): Enter's "Press Enter anyway to go" was kept as a flag beside the line that said it. The window closed, the line went, the
// flag stayed, and one press of "Enter with party" walked a Level 10 into Level 70 and killed it. A warning that is not on screen was never
// given. So a two-press confirm that asks in `sc.msg` (a window's scratch, shown on its .hh-intent-msg or the line `sc.msgAt` names) keeps the
// WORDS it asked with, and is answered only while those very words are the line's: a newer answer, a line that aged out
// (intent-words.js ANSWER_STANDS_MS), another pick that cleared it, each take the ask with them. One thing to forget, never two.
//   armAsk(sc, key, words, at)  ask `key` in `words` on the line (`at`: the line the press was on, inventory/actions.js say)
//   askStands(sc, key)          the next press of `key` is the answer: it was asked, and its words still stand
//   dropAsk(sc)                 forget the ask, and take its words down if they are still the line's
// A confirm that draws its question from its own state (a panel with its yes, a button that reads "Delete it?") needs none of this.
// PURE over the scratch: no DOM, no clock.
// ════════════════════════════════════════════════════════════════════════

/** Ask `key`: its words go on the window's line, and are what keeps it asked. */
export function armAsk(sc, key, words, at) {
  sc.msg = words;
  if (at !== undefined) sc.msgAt = at;
  sc.asked = { key, words, at: at === undefined ? null : at };
}

/** Was `key` asked, with its words still on the line? */
export function askStands(sc, key) {
  const a = sc.asked;
  return !!a && a.key === key && !!a.words && sc.msg === a.words && (a.at === null || sc.msgAt === a.at);
}

/** Forget the ask; its words leave the line with it (a newer line stays). */
export function dropAsk(sc) {
  if (sc.asked && sc.msg === sc.asked.words) sc.msg = '';
  sc.asked = null;
}
