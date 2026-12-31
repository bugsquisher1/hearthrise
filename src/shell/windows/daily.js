// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/daily.js — THE PREMIUM DAILY REWARD: FEED THE HEARTH (Tyler 2026-12-29, "can't we make daily rewards for logging in a little more fun", and the
// pick of this version from three pictures).
//
//   The Hearth  the Great Hearth's own fire (town-iron/havora-scene.js). A reward picked burns in its flame's color; claimed, the fire flares and the reward rises
//               out of it, and stays there until the next day
//   The choice  the day's three (four training weapons on day 1), each lit by its flame. One is picked, then the press
//   The pup     the wolf pup by the fire (../../data/pup.js), its name, and the rewards claimed of those its next size takes. The first reward brings it
//   The week    seven days: the ones taken are burnt in, this one is lit, and day 7 shows its key. A day's own rewards are in its hover
// Opened from the menu, or from Ready Now in the Tasks list while one waits (../ready-marks.js); it never opens by itself. What is next, whether today is
// taken and what was paid are the `daily` section's (session/daily-reward.js); the choice is this page's until the press sends it.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/daily.js';
import { DAILY_REWARDS, dailyGives } from '../../data/daily-rewards.js';
import { PUP, pupAt } from '../../data/pup.js';
import { pupOf } from '../../session/hero-look.js';
import { claimDaily, dailyOf } from '../../session/daily-reward.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { resetWords } from '../../session/tally-sections.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { attr, cls, markup, prop, text } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { runIntent } from '../intent-words.js';
import { itemIconHtml, itemNameFor } from '../widgets/bits.js';
import { paintScene } from './town-iron/frame.js';
import { drawHearth, drawPup } from './town-iron/havora-scene.js';

/* `pick`: the choice made for reward `n`; `lit`: the reward this page has just claimed, whose fire flares once */
const SC = { pending: false, msg: '', pick: '', n: 0, lit: 0 };
const named = (g) => (g.qty > 1 ? whole(g.qty) + '\u00a0' : '') + itemNameFor(g.item, g.qty);
/* a page this low draws the fire beside the choices, one this narrow stacks them (../../styles/daily.css) */
const SHORT_PX = 720, NARROW_PX = 540, TALL_PX = 900, WEEK_PX = 650;   // from the last two, the week pictures its days: seven across, three icons each
/* a training weapon's card leaves its hours to the hover: four stand side by side */
const cardName = (g) => named(g).replace(/\s*\([^)]*\)$/, '');
/* the choice of the last day pictured on the strip: the key, the one thing no other day gives */
const PRIZE = 'marsh';

export const renderDaily = () => '<div class="dr"><div class="dr-scene"><div class="dr-fire" aria-hidden="true"></div><div class="dr-pup"></div><div class="dr-won" role="status"></div></div>'
  + '<div class="dr-picks" role="group"></div><div class="dr-foot"><ol class="dr-week"></ol><span class="dr-when"></span>'
  + '<button type="button" class="hw-primary is-on" data-hs-act="daily-claim"></button></div><p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';

/* the size the pup has, the one it grows to, and how far along it is; before the first reward, the pup that reward brings */
function pupHtml(stage, had) {
  const is = pupAt(stage), next = PUP.find((p) => p.stage === (stage || 0) + 1), name = (p) => t('daily.pup_' + p.stage);
  const tip = [next ? t('daily.pup_claimed') + ' ' + had + ' / ' + next.from : '', is && next ? t('daily.pup_next') + ' ' + name(next) : '', t('daily.pup_follows')].filter(Boolean).join('\n');
  return '<div title="' + esc(tip) + '"><b>' + esc(name(is || next)) + '</b>' + (next ? '<span>' + had + ' / ' + next.from + '</span><i style="--at:' + Math.min(100, Math.floor(100 * had / next.from)) + '%"></i>' : '') + '</div>';
}

const pickHtml = (ctx, g) => '<button type="button" class="dr-pick" data-hs-act="daily-pick" data-pick="' + g.pick + '" data-flame="' + g.pick + '" title="' + esc(named(g)) + '" aria-pressed="' + (SC.pick === g.pick) + '"' + (SC.pending ? ' disabled' : '') + '>'
  + itemIconHtml(ctx.glyphs, g.item) + '<span>' + esc(cardName(g)) + '</span></button>';

function dayHtml(ctx, row, day, ready, level) {
  const gives = dailyGives(row, level), taken = row.day < day || (row.day === day && !ready), on = row.day === day && ready, last = row.day === DAILY_REWARDS.length;
  const name = t('daily.day', { n: row.day });
  return '<li class="dr-day' + (taken ? ' is-taken' : on ? ' is-now' : '') + (last ? ' is-last' : '') + '" title="' + esc(gives.map(named).join('\n')) + '" aria-label="' + esc(name + (taken ? ', ' + t('daily.claimed') : '')) + '"' + (on ? ' aria-current="step"' : '') + '>'
    + (last ? '<span class="dr-one">' + itemIconHtml(ctx.glyphs, gives.find((g) => g.pick === PRIZE).item) + '</span>' : '') + '<i class="dr-no">' + (last ? esc(name) : row.day) + '</i>'
    + '<b>' + esc(name) + '</b><span class="dr-all" data-n="' + gives.length + '">' + gives.map((g) => itemIconHtml(ctx.glyphs, g.item)).join('') + '</span></li>';
}

renderDaily.patch = function patchDaily(body, ctx) {
  const root = body.querySelector('.dr'), now = serverNowOf(ctx.character) ?? Date.now(), d = dailyOf(ctx.character, now);
  /* switched off, or Premium ran out, while it stood open */
  if (!d) { queueMicrotask(() => ctx.wm.close('daily')); return; }
  if (SC.n !== d.n) { SC.n = d.n; SC.pick = ''; }
  const h = huntOf(ctx.character), out = !!h && !h.ended, won = d.ready ? null : d.last, of = DAILY_REWARDS.length, day = d.ready ? d.day : (d.day + of - 2) % of + 1;
  const pup = pupOf(ctx.character), size = pup && pup.stage;
  const flare = !!won && SC.lit === d.n - 1, flame = won ? won.pick : SC.pick || null;
  cls(root, 'is-claimed', !d.ready);
  const view = ctx.doc.defaultView, short = view.innerHeight <= SHORT_PX && view.innerWidth > NARROW_PX;
  cls(root, 'is-short', short); cls(root, 'is-tall', view.innerHeight >= TALL_PX && root.clientWidth >= WEEK_PX); cls(root, 'is-tight', short || view.innerWidth <= NARROW_PX);
  const fire = root.querySelector('.dr-fire'), prize = root.querySelector('.dr-won');
  paintScene(ctx.doc, fire, 'hearth', [fire.clientWidth, fire.clientHeight, flame, won ? d.n : '', size].join(), (box) => {
    drawHearth(box, flame, flare, true); if (size) drawPup(box, pupAt(size).sprite, flare && pupAt(size).from === d.n - 1); SC.lit = 0;
  });
  markup(root.querySelector('.dr-pup'), pupHtml(size, d.n - 1));
  prop(prize, 'hidden', !won); if (flare) cls(prize, 'is-new', true); else if (!won) cls(prize, 'is-new', false);
  markup(prize, won ? itemIconHtml(ctx.glyphs, won.item) + '<b>' + esc(named(won)) + '</b>' : '');
  const picks = root.querySelector('.dr-picks');
  prop(picks, 'hidden', !d.ready); attr(picks, 'aria-label', t('daily.choose')); attr(picks, 'data-n', String(d.gives.length));
  markup(picks, d.ready ? d.gives.map((g) => pickHtml(ctx, g)).join('') : '');
  markup(root.querySelector('.dr-week'), DAILY_REWARDS.map((row) => dayHtml(ctx, row, day, d.ready, d.level)).join(''));
  text(root.querySelector('.dr-when'), d.ready ? (SC.pick ? (out ? t('daily.storage') : '') : t('daily.choose')) : t('daily.next') + ' ' + resetWords(d.endsAt, now));
  const go = root.querySelector('[data-hs-act="daily-claim"]');
  prop(go, 'hidden', !d.ready); text(go, t('daily.light')); prop(go, 'disabled', SC.pending || !d.ready || !SC.pick); attr(go, 'title', SC.pick ? null : t('daily.choose'));
  text(root.querySelector('.hh-intent-msg'), SC.msg);
};

renderDaily.act = function actDaily(ctx, body, action, ev, el) {
  if (ev.type !== 'click' || (action !== 'daily-claim' && action !== 'daily-pick')) return false;
  const cs = ctx.character, d = dailyOf(cs, serverNowOf(cs)), repaint = () => ctx.refresh('daily');
  if (SC.pending || !d || !d.ready) return true;
  if (action === 'daily-pick') { SC.pick = el.getAttribute('data-pick'); SC.msg = ''; repaint(); return true; }
  if (!SC.pick) return true;
  /* set before the answer is drawn: the session repaints the window as the new state lands */
  SC.lit = d.n;
  runIntent(SC, repaint, async () => { const r = await claimDaily(ctx.account, cs, d.n, SC.pick); if (!r.ok) SC.lit = 0; return r; }, t('daily.lighting'), () => '', cs);
  return true;
};
