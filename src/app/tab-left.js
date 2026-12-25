// src/app/tab-left.js — THE TAB LEFT OPEN (Tyler 2026-12-07: "I clicked back to the browser that was running my game... I don't know where to look"):
// the window's focus gone with the page still showing is the player looking elsewhere, its focus back the return (src/shell/alerts.js attend: a hunt
// that ended meanwhile is the one card, as after a closed tab). Display only.
//
// A GLANCE AWAY READS NOTHING (2026-12-24, server cost). Every click on another window and back read every hero whole, and those reads were most of
// hr_load, itself the largest cost an open page put on the database (live, Dec 24: 209 of an hour's 233). The page never stopped listening: the
// viewed hero's own asks went on and an unviewed one's news is pushed the moment it lands (hr_frame_news). So a return inside GLANCE_MS is
// judged on what the page holds; a longer one reads afresh, a dropped push healed with it.

export const GLANCE_MS = 60000;
/** @param {Window} win @param {() => any} alertsNow the account's alerts, or null @param {() => any} accountNow the account, or null @param {() => number} [now] */
export function watchTabLeft(win, alertsNow, accountNow, now = () => Date.now()) {
  let away = false, since = 0;
  win.addEventListener('blur', () => { const a = alertsNow(); if (!a) return; if (!away) since = now(); away = true; a.attend(false); });
  /* back after a while: every open hero read afresh first (one hr_load each: the heroes not on screen stream nothing), so the card tells the server's now */
  win.addEventListener('focus', () => {
    const a = alertsNow(), account = accountNow();
    if (!a || !account || !away) return;
    away = false;
    const gone = now() - since;
    if (gone >= 0 && gone < GLANCE_MS) { a.attend(true); return; }   // a clock set back reads, as a long absence does
    Promise.all(account.characters().map((cs) => cs.load(null).catch(() => false))).then(() => { if (alertsNow() === a) a.attend(true); });
  });
}
