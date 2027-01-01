#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-scene-live.mjs — THE LIVE HUNT ON SCREEN (option B, Tyler 2026-10-19).
//
//   node tests/hunt-scene-live.mjs            the rules (node + headless Chrome)
//   node tests/hunt-scene-live.mjs --node     the node rules only
//   node tests/hunt-scene-live.mjs --mutate   every planted defect must turn its rule RED
//   node tests/hunt-scene-live.mjs --mutate --shard=K/N   every Nth of them from the Kth (tests/_mutant-shard.mjs; tests/page-mutant-shards.mjs books each job)
//   node tests/hunt-scene-live.mjs --mutate --only LV-22   just the mutants whose name holds that text
//
// ci-step: client-guards-7 | Hunt scene, live envelope - planted defects, part 1 of 2
// ci-run: node tools/mutant-gate.mjs node tests/hunt-scene-live.mjs --mutate --shard=1/2
// ci-step: client-guards-11 | Hunt scene, live envelope - planted defects, part 2 of 2
// ci-run: node tools/mutant-gate.mjs node tests/hunt-scene-live.mjs --mutate --shard=2/2
// mutant-anchors: src/hunt-view/hud-ledger.js src/shell/hud-predict.js src/shell/widgets/boss-bar.js src/session/character-session.js src/session/hunt-poll.js src/session/live-link.js src/session/config.js src/session/hunt-sections.js src/shell/widgets/vitals-hub.js src/shell/widgets/party-panel.js src/session/character-sections.js src/hunt-view/scene.js src/hunt-view/live-scene.js src/hunt-view/timeline.js src/hunt-view/live-engine.js src/core/combat-sim.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/
//
// The REAL CharacterSession, timeline, live engine and scene over a scripted
// server whose answers are the edge's own (hunt-settle.js huntLive, the shipped
// engine on the shipped Mill Cellar ground; tests/hunt-live.mjs proves the
// browser's swings equal the server's). tests/fixtures/hunt-envelope-live.json is
// hr_state_of for the QA character read from production (15:39:57 UTC 10-19).
//
//   LV-0  A READ ALONE DRAWS THE POSE: hr_load only (no live start point yet) draws the
//         viewed hero and the pose's living monsters (the v0.2.7 empty cellar); a monster the pose
//         lists dead is never drawn standing (e-20261021-mobs: it stood with an empty bar).
//   LV-1  FROM ENTER: the hero is drawn within 1 s, standing at the entrance with the travel line
//         ("Walking to Mill Cellar (N s)"), for the whole server travel time. NOTHING RUNS ON THE SPOT
//         (Tyler 2026-12-08: "is just running in place"): the stand-in never plays its walk, and once
//         the engine runs no unit plays its walk cycle on a spot it has held longer than a sub-step.
//   LV-2  LIVE: the instant the engine starts, the browser runs it: the hero moves within
//         1 s, every frame draws it, no frame moves it half a tile, no frame plays a
//         burst of events, and the playback is a hair behind real time (liveDelayMs).
//   LV-5  every monster drawn has a sprite (never a stub box), and each bar is the HP
//         at the instant shown (never a grey empty bar).
//   LV-6  A PARTY: both heroes of a two-member instance are drawn for the whole run.
//   LV-3  REGEN IN REAL UNITS: +HP/s and +mana/s at the engine's in-fight rates.
//   LV-14 A SETUP CHANGED MID-HUNT, VIEWED (r10, Andy): settings sent while the hunt runs reach
//         the server's next settle (its hero unit carries them), and the browser restarts its
//         prediction with them within a second of the answer, so no later commit diverges
//         (the browser-closed half: tests/hunt-live.mjs LV-S, tests/hunt-sessions-settle.mjs SETTINGS).
//   LV-15 EVERY HP READOUT IS THE BAR'S: the vitals hub and the party panel read the HP the timeline
//         plays now (hunt-sections.js liveHpOf), never the last commit's (Andy 10-21, "appeared green").
//   LV-15b the same for a hunting party-mate's row in the party panel (LV-15 reads only your own).
//   LV-18 SWITCHED AWAY AND BACK MID-HUNT (Andy 10-21): the pane is remounted, the scene is the
//         character's (liveSceneOf): a monster drawn dead is never drawn standing again, no corpse
//         replays its fall or turns.
//   LV-19 A UNIT DIES ONCE (a second kill never restarts the fall) AND LIES THE WAY IT FELL.
//   LV-23 SWITCHED AWAY LONGER THAN A CORPSE LIES (Andy a17): nothing killed meanwhile stands or falls anew on the way back.
//   LV-24 A CORPSE NEVER MOVES (Andy a16): from its first dead frame it lies on the spot it fell on, whatever steps follow.
//   LV-25 A LONG HUNT HOLDS ONLY WHAT IS ON SCREEN: a finished corpse is forgotten by the scene and the timeline, so the
//         units held stay those drawn; a forgotten corpse never stands up from a restated past, and nothing still to play is lost.
//   LV-60 ONE BODY A MONSTER (owner 2026-12-18, "a duplicate body staying there"): a four on the Sewer and the Pyre Field, every frame of two
//         minutes: a monster's corpse is gone in about 3 s, and no two living monsters are drawn under half a tile apart for more than a moment.
//   LV-61 A LOOK WHOSE ART IS STILL ON ITS WAY NEVER TAKES A HERO OFF HIS FEET (Tyler 2026-12-19): an outfit put on mid-hunt, a party-mate already in
//         one, and the same two on another tab's fresh pane: each is drawn every frame where the timeline has it, in its old look (else its
//         role's) until the set lands, then in the new one. Nobody else asks for that set, so the scene must.
//   LV-62 NO GHOST PACK (Tyler 2026-12-19, "i'm still seeing old dead mobs"): a four on the Danger scale, whose step moves and whose packs are stood up
//         again at another size: no monster the engine's world no longer holds is drawn standing, and no two stand on one tile.
//   LV-21 A LEVEL-UP MID-HUNT RAISES THE BAR'S MAX HP: each batch's unit book re-sizes a unit (Brannoc 10-22).
//   LV-34 A LIVING HERO NEVER READS 0 HP, AND THE BAR IS THE ENGINE'S HP (Andy 11-06, "my tank at 0 hp"): regen moves HP
//         with no event, so the book spreads it between bases and a living unit reads at least 1; a bleed tick is booked
//         once. On the real engine: viewed (every swing end), a catch-up, and the browser closed (the server's windows).
//   LV-36 A RELOAD MID-HUNT NEVER READS 1 HP (live v0.2.114, "1 / 415" for up to a minute): the first window after a reload ends at
//         the snapshot's HP (timeline.js T14), viewed until the reload (a 16 s window) and with the browser closed (a late two minutes).
//   LV-35 A LEVEL-UP THE PLAYBACK HAS NOT SEEN (smoke 11-06, 150/150 at Level 4): the action bar, the party frame (own row and
//         a party-mate's) and the bars over the heroes read the server's latest max HP, never the playback book's old one.
//   LV-20 EVERY PARTY MEMBER WEARS ITS OUTFIT: your other hero its session's server `outfit`, another
//         player's hero the party section's member `outfit` (2026-11-04-party-outfits.sql), never the role's.
//   LV-22 THE CHALLENGE SLOT READS AS WORKING (bug #61): a tank holding every engaged monster in the live
//         engine's world shows its Challenge slot in the quiet Holding state ("Holding the pack, nothing
//         to Challenge"); a monster on another hero ends it.
//   LV-26 PUSHED FRAMES COST THE WATCHED HUNT NOTHING: a party member settles first and each settle reaches this
//         session as a frame: the prediction never runs dry, and it asks and reads no more than with no frames.
//   LV-27 A HERO SWITCH (Andy #65, "freezing/catchup sprinting and jumping when toggling"): viewed again
//         mid-hunt, the first frame shows the server's latest snapshot, the live prediction plays within two
//         answers and a live ask and eases forward from it; no frame leaps and every unit drawn has a sprite;
//         a monster the snapshot holds dead is never drawn standing once the screen reached its instant
//         (it stood, its bar empty, until the catch-up felled it anew: e-20261021-mobs).
//   LV-28 A HUNT THIS BUILD CANNOT PREDICT (Sentry JAVASCRIPT-4C, release 0.2.63: the edge served v0.2.64's
//         new monsters to a page still on the last build): every start point names a monster this build lacks.
//         No frame throws; the live view falls back to the server's windows a poll behind, asks the site once
//         whether a newer build is out (the reload banner's check), and the hunt keeps moving on screen.
//   LV-29 A TAB BACK FROM THE BACKGROUND CATCHES UP IN SLICES (live: one 213-259 ms task as it came back): the
//         catch-up's swings run at most liveCatchUpSliceMs a frame, and every frame once it has landed is the one
//         the whole catch-up in one frame draws (the same restart, a few frames on).
//   LV-30 THE SNAPSHOT NAMES EVERY UNIT (Andy #65, "no sprite for unit N (null)"): the hunt section's
//         reader keeps every unit of a world the engine fills, a Sewer four at its top density included
//         (76 units; the reader kept 64 and the newest spawns had no kind: drawn nowhere).
//   LV-31 ANDY'S OWN PARTY SWITCHED BACK (#65): a four at the Warrens, its viewer away 30 s: once the screen reaches
//         the snapshot's instant, no monster it holds dead is drawn standing (one placed alive before the switch stood
//         at its last drawn HP until the catch-up felled it anew: scene.js S9), and every unit drawn has a sprite.
//   LV-32 A SWING NOT REACHED YET IS NOT A DIFFERENCE (a correction every 17 s on real players): a page whose clock runs
//         late judges each commit and start point when the prediction reaches its swing, no restart; a held verdict
//         that differs asks at once; the correcting start point names what differed (live-diff.js).
//   LV-33 EVERY BROWSER COMPUTES THE SERVER'S WORLD: no engine file reads a Math function the spec leaves to each JS engine.
//   LV-44 A HUNT'S END ON SCREEN IS ASKED THEN (QA pass 12): with its last blow (a death, the party home) or at its boundary (stamina), one
//         ask that says `end`; short of it again, settled past it the end was a mate's or it is none and the prediction starts again.
//         LV-44b: A BOSS'S DEATH ON SCREEN IS SAVED THEN (Tyler 2026-12-23: Coppercap's loot came a minute late): the poll comes within a second of
//         the kill the canvas plays, a confirm past the floor and `end` inside it, once a kill, and nothing is asked after the save.
//   LV-43 THE HUD PLAYS WITH THE CANVAS FROM THE FIRST BLOW (QA pass 11 B, 7 of 7): a hunt entered from town names no unit, mana or pose until
//         its first save, up to 90 s away: HP, mana, food, its slot, the cooldown's unit, the party rows, the analyzer's supplies and a room's
//         boss bar (LV-43b) read what the screen plays from the first blow; with the browser closed the server holds the same mana and bag.
//         LV-43c: a boss killed since the last save never stands on his bar again (Tyler 2026-12-23), however old that save's pose.
//   LV-36 A MONSTER'S SPELL IS STILL SEEN AFTER A RETURN OR A RELOAD (Tyler 2026-11-08, lane/b-area-client): every Cellar monster
//         casts a group strike (a test row, put back after). The hero is viewed again mid-windup after a switch away (its prediction
//         starts again from the server's world, which holds the cast: live-engine.js openCasts), and its tab comes back mid-windup
//         after a pause (the catch-up skips the cast's start: forward's `spells`). Once the live view runs, every frame inside one of
//         the server's windups [spell, spell_end) marks the hero and no frame outside every windup marks it.
//   LV-37 A PEER THAT FIGHTS OTHERWISE NOW, VIEWED (lane/d-flat-party-xp, tests/hunt-live.mjs LV-PULL): the browser never holds a
//         peer's XP, so a Level or skill it gains is one the prediction cannot foresee. A commit naming a peer key the prediction does
//         not run (hunt_check.peers, member.js frozenKey) asks for a start point though its world agrees; that start point restarts the
//         prediction; the commits after it match, and a commit with nothing moved asks for nothing.
//   LV-39 A MATE'S PENDING LEAVE NEVER STANDS THE PICTURE STILL (QA pass 11): a prediction that differs while a mate's leave is pending is
//         handed its start point with the next ask (the edge's own askOf), so something standing on screen moves the whole time; one that
//         runs dry asks at once, and a joining view's settle that brought nothing is asked again at once.
//   LV-46 A SERVER THAT FIGHTS OTHERWISE (Tyler 2026-12-29, "they are all teleporting back across the map"): an engine release leaves this
//         page's engine behind. The prediction is given up at three corrections in six saves, the site asked for a newer build, and the server's
//         own windows drag nobody; corrections further apart than that never stop it,
//         nor do those a friend's new Level explains (2026-12-31).
//   LV-45 NOBODY DEAD IS LEFT STANDING AFTER A DRY SPELL (Tyler 2026-12-18, live v0.3.20: "a duplicate body staying there"): a four whose
//         answers stop until the prediction is out of seeds, then start again from a start point a mate's save made that instant. Every
//         monster drawn standing is one the prediction's world holds alive, within a second of the restart and to the run's end.
//   LV-64 A WATCHED DEATH STAYS WHERE IT PLAYED: the envelope that ends the hunt stops the prediction and leaves the clock a hair behind
//         real time while the fall is on screen (set back to the server's pace, the picture jumped 19 s into the past); the next hunt opens
//         at the server's pace, before its start point.
//   LV-4  THE PAGE (headless Chrome, the real client, the same server answers): the hunt
//         draws, no page error, and the frame loop holds budget against the frozen sim
//         (prototypes/hunt-sim) measured the same way.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-5, step "Hunt scene, live envelope"):
//  The live hunt from a REAL post-rebuild envelope (the v0.2.7 P0): a read alone draws the
//  hero and the pose's monsters, windows at the player door's cadence play with no jump and
//  no burst, regen reads per second. The page half (frame budget vs the sim) runs in in-page.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { HARNESS as LIVE_H } from './hunt-live.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { judgeMutants } from './_mutant-batch.mjs';
import { mutantShard } from './_mutant-shard.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = sourceQuery(ROOT);
const LIVE = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/hunt-envelope-live.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const BUDGET = Object.freeze({ speedSlack: 1.05, frameStepTiles: 0.1, lagMs: 2100, maxStepTiles: 0.5, maxEventSpreadMs: 100, gapMedianMs: 25, simBusyFactor: 1.25, simBusySlackMs: 2 });
const TRAVEL_MS = 20000;   // the server's travel time to Mill Cellar (hr_hunt_travel), as the session states it

/* The Node rules are timed on two packs that come back, so both halves (the server here and the client under test) run the practice Cellar
   (tests/hunt-live.mjs practiceTree): the real one is a lesson of five rooms, and a party's is one boss. The page rules open the real tree. */
const PLAY = LIVE_H.practiceTree();
cpSync(join(ROOT, 'assets', 'world'), join(PLAY, 'assets', 'world'), { recursive: true });
process.on('exit', () => rmSync(PLAY, { recursive: true, force: true }));

async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href + V);
  await (await u('src/hunt-view/pack-door.js')).loadPacks();   // the packs at rest, in before the first frame
  return {
    C: await u('src/session/character-session.js'),
    CFG: await u('src/session/config.js'),
    HSX: await u('src/session/hunt-sections.js'),
    CSX: await u('src/session/character-sections.js'),
    HUB: await u('src/shell/widgets/vitals-hub.js'),
    PP: await u('src/shell/widgets/party-panel.js'),
    S: await u('src/hunt-view/scene.js'),
    TL: await u('src/hunt-view/timeline.js'),
    B: await u('src/world/core/book.js'),
    W: await u('src/world/worn-sets.js'),
    SETS: await u('src/data/world/atlas-sets.js'),
    ROLES: await u('src/data/hunt-roles.js'),
    GRID: await u('src/core/hunt/grid.js'),
    HG: await u('src/core/hunt-ground.js'),
    AB: await u('src/shell/widgets/action-bar.js'),
    BB: await u('src/shell/widgets/boss-bar.js'),
    HUDP: await u('src/shell/hud-predict.js'),
    WS: await u('src/core/hunt/world-state.js'),
    LE: await u('src/hunt-view/live-engine.js'),
    ITEMS: (await u('src/data/items.js')).ITEMS,
    MONSTERS: (await u('src/data/monsters.js')).MONSTERS,
    base,
  };
}

function bookOf(M) {
  const manifests = {};
  for (const set of M.SETS.ATLAS_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8')));
  return M.B.createBook(manifests);
}

/* The character's envelope for a hunt entered at `enteredMs` (its first boundary `fromMs`), its party listing `heroes`. */
function envFor(nowMs, enteredMs, heroes, fromMs) {
  const e = clone(LIVE);
  e.now = new Date(nowMs).toISOString();
  e.hunt.pose = null;
  e.hunt.hero.unit = null;
  e.hunt.session.entered_at = new Date(enteredMs).toISOString();
  e.hunt.session.hunt_from = new Date(fromMs ?? enteredMs + TRAVEL_MS).toISOString();
  e.party.members = heroes.map((h, i) => Object.assign(clone(LIVE.party.members[0]), { seat: i, unit: h.unit, name: h.name, weapon: h.weapon }));
  e.party.self = heroes[0].unit; e.party.leader = heroes[0].unit; e.party.max = heroes.length;
  return e;
}

/* A watched run: Enter at T0 - travelMs (default TRAVEL_MS), the instance's first boundary at T0; the
   server answers the polls as the edge does (hunt-settle.js: not_due with no start point until the
   first boundary, a start point below the floor, a commit with its check past it). `opt`:
     travelMs    how long before the first boundary Enter was pressed
     viewer      whose start point the session is sent (the viewed member; default the first)
     otherFirst  another member's client settles the instance as soon as the floor allows, so this
                 session's polls only ever get start points (live v0.2.20: the leader's tab froze)
     frames      with otherFirst: each of those settles also reaches this session as a pushed frame, the
                 whole character at the commit (2026-12-25-frame-push-revive.sql; never a start point)
     clears      a cleared timer never fires (the browser's clearTimeout); off, a cleared one still fires
     latencyMs   every hr-accrue answer lands this long after the ask (live: 0.7-1.0 s)
     seedless    (n) => true: the n-th hr-accrue answer brings no start point and no commit (a
                 refused or replayed settle: about half the answers on live v0.2.21)
     rpc         (name, args) => answer: an intent answered by the test (LV-14), else a read
     hold        [from, to] server ms: no poll answers (the network is gone)
     pause       [from, to] server ms: the frame loop stops (a background tab)
     switchAt    [from, to] server ms: another character is viewed. Its World pane is unmounted (no frame,
                 no engine step; the polls go on) and mounted again at `to`: the scene is the one each
                 mount takes from scene.js liveSceneOf, as src/world/world-boot.js does
     unview      [from, to] server ms: ANOTHER HERO IS VIEWED (AccountSession.view): this session is told
                 setViewed(false) (no live view, a plain read a minute), the hero now viewed settles the
                 instance each time the floor allows and every settle reaches this session as a pushed
                 frame carrying the stored world's pose; at `to` it is viewed again (setViewed(true)) and
                 its pane is mounted again (Andy #65, "freezing/catchup sprinting and jumping when toggling")
     quietBefore with unview: the hero viewed meanwhile settles nothing this long before `to` (its first ask lands a commit)
     hunt        the ground the server plays (default Mill Cellar; the members' huntId must name it)
     people      the party_people section (seat -> user, slot); peers: the account's other sessions
     outfits     { seat: outfit }: the party section's member `outfit` ({ id, colors }) by seat
     pane        () => { book, wear }: the art of the World pane showing the hunt now, read at each frame's mount (LV-61; default every set in)
     fps         frames drawn per second (default 60; a long hunt draws fewer to stay quick)
     apart       (on) => void: puts another build's rows in, and back, round each server commit (LV-46)
     tamper      (body) => void: every hr-accrue answer's body, changed in place before the session reads it (LV-28)
     onStale     told when the session asks the server link's stale() (LV-28: the reload banner's check)
     env         (e) => void: every envelope the server answers, changed in place before it is sent (LV-43)
     posed       every envelope carries the stored world's pose, as hr_state_of's do (LV-43c)
     clock       the main-thread clock a live catch-up slice is measured on (LV-29; default performance.now)
     leaving     { at, leaveAt } (server ms): the second member presses Leave at `at` and goes at `leaveAt` (hr_hunt_leave)
     fresh       a party-mate's save lands just before this session is handed a start point, so it names the world of that instant
     gate        another rule for what an ask gets than the edge's askOf (LV-39's control)
     confirms    a `confirm` or `end` ask is answered by the edge's own rules (hunt-settle.js flushDue, lookDue): checked unless something in it must
                 be saved (LV-44b); off, every ask past the floor saves
     asks        (body, serverMs) => void: every hr-accrue ask as it is sent (LV-44b)
     mate        (serverMs) => true: another member's client saves the instance now (LV-44b)
     lost        (serverMs) => true: an ask sent now is lost, nothing saved (LV-44b) */
/* The hunt section's pose of the instance's stored world (hr_state_of hunt.pose: its units at the last commit). */
function poseOf(LM, inst) {
  const w = LM.WS.decodeStored(JSON.parse(inst.world));
  return { at_ms: inst.settled_to_ms, world_swing: inst.world_swing, units: (w ? w.units : []).map((u) => ({ u: u.id, x: u.x, y: u.y, hp: u.hp, hp_max: u.maxHp,
    side: u.side === 'hero' ? 'hero' : 'monster', alive: u.alive, ...(u.side === 'hero' ? {} : { kind: u.kind, boss: false }) })) };
}

async function playLive(M, LM, book, mis, spanMs, onFrame, opt) {
  const o = opt || {};
  const T0 = LIVE_H.T0;
  const srv = LIVE_H.server(LM, mis, o.hunt ? { hunt: o.hunt } : undefined);
  /* both sides share the engine's modules here: another build's rows stand only while the server fights */
  if (o.apart) { const fight = srv.commit; srv.commit = (to) => { o.apart(true); try { return fight(to); } finally { o.apart(false); } }; }
  const OFF = 3000000;
  const entered = T0 - (o.travelMs ?? TRAVEL_MS);
  const viewer = o.viewer || mis[0].user;
  const clock = { t: entered - OFF };
  const heroes = () => mis.map((m, i) => ({ unit: m.unitId ?? (i === 0 ? null : null), name: 'Hero ' + (i + 1), weapon: 'sword' }));
  let version = LIVE.version, lastCommit = T0;
  const windows = new WeakSet();
  const env = () => {
    const e = Object.assign(envFor(clock.t + OFF, entered, heroes(), T0), { version: ++version }, o.people ? { party_people: clone(o.people) } : null);
    for (const m of e.party.members) if (o.outfits && o.outfits[m.seat]) m.outfit = clone(o.outfits[m.seat]);
    /* `unview`: the hunt section's pose is the stored world's (hr_state_of: the instance at its last commit) */
    if ((o.unview || o.fresh || o.posed) && srv.inst.world) e.hunt.pose = poseOf(LM, srv.inst);
    if (o.env) o.env(e);
    return e;
  };
  const late = [];
  const wait = (body) => (o.latencyMs ? new Promise((r) => late.push({ at: clock.t + o.latencyMs, r, body })) : body);
  const server = {
    /* `rpc` (name, args) => answer or undefined: an intent the test answers itself (LV-14), else a read */
    rpc: async (name, args) => (o.rpc && o.rpc(name, args)) || { ok: true, body: env() },
    accrue: async (ask) => { const n = asked++; if (o.asks) o.asks(ask, clock.t + OFF);
      if (o.lost && o.lost(clock.t + OFF)) return wait({ ok: false, status: 0, body: null });
      const a = o.seedless && o.seedless(n) ? { ok: true, body: Object.assign(env(), { accrued: false, settled: false, reason: 'replayed' }) } : answer(ask);
      if (o.tamper) o.tamper(a.body);
      return wait(a); },
    stale: () => { if (o.onStale) o.onStale(); },
  };
  let asked = 0;
  const answer = (ask) => {
    {
      const s = clock.t + OFF;
      const start = (reason) => ({ ok: true, body: Object.assign(env(), { accrued: false, settled: false, reason, hunt_live: clone(srv.live(viewer)) }) });
      /* what the edge does with an ask now is the edge's own rule (hunt-settle.js askOf); `gate` plays another (LV-39's control) */
      const leave = o.leaving && s >= o.leaving.at ? o.leaving.leaveAt : null;
      const gate = (o.gate || LM.HS.askOf)({ nowMs: s, fromMs: s <= srv.inst.settled_to_ms ? srv.inst.settled_to_ms : lastCommit, minMs: LM.HS.HUNT_SETTLE_MIN_MS, enabled: true, members: [{ session: { leave_at_ms: leave, change_at_ms: null } }], ...(o.confirms ? { end: !!ask && ask.confirm === 'end' } : null) });
      if (o.fresh && gate !== 'settle' && s > T0 && s - lastCommit > 1500) { srv.commit(s); lastCommit = s; }
      if (gate === 'early') return srv.inst.world && !o.gate ? start('not_due') : { ok: true, body: Object.assign(env(), { accrued: false, settled: false, reason: 'not_due' }) };
      const p = o.confirms && ask && (gate === 'look' || (gate === 'settle' && ask.confirm === true)) ? srv.peek(s) : null;
      if (p && (gate === 'look' ? !LM.HS.lookDue(p.out) : LM.HS.flushDue({ pending: false, fromMs: srv.inst.settled_to_ms, toMs: s, endMs: s }, p.out) === null)) {
        return { ok: true, body: Object.assign(env(), { accrued: false, settled: false, reason: 'confirmed', hunt_server_now_ms: s, hunt_check: p.check }) };
      }
      if (gate === 'settle' || p) {
        const c = srv.commit(s);
        lastCommit = s;
        if (c) { windows.add(c.tl.hunt_track); return { ok: true, body: Object.assign(env(), { accrued: true, settled: true, hunt_check: c.check }, c.tl) }; }
      }
      return start('below_min_span');
    }
  };
  const timers = [];
  /* `clears`: a cleared timer is dropped, as the browser's clearTimeout does (LV-26 counts asks; the other rules
     keep the run they were measured on, where a cleared timer still fires) */
  const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server,
    setTimer: (fn, ms) => { timers.push({ fn, at: clock.t + ms }); return timers.length; },
    clearTimer: (id) => { if (o.clears && Number.isInteger(id) && id >= 1) timers[id - 1] = null; }, now: () => clock.t, clock: o.clock });
  await cs.load();
  /* ONE POSITION SOURCE: a server window played into the timeline while a prediction exists (running,
     or out of seeds and waiting for its restart) is a second source writing the prediction's units. */
  const ingest = cs.timeline.ingest;
  /* NOTHING PLAYED LATE: a batch whose steps lie more than two swings behind the server's clock is the
     past drawn at once (a restart from an older commit fed swing by swing: the jump catchUp eases). */
  const sources = { foreign: 0, past: 0 };
  cs.timeline.ingest = (b, t) => {
    if (b && windows.has(b.track) && (cs.live.running() || cs.live.stalled())) sources.foreign++;
    const now = cs.timeline.serverNowAt(t);
    if (b && Array.isArray(b.track) && now !== null && b.track.some((st) => st.atMs < now - 2 * LM.CB.tickMs)) sources.past++;
    return ingest(b, t);
  };
  const mount = () => M.S.liveSceneOf(cs, Object.assign({ key: 'mill_cellar|live', book, peers: o.peers }, o.pane ? o.pane() : null));
  let scene = o.switchAt || o.unview || o.pane ? mount() : M.S.createHuntScene({ timeline: cs.timeline, book, read: () => M.S.readHunt(cs, o.peers) });
  const played = [];
  cs.timeline.subscribe((ev) => { played.push(ev.atMs); if (!o.switchAt && !o.unview && !o.pane) scene.onEvent(ev, cs.now()); });
  let away = false, quiet = false;
  for (let s = entered; s < T0 + spanMs; s += 1000 / (o.fps || 60)) {
    clock.t = s - OFF;
    /* `unview` [from, to]: another hero is viewed; this one goes quiet and is viewed again at `to` */
    const unviewed = !!o.unview && s >= o.unview[0] && s < o.unview[1];
    if (o.leaving && s >= o.leaving.at && mis.length > 1) {
      mis[1].huntSession.leaveAtMs = o.leaving.leaveAt;
      if (mis[1].unitId === null && mis[1].huntSession.swingIndex > 0) mis.splice(1, 1);   // its hunt ended: the database's read no longer hands it to the engine
    }
    if (unviewed && !quiet) { quiet = true; cs.setViewed(false); }
    if (!unviewed && quiet) { quiet = false; cs.setViewed(true); scene = mount(); }
    if ((o.otherFirst || (unviewed && !(o.quietBefore && s >= o.unview[1] - o.quietBefore))) && s > T0 && s - lastCommit >= 15000) {
      srv.commit(s); lastCommit = s;
      if (o.frames || unviewed) { const e = env(); cs.onFrame({ t: 'state', frame: e.version, env: e }); await new Promise((r) => setImmediate(r)); }
    }
    if (o.mate && s > T0 && o.mate(s)) { srv.commit(s); lastCommit = s; }
    /* `hold` [from, to] (server ms): the network is gone; no poll answers until it returns */
    const held = o.hold && s >= o.hold[0] && s < o.hold[1];
    for (let i = 0; i < late.length; i++) if (late[i] && late[i].at <= clock.t) { const l = late[i]; late[i] = null; l.r(l.body); for (let k = 0; k < 4; k++) await new Promise((r) => setImmediate(r)); }
    for (let i = 0; i < timers.length && !held; i++) {
      if (timers[i] && timers[i].at <= clock.t) { const t = timers[i]; timers[i] = null; t.fn(); await new Promise((r) => setImmediate(r)); }
    }
    /* an intent the test sent (`rpc`) is answered and re-read on the frame it lands, as a browser would */
    if (o.rpc) for (let k = 0; k < 4; k++) await new Promise((r) => setImmediate(r));
    /* `pause` [from, to] (server ms): the frame loop stops (a background tab: no frame, no engine step) */
    if (o.pause && s >= o.pause[0] && s < o.pause[1]) continue;
    if (o.switchAt && s >= o.switchAt[0] && s < o.switchAt[1]) { away = true; continue; }
    if (unviewed) continue;
    if (o.pane) await new Promise((r) => setImmediate(r));   // a set that landed joins the book between frames, as in a browser
    if (away || o.pane) { away = false; scene = mount(); }   // viewed again: a new pane, the character's scene
    cs.liveAdvance(clock.t);
    /* a catch-up still running in slices: the last frame stays on screen (world-boot.js liveState), nothing is drawn */
    if (typeof cs.liveLink.catchingUp === 'function' && cs.liveLink.catchingUp()) continue;
    const back = cs.takeReseeded(); if (back) scene.revive(back, clock.t);
    played.length = 0;
    cs.timeline.advance(clock.t);
    onFrame({ s, f: scene.frame(clock.t), cs, played, T0, entered, mis, sources, srv, scene });
  }
  return cs;
}

/* An element as a widget's patch writes it: its text, classes, attributes, and a child per selector asked for. */
function stubEl() {
  const kids = new Map(), at = new Map(), cl = new Set(), st = new Map();
  return { textContent: '', innerHTML: '', hidden: false, classList: { contains: (c) => cl.has(c), toggle(c, on) { if (on) cl.add(c); else cl.delete(c); } },
    style: { getPropertyValue: (k) => st.get(k) || '', setProperty(k, v) { st.set(k, v); }, removeProperty(k) { st.delete(k); } },
    hasAttribute: (k) => at.has(k), getAttribute: (k) => (at.has(k) ? at.get(k) : null), setAttribute: (k, v) => at.set(k, v), removeAttribute: (k) => at.delete(k),
    querySelector(s) { if (!kids.has(s)) kids.set(s, stubEl()); return kids.get(s); } };
}

async function nodeRules(M) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + ': ' + msg); };
  const book = bookOf(M);
  const LM = await LIVE_H.load(PLAY);

  { // LV-0
    const clock = { t: 50000 };
    const server = { rpc: async () => ({ ok: true, body: clone(LIVE) }), accrue: async () => ({ ok: true, body: { ok: true, accrued: false } }) };
    const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server, setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
    await cs.load();
    const scene = M.S.createHuntScene({ timeline: cs.timeline, book, read: () => M.S.readHunt(cs) });
    clock.t += 1000; cs.timeline.advance(clock.t);
    const f = scene.frame(clock.t);
    const heroPose = LIVE.hunt.pose.units.find((u) => u.side === 'hero');
    const mons = LIVE.hunt.pose.units.filter((u) => u.side === 'monster');
    ok('LV-0', f.hero && Math.round(f.hero.x) === heroPose.x && Math.round(f.hero.y) === heroPose.y, `after hr_load alone the hero is not at its pose tile (${JSON.stringify(f.hero && [f.hero.x, f.hero.y])})`);
    const living = mons.filter((p) => p.alive !== false), corpses = mons.filter((p) => p.alive === false);
    ok('LV-0', corpses.length > 0, 'CONTROL: the fixture pose lists no dead monster (the stand-up case cannot be checked)');
    ok('LV-0', living.every((p) => f.units.some((d) => d.unit === p.u)), `the pose's living monsters are not drawn (${f.units.length} of ${living.length})`);
    const stood = corpses.filter((p) => f.units.some((d) => d.unit === p.u && !d.under));
    ok('LV-0', stood.length === 0, `a monster the pose lists dead is drawn standing (${stood.map((p) => p.u + ' ' + p.kind).join(', ')}): a corpse stood up with an empty bar`);
  }

  { // LV-1, LV-2, LV-5
    const delay = M.CFG.SESSION_CONFIG.liveDelayMs;
    let firstDrawn = null, travelWalks = 0, travelPlate = 0, travelFrames = 0, firstMove = null, prev = null, maxStep = 0, maxSpeed = 0, maxBurst = 0, empty = 0, frames = 0;
    const kinds = new Set(); let bars = 0, badBars = 0, unnamed = 0, liveDelay = null;
    /* NOTHING RUNS ON THE SPOT: unit -> { x, y, since } (the client instant it was last drawn somewhere else), and the walk frames drawn on a held spot */
    const held = new Map(), onTheSpot = [];
    const warn = console.warn; console.warn = () => { unnamed++; };
    try {
      await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)], 120000, ({ s, f, cs, played, T0, entered }) => {
        const h = f.hero;
        if (h && firstDrawn === null) firstDrawn = s - entered;
        if (s < T0 - 200) {
          travelFrames++;
          if (h && h.anim === 'walk') travelWalks++;
          if (h && h.plate && /^Walking to Mill Cellar \(\d+s\)$/.test(h.plate.text)) travelPlate++;
          return;
        }
        if (s < T0) return;
        for (const d of (h ? [h] : []).concat(f.units)) {
          const p = held.get(d.unit);
          if (!p || p.x !== d.x || p.y !== d.y) held.set(d.unit, { x: d.x, y: d.y, since: s });
          else if (d.anim === 'walk' && s - p.since > LM.TUNE.stepMs && onTheSpot.length < 5) onTheSpot.push({ unit: d.unit, id: d.id, at: [d.x, d.y], heldMs: Math.round(s - p.since) });
        }
        if (liveDelay === null && cs.live.running()) liveDelay = cs.timeline.delayMs();
        if (!h) { empty++; return; }
        frames++;
        if (prev && h.unit === prev.unit) {
          const st = Math.hypot(h.x - prev.x, h.y - prev.y);
          maxStep = Math.max(maxStep, st);
          maxSpeed = Math.max(maxSpeed, st * 60);   // tiles per second (frames 1/60 s apart)
          if (st > 1e-6 && firstMove === null) firstMove = s - T0;
        }
        prev = h;
        const spread = played.length ? Math.max(...played) - Math.min(...played) : 0;
        maxBurst = Math.max(maxBurst, spread);
        for (const d of f.units) {
          kinds.add(d.id);
          if (d.bar !== undefined && d.bar !== null) {
            bars++;
            const hp = cs.timeline.hpAt(d.unit, cs.now());
            if (!hp || !(d.bar > 0) || Math.abs(d.bar - hp.hp / hp.maxHp) > 1e-9) badBars++;
          }
        }
      });
    } finally { console.warn = warn; }
    ok('LV-1', firstDrawn !== null && firstDrawn <= 1000, `after Enter the hero was first drawn ${firstDrawn} ms after (budget 1000)`);
    ok('LV-1', travelFrames > 0 && travelWalks === 0, `the hero ran on the spot at the entrance: its walk played in ${travelWalks} of ${travelFrames} travel frames, standing still`);
    ok('LV-1', onTheSpot.length === 0, `a unit played its walk on a spot it held longer than a sub-step (${LM.TUNE.stepMs} ms): ${JSON.stringify(onTheSpot)}`);
    ok('LV-1', travelPlate >= travelFrames * 0.9, `the travel line showed in ${travelPlate} of ${travelFrames} travel frames`);
    ok('LV-2', liveDelay !== null && liveDelay <= delay, `the live view plays ${liveDelay} ms behind (want <= ${delay})`);
    ok('LV-2', firstMove !== null && firstMove <= 1000, `the hero first moved ${firstMove} ms after the engine started (budget 1000)`);
    ok('LV-2', empty === 0, `${empty} frame(s) after the engine started drew no hero`);
    ok('LV-2', maxStep <= BUDGET.maxStepTiles, `a frame moved the hero ${maxStep.toFixed(2)} tiles (budget ${BUDGET.maxStepTiles})`);
    /* DRAWN AT ITS OWN SPEED (live v0.2.20 "choppy"): every step rolls at the engine's speed, a diagonal
       too, and the first step is never cut across two tiles (was 4.5 tiles/s on diagonals, 9.1 at the start). */
    const heroSpeed = M.ROLES.HUNT_ROLES.tank.speed / 1000;
    ok('LV-2', maxSpeed <= heroSpeed * BUDGET.speedSlack, `the hero was drawn at ${maxSpeed.toFixed(2)} tiles/s (its speed ${heroSpeed}, budget x${BUDGET.speedSlack})`);
    ok('LV-2', maxBurst <= BUDGET.maxEventSpreadMs, `one frame played ${maxBurst} ms of events at once (a burst)`);
    ok('LV-5', unnamed === 0, `${unnamed} unit(s) had no sprite (drawn as nothing; was a brown stub box)`);
    ok('LV-5', kinds.size >= 2, `only ${[...kinds].join(', ')} monsters were drawn`);
    ok('LV-5', bars > 0 && badBars === 0, `${badBars} of ${bars} monster bars were not the HP at the instant shown`);
    console.log(`  LV-1/2 live: drawn ${firstDrawn} ms after Enter, walking in ${travelWalks} travel frames (travel line ${travelPlate}/${travelFrames}); engine start -> first move ${firstMove} ms; ${frames} frames, max step ${maxStep.toFixed(3)} tiles (${maxSpeed.toFixed(2)} tiles/s), widest event frame ${maxBurst} ms, delay ${liveDelay} ms; monsters ${[...kinds].join('/')}, ${bars} bars`);
  }

  { // LV-6
    const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
    let frames = 0, both = 0, heroCount = 0;
    await playLive(M, LM, book, mis, 60000, ({ s, f, T0, cs }) => {
      if (s < T0 + 2000) return;
      frames++;
      const heroIds = cs.live.heroUnits().map((x) => x.unit);
      heroCount = heroIds.length;
      const drawn = new Set([f.hero && f.hero.unit, ...f.units.map((d) => d.unit)]);
      if (heroIds.every((u) => u !== null && drawn.has(u))) both++;
      else if (process.env.HR_DEBUG && frames % 300 === 0) console.log('    missing', s - T0, JSON.stringify(heroIds), [...drawn].join(','));
    });
    ok('LV-6', frames > 0 && both === frames && heroCount === 2, `both party heroes were drawn in ${both} of ${frames} frames`);
  }

  { // LV-7 START: Enter 1.5 s before the instance's first boundary (a party join, a quick re-enter): the
    // floor answers not_due until it; the live engine must still start within a second of the boundary
    // (v0.2.20 gave up after two asks and played the hunt a whole poll late, or never live).
    let started = null, moved = null, prev = null;
    await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)], 20000, ({ s, f, cs, T0 }) => {
      if (s < T0) return;
      if (started === null && cs.live.running()) started = Math.round(s - T0);
      const h = f.hero;
      if (h && prev && moved === null && Math.hypot(h.x - prev.x, h.y - prev.y) > 1e-6) moved = Math.round(s - T0);
      prev = h;
    }, { travelMs: 1500 });
    console.log(`  LV-7 start: engine ${started} ms and hero moving ${moved} ms after the first boundary (Enter 1.5 s before it)`);
    ok('LV-7', started !== null && started <= 1000 && moved !== null && moved <= 1000,
      `entered 1.5 s before the first boundary, the live engine started ${started} ms and the hero moved ${moved} ms after it (budget 1000)`);
  }

  { // LV-8 A PARTY VIEWED IN TURN, the viewer's client never landing the settle (another member's
    // client settles first, so this session only ever gets start points): for EACH member as the viewer,
    // the prediction never falls behind the server's clock (no freeze) and no unit moves more than a
    // frame's walk in one frame (no teleport). v0.2.20: the leader's tab froze, then jumped.
    const mis = () => [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
    for (const viewer of ['a', 'b']) {
      let lag = 0, stalled = 0, jump = 0, frames = 0; const prev = new Map();
      await playLive(M, LM, book, mis(), 70000, ({ s, f, cs, T0 }) => {
        if (s < T0 + 1000) return;
        frames++;
        const now = cs.timeline.serverNowAt(cs.now());
        if (!cs.live.running()) stalled++;
        else lag = Math.max(lag, now - cs.live.nextAt());
        for (const d of [f.hero, ...f.units]) {
          if (!d || d.under) continue;
          const q = prev.get(d.unit);
          if (q) jump = Math.max(jump, Math.hypot(d.x - q.x, d.y - q.y));
          prev.set(d.unit, { x: d.x, y: d.y });
        }
      }, { viewer, otherFirst: true });
      console.log(`  LV-8 viewer ${viewer} (another client settles first): ${frames} frames, ${stalled} stalled, engine lag max ${Math.round(lag)} ms, largest frame step ${jump.toFixed(3)} tiles`);
      ok('LV-8', frames > 0 && stalled === 0 && lag <= BUDGET.lagMs, `viewer ${viewer}: the prediction stalled ${stalled} frame(s) and fell ${Math.round(lag)} ms behind the server (budget ${BUDGET.lagMs})`);
      ok('LV-8', jump <= BUDGET.frameStepTiles, `viewer ${viewer}: a frame moved a unit ${jump.toFixed(2)} tiles (budget ${BUDGET.frameStepTiles})`);
    }
  }

  { // LV-10 A RESUME NEVER TELEPORTS: the network drops for 40 s and the prediction runs out of seeds and
    // stands. (own) The viewer's own settle ends the outage while the prediction waits: that commit's
    // window (the past 40 s) must not be played into the units the prediction draws, a SECOND POSITION
    // SOURCE (v0.2.20 fed it as the server-paced view and the hero bounced). (other) Another client kept
    // settling through the outage, so the restart's start point is from an older commit, behind the
    // clock: its missed swings are run unplayed and every unit eases on (timeline.js T8), never jumps.
    for (const other of [false, true]) {
      let stalled = 0, after = 0, jump = 0, frames = 0, foreign = 0, past = 0; const prev = new Map();
      const warn = console.warn; console.warn = () => {};
      try {
        await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)], 70000, ({ s, f, cs, T0, sources }) => {
          foreign = sources.foreign; past = sources.past;
          if (s < T0 + 1000) return;
          if (!cs.live.running()) stalled++;
          const back = s >= T0 + 50000;
          if (back) frames++;
          for (const d of [f.hero, ...f.units]) {
            if (!d || d.under) continue;
            const q = prev.get(d.unit);
            if (q && back) { const st = Math.hypot(d.x - q.x, d.y - q.y); jump = Math.max(jump, st); if (st > BUDGET.maxStepTiles) after++; }
            prev.set(d.unit, { x: d.x, y: d.y });
          }
        }, { hold: [LIVE_H.T0 + 10000, LIVE_H.T0 + 50000], otherFirst: other });
      } finally { console.warn = warn; }
      const tag = other ? 'other' : 'own';
      console.log(`  LV-10 (${tag}) resume after a 40 s outage: ${stalled} stalled frame(s) during it; after it ${frames} frames, largest frame step ${jump.toFixed(3)} tiles, ${foreign} server window(s) played over the prediction, ${past} batch(es) of the past played late`);
      ok('LV-10', past === 0, `(${tag}) ${past} batch(es) of steps more than two swings old were played (the past drawn at once)`);
      ok('LV-10', stalled > 0, `(${tag}) CONTROL: a 40 s outage never ran the look-ahead dry`);
      ok('LV-10', foreign === 0, `(${tag}) ${foreign} server window(s) were played into the timeline while a prediction existed (a second position source)`);
      ok('LV-10', frames > 0 && jump <= BUDGET.maxStepTiles, `(${tag}) after the outage a frame moved a unit ${jump.toFixed(2)} tiles (${after} frame step(s) over ${BUDGET.maxStepTiles}: a teleport)`);
    }
  }

  { // LV-9 ONE HUNT AT A TIME: Mill Cellar, back to town, then the Millrace Sewer on the SAME session. No
    // unit of the second hunt is drawn on a tile its ground cannot be walked on, and none slides across the
    // map in one frame (v0.2.20: the last hunt's units, ids restarting at 1, stood in the new ground's walls).
    const T0 = LIVE_H.T0, T1 = T0 + 40000, OFF = 3000000;
    const A = LIVE_H.server(LM, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)]);
    const misB = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)];
    misB[0].huntSession = Object.assign({}, misB[0].huntSession, { id: 's-b', instanceId: 'i-b', huntFromMs: T1, nextSwingAtMs: T1 });
    const Bs = LIVE_H.server(LM, misB, { hunt: 'millrace_sewer', id: 'i-b', t0: T1 });
    const grid = LM.HG.huntGroundOf('millrace_sewer').grid;
    const clock = { t: T0 - OFF }; let version = LIVE.version;
    const phase = () => { const s = clock.t + OFF; return s < T0 + 30000 ? 'A' : s < T1 ? 'town' : 'B'; };
    const env = () => {
      const e = clone(LIVE); e.version = ++version; e.now = new Date(clock.t + OFF).toISOString();
      const p = phase();
      if (p === 'town') { e.hunt = null; return e; }
      const srv = p === 'A' ? A : Bs;
      e.hunt.pose = null; e.hunt.hero.unit = null; e.hunt.hunt_id = srv.inst.hunt; e.hunt.session_id = e.hunt.session.id = 'sess-' + p;
      e.hunt.session.hunt_from = new Date(p === 'A' ? T0 : T1).toISOString();
      e.party.members = [Object.assign(clone(LIVE.party.members[0]), { seat: 0, unit: null })]; e.party.self = null; e.party.leader = null;
      return e;
    };
    const last = { A: T0, B: T1 };
    const server = {
      rpc: async () => ({ ok: true, body: env() }),
      accrue: async () => {
        const s = clock.t + OFF, p = phase();
        if (p === 'town') return { ok: true, body: Object.assign(env(), { accrued: false }) };
        const srv = p === 'A' ? A : Bs;
        if (s <= srv.inst.settled_to_ms) return { ok: true, body: Object.assign(env(), { accrued: false, settled: false, reason: 'not_due' }) };
        if (s - last[p] >= 15000) { const c = srv.commit(s); last[p] = s; if (c) return { ok: true, body: Object.assign(env(), { accrued: true, settled: true, hunt_check: c.check }, c.tl) }; }
        return { ok: true, body: Object.assign(env(), { accrued: false, settled: false, reason: 'below_min_span', hunt_live: srv.live('a') }) };
      },
    };
    const timers = [];
    const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server,
      setTimer: (fn, ms) => { timers.push({ fn, at: clock.t + ms }); return timers.length; }, clearTimer: () => {}, now: () => clock.t });
    await cs.load();
    let scene = null, off = null, was = null, frames = 0, walled = 0, first = null, jump = 0; let prev = new Map();
    const warn = console.warn; console.warn = () => {};
    try {
      for (let s = T0; s < T1 + 20000; s += 1000 / 60) {
        clock.t = s - OFF;
        const p = phase();
        if (p !== was) { was = p; if (p !== 'A') { await cs.hello(); await new Promise((r) => setImmediate(r)); } if (off) off(); scene = null; prev = new Map(); }
        for (let i = 0; i < timers.length; i++) if (timers[i] && timers[i].at <= clock.t) { const t = timers[i]; timers[i] = null; t.fn(); await new Promise((r) => setImmediate(r)); }
        if (p === 'town') continue;
        if (!scene) { const sc = M.S.createHuntScene({ timeline: cs.timeline, book, read: () => M.S.readHunt(cs) }); scene = sc; off = cs.timeline.subscribe((ev) => sc.onEvent(ev, cs.now())); }
        cs.liveAdvance(clock.t);
        const back = cs.takeReseeded(); if (back) scene.revive(back, clock.t);
        cs.timeline.advance(clock.t);
        const f = scene.frame(clock.t);
        if (p !== 'B') continue;
        frames++;
        for (const d of [f.hero, ...f.units]) {
          if (!d || d.under || d.unit < 0) continue;
          if (!M.GRID.walkable(grid, Math.round(d.x), Math.round(d.y))) { walled++; if (!first) first = d.unit + '@' + d.x.toFixed(1) + ',' + d.y.toFixed(1); }
          const q = prev.get(d.unit); if (q) jump = Math.max(jump, Math.hypot(d.x - q.x, d.y - q.y));
          prev.set(d.unit, { x: d.x, y: d.y });
        }
      }
    } finally { console.warn = warn; }
    console.log(`  LV-9 second hunt (Sewer after Cellar): ${frames} frames, ${walled} unit-frame(s) on a blocked tile${first ? ' (first ' + first + ')' : ''}, largest frame step ${jump.toFixed(3)} tiles`);
    ok('LV-9', frames > 0 && walled === 0, `the second hunt drew ${walled} unit-frame(s) on tiles its ground cannot be walked on (first ${first})`);
    ok('LV-9', jump <= BUDGET.frameStepTiles, `the second hunt moved a unit ${jump.toFixed(2)} tiles in one frame (budget ${BUDGET.frameStepTiles})`);
  }

  { // LV-11 THE LOOK-AHEAD KEPT FULL: a party member's view whose answers half the time bring no seeds (live
    // v0.2.21: 8 of 18 hr-accrue answers led to hr_load; the prediction ran dry and stood for seconds, about
    // once a minute) with real latency. The session asks before the seeds run out: no frame waits for them,
    // and it asks at most about twice as often as the ordinary poll.
    const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
    let frames = 0, dry = 0, asks = 0;
    await playLive(M, LM, book, mis, 120000, ({ s, cs, T0 }) => {
      if (s < T0 + 2000) return;
      frames++;
      if (cs.live.stalled()) dry++;   // a prediction that ran and then ran out of seeds
    }, { viewer: 'a', otherFirst: true, latencyMs: 850, seedless: (n) => { asks = n + 1; return 'SNNSSSSNSNNSSSNSNN'[n % 18] === 'N'; } });
    const cap = Math.ceil((120000 / M.CFG.SESSION_CONFIG.huntPollMs) * 2) + 4;
    console.log(`  LV-11 half the answers seedless, 850 ms latency: ${frames} frames, ${dry} with the prediction out of seeds, ${asks} asks in 120 s (cap ${cap})`);
    ok('LV-11', frames > 0 && dry === 0, `the prediction ran out of seeds for ${dry} of ${frames} frames (the hunt stood still, then caught up)`);
    ok('LV-11', asks <= cap, `the view asked ${asks} times in 120 s (cap ${cap})`);
  }

  { // LV-26 PUSHED FRAMES COST THE WATCHED HUNT NOTHING (lane a-client-load, v0.2.38 frames): a party member's
    // client settles first and each of its settles also reaches this session as a frame (the whole character, never
    // a start point or a commit). The frame defers the plain re-read it repeats; the live view still asks for the
    // seeds no frame carries. Against the same run with no frames: the prediction never runs out of seeds, and the
    // session asks the engine and reads the character no more often (measured 10-24: 9 asks and 2 reads in 120 s
    // either way). The harness drops a cleared timer here (`clears`), as the browser does.
    const mis = () => [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
    const run = async (frames) => {
      let n = 0, dry = 0, asks = 0, reads = 0, liveAt = null;
      await playLive(M, LM, book, mis(), 120000, ({ s, cs, T0 }) => {
        if (liveAt === null && cs.live.running()) liveAt = Math.round(s - T0);
        if (s < T0 + 2000) return;
        n++;
        if (cs.live.stalled()) dry++;
      }, { viewer: 'a', otherFirst: true, frames, clears: true, latencyMs: 850, seedless: (k) => { asks = k + 1; return false; },
        rpc: (name) => { if (name === 'hr_load') reads++; return undefined; } });
      return { n, dry, asks, reads, liveAt };
    };
    const quiet = await run(false), fed = await run(true);
    console.log(`  LV-26 a party member settles first, 850 ms latency: without frames ${quiet.asks} asks, ${quiet.reads} reads, ${quiet.dry}/${quiet.n} frames dry, live ${quiet.liveAt} ms after the first boundary; with its settles pushed ${fed.asks} asks, ${fed.reads} reads, ${fed.dry}/${fed.n} dry, live at ${fed.liveAt} ms`);
    ok('LV-26', quiet.n > 0 && fed.n > 0 && fed.dry === 0, `with the settles pushed the prediction ran out of seeds for ${fed.dry} of ${fed.n} frames (without them ${quiet.dry})`);
    ok('LV-26', fed.asks <= quiet.asks + 1 && fed.reads <= quiet.reads, `pushed frames made the view ask ${fed.asks} times and read ${fed.reads} (without them ${quiet.asks} and ${quiet.reads})`);
  }

  { // LV-27 A HERO SWITCH (Andy #65, live v0.2.45: "Spawn lag w/ freezing/catchup sprinting and jumping when toggling
    // between characters"; "froze for like 4 seconds, then super sprinted, then jumped"). A duo's viewer is switched
    // away for 30 s (AccountSession.view: setViewed(false); the hero now viewed settles each time the floor allows and
    // every settle reaches this one as a frame with the stored world's pose) and viewed again, 850 ms answers, once
    // when its first ask lands a commit (a second ask brings the start point) and once when it lands the start point.
    // From the switch back: the first frame shows the server's latest snapshot (the session's pose), the live prediction
    // is on screen within two answers, a live ask and one ease (liveEaseMs) and eases forward from the snapshot (T8), no frame moves a
    // unit more than half a tile (was a 3-tile leap when a poll-behind playback fell to the live delay), and every unit
    // drawn has a sprite (was a unit an older frame's pose placed with no kind, and a spawn inside the catch-up).
    // THE CASE, BUILT ON PURPOSE (v0.2.66 run 40864729296: two LV-27 mutants escaped): the commit case switches back at
    // 100 s (106 s until the Cellar's party pull, 2026-11-01, moved the duo's laps: at 106 s the units now stood 7 tiles off, the
    // ease alone past the budget, as below), when the timeline holds units the snapshot no longer lists and the commit window that lands while joining
    // puts a unit more than a frame's step off where the snapshot drew it. (It switched back at 65 s until the poses
    // stopped placing corpses, timeline.js T12: the units the join forgot there were all corpses a pose had stood up; at
    // 95-103 s the units stand 8 tiles off and the T8 ease alone outlasts the latency budget.) At 60 s the duo stood in a cleared pocket
    // walking on to the next (pull-cycle.js travel, #69): the timeline listed only the two heroes, nothing was to forget
    // and the window agreed with the snapshot, so neither mutant could bite. Both are asserted below, so the scenario
    // can never go quiet again unseen.
    // 130 s SINCE THE FORMULA (lane/b-ground-formula-fix, the Cellar's rows by src/data/balance-sheet.js): at 94-106 s the units
    // stood 9-10 tiles off (the ease alone 2,525 ms against the 2,350 budget). Scanned every 2-6 s from 64 to 138 s: 124-136 s
    // is one plateau (ease 3.6 tiles, settled 2,235 ms, a window 3.6 tiles off, 3 units forgotten); 110 and 116 s pass alone.
    // 88 s SINCE THE SPELL RULE (set/v0.2.144, staging run 44870672285): the fights run longer, and from 108 to 160 s the join forgot
    // nothing. Scanned 64-160 s: the join forgets a unit at 64-106 s, settled under the 2,350 budget at 76 (2,284), 88 (2,001), 94-100
    // (2,345) and 106 (2,235); 88 s has the widest margin (a window 4 tiles off, 1 unit forgotten).
    // 177.5 s SINCE THE NEW ABILITIES (v0.3.44): the join forgot nothing at 36-160 s. Scanned every 2.5 s to 240 s: 175-180 s is one plateau (a window 5
    // tiles off, 1 unit forgotten, settled 2,285 ms).
    const delay = M.CFG.SESSION_CONFIG.liveDelayMs, ask = M.CFG.SESSION_CONFIG.liveAskMs, ease = M.CFG.SESSION_CONFIG.liveEaseMs, LAT = 850;
    for (const [tag, back, quiet] of [['first ask a commit', 177500, 15000], ['first ask a start point', 53000, 0]]) {
      const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
      const SW = [LIVE_H.T0 + 30000, LIVE_H.T0 + back];
      const r = { first: null, snapOff: null, liveAt: null, easeEndAt: null, easeTiles: 0, step: 0, speed: 0, speedPlay: 0, unnamed: 0, windowOff: 0, forgot: 0, deadSeen: 0, stood: 0, stoodIds: new Set() };
      const warn = console.warn; console.warn = (...a) => { r.unnamed++; if (process.env.HR_DEBUG) warn(...a, cur - LIVE_H.T0); };
      let cur = null, prevS = null, wrapped = null;
      const prev = new Map();
      try {
        await playLive(M, LM, book, mis, back + 15000, ({ s, f, cs }) => {
          cur = s;
          if (wrapped !== cs.timeline) {
            wrapped = cs.timeline;
            const rebase = cs.timeline.rebase, forget = cs.timeline.forget;
            /* the join forgetting a unit the snapshot no longer lists (live-link.js hold): the case the keep-units mutant needs */
            cs.timeline.forget = (...a) => { if (cs.liveLink.joining()) r.forgot++; return forget.apply(cs.timeline, a); };
            /* a server window that lands while joining: how far its newest step puts a unit off where it is drawn (the
               leap the window-over-snapshot mutant plays) */
            const from = cs.liveLink.from.bind(cs.liveLink);
            cs.liveLink.from = (body) => {
              if (cs.liveLink.joining() && body && Array.isArray(body.hunt_track)) {
                const last = new Map();
                for (const st of body.hunt_track) if (st && (!last.has(st.u) || st.atMs >= last.get(st.u).atMs)) last.set(st.u, st);
                for (const st of last.values()) { const p = cs.timeline.positionAt(st.u, cs.now()); if (p) r.windowOff = Math.max(r.windowOff, Math.hypot(st.x - p.x, st.y - p.y)); }
              }
              return from(body);
            };
            /* the restart's ease after the switch: how far it carries a unit, and when the last one lands */
            cs.timeline.rebase = (at, pos, ease, ends) => {
              if (cur >= SW[1]) for (const [u, xy] of pos) { const p = cs.timeline.positionAt(u, cs.now()); if (p) r.easeTiles = Math.max(r.easeTiles, Math.hypot(xy[0] - p.x, xy[1] - p.y)); }
              const n = rebase(at, pos, ease, ends);
              if (cur >= SW[1] && ends instanceof Map) for (const e of ends.values()) r.easeEndAt = Math.max(r.easeEndAt ?? -Infinity, cs.timeline.clientAt(e) - cs.now() + cur);
              return n;
            };
          }
          const dt = prevS === null || s - prevS > 100 ? 0 : (s - prevS) / 1000; prevS = s;
          if (s >= SW[1] && r.first === null) {
            /* the first frame back: every unit the session's snapshot lists alive is drawn on its tile */
            r.first = Math.round(s - SW[1]); r.snapOff = 0;
            const pose = cs.read('hunt').pose;
            for (const p of (pose && pose.units) || []) {
              if (!p.alive) continue;
              const d = [f.hero, ...f.units].find((x) => x && x.unit === p.u);
              r.snapOff = Math.max(r.snapOff, d ? Math.hypot(d.x - p.x, d.y - p.y) : Infinity);
            }
          }
          for (const d of [f.hero, ...f.units]) {
            if (!d || d.under) continue;
            const q = prev.get(d.unit);
            if (q && dt > 0) {
              const st = Math.hypot(d.x - q.x, d.y - q.y);
              if (s >= SW[1]) { r.step = Math.max(r.step, st); r.speed = Math.max(r.speed, st / dt); }
              else if (s >= LIVE_H.T0 + 5000 && s < SW[0]) r.speedPlay = Math.max(r.speedPlay, st / dt);
            }
            prev.set(d.unit, { x: d.x, y: d.y });
          }
          if (s >= SW[1] && r.liveAt === null && cs.live.running() && cs.timeline.delayMs() <= delay) r.liveAt = Math.round(s - SW[1]);
          /* the snapshot's dead, once the instant shown has reached it: none drawn standing (e-20261021-mobs) */
          const pose = cs.read('hunt').pose;
          const shown = cs.timeline.serverNowAt(cs.now());
          if (s >= SW[1] && pose && Array.isArray(pose.units) && shown !== null && shown - cs.timeline.delayMs() >= pose.at_ms) {
            for (const p of pose.units) {
              if (p.alive !== false || p.side === 'hero') continue;
              r.deadSeen++;
              if (f.units.some((d) => d.unit === p.u && !d.under)) { r.stood++; r.stoodIds.add(p.u); }
            }
          }
        }, { viewer: 'a', unview: SW, quietBefore: quiet, clears: true, latencyMs: LAT });
      } finally { console.warn = warn; }
      const settled = r.easeEndAt === null ? r.liveAt : Math.max(r.liveAt ?? Infinity, Math.round(r.easeEndAt - SW[1]));
      const budget = 2 * LAT + ask + ease + 100;
      console.log(`  LV-27 switched back after ${(SW[1] - SW[0]) / 1000} s (${tag}, ${LAT} ms answers): first frame ${r.first} ms after, ${r.snapOff === null ? '?' : r.snapOff.toFixed(2)} tile(s) off the server's snapshot; live ${r.liveAt} ms after, eased in by ${settled} ms (largest ease ${r.easeTiles.toFixed(2)} tiles); fastest unit ${r.speed.toFixed(2)} tiles/s (in play ${r.speedPlay.toFixed(2)}), largest frame step ${r.step.toFixed(3)} tiles; ${r.unnamed} unit(s) with no sprite; joining: a window ${r.windowOff.toFixed(2)} tiles off the drawn units, ${r.forgot} unit(s) forgotten`);
      ok('LV-27', r.snapOff !== null && r.snapOff <= 0.5, `(${tag}) the first frame back drew a unit ${r.snapOff} tiles off the server's snapshot (budget 0.5: the snapshot at once, never a playback a poll behind)`);
      ok('LV-27', r.liveAt !== null && settled <= budget, `(${tag}) the live prediction played ${r.liveAt} ms after the switch and its ease ended ${settled} ms after it (budget ${budget}: two answers, a live ask and one ease)`);
      ok('LV-27', r.step <= BUDGET.maxStepTiles, `(${tag}) a frame after the switch moved a unit ${r.step.toFixed(2)} tiles (budget ${BUDGET.maxStepTiles}: no leap)`);
      ok('LV-27', r.unnamed === 0, `(${tag}) ${r.unnamed} unit(s) were drawn with no sprite after the switch`);
      console.log(`  LV-27 (${tag}) the snapshot's dead after the switch: ${r.deadSeen} unit-frame(s) listed dead, ${r.stood} drawn standing (${[...r.stoodIds].join(', ')})`);
      ok('LV-27', r.deadSeen > 0, `(${tag}) CONTROL: no monster the snapshot holds dead was on the ground after the switch (the stand-up case went quiet)`);
      ok('LV-27', r.stood === 0, `(${tag}) ${r.stood} unit-frame(s) after the switch drew a monster standing that the server's snapshot holds dead (${[...r.stoodIds].join(', ')}): it stood until a restart felled it anew`);
      if (tag === 'first ask a commit') ok('LV-27', r.windowOff > BUDGET.maxStepTiles && r.forgot > 0, `(${tag}) the switch back no longer builds the joining case: a window ${r.windowOff.toFixed(2)} tiles off the drawn units (want > ${BUDGET.maxStepTiles}), ${r.forgot} unit(s) the join forgot (want > 0); without both the joining mutants cannot bite`);
    }
  }

  { // LV-28 A HUNT THIS BUILD CANNOT PREDICT (Sentry JAVASCRIPT-4C, 11 events, release 0.2.63: "Cannot read properties of
    // undefined (reading 'xp')" in damage.js landHit, unhandled in the frame loop). The edge deploys before the page, so
    // a newer server's hunt holds a monster this build's catalogue lacks: its commits name another world (the hash) and
    // its start points that monster. The engine threw at the first kill of it, in every frame after, and the hunt stood.
    const NEW_KIND = 'zz_newer_server_kind';
    const newer = (body) => {
      if (body.hunt_check) body.hunt_check = Object.assign({}, body.hunt_check, { world_hash: 'newer:' + body.hunt_check.world_hash });
      const i = body.hunt_live && body.hunt_live.instance;
      if (!i || typeof i.world !== 'string') return;
      const w = LM.WS.decodeStored(JSON.parse(i.world));
      for (const u of w.units) if (u.side === 'mon') u.kind = NEW_KIND;
      body.hunt_live = Object.assign({}, body.hunt_live, { instance: Object.assign({}, i, { world: JSON.stringify(LM.WS.encode(w)), world_hash: 'newer:' + i.world_hash }) });
    };
    let threw = null, stale = 0, frames = 0, moving = 0, cs = null, prev = null;
    const SPAN = 70000;
    try {
      cs = await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)], SPAN, ({ s, f, T0 }) => {
        if (s < T0 + SPAN - 25000) return;
        /* the last 25 s, well after the fall-back and a server-paced delay: the picture moves (no frozen hunt) */
        const pic = JSON.stringify([f.hero && [f.hero.x, f.hero.y], f.units.map((d) => [d.unit, d.x, d.y])]);
        frames++; if (prev !== null && pic !== prev) moving++; prev = pic;
      }, { tamper: newer, onStale: () => stale++ });
    } catch (e) { threw = e; }
    const failure = cs && cs.liveLink.failure;
    console.log(`  LV-28 a newer server's monster in every start point: ${threw ? 'a frame THREW (' + String(threw.message).slice(0, 80) + ')' : 'no frame threw'}, failure ${JSON.stringify(failure)}, ${stale} version check(s), playback delay ${cs && cs.timeline.delayMs()} ms, ${moving}/${frames} late frames moved`);
    ok('LV-28', threw === null, 'a frame step threw: ' + String(threw && threw.message).slice(0, 160));
    ok('LV-28', !!cs && typeof failure === 'string' && failure.includes(NEW_KIND), `the live view did not stop on the unknown monster (failure ${JSON.stringify(failure)})`);
    ok('LV-28', !!cs && cs.timeline.delayMs() === M.CFG.SESSION_CONFIG.huntPlaybackDelayMs && !cs.live.running() && !cs.liveLink.joining(),
      `after the fall-back the view is not the server-paced one (delay ${cs && cs.timeline.delayMs()} ms, running ${cs && cs.live.running()})`);
    ok('LV-28', stale === 1, `the site was asked ${stale} time(s) whether a newer build is out, want once`);
    /* a tank that stands and fights moves in about 15 % of its frames (220/1500 live); a frozen hunt in none */
    ok('LV-28', frames > 0 && moving >= frames * 0.05, `the hunt stood still on screen after the fall-back: ${moving} of ${frames} frames moved`);
  }

  { // LV-46 A SERVER THAT FIGHTS OTHERWISE
    const was = ['rat', 'slime', 'hive_wasp'].flatMap((id) => LIVE_H.rowsOf(LM, id, [LM.ENGINE_MONSTERS, LM.MONSTERS, M.MONSTERS])).map((m) => [m, m.atk]);
    const apart = (on) => { for (const [m, atk] of was) m.atk = on ? Math.ceil(atk * 1.4) + 3 : atk; };
    const SPAN = 150000;
    let stale = 0, goneAt = null, prev = null, fast = 0, frames = 0, atStop = null;
    const cs = await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)], SPAN, ({ s, f, T0, cs: c }) => {
      if (goneAt === null && c.liveLink.failure !== null) { goneAt = s - T0; atStop = { ...c.liveLink.stats }; }
      /* 25 s after the stop the clock is the server-paced one: from there nobody may be dragged */
      const on = goneAt !== null && s >= T0 + goneAt + 25000;
      const at = new Map(f.units.filter((d) => d.side === 'hero' || d.unit === c.liveLink.engine.selfUnit?.()).map((d) => [d.unit, d]));
      if (f.hero) at.set('hero', f.hero);
      if (on && prev) { frames++; for (const [u, d] of at) { const p = prev.get(u); if (p) fast = Math.max(fast, Math.hypot(d.x - p.x, d.y - p.y)); } }
      prev = new Map([...at].map(([u, d]) => [u, { x: d.x, y: d.y }]));
    }, { apart, onStale: () => stale++ });
    const link = cs.liveLink;
    console.log(`  LV-46 a server that fights otherwise: ${JSON.stringify(atStop)}, given up ${goneAt === null ? 'never' : Math.round(goneAt / 1000) + ' s in'} (${link.failure}), ${stale} version check(s); after it the hero's largest step in a frame ${fast.toFixed(2)} tiles over ${frames} frames`);
    ok('LV-46', goneAt !== null && atStop.reseeds === 2, `the prediction was not given up at the third correction (${JSON.stringify(atStop || link.stats)})`);
    ok('LV-46', stale === 1 && !link.engine.running(), `the site was asked ${stale} time(s) for a newer build, want once; running ${link.engine.running()}`);
    ok('LV-46', frames > 1000 && fast > 0 && fast <= 0.5, `the server's own windows dragged the hero ${fast.toFixed(2)} tiles in one frame (${frames} frames)`);
    /* corrections far apart are no other engine's: two, then four saves that agree, then one, and only the third within six stops it */
    const { LiveLink } = await import(pathToFileURL(join(M.base, 'src/session/live-link.js')).href + V);
    const t0 = LIVE_H.T0, srv = LIVE_H.server(LM, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)]);
    let clock = t0;
    const l = new LiveLink({ timeline: M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs }), now: () => clock, emit: () => {} });
    l.from({ hunt_live: srv.live('a'), hunt_server_now_ms: t0 });
    const hpAt = M.WS.FIELDS.unit.findIndex(([k]) => k === 'hp'), seen = [];
    for (let n = 1; n <= 9; n++) {
      const at = t0 + n * 16000;
      for (; clock < at; clock += 16) l.advance(clock);
      const c = srv.commit(at);
      if (n > 2 && n < 7) l.from({ hunt_check: c.check, hunt_server_now_ms: at });
      else {
        const enc = JSON.parse(srv.inst.world);
        enc.u.find((u) => u[1] === 'hero')[hpAt] -= 1;
        srv.inst.world = JSON.stringify(enc);
        l.from({ hunt_live: srv.live('a'), hunt_server_now_ms: at });
      }
      for (let k = 0; k < 40; k++, clock += 16) l.advance(clock);
      seen.push(l.failure === null ? l.stats.reseeds : 'off');
    }
    ok('LV-46', seen.join() === '1,2,2,2,2,2,3,4,off', 'saves that agreed were not counted (restarts by save: ' + seen.join() + ', want 1,2,2,2,2,2,3,4,off)');
    /* a hero whose setup moved with the save (a peer's Level, in the first hunt every save) restarts with no second verdict: counted all the same */
    const mi = LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), srv2 = LIVE_H.server(LM, [mi]);
    clock = t0;
    const k = new LiveLink({ timeline: M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs }), now: () => clock, emit: () => {} });
    k.from({ hunt_live: srv2.live('a'), hunt_server_now_ms: t0 });
    for (let n = 1; n <= 3; n++) {
      const at = t0 + n * 16000;
      for (; clock < at; clock += 16) k.advance(clock);
      const c = srv2.commit(at);
      k.from({ hunt_check: Object.assign({}, c.check, { world_hash: 'deadbeef' }), hunt_server_now_ms: at });
      for (let i = 0; i < 40; i++, clock += 16) k.advance(clock);
      mi.hero = Object.assign({}, mi.hero, { density: n + 1 });
      k.from({ hunt_live: srv2.live('a'), hunt_server_now_ms: clock });
    }
    ok('LV-46', k.failure !== null && k.stats.reseeds === 2, `a setup that moved with each correction hid them: ${k.stats.reseeds} restarts, failure ${JSON.stringify(k.failure)}`);
    /* a friend's new Level at every save (frozen numbers the browser cannot foresee) is no other engine: corrected each time, never given up */
    const friend = LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 1), srv3 = LIVE_H.server(LM, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), friend]);
    clock = t0;
    const w = new LiveLink({ timeline: M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs }), now: () => clock, emit: () => {} });
    w.from({ hunt_live: srv3.live('a'), hunt_server_now_ms: t0 });
    for (let n = 1; n <= 6; n++) {
      const at = t0 + n * 16000;
      for (; clock < at; clock += 16) w.advance(clock);
      const c = srv3.commit(at);
      w.from({ hunt_check: Object.assign({}, c.check, { world_hash: 'deadbeef' }), hunt_server_now_ms: at });
      for (let i = 0; i < 40; i++, clock += 16) w.advance(clock);
      friend.skills = { ...friend.skills, melee: LM.XP.skillXpForLevel('melee', 2 + n * 3) };
      w.from({ hunt_live: srv3.live('a'), hunt_server_now_ms: clock });
    }
    ok('LV-46', w.failure === null && w.stats.reseeds === 6, `a friend who gained a Level at each save ended the live view: ${w.stats.reseeds} restarts (want 6), failure ${JSON.stringify(w.failure)}`);
  }

  { // LV-29 A TAB BACK FROM THE BACKGROUND CATCHES UP IN SLICES. A background tab's timers are throttled (a minute
    // apart), so its polls bring no start point and the prediction falls behind; on the way back it ran every missed
    // swing it had seeds for as ONE task (213-259 ms live: the page froze as it came back). The slice clock here
    // reads one more ms at each look, so a slice runs as many swings as liveCatchUpSliceMs allows looks.
    /* a busy fight (LV-24's Thicket duo at density 8: wolves running), hidden just after a commit handed the look-ahead its seeds */
    const PAUSE = [LIVE_H.T0 + 33000, LIVE_H.T0 + 73000];
    const duo = () => ['melee_dps', 'melee_dps'].map((r, i) => {
      const mi = LIVE_H.memberOf(LM, 'ab'[i], i, r, 12);
      mi.huntId = 'meadowbrook_thicket'; mi.hero = Object.assign({}, mi.hero, { density: 8 });
      return mi;
    });
    const play = async (clock) => {
      const out = { perFrame: [], frames: [], ran: 0, catchUps: 0 };
      let hooked = false;
      await playLive(M, LM, book, duo(), 80000, ({ s, f, cs }) => {
        /* the swings each frame step runs (a start point's restart is not one: it runs in its answer); a frame step
           whose catch-up is still slicing draws nothing, so it is counted where it runs, not here */
        if (!hooked) {
          hooked = true;
          const step = cs.liveAdvance.bind(cs);
          cs.liveAdvance = (t) => { const b = cs.live.swingIndex(); const r = step(t); const d = (cs.live.swingIndex() ?? b) - b;
            if (cs.timeline.serverNowAt(t) >= PAUSE[1] && d > 0) { out.perFrame.push(d); out.ran += d; } return r; };
        }
        out.catchUps = cs.liveLink.stats.catchUps;
        /* every frame drawn from the return on, by its instant: the picture and each bar */
        if (s >= PAUSE[1]) out.frames.push(s + ' ' + JSON.stringify([f.hero && [f.hero.x, f.hero.y, f.hero.anim], f.units.map((d) => [d.unit, d.x, d.y, d.anim, d.frame, cs.timeline.hpAt(d.unit, cs.now())])]));
      }, { pause: PAUSE, hold: PAUSE, clock, hunt: 'meadowbrook_thicket' });
      return out;
    };
    let ticks = 0;
    const sliced = await play(() => ++ticks);
    const whole = await play(() => 0);   // the clock never moves: the whole catch-up in one frame (as before the slices)
    const cap = M.CFG.SESSION_CONFIG.liveCatchUpSliceMs;
    /* each frame the sliced run drew (it draws none while a catch-up is still slicing) is the whole run's at that instant */
    const wholeAt = new Set(whole.frames);
    const differ = sliced.frames.findIndex((x) => !wholeAt.has(x));
    console.log(`  LV-29 back after 40 s in the background: the catch-up ran ${sliced.ran} swing(s) over ${sliced.perFrame.length} frame step(s) [${sliced.perFrame.join(', ')}] (in one frame: [${whole.perFrame.join(', ')}]); ${sliced.frames.length} frames drawn from the return (${whole.frames.length - sliced.frames.length} held), first not the whole run's ${differ}`);
    ok('LV-29', Math.max(0, ...whole.perFrame) > cap, `CONTROL: the longest catch-up ran ${Math.max(0, ...whole.perFrame)} swing(s) in a frame (want over ${cap}): the case does not build a long one`);
    ok('LV-29', sliced.perFrame.length > 1 && Math.max(...sliced.perFrame) <= cap, `a frame ran ${Math.max(0, ...sliced.perFrame)} catch-up swings (one slice is at most ${cap} looks): [${sliced.perFrame.join(', ')}]`);
    ok('LV-29', sliced.ran === whole.ran && sliced.catchUps === whole.catchUps, `the sliced catch-up ran ${sliced.ran} swings in ${sliced.catchUps} catch-up(s), the whole one ${whole.ran} in ${whole.catchUps}`);
    ok('LV-29', sliced.frames.length > 0 && differ === -1, `a frame the sliced catch-up drew is not the whole one's at that instant (frame ${differ} of ${sliced.frames.length})`);
    { // ...and the run itself: from one start point, slices of three swings answer what one call does (same restart, next boundary, world)
      const srv = LIVE_H.server(LM, duo(), { hunt: 'meadowbrook_thicket' });
      for (let t = LIVE_H.T0 + 10000; t <= LIVE_H.T0 + 60000; t += 10000) srv.commit(t);
      const live = srv.live('a');
      live.seeds.list = Array.from({ length: 40 }, (_, i) => live.seeds.list[i] ?? (7919 * (i + 1)));   // seeds past the look-ahead: a long run
      const norm = (r) => r && JSON.stringify(Object.assign({}, r, { positions: [...r.positions], alive: [...r.alive].sort((x, y) => x - y) }));
      const A = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS }), B = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
      A.seed(clone(live)); B.seed(clone(live));
      const at = A.nextAt() + 60000;
      const one = A.catchUp(at, 250);
      let got, n = 0, looks = 0;
      do { got = B.catchUpSlice(at, 250, () => ++looks % 3 !== 0); n++; } while (got === undefined && n < 100);
      const same = norm(one) === norm(got) && A.nextAt() === B.nextAt() && A.hashAt(A.swingIndex() - 1) === B.hashAt(B.swingIndex() - 1);
      ok('LV-29', n > 3 && same && !B.catchingUp(), `slices of three swings (${n} of them) did not answer the one-call catch-up's restart, next boundary and world (same ${same})`);
    }
  }

  { // LV-12 A DEATH INSIDE A CATCH-UP IS PLAYED: the frame loop stops for 5 s (a background tab) across two
    // kills, then catches up. No monster the server's world holds dead is drawn standing a second later, and
    // none stands at 0 HP (live v0.2.21: "the kobold was still standing at the end", its bar empty/black).
    let frames = 0, ghost = 0, zeroHp = 0, jump = 0, lastSettled = null, hooked = false;
    const seen = new Set(), deadAt = new Map(), zero = new Map(), prev = new Map(), fell = new Set(), killedAt = new Map();
    /* THE PAUSE, ACROSS TWO KILLS, read off the server's own kills (lane/b-ground-formula-fix: typed at 46-51 s, it fell
       between kills once the formula moved the Cellar's rows): it opens half a second before the first two kills at least
       20 s in (the prediction live) that lie within 4 s of each other. The fixture's server is the one playLive runs.
       THREE SECONDS AHEAD, AND PAST THE SECOND KILL (staging run 44876479825: the catch-up mutant ESCAPED). The live engine
       simulates a swing at its boundary, so a kill half a second after the pause opened was already queued before it, and on
       return it played from that queue, no catch-up needed: the spell rule's longer fights put the pair at 56.7 and 57.8 s,
       both inside the swing simulated before 56.2. Opened 3 s before the first kill and closed a second after the second,
       neither is simulated before the pause, so only the catch-up can play them (2.5 s and 4 s both caught the mutant). */
    const hero = () => [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)];
    const kills = (() => { const c = LIVE_H.server(LM, hero()).commit(LIVE_H.T0 + 120000); return c ? c.tl.hunt_events.filter((e) => e.type === 'kill').map((e) => e.atMs) : []; })();
    const pair = kills.findIndex((k, i) => i > 0 && kills[i - 1] >= LIVE_H.T0 + 20000 && k - kills[i - 1] <= 4000);
    const k1 = pair > 0 ? kills[pair - 1] : LIVE_H.T0 + 46500;
    const k2 = pair > 0 ? kills[pair] : k1 + 1000;
    const PAUSE = [k1 - 3000, Math.max(k1 + 1000, k2 + 1000)];
    await playLive(M, LM, book, hero(), Math.max(70000, PAUSE[1] - LIVE_H.T0 + 19000), ({ s, f, cs, T0, srv }) => {
      /* each death the screen plays (the fall, its loot and XP): a death inside the pause is PLAYED, not just laid down;
         and each death the server's commits hold, at its instant */
      if (!hooked) {
        hooked = true;
        cs.timeline.subscribe((ev) => { if (ev.type === 'kill') fell.add(ev.t); });
        const commit = srv.commit;
        srv.commit = (t) => { const c = commit(t); if (c) for (const e of c.tl.hunt_events) if (e.type === 'kill') killedAt.set(e.t, e.atMs); return c; };
      }
      if (srv.inst.world && srv.inst.settled_to_ms !== lastSettled) {
        lastSettled = srv.inst.settled_to_ms;
        const w = LM.WS.decode(JSON.parse(srv.inst.world));
        const alive = new Set(w.units.filter((u) => u.alive).map((u) => u.id));
        for (const u of w.units) seen.add(u.id);
        for (const u of seen) if (!alive.has(u) && !deadAt.has(u)) deadAt.set(u, lastSettled);
      }
      if (s < T0 + 2000) return;
      frames++;
      const now = cs.now(), shown = cs.timeline.serverNowAt(now) - cs.timeline.delayMs();
      for (const d of f.units) {
        if (d.under) { zero.delete(d.unit); continue; }
        if (deadAt.has(d.unit) && shown > deadAt.get(d.unit) + 1000) ghost++;
        const hp = cs.timeline.hpAt(d.unit, now);
        if (hp && hp.hp <= 0) { const z = zero.get(d.unit) ?? s; zero.set(d.unit, z); if (s - z > 500) zeroHp++; } else zero.delete(d.unit);
      }
      for (const d of [f.hero, ...f.units]) {
        if (!d || d.under) continue;
        const q = prev.get(d.unit);
        if (q && q.s >= PAUSE[1]) jump = Math.max(jump, Math.hypot(d.x - q.x, d.y - q.y));   // frame to frame after the pause
        prev.set(d.unit, { x: d.x, y: d.y, s });
      }
    }, { pause: PAUSE, hold: PAUSE });   // a background tab whose polls are held too: the same prediction catches up
    const inPause = [...killedAt].filter(([, at]) => at >= PAUSE[0] && at < PAUSE[1]).map(([u]) => u);
    const unplayed = inPause.filter((u) => !fell.has(u));
    console.log(`  LV-12 ${(PAUSE[1] - PAUSE[0]) / 1000} s background pause at ${(PAUSE[0] - LIVE_H.T0) / 1000}-${(PAUSE[1] - LIVE_H.T0) / 1000} s across two kills: ${frames} frames, ${ghost} unit-frame(s) standing after the server had it dead, ${zeroHp} standing at 0 HP, ${inPause.length - unplayed.length}/${inPause.length} deaths inside it played, largest frame step after it ${jump.toFixed(3)} tiles`);
    ok('LV-12', inPause.length >= 2 && unplayed.length === 0, `${unplayed.length} of ${inPause.length} deaths inside the pause were never played (units ${unplayed.join(', ')}; the case wants 2+)`);
    { // a restart drops the queued future and the restarted prediction hands the same events back: they play once, their HP once
      const OFF = 1000000, T = 80000;
      const tl = M.TL.createTimeline({ delayMs: 0 });
      const ev = [{ id: (T + 500) + '.0', type: 'dmg', u: 1, t: 9, amount: 5, atMs: T + 500 }, { id: (T + 600) + '.0', type: 'kill', u: 1, t: 9, atMs: T + 600 }];
      tl.ingest({ serverNowMs: T, units: { 9: ['rat', 20, 20] }, fromMs: T, track: [{ u: 9, x: 3, y: 3, atMs: T }], events: ev }, T - OFF);
      tl.rebase(T + 100, new Map([[9, [3, 3]]]), 250);
      const hpAfterRebase = tl.hpAt(9, T + 700 - OFF).hp;
      tl.ingest({ events: ev }, T + 100 - OFF);
      const got = [];
      tl.subscribe((e) => got.push(e.type));
      const hit = tl.hpAt(9, T + 550 - OFF).hp;   // between the hit and the death: the dead hold no HP (T13)
      tl.advance(T + 700 - OFF);
      ok('LV-12', hpAfterRebase === 20, `after a restart dropped a queued hit, the rat's bar still counted it (${hpAfterRebase}/20)`);
      ok('LV-12', got.join(',') === 'dmg,kill' && hit === 15 && tl.hpAt(9, T + 700 - OFF).hp === 0, `the restarted prediction's hit and death played as [${got.join(',')}] at HP ${hit} then ${tl.hpAt(9, T + 700 - OFF).hp} (want dmg,kill at 15 then 0)`);
    }
    ok('LV-12', frames > 0 && ghost === 0, `${ghost} unit-frame(s) drew a monster standing a second after the server's world had it dead`);
    ok('LV-12', zeroHp === 0, `${zeroHp} unit-frame(s) drew a standing monster at 0 HP (an empty bar)`);
    ok('LV-12', jump <= BUDGET.maxStepTiles, `after the pause a frame moved a unit ${jump.toFixed(2)} tiles (budget ${BUDGET.maxStepTiles})`);
  }

  { // LV-13 A RESTART NEVER POPS A MONSTER: one the drawing killed that the restart finds alive fades back in
    // (never stands up off its corpse at full colour: live v0.2.21 "monsters standing up after death"), and
    // one drawn standing that the restart no longer has falls where it stands.
    const OFF = 1000000, T = 50000;
    const tl = M.TL.createTimeline({ delayMs: 0 });
    tl.ingest({ serverNowMs: T, units: { 7: ['rat', 20, 20], 8: ['rat', 20, 20] }, fromMs: T,
      track: [{ u: 7, x: 3, y: 3, atMs: T }, { u: 8, x: 5, y: 3, atMs: T }],
      events: [{ id: 'k7', type: 'kill', u: 1, t: 7, atMs: T + 100 }] }, T - OFF);
    const read = () => ({ units: new Map(), heroes: new Map(), people: new Map(), viewed: null, viewedShield: null, entrance: null,
      huntName: null, huntFromMs: null, self: null, look: null, shown: () => true });
    const sc = M.S.createHuntScene({ timeline: tl, book, read });
    tl.subscribe((ev) => sc.onEvent(ev, T + 200 - OFF));
    tl.advance(T + 200 - OFF);
    const before = sc.frame(T + 600 - OFF).units.find((d) => d.unit === 7);
    sc.revive(new Set([7]), T + 600 - OFF);
    const f = sc.frame(T + 650 - OFF);
    const back = f.units.find((d) => d.unit === 7), gone = f.units.find((d) => d.unit === 8);
    ok('LV-13', before && before.under, 'CONTROL: the killed rat was not drawn dead before the restart');
    ok('LV-13', back && !back.under && back.alpha <= 0.25, `a rat the restart found alive was drawn at alpha ${back && back.alpha} 50 ms after it (want a fade from 0, not a pop)`);
    ok('LV-13', gone && gone.under, 'a rat drawn standing that the restart no longer has was still drawn standing');
  }

  { // LV-21 A LEVEL-UP MID-HUNT RAISES THE BAR'S MAX HP (Brannoc 10-22: the hub held 150/150 through Level 5
    // while the server and town held 190; only a reload fixed it). Each batch's unit book re-sizes the unit.
    const OFF = 1000000, T = 50000;
    const tl = M.TL.createTimeline({ delayMs: 0 });
    tl.ingest({ serverNowMs: T, units: { 1: ['hero', 150, 150] }, fromMs: T, track: [{ u: 1, x: 3, y: 3, atMs: T }], events: [] }, T - OFF);
    tl.ingest({ serverNowMs: T + 10000, units: { 1: ['hero', 190, 150] }, fromMs: T + 10000, track: [], events: [] }, T + 10000 - OFF);
    const before = tl.hpAt(1, T + 500 - OFF), after = tl.hpAt(1, T + 10500 - OFF);
    ok('LV-21', before && before.maxHp === 150, `before the Level-up the bar's max HP is ${before && before.maxHp}, want 150`);
    ok('LV-21', after && after.maxHp === 190 && after.hp === 150, `after a batch raised max HP the bar reads ${after && after.hp}/${after && after.maxHp}, want 150/190`);
  }

  { // LV-34 A LIVING HERO NEVER READS 0 HP, AND THE BAR IS THE ENGINE'S HP (Andy 2026-11-06, a deadly three at Mosslight:
    // "my tank at 0 hp", the server had him alive). The book moved HP by events only, and a hero's regen has none, so a
    // tank that healed between two blows read below the engine, down to 0 (timeline.js T13).
    const OFF = 1000000, T = 50000;
    const hit = (id, t, amount, at, more) => Object.assign({ id, type: 'dmg', u: 9, t, amount, atMs: T + at }, more);
    { // the book alone: 40 HP, -30, +20 regen (no event), -25: the engine holds the tank at 5
      const tl = M.TL.createTimeline({ delayMs: 0 });
      tl.ingest({ serverNowMs: T, units: { 1: ['hero', 300, 40] }, fromMs: T, track: [{ u: 1, x: 3, y: 3, atMs: T }],
        events: [hit('a', 1, 30, 500), hit('b', 1, 25, 1500)] }, T - OFF);
      const open = tl.hpAt(1, T + 1600 - OFF);
      ok('LV-34', open && open.hp >= 1, `a living tank whose regen no event names read ${open && open.hp} HP before its swing's end was known (want at least 1)`);
      tl.ingest({ endUnits: { 1: ['hero', 300, 5] }, toMs: T + 2000 }, T - OFF);
      const end = tl.hpAt(1, T + 1999 - OFF);
      ok('LV-34', end && end.hp === 5, `the tank read ${end && end.hp} HP at its swing's end (the engine's 5)`);
      const dot = M.TL.createTimeline({ delayMs: 0 });
      dot.ingest({ serverNowMs: T, units: { 2: ['rat', 20, 20] }, fromMs: T, track: [{ u: 2, x: 4, y: 3, atMs: T }],
        events: [{ id: 'c', type: 'status_tick', t: 2, status: 'bleed', amount: 4, atMs: T + 300 }, hit('d', 2, 3, 300, { dot: true }),
          hit('e', 2, 17, 700), { id: 'f', type: 'kill', u: 9, t: 2, atMs: T + 700 }] }, T - OFF);
      ok('LV-34', dot.hpAt(2, T + 400 - OFF).hp === 17, `a bleed tick that landed 3 took ${20 - dot.hpAt(2, T + 400 - OFF).hp} off the bar (booked twice)`);
      ok('LV-34', dot.hpAt(2, T + 800 - OFF).hp === 0, `a killed rat read ${dot.hpAt(2, T + 800 - OFF).hp} HP (the floor holds only the living)`);
    }
    { // the real engine, a three with no food at Mosslight: viewed (the swings the browser runs), a tab back from the
      // background (the catch-up), and the browser closed (the server's windows played on return)
      const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 12), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 12), LIVE_H.memberOf(LM, 'c', 2, 'ranger', 12)];
      for (const m of mis) { m.huntId = 'mosslight_glade'; m.huntSession.bag = {}; }
      const srv = LIVE_H.server(LM, mis, { hunt: 'mosslight_glade' });
      /* the browser's engine is the build under test (M: a mutant's copy), the server's the shipped one (LM) */
      const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS }), C = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
      E.seed(srv.live('a', 0)); C.seed(srv.live('a', 0));
      const tl = M.TL.createTimeline({ delayMs: 0 }), closed = M.TL.createTimeline({ delayMs: 0 });
      const truth = new Map(), heroIds = new Set();
      let t = LIVE_H.T0, swings = 0, off = 0, zero = 0, regen = 0, windows = 0, winOff = 0, winZero = 0, prev = null;
      while (t < LIVE_H.T0 + 64000) {
        t += 100;
        const i = E.swingIndex();
        E.advance(t, (b) => tl.ingest(Object.assign({ serverNowMs: t }, b), t));
        if (E.swingIndex() !== i) {
          const at = E.nextAt(), w = LM.WS.decodeStored(JSON.parse(E.worldAt(E.swingIndex())));
          const heroes = new Map(w.units.filter((u) => u.side === 'hero' && u.alive).map((u) => [u.id, u.hp]));
          truth.set(at, heroes);
          for (const [u, hp] of heroes) {
            heroIds.add(u);
            const read = tl.hpAt(u, at - 1);
            if (!read) continue;
            swings++;
            if (read.hp !== hp) off++;
            if (read.hp <= 0) zero++;
          }
        }
        if ((t - LIVE_H.T0) % 16000 === 0) {
          const c = srv.commit(t);
          if (!c) continue;
          E.reconcile(c.check);
          closed.ingest({ serverNowMs: t, units: c.tl.hunt_units, fromMs: c.tl.hunt_from_ms, events: c.tl.hunt_events, track: c.tl.hunt_track }, t);
          if (prev) for (const [u, row] of Object.entries(c.tl.hunt_units)) {
            if (!heroIds.has(Number(u)) || !(row[2] > 0)) continue;
            for (let s = prev; s < c.tl.hunt_from_ms; s += 100) { const r = closed.hpAt(Number(u), s); if (r && r.hp <= 0) winZero++; }
            const end = closed.hpAt(Number(u), c.tl.hunt_from_ms - 1);
            windows++;
            if (!end || Math.abs(end.hp - row[2]) > 1) winOff++;
          }
          prev = c.tl.hunt_from_ms;
        }
      }
      /* the catch-up lands just inside a swing's end: the book it hands the screen is the engine's HP there. The swing is the first past 20 s in which a living
         hero REGAINED HP (a regen tick no event names, the silent HP a catch-up must carry): re-aimed 2026-11-12 (lane/d-solo-fifteen) when the re-tuned Glade
         left the first swing past 20 s with nobody regenerating, so the swing's silent HP was 0 and the mutant that drops it stayed green. */
      const regainedAt = (at) => { const p = truth.get(at - LM.CB.tickMs); return !!p && [...truth.get(at)].some(([u, hp]) => p.has(u) && hp > p.get(u)); };
      /* (Level 12 since its archer fights with nothing loaded, 2027-01-01; and no later than 28 s, as the catch-up was handed no save to run past its look-ahead) */
      const ends = [...truth.keys()].filter((at) => at > LIVE_H.T0 + 20000 && at <= LIVE_H.T0 + 28000);
      const b = ends.find(regainedAt);
      const res = b ? C.catchUp(b - 1, 0) : null;
      let catchOff = 0;
      if (b) for (const [u, hp] of truth.get(b)) if (!res || !res.units[u] || res.units[u][2] !== hp) catchOff++;
      for (const [at, hs] of truth) { const p = truth.get(at - LM.CB.tickMs); if (p) for (const [u, hp] of hs) if (p.has(u) && hp > p.get(u)) regen++; }
      ok('LV-34', swings > 60 && regen > 0 && !!b, `CONTROL: ${swings} hero swing ends, ${regen} with HP regained, a swing at 20 to 28 s with HP regained ${b ? 'found' : 'NOT found'} (the case is not exercised)`);
      ok('LV-34', off === 0 && zero === 0, `viewed: ${off} of ${swings} hero swing ends read other than the engine's HP (${zero} read 0 while alive)`);
      ok('LV-34', windows >= 6 && winOff === 0 && winZero === 0, `browser closed: ${winOff} of ${windows} server windows ended off the server's HP, ${winZero} instant(s) read a living hero at 0`);
      ok('LV-34', res && catchOff === 0, `a catch-up handed ${catchOff} hero(es) an HP other than the engine's`);
    }
  }

  { // LV-36 A RELOAD MID-HUNT NEVER READS "1 / 415" (live v0.2.114, Corliss alone at Mosslight, up to a minute a reload).
    // The real session over the real engine, a tank alone at Mosslight. The page loads (a read), then asks its
    // first settle, whose window runs from the last commit: 16 s when the page was open until the reload, two minutes
    // when it was closed or frozen and the server settled late. No start point has landed yet (the 1 HP span).
    // The hero must live through the two minutes or nothing is read: the live case was Level 21, and since the 11-23 set
    // (named pieces, the tuning pass) a Level 21 or 23 tank with a practice shield dies there at 64 s; 26 holds at 191 HP.
    // A hunt that ended has no world: its hero reads 0 HP, so the CONTROL below says so instead of the harness throwing.
    const reload = async (spanMs) => {
      const mk = () => { const m = LIVE_H.memberOf(LM, 'a', 0, 'tank', 26); m.huntId = 'mosslight_glade'; return m; };
      const mis = [mk()], twinMis = [mk()];
      const srv = LIVE_H.server(LM, mis, { hunt: 'mosslight_glade' }), twin = LIVE_H.server(LM, twinMis, { hunt: 'mosslight_glade' });
      const heroOf = (s) => (s.inst.world ? LM.WS.decodeStored(JSON.parse(s.inst.world)).units.find((u) => u.side === 'hero') : null) || { hp: 0, maxHp: 0 };
      const FROM = LIVE_H.T0 + 60000, TO = FROM + spanMs, OFF = 3000000;
      srv.commit(FROM); twin.commit(FROM);
      /* the engine's own HP through the window, swing by swing (a twin server that commits every swing) */
      let low = Infinity;
      for (let t = FROM + LM.CB.tickMs; t <= TO; t += LM.CB.tickMs) { twin.commit(t); low = Math.min(low, heroOf(twin).hp); }
      const clock = { t: TO - OFF };
      let version = LIVE.version;
      const env = () => {
        const e = Object.assign(envFor(clock.t + OFF, LIVE_H.T0 - TRAVEL_MS, [{ unit: mis[0].unitId, name: 'Corliss', weapon: 'sword' }], LIVE_H.T0), { version: ++version });
        const h = heroOf(srv);
        e.hunt.pose = poseOf(LM, srv.inst);
        Object.assign(e.hunt.hero, { unit: mis[0].unitId, hp: h.hp, hp_max: h.maxHp });
        Object.assign(e.party.members[0], { hp: h.hp, hp_max: h.maxHp, hunting: true });
        return e;
      };
      const server = { rpc: async () => ({ ok: true, body: env() }),
        accrue: async () => { const c = srv.commit(clock.t + OFF); return { ok: true, body: Object.assign(env(), { accrued: true, settled: true, hunt_check: c.check }, c.tl) }; } };
      const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server, setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
      await cs.load();
      const start = heroOf(srv).hp;
      await cs.hello();
      const panel = () => { const me = M.PP.liveRoster(cs, M.PP.rosterOf(cs)).members.find((m) => m.unit === mis[0].unitId); return me ? me.hp : null; };
      const hub = () => { const v = M.CSX.heroVitalsOf(cs); return v ? v.hp : null; };
      const first = panel(), delay = cs.timeline.delayMs();
      let floor = 0, apart = 0;
      for (let s = 0; s <= delay; s += 250) { clock.t = TO - OFF + s; const p = panel(); if (p !== null && p <= 1) floor++; if (p !== hub()) apart++; }
      clock.t = srv.inst.settled_to_ms - OFF + delay;
      return { first, start, low, floor, apart, end: panel(), truth: heroOf(srv).hp, max: heroOf(srv).maxHp, running: cs.live.running() };
    };
    const open = await reload(16000), closed = await reload(120000);
    ok('LV-36', !open.running && !closed.running && closed.low > 100, `CONTROL: the start point had landed (${open.running}, ${closed.running}), or the engine held the hero at ${closed.low} HP in the window (the case is not exercised)`);
    ok('LV-36', open.first === open.start && open.floor === 0 && open.end === open.truth && open.apart === 0,
      `viewed until the reload: the party panel read ${open.first} HP at once (the server's ${open.start}), ${open.floor} reading(s) at 1, ${open.end} at the window's end (the server's ${open.truth}), ${open.apart} apart from the action bar`);
    ok('LV-36', closed.floor === 0 && closed.end === closed.truth && closed.apart === 0,
      `browser closed: after the reload the party panel read 1 HP ${closed.floor} time(s) in ${closed.max} (the engine never held the hero under ${closed.low}), and ${closed.end} at the window's end (the server's ${closed.truth}), ${closed.apart} apart from the action bar`);
  }

  { // LV-31 ANDY'S OWN PARTY SWITCHED BACK (#65, live v0.2.45: four heroes of one account at Coppercap Warrens, toggled
    // between). The viewer (the tank) is away 30 s to 60 s; the heroes viewed meanwhile settle and push frames (`unview`).
    // A monster an earlier pose placed alive and the newest snapshot holds dead must not stand once the screen reaches the
    // snapshot (it stood about half a second at its last drawn HP, then fell anew when the catch-up revived the scene).
    const roles = ['tank', 'ranger', 'mage', 'healer'];
    const kit = { tank: { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' },
      ranger: { weapon: 'maple_bow', ammo: 'barbed_arrows', helmet: 'boarhide_helmet', body: 'boarhide_body', pants: 'boarhide_pants', boots: 'boarhide_boots' },
      mage: { weapon: 'willow_wand', shield: 'willow_spellbook', helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots' },
      healer: { weapon: 'willow_staff', helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots' } };
    const mis = roles.map((role, i) => {
      const mi = LIVE_H.memberOf(LM, 'andy', i, role, 35);
      mi.key = 'andy:' + i; mi.slot = i; mi.sessionId = 's-andy-' + i; mi.huntId = 'coppercap_warrens'; mi.gold = 50000; mi.hp = 1e9;
      mi.equipment = kit[role];
      mi.skills = { ...mi.skills, magic: LM.XP.skillXpForLevel('magic', 35) };
      mi.huntSession = Object.assign({}, mi.huntSession, { id: 's-andy-' + i, bag: role === 'ranger' ? { barbed_arrows: { loaded: 60, left: 60 } } : {} });
      mi.hero = LM.SPAWN.heroSetup({ weaponType: LM.HR.wornRoleKey(kit[role], LM.ITEMS), options: role === 'healer' ? { role: 'healer' } : {},
        bar: [], partyRoles: roles, leaveTogether: true, lead: i === 0 });
      return mi;
    });
    const SW = [LIVE_H.T0 + 30000, LIVE_H.T0 + 60000];   // (from 40 s the four's v0.3.44 fights left the planted stand-up nothing to show)
    const r = { deadSeen: 0, stood: 0, stoodIds: new Set(), unnamed: 0, frames: 0 };
    const warn = console.warn; console.warn = () => { r.unnamed++; };
    try {
      await playLive(M, LM, book, mis, 90000, ({ s, f, cs }) => {
        if (s < SW[1]) return;
        r.frames++;
        const pose = cs.read('hunt').pose;
        const now = cs.timeline.serverNowAt(cs.now());
        if (!pose || !Array.isArray(pose.units) || now === null || now - cs.timeline.delayMs() < pose.at_ms) return;
        for (const p of pose.units) {
          if (p.alive !== false || p.side === 'hero') continue;
          r.deadSeen++;
          if (f.units.some((d) => d.unit === p.u && !d.under)) { r.stood++; r.stoodIds.add(p.u); }
        }
      }, { hunt: 'coppercap_warrens', viewer: 'andy', unview: SW, clears: true, latencyMs: 850, fps: 30 });
    } finally { console.warn = warn; }
    console.log(`  LV-31 Andy's Warrens four, the tank away 30 s: ${r.frames} frames after, ${r.deadSeen} unit-frame(s) the snapshot held dead, ${r.stood} drawn standing (${[...r.stoodIds].join(', ')}), ${r.unnamed} unit(s) with no sprite`);
    ok('LV-31', r.deadSeen > 0, 'CONTROL: no monster the snapshot holds dead was on the ground after the switch back (the stand-up case went quiet)');
    ok('LV-31', r.stood === 0, `${r.stood} unit-frame(s) drew a monster standing that the server's snapshot holds dead (${[...r.stoodIds].join(', ')}): it stood until the catch-up felled it anew`);
    ok('LV-31', r.unnamed === 0, `${r.unnamed} unit(s) were drawn with no sprite after the switch back`);
  }

  { // LV-45 NOBODY DEAD IS LEFT STANDING AFTER A DRY SPELL. A fresh start point leaves advance() nothing to catch up on, and only a
    // catch-up's landing told the scene who is alive: the old pack stood at full health, no bar, while the next one walked.
    const roles = ['tank', 'ranger', 'mage', 'healer'];
    const worn = { tank: { weapon: 'steel_sword', shield: 'coppercap_shield', body: 'steel_platebody' }, ranger: { weapon: 'maple_bow', ammo: 'barbed_arrows', body: 'boarhide_body' },
      mage: { weapon: 'willow_wand', shield: 'willow_spellbook', body: 'scholar_body' }, healer: { weapon: 'willow_staff', body: 'scholar_body' } };
    let uncaught = 0;   // the dry spells whose restart had nothing to catch up on: the case itself
    for (const hold of [[30000, 60000], [28000, 85000], [44000, 100000]]) {
      const mis = roles.map((role, i) => {
        const mi = LIVE_H.memberOf(LM, 'four', i, role, 35);
        mi.key = 'four:' + i; mi.slot = i; mi.sessionId = 's-four-' + i; mi.huntId = 'coppercap_warrens'; mi.gold = 50000; mi.hp = 1e9;
        mi.equipment = worn[role];
        mi.skills = { ...mi.skills, magic: LM.XP.skillXpForLevel('magic', 35) };
        mi.huntSession = Object.assign({}, mi.huntSession, { id: 's-four-' + i, bag: role === 'ranger' ? { barbed_arrows: { loaded: 60, left: 60 } } : {} });
        mi.hero = LM.SPAWN.heroSetup({ weaponType: LM.HR.wornRoleKey(worn[role], LM.ITEMS), options: role === 'healer' ? { role: 'healer' } : {},
          bar: [], partyRoles: roles, leaveTogether: true, lead: i === 0 });
        return mi;
      });
      const r = { before: new Set(), killed: 0, back: null, ups: null, frames: 0, stood: 0, ids: new Set() };
      const cs = await playLive(M, LM, book, mis, hold[1] + 30000, ({ s, f, cs }) => {
        const at = s - LIVE_H.T0, e = cs.live;
        if (!e.running()) { if (at > hold[0]) for (const d of f.units) if (!d.under && d.ref && d.ref.monster) r.before.add(d.unit); return; }
        if (at < hold[1]) { r.ups = cs.liveStats().catchUps; return; }
        const alive = new Set();
        /* the worlds (one a 2 s swing) from the one the DRAWN moment stands in: the picture runs delayMs behind, so just past a swing it still shows the one before
           (three monsters killed on the very swing counted as standing for that one frame) */
        for (let k = Math.min(e.swingIndex() - 1, Math.floor((at - cs.timeline.delayMs()) / 2000)); k <= e.swingIndex(); k++) { const w = e.worldAt(k); if (w) for (const u of LM.WS.decodeStored(JSON.parse(w)).units) if (u.alive) alive.add(u.id); }
        if (!alive.size) return;
        if (r.back === null) { r.back = at; r.killed = [...r.before].filter((u) => !alive.has(u)).length; }
        if (at < r.back + 1000) return;
        r.frames++;
        for (const d of f.units) if (!d.under && !alive.has(d.unit)) { r.stood++; r.ids.add(d.unit); }
      }, { hunt: 'coppercap_warrens', viewer: 'four', hold: [LIVE_H.T0 + hold[0], LIVE_H.T0 + hold[1]], fresh: true, clears: true, latencyMs: 80, fps: 20 });
      const st = cs.liveStats();
      if (r.killed > 0 && st.catchUps === r.ups) uncaught++;
      const tag = `dry ${hold[0] / 1000}-${hold[1] / 1000} s`;
      console.log(`  LV-45 (${tag}) ${r.killed} of ${r.before.size} monsters on screen killed meanwhile; after the restart ${r.frames} frames, ${r.stood} unit-frame(s) drew a dead one standing (${[...r.ids].join(', ')})`);
      ok('LV-45', st.starves > 0 && r.killed > 0 && r.frames > 100, `CONTROL (${tag}): the dry spell went quiet (${st.starves} starve(s), ${r.killed} killed meanwhile, ${r.frames} frames after)`);
      ok('LV-45', r.stood === 0, `(${tag}) ${r.stood} unit-frame(s) after the restart drew a monster standing that the world does not hold alive (${[...r.ids].join(', ')})`);
    }
    ok('LV-45', uncaught > 0, 'CONTROL: every restart had a catch-up to run, so none was the fresh start point that left the dead standing');
  }

  { // LV-32 A SWING NOT REACHED YET IS NOT A DIFFERENCE (live_view_stall on real players, a correction every 17 s: one
    // poll). A page whose first answers landed late runs its clock behind the server's (timeline.js T3 moves a tenth of
    // the way per answer), so each commit names a swing the prediction reaches a moment later. Restarted for it, the
    // page re-seeded at every commit with nothing different. Both ways an answer comes: a commit, and a start point
    // (another client of the party settled first). A real difference is still corrected, and names itself.
    const { LiveLink } = await import(pathToFileURL(join(M.base, 'src/session/live-link.js')).href + V);
    const T0 = LIVE_H.T0, LATE = 3000;
    const run = (answer) => {
      const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
      const srv = LIVE_H.server(LM, mis);
      let clock = T0 + LATE, asked = 0;
      const tl = M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs });
      const link = new LiveLink({ timeline: tl, now: () => clock, emit: () => {}, asked: () => { asked++; } });
      link.from({ hunt_live: srv.live('a'), hunt_server_now_ms: T0 });   // the first answer lands 3 s after the server stamped it
      const frames = (to) => { for (; clock <= to; clock += 16) link.advance(clock); };
      const lags = [];
      for (let n = 1; n <= 8; n++) {
        const at = T0 + n * 16000;
        frames(at);
        const c = srv.commit(at);
        /* the answer is on time from here on; the clock has only moved its tenth per answer */
        const reached = link.engine.hashAt(c.check.world_swing) !== null;
        lags.push(reached);
        link.from(answer === 'commit' ? { hunt_check: c.check, hunt_server_now_ms: at } : { hunt_live: srv.live('a'), hunt_server_now_ms: at });
      }
      frames(T0 + 8 * 16000 + LATE + 2100);
      return { stats: link.stats, want: link.want, asked, ahead: lags.filter((r) => !r).length, link, srv, frames: (t) => frames(t), now: () => clock };
    };
    for (const answer of ['commit', 'start point']) {
      const r = run(answer);
      console.log(`  LV-32 a clock 3 s late, every ${answer}: ${r.ahead} of 8 named a swing not reached; match ${r.stats.match}, diverged ${r.stats.diverged}, unknown ${r.stats.unknown}, reseeds ${r.stats.reseeds}`);
      ok('LV-32', r.ahead >= 4, `CONTROL (${answer}): only ${r.ahead} of 8 answers named a swing the late clock had not reached`);
      ok('LV-32', r.stats.reseeds === 0 && !r.want, `(${answer}) ${r.stats.reseeds} restart(s) and want ${r.want} with nothing different: a swing not reached yet was taken for a difference`);
      ok('LV-32', r.stats.diverged === 0 && r.stats.match >= 7, `(${answer}) the verdicts held for a later swing did not land: match ${r.stats.match}, diverged ${r.stats.diverged}`);
    }
    /* a held verdict that goes against the prediction asks at once; the start point corrects it and names what differs */
    {
      const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
      const srv = LIVE_H.server(LM, mis);
      let clock = T0 + LATE, asked = 0;
      const tl = M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs });
      const link = new LiveLink({ timeline: tl, now: () => clock, emit: () => {}, asked: () => { asked++; } });
      link.from({ hunt_live: srv.live('a'), hunt_server_now_ms: T0 });
      const frames = (to) => { for (; clock <= to; clock += 16) link.advance(clock); };
      const at = T0 + 16000;
      frames(at);
      const c = srv.commit(at);
      link.from({ hunt_check: Object.assign({}, c.check, { world_hash: 'deadbeef' }), hunt_server_now_ms: at });
      ok('LV-32', !link.want && asked === 0 && link.stats.diverged === 0, 'a commit for a swing not reached was judged before the prediction reached it');
      frames(at + LATE);
      ok('LV-32', link.want && asked === 1 && link.stats.diverged === 1, `a held verdict that differs did not ask at once: want ${link.want}, asked ${asked}, diverged ${link.stats.diverged}`);
      const enc = JSON.parse(srv.inst.world);
      const hpAt = M.WS.FIELDS.unit.findIndex(([f]) => f === 'hp');
      const row = enc.u.find((u) => u[1] === 'mon');
      row[hpAt] += 1;
      srv.inst.world = JSON.stringify(enc);
      link.from({ hunt_live: srv.live('a'), hunt_server_now_ms: clock });
      const d = link.takeDiff();
      ok('LV-32', link.stats.reseeds === 1, `a start point that differs did not restart the prediction: ${link.stats.reseeds} restart(s)`);
      ok('LV-32', !!d && d.count === 1 && d.by['mon.hp'] === 1 && d.lines.length === 1, 'the correction did not name what differed: ' + JSON.stringify(d));
      ok('LV-32', link.takeDiff() === null && link.lastDiff === d, 'telemetry took what differed twice, or the bug report lost it');
    }
  }

  { // LV-38 A MEMBER WHO LEFT IS ASKED ABOUT AT ONCE (QA pass 10: a pushed frame that dropped it carries no check, so the prediction fought on
    // with it until the next poll, 15 s): a pose that stops listing a hero it listed asks for the start point, once; a hero no pose has
    // listed yet (it just joined) asks nothing.
    const { LiveLink } = await import(pathToFileURL(join(M.base, 'src/session/live-link.js')).href + V);
    const T0 = LIVE_H.T0;
    const srv = LIVE_H.server(LM, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)]);
    let clock = T0;
    const link = new LiveLink({ timeline: M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs }), now: () => clock, emit: () => {} });
    link.from({ hunt_live: srv.live('a'), hunt_server_now_ms: T0 });
    for (; clock <= T0 + 9000; clock += 16) link.advance(clock);
    const ids = link.engine.heroUnits().map((x) => x.unit);
    const frame = (list) => link.from({ hunt: { pose: { at_ms: clock, units: list.map((u) => ({ u, side: 'hero', x: 1, y: 1 })) } } });
    frame([ids[0]]);
    ok('LV-38', ids.length === 2 && ids.every(Number.isInteger) && link.running(), 'CONTROL: two heroes must be running, got ' + JSON.stringify(ids));
    ok('LV-38', !link.want, 'a hero no pose has listed yet asked for a start point');
    frame(ids);
    ok('LV-38', !link.want, 'a pose listing both asked for a start point');
    frame([ids[0]]);
    ok('LV-38', link.want, 'a pose that stopped listing a hero asked nothing');
    link.want = false;
    frame([ids[0]]);
    ok('LV-38', !link.want, 'the same hero gone was asked about twice');
  }

  { // LV-39 A MATE'S PENDING LEAVE NEVER STANDS THE PICTURE STILL (QA pass 11; played on the local world: 12-22 s, 49 s after a reload).
    // A party of two, the mate presses Leave at 30 s and goes at 64 s; from the press every commit says the viewer's prediction differs until
    // it is handed a start point (a real difference does exactly that). The edge's own rule answers the asks (askOf), so a start point
    // comes with the first ask after the commit and something on screen moves the whole time. CONTROL: under the rule the edge had (a
    // pending leave settles every ask) the same hunt stands. The settle's half, viewed and closed: hunt-sessions-settle LEAVE-FLOOR.
    const T0 = LIVE_H.T0;
    const play = async (gate) => {
      const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
      for (const m of mis) m.hero = Object.assign({}, m.hero, { leaveTogether: false });
      let off = true, starts = 0, seen = null, since = null, still = 0, at = 0, askedAt = 0;
      const leaving = { at: T0 + 30000, leaveAt: T0 + 64000 };
      await playLive(M, LM, book, mis, 90000, ({ s, f, cs }) => {
        at = s;
        if (s < leaving.at || s > leaving.leaveAt) { seen = null; return; }
        const now = JSON.stringify(f.units.filter((u) => !u.under).map((u) => [u.unit, Math.round(u.x * 100), Math.round(u.y * 100), u.bar])) + cs.live.nextAt();   // the standing: a corpse that fades is no hunt
        if (now !== seen) { seen = now; since = s; } else if (s - since > still) still = s - since;
      }, { fps: 20, clears: true, leaving, gate, tamper: (b) => {
        if (at < leaving.at) return;
        askedAt++;
        if (b.hunt_live) { off = false; starts++; }
        if (b.hunt_check && off) b.hunt_check.world_hash = 'not yours';
      } });
      return { still: Math.round(still), starts, asks: askedAt, gone: mis.length === 1 };
    };
    const old = ({ nowMs, fromMs, minMs, members }) => (!(nowMs > fromMs) ? 'early' : members[0].session.leave_at_ms === null && nowMs - fromMs < minMs ? 'floor' : 'settle');
    const was = await play(old), is = await play(null);
    console.log(`  LV-39 a mate's leave pending 34 s: the picture stood at most ${is.still} ms (${is.starts} start point(s), ${is.asks} asks); under the edge's old rule ${was.still} ms (${was.starts}, ${was.asks} asks)`);
    ok('LV-39', was.still > 5000, `CONTROL: under the old rule the picture stood only ${was.still} ms, so the measure cannot see the stall`);
    ok('LV-39', is.gone && was.gone, 'CONTROL: the mate never left');
    ok('LV-39', is.still <= 3000, `the picture stood still ${is.still} ms while a mate's leave was pending`);
    ok('LV-39', is.starts >= 1, 'no ask was answered with a start point while the leave was pending');
    /* AFTER AN OUTAGE, HANDED ITS START POINT AT ONCE: nine asks in a row bring nothing (the burst is spent), then nineteen (the ask backed off
       to 16 s, past the 15 s floor). The server then answers as ever, a commit first, so the very next ask must find the floor. */
    for (const last of [12, 22]) {
      let n = 0, real = null, back = null, dry = 0, now = T0;
      await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)], last === 12 ? 120000 : 300000, ({ s, cs }) => {
        now = s;
        if (real !== null && back === null && cs.live.running()) back = s - real;
        if (real === null && cs.live.stalled()) dry++;
      }, { fps: 10, clears: true, seedless: (k) => { n = k; return k >= 3 && k < last; }, tamper: (b) => { if (n >= last && real === null && b.hunt_check) real = now; } });
      console.log(`  LV-39 ${last - 3} asks that bring nothing: dry ${dry} frames; the live view back ${back} ms after the first commit answered`);
      ok('LV-39', dry > 0 && real !== null, `CONTROL: the view never ran dry (${dry}) or no commit answered it (${real})`);
      ok('LV-39', back !== null && back <= 3000, `a backed-off view was back ${back === null ? 'never' : back + ' ms'} after the server answered its first commit`);
    }
    /* A PREDICTION THAT RUNS OUT asks at once, not at the next ordinary poll; and a joining view's settle that brought nothing still owes its start point. */
    const { LiveLink } = await import(pathToFileURL(join(M.base, 'src/session/live-link.js')).href + V);
    const srv = LIVE_H.server(LM, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)]);
    let clock = T0, armed = 0;
    const link = new LiveLink({ timeline: M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs }), now: () => clock, emit: () => {}, asked: () => { armed++; } });
    link.from({ hunt_live: srv.live('a'), hunt_server_now_ms: T0 }, true);
    for (; clock <= T0 + 28000; clock += 16) link.advance(clock);
    ok('LV-39', !link.want && armed === 0 && link.running(), 'CONTROL: the prediction ran dry before its look-ahead ended');
    for (; clock <= T0 + 40000; clock += 16) link.advance(clock);
    ok('LV-39', link.stats.starves === 1 && link.want && armed === 1, `a prediction that ran dry asked ${armed} time(s) (want a start point: ${link.want}; starves ${link.stats.starves})`);
    const joined = new LiveLink({ timeline: M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs }), now: () => clock, emit: () => {} });
    joined.join(null);
    joined.missed();
    ok('LV-39', joined.want && joined.askDelayMs(NaN) === M.CFG.SESSION_CONFIG.liveAskMs, `a joining view whose settle brought nothing asks again in ${joined.askDelayMs(NaN)} ms`);
  }

  { // LV-44 A HUNT'S END ON SCREEN IS ASKED THEN (QA pass 12: a boss room's end stood 2.8 to 13.8 s, a ground's death up to 29): with the last
    // blow the canvas draws (a death, the party coming home), or at its boundary (stamina), one ask that says `end`, its `liveAskMs` away. The
    // server's engine ends the hunt at that instant, at the same boundary. Short of it the ask comes again; settled past it with the hunt open
    // the end was a mate's, or it is none and the prediction starts again from the next start point. The closed half: hunt-sessions-settle END-FLOOR.
    const { LiveLink } = await import(pathToFileURL(join(M.base, 'src/session/live-link.js')).href + V);
    const T0 = LIVE_H.T0, askMs = M.CFG.SESSION_CONFIG.liveAskMs;
    const frail = (mi) => Object.assign(mi, { hp: 1, huntSession: Object.assign({}, mi.huntSession, { bag: {}, onEmpty: 'end' }) });
    const play = (mis, hunt) => {
      for (const m of mis) if (hunt) m.huntId = hunt;
      const srv = LIVE_H.server(LM, mis, hunt ? { hunt } : undefined);
      let clock = T0;
      const r = { srv, asks: [], hit: null, stats: null };
      const tl = M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs });
      tl.subscribe((ev) => { if (ev.type === 'dmg' || ev.type === 'kill') r.hit = clock; });
      r.link = new LiveLink({ timeline: tl, now: () => clock, emit: () => {}, asked: () => { r.asks.push({ at: clock, kind: r.link.confirming(), ms: r.link.askDelayMs(NaN) }); } });
      r.link.from({ hunt_live: srv.live(mis[0].user), hunt_server_now_ms: T0 });
      r.now = () => clock;
      r.frames = (to) => { for (; clock <= to; clock += 16) { r.link.advance(clock); tl.advance(clock); } };
      r.till = (span) => { while (!r.asks.length && clock < T0 + span) r.frames(clock + 16); return r.asks[0] || null; };
      r.check = (settled, x) => r.link.from(Object.assign({ hunt_server_now_ms: clock }, x || { hunt_check: { world_swing: 1, world_hash: r.link.engine.hashAt(1), settled_to_ms: settled, seeds: null } }), true);
      return r;
    };
    /* a death: with its last blow, and the server's engine at that instant ends it at the same boundary */
    /* (on the Sewer, whose four drain rats fell a frail Level 1 tank on every engine: in the Cellar two misses and the out-of-fight regen of
       its walk could keep it standing, as lane/engine-movement's way round the cellar rats did) */
    {
      const r = play([frail(LIVE_H.memberOf(LM, 'a', 0, 'tank', 1))], 'millrace_sewer');
      const ask = r.till(30000), end = r.link.engine.end();
      ok('LV-44', !!ask && !!end, 'CONTROL: the frail hero never fell in 30 s');
      if (ask && end) {
        r.frames(ask.at + 400);
        console.log(`  LV-44 a death: asked ${ask.at - r.hit} ms from its last blow on the canvas, ${end.at - ask.at} ms before its boundary, as ${ask.kind} in ${ask.ms} ms`);
        ok('LV-44', Math.abs(ask.at - r.hit) <= 200, `a death was asked ${ask.at - r.hit} ms from its last blow on the canvas`);
        ok('LV-44', end.at - ask.at >= 100, `a death was asked ${end.at - ask.at} ms before its boundary, want it at the last blow of the swing it falls in`);
        ok('LV-44', ask.kind === 'end' && ask.ms === askMs, `a death on screen was asked as ${ask.kind} in ${ask.ms} ms (want 'end' in ${askMs})`);
        const c = r.srv.commit(ask.at);
        ok('LV-44', !!c && c.ends.length === 1 && c.ends[0].reason === 'died' && r.srv.inst.settled_to_ms === end.at, `the server's engine at that instant: ${JSON.stringify(c && c.ends)}, settled to ${r.srv.inst.settled_to_ms - end.at} ms of the boundary`);
        /* answered short of it: again, as the end's, backing off as a start point's ask; a frame and a floor's start point change nothing */
        r.check(end.at - 4000);
        ok('LV-44', r.link.want && r.link.confirming() === 'end' && r.link.askDelayMs(NaN) === askMs, `answered short of the end it wants ${r.link.want}, ${r.link.confirming()} in ${r.link.askDelayMs(NaN)} ms`);
        const floor = LIVE_H.server(LM, [Object.assign(frail(LIVE_H.memberOf(LM, 'a', 0, 'tank', 1)), { huntId: 'millrace_sewer' })], { hunt: 'millrace_sewer' }).live('a');
        r.check(null, { hunt_live: floor });
        ok('LV-44', r.link.want && r.link.confirming() === 'end' && r.link.askDelayMs(NaN) === askMs * 2, `a floor's start point short of the end left it wanting ${r.link.want}, ${r.link.confirming()} in ${r.link.askDelayMs(NaN)} ms`);
        r.link.missed(); r.link.missed();
        ok('LV-44', r.link.askDelayMs(NaN) === askMs * 8, 'an end no answer comes for is asked every ' + r.link.askDelayMs(NaN) + ' ms');
        r.frames(end.at + 3000);
        ok('LV-44', r.asks.length === 1, `one end was asked about ${r.asks.length} times by the frame loop`);
        ok('LV-44', r.link.ended(), 'CONTROL: the prediction did not end');
        /* settled past it, the hunt open: the end is none, and a start point the prediction agrees with starts it again */
        const before = r.link.stats.reseeds;
        r.check(end.at);
        ok('LV-44', r.link.confirming() !== 'end' && r.link.want, `denied, it wants ${r.link.want} and asks ${r.link.confirming()}`);
        r.check(null, { hunt_live: floor });
        ok('LV-44', r.link.stats.reseeds === before + 1, 'a denied end left the prediction standing (' + (r.link.stats.reseeds - before) + ' restarts)');
      }
    }
    /* a clock's end: stamina, at its boundary */
    {
      const mi = LIVE_H.memberOf(LM, 'a', 0, 'tank', 6);
      mi.huntSession = Object.assign({}, mi.huntSession, { staminaMs: 9000 });
      const r = play([mi]);
      const ask = r.till(30000), end = r.link.engine.end();
      ok('LV-44', !!ask && ask.kind === 'end' && end.at === T0 + 10000 && ask.at - end.at >= 0 && ask.at - end.at <= 32, `a stamina end was asked ${ask && ask.at - T0} ms in, as ${ask && ask.kind} (its boundary ${end && end.at - T0})`);
      r.link.off();
      ok('LV-44', r.link.confirming() === false && r.link.askDelayMs(NaN) === null, 'the end outlived the hunt: the next one asks ' + r.link.confirming());
    }
    /* a mate's: the viewer fights on (The rest hunt on), asks about it once, and goes back to confirming once the server is past it */
    {
      /* an archer and a frail mace on the Sewer: the mace is the one hit (on the Thicket, whose wolves lie all round the glade since 2026-12-27, he walks
         longer to his first pull and heals on the way) */
      const pair = () => [LIVE_H.memberOf(LM, 'a', 0, 'ranger', 6), frail(LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 1))];
      const mis = pair();
      for (const m of mis) m.hero = Object.assign({}, m.hero, { leaveTogether: false });
      const r = play(mis, 'millrace_sewer');
      const ask = r.till(30000), end = r.link.engine.end();
      ok('LV-44', !!ask && ask.kind === 'end' && r.link.running(), `a mate's end: ${JSON.stringify(ask)}, the viewer ${r.link.running() ? 'fights on' : 'stopped'}`);
      if (ask && end) {
        r.frames(end.at + 1000);
        r.link.from({ hunt_server_now_ms: r.now() });
        ok('LV-44', r.link.confirming() === 'end', 'a plain read took the mate\'s end off the ask');
        r.check(end.at + 2000);
        ok('LV-44', r.link.confirming() !== 'end', 'a mate\'s end is still asked about with the server past it');
        ok('LV-44', !r.link.want, 'a mate\'s end the server agrees with asked for a start point besides');
        r.frames(end.at + 6000);
        ok('LV-44', r.asks.length === 1 && r.link.confirming() === true, `a mate's one end was asked ${r.asks.length} times; the view asks ${r.link.confirming()}`);
      }
      /* All come home too: a mate's death sends only that hero home (lane/bag-full-party, hunt-sessions.js ENDS_ALONE; 12-targets 2.4), so the
         viewer fights on after the same one ask */
      const h = play(pair(), 'millrace_sewer'), a2 = h.till(30000);
      if (a2 && h.link.engine.end()) h.frames(h.link.engine.end().at + 400);
      ok('LV-44', !!a2 && a2.kind === 'end' && h.link.running() && !h.link.ended(), `a mate's death under All come home was asked ${JSON.stringify(a2)}; the prediction ${h.link.ended() ? 'ended' : 'runs on'}`);
    }
  }

  { // LV-43 THE HUD PLAYS WITH THE CANVAS FROM THE FIRST BLOW (QA pass 11 B, 7 of 7: 156/156 and Food x150 for 35 s while the hero was hit and ate;
    // a room's boss at 100% for 28 to 48 s). A hunt entered from town has no saved world until its first save, up to a flush (90 s) away, so every
    // envelope of it names no unit, no mana and no pose. VIEWED: from the first blow the screen plays, the HP orb, mana, food and its slot count,
    // the cooldown's unit, the party rows (a mate's HP and mana too) and the analyzer's supplies read what it plays, and a later save replaces each.
    // BROWSER CLOSED: the same members settled in one go hold exactly the mana and the bag the HUD showed at that instant.
    const START = 30;
    const heroes = () => {
      const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
      mis.forEach((mi, i) => { mi.hero = LM.SPAWN.heroSetup({ weaponType: i ? 'hammer' : 'shield', options: {}, bar: [
        { action: { type: 'ability', id: 'power_strike' }, conditions: [], join: 'and' },
        { action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 90 }], join: 'and' }], partyRoles: ['tank', 'melee_dps'], leaveTogether: true, lead: i === 0 }); });
      return mis;
    };
    const unsaved = (e) => {
      e.hunt.session.bag = [{ item: 'cooked_shrimp', left: START, loaded: START, essential: true }];
      e.hunt.hero = Object.assign({}, e.hunt.hero, { unit: null, mana: null, hp: null, hp_max: 1e6 });
      e.hunt_analyzer = null;
      e.party.self = null; e.party.leader = null;
      for (const m of e.party.members) Object.assign(m, { unit: null, hunting: true, mana: null, mana_max: null, hp: null, hp_max: null });
    };
    const first = {}, seen = {}, off = { hp: 0, mana: 0, mate: 0, food: 0, bar: 0 };
    let frames = 0, named = null, cost = null, unitOff = 0, rows = null;
    const full = new Map();   // a pool's most so far: it moved once it reads less
    const note = (k, s) => { if (seen[k] === undefined) seen[k] = s; };
    const cs = await playLive(M, LM, book, heroes(), 40000, ({ s, f, cs, T0 }) => {
      if (s < T0 + 500 || !cs.live.running()) return;
      const me = cs.live.selfUnit(), mate = (cs.live.heroUnits().find((x) => !x.self) || {}).unit;
      if (!Number.isInteger(me) || !Number.isInteger(mate)) return;
      frames++;
      if (named === null) { named = s - T0; cs.timeline.subscribe((ev) => {
        if (ev.type === 'dmg' && ev.t === me) note('blow', cs.now());
        if (ev.type === 'cast' && ev.u === mate) note('mateCast', cs.now());
        if (ev.type === 'eat' && ev.u === me) note('eat', cs.now());
        if (ev.type === 'cast' && ev.u === me) note('cast', cs.now());
        if (ev.type === 'cast' && ev.u !== M.HSX.huntOf(cs).hero.unit && ev.u === me) unitOff++;   // the cooldown ember's one test (action-bar.js watchCasts)
      }); }
      const v = M.CSX.heroVitalsOf(cs), r = M.PP.liveRoster(cs, M.PP.rosterOf(cs));
      const mine = r.members.find((m) => m.seat === 0), other = r.members.find((m) => m.seat === 1);
      const food = (M.HUDP.carriedNow(cs) || []).find((l) => l.id === 'cooked_shrimp');
      const since = M.HUDP.suppliesSince(cs);
      const bar = cs.timeline.hpAt(me, cs.now()), mateBar = cs.timeline.hpAt(mate, cs.now());
      if (!bar || v.hp !== bar.hp || !mine || mine.hp !== bar.hp) off.hp++;
      if (!mateBar || !other || other.hp !== mateBar.hp) off.mate++;
      if (v.mana === null || !mine || mine.mana !== v.mana || !other || other.mana === null) off.mana++;
      if ((food ? food.qty : 0) !== START - ((since && since.used.cooked_shrimp) || 0) || M.HUDP.stockNow(START, since && since.used, 'cooked_shrimp') !== (food ? food.qty : 0)) off.food++;
      if (f.hero && f.hero.bar !== undefined && f.hero.bar < 1 && !(f.hero.mana >= 0 && f.hero.mana <= 1)) off.bar++;
      for (const [k, n] of [['mana', v.mana], ['mateMana', other && other.mana]]) { if (full.has(k) && n < full.get(k) && first[k] === undefined) first[k] = cs.now(); full.set(k, Math.max(n ?? 0, full.get(k) ?? 0)); }
      /* THE FIRST HIT THE SCREEN PLAYS is the first frame the canvas draws the hero hurt, after a blow: a blow its own instant heals away (the
         bar's food under 90% eaten in the same sub-step, lane/engine-movement's Cellar opening) moves no bar, so it is no hit to time */
      if (seen.blow !== undefined && seen.hit === undefined && bar && bar.hp < bar.maxHp) note('hit', cs.now());
      for (const [k, moved] of [['hp', bar && bar.hp < bar.maxHp && v.hp < bar.maxHp], ['food', food && food.qty < START]]) if (moved && first[k] === undefined) first[k] = cs.now();
      if (first.row === undefined && M.HUDP.heroNow(cs, { supplies: [], waste: 0, balance: 0 }).supplies.some((x) => x.item === 'cooked_shrimp' && x.count > 0)) first.row = cs.now();
      rows = since; cost = v.mana;
    }, { env: unsaved, clears: true });
    const stats = cs.liveStats();
    const late = (k, ev) => (first[k] === undefined || seen[ev] === undefined ? null : first[k] - seen[ev]);
    console.log('  LV-43 units named ' + named + ' ms after the first swing; hit -> HP ' + late('hp', 'hit') + ' ms, eat -> food ' + late('food', 'eat') + ' ms, eat -> supplies row ' + late('row', 'eat') + ' ms, cast -> mana ' + late('mana', 'cast')
      + ' ms; ' + frames + ' frames, off ' + JSON.stringify(off) + '; used ' + JSON.stringify(rows && rows.used) + ', mana ' + cost + ', ' + JSON.stringify(stats));
    ok('LV-43', frames > 1000 && seen.hit !== undefined && seen.mateCast !== undefined && seen.eat !== undefined && seen.cast !== undefined && stats.reseeds === 0,
      'CONTROL: ' + frames + ' frames, events ' + JSON.stringify(seen) + ', restarts ' + stats.reseeds);
    ok('LV-43', off.hp === 0, 'the HP orb or the own party row stood off the bar over the hero in ' + off.hp + ' of ' + frames + ' frames before any save');
    ok('LV-43', off.mate === 0, "a mate's row stood off its bar in " + off.mate + ' of ' + frames + ' frames before any save');
    ok('LV-43', off.mana === 0, 'mana read nothing, or two numbers, in ' + off.mana + ' of ' + frames + ' frames before any save');
    ok('LV-43', off.food === 0, 'the food socket and its slot disagreed in ' + off.food + ' of ' + frames + ' frames');
    ok('LV-43', off.bar === 0, 'the bar over the hero drew no mana in ' + off.bar + ' frames');
    ok('LV-43', unitOff === 0 && seen.cast !== undefined, unitOff + ' cast(s) of the hero were not read as its own (no cooldown showed)');
    for (const [k, ev, budget] of [['hp', 'hit', 34], ['food', 'eat', 34], ['row', 'eat', 34], ['mana', 'cast', 34], ['mateMana', 'mateCast', 34]]) {
      const ms = late(k, ev);
      ok('LV-43', ms !== null && ms <= budget, 'the ' + k + ' moved ' + ms + ' ms after the first ' + ev + ' the screen played (budget ' + budget + ': two frames)');
    }
    /* BROWSER CLOSED: the same two heroes settled in ONE go to the prediction's own instant hold the mana and the bag the HUD showed there */
    const at = cs.live.nextAt() - LM.CB.tickMs, mis = heroes();
    const closed = LIVE_H.server(LM, mis);
    closed.commit(at);
    const world = LM.WS.decodeStored(JSON.parse(closed.inst.world));
    const g = cs.live.gainsSince(LIVE_H.T0), shown = g.playedAt(closed.inst.settled_to_ms) || { heroes: {}, used: {} };
    const truth = world.units.filter((u) => u.side === 'hero').map((u) => [u.id, u.mana, Array.isArray(u.otHp), Array.isArray(u.otMana)]);
    const hud = truth.map(([id]) => { const x = shown.heroes[id] || {}; return [id, x.mana, x.eating, x.drinking]; });
    const bagLeft = mis[0].huntSession.bag.cooked_shrimp.left, hudLeft = START - (shown.used.cooked_shrimp || 0);
    console.log('  LV-43 closed at ' + (closed.inst.settled_to_ms - LIVE_H.T0) + ' ms: server ' + JSON.stringify(truth) + ' bag ' + bagLeft + ', the HUD ' + JSON.stringify(hud) + ' bag ' + hudLeft);
    ok('LV-43', truth.length === 2 && bagLeft < START, 'CONTROL: the closed run spent nothing');
    ok('LV-43', JSON.stringify(hud) === JSON.stringify(truth) && hudLeft === bagLeft, 'browser closed the server holds ' + JSON.stringify(truth) + ' and ' + bagLeft + ' shrimp, the HUD showed ' + JSON.stringify(hud) + ' and ' + hudLeft);
    /* A SAVE REPLACES IT: the save at that instant is the base, and nothing played before it is taken off again */
    const after = cs.live.gainsSince(closed.inst.settled_to_ms).playedAt(closed.inst.settled_to_ms) || { used: {} };
    ok('LV-43', !after.used.cooked_shrimp, 'a save that already holds the uses had ' + JSON.stringify(after.used) + ' taken off it again');
  }
  { // LV-43b A CALLED ROOM'S BOSS BAR BEFORE ANY SAVE: the pose lists nothing, the canvas plays him: the bar reads the HP he is drawn with, from the first blow.
    const hunt = 'millrace_sewer_called', kind = 'rat_king_called';
    const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 34), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 34)];
    for (const mi of mis) { mi.huntId = hunt; mi.hp = 1e9; }
    const el = stubEl();
    let hitAt = null, fellAt = null, frames = 0, wrong = 0, said = null;
    await playLive(M, LM, book, mis, 30000, ({ s, cs, T0 }) => {
      if (s < T0 || !cs.live.running()) return;
      const boss = cs.timeline.units().find((u) => cs.timeline.kindOf(u) === kind);
      if (boss === undefined) return;
      const hp = cs.timeline.hpAt(boss, cs.now());
      if (!hp) return;
      frames++;
      const pm = Math.round((hp.hp * 1000) / hp.maxHp);
      if (Math.ceil(pm / 10) < 100 && hitAt === null) hitAt = s;   // the first blow a whole percent shows
      M.BB.renderBossBar.patch(el, { character: cs, now: () => cs.now() });
      said = el.querySelector('.hs-boss-state').textContent;
      if (said !== '100%' && fellAt === null) fellAt = s;
      const row = M.MONSTERS[kind].phases;
      if (pm > row.addsPm && said !== Math.ceil(pm / 10) + '%') wrong++;
    }, { hunt, env: (e) => { e.hunt.hunt_id = hunt; e.hunt.hero = Object.assign({}, e.hunt.hero, { unit: null }); for (const m of e.party.members) m.unit = null; }, fps: 20, travelMs: 1500 });
    console.log('  LV-43b the boss bar: first blow to first move ' + (hitAt === null || fellAt === null ? null : fellAt - hitAt) + ' ms, ' + wrong + ' of ' + frames + ' frames off his own bar, last "' + said + '"');
    ok('LV-43b', frames > 100 && hitAt !== null, 'CONTROL: the boss was drawn in ' + frames + ' frames, first blow ' + hitAt);
    ok('LV-43b', fellAt !== null && fellAt - hitAt <= 0 && wrong === 0, 'the boss bar moved ' + (fellAt === null ? 'never' : fellAt - hitAt + ' ms') + ' after his first blow, ' + wrong + ' of ' + frames + ' frames off the HP he is drawn with');
    /* KILLED AND HIS BODY CLEARED AWAY, before the room's end is saved: the pose is the last save's, and he reads 0, neither its HP nor a full bar */
    const e = clone(LIVE), room = stubEl();
    Object.assign(e.hunt, { hunt_id: hunt, pose: { at_ms: 1000, units: [{ u: 9, x: 1, y: 1, side: 'monster', kind, hp: 400, hp_max: 1000, alive: true }] } });
    const tl = M.TL.createTimeline({ delayMs: 0 });
    tl.ingest({ serverNowMs: 5000, fromMs: 1000, units: { 9: [kind, 1000, 400] }, track: [{ u: 9, x: 1, y: 1, atMs: 1000 }] }, 5000);
    const read = () => { M.BB.renderBossBar.patch(room, { character: { read: (k) => e[k], timeline: tl, now: () => 5000 }, now: () => 5000 }); return room.querySelector('.hs-boss-fill').style.getPropertyValue('width'); };
    const stood = read(); tl.forget(9, 5000); const lay = read();
    ok('LV-43b', stood === '40%' && lay === '0%', 'a room boss killed and cleared away reads ' + lay + ' (standing, ' + stood + ')');
  }

  { // LV-43c A DEAD BOSS'S BAR NEVER COMES BACK (Tyler 2026-12-23: Chief Coppercap dead, the party walked on, his bar at 11% until the next save): the last
    // save landed mid-fight, so its pose holds him alive and hurt. From his kill on the canvas until the next save the bar says he fell, then steps aside.
    const hunt = 'coppercap_warrens', kind = 'chief_coppercap', KEEP_MS = 25000;
    const mis = ['tank', 'melee_dps', 'ranger', 'melee_dps'].map((role, i) => Object.assign(LIVE_H.memberOf(LM, 'lv43c' + i, i, role, 74), { huntId: hunt }));
    const el = stubEl();
    let boss, now = 0, hurtAt = null, killAt = null, savedAt = null, after = 0, said = null, fell = 0, frames = 0;
    await playLive(M, LM, book, mis, 420000, ({ s, cs, T0 }) => {
      if (s < T0 || !cs.live.running() || (killAt !== null && s > killAt + KEEP_MS)) return;
      if (boss === undefined) { boss = cs.timeline.units().find((u) => cs.timeline.kindOf(u) === kind); if (boss !== undefined) cs.timeline.subscribe((ev) => { if (ev.type === 'kill' && ev.t === boss) killAt = now; }); }
      now = s;
      const hp = boss === undefined ? null : cs.timeline.hpAt(boss, cs.now());
      if (hurtAt === null && hp && hp.hp > 0 && hp.hp < hp.maxHp * 0.6) hurtAt = s;
      M.BB.renderBossBar.patch(el, { character: cs, now: () => cs.now() });
      if (killAt === null) return;
      frames++;
      const up = !el.classList.contains('is-quiet'), dead = el.querySelector('.hs-boss').classList.contains('is-fell');
      if (up && dead) fell++;
      if (up && !dead) { after++; said = el.querySelector('.hs-boss-state').textContent; }
    }, { hunt, fps: 10, travelMs: 1500, posed: true, gate: ({ nowMs, fromMs }) => {
      if (!(nowMs > fromMs)) return 'early';
      if (hurtAt === null ? nowMs - fromMs >= 15000 : savedAt === null) { if (hurtAt !== null) savedAt = nowMs; return 'settle'; }
      return 'floor';
    } });
    console.log('  LV-43c a dead boss: killed ' + (killAt - LIVE_H.T0) + ' ms in, last saved ' + (killAt - savedAt) + ' ms before; ' + frames + ' frames after, ' + fell + ' saying he fell, ' + after + ' with him still up ("' + said + '")');
    ok('LV-43c', killAt !== null && savedAt !== null && savedAt < killAt && frames > 100, 'CONTROL: killed ' + killAt + ', saved mid-fight ' + savedAt + ', ' + frames + ' frames after');
    ok('LV-43c', after === 0, 'a dead boss stood on his bar at "' + said + '" in ' + after + ' of ' + frames + ' frames until the next save');
    ok('LV-43c', fell > 20, 'the bar said he fell in ' + fell + ' frames');
  }

  { // LV-44b A BOSS'S DEATH ON SCREEN IS SAVED THEN (Tyler 2026-12-23: Chief Coppercap fell and his loot showed a minute later). A viewed four fells
    // him, its polls answered by the edge's own rules. The last save lies past the floor, then a mate's lands inside it. The server's half, viewed
    // and closed: tests/hunt-sessions-settle.mjs BOSS-SAVE and tests/hunt-look.mjs BOSS.
    const hunt = 'coppercap_warrens', kind = 'chief_coppercap', LOST_MS = 9000;
    for (const [tag, near, lost] of [['the last save past the floor', false, 0], ['a mate saved inside the floor', true, 0], ['no answer for 9 s after his death', false, LOST_MS]]) {
      const KEEP_MS = 14000 + lost * 2;
      /* (Level 80 since 2026-12-23: at 90, with each weapon type's own abilities, an ordinary poll's save took the kill in 600 ms before it was on
         screen, so none of the three waited on his death's own ask) */
      const mis = ['tank', 'melee_dps', 'ranger', 'melee_dps'].map((role, i) => Object.assign(LIVE_H.memberOf(LM, 'lv43c' + i, i, role, 80), { huntId: hunt }));
      const asks = [];
      let boss, now = 0, killAt = null, hurt = false, mateAt = null, savedAt = null, told = null, last = null;
      await playLive(M, LM, book, mis, 420000, ({ s, cs, T0 }) => {
        if (s < T0 || !cs.live.running() || (killAt !== null && s > killAt + KEEP_MS)) return;
        if (boss === undefined) { boss = cs.timeline.units().find((u) => cs.timeline.kindOf(u) === kind); if (boss !== undefined) cs.timeline.subscribe((ev) => { if (ev.type === 'kill' && ev.t === boss) killAt = now; }); }
        now = s;
        const hp = boss === undefined ? null : cs.timeline.hpAt(boss, cs.now());
        if (hp && hp.hp > 0 && hp.hp < hp.maxHp * 0.25) hurt = true;
        if (killAt === null) last = cs.liveLink.settledToMs;
        else if (told === null && savedAt !== null && cs.liveLink.settledToMs > killAt) told = s;
      }, { hunt, fps: 10, travelMs: 1500, latencyMs: 850, clears: true, confirms: true,
        mate: (s) => { if (!near || !hurt || mateAt !== null) return false; mateAt = s; return true; },
        lost: (s) => lost > 0 && killAt !== null && s < killAt + lost,
        asks: (b, s) => asks.push({ at: s, confirm: b.confirm }),
        tamper: (b) => { if (killAt !== null && savedAt === null && b.accrued === true && b.hunt_check.settled_to_ms > killAt) savedAt = asks[asks.length - 1].at; } });
      const after = asks.filter((a) => killAt !== null && a.at >= killAt - 100 && a.at <= killAt + KEEP_MS), saves = after.filter((a) => savedAt !== null && a.at <= savedAt);
      console.log(`  LV-44b ${tag}: killed ${killAt - LIVE_H.T0} ms in, last settled ${killAt - (mateAt ?? last)} ms before; asked ${after.map((a) => (a.at - killAt) + ' ms ' + a.confirm).join(', ')}; saved ${savedAt - killAt} ms after, the page told ${told - killAt} ms after`);
      ok('LV-44b', killAt !== null && (!near || (mateAt !== null && killAt > mateAt && killAt - mateAt < LM.HS.HUNT_SETTLE_MIN_MS)), `CONTROL (${tag}): killed ${killAt}, a mate's save ${mateAt}`);
      if (killAt === null) continue;
      ok('LV-44b', !asks.some((a) => a.at < killAt - 100 && a.confirm === 'end'), `(${tag}) a lesser kill was asked about`);
      ok('LV-44b', after.length > 0 && after[0].at - killAt <= 1000 && after[0].confirm === true, `(${tag}) his death was asked ${after[0] && after[0].at - killAt} ms after it, as ${after[0] && after[0].confirm}`);
      if (lost) {   // the save failed: tried again at 1, 2, 4 s ..., never a flood, and saved once the server answers
        const failed = after.filter((a) => a.at < killAt + lost);
        ok('LV-44b', failed.length >= 2 && failed.length <= 5, `(${tag}) ${failed.length} asks were sent while none was answered`);
        ok('LV-44b', told !== null && told - killAt <= lost * 2 + 2000, `(${tag}) the page was told of the save ${told === null ? 'never' : told - killAt + ' ms after his death'}`);
        ok('LV-44b', after.length - saves.length <= 1, `(${tag}) ${after.length - saves.length} asks came after the save`);
        continue;
      }
      ok('LV-44b', told !== null && told - killAt <= 3000, `(${tag}) the page was told of the save ${told === null ? 'never' : told - killAt + ' ms after his death'}`);
      ok('LV-44b', saves.length === (near ? 2 : 1) && (!near || saves[1].confirm === 'end'), `(${tag}) one death took the asks ${saves.map((a) => a.confirm).join(', ')}`);
      ok('LV-44b', after.length - saves.length <= 1, `(${tag}) ${after.length - saves.length} asks came in the ${KEEP_MS} ms after the save`);
    }
  }

  { // LV-64 A WATCHED DEATH STAYS WHERE IT PLAYED: a frail tank dies on screen, its end is asked and answered while the fall still plays
    const CFGS = M.CFG.SESSION_CONFIG, hunt = 'millrace_sewer', delays = new Set();
    const FH = await import(pathToFileURL(join(M.base, 'src/session/fall-hold.js')).href + V);
    const tank = LIVE_H.memberOf(LM, 'lv64', 0, 'tank', 1);
    Object.assign(tank, { hp: 150, huntId: hunt, huntSession: Object.assign({}, tank.huntSession, { bag: {}, onEmpty: 'end' }) });
    let diedAt = null, unit = 1, held = 0, fell = false, town = false, session = null;
    await playLive(M, LM, book, [tank], 260000, ({ s, f, cs }) => {
      if (town) return;
      session = cs;
      const end = cs.live.end && cs.live.end();
      if (end && diedAt === null) { diedAt = end.at; unit = cs.live.selfUnit(); }
      if (f.hero && f.hero.under) fell = true;
      if (cs.read('hunt').ended === true) {
        if (!FH.fallHoldLeft(cs, 'x', s)) { town = true; return; }
        held++; delays.add(cs.timeline.delayMs());
      }
      FH.noteHuntFrame(cs, s, f.fall);
    }, { hunt, latencyMs: 400, confirms: true, fps: 30, clears: true,
      env: (e) => { if (diedAt !== null) { e.hunt.ended = true; e.hunt.end_reason = 'died'; e.hunt.pose = null; e.hunt.hero.unit = unit; e.party = null; } } });
    ok('LV-64', fell && held > 0 && town, `CONTROL: the frail hero ${fell ? 'fell' : 'never fell'}, the hunt stayed on screen ${held} frames after its end, then town ${town}`);
    ok('LV-64', delays.size === 1 && delays.has(CFGS.liveDelayMs), `with the fall on screen the picture played ${[...delays].join(', ')} ms behind (want ${CFGS.liveDelayMs}, where it was)`);
    const at = Date.parse(session.read('now')), next = envFor(at, at, [{ unit: null, name: 'Hero 1', weapon: 'sword' }]);
    next.version = session.record.version + 1;
    next.hunt.session_id = next.hunt.session.id = '32808e42-2b63-4790-b8f3-13b68caa3228';
    ok('LV-64', session._take(next, 'load') && session.read('hunt').ended === false && !session.live.running(), 'CONTROL: the next hunt did not open');
    ok('LV-64', session.timeline.delayMs() === CFGS.huntPlaybackDelayMs, `the next hunt opens ${session.timeline.delayMs()} ms behind, before its start point (want ${CFGS.huntPlaybackDelayMs})`);
    session.close();
  }

  { // LV-33 EVERY BROWSER COMPUTES THE SERVER'S WORLD: the engine reads no Math function whose last bit the spec leaves
    // to each JS engine (V8's Math.hypot differs from the rounded root on a third of integer pairs; roles.js's kite
    // compared two of them), so a Firefox prediction cannot leave the edge's V8 on one. sqrt and the rounders are exact.
    const { readdirSync } = await import('node:fs');
    const core = ['combat-sim', 'combat', 'member', 'hunt-rewards', 'action-rules', 'mitigation', 'vitals', 'xp', 'progression', 'buffs', 'perks', 'rng', 'ammo', 'hunt-ground', 'hunt-spawn', 'hunt-track', 'party-split']
      .map((f) => 'src/core/' + f + '.js');
    const hunt = readdirSync(join(M.base, 'src/core/hunt')).filter((f) => f.endsWith('.js')).map((f) => 'src/core/hunt/' + f);
    const bad = [];
    for (const f of [...core, ...hunt]) {
      const code = readFileSync(join(M.base, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      for (const [m] of code.matchAll(/Math\.(hypot|pow|exp|expm1|log|log2|log10|log1p|sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|cbrt)\b|\w\s\*\*\s\w/g)) bad.push(f + ': ' + m);
    }
    console.log(`  LV-33 ${core.length + hunt.length} engine files read: ${bad.length} use(s) of last-bit Math`);
    ok('LV-33', bad.length === 0, 'the engine reads Math a browser may answer differently from the edge: ' + bad.slice(0, 5).join(', '));
  }

  { // LV-30 THE SNAPSHOT NAMES EVERY UNIT (Andy #65: "[hunt-scene] no sprite for unit N (null)" in almost every report).
    // A Sewer four at its top density on the real settle, committed every 10 s: each stored world's hunt-section pose
    // (hr_hunt_section_view lists every unit: poseOf) read through the client's reader (hunt-sections.js huntOf), whose
    // units name and size what the scene draws from a read alone (a reload, a hero switched back to). Every monster has
    // its kind, the fullest world too: kept to 64, the newest spawns of a 76-unit world had none and were drawn nowhere.
    const mis = ['tank', 'ranger', 'mage', 'healer'].map((role, i) => {
      const mi = LIVE_H.memberOf(LM, 'q' + i, i, role, 20);
      mi.huntId = 'millrace_sewer';
      mi.hero = Object.assign({}, mi.hero, { density: 12 });
      return mi;
    });
    const srv = LIVE_H.server(LM, mis, { hunt: 'millrace_sewer' });
    let most = 0, worlds = 0, endedAt = null;
    const unnamed = new Set();
    for (let t = LIVE_H.T0 + 10000; t <= LIVE_H.T0 + 600000; t += 10000) {
      if (!srv.commit(t)) continue;
      /* a hunt that ended (the party fell, or ran out) stores no world: there is no pose to read after it (the CONTROL below still
         wants a world past 64 units, so an early end is red there, never a silent short run) */
      if (!srv.inst.world) { endedAt = t - LIVE_H.T0; break; }
      const pose = poseOf(LM, srv.inst);
      const h = M.HSX.huntOf({ read: (k) => (k === 'hunt' ? { session_id: 's-lv28', hunt_id: 'millrace_sewer', pose } : undefined) });
      worlds++;
      most = Math.max(most, pose.units.length);
      for (const p of pose.units) if (p.side === 'monster' && !((h.units.get(p.u) || {}).kind)) unnamed.add(p.u);
    }
    console.log(`  LV-30 Sewer four at density 12, 10 min: ${worlds} commits${endedAt === null ? "" : " (the hunt ended at " + endedAt / 1000 + " s)"}, at most ${most} units in one pose; ${unnamed.size} monster(s) the reader left with no kind`);
    ok('LV-30', most > 64, `CONTROL: the fullest Sewer world listed ${most} units (want > 64: the case the old 64-unit reader cut)`);
    ok('LV-30', unnamed.size === 0, `${unnamed.size} monster(s) of the snapshot reached the scene with no kind (${[...unnamed].slice(0, 6).join(', ')}): drawn nowhere`);
  }

  { // LV-60 ONE BODY A MONSTER (owner 2026-12-18): see the list at the top. A four on the real engine, drawn a frame at a time.
    const GAP = 0.5, HELD_MS = 300, FPS = 20, HERO = /^outfit_/;
    for (const [hunt, level] of [['millrace_sewer', 20], ['pyre_field', 80]]) {
      const mis = ['tank', 'ranger', 'mage', 'healer'].map((role, i) => Object.assign(LIVE_H.memberOf(LM, 'lv60' + i, i, role, level), { huntId: hunt }));
      const runs = new Map(), fell = new Map();
      let frames = 0, pairs = 0, corpses = 0, longest = 0, worst = null, lain = 0;
      await playLive(M, LM, book, mis, 120000, ({ s, f, cs, T0 }) => {
        if (s < T0) return;
        frames++;
        const up = f.units.filter((d) => !d.under && !HERO.test(d.id) && d.alpha > 0.3), near = new Set();
        for (const d of f.units) if (d.under && !HERO.test(d.id)) { if (!fell.has(d.unit)) fell.set(d.unit, s); lain = Math.max(lain, s - fell.get(d.unit)); }
        for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
          if (Math.hypot(up[i].x - up[j].x, up[i].y - up[j].y) >= GAP - 1e-6) continue;
          const k = up[i].unit + '+' + up[j].unit, from = runs.get(k) ?? s;
          near.add(k); pairs++; runs.set(k, from);
          if (s - from > longest) { longest = s - from; const raw = (u) => { const p = cs.timeline.positionAt(u, cs.now()); return [p.x, p.y, p.moving]; }; worst = [up[i], up[j]].map((d) => [d.id, d.x, d.y, raw(d.unit)]); }
        }
        for (const k of [...runs.keys()]) if (!near.has(k)) runs.delete(k);
      }, { hunt, fps: FPS });
      corpses = fell.size;
      ok('LV-60', frames > 0 && corpses >= 5, `CONTROL ${hunt}: ${frames} frames and ${corpses} corpses in 2 minutes (want 5+)`);
      ok('LV-60', lain <= 3100, `${hunt}: a monster's corpse was drawn for ${Math.round(lain)} ms among its living twins (want about 3 s)`);
      ok('LV-60', longest <= HELD_MS, `${hunt}: two living monsters were drawn under ${GAP} tile apart for ${Math.round(longest)} ms: ${JSON.stringify(worst)}`);
      console.log(`  LV-60 ${hunt} four, 2 min: ${frames} frames, ${corpses} corpses lying ${Math.round(lain)} ms at most; ${pairs} frame(s) with two living monsters under ${GAP} tile apart, ${Math.round(longest)} ms the longest ${JSON.stringify(worst)}`);
    }
  }

  { // LV-18 SWITCHED AWAY AND BACK MID-HUNT (Andy 10-21: "When you tab away to another character while
    // monsters are dead in the pull (and had disappeared), they jump back"). The World pane is remounted on
    // every switch; the scene must be the character's, so a monster drawn dead before the switch is never
    // drawn standing after it, no corpse plays its fall a second time, and a corpse that has not lain its time
    // still lies on the way back (a new scene forgot the deaths it played: the restart's a17 rule hid them all).
    const SW = [LIVE_H.T0 + 39500, LIVE_H.T0 + 41000];   // a corpse from 39.1 s still lies on the return (it lies 3 s)
    const fell = new Map();   // unit -> 'before' | 'after': first drawn dead before or after the switch
    const lies = new Map();   // unit -> { anim, frame, dir } last drawn dead
    const firstDead = new Map();   // unit -> the frame it was first drawn dead
    let rose = 0, replayed = 0, turned = 0, deadBefore = 0, framesAfter = 0, lying = new Set(), kept = 0, vanished = 0;
    const roseIds = new Set();
    await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)], 70000, ({ s, f, T0 }) => {
      if (s < T0) return;
      const after = s >= SW[1];
      const drawn = new Map(f.units.map((d) => [d.unit, d]));
      if (s < SW[0]) lying = new Set(f.units.filter((d) => d.under).map((d) => d.unit));
      if (after && !framesAfter) {
        for (const u of lying) if (firstDead.get(u) + M.S.SCENE_TIMING.corpseMs > s + 500) { if (drawn.get(u) && drawn.get(u).under) kept++; else vanished++; }
      }
      if (after) framesAfter++;
      for (const d of f.units) if (d.under && !firstDead.has(d.unit)) firstDead.set(d.unit, s);
      for (const [u, when] of fell) {
        const d = drawn.get(u);
        if (d && !d.under) { rose++; roseIds.add(u + ':' + when); }
      }
      for (const d of f.units) {
        if (!d.under) continue;
        if (!fell.has(d.unit)) fell.set(d.unit, after ? 'after' : 'before');
        const l = lies.get(d.unit);
        if (l && ((l.anim === 'corpse' && d.anim === 'death') || (l.anim === 'death' && d.anim === 'death' && d.frame < l.frame))) replayed++;
        if (l && l.dir !== d.dir) turned++;
        lies.set(d.unit, { anim: d.anim, frame: d.frame, dir: d.dir });
      }
    }, { switchAt: SW });
    deadBefore = [...fell.values()].filter((w) => w === 'before').length;
    console.log(`  LV-18 switched away ${(SW[1] - SW[0]) / 1000} s mid-hunt: ${deadBefore} monster(s) dead before it, ${rose} unit-frame(s) drew a dead monster standing (${[...roseIds].slice(0, 4).join(', ')}), ${replayed} replayed a fall, ${turned} turned a corpse; on the return ${kept} corpse(s) still lay, ${vanished} vanished before their time`);
    ok('LV-18', deadBefore > 0 && framesAfter > 0 && kept + vanished > 0, `CONTROL: ${deadBefore} monsters died before the switch, ${framesAfter} frames after it, ${kept + vanished} corpse(s) young enough to still lie on the return`);
    ok('LV-18', vanished === 0, `${vanished} corpse(s) drawn before the switch vanished on the return before their corpse time (the scene was not the character's)`);
    ok('LV-18', rose === 0, `${rose} unit-frame(s) drew a monster standing after it was drawn dead (${[...roseIds].slice(0, 4).join(', ')})`);
    ok('LV-18', replayed === 0, `${replayed} frame(s) played a corpse's fall again`);
    ok('LV-18', turned === 0, `${turned} frame(s) turned a corpse to another facing`);
  }

  { // LV-23 SWITCHED AWAY LONGER THAN A CORPSE LIES (Andy a17, live v0.2.33: "switching characters brings dead
    // monsters back on screen"). Another character is viewed for 30 s while this one's hunt runs on (its polls go on,
    // its scene is not drawn). On the way back the restart's world no longer holds what died meanwhile: no monster
    // the server killed while the scene was away is drawn standing, and none plays its fall again on the way back
    // (before: every one of them fell anew at its last tile the moment the pane came back). The switch is made on
    // a frame that draws a monster standing which the server kills 2-20 s later (found by a first, unswitched run:
    // the server's run is the same either way), so the one that was on screen when the player left is among them.
    const killsOf = (srv, into) => { const commit = srv.commit; srv.commit = (to) => { const c = commit(to); if (c) for (const e of c.tl.hunt_events) if (e.type === 'kill' && !into.has(e.t)) into.set(e.t, e.atMs); return c; }; };
    const mis = () => [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)];
    const preKills = new Map(), firstUp = new Map();
    let hooked = false;
    await playLive(M, LM, book, mis(), 80000, ({ s, f, srv }) => {
      if (!hooked) { hooked = true; killsOf(srv, preKills); }
      if (s >= LIVE_H.T0 + 20000) for (const d of f.units) if (!d.under && !firstUp.has(d.unit)) firstUp.set(d.unit, s);
    });
    const pick = [...firstUp].find(([u, at]) => preKills.has(u) && preKills.get(u) - at >= 2000 && preKills.get(u) - at <= 20000);
    const SW = pick ? [pick[1] + 1, pick[1] + 30001] : [LIVE_H.T0 + 40000, LIVE_H.T0 + 70000];
    const killedAt = new Map();   // unit -> the server instant its kill was committed at
    let standing = 0, fell = 0, framesAfter = 0;
    const ids = new Set();
    hooked = false;
    await playLive(M, LM, book, mis(), 80000, ({ s, f, srv }) => {
      if (!hooked) { hooked = true; killsOf(srv, killedAt); }
      if (s < SW[1]) return;
      framesAfter++;
      for (const d of f.units) {
        const k = killedAt.get(d.unit);
        if (k === undefined || k < SW[0] || k > SW[1] - 1000) continue;   // killed while away, a second or more before the return
        if (!d.under) { standing++; ids.add(d.unit); } else if (d.anim === 'death') { fell++; ids.add(d.unit); }
      }
    }, { switchAt: SW });
    const away = [...killedAt.values()].filter((k) => k >= SW[0] && k <= SW[1] - 1000).length;
    console.log(`  LV-23 switched away ${(SW[1] - SW[0]) / 1000} s (leaving on unit ${pick && pick[0]} standing): ${away} monster(s) killed meanwhile; after the return ${standing} unit-frame(s) drew one standing, ${fell} played its fall (${[...ids].slice(0, 6).join(', ')})`);
    ok('LV-23', !!pick && away > 0 && framesAfter > 0, `CONTROL: no frame drew a monster standing that the server killed 2-20 s later (${!!pick}), ${away} killed while away, ${framesAfter} frames after the return`);
    ok('LV-23', standing === 0 && fell === 0, `after the return ${standing} unit-frame(s) drew a monster killed while away standing and ${fell} played its fall again (${[...ids].slice(0, 6).join(', ')})`);
  }

  { // LV-24 A CORPSE NEVER MOVES (Andy a16, live v0.2.33: "a dead monster's corpse twitched once after death"). A
    // Thicket duo at density 8: the wolves run, and the live engine draws a step rolling on from the end of the last
    // one (live-engine.js timeSteps), so a step can begin after the kill in its own sub-step. Two Melee heroes and no
    // tank (2026-10-25): with a tank the pack now forms its box on open ground and stops shuffling, and a tank and a
    // Melee no longer killed a wolf mid-step in 450 s (tests/hunt-core/roles.mjs tank-plants-on-open-ground). From its first dead
    // frame a corpse is drawn on ONE spot until it fades (before: one glided 1.5 tiles after the kill). CONTROL: the
    // timeline did hold steps of a killed unit past its kill.
    // THE LEVEL (lane/b-ground-formula-fix): on the formula's Thicket rows a pair at 12 kills every wolf between steps (88
    // kills, 0 steps past one in 150 s); at 8 three steps run past a kill (at 9 two, 10 two, 7 one, 11 none), and every
    // commit matches (at 5 a peer's Melee level-up leaves its frozen row behind: one commit off).
    // FOUR, NOT TWO (lane/b-one-difficulty, 2026-11-09): with one pack for every group a pair meets each pack at its row's HP and
    // kills every wolf between steps at every Level from 5 to 12 and density 4 to 12 (0 steps past a kill); four Melee heroes at 8
    // run 2 past one (three at 8 to 10 run 1), as main's pair ran 3 on the scaled packs.
    // AT 9 (lane/refhero-recut, 2026-11-27): on the Thicket re-cut on the clock's REF_HERO the four at 8 killed every wolf between steps (88
    // corpses, 0 past a kill); at 9 and 10 two steps run past one, at 6 one, at 7 none.
    // AT 10 (lane/ring-dance, 2026-12-10): on the engine with one claim a tile (movement.js) the four at 6, 7, 8, 9 and 11 kill every
    // wolf between steps (72-80 corpses, 0 past a kill); at 10 and 12 one step runs past one (the mutant is caught at 10).
    const mis = ['melee_dps', 'melee_dps', 'melee_dps', 'melee_dps'].map((r, i) => {
      const mi = LIVE_H.memberOf(LM, 'abcd'[i], i, r, 10);
      mi.huntId = 'meadowbrook_thicket'; mi.hero = Object.assign({}, mi.hero, { density: 8 });
      return mi;
    });
    const lay = new Map(), kills = new Map();
    let moved = 0, worst = 0, late = 0, corpses = 0, hooked = false, first = '';
    const warn = console.warn; console.warn = () => {};
    /* THE FOUR'S STONE MAULS AT THEIR 2026-11-09 NUMBERS (lane/gear-catalogue-steps): the gear formula made the maul 3/6 (was 3/7), and at 6 every
       wolf died between steps (64 corpses, 0 steps past a kill), so the control lost the shape it reads. The corpse rule is balance-blind: the
       four swings its own day's maul. Put back in the finally below. */
    const maul = LM.ITEMS.stone_maul;
    LM.ITEMS.stone_maul = { ...maul, atkB: 3, strB: 7 };
    try {
      await playLive(M, LM, book, mis, 150000, ({ s, f, cs, T0 }) => {
        if (!hooked) {
          hooked = true;
          const ingest = cs.timeline.ingest;
          cs.timeline.ingest = (b, t) => {
            for (const e of (b && b.events) || []) if (e.type === 'kill' && !kills.has(e.t)) kills.set(e.t, e.atMs);
            for (const st of (b && b.track) || []) if (kills.has(st.u) && st.atMs > kills.get(st.u)) late++;
            return ingest(b, t);
          };
        }
        for (const d of f.units) {
          if (!d.under) { lay.delete(d.unit); continue; }
          const l = lay.get(d.unit);
          if (!l) { lay.set(d.unit, { x: d.x, y: d.y }); corpses++; continue; }
          const dist = Math.hypot(d.x - l.x, d.y - l.y);
          if (dist > 1e-6) { moved++; if (dist > worst) { worst = dist; first = d.unit + ' ' + dist.toFixed(2) + ' tiles at ' + Math.round(s - T0) + ' ms'; } }
        }
      }, { hunt: 'meadowbrook_thicket' });
    } finally { console.warn = warn; LM.ITEMS.stone_maul = maul; }
    console.log(`  LV-24 Thicket four d8, 150 s: ${corpses} corpses, ${late} step(s) of a killed unit past its kill in the timeline; ${moved} frame(s) moved a corpse (worst ${first || 'none'})`);
    ok('LV-24', corpses >= 20 && late > 0, `CONTROL: ${corpses} corpses and ${late} step(s) past a kill (want 20+ and 1+: the fixture no longer walks a dead id)`);
    ok('LV-24', moved === 0, `${moved} frame(s) drew a corpse off the spot it fell on (worst ${first})`);
  }

  { // LV-25 A LONG HUNT HOLDS ONLY WHAT IS ON SCREEN (lane a-hunt-view-perf). The live view reads no pose, so nothing
    // forgot a unit: a Thicket duo at density 8 held every monster it had spawned (10 min: ~320, 2 h: ~3,600) and the
    // scene walked them all every frame (2 h: the frame's work 25 times the first minute's). A corpse that has lain its
    // time is forgotten by the scene and the timeline (scene.js S8, timeline.js T11): past the first minute every unit
    // held is drawn, bar the few whose first step is still to come.
    // TWO STRIKERS SINCE THE SPELL RULE (set/v0.2.144, staging run 44870672285): the tank and striker duo's fights run longer and
    // it killed 187 in 10 min, under the CONTROL's 200 (Level 13 and 14 read 192 and 188, density 9 and 10 read 187: its kills are
    // its fight length, not its spawns). Two melee strikers kill 248, a long hunt again; the rule reads the view, not the party.
    const mis = ['melee_dps', 'melee_dps'].map((r, i) => {
      const mi = LIVE_H.memberOf(LM, 'ab'[i], i, r, 12);
      mi.huntId = 'meadowbrook_thicket'; mi.hero = Object.assign({}, mi.hero, { density: 8 });
      return mi;
    });
    let kills = 0, frames = 0, maxHeld = 0, maxDrawn = 0, worst = 0, worstAt = 0, maxDead = 0, maxBook = 0, hooked = false;
    const warn = console.warn; console.warn = () => {};
    try {
      await playLive(M, LM, book, mis, 600000, ({ s, f, cs, T0, scene }) => {
        if (!hooked) {
          hooked = true;
          const ingest = cs.timeline.ingest;
          cs.timeline.ingest = (b, t) => { for (const e of (b && b.events) || []) if (e.type === 'kill') kills++; return ingest(b, t); };
        }
        if (s < T0 + 60000) return;
        frames++;
        const held = cs.timeline.units().length, drawn = f.units.length + (f.hero ? 1 : 0);
        maxHeld = Math.max(maxHeld, held); maxDrawn = Math.max(maxDrawn, drawn);
        maxDead = Math.max(maxDead, scene.stats().dead); maxBook = Math.max(maxBook, cs.timeline.held().book);
        if (held - drawn > worst) { worst = held - drawn; worstAt = Math.round((s - T0) / 1000); }
      }, { hunt: 'meadowbrook_thicket', fps: 10 });
    } finally { console.warn = warn; }
    console.log(`  LV-25 Thicket duo d8, 10 min: ${kills} kills; the timeline held at most ${maxHeld} units (book ${maxBook}) while at most ${maxDrawn} were drawn, worst ${worst} held undrawn (${worstAt} s); ${maxDead} corpses at most in the scene`);
    ok('LV-25', kills >= 200 && frames > 0, `CONTROL: ${kills} kills in 10 min (want 200+: the fixture no longer hunts long)`);
    ok('LV-25', worst <= 8 && maxHeld <= maxDrawn + 8 && maxBook <= maxDrawn + 8, `the timeline held ${worst} unit(s) more than it drew (${worstAt} s), at most ${maxHeld} units and ${maxBook} book rows for ${maxDrawn} drawn (a finished corpse is never forgotten)`);
    ok('LV-25', maxDead <= maxDrawn, `the scene held ${maxDead} dead units at once, more than the ${maxDrawn} ever drawn`);
    /* The rules on one corpse: forgotten once it has lain; a window restating its past never stands it up again; the
       server's newer step brings it back; one with a step or an event still to play is kept until it plays. */
    const OFF = 1000000, T = 50000, lain = M.S.SCENE_TIMING.corpseMs;
    const tl = M.TL.createTimeline({ delayMs: 0 });
    tl.ingest({ serverNowMs: T, units: { 7: ['rat', 20, 20], 8: ['rat', 20, 20], 9: ['rat', 20, 20] }, fromMs: T,
      endUnits: { 8: ['rat', 20, 20] }, toMs: T + 400 + lain + 1000,   // the server walks 8 again at its late step
      track: [{ u: 7, x: 3, y: 3, atMs: T }, { u: 7, x: 4, y: 3, atMs: T + 50 }, { u: 8, x: 6, y: 3, atMs: T }, { u: 8, x: 7, y: 3, atMs: T + 400 + lain + 1000 },
        { u: 9, x: 9, y: 3, atMs: T }],
      events: [{ id: 'k7', type: 'kill', u: 1, t: 7, atMs: T + 400 }, { id: 'k8', type: 'kill', u: 1, t: 8, atMs: T + 400 }, { id: 'k9', type: 'kill', u: 1, t: 9, atMs: T + 400 },
        { id: 'h9', type: 'heal', u: 1, t: 9, amount: 5, atMs: T + 400 + lain + 1000 }] }, T - OFF);
    const read = () => ({ units: new Map(), heroes: new Map(), people: new Map(), viewed: null, viewedShield: null, entrance: null,
      huntName: null, huntFromMs: null, self: null, look: null, shown: () => true });
    const sc = M.S.createHuntScene({ timeline: tl, book, read });
    tl.subscribe((ev) => sc.onEvent(ev, T - OFF));
    const at = (ms) => { tl.advance(T + ms - OFF); return sc.frame(T + ms - OFF); };
    const lying = at(500).units.find((d) => d.unit === 7);
    at(400 + lain + 100);
    const forgot = !tl.units().includes(7);
    tl.ingest({ serverNowMs: T + 400 + lain + 200, units: { 7: ['rat', 20, 20] }, fromMs: T, track: [{ u: 7, x: 4, y: 3, atMs: T + 50 }] }, T + 400 + lain + 200 - OFF);
    const restated = at(400 + lain + 300).units.find((d) => d.unit === 7), heldAgain = tl.units().includes(7);
    const late = at(400 + lain + 1100), walks = late.units.find((d) => d.unit === 8), healed = late.floats.some((x) => x.text === '+5');
    /* a restart that finds it standing (live-link.js _restart: rebase, then the units at the instant) */
    tl.rebase(T + 400 + lain + 1200, new Map([[7, [5, 3]]]), 250);
    tl.ingest({ units: { 7: ['rat', 20, 20] }, fromMs: T + 400 + lain + 1200 }, T + 400 + lain + 1200 - OFF);
    const back = at(400 + lain + 1600).units.find((d) => d.unit === 7);
    ok('LV-25', lying && lying.under, 'CONTROL: the killed rat was not drawn lying as a corpse');
    ok('LV-25', forgot, `a corpse that had lain ${lain} ms was still held by the timeline (a long hunt keeps every monster it spawned)`);
    ok('LV-25', !restated && !heldAgain, `a window restating a forgotten corpse's past stood it up again (${restated ? 'drawn ' + (restated.under ? 'lying' : 'standing') : 'held'})`);
    ok('LV-25', !!back && !back.under, `the server's newer step for a forgotten unit (a restart that finds it standing) did not bring it back (${back ? 'drawn lying' : 'gone'})`);
    ok('LV-25', !!walks && !walks.under, `a corpse with a step still to play was forgotten before it played (${walks ? 'drawn lying' : 'gone'})`);
    ok('LV-25', healed, 'a corpse with an event still to play was forgotten before it played (its number was never drawn)');
  }

  { // LV-19 A UNIT DIES ONCE, AND LIES THE WAY IT FELL (Andy 10-21: "saw a corpse twitch again once dead"):
    // a second kill of a corpse (a restart re-running a death the screen played) never restarts its fall,
    // and a corpse never turns to face the hero it last swung at as that hero walks around it.
    const OFF = 1000000, T = 60000;
    const tl = M.TL.createTimeline({ delayMs: 0 });
    tl.ingest({ serverNowMs: T, units: { 7: ['rat', 20, 20], 1: ['outfit_knight', 100, 100] }, fromMs: T,
      track: [{ u: 7, x: 5, y: 5, atMs: T }, { u: 1, x: 6, y: 5, atMs: T }, { u: 1, x: 6, y: 6, atMs: T + 1500 }, { u: 1, x: 5, y: 6, atMs: T + 2000 },
        { u: 1, x: 4, y: 6, atMs: T + 2500 }, { u: 1, x: 4, y: 5, atMs: T + 3000 }, { u: 1, x: 4, y: 4, atMs: T + 3500 }],
      events: [{ id: 'm1', type: 'miss', u: 7, t: 1, atMs: T + 100 }, { id: 'k1', type: 'kill', u: 1, t: 7, atMs: T + 400 },
        { id: 'k2', type: 'kill', u: 1, t: 7, atMs: T + 2600 }] }, T - OFF);
    const read = () => ({ units: new Map(), heroes: new Map([[1, { seat: 0, role: 'tank', name: 'Hero' }]]), people: new Map(), viewed: 1, viewedShield: null,
      entrance: null, huntName: null, huntFromMs: null, self: null, look: 'outfit_knight', shown: () => true });
    const sc = M.S.createHuntScene({ timeline: tl, book, read });
    tl.subscribe((ev) => sc.onEvent(ev, T - OFF));
    const seen = [];
    for (let t = T + 400; t < T + 400 + M.S.SCENE_TIMING.corpseMs; t += 50) { tl.advance(t - OFF); const d = sc.frame(t - OFF).units.find((x) => x.unit === 7); seen.push(d ? d.anim + ':' + d.frame + ':' + d.dir : 'gone'); }
    const dirs = new Set(seen.filter((x) => x !== 'gone').map((x) => x.split(':')[2]));
    let again = 0;
    for (let i = 1; i < seen.length; i++) { const [a0, f0] = seen[i - 1].split(':'), [a1, f1] = seen[i].split(':'); if ((a0 === 'corpse' && a1 === 'death') || (a0 === 'death' && a1 === 'death' && Number(f1) < Number(f0))) again++; }
    ok('LV-19', seen.every((x) => x !== 'gone') && seen[seen.length - 1].startsWith('corpse'), `CONTROL: the rat was not drawn lying as a corpse (${seen.slice(-3).join(' ')})`);
    ok('LV-19', again === 0, `a second kill of the corpse played its fall again (${seen.join(' ')})`);
    ok('LV-19', dirs.size === 1, `the corpse turned as the hero walked around it: facings ${[...dirs].join(',')}`);
  }

  { // LV-20 EVERY PARTY MEMBER WEARS ITS OUTFIT (Andy 10-21: "my outfit shows fine, but the other character in
    // party/hunt shows the standard knight"). Seat 1 is this account's other open character: drawn in that
    // character's own outfit (its server `outfit` section). Seat 2 is ANOTHER PLAYER: drawn in the outfit the
    // party section names for it (2026-11-04-party-outfits.sql member `outfit`). Both are tanks, whose role
    // default is the knight, so neither can pass by falling back to it.
    const UID = '11111111-2222-3333-4444-555555555555', THEM = '99999999-8888-4777-8666-555555555555';
    const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'tank', 6), LIVE_H.memberOf(LM, 'c', 2, 'tank', 6)];
    const other = { slot: 1, uid: UID, read: (k) => (k === 'outfit' ? { worn: 'witch', colors: {}, owned: ['witch'] } : undefined) };
    const want = { 1: 'outfit_witch', 2: 'outfit_ranger' };
    const frames = { 1: 0, 2: 0 }, dressed = { 1: 0, 2: 0 }, ids = { 1: new Set(), 2: new Set() };
    await playLive(M, LM, book, mis, 30000, ({ s, f, T0, cs: c }) => {
      if (s < T0 + 2000) return;
      for (const seat of [1, 2]) {
        const u = (c.live.heroUnits().find((x) => x.seat === seat) || {}).unit;
        const d = f.units.find((x) => x.unit === u);
        if (!d) continue;
        frames[seat]++; ids[seat].add(d.id);
        if (d.id === want[seat]) dressed[seat]++;
      }
    }, { people: [{ seat: 0, user: UID, slot: 0, name: 'Hero 1' }, { seat: 1, user: UID, slot: 1, name: 'Hero 2' }, { seat: 2, user: THEM, slot: 0, name: 'Mira' }],
      peers: () => [other], outfits: { 2: { id: 'ranger', colors: { body: 3 } } } });
    ok('LV-20', frames[1] > 0 && dressed[1] === frames[1], `your other hero (seat 1) was drawn as ${[...ids[1]].join('/')} in ${frames[1] - dressed[1]} of ${frames[1]} frames (want outfit_witch)`);
    ok('LV-20', frames[2] > 0 && dressed[2] === frames[2], `another player's hero (seat 2) was drawn as ${[...ids[2]].join('/')} in ${frames[2] - dressed[2]} of ${frames[2]} frames (want outfit_ranger, its party-section outfit)`);
  }

  { // LV-61 A LOOK WHOSE ART IS STILL ON ITS WAY: the real worn sets (src/world/worn-sets.js) over a book of the first-open sets, as a pane has
    const LOOK = 'outfit_flamebearer', UID = '11111111-2222-3333-4444-555555555555', THEM = '99999999-8888-4777-8666-555555555555';
    const manifest = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-factionwear.json'), 'utf8')));
    const newPane = () => {
      const m = {}; let land = null;
      for (const set of M.SETS.FIRST_OPEN_SETS) m[set] = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8')));
      const b = M.B.createBook(m), p = { book: b, asked: false, land: () => land && land(manifest) };
      const worn = M.W.createWornSets({ book: b, sheets: { ensure: async () => true }, wake: () => {}, manifest: () => { p.asked = true; return new Promise((k) => { land = k; }); } });
      return Object.assign(p, { wear: worn.ready });
    };
    const first = newPane(), second = newPane();
    let pane = first, worn = null, put = false;
    const who = { you: { n: 0, gone: 0, off: 0, before: new Set(), after: new Set() }, mate: { n: 0, gone: 0, off: 0, before: new Set(), after: new Set() } };
    const back = { you: new Set(), mate: new Set() };
    await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'tank', 6)], 60000, ({ s, f, T0, cs: c }) => {
      const at = s - T0;
      if (at >= 5000) worn = 'flamebearer';
      if (at >= 30000) first.land();
      if (at >= 40000) pane = second;
      if (at >= 50000) second.land();
      if (at < 2000) return;
      const read = c.read('outfit');
      if (read && read.worn === 'flamebearer') put = put || at;
      for (const [k, seat] of [['you', 0], ['mate', 1]]) {
        const u = (c.live.heroUnits().find((x) => x.seat === seat) || {}).unit, w = who[k];
        const d = seat === 0 ? f.hero : f.units.find((x) => x.unit === u), p = c.timeline.positionAt(u, c.now());
        if (!p) continue;
        w.n++;
        if (!d) { w.gone++; continue; }
        if (!d.under && Math.hypot(d.x - p.x, d.y - p.y) > 0.01) w.off++;
        if (at < 30000) w.before.add(d.id); else if (at > 31000 && at < 40000) w.after.add(d.id); else if (at > 51000) back[k].add(d.id);
      }
    }, { pane: () => pane, env: (e) => { e.outfit = { worn, base: null, owned: worn ? [worn] : [] }; },
      people: [{ seat: 0, user: UID, slot: 0, name: 'Hero 1' }, { seat: 1, user: THEM, slot: 0, name: 'Mira' }], outfits: { 1: { id: 'flamebearer', colors: {} } } });
    ok('LV-61', put !== false && put < 30000, `CONTROL: the outfit put on at 5 s reached the hero at ${put} ms (want before its art, 30 s)`);
    ok('LV-61', first.asked && second.asked, `the look's set was never asked for (first pane ${first.asked}, the other tab's ${second.asked})`);
    for (const [k, w] of Object.entries(who)) {
      ok('LV-61', w.n > 1000 && w.gone === 0, `${k}: not drawn in ${w.gone} of ${w.n} frames while the look's art was on its way`);
      ok('LV-61', w.off === 0, `${k}: drawn off its place in ${w.off} of ${w.n} frames (stood at the entrance)`);
      ok('LV-61', !w.before.has(LOOK), `${k}: drawn in the look before its art was in`);
      ok('LV-61', w.after.size === 1 && w.after.has(LOOK), `${k}: drawn as ${[...w.after].join('/')} once the art was in (want ${LOOK})`);
      ok('LV-61', back[k].size === 1 && back[k].has(LOOK), `${k}: on the other tab's pane drawn as ${[...back[k]].join('/')} once its art was in (want ${LOOK})`);
    }
  }

  { // LV-62 NO GHOST PACK: the Glade's four, four Levels under it, on the scale at step 68, which falls back on its first pulls: the packs stood up at 50 and over are re-formed smaller
    /* watched throughout, viewed again after another hero, and a tab back from the background: a restart never places them again */
    /* (viewed again on a stopped clock: on the real one a busy machine slices the catch-up and that save lands past 17 s) */
    for (const [tag, opt] of [['watched', {}], ['viewed again', { viewer: 'u0', unview: [LIVE_H.T0 + 40000, LIVE_H.T0 + 89000], clears: true, clock: () => 0 }], ['tab back', { pause: [LIVE_H.T0 + 85000, LIVE_H.T0 + 111500] }]]) {
    /* (the Sewer's own four until its Level went to 5: it now holds step 50. A pull shrinks only under step 34, and the Thicket's four at 8 falls there too but
       leaves the restart mutant uncaught) */
    /* (Balanced, as on the defaults before 1621: on the new ones this four's packs fall before the step moves and no old monster is left to draw) */
    const mis = ['tank', 'melee_dps', 'melee_dps', 'melee_dps'].map((role, i) => {
      const m = Object.assign(LIVE_H.memberOf(LM, 'u' + i, i, role, 12, { stance: 'balanced' }), { huntId: 'mosslight_glade' });
      return Object.assign(m, { hero: { ...m.hero, lead: i === 0, ...(i === 0 ? { risk: 'steady', danger: 68 } : {}) } });
    });
    const steps = new Set(), since = new Map();
    /* (under 34 is where a pull shrinks. Until 6659fdfed9 of 2026-12-23, which made Frost Slam strike, a save fell between the first fall back and the second and
       read 32; both then landed inside one save, which read 14. With the packs all round their rooms the first lands in the first save: step 68; and since the
       leader walks on into the room (2026-12-27) no pack that is whole was left to re-form there: Level 12 at step 72. The pack goes for the first hero in line since
       v0.3.58, and none was re-formed there again: Level 11 at step 68, of the nine tried. Its archer had no arrows and stood idle; since it fights, 2027-01-01, a third melee hero at Level 12) */
    /* a restart can only place them again when it comes back in the very save the pack was re-formed in (saved at 112 s into this hunt) */
    const back = (opt.unview || opt.pause || [])[1];
    let frames = 0, longest = 0, who = null, most = 0, was = new Set(), reformed = [];
    await playLive(M, LM, book, mis, 150000, ({ s, f, cs, T0, srv }) => {
      const w = srv.inst.world ? LM.WS.decodeStored(JSON.parse(srv.inst.world)) : null;
      if (s < T0 || !w) return;
      frames++; steps.add(w.danger);
      /* the server's world at its last commit: a monster drawn standing that is older than its newest unit and not in it has left the world */
      const held = new Set(w.units.map((u) => u.id)), top = Math.max(...held);
      if ([...was].filter((u) => !held.has(u)).length >= 5) reformed.push(s);
      was = held;
      const ghosts = f.units.filter((d) => !d.under && !/^outfit_/.test(d.id) && d.unit < top && !held.has(d.unit)).map((d) => d.unit);
      most = Math.max(most, ghosts.length);
      for (const u of ghosts) { if (!since.has(u)) since.set(u, s); if (s - since.get(u) > longest) { longest = s - since.get(u); who = u; } }
      for (const u of [...since.keys()]) if (!ghosts.includes(u)) since.delete(u);
    }, { hunt: 'mosslight_glade', fps: 10, ...opt });
    ok('LV-62', frames > 500 && steps.has(50) && steps.has(14) && reformed.length > 0, `${tag}, CONTROL: ${frames} frames, Danger steps ${[...steps].join()}, ${reformed.length} pack(s) re-formed (want 50, then 14, under the 34 a pull shrinks at, and a pack re-formed)`);
    ok('LV-62', !back || reformed.some((at) => at > back && at - back <= 17000), `${tag}, CONTROL: the pack was re-formed at ${reformed.map((at) => at - LIVE_H.T0)} ms, not in the first save after the look came back (${back - LIVE_H.T0})`);
    ok('LV-62', longest <= 3500, `${tag}: a monster gone from the server's world was drawn standing for ${Math.round(longest / 1000)} s (unit ${who}; ${most} at once)`);
    console.log(`  LV-62 Glade four on the scale, ${tag}: steps ${[...steps].join()}, at most ${most} monster(s) gone from the world drawn standing, ${Math.round(longest)} ms the longest`);
    }
  }

  { // LV-14 A SETUP CHANGED MID-HUNT, VIEWED (r10, Andy 10-20: "only takes effect for the next hunt"). The
    // server reads the action set afresh at every settle (hunt-settle.js memberInput), so the change reaches
    // the next commit; the browser kept predicting with the old setup until a later commit diverged.
    const NEW = { stance: 'offensive', distance: 3, chase: false, target_mode: 'weakest' };
    const mis = [LIVE_H.memberOf(LM, 'a', 0, 'ranger', 6)];   // (a Bow: a melee hero's Distance is always 1)
    let last = null, sent = null, done = false, answered = null, reseedAt = null, before = null, after = null, server = null;
    const cs = await playLive(M, LM, book, mis, 90000, ({ s, cs: c, T0, srv }) => {
      server = srv;
      /* sent just after a commit, so the ask it makes lands below the settle floor: a start point whose
         world the prediction agrees with, carrying the new setup (the case the old view ignored) */
      if (sent === null && s >= T0 + 40000 && c.liveStats().match > (last ?? Infinity)) {
        sent = s; before = c.liveStats();
        c.setHuntOptions(0, NEW).then((r) => { done = r.ok === true; });
      }
      if (s >= T0 + 40000 && last === null) last = c.liveStats().match;
      if (done && answered === null) answered = s;
      if (answered !== null && reseedAt === null && c.liveStats().reseeds > before.reseeds) reseedAt = s;
    }, { rpc: (name, args) => {
      if (name !== 'hr_action_set_options') return undefined;
      /* the server stores the options; its next settle reads them (the stub's commits read `mis`) */
      mis[0].hero = LM.SPAWN.heroSetup({ weaponType: 'ranged', options: Object.assign({}, args.p_opts), bar: [], partyRoles: ['ranger'] });
      return { ok: true, body: { ok: true, preset: 0, options: args.p_opts } };
    } });
    after = cs.liveStats();
    const w = server && server.inst.world ? LM.WS.decode(JSON.parse(server.inst.world)) : null;
    const u = w && w.units.find((x) => x.side === 'hero');
    ok('LV-14', answered !== null, 'CONTROL: the settings intent was never answered');
    ok('LV-14', !!u && u.stance === NEW.stance && u.dist === NEW.distance && u.chase === NEW.chase && u.tmode === NEW.target_mode,
      `the server's hero unit after the change carries ${JSON.stringify(u && { stance: u.stance, dist: u.dist, chase: u.chase, tmode: u.tmode })}`);
    /* The floor has no start point until the instance's next boundary (hunt-settle.js not_due): one swing, then the ask. */
    const budget = LM.CB.tickMs + 1000;
    ok('LV-14', reseedAt !== null && reseedAt - answered <= budget,
      `after the settings answer the browser restarted its prediction ${reseedAt === null ? 'never' : Math.round(reseedAt - answered) + ' ms later'} (budget ${budget})`);
    ok('LV-14', before && after && after.diverged === before.diverged && after.match > before.match,
      `commits after the change: ${after.match - before.match} matched, ${after.diverged - before.diverged} diverged (the prediction ran the old setup)`);
    console.log(`  LV-14 mid-hunt setup: restarted ${reseedAt === null ? 'never' : Math.round(reseedAt - answered) + ' ms'} after the answer; commits after it matched ${after.match - before.match}, diverged ${after.diverged - before.diverged}`);
  }

  { // LV-3
    const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555',
      server: { rpc: async () => ({ ok: true, body: clone(LIVE) }), accrue: async () => ({ ok: true, body: { ok: true, accrued: false } }) },
      setTimer: () => 0, clearTimer: () => {}, now: () => 1 });
    await cs.load();
    const h = M.HSX.huntOf(cs).hero;
    const want = (LIVE.hunt.hero.hp_max * 3 * LIVE.hunt.hero.regen_pm) / 1e6;
    ok('LV-3', h.hpPerS !== null && Math.abs(h.hpPerS - want) < 1e-9, `HP regen reads ${h.hpPerS}/s, want ${want}/s`);
    ok('LV-3', h.manaPerS !== null && Math.abs(h.manaPerS - LIVE.hunt.hero.mana_regen / 60) < 1e-9, `mana regen reads ${h.manaPerS}/s`);
    const src = readFileSync(join(M.base, 'src/shell/widgets/vitals-hub.js'), 'utf8');
    ok('LV-3', /regen\(hero\.hpPerS\)/.test(src) && /regen\(hero\.manaPerS\)/.test(src) && /'\/s'/.test(src), 'the vitals strip does not print hpPerS / manaPerS as /s');
  }
  { // LV-15 EVERY HP READOUT IS THE BAR'S (Andy 2026-10-21, the Warrens: "killed me while I appeared green"):
    // the vitals hub and the party panel read the HP the timeline plays at this instant (the bar over the
    // hero's head), not the last commit's, which is up to a commit window old.
    const clock = { t: 1000 };
    const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555',
      server: { rpc: async () => ({ ok: true, body: clone(LIVE) }), accrue: async () => ({ ok: true, body: { ok: true, accrued: false } }) },
      setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
    await cs.load();
    const unit = M.HSX.huntOf(cs).hero.unit, maxHp = LIVE.hunt.hero.hp_max;
    const S = 5000000;
    cs.timeline.ingest({ serverNowMs: S + 1000, fromMs: S, units: { [unit]: ['hero', maxHp, maxHp] },
      events: [{ type: 'dmg', atMs: S + 500, u: 99, t: unit, amount: 120 }] }, clock.t);
    clock.t = 3000;
    const live = M.HSX.liveHpOf(cs, unit);
    ok('LV-15', live && live.hp === maxHp - 120, `the timeline plays the hero at ${live && live.hp} HP, want ${maxHp - 120}`);
    const stub = () => {
      const kids = new Map(), at = new Map();
      return { textContent: '', innerHTML: '', classList: { contains: () => false, toggle() {} },
        style: { getPropertyValue: () => '', setProperty() {}, removeProperty() {} },
        hasAttribute: (k) => at.has(k), getAttribute: (k) => (at.has(k) ? at.get(k) : null), setAttribute: (k, v) => at.set(k, v), removeAttribute: (k) => at.delete(k),
        querySelector(s) { if (!kids.has(s)) kids.set(s, stub()); return kids.get(s); } };
    };
    const el = stub();
    M.HUB.patchHub(el, { character: cs, glyphs: {}, now: () => clock.t });
    const shown = el.querySelector('[data-v="hp"]').textContent;
    ok('LV-15', shown === (maxHp - 120) + '/' + maxHp, `the vitals hub reads "${shown}" HP while the bar plays ${maxHp - 120}/${maxHp}`);
    const r = M.PP.liveRoster(cs, M.PP.rosterOf(cs));
    const me = r.members.find((m) => m.unit === unit);
    ok('LV-15', me && me.hp === maxHp - 120, `the party panel reads ${me && me.hp} HP for the hero while the bar plays ${maxHp - 120}`);
  }
  { // LV-15b ANOTHER MEMBER'S HP IS ITS BAR'S TOO: the party panel's row for a hunting party-mate reads the
    // HP the timeline plays for that member's unit, not the party section's last commit (LV-15 reads only
    // the viewed hero's own row, which r09 moved onto heroVitalsOf).
    const env = clone(LIVE), ALLY = 2, allyMax = 200;
    env.party = Object.assign({}, env.party, { max: 2, members: env.party.members.concat([Object.assign({},
      env.party.members[0], { seat: 1, unit: ALLY, name: 'Mate', hp: allyMax, hp_max: allyMax })]) });
    const clock = { t: 1000 };
    const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555',
      server: { rpc: async () => ({ ok: true, body: clone(env) }), accrue: async () => ({ ok: true, body: { ok: true, accrued: false } }) },
      setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
    await cs.load();
    const hero = M.HSX.huntOf(cs).hero.unit, heroMax = LIVE.hunt.hero.hp_max;
    const S = 5000000;
    cs.timeline.ingest({ serverNowMs: S + 1000, fromMs: S, units: { [hero]: ['hero', heroMax, heroMax], [ALLY]: ['hero', allyMax, allyMax] },
      events: [{ type: 'dmg', atMs: S + 500, u: 99, t: ALLY, amount: 70 }] }, clock.t);
    clock.t = 3000;
    const live = M.HSX.liveHpOf(cs, ALLY);
    ok('LV-15b', live && live.hp === allyMax - 70, `the timeline plays the party-mate at ${live && live.hp} HP, want ${allyMax - 70}`);
    const r = M.PP.liveRoster(cs, M.PP.rosterOf(cs));
    const mate = r.members.find((m) => m.unit === ALLY);
    ok('LV-15b', mate && mate.hp === allyMax - 70 && mate.hpMax === allyMax,
      `the party panel reads ${mate && mate.hp}/${mate && mate.hpMax} HP for the party-mate while its bar plays ${allyMax - 70}/${allyMax}`);
  }
  { // LV-15c MANA FROM THE FIRST FRAME (Fingerguns + Pellow 10-25: "MP –" for the first ~10 s of a new hunt). Until the
    // first settle builds the instance's world, hr_hunt_state sends the hero's `mana_max` (from hr_vitals_of) but no
    // `mana` (the world's unit holds it), and a new instance's hero starts FULL (src/core/hunt-spawn.js mana ?? maxMana).
    // The hub and the panel's own row must read that full pool, never a dash.
    const env = clone(LIVE);
    env.hunt = Object.assign({}, env.hunt, { pose: null, hero: Object.assign({}, env.hunt.hero, { mana: null, mana_max: 140 }) });
    env.party = Object.assign({}, env.party, { members: env.party.members.map((m) => Object.assign({}, m, { mana: null, mana_max: null })) });
    const clock = { t: 1000 };
    const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555',
      server: { rpc: async () => ({ ok: true, body: clone(env) }), accrue: async () => ({ ok: true, body: { ok: true, accrued: false } }) },
      setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
    await cs.load();
    const stub = () => {
      const kids = new Map(), at = new Map();
      return { textContent: '', innerHTML: '', classList: { contains: () => false, toggle() {} },
        style: { getPropertyValue: () => '', setProperty() {}, removeProperty() {} },
        hasAttribute: (k) => at.has(k), getAttribute: (k) => (at.has(k) ? at.get(k) : null), setAttribute: (k, v) => at.set(k, v), removeAttribute: (k) => at.delete(k),
        querySelector(s) { if (!kids.has(s)) kids.set(s, stub()); return kids.get(s); } };
    };
    const el = stub();
    M.HUB.patchHub(el, { character: cs, glyphs: {}, now: () => clock.t });
    const shown = el.querySelector('[data-v="mana"]').textContent;
    ok('LV-15c', shown === '140/140', `before the first settle the vitals hub reads "${shown}" mana, want "140/140"`);
    const r = M.PP.liveRoster(cs, M.PP.rosterOf(cs));
    const me = r.members.find((m) => m.seat === r.selfSeat);
    ok('LV-15c', me && me.mana === 140 && me.manaMax === 140, `before the first settle the party panel's own row reads ${me && me.mana}/${me && me.manaMax} mana, want 140/140`);
  }
  { // LV-63 THE RED ! ON THE AMMO SLOT (owner 2026-12-23: "need a red ! point on the ammo slot"): a bow or a crossbow with nothing it can
    // fire wears it on today's hub (a crossbow over a bow's arrows: bolts only, owner the same day); one that fires and a melee hero never do. In town and in a hunt.
    const marked = async (role, equipment, items, hunting) => {
      const env = clone(LIVE);
      env.hunt_settings = Object.assign({}, env.hunt_settings, { role, slots: [], store: [] });
      env.equipment = equipment; env.inventory = items;
      if (!hunting) env.hunt = null; else env.hunt.session.bag = Object.entries(items).map(([item, left]) => ({ item, left }));   // a hunt spends its own bag
      const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555',
        server: { rpc: async () => ({ ok: true, body: clone(env) }), accrue: async () => ({ ok: true, body: { ok: true, accrued: false } }) },
        setTimer: () => 0, clearTimer: () => {}, now: () => 1000 });
      await cs.load();
      const stub = () => {
        const kids = new Map(), at = new Map(), on = new Set();
        return { textContent: '', innerHTML: '', classList: { contains: (k) => on.has(k), toggle(k, v) { if (v) on.add(k); else on.delete(k); } },
          style: { getPropertyValue: () => '', setProperty() {}, removeProperty() {} },
          hasAttribute: (k) => at.has(k), getAttribute: (k) => (at.has(k) ? at.get(k) : null), setAttribute: (k, v) => at.set(k, v), removeAttribute: (k) => at.delete(k),
          querySelector(q) { if (!kids.has(q)) kids.set(q, stub()); return kids.get(q); } };
      };
      const el = stub();
      M.HUB.patchHub(el, { character: cs, glyphs: {}, now: () => 1000 });
      return el.querySelector('.hb-socket.is-ammo').classList.contains('is-marked');
    };
    for (const hunting of [false, true]) {
      const where = hunting ? 'in a hunt' : 'in town', bag = { bronze_arrows: 9, bronze_bolts: 9, copper_whetstone: 9 };
      ok('LV-63', await marked('ranger', { weapon: 'practice_bow', ammo: 'copper_whetstone' }, bag, hunting) === true, where + ' a bow over a whetstone wears no !');
      ok('LV-63', await marked('ranger', { weapon: 'practice_crossbow', ammo: 'bronze_arrows' }, bag, hunting) === true, where + ' a bow switched for a crossbow, its arrows still loaded, wears no !');
      ok('LV-63', await marked('ranger', { weapon: 'practice_crossbow' }, bag, hunting) === true, where + ' a crossbow with nothing loaded wears no !');
      ok('LV-63', await marked('ranger', { weapon: 'practice_crossbow', ammo: 'bronze_bolts' }, bag, hunting) === false, where + ' a crossbow with its bolts wears a !');
      ok('LV-63', await marked('tank', { weapon: 'bronze_sword' }, bag, hunting) === false, where + ' a melee hero wears a !');
    }
    ok('LV-63', /class="hb-socket-mark"[^>]*>!</.test(M.HUB.hubHtml({})), 'the hub holds no ! to show');
  }
  { // LV-35 A LEVEL-UP THE PLAYBACK HAS NOT SEEN (local-world smoke 11-06: Level 4 after a skip, the party frame and the
    // action bar read HP 150/150, the Level 1 max, while MP read 97/130 and the server fought at 180). The playback's book
    // still holds the old max (a prediction from before the raise; one that never levels a party-mate): every readout's
    // max is the server's latest, the hunt and party sections' hp_max, the hero's own and a party-mate's.
    const env = clone(LIVE), ALLY = 2, old = LIVE.hunt.hero.hp_max, raised = old + 30, mateOld = 160, mateRaised = 190;
    env.hunt = Object.assign({}, env.hunt, { hero: Object.assign({}, env.hunt.hero, { hp_max: raised }) });
    env.party = Object.assign({}, env.party, { max: 2, members: env.party.members.map((m) => Object.assign({}, m, { hp_max: raised }))
      .concat([Object.assign({}, env.party.members[0], { seat: 1, unit: ALLY, name: 'Mate', hp: mateOld, hp_max: mateRaised })]) });
    const clock = { t: 1000 };
    const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555',
      server: { rpc: async () => ({ ok: true, body: clone(env) }), accrue: async () => ({ ok: true, body: { ok: true, accrued: false } }) },
      setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
    await cs.load();
    const unit = M.HSX.huntOf(cs).hero.unit, S = 5000000;
    cs.timeline.ingest({ serverNowMs: S + 1000, fromMs: S, units: { [unit]: ['hero', old, old], [ALLY]: ['hero', mateOld, mateOld] },
      track: [{ u: unit, x: 3, y: 3, atMs: S }, { u: ALLY, x: 4, y: 3, atMs: S }], events: [] }, clock.t);
    clock.t = 3000;
    const stub = () => {
      const kids = new Map(), at = new Map();
      return { textContent: '', innerHTML: '', classList: { contains: () => false, toggle() {} },
        style: { getPropertyValue: () => '', setProperty() {}, removeProperty() {} },
        hasAttribute: (k) => at.has(k), getAttribute: (k) => (at.has(k) ? at.get(k) : null), setAttribute: (k, v) => at.set(k, v), removeAttribute: (k) => at.delete(k),
        querySelector(s) { if (!kids.has(s)) kids.set(s, stub()); return kids.get(s); } };
    };
    const el = stub();
    M.HUB.patchHub(el, { character: cs, glyphs: {}, now: () => clock.t });
    const shown = el.querySelector('[data-v="hp"]').textContent;
    ok('LV-35', shown === old + '/' + raised, `after a Level-up the action bar reads "${shown}" HP, want ${old}/${raised} (the server's max)`);
    const r = M.PP.liveRoster(cs, M.PP.rosterOf(cs));
    const me = r.members.find((m) => m.unit === unit), mate = r.members.find((m) => m.unit === ALLY);
    ok('LV-35', me && me.hpMax === raised, `the party frame's own row reads max ${me && me.hpMax} HP, want ${raised}`);
    ok('LV-35', mate && mate.hpMax === mateRaised && mate.hp === mateOld, `a party-mate's row reads ${mate && mate.hp}/${mate && mate.hpMax} HP, want ${mateOld}/${mateRaised}`);
    const scene = M.S.createHuntScene({ timeline: cs.timeline, book, read: () => M.S.readHunt(cs) });
    const f = scene.frame(clock.t);
    const bars = [f.hero, ...f.units].filter(Boolean).map((d) => [d.unit, d.bar]);
    const barOf = (u) => (bars.find(([x]) => x === u) || [])[1];
    ok('LV-35', Math.abs((barOf(unit) ?? 1) - old / raised) < 1e-9 && Math.abs((barOf(ALLY) ?? 1) - mateOld / mateRaised) < 1e-9,
      `the bars over the heroes read ${JSON.stringify(bars)}, want ${(old / raised).toFixed(3)} and ${(mateOld / mateRaised).toFixed(3)} (the server's max)`);
  }
  { // LV-22 THE CHALLENGE SLOT READS AS WORKING (bug #61, Andy 10-22: "Challenge still not procing"). A tank holding
    // every engaged monster has nothing to Challenge (Tyler 10-16), so the slot never fires: the bar says so. The viewed
    // tank's Challenge slot (the fixture's slot 1) rests in the quiet Holding state, its glyph and its words, from the
    // world the live engine runs (the server's start point); the moment a monster is on another hero it does not.
    const clock = { t: 1000 };
    const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555',
      server: { rpc: async () => ({ ok: true, body: clone(LIVE) }), accrue: async () => ({ ok: true, body: { ok: true, accrued: false } }) },
      setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
    await cs.load();
    const me = M.HSX.huntOf(cs).hero.unit;
    const seed = (target) => cs.live.seed({ v: 1, seeds: { from: 0, list: [] }, members: [],
      instance: { id: 'i61', hunt: LIVE.hunt.hunt_id, next_swing_at_ms: 0, world_swing: 0, world_hash: 'h',
        world: JSON.stringify(M.WS.encode(M.WS.makeWorld({ ground: LIVE.hunt.hunt_id, leader: me, units: [
          { id: me, side: 'hero', kind: 'tank', role: 'tank', alive: true, hp: 100, maxHp: 100, x: 5, y: 5 },
          { id: me + 1, side: 'hero', kind: 'mage', role: 'mage', alive: true, hp: 100, maxHp: 100, x: 6, y: 6 },
          { id: me + 2, side: 'mon', kind: 'rat', pocket: 0, alive: true, hp: 9, maxHp: 9, target: me, x: 5, y: 6 },
          { id: me + 3, side: 'mon', kind: 'rat', pocket: 0, alive: true, hp: 9, maxHp: 9, target, x: 6, y: 7 }] }))) } });
    /* the bar on a small stub DOM: one slot (the Challenge, slot 1), every other part a stub. The classic bar's: it has no .hi-bar, the
       ?ui=iron skeleton the patch reads its skin from (action-bar.js), so the stub answers none for it */
    const stub = () => {
      const kids = new Map(), at = new Map(), cl = new Set();
      return { textContent: '', innerHTML: '', childNodes: [], firstChild: null, style: { getPropertyValue: () => '', setProperty() {}, removeProperty() {} },
        classList: { contains: (c) => cl.has(c), toggle(c, on) { if (on) cl.add(c); else cl.delete(c); } },
        hasAttribute: (k) => at.has(k), getAttribute: (k) => (at.has(k) ? at.get(k) : null), setAttribute: (k, v) => at.set(k, String(v)), removeAttribute: (k) => at.delete(k),
        replaceChildren(...c) { this.childNodes = c; this.firstChild = c[0] || null; },
        querySelectorAll: () => [], querySelector(sel) { if (sel.startsWith('.hb-tip.is-on') || sel === '.hi-bar') return null; if (!kids.has(sel)) kids.set(sel, stub()); return kids.get(sel); } };
    };
    const slot = stub(); slot.setAttribute('data-slot', '0');
    const el = stub(); el.querySelectorAll = (sel) => (sel === '.hb-slot' ? [slot] : []);
    const ctx = { character: cs, glyphs: {}, now: () => clock.t, doc: { createElement: () => ({ set innerHTML(v) {}, content: { firstElementChild: stub() } }) } };
    const read = () => { M.AB.renderActionBar.patch(el, ctx); return { wait: slot.classList.contains('is-wait'), off: slot.classList.contains('is-off'),
      why: slot.querySelector('.hb-why').getAttribute('data-for'), label: slot.getAttribute('aria-label') }; };
    if (!seed(me)) { ok('LV-22', false, 'CONTROL: the live engine did not take the start point'); }
    else {
      const held = read();
      ok('LV-22', held.wait && !held.off && held.why === 'holding' && /All monsters are already attacking this hero\. Challenge has no effect\./.test(held.label || ''),
        `a tank holding every engaged monster: its Challenge slot reads ${JSON.stringify(held)}, want the quiet Holding state`);
      seed(me + 1);
      const loose = read();
      ok('LV-22', !loose.wait && loose.why !== 'holding' && !/Holding/.test(loose.label || ''), `with a monster on the mage the Challenge slot still reads ${JSON.stringify(loose)}`);
    }
  }

  { // LV-36 a monster's spell, seen through a return and a tab coming back (lane/b-area-client)
    const SID = 'lv_squall_mark', SPELL = { n: 'Test Squall', shape: 'group', range: 6, windupMs: 2000, cdMs: 6000, hitPm: 300, element: 'frost' };
    const kinds = [...new Set(LM.HG.huntGroundOf('mill_cellar').ground.pockets.flatMap((p) => [...(p.spawns || []), ...(p.pack || [])].map((x) => x.monster || x)))]
      .filter((k) => LM.ENGINE_MONSTERS[k]);
    /* every copy of each row once: the three tables and the engine's ground copies (hunt-live rowsOf) */
    const rows = kinds.map((k) => LIVE_H.rowsOf(LM, k, [LM.ENGINE_MONSTERS, LM.MONSTERS, M.MONSTERS]));
    const keep = rows.map((rs) => rs.map((r) => [Object.prototype.hasOwnProperty.call(r, 'spells'), r.spells]));
    LM.ENGINE_SPELLS[SID] = SPELL;
    /* the spells are this rule's subject: the switch on, whichever way the row ships */
    const wasLive = LM.ENGINE_SPELL_SWITCH.live;
    LM.ENGINE_SPELL_SWITCH.live = true;
    /* and no first-cast wait (SPELL_STAGGER, lane/d-spell-tuning): the rule pauses the page at fixed instants and needs a windup open
       past each; the stagger's own rules are hunt-live LV-STAGGER and hunt-core monster-spells first-cast-staggered */
    const wasSpan = LM.ENGINE_SPELL_STAGGER.spanPm;
    LM.ENGINE_SPELL_STAGGER.spanPm = 0;
    for (const rs of rows) for (const r of rs) r.spells = [SID];
    try {
      /* THE WINDUPS, browser closed (the world does not depend on who watches): each cast's [spell, spell_end) */
      const srv = LIVE_H.server(LM, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)]);
      const ev = [];
      for (let t = LIVE_H.T0 + 16000; t <= LIVE_H.T0 + 112000; t += 16000) { const c = srv.commit(t); if (c) ev.push(...c.tl.hunt_events); }
      const wind = ev.filter((e) => e.type === 'spell').map((e) => ({ from: e.atMs, to: (ev.find((x) => x.type === 'spell_end' && x.u === e.u && x.atMs >= e.atMs) || {}).atMs }))
        .filter((w) => Number.isFinite(w.to));
      const after = (ms) => wind.find((w) => w.from > LIVE_H.T0 + ms && w.to - w.from >= 1500);
      const w1 = after(40000), w2 = after(75000);
      ok('LV-36', !!w1 && !!w2, 'CONTROL: no group strike wound up past 40 s and 75 s on the server (' + wind.length + ' windups)');
      const PAD = 200;
      const inside = (d) => wind.some((w) => d > w.from + PAD && d < w.to - PAD), outside = (d) => wind.every((w) => d < w.from - PAD || d > w.to + PAD);
      for (const [tag, back, opt] of w1 && w2 ? [['viewed again', w1, { viewer: 'a', unview: [LIVE_H.T0 + 20000, w1.from + 400], clears: true, latencyMs: 400 }], ['tab back', w2, { pause: [LIVE_H.T0 + 60000, w2.from + 600] }]] : []) {
        const r = { judged: 0, inBack: 0, missed: [], stray: [] };
        await playLive(M, LM, book, [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)], back.to - LIVE_H.T0 + 3000, ({ f, cs }) => {
          const now = cs.timeline.serverNowAt(cs.now());
          if (now === null || !cs.live.running()) return;
          const d = now - cs.timeline.delayMs();
          if (d < back.from) return;   // judged from the return on
          r.judged++;
          if (inside(d)) { if (d < back.to) r.inBack++; if (!f.marks.some((m) => m.kind === 'group')) r.missed.push(d - back.from); }
          else if (outside(d) && f.marks.length) r.stray.push(d - back.from);
        }, Object.assign({ fps: 30 }, opt));
        console.log(`  LV-36 ${tag}: ${r.judged} frames judged from the return, ${r.inBack} inside the windup it came back in; ${r.missed.length} unmarked, ${r.stray.length} marked outside`);
        ok('LV-36', r.inBack >= 5 && !r.missed.length, `${tag}: inside the server's windup the hero was not marked ${r.missed.length} time(s) (ms past its start: ${r.missed.slice(0, 5)}), ${r.inBack} frames inside`);
        ok('LV-36', !r.stray.length, `${tag}: a mark was drawn outside every windup (ms past the return's windup start: ${r.stray.slice(0, 5)})`);
      }
    } finally {
      delete LM.ENGINE_SPELLS[SID];
      LM.ENGINE_SPELL_SWITCH.live = wasLive;
      LM.ENGINE_SPELL_STAGGER.spanPm = wasSpan;
      rows.forEach((rs, i) => rs.forEach((r, j) => { const [had, v] = keep[i][j]; if (had) r.spells = v; else delete r.spells; }));
    }
  }
  { // LV-37 A PEER THAT FIGHTS OTHERWISE NOW, VIEWED (tests/hunt-live.mjs LV-PULL, lane/d-flat-party-xp: a peer's Melee level gained near
    // 600 s, then a swing it hit on the server missed in the browser 150 s on). The browser never holds a peer's XP, so it cannot foresee
    // its Level or skill. A commit names every member's frozen-row key (hunt-settle.js huntPeerKeys): one the prediction does not run asks
    // at once for a start point (live-link.js) though the world agrees, and that start point restarts it (live-engine.js sameSetup over
    // member.js frozenKey). The commits after it match, and a commit with nothing moved asks for nothing.
    const { LiveLink } = await import(pathToFileURL(join(M.base, 'src/session/live-link.js')).href + V);
    const T0 = LIVE_H.T0;
    const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6), LIVE_H.memberOf(LM, 'b', 1, 'melee_dps', 6)];
    const srv = LIVE_H.server(LM, mis);
    let clock = T0;
    const tl = M.TL.createTimeline({ delayMs: M.CFG.SESSION_CONFIG.liveDelayMs });
    const link = new LiveLink({ timeline: tl, now: () => clock, emit: () => {} });
    link.from({ hunt_live: srv.live('a'), hunt_server_now_ms: T0 });
    const frames = (to) => { for (; clock <= to; clock += 16) link.advance(clock); };
    const commit = (n, edit) => {
      const at = T0 + n * 16000;
      frames(at);
      const c = srv.commit(at);
      link.from({ hunt_check: edit ? edit(c.check) : c.check, hunt_server_now_ms: at });
      return c;
    };
    commit(1); commit(2);
    const quiet = { want: link.want, stats: Object.assign({}, link.stats) };
    /* a commit naming another key for b (the server's b fights otherwise from its window's start): its world still agrees */
    commit(3, (hc) => Object.assign({}, hc, { peers: Object.assign({}, hc.peers, { 'b:0': 'feedface' }) }));
    const asked = { want: link.want, stats: Object.assign({}, link.stats) };
    /* the start point that answers it: the server's b with one more Melee level (its row as the next settle reads it) */
    const melee = LM.XP.levelsOf(mis[1].skills).melee;
    mis[1].skills = Object.assign({}, mis[1].skills, { melee: LM.XP.skillXpForLevel('melee', melee + 1) });
    link.from({ hunt_live: srv.live('a'), hunt_server_now_ms: clock });
    const restarted = { want: link.want, stats: Object.assign({}, link.stats) };
    for (let n = 4; n <= 9; n++) commit(n);
    const after = link.stats;
    console.log(`  LV-37 a peer's Melee ${melee} -> ${melee + 1}: quiet commits asked ${quiet.want}; the moved key asked ${asked.want} (refreshes ${asked.stats.refreshes}, verdict match ${asked.stats.match - quiet.stats.match}); the start point restarted ${restarted.stats.reseeds - asked.stats.reseeds}; after it ${after.match - restarted.stats.match} matched, ${after.diverged - restarted.stats.diverged} diverged, asked ${link.want}`);
    ok('LV-37', !quiet.want && quiet.stats.refreshes === 0 && quiet.stats.match === 2, `CONTROL: commits with nothing moved asked ${quiet.want} (refreshes ${quiet.stats.refreshes}, match ${quiet.stats.match} of 2)`);
    ok('LV-37', asked.want && asked.stats.refreshes === 1 && asked.stats.match === 3 && asked.stats.diverged === 0,
      `a commit naming a peer key the prediction does not run asked ${asked.want} (refreshes ${asked.stats.refreshes}; its world matched ${asked.stats.match - quiet.stats.match} of 1)`);
    ok('LV-37', restarted.stats.reseeds === asked.stats.reseeds + 1 && !restarted.want,
      `the start point carrying the peer's new row restarted the prediction ${restarted.stats.reseeds - asked.stats.reseeds} time(s) (want 1: its world agrees, its numbers do not)`);
    ok('LV-37', after.match - restarted.stats.match === 6 && after.diverged === restarted.stats.diverged && after.refreshes === 1 && !link.want,
      `after the restart ${after.match - restarted.stats.match} of 6 commits matched, ${after.diverged - restarted.stats.diverged} diverged, ${after.refreshes - 1} more refresh(es), asked ${link.want}`);
  }
  return fails;
}

/* Five seconds of a page's frame loop: rAF gaps, and main-thread busy time per frame (CDP profiler). */
async function measureFrames(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.start');
  const ts = await page.evaluate(() => new Promise((ok) => {
    const out = []; const t0 = performance.now();
    const step = (t) => { out.push(t); if (t - t0 < 5000) requestAnimationFrame(step); else ok(out); };
    requestAnimationFrame(step);
  }));
  const { profile } = await cdp.send('Profiler.stop');
  const gaps = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  let busy = 0;
  profile.samples.forEach((id, i) => { if (byId.get(id).callFrame.functionName !== '(idle)') busy += (profile.timeDeltas[i] || 0) / 1000; });
  return { frames: ts.length, gapMed: gaps[gaps.length >> 1], busy: busy / Math.max(1, ts.length) };
}

async function pageRules() {
  const fails = [];
  const { chromium } = await import('playwright');
  const { launchOptions } = await import('./_chrome.mjs');
  const H = await import('./_client-harness.mjs');
  const LM = await LIVE_H.load(ROOT);
  const T0 = LIVE_H.T0;
  const mis = [LIVE_H.memberOf(LM, 'a', 0, 'tank', 6)];
  const srv = LIVE_H.server(LM, mis);
  /* The engine's clock mapped onto the page's: the hunt began 30 s before the page loads. */
  const start = Date.now() - 30000;
  const shift = (ms) => ms - T0 + start;
  const back = (ms) => ms - start + T0;
  for (let t = T0 + 16000; t <= back(Date.now()); t += 16000) srv.commit(t);
  const shiftLive = (live) => {
    const l = clone(live);
    l.instance.settled_to_ms = shift(l.instance.settled_to_ms); l.instance.next_swing_at_ms = shift(l.instance.next_swing_at_ms);
    for (const m of l.members) for (const k of ['huntFromMs', 'nextSwingAtMs']) if (Number.isFinite(m.huntSession[k])) m.huntSession[k] = shift(m.huntSession[k]);
    if (l.instance.world) {
      const w = LM.WS.decode(JSON.parse(l.instance.world));
      for (const u of w.units) for (const k of Object.keys(u)) if (/(At|Ms|Until)$/.test(k) && Number.isFinite(u[k]) && u[k] > 1e12) u[k] = shift(u[k]);
      l.instance.world = JSON.stringify(LM.WS.encode(w));
    }
    return l;
  };
  let version = LIVE.version;
  const env = () => { const e = clone(LIVE); e.version = ++version; e.now = new Date().toISOString(); e.hunt.pose = null;
    e.hunt.session.hunt_from = new Date(start).toISOString(); return e; };
  const { server, port } = await H.serve({});
  const browser = await chromium.launch(launchOptions({ headless: true }));
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: H.SDK_STUB }));
    await pinFonts(page);
    await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
      const name = r.request().url().split('?')[0].split('/').pop();
      const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
      /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
      if (name === 'hr_boot') return json(bootAnswer(r.request().postDataJSON() || {}, () => env()));
      if (name === 'hr_load') return json(env());
      if (name === 'hr-accrue') return json(Object.assign(env(), { accrued: false, reason: 'below_min_span', hunt_live: shiftLive(srv.live('a')) }));
      return json({ ok: true });
    });
    await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'load' });
    await H.signIn(page);
    await page.waitForSelector('[data-app="play"][data-slot="0"]');
    await page.click('[data-app="play"][data-slot="0"]');
    await page.waitForSelector('.hs-launchers');
    await page.waitForTimeout(3000);
    const game = await measureFrames(page);
    const text = await page.evaluate(() => (document.querySelector('.hb-hub [data-r="hp"]') || {}).textContent || '');
    if (process.env.HR_SHOTS) await page.screenshot({ path: join(process.env.HR_SHOTS, 'hunt-live.png') });
    const simPage = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await simPage.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1:') ? r.continue() : r.fulfill({ status: 204, body: '' })));
    await simPage.goto('http://127.0.0.1:' + port + '/prototypes/hunt-sim/index.html', { waitUntil: 'domcontentloaded' });
    await simPage.waitForTimeout(2500);
    const sim = await measureFrames(simPage);
    if (process.env.HR_SHOTS) await simPage.screenshot({ path: join(process.env.HR_SHOTS, 'hunt-sim.png') });
    console.log(`  LV-4 page: game ${game.frames} frames/5 s, gap median ${game.gapMed.toFixed(1)} ms, busy ${game.busy.toFixed(1)} ms/frame; sim ${sim.frames} frames, gap ${sim.gapMed.toFixed(1)} ms, busy ${sim.busy.toFixed(1)} ms/frame; ${errors.length} error(s)`);
    if (!/^\+\d+(\.\d)?\/s regen$/.test(text)) fails.push(`LV-3 the page's HP regen reads "${text}", want +N/s regen`);
    if (errors.length) fails.push('LV-4 page errors: ' + errors.slice(0, 3).join(' | '));
    if (!(game.gapMed <= BUDGET.gapMedianMs)) fails.push(`LV-4 the frame loop's median gap is ${game.gapMed.toFixed(1)} ms (budget ${BUDGET.gapMedianMs})`);
    const cap = sim.busy * BUDGET.simBusyFactor + BUDGET.simBusySlackMs;
    if (!(game.busy <= cap)) fails.push(`LV-4 the main thread is busy ${game.busy.toFixed(1)} ms per frame, over the sim's ${sim.busy.toFixed(1)} x ${BUDGET.simBusyFactor} + ${BUDGET.simBusySlackMs}`);
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

const MUTANTS = [
  /* Live v0.3.20 ("a duplicate body staying there"): a restart from a fresh start point names who is alive (LV-45) */
  ['a fresh start point leaves the dead standing (LV-45)', 'src/session/live-link.js', 'if (now !== null && this.engine.behindMs(now) <= this._tl.delayMs()) this._restart(', 'if (false) this._restart(', /^LV-45: \(dry/],
  /* QA pass 10 F5: the prediction fought on with a member who left (LV-38) */
  ['a member who left is asked about at the next poll (LV-38)', 'src/session/live-link.js', '    if (this._lost(body.hunt && body.hunt.pose)) { this.want = true; this._tries = 0; }\n', '', /^LV-38: a pose that stopped/],
  ['a member who left is asked about at every frame (LV-38)', 'src/session/live-link.js', '    for (const x of gone) this._posed.delete(x.unit);\n', '', /^LV-38: the same hero/],
  ['a member who just joined is asked about (LV-38)', 'src/session/live-link.js', 'this._posed.has(x.unit) && !units.includes(x.unit)', '!units.includes(x.unit)', /^LV-38: a hero no pose/],
  /* QA pass 12: a hunt's end on screen (LV-44) */
  ['an end on screen waits for the ordinary poll (LV-44)', 'src/session/live-link.js', '    this._noteEnd(now);\n', '', /^LV-44: CONTROL: the frail/],
  ['an end is asked as a plain save (LV-44)', 'src/session/live-link.js', "    if (this._end !== null) return 'end';\n", '', /^LV-44: a death on screen/],
  ['an end is asked before its last blow (LV-44)', 'src/hunt-view/hud-ledger.js', 'shown: end > at ? Math.max(', 'shown: end < at ? Math.max(', /^LV-44: a death was asked/],
  ['an end is asked at its boundary only (LV-44)', 'src/hunt-view/hud-ledger.js', "Math.max(at, ...sim.events.filter((e) => e.type === 'dmg' || e.type === 'kill').map((e) => e.atMs)) : at };", 'end : at };', /^LV-44: a death was asked/],
  ['an end answered short is forgotten (LV-44)', 'src/session/live-link.js', '    if (!(this.settledToMs >= this._end)) { this.want = true; if (asked) this._tries = ++this._endN; return; }\n', '    if (!(this.settledToMs >= this._end)) return;\n', /^LV-44: a floor's start point short/],
  ['an end a start point answers is asked every liveAskMs (LV-44)', 'src/session/live-link.js', ' if (asked) this._tries = ++this._endN; return; }', ' return; }', /^LV-44: a floor's start point short/],
  ['an end is asked at every frame (LV-44)', 'src/session/live-link.js', 'if (!e || e.at === this._endAsked || now < e.shown) return;', 'if (!e || now < e.shown) return;', /^LV-44: (one end was|an end no answer)/],
  ['a mate\'s end is asked about for ever (LV-44)', 'src/session/live-link.js', '    if (!(this.settledToMs >= this._end)) { this.want = true; if (asked) this._tries = ++this._endN; return; }\n', '    this.want = true; return;\n', /^LV-44: (denied|a mate's end is still)/],
  ['a denied end leaves the prediction standing (LV-44)', 'src/session/live-link.js', '    if (this.engine.ended()) this._denied = this.want = true;\n', '    if (this.engine.ended()) this.want = true;\n', /^LV-44: a denied end/],
  ['a denied end wants no start point (LV-44)', 'src/session/live-link.js', '    if (this.engine.ended()) this._denied = this.want = true;\n', '    if (this.engine.ended()) this._denied = true;\n', /^LV-44: denied/],
  ['a mate\'s end asks for a start point besides (LV-44)', 'src/session/live-link.js', '    if (asked === true && this._end !== null) this.want = false;', '    if (false) this.want = false;', /^LV-44: a mate's end the server/],
  ['the next hunt asks the last one\'s end (LV-44)', 'src/session/live-link.js', '    this._end = this._endAsked = null; this._denied = false;', '', /^LV-44: the end outlived/],
  /* Tyler 2026-12-23: a boss's death on screen is saved then (LV-44b) */
  ['a boss killed waits for the ordinary poll (LV-44b)', 'src/session/live-link.js', '    this._noteBoss(now);', '', /^LV-44b: \(.*his death was asked/],
  ['a boss killed inside the floor waits it out (LV-44b)', 'src/session/live-link.js', "this._bossLook ? 'end' : on;", 'this._bossLook ? on : on;', /^LV-44b: \(a mate saved.*(told of the save|took the asks)/],
  ['a boss\'s save is asked for again and again (LV-44b)', 'src/session/live-link.js', '    if (this.settledToMs > this._boss) {', '    if (false) {', /^LV-44b: \(.*came in the/],
  ['a boss killed is asked about at every frame (LV-44b)', 'src/session/live-link.js', 'if (at === null || at === this._bossNoted || now < at) return;', 'if (at === null || now < at) return;', /^LV-44b: /],
  ['a boss\'s save that fails is asked for with no wait (LV-44b)', 'src/session/live-link.js', '    if (this._boss !== null) this._bossN++;\n', '', /^LV-44b: \(no answer.*while none was answered/],
  ['every kill is asked about (LV-44b)', 'src/hunt-view/hud-ledger.js', 'if (row && monsters[row[0]] && monsters[row[0]].boss === true) s.boss = ev.atMs;', 'if (row) s.boss = ev.atMs;', /^LV-44b: .*a lesser kill/],
  ['only the first hero\'s end is foreseen (LV-44)', 'src/hunt-view/hud-ledger.js', 'Object.values(sim.members).map(', 'Object.values(sim.members).slice(0, 1).map(', /^LV-44: a mate's end: /],
  /* QA pass 11, the stall: a prediction out of seeds, and a joining view (LV-39) */
  ['a prediction that ran dry waits for the ordinary poll (LV-39)', 'src/session/live-link.js', ' if (this._dry()) { this.want = true; this._asked?.(); }', '', /^LV-39: a prediction that ran dry/],
  ['the second half of an ask waits for the budget (LV-39)', 'src/session/ask-pacer.js', 'need = this._second() ? 0 : 1;', 'need = 1;', /^LV-39: a backed-off view/],
  ['a commit counts against the ask for a start point (LV-39)', 'src/session/live-link.js', 'this._tries = body.hunt_check ? 1 : this._tries + 1;', 'this._tries = this._tries + 1;', /^LV-39: a backed-off view/],
  ['a joining view whose settle brought nothing waits (LV-39)', 'src/session/live-link.js', '    if (this.joining() || this._dry()) this.want = true;\n', '', /^LV-39: a joining view/],
  /* Live v0.2.114 ("1 / 415" after a reload): the snapshot's HP is the base a server window ends at (LV-36). */
  ["the snapshot's HP is never booked (LV-36)", 'src/hunt-view/timeline.js', '    noteUnits(rows, pose.at_ms);\n', '', /^LV-36: browser closed/],
  /* Smoke 11-06 (150/150 at Level 4): every hunt readout's max HP is the server's latest, never the playback book's (LV-35). */
  ["an HP readout's max is the playback's (LV-35)", 'src/session/hunt-sections.js', '  const maxHp = Number.isFinite(serverMax) && serverMax > 0 ? serverMax : r.maxHp;', '  const maxHp = r.maxHp;', /^LV-35: after a Level-up/],
  ["the action bar never passes the server's max (LV-35)", 'src/session/character-sections.js', 'liveHpOf(cs, hero.unit, hero.hpMax)', 'liveHpOf(cs, hero.unit)', /^LV-35: after a Level-up/],
  ["a party-mate's row never passes the server's max (LV-35)", 'src/shell/widgets/party-panel.js', 'liveHpOf(cs, m.unit, m.hpMax)', 'liveHpOf(cs, m.unit)', /^LV-35: a party-mate/],
  ["a hero's bar reads the playback's max (LV-35)", 'src/hunt-view/scene.js', 'const serverMax = hero && m && Number.isFinite(m.hpMax) && m.hpMax > 0 ? m.hpMax : null;', 'const serverMax = null;', /^LV-35: the bars/],
  /* Andy 11-06 ("my tank at 0 hp"): the bar is the engine's HP, never below it, and a living unit never reads 0 (LV-34). */
  ['a living unit reads 0 HP (LV-34)', 'src/hunt-view/timeline.js', 'return { hp: alive ? Math.max(1, Math.min(max, hp)) : 0, maxHp: max };', 'return { hp: alive ? Math.max(0, Math.min(max, hp)) : 0, maxHp: max };', /^LV-34: a living tank/],
  ["the book never takes a window's end (LV-34)", 'src/hunt-view/timeline.js', '    noteUnits(b.endUnits, b.toMs);', '', /^LV-34: the tank read/],
  ['the HP no event explains is dropped (LV-34)', 'src/hunt-view/timeline.js', '      hp += Math.round(((ends - explained) * (t - base[0])) / (next[0] - base[0]));', '', /^LV-34: the tank read/],
  ['a bleed tick is booked twice (LV-34)', 'src/hunt-view/timeline.js', "if (ev.type === 'dmg' || ev.type === 'heal' || ev.type === 'kill') noteDelta(fresh);", "if (ev.type === 'dmg' || ev.type === 'heal' || ev.type === 'kill' || ev.type === 'status_tick') noteDelta(fresh);", /^LV-34: a bleed tick/],
  ['the live engine feeds no swing end (LV-34)', 'src/hunt-view/live-engine.js', 'endUnits: tl.endUnits, toMs: st.next, gone: tl.gone });', '});', /^LV-34: viewed/],
  ["a catch-up drops the swing's silent HP (LV-34)", 'src/hunt-view/live-engine.js', '        r[2] += Math.round((e[2] - s0[2] - (last.moved[u] || 0)) * f);\n', '', /^LV-34: a catch-up/],
  /* Andy #65 (live v0.2.45): a hero viewed again mid-hunt shows the server's snapshot at once and eases forward (LV-27). */
  ['a hero viewed again plays a poll behind until its start point (LV-27)', 'src/session/character-session.js', "this.liveLink.join(this.read('hunt').pose);", 'void 0;', /^LV-27: \(first ask a (commit|start point)\) a frame after the switch moved/],
  ['a joining view plays the server window over the snapshot (LV-27)', 'src/session/character-session.js', '    if (this.live.running() || this.live.stalled() || this.liveLink.joining()) {', '    if (this.live.running() || this.live.stalled()) {', /^LV-27: \(first ask a commit\)/],
  ['a joining view keeps units the snapshot no longer lists (LV-27)', 'src/session/live-link.js', "    if (!this.joining() || !pose || typeof pose !== 'object' || !Array.isArray(pose.units)) return;", '    return;', /^LV-27: .* with no sprite/],
  ['a pushed frame asks the engine again (LV-26)', 'src/session/character-session.js', '    return f.env !== null && this._take(f.env, FRAME_EVENT);', '    return f.env !== null && this._take(f.env, FRAME_EVENT) && (this.hello(), true);', /^LV-26/],
  ['a pushed frame is read again in full (LV-26)', 'src/session/character-session.js', '    return f.env !== null && this._take(f.env, FRAME_EVENT);', '    return f.env !== null && this._take(f.env, FRAME_EVENT) && (this.load(), true);', /^LV-26/],
  ['the Challenge slot never reads Holding (LV-22, bug #61)', 'src/shell/slot-waits.js', '    holding: !!hero && !!live?.holdsPack?.(hero.unit),', '    holding: false,', /^LV-22/],
  ['a tank with a monster off it reads as holding (LV-22)', 'src/hunt-view/pack-hold.js',
    '  return on.length > 0 && on.every((m) => m.target === unit) && challengeable(inst, u).length === 0;', '  return on.length > 0;', /^LV-22/],
  ['a read carries no clock (LV-0)', 'src/session/character-session.js', '      if (Number.isSafeInteger(ms)) this.timeline.ingest({ serverNowMs: ms }, this._now());\n    }\n    const h = this.read', '    }\n    const h = this.read', /^LV-0/],
  ['no stand-in before the first swing (LV-1)', 'src/hunt-view/scene.js', '    if (!hero && read.entrance) hero = (read.viewed !== null && unitAt(read.viewed, now, read.entrance)) || standIn(now);', '', /^LV-1/],
  /* NOTHING RUNS ON THE SPOT (Tyler 2026-12-08): the stand-in walking out the travel at the entrance, and a standing unit drawn walking */
  ['the stand-in runs on the spot at the entrance (LV-1)', 'src/hunt-view/scene.js', "      anim: clips.idle ? 'idle' : 'walk', frame: idleFrame(book.sprite(id), now, Math.max(0, unit)),", "      anim: 'walk', frame: Math.floor(now / 125),", /^LV-1: the hero ran on the spot/],
  ['a standing unit plays its walk (LV-1)', 'src/hunt-view/scene.js', '    const moving = walks && !under && !!walk;', '    const moving = !under && !!walk;', /^LV-1: a unit played its walk on a spot/],
  /* Sentry JAVASCRIPT-4C: a hunt this build cannot predict never throws in the frame loop and falls back (LV-28). */
  ['a start point naming an unknown monster is run, and a swing that throws escapes (LV-28)', 'src/hunt-view/live-engine.js',
    "fail(reasonOf(e)); return n; }", "throw e; }", /^LV-28/, [['    if (unknown.length) return fail(', '    if (false) return fail('], ['return true; return fail(reasonOf(e)); }', 'return true; throw e; }']]],
  ['a swing not reached yet restarts the prediction (LV-32)', 'src/hunt-view/live-engine.js', "        return reach ? 'ahead' : 'unknown';", "        return 'unknown';", /^LV-32/],
  ['a start point for a swing not reached yet restarts the prediction (LV-32)', 'src/session/live-link.js', "      if (v === 'match' || v === 'ahead') return;", "      if (v === 'match') return;", /^LV-32: \(start point\)/],
  ['a commit for a swing not reached yet asks for a start point (LV-32)', 'src/session/live-link.js', "      if (v !== 'match' && v !== 'ahead') this.want = true;", "      if (v !== 'match') this.want = true;", /^LV-32: \(commit\)/],
  ['a held verdict is never judged (LV-32)', 'src/session/live-link.js', '    if (n > 0) this._judgeHeld();\n', '', /^LV-32: \(/],
  ['a held verdict that differs waits for the next poll (LV-32)', 'src/session/live-link.js', 'this.want = true; if (this._asked) this._asked(); }', 'this.want = true; }', /^LV-32: a held verdict/],
  ['a correction does not name what differed (LV-32)', 'src/session/live-link.js', "      if (v === 'diverged') this._noteDiff(i);\n", '', /^LV-32: the correction/],
  ['the kite compares a last-bit Math (LV-33)', 'src/core/hunt/roles.js', 'const fromMean = (x, y) => Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));', 'const fromMean = (x, y) => Math.hypot(x - cx, y - cy);', /^LV-33/],
  ['a server that fights otherwise is corrected for ever (LV-46)', 'src/session/live-link.js', '.length >= OFF_SAVES; }', '.length >= Infinity; }', /^LV-46: the prediction was not/],
  ["a friend's new Level counts as another engine (LV-46)", 'src/session/live-link.js', 'if (this._off && this.engine.friendsMoved(body.hunt_live)) this._saves.pop();', '', /^LV-46: a friend who gained/],
  ['a correction whose setup moved too is not counted (LV-46)', 'src/session/live-link.js', '    this._saved(v, hc.world_swing);\n', "    if (v === 'match') this._saved(v, hc.world_swing);\n", /^LV-46: a setup that moved/],
  ['corrections are counted however far apart (LV-46)', 'src/session/live-link.js', '.slice(-OF_SAVES)', '', /^LV-46: saves that agreed/],
  ['a failed prediction keeps the live delay and asks again (LV-28)', 'src/session/live-link.js', '    if (why === null || this.failure !== null) return false;', '    if (true) return false;', /^LV-28: (the live view did not stop|after the fall-back)/],
  ['a failed prediction never asks for a newer build (LV-28)', 'src/session/live-link.js', "    if (this._stale) { try { this._stale(); }", "    if (false) { try { this._stale(); }", /^LV-28: the site was asked/],
  /* A tab back from the background catches up in slices, and lands the restart one task would have (LV-29). */
  ['a catch-up runs whole in one frame (LV-29)', 'src/session/live-link.js', '() => this._clock() - t0 < SESSION_CONFIG.liveCatchUpSliceMs);', '() => true);', /^LV-29: a frame ran/],
  ["a sliced catch-up lands at its last slice's instants (LV-29)", 'src/session/live-link.js', 'if (!this._fail() && res) { this._land(c, res);', 'if (!this._fail() && res) { this._land(this._instants() || c, res);', /^LV-29: a frame the sliced/],
  ['each slice of a catch-up starts its run again (LV-29)', 'src/hunt-view/live-engine.js', '      if (!job || job.of !== st) job = forward(serverNowMs, aheadMs);', '      job = forward(serverNowMs, aheadMs);', /^LV-29/],
  ['the live view keeps the server-paced delay (LV-2)', 'src/session/live-link.js', 'this._tl.setDelay(SESSION_CONFIG.liveDelayMs);', 'void 0;', /^LV-2/],
  ['the frame loop never advances the engine (LV-2)', 'src/session/live-link.js', '    const n = this.engine.advance(now, (b) => this._tl.ingest(b, clientNow));', '    const n = 0;', /^LV-2/],
  ['a monster the snapshot dropped is unnamed (LV-5)', 'src/hunt-view/scene.js', 'read.units.get(u)?.kind || tl.kindOf?.(u) || null', 'read.units.get(u)?.kind || null', /^LV-5/],
  ["a bar is the snapshot's HP (LV-5)", 'src/hunt-view/scene.js', 'const played = tl.hpAt?.(u, now);', 'const played = null;', /^LV-5/],
  ['steps drawn at their sub-step stamp over one tile time (LV-2)', 'src/hunt-view/live-engine.js', '    timeSteps(tl.hunt_track, (id) => speeds.get(id), s.drawn);\n', '', /^LV-2/],
  ['the live ask gives up after two tries (LV-7)', 'src/session/live-link.js', '    return Math.min(SESSION_CONFIG.huntPollMs, Math.max(back, until));', '    return this._tries > 2 ? null : SESSION_CONFIG.liveAskMs;', /^LV-7/],
  ['a start point with a new setup is ignored when its world agrees (LV-14)', 'src/session/live-link.js', '      const same = this.engine.sameSetup(body.hunt_live);', '      const same = true;', /^LV-14/],
  ['a mid-hunt settings answer asks for nothing (LV-14)', 'src/session/character-session.js', ' && this._huntOpen()) {\n        this.liveLink.ask();', ' && this._huntOpen()) {\n        false;', /^LV-14/],
  ["a matching start point's seeds are dropped (LV-8)", 'src/session/live-link.js', 'const v = same ? this._judge({ world_swing: i.world_swing, world_hash: i.world_hash, seeds: body.hunt_live.seeds }) : null;', 'const v = same ? this.engine.check({ world_swing: i.world_swing, world_hash: i.world_hash }) : null;', /^LV-8/],
  ['missed swings are played at once (LV-10)', 'src/session/live-link.js', '    if (!this._catching && this.engine.behindMs(now) > this._tl.delayMs()) {', '    if (false) {', /^LV-10/],
  ['the poll waits for the ordinary poll however short the look-ahead (LV-11)', 'src/session/hunt-poll.js', ', liveLink.refillDelayMs() ?? SESSION_CONFIG.huntPollMs);', ', SESSION_CONFIG.huntPollMs);', /^LV-11/],
  ['a death inside a catch-up is not played (LV-12)', 'src/session/live-link.js', '    for (const ev of res.kills) {', '    for (const ev of []) {', /^LV-12/],
  /* report #69: the leader waits at the spawn, so a pack is hit in the swing it respawns: booked at its after-swing HP,
     those first blows counted twice (a standing monster with an empty bar) */
  ['a monster born in a swing is booked at its HP after it (LV-5/LV-12, report #69)', 'src/core/combat-sim.js', '      seen(r.events);', '      seen();', /^LV-(5|12):/],
  ['a dropped event stays remembered (LV-12)', 'src/hunt-view/timeline.js', '{ seen.delete(queue[i].key); queue.splice(i, 1); }', '{ queue.splice(i, 1); }', /^LV-12/],
  ['a revived monster pops up (LV-13)', 'src/hunt-view/scene.js', '        if (tt !== null) risen.set(u, tt);\n', '', /^LV-13/],
  ['a monster the restart no longer has keeps standing (LV-13)', 'src/hunt-view/scene.js', '        dead.set(u, onScreen && standing.has(u) ? tt : tt - liesMs(u));\n', '', /^LV-13/],
  ['a monster drawn standing that the restart no longer has vanishes (LV-13)', 'src/hunt-view/scene.js',
    '        dead.set(u, onScreen && standing.has(u) ? tt : tt - liesMs(u));', '        dead.set(u, tt - liesMs(u));', /^LV-13/],
  ['a monster killed while the scene was away falls anew on the way back (LV-23, Andy a17)', 'src/hunt-view/scene.js',
    '        dead.set(u, onScreen && standing.has(u) ? tt : tt - liesMs(u));', '        dead.set(u, tt);', /^LV-23/],
  ['the last frame never goes stale (LV-23)', 'src/hunt-view/scene.js',
    'const onScreen = drawnAt !== null && tt - drawnAt <= SCENE_TIMING.staleMs;', 'const onScreen = true;', /^LV-23/],
  ['each World pane makes its own live scene (LV-18)', 'src/hunt-view/live-scene.js', '    if (had && had.key === o.key) { had.scene.show(o); return had.scene; }\n', '', /^LV-18/],
  ['a second kill of a corpse plays its fall again (LV-19)', 'src/hunt-view/scene.js', '        if (falls && dead.has(ev.t)) return true;\n', '', /^LV-19/],
  ['a corpse lies ten seconds among its living twins (LV-60)', 'src/hunt-view/scene-timing.js', '  corpseMs: 3000,', '  corpseMs: 10000,', /^LV-60/],
  ['the timeline keeps the book row of a corpse the screen is done with (LV-25)', 'src/hunt-view/timeline.js', '(past(u, fromMs) || (gone.has(u) && v[2] === 0))', 'past(u, fromMs)', /^LV-25/],
  ['a corpse turns to face what it last swung at (LV-19)', 'src/hunt-view/scene.js', '          corpse = fallPose(id, age) || hook.fallAt(id, age, fell);\n', '          corpse = hook.fallAt(id, age, { dir, diag, hx, hy });\n', /^LV-19/],
  ['a corpse lies where the timeline puts it now (LV-24, Andy a16)', 'src/hunt-view/scene.js', '          ({ x, y } = fell);\n', '', /^LV-24/],
  ['a finished corpse is never forgotten: a long hunt holds every unit it spawned (LV-25)', 'src/hunt-view/scene.js',
    ' && tl.forget(u, now)) { for (const m of perUnit) m.delete(u);', ' && false) { for (const m of perUnit) m.delete(u);', /^LV-25/],
  ['a forgotten corpse stands up from a restated step (LV-25)', 'src/hunt-view/timeline.js',
    '    if (!a) { if (past(u, atMs)) return false; a = []; steps.set(u, a); }', '    if (!a) { a = []; steps.set(u, a); }', /^LV-25/],
  ['a corpse with a step still to play is forgotten (LV-25)', 'src/hunt-view/timeline.js', '    if (last.atMs + (last.dur || cfg.tileMs) > t) return false;\n', '', /^LV-25/],
  ['a corpse with an event still to play is forgotten (LV-25)', 'src/hunt-view/timeline.js', '    for (const ev of queue) if (ev.u === u || ev.t === u) return false;\n', '', /^LV-25/],
  ['another player\'s party outfit is not read (LV-20)', 'src/session/hunt-sections.js', 'outfit: outfitIdOf(m.outfit),', 'outfit: null,', /^LV-20/],
  ['your other hero in the party wears the role\'s outfit (LV-20)', 'src/hunt-view/scene.js', '|| (m && m.look) || outfitSprite(m && m.outfit, role), role)', '|| outfitSprite(m && m.outfit, role), role)', /^LV-20/],
  ['a restart places the monsters a pack lost (LV-62)', 'src/hunt-view/live-engine.js', 'for (const g of tl.gone) pos.delete(g.u);', '', /^LV-62.*drawn standing/],
  ['a pack stood up again leaves its old monsters standing (LV-62)', 'src/hunt-view/timeline.js', 'if (at <= t) drop(u, at);', 'if (false) drop(u, at);', /^LV-62.*drawn standing/],
  ['a look whose art is on its way is drawn at once (LV-61)', 'src/hunt-view/wardrobe.js', 'if (drawable(id)) { worn.set(u, id); return id; }', 'return id;', /^LV-61/],
  ['the scene keeps the closed pane\'s art (LV-61)', 'src/hunt-view/live-scene.js', 'had.scene.show(o); ', '', /^LV-61/],
  ['a waiting prediction takes the server window too (LV-10)', 'src/session/character-session.js', '    if (this.live.running() || this.live.stalled() || this.liveLink.joining()) {', '    if (this.live.running() || this.liveLink.joining()) {', /^LV-10/],
  ["the last hunt's units are kept (LV-9)", 'src/session/character-session.js', 'if (sid !== null && sid !== this._huntSid) { this.liveLink.off(); this.timeline.clear(); }', '', /^LV-9/],
  /* LV-43 (QA pass 11 B): the HUD before the first save */
  ['the hero\'s unit waits for the first save (LV-43)', 'src/session/hunt-sections.js', 'unit: int(hero.unit) ?? (bool(h.ended) ? null : livesOf(cs).find((x) => x.self)?.unit ?? null),', 'unit: int(hero.unit),', /^LV-43: the HP orb/],
  ['a mate\'s unit waits for the first save (LV-43)', 'src/session/hunt-sections.js', 'unit ?? livesOf(cs).find((y) => y.seat === seat)?.unit ?? null;', 'unit ?? null;', /^LV-43: a mate's row/],
  ['mana waits for the save (LV-43)', 'src/session/character-sections.js', 'now?.mana ?? hero.mana', 'hero.mana', /^LV-43: (the mana moved|mana read)/],
  ['a mate\'s mana waits for the save (LV-43)', 'src/shell/widgets/party-panel.js', '{ ...was, unit, ...liveHeroOf(cs, unit) };', '{ ...was, unit };', /^LV-43: (mana read|the mateMana moved)/],
  ['the prediction keeps no hero between swings (LV-43)', 'src/hunt-view/hud-ledger.js', 'heroes: heroesAt(s.world), moves', 'heroes: undefined, moves', /^LV-43/],
  ['food counts the save\'s stock, not the uses played since (LV-43)', 'src/shell/hud-predict.js', '({ ...l, qty: stockNow(l.qty, since.used, l.id) })', '({ ...l })', /^LV-43: the (food|HUD)/],
  ['a use counts only at its swing\'s end (LV-43)', 'src/hunt-view/hud-ledger.js', 'for (const m of played) if (m.item)', 'for (const m of played) if (false)', /^LV-43: the (food|row) moved/],
  ['a save\'s own uses are taken off twice (LV-43)', 'src/hunt-view/hud-ledger.js', "const used = base.at > from.at ? {} : less(from.used, base.used);", 'const used = { ...from.used };', /^LV-43: a save that already holds/],
  ['mana drops only at the swing\'s end (LV-43)', 'src/hunt-view/hud-ledger.js', 'start + moved))', 'start))', /^LV-43: the (mana|mateMana) moved/],
  ['the analyzer names no supply before the save (LV-43)', 'src/hunt-view/hud-ledger.js', "  for (const [id, n] of Object.entries(since.used)) add(id, 'own', n, 0);\n", '', /^LV-43: the row moved/],
  ['a boss dead and cleared away stands again at the last save\'s HP (LV-43c)', 'src/shell/widgets/boss-bar.js', '.filter((u) => !clearedAway(cs, h, u))', '', /^LV-43c: a dead boss stood/],
  ['a room\'s boss cleared away reads a full bar (LV-43b)', 'src/shell/widgets/boss-bar.js', 'return gone ? { hp: 0,', 'return false ? { hp: 0,', /^LV-43b: a room boss killed/],
  ['the boss bar looks for him in the pose alone (LV-43b)', 'src/shell/widgets/boss-bar.js', '...(tl?.units?.() || []), ', '', /^LV-43b: the boss bar/],
  ['an end sets the clock back under the fall (LV-64)', 'src/session/character-session.js', ' else if (this._viewed) this.liveLink.over();', '', /^LV-64: with the fall/],
  ['the next hunt keeps the last one\'s live clock (LV-64)', 'src/session/live-link.js', 'off() { this._stop(); this._tl.setDelay(SESSION_CONFIG.huntPlaybackDelayMs); }', 'off() { this._stop(); }', /^LV-64: the next hunt/],
  ['a weapon with nothing to fire is not marked (LV-63)', 'src/shell/widgets/vitals-hub.js', "  cls(sock, 'is-marked', !shot && !!carriedNow(cs));", '', /^LV-63/],
  ['the per-minute figure printed as /s (LV-3)', 'src/shell/widgets/vitals-hub.js', 'regen(hero.hpPerS)', 'regen(hero.hpPerS * 60)', /^LV-3/],
  ['HP regen at the resting rate (LV-3)', 'src/session/hunt-sections.js', '* VITALS.inFightRegenPermillePerS *', '* 60 *', /^LV-3/],
  /* r09: the hub reads heroVitalsOf, the one reader it shares with the Character tab and the party panel's own row. */
  ["the hub reads the last commit's HP (LV-15, live v0.2.22)", 'src/session/character-sections.js', 'const live = liveHpOf(cs, hero.unit, hero.hpMax),', 'const live = null,', /^LV-15/],
  ['a new hunt reads no mana before its first settle (LV-15c, Fingerguns 10-25)', 'src/session/character-sections.js', '?? hero.mana ?? hero.manaMax, manaMax', '?? hero.mana, manaMax', /^LV-15c/],
  /* r09: the panel's own row reads heroVitalsOf; the commit's HP is the roster row's m.hp. */
  ["the party panel reads the last commit's HP (LV-15, live v0.2.22)", 'src/shell/widgets/party-panel.js', 'level: v.level, hp: v.hp, hpMax: v.hpMax', 'level: v.level, hp: m.hp, hpMax: m.hpMax', /^LV-15/],
  ["the party panel reads a party-mate's last-commit HP (LV-15b)", 'src/shell/widgets/party-panel.js', 'const live = m.hunting ? liveHpOf(cs, m.unit, m.hpMax) : null;', 'const live = null;', /^LV-15b/],
  ['a pose places a corpse it never held (LV-0, timeline.js T12)', 'src/hunt-view/timeline.js', '      if (!a && p.alive === false) continue;   // T12\n', '', /^LV-0/],
  ["the snapshot's dead stand on a switch back (LV-31, scene.js S9)", 'src/hunt-view/scene.js',
    '    for (const u of ids) if (!dead.has(u) && serverDead(u)) dead.set(', '    for (const u of ids) if (false) dead.set(', /^LV-31/],
  ["the snapshot's alive is not read (LV-31)", 'src/session/hunt-sections.js', 'alive: u.alive !== false });', 'alive: true });', /^LV-31/],
  ['the snapshot reader keeps 64 units (LV-30, Andy #65)', 'src/session/hunt-sections.js', 'list(pose.units, (x) => x, POSE_UNITS_MAX)', 'list(pose.units, (x) => x, 64)', /^LV-30/],
  ["the bar keeps the hunt's first max HP (LV-21, Brannoc 10-22)", 'src/hunt-view/timeline.js', '    const max = base[2] || r.maxHp;', '    const max = r.bases[0][2] || r.maxHp;', /^LV-21/],
  ['a fresh start draws no spell its world holds (LV-36)', 'src/session/live-link.js', '          this._tl.ingest({ events: this.engine.openCasts() }, this._now());\n', '', /^LV-36: viewed again/],
  ['a restart drops the spells it skipped (LV-36)', 'src/session/live-link.js', '    if (res.spells && res.spells.length) this._tl.ingest({ events: res.spells }, client);\n', '', /^LV-36/],
  ["a catch-up forgets its start world's casts (LV-36)", 'src/hunt-view/live-engine.js', '    const open = new Map(castsOf(st.world, st.next).map((ev) => [ev.u, ev]));', '    const open = new Map();', /^LV-36/],
  ['a catch-up keeps no cast it skipped the start of (LV-36)', 'src/hunt-view/live-engine.js', "          if (ev.type === 'spell') open.set(ev.u, ev);\n", '', /^LV-36: tab back/],
  ['a commit naming a moved peer key asks for nothing (LV-37)', 'src/session/live-link.js',
    '      else if (this.engine.peersStale(body.hunt_check)) { this.stats.refreshes++; this.want = true; }', '      else if (false) { this.stats.refreshes++; this.want = true; }', /^LV-37: a commit naming/],
  ["the browser never judges a commit's peer keys (LV-37)", 'src/hunt-view/live-engine.js',
    'Object.hasOwn(st.peers, k) && st.peers[k] !== v);', 'false);', /^LV-37: a commit naming/],
  ['a start point keys a peer by its setup alone (LV-46)', 'src/hunt-view/live-engine.js',
    '[String(m.key), frozenKey(m.frozen)]', '[String(m.key), JSON.stringify(m.frozen.hero)]', /^LV-46: a friend who gained a Level/],
];

async function mutate() {
  let escaped = 0;
  /* `--only <text>`: just the mutants whose name holds <text> (a lane proves its own rule without the whole sweep) */
  const at = process.argv.indexOf('--only');
  /* In two parts, each a job of its own: whole, it took 62 to over 90 minutes of a machine and held up all that waited behind it (52992301153). */
  const shard = mutantShard('tests/hunt-scene-live.mjs', MUTANTS);
  if (shard.harness) { console.log('  ' + shard.harness); process.exit(2); }
  if (shard.line) console.log(shard.line);
  /* A gated push proves only the mutants its diff touches (tools/lib/mutant-scope.mjs); the nightly proves them all. */
  const MINE = scopedMutants('tests/hunt-scene-live.mjs', shard.list, { tag: shard.tag });
  if (!MINE.length) process.exit(0);
  const list = at > 0 ? MINE.filter(([name]) => name.includes(String(process.argv[at + 1] || ''))) : MINE;
  /* TEN A PROCESS (tests/_mutant-batch.mjs): each planted copy of src is a module graph that never unloads, ~30 MB here, and one
     process holding all 63 ran out of Node 20's heap 611 s in (next 46158422801). A throw or a missing anchor is HARNESS, never a catch. */
  /* `more`: further [from, to] edits in the same file, planted with the first (a rule two doors hold). */
  const answers = await judgeMutants(list, async ([name, file, from, to, , more]) => {
    const base = mkdtempSync(join(tmpdir(), 'hr-hsl-'));
    try {
      cpSync(join(PLAY, 'src'), join(base, 'src'), { recursive: true });
      cpSync(join(ROOT, 'assets', 'world'), join(base, 'assets', 'world'), { recursive: true });
      const p = join(base, file);
      let src = readFileSync(p, 'utf8');
      for (const [a, b] of [[from, to]].concat(more || [])) {
        if (src.split(a).length !== 2) return { harness: `anchor for "${name}" not found once` };
        src = src.replace(a, b);
      }
      writeFileSync(p, src);
      try { return { fails: await nodeRules(await load(base)) }; } catch (e) { return { harness: 'the rules threw: ' + e.message }; }
    } finally { rmSync(base, { recursive: true, force: true }); }
  }, { per: 10 });
  let harness = 0;
  list.forEach(([name, , , , arm], i) => {
    const a = answers[i];
    const why = a && typeof a === 'object' ? a.harness : String(a);
    if (!a || typeof a !== 'object' || !Array.isArray(a.fails)) { console.log(`  HARNESS ${name} (${String(why).slice(0, 200)})`); harness++; return; }
    const hit = a.fails.some((f) => arm.test(f));
    console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${name}${hit ? '' : ' (' + a.fails.join(' | ').slice(0, 200) + ')'}`);
    if (!hit) escaped++;
  });
  console.log(harness ? `hunt-scene-live --mutate${shard.tag}: ${harness} HARNESS (not catches), ${escaped} ESCAPED` : escaped ? `hunt-scene-live --mutate${shard.tag}: ${escaped} mutant(s) ESCAPED` : `hunt-scene-live --mutate${shard.tag}: ${list.length}/${list.length} caught`);
  process.exit(harness ? 2 : escaped ? 1 : 0);
}



async function main() {
  if (process.argv.includes('--mutate')) return mutate();
  const M = await load(PLAY);
  const fails = await nodeRules(M);
  if (!process.argv.includes('--node')) fails.push(...await pageRules());
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? `hunt-scene-live: ${fails.length} rule(s) RED` : 'hunt-scene-live: Enter draws the hero standing at the entrance, nothing runs on the spot, the live engine plays the hunt (party included), regen in real units, the page holds its frame budget');
  process.exit(fails.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
