// src/hunt-view/stance-fx.js - WHICH PICTURE EACH STANCE AND WARD PLAYS (2026-12-31). Pure, display only: a cast event in, the scene's effects out.
//
//   ST-1 AN ABILITY THAT STRIKES NOBODY HAS A PICTURE OF ITS OWN, as every blow does (world-assets own-hit). They all played their class's one glint, a hammer's or an
//        axe's none at all, so Grudge, Bristle and Red Wager were a name over a hero who did nothing.
//   ST-2 IT STANDS ROUND THE HERO, NEVER ON IT: the half behind is drawn under the units (`low`), the half before stays low at the feet.
//   ST-3 IT TAKES THE PLACE OF THE CLASS'S GLINT, never joins it, so a cast costs no more effects than before but its back half.
import { late } from './marks-door.js';

const emberPixels = late('emberPixels'), dropPixels = late('dropPixels'), piecePixels = late('piecePixels'), puffPixels = late('puffPixels'), ripplePixels = late('ripplePixels');   // (loaded after the town: marks-door.js)

const pieces = (kind) => ({ life: 1000, draw: (x, y, age, life, half, alpha) => piecePixels(x, y, age, life, kind, half, alpha) });
const ripple = (from, to, tones, life = 650) => ({ life, draw: (x, y, age, l, half, alpha) => ripplePixels(x, y, age, l, from, to, tones, half, alpha) });

const UP = 5;   // art px from the tile's foot to where a hero's boots stand (seen in the hunt, 2026-12-31)

/* `on`: 't' plays on the ability's target, else on its caster */
export const STANCE_FX = Object.freeze({
  bristle: pieces('spike'),
  iron_wall: pieces('plate'),
  take_cover: pieces('plank'),
  dug_in: pieces('clod'),
  thorn_ward: { ...pieces('briar'), on: 't' },
  protective_ward: { ...pieces('stone'), on: 't' },
  grudge: { life: 1000, draw: emberPixels },
  red_wager: { life: 900, draw: dropPixels },
  slip_away: { life: 620, draw: puffPixels },
  shelter: ripple(10, 96, ['spark', 'ember', 'dust', 'dust-dark'], 760),
  held_breath: ripple(10, 96, ['snow', 'frost', 'steel', 'steel-dark'], 760),
  hush: { ...ripple(58, 6, ['snow', 'frost', 'steel', 'steel-dark']), on: 't' },
});

/** What cast `ev` draws round its hero from `start`, back half first, or null: its class's glint then. */
export function stanceFx(ev, start) {
  const S = Object.hasOwn(STANCE_FX, ev.ability) ? STANCE_FX[ev.ability] : null, who = S && S.on === 't' && Number.isInteger(ev.t) ? ev.t : ev.u;
  if (!S || !Number.isInteger(who)) return null;
  return ['back', 'front'].map((half) => ({ start, life: S.life, lift: 0, low: half === 'back', follow: who, ends: who, by: ev.u, paint: ([x, y], age, alpha) => S.draw(x, y - UP, age, S.life, half, alpha) }));
}
