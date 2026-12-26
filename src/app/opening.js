// ════════════════════════════════════════════════════════════════════════
// src/app/opening.js — NEVER A BLACK TOWN: the picture of the square a player signed in on stays up until the World's first frame is drawn.
//
// The World paints its ground before it shows a frame; until then its stage was black behind the panels (2026-12-26). The new interface keeps its
// own sign-in screen over the game and fades it (iron-door.css .is-behind); today's stands the same still picture where the town will be
// (lendPicture). Tests: tests/town-opening.mjs.
// ════════════════════════════════════════════════════════════════════════
const LONGEST_MS = 4000;   // a World with no frame by then shows itself as it is: its own words say why
const FADE_MS = 220;       // iron-door.css .is-going

/* set on the stage itself: a rule in world.css would ride the first download */
const PICTURE = 'linear-gradient(color-mix(in srgb, var(--bg-0) 72%, transparent) 0 0), var(--auth-backdrop, none) 50% 50% / calc(1024 * var(--art-px)) calc(640 * var(--art-px)) no-repeat, var(--world-void)';

/**
 * The first screens leave (`clear`) and `root` becomes the game's box, the new interface's sign-in screen kept over it.
 * @param {Window} win
 * @param {HTMLElement} root  the app's box
 * @param {() => void} clear  empties it (./boot.js)
 * @returns {{nav: HTMLElement, drawn(): void, over(): void}}  drawn: the first frame is on screen; over: the game left, at once
 */
export function openGame(win, root, clear) {
  const was = /** @type {HTMLElement|null} */ (root.querySelector('.idoor'));   // null on today's
  clear();
  let timer = 0, done = false;
  const over = () => {
    if (done) return;
    done = true;
    win.clearTimeout(timer);
    root.classList.remove('is-opening');
    if (was) { was.classList.remove('is-behind', 'is-going'); was.inert = false; was.remove(); }
  };
  const drawn = () => {
    if (done) return;
    win.clearTimeout(timer);
    if (!was) { over(); return; }
    was.classList.add('is-going');
    timer = win.setTimeout(over, FADE_MS);
  };
  root.className = 'app is-game is-opening';
  const doc = win.document, nav = doc.createElement('nav'), main = doc.createElement('main');   // the strip's box and the pane's
  main.className = 'game';
  root.append(nav, main);
  if (was) { was.classList.add('is-behind'); was.inert = true; root.appendChild(was); }
  timer = win.setTimeout(drawn, LONGEST_MS);
  return { nav, drawn, over };
}

/** Stand the sign-in's still picture on a World's stage while its app opens; the first frame covers it. @param {HTMLElement} stage */
export function lendPicture(stage) {
  if (!stage.closest('.is-opening')) return;
  stage.style.background = PICTURE;
  stage.style.imageRendering = 'pixelated';
}
