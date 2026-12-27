// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training.js — THE TRAINING YARD: PICK A COMBAT SKILL, SEE WHAT AN HOUR COSTS, START OR STOP.
//
// The designer's board section "2026-11-13 Combat training spec"; the server half is lane/c-combat-training. A hero in
// town trains one combat skill at the yard (a fee each hour) or on the account's house dummy (no fee, once that skill
// is unlocked in the House). The yard's dummies in Havora open it, only while the server sends the `training` section
// (src/data/shell-windows.js `section`); a section that goes away closes it.
//
// Every number is the server's (CLAUDE.md §1, §6): the fee, the XP an hour and the hours to the next level are the
// section's quotes, read, never worked out. The window names a skill, a place and the fee the player SAW, and the
// server re-quotes it. The one thing drawn between answers is the running clock (since, against the server's clock).
// Start is off, and says why above it, for what the screen already knows; the server still judges, and every refusal
// reads in plain words (src/shell/training-words.js, src/data/refusal-words.js).
//
// THE RATE AND THE TRAINING ITEMS (2027-04-23-training-gear.sql, Tyler 2026-11-14: one rate for every skill and Level, the item at
// 300%; labels, the server's numbers): the quote's XP/h is the server's rate for this hero now; the item box shows the hours left on
// the skill's open item, the "Use" switch, the sealed ones held (Open) and the Arms Master's rows (Buy at the price SEEN). Every
// number is the section's; the window never works one out.
// ════════════════════════════════════════════════════════════════════════
import { trainingOf, quoteFor, runForMs, yardHoursCovered, purseShare, gearFor, offersFor, YARD_LOOK_HOURS } from '../../session/training-sections.js';
import '../../data/text/late/sinks.js';
import { startTraining, stopTraining, buyGear, openGear, useGear } from '../../session/training-intents.js';
import { itemName } from '../widgets/bits.js';
import { heroTitle } from '../hero-title.js';
import { equipmentOf, goldOf, nameOf, skillsOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { text, cls, attr, prop, rows } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { runIntent, sayOff } from '../intent-words.js';
import { jobBlock } from '../job-words.js';
import { actStopJobs } from '../stop-jobs.js';
import { skillWord, timeWords } from '../training-words.js';
import { trainingLeftOf } from '../training-now.js';
import { TRAINING_GEAR } from '../../data/training.js';
import { ITEMS } from '../../data/items.js';
import { leavingLine } from '../widgets/hunt-topbar.js';
import { connection } from '../../net/connection.js';
import { holdAsks } from '../armed-ask.js';
import { uiIron } from '../../render/ui-skin.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';

/* THE NEW INTERFACE (?ui=iron): the approved Training window (./training-iron.js), its words and its sheet fetched with it the first time it is
   drawn; players on today's look never load any of it. The body swaps the drawing and its own presses; the intents and rules here are one. */
const IRON = bodyLoader(new URL('./training-iron.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../styles/iron-training.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-training'));

/* The ground a training session runs on (src/data/hunts.js, the server half): its hunt is the run, not "out hunting". */
const YARD_GROUND = 'training_yard';
/* NO CLOCK OF ITS OWN (TR-9): the shell's display tick repaints every open window at 4 Hz, the run's clock and a pending Stop's seconds with it,
   on the one instant the hunt bar reads (shell.js passNow). A timer here repainted the window alone, between ticks. */
/* The window -> when its pending Stop was first drawn (display only): the hunt bar's own wait timing (widgets/hunt-topbar.js). */
const STOP_SINCE = new WeakMap();
const SCRATCH = new WeakMap();
const scratchOf = (cs) => {
  let s = SCRATCH.get(cs);
  if (!s) { s = holdAsks('training', { skill: null, where: 'yard', pending: false, msg: '', ask: null }, { ask: null }); SCRATCH.set(cs, s); }
  s.own = weaponSkill(cs);
  return s;
};
/* The skill the equipped weapon trains: the window opens on it, so a healer's Start never pays for Melee (played 2026-12-23). */
function weaponSkill(cs) {
  const w = ITEMS[(equipmentOf(cs) || {}).weapon];
  return w && ['ranged', 'magic'].includes(w.weaponType) ? w.weaponType : null;
}

/** The skill on the picker: the one picked here, else the equipped weapon's (`own`), else the first the server trains. Pure. */
export function skillPicked(sc, tr) {
  return [sc.skill, sc.own].find((k) => k && tr.skills.includes(k)) || tr.skills[0] || null;
}

/** Where it trains: the house only while the dummy holds the picked skill. Pure. */
export function wherePicked(sc, tr, skill) {
  const owned = !!(tr.dummy && tr.dummy.owned.includes(skill));
  return sc.where === 'house' && owned ? 'house' : 'yard';
}

/** The Level the yard opens at, while this hero is under it (the server's rate row), else 0. Pure. */
export function opensAt(tr) {
  const r = tr.rate;
  return r && r.level !== null && r.minLevel !== null && r.level < r.minLevel ? r.minLevel : 0;
}

/**
 * Why Start is off now, said above it, or '' when the server is to judge. Only what the screen already knows from the
 * server's own record: out hunting, no quote, a purse under the first hour, a dummy in use. A hero in a party trains too, by itself
 * (1687-job-then-train.sql, the rule a job has).
 */
export function startBlock(cs, tr, skill, where) {
  const b = blockOf(cs, tr, skill, where);
  if (!b) return '';
  if (b.why === 'job') return b.words;
  if (b.why === 'level') return t('training.low_level', { need: b.level });
  if (b.why === 'busy') return t('training.dummy_busy', { who: b.who });
  if (b.why === 'short') return t('training.short_gold', { fee: whole(b.fee), purse: whole(b.purse) });
  return t({ hunting: 'training.hunting', closed: 'training.closed' }[b.why]);
}

/** The same as facts, { why, ... }, or null: each window says it in its own words. */
export function blockOf(cs, tr, skill, where) {
  const h = huntOf(cs);
  if (h && !h.ended && h.huntId !== YARD_GROUND) return { why: 'hunting' };
  const job = jobBlock(cs);
  if (job) return { why: 'job', words: job };
  /* THE LEVEL GATE (the server's rate row: the Level it opens at and this hero's) */
  const need = opensAt(tr);
  if (need) return { why: 'level', level: need };
  const q = quoteFor(tr, skill);
  if (!skill || !q) return { why: 'closed' };
  if (where === 'house') return tr.dummy && tr.dummy.busy ? { why: 'busy', who: tr.dummy.busy } : null;
  const purse = goldOf(cs);
  return purse !== null && purse < q.feeH ? { why: 'short', fee: q.feeH, purse } : null;
}

export const serverNow = (cs) => { const v = typeof cs.serverNow === 'function' ? cs.serverNow() : null; return Number.isFinite(v) ? v : Date.now(); };

/* How long an ended session stays the headline (display only). */
const ENDED_SHOWS_MS = 24 * 3600000;

/**
 * THE ONE HEADLINE (docs/DESIGN_STANDARDS.md §3): the running session and when it stops, else how the last one ended when it ended by
 * itself, else what the picked place is for.
 */
function headline(cs, tr, skill, where) {
  const run = tr.run, name = nameOf(cs) || '', now = serverNow(cs);
  if (run) {
    const left = trainingLeftOf(cs, tr, now), o = { name, skill: skillWord(run.skill) };
    return left ? t(left.gold ? 'training.lead_run_gold' : 'training.lead_run_left', { ...o, time: timeWords(left.ms) }) : t('training.lead_run', o);
  }
  if (where === 'house') return t('training.lead_house', { skill: skillWord(skill) });
  const last = tr.lastStop;
  if (last && last.at !== null && now - last.at < ENDED_SHOWS_MS) {
    const o = { name, skill: skillWord(last.skill) };
    if (last.reason === 'gold_out') return t('training.lead_gold_out', o);
    if (last.reason === 'hours' && !last.hours && tr.maxHours) return t('training.lead_hours', { ...o, hours: t('training.time_hours', { count: tr.maxHours }) });
    if (last.reason === 'gold_reserve') return t('training.lead_gold_reserve', o);
    if (last.reason === 'hours' && tr.maxHours) return t('training.lead_hours', { ...o, hours: t('training.time_hours', { count: tr.maxHours }) });
  }
  return t('training.lead');
}

/** The skeleton (built once per opening). */
export function renderTraining(ctx) {
  if (ctx && ctx.character) { const sc = scratchOf(ctx.character); sc.skill = null; sc.where = 'yard'; sc.msg = ''; sc.ask = null; sc.view = null; }
  if (ctx && uiIron(ctx.doc)) return '<div class="tw-train is-iron tr"></div>';
  return '<div class="tw-train">'
    + '<p class="tw-lead"></p><p class="tw-line tw-run-keeps"></p>'
    + '<div class="tw-form">'
    + '<div class="tw-skills" role="radiogroup" aria-label="' + esc(t('training.skill_head')) + '"></div>'
    + '<div class="tw-where" role="radiogroup" aria-label="' + esc(t('training.where_head')) + '" hidden>'
    + '<button type="button" class="tw-place" role="radio" data-hs-act="where" data-where="yard">' + esc(t('training.where_yard')) + '</button>'
    + '<button type="button" class="tw-place" role="radio" data-hs-act="where" data-where="house">' + esc(t('training.where_house')) + '</button>'
    + '</div>'
    + '<p class="tw-line tw-to-level"></p><p class="tw-line tw-covers"></p><p class="tw-line tw-reserve"></p><p class="tw-line tw-cost"></p>'
    + '</div>'
    + '<section class="tw-gear" hidden>'
    + '<label class="tw-gear-use" hidden><input type="checkbox" class="tw-gear-on" data-hs-act="gear-use"><span class="tw-gear-use-text"></span></label>'
    + '<div class="tw-gear-held"></div></section>'
    /* DETAILS, closed each time the window opens (docs/DESIGN_STANDARDS.md §3 "One headline, one next step"): the rates, the running
       session's clock and fees, and the Arms Master's items. What a session costs, and when its gold ends, is never in here. */
    + '<details class="tw-more"><summary>' + esc(t('training.bar_details')) + '</summary>'
    + '<p class="tw-line tw-xp"></p><p class="tw-line tw-fee"></p><p class="tw-line tw-run-clock"></p><p class="tw-line tw-run-paid"></p><p class="tw-line tw-max"></p>'
    + '<section class="tw-gear-buys" hidden><h3 class="hs-sub">' + esc(t('sinks.gear_head')) + '</h3>'
    + '<p class="hs-note tw-gear-note"></p><div class="tw-gear-shop"></div>'
    + '<div class="tw-gear-confirm" hidden><p class="tw-gear-confirm-q"></p><div class="hw-confirm-do">'
    + '<button type="button" class="hw-primary" data-hs-act="gear-yes">' + esc(t('controls.buy')) + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="gear-no">' + esc(t('controls.cancel')) + '</button></div></div>'
    + '<p class="hs-note tw-gear-day"></p></section></details>'
    + '<div class="tw-foot"><p class="hw-why tw-off-why"></p><p class="hw-why tw-stop-why" role="status" hidden></p>'
    + '<button type="button" class="hh-tool is-primary tw-go" data-hs-act="train-start">' + esc(t('training.press_start')) + '</button>'
    + '<button type="button" class="hh-tool tw-stop" data-hs-act="train-stop" hidden>' + esc(t('controls.stop')) + '</button>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div></div>';
}

/* The skills as radio buttons: the name and the server's level, the picked one gold. */
function patchSkills(host, cs, tr, picked) {
  const levels = skillsOf(cs) || {};
  rows(host, tr.skills.map((k) => ({ k, level: levels[k] ? levels[k].level : null })), {
    key: (r) => r.k,
    build: () => { const b = host.ownerDocument.createElement('button'); b.type = 'button'; b.className = 'tw-skill'; b.setAttribute('role', 'radio');
      b.setAttribute('data-hs-act', 'skill'); b.innerHTML = '<span class="tw-skill-name"></span><b class="tw-skill-level"></b>'; return b; },
    patch: (b, r) => {
      attr(b, 'data-skill', r.k);
      attr(b, 'aria-checked', String(r.k === picked));
      text(b.querySelector('.tw-skill-name'), skillWord(r.k));
      text(b.querySelector('.tw-skill-level'), r.level === null ? '' : String(r.level));
    },
  });
}

/* The name of a skill's training item, without a size ("Training Sword"): the hours left and the switch are the skill's bank, never one item's. */
const gearName = (skill) => TRAINING_GEAR.names[skill] || skillWord(skill);

/* One row of the item box: a name, a figure, a press. */
function gearRow(doc, act, label) {
  const row = doc.createElement('div');
  row.className = 'tw-gear-row';
  row.innerHTML = '<span class="tw-gear-name"></span><span class="tw-gear-fig"></span><button type="button" class="hh-tool tw-gear-press" data-hs-act="' + act + '">' + esc(label) + '</button>';
  return row;
}

/* THE ITEM BOX for `skill` (the run's, else the picked one): the hours left, the switch, the sealed ones held, the Arms Master's rows. */
/** A training item's price, and what a purse is short of it ("250,000 gold, need 61,000 more"). Pure. */
export const gearPriceWords = (price, purse) => (purse !== null && purse < price ? t('sinks.gear_price_short', { gold: whole(price), short: whole(price - purse) })
  : t('sinks.gear_price', { gold: whole(price) }));

/** Why Buy is off for a price this purse (the server's gold) cannot meet, or null. Unknown purse: null (the server judges). Pure. */
export const gearBuyOff = (price, purse) => (Number.isSafeInteger(purse) && purse < price ? t('training.gear_short', { price: whole(price), purse: whole(purse) }) : null);

function patchGear(root, tr, skill, sc, purse) {
  const box = root.querySelector('.tw-gear');
  prop(box, 'hidden', !tr.rate || !skill);
  prop(root.querySelector('.tw-gear-buys'), 'hidden', !tr.rate || !skill);
  if (!tr.rate || !skill) return;
  const doc = root.ownerDocument;
  const g = gearFor(tr, skill);
  const shopOn = !!(tr.shop && tr.shop.on);
  const name = gearName(skill);
  /* While the items are closed (the server's switch) nothing here presses: the note says so. Otherwise every press is on, and the
     server judges it (a purse short of the price, hours still left, the day's buys): its refusal speaks with its own numbers. */
  const use = root.querySelector('.tw-gear-use');
  prop(use, 'hidden', !(shopOn && g && (g.bankedMs > 0 || g.bag.length)));
  const box2 = root.querySelector('.tw-gear-on');
  prop(box2, 'checked', !!(g && g.on));
  prop(box2, 'disabled', sc.pending);
  attr(box2, 'data-skill', skill);
  text(root.querySelector('.tw-gear-use-text'), g && g.bankedMs > 0
    ? t('training.gear_use_left', { item: name, time: timeWords(g.bankedMs) }) : t('sinks.gear_use', { item: name }));
  /* the sealed ones: the bag's, then Storage's; Open is off while an item of this skill still has hours */
  const held = g && shopOn ? g.bag.map((h) => ({ ...h, where: 'bag' })).concat(g.stored.map((h) => ({ ...h, where: 'storage' }))) : [];
  rows(root.querySelector('.tw-gear-held'), held, {
    key: (h) => h.where + ':' + h.item,
    build: () => gearRow(doc, 'gear-open', t('training.press_open')),
    patch: (row, h) => {
      text(row.querySelector('.tw-gear-name'), h.bound ? t('sinks.gear_bound', { item: itemName(h.item) }) : itemName(h.item));
      text(row.querySelector('.tw-gear-fig'), t(h.where === 'bag' ? 'sinks.gear_in_bag' : 'sinks.gear_in_storage', { count: h.qty }));
      const b = row.querySelector('.tw-gear-press');
      attr(b, 'data-item', h.item);
      prop(b, 'disabled', sc.pending);
    },
  });
  /* the Arms Master's rows, at the server's price */
  rows(root.querySelector('.tw-gear-shop'), shopOn ? offersFor(tr, skill) : [], {
    key: (o) => o.item,
    build: () => gearRow(doc, 'gear-buy', t('training.press_buy')),
    patch: (row, o) => {
      text(row.querySelector('.tw-gear-name'), itemName(o.item));
      text(row.querySelector('.tw-gear-fig'), gearPriceWords(o.price, purse));
      const b = row.querySelector('.tw-gear-press');
      attr(b, 'data-item', o.item);
      /* live audit 2026-12-07: Buy looked live on a purse short of it; off by the server's gold, the why as its tooltip */
      const why = gearBuyOff(o.price, purse);
      prop(b, 'disabled', sc.pending || !!why);
      attr(b, 'data-off-why', why);
      attr(b, 'title', why);
    },
  });
  /* THE CONFIRM (the House dummy's pattern): Buy only asks; Buy in the confirm sends the one purchase at the price shown. An ask whose
     row the server no longer offers at that price (or a closed shop) is dropped. */
  const ask = sc.ask && shopOn ? offersFor(tr, skill).find((o) => o.item === sc.ask.item && o.price === sc.ask.price) : null;
  if (!ask) sc.ask = null;
  const cf = root.querySelector('.tw-gear-confirm');
  prop(cf, 'hidden', !ask);
  text(cf.querySelector('.tw-gear-confirm-q'), ask ? t('sinks.gear_confirm', { item: itemName(ask.item), price: whole(ask.price) }) : '');
  prop(cf.querySelector('[data-hs-act="gear-yes"]'), 'disabled', sc.pending);
  text(root.querySelector('.tw-gear-note'), !shopOn ? t('training.gear_closed') : t('sinks.gear_card', { skill: skillWord(skill) }));
  const day = shopOn && tr.shop.max !== null ? t('sinks.gear_today', { today: tr.shop.today, max: tr.shop.max }) : '';
  prop(root.querySelector('.tw-gear-day'), 'hidden', !day);
  text(root.querySelector('.tw-gear-day'), day);
}

/** A STOP PENDING (post-140 audit C10: the window stood unchanged for 16 s after Stop): the words the hunt bar says
    (widgets/hunt-topbar.js leavingLine), counted to the SERVER's close (CharacterSession.leaveCountdown: a training leave closes at
    the press, 2027-05-20-yard-stop.sql), until the server's run is over; '' while none pends. `root` keeps when it was first drawn. */
export function stoppingWords(ctx, cs, root, run) {
  const cd = run && typeof cs.leaveCountdown === 'function' ? cs.leaveCountdown(typeof ctx.passNow === 'function' ? ctx.passNow() : undefined) : null;
  const at = typeof ctx.now === 'function' ? ctx.now() : Date.now();
  if (cd === null) STOP_SINCE.delete(root);
  else if (!STOP_SINCE.has(root) || cd.phase === 'counting') STOP_SINCE.set(root, at);
  return cd !== null ? leavingLine(cd, at - STOP_SINCE.get(root), connection.state()) : '';
}

renderTraining.patch = function patchTraining(body, ctx) {
  const cs = ctx.character;
  const root = body.querySelector('.tw-train');
  if (!cs || !root) return;
  const tr = trainingOf(cs);
  if (!tr) { if (ctx.wm && typeof ctx.wm.close === 'function') ctx.wm.close('training'); return; }
  const sc = scratchOf(cs);
  if (root.classList.contains('is-iron')) {
    if (!IRON.body) { text(root, IRON.words()); IRON.load(() => ctx.refresh('training')); return; }
    IRON.body.patchIron(root, ctx, cs, tr, sc);
    return;
  }
  const purse = goldOf(cs), run = tr.run;

  /* THE CHOICES */
  prop(root.querySelector('.tw-form'), 'hidden', !!run);
  const skill = skillPicked(sc, tr), where = wherePicked(sc, tr, skill);
  /* UNDER ITS LEVEL the window is one line, what the yard is and when it opens, never a wall of prices over a dead Start (2026-12-18) */
  const locked = run ? 0 : opensAt(tr);
  cls(root, 'is-locked', !!locked);
  cls(root, 'is-running', !!run);
  text(root.querySelector('.tw-lead'), locked ? t('training.lead_locked', { level: locked }) : headline(cs, tr, skill, where));
  /* what "until the gold runs out" leaves in the purse (played on v0.3.40: Start said it, and the run did not) */
  text(root.querySelector('.tw-run-keeps'), run && run.where === 'yard' && run.reserve ? t('training.reserve', { gold: whole(run.reserve) }) : '');
  patchSkills(root.querySelector('.tw-skills'), cs, tr, skill);
  const q = quoteFor(tr, run ? run.skill : skill);
  text(root.querySelector('.tw-to-level'), q && q.hoursToNext !== null && q.level !== null
    ? t('training.to_level', { hours: t('training.time_hours', { count: Math.max(1, q.hoursToNext) }), skill: skillWord(q.skill), level: q.level + 1 }) : '');
  prop(root.querySelector('.tw-where'), 'hidden', !(tr.dummy && tr.dummy.owned.includes(skill)));
  for (const b of root.querySelectorAll('.tw-place')) attr(b, 'aria-checked', String(b.getAttribute('data-where') === where));
  /* HOW LONG THE GOLD LASTS, before the press (Tyler 2026-12-20: a night in the yard ended after 3 hours with no word of it) */
  const sk = (skillsOf(cs) || {})[skill];
  /* no longest session (tr.maxHours null, Tyler 2026-12-21): the count looks a week ahead, and past that the gold is no limit worth naming */
  const look = tr.maxHours || YARD_LOOK_HOURS;
  /* ...counted above the Gold Reserve the start keeps (1790: half the purse, or 12 hours of the fee if more) and over the purse's share
     this hero spends while the account's other heroes train from it too (one purse: three heroes "covered" three days each and spent it in one) */
  const reserve = where === 'yard' && q ? q.reserve : null, others = tr.others;
  const spend = purse !== null ? purseShare(Math.max(0, purse - (reserve || 0)), q ? q.feeH : 0, others) : null;
  const covers = where === 'yard' && q && q.xpH !== null && sk && spend !== null ? yardHoursCovered(skill, sk.xp, q.xpH, spend, look) : 0;
  text(root.querySelector('.tw-reserve'), reserve ? t('training.reserve', { gold: whole(reserve) }) : '');
  const hourly = where === 'yard' && q ? q.feeH + (others ? others.feeH : 0) : 0, many = others && others.n > 0;
  text(root.querySelector('.tw-cost'), hourly ? t(many ? 'training.cost_all' : 'training.cost', { hour: whole(hourly), day: whole(hourly * 24), count: many ? others.n + 1 : 1 }) : '');
  text(root.querySelector('.tw-covers'), !covers ? '' : !tr.maxHours ? t(covers < look ? 'training.covers_open' : 'training.covers_week', { hours: covers })
    : covers < tr.maxHours ? t('training.covers', { hours: covers, max: tr.maxHours }) : t('training.covers_all', { max: tr.maxHours }));
  for (const b of root.querySelectorAll('.tw-skill, .tw-place')) prop(b, 'disabled', sc.pending);

  /* DETAILS. The server's rate for this hero now, each skill its own (Defense 15%): the item's (300%) while that skill's item time runs
     and its switch is on, as the quote says (1201: never guessed from a number, since Defense's 300% is no other skill's rate) */
  text(root.querySelector('.tw-xp'), q && q.xpH !== null ? t(q.item ? 'training.xp_item' : 'training.xp', { xp: whole(q.xpH), skill: skillWord(q.skill) }) : '');
  text(root.querySelector('.tw-fee'), run && run.where === 'yard' ? t('training.fee', { gold: whole(run.feeH) }) : '');
  text(root.querySelector('.tw-run-clock'), run ? t('training.run_clock', { time: timeWords(runForMs(run, serverNow(cs))) }) : '');
  text(root.querySelector('.tw-run-paid'), run && run.where === 'yard' ? t('training.run_paid', { gold: whole(run.paid) }) : '');
  text(root.querySelector('.tw-max'), !run && !covers && tr.maxHours ? t('training.max_hours', { hours: tr.maxHours }) : '');
  patchGear(root, tr, run ? run.skill : skill, sc, purse);

  /* THE PRESS: Start while nothing runs (off, with why), Stop while one does */
  const block = run ? '' : startBlock(cs, tr, skill, where);
  const go = root.querySelector('.tw-go'), stop = root.querySelector('.tw-stop');
  prop(go, 'hidden', !!run);
  prop(stop, 'hidden', !run);
  /* the hour's fee stands on the press that pays it, once */
  text(go, where === 'house' || !q ? t('training.press_start') : t('training.press_start_fee', { gold: whole(q.feeH) }));
  prop(go, 'disabled', sc.pending || !!block);
  const stopping = stoppingWords(ctx, cs, root, run);
  prop(stop, 'disabled', sc.pending || !!stopping);
  attr(stop, 'data-off-why', stopping || null);
  text(root.querySelector('.tw-stop-why'), stopping);
  prop(root.querySelector('.tw-stop-why'), 'hidden', !stopping);
  attr(go, 'data-off-why', block || null);
  text(root.querySelector('.tw-off-why'), block);
  text(root.querySelector('.hh-intent-msg'), sc.msg);
};

renderTraining.act = function actTraining(ctx, body, action, ev, el) {
  const iron = !!body.querySelector('.tw-train.is-iron');
  if (ev.type !== 'click' && !iron) return false;
  const cs = ctx.character;
  if (!cs) return false;
  const sc = scratchOf(cs);
  const repaint = () => ctx.refresh('training');
  const tr = trainingOf(cs);
  if (!tr || (iron && !IRON.body)) return false;
  if (iron && IRON.body.actIron(ctx, cs, tr, sc, action, ev, el, repaint)) return true;
  if (ev.type !== 'click') return false;
  if (action === 'skill') { const k = el.getAttribute('data-skill'); if (tr.skills.includes(k)) { sc.skill = k; sc.msg = ''; repaint(); } return true; }
  if (action === 'where') { sc.where = el.getAttribute('data-where') === 'house' ? 'house' : 'yard'; sc.msg = ''; repaint(); return true; }
  if (sc.pending || !ctx.account) return false;
  if (action === 'train-start') {
    const skill = skillPicked(sc, tr), where = wherePicked(sc, tr, skill), q = quoteFor(tr, skill);
    if (startBlock(cs, tr, skill, where) || !q) { repaint(); return true; }
    const stop = iron ? IRON.body.stopToSend(cs, tr, sc) : null;
    runIntent(sc, repaint, () => startTraining(ctx.account, cs, { skill, where, feeSeen: where === 'house' ? 0 : q.feeH, stop }), t('training.busy_start'),
      () => t('training.started'), cs);
    return true;
  }
  if (action === 'stop-jobs') { actStopJobs(ctx, sc, repaint, false); return true; }
  if (action === 'train-stop') {
    runIntent(sc, repaint, () => stopTraining(cs), t('training.busy_stop'), () => '', cs);
    return true;
  }
  /* THE TRAINING ITEMS: the server's row (an offer's price as SEEN, a held item's id), never a number of the window's own */
  if (action === 'gear-buy') {
    const item = el.getAttribute('data-item'), o = tr.offers.find((x) => x.item === item);
    /* a purse short of it says so and asks nothing (QA pass 11 F8: 250,000 asked of a purse under 190,000) */
    const have = goldOf(cs), short = !!o && have !== null && have < o.price;
    sc.ask = o && !short ? { item: o.item, price: o.price } : null;
    if (short && sayOff(sc, repaint, t('training.gear_short', { price: whole(o.price), purse: whole(have) }))) return true;
    sc.msg = '';
    repaint();
    return true;
  }
  if (action === 'gear-no') { sc.ask = null; repaint(); return true; }
  if (action === 'gear-yes') {
    const ask = sc.ask, o = ask && tr.offers.find((x) => x.item === ask.item && x.price === ask.price);
    sc.ask = null;
    if (!o) { repaint(); return true; }
    runIntent(sc, repaint, () => buyGear(ctx.account, cs, o.item, o.price), t('sinks.gear_busy_buy'), () => t('sinks.gear_bought', { item: itemName(o.item) }), cs);
    return true;
  }
  if (action === 'gear-open') {
    const item = el.getAttribute('data-item');
    const g = tr.gear.find((x) => x.bag.concat(x.stored).some((h) => h.item === item));
    if (!g) { repaint(); return true; }
    runIntent(sc, repaint, () => openGear(ctx.account, cs, item), t('sinks.gear_busy_open'), () => t('sinks.gear_opened', { item: itemName(item) }), cs);
    return true;
  }
  if (action === 'gear-use') {
    const skill = el.getAttribute('data-skill'), g = gearFor(tr, skill);
    if (!skill) return true;
    runIntent(sc, repaint, () => useGear(ctx.account, cs, skill, !(g && g.on)), '', () => '', cs);
    return true;
  }
  return false;
};

/* the pointer over a plaque, a figure or an hour (./training-iron.js, under the new interface; today's window answers clicks alone) */
renderTraining.events = Object.freeze(['mouseover', 'mouseout']);
renderTraining.title = (ctx) => (ctx && uiIron(ctx.doc) ? heroTitle(ctx, t('training.an_title')) : null);
