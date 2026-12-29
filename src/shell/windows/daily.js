// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/daily.js — THE PREMIUM DAILY REWARD (Tyler 2026-12-29, "Premium only"): today's reward and its Claim, over the whole list of 28.
//
//   Today       the reward the server says is next, by picture and count; on a training weapon's day the four to choose from. Claimed, it stays in place with the
//               time until the next one
//   All Rewards the list in its order, a week a row, each picture at the account's own Level: the ones taken are dim, the next is lit
// Opened from the menu, or from Ready Now in the Tasks list while one waits (../ready-marks.js); it never opens by itself. What is next, whether today is
// taken and what was paid are the `daily` section's (session/daily-reward.js); the choice is this page's until Claim sends it.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/daily.js';
import { DAILY_PICKS, DAILY_REWARDS, dailyGives } from '../../data/daily-rewards.js';
import { claimDaily, dailyOf } from '../../session/daily-reward.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { resetWords } from '../../session/tally-sections.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { attr, cls, markup, prop, text } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { runIntent } from '../intent-words.js';
import { itemIconHtml, itemNameFor } from '../widgets/bits.js';

const SC = { pending: false, msg: '', pick: '' };
const named = (g) => (g.qty > 1 ? whole(g.qty) + '\u00a0' : '') + itemNameFor(g.item, g.qty);

export const renderDaily = () => '<div class="dr"><section class="dr-now"><span class="dr-ico"></span><span class="dr-what"><small></small><b></b><span></span></span>'
  + '<button type="button" class="hw-primary is-on" data-hs-act="daily-claim"></button></section><div class="dr-picks" role="group"></div>'
  + '<p class="hh-intent-msg" role="status" aria-live="polite"></p><section class="dr-list"><h3></h3><ol></ol></section></div>';

const pickHtml = (ctx, skill) => '<button type="button" class="dr-pick" data-hs-act="daily-pick" data-pick="' + skill + '" aria-pressed="' + (SC.pick === skill) + '"' + (SC.pending ? ' disabled' : '') + '>'
  + itemIconHtml(ctx.glyphs, DAILY_PICKS[skill]) + '<span>' + esc(itemNameFor(DAILY_PICKS[skill], 1).replace(/\s*\([^)]*\)$/, '')) + '</span></button>';

function cellHtml(ctx, row, d) {
  const g = dailyGives(row, d.level)[0], name = row.pick ? t('daily.weapon') : named(g), taken = row.day < d.day, on = row.day === d.day;
  return '<li class="dr-cell' + (taken ? ' is-taken' : on ? ' is-next' : '') + '" title="' + esc(name) + '" aria-label="' + esc(t('daily.place', { n: row.day, of: DAILY_REWARDS.length }) + ': ' + name + (taken ? ', ' + t('daily.claimed') : '')) + '"'
    + (on ? ' aria-current="step"' : '') + '><i>' + row.day + '</i>' + itemIconHtml(ctx.glyphs, g.item) + (g.qty > 1 ? '<b>' + whole(g.qty) + '</b>' : '') + '</li>';
}

renderDaily.patch = function patchDaily(body, ctx) {
  const root = body.querySelector('.dr'), now = serverNowOf(ctx.character) ?? Date.now(), d = dailyOf(ctx.character, now);
  /* switched off, or Premium ran out, while it stood open */
  if (!d) { queueMicrotask(() => ctx.wm.close('daily')); return; }
  const of = DAILY_REWARDS.length, h = huntOf(ctx.character), out = !!h && !h.ended;
  /* claimed: the one just paid stays in view, its number the one before the next */
  const shown = d.ready ? d.gives[0] : d.last || d.gives[0], n = d.ready ? d.day : (d.day + of - 2) % of + 1, asks = d.ready && d.pick;
  const chosen = asks && SC.pick ? { item: DAILY_PICKS[SC.pick], qty: 1 } : null;
  markup(root.querySelector('.dr-ico'), itemIconHtml(ctx.glyphs, (chosen || shown).item));
  const place = root.querySelector('.dr-what > small');
  text(place, t('daily.place', { n, of })); attr(place, 'title', t('daily.place_tip'));
  text(root.querySelector('.dr-what > b'), chosen ? named(chosen) : asks ? t('daily.weapon') : named(shown));
  text(root.querySelector('.dr-what > span'), d.ready ? (asks && !chosen ? t('daily.choose') : out ? t('daily.storage') : '') : t('daily.next') + ' ' + resetWords(d.endsAt, now));
  cls(root, 'is-claimed', !d.ready);
  const go = root.querySelector('[data-hs-act="daily-claim"]');
  text(go, t(d.ready ? 'daily.claim' : 'daily.claimed')); prop(go, 'disabled', SC.pending || !d.ready || (asks && !SC.pick));
  const picks = root.querySelector('.dr-picks');
  prop(picks, 'hidden', !asks); attr(picks, 'aria-label', t('daily.choose'));
  markup(picks, asks ? Object.keys(DAILY_PICKS).map((s) => pickHtml(ctx, s)).join('') : '');
  text(root.querySelector('.hh-intent-msg'), SC.msg);
  text(root.querySelector('.dr-list > h3'), t('daily.all'));
  markup(root.querySelector('.dr-list > ol'), DAILY_REWARDS.map((row) => cellHtml(ctx, row, d)).join(''));
};

renderDaily.act = function actDaily(ctx, body, action, ev, el) {
  if (ev.type !== 'click' || (action !== 'daily-claim' && action !== 'daily-pick')) return false;
  const cs = ctx.character, d = dailyOf(cs, serverNowOf(cs)), repaint = () => ctx.refresh('daily');
  if (SC.pending || !d || !d.ready) return true;
  if (action === 'daily-pick') { SC.pick = el.getAttribute('data-pick'); SC.msg = ''; repaint(); return true; }
  if (d.pick && !SC.pick) return true;
  runIntent(SC, repaint, () => claimDaily(ctx.account, cs, d.n, d.pick ? SC.pick : ''), t('daily.claiming'), () => { SC.pick = ''; return ''; }, cs);
  return true;
};
