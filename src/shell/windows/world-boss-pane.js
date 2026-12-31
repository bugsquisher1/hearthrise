// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/world-boss-pane.js — THE WORLD BOSS, A PLAIN PANEL ON TOP OF THE HUNTS WINDOW (supabase/migrations/1562-world-boss.sql).
//
// The way in while the event has no screen of its own: his window, his health, this account's points, the three rewards, Enter and Claim.
// Everything is the server's `world_boss` section (src/session/world-boss.js), which is null while event_world_boss is off for the account, so
// the panel is not there at all. boss-door.js loads this module with the first section it sees; hunts.js runs its presses.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/boss.js';
import { text, prop, cls, attr, rows, element } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { whole, timeLeft, pct } from '../../render/format.js';
import { WORLD_BOSS, WORLD_BOSS_MARKS, WORLD_BOSS_BUFF } from '../../data/world-boss.js';
import { LIVE_EVENT_SHOWN } from '../../data/live-events.js';
import { trainingOf } from '../../data/training.js';
import { itemName, monsterName } from '../widgets/bits.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { partyMembershipOf, huntName } from '../../session/party-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { refusalWords } from '../intent-words.js';
import { doorHolds, stopAtDoor } from '../stop-jobs.js';
import { afterChoices } from '../hunt-after.js';
import { worldBossOf, enterWorldBoss, claimWorldBoss, settleBossEdge } from '../../session/world-boss.js';

const BUFF_PCT = dec(WORLD_BOSS_BUFF.damagePm / 10);

/* what holds Enter and can be ended from here has its press beside the reason, as at the Tower */
const STOPS = '<span class="hw-boss-stops" hidden>' + ['stop-training', 'stop-jobs'].map((act) => '<button type="button" class="hh-tool" data-hs-act="boss-' + act + '" hidden></button>').join('') + '</span>';

/* Three short rows, so the grounds below keep their room on a laptop (1366x768: the old column of lines left one ground on the list and cut the page's name):
   his name with the two presses at its end, the facts with his health, the three rewards side by side. */
export function worldBossHtml() {
  return '<section class="hw-boss" aria-label="' + t('boss.heading') + '"><header class="hw-boss-head"><h4 class="hw-boss-name"></h4><small class="hw-boss-kind"></small>'
    /* what the hero goes on to when his event closes the hunt (1801-world-boss-after.sql): the ground page's own choice, picked where he is entered */
    + '<label class="hw-boss-after"><span>' + t('away.when_ends') + '</span><select class="hh-select" data-hs-act="after"></select></label>'
    + '<small class="hw-boss-why" role="status"></small>' + STOPS + '<span class="hw-boss-go"><button type="button" class="hh-tool" data-hs-act="boss-claim">' + t('boss.claim') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="boss-enter">' + t('boss.enter') + '</button></span></header>'
    + '<dl class="hw-boss-rows"></dl>'
    + '<span class="hw-skill-bar hw-boss-bar" role="meter" aria-label="' + t('boss.health') + '" aria-valuemin="0" aria-valuemax="100"><i class="hw-skill-fill"></i></span>'
    + '<ul class="hw-boss-marks" aria-label="' + t('boss.rewards') + '"></ul></section>';
}

/** What a mark pays, in words, from the data: the damage buff and its days, the claw the first time, the cloak. Exported for tests. */
export function markWords(m, i) {
  const out = [];
  if (m.buffDays) out.push(t(i ? 'boss.buff_more' : 'boss.buff_line', { pct: BUFF_PCT, count: m.buffDays }));
  if (m.trophy) out.push(t('boss.first_time', { item: itemName(m.trophy) }));
  if (m.cloak) out.push(t('boss.cloak'));
  return out.join(', ');
}

/** HIS THREE WEEKS AWAY (played 2026-12-23: the finished event's points and rewards kept a third of the window over a hunt's page): with no window open or
    near (the plate's own week) and nothing to claim, the panel says where he comes and when, and no more. */
const awayLong = (b, now) => !b.live && b.due < 1 && !(b.nextMs !== null && b.nextMs - now <= LIVE_EVENT_SHOWN.nextDays * 86400000);

/* The label and value rows, in reading order. */
function factsOf(cs, b, ref) {
  const away = awayLong(b, ref);
  const left = b.pool ? b.pool.left / b.pool.size : null;
  /* driven off, he still pays points until the window ends (played 2026-12-23: "Defeated" beside a live Enter read as over) */
  const open = b.live && b.endsMs !== null, fell = open && !!b.pool && b.pool.fell;
  /* gone, with rewards left (played 2026-12-23: "Boss Health 24%" stood over an event that had ended): what is his and until when, nothing of the fight */
  const gone = !b.live && (b.points > 0 || b.due > 0);
  return [
    { id: 'level', l: t('boss.level'), v: String(b.minLevel) },
    fell ? null : open ? { id: 'ends', l: t('boss.ends'), v: timeLeft(b.endsMs - ref) } : b.nextMs !== null ? { id: 'starts', l: t('boss.starts'), v: timeLeft(b.nextMs - ref) } : null,
    left !== null && !away && !gone ? { id: 'health', l: t('boss.health'), v: b.pool.fell ? t('boss.defeated') : left > 0 && left < 0.01 ? '1%' : pct(left) } : null,
    !away ? { id: 'points', l: t('boss.points'), v: whole(b.points), tip: t('boss.points_tip') } : null,
    fell ? { id: 'until', l: t('boss.points_end'), v: timeLeft(b.endsMs - ref) } : null,
    gone && b.due > 0 && b.nextMs !== null ? { id: 'expire', l: t('boss.expire'), v: timeLeft(b.nextMs - ref) } : null,
    !away && !gone ? { id: 'loot', l: t('boss.loot'), v: t('boss.loot_none') } : null,
    /* played 2026-12-23: a Level 25 four spent 52,876 gp in 11 h 37 min in a room that pays no gold. His room asks nothing for them now (world-boss.js `freeSupplies`) */
    !away && !gone ? { id: 'supplies', l: t('boss.supplies'), v: t('boss.supplies_free') } : null,
    b.buffMs !== null && b.buffMs > ref ? { id: 'buff', l: t('boss.active_buff'), v: t('boss.active_until', { pct: BUFF_PCT, left: timeLeft(b.buffMs - ref) }) } : null,
  ].filter(Boolean);
}

const openHunt = (cs) => { const h = huntOf(cs); return h && !h.ended ? h.huntId : null; };

/** The hero an Enter goes through: a party of this account's own goes whichever of its heroes is on screen, as Start Hunt does; only a friend's party waits for its leader.
 *  `peers`: this account's heroes. */
export function goerOf(cs, peers) {
  const party = partyMembershipOf(cs);
  return !party || party.isLeader ? cs : (peers || []).find((p) => { const o = partyMembershipOf(p); return !!o && o.id === party.id && o.isLeader; }) || cs;
}

/** Why Enter is off and what ends it: { why, holds }. A member reads whose press it is; then every own hero out hunting, in training or at a job, by
    name (doorHolds; the server's answer was "Bryn is not ready", played 2026-12-23), a party still out, its Level. The server decides again. */
export function doorOf(cs, b, peers) {
  const only = (why) => ({ why, holds: [] }), party = partyMembershipOf(cs), lv = levelOf(cs), mine = openHunt(cs);
  if (party && !party.isLeader) return only(t(mine && !trainingOf(mine) ? 'boss.off_hunting' : 'boss.off_member'));
  const holds = doorHolds(cs, peers || []);
  if (holds.length) return { why: holds.map((x) => x.words).join(' '), holds };
  if (party && party.anyHunting) return only(refusalWords('party_hunting'));
  /* the server wants every seat at his Level, and `levelOf` is the Level's bar, not a number: read as one, this reason never showed at all */
  const under = lv && lv.level < b.minLevel ? { name: nameOf(cs) } : party ? party.seats.find((s) => s.level !== null && s.level < b.minLevel) : null;
  return only(under ? t('boss.off_level', { who: under.name || t('away.your_hero'), level: b.minLevel }) : '');
}

/* "When the hunt ends", the ground page's own select (hunt-after-pane.js) and its press: while he can be entered, since a hunt's plan is fixed at Enter. */
function patchPlan(box, cs, on, pending) {
  const host = box.querySelector('.hw-boss-after'), pick = host.querySelector('select'), c = on ? afterChoices(cs) : null;
  prop(host, 'hidden', !c);
  if (!c) return;
  rows(pick, c.options, { key: (o) => o.value, build: () => element(box.ownerDocument, '<option></option>'), patch: (el, o) => { prop(el, 'value', o.value); text(el, o.label); } });
  if (pick.value !== c.picked) pick.value = c.picked;
  prop(pick, 'disabled', pending);
  attr(host, 'title', c.note);   // what the choice costs, or why it waits in town
}

export function patchWorldBoss(host, ctx, v) {
  const cs = ctx.character, b = worldBossOf(cs);
  prop(host, 'hidden', !b);
  if (!b) return;
  settleBossEdge(cs);
  const clock = serverNowOf(cs), now = Number.isFinite(clock) ? clock : Date.now(), away = awayLong(b, now);
  const box = host.querySelector('.hw-boss');
  text(box.querySelector('.hw-boss-name'), monsterName(WORLD_BOSS.monster));
  text(box.querySelector('.hw-boss-kind'), t(b.rehearsal ? 'boss.rehearsal' : 'boss.heading') + ' · ' + huntName(WORLD_BOSS.hunt));
  rows(box.querySelector('.hw-boss-rows'), factsOf(cs, b, now), { key: (r) => r.id, build: () => element(box.ownerDocument, '<div><dt></dt><dd></dd></div>'),
    patch: (el, r) => { text(el.querySelector('dt'), r.l); text(el.querySelector('dd'), r.v); attr(el, 'title', r.tip || null); } });
  const bar = box.querySelector('.hw-boss-bar'), left = b.pool ? Math.ceil((100 * b.pool.left) / b.pool.size) : 0;
  prop(bar, 'hidden', away || !b.live || !b.pool || b.pool.fell);
  attr(bar, 'aria-valuenow', String(left));
  bar.firstElementChild.style.width = left + '%';
  const marks = b.rehearsal ? [{ mark: 0, none: true }] : away ? [] : b.marks;
  rows(box.querySelector('.hw-boss-marks'), marks, { key: (m) => m.mark, build: () => element(box.ownerDocument, '<li><b></b><span></span><small></small></li>'), patch: (li, m) => {
    const i = WORLD_BOSS_MARKS.findIndex((x) => x.mark === m.mark);
    text(li.querySelector('b'), m.none ? t('boss.rewards') : t('boss.at_points', { n: whole(m.points) }));
    text(li.querySelector('span'), m.none ? t('boss.no_rewards') : i < 0 ? '' : markWords(WORLD_BOSS_MARKS[i], i));
    text(li.querySelector('small'), m.none ? '' : m.claimed ? t('boss.claimed') : b.points >= m.points ? t('boss.ready') : '');
    cls(li, 'is-ready', !m.none && !m.claimed && b.points >= m.points);
  } });
  const { why, holds } = b.live ? doorOf(goerOf(cs, ctx.peers()), b, ctx.peers()) : { why: '', holds: [] }, enter = box.querySelector('[data-hs-act="boss-enter"]'), claim = box.querySelector('[data-hs-act="boss-claim"]');
  prop(enter, 'hidden', !b.live);
  prop(enter, 'disabled', !!why || v.pending);
  text(box.querySelector('.hw-boss-why'), why);
  patchPlan(box, cs, b.live && (!why || why === t('boss.off_member')), !!v.pending);   // a member picks its own too
  const stops = box.querySelector('.hw-boss-stops');
  for (const el of stops.children) {
    const hold = holds.find((x) => x.act && x.press && el.getAttribute('data-hs-act') === 'boss-' + x.act);
    prop(el, 'hidden', !hold);
    prop(el, 'disabled', !!v.pending);
    text(el, hold ? hold.press : '');
  }
  prop(stops, 'hidden', Array.from(stops.children).every((el) => el.hidden));
  prop(claim, 'hidden', b.due < 1);
  prop(claim, 'disabled', v.pending);
}

/* What a claim paid, from the answer: the pieces in Storage and the mark. */
function paidWords(r) {
  const p = (r && r.paid) || {}, items = Array.isArray(p.items) ? p.items.filter((x) => typeof x === 'string').map(itemName) : [];
  return [items.length ? t('boss.got', { items: items.join(', ') }) : '', p.buff_until ? t('boss.got_buff') : ''].filter(Boolean).join('. ');
}

/** The panel's presses; `run(send, busy, done)` is hunts.js's (its status line). True when the action was this panel's. */
export function actWorldBoss(ctx, action, repaint, run) {
  const cs = ctx.character;
  if (action === 'boss-stop-training' || action === 'boss-stop-jobs') { stopAtDoor(ctx, action.slice('boss-'.length), run); return true; }
  if (action !== 'boss-enter' && action !== 'boss-claim') return false;
  if (action === 'boss-enter') run((told) => enterWorldBoss(ctx.account, goerOf(cs, ctx.peers()), told), t('boss.entering'), () => '', true);
  else run(() => claimWorldBoss(ctx.account, cs), t('boss.claiming'), paidWords, false);
  repaint();
  return true;
}
