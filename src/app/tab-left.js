// src/app/tab-left.js — THE TAB LEFT OPEN (Tyler 2026-12-07: "I clicked back to the browser that was running my game... I don't know where to look"):
// the window's focus gone with the page still showing is the player looking elsewhere, its focus back the return (src/shell/alerts.js attend: a hunt
// that ended meanwhile is the one card, as after a closed tab). Display only.

/** @param {Window} win @param {() => any} alertsNow the account's alerts, or null @param {() => any} accountNow the account, or null */
export function watchTabLeft(win, alertsNow, accountNow) {
  let away = false;
  win.addEventListener('blur', () => { const a = alertsNow(); if (!a) return; away = true; a.attend(false); });
  /* back: every open hero read afresh first (one hr_load each: the heroes not on screen stream nothing), so the card tells the server's now */
  win.addEventListener('focus', () => {
    const a = alertsNow(), account = accountNow();
    if (!a || !account || !away) return;
    away = false;
    Promise.all(account.characters().map((cs) => cs.load(null).catch(() => false))).then(() => { if (alertsNow() === a) a.attend(true); });
  });
}
