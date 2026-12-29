// ════════════════════════════════════════════════════════════════════════
// src/session/town-presence.js — WHO ELSE STANDS IN YOUR TOWN, AND WHERE.
//
// One TownPresence per open character, owned by its AccountSession
// (account.townOf(slot)), destroyed when the character closes. The World pane
// tells it which town map the character's scene shows (show(map), null for the
// home, a hunt or a closed pane) and where the hero stands (publish), and reads
// the people back (walkers()). Nothing here is a global, and nothing here is a
// number anyone can spend: a position is display presence.
//
// THE SERVER DECIDES WHO IS THERE, AND WHERE EVERY BODY STANDS
// (supabase/migrations/2027-01-28-town-stands.sql): each body holds a STAND the
// server picked from its activity (a station per activity, src/data/world/
// stations.js), so no two bodies share one and an unviewed hero stands at its
// work, never at the gate. This presence never names a tile the server did not
// give it or its player did not walk to:
//   hr_town_view   every pollMs while a town is DRAWN (every idlePollMs while nothing
//                  in it moves: readDue): the people in this
//                  character's town instance and around its view (the `area`
//                  the server answers), as the server names them (id, slot, name,
//                  level, role, title, colors, outfit, tiles, facing, station, work), and `me`,
//                  this character's own stand. With the last answer's `cursor`
//                  it answers only what CHANGED (upserted here) and who is
//                  `gone` (dropped here); a `full` answer REPLACES the list (one
//                  at least every fullEveryMs, and whenever the server says).
//                  Self, quiet characters, hunters and blocks either way are the
//                  server's to remove; a block made on this device hides that
//                  player here at once too (`hidden`).
//   hr_town_move   this character's OWN steered tile, goal tile and facing — at
//                  most one per publishMinMs when it CHANGED, and one leave (null
//                  map) on show(null) or destroy(). Nothing is published before the
//                  server's stand is known (`me`): the hero starts there, never
//                  on a tile of the client's choosing.
//   hr_town_here   THE KEEPALIVE, ONE AN ACCOUNT (src/session/town-here.js): a PARKED
//                  character (not on screen, still in town), and the viewed one
//                  standing still where the server holds it while it stands off its
//                  stand or nothing draws its town (_keepaliveDue), is present: every
//                  keepaliveMs (keepaliveAwayMs behind a hidden page, held 90 s by the
//                  server), no tile, every such hero of the account in ONE call; the
//                  answer is each one's stand.
//   hr_town_go     send the body to a counter or back to its work (go(station)).
//   hearth()       the colour the Great Hearth's fire burns now (a named fuel,
//                  2027-01-31-inner-flame.sql: hr_town_view `hearth`), on this
//                  browser's clock, or null; noteStand(me) takes a stand another
//                  answer named (a named fuel's burn sets the body at the fire).
// An answer older than staleMs shows nobody rather than people who may have left.
// WHERE THE BODY STANDS (placeOn) is where the World last walked it (a pane shown
// again starts its hero there: a switch is not a move), else the server's stand.
// When the server moves the stand (a new activity, back from a hunt, a counter)
// the World walks the hero there from where it is (me(), display only).
// A HERO AT WORK WALKS BACK TO ITS STATION BY ITSELF (Tyler 2026-12-20: "i click to one thats doing sawing and he's just
// walking to a tree", "they should move to the location without being selected"): a steered tile outlives a switch
// (hr_town_here keeps it), so a hero switched away from, or left, off its work stand stood there for everyone until it
// was viewed again. Parked at work and off its stand, it publishes the walk to its stand, then lets its steered tile go
// (hr_town_move with no map: a hero at work keeps its body) so the server stands it on its stand, facing its work.
// ════════════════════════════════════════════════════════════════════════
import { TOWN_PRESENCE, TOWN_DIRS } from '../data/town-presence.js';
import { dyeKeyOf, glowKeyOf } from '../data/outfits.js';
import { mountKeyOf } from '../data/mounts.js';
import { pupKeyOf } from '../data/pup.js';
import { say } from '../data/lang.js';
import { TownHere } from './town-here.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAP_ID = /^[a-z0-9_]{1,40}$/;
const STATION = /^[a-z0-9_]{1,40}$/;
const ROLE = /^[a-z_]{1,32}$/;
/* a walk's pace, tiles a second: the World's (src/world/steer-local.js WALK_TILES_PER_S) and the server's (hr_town_bodies_at) */
const WALK_TILES_PER_S = 3.2;
/* walks back to a work stand a parked hero sends for one stand before it gives up (a server that keeps it off: never a loop) */
const HOME_TRIES = 2;
const OUTFIT = /^[a-z0-9_]{1,32}$/;
/* a catalogue's words (hr_title_of): "the Wolfer". Never a player's text, and refused here if it ever isn't plain words */
const TITLE = /^[A-Za-z][A-Za-z' -]{0,39}$/;
const REGIONS = ['head', 'body', 'legs', 'feet'];
/** The hero's own four colors as the server sent them (dye indexes), validated, or null. Pure. */
function colorsOf(c) {
  if (!c || typeof c !== 'object' || !REGIONS.every((r) => Number.isInteger(c[r]) && c[r] >= 0 && c[r] <= 999)) return null;
  return Object.freeze({ head: c.head, body: c.body, legs: c.legs, feet: c.feet });
}
const tile = (v) => Number.isInteger(v) && v >= 0 && v <= 255;

/** One walker as the server sent it, validated, or null. Pure. */
export function walkerOf(w) {
  if (!w || typeof w !== 'object' || typeof w.id !== 'string' || !UUID.test(w.id)) return null;
  if (typeof w.name !== 'string' || !w.name.trim() || ![w.x, w.y, w.gx, w.gy].every(tile) || !TOWN_DIRS.includes(w.dir)) return null;
  return Object.freeze({
    id: w.id.toLowerCase(), slot: Number.isInteger(w.slot) ? w.slot : null, name: w.name.slice(0, 24),
    level: Number.isInteger(w.level) && w.level >= 0 ? w.level : null,
    role: typeof w.role === 'string' && ROLE.test(w.role) ? w.role : null,
    /* the weapon it holds (hr_town_look `weapon`, a hunt-roles.js role key), or null: some weapons have a look of their own */
    weapon: typeof w.weapon === 'string' && ROLE.test(w.weapon) ? w.weapon : null,
    title: typeof w.title === 'string' && TITLE.test(w.title) ? say(w.title) : null,
    colors: colorsOf(w.colors),
    /* the same four as the look's key: dye indices only (src/world/hero-dye.js draws them from the token sheet), null when none */
    dye: dyeKeyOf(w.colors),
    /* the weapon glow tier its hero shows (hr_town_look `glow`), or null: none */
    glow: glowKeyOf(w.glow),
    /* the mount it rides while it walks (hr_town_look `mount`), or null: on foot */
    mount: mountKeyOf(w.mount),
    /* how big the wolf pup at its heels is (hr_town_look `pup`), or null: none */
    pup: pupKeyOf(w.pup),
    /* the outfit its character chose (player_outfits via hr_town_view), or null: the role's then */
    outfit: w.outfit && typeof w.outfit === 'object' && typeof w.outfit.id === 'string' && OUTFIT.test(w.outfit.id) ? w.outfit.id : null,
    x: w.x, y: w.y, gx: w.gx, gy: w.gy, dir: w.dir,
    /* the station its stand is at and whether it works there (its pose: lane L3) */
    station: typeof w.station === 'string' && STATION.test(w.station) ? w.station : null, work: w.work === true,
    /* the server's stamp on a Game Master's body (2027-03-13-gm-tools.sql hr_gm_look_stamp) */
    gm: w.gm === true,
  });
}

/** This character's own stand as the server holds it (hr_town_view / hr_town_here `me`), validated, or null. Pure. */
function standOf(m) {
  if (!m || typeof m !== 'object' || typeof m.map !== 'string' || !MAP_ID.test(m.map)) return null;
  if (![m.x, m.y, m.gx, m.gy].every(tile) || !TOWN_DIRS.includes(m.dir) || !Array.isArray(m.at) || m.at.length !== 2 || !m.at.every(tile)) return null;
  if (typeof m.station !== 'string' || !STATION.test(m.station) || !Number.isInteger(m.stand)) return null;
  return Object.freeze({ map: m.map, x: m.x, y: m.y, gx: m.gx, gy: m.gy, dir: m.dir, at: Object.freeze([m.at[0], m.at[1]]),
    station: m.station, stand: m.stand, work: m.work === true, since: Number.isFinite(m.since_ms) ? m.since_ms : 0 });
}

const FLAME = /^[a-z0-9_]{1,32}$/;
/* the one winner's class, as the server ranked it (2027-05-05-hearth-moods.sql: the chest's window, a named flame, a bought one) */
const FLAME_KINDS = Object.freeze(['chest', 'named', 'bought']);
/** The flame a town answer carries, on the local clock (`at`: this browser's ms when it was read), or null. `key` names its window
    by the server's start, so a window stretched by a second press is the same window. Pure. */
function hearthOf(h, at) {
  if (!h || typeof h !== 'object' || typeof h.flame !== 'string' || !FLAME.test(h.flame)) return null;
  const n = (v) => (Number.isSafeInteger(v) ? v : null);
  const now = n(h.now_ms), from = n(h.from_ms), until = n(h.until_ms);
  if (now === null || from === null || until === null || until <= from) return null;
  return Object.freeze({ flame: h.flame, item: typeof h.item === 'string' && /^[a-z0-9_]{1,64}$/.test(h.item) ? h.item : null,
    kind: FLAME_KINDS.includes(h.kind) ? h.kind : null, key: h.flame + '@' + from,
    by: typeof h.by === 'string' && h.by.trim() ? h.by.slice(0, 24) : null,
    startedAt: at - (now - from), endsAt: at + (until - now), queued: n(h.queued) || 0 });
}

/** The round a town answer carries (hr_town_shows_of), on the local clock, or null. Pure. */
function roundOf(s, at) {
  const r = s && typeof s === 'object' ? s.round : null;
  if (!r || typeof r !== 'object') return null;
  const n = (v) => (Number.isSafeInteger(v) ? v : null);
  const now = n(r.now_ms), from = n(r.from_ms), until = n(r.until_ms);
  if (now === null || from === null || until === null || until <= from) return null;
  return Object.freeze({ by: typeof r.by === 'string' && r.by.trim() ? r.by.slice(0, 24) : null, startedAt: at - (now - from), endsAt: at + (until - now) });
}

/** The position a publish names, validated, or null. Pure. */
function placeOf(p) {
  if (!p || typeof p.map !== 'string' || !MAP_ID.test(p.map)) return null;
  const r = (v) => Math.round(Number(v));
  const at = [r(p.x), r(p.y), r(p.gx), r(p.gy)];
  if (!at.every(tile) || !TOWN_DIRS.includes(p.dir)) return null;
  return { map: p.map, x: at[0], y: at[1], gx: at[2], gy: at[3], dir: p.dir };
}
const samePlace = (a, b) => !!a && !!b && a.map === b.map && a.x === b.x && a.y === b.y && a.gx === b.gx && a.gy === b.gy && a.dir === b.dir;
const standKey = (s) => (s ? s.map + ':' + s.station + ':' + s.stand + ':' + s.since : null);
const keyOf = (w) => w.id + ':' + w.slot;

export class TownPresence {
  /**
   * @param {object} o
   * @param {any} o.server   the account's server link (rpc)
   * @param {number} o.slot              the character this presence speaks for
   * @param {() => string|null} o.self   this account's id (never drawn as a walker)
   * @param {(id: string) => boolean} [o.hidden]  a player this account has blocked
   * @param {() => boolean} [o.busy]     this character is out hunting (a parked body leaves town)
   * @param {string} [o.town]            the town map an unviewed body stands in (the server picks its stand)
   * @param {{setTimer?: Function, clearTimer?: Function}} [o.timers]  interval timers (tests)
   * @param {() => number} [o.now]       ms clock
   * @param {object} [o.limits]          TOWN_PRESENCE
   * @param {TownHere} [o.here]          the account's one keepalive (town-here.js); one of its own when made alone
   */
  constructor(o) {
    this._server = o.server;
    this._slot = o.slot;
    this._self = o.self || (() => null);
    this._hidden = o.hidden || (() => false);
    this._busy = o.busy || (() => false);
    this._set = (o.timers && o.timers.setTimer) || ((fn, ms) => setInterval(fn, ms));
    this._clear = (o.timers && o.timers.clearTimer) || ((h) => clearInterval(h));
    this._now = o.now || (() => Date.now());
    this.limits = o.limits || TOWN_PRESENCE;
    this._town = typeof o.town === 'string' && MAP_ID.test(o.town) ? o.town : null;
    this._map = null;
    this._timer = null;
    this._known = new Map();  // the people as the server's answers built them (key: user and slot)
    this._walkers = [];
    this._readAt = null;
    this._cursor = null;      // the last answer's server time: the next read asks only for what changed since
    this._fullAt = -Infinity; // the last whole answer
    this._readCenter = null;  // the window centre the last answer was read around
    this._center = null;      // where the hero stands now (the next read's window centre)
    this._reading = null; this._next = null;   // the read in flight, and the one asked while it is out
    this._me = null;          // this character's own stand, as the server last said
    this._hearth = null;      // the named flame the Great Hearth burns, as the last town answer said (local clock)
    this._extras = null;      // what hr_town_extras added to the last town answer (the Town Works)
    this._round = null;       // the round going now, as the last town answer said (local clock)
    this._burn = null;        // this character's last named burn the server accepted ({item, at}: the throw the World plays)
    this._sent = null;        // the last place the server took
    this._sentAt = -Infinity;
    this._want = null;        // the latest place the World reported
    this._sending = false;
    this._out = false;        // the server holds a body for this character
    this._listeners = new Set();
    this._dead = false;
    this._parked = false;     // not on screen, still standing in town (another character is viewed)
    this._homing = null;      // parked at work off its stand: { due } when its walk back ends and its steered tile is let go
    this._homed = null;       // { key, n }: walks back sent for this stand since it was parked (at most HOME_TRIES: never a loop)
    this._hereAt = -Infinity; // the last keepalive (the account's: town-here.js sets it)
    /* THE KEEPALIVE IS THE ACCOUNT'S (town-here.js): every hero due on a map in one hr_town_here */
    this._herald = o.here || new TownHere({ server: o.server, now: this._now, limits: this.limits });
    this._offHerald = this._herald.join(this);
    this._drawnAt = -Infinity;            // the last frame that asked for the people (walkers())
    this._readAskedAt = -Infinity;        // the last read asked
    this._heard = null;                   // what the last answer said (_quietAfter)
    this._quiet = 0;                      // answers in a row that said nothing new
  }

  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  _changed() { for (const fn of Array.from(this._listeners)) { try { fn(); } catch (e) { console.error('[town] a listener failed', e); } } }

  /** The read out now has settled (asks for nothing itself): a first view waits on it to learn where its hero stands. */
  heard() { return this._reading ? this._reading.then(() => true, () => false) : Promise.resolve(false); }

  /** The town map on screen for this character, or null (home, hunt, pane closed): null leaves town. */
  show(map) {
    const m = typeof map === 'string' && MAP_ID.test(map) ? map : null;
    if (this._dead) return;
    this._homing = null;   // viewed: the World walks it (world-boot.js sends a hero at work to its stand)
    if (m === this._map) {
      /* viewed again in the town it stands in: read the people again */
      if (m && this._parked) { this._parked = false; this.read(); this._changed(); }
      return;
    }
    this._parked = false;
    this._map = m;
    this._quiet = 0; this._heard = null;
    this._known = new Map(); this._walkers = []; this._readAt = null; this._cursor = null; this._readCenter = null; this._want = null; this._hearth = null; this._extras = null; this._round = null;
    if (this._timer !== null) { this._clear(this._timer); this._timer = null; }
    if (m) {
      this._timer = this._set(() => this._tick(), this.limits.pollMs);
      this.read();
    } else {
      this._leave();
    }
    this._changed();
  }

  /** Where the hero stands now ({map, x, y, gx, gy, dir}); sent when it changed, at most once per publishMinMs. */
  publish(p) {
    const place = placeOf(p);
    if (!place || place.map !== this._map || this._dead) return false;
    if (!samePlace(place, this._want)) this._quiet = 0;   // the hero's own step: who is near it changes
    this._center = [place.x, place.y];
    /* NOTHING BEFORE THE SERVER'S STAND: until it is known the hero has not been placed, and where the World
       shows it is the client's guess (the map's start), never a tile to tell anyone */
    if (!this.me()) return false;
    this._want = place;
    return this._stamp();
  }

  /* THE VIEWED HERO TELLS THE SERVER ONE THING A TURN (a frame's publish, the poll's tick): a place the server does not hold yet
     (_flush), else, standing where it holds it, that it is still there once a keepalive is due (the account's: here()). */
  _stamp() {
    if (this._flush()) return true;
    if (this._keepaliveDue(this._now())) this.here();
    return false;
  }

  /* A CHANGED PLACE IS PUBLISHED (hr_town_move), at most one per publishMinMs; one the server already holds is never sent again
     here: standing still, the hero rides the account's keepalive (here()). A publish lost on the way leaves `_sent` behind `_want`,
     so the next frame or tick sends it again. */
  _flush() {
    const p = this._want;
    if (!p || this._sending || !this._map || samePlace(p, this._sent)) return false;
    const now = this._now();
    if (now - this._sentAt < this.limits.publishMinMs) return false;
    this._sending = true;
    this._sentAt = now;
    this._server.rpc('hr_town_move', { p_slot: this._slot, p_map: p.map, p_x: p.x, p_y: p.y, p_gx: p.gx, p_gy: p.gy, p_dir: p.dir })
      .then((ans) => {
        if (!ans || !ans.ok) return;
        const b = ans.body;
        if (!b || b.ok !== true || b.off) return;
        this._out = true;
        /* left town (or closed) while this was in flight: the body it placed goes too */
        if (this._dead || this._map !== p.map) this._leave(); else this._sent = p;
      }, () => {})
      .finally(() => { this._sending = false; });
    return true;
  }

  /* DOES THE SERVER NEED TELLING THE HERO STILL STANDS HERE? A stamp (a publish or a keepalive) holds two things
     (hr_town_bodies_at): the body's presence and its steered tile. A read stamps the presence too (hr_town_view: "a read is a
     keepalive"), and when a steered tile runs out the server answers the stand. So a hero ON ITS STAND in a town being read has
     nothing left to say (panel 10-31: 6 writes a minute from a player doing nothing). Off its stand, or in a town nobody reads (a
     hidden tab), it says so once a beat (the account's: town-here.js pace), standing where the server holds it. */
  _keepaliveDue(now) {
    return !!this._want && samePlace(this._want, this._sent) && now - this._stampAt() >= this._herald.pace() && this._unread(now);
  }

  /* Off its stand, or its town not drawn: nothing else tells the server it is still there. */
  _unread(now) {
    const p = this._want, me = this.me();
    const onStand = !!me && !!p && p.x === me.at[0] && p.y === me.at[1] && p.gx === p.x && p.gy === p.y;
    return !(onStand && this._drawn(now));
  }

  /* The last time the server heard this hero stands here: a publish or a keepalive. */
  _stampAt() { return Math.max(this._sentAt, this._hereAt); }

  /** The slot this presence speaks for (the account's keepalive names it). */
  get slot() { return this._slot; }

  /* THE ACCOUNT'S KEEPALIVE ASKS (town-here.js): the map to stamp this hero on now, or null. `half`: how old its last stamp must be
     to ride a beat another hero started (half the beat: the heroes fall into one); -Infinity when the page just went away. */
  _hereMap(now, half) {
    if (this._dead || !this._map || now - this._stampAt() < half) return null;
    if (this._parked) return this._busy() ? null : this._map;
    return this._want && samePlace(this._want, this._sent) && this._unread(now) ? this._map : null;
  }

  /* The keepalive's answer named this hero's stand. */
  _hereHeard(map, raw) {
    if (this._dead || this._map !== map) return;
    this._out = true;
    this._noteMe(raw);
  }

  /* The keepalive brought no answer: asked again one poll on, inside the window a stamp lasts. */
  _hereMissed(at, pace) { if (this._hereAt === at) this._hereAt = at - pace + this.limits.pollMs; }

  /* A frame asked for the people lately: this town is being read. */
  _drawn(now) { return now - this._drawnAt <= 2 * this.limits.pollMs; }

  /**
   * The World stopped showing this character (another one is viewed) while it stands in town:
   * it STAYS there for everyone (Tyler 2026-10-19), so its body keeps its keepalive (hr_town_here)
   * and only the reads stop. It leaves when it starts a hunt (busy) or closes (destroy).
   */
  park() {
    if (this._dead || this._parked) return;
    /* viewed while out of town (a hunt, the home): unviewed, it stands in town once not hunting */
    if (!this._map) { this.stand(); return; }
    this._parked = true;
    this._known = new Map(); this._walkers = []; this._readAt = null; this._cursor = null;
    this._homed = null;
    this._homeToWork();
    this._changed();
  }

  /* PARKED AT WORK, OFF ITS STAND: walk it back (see the header). From where the World last walked it, else where the server shows it. */
  _homeToWork() {
    if (!this._parked || this._dead || !this._map || this._homing) return;
    const m = this.me();
    if (!m || !m.work) return;
    const [ax, ay] = m.at;
    const p = this._want || this._sent || m;
    if (p.x === ax && p.y === ay && p.gx === ax && p.gy === ay) return;
    const key = standKey(m);
    if (this._homed && this._homed.key === key && this._homed.n >= HOME_TRIES) return;
    this._homed = { key, n: this._homed && this._homed.key === key ? this._homed.n + 1 : 1 };
    if (p.gx !== ax || p.gy !== ay) {
      this._want = Object.freeze({ map: this._map, x: p.x, y: p.y, gx: ax, gy: ay, dir: Math.abs(ax - p.x) >= Math.abs(ay - p.y) ? (ax < p.x ? 'w' : 'e') : (ay < p.y ? 'n' : 's') });
      this._flush();
    }
    const walkMs = (Math.hypot(ax - p.x, ay - p.y) / WALK_TILES_PER_S) * 1000;
    this._homing = { due: this._now() + walkMs + this.limits.pollMs };
  }

  /* The walk back is over: the steered tile goes, the body stays (a hero at work keeps it: hr_town_move), on its stand. */
  _homeTick() {
    const h = this._homing;
    if (!h) return;
    if (!samePlace(this._want, this._sent)) this._flush();   // the walk's publish waited on publishMinMs, or was lost
    if (this._now() < h.due) return;
    this._homing = null;
    this._want = null; this._sent = null;
    this._server.rpc('hr_town_move', { p_slot: this._slot, p_map: null, p_x: null, p_y: null, p_gx: null, p_gy: null, p_dir: null })
      .then(() => { if (!this._dead && this._parked) this.here(); }, () => {});
  }

  /**
   * A character that is playing but not on screen stands in town from the moment it opens (boot,
   * reload, login) or stops being viewed, parked: keepalives, no reads, on the stand the SERVER
   * gives it (its activity's station; the town's idle place; where its hunt set it down). While it
   * hunts the server holds no body for it; when the hunt ends the server sets it down again.
   * Viewing it (show(map)) takes over.
   */
  stand(map = this._town) {
    const m = typeof map === 'string' && MAP_ID.test(map) ? map : null;
    if (!m || this._dead || this._map) return false;
    this._map = m;
    this._parked = true;
    /* its body on the first tick (<= pollMs; a boot sends no burst): a view of it first reads its stand itself */
    this._timer = this._set(() => this._tick(), this.limits.pollMs);
    return true;
  }

  /** This body is present (hr_town_here, no tile): the ACCOUNT's keepalive names it, with every hero of the account due on its map,
      in one call (town-here.js); the answer is each one's stand (_hereHeard). */
  here() {
    if (!this._map || this._dead) return;
    this._herald.ask();
  }

  /** Send the body to a station (a counter, the green), or back to its activity's place (null); the answer is its stand. */
  go(station) {
    const map = this._map;
    if (!map || this._dead || (station !== null && !(typeof station === 'string' && STATION.test(station)))) return Promise.resolve(null);
    return this._server.rpc('hr_town_go', { p_slot: this._slot, p_station: station }).then((ans) => {
      const b = ans && ans.body;
      if (!ans || !ans.ok || !b || b.ok !== true || this._dead || this._map !== map) return null;
      this._noteMe(b.me);
      return this.me();
    }, () => null);
  }

  /** A stand another answer named for this character (hr_hearth_burn's `me`): the World walks the hero there. */
  noteStand(raw) { if (!this._dead) this._noteMe(raw); }

  /** The server burnt this character's named fuel or powder `item` (hr_hearth_burn, hr_town_show): the World throws it once the
      hero reaches the stand that answer set it on (noteStand, just before). The server holds the body there for the walk and the
      throw (2027-03-23-town-visit-hold.sql); when it moves the body on, the stand changes and a throw never reached is dropped. */
  noteBurn(item) {
    if (this._dead || typeof item !== 'string') return;
    const m = this._me;
    this._burn = Object.freeze({ item, at: this._now(), stand: m ? Object.freeze({ station: m.station, stand: m.stand, since: m.since }) : null });
    this._changed();
  }

  /** This character's last accepted named burn ({item, at, stand: {station, stand, since}|null}, local ms), or null. Display only. */
  lastBurn() { return this._burn; }

  /** A press the square will show (a Hearth Chest key: 2027-05-05-hearth-moods.sql's green window): the next reads keep the active pace. */
  wake() { if (!this._dead) this._quiet = 0; }

  _noteMe(raw) {
    const s = standOf(raw);
    if (!s) { if (raw === null) this._me = null; return; }
    const moved = standKey(s) !== standKey(this._me);
    this._me = s;
    /* the server moved an unviewed body (back from a hunt, a new activity): where the World last left it is gone */
    if (moved && this._parked) { this._want = null; this._sent = null; this._homing = null; }
    /* an unviewed hero at work stood off its stand (left there, or steered before this page opened): it walks back */
    if (this._parked) this._homeToWork();
    if (moved) this._changed();
  }

  _tick() {
    if (this._parked) {
      if (this._busy()) { this._homing = null; this._leave(); return; }
      this._homeTick();
      if (this._now() - this._stampAt() >= this._herald.pace()) this.here();
      return;
    }
    this._stamp();
    /* READ ONLY WHAT IS DRAWN (perf audit 10-23: 30 reads a minute with no town on screen): a frame asked lately */
    if (this._drawn(this._now()) && this._readDue()) this.read();
  }

  /* A TOWN AT REST IS READ SLOWER (TOWN_PRESENCE.idlePollMs): the poll keeps its pace while anything changes. */
  _readDue() {
    const L = this.limits;
    return this._quiet < L.idleAfterQuiet || this._now() - this._readAskedAt >= L.idlePollMs;
  }

  /* After an answer: did it say anything new? A walker still on its way counts as news: it is about to move again. */
  _quietAfter(list) {
    let heard = (this._hearth ? this._hearth.key : '') + (this._round ? ':round' : '');
    let walking = false;
    for (const w of list) {
      heard += '|' + keyOf(w) + ':' + w.x + ',' + w.y + ',' + w.gx + ',' + w.gy + ',' + w.dir + ',' + w.station + ',' + w.work + ',' + w.outfit + ',' + w.title + ',' + (w.colors ? w.colors.head + '.' + w.colors.body + '.' + w.colors.legs + '.' + w.colors.feet : '');
      if (w.x !== w.gx || w.y !== w.gy) walking = true;
    }
    this._quiet = walking || heard !== this._heard ? 0 : this._quiet + 1;
    this._heard = heard;
  }

  /** One hr_town_view read for the shown map. A read asked while one is out waits for it and reads once more
      (every such caller rides on that one), so the newest ask is never dropped. */
  read() {
    const again = () => { this._next = null; return this.read(); };   // after the one out, answered or failed
    if (this._reading) return this._next || (this._next = this._reading.then(again, again));
    const map = this._map;
    if (!map || this._dead || this._parked) return Promise.resolve(false);
    this._reading = this._readOnce(map).finally(() => { this._reading = null; });
    return this._reading;
  }

  async _readOnce(map) {
    const now = this._now();
    this._readAskedAt = now;
    const whole = this._cursor === null || now - this._fullAt >= this.limits.fullEveryMs;
    const c = this._center || (this._me && this._me.map === map ? [this._me.x, this._me.y] : null);
    const prev = whole ? null : this._readCenter;
    const ans = await this._server.rpc('hr_town_view', { p_slot: this._slot, p_map: map, p_cx: c ? c[0] : null, p_cy: c ? c[1] : null,
      p_cursor: whole ? null : this._cursor, p_pcx: prev ? prev[0] : null, p_pcy: prev ? prev[1] : null });
    if (map !== this._map || this._dead) return false;
    const b = ans && ans.body;
    if (!ans || !ans.ok || !b || b.ok !== true) return false;
    if (b.off) { this._known = new Map(); this._walkers = []; this._hearth = null; this._extras = null; this._round = null; this._readAt = this._now(); this._changed(); return true; }
    /* the Great Hearth's named flame, REPLACED by every answer (absent: none burns) */
    this._hearth = hearthOf(b.hearth, this._now());
    /* hr_town_extras, REPLACED by every answer: its one reader is src/world/town-works.js */
    this._extras = b.extras && typeof b.extras === 'object' && !Array.isArray(b.extras) ? b.extras : null;
    this._round = roundOf(b.shows, this._now());
    /* A WHOLE ANSWER REPLACES THE LIST; a delta upserts what changed and drops who is gone (never merged upward) */
    if (b.full === true || whole) { this._known = new Map(); this._fullAt = now; }
    for (const g of Array.isArray(b.gone) ? b.gone : []) if (g && typeof g.id === 'string') this._known.delete(g.id.toLowerCase() + ':' + g.slot);
    const self = (this._self() || '').toLowerCase();
    for (const raw of Array.isArray(b.walkers) ? b.walkers : []) {
      const w = walkerOf(raw);
      /* Only THIS character is not a walker: the viewer's other characters are people in town too
         (Tyler 2026-10-19), so a walker is its user AND its slot. */
      if (!w || (w.id === self && w.slot === this._slot)) continue;
      this._known.delete(keyOf(w));
      this._known.set(keyOf(w), w);
    }
    /* the area the server read (its view + margin): anyone the list holds that neither stands nor walks inside it is out of view */
    const area = b.area;
    const win = Array.isArray(area) && area.length === 4 && area.every(Number.isInteger) ? area : null;
    const inArea = (x, y) => x >= win[0] && x <= win[2] && y >= win[1] && y <= win[3];
    /* ...but a hero at a job is sent to its whole town (3130-town-work-walks.sql): its goods go past the Hearth (src/world/town-trips.js) */
    if (win) for (const [k, w] of this._known) if (!w.work && !inArea(w.x, w.y) && !inArea(w.gx, w.gy)) this._known.delete(k);
    const list = [];
    for (const w of this._known.values()) { if (list.length >= this.limits.cap) break; list.push(w); }
    this._walkers = list;
    this._quietAfter(list);
    if (Number.isFinite(b.cursor)) this._cursor = b.cursor;
    this._readCenter = c;
    this._noteMe(b.me);
    this._readAt = this._now();
    this._changed();
    return true;
  }

  /** The people in town now, as the server last said (none when that is older than staleMs). */
  walkers() {
    /* a frame drawing the town asks for its people; one after a pause (a hidden tab, a pane not drawn) reads at once */
    const now = this._now();
    if (this._map && !this._parked && now - this._drawnAt > 2 * this.limits.pollMs) this.read();
    this._drawnAt = now;
    if (!this._map || this._readAt === null || this._now() - this._readAt > this.limits.staleMs) return [];
    return this._walkers.filter((w) => !this._hidden(w.id));
  }

  /** The flame the Great Hearth burns now ({flame, item, kind, key, by, startedAt, endsAt, queued}, local ms), or null: the server's one winner. */
  hearth() {
    const h = this._hearth;
    return h && this._map && this._now() < h.endsAt ? h : null;
  }

  /** The round going now ({by, startedAt, endsAt}, local ms), or null. Display only. */
  round() {
    const r = this._round;
    return r && this._map && this._now() < r.endsAt ? r : null;
  }

  /** What hr_town_extras added to the last town answer, or null. Display only: nothing here can be spent. */
  extras() { return this._map ? this._extras : null; }

  /** The town map this presence is on, or null. */
  map() { return this._map; }

  /** This character's own stand on the shown map, as the server holds it ({x, y, gx, gy, dir, at, station, stand, work, since}), or null. */
  me() { return this._me && this._me.map === this._map ? this._me : null; }

  /** Where this character's body stands on `map` ([x, y] whole tiles): where the World last walked it, else the server's stand; null when not there. */
  placeOn(map) {
    if (!this._map || this._map !== map) return null;
    const p = this._want || this._sent;
    if (p) return [p.x, p.y];
    const m = this.me();
    return m ? [m.x, m.y] : null;
  }

  _leave() {
    this._want = null; this._me = null;   // out of town: its stand is the server's to keep or let go
    this._hereAt = -Infinity;             // back in town (a hunt over), it says it is here on the next tick
    if (!this._out) return;
    this._out = false; this._sent = null; this._sentAt = -Infinity;
    this._server.rpc('hr_town_move', { p_slot: this._slot, p_map: null, p_x: null, p_y: null, p_gx: null, p_gy: null, p_dir: null }).catch(() => {});
  }

  /** Leave town and stop: the character closed or the account signed out. */
  destroy() {
    if (this._dead) return;
    if (this._timer !== null) this._clear(this._timer);
    this._timer = null;
    this._leave();
    this._offHerald();
    this._dead = true;
    this._map = null;
    this._known = new Map();
    this._walkers = [];
    this._listeners.clear();
  }
}
