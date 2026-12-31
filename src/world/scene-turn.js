// ════════════════════════════════════════════════════════════════════════
// src/world/scene-turn.js — THE PAGE TURNS WITH THE WORLD'S PICTURE (?ui=iron; hunting review 2026-12-23 H105).
//
// The World keeps its last frame on screen until a new scene is whole (world-boot.js route), but the page around it turned as soon as the
// server said so: for up to two seconds after Start Hunt the hunt's panels stood over the town. With `onScene` (src/app/world-pane.js) the
// pane keeps the old scene's name until the new one's first frame, and its `data-coming` says a hunt is on its way (world-pane.js inHunt:
// no hunt's panel until then; windows/hunts.js stays open). Never past COMING_MAX_MS: a ground that does not load hides nothing.
// Without `onScene` the pane is named as the World's route says, at once.
//
//   aim(kind)     the scene wanted now, every frame and with every answer of the server; a hunt no longer on its way gives its panels back at once
//                 `data-turn` is the kind just turned to, never the first one shown: the sheet draws the black between two scenes from it (iron-top.css)
//   route(sc)     the route has a new scene ready to draw
//   drawing(sc)   its first frame is about to be drawn: named, then the panels take their places, so that frame is framed by them
// ════════════════════════════════════════════════════════════════════════
export const COMING_MAX_MS = 8000;

/** @param {{ panel: HTMLElement, name: (sc: any) => void, onScene?: () => void, now?: () => number }} o */
export function createSceneTurn({ panel, name, onScene, now = Date.now }) {
  const waits = typeof onScene === 'function';
  let named = null, from = 0;
  panel.removeAttribute('data-turn');
  function aim(kind) {
    const on = waits && !!named && kind === 'hunt' && named.kind !== 'hunt';
    if (!on) from = 0; else if (!from) from = now();
    const coming = on && now() - from < COMING_MAX_MS, over = !coming && panel.hasAttribute('data-coming');
    panel.toggleAttribute('data-coming', coming);
    if (over) onScene();
    return over;
  }
  const turn = (sc) => { if (waits && named && named.kind !== sc.kind) panel.setAttribute('data-turn', sc.kind); named = sc; name(sc); return aim(sc.kind); };
  return {
    aim,
    route(sc) { if (!waits || !named) turn(sc); },
    drawing(sc) { if (waits && named !== sc) { if (!turn(sc)) onScene(); } },
  };
}
