// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/time-rule-pane.js — THE "BUY DAILY" RULE (lane B1, supabase/migrations/1071-work-blocks.sql).
//
// The Shop's Services: "Blocks to buy daily: Off 1 2" up to the kind's cap, every number the SERVER's (the `time_blocks` section,
// src/session/time-sections.js). One press sends ONE hr_time_auto_set, the buttons off until it answers. Off by default; the server's
// sweep buys the blocks, never this window. Hunting time is the one kind sold (town work has no daily limit: src/data/work-day.js).
// ════════════════════════════════════════════════════════════════════════
import { timeRuleOf } from '../../session/time-sections.js';
import { goldOf } from '../../session/item-sections.js';
import { setTimeRule } from '../../session/time-intents.js';
import { text, prop, attr } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { runIntent } from '../intent-words.js';
import { t } from '../../render/player-text.js';

/* The most blocks any kind sells a day (src/data/time-blocks.js): the rule's buttons past a kind's own cap stay hidden. */
const MOST = 2;

/** The rule's line for `kind`: "Blocks to buy daily" and its Off / 1 / 2 ... buttons (hidden until the server sends the rule). */
export function timeRuleHtml(kind) {
  const segs = ['0'].concat(Array.from({ length: MOST }, (_, i) => String(i + 1)));
  return '<p class="hs-note hw-time-rule" data-kind="' + esc(kind) + '" hidden>' + esc(t('work.rule_label')) + ' <span class="hh-segs" role="group" aria-label="'
    + esc(t('work.rule_label')) + '">' + segs.map((n) => '<button type="button" class="hh-seg" data-hs-act="time-rule" data-kind="' + esc(kind) + '" data-n="' + n + '">'
      + esc(n === '0' ? t('work.rule_off') : n) + '</button>').join('') + '</span> <small class="hw-time-rule-note"></small></p>';
}

/** Patch a rule line in place: which count is on, which are offered (up to the kind's cap), and what it bought today. */
export function patchTimeRule(root, cs, sc, kind) {
  const line = root.querySelector('.hw-time-rule[data-kind="' + kind + '"]');
  if (!line) return;
  const r = timeRuleOf(cs, kind);
  attr(line, 'hidden', r ? null : '');
  if (!r) return;
  for (const b of line.querySelectorAll('.hh-seg')) {
    const n = Number(b.getAttribute('data-n'));
    attr(b, 'aria-pressed', String(n === r.upTo));
    attr(b, 'hidden', n > r.perDay ? '' : null);
    prop(b, 'disabled', sc.pending);
  }
  text(line.querySelector('.hw-time-rule-note'), r.upTo ? ruleNote(r, goldOf(cs)) : '');
}

/* WHAT THE RULE WAITS FOR (systems audit item 12: a player's rule bought nothing for days and no screen said why): it buys only while the purse
   holds the block's price and the server's reserve. Shown whenever the rule is on, with the shortfall said first when the purse is under it. */
function ruleNote(r, purse) {
  const done = r.boughtToday ? t('work.rule_bought', { n: whole(r.boughtToday) }) : '';
  if (r.reserve === null || r.price === null || r.boughtToday >= r.upTo) return done;
  const p = { need: gold(r.price + r.reserve), reserve: gold(r.reserve) };
  return [done, t(purse !== null && purse < r.price + r.reserve ? 'work.rule_short' : 'work.rule_needs', p)].filter(Boolean).join('. ');
}

/** A press on a rule line (the window routes its clicks here first); true when handled. */
export function actTimeRule(ctx, action, el, sc, repaint) {
  const cs = ctx.character;
  if (action === 'time-rule') {
    const kind = el.getAttribute('data-kind');
    const n = Number(el.getAttribute('data-n'));
    const r = timeRuleOf(cs, kind);
    if (!r || !Number.isInteger(n) || n < 0 || n > r.perDay || n === r.upTo) return true;
    runIntent(sc, repaint, () => setTimeRule(ctx.account, cs, kind, n), t('work.rule_setting'), () => (n ? t('work.rule_on', { n: whole(n) }) : t('work.rule_off_done')), cs);
    return true;
  }
  return false;
}
