#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-scene.mjs — THE LIVE HUNT PLAYS SMOOTHLY, ONCE, AND FROM THE SERVER.
//
//   node tests/hunt-scene.mjs           the rules
//   node tests/hunt-scene.mjs --mutate  every planted defect must turn a NAMED rule RED; a copy that cannot load, a throw or a line with
//                                       no SC id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//   node tests/hunt-scene.mjs --mutate --only=SC-16   just the mutants whose name holds that text
//
// mutant-anchors: src/hunt-view/scene.js src/hunt-view/clip-hook.js src/hunt-view/stand-aside.js src/hunt-view/scene-fx.js src/hunt-view/scene-pose.js src/hunt-view/hero-roster.js src/hunt-view/timeline.js src/data/hunt-vfx.js src/data/hunt-outfits.js src/world/core/compose.js src/hunt-view/combat-juice.js src/world/core/mark-shapes.js src/world/core/hunt-atmos.js src/hunt-view/loot-fall.js src/hunt-view/level-moment.js src/world/render/moment-light.js src/hunt-view/ground-loot.js src/session/piece-sections.js src/world/core/wind.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/
//
// Rendering timing is independent of simulation and persistence (Tyler 10-18).
// These drive the REAL CharacterSession, timeline and scene (src/hunt-view/
// scene.js) over the shipped atlas manifests and compose the frame the canvas
// paints (src/world/core/compose.js):
//   SC-1  A NEW ENVELOPE MID-ANIMATION DOES NOT RESTART IT: after a restating
//         envelope the walking hero keeps its place and its walk frame, and a
//         running effect keeps its age (it is not re-started at 0, nor doubled)
//   SC-2  AN EVENT ID PLAYS ONCE: restated batches and a second delivery of the
//         same event add no effect, float or recoil
//   SC-3  INTERPOLATION STAYS WITHIN THE TRACK: every drawn unit stands on the
//         segment between the two steps around the instant shown, never past the
//         last step, and holds the last tile once the track ends
//   SC-4  FRAME-RATE INDEPENDENCE: the same instants drawn by a 30 fps and a
//         144 fps loop give the same units, walk frames, facings, floats and effects
//   SC-5  EVERY EVENT TYPE IS MAPPED (FX-05): each EVENT_TYPES key has an
//         EVENT_FX row or an explicit null, every effect named exists in the vfx
//         atlas, every outfit walks in all eight facings in the hunt atlas, every
//         ranged role's basic attack has a shipped bolt and every role a basic hit
//   SC-6  THE FRAME DRAWS IT: hunt-set sprites (never a stub) with the diagonal
//         frame of a diagonal step, vfx-set effects, a
//         corpse playing its death clip then lying as its corpse frame beneath the standing,
//         HP bars only when not full, a wand's and a staff's basic attack
//         drawn as its own bolt flying to the target, then its hit
//   SC-7  FLOAT TOGGLES: the bleed badge shows over a boss and not over a
//         regular monster by default; a hidden float type never shows
//   SC-11 A KILL MID-STEP: a rat killed while it walks finishes the step dead and lies
//         as its corpse with no bar (it was drawn standing at 0 HP for ever)
//   SC-8  BOUNDED: a unit the pose stops listing is forgotten once its corpse
//         time has passed, so a long hunt's frame does not grow with its kills
//   SC-9  ONE LOOK: the viewed hero wears the outfit the server says it chose (the
//         same sprite the town draws, session/hero-look.js), never its weapon
//         role's default — a druid-clad sword hero never flips to the knight
//   SC-10 NO SPIN: a hero standing between swings keeps facing its target; it
//         never turns back to its last walk heading and round again each swing
//   SC-18 NO LOOK BACK (Tyler 2026-11-14: "the character faces away from the mob before starting to fight it"): a hero that
//         killed one monster and walked to the next stands facing the foe its next blow is queued at, and with none queued
//         its walk heading, never the body it walked away from (standing still by its kill, it keeps facing it: SC-10)
//   SC-45 SPIRIT BLADES (src/hunt-view/blade-dance.js): three round empty hands, behind and before; one attack is three strikes and one number; out and home when the engine says.
//   SC-35 ONE FACING A CLIP (scene.js S14, clip-hook.js H7; art director 2026-12-11): a swing at a rat walking across an octant line
//         faces where its blow lands for the whole clip; a flinch keeps the facing it was struck in to its last frame, then the
//         tank turns with its foe again; a swing struck from one tile keeps that facing as its striker walks on to the next;
//         a strike that lands on two foes at once (a ring) faces the first from its first frame to its last
//   SC-13 A SNAPSHOT AHEAD OF THE SCREEN NEVER CUTS A DEATH SHORT (scene.js S9): a monster the
//         pose lists dead stands until its kill plays in the window behind it, then lies as its corpse
//   SC-12 THE LEVEL-UP MOMENT: "Level N" rises over the viewed hero once when the
//         server's Level goes up, never on a mount or reload, and not when its
//         Combat text toggle is off (designer 2026-10-22); the same rise raises ONE level-up sound cue (its
//         `levelup` chime, Tyler 2026-12-20), with the toggle off too, never on a mount
//   SC-42 A STRIKE ON THE MOVE IS SHORT (2026-12-24): a walking hero shows the frames round its blow and walks the rest of the way; the whole
//         swing on the move slid it up to 5 tiles in one held pose
//   SC-27 A BLOW MID-STEP (QA 12-06 #2): a unit whose blow lands while it walks turns to its foe and swings
//   SC-28 PASSING BY (QA 12-06 #7): a monster walking past a hero, fighting someone else, keeps its line (no S12 bow-out)
//   SC-25 ITS OWN PACE (QA 12-06 #8): a server-track step rolls at the unit's measured pace, never a fixed tile time
//   SC-26 FAR CORRECTION (QA 12-06 #6): a restart that moves a unit several tiles fades it out and in, never a slide through walls
//   SC-29 A MONSTER'S SHOT (Tyler 12-06): a monster that shoots or casts throws a projectile when it strikes from range
//   SC-14 A BLOW THAT DID NO HARM IS A SPARK, NOT A WORD (Tyler 2026-11-04): a miss, a dodge and a barrier's 0 on a
//         hero draw the spark on the side the blow came from, a hero's miss the scuff on the monster, and none of them
//         a float; one shows at a time on a unit under a full box's blows; 150 ms and gone; its toggle hides it
//         (the log's line for it all: tests/hunt-view-core.mjs LOG-4; nothing is immune since Tyler 2026-11-06)
//   SC-15 A HIT NEVER REPAINTS THE SPRITE (ART_DIRECTION §2, §11): facing a way its flinch is drawn, the struck unit plays its hit
//         clip in place; facing a way it is not, its draw entry is the entry it has once the hit has passed, 1 art px away from
//         the blow; either way its name, bar and tone stand (the hook itself: tests/hunt-clips.mjs)
//   SC-16 A MONSTER'S SPELL IS SEEN COMING (Tyler 2026-11-08; src/hunt-view/spell-marks.js): a marked spell's `spell` event marks the
//         server's own tiles (marks.js markOfEvent on the ground's grid) and the mark fills in even steps over its windup, on the
//         ground under every actor (the composed frame's `marks`); its `spell_end` clears it; a caster that falls in its windup takes
//         its mark with it; a GROUP spell marks no ground but every hero standing, each with a ring that closes in
//   SC-43 A SHIELD THAT IS UP SHOWS ON EVERY HERO: its wards circle each one who holds a shield now, a party mate as well as the viewed one
//   SC-44 A BOSS KEEPS ITS FACE IN THE FIGHT AND NEVER HIDES A HERO: a foe up and beside a boss's wide body is met side on, the boss drawn clear of him
//   SC-32 BOW AND HATCHET FACINGS (lane/archer-ns-aim): every bow shot raises the bow, its arrow leaves the bow; the hatchets' north X
//   SC-30 COMBAT FEEDBACK (lane/hunt-atmosphere 12-06): each standing monster's aim names the hero the ENGINE says it attacks
//         (yours marked as yours), a blow of a quarter of its target's max HP prints heavy, a landed blow throws chips of its element
//   SC-34 THE SCREEN'S KICK (lane/visual-alive-1211): a heavy blow on or by the viewed hero jolts the World whole art px, then rests
//   SC-31 A GROUND'S AIR (src/data/world/hunt-atmos.js): drips off a wall's foot, the
//         shimmer on its sewage, dust only in torchlight, all whole pixels on the beat; Idle animations off draws none
//   SC-44 THE WIND ON AN OPEN GROUND (src/data/world/hunt-wind.js): each row names a real hunting ground and real tones, its ripples lie on open brook only,
//         its wheat bends as a gust passes and stands up again, dust rises only from walking feet in a dirt yard, and Particles off leaves the brook alone
//   SC-45 WHAT NEVER QUITE STANDS STILL (src/data/world/hunt-stir.js): water, steam, sparks, mist. Every row names things its ground has; a moved piece of painted water
//         stays on open water inside one square of the canvas and off whatever lies on it; steam and smoke never cross a body; Particles off leaves the water alone
//   SC-46 A GROUND'S OTHER LOOKS (src/data/world/ground-looks.js): picked from the server's clock, so every party there sees the same one, and kept while it is on screen; most of the time the ground is as it is; a look changes no tile a
//         hero walks, no monster and nothing that stands there, and its paint covers its own part of the ground only
//   SC-47 NO FIGHT STANDS IN A STILL PICTURE (a real hunt filmed 2026-12-27: nothing moved at the Tanyards' first fight): round every pack of every ground, in the part of the picture
//         no window covers, the ground itself moves
//   SC-17 THE EFFECTS SLIDERS (Tyler 2026-11-08: "settings/opacity sliders for on screen effects"): a slider set in Settings
//         (settings-model.js write) is put to the server with the residue, and a reload (a new session on the envelope whose
//         client_state holds it) draws each effect at its OWNER's opacity: the viewed hero's, another hero's, a monster's (0 draws
//         none); a reward is never dimmed; the Danger marks slider scales the mark's wash and never goes under half
//   SC-19 MONSTER NAMES (Tyler 2026-11-14: "should be a toggle to turn on enemy names right?"): off by default, so only the boss
//         is named; turned on in Settings it is put with the residue, and after a reload every LIVING monster wears its name
//         (bits.js monsterName) as a plate that gives way in a crowd (core/plates.js), the boss keeps its own; a corpse is
//         never named; turned off, no name from the next frame
//   SC-36 ONE BODY A MONSTER (owner 2026-12-18): no two living monsters drawn under half a tile apart (src/hunt-view/stand-aside.js); a monster's
//         corpse is dimmed and gone in about 3 s
//   SC-21 SIDE BY SIDE (lane/hunt-overlap 12-06): a monster on the tile straight north of the standing hero is drawn
//         0.3-0.5 tile aside (scene.js S12), never stacked on his head
//   SC-22 ON THE DRAWN BODY (lane/hunt-polish 12-06): a blow on that monster sparks and floats where it is drawn, and the painted
//         float starts over its head (core/compose.js), naming its unit so the backend lifts it over that unit's name plate
//   SC-23 PROPS BEHIND, NEVER ON A HEAD: a unit on the tile straight south of a standing prop is drawn PROP_ASIDE tile aside
//   SC-24 THE FALL IS SEEN (src/session/fall-hold.js F1-F3): a died end of a watched hunt holds the hunt view and the Defeated
//         card until the viewed hero's death clip has played (the scene's frame().fall), never past MAX_MS, never when unwatched
//   SC-38 A NEW MAX IS NO WOUND: a full monster resized by a depth step stays full while the screen crosses from one batch to the next, and a dead one reads 0 until it stands again
//   SC-41 A FOUND TRAIT PIECE FALLS AS ITS SEAL (?ui=iron): from the next body whatever the pace, the best first, longer on the ground than the rest,
//         in the light of its rarity, taller and longer the rarer it is (owner 2026-12-26); never one found off the screen, on another hunt, or while Loot is Hidden
//   SC-45 A LEVEL STANDS IN LIGHT (level-moment.js): the viewed hero's and the same player's others', each once, never one gained off the screen, by no
//         setting hidden; only the viewed one is `own` (the chime, the big words)
//   SC-37 EVERY BOSS'S FALL IS SAID: "Rat King defeated!" big where he stood for 3 s, for all of the bestiary's bosses and no one else
//   SC-48 A BOSS'S LAST BLOW HOLDS, he falls after it, and his body lies solid as long as the hunt is held for him (src/hunt-view/fight-feel.js); every boss without a death of his own
//   SC-50 A STANCE HAS A PICTURE (stance-fx.js ST-1, ST-3): its two halves, and not its class's glint beside them
//   SC-49 A GROUND'S LEADER LANDS WITH DUST AND A THUD (fight-feel.js FF-9), and a plain monster does not
//   SC-46 CAPTAIN HASK'S DEATH (Tyler 2026-12-27, src/data/boss-look.js): under his enrage line he burns; as he dies he kneels facing you, drawn among the living and
//         never faded, breaks up, and is gone; no puff hides him, his name and his drops come when he has broken up, the drops of a rat at once
//   SC-20 A MEMBER WHO LEFT (QA pass 10: "Hero" in a default red outfit stood on the other account's screen for 7 to 20 s): until the screen
//         reaches the snapshot that dropped it, it is drawn under its own name, outfit and colors, whatever its seat says by then (its own,
//         another hero's or nobody's) and though the prediction alone still runs it; from that instant it is not drawn and the timeline
//         drops it; a hero the live view knows first is drawn, and an unnamed one wears no "Hero"
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-5, step "Hunt scene"):
//  The live hunt in the World pane: a new envelope never restarts an
//  animation, each event plays once, units stay inside their track, the
//  same instant draws the same at any frame rate, every event type mapped
//  to the shipped vfx atlas.
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { withoutFacings } from './_art-without.mjs';
import { openManifest } from '../src/data/world/art-budget.js';
import { BREATH } from '../src/data/world/motion.js';
import { breathFrame } from '../src/render/motion.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = sourceQuery(ROOT);
const FIXTURE = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href + V);
  await (await u('src/hunt-view/marks-door.js')).loadMarks();   // the pictures that load after the town, in before the first frame
  const M = {
    base,
    C: await u('src/session/character-session.js'),
    S: await u('src/hunt-view/scene.js'),
    H: await u('src/hunt-view/clip-hook.js'),
    F: await u('src/hunt-view/float-prefs.js'),
    SH: await u('src/hunt-view/shells.js'),
    X: await u('src/data/hunt-vfx.js'),
    R: await u('src/data/hunt-roles.js'),
    O: await u('src/data/hunt-outfits.js'),
    E: await u('src/core/hunt/events.js'),
    B: await u('src/world/core/book.js'),
    K: await u('src/world/core/compose.js'),
    MC: await u('src/world/core/map-compile.js'),
    MAPS: await u('src/data/world/maps/index.js'),
    TER: await u('src/data/world/drawn.js'),
    SETS: await u('src/data/world/atlas-sets.js'),
    AB: await u('src/data/world/art-budget.js'),
    XP: await u('src/core/xp.js'),
    MK: await u('src/core/hunt/marks.js'),
    AT: await u('src/world/core/hunt-atmos.js'),
    CJ: await u('src/hunt-view/combat-juice.js'),
    /* the drawing the Rat wears (src/data/monster-art.js): its rows here name the kind, the draw list names the art */
    RAT: (await u('src/data/monster-art.js')).HUNT_ART_ALIAS.rat || 'rat',
    MON: await u('src/data/monsters.js'),
    ATD: await u('src/data/world/hunt-atmos.js'),
    HL: await u('src/data/world/hunt-light.js'),
    PL: await u('src/data/world/pool-light.js'),
    WI: await u('src/world/core/wind.js'),
    WID: await u('src/data/world/hunt-wind.js'),
    ST: await u('src/world/core/stir.js'),
    GR: await u('src/data/hunt-grounds.js'),
    STD: await u('src/data/world/hunt-stir.js'),
    GL: await u('src/data/world/ground-looks.js'),
    HD: await u('src/world/hunt-door.js'),
    HG: await u('src/core/hunt-ground.js'),
    SD: await u('src/data/settings.js'),
    SM: await u('src/shell/settings-model.js'),
    HS: await u('src/hunt-view/hunt-sounds.js'),
    SW: await u('src/data/sound-switches.js'),
  };
  M.P = await u('src/hunt-view/pulls.js'); M.LF = await u('src/hunt-view/loot-fall.js'); M.LM = await u('src/hunt-view/level-moment.js'); M.ML = await u('src/world/render/moment-light.js'); M.SF = await u('src/hunt-view/scene-fx.js'); M.FQ = await u('src/hunt-view/fx-queue.js'); M.PS = await u('src/session/piece-sections.js');
  M.SEC = await u('src/session/hunt-sections.js');
  const { isRareItem } = await u('src/core/rare-items.js'), { ITEMS } = await u('src/data/items.js');
  M.RARE = Object.keys(ITEMS).find(isRareItem);
  M.cueSoundOf = M.HS.cueSoundOf;
  M.SOUND_CUE = M.SW.SOUND_CUE;
  const manifests = {};
  for (const set of M.SETS.ATLAS_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8')));
  M.manifests = manifests;
  M.book = M.B.createBook(manifests);
  const sprites = new Proxy(M.book.sprites, { get: (t, k) => t[k] || M.B.STUB_SPRITE });
  M.tables = { materials: M.TER.MATERIALS, sprites, openClasses: M.TER.OPEN_CLASSES, lights: M.TER.LIGHTS };
  M.map = M.MC.compileMap(M.MAPS.WORLD_MAPS.find((m) => m.id === 'mill_cellar'), M.tables);
  return M;
}

const S0 = 2000000;     // the server clock of the first settle
const C0 = 100000;      // the client clock it arrives at
/* The scene's playback delay: the CharacterSession's (src/session/config.js huntPlaybackDelayMs), read, never typed. */
const DELAY = (await import(pathToFileURL(join(ROOT, 'src/session/config.js')).href + V)).SESSION_CONFIG.huntPlaybackDelayMs;

/* The fixture character, hunting: the tank (unit 1) walks east then a diagonal; the
   ranger (2) stands; a rat (101) is hit, bleeds and dies; the boss (103) bleeds. */
function envelope(version, serverNow) {
  const e = clone(FIXTURE);
  e.version = version;
  e.hunt_server_now_ms = serverNow;
  e.hunt.pose = { at_ms: S0 + 1200, units: [
    { u: 1, side: 'hero', x: 13, y: 9 }, { u: 2, side: 'hero', x: 8, y: 9 },
    { u: 101, side: 'monster', kind: 'rat', x: 14, y: 9, hp: 0, hp_max: 30 },
    { u: 103, side: 'monster', kind: 'hive_wasp', boss: true, name: 'Hive Queen', x: 15, y: 7, hp: 80, hp_max: 120 }] };
  e.hunt_track = [
    { u: 1, x: 10, y: 8, atMs: S0 - 1000 }, { u: 1, x: 11, y: 8, atMs: S0 - 600 }, { u: 1, x: 12, y: 8, atMs: S0 - 288 },
    { u: 1, x: 13, y: 9, atMs: S0 + 24 },
    { u: 2, x: 8, y: 9, atMs: S0 - 1000 }, { u: 101, x: 14, y: 9, atMs: S0 - 1000 }, { u: 103, x: 15, y: 7, atMs: S0 - 1000 },
  ];
  e.hunt_events = [
    { id: 'k:1', type: 'cast', atMs: S0 + 100, u: 1, ability: 'power_strike', t: 101 },
    { id: 'k:2', type: 'dmg', atMs: S0 + 100, u: 1, t: 101, amount: 11, ability: 'power_strike', element: null },
    { id: 'k:3', type: 'dmg', atMs: S0 - 350, u: 2, t: 101, amount: 6, ability: 'basic', element: null },
    { id: 'k:4', type: 'status_on', atMs: S0 - 300, t: 101, status: 'bleed', stacks: 2 },
    { id: 'k:5', type: 'status_on', atMs: S0 - 300, t: 103, status: 'bleed', stacks: 3 },
    { id: 'k:6', type: 'kill', atMs: S0 + 300, u: 1, t: 101, loot: { rat_tail: 1 } },
    { id: 'k:7', type: 'xp_group', atMs: S0 + 300, amount: 6, by: { 1: 3, 2: 3 }, kills: 1, x: 14, y: 9 },
  ];
  /* the ranger is at full health and mana: it shows no bar */
  const r = e.party.members[1];
  r.hp = r.hp_max; r.mana = r.mana_max;
  return e;
}

/* A walk instant: client time showing server instant `s`. */
const at = (s) => C0 + DELAY + (s - S0);

function session(M, clock, bodies) {
  let i = 0;
  const server = { rpc: async () => ({ ok: true, body: clone(bodies[Math.min(i++, bodies.length - 1)]) }), accrue: async () => ({ ok: false }) };
  return new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server, setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
}

/* The world's loop, minus the canvas: advance the character's timeline, read its sections, draw. */
function viewer(M, cs) {
  const scene = M.S.createHuntScene({ timeline: cs.timeline, book: M.book, read: () => M.S.readHunt(cs) });
  cs.timeline.subscribe((ev) => scene.onEvent(ev, cs.now()));
  return {
    scene,
    at(now) { cs.timeline.advance(now); return scene.frame(now); },
  };
}

const unitOf = (f, u) => (f.hero && f.hero.unit === u ? f.hero : f.units.find((d) => d.unit === u));
const strip = (f) => JSON.stringify({ h: f.hero, u: f.units, fl: f.floats, fx: f.fx });

/* The world with sprite `id`'s flinch taken off `faces`: the recoil (clip-hook.js H2) read on art that lacks one, whatever the atlas draws since. */
function withoutFlinch(M, id, faces) {
  const manifests = withoutFacings(M.manifests, id, 'hit', faces);
  const book = M.B.createBook(manifests);
  const sprites = new Proxy(book.sprites, { get: (t, k) => t[k] || M.B.STUB_SPRITE });
  return Object.assign({}, M, { manifests, book, tables: Object.assign({}, M.tables, { sprites }) });
}

async function rules(M) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + ': ' + msg); };

  { // SC-1, SC-2: a restating envelope mid-walk
    const clock = { t: C0 };
    const cs = session(M, clock, [envelope(7, S0), envelope(8, S0 + 500)]);
    await cs.load();
    const v = viewer(M, cs);
    clock.t = at(S0 + 174);               // the tank rolls 12,8 -> 13,9 (a diagonal), its strike landing mid-step (QA 12-06 #2)
    const a = v.at(clock.t);
    const h0 = unitOf(a, 1);
    const fx0 = a.fx.find((e) => e.id === 'fx_power_strike');
    ok('SC-1', h0 && h0.anim === 'attack' && h0.x > 12 && h0.x < 13, 'the tank must be mid-diagonal, swinging, got ' + JSON.stringify(h0 && { x: h0.x, anim: h0.anim, diag: h0.diag }));
    ok('SC-1', fx0 && fx0.age > 0, 'the power strike must be playing, got ' + JSON.stringify(a.fx.map((e) => e.id)));
    const played = v.scene.stats().played;
    clock.t = C0 + 500;                   // the next envelope arrives on the same clock relation
    await cs.load();
    const now = at(S0 + 174) + 16;
    clock.t = now;
    const b = v.at(now);
    const h1 = unitOf(b, 1);
    const fx1 = b.fx.filter((e) => e.id === 'fx_power_strike');
    ok('SC-1', h1 && h1.anim === h0.anim && h1.x > h0.x && h1.x - h0.x < 0.1 && h1.frame >= h0.frame && h1.frame <= h0.frame + 1,
      'a new envelope moved or restarted the walk: ' + JSON.stringify({ before: h0 && [h0.x, h0.frame], after: h1 && [h1.x, h1.frame] }));
    ok('SC-1', fx1.length === 1 && fx0 && Math.abs(fx1[0].age - fx0.age - 16) < 1e-6, 'a new envelope restarted or doubled an effect: ' + JSON.stringify({ before: fx0 && fx0.age, after: fx1.map((e) => e.age) }));
    ok('SC-2', v.scene.stats().played === played, 'a restated batch played again: ' + played + ' -> ' + v.scene.stats().played);
    const ev = { key: 'i:k:2', id: 'k:2', type: 'dmg', atMs: S0 + 100, u: 1, t: 101, amount: 11, ability: 'power_strike' };
    const before = v.scene.stats();
    const again = v.scene.onEvent(ev, now);
    const after = v.scene.stats();
    ok('SC-2', again === false && after.fx === before.fx && after.floats === before.floats, 'a second delivery of one event id added effects: ' + JSON.stringify({ before, after }));
  }

  { // SC-3: inside the track
    const clock = { t: C0 };
    const cs = session(M, clock, [envelope(7, S0)]);
    await cs.load();
    const v = viewer(M, cs);
    const track = envelope(7, S0).hunt_track.filter((s) => s.u === 1);
    let bad = null;
    for (let k = 0; k <= 400 && !bad; k++) {
      const now = C0 + DELAY - 1200 + k * 7.3;
      const d = unitOf(v.at(now), 1);
      const t = now - C0 - DELAY + S0;   // the server instant shown (the offset is exact here)
      let i = track.length - 1;
      while (i > 0 && track[i].atMs > t) i--;
      const p = track[Math.max(0, i - 1)], c = track[i];
      const inBox = d && d.x >= Math.min(p.x, c.x) - 1e-9 && d.x <= Math.max(p.x, c.x) + 1e-9 && d.y >= Math.min(p.y, c.y) - 1e-9 && d.y <= Math.max(p.y, c.y) + 1e-9;
      if (!inBox) bad = { now, t, at: d && [d.x, d.y], between: [[p.x, p.y], [c.x, c.y]] };
    }
    ok('SC-3', !bad, 'a unit left its track: ' + JSON.stringify(bad));
    const end = unitOf(v.at(C0 + DELAY + 60000), 1);
    ok('SC-3', end && end.x === 13 && end.y === 9 && end.anim !== 'walk', 'the track end must hold its last tile, got ' + JSON.stringify(end && [end.x, end.y, end.anim]));
  }

  { // SC-38: A NEW MAX IS NO WOUND (playtest loop 2026-12-20: an untouched Rat King's bar read 97% in an empty room): a monster whose full bar is resized
    // between two batches (another depth step) stays full all the way; a real wound under the resize still shows, as its share
    const { createTimeline } = await import(pathToFileURL(join(M.base, 'src/hunt-view/timeline.js')).href + V);
    const tl = createTimeline({ delayMs: 0 });
    tl.ingest({ units: { 9: ['rat_king', 1553, 1553], 8: ['rat', 100, 100] }, fromMs: 1000, serverNowMs: 1000 }, 1000);
    tl.ingest({ units: { 9: ['rat_king', 1499, 1499], 8: ['rat', 200, 100] }, fromMs: 11000, serverNowMs: 1000 }, 1000);
    const pm = (u, at) => { const x = tl.hpAt(u, at); return Math.round((x.hp * 1000) / x.maxHp); };
    const king = [1500, 4000, 9000, 10900, 11000].map((at) => pm(9, at));
    ok('SC-38', king.every((x) => x === 1000), 'an unhurt monster resized between two batches reads hurt: ' + king.join(', '));
    tl.ingest({ units: { 9: ['rat_king', 1499, 1499] }, fromMs: 71000, serverNowMs: 1000, events: [{ id: '20000.0', type: 'kill', atMs: 20000, u: 1, t: 9 }] }, 1000);
    const dead = [20500, 29000, 60000].map((at) => pm(9, at));
    ok('SC-38', dead.every((x) => x === 0) && pm(9, 71000) === 1000, 'a boss who fell climbs back to full across his corpse: ' + dead.join(', ') + ', then ' + pm(9, 71000));
    ok('SC-38', pm(8, 6000) === 750 && pm(8, 11000) === 500, 'CONTROL: a wound no event explains still shows, as its share: ' + [pm(8, 6000), pm(8, 11000)].join(', '));
  }

  { // SC-37: EVERY BOSS'S FALL IS SAID (Tyler 2026-12-20: "All bosses should get a kill moment you can see right?"): his name, big, for 3 s, whether or not the
    // pose flags him a boss (one that came after the last save is not listed); a regular monster's fall is not said
    const { MONSTERS } = await import(pathToFileURL(join(ROOT, 'src/data/monsters.js')).href + V);
    const LOOK = await import(pathToFileURL(join(ROOT, 'src/data/boss-look.js')).href + V), { HUNT_ART_ALIAS: ALIAS } = await import(pathToFileURL(join(ROOT, 'src/data/monster-art.js')).href + V);
    const bosses = Object.keys(MONSTERS).filter((k) => MONSTERS[k].boss), bad = [], slow = []; let seen = 0;
    ok('SC-37', bosses.length >= 20, 'CONTROL: the bestiary lists its bosses, got ' + bosses.length);
    const lands = {};
    for (const kind of [...bosses, 'grayjaw', 'rat']) {
      const clock = { t: C0 }, body = envelope(7, S0), u = body.hunt.pose.units.find((x) => x.u === 103);
      u.kind = kind; delete u.boss; delete u.name;
      const cs = session(M, clock, [body]);
      await cs.load();
      const v = viewer(M, cs);
      const died = clock.t = C0 + DELAY + 60000; v.at(died);
      const heard = [], had = globalThis.dispatchEvent; globalThis.dispatchEvent = (e) => { if (e.detail && e.detail.ev && e.detail.ev.sound === 'slam') heard.push(e.detail.at.start - e.detail.at.now); return true; };
      try { v.scene.onEvent({ key: 'i:sc37', id: 'sc37', type: 'kill', atMs: S0 + 60000, u: 1, t: 103 }, died); } finally { if (had) globalThis.dispatchEvent = had; else delete globalThis.dispatchEvent; }
      const said = (ms) => { clock.t = died + ms; return v.at(clock.t).floats.some((x) => x.big && x.text === MONSTERS[kind].name + ' defeated.'); };
      const own = (LOOK.BOSS_FALL[ALIAS[kind] || kind] || {}).lootMs, late = v.at(died).bossLate || 0;   // Captain Hask breaks up first (SC-46), and any other lands first
      const drawn = !!unitOf(v.at(died), 103); if (drawn) seen++;
      if (MONSTERS[kind].boss && !own && drawn) {   // SC-48
        clock.t = died + 200; const stop = unitOf(v.at(clock.t), 103), fight = v.at(clock.t).fight;
        if (!(late >= 600 && late <= 2000) || !stop || stop.frame !== 0 || stop.anim !== 'death' || !stop.veil || !fight.length || heard.length !== 1 || Math.abs(heard[0] - late) > 400) slow.push(kind + ' ' + JSON.stringify([late, heard, stop && [stop.anim, stop.frame]]));
      }
      if (!MONSTERS[kind].boss && drawn) lands[kind] = [100, 600].map((ms) => { clock.t = died + ms; return v.at(clock.t).fx.filter((e) => e.pixels).length; }).join() + ':' + heard.length;   // SC-49
      const got = [said(late + 600), said(late + 2800), said(late + 3600)].join();
      if (MONSTERS[kind].boss && !own && drawn) { clock.t = died + late + 5900; const q = unitOf(v.at(clock.t), 103); if (!q || q.alpha !== 1) slow.push(kind + ' gone'); }
      if (got !== (MONSTERS[kind].boss ? 'true,true,false' : 'false,false,false')) bad.push(kind + ' ' + got);
    }
    const cast = async (ability) => {   // SC-50
      const clock = { t: C0 }, cs = session(M, clock, [envelope(7, S0)]); await cs.load();
      const v = viewer(M, cs), now = clock.t = C0 + DELAY + 60000; v.at(now);
      v.scene.onEvent({ key: 'i:sc50', id: 'sc50', type: 'cast', atMs: S0 + 60000, u: 1, t: 1, ability }, now); clock.t = now + 200;
      return v.at(clock.t).fx.map((e) => (e.pixels ? (e.low ? 'under' : 'over') : e.id)).join();
    }, stands = [await cast('bristle'), await cast('grudge'), await cast('hold_ground')].join(' ');
    ok('SC-50', stands === 'under,over under,over fx_hold_ground', 'a stance cast on screen draws ' + stands);
    ok('SC-49', lands.grayjaw === '0,1:1' && lands.rat === '0,0:0', 'a leader lands like any rat, or a rat lands like a leader: ' + JSON.stringify(lands));
    ok('SC-48', seen >= 8 && !slow.length, 'a boss drops like a rat, or his body is gone while his loot lies there: ' + slow.join('; '));
    ok('SC-37', !bad.length, 'a boss falls unsaid, or a rat is announced (at 0.6, 2.8 and 3.6 s): ' + bad.join('; '));
  }

  { // SC-46: Captain Hask enraged, and his own death
    const LOOK = await import(pathToFileURL(join(ROOT, 'src/data/boss-look.js')).href + V), row = LOOK.BOSS_FALL.captain_hask;
    const play = async (kind, hp) => {
      const clock = { t: C0 }, body = envelope(7, S0), u = body.hunt.pose.units.find((x) => x.u === 103);
      Object.assign(u, { kind, hp, hp_max: 100 });
      const cs = session(M, clock, [body]); await cs.load();
      return { clock, v: viewer(M, cs) };
    };
    for (const [hp, want] of [[24, true], [40, false]]) {
      const { clock, v } = await play('captain_hask', hp); clock.t = C0 + DELAY + 60000;
      const q = unitOf(v.at(clock.t), 103); ok('SC-46', !!q && (q.rage !== undefined) === want, 'at ' + hp + '% health he is ' + (want ? 'calm' : 'enraged'));
    }
    const { clock, v } = await play('captain_hask', 24), died = clock.t = C0 + DELAY + 60000; v.at(died);
    v.scene.onEvent({ key: 'i:sc46', id: 'sc46', type: 'kill', atMs: S0 + 60000, u: 1, t: 103 }, died);
    const look = (ms) => { clock.t = died + ms; const f = v.at(clock.t); return { q: unitOf(f, 103), f }; }, puff = look(80).f.fx.map((e) => e.id), a = look(600), b = look(row.heldMs - 50), c = look(row.heldMs + row.ashMs / 2), d = look(row.allMs + 50);
    ok('SC-46', a.q && a.q.anim === 'kneel' && a.q.dir === 's' && b.q.frame === 6 && b.q.ash === 0 && b.q.alpha === 1 && b.q.veil === 1 && c.q.ash > 0.4 && c.q.alpha === 1 && !d.q, 'he dies as ' + JSON.stringify([a.q, b.q, c.q, d.q].map((q) => q && [q.anim, q.dir, q.frame, q.ash, q.alpha, q.veil])));
    ok('SC-46', !puff.length, 'a puff hides him: ' + puff);
    const placed = M.K.composeFrame(M.map, M.book, { hero: null, units: [a.q], t: 0 }, { ox: 0, oy: 0, w: 1200, h: 1200 }, M.tables, 32).sprites.find((s) => s.id === 'captain_hask');
    ok('SC-46', placed && placed.row > 0 && placed.veil, 'he lies under everyone\'s feet as he dies');
  }

  { // SC-21: a monster on the tile straight north of the standing hero is drawn aside (scene.js S12), never on his head
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt.pose.units.find((x) => x.u === 103).x = 13; body.hunt.pose.units.find((x) => x.u === 103).y = 8;
    const s = body.hunt_track.find((x) => x.u === 103); s.x = 13; s.y = 8;
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs);
    clock.t = C0 + DELAY + 60000;
    const f = v.at(clock.t), h = unitOf(f, 1), q = unitOf(f, 103);
    ok('SC-21', h && q && h.x === 13 && h.y === 9 && q.y === 8 && Math.abs(q.x - h.x) >= 0.3 && Math.abs(q.x - h.x) <= 0.5,
      'a monster straight above the hero must stand aside 0.3-0.5 tile, got ' + JSON.stringify({ hero: h && [h.x, h.y], foe: q && [q.x, q.y] }));
    /* SC-36 ONE BODY A MONSTER (owner 2026-12-18): two neighbours straight above two heroes, whose own sides point at each other (0.2 tile apart), and two
       the timeline puts on one tile, are drawn half a tile apart or more, the first pair still off the heroes' heads or on its tile */
    {
      const b2 = envelope(7, S0), pu = b2.hunt.pose.units, put = (u, side, x, y) => { const e = Object.assign({}, pu.find((z) => z.u === (side === 'hero' ? 1 : 103)), { u, side, x, y }); const i = pu.findIndex((z) => z.u === u); if (i < 0) pu.push(e); else pu[i] = e;
        b2.hunt_track = b2.hunt_track.filter((z) => z.u !== u).concat([{ u, x, y, atMs: S0 }]); };
      put(2, 'hero', 14, 9); put(103, 'monster', 13, 8); put(104, 'monster', 14, 8); put(201, 'monster', 5, 5); put(202, 'monster', 5, 5); for (const z of pu) if (z.u > 200) { z.kind = 'rat'; delete z.boss; delete z.name; }   // (a boss's body lies longer: SC-48)
      const ck = { t: C0 }, s2 = session(M, ck, [b2]);
      await s2.load();
      const v2 = viewer(M, s2);
      let g;
      for (let i = 0; i < 60; i++) { ck.t = C0 + DELAY + 60000 + i * 16; g = v2.at(ck.t); }
      const [a, b, c, d] = [103, 104, 201, 202].map((u) => unitOf(g, u));
      ok('SC-36', a && b && unitOf(g, 1) && unitOf(g, 2) && Math.abs(a.x - 13) > 0.3, 'CONTROL: two heroes side by side with a monster straight above each, the first aside, got ' + JSON.stringify([a, b, unitOf(g, 2)].map((q) => q && [q.x, q.y])));
      ok('SC-36', a && b && Math.hypot(a.x - b.x, a.y - b.y) >= 0.5, 'two monsters stand aside onto each other: ' + JSON.stringify([a, b].map((q) => q && [q.x, q.y])));
      ok('SC-36', c && d && Math.hypot(c.x - d.x, c.y - d.y) >= 0.5, 'two monsters on one tile are drawn as one: ' + JSON.stringify([c, d].map((q) => q && [q.x, q.y])));
      /* A CORPSE READS AS DEAD AND IS SOON GONE: dimmed once it has fallen, gone in about 3 s; a monster beside it keeps its full colour */
      const died = ck.t;
      v2.scene.onEvent({ key: 'i:sc36', id: 'sc36', type: 'kill', atMs: S0 + 60500, u: 1, t: 201 }, died);
      const look = (ms) => { let f; for (let k = 100; k <= ms; k += 100) { ck.t = died + k; f = v2.at(ck.t); } return f; };
      const mid = look(2000), body2 = unitOf(mid, 201), late = look(3300);
      ok('SC-36', body2 && body2.under && body2.shade >= 0.3 && !unitOf(mid, 202).shade, 'a fallen monster is as bright as a living one: ' + JSON.stringify(body2 && [body2.under, body2.shade]));
      ok('SC-36', body2 && body2.alpha === 1 && M.K.composeFrame(M.map, M.book, { hero: null, units: [body2], t: 0 }, { ox: 0, oy: 0, w: 1200, h: 1200 }, M.tables, 32).sprites.some((q) => q.shade > 0), 'the floor shows through a body: ' + JSON.stringify(body2 && body2.alpha));
      ok('SC-36', !unitOf(late, 201) && unitOf(late, 202), 'a corpse still lies 3.3 s after its death');
    }
    /* SC-22: a blow on it sparks and floats where it is DRAWN, never at its server tile */
    const hitAt = S0 + 60500;
    v.scene.onEvent({ key: 'i:sc22', id: 'sc22', type: 'dmg', atMs: hitAt, u: 1, t: 103, amount: 9, ability: 'basic', element: null }, clock.t);
    const g = v.at(at(hitAt) + 40), q2 = unitOf(g, 103), num = g.floats.find((x) => x.text === '9');
    const spark = g.fx.find((e) => e.x !== h.x && Math.abs(e.y - 8) < 1e-9);
    ok('SC-22', q2 && num && num.unit === 103 && Math.abs(num.x - q2.x) < 1e-9, 'the number floats over the drawn body (S12 shift) and names it, got ' + JSON.stringify({ num, foe: q2 && q2.x }));
    const later = v.at(at(hitAt) + 56).floats.find((x) => x.text === '9');
    ok('SC-22', num && num.dx === 0 && later && later.id && later.id === num.id, 'a number is known from one frame to the next, so it keeps the place it was drawn at');
    ok('SC-22', q2 && spark && Math.abs(spark.x - q2.x) < 1e-9, 'the hit spark lands on the drawn body, got ' + JSON.stringify({ fx: g.fx.map((e) => [e.id, e.x, e.y]), foe: q2 && q2.x }));
    /* ...and the painted frame starts that number at the body's head, over its bar, never at its tile's row (core/compose.js) */
    const list = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(hitAt) + 40, roofAlpha: {} }, g), { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 }, M.tables, 32);
    const painted = list.floats.find((x) => x.text === '9'), bar = list.bars.find((b) => Math.abs(b.x - (q2.x + 0.5) * 32) < 2);
    ok('SC-22', painted && painted.unit === 103 && bar && Math.abs(painted.x - bar.x - num.dx) < 1e-6 && painted.base <= bar.y && painted.y < painted.base,
      'the painted float starts over the drawn head and names its unit for the backend\'s plate lift, got ' + JSON.stringify({ painted, bar }));
  }

  { // SC-23: a unit straight south of a standing prop (a rock pile, a crate) is drawn aside (core/compose.js besideProp), never under it
    const K = 32, map = M.map;
    const tall = map.objects.find((o) => { const s = M.book.sprite(o.id); return s && s.layer !== 'decal' && (s.height || 0) >= K / 2 && o.fw === 1; });
    const drawnX = (x, y) => {
      const l = M.K.composeFrame(map, M.book, { t: 0, roofAlpha: {}, hero: { id: 'out_knight', unit: 1, x, y, anim: 'idle', dir: 's', plate: { text: 'Pip', kind: 'self' } } }, { ox: 0, oy: 0, w: map.w * K, h: map.h * K }, M.tables, K);
      const p = l.plates.find((q) => q.text === 'Pip');
      return p ? p.x / K - 0.5 - x : null;
    };
    const near = tall && drawnX(tall.x, tall.y + tall.fh), free = drawnX(1, 1);
    ok('SC-23', map.kind === 'hunt' && tall && near !== null && free !== null && Math.abs(Math.abs(near - free) - M.K.PROP_ASIDE) <= 1 / K + 1e-9,   // a sprite is placed on whole art px
      'a hero on the tile south of ' + (tall && tall.id) + ' must stand ' + M.K.PROP_ASIDE + ' tile aside, got ' + JSON.stringify({ near, free }));
  }

  { // SC-24: THE FALL IS SEEN (session/fall-hold.js): the scene reports the viewed hero's fall; the town and the card wait for it
    const FH = await import(pathToFileURL(join(ROOT, 'src/session/fall-hold.js')).href + V);
    const cs = {}, t0 = 5000;
    FH.noteHuntFrame(cs, t0, null);
    ok('SC-24', FH.fallHoldLeft(cs, 's1', t0 + 200) === FH.FALL_HOLD.MAX_MS, 'a died end on a watched hunt holds (F1), up to MAX_MS before the kill plays (F2)');
    FH.noteHuntFrame(cs, t0 + 400, 900);
    ok('SC-24', FH.fallHoldLeft(cs, 's1', t0 + 400) === 900 + FH.FALL_HOLD.BEAT_MS, 'once falling, it holds for the clip left and a beat (F2), got ' + FH.fallHoldLeft(cs, 's1', t0 + 400));
    FH.noteHuntFrame(cs, t0 + 1300, 0);
    ok('SC-24', FH.fallHoldLeft(cs, 's1', t0 + 400 + 900 + FH.FALL_HOLD.BEAT_MS) === 0, 'the fall\'s end is fixed by its first frame: a later frame never pushes it on');
    const away = {};
    FH.noteHuntFrame(away, t0, null);
    ok('SC-24', FH.fallHoldLeft(away, 's2', t0 + FH.FALL_HOLD.WATCH_MS + 1) === 0 && FH.fallHoldLeft(away, 's2', t0 + 10) === 0, 'a hunt not on screen holds nothing, and a session is decided once (F1, F3)');
    /* the scene's own report: a hero with a death clip, felled, says how long his fall has left */
    const clock = { t: C0 };
    const cs2 = session(M, clock, [envelope(7, S0)]);
    await cs2.load();
    const v = viewer(M, cs2);
    clock.t = C0 + DELAY + 60000;
    const standing = v.at(clock.t);
    const hid = standing.hero && standing.hero.id;
    const clip = hid && M.book.sprite(hid).anims && M.book.sprite(hid).anims.death;
    v.scene.onEvent({ key: 'i:sc24', id: 'sc24', type: 'kill', atMs: S0 + 60100, u: 101, t: 1 }, clock.t);
    const len = clip ? Math.round((M.book.frames(hid, 'death', 's') * 1000) / clip.fps) : 0;
    const FF = await import(pathToFileURL(join(ROOT, 'src/hunt-view/fight-feel.js')).href + V), whole = FF.heroFallMs(len);   // slower than the clip (fight-feel.js FF-7)
    const f1 = v.at(at(S0 + 60100) + 100), f2 = v.at(at(S0 + 60100) + 700);
    ok('SC-24', f2.hero.veil > 0.5 && whole + FH.FALL_HOLD.BEAT_MS < FH.FALL_HOLD.MAX_MS, 'the fight round a fallen hero stays bright, or the town comes before the fall is done: ' + whole + ' ms');
    ok('SC-24', standing.fall === null && !!clip && !!f1.hero && f1.hero.under && Math.abs(f1.fall - (whole - 100)) <= 1,
      'the frame reports the viewed hero\'s fall left (' + len + ' ms clip, ' + whole + ' ms in all), got ' + JSON.stringify({ before: standing.fall, after: f1.fall, under: f1.hero && f1.hero.under }));
  }

  { // SC-4: 30 fps vs 144 fps
    const run = async (fps) => {
      const clock = { t: C0 };
      const cs = session(M, clock, [envelope(7, S0)]);
      await cs.load();
      const v = viewer(M, cs);
      const out = [];
      const start = C0 + DELAY - 1100, stop = start + 2400;
      let next = start;
      for (let t = start; t <= stop; t += 1000 / fps) {
        clock.t = t;
        v.at(t);
        while (next <= t + 1000 / fps && next <= stop) {
          if (next <= t) { clock.t = next; out.push(strip(v.at(next))); next += 100; } else break;
        }
      }
      return out;
    };
    const slow = await run(30), fast = await run(144);
    const firstDiff = slow.findIndex((s, i) => s !== fast[i]);
    ok('SC-4', slow.length > 10 && slow.length === fast.length && firstDiff === -1,
      'the same instant drew differently at 30 and 144 fps (checkpoint ' + firstDiff + '): ' + (firstDiff >= 0 ? slow[firstDiff].slice(0, 220) + ' VS ' + fast[firstDiff].slice(0, 220) : slow.length + '/' + fast.length));
  }

  { // SC-5: the tables against the shipped art
    const types = Object.keys(M.E.EVENT_TYPES).sort(), mapped = Object.keys(M.X.EVENT_FX).sort();
    ok('SC-5', JSON.stringify(types) === JSON.stringify(mapped), 'EVENT_FX must map exactly the event types: missing ' + types.filter((t) => !mapped.includes(t)) + '; extra ' + mapped.filter((t) => !types.includes(t)));
    const vfx = M.manifests.vfx.sprites;
    const missing = M.X.effectIds().filter((id) => !vfx[id] || !vfx[id].anims.play);
    ok('SC-5', M.X.effectIds().length >= 20 && !missing.length, 'every named effect must ship in the vfx atlas; missing ' + missing.join(', '));
    /* every hero set (src/data/world/atlas-sets.js HERO_SETS: heroes, and factionwear since heroes is full) */
    const hunt = Object.assign({}, ...M.SETS.HERO_SETS.map((set) => (M.manifests[set] || { sprites: {} }).sprites));
    for (const [o, id] of Object.entries(M.O.OUTFITS)) {
      const s = hunt[id];
      const short = s ? M.AB.FACINGS.filter((d) => !(s.anims.walk && s.anims.walk.dirs[d] && s.anims.walk.dirs[d].length) || !(s.anims.idle && s.anims.idle.dirs[d])) : M.AB.FACINGS;
      ok('SC-5', !short.length, 'outfit ' + o + ' (' + id + ') lacks walk/idle in ' + short.join(','));
    }
    for (const r of Object.keys(M.O.ROLE_OUTFIT)) ok('SC-5', !!M.O.OUTFITS[M.O.ROLE_OUTFIT[r]], 'role ' + r + ' defaults to an outfit that does not ship');
    /* every ranged role's basic attack has a bolt and a hit, both shipped (FX-07: a wand or a staff showed nothing) */
    const plays = (id) => !!(id && vfx[id] && vfx[id].anims.play && vfx[id].anims.play.dirs.s.length);
    for (const [r, row] of Object.entries(M.R.HUNT_ROLES)) {
      const bolt = (M.X.PROJECTILE.role || {})[r];
      if (!row.melee) ok('SC-5', plays(bolt), 'ranged role ' + r + ' has no shipped bolt: ' + bolt);
      ok('SC-5', plays(M.X.HIT_FX.role[r]), 'role ' + r + ' has no shipped basic hit: ' + M.X.HIT_FX.role[r]);
    }
  }

  { // SC-5b: a crit, a boss's blow and a typed blow each draw their own shipped spark (visual program #3, 2026-12-07)
    const vfx = M.manifests.vfx.sprites, plays = (id) => !!(id && vfx[id] && vfx[id].anims.play);
    ok('SC-5b', M.X.HIT_FX.crit === 'fx_hit_crit' && plays(M.X.HIT_FX.crit), 'a crit must draw the shipped fx_hit_crit: ' + M.X.HIT_FX.crit);
    ok('SC-5b', M.X.HIT_FX.boss === 'fx_boss_impact' && plays(M.X.HIT_FX.boss), 'a boss blow must draw the shipped fx_boss_impact: ' + M.X.HIT_FX.boss);
    for (const el of ['ember', 'frost', 'poison']) ok('SC-5b', /^fx_hit_/.test(M.X.HIT_FX.element[el] || '') && plays(M.X.HIT_FX.element[el]), 'element ' + el + ' must draw its own shipped hit spark: ' + M.X.HIT_FX.element[el]);
    ok('SC-5b', M.X.HIT_FX.role.monster === 'fx_hit_physical', 'a monster bite must draw fx_hit_physical: ' + M.X.HIT_FX.role.monster);
  }

  { // SC-6: a caster's basic attack flies its own bolt to the target, then draws its hit there (the wand's, the staff's)
    for (const [weapon, want, bolt] of [['wand', 'fx_wand_bolt_impact', 'fx_wand_bolt'], ['staff', 'fx_staff_bolt_impact', 'fx_staff_bolt']]) {
      const clock = { t: C0 };
      const body = envelope(7, S0);
      body.party.members[1].weapon = weapon;
      const cs = session(M, clock, [body]);
      await cs.load();
      const v = viewer(M, cs);
      const seen = new Set();
      for (let s = S0 - 350; s <= S0 - 350 + M.X.PROJECTILE.flightMs + 200; s += 10) for (const e of v.at(at(s)).fx) seen.add(e.id);
      ok('SC-6', seen.has(want), 'a ' + weapon + "'s basic hit must draw " + want + ' on the rat, drew ' + JSON.stringify(Array.from(seen)));
      ok('SC-6', seen.has(bolt), 'a ' + weapon + "'s basic attack must fly " + bolt + ' to the rat, drew ' + JSON.stringify(Array.from(seen)));
    }
  }

  { // SC-34 (lane/visual-alive-1211, visual program #3 impact): a critical hit by the viewed hero, or a heavy blow on it, kicks the World whole art
    // px and the kick dies out; a light blow kicks nothing
    const body = envelope(7, S0);
    body.hunt.pose.units = body.hunt.pose.units.concat([{ u: 106, side: 'monster', kind: 'rat', x: 8, y: 11, hp: 30, hp_max: 30 }]);
    body.hunt_track = body.hunt_track.concat([{ u: 106, x: 8, y: 11, atMs: S0 - 1000 }]);
    body.hunt_events = body.hunt_events.concat([
      { id: 'q:1', type: 'dmg', atMs: S0 + 1000, u: 1, t: 106, amount: 2, ability: 'basic', element: null },
      { id: 'q:2', type: 'dmg', atMs: S0 + 3000, u: 1, t: 106, amount: 12, ability: 'basic', element: null, crit: true }]);
    const cs = session(M, { t: C0 }, [body]);
    await cs.load();
    const v = viewer(M, cs);
    const kicks = (a, b) => { const out = []; for (let t = a; t <= b; t += 10) out.push(v.at(at(t)).kick || { x: 0, y: 0 }); return out; };
    const light = kicks(S0 + 900, S0 + 1900), heavy = kicks(S0 + 2900, S0 + 3900), after = kicks(S0 + 4500, S0 + 4600);
    const moved = (l) => l.filter((k) => k.x || k.y);
    ok('SC-34', moved(light).length === 0, 'a light blow kicks nothing, drew ' + JSON.stringify(moved(light).slice(0, 3)));
    ok('SC-34', moved(heavy).length > 0, 'a heavy blow by the viewed hero kicks the World');
    ok('SC-34', heavy.every((k) => Number.isInteger(k.x) && Number.isInteger(k.y) && Math.abs(k.x) <= M.X.SCREEN_KICK.dealt && Math.abs(k.y) <= M.X.SCREEN_KICK.dealt), 'a dealt kick is whole art px within its size');
    ok('SC-34', moved(after).length === 0, 'the kick dies out');
    const K = M.CJ.kickOf, L = M.X.SCREEN_KICK.lifeMs, one = [{ at: 0, amp: 2 }];
    ok('SC-34', K(one, 0).x === 2 && (K(one, L - 1).x || K(one, L - 1).y) && !K(one, L).x && !K(one, -1).x, 'kickOf: full at the landing, live to its last ms, none before or after');
  }

  { // SC-45: Spirit Blades (src/hunt-view/blade-dance.js): three blades round empty hands, one behind the body and one before it; a basic attack is three strikes and one number,
    // with no melee arc and no wand bolt; Three Ways leaves the hero with none and they come back; a mate's are drawn from its weapon alone; the Signature's fourth is a ghost
    const hold = async (id, more, events) => {
      const body = envelope(7, S0); body.equipment = Object.assign({ weapon: id }, more); body.party.members[0].weapon = 'spirit_blades'; body.party.members[0].role = 'melee_dps';
      body.hunt_events = events || [];
      const cs = session(M, { t: C0 }, [body]); await cs.load();
      return viewer(M, cs);
    };
    const T = 32, mid = (x, y) => [Math.round((x + 0.5) * T), Math.round((y + 1) * T - 1)];
    const bladesAt = (f) => f.fx.filter((e) => e.stands).flatMap((e) => e.stands(mid)).filter((g) => g.row < 1e8), n16 = (g) => Math.max(...g.pixels.map((p) => p.n));
    const near = (f, g) => { const h = f.hero, [x, y] = mid(h.x, h.y); return Math.hypot(g.x - x, g.y - (y - 16)) < 40; };
    const v = await hold('iron_spirit_blades'), f = v.at(at(S0 + 500)), rows = bladesAt(f).map((g) => g.row - mid(0, f.hero.y)[1]);
    ok('SC-45', f.hero.id === 'outfit_bladecaller', 'a hero with Spirit Blades is drawn holding something: ' + f.hero.id);
    ok('SC-45', rows.length === 3 && rows.some((r) => r < 0) && rows.some((r) => r > 0), 'three blades do not circle the hero, behind and before: ' + rows);
    const list = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 500), roofAlpha: {} }, f), { ox: 0, oy: 0, w: M.map.w * T, h: M.map.h * T }, M.tables, T);
    ok('SC-45', list.stands.length === 3, 'the canvas is not told of the blades: ' + list.stands.length);
    const four = bladesAt((await hold('steel_spirit_blades', { cape: 'the_fourth_blade' })).at(at(S0 + 500)));
    ok('SC-45', four.length === 4 && four.filter((g) => n16(g) < 10).length === 1, 'The Fourth Blade is no fourth, fainter blade: ' + four.map(n16));
    /* one blow, one number, three strikes; the old arc and spark stay out of it */
    const blow = await hold('iron_spirit_blades', null, [{ id: 'sb:1', type: 'dmg', atMs: S0 + 600, u: 1, t: 103, amount: 9, ability: 'basic', element: null }]);
    const ids = new Set(); let numbers = new Set(), strikes = 0;
    for (let s = S0 + 590; s <= S0 + 900; s += 10) {
      const g = blow.at(at(s)); for (const e of g.fx) if (e.id) ids.add(e.id); for (const x of g.floats) if (x.text === '9') numbers.add(x.id);
      strikes = Math.max(strikes, g.fx.filter((e) => e.stands).flatMap((e) => e.stands(mid)).filter((q) => q.row > 1e8).length);
    }
    ok('SC-45', numbers.size === 1 && strikes === 3, 'one attack is not one number and three strikes: ' + numbers.size + ', ' + strikes);
    ok('SC-45', ![M.X.HIT_FX.role.melee_dps, M.X.HIT_FX.role.mage, M.X.PROJECTILE.role.mage].some((id) => ids.has(id)), 'the blades strike with another weapon\'s mark: ' + [...ids]);
    /* out, and home again when the engine counts them home */
    const cast = (ability, t) => [{ id: 'sb:2', type: 'cast', atMs: S0 + 600, u: 1, ability, t }, { id: 'sb:3', type: 'dmg', atMs: S0 + 600, u: 1, t: 103, amount: 9, ability, element: null }];
    const away = await hold('iron_spirit_blades', null, cast('stuck_fast', 103)), steps = [500, 1600, 7200].map((ms) => { const g = away.at(at(S0 + ms)); return bladesAt(g).filter((b) => near(g, b)).length; });
    ok('SC-45', steps.join() === '3,2,3', 'Stuck Fast does not take one blade away and give it back: ' + steps);
    const held = cast('dead_center', 103), twice = cast('there_and_back', 103).concat({ id: 'sb:4', type: 'dmg', atMs: S0 + 600, u: 1, t: 103, amount: 9, ability: 'there_and_back', element: null });
    M.P.markPulls([], held, new Map()); M.P.markPulls([], twice, new Map());
    ok('SC-45', held[1].atMs === S0 + 1020 && held[1].hitMs === S0 + 600, 'Dead Center\'s number does not rise as the blades land: ' + JSON.stringify(held[1]));
    ok('SC-45', twice[1].atMs < twice[2].atMs && twice[2].atMs - S0 > 1000, 'There and Back\'s second number does not wait for the way home: ' + twice.map((e) => e.atMs - S0));
    const all = await hold('dawn_spirit_blades', null, cast('every_blade', 1));
    ok('SC-45', bladesAt(all.at(at(S0 + 2600))).length === 9, 'Every Blade is not nine');
  }

  { // SC-33 (lane/art-gen-1209-combat, visual program #3): the viewed hero's plain blow sparks by its worn weapon, its arrow flies
    // its worn ammo's tier, and the monster it strikes wears the target ring; the party's own keep their role's
    for (const [weapon, roleWeapon, ammo, spark, shot] of [['stone_maul', 'club', null, 'fx_hit_blunt', null], ['shortbow', 'bow', 'steel_arrows', 'fx_hit_pierce', 'fx_arrow_steel']]) {
      const clock = { t: C0 };
      const body = envelope(7, S0);
      body.equipment = Object.assign({ weapon }, ammo ? { ammo } : {});
      body.party.members[0].weapon = roleWeapon;
      body.hunt_events.push({ id: 'k:8', type: 'dmg', atMs: S0 + 600, u: 1, t: 103, amount: 4, ability: 'basic', element: null });
      const cs = session(M, clock, [body]);
      await cs.load();
      const v = viewer(M, cs);
      const seen = new Set();
      for (let s = S0 + 500; s <= S0 + 600 + M.X.PROJECTILE.flightMs + 200; s += 10) for (const e of v.at(at(s)).fx) seen.add(e.id);
      ok('SC-33', seen.has(spark), 'a ' + weapon + "'s plain blow must spark " + spark + ', drew ' + JSON.stringify(Array.from(seen)));
      ok('SC-33', seen.has('fx_target_lock'), 'the monster the viewed hero strikes must wear the target ring, drew ' + JSON.stringify(Array.from(seen)));
      if (shot) ok('SC-33', seen.has(shot) && !seen.has('fx_crossbow_bolt_projectile'), 'worn ' + ammo + ' must fly ' + shot + ', drew ' + JSON.stringify(Array.from(seen)));
    }
    /* ...and it alone (owner 2026-12-18: a red bracket under every enemy of an area attack, every 8 s): an area skill on three and a swing's cleave ring
       nothing, the swing's own target once, and never again when the hero turns back to it */
    {
      const body = envelope(7, S0);
      body.equipment = { weapon: 'stone_maul' };
      body.party.members[0].weapon = 'club';
      const foes = [111, 112, 113];
      body.hunt.pose.units = body.hunt.pose.units.concat(foes.map((u, i) => ({ u, side: 'monster', kind: 'rat', x: 8 + i, y: 11, hp: 900, hp_max: 900 })));
      body.hunt_track = body.hunt_track.concat(foes.map((u, i) => ({ u, x: 8 + i, y: 11, atMs: S0 - 1000 })));
      const blow = (id, ms, t, more) => Object.assign({ id, type: 'dmg', atMs: S0 + ms, u: 1, t, amount: 1, ability: 'basic', element: null }, more);
      body.hunt_events = foes.map((t) => blow('ra:' + t, 600, t, { ability: 'whirlwind' }))
        .concat([blow('rb:1', 2600, 111), blow('rb:2', 2600, 112, { follow: true }), blow('rc:1', 5000, 113), blow('rd:1', 7400, 111)]);
      const cs = session(M, { t: C0 }, [body]);
      await cs.load();
      const v = viewer(M, cs), rings = [];
      let up = 0;
      for (let s = S0 + 500; s <= S0 + 9000; s += 20) { const n = v.at(at(s)).fx.filter((e) => e.id === M.X.TARGET_FX.fx).length; if (n > up) rings.push([s - S0, n - up]); up = n; }
      ok('SC-33', rings.length === 2 && rings.every(([, n]) => n === 1) && rings[0][0] >= 2600 && rings[1][0] >= 5000, 'an area attack on three, a swing with a cleave, a turn and a turn back must set two rings, set [ms, how many] ' + JSON.stringify(rings));
    }
    const vfx = M.manifests.vfx.sprites;
    for (const id of [...Object.values(M.X.HIT_FX.weapon), ...Object.values(M.X.PROJECTILE.ammo), M.X.TARGET_FX.fx]) ok('SC-33', !!(vfx[id] && vfx[id].anims.play), id + ' must ship in the vfx atlas');
  }

  { // SC-6, SC-7: the composed frame
    const clock = { t: C0 };
    const cs = session(M, clock, [envelope(7, S0)]);
    await cs.load();
    const v = viewer(M, cs);
    const view = { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 };
    const compose = (f, t) => M.K.composeFrame(M.map, M.book, Object.assign({ t, roofAlpha: {} }, f), view, M.tables, 32);
    const ratAlive = v.at(at(S0 - 200)).units.find((d) => d.unit === 101);
    ok('SC-7', ratAlive && !ratAlive.badge, 'a regular monster shows no bleed badge by default');
    const g = v.at(at(S0 - 350 + 220 + 40));        // 40 ms after the ranger's bolt lands on the rat
    const ratHit = g.units.find((d) => d.unit === 101);
    ok('SC-7', g.floats.some((x) => x.text === '6' && x.kind === 'hit'), 'the dealt number must float when the bolt lands: ' + JSON.stringify(g.floats));
    const mid = at(S0 + 440);               // still on the diagonal (to S0 + 465), its strike played
    const f = v.at(mid);
    const list = compose(f, mid);
    const tank = list.sprites.find((d) => d.id === 'outfit_knight');
    const se = M.manifests.heroes.sprites.outfit_knight.anims.walk.dirs.se;
    ok('SC-6', tank && tank.set === 'heroes' && se.some(([x, y]) => x === tank.sx && y === tank.sy), 'the tank must draw its south-east walk frame from the heroes atlas, got ' + JSON.stringify(tank && [tank.set, tank.sx, tank.sy]));
    ok('SC-6', list.sprites.some((d) => d.id === 'outfit_ranger' && d.set === 'farheroes'), 'the ranger must draw from the farheroes atlas');
    /* brief 40 (2026-12-05): every starting outfit has a drawn swing and a drawn fall in its hero set, so a hero's blow is more than a lunge */
    for (const o of ['knight', 'brute', 'berserker', 'dawnward', 'ranger', 'sorcerer', 'witch', 'druid']) {
      const sp = Object.values(M.manifests).map((m) => m.sprites && m.sprites['outfit_' + o]).find(Boolean);
      const dirs = (a) => (sp && sp.anims[a] ? Object.keys(sp.anims[a].dirs) : []);
      ok('SC-6', dirs('attack').length >= 2 && ['s', 'e', 'n', 'w'].every((d) => dirs('death').includes(d) && dirs('corpse').includes(d)),
        'outfit_' + o + ' must have a drawn swing on two facings or more and a fall with its corpse on s, e, n and w, got attack ' + dirs('attack') + ', death ' + dirs('death'));
    }
    ok('SC-6', list.fx.some((e) => e.set === 'vfx' && e.id === 'fx_power_strike'), 'the strike must draw from the vfx atlas, got ' + JSON.stringify(list.fx.map((e) => [e.id, e.set])));
    ok('SC-6', !list.sprites.some((d) => d.kind === 'unit' && !d.set), 'no unit may draw as a stub: ' + list.sprites.filter((d) => d.kind === 'unit' && !d.set).map((d) => d.id));
    const late = v.at(at(S0 + 300 + 600));          // 600 ms after the rat's death
    const corpse = late.units.find((d) => d.unit === 101);
    const boss = late.units.find((d) => d.unit === 103);
    const list2 = compose(late, 0);
    const ci = list2.sprites.findIndex((d) => d.id === M.RAT);
    const firstStanding = list2.sprites.findIndex((d) => d.kind === 'unit' && d.id !== M.RAT);
    /* VW-05: a corpse plays the rat's own death clip, then lies as its corpse frame (never a greyed idle), beneath the standing. */
    const set = Object.keys(M.manifests).find((s) => M.manifests[s].sprites[M.RAT]), rat = M.manifests[set].sprites[M.RAT].anims;
    const clipCells = (a) => Object.values((rat[a] && rat[a].dirs) || {}).flat();
    const drawn = ci >= 0 ? list2.sprites[ci] : null;
    ok('SC-6', corpse && (corpse.anim === 'death' || corpse.anim === 'corpse') && corpse.grey === 0 && ci >= 0 && ci < firstStanding
      && drawn && drawn.set === set && clipCells(corpse.anim).some(([x, y]) => x === drawn.sx && y === drawn.sy),
      'the rat must lie as its death/corpse frame beneath the standing, got ' + JSON.stringify({ anim: corpse && corpse.anim, grey: corpse && corpse.grey, ci, firstStanding, at: drawn && [drawn.set, drawn.sx, drawn.sy] }));
    const tankBar = unitOf(late, 1);
    ok('SC-6', boss && Math.abs(boss.bar - 80 / 120) < 1e-9 && tankBar && Math.abs(tankBar.bar - 180 / 220) < 1e-9 && Math.abs(tankBar.mana - 40 / 60) < 1e-9 && unitOf(late, 2).bar === undefined,
      'bars are the snapshot\'s and only when not full: ' + JSON.stringify({ boss: boss && boss.bar, tank: tankBar && [tankBar.bar, tankBar.mana], ranger: unitOf(late, 2).bar }));
    ok('SC-7', boss && boss.badge === 3 && corpse && !corpse.badge, 'the bleed badge shows over the boss only by default, got ' + JSON.stringify({ boss: boss && boss.badge }));
    ok('SC-6', late.floats.some((x) => x.kind === 'xp' && x.text === '+3 XP' && x.big), 'the viewed hero\'s share of the kill floats big: ' + JSON.stringify(late.floats));
  }

  { // SC-8: bounded over a long hunt
    const clock = { t: C0 };
    const first = envelope(7, S0);
    const later = envelope(8, S0 + 60000);
    later.hunt.pose.at_ms = S0 + 60000;
    later.hunt.pose.units = later.hunt.pose.units.filter((p) => p.u !== 101);
    const cs = session(M, clock, [first, later]);
    await cs.load();
    const v = viewer(M, cs);
    v.at(at(S0 + 500));
    const before = cs.timeline.units().includes(101);
    clock.t = C0 + 60000;
    await cs.load();
    /* read before the next frame: the pose's own forget (timeline.js T5), not the scene's at its next frame (scene.js S8) */
    const held = cs.timeline.units();
    const f = v.at(at(S0 + 60000));
    ok('SC-8', before && !held.includes(101) && !cs.timeline.units().includes(101) && !f.units.some((d) => d.unit === 101) && cs.timeline.units().includes(103),
      'a unit gone from the pose must be forgotten after its corpse time: ' + JSON.stringify(held));
  }

  { // SC-9: the viewed hero's look is the server's chosen outfit, in the hunt as in town
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.outfit = { worn: 'druid', owned: ['knight', 'druid'], colors: {} };
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs);
    const ids = new Set();
    for (let s = S0 - 900; s <= S0 + 2000; s += 50) { const h = unitOf(v.at(at(s)), 1); if (h) ids.add(h.id); }
    ok('SC-9', ids.size === 1 && ids.has('outfit_druid'), 'the viewed hero chose the druid outfit but was drawn as ' + JSON.stringify(Array.from(ids)));
  }

  { // SC-10: standing between swings, the hero keeps facing what it swung at
    const clock = { t: C0 };
    const cs = session(M, clock, [envelope(7, S0)]);
    await cs.load();
    const v = viewer(M, cs);
    const seen = new Set();
    for (let s = S0 + 150; s <= S0 + 2500; s += 50) { const h = unitOf(v.at(at(s)), 1); if (h && h.anim !== 'walk') seen.add(h.dir + '/' + h.diag); }
    ok('SC-10', seen.size === 1 && seen.has('e/null'), 'the tank stood by the rat it struck (east) but turned ' + JSON.stringify(Array.from(seen)));
  }

  { // SC-18: the tank kills the rat east of it (14,9) at S0 + 300, walks SW then W to 11,10 (there by S0 + 1312), and the
    // next rat (104) waits NORTH of it on 11,9. Its first blow at 104 lands at `blow`; the frames read stand before any wind-up.
    const walkedOn = async (blow) => {
      const body = envelope(7, S0);
      body.hunt.pose.units = body.hunt.pose.units.map((x) => (x.u === 1 ? Object.assign({}, x, { x: 11, y: 10 }) : x))
        .concat([{ u: 104, side: 'monster', kind: 'rat', x: 11, y: 9, hp: 30, hp_max: 30 }]);
      body.hunt_track = body.hunt_track.concat([{ u: 1, x: 12, y: 10, atMs: S0 + 700 }, { u: 1, x: 11, y: 10, atMs: S0 + 1000 },
        { u: 104, x: 11, y: 9, atMs: S0 - 1000 }]);
      body.hunt_events = body.hunt_events.concat([{ id: 'n:1', type: 'dmg', atMs: blow, u: 1, t: 104, amount: 5, ability: 'basic', element: null }]);
      const cs = session(M, { t: C0 }, [body]);
      await cs.load();
      const v = viewer(M, cs);
      const seen = new Set();
      for (let s = S0 + 1400; s <= S0 + 1900; s += 50) { const h = unitOf(v.at(at(s)), 1); if (h) seen.add(h.anim + ':' + h.dir + '/' + h.diag); }
      return Array.from(seen);
    };
    const near = await walkedOn(S0 + 3000), far = await walkedOn(S0 + 7000);
    /* (S13: an engaged knight holds its shield up, its drawn guard clip (lane/combat-anim-art), where it once breathed its idle) */
    ok('SC-18', near.length === 1 && near[0] === 'guard:n/null', 'standing before its first blow at the rat north of it, the tank faced ' + JSON.stringify(near));
    ok('SC-18', far.length === 1 && far[0] === 'guard:w/null', 'no blow queued yet: the tank keeps its walk heading (west), never the body east of it, but faced ' + JSON.stringify(far));
  }

  { // SC-35 ONE FACING A CLIP (scene.js S14, clip-hook.js H7): a rat walking up from 14,10 to 14,9 crosses the tank's south-east /
    // east octant line 183 ms into its 312 ms step. Every one-shot keeps the facing of its event's instant from its first frame to its last.
    const fight = async (tank, rat, events, more = []) => {
      const body = envelope(7, S0);
      const end = (tr) => ({ x: tr[tr.length - 1][0], y: tr[tr.length - 1][1] });
      body.hunt.pose.units = body.hunt.pose.units.map((x) => (x.u === 1 ? Object.assign({}, x, end(tank)) : x.u === 101 ? Object.assign({}, x, end(rat), { hp: 30 }) : x))
        .concat(more.map(([u, x, y]) => ({ u, side: 'monster', kind: 'rat', x, y, hp: 30, hp_max: 30 })));
      const steps = (u, tr) => tr.map(([x, y, atMs]) => ({ u, x, y, atMs }));
      body.hunt_track = body.hunt_track.filter((st) => st.u !== 1 && st.u !== 101)
        .concat(steps(1, tank), steps(101, rat), more.map(([u, x, y]) => ({ u, x, y, atMs: S0 - 1000 })));
      body.hunt_events = events;
      const cs = session(M, { t: C0 }, [body]);
      await cs.load();
      return viewer(M, cs);
    };
    /* the tank's facings in the frames of [from, to) (server ms, every 10 ms) it is drawn in one of `anims` (any, when null) */
    const facings = (v, from, to, anims) => {
      const seen = new Set();
      for (let s = from; s < to; s += 10) { const h = unitOf(v.at(at(s)), 1); if (h && (!anims || anims.includes(h.anim))) seen.add(h.dir + '/' + h.diag); }
      return Array.from(seen);
    };
    const blow = (id, atMs, u, t) => ({ id, type: 'dmg', atMs, u, t, amount: 4, ability: 'basic', element: null });
    const walkUp = (r) => [[14, 10, S0 - 2000], [14, 9, r]];
    /* a swing: the blow lands 283 ms into the rat's step (it has crossed to east): the 600 ms clip faces where the blow lands, all of it */
    const B = S0 + 1000;
    const swung = facings(await fight([[13, 9, S0 - 1000]], walkUp(B - 283), [blow('a:1', B, 1, 101)]), B - 300, B + 300, ['attack']);
    ok('SC-35', swung.length === 1 && swung[0] === 'e/null', 'a swing at the rat walking from south-east to east of the tank must face where its blow lands (east) for the whole clip, drew ' + JSON.stringify(swung));
    /* a flinch: a rat west of the tank strikes it 100 ms into the walker's step while its next blow waits on the walker */
    const R = S0 + 1000;
    const v = await fight([[13, 9, S0 - 1000]], walkUp(R), [blow('b:1', R + 100, 106, 1), blow('b:2', R + 2000, 1, 101)], [[106, 12, 9]]);
    const flinch = facings(v, R + 100, R + 500, ['hit']), after = facings(v, R + 600, R + 1000, null);
    ok('SC-35', flinch.length === 1 && flinch[0] === 's/se', 'the tank\'s flinch must keep the facing it was struck in (south-east) to its last frame, drew ' + JSON.stringify(flinch));
    ok('SC-35', after.length === 1 && after[0] === 'e/null', 'once the flinch ends the tank turns with the rat it fights (east), drew ' + JSON.stringify(after));
    /* its own step: the tank strikes the rat on 14,8 from its step onto 13,9 and walks on to 14,9 inside the clip */
    const T = S0 + 1000;
    const walked = facings(await fight([[11, 9, T - 624], [12, 9, T - 312], [13, 9, T], [14, 9, T + 312]], [[14, 8, S0 - 1000]], [blow('c:1', T + 200, 1, 101)]), T - 100, T + 500, ['attack']);
    ok('SC-35', walked.length === 1 && walked[0] === 'n/ne', 'a swing struck from 13,9 must keep facing the rat north-east of it as the tank walks on to 14,9, drew ' + JSON.stringify(walked));
    /* a ring: one strike lands on the rat east of the tank and the rat south of it at once; the clip faces the first, all of it */
    const D = S0 + 1000;
    const ring = facings(await fight([[13, 9, S0 - 1000]], [[14, 9, S0 - 1000]], [blow('d:1', D, 1, 101), blow('d:2', D, 1, 106)], [[106, 13, 10]]), D - 300, D + 300, ['attack']);
    ok('SC-35', ring.length === 1 && ring[0] === 'e/null', 'a strike on the rats east and south of the tank at once must face the first (east) from its first frame to its last, drew ' + JSON.stringify(ring));
    /* the swing it wound up as: a basic blow on the east rat and a skill on the south one land at once; the skill's longer wind-up
       started first, so the clip is the skill's, facing south, to its last frame */
    const skill = Object.assign(blow('e:2', D, 1, 106), { ability: 'power_strike' });
    const mixed = facings(await fight([[13, 9, S0 - 1000]], [[14, 9, S0 - 1000]], [blow('e:1', D, 1, 101), skill], [[106, 13, 10]]), D - 600, D + 300, ['attack']);
    ok('SC-35', mixed.length === 1 && mixed[0] === 's/null', 'a basic blow east and a skill south at once must play the skill it wound up as, facing south, to its last frame, drew ' + JSON.stringify(mixed));
  }

  { // SC-30 (lane/combat-actions, Tyler 12-07): a heal sized to the heal, and the archer looses with the bow raised
    const body = envelope(7, S0);
    body.hunt.pose.units = body.hunt.pose.units.concat([{ u: 105, side: 'monster', kind: 'rat', x: 8, y: 11, hp: 30, hp_max: 30 }]);
    body.hunt_track = body.hunt_track.concat([{ u: 105, x: 8, y: 11, atMs: S0 - 1000 }]);
    body.hunt_events = body.hunt_events.concat([
      { id: 'h:1', type: 'heal', atMs: S0 + 1000, u: 2, t: 2, amount: 3, ability: 'mending' },
      { id: 'h:2', type: 'heal', atMs: S0 + 3000, u: 2, t: 2, amount: 40, ability: 'greater_mend' },
      { id: 'h:3', type: 'heal', atMs: S0 + 5000, u: 2, t: 2, amount: 4, item: 'bread' },
      { id: 'r:1', type: 'dmg', atMs: S0 + 7000, u: 2, t: 105, amount: 6, ability: 'basic', element: null }]);
    const cs = session(M, { t: C0 }, [body]);
    await cs.load();
    const v = viewer(M, cs);
    const fxIn = (a, b) => { const s = new Set(); for (let t = a; t <= b; t += 50) for (const e of v.at(at(t)).fx) if (/heal/.test(e.id)) s.add(e.id); return Array.from(s); };
    const tick = fxIn(S0 + 1000, S0 + 1400), big = fxIn(S0 + 3000, S0 + 3400), food = fxIn(S0 + 5000, S0 + 5400);
    ok('SC-30', tick.length === 1 && tick[0] === 'fx_heal_glyph', 'a Mending tick is a ring under the feet, drew ' + JSON.stringify(tick));
    ok('SC-30', big.includes('fx_nature_heal_motes') && !big.includes('fx_heal_glyph'), 'a Greater Mend bursts, drew ' + JSON.stringify(big));
    ok('SC-30', food.length === 1 && food[0] === 'fx_heal_glyph', 'a bite of food is a ring under the feet, drew ' + JSON.stringify(food));
  }

  { // SC-32 (lane/archer-ns-aim, Tyler 12-07 on v0.3.4): a bow shot at a foe north, east, south or west raises the bow (an aim facing, east or
    // west: no north or south roll raises it) and the arrow leaves the bow hand on that side at the shoulder, never the chest; the dual
    // hatchets' north cross-slash is the X roll, not the first roll's arms spread wide
    const aimOf = Object.freeze({ n: [8, 7], e: [10, 9], s: [8, 11], w: [6, 9] });
    for (const [foe, [fx0, fy0]] of Object.entries(aimOf)) {
      const body = envelope(7, S0);
      body.hunt.pose.units = body.hunt.pose.units.concat([{ u: 105, side: 'monster', kind: 'rat', x: fx0, y: fy0, hp: 30, hp_max: 30 }]);
      body.hunt_track = body.hunt_track.concat([{ u: 105, x: fx0, y: fy0, atMs: S0 - 1000 }]);
      body.hunt_events = body.hunt_events.concat([{ id: 'r:1', type: 'dmg', atMs: S0 + 7000, u: 2, t: 105, amount: 6, ability: 'basic', element: null }]);
      const cs = session(M, { t: C0 }, [body]);
      await cs.load();
      const v = viewer(M, cs);
      const faced = new Set(), arrows = [];
      for (let t = S0 + 6750; t <= S0 + 7200; t += 25) {
        const f = v.at(at(t)), h = unitOf(f, 2);
        if (h && h.anim === 'attack') faced.add(h.dir + '/' + h.diag);
        for (const e of f.fx) if (e.angle !== undefined && Math.abs(e.y - 9) < 0.01 + Math.abs(fy0 - 9) * 0.05) arrows.push(e);
      }
      const side = foe === 'e' || foe === 'w' ? [foe] : ['e', 'w'];
      ok('SC-32', faced.size === 1 && side.some((d) => faced.has(d + '/null')), 'a shot at the rat ' + foe + ' of the ranger raises the bow (east or west), drew ' + JSON.stringify(Array.from(faced)));
      const d = faced.size === 1 ? Array.from(faced)[0][0] : null, first = arrows[0];
      const want = d === 'e' ? 0.35 : -0.35;
      ok('SC-32', !!first && Math.abs(first.x - 8 - want) < 0.06 && first.lift === 0.65,
        'the arrow at the rat ' + foe + ' leaves the bow (' + want + ' tile, lift 0.65), not the chest: ' + JSON.stringify(first && [first.x - 8, first.lift]));
    }
    const bz = JSON.parse(readFileSync(join(ROOT, 'art/world/heroes/outfit_berserker.json'), 'utf8'));
    const laid = (bz.pixellab && bz.pixellab.clips) || {};
    const north = (laid.skill || {}).n || '';
    /* lane/anim-audit: the basic swing's north is the overhead chop, not brief 40's arms held out level (anim-audit [pop]) */
    ok('SC-32', ((laid.attack || {}).n || '').endsWith('berserker-skill/north lay 0 3 4 5 6 8'), 'the dual hatchets\' north swing is the overhead chop, laid ' + JSON.stringify((laid.attack || {}).n));
    /* every hero's idle breathes from the waist up: no idle frame moves a leg pixel off its still (Tyler 12-07: the knees bounced) */
    const { heroSidecars, holdLegs } = await import(pathToFileURL(join(ROOT, 'tools/world-art/idle-legs.mjs')).href);
    const { decodePNG } = await import(pathToFileURL(join(ROOT, 'tools/world-art/png.mjs')).href);
    const bounce = heroSidecars().map(({ file, sc }) => [sc.id, holdLegs(decodePNG(readFileSync(file)), sc)]).filter(([, n]) => n > 0);
    ok('SC-32', bounce.length === 0, 'a standing hero\'s idle moves its legs: ' + JSON.stringify(bounce));
    ok('SC-32', north.endsWith('berserker-skill-r1/north lay 0 1 3 4 5 8'), 'the dual hatchets\' north cross-slash is the X roll, laid ' + JSON.stringify(north));
  }

  { // SC-7: a hidden type never shows
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt_events = body.hunt_events.filter((e) => e.type !== 'kill' && e.type !== 'xp_group');
    const cs = session(M, clock, [body]);
    await cs.load();
    cs.setResidue('combatText', M.F.withFloat(cs, 'dealt', 'regular', false));
    const v = viewer(M, cs);
    const fl = v.at(at(S0 - 350 + 220 + 40)).floats;
    ok('SC-7', !fl.some((x) => x.kind === 'hit'), 'damage dealt is switched off but floated: ' + JSON.stringify(fl));
  }

  { // SC-27 (QA 12-06 #2): a hero whose blow lands while it walks AWAY turns to its foe and swings, never fires from its back
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt_track = body.hunt_track.filter((x) => x.u !== 1).concat([{ u: 1, x: 13, y: 9, atMs: S0 - 1000 }, { u: 1, x: 12, y: 9, atMs: S0 + 24 }]);
    body.hunt_events = [{ id: 'w:1', type: 'dmg', atMs: S0 + 100, u: 1, t: 101, amount: 4, ability: 'basic', element: null }];
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs);
    clock.t = at(S0 + 150);
    const h = unitOf(v.at(clock.t), 1);
    ok('SC-27', h && h.x > 12 && h.x < 13 && h.anim === 'attack' && h.dir === 'e',
      'walking west while its blow lands on the rat due east, the tank must swing facing east, got ' + JSON.stringify(h && { x: h.x, anim: h.anim, dir: h.dir }));
  }
  { // SC-42 (2026-12-24, clip-hook.js H9): a hero on a long walk shows its strike for the frames round the blow and walks the rest, never the whole swing slid along
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt_track = body.hunt_track.filter((x) => x.u !== 1).concat([13, 12, 11, 10, 9, 8].map((x, i) => ({ u: 1, x, y: 9, atMs: S0 - 1000 + i * 312 })));
    body.hunt_events = [{ id: 'w:1', type: 'dmg', atMs: S0 - 200, u: 1, t: 101, amount: 4, ability: 'basic', element: null }];
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs), drew = [];
    for (let t = S0 - 700; t <= S0 + 500; t += 20) {
      const h = unitOf(v.at(at(t)), 1);
      if (h && h.x % 1 !== 0) drew.push([t - (S0 - 200), h.anim, h.frame]);
    }
    const swung = drew.filter((d) => d[1] === 'attack'), rest = drew.filter((d) => d[1] !== 'attack');
    ok('SC-42', swung.length > 0 && swung.every(([, , f]) => f >= 2 && f <= 4) && swung.some(([, , f]) => f === 3), 'a blow struck on the move must show its strike (frames 2 to 4), drew ' + JSON.stringify(swung.map((d) => d[2])));
    ok('SC-42', swung.length > 0 && swung[0][0] >= -130 && swung[swung.length - 1][0] <= 260 && rest.some(([t]) => t < -130) && rest.some(([t]) => t > 260) && rest.every((d) => d[1] === 'walk'),
      'before and after its strike it walks, drew the swing from ' + JSON.stringify([swung[0], swung[swung.length - 1]]) + ' ms of the blow');
  }
  { // SC-28 (QA 12-06 #7): a monster WALKING past a hero to no blow of his is not drawn aside (S12 is for one standing or fighting him)
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt_events = [];
    body.hunt_track = body.hunt_track.filter((x) => x.u !== 103).concat([{ u: 103, x: 13, y: 7, atMs: S0 - 1000 }, { u: 103, x: 13, y: 8, atMs: S0 + 24 }]);
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs);
    clock.t = at(S0 + 24 + 250);
    const q = unitOf(v.at(clock.t), 103);
    ok('SC-28', q && q.y > 7.5 && q.y < 8 && q.x === 13, 'a wasp walking down past the hero must keep its line, got ' + JSON.stringify(q && [q.x, q.y]));
  }
  { // SC-25 (QA 12-06 #8): a server-track step with no duration rolls at the unit's own pace, never a fixed 312 ms then a stop
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt_track = body.hunt_track.filter((x) => x.u !== 103).concat([
      { u: 103, x: 15, y: 7, atMs: S0 - 1000 }, { u: 103, x: 16, y: 7, atMs: S0 - 583 }, { u: 103, x: 17, y: 7, atMs: S0 - 166 }]);
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs);
    const q = unitOf(v.at(at(S0 - 166 + 312)), 103);
    ok('SC-25', q && q.x > 16.6 && q.x < 16.9 && q.anim === 'walk', 'a 417 ms-a-tile wasp must be three quarters across 312 ms into its step, got ' + JSON.stringify(q && [q.x, q.anim]));
  }
  { // SC-26 (QA 12-06 #6): a restart's far correction fades the unit out and in, never draws it sliding across the ground
    const clock = { t: C0 };
    const cs = session(M, clock, [envelope(7, S0)]);
    await cs.load();
    const v = viewer(M, cs);
    cs.timeline.rebase(S0 + 600, new Map([[2, [2, 9]]]), 250);
    const mid = v.at(at(S0 + 601 + 180)), u2 = unitOf(mid, 2);
    const end = unitOf(v.at(at(S0 + 601 + 400)), 2);
    ok('SC-26', u2 && u2.alpha === 0 && end && end.x === 2 && end.alpha === 1,
      'a 6-tile correction must be unseen mid-way and stand on its tile after, got ' + JSON.stringify({ mid: u2 && [u2.x, u2.alpha], end: end && [end.x, end.alpha] }));
  }
  { // SC-29 (Tyler 12-06): a monster that shoots (a Sewer Kobold, role shooter) throws its shot from range: something flies to its target
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt.pose.units.find((x) => x.u === 103).kind = 'kobold_tosher';
    body.hunt_track = body.hunt_track.filter((x) => x.u !== 103).concat([{ u: 103, x: 13, y: 5, atMs: S0 - 1000 }]);
    body.hunt_units = Object.assign({}, body.hunt_units || {}, { 103: ['kobold_tosher', 70, 70] });
    body.hunt_events = [{ id: 'ks:1', type: 'dmg', atMs: S0 + 600, u: 103, t: 1, amount: 5, ability: 'basic', element: null }];
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs);
    clock.t = at(S0 + 600) + 60;
    const g = v.at(clock.t);
    const flying = g.fx.filter((e) => e.id === M.X.PROJECTILE.kind.kobold_tosher);
    ok('SC-29', flying.length === 1, 'a kobold shooting from 4 tiles must throw its shot, got ' + JSON.stringify(g.fx.map((e) => e.id)));
  }
  { // SC-14: a blow that did no harm: the tank stands at 13,9 from S0 + 341 (its diagonal from S0 - 100 at its 312 ms pace), the rat at 14,9 (due east)
    const glances = () => {
      const body = envelope(7, S0);
      body.hunt_track.find((s) => s.u === 1 && s.x === 13).atMs = S0 - 100;
      body.hunt_events = [
        { id: 'g:1', type: 'miss', atMs: S0 + 400, u: 101, t: 1 },
        { id: 'g:2', type: 'miss', atMs: S0 + 800, u: 101, t: 1, dodge: true },
        { id: 'g:3', type: 'miss', atMs: S0 + 900, u: 103, t: 1 },        // inside the gap: the next of a full box's blows
        { id: 'g:4', type: 'miss', atMs: S0 + 1000, u: 1, t: 101 },       // the tank's own swing
        { id: 'g:5', type: 'dmg', atMs: S0 + 1300, u: 101, t: 1, amount: 0, ability: 'basic', element: null },   // a barrier took all of it
      ];
      return body;
    };
    const named = (f, id) => f.fx.filter((e) => e.id === id);
    const clock = { t: C0 };
    const cs = session(M, clock, [glances()]);
    await cs.load();
    const v = viewer(M, cs);
    const a = v.at(at(S0 + 410));
    const spark = named(a, 'fx_glance_spark'), tank = unitOf(a, 1);
    ok('SC-14', spark.length === 1, 'a miss on a hero must draw the one spark, got ' + JSON.stringify(a.fx.map((e) => e.id)));
    ok('SC-14', !a.floats.length, 'a miss on a hero floats nothing, got ' + JSON.stringify(a.floats));
    ok('SC-14', spark[0] && tank && Math.abs(spark[0].x - tank.x - M.X.GLANCE_FX.reach) < 1e-9 && spark[0].y === tank.y && spark[0].on === tank.id && spark[0].lift === M.X.GLANCE_FX.lift,
      'the spark sits at the chest on the side the blow came from (the rat is due east), got ' + JSON.stringify(spark[0]) + ' on ' + JSON.stringify(tank && [tank.x, tank.y]));
    const painted = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 410), roofAlpha: {} }, a), { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 }, M.tables, 32).fx.find((e) => e.id === 'fx_glance_spark');
    ok('SC-14', painted && painted.set === 'vfx' && painted.w === 9 && painted.blend === 'over' && painted.cx === Math.round((13 + M.X.GLANCE_FX.reach + 0.5) * 32),
      'the canvas paints it from the vfx atlas, hard-edged (never additive), at the body\'s edge: ' + JSON.stringify(painted));
    ok('SC-14', !named(v.at(at(S0 + 400 + 160)), 'fx_glance_spark').length, 'a spark is gone within 150 ms: it is a fatigue budget (ART_DIRECTION §11)');
    const dodge = v.at(at(S0 + 810));
    ok('SC-14', named(dodge, 'fx_glance_spark').length === 1 && !dodge.floats.length, 'a dodge is the same spark, no word: ' + JSON.stringify([dodge.fx.map((e) => e.id), dodge.floats]));
    const busy = v.at(at(S0 + 910));
    ok('SC-14', named(busy, 'fx_glance_spark').length === 1 && named(busy, 'fx_glance_spark')[0].age >= 100, 'a blow inside the gap shows no second spark on that hero: ' + JSON.stringify(busy.fx));
    const swing = v.at(at(S0 + 1010));
    ok('SC-14', named(swing, 'fx_glance_scuff').length === 1 && !named(swing, 'fx_glance_spark').length && !swing.floats.length,
      'a hero\'s own miss is the scuff on the monster, no word: ' + JSON.stringify([swing.fx.map((e) => e.id), swing.floats]));
    const barrier = v.at(at(S0 + 1310));
    ok('SC-14', named(barrier, 'fx_glance_spark').length === 1 && !barrier.floats.length && !unitOf(barrier, 1).recoil,
      'a blow a barrier took whole is a spark, no 0 and no recoil: ' + JSON.stringify([barrier.fx.map((e) => e.id), barrier.floats]));

    const off = { t: C0 };
    const quiet = session(M, off, [glances()]);
    await quiet.load();
    quiet.setResidue('combatText', M.F.withFloat(quiet, 'miss', 'regular', false));
    const q = viewer(M, quiet);
    const hidden = [410, 810, 1010, 1310].flatMap((ms) => q.at(at(S0 + ms)).fx.map((e) => e.id));
    ok('SC-14', !hidden.some((id) => /glance/.test(id)), 'the toggle hides the spark as it hid the word, got ' + JSON.stringify(hidden));
  }

  { // SC-15: the ranger on 8,9 shoots the rat on 14,9, so it gives east. The rat walked up from 14,10: it faces NORTH. Every shipped
    // combatant now has a flinch within one step of every facing, so the recoil is read on the rat with its north three taken out.
    const N = withoutFlinch(M, M.RAT, ['n', 'ne', 'nw']);
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt_track = body.hunt_track.filter((st) => st.u !== 101).concat([{ u: 101, x: 14, y: 10, atMs: S0 - 2000 }, { u: 101, x: 14, y: 9, atMs: S0 - 1000 }]);
    const cs = session(N, clock, [body]);
    await cs.load();
    const v = viewer(N, cs);
    const view = { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 };
    const list = (s) => M.K.composeFrame(M.map, N.book, Object.assign({ t: at(s), roofAlpha: {} }, v.at(at(s))), view, N.tables, 32);
    const rat = (l) => l.sprites.find((d) => d.id === M.RAT && d.tx === 14 && d.ty === 9);
    const landed = S0 - 350 + M.X.PROJECTILE.flightMs;
    const struck = list(landed + 40), passed = list(landed + M.H.CLIP_RULES.recoilMs + 10);
    const a = rat(struck), b = rat(passed);
    ok('SC-15', a && b && a.x === b.x + 1 && a.y === b.y, 'the struck rat stands 1 art px east of its spot, got ' + JSON.stringify([a && [a.x, a.y], b && [b.x, b.y]]));
    /* the idle turns on the clock, hit or no hit (SC-IDLE): the struck frame is the one that clock names, and everything else stands */
    const still = (d) => JSON.stringify({ ...d, x: 0, sx: 0, sy: 0 });
    ok('SC-15', a && b && still(a) === still(b), 'a hit changes no tone or alpha of the sprite: ' + JSON.stringify([a, b]));
    const u = unitOf(v.at(at(landed + 40)), 101);
    const named = u && N.book.frame(M.RAT, 'idle', N.book.facing(M.RAT, 'idle', u.dir, u.diag), breathFrame(N.book.sprite(M.RAT), at(landed + 40), 101));
    ok('SC-15', a && named && a.sx === named.sx && a.sy === named.sy, 'a hit changes no frame: the struck rat draws its idle at that instant, got ' + JSON.stringify([a && [a.sx, a.sy], named && [named.sx, named.sy]]));
    const cx = b && b.x + N.book.sprite(M.RAT).anchor[0];
    ok('SC-15', struck.bars.some((x) => x.x === cx) && passed.bars.some((x) => x.x === cx), 'a recoil leaves the bar where it stands: ' + JSON.stringify([cx, struck.bars, passed.bars]));

    /* ...and facing SOUTH (the fixture's own track), where its flinch is drawn, the rat plays it in place: the clip is the
       reaction, so nothing slides, no tone changes, and the frame is the hit clip's own (clip-hook.js H2) */
    const clock2 = { t: C0 };
    const cs2 = session(M, clock2, [envelope(7, S0)]);
    await cs2.load();
    const v2 = viewer(M, cs2);
    const list2 = (s) => M.K.composeFrame(M.map, M.book, Object.assign({ t: at(s), roofAlpha: {} }, v2.at(at(s))), view, M.tables, 32);
    const f0 = list2(landed + 40), u0 = unitOf(v2.at(at(landed + 40)), 101), after = list2(landed + M.H.CLIP_RULES.recoilMs + 10);
    const c = rat(f0), d = rat(after), hit0 = M.book.frame(M.RAT, 'hit', 's', 0);
    ok('SC-15', u0 && u0.anim === 'hit' && u0.frame === 0 && u0.dir === 's' && !u0.recoil, 'the struck rat facing south must play its hit clip from frame 0, no recoil: ' + JSON.stringify(u0 && [u0.anim, u0.frame, u0.dir, u0.recoil]));
    ok('SC-15', c && d && c.x === d.x && c.y === d.y && c.sx === hit0.sx && c.sy === hit0.sy && still(c) === still(d), 'a flinch draws the clip in place, no slide or tint: ' + JSON.stringify([c, d]));
    /* the tank's power strike lands at S0 + 100 inside the first flinch: the latest blow starts the flinch again */
    const u1 = unitOf(v2.at(at(S0 + 100 + 40)), 101);
    ok('SC-15', u1 && u1.anim === 'hit' && u1.frame === 0, 'the next blow flinches the rat from frame 0 again: ' + JSON.stringify(u1 && [u1.anim, u1.frame]));
  }

  { // SC-11: the rat starts a step 50 ms before the blow that kills it
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt_track = body.hunt_track.filter((st) => st.u !== 101).concat([{ u: 101, x: 14, y: 9, atMs: S0 - 1000 }, { u: 101, x: 14, y: 10, atMs: S0 + 250 }]);
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs);
    const seen = [];
    for (let s = S0 + 200; s <= S0 + 1500; s += 25) { const d = unitOf(v.at(at(s)), 101); if (d && s > S0 + 300) seen.push(d); }
    const up = seen.filter((d) => !d.under || d.bar !== undefined);
    ok('SC-11', seen.length > 0 && up.length === 0, 'a rat killed mid-step was drawn standing in ' + up.length + ' of ' + seen.length + ' frames: ' + JSON.stringify(up[0] || null));
  }

  { // SC-13: the pose (at S0 + 1200) lists the rat dead while the screen plays the window a delay behind it; its kill
    // at S0 + 300 must still play: the snapshot's death applies only once the screen reaches the snapshot's instant
    const clock = { t: C0 };
    const body = envelope(7, S0);
    body.hunt.pose.units = body.hunt.pose.units.map((p) => (p.u === 101 ? Object.assign({}, p, { alive: false }) : p));
    const cs = session(M, clock, [body]);
    await cs.load();
    const v = viewer(M, cs);
    const before = unitOf(v.at(at(S0 + 200)), 101);
    const after = unitOf(v.at(at(S0 + 400)), 101);
    ok('SC-13', before && !before.under && after && after.under,
      'a snapshot ahead of the screen felled the rat before its kill played: ' + JSON.stringify({ before: before ? { under: before.under } : null, after: after ? { under: after.under } : null }));
  }

  { // SC-12: the level-up moment plays once when the SERVER's Level rises, never on a mount, and obeys its toggle
    const xpAt = (L) => M.XP.charXpForLevel(L);
    /* the server's Level rides its own `level` block; the Level XP stands still, so only the server's word moves the Level (lane/c-level-from-server) */
    const lv = (version, serverNow, L) => { const e = envelope(version, serverNow); e.state = Object.assign({}, e.state, { level_xp: xpAt(3) }); e.level = { xp: xpAt(3), level: L, into: 0, need: 100 }; return e; };
    const levelFloats = (f) => f.floats.filter((x) => /^Level \d+$/.test(x.text));
    /* the scene raises its sound cues on the page (sound-cues.js huntCue); here the page is globalThis, heard for the run */
    const levelCues = [];
    const hear = (e) => { const d = e.detail; if (d && d.ev && d.ev.type === 'level' && M.cueSoundOf(d) === 'levelup') levelCues.push(d.ev.level); };
    const run = async (off) => {
      const clock = { t: C0 };
      const cs = session(M, clock, [lv(7, S0, 4), lv(8, S0 + 1000, 5), lv(9, S0 + 6000, 6)]);
      await cs.load();
      if (off) cs.setResidue('combatText', M.F.withFloat(cs, 'level', 'regular', false));
      const v = viewer(M, cs);
      const mount = levelFloats(v.at(at(S0 + 500)));
      const cuesAtMount = levelCues.length;
      clock.t = C0 + 1000;
      await cs.load();
      const up = levelFloats(v.at(at(S0 + 1100)));
      const later = levelFloats(v.at(at(S0 + 1200)));
      /* another hero viewed meanwhile: a Level gained off screen plays nothing on the way back */
      const cuesOn = levelCues.length;
      clock.t = C0 + 6000;
      await cs.load();
      const back = [...levelFloats(v.at(at(S0 + 6100))), ...levelFloats(v.at(at(S0 + 6200)))];
      const cuesBack = levelCues.splice(cuesOn);
      return { mount, up, later, cuesAtMount, back, cuesBack, level: cs.read('level').level };
    };
    const page = new EventTarget();
    const had = globalThis.dispatchEvent;
    globalThis.dispatchEvent = (e) => page.dispatchEvent(e);
    page.addEventListener(M.SOUND_CUE, hear);
    let on, off, onCues, offCues;
    try {
      on = await run(false); onCues = levelCues.splice(0);
      off = await run(true); offCues = levelCues.splice(0);
    } finally { if (had) globalThis.dispatchEvent = had; else delete globalThis.dispatchEvent; }
    ok('SC-12', on.mount.length === 0 && on.up.length === 1 && on.up[0].text === 'Level 5' && on.later.length === 1 && off.up.length === 0,
      'the Level rose 4 -> 5 on the server: mount ' + JSON.stringify(on.mount) + ', after ' + JSON.stringify(on.up) + ', a frame later ' + on.later.length + ', toggle off ' + JSON.stringify(off.up));
    ok('SC-12', on.level === 6 && on.back.every((x) => x.text !== 'Level 6') && on.cuesBack.length === 0,
      'a Level gained while another hero was viewed played on the way back (Level ' + on.level + '): ' + JSON.stringify(on.back) + ', chimes ' + JSON.stringify(on.cuesBack));
    ok('SC-12', on.cuesAtMount === 0 && off.cuesAtMount === 0 && JSON.stringify(onCues) === '[5]' && JSON.stringify(offCues) === '[5]',
      'the Level rise rings the level-up chime once (toggle on and off), never on a mount: on ' + JSON.stringify(onCues) + ', off ' + JSON.stringify(offCues) + ', at mount ' + on.cuesAtMount + '/' + off.cuesAtMount);
  }

  { // SC-IDLE: a standing unit breathes on the clock (render/motion.js): slowly, on one edge for everyone (a held hunt never paints once per unit), never in step
    const clock = { t: C0 };
    /* a second rat beside the first: the pack this rule is about */
    const e = envelope(7, S0);
    e.hunt.pose.units.push({ u: 102, side: 'monster', kind: 'rat', x: 16, y: 9, hp: 30, hp_max: 30 });
    e.hunt_track.push({ u: 102, x: 16, y: 9, atMs: S0 - 1000 });
    const cs = session(M, clock, [e]);
    await cs.load();
    const v = viewer(M, cs), ms = BREATH.beatMs, edge = Math.ceil(at(S0 - 500) / ms) * ms, beats = BREATH.held.length / 2;
    clock.t = edge;
    const seen = { 101: [], 102: [] }, cells = new Set(), first = unitOf(v.at(edge), 101), other = unitOf(v.at(edge), 102);
    ok('SC-IDLE', first && other && first.anim === 'idle' && other.anim === 'idle', 'both rats must stand here, got ' + JSON.stringify([first && first.anim, other && other.anim]));
    for (let k = 0; k < beats; k++) {
      const on = v.at(edge + ms * k), mid = v.at(edge + ms * k + ms / 2);
      for (const u of [101, 102]) {
        const d = unitOf(on, u);
        seen[u].push(d.anim === 'idle' ? d.frame : null);   // the first rat swings in this window: only its standing beats are read
        if (d.anim === 'idle' && unitOf(mid, u).anim === 'idle') ok('SC-IDLE', unitOf(mid, u).frame === d.frame, 'every unit turns on the same edge: unit ' + u + ' turned inside beat ' + k);
        if (u === 102) { const f = M.book.frame(d.id, d.anim, d.dir, d.frame); cells.add(f.sx + ',' + f.sy); }
      }
    }
    const turns = (xs) => xs.filter((x, i) => x !== xs[(i + xs.length - 1) % xs.length]).length;
    ok('SC-IDLE', turns(seen[102]) === 4 && !seen[102].includes(null), 'a small animal takes one breath of four drawings in ' + (beats * ms) / 1000 + ' s: ' + JSON.stringify(seen));
    ok('SC-IDLE', seen[101].some((x, i) => x !== null && x !== seen[102][i]), 'two units stood on the same place of the loop: a pack breathing in step (' + seen[101] + ')');
    const loop = new Set(M.book.sprite(M.RAT).anims.idle.dirs[other.dir].map(String));
    ok('SC-IDLE', cells.size === loop.size && loop.size >= 3, 'a breath must draw the whole loop, and a loop is at least three drawings: ' + cells.size + ' cells of ' + loop.size);
  }

  { // SC-16: a monster's spell, seen coming. The boss (103, at 15,7) sprays a ring round itself; the rat (101, at 14,9) starts one
    // and falls in its windup; then the boss casts a group strike on the whole party (the tank on 13,9 and the ranger on 8,9).
    const clock = { t: C0 };
    const e = envelope(7, S0);
    const RING = { id: 'k:s1', type: 'spell', atMs: S0 + 200, u: 103, t: 1, spell: 'venom_spray', shape: 'ring', x: 15, y: 7, dx: 0, dy: 0, r: 1, len: 0, ms: 1600 };
    e.hunt_events.push(RING, { id: 'k:s2', type: 'spell_end', atMs: S0 + 1800, u: 103, spell: 'venom_spray', why: 'landed', hits: 0 },
      { id: 'k:s3', type: 'spell', atMs: S0 + 100, u: 101, t: 1, spell: 'venom_spray', shape: 'ring', x: 14, y: 9, dx: 0, dy: 0, r: 1, len: 0, ms: 1600 },
      { id: 'k:s4', type: 'spell', atMs: S0 + 2000, u: 103, t: 1, spell: 'squeal', shape: 'group', x: 15, y: 7, dx: 0, dy: 0, r: 0, len: 0, ms: 2000 },
      { id: 'k:s5', type: 'spell_end', atMs: S0 + 4000, u: 103, spell: 'squeal', why: 'landed', hits: 2 });
    const cs = session(M, clock, [e]);
    await cs.load();
    const v = viewer(M, cs);
    const view = { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 };
    const grounds = (f) => f.marks.filter((m) => m.kind === 'ground');
    const early = v.at(at(S0 + 250));
    ok('SC-16', grounds(early).length === 2, 'two casters winding up must draw two ground marks, got ' + JSON.stringify(early.marks.map((m) => m.kind)));
    const want = M.MK.markOfEvent(RING, M.HG.huntGroundOf('mill_cellar').grid).tiles;
    const f = v.at(at(S0 + 1000));
    const ring = grounds(f);
    ok('SC-16', ring.length === 1 && JSON.stringify(ring[0].tiles) === JSON.stringify(want) && want.length >= 3 && !want.some(([x, y]) => x === 15 && y === 7),
      'the ring must mark the server\'s own walkable tiles round the caster, and the fallen rat\'s mark must be gone: ' + JSON.stringify(f.marks));
    ok('SC-16', ring[0] && ring[0].fill === 0.5 && ring[0].alpha === 1 && grounds(v.at(at(S0 + 1700)))[0].fill === 0.875,
      'the mark fills in even eighths over its 1.6 s windup: ' + JSON.stringify([ring[0] && ring[0].fill, grounds(v.at(at(S0 + 1700))).map((m) => m.fill)]));
    const list = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 1000), roofAlpha: {} }, f), view, M.tables, 32);
    const painted = list.marks[0];
    /* whole tiles of wash and hatch: the ring's own, and the caster's tile it closes round (one shape, never a box round him) */
    const tileAt = (r, x, y) => r[0] === x * 32 && r[1] === y * 32 && r[2] === 32 && r[3] === 32;
    const inCaster = (r) => r[0] >= 15 * 32 && r[0] < 16 * 32 && r[1] >= 7 * 32 && r[1] < 8 * 32;
    ok('SC-16', list.marks.length === 1 && painted.line.length > 0 && painted.fill.length === want.length + 1
      && want.every(([x, y]) => painted.fill.some((r) => tileAt(r, x, y))) && painted.fill.some((r) => tileAt(r, 15, 7)) && !painted.line.some(inCaster)
      && painted.fill.every((r) => Number.isInteger(r[4]) && r[4] >= 1 && r[4] <= 16)
      && painted.fill.find((r) => tileAt(r, 15, 7))[4] > Math.min(...painted.fill.map((r) => r[4])),
      'the canvas list must hold the mark as whole tiles of dither, filling from its middle out, with its outer line: ' + JSON.stringify(painted && { n: painted.fill.length, lines: painted.line.length, d: painted.fill.map((r) => r[4]) }));
    const done = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 1700), roofAlpha: {} }, v.at(at(S0 + 1700))), view, M.tables, 32).marks[0];
    ok('SC-16', done && Math.min(...done.fill.map((r) => r[4])) > Math.min(...painted.fill.map((r) => r[4])) && !('hatchAlpha' in done),
      'the telegraph thickens as the windup ends, and no hazard hatch is left: ' + JSON.stringify(done && done.fill.map((r) => r[4])));
    ok('SC-16', v.at(at(S0 + 1850)).marks.length === 0 && v.scene.stats().marks === 0, 'spell_end must clear the mark: ' + JSON.stringify(v.at(at(S0 + 1850)).marks));
    const g = v.at(at(S0 + 2500));
    const tank = unitOf(g, 1), ranger = unitOf(g, 2);
    ok('SC-16', g.marks.length === 2 && g.marks.every((m) => m.kind === 'group' && m.fill === 0.25) && tank && ranger
      && g.marks.some((m) => m.x === tank.x && m.y === tank.y) && g.marks.some((m) => m.x === ranger.x && m.y === ranger.y),
      'a group spell must mark every hero, on its feet, and no ground: ' + JSON.stringify(g.marks));
    const gl = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 2500), roofAlpha: {} }, g), view, M.tables, 32).marks;
    const wide = (m) => Math.max(...m.line.map(([x, , w]) => x + w)) - Math.min(...m.line.map(([x]) => x));
    const closing = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 3900), roofAlpha: {} }, v.at(at(S0 + 3900))), view, M.tables, 32).marks;
    ok('SC-16', gl.length === 2 && closing.length === 2 && wide(closing[0]) < wide(gl[0]), 'the ring on a hero closes in as the windup fills: ' + JSON.stringify([gl.map(wide), closing.map(wide)]));
    ok('SC-16', v.at(at(S0 + 4100)).marks.length === 0, 'the group strike\'s spell_end clears every hero\'s mark');
  }

  { // SC-16b: AN ATTACK WITH A COUNTER (src/data/foe-attacks.js): the rat hides (drawn faintly from its start to its end, then whole), its
    // attack is named over it, and what met it says Countered or No Effect.
    const clock = { t: C0 }, e = envelope(7, S0);
    e.hunt_events.push({ id: 'k:h1', type: 'spell', atMs: S0 + 200, u: 103, t: 1, spell: 'drain_ambush', shape: 'strike', x: 15, y: 7, dx: 0, dy: 0, r: 0, len: 0, ms: 4000, hide: true },
      { id: 'k:h2', type: 'counter', atMs: S0 + 1000, u: 1, t: 103, spell: 'drain_ambush', ability: 'stagger', ok: false },
      { id: 'k:h3', type: 'counter', atMs: S0 + 1800, u: 2, t: 103, spell: 'drain_ambush', ability: 'hunters_mark', ok: true },
      { id: 'k:h4', type: 'spell_end', atMs: S0 + 1800, u: 103, spell: 'drain_ambush', why: 'countered' });
    const cs = session(M, clock, [e]);
    await cs.load();
    const v = viewer(M, cs);
    const [before, named, no, hidden, yes] = [100, 300, 1100, 1700, 1900].map((ms) => { const f = v.at(at(S0 + ms)); return { a: (unitOf(f, 103) || {}).alpha, said: f.floats.map((x) => x.text) }; });
    ok('SC-16', before.a === 1 && named.a > 0 && named.a < 0.5 && hidden.a === named.a && yes.a === 1, 'a hiding monster is drawn faintly while it hides, no longer: ' + JSON.stringify([before.a, named.a, hidden.a, yes.a]));
    ok('SC-16', named.said.includes('Drain Ambush') && no.said.includes('No Effect') && !no.said.includes('Countered') && yes.said.includes('Countered'),
      'an attack and what met it are said over its monster: ' + JSON.stringify([named.said, no.said, yes.said]));
  }

  { // SC-16d: A BOSS'S INTERRUPTS ARE SAID OVER IT (monster-spells.js, two in a row): Interrupted as one ends, Can't Be Interrupted for as long as a
    // firm wind-up lasts; an ordinary monster's end says nothing.
    const said = async (boss) => {
      const clock = { t: C0 }, e = envelope(7, S0), sp = (id, atMs, o) => ({ id, type: 'spell', atMs, u: 103, t: 1, spell: 'tail_lash', shape: 'ring', x: 15, y: 7, dx: 0, dy: 0, r: 1, len: 0, ms: 1600, ...o });
      if (!boss) Object.assign(e.hunt.pose.units.find((u) => u.u === 103), { kind: 'rat', boss: false });
      e.hunt_events.push(sp('k:i1', S0 + 200), { id: 'k:i2', type: 'spell_end', atMs: S0 + 600, u: 103, spell: 'tail_lash', why: 'interrupted' },
        sp('k:i3', S0 + 1900, { firm: true }), { id: 'k:i4', type: 'spell_end', atMs: S0 + 3500, u: 103, spell: 'tail_lash', why: 'landed' });
      const cs = session(M, clock, [e]);
      await cs.load();
      const v = viewer(M, cs);
      return [300, 800, 2000, 3300, 3700].map((ms) => v.at(at(S0 + ms)).floats.map((x) => x.text).filter((x) => /nterrupted/.test(x)).join());
    };
    const boss = await said(true), rat = await said(false);
    ok('SC-16', JSON.stringify(boss) === JSON.stringify(['', 'Interrupted', "Can't Be Interrupted", "Can't Be Interrupted", '']) && !/^Interrupted/.test(rat.join('')),
      "a boss's interrupts are said over it, an ordinary monster's are not: " + JSON.stringify([boss, rat]));
  }

  { // SC-16c: A HARD SHELL SHOWS (src/hunt-view/shells.js): the bubble stands on the monster from its Thick Skin to the break, on it alone,
    // and a shell whose end never arrives stops by its own length.
    const clock = { t: C0 }, e = envelope(7, S0);
    e.hunt_events.push({ id: 'k:sh1', type: 'status_on', atMs: S0 + 300, t: 103, u: 103, status: 'thick_skin', stacks: 1 }, { id: 'k:sh2', type: 'status_on', atMs: S0 + 300, t: 101, u: 1, status: 'bleed', stacks: 1 },
      { id: 'k:sh3', type: 'status_off', atMs: S0 + 1500, t: 103, status: 'thick_skin' });
    const cs = session(M, clock, [e]);
    await cs.load();
    const v = viewer(M, cs), bubbles = (ms) => { const f = v.at(at(S0 + ms)), foe = unitOf(f, 103); return f.fx.filter((x) => x.id === 'fx_arcane_barrier').map((x) => !!foe && x.x === foe.x && x.y === foe.y); };
    const got = [100, 600, 1400, 1600].map(bubbles);
    ok('SC-16', JSON.stringify(got) === '[[],[true],[true],[]]', 'the shell bubble stands on the hardened monster alone, from its start to its break: ' + JSON.stringify(got));
    const lone = new Map();
    M.SH.shellSeen(lone, { type: 'status_on', t: 5, status: 'thick_skin' }, 1000);
    const shows = (now) => M.SH.shellsAt(lone, [{ unit: 5, id: 'x', x: 1, y: 1 }], now, () => 1).length;
    ok('SC-16', shows(6900) === 1 && shows(7100) === 0 && M.SH.shellsAt(lone, [{ unit: 5, id: 'x', x: 1, y: 1, under: true }], 2000, () => 1).length === 0,
      'a shell with no end seen stops by its own length, and a corpse wears none');
  }

  { // SC-44 A BOSS KEEPS ITS FACE IN THE FIGHT AND NEVER HIDES A HERO (scene-pose.js sideOn, stand-aside.js A4): the Rat King fighting a hero up and to
    // his left, right or straight above stands side on to him, drawn far enough aside that the hero is in sight; a rat in the same place turns north-west on
    // its own tile; between two heroes the King keeps his tile
    const drawn = async (kind, x, y, mate) => {
      const body = envelope(7, S0), foe = { u: 109, side: 'monster', kind, x: 14, y: 10, hp: 900, hp_max: 900 }, two = mate || [4, 4];
      body.hunt.pose.units = body.hunt.pose.units.filter((q) => q.side !== 'monster').map((q) => (q.u === 1 ? Object.assign({}, q, { x, y }) : q.u === 2 ? Object.assign({}, q, { x: two[0], y: two[1] }) : q)).concat([foe]);
      body.hunt_track = [{ u: 1, x, y, atMs: S0 - 1000 }, { u: 2, x: two[0], y: two[1], atMs: S0 - 1000 }, { u: 109, x: 14, y: 10, atMs: S0 - 1000 }];
      body.hunt_events = [{ id: 'f:1', type: 'dmg', atMs: S0 + 1000, u: 109, t: 1, amount: 4, ability: 'basic', element: null }];
      const cs = session(M, { t: C0 }, [body]);
      await cs.load();
      const v = viewer(M, cs), seen = new Set();
      for (let s = S0 + 100; s < S0 + 2000; s += 50) { const d = unitOf(v.at(at(s)), 109); if (d) seen.add((d.diag || d.dir) + ' ' + Math.round(d.x * 10) / 10); }
      return Array.from(seen).join();
    };
    const got = [await drawn('rat_king', 13, 9), await drawn('rat_king', 15, 9), await drawn('rat_king', 14, 9), await drawn('rat_king', 13, 9, [15, 10]), await drawn('rat', 13, 9)];
    ok('SC-44', JSON.stringify(got) === '["w 14.6","e 13.4","w 15","w 14","nw 14"]', 'the Rat King must stand side on and clear of a hero up and left, up and right and straight above, on his tile between two, and a rat as before: ' + JSON.stringify(got));
  }

  { // SC-43: a shield's wards stand on every hero that holds one, for as long as it holds, never on the viewed hero alone
    const clock = { t: C0 }, cs = session(M, clock, [envelope(7, S0)]);
    await cs.load();
    let held = {};
    cs.live = { gainsSince: () => ({ playedAt: () => ({ heroes: held }) }) };
    const v = viewer(M, cs), rings = (ms, h) => { held = h; const f = v.at(at(S0 + ms)); return [1, 2].filter((u) => f.fx.some((x) => x.id === 'fx_arcane_barrier' && x.x === unitOf(f, u).x && x.y === unitOf(f, u).y)).join(); };
    const got = [rings(100, { 1: { shield: 0 }, 2: { shield: 40 } }), rings(700, { 1: { shield: 9 }, 2: { shield: 31 } }), rings(1300, { 1: { shield: 9 }, 2: { shield: 0 } })];
    ok('SC-43', JSON.stringify(got) === '["2","1,2","1"]', 'the wards are on the heroes who hold a shield now: ' + JSON.stringify(got));
    ok('SC-43', M.SH.shieldsOn([{ unit: 2, id: 'x', x: 1, y: 1, under: true }], () => 5, 0, () => 1).length === 0, 'a fallen hero wears none');
  }

  { // SC-30: COMBAT FEEDBACK (lane/hunt-atmosphere 12-06). The boss (103) targets the viewed tank (1), then the ranger (2): its aim
    // names the engine's hero; the engine's critical hit prints heavy, with its own spark over its element's and the server's number, and a bigger blow that was none prints plain; a landed blow throws chips
    const clock = { t: C0 };
    const e = envelope(7, S0);
    e.hunt_events.push({ id: 'k:t1', type: 'target', atMs: S0 + 50, u: 103, t: 1 }, { id: 'k:t2', type: 'target', atMs: S0 + 800, u: 103, t: 2 },
      { id: 'k:h1', type: 'dmg', atMs: S0 + 300, u: 1, t: 101, amount: 1, ability: 'basic', element: null },
      { id: 'k:h2', type: 'dmg', atMs: S0 + 600, u: 1, t: 101, amount: 40, ability: 'basic', element: 'frost', crit: true },
      { id: 'k:h3', type: 'dmg', atMs: S0 + 620, u: 1, t: 101, amount: 999, ability: 'basic', element: null });
    const cs = session(M, clock, [e]);
    await cs.load();
    const v = viewer(M, cs);
    const f = v.at(at(S0 + 650));
    const boss = unitOf(f, 103), tank = f.hero && f.hero.unit === 1 ? f.hero : unitOf(f, 1), ranger = unitOf(f, 2);
    ok('SC-30', boss && boss.aim && boss.aim.self === true && tank && boss.aim.x === tank.x && boss.aim.y === tank.y,
      'the boss aim must point at the tank the engine names, marked as you: ' + JSON.stringify(boss && boss.aim));
    ok('SC-30', !(unitOf(f, 101) || {}).aim, 'a fallen monster aims at no one');
    const g = v.at(at(S0 + 900)), boss2 = unitOf(g, 103), ranger2 = unitOf(g, 2);
    ok('SC-30', boss2 && boss2.aim && boss2.aim.self === false && ranger2 && boss2.aim.x === ranger2.x && boss2.aim.y === ranger2.y,
      'when the engine turns the boss on the ranger, its aim follows, marked as another hero: ' + JSON.stringify(boss2 && boss2.aim));
    ok('SC-30', !(f.hero && f.hero.aim) && !(ranger && ranger.aim), 'a hero carries no aim');
    const nums = f.floats.filter((x) => (x.unit === 101 || x.unit === 102) && x.kind === 'hit');
    ok('SC-30', nums.some((x) => x.text === '40' && x.heavy) && nums.some((x) => x.text === '999' && !x.heavy) && nums.some((x) => x.text === '1' && !x.heavy), 'a critical hit must print heavy and every other hit plain: ' + JSON.stringify(nums));
    ok('SC-30', f.fx.some((x) => x.fx === M.X.HIT_FX.crit) || f.fx.some((x) => x.id === M.X.HIT_FX.crit), 'a frost critical hit must draw the crit spark over the frost one: ' + JSON.stringify(f.fx.map((x) => x.fx || x.id)));
    const chips = f.fx.filter((x) => x.chip);
    ok('SC-30', chips.some((x) => x.chip.tone === M.X.IMPACT_CHIPS.element.frost), 'a frost blow must throw frost chips: ' + JSON.stringify(chips));
    const list = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 650), roofAlpha: {} }, f), { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 }, M.tables, 32);
    ok('SC-30', list.aims.length === 1 && list.aims[0].self && list.chips.length >= M.X.IMPACT_CHIPS.n,
      'the canvas list must hold the boss aim (yours) and the chips: ' + JSON.stringify({ aims: list.aims, chips: list.chips.length }));
  }

  { // SC-30 (art): a thrown shot turns by the way its art points, a round one never turns; a death bursts by kind, else family
    const sp = M.CJ.spin('fx_thrown_spear', 0), rock = M.CJ.spin('fx_thrown_rock', 1.2), bolt = M.CJ.spin('fx_crossbow_bolt_projectile', 0.5);
    ok('SC-30', Math.abs(sp - Math.PI / 4) < 1e-9 && rock === 0 && bolt === 0.5, 'a spear drawn up-right flies east turned by its heading, a rock upright: ' + JSON.stringify([sp, rock, bolt]));
    ok('SC-30', M.CJ.deathFx(M.MON.MONSTERS.slime, 'slime') === 'fx_death_slime' && M.CJ.deathFx(M.MON.MONSTERS.skeleton, 'skeleton') === 'fx_death_wisp'
      && M.CJ.deathFx(M.MON.MONSTERS.rat, 'rat') === 'fx_death_vermin' && M.CJ.deathFx(M.MON.MONSTERS.yard_dummy, 'yard_dummy') === null, 'a death bursts by its kind, else its family, else the poof');
    for (const id of Object.keys(M.X.PROJECTILE.heading)) ok('SC-30', M.X.effectIds().includes(id), 'a turned shot ' + id + ' must be one the table plays');
  }

  { // SC-31: A GROUND'S AIR (src/data/world/hunt-atmos.js, src/world/core/hunt-atmos.js): drawn from its row and its map's own lights, display only
    const A = M.AT, D = M.ATD;
    const sewer = M.MC.compileMap(M.MAPS.WORLD_MAPS.find((m) => m.id === 'millrace_sewer'), M.tables);
    const view = { ox: 0, oy: 0, w: sewer.w * 32, h: sewer.h * 32 };
    const a = A.atmosOf(sewer, 32);
    ok('SC-31', a.drips.length > 0 && a.drips.every((d) => sewer.mask[(d.y / 32) * sewer.w + (d.x / 32 | 0)] === 0 && sewer.mask[(d.y / 32 - 1) * sewer.w + (d.x / 32 | 0)] === 1),
      'a drip must fall only from a wall onto the open floor at its foot');
    ok('SC-31', a.still.length > 0 && a.still.every((s) => sewer.ground[(s.y / 32 | 0) * sewer.w + (s.x / 32)] === 'sewage'), 'the shimmer must lie on the sewage only');
    const lit = (x, y) => sewer.lights.some((l) => (x - l.x * 32) ** 2 + ((y - l.y * 32) * 1.15) ** 2 <= (l.radius * 32 * 0.7) ** 2);
    ok('SC-31', a.motes.length > 0 && a.motes.every((m) => lit(m.x, m.y)), 'the Sewer\'s dust must hang only in its torchlight');
    const d0 = A.atmosDraws(sewer, 0, view, 32), d1 = A.atmosDraws(sewer, D.ATMOS_BEAT_MS, view, 32), dh = A.atmosDraws(sewer, D.ATMOS_BEAT_MS / 2, view, 32);
    ok('SC-31', JSON.stringify(d0) !== JSON.stringify(d1) && JSON.stringify(d0) === JSON.stringify(dh), 'the air moves on the beat and only on it');
    const all = d0.floor.concat(d0.air, d0.glow);
    ok('SC-31', all.every((r) => Number.isInteger(r.x) && Number.isInteger(r.y) && Number.isInteger(r.w) && Number.isInteger(r.h) && Number.isInteger(r.n) && r.n >= 1 && r.n <= 16 && /^atmos-/.test(r.tone)),
      'every piece must be whole art px in an atmos tone at a dither density');
    const still = A.atmosDraws(sewer, 0, view, 32, { still: true });
    ok('SC-31', still.air.length === 0 && still.glow.length === 0 && still.floor.length === 0, 'Idle animations off draws no air');
    ok('SC-31', A.atmosOf(M.MC.compileMap(M.MAPS.WORLD_MAPS.find((m) => m.id === 'town_common'), M.tables), 32) === null, 'a map with no row has no air');
    const list = M.K.composeFrame(sewer, M.book, { t: 0, roofAlpha: {}, hero: null }, view, M.tables, 32);
    ok('SC-31', list.atmos && list.atmos.floor.length === d0.floor.length, 'the hunt\'s draw list must carry its air');
  }

  /* a row's map: a ground's own, or one of its looks ('<map>:<look>') */
  const rowNamed = (id, maps = M.MAPS.WORLD_MAPS) => { const row = maps.find((m) => m.id === id.split(':')[0]); return row && id.includes(':') ? M.GL.lookRows(row)[id] : row; };

  { // SC-44: THE WIND (src/data/world/hunt-wind.js, src/world/core/wind.js), over every ground that has a row
    const css = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
    for (const [id, row] of Object.entries(M.WID.HUNT_WIND)) {
      const src = rowNamed(id, [...M.MAPS.WORLD_MAPS, ...M.MAPS.STAGED_MAPS]);   // a ground painted before it opens has its wind waiting for it
      ok('SC-44', !!src && src.kind === 'hunt', id + ' must be a hunting ground');
      const map = M.MC.compileMap(src, M.tables), view = { ox: 0, oy: 0, w: map.w * 32, h: map.h * 32 };
      const at = (t, o) => M.WI.windDraws(map, t, view, 32, { floor: [], air: [], glow: [] }, o), all = (d) => d.floor.concat(d.air, d.glow);
      const brook = (x, y) => map.ground[y * map.w + x] === 'brook', beat = M.WID.WIND_BEAT_MS;
      const water = all(at(9000, { bits: 'off' }));
      ok('SC-44', (row.stream ? water.length > 0 : !water.length) && water.every((r) => brook(Math.floor(r.x / 32), Math.floor(r.y / 32)) && brook(Math.floor((r.x + r.w - 1) / 32), Math.floor((r.y + r.h - 1) / 32))),
        id + ': with Particles off only ripples are left, each on the open brook');
      const some = all(at(9000)), less = all(at(9000, { bits: 'less' }));
      ok('SC-44', some.length > less.length && less.length > water.length, id + ': Fewer particles draws fewer');
      ok('SC-44', some.every((r) => [r.x, r.y, r.w, r.h, r.n].every(Number.isInteger) && r.w > 0 && r.h > 0 && css.includes('--world-' + r.tone + ':')), id + ': every piece is whole art px in a tone of tokens.css');
      ok('SC-44', JSON.stringify(at(9000)) === JSON.stringify(at(9000 + beat / 2)) && JSON.stringify(at(9000)) !== JSON.stringify(at(9000 + beat)), id + ': the wind moves on its beat and only on it');
      const [dx, dy, dw, dh] = row.dust[0].box, foot = { x: Math.floor(dx + dw / 2), y: Math.floor(dy + dh / 2), dir: 'e' }, n = (u) => all(at(9000, { units: u })).length - some.length;
      ok('SC-44', n([{ ...foot, anim: 'walk' }]) > 0 && n([{ ...foot, anim: 'idle' }]) === 0 && n([{ x: 0, y: 0, dir: 'e', anim: 'walk' }]) === 0, id + ': dust rises from walking feet in a dirt yard and nowhere else');
    }
    /* a gust goes by: over a round of it each stretch of Wickstead's wheat bends, then stands still */
    const farm = M.MC.compileMap(M.MAPS.WORLD_MAPS.find((m) => m.id === 'wickstead'), M.tables), [wx, wy, ww, wh] = M.WID.HUNT_WIND.wickstead.gust.beds[0].box;
    const ears = Array.from({ length: 80 }, (_, k) => M.WI.windDraws(farm, k * 125, { ox: wx * 32, oy: wy * 32, w: ww * 32, h: wh * 16 }, 32, { floor: [], air: [], glow: [] }).floor.filter((r) => r.tone === 'atmos-ear').length);
    ok('SC-44', Math.max(...ears) > 20 && Math.min(...ears) === 0, 'the wheat must bend and stand up again: ' + Math.min(...ears) + ' to ' + Math.max(...ears) + ' ears');
  }

  { // SC-45: WHAT NEVER QUITE STANDS STILL (src/data/world/hunt-stir.js, src/world/core/stir.js), over every ground that has a row
    const css = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8'), beat = M.WID.WIND_BEAT_MS, SQUARE = 512, all = (d) => d.floor.concat(d.air, d.glow);
    for (const [id, row] of Object.entries(M.STD.HUNT_STIR)) {
      const src = rowNamed(id);
      ok('SC-45', !!src && src.kind === 'hunt', id + ' must be an open hunting ground');
      const map = M.MC.compileMap(src, M.tables), view = { ox: 0, oy: 0, w: map.w * 32, h: map.h * 32 }, at = (t, o) => M.ST.stirDraws(map, t, view, 32, { floor: [], air: [], glow: [] }, o);
      for (const q of [...(row.rise || []), ...(row.wink || [])]) ok('SC-45', !!q.at || map.objects.some((o) => o.id === q.of), id + ': nothing called ' + q.of + ' stands there');
      const some = all(at(9000)), off = all(at(9000, { bits: 'off' })), less = all(at(9000, { bits: 'less' })), wet = row.swell || row.foam || row.flow || row.bubble;
      ok('SC-45', some.length > 0 && some.every((r) => [r.x, r.y, r.w, r.h, r.n].every(Number.isInteger) && r.w > 0 && r.h > 0 && css.includes('--world-' + r.tone + ':')), id + ': every piece is whole art px in a tone of tokens.css');
      ok('SC-45', wet ? off.length > 0 && off.length <= less.length && less.length <= some.length : !off.length && less.length < some.length, id + ': Particles off leaves the water alone, Fewer draws fewer: ' + [off.length, less.length, some.length]);
      ok('SC-45', JSON.stringify(at(9000)) === JSON.stringify(at(9000 + beat / 2)) && [1, 2, 3, 4, 5, 6].some((k) => JSON.stringify(at(9000)) !== JSON.stringify(at(9000 + k * beat))), id + ': it moves on its beat and only on it');
      /* the water: moved inside one square of the canvas, on open water that nothing lies on */
      const on = (row.swell || {}).on, lies = new Set(map.objects.flatMap((o) => Array.from({ length: (o.fw || 1) * (o.fh || 1) }, (_, k) => (o.x + (k % (o.fw || 1))) + ',' + (o.y + Math.floor(k / (o.fw || 1))))));
      for (const t of [9000, 9000 + 3 * beat, 9000 + 6 * beat]) for (const r of all(at(t, { bits: 'off' })).filter((q) => q.take)) {
        const [x0, x1] = [Math.min(r.x, r.x - r.take), Math.max(r.x, r.x - r.take) + r.w - 1], one = (a, b) => Math.floor(a / SQUARE) === Math.floor(b / SQUARE);
        ok('SC-45', one(r.x - r.take, r.x - r.take + r.w - 1) && one(r.y, r.y + r.h - 1), id + ': a strip is taken from inside one square of the ground: ' + JSON.stringify(r));
        if (on && !row.swell.boxes) for (let x = Math.floor(x0 / 32); x <= Math.floor(x1 / 32); x++) { const y = Math.floor(r.y / 32); ok('SC-45', map.ground[y * map.w + x] === on && !lies.has(x + ',' + y), id + ': painted water moves on open water, off what lies on it: ' + [x, y]); }
      }
      /* steam and smoke keep off a body standing right over them */
      const puffs = (row.rise || []).filter((q) => q.kind !== 'spark' && q.of), stand = puffs.flatMap((q) => map.objects.filter((o) => o.id === q.of).map((o) => ({ x: o.x + ((o.fw || 1) - 1) / 2, y: o.y - 0.4 })));
      const crossing = (units) => { let n = 0; for (let k = 0; k < 12; k++) n += at(9000 + k * 500, { units }).air.filter((r) => stand.some((u) => r.x < (u.x + 0.5) * 32 + 12 && r.x + r.w > (u.x + 0.5) * 32 - 12 && r.y < (u.y + 1) * 32 && r.y + r.h > (u.y + 1) * 32 - 44)).length; return n; };
      if (stand.length) ok('SC-45', crossing([]) > 0 && crossing(stand) === 0, id + ': steam rises where nobody stands and never over a body: ' + [crossing([]), crossing(stand)]);
    }
  }

  { // SC-46: A GROUND'S OTHER LOOKS (src/data/world/ground-looks.js)
    const { GROUND_LOOKS, LOOK_BOX, LOOK_MS, lookOf, lookRows } = M.GL, NOW = Date.UTC(2026, 11, 27), times = Array.from({ length: 4000 }, (_, k) => NOW + k * LOOK_MS);
    const rows = { 'hunt-stir': M.STD.HUNT_STIR, 'hunt-wind': M.WID.HUNT_WIND, 'hunt-light': M.HL.HUNT_LIGHT, 'pool-light': M.PL.LIT_SPOTS };
    for (const [file, r] of Object.entries(rows)) for (const key of Object.keys(r).filter((k) => k.includes(':'))) ok('SC-46', !!rowNamed(key), file + '.js has a row for ' + key + ', which is no look of any ground');
    for (const [id, looks] of Object.entries(GROUND_LOOKS)) {
      const src = M.MAPS.WORLD_MAPS.find((m) => m.id === id), base = M.MC.compileMap(src, M.tables), all = lookRows(src), seen = {};
      for (const at of times) { const got = lookOf(id, at); seen[got] = (seen[got] || 0) + 1; }
      ok('SC-46', times.every((at) => lookOf(id, at) === lookOf(id, at + LOOK_MS - 1)) && lookOf(id, null) === id && lookOf('mill_cellar', NOW) === 'mill_cellar', id + ': every party finds the same look for the whole stretch, and a ground with no looks has none');
      ok('SC-46', seen[id] >= times.length * 0.6, id + ': most of the time it must show the ground as it is: ' + JSON.stringify(seen));
      const cells = (map) => new Map(M.K.groundOf(map, M.book, M.tables, 32).tiles.map((q) => [q.x / 32 + ',' + q.y / 32, q.set + ' ' + q.sx + ',' + q.sy])), plain = cells(base), [bx, by, bw, bh] = LOOK_BOX[id];
      for (const l of looks) {
        const key = id + ':' + l.id, map = M.MC.compileMap(all[key], M.tables), own = cells(map), n = (seen[key] || 0) / times.length * 100, t = l.paint && M.book.terrains[l.paint];
        ok('SC-46', Math.abs(n - l.of) < 2.5, key + ': ' + l.of + ' stretches in a hundred must have it, ' + n.toFixed(1) + ' do');
        ok('SC-46', map.id === id && map.maskHash === base.maskHash && JSON.stringify([map.path, map.spawns, map.start, map.objects]) === JSON.stringify([base.path, base.spawns, base.start, base.objects]), key + ': a look changes no tile a hero walks and nothing that stands there');
        ok('SC-46', !l.paint || (!!t && t.cycle[0] === bw && t.cycle[1] === bh), key + ': its paint must be a terrain ' + bw + ' by ' + bh + ' tiles');
        const changed = [...own].filter(([at, q]) => plain.get(at) !== q).map(([at]) => at.split(',').map(Number)), inBox = changed.filter(([x, y]) => x >= bx && y >= by && x < bx + bw && y < by + bh);
        ok('SC-46', own.size === plain.size && changed.length === inBox.length && (l.paint ? inBox.length > bw * bh * 0.2 : !inBox.length), key + ': its paint covers its own part of the ground and nothing else: ' + changed.length + ' tiles changed, ' + inBox.length + ' of them its own');
        ok('SC-46', !!(l.paint || M.HL.HUNT_LIGHT[key]) && !!M.STD.HUNT_STIR[key], key + ': it must look unlike an ordinary day, and move as it should');
      }
    }
    const boot = readFileSync(join(M.base, 'src/world/world-boot.js'), 'utf8'), door = readFileSync(join(M.base, 'src/world/hunt-maps.js'), 'utf8');
    ok('SC-46', /map: lookOf\(sc\.map, at \|\| Date\.now\(\)\)/.test(boot) && /rows: Object\.assign\(\{\}, \.\.\.DRAWN_MAPS\.map\(\(m\) => lookRows\(m\)\)\), of: lookOf/.test(door), 'the World must ask for the look of the ground it shows, on the server\'s clock');
    const { ROW_OF, openHunts, lookOf: hereNow } = M.HD, times2 = times.slice(0, 200), odd = times2.find((at) => lookOf('wickstead', at) !== 'wickstead'), even = times2.find((at) => lookOf('wickstead', at) === 'wickstead');
    openHunts([], {}, null, { rows: lookRows(M.MAPS.WORLD_MAPS.find((m) => m.id === 'wickstead')), of: lookOf });
    const first = hereNow('wickstead', odd), later = hereNow('wickstead', even); hereNow('town_common', even);
    ok('SC-46', first !== 'wickstead' && !!ROW_OF[first] && later === first && hereNow('wickstead', even) === 'wickstead', 'a ground must keep the look it opened with while it is on screen, and look again the next time: ' + [first, later]);
  }

  { // SC-47: NO FIGHT STANDS IN A STILL PICTURE: the ground's own movement (wind, stir, air) seen from every pack, 1440 by 810 at two px a px, the windows of a hunt left out
    const { HUNT_GROUNDS } = M.GR, W = 360, H = 202.5, hold = (v, half, tiles) => Math.min(tiles * 32 - half, Math.max(half, v)), still = [];
    for (const src of M.MAPS.WORLD_MAPS.filter((m) => m.kind === 'hunt' && HUNT_GROUNDS[m.id])) {
      const map = M.MC.compileMap(src, M.tables);
      for (const [n, p] of Object.values(HUNT_GROUNDS[src.id].pockets).entries()) {
        const [px, py] = p.pull || [p.spawns[0].x, p.spawns[0].y], cx = hold((px + 0.5) * 32, W, map.w), cy = hold((py + 0.5) * 32, H, map.h), view = { ox: cx - W, oy: cy - H, w: 2 * W, h: 2 * H }, moved = new Set();
        for (let k = 0; k < 16; k++) {
          const t = 30000 + k * 375, d = M.AT.atmosDraws(map, t, view, 32, {});
          M.ST.stirDraws(map, t, view, 32, M.WI.windDraws(map, t, view, 32, d, {}), {});
          for (const r of d.floor.concat(d.air, d.glow)) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
            const u = x - cx, v = y - cy;   // off the party's frames, the analyzer and the bars below
            if (Math.abs(u) < W && v > -H && v < 127 && !(u < -195 && v < 27) && !(u > 215 && v < -88)) moved.add(y * 8192 + x);
          }
        }
        /* a flame or a wheel that turns by itself, or a light that flickers, is movement too */
        const open = (x, y) => { const u = (x + 0.5) * 32 - cx, v = (y + 0.5) * 32 - cy; return Math.abs(u) < W && v > -H && v < 127 && !(u < -195 && v < 27) && !(u > 215 && v < -88); };
        const turns = map.lights.some((l) => open(l.x - 0.5, l.y - 0.5)) || map.objects.some((o) => open(o.x, o.y) && (!!M.PL.LIT_PROPS[o.id] || !!M.TER.LIGHTS[o.id]) || open(o.x, o.y) && Object.values((M.book.sprite(o.id) || {}).anims || {}).some((a) => a.fps > 0));
        if (moved.size < 250 && !turns) still.push(src.id + ' ' + n + ' at ' + [px, py] + ': ' + moved.size);
      }
    }
    ok('SC-47', still.length === 0, 'fights where nothing moves round the party (art px in six seconds, 250 at least): ' + still.join('; '));
  }

  { // SC-17: the Effects sliders, set in Settings, put with the residue, back on a reload, drawn by owner
    const clock = { t: C0 };
    const e = envelope(7, S0);
    /* the rat bites the tank (a monster's effect) as the tank's Power Strike plays (the viewed hero's), and the ranger shoots (another hero's) */
    e.hunt_events.push({ id: 'k:m1', type: 'dmg', atMs: S0 + 150, u: 101, t: 1, amount: 3, ability: 'basic', element: null },
      { id: 'k:s1', type: 'spell', atMs: S0 + 100, u: 103, t: 1, spell: 'venom_spray', shape: 'ring', x: 15, y: 7, dx: 0, dy: 0, r: 1, len: 0, ms: 1600 },
      { id: 'k:l1', type: 'level', atMs: S0 + 100, u: 1, level: 25 });
    const puts = [];
    const server = { rpc: async (fn, args) => { if (fn === 'hr_put_client_states') { puts.push(...Object.values(args.p_puts)); return { ok: true, body: { ok: true } }; } return { ok: true, body: clone(e) }; }, accrue: async () => ({ ok: false }) };
    const make = () => new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server, setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
    const before = make();
    await before.load();
    const row = (id) => M.SD.SETTINGS.find((r) => r.id === id);
    const sctx = { character: before, peers: () => [before], hud: { layoutOf: () => null, setVisible: () => true } };
    for (const [id, val] of [['fx.self', 40], ['fx.monster', 0], ['fx.marks', 10]]) M.SM.write(sctx, row(id), val);
    await before.flushResidue();
    ok('SC-17', puts.length === 1 && puts[0].fxSelf && puts[0].fxSelf.v === 40 && puts[0].fxMonster.v === 0 && puts[0].fxMarks.v === 50,
      'the sliders must be put with the residue, the Danger marks held at half: ' + JSON.stringify(puts));
    e.client_state = Object.assign({}, puts[0]);   // the server keeps what was put: the reload's envelope carries it
    const cs = make();
    await cs.load();
    const v = viewer(M, cs);
    const now = at(S0 + 174);
    const f = v.at(now);
    const strike = f.fx.find((x) => x.id === 'fx_power_strike');
    const bolt = f.fx.find((x) => x.id === 'fx_crossbow_bolt_impact' || x.id === 'fx_crossbow_bolt_projectile');
    const levelFx = f.fx.find((x) => x.id === 'fx_level_up');
    ok('SC-17', strike && strike.alpha === 0.4, 'the viewed hero\'s effect must draw at its slider after a reload, got ' + JSON.stringify(strike));
    ok('SC-17', !f.fx.some((x) => x.id === 'fx_melee_slash'), 'a monster\'s effect at 0 must not draw: ' + JSON.stringify(f.fx.map((x) => [x.id, x.alpha])));
    ok('SC-17', levelFx && levelFx.alpha === 1, 'a reward is never dimmed: ' + JSON.stringify(levelFx));
    const list = M.K.composeFrame(M.map, M.book, Object.assign({ t: now, roofAlpha: {} }, f), { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 }, M.tables, 32);
    const painted = list.fx.find((x) => x.id === 'fx_power_strike');
    ok('SC-17', painted && painted.alpha === 0.4 && list.marks.length === 1 && f.marks[0].alpha === 0.5,
      'the canvas list must carry the opacity and the mark its half-floor slider: ' + JSON.stringify([painted && painted.alpha, f.marks]));
    const plain = session(M, { t: C0 }, [envelope(7, S0)]);
    await plain.load();
    const pf = viewer(M, plain).at(now).fx.find((x) => x.id === 'fx_power_strike');
    ok('SC-17', pf && pf.alpha === 1 && (!bolt || bolt.alpha === 1), 'with no pick every effect draws whole: ' + JSON.stringify([pf, bolt]));
  }

  { // SC-19: Monster names, off by default, turned on in Settings, back on a reload, over the living only
    const clock = { t: C0 };
    const e = envelope(7, S0);
    const puts = [];
    const server = { rpc: async (fn, args) => { if (fn === 'hr_put_client_states') { puts.push(...Object.values(args.p_puts)); return { ok: true, body: { ok: true } }; } return { ok: true, body: clone(e) }; }, accrue: async () => ({ ok: false }) };
    const make = () => new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server, setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
    const row = M.SD.SETTINGS.find((r) => r.id === 'ui.monsterNames');
    const view = { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 };
    const named = (f, t) => M.K.composeFrame(M.map, M.book, Object.assign({ t, roofAlpha: {} }, f), view, M.tables, 32).plates;
    const alive = at(S0 - 200), gone = at(S0 + 300 + 600);   // the rat standing, then 600 ms after its death
    const before = make();
    await before.load();
    const off = named(viewer(M, before).at(alive), alive);
    ok('SC-19', row && row.default === false && row.category === 'interface' && !off.some((p) => p.text === 'Giant Rat') && off.some((p) => p.text === 'Hive Queen' && p.kind === 'foe'),
      'off by default: no regular monster is named and the boss still is: ' + JSON.stringify(off.map((p) => [p.text, p.kind])));
    M.SM.write({ character: before, peers: () => [before], hud: { layoutOf: () => null, setVisible: () => true } }, row, true);
    await before.flushResidue();
    ok('SC-19', puts.length === 1 && puts[0].monsterNames && puts[0].monsterNames.on === true, 'the switch must be put with the residue: ' + JSON.stringify(puts));
    e.client_state = Object.assign({}, puts[0]);   // the server keeps what was put: the reload's envelope carries it
    const cs = make();
    await cs.load();
    const v = viewer(M, cs);
    const on = named(v.at(alive), alive);
    const rat = on.find((p) => p.text === 'Giant Rat');
    ok('SC-19', rat && rat.kind === 'ambient' && rat.yields === true && on.some((p) => p.text === 'Hive Queen' && p.kind === 'foe' && !p.yields)
      && on.filter((p) => p.kind === 'self' || p.kind === 'peer').length === 2,
      'on after a reload: the living rat wears its name, the boss its own, the heroes theirs: ' + JSON.stringify(on.map((p) => [p.text, p.kind, p.yields])));
    const sctx = { character: cs, peers: () => [cs], hud: { layoutOf: () => null, setVisible: () => true } };
    M.SM.write(sctx, row, false);
    const back = named(v.at(alive + 16), alive + 16);
    ok('SC-19', !back.some((p) => p.text === 'Giant Rat') && back.some((p) => p.text === 'Hive Queen'), 'off again: no name from the next frame: ' + JSON.stringify(back.map((p) => p.text)));
    M.SM.write(sctx, row, true);
    const dead = named(v.at(gone), gone);
    ok('SC-19', !dead.some((p) => p.text === 'Giant Rat') && dead.some((p) => p.text === 'Hive Queen'), 'a dead monster\'s name hides: ' + JSON.stringify(dead.map((p) => p.text)));
  }
  { // SC-20: a member who left
    const THEM = '99999999-8888-4777-8666-555555555555', colors = { head: 1, body: 2, legs: 3, feet: 4 };
    const first = envelope(7, S0);
    first.party.members[1].outfit = { id: 'witch', colors: {} };
    first.party_people = [{ seat: 1, user: THEM, slot: 2, name: 'Mira', colors }];
    const seatNow = { 'its seat is its own still': (e) => { e.party.members[1].unit = null; },
      'its seat is another hero\'s': (e) => { Object.assign(e.party.members[1], { unit: null, name: 'Newcomer', outfit: { id: 'ranger', colors: {} } }); e.party_people = [{ seat: 1, user: THEM, slot: 3, name: 'Newcomer' }]; },
      'it left the party': (e) => { e.party.members.splice(1, 1); e.party_people = []; } };
    for (const [how, change] of Object.entries(seatNow)) {
      const next = clone(first);
      next.version = 8; next.hunt_server_now_ms = S0 + 500; next.hunt_track = []; next.hunt_events = [];
      next.hunt.pose = { at_ms: S0 + 2200, units: next.hunt.pose.units.filter((p) => p.u !== 2) };
      change(next);
      const clock = { t: C0 };
      const cs = session(M, clock, [first, next]);
      await cs.load();
      const v = viewer(M, cs);
      const was = v.at(at(S0 + 100)).units.find((d) => d.unit === 2);
      clock.t = C0 + 500;
      await cs.load();
      const now = v.at(at(S0 + 900)).units.find((d) => d.unit === 2);
      const drawn = (d) => d && JSON.stringify([d.id, d.plate && d.plate.text, d.dye]);
      ok('SC-20', was && was.id === 'outfit_witch' && was.plate.text === 'Mira' && was.dye === '1.2.3.4', 'CONTROL: the ranger must be drawn as Mira the witch, got ' + drawn(was));
      ok('SC-20', drawn(now) === drawn(was), how + ': before the screen reaches its leave it must be drawn as it was, got ' + drawn(now) + ' after ' + drawn(was));
      const gone = v.at(at(S0 + 2300));
      ok('SC-20', !gone.units.some((d) => d.unit === 2) && gone.hero && gone.hero.unit === 1, how + ': past the snapshot that dropped it, it must not be drawn (and the hero on screen must): ' + JSON.stringify(gone.units.map((d) => [d.unit, d.plate && d.plate.text])));
      ok('SC-20', !cs.timeline.units().includes(2), how + ': the timeline must drop a hero who left');
    }
    /* the prediction alone runs it on (a pushed frame dropped it): its name stands until the screen is there, then it goes; a newcomer it alone knows is drawn, unnamed and never "Hero" */
    const next = clone(first);
    next.version = 8; next.hunt_server_now_ms = S0 + 500; next.hunt_track = [{ u: 9, x: 9, y: 9, atMs: S0 + 200 }]; next.hunt_events = [];
    next.hunt_units = { 9: ['ranger', 100, 100] }; next.hunt_from_ms = S0 + 200;
    next.hunt.pose = { at_ms: S0 + 2200, units: next.hunt.pose.units.filter((p) => p.u !== 2) };
    next.party.members.splice(1, 1);
    const clock = { t: C0 };
    const cs = session(M, clock, [first, next]);
    await cs.load();
    let live = [];
    const scene = M.S.createHuntScene({ timeline: cs.timeline, book: M.book, read: () => M.S.readHunt({ slot: cs.slot, uid: cs.uid, record: cs.record, read: (k) => cs.read(k), live: { heroUnits: () => live } }) });
    scene.frame(at(S0 + 100));
    clock.t = C0 + 500;
    await cs.load();
    live = [{ unit: 2, seat: 1, role: 'ranger', self: false }, { unit: 9, seat: 3, role: 'ranger', self: false }];
    const mid = scene.frame(at(S0 + 900)).units, late = scene.frame(at(S0 + 2300)).units;
    const text = (list, u) => { const d = list.find((x) => x.unit === u); return d ? (d.plate ? d.plate.text : '') : null; };
    ok('SC-20', text(mid, 2) === 'Mira', 'a member the prediction alone still runs is drawn under its name, got ' + text(mid, 2));
    ok('SC-20', text(late, 2) === null, 'a member the prediction alone still runs goes when the screen reaches the server\'s word');
    ok('SC-20', text(late, 9) === '', 'a hero the live view knows first is drawn with no made-up name, got ' + text(late, 9));
  }
  /* SC-39 (the approved HUD, owner 2026-12-21: loot falls out of the bodies; in play nothing ever fell, since a kill never says what it dropped):
     under ?ui=iron what a save adds to the hero's loot falls from the next creature to die that carries it, hops, lies and lifts away, the
     player's pick deciding which; elsewhere the sparkle and the names, as before */
  {
    const play = (falls, pick, found = { bones: 1 }, seals = null) => {
      const clock = { t: C0 }, first = envelope(1, S0), an = first.hunt_analyzer;
      an.hero.loot = { bones: 1 }; an.party = { ...an.hero, ...an.party, loot: { bones: 4 } };
      const cs = session(M, clock, [first]);
      return cs.load().then(() => {
        if (pick) cs.setResidue('groundLoot', pick);
        let loot = null, wax = null;
        const scene = M.S.createHuntScene({ timeline: cs.timeline, book: M.book, falls: () => falls, read: () => ({ ...M.S.readHunt(cs), ...(loot ? { loot } : {}), ...(wax ? { seals: wax } : {}) }) });
        cs.timeline.subscribe((ev) => scene.onEvent(ev, cs.now()));
        const to = (s) => { clock.t = at(s); cs.timeline.advance(clock.t); return scene.frame(clock.t); };
        to(S0 + 40);
        if (found) loot = { bones: 4 + (found.bones || 0), ...Object.fromEntries(Object.entries(found).filter(([k]) => k !== 'bones')) };   // a save lands
        wax = seals;
        to(S0 + 80);
        return to;
      });
    };
    const drops = (f) => f.fx.filter((e) => e.drop && e.drop !== 'coins'), coins = (f) => f.fx.filter((e) => e.drop === 'coins').length, sparkle = (f) => f.fx.some((e) => e.id === 'fx_loot_sparkle');
    const iron = await play(true), top = iron(S0 + 575), lying = drops(iron(S0 + 1300))[0], rising = drops(iron(S0 + 3250))[0], gone = drops(iron(S0 + 3600));
    ok('SC-39', drops(top).map((d) => d.drop).join() === 'bones' && drops(top)[0].up > 30, 'the rat\'s bones are not in the air at the top of its hop: ' + JSON.stringify(drops(top)));
    ok('SC-39', !sparkle(top) && !top.floats.some((f) => f.kind === 'loot'), 'the falling item still has the sparkle or its name over it');
    ok('SC-39', !!lying && lying.up === 0 && lying.alpha === 1, 'the item does not lie on the ground: ' + JSON.stringify(lying));
    ok('SC-39', !!rising && rising.up > 0 && rising.alpha < 1 && gone.length === 0, 'the item never lifts away: ' + JSON.stringify([rising, gone]));
    const list = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 575), roofAlpha: {} }, top), { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 }, M.tables, 32);
    ok('SC-39', list.drops.map((d) => d.item).join() === 'coins,bones', 'the canvas is not given the item: ' + JSON.stringify(list.drops));
    ok('SC-39', drops((await play(true, 'none'))(S0 + 575)).length === 0, 'Hidden still drops loot');
    const old = (await play(false))(S0 + 400);
    ok('SC-39', sparkle(old) && drops(old).length === 0, 'the look players have today lost its sparkle, or items fall in it');
    ok('SC-39', drops((await play(true, null, null))(S0 + 575)).length === 0, 'loot found before the hunt was on screen falls again');
    ok('SC-39', drops((await play(true, null, { crow_quill: 1 }))(S0 + 575)).length === 0, 'a rat drops a crow\'s quill');
    /* a heap of coins from every body that pays: a party of four finds about two items in ten kills, so most bodies had nothing fall */
    ok('SC-39', coins(top) === 1 && coins((await play(true, null, null))(S0 + 575)) === 1 && (await play(true, 'value'))(S0 + 575).fx.some((e) => e.drop === 'coins') && !(await play(true, 'rare'))(S0 + 575).fx.some((e) => e.drop === 'coins'), 'no coins fall from a rat or under Valuables, or they fall under Rare Only');
    const purse = M.LF.createLootFall(), pays = () => purse.coins('rat').length;
    purse.see(1, {}, 0, true, 0); const early = pays();
    purse.take('rat', 1); purse.see(1, {}, 2, true, 5); const paid = pays();
    purse.see(1, { bones: 1 }, 3, true, 5); const idle = pays();
    purse.take('rat', 4); purse.see(1, {}, 5, true, 5);
    ok('SC-39', early === 1 && paid === 1 && idle === 1 && pays() === 0 && purse.coins('sewer_door').length === 0, 'coins fall from kills the server paid nothing for: ' + [early, paid, idle, pays()]);
    /* ...and none at all on a climb, whose mode pays no coin (town review 2026-12-23 T98: gold heaps by every body in the Catacombs) */
    const climb = M.LF.createLootFall(); climb.see(1, {}, 0, true, 0, false); const dry = climb.coins('rat').length; climb.see(2, {}, 1, true, 0, true);
    const reads = (hunt) => M.S.readHunt({ read: (s) => (s === 'hunt' ? { hunt_id: hunt, session_id: 's1', hero: { unit: 1 } } : null) }).pays;
    ok('SC-39', dry === 0 && climb.coins('rat').length === 1 && reads('the_burning_tower') === false && reads('unmarked_flooded_wing') === false && reads('mill_cellar') === true, 'coins fall on a climb, or not after it: ' + [dry, climb.coins('rat').length, reads('the_burning_tower'), reads('mill_cellar')]);
    const wait = M.LF.createLootFall();
    wait.see(1, {}, 0, true); wait.see(1, { crow_quill: 1 }, 100, true);
    ok('SC-39', wait.take('rat', 200).length === 0 && wait.take('carrion_crow', 300).join() === 'crow_quill' && wait.take('carrion_crow', 400).length === 0, 'the quill waits for no crow, or falls twice');
    wait.see(1, { crow_quill: 2 }, 500, true); wait.see(1, { crow_quill: 5 }, 9000, false);
    ok('SC-39', wait.take('carrion_crow', 9100).length === 0, 'what was found off the screen falls on the way back');
    wait.see(1, { crow_quill: 6 }, 9200, true);
    ok('SC-39', wait.take('rat', 20000).join() === 'crow_quill', 'a stray item never falls at all');
    const heap = M.LF.createLootFall();
    heap.see(2, {}, 0, true); heap.see(2, { bones: 1, wheat: 1, giant_rat_hide: 1, [M.RARE]: 1 }, 1, true);
    const one = M.LF.dropsOf(heap.take('rat', 20000), 0, { x: 5, y: 5 });
    ok('SC-39', one.length === 3 && one[0].rare && one[0].drop === M.RARE && one[0].x < one[1].x && one[0].start < one[1].start && heap.take('rat', 20001).length === 1, 'a save\'s loot falls as one heap, a Rare waits, or two items lie on one another: ' + JSON.stringify(one));
    /* the hunting review of 2026-12-23: fifteen kills dropped nothing, then Bones ×3 fell once, as one bone */
    const many = M.LF.createLootFall(), falls = (n, at0) => Array.from({ length: n }, (_, i) => many.take('rat', at0 + i).length);
    many.see(3, {}, 0, true); many.see(3, { bones: 3 }, 1, true);
    ok('SC-39', many.take('rat', 2).join() === 'bones,bones,bones', 'three bones do not fall as three');
    falls(5, 3); many.see(3, { bones: 5 }, 100, true);
    const spread = falls(6, 101);
    ok('SC-39', spread.join() === '1,0,0,1,0,0', 'a save\'s loot is not spread over the bodies it came from: ' + spread);
    ok('SC-39', M.SEC.lootCountsOf({ read: () => ({ hero: { loot: { bones: 1 } }, party: { loot: { bones: 4 } } }) }).bones === 4, 'only one hero\'s share falls out of the party\'s kills');
    /* SC-41: a found Trait piece falls as its wax seal, whatever the pace, ahead of the rest; each in its rarity's light */
    const of = (n) => Object.entries(n).flatMap(([rarity, k]) => Array.from({ length: k }, (_, i) => ({ id: rarity + i, rarity })));
    const fallen = async (n, pick) => (await play(true, pick, null, n && of(n)))(S0 + 575);
    const seal = (f) => drops(f).filter((d) => M.LF.sealOf(d.drop)), purple = await fallen({ very_rare: 1 }), [vr] = seal(purple);
    ok('SC-41', seal(purple).length === 1 && vr.drop === 'seal:very_rare' && vr.rare === 'epic' && vr.beam > 0, 'the Very Rare found does not fall as its seal in a column of light: ' + JSON.stringify(seal(purple)));
    const blue = seal(await fallen({ rare: 1 }))[0];
    ok('SC-41', !!blue && blue.rare === 'rare' && blue.beam > 0, 'a Rare falls as no blue seal, or in no light: ' + JSON.stringify(blue));
    /* the rarer the find, the taller, wider and longer its light; a Rare's is gone before its seal is, so a long hunt stays calm */
    const lit = (tone, age, o) => M.ML.lightAt(tone, age, o), tones = ['rare', 'epic', 'unique'], tallest = tones.map((x) => lit(x, 1000).tall);
    ok('SC-41', tallest[0] < tallest[1] && tallest[1] < tallest[2] && lit('rare', 2600) === null && !!lit('epic', 4000) && !!lit('unique', 4000), 'a rarer find stands in no greater light: ' + tallest);
    ok('SC-41', !!lit('rare', 100).ring && !lit('rare', 100, { calm: true }).ring && lit('epic', 100, { calm: true }).alpha < 1 && lit('unique', 1000, { bits: 'off' }).motes === 0 && lit('unique', 1000, { bits: 'less' }).motes === 2 && lit('unique', 1000).motes === 8,
      'a light ignores Flashing Effects or Particles');
    /* SC-45 A LEVEL (level-moment.js): the viewed hero's rings and is said big, a mate's of the same player's stands in the same light and is said small, each once */
    const rises = M.LM.createLevelMoment(), lvls = (a, b) => [{ slot: 0, unit: 1, level: a }, { slot: 2, unit: 4, level: b }];
    const said = [rises(lvls(5, 9), 1, true), rises(lvls(6, 9), 1, true), rises(lvls(6, 10), 1, true), rises(lvls(6, 10), 1, true), rises(lvls(7, 11), 1, false), rises(lvls(7, 11), 1, true), rises([{ slot: 2, unit: 1, level: 11 }], 1, true)].map((l) => l.map((r) => [r.unit, r.level, r.own].join(' ')).join('|'));
    ok('SC-45', said.join() === ',1 6 true,4 10 false,,,,', 'the Levels told are ' + JSON.stringify(said));
    const glow = M.LM.levelLight(1, S0), shown = M.SF.effectsAt([glow], S0 + 400, { first: [], drawn: new Map([[1, { x: 5, y: 6 }]]), tl: { positionAt: () => ({ x: 5, y: 6 }) }, alphaOf: () => 1, soft: true })[0];
    ok('SC-45', shown && shown.drop === 'light:level' && shown.x === 5 && shown.beam === 400 && shown.calm === true && !M.FQ.hiddenFx(glow, 'peer', { party: 'strong', basic: false, bits: 'off' }), 'the light a Level stands in is not drawn at the hero, or a setting hides it: ' + JSON.stringify(shown));
    ok('SC-41', seal(await fallen({ very_rare: 1 }, 'value')).length === 1 && seal(await fallen({ very_rare: 1 }, 'none')).length === 0, 'Valuables hides a seal, or Hidden shows one');
    ok('SC-41', seal(await fallen(null)).length === 0, 'a seal falls with none found');
    const sealList = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 575), roofAlpha: {} }, purple), { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 }, M.tables, 32).drops.find((d) => M.LF.sealOf(d.item));
    ok('SC-41', !!sealList && sealList.beam > 0, 'the canvas is not told of the light: ' + JSON.stringify(sealList));
    /* the find is the largest thing on the floor and lies over the gold (the hunting review of 2026-12-23, H81: it was half the heap's width, under it) */
    const laid = M.K.composeFrame(M.map, M.book, Object.assign({ t: at(S0 + 575), roofAlpha: {} }, await fallen({ rare: 1 })), { ox: 0, oy: 0, w: M.map.w * 32, h: M.map.h * 32 }, M.tables, 32).drops.map((d) => d.item);
    ok('SC-41', laid.length > 1 && !!M.LF.sealOf(laid[laid.length - 1]), 'the seal is painted under what fell with it: ' + laid.join());
    const tall = (src) => readFileSync(join(ROOT, src)).readUInt32BE(20);
    for (const tone of Object.values(M.X.SEAL_FALL.tone)) ok('SC-41', tall(M.X.SEAL_FALL.art + tone + '.png') > tall(M.X.LOOT_FALL.coinsArt), 'the ' + tone + ' seal stands no taller than the gold heap');
    const wax = M.LF.createLootFall();
    wax.found(1, of({ rare: 1 }), true); wax.found(1, of({ rare: 2 }), false);
    const before = wax.seal().length;
    wax.found(1, of({ rare: 3, very_rare: 1 }), true);
    ok('SC-41', before === 0 && [wax.seal(), wax.seal(), wax.seal()].join('|') === 'seal:very_rare|seal:rare|', 'a seal found before the hunt was on screen falls again, or the best is not first and one a body');
    wax.found(1, of({ rare: 4, very_rare: 1 }), true); wax.found(2, null, true);
    ok('SC-41', wax.seal().length === 0, 'a seal of the hunt before falls in this one');
    const late = seal((await play(true, null, null, of({ very_rare: 1 })))(S0 + 3250))[0];
    ok('SC-41', !!late && late.up === 0 && late.alpha === 1, 'a seal lifts away as soon as a bone: ' + JSON.stringify(late));
    const found = (pieces) => { const cs = { read: (k) => (k === 'pieces' ? { pieces } : undefined) }; return M.PS.findsIn(cs, ['a', 'b']); }, row = (session, rarity, unopened) => ({ id: session + rarity, session, rarity, unopened });
    ok('SC-41', JSON.stringify(found([row('a', 'very_rare', true), row('b', 'rare', false), row('c', 'very_rare', true), row('a', 'junk', true)])) === '[{"id":"avery_rare","rarity":"very_rare"},{"id":"brare","rarity":"rare"}]' && found([]) === null, 'the finds counted are not this party\'s own hunts\', opened and sealed');
  }
  return fails;
}

const MUTANTS = [
  ['a corpse heals back to full (SC-38)', 'src/hunt-view/timeline.js', 'hp: alive ? Math.max(1, Math.min(max, hp)) : 0,', 'hp: Math.max(alive ? 1 : 0, Math.min(max, hp)),'],
  ['a resized monster reads hurt (SC-38)', 'src/hunt-view/timeline.js', 'next[2] > 0 && base[2] > 0 && next[2] !== base[2] ?', 'false ?'],
  ['a boss falls like any rat (SC-37)', 'src/hunt-view/scene.js', '          if (isBoss(ev.t)) { const p = fixed', '          if (false) { const p = fixed'],
  ['a boss the pose does not list falls unsaid (SC-37)', 'src/hunt-view/scene.js', ' || MONSTERS[kindOf(u)]?.boss);', ');'],
  /* SC-20 (QA pass 10 F5: a member who left stood as "Hero" in the default outfit) */
  ['a member who left is drawn on (SC-20)', 'src/hunt-view/scene.js', '      if (left(u)) { if (tl.forget(u, now)) { for (const m of perUnit) m.delete(u); hook.forget(u); } continue; }   // S11\n', ''],
  ['a member who left goes before the screen is there (SC-20)', 'src/hunt-view/scene.js', "    && shownAt >= read.poseAtMs && Array.from", '    && Array.from'],
  ['a member who left loses its name and look (SC-20)', 'src/hunt-view/hero-roster.js', '      read.heroes.set(u, Object.assign({}, m, k.as, { seat }));', '      void seat;'],
  ['a member who left loses its colors (SC-20)', 'src/hunt-view/hero-roster.js', '      if (k.who) read.people.set(seat, k.who);', ''],
  ['a seat\'s newcomer lends its name to the one who left (SC-20)', 'src/hunt-view/hero-roster.js', '      if (m && !m.seated) continue;', '      if (m) continue;'],
  ['the prediction keeps a member the server let go (SC-20)', 'src/hunt-view/hero-roster.js', 'if (!m.seated || !listed.has(u)) here.add(u);', 'here.add(u);'],
  ['a hero the live view knows first has left (SC-20)', 'src/hunt-view/hero-roster.js', 'if (!m.seated || !listed.has(u)) here.add(u);', 'if (!m.seated) here.add(u);'],
  ['an unnamed hero reads Hero (SC-20)', 'src/hunt-view/scene.js', "(m && m.name) || (u === read.viewed ? t('battle.hero') : null), title:", "(m && m.name) || 'Hero', title:"],
  ['the walk frame counts frames drawn', 'src/hunt-view/scene.js', 'let frame = corpse ? corpse.frame : moving ? Math.floor((p.d * walk.fps * tl.tileMs) / 1000) : idleFrame(book.sprite(id), now, u);', 'globalThis.__n = (globalThis.__n || 0) + 1;\n    let frame = corpse ? corpse.frame : moving ? globalThis.__n % 6 : idleFrame(book.sprite(id), now, u);'],
  ['every heal bursts the same (SC-30)', 'src/data/hunt-vfx.js', "minor: row({ fx: 'fx_heal_glyph', lift: FEET }),", "minor: row({ fx: 'fx_nature_heal_motes', lift: FEET }),"],
  ['a big heal is drawn as a tick (SC-30)', 'src/data/hunt-vfx.js', "greater_mend: 'big'", "greater_mend: 'minor'"],
  ['the archer shoots north and south with the bow at the hip (SC-32)', 'src/data/hunt-motion.js', "outfit_ranger: Object.freeze({ aim: Object.freeze(['e', 'w'])", "outfit_ranger: Object.freeze({ aim: Object.freeze(['e', 'w', 'n', 's'])"],
  ['the arrow leaves the chest (SC-32)', 'src/hunt-view/scene.js', 'const mz = st && st.aim && st.muzzle', 'const mz = false && st'],
  ['the tank breathes between swings (SC-18)', 'src/hunt-view/scene-pose.js', "anim = 'guard'; frame =", 'frame ='],
  ['a standing unit is held on its first idle frame (SC-IDLE)', 'src/hunt-view/scene.js', ': idleFrame(book.sprite(id), now, u);', ': 0;'],
  ['a standing unit pants, a whole breath in under a second (SC-IDLE)', 'src/hunt-view/scene-pose.js', 'at !== null ? at : ', ''],
  ['a pack breathes in step (SC-IDLE)', 'src/hunt-view/scene-pose.js', 'breathFrame(sprite, now, u)', 'breathFrame(sprite, now, 0)'],
  ['each unit turns on an edge of its own, so a held hunt paints once per unit (SC-IDLE)', 'src/hunt-view/scene-pose.js', 'breathFrame(sprite, now, u)', 'breathFrame(sprite, now + u * 37, u)'],
  ['the snapshot fells a monster before the screen reaches it (SC-13)', 'src/hunt-view/scene.js', ' && shownAt >= read.poseAtMs;', ';'],
  ['a monster killed mid-step stands up again', 'src/hunt-view/scene.js', '      if (p.moving && !gone && !serverDead(u)) { dead.delete(u);', '      if (p.moving && !serverDead(u)) { dead.delete(u);'],
  ['an event plays twice', 'src/hunt-view/scene.js', '    if (!ev || keys.has(ev.key)) return false;\n', '    if (!ev) return false;\n'],
  ['an effect starts when it is delivered', 'src/hunt-view/scene.js', 'const start = tl.clientAt(ev.atMs) ?? now;', 'const start = now;'],
  ['playback runs ahead of the track', 'src/hunt-view/timeline.js', 'const k = Math.min(1, (t - cur.atMs) / roll), f', 'const k = (t - cur.atMs + 200) / roll, f'],
  ['an event type left unmapped', 'src/data/hunt-vfx.js', '  eat: null, drink: null,', '  drink: null,'],
  ['an effect the atlas lacks', 'src/data/hunt-vfx.js', "minor: row({ fx: 'fx_heal_glyph'", "minor: row({ fx: 'fx_heal_glow'"],
  ['monster names are drawn with the switch off (SC-19)', 'src/hunt-view/scene.js', '        else if (read.names) {', '        else if (true) {'],
  ['a blow mid-step is drawn from the walker back (SC-27)', 'src/hunt-view/scene.js', 'const act = swing && (!walks', 'const act = swing && !p.moving && (!walks'],
  ['a swing mid-step faces its foe from where the draw lags, not the tile it struck from (SC-10)', 'src/hunt-view/scene.js', 'const ox = stood ? (Number.isFinite(stood.tx) ? stood.tx : stood.x) + (p.shift || 0) : p.x, oy = stood ? (Number.isFinite(stood.ty) ? stood.ty : stood.y) : p.y;', 'const ox = stood ? stood.x : p.x, oy = stood ? stood.y : p.y;'],
  ['a walking hero slides through its whole swing (SC-42)', 'src/hunt-view/scene.js', 'const swing = hook.onTheMove(act, now) ? ', 'const swing = act ? '],
  ['a one-shot turns with a foe that walks (SC-35)', 'src/hunt-view/scene.js', 'look = held === null ? now : held;', 'look = now;'],
  ['a swing turns with its own next step (SC-35)', 'src/hunt-view/scene.js', 'const stood = (held !== null && tl.positionAt(u, held)) || (p.moving ? p : null);', 'const stood = p.moving ? p : null;'],
  ['a swing faces where its foe stood at its wind-up, not where its blow lands (SC-35)', 'src/hunt-view/clip-hook.js', 'if (act) return act.at;', 'if (act) return act.w.start;'],
  ['a flinch turns with a foe that walks (SC-35)', 'src/hunt-view/clip-hook.js', 'return c && now < h.at + spanOf(book, id, c, \'hit\') ? h.at : null;', 'return null;'],
  ['a strike on two foes at once turns to the last one at its blow (SC-35)', 'src/hunt-view/clip-hook.js', 'if (s && s[0].at === at) s.push(x); else swung.set(u, [x]);', 'swung.set(u, [x]);'],
  ['a strike on two foes at once keeps its first blow, not the swing it wound up as (SC-35)', 'src/hunt-view/clip-hook.js', 'if (s && s[0].at === at) s.push(x); else swung.set(u, [x]);', 'if (!s || s[0].at !== at) swung.set(u, [x]);'],
  ['a flinch holds its facing past its last frame (SC-35)', 'src/hunt-view/clip-hook.js','now < h.at + spanOf(book, id, c, \'hit\') ? h.at : null;', 'true ? h.at : null;'],
  ['a monster passing a hero bows out sideways (SC-28)', 'src/hunt-view/stand-aside.js', '        if (p.moving && foe !== h.unit) continue;', ''],
  ['a server-track step rolls a fixed tile time (SC-25)', 'src/hunt-view/timeline.js', 'if (l > 0 && g > 0 && g <= l * cfg.tileMs * STRIDE_SLACK) return Math.round((g / l) * len);', ''],
  ['a far correction slides across the ground (SC-26)', 'src/hunt-view/scene.js', 'if (Number.isFinite(p.fade)) alpha *= p.fade;', ''],
  ['a monster straight above the hero stacks on his head (SC-21)', 'src/hunt-view/stand-aside.js', 'const STAGGER = 0.4;', 'const STAGGER = 0;'],
  ['two monsters stand aside onto each other (SC-36)', 'src/hunt-view/stand-aside.js', '        if (d > best) { best = d; to = c; }', '        if (best < 0) { best = d; to = c; }'],
  ['two monsters on one tile are drawn as one (SC-36)', 'src/hunt-view/stand-aside.js', '[0, edge * MIN_GAP, -edge * MIN_GAP]', '[0]'],
  ['the floor shows through a body (SC-36)', 'src/hunt-view/scene.js', 'alpha = (hero ? 1 - dim : 1) *', 'alpha = (1 - dim) *'],
  ['a stance is only a name (SC-50)', 'src/hunt-view/scene.js', 'const own = stanceFx(ev, start), r = own', 'const own = null, r = own'],
  ['a leader lands like any rat (SC-49)', 'src/hunt-view/scene.js', 'else if (!own && falls && feels() && BIG_BODIES', 'else if (false && BIG_BODIES'],
  ['a boss lands without a sound (SC-48)', 'src/hunt-view/scene.js', "sound: 'slam', t: ev.t }, { start: land + after", "sound: 'none', t: ev.t }, { start: land + after"],
  ['a leader lands without a sound (SC-49)', 'src/hunt-view/scene.js', "sound: 'slam', t: ev.t }, { start: e.start", "sound: 'none', t: ev.t }, { start: e.start"],
  ['a boss drops like a rat (SC-48)', 'src/hunt-view/scene.js', 't = boss ? bossFallAge(age) :', 't = boss ? age :'],
  ['a boss\'s body goes with the rats\' (SC-48)', 'src/hunt-view/scene.js', '(isBoss(u) ? bossLandMs(fallMsOf(spriteOf(u))) + BOSS_DOWN.lieMs : SCENE_TIMING.corpseMs)', 'SCENE_TIMING.corpseMs'],
  ['a corpse is as bright as a living monster (SC-36)', 'src/hunt-view/scene-timing.js', 'corpseDim: 0.45,', 'corpseDim: 0,'],
  ['a corpse lies ten seconds (SC-36)', 'src/hunt-view/scene-timing.js', 'corpseMs: 3000,', 'corpseMs: 10000,'],
  ['a number is a new one every frame (SC-22)', 'src/hunt-view/scene.js', 'map((e) => ({ id: e, text: e.text', 'map((e) => ({ id: {}, text: e.text'],
  ['a float sits at the server tile, not the drawn body (SC-22)', 'src/hunt-view/scene.js', 'x: p.x + aside.last(u), y: p.y, dx: 0, dy: big', 'x: p.x, y: p.y, dx: 0, dy: big'],
  ['a hit spark lands on the server tile (SC-22)', 'src/hunt-view/scene-fx.js', '  if (d) return { x: d.x, y: d.y };\n', ''],
  ['Captain Hask falls as any boss does (SC-46)', 'src/hunt-view/scene.js', 'corpse = fallPose(id, age) || hook.fallAt', 'corpse = hook.fallAt'],
  ['a puff hides him (SC-46)', 'src/hunt-view/scene.js', "!(ev.type === 'kill' && fallRow(spriteOf(ev.t)))", 'true'],
  ['he dies under their feet (SC-46)', 'src/world/core/compose.js', 'u.under && u.ash === undefined ? -UNDER', 'u.under ? -UNDER'],
  ['nobody sees him enraged (SC-46)', 'src/hunt-view/scene.js', 'if (mad !== null) out.rage = mad;', ''],
  ['a float starts at the tile row, not the head (SC-22)', 'src/world/core/compose.js', '    const h = f.unit != null ? heads.get(f.unit) : null;', '    const h = null;'],
  ['a prop stacks on a head (SC-23)', 'src/world/core/compose.js', '      if (!tall.has(tx + \',\' + ty)) continue;', '      continue;'],
  ['the scene reports no fall (SC-24)', 'src/hunt-view/scene.js', '(feels() ? heroFallMs(fallMsOf(hero.id)) : fallMsOf(hero.id)) - now) : null;', 'NaN) : null;'],
  ['monster names never show (SC-19)','src/hunt-view/scene.js', '        else if (read.names) {', '        else if (false) {'],
  ['the names pick is not kept in the residue (SC-19)', 'src/session/residue.js', '  monsterNames: sanitizeSwitch,', '  monsterNamesX: sanitizeSwitch,'],
  ['a corpse keeps its name (SC-19)', 'src/hunt-view/scene.js', '      if (out.plate && !out.plate.text) delete out.plate;', '      if (out.plate && !out.plate.text) delete out.plate;\n    } else if (read.names && !hero) { out.plate = { text: monsterName(kindOf(u)), kind: \'ambient\', yields: true };'],
  ['compose drops a name\'s yield (SC-19)', 'src/world/core/compose.js', 'yields: u.plate.yields === true, ', ''],
  ["a wand's basic hit shows nothing", 'src/data/hunt-vfx.js', "mage: 'fx_wand_bolt_impact'", 'mage: null'],
  ["a staff's bolt is missing", 'src/data/hunt-vfx.js', "healer: 'fx_staff_bolt' }", 'healer: null }'],
  ['the diagonal is dropped', 'src/hunt-view/scene-pose.js', 'const diag = ax && ay && ', 'const diag = false && '],
  ['no flinch on a hit (SC-15)', 'src/hunt-view/scene.js', 'if (struckBy(ev) !== null) hook.hit(ev.t, ', '    if (false) hook.hit(ev.t, '],
  ['a recoil goes toward the blow (SC-15)', 'src/hunt-view/scene.js', 'a && b ? Math.round((b.x - a.x) / d) : 0,', 'a && b ? Math.round((a.x - b.x) / d) : 0,'],
  ['a hit tints the sprite again (SC-15)', 'src/world/core/compose.js', 'if (u.recoil && !u.gone) { ', 'if (u.recoil && !u.gone) { d.grey = 0.7; '],
  ['a recoil shakes the name and the bar too (SC-15)', 'src/world/core/compose.js', '(place(u.id, u.x, u.y, { anim, dir, i,', '(place(u.id, u.x + (u.recoil ? u.recoil[0] / 32 : 0), u.y, { anim, dir, i,'],
  ['a corpse stands among the living', 'src/world/core/compose.js', "bias: u.under && u.ash === undefined ? -UNDER : 0,", 'bias: 0,'],
  ['the bleed badge ignores the toggle', 'src/hunt-view/scene.js', "(hero ? read.mine(u) : read.shown('bleed_badge', isBoss(u)))", '(true)'],
  ['a float ignores its toggle', 'src/hunt-view/scene.js', '    if (!read.shown(type, isBoss(u), u, by)) return;\n', ''],
  ['a gone unit is kept for ever', 'src/hunt-view/timeline.js', 'if (!listed.has(u) && a[a.length - 1].atMs < pose.at_ms - cfg.forgetMs) steps.delete(u);', ''],
  ['bars from the events, not the snapshot', 'src/hunt-view/scene.js', 'const hp = played ? played.hp : hero ? m && m.hp : (read.units.get(u) || {}).hp;', 'const hp = 1;'],
  ["only a ranger's shot flies (a caster's bolt is dropped)", 'src/hunt-view/scene.js', 'const bolt = Object.hasOwn(PROJECTILE.ability, ev.ability) ? PROJECTILE.ability[ev.ability] : roleBolt || shot || null;', "const bolt = role === 'ranger' ? PROJECTILE.role.ranger : null;"],
  ['the viewed hero\'s worn weapon and ammo are ignored (SC-33)', 'src/hunt-view/scene.js', 'const worn = ev.u === read.viewed && read.worn ? read.worn : null;', 'const worn = null;'],
  ['the struck monster wears no target ring (SC-33)', 'src/hunt-view/scene.js', '      addFx(TARGET_FX.fx, land,', '      void (land,'],
  ['every monster of an area attack wears the target ring (SC-33)', 'src/hunt-view/scene.js', '!ev.follow && !isSkill(ev) && ', '!ev.follow && '],
  ['a cleave\'s other monsters wear the target ring (SC-33)', 'src/hunt-view/scene.js', '!ev.follow && !isSkill(ev) && ', '!isSkill(ev) && '],
  ['the target ring shows again on a turn back (SC-33)', 'src/hunt-view/scene.js', ' && !ringed.has(ev.t)) {', ') {'],
  ['a shooting monster throws nothing (SC-29)', 'src/hunt-view/scene.js', 'roleBolt || shot || null;', 'roleBolt || null;'],
  ['the hunt draws the role default, not the chosen outfit', 'src/hunt-view/scene.js', 'wearing(u, (u === read.viewed && read.look) || ', 'wearing(u, '],
  ['a standing hero turns back to its walk heading after a swing', 'src/hunt-view/scene.js', '(was && now - was.at >= 0 && !(', '(was && now - was.at >= 0 && now - was.at < 700 && !('],
  ['a standing hero turns back to the body it walked away from (SC-18)', 'src/hunt-view/scene.js', ' && !(tl.clientAt(p.since) > was.at) ? was : null', ' ? was : null'],
  ['a standing hero ignores the foe it is about to fight (SC-18)', 'src/hunt-view/scene.js', 'act || hook.next(u) || (was', 'act || (was'],
  ['a corpse greys its idle instead of its death clip', 'src/hunt-view/scene.js', 'corpse = fallPose(id, age) || hook.fallAt(id, t, fell);', 'corpse = null;'],
  ['a Level rise plays no moment', 'src/hunt-view/scene.js', '      if (p) floats.push({ text: t(\'battle.level_3\', { lv: level }),', '      if (false) floats.push({ text: t(\'battle.level_3\', { lv: level }),'],
  ['a Level rise rings no chime', 'src/hunt-view/scene.js', "if (own) huntCue({ type: 'level',", "if (false) huntCue({ type: 'level',"],
  ['a mount plays a level-up it never saw', 'src/hunt-view/level-moment.js', 'if (watched && was !== undefined && level > was && ', 'if (level > (was || 0) && '],   // both guards gone: a mount was not watched either
  ['the level-up ignores its toggle', 'src/hunt-view/scene.js', "read.shown('level', false, unit) ?", 'true ?'],
  ['a miss floats its word again (SC-14)', 'src/hunt-view/scene.js', "      case 'miss': glance(ev, start); break;", "      case 'miss': addFloat(ev.t, 'miss', 'miss', 'miss', start); glance(ev, start); break;"],
  ['a miss draws nothing (SC-14)', 'src/hunt-view/scene.js', "      case 'miss': glance(ev, start); break;", "      case 'miss': break;"],
  ['the spark ignores its toggle (SC-14)', 'src/hunt-view/scene.js', "    if (!read.shown('miss', isBoss(ev.t), ev.t, ev.u)) return;\n", ''],
  ['a full box sparks on every blow (SC-14)', 'src/hunt-view/scene.js', '    if (last !== undefined && Math.abs(start - last) < GLANCE_FX.gapMs) return;\n', ''],
  ['every spark lands on one pixel (SC-14)', 'src/hunt-view/scene.js', '{ follow: ev.t, ox: (dx / d) * GLANCE_FX.reach, oy: (dy / d) * GLANCE_FX.reach }', '{ follow: ev.t }'],
  ['the offset is dropped when the frame reads it (SC-14)', 'src/hunt-view/scene-fx.js', 'x: p.x + (e.ox || 0), y: p.y + (e.oy || 0), age', 'x: p.x, y: p.y, age'],
  ['a monster wears the hero\'s spark (SC-14)', 'src/hunt-view/scene.js', 'isHero(ev.t) ? GLANCE_FX.hero : GLANCE_FX.monster', 'GLANCE_FX.hero'],
  ['a barrier floats a 0 (SC-14)', 'src/hunt-view/scene.js', 'if (ev.amount === 0 && isHero(ev.t)) glance(ev, start); else num(', 'num('],
  ['the spark names art the atlas lacks (SC-5)', 'src/data/hunt-vfx.js', "hero: 'fx_glance_spark'", "hero: 'fx_glance_sparks'"],
  ['a spell draws no mark (SC-16)', 'src/hunt-view/scene.js', "      case 'spell': marks.open(ev, start, read.huntId); if", "      case 'spell': if"],
  ['a hard shell shows nothing (SC-16)', 'src/hunt-view/scene.js', "shields.concat(shellsAt(shells, units, now, alphaOf))", 'shields'],
  ['a broken shell stays on the monster (SC-16)', 'src/hunt-view/shells.js', "  if (held) shells.set(ev.t, [held[0], Math.min(held[1], start)]);\n", ''],
  ['a hiding monster is drawn whole (SC-16)', 'src/hunt-view/scene.js', "    if (marks.hiding(u, now)) alpha *= SCENE_TIMING.hideAlpha;\n", ''],
  ['nothing says a Counter met the attack (SC-16)', 'src/hunt-view/scene.js', "      case 'counter': addFloat(", "      case 'countered': addFloat("],
  ['a spell_end leaves its mark standing (SC-16)', 'src/hunt-view/scene.js', "      case 'spell_end': marks.close(ev.u); if", "      case 'spell_end': if"],
  ['a Spirit Blades hero strikes with another weapon mark (SC-45)', 'src/hunt-view/scene.js', 'blades || (own', '(own'],
  ['the blades never come home (SC-45)', 'src/hunt-view/blade-dance.js', 'end: start + row.awayMs,', 'end: start + row.awayMs * 2,'],
  ['every blade is before the body (SC-45)', 'src/hunt-view/blade-dance.js', 'row: cy + Math.sin(a) * deep', 'row: cy + deep'],
  ['nothing says a boss was interrupted (SC-16)', 'src/hunt-view/scene.js', "if (ev.why === 'interrupted' && isBoss(ev.u)) say(", 'if (false) say('],
  ['nothing says a boss can not be interrupted (SC-16)', 'src/hunt-view/scene.js', 'if (ev.firm === true) say(', 'if (false) say('],
  ['a boss turns its back on a hero beside it (SC-44)', 'src/hunt-view/scene.js', '!walks && wide)', 'false)'],
  ['a boss stands over the hero beside it (SC-44)', 'src/hunt-view/scene.js', 'upright, now, wide, BODY_WIDE[sp.class])', 'upright, now, false, BODY_WIDE[sp.class])'],
  ['a boss between two heroes is drawn over one of them (SC-44)', 'src/hunt-view/stand-aside.js', 'if (side && s !== side) return 0;', ''],
  ['a mate under a barrier looks bare (SC-43)', 'src/hunt-view/scene.js', ".concat(units.filter((d) => isHero(d.unit))), (u) => (read.play", ", (u) => (read.play"],
  ['a fallen caster keeps its mark (SC-16)', 'src/hunt-view/scene.js', 'gone: (u) => dead.has(u) || serverDead(u)', 'gone: () => false'],
  ['a group spell marks nobody (SC-16)', 'src/hunt-view/spell-marks.js', 'if (m.group) for (const h of o.heroes)', 'if (m.group) for (const h of [])'],
  ['a mark fills on a clock of its own (SC-16)', 'src/hunt-view/spell-marks.js', 'const f = Math.min(1, (now - m.start) / (m.lands - m.start));', 'const f = 1;'],
  ['the mark is not handed to the canvas (SC-16)', 'src/world/core/compose.js', 'marks: markShapes(state.marks, T),', 'marks: [],'],
  ['a ring draws a box round its caster (SC-16)', 'src/world/core/mark-shapes.js', '    if (!has(hx, hy) && has(hx - 1, hy)', '    if (false && has(hx - 1, hy)'],
  ['the group ring never closes in (SC-16)', 'src/world/core/mark-shapes.js', '(MARK_LOOK.ringFrom - MARK_LOOK.ringTo) * m.fill', '0'],
  ['a monster aims at its own guess (SC-30)', 'src/hunt-view/scene.js', '(u) => target.get(u) ?? (read.units.get(u) || {}).target', '() => 1'],
  ['a spear flies unturned (SC-30)', 'src/hunt-view/combat-juice.js', 'return h === null ? 0 : angle - h;', 'return angle;'],
  ['a death burst ignores the family (SC-30)', 'src/hunt-view/combat-juice.js', '|| (row && DEATH_FX.family[row.family])', ''],
  ['the World never kicks (SC-34)', 'src/hunt-view/combat-juice.js', 'if (a > best) { best = a; from = k.at; }', ''],
  ['every blow prints plain (SC-30)', 'src/hunt-view/combat-juice.js', '!onHero ? ev.crit === true', '!onHero ? false'],
  ['a big blow prints as a critical hit (SC-30)', 'src/hunt-view/combat-juice.js', '!onHero ? ev.crit === true : ', ''],
  ['a critical hit of an element draws no spark of its own (SC-30)', 'src/hunt-view/scene.js', '? null : id, ev.crit && !ev.dot ? HIT_FX.crit : null])', '? null : id])'],
  ['the telegraph never fills from the middle (SC-16)', 'src/world/core/mark-shapes.js', '<= m.fill + 1e-9', '<= -1'],
  ['the dust hangs in the dark too (SC-31)', 'src/world/core/hunt-atmos.js', 'if (!r.motes.lit || inPool(m.x, m.y, 0.7))', 'if (true)'],
  ['a ripple runs up the bank (SC-44)', 'src/world/core/wind.js', '.every(([i, j]) => brook(x + i, y + j))', '.some(([i, j]) => brook(x + i, y + j))'],
  ['a hero standing still raises dust (SC-44)', 'src/world/core/wind.js', "if (!u || u.anim !== 'walk') continue;", 'if (!u) continue;'],
  ['the wheat never stands up again (SC-44)', 'src/world/core/wind.js', 'into < long ? Math.sin((Math.PI * into) / long) : 0', '1'],
  ['painted water is dragged over what lies on it (SC-45)', 'src/world/core/stir.js', ' && !covered.has(y * map.w + x), out = []', ', out = []'],
  ['painted water is dragged up the bank (SC-45)', 'src/world/core/stir.js', 'is(x, y) && is(x - 1, y) && is(x + 1, y) && is(x, y - 1) && is(x, y + 1) &&', 'is(x + 1, y) &&'],
  ['steam hides a hero (SC-45)', 'src/world/core/stir.js', 'if (clear(X + i, Y + j, w, d)) haze(', 'haze('],
  ['each party finds a look of its own (SC-46)', 'src/data/world/ground-looks.js', 'let n = (h >>> 0) % 100;', 'let n = Math.random() * 100;'],
  ['the field changes under a fight (SC-46)', 'src/world/hunt-door.js', 'if (!here || here.map !== map) here', 'here'],
  ['a look paints past its own field (SC-46)', 'src/world/core/compose.js', 'x < r.x + r.w && y < r.y + r.h) : null', 'y < r.y + r.h) : null'],
  ['a look moves what stands there (SC-46)', 'src/data/world/ground-looks.js', 'Object.freeze({ ...row, look:', 'Object.freeze({ ...row, objects: row.objects.slice(1), look:'],
  ['the World never asks for the look (SC-46)', 'src/world/world-boot.js', 'map: lookOf(sc.map, at || Date.now())', 'map: sc.map'],
  ['the Tanyards\' first fight stands still (SC-47)', 'src/data/world/hunt-stir.js', "kind: 'steam', n: 7, up: 46, wide: 22", "kind: 'steam', n: 0, up: 46, wide: 22"],
  ['the fires burn on with Particles off (SC-45)', 'src/world/core/stir.js', 'less: 3, off: 0', 'less: 3, off: 1'],
  ['an effect ignores its owner\'s slider (SC-17)', 'src/hunt-view/scene-fx.js', 'alpha = o.alphaOf(e.by)', 'alpha = 1'],
  ['a reward is dimmed with the spells (SC-17)', 'src/hunt-view/scene.js', 'r.reward ? undefined : Number.isInteger(ev.u)', 'Number.isInteger(ev.u)'],
  ['no item falls (SC-39)', 'src/hunt-view/scene.js', 'if (spot) dropsOf(', 'if (spot && 0) dropsOf('],
  ['an item falls from any body (SC-39)', 'src/hunt-view/loot-fall.js', 'carries(kind, w.item) ||', 'true ||'],
  ['a hunt coming back keeps its wait (SC-39)', 'src/hunt-view/loot-fall.js', 'if (id !== hunt || !watched) waiting', 'if (id !== hunt) waiting'],
  ['coins fall on a climb (SC-39)', 'src/hunt-view/loot-fall.js', 'if (id !== hunt) pays = pay; else', 'if (id !== hunt) pays = true; else'],
  ['the scene never asks what a mode pays (SC-39)', 'src/hunt-view/scene-read.js', 'pays: !h || sessionModeOfHunt(h.huntId).coin,', 'pays: true,'],
  ['coins fall from kills that paid none (SC-39)', 'src/hunt-view/loot-fall.js', 'pays = coins > gold', 'pays = true'],
  ['no coins fall (SC-39)', 'src/hunt-view/scene.js', '...lootFall.coins(kindOf(ev.t)), ', ''],
  ['three bones fall as one (SC-39)', 'src/hunt-view/loot-fall.js', 'Math.min(LOOT_FALL.each, n - (counts[item] || 0))', 'Math.min(1, n - (counts[item] || 0))'],
  ['a save\'s loot falls from the first bodies (SC-39)', 'src/hunt-view/loot-fall.js', 'waiting.length / bodies :', 'LOOT_FALL.most :'],
  ['only the viewed hero\'s share falls (SC-39)', 'src/session/hunt-sections.js', '[a.party, a.hero].find', '[a.hero].find'],
  ['no seal falls (SC-41)', 'src/hunt-view/scene.js', '...lootFall.seal(start), ', ''],
  ['the scene never hears of the finds (SC-41)', 'src/hunt-view/scene.js', 'lootFall.found(read.huntFromMs, read.seals, watched);', ''],
  ['a seal found off the screen falls on the way back (SC-41)', 'src/hunt-view/loot-fall.js', 'if (id !== sealHunt || !watched) seals = [];', 'if (id !== sealHunt) seals = [];'],
  ['the best seal waits its turn (SC-41)', 'src/data/hunt-vfx.js', "order: Object.freeze(['signature', 'very_rare', 'rare']),\n  tone", "order: Object.freeze(['rare', 'very_rare', 'signature']),\n  tone"],
  ['the seal lies under the gold (SC-41)', 'src/world/core/compose.js', "Number(a.item.startsWith('seal:')) - Number(b.item.startsWith('seal:'))", '0'],
  ['the seal falls at the bag picture\'s size (SC-41)', 'src/data/hunt-vfx.js', "art: 'assets/ui/iron/report/seal-'", "art: 'assets/ui/iron/report/bag-'"],
  ['a seal falls in no light (SC-41)', 'src/hunt-view/loot-fall.js', 'beam: !!sealOf(drop)', 'beam: false'],
  ['a Rare stands as tall as a Very Rare (SC-41)', 'src/data/hunt-vfx.js', 'rare: light({ tall: 118', 'rare: light({ tall: 132'],
  ['a light flashes with Flashing Effects off (SC-41)', 'src/world/render/moment-light.js', 'ring: !calm && r < 1', 'ring: r < 1'],
  ['a Level gained off the screen is told on the way back (SC-45)', 'src/hunt-view/level-moment.js', 'if (watched && was', 'if (was'],
  ['a unit taken for another hero gains a Level (SC-45)', 'src/hunt-view/level-moment.js', 'last.get(slot);\n      last.set(slot, level);', 'last.get(unit);\n      last.set(unit, level);'],
  ['Particles Off hides a Level (SC-45)', 'src/hunt-view/level-moment.js', 'tier: FX_TIER.keep', 'chip: { n: 1 }, tier: FX_TIER.tick'],
  ['Valuables hides a seal (SC-41)', 'src/hunt-view/ground-loot.js', '  if (sealOf(id)) return true;', '  if (sealOf(id)) return false;'],
  ['the canvas drops the light (SC-41)', 'src/world/core/compose.js', 'beam: e.beam || 0', 'beam: 0'],
  ['a seal lies no longer than a bone (SC-41)', 'src/hunt-view/scene-fx.js', 'fallPose(age, e.lies)', 'fallPose(age)'],
  ['another hunt\'s find falls here (SC-41)', 'src/session/piece-sections.js', ' && sids.includes(r.session)', ''],
  ['an item hangs in the air (SC-39)', 'src/hunt-view/loot-fall.js', 'left * risePx', 'risePx'],
  ['the canvas is never given the items (SC-39)', 'src/world/core/compose.js', 'if (e.drop) { drops.push(', 'if (e.drop) { [].push('],
  ['a slider pick is not kept in the residue (SC-17)', 'src/session/residue.js', "  fxSelf: valuePick(FX_ALPHA_ROW.self),", "  fxSelfX: valuePick(FX_ALPHA_ROW.self),"],
  ['the canvas list drops the opacity (SC-17)', 'src/world/core/compose.js', "angle: Number.isFinite(e.angle) ? e.angle : 0, alpha });", "angle: Number.isFinite(e.angle) ? e.angle : 0 });"],
];

const BATCH = 40;
async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(await load(ROOT));
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'hunt-scene: ' + fails.length + ' rule(s) RED' : 'hunt-scene: no restart on a new envelope, each event once, inside the track, frame-rate independent, every event mapped, drawn from the shipped atlases, toggles kept');
    process.exit(fails.length ? 1 : 0);
  }
  /* --only=<text>: just the mutants whose name holds that text */
  const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice('--only='.length);
  const all = MUTANTS.filter(([name]) => !only || name.includes(only));
  /* A LOADED COPY IS NEVER FREED (an import stays for the life of the process), and one process over every copy ran out of memory (2026-12-25): each
     BATCH of mutants is a process of its own (--from=N), its clean control first. The worst exit code of them stands. */
  const from = process.argv.find((a) => a.startsWith('--from=')), first = from ? Number(from.slice('--from='.length)) : 0;
  if (!from && all.length > BATCH) {
    let worst = 0;
    for (let i = 0; i < all.length; i += BATCH) {
      const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), '--from=' + i], { stdio: 'inherit' });
      worst = Math.max(worst, r.status === null ? 2 : r.status);
    }
    console.log('hunt-scene --mutate: ' + all.length + ' mutants in ' + Math.ceil(all.length / BATCH) + ' processes, ' + (worst ? 'exit ' + worst : 'every one caught'));
    process.exit(worst);
  }
  const picked = all.slice(first, first + BATCH);
  const clean = await cleanControl(async () => rules(await load(ROOT)));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (SC-n); a copy that cannot load, a run that throws, or a line with no rule id is HARNESS,
     never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: this loop scored ANY fail line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of picked) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-huntscene-'));
    try {
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => rules(await load(tmp))), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log(exitOf(counts) ? 'hunt-scene --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'hunt-scene --mutate: ' + picked.length + '/' + picked.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}
main();
