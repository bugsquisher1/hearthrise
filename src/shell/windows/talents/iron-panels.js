// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-panels.js — THE NEW TALENTS WINDOW'S FOOT AND ITS PANELS (?ui=iron): Auto-Allocate Points, the reset with its
// price, the saved build, the build code, and the Build Planner.
//
//   footHtml(v, sc, cs, book, now)   the row under the map: the presses, or the planner's own while a build is planned
//   panelHtml(v, sc, cs, now)        the one panel that stands over it (sc.pop), or ''
//   actPanels(ctx, sc, action, el, root, repaint, v)   their presses
// Every press is ONE intent (session/talent-intents.js) and the window changes only from the server's answer. The planner's draft is display
// scratch until Save Build sends it; the server keeps one saved build a hero (PLAN_KEY) and its price is the server's quote.
// ════════════════════════════════════════════════════════════════════════
import { NODE_INDEX } from '../../../data/talents.js';
import { TALENT_RESET } from '../../../data/talent-reset.js';
import { buildProblems, normalize } from '../../../core/talents.js';
import { draftOf, planLeft } from '../../../core/talent-route.js';
import { decodePlanCode, encodePlanCode } from '../../../core/plan-code.js';
import { resetPrice } from '../../../core/wage.js';
import { PLAN_KEY } from '../../../session/talent-sections.js';
import { resetTalents, saveBuild, setTalentAuto, spendPlan } from '../../../session/talent-intents.js';
import { goldOf } from '../../../session/item-sections.js';
import { IK } from '../../../render/iron-kit.js';
import { gold, shortTime, whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import '../../../data/text/late/roads.js';
import '../../../data/text/late/talents.js';
import { t } from '../../../render/player-text.js';
import { runIntent } from '../../intent-words.js';
import { planFor } from './road-plan.js';
import { isPick, levelNeeded, nameOf, own, upcoming, PATH } from './iron-facts.js';

/* ── WHAT STANDS ─────────────────────────────────────────────────────── */
/** Does the server spend new points along the recommended path? */
export const autoOn = (v) => !!v.tl.auto && v.tl.auto !== 'route';
/** Does it spend them on the saved build? */
const follows = (v) => v.tl.auto === 'route';

/* resets are counted by the server's day (UTC): how long until the next one, never a clock time (owner, 2026-12-22 19:36Z) */
const DAY_MS = 86400000, dayLeft = (now) => shortTime(DAY_MS - now % DAY_MS);
const quoteOf = (v) => (v.tl.spent > 0 ? v.tl.reset : null);
/* the next one's price: the first paid one after a free one, else double (core/wage.js) */
const nextPrice = (v, q) => (q.price ? Math.ceil((q.price * TALENT_RESET.growthNum) / TALENT_RESET.growthDen) : resetPrice(v.level, 0));
function priceWords(v) {
  const q = quoteOf(v);
  if (v.level < TALENT_RESET.freeUntilLevel) return t('roads.free_until', { level: TALENT_RESET.freeUntilLevel });
  if (!q) return v.tl.spent > 0 ? t('roads.no_resets') : '';
  return q.price ? gold(q.price) : t(q.free === 'premium' ? 'roads.daily_free' : 'roads.first_free');
}

/** A saved or planned build as the planner holds it: over what is learned, with the order its points are paid in. */
const draftFrom = (v, saved) => { const d = draftOf(v.nodes, saved || {}); return saved && saved.order ? { ...d, order: saved.order } : d; };

export function footHtml(v, sc, now, book) {
  const says = '<p class="itl-says" role="status" aria-live="polite">' + esc(sc.msg) + '</p>';
  if (v.plan) {
    const n = planLeft(v.nodes, v.plan);
    return '<b class="itl-planning">' + esc(t('roads.planner')) + '</b>' + IK.vdiv() + '<span class="itl-key"><i class="is-learned"></i>' + esc(t('roads.learned_n')) + ' <b>' + whole(v.spent) + '</b></span><span class="itl-key"><i class="is-planned"></i>' + esc(t('roads.plan_n')) + ' <b>' + whole(n) + '</b></span>'
      + IK.vdiv() + '<span class="itl-key">' + esc(t('roads.required_level')) + ' <b>' + whole(levelNeeded(v.plan)) + '</b></span>' + says
      + IK.btn(t('roads.clear'), { act: 'itl-clear', off: !n || sc.pending }) + IK.btn(t('roads.cancel'), { act: 'itl-unplan' }) + IK.btn(t('roads.save_build'), { act: 'itl-save', sel: n > 0, off: !n || sc.pending });
  }
  const on = autoOn(v), price = priceWords(v), q = quoteOf(v), paid = v.level >= TALENT_RESET.freeUntilLevel;
  const rows = paid && q ? [[t('roads.next_reset'), gold(nextPrice(v, q))], [t('roads.premium'), t('roads.premium_free')]] : [];
  const tip = book.add('price', { name: t('roads.reset_cost'), sub: q && q.price ? gold(q.price) : t('roads.free'), lines: [t('roads.price_tip', { level: TALENT_RESET.freeUntilLevel, time: dayLeft(now) })], rows })['data-ic-tip'];
  const autoTip = book.add('auto', { name: t('roads.auto'), sub: t(on ? 'roads.on' : 'roads.off'), lines: [t('roads.auto_tip')], rows: v.left > 0 && !on ? [[t('roads.points_available'), whole(v.left)]] : [] })['data-ic-tip'];
  const pop = (id, label, off = false) => IK.btn(label, { act: 'itl-pop', sel: sc.pop === id, off, attrs: { 'data-pop': id, 'aria-expanded': String(sc.pop === id) } });
  return '<button type="button" class="itl-auto" role="switch" data-hs-act="itl-auto" aria-checked="' + on + '" data-ic-tip="' + autoTip + '"' + (sc.pending ? ' disabled' : '') + '><i aria-hidden="true"></i>' + esc(t('roads.auto')) + ' <b>' + esc(t(on ? 'roads.on' : 'roads.off')) + '</b></button>' + IK.vdiv()
    + pop('reset', t('roads.reset'), !q || sc.pending) + (price ? '<span class="itl-price' + (q && q.price ? ' is-gold' : '') + '" data-ic-tip="' + tip + '">' + esc(price) + '</span>' : '') + says
    + pop('saved', t('roads.saved')) + pop('share', t('roads.share')) + IK.btn(t('roads.planner'), { act: 'itl-planner' });
}

/* ── THE PANELS ──────────────────────────────────────────────────────── */
const box = (title, inner, acts) => '<div class="ik-panel itl-pop" role="dialog" aria-label="' + esc(title) + '"><h3>' + esc(title) + '</h3>' + inner + (acts ? '<div class="itl-act">' + acts + '</div>' : '') + '</div>';
const counted = (words, n) => '<p class="itl-fx">' + esc(words).replace(whole(n), '<b>$&</b>') + '</p>';

function resetPanel(v, now) {
  const q = quoteOf(v);
  if (!q) return '';
  const purse = goldOf(v.cs), left = purse === null ? null : purse - q.price, free = v.level < TALENT_RESET.freeUntilLevel;
  const rows = IK.row(t('roads.reset_cost'), q.price ? gold(q.price) : t('roads.free'), { tone: q.price ? 'gold' : '' })
    + (left === null || !q.price ? '' : left < 0 ? IK.row(t('roads.gold_needed'), gold(-left), { tone: 'loss' }) : IK.row(t('roads.gold_left'), gold(left)))
    + (free ? IK.row(t('roads.free_resets'), t('roads.until_level', { level: TALENT_RESET.freeUntilLevel })) : IK.row(t('roads.next_reset'), gold(nextPrice(v, q))) + IK.row(t('roads.price_back'), dayLeft(now)));
  const short = left !== null && left < 0;
  return box(t('roads.reset'), counted(t('roads.refunded', { count: v.tl.spent }), v.tl.spent) + rows, IK.btn(t('roads.cancel'), { act: 'itl-pop', attrs: { 'data-pop': '' } }) + IK.btn(t('roads.confirm_reset'), { act: 'itl-reset', primary: !short, off: short }));
}
function autoPanel(v) {
  const next = upcoming(v, 1)[0];
  return box(t('roads.auto_ask'), counted(t('roads.auto_says', { count: v.left }), v.left) + (next ? IK.row(t('roads.next_talent'), nameOf(NODE_INDEX[next.id], next.pick)) : '') + IK.row(t('roads.vows'), t('roads.by_hand')),
    IK.btn(t('roads.cancel'), { act: 'itl-pop', attrs: { 'data-pop': '' } }) + IK.btn(t('roads.turn_on'), { act: 'itl-auto-on', primary: true }));
}
function savedPanel(v, sc) {
  if (!v.saved) return box(t('roads.saved'), '<p class="itl-none">' + esc(t('roads.saved_none')) + '</p>', '');
  const n = Object.keys(normalize(v.saved)).length, need = planLeft(v.nodes, v.saved), on = follows(v);
  return box(t('roads.saved'), IK.row(t('roads.saved_build'), t('roads.talents_n', { count: n })) + IK.row(t('roads.points_needed'), whole(need)) + IK.row(t('roads.required_level'), whole(levelNeeded(draftOf(v.nodes, v.saved))))
    + '<button type="button" class="itl-auto" role="switch" data-hs-act="itl-follow" aria-checked="' + on + '" title="' + esc(t('roads.auto_build_tip')) + '"' + (sc.pending ? ' disabled' : '') + '><i aria-hidden="true"></i>' + esc(t('roads.auto_build')) + ' <b>' + esc(t(on ? 'roads.on' : 'roads.off')) + '</b></button>',
  IK.btn(t('roads.delete_build'), { act: 'itl-delete', off: sc.pending }) + IK.btn(t('roads.edit_build'), { act: 'itl-planner' }) + IK.btn(t('roads.use_build'), { act: 'itl-use', primary: need > 0 && v.left > 0 && !sc.pending, off: !(need > 0 && v.left > 0) || sc.pending }));
}
/** The build the code names: what is learned, else the saved one. */
export const codeOf = (v) => encodePlanCode({ nodes: Object.keys(v.nodes).length ? v.nodes : v.saved || {} });
function sharePanel(v, sc) {
  const code = codeOf(v);
  return box(t('roads.share'), IK.sec(t('roads.code')) + (code ? '<div class="itl-code"><input type="text" readonly value="' + esc(code) + '" aria-label="' + esc(t('roads.code')) + '">' + IK.btn(t('roads.copy'), { act: 'itl-copy' }) + '</div>' : '<p class="itl-none">' + esc(t('roads.no_learned')) + '</p>')
    + '<div class="itl-code">' + IK.search({ placeholder: t('roads.paste'), label: t('roads.paste'), cls: 'itl-paste' }) + IK.btn(t('roads.load'), { act: 'itl-load' }) + '</div>' + (sc.codeSays ? '<p class="itl-fx' + (sc.codeBad ? ' is-late' : '') + '" role="status">' + esc(sc.codeSays) + '</p>' : ''), '');
}
export function panelHtml(v, sc, now) {
  if (v.plan) return '';
  if (sc.pop === 'reset') return resetPanel(v, now);
  if (sc.pop === 'auto') return autoPanel(v);
  if (sc.pop === 'saved') return savedPanel(v, sc);
  return sc.pop === 'share' ? sharePanel(v, sc) : '';
}

/* ── THE PLANNER'S DRAFT ─────────────────────────────────────────────── */
/** Add `id` (at `pick`) to the build being planned, with the way to it; false and `sc.planWhy` when the server's catalogue would refuse it. */
export function planAdd(v, sc, id, pick) {
  const n = NODE_INDEX[id], p = planFor(v.tl, { draft: sc.plan }, id, isPick(n) ? pick : null, PATH);
  sc.planWhy = p.why || '';
  if (!p.nodes || p.why) return false;
  sc.plan = p.nodes;
  return true;
}
/** Take `id` out of it, and what only it led to. */
export function planDrop(v, sc, id) {
  const plan = { ...sc.plan }, held = v.nodes[id];
  sc.planWhy = '';
  if (own(v.nodes, id)) plan[id] = held; else delete plan[id];
  for (let bad = [{ node: id }]; bad.length;) {
    bad = buildProblems(plan).filter((b) => !own(v.nodes, b.node) && own(plan, b.node));
    for (const b of bad) delete plan[b.node];
  }
  if (plan.order) plan.order = plan.order.filter((k) => own(plan, k));
  sc.plan = plan;
}

/* ── THE PRESSES ─────────────────────────────────────────────────────── */
const spent = (r) => (!r.spent ? '' : r.spent === 1 ? t('talents.spent_one') : t('talents.spent_many', { count: whole(r.spent) }));

/** One press of the foot's or a panel's; true when it was theirs. */
export function actPanels(ctx, sc, action, el, root, repaint, v) {
  const cs = ctx.character, who = ctx.account;
  const run = (send, busy, done) => runIntent(sc, repaint, send, busy, done, cs), shut = () => { sc.pop = null; sc.codeSays = ''; };
  switch (action) {
    case 'itl-pop': { const id = el.getAttribute('data-pop'); const was = sc.pop; shut(); sc.pop = id && id !== was ? id : null; repaint(); return true; }
    case 'itl-auto':
      if (!autoOn(v) && v.left > 0) { shut(); sc.pop = 'auto'; repaint(); return true; }
      shut();
      /* off is "chosen by hand": the saved build alone may still be followed, as the server names it */
      run(() => setTalentAuto(who, cs, autoOn(v) ? null : PATH), t('talents.spending'), spent);
      return true;
    case 'itl-auto-on': shut(); run(() => setTalentAuto(who, cs, PATH), t('talents.spending'), spent); return true;
    case 'itl-follow': run(() => setTalentAuto(who, cs, follows(v) ? null : 'route'), t('talents.spending'), spent); return true;
    case 'itl-reset': {
      const q = quoteOf(v);
      if (!q) return true;
      shut();
      /* a standing rule would spend the points again at once: it goes off first */
      run(async () => {
        if (v.tl.auto) { const off = await setTalentAuto(who, cs, null); if (!off.ok) return off; }
        return resetTalents(who, cs, q.price);
      }, t('talents.resetting'), () => { sc.sel = null; sc.pick = null; return ''; });
      return true;
    }
    case 'itl-planner': shut(); sc.plan = draftFrom(v, v.saved); sc.planWhy = ''; sc.far = false; sc.msg = ''; repaint(); return true;
    case 'itl-unplan': sc.plan = null; sc.planWhy = ''; repaint(); return true;
    case 'itl-clear': sc.plan = draftFrom(v, null); sc.planWhy = ''; repaint(); return true;
    case 'itl-save': { const plan = sc.plan; run(() => saveBuild(who, cs, PLAN_KEY, plan), t('talents.planning'), () => { sc.plan = null; sc.pop = 'saved'; return t('roads.build_saved'); }); return true; }
    case 'itl-use': run(() => spendPlan(who, cs, PLAN_KEY), t('talents.spending'), (r) => { shut(); return spent(r); }); return true;
    case 'itl-delete': run(() => saveBuild(who, cs, PLAN_KEY, null), t('talents.planning'), () => t('roads.build_deleted')); return true;
    case 'itl-copy': {
      const field = root.querySelector('.itl-code input[readonly]'), nav = ctx.doc.defaultView.navigator, said = () => { sc.codeSays = t('roads.copied'); sc.codeBad = false; repaint(); };
      if (nav.clipboard && typeof nav.clipboard.writeText === 'function') nav.clipboard.writeText(field.value).then(said, () => field.select()); else field.select();
      return true;
    }
    case 'itl-load': {
      const r = decodePlanCode(root.querySelector('.itl-paste input').value), nodes = r.ok ? r.plan.nodes : null;
      sc.codeBad = !nodes;
      sc.codeSays = nodes ? '' : t('roads.bad_code');
      if (nodes) { shut(); sc.plan = draftFrom(v, nodes); sc.planWhy = ''; sc.msg = ''; }
      repaint();
      return true;
    }
    default: return false;
  }
}
