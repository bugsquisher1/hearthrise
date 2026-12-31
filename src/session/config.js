// ════════════════════════════════════════════════════════════════════════
// src/session/config.js — THE SESSION KNOBS, IN ONE PLACE.
//
// Values only; no behaviour. Every limit the account/character sessions apply
// is read from here, so a change of rule (premium per extra character, a
// per-IP cap) is a value change, never a code hunt.
// ════════════════════════════════════════════════════════════════════════

export const SESSION_CONFIG = Object.freeze({
  /** The hosts the game is served from. hr-accrue's CORS allowlist (cors.js
      ALLOWED_ORIGINS) must be exactly these (tests/cors-preflight.mjs C3). */
  playerHosts: Object.freeze(['hearthrise.net', 'www.hearthrise.net', 'bugsquisher1.github.io']),
  /** Characters one login may play at the same time (WEEK_PLAN 2026-10-17: up to 4). The SERVER enforces it, per
      account and per network (2027-01-19-play-cap.sql, through the generated `max_concurrent` row); here it only
      bounds the tab's connections. */
  maxConcurrentCharacters: 4,
  /** The server's slot-id SHAPE bound: hr_load / hr-accrue clamp `slot` to 0..5 (request.js MAX_SLOT, the player_state
      CHECK). Not the hero count: an account holds four heroes (Tyler 2026-11-07), and that cap is the server's
      `account.hero_slots_max`, read from hr_hero_slots. A hero already in slot 4 (bought before the cap fell) stays listed. */
  maxSlot: 5,
  /** Where the sign-in token lives: 'device' (survives a closed tab) or 'tab' (one login per tab). */
  authStore: 'device',
  /** The storage key the auth client keeps its session under. */
  authKey: 'hr-auth',
  /** The tab's own session id (sessionStorage), so two tabs are two sessions. */
  tabKey: 'hr-tab-id',
  /** The heroes this tab has open and the one it shows (sessionStorage, and localStorage for a new tab: critic 2026-12-21 P2-11), so a load
      reopens them instead of the characters screen (designer 10-30 #8). Display state, never authority: the roster decides what exists. */
  openKey: 'hr-open',
  /** Pre-reset keys that may still hold a token on this device; sign-out removes them too. */
  retiredAuthKeys: Object.freeze(['hearthrise:supabaseSession']),
  /** A residue write waits this long for more changes before it is sent (one put per burst). */
  residueDebounceMs: 1500,
  /** Reconnect delay bounds for a character's push channel. */
  reconnectMinMs: 1000,
  reconnectMaxMs: 60000,
  /** A delta frame that cannot be made whole (a join, a lost frame) asks the server for a whole one (hr_frame_rebase,
      1076-frame-delta.sql) at most this often: the deltas still in flight when it asked find no copy either. */
  frameRebaseMs: 5000,
  /** While a hunt is open, the character asks the engine to bring it up to date this often (hr-accrue
      {slot}: the hunter's settle, with its track and events). Just over the engine's player-door floor
      (hunt-settle.js HUNT_SETTLE_MIN_MS, 15 s) so each ask pays a window; the world tick only flushes a
      session owed 90 s or more, so without this an attended hunt shows nothing for a minute and a half. */
  huntPollMs: 16000,
  /** The roster's own answer for a hero (hr_boot) is its first read while it is this fresh (account-session.js _open): a reload
      opens at once on what it just read, a character list left standing reads again. */
  rosterReadFreshMs: 10000,
  /** How long a start read (a reload) or a return's read (a page shown again) waits for the heroes' push topics to join before it
      leaves (account-session.js _prejoin, _back; 1183-boot-one-read.sql): a topic joined first loses no frame to the read, so its join
      asks nothing. A topic slower than this is not waited for: its hero joins after the read as any join does (a rebase, a hello). */
  joinWaitMs: 2500,
  /** A hero in town whose settle answers "nothing to pay" at the version it holds whole is not read a second time when the
      server gave that whole copy under this long before the ask left (character-session.js _helloOnce): the join right after
      a reload's roster read, which cost every hero two hr_load (hunt-path baseline 2026-11-10). Kept short on purpose: a
      party invite moves no version, so one sent inside this window shows at the hero's next read, and an older copy
      is always read again (tests/session-core.mjs ASK-3, JOIN-READ). */
  wholeFreshMs: 3000,
  /** A page hidden this long stops asking (AccountSession.setPageHidden; old-laptop player 10-31: 64 calls and 1.45 MB in
      2 minutes hidden, for hunts the server runs anyway), and asks ONE catch-up per character when it is shown again. A
      glance at another tab, under this, changes nothing. Under the look-ahead (liveRefillMs + its seeds) on purpose. */
  awayAfterMs: 15000,
  /** The engine reads (hr-accrue {slot}) ONE character sends a minute, sustained (src/session/ask-pacer.js).
      hr_rate_gate's `accrue` budget, 30 a minute, is the ACCOUNT's: maxConcurrentCharacters x this stays
      under it (4 x 6 = 24); the hunt re-read every huntPollMs is 3.75 of it. */
  engineAsksPerMin: 6,
  /** ...and the most that may go at once from a rested budget: the live view's start-point asks (liveAskMs
      doubling up to huntPollMs, six) with a leave and its close. */
  engineAskBurst: 8,
  /* (An UNVIEWED hunting character has no re-read of its own: its push channel's whole frames are its feed, and viewing it
     asks the engine at once. The 60 s hr_load it used to make was ~30% of the database's load: 11-19 server audit row 5.) */
  /** How long a party nudge waits before its one re-read, so a Start's several nudges read once (account-session.js _nudged). */
  nudgeMs: 400,
  /** Push lines that come back within this long of each other are one read (src/session/together.js). */
  togetherMs: 150,
  /** The longest pushed changes wait for a read that is out before they are shown without it (join-read.js thawFrames). */
  heldMs: 2500,
  /** How long a version another tab was told waits before this tab checks it is still behind and reads (tab-bus.js): the push frame
      that tells both tabs the same news lands well inside it, so two tabs on a hunt never double its reads. */
  tabNewsMs: 3000,
  /** A re-read after a refusal (or a re-read that did not land) goes at once, then at most one per this window,
      doubling for each that follows close on the last up to resyncMaxMs (src/session/read-gate.js): N refused
      presses cost one bounded read each window, never N. */
  resyncMinMs: 2000,
  resyncMaxMs: 16000,
  /** While the Work window or the bag is open and the hero gathers or works a bench in town, the viewed
      character asks the engine to bring it up to date this often (src/session/town-poll.js), so the bag,
      the skill XP and the run's progress move as it goes. Just over the engine's town floor
      (accrual.js TOWN_SETTLE_MIN_MS, 15 s) so each ask pays a window. */
  townPollMs: 16000,
  /** How far behind the server the hunt scene plays (src/hunt-view/timeline.js delayMs). A window's
      track and events arrive once per settle (every huntPollMs, the player door's floor), and they
      describe the PAST huntPollMs; played 600 ms behind, a whole window landed in the past at once and
      the scene jumped to its end and froze until the next one (the v0.2.7 "slideshow"). Behind by one
      poll plus slack, every step and blow of every window plays at its own instant. The snapshot's
      numbers (HP, loot, the bar) stay live; only the moving picture is buffered. */
  huntPlaybackDelayMs: 19000,
  /** THE LIVE VIEW (option B): the viewed hunt runs in the browser and plays this far behind the
      engine (a frame or so of slack for a swing simulated at its boundary). */
  liveDelayMs: 150,
  /** A reconcile eases each unit onto the server's world over at least this long (timeline.js T8). */
  liveEaseMs: 250,
  /** A CATCH-UP (a tab back from the background) runs at most this much main-thread time a frame, in whole swings
      (src/session/live-link.js advance): half a 60 fps frame, so the page answers while the hunt catches up. */
  liveCatchUpSliceMs: 8,
  /** Without a live start point, ask this soon (the floor answers with hunt_live, writing nothing),
      doubling per answer that brought none, up to huntPollMs, and never before the hunt's first
      boundary (src/session/live-link.js askDelayMs). */
  liveAskMs: 300,
  /** A PENDING LEAVE closes at the server's leave_at: the hunter's settle is asked this long after it
      (clock slack), not up to a huntPollMs later; the settle closes it then (hunt-settle.js: a pending
      leave that has come due is never held back by the floor). */
  leaveSlackMs: 400,
  /** ...and, if that settle did not close it yet, asked again this often until leaveLateMs past leave_at
      (then the ordinary poll goes on asking, and the hunt bar says it is still being processed). */
  leaveRetryMs: 2000,
  leaveLateMs: 16000,
  /** THE LOOK-AHEAD KEPT FULL: ask for the next combat seeds this long before the prediction would run
      out of them (src/session/live-link.js refillDelayMs): four swings, room for an answer that brings
      none and one retry. */
  liveRefillMs: 8000,
});
