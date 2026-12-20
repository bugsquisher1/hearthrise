// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/party-guide.js — THE PARTY'S GUIDE, ON THE PARTY WINDOW'S "YOUR PARTY" TAB (lane/trait-reroll, 2026-12-19;
//   supabase/migrations/1363-party-guide.sql). ./party-guide-door.js loads it for a party of two or more; off the town's boot path.
//
//     Party guide
//     Hire one for the next hunt that drops Rares · The first share picks which
//     Tracker        +6% Rare chance for each hero per share · Up to 4 shares          [Hire · 25,110 gp]
//     Drillmaster    +4% Level XP for each hero per share · Up to 4 shares             [Hire · 25,110 gp]
//     Shares: Wenna 2, Bram 1
// The first share picks the guide, so the party decides; the other then reads that another is hired. Anyone in the party may add a share.
// EVERY NUMBER IS THE SERVER'S (src/session/party-guide.js), each press off, saying why, until its quote says it may go; the first press
// asks (the gold is spent whether or not the party hunts), the second buys one share.
//   guideHtml()                          the panel's skeleton
//   guideRows(cs, c)                     its rows: [{ id, name, gain, off, word }] · Pure
//   patchGuide(root, ctx, sc)            draws it from the held quote
//   actGuide(ctx, action, repaint, sc, el)   'guide-hire'; false for any other action
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/sinks.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gold, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { refusalWords, purseShort, needGoldWords, runIntent } from '../intent-words.js';
import { armAsk, askStands, dropAsk } from '../armed-ask.js';
import { askGuide, guideOf, hireGuide } from '../../session/party-guide.js';

const VERB = 'guide_hire';
const NAMES = Object.freeze({ tracker: t('sinks.guide_tracker'), drillmaster: t('sinks.guide_drillmaster') });
const nameOf = (id) => (Object.hasOwn(NAMES, id) ? NAMES[id] : id);
const gainOf = (g, n) => [g.luckPm ? t('sinks.guide_luck', { pct: whole(g.luckPm * n / 10) }) : '', g.xpPm ? t('sinks.guide_xp', { pct: whole(g.xpPm * n / 10) }) : ''].filter(Boolean).join(' · ');
const askKey = (id) => 'guide:' + id;

export function guideHtml() {
  return '<div class="hw-guide"><h4 class="hw-carry-head">' + t('sinks.guide_head') + '</h4><p class="hw-carry-sub"></p><ul class="hw-fits hw-guide-rows"></ul>'
    + '<p class="hw-carry-sub hw-guide-paid" hidden></p></div>';
}

/** THE PANEL'S ROWS from the held answer `c` (guideOf): why a press is off, or '' when it may go. Pure. */
export function guideRows(cs, c) {
  if (!c.q) return [];
  const q = c.q, held = q.state === 'none' ? null : q.guide;
  return q.guides.filter((g) => q.state !== 'out' || g.guide === held).map((g) => {
    const mine = g.guide === held;
    const off = held && !mine ? t('sinks.guide_other') : c.off ? refusalWords(c.why, VERB) : q.why === 'guide_full' ? t('sinks.guide_full') : q.why ? refusalWords(q.why, VERB)
      : purseShort(cs, q.fee) ? needGoldWords(q.fee) : '';
    return { id: g.guide, name: nameOf(g.guide), mine, off,
      gain: mine ? t('sinks.guide_now', { gain: gainOf(g, q.shares), n: whole(q.shares), max: whole(q.shareMax) }) : t('sinks.guide_each', { gain: gainOf(g, 1), max: whole(q.shareMax) }),
      word: q.fee === null ? off : t(mine ? 'sinks.guide_share' : 'sinks.guide_hire', { gold: gold(q.fee) }) };
  });
}

/** Draw the panel, asking the server when an answer is owed. */
export function patchGuide(root, ctx, sc) {
  const box = root.querySelector('.hw-guide'), cs = ctx.character;
  askGuide(ctx.account, cs, false, () => { if (typeof ctx.refresh === 'function') ctx.refresh('hunt-party'); });
  const c = guideOf(cs), q = c.q, list = guideRows(cs, c);
  /* dark on the server, or not read yet: nothing to show */
  prop(box, 'hidden', !q || (c.off && c.why === 'not_open') || (q.state === 'none' && q.why === 'party_hunting'));
  if (box.hidden) return;
  text(box.querySelector('.hw-carry-sub'), q.state === 'out' ? t('sinks.guide_out', { guide: nameOf(q.guide) }) : q.state === 'waiting' ? t('sinks.guide_waiting', { guide: nameOf(q.guide) }) : t('sinks.guide_rule'));
  rows(box.querySelector('.hw-guide-rows'), list, {
    key: (x) => x.id,
    build: (x) => element(ctx.doc, '<li class="hw-fit" data-guide="' + esc(x.id) + '"><span class="hw-fit-name"><b></b><small class="hw-fit-delta"></small><small class="hw-fit-need"></small></span>'
      + '<span class="hw-fit-acts"><button type="button" class="hh-tool" data-hs-act="guide-hire" data-guide="' + esc(x.id) + '"></button></span></li>'),
    patch: (li, x) => {
      text(li.querySelector('b'), x.name);
      text(li.querySelector('.hw-fit-delta'), x.gain);
      text(li.querySelector('.hw-fit-need'), q.state === 'out' ? '' : x.off);
      const b = li.querySelector('button'), asking = !x.off && askStands(sc, askKey(x.id));
      prop(b, 'hidden', q.state === 'out' || q.why === 'guide_full');
      text(b, asking ? t('controls.sure') : x.word);
      cls(b, 'is-primary', asking);
      prop(b, 'disabled', sc.pending || !!x.off);
      attr(b, 'data-off-why', x.off || null);
    },
  });
  const paid = box.querySelector('.hw-guide-paid'), words = q.state === 'none' ? '' : q.paid.map((p) => t('sinks.guide_paid_one', { name: p.name, n: whole(p.n) })).join(', ');
  text(paid, words ? t('sinks.guide_paid', { list: words }) : '');
  prop(paid, 'hidden', !words);
}

/** The panel's press: the first asks, the second buys ONE share. */
export function actGuide(ctx, action, repaint, sc, el) {
  if (action !== 'guide-hire') return false;
  const cs = ctx.character, id = el ? el.getAttribute('data-guide') : null, c = guideOf(cs), row = guideRows(cs, c).find((x) => x.id === id);
  if (sc.pending || !row || row.off || c.q.fee === null) return true;
  if (!askStands(sc, askKey(id))) { armAsk(sc, askKey(id), t('sinks.guide_ask', { gold: gold(c.q.fee) })); repaint(); return true; }
  dropAsk(sc);
  runIntent(sc, repaint, () => hireGuide(ctx.account, cs, id), t('sinks.guide_hiring'), () => t('sinks.guide_hired', { guide: row.name }), cs);
  return true;
}
