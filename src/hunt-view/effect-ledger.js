// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/effect-ledger.js — WHAT STANDS ON EACH HERO, FROM WHEN TO WHEN, AND WHAT LAID IT (display only).
//
// The new action bar shows the effects on the viewed hero (src/shell/widgets/iron-effects.js; owner 2026-12-23: "see when it procs", "hover
// should tell what the buff / negative effect is and source"). The live prediction (./live-engine.js) runs a swing AHEAD of the screen, so its
// world's own stacks would show an effect before the blow that sets it off. This keeps each one as a SPAN of server time, read at the instant
// shown. A span: { u, kind, id, from, to, ms, by, src, amt, pw, n }
//   kind     'status' (a statuses.js row on the hero), 'shield' (`amt` as it landed), 'free' (a worn Signature's free casts, `costs.ms`),
//            'clock' (a worn Signature's own wait before it can work again)
//   from,to  server ms; a shield's `to` is Infinity until it breaks. `ms` is its whole length, null for none
//   by       the hero or monster that laid it, by unit id; null for none
//   src      { k: 'signature' | 'ability' | 'monster', id } or null: the stack names no source, so it is read as it lands, off the cast of the same
//            instant or the one reaction of its layer that lays it. Never guessed: with two that could have, it is null
// PURE (no DOM, no clock, no dice). It reads the prediction's world and writes nothing to it (tests/hunt-live.mjs LV-FX).
// ════════════════════════════════════════════════════════════════════════
import { STATUSES } from '../data/statuses.js';
import { SIGNATURES } from '../data/signatures.js';
import { ABILITIES, heals, shells } from '../data/abilities.js';

/* how long a finished span is kept: past the look-ahead and the playback's delay */
const KEEP_MS = 20000;
const own = (o, k) => !!o && typeof k === 'string' && Object.hasOwn(o, k);
const isHero = (u) => !!u && u.side === 'hero';
const sigOf = (u) => (u && own(SIGNATURES, u.signature) ? SIGNATURES[u.signature] : null);
const readyAt = (u, k) => (u && u.cds && Number.isInteger(u.cds[k]) ? u.cds[k] : 0);

/** The wait of Signature `s` that belongs to its wearer whole (not one a target), in ms; null for one with none. */
export function clockOf(s) {
  if (!s) return null;
  const r = (s.reacts || []).find((x) => x.clockMs && x.per === undefined);
  return r ? r.clockMs : (s.costs && s.costs.clockMs) || (s.save && s.save.clockMs) || (s.gathers && s.gathers.clockMs) || null;
}

/* the reactions of `w` that could lay it: a status by its id, or a shield */
const reactsFor = (w, kind, id) => (w && Array.isArray(w.reacts) ? w.reacts : []).filter((r) => (kind === 'shield' ? r.do === 'shield' : r.status === id && r.do === 'boon'));
const castLays = (row, kind, id) => !!row && (kind === 'shield' ? shells(row) : row.selfStatus === id || (STATUSES[id].heals === true && heals(row)));

/* WHAT LAID IT (the header's src): `casts` the casts of the instant it landed */
function sourceOf(w, kind, id, casts) {
  if (!w) return null;
  if (!isHero(w)) return { k: 'monster', id: w.kind };
  const cast = casts.find((c) => c.u === w.id && castLays(ABILITIES[c.ability], kind, id));
  if (cast) return { k: 'ability', id: cast.ability };
  const ids = [...new Set(reactsFor(w, kind, id).filter((r) => r.sig === true).map((r) => r.id))];
  return ids.length === 1 && reactsFor(w, kind, id).length === reactsFor(w, kind, id).filter((r) => r.sig === true).length ? { k: 'signature', id: ids[0] } : null;
}

/* the length its layer gives it, for one that already stood when the prediction began */
const lengthOf = (w, id) => { const r = reactsFor(w, 'status', id); return r.length === 1 && r[0].ms ? r[0].ms : STATUSES[id].durationMs; };

const open = (book, u, kind, id, at) => book.findLast((x) => x.u === u && x.kind === kind && x.id === id && x.to > at);

/* THE STACKS as the swing left them at `at`: how long each has, and its strength; one that no event told of stood there before */
function readStacks(book, units, by, at) {
  for (const u of units) {
    const seen = new Map();
    for (const st of Array.isArray(u.statuses) ? u.statuses : []) {
      const row = own(STATUSES, st.s) ? STATUSES[st.s] : null;
      if (!row || row.ground || !(st.left > 0)) continue;
      const was = seen.get(st.s);
      if (!was) seen.set(st.s, { st, n: 1, amt: st.amt || 0 });
      else { was.n++; was.amt += st.amt || 0; if (st.left > was.st.left) was.st = st; }
    }
    for (const [id, { st, n, amt }] of seen) {
      const w = by.get(st.src) || null, to = at + st.left;
      let x = open(book, u.id, 'status', id, at);
      if (!x) {
        const ms = Math.max(st.left, lengthOf(w, id));
        x = { u: u.id, kind: 'status', id, from: to - ms, to, ms, by: null, src: sourceOf(w, 'status', id, []), amt: 0, pw: null, n };
        book.push(x);
      }
      Object.assign(x, { to, ms: Math.max(1, to - x.from), by: st.src ?? null, n, amt: amt || null, pw: Number.isInteger(st.pw) ? st.pw : null });
    }
    const held = open(book, u.id, 'shield', 'shield', at), pts = Math.floor(Number(u.shield) || 0);
    if (pts > 0 && !held) {
      const w = by.get(u.shieldBy) || null;
      book.push({ u: u.id, kind: 'shield', id: 'shield', from: at, to: Infinity, ms: null, by: w ? w.id : null, src: sourceOf(w, 'shield', 'shield', []), amt: pts, pw: null, n: 1 });
    } else if (!(pts > 0) && held) held.to = at;
  }
}

/* A WORN SIGNATURE'S TWO CLOCKS: its wait ('~r:<id>') and its free casts ('~w:<id>'), each the instant it ends on the hero's cooldowns */
function readClocks(book, units, at) {
  for (const u of units) {
    const s = sigOf(u);
    if (!s) continue;
    for (const [kind, key, ms] of [['clock', '~r:', clockOf(s)], ['free', '~w:', s.costs && s.costs.ms]]) {
      const to = ms ? readyAt(u, key + s.id) : 0;
      if (!(to > at - KEEP_MS) || book.some((x) => x.u === u.id && x.kind === kind && x.to === to)) continue;
      book.push({ u: u.id, kind, id: s.id, from: to - ms, to, ms, by: u.id, src: { k: 'signature', id: s.id }, amt: null, pw: null, n: 1 });
    }
  }
}

/** The book of a prediction that starts from `world` at server instant `at`. */
export function openEffects(world, at, was) {
  /* a start point put in the place of the one before knows no more than it did of what laid a stack: what stood then keeps its span */
  const book = (was || []).filter((x) => x.from <= at && x.to > at).map((x) => ({ ...x }));
  readWorld(book, world, at);
  return book;
}
function readWorld(book, world, at) {
  const all = world ? world.units : [], units = all.filter((u) => isHero(u) && u.alive === true), by = new Map(all.map((u) => [u.id, u]));
  readStacks(book, units, by, at);
  readClocks(book, units, at);
}

/** After one swing that ends at `at` and played `events`: `book` brought up to it, in place. `before`: the units as the swing found them. */
export function noteEffects(book, world, before, events, at) {
  const by = new Map([...(before || []), ...(world ? world.units : [])].map((u) => [u.id, u]));
  for (const ev of events) {
    const u = by.get(ev.t), kind = ev.type === 'shield' ? 'shield' : 'status', id = kind === 'shield' ? 'shield' : ev.status;
    if (!isHero(u) || !['status_on', 'status_off', 'shield', 'shield_break'].includes(ev.type)) continue;
    if (kind === 'status' && ev.type !== 'shield_break' && (!own(STATUSES, id) || STATUSES[id].ground)) continue;
    const was = open(book, u.id, ev.type === 'shield_break' ? 'shield' : kind, ev.type === 'shield_break' ? 'shield' : id, ev.atMs);
    if (was) was.to = ev.atMs;
    if (ev.type === 'status_off' || ev.type === 'shield_break') continue;
    const casts = events.filter((e) => e.type === 'cast' && e.atMs === ev.atMs);
    const st = kind === 'status' && Array.isArray(u.statuses) ? u.statuses.filter((x) => x.s === id).pop() : null;
    const w = kind === 'shield' ? by.get(ev.u) : st ? by.get(st.src) : layerOf(by, id, casts);
    const ms = kind === 'shield' ? null : lengthOf(w, id);
    book.push({ u: u.id, kind, id, from: ev.atMs, to: ms === null ? Infinity : ev.atMs + ms, ms, by: w ? w.id : null, src: sourceOf(w, kind, id, casts),
      amt: kind === 'shield' ? ev.amount : null, pw: null, n: 1, again: !!was });
  }
  /* one spent inside the swing was closed by its own event above; what stands now says how long it has */
  readWorld(book, world, at);
  for (let i = book.length - 1; i >= 0; i--) if (book[i].to < at - KEEP_MS) book.splice(i, 1);
}
/* the hero that laid a status already spent as the swing ended: the only one that could have */
function layerOf(by, id, casts) {
  const could = [...by.values()].filter((w) => isHero(w) && sourceOf(w, 'status', id, casts));
  return could.length === 1 ? could[0] : null;
}

/** What stands on hero `u` at server instant `t`: the spans, oldest kind first; its own Signature's wait among them. Pure. */
export const effectsAt = (book, u, t) => (book || []).filter((x) => x.u === u && x.from <= t && x.to > t);
