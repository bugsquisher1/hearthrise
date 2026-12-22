// src/platform/turn-phone.js — PLAY IN LANDSCAPE, on the card a phone held upright sees (play.html .turn-phone). load-shell.js loads it only on such a phone.
//
// A phone with its rotation lock on stays upright however it is held. An Android browser can turn the page itself: full screen, then a
// landscape lock. The button shows only where the browser has both. An iPhone has neither and keeps the plain line. A browser that has
// them and refuses the lock is taken back out of full screen and loses the button, so it never stands there doing nothing.
const doc = document, page = doc.documentElement, turn = window.screen.orientation;
const button = /** @type {HTMLButtonElement | null} */ (/** @type {unknown} */ (doc.querySelector('.turn-phone-go')));
/* TypeScript's own list leaves lock() out (it is not in every browser) */
const lock = turn && /** @type {{ lock?: (to: string) => Promise<void> }} */ (/** @type {unknown} */ (turn)).lock;

if (button && doc.fullscreenEnabled && typeof lock === 'function') {
  button.hidden = false;
  button.addEventListener('click', () => {
    page.requestFullscreen({ navigationUI: 'hide' }).then(() => lock.call(turn, 'landscape')).catch(() => {
      button.hidden = true;
      if (doc.fullscreenElement) doc.exitFullscreen().catch(() => { /* already out of full screen */ });
    });
  });
}

export {};   // a module: load-shell.js import()s it
