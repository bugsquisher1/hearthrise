// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/trophies.js — THE HOUSE'S TROPHIES (?ui=iron): a framed likeness of every creature a hero of the account has brought
// to the Bestiary's highest rank, Nemesis (owner-approved 2026-12-22). They are looks alone and change no number.
//
//   trophiesOf(ctx, again)     [{ id, level, kills }], the highest Level first, from the server's own kill counts (../hunt-log.js); empty until it
//                              has answered. Kills count for each hero apart, as the Bestiary's ranks do: a party's four are never added together
//   wallHtml / paintWall       the counter's panel: all of them on an oak wall, each a link to its page in the Bestiary; ./trophy-art.js draws the wood and the frames
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS, monsterLevelOf } from '../../../data/monsters.js';
import { MASTERY, masteryRank } from '../../../data/mastery.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { huntLog } from '../hunt-log.js';
import { isMet } from '../../monster-facts.js';
import { gotoAttr, factsTarget } from '../../goto.js';
import { monsterName } from '../../widgets/bits.js';
import { pxCanvas } from './brush.js';
import { trophyPicture, oak } from './trophy-art.js';

/** The account's trophies; `again` runs once a new answer is in. */
export function trophiesOf(ctx, again) {
  const log = huntLog(ctx, again), best = new Map();
  for (const mine of Object.values(log ? log.kills : {})) for (const [id, n] of Object.entries(mine)) if (n > (best.get(id) || 0)) best.set(id, n);
  return [...best].filter(([id, n]) => MONSTERS[id] && masteryRank(id, n) >= MASTERY.length && isMet(id)).map(([id, kills]) => ({ id, kills, level: monsterLevelOf(MONSTERS[id]) }))
    .sort((a, b) => b.level - a.level || b.kills - a.kills);
}

/* ── THE COUNTER'S WALL ── */
const FRAME = Object.freeze([41, 47]);
export const wallHtml = (list) => '<div class="ti-trophies"><i class="ti-oak"></i>' + list.map((o) => '<span data-hs-act="trophy" data-id="' + esc(o.id) + '"><button type="button" class="ti-trophy"' + gotoAttr(factsTarget(o.id))
  + '><i data-head="' + esc(o.id) + '"></i><b>' + esc(monsterName(o.id)) + '</b></button></span>').join('') + '</div>';

/** Draw what wallHtml left room for; done again only when `sig` or the panel's size changed. */
export function paintWall(host, sig) {
  const wall = host.querySelector('.ti-trophies');
  if (!wall || !wall.clientWidth) return;
  for (const i of wall.querySelectorAll('[data-head]:empty')) i.replaceChildren(trophyPicture(i.getAttribute('data-head'), ...FRAME));
  /* the frames give each row its height, so the boards and the rails are cut after them */
  const w = wall.clientWidth >> 1, h = wall.clientHeight >> 1, key = [sig, w, h].join('x');
  if (wall.getAttribute('data-sig') === key) return;
  wall.setAttribute('data-sig', key);
  const rails = new Set([...wall.querySelectorAll('.ti-trophy')].map((b) => b.offsetTop >> 1));
  wall.querySelector('.ti-oak').replaceChildren(pxCanvas(w, h, (r) => oak(r, w, h, rails)));
}
