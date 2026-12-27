// ════════════════════════════════════════════════════════════════════════
// src/data/trades.js — THE TRADES' LEVERS AND KIND ROWS: TOWN WORK ON ONE CURVE (lane/trade-formulas, backend-architect, 2026-11-22;
//   docs/design/redesign/09-crafting.md sections 2.5, 3.3, 3.7 and 4; 13-market.md section 3.2; 20-v030-the-roads.md section 1.4).
//
// THE RULE IS src/core/trades.js; this file is every number it reads that has no other home, and the few authored rows the numbers act
// on. Nothing here is a yield, a time, an XP amount or a price: every one of those is computed (09 section 4: "No recipe has its own
// numbers"). tools/gen-trades.mjs writes the server's copy and its SQL twins; tests/trade-formulas.mjs holds the rule to 09's numbers.
//
// THE LEVERS 09 OWNS ELSEWHERE (one home each, read, never copied):
//   kitWork, townWageShare, storeCeiling, the meal and charge line shares   src/data/store-kit.js STORE_KIT (lane/econ-levers)
//   tierSteps (one band is one gear tier)                                    src/data/gear-steps.js GEAR_STEPS
//   powerStep (the contest curve a band behind reads)                        src/data/danger.js DANGER
//   the wage                                                                 src/data/wage.js (13-market's V reads wage(item step))
//   workDay, premiumWorkExtra                                                src/data/work-day.js WORK_DAY (lane R12)
//
// THE SHAPE (09 section 4.3: "A recipe row holds only: its kind, its line, the trade Level that opens it, and the roles of its inputs"):
//   TRADES   the ten trades, gather or make, and the working name of each one's tool (09 section 3.7)
//   KINDS    one row a good: its trade, its stage (gather, refine, make), its line and share of the line if it is kit, the rung that opens
//            it, its town materials and parts by SHARE (never a count), its hunted inputs by the cover rule (never a count)
//   RUNGS    a trade's ladder: rung r opens at trade Level 1 + (r - 1) x span. A RECIPE is (kind, rung) and its BAND is a number on the job
//            (the band of its materials, 09 section 4.2), so every recipe and activity is a generated row of (trade, band, tier)
//   SHIPS    'v030', 'tools' (open only while hr_flags 'work_benches' is lit, 09 4.19) or 'later' (20-v030 section 1.4: Alchemy and the camp
//            pot wait; their rows are here so they land with no new code)
//
// STARTING VALUES, NOT RULINGS (Tyler 2026-11-21: in band is enough). Each lever names its 09 line; JUDGMENT marks a value 09 leaves
// open, and the Lab or the designer settles it.
//
// PURE ESM. Data and its validation only.
// ════════════════════════════════════════════════════════════════════════
import { STORE_KIT } from './store-kit.js';
import { CRAFTED_RUNE_FAMILIES } from './stonecraft.js';
import { runeId, RUNE_FAMILIES } from './runes.js';
import { IMBUE, IMBUE_SLOTS } from './imbue-rules.js';
import { TEMPER_STEPS, TEMPER_KITS, TEMPER_KIT_NEW } from './temper.js';
import { STREAM_FACES, streamFaceOf, IMBUE_JOBS, imbueJobId } from './job-faces.js';
import { MASTERWORK_BASES, masterworkOf, profileOf, slotOfBase } from './gear-cuts.js';
import { MASTERWORK, masterworkShare } from './gear-profiles.js';
import { LANG } from './lang.js';

export const TRADE_LEVERS = Object.freeze({
  /* 09 4.3: the two lines the store never sells (the meal and charge shares live in STORE_KIT.lineShare). The four sum to one */
  lineShare: Object.freeze({ draught: 0.2, imbuement: 0.1 }),
  /* 09 4.3: how a line's work splits along its chain. A chain with no refine step gives the refine share to the make (09 3.3: a refine
     step exists only where one raw feeds several products) */
  stageShare: Object.freeze({ gather: 0.5, refine: 0.2, make: 0.3 }),
  /* THE LADDER. JUDGMENT (09 2.6 names "the trade Level that opens it" and the XP window, not the spacing): ten rungs ten Levels apart,
     so a trade opens something every ten Levels and the newest rung is always inside the XP window */
  rungs: Object.freeze({ count: 10, span: 10 }),
  /* 09 4.4: yield 0.75 at the recipe's Level, 1.00 fifteen Levels on; Mastery +0.10, the hall's bench up to +0.10, never past 1.25.
     sureRungs: the first rungs never fail (no safer recipe below) */
  yield: Object.freeze({ atReq: 0.75, noFailSpan: 15, cap: 1.25, masteryReturn: 0.1, benchMax: 0.1 }),
  sureRungs: 1,
  /* 09 4.4: the quality cascade, Master first (only with the Mastery), then Fine, else Plain; a rung is qualitySteps item steps.
     `live` (09 4.11 row 6, the designer 2026-11-27): quality is dark until something spends it, so while it is false every job lands
     Plain (src/core/trades.js settleJob and its generated twin hr_trade_roll roll no quality at all). It lights with its first consumer:
     the hunt reading a meal's item step, or hr_imbue_apply reading an imbuement's life. The cascade's numbers stay for that day */
  quality: Object.freeze({ fineBase: 0.1, fineTop: 0.6, masterTop: 0.5, steps: 5, live: false }),
  /* 09 4.4: speed 1 at Level 0, 1.25 at 99, a straight line */
  speedAt99: 1.25,
  /* 09 4.5: the trade table. hoursTo99 hours of work to Level 99 on the bare table, each Level curve times dearer than the last. XP is
     counted in seconds of work (xpPerHour 3600), so a job's XP is its worked milliseconds over a thousand, times the XP factor.
     THE FAST START (Tyler 2026-12-20, "early skills need to be faster", design doc "Early trade Levels: design", OK'd the same day): Level n
     takes its bare hours times n / (n + early), the same early term as the hero Level curve (core-model.js LEVEL_HOURS.early 6). Live after
     day one most trades sat at Level 1 or 2: Level 2 took 37 minutes of work and the second rung (Level 11) 7.5 hours. On early 6: Level 2
     in 5 minutes, Level 5 at 0.75 h, Level 11 at 3.5 h, 50 at 84 h, 99 at 918 h. Every Level's total only falls, so no company loses one */
  table: Object.freeze({ hoursTo99: 1000, curve: 1.045, early: 6, xpPerHour: 3600, maxLevel: 99 }),
  /* 09 4.5 names both, gives neither. JUDGMENT: full XP on a rung within twenty Levels of its own (the newest two rungs), then falling in a
     straight line to a quarter over the next twenty; the training choice of 09 4.5 (newest: most XP, most waste) comes from this and 4.4 */
  xp: Object.freeze({ windowLevels: 20, floor: 0.25 }),
  /* 09 2.6, 4.7: three Masteries an account. The Mastery verbs ship later (20 section 1.4); the yield and quality terms read the flag now */
  masteryCap: 3,
  /* 09 4.3: the job fee, a share of the made good's catalogue value V, burned */
  jobFee: 0.25,
  /* ONE GOOD IN, A HANDFUL OUT AT MOST (lane/job-input-ratio, the game designer 2026-12-03; QA pass 13 "1 Raw Shrimp into 146"): a
     cook or a press makes one good from one raw good, a refine one from one, any other make at most `make` from one good of each town
     input. A `counted` kind (ore, log, bar, plank) keeps its bulk unit, as the hall, chests and properties count it too, and a hunted
     input binds a set by the cover rule */
  perInput: Object.freeze({ meal: 1, refine: 1, make: 15, counted: Object.freeze(['ore', 'log', 'bar', 'shaft']) }),
  /* 09 2.5, 4.6: the store's basics sit storeLag item steps (one gear tier) behind the hero's band and cost storeCeiling (STORE_KIT) times
     the crafted good's V there; the store bids floorShare of V, at most storeBudget hours of wage an account a day */
  store: Object.freeze({ lagSteps: 20, floorShare: 0.4, budgetHours: 1 }),
  /* 09 3.7, 4.7 (Tyler 2026-11-22: "tools break after 12 hours of use"): the Shop's tool lasts toolHours work-hours, each rung adds
     lifeRung of that; a made tool is one rung up (WORK_TOOL). It holds toolWork work-hours of goods (09 4.19: an hour) */
  tool: Object.freeze({ hours: 12, lifeRung: 0.25, work: 1 }),
  /* 09 5.4 THE COVER RULE: a hero who uses a hunting stream's sinks fully burns cover hour-units for each hour-unit that hero drops
     (an hour-unit is what one hunted hero-hour drops, 13-market 3.2). A hunted input is a share of its stream's cover, never a count */
  cover: Object.freeze({ common_part: 1.25, remains: 1.5, rare_part: 1.0, scrap: 1.2, meat: 1.0, rat_meat: 1.0 }),
});

/* THE NUMBERS 21 OWNS, READ HERE, NEVER COPIED (lane/flame-temper-build's rows; 21-flame-temper-imbue-loot.md sections 2.2 and 3.2):
     an imbuement lasts IMBUE.hours hunted hours on one piece, one a slot (IMBUE_SLOTS: Edge, Ward, Leech), and its quality is LIFE
     (21 D-7: lifeRungPm a rung), so one imbuement is hours / slots kit-hours of its line (09 4.3: 0.53 work-hours each);
     a Temper kit is TEMPER_STEPS.kitHoursPm of wage at its band, so it holds kitHoursPm / townWageShare work-hours of Smithing (0.4). */
export const BORROWED = Object.freeze({
  imbueHours: IMBUE.hours,
  imbueSlots: Object.keys(IMBUE_SLOTS).length,
  imbueLifeRung: IMBUE.lifeRungPm / 1000,
  temperKitWork: TEMPER_STEPS.kitHoursPm / 1000 / STORE_KIT.townWageShare,
  finishWork: MASTERWORK.hours,
});

/* WORKBENCHES AND THE COMPANY'S TOOLS (09-crafting 4.19; Tyler 2026-12-22: no job fee, "charge an arm and a leg for workbench upgrades").
   Read by tools/gen-work-benches.mjs, which writes the server's catalogue; dark until hr_flags 'work_benches' is lit. A bench belongs to
   the company. Tier t opens its trade's recipes from Level 1 + (t - 1) x levelSpan and works batches speedStep faster a tier; tier 1 is
   owned, and a tier that opens no recipe is never sold. `hours` is each tier's price in hours of wage at the first band it opens. */
export const WORK_BENCHES = Object.freeze({
  levelSpan: 20, speedStep: 0.05, hours: Object.freeze([0, 10, 30, 75, 150]),
  trades: Object.freeze({ cooking: 'Kitchen', smithing: 'Forge', woodcrafting: 'Workshop', runecutting: 'Library' }),
});
/* One tool a trade for the whole company, replaced at the next job's start: a made one from the bag or Storage first, which lasts
   `madeHours` of work (one life rung over the Shop's), else the Shop's, `hours` of work for `shopHours` hours of the top hero's wage (the
   store's ask over a tool's own work, 09 4.6). The first of each trade is owned, and is the Shop's. No number here is typed. */
export const WORK_TOOL = Object.freeze({ hours: TRADE_LEVERS.tool.hours, madeHours: TRADE_LEVERS.tool.hours * (1 + TRADE_LEVERS.tool.lifeRung),
  shopHours: TRADE_LEVERS.tool.work * STORE_KIT.townWageShare * STORE_KIT.storeCeiling });
/* THE FITTINGS (09-crafting 4.22; the owner 2026-12-23: "Build all of it, in order"): a trade's tool takes one at a time, the player's pick, and each
   is the best at another job: Quick for a recipe long mastered, Precise for a new one, Keen for the trade's Level. Permille on a job that starts with
   it: `pacePm` its pace, `yieldPm` added to its success until none fails, `xpPm` its trade XP. One lasts a made tool's hours. */
export const WORK_FITS = Object.freeze({
  quick: Object.freeze({ kind: 'fit_quick', pacePm: 1100, yieldPm: 0, xpPm: 1000 }),
  precise: Object.freeze({ kind: 'fit_precise', pacePm: 1000, yieldPm: 100, xpPm: 1000 }),
  keen: Object.freeze({ kind: 'fit_keen', pacePm: 1000, yieldPm: 0, xpPm: 1200 }),
});

/* THE TEN TRADES (09 section 1; 20 section 1.4 for what v0.3.0 opens). `tool` is the working name of its tool (09 3.7). `was` names the
   live skill a renamed trade replaces (09 2.2, 2.9): the cut that lights the job slice deletes that skill, and nothing carries over (09 4.11:
   one town work, its XP in company_trade_xp on 09 4.5's table, every company's trades at Level 1). */
export const TRADES = Object.freeze({
  mining: Object.freeze({ name: 'Mining', stage: 'gather', tool: 'pick', ships: 'v030' }),
  woodcutting: Object.freeze({ name: 'Woodcutting', stage: 'gather', tool: 'axe', ships: 'v030' }),
  fishing: Object.freeze({ name: 'Fishing', stage: 'gather', tool: 'rod', ships: 'v030' }),
  farming: Object.freeze({ name: 'Farming', stage: 'gather', tool: 'hoe', ships: 'v030' }),
  cooking: Object.freeze({ name: 'Cooking', stage: 'make', tool: 'knife', ships: 'v030' }),
  smithing: Object.freeze({ name: 'Smithing', stage: 'make', tool: 'hammer', ships: 'v030' }),
  woodcrafting: Object.freeze({ name: 'Woodcrafting', stage: 'make', tool: 'saw', ships: 'v030', was: 'crafting' }),
  runecutting: Object.freeze({ name: 'Runecutting', stage: 'make', tool: 'chisel', ships: 'v030', was: 'runecrafting' }),
  artificing: Object.freeze({ name: 'Artificing', stage: 'make', tool: 'graver', ships: 'v030' }),
  alchemy: Object.freeze({ name: 'Alchemy', stage: 'make', tool: 'mortar', ships: 'later' }),
});

/* THE KINDS. A kit kind is one hunted hour of its line's effect for one hero (`effect` kit-hours; 09 3.3: "one bundle = one hunted hour"),
   its share of the line `split`. A part (`budget: { of, share }`) is a share of another kind's whole work, made in its own trade (the
   arrowhead is half an arrow: 09 3.3's join). `from` lists town materials by share of the material work; `parts` lists parts the kind
   takes whole; `hunted` lists hunting streams by share of the stream's cover. `rolls` marks a finished good that rolls quality:
   'step' (Fine and Master are item steps, 09 4.4) or 'life' (a tool's and an imbuement's quality is life, 09 3.7 and 21 D-7; `life` names whose rung). `opens` is the rung (JUDGMENT: the
   first day's kinds at rung 1, as 09's walk-through has it; the rest staggered so a trade opens a kind every few rungs).
   `early` (09 4.23; the owner 2026-12-24: "you outgrow turnip juice pretty quickly"): the share of a town material that every band past the
   first takes as the FIRST band's good (a Carrot Juice batch: Carrots, and Turnips for a quarter of it), so early crops, bars and planks keep a
   use. A batch of any band's raw good, bar or plank is the same work, so the swap moves no work, XP, fee or value. */
const raw = (trade) => Object.freeze({ trade, stage: 'gather', opens: 1, ships: TRADES[trade].ships });
const refined = (trade, of) => Object.freeze({ trade, stage: 'refine', opens: 1, from: Object.freeze([Object.freeze({ kind: of, share: 1 })]), ships: 'v030' });
const share = (kind, s) => Object.freeze({ kind, share: s });
const hunted = (stream, s) => Object.freeze({ stream, share: s });
const freeze = (o) => Object.freeze(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? Object.freeze(v) : v])));
const fitting = (trade, of, finds) => freeze({ trade, stage: 'make', budget: Object.freeze({ of: 'tool', share: 0.5 }), opens: 2, from: [share(of, 1)], finds: Object.freeze(finds), ships: 'tools' });

const BASE_KINDS = {
  /* GATHER (09 3.1: town hours make these and nothing else does) */
  ore: raw('mining'),
  rune_stone: raw('mining'),
  log: raw('woodcutting'),
  fish: raw('fishing'),
  grain: raw('farming'),
  herb: raw('farming'),
  /* REFINE (09 3.3: one raw feeds several products) */
  bar: refined('smithing', 'ore'),
  shaft: refined('woodcrafting', 'log'),
  cut_stone: refined('runecutting', 'rune_stone'),
  /* THE MEAL LINE (09 3.2: a meal and a drink, the only things that restore health and mana, CR-Q2 a). JUDGMENT: half the line each */
  meal: freeze({ trade: 'cooking', stage: 'make', line: 'meal', split: 0.5, effect: 1, opens: 1, from: [share('fish', 1)], rolls: 'step', ships: 'v030' }),
  drink: freeze({ trade: 'cooking', stage: 'make', line: 'meal', split: 0.5, effect: 1, opens: 1, from: [share('grain', 1)], early: share('grain', 0.25), rolls: 'step', ships: 'v030' }),
  /* THE ROAST (lane/hunt-drops-2, 2026-12-20; the hunt-drops design: every Common a hunt drops feeds a trade): a meal cooked from the meat a hunt
     brings home, one cut a meal, so no hour of fishing goes into it. `alt`: it stands in for the meal and adds nothing to the line's split. A
     fifth of a meal's set, so an evening's meat fills one. Its work is the cook's share alone: the hunt did the gathering (`hunted` meat is its
     raw good, counted one for one, never by the cover rule) */
  roast: freeze({ trade: 'cooking', stage: 'make', line: 'meal', split: 0.1, alt: true, effect: 1, opens: 1, hunted: [hunted('meat', 1)], rolls: 'step', ships: 'v030' }),
  /* THE RATS' ROAST (The First Adventure, Tyler 2026-12-25): the same rule on the rats' meat, the first job a new party is shown */
  rat_roast: freeze({ trade: 'cooking', stage: 'make', line: 'meal', split: 0.1, alt: true, effect: 1, opens: 1, hunted: [hunted('rat_meat', 1)], rolls: 'step', ships: 'v030' }),
  /* THE CHARGE LINE (09 3.2): one kind a style, each the whole charge line, so the bill is the same for every style */
  honing_stone: freeze({ trade: 'smithing', stage: 'make', line: 'charge', split: 1, effect: 1, opens: 1, from: [share('bar', 1)], rolls: 'step', ships: 'v030' }),
  arrowhead: freeze({ trade: 'smithing', stage: 'make', budget: Object.freeze({ of: 'arrow', share: 0.5 }), opens: 1, from: [share('bar', 1)], ships: 'v030' }),
  arrow: freeze({ trade: 'woodcrafting', stage: 'make', line: 'charge', split: 1, effect: 1, opens: 1, parts: ['arrowhead'], from: [share('shaft', 1)], rolls: 'step', ships: 'v030' }),
  bolt: freeze({ trade: 'woodcrafting', stage: 'make', line: 'charge', split: 1, effect: 1, opens: 2, parts: ['arrowhead'], from: [share('shaft', 1)], rolls: 'step', ships: 'v030' }),
  ward_charm: freeze({ trade: 'woodcrafting', stage: 'make', line: 'charge', split: 1, effect: 1, opens: 3, from: [share('shaft', 1)], rolls: 'step', ships: 'v030' }),
  /* THE DECISION LINES (09 3.2). An imbuement is imbueHours / imbueSlots kit-hours of its line (21 3.2: 0.53 work-hours each) */
  imbuement: freeze({ trade: 'artificing', stage: 'make', line: 'imbuement', split: 1, effect: 'imbue', opens: 1, hunted: [hunted('rare_part', 1), hunted('remains', 0.1)], rolls: 'life', life: 'imbue', ships: 'v030' }),
  draught: freeze({ trade: 'alchemy', stage: 'make', line: 'draught', split: 1, effect: 1, opens: 1, from: [share('herb', 1)], hunted: [hunted('common_part', 1)], rolls: 'step', ships: 'later' }),
  /* the camp pot serves a party of four for an hour in place of their draughts (21 D-1), so it is four kit-hours of the draught line.
     JUDGMENT, out of v0.3.0 (20 section 2) */
  camp_pot: freeze({ trade: 'cooking', stage: 'make', line: 'draught', split: 1, effect: 4, opens: 5, from: [share('grain', 1)], hunted: [hunted('common_part', 1)], rolls: 'step', ships: 'later' }),
  /* DURABLE WORK (21 2.2: half a Temper rank is kits at the piece's band; v0.3.0 has no salvage, so no scrap here yet) */
  /* rung 2, Smithing 11: Temper's first rank opens at hero Level 15 (temper.js firstAt), and rung 3 asked Smithing 21 of its salts */
  temper_kit: freeze({ trade: 'smithing', stage: 'make', budget: 'temperKit', opens: 2, from: [share('bar', 1)], early: share('bar', 1 / 3), ships: 'v030' }),
  /* TOOLS (09 3.7, 4.19): a smithed head on a haft from Woodcrafting, "the arrow turned around". SHIPS 'tools': their jobs open with the
     server's switch hr_flags 'work_benches' (1522-work-tools.sql) and are in no list while it is off */
  haft: freeze({ trade: 'woodcrafting', stage: 'make', budget: Object.freeze({ of: 'tool', share: 0.5 }), opens: 2, from: [share('shaft', 1)], early: share('shaft', 0.5), ships: 'tools' }),
  /* THE FITTINGS (09 4.22), half a tool's work each, in three trades. `finds`: whole hunted goods a set takes, the common part of one ground that nothing
     else asks for, about what a party of four brings home in an hour there. The gauge is of band 2, whose first ground drops its part */
  fit_quick: fitting('smithing', 'bar', { deserters_buckle: 15 }),
  fit_precise: fitting('artificing', 'bar', { glowing_copper_fleck: 15 }),
  fit_keen: fitting('woodcrafting', 'shaft', { granary_whisker: 30 }),
};

/* The rune families a Runecutter cuts: one kind each, so a stack of fire runes is not a stack of ice runes. The family list is the live
   one (src/data/stonecraft.js CRAFTED_RUNE_FAMILIES); a rune binds its cut stone with remains (09 3.5: the flame, the rune trade and the
   market bid for the same remains). JUDGMENT: a tenth of the remains stream's cover goes to binding runes */
const RUNE_KINDS = Object.fromEntries(CRAFTED_RUNE_FAMILIES.map((f) => ['rune_' + f, freeze({ trade: 'runecutting', stage: 'make', line: 'charge',
  split: 1, effect: 1, opens: 1, family: f, from: [share('cut_stone', 1)], hunted: [hunted('remains', 0.1)], rolls: 'step', ships: 'v030' })]));

/* One tool a trade (09 3.7), made by Smithing from bars and a haft. Its work is toolWork (the `budget: 'tool'` rows read it) */
const TOOL_KINDS = Object.fromEntries(Object.entries(TRADES).map(([t, row]) => ['tool_' + row.tool, freeze({ trade: 'smithing', stage: 'make',
  budget: 'tool', opens: 2, forTrade: t, parts: ['haft'], from: [share('bar', 1)], rolls: 'life', life: 'tool', ships: 'tools' })]));

/* THE MASTERWORK JOBS (gear-cuts.js MASTERWORK_BASES; the owner 2026-12-25): one kind a piece, since each takes its own plain piece, whole, as `finds`.
   Metal is the Smith's, a staff, a bow, a wand or a wood-bound book the Woodcrafter's, leather and cloth the Artificer's (bars, for buckles and clasps); its work is MASTERWORK.hours
   with its goods (`budget: 'finish'`), a smaller slot's its `split` of that (gear-profiles.js masterworkShare). It opens at
   its band's rung, where the band's bar and salts do. It never fails and hands nothing back (`sure`): one plain
   piece in, one Masterwork out, so no roll ever eats a piece a hunt gave up. */
export const finishKind = (base) => 'finish_' + base;
const FINISHERS = Object.freeze({ staff: ['woodcrafting', 'shaft'], bow: ['woodcrafting', 'shaft'], crossbow: ['woodcrafting', 'shaft'], wand: ['woodcrafting', 'shaft'],
  grimoire: ['woodcrafting', 'shaft'], spellbook: ['woodcrafting', 'shaft'], leather: ['artificing', 'bar'], cloth: ['artificing', 'bar'] });
const finisherOf = (base) => FINISHERS[profileOf(base)] || ['smithing', 'bar'];
const FINISH_KINDS = Object.fromEntries(MASTERWORK_BASES.map((base) => [finishKind(base), freeze({ trade: finisherOf(base)[0], stage: 'make',
  budget: 'finish', split: masterworkShare(slotOfBase(base)), opens: 1, from: [share(finisherOf(base)[1], 1)], finds: Object.freeze({ [base]: 1 }), sure: true, ships: 'v030' })]));

export const KINDS = Object.freeze({ ...BASE_KINDS, ...RUNE_KINDS, ...TOOL_KINDS, ...FINISH_KINDS });

/* A raw unit is the gathering behind one meal (09 4.3's arithmetic on the meal line): every raw good is counted in that unit, so the
   first day's meal is one fish and the first honing stone two bars, and no unit size is typed */
export const RAW_UNIT_OF = 'meal';

/* The line shares, all four (STORE_KIT holds the two the store sells). */
export const LINE_SHARE = Object.freeze({ meal: STORE_KIT.lineShare.meal, charge: STORE_KIT.lineShare.charge, ...TRADE_LEVERS.lineShare });

const between = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const permille = (v) => Number.isFinite(v) && Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-9;

/** Every problem with the levers and rows (the shipped ones by default), as sentences. Empty = valid. */
export function validate(L = TRADE_LEVERS, kinds = KINDS, trades = TRADES, lines = LINE_SHARE) {
  const out = [];
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  if (Math.abs(sum(lines) - 1) > 1e-9) out.push('the four line shares sum to ' + sum(lines) + ', not 1');
  if (Math.abs(sum(L.stageShare) - 1) > 1e-9) out.push('the stage shares sum to ' + sum(L.stageShare) + ', not 1');
  for (const [k, v] of Object.entries({ ...lines, ...L.stageShare })) if (!(v > 0) || !permille(v)) out.push(k + ' share ' + v + ' is not a positive permille');
  if (!Number.isInteger(L.rungs.count) || L.rungs.count < 1 || !Number.isInteger(L.rungs.span) || L.rungs.span < 1) out.push('the rungs must be whole');
  if (1 + (L.rungs.count - 1) * L.rungs.span > L.table.maxLevel - 1) out.push('the last rung opens past Level ' + (L.table.maxLevel - 1));
  const y = L.yield;
  if (!between(y.atReq, 0.1, 1) || !(y.cap >= 1) || !Number.isInteger(y.noFailSpan) || y.noFailSpan < 1) out.push('the yield curve must climb from under 1 to a cap at or over 1');
  if (y.atReq + 1e-9 >= y.cap) out.push('the yield at the recipe\'s Level is not under the cap');
  if (!Number.isInteger(L.sureRungs) || L.sureRungs < 0 || L.sureRungs >= L.rungs.count) out.push('bad sureRungs');
  for (const k of ['atReq', 'cap', 'masteryReturn', 'benchMax']) if (!permille(y[k]) || y[k] < 0) out.push('yield.' + k + ' is not a permille');
  const q = L.quality;
  if (!(between(q.fineBase, 0, 1) && between(q.fineTop, q.fineBase, 1) && between(q.masterTop, 0, 1))) out.push('the quality cascade is not inside 0 to 1 with Fine climbing');
  if (!Number.isInteger(q.steps) || q.steps < 1) out.push('a quality rung must be a whole number of steps');
  if (typeof q.live !== 'boolean') out.push('quality.live is the quality switch, true or false');
  if (!(L.speedAt99 >= 1) || !permille(L.speedAt99)) out.push('speed at 99 must be at least 1');
  if (!(L.table.hoursTo99 > 0) || !(L.table.curve > 1) || !Number.isInteger(L.table.xpPerHour) || L.table.maxLevel !== 99) out.push('the trade table must climb to 99');
  if (!Number.isInteger(L.table.early) || L.table.early < 0) out.push('the trade table\'s early speed-up is a whole number, 0 or more');
  if (!Number.isInteger(L.xp.windowLevels) || L.xp.windowLevels < L.rungs.span) out.push('the XP window is narrower than a rung: some Level would have no full-XP recipe');
  if (!between(L.xp.floor, 0, 1) || !permille(L.xp.floor)) out.push('the XP floor is not a permille');
  if (!between(L.jobFee, 0, 1) || !permille(L.jobFee)) out.push('the job fee is not a share of V');
  for (const k of ['meal', 'refine', 'make']) if (!L.perInput || !Number.isInteger(L.perInput[k]) || L.perInput[k] < 1) out.push('perInput.' + k + ' is not a whole number of goods');
  if (L.perInput && (L.perInput.meal !== 1 || L.perInput.refine !== 1)) out.push('a cook, a press or a refine makes one good from one, never more');
  if (!Number.isInteger(L.store.lagSteps) || L.store.lagSteps < 1) out.push('the store must sit a whole number of steps behind');
  if (!between(L.store.floorShare, 0, 1) || !permille(L.store.floorShare)) out.push('the store floor is not a share of V');
  /* 09 5.5: the store's bid stays under the store's ask, so buying basics and selling the crafted good never prints gold */
  if (!(L.store.floorShare < STORE_KIT.storeCeiling)) out.push('the store bids at or over what it asks');
  if (!(L.tool.hours > 0) || !permille(L.tool.lifeRung) || !(L.tool.work > 0)) out.push('a tool must last and hold work');
  if (!Number.isInteger(BORROWED.imbueSlots) || BORROWED.imbueSlots < 1 || !(BORROWED.imbueHours > 0) || !permille(BORROWED.imbueLifeRung)) out.push('the imbuement\'s life, slots and life rung (21) must be positive');
  if (!(BORROWED.temperKitWork > 0)) out.push('a Temper kit (21) must hold work');
  for (const [k, v] of Object.entries(L.cover)) if (!(v >= 1)) out.push('the ' + k + ' cover ' + v + ' is under 1: the stream floods (09 5.4)');
  if (!kinds[RAW_UNIT_OF] || kinds[RAW_UNIT_OF].line !== 'meal') out.push('the raw unit is not read off a meal');
  const ids = Object.keys(kinds);
  for (const id of ids) {
    const k = kinds[id];
    if (!/^[a-z][a-z0-9_]{1,31}$/.test(id)) out.push(id + ' is not a kind id');
    if (!trades[k.trade]) out.push(id + ': no trade ' + k.trade);
    if (!['gather', 'refine', 'make'].includes(k.stage)) out.push(id + ': no stage ' + k.stage);
    if (k.stage === 'gather' && trades[k.trade] && trades[k.trade].stage !== 'gather') out.push(id + ': a make trade does not gather');
    if (k.stage !== 'gather' && trades[k.trade] && trades[k.trade].stage !== 'make') out.push(id + ': a gather trade does not make');
    if (!Number.isInteger(k.opens) || k.opens < 1 || k.opens > L.rungs.count) out.push(id + ': opens at rung ' + k.opens);
    if (!['v030', 'tools', 'later'].includes(k.ships)) out.push(id + ': ships ' + k.ships);
    if (k.ships !== 'later' && trades[k.trade] && trades[k.trade].ships !== 'v030') out.push(id + ': ships before its trade');
    for (const m of k.from || []) {
      if (!kinds[m.kind] || !['gather', 'refine'].includes(kinds[m.kind].stage)) out.push(id + ': material ' + m.kind + ' is not a gathered or refined kind');
      if (!(m.share > 0)) out.push(id + ': material ' + m.kind + ' has no share');
    }
    if ((k.from || []).length && Math.abs(sum(Object.fromEntries(k.from.map((m) => [m.kind, m.share]))) - 1) > 1e-9) out.push(id + ': material shares do not sum to 1');
    if (k.early && !((k.from || []).some((m) => m.kind === k.early.kind) && k.early.share > 0 && k.early.share < 1)) out.push(id + ': its early material ' + k.early.kind + ' is no part of one it takes');
    for (const p of k.parts || []) {
      const pk = kinds[p];
      const host = pk && pk.budget && typeof pk.budget === 'object' ? pk.budget.of : null;
      /* a part is sized as a share of its host's work, so it fits any kind whose work is the host's: the same line, split and effect
         (the arrowhead fits the bolt), or any tool (the haft) */
      const sameWork = host && kinds[host] && kinds[host].line && kinds[host].line === k.line && kinds[host].split === k.split && kinds[host].effect === k.effect;
      if (!host) out.push(id + ': part ' + p + ' is not a part');
      else if (!(host === id || sameWork || (host === 'tool' && k.budget === 'tool'))) out.push(id + ': part ' + p + ' is sized for ' + host + ', not this kind');
    }
    for (const h of k.hunted || []) if (!(h.stream in L.cover) || !(h.share > 0 && h.share <= 1)) out.push(id + ': hunted ' + h.stream + ' is no stream share');
    if (k.line) {
      if (!(k.line in lines)) out.push(id + ': no line ' + k.line);
      if (!(k.split > 0 && k.split <= 1)) out.push(id + ': split ' + k.split);
      if (!(k.effect === 'imbue' || k.effect > 0)) out.push(id + ': effect ' + k.effect);
      if (k.budget) out.push(id + ': a kit kind is sized by its line, not a budget');
    } else if (k.stage === 'make' && !k.budget) out.push(id + ': a made kind with no line needs a budget');
    if (k.rolls && !['step', 'life'].includes(k.rolls)) out.push(id + ': rolls ' + k.rolls);
    if ((k.rolls === 'life') !== ['tool', 'imbue'].includes(k.life)) out.push(id + ': a good whose quality is life names whose life rung it reads (tool or imbue), and only it');
    if (k.stage !== 'make' && k.rolls) out.push(id + ': only a made good rolls quality');
    if (k.stage === 'make' && !(k.from || []).length && !(k.hunted || []).length) out.push(id + ': a made kind with no input');
  }
  /* every kit line the store sells has a kind, and every style's charge costs the same (09 3.2: the bill is the same for every style) */
  const charges = ids.filter((id) => kinds[id].line === 'charge');
  if (charges.some((id) => kinds[id].split !== 1 || kinds[id].effect !== 1)) out.push('a charge kind is not the whole charge line: the styles would pay different bills');
  for (const line of Object.keys(lines)) {
    const sp = ids.filter((id) => kinds[id].line === line && kinds[id].effect !== 4 && !kinds[id].alt).reduce((a, id) => a + (kinds[id].line === 'charge' ? 0 : kinds[id].split), 0);
    if (line !== 'charge' && line !== 'draught' && Math.abs(sp - 1) > 1e-9) out.push('the ' + line + ' line\'s kinds split ' + sp + ' of it, not all');
  }
  /* the named kit recipes read these kinds (09 4.9) */
  out.push(...validateKitRecipes(KIT_BATCHES, kinds, trades));
  return out;
}

/* ── THE KIT RECIPES, NAMED (lane/k1-kit-trades-sample, game designer, 2026-11-26; 09-crafting.md section 4.9, 20 lane K1) ──────────
   A KIT RECIPE IS ONE KIND AT ONE BAND. The kind (KINDS above) carries everything a recipe costs: its line, its hours of work, its
   inputs by stage share. The band is one gear tier (12-targets 8.3: one metal a tier), so a band's goods are its material's goods,
   "Bronze Arrows" at band 0. A row only names that pair for a player: its id is derived (recipeId), its trade Level is the band's rung
   (src/core/trades.js bandRung), its inputs are the same band's goods by the catalogue's counts, and its items are the band's FACES.
   Nothing on a row is a time, a count, an XP amount or a price. tradeCatalogue() resolves every row (`named`), so a bad row refuses the
   server's catalogue like any other.
   ONE FINISHED KIT GOOD IS ONE HUNTED HOUR of its line for one hero at its band (09 3.3's bundle): stock, stock rules and the return card
   count it in hours. The job slice re-cuts each face to that unit when it replaces the live town work (HANDOFFS 2026-11-26, K1); until
   then the faces are the live items the first hour already names (20 section 3.2: "Cook 10 Shrimp").
   THE SAMPLE (CLAUDE.md section 10: about five, played and read before the rest): one recipe for each kit trade and one gathering job,
   all at band 0, so the first day can make every one. tests/kit-recipes.mjs reads every input's door and every output's use from
   catalogue-coherence. BAND 0 WHOLE followed it (09 4.11 row 1b): every kind the first day needs, so band 0's chains close on jobs alone.
   Bands 1 to 8 land in batches of 20 or fewer.
   NEW FACES are goods no live item is yet (the arrowhead). They are not ITEMS rows: an item with no working door is not authored (W0),
   so the job slice adds each one with the verb that makes it. */

/* THE BAND'S FACES: kind -> the item it is at each band, band 0 (Bronze) first. A hunted stream's face is what a band drops for it
   (13-market 3.2: how many make an hour-unit is the drop formulas'). */
/* BAND 1 IS IRON (lane/designer-kit-band1, 09 4.13): the iron and oak goods the live game already names, and one new good, the Iron
   Arrowheads. THE RUNE'S STONE HAS NO METAL: Rune Essence and Blank Runes are every band's, made by band 0's two jobs alone (a face is
   made by one row, validateKitRecipes), so a band's rune is its tier and its binder, never a new stone with no decision in it. */
const RUNE_BAND_TIERS = Object.freeze([1, 2, 3, 4, 5]); /* band 0 Chalked to band 4 Graven (runes.js RUNE_TIERS, one tier a band); Graven is the last tier, so band 5 cuts none (09 4.15) */
const RUNE_LABEL = Object.freeze(Object.fromEntries(CRAFTED_RUNE_FAMILIES.map((f) => [f, RUNE_FAMILIES[f].label])));
const RUNE_FACES = Object.fromEntries(CRAFTED_RUNE_FAMILIES.map((f) => ['rune_' + f, Object.freeze(RUNE_BAND_TIERS.map((t) => runeId(f, t)))]));
/* BANDS 2 AND 3 ARE STEEL AND MITHRIL (lane/kit-bands-2-3, 09 4.14). STEEL'S ORE IS COAL: a kind takes one material at every band, and
   the rock that is new at steel is the coal it needs, so Mining opens a new rock each band (copper, iron, coal, mithril). THE FISH, THE
   CROP AND THE WOOD climb in their node and press order (pikeperch then goldgill; tomato then pumpkin; willow then maple), so the fish
   leave one for each of bands 4 to 8 (lobster, swordfish, frostfin, shark, moonfish). A CROSSBOW FIRES BOLTS ONLY (Tyler 2026-12-23;
   hunt-roles.js shootsItem), so every band from iron on makes its bolt beside its arrow, of the same arrowheads and planks.
   BAND 4 IS RUNE (lane/kit-bands-4-5, 09 4.15). ITS ROCK IS RUNE ORE, the one new raw good (the bench smelted Rune Bars from three goods,
   and a kind takes one). Lobster, Goldenroot and Yew are the next in the fish, crop and wood order, and Graven is the last rune tier.
   BAND 5 IS EMBERFORGED (09 4.15): Emberstone Ore, Swordfish, Emberfruit and Runewood, and its arrow is the Emberhead (an ember-headed
   arrow is ember's). THE LADDERS END: the runes stop at Graven (runes.js RUNE_TIERS, five) and the honing stones go from Rune to Dawnsteel
   (stonecraft.js, no ember stone), so band 5 has no rune and no stone. A caster and a melee hero there spend band 4's until the supply
   ladders gain an ember rung (09 4.15, flagged for the ladder's owner).
   THE STONE SITS ON ITS ARROW'S RUNG (lane/kit-bands-6-9, 09 4.16): stonecraft.js re-cut the whetstones so each metal's stone is its arrow's
   rung, and the Emberforged Whetstone fills rung 6, so band 5 grinds its own stone. BAND 6 IS DAWNSTEEL (09 4.16): Dawnstone Ore, Duskwood,
   Frostfin, Dawnsteel Arrowheads, Dawnpoint Arrows and the Dawnsteel Whetstone, every ladder's last rung but the runes'. ITS DRINK WAITS:
   Moonbloom (the last crop) has no mana press, and a new drink needs its server consume row (hr_hunt_action_ids, held by tests/hunt-core/
   conditions.mjs sql-rows to an applied file), so a band 6 caster drinks band 5's cordial until that lands (HANDOFFS 2026-11-28,
   kit-bands-6-9). BANDS 7 AND 8 ARE COBALT AND WOLFRAM (09 4.16): each a new rock, its bar and the Temper kit three bars
   make, and its fish and meal (Shark, Moonfish). No arrow, stone, rune or wood sits past band 6 yet, nor a crop or drink past band 5: the supply ladders run
   one rung a band past their last (HANDOFFS 2026-11-28, kit-bands-6-9), and each band's wood and drink land with its rung. Band 9 has no
   gear tier and no ground, so it has no batch */
export const KIT_FACES = Object.freeze({
  ore: Object.freeze(['copper_ore', 'iron_ore', 'coal', 'mithril_ore', 'rune_ore', 'emberstone_ore', 'dawnstone_ore', 'cobalt_ore', 'wolfram_ore']),
  /* the bars Smithing smelts, a metal a band (gear-tiers.js MATERIAL_TIERS): the arrowheads', the stones' and the Temper kits' input */
  bar: Object.freeze(['bronze_bar', 'iron_bar', 'steel_bar', 'mithril_bar', 'rune_bar', 'ember_bar', 'dawn_bar', 'cobalt_bar', 'wolfram_bar']),
  arrowhead: Object.freeze([null, 'iron_arrowheads', 'steel_arrowheads', 'mithril_arrowheads', 'rune_arrowheads', 'ember_arrowheads', 'dawn_arrowheads']),
  /* the honing stone a melee hero spends (09 3.2's charge line): the Coarse Whetstone the store and the start kit already name */
  honing_stone: Object.freeze(['coarse_whetstone', 'iron_whetstone', 'steel_whetstone', 'mithril_whetstone', 'rune_whetstone', 'ember_whetstone', 'dawn_whetstone']),
  log: Object.freeze(['normal_log', 'oak_log', 'willow_log', 'maple_log', 'yew_log', 'runewood_log', 'duskwood_log']),
  shaft: Object.freeze(['normal_plank', 'oak_plank', 'willow_plank', 'maple_plank', 'yew_plank', 'runewood_plank', 'duskwood_plank']),
  arrow: Object.freeze(['bronze_arrows', 'iron_arrows', 'steel_arrows', 'mithril_arrows', 'rune_arrows', 'emberhead_arrows', 'dawnpoint_arrows']),
  /* the bolt opens at Woodcrafting's second rung (KINDS.bolt opens 2), so band 0 makes none (Bronze Bolts are free): Iron Bolts are the first */
  bolt: Object.freeze([null, 'iron_bolts', 'steel_bolts', 'mithril_bolts', 'rune_bolts', 'emberhead_bolts', 'dawnpoint_bolts']),
  fish: Object.freeze(['shrimp', 'trout', 'pikeperch', 'goldgill', 'lobster', 'swordfish', 'frostfin', 'shark', 'moonfish']),
  meal: Object.freeze(['cooked_shrimp', 'cooked_trout', 'cooked_pikeperch', 'cooked_goldgill', 'cooked_lobster', 'cooked_swordfish', 'cooked_frostfin', 'cooked_shark', 'cooked_moonfish']),
  /* the roasts: wolf from the Thicket's wolves (band 0), bear from the Glade's Brook Bear (band 1). No open ground past them drops a meat */
  roast: Object.freeze(['roast_wolf', 'bear_steak']),
  rat_roast: Object.freeze(['roast_rat']),
  /* the crop a drink is pressed from (drinks.js: the turnip's juice is the first mana drink, the carrot's the second), and the drink */
  grain: Object.freeze(['turnip', 'carrot', 'tomato', 'pumpkin', 'goldenroot', 'emberfruit']),
  drink: Object.freeze(['turnip_juice', 'carrot_juice', 'tomato_juice', 'pumpkin_cider', 'goldenroot_tea', 'emberfruit_cordial']),
  rune_stone: Object.freeze(['rune_essence', 'rune_essence', 'rune_essence', 'rune_essence', 'rune_essence']),
  cut_stone: Object.freeze(['rune_blank', 'rune_blank', 'rune_blank', 'rune_blank', 'rune_blank']),
  ...RUNE_FACES,
  /* THE TEMPER KIT (21 section 2.2, lane/tp-im-steps 2026-11-26): the Tempering Salts the smith already sells are its faces, Iron to
     Emberforged, and Dawnsteel's, Cobalt's and Wolfram's are new (09 4.16). Band 0 has none: Bronze is never tempered (a rank opens at Level
     40, where Steel is worn). A rank at item Level iL takes the kits of bandOf(iL) (src/core/temper-steps.js) */
  temper_kit: TEMPER_KITS,
  /* THE TOOLS (09 4.19): one face each, no tiers, so every trade's tool is iron on oak whatever its Level. Trade -> tool is KINDS.forTrade */
  haft: Object.freeze([null, 'tool_haft']),
  tool_pick: Object.freeze([null, 'pickaxe']),
  tool_axe: Object.freeze([null, 'woodcutters_axe']),
  tool_rod: Object.freeze([null, 'fishing_rod']),
  tool_hoe: Object.freeze([null, 'hoe']),
  tool_knife: Object.freeze([null, 'kitchen_knife']),
  tool_hammer: Object.freeze([null, 'smithing_hammer']),
  tool_saw: Object.freeze([null, 'handsaw']),
  tool_chisel: Object.freeze([null, 'stone_chisel']),
  tool_graver: Object.freeze([null, 'graver']),
  fit_quick: Object.freeze([null, 'buckled_grip']),
  fit_precise: Object.freeze([null, null, 'copper_gauge']),
  fit_keen: Object.freeze([null, 'marking_brush']),
  /* THE MASTERWORK PIECES: one face each, at its own metal's or wood's band (Steel and Willow are band 2) */
  ...Object.fromEntries(MASTERWORK_BASES.map((base) => [finishKind(base), Object.freeze([null, null, masterworkOf(base)])])),
});
/* THE HUNTED STREAMS' FACES (STREAM_FACES: Remains a band, lane/k1-job-slice's call) and THE IMBUEMENT JOBS (IMBUE_JOBS, one Artificing
   job an imbuement) live in ./job-faces.js, so the item table reads them without loading this catalogue; re-exported here. */
export { STREAM_FACES, streamFaceOf, IMBUE_JOBS, imbueJobId };

/* New goods, id -> label. Each is made by one recipe and used by another, and becomes an item with the job slice. */
export const NEW_FACES = Object.freeze({ iron_arrowheads: 'Iron Arrowheads', steel_arrowheads: 'Steel Arrowheads',
  mithril_arrowheads: 'Mithril Arrowheads', rune_ore: 'Rune Ore', rune_arrowheads: 'Rune Arrowheads', ember_arrowheads: 'Emberforged Arrowheads',
  ember_whetstone: 'Emberforged Whetstone', dawn_arrowheads: 'Dawnsteel Arrowheads', cobalt_ore: 'Cobalt Ore',
  cobalt_bar: 'Cobalt Bar', wolfram_ore: 'Wolfram Ore', wolfram_bar: 'Wolfram Bar', ...TEMPER_KIT_NEW,
  tool_haft: 'Tool Haft', pickaxe: 'Pickaxe', woodcutters_axe: "Woodcutter's Axe", fishing_rod: 'Fishing Rod', hoe: 'Hoe', kitchen_knife: 'Kitchen Knife',
  smithing_hammer: 'Smithing Hammer', handsaw: 'Handsaw', stone_chisel: 'Stone Chisel', graver: 'Graver',
  buckled_grip: 'Buckled Grip', copper_gauge: 'Copper Gauge', marking_brush: 'Marking Brush' });

/** The item a trade's tool is (09 4.19), or null: no tool of it is made (Alchemy, until it ships). */
export const toolItemOf = (trade) => { const id = Object.keys(TOOL_KINDS).find((k) => TOOL_KINDS[k].forTrade === trade); return (KIT_FACES[id] || []).find(Boolean) || null; };
/** The item a fitting is (09 4.22), or null for no fitting of that name. */
export const fitItemOf = (fit) => (Object.hasOwn(WORK_FITS, fit) ? KIT_FACES[WORK_FITS[fit].kind].find(Boolean) : null);

/** THE JOB'S DOORS for catalogue-coherence (data only, no counts): one row a job recipe, { id, trade, band, output, inputs: [item ids] }, the
    band whose ground's depth record opens it, the output its face and the inputs the faces of its parts, materials and hunted streams at its band (src/core/trades.js jobRecipes is the
    same list with counts). A face that is not named (null) is left in as null, so the guard sees the hole. */
export function jobFaces({ tools = false } = {}) {
  const out = KIT_RECIPES.filter((r) => tools || KINDS[r.kind].ships !== 'tools').map((r) => {
    const k = KINDS[r.kind];
    const ins = [...(k.parts || []), ...(k.from || []).map((m) => m.kind)].map((kind) => faceOf(kind, r.band));
    const hunt = (k.hunted || []).map((h) => streamFaceOf(h.stream, r.band));
    const early = earlyFaceOf(r.kind, r.band);
    return Object.freeze({ id: r.id, trade: k.trade, band: r.band, output: faceOf(r.kind, r.band), inputs: Object.freeze([...ins, ...(early ? [early] : []), ...hunt, ...Object.keys(k.finds || {})]) });
  });
  for (const j of IMBUE_JOBS) out.push(Object.freeze({ id: j.id, trade: KINDS.imbuement.trade, band: j.band, output: j.face, inputs: Object.freeze([...Object.keys(j.inputs), streamFaceOf('remains', j.band)]) }));
  return Object.freeze(out);
}

/** A recipe's id: its kind and its band ('arrow_b0'). Derived, never typed. */
export const recipeId = (kind, band) => kind + '_b' + band;
/** The item a kind is at `band` (null: no face named yet). */
export const faceOf = (kind, band) => (KIT_FACES[kind] && KIT_FACES[kind][band]) || null;
/** The most goods in the smallest amount a recipe with an early material can be ordered in (src/core/trades.js smallLots). */
export const EARLY_LOT_MOST = 20;

/** The first band's good a recipe of `kind` also takes at `band` (KINDS `early`); null at the first band, and for a kind that takes none. */
export const earlyFaceOf = (kind, band) => (band > 0 && KINDS[kind] && KINDS[kind].early ? faceOf(KINDS[kind].early.kind, 0) : null);
const kitRow = (kind, band, name) => Object.freeze({ id: recipeId(kind, band), kind, band, name });

/* THE BATCHES (CLAUDE.md section 10: content lands in batches of 20 or fewer, each read for repetition before the next). A batch is the
   authoring unit, never a game rule: its id names it in the log, and the game reads only the flat KIT_RECIPES. KIT_BATCH_MAX caps each
   batch, not the list (09 4.13, the designer 2026-11-27), so band 1 and every band after it can land. */
const batch = (id, rows) => Object.freeze({ id, rows: Object.freeze(rows) });
export const KIT_BATCHES = Object.freeze([
  /* THE SAMPLE: Mining, Cooking, Runecutting, band 0. No Bronze arrow is made: it is the free rung, so the arrow chain starts at Iron (12-targets 23.6) */
  batch('band0-sample', [
    kitRow('ore', 0, 'Mine Copper Ore'),
    kitRow('meal', 0, 'Cook Shrimp'),
    kitRow('rune_fire', 0, 'Cut Chalked Fire Runes'),
  ]),
  /* BAND 0 WHOLE (batch 2 of the first band, lane/one-town-work, 2026-11-27; 09 section 4.11 row 1b): the gather rows (logs, shrimp, rune
     essence, the crop), the refine rows (bars, planks, blank runes), the honing stone and the drink. With them every input of every band 0
     row is made by a band 0 row (tests/kit-recipes.mjs KR-CLOSED), so the job list alone makes every good the first day needs and the live
     bench can be cut (one town work). */
  batch('band0-whole', [
    kitRow('log', 0, 'Chop Normal Logs'),
    kitRow('fish', 0, 'Catch Shrimp'),
    kitRow('rune_stone', 0, 'Mine Rune Essence'),
    kitRow('grain', 0, 'Pull Turnips'),
    kitRow('bar', 0, 'Smelt Bronze Bars'),
    kitRow('shaft', 0, 'Saw Normal Planks'),
    kitRow('cut_stone', 0, 'Cut Blank Runes'),
    kitRow('honing_stone', 0, 'Grind Coarse Whetstones'),
    kitRow('drink', 0, 'Press Turnip Juice'),
  ]),
  /* THE TEMPER KITS (lane/tp-im-steps, 2026-11-26; 21 section 2.2, 20 lane TP): one row a band a rank can sit on in v0.3.0, Iron to
     Dawnsteel. Each is the same derived kind at its band, so the batch is one rule six times, not six designs. */
  batch('temper-kits', [
    kitRow('temper_kit', 1, 'Mix Tempering Salts'),
    kitRow('temper_kit', 2, 'Mix Fine Tempering Salts'),
    kitRow('temper_kit', 3, 'Mix Mithril Tempering Salts'),
    kitRow('temper_kit', 4, 'Mix Rune Tempering Salts'),
    kitRow('temper_kit', 5, 'Mix Ember Tempering Salts'),
    kitRow('temper_kit', 6, 'Mix Dawnsteel Tempering Salts'),
  ]),
  /* BAND 0'S OTHER FIVE RUNES (lane/designer-kit-band1, 09 4.13): the sample cut only fire, so a caster on any other family had the store
     alone on the first day. The same rule five times, one row a family */
  batch('band0-runes', CRAFTED_RUNE_FAMILIES.filter((f) => f !== 'fire').map((f) => kitRow('rune_' + f, 0, 'Cut Chalked ' + RUNE_LABEL[f] + ' Runes'))),
  /* BAND 1, IRON (lane/designer-kit-band1, 09 4.13; item Level 20, every row at its trade's Level 11): every kind band 0 holds, at iron
     and oak, plus the first bolt and all six runes. Its stone and Blank Runes are band 0's (the rune's stone has no metal) */
  batch('band1-iron', [
    kitRow('ore', 1, 'Mine Iron Ore'),
    kitRow('log', 1, 'Chop Oak Logs'),
    kitRow('fish', 1, 'Catch Trout'),
    kitRow('grain', 1, 'Pull Carrots'),
    kitRow('bar', 1, 'Smelt Iron Bars'),
    kitRow('shaft', 1, 'Saw Oak Planks'),
    kitRow('meal', 1, 'Cook Trout'),
    kitRow('drink', 1, 'Press Carrot Juice'),
    kitRow('honing_stone', 1, 'Grind Iron Whetstones'),
    kitRow('arrowhead', 1, 'Forge Iron Arrowheads'),
    kitRow('arrow', 1, 'Fletch Iron Arrows'),
    kitRow('bolt', 1, 'Fletch Iron Bolts'),
    ...CRAFTED_RUNE_FAMILIES.map((f) => kitRow('rune_' + f, 1, 'Cut Scored ' + RUNE_LABEL[f] + ' Runes')),
  ]),
  /* BAND 2, STEEL (lane/kit-bands-2-3, 09 4.14; item Level 40, every row at its trade's Level 21): every kind band 1 holds,
     at steel and willow. Read for repetition: one new rock (Coal), one new good (Steel Arrowheads), the Etched runes */
  batch('band2-steel', [
    kitRow('ore', 2, 'Mine Coal'),
    kitRow('log', 2, 'Chop Willow Logs'),
    kitRow('fish', 2, 'Catch Pikeperch'),
    kitRow('grain', 2, 'Pull Tomatoes'),
    kitRow('bar', 2, 'Smelt Steel Bars'),
    kitRow('shaft', 2, 'Saw Willow Planks'),
    kitRow('meal', 2, 'Cook Pikeperch'),
    kitRow('drink', 2, 'Press Tomato Juice'),
    kitRow('honing_stone', 2, 'Grind Steel Whetstones'),
    kitRow('arrowhead', 2, 'Forge Steel Arrowheads'),
    kitRow('arrow', 2, 'Fletch Steel Arrows'),
    kitRow('bolt', 2, 'Fletch Steel Bolts'),
    ...CRAFTED_RUNE_FAMILIES.map((f) => kitRow('rune_' + f, 2, 'Cut Etched ' + RUNE_LABEL[f] + ' Runes')),
  ]),
  /* BAND 3, MITHRIL (lane/kit-bands-2-3, 09 4.14; item Level 60, every row at its trade's Level 31): the same kinds at mithril and maple.
     Its runes bind with Grave Dust, band 3's Remains (job-faces.js STREAM_FACES), which the Muster Barrows drops, so a band-3 company
     cuts its own runes */
  batch('band3-mithril', [
    kitRow('ore', 3, 'Mine Mithril Ore'),
    kitRow('log', 3, 'Chop Maple Logs'),
    kitRow('fish', 3, 'Catch Goldgill'),
    kitRow('grain', 3, 'Pull Pumpkins'),
    kitRow('bar', 3, 'Smelt Mithril Bars'),
    kitRow('shaft', 3, 'Saw Maple Planks'),
    kitRow('meal', 3, 'Cook Goldgill'),
    kitRow('drink', 3, 'Brew Pumpkin Cider'),
    kitRow('honing_stone', 3, 'Grind Mithril Whetstones'),
    kitRow('arrowhead', 3, 'Forge Mithril Arrowheads'),
    kitRow('arrow', 3, 'Fletch Mithril Arrows'),
    kitRow('bolt', 3, 'Fletch Mithril Bolts'),
    ...CRAFTED_RUNE_FAMILIES.map((f) => kitRow('rune_' + f, 3, 'Cut Carved ' + RUNE_LABEL[f] + ' Runes')),
  ]),
  /* BAND 4, RUNE (lane/kit-bands-4-5, 09 4.15; item Level 80, every row at its trade's Level 41): band 3's kinds at rune and yew. Read for
     repetition: one new rock (Rune Ore), one new head (Rune Arrowheads), the Graven runes. They bind with Big Bones, band 4's Remains
     (job-faces.js STREAM_FACES), which both band-4 grounds drop */
  batch('band4-rune', [
    kitRow('ore', 4, 'Mine Rune Ore'),
    kitRow('log', 4, 'Chop Yew Logs'),
    kitRow('fish', 4, 'Catch Lobster'),
    kitRow('grain', 4, 'Pull Goldenroot'),
    kitRow('bar', 4, 'Smelt Rune Bars'),
    kitRow('shaft', 4, 'Saw Yew Planks'),
    kitRow('meal', 4, 'Cook Lobster'),
    kitRow('drink', 4, 'Brew Goldenroot Tea'),
    kitRow('honing_stone', 4, 'Grind Rune Whetstones'),
    kitRow('arrowhead', 4, 'Forge Rune Arrowheads'),
    kitRow('arrow', 4, 'Fletch Rune Arrows'),
    kitRow('bolt', 4, 'Fletch Rune Bolts'),
    ...CRAFTED_RUNE_FAMILIES.map((f) => kitRow('rune_' + f, 4, 'Cut Graven ' + RUNE_LABEL[f] + ' Runes')),
  ]),
  /* BAND 5, EMBERFORGED (lane/kit-bands-4-5, 09 4.15; item Level 100, every row at its trade's Level 51): band 4's kinds at ember and
     runewood but the runes and the honing stone, which have no ember rung. Read for repetition: one new head (Emberforged Arrowheads),
     every other name a live item. No band-5 ground is open in v0.3.0 (Carter's Rest is staged), so these open with it */
  batch('band5-ember', [
    kitRow('ore', 5, 'Mine Emberstone Ore'),
    kitRow('log', 5, 'Chop Runewood Logs'),
    kitRow('fish', 5, 'Catch Swordfish'),
    kitRow('grain', 5, 'Pull Emberfruit'),
    kitRow('bar', 5, 'Smelt Emberforged Bars'),
    kitRow('shaft', 5, 'Saw Runewood Planks'),
    kitRow('meal', 5, 'Cook Swordfish'),
    kitRow('drink', 5, 'Brew Emberfruit Cordial'),
    kitRow('arrowhead', 5, 'Forge Emberforged Arrowheads'),
    kitRow('arrow', 5, 'Fletch Emberhead Arrows'),
    kitRow('bolt', 5, 'Fletch Emberhead Bolts'),
  ]),
  /* BAND 5'S STONE (lane/kit-bands-6-9, 09 4.16): the whetstones re-cut onto their arrows' rungs, so rung 6 is the Emberforged Whetstone's */
  batch('band5-stone', [
    kitRow('honing_stone', 5, 'Grind Emberforged Whetstones'),
  ]),
  /* BAND 6, DAWNSTEEL (lane/kit-bands-6-9, 09 4.16; item Level 120, every row at its trade's Level 61): band 5's kinds at dawnsteel and
     duskwood, with its stone. Read for repetition: one new head (Dawnsteel Arrowheads), every other name a live item. No rune (the ladder
     ends at Graven) and no crop or drink yet (KIT_FACES above). The Ox Road is staged, so these open with it */
  batch('band6-dawn', [
    kitRow('ore', 6, 'Mine Dawnstone Ore'),
    kitRow('log', 6, 'Chop Duskwood Logs'),
    kitRow('fish', 6, 'Catch Frostfin'),
    kitRow('bar', 6, 'Smelt Dawnsteel Bars'),
    kitRow('shaft', 6, 'Saw Duskwood Planks'),
    kitRow('meal', 6, 'Cook Frostfin'),
    kitRow('honing_stone', 6, 'Grind Dawnsteel Whetstones'),
    kitRow('arrowhead', 6, 'Forge Dawnsteel Arrowheads'),
    kitRow('arrow', 6, 'Fletch Dawnpoint Arrows'),
    kitRow('bolt', 6, 'Fletch Dawnpoint Bolts'),
  ]),
  /* BANDS 7 AND 8, COBALT AND WOLFRAM (lane/kit-bands-6-9, 09 4.16; item Levels 140 and 160, rows at Levels 71 and 81): the chains that
     close without a supply rung. A new rock, its bar and the Temper kit three bars make, so a rank on the Wyvern Roost's or the Catacombs'
     gear is never owed a kit, and the fish and meal the order already named. The charge goods, the wood and the drink wait for their
     ladders' next rung. Read for repetition: the same five kinds twice, one new metal each */
  batch('band7-cobalt', [
    kitRow('ore', 7, 'Mine Cobalt Ore'),
    kitRow('bar', 7, 'Smelt Cobalt Bars'),
    kitRow('temper_kit', 7, 'Mix Cobalt Tempering Salts'),
    kitRow('fish', 7, 'Catch Shark'),
    kitRow('meal', 7, 'Cook Shark'),
  ]),
  batch('band8-wolfram', [
    kitRow('ore', 8, 'Mine Wolfram Ore'),
    kitRow('bar', 8, 'Smelt Wolfram Bars'),
    kitRow('temper_kit', 8, 'Mix Wolfram Tempering Salts'),
    kitRow('fish', 8, 'Catch Moonfish'),
    kitRow('meal', 8, 'Cook Moonfish'),
  ]),
  /* THE ROASTS (lane/hunt-drops-2, 2026-12-20): the two meats the open grounds drop and nothing cooked */
  batch('roasts', [
    kitRow('rat_roast', 0, 'Cook Rat Meat'),
    kitRow('roast', 0, 'Cook Wolf Meat'),
    kitRow('roast', 1, 'Cook Bear Steaks'),
  ]),
  /* THE TOOLS (2026-12-22, 09 4.19): the haft and one tool a trade that ships, at iron and oak, every row at its trade's Level 11. Read for
     repetition: nine tools of one cost, one a trade, so each is asked for by a different job */
  batch('work-tools', [
    kitRow('haft', 1, 'Saw Tool Hafts'),
    kitRow('tool_pick', 1, 'Forge Pickaxes'),
    kitRow('tool_axe', 1, "Forge Woodcutter's Axes"),
    kitRow('tool_rod', 1, 'Forge Fishing Rods'),
    kitRow('tool_hoe', 1, 'Forge Hoes'),
    kitRow('tool_knife', 1, 'Forge Kitchen Knives'),
    kitRow('tool_hammer', 1, 'Forge Smithing Hammers'),
    kitRow('tool_saw', 1, 'Forge Handsaws'),
    kitRow('tool_chisel', 1, 'Forge Stone Chisels'),
    kitRow('tool_graver', 1, 'Forge Gravers'),
  ]),
  /* THE FITTINGS (2026-12-23, 09 4.22): three, one a trade and one a ground, each for another job, so no two are one good under two names */
  batch('work-fittings', [
    kitRow('fit_quick', 1, 'Forge Buckled Grips'),
    kitRow('fit_precise', 2, 'Make Copper Gauges'),
    kitRow('fit_keen', 1, 'Bind Marking Brushes'),
  ]),
  /* MASTERWORK, THE SAMPLE (2026-12-25): five pieces, each a plain Steel or Willow piece finished, so the first is met at hero Level 30 */
  batch('masterwork-sample', [
    kitRow('finish_steel_sword', 2, 'Forge Masterwork Steel Swords'),
    kitRow('finish_steel_warhammer', 2, 'Forge Masterwork Steel Warhammers'),
    kitRow('finish_steel_platebody', 2, 'Forge Masterwork Steel Platebodies'),
    kitRow('finish_willow_staff', 2, 'Carve Masterwork Willow Staves'),
    kitRow('finish_willow_longbow', 2, 'Carve Masterwork Willow Longbows'),
  ]),
  /* THE LEVEL 30 ARMOR (2026-12-27): Steel for a tank, Boarhide for an archer and Scholar for a healer or a mage, every slot of each */
  batch('masterwork-armor-30', [
    kitRow('finish_steel_helm', 2, 'Forge Masterwork Steel Helms'),
    kitRow('finish_steel_platelegs', 2, 'Forge Masterwork Steel Platelegs'),
    kitRow('finish_steel_boots', 2, 'Forge Masterwork Steel Boots'),
    kitRow('finish_steel_gauntlets', 2, 'Forge Masterwork Steel Gauntlets'),
    kitRow('finish_steel_belt', 2, 'Forge Masterwork Steel Belts'),
    kitRow('finish_boarhide_helmet', 2, 'Craft Masterwork Boarhide Hoods'),
    kitRow('finish_boarhide_body', 2, 'Craft Masterwork Boarhide Bodies'),
    kitRow('finish_boarhide_pants', 2, 'Craft Masterwork Boarhide Chaps'),
    kitRow('finish_boarhide_boots', 2, 'Craft Masterwork Boarhide Boots'),
    kitRow('finish_boarhide_gloves', 2, 'Craft Masterwork Boarhide Bracers'),
    kitRow('finish_boarhide_belt', 2, 'Craft Masterwork Boarhide Belts'),
    kitRow('finish_scholar_helmet', 2, 'Craft Masterwork Scholar Hats'),
    kitRow('finish_scholar_body', 2, 'Craft Masterwork Scholar Robe Tops'),
    kitRow('finish_scholar_pants', 2, 'Craft Masterwork Scholar Robe Bottoms'),
    kitRow('finish_scholar_boots', 2, 'Craft Masterwork Scholar Slippers'),
    kitRow('finish_scholar_gloves', 2, 'Craft Masterwork Scholar Gloves'),
    kitRow('finish_scholar_belt', 2, 'Craft Masterwork Scholar Sashes'),
  ]),
  /* THE REST OF THE LEVEL 30 WEAPONS (2026-12-27), and the off-hand of a tank and of a caster */
  batch('masterwork-weapons-30', [
    kitRow('finish_steel_scythe', 2, 'Forge Masterwork Steel Scythes'),
    kitRow('finish_steel_hatchets', 2, 'Forge Masterwork Steel Hatchets'),
    kitRow('finish_steel_javelin', 2, 'Forge Masterwork Steel Javelins'),
    kitRow('finish_willow_crossbow', 2, 'Carve Masterwork Willow Crossbows'),
    kitRow('finish_willow_wand', 2, 'Carve Masterwork Willow Wands'),
    kitRow('finish_willow_grimoire', 2, 'Carve Masterwork Willow Grimoires'),
    kitRow('finish_coppercap_shield', 2, 'Forge Masterwork Coppercap Shields'),
    kitRow('finish_willow_spellbook', 2, 'Carve Masterwork Willowleaf Spellbooks'),
  ]),
]);
export const KIT_RECIPES = Object.freeze(KIT_BATCHES.flatMap((b) => b.rows));

/** The trade Level a kit recipe opens at: its band's rung (band b at rung b + 1, never before its kind's own, at most the last), rung r
    at Level 1 + (r - 1) x span. The data side of src/core/trades.js rungLevel(bandRung(kind, band)); tests/kit-recipes.mjs KR-LEVEL holds
    the two equal on every row. */
export const recipeLevel = (kind, band) => 1 + (Math.max(KINDS[kind].opens, Math.min(TRADE_LEVERS.rungs.count, Math.max(0, Math.floor(Number(band) || 0)) + 1)) - 1) * TRADE_LEVERS.rungs.span;

/** THE LEVEL A GOOD IS MADE AT (the bench cut, 09-crafting 4.17): the lowest trade Level of a kit recipe whose face it is, or null for a
    good no job makes. The store prices a meal or drink row from its crafted partner's (src/data/supply-basics.js). */
export function madeAtLevel(id) {
  let best = null;
  for (const r of KIT_RECIPES) if (faceOf(r.kind, r.band) === id) { const lv = recipeLevel(r.kind, r.band); if (best === null || lv < best) best = lv; }
  return best;
}

/* A BATCH OF 20 OR FEWER (CLAUDE.md section 10), each batch on its own. Band 0 holds at most one row a kind, only for a kind that ships
   and has a band 0 face, so the first band is the whole first day; every band past it lands as batches of its own. */
const KIT_BATCH_MAX = 20;
const LABEL_EN = /^[A-Z][A-Za-z' ]{2,40}$/;
const LABEL_IN = /^\p{Lu}[\p{L}’ -]{2,40}$/u;   // the same row in the player's language (src/data/lang.js): its accents and hyphens, the same length
const labelled = (name) => (LANG() === 'en' ? LABEL_EN : LABEL_IN).test(name);

/** Every problem with the named recipes, read batch by batch (the shipped ones by default), as sentences. Empty = valid. */
export function validateKitRecipes(batches = KIT_BATCHES, kinds = KINDS, trades = TRADES, faces = KIT_FACES, fresh = NEW_FACES) {
  const out = [];
  const seenBatch = new Set();
  for (const b of batches) {
    if (!b || !/^[a-z0-9-]{3,32}$/.test(b.id || '') || !Array.isArray(b.rows) || !b.rows.length) { out.push('a batch with no id or no rows'); continue; }
    if (seenBatch.has(b.id)) out.push('batch ' + b.id + ' twice');
    seenBatch.add(b.id);
    if (b.rows.length > KIT_BATCH_MAX) out.push('batch ' + b.id + ' has ' + b.rows.length + ' kit recipes: past a batch of ' + KIT_BATCH_MAX + ' (CLAUDE.md section 10)');
  }
  const rows = batches.flatMap((b) => (b && Array.isArray(b.rows) ? b.rows : []));
  const seenId = new Set();
  const madeBy = new Map();
  for (const r of rows) {
    const k = kinds[r.kind];
    if (Object.keys(r).sort().join() !== 'band,id,kind,name') out.push(r.id + ': a kit recipe holds only its kind, band, id and name');
    if (!k) { out.push(r.id + ': no kind ' + r.kind); continue; }
    if (k.ships === 'later' || !trades[k.trade] || trades[k.trade].ships !== 'v030') out.push(r.id + ': ' + r.kind + ' does not ship in v0.3.0');
    if (!Number.isInteger(r.band) || r.band < 0) out.push(r.id + ': band ' + r.band + ' is not a whole band');
    if (r.id !== recipeId(r.kind, r.band)) out.push(r.id + ': the id is not recipeId(kind, band)');
    /* one row a kind a band: the id is (kind, band), so a second row for a kind at a band is the same id twice */
    if (seenId.has(r.id)) out.push(r.id + ': twice');
    seenId.add(r.id);
    if (!labelled(r.name)) out.push(r.id + ': name ' + JSON.stringify(r.name) + ' is not a short label');
    const face = faces[r.kind] && faces[r.kind][r.band];
    if (!face) out.push(r.id + ': no face for ' + r.kind + ' at band ' + r.band);
    /* ONE GOOD, ONE RECIPE: a face shared by two bands (the rune's stone) is made by its first band's row alone, so no job is the same
       good at the same work behind a later gate */
    else if (madeBy.has(face)) out.push(r.id + ': ' + face + ' is already made by ' + madeBy.get(face) + ': one good, one recipe');
    else madeBy.set(face, r.id);
  }
  for (const [kind, list] of Object.entries(faces)) {
    if (!kinds[kind]) out.push('a face for no kind ' + kind);
    /* a hole (null) is a band where the kind has no good: a recipe there has no face and is refused above */
    for (const id of list) if (id !== null && !/^[a-z][a-z0-9_]{1,40}$/.test(id)) out.push(kind + ': face ' + id + ' is not an item id');
  }
  for (const [id, name] of Object.entries(fresh)) {
    if (!Object.values(faces).some((l) => l.includes(id))) out.push('new face ' + id + ' is no kind\'s face');
    if (!labelled(name)) out.push('new face ' + id + ' has no label');
  }
  return out;
}
