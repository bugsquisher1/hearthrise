// src/hunt-view/scene-read.js - what the live hunt scene reads from ONE character every frame (split from scene.js,
// lane/anchor-hygiene-1206, to keep scene.js under its module-size cap). Pure: reads the sections, writes nothing.

import { groundLootOf } from './ground-loot.js';
import { huntOf, partyOf, playedSince, livesOf, selfMemberOf, lootCountsOf, coinsCountOf, sessionModeOfHunt } from '../session/hunt-sections.js';
import { partyPeopleOf, partyMembershipOf } from '../session/party-sections.js';
import { floatShown } from './float-prefs.js';
import { heroSprite, heroDye, heroGlow } from '../session/hero-look.js';
import { entranceOf } from './scene-pose.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { levelOf, wornTitleOf } from '../session/character-sections.js';
import { fxAlphaOf } from './fx-prefs.js';
import { fxShowOf } from './fx-queue.js';
import { switchOn } from '../session/player-switch.js';
import { MONSTER_NAMES } from '../data/world/monster-names.js';
import { FLASH } from '../data/play-switches.js';
import { towerLookOf, liveFloorOf } from './tower-look.js';
import { heroesOf } from './hero-roster.js';
import { dangerOf } from '../session/danger-sections.js';
import { findsIn } from '../session/piece-sections.js';
import { equipmentOf } from '../session/item-sections.js';
import { ITEMS } from '../data/items.js';
import { bladesIn } from './blade-dance.js';

/** The viewed hero's worn weapon's items.js weaponType ('neutral': bare hands), worn ammo id (null: none) and whether it carries a shield, as the envelope says. */
export function wornCombatOf(cs) {
  const eq = /** @type {{weapon?: string, ammo?: string, shield?: string}} */ (equipmentOf(cs) || {});
  const w = eq.weapon && ITEMS[eq.weapon];
  return { weapon: w ? w.weaponType || null : 'neutral', ammo: eq.ammo && ITEMS[eq.ammo] ? eq.ammo : null, shield: !!eq.shield && (ITEMS[eq.shield] || {}).offhand === 'shield' };
}

/* The account's open heroes with `cs` among them: who a player switch's newest pick is read from (player-switch.js). */
const openHeroes = (cs, peers) => {
  const all = typeof peers === 'function' ? peers() || [] : [];
  return !cs || all.includes(cs) ? all : all.concat(cs);
};

/* this party's own heroes in an open hunt: a Trait piece is the account's, found by one of them in its own session */
function findersOf(cs, peers) {
  const party = partyMembershipOf(cs);
  const mates = party ? openHeroes(cs, peers).filter((o) => o !== cs && (partyMembershipOf(o) || {}).id === party.id) : [];
  return [cs, ...mates].filter((o) => { const h = huntOf(o); return h && !h.ended && typeof h.sessionId === 'string'; });
}

/**
 * What the scene reads from ONE character, every frame (the snapshot, never cached).
 * @param {object} cs  a CharacterSession
 * @param {() => object[]} [peers]  the account's open CharacterSessions (own heroes' looks)
 */
export function readHunt(cs, peers) {
  const h = huntOf(cs);
  const p = partyOf(cs);
  const people = partyPeopleOf(cs);
  const live = livesOf(cs), finders = findersOf(cs, peers);
  const heroes = heroesOf(cs, p, people, live, peers);   // hero-roster.js
  const viewed = h?.hero.unit ?? live.find((x) => x.self)?.unit ?? (p ? p.self : null);
  /* Show Text From (src/data/play-switches.js TEXT_FROM): with Viewed Hero Only, a number shows when it is on the viewed hero or by it */
  const mine = (u, by) => ((cs && cs.record && cs.record.residue) || {}).textFrom !== 'me' || u === viewed || by === viewed;
  const other = ((cs && cs.read && cs.read('party')) || {}).foes;   // an arena fight's other parties, [unit, 1 to 3] (arena-film.js); no hunt has one
  return {
    foes: Array.isArray(other) ? new Map(other) : null,
    units: h ? h.units : new Map(),
    heroes,
    people,
    viewed, mine, soft: !switchOn(openHeroes(cs, peers), FLASH),   // soft: Flashing Effects off, so a bright effect fades in (scene-fx.js)
    /* every hero's mana and shield as the prediction plays them (hunt-sections.js playedSince): the snapshot's are the last save's, up to 90 s old */
    play: playedSince(cs, 0)?.heroes,
    viewedShield: h ? h.hero.shield : null,
    /* the server instant the snapshot's units stand at (S9), or null */
    poseAtMs: h ? h.poseAtMs : null,
    entrance: h ? entranceOf(h.huntId) : null,
    huntName: h && HUNT_INDEX[h.huntId] ? HUNT_INDEX[h.huntId].name : null,
    huntId: h ? h.huntId : null, fx: fxAlphaOf(cs, peers), show: fxShowOf(openHeroes(cs, peers)),   // the Effects sliders as opacities (fx-prefs.js) and which effects show at all (fx-queue.js), read each frame
    playing: (dangerOf(cs) || {}).playing || null,   // the Risk and the step in force (ground-marks.js)
    huntFromMs: h ? h.huntFromMs : null,
    self: selfMemberOf(p),
    loot: lootCountsOf(cs), coins: coinsCountOf(cs), pays: !h || sessionModeOfHunt(h.huntId).coin,   // what the party has found, as the last save counts it, and whether kills here pay coin (loot-fall.js)
    finders, seals: findsIn(cs, finders.map((o) => huntOf(o).sessionId)),   // ...and its own heroes' Trait pieces, each a seal that falls
    groundLoot: groundLootOf(cs),   // which drops show (ground-loot.js), beside the hero's `level` below
    /* the viewed hero's look: the ONE source the town draws it with too (chosen outfit, else role) */
    look: heroSprite(cs),
    /* ...and its colors, the same section's (hero-look.js) */
    /* the viewed hero's weapon and ammo, for its own blow's spark and arrow (hunt-vfx.js HIT_FX.weapon, PROJECTILE.ammo): display only */
    worn: wornCombatOf(cs), blades: bladesIn(equipmentOf(cs)),
    dye: heroDye(cs), glow: heroGlow(cs),   // ...and its weapon glow, the `weapon_glow` section's (hero-look.js)
    /* the viewed hero's Level as the server's envelope says it (the level-up moment watches it rise) */
    level: (levelOf(cs) || {}).level ?? null,
    /* ...and each of this party's own heroes', by its unit (level-moment.js) */
    levels: finders.map((o) => ({ slot: o.slot, unit: o === cs ? viewed : huntOf(o).hero.unit, level: (levelOf(o) || {}).level ?? null })),
    /* the viewed hero's worn title, under its name (Tyler 2026-11-08); the party section carries no member's title yet */
    title: wornTitleOf(cs),
    /* does this type's text show over that target? `u` and `by`: whom it is on and whose it is (none: no hero's in particular) */
    shown: (type, boss, u, by) => floatShown(cs, type, boss ? 'boss' : 'regular') && (u === undefined || mine(u, by)),
    /* the Monster names switch (src/data/world/monster-names.js): the newest pick any open hero holds, read each frame */
    names: switchOn(openHeroes(cs, peers), MONSTER_NAMES),
    /* the Burning Tower's fire: which pour a monster stands in (towerLookOf) */
    tower: towerLookOf(h ? h.huntId : null, liveFloorOf(cs)),
  };
}
