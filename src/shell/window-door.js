// ════════════════════════════════════════════════════════════════════════
// src/shell/window-door.js — A WINDOW'S RENDERER WHOSE CODE LOADS ON ITS FIRST OPEN (lane/boot-doors).
//
// windowDoor(id, url, pick) is the renderer src/shell/renderers.js lists for window `id`. Until the module at `url` has come
// (./body-loader.js) it draws one line saying so; from then on it IS the window `pick(module)`, in the same body with nothing
// wrapped around it (a window's stylesheet lays out its own root).
// WHAT A FIRST OPEN KEEPS: the tab or row a press opened it on (window-manager.js openTab, goTo) is not the door's to take. The wish
// stays with the window manager until the patch that builds the window, and that patch is the shell's own (ctx.refresh): it seeks the
// row, draws the header's name and Back, and trims the fold, as any paint does.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { text } from '../render/paint.js';
import { bodyLoader } from './body-loader.js';

/** `url`: the window's module at the door's own stamp, never a literal import() (tests/module-preload.mjs). `pick`: its renderer. */
export function windowDoor(id, url, pick) {
  const door = bodyLoader(url, 'controls.loading');
  const win = () => (door.body ? pick(door.body) : null);
  const line = (el) => el.querySelector(':scope > [data-hs-door]');
  /* the window itself, once `el` shows it */
  const shown = (el) => (el && !line(el) ? win() : null);
  function renderDoor(ctx) {
    return door.body ? win()(ctx) : '<p class="hh-empty is-on" data-hs-door role="status">' + esc(door.words()) + '</p>';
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
  return renderDoor;
}
