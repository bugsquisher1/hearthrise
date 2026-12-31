// ════════════════════════════════════════════════════════════════════════
// src/data/fight-feel.js — THE WEIGHT OF A FIGHT, IN NUMBERS (2026-12-31). Looks only: no rule, drop or clock of the fight reads a row here.
//
//   HIT_STOP    a heavy blow bites: the two bodies in it hold their pose this many ms from the instant it lands, then catch up over backMs. The viewed hero's own
//               blows alone (a boss's last blow: whoever struck it), so a crowd never stutters
//   THROWN      a killing blow throws the body: this many art px along the blow, over ms. `big`: a leader's or a boss's body
//   BOSS_DOWN   a boss's death, where his art has no death of its own (boss-look.js BOSS_FALL): the last blow holds for stopMs, he falls at `slow` of his clip's
//               speed, and lies lieMs more, under his loot, a little darker (shade). landAt: how far into the fall his weight meets the ground. kick: the World's jolt, art px
//   LEADER_DOWN a hunting ground's leader falls (a champion's body): the blow holds, whoever struck it, and the ground gives under the body: a small jolt, dust
//               `size` of a slam's, `up` art px over its feet, landAt into its fall
//   SCATTER     a called boss or a hall's is down and the fight is over: what still stands with him runs from the body, waitMs after he lands and each up to
//               apartMs later, `pace` tiles a second for runMs, fading over the last fadeMs
//   HERO_DOWN   the viewed hero's death: the killing blow holds for stopMs, the fall runs at `slow` of its clip's speed, the fight round the body goes dim for veil ms
//               (in, hold, out) and the ground jolts as the body meets it, landAt into the fall
//   BOSS_MEET   the first blow of a boss's fight: a roar that rolls out over the floor for roarMs, the fight round him dim for veil
//               ms and back. fresh: the share of his health he must still have, so a page opened mid-fight shows no arrival
// ════════════════════════════════════════════════════════════════════════
export const HIT_STOP = Object.freeze({ crit: 70, strong: 90, kill: 110, backMs: 160 });
export const THROWN = Object.freeze({ ms: 240, plain: 5, hard: 10, big: 3 });
export const BOSS_DOWN = Object.freeze({ stopMs: 360, slow: 0.55, landAt: 0.7, lieMs: 6400, shade: 0.15, kick: 3, blowMs: 520, motesMs: 2600 });
export const LEADER_DOWN = Object.freeze({ stopMs: 180, landAt: 0.7, kick: 1, size: 1, up: 6 });
export const SCATTER = Object.freeze({ waitMs: 200, apartMs: 450, pace: 3.4, runMs: 1300, fadeMs: 500 });
export const HERO_DOWN = Object.freeze({ stopMs: 300, slow: 0.6, landAt: 0.7, kick: 2, dim: 0.9, veil: Object.freeze([250, 4000, 600]) });
export const BOSS_MEET = Object.freeze({ roarMs: 900, veil: Object.freeze([150, 650, 500]), dim: 0.75, kick: 2, fresh: 0.7 });
