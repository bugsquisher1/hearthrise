// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/atlas/data.mjs — THE GAME'S DATA ROWS, ONCE, AS ONE BUNDLE the atlas and the solver read.
//
// loadData() imports every data module the atlas needs (50-standards 10.5 "Reads") and answers a bundle `D` of MUTABLE COPIES of the rows a
// selftest plants into (ITEMS, MONSTERS, RECIPES, JOBS, HUNT_GROUNDS ...), beside the game's own pure helpers (pacing, the XP curve, the shop's
// bid, recipe inputs, the job slice's speed, yield and XP). Nothing here is a number of its own: every value is the game's.
// THE TOWN IS THE JOB SLICE (the bench cut, 09-crafting.md 4.17): every good is made by a job (src/core/trades.js jobRecipes), gathering
// included; RECIPES is empty: no artisan row is left (the hearth's fuel runs retired with the old Inner Flame skill, 2026-12-05).
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const mod = (p) => import(pathToFileURL(join(ROOT, p)).href);
const clone = (o) => JSON.parse(JSON.stringify(o));

export async function loadData() {
  const [I, M, HG, H, LB, CH, TW, TWW, CA, BH, BC, BE, HF, SH, SB, GA, TP, JW, IM, LE, TT, SK, CC, PR, TR, ST, GT, HT, XP, PA, BS, CAT, SC, TJ, TD] = await Promise.all([
    mod('src/data/items.js'), mod('src/data/monsters.js'), mod('src/data/hunt-grounds.js'), mod('src/data/hunts.js'), mod('src/data/loot-bands.js'),
    mod('src/data/chests.js'), mod('src/data/tower.js'), mod('src/data/tower-weapons.js'), mod('src/data/catacomb-armor.js'), mod('src/data/boss-halls.js'),
    mod('src/data/boss-calls.js'), mod('src/data/bestiary.js'), mod('src/data/hearthfind.js'), mod('src/data/shops.js'), mod('src/data/supply-basics.js'),
    mod('src/data/gathering.js'), mod('src/data/temper.js'), mod('src/data/jewelry.js'), mod('src/data/imbuements.js'),
    mod('src/data/live-events.js'), Promise.all([mod('src/data/tally-tasks.js'), mod('src/data/tally-materials.js')]).then(([t, m]) => ({ TALLY_RULES: t.TALLY_RULES, TALLY_TASKS: m.tallyRows() })), mod('src/data/start-kit.js'), mod('src/data/catalogue-coherence.js'), mod('src/data/premium.js'),
    mod('src/data/training.js'), mod('src/data/stamina-refill.js'), mod('src/data/gear-tiers.js'), mod('tools/balance-sim/tier-axis.mjs'), mod('src/core/xp.js'),
    mod('src/core/pacing.js'), mod('src/data/balance-sheet.js'), mod('supabase/functions/hr-accrue/catalogue.js'),
    mod('src/data/shields.js'), mod('src/core/trades.js'), mod('src/data/trades.js'),
  ]);
  /* THE JOBS: one row a recipe a job may run, at its rung's own Level (the Level it opens at): its trade, stage, inputs a set, the
     micro-hours of its own work an attempt (kind.ownUh) and its job fee a set. The clock and yield are read at a Level by the helpers below. */
  const CAT_T = TJ.tradeCatalogue();
  const jobs = TJ.jobRecipes(CAT_T).map((r) => {
    const k = CAT_T.kinds[r.kind];
    return { id: r.id, name: r.name, trade: r.trade, stage: r.stage, kind: r.kind, band: r.band, req: r.R, output: r.face, inputs: { ...r.inputs },
      ownUh: k.ownUh, fee: TJ.jobFee(k, r.band, 1) };
  });
  const tradeXpTo = TJ.tradeXpTable();
  const ITEMS = { ...I.ITEMS };
  const basics = new Map(SB.BASIC_SUPPLIES.map((b) => [b.id, b]));
  const partnerOf = new Map(SB.BASIC_SUPPLIES.filter((b) => b.partner).map((b) => [b.partner, b]));
  const D = {
    ITEMS, MONSTERS: clone(M.MONSTERS), HUNT_GROUNDS: { ...HG.HUNT_GROUNDS }, OPEN_GROUNDS: { ...HG.OPEN_GROUNDS }, HALL_GROUNDS: HG.HALL_GROUNDS,
    OPEN_HALL_GROUNDS: HG.OPEN_HALL_GROUNDS, CALLED_GROUNDS: HG.CALLED_GROUNDS, TOWER_GROUNDS: HG.TOWER_GROUNDS, HUNT_INDEX: { ...H.HUNT_INDEX },
    LOOT_BANDS: LB.LOOT_BANDS, BAND_TARGETS: LB.BAND_TARGETS, REVEAL_BANDS: LB.REVEAL_BANDS,
    CHEST_KEYS: CH.CHEST_KEYS, CATACOMB_KEYS: CH.CATACOMB_KEYS, KEY_FAMILIES: CH.KEY_FAMILIES, CHEST_LUCK: CH.CHEST_LUCK, CHEST_OUTFITS: CH.CHEST_OUTFITS,
    CINDERS: CH.CINDERS, keyHaul: CH.keyHaul, chestChancePpm: CH.chestChancePpm, weaponFamilyOf: CH.weaponFamilyOf,
    TOWER_RULES: TW.TOWER_RULES, RUN_GROUNDS: TW.RUN_GROUNDS, CATACOMB_WINGS: TW.CATACOMB_WINGS, TOWER_WEAPONS: TWW.TOWER_WEAPONS,
    CATACOMB_ARMOR: CA.CATACOMB_ARMOR, CATACOMB_ARMOR_SHIPPED: CA.CATACOMB_ARMOR_SHIPPED, CATACOMB_TIERS: CA.CATACOMB_TIERS, WING_LEAN: CA.WING_LEAN,
    BOSS_HALLS: BH.BOSS_HALLS, OPEN_BOSS_HALLS: BH.OPEN_BOSS_HALLS, BOSS_HALL_RULES: BH.BOSS_HALL_RULES,
    BOSS_CALLS: BC.BOSS_CALLS, BOSS_CALL_RULES: BC.BOSS_CALL_RULES,
    BESTIARY: BE.BESTIARY, TROPHY_STAGES: BE.TROPHY_STAGES, MAX_MEMORY_DROP_MULT: BE.MAX_MEMORY_DROP_MULT, MAX_TROPHY_DROP_MULT: BE.MAX_TROPHY_DROP_MULT,
    HEARTHFIND_TABLE: HF.HEARTHFIND_TABLE,
    SHOP_OFFERS: SH.SHOP_OFFERS, SHOP_LISTED: new Set(SB.SHOP_LISTED_OFFER_IDS), BASIC_SUPPLIES: SB.BASIC_SUPPLIES, BASIC_EFFECT_SHARE: SB.BASIC_EFFECT_SHARE,
    /* no artisan row is left (the bench cut; the Great Hearth's fuel runs with the old Inner Flame skill, 2026-12-05): a selftest plants its own */
    RECIPES: {},
    JOBS: jobs, TRADES: TD.TRADES, CROPS: GA.CROPS,
    /* one attempt's seconds at trade Level L (no tool: toolPm 1000), the goods a set makes there (yield, permille / 1000) and the trade XP an
       hour of its work (XP is seconds of work, 09 4.5), each as hr_trade_job_start's bound reads them (src/core/trades.js jobBound) */
    jobSec: (j, L) => (j.ownUh * 3600 / 1e6) * (1000 / TJ.speedPm(L)),
    jobUnits: (j, L) => (TJ.yieldPm(L, j.req) || 0) / 1000,
    jobXpPerHour: (j, L) => (TJ.TRADE_PM.xpPerHour * (TJ.xpPm(L, j.req) || 0)) / 1000,
    TEMPER_STEPS: TP.TEMPER_STEPS,
    HALLMARK_OFFERS: JW.HALLMARK_OFFERS, REFORGE_OFFERS: JW.REFORGE_OFFERS, JEWEL_PIECES: JW.JEWEL_PIECES, JEWEL_POOLS: JW.JEWEL_POOLS,
    JEWEL_SHOP_PRICE: JW.JEWEL_SHOP_PRICE, JEWELRY_ITEMS: JW.JEWELRY_ITEMS,
    IMBUE_ITEMS: IM.IMBUE_ITEMS,
    LIVE_EVENTS: LE.LIVE_EVENTS, TALLY_TASKS: TT.TALLY_TASKS, TALLY_RULES: TT.TALLY_RULES,
    START_INVENTORY: SK.START_INVENTORY, START_PLOTS: (SK.START_CURRENCY && SK.START_CURRENCY.farmPlots) || 2, START_EQUIPMENT: SK.START_EQUIPMENT,
    PREMIUM_LOGIN_REWARD: PR.PREMIUM_LOGIN_REWARD, TRAINING_GEAR_ITEMS: TR.TRAINING_GEAR_ITEMS, TRAINING_RULES: TR.TRAINING_RULES,
    STAMINA_REFILL: ST.STAMINA_REFILL, refillPrice: ST.refillPrice,
    GEAR_LADDERS: GT.GEAR_LADDERS, MATERIAL_TIERS: GT.MATERIAL_TIERS, SHIELD_ITEMS: SC.SHIELD_ITEMS,
    tiersOf: HT.tiersOf,
    contractXpPerH: BS.contractXpPerH,
    VENDOR_TRASH: CC.VENDOR_TRASH, CODED_SOURCES: CC.CODED_SOURCES, AWAITING_ROSTER: CC.AWAITING_ROSTER, UNREACHABLE: CC.UNREACHABLE, UNREACHABLE_CEILING: CC.UNREACHABLE_CEILING,
    itemUses: CC.itemUses, reachableSources: CC.reachableSources, recipeInputs: CC.recipeInputs,
    pacedActionMs: PA.pacedActionMs, pacedXp: PA.pacedXp, charXpForLevel: XP.charXpForLevel,
    /* a trade's Levels are the job slice's one table (src/core/trades.js tradeXpTable: XP to reach each Level); any other skill is the hero's */
    skillXpForLevel: (skill, L) => (Object.prototype.hasOwnProperty.call(TD.TRADES, skill) ? tradeXpTo[Math.max(1, Math.min(tradeXpTo.length, Math.floor(L))) - 1] : XP.skillXpForLevel(skill, L)),
    vendorPriceOf: (id) => CAT.vendorPriceOf(ITEMS, id),
  };
  /* What the store charges for one unit of `id` bought in a hunt: a store basic's partner at the basic's price scaled to the partner's effect
     (the store row gives BASIC_EFFECT_SHARE of the crafted partner, src/data/supply-basics.js), a listed Shop row's gold, else 0. */
  const shopGold = new Map();
  for (const o of D.SHOP_OFFERS) {
    if (!D.SHOP_LISTED.has(o.id)) continue;
    const gold = (o.cost || []).find((c) => c.kind === 'currency' && c.id === 'gold');
    for (const g of o.grant || []) if (g.kind === 'item' && gold) shopGold.set(g.id, gold.amount / (g.amount || 1));
  }
  D.shopGold = shopGold;
  D.storeBasic = (id) => partnerOf.get(id) || null;
  D.storePrice = (id) => {
    const b = partnerOf.get(id), it = ITEMS[id];
    if (b && it) {
      if (b.kind === 'heal') return b.price * (Number(it.heals) || 0) / (b.heals || 1);
      if (b.kind === 'mana') return b.price * (Number(it.mana) || 0) / (b.mana || 1);
      return b.price;
    }
    return shopGold.get(id) || 0;
  };
  D.basics = basics;
  D.uses = D.itemUses();
  return D;
}
