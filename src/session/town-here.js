// ════════════════════════════════════════════════════════════════════════
// src/session/town-here.js — ONE TOWN KEEPALIVE AN ACCOUNT (supabase/migrations/1183-presence-batch.sql hr_town_here).
//
// A hero standing in town that nothing reads says it is still there: a PARKED one (another hero of the account is viewed), and the
// viewed one while nothing draws its town (a hidden page) or it stands off its stand (src/session/town-presence.js). One call a hero
// every 20 s, shown or hidden, was the second costliest thing the database ran for players (production, 2026-10-31..12-07: 335,011
// hr_town_here calls, 2,136 s; tools/qa/hunt-wire.local.mjs: three of them and a hr_town_move a minute behind a hidden page).
// One herald an account (AccountSession; a TownPresence made alone makes its own); every TownPresence joins it:
//   join(p)      p's keepalives ride this herald; returns leave()
//   ask()        a hero's keepalive is due: ONE call, now, names it and every other joined hero on its map whose last stamp is half a
//                beat old or more, so the account's heroes fall into one beat (one call a keepaliveMs, not one a hero)
//   setAway(on)  the page is hidden past awayAfterMs (AccountSession._setAway): every hero is stamped at once with p_away and the
//                server holds the bodies 90 s, so the beat slows to keepaliveAwayMs; shown, the beat is keepaliveMs again
//   pace()       the beat now (ms)
// Each named hero's stand comes back in the answer (`me`, by slot); a hero the server refused (hunting, gone) is told nothing, as
// before. A call that brought no answer is asked again one poll on for every hero it named (inside the window a stamp lasts).
// Display presence only: nothing here is spent, gated or read as owned (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { TOWN_PRESENCE } from '../data/town-presence.js';

export class TownHere {
  /**
   * @param {object} o
   * @param {{rpc: Function}} o.server   the account's server link
   * @param {() => number} [o.now]       ms clock (the presences' own)
   * @param {object} [o.limits]          TOWN_PRESENCE
   */
  constructor(o) {
    this._server = o.server;
    this._now = o.now || (() => Date.now());
    this.limits = o.limits || TOWN_PRESENCE;
    this._members = new Set();
    this._away = false;
  }

  /** p's keepalives ride this herald. @returns {() => void} leave */
  join(p) { this._members.add(p); return () => { this._members.delete(p); }; }

  /** The page is hidden past awayAfterMs, or shown again. Going away stamps every hero at once, held: the slower beat starts held. */
  setAway(on) {
    const was = this._away;
    this._away = on === true;
    if (this._away && !was) this._send(true);
  }

  away() { return this._away; }

  /** The beat now (ms): keepaliveMs shown, keepaliveAwayMs hidden. */
  pace() { return this._away ? this.limits.keepaliveAwayMs : this.limits.keepaliveMs; }

  /** A hero's keepalive is due: one call now for it and every hero of the account half a beat old or more. */
  ask() { this._send(false); }

  _send(all) {
    const now = this._now();
    const half = all ? -Infinity : this.pace() / 2;
    const byMap = new Map();
    for (const p of this._members) {
      const map = p._hereMap(now, half);
      if (!map) continue;
      if (!byMap.has(map)) byMap.set(map, []);
      byMap.get(map).push(p);
    }
    const away = this._away;
    for (const [map, list] of byMap) {
      list.sort((a, b) => a.slot - b.slot);
      for (const p of list) p._hereAt = now;
      const missed = () => { for (const p of list) p._hereMissed(now, this.pace()); };
      this._server.rpc('hr_town_here', { p_slots: list.map((p) => p.slot), p_map: map, p_away: away }).then((ans) => {
        if (!ans || !ans.ok) { missed(); return; }
        const b = ans.body;
        if (!b || b.ok !== true || b.off) return;
        const me = b.me && typeof b.me === 'object' && !Array.isArray(b.me) ? b.me : {};
        for (const p of list) if (Object.prototype.hasOwnProperty.call(me, String(p.slot))) p._hereHeard(map, me[String(p.slot)]);
      }, missed);
    }
  }
}
