// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/scene.js — THE LIVE HUNT, ONE FRAME AT A TIME (parity VW-*, FX-*).
//
// PURE (each character's one scene is kept by liveSceneOf: S5, live-scene.js). The character's timeline (timeline.js: the server's track and events)
// plus the snapshot sections (hunt, party: REPLACED by every envelope) go in;
// out comes the state src/world/core/compose.js draws: the viewed hero, every
// other unit, the floating numbers, the effects and the bleed badges.
//
// THE RULES (Tyler 10-18: rendering timing is independent of simulation and
// persistence)
//   S1 every position, walk frame and facing is a function of the frame time
//      and the timeline alone: a unit walks its 8-way cycle with its frame
//      chosen by the distance it has walked (VW-11), never by frames drawn, so
//      30 fps and 144 fps show the same pose at the same instant.
//   S2 an event plays ONCE: its key is remembered, and a batch that restates it
//      adds nothing. Its effects start at the client instant the event's server
//      time plays at (timeline.clientAt), fixed when it is delivered, so a new
//      envelope or settle never restarts or re-times a running animation.
//   S3 numbers are the server's: HP and mana bars read the snapshot sections,
//      never a tally of the events; a float is only ever the event's own number.
//   S4 bounded: at most FX_ROOM.all effects (fx-queue.js, the least important let go first) and MAX_FLOATS floats live at once.
//   S5 ONE SCENE PER CHARACTER AND HUNT (liveSceneOf, live-scene.js): the scene remembers what it
//      has played (deaths, bleed stacks, effects), and a World pane is remounted on
//      every switch of the viewed character, so the scene is the character's, never the pane's.
//   S6 A UNIT DIES ONCE: a second kill of a unit drawn dead never restarts its fall,
//      and a corpse lies the way it fell (it never turns to face what it last swung at).
//   S8 A FINISHED CORPSE IS FORGOTTEN: once a corpse has lain its time (liesMs) the scene
//      drops it, and the timeline with it (timeline.js T11, refused while it still
//      holds a step or an event to play), so a long hunt walks only the units on
//      screen each frame, never every monster it ever spawned.
//   S9 THE SERVER'S DEAD STAY DOWN: once the screen has reached the snapshot's instant, a
//      monster the snapshot lists dead is dead on screen too, whatever the timeline last
//      held of it: drawn standing on a current frame it falls there, else it is gone (S7),
//      so a hero switched back to never shows the monsters killed meanwhile standing.
//   S11 A HERO WHO LEFT IS GONE: once the screen has reached the snapshot's instant, a hero unit the hunt no longer holds (hero-roster.js
//      R2) is not drawn, and the timeline drops it. Its corpse, if it died, lies as ever.
//   S12 SIDE BY SIDE (lane/hunt-overlap 12-06): a standing monster on the tile straight north or south of a hero (standing or fallen) is drawn
//      STAGGER tiles to one side, so a body taller than its tile never stacks on the hero's head or hides his legs (a Thicket
//      creature on the hero's head, a Muster pauper under him). Display only: the track keeps the server's tile, the shift
//      eases with the distance to that spot (no pop as it walks in), and a corpse lies where it was drawn standing. Its sparks, bolts and
//      floats meet it where it is DRAWN (lane/hunt-polish 12-06), and frame().fall tells the World pane how long the viewed hero's fall
//      has left (session/fall-hold.js: the town and the Defeated card wait for it).
//   S10 THE ANIMATION HOOK (clip-hook.js H1-H4): a standing unit swings on its own blow event,
//      flinches on a blow that landed on it, and a dead one falls, each only on a facing its
//      clip has; no clip ever plays without the event that caused it.
//   S14 ONE FACING A CLIP (clip-hook.js H7): a one-shot (a swing, a cast or skill at a foe, a flinch)
//      is drawn on the facing of its event's instant from its first frame to its last, read from
//      the tile the unit stood on or stepped to then, at the foe it wound up at when a strike lands on several;
//      a walk, an idle and a guard follow the foe.
//   S15 A HERO IS ALWAYS DRAWN: in its last look while a new one's art is on its way (wardrobe.js).
// ════════════════════════════════════════════════════════════════════════
import { showsOnGround } from './ground-loot.js';
import { createLootFall, dropsOf, sealId } from './loot-fall.js';
import { isAttack } from '../data/foe-attacks.js';
import { EVENT_FX, LOOT_FX, HIT_FX, PROJECTILE, CAST_FX, GLANCE_FX, IMPACT_CHIPS, LOOT_FALL, TARGET_FX, SCREEN_KICK, STATUS_FX, BROKEN_FX, healFxOf, SEAL_FALL } from '../data/hunt-vfx.js'; import { STANCE, SKILL_MOTION, ABILITY_CLIP } from '../data/hunt-motion.js';
import { outfitSprite, ROLE_OUTFIT } from '../data/hunt-outfits.js';
import { abilityName, itemName, monsterName } from '../shell/widgets/bits.js';
import { STUB_SPRITE } from '../world/core/book.js';
import { BIG_BODIES, idleFrame, facingOf, sideOn, aimSide, guardPose, fightOf } from './scene-pose.js';
import { HUNT_ART_ALIAS } from '../data/monster-art.js';
import { BOSS_CALL_WORDS } from '../data/boss-calls.js';
import { MONSTERS, monsterRangeOf } from '../data/monsters.js';
import { createSpellMarks } from './spell-marks.js';
import { ownerAlpha, ownerOf } from './fx-prefs.js';
import { huntCue } from './sound-cues.js';
import { createClipHook, struckBy, isSkill, airPose } from './clip-hook.js';
import { towerLookOf } from './tower-look.js';
import { createRoster } from './hero-roster.js';
import { createWardrobe } from './wardrobe.js';
import { readHunt } from './scene-read.js';
import { aimsOf, weightOf, faintOf, chipsOf, deathFx, kickOf } from './combat-juice.js';
import { effectsAt, fxLifeOf, reapFx } from './scene-fx.js';
import { createFxQueue, FX_TIER, abilityTier, tierOf } from './fx-queue.js';
import { shellSeen, shellsAt, shieldsOn } from './shells.js'; import { stanceFx } from './stance-fx.js'; import { bigFx, bigName, heldAt, hopOf, hopsOf, isUltimate, layAt } from './big-moves.js'; import { STATUSES } from '../data/statuses.js'; import { windSeen, windAt } from './wind-clip.js'; import { createLooks } from './last-ultimates-fx.js';
import { liveScenes } from './live-scene.js'; import { t } from '../render/player-text.js';
import { packLife } from './pack-door.js'; import { groundMarks, seeFight } from './ground-marks.js';
import { BODY_WIDE, createStandAside } from './stand-aside.js'; import { createMeleeHits } from './melee-hit.js'; import { createStrongHits } from './strong-hit.js'; import { createLevelMoment, levelLight } from './level-moment.js'; import { armedWith, bladesOf, createBladeDance } from './blade-dance.js';
import { SCENE_TIMING } from './scene-timing.js'; import { veilAt } from '../data/boss-look.js'; import { createBossMoments, fallRow, fallPose, bossCues } from './boss-moments.js'; import { bossFallAge, bossFallFx, bossLandMs, createFightFeel, heroFallAge, heroFallMs, heroLandMs, heroVeil, leaderFallFx, roarFx, scatterOf } from './fight-feel.js'; import { BOSS_DOWN, BOSS_MEET, HERO_DOWN, LEADER_DOWN } from '../data/fight-feel.js'; import { roomOfHunt } from '../data/boss-halls.js';
export { readHunt, SCENE_TIMING };   // the scene's reader and clocks, on its public surface (tests drive scenes with them)
const LINGERS_MS = 1200, MAX_FLOATS = 64, MAX_KEYS = 4096, PRUNE_AT = 512;
/* FX-01: every number starts over the middle of its body; a burst is spread where it is drawn, once its words are measured (world/core/plates.js
   placeFloats, owner 2026-12-26). The big numbers start higher (FX-02). */
const NAME_DY = -12, BIG_DY = -14, LEVEL_DY = -26;   // above the head anchor (core/compose.js: a float over a drawn unit starts clear of its name)

/**
 * @param {{timeline: object, book: object, wear?: (id: string) => boolean, falls?: () => boolean, read: () => object}} o   (falls: a kill's items fall, loot-fall.js)
 *   timeline  the character's timeline (positionAt, clientAt, tileMs)
 *   book      the world's sprite book (core/book.js): clip fps and lengths
 *   wear      (sprite id) => can it be drawn now (wardrobe.js)
 *   read      readHunt(cs) (scene-read.js), re-read every event and frame so any advance() caller stages on the snapshot as it is now
 */
export function createHuntScene(o) {
  const { timeline: tl, read: readNow, falls: falling } = o, wardrobe = createWardrobe(o), { book, wearing } = wardrobe;   // S15; no closure below reads `o`: its `wear` reaches the pane that made it
  const keys = new Set();
  let floats = [], kicks = []; const queue = createFxQueue(), looks = createLooks();   // kicks: heavy blows on or by the viewed hero (combat-juice.js kickOf)
  const dead = new Map(), bleed = new Map(), target = new Map(), risen = new Map(), ringed = new Map(), shells = new Map(), hops = new Map(), winds = new Map(), fighting = new Set();   // fighting: ground-marks.js; hops: big-moves.js; winds: wind-clip.js; ringed: the monsters the viewed hero's target ring has shown on (TARGET_FX); shells: shells.js
  const lie = new Map();   // S6: unit -> { dir, diag }, the facing a unit fell with
  const life = packLife(), aside = createStandAside();   // S12: the sideways shift each monster is drawn with (stand-aside.js)
  const glanced = new Map();   // unit -> the instant its last glance shows (GLANCE_FX.gapMs apart)
  const aimed = new Map();   // S13: unit -> the side ('e'|'w') an aim-only shooter last shot to (a foe straight above or below keeps it)
  const dance = createBladeDance(), melee = createMeleeHits(), strong = createStrongHits(), feel = createFightFeel();   // the weight of a blow (fight-feel.js); a hero's Spirit Blades (blade-dance.js); a hero's melee blow, felt (melee-hit.js), and its strong ability's landing (strong-hit.js)
  const perUnit = [...feel.kept, ...melee.kept, ...strong.kept, dance.kept, dance.stands, life, dead, bleed, target, fighting, risen, lie, glanced, aside, aimed, ringed, shells, hops, winds, wardrobe.worn];
  const bosses = createBossMoments(), lootFall = createLootFall(); let bossBody = null;   // { kind, spot, start, owed }: the last boss to fall here, `owed` until his loot has (loot-fall.js boss)
  const marks = createSpellMarks();   // a monster's spell, seen coming (spell-marks.js)
  /* THE ANIMATION HOOK (clip-hook.js): a blow swings, a landed blow flinches, a kill falls, each on its own event */
  const hook = createClipHook({ book, timeline: tl, foes: (u, tt) => teamOf(u) !== teamOf(tt), motion: (u) => SKILL_MOTION[roleOf(u)] || null, clip: (ev) => (isHero(ev.u) && ABILITY_CLIP[ev.ability]) || null });  /* S7: the client instant of the last frame drawn and the units it drew standing */
  let drawnAt = null;
  const standing = new Set();
  const roster = createRoster();   // who each hero unit is, remembered (hero-roster.js R1, R2)
  const fresh = () => roster(readNow());
  let read = fresh();
  const roleKind = (u) => { const k = kindOf(u); return k && Object.prototype.hasOwnProperty.call(ROLE_OUTFIT, k) ? k : null; }, isHero = (u) => read.heroes.has(u) || (read.units.get(u) || {}).side === 'hero' || roleKind(u) !== null;
  const ours = (u) => isHero(u) && !(read.foes && read.foes.has(u)), teamOf = (u) => (read.foes && read.foes.get(u)) || (isHero(u) ? 0 : -1);   // the viewer's side: an arena's other parties are not (scene-read.js foes)
  /* a boss is one by the pose's flag or by his row: the pose does not list him when he came after the last save */
  const isBoss = (u) => !!((read.units.get(u) || {}).boss || MONSTERS[kindOf(u)]?.boss);
  /* S9: the server instant the frame being drawn shows (null before the timeline has a clock), and whether the
     snapshot holds monster `u` dead at an instant the screen has reached. */
  let shownAt = null;
  const serverDead = (u) => {
    const r = read.units.get(u);
    return !!r && r.alive === false && !(tl.heldAt && drawnAt !== null && tl.heldAt(u, drawnAt)) && r.side !== 'hero' && shownAt !== null && Number.isFinite(read.poseAtMs) && shownAt >= read.poseAtMs;
  };
  /* S11: a hero the hunt no longer holds, on a screen that has reached a snapshot which does hold heroes. */
  const left = (u) => isHero(u) && u !== read.viewed && !read.here.has(u) && !dead.has(u) && shownAt !== null && Number.isFinite(read.poseAtMs)
    && shownAt >= read.poseAtMs && Array.from(read.units.values()).some((r) => r.side === 'hero');
  const roleOf = (u) => (read.heroes.get(u) ? read.heroes.get(u).role : isHero(u) ? null : 'monster');
  /* A monster's kind: the snapshot's, else the timeline's unit book (a corpse played after the
     snapshot dropped it). Unknown is null and the unit is not drawn (never a stub box). */
  const kindOf = (u) => read.units.get(u)?.kind || tl.kindOf?.(u) || null;
  const spriteOf = (u) => {
    if (isHero(u) || (u === read.viewed && read.look)) {
      const m = read.heroes.get(u), role = (m && m.role) || roleKind(u);
      return wearing(u, (u === read.viewed && read.look) || (m && m.look) || outfitSprite(m && m.outfit, role), role);
    }
    const kind = kindOf(u);
    /* A called boss wears his own art (monster-art.js): the one place a kind becomes a sprite. */
    return (kind && HUNT_ART_ALIAS[kind]) || kind;
  };
  /* A hero's colors: the viewed hero's own section, everyone else's seat (the server's party_people), so a party draws each other as each is. A monster has none. */
  const dyeOf = (u) => {
    if (u === read.viewed) return read.dye;
    const m = read.heroes.get(u), who = m ? read.people.get(m.seat) : null;
    return who ? who.dye : null;
  };
  const glowOf = (u) => { const m = read.heroes.get(u), who = m ? read.people.get(m.seat) : null; return u === read.viewed ? read.glow : who ? who.glow : null; };   // a weapon glow, as the colors
  const unnamed = new Set(), liesMs = (u) => (isHero(u) ? SCENE_TIMING.heroCorpseMs : (fallRow(spriteOf(u)) || {}).allMs || (isBoss(u) ? bossLandMs(fallMsOf(spriteOf(u))) + BOSS_DOWN.lieMs : SCENE_TIMING.corpseMs));
  /* A death clip's length (its south frames at its fps), 0 without one. */
  const fallMsOf = (id) => {
    const c = id && book.sprite(id) && book.sprite(id).anims && book.sprite(id).anims.death;
    return c && c.fps ? Math.round((book.frames(id, 'death', 's') * 1000) / c.fps) : 0;
  };
  /* `on`: the unit whose art height the lift is a fraction of; `by`: whose effect it is, none for a reward; `tier`, `plain`: fx-queue.js */
  function addFx(id, start, place, lift, lifeMs, on, by, tier = /** @type {number} */ (FX_TIER.keep), plain = false) {
    if (!id) return;
    const u = on !== undefined ? on : place.follow, life = fxLifeOf(book, id, lifeMs); if (life > LINGERS_MS && place.follow !== undefined && !isHero(place.follow)) place = { ...place, ends: place.follow };   // a mark or a ring never hangs over the dead
    push({ id, start, life, lift: lift || 0, on: u !== undefined ? spriteOf(u) : null, by, tier, plain, ...place });
  }
  const push = (e) => queue.push(e, ownerOf(e.by, read.viewed, isHero), read.show);
  const dropIt = (e) => { push(e); if (e.beam) huntCue({ type: 'pillar' }, { start: e.start + SEAL_FALL.lightMs, now: drawnAt ?? e.start, drawnAt, read, isHero, isBoss, kindOf }); };   // an item off a body, and the hum of a find's light
  const tierBy = (ev) => tierOf(ev, { hero: isHero(ev.u), boss: isBoss(ev.u), skill: isSkill(ev) });
  function addFloat(u, type, text, kind, start, big, heavy, by, faint) {
    if (!read.shown(type, isBoss(u), u, by)) return;
    const p = tl.positionAt(u, start);
    if (!p) return;
    floats.push({ text, kind, unit: u, x: p.x + aside.last(u), y: p.y, dx: 0, dy: big && kind !== 'ultimate' ? BIG_DY : NAME_DY, start, life: SCENE_TIMING.floatMs * (kind === 'ultimate' ? 1.6 : 1), big: !!big, heavy: !!heavy, faint: !!faint });
    if (floats.length > MAX_FLOATS) floats.splice(0, floats.length - MAX_FLOATS);
  }
  function meet(u, start) { const h = tl.hpAt?.(u, start); if (!feel.meets(u, start, drawnAt !== null && start - drawnAt <= SCENE_TIMING.staleMs && standing.has(u), h ? h.hp / h.maxHp : undefined)) return; push(roarFx(u, start, FX_TIER.boss)); kicks.push({ at: start, amp: BOSS_MEET.kick }); huntCue({ type: 'boss_fall', sound: 'enrage', t: u }, { start, now: start, drawnAt, read, isHero, isBoss, kindOf }); }   // fight-feel.js FF-6
  const feels = () => !(read.show && read.show.bits === 'off'), at = (u) => ({ follow: u }), say = (u, words, kind, start, life) => { const p = fixed(u, start); if (p) floats.push({ text: words, kind, unit: u, x: p.x, y: p.y, dx: 0, dy: LEVEL_DY, start, life, big: true }); };   // what a boss does, over it
  /* where a unit is DRAWN (S12: its tile, and the shift it stands aside with), so a spark or a bolt meets the body on screen; `lands`: where a chain sets it down (T17) */
  const fixed = (u, tt, lands) => { const p = tl.positionAt(u, tt), end = lands && p && p.pull !== undefined; return p ? { x: (end ? p.tx : p.x) + aside.last(u), y: end ? p.ty : p.y } : null; };

  function hit(ev, start) {
    const role = roleOf(ev.u), tier = tierBy(ev), plain = !ev.dot && !isSkill(ev), stood = fixed(ev.u, start), blades = isHero(ev.u) && !ev.dot && !!armedWith(read, ev.u);   // (Spirit Blades draw their own strikes: blade-dance.js)
    /* What flies before the hit lands: the ability's own row (null: it strikes where it stands), else the role's bolt. */
    const a = looks.handOf(ev, stood) || stood, b = fixed(ev.t, start);   // (its reflection's own shot leaves from it)
    /* a monster that shoots or casts (its row's role, or a row `range`) throws its shot when it strikes from past the next tile */
    const row = role === 'monster' ? MONSTERS[kindOf(ev.u)] : null;
    const far = !!(a && b) && Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) > 1.5;
    const shot = row && far ? PROJECTILE.kind[kindOf(ev.u)] || PROJECTILE.monster[row.role] || (monsterRangeOf(row) ? PROJECTILE.monster.shooter : null) : null;
    /* the viewed hero's own worn weapon and ammo (scene-read.js worn): its arrow by tier, its plain blow's spark by weapon */
    const worn = ev.u === read.viewed && read.worn ? read.worn : null;
    const roleBolt = PROJECTILE.role[role] ? (worn && PROJECTILE.ammo[worn.ammo]) || PROJECTILE.role[role] : null;
    const bolt = Object.hasOwn(PROJECTILE.ability, ev.ability) ? PROJECTILE.ability[ev.ability] : roleBolt || shot || null;
    /* a `dot` (a status tick, an echo, an overkill, a guard's share) swings no weapon: nothing flies, only its own or its element's burst */
    const flies = !!bolt && !ev.dot && !ev.burst;
    const land = flies ? start + PROJECTILE.flightMs : start;
    /* S13: an aim-only shooter's shot leaves its drawn bow on the side it turns to (STANCE muzzle), never its chest */
    const st = flies && a && b && isHero(ev.u) ? STANCE[spriteOf(ev.u)] : null;
    const mz = st && st.aim && st.muzzle ? st.muzzle[aimSide(st.aim, b.x - a.x, b.y - a.y, aimed.get(ev.u))] : null;
    if (flies && a && b) addFx(bolt, start, { x: a.x + (mz ? mz[0] : 0), y: a.y, tx: b.x, ty: b.y }, mz ? mz[1] : PROJECTILE.lift, PROJECTILE.flightMs, ev.u, ev.u, tier);
    /* a skill blow with no row of its own plays its role's signature trail (HIT_FX.skill), a basic swing the plain one */
    const skill = !ev.dot && isSkill(ev) ? HIT_FX.skill[role] : null;
    const id = (ev.dot && HIT_FX.once.has(ev.ability) ? null : HIT_FX.ability[ev.ability]) || (!ev.dot && isBoss(ev.u) ? HIT_FX.boss : null) || HIT_FX.element[ev.element] || skill
      || (ev.dot ? null : (ev.crit ? HIT_FX.crit : (worn && HIT_FX.weapon[worn.weapon]) || HIT_FX.role[role])) || null;
    const big = !!BIG_BODIES[(book.sprite(spriteOf(ev.t)) || {}).class], owner = ownerOf(ev.u, read.viewed, isHero);
    const own = flies || !isHero(ev.u) || isHero(ev.t) ? null : melee.land(ev, land, a, b, { role, weapon: worn ? worn.weapon : undefined, skill: isSkill(ev) || blades, big, tier, plain, lift: HIT_FX.lift, owner, show: read.show });
    if (own) push(own);
    const hard = !isHero(ev.u) || isHero(ev.t) || plain ? null : strong.land(ev, land, a, b, { tier: abilityTier(ev.ability), big, lift: HIT_FX.lift, owner, show: read.show });
    if (hard) { for (const e of hard.fx) push(e); if (hard.push) melee.give(ev.t, land, hard.push); if (hard.first && ev.u === read.viewed) kicks.push({ at: land, amp: SCREEN_KICK.dealt }); }
    if (!ev.burst) for (const fx of new Set([blades || (own && plain && !ev.element && !ev.crit) ? null : id, ev.crit && !ev.dot ? HIT_FX.crit : null])) addFx(fx, land, at(ev.t), HIT_FX.lift, undefined, undefined, ev.u, tier, plain);   // (a tick's critical hit: its number alone; a gather's one blast is drawn where it went off: big-moves.js)
    /* the viewed hero's target: a ring under the monster its blow lands on, once, when the hero turns to a NEW monster (TARGET_FX). It was set
       again every time it was half spent, so a red ring sat under every rat the hero fought (Tyler 2026-12-18: "kind of obnoxious"). Only its plain
       blow (damage.js: the one that lands on its chosen target; `follow` is a cleave) sets one: an area attack marks nothing, and no monster twice */
    if (worn && !ev.dot && !ev.follow && !isSkill(ev) && !isHero(ev.t) && !ringed.has(ev.t)) {
      ringed.set(ev.t, land);
      addFx(TARGET_FX.fx, land, at(ev.t), TARGET_FX.lift, TARGET_FX.lifeMs, undefined, ev.u);
    }
    const chip = chipsOf(ev, isHero(ev.t)); if (chip) push({ chip, start: land, life: IMPACT_CHIPS.lifeMs, lift: HIT_FX.lift, follow: ev.t, by: ev.u, tier, plain });
    /* The struck unit flinches as the blow lands (its hit clip, else 1 art px away from the blow). It is never tinted:
       ART_DIRECTION §2, and a white body hid its armor and the miss spark. A status tick is no blow. */
    const d = a && b ? Math.hypot(b.x - a.x, b.y - a.y) || 1 : 1;
    feel.blow(ev, land, { own: ev.u === read.viewed, tier, on: feels() && !(!isHero(ev.t) && faintOf(ev.amount, (read.units.get(ev.t) || {}).hpMax)) }); if (struckBy(ev) !== null) hook.hit(ev.t, land, a && b ? Math.round((b.x - a.x) / d) : 0, a && b ? Math.round((b.y - a.y) / d) : 0);
    return land;
  }

  /* A BLOW THAT DID NO HARM: a spark at the struck unit's edge, on the side the blow came from, and no word. It follows
     the unit, and its toggle is the one the word had. A blow inside gapMs of the last spark on that unit shows none. */
  function glance(ev, start) {
    if (!read.shown('miss', isBoss(ev.t), ev.t, ev.u)) return;
    const last = glanced.get(ev.t);
    if (last !== undefined && Math.abs(start - last) < GLANCE_FX.gapMs) return;
    const a = fixed(ev.u, start), b = fixed(ev.t, start);
    if (!b) return;
    glanced.set(ev.t, start);
    const dx = a ? a.x - b.x : 0, dy = a ? a.y - b.y : 0, d = Math.hypot(dx, dy) || 1;
    addFx(isHero(ev.t) ? GLANCE_FX.hero : GLANCE_FX.monster, start,
      { follow: ev.t, ox: (dx / d) * GLANCE_FX.reach, oy: (dy / d) * GLANCE_FX.reach }, GLANCE_FX.lift, undefined, undefined, ev.u, Math.min(tierBy(ev), FX_TIER.monster), !isSkill(ev));
  }

  /** One timeline event (each key once). `now` is the caller's clock, used only before the first batch. */
  function onEvent(ev, now) {
    if (!ev || keys.has(ev.key)) return false;
    keys.add(ev.key);
    read = fresh();
    if (keys.size > MAX_KEYS) keys.delete(keys.values().next().value);
    const start = tl.clientAt(ev.atMs) ?? now;
    const num = (u, n, land) => {
      const hpMax = (read.units.get(u) || {}).hpMax ?? (tl.hpAt?.(u, land) || {}).maxHp, faint = !isHero(u) && faintOf(n, hpMax), heavy = !faint && weightOf(ev, isHero(u), hpMax);
      addFloat(u, ours(u) ? 'taken' : 'dealt', String(n), ours(u) ? 'hurt' : faint && ev.crit ? 'crit' : 'hit', land, false, heavy, ev.u, faint);
      /* a heavy blow on or by the viewed hero kicks the World (SCREEN_KICK); a status tick never does */
      const kick = heavy && !ev.dot && read.viewed !== null ? (u === read.viewed ? SCREEN_KICK.taken : ev.u === read.viewed ? SCREEN_KICK.dealt : 0) : 0;
      if (kick) kicks.push({ at: land, amp: kick });
    };
    for (const u of [ev.u, ev.t]) if (feels() && Number.isInteger(u) && !isHero(u) && isBoss(u)) meet(u, start); hook.played(ev, start); dance.see(ev, start); for (const e of reapFx(ev, start)) push({ ...e, tier: abilityTier(ev.ability) }); for (const e of bigFx(ev, start, fixed)) push({ ...e, tier: FX_TIER.long }); for (const e of looks.play(ev, start, fixed)) { strong.drawn(ev); push({ ...e, tier: e.follow !== undefined && e.life > 2000 ? FX_TIER.keep : FX_TIER.long }); } for (const [u, h] of hopsOf(ev, start, fixed)) { const was = hops.get(u); if (!was || !(was.at + was.ms > h.at)) hops.set(u, h); }   // ...and a Chain Scythe's chain or sweep
    seeFight(fighting, ev, isHero);
    let land = start;   // a blow with an arrow or a bolt sounds as it lands
    switch (ev.type) {
      /* every landed blow on a monster deals at least 1, so a 0 is a hero whose barrier took all of it: no harm, no number */
      /* (a status_tick floats nothing: its own `dmg` or `heal` carries what landed and on whom, a Mending tick's never a damage number) */
      case 'dmg': if (looks.keeps(ev, start)) say(ev.t, t('battle.death_prevented'), 'xp', start, SCENE_TIMING.floatMs * 1.5); if (ev.amount === 0 && isHero(ev.t)) glance(ev, start); else num(ev.t, ev.amount, land = hit(ev, start)); break;
      case 'miss': glance(ev, start); break;
      case 'heal': {
        if (ev.amount > 0) addFloat(ev.t, 'heal', '+' + ev.amount, 'heal', start, false, false, ev.u);
        /* sized to the heal (HEAL_FX): a tick or a bite of food is a ring under the feet, only a big heal bursts */
        const h = ev.amount > 0 && Number.isInteger(ev.t) ? healFxOf(ev) : null;
        if (h) addFx(h.fx, start, at(ev.t), h.lift, undefined, ev.t, Number.isInteger(ev.u) ? ev.u : ev.t, isSkill(ev) && !ev.dot ? abilityTier(ev.ability) : FX_TIER.tick);
        break;
      }
      case 'cast': {
        const own = stanceFx(ev, start), r = own ? null : CAST_FX.ability[ev.ability] || CAST_FX.role[roleOf(ev.u)]; if (own) for (const e of own) push({ ...e, tier: tierBy(ev) });
        if (r) addFx(r.fx, start, at(ev.u), r.lift, Math.min(CAST_FX.maxMs, r.lifeMs || CAST_FX.maxMs), undefined, ev.u, tierBy(ev));
        if (!ev.echo) addFloat(ev.u, 'ability', bigName(ev) || abilityName(ev.ability), isUltimate(ev.ability) ? 'ultimate' : 'ability', start, isUltimate(ev.ability), false, isHero(ev.u) ? ev.u : read.viewed);
        break;
      }
      case 'kill': { land = feel.landed(ev.t, ev.u, start);   // killed by a shot, it falls as the shot arrives (FF-5)
        /* S6: a unit dies once, though a restart re-runs its death under another id. A hero falls only in a fall its art has (clip-hook.js H2). */
        const falls = !isHero(ev.t) || !!hook.fallAt(spriteOf(ev.t), 0, { dir: 's', diag: null });
        if (falls && dead.has(ev.t)) return true;
        if (falls) { dead.set(ev.t, land); queue.fell(ev.t, land); if (Number.isInteger(ev.u) && ev.u !== ev.t) feel.fell(ev.t, ev.u, land, fixed(ev.u, start), fixed(ev.t, start), { viewed: read.viewed, big: !!BIG_BODIES[(book.sprite(spriteOf(ev.t)) || {}).class], boss: isBoss(ev.t), on: feels() }); if (ev.t === read.viewed && feels()) kicks.push({ at: land + heroLandMs(fallMsOf(spriteOf(ev.t))), amp: HERO_DOWN.kick }); }
        if (!isHero(ev.t)) {
          const iron = !!(falling && falling()), shows = (id) => showsOnGround(read.groundLoot, id, read.level);
          const own = fallRow(spriteOf(ev.t)), after = own ? own.lootMs : isBoss(ev.t) ? bossLandMs(fallMsOf(spriteOf(ev.t))) : 0, spot = iron ? fixed(ev.t, land, true) : null, loot = !iron && ev.loot && typeof ev.loot === 'object' ? Object.entries(ev.loot).filter(([id]) => shows(id)) : [];
          if (spot) dropsOf([...lootFall.seal(start), ...lootFall.coins(kindOf(ev.t)), ...lootFall.take(kindOf(ev.t), start)].filter(shows), land + after, spot).forEach(dropIt);   // the items themselves, under ?ui=iron (loot-fall.js)
          else if (loot.length) {
            addFx(LOOT_FX.fx, land, fixed(ev.t, land, true) || at(ev.t), LOOT_FX.lift, undefined, ev.t);
            addFloat(ev.t, 'loot', loot.map(([id, q]) => itemName(id) + (q > 1 ? ' ×' + q : '')).join(', '), 'loot', land, false, false, read.viewed);
          }
          /* A BOSS FALLS: said big where he stood, as a Level is (playtest loop 2026-12-19); a leader lands with dust and a jolt (FF-9) */
          if (isBoss(ev.t)) { const p = fixed(ev.t, land, true); if (p && !own && feels()) { for (const e of bossFallFx(p, land, after, FX_TIER.boss)) push(e); for (const ms of [0, after]) kicks.push({ at: land + ms, amp: BOSS_DOWN.kick }); huntCue({ type: 'boss_fall', sound: 'slam', t: ev.t }, { start: land + after, now: start, drawnAt, read, isHero, isBoss, kindOf }); } if (p) bossBody = { kind: kindOf(ev.t), spot: p, start: land, after, owed: iron, hunt: read.huntFromMs, room: !!roomOfHunt(read.huntId) }; if (p) floats.push({ text: t('battle.boss_falls', { name: monsterName(kindOf(ev.t)) }), kind: 'xp', x: p.x, y: p.y, dx: 0, dy: LEVEL_DY, start: land + after, life: SCENE_TIMING.levelMs, big: true }); }
          else if (!own && falls && feels() && BIG_BODIES[(book.sprite(spriteOf(ev.t)) || {}).class]) { const p = fixed(ev.t, land, true); if (p) { const e = leaderFallFx(p, land, fallMsOf(spriteOf(ev.t)), FX_TIER.long); push(e); kicks.push({ at: e.start, amp: LEADER_DOWN.kick }); huntCue({ type: 'boss_fall', sound: 'slam', t: ev.t }, { start: e.start, now: start, drawnAt, read, isHero, isBoss, kindOf }); } }
        }
        break;
      }
      case 'xp_group': {
        const v = read.viewed;
        const mine = ev.by && v !== null && Number.isFinite(ev.by[v]) ? ev.by[v] : ev.amount;
        if (v !== null && Number.isFinite(mine) && read.shown('xp', false)) {
          const p = Number.isFinite(ev.x) && Number.isFinite(ev.y) ? { x: ev.x, y: ev.y } : fixed(v, start);
          if (p) floats.push({ text: '+' + t('shell.n_xp', { n: Math.round(mine) }), kind: 'xp', x: p.x, y: p.y, dx: 0, dy: BIG_DY, start, life: SCENE_TIMING.floatMs * 1.5, big: true });
        }
        break;
      }
      case 'boss_phase': say(ev.u, BOSS_CALL_WORDS.shout[ev.phase], 'hurt', start, SCENE_TIMING.levelMs); break;
      case 'eat': case 'drink': addFloat(ev.u, 'supply', itemName(ev.item), 'supply', start); break;
      case 'rare_drop': { const who = Number.isInteger(ev.u) ? ev.u : read.viewed; if (who !== null) addFloat(who, 'loot', itemName(ev.item), 'loot', start, true); break; }
      case 'status_on': if (ev.status === 'bleed') bleed.set(ev.t, Number.isInteger(ev.stacks) ? ev.stacks : (bleed.get(ev.t) || 0) + 1); else if (STATUS_FX[ev.status]) addFx(STATUS_FX[ev.status].fx, start, at(ev.t), STATUS_FX[ev.status].lift, undefined, undefined, Number.isInteger(ev.u) ? ev.u : read.viewed, FX_TIER.strong); shellSeen(shells, ev, start); if ((ev.status === 'not_yet' && ev.from) || (ev.status === 'supper' && ev.from === ev.t)) addFloat(ev.t, 'ability', STATUSES[ev.status].name, 'ultimate', start, true, false, ev.t); if (ev.status === 'not_yet') say(ev.t, t('battle.cannot_die'), 'xp', start, SCENE_TIMING.levelMs); if (ev.status === 'knocked_down') say(ev.t, STATUSES[ev.status].name, 'hurt', start, STATUSES[ev.status].durationMs); break;
      case 'status_off': if (ev.status === 'bleed') bleed.delete(ev.t); shellSeen(shells, ev, start); break;
      case 'target': if (Number.isInteger(ev.u)) target.set(ev.u, ev.t); break;
      /* (an attack with a Counter, src/data/foe-attacks.js, is named over its monster as it starts) */
      case 'spell': marks.open(ev, start, read.huntId); if (isAttack(ev.spell)) addFloat(ev.u, 'counter', abilityName(ev.spell), 'ability', start); if (ev.firm === true) say(ev.u, t('battle.cant_interrupt'), 'hurt', start, ev.ms); windSeen(winds, ev, start); break;
      case 'spell_end': marks.close(ev.u); if (ev.why === 'interrupted' && isBoss(ev.u)) say(ev.u, t('battle.interrupted'), 'xp', start, SCENE_TIMING.floatMs); if (BROKEN_FX.why.includes(ev.why)) addFx(BROKEN_FX.fx, start, at(ev.u), BROKEN_FX.lift, undefined, ev.u); windSeen(winds, ev, start); break;
      case 'counter': addFloat(ev.t, 'counter', t(ev.ok === true ? 'battle.countered' : 'battle.no_effect'), ev.ok === true ? 'xp' : 'ability', start, ev.ok === true); break;
      default: break;
    }
    for (const [cue, ms] of bossCues(ev, fallRow(spriteOf(ev.t)))) huntCue(cue, { start: land + ms, now, drawnAt, read, isHero, isBoss, kindOf });   // its sound as it shows, only while on screen (sound-cues.js)
    const r = EVENT_FX[ev.type];
    if (r && !(r.monsterOnly && isHero(ev.t)) && !(ev.type === 'kill' && fallRow(spriteOf(ev.t)))) {
      const who = r.at === 'viewed' ? read.viewed : ev[r.at];
      if (Number.isInteger(who)) addFx(ev.type === 'kill' ? deathFx(MONSTERS[kindOf(who)], kindOf(who)) || r.fx : r.fx, ev.type === 'kill' ? land : start, ev.type === 'kill' ? fixed(who, land, true) || at(who) : at(who), r.lift, r.lifeMs, who, r.reward ? undefined : Number.isInteger(ev.u) ? ev.u : who, r.reward || ev.type !== 'kill' ? FX_TIER.keep : isBoss(who) ? FX_TIER.boss : FX_TIER.monster);
    }
    return true;
  }

  /* The viewed hero before its unit exists: its outfit at the entrance while the server's travel time runs. It STANDS there, breathing its
     idle as every standing unit does: a walk cycle on a body that does not move is running on the spot (Tyler 2026-12-08). */
  function standIn(now) {
    const e = read.entrance, m = read.self;
    const unit = read.viewed !== null ? read.viewed : -1;
    const id = wearing(unit, read.look || outfitSprite(m && m.outfit, m && m.role), m && m.role);
    if (!e || !id) return null;
    const server = typeof tl.serverNowAt === 'function' ? tl.serverNowAt(now) : null;
    const left = Number.isFinite(read.huntFromMs) && server !== null ? Math.max(0, read.huntFromMs - server) : 0;
    const clips = book.sprite(id).anims || {};
    const { dir, diag } = facingOf(0, 1);
    const name = read.huntName || t('battle.the_hunt');
    return { id, unit, x: e.x, y: e.y, dir, diag, alpha: 1, grey: 0, under: false, dye: read.dye, glow: read.glow,
      anim: clips.idle ? 'idle' : 'walk', frame: idleFrame(book.sprite(id), now, Math.max(0, unit)),
      plate: { text: left > 0 ? t('battle.walking_to_s', { name, left: Math.ceil(left / 1000) }) : (m && m.name) || t('battle.hero'), kind: 'self' } };
  }

  /* S12: the heroes drawn this frame (frame() draws them before the monsters); a monster's stand-aside reads them */
  let upright = [];
  /** One unit's draw record at `now`, or null when it is gone (`at`: a stand-in position). */
  function unitAt(u, now, at) {
    let p = at || tl.positionAt(u, now);
    if (!p) return null;
    const id = spriteOf(u);
    if (!id || !book.sprite(id) || book.sprite(id) === STUB_SPRITE) {
      if (!unnamed.has(u)) { unnamed.add(u); console.warn('[hunt-scene] no sprite for unit ' + u + ' (' + id + '): not drawn'); }
      return null;
    }
    const hero = isHero(u), m = read.heroes.get(u), sp = book.sprite(id), wide = BIG_BODIES[sp.class], clips = sp.anims || {};
    /* Facing: the way it walks; standing, toward the blow it is winding up or swinging, else the foe its next blow is
       queued at (the one it walked up to), else what it last acted on since its last move (no turning back between
       swings, never toward the body it walked away from: Tyler 11-14); else its last heading. */
    /* A blow lands mid-step too (the engine strikes while it walks): a walking unit's swing is asked as well (QA 12-06 #2) */
    const slides = p.pull !== undefined, walks = p.moving && !slides;   // on a chain (timeline.js T17) it takes no steps: posed as standing, on its own hook in that throw (H10)
    const beat = feel.clock(u, now), swing = (slides && hook.throwAt(u, id, tl.clientAt(p.pull))) || hook.swingAt(u, id, beat);   // beat: fight-feel.js FF-1
    /* ...a blow landing before the step it walks is over; the wind-up of a blow at its walk's end waits for it to arrive */
    const act = swing && (!walks || !Number.isFinite(p.until) || swing.at <= tl.clientAt(p.until)) ? swing : null;
    /* what a pack at rest is doing (pack-life.js), or running from its fallen boss (fight-feel.js FF-8), then S12 BEFORE facing, so a monster drawn aside faces the hero from where it is drawn, never the floor beside him */
    const flees = hero || dead.has(u) ? null : scatterOf(u, p, bossBody, now, clips.walk, facingOf); if (flees && !flees.fade) return null;
    const rest = flees || (hero || dead.has(u)) ? flees : life.of(u, p, now, { huntId: read.huntId, heroes: upright, clips, frames: (a, d) => book.frames(id, a, d), fights: !!(act || hook.next(u)) });
    if (rest && (rest.dx || rest.dy)) p = Object.assign({}, p, { x: p.x + rest.dx, y: p.y + rest.dy });
    if (!hero && !dead.has(u)) {
      const foe = (act || hook.next(u) || hook.last(u) || {}).t;
      const shift = aside.shiftOf(u, p, foe, upright, now, wide, BODY_WIDE[sp.class]);   // stand-aside.js
      if (shift) p = Object.assign({}, p, { x: p.x + shift, shift: wide && shift });
    }
    let hx = p.hx, hy = p.hy;
    /* S14 ONE FACING A CLIP: a one-shot reads its foe at its event's instant (`held`), so a foe crossing an octant line never turns it */
    const held = hook.heldAt(u, id, now, act), look = held === null ? now : held;
    /* ...from the tile it stood on or stepped to at that instant (its own next step never turns it either). Walking, the tile its step
       rolls to is where the server struck from: the draw rolls behind at its own pace (SC-25), so it never swings past its foe (SC-10) */
    const stood = (held !== null && tl.positionAt(u, held)) || (p.moving ? p : null);
    const ox = stood ? (Number.isFinite(stood.tx) ? stood.tx : stood.x) + (p.shift || 0) : p.x, oy = stood ? (Number.isFinite(stood.ty) ? stood.ty : stood.y) : p.y;
    if (walks && act) {
      /* WALKING WHILE IT STRIKES: it turns to its foe for the blow's window (kept only if its attack clip has that facing) */
      const q = tl.positionAt(act.t, look);
      if (q && (q.x !== ox || q.y !== oy)) { hx = q.x - ox; hy = q.y - oy; }
    }
    if (!walks) {
      const was = hook.last(u);
      const s = act || hook.next(u) || (was && now - was.at >= 0 && !(tl.clientAt(p.since) > was.at) ? was : null);
      const q = s && tl.positionAt(s.t, look);
      if (q && (q.x !== ox || q.y !== oy)) { hx = q.x - ox; hy = q.y - oy; }
    }
    if (rest && rest.hx !== undefined) ({ hx, hy } = rest);
    let { dir, diag } = sideOn(facingOf(hx, hy), !walks && wide);   // S15
    /* S13 HOW A HERO STANDS IN A FIGHT (scene-pose.js aimSide, guardPose): an aim-only shooter turns to its foe's side */
    const stance = hero ? STANCE[id] || null : null;
    if (stance && stance.aim && (act || (!walks && hook.next(u)))) {
      const side = aimSide(stance.aim, hx, hy, aimed.get(u));
      aimed.set(u, side);
      if (stance.aim.includes(side)) { dir = side; diag = null; }
    }
    let alpha = 1, grey = 0, shade = 0, under = false, /** @type {any} */ corpse = null, x = p.x, y = p.y;
    const rose = risen.get(u);
    if (rose !== undefined) { if (now - rose >= SCENE_TIMING.riseMs) risen.delete(u); else alpha = Math.max(0, now - rose) / SCENE_TIMING.riseMs; }
    if (marks.hiding(u, now)) alpha *= SCENE_TIMING.hideAlpha;
    if (flees) alpha *= flees.fade; if (Number.isFinite(p.fade)) alpha *= p.fade;   // timeline.js T8: a far correction fades out and in, never slides across the ground
    const died = dead.get(u);
    if (died !== undefined) {
      const hpNow = typeof tl.hpAt === 'function' ? tl.hpAt(u, now) : null;   // a unit the server walks again is not dead (HP above 0 now, read as its bar reads it)
      const gone = hpNow ? hpNow.hp <= 0 : (read.units.get(u) || {}).hp === 0;
      if (p.moving && !gone && !serverDead(u)) { dead.delete(u); lie.delete(u); } else {
        const age = now - died;
        if (age >= liesMs(u)) return null;
        if (age >= 0) {
          under = true;
          /* S6: it lies WHERE and the way it fell: the spot it stood on at its death instant, kept from its first
             dead frame. A step the timeline holds past the death (a walk the live engine draws rolling on from the
             last one, a restart dropping the steps after its instant) never moves it. */
          if (!lie.has(u)) { const at = tl.positionAt(u, died) || p; lie.set(u, { dir, diag, hx, hy, x: at.x + aside.last(u), y: at.y, until: at.pull === undefined ? null : tl.clientAt(at.until) }); }
          const fell = lie.get(u);
          ({ x, y } = fell);
          if (fell.until !== null) { const on = tl.positionAt(u, Math.min(now, fell.until)) || fell; x = on.x + aside.last(u); y = on.y; }   // killed on the chain, it comes the whole way in
          /* VW-05: the sprite's own death clip in the nearest facing it has, then its corpse frame; only art without them greys. */
          const boss = !hero && isBoss(u), t = boss ? bossFallAge(age) : u === read.viewed && feels() ? heroFallAge(age) : age; corpse = fallPose(id, age) || hook.fallAt(id, t, fell);
          if (corpse) ({ dir, diag } = corpse); else ({ dir, diag } = fell);
          if (!corpse) grey = Math.min(1, age / SCENE_TIMING.deathFadeMs);
          const dim = hero ? 0.45 * grey : (boss ? BOSS_DOWN.shade : SCENE_TIMING.corpseDim) * (corpse ? Math.max(0, Math.min(1, (t - fallMsOf(id)) / SCENE_TIMING.deathFadeMs)) : grey);
          alpha = (hero ? 1 - dim : 1) * Math.min(1, (liesMs(u) - age) / SCENE_TIMING.corpseFadeMs); shade = hero ? 0 : dim;   // a body goes dark, never see-through
        }
      }
    }
    const walk = clips.walk, air = hops.get(u); ({ x, y } = heldAt(air, now, x, y));   // drawn in by a fire (big-moves.js)
    const moving = walks && !under && !!walk;
    /* VW-11: the walk frame advances with distance walked, at the clip's fps when moving at the playback speed. */
    let frame = corpse ? corpse.frame : moving ? Math.floor((p.d * walk.fps * tl.tileMs) / 1000) : idleFrame(book.sprite(id), now, u);
    let anim = corpse ? corpse.anim : moving ? 'walk' : clips.idle ? 'idle' : walk ? 'walk' : 'idle';
    /* A STANDING unit plays the one-shot its events give it (clip-hook.js): a wind-up, a swing, a flinch, or 1 art px of recoil. */
    let shot = !under && !walks ? windAt(winds, book, u, id, now, { dir, diag, hx, hy }) || hook.clipAt(u, id, slides && act ? Math.min(now, act.w.end - 1) : beat, act, { dir, diag, hx, hy }) : null;
    if (!under && walks && act) {
      const swing = hook.onTheMove(act, now) ? hook.clipAt(u, id, now, act, { dir, diag, hx, hy }) : null;   // H9
      shot = swing && swing.anim && swing.anim !== 'hit' ? swing : null;
      if (!shot) ({ dir, diag } = facingOf(p.hx, p.hy));   // no swing on that facing, or not its strike yet: it keeps walking its own way
    }
    const up = under && !(air && air.by) ? 0 : hopOf(air, now); if (up && !air.by && !air.push && !air.path) shot = airPose(clips.attack, shot, { dir, diag, hx, hy });   // off the ground in a leap (big-moves.js)
    const flat = under ? null : layAt(air, now); if (flat !== null) shot = hook.fallAt(id, flat, { dir, diag, hx, hy }) || shot; if (shot && shot.anim) ({ anim, frame, dir, diag } = shot);
    else if (rest && rest.anim) { if (rest.anim !== 'idle') ({ anim, frame } = rest); [dir, diag] = rest.dir.length > 1 ? [rest.dir[1], rest.dir] : [rest.dir, null]; }
    else if (!shot && !under && !walks && stance && stance.guard) {
      const pose = guardPose(stance.guard, { dir, diag, clips, frames: (a, d) => book.frames(id, a, d), next: hook.next(u), was: hook.last(u), now });   // a guard holder's frame while engaged and not swinging
      if (pose) ({ anim, frame } = pose);
    }
    /** @type {Record<string, any>} */
    const out = { id, unit: u, x, y, anim, dir, diag, frame, alpha, grey, under, dye: dyeOf(u) }; if (shade > 0) out.shade = shade; if (corpse && corpse.ash !== undefined) { delete out.shade; out.ash = corpse.ash; out.alpha = 1; } if (under && !hero && isBoss(u)) out.veil = veilAt(fallRow(id), now - died); else if (under && u === read.viewed && feels()) out.veil = heroVeil(now - died); else if (!hero && feel.meetVeil(u, now) > 0) out.veil = feel.meetVeil(u, now);
    if (up) out.hop = up; if (!under) out.glow = glowOf(u);   // its weapon glow (a hero's shown tier, the server's), never on a corpse
    /* in the Burning Tower a monster stands in the fire's pour, its landing's Keeper burning (towerLookOf) */
    if (read.tower && !hero) out.pour = kindOf(u) && kindOf(u) === read.tower.keeper ? 'keeper' : 'char';
    const gives = under ? feel.thrownAt(u, now) : hero ? null : melee.giveAt(u, now); if (gives || (shot && shot.recoil)) out.recoil = gives || shot.recoil;
    looks.dress(out, u, now, (a, d) => book.frames(id, a, d)); if (!under) {
      /* Every bar is the HP AT THE INSTANT SHOWN (timeline.js T6: heroes too, so it moves live), the snapshot's only as a fallback. */
      const played = tl.hpAt?.(u, now);
      const hp = played ? played.hp : hero ? m && m.hp : (read.units.get(u) || {}).hp;
      /* A hero's max is the server's latest (the party section's hp_max): a Level-up raises it mid-hunt while the
         playback may still hold the old one (hunt-sections.js liveHpOf, the same rule for every HP readout). */
      const serverMax = hero && m && Number.isFinite(m.hpMax) && m.hpMax > 0 ? m.hpMax : null;
      const hpMax = serverMax !== null ? serverMax : played ? played.maxHp : hero ? m && m.hpMax : (read.units.get(u) || {}).hpMax;
      const pool = hero ? read.play?.[u] || m : null, mana = pool ? pool.mana : null, manaMax = pool ? pool.manaMax : null;
      const hpPct = Number.isFinite(hp) && hpMax > 0 ? Math.max(0, Math.min(1, hp / hpMax)) : null;
      const mpPct = Number.isFinite(mana) && manaMax > 0 ? Math.max(0, Math.min(1, mana / manaMax)) : null;
      const mad = hero ? null : bosses.rage(u, kindOf(u), hpPct, now); if (mad !== null) out.rage = mad;
      /* VW-07: shown only when not full. */
      if (hpPct !== null && !flees && (hpPct < 1 || (mpPct !== null && mpPct < 1))) { out.bar = hpPct; out.barKind = 'pct'; if (mpPct !== null) out.mana = mpPct; }
      if (hero) out.plate = { text: (m && m.name) || (u === read.viewed ? t('battle.hero') : null), title: u === read.viewed ? read.title : null, kind: read.foes ? (ours(u) ? 'peer' : 'rival' + read.foes.get(u)) : u === read.viewed ? 'self' : 'peer' };
      /* WHO THIS IS, for the player menu (a right-click on the sprite): the server's party_people by seat. */
      if (hero && m && u !== read.viewed) {
        const who = Number.isInteger(m.seat) ? read.people.get(m.seat) : null;
        out.ref = { player: { id: who ? who.id : null, name: (who && who.name) || m.name, slot: who ? who.slot : null } };
      } else if (!hero) {
        const kind = spriteOf(u);
        if (kind) out.ref = { monster: kind };
        if (isBoss(u)) out.plate = { text: (read.units.get(u) || {}).name || monsterName(kindOf(u)) || null, kind: 'foe' };
        /* Monster names on: a living monster wears its name in the bystander tone, and gives way in a crowd (core/plates.js) */
        else if (read.names) { const k = kindOf(u); if (k) out.plate = { text: monsterName(k), kind: 'ambient', yields: true }; }
      }
      if (out.plate && !out.plate.text) delete out.plate;
      const stacks = bleed.get(u) || 0;
      if (stacks > 0 && (hero ? read.mine(u) : read.shown('bleed_badge', isBoss(u)))) out.badge = stacks;
    }
    return out;
  }

  /* A LEVEL GAINED (level-moment.js): the engine sends no `level` event, so the light, the words and the chime are raised here from the server's Level */
  const levelsUp = createLevelMoment();
  function levelMoment(now, watched) {
    for (const { unit, level, own } of levelsUp(read.levels || [{ slot: 'viewed', unit: read.viewed, level: read.level }], read.viewed, watched)) {
      if (own) huntCue({ type: 'level', u: unit, skill: 'level', level }, { start: now, now, drawnAt, read, isHero, isBoss, kindOf });
      push(levelLight(unit, now));
      const p = read.shown('level', false, unit) ? tl.positionAt(unit, now) : null;
      if (p) floats.push({ text: t('battle.level_3', { lv: level }), kind: 'xp', unit, x: p.x, y: p.y, dx: 0, dy: LEVEL_DY, start: now, life: SCENE_TIMING.levelMs, big: own });
    }
  }

  /**
   * The draw state at `now` (the timeline's clock).
   * @param {number} now
   */
  function frame(now) {
    read = fresh();
    const watched = drawnAt !== null && now - drawnAt <= SCENE_TIMING.staleMs;
    levelMoment(now, watched); lootFall.see(read.huntFromMs, read.loot, now, watched, read.coins, read.pays); lootFall.found(read.huntFromMs, read.seals, watched);
    if (bossBody && (bossBody.hunt !== read.huntFromMs || !watched)) bossBody = null;
    if (bossBody && bossBody.owed && now >= bossBody.start + bossBody.after && now - bossBody.start < LOOT_FALL.bossMs) {
      const his = lootFall.boss(bossBody.kind, now).filter((id) => showsOnGround(read.groundLoot, id, read.level));
      if (his.length) { bossBody.owed = false; dropsOf(his, now, bossBody.spot).forEach(dropIt); }
    }
    let hero = null;
    const units = [];
    const ids = tl.units();
    /* S4: per-unit state never outlives the unit's track (a long hunt respawns thousands). */
    if (perUnit.reduce((n, m) => n + m.size, 0) + hook.size() > PRUNE_AT) {
      const live = new Set(ids);
      for (const m of perUnit) for (const k of m.keys()) if (!live.has(k)) m.delete(k);
      for (const k of hook.keys()) if (!live.has(k)) hook.forget(k);
    }
    hook.look(now);
    /* S9: what the snapshot holds dead at an instant on screen is dead here; it falls only if the last frame (still
       current) drew it standing. */
    const server = typeof tl.serverNowAt === 'function' ? tl.serverNowAt(now) : null;
    shownAt = server !== null && typeof tl.delayMs === 'function' ? server - tl.delayMs() : null;
    const onScreen = drawnAt !== null && now - drawnAt <= SCENE_TIMING.staleMs;
    for (const u of ids) if (!dead.has(u) && serverDead(u)) dead.set(u, onScreen && standing.has(u) ? now : now - liesMs(u));
    drawnAt = now;
    standing.clear();
    /* heroes first (S12 reads where they are drawn), the frame's order kept */
    const got = new Map();
    upright = [];
    for (const u of ids.filter((v) => isHero(v)).concat(ids.filter((v) => !isHero(v)))) {
      if (left(u)) { if (tl.forget(u, now)) { for (const m of perUnit) m.delete(u); hook.forget(u); } continue; }   // S11
      const d = unitAt(u, now);
      if (!d) {
        /* S8: a corpse that has lain its time is finished: forgotten here and by the timeline */
        const died = dead.get(u);
        if (died !== undefined && now - died >= liesMs(u) && tl.forget(u, now)) { for (const m of perUnit) m.delete(u); hook.forget(u); }
        continue;
      }
      if (!d.under) standing.add(u);
      if (isHero(u)) upright.push(d);
      got.set(u, d);
    }
    for (const u of ids) { const d = got.get(u); if (!d) continue; if (u === read.viewed) hero = d; else units.push(d); }
    /* BEFORE THE FIRST SWING (just entered, travelling, or reloaded): the viewed hero stands at the
       ground's entrance instead of leaving the screen empty, its line counting the server's travel
       time ("Walking to Mill Cellar (18 s)"; travel_s is the server's one data value). */
    if (!hero && read.entrance) hero = (read.viewed !== null && unitAt(read.viewed, now, read.entrance)) || standIn(now);
    /* S12 (a monster engaged straight above or below a hero stands aside) is drawn in unitAt: stand-aside.js */
    const tgt = read.viewed !== null ? target.get(read.viewed) : undefined;
    for (const d of units) if (d.unit === tgt && !d.under) d.target = true;
    const aimOf = (u) => target.get(u) ?? (read.units.get(u) || {}).target, aims = aimsOf((hero ? [hero] : []).concat(units), aimOf, isHero, read.viewed);   // combat-juice.js
    for (const d of units) if (aims.has(d.unit)) d.aim = aims.get(d.unit);
    const everyone = (hero ? [hero] : []).concat(units), signs = groundMarks({ hunt: read.huntId, playing: read.playing }, everyone, aimOf, isHero, kindOf, (u) => fighting.has(u));
    if (signs.size) for (const d of everyone) if (signs.has(d.unit)) d.sign = signs.get(d.unit);
    /* VW-06: a shield's wards round each hero that holds one now. */
    const alphaOf = (by) => ownerAlpha(read.fx, ownerOf(by, read.viewed, isHero));   // THE EFFECTS SLIDERS (fx-prefs.js): an effect's opacity is its owner's
    const shields = shieldsOn((hero ? [hero] : []).concat(units.filter((d) => isHero(d.unit))), (u) => (read.play?.[u] ? read.play[u].shield : u === read.viewed ? read.viewedShield : 0), now, alphaOf);
    floats = floats.filter((e) => now - e.start < e.life);
    kicks = kicks.filter((k) => now - k.at < SCREEN_KICK.lifeMs);
    /* the shield, then each blow's effect or chip spray, one that follows a unit where it is DRAWN this frame (scene-fx.js) */
    const drawn = new Map((hero ? [hero] : []).concat(units).map((d) => [d.unit, d]));
    const effects = effectsAt(queue.live(now), now, { first: shields.concat(shellsAt(shells, units, now, alphaOf)), drawn, tl, alphaOf, soft: read.soft }).concat(bladesOf(dance, now, drawn, read, isHero, alphaOf));
    const shown = floats.filter((e) => now >= e.start).map((e) => ({ id: e, text: e.text, kind: e.kind, unit: e.unit, x: e.x, y: e.y, dx: e.dx, dy: e.dy, age: now - e.start, life: e.life, big: e.big, heavy: e.heavy, faint: e.faint }));
    const heroes = (hero ? [hero] : []).concat(units.filter((d) => !d.under && isHero(d.unit))).map((d) => ({ x: d.x, y: d.y }));   // a group spell marks each (spell-marks.js)
    /* fall-hold.js F2: how long the viewed hero's fall has left to play (its death clip's length from its drawn death), else null */
    const died = read.viewed !== null ? dead.get(read.viewed) : undefined;
    const fall = died !== undefined && hero && hero.under ? Math.max(0, died + (feels() ? heroFallMs(fallMsOf(hero.id)) : fallMsOf(hero.id)) - now) : null;
    const { fight, foes, mates, way } = fightOf(hero, units, isHero, life.ahead(hero, now), bossBody && now >= bossBody.start && now - bossBody.start < bossBody.after + BOSS_DOWN.lieMs ? bossBody.spot : null);
    units.push(...looks.twins([...drawn.values()], now, isHero, (i, a, d) => book.frames(i, a, d))); return { hero, units, finds: falling && falling() ? { by: read.finders, ...lootFall.told(now), shows: (key) => showsOnGround(read.groundLoot, key.startsWith('item:') ? key.slice(5) : sealId('rare'), read.level) } : null, fight, foes, mates, way, floats: shown, fx: effects, fall, bossLate: bossBody ? bossBody.after : 0, bossFell: !!bossBody && now >= bossBody.start && now - bossBody.start < LOOT_FALL.bossMs, bits: read.show && read.show.bits, kick: kickOf(kicks, now), marks:marks.frame(now, { heroes, gone: (u) => dead.has(u) || serverDead(u), alpha: read.fx ? read.fx.marks : 1 }) };
  }

  return {
    onEvent,
    frame(now) { const f = frame(now); wardrobe.rest(); return f; },
    show: wardrobe.show,   // the World pane showing this scene now: its sprite book and its `wear` (S15)
    /**
     * A restart of the live view (live-link.js _restart) found these units standing at `now`. The
     * drawing follows it both ways: a monster drawn dead that the server's world holds alive fades
     * back in (never pops up off its corpse), and a monster drawn STANDING that is no longer in that
     * world falls where it stands (left drawn, it stood at its last tile with an empty bar).
     * S7 ONLY WHAT WAS ON SCREEN FALLS: "drawn standing" is the last frame's, and only while that frame
     * is current (staleMs). A scene coming back (another character was viewed, a hidden tab) shows a
     * monster that died meanwhile as gone, never falling anew at its last tile (Andy a17, v0.2.33:
     * "switching characters brings dead monsters back on screen").
     */
    revive(alive, now) {
      if (!alive) return;
      read = fresh();
      marks.keep(alive);
      const tt = Number.isFinite(now) ? now : null;
      for (const u of alive) {
        if (!dead.has(u)) continue;
        dead.delete(u); hook.stand(u); lie.delete(u);
        if (tt !== null) risen.set(u, tt);
      }
      if (tt === null) return;
      const onScreen = drawnAt !== null && tt - drawnAt <= SCENE_TIMING.staleMs;
      for (const u of tl.units()) {
        if (alive.has(u) || dead.has(u) || isHero(u)) continue;
        dead.set(u, onScreen && standing.has(u) ? tt : tt - liesMs(u));
      }
    },
    /** For tests: how many effects and floats are live, the keys played, and the units drawn dead. */
    stats: () => ({ fx: queue.size(), floats: floats.length, played: keys.size, dead: dead.size, marks: marks.size() }),
  };
}

/* S5 THE CHARACTER'S ONE LIVE SCENE for a hunt, kept across a switch of the viewed character (live-scene.js liveScenes) */
export const { liveSceneOf, endLiveScene } = liveScenes((cs, { book, wear, falls, peers }) => createHuntScene({ timeline: cs.timeline, book, wear, falls, read: () => readHunt(cs, peers) }));
