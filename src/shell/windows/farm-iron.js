// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/farm-iron.js — THE FARM AS A FIELD SEEN FROM ABOVE (?ui=iron; the owner's approved Farm, 2026-12-22): a soil bed a plot with its
// crop in it and a board under it, and beside the field the whole field in one press, or the plot picked, or the seeds for an empty one.
//
// ./farm-body.js fetches this drawing, its words and its sheet the first time the Farm is drawn under the new interface. It sends nothing: a press
// it doesn't answer itself (a plot picked, a question asked) goes on to ./farm-body.js's own, by the same names, so the intents, refusals and
// the server's bill are one. `sc.view` is what only this drawing keeps: every empty plot or one, and the question that stands.
// Every number is the server's or a data row's; the server sends no time a watering has left, so a bed says Watered or Dry.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/farm.js';
import '../../data/text/late/estate.js';
import { readyInMs } from '../../session/farm-sections.js';
import { homeOf } from '../../session/home-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { CROPS } from '../../data/gathering.js';
import { PROPERTY_TIERS } from '../../data/homestead-tiers.js';
import { requiredPlotLevel, unlockedCrops, emptyPlotIndices, REGROW_LIMITS, MAX_PLOT_LEVEL, WATER_WINDOW_H, WATER_RATE } from '../../core/farm.js';
import { jobRecipes, cropXp } from '../../core/trades.js';
import { DRINK_ITEMS } from '../../data/drinks.js';
import { IK } from '../../render/iron-kit.js';
import { attr, cls, markup } from '../../render/paint.js';
import { gold, whole, shortTime } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemIconHtml, itemName } from '../widgets/bits.js';
import { t } from '../../render/player-text.js';
import { showHtml, hideTip } from './item-tip.js';
import { targetOf } from '../goto.js';
import { holderOf } from '../job-words.js';
import { billOf, cropMakes, emptyRows, ownCrop } from './farm-tend.js';
import { buildFrame, paintScene, keepingFocus, saidHtml, purseHtml, afterHtml, actsHtml, iconHtml, askHtml } from './town-iron/frame.js';
import { BED, fieldPlan, fieldCanvas, bedCanvas } from './town-iron/field.js';
import { pxCss } from './town-iron/strip.js';

const viewOf = (sc) => sc.view || (sc.view = { all: false, ask: null });
const cropName = (id) => (CROPS[id] && CROPS[id].name) || itemName(id);
const words = (n) => (Number.isSafeInteger(n) ? whole(n) : '–');
const time = (ms) => (Math.ceil(ms / 60000) <= 1 ? t('farm.time_under_minute') : shortTime(Math.ceil(ms / 60000) * 60000));

/* WHAT A HARVEST GIVES (1123-farm-press-tries.sql): a rolled count of tries, each the Farming job's set of the crop, and Farming XP a try */
let SETS = null;
const setOf = (crop) => { if (!SETS) SETS = new Map(jobRecipes().filter((j) => j.trade === 'farming').map((j) => [j.face, j.out])); return SETS.get(CROPS[crop].prod) || 1; };
const range = (low, high) => t('estate.range', { low: whole(low), high: whole(high) });
const yieldOf = (crop, n = 1) => CROPS[crop].yield.map((y) => y * setOf(crop) * n);
const xpOf = (crop, n = 1) => CROPS[crop].yield.map((y) => y * cropXp() * n);
const vineRuns = (crop) => (CROPS[crop].regrows ? 1 + (REGROW_LIMITS[crop] || 0) : 0);
/* a vine that stays in the ground after this harvest: its harvests left past it (null: no limit), else 0 */
const staysFor = (p) => (!p.extra && CROPS[p.crop] && CROPS[p.crop].regrows ? p.regrowsLeft : 0);

const totalMs = (crop) => CROPS[crop].hours * 3600000;
const fracOf = (st, p) => (p.ready ? 1 : Math.max(0, Math.min(1, 1 - readyInMs(st.land, p, st.now) / totalMs(p.crop))));
/* the four pictures of a crop: sown, up, grown, ripe */
const stageOf = (st, p) => { const f = fracOf(st, p); return p.ready ? 3 : f > 0.62 ? 2 : f > 0.3 ? 1 : 0; };

/* the beds, then any extra one past the land's, as ./farm-body.js lists them */
function bedsOf(st) {
  const extras = Array.from(st.land.plots.keys()).filter((i) => i >= st.land.cap).sort((a, b) => a - b);
  return Array.from({ length: st.land.cap }, (_, i) => i).concat(extras).map((i) => ({ i, p: known(st.land.plots.get(i)) }));
}
const known = (p) => (p && CROPS[p.crop] ? p : null);
/* the plots each later deed digs, nearest first: the property's tier index for each */
function laterLots(cs) {
  const home = homeOf(cs), out = [];
  if (!home) return out;
  for (let k = home.tier + 1; k < PROPERTY_TIERS.length; k++) for (let n = PROPERTY_TIERS[k - 1].plots; n < PROPERTY_TIERS[k].plots; n++) out.push(k);
  return out;
}

function fieldHtml(st, plan, beds, lots, pick) {
  const at = (n) => { const [X, Y] = plan.at(n); return ' style="' + pxCss({ left: X * 2 - 4, top: Y * 2 - 4, width: BED.w * 2 + 8, height: (BED.h + BED.board) * 2 + 12 }) + '"'; };
  return beds.map(({ i, p }, n) => {
    const says = !p ? t('estate.board_plant') : p.ready ? t('farm.plot_ready') : time(readyInMs(st.land, p, st.now)), name = p ? cropName(p.crop) : t('farm.plot_empty');
    return '<button type="button" class="ti-bed' + (p && p.ready ? ' is-ready' : '') + '" data-hs-act="plot" data-plot="' + i + '" aria-pressed="' + (pick === i) + '" aria-label="' + esc(t('estate.bed_aria', { n: i + 1, crop: name, state: says })) + '"' + at(n) + '>'
      + (p && p.ready ? '<i class="ti-glint"></i><i class="ti-glint"></i><i class="ti-glint"></i>' : '')
      + '<span class="ti-board"><b>' + esc(name) + '</b><em>' + esc(says) + '</em>' + (p && !p.ready ? '<u style="width:' + Math.round(fracOf(st, p) * 100) + '%"></u>' : '') + '</span></button>';
  }).join('') + lots.map((tier, j) => '<button type="button" class="ti-bed is-lot' + (tier === lots[0] ? '' : ' is-far') + '" data-hs-act="lot" data-id="' + tier + '"' + at(beds.length + j) + '><span class="ti-board"><b>'
    + esc(t('estate.lot', { home: PROPERTY_TIERS[tier].name })) + '</b></span></button>').join('');
}

function patchField(host, ctx, st, sc) {
  if (!host.querySelector('.ti-field')) host.innerHTML = '<div class="ti-field"><div class="ti-canvas"></div><div class="ti-beds"></div></div>';
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  const beds = bedsOf(st), later = laterLots(st.cs), plan = fieldPlan(w, h, beds.length, later.length), lots = later.slice(0, plan.lots);
  const drawn = beds.map(({ p }) => (p ? { crop: p.crop, stage: stageOf(st, p), wet: !p.ready && !p.waterable, ready: p.ready } : null)), near = lots.map((k) => k === lots[0]);
  const field = host.querySelector('.ti-field');
  attr(field, 'style', pxCss({ width: plan.w * 2, height: plan.h * 2 }));
  markup(host.querySelector('.ti-beds'), fieldHtml(st, plan, beds, lots, sc.pick));
  paintScene(ctx.doc, host.querySelector('.ti-canvas'), 'farm', JSON.stringify([w, h, drawn, near]), (box) => box.replaceChildren(fieldCanvas(plan, drawn, near)));
}

/* ── THE COUNTER ── */

const plain = (o = {}) => Object.assign({ harvest: [], seeds: [], vines: [], water: 0, empty: [], gold: 0, work: false }, o);
/* THE SERVER'S BILL (./farm-tend.js billOf) as this counter lists it: the ready plots by crop, each seed's source, the vines that need none */
function readBill(st, b) {
  if (!b) return plain();
  const { all, pick } = b, ripe = all.harvest.map((i) => known(st.land.plots.get(i))).filter(Boolean), by = new Map(), vines = new Map();
  for (const p of ripe) {
    by.set(p.crop, (by.get(p.crop) || 0) + 1);
    if (staysFor(p) !== 0) { if (!vines.has(p.crop)) vines.set(p.crop, { crop: p.crop, n: 0, left: staysFor(p) }); vines.get(p.crop).n++; }
  }
  const seeds = pick ? (pick.plant ? [{ crop: pick.crop, held: pick.bag + pick.storage, buy: pick.buy, gold: pick.gold }] : []) : all.seeds.map((l) => ({ crop: l.crop, held: l.bag + l.storage, buy: l.buy, gold: l.gold }));
  const seed = pick && CROPS[pick.crop] ? CROPS[pick.crop].seed : null;
  const empty = pick ? (pick.why ? pick.empty.map((i) => ({ i, why: pick.why, crop: pick.crop, seed, need: CROPS[pick.crop] ? CROPS[pick.crop].req : null })) : []) : all.empty;
  return plain({ harvest: [...by], seeds: seeds.filter((l) => CROPS[l.crop]), vines: [...vines.values()], water: pick ? pick.water : all.water.length, empty: emptyRows(empty), gold: b.gold, work: b.work });
}

const seedLine = (name, value, sub, kind) => '<div class="ti-seed' + (kind ? ' is-' + kind : '') + '"><b>' + esc(name) + '</b><em>' + esc(value) + '</em><small>' + esc(sub) + '</small></div>';
function seedRows(l) {
  const sub = t('estate.seed_grows', { hours: CROPS[l.crop].hours, range: range(...yieldOf(l.crop)) }), name = itemName(CROPS[l.crop].seed);
  return (l.held > 0 ? seedLine(t('estate.seed_count', { seed: name, n: whole(l.held) }), t('estate.seed_stored'), sub) : '')
    + (l.buy > 0 ? seedLine(t('estate.seed_count', { seed: name, n: whole(l.buy) }), gold(l.gold), sub, 'buy') : '');
}
const vineRow = (v) => seedLine(v.n > 1 ? t('estate.seed_count', { seed: cropName(v.crop), n: v.n }) : cropName(v.crop), t('estate.vine_free'),
  v.left === null ? t('estate.vine_endless', { hours: CROPS[v.crop].hours }) : t('estate.vine_left', { hours: CROPS[v.crop].hours, count: v.left }), 'vine');

/* the next crop the field ripens, while something still grows */
function nextRow(st) {
  let best = null;
  for (const p of st.land.plots.values()) { const ms = known(p) && !p.ready ? readyInMs(st.land, p, st.now) : 0; if (ms > 0 && (!best || ms < best.ms)) best = { ms, crop: p.crop }; }
  return best ? IK.row(t('estate.next_harvest'), t('estate.next_harvest_in', { crop: cropName(best.crop), time: time(best.ms) })) : '';
}

/* A FIELD NEVER PLANTED HAS NO PREVIOUS CROP (playtest 2026-12-24: a new hero with 8 Turnip Seeds and two bare plots read "Nothing to Tend"): the crop
   it holds the most seeds of is picked, one whose bill costs nothing, and never over the player's own pick */
export function firstCrop(all) {
  if (!all || ownCrop(all)) return null;
  const free = [...all.choices.values()].filter((c) => CROPS[c.crop] && c.plant > 0 && c.gold === 0);
  return free.reduce((a, c) => (!a || c.bag + c.storage > a.bag + a.storage ? c : a), null);
}

function pickRow(ctx, st, sc, b) {
  const crops = b ? [...b.all.choices.keys()].filter((c) => CROPS[c]) : [];
  if (!crops.length) return '';
  return '<div class="ti-crops" role="group" aria-label="' + esc(t('farm.tend_pick')) + '">'
    + (ownCrop(b.all) ? '<button type="button" class="hh-seg" data-hs-act="tendpick" data-crop="" aria-pressed="' + !sc.tendCrop + '">' + esc(t('estate.previous')) + '</button>' : '')
    + crops.map((c) => { const n = st.seeds.get(CROPS[c].seed) || 0;
      return '<button type="button" class="ik-sock v0' + (sc.tendCrop === c ? ' is-sel' : '') + '" data-hs-act="tendpick" data-crop="' + esc(c) + '" aria-pressed="' + (sc.tendCrop === c) + '" aria-label="' + esc(cropName(c)) + '">'
        + itemIconHtml(ctx.glyphs, CROPS[c].prod) + '<span class="ik-q' + (n ? '' : ' is-none') + '">' + esc(whole(n)) + '</span></button>'; }).join('') + '</div>';
}

function soilHtml(st, sc) {
  const lv = st.land.plotLevel, up = st.land.upgrade, short = !!up && st.purse !== null && st.purse < up.gold, low = !!up && (st.farming === null || st.farming < up.farming);
  let h = IK.sec(t('estate.sec_farming')) + IK.row(t('estate.farming_level'), words(st.farming)) + IK.row(t('estate.farm_plots'), whole(st.land.cap)) + IK.sec(t('estate.sec_soil'))
    + IK.row(t('estate.soil_grade'), t('estate.of', { n: lv, total: MAX_PLOT_LEVEL }));
  if (!up) return h + IK.row(t('estate.crops_unlocked'), t('estate.crops_all'));
  h += IK.row(t('estate.next_crops'), opens(up)) + IK.row(t('estate.requires'), t('estate.needs_farming', { level: up.farming }), low ? { tone: 'loss' } : {});
  return h + actsHtml(IK.btn(t('estate.priced', { action: t('estate.improve'), price: gold(up.gold) }), { act: 'soil-ask', off: low || short || sc.pending, cls: 'is-wide' })) + (short && !low ? afterHtml(st.purse, up.gold) : '');
}
const opens = (up) => unlockedCrops(up.level).filter((c) => requiredPlotLevel(c) === up.level).map(cropName).join(', ');

/** The hours a crop of `h` takes watered once, as it is planted: the press that plants it waters it (2026-12-27, 34: "Growth Time 4h", then the plots said 2h). Pure. */
export const wetHours = (h) => (h <= WATER_WINDOW_H * WATER_RATE ? h / WATER_RATE : h - WATER_WINDOW_H * (WATER_RATE - 1));

function tendPanel(ctx, st, sc) {
  if (!sc.tendCrop) sc.tendCrop = (firstCrop((billOf(st.cs, sc) || {}).all) || { crop: null }).crop;
  const b = billOf(st.cs, sc), bill = readBill(st, b), pick = sc.tendCrop && CROPS[sc.tendCrop] ? sc.tendCrop : null, next = nextRow(st);
  let pan = IK.sec(t('estate.tend')) + pickRow(ctx, st, sc, b);
  if (pick) pan += IK.row(t('estate.growth'), t('estate.grow_wet', { hours: CROPS[pick].hours, wet: wetHours(CROPS[pick].hours) })) + IK.row(t('estate.yield_plot'), t('estate.yield', { crop: cropName(pick), range: range(...yieldOf(pick)) }))
    + (vineRuns(pick) ? IK.row(t('estate.vine_harvests'), whole(vineRuns(pick))) : '');
  if (bill.harvest.length || next) pan += IK.sec(t('estate.sec_harvest'));
  if (bill.harvest.length) {
    pan += bill.harvest.map(([c, n]) => IK.row(t('estate.crop_plots', { crop: cropName(c), count: n }), range(...yieldOf(c, n)))).join('');
    const sum = [0, 1].map((k) => bill.harvest.reduce((s, [c, n]) => s + xpOf(c, n)[k], 0));
    pan += IK.row(t('estate.farming_xp'), range(sum[0], sum[1]));
  }
  pan += next;
  const need = bill.seeds.reduce((n, l) => n + l.held + l.buy, 0), planted = bill.seeds.length || bill.vines.length;
  if (planted || bill.water) pan += IK.sec(t(planted ? (bill.water ? 'estate.sec_seeds_water' : 'estate.sec_seeds') : 'estate.sec_water'));
  if (planted) pan += IK.row(t('estate.seeds_required'), need ? whole(need) : t('estate.cost_none')) + bill.seeds.map(seedRows).join('') + bill.vines.map(vineRow).join('');
  if (bill.water) pan += IK.row(t('estate.water_plots'), whole(bill.water));
  if (bill.empty.length) pan += IK.sec(t('estate.sec_empty')) + bill.empty.map(([k, v]) => IK.row(k, v, { cls: 'is-why' })).join('');
  /* nothing to do here for want of seeds a mate holds */
  const bare = !bill.work && st.land.plots.size < st.land.cap ? seedList(st).filter((r) => !r.why).map((r) => ({ id: r.id, mate: heldBy(ctx, st, r.id) })).find((r) => r.mate) : null;
  if (bare) pan += IK.sec(t('estate.sec_seeds')) + IK.row(itemName(CROPS[bare.id].seed), t('summary.rp_held', { name: bare.mate.name })) + actsHtml(fetchBtn(bare.mate, sc));
  const go = !bill.work ? t('estate.tend_none') : bill.gold ? t('estate.priced', { action: t('estate.tend'), price: gold(bill.gold) }) : t('estate.tend');
  return { top: null, pan: pan + soilHtml(st, sc), foot: (bill.gold ? IK.row(t('estate.seed_cost'), gold(bill.gold)) + (st.purse === null ? '' : afterHtml(st.purse, bill.gold)) : bill.work ? IK.row(t('estate.cost'), t('estate.cost_none')) : '')
    + actsHtml(IK.btn(go, { act: 'tend', primary: bill.work, off: !bill.work || sc.pending, cls: 'is-wide' }), IK.btn(t('estate.buy_seeds'), { act: 'shop' }), IK.btn(t('estate.view_house'), { act: 'house' })) };
}

const back = () => IK.btn(t('estate.back_field'), { act: 'unpick', cls: 'is-wide' });
/* what a crop becomes: its mana drink with the mana it gives, else what it is cooked into */
function makesRow(crop) {
  const job = jobRecipes().find((j) => j.trade === 'cooking' && j.inputs[CROPS[crop].prod] && DRINK_ITEMS[j.face]);
  if (job) return IK.row(t('estate.makes'), t('estate.makes_mana', { drink: DRINK_ITEMS[job.face].n, mana: whole(DRINK_ITEMS[job.face].mana) }));
  const says = cropMakes(crop);
  return says ? '<p class="ti-note">' + esc(says) + '</p>' : '';
}

function plotPresses(st, sc, p, i, held, price) {
  const on = (label, act, o) => IK.btn(label, Object.assign({ act, off: sc.pending, attrs: { 'data-plot': i } }, o)), stays = staysFor(p);
  if (!p.ready) return on(t(p.waterable ? 'farm.water' : 'farm.watered'), 'water', { primary: p.waterable, off: !p.waterable || sc.pending, cls: 'is-wide' });
  if (p.extra) return on(t('farm.harvest'), 'leave', { primary: true, cls: 'is-wide' });
  if (stays !== 0) return on(t('farm.harvest'), 'leave', { primary: true }) + on(t('estate.clear'), 'clear-ask');
  const buys = held < 1, can = !buys || (price !== undefined && st.purse !== null && st.purse >= price);
  return on(buys && price !== undefined ? t('estate.priced', { action: t('estate.replant'), price: gold(price) }) : t('estate.replant'), 'harvest', { primary: can, off: !can || sc.pending, cls: 'is-wide' }) + on(t('estate.harvest_only'), 'leave', { cls: 'is-wide' });
}

function plotPanel(ctx, st, sc, p) {
  const c = CROPS[p.crop], i = p.i, stays = staysFor(p), held = st.seeds.get(c.seed) || 0, price = st.prices.get(c.seed), ms = readyInMs(st.land, p, st.now);
  let pan = '<h3 class="ti-nm">' + esc(c.name) + '</h3><p class="ti-ty">' + esc(p.byName ? t('estate.plot_by', { n: i + 1, name: p.byName }) : t('estate.plot', { n: i + 1 })) + '</p>'
    + IK.bar('xp', fracOf(st, p), p.ready ? t('estate.ripe') : ms > 0 ? t('estate.remaining', { time: time(ms) }) : t('farm.plot_checking'));
  if (!p.ready) pan += IK.row(t('estate.water_state'), t(p.waterable ? 'estate.dry' : 'farm.watered'), p.waterable ? { tone: 'loss' } : {}) + IK.row(t('estate.watering'), t('estate.watering_does'));
  pan += IK.row(t('estate.sec_harvest'), t('estate.yield', { crop: c.name, range: range(...yieldOf(p.crop)) })) + IK.row(t('estate.farming_xp'), range(...xpOf(p.crop))) + IK.row(t('estate.collected_by'), nameOf(st.cs) || '') + makesRow(p.crop);
  if (p.extra) pan += IK.row(t('estate.extra_plot'), t('estate.extra_once'));
  else if (c.regrows && p.regrowsLeft !== null) pan += IK.row(t('estate.vine_remaining'), whole(p.regrowsLeft + 1));
  if (stays === 0 && !p.extra) pan += IK.row(t('estate.seeds_owned'), whole(held)) + (price === undefined ? '' : IK.row(t('estate.seed_price'), gold(price)));
  return { top: { crop: p.crop, stage: stageOf(st, p), wet: !p.ready && !p.waterable }, pan, foot: actsHtml(plotPresses(st, sc, p, i, held, price), back()) };
}

/* SEEDS IN ANOTHER HERO'S BAG (reviews 2026-12-28: 0 seeds and "Nothing to Tend", with 8 in a mate's bag): who in town holds them, and the press that puts them
   in Storage, which every hero plants from */
const heldBy = (ctx, st, crop) => holderOf(ctx.peers ? ctx.peers() : null, st.cs, { item: CROPS[crop].seed, lack: 1 });
const fetchBtn = (h, sc) => IK.btn(t('work.job_fetch'), { act: 'seedfetch', off: sc.pending, attrs: { 'data-slot': h.slot, 'data-item': h.item } });

/* the seeds an empty plot can take, then the next few that ask for more Farming or better soil; a retired crop still grows and is never sown (farm-body.js patchSow) */
function seedList(st) {
  const tier = new Set(unlockedCrops(st.land.plotLevel)), all = Object.keys(CROPS).filter((id) => !('retired' in CROPS[id])).map((id) => {
    const why = st.farming === null ? t('farm.why_reading') : st.farming < CROPS[id].req ? t('estate.needs_farming_full', { level: CROPS[id].req }) : !tier.has(id) ? t('estate.needs_soil', { level: requiredPlotLevel(id) }) : '';
    return { id, why, held: st.seeds.get(CROPS[id].seed) || 0 };
  });
  return all.filter((r) => !r.why).concat(all.filter((r) => r.why).slice(0, 3));
}
function sowPanel(ctx, st, sc, view) {
  const empties = emptyPlotIndices(Array.from({ length: st.land.cap }, (_, k) => st.land.plots.get(k) || null), st.land.cap), all = view.all && empties.length > 1;
  let pan = IK.sec(t('estate.choose_seed'));
  if (empties.length > 1) pan += '<div class="ti-pick" role="group">' + [[false, t('estate.plot', { n: sc.pick + 1 })], [true, t('estate.all_empty', { n: empties.length })]].map(([v, w]) => '<button type="button" class="hh-seg" data-hs-act="sowmany" data-all="' + v + '" aria-pressed="' + (v === all) + '">' + esc(w) + '</button>').join('') + '</div>';
  pan += seedList(st).map((r) => {
    const c = CROPS[r.id], runs = vineRuns(r.id), sub = r.why || t(runs ? 'estate.seed_vine' : 'estate.seed_grows', { hours: c.hours, range: range(...yieldOf(r.id)), n: runs });
    const mate = r.why || r.held ? null : heldBy(ctx, st, r.id);
    const press = r.why ? '' : mate ? fetchBtn(mate, sc) : r.held ? IK.btn(t('farm.plant'), { act: all ? 'sowall' : 'sow', off: sc.pending, attrs: { 'data-crop': r.id } }) : IK.btn(t('estate.buy_seeds'), { act: 'seedshop', attrs: { 'data-crop': r.id } });
    return '<div class="ti-line' + (r.why ? ' is-locked' : '') + '" data-crop="' + r.id + '">' + iconHtml(ctx.glyphs, c.seed) + '<span><b>' + esc(c.name) + '</b><small' + (r.why ? ' class="is-why"' : '') + '>' + esc(sub) + '</small>'
      + (r.why ? '' : '<small>' + esc(mate ? t('summary.rp_held', { name: mate.name }) : t('estate.seeds_have', { n: whole(r.held) })) + '</small>') + '</span>' + press + '</div>';
  }).join('');
  return { top: { crop: null, stage: 0, wet: false }, pan, foot: actsHtml(IK.btn(t('estate.back_field'), { act: 'unpick' }), IK.btn(t('estate.buy_seeds'), { act: 'shop' })) };
}

/* the question that stands over the foot: better soil, or a vine's last harvests given up */
function askOf(st, view, sc) {
  const a = view.ask, up = st.land.upgrade, p = a && a.kind === 'clear' ? known(st.land.plots.get(a.plot)) : null;
  if (a && a.kind === 'soil' && up && up.level === a.level) return askHtml({ q: t('estate.improve_ask', { price: gold(up.gold) }), yes: t('estate.improve_yes'), act: 'upgrade', no: 'ask-no',
    rows: [[t('estate.soil_grade'), t('estate.from_to', { from: up.level - 1, to: up.level })], [t('estate.unlocks'), opens(up)], [t('estate.gold_after'), gold(Math.max(0, (st.purse || 0) - up.gold))]] }, sc.pending);
  if (p && p.ready && staysFor(p) !== 0) return askHtml({ q: t('estate.clear_ask', { crop: cropName(p.crop) }), yes: t('estate.clear'), act: 'clear', no: 'ask-no', attrs: { 'data-plot': p.i },
    rows: staysFor(p) === null ? [] : [[t('estate.clear_lost'), whole(staysFor(p))]] }, sc.pending);
  view.ask = null;
  return '';
}

function patchCounter(root, ctx, st, sc, view) {
  const p = sc.pick === null ? null : known(st.land.plots.get(sc.pick)), side = sc.pick === null || (!p && sc.pick >= st.land.cap) ? tendPanel(ctx, st, sc) : p ? plotPanel(ctx, st, sc, p) : sowPanel(ctx, st, sc, view), ask = askOf(st, view, sc);
  const top = root.querySelector('.ti-top'), pan = root.querySelector('.ti-pan'), where = String(sc.pick) + (sc.pick === null ? '' : p ? 'p' : 's');
  cls(top, 'is-on', !!side.top);
  if (side.top) { const h = top.clientHeight >> 1 || 56; paintScene(ctx.doc, top, 'farm', JSON.stringify([side.top, h]), (box) => box.replaceChildren(bedCanvas(side.top.crop, side.top.stage, side.top.wet, h))); }
  markup(pan, side.pan);
  if (pan.getAttribute('data-at') !== where) { attr(pan, 'data-at', where); pan.scrollTop = 0; }
  markup(root.querySelector('.ti-foot'), ask + saidHtml(sc.msg) + purseHtml(st.purse) + (ask ? '' : side.foot));
}

/** Draw the Farm into its root. `st` is ./farm-body.js's read of the envelope (land, purse, farming, seeds, prices), `sc` its scratch. */
export function patchIron(root, ctx, st, sc, repaint) {
  if (!root.querySelector('.ti-scene')) buildFrame(root, repaint);
  const view = viewOf(sc);
  cls(root, 'is-pending', sc.pending);
  keepingFocus(root, () => { patchField(root.querySelector('.ti-scene'), ctx, st, sc); patchCounter(root, ctx, st, sc, view); });
}

const tipRows = (head, rows, foot = '') => IK.tip(head, rows.filter(Boolean).map(([k, v]) => IK.row(k, v)).join(''), foot);
function bedTip(st, i) {
  const p = known(st.land.plots.get(i)), sub = t('estate.plot', { n: i + 1 });
  return tipRows({ name: cropName(p.crop), sub }, [[t('estate.next_harvest'), p.ready ? t('farm.plot_ready') : time(readyInMs(st.land, p, st.now))], [t('estate.sec_harvest'), range(...yieldOf(p.crop))], [t('estate.farming_xp'), range(...xpOf(p.crop))],
    p.ready ? null : [t('estate.water_state'), t(p.waterable ? 'estate.dry' : 'farm.watered')]]);
}
function seedTip(st, id) {
  const c = CROPS[id], price = st.prices.get(c.seed);
  return tipRows({ name: c.name, sub: itemName(c.seed) }, [[t('estate.growth'), t('estate.hours', { hours: c.hours })], [t('estate.sec_harvest'), range(...yieldOf(id))], [t('estate.farming_xp'), range(...xpOf(id))], vineRuns(id) ? [t('estate.vine_harvests'), vineRuns(id)] : null,
    [t('estate.seeds_owned'), whole(st.seeds.get(c.seed) || 0)], price === undefined ? null : [t('estate.seed_price'), gold(price)]]);
}
/* the deed's plots over the ones held now: a Garden's own stay on top */
function lotTip(st, tier) {
  return tipRows({ name: t('estate.lot_deed', { home: PROPERTY_TIERS[tier].name }), sub: '' }, [[t('estate.lot_plots'), t('estate.from_to', { from: st.land.cap, to: st.land.cap + PROPERTY_TIERS[tier].plots - PROPERTY_TIERS[homeOf(st.cs).tier].plots })]]);
}

/** A press this drawing answers itself: true when it did, else ./farm-body.js's own act has it. */
export function actIron(ctx, st, sc, action, ev, el, repaint) {
  const view = viewOf(sc);
  if (ev.type === 'mouseover') {
    const plot = el.getAttribute('data-plot'), crop = el.getAttribute('data-crop');
    if (action === 'plot' && known(st.land.plots.get(Number(plot)))) showHtml(ctx.doc, el, 'plot' + plot + st.now, () => bedTip(st, Number(plot)));
    else if (action === 'lot') showHtml(ctx.doc, el, 'lot' + el.getAttribute('data-id'), () => lotTip(st, Number(el.getAttribute('data-id'))));
    else if (action === 'tendpick' && CROPS[crop]) showHtml(ctx.doc, el, 'crop' + crop + st.now, () => seedTip(st, crop));
    return true;
  }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return true; }
  if (ev.type !== 'click') return true;
  if (action === 'house' || action === 'lot') { ctx.wm.goTo('house', action === 'lot' ? { tab: 'deed' } : {}); return true; }
  if (action === 'seedshop') { ctx.wm.goTo('shop', targetOf({ kind: 'shop', item: CROPS[el.getAttribute('data-crop')].seed })); return true; }
  if (action === 'shop') { ctx.wm.goTo('shop', { tab: 'buy:seed' }); return true; }   // Buy Seeds: the Shop's shelf of them
  if (sc.pending) return true;
  if (action === 'plot') { const i = Number(el.getAttribute('data-plot')); sc.pick = sc.pick === i ? null : i; }
  else if (action === 'unpick') sc.pick = null;
  else if (action === 'tendpick') sc.tendCrop = el.getAttribute('data-crop') || null;
  else if (action === 'sowmany') view.all = el.getAttribute('data-all') === 'true';
  else if (action === 'soil-ask' && st.land.upgrade) { view.ask = { kind: 'soil', level: st.land.upgrade.level }; sc.msg = ''; repaint(); return true; }
  else if (action === 'clear-ask') { view.ask = { kind: 'clear', plot: Number(el.getAttribute('data-plot')) }; sc.msg = ''; repaint(); return true; }
  else if (action !== 'ask-no') { view.ask = null; return false; }
  view.ask = null;
  sc.msg = '';
  repaint();
  return true;
}
