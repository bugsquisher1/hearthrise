// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/card.js — THE ROADS' NODE CARD: WHAT A STONE IS, ITS ROUTE AND ITS COST, AND THE ONE PRESS THAT BUYS IT.
//
// docs/design/redesign/18-roads-review-ux.md section 5: Cost · You have · Reach at Level N · On the way · Requires, then the options of
// a choice. Desktop: a column beside the map. Phone: a 300 px sheet over the map's right edge (roads.css), closed by its X or a tap on
// empty map. Every number is the server's (`talents` section) or the catalogue's: the route is read from the server's build
// (src/core/talent-route.js). A Take is ONE intent (src/session/talent-intents.js spendTalent), ON only while the server's build lets
// this node be bought now (src/core/talents.js spendProblem on the server's nodes, points and Level, the very questions
// hr_talent_spend asks), and OFF while a press is in flight; the line beside it says why it is off (tests/say-why.mjs SW-2).
// What changes after a Take is only what the answer's envelope says.
// ════════════════════════════════════════════════════════════════════════
import { NODE_INDEX, PICK_KINDS, TALENT_RULES } from '../../../data/talents.js';
import { ABILITIES } from '../../../data/abilities.js';
import { TALENT_SAYS } from '../../../data/talent-says.js';
import { optionsOf, spendProblem, borrowBand } from '../../../core/talents.js';
import { spentByRoad } from '../../../session/talent-sections.js';
import { effectRows, rankCounts, rankWords, tipAt, tipWords } from '../../talent-tips.js';
import { settingsOf } from '../../../session/hunt-sections.js';
import { movesOnBar } from '../../spell-news.js';
import { rows, text, prop, cls, attr, element } from '../../../render/paint.js';
import { whole, sepHtml } from '../../../render/format.js';
import { joinWords } from '../../../data/lang.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/talents.js';
import { planFor, patchPlanNone, patchPlanPick, talentWords } from './road-plan.js';
import { markOf } from './marks.js';

/* the map's key, [word row, kind, state]: what each shape is, then what its edge and fill say (the plan's only while a plan is saved) */
const KEY = Object.freeze([['rank', 'rank', 'locked'], ['crossroads', 'crossroads', 'locked'], ['waystone', 'waystone', 'locked'], ['vow', 'vow', 'locked'],
  ['open', 'crossroads', 'open'], ['plan', 'crossroads', 'locked is-plan'], ['owned', 'crossroads', 'owned']].map((r) => Object.freeze(r)));

/** The card's skeleton. */
export function cardHtml() {
  return '<aside class="rdw-card" aria-live="polite">'
    /* NOTHING PICKED (visual read 2026-11-26: the desktop column held three rows over 450 px of floor): the points, the next suggested
       stone and its rule, the plan, and the map's key */
    + '<div class="rdw-none"><p class="rdw-guide"></p><p class="rdw-row"><span></span><b class="rdw-none-points"></b></p>'
    + '<p class="rdw-row"><span></span><b class="rdw-none-when"></b></p>'
    /* WHERE THE POINTS WENT (lane/talents-ux, QA pass 18 P2-1: "Points 0" said nothing of the rule that spent them): each road the server's
       build holds points on, its points and picks, headed Spent as suggested while the rule is on */
    + '<div class="rdw-spent"><h4 class="hs-sub"></h4><ul></ul></div>'
    + '<p class="rdw-row"><span></span><b class="rdw-none-fork"></b></p>'
    + '<p class="rdw-none-tip"></p>'
    + '<button type="button" class="hh-tool is-link rdw-none-show" data-hs-act="rd-show"></button>'
    /* the plan (./road-plan.js): the server's saved build for the hero's hunt */
    + '<div class="rdw-plan"><p class="rdw-row"><span></span><b></b></p><p class="rdw-row"><span></span><b></b></p><p class="rdw-row"><span></span><b></b></p>'
    + '<div class="rdw-do"><button type="button" class="hh-tool" data-hs-act="rd-plan-pay"></button>'
    + '<button type="button" class="hh-tool is-link" data-hs-act="rd-plan-clear"></button><p class="hs-note rdw-plan-why"></p></div></div>'
    /* the key: one stone in each state, in the map's own marks and classes (src/styles/roads.css), so it can never draw them otherwise */
    + '<div class="rdw-key"><h4 class="hs-sub"></h4><ul>' + KEY.map(([k, kind, state]) => '<li data-key="' + k + '"><svg class="rdw-key-mark" width="28" height="28" viewBox="-14 -14 28 28" aria-hidden="true">'
      + '<g class="rdm-n is-' + kind + ' is-' + state + '">' + markOf({ kind }) + '</g></svg><span></span></li>').join('') + '</ul></div></div>'
    + '<div class="rdw-sel">'
    + '<div class="rdw-card-head"><p class="rdw-kind"></p><button type="button" class="hh-tool is-link rdw-x" data-hs-act="rd-clear"></button></div>'
    + '<h3 class="rdw-name"></h3><p class="rdw-tip"></p><p class="rdw-tip rdw-vow"></p><p class="rdw-tip rdw-grows"></p><p class="rdw-state"></p><p class="rdw-state rdw-planned"></p>'
    + '<ul class="rdw-opts"></ul>'
    + '<div class="rdw-route"><h4 class="hs-sub rdw-route-h"></h4>'
    + '<p class="rdw-row" data-row="cost"><span></span><b></b></p><p class="rdw-row" data-row="have"><span></span><b></b></p>'
    + '<p class="rdw-row" data-row="reach"><span></span><b></b></p><p class="rdw-row" data-row="way"><span></span><b></b></p>'
    + '<p class="rdw-row" data-row="needs"><span></span><b></b></p></div>'
    + '<div class="rdw-do"><button type="button" class="hh-tool rdw-take" data-hs-act="rd-take"></button><p class="hs-note rdw-why"></p></div>'
    + '<div class="rdw-do"><button type="button" class="hh-tool rdw-plan-go" data-hs-act="rd-plan"></button><p class="hs-note rdw-plan-off"></p></div>'
    + '<button type="button" class="hh-tool is-link rdw-step" data-hs-act="rd-step"></button>'
    + '</div><p class="hh-intent-msg" role="status" aria-live="polite"></p></aside>';
}

const COUNTRY = (c) => t('talents.country_' + c);
/* a stone's name as the card says it: a rank stone and a choice by the skill they change ("Power Strike choice 1"), an open road by its skill
   alone (its kind line says Spare points), a town and a hybrid by what they are, any other by its own */
const nameOf = (n) => (n.kind === 'border' || n.kind === 'hybrid' ? t('talents.kind_' + n.kind) : !n.move || !ABILITIES[n.move] ? n.n
  : n.kind === 'crossroads' ? t('talents.choice_name', { move: ABILITIES[n.move].n, n: whole(/x2$/.test(n.id) ? 2 : 1) })
  : n.kind === 'rank' ? t('talents.rank_name', { move: ABILITIES[n.move].n }) : n.kind === 'open' ? ABILITIES[n.move].n : n.n);
const kindWords = (n) => {
  const k = t('talents.kind_' + n.kind);
  /* a step, a choice and spare points are named by their skill (nameOf): the kind line does not say the skill a second time */
  if (n.kind === 'rank' || n.kind === 'crossroads' || n.kind === 'open') return k;
  if (n.move && ABILITIES[n.move]) return t('talents.kind_of', { kind: k, of: ABILITIES[n.move].n });
  if (n.countries) return t('talents.kind_of', { kind: k, of: joinWords(n.countries.map(COUNTRY)) });
  if (n.kind === 'vow' && n.country) return t('talents.kind_of', { kind: k, of: COUNTRY(n.country) });
  return k;
};
/* a stone's rule at the hero's Level (tipWords: the engine's own numbers there). A rank stone's is what the engine pays for it on a
   move this hero casts (core/talents.js rankGives) */
const tipOf = (n, v) => {
  const level = v.tl ? v.tl.level : 1;
  if (n.kind === 'rank') return t(rankCounts(v.tl ? v.tl.nodes : {}, n.move, v.disc, level) ? 'talents.rank_tip' : 'talents.rank_tip_idle', rankWords(n.move));
  if (n.kind === 'open') return t(rankCounts(v.tl ? v.tl.nodes : {}, n.move, v.disc, level) ? 'talents.open_tip' : 'talents.rank_tip_idle', rankWords(n.move));
  if (n.kind === 'crossroads' && ABILITIES[n.move]) return t('talents.choice_tip', { move: ABILITIES[n.move].n });
  if (n.kind === 'border') return t('talents.borrow_tip');
  return tipWords(n, null, level);
};
/* the server's words for a spend problem (src/data/refusal-words.js, the same the press's refusal reads) */
const why = talentWords;
const row = (root, k, label, value, on = true) => {
  const el = root.querySelector('[data-row="' + k + '"]');
  attr(el, 'hidden', on ? null : '');
  text(el.querySelector('span'), label); text(el.querySelector('b'), value);
  return el;
};

/**
 * Patch the card. `v`: { tl (the section), sel (node id | null), route (talent-route routeTo | null), states, fork (the next suggested
 * node id | null), pending, msg, plan (./road-plan.js roadPlanOf: the server's saved build for the hero's hunt), suggest (the plan word a
 * choice on a planned route takes its suggested option for), disc (the hero's weapon's discipline, or null) }.
 */
export function patchCard(root, ctx, v) {
  const { tl, sel, pending } = v;
  const n = sel && NODE_INDEX[sel] ? NODE_INDEX[sel] : null;
  cls(root, 'is-open', !!n);
  const none = root.querySelector('.rdw-none'), box = root.querySelector('.rdw-sel');
  attr(none, 'hidden', n ? '' : null); attr(box, 'hidden', n ? null : '');
  text(root.querySelector('.hh-intent-msg'), v.msg || '');
  if (!n) {
    const ps = none.querySelectorAll(':scope > .rdw-row');
    text(ps[0].querySelector('span'), t('talents.points_label')); text(ps[0].querySelector('b'), whole(tl ? tl.left : 0));
    text(none.querySelector('.rdw-guide'), t('talents.guide'));
    text(ps[1].querySelector('span'), t('talents.next_point')); text(ps[1].querySelector('b'), t('talents.level', { level: whole((tl ? tl.level : 1) + 1) }));
    const spent = tl ? spentByRoad(tl.nodes) : [];
    const set = ctx.character ? settingsOf(ctx.character) : null, bar = set ? movesOnBar(set) : null;
    const sp = none.querySelector('.rdw-spent');
    attr(sp, 'hidden', spent.length ? null : '');
    text(sp.querySelector('h4'), t('talents.spent_label'));
    rows(sp.querySelector('ul'), spent, {
      key: (r) => r.move || r.node,
      build: () => element(ctx.doc, '<li class="rdw-row"><span></span><b></b></li>'),
      patch: (li, r) => {
        text(li.querySelector('span'), r.move ? (ABILITIES[r.move] ? ABILITIES[r.move].n : r.move) : r.name || '');
        /* "3 points (Heavy Strike, Breaking Strike)", and a skill the bar never casts says so */
        text(li.querySelector('b'), t('talents.n_points', { count: r.points }) + (r.picks.length ? ' (' + r.picks.join(', ') + ')' : '')
          + (r.move && bar && !bar.has(r.move) ? '. ' + t('talents.not_on_bar') : ''));
      },
    });
    const f = v.fork && NODE_INDEX[v.fork];
    text(ps[2].querySelector('span'), t('talents.next_label')); text(ps[2].querySelector('b'), f ? nameOf(f) : '');
    attr(ps[2], 'hidden', f ? null : '');
    /* the next suggested stone's rule */
    text(none.querySelector('.rdw-none-tip'), f ? tipOf(f, v) : '');
    const show = none.querySelector('.rdw-none-show');
    text(show, t('talents.show')); attr(show, 'hidden', f ? null : '');
    /* the plan's next step is the server's walk's (nextPlanStep, 1073's twin): a choice by the option the plan holds */
    const step = v.plan.step && NODE_INDEX[v.plan.step.id];
    const opt = step && v.plan.step.pick ? optionsOf(step).find((o) => o.id === v.plan.step.pick) : null;
    patchPlanNone(none.querySelector('.rdw-plan'), tl, v.plan, pending, step ? (opt ? opt.n : nameOf(step)) : '');
    const key = none.querySelector('.rdw-key');
    text(key.querySelector('h4'), t('talents.key'));
    for (const li of key.querySelectorAll('[data-key]')) {
      text(li.querySelector('span'), t('talents.key_' + li.getAttribute('data-key')));
      if (li.getAttribute('data-key') === 'plan') attr(li, 'hidden', v.plan.draft ? null : '');
    }
    return;
  }
  text(root.querySelector('.rdw-x'), t('talents.close'));
  text(root.querySelector('.rdw-kind'), kindWords(n));
  text(root.querySelector('.rdw-name'), nameOf(n));
  /* its rule, and that a number in it or in its options still grows */
  const growing = (PICK_KINDS.includes(n.kind) ? optionsOf(n) : [null]).some((o) => tipAt(n, o, v.tl ? v.tl.level : 1).ramps);
  text(root.querySelector('.rdw-tip'), tipOf(n, v));
  text(root.querySelector('.rdw-vow'), n.kind === 'vow' ? t('talents.vow_tip') : '');
  text(root.querySelector('.rdw-grows'), growing ? t('talents.total_full') : '');
  const st = v.states[sel] || 'locked';
  const owned = st === 'owned';
  const held = tl && tl.nodes ? tl.nodes[sel] : undefined;
  text(root.querySelector('.rdw-state'), owned ? (n.kind === 'open' && Number.isInteger(held) ? t('talents.owned_n', { count: whole(held) }) : t('talents.owned')) : '');
  const level = tl ? tl.level : 1;
  const nodes = tl ? tl.nodes : {};
  const live = !!tl;
  /* the gate reads the server's own numbers: its nodes and Level through the rules hr_talent_spend asks, and its points left, so a press
     is never on while the server's section says there is no point to spend (CLAUDE.md §6: fail safe to off) */
  const problemOf = (pick) => (!live ? 'talents_closed' : !(tl.left > 0) ? 'no_points' : spendProblem(nodes, sel, pick, level));
  /* the options of a choice: each its own Take, on only when the server's build lets this one be bought now */
  const isPick = PICK_KINDS.includes(n.kind);
  rows(root.querySelector('.rdw-opts'), isPick ? optionsOf(n) : [], {
    key: (o) => sel + ':' + o.id,
    build: (o) => element(ctx.doc, '<li class="rdw-opt"><span class="rdw-opt-name"><b></b><em class="rdw-opt-says"></em><small></small><small class="rdw-opt-at"><span class="rdw-opt-lv"></span>' + sepHtml('rdw-opt-sep', true)
      + '<span class="rdw-opt-price"></span></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="rd-take" data-pick="' + o.id + '"></button>'
      + '<button type="button" class="hh-tool rdw-opt-plan" data-hs-act="rd-plan" data-pick="' + o.id + '"></button></li>'),
    patch: (li, o) => {
      const picked = held === o.id;
      cls(li, 'is-current', picked);
      cls(li, 'is-passed', !!held && !picked);
      /* the option the server's saved plan holds here, while the hero does not hold this choice yet */
      const inPlan = !held && !!v.plan.draft && v.plan.draft[sel] === o.id;
      text(li.querySelector('b'), picked ? t('talents.picked', { name: o.n }) : inPlan ? t('talents.planned_pick', { name: o.n }) : o.n);
      /* its effects as label/value rows at the hero's Level (CLAUDE.md §11); words only where the option names no number */
      const rows = effectRows(n, o, level);
      text(li.querySelector('.rdw-opt-says'), rows || (TALENT_SAYS[o.id] ? t('talents.say_' + TALENT_SAYS[o.id]) : ''));
      text(li.querySelector('small'), rows ? '' : tipWords(n, o, level));
      /* a lent move's band here (17 section 3, by value): the Level it opens at and its price, the power it lands with. Both are the
         catalogue's: src/core/talents.js borrowBand, the one function the server's engine prices a borrow by (grantsOf's penalty) and
         gen-talents writes hr_talent_options.opens_at from. A move this town never lends says so (borrowBand null: not_offered) */
      const lend = o.effects.find((e) => e.kind === 'borrow');
      const band = lend ? borrowBand(lend.move, n.kind === 'crossing' ? 'havora' : 'border') : null;
      const at = li.querySelector('.rdw-opt-at');
      text(at.querySelector('.rdw-opt-lv'), !lend ? '' : !band ? t('talents.not_offered')
        : t(band.opensAt > level ? 'talents.opens_at' : 'talents.open_from', { level: whole(band.opensAt) }));
      text(at.querySelector('.rdw-opt-price'), !band ? '' : band.penaltyPm > 0 ? t('talents.price', { pct: whole(band.penaltyPm / 10) }) : t('talents.full_power'));
      attr(at.querySelector('.rdw-opt-sep'), 'hidden', band ? null : '');
      attr(at, 'hidden', lend ? null : '');
      const b = li.querySelector('[data-hs-act="rd-take"]');
      const now = !held && problemOf(o.id) === null;
      text(b, t('talents.take'));
      prop(b, 'hidden', !now);
      prop(b, 'disabled', pending);
      /* a choice the next point cannot buy is planned on its own row (./road-plan.js): shown only when the server's catalogue twin takes it */
      const p = !held && !now ? planFor(tl, v.plan, sel, o.id, v.suggest) : { nodes: null, why: '' };
      const pb = li.querySelector('[data-hs-act="rd-plan"]');
      text(pb, t('talents.plan'));
      prop(pb, 'hidden', !p.nodes || !!p.why);
      prop(pb, 'disabled', pending);
    },
  });
  /* the route (18 section 5): what it costs to get here from the server's build */
  const r = v.route;
  const routeBox = root.querySelector('.rdw-route');
  const showRoute = !!r && !(owned && n.kind !== 'open');
  attr(routeBox, 'hidden', showRoute ? null : '');
  if (showRoute) {
    text(root.querySelector('.rdw-route-h'), t('talents.route'));
    row(routeBox, 'cost', t('talents.cost'), t('talents.n_points', { count: r.cost }));
    row(routeBox, 'have', t('talents.have'), t('talents.n_points', { count: tl ? tl.left : 0 }));
    row(routeBox, 'reach', t('talents.reach'), r.gate ? why(r.gate) : t('talents.level', { level: whole(r.reachAt) }));
    const way = [];
    if (r.ranks) way.push(t('talents.way_ranks', { count: r.ranks }));
    if (r.picks) way.push(t('talents.way_picks', { count: r.picks }));
    if (r.ways) way.push(t('talents.way_ways', { count: r.ways }));
    row(routeBox, 'way', t('talents.on_way'), joinWords(way), way.length > 0);
    const needs = r.needs.map((x) => t('talents.need', { country: COUNTRY(x.country), state: x.owned ? t('talents.need_owned') : t('talents.away', { count: x.cost }) }));
    if (n.kind === 'vow') needs.unshift(t('talents.vow_need', { level: whole(TALENT_RULES.vowSlots[0]) }));
    /* one line a person would say: "Level 30 and a choice in Sword (2 points away)" */
    const needWords = joinWords(needs);
    row(routeBox, 'needs', t('talents.requires'), needWords.charAt(0).toUpperCase() + needWords.slice(1), needs.length > 0);
  }
  /* ONE press for a plain stone (a rank, a waystone, a vow, an open road's next point), on only when the server's build lets it be bought
     now; a choice is taken on its option's own row */
  const take = root.querySelector('.rdw-take');
  const problem = problemOf(null);
  const plain = !isPick && n.kind !== 'start';
  const can = plain && problem === null && (!owned || n.kind === 'open');
  text(take, n.kind === 'open' && owned ? t('talents.take_more') : t('talents.take'));
  /* shown for the stone the next point could buy (a farther one shows its route and Next step), off with its words beside it */
  prop(take, 'hidden', !plain || (owned && n.kind !== 'open') || (!owned && !!r && r.cost > 1));
  prop(take, 'disabled', !can || pending);
  /* why it is off, from the server's numbers, for the stone the next point could buy (a farther one has its route and Next step instead;
     a choice says it under its options, whose Take rows are gone) */
  const next = !owned && r && r.cost === 1;
  const off = !next ? '' : plain ? (can ? '' : why(problem))
    : (!optionsOf(n).some((o) => problemOf(o.id) === null) ? why(problemOf((optionsOf(n)[0] || {}).id || null)) : '');
  text(root.querySelector('.rdw-why'), off);
  /* the next stone on the way, when this one is farther than one point */
  const step = root.querySelector('.rdw-step');
  const first = r && r.path.length > 1 ? NODE_INDEX[r.path[0]] : null;
  attr(step, 'data-node', first ? first.id : null);
  attr(step, 'hidden', first ? null : '');
  text(step, first ? t('talents.next_step', { name: nameOf(first) }) : '');
  /* Plan route (./road-plan.js), for a stone the next point cannot take here */
  patchPlanPick(root, tl, v.plan, sel, pending, v.suggest, can);
}
