// ════════════════════════════════════════════════════════════════════════
// src/session/live-link.js — ONE CHARACTER'S LIVE HUNT VIEW, WIRED TO ITS SESSION.
//
// Option B (Tyler 2026-10-19). The CharacterSession owns one LiveLink: it runs
// the instance engine in the browser (src/hunt-view/live-engine.js) from the
// server's start point, feeds the character's playback timeline a hair behind
// real time, and reads every server answer for what the live view needs:
//   hunt_live   a start point: seed the engine, or (when the prediction is off the
//               server's world) re-seed it and ease the drawing onto the truth
//   hunt_check  a commit: confirm the prediction (and take the next seeds), or
//               ask at once for a fresh start point (its world differs, or a peer
//               now fights with numbers the prediction does not run: peersStale)
// Prediction only: nothing here is spent, credited or shown as owned.
//
// A SWING NOT REACHED YET IS NOT A DIFFERENCE. The server settles to its own now and the clock the prediction runs
// on is measured from answers that took time to arrive (timeline.js T3), so a commit can name a swing the prediction
// reaches a moment later. It runs on with the commit's seeds and the verdict waits for that swing (_held): restarted
// for it instead, a page whose first answers landed late re-seeded at every commit, with nothing different.
//
// A real difference names itself: the start point that corrects it holds the server's world of a swing the prediction
// still has too (live-diff.js), and takeDiff() hands that to telemetry and the bug report.
//
// A HUNT THIS BUILD CANNOT PREDICT (live-engine.js failed(): a monster or ground a
// newer server knows, a swing that threw; Sentry JAVASCRIPT-4C) is not asked again
// until the hunt ends (off): the view plays the server's own windows a poll behind,
// as it does before a start point lands, and the site is asked whether it serves a
// newer build (`stale`: src/app/new-version.js raises the reload banner if so).
//
// A SERVER THAT FIGHTS OTHERWISE is such a hunt too. The engine's deploy goes out before the page, and until this page reloads its engine
// loses to the server's at almost every save: each correction dragged the whole party across the map (Tyler 2026-12-29, v0.3.57's page on
// v0.3.58's server: 1,332 of 1,482 saves off). After OFF_SAVES corrections in the last OF_SAVES saves, the prediction stops.
//
// THE ENGINE LOADS WHEN A HUNT IS VIEWED (lane/boot-path-diet, 2026-11-27). The prediction is the whole instance engine
// (src/core/combat-sim.js and what only a hunt runs: Signature rules, reactions, the reward, trait and personal-loot rolls),
// which a hero in town never runs; on the boot path every sign-in paid for it (tools/build-site.mjs SITE-10,
// tests/module-preload.mjs MP-7). It is fetched the first time a viewed hero's hunt is open (join, from). Until it lands
// `engine` is IDLE and predicts nothing, so the view plays the server's own windows exactly as it does before a start point
// lands; a start point that came meanwhile is kept and seeds the engine when it arrives. `engine` keeps its identity (the
// session's `live`, src/shell/hud-predict.js and the scene hold it): the engine's methods are copied onto it.
// ════════════════════════════════════════════════════════════════════════

import { ITEMS } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { SESSION_CONFIG } from './config.js';
import { lateImport } from '../utils/late-import.js';

/* Not a literal import(): play.html's preload list (tests/module-preload.mjs MP-5) names every literal one, and every page would
   fetch the engine. At this module's own stamp, so the engine's imports are the page's own instances (src/shell/windows/talents.js). */
const ENGINE_URL = new URL('../hunt-view/live-engine.js', import.meta.url).href + new URL(import.meta.url).search;
/* After a fetch that failed, the next viewed answer tries again at most this often (ms): a lost file never becomes a request a poll. */
const ENGINE_RETRY_MS = 30000;
/* Types only (no load): the engine and its stand-in share live-engine.js's LiveEngine, so the loaded engine is checked against it. */
/** @import { LiveEngine, createLiveEngine, worldDiff } from '../hunt-view/live-engine.js' */
/** @type {null | ((o: {items: object, monsters: object}) => LiveEngine)} */
let createEngine = null;
/** What a diverged start point differs in (live-diff.js, loaded with the engine): only a running prediction asks. @type {null | typeof worldDiff} */
let diffOf = null;
let engineLoad = null;
let engineFailedAt = -Infinity;

/**
 * Fetch the prediction's engine: once, and again after a failure at most every ENGINE_RETRY_MS. Resolves true once it is here.
 * A LiveLink made after it resolved holds the engine from its first answer (the tests await it before they make one).
 * @returns {Promise<boolean>}
 */
export function loadLiveEngine() {
  if (createEngine) return Promise.resolve(true);
  if (!engineLoad && Date.now() - engineFailedAt >= ENGINE_RETRY_MS) {
    engineLoad = lateImport(ENGINE_URL).then((/** @type {{ createLiveEngine: typeof createLiveEngine, worldDiff: typeof worldDiff }} */ m) => {
      createEngine = m.createLiveEngine; diffOf = m.worldDiff; return true;
    },
      () => { engineLoad = null; engineFailedAt = Date.now(); return false; });
  }
  return engineLoad || Promise.resolve(false);
}

/* The engine before it has loaded (LiveEngine): no prediction runs, none ended, none failed, nothing seeded, nothing to judge or
   run. The link calls only running/ended/stalled/failed/seededUntil/catchingUp/behindMs/stop before it is armed; the rest answer
   inertly. The engine's other methods are left out: their readers ask `typeof engine.x === 'function'` first. */
/** @type {Readonly<LiveEngine>} */
const IDLE = Object.freeze({
  running: () => false, ended: () => false, stalled: () => false, failed: () => null, end: () => null, bossFell: () => null, seededUntil: () => null,
  seed: () => false, stop() {}, catchingUp: () => false, behindMs: () => 0,
  openCasts: () => [], sameSetup: () => false, peersStale: () => false, friendsMoved: () => false, reconcile: () => 'unknown', check: () => 'unknown',
  worldAt: () => null, selfUnit: () => null, catchUpSlice: () => null, advance: () => 0, reseed: () => null,
});

/* How far past the screen a boss's empty room is looked at for the hunt's end (_noteBossEnd): the prediction's own lead, and the party's next blow. */
const BOSS_END_MS = 2500;
/* How many of the last OF_SAVES saves the server's world may differ at before the prediction is given up. One build on both sides differs at
   almost none (45 real parties, 1,710 saves: none; live, about one an hour); another build's engine agrees at one in ten. */
const OFF_SAVES = 3, OF_SAVES = 6;

export class LiveLink {
  /**
   * @param {{timeline: object, now: () => number, emit: (why: string) => void, stale?: () => void, clock?: () => number, asked?: () => void}} o
   *   `clock`: the main-thread clock a catch-up slice is measured on (performance.now; `now` may be a test's display clock)
   *   `asked`: `want` rose between answers (a held verdict went against the prediction): arm the next ask now
   */
  constructor(o) {
    /** The prediction's engine: IDLE until it has loaded (_arm), then the engine itself, the same object throughout. */
    /** @type {LiveEngine} */
    this.engine = Object.assign({}, IDLE);
    this._armed = false;
    this._fetching = false;
    /** The start point that came before the engine did (_take): it seeds the engine when it lands. */
    this._pending = null;
    if (createEngine) this._arm();
    this._tl = o.timeline;
    this._now = o.now;
    this._emit = o.emit;
    this._stale = typeof o.stale === 'function' ? o.stale : null;
    this._asked = typeof o.asked === 'function' ? o.asked : null;
    /* A commit's { world_swing, world_hash } the prediction has not reached yet: judged when it does. */
    this._held = null;
    /* What differed at the last correction (worldDiff, with its swing), until takeDiff() or the next one. */
    this.lastDiff = null;
    this._diffOut = false;
    this._clock = typeof o.clock === 'function' ? o.clock : () => (globalThis.performance ? globalThis.performance.now() : Date.now());
    /** A catch-up run in slices (advance): the instants of its first slice, landed whole when its last runs. */
    this._catching = null;
    /** Why this hunt cannot be predicted here (_fail), or null: the view plays the server's windows until off(). */
    this.failure = null;
    /** Ask the server for a start point at once (CharacterSession's poll reads it). */
    this.want = false;
    this._tries = 0;
    this._short = 0;
    this._reseeded = null;
    this._joining = false;
    /* The end the prediction played that the server has not settled past (its boundary, ms), the last one asked for, and one it denied. */
    /** @type {number | null} */
    this._end = null;
    this._endAsked = null;
    this._endN = 0;   // the answers short of it: each one backs the next ask off, a start point's too
    this._denied = false;
    /* A boss's kill on screen that no save holds yet (its instant, ms), the last one noted, the answers short of it, and whether one was the
       floor's (_noteBoss). */
    /** @type {number | null} */
    this._boss = null;
    /** @type {number | null} */
    this._bossNoted = null;
    this._bossN = 0;
    this._bossLook = false;
    /* the boss whose hunt's end was looked for (_noteBossEnd) */
    this._bossOver = null;
    /* Was this character's last engine ask answered by a commit (afterCommit)? */
    this._commit = false;
    /** @type {boolean[]} The last saves judged, true where the prediction was off; `_from`: the swing it last restarted from; `_off`: this correction is counted. */
    this._saves = []; this._from = -1; this._off = false;
    /* The hero units the server's poses listed while a prediction was held (_lost). */
    this._posed = new Set();
    /** What the live view did (tools: the world stage's data-live): each commit's verdict, every restart. */
    this.stats = { match: 0, diverged: 0, unknown: 0, reseeds: 0, catchUps: 0, starves: 0, failures: 0, refreshes: 0 };
    this._wasStalled = false;
    /** The server's settle watermark (ms) its last commit or start point stated: display only (?debug=live's settle lag). */
    this.settledToMs = null;
  }

  /* THE ENGINE ON NEED: a viewed hero's hunt is open (join, from). */
  _need() {
    if (this._armed || this._fetching) return;
    this._fetching = true;
    loadLiveEngine().then((ok) => { this._fetching = false; if (ok) this._arm(); });
  }

  /* The engine is here: its methods onto `engine`, and the start point that came first, if the hunt is still viewed (off clears it). */
  _arm() {
    if (this._armed) return;
    Object.assign(this.engine, createEngine({ items: ITEMS, monsters: MONSTERS }));
    this._armed = true;
    const p = this._pending;
    this._pending = null;
    if (p) this.from({ hunt_live: p });
  }

  running() { return this.engine.running(); }
  /** The prediction ran to the instance's end (every member left) and waits for the server to close the hunt. */
  ended() { return this.engine.ended(); }

  /**
   * VIEWED AGAIN MID-HUNT (a hero switch, AccountSession.view; Andy #65 "freezing/catchup sprinting and jumping when
   * toggling between characters"). The screen plays a hair behind real time AT ONCE, so it shows the server's latest
   * snapshot (the pose every pushed frame walked the units onto while unviewed) instead of a playback a poll behind,
   * and the start point, when it lands, eases forward from there (catchUp, timeline.js T8). Played a poll behind until
   * then, the units stood where they were 19 s ago for the whole wait and then leapt across the map the moment the
   * delay fell to the live one. Until the start point lands the view JOINS: a server window is the past and is not
   * played over the snapshot (character-session.js _play), so the one ease is the start point's. `pose` is the
   * snapshot (the hunt section's): a unit it no longer lists is gone at the server, and played a hair behind it
   * nothing of it is still to come, so it is forgotten (timeline.js T11) rather than held unnamed (an older frame's
   * pose placed it with no kind: "[hunt-scene] no sprite for unit N (null)" on the way back, Andy #65).
   */
  join(pose) {
    if (this.failure !== null || this.engine.running() || this.engine.stalled()) return;
    this._need();
    const live = SESSION_CONFIG.liveDelayMs;
    this._joining = true;
    this._tl.setDelay(live);
    /* No ask of its own: the switch's ONE settle (CharacterSession.setViewed hello) brings the start point, or an
       answer without one sets `want` (_take) and the next ask comes liveAskMs after it (session-core VIEW-3). */
    this.hold(pose);
  }
  /** Waiting for the start point of a view switched to mid-hunt (join): the screen holds the snapshot. */
  joining() { return this._joining === true && !this.engine.running() && !this.engine.stalled(); }
  /** JOINING, each newer snapshot (`pose`, an answer's hunt section) forgets what the server no longer lists (join). */
  hold(pose) {
    if (!this.joining() || !pose || typeof pose !== 'object' || !Array.isArray(pose.units)) return;
    const listed = new Set(pose.units.map((p) => p && p.u));
    const now = this._now();
    for (const u of this._tl.units()) if (!listed.has(u)) this._tl.forget(u, now);
  }

  /** The hunt on screen ended: the prediction stops and the clock stays where it plays, because the fall is still on screen (fall-hold.js):
      set back to the server's pace here, the picture jumped 19 s into the past. The next hunt's off() resets it. */
  over() { this._stop(); }
  /** No hunt to show: back to the server-paced view. */
  off() { this._stop(); this._tl.setDelay(SESSION_CONFIG.huntPlaybackDelayMs); }
  _stop() {
    if (this.engine.running() || this.engine.stalled() || this._joining) this.engine.stop();
    this.want = false; this._tries = 0; this._joining = false; this.failure = null; this._catching = null; this._held = null;
    this._pending = null; this._posed.clear(); this._commit = false;
    this._end = this._endAsked = null; this._denied = false; this._saves = []; this._from = -1; this._off = false;
    this._boss = this._bossNoted = this._bossOver = null;
  }

  /* A HERO THAT LEFT (QA pass 10: a member gone home fought on in the prediction for up to a poll): the server's pose listed it and no longer
     does, and a pushed frame carries no check that would say so. Asked once a unit: the start point without it comes at once (askDelayMs). */
  _lost(pose) {
    const units = pose && Array.isArray(pose.units) ? pose.units.filter((p) => p && p.side === 'hero').map((p) => p.u) : [];
    const g = /** @type {any} */ (this.engine), run = units.length && (g.running() || g.stalled()) && typeof g.heroUnits === 'function' ? g.heroUnits() : [];
    const gone = run.filter((x) => this._posed.has(x.unit) && !units.includes(x.unit));
    for (const x of gone) this._posed.delete(x.unit);
    for (const u of run.length ? units : []) this._posed.add(u);
    return gone.length > 0;
  }

  /*
   * THE PREDICTION CANNOT RUN THIS HUNT (engine.failed()): back to the server-paced view, as off() leaves it, for the
   * rest of the hunt (no start point is asked: it would name the same thing), said once, and the site asked whether it
   * serves a newer build. Answers whether it failed now.
   */
  _fail() {
    const why = this._apart() ? 'the server fights otherwise: off at ' + OFF_SAVES + ' of ' + OF_SAVES + ' saves' : this.engine.failed();
    if (why === null || this.failure !== null) return false;
    this.failure = why;
    this.stats.failures++;
    this.engine.stop();
    this._tl.setDelay(SESSION_CONFIG.huntPlaybackDelayMs);
    this.want = false; this._tries = 0; this._joining = false; this._catching = null;
    console.error('[live] the live view stopped (' + why + '): the hunt plays from the server');
    if (this._stale) { try { this._stale(); } catch (e) { /* the check reports itself */ } }
    return true;
  }

  /**
   * One server answer while a hunt is open. `asked`: it answers this character's own engine ask (character-session.js hello).
   * ONLY AN ASK'S ANSWER COUNTS AGAINST THE NEXT ONE (_tries, _short). A pushed frame or a plain read never carries a start point or
   * seeds, so counted they backed the ask off to a whole poll (every mate's settle pushes a frame) and it was put off again at the next
   * frame: a page reloaded while a mate's leave was pending asked three times in 8 s, then not for 41 (QA pass 11).
   * A COMMIT RESTARTS THE BACK-OFF: the server's floor (15 s) hands the next ask its start point. Counted against it, a view backed off to
   * the ordinary poll (16 s) asked just past the floor every time, so every ask settled and none was ever answered one (a hero switched to
   * while a leave was pending stood for 80 s and on).
   */
  from(body, asked) {
    this._need();
    this.hold(body.hunt && body.hunt.pose);   // joining: the answer's snapshot forgets what the server no longer lists
    const before = this.engine.seededUntil();
    if (asked === true && this._end !== null) this.want = false;   // the end's own want: this answer says what it still wants
    this._take(body);
    if (this._fail()) return;
    if (asked === true) this._commit = !!body.hunt_check && body.accrued === true;
    if (asked === true && this.want) this._tries = body.hunt_check ? 1 : this._tries + 1;   // a commit just landed: the very next ask finds the floor (hunt-settle.js askOf)
    if (this._lost(body.hunt && body.hunt.pose)) { this.want = true; this._tries = 0; }
    this._settledEnd(asked === true);
    this._settledBoss(asked === true, body);
    /* An answer that left the look-ahead short makes the next early ask wait twice as long (refillDelayMs). */
    const after = this.engine.seededUntil();
    const now = this._tl.serverNowAt(this._now());
    if (after !== null && (before === null || after > before)) this._short = 0;
    else if (asked === true && after !== null && now !== null && after - now < SESSION_CONFIG.liveRefillMs) this._short++;
  }

  _take(body) {
    const st = body.hunt_check ? body.hunt_check.settled_to_ms : body.hunt_live && body.hunt_live.instance ? body.hunt_live.instance.settled_to_ms : null;
    if (Number.isSafeInteger(st) && st > 0) this.settledToMs = st;
    if (this.failure !== null) return;
    if (!body.hunt_live && !body.hunt_check && this.engine.running()) return;
    const ms = Number.isSafeInteger(body.hunt_server_now_ms) ? body.hunt_server_now_ms
      : typeof body.now === 'string' ? Math.floor(Date.parse(body.now)) : NaN;
    if ((body.hunt_live || body.hunt_check) && Number.isSafeInteger(ms)) this._tl.ingest({ serverNowMs: ms }, this._now());
    const now = this._tl.serverNowAt(this._now());
    if (body.hunt_live) {
      this.want = false; this._tries = 0;
      /* the engine still on its way: the newest start point waits for it (_arm) */
      if (!this._armed) { this._pending = body.hunt_live; return; }
      /* Not started, or out of seeds: (re)start from the server's world. A start point from an older
         commit leaves the prediction behind the clock, and advance() eases it on (catchUp). */
      if (!this.engine.running() && !this.engine.ended()) {
        if (this.engine.seed(body.hunt_live)) {
          this._tl.setDelay(SESSION_CONFIG.liveDelayMs); this._tries = 0; this._joining = false;
          /* a monster's spell already winding up in the start point (a reload mid-windup) is drawn from the server's world */
          this._tl.ingest({ events: this.engine.openCasts() }, this._now());
          /* NOBODY DEAD IS LEFT STANDING: the server went on while nothing was predicted here (out of seeds, joining). A start point an older commit
             saved is caught up on by advance(), whose landing names who is alive; a FRESH one (a mate just saved) had nothing to catch up on, so each
             monster killed meanwhile stood at full health for the rest of the hunt while the next pack walked (Tyler 12-18). It lands here. */
          if (now !== null && this.engine.behindMs(now) <= this._tl.delayMs()) this._restart((at, ahead) => this.engine.catchUpSlice(at, ahead, () => true));
          this._emit('live');
        }
        return;
      }
      /* A start point the prediction agrees with hands it the next seeds. A character whose own poll
         never lands the settle (another client of the party settled first: its answers are start
         points, never commits) lived on its first 16 swings, froze, then jumped (live v0.2.20). */
      /* A SETUP CHANGED MID-HUNT (r10, Andy): a start point whose heroes fight with other settings or
         another bar is restarted from even when its world agrees: the server settles from that world with
         the new setup, and the prediction kept the old one on screen until a later commit diverged. */
      const i = body.hunt_live.instance;
      /* THE END THIS PREDICTION STOPPED AT IS NONE (_settledEnd): it starts again from here, whatever this agrees with. */
      if (this._denied) { this._reseed(body.hunt_live, now); return; }
      /* An ENDED prediction (the hunt's end foreseen: a death, a leave) is judged the same way: a start
         point it agrees with leaves it standing, one past or off it restarts it, eased. */
      const same = this.engine.sameSetup(body.hunt_live);
      const v = same ? this._judge({ world_swing: i.world_swing, world_hash: i.world_hash, seeds: body.hunt_live.seeds }) : null;
      if (v === 'match' || v === 'ahead') return;
      /* Off the server's world: restart from it, eased (never fed: the swings it runs to catch up are already in the past). */
      if (v === 'diverged') this._noteDiff(i);
      if (this._off && this.engine.friendsMoved(body.hunt_live)) this._saves.pop();   // a friend's new Level is no other engine (_saved)
      if (this._apart()) return;   // given up: from()'s _fail
      this._reseed(body.hunt_live, now);
    } else if (body.hunt_check && (this.engine.running() || this.engine.ended())) {
      const v = this._judge(body.hunt_check);
      if (v !== 'match' && v !== 'ahead') this.want = true;
      /* A PEER THAT FIGHTS OTHERWISE NOW (live-engine.js peersStale: a Level or a skill it gained, which the browser never
         foresees): the world agrees, the numbers ahead do not. Ask for the start point that carries them (sameSetup restarts). */
      else if (this.engine.peersStale(body.hunt_check)) { this.stats.refreshes++; this.want = true; }
    } else if (!this.engine.running() && !this.engine.ended()) {
      /* No start point in this answer (not due yet, a settle, or a plain read): ask again, backing
         off to the ordinary poll (askDelayMs). Never give up while the hunt is open: a view that
         stopped asking stayed on the server-paced playback a whole poll behind (v0.2.20 start delay). */
      this.want = true;
    }
  }

  _reseed(live, now) {
    this._denied = false;
    if (now === null) return;
    this.stats.reseeds++; this._held = null; this._from = live.instance.world_swing; this._off = false;
    this._restart((at, ahead) => this.engine.reseed(live, at, ahead));
  }

  _judge(hc) {
    const v = this.engine.reconcile(hc);
    if (v === 'ahead') this._held = { world_swing: hc.world_swing, world_hash: hc.world_hash };
    else if (Object.hasOwn(this.stats, v)) this.stats[v]++;
    this._saved(v, hc.world_swing);
    return v;
  }

  /* A save the prediction ran to by itself: agreed, or off, counted at the commit. One a friend's new Level explains (never foreseen: frozen) is taken back off (_take). */
  _saved(v, swing) {
    if (this._off || swing <= this._from || (v !== 'match' && v !== 'diverged')) return;
    this._off = v === 'diverged'; this._from = swing;
    this._saves = this._saves.concat(this._off).slice(-OF_SAVES);
  }
  _apart() { return this._saves.filter(Boolean).length >= OFF_SAVES; }

  /* The frame loop's look at a verdict held for a swing not reached then (_judge). */
  _judgeHeld() {
    if (this._held === null) return;
    const v = this.engine.check(this._held);
    if (v === 'ahead') return;
    this._saved(v, this._held.world_swing);
    this._held = null;
    if (Object.hasOwn(this.stats, v)) this.stats[v]++;
    if (v !== 'match') { this.want = true; if (this._asked) this._asked(); }
  }

  /* A start point the prediction differs from: name what differs while it still holds that swing (live-diff.js). */
  _noteDiff(i) {
    const mine = this.engine.worldAt(i.world_swing);
    const diff = mine && diffOf && typeof i.world === 'string' ? diffOf(mine, i.world, this.engine.selfUnit()) : null;
    if (diff) { this.lastDiff = Object.assign({ swing: i.world_swing, hunt: i.hunt }, diff); this._diffOut = true; }
  }

  /** What differed at the last correction, once (telemetry); `lastDiff` keeps it for a bug report. Null when none is new. */
  takeDiff() { const d = this._diffOut ? this.lastDiff : null; this._diffOut = false; return d; }

  /**
   * Does the next poll only CONFIRM the prediction (lane/c-settle-flush; src/session/hunt-ask.js)? While it runs on its seeds and
   * wants no start point, the server need not save at every poll: it answers the check and saves at the flush. A view joining, a
   * prediction off the server's world, one that failed, or a start point wanted: the ask saves now (the floor then answers the
   * start point from the saved world).
   */
  confirming() {
    if (this._end !== null) return 'end';
    const on = this.failure === null && !this.want && !this._joining && this.engine.running();
    return on && this._boss !== null && this._bossLook ? 'end' : on;
  }

  /** Is the ask due now the second half of one a commit just answered (ask-pacer.js)? The floor holds its start point. */
  afterCommit() { return this.want && this._commit; }

  /** A setup intent the server took mid-hunt: ask for a start point at once (it carries the new setup). */
  ask() { if (this.engine.running() || this.engine.stalled()) { this.want = true; this._tries = 0; } }

  /**
   * An ask that brought no answer at all (none sent, refused, lost): the next one waits twice as long (askDelayMs). A view that joins or ran
   * dry wants its start point whether or not an answer told it so: left to the ordinary poll it stood for up to 16 s more.
   */
  missed() {
    if (this.joining() || this._dry()) this.want = true;
    if (this._boss !== null) this._bossN++;
    if (this.want) this._tries++; else if (this.engine.running()) this._short++;
  }

  /* Out of seeds: the prediction stands and only a start point moves it (an ENDED one waits for the server's end). */
  _dry() { return this.engine.stalled() && !this.engine.ended(); }

  /**
   * THE LOOK-AHEAD KEPT FULL: how soon to ask (ms) so the next combat seeds arrive before the
   * prediction runs out (engine.seededUntil, less liveRefillMs), or null when the ordinary poll comes
   * first. Waiting for the ordinary poll, a prediction whose answers brought no seeds (another client
   * of the party settled first, a refused settle: about half the answers on live v0.2.21) ran dry,
   * stood for seconds, then caught up. Each answer that leaves it short doubles the wait (liveAskMs up).
   */
  refillDelayMs() {
    const end = this.engine.seededUntil();
    const now = this._tl.serverNowAt(this._now());
    if (end === null || now === null) return null;
    const due = end - now - SESSION_CONFIG.liveRefillMs;
    if (due >= SESSION_CONFIG.huntPollMs) return null;
    return Math.min(SESSION_CONFIG.huntPollMs, Math.max(SESSION_CONFIG.liveAskMs * 2 ** Math.min(6, this._short), due));
  }

  /**
   * How soon to ask for a start point (ms), or null for the ordinary poll: liveAskMs doubling per
   * answer that brought none, up to the ordinary poll, and never before the hunt's first boundary
   * (`huntFromMs`, the session's hunt_from: until it the floor answers not_due with no start point).
   * A boss's kill no save holds yet (_noteBoss) is asked about the same way, on its own count.
   */
  askDelayMs(huntFromMs) {
    if (!this.want && this._boss === null) return null;
    const tries = Math.min(this.want ? this._tries : Infinity, this._boss !== null ? this._bossN : Infinity);
    const back = SESSION_CONFIG.liveAskMs * 2 ** Math.max(0, tries - 1);
    const now = this._tl.serverNowAt(this._now());
    const until = Number.isFinite(huntFromMs) && now !== null ? huntFromMs - now + SESSION_CONFIG.liveAskMs : 0;
    return Math.min(SESSION_CONFIG.huntPollMs, Math.max(back, until));
  }

  /*
   * RESTART THE DRAWING FROM A FAST-FORWARDED PREDICTION (timeline.js T8). `run(at, ahead)` runs the
   * engine to the instant on screen plus the ease and answers its state there (live-engine.js
   * fastForward). Every unit eases from where it is drawn onto where it stands when the ease ends and
   * walks on from there with its own steps (no unit stands waiting for the next boundary); a death
   * inside the skipped span plays now, its victim at 0 HP, so no monster is left standing.
   */
  _restart(run) {
    const c = this._instants();
    if (!c) return;
    this._catching = null;   // a restart from a start point replaces a catch-up still running in slices
    const res = run(c.at, c.ease);
    if (res) this._land(c, res);
  }

  /* The instants a restart runs to and lands at: the client clock, the server instant on screen, the ease. */
  _instants() {
    const client = this._now();
    const server = this._tl.serverNowAt(client);
    if (server === null) return null;
    return { client, at: Math.floor(server - this._tl.delayMs()), ease: SESSION_CONFIG.liveEaseMs };
  }

  /* The drawing restarted from `res` (the engine's fastForward answer) at the instants `c` (_instants). */
  _land(c, res) {
    const { client, at, ease } = c;
    const ends = new Map();
    this._tl.rebase(at, res.positions, ease, ends);
    for (const ev of res.kills) {
      const when = Math.max(at + 1, ev.atMs);
      this._tl.ingest({ units: res.fallen[ev.t] ? { [ev.t]: res.fallen[ev.t] } : undefined, fromMs: when,
        events: [ev.atMs > at ? ev : Object.assign({}, ev, { atMs: when })] }, client);
    }
    this._tl.ingest({ units: res.units, fromMs: res.fromMs, events: res.events,
      track: res.track.filter((s) => !(ends.get(s.u) >= s.atMs)) }, client);
    /* a spell still winding up at the instant is marked though its start was skipped (live-engine.js forward: spells) */
    if (res.spells && res.spells.length) this._tl.ingest({ events: res.spells }, client);
    this._reseeded = res.alive;
    this._emit('reseed');
  }

  /** A catch-up still running in slices (advance): the frame loop keeps its last frame on screen until it lands. */
  catchingUp() { return this._catching !== null; }

  /** The frame loop's step: run the engine to the server's clock now. */
  advance(clientNow) {
    if (!this.engine.running()) { this._catching = null; return 0; }
    const now = this._tl.serverNowAt(clientNow);
    if (now === null) return 0;
    const n = this._advance(clientNow, now);
    this._noteDry();
    this._noteEnd(now);
    this._noteBoss(now); this._noteBossEnd(now);
    return n;
  }

  _advance(clientNow, now) {
    /* Behind the screen (a background tab's paused frame loop, a start point from the last commit, a
       restart after the look-ahead ran dry): a swing whose start is already on screen is not fed (its
       first steps would be drawn at once, a jump); it is run unplayed and the drawing eases on.
       IN SLICES: a tab back from the background ran up to 64 swings as ONE task of 213-259 ms (the page froze
       as it came back); each frame now runs at most liveCatchUpSliceMs of them while the picture holds, and the
       restart lands whole with its first slice's instants: the same swings, answer and restart, a few frames on. */
    if (this._catching && !this.engine.catchingUp()) this._catching = null;   // replaced meanwhile (a start point's restart)
    if (!this._catching && this.engine.behindMs(now) > this._tl.delayMs()) {
      this._catching = this._instants();
      if (this._catching) this.stats.catchUps++;
    }
    if (this._catching) {
      const c = this._catching, t0 = this._clock();
      const res = this.engine.catchUpSlice(c.at, c.ease, () => this._clock() - t0 < SESSION_CONFIG.liveCatchUpSliceMs);
      if (res === undefined) return 0;
      this._catching = null;
      if (!this._fail() && res) { this._land(c, res); this._judgeHeld(); }
      return 0;
    }
    const n = this.engine.advance(now, (b) => this._tl.ingest(b, clientNow));
    if (this._fail()) return n;
    if (n > 0) this._judgeHeld();
    return n;
  }

  /* OUT OF SEEDS (a swing just starved, played or caught up): the start point is asked now, not at the next poll. */
  _noteDry() {
    const dry = this.engine.stalled();
    if (dry && !this._wasStalled) { this.stats.starves++; if (this._dry()) { this.want = true; this._asked?.(); } }
    this._wasStalled = dry;
  }

  /*
   * A HUNT'S END ON SCREEN (engine.end: this hero's or a mate's) IS ASKED THEN, not at the next poll (QA pass 12: a boss room's end stood 2.8 to
   * 13.8 s). The server decides: the ask says `end` (hunt-ask.js) and its floor looks for one (hunt-settle.js askOf), backing off as any start
   * point's ask does (`want`) until the server has settled past it. Asked once an end.
   */
  _noteEnd(now) {
    const e = this.failure === null ? this.engine.end() : null;
    if (!e || e.at === this._endAsked || now < e.shown) return;
    this._end = this._endAsked = e.at;
    this.want = true; this._tries = this._endN = 0;
    this._asked?.();
  }

  /* An answer while the hunt is open and an end is on screen: settled short of it, asked again. Settled past it the end was a mate's, or it is
     none (a purse the loot filled): a prediction that stopped there starts again from the next start point, whatever that agrees with. */
  _settledEnd(asked) {
    if (this._end === null) return;
    if (!(this.settledToMs >= this._end)) { this.want = true; if (asked) this._tries = ++this._endN; return; }
    this._end = null;
    if (this.engine.ended()) this._denied = this.want = true;
  }

  /*
   * A BOSS'S DEATH ON SCREEN IS SAVED THEN (Tyler 2026-12-23: his loot came with the next save, a minute on). The poll is asked early, still as a
   * confirm: past the floor the server finds the kill due (hunt-settle.js savesNow) and saves it, mostly from the run it already holds. Inside the
   * floor (a start point, or a save that landed just before him) the next ask says `end`, which looks for it there. Asked until the server has
   * settled past the kill: saved, or checked and never there. Once a kill; nothing is shown before the answer.
   */
  _noteBoss(now) {
    const at = this.failure === null ? this.engine.bossFell() : null;
    if (at === null || at === this._bossNoted || now < at) return;
    this._bossNoted = at;
    if (this.settledToMs > at) return;
    this._boss = at; this._bossN = 0; this._bossLook = false;
    this._asked?.();
  }

  /* HIS HUNT ENDS WITH THE LAST OF HIS ROOM: a rat that outlived him fell after his save, and nothing asked again until the next poll (15 s of an empty
     Cellar before his card, filmed 2026-12-26). The room clear on screen is asked about like any end. Once a boss. */
  _noteBossEnd(now) {
    if (this._bossNoted === null || this._bossOver === this._bossNoted || this._end !== null || this._boss !== null || this.failure !== null) return;
    if (typeof this.engine.endsOnBoss !== 'function' || !this.engine.endsOnBoss()) return;
    this._bossOver = this._bossNoted;
    this._end = now + BOSS_END_MS; this.want = true; this._tries = this._endN = 0;
    this._asked?.();
  }

  _settledBoss(asked, body) {
    if (this._boss === null) return;
    if (this.settledToMs > this._boss) {
      this._boss = null;
      /* ...and where his death ends the hunt, the end stands at the party's next blow: looked for at once, or the World stood still until the next poll */
      if (this._end === null && typeof this.engine.endsOnBoss === 'function' && this.engine.endsOnBoss()) { this._end = this.settledToMs + 1; this.want = true; this._tries = this._endN = 0; }
      return;
    }
    if (!asked) return;
    this._bossN++;
    this._bossLook = this._bossLook || !!body.hunt_live || body.accrued === true;
  }

  /** Units the last reseed found alive (the scene revives a corpse the prediction made), once. */
  takeReseeded() { const r = this._reseeded; this._reseeded = null; return r; }
}
