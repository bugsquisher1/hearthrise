// ════════════════════════════════════════════════════════════════════════
// src/session/residue.js — THE RESIDUE ALLOWLIST (CLAUDE.md §6).
//
// The residue is the client-only display state a character keeps on the
// server (`client_state`, written by hr_put_client_states, every open hero's in one
// put a burst: src/session/residue-put.js). It is an ALLOWLIST:
// a field not named here is never read from an envelope and never sent. Each
// field gates and spends nothing; anything a player would miss after a reload
// that the game acts on is a server column, not residue.
//
// Each field carries its own sanitizer (shape and size only), applied on the
// way IN (envelope) and on the way OUT (put), so a malformed or oversized value
// can never reach a renderer or the server.
// ════════════════════════════════════════════════════════════════════════
import { LANGUAGE_PICK } from '../data/lang.js';
import { PANEL_ALPHA, CHAT_ALPHA } from '../data/panel-alpha.js';
import { TOWN_ZOOM } from '../data/world/view-zoom.js';
import { FX_ALPHA_ROW } from '../data/fx-alpha.js';
import { SOUND_VOLUME } from '../data/sound-switches.js';
import { KEY_PICK } from '../data/key-picks.js';
import { ALERT_PICKS, CHAT_SIZE, CONFIRM_OVER, FLASH, FX_BITS, FX_PARTY, MARK_COLOR, MOTION, SFX_FIGHT, SFX_LOOT, SFX_UI, TEXT_FROM, TEXT_SIZE } from '../data/play-switches.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const HUD_LAYOUT = Object.freeze({ classes: 4, widgets: 48, offset: 4096 });   // headroom over the spec's 2 x 8

/** The World shell's widget show/hide, opacity, place (anchor and offsets) and fold per size class (src/shell/hud.js). */
function sanitizeHudLayout(v) {
  const out = {};
  if (!isObj(v)) return out;
  let classes = 0;
  for (const cls of Object.keys(v)) {
    const rows = v[cls];
    if (!/^[a-z]{1,16}$/.test(cls) || !isObj(rows)) continue;
    const kept = {};
    let n = 0;
    for (const id of Object.keys(rows)) {
      const r = rows[id];
      if (!/^[a-z0-9_-]{1,32}$/.test(id) || !isObj(r)) continue;
      const e = {};
      if (typeof r.anchor === 'string' && /^[tmb][lcr]$/.test(r.anchor)) e.anchor = r.anchor;
      for (const k of ['dx', 'dy']) if (Number.isFinite(r[k])) e[k] = Math.max(-HUD_LAYOUT.offset, Math.min(HUD_LAYOUT.offset, Math.round(r[k])));
      if (Number.isFinite(r.opacity)) e.opacity = Math.max(0.4, Math.min(1, r.opacity));
      if (typeof r.visible === 'boolean') e.visible = r.visible;
      if (typeof r.folded === 'boolean') e.folded = r.folded;
      if (!Object.keys(e).length) continue;
      kept[id] = e;
      if (++n >= HUD_LAYOUT.widgets) break;
    }
    out[cls] = kept;
    if (++classes >= HUD_LAYOUT.classes) break;
  }
  return out;
}

const ID = /^[a-z][a-z0-9_]{0,31}$/;

/** The floating-number toggles (src/data/combat-text.js FLOAT_TYPES): {type: {regular, boss}}. */
function sanitizeCombatText(v) {
  const out = {};
  if (!isObj(v)) return out;
  let n = 0;
  for (const id of Object.keys(v)) {
    const r = v[id];
    if (!ID.test(id) || !isObj(r)) continue;
    const e = {};
    for (const k of ['regular', 'boss']) if (typeof r[k] === 'boolean') e[k] = r[k];
    if (Object.keys(e).length) out[id] = e;
    if (++n >= 32) break;
  }
  return out;
}

/** The combat log's filters (LOG_TYPES ids switched off) and its hero / party scope. */
function sanitizeCombatLog(v) {
  const out = {};
  if (!isObj(v)) return out;
  if (Array.isArray(v.off)) out.off = v.off.filter((id) => typeof id === 'string' && ID.test(id)).slice(0, 32);
  if (v.scope === 'hero' || v.scope === 'party') out.scope = v.scope;
  return out;
}

import { sanitizeSummaries } from './hunt-summaries.js';
import { DEPOT_BASE_STACKS, STORAGE_CHESTS } from '../data/homestead-tiers.js';

const ITEM_ID = /^[a-z0-9_]{1,64}$/;
/* A { id: whole number } map's rows whose id fits `id`, each at least `min`. */
const countsOf = (v, id, min) => Object.entries(isObj(v) ? v : {}).filter(([k, n]) => id.test(k) && Number.isSafeInteger(n) && n >= min);
export const BAG_SEEN_MAX = 512;
/* The storage's marks hold one row per stack the fullest depot can hold (every chest built), so a full
   depot never loses a mark to the cap (src/shell/storage-model.js would re-add it on every paint). */
export const STORE_SEEN_MAX = STORAGE_CHESTS.reduce((n, c) => n + c.stacks, DEPOT_BASE_STACKS);

/** "Seen" marks: item -> [the count last seen, the order it was first seen in], at most `max`. */
function sanitizeSeen(v, max) {
  const out = {};
  if (!isObj(v)) return out;
  const rows = [];
  for (const id of Object.keys(v)) {
    const r = v[id];
    if (!ITEM_ID.test(id) || !Array.isArray(r) || r.length !== 2) continue;
    const [n, at] = r;
    if (!Number.isSafeInteger(n) || n < 0 || !Number.isSafeInteger(at) || at < 0) continue;
    rows.push([id, n, at]);
  }
  /* Over the cap, the marks seen longest ago go first. */
  rows.sort((a, b) => b[2] - a[2]);
  for (const [id, n, at] of rows.slice(0, max)) out[id] = [n, at];
  return out;
}
/** Boss ids, each once. */
const sanitizeBosses = (v) => (Array.isArray(v) ? [...new Set(v.filter((id) => typeof id === 'string' && ITEM_ID.test(id)))].slice(0, 64) : []);
const sanitizeBagSeen = (v) => sanitizeSeen(v, BAG_SEEN_MAX);
const sanitizeStoreSeen = (v) => sanitizeSeen(v, STORE_SEEN_MAX);

/* When a view was picked (shared-view.js: the newest of the account's heroes shows). */
const stampView = (v, out) => { if (Number.isSafeInteger(v.at) && v.at >= 0) out.at = v.at; return out; };

/** The creatures a player has bookmarked in the Book, in the order they were marked. */
const BOOK_MARKS_MAX = 5;
function sanitizeBookMarks(v) {
  if (!isObj(v)) return {};
  const ids = Array.isArray(v.ids) ? [...new Set(v.ids.filter((id) => typeof id === 'string' && ID.test(id)))].slice(0, BOOK_MARKS_MAX) : [];
  return stampView(v, { ids });
}

/** The bag's remembered view: the category row and the sort (src/shell/bag-model.js ids). */
function sanitizeBagView(v) {
  const out = {};
  if (!isObj(v)) return out;
  if (typeof v.cat === 'string' && ID.test(v.cat)) out.cat = v.cat;
  if (typeof v.sort === 'string' && ID.test(v.sort)) out.sort = v.sort;
  if (v.advanced === true) out.advanced = true;
  return stampView(v, out);
}

/** The Storage window's remembered view: the category row and the sort (the same bag-model.js ids), `press: 'all'` when a plain press moves a whole stack,
    and the chest that stands open, or every chest in one grid (`combined`). */
/* the food and drinks whose "used by no hero" line the player closed, the newest kept */
export const UNUSED_MAX = 24;
function sanitizeStoreView(v) {
  const out = sanitizeBagView(v);
  delete out.advanced;
  if (isObj(v) && v.press === 'all') out.press = 'all';
  if (isObj(v) && typeof v.chest === 'string' && ID.test(v.chest)) out.chest = v.chest;
  if (isObj(v) && v.combined === true) out.combined = true;
  const unused = isObj(v) && Array.isArray(v.unused) ? [...new Set(v.unused.filter((x) => typeof x === 'string' && ID.test(x)))].slice(-UNUSED_MAX) : [];
  if (unused.length) out.unused = unused;
  return out;
}

/** The market window's remembered view: the category, the sort, where a purchase goes, which stack it sells from. */
function sanitizeMarketView(v) {
  const out = {};
  if (!isObj(v)) return out;
  if (typeof v.cat === 'string' && ID.test(v.cat)) out.cat = v.cat;
  if (typeof v.sort === 'string' && ID.test(v.sort)) out.sort = v.sort;
  if (v.deliver === 'storage' || v.deliver === 'bag') out.deliver = v.deliver;
  if (v.source === 'storage' || v.source === 'bag') out.source = v.source;
  return stampView(v, out);
}

/** How many of each job kind this player has seen finish, up to JOBS_DONE_CAP (the Work window's "Why do this?" folds at the cap,
    src/shell/windows/work-why.js), and the last finished job counted, so a reload never counts it twice. Display state only. */
export const JOBS_DONE_CAP = 3;
const JOB_KEY = /^[a-z][a-z0-9_]{0,40}$/;
function sanitizeJobsDone(v) {
  const out = { last: null, n: {} };
  if (!v || typeof v !== 'object') return out;
  if (typeof v.last === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(v.last)) out.last = v.last;
  const n = v.n && typeof v.n === 'object' ? v.n : {};
  for (const k of Object.keys(n).slice(0, 64)) if (JOB_KEY.test(k) && Number.isSafeInteger(n[k]) && n[k] > 0) out.n[k] = Math.min(JOBS_DONE_CAP, n[k]);
  return out;
}

/** The server time of the last market sale this player was told about (src/shell/market-watch.js). */
const sanitizeMarketSeen = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
/** The server times of the sales told as they happened since then, oldest first: the next read of the History does not say them again. */
export const MARKET_TOLD_MAX = 64;
const sanitizeMarketTold = (v) => [...new Set((Array.isArray(v) ? v : []).filter((at) => Number.isSafeInteger(at) && at > 0))].sort((a, b) => a - b).slice(-MARKET_TOLD_MAX);

export const ALERTS_SEEN_MAX = 64;
const ALERT_ID = /^[a-z]{1,8}:[A-Za-z0-9_:.-]{1,120}$/;

/** An alert id as the saved list keeps it (src/shell/alerts.js fire, every line's one id): the body's characters outside ALERT_ID's set read
    '_' and it is cut to its length, so an id built from a server string is kept, never dropped by sanitizeAlerts (QA pass 9: a seat's end
    id carried the server's timestamp, "+00:00", so its close was never saved and every reload raised it again). A storable id comes back as
    it is; one with no kind prefix cannot be kept and comes back as it is. Pure. */
export function alertSeenId(id) {
  if (typeof id !== 'string' || ALERT_ID.test(id)) return id;
  const at = id.indexOf(':');
  return at < 1 ? id : id.slice(0, at + 1) + id.slice(at + 1).replace(/[^A-Za-z0-9_:.-]/g, '_').slice(0, 120);
}

/** The alerts' display state: the kinds switched off, and the event ids already shown (newest last). */
function sanitizeAlerts(v) {
  const out = {};
  if (!isObj(v)) return out;
  if (Array.isArray(v.off)) out.off = v.off.filter((id) => typeof id === 'string' && ID.test(id)).slice(0, 16);
  if (Array.isArray(v.seen)) out.seen = v.seen.filter((id) => typeof id === 'string' && ALERT_ID.test(id)).slice(-ALERTS_SEEN_MAX);
  return out;
}

/* The away recap's last-seen stamp (src/shell/away-recap.js): copies of server numbers this browser last
   showed during a hunt, kept only to say what changed by the next visit. Display state: nothing reads it to
   gate or spend; a forged stamp can only make that one line wrong for its own player. */
const AWAY_FINDS = 48, AWAY_JOBS = 8, AWAY_JOB = /^[a-z][a-z0-9_]{1,63}\|\d{1,9}\|[a-f0-9-]{0,36}$/, AWAY_TRADE = /^[a-z_]{1,32}\|\d{1,4}$/;
function sanitizeAwaySeen(v) {
  if (!isObj(v) || typeof v.s !== 'string' || !/^[A-Za-z0-9_:.-]{1,64}$/.test(v.s) || !Number.isSafeInteger(v.at) || v.at < 0) return {};
  const out = /** @type {Record<string, any>} */ ({ s: v.s, at: v.at });
  /* lv / sl: the Level and the skill level the server said with xp / sx (away-recap.js, away-work.js); sp: the store gold the
     hunt had spent with its coins `gold` (the analyzer's `waste`), so the return says the gold the purse kept; n / sg: the Remains the
     hunt had burned and the gold its "Sell the rest" had paid (1250-flame-sell-rest.sql) */
  for (const k of ['xp', 'lv', 'gold', 'sp', 'kills', 'sx', 'sl', 'n', 'sg']) if (Number.isSafeInteger(v[k]) && v[k] >= 0) out[k] = v[k];
  /* h: the stamped hunt's ground, k: the skill sx / sl are of (a training session's, or the yard its hunt goes on to) */
  for (const k of ['h', 'k']) if (typeof v[k] === 'string' && ITEM_ID.test(v[k])) out[k] = v[k];
  /* j / tl: the running job and the ones lined up behind it, and their trades' Levels (away-work.js workStampOf) */
  for (const [k, re] of /** @type {[string, RegExp][]} */ ([['j', AWAY_JOB], ['tl', AWAY_TRADE]])) if (Array.isArray(v[k]) && v[k].length <= AWAY_JOBS && v[k].length && v[k].every((x) => typeof x === 'string' && re.test(x))) out[k] = v[k];
  /* o: the card told from this stamp is still up (away-recap.js pinAway): the stamp stays until it is closed */
  if (v.o === 1) out.o = 1;
  /* b: the gear and Rares the hunt had found, in one key order (the server's jsonb keeps its own); more than AWAY_FINDS is no baseline at all */
  const b = countsOf(v.b, ITEM_ID, 1);
  return isObj(v.b) && b.length <= AWAY_FINDS ? { ...out, b: Object.fromEntries(b.sort()) } : out;
}

/* THE HUNT'S START (src/hunt-view/summary-recorder.js stampStart): the session, and the Level and skill levels the server stated while
   it had paid nothing yet, for the end card's "Level 9 → 10" (summary-model.js levelLine). Display state; bounded to the skills a hero has. */
const HUNT_START_SKILLS = 32, HUNT_START_SIDES = 4;
function sanitizeHuntStart(v) {
  if (!isObj(v) || typeof v.s !== 'string' || !/^[A-Za-z0-9_:.-]{1,64}$/.test(v.s) || !Number.isSafeInteger(v.lv) || v.lv < 1) return {};
  const sk = Object.fromEntries(countsOf(v.sk, /^[a-z_]{1,32}$/, 1).slice(0, HUNT_START_SKILLS));
  /* fx: the server's standing per side as the hunt began (the `factions` section's), for the card's standing line (summary-model.js standingLine) */
  const fx = countsOf(v.fx, /^[a-z0-9_]{1,32}$/, 0).slice(0, HUNT_START_SIDES);
  return fx.length ? { s: v.s, lv: v.lv, sk, fx: Object.fromEntries(fx) } : { s: v.s, lv: v.lv, sk };
}

/* A resizable window's size (src/shell/window-sizes.js): window id -> [width, height] in CSS px. The window
   manager clamps it to the screen again on every read; this bounds only the shape and the count. */
const WIN_SIZE = Object.freeze({ windows: 16, min: 120, max: 4096 });
function sanitizeWinSize(v) {
  const out = {};
  if (!isObj(v)) return out;
  let n = 0;
  for (const id of Object.keys(v)) {
    const r = v[id];
    if (!/^[a-z][a-z0-9_-]{0,31}$/.test(id) || !Array.isArray(r) || r.length !== 2 || !r.every((x) => Number.isFinite(x))) continue;
    out[id] = r.map((x) => Math.max(WIN_SIZE.min, Math.min(WIN_SIZE.max, Math.round(x))));
    if (++n >= WIN_SIZE.windows) break;
  }
  return out;
}

/* Where the player put a home window (src/shell/window-sizes.js placeStore): { at, to: window id -> [x, y] } in CSS px, one for every hero, the
   newest counts. The window manager holds it on screen on every read; this bounds only the shape and the count. */
function sanitizeWinPlace(v) {
  if (!isObj(v) || !isObj(v.to) || !Number.isSafeInteger(v.at) || v.at < 0) return undefined;
  const ok = Object.entries(v.to).filter(([id, p]) => /^[a-z][a-z0-9_-]{0,31}$/.test(id) && Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n)));
  return { at: v.at, to: Object.fromEntries(ok.slice(0, WIN_SIZE.windows).map(([id, p]) => [id, p.map((n) => Math.max(0, Math.min(WIN_SIZE.max, Math.round(n))))])) };
}

/* The coach line's fold (src/shell/launcher-coach.js coachFoldOf): folded or not, and the card id the player last had in
   front of them (a goal id joins its parts, so it may run long). What the coach has TAUGHT is the account's, not this hero's
   (src/session/account-coach.js, 1039-account-coach.sql); and `back`, the hunt session the player last came back to after an absence, with `backAt`, the stamp it was told from (src/shell/away-recap.js);
   and `hid`, the cards the player pressed Got it on that a server fact finishes (Tyler 2026-11-11: tips are never mandatory): the
   card stays hidden, the chain's own progress stays the server's (ids, oldest first, bounded; a goal id joins its parts); and `quiet`, the
   card that Got it would have raised at once, held back for that visit (`quietIn`) until the chain moves on its own.
   Display state like the death popup's seen mark: a read only finishes a card that teaches; it gates and spends nothing. */
export const COACH_HID_MAX = 64;
function sanitizeCoach(v) {
  const out = {};
  if (!isObj(v)) return out;
  if (v.min === true) out.min = true;
  if (typeof v.seen === 'string' && /^[a-z0-9_]{1,256}$/.test(v.seen)) out.seen = v.seen;
  if (Array.isArray(v.hid)) {
    const hid = Array.from(new Set(v.hid.filter((id) => typeof id === 'string' && /^[a-z0-9_]{1,256}$/.test(id)))).slice(-COACH_HID_MAX);
    if (hid.length) out.hid = hid;
  }
  /* the visit those hides hold for (src/shell/launcher-coach.js visitOf: the hunt's session and in or back in town); a hide outlives no visit */
  if (out.hid && typeof v.hidIn === 'string' && /^[A-Za-z0-9_:.-]{1,64}$/.test(v.hidIn)) out.hidIn = v.hidIn;
  /* the card a Got it brought up, kept quiet for that visit until the chain moves on its own (launcher-coach.js markCoachQuiet; QA pass 16 A) */
  if (typeof v.quiet === 'string' && /^[a-z0-9_]{1,256}$/.test(v.quiet) && typeof v.quietIn === 'string' && /^[A-Za-z0-9_:.-]{1,64}$/.test(v.quietIn)) {
    out.quiet = v.quiet; out.quietIn = v.quietIn;
  }
  /* the lesson this trip to town has had up (src/shell/coach-trips.js), and the visit it was up in */
  if (typeof v.lesson === 'string' && /^[a-z]{1,16}$/.test(v.lesson) && typeof v.lessonIn === 'string' && /^[A-Za-z0-9_:.-]{1,64}$/.test(v.lessonIn)) { out.lesson = v.lesson; out.lessonIn = v.lessonIn; }
  if (typeof v.back === 'string' && /^[A-Za-z0-9_:.-]{1,64}$/.test(v.back)) out.back = v.back;
  /* the last-seen stamp that return's line was told from (away-recap.js awayMinMsOf) */
  if (out.back && Number.isSafeInteger(v.backAt) && v.backAt >= 0) out.backAt = v.backAt;
  return out;
}

/* The town zoom the viewer picked (src/world/town-zoom.js): one of TOWN_ZOOM.steps and when it was picked (the newest any open hero holds is the pick), else no pick at all. */
function sanitizeTownZoom(v) {
  return isObj(v) && TOWN_ZOOM.steps.includes(v.z) && Number.isSafeInteger(v.at) && v.at >= 0 ? { z: v.z, at: v.at } : undefined;
}

/* The HUD's secondary rows (src/shell/hud-folds.js): "panel.part" -> open, only what the player pressed; the rest keep their default. */
const HUD_FOLDS_MAX = 24;
function sanitizeHudFolds(v) {
  const out = {};
  if (!isObj(v)) return out;
  let n = 0;
  for (const k of Object.keys(v)) {
    if (!/^[a-z]{1,8}\.[a-zA-Z]{1,16}$/.test(k) || typeof v[k] !== 'boolean') continue;
    out[k] = v[k];
    if (++n >= HUD_FOLDS_MAX) break;
  }
  return out;
}

/* A player switch (src/session/player-switch.js: the session recording, idle animations): { on, at }, the player's pick and when
   (the newest any open hero holds is the pick), else no pick at all (the switch's default). A display preference; nothing gates on it. */
/* The viewer's Town or Home pick (src/app/world-pane.js): { v, at }; a hunt's scene is the server's, never this. */
function sanitizeScene(v) {
  return isObj(v) && (v.v === 'home' || v.v === 'town') && Number.isSafeInteger(v.at) && v.at >= 0 ? { v: v.v, at: v.at } : undefined;
}

function sanitizeSwitch(v) {
  return isObj(v) && typeof v.on === 'boolean' && Number.isSafeInteger(v.at) && v.at >= 0 ? { on: v.on, at: v.at } : undefined;
}

/* A word switch's pick (the language, src/data/lang.js LANGUAGE_PICK; src/data/play-switches.js): { v, at }, one of its values and when it was
   picked, else none. */
const wordPick = (sw) => (v) => (isObj(v) && sw.values.includes(v.v) && Number.isSafeInteger(v.at) && v.at >= 0 ? { v: v.v, at: v.at } : undefined);

/* A value switch's pick (src/session/player-switch.js switchValue: the effect opacities, src/data/fx-alpha.js): { v, at }, a whole
   percent inside the row's range and on its step, and when it was picked (the newest any open hero holds is the pick), else none. */
const valuePick = (sw) => (v) => (isObj(v) && Number.isSafeInteger(v.v) && v.v >= sw.min && v.v <= sw.max && (v.v - sw.min) % sw.step === 0
  && Number.isSafeInteger(v.at) && v.at >= 0 ? { v: v.v, at: v.at } : undefined);

/* The whispers read (src/social/whispers.js): other player -> the instant (ms) of the newest of their lines read; the newest marks kept. */
const WHISPER_READ_MAX = 64;
const USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function sanitizeWhisperRead(v) {
  const rows = isObj(v) ? Object.entries(v).filter(([id, at]) => USER_ID.test(id) && Number.isSafeInteger(at) && at > 0) : [];
  rows.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return Object.fromEntries(rows.slice(0, WHISPER_READ_MAX));
}

/* The Tasks list's mark: the instant (ms) of the newest payment it has shown. */
const sanitizeTasksSeen = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : undefined);

/** Which drops a fallen creature shows (src/hunt-view/ground-loot.js), the default first. */
export const GROUND_LOOT = Object.freeze(['all', 'value', 'rare', 'none']);
const sanitizeGroundLoot = (v) => (GROUND_LOOT.includes(v) ? v : undefined);

/** field -> sanitizer. The keys ARE the allowlist. */
const SANITIZERS = Object.freeze({
  hudLayout: sanitizeHudLayout,     // display preference: the HUD layout (show, fade, place, fold); gates and spends nothing
  hudFolds: sanitizeHudFolds,       // display preference: which secondary HUD rows stand open (src/shell/hud-folds.js); gates and spends nothing
  combatText: sanitizeCombatText,   // display preference: which floating numbers show; gates and spends nothing
  groundLoot: sanitizeGroundLoot,   // display preference: which drops show as a creature falls; gates and spends nothing
  combatLog: sanitizeCombatLog,     // display preference: the combat log's filters; gates and spends nothing
  bagSeen: sanitizeBagSeen,         // display state: which bag stacks carry the "new" mark; gates and spends nothing
  bagView: sanitizeBagView,         // display preference: the Inventory's category, sort and Advanced view; gates and spends nothing
  bookMarks: sanitizeBookMarks,     // display preference: the creatures bookmarked in the Book, one list for every hero (src/shell/windows/book-iron/book.js); gates and spends nothing
  storeView: sanitizeStoreView,     // display preference: the Storage window's category, sort and what a press moves; gates and spends nothing
  storeSeen: sanitizeStoreSeen,     // display state: when each storage stack was last added to, for the Newest sort; gates and spends nothing
  alerts: sanitizeAlerts,           // display state: which alert kinds show and which events were shown; gates and spends nothing
  huntSummaries: sanitizeSummaries, // display state: the last few hunts' summary cards (src/hunt-view/summary-model.js); gates and spends nothing
  awaySeen: sanitizeAwaySeen,       // display state: the away recap's last-seen stamp (src/shell/away-recap.js); gates and spends nothing
  huntStart: sanitizeHuntStart,     // display state: the server's Level and skill levels as the hunt began, for the end card (src/hunt-view/summary-recorder.js); gates and spends nothing
  winSize: sanitizeWinSize,         // display preference: a resizable window's size (src/shell/window-sizes.js); gates and spends nothing
  winPlace: sanitizeWinPlace,       // display preference: where the player put Chat, one for every hero (src/shell/window-sizes.js); gates and spends nothing
  windowAlpha: valuePick(PANEL_ALPHA), // display preference: the window opacity, a percent, one for every hero (src/shell/panel-alpha.js); gates and spends nothing
  coach: sanitizeCoach,             // display state: the coach line folded to its title, this visit's hides, the return mark (src/shell/launcher-coach.js); gates and spends nothing
  marketView: sanitizeMarketView,   // display preference: the market window's category, sort, delivery and source; the server still decides each press
  jobsDone: sanitizeJobsDone,       // display state: how many of each job kind finished, so the Work window folds its help (src/shell/windows/work-why.js); gates and spends nothing
  marketSeen: sanitizeMarketSeen,   // display state: the newest market sale already told (src/shell/market-watch.js); gates and spends nothing
  marketTold: sanitizeMarketTold,   // display state: the sales told as they happened since that one (src/shell/market-watch.js); gates and spends nothing
  townZoom: sanitizeTownZoom,       // display preference: the viewer's town zoom, one for every hero (src/world/town-zoom.js); gates and spends nothing
  shareReplay: sanitizeSwitch,      // display preference: whether the screen may be recorded, one for every hero (src/session/replay-pref.js); gates and spends nothing
  language: wordPick(LANGUAGE_PICK), // display preference: the language the screen is read in, one for every hero (src/session/language-pick.js); gates and spends nothing
  idleMotion: sanitizeSwitch,       // display preference: whether standing units breathe, one for every hero (src/world/idle-motion.js); gates and spends nothing
  monsterNames: sanitizeSwitch,     // display preference: whether every living monster in a hunt shows its name, one for every hero (src/data/world/monster-names.js); gates and spends nothing
  stackWindows: sanitizeSwitch,     // display preference: windows stay open side by side instead of one at a time, one for every hero (src/data/the-path.js STACK_WINDOWS); gates and spends nothing
  useLines: sanitizeSwitch,         // display preference: the marks on the new action bar's Health and Mana rings, one for every hero (src/data/hunt-hud.js USE_LINES); gates and spends nothing
  showEveryWindow: sanitizeSwitch,  // display preference: the top bar lists every window and the Path hides none, one for every hero (src/data/the-path.js); gates and spends nothing
  skipFirstSteps: sanitizeSwitch,   // display preference: a new account's tutorial skipped, one for every hero (src/data/quests.js SKIP_STEPS); every window shows, nothing is paid or unlocked
  fxSelf: valuePick(FX_ALPHA_ROW.self),       // display preference: how strong the viewed hero's effects look, one for every hero (src/hunt-view/fx-prefs.js); gates and spends nothing
  fxPeer: valuePick(FX_ALPHA_ROW.peer),       // display preference: the same for every other hero in the hunt; gates and spends nothing
  fxMonster: valuePick(FX_ALPHA_ROW.monster), // display preference: the same for the monsters' hits and spells; gates and spends nothing
  fxMarks: valuePick(FX_ALPHA_ROW.marks),     // display preference: how strong the danger marks fill, never under half; gates and spends nothing
  tips: sanitizeSwitch,             // display preference: whether the coach's cards and the town criers show, one for every hero (src/data/tips.js); gates and spends nothing
  whisperRead: sanitizeWhisperRead, // display state: how far each private conversation was read, one for every hero (src/social/whispers.js); gates and spends nothing
  scene: sanitizeScene,             // display state: Town or Home as the viewer last picked it, back after a reload (live audit 2026-12-07; src/app/world-pane.js); gates and spends nothing
  chatAlpha: valuePick(CHAT_ALPHA), // display preference: how dark the new Chat's shade is, a percent, one for every hero (src/data/panel-alpha.js); gates and spends nothing
  chatTimes: sanitizeSwitch,        // display preference: whether Chat's lines show their time, one for every hero (src/data/panel-alpha.js); gates and spends nothing
  ultimateSeen: (v) => (typeof v === 'string' && /^[a-z_]{1,40}$/.test(v) ? v : undefined), // display state: the Ultimate Ability Talents has opened on because the action bar lacks it (src/shell/ultimate-waiting.js); gates and spends nothing
  vowSeen: (v) => (typeof v === 'string' && /^[a-z_]{1,40}$/.test(v) ? v : undefined), // display state: the Vow taken by Auto-Allocate that the player pressed Keep on (src/shell/windows/talents/overview.js); gates and spends nothing
  abilitySeen: sanitizeBosses,      // display state: the abilities waiting for a slot as this hero's icon in the Party list was last pressed (src/shell/hero-todo.js); gates and spends nothing
  tasksSeen: sanitizeTasksSeen,     // display state: the newest paid hunting task the Tasks list has shown this hero (src/shell/widgets/iron-tasks.js); gates and spends nothing
  chatOpen: sanitizeSwitch,         // display preference: whether Chat stands open as the screen comes up, one for every hero (src/data/shell-windows.js startsOpen); gates and spends nothing
  sfxOn: sanitizeSwitch,           // display preference: whether sound effects play, one for every hero (src/data/sounds.js); gates and spends nothing
  textFrom: (v) => (TEXT_FROM.values.includes(v) ? v : undefined), // display preference: whose combat text this hero's screen shows (src/hunt-view/scene-read.js); gates and spends nothing
  statusFx: (v) => (typeof v === 'boolean' ? v : undefined),       // display preference: whether this hero's effects show beside the action bar (src/shell/widgets/iron-effects.js); gates and spends nothing
  textSize: wordPick(TEXT_SIZE),    // display preference: the combat text's size, one for every hero (src/shell/play-prefs.js); gates and spends nothing
  markColor: wordPick(MARK_COLOR),  // display preference: the danger marks' color, one for every hero (src/shell/play-prefs.js); gates and spends nothing
  flashFx: sanitizeSwitch,          // display preference: bright flashes, or a fade in their place, one for every hero (src/shell/play-prefs.js); gates and spends nothing
  fxParty: wordPick(FX_PARTY),      // display preference: whether other heroes' small effects show in a hunt, one for every hero (src/hunt-view/fx-queue.js); gates and spends nothing
  fxBasic: sanitizeSwitch,          // display preference: whether plain attacks leave a mark or a spark, one for every hero (the same file); gates and spends nothing
  fxBits: wordPick(FX_BITS),        // display preference: how many loose pixels fly, one for every hero (the same file); gates and spends nothing
  heroEdge: sanitizeSwitch,         // display preference: brighter edges round heroes, one for every hero (src/world/hero-edges.js); gates and spends nothing
  motion: wordPick(MOTION),         // display preference: less motion, over the device's own setting, one for every hero (src/render/motion.js); gates and spends nothing
  sfxFight: valuePick(SFX_FIGHT),   // display preference: the fight sounds' share of the volume, one for every hero (src/shell/sound-watch.js); gates and spends nothing
  sfxLoot: valuePick(SFX_LOOT),     // display preference: the loot sounds' share of the volume, the same way
  sfxUi: valuePick(SFX_UI),         // display preference: the interface sounds' share of the volume, the same way
  ambOn: sanitizeSwitch,   // display preference: whether each place's background sound plays, one for every hero (src/render/ambience.js); gates and spends nothing
  ambVol: valuePick(SFX_UI),        // display preference: the background sound's share of the volume, the other shares' range (AMBIENT_VOLUME in src/data/sounds.js)
  musVol: valuePick(SFX_UI),        // display preference: the music's share of the volume, the same range (MUSIC_VOLUME in src/data/sounds.js)
  sfxBack: sanitizeSwitch,          // display preference: whether sound plays while another window is in use, one for every hero; gates and spends nothing
  chatSize: wordPick(CHAT_SIZE),    // display preference: the size of Chat's lines, one for every hero (src/shell/windows/chat-iron.js); gates and spends nothing
  crierShown: sanitizeSwitch,       // display preference: whether Chat shows the Town Crier's lines and the townsfolk's tips, one for every hero (the same file); gates and spends nothing
  bossReports: sanitizeSwitch,      // display preference: whether a boss's fall is told: the first one's card, a boss hall's report, one for every hero (src/shell/boss-reports.js); gates and spends nothing
  bossesTold: sanitizeBosses,       // display state: the bosses whose first fall was told, so the card never comes twice (src/shell/boss-reports.js); gates and spends nothing
  placesSeen: sanitizeBosses,       // display state: the quests whose place this account has opened, so its Claim is still there after a reload (src/shell/quest-door.js); the server pays, and asks its own fact
  chatClean: sanitizeSwitch,        // display preference: whether Chat hides offensive words, one for every hero (the same file); gates and spends nothing
  keys: wordPick(KEY_PICK),         // display preference: the keys the player moved, one for every hero (src/data/key-picks.js, src/shell/key-map.js); gates and spends nothing
  buyAsk: wordPick(CONFIRM_OVER),   // display preference: the gold a purchase asks first from, one for every hero (src/shell/spend-ask.js); it adds a question and spends nothing
  ...Object.fromEntries(ALERT_PICKS.map((p) => [p.field, sanitizeSwitch])),   // display preferences: which alerts tell the player, one for every hero (src/shell/alert-prefs.js); gate and spend nothing
  sfxVol: valuePick(SOUND_VOLUME),  // display preference: the sound volume, a percent, one for every hero (src/render/sound.js); gates and spends nothing
});

export const RESIDUE_FIELDS = Object.freeze(Object.keys(SANITIZERS));

/** Town or Home as a hero's residue last kept it (the world pane's first scene after a reload). Pure. */
export const sceneOfResidue = (residue) => { const s = isObj(residue) ? sanitizeScene(residue.scene) : undefined; return s && s.v === 'home' ? 'home' : 'town'; };

/** One field, bounded; undefined for a field that is not on the allowlist. */
export function sanitizeResidueField(field, v) {
  const fn = Object.prototype.hasOwnProperty.call(SANITIZERS, field) ? SANITIZERS[field] : null;
  return fn ? fn(v) : undefined;
}

/** The allowlisted, sanitized projection of a `client_state` bag (a fresh object; never the input). */
export function residueOf(bag) {
  const out = {};
  if (!isObj(bag)) return out;
  for (const f of RESIDUE_FIELDS) if (Object.prototype.hasOwnProperty.call(bag, f)) out[f] = sanitizeResidueField(f, bag[f]);
  return out;
}

/* One text for a value whatever order its keys are in, at every depth (a list keeps its order). */
const sameText = (v) => JSON.stringify(v, (k, x) => (isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((n) => [n, x[n]])) : x));

/**
 * The residue fields PUT but not yet seen back: `sent` (sanitizeResidueField values) minus every field
 * the record's `residue` now holds equal, in any key order (the server's jsonb sorts a map's keys its own way, and a
 * map compared by order was never seen back: a change made on another device was hidden here, then written over). Until a field is seen back, an envelope without it may predate
 * the put (a re-read that crossed the put in flight), so the client keeps showing what it sent (HS-25:
 * a premium hunt's summary card blinked out on such a re-read). A fresh object.
 */
export function unconfirmedResidue(sent, residue) {
  const out = {};
  for (const [f, v] of Object.entries(isObj(sent) ? sent : {})) {
    const back = isObj(residue) && Object.prototype.hasOwnProperty.call(residue, f) ? residue[f] : undefined;
    if (back === undefined || sameText(back) !== sameText(v)) out[f] = v;
  }
  return out;
}
