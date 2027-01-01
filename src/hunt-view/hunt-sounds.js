// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/hunt-sounds.js — WHICH HUNT EVENTS SOUND (src/data/sounds.js rows; when: ./sound-cues.js).
//
//   huntSoundOf(ev, r)   PURE: the sound row a timeline event plays for the viewed hero, or null
//                          dmg     a blow BY the viewed hero on a monster: its weapon's or its element's (src/data/sounds.js
//                                  blowSoundOf), or crit when it is heavy (r.heavy, which ./sound-cues.js reads with
//                                  combat-juice.js weightOf); a blow ON the viewed hero: hurt.
//                                  A status tick: none
//                          miss    a blow the viewed hero took on its shield: block
//                          cast    a Talent's big move, whoever makes one (BIG); a shield or a blade brought up: guard, a ward: ward; the first
//                                  blow of a Give It Back; the viewed hero's Spirit Blades casts, and anyone's Dead Center (sounds.js BLOW_OF.cast)
//                          heal    a heal a hero's own ability gave (never a tick or a bite of food): mend
//                          challenge   the tank's
//                          spell   a monster draws a heavy attack back: warn. A big one broken off, or its Counter found: broken
//                          kill    a boss falls: boss (one with a death of his own: boss_end, once he is gone); any other monster: kill; the viewed hero falls: death
//                          level   the viewed hero's Level (a skill level is a log line, no sound)
//                          boss_phase  a boss enrages: enrage
//                          boss_fall  a beat of a boss's own death (boss-moments.js bossCues): its row
//                          pillar  a find's column of light rises
//                          rare_drop  any rare drop in the hunt (the party shares the moment)
//   mateSoundOf(ev, r)   PURE: the sound of a blow by another of the party, or null: heard further off (src/data/sounds.js FAR). A fight of four
//                        used to sound like one hero's
//   cueDelayOf(ev)       PURE: ms from a big move's cast to the moment its sound belongs to
//   cueDue(start, now, drawnAt)   PURE: whether an event sounds now: its scene drew a frame within ON_SCREEN_MS (it is on
//                        screen) and it is not more than LATE_MS behind (a catch-up replay), so a reload or a switch back never
//                        plays a burst of old blows
//   edgeOf(detail, id)   the weapon's sound that plays with a heavy blow's
//   farSoundOf(detail)   mateSoundOf's row when it is due, or null
//   cueSoundOf(detail)   the row of a SOUND_CUE event's detail ({ ev, at, heavy }, ./sound-cues.js huntCue) when it is due, or null
// Loaded only with the sound watch (src/shell/sound-watch.js, behind src/shell/watch-doors.js's import(), SITE-10): nothing on the
// town stage imports it. Display only (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { lootLook, worthOf } from '../session/find-worth.js';
import { blowSoundOf, castSoundOf as bladeCastOf } from '../data/sounds.js';
import { ABILITIES } from '../data/abilities.js';
import { isAttack } from '../data/foe-attacks.js';
import { holdMs } from './big-moves.js';

/* the big moves by the way each goes (its cast's `how`, src/hunt-view/big-moves.js); a leap, a wave and a gather are named apart below */
const BIG = Object.freeze({ maul: 'topple', meet: 'together', loop: 'whirl', rip: 'whirl', dash: 'whirl', spit: 'whirl', toss: 'whirl', fling: 'blast', fuse: 'blast' });
/* what a hero protects itself with, by the discipline of the move: a shield brought up, or a ward of air. A bandage or a grudge has no sound of its own */
const GUARD_OF = Object.freeze({ shield: 'guard', sword: 'guard', javelin: 'guard', destruction: 'ward', restoration: 'ward' });
/* what the hero beside the viewed one holds, by the role key its seat names (src/data/hunt-roles.js ROLE_KEYS), else by its role alone */
const MATE_WEAPON = Object.freeze({ shield: 'sword', sword: 'sword', axe: 'axe', dual_axe: 'axe', scythe: 'axe', club: 'hammer', hammer: 'hammer', neutral: 'neutral', bow: 'ranged', crossbow: 'ranged', ranged: 'ranged', javelin: 'ranged',
  staff: 'magic', wand: 'magic', grimoire: 'magic', spirit_blades: 'spirit_blades', tank: 'sword', melee_dps: 'sword', ranger: 'ranged', skirmisher: 'ranged', mage: 'magic', healer: 'magic' });
/* the last of a Short Fuse's arrows goes off this long before its cast is over (big-moves.js fuseOf) */
const FUSE_END_MS = 620;

function castSoundOf(ev, r) {
  if (!r.isHero(ev.u)) return null;
  const big = CAST_SOUND[ev.ability] || MOVE_SOUND[ev.how];   // (an Ultimate Ability's own; its file holds the swing, then the blow as it lands)
  if (big) return big;
  const blades = bladeCastOf(ev.ability);   // (Dead Center's is the swing and the blow, for the whole party)
  if (blades) return ev.ability === 'dead_center' || ev.u === r.viewed ? blades : null;
  if (!ev.plain) {
    if (ev.leap) return 'slam';
    if (ev.wave) return 'wave';
    if (ev.gather) return 'blast';
    if (ev.loop && BIG[ev.how]) return BIG[ev.how];
  }
  const a = ABILITIES[ev.ability];
  return a && (a.type === 'protection' || a.type === 'recovery') && !a.hitPm ? GUARD_OF[a.disciplines[0]] || null : null;
}

/* a Talent Tree's big move by how its cast is drawn (big-moves.js, ultimate-fx.js) */
const MOVE_SOUND = Object.freeze({ maul: 'topple', meet: 'together', cover: 'behind_me', dry: 'bleed_dry', pour: 'let_go', slam: 'dead_weight', ram: 'ram', pierce: 'straight_through', ride: 'ride', keg: 'keg_set', plant: 'scarecrow' });
/* ...and one that throws nothing, by its name */
const CAST_SOUND = Object.freeze({ white_out: 'white_out', turned_to_a_toad: 'toad', twice_the_size: 'giant', reflection: 'mirror', sentry_turret: 'crossbow_set', crossed_out: 'crossed', back_from_the_page: 'page', hammerfall: 'hammerfall', let_fly: 'let_it_fly', short_fuse: 'fuses_lit', breaking_wave: 'breaking_wave', living_flame: 'flame_up', bowled_over: 'bowled_over', tear_loose: 'pin_down', loose_binding: 'unbound' });

/**
 * @param {object} ev  a timeline event
 * @param {{viewed: number|null, heavy: boolean, isHero: (u: number) => boolean, isBoss: (u: number) => boolean, weapon?: string|null, shield?: boolean}} r
 * @returns {string|null}
 */
export function huntSoundOf(ev, r) {
  if (!ev || !r) return null;
  const v = r.viewed;
  switch (ev.type) {
    case 'cast': return castSoundOf(ev, r);   // (Topple's and All Together's files hold the swing, then the blow as it lands)
    case 'heal': return ev.amount > 0 && !ev.dot && r.isHero(ev.t) && r.isHero(ev.u) && ABILITIES[ev.ability] ? 'mend' : null;
    case 'challenge': return 'challenge';
    case 'miss': return v !== null && ev.t === v && r.shield && !ev.dodge && !ev.hidden && !r.isHero(ev.u) ? 'block' : null;
    case 'spell': return !r.isHero(ev.u) && (r.isBoss(ev.u) || isAttack(ev.spell) || ev.ms >= WARN_MS) ? 'warn' : null;
    case 'spell_end': return ev.why === 'interrupted' && !r.isHero(ev.u) ? 'broken' : null;
    case 'counter': return ev.ok === true ? 'broken' : null;
    case 'dmg':
      if (ev.first && ev.ability === 'give_it_back') return 'give_back';
      if (ev.ability === 'thrown_back') return 'turned_back';
      if (ev.saved === 'not_yet') return 'not_yet';
      if (ev.dot || ev.ability === 'dead_center' || !(ev.amount > 0) || v === null) return null;
      if (ev.u === v && !r.isHero(ev.t)) return r.heavy ? 'crit' : blowSoundOf(ev.element, r.weapon, ev.ability);
      return ev.t === v ? 'hurt' : null;
    case 'kill':
      if (v !== null && ev.t === v) return 'death';
      if (r.isHero(ev.t)) return null;
      return r.isBoss(ev.t) ? (ev.own ? 'boss_end' : 'boss') : 'kill';
    case 'status_off': return ev.status === 'fused' ? 'fuse_blow' : ev.status === 'keg' || ev.status === 'scarecrow' ? 'keg_blow' : null;
    case 'status_on': return ev.status === 'living_flame' && Number.isInteger(ev.from) ? 'flame_jump' : ev.status === 'not_yet' || ev.status === 'supper' ? ev.status : null;
    case 'level': return ev.skill === 'level' && v !== null && ev.u === v ? 'levelup' : null;
    case 'rare_drop': return lootLook() && !worthOf(ev.item) ? null : 'rare';
    case 'boss_phase': return ev.phase === 'enrage' ? 'enrage' : null;
    case 'boss_fall': return ev.sound;
    case 'pillar': return 'pillar';
    default: return null;
  }
}

export function mateSoundOf(ev, r, armOf) {
  if (!ev || ev.type !== 'dmg' || ev.dot || !(ev.amount > 0) || r.viewed === null || ev.u === r.viewed || ev.t === r.viewed || !r.isHero(ev.u)) return null;
  return blowSoundOf(ev.element, MATE_WEAPON[armOf(ev.u)]);
}

/** When a big move's one sound belongs, ms after its cast. */
export const cueDelayOf = (ev) => (ev.type !== 'cast' || ev.plain ? 0 : ev.leap || ev.gather ? holdMs(ev) : ev.how === 'fuse' ? Math.max(0, holdMs(ev) - FUSE_END_MS) : 0);

/* a wind-up this long is one the player can answer */
const WARN_MS = 1500;
export const ON_SCREEN_MS = 1000;
export const LATE_MS = 400;

export function cueDue(start, now, drawnAt) {
  return Number.isFinite(start) && Number.isFinite(now) && drawnAt !== null && Number.isFinite(drawnAt)
    && now - drawnAt <= ON_SCREEN_MS && start >= now - LATE_MS;
}

/* the viewed hero's weapon: Spirit Blades are Magic by their row, and sound as blades */
const weaponOf = (read) => (read.blades ? 'spirit_blades' : read.worn && read.worn.weapon);

/** @param {{ev: object, at: {start: number, now: number, drawnAt: number|null, read?: {viewed?: number|null, worn?: {weapon?: string|null}, blades?: object|null}, isHero: (u: number) => boolean, isBoss: (u: number) => boolean}, heavy: boolean}} d */
export function cueSoundOf(d) {
  if (!d || !d.at || !cueDue(d.at.start, d.at.now, d.at.drawnAt)) return null;
  return huntSoundOf(d.ev, readOf(d));
}
const readOf = (d) => { const read = d.at.read || {}, worn = read.worn || {}; return { viewed: read.viewed ?? null, heavy: !!d.heavy, isHero: d.at.isHero, isBoss: d.at.isBoss, weapon: weaponOf(read), shield: worn.shield === true }; };

/** The row of another hero's blow, or null: asked for when cueSoundOf has none. */
export function farSoundOf(d) {
  if (!d || !d.at || !cueDue(d.at.start, d.at.now, d.at.drawnAt)) return null;
  const heroes = (d.at.read || {}).heroes;
  return mateSoundOf(d.ev, readOf(d), (u) => { const h = (heroes && heroes.get(u)) || {}; return h.weapon || h.role; });
}

/** The weapon's own sound, heard with the heavy blow's thump: the row for a detail whose sound is crit, else null. */
export const edgeOf = (d, id) => (id === 'crit' ? blowSoundOf(d.ev.element, weaponOf(d.at.read || {}), d.ev.ability) : null);
