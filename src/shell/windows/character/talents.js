// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/talents.js — THE TALENTS TAB, THE SAMPLE'S CARD (lane/roads-sample, 2026-11-23).
//
// docs/design/redesign/18-roads-review-ux.md (R12: on a phone the default is a road card, the map the planning view). This is that card:
// the points the hero has to spend, the ONE "Spend as suggested" toggle (the standing rule, the map band's same control), what the build
// has spent road by road, and the next fork on its suggested road with its three options. The map, the route preview and the zoom levels
// are the Talents window (src/shell/windows/talents/). Every number is the server's (the `talents` section): the tab is hidden while the
// server sends none (the switch off). One press is ONE intent (src/session/talent-intents.js); what changes is only what the answer's
// envelope says. The words are src/data/text/talents.js's.
// ONE CONTROL, AND WHAT IT SPENT (lane/talents-ux, QA pass 18 P2-1/P2-2): the toggle says On or Off in its own label and is pressed exactly
// while the server's `auto` says so; turning it on spends every point left (1069 hr_talent_auto_set); the Spent list says where every
// point went, and a road whose move the hero's bar does not cast says "Not on bar". Off while the hero hunts (the server's hunt_open),
// with its line beside it.
// ════════════════════════════════════════════════════════════════════════
import { talentsOf, spentByRoad } from '../../../session/talent-sections.js';
import { setTalentAuto, spendTalent } from '../../../session/talent-intents.js';
import { equipmentOf } from '../../../session/item-sections.js';
import { huntOf, settingsOf } from '../../../session/hunt-sections.js';
import { wornRoleKey } from '../../../data/hunt-roles.js';
import { ITEMS } from '../../../data/items.js';
import { ABILITIES } from '../../../data/abilities.js';
import { movesOnBar } from '../../spell-news.js';
import { rows, text, prop, attr, cls, element } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { runIntent } from '../../intent-words.js';
import { t } from '../../../render/player-text.js';

export const TALENTS_TAB = t('talents.tab');

/* the worn set's role key (the same the server's hr_hunt_weapon_of reads), for the fork on its weapon's road */
const roleKeyOf = (cs) => { const eq = /** @type {{ weapon?: string }} */ (equipmentOf(cs) || {}); return eq && eq.weapon && ITEMS[eq.weapon] ? wornRoleKey(eq, ITEMS) : null; };
/* the plan the card suggests for: a party (the company joins at Level 5, 17 section 13) */
const PLAN = 'party';
/* the hero's Roads as the server holds them (null: the switch off, so the tab is hidden) */
const roadsOf = (cs) => talentsOf(cs, roleKeyOf(cs), PLAN);

/** Is the tab offered: the server sends the section only while the switch is on. */
export const talentsShown = (cs) => roadsOf(cs) !== null;

/** The tab's skeleton. */
export function talentsHtml() {
  return '<section class="hw-cs-talents">'
    + '<p class="hw-tl-points"></p>'
    /* the standing rule: one toggle, its state in its label (the map band's same control) */
    + '<button type="button" class="hh-tool hw-tl-auto" data-hs-act="tl-auto" aria-pressed="false"></button><p class="hs-note hw-tl-why"></p>'
    /* where the points went, road by road */
    + '<h3 class="hw-tl-spent-h"></h3><ul class="hw-ledger hw-tl-spent"></ul><p class="hs-note hw-tl-spent-none"></p>'
    + '<h3 class="hw-tl-fork"></h3><p class="hs-note hw-tl-cost"></p>'
    + '<ul class="hw-ledger hw-tl-options"></ul>'
    /* the map, the planning view (src/shell/windows/talents/): a text link, it opens a window */
    + '<button type="button" class="hh-tool is-link hw-tl-map" data-hs-open="talents"></button>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></section>';
}

/** Patch the tab. */
export function patchTalents(body, ctx, sc) {
  const cs = ctx.character;
  const root = body.querySelector('.hw-cs-talents');
  const tl = roadsOf(cs);
  const left = tl ? tl.left : 0;
  text(root.querySelector('.hw-tl-points'), left ? t('talents.points', { count: whole(left) }) : t('talents.points_none'));
  /* the standing rule: pressed exactly while the server's section says it is on; off while the hero hunts (every Talents verb answers
     hunt_open then) and while a press is out (the busy line says Spending…) */
  const h = huntOf(cs);
  const hunting = !!h && !h.ended;
  const on = !!(tl && tl.auto);
  const go = root.querySelector('[data-hs-act="tl-auto"]');
  text(go, t(on ? 'talents.auto_on' : 'talents.auto_off'));
  attr(go, 'aria-pressed', String(on));
  prop(go, 'disabled', hunting || sc.pending);
  text(root.querySelector('.hw-tl-why'), hunting ? t('talents.not_in_hunt') : '');
  /* WHAT IS SPENT: each road the build holds points on, its points and its picks; a move the hero's bar does not cast says so */
  const spent = tl ? spentByRoad(tl.nodes) : [];
  const set = settingsOf(cs);
  const bar = set ? movesOnBar(set) : null;
  text(root.querySelector('.hw-tl-spent-h'), t(on ? 'talents.spent_auto' : 'talents.spent_label'));
  text(root.querySelector('.hw-tl-spent-none'), spent.length ? '' : t('talents.spent_none'));
  rows(root.querySelector('.hw-tl-spent'), spent, {
    key: (r) => r.move || r.node,
    build: () => element(ctx.doc, '<li class="hw-line"><span class="hw-line-name"><b></b><small></small></span><span class="hs-note hw-tl-flag"></span></li>'),
    patch: (li, r) => {
      text(li.querySelector('b'), r.move ? (ABILITIES[r.move] ? ABILITIES[r.move].n : r.move) : r.name || '');
      text(li.querySelector('small'), [t('talents.n_points', { count: r.points })].concat(r.picks).join(' · '));
      text(li.querySelector('.hw-tl-flag'), r.move && bar && !bar.has(r.move) ?t('talents.not_on_bar') : '');
    },
  });
  const f = tl && tl.fork;
  /* the road's move names the fork ("Mend, Crossroads I"): every move's road has a Crossroads I */
  const move = f && f.move && ABILITIES[f.move] ? t('talents.fork_move', { move: ABILITIES[f.move].n }) : '';
  text(root.querySelector('.hw-tl-fork'), f ? t('talents.fork', { move, node: f.n }) : '');
  text(root.querySelector('.hw-tl-cost'), f ? (f.cost === 1 ? t('talents.fork_next') : t('talents.fork_away', { count: whole(f.cost) })) : '');
  /* the fork is the hero's very next point: each option can be taken here (one intent), else the card only reads ahead */
  const now = !!f && f.cost === 1 && left > 0 && !hunting;
  rows(root.querySelector('.hw-tl-options'), f ? f.options : [], {
    key: (o) => f.id + ':' + o.id,
    build: (o) => element(ctx.doc, '<li class="hw-line"><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="tl-take" data-node="' + f.id + '" data-pick="' + o.id + '"></button></li>'),
    patch: (li, o) => {
      cls(li, 'is-current', o.suggested);
      text(li.querySelector('b'), o.suggested ? t('talents.suggested', { name: o.n }) : o.n);
      text(li.querySelector('small'), o.tip);
      const b = li.querySelector('button');
      text(b, t('talents.take'));
      prop(b, 'hidden', !now);
      prop(b, 'disabled', sc.pending);
    },
  });
  text(root.querySelector('.hw-tl-map'), t('talents.open_map'));
  text(root.querySelector('.hh-intent-msg'), sc.msg);
}

/** One press on the tab; true when it was the tab's. */
export function actTalents(ctx, sc, action, ev, el, repaint) {
  if (ev.type !== 'click') return false;
  if (action === 'tl-auto') {
    const tl = roadsOf(ctx.character);
    if (!tl) return true;
    /* ONE intent: the server's setting flips, and turning it on spends every point left (its answer says how many) */
    const on = !tl.auto;
    runIntent(sc, repaint, () => setTalentAuto(ctx.account, ctx.character, on ? PLAN : null), t('talents.spending'),
      (r) => (on && r.spent ? (r.spent === 1 ? t('talents.spent_one') : t('talents.spent_many', { count: whole(r.spent) })) : t(on ? 'talents.auto_on' : 'talents.auto_off')), ctx.character);
    return true;
  }
  if (action === 'tl-take') {
    const node = el.getAttribute('data-node'), pick = el.getAttribute('data-pick');
    runIntent(sc, repaint, () => spendTalent(ctx.account, ctx.character, node, pick), t('talents.taking'), () => t('talents.taken'), ctx.character);
    return true;
  }
  return false;
}
