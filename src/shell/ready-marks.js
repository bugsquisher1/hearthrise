// ════════════════════════════════════════════════════════════════════════
// src/shell/ready-marks.js — WHAT IS READY AND WAITS FOR A PRESS (Tyler 2026-12-25: "like if my farm is ready to harvest, give me an !").
//
// The alert lines (alerts.js) say a thing once and fade. A mark stands until the thing is done, on the way to the window that does it: the dock's
// group, its line in the menu, a window's own icon (launcher.js), and the Tasks icon and list (widgets/iron-tasks.js).
//
//   readyOf(ctx)      [{ id, win, tab, slot, n, item }] at most one row a kind: `slot` the hero whose it is, null for the account's; `n` how many;
//                     `item` an item that pictures it. Only windows the player has reached (session/path-sections.js)
//   marksFor(ctx)     the rows the screen's own windows can do now: the account's, and the viewed hero's
//   readyWords(row)   what waits, in words
//   readyKey(ctx)     one string for all of it, so the shell redraws only on a change
//
// A MARK IS A THING TO TAKE, FREE AND NOW. Never a price (a title for gold, an upgrade), a tip, or anything that is only news.
// Every fact is the server's own (`ready`, `due`, `owed`, the keys held): nothing here runs a clock, gates or spends.
// ════════════════════════════════════════════════════════════════════════
import { farmFieldOf } from '../session/farm-sections.js';
import { towerOf, familyRow } from '../session/tower-sections.js';
import { factionOf, claimable } from '../session/faction-sections.js';
import { titlesOf } from '../session/character-sections.js';
import { pathShows } from '../session/path-sections.js';
import { offersNow } from '../session/offer-view.js';
import { CROPS } from '../data/gathering.js';
import { offersOf } from './market-news.js';
import { outHunting } from './training-words.js';
import { dailyOf } from '../session/daily-reward.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { toPlace } from '../session/talent-sections.js';
import { questsOf } from '../session/quest-sections.js';
import { claimHere, inTownOnly } from './quest-door.js';
import { spoilsToClaim } from './clan-boss-news.js';
import { waitingUltimate } from './ultimate-waiting.js';
import { t } from '../render/player-text.js';

/* One reading of a section object: an envelope replaces it whole, and the shell asks four times a second. */
function memo(key, read) {
  const had = new WeakMap();
  return (cs) => {
    const raw = cs.read(key);
    if (!raw || typeof raw !== 'object') return null;
    if (!had.has(raw)) had.set(raw, read(cs));
    return had.get(raw);
  };
}

/* keys the server lets this hero use this week, as many as the week has room for */
const keysOf = memo('tower', (cs) => {
  const tw = towerOf(cs), held = tw && tw.chest ? tw.chest.keys.filter((k) => k.ready && k.heldAll > 0) : [], room = new Map();
  let n = 0, item = null;
  for (const k of held) {
    const f = familyRow(tw, k), left = room.has(k.family) ? room.get(k.family) : f ? f.maxWeek - f.openedWeek : k.heldAll, use = Math.max(0, Math.min(left, k.heldAll));
    room.set(k.family, left - use);
    if (use && !item) item = k.item;
    n += use;
  }
  return { n, item };
});
const piecesOf = memo('factions', (cs) => { const f = factionOf(cs); return { n: f ? f.pieces.filter((p) => claimable(f, p)).length : 0 }; });
const freeTitlesOf = memo('titles', (cs) => ({ n: titlesOf(cs)?.rows.filter((r) => !r.held && r.price === 0 && r.have >= r.kills).length || 0 }));
const bossOf = (cs) => { const b = cs.read('world_boss'); return { n: b && Number.isSafeInteger(b.due) ? b.due : 0 }; };
const clanOf = (cs) => { const b = cs.read('clan_boss'), o = b && b.owed; return { n: o && Number.isSafeInteger(o.qty) ? o.qty : 0, item: o ? o.item : null }; };

/* the field as the newest of the heroes' copies holds it (farm-news.js: four heroes, four copies of one field) */
function cropsOf(heroes) {
  let at = -Infinity, field = null;
  for (const cs of heroes) { const f = farmFieldOf(cs), now = Date.parse(String(cs.read('now'))) || 0; if (f && now > at) { at = now; field = f; } }
  const ready = field ? [...field.plots.values()].filter((p) => p.ready) : [];
  return { n: ready.length, item: ready.length && CROPS[ready[0].crop] ? CROPS[ready[0].crop].prod : null };
}

/* the Premium daily reward, one of several to choose, so no one item pictures it; First Steps says one thing at a time */
const dailyReady = (cs) => { const d = dailyOf(cs, serverNowOf(cs)); return d && d.ready && !(questsOf(cs) || {}).step ? { n: 1 } : { n: 0 }; };

/* a finished quest; during First Steps the card itself holds the Claim */
const questsOwed = (cs) => { const q = questsOf(cs); return { n: q && !q.step ? q.open.filter((r) => claimHere(r) && !inTownOnly(r, [cs])).length : 0 }; };

/* kind -> its window, and `own`: a hero's own, read for each (the hero on screen first) */
const KINDS = Object.freeze([
  { id: 'daily', win: 'daily', all: (heroes) => dailyReady(heroes[0]) },
  { id: 'crops', win: 'farm', all: cropsOf },
  { id: 'boss', win: 'hunts', all: (heroes) => bossOf(heroes[0]) },
  { id: 'clan', win: 'clan', tab: 'boss', all: (heroes) => clanOf(heroes[0]) },
  { id: 'spoils', win: 'clan', tab: 'boss', all: (heroes) => ({ n: spoilsToClaim(heroes[0]) ? 1 : 0 }) },
  { id: 'keys', win: 'tower', tab: 'chest', own: (cs) => (outHunting(cs) ? null : keysOf(cs)) },
  { id: 'pieces', win: 'character', tab: 'faction', own: piecesOf },
  { id: 'titles', win: 'character', tab: 'titles', own: freeTitlesOf },
  { id: 'ultimate', win: 'talents', own: (cs) => ({ n: waitingUltimate(cs) ? 1 : 0 }) },
  { id: 'talents', win: 'talents', own: (cs) => ({ n: toPlace(cs) }) },
  { id: 'quests', win: 'quests', apart: true, all: (heroes) => questsOwed(heroes[0]) },
  { id: 'offers', win: 'market', tab: 'offers', social: (account) => { const v = offersOf(offersNow(account)); return v ? v.forYouTotal : 0; } },
  { id: 'friends', win: 'friends', social: (account) => (account.social && account.social.friends ? account.social.friends.incoming().length : 0) },
]);
/** The kinds the Tasks list holds under Ready Now: a thing to take (`apart`: it has its own part of the list). What another player asks stands on its own window's way alone. */
export const TAKEN = Object.freeze(KINDS.filter((k) => !k.social && !k.apart).map((k) => k.id));

export function readyOf(ctx) {
  const on = ctx.character, peers = ctx.peers ? ctx.peers() : [on];
  const heroes = [on, ...peers.filter((cs) => cs !== on)].filter((cs) => cs && cs.record);
  if (!heroes.length) return [];
  const shown = pathShows(peers, ctx.account), out = [];
  for (const k of KINDS) {
    if (!shown(k.win)) continue;
    const row = (slot, r) => ({ id: k.id, win: k.win, tab: k.tab || null, slot, n: r.n, item: r.item || null });
    if (k.own) {
      const cs = heroes.find((h) => (k.own(h) || { n: 0 }).n > 0);
      if (cs) out.push(row(cs.slot, k.own(cs)));
    } else {
      const r = k.social ? { n: ctx.account ? k.social(ctx.account) : 0 } : k.all(heroes);
      if (r.n > 0) out.push(row(null, r));
    }
  }
  return out;
}

export const marksFor = (ctx) => readyOf(ctx).filter((r) => r.slot === null || r.slot === ctx.character.slot);

const WORDS = Object.freeze({ crops: 'heroes.crops_ready', offers: 'shop.offer_alert_many' });
export const readyWords = (r) => (WORDS[r.id] ? t(WORDS[r.id], { count: r.n }) : t('shell.ready_' + r.id, { count: r.n }));

export const readyKey = (ctx) => readyOf(ctx).map((r) => [r.id, r.slot, r.n].join(':')).join();
