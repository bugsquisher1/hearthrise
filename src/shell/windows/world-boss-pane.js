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
import { whole, localWhen, pct } from '../../render/format.js';
import { WORLD_BOSS, WORLD_BOSS_MARKS, WORLD_BOSS_BUFF } from '../../data/world-boss.js';
import { LIVE_EVENT_SHOWN } from '../../data/live-events.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { itemName, monsterName } from '../widgets/bits.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { afterChoices } from '../hunt-after.js';
import { worldBossOf, enterWorldBoss, claimWorldBoss, settleBossEdge } from '../../session/world-boss.js';

const BUFF_PCT = dec(WORLD_BOSS_BUFF.damagePm / 10);

/* Three short rows, so the grounds below keep their room on a laptop (1366x768: the old column of lines left one ground on the list and cut the page's name):
   his name with the two presses at its end, the facts with his health, the three rewards side by side. */
export function worldBossHtml() {
  return '<section class="hw-boss" aria-label="' + t('boss.heading') + '"><header class="hw-boss-head"><h4 class="hw-boss-name"></h4><small class="hw-boss-kind"></small>'
    + '<small class="hw-boss-why" role="status"></small><button type="button" class="hh-tool" data-hs-act="boss-claim">' + t('boss.claim') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="boss-enter">' + t('boss.enter') + '</button></header>'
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
  /* what the hero goes on to when his event closes the hunt (1801-world-boss-after.sql): the choice each ground's page sets */
  const after = b.live ? afterChoices(cs) : null, plan = after && after.options.find((o) => o.value === after.picked);
  return [
    { id: 'location', l: t('boss.location'), v: (HUNT_INDEX[WORLD_BOSS.hunt] || {}).name },
    { id: 'level', l: t('boss.level'), v: String(b.minLevel) },
    b.live && b.endsMs !== null ? { id: 'ends', l: t('boss.ends'), v: localWhen(b.endsMs, ref) } : b.nextMs !== null ? { id: 'starts', l: t('boss.starts'), v: localWhen(b.nextMs, ref) } : null,
    left !== null && !away ? { id: 'health', l: t('boss.health'), v: b.pool.fell ? t('boss.defeated') : left > 0 && left < 0.01 ? '1%' : pct(left) } : null,
    !away ? { id: 'points', l: t('boss.points'), v: whole(b.points) } : null,
    !away ? { id: 'loot', l: t('boss.loot'), v: t('boss.loot_none') } : null,
    plan ? { id: 'after', l: t('away.when_ends'), v: plan.label } : null,
    b.buffMs !== null && b.buffMs > ref ? { id: 'buff', l: t('boss.active_buff'), v: t('boss.active_until', { pct: BUFF_PCT, at: localWhen(b.buffMs, ref) }) } : null,
  ].filter(Boolean);
}

/** Why Enter is off, or '': the hero's own hunt, a party's member, its Level. The server decides again. */
function offWhy(cs, b) {
  const h = huntOf(cs), party = partyMembershipOf(cs), lv = levelOf(cs);
  if (h && !h.ended) return t('boss.off_hunting');
  if (party && !party.isLeader) return t('boss.off_member');
  return Number.isInteger(lv) && lv < b.minLevel ? t('boss.off_level') : '';
}

export function patchWorldBoss(host, ctx, v) {
  const cs = ctx.character, b = worldBossOf(cs);
  prop(host, 'hidden', !b);
  if (!b) return;
  settleBossEdge(cs);
  const clock = serverNowOf(cs), now = Number.isFinite(clock) ? clock : Date.now(), away = awayLong(b, now);
  const box = host.querySelector('.hw-boss');
  text(box.querySelector('.hw-boss-name'), monsterName(WORLD_BOSS.monster));
  text(box.querySelector('.hw-boss-kind'), t(b.rehearsal ? 'boss.rehearsal' : 'boss.heading'));
  rows(box.querySelector('.hw-boss-rows'), factsOf(cs, b, now), { key: (r) => r.id, build: () => element(box.ownerDocument, '<div><dt></dt><dd></dd></div>'),
    patch: (el, r) => { text(el.querySelector('dt'), r.l); text(el.querySelector('dd'), r.v); } });
  const bar = box.querySelector('.hw-boss-bar'), left = b.pool ? Math.ceil((100 * b.pool.left) / b.pool.size) : 0;
  prop(bar, 'hidden', away || !b.pool || b.pool.fell);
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
  const why = b.live ? offWhy(cs, b) : '', enter = box.querySelector('[data-hs-act="boss-enter"]'), claim = box.querySelector('[data-hs-act="boss-claim"]');
  prop(enter, 'hidden', !b.live);
  prop(enter, 'disabled', !!why || v.pending);
  text(box.querySelector('.hw-boss-why'), why);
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
  if (action !== 'boss-enter' && action !== 'boss-claim') return false;
  const cs = ctx.character;
  if (action === 'boss-enter') run(() => enterWorldBoss(ctx.account, cs), t('boss.entering'), () => '', true);
  else run(() => claimWorldBoss(ctx.account, cs), t('boss.claiming'), paidWords, false);
  repaint();
  return true;
}
