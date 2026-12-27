// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/fx-queue.js — THE HUNT'S LIVE EFFECTS: WHICH ARE KEPT, AND WHICH GO FIRST (split from scene.js).
//
// PURE. The scene hands over each effect as its event plays; frame() draws what stands here (scene-fx.js effectsAt).
//   Q1  what the player turned off is never kept, so it costs nothing to draw: another hero's small effects with Party Effects at Strong
//       Abilities Only (their arrows and bolts still fly, so no blow lands out of nowhere), a plain attack's mark with Basic Attack Effects off (its arrow or bolt still flies), a blow's chips with Particles off.
//   Q2  a body wears at most FX_ROOM.small small effects at once and FX_ROOM.body in all: the lowest tier goes, the oldest of it first. Six
//       heroes and a full box of monsters used to pile a dozen on one tile, one white blot nobody could read.
//   Q3  the hunt keeps FX_ROOM.all, and past it the lowest tier goes, never a boss's blow for a rat's.
//   Q4  no setting reaches a `keep` (a Level, a rare drop, a shield) or a danger mark, which is not an effect (spell-marks.js).
// The tiers are src/data/fx-tier.js; the settings src/data/play-switches.js.
// ════════════════════════════════════════════════════════════════════════
import { CHIPS_AT, FX_ROOM, FX_TIER, STRONG_FROM } from '../data/fx-tier.js';
export { FX_TIER, abilityTier, tierOf } from '../data/fx-tier.js';
import { FX_BASIC, FX_BITS, FX_PARTY } from '../data/play-switches.js';
import { switchOn, switchWord } from '../session/player-switch.js';

/** What the player shows, from the newest picks of these heroes: { party: 'all' | 'strong', basic, bits: 'full' | 'less' | 'off' }. */
export function fxShowOf(heroes) {
  const word = (sw) => { const p = switchWord(heroes, sw); return p ? p.v : sw.initial; };
  return { party: word(FX_PARTY), basic: switchOn(heroes, FX_BASIC), bits: word(FX_BITS) };
}

const tierOfFx = (e) => (Number.isInteger(e.tier) ? e.tier : FX_TIER.keep);

/** Is effect `e`, `owner`'s ('self' | 'peer' | 'monster' | null: nobody's), one the player turned off (Q1)? */
export function hiddenFx(e, owner, show) {
  if (!show || owner === null || tierOfFx(e) === FX_TIER.keep) return false;
  if (e.chip && show.bits === 'off') return true;
  if (!show.basic && e.tier <= FX_TIER.monster && e.plain) return true;
  return show.party === 'strong' && owner === 'peer' && e.tier < STRONG_FROM && e.tx === undefined;
}

/* the lowest tier's oldest among `list`: what goes first */
const least = (list) => list.reduce((a, b) => (tierOfFx(b) < tierOfFx(a) || (tierOfFx(b) === tierOfFx(a) && b.start < a.start) ? b : a));

/* A finished effect stays counted this long, so what a late event finds beside it is the same at 30 and at 144 frames a second. */
const LATE_MS = 250;

export function createFxQueue() {
  let fx = [], at = -Infinity;
  const playing = (e) => at - e.start < e.life;
  const drop = (e) => { fx.splice(fx.indexOf(e), 1); };
  /* Q2: what `e` shares its body with while it plays. A shot in flight, a chip spray and an item on the ground stand on no body. */
  const beside = (e) => fx.filter((x) => x.follow === e.follow && !x.chip && x.start < e.start + e.life && e.start < x.start + x.life);
  /* Q5: an effect that ends with its unit (`ends`), or with the next of its name (`solo`), is over then (ultimate-fx.js) */
  const end = (over, when) => { for (const e of fx) if (over(e) && e.start + e.life > when) e.life = Math.max(0, when - e.start); };
  return {
    /** Unit `u` fell at `when`. */
    fell(u, when) { end((e) => e.ends === u, when); },
    /** Keep effect `e`, `owner`'s, unless the player turned it off. */
    push(e, owner = null, show = null) {
      if (hiddenFx(e, owner, show)) return;
      if (e.chip && show && CHIPS_AT[show.bits] < e.chip.n) e.chip = { ...e.chip, n: CHIPS_AT[show.bits] };
      if (e.solo) end((x) => x.solo === e.solo, e.start);
      fx.push(e);
      if (e.follow !== undefined && !e.chip) {
        const on = beside(e), small = on.filter((x) => tierOfFx(x) < FX_TIER.crit);
        if (small.length > FX_ROOM.small) drop(least(small));
        else if (on.length > FX_ROOM.body && tierOfFx(least(on)) !== FX_TIER.keep) drop(least(on));
      }
      while (fx.length > FX_ROOM.all) drop(least(fx));
    },
    /** What is live at `now`, the finished ones let go. */
    live(now) { at = now; fx = fx.filter((e) => now - e.start < e.life + LATE_MS); return fx.filter(playing); },
    size: () => fx.filter(playing).length,
  };
}
