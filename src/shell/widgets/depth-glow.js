// src/shell/widgets/depth-glow.js — DEPTH ON THE HUNT PLATE (?ui=iron): a click opens the Book on Hunting Depth, over the hunt, and an account's
// first advance and first retreat light it for a moment (owner 2026-12-22: "just make the depth thing glow for a little bit and when you click on
// depth it brings you to the explanation"). Which two the account has seen is the coach's record (session/account-coach.js), so neither lights twice.
import { coachOf } from '../../session/account-coach.js';
import { gmOf } from '../../session/character-sections.js';
import { attr } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { SAFE_DEPTH } from '../../data/danger.js';
import { groundDangerOf } from '../../data/ground-danger.js';
import '../../data/text/late/depth.js';

export const GLOW_MS = 12800;
export const GLOWS = Object.freeze({ advance: 'depth_advance', retreat: 'depth_retreat' });

/** Which way the Depth moved in one hunt: 'advance' | 'retreat' | null. `was`: { key, depth } as last drawn, or null. Pure. */
export function depthMove(was, now) {
  if (!was || !now || was.key !== now.key || was.depth === now.depth) return null;
  return now.depth > was.depth ? 'advance' : 'retreat';
}

/** @type {WeakMap<Element, { cs: object, at: { key: string, depth: number } | null, timer: any }>} the plate -> the Depth it last drew */
const SEEN = new WeakMap();

/** The plate drew `depth` of hunt session `key` (null: nothing on the Depth scale). */
export function glowDepth(el, cs, key, depth) {
  let held = SEEN.get(el);
  if (!held || held.cs !== cs) { if (held) { clearTimeout(held.timer); attr(el, 'data-glow', null); } SEEN.set(el, held = { cs, at: null, timer: 0 }); }
  const now = key && depth ? { key, depth } : null, move = depthMove(held.at, now);
  if (!now || (held.at && held.at.key !== now.key)) { clearTimeout(held.timer); attr(el, 'data-glow', null); }
  held.at = now;
  const coach = move && !gmOf(cs) ? coachOf(cs) : null;
  if (!coach) return;
  /* the server's record first: a page that hasn't read it yet can't say this is the first time */
  Promise.resolve(coach.load()).then((ok) => {
    if (!ok || held !== SEEN.get(el) || !held.at || held.at.key !== key || !coach.mark('read', [GLOWS[move]])) return;
    clearTimeout(held.timer);
    attr(el, 'data-glow', move);
    held.timer = setTimeout(() => attr(el, 'data-glow', null), GLOW_MS);
  });
}

/** The fact on the plate, a press of its own. */
export const depthHtml = () => '<button type="button" class="ht-fact is-depth" data-hs-act="depth" title="' + t('hud.depth_open') + '"><span class="ht-k">' + t('hud.depth') + '</span><b class="ht-depth"></b></button>';

/** THE GROUND'S OWN DANGER beside the Depth, once the party stands past the last safe one (reviews, 2026-12-31: the fight never named it): { name, tip }, or null. Pure. */
export function dangerAt(hunt, depth) {
  const row = depth > SAFE_DEPTH ? groundDangerOf(hunt) : null;
  return row && { name: t('depth.danger_' + row.kind), tip: t('depth.danger_' + row.kind + '_tip', { s: row.afterS }) + '\n' + t('depth.danger_grows') };
}
export const dangerHtml = () => '<button type="button" class="ht-fact is-danger" data-hs-act="depth"><b class="ht-danger"></b></button>';
export function patchDanger(b, hunt, depth) {
  const d = dangerAt(hunt, depth), press = b.parentElement;
  if (b.textContent !== (d ? d.name : '')) b.textContent = d ? d.name : '';
  attr(press, 'title', d ? d.tip : null);
}

/** The press: the Book's own page on it (windows/book-iron/page-depth.js), never the Hunts window (owner 2026-12-23). Closed, the hunt is there again. */
export function openDepthGuide(ctx) {
  if (ctx.wm.goTo('wiki', { tab: 'grounds', find: 'depth' })) ctx.refresh('wiki');
}
