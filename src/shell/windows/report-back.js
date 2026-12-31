// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-back.js — WHAT A RETURN BROUGHT AND WHAT IS NEXT, under the Hunt Report's header (played 2026-12-29: after ten hours
// away and then one more, the report still told the eleven hours, and nothing said what that last hour had done).
//
//   SINCE LAST VISIT   XP Gained, Gold Collected, Kills and Rares Found between the last visit and this one, the party's sums. Left out where
//                      the header already says it (the whole hunt ran while the player was away) and where a hero's part is not known.
//   NEXT GOALS         the nearest Level, the quest rewards to claim, the hunt or hunting ground to go to, and the hunting task held.
// Only on a return (../return-report.js returnOf). Display and links only: every number is the difference of two server answers
// (../away-recap.js `facts`), a section's, or the ground's own data.
//
//   backHtml() · sinceOf(o) · levelGoal(list) · rewardGoal(cs) · patchBack(el, ctx, v)
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/character.js';
import '../../data/text/late/early.js';
import '../../data/text/late/ironhud.js';
import '../../data/text/late/quests.js';
import '../../data/text/late/tasks.js';
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { whole, gold, shortTime, MINUS } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf, skillsOf } from '../../session/item-sections.js';
import { analyzerOf, settingsOf } from '../../session/hunt-sections.js';
import { piecesOf, piecesFoundIn } from '../../session/piece-sections.js';
import { pathShows } from '../../session/path-sections.js';
import { toPlace } from '../../session/talent-sections.js';
import { rewardsReady } from '../../session/quest-sections.js';
import { tallyOf, heldOn, tallyLine } from '../../session/tally-sections.js';
import { AWAY_MIN_MS, ONE_SPAN_MS } from '../away-recap.js';
import { goneOf } from '../return-report.js';
import { barGroups, groupOffers } from '../bar-groups.js';
import { adviceOf, nextGroundFrom } from '../hunt-list.js';
import { nextPlace } from '../next-unlock.js';
import { outgrownNow } from '../back-in-town.js';
import { targetOf, gotoKey } from '../goto.js';
import { kindOf } from './report-kind.js';

const fin = Number.isFinite;
const by = (name, note) => [name, note].filter(Boolean).join(', ');
const signed = (v, say) => (v < 0 ? MINUS : v > 0 ? '+' : '') + say(Math.abs(v));

export const backHtml = () => '<div class="rp-back" hidden>' + [['since', 'early.rb_since'], ['next', 'early.rb_next']]
  .map(([k, title]) => '<section class="rb-' + k + '"><h4>' + t(title) + '</h4><dl></dl></section>').join('') + '</div>';

/**
 * What the absence brought the party, or null where that is not known or is the whole hunt: { xp, levels, coins, paid, kills }, `coins` and
 * `paid` null where the server's gold is not known. A hero that was not on screen left older numbers behind than the one that was (its record is read as it is
 * opened), so its difference reaches into the visit before (review 2026-12-31: Kills told the whole hunt, 288 of them seen before leaving): the fewest kills are
 * the true count, and where the others hold more, XP and gold are that one hero's, named in `of`. `lines`: one away line for each hero of the hunt, `ms`: how long the hunt has run. Pure.
 */
export function sinceOf({ lines, ms }) {
  if (!lines.length || lines.some((a) => !a || a.work || !a.session || !a.facts || a.facts.tookOver || !fin(a.facts.xp))) return null;
  const gone = lines.map(goneOf), least = Math.min(...gone);
  if (!(least > 0) || Math.max(...gone) - least >= ONE_SPAN_MS || !fin(ms) || ms - Math.max(...gone) < AWAY_MIN_MS) return null;
  const seen = lines.filter((a) => fin(a.facts.kills)).sort((a, b) => a.facts.kills - b.facts.kills), low = seen[0] || null, late = !!low && seen[seen.length - 1].facts.kills > low.facts.kills * 1.01 + 1;
  const f = (late ? [low] : lines).map((a) => a.facts), sum = (read) => f.reduce((n, x) => n + read(x), 0), paidFor = f.every((x) => fin(x.looted) && fin(x.paid));
  return { xp: sum((x) => x.xp), levels: sum((x) => (Number.isInteger(x.lvFrom) && Number.isInteger(x.lvTo) ? x.lvTo - x.lvFrom : 0)),
    coins: paidFor ? sum((x) => x.looted) : null, paid: paidFor ? sum((x) => x.paid) : null,
    kills: low ? low.facts.kills : 0, of: late ? low.facts.name || '' : '' };
}

/** The Level nearest to being reached: { name, level, ms, xp, alike }, by the time left where every hero has a rate, else by the XP left.
    `list`: [{ name, level, ms (null: no rate), xp }]. `alike`: every hero stands at one Level. Null for none. Pure. */
export function levelGoal(list) {
  if (!list.length) return null;
  const timed = list.every((x) => x.ms !== null), by = timed ? 'ms' : 'xp', top = list.slice().sort((a, b) => a[by] - b[by])[0];
  return { ...top, ms: timed ? top.ms : null, alike: list.every((x) => x.level === top.level) };
}

/* the most Rares seen for one return: one sold or put on the Market from this very report was still found */
const FOUND = new WeakMap();
function raresSince(el, heroes, lines) {
  const key = lines.map((a) => a.session + ':' + a.at).join(), n = lines.reduce((m, a) => {
    const o = heroes.find((x) => x.slot === a.slot), sealed = (piecesOf(o) || { sealed: [] }).sealed.filter((p) => p.session === a.session && p.foundBy === a.slot && p.atMs > a.at);
    return m + sealed.length + piecesFoundIn(o, a.session, a.at).length;
  }, 0), had = FOUND.get(el), most = had && had.key === key ? Math.max(had.n, n) : n;
  FOUND.set(el, { key, n: most });
  return most;
}

/* the hero's next Level as levelGoal reads it: a running hunt's time is the server's, less what has passed since */
function levelLeft(ctx, o, live) {
  const lv = levelOf(o), a = live ? analyzerOf(o) : null;
  if (!lv) return null;
  const ran = fin(o.receivedAt) ? Math.max(0, ctx.now() - o.receivedAt) : 0;
  return { name: nameOf(o), level: lv.level, xp: Math.max(0, lv.need - lv.into), ms: a && !a.ended && a.hero && a.hero.rated && a.nextLevelMs > 0 ? Math.max(60000, a.nextLevelMs - ran) : null };
}

/* the next place by Level: a ground's label holds its Level, the Tower's stands behind the name */
export const placeLine = (n) => ['place', n.ground ? t('early.nu_ground', { level: n.level }) : t('early.nu_place'), n.name, n.ground ? '' : t('early.rb_level', { level: n.level }), n.hunt ? targetOf({ kind: 'hunt', hunt: n.hunt }) : null];

/** The quest rewards to claim: those of a night's quests, an iron weapon among them, were seen only once the report was shut and the Tasks list opened (played 2026-12-30). */
export function rewardGoal(cs) {
  const count = rewardsReady(cs).length;
  return count ? ['quests', t('quests.quests'), t('quests.ready_n', { count }), '', targetOf({ kind: 'quests' })] : null;
}

/** How many abilities the hero on screen has and uses in no slot: a bar set by hand never fills itself, so a night's new ones went unused and unsaid (played
    2026-12-30: at Level 16 the first hero had one attack, its recruits three). They open Configure Action on a free slot. */
export function abilityGoal(cs) {
  const set = settingsOf(cs);
  if (!set) return null;
  const n = groupOffers(barGroups(set.slots, set.role).groups, set.slots, set.discipline, skillsOf(cs)).reduce((m, g) => m + g.add.length, 0);
  return n ? ['bar', t('early.rb_abilities'), whole(n), '', { win: 'configure-action', tab: null, find: null }] : null;
}

/** The Talent Points the hero on screen has to place by hand (new player review 2026-12-30: seven waited unsaid). They open Talents. */
export function talentGoal(cs) {
  const count = toPlace(cs);
  return count ? ['talents', t('character.points', { count }), whole(count), '', { win: 'talents', tab: null, find: null }] : null;
}

/* where to hunt next: the one recommendation when it is another ground than this, else the next ground (or the Tower) by Level */
function placeGoal(cs, hunt) {
  const best = nextGroundFrom(hunt, adviceOf(cs)), next = best ? null : nextPlace((levelOf(cs) || {}).level, hunt);
  if (best) return ['place', t('tasks.hunt'), best.name, '', targetOf({ kind: 'hunt', hunt: best.hunt })];
  return next && placeLine(next);
}

/* the task this hunt counts for, else another one held; with none, the board, while it still pays today */
function taskGoal(ctx, cs, hunt, full) {
  const tally = tallyOf(cs), board = { win: 'tally', tab: null, find: null };
  if (!tally || !pathShows(ctx.peers(), ctx.account)('tally')) return null;
  const held = heldOn(tally, hunt).concat(tally.held), h = held.find((x) => !x.done) || held[0];
  return h ? ['task', t('tasks.hunting'), tallyLine(h), '', board] : !full && tally.paidToday < tally.perDay ? ['task', t('tasks.hunting'), t('tasks.board'), '', board] : null;
}

/** Paint the band. `ret` returnOf's answer (null: no return), `cur` the card told, `cards` the hunt's by hero slot, `heroes` the account's, `first` the
    first hunt of all (its recruits lead), `way` whether the stage already draws where to go next. */
export function patchBack(el, ctx, { ret, cur, cards, heroes, first, way }) {
  const on = !!ret && !!cur && kindOf(cur) !== 'train', cs = ctx.character;
  let since = [], next = [];
  if (on) {
    const own = heroes.filter((o) => cards.has(o.slot)), lines = own.map((o) => ret.list.find((a) => a.slot === o.slot)), s = sinceOf({ lines, ms: cur.ms }), many = own.length > 1;
    if (s) {
      const rares = raresSince(el, heroes, lines);
      since = [['xp', t(s.xp < 0 ? 'early.wb_net_xp' : 'summary.ir_fig_xp'), signed(s.xp, whole), by(s.of, s.levels > 0 ? t(many && !s.of ? 'summary.rp_party_levels' : 'summary.rp_levels', { count: s.levels }) : '')],
        s.coins !== null ? ['gold', t('ironhud.gold'), signed(s.coins, gold), by(s.of, s.paid > 0 ? t('early.rb_cost', { gold: gold(s.paid) }) : '')] : null,
        s.kills > 0 ? ['kills', t('summary.fig_kills'), whole(s.kills), ''] : null,
        rares > 0 ? ['rares', t('early.rb_rares'), whole(rares), ''] : null];
    }
    if (!first) {
      const bar = abilityGoal(cs), points = talentGoal(cs), goal = levelGoal(own.map((o) => levelLeft(ctx, o, !!cur.live)).filter(Boolean));
      next = [goal ? ['level', t('ironhud.next_level'), goal.ms !== null ? shortTime(goal.ms) : whole(goal.xp) + ' XP', [goal.alike ? '' : goal.name, t('early.rb_level', { level: goal.level + 1 })].filter(Boolean).join(', ')] : null,
        rewardGoal(cs), bar, points, way || (cur.live && outgrownNow(cs)) ? null : placeGoal(cs, cur.hunt), taskGoal(ctx, cs, cur.hunt, !!(bar || points))];   // an empty board gives its place to new abilities and points; the ground to move on to is in the foot already, and twice took the goals a second line
    }
  }
  since = since.filter(Boolean); next = next.filter(Boolean);
  prop(el, 'hidden', !since.length && !next.length);
  for (const [k, list] of /** @type {[string, any[]][]} */ ([['since', since], ['next', next]])) {
    const box = el.querySelector('.rb-' + k);
    prop(box, 'hidden', !list.length);
    rows(box.querySelector('dl'), /** @type {any[]} */ (list), { key: (f) => f[0] + (f[4] ? ':go' : ''), build: (f) => element(ctx.doc, '<div data-k="' + f[0] + '"><dt></dt><dd>' + (f[4] ? '<button type="button" class="rb-go"></button>' : '<b></b>') + '</dd><dd class="rp-sub"></dd></div>'),
      patch: (li, f) => {
        const v = li.children[1].firstElementChild;
        text(li.firstElementChild, f[1]); text(v, f[2]); text(li.lastElementChild, f[3]);
        if (f[4]) attr(v, 'data-hs-goto', gotoKey(f[4]));
        cls(v, 'is-gold', f[0] === 'rares');
      } });
  }
}
