// src/hunt-view/live-scene.js — S5 ONE SCENE PER CHARACTER AND HUNT (split out of scene.js by job: the scene draws, this keeps it).
// scene.js builds the pair over its own createHuntScene and exports it, so the World pane (src/world/world-boot.js) keeps reading
// it there. Display only: it holds each character's scene and its timeline subscription, nothing the server owns.

/**
 * The keeper of every character's live scene. `make(cs, o)` builds one (scene.js: createHuntScene over the character's timeline).
 * liveSceneOf(cs, o): THE CHARACTER'S ONE LIVE SCENE for the hunt `o.key` names (its map and session): made on the first view,
 * subscribed to the character's timeline from then on, and handed to every World pane that shows the character, so a switch
 * away and back keeps every death, bleed stack and effect it played (S5). A new key (another hunt) replaces it.
 * Each pane has its own sprite book, so the scene draws from the one showing it now (wardrobe.js S15).
 * endLiveScene(cs): the character's hunt is over (or shows no live scene): its scene stops listening and is forgotten.
 * @param {(cs: object, o: {key: string, book: object, wear?: (id: string) => boolean, falls?: () => boolean, peers?: () => object[], busy?: readonly any[][]}) => object} make
 */
export function liveScenes(make) {
  /* CharacterSession -> { key, scene, off }. Weak: a closed character takes its scene with it. */
  const SCENES = new WeakMap();
  function endLiveScene(cs) {
    const had = cs && SCENES.get(cs);
    if (!had) return;
    had.off();
    SCENES.delete(cs);
  }
  function liveSceneOf(cs, o) {
    const had = SCENES.get(cs);
    if (had && had.key === o.key) { had.scene.show(o); return had.scene; }
    endLiveScene(cs);
    const scene = make(cs, o);
    SCENES.set(cs, { key: o.key, scene, off: cs.timeline.subscribe((ev) => scene.onEvent(ev, cs.now())) });
    return scene;
  }
  return { liveSceneOf, endLiveScene };
}
