// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunts-iron.js — THE HUNTS WINDOW UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// The owner-approved Hunts prototype (2026-12-22): the region's grounds as plaques, its parchment map with the party under it, and the picked
// ground's page (./hunt-iron-page.js). ./hunts.js loads this module with its stylesheet (src/styles/hunts-iron.css) the first time the window
// opens with the switch on, and stays the window's one owner: it picks, asks, sends and says why. This module draws what it is handed.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { rows, text, cls, prop, attr, element, markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole, gold, withSeps } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { fitWords, tagOf, adviceOf } from '../hunt-list.js';
import { heldOn, tallyLine } from '../../session/tally-sections.js';
import { rowLines } from '../live-events-view.js';
import { patchParts } from '../goto.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { pastWords, lowRows, PAST } from './hunt-fold.js';
import { chartHtml, patchChart, chartRegionOf, regionOf, lastDepthReached } from './hunt-chart.js';
import { ironPageHtml } from './hunt-iron-page.js';
import { modeBest, depthFacts, ofDepths, hover, tipCard, tipLine, tipRow } from './depth-bits.js';
import { fitSay } from './hunt-iron-face.js';
import { patchCrown } from './hunt-crown.js';
import { patchParty } from './hunt-strip.js';

export { patchIronGround, patchTabs, homeWords, backWords } from './hunt-iron-page.js';
export { anyShort } from './hunt-iron-prep.js';
export { pressHero } from './hunt-iron-acts.js';
export { heldBack } from './hunt-compare.js';
export { ironFacts, riskHtml } from './hunt-facts.js';
export { stripSeats, staminaWords } from './hunt-strip.js';
export { patchDepth, actDepth } from './hunts-depth.js';

/** The window, built once per opening. `v`: { event, foot }, hunts.js's own: the world boss's place leads the grounds, where the approved list has room. */
export function ironWindowHtml(v) {
  return '<div class="hw-hunts-cols"><section class="hi-grounds">'
    + '<p class="hi-note hw-hunts-now"></p>' + v.event
    + '<ul class="hw-hunt-list" role="listbox" aria-label="' + esc(t('hunts.win_list')) + '"></ul></section>'
    + '<section class="hi-map">' + chartHtml() + '<div class="hi-party" role="group" aria-label="' + esc(t('hunts.head_party')) + '"></div></section>'
    + '<section class="hw-hunt-detail" aria-label="' + esc(t('hunts.win_page')) + '">' + ironPageHtml(v) + '</section></div>';
}

const plaqueHtml = (r) => '<li class="hw-hunt ik-panel" role="option" data-hs-act="pick" data-hunt="' + esc(r.hunt) + '" tabindex="-1">'
  + '<b class="hw-hunt-name">' + esc(r.name) + '</b><span class="hw-hunt-lv"></span><span class="hw-hunt-pay"><b></b><span></span></span><span class="hw-hunt-tag"></span>'
  + '<small class="hw-hunt-tally"></small><span class="hw-hunt-events"></span></li>';

/* A HEADING SAYS A GROUP'S STANDING ONCE, so a line under it is a name, its Levels and the hero's own record: [the group, its words] */
const HEADS = Object.freeze({ rec: 'hunts.tag_right_level', in: 'hunts.fit_in', above: 'hunts.fit_under', past: 'hunts.fit_outgrown' });
/* the word a ground's line carries: hunted now, the plan's next, or never hunted (hunt-list.js freshGround) */
const TAGS = Object.freeze({ now: 'depth.hunting_now', next: 'hunts.next_mark', fresh: 'hunts.key_not_hunted' });
const head = (k) => ({ hunt: '~' + k, head: k });

/* This region's grounds in reading order: in range, above, then the outgrown. */
const inRegion = (list, region) => list.filter((r) => regionOf(r.hunt) === region);

/** THE GROUND A REGION'S TAB PICKS: the recommended one where it is there (the one never hunted first), else the first in range, else the first above, else its last. Pure over the sections. */
export function regionPick(cs, list, region) {
  const here = inRegion(list, region), rec = adviceOf(cs, list), lv = levelOf(cs), low = partyLevel(cs, lv ? lv.level : null);
  if (!here.length) return null;
  if (rec && rec.fresh && here.some((r) => r.hunt === rec.fresh.hunt)) return rec.fresh.hunt;
  if (rec && rec.row && here.some((r) => r.hunt === rec.row.hunt)) return rec.row.hunt;
  const at = (tone) => here.find((r) => { const f = fitWords(r, low); return !f || tone.includes(f.tone); });
  return (at(['in']) || at(['above', 'far']) || here[here.length - 1]).hunt;
}

/** The Level a ground is judged at for the whole party: its lowest hero's (owner's prototype, 2026-12-22), this hero's own where no other is known. Pure over the sections. */
export function partyLevel(cs, level) {
  const party = partyMembershipOf(cs), known = (party ? party.seats.map((s) => (s.seat === party.me ? level : s.level)) : [level]).filter(Number.isInteger);
  return known.length ? Math.min(...known) : null;
}

/**
 * THE LIST'S LINES: headings, grounds and the fold's press, in order. The recommended grounds lead, from any region (the one never hunted, then the usual pick); then this region's: in range,
 * above, and last the outgrown, nearest first, which wait behind the fold but for those in `stay` (hunt-fold.js lowRows). Pure.
 */
export function ledgerLines(list, region, level, rec, stay, open) {
  const best = rec.said ? [rec.fresh, rec.row].filter(Boolean) : [], here = inRegion(list, region).filter((r) => !best.some((b) => b.hunt === r.hunt));
  const tone = (r) => { const f = fitWords(r, level); return !f || f.tone === 'in' ? 'in' : f.tone === 'below' ? 'past' : 'above'; };
  const by = (k) => here.filter((r) => tone(r) === k), past = by('past').reverse(), low = lowRows(past, stay), shown = open ? past : past.filter((r) => !low.includes(r));
  const group = (k, l) => (l.length ? [head(k), ...l.map((r) => ({ ...r, group: k }))] : []);
  return { lines: [...group('rec', best), ...group('in', by('in')), ...group('above', by('above')), ...group('past', shown), ...(low.length ? [PAST] : [])], low };
}

/* one ground's tooltip: how it suits the party, and the hero's own record there */
function groundTip(ctx, r, v) {
  const f = depthFacts(ctx.character, r.hunt, { level: v.level, party: v.party, bests: v.bests }), fit = fitWords(r, v.low);
  const facts = f ? [['depth.best_xp', f.xpH && whole(f.xpH)], ['depth.best_profit', f.profitH && gold(f.profitH)], ['depth.last', f.last && ofDepths(f.last)], ['depth.deep', f.deep && ofDepths(f.deep)]].filter((x) => x[1]) : [];
  return tipCard(r.name, [t('hunts.band_short', { lo: r.band[0], hi: r.band[1] }), r.group === 'rec' ? t(HEADS.rec) : fitSay(fit)].filter(Boolean).join(' · '),
    facts.length ? facts.map(([k, x]) => tipRow(t(k), x)).join('') : tipLine(t('depth.no_records')));
}
const TIPS = new WeakMap();   // a ground's line -> what its tooltip reads

/**
 * The list, the map and the party strip. `v`: { list, level, rec, tally, bests, size, lead, busy, current, next, stay } as hunts.js reads them: `lead`
 * the line over the list, `busy` a hunt or a Rejoin holds the window, `current` the ground this hero hunts, `next` the plan's.
 */
export function patchGrounds(root, ctx, sc, v) {
  const cs = ctx.character, { list, rec, next } = v, low = partyLevel(cs, v.level), region = chartRegionOf(sc);
  /* a listed ground being hunted says so on its own line; a leave on its way, a Rejoin, a member's place and any other hunt keep the line that says it */
  const now = root.querySelector('.hw-hunts-now'), lead = v.busy && !list.some((r) => r.hunt === v.current) ? v.lead : '';
  text(now, lead);
  prop(now, 'hidden', !lead);
  const at = { ...v, low, party: partyMembershipOf(cs) }, lines = ledgerLines(list, region, low, rec, v.stay, !!sc.pastOpen);
  rows(root.querySelector('.hw-hunt-list'), lines.lines, {
    key: (r) => r.hunt,
    build: (r) => element(ctx.doc, r === PAST ? '<li class="hw-hunt-fold" role="presentation"><button type="button" class="hw-fold-go" data-hs-act="past"></button></li>'
      : r.head ? '<li class="hw-hunt-head ik-sec" role="presentation">' + esc(t(HEADS[r.head])) + '</li>' : plaqueHtml(r)),
    patch: (li, r) => {
      if (r.head) return;
      if (r === PAST) { const b = li.firstElementChild; text(b, pastWords(lines.low, !!sc.pastOpen)); attr(b, 'aria-expanded', String(!!sc.pastOpen)); return; }
      const on = sc.pick === r.hunt, own = regionOf(r.hunt), lv = li.querySelector('.hw-hunt-lv'), best = modeBest(v.bests && v.bests.grounds[r.hunt], v.size > 1).best;
      cls(li, 'is-picked', on);
      cls(li, 'is-sel', on);
      attr(li, 'data-group', r.group);
      attr(li, 'aria-selected', String(on));
      /* the list is ONE Tab stop, the picked line, and H puts the focus there (window-focus.js data-hs-first) */
      attr(li, 'tabindex', on ? '0' : '-1');
      attr(li, 'data-hs-first', on);
      if (!TIPS.has(li)) hover(li, () => { const h = TIPS.get(li); return groundTip(h.ctx, h.r, h.v); });
      TIPS.set(li, { ctx, r, v: at });
      cls(li, 'is-afar', !!own && own !== region);   // its region is named after its Levels, so its pay takes a line of its own (H166)
      patchCrown(lv, ctx.doc, t('hunts.band_short', { lo: r.band[0], hi: r.band[1] }) + (own && own !== region ? ' · ' + t('hunts.region_' + own) : ''), lastDepthReached(v.bests, r.hunt));
      /* AN HOUR'S PAY IS THE HERO'S OWN RECORD (owner 2026-12-22): its best over a hunt of ten minutes, of the kind the party hunts; nothing before one */
      const pay = li.querySelector('.hw-hunt-pay'), xp = best && best.xpH > 0;
      text(pay.firstElementChild, xp ? whole(best.xpH) : '');
      text(pay.lastElementChild, xp ? ' ' + t('depth.per_hour') : '');
      prop(pay, 'hidden', !xp);
      const tag = li.querySelector('.hw-hunt-tag'), said = v.current === r.hunt ? 'now' : next === r.hunt ? 'next' : rec.fresh && rec.fresh.hunt === r.hunt ? 'fresh' : null;
      const line = tagOf(said ? t(TAGS[said]) : '', r.hunt);
      text(tag, line.words);
      attr(tag, 'title', line.tip);
      attr(tag, 'data-tag', said);
      patchParts(li.querySelector('.hw-hunt-tally'), withSeps(heldOn(v.tally, r.hunt).map(tallyLine)));
      rows(li.querySelector('.hw-hunt-events'), rowLines(cs, r.hunt), {
        key: (l) => l.id,
        build: () => element(ctx.doc, '<small class="hw-hunt-event"><b></b></small>'),
        patch: (s, l) => text(s.querySelector('b'), l.words),
      });
    },
  });
  patchParty(root.querySelector('.hi-party'), ctx, list.find((r) => r.hunt === sc.pick) || null);
  patchChart(root, cs, sc, { list, level: low, next, bests: v.bests });
}

/** Build the window into `root` once its code has come. */
export function buildIron(root, v) { markup(root, ironWindowHtml(v)); }
