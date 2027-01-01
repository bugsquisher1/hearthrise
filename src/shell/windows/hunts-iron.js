// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunts-iron.js — THE HUNTS WINDOW UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// The owner-approved Hunts prototype (2026-12-22): every open ground as a plaque in rising Level order, a region's parchment map with the party under it, and the picked
// ground's page (./hunt-iron-page.js). ./hunts.js loads this module with its stylesheet (src/styles/hunts-iron.css) the first time the window
// opens with the switch on, and stays the window's one owner: it picks, asks, sends and says why. This module draws what it is handed.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { rows, text, cls, prop, attr, element, markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole, millions, gold, withSeps } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { fitWords, adviceOf, pickOf } from '../hunt-list.js';
import { heldOn, tallyLine } from '../../session/tally-sections.js';
import { rowLines } from '../live-events-view.js';
import { gotoAttr, patchParts, targetOf } from '../goto.js';
import { towerOf } from '../../session/tower-sections.js';
import { towerGateOf } from '../../session/gate-sections.js';
import '../../data/text/late/ascent.js';
import '../../data/text/late/tower.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { chartHtml, patchChart, regionOf, lastDepthReached, deepestOn } from './hunt-chart.js';
import { ironPageHtml } from './hunt-iron-page.js';
import { modeBest, depthFacts, ofDepths, hover, tipCard, tipLine, tipRow } from './depth-bits.js';
import { fitSay } from './hunt-iron-face.js';
import { patchCrown } from './hunt-crown.js';
import { withPays, paysTip } from './ground-pays.js';
import { patchParty } from './hunt-strip.js';
import { rowOffered } from '../launcher.js';
import { patchDepth as patchDepthSection } from './hunts-depth.js';
import { patchStart } from './hunt-start.js';
import { limitOn } from '../../session/danger-sections.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';

export { patchIronGround, patchTabs, homeWords, backWords } from './hunt-iron-page.js';
export { anyShort } from './hunt-iron-prep.js';
export { pressHero } from './hunt-iron-acts.js';
export { heldBack } from './hunt-compare.js';
export { ironFacts, limitFootHtml, gapWords } from './hunt-facts.js';
export { stripSeats, staminaWords } from './hunt-strip.js';
export { actDepth } from './hunts-depth.js';
export { actStart } from './hunt-start.js';

/* THE BURNING TOWER'S PLACE OVER THE GROUNDS (2026-12-29: two of ten reviewers never found it, for only the Places menu named it): this hero's best floor there and
   how many it has, or the Level its door asks. A press opens its window; it is no ground, so it stands outside the list. */
const TOWER_HTML = '<button type="button" class="hi-tower ik-panel" data-door="tower"' + gotoAttr(targetOf({ kind: 'tower' })) + ' hidden><b></b><span></span><small></small></button>';
/* THE ARENA'S, under it: its own window while the server offers it (../inside.js) */
const ARENA = SHELL_WINDOWS.find((r) => r.id === 'arena');
const ARENA_HTML = '<button type="button" class="hi-tower ik-panel" data-door="arena"' + gotoAttr({ win: 'arena' }) + ' hidden><b>' + esc(ARENA.label) + '</b></button>';
function patchTower(el, cs) {
  const tw = towerOf(cs), gate = towerGateOf(cs), shut = !!gate && gate.level < gate.need;
  prop(el, 'hidden', !tw);
  if (!tw) return;
  text(el.children[0], t('ascent.tower_name'));
  text(el.children[1], shut ? t('ascent.required_level') : t('ascent.best_line', { best: tw.bestFloor ? t('tower.start_floor', { floor: whole(tw.bestFloor) }) : t('ascent.none_yet') }));
  text(el.children[2], shut ? whole(gate.need) : t('ascent.tower_floors', { top: whole(tw.rules.floorTop) }));
  cls(el, 'is-shut', shut);
}

/** The window, built once per opening. `v`: { event, foot }, hunts.js's own: the world boss's place leads the grounds, where the approved list has room. */
export function ironWindowHtml(v) {
  return '<div class="hw-hunts-cols"><section class="hi-grounds">'
    + '<p class="hi-note hw-hunts-now"></p>' + v.event + TOWER_HTML + ARENA_HTML
    + '<ul class="hw-hunt-list" role="listbox" aria-label="' + esc(t('hunts.win_list')) + '"></ul></section>'
    + '<section class="hi-map">' + chartHtml() + '<div class="hi-party" role="group" aria-label="' + esc(t('hunts.head_party')) + '"></div></section>'
    + '<section class="hw-hunt-detail" aria-label="' + esc(t('hunts.win_page')) + '">' + ironPageHtml(v) + '</section><p class="hi-nopick">' + esc(t('hunts.no_pick')) + '</p></div>';
}

const plaqueHtml = (r) => '<li class="hw-hunt ik-panel" role="option" data-hs-act="pick" data-hunt="' + esc(r.hunt) + '" tabindex="-1">'
  + '<b class="hw-hunt-name">' + esc(r.name) + '</b><span class="hw-hunt-lv"></span><span class="hw-hunt-pay"><span></span> <b></b></span><span class="hw-hunt-deep"><span></span> <b></b></span><span class="hw-hunt-tag"><b></b><span></span></span>'
  + '<small class="hw-hunt-tally"></small><span class="hw-hunt-events"></span></li>';

/* the one heading, over the first ground above the party: { hunt: its key among the lines, head } */
const ABOVE = Object.freeze({ hunt: '~above', head: 'hunts.fit_under' });
/* the word a ground's line carries: hunted now, the plan's next, or never hunted (hunt-list.js freshGround) */
const TAGS = Object.freeze({ now: 'depth.hunting_now', next: 'hunts.next_mark', fresh: 'hunts.key_not_hunted', tutorial: 'hunts.tag_tutorial' });

const inRegion = (list, region) => list.filter((r) => regionOf(r.hunt) === region);

/** THE GROUND A REGION'S TAB PICKS: the recommended one where it is there (the one never hunted first), else the first in range, else the first above, else its last. Pure over the sections. */
export function regionPick(cs, list, region) {
  const here = inRegion(list, region), rec = adviceOf(cs, list), lv = levelOf(cs), low = partyLevel(cs, lv ? lv.level : null);
  if (!here.length) return null;
  if (rec && rec.fresh && here.some((r) => r.hunt === rec.fresh.hunt)) return rec.fresh.hunt;
  if (rec && rec.row && here.some((r) => r.hunt === pickOf(rec).hunt)) return pickOf(rec).hunt;
  const at = (tone) => here.find((r) => { const f = fitWords(r, low); return !f || tone.includes(f.tone); });
  return (at(['in']) || at(['above', 'far']) || here[here.length - 1]).hunt;
}

/** The Level a ground is judged at for the whole party: its lowest hero's (owner's prototype, 2026-12-22), this hero's own where no other is known. Pure over the sections. */
export function partyLevel(cs, level) {
  const party = partyMembershipOf(cs), known = (party ? party.seats.map((s) => (s.seat === party.me ? level : s.level)) : [level]).filter(Number.isInteger);
  return known.length ? Math.min(...known) : null;
}

/**
 * THE LIST'S LINES: every open ground of every region, from the easiest up, none behind a press (a player, 2026-12-24: a party that keeps dying never pressed for the
 * easier ones, and the list went from Level 50 to 157 because the grounds between are on the other regions' tabs). `group` is where the party's `level` stands against
 * it, `rec` the recommendation, marked in its place; one heading parts the grounds above the party. `list` is in Level order (hunt-list.js huntRows). Pure.
 */
export function ledgerLines(list, level, rec) {
  const best = new Set(rec.said ? [rec.fresh, pickOf(rec)].filter(Boolean).map((r) => r.hunt) : []);
  const group = (r) => { const f = fitWords(r, level); return !f || f.tone === 'in' ? 'in' : f.tone === 'below' ? 'past' : 'above'; };
  const lines = list.map((r) => ({ ...r, group: group(r), rec: best.has(r.hunt) })), at = lines.findIndex((r) => r.group === 'above');
  return at < 0 ? lines : [...lines.slice(0, at), ABOVE, ...lines.slice(at)];
}

/* one ground's tooltip: how it suits the party, and the hero's own record there, with what a record counts (a weekend's bonus XP is left out, so it reads
   under the Hunt Report's own XP/h) */
function groundTip(ctx, r, v) {
  const f = depthFacts(ctx.character, r.hunt, { level: v.level, party: v.party, bests: v.bests }), fit = fitWords(r, v.low), own = regionOf(r.hunt);
  const facts = f ? [['depth.best_xp', f.xpH && whole(f.xpH)], ['depth.best_profit', f.profitH && gold(f.profitH)], ['depth.last', f.last && ofDepths(f.last, f.limit)], ['depth.deep', f.deep && ofDepths(f.deep, f.limit)]].filter((x) => x[1]) : [];
  /* what the ground is great for, and what the pick was read from: this company's own records, or the server's estimate */
  const by = paysTip(r.hunt) + (r.rec ? tipRow(t('hunts.tag_right_level'), t(v.rec.proven && v.rec.proven.hunt === r.hunt ? 'depth.rec_own' : 'depth.rec_guess')) : '');
  return tipCard(r.name, [t('hunts.band_short', { lo: r.band[0], hi: r.band[1] }), fitSay(fit), own && t('hunts.region_' + own)].filter(Boolean).join(' · '),
    by + (facts.length ? facts.map(([k, x]) => tipRow(t(k), x)).join('') + tipLine(t('depth.qualifying_1')) : tipLine(t('depth.no_records'))));
}
const TIPS = new WeakMap();   // a ground's line -> what its tooltip reads

/**
 * The list, the map and the party strip. `v`: { list, level, rec, tally, bests, size, lead, busy, current, next } as hunts.js reads them: `lead`
 * the line over the list, `busy` a hunt or a Rejoin holds the window, `current` the ground this hero hunts, `next` the plan's.
 */
export function patchGrounds(root, ctx, sc, v) {
  const cs = ctx.character, { list, rec, next } = v, low = partyLevel(cs, v.level);
  /* a listed ground being hunted says so on its own line; a leave on its way, a Rejoin, a member's place and any other hunt keep the line that says it */
  const now = root.querySelector('.hw-hunts-now'), lead = v.busy && !list.some((r) => r.hunt === v.current) ? v.lead : '';
  text(now, lead);
  prop(now, 'hidden', !lead);
  const at = { ...v, low, party: partyMembershipOf(cs) };
  rows(root.querySelector('.hw-hunt-list'), ledgerLines(list, low, rec), {
    key: (r) => r.hunt,
    build: (r) => (r.head ? element(ctx.doc, '<li class="hw-hunt-head ik-sec" role="presentation">' + esc(t(r.head)) + '</li>') : withPays(element(ctx.doc, plaqueHtml(r)), r.hunt, false)),
    patch: (li, r) => {
      if (r.head) return;
      const on = sc.pick === r.hunt, lv = li.querySelector('.hw-hunt-lv'), best = modeBest(v.bests && v.bests.grounds[r.hunt], v.size > 1).best;
      cls(li, 'is-picked', on);
      cls(li, 'is-sel', on);
      attr(li, 'data-group', r.group);
      cls(li, 'is-rec', r.rec);
      attr(li, 'aria-selected', String(on));
      /* the list is ONE Tab stop, the picked line, and H puts the focus there (window-focus.js data-hs-first) */
      attr(li, 'tabindex', on ? '0' : '-1');
      attr(li, 'data-hs-first', on);
      if (!TIPS.has(li)) hover(li, () => { const h = TIPS.get(li); return groundTip(h.ctx, h.r, h.v); });
      TIPS.set(li, { ctx, r, v: at });
      patchCrown(lv, ctx.doc, t('hunts.band_short', { lo: r.band[0], hi: r.band[1] }), lastDepthReached(v.bests, r.hunt));
      /* AN HOUR'S PAY IS THE HERO'S OWN RECORD (owner 2026-12-22): its best over a hunt of ten minutes, of the kind the party hunts; nothing before one */
      const pay = li.querySelector('.hw-hunt-pay'), xp = best && best.xpH > 0;
      /* ...said to be its best (Tyler 2026-12-27: "these numbers are kind of weird"), a million and more cut short: the tooltip has every figure */
      text(pay.firstElementChild, xp ? t('depth.best_xph') : '');
      text(pay.lastElementChild, xp ? millions(best.xpH) : '');
      prop(pay, 'hidden', !xp);
      /* ...and the deepest Depth it has ever reached there, alone or in a party: the record its next hunt can beat (2026-12-29) */
      const deep = li.querySelector('.hw-hunt-deep'), depth = deepestOn(v.bests, r.hunt);
      text(deep.firstElementChild, depth ? t('depth.col_deep') : '');
      text(deep.lastElementChild, depth ? whole(depth) : '');
      prop(deep, 'hidden', !depth);
      const tag = li.querySelector('.hw-hunt-tag'), said = v.current === r.hunt ? 'now' : next === r.hunt ? 'next' : r.tutorial ? 'tutorial' : rec.fresh && rec.fresh.hunt === r.hunt ? 'fresh' : null;
      text(tag.firstElementChild, r.rec ? t('hunts.tag_right_level') : '');
      text(tag.children[1], said ? t(TAGS[said]) : '');
      prop(tag, 'hidden', !r.rec && !said);
      attr(tag, 'data-tag', said);
      patchParts(li.querySelector('.hw-hunt-tally'), withSeps(heldOn(v.tally, r.hunt).map(tallyLine)));
      rows(li.querySelector('.hw-hunt-events'), rowLines(cs, r.hunt), {
        key: (l) => l.id,
        build: () => element(ctx.doc, '<small class="hw-hunt-event"><b></b></small>'),
        patch: (s, l) => text(s.querySelector('b'), l.words),
      });
    },
  });
  patchTower(root.querySelector('.hi-tower[data-door="tower"]'), cs);
  prop(root.querySelector('.hi-tower[data-door="arena"]'), 'hidden', !rowOffered(ARENA, cs));
  patchParty(root.querySelector('.hi-party'), ctx, list.find((r) => r.hunt === sc.pick) || null);
  patchChart(root, cs, sc, { list, level: low, next, bests: v.bests });
}

/** The Hunting Depth section and, over the map, Hunt Preparation (./hunt-start.js). `v`: hunts-depth.js's, and `shown`, the hero on screen's context. */
export function patchDepth(root, ctx, sc, v) {
  patchStart(root, ctx, sc, v.shown, limitOn(ctx.character, v.r.hunt));
  patchDepthSection(root, ctx, sc, v);
}

/** Build the window into `root` once its code has come. */
export function buildIron(root, v) { markup(root, ironWindowHtml(v)); }
