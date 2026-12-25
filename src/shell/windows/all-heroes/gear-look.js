// PROTOTYPE (thread "Make gear easier to tell apart"): the marks and groups of three looks. localStorage gear-look = a | b | c, else today's.
import { ITEMS } from '../../../data/items.js';
import { CUT_OF, baseOfCut } from '../../../data/gear-cuts.js';
import { itemLevelOf } from '../../../core/hunt/danger.js';
import { judgeFor, keepsOf } from '../../loot-for.js';
import { rowsFor } from '../../item-verdicts.js';
import { itemOf } from '../../item-verdicts.js';
import { bagOf, bankOf, equipmentOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { freePiecesOf, storedPiecesOf } from '../../../session/piece-sections.js';
import { rowNeed } from '../../gear-gate.js';
import { paintHead } from '../../hero-face.js';
import { heroesOf, WORN_ORDER } from './state.js';

export const look = () => { try { return localStorage.getItem('gear-look') || ''; } catch (e) { return ''; } };
const gear = (id) => { const it = ITEMS[id]; return !!it && !!it.slot && it.slot !== 'ammo'; };
export const levelOfIt = (x) => (x.piece ? itemOf(x.piece).il : gear(x.id) ? itemLevelOf(ITEMS[x.id]) : 0);
const slotAt = (id) => { const s = (ITEMS[id] || {}).slot, i = WORN_ORDER.findIndex((k) => k === s || k.replace(/\d$/, '') === s); return i < 0 ? 99 : i; };

let memo = null;
/* who each piece of the account is the best upgrade for, a slot of a hero once */
function bests(ctx) {
  const heroes = heroesOf(ctx), key = JSON.stringify(heroes.map((h) => [equipmentOf(h), bagOf(h), (levelOf(h) || {}).level])) + JSON.stringify(bankOf(ctx.character));
  if (memo && memo.key === key) return memo.map;
  const ids = new Set(heroes.flatMap((h) => (bagOf(h) || []).map((r) => r.id)).concat((bankOf(ctx.character) || []).map((r) => r.id)).filter(gear)), map = new Map(), top = new Map();
  for (const h of heroes) for (const id of ids) {
    const j = judgeFor(h, id);
    if (!j || j.verdict !== 'upgrade') continue;
    const at = h.slot + ':' + j.slot, had = top.get(at);
    if (!had || itemLevelOf(ITEMS[id]) > itemLevelOf(ITEMS[had.id])) top.set(at, { id, h });
  }
  for (const { id, h } of top.values()) map.set(id, (map.get(id) || []).concat(h));
  memo = { key, map };
  return map;
}
/** up: the hero it is the best upgrade for; use: up | keep | spare */
export function readOf(ctx, cs, x) {
  if (x.eq) return { il: levelOfIt(x), use: null, up: null, short: false };
  const il = levelOfIt(x);
  if (x.piece) { const r = rowsFor(x.piece, heroesOf(ctx)).find((y) => y.verdict === 'best'); return { il, use: r ? 'who' : 'keep', up: r ? r.hero.cs : null }; }
  if (!gear(x.id)) return { il: 0, use: null, up: null };
  const heroes = heroesOf(ctx), short = heroes.every((h) => rowNeed(h, x.id)), up = bests(ctx).get(x.id) || [], mine = cs && up.includes(cs) ? cs : up[0] || null;
  if (mine) return { il, use: mine === cs ? 'up' : 'who', up: mine, short };
  const own = cs ? judgeFor(cs, x.id) : null, any = !cs && heroes.some((h) => ['sidegrade', 'later'].includes((judgeFor(h, x.id) || {}).verdict));
  const keep = cs ? (own && own.verdict !== 'upgrade' && keepsOf(cs, bagOf(cs) || [], heroes).has(x.id)) : any;
  return { il, use: keep ? 'keep' : 'spare', up: null, short };
}
/** The marks over a square. */
export function marksHtml(ctx, cs, x) {
  const r = readOf(ctx, cs, x), cut = !x.piece && CUT_OF[x.id];
  return { r, base: cut ? baseOfCut(x.id) : null, html: (r.il ? '<b class="gl-il' + (x.need || r.short ? ' is-short' : cut && cut.cut === 'fine' ? ' is-fine' : '') + '">' + r.il + '</b>' : '')
    + (cut && cut.cut !== 'fine' ? '<i class="gl-cut" style="background-image:url(assets/icons-bundle/pixel/items/' + x.id + '.png)"></i>' : '')
    + (r.up ? (r.up === cs ? '<i class="gl-up"></i>' : '<canvas class="gl-who" width="32" height="32" data-who="' + r.up.slot + '"></canvas>') : '') };
}
export function faces(root, ctx) {
  for (const c of root.querySelectorAll('canvas.gl-who')) { const h = heroesOf(ctx).find((y) => String(y.slot) === c.getAttribute('data-who')); if (h) paintHead(ctx.doc, c, h, 16); }
}
const USE = { up: 0, who: 1, keep: 2, spare: 3 };
/** Slot by slot, the best first. */
export const bySlot = (list) => list.slice().sort((a, b) => Number(!gear(a.id)) - Number(!gear(b.id)) || slotAt(a.id) - slotAt(b.id) || (gear(a.id) ? levelOfIt(b) - levelOfIt(a) : 0));
/** [[group, list]] of a bag: up, keep, spare, then what is no gear. */
export function groups(ctx, cs, list) {
  const out = [[], [], [], [], []];
  for (const r of bySlot(list)) out[USE[readOf(ctx, cs, r).use] ?? 4].push(r);
  return out;
}
export const slotOf = (id) => { const s = (ITEMS[id] || {}).slot; return s; };
export { gear, storedPiecesOf, freePiecesOf };
/** Storage: what a hero can use first. */
export const byUse = (ctx, list) => groups(ctx, null, list).flat();
const pic = (id, x) => '<span class="ik-sock">' + '<img class="hh-icon" src="assets/icons-bundle/pixel/items/' + id + '.png" alt="">' + x + '</span>';
export const keyHtml = (ctx) => { const h = heroesOf(ctx)[3] || heroesOf(ctx)[0]; return '<div class="gl-key">'
  + pic('steel_boots', '<b class="gl-il">40</b>') + '<span>Item Level</span>' + pic('steel_boots', '<b class="gl-il is-fine">43</b>') + '<span>Fine: 3 Item Levels Higher</span>'
  + pic('steel_boots', '<i class="gl-up"></i>') + '<span>Upgrade for This Hero</span>' + pic('scholar_boots', '<canvas class="gl-who" width="32" height="32" data-who="' + h.slot + '"></canvas>') + '<span>Upgrade for Another Hero</span>'
  + pic('steel_boots', '<i class="gl-cut" style="background-image:url(assets/icons-bundle/pixel/items/steel_boots_reinforced.png)"></i>') + '<span>Reinforced: More Armor</span>'
  + pic('steel_boots', '<i class="gl-cut" style="background-image:url(assets/icons-bundle/pixel/items/steel_boots_fitted.png)"></i>') + '<span>Fitted: More Accuracy</span>'
  + '</div>'; };
/** The same marks on another window's sockets, for the pictures. */
globalThis.__marks = (sel, own = true) => {
  const ctx = globalThis.__ctx, cs = own ? ctx.character : null; let n = 0;
  for (const el of document.querySelectorAll(sel)) {
    const id = el.getAttribute('data-item') || el.getAttribute('data-good')?.replace('item:', ''), pid = (el.outerHTML.match(/data-piece="([^"]+)"/) || el.outerHTML.match(/piece:([0-9a-f-]{30,})/) || [])[1];
    const piece = freePiecesOf(ctx.character).concat(storedPiecesOf(ctx.character)).find((q) => q.id === pid) || null;
    if (!ITEMS[id] && !piece) continue;
    const m = marksHtml(ctx, cs, { id: piece ? piece.base : id, piece, eq: el.matches('.is-eq') });
    if (!m.html) continue;
    n++;
    if (m.base) { const img = el.querySelector('img'); if (img) img.src = img.src.replace(id, m.base); }
    if (m.r.use) el.classList.add('is-gl-' + m.r.use);
    el.classList.add('gl-on'); el.insertAdjacentHTML('beforeend', m.html);
    const q = el.querySelector('.ik-q, .hw-count'); if (q && q.textContent && !/^×/.test(q.textContent)) q.textContent = '×' + q.textContent;
  }
  faces(document, ctx);
  return n;
};
