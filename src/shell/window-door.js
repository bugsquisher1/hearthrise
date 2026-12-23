// ════════════════════════════════════════════════════════════════════════
// src/shell/window-door.js — A WINDOW'S RENDERER, OR A PART OF A WINDOW, WHOSE CODE LOADS ON ITS FIRST OPEN (lane/boot-doors, boot-doors2).
//
// windowDoor(id, url, pick) is the renderer src/shell/renderers.js lists for window `id`. Until the module at `url` has come
// (./body-loader.js) it draws one line saying so; from then on it IS the window `pick(module)`, in the same body with nothing
// wrapped around it (a window's stylesheet lays out its own root).
// WHAT A FIRST OPEN KEEPS: the tab or row a press opened it on (window-manager.js openTab, goTo) is not the door's to take. The wish
// stays with the window manager until the patch that builds the window, and that patch is the shell's own (ctx.refresh): it seeks the
// row, draws the header's name and Back, and trims the fold, as any paint does.
// paneDoor(url) is the same for a tab's pane or a section: its place stands in its window from the start with the one line in it, and the
// part is drawn INTO that place the first time it is shown, so no window's layout sees a door.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { text } from '../render/paint.js';
import { bodyLoader } from './body-loader.js';

const line = (el) => el.querySelector(':scope > [data-hs-door]');
const lineHtml = (words) => '<p class="hh-empty is-on" data-hs-door role="status">' + esc(words) + '</p>';

/** `url`: the window's module at the door's own stamp, never a literal import() (tests/module-preload.mjs). `pick`: its renderer.
 *  `also`: what else it needs before it is built (its stylesheet, ./lazy-sheet.js), as in ./body-loader.js. */
export function windowDoor(id, url, pick, also = undefined) {
  const door = bodyLoader(url, 'controls.loading', also);
  const win = () => (door.body ? pick(door.body) : null);
  /* the window itself, once `el` shows it */
  const shown = (el) => (el && !line(el) ? win() : null);
  function renderDoor(ctx) {
    return door.body ? win()(ctx) : lineHtml(door.words());
  }
  renderDoor.patch = function patchDoor(el, ctx) {
    const waits = line(el);
    if (!door.body) {
      text(waits, door.words());
      door.load(() => ctx.refresh(id));
      return;
    }
    if (waits) el.innerHTML = win()(ctx);
    win().patch(el, ctx);
  };
  renderDoor.act = function actDoor(ctx, el, action, ev, target) {
    const w = shown(el);
    return w ? w.act(ctx, el, action, ev, target) : false;
  };
  /* what else the shell asks a renderer (shell.js onExtra, window-head.js paintHead): the window's own answer, once it has come */
  Object.defineProperty(renderDoor, 'events', { get: () => { const w = win(); return (w && w.events) || []; } });
  renderDoor.inner = (ctx, el) => { const w = shown(el); return w && w.inner ? w.inner(ctx, el) : null; };
  renderDoor.title = (ctx) => { const w = win(); return w && w.title ? w.title(ctx) : null; };
  /* its code before anyone opens it (renderers.js warmWindows); `refresh` paints it if it was opened meanwhile */
  renderDoor.warm = (refresh) => door.load(() => refresh(id));
  return renderDoor;
}

/** A part of a window: `url` as above. Its place is an element whose only child is `html()`. */
export function paneDoor(url) {
  const door = bodyLoader(url, 'controls.loading');
  return {
    html: () => lineHtml(door.words()),
    /** The module, its part drawn into `place` by `draw(module)`; null until it has come (`again` paints then, and when it was lost). */
    show(place, draw, again) {
      const waits = line(place);
      if (!door.body) { text(waits, door.words()); door.load(again); return null; }
      if (waits) place.innerHTML = draw(door.body);
      return door.body;
    },
    /** The module once `place` shows its part, or null: a press is the part's only then. */
    shown: (place) => (place && !line(place) ? door.body : null),
  };
}
