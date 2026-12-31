// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/presses.js — THE TALENTS WINDOW'S PRESSES, the same for each of its looks (iron.js, and index.js on a phone).
//
// A press sends ONE intent (session/talent-intents.js) and the window changes only from the server's answer. A press further up a Road learns every
// step to it at once; the first step past the seventh asks first (sc.pop 'commit'). What is picked, planned or typed is display scratch, kept a
// hero. A PLAN is the server's own shape ({ weapons, hearth, favored, expertise }), so it reads as a build does (core/roads.js buildOn).
//
//   scratchOf(cs), openTalents(cs)      a hero's scratch, and the same as every opening starts from: on an Ultimate Ability its action bar lacks, once
//   actTalents(ctx, sc, v, action, el, repaint, o)      one press; true when it was the window's. o: { learned(sc, v, press) after a learned one,
//                                 field() the name typed for a saved build, board: a press on the picked rank again learns it }
// ON THE BOARD a + spends one point at once, and so does a press on the rank already picked. Neither ever chooses between two Talents or takes a Vow:
// those are pressed for in the panel, and a Vow asks first.
// ════════════════════════════════════════════════════════════════════════
import { TREE_SKILL_STEP } from '../../../data/abilities.js';
import { ROAD_RULES, STEPS } from '../../../data/roads.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import { cleanBuild } from '../../../core/roads.js';
import { deleteBuild, learnTalents, readBuilds, resetTalents, saveBuild, setExpertise, setTalentAuto, useBuild } from '../../../session/talent-intents.js';
import { refusalText, runIntent } from '../../intent-words.js';
import { putTreeSkill } from '../../bar-assign.js';
import { waitOf } from './overview.js';
import { waitingUltimate } from '../../ultimate-waiting.js';
import { atRank, commits, FULL, VOW, ranksOn, roadOf, stepsOn, viewOf, withBoth, without } from './reading.js';
import { onBoard, pickOf, pressOf, rankSel, roadSel, stepSel } from './panel.js';
import { followed, quoteOf, savedRow, shutRoad } from './pops.js';

const SCRATCH = new WeakMap();
const START = Object.freeze({ view: null, weapon: null, sel: null, pick: null, side: 'over', plan: null, pop: null, follow: null, commit: null, builds: null, buildsWhy: '', build: null, pulse: null, pickedAt: 0, msg: '' });
export function scratchOf(cs) {
  let sc = SCRATCH.get(cs);
  if (!sc) { sc = { ...START, pending: false }; SCRATCH.set(cs, sc); }
  return sc;
}
/** Every opening starts on the hero's own weapon, at Overview (overview.js), or, with points to place by hand, at the next step and its Learn; a hero never asked about its points is asked. A plan that was worked on stands until Cancel
    (2026-12-27, 24: Escape, or a look at another hero, lost it). */
const fresh = (sc) => Object.assign(sc, START, { ask: true }, sc.plan && sc.plan.made ? { plan: sc.plan, view: sc.view, side: 'talent' } : null);
export function openTalents(cs) {
  const sc = fresh(scratchOf(cs)), wait = sc.plan ? null : waitingUltimate(cs);
  if (wait) { pick(sc, stepSel(wait.tree, TREE_SKILL_STEP - 1)); cs.setResidue('ultimateSeen', wait.id); }
  else if (!sc.plan) { const v = viewOf(cs, sc), w = v && waitOf(v); if (w && w.why === 'hand') sc.side = 'talent'; }
  return sc;
}
/** The question of the first point (or of the points given back), once an opening: true when it opened just now. */
export function askOnce(v, sc) {
  const opens = !!sc.ask && v.tl.asks && !!v.tl.hand && v.left.road + v.left.hearth > 0;
  sc.ask = false;
  if (opens) sc.pop = 'auto';
  return opens;
}

const shut = (sc) => Object.assign(sc, { pop: null, commit: null, build: null });
const pick = (sc, sel) => Object.assign(sc, { sel, pick: null, side: 'talent' });
/* a double-click is one pick: the press that picked a rank never also learns it */
const DOUBLE_MS = 400;
const spent = (r) => (r.spent ? t('roads.points_spent', { count: r.spent }) : '');
/* the plan with weapon type `v.weapon` (and the Hearth) as `b` has it */
const plan = (sc, v, b) => { sc.plan = { ...sc.plan, made: true, weapons: { ...sc.plan.weapons, [v.weapon]: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus } }, hearth: b.hearth }; };

/* where the pick goes once a press is learned: on to the next step of the Road, or the next rank; a picked Road stays picked */
function onward(sc, p) {
  if (pickOf(sc.sel).kind === 'r') sc.pick = null;
  else if (p.kind === 'step') pick(sc, p.k + 1 < FULL ? stepSel(p.id, p.k + 1) : roadSel(p.id));
  else if (p.kind === 'rank') pick(sc, rankSel(p.id, Math.min(ROAD_RULES.hearthMax, p.to + 1)));
  else sc.pick = null;
}
function learn(ctx, sc, v, p, repaint, o) {
  const cs = ctx.character;
  if (v.plan) { plan(sc, v, p.build); onward(sc, p); repaint(); return; }
  runIntent(sc, repaint, () => learnTalents(ctx.account, cs, v.weapon, p.build, p.build.hearth, v.tl.favored), t('roads.saving'), () => {
    onward(sc, p);
    if (o.learned) o.learned(sc, viewOf(cs, sc), p);
    return '';
  }, cs);
}
function drop(sc, v) {
  const { kind, id, n } = pickOf(sc.sel), at = ranksOn(v.b, id);
  if (kind === 's') plan(sc, v, without(v.b, id, n));
  else if (kind === 'h') plan(sc, v, atRank(v.b, id, n <= at && n > 0 ? n - 1 : at - 1));
  else if (!v.b.bonus[id]) plan(sc, v, without(v.b, id, stepsOn(v.b, id) - 1));
  else plan(sc, v, cleanBuild({ ...v.b, bonus: { ...v.b.bonus, [id]: (v.b.bonus[id] || 0) - 1 } }));
}

/* the picked talent's press: learned at once, or asked about first */
function take(ctx, sc, v, repaint, o) {
  const p = pressOf(v, sc), asks = p && p.kind === 'step' && !v.plan ? (p.k === VOW ? 'vow' : commits(v, p.id, p.k) ? 'commit' : null) : null;
  if (!p || p.block) return;
  if (!asks) { learn(ctx, sc, v, p, repaint, o); return; }
  Object.assign(sc, { pop: asks, commit: p.id });
  repaint();
}

/** One press; true when it was the window's. */
export function actTalents(ctx, sc, v, action, el, repaint, o) {
  const cs = ctx.character, who = ctx.account;
  const run = (send, done) => runIntent(sc, repaint, send, t('roads.saving'), done, cs);
  const keep = (r) => { if (r.builds) sc.builds = r.builds; };
  switch (action) {
    case 'tl-view': {
      const view = el.getAttribute('data-view');
      Object.assign(shut(sc), { view, weapon: view === 'hearth' ? v.weapon : view, sel: null, pick: null });
      repaint();
      return true;
    }
    case 'tl-side': sc.side = el.getAttribute('data-side'); repaint(); return true;
    case 'tl-pick': {
      const sel = el.getAttribute('data-sel'), again = !!o.board && sc.sel === sel && sc.side === 'talent' && !sc.pop, now = Date.now();
      /* with the trees compared, a press on one's name picks it for Follow Talent Tree (reviewed 2026-12-31 on a phone: it left the comparison, and the button the step named was gone) */
      const road = sc.pop === 'auto' && pickOf(sel).kind === 'r' ? pickOf(sel).id : null;
      if (road) { if (!shutRoad(v, road)) Object.assign(pick(sc, sel), { follow: road }); repaint(); return true; }
      if (again && onBoard(v, pressOf(v, sc))) { if (now - sc.pickedAt > DOUBLE_MS) take(ctx, sc, v, repaint, o); return true; }
      shut(sc);
      if (!again) { pick(sc, sel); sc.pickedAt = now; }
      repaint();
      return true;
    }
    case 'tl-add': {
      const sel = el.getAttribute('data-sel');
      if (sc.pending) return true;
      shut(sc);
      if (sc.sel !== sel || sc.side !== 'talent') pick(sc, sel);
      if (onBoard(v, pressOf(v, sc))) take(ctx, sc, v, repaint, o); else repaint();
      return true;
    }
    case 'tl-option': sc.pick = el.getAttribute('data-pick'); repaint(); return true;
    case 'tl-take': sc.pick = el.getAttribute('data-pick') || sc.pick; take(ctx, sc, v, repaint, o); return true;
    case 'tl-vow-keep': cs.setResidue('vowSeen', el.getAttribute('data-vow')); repaint(); return true;
    case 'tl-commit': { const p = pressOf(v, sc); if (sc.pop === 'vow' && p) cs.setResidue('vowSeen', roadOf(p.id).vow.id); shut(sc); if (p && !p.block) learn(ctx, sc, v, p, repaint, o); else repaint(); return true; }
    case 'tl-both': { const { id, n } = pickOf(sc.sel); learn(ctx, sc, v, { kind: 'both', id, k: n, build: withBoth(v.b, id, STEPS[n]) }, repaint, o); return true; }
    case 'tl-skill': { const id = el.getAttribute('data-skill'); run(() => putTreeSkill(cs, id), () => ''); return true; }
    case 'tl-drop': drop(sc, v); sc.pick = null; repaint(); return true;
    case 'tl-favored': { const { id } = pickOf(sc.sel); run(() => learnTalents(who, cs, v.weapon, v.own, v.own.hearth, id), () => ''); return true; }
    case 'tl-expert': { const { id } = pickOf(sc.sel); run(() => setExpertise(who, cs, id), () => ''); return true; }
    /* ── the foot and its panels ── */
    case 'tl-pop': {
      const id = el.getAttribute('data-pop'), was = sc.pop;
      shut(sc);
      sc.pop = id && id !== was ? id : null;
      sc.follow = null;
      if (sc.pop === 'saved') readBuilds(who, cs).then((r) => { Object.assign(sc, { builds: r.ok ? r.builds : sc.builds, buildsWhy: r.ok ? '' : refusalText(r, cs) }); repaint(); });
      repaint();
      return true;
    }
    case 'tl-follow': sc.follow = el.getAttribute('data-road'); repaint(); return true;
    case 'tl-auto-on': { const road = followed(v, sc); if (!road) return true; shut(sc); Object.assign(sc, { sel: null, side: 'over' }); run(() => setTalentAuto(who, cs, v.tl.hand, road), spent); return true; }
    case 'tl-auto-off': shut(sc); run(() => setTalentAuto(who, cs, v.tl.hand, null), () => ''); return true;
    /* a reset turns Auto-Allocate off at the server, so a hero that had it on is asked for its Talent Tree again (2026-12-28: a player spent every point after it by hand) */
    case 'tl-reset': { const q = quoteOf(v), was = !!v.tl.auto && !!v.tl.hand; shut(sc); Object.assign(sc, { sel: null, side: 'over' }); if (q) run(() => resetTalents(who, cs, q.price), () => { if (was) Object.assign(sc, { pop: 'auto', follow: null }); return ''; }); else repaint(); return true; }
    case 'tl-build': { const id = Number(el.getAttribute('data-build')); sc.build = sc.build === id ? null : id; repaint(); return true; }
    case 'tl-use': {
      const b = (sc.builds || []).find((x) => x.id === sc.build), s = b && savedRow(v, b);
      if (!s || s.why) return true;
      run(() => useBuild(who, cs, b.id, s.quote.price), (r) => { keep(r); Object.assign(shut(sc), { view: null, weapon: null, sel: null, pick: null }); return ''; });
      return true;
    }
    case 'tl-delete': run(() => deleteBuild(who, cs, sc.build), (r) => { keep(r); sc.build = null; return t('roads.build_deleted'); }); return true;
    case 'tl-name': {
      const name = o.field().trim(), b = (sc.builds || []).find((x) => x.id === sc.build);
      if (b && name && name !== b.name) run(() => saveBuild(who, cs, { id: b.id, name }), (r) => { keep(r); return ''; });
      return true;
    }
    case 'tl-save': run(() => saveBuild(who, cs, { weapon: v.weapon }), (r) => { keep(r); return t('roads.build_saved'); }); return true;
    /* ── the planner ── */
    case 'tl-planner': shut(sc); sc.plan = { weapons: v.tl.weapons, hearth: v.tl.hearth, favored: null, expertise: v.tl.expertise }; Object.assign(sc, { sel: null, pick: null, side: 'talent' }); repaint(); return true;
    case 'tl-unplan': shut(sc); Object.assign(sc, { side: 'over', plan: null, sel: null, pick: null }); repaint(); return true;
    case 'tl-clear': plan(sc, v, cleanBuild({ weapon: v.weapon })); Object.assign(sc, { sel: null, pick: null }); repaint(); return true;
    case 'tl-plan-save': run(() => saveBuild(who, cs, { weapon: v.weapon, build: v.b }), (r) => { keep(r); Object.assign(sc, { plan: null, sel: null, pop: 'saved', build: null }); return t('roads.build_saved'); }); return true;
    default: return false;
  }
}
