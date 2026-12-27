// ════════════════════════════════════════════════════════════════════════
// src/core/trades.js — TOWN WORK ON ONE CURVE: THE TRADES' FORMULAS (lane/trade-formulas, backend-architect, 2026-11-22;
//   docs/design/redesign/09-crafting.md section 4 (built in its section 4.8), 13-market.md section 3.2, 04-math-strategy.md section 11).
//
// Every number town work has is computed here from src/data/trades.js and the levers it reads (STORE_KIT, GEAR_STEPS, DANGER, the wage).
// Nothing is typed for a recipe, a node, a band or a Level (09 4: "No recipe has its own numbers").
//
//   THE CATALOGUE   tradeCatalogue(): every kind resolved to whole numbers. A kind's WORK is micro-hours (uh) of town work in one unit:
//                   a kit kind's is kitWork x its line's share x its split x its kit-hours (09 4.3); its materials are counted in units
//                   (a raw unit is the gathering behind one meal) by their stage shares, its parts are shares of a host kind, and its own
//                   make work is the make share (plus the refine share where its material is raw). A RECIPE is (kind, rung): rung r
//                   opens at trade Level rungLevel(r). Its BAND is the job's, never the recipe's (09 4.2).
//   NAMED           the kit recipes a player sees (src/data/trades.js KIT_RECIPES, 09 4.9): one kind at one band, opening at the band's
//                   rung (bandRung), its inputs as the same band's items (faceOf). The catalogue resolves them as `named`.
//   ONE CURVE       for a recipe that opens at R worked at trade Level L (09 4.4), in permille:
//                     yieldPm   atReq + (1000 - atReq) x min(L - R, noFailSpan) / noFailSpan (+ Mastery, + bench), at most cap (1000 on a sure rung)
//                     finePm    fineBase + (fineTop - fineBase) x (L - R) / (99 - R)
//                     masterPm  masterTop x (L - R) / (99 - R), only with the Mastery
//                     speedPm   1000 + (speedAt99 - 1000) x L / 99
//                     xpPm      1000 within xp.windowLevels Levels of R, then falling in a straight line to xp.floor over the next window
//   TRADE XP        tradeXpTable(): XP to reach each Level, XP counted in seconds of work (09 4.5: hours h(n) = h1 x curve^(n-1) x n / (n + early),
//                   h1 set so the bare table sums to hoursTo99); a job's XP is its worked ms x xpPm / 10^6
//   VALUE           V = work-hours x townWageShare x wage(item step) x life factor (13-market 3.2); item step = band x tierSteps + the
//                   quality rung's steps (a 'step' good) or the band's step with a longer life (a 'life' good, a tool)
//   STORE           ask = ceil(storeCeiling x V of the Plain good at (the hero's band step - lagSteps)), bid = floor(floorShare x V)
//                   (09 4.6): a tier behind, at 1.5x. A JOB GOOD'S VENDOR SALE is at most its inputs' sale + floorShare x V of its job's
//                   own work (jobSaleBounds, read by the edge's vendorPriceOf)
//   TOOLS           life = toolHours x (1 + lifeRung x quality) work-hours; speed 1 at or above the job's band, behindPm(steps) under it
//                   (09 3.7: wear counts work, never the clock)
//   THE JOB         settleJob(): one closed-form calculation from the job's seed (09 6: "attempts from elapsed time, yield and quality from
//                   the seeded dice"); jobBound() is what the server re-checks a proposed settle against (its SQL twin is generated)
//
// INTEGERS. Every input the server reads is a whole number (permille, micro-hours, ms) and every price is one rounding of an exact
// product (BigInt), so the SQL twins tools/gen-trades.mjs writes land on the same gold. behindPm walks its power by squaring in float64,
// the same multiplications hr_wage walks, so Postgres's float8 reaches the same last bit.
//
// PURE ESM, dual-runtime. No clock, no Math.random: the dice are src/core/rng.js from the job's seed.
// ════════════════════════════════════════════════════════════════════════
import { TRADE_LEVERS, WORK_BENCHES, WORK_FITS, BORROWED, TRADES, KINDS, RAW_UNIT_OF, LINE_SHARE, validate, KIT_RECIPES, IMBUE_JOBS, KIT_FACES, faceOf, earlyFaceOf, EARLY_LOT_MOST, streamFaceOf } from '../data/trades.js';
import { IMBUE } from '../data/imbue-rules.js';
import { STORE_KIT } from '../data/store-kit.js';
import { CONSUMABLES } from '../data/consumables.js';
import { ITEMS } from '../data/items.js';
import { GEAR_STEPS, DANGER } from '../data/danger.js';
import { wage, powSquare } from '../data/wage.js';
import { createRng } from './rng.js';

/* a stream of meat: one cut makes one meal, and the hunt did its gathering */
const isMeat = (stream) => stream === 'meat' || stream === 'rat_meat';

const pm = (x) => Math.round(x * 1000);
const UH = 1e6;
const HOUR_MS = 3600000;

/** The levers as the server holds them: whole numbers (permille, steps, Levels, ms). */
export const TRADE_PM = Object.freeze({
  rungCount: TRADE_LEVERS.rungs.count, rungSpan: TRADE_LEVERS.rungs.span, maxLevel: TRADE_LEVERS.table.maxLevel,
  atReq: pm(TRADE_LEVERS.yield.atReq), noFailSpan: TRADE_LEVERS.yield.noFailSpan, cap: pm(TRADE_LEVERS.yield.cap), sureRungs: TRADE_LEVERS.sureRungs,
  masteryReturn: pm(TRADE_LEVERS.yield.masteryReturn), benchMax: pm(TRADE_LEVERS.yield.benchMax),
  fineBase: pm(TRADE_LEVERS.quality.fineBase), fineTop: pm(TRADE_LEVERS.quality.fineTop), masterTop: pm(TRADE_LEVERS.quality.masterTop),
  qualitySteps: TRADE_LEVERS.quality.steps, qualityLive: TRADE_LEVERS.quality.live ? 1 : 0, speedAt99: pm(TRADE_LEVERS.speedAt99),
  xpWindow: TRADE_LEVERS.xp.windowLevels, xpFloor: pm(TRADE_LEVERS.xp.floor), xpPerHour: TRADE_LEVERS.table.xpPerHour,
  jobFee: pm(TRADE_LEVERS.jobFee), townWageShare: pm(STORE_KIT.townWageShare), storeCeiling: pm(STORE_KIT.storeCeiling),
  storeLag: TRADE_LEVERS.store.lagSteps, floorShare: pm(TRADE_LEVERS.store.floorShare), storeBudget: pm(TRADE_LEVERS.store.budgetHours),
  toolMs: Math.round(TRADE_LEVERS.tool.hours * HOUR_MS), toolLifeRung: pm(TRADE_LEVERS.tool.lifeRung),
  tierSteps: GEAR_STEPS.tierSteps,
  /* the fastest pace a job may work at: the top bench tier with a tool at its band and the fastest fitting */
  paceMax: Math.floor((1000 + pm(WORK_BENCHES.speedStep) * (WORK_BENCHES.hours.length - 1)) * Math.max(...Object.values(WORK_FITS).map((f) => f.pacePm)) / 1000),
});

/** The trade Level rung `rung` (1-based) opens at. */
export const rungLevel = (rung) => 1 + (rung - 1) * TRADE_PM.rungSpan;
/** THE RUNG A BAND'S RECIPE OPENS AT (lane/k1-kit-trades-sample, game designer, 2026-11-26; 09 section 4.9): band b at rung b + 1, every
    band past the last rung at the last, never before the kind's own rung. So each new metal is a new recipe ten trade Levels on. */
export const bandRung = (kind, band) => Math.max(kind.opens, Math.min(TRADE_PM.rungCount, Math.max(0, Math.floor(Number(band) || 0)) + 1));
/** The band of a step (one band is one gear tier), and the step a band's goods are made at. */
export const bandOf = (step) => Math.max(0, Math.floor((Number(step) || 0) / TRADE_PM.tierSteps));
export const bandStep = (band) => Math.max(0, Math.floor(Number(band) || 0)) * TRADE_PM.tierSteps;

/* ── THE CATALOGUE ─────────────────────────────────────────────────────── */

const effectHours = (k) => (k.effect === 'imbue' ? BORROWED.imbueHours / BORROWED.imbueSlots : k.effect);

/** Every kind resolved to whole numbers, and the ladder. Throws on a row src/data/trades.js validate refuses. Pure; the same every call. */
export function tradeCatalogue(kinds = KINDS, levers = TRADE_LEVERS, lines = LINE_SHARE) {
  const problems = validate(levers, kinds, TRADES, lines);
  if (problems.length) throw new Error('trades: ' + problems.join('; '));
  const S = levers.stageShare;
  const anyTool = Object.keys(kinds).find((id) => kinds[id].budget === 'tool');
  const budget = (id) => {
    const k = kinds[id];
    if (k.line) return STORE_KIT.kitWork * lines[k.line] * k.split * effectHours(k) * UH;
    if (k.budget === 'tool') return levers.tool.work * UH;
    if (k.budget === 'temperKit') return BORROWED.temperKitWork * UH;
    if (k.budget === 'finish') return BORROWED.finishWork * k.split * UH;
    return k.budget.share * budget(k.budget.of === 'tool' ? anyTool : k.budget.of);
  };
  const rawUh = Math.round(budget(RAW_UNIT_OF) * S.gather);
  const refineUh = Math.round(rawUh * S.refine / S.gather);
  const out = {};
  const resolve = (id) => {
    if (out[id]) return out[id];
    const k = kinds[id];
    /* FINAL: a finished good (a kit kind, a Temper kit, a tool). The job fee is charged on finished goods only, on their whole V, so a
       chain pays it once (09 5.6's fees are jobFee x the kit's value); a refined good and a part pay none */
    const final = k.stage === 'make' && !(k.budget && typeof k.budget === 'object');
    /* LIFE: a good whose quality is life gains lifePm permille of its V a rung (a tool 09 3.7, an imbuement 21 D-7); 0 for any other */
    const lifePm = k.rolls === 'life' ? (k.life === 'imbue' ? Math.round(BORROWED.imbueLifeRung * 1000) : pm(levers.tool.lifeRung)) : 0;
    const base = { id, trade: k.trade, stage: k.stage, line: k.line || null, opens: k.opens, ships: k.ships, rolls: k.rolls || null, lifePm, final, sure: k.sure === true };
    if (k.stage === 'gather') return (out[id] = Object.freeze({ ...base, workUh: rawUh, ownUh: rawUh, inputs: Object.freeze([]), hunted: Object.freeze([]) }));
    if (k.stage === 'refine') {
      return (out[id] = Object.freeze({ ...base, workUh: rawUh + refineUh, ownUh: refineUh,
        inputs: Object.freeze([Object.freeze({ kind: k.from[0].kind, n: 1 })]), hunted: Object.freeze([]) }));
    }
    const B = budget(id);
    const parts = (k.parts || []).map((p) => resolve(p));
    const R = B - (k.parts || []).reduce((a, p) => a + budget(p), 0);
    const from = k.from || [];
    const mats = from.map((m) => {
      const refined = kinds[m.kind].stage === 'refine';
      const unit = refined ? rawUh + refineUh : rawUh;
      const n = Math.max(1, Math.round((R * (S.gather + (refined ? S.refine : 0)) * m.share) / unit));
      return { kind: m.kind, n, uh: n * unit, raw: !refined, share: m.share };
    });
    const rawShare = mats.filter((m) => m.raw).reduce((a, m) => a + m.share, 0);
    /* a roast's raw good is hunted (the meat stream): the hunt did the gathering, so the cook's own share is all its work */
    const roast = !from.length && (k.hunted || []).some((h) => isMeat(h.stream));
    const ownUh = Math.round(from.length ? R * (S.make + S.refine * rawShare) : roast ? R * (S.make + S.refine) : R);
    const kitHours = k.line ? effectHours(k) : 0;
    const hunted = (k.hunted || []).map((h) => Object.freeze({ stream: h.stream, pm: Math.round(levers.cover[h.stream] * h.share * kitHours * 1000) }));
    const workUh = parts.reduce((a, p) => a + p.workUh, 0) + mats.reduce((a, m) => a + m.uh, 0) + ownUh;
    return (out[id] = Object.freeze({ ...base, workUh, ownUh, budgetUh: Math.round(B),
      inputs: Object.freeze([...parts.map((p) => Object.freeze({ kind: p.id, n: 1 })), ...mats.map((m) => Object.freeze({ kind: m.kind, n: m.n }))]),
      hunted: Object.freeze(hunted) }));
  };
  for (const id of Object.keys(kinds)) resolve(id);
  const recipes = [];
  for (const id of Object.keys(kinds)) for (let r = kinds[id].opens; r <= levers.rungs.count; r++) recipes.push(Object.freeze({ kind: id, rung: r, R: 1 + (r - 1) * levers.rungs.span }));
  /* THE NAMED KIT RECIPES (09 4.9): each row at its band's rung, its inputs as the same band's faces by the catalogue's counts */
  const named = KIT_RECIPES.map((r) => {
    const k = out[r.kind], rung = bandRung(k, r.band);
    return Object.freeze({ id: r.id, kind: r.kind, band: r.band, name: r.name, rung, R: 1 + (rung - 1) * levers.rungs.span, face: faceOf(r.kind, r.band),
      inputs: Object.freeze(k.inputs.map((i) => Object.freeze({ kind: i.kind, face: faceOf(i.kind, r.band), n: i.n }))),
      hunted: Object.freeze(k.hunted.map((h) => Object.freeze({ stream: h.stream, face: streamFaceOf(h.stream, r.band), pm: h.pm }))) });
  });
  return Object.freeze({ rawUh, refineUh, kinds: Object.freeze(out), recipes: Object.freeze(recipes), named: Object.freeze(named) });
}

/* ── THE JOB RECIPES (lane/k1-job-slice, backend-architect, 2026-11-26; 09 sections 4.9 and 6) ─────────────────────────────────────
   What hr_trade_job_start sells, one row a recipe, generated into hr_trade_recipes by tools/gen-trades.mjs: the named kit recipes
   (KIT_RECIPES, resolved as `named`) and the imbuement jobs (src/data/trades.js IMBUE_JOBS), each with its inputs as WHOLE GOODS a set
   (one attempt spends one set). A material or a part is the catalogue's count of its band's face. A HUNTED input is permille of an
   hour-unit of its stream (09 4.8); an hour-unit of a stream is as many goods as 21's imbuement takes of it for the hour-units the
   catalogue gives it (IMBUE.parts rare parts for its rare_part share, IMBUE.remains Remains for its remains share), so the imbuement's
   own set is exactly imbueRecipe's (its row's parts, 4 Remains) and a rune's 0.15 hour-units of Remains is one bone (rounded, never under one).
   JUDGMENT (CONFLICTS 2026-11-26 k1-job-slice): a stream no imbuement names has no rule yet, and a recipe that needs one is not sold. */

/** Whole goods of a hunted stream in one set, for `pm` permille of an hour-unit (null: no rule for the stream). */
export function huntedUnits(stream, pm, cat = null) {
  const c = cat || tradeCatalogue();
  const ref = (c.kinds.imbuement && c.kinds.imbuement.hunted || []).find((h) => h.stream === stream);
  const count = stream === 'rare_part' ? IMBUE.parts : stream === 'remains' ? IMBUE.remains : null;
  if (!ref || !count || !(ref.pm > 0) || !(pm > 0)) return null;
  return Math.max(1, Math.round((pm * count) / ref.pm));
}

/**
 * A SET'S GOODS (QA pass 7 item 5; the game designer's rulings, CONFLICTS 2026-12-02 lane/reserve-rulings and lane/kit-sizes): how many
 * of its face one made set lands. A kit kind is valued as one hunted hour of its line for one hero, while the hunt spends its face one
 * use at a time, so a set lands the USES that hour spends, on the same basis the store prices a use (store-kit.js storeTerms):
 *   a meal or a drink   round(refRestore x split / its face's restore)       (Cook Shrimp 146, Cooked Moonfish 23)
 *   a charge            round(refCharges x split x its face's ammoPerShot)   (an arrow, bolt or rune 1,500; a whetstone 30; lane/kit-sizes)
 * never under one; a FREE shot (Bronze Arrows) at its kind's least spent rate, so it lands what its neighbours do (QA pass 14, C21);
 * every other kind one good a set. So one set's fee
 * a use stays under the store's use at every band (tests/trade-jobs.mjs TJ-KIT). The band 0 meal count is NOT a flood (lane/kit-sizes,
 * designer 2026-12-02): a lone Level 1 hero eats 90 to 175 Cooked Shrimp of healing an hour (start-kit.js HERO_KIT, measured), so 146 is
 * about that hero's own hour. `kindId` a KINDS id, `face` the recipe's good.
 */
export function setGoods(kindId, face) {
  const k = KINDS[kindId];
  if (!k) return 1;
  if (k.line === 'meal') {
    const c = CONSUMABLES[face];
    if (!c || !(c.amount > 0)) return 1;
    return Math.max(1, Math.round((STORE_KIT.refRestore * k.split) / c.amount));
  }
  if (k.line === 'charge') {
    const rate = (f) => Number(ITEMS[f] && ITEMS[f].ammoPerShot) || 0;
    const per = rate(face) || Math.min(...(KIT_FACES[kindId] || []).map(rate).filter((r) => r > 0));
    if (!(per > 0 && per < Infinity)) return 1;
    return Math.max(1, Math.round(STORE_KIT.refCharges * k.split * per));
  }
  return 1;
}

/** The most goods one good of an input of kind `inputKind` may make in a recipe of `kindId` (TRADE_LEVERS.perInput); null when no cap
    holds it: a gather, or a COUNTED kind (ore, log, bar, plank: the hall, chests and properties count it too) fed to a charge or a charge's
    part, whose set is its hour of shots (setGoods) from one load of the town's bulk. */
export function perInputCap(kindId, inputKind = null) {
  const k = KINDS[kindId];
  if (!k) return null;
  const host = k.budget && typeof k.budget === 'object' ? KINDS[k.budget.of] : null;
  if ((k.line === 'charge' || (host && host.line === 'charge')) && TRADE_LEVERS.perInput.counted.includes(inputKind)) return null;
  if (k.line === 'meal') return TRADE_LEVERS.perInput.meal;
  if (k.stage === 'refine') return TRADE_LEVERS.perInput.refine;
  return k.stage === 'make' ? TRADE_LEVERS.perInput.make : null;
}

/* A SET OF TWO MATERIALS IN SMALL LOTS (09 4.23). A player orders an exact amount, and the server takes only amounts whose inputs come out whole
   (hr_trade_lot, 1645-work-amounts.sql): 62 Carrots and 37 Turnips for 83 could be ordered in 83s alone. So the set is k equal lots of at most
   EARLY_LOT_MOST goods, at the k whose goods and materials a good stay nearest the exact ones (`out`, `own`, `early`; the fewest lots on a tie). */
function smallLots(out, own, early) {
  let best = null;
  for (let k = Math.ceil(out / EARLY_LOT_MOST); k <= out; k++) {
    const lot = Math.round(out / k), a = Math.round(own / k), b = Math.round(early / k);
    if (!a || !b || lot > EARLY_LOT_MOST) continue;
    const off = Math.abs((lot * k) / out - 1) + Math.abs((a * out) / (lot * own) - 1) + Math.abs((b * out) / (lot * early) - 1);
    if (!best || off < best.off - 1e-9) best = { off, out: lot * k, own: a * k, early: b * k };
  }
  return best;
}

/** Every recipe a job may run, frozen: { id, kind, trade, stage, band, name, rung, R, face, inputs: { item: n }, early, imbue, out }, `out` the
    goods one made set lands, `early` the first band's good it takes in place of a share of its own (KINDS `early`), or null. A recipe whose face or any input has no named good is left out (it ships with its face).
    A GOOD IS COUNTED AS ITS CONSUMER SPENDS IT (lane/job-input-ratio, designer 2026-12-03): one unit of a material is D goods, the least
    that keeps every consumer at its perInputCap, so Catch Shrimp lands 146 and Cook Shrimp spends 146 for 146. Work, fee and value do not
    move; a hunted input keeps the cover rule's count. */
export function jobRecipes(cat = null) {
  const c = cat || tradeCatalogue();
  const out = [];
  const pending = [], kindOf = new Map();
  const row = (id, kind, band, name, rung, face, town, hunted, imbue) => pending.push({ id, kind, band, name, rung, face, town, hunted, imbue });
  for (const n of c.named) {
    const town = {}, hunted = {};
    let ok = true;
    for (const i of n.inputs) { if (!i.face) ok = false; else { town[i.face] = (town[i.face] || 0) + i.n; kindOf.set(i.face, i.kind); } }
    for (const h of n.hunted) {
      /* one cut of meat makes one meal, as one fish does (TRADE_LEVERS.perInput.meal) */
      const u = isMeat(h.stream) ? setGoods(n.kind, n.face) : huntedUnits(h.stream, h.pm, c);
      if (!h.face || !u) ok = false; else hunted[h.face] = (hunted[h.face] || 0) + u;
    }
    Object.assign(hunted, KINDS[n.kind].finds);
    if (ok) row(n.id, n.kind, n.band, n.name, n.rung, n.face, town, hunted, null);
  }
  const imb = c.kinds.imbuement;
  for (const j of IMBUE_JOBS) {
    if (!imb) break;
    /* its own parts stand for the catalogue's rare_part share; every other stream is its band's face */
    const inputs = { ...j.inputs };
    let ok = true;
    for (const h of imb.hunted) {
      if (h.stream === 'rare_part') continue;
      const face = streamFaceOf(h.stream, j.band);
      const u = huntedUnits(h.stream, h.pm, c);
      if (!face || !u) ok = false; else inputs[face] = (inputs[face] || 0) + u;
    }
    if (ok) row(j.id, 'imbuement', j.band, j.name, imb.opens, j.face, {}, inputs, j.imbue);
  }
  /* THE DENOMINATIONS: a face's D grows until every capped consumer fits. A chain is never deeper than the recipes it holds, so a pass
     count past them is a loop in the rows, refused */
  const D = new Map();
  const dOf = (face) => D.get(face) || 1;
  const goodsOf = (p) => (KINDS[p.kind] && KINDS[p.kind].line ? setGoods(p.kind, p.face) : dOf(p.face));
  for (let pass = 0, moved = true; moved; pass++) {
    if (pass > pending.length) throw new Error('trades: the input denominations do not settle');
    moved = false;
    for (const p of pending) {
      for (const [f, n] of Object.entries(p.town)) {
        /* a counted kind is never re-cut here (the hall counts it): a consumer it does not fit is catalogue-coherence C21's red */
        const cap = perInputCap(p.kind, kindOf.get(f));
        if (cap == null || TRADE_LEVERS.perInput.counted.includes(kindOf.get(f))) continue;
        const need = Math.ceil(goodsOf(p) / (n * cap));
        if (need > dOf(f)) { D.set(f, need); moved = true; }
      }
    }
  }
  for (const p of pending) {
    const inputs = {};
    let lands = goodsOf(p);
    for (const [f, n] of Object.entries(p.town)) inputs[f] = (inputs[f] || 0) + n * dOf(f);
    /* THE EARLY SHARE (09 4.23): that share of the material, in goods, comes off its own band's face and is taken as the first band's */
    const early = earlyFaceOf(p.kind, p.band);
    if (early) {
      const e = KINDS[p.kind].early, own = faceOf(e.kind, p.band), n = p.town[own];
      const set = smallLots(lands, n * dOf(own) * (1 - e.share), n * dOf(early) * e.share);
      lands = set.out;
      inputs[own] = set.own;
      inputs[early] = (inputs[early] || 0) + set.early;
    }
    for (const [f, n] of Object.entries(p.hunted)) inputs[f] = (inputs[f] || 0) + n;
    const k = c.kinds[p.kind];
    if (!p.face || Object.keys(inputs).some((i) => !i || i === 'null' || !(inputs[i] > 0))) continue;
    out.push(Object.freeze({ id: p.id, kind: p.kind, trade: k.trade, stage: k.stage, band: p.band, name: p.name, rung: p.rung, R: rungLevel(p.rung),
      face: p.face, inputs: Object.freeze(inputs), early, imbue: p.imbue || null, out: lands }));
  }
  return Object.freeze(out);
}

/** THE TEMPER KIT a Temper rank on a piece of item Level `itemLevel` takes (21 section 2.2, lane/tp-im-steps): its band's face of the
    Smithing kind temper_kit (src/data/trades.js KIT_FACES), or null where no band's kit is named (Bronze, and the bands past Dawnsteel until
    their grounds open). A cheap band's kit never pays for a dear band's rank; the server refuses that rank `kits_owed`, never sells it for
    gold alone (src/data/temper.js header). */
export const temperKitAt = (itemLevel) => faceOf('temper_kit', bandOf(itemLevel));

/* ── ONE CURVE (09 4.4) ───────────────────────────────────────────────── */

const lv = (L) => Math.min(TRADE_PM.maxLevel, Math.max(1, Math.floor(Number(L) || 1)));

/** Yield in permille for a recipe opening at R worked at Level L (null: L is under R). Mastery and the hall's bench add to it. */
export function yieldPm(L, R, mastery = false, benchPm = 0) {
  const l = lv(L);
  if (l < R) return null;
  const t = R <= rungLevel(TRADE_PM.sureRungs) ? TRADE_PM.noFailSpan : Math.min(l - R, TRADE_PM.noFailSpan);
  const y = TRADE_PM.atReq + Math.floor(((1000 - TRADE_PM.atReq) * t) / TRADE_PM.noFailSpan)
    + (mastery ? TRADE_PM.masteryReturn : 0) + Math.min(TRADE_PM.benchMax, Math.max(0, Math.floor(benchPm) || 0));
  return Math.min(TRADE_PM.cap, y);
}

const over = (L, R) => { const l = lv(L); return l < R ? null : [l - R, TRADE_PM.maxLevel - R]; };
/** The chance in permille a made good rolls Fine (after Master missed). */
export function finePm(L, R) {
  const o = over(L, R);
  return o ? TRADE_PM.fineBase + Math.floor(((TRADE_PM.fineTop - TRADE_PM.fineBase) * o[0]) / o[1]) : null;
}
/** The chance in permille a made good rolls Master: only with the trade's Mastery. */
export function masterPm(L, R, mastery = false) {
  const o = over(L, R);
  return o ? (mastery ? Math.floor((TRADE_PM.masterTop * o[0]) / o[1]) : 0) : null;
}
/** Work speed in permille at trade Level L: 1 at Level 0, speedAt99 at 99. */
export const speedPm = (L) => 1000 + Math.floor(((TRADE_PM.speedAt99 - 1000) * lv(L)) / TRADE_PM.maxLevel);
/** The XP factor in permille for a rung opening at R worked at Level L. */
export function xpPm(L, R) {
  const d = lv(L) - R;
  if (d < 0) return null;
  if (d <= TRADE_PM.xpWindow) return 1000;
  return Math.max(TRADE_PM.xpFloor, 1000 - Math.floor(((1000 - TRADE_PM.xpFloor) * (d - TRADE_PM.xpWindow)) / TRADE_PM.xpWindow));
}

/* ── TRADE XP (09 4.5) ────────────────────────────────────────────────── */

let XP_TO = null;
/** XP (seconds of work) to REACH each Level: [0] is Level 1 (0 XP), [98] is Level 99. */
export function tradeXpTable() {
  if (XP_TO) return XP_TO;
  const { hoursTo99, curve, early, xpPerHour, maxLevel } = TRADE_LEVERS.table;
  let cK = 1;
  for (let i = 0; i < maxLevel - 1; i++) cK *= curve;
  const h1 = (hoursTo99 * (curve - 1)) / (cK - 1);
  const out = [0];
  let hours = 0, c = 1;
  /* the fast start: Level n's bare hours times n / (n + early) (src/data/trades.js table) */
  for (let n = 1; n < maxLevel; n++) { hours += (h1 * c * n) / (n + early); c *= curve; out.push(Math.round(hours * xpPerHour)); }
  return (XP_TO = Object.freeze(out));
}
/** THE FARM'S XP A CROP (09 4.11 row 1, one town work): a harvest pays Farming one raw unit of work a crop in seconds (4.8's raw unit,
    the gathering behind one meal: 252 at the starting values), so the farm and a gathering job count XP on the one table. */
export const cropXp = (cat = null) => Math.round(((cat || tradeCatalogue()).rawUh * TRADE_PM.xpPerHour) / UH);
/** The trade Level an XP total reads. */
export function tradeLevel(xp) {
  const t = tradeXpTable();
  const x = Math.max(0, Math.floor(Number(xp) || 0));
  let n = 1;
  while (n < t.length && t[n] <= x) n++;
  return n;
}

/* ── VALUE (13-market 3.2) ────────────────────────────────────────────── */

const big = (n) => BigInt(Math.floor(n));
/** The item step a good of `band` and quality `q` (0 Plain, 1 Fine, 2 Master) sits at; a 'life' good's quality is life, not step. */
export const itemStep = (band, q = 0, rolls = 'step') => bandStep(band) + (rolls === 'step' ? Math.max(0, Math.min(2, q | 0)) * TRADE_PM.qualitySteps : 0);
/** The life factor in permille a good's quality gives ('life' goods only). */
const lifePmOf = (q, rungPm) => 1000 + (rungPm || 0) * Math.max(0, Math.min(2, q | 0));

/** V in whole gold: `workUh` micro-hours of work at item step `step`, times a life factor in permille. */
export function valueAt(workUh, step, lifePm = 1000) {
  return Number((big(workUh) * BigInt(TRADE_PM.townWageShare) * BigInt(wage(step)) * BigInt(lifePm)) / 1000000000000n);
}
/** V of one unit of a resolved kind at `band` and quality `q`. A good that rolls no quality is Plain. */
export function value(kind, band, q = 0) {
  const qq = kind.rolls ? q : 0;
  return valueAt(kind.workUh, itemStep(band, qq, kind.rolls || 'step'), lifePmOf(qq, kind.lifePm));
}
/** The job fee, burned at the job's start: jobFee x the Plain V of what it asks to make, a finished good only (0 for any other). */
export function jobFee(kind, band, count) {
  if (!kind.final) return 0;
  return Number((BigInt(TRADE_PM.jobFee) * BigInt(value(kind, band, 0)) * big(count) + 999n) / 1000n);
}

/* ── THE STORE (09 2.5, 4.6) ──────────────────────────────────────────── */

/** The step the store's good stands at for a hero at `heroStep`: its band's step, one tier (lagSteps) behind. */
export const storeStep = (heroStep) => Math.max(0, bandStep(bandOf(heroStep)) - TRADE_PM.storeLag);
/** What the store asks for one unit of a kind, Plain, for a hero at `heroStep`: storeCeiling x V there, rounded up once. The store sells
    the meal and charge lines only (09 2.5: draughts and imbuements are never sold by it); null for any other kind. */
export function storeAsk(kind, heroStep) {
  if (kind.line !== 'meal' && kind.line !== 'charge') return null;
  const num = BigInt(TRADE_PM.storeCeiling) * big(kind.workUh) * BigInt(TRADE_PM.townWageShare) * BigInt(wage(storeStep(heroStep))) * 1000n;
  const den = 1000000000000000n;
  return Number((num + den - 1n) / den);
}
/** What the store bids for one unit: floorShare x V (the floor; the account's day budget is storeBudget hours of wage). */
export const storeBid = (kind, band, q = 0) => Math.floor((TRADE_PM.floorShare * value(kind, band, q)) / 1000);

/* WHAT A JOB GOOD MAY SELL FOR (lane/job-goods-vendor, systems, 2026-11-27; HANDOFFS kit-bands-2-3 item 5). A job adds its own work to
   its inputs, and the floor pays floorShare of V for work (storeBid). So the NPC vendor never pays more for a job good than its inputs
   sell for plus the floor's pay for the work its job adds: no job turns goods into more gold at the vendor than the floor pays for its
   hours, at any band, whatever book value (`v`) the good carries. supabase/functions/hr-accrue/catalogue.js vendorPriceOf caps every sale
   by it (the price the edge pays and hr_hunt_vendor_value generates); tests/vendor-shop-arbitrage.mjs holds it. */
/** The floor's pay for the work a job adds to one good: floorShare x V of the kind's own work at the band's step (storeBid's own slice). */
export const workBid = (kind, band) => Math.floor((TRADE_PM.floorShare * valueAt(kind.ownUh, bandStep(band))) / 1000);
/** Every job good's sale bound, from the job recipes: `{ face: [{ recipe, inputs: [[item, n], ...], workBid, out }] }`, null-prototype and
    frozen. `out` is the goods one set lands (setGoods): a set's inputs and work are shared by its `out` goods, so ONE good sells for at
    most floor((workBid + the inputs' sale) / out) (the edge's jobCapped). A face more than one recipe makes keeps every row, and the
    sale takes the lowest. */
export function jobSaleBounds(cat = null) {
  const c = cat || tradeCatalogue();
  const out = Object.create(null);
  for (const r of jobRecipes(c)) {
    const row = Object.freeze({ recipe: r.id, inputs: Object.freeze(Object.entries(r.inputs).map((e) => Object.freeze(e))), workBid: workBid(c.kinds[r.kind], r.band), out: r.out });
    (out[r.face] || (out[r.face] = [])).push(row);
  }
  for (const f of Object.keys(out)) Object.freeze(out[f]);
  return Object.freeze(out);
}

/* ── TOOLS (09 3.7) ───────────────────────────────────────────────────── */

/* r ^ n by squaring is the one power walk (src/data/wage.js powSquare, 26-architecture-pass F-7): the same multiplications, in the
   same order, as hr_trade_behind_pm's loop */
/** What a good `steps` steps behind does, in permille of one at the job's step: the contest curve (09 4.2: 93% at 20, 71% at 100). */
export const behindPm = (steps) => Math.floor(1000 / powSquare(1 + DANGER.powerStep, Math.max(0, Math.floor(steps) || 0)));
/** A tool's work speed in permille on a job of band `jobBand`: full at or above it, the contest curve behind it. */
export const toolSpeedPm = (toolBand, jobBand) => (toolBand >= jobBand ? 1000 : behindPm((jobBand - toolBand) * TRADE_PM.tierSteps));
/** A tool's life in work-ms by quality (Plain 12 h, Fine 15, Master 18 at the starting values). */
export const toolLifeMs = (q = 0) => Math.round((TRADE_PM.toolMs * lifePmOf(q, TRADE_PM.toolLifeRung)) / 1000);
/** The store's rented tool, by the work-hour, for a hero at `heroStep`: storeCeiling x its V there over a Plain tool's hours. */
export function toolRentPerHour(tool, heroStep) {
  const num = BigInt(TRADE_PM.storeCeiling) * big(tool.workUh) * BigInt(TRADE_PM.townWageShare) * BigInt(wage(storeStep(heroStep))) * BigInt(HOUR_MS);
  const den = 1000000000000n * BigInt(TRADE_PM.toolMs);
  return Number((num + den - 1n) / den);
}

/* ── THE WORKBENCHES (09 4.19) ────────────────────────────────────────── */

/** The bench tier a recipe opening at trade Level R needs, and a tier's work pace in permille (tier 1 is 1000). */
export const benchTierOf = (R) => 1 + Math.floor((Math.max(1, R) - 1) / WORK_BENCHES.levelSpan);
export const benchPacePm = (tier) => 1000 + pm(WORK_BENCHES.speedStep) * (Math.min(WORK_BENCHES.hours.length, Math.max(1, Math.floor(tier) || 1)) - 1);

/* ── THE JOB (09 4.4, 6) ──────────────────────────────────────────────── */

/**
 * WHAT THE SERVER MAY ADMIT for a job: the attempts its time allows, the time they take, the most units it can make and the XP it pays.
 * `kind` a resolved kind, `rung`, `level` the company's trade Level, `toolPm` the work's pace: the tool's speed (toolSpeedPm) and the bench's (benchPacePm), `count` the attempts asked,
 * `elapsedMs` the job's time on the server's clock. Null: the rung is not open to the kind or to the Level.
 */
export function jobBound(kind, rung, level, { mastery = false, benchPm = 0, toolPm = 1000, count, elapsedMs }) {
  const R = rungLevel(rung);
  if (rung < kind.opens || rung > TRADE_PM.rungCount || lv(level) < R) return null;
  /* a sure kind (a Masterwork) takes one set and makes one good, at any Level and with any fitting */
  const y = kind.sure ? 1000 : yieldPm(level, R, mastery, benchPm);
  const per = BigInt(speedPm(level)) * BigInt(Math.max(1, Math.min(TRADE_PM.paceMax, toolPm | 0)));
  const unit = big(kind.ownUh) * BigInt(HOUR_MS);
  const byTime = Number((big(Math.max(0, elapsedMs)) * per) / unit);
  const attempts = Math.max(0, Math.min(byTime, Math.floor(count) || 0));
  const spentMs = Number((BigInt(attempts) * unit + per - 1n) / per);
  return {
    yieldPm: y, attempts, spentMs,
    unitsMax: kind.stage === 'gather' && y > 1000 ? attempts * 2 : attempts,
    returnedMax: kind.stage !== 'gather' && y > 1000 ? attempts : 0,
    xp: Math.floor((spentMs * xpPm(level, R)) / 1000000),
  };
}

/**
 * THE CLOSED-FORM SETTLE (09 6: "attempts from elapsed time, yield and quality from the seeded dice"). One call settles a whole job at
 * its end or at a stop; the same seed always lands the same goods. Returns null when jobBound refuses the job.
 *   gather   each attempt makes a unit with yield's chance under 1000, and a second with (yield - 1000)'s over it: units an hour is
 *            speed x yield over the raw unit's work (09 4.5: "its yield is units an hour")
 *   refine / make   each attempt spends one set of inputs; under 1000 it makes the good with yield's chance (a miss loses the set);
 *            over 1000 it always makes it and hands the set back with chance 1 - 1000 / yield, so a set makes yield / 1000 goods
 *   quality  a good that rolls it: Master first (with the Mastery), then Fine, else Plain (09 4.4's cascade). WHILE QUALITY IS DARK
 *            (TRADE_LEVERS.quality.live false, 09 4.11 row 6) no good rolls it: every good is Plain and no quality draw is made, so the
 *            twin reads the same lever (hr_trade_levers.quality_live). `quality` overrides the lever for a caller that prices the lit cascade.
 */
export function settleJob(kind, rung, level, { mastery = false, benchPm = 0, toolPm = 1000, count, elapsedMs, seed, quality = TRADE_PM.qualityLive === 1 }) {
  const b = jobBound(kind, rung, level, { mastery, benchPm, toolPm, count, elapsedMs });
  if (!b) return null;
  const R = rungLevel(rung);
  const rng = createRng(seed >>> 0);
  const y = b.yieldPm;
  const rolls = !!kind.rolls && quality === true;
  const pFine = rolls ? finePm(level, R) / 1000 : 0;
  const pMaster = rolls ? masterPm(level, R, mastery) / 1000 : 0;
  const made = [0, 0, 0];
  let returned = 0;
  for (let i = 0; i < b.attempts; i++) {
    if (kind.stage === 'gather') {
      if (y >= 1000 || rng.next() < y / 1000) made[0]++;
      if (y > 1000 && rng.next() < (y - 1000) / 1000) made[0]++;
      continue;
    }
    if (y > 1000 && rng.next() < 1 - 1000 / y) returned++;
    if (y < 1000 && !(rng.next() < y / 1000)) continue;
    if (!rolls) { made[0]++; continue; }
    if (pMaster > 0 && rng.next() < pMaster) made[2]++;
    else if (rng.next() < pFine) made[1]++;
    else made[0]++;
  }
  return { attempts: b.attempts, spentMs: b.spentMs, xp: b.xp, plain: made[0], fine: made[1], master: made[2], returned, wearMs: b.spentMs };
}
