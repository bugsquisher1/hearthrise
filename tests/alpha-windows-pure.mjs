#!/usr/bin/env node
// mutant-rule-functions: pure planRules itemTruthRules panelLeftovers
// mutant-runner-functions: main pureMutant
// ════════════════════════════════════════════════════════════════════════
// tests/alpha-windows-pure.mjs — THE ALPHA WINDOWS' CROSS-WINDOW PURE RULES (NO BROWSER).
//
//   node tests/alpha-windows-pure.mjs                  the rules
//   node tests/alpha-windows-pure.mjs --mutate         every planted defect must turn a rule RED
//   node tests/alpha-windows-pure.mjs --pure           its pure rules only (no browser)
//   node tests/alpha-windows-pure.mjs --mutate --only=<prefix>   just the mutants whose name starts so
//   node tests/alpha-windows-pure.mjs --mutate --shard=K/N   the Kth of N shards, balanced by measured seconds (CI splits them)
//   node tests/alpha-windows-pure.mjs --shard-plan   no browser: smoke.yml's shards cover every mutant once, each in budget
//
// mutant-anchors: src/styles/hunt.css src/shell/windows/characters.js src/shell/windows/chat-combat.js src/shell/windows/character/sheet-ask.js src/shell/windows/inventory/actions.js src/shell/windows/inventory/bury.js src/shell/bag-model.js src/session/edge-intents.js src/shell/hunt-list.js src/shell/launcher-coach.js src/shell/upgrade-plan.js src/core/upgrade-pick.js src/shell/widgets/upgrade-line.js src/shell/hunt-ground-facts.js src/shell/hunt-go.js src/shell/windows/hunt-iron-prep.js src/shell/windows/hunt-detail.js src/shell/windows/hunts-iron.js src/shell/windows/hunt-facts.js src/shell/alerts.js src/shell/carry-in.js src/shell/action-facts.js src/shell/social-watch.js src/shell/windows/inventory/index.js src/shell/windows/inventory/state.js src/shell/widgets/vitals-hub.js src/shell/windows/item-tip.js src/session/talent-sections.js src/shell/talent-news.js src/session/party-sections.js src/shell/command-model.js src/session/roster-read.js src/shell/windows/friends.js src/shell/windows/clan.js src/shell/intent-words.js src/shell/training-words.js src/shell/windows/party-iron.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tickerMutant, pureMutant)
//
// One of the alpha windows' guards, split from tests/alpha-windows.mjs (2026-11-19, arch audit item 7): tests/_alpha-windows.mjs
// is the harness they share (play.html with supabase-js and the REST paths stubbed, the character's envelope
// tests/fixtures/alpha-envelope.json) and says which guard holds which window's rules.
//
// The client modules more than one window reads, judged on a planted copy of src with no browser: the intent bodies and
// the shop's receipt, the bag model's sales and cooks, Equip upgrades' plan, the work rows (AW-0 .. AW-22 PURE), the
// playtest plans (planRules: Before you go, Dispatch loot, carry in, Sell spare gear, the doll's weapon list), what an
// item says it is (AW-60) and the panel's leftovers (AW-61 .. AW-63).
//
//   AW-0  PURE: every SKILLS_DEF skill has a guide row; edgeBody refuses a price
//         field and an unknown verb; a bulk-sale plan never names a locked stack
//   AW-70 SELL SPARE GEAR sells what the hero has outgrown in ONE sale, its total first; never what it wears or wants, a higher tier, a Rare, the kit, a locked or planned stack
//   AW-80 .. AW-85 THE FAST-FORWARD PLAYTEST (2026-12-06): carry parts kept, ammo loads, packed food on the bar, the HUD's food, the card's
//         item Level, Temper and imbue, the Talents reset quote and the auto-spend line (playtestRules)
//   AW-64 HUNT PREP AND BEFORE YOU GO PRINT ONE READER of what the hero can use NOW (the hunt bag in
//         a hunt), every tier of food, drink, ammo and runes, ammo in the engine's order (Andy #74)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Alpha windows cross-window pure rules (no browser)"):
//  THE ALPHA WINDOWS' CROSS-WINDOW PURE RULES (split out 2026-11-19, see in-page-10): no browser, so in this job.
//  Plain, then every mutant, each judged on a planted copy of src (148 mutants, 2.5 min measured on Tyler's PC).
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, writeFileSync, rmSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './_client-harness.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { levelBlock } from './_server-level.mjs';
import { FIXTURE, plain, mutate, shardPlan, tickerMutant } from './_alpha-windows.mjs';
import { TEMPER_STEPS } from '../src/data/temper.js';
import { manyName } from '../src/data/plurals.js';
import { vendorPriceOf } from '../supabase/functions/hr-accrue/catalogue.js';

async function pure() {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  const { SKILLS_DEF } = await imp('src/data/skills.js');
  const { SKILL_GUIDE } = await imp('src/data/skill-guide.js');
  for (const id of Object.keys(SKILLS_DEF)) if (!SKILL_GUIDE[id]) fails.push('AW-0 the skill ' + id + ' has no row in src/data/skill-guide.js');
  /* AW-0c A PHONE'S CORNER COUNT FITS ITS POCKET (UI audit 2026-11-18: "10" and "1,493" side by side read as "101,493"): over 999 it reads 1.4k, 12k,
     rounded down; the desktop's 44 px pocket keeps the whole count to ten thousand */
  const { cornerCount, patchCount } = await imp('src/shell/windows/inventory/pockets.js');
  const corner = [999, 1000, 1493, 12000, 999999, 1250000].map(cornerCount).join('|');
  if (corner !== '999|1k|1.4k|12k|999k|1.2kk') fails.push('AW-0c the corner counts read ' + corner);
  const pocketOn = (phone) => { const el = { textContent: '', classList: { toggle() {}, contains: () => false } };
    const li = { querySelector: () => el, classList: { contains: () => false }, getAttribute: () => 'logs', ownerDocument: { defaultView: { matchMedia: () => ({ matches: phone }) } } };
    patchCount(li, 1493, false); return el.textContent; };
  if (pocketOn(true) !== '1.4k' || pocketOn(false) !== '1,493') fails.push('AW-0c 1,493 in a pocket reads ' + JSON.stringify({ phone: pocketOn(true), desktop: pocketOn(false) }));
  const { edgeBody, withReceipt } = await imp('src/session/edge-intents.js');
  /* What the shop paid is the server's receipt, never the purse's difference (blind playtest 2026-10-31: "Sell for 10,000", "The shop paid 10,012"). */
  const askIt = (ans) => withReceipt(async (send) => { const a = await send(); return a.ok ? { ok: true } : { ok: false, error: 'no' }; }, async () => ans);
  const sold10k = await askIt({ ok: true, body: { ok: true, receipt: { gold: 10000 } } });
  const replayed = await askIt({ ok: true, body: { ok: true, receipt: null } });
  const refused = await askIt({ ok: false, body: { ok: false, receipt: { gold: 5 } } });
  if (sold10k.paid !== 10000 || 'paid' in replayed || 'paid' in refused) fails.push('AW-0 the receipt reads ' + JSON.stringify([sold10k, replayed, refused]));
  fails.push(...priceProbe(edgeBody));
  if (edgeBody(0, 'grant_gold', { qty: 1 }, 'x')) fails.push('AW-0 edgeBody built an unknown verb');
  if (!edgeBody(0, 'vendor_sell_many', { lines: [{ item: 'rat_tail', qty: 3 }] }, 'x')) fails.push('AW-0 edgeBody refused a well-formed sale');
  /* AW-19: a town activity the server holds gets the Stop line (every kind: party-ui PI-TOWN): a training session. Since the bench cut
     (09-crafting 4.17) a gathering pointer is no town work, and since the fuel runs left with the old Inner Flame skill (lane/cloud-retire-
     flame-skill, 2026-12-05) a fuel pointer is none either: neither gets a line. */
  const { buryLine } = await imp('src/shell/windows/inventory/bury.js');
  if (buryLine({ read: (k) => (k === 'state' ? { active_kind: 'training', active_id: 'yard' } : null) }) !== 'Training')
    fails.push('AW-19 a training session gets no Stop line, so it would run unseen');
  if (buryLine({ read: (k) => (k === 'state' ? { active_kind: 'gather', active_id: 'copper_rock' } : null) }) !== '') fails.push('AW-19 a gathering pointer reads as town work after the bench cut');
  if (/[Ff]uel/.test(buryLine({ read: (k) => (k === 'state' ? { active_kind: 'artisan', active_id: 'fuel_bones' } : k === 'inventory' ? { bones: 12 } : null) }))) fails.push('AW-19 a retired fuel pointer still reads as fueling');
  if (edgeBody(0, 'set_activity', { activity: { kind: 'combat', id: 'rat' } }, 'x')) fails.push('AW-0 edgeBody let the client declare a fight through set_activity');
  /* BONES FEED THE GREAT HEARTH (ruling 2026-10-14; Brannoc 10-22: the tooltip said "Sell it at the shop" and Sell all
     loot sold them): the company flame's Remains (src/data/inner-flame.js REMAINS) are kept out of Sell All loot, and the tooltip says
     their use; a named fuel is Rare, never bulk-sold loot. The family fuels (Lamp Jelly...) fed only the fuel runs that left with the old
     Inner Flame skill (lane/cloud-retire-flame-skill, 2026-12-05): Junk now, and sold. */
  const { lootToSell } = await imp('src/shell/bag-model.js');
  const { usesOf } = await imp('src/shell/item-lore.js');
  const sold = lootToSell([{ id: 'bones', qty: 15 }, { id: 'rat_tail', qty: 4 }, { id: 'razor_claw', qty: 1 }, { id: 'lamp_jelly', qty: 3 }, { id: 'den_knot', qty: 1 }]);
  if (sold.join(',') !== 'rat_tail,lamp_jelly') fails.push('AW-0 Sell All loot would sell ' + sold.join(', ') + ' (want Rat Tail and Lamp Jelly: the Remains and the named fuel are kept for the Great Hearth)');
  /* board 2026-10-25 #22: Sell all loot sold Silk Thread, the first Crafting recipes' thread. Tyler 2026-11-08: a bulk sale never
     sweeps a Material, whatever the hero's level: Big Bones (Remains for the company flame) stay too, and only the Junk is sold */
  const crafter = lootToSell([{ id: 'silk_thread', qty: 6 }, { id: 'big_bones', qty: 3 }, { id: 'rat_tail', qty: 2 }]);
  if (crafter.join(',') !== 'rat_tail') fails.push('AW-0 Sell All junk sells ' + crafter.join(', ') + ' (want rat_tail only: Silk Thread and Big Bones are Materials)');
  /* WHAT THE PRICE LEAVES OUT (blind playtest 2026-10-31: "Sell all loot · 423 gp" over a list worth 1,215; "×2,004 · 1 gp
     each · Sell · 1,000 gp"): the loot the button keeps is named with its worth, and a stack past one sale's limit is marked. */
  {
    const { lootKept, lootSale, sellQty } = await imp('src/shell/bag-model.js');
    const bag = [{ id: 'bones', qty: 10 }, { id: 'rat_tail', qty: 2004 }, { id: 'den_knot', qty: 1 }, { id: 'big_bones', qty: 1 }];
    const shop = { bids: new Map([['bones', 1], ['rat_tail', 1], ['big_bones', 9]]) };
    const kept = lootKept(bag, { locked: new Set() }, shop, null);
    if (kept.ids.join() !== 'bones,big_bones' || kept.worth !== 19) fails.push('AW-0 Sell All loot says it keeps ' + JSON.stringify(kept));
    const sale = lootSale(bag, { locked: new Set() }, shop, null);
    if (sale.total !== 1000 || sale.capped !== true || sellQty(2004) !== 1000) fails.push('AW-0 the sale of ×2,004 at 1 gp reads ' + JSON.stringify(sale));
    if (lootKept(bag, { locked: new Set(['bones']) }, shop, null).worth !== 9) fails.push('AW-0 a locked stack is counted among what Sell All loot keeps');
  }
  const bones = usesOf('bones');
  if (!bones.some((l) => /^Great Hearth: burn for luck/.test(l)) || bones.some((l) => /sell|Inner Flame/i.test(l))) fails.push('AW-0 the bones tooltip reads ' + JSON.stringify(bones));
  const knot = usesOf('den_knot');
  /* (lane/cloud-company-flame) a named fuel bursts the company flame and trains no skill (1155) */
  if (!knot.some((l) => /^Great Hearth: luck burst, fire burns deep amber for Havora/.test(l)) || knot.some((l) => /XP|requires/.test(l))) fails.push('AW-0 the Den Knot tooltip reads ' + JSON.stringify(knot));
  /* AW-20: what cooks is read off the job rows (no id list; 09-crafting 4.17: a job cooks it, no bench): the bag's Cook is a link to the
     job's row in the Work window, and the raw food's tooltip names the job's trade and Level. */
  const { cookOf } = await imp('src/shell/bag-model.js');
  const { cookTarget } = await imp('src/shell/windows/inventory/bury.js');
  const cooks = ['shrimp', 'trout', 'raw_wolf_meat', 'raw_bear_meat', 'turnip', 'cooked_shrimp', 'bones'].map((id) => (cookOf(id) ? cookOf(id).id : null));
  if (cooks.join() !== 'meal_b0,meal_b1,roast_b0,roast_b1,,,') fails.push('AW-20 cookOf reads ' + cooks.join());
  const toJob = cookTarget('shrimp');
  if (!toJob || toJob.win !== 'skills-trade' || toJob.find !== 'meal_b0' || cookTarget('bones') !== null) fails.push('AW-20 the bag\'s Cook goes to ' + JSON.stringify([toJob, cookTarget('bones')]));
  /* RAW MEAT COOKS (lane/hunt-drops-2, 2026-12-20: Junk until then): Sell all junk keeps it, its card says what it becomes, and the bag offers the job */
  const meat = ['raw_wolf_meat', 'raw_bear_meat'];
  if (lootToSell(meat.map((id) => ({ id, qty: 4 }))).join() !== '') fails.push('AW-20 Sell All junk sells the raw meat: ' + lootToSell(meat.map((id) => ({ id, qty: 4 }))).join());
  for (const id of meat) if (!cookOf(id) || !cookTarget(id) || !usesOf(id).some((l) => /^Used in Cooking: /.test(l))) fails.push('AW-20 ' + id + ' names no cook: ' + JSON.stringify(usesOf(id)));
  if (!usesOf('shrimp').includes('Cookable (requires Cooking 1)') || !usesOf('trout').includes('Cookable (requires Cooking 11)')) fails.push('AW-20 the raw fish tooltips read ' + JSON.stringify([usesOf('shrimp'), usesOf('trout')]));
  /* (the Hearth's fuel run words, its Burn all and its level gate, left with the fuel runs and the old Inner Flame skill, 2026-12-05) */
  /* AW-21 PURE: "Equip upgrades" by the core's numbers for the CURRENT style (src/shell/upgrade-plan.js). */
  const { upgradePlan, upgradeWords } = await imp('src/shell/upgrade-plan.js');
  const lv1 = { defense: { level: 1 }, melee: { level: 1 }, ranged: { level: 1 }, magic: { level: 1 } };
  const plan = (equipment, bag, skills = lv1, level = 5) => upgradePlan({ equipment, bag: bag.map(([id, qty]) => ({ id, qty: qty || 1 })), skills, level });
  const ops = (p) => JSON.stringify(Object.fromEntries(Object.entries(p.ops).sort(([a], [b]) => (a < b ? -1 : 1))));
  /* A melee hero wears the outfitter's belt (heavy: -1 Magic Accuracy, the gear formula's, src/data/gear-stats.generated.js); a wand hero
     does not (its accuracy would drop). */
  const sword = plan({ weapon: 'bronze_sword' }, [['leather_gloves'], ['bronze_belt']]);
  if (ops(sword) !== '{"belt":"bronze_belt","gloves":"leather_gloves"}') fails.push('AW-21 a sword hero would put on ' + ops(sword));
  const wand = plan({ weapon: 'practice_wand' }, [['leather_gloves'], ['bronze_belt']]);
  if (ops(wand) !== '{"gloves":"leather_gloves"}') fails.push('AW-21 a wand hero would put on ' + ops(wand) + ' (the heavy belt costs Magic Accuracy)');
  /* Two copper rings fill both ring slots; the one-line preview names the change. */
  const rings = plan({ weapon: 'bronze_sword' }, [['copper_ring', 2]]);
  if (ops(rings) !== '{"ring1":"copper_ring","ring2":"copper_ring"}' || upgradeWords(rings) !== 'Upgrade: Copper Ring ×2 (+1 Melee Accuracy each)') fails.push('AW-21 two rings: ' + ops(rings) + ' / ' + upgradeWords(rings));
  /* A worn piece is never traded away: the plate Bronze Belt (more Defense) never replaces a worn Leather Belt (its critical chance). */
  const worn = plan({ weapon: 'bronze_sword', belt: 'leather_belt' }, [['bronze_belt']]);
  if ('belt' in worn.ops) fails.push('AW-21 Equip upgrades traded away a worn belt: ' + ops(worn));
  /* Gear is worn by the hero's LEVEL (Tyler 2026-10-24): at the Iron Helm's Level (10 since 12-targets 8.3) with every skill at 1 it goes on,
     a Level under it does not, and a Level the server has not sent reads as "cannot wear yet". */
  const IRON_LV = (await imp('src/data/items.js')).ITEMS.iron_helm.reqLv;
  const byLevel = plan({ weapon: 'bronze_sword' }, [['iron_helm']], lv1, IRON_LV);
  if (ops(byLevel) !== '{"helmet":"iron_helm"}') fails.push('AW-21 a Level-' + IRON_LV + ' hero with Defense 1 would put on ' + ops(byLevel) + ', not the Iron Helm');
  const under = plan({ weapon: 'bronze_sword' }, [['iron_helm']], { ...lv1, defense: { level: 99 } }, IRON_LV - 1);
  if (Object.keys(under.ops).length) fails.push('AW-21 a Level-' + (IRON_LV - 1) + ' hero (Defense 99) would put on ' + ops(under));
  const blind = plan({ weapon: 'bronze_sword' }, [['iron_helm']], null, null);
  if (Object.keys(blind.ops).length) fails.push('AW-21 with no server Level Equip upgrades would put on ' + ops(blind));
  /* AW-22: town work (09-crafting 4.17: a job; the Great Hearth's fuel runs left with the old Inner Flame skill, lane/cloud-retire-flame-skill
     2026-12-05). The client may declare only a stop (idle); never a fuel run, a gathering node, a bench recipe, a fight or a THEN. */
  if (!edgeBody(0, 'set_activity', { activity: { kind: 'idle' } }, 'x')) fails.push('AW-22 edgeBody refused a stop');
  for (const a of [{ kind: 'gather', id: 'copper_rock', count: 20 }, { kind: 'artisan', id: 'smelt_bronze' }, { kind: 'artisan', id: 'fuel_bones', count: 2, next: 'wait' },
    { kind: 'artisan', id: 'fuel_bones', count: 0 }, { kind: 'artisan', id: 'fuel_bones', count: 1 }, { kind: 'artisan', id: 'fuel_bones' }]) {
    if (edgeBody(0, 'set_activity', { activity: a }, 'x')) fails.push('AW-22 edgeBody let through ' + JSON.stringify(a));
  }
  /* each window family runs its own pure rules (tests/_alpha-windows.mjs) */
  return fails.concat(await planRules(ROOT), await itemTruthRules(ROOT), await playtestRules(ROOT));
}

/* AW-21 PLANS (pure): the two playtest 2026-10-29 rules, over the src at `base`. Their own function so `--mutate` judges
   their mutants (names starting 'plans:') on a temp copy of src: a mutant run skips pure() and the page never
   reaches either rule (run 40830396041: both escaped). */
async function planRules(base) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const UP = await imp('src/shell/upgrade-plan.js');
  const lv1 = { defense: { level: 1 }, melee: { level: 1 }, ranged: { level: 1 }, magic: { level: 1 } };
  /* AW-27 Before you go, a rune spell's line (starter bars, lane/a-starter-bars), over the hunt-go.js at `base`. */
  const { beforeLines, noShotWords } = await imp('src/shell/hunt-go.js');
  /* THE DEATH LINE SAYS THE BLESSED SHARE (designer re-read 2026-11-11: "lose 6%" with 3 of 3 Blessings on): the server's held cut against the 6% */
  {
    const HL = await imp('src/shell/hunt-list.js');
    const glade = HL.huntRows().find((r) => r.band[0] > 6);
    const die = (pm) => (HL.rangeWords(glade, 1, pm) || '').replace(/^[^]*\n(?=Death)/, '');
    const said = [die(0), die(250), die(750)];
    if (said.join(' | ') !== 'Death: −6% Level XP | Death: −4.5% Level XP (with Blessings) | Death: −1.5% Level XP (with Blessings)') fails.push('AW-25 the death line with Blessings reads ' + JSON.stringify(said));
    /* QA pass 2: with the hero's server Level XP the line is the engine's own loss (levelDeathLoss), cut as hr_blessing_take cuts it */
    const AR = await imp('src/core/action-rules.js');
    const { charXpForLevel } = await imp('src/core/xp.js');
    for (const lvl of [1, 3, 5]) {
      const xp = charXpForLevel(lvl) + 37, loss = AR.levelDeathLoss(xp);
      const full = (HL.rangeWords(glade, lvl, 0, 'bold', xp) || '').split('\n').pop();
      const half = (HL.rangeWords(glade, lvl, 500, 'bold', xp) || '').split('\n').pop();
      const n = (s) => Number((s.match(/−([\d,]+) Level XP/) || [, 'NaN'])[1].replace(/,/g, ''));
      if (n(full) !== loss || n(half) !== loss - Math.floor(loss / 2) || !/with Blessings/.test(half) || !/^Death: about −/.test(full)) fails.push('AW-25b the death preview is not the engine loss at Level ' + lvl + ': ' + JSON.stringify([full, half, loss]));
    }
  }
  /* A PLAN THAT HAS RUN IS NOT "NOTHING SET" (designer re-read 2026-11-11: "Nothing is set to Deposit or Sell yet." right under "Sold 17 for 5,407 gp."). */
  const { dispatchBlock } = await imp('src/shell/loot-dispatch.js');
  const bagCs = (inventory, loot) => ({ read: (k) => ({ inventory, bag_rules: { locked: [], loot } })[k] });
  const ran = dispatchBlock(bagCs({ bones: 3 }, { rat_tail: 'sell', wolf_pelt: 'deposit' })), none = dispatchBlock(bagCs({ bones: 3 }, {})), ready = dispatchBlock(bagCs({ rat_tail: 3 }, { rat_tail: 'sell' }));
  if (!/^Nothing left to move/.test(ran) || !/^No loot rules set/.test(none) || ready !== '') fails.push('AW-32 the Dispatch loot why reads ' + JSON.stringify([ran, none, ready]));
  /* AW-32 THE TRAINING YARD IS IN TOWN (Tyler 2026-12-24, 2730-training-in-town.sql): a hero that trains uses every town control. On a hunt each says the hunt's
     words. Another job, climb or Catacombs run waits, and says the training (post-140 audit C7). */
  {
    const { wearBlock, huntSwapWords } = await imp('src/shell/gear-gate.js');
    /* a club hero's refusal names its own weapon (blind newcomer audit v0.3.10: "Only another hammer while hunting"); a sword's stays (CONTROL) */
    const clubWhy = huntSwapWords({ error: 'hunt_weapon_type', wears: 'hammer' }), swordWhy = huntSwapWords({ error: 'hunt_weapon_type', wears: 'sword' });
    if (clubWhy !== 'Only another club or hammer can be equipped during a hunt.' || swordWhy !== 'Only another sword can be equipped during a hunt.') fails.push('AW-32 the hunt\'s weapon rule reads ' + JSON.stringify([clubWhy, swordWhy]));
    const { useBlock } = await imp('src/shell/windows/tower-chest.js');
    const at = (huntId) => ({ read: (k) => ({ hunt: { session_id: 's-1', hunt_id: huntId, ended: false, session: {}, hero: {}, pose: { units: [] } },
      state: { active_kind: 'combat' }, inventory: { bones: 3 }, bag_rules: { locked: [], loot: { bones: 'sell' } } })[k] });
    /* (the fuel run's own block, the sixth, left with the fuel runs, 2026-12-05) */
    const spent = [false, true].map((o) => useBlock({ read: () => null }, { chest: {} }, { heldAll: 0 }, o)).join('|');
    if (spent !== 'Key not owned|Last key used') fails.push('AW-PURE the chest with no key left says ' + spent);
    /* keys on the other heroes are said (playtest loop 14: "Last key used" with 3 held), and never this hero's own other keys */
    const others = (own) => useBlock({ read: () => null }, { chest: { families: [{ family: 'tower', held: 3 }], keys: [{ heldAll: own }] } }, { heldAll: 0, family: 'tower' }, true);
    if (others(0) !== 'Key not owned. Keys on other heroes: 3.' || others(1) !== 'Last key used') fails.push('AW-PURE the other heroes\' keys read ' + others(0) + ' | ' + others(1));
    const said = (cs) => [wearBlock(cs, 'iron_sword'), dispatchBlock(cs), useBlock(cs, { chest: {} }, { heldAll: 1, ready: true })];
    const yard = said(at('training_yard_melee')), hunt = said(at('wickstead'));
    if (yard.join('') !== ''
      /* IN A HUNT (Tyler 2026-12-06, 1175-hunt-equip.sql) gear is not off whole: each press says the hunt's own rule; a bare-handed hero
         takes up a weapon in town (its type would change) */
      || JSON.stringify(hunt) !== JSON.stringify(['Unarmed heroes can equip a weapon only in town.', 'Loot rules can be applied only in town',
        'Not available while hunting']))
      fails.push('AW-32 the town controls\' why at the yard and on a hunt read ' + JSON.stringify({ yard, hunt }));
    /* Storage's note, its press's answer and the bag's Deposit (storage-model.js storeOffWhy) */
    const { storeOffWhy } = await imp('src/shell/storage-model.js');
    const store = [storeOffWhy(at('training_yard_melee')), storeOffWhy(at('wickstead'))];
    if (JSON.stringify(store) !== JSON.stringify(['', 'Storage can only be used in town.'])) fails.push('AW-32 Storage\'s why at the yard and on a hunt reads ' + JSON.stringify(store));
  }
  /* AW-106 A HERO AT THE TRAINING YARD TRAINS, AND IS SAID NOWHERE TO HUNT (Tyler 2026-12-24, "separate hunting and training": the Heroes window
     counted one under Hunting, the Party window and today's friend and clan lists read "Hunting"). The same heroes in a hunt are the CONTROL. */
  {
    const [PS, CM, FR, CL, IW, TW, PP, RR, PI, IT] = await Promise.all(['src/session/party-sections.js', 'src/shell/command-model.js', 'src/shell/windows/friends.js', 'src/shell/windows/clan.js',
      'src/shell/intent-words.js', 'src/shell/training-words.js', 'src/shell/widgets/party-panel.js', 'src/session/roster-read.js', 'src/shell/windows/party-iron.js', 'src/shell/widgets/iron-top.js'].map(imp));
    const PARTY_ID = '11111111-1111-4111-8111-111111111111', YARD = 'training_yard_melee', CELLAR = 'mill_cellar';
    const seat = (n) => ({ seat: n, name: ['Ann', 'Bo'][n], weapon: 'sword', role: 'melee_dps', level: 12, hunting: false, hp: 9, hp_max: 9 });
    const heroAt = (slot, ground, party) => { const e = { hunt: ground && { session_id: 's-' + slot, hunt_id: ground, ended: false, session: {}, hero: {}, pose: { units: [] } }, state: { active_kind: ground ? 'combat' : 'idle', active_id: ground },
      party: party ? { id: PARTY_ID, leader_seat: 0, self_seat: slot, max: 4, members: [seat(0), seat(1)] } : null };
      return { slot, status: 'ready', record: { residue: {} }, read: (k) => e[k] }; };
    const kinds = [YARD, 'training_house_defense', CELLAR, null].map((g) => { const d = PS.assignmentOf(heroAt(0, g)); return d.kind + ':' + IT.shortDoing(d); }).join();
    if (kinds !== 'training:Training,training:Training,hunting:Hunting,idle:Idle') fails.push('AW-106 the heroes are at ' + kinds);
    const sum = CM.summaryOf(heroAt(0, YARD));
    if (sum.readyLine !== '' || sum.bagValue !== null) fails.push('AW-106 a hero at the yard is said ready: ' + JSON.stringify([sum.readyLine, sum.bagValue]));
    if (RR.heroOf({ ok: true, state: { active_kind: 'combat', active_id: YARD } }).doing !== 'Training Melee at the Training Yard') fails.push('AW-106 the hero list says ' + RR.heroOf({ ok: true, state: { active_kind: 'combat', active_id: YARD } }).doing);
    const doing = (hunt) => ({ kind: 'hunting', hunt });
    const lists = [YARD, CELLAR].map((g) => [FR.doingWords({ online: true, doing: doing(g) }), FR.doingWords({ online: false, doing: doing(g) }), CL.memberLine({ level: 5, role: 'member', online: false, doing: doing(g) })].join(' | '));
    if (!/^Online, training Melee at the Training Yard \| Training Melee at the Training Yard \| .*Training Melee at the Training Yard$/.test(lists[0]) || !/^Online, hunting in .* \| Hunting in .* \| .*Hunting in/.test(lists[1])) fails.push('AW-106 the friend and clan lists read ' + JSON.stringify(lists));
    const why = [YARD, CELLAR].map((g) => IW.seatsWhy({ error: 'not_ready', seats: [{ name: 'Bo', error: 'hunt_open', hunt: g }] }));
    if (why[0] !== 'Bo is still training' || !/^Bo is still hunting in /.test(why[1])) fails.push('AW-106 who holds a start back reads ' + JSON.stringify(why));
    /* an own seat, on screen or not, and a hero in no party; the seat at the yard is "in town" to the server */
    const crew = [heroAt(0, null, true), heroAt(1, YARD, true)], account = { characters: () => crew };
    const camp = (all) => PI.campOf({ account: { characters: () => all } }, all[0]).seats.map((x) => x.state.words).join();
    const seats = [[...TW.trainingSeats(account, crew[0], 0)], [...TW.trainingSeats(null, heroAt(0, YARD), 0)], [...TW.trainingSeats(null, heroAt(0, CELLAR), 0)]].map(String).join('|');
    if (seats !== '1|0|' || PP.stateWords({ training: true, hunting: false }) !== 'Training') fails.push('AW-106 the seats at the yard are ' + seats);
    const camps = [camp(crew), camp([heroAt(0, YARD)]), camp([heroAt(0, CELLAR)])].join('|');
    if (!/^[^,]*Havora,Training\|Training\|Hunting$/.test(camps)) fails.push('AW-106 the Party window reads ' + camps);
    /* a press a session holds shut names what the hero does */
    const held = [YARD, CELLAR].map((g) => TW.busyWords(heroAt(1, g), 'Bo is hunting')).join();
    if (held !== 'Not available while training,Bo is hunting') fails.push('AW-106 a held press reads ' + held);
  }
  /* AW-104 THE DOLL'S WEAPON LIST, BY THE HERO'S OWN STYLE (post-140 audit C6: to an Iron Sword hero an Oak Wand read +2, above a worse sword, its
     magic numbers summed against the sword's melee ones): swords by their melee gain, then the other styles (a staff is magic too, with the wand) */
  {
    const { sortFits, compare } = await imp('src/shell/bag-model.js');
    const list = (worn, ids) => sortFits('weapon', ids.map((id) => ({ id, delta: compare(id, worn) })), worn).map((f) => f.id);
    const got = [list('iron_sword', ['oak_wand', 'bronze_sword', 'oak_staff', 'steel_sword']), list('oak_wand', ['iron_sword', 'apprentice_staff', 'willow_staff'])];
    if (JSON.stringify(got) !== JSON.stringify([['steel_sword', 'bronze_sword', 'oak_wand', 'oak_staff'], ['willow_staff', 'apprentice_staff', 'iron_sword']]))
      fails.push('AW-104 the doll\'s weapon lists read ' + JSON.stringify(got));
  }
  /* A SHARED COOLDOWN IS A WAIT, NOT A STOP (designer re-read 2026-11-11: "which fires first" read as "never fires", over 2,484 casts in a night). */
  const { sharedCooldownOf } = await imp('src/shell/action-facts.js');
  const wire = (id) => ({ action: { type: 'ability', id }, conditions: [], enabled: true });
  const waits = sharedCooldownOf([wire('power_strike'), wire('flame_strike')], 1);
  if (waits !== 'Shares a cooldown with Power Strike in slot 1.') fails.push('AW-27 a spell sharing a cooldown reads ' + JSON.stringify(waits));
  const STORE = FIXTURE.hunt_settings.store;
  const slot = (type, id, count) => ({ action: { type, id }, conditions: [], join: 'and', usable: true, count });
  const sess = (o) => { const e = Object.assign({ hunt_settings: { preset: 0, presets: [], slots: [], store: STORE }, state: { gold: 500 }, inventory: {},
    stamina: { ms: 28800000, at: '2026-10-22T00:00:00Z', max_ms: 28800000 }, equipment: { weapon: 'practice_sword' } }, o); return { read: (k) => e[k] }; };
  const say = (cs, o) => beforeLines(cs, o).map((l) => (l.short ? '!' : '') + l.text).join(' | ');
  /* AW-27s FOOD IN STORAGE (QA pass 7: a Cook job's meals land in Storage and a hunt packs only the bag, so Before you go said "no Cooked
     Shrimp left" while Storage held them): a food the bar names that only Storage holds says where it is and offers Withdraw (the line's
     `take`, the server's `bank` count); a stack in the bag needs none, and nothing anywhere still says none left. The town count is bag plus Storage (1195-bar-counts-storage.sql),
     of which this hero's SHARE (1197-party-storage-draw.sql, the 12-11 QA: four heroes each read all 292): the line says and takes the
     share the count holds, never all of Storage */
  {
    const bar = (n) => ({ preset: 0, presets: [], slots: [slot('consume', 'cooked_shrimp', n), slot('consume', 'salted_shrimp', null)], store: STORE });
    const food = (cs) => beforeLines(cs).find((l) => l.id === 'food') || {};
    const stored = food(sess({ hunt_settings: bar(40), inventory: {}, bank: { cooked_shrimp: 40 } }));
    const carried = food(sess({ hunt_settings: bar(52), inventory: { cooked_shrimp: 12 }, bank: { cooked_shrimp: 40 } }));
    const none = food(sess({ hunt_settings: bar(0), inventory: {}, bank: {} }));
    const share = food(sess({ hunt_settings: bar(85), inventory: { cooked_shrimp: 12 }, bank: { cooked_shrimp: 292 } }));
    if (!/^Food: 40 Cooked Shrimp in Storage, then Salted Shrimp \(\d+ gp\)$/.test(stored.text || '') || JSON.stringify(stored.take) !== '[{"item":"cooked_shrimp","qty":40}]'
        || !/^Food: 12 Cooked Shrimp \(40 in Storage\), then Salted Shrimp/.test(carried.text || '') || JSON.stringify(carried.take) !== '[{"item":"cooked_shrimp","qty":40}]'
        || !/^Food: Cooked Shrimp ×0, then Salted Shrimp/.test(none.text || '') || (none.take || []).length
        || !/^Food: 12 Cooked Shrimp \(73 in Storage\), then Salted Shrimp/.test(share.text || '') || JSON.stringify(share.take) !== '[{"item":"cooked_shrimp","qty":73}]') {
      fails.push('AW-27s the food line with Storage reads ' + JSON.stringify([stored, carried, none, share]));
    }
  }
  /* AW-27u A PURSE UNDER THE RESERVE IS SAID AT ENTER (QA pass 8: Enter went ahead with gold below the reserve without a word) */
  {
    const bar = { preset: 0, presets: [], slots: [slot('consume', 'salted_shrimp', null)], store: STORE, gold_floor: 300 };
    const g = (gp) => (beforeLines(sess({ hunt_settings: bar, state: { gold: gp } })).find((l) => l.id === 'gold') || {});
    const under = g(120), over = g(5000);
    if (!under.short || !/Below the Gold Reserve of 300 gp/.test(under.text || '') || over.short || /Gold Reserve/.test(over.text || '')) fails.push('AW-27u the gold line under the reserve reads ' + JSON.stringify([under, over]));
  }
  /* AW-27w FIRST-HOUR LABELS (QA pass 8): Tamsin's cards name her icon and key, never "Town →" (the header's Town press is another control);
     the plan press is a short label, not "Go here at the next Start" */
  {
    const { t } = await imp('src/render/player-text.js');
    const cards = ['tamsins_task', 'tamsins_task_party', 'count_done_town'].map((k) => t('coach.' + k, { label: 'Giant Rats', count: 25, gold: 100 }));
    if (cards.some((c) => /^Town/.test(c) || !/^Open Tamsin's Tally \(Q\) and /.test(c)) || t('hunts.plan_here') !== 'Set as Next Hunt' || !t('hunts.plan_saved', { ground: 'X' }).includes(t('away.carry_press'))) fails.push('AW-27w the first-hour labels read ' + JSON.stringify([...cards, t('hunts.plan_here')]));
  }
  /* AW-27x THE HUNT BAR'S RISK MARK KEEPS ITS GAP (QA pass 8 at 922x423: "The SewerRisk Careful"): every flex rule for .ht-mark gives it a margin */
  {
    const css = readFileSync(join(base, 'src/styles/hunt.css'), 'utf8');
    const flexMarks = css.split('\n').filter((l) => /\.ht-mark \{[^}]*flex: none/.test(l));
    if (!flexMarks.length || flexMarks.some((l) => !/margin-left: \.35em/.test(l))) fails.push('AW-27x a flex .ht-mark rule has no gap: ' + JSON.stringify(flexMarks));
  }
  /* AW-27v THE SHEET ASK GIVES UP AND OFFERS RETRY (QA pass 8: an ask that never settled left "Loading combat stats…" for good) */
  {
    const { askSheet, retrySheet } = await imp('src/shell/windows/character/sheet-ask.js');
    let fire = null, asks = 0;
    const timers = { setTimeout: (fn) => { fire = fn; return 1; }, clearTimeout: () => {} };
    const cs = { record: { version: 3 }, read: (k) => (k === 'character_sheet' ? { fresh: false } : null), edgeIntent: () => { asks++; return new Promise(() => {}); } };
    const sc = { opening: 'due' };
    askSheet(cs, sc, 10, timers);
    const stuck = sc.sheetAsking && !sc.sheetFailed;
    if (fire) fire();
    const gave = !sc.sheetAsking && sc.sheetFailed && sc.opening === 'done';
    retrySheet(sc); askSheet(cs, sc, 10, timers);
    if (!stuck || !gave || asks !== 2 || sc.sheetFailed) fails.push('AW-27v the sheet ask with no answer reads ' + JSON.stringify({ stuck, gave, asks, sc }));
  }
  /* AW-27t THE BAG TIP COMPARES MAX HEALTH (QA pass 8: only the doll passed level and the worn set, so a bag pocket's compare had no Max health or Max mana row) */
  {
    const { bagTipOpts } = await imp('src/shell/windows/inventory/actions.js');
    const eq = { weapon: 'practice_sword' };
    const o = bagTipOpts({ eq, cs: { read: (k) => (k === 'level' ? { level: 7 } : null) }, qty: new Map(), shop: null, rules: null }, 'practice_sword');
    if (o.equipment !== eq || !('level' in o)) fails.push('AW-27t the bag tip passes no level or worn set ' + JSON.stringify(o));
  }
  /* before a hero walks away: how long this stamina lasts, game closed or not (panel 2026-11-01: 5 h 46 idle with no word before leaving) */
  const lasts = say(sess({ stamina: { ms: 3 * 3600000 + 17 * 60000, max_ms: 43200000 } }));
  if (!lasts.includes('Stamina: 3h 17m')) fails.push('AW-27 a long stamina reads ' + JSON.stringify(lasts));
  /* STORE FOOD UNDER THE LEVEL'S (12-targets 22.8; before, the measured floor of two grounds): a bar whose best store food heals less than the store food of the
     hero's Level is told it in red with the fix, on every ground from its band's first Level, the server's Level (none sent: nothing) */
  const fedAt = (hunt, store, level) => say(sess({ hunt_settings: { preset: 0, presets: [], slots: [slot('consume', 'cooked_lobster', 100), slot('consume', store, null)], store: STORE },
    inventory: { cooked_lobster: 100 }, ...(level ? { level: { xp: 1, level, into: 0, need: 1000 } } : {}) }), { hunt });
  const weakLine = (food, want) => '!' + food + ' in slot 2 is too weak here. Use ' + want + '.';
  const fedReads = [fedAt('muster_barrows', 'salted_shrimp', 55), fedAt('muster_barrows', 'salted_trout', 55), fedAt('the_slake', 'salted_shrimp', 50), fedAt('mosslight_glade', 'salted_shrimp', 16),
    fedAt('muster_barrows', 'salted_lobster', 55), fedAt('millrace_sewer', 'salted_shrimp', 8), fedAt('muster_barrows', 'salted_shrimp', null)];
  const fedWant = [weakLine('Salted Shrimp', 'Salted Lobster'), weakLine('Salted Trout', 'Salted Lobster'), weakLine('Salted Shrimp', 'Salted Lobster'), weakLine('Salted Shrimp', 'Salted Trout')];
  if (fedWant.some((w, i) => !fedReads[i].includes(w)) || fedReads.slice(4).some((x) => /too weak here/.test(x))) fails.push('AW-27 store food under the Level\'s reads ' + JSON.stringify(fedReads));
  /* AW-27 HUNT PREP'S CHECKLIST SAYS IT TOO (post-140 audit C5): the page where slot 4 is changed read "Oren: ready" under a ground's
     "Pick Salted Lobster". The checklist runs the one weak-food line against the hero's ground, with the server's Level and HP. */
  {
    const { readinessOf, readinessLine } = await imp('src/shell/readiness.js');
    const heroAt = (store, level, hp) => sess({ hunt_settings: { preset: 0, presets: [], slots: [slot('consume', 'cooked_lobster', 100), slot('consume', store, null)], store: STORE },
      inventory: { cooked_lobster: 100 }, state: { gold: 500, hp, max_hp: hp }, level: { xp: 1, level, into: 0, need: 1000 } });
    const card = (cs, hunt) => say(cs, { hunt }).split(' | ').find((l) => /heals/.test(l)) || '';
    const prepSays = (cs, hunt) => { const r = readinessOf(cs, hunt); return { line: readinessLine(r), food: (r.checks.find((c) => c.id === 'food_weak') || {}).text || '' }; };
    const barrows = heroAt('salted_shrimp', 55, 845), glade = heroAt('salted_shrimp', 16, 384);
    const got = { barrowsCard: card(barrows, 'muster_barrows'), barrowsPrep: prepSays(barrows, 'muster_barrows'), gladeCard: card(glade, 'mosslight_glade'),
      gladePrep: prepSays(glade, 'mosslight_glade'), lobsterPrep: prepSays(heroAt('salted_lobster', 55, 845), 'muster_barrows'),
      /* under the Barrows' band (Level 5) its floor says nothing, as its page does (the 139 audit's B2): the range line says what is wrong */
      underPrep: prepSays(heroAt('salted_shrimp', 5, 190), 'muster_barrows') };
    const want = 'Salted Shrimp in slot 2 heals only 72 of 845 HP. Use Salted Lobster.', gladeWant = 'Salted Shrimp in slot 2 heals only 72 of 384 HP. Use Salted Trout.';
    if (got.barrowsCard !== '!' + want || got.barrowsPrep.food !== want || !/: weak food$/.test(got.barrowsPrep.line)
      || got.gladeCard !== '!' + gladeWant || got.gladePrep.food !== gladeWant || !/: weak food$/.test(got.gladePrep.line) || got.lobsterPrep.food || /weak food/.test(got.lobsterPrep.line)
      || got.underPrep.food || /weak food/.test(got.underPrep.line))
      fails.push('AW-27 the weak store food on the card and in Hunt prep reads ' + JSON.stringify(got));
  }
  const holdReads = ['salted_shrimp', 'salted_trout', 'salted_swordfish'].map((x) => fedAt('krells_hold', x, 85));
  if (!holdReads[0].includes(weakLine('Salted Shrimp', 'Salted Swordfish')) || !holdReads[1].includes(weakLine('Salted Trout', 'Salted Swordfish')) || /too weak here/.test(holdReads[2]))
    fails.push('AW-27 Krell\'s Hold\'s page at 85 reads ' + JSON.stringify(holdReads));
  /* ...AT THE HERO'S LEVEL, WITH ITS NUMBERS, ON THE SLOT TOO, AND THE GROUND SAYS IT EXPECTS A HEALER (lane/d-audit-balance-2, the playthrough
     audit's F14: in range on Normal a hero died in 8 minutes and nothing said the food was too weak). The floor is the Level's food; the
     server's HP is in the sentence; the bar's store food slot says it while the hero hunts, in a party too; the Barrows' page asks melee and ranged heroes under 65 for a Healer. */
  {
    const { weakFoodOf, weakFoodWords, groundFloor } = await imp('src/shell/weak-food.js');
    const { settingsView } = await imp('src/session/hunt-sections.js');
    const { slotWhy } = await imp('src/shell/slot-waits.js');
    const { healerNote } = await imp('src/shell/hunt-list.js');
    /* the server's bar and store rows as the envelope projects them: what a food heals is the server's row, never a client copy */
    const bar = (id) => settingsView({ preset: 0, slots: [slot('consume', id, null)], store: STORE });
    const prepAt = (id, hunt, level, hp) => weakFoodWords('prep', weakFoodOf(bar(id), groundFloor(hunt, level)), hp);
    /* ONE RULE ON EVERY GROUND, IN THE BAND IT WAS MEASURED FOR (the 139 audit's B2: at Level 5 the Barrows and the Hold named a food and the
       Pyre, the Slake and the Ford did not). Under a ground's band no store food is the fix and every ground says the same: nothing; from
       the band's first Level the measured floor speaks */
    const atFive = ['hasks_ford', 'the_slake', 'muster_barrows', 'pyre_field', 'krells_hold'].map((g) => prepAt('salted_shrimp', g, 5, 190));
    const edge = [prepAt('salted_shrimp', 'muster_barrows', 54, 840), prepAt('salted_shrimp', 'muster_barrows', 55, 845)];
    if (atFive.some(Boolean) || edge[0] !== '' || edge[1] !== 'Salted Shrimp in slot 1 heals only 72 of 845 HP. Use Salted Lobster.')
      fails.push('AW-27 the food lines under and at a band read ' + JSON.stringify(atFive.concat(edge)));
    const prep = [prepAt('salted_shrimp', 'muster_barrows', 56, 850), prepAt('salted_trout', 'muster_barrows', 64, 990),
      prepAt('salted_lobster', 'muster_barrows', 65, 1011), prepAt('salted_shrimp', 'muster_barrows', 65, 1011), prepAt('salted_shrimp', 'the_slake', 50, 819),
      prepAt('salted_shrimp', 'krells_hold', 85, 1208), prepAt('salted_swordfish', 'krells_hold', 88, 1305)];
    if (prep[0] !== 'Salted Shrimp in slot 1 heals only 72 of 850 HP. Use Salted Lobster.'
      || prep[1] !== 'Salted Trout in slot 1 heals only 120 of 990 HP. Use Salted Lobster.' || prep[2] !== '' || prep[3] !== 'Salted Shrimp in slot 1 heals only 72 of 1,011 HP. Use Salted Lobster.'
      || prep[4] !== 'Salted Shrimp in slot 1 heals only 72 of 819 HP. Use Salted Lobster.' || prep[5] !== 'Salted Shrimp in slot 1 heals only 72 of 1,208 HP. Use Salted Swordfish.' || prep[6] !== '')
      fails.push('AW-27 the weak store food at the hero\'s Level reads ' + JSON.stringify(prep));
    /* ...naming every slot that holds it, and with no server store row for the food it says nothing (no client copy of a heal) */
    const two = settingsView({ preset: 0, slots: [slot('consume', 'salted_shrimp', null), slot('consume', 'cooked_lobster', 9), slot('consume', 'salted_shrimp', null)], store: STORE });
    const said = [weakFoodWords('prep', weakFoodOf(two, 'salted_trout'), 0), weakFoodWords('prep', weakFoodOf(two, 'salted_trout'), 990, 'Bryony'),
      weakFoodWords('prep', weakFoodOf(Object.assign({}, two, { store: [] }), 'salted_trout'), 990)];
    if (said[0] !== 'Salted Shrimp in slots 1 and 3 is too weak here. Use Salted Trout.' || said[1] !== 'Salted Shrimp in Bryony\'s slots 1 and 3 heals only 72 of 990 HP. Use Salted Trout.' || said[2] !== '')
      fails.push('AW-27 the weak food line\'s slots read ' + JSON.stringify(said));
    const facts = (o) => Object.assign({ set: bar('salted_shrimp'), bag: [], hero: { mana: 0 }, worn: null, skills: {}, pack: null, party: 1, alone: true, holding: false, test: null,
      ground: 'muster_barrows', level: 56, hpMax: 850 }, o);
    const on = (id, o) => slotWhy(slot('consume', id, null), facts(o));
    const why = [on('salted_shrimp'), on('salted_shrimp', { party: 4 }), on('salted_shrimp', { ground: 'the_slake' }), on('salted_lobster'), on('salted_shrimp', { ground: null }), on('cooked_shrimp')];
    if (why.slice(0, 3).some((x) => !x || x.code !== 'food_weak' || x.strike !== false || x.text !== 'Salted Shrimp heals only 72 of your 850 HP. Use Salted Lobster.')
      || why.slice(3).some((x) => x && x.code === 'food_weak')) fails.push('AW-27 the bar\'s weak food slot reads ' + JSON.stringify(why));
    const notes = [healerNote('muster_barrows', 56, 'melee', false), healerNote('muster_barrows', 56, 'ranged', false), healerNote('muster_barrows', 56, 'magic', false),
      healerNote('muster_barrows', 56, 'melee', true), healerNote('muster_barrows', 65, 'melee', false), healerNote('the_slake', 50, 'melee', false)];
    if (notes[0] !== 'Recommended: Healer (Barrow Knight hits too hard for food)' || notes[1] !== notes[0]
      || notes.slice(2).some(Boolean)) fails.push('AW-27 the ground that expects a healer reads ' + JSON.stringify(notes));
    /* no text anywhere tells a player to turn Challenge on or off (Tyler 2026-11-14) */
    if (/challenge/i.test(prep.concat(notes, [why[0] && why[0].text]).join(' '))) fails.push('AW-27 a food or healer line names Challenge');
  }
  /* A rune spell with none of its ticked runes and no store behind it (its slot set to "Leave the hunt": a slot that says nothing
     buys from the shop, Tyler 2026-11-08) loses that spell only (named, not a stop); no food is said. */
  const leaving = (id) => ({ action: { type: 'ability', id, onEmpty: 'leave' }, conditions: [], join: 'and', usable: true, count: 0 });
  const spell = say(sess({ hunt_settings: { preset: 0, presets: [], slots: [leaving('flame_strike')], store: STORE } }));
  /* (a rune spell spends any tier of its family, so the line names and counts the family: lane b-spell-content) */
  /* ...and says the fix: a style's default bar meets a new hero here first (designer 2026-10-29, lane/a-starter-bars) */
  if (spell !== 'Runes: no Fire runes carried. Flame Strike won\'t fire until Plain Fire Rune (1 gp) is set on the Action Bar | Food and drink: none | Stamina: 8h') fails.push('AW-27 a spell with no rune reads ' + JSON.stringify(spell));
  /* two spells of two families (the Mage's default Frost Lance and Arcane Barrier): both named, each family's store rune */
  const RUNES = STORE.concat([['plain_ice_rune', 'chalked_ice_rune'], ['plain_earth_rune', 'chalked_earth_rune']].map(([id, partner]) => ({ ...STORE.find((r) => r.id === 'plain_fire_rune'), id, partner })));
  const two = say(sess({ hunt_settings: { preset: 0, presets: [], slots: [leaving('frost_lance'), leaving('arcane_barrier')], store: RUNES } }));
  if (!/^Runes: no Ice runes carried, no Earth runes carried\. Frost Lance and Arcane Barrier won't fire until Plain Ice Rune \(1 gp\) or Plain Earth Rune \(1 gp\) is set on the Action Bar/.test(two))
    fails.push('AW-27 two struck spells read ' + JSON.stringify(two));
  /* AW-27 what casts, then what won't (first-hour play 2026-10-31: "no Fire runes of yours, then Plain Fire Rune from the store,
     then no Ice runes of yours, then no Earth runes of yours"); two spells of one family name its store rune once */
  const stored = (id, store) => ({ action: { type: 'ability', id, store }, conditions: [], join: 'and', usable: true, count: 0 });
  const mix = say(sess({ hunt_settings: { preset: 0, presets: [], slots: [stored('fireball', 'plain_fire_rune'), leaving('frost_lance')], store: RUNES } }));
  if (!mix.startsWith('Runes: Plain Fire Rune (1 gp per 2 casts). Frost Lance won\'t fire until Plain Ice Rune (1 gp) is set on the Action Bar')) fails.push('AW-27 a live spell beside a struck one reads ' + JSON.stringify(mix));
  /* the rune ladder: a named deeper rune is said at its own price; one above the level is no promise: the spell will not fire, and the fix is the family's Plain */
  const SCORED_ROW = { ...STORE.find((r) => r.id === 'plain_fire_rune'), id: 'plain_scored_fire_rune', partner: 'scored_fire_rune', price: 8 };
  const deep = say(sess({ hunt_settings: { preset: 0, presets: [], slots: [stored('fireball', 'plain_scored_fire_rune')], store: RUNES.concat([SCORED_ROW]) } }));
  if (!deep.startsWith('Runes: Scored Fire Rune (8 gp per 2 casts) |')) fails.push('AW-27 a deeper store rune reads ' + JSON.stringify(deep));
  const short = say(sess({ hunt_settings: { preset: 0, presets: [], slots: [{ ...stored('fireball', 'plain_scored_fire_rune'), usable: false, why: 'store_level' }], store: RUNES.concat([SCORED_ROW]) } }));
  if (!short.startsWith('Runes: no Fire runes carried. Fireball won\'t fire until Plain Fire Rune (1 gp) is set on the Action Bar')) fails.push('AW-27 a store rune above the level reads ' + JSON.stringify(short));
  const WATER = RUNES.concat([{ ...STORE.find((r) => r.id === 'plain_fire_rune'), id: 'plain_water_rune', partner: 'chalked_water_rune' }]);
  const same = say(sess({ hunt_settings: { preset: 0, presets: [], slots: [stored('greater_mend', 'plain_water_rune'), stored('circle_of_renewal', 'plain_water_rune')], store: WATER } }));
  if (!same.startsWith('Runes: Plain Water Rune (1 gp per 2 casts) |')) fails.push('AW-27 two spells of one family read ' + JSON.stringify(same));
  /* AW-27 THREE SPELLS ARE THREE SPENDS, NOT A FALLBACK (played 2026-11-05, a new Mage: "Plain Fire Rune..., then Plain Ice Rune..., then Plain Earth Rune"): "then" stays inside one spell's own runes and its store rune */
  const trio = say(sess({ hunt_settings: { preset: 0, presets: [], slots: [stored('fireball', 'plain_fire_rune'), stored('frost_lance', 'plain_ice_rune'), stored('arcane_barrier', 'plain_earth_rune')], store: RUNES } }));
  if (!trio.startsWith('Runes: Plain Fire Rune, Plain Ice Rune and Plain Earth Rune (1 gp per 2 casts) |')) fails.push('AW-27 three store spells read ' + JSON.stringify(trio));
  const ownThenTwo = say(sess({ inventory: { chalked_fire_rune: 9 }, hunt_settings: { preset: 0, presets: [], slots: [stored('fireball', 'plain_fire_rune'), stored('frost_lance', 'plain_ice_rune')], store: RUNES } }));
  if (!ownThenTwo.startsWith('Runes: 9 Fire runes, then Plain Fire Rune (1 gp per 2 casts). Plain Ice Rune (1 gp per 2 casts) |')) fails.push('AW-27 own runes beside a store spell read ' + JSON.stringify(ownThenTwo));
  const sameFamilyOwn = say(sess({ inventory: { chalked_water_rune: 9 }, hunt_settings: { preset: 0, presets: [], slots: [stored('greater_mend', 'plain_water_rune'), stored('circle_of_renewal', 'plain_water_rune')], store: WATER } }));
  if (!sameFamilyOwn.startsWith('Runes: 9 Water runes, then Plain Water Rune (1 gp per 2 casts) |')) fails.push('AW-27 two spells on one family\'s own runes read ' + JSON.stringify(sameFamilyOwn));
  /* AW-27 A SUMMARY RECORDED THIS MOMENT HAS NOT HAD ITS MOMENT: left at once, the next load opens it (played 2026-11-04: a reload 0.7 s after Play left no summary and no bar) */
  {
    const R = await imp('src/hunt-view/summary-recorder.js');
    const env = JSON.parse(JSON.stringify(FIXTURE));
    env.hunt.ended = true;
    env.hunt.session = Object.assign({}, env.hunt.session, { end_reason: 'stamina', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
    let heard = null;
    const cs = { record: { residue: {} }, read: (k) => env[k], timeline: { subscribe() {} }, subscribe(f) { heard = f; }, setResidue(k, v) { cs.record.residue[k] = v; return true; } };
    R.attach(cs);
    heard();
    const had = R.summariesOf(cs).length;
    R.forgetUnreadSummary(cs);
    if (had !== 1 || R.summariesOf(cs).length !== 0) fails.push('AW-27 a summary left at once reads ' + JSON.stringify([had, R.summariesOf(cs).length]));
  }
  /* AW-27 A PICK KEEPS DETAILS ON THE PICK: the list moves under a pointer that has not (art audit 2026-11-04: pick Mend, read Power Strike); the pointer's next move counts again */
  {
    const { renderConfigureAction } = await imp('src/shell/windows/configure-action.js');
    /* the instance the window itself imports (its scratch is per module instance) */
    const { openSlot } = await import(pathToFileURL(join(base, 'src/shell/bar-draft.js')).href + sourceQuery(base));
    const sec = { hunt_settings: { preset: 0, presets: [], slots: [slot('ability', 'power_strike', 0)], store: STORE } };
    const cs = { read: (k) => sec[k] };
    openSlot(cs, 0);
    let paints = 0;
    const ctx = { character: cs, refresh: () => { paints++; }, wm: { close() {} } };
    const row = (id) => ({ getAttribute: (k) => ({ 'data-x': 'pick', 'data-type': 'ability', 'data-id': id })[k] ?? null });
    renderConfigureAction.act(ctx, {}, 'cfg', { type: 'click', clientX: 300, clientY: 200 }, row('mend'));
    const afterPick = paints;
    renderConfigureAction.act(ctx, {}, 'cfg', { type: 'mouseover', clientX: 300, clientY: 200 }, row('power_strike'));
    if (paints !== afterPick) fails.push('AW-27 the list moved under a still pointer and Details followed it');
    renderConfigureAction.act(ctx, {}, 'cfg', { type: 'mouseover', clientX: 301, clientY: 200 }, row('power_strike'));
    if (paints !== afterPick + 1) fails.push('AW-27 a moved pointer no longer compares a row after a pick');
  }
  /* AW-27 AN ANSWER LEAVES ON ITS OWN (QA 2026-11-04: "Put on 3 pieces." still stood when the window was reopened hours later), unless a newer one replaced it */
  {
    const { runIntent, ANSWER_STANDS_MS } = await imp('src/shell/intent-words.js');
    const timers = [], real = globalThis.setTimeout, sc = { pending: false, msg: '' };
    globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return 0; };
    try {
      await runIntent(sc, () => {}, async () => ({ ok: true }), 'Equipping…', () => 'Put on 3 pieces.');
      const first = timers.find((t) => t.ms === ANSWER_STANDS_MS), stood = sc.msg;
      if (first) first.fn();
      if (stood !== 'Put on 3 pieces.' || !first || sc.msg !== '') fails.push('AW-27 an answer stands ' + JSON.stringify({ stood, aged: !!first, after: sc.msg }));
      timers.length = 0;
      await runIntent(sc, () => {}, async () => ({ ok: true }), 'Selling…', () => 'Sold 2.');
      const old = timers[0];
      sc.msg = 'Sold 5.';
      if (old) old.fn();
      if (sc.msg !== 'Sold 5.') fails.push('AW-27 an old answer took the newer one with it: ' + JSON.stringify(sc.msg));
    } finally { globalThis.setTimeout = real; }
  }
  /* AW-27 BEFORE YOU GO SAYS THE BLESSINGS (board 11-04: nothing said them before the risk), every number the server's */
  const blessed = (held, price) => say(sess({ blessings: { permille: [0, 250, 500, 750][held.length], free_until: 30, tiers: [1, 2, 3].map((tier) => ({ tier, permille: 250 * tier, price, held: held.includes(tier) })) } }));
  const noneFree = blessed([], 0), oneOn = blessed([1], 450), allOn = blessed([1, 2, 3], 450);
  /* AW-97 while the Blessings are free, Before you go says nothing of them: the summary's Bless step is the one place (first-30 play 2026-11-12) */
  if (/Blessing/.test(noneFree)) fails.push('AW-97 no Blessings, free, still nags before you go: ' + JSON.stringify(noneFree));
  if (!oneOn.endsWith('Blessings: 1 / 3 (−25% XP loss on death). Next: 450 gp')) fails.push('AW-27 one Blessing reads ' + JSON.stringify(oneOn));
  if (!allOn.endsWith('Blessings: 3 / 3 (−75% XP loss on death)')) fails.push('AW-27 every Blessing reads ' + JSON.stringify(allOn));
  const nonePaid = blessed([], 450), oneFree = blessed([1], 0);
  if (!nonePaid.endsWith('Blessings: None. Next Blessing: 450 gp (Shop › Services)')) fails.push('AW-27 no Blessings, priced, reads ' + JSON.stringify(nonePaid));
  if (/Blessing/.test(oneFree)) fails.push('AW-97 one Blessing, the rest free, still nags before you go: ' + JSON.stringify(oneFree));
  /* AW-27 A MOVE THE WORN WEAPON CAN'T USE SPENDS NOTHING: a club hero is not warned about Flame Volley's runes (QA 2026-11-04) */
  const clubSay = say(sess({ hunt_settings: { preset: 0, presets: [], discipline: 'club', slots: [slot('ability', 'flame_volley', 0), slot('ability', 'power_strike', 0)], store: RUNES } }));
  if (/Flame Volley|Fire [Rr]une|Runes:/.test(clubSay)) fails.push('AW-27 a club hero is told about another weapon\'s runes: ' + JSON.stringify(clubSay));
  /* AW-27 A WEAPON SWAP PUTS THE WORN WEAPON'S MOVES IN FRONT (QA 2026-11-04: bow to club kept Hunter's Mark, Flame Volley and Precision Shot struck in 1-3, Power Strike in 7)
     AND TAKES NONE OFF (report #79, 2026-11-09: staff to spellbook deleted a Healer's four staff spells, and the staff again brought none back): the moves trade places, food never moves */
  const { barAfterSwap } = await imp('src/shell/bar-assign.js');
  const barSlot = (type, id) => ({ action: { type, id }, conditions: [], join: 'and' });
  const swapped = barAfterSwap({ discipline: 'club', slots: [barSlot('ability', 'hunters_mark'), barSlot('ability', 'flame_volley'), barSlot('ability', 'precision_shot'), barSlot('consume', 'cooked_shrimp'), barSlot('consume', 'salted_shrimp'), barSlot('consume', 'thin_turnip_juice'), barSlot('ability', 'power_strike'), barSlot('ability', 'turning_cut')] });
  const swapRead = (swapped || []).slice(0, 9).map((w) => (w ? w.action.id : '-')).join(' ');
  if (swapRead !== 'power_strike turning_cut hunters_mark cooked_shrimp salted_shrimp thin_turnip_juice flame_volley precision_shot -') fails.push('AW-27 the bar after bow to club reads ' + JSON.stringify(swapRead));
  if (barAfterSwap({ discipline: 'club', slots: [barSlot('ability', 'power_strike'), barSlot('consume', 'cooked_shrimp')] }) !== null) fails.push('AW-27 a bar with nothing left behind is restated anyway');
  /* the Healer's round trip, as Marigold played it: staff (restoration) to spellbook (destruction) and back gives the bar she had */
  const healerBar = [barSlot('ability', 'clear_spring'), barSlot('ability', 'greater_mend'), barSlot('ability', 'circle_of_renewal'), barSlot('ability', 'green_sickness'), barSlot('ability', 'protective_ward'), null, barSlot('consume', 'cooked_shrimp')];
  const ids = (w) => (w || []).slice(0, 8).map((x) => (x ? x.action.id : '-')).join(' ');
  const onBook = barAfterSwap({ discipline: 'destruction', slots: healerBar });
  const back = barAfterSwap({ discipline: 'restoration', slots: onBook || healerBar });
  if (ids(onBook || healerBar).split(' ').filter((x) => /mend|spring|renewal|sickness|ward/.test(x)).length !== 5) fails.push('AW-27 a swap to the spellbook took moves off the bar: ' + JSON.stringify(ids(onBook)));
  if (ids(back || onBook || healerBar) !== ids(healerBar)) fails.push('AW-27 staff to spellbook and back reads ' + JSON.stringify(ids(back || onBook)) + ', want the bar as it was, ' + JSON.stringify(ids(healerBar)));
  /* AW-27 EACH WEAPON READS THE BAR AS ITS OWN MOVES (owner 2026-12-23, no shared abilities): a sword and shield's bar on a hammer shows and
     saves the hammer's moves, the shield's own trail behind, and the shield back on reads the bar it left */
  const { settingsView } = await imp('src/session/hunt-sections.js');
  const seen = (discipline, slots) => settingsView({ preset: 0, discipline, slots });
  const tankBar = [barSlot('ability', 'challenge'), barSlot('ability', 'power_strike'), barSlot('ability', 'mend'), barSlot('consume', 'cooked_shrimp')];
  const readAs = (v) => v.slots.filter((x) => x && !x.empty).map((x) => x.action.id).join(' ');
  const onShield = seen('shield', tankBar), onHammer = barAfterSwap(seen('club', tankBar));
  if (readAs(onShield) !== 'challenge power_strike stand_fast cooked_shrimp') fails.push('AW-27 a saved sword and shield bar reads ' + JSON.stringify(readAs(onShield)));
  if (ids(onHammer) !== 'crack_plate dig_in challenge cooked_shrimp - - - -') fails.push('AW-27 that bar on a hammer reads ' + JSON.stringify(ids(onHammer)));
  const tankAgain = barAfterSwap(seen('shield', (onHammer || []).filter(Boolean)));
  if (tankAgain !== null || readAs(seen('shield', (onHammer || []).filter(Boolean))) !== 'power_strike stand_fast challenge cooked_shrimp') fails.push('AW-27 the shield back on reads ' + JSON.stringify(readAs(seen('shield', (onHammer || []).filter(Boolean)))));
  /* AW-27 ...AND BACK IN THE ORDER THE PLAYER GAVE IT (the third party audit, 134): the swap's own reordering is undone by the next, until the player edits the bar */
  const { barFromOwn } = await imp('src/shell/bar-assign.js');
  const tried = {}, wield = (d, slots) => barFromOwn(tried, seen(d, slots)) || slots, plain = (w) => readAs(seen('shield', w));
  const hammer = wield('club', tankBar), home = wield('shield', hammer);
  if (ids(hammer) !== 'crack_plate dig_in challenge cooked_shrimp - - - -' || plain(home) !== plain(tankBar)) fails.push('AW-27 a hammer tried and put back leaves ' + JSON.stringify([ids(hammer), ids(home)]));
  const again = wield('club', home), edited = [again[1], again[0], ...again.slice(2)], kept = wield('shield', edited);
  if (plain(kept) !== plain(edited)) fails.push('AW-27 an order the player edited on the hammer is put back to the old one: ' + JSON.stringify([plain(edited), plain(kept)]));
  /* AW-27 A BOW WITH NOTHING LOADED WON'T ATTACK, AND THE PAGE SAYS SO BEFORE ENTER (the kit's bow: 0 kills in 7 minutes) */
  const bowSet = (o) => sess({ hunt_settings: { preset: 0, presets: [], role: 'ranger', slots: [], store: STORE }, inventory: { bronze_arrows: 50 }, ...o });
  const empty = say(bowSet({ equipment: { weapon: 'practice_bow' } }));
  if (!empty.startsWith('!Ammo: none loaded. Cannot attack. Open Inventory and put Bronze Arrows on the bar')) fails.push('AW-27 a bow with nothing loaded reads ' + JSON.stringify(empty));
  const full = say(bowSet({ equipment: { weapon: 'practice_bow', ammo: 'bronze_arrows' } }));
  if (!full.startsWith('Ammo: Bronze Arrows (loaded), never runs out')) fails.push('AW-27 a bow with the free arrow reads ' + JSON.stringify(full));
  const paid = say(bowSet({ equipment: { weapon: 'practice_bow', ammo: 'iron_arrows' }, inventory: { iron_arrows: 9 } }));
  if (!paid.startsWith('Ammo: 9 Iron Arrows (loaded)')) fails.push('AW-27 a bow with a paid arrow reads ' + JSON.stringify(paid));
  if (/Ammo/.test(say(sess({ hunt_settings: { preset: 0, presets: [], role: 'tank', slots: [], store: STORE } })))) fails.push('AW-27 a sword is told about ammo');
  /* AW-27 WARNED, NEVER BLOCKED, AND THE WORDS AGREE (the panel 2026-11-01): the hunt screen says what prep said of a bow with
     nothing to shoot; no weapon is said at prep; a held task that does not count here is said; the Sewer's words admit the lone hero who
     walks in; "an Iron Boots"; "Bow or Crossbow or Bow or crossbow"; creation and prep agree on the free arrow. */
  if (!/^none loaded\. Cannot attack/.test(noShotWords(bowSet({ equipment: { weapon: 'practice_bow' } })))) fails.push('AW-27 the hunt screen is silent on a bow with nothing to shoot: ' + JSON.stringify(noShotWords(bowSet({ equipment: { weapon: 'practice_bow' } }))));
  if (noShotWords(bowSet({ equipment: { weapon: 'practice_bow', ammo: 'bronze_arrows' } }))) fails.push('AW-27 the hunt screen warns a loaded bow');
  if (!say(sess({ equipment: {} })).startsWith('!Weapon: none |')) fails.push('AW-27 no weapon reads ' + JSON.stringify(say(sess({ equipment: {} }))));
  const TASK = { held: [{ place: 1, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 0, target: 120, keep: false, done: false }], paid_today: 0, per_day: 3, held_max: 3, order: [], recent: [] };
  if (!/Your Tamsin tasks don't count here\. They count Giant Rats in .+\./.test(say(sess({ tally: TASK }), { hunt: 'meadowbrook_thicket' }))) fails.push('AW-27 a held task elsewhere reads ' + JSON.stringify(say(sess({ tally: TASK }), { hunt: 'meadowbrook_thicket' })));
  if (/Tamsin/.test(say(sess({ tally: TASK }), { hunt: 'mill_cellar' }))) fails.push('AW-27 a task that counts here is warned about');
  const { heroWords, huntRows } = await imp('src/shell/hunt-list.js');
  const sewer = huntRows().find((r) => r.hunt === 'millrace_sewer');
  if (heroWords(sewer) !== 'Heroes: 1–' + sewer.heroes) fails.push('AW-27 the Sewer reads ' + JSON.stringify(heroWords(sewer)));
  /* AW-27M THE HUNTS MAP (new interface, src/data/hunt-chart.js): every pin is a ground the list holds, once, inside its chart, each region's map is on disk
     at every size, and the window's region follows the pick until a tab is pressed (hunt-chart.js chartRegionOf). How it is drawn: tests/hunts-iron.mjs. */
  { const { HUNT_CHART, CHART, chartPinOf } = await imp('src/data/hunt-chart.js');
    const { chartRegionOf } = await imp('src/shell/windows/hunt-chart.js');
    const { existsSync } = await import('node:fs');
    const grounds = new Set(huntRows().map((r) => r.hunt)), seen = new Set();
    for (const c of HUNT_CHART) {
      for (const size of ['s', 't', 'm', 'n', 'l']) if (!existsSync('assets/ui/iron/map/' + c.region + '-' + size + '.png')) fails.push('AW-27M the ' + c.region + ' map has no ' + size + ' sheet');
      for (const p of c.pins) {
        if (!grounds.has(p.hunt)) fails.push('AW-27M a pin names no ground: ' + p.hunt);
        if (seen.has(p.hunt)) fails.push('AW-27M a ground is pinned twice: ' + p.hunt);
        seen.add(p.hunt);
        if (!(p.x >= 0 && p.x <= CHART.w && p.y >= 0 && p.y <= CHART.h)) fails.push('AW-27M ' + p.hunt + ' stands off its chart');
      }
    }
    if (seen.size < 18) fails.push('AW-27M the map pins only ' + seen.size + ' grounds');
    if (chartPinOf('the_slake').chart.region !== 'barrow_march' || chartPinOf('no_such_ground') !== null) fails.push('AW-27M chartPinOf answers wrong');
    if (chartRegionOf({ pick: 'the_slake' }) !== 'barrow_march' || chartRegionOf({ pick: 'the_slake', chartRegion: 'greenhaven' }) !== 'greenhaven'
      || chartRegionOf({ pick: null }) !== HUNT_CHART[0].region) fails.push('AW-27M the shown region does not follow the pick and the tab');
  }
  /* AW-27H THE HUNTS WINDOW OF THE NEW INTERFACE (hunts-iron.js and its page; owner-approved prototype 2026-12-22): four places in the strip, a region's
     tab picks a ground of that region, the facts are the server's and the engine's own rule, and the page's formats are the language guide's. */
  { const HI = await imp('src/shell/windows/hunts-iron.js'), PG = await imp('src/shell/windows/hunt-iron-prep.js'), HL = await imp('src/shell/windows/hunt-loot.js'), HF = await imp('src/shell/windows/hunt-facts.js');
    const { regionOf } = await imp('src/shell/windows/hunt-chart.js');
    const { gearOf, materialsOf, raresOf } = await imp('src/shell/hunt-ground-facts.js');
    const { supplyCells } = await imp('src/shell/hunt-go.js');
    const { RISKS, HOLDER } = await imp('src/data/danger.js');
    const all = huntRows(), at = (level) => sess({ level: { level, xp: 1000, into: 0, need: 100 } }), bad = (what, v) => fails.push('AW-27H ' + what + ' ' + JSON.stringify(v));
    /* the window calls the loaded half by name (hunts.js `page` and IRON.body): a name it does not hold throws on every repaint */
    const { readFileSync: rd } = await import('node:fs');
    const calls = [...new Set([...rd(join(base, 'src/shell/windows/hunts.js'), 'utf8').matchAll(/\b(?:page|IRON\.body)\.(\w+)\(/g)].map((m) => m[1]))];
    if (calls.length < 6 || calls.some((k) => typeof HI[k] !== 'function')) bad('hunts.js calls what hunts-iron.js does not hold', calls.filter((k) => typeof HI[k] !== 'function'));
    const alone = HI.stripSeats(at(7), []);
    if (alone.length !== 4 || !alone[0].name || alone.slice(1).some((x) => x.name)) bad('a hero alone fills the strip', alone.map((x) => x.name || null));
    /* a hero at a job or at the Training Yard says so under the map, where its Stamina stood (played 2026-12-23: "Stamina 12h" over a hero Start Hunt could not send) */
    const doing = [{}, { trade_jobs: { trades: {}, job: { id: '11111111-1111-4111-8111-111111111111', recipe: 'fish_b0', name: 'Catch Shrimp', face: 'shrimp', trade: 'fishing', band: 0, count: 143, fee: 0, started_at: '2026-10-22T00:00:00Z', ends_at: '2026-10-22T04:00:00Z', due: false } } }, { hunt: { session_id: 's1', hunt_id: 'training_yard_melee', ended: false } }, { hunt: { session_id: 's1', hunt_id: 'the_sewer', ended: false } }]
      .map((o) => HI.stripSeats(sess({ level: { level: 7, xp: 1000, into: 0, need: 100 }, ...o }), [])[0].busy);
    if (doing.join('|') !== '|Working|Training|') bad('the strip says a hero is', doing);
    for (const region of ['greenhaven', 'barrow_march', 'morrow_hills']) for (const lv of [1, 7, 45, 150]) {
      const got = HI.regionPick(at(lv), all, region);
      if (regionOf(got) !== region) bad('the ' + region + ' tab at Level ' + lv + ' picks', got);
    }
    if (all.some((r) => !regionOf(r.hunt))) bad('a ground is on no region\'s tab', all.filter((r) => !regionOf(r.hunt)).map((r) => r.hunt));
    const read = (list) => list.map((x) => x[0].split('.')[1] + '=' + x[1]).join(' | ');
    const base27 = { r: sewer, level: 7, party: { me: 0, seats: [{ seat: 0, level: 7 }, { seat: 1, level: 3 }] }, levelXp: 100000, cut: 0, stakes: [{ name: 'Oren', xp: 50000, cut: 500 }] };
    const steady = HF.groundFacts({ ...base27, risk: 'steady' }), bold = HF.groundFacts({ ...base27, risk: 'bold' }), even = HF.groundFacts({ ...base27, risk: 'bold', cut: 500 });
    if (!/f_death=None/.test(read(steady.death)) || /f_xp_loss|f_skill_loss/.test(read(steady.death))) bad('Steady threatens a death', read(steady.death));
    if (!/f_death=Possible \| f_xp_loss=Up to 6,000 XP \| f_skill_loss=Up to 6% of/.test(read(bold.death)) || !/f_blessings=1\/2/.test(read(bold.death)) || bold.death.find((x) => x[0] === 'hunts.f_blessings')[2] !== 'warn') bad('Bold\'s penalty reads', read(bold.death));
    if (!/f_xp_loss=Up to 3,000 XP \| f_skill_loss=3% of/.test(read(even.death))) bad('Blessings cut only one of the losses', read(even.death));
    /* what an hour pays is a player's own record, never an estimate beside a ground (Tyler 2026-12-22) */
    if (Object.keys(steady).some((k) => /hunting|est|net/.test(k))) bad('a ground\'s facts carry an estimate', Object.keys(steady));
    /* ...and each ground's plaque says the hero's best recorded hour (modeBest over the server's hunt_bests), never the server's estimate (depth-bits.js modeBest, of the kind the party hunts) */
    { const src = readFileSync(join(base, 'src/shell/windows/hunts-iron.js'), 'utf8');
      if (/estimateOf/.test(src) || !src.includes("text(pay.lastElementChild, xp ? millions(best.xpH) : '')") || !src.includes('best = modeBest(v.bests && v.bests.grounds[r.hunt], v.size > 1).best')) bad('a plaque reads an estimate, or not the best recorded hour', 'hunts-iron.js'); }
    /* AW-FIN3-8 (final walkthrough 2026-12-22): the Blessings a death on Bold counts are a press that opens the Shop's Blessings */
    { const row = /<button[^>]*data-hs-act="hunt-bless"[^>]*data-k="blessed"/.test(HF.penaltyHtml()), acts = readFileSync(join(base, 'src/shell/windows/hunts.js'), 'utf8').includes("if (action === 'hunt-bless')");
      if (!row || !acts) bad('AW-FIN3-8 the Blessings count is no press', { row, acts }); }
    /* AW-FIN3-11 a card whose row was redrawn under the pointer goes once the pointer is over anything else (no mouseout ever came) */
    { const TIP = await imp('src/shell/windows/item-tip.js'), cl = new Set(), el = { classList: { add: (c) => cl.add(c), remove: (c) => cl.delete(c), toggle: (c, on) => (on ? cl.add(c) : cl.delete(c)) }, setAttribute() {}, getAttribute: () => null, style: {}, offsetWidth: 100, offsetHeight: 50, innerHTML: '' };
      const doc = { documentElement: { classList: { contains: () => false } }, querySelector: () => el, defaultView: { innerWidth: 1366, innerHeight: 768 } };
      const row = { isConnected: true, contains: (n) => n === row, closest: () => null, classList: { contains: () => false }, getBoundingClientRect: () => ({ left: 400, right: 500, top: 100 }) };
      TIP.showHtml(doc, row, 'k', () => 'x'); TIP.tipLeft(doc, row); const kept = cl.has('is-on');
      row.isConnected = false; TIP.tipLeft(doc, { id: 'the new row' });
      if (!kept || cl.has('is-on')) bad('AW-FIN3-11 the card over a redrawn row', { kept, still: cl.has('is-on') }); }
    /* the guide's voice under the switch (play-through 2026-12-22): the Level XP share is a row of the Party block with its rule in the tooltip,
       never "Hale's Level XP share: 36% (far under Level 25)" over it; the party's warning says it was told, and the press says Enter Anyway */
    { const moss = all.find((x) => x.hunt === 'mosslight_glade'), duo = { me: 0, isLeader: true, seats: [{ seat: 0, name: 'Marlow', level: 25 }, { seat: 1, name: 'Hale', level: 10 }] };
      const share = HF.groundFacts({ r: moss, level: 25, party: duo, risk: 'steady', cut: 0, levelXp: 1, stakes: [] }).share.find((x) => x[0] === '~Level XP Share · Hale');
      if (!share || !/^\d+%$/.test(share[1]) || !/\(25\)/.test(share[3] || '')) bad('the Level XP share is no row', share);
      const { enterAskOf } = await imp('src/shell/go-ask.js'), was = globalThis.document;
      try {
        globalThis.document = { documentElement: { getAttribute: () => 'iron' } };
        const ask = enterAskOf({ r: moss, party: duo, level: 25, risk: 'steady', free: [], full: [] });
        if (!ask || !/Party notified\.$/.test(ask.words) || /again/i.test(ask.words)) bad('the party\'s warning under the switch reads', ask && ask.words);
      } finally { globalThis.document = was; } }
    const { linesOf } = await imp('src/shell/depth-math.js');
    for (const id of ['careful', 'steady', 'bold']) {
      const at = linesOf(id), own = (RISKS[id].breakOff === false ? RISKS[id].lastPm : RISKS[id].fallPm) / 10;
      if (at.retreat !== own) bad(id + ' does not name the engine\'s line', [at, own]);
    }
    if (linesOf('steady').tankRetreat !== RISKS.steady.fallPm * HOLDER.linePm / 10000) bad('the tank\'s line reads', linesOf('steady'));
    const odds = [0.42, 0.014, 0.01, 0.0015, 0].map(HL.oddsWords).join(' '), time = [43200000, 9300000, 2700000].map(HI.staminaWords).join(' ');
    if (odds !== '42% 1.4% 1% 1 in 667 0%') bad('the odds read', odds);
    if (time !== '12h 2h 35m 45m') bad('Stamina reads', time);
    const row = PG.beforeRow({ id: 'food', text: 'Food: 20 Cooked Shrimp. Not on the Action Bar: Cooked Shark ×4' });
    if (row.label !== 'Food' || row.value !== '20 Cooked Shrimp' || row.more !== 'Not on the Action Bar: Cooked Shark ×4' || PG.beforeRow({ id: 'tally', text: 'A: b' }).label !== '') bad('a supply line splits', row);
    /* NEEDS ATTENTION IS EVERY HERO'S (next-copy review 2026-12-23 H47: three of four heroes had the warning with no press, and weak food named a slot
       number the new bar has none of): each own hero's line carries its own press for that hero, and weak food is named by itself,
       with what it restores on that ground at the hero's Level (H149: 72 on the card, 67 at the Barrows at Level 55) */
    const fighter = (n, store, own) => Object.assign(sess({ hunt_settings: { preset: 0, presets: [], slots: [slot('consume', store, null)], store: STORE }, inventory: own, name: ['Cyrus', 'Una'][n],
      state: { gold: 500, hp: 998, max_hp: 998 }, level: { xp: 1, level: 55, into: 0, need: 1000 } }), { slot: n });
    const cyrus = fighter(0, 'salted_shrimp', {}), una = fighter(1, 'salted_lobster', { cooked_shark: 424 }), needs = PG.needsOf(cyrus, [cyrus, una], 'muster_barrows', null);
    const lines = needs.map((l) => [l.cs.slot, l.label, l.words, l.bar || ''].join('/')).join(' | ');
    if (lines !== '0/Food/Salted Shrimp restores 67 of 998 HP. Use Salted Lobster./ | 1/Food/Not on the Action Bar: Cooked Shark ×424/cooked_shark') bad('Needs Attention reads', lines);
    /* ...and beside the hero's own food on the bar it says when that food comes in (play review, 2026-12-28) */
    const fed = sess({ hunt_settings: { preset: 0, presets: [], slots: [slot('consume', 'cooked_shrimp', 60), slot('consume', 'salted_shrimp', null)], store: STORE }, inventory: { cooked_shrimp: 60 },
      state: { gold: 500, hp: 998, max_hp: 998 }, level: { xp: 1, level: 55, into: 0, need: 1000 } }), after = PG.needsOf(fed, [fed], 'muster_barrows', null).map((l) => l.words).join(' | ');
    if (after !== 'When Cooked Shrimp runs out, Salted Shrimp from the Shop restores 67 of 998 HP. Salted Lobster restores more.') bad('weak food beside the hero\'s own reads', after);
    /* ...eaten from Storage as from the bag, and a stray piece no slot names is no line (played 2026-12-30: 75 shrimp from Storage unsaid, one Roast Rat said on four heroes) */
    const fromStore = (bag, stored) => { const h = sess({ hunt_settings: { preset: 0, presets: [], slots: [slot('consume', 'cooked_shrimp', 60), slot('consume', 'salted_shrimp', null)].map((s, i) => (i ? s : { ...s, stored })), store: STORE }, inventory: bag,
      state: { gold: 500, hp: 998, max_hp: 998 }, level: { xp: 1, level: 55, into: 0, need: 1000 } }); return PG.needsOf(h, [h], 'muster_barrows', null).map((l) => l.words).join(' | '); };
    if (fromStore({ roast_rat: 1 }, 75) !== after) bad('food from Storage beside one Roast Rat reads', fromStore({ roast_rat: 1 }, 75));
    if (!/Not on the Action Bar: Roast Rat ×5/.test(fromStore({ roast_rat: 5 }, 75))) bad('five Roast Rats reads', fromStore({ roast_rat: 5 }, 75));
    const { heroOf } = await imp('src/shell/windows/hunt-detail.js'), press = (n) => heroOf({ peers: () => [cyrus, una] }, cyrus, { getAttribute: () => n });
    if (press('1') !== una || press('0') !== cyrus || press(null) !== cyrus) bad('a press on a hero\'s line acts for another', [press('1') === una, press(null) === cyrus]);
    const worn = { weapon: 'practice_bow' }, gear = gearOf('millrace_sewer', worn).map((x) => x.id), rest = [...materialsOf('millrace_sewer', worn), ...raresOf('millrace_sewer', worn)].map((x) => x.id);
    if (!gear.length || gear.some((id) => rest.includes(id))) bad('Equipment is empty or doubles another list', gear);
    /* the store's price is apart: the hero's own line says None where nothing is carried, and the buy is the supply's own */
    const buyer = sess({ hunt_settings: { preset: 0, presets: [], slots: [slot('consume', 'salted_shrimp', null)], store: STORE } });
    const { beforeLines: BL } = await imp('src/shell/hunt-go.js');
    const own = (BL(buyer, { carriedOnly: true }) || []).find((l) => /: None$/.test(l.text)), { food } = supplyCells(buyer, null);
    if (!own || !food || food.own || !food.store || food.store.id !== 'salted_shrimp' || !/^\d/.test(food.store.price)) bad('the store\'s buy reads', [own, food]);
  }
  const { pickWords } = await imp('src/session/tally-sections.js');
  const picked = [['iron_boots', 'Iron Boots'], ['iron_helmet', 'an Iron Helm']].map(([item]) => pickWords({ pick: 'piece', item, qty: 1 }, (id) => ({ iron_boots: 'Iron Boots', iron_helmet: 'Iron Helm' }[id]))).join('|');
  if (picked !== 'Iron Boots|an Iron Helm') fails.push('AW-27 her pick reads ' + picked);
  /* A picked stack being used, its pocket and the work line count alike (the panel 2026-11-01: "×15 · 14 being used" by a pocket of 1). */
  const { pickCountWords, sellCatWords } = await imp('src/shell/windows/inventory/grid.js');
  /* QA pass 6: the All tab's press read "Sell all all" */
  if (sellCatWords('all') !== 'Sell All' || sellCatWords('junk') !== 'Sell All junk') fails.push('AW-27 the sell press reads ' + JSON.stringify([sellCatWords('all'), sellCatWords('junk')]));
  if (pickCountWords(15, -14) !== '×1, 14 being used' || pickCountWords(100, 5) !== '×100, 5 more on the way' || pickCountWords(7, 0) !== '×7') fails.push('AW-27 the picked stack reads ' + pickCountWords(15, -14));
  const { factsOf } = await imp('src/shell/action-facts.js');
  const { ABILITIES } = await imp('src/data/abilities.js');
  for (const id of Object.keys(ABILITIES)) {
    const req = factsOf({ type: 'ability', id }).requires || '';
    const said = req.replace(/^Weapon: |\.$/g, '').toLowerCase().split(' or ');
    if (new Set(said).size !== said.length) fails.push('AW-27 ' + id + ' reads ' + JSON.stringify(req));
  }
  const { HOW_YOU_FIGHT } = await imp('src/data/how-to-play.js');
  const shoot = HOW_YOU_FIGHT.find((f) => f.id === 'shoot');
  if (!shoot || !/Free Bronze Arrows/.test(JSON.stringify(shoot))) fails.push('AW-27 creation says of the bow ' + JSON.stringify(shoot));
  /* AW-27 ONE NAME PER WEAPON (fresh-account play 11-13: the Hero screen said "Two axes or a hammer", the bag tip "Hatchets or a club"): each style
     names its weapons by the items' own names, and the bag's styles tip (the coach's styles card, one line since the label form 2026-11-16)
     says any style it names the same way: a weapon word of a style in the tip brings the style's whole name. */
  const { ITEMS: KIT } = await imp('src/data/items.js');
  /* the gates read off the rows (core-model.js SUPPLY_GATES, the designer's ruling 29 section 7 item 10): Mithril's Ranged and a hero three under it,
     the Scored rune's Magic (runes.js versionLevel) */
  const MITH = KIT.mithril_arrows.reqLv, UNDER = MITH - 3, SCORED_MAGIC = (await imp('src/data/runes.js')).versionLevel(2);
  const { COACH_TEXT } = await imp('src/data/text/coach.js');
  const stylesTip = [COACH_TEXT.styles, COACH_TEXT.styles_in].join(' ');
  if (!stylesTip.trim()) fails.push('AW-27 the bag\'s styles tip is empty');
  for (const f of HOW_YOU_FIGHT) {
    const off = f.weapons.filter((w) => !f.name.toLowerCase().includes(String(KIT[w]?.n || w).split(' ').pop().toLowerCase()));
    if (off.length) fails.push('AW-27 the ' + f.id + ' style "' + f.name + '" does not name ' + off.join(', '));
    const words = f.weapons.map((w) => String(KIT[w]?.n || w).split(' ').pop().toLowerCase());
    if (words.some((w) => new RegExp('\\b' + w + '\\b', 'i').test(stylesTip)) && !stylesTip.toLowerCase().includes(f.name.toLowerCase())) fails.push('AW-27 the bag\'s styles tip does not say "' + f.name + '": ' + JSON.stringify(stylesTip));
  }
  /* AW-8 / AW-27 AN EMPTY FOOD SLOT IS A HEADS-UP, NOT A BLOCKER (Tyler 10-29: "0 food" in Hunt prep on a hero that
     carries food the bar does not name and is not getting hit). Both surfaces say the empty stock and the bag's spare
     food with the fix, and neither calls it short; empty ammo on a shooter's bar still stops it. */
  const { readinessOf, readinessLine } = await imp('src/shell/readiness.js');
  const noStore = (slots, inv) => sess({ hunt_settings: { preset: 0, presets: [], slots, store: STORE, supplySource: 'own', onEmpty: 'stop' }, inventory: inv, name: 'Brannoc' });
  const fed = noStore([slot('consume', 'cooked_shrimp', 0)], { cooked_trout: 12 });
  const fedR = readinessOf(fed);
  const fedSaid = [readinessLine(fedR), fedR.checks.filter((c) => c.id === 'food').map((c) => (c.ok ? '' : '!') + c.text).join(), say(fed)].join(' || ');
  if (fedSaid !== 'Brannoc: ready || Food: Cooked Shrimp ×0. Not on the Action Bar: Cooked Trout ×12 || Food: Cooked Shrimp ×0. Not on the Action Bar: Cooked Trout ×12 | Stamina: 8h')
    fails.push('AW-8 an empty food slot with spare food in the bag reads ' + JSON.stringify(fedSaid));
  const shooter = readinessOf(sess({ hunt_settings: { preset: 0, presets: [], role: 'ranger', slots: [{ action: { type: 'attack_with_item', id: 'loaded' }, conditions: [], join: 'and', usable: true }], store: STORE, supplySource: 'own', onEmpty: 'stop' }, inventory: {}, name: 'Brannoc' }));
  if (readinessLine(shooter) !== 'Brannoc: no ammo') fails.push('AW-8 a bar that shoots with no ammo reads ' + JSON.stringify(readinessLine(shooter)));
  /* AW-64 HUNT PREP READS WHAT THE HERO CAN USE NOW (Andy #74, live 11-02: Eddie with 2,000 Cooked Swordfish in his hunt bag read
     "Food: the store, 432 gp each as used", Fremulon "Ammo: the store as used"; Enter MOVES supplies out of the bag, and the ledger
     shows neither ever paid). Prep and Before you go print ONE reader; in a hunt and in town say the same; every tier of food, drink,
     ammo and runes; ammo in the engine's order (conditions.js attackOrder), so a free stack ends the line and nothing behind it is said. */
  {
  const { BASIC_SUPPLIES, sheafOf: sheafOfRow } = await imp('src/data/supply-basics.js');
  const { ABILITIES: SPELLS } = await imp('src/data/abilities.js');
  const { itemName: nameOfItem, runeWords: runeWordsOf } = await imp('src/shell/widgets/bits.js');
  const { factsOf: factsOfSlot } = await imp('src/shell/action-facts.js');
  const LIVE = BASIC_SUPPLIES.map((b) => ({ id: b.id, kind: b.kind, partner: b.partner, heals: b.heals || null, mana: b.mana || null, price: b.price }));
  /* a store row's price as the line prints it, read from the data: this case pins the reader, not a price (a store price tune, such as
     lane/d-supply-prices' first pass, turned the literal red) */
  const gp = (id) => BASIC_SUPPLIES.find((b) => b.id === id).price.toLocaleString('en-US') + ' gp';
  /* a Shop food's or drink's slot spends the hero's own version of it first, and the server counts that on the slot (1670-own-version-first.sql) */
  const owned = (slots, packed) => slots.map((s) => {
    const b = s.action.type === 'consume' && BASIC_SUPPLIES.find((x) => x.id === s.action.id), kept = !!b && slots.some((x) => x.enabled === false && x.action.id === b.partner);
    return b ? { ...s, own: kept ? null : { item: b.partner, count: packed[b.partner] || 0 } } : s;
  });
  const barOf = (role, slots) => ({ preset: 0, presets: [], role, slots, store: LIVE, supply_source: 'mine', on_empty: 'switch' });
  const inHunt = (name, role, slots, packed, equipment) => sess({ name, hunt_settings: barOf(role, owned(slots, packed)), equipment, inventory: {},
    hunt: { session_id: 's-1', hunt_id: 'mosslight_glade', session: { bag: Object.entries(packed).map(([item, left]) => ({ item, left })) } } });
  const inTown = (name, role, slots, packed, equipment) => sess({ name, hunt_settings: barOf(role, owned(slots, packed)), equipment, inventory: packed });
  const prepOf = (cs, id) => (readinessOf(cs).checks.find((c) => c.id === id) || {}).text;
  const beforeOf = (cs, id) => (beforeLines(cs).find((l) => l.id === id) || {}).text;
  const eat = (id) => slot('consume', id);
  const spellStore = (id, store) => ({ action: { type: 'ability', id, store }, conditions: [], join: 'and', usable: true });
  const shoot = (id) => slot('attack_with_item', id);
  const EDDIE = [[spellStore('flame_strike', 'plain_fire_rune'), spellStore('rend', 'plain_rupture_rune'), eat('cooked_swordfish'), eat('salted_swordfish'), eat('thin_carrot_juice')],
    { chalked_fire_rune: 7342, cooked_swordfish: 2000 }, { weapon: 'steel_hatchets', ammo: 'steel_whetstone' }];
  const FREMULON = [[shoot('loaded'), shoot('bronze_arrows'), shoot('barbed_arrows'), eat('cooked_swordfish'), eat('thin_carrot_juice')],
    { mithril_arrows: 27300, coarse_whetstone: 26340, bronze_arrows: 2600, cooked_swordfish: 150, cooked_shrimp: 25 }, { weapon: 'willow_longbow', ammo: 'steel_arrows' }];
  /* his bar names the loaded (worn) Steel first: the ammo he picks is the ammo he shoots (Tyler 2026-12-20), so the store's Steel, not the Bronze behind it */
  const FREMULON_SAYS = 'Ammo: Steel Arrows ×0, then Plain Steel Arrows (1 gp per 2 shots). Not on the Action Bar: Mithril Arrows ×27,300';
  const want64 = [
    ['Eddie food', 'food', ['Cheeseburger Eddie', 'melee_dps', ...EDDIE], 'Food: 2,000 Swordfish Steaks, then Salted Swordfish (' + gp('salted_swordfish') + ')'],
    ['Eddie drink', 'drink', ['Cheeseburger Eddie', 'melee_dps', ...EDDIE], 'Drink: Thin Carrot Juice (' + gp('thin_carrot_juice') + ')'],
    ['Eddie ammo', 'ammo', ['Cheeseburger Eddie', 'melee_dps', ...EDDIE], undefined],
    ['Fremulon ammo', 'ammo', ['Fremulon', 'ranger', ...FREMULON], FREMULON_SAYS],
    /* own goods first (the owner, 2026-12-23): a Shop food spends the hero's own version of it, then the Shop's, with or without a slot of its own... */
    ['a Shop slot over its own version', 'food', ['A', 'melee_dps', [eat('salted_shrimp')], { cooked_shrimp: 5 }, { weapon: 'steel_hatchets' }], 'Food: 5 Cooked Shrimp, then Salted Shrimp (' + gp('salted_shrimp') + ')'],
    ['a Shop slot ahead of its own version', 'food', ['A', 'melee_dps', [eat('salted_shrimp'), eat('cooked_shrimp')], { cooked_shrimp: 5 }, { weapon: 'steel_hatchets' }], 'Food: 5 Cooked Shrimp, then Salted Shrimp (' + gp('salted_shrimp') + ')'],
    ['a Shop drink over its own version', 'drink', ['A', 'mage', [eat('thin_turnip_juice')], { turnip_juice: 5 }, { weapon: 'practice_staff' }], 'Drink: 5 Turnip Juice, then Thin Turnip Juice (' + gp('thin_turnip_juice') + ')'],
    /* ...and only its own version: the player's order stands between two foods, the store's first */
    ['a Shop slot ahead of another own food', 'food', ['A', 'melee_dps', [eat('salted_shrimp'), eat('cooked_trout')], { cooked_trout: 5 }, { weapon: 'steel_hatchets' }], 'Food: Salted Shrimp (' + gp('salted_shrimp') + '), then 5 Cooked Trout'],
    /* the bar's pick first, its own and then its store partner; the worn ammo is the backup (Tyler 2026-12-20) */
    ['the engine\'s order', 'ammo', ['A', 'ranger', [shoot('steel_arrows')], { steel_arrows: 5, iron_arrows: 3 }, { weapon: 'willow_longbow', ammo: 'iron_arrows' }], 'Ammo: 5 Steel Arrows, then Plain Steel Arrows (1 gp per 2 shots)'],
    /* a free stack the bar picks ends the line: nothing behind it ever flies, the store included */
    ['a free pick ends the line', 'ammo', ['A', 'ranger', [shoot('bronze_arrows'), shoot('steel_arrows')], { bronze_arrows: 5 }, { weapon: 'willow_longbow', ammo: 'iron_arrows' }], 'Ammo: Bronze Arrows, never runs out'],
    /* a whetstone or a rune is no one's shot, and the free rung ends the line */
    ['no whetstone in the arrows', 'ammo', ['A', 'ranger', [shoot('loaded')], { coarse_whetstone: 30000, chalked_fire_rune: 40, bronze_arrows: 5 }, { weapon: 'willow_longbow', ammo: 'bronze_arrows' }], 'Ammo: Bronze Arrows (loaded), never runs out'],
    /* the worn slot empty, own stock behind: the store is reached only when it is gone, and idle stock is said beside it */
    ['store with stock idle', 'ammo', ['A', 'ranger', [], { mithril_arrows: 9 }, { weapon: 'willow_longbow', ammo: 'steel_arrows' }], 'Ammo: Steel Arrows ×0, then Plain Steel Arrows (1 gp per 2 shots). Not on the Action Bar: Mithril Arrows ×9'],
    /* a slot switched Off spends nothing */
    ['an Off slot', 'food', ['A', 'melee_dps', [Object.assign(eat('cooked_trout'), { enabled: false }), eat('salted_shrimp')], { cooked_trout: 5 }, { weapon: 'steel_hatchets' }], 'Food: Salted Shrimp (' + LIVE.find((b) => b.id === 'salted_shrimp').price + ' gp). Not on the Action Bar: Cooked Trout ×5'],
    ['its own version kept on an Off slot', 'food', ['A', 'melee_dps', [Object.assign(eat('cooked_shrimp'), { enabled: false }), eat('salted_shrimp')], { cooked_shrimp: 5 }, { weapon: 'steel_hatchets' }], 'Food: Salted Shrimp (' + LIVE.find((b) => b.id === 'salted_shrimp').price + ' gp). Not on the Action Bar: Cooked Shrimp ×5'],
  ];
  /* every tier, every line: own stock counted, then its store row at the server's price */
  const KIND_64 = { heal: ['food', 'Food'], mana: ['drink', 'Drink'] };
  for (const b of BASIC_SUPPLIES) {
    if (KIND_64[b.kind]) want64.push(['tier ' + b.partner, KIND_64[b.kind][0], ['A', 'melee_dps', [eat(b.partner), eat(b.id)], { [b.partner]: 7 }, { weapon: 'steel_hatchets' }], KIND_64[b.kind][1] + ': 7 ' + manyName(nameOfItem(b.partner)) + ', then ' + b.n + ' (' + b.price.toLocaleString('en-US') + ' gp)']);
    else if (!/_rune$/.test(b.id)) want64.push(['tier ' + b.partner, 'ammo', ['A', 'ranger', [shoot('loaded')], { [b.partner]: 7 }, { weapon: /_bolts$/.test(b.partner) ? 'willow_crossbow' : 'willow_longbow', ammo: b.partner }], 'Ammo: 7 ' + nameOfItem(b.partner) + ' (loaded), then ' + b.n + ' (' + b.price.toLocaleString('en-US') + ' gp per ' + sheafOfRow(b) + ' shots)']);
    else {
      const spell = Object.values(SPELLS).find((a) => a.rune === b.partner);
      if (spell) want64.push(['tier ' + b.partner, 'rune', ['A', 'mage', [spellStore(spell.id, b.id)], { [b.partner]: 7 }, { weapon: 'practice_staff' }], 'Runes: 7 ' + runeWordsOf(spell.rune, 7) + ', then ' + b.n + ' (' + b.price + ' gp per 2 casts)']);
    }
  }
  for (const [what, id, args, text] of want64) {
    for (const [where, make] of [['in a hunt', inHunt], ['in town', inTown]]) {
      const cs = make(...args);
      if (prepOf(cs, id) !== text) fails.push('AW-64 ' + what + ' ' + where + ', Hunt prep reads ' + JSON.stringify(prepOf(cs, id)));
      if (beforeOf(cs, id) !== text) fails.push('AW-64 ' + what + ' ' + where + ', Before you go reads ' + JSON.stringify(beforeOf(cs, id)));
    }
  }
  /* AMMO THE HERO'S SKILL CAN'T USE YET (the engine passes over it, abilities.js shotLine): never said as what flies, never offered as a spare, and said why */
  const atRanged = (level) => (name, role, slots, packed, equipment) => sess({ name, hunt_settings: barOf(role, slots), equipment, inventory: packed, skills: { ranged: { xp: 1, level } } });
  const BOW = { weapon: 'willow_longbow' };
  for (const [what, level, args, text] of [
    ['a Mithril slot under its Ranged, Bronze behind it', UNDER, [[shoot('mithril_arrows'), shoot('bronze_arrows')], { mithril_arrows: 9, bronze_arrows: 5 }, BOW], 'Ammo: Bronze Arrows, never runs out, Mithril Arrows: Requires Ranged ' + MITH + ', now ' + UNDER],
    ['the same bar at the level', MITH, [[shoot('mithril_arrows'), shoot('bronze_arrows')], { mithril_arrows: 9, bronze_arrows: 5 }, BOW], 'Ammo: 9 Mithril Arrows, then Plain Mithril Arrows (2 gp per 2 shots)'],
    ['a stack under its Ranged no slot names', UNDER, [[], { mithril_arrows: 9 }, { weapon: 'willow_longbow', ammo: 'steel_arrows' }], 'Ammo: Steel Arrows ×0, then Plain Steel Arrows (1 gp per 2 shots)'],
    ['nothing else to shoot', UNDER, [[shoot('mithril_arrows')], { mithril_arrows: 9 }, BOW], 'Ammo: none loaded. Cannot attack. Press an empty bar slot, open the Ammo tab and pick ammo from the store, Mithril Arrows: Requires Ranged ' + MITH + ', now ' + UNDER],
  ]) {
    const cs = atRanged(level)('A', 'ranger', ...args);
    if (beforeOf(cs, 'ammo') !== text) fails.push('AW-64 ' + what + ', Before you go reads ' + JSON.stringify(beforeOf(cs, 'ammo')));
    if (prepOf(cs, 'ammo') !== text) fails.push('AW-64 ' + what + ', Hunt prep reads ' + JSON.stringify(prepOf(cs, 'ammo')));
  }
  /* the new page's row of a paid stack no slot names has its press, as a food's does (review 2026-12-23), and never for one the hero can't shoot yet */
  const ammoRow = (level) => beforeLines(atRanged(level)('A', 'ranger', [], { mithril_arrows: 9 }, { weapon: 'willow_longbow', ammo: 'steel_arrows' }), { carriedOnly: true }).find((l) => l.id === 'ammo') || {};
  if (!/Not on the action bar: Mithril Arrows/i.test(ammoRow(MITH).text) || ammoRow(MITH).bar !== 'mithril_arrows' || ammoRow(UNDER).bar) fails.push('AW-64 the ammo row reads ' + JSON.stringify([ammoRow(MITH), ammoRow(UNDER)]));
  if (readinessLine(readinessOf(inHunt('Fremulon', 'ranger', ...FREMULON))) !== 'Fremulon: ready') fails.push('AW-64 Fremulon is not ready: ' + readinessLine(readinessOf(inHunt('Fremulon', 'ranger', ...FREMULON))));
  /* the slot's cost line says the same of the loaded ammo (Tyler 2026-11-08, "Yes, cost line only"): what one shot of the worn
     ammo costs, own first, then the store's, and no store behind a free arrow */
  const loadedSays = (worn, bag) => factsOfSlot({ type: 'attack_with_item', id: 'loaded' }, { store: LIVE, bag, worn, set: { role: 'ranger', supplySource: 'mine', onEmpty: 'switch' } }).cost;
  for (const [worn, bag, text] of [
    ['steel_arrows', [{ id: 'bronze_arrows', qty: 2600 }], 'Cost: 1 gp per 2 shots of Plain Steel Arrows'],
    ['iron_arrows', [{ id: 'iron_arrows', qty: 9 }], 'Cost: 1 shot of Iron Arrows, 9 left'],
    ['bronze_arrows', [{ id: 'bronze_arrows', qty: 2600 }], 'Cost: 1 shot of Bronze Arrows, never runs out'],
  ]) if (loadedSays(worn, bag) !== text) fails.push('AW-64 the loaded slot on ' + worn + ' reads ' + JSON.stringify(loadedSays(worn, bag)));
  /* AW-64s A STORE CHARGE IS A SHEAF, WHEREVER ITS COST IS SAID (QA pass 11 A9: "Each Fireball uses 1 rune", "1 Plain Fire Rune", "1 gp a cast" where 24 casts
     took 12): one store rune or arrow is sheafOf uses, the engine's and the server's (tests/charge-sheaf.mjs, charge-sheaf-db.mjs); your own is one each */
  const { sheafOf } = await imp('src/data/supply-basics.js');
  const { storeChoiceWords } = await imp('src/shell/bar-draft.js');
  const { RUN_COLUMNS } = await imp('src/shell/action-table.js');
  const { STARTER_PICKS } = await imp('src/data/how-to-play.js');
  const N = sheafOf(BASIC_SUPPLIES.find((b) => b.id === 'plain_fire_rune'));
  const castSays = (bag) => factsOfSlot({ type: 'ability', id: 'fireball', store: 'plain_fire_rune' }, { store: LIVE, bag, set: { role: 'mage', supplySource: 'mine', onEmpty: 'switch' }, skills: { magic: { level: 1 } } }).cost;
  const pickSays = (set) => (STARTER_PICKS.find((p) => p.set === set) || {}).cost;
  const sheafSaid = [castSays([]).replace(/^Cost: \d+ mana, /, ''), castSays([{ id: 'chalked_fire_rune', qty: 9 }]).replace(/^Cost: \d+ mana, /, ''),
    storeChoiceWords({ name: 'Scored Fire Rune', price: 2, needs: '', short: false }, ''), RUN_COLUMNS.ammo[2], (/A store rune is \d+ casts\.$/.exec(pickSays('mage')) || [])[0], (/A store rune is \d+ heals\.$/.exec(pickSays('healer')) || [])[0]];
  const sheafWant = ['1 Plain Fire Rune per ' + N + ' casts (1 gp)', '1 Chalked Fire Rune, 9 left', 'Scored Fire Rune, 2 gp per ' + N + ' casts', 'gp / 100 Shots', 'A store rune is ' + N + ' casts.', 'A store rune is ' + N + ' heals.'];
  if (!(N >= 2) || JSON.stringify(sheafSaid) !== JSON.stringify(sheafWant)) fails.push('AW-64s a store charge\'s cost reads ' + JSON.stringify(sheafSaid) + ', want ' + JSON.stringify(sheafWant));
  if (STARTER_PICKS.some((p) => /uses 1 /.test(p.cost || ''))) fails.push('AW-64s a creation card still says one rune a cast');
  }
  /* AW-8 Hunt prep says HOW MUCH stamina, and in town the supply rate is the LAST hunt's (core-loop play 2026-10-30:
     "Stamina left" with no amount; "on this hunt" over a hero standing in Havora). */
  const an = { hero: { per_hour: { waste: 500 } } };
  const prepSaid = (ended) => readinessOf(sess({ hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended }, hunt_analyzer: an,
    stamina: { ms: 27000000, at: '2026-10-22T00:00:00Z', max_ms: 28800000 } })).checks.filter((c) => c.id === 'stamina' || c.id === 'gold-now').map((c) => c.text).join(' | ');
  const prepWant = (which) => 'Stamina: 7h 30m left | Gold: 500 gp. That lasts about 1h' + (which === 'last hunt' ? ', at the 500 gp an hour your last hunt cost.' : ' of this hunt, at 500 gp an hour.');
  for (const [ended, which] of [[true, 'last hunt'], [false, 'on this hunt']]) {
    if (prepSaid(ended) !== prepWant(which)) fails.push('AW-8 Hunt prep ' + (ended ? 'in town' : 'mid-hunt') + ' reads ' + JSON.stringify(prepSaid(ended)));
  }
  const ops2 = (p) => JSON.stringify(Object.fromEntries(Object.entries(p.ops).sort(([a], [b]) => (a < b ? -1 : 1))));
  {
    const plan = (equipment, bag, skills = lv1, level = 5) => UP.upgradePlan({ equipment, bag: bag.map(([id, qty]) => ({ id, qty: qty || 1 })), skills, level });
    /* the numbers a line says are the catalogue's own (the formula's, 12-targets 8.3's item Levels); the wording and the picks are the rule here */
    const IT0 = (await imp('src/data/items.js')).ITEMS, d = (a, b, k) => (IT0[a][k] || 0) - (IT0[b][k] || 0);
    /* THE WEAPON, SAME FAMILY ONLY (designer 2026-11-03; blind panel: a sword hero wore the Practice Sword for 19 hunted hours over eight Iron Swords). A better one of its family goes on, the
       shield stays where it is, and the style and role never move: another family, another grip, empty hands and the off-hand are the player's choice. */
    const hands = plan({ weapon: 'bronze_sword' }, [['practice_shield'], ['ironbound_shield']], { melee: { level: 99 }, defense: { level: 99 } }, 30);
    if (Object.keys(hands.ops).length) fails.push('AW-21 Equip upgrades would put a shield on: ' + ops2(hands));
    const tank = plan({ weapon: 'practice_sword', shield: 'practice_shield' }, [['iron_sword', 8]], lv1, 15);
    if (ops2(tank) !== '{"weapon":"iron_sword"}' || UP.upgradeWords(tank) !== 'Upgrade: Iron Sword (+' + d('iron_sword', 'practice_sword', 'atkB') + ' Melee Accuracy)') fails.push('AW-21 a sword-and-shield hero with Iron Swords at Level 15 reads ' + ops2(tank) + ' / ' + UP.upgradeWords(tank));
    if (Object.keys(plan({ weapon: 'practice_sword' }, [['iron_sword']], lv1, IT0.iron_sword.reqLv - 1).ops).length) fails.push('AW-21 an Iron Sword goes on under its Level');
    /* A TIE OF UPGRADES IS AN UPGRADE (v0.3.12 playthrough: a Level 40 hero in the Practice Sword was told "No clear upgrade" over a Steel Sword and a True Steel
       Sword, each one alone an upgrade): a tie of plain pieces goes on by itself (playtest loop 6, 2026-12-20: five better pieces stayed in the bag) */
    const twoUp = plan({ weapon: 'practice_sword', shield: 'practice_shield' }, [['steel_sword'], ['steel_sword_true']], lv1, 40);
    if (ops2(twoUp) !== '{"weapon":"steel_sword"}' || twoUp.choices.length || !UP.upgradeWords(twoUp).startsWith('Upgrade: Steel Sword '))
      fails.push('AW-21 a Level 40 Practice Sword hero with a Steel Sword and a True Steel Sword reads ' + ops2(twoUp) + ' / ' + JSON.stringify(twoUp.choices) + ' / ' + UP.upgradeWords(twoUp));
    /* A BANE IS A PLUS (designer re-read 2026-11-11: Level 16 in the Practice Sword with 6 Bramble Blades in the bag): the blade goes on and its preview names the bane, the
       engine's clamped number; a worn bane is never traded away for plain numbers, and the tooltip says what the bane is. */
    const bane = plan({ weapon: 'practice_sword', shield: 'practice_shield' }, [['bramble_blade', 6]], lv1, 16);
    if (ops2(bane) !== '{"weapon":"bramble_blade"}' || UP.upgradeWords(bane, 2, 3) !== 'Upgrade: Bramble Blade (+' + d('bramble_blade', 'practice_sword', 'atkB') + ' Melee Accuracy, +' + d('bramble_blade', 'practice_sword', 'strB') + ' Melee Damage, +7% damage to Plant monsters)') fails.push('AW-21 a sword hero with Bramble Blades at Level 16 reads ' + ops2(bane) + ' / ' + UP.upgradeWords(bane, 2, 3));
    if ('weapon' in plan({ weapon: 'bramble_blade' }, [['iron_sword']], lv1, 16).ops) fails.push('AW-21 Equip upgrades traded a worn bane away for plain numbers');
    /* A WORN BANE AGAINST A PLAIN STRONGER BLADE IS SAID, NEVER SWAPPED (designer small call 2, 2026-11-11): the slot is a choice and the line says the trade in the
       engine's numbers (Iron Sword +7/+6 over Bramble +6/+5, the bane's landed +7%); a hand swap to the Iron Sword sticks, since the Bramble does not dominate it. */
    /* (redesign, docs/design/redesign/28-named-pieces.md: a named piece is its tier's numbers plus its rule, so the Bramble Blade IS the Iron
       Sword plus its bane: at its own tier nothing trades it away and nothing asks; the real trade is the next tier's blade, Steel at 30, below) */
    const kept = plan({ weapon: 'bramble_blade', shield: 'practice_shield' }, [['iron_sword', 3]], lv1, 16);
    if (ops2(kept) !== '{}' || kept.choices.length || UP.upgradeWords(kept) !== '')
      fails.push('AW-21 a worn Bramble Blade with Iron Swords in the bag reads ' + ops2(kept) + ' / ' + JSON.stringify(kept.choices) + ' / ' + UP.upgradeWords(kept));
    /* A BANE IS A REASON ONLY WHERE IT WINS (audit 2026-11-15 F15: Equip upgrades pressed from Level 15 to 55 kept the Bramble Blade over 40 Mithril Swords, "each piece is
       better at something", and the hero died twice at the Barrows, where nothing is a plant). The trade above stands because a plant lives on a ground of the hero's Level
       (Level 16: the Glade's Walking Vine, where the bane lands more a blow); with no plant on any ground of the Level, the bigger numbers go on. */
    /* skills as the server sends them, each with its xp (item-sections.js skillsOf): the engine's blow reads the xp */
    const XPC = await imp('src/core/xp.js');
    const sk = (melee) => ({ defense: { level: 50, xp: XPC.skillXpForLevel('defense', 50) }, melee: { level: melee, xp: XPC.skillXpForLevel('melee', melee) }, ranged: { level: 1, xp: 0 }, magic: { level: 1, xp: 0 } });
    const seasoned = sk(50);
    const past = plan({ weapon: 'bramble_blade', shield: 'practice_shield' }, [['steel_sword', 3], ['mithril_sword', 40]], seasoned, 55);
    if (ops2(past) !== '{"weapon":"mithril_sword"}' || past.choices.length || UP.upgradeWords(past) !== 'Upgrade: Mithril Sword (+' + d('mithril_sword', 'bramble_blade', 'atkB') + ' Melee Accuracy)')
      fails.push('AW-21 a Level 55 hero in a Bramble Blade with Mithril Swords in the bag reads ' + ops2(past) + ' / ' + JSON.stringify(past.choices) + ' / ' + UP.upgradeWords(past));
    const vines = plan({ weapon: 'bramble_blade', shield: 'practice_shield' }, [['steel_sword_true', 2]], sk(44), 30);
    if (ops2(vines) !== '{}' || JSON.stringify(vines.choices) !== '[{"slot":"weapon","ids":["steel_sword_true"],"keeps":"bramble_blade","lost":[{"cls":"plant","pct":7}]}]')
      fails.push('AW-21 a real trade stopped asking: Level 30 (the Glade, Walking Vines) in a Bramble Blade with True Steel Swords reads ' + ops2(vines) + ' / ' + JSON.stringify(vines.choices));
    /* a bane lands 7% on an open ground (the scale's cap), so the plain Steel Sword, a tier up, wins even on the Vines (systems audit 2026-12-22) */
    const steel = plan({ weapon: 'bramble_blade', shield: 'practice_shield' }, [['steel_sword', 2]], sk(30), 30);
    if (ops2(steel) !== '{"weapon":"steel_sword"}' || steel.choices.length) fails.push('AW-21 a Level 30 hero in a Bramble Blade does not take the Steel Sword, a tier up: ' + ops2(steel) + ' / ' + JSON.stringify(steel.choices));
    /* A WORN OFF-HAND TAKES A BETTER ONE OF ITS KIND (audit 2026-11-15 F8: a Level 31 tank still held the Practice Shield): a shield for a shield, a spellbook for a
       spellbook; never a piece into an empty off-hand (above), never a shield for a spellbook, and a shield that costs accuracy for its guard is the player's pick. */
    const guard = plan({ weapon: 'steel_sword', shield: 'practice_shield' }, [['ironbound_shield'], ['practice_spellbook']], lv1, 31);
    if (ops2(guard) !== '{"shield":"ironbound_shield"}' || UP.upgradeWords(guard) !== 'Upgrade: Ironbound Shield (+' + d('ironbound_shield', 'practice_shield', 'defB') + ' Defense)') fails.push('AW-21 a tank in the Practice Shield with an Ironbound Shield in the bag reads ' + ops2(guard) + ' / ' + UP.upgradeWords(guard));
    if (ops2(plan({ weapon: 'practice_wand', shield: 'practice_spellbook' }, [['bronze_rimmed_shield'], ['ironbound_shield']], lv1, 31)) !== '{}') fails.push('AW-21 Equip upgrades would trade a spellbook for a shield');
    if (ops2(plan({ weapon: 'steel_sword', shield: 'ironbound_shield' }, [['kingsgrate']], lv1, 31)) !== '{}') fails.push('AW-21 Equip upgrades would put on a shield that costs accuracy');
    const swapped = plan({ weapon: 'iron_sword', shield: 'practice_shield' }, [['bramble_blade', 6]], lv1, 16);
    if (ops2(swapped) !== '{"weapon":"bramble_blade"}' || swapped.choices.length) fails.push('AW-21 an Iron Sword hero with Bramble Blades (the same numbers and a bane) does not take the bane: ' + ops2(swapped) + ' / ' + JSON.stringify(swapped.choices));
    /* A PIECE'S BANE IS ON ITS CARD AND ITS COMPARE (lane/a-compare-lines 2026-11-16, re-landed by lane/a-honesty-rescue; the coherence pass's
       DISCOVERIES 1: Kingstooth read "-1 Melee damage" against the Iron Sword, a side-grade shown as a loss): the stat lines and the compare carry the
       bane, the engine's clamped number (bane.js baneMultFor), a gain when the new piece has it and a loss when the worn one does, from the rows, so
       every unique gets it; and the call-only pieces are side-grades by their own attribute (C1, C2: never another piece's numbers plus one). */
    {
      const BM = await imp('src/shell/bag-model.js');
      const said = (l) => l.map((x) => x.text + ' ' + x.label + (x.delta === undefined ? '' : x.delta > 0 ? ' (gain)' : ' (loss)')).join(', ');
      for (const [got, want] of [
        [said(BM.statLines('bramble_blade')), '+' + IT0.iron_sword.atkB + ' Melee Accuracy, +' + IT0.iron_sword.strB + ' Strength, +7% Damage to Plant Monsters'],
        [said(BM.statLines('cauldron_lid')), '+' + IT0.coppercap_shield.defB + ' Defense, −6.5% Fire Damage Taken'],
        [said(BM.statLines('kingstooth')), '+' + IT0.iron_sword.atkB + ' Melee Accuracy, +' + IT0.iron_sword.strB + ' Strength, +7% Damage to Vermin Monsters'],
        /* a named piece is its tier's numbers (28-named-pieces.md): the compare is its rule alone */
        [said(BM.compare('kingstooth', 'iron_sword')), '+7% Damage to Vermin Monsters (gain)'],
        [said(BM.compare('iron_sword', 'kingstooth')), '−7% Damage to Vermin Monsters (loss)'],
        [said(BM.compare('farmhouse_crook', 'apprentice_staff')), '+20% Surge (gain)'],
        [said(BM.compare('apprentice_staff', 'farmhouse_crook')), '−20% Surge (loss)'],
        [said(BM.compare('cauldron_lid', 'coppercap_shield')), '−6.5% Fire Damage Taken (gain)'],
        [said(BM.compare('coppercap_shield', 'cauldron_lid')), '+6.5% Fire Damage Taken (loss)'],
      ]) if (got !== want) fails.push('AW-21 a piece\'s own attribute: wanted "' + want + '", read "' + got + '"');
      if (!BM.statLines('bramble_blade').some((s) => s.key === 'bane.plant')) fails.push('AW-21 the Bramble Blade\'s bane line is not keyed bane.plant (the special catalogue reads the card by field and class)');
    }
    /* ON THIS GROUND (lane/a-honest-lines 2026-11-16, re-landed by lane/a-honesty-rescue): a unique that reads worse than the ladder's piece can win
       where the hero hunts, so its card says so, from the ground's own monsters through the engine's readers (bane.js classOfMonster, monster-spells.js
       castsOf, elements.js resistProfile), and says nothing where it does nothing special. Generic: a planted resist row gets it with no code. */
    {
      const LORE = await imp('src/shell/item-lore.js'), CAT = (await imp('src/data/items.js')).ITEMS;
      const planted = { ...CAT, aw_resist_helm: { ...CAT.iron_helm, n: 'Planted Helm', resistPm: { ember: 100 } }, aw_guard_helm: { ...CAT.iron_helm, n: 'Guard Helm', resistPm: { physical: 30 } } };
      const edge = (id, hunt) => JSON.stringify(LORE.groundEdgeWords(id, hunt, planted));
      const want = [
        ['bramble_blade', 'mosslight_glade', '{"ground":"Mosslight Glade","lines":["+7% damage vs Walking Vine"]}'],
        ['kingstooth', 'mill_cellar', '{"ground":"Mill Cellar","lines":["+7% damage vs every monster here"]}'],
        ['cauldron_lid', 'coppercap_warrens', '{"ground":"Coppercap Warrens","lines":["−6.5% Fire damage from Goblin Digger and Chief Coppercap"]}'],
        ['aw_resist_helm', 'wickstead', '{"ground":"Wickstead","lines":["−10% Fire damage from Turncoat"]}'],
        ['bramble_blade', 'wickstead', 'null'], ['aw_resist_helm', 'meadowbrook_thicket', 'null'], ['aw_guard_helm', 'wickstead', 'null'],
        ['iron_sword', 'mosslight_glade', 'null'], ['bramble_blade', null, 'null']];
      for (const [id, hunt, line] of want) if (edge(id, hunt) !== line) fails.push('AW-21 ON THIS GROUND: ' + id + ' on ' + hunt + ' reads ' + edge(id, hunt) + ', not ' + line);
    }
    /* A PIECE'S RESISTANCE IS ON ITS CARD, IN PLAIN WORDS (lane/c-krell-uniques; the special-attributes lane found no card line for resistPm): Krell's two
       unique pieces say what they take off, the engine's own number, after their plain stats, and the comparison against the standard piece names it as the gain. */
    {
      const BM = await imp('src/shell/bag-model.js');
      const line = (id, key) => { const s = BM.statLines(id).find((x) => x.key === key); return s ? s.label + ' ' + s.text : 'no line'; };
      if (line('banded_legguards', 'resistPm.physical') !== 'Physical Damage Taken −3%') fails.push('AW-21 the Banded Legguards\' card reads ' + line('banded_legguards', 'resistPm.physical') + ', not Physical Damage Taken −3%');
      if (line('krells_tollgate', 'resistPm.ember') !== 'Fire Damage Taken −6.5%') fails.push('AW-21 Krell\'s Tollgate\'s card reads ' + line('krells_tollgate', 'resistPm.ember') + ', not Fire Damage Taken −6.5%');
      /* (its guard is its tier's plain shield's, the Dawnsteel Shield's: tests/special-attributes.mjs SA2) */
      if (line('krells_tollgate', 'defB') !== 'Defense +' + IT0.dawn_shield.defB || BM.statLines('krells_tollgate').length !== 2) fails.push('AW-21 Krell\'s Tollgate\'s card is not its guard and its one attribute: ' + JSON.stringify(BM.statLines('krells_tollgate')));
      if (BM.statLines('dawn_platelegs').some((s) => /^resistPm/.test(s.key))) fails.push('AW-21 a piece with no resistance shows a resistance line');
      /* QA pass 3: an armor piece's defense names its weight's line, as upgrade-plan.js DEF_LINES says it ("+1 Medium Armor"), never "Defense" */
      if (line('leather_gloves', 'defB') !== 'Medium Armor +' + IT0.leather_gloves.defB) fails.push('AW-21 Leather Gloves\' defense reads ' + line('leather_gloves', 'defB') + ', not Medium Armor');
      /* a loss on a card takes the true minus sign, as the comparison beside it does (play-through 2026-12-22: the Rare card read "-1" beside "−1") */
      { const neg = Object.keys(IT0).map((id) => BM.statLines(id).find((x) => x.value < 0)).find(Boolean);
        if (!neg) fails.push('AW-21 CONTROL: no item has a stat below zero to read');
        else if (!/^−\d/.test(neg.text)) fails.push('AW-21 a stat below zero reads ' + JSON.stringify(neg.text) + ', not the minus sign') }
      /* QA pass 6: a light body against a medium one gains its Light Armor and loses the Medium, never "-1 Light Armor" (bag-model.js compare) */
      {
        const body = (w) => Object.keys(IT0).find((id) => IT0[id].slot === 'body' && IT0[id].defB > 0 && BM.statLines(id).some((x) => x.key === 'defB' && x.label === w + ' Armor'));
        const lt = body('Light'), md = body('Medium');
        const cmp = lt && md ? BM.compare(lt, md).filter((x) => / Armor$/.test(x.label)).map((x) => x.text + ' ' + x.label).join(', ') : 'no pair';
        if (cmp !== '+' + IT0[lt].defB + ' Light Armor, −' + IT0[md].defB + ' Medium Armor') fails.push('AW-21 a light body against a medium one reads ' + cmp);
      }
      /* QA pass 3: a shield over a two-handed weapon names the weapon it takes off (the bag asks first); a one-hander takes nothing off */
      const club = { weapon: 'practice_club' }, sword = { weapon: 'iron_sword' };
      if (BM.handsDropped('shield', BM.equipOps('shield', 'coppercap_shield', club), club) !== 'practice_club') fails.push('AW-21 a shield over a two-handed weapon names no weapon it takes off');
      if (BM.handsDropped('shield', BM.equipOps('shield', 'coppercap_shield', sword), sword) !== null) fails.push('AW-21 a shield over a one-handed weapon says it takes the weapon off');
      /* QA pass 3: a hunting hero's card says the hunt, never "Ready to hunt" or a bag worth of nothing; "1 hero", not "1 heroes" */
      const { summaryOf } = await imp('src/shell/command-model.js');
      const { t: tx } = await imp('src/render/player-text.js');
      const out = summaryOf({ slot: 0, read: (k) => (k === 'state' ? { active_kind: 'combat', active_id: 'mill_cellar' } : null), record: { residue: {} } });
      if (out.doing.kind !== 'hunting' || out.readyLine !== '' || !out.doing.text || out.bagValue !== null) fails.push('AW-21 a hunting hero\'s card reads ' + JSON.stringify([out.doing.kind, out.readyLine, out.bagValue]));
      /* nor "Ready to Hunt" at a job, which holds its hunt back (four-hero review 2026-12-24) */
      const T0 = '2026-12-24T06:00:00Z', atJob = summaryOf({ slot: 0, read: (k) => (k === 'state' ? { active_kind: 'idle', active_id: null } : k === 'trade_jobs' ? { trades: {}, recipes: [], job: { id: 'j1', recipe: 'ore_b0', name: 'Mine Copper Ore', trade: 'mining', count: 9, started_at: T0, ends_at: '2026-12-24T09:00:00Z', due: false } } : null), record: { residue: {} } });
      if (atJob.readyLine !== '' || !/Mine Copper Ore/.test(atJob.doing.text)) fails.push('AW-21 a hero at a job reads ' + JSON.stringify([atJob.doing, atJob.readyLine]));
      if (tx('hunts.party_lead', { count: 1 }) !== 'Party leader, 1 hero') fails.push('AW-21 a party of one reads ' + tx('hunts.party_lead', { count: 1 }));
      const cmp = JSON.stringify(BM.compare('banded_legguards', 'dawn_platelegs'));
      if (cmp !== '[{"label":"Physical Damage Taken","delta":30,"text":"−3%"}]') fails.push('AW-21 the Banded Legguards against Dawnsteel Platelegs read ' + cmp + ', not the 3% alone');
      /* WHERE THEY COME FROM (found on the card at runtime, lane/c-krell-uniques: every one of Krell's pieces read "Dropped by creatures on grounds that
         aren't open yet", his 14 standard pieces too): an open hall's boss is a place a player can reach, and the link opens the ground his door is on. */
      const LORE = await imp('src/shell/item-lore.js'), GF = await imp('src/shell/hunt-ground-facts.js');
      for (const id of ['krells_tollgate', 'banded_legguards', 'dawn_helm']) {
        /* (Sallow Moss drops the helm from its own rows, which no page read until the systems audit of 2026-12-22, item 10) */
        const from = 'Dropped by Lord Krell at Krell\'s Hall' + (id === 'dawn_helm' ? ', and at Sallow Moss' : '');
        if (LORE.sourcesOf(id).join(' | ') !== from) fails.push('AW-21 the ' + id + ' card\'s Comes from reads ' + JSON.stringify(LORE.sourcesOf(id)) + ', not ' + from);
        if (JSON.stringify(GF.dropPlaceOf(id)) !== '{"kind":"hunt","hunt":"krells_hold"}') fails.push('AW-21 the ' + id + ' card\'s source link opens ' + JSON.stringify(GF.dropPlaceOf(id)) + ', not Krell\'s Hold (the hall\'s door)');
      }
      if (LORE.sourcesOf('hall_key').join() !== 'Dropped by Gatekeeper at Krell\'s Hold') fails.push('AW-21 the Hall Key\'s source moved: ' + LORE.sourcesOf('hall_key'));
      const back = BM.compare('dawn_platelegs', 'banded_legguards');
      if (back.length !== 1 || back[0].delta !== -30 || back[0].text !== '+3%') fails.push('AW-21 taking the Banded Legguards off for Dawnsteel Platelegs does not read as +3% physical Damage Taken: ' + JSON.stringify(back));
    }
    const steelOverIron = plan({ weapon: 'practice_sword' }, [['iron_sword'], ['steel_sword']], lv1, 30);
    if (ops2(steelOverIron) !== '{"weapon":"steel_sword"}') fails.push('AW-21 of two better swords it would put on ' + ops2(steelOverIron));
    const LADDER = (await imp('src/data/style-gear.js')).STYLE_LADDER;
    for (const [family, row] of Object.entries(LADDER)) {
      if (family === 'spellbook') continue;
      const got = plan({ weapon: row.practice }, [[row.rungs[0]]], lv1, 15);
      if (ops2(got) !== JSON.stringify({ weapon: row.rungs[0] })) fails.push('AW-21 the ' + family + ' ladder: Level 15 with ' + row.rungs[0] + ' would put on ' + ops2(got));
    }
    /* Never another style, whatever it is worth: [worn, better in the bag], each a different family or grip */
    for (const [wornW, other] of [['practice_sword', 'iron_warhammer'], ['practice_sword', 'iron_hatchets'], ['practice_sword', 'longbow'], ['practice_sword', 'oak_wand'], ['practice_club', 'iron_hatchets'],
      ['practice_bow', 'oak_crossbow'], ['practice_crossbow', 'longbow'], ['practice_wand', 'oak_staff'], ['practice_staff', 'oak_wand']]) {
      const got = plan({ weapon: wornW }, [[other]], lv1, 15);
      if ('weapon' in got.ops) fails.push('AW-21 Equip upgrades would change the style: ' + wornW + ' to ' + got.ops.weapon);
    }
    if (Object.keys(plan({}, [['iron_sword']], lv1, 15).ops).length) fails.push('AW-21 Equip upgrades would put a weapon in empty hands');
    /* the club's own climb: the reforge beats the kit from its Level, the Iron Warhammer beats the reforge from its own */
    if (ops2(plan({ weapon: 'practice_club' }, [['klappas_club']], lv1, 5)) !== '{"weapon":"klappas_club"}' || Object.keys(plan({ weapon: 'practice_club' }, [['klappas_club']], lv1, 4).ops).length
      || ops2(plan({ weapon: 'klappas_club' }, [['iron_warhammer']], lv1, 15)) !== '{"weapon":"iron_warhammer"}' || Object.keys(plan({ weapon: 'iron_warhammer' }, [['klappas_club']], lv1, 15).ops).length) fails.push('AW-21 the club\'s climb is broken');
    /* A RING'S PERKS ARE WORTH WEARING (Andy, live 2026-11-09: a plain Banded Signet stayed on Ring 2 beside a perked ring, over a perked one in the bag). A perk plays once (combat.js
       jewelPerksOf), so a second ring of a worn perk adds nothing; Keen against Surge trades off, so it is never a silent swap, and both over a plain ring are the player's pick. */
    const { ITEMS: RINGS } = await imp('src/data/items.js');
    const plainRing = { n: 'Banded Signet', v: 260, type: 'jewelry', slot: 'ring', tier: 2, reqSkill: 'level', reqLv: 10, atkB: 2, strB: 2, rangeAtkB: 2, rangeStrB: 2, magicAtkB: 2, magicStrB: 2 };
    for (const [perk, name] of [['keen', 'Keen'], ['follow', 'Follow-through'], ['surge', 'Surge']])
      if (!RINGS['banded_signet_' + perk]) RINGS['banded_signet_' + perk] = { ...plainRing, ...RINGS.banded_signet, n: 'Banded Signet (' + name + ')', jewelGrade: 'fine', jewelBase: 'banded_signet', jewelPerks: { [perk]: 40 } };
    const rings = (ring1, ring2, bag) => plan({ weapon: 'practice_sword', ring1, ring2 }, bag.map((id) => [id]), lv1, 20);
    const follow = rings('banded_signet_keen', 'banded_signet', ['banded_signet_follow']);
    /* the ring's name says its perk, so the line names the piece only; a perk a name does not say is said in a few words */
    const unsaid = { picks: follow.picks.map((p) => ({ ...p, id: 'banded_signet' })), choices: [] };
    if (ops2(follow) !== '{"ring2":"banded_signet_follow"}' || UP.upgradeWords(follow) !== 'Upgrade: Banded Signet (Follow-through)' || UP.upgradeWords(unsaid) !== 'Upgrade: Banded Signet (adds Follow-through)')
      fails.push('AW-21 a Follow-through ring in the bag beside a worn Keen ring reads ' + ops2(follow) + ' / ' + UP.upgradeWords(follow) + ' / ' + UP.upgradeWords(unsaid));
    /* a perked ring that also adds a number: the number follows the name, never a second bracket (voice lane 2026-11-09: "(Follow-through) (+1 Melee Accuracy)" read wrong) */
    const both = { picks: follow.picks.map((p) => ({ ...p, gains: [{ label: 'Melee Accuracy', text: '+1 Melee Accuracy' }, ...p.gains] })), choices: [] };
    if (UP.upgradeWords(both) !== 'Upgrade: Banded Signet (Follow-through), +1 Melee Accuracy') fails.push('AW-21 a perked ring that adds a number reads ' + UP.upgradeWords(both));
    if (Object.keys(rings('banded_signet_follow', 'banded_signet', ['banded_signet_follow']).ops).length) fails.push('AW-21 a second Follow-through ring goes on, though a perk plays once');
    if (Object.keys(rings('banded_signet_follow', 'banded_signet_keen', ['banded_signet_surge']).ops).length) fails.push('AW-21 a Surge ring silently takes a Keen ring\'s place');
    const pick = rings('banded_signet_follow', 'banded_signet', ['banded_signet_keen', 'banded_signet_surge']);
    if (ops2(pick) !== '{}' || JSON.stringify(pick.choices) !== '[{"slot":"ring2","ids":["banded_signet_keen","banded_signet_surge"]}]'
      || UP.upgradeWords(pick) !== 'Choose an Upgrade: Ring 2: Banded Signet (Keen) or Banded Signet (Surge)')
      fails.push('AW-21 Keen and Surge rings over a plain one read ' + ops2(pick) + ' / ' + JSON.stringify(pick.choices) + ' / ' + UP.upgradeWords(pick));
    /* A RESISTANCE COUNTS ONLY WHERE IT PLAYS, THE SAME LEVEL-BAND WAY AS A BANE (lane/a-next-steps; lane/c-krell-uniques gives gear `resistPm`: Krell's Tollgate fire, the
       Banded Legguards physical). Level 17 hunts Wickstead, where the Turncoat's Smoke Pot is fire; Level 20 has no fire on any ground. The rows are made here for the
       test (Bronze Platelegs with a resistance) and put back after. */
    /* the build's ?v= instance of the catalogue, the one upgrade-plan.js reads */
    const { ITEMS: IT } = await import(pathToFileURL(join(base, 'src/data/items.js')).href + sourceQuery(base));
    const threats = (lv) => Array.from(UP.threatsAt(lv)).sort().join();
    if (threats(17) !== 'ember,physical,poison' || threats(20) !== 'physical,poison') fails.push('AW-21 the damage in range reads ' + threats(17) + ' at 17 and ' + threats(20) + ' at 20');
    IT.aw21_fire_legs = { ...IT.bronze_platelegs, n: 'Fireproof Legs', resistPm: { ember: 100 } };
    try {
      const legs = (worn, bag, level) => plan({ weapon: 'practice_sword', pants: worn }, [[bag]], lv1, level);
      const gain = legs('bronze_platelegs', 'aw21_fire_legs', 17);
      if (ops2(gain) !== '{"pants":"aw21_fire_legs"}' || UP.upgradeWords(gain) !== 'Upgrade: Fireproof Legs (\u221210% Fire damage taken)') fails.push('AW-21 fire resistance where fire is dealt reads ' + ops2(gain) + ' / ' + UP.upgradeWords(gain));
      if (Object.keys(legs('bronze_platelegs', 'aw21_fire_legs', 20).ops).length) fails.push('AW-21 fire resistance counts with no fire in range');
      const keep = legs('aw21_fire_legs', 'iron_platelegs', 17);
      if (ops2(keep) !== '{}' || JSON.stringify(keep.choices) !== '[{"slot":"pants","ids":["iron_platelegs"],"keeps":"aw21_fire_legs","lost":[{"resist":"ember","pct":10}],"gain":"+' + d('iron_platelegs', 'bronze_platelegs', 'defB') + ' Heavy Armor"}]'
        || UP.upgradeWords(keep) !== 'No Clear Upgrade: Iron Platelegs adds +' + d('iron_platelegs', 'bronze_platelegs', 'defB') + ' Heavy Armor, Fireproof Legs cuts fire damage by 10%')
        fails.push('AW-21 a worn fire resistance against bigger plain numbers where fire is dealt reads ' + ops2(keep) + ' / ' + JSON.stringify(keep.choices) + ' / ' + UP.upgradeWords(keep));
      const gone = legs('aw21_fire_legs', 'iron_platelegs', 20);
      if (ops2(gone) !== '{"pants":"iron_platelegs"}' || gone.choices.length) fails.push('AW-21 a fire resistance with no fire in range holds the bigger numbers off: ' + ops2(gone) + ' / ' + JSON.stringify(gone.choices));
      /* PHYSICAL, once lane/c-krell-uniques' `physical` key is in the engine's profile (elements.js HERO_RESIST_KEYS): every monster swings, so it counts wherever a ground is in range */
      const EL = await imp('src/data/elements.js');
      if (Array.isArray(EL.HERO_RESIST_KEYS) && EL.HERO_RESIST_KEYS.includes('physical')) {
        IT.aw21_guard_legs = { ...IT.bronze_platelegs, n: 'Banded Test Legs', resistPm: { physical: 30 } };
        if (ops2(legs('bronze_platelegs', 'aw21_guard_legs', 20)) !== '{"pants":"aw21_guard_legs"}') fails.push('AW-21 physical resistance does not count, though every monster swings');
        if (ops2(legs('aw21_guard_legs', 'iron_platelegs', 20)) !== '{}') fails.push('AW-21 a worn physical resistance is traded away for plain numbers');
      }
    } finally { delete IT.aw21_fire_legs; delete IT.aw21_guard_legs; }
  }
  /* A tie between armor weights goes to the weight the hero chose at Tamsin's (playtest 2026-10-29: a tank paid in
     heavy came home from the Thicket with a Bronze Platebody and a Leather Body and wore neither). No weight known, or none of that weight in the bag, for a BARE armor slot: the piece that guards most goes on, so it never waits (played 2026-11-04;
     designer ruling 2b of 2026-11-18 put it back after the 139 audit's B6 took it out). */
  const found = [['bronze_platebody'], ['leather_body'], ['bronze_boots'], ['leather_boots']].map(([id]) => ({ id, qty: 1 }));
  const kit = { weapon: 'practice_sword', shield: 'practice_shield' };
  const tieOf = (prefer) => UP.upgradePlan({ equipment: kit, bag: found, skills: lv1, level: 5, prefer });
  const tieOps = ['', 'heavy', 'medium', 'light'].map((w) => ops2(tieOf(w || null)) + '/' + tieOf(w || null).choices.length).join(' | ');
  if (tieOps !== '{"body":"bronze_platebody","boots":"bronze_boots"}/0 | {"body":"bronze_platebody","boots":"bronze_boots"}/0 | {"body":"leather_body","boots":"leather_boots"}/0 | {"body":"bronze_platebody","boots":"bronze_boots"}/0')
    fails.push('AW-21 the weight chosen at Tamsin\'s settles a tie as ' + tieOps);
  /* THE WEIGHT RULE (designer ruling 2b of 2026-11-18, the full-game audit's A11; it undoes the 139 audit's B6, which made a bare armor slot wait for
     the hero's weight). (1) A BARE armor slot takes the best piece that beats bare, of ANY weight: the Level 1 light Mage holding the Shop's Leather
     Gloves and Bronze Belt and an Apprentice Hat wears the hat AND the gloves (B6 left the gloves bare); the heavy belt costs Magic Accuracy, so it
     stays off either way. A heavy hero's bare belt takes the medium Studded Leather Belt, or the Bronze Belt that beats it. */
  const bagOf = (ids) => ids.map((id) => ({ id, qty: 1 }));
  /* over a practice weapon a tie is broken for the player (played 2026-12-24: "Choose Upgrade" over a Practice Sword at Level 32); over any other it is theirs */
  const blades = (weapon) => { const p = UP.upgradePlan({ equipment: { weapon }, bag: bagOf(['palisade_sword', 'steel_sword', 'iron_sword']), skills: { ...lv1, defense: { level: 50 }, melee: { level: 50 } }, level: 50 });
    return JSON.stringify([p.ops, p.choices.map((c) => c.ids)]); };
  if (blades('practice_sword') !== '[{"weapon":"steel_sword"},[]]' || blades('bronze_sword') !== '[{},[["palisade_sword","steel_sword"]]]') fails.push('AW-21 Equip Upgrades over a Practice Sword puts on ' + blades('practice_sword') + ', over a Bronze Sword ' + blades('bronze_sword'));
  const mage = UP.upgradePlan({ equipment: { weapon: 'practice_wand' }, bag: bagOf(['apprentice_helmet', 'leather_gloves', 'bronze_belt']), skills: lv1, level: 1, prefer: 'light', chosen: 'light' });
  if (ops2(mage) !== '{"gloves":"leather_gloves","helmet":"apprentice_helmet"}' || UP.upgradeWords(mage) !== 'Upgrade: Apprentice Hat (+2 Magic Accuracy) and Leather Gloves (+1 Medium Armor)')
    fails.push('AW-21 the Level 1 light Mage puts on ' + ops2(mage) + ': ' + UP.upgradeWords(mage) + ' (want the hat and the gloves, never the heavy belt)');
  const beltOf = (bag, belt) => ops2(UP.upgradePlan({ equipment: { ...kit, body: 'bronze_platebody', ...(belt ? { belt } : {}) }, bag: bagOf(bag), skills: lv1, level: 15, prefer: 'heavy', chosen: 'heavy' }));
  const belts = [beltOf(['studded_belt']), beltOf(['studded_belt', 'bronze_belt'])];
  if (belts[0] !== '{"belt":"studded_belt"}' || belts[1] !== '{"belt":"bronze_belt"}') fails.push('AW-21 a heavy hero\'s bare belt slot takes ' + JSON.stringify(belts));
  /* (2) A WORN piece off the weight chosen at Tamsin's takes a piece of that weight of the same tier or higher, and the line says what the move gives
     up as well as what it adds: a heavy hero's Leather Gloves (bought at Level 9, worn to 85 in the audit) go for the Bronze Gauntlets. Never a lower
     tier (a worn Studded Leather Belt stays over the Bronze Belt), never the reverse (Bronze Boots stay over Leather Boots), and with no weight chosen
     nothing moves a worn piece to another weight. */
  const heavyIn = (worn, bag, chosen) => UP.upgradePlan({ equipment: { ...kit, body: 'bronze_platebody', ...worn }, bag: bagOf(bag), skills: lv1, level: 9, prefer: 'heavy', chosen });
  const moved = heavyIn({ gloves: 'leather_gloves' }, ['bronze_gauntlets'], 'heavy');
  if (ops2(moved) !== '{"gloves":"bronze_gauntlets"}' || UP.upgradeWords(moved) !== 'Upgrade: Bronze Gauntlets (+1 Heavy Armor, −1 Medium Armor)')
    fails.push('AW-21 a heavy hero\'s worn Leather Gloves with Bronze Gauntlets in the bag: ' + ops2(moved) + ' / ' + UP.upgradeWords(moved));
  const stays = [beltOf(['bronze_belt'], 'studded_belt'), ops2(heavyIn({ boots: 'bronze_boots' }, ['leather_boots'], 'heavy')), ops2(heavyIn({ boots: 'leather_boots' }, ['bronze_boots'], null))];
  if (stays.some((s) => s !== '{}')) fails.push('AW-21 a lower tier, the reverse, or no weight chosen moved a worn piece: ' + JSON.stringify(stays));
  /* ONE PRESS DOES WHAT TWO WOULD: a heavy bow hero's bare boots take the Leather Boots that beat bare, which (2) moves to the Bronze Boots, so the
     press puts the Bronze Boots on at once and the next plan is empty */
  const bow = { weapon: 'practice_bow' };
  const once = UP.upgradePlan({ equipment: bow, bag: bagOf(['leather_boots', 'bronze_boots']), skills: lv1, level: 5, prefer: 'heavy', chosen: 'heavy' });
  const twice = UP.upgradePlan({ equipment: { ...bow, ...once.ops }, bag: bagOf(['leather_boots']), skills: lv1, level: 5, prefer: 'heavy', chosen: 'heavy' });
  if (ops2(once) !== '{"boots":"bronze_boots"}' || ops2(twice) !== '{}' || UP.upgradeWords(once) !== 'Upgrade: Bronze Boots (+2 Heavy Armor)')
    fails.push('AW-21 a heavy bow hero\'s bare boots take ' + ops2(once) + ' (' + UP.upgradeWords(once) + '), then ' + ops2(twice));
  /* NO HERO STAYS BARE FOR WANT OF A CHOICE (played 2026-11-04: Marlow fought a night in nothing over 140 pieces; Sorrel, a hammer, was bare at hour 16): her pick, else what the hero wears most, else its role's. */
  const weightIs = [['medium', { weapon: 'practice_sword', body: 'bronze_platebody' }, 'tank', 'medium'], [null, { weapon: 'practice_sword', body: 'leather_body', boots: 'leather_boots' }, 'tank', 'medium'], [null, kit, 'melee_dps', 'heavy'], [null, kit, 'ranger', 'medium'], [null, kit, 'healer', 'light'], [null, kit, null, null]];
  for (const [chosen, worn, role, want] of weightIs) if (UP.preferredWeight(chosen, worn, role) !== want) fails.push('AW-21 chosen ' + chosen + ', role ' + role + ' prefers ' + UP.preferredWeight(chosen, worn, role) + ', wanted ' + want);
  /* the window reads it: a hammer hero, no pick at Tamsin's, with one of each helmet */
  const { upgradeOf } = await imp('src/shell/widgets/upgrade-line.js');
  const bare = { state: { level_xp: 200 }, level: levelBlock(200), inventory: { bronze_helm: 1, leather_helmet: 1 }, equipment: { weapon: 'practice_club' }, hunt_settings: { preset: 0, role: 'melee_dps', slots: [] }, skills: { melee: { xp: 0, level: 1 }, defense: { xp: 0, level: 1 } } };
  if (upgradeOf({ read: (k) => bare[k] }).ops.helmet !== 'bronze_helm') fails.push('AW-21 a hammer hero with no pick would put on ' + JSON.stringify(upgradeOf({ read: (k) => bare[k] }).ops));
  /* its role's weight settles it, not the piece that guards most: the same hero as a ranger with no weapon on (with one, the weapon's role is the weight: dressWeight) */
  const ranger = { ...bare, equipment: {}, hunt_settings: { preset: 0, role: 'ranger', slots: [] } };
  if (upgradeOf({ read: (k) => ranger[k] }).ops.helmet !== 'leather_helmet') fails.push('AW-21 a ranger with no pick would put on ' + JSON.stringify(upgradeOf({ read: (k) => ranger[k] }).ops));
  /* A HERO IS DRESSED IN ITS ROLE'S WEIGHT WHATEVER TAMSIN PAYS IT IN (every role: Tyler 2026-12-23) (live 2026-12-23: a Level 34 sword and shield with light picked there; the company's Start took off
     the heavy pieces it had put on by hand). The browser's pick and the server's, over one hero's sections: a worn light piece goes for the heavy one, a
     worn heavy one stays, a bare slot with only medium in the bag still takes it (light costs Melee Accuracy, so it never beats bare); with no weapon a worn piece keeps its weight. */
  {
    const { wearInputOf, pickUpgrades } = await imp('src/core/upgrade-pick.js');
    const TANK = { weapon: 'iron_sword', shield: 'ironbound_shield' };
    const wears = (equipment, inventory, weight) => {
      const env = { state: { level_xp: 5045775 }, level: levelBlock(5045775), inventory, equipment, hunt_settings: { preset: 0, role: { iron_sword: equipment.shield ? 'tank' : 'melee_dps', practice_bow: 'ranger', practice_wand: 'mage', practice_staff: 'healer' }[equipment.weapon] || null, slots: [] },
        skills: { melee: { xp: 0, level: 1 }, defense: { xp: 0, level: 1 } }, tally: { held: [], recent: [], order: [], paid_today: 0, per_day: 3, held_max: 3, weight } };
      return ops2(upgradeOf({ read: (k) => env[k] })) + ops2(pickUpgrades(wearInputOf((k) => env[k], 0)));
    };
    const both = (o) => JSON.stringify(o) + JSON.stringify(o), helm = both({ helmet: 'iron_helm' });
    for (const [what, got, want] of [
      ['worn light, heavy in the bag', wears({ ...TANK, helmet: 'adept_helmet' }, { iron_helm: 1 }, 'light'), helm],
      ['worn light, no pick at Tamsin\'s', wears({ ...TANK, helmet: 'adept_helmet' }, { iron_helm: 1 }, null), helm],
      ['worn heavy, light in the bag', wears({ ...TANK, helmet: 'iron_helm' }, { adept_helmet: 1 }, 'light'), both({})],
      ['bare, both in the bag', wears(TANK, { iron_helm: 1, adept_helmet: 1 }, 'light'), helm],
      ['bare, only light in the bag', wears(TANK, { adept_helmet: 1 }, 'light'), both({})],
      ['bare, only medium in the bag', wears(TANK, { studded_helmet: 1 }, 'light'), both({ helmet: 'studded_helmet' })],
      ['no shield, light picked', wears({ weapon: 'iron_sword', helmet: 'iron_helm' }, { adept_helmet: 1 }, 'light'), both({})],
      ['a bow, heavy picked', wears({ weapon: 'practice_bow', helmet: 'iron_helm' }, { studded_helmet: 1 }, 'heavy'), both({ helmet: 'studded_helmet' })],
      ['a wand, heavy picked', wears({ weapon: 'practice_wand', helmet: 'adept_helmet' }, { iron_helm: 1 }, 'heavy'), both({})],
      ['a staff, heavy picked', wears({ weapon: 'practice_staff', helmet: 'iron_helm' }, { adept_helmet: 1 }, 'heavy'), both({ helmet: 'adept_helmet' })],
      ['no weapon, light picked', wears({ helmet: 'iron_helm' }, { adept_helmet: 1 }, 'light'), both({})],
    ]) if (got !== want) fails.push('AW-21 a hero, ' + what + ', puts on ' + got + ', wanted ' + want);
  }
  /* A TIER STEP (designer ruling 2026-10-31, played: Marlow, Level 16 in a full Bronze plate set, wore none of ten Iron
     Platebodies, since each one alone broke the set's +1% critical chance): the next tier of the worn weight goes on, and
     the line names the set bonus it ends. */
  const bronzeSet = { weapon: 'bronze_sword', helmet: 'bronze_helm', body: 'bronze_platebody', pants: 'bronze_platelegs', boots: 'bronze_boots', belt: 'bronze_belt' };
  const stepOf = (equipment, ids) => UP.upgradePlan({ equipment, bag: ids.map((id) => ({ id, qty: 1 })), skills: lv1, level: 16 });
  const step = stepOf(bronzeSet, ['iron_platebody', 'iron_platelegs', 'iron_helm']);
  if (ops2(step) !== '{"body":"iron_platebody","helmet":"iron_helm","pants":"iron_platelegs"}' || !UP.upgradeWords(step).endsWith('Set bonus lost: +1% critical chance'))
    fails.push('AW-21 a full Bronze set at Level 16 would put on ' + ops2(step) + ': ' + UP.upgradeWords(step));
  if (/Set bonus lost/.test(UP.upgradeWords(stepOf({ weapon: 'bronze_sword', body: 'bronze_platebody' }, ['iron_platebody'])))) fails.push('AW-21 a step that ends no set says it ends one');
  /* Plain and Fitted tied: the plain cut goes on over the worn piece too (playtest loop 6, 2026-12-20). */
  const cutBag = (slots) => bagOf(slots.flatMap((id) => [id + '_fitted', id + '_reinforced', id]));
  const tieSaid = UP.upgradeWords(UP.upgradePlan({ equipment: { ...kit, helmet: 'bronze_helm', boots: 'bronze_boots' }, bag: cutBag(['iron_helm', 'iron_boots']), skills: lv1, level: 12, chosen: 'heavy' }));
  if (!/^Upgrade: Iron Helm .* and Iron Boots /.test(tieSaid))
    fails.push('AW-21 a plain and a Fitted piece that both beat the worn one read ' + JSON.stringify(tieSaid));
  /* AN EMPTY SLOT NEVER WAITS FOR A CUT (2026-12-18: every hero's Helmet, Legs and Boots stayed empty for the first day with "Wear upgrades" on, over the plain, Fitted and
     Reinforced pieces in the bag). Bare: the plain one, whatever the bag's order, the higher tier before it, the cut that beats bare where no plain one is held (a Reinforced Bronze Helm costs accuracy, so it is never one). Worn: nothing
     is replaced, the tie above stands. The hero who locked a stack never finds it on, and one listed on the Market is out of the bag (market escrow). */
  {
    const cutPlan = (bag, equipment = {}, more = {}) => UP.upgradePlan({ equipment: { ...kit, ...equipment }, bag, skills: lv1, level: 12, prefer: 'heavy', chosen: null, ...more });
    const legs = ['bronze_helm', 'bronze_platelegs', 'bronze_boots'], want = '{"boots":"bronze_boots","helmet":"bronze_helm","pants":"bronze_platelegs"}';
    for (const bag of [cutBag(legs), cutBag(legs).reverse()]) {
      for (const more of [{}, { chosen: 'heavy' }, { prefer: null }]) {
        const p = cutPlan(bag, {}, more);
        if (ops2(p) !== want || p.choices.length) fails.push('AW-21 an empty Helmet, Legs and Boots over every cut of them wears ' + ops2(p) + ' / ' + JSON.stringify(p.choices));
      }
    }
    if (ops2(cutPlan(cutBag(['bronze_helm', 'iron_helm']))) !== '{"helmet":"iron_helm"}') fails.push('AW-21 an empty Helmet slot over two tiers wears ' + ops2(cutPlan(cutBag(['bronze_helm', 'iron_helm']))));
    if (ops2(cutPlan(bagOf(['bronze_helm_fitted', 'bronze_helm_reinforced']))) !== '{"helmet":"bronze_helm_fitted"}') fails.push('AW-21 an empty Helmet slot over two cuts and no plain one wears ' + ops2(cutPlan(bagOf(['bronze_helm_fitted', 'bronze_helm_reinforced']))));
    /* a ranger's Reinforced leather guards more than the plain one and still ties: plain first */
    const bowCuts = cutPlan(cutBag(['studded_boots']), { weapon: 'practice_bow', shield: undefined }, { prefer: 'medium' });
    if (ops2(bowCuts) !== '{"boots":"studded_boots"}') fails.push('AW-21 a ranger\'s empty Boots slot over every cut wears ' + ops2(bowCuts));
    for (const on of ['bronze_helm', 'bronze_helm_fitted', 'bronze_helm_reinforced']) {
      const p = cutPlan(cutBag(['bronze_helm']), { helmet: on });
      if (ops2(p) !== '{}') fails.push('AW-21 a worn ' + on + ' is replaced by a tie: ' + ops2(p));
    }
    /* the browser's pick and the server's, over one hero's sections: the same pieces, and a locked stack on neither */
    const { wearInputOf, companyWearLines } = await imp('src/core/upgrade-pick.js');   // company-wear.js wearLinesFor, its two calls
    const inventory = Object.fromEntries(cutBag(legs).map((r) => [r.id, 1]));
    const env = (locked) => ({ ok: true, state: { level_xp: 200 }, level: levelBlock(200), inventory, equipment: { weapon: 'practice_club' }, hunt_settings: { preset: 0, role: 'melee_dps', slots: [] },
      skills: { melee: { xp: 0, level: 1 }, defense: { xp: 0, level: 1 } }, bag_rules: { locked, loot: {} } });
    for (const [locked, worn] of [[[], want], [['bronze_helm', 'bronze_boots', 'bronze_boots_fitted', 'bronze_boots_reinforced'], '{"helmet":"bronze_helm_fitted","pants":"bronze_platelegs"}']]) {
      const e = env(locked), page = ops2(upgradeOf({ read: (k) => e[k] }));
      const server = ops2({ ops: Object.fromEntries(companyWearLines([{ slot: 0, input: wearInputOf((k) => e[k], 0) }]).map((l) => [l.equip_slot, l.item])) });
      if (page !== worn || server !== worn) fails.push('AW-21 with ' + (locked.join(', ') || 'nothing') + ' locked the browser wears ' + page + ', the server ' + server + ', want ' + worn);
    }
  }
  /* "Decide once": the shop's section bids only on what the bag holds, so a stack sold since (0 in the bag) is never
     called unsellable (playtest 2026-10-29: the coach rang a Sell its row had switched off). */
  const { planBlock } = await imp('src/shell/loot-dispatch.js');
  const noBid = new Map([['bones', 1]]);
  const planSaid = [planBlock('rat_tail', 'sell', noBid, false), planBlock('rat_tail', 'sell', noBid, true), planBlock('rat_tail', 'sell', noBid),
    planBlock('practice_bow', 'sell', noBid, false)].join('|');
  if (planSaid !== '|The Shop does not buy this item|The Shop does not buy this item|Sell starting kit items from the Inventory') fails.push('AW-21 a loot plan off for a stack not held reads ' + JSON.stringify(planSaid));
  /* AW-70 SELL SPARE GEAR (designer 2026-11-03; optimizer panel, its quit moment: "sell-all, hand-sell 17-20 armor stacks" each return). One sale with its total first: what the hero has outgrown,
     of any weight or family; never what Equip upgrades wants, an empty slot's piece, a higher tier than worn, a Rare, the start kit, or a stack locked or planned Keep or Deposit. */
  const { spareSale } = await imp('src/shell/bag-model.js');
  const FACTS = await imp('src/shell/hunt-ground-facts.js');
  const IRON = { weapon: 'iron_sword', shield: 'ironbound_shield', helmet: 'iron_helm', body: 'iron_platebody', pants: 'iron_platelegs', boots: 'iron_boots', gloves: 'leather_gloves', belt: 'bronze_belt',
    ring1: 'copper_ring', ring2: 'copper_ring', necklace: 'hunter_necklace', earrings: 'copper_studs', cape: 'traveler_cape' };
  const stack = (ids) => ids.map((id) => ({ id, qty: 3 }));
  const bidsOn = (rows) => ({ bids: new Map(rows.map((r) => [r.id, 10])) });
  const rulesAre = (loot, locked) => ({ loot: loot || {}, locked: new Set(locked || []) });
  const spareIds = (rows, worn, rules, o) => spareSale(rows, worn, rules || rulesAre(), bidsOn(rows), { isRare: FACTS.isRareOnly, ...(o || {}) }).lines.map((l) => l.item).sort().join();
  /* (the Iron Helm and the Longbow are Rare somewhere and everyday elsewhere, so they are spare; the Kingstooth drops only as a Rare, so it is not; the Iron Warhammer was that piece until the Glade dropped it hourly, 2026-11-18) */
  const OUTGROWN = ['bronze_helm', 'bronze_platelegs', 'iron_helm', 'studded_helmet', 'adept_pants', 'leather_boots', 'longbow'];
  if (spareIds(stack(OUTGROWN), IRON) !== OUTGROWN.slice().sort().join()) fails.push('AW-70 an Iron hero\'s outgrown stacks read ' + spareIds(stack(OUTGROWN), IRON));
  for (const [what, id, rows, worn, rules, o] of [
    ['a higher tier of another weight', 'boarhide_body', null, IRON],
    ['a higher tier of its own slot', 'steel_platebody', null, IRON],
    ['a piece for an empty slot', 'bronze_helm', null, { ...IRON, helmet: null }],
    ['a Rare', 'houndskin_cloak', null, { ...IRON, cape: 'shadowsilk_cape' }],
    ['a Rare of a lower tier', 'kingstooth', null, { ...IRON, weapon: 'steel_sword' }],
    ['the start kit', 'practice_club', null, IRON],
    ['the Practice Club with Klappa\'s Club in hand', 'practice_club', null, { ...IRON, weapon: 'klappas_club' }],
    ['a locked stack', 'bronze_helm', null, IRON, rulesAre({}, ['bronze_helm'])],
    ['a stack planned Keep', 'bronze_helm', null, IRON, rulesAre({ bronze_helm: 'keep' })],
    ['a stack planned Deposit', 'bronze_helm', null, IRON, rulesAre({ bronze_helm: 'deposit' })],
    ['what Equip upgrades wants', 'bronze_helm', null, IRON, null, { wanted: new Set(['bronze_helm']) }],
    ['a potato, not gear', 'rat_tail', null, IRON],
  ]) if (spareIds(stack([id]), worn, rules, o)) fails.push('AW-70 Sell spare gear would sell ' + what + ': ' + id);
  const clubs = stack(['practice_club', 'klappas_club']);
  const { lootSale } = await imp('src/shell/bag-model.js');
  if (lootSale(clubs, rulesAre(), bidsOn(clubs), null).lines.length) fails.push('AW-70 Sell All junk would sell a club: ' + JSON.stringify(lootSale(clubs, rulesAre(), bidsOn(clubs), null).lines));
  /* KLAPPA'S KLUB IS A DROP (09-crafting 4.18 call 3a: a Gray Wolf Pup's Scarce row, another drops): once outgrown it sells like any spare drop,
     and nothing on a card or a sale says there is only one */
  if (spareIds(stack(['klappas_club']), { ...IRON, weapon: 'iron_warhammer' }) !== 'klappas_club') fails.push('AW-70 an outgrown Klappa\'s Klub is kept from Sell spare gear');
  const saleWords = (await imp('src/shell/item-lore.js')).rareSaleWords;
  if (saleWords([{ item: 'klappas_club', qty: 1 }]) !== '' || saleWords([{ item: 'bronze_helm', qty: 3 }])) fails.push('AW-70 a hand sale of the club says ' + JSON.stringify(saleWords([{ item: 'klappas_club', qty: 1 }])));
  const big = spareSale(stack(Array.from({ length: 70 }, () => 'bronze_helm')), IRON, rulesAre(), { bids: new Map([['bronze_helm', 10]]) }, {});
  if (big.lines.length !== 64 || big.total !== 64 * 3 * 10 || big.more !== 6 || big.capped) fails.push('AW-70 past the engine\'s 64 lines a sale reads ' + big.lines.length + ' lines, ' + big.total + ' gp, ' + big.more + ' more, capped ' + big.capped);
  /* AW-70b BULK SALES OF A BIG BAG (audit F18, 2026-11-15: a Level 60 bag of 145 outgrown stacks; replayed on the local world 11-16: Sell spare gear
     left 41 Rare stacks, a press each, and the bag's "Sell All gear" or a 95-stack selection sent 95 lines, which the engine's 64 refuse, so nothing sold).
     Every bulk sale the bag sends carries at most 64 lines and says how many are left; "Select outgrown" selects the outgrown gear, Rares in (the
     player sees the selection and confirms it), never a locked stack, a higher tier, what Equip upgrades wants or the start kit. */
  {
    const { sellPlan: plan70, outgrownIds, upgradeWanted } = await imp('src/shell/bag-model.js');
    const { edgeBody } = await imp('src/session/edge-intents.js');
    const many = Object.keys((await imp('src/data/items.js')).ITEMS).filter((id) => /^[a-z0-9_]+$/.test(id)).slice(0, 95).map((id) => ({ id, qty: 2 }));
    const p95 = plan70(many, many.map((r) => r.id), { bids: new Map(many.map((r) => [r.id, 7])) });
    if (p95.lines.length !== 64 || p95.more !== 31 || p95.total !== 64 * 2 * 7) fails.push('AW-70b a 95-stack sale reads ' + p95.lines.length + ' lines, ' + p95.more + ' more, ' + p95.total + ' gp');
    if (!edgeBody(0, 'vendor_sell_many', { lines: p95.lines }, '00000000-0000-4000-8000-000000000000')) fails.push('AW-70b a 95-stack bag sale builds no engine ask (nothing would sell)');
    const TROLL = { ...IRON, cape: 'shadowsilk_cape' };   // a tier-5 cape worn (the Trollhide Cape was cut, 28-named-pieces.md)
    const outRows = stack(['houndskin_cloak', 'bronze_helm', 'steel_platebody', 'practice_club', 'kingstooth']);
    const picked = outgrownIds(outRows, { ...TROLL, weapon: 'steel_sword' }, rulesAre(), { wanted: upgradeWanted({ picks: [], choices: [] }) }).sort().join();
    if (picked !== 'bronze_helm,houndskin_cloak,kingstooth') fails.push('AW-70b Select outgrown picks ' + picked + ', want bronze_helm,houndskin_cloak,kingstooth');
    if (spareIds(outRows, { ...TROLL, weapon: 'steel_sword' }) !== 'bronze_helm') fails.push('AW-70b Sell spare gear now sells a Rare: ' + spareIds(outRows, { ...TROLL, weapon: 'steel_sword' }));
    const wantedUp = upgradeWanted({ picks: [{ id: 'bronze_helm' }], choices: [{ ids: ['houndskin_cloak'] }] });
    if (outgrownIds(outRows, { ...TROLL, weapon: 'steel_sword' }, rulesAre(), { wanted: wantedUp }).join() !== 'kingstooth') fails.push('AW-70b Select outgrown takes what Equip upgrades wants');
    const SEL = await imp('src/shell/windows/inventory/selection.js');
    const scO = { sel: new Set(['rat_tail']), anchor: 'rat_tail', base: new Set(), cursor: null };
    SEL.selectOutgrown(scO, ['bronze_helm', 'houndskin_cloak', 'iron_warhammer'], new Set(['iron_warhammer']));
    if ([...scO.sel].sort().join() !== 'bronze_helm,houndskin_cloak') fails.push('AW-70b Select outgrown leaves the selection ' + [...scO.sel].sort().join() + ' (a locked stack in, or the old one kept)');
    const ST = await imp('src/shell/windows/inventory/state.js');
    const words = ST.confirmWords({}, { empty: false, plan: { ...p95, lines: Array.from({ length: 63 }, () => ({ item: 'bronze_helm', qty: 1 })).concat([{ item: 'houndskin_cloak', qty: 1 }]), kept: [], unpriced: [] } }).join(' | ');
    if (!/Remaining: 31 stacks/.test(words) || !/Rare Drops: 1\b/.test(words)) fails.push('AW-70b the bag\'s confirmation reads ' + JSON.stringify(words) + ' (want Remaining: 31 stacks and Rare Drops: 1)');
    /* THE CATEGORY'S SELL ALL (club playthrough 2026-12-18: "Sell all gear" offered the Bronze Helm the same tab called an upgrade): the press
       names every gear stack shown but what Equip upgrades wants, and says the stacks the shop prices nothing in plain grammar */
    {
      const { actInventory } = await imp('src/shell/windows/inventory/actions.js');
      const env = { inventory: { bronze_helm: 1, bronze_platelegs: 2 }, equipment: { ...IRON, helmet: null }, shop: { offers: [], bids: { bronze_helm: 10, bronze_platelegs: 10 } }, state: { gold: 5 } };
      const cs = { read: (k) => env[k], record: { residue: { bagView: { cat: 'gear', sort: 'type' } } } };
      const want = ST.stateOf({ character: cs }).upgrade.picks.map((p) => p.id).join();
      if (want !== 'bronze_helm') fails.push('AW-70b CONTROL: Equip upgrades wants ' + want + ', not the Bronze Helm');
      actInventory({ character: cs }, {}, 'sell-cat', { type: 'click' }, null, () => {});
      const ask = ST.scratchOf(cs).confirm, sold = ask && ask.plan.lines.map((l) => l.item).join();
      if (sold !== 'bronze_platelegs') fails.push('AW-70b Sell All gear would sell ' + sold + ', want bronze_platelegs (the Bronze Helm is an upgrade)');
      /* A MATE'S UPGRADE STAYS TOO (blind player 2026-12-22: Select outgrown picked two teammates' upgrades): with a hero of the company in no
         platelegs, neither the category's Sell All nor Select outgrown takes the Bronze Platelegs; alone, both do */
      const mateEnv = { equipment: { weapon: 'bronze_sword' }, level: { xp: 1, level: 20, into: 0, need: 100 }, skills: {}, name: 'Wren' };
      const mate = { slot: 1, status: 'ready', read: (k) => mateEnv[k], record: { residue: {} } };
      const lone = ST.stateOf({ character: cs }), four = ST.stateOf({ character: cs, peers: () => [cs, mate] });
      if (lone.outgrown.join() !== 'bronze_platelegs' || ST.sellCatIds(lone).join() !== 'bronze_platelegs') fails.push('AW-70b CONTROL: alone, the bulk presses take ' + JSON.stringify([lone.outgrown, ST.sellCatIds(lone)]));
      if (four.outgrown.length || ST.sellCatIds(four).length) fails.push('AW-70b a mate\'s upgrade is taken in bulk: ' + JSON.stringify([four.outgrown, ST.sellCatIds(four)]));
      const unpriced = (n) => ST.confirmWords({}, { empty: false, plan: { lines: [{ item: 'bronze_helm', qty: 1 }], kept: [], short: [], unpriced: Array(n).fill('x') } })[1];
      if (unpriced(1) !== '1 stack has no shop price and stays.' || unpriced(8) !== '8 stacks have no shop price and stay.') fails.push('AW-70b the unpriced stacks read ' + JSON.stringify([unpriced(1), unpriced(8)]));
    }
  }
  /* AW-70c A CHEST'S FIND IS SOLD BY HAND (town review 2026-12-23 T147: Sell Spare Gear sold a Lamplighter's Wand out of a Bronze Key for 57 gp; no
     monster drops one, so it read as no Rare). Every Burning Tower weapon, Catacombs piece and world-boss piece stays out of every bulk sale, on a hero who has
     outgrown them all: Sell Spare Gear (loot-for.js spareOf: the Shop, the end card), Select Outgrown and the category's Sell All. A Bronze Helm beside them goes. */
  {
    const { ITEMS } = await imp('src/data/items.js'), { outgrownIds, kindOf } = await imp('src/shell/bag-model.js'), { spareOf } = await imp('src/shell/loot-for.js');
    const ST = await imp('src/shell/windows/inventory/state.js');
    const finds = Object.keys(ITEMS).filter((id) => kindOf(id) === 'gear' && (ITEMS[id].towerKey || ITEMS[id].catacombTier || ITEMS[id].event));
    const has = (k) => finds.filter((id) => ITEMS[id][k]).length;
    if (has('towerKey') < 28 || has('catacombTier') < 24 || !finds.includes('lamplighters_wand')) fails.push('AW-70c CONTROL: ' + has('towerKey') + ' Tower and ' + has('catacombTier') + ' Catacombs pieces are read');
    /* the tier above every find in each slot they go in, so nothing of theirs is an upgrade */
    const over = (slot) => Object.keys(ITEMS).filter((id) => ITEMS[id].slot === slot && ITEMS[id].tier > 7 && !finds.includes(id)).sort((x, y) => (ITEMS[y].iL || 0) - (ITEMS[x].iL || 0))[0];
    const worn = { ...IRON, weapon: over('weapon') || 'ember_sword', helmet: over('helmet') || 'dawn_helm', boots: over('boots') || 'dawn_boots', cape: over('cape') || 'shadowsilk_cape' };
    const rowsT = stack(finds.concat('bronze_helm')), bid = Object.fromEntries(rowsT.map((r) => [r.id, 10]));
    const envT = { inventory: Object.fromEntries(rowsT.map((r) => [r.id, r.qty])), equipment: worn, level: { xp: 1, level: 120, into: 0, need: 100 }, skills: {}, shop: { offers: [], bids: bid }, state: { gold: 5 } };
    const csT = { slot: 0, status: 'ready', read: (k) => envT[k], record: { residue: { bagView: { cat: 'gear', sort: 'type' } } } };
    const st = ST.stateOf({ character: csT });
    for (const [what, ids] of [['Sell Spare Gear', spareOf(csT, rowsT, rulesAre(), bidsOn(rowsT), [csT]).lines.map((l) => l.item)], ['Select Outgrown', st.outgrown], ['Select Outgrown on its own', outgrownIds(rowsT, worn, rulesAre(), {})],
      ['the category\'s Sell All', ST.sellCatIds(st)]]) if (ids.join() !== 'bronze_helm') fails.push('AW-70c ' + what + ' takes ' + (ids.length ? ids.slice(0, 4).join() + ' (' + ids.length + ')' : 'nothing') + ', want the Bronze Helm alone');
  }
  /* AW-65 CARRY IN (Tyler 2026-11-02, "Yes, add a press"; Andy: supplies that reached the bag mid-hunt sat unused): while the
     hunt runs and is not on its way home, every hunt supply in the BAG is a row with the server's two counts, what the bar
     spends first (a rune spell spends every tier of its family); never gear or loot; none in town, on the way home or once it
     ended. A struck slot whose stock waits in the bag says so and that a press on the slot carries it in. */
  {
    const { carryRows, carryFor, carryWords, huntSupplyRows } = await imp('src/shell/carry-in.js');
    const { reasonOf } = await imp('src/shell/action-facts.js');
    const spell = { action: { type: 'ability', id: 'fireball' }, conditions: [], join: 'and', usable: false };
    const bar = [Object.assign(slot('consume', 'cooked_shrimp', 0), { usable: false, why: 'none_left' }), spell];
    const BAG = { rat_tail: 9, bronze_sword: 1, cooked_trout: 300, cooked_shrimp: 40, scored_fire_rune: 2, chalked_fire_rune: 12 };
    const hunting = (session, inv = BAG) => sess({ hunt_settings: { preset: 0, presets: [], slots: bar, store: STORE, discipline: 'destruction' }, inventory: inv,
      hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: false, session } });
    const open = { bag: [{ item: 'cooked_trout', left: 5, loaded: 5 }, { item: 'cooked_shrimp', left: 0, loaded: 3 }] };
    const said = (rows) => (rows ? rows.map((r) => r.id + ':' + r.have + '/' + r.inHunt + (r.named ? '*' : '')).join(' ') : String(rows));
    const want65 = 'cooked_shrimp:40/0* chalked_fire_rune:12/0* scored_fire_rune:2/0* cooked_trout:300/5';
    if (said(carryRows(hunting(open))) !== want65) fails.push('AW-65 a running hunt offers ' + said(carryRows(hunting(open))) + ', want ' + want65);
    for (const [what, cs] of [['in town', sess({ inventory: BAG })], ['on the way home', hunting(Object.assign({ leave_at: '2026-11-02T12:00:00Z' }, open))],
      ['once it ended', sess({ inventory: BAG, hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: true, session: open } })], ['with no session read', hunting(undefined)]]) {
      if (carryRows(cs) !== null) fails.push('AW-65 ' + what + ' a hunt offers to carry ' + said(carryRows(cs)));
    }
    const fire = carryFor(hunting(open), spell.action);
    if (said(fire) !== 'chalked_fire_rune:12/0* scored_fire_rune:2/0*') fails.push('AW-65 Fireball\'s slot offers ' + said(fire));
    /* the bar's "loaded" shot spends the WORN ammo (the server's equipment): its stack in the bag is the slot's to carry */
    const loaded = { type: 'attack_with_item', id: 'loaded' };
    const ranger = sess({ hunt_settings: { preset: 0, presets: [], role: 'ranger', slots: [{ action: loaded, conditions: [], join: 'and', usable: true }], store: STORE },
      equipment: { weapon: 'willow_longbow', ammo: 'steel_arrows' }, inventory: { steel_arrows: 500, iron_arrows: 9 },
      hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: false, session: { bag: [] } } });
    if (said(carryFor(ranger, loaded)) !== 'steel_arrows:500/0*' || said(carryRows(ranger)) !== 'steel_arrows:500/0* iron_arrows:9/0')
      fails.push('AW-65 the loaded shot on Steel Arrows offers ' + said(carryFor(ranger, loaded)) + ' of ' + said(carryRows(ranger)));
    /* OFF MEANS OFF in Hunt Supplies too: Cooked Shrimp's own slot is Off and only the Shop's is On, so the bar eats none of it, with some left in the bag or none */
    const twoSlots = [slot('consume', 'salted_shrimp', 0), Object.assign(slot('consume', 'cooked_shrimp', 1), { enabled: false })];
    const spent = [3, 0].map((n) => huntSupplyRows(sess({ hunt_settings: { preset: 0, presets: [], slots: twoSlots, store: STORE }, inventory: n ? { cooked_shrimp: n } : {},
      hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: false, session: { bag: [{ item: 'cooked_shrimp', left: 5, loaded: 5 }] } } })).map((r) => r.id + ':' + r.named).join());
    if (spent.join(' ') !== 'cooked_shrimp:false cooked_shrimp:false') fails.push('AW-65 Hunt Supplies on an Off slot reads ' + spent.join(' then ') + ' as the bag empties');
    if (carryWords({ max: 40 }) !== 'Carry 40 into this hunt' || carryWords({ max: 100000 }) !== 'Carry 100,000 into this hunt') fails.push('AW-65 the press reads ' + carryWords({ max: 40 }));
    const big = carryRows(hunting(open, { cooked_shrimp: 250000 }));
    if (!big || big[0].max !== 100000 || big[0].have !== 250000) fails.push('AW-65 a stack past one carry offers ' + JSON.stringify(big));
    const pack = carryRows(hunting(open));
    const food = reasonOf(bar[0], { slots: bar, store: STORE }, [], null, null, null, pack);
    if (!food || !food.strike || food.text !== 'None in this hunt. Cooked Shrimp ×40 in your Inventory. Press to bring them on the hunt.') fails.push('AW-65 the struck food slot reads ' + JSON.stringify(food));
    const rune = reasonOf(spell, { slots: bar, store: STORE, discipline: 'destruction', supplySource: 'mine', onEmpty: 'end' }, [], null, null, null, pack);
    if (!rune || rune.text !== 'No Fire rune in this hunt. 14 in your Inventory. Press to bring them on the hunt.') fails.push('AW-65 the struck rune spell reads ' + JSON.stringify(rune));
    /* RUNE-TRUTH (2027-02-21-hunt-carry-in.sql): the server struck a spell whose runes are all above the hero's level: the slot says that, not "the server says". */
    const locked = reasonOf({ ...spell, usable: false, why: 'rune_level' }, { slots: bar, store: STORE, discipline: 'destruction', supplySource: 'mine', onEmpty: 'end' }, [{ id: 'graven_fire_rune', qty: 2 }], null, null, null, null);
    if (!locked || locked.code !== 'rune_level' || !locked.strike || !/^You can't cast Fire runes yet\. Carry a lower tier\.$/.test(locked.text)) fails.push('AW-65 a spell whose runes are above the level reads ' + JSON.stringify(locked));
    /* THE RUNE LADDER (2027-03-08-rune-ladder-slots.sql): a store rune above the hero's level says which rune and what it needs, not "the server says". */
    const SCORED = STORE.concat([{ ...STORE.find((r) => r.id === 'plain_fire_rune'), id: 'plain_scored_fire_rune', partner: 'scored_fire_rune', price: 8 }]);
    const over = reasonOf({ ...spell, action: { ...spell.action, store: 'plain_scored_fire_rune' }, usable: false, why: 'store_level' }, { slots: bar, store: SCORED, discipline: 'destruction', supplySource: 'mine', onEmpty: 'switch' }, [], null, null, { magic: { xp: 1, level: SCORED_MAGIC - 1 } }, null);
    if (!over || over.code !== 'store_level' || !over.strike || !new RegExp('^Scored Fire Rune requires Magic ' + SCORED_MAGIC + '\\. Pick a lower rune').test(over.text)) fails.push('AW-65 a store rune above the level reads ' + JSON.stringify(over));
    /* ...and a slot the server calls ready is not struck by the browser, whatever the backpack says (the hunt bag holds its runes). */
    const ready = reasonOf({ ...spell, usable: true }, { slots: bar, store: STORE, discipline: 'destruction', supplySource: 'mine', onEmpty: 'end' }, [{ id: 'chalked_fire_rune', qty: 2 }], null, null, null, []);
    if (ready) fails.push('AW-65 a spell with runes in the hunt bag and none in the backpack reads ' + JSON.stringify(ready));
    /* A SHOT WAITING FOR ITS LEVEL, its stack in the backpack (lane/b-rulings-1102's wait meets the press): the press still carries it,
       every carry line says it can't be shot yet, and the bar's reason stays the wait: it never offers the carry as what makes the slot fire. */
    const waitSlot = { action: { type: 'attack_with_item', id: 'mithril_arrows' }, conditions: [], join: 'and', usable: true };
    const archer = (lv) => sess({ hunt_settings: { preset: 0, presets: [], role: 'ranger', slots: [waitSlot], store: STORE }, skills: { ranged: { xp: 1, level: lv } },
      equipment: { weapon: 'willow_longbow' }, inventory: { mithril_arrows: 40 }, hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: false, session: { bag: [] } } });
    const shotSet = { slots: [waitSlot], store: STORE, role: 'ranger', supplySource: 'mine', onEmpty: 'end' };
    const [under] = carryFor(archer(UNDER), waitSlot.action) || [];
    if (!under || under.id !== 'mithril_arrows' || under.max !== 40 || under.wait !== 'Requires Ranged ' + MITH + ', now ' + UNDER) fails.push('AW-65 a shot waiting for its level offers ' + JSON.stringify(under));
    const waits = reasonOf(waitSlot, shotSet, [], null, null, { ranged: { xp: 1, level: UNDER } }, carryRows(archer(UNDER)));
    if (!waits || waits.code !== 'skill' || !waits.strike || waits.text !== 'Requires Ranged ' + MITH + ', now ' + UNDER + '. Your next ammo fires until then.') fails.push('AW-65 a waiting shot with its stack in the backpack reads ' + JSON.stringify(waits));
    const [atLevel] = carryFor(archer(MITH), waitSlot.action) || [];
    if (!atLevel || atLevel.wait !== null) fails.push('AW-65 a shot at its level still says it waits: ' + JSON.stringify(atLevel));
    const woke = reasonOf(waitSlot, shotSet, [], null, null, { ranged: { xp: 1, level: MITH } }, carryRows(archer(MITH)));
    if (!woke || woke.code !== 'stock' || woke.text !== 'None in this hunt. Mithril Arrows ×40 in your Inventory. Press to bring them on the hunt.') fails.push('AW-65 at its level the shot in the backpack reads ' + JSON.stringify(woke));
    const none = reasonOf(bar[0], { slots: bar, store: STORE }, [], null, null, null, null);
    if (!none || none.text !== 'You\'re out of Cooked Shrimp. Your next food or drink slot takes over.') fails.push('AW-65 with nothing in the bag the food slot reads ' + JSON.stringify(none));
  }
  return fails;
}

/* AW-60 AN ITEM TELLS THE TRUTH (blind crafting panel, 2026-11-01), over the src at `base` so the `item truth:` mutants judge a planted
   copy. Every rule that can be a loop over the catalogue is one: a new row is held to it with nothing to edit here. */
async function itemTruthRules(base) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const { ITEMS } = await imp('src/data/items.js');
  const { DRINK_ITEMS } = await imp('src/data/drinks.js');
  const { usesOf, sourcesOf, kindWords, saleWords, wherePlaces } = await imp('src/shell/item-lore.js');
  const whereToGet = (id) => wherePlaces(id).map((x) => x.words).join(' · ');
  const { kindOf, lootToSell, lootSale, lootKept, upgradeNeeds, isStartKit } = await imp('src/shell/bag-model.js');
  const { notListableWords, keptWords, keptWhy } = await imp('src/shell/market-words.js');
  const { beforeLines } = await imp('src/shell/hunt-go.js');
  const { nextUnlock } = await imp('src/data/skill-unlocks.js');
  const { ITEM_DESC } = await imp('src/data/item-descriptions.js');
  /* THE LOOP (the whetstone's "Fired from a bow"): every row's Used for and its header, by what the row is. */
  for (const id of [...Object.keys(ITEMS), ...Object.keys(DRINK_ITEMS)]) {
    const it = ITEMS[id] || DRINK_ITEMS[id], uses = usesOf(id), said = uses.join('. '), srcs = sourcesOf(id).join('. ');
    if (!uses.length || /undefined|NaN/.test(said + srcs + kindWords(id))) fails.push('AW-60 ' + id + ' reads ' + JSON.stringify([kindWords(id), srcs, said]));
    if (/Fired from/.test(said) && !(it.slot === 'ammo' && it.reqSkill === 'ranged')) fails.push('AW-60 ' + id + ' says it is fired from a bow: ' + said);
    if (it.slot === 'ammo' && it.reqSkill === 'ranged' && !(it.firedBy === 'crossbow' ? /Crossbow ammo/ : /Bow ammo/).test(said)) fails.push('AW-60 the shot ' + id + ' reads ' + said);
    if (it.slot === 'ammo' && it.reqSkill === 'melee' && !/sharpens a melee weapon, wears out every \d+ swings/.test(said)) fails.push('AW-60 the whetstone ' + id + ' reads ' + said);
    if (it.slot === 'ammo' && it.reqSkill === 'magic' && !/^Rune/.test(kindWords(id))) fails.push('AW-60 the rune ' + id + ' is headed ' + kindWords(id));
    if (/Sell it at the shop/.test(said) && !(Number(it.v) > 0)) fails.push('AW-60 ' + id + ' says to sell it, and the shop bids nothing on it');
    if (it.seed && !/Plant it on the Farm/.test(said)) fails.push('AW-60 the seed ' + id + ' reads ' + said);
    /* a training item is opened in Training (its skill and hours, the row's own), never "sell it" (lane/c-training-gear-arm read it so) */
    if (it.type === 'training' && (said !== 'Open in Training: ' + it.training.hours + 'h of 300% ' + ({ melee: 'Melee', ranged: 'Ranged', magic: 'Magic', defense: 'Defense' })[it.training.skill] + ' XP' || kindWords(id) !== 'Training Item')) fails.push('AW-60 the training item ' + id + ' reads ' + JSON.stringify([kindWords(id), said]));
    if (kindWords(id) === 'Junk' && /(Made|Gathered|Grown) with/.test(srcs)) fails.push('AW-60 ' + id + ' is headed Junk and reads ' + srcs);
    if (kindWords(id) === 'Junk' && /^Used in /.test(said)) fails.push('AW-60 ' + id + ' is headed Junk and reads ' + said);
    /* who buys it: the row's book value, and for the starting kit, which the market won't list, the Shop's own bid (its food has none) */
    const sale = saleWords(id), kept = isStartKit(id) && !(vendorPriceOf(ITEMS, id) > 0);
    if ((kept || !(Number(it.v) > 0)) !== /^Cannot Be Sold/.test(sale) && !it.bop) fails.push('AW-60 ' + id + ' (book ' + it.v + ') says of its buyers: ' + JSON.stringify(sale));
    if (Number(it.v) > 0 && !it.bop && (isStartKit(id) && !kept) !== /^Shop Only/.test(sale)) fails.push('AW-60 ' + id + ' (kit ' + isStartKit(id) + ') says of its buyers: ' + JSON.stringify(sale));
  }
  /* Bug 7 and worse: what a hero makes or gathers is a material, whoever else drops it. */
  const { jobRecipes } = await imp('src/core/trades.js');
  const made = [...new Set(jobRecipes().filter((j) => j.stage !== 'make' && j.trade !== 'fishing' && j.trade !== 'farming').map((j) => j.face))];
  if (made.length < 12) fails.push('AW-60 CONTROL only ' + made.length + ' gathered or refined goods');
  for (const id of made) if (kindWords(id) !== 'Material') fails.push('AW-60 ' + id + ' is headed ' + kindWords(id));
  /* a tool and a fitting are headed as what they are (played 2026-12-23: the Copper Gauge read Material), and so are two of them */
  for (const [id, head] of [['kitchen_knife', 'Tool'], ['buckled_grip', 'Tool Fitting'], ['copper_gauge', 'Tool Fitting'], ['marking_brush', 'Tool Fitting']]) if (kindWords(id) !== head) fails.push('AW-60 ' + id + ' is headed ' + kindWords(id));
  /* SELL ALL LOOT: Slime Gel at Crafting 1 with deed III next (Timber Beam -> Slime Gel); Timber Beam itself; the next deed's Silk Thread. */
  const skills = { crafting: { xp: 0, level: 1 }, smithing: { xp: 0, level: 1 } };
  const bag = ['big_bones', 'silk_thread', 'iron_bar', 'iron_ore', 'copper_ore', 'normal_log', 'rat_tail', 'bat_wing'].map((id) => ({ id, qty: 5 }));
  const step = (items) => ({ gold: 1, items: items.map((id) => ({ id, qty: 1 })) });
  const manor = { tier: 2, rooms: [], tiers: [{ tier: 1, owned: true, ...step([]) }, { tier: 2, owned: true, ...step([]) }, { tier: 3, owned: false, ...step(['iron_ore', 'silk_thread', 'timber_beam', 'iron_fitting', 'willow_plank']) }] };
  const needs = upgradeNeeds(manor, null);
  const sold = lootToSell(bag, needs);
  if (sold.includes('big_bones') || sold.includes('iron_bar') || sold.includes('iron_ore') || !sold.includes('rat_tail')) fails.push('AW-60 with deed III next, Sell All junk sells ' + sold.join(', '));
  if (lootToSell(bag, upgradeNeeds({ tier: 5, rooms: [], tiers: [{ tier: 5, owned: true, ...step([]) }] }, null)).includes('big_bones')) fails.push('AW-60 Sell All junk sells Big Bones, a Material, once the House stops asking');
  if (lootToSell(bag, upgradeNeeds(null, null)).includes('big_bones')) fails.push('AW-60 a House not yet read sells a recipe\'s material on a guess');
  /* the House's own word keeps even Junk: a next step the server prices names it (its catalogue can run ahead of this client's) */
  const asked = upgradeNeeds({ tier: 1, rooms: [], tiers: [{ tier: 2, owned: false, ...step(['rat_tail']) }] }, null);
  if (lootToSell(bag, asked).includes('rat_tail')) fails.push('AW-60 Sell All junk sells the Rat Tail the House\'s next step names');
  const roomed = upgradeNeeds({ tier: 2, tiers: [], rooms: [{ opens: 2, next: { need: 2, ...step(['bat_wing']) } }, { opens: 3, next: { need: 3, ...step(['rat_tail']) } }] }, { next: { canBuild: true, ...step(['venom_sac']) } });
  if (!roomed.has('bat_wing') || !roomed.has('venom_sac') || roomed.has('rat_tail')) fails.push('AW-60 upgradeNeeds reads rooms and chests as ' + [...roomed].join(', '));
  const bids = new Map(bag.map((r) => [r.id, 2]));
  const shop = { bids };
  const onePress = lootSale(bag, { locked: new Set() }, shop, needs);
  const kept = lootKept(bag, { locked: new Set() }, shop, needs);
  if (onePress.lines.some((l) => l.item === 'big_bones') || !kept.ids.includes('big_bones')) fails.push('AW-60 the button sells ' + JSON.stringify(onePress.lines) + ' and says it keeps ' + kept.ids.join());
  /* A KEY IS NEVER JUNK (lane/a-key-never-junk, 2026-11-20): the Hall Key opens Krell's Hold (`opens`), and nothing at a bench spends it, so
     kindOf filed it as Junk and Sell All junk sold it. Every row that opens something, from the catalogue: no bulk sale takes one. */
  const keys = Object.keys(ITEMS).filter((id) => ITEMS[id].opens);
  if (!keys.includes('hall_key')) fails.push('AW-60 CONTROL the Hall Key is no row that opens a hall: ' + keys.join());
  const keyBag = keys.map((id) => ({ id, qty: 1 })).concat([{ id: 'rat_tail', qty: 5 }]);
  const keySale = lootSale(keyBag, { locked: new Set() }, { bids: new Map(keyBag.map((r) => [r.id, 400])) }, null).lines.map((l) => l.item);
  if (keys.some((id) => kindOf(id) === 'junk') || keySale.some((id) => keys.includes(id)) || !keySale.includes('rat_tail')) fails.push('AW-60 Sell All junk sells a key: ' + JSON.stringify({ keySale, kinds: keys.map((id) => [id, kindOf(id)]) }));
  /* (TOOLS, the gathering tools' line and what moving one away does, retired with the gathering tools: 09-crafting 4.17) */
  /* A SHORTAGE SAYS WHERE IT COMES FROM: a job's trade and the Level that opens it (09 4.17: every made and gathered good is a job's) */
  if (whereToGet('copper_ore') !== 'Gathered with Mining') fails.push('AW-60 a level 1 node\'s source sends a hero to its goblins too: ' + whereToGet('copper_ore'));
  if (whereToGet('normal_plank') !== 'Made with Woodcrafting') fails.push('AW-60 a level 1 job\'s source reads ' + whereToGet('normal_plank'));
  if (!/^Made with Smithing \d+ · Dropped by /.test(whereToGet('iron_bar'))) fails.push('AW-60 the Iron Bar\'s source reads ' + whereToGet('iron_bar'));
  if (!wherePlaces('iron_bar').some((x) => x.place && x.place.kind === 'job' && x.place.job === 'bar_b1')) fails.push('AW-60 the Iron Bar\'s source links ' + JSON.stringify(wherePlaces('iron_bar')));
  if (!/Farming \d+ · Dropped by .* at Mill Cellar/.test(whereToGet('wheat'))) fails.push('AW-60 Wheat\'s source reads ' + whereToGet('wheat'));
  /* THE WEIGHHOUSE SAYS WHY, by the server's reason. */
  if (!/starting kit/.test(notListableWords('start_kit')) || !/own use only/.test(notListableWords('no_value')) || !/own use only/.test(notListableWords('no_shop_price'))) fails.push('AW-60 the Weighhouse says ' + notListableWords('start_kit') + ' / ' + notListableWords('no_value'));
  const keptRows = [{ name: 'Cooked Shrimp', why: 'start_kit' }, { name: 'Chalked Earth Rune', why: 'no_value' }, { name: 'Bronze Arrows', why: 'no_value' }];
  const keptLine = keptWords(keptRows), keptSaid = keptWhy(keptRows);
  if (keptLine !== 'Not Tradeable: 3 Stacks') fails.push('AW-60 the Sell tab says ' + keptLine);
  if (!/^Cooked Shrimp: starting kit\. Chalked Earth Rune and Bronze Arrows: not bought by the shop/.test(keptSaid)) fails.push('AW-60 the Sell tab\'s hover says ' + keptSaid);
  /* "... has not priced this yet" reads as an unfinished game: nowhere in the client. */
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'vendor' ? [] : walk(join(d, e.name))) : e.name.endsWith('.js') ? [join(d, e.name)] : []));
  for (const f of walk(join(base, 'src'))) if (/has not priced this yet/.test(readFileSync(f, 'utf8'))) fails.push('AW-60 ' + f.slice(base.length) + ' still says "has not priced this yet"');
  /* BUG 10: a slot spends ONE item and its own version, so any other own food goes unused: Before you go says so, beside what the bar will do. */
  const slot = (id) => ({ action: { type: 'consume', id }, conditions: [], join: 'and', usable: true });
  const STORE = FIXTURE.hunt_settings.store;
  const sess = (slots, inv) => { const e = { hunt_settings: { preset: 0, presets: [], slots, store: STORE }, state: { gold: 500 }, inventory: inv, stamina: { ms: 28800000, at: '2026-10-22T00:00:00Z', max_ms: 28800000 }, equipment: { weapon: 'practice_sword' } }; return { read: (k) => e[k] }; };
  const lines = (cs) => beforeLines(cs).map((l) => l.text).join(' | ');
  const starter = [slot('cooked_shrimp'), slot('salted_shrimp'), slot('thin_turnip_juice')];
  const unused = lines(sess(starter, { carrot_juice: 78, cooked_trout: 112, cooked_shrimp: 34 }));
  if (!unused.includes('Not on the Action Bar: Carrot Juice ×78') || !unused.includes('Not on the Action Bar: Cooked Trout ×112')) fails.push('AW-60 Before you go, own stock unused: ' + unused);
  /* a Shop drink's slot spends the hero's own version: never said unused, and nothing to put on the bar */
  const twin = sess(starter, { turnip_juice: 78, cooked_shrimp: 34 });
  if (/Nothing uses /.test(lines(twin)) || beforeLines(twin).some((l) => l.bar)) fails.push('AW-60 Before you go, juice under the Shop\'s: ' + lines(twin));
  const named = lines(sess([slot('cooked_shrimp'), slot('turnip_juice')], { turnip_juice: 78, cooked_shrimp: 34 }));
  if (/Nothing uses /.test(named) || !named.includes('Drink: 78 Turnip Juice')) fails.push('AW-60 Before you go, own juice on the bar: ' + named);
  const noDrink = lines(sess([slot('cooked_shrimp')], { turnip_juice: 78, cooked_shrimp: 34 }));
  if (!noDrink.includes('Drink: none on the Action Bar. Not on the Action Bar: Turnip Juice ×78')) fails.push('AW-60 Before you go, no drink slot: ' + noDrink);
  /* ...AND IN STORAGE, where a job's goods land and a start draws what the bar spends (playtest loop 12: 1,460 juice there, the store's bought) */
  const inStorage = (slots) => { const cs = sess(slots, { cooked_shrimp: 34 }), e = { bank: { carrot_juice: 1460 } }; return { read: (k) => e[k] || cs.read(k) }; };
  if (!lines(inStorage(starter)).includes('Not on the Action Bar: 1,460 Carrot Juice in Storage')) fails.push('AW-60 Before you go, own juice in Storage: ' + lines(inStorage(starter)));
  const bars = beforeLines(inStorage(starter)).filter((l) => l.bar).map((l) => l.bar).join() + '|' + beforeLines(inStorage([slot('cooked_shrimp'), slot('carrot_juice')])).filter((l) => l.bar).length;
  if (bars !== 'carrot_juice|0') fails.push('AW-60 Add to Action Bar for juice in Storage reads ' + bars);
  /* ...WITH ITS ONE PRESS (fast-forward round 3, pass G: 400 Cooked Shark packed, 820 store food bought): each line that names an unused own
     stack carries the item Add to Action Bar sets (hunts.js before-bar, bar-assign.js assignToBar: ahead of the store's slot); a line whose
     stack the bar names carries none */
  const presses = (cs) => beforeLines(cs).filter((l) => l.bar).map((l) => l.id + '=' + l.bar).join();
  if (presses(sess(starter, { carrot_juice: 78, cooked_trout: 112, cooked_shrimp: 34 })) !== 'food=cooked_trout,drink=carrot_juice') fails.push('AW-60 Before you go offers Add to Action Bar for ' + presses(sess(starter, { carrot_juice: 78, cooked_trout: 112, cooked_shrimp: 34 })));
  if (presses(sess([slot('cooked_shrimp'), slot('turnip_juice')], { turnip_juice: 78, cooked_shrimp: 34 })) !== '') fails.push('AW-60 Before you go offers Add to Action Bar for a stack the bar names');
  if (presses(sess([slot('cooked_shrimp')], { turnip_juice: 78, cooked_shrimp: 34 })) !== 'drink=turnip_juice') fails.push('AW-60 a drink with no bar slot offers no Add to Action Bar');
  /* THE RARE PICK OVER AN EMPTY GRID POINTS AT THE RARE PIECES (fast-forward round 3, pass G: "No matches" with the Signature in the strip right
     under it): the account's free pieces under Rare; a worn piece, another pick or a search reads as before */
  {
    const { noneWords } = await imp('src/shell/windows/inventory/grid.js');
    const PIECE = { id: '00000000-0000-4000-8000-0000000060a1', base: 'spidereye_studs', rarity: 'signature', signature: 'ferry_pennies', traits: [] };
    const csWith = (pieces) => ({ slot: 0, read: (k) => (k === 'pieces' ? { pieces, sell_left: 3 } : null) });
    const st = (cat, pieces, query = '') => ({ loaded: true, items: [{ id: 'bones', qty: 3 }], prefs: { cat }, sc: { query }, cs: csWith(pieces) });
    const said = [noneWords(st('rare', [PIECE])), noneWords(st('rare', [])), noneWords(st('gear', [PIECE])), noneWords(st('rare', [PIECE], 'bone')),
      noneWords(st('rare', [{ ...PIECE, worn: { slot: 0, equip_slot: 'earrings' } }])), noneWords({ ...st('rare', [PIECE]), items: [] })];
    /* ...and a search that finds nothing under its pick names the picks it does find in (critic 2 F23, 2026-12-13: "Rook" on Gear read No matches) */
    said.push(noneWords(st('gear', [], 'bone')), noneWords(st('gear', [], 'rook')));
    if (JSON.stringify(said) !== JSON.stringify(['Rare Items: 1', 'No matches', 'No matches', 'No matches here. Found in Materials.', 'No matches', 'Rare Items: 1', 'No matches here. Found in Materials.', 'No matches'])) fails.push('AW-60 the Rare pick\'s empty grid reads ' + JSON.stringify(said));
  }
  /* Smaller lines of the same report. */
  if (/Next at level 12: Blank Rune/.test(nextUnlock('runecrafting', 11))) fails.push('AW-60 ' + nextUnlock('runecrafting', 11));
  for (const id of ['copper_ore', 'bronze_bar']) if (/\btin\b/.test(ITEM_DESC[id])) fails.push('AW-60 there is no tin: ' + ITEM_DESC[id]);
  return fails.concat(await panelLeftovers(base));
}

/* AW-61 THE PANEL'S LEFTOVERS (lane/a-panel-leftovers, 2026-11-01), over the src at `base`, judged by the `panel:` mutants. */
async function panelLeftovers(base) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  /* OWN STOCK BEFORE THE STORE: what "put it on the bar" sends, against the starter bar. */
  const { assignToBar } = await imp('src/shell/bar-assign.js');
  const hp = (v) => [{ metric: 'self_hp_pct', op: 'lt', value: v }], mana = (v) => [{ metric: 'self_mana_pct', op: 'lt', value: v }];
  const row = (id, conditions) => ({ action: { type: 'consume', id }, conditions, join: 'and', usable: true });
  const bar = (slots) => { const out = []; const e = { hunt_settings: { preset: 0, presets: [], slots, store: FIXTURE.hunt_settings.store } };
    return { read: (k) => e[k], setHuntOptions: async (_, o) => { out.push(o.slots); return { ok: true }; }, out }; };
  const sent = async (slots, id, at) => { const c = bar(slots); const r = await assignToBar(c, id, at); return c.out.length ? c.out[0].slice(0, slots.length + 2).map((w) => (w ? w.action.id + ':' + w.conditions.map((x) => x.value).join() : '-')).join(' ') : r.error; };
  const START = () => [row('cooked_shrimp', hp(60)), row('salted_shrimp', hp(60)), row('thin_turnip_juice', mana(30))];
  const own = await sent(START(), 'turnip_juice');
  if (own !== 'cooked_shrimp:60 salted_shrimp:60 turnip_juice:30 thin_turnip_juice:30 -') fails.push('AW-61 own juice goes on the bar as ' + own);
  const food = await sent(START(), 'cooked_trout');
  if (food !== 'cooked_shrimp:60 cooked_trout:60 salted_shrimp:60 thin_turnip_juice:30 -') fails.push('AW-61 own food goes on the bar as ' + food);
  const named = await sent(START(), 'turnip_juice', 7);
  if (!/^cooked_shrimp:60 salted_shrimp:60 thin_turnip_juice:30 -/.test(named)) fails.push('AW-61 a slot the player named is overridden: ' + named);
  const gap = await sent([row('cooked_shrimp', hp(60)), { empty: true }, row('thin_turnip_juice', mana(25))], 'turnip_juice');
  if (gap !== 'cooked_shrimp:60 turnip_juice:25 thin_turnip_juice:25 - -') fails.push('AW-61 a gap before the store slot reads ' + gap);
  const noStore = await sent([row('cooked_shrimp', hp(60))], 'turnip_juice');
  if (noStore !== 'cooked_shrimp:60 turnip_juice:30 -') fails.push('AW-61 a bar with no store drink reads ' + noStore);
  /* HUNT AGAIN IN A PARTY: the leader chooses; a member may only go back to the hunt its party is on. */
  const { againRoute } = await imp('src/hunt-view/summary-model.js');
  const party = (isLeader, hunting, hunt) => ({ me: 1, isLeader, hunt, seats: [{ seat: 0, hunting }, { seat: 1, hunting: false }] });
  const how = (p, h) => { const r = againRoute(p, h); return (r.how || 'off') + (r.why ? ':' + r.why : ''); };
  if (how(null, 'mill_cellar') !== 'enter') fails.push('AW-61 a lone hero\'s Hunt Again: ' + how(null, 'mill_cellar'));
  if (how(party(false, false, 'mill_cellar'), 'mill_cellar') !== 'off:Your party leader picks the hunt.') fails.push('AW-61 a member\'s Hunt Again: ' + how(party(false, false, 'mill_cellar'), 'mill_cellar'));
  if (how(party(true, false, 'mill_cellar'), 'mill_cellar') !== 'party') fails.push('AW-61 the leader\'s Hunt Again: ' + how(party(true, false, 'mill_cellar'), 'mill_cellar'));
  if (how(party(false, true, 'mill_cellar'), 'mill_cellar') !== 'enter') fails.push('AW-61 a member going back in: ' + how(party(false, true, 'mill_cellar'), 'mill_cellar'));
  if (!/^off:Your party is hunting somewhere else\./.test(how(party(true, true, 'wickstead'), 'mill_cellar'))) fails.push('AW-61 Hunt Again elsewhere with the party out: ' + how(party(true, true, 'wickstead'), 'mill_cellar'));
  /* THE ROSTER LINE: a training session reads as one, an idle hero as none. (A fuel run past its end, the line's other half, left with the fuel
     runs and the old Inner Flame skill, lane/cloud-retire-flame-skill 2026-12-05.) */
  const { heroOf } = await imp('src/session/roster-read.js');
  if (heroOf({ ok: true, now: '2026-11-01T12:00:00.000Z', state: { level_xp: 0, active_kind: 'idle', active_id: null } }).doing !== null) fails.push('AW-61 an idle hero reads busy');
  const training = { ok: true, now: '2026-11-01T12:00:00.000Z', state: { level_xp: 0, active_kind: 'training', active_id: 'yard', accrued_to: '2026-11-01T01:00:00.000Z' } };
  if (!heroOf(training).doing) fails.push('AW-61 a training session reads idle');
  /* A PRIVATE MESSAGE, A FRIEND REQUEST: a toast, once; the message's words stay in the chat. */
  const { createAlertCenter } = await imp('src/shell/alerts.js');
  const { mountSocialWatch } = await imp('src/shell/social-watch.js');
  const hero = { slot: 0, read: () => null, setResidue(f, v) { this.record.residue[f] = v; return true; }, record: { residue: {} }, subscribe: () => () => {} };
  const fns = new Set();
  const convs = [{ tab: 'w:z', id: 'z', name: 'Read Already', unread: 0 }], asks = [], said = [{ id: 'l1', body: 'secret' }];
  const social = { subscribe: (fn) => { fns.add(fn); return () => fns.delete(fn); }, whispers: { conversations: () => convs, lines: () => said }, friends: { incoming: () => asks } };
  const account = { viewed: 0, social, character: () => hero, characters: () => [hero], subscribe: () => () => {} };
  const center = createAlertCenter(account);
  const watch = mountSocialWatch(account, center);
  const tell = () => { for (const fn of fns) fn(); };
  tell();
  if (center.list().length) fails.push('AW-61 nothing arrived, and a toast says ' + center.list()[0].text);
  convs.push({ tab: 'w:x', id: 'x', name: 'Wrenna', unread: 1 });
  tell();
  said.push({ id: 'l2', body: 'and more' });
  tell();
  const toast = center.list().filter((a) => a.kind === 'whisper');
  if (toast.length !== 1 || toast[0].text !== 'Whisper from Wrenna' || toast[0].tab !== 'w:x' || toast[0].button !== 'Read it') fails.push('AW-61 a private message toasts ' + JSON.stringify(toast));
  if ((hero.record.residue.alerts || { seen: [] }).seen.some((id) => /^whisper/.test(id))) fails.push('AW-61 a live whisper takes a place in the saved list');
  asks.push({ id: 'y', name: 'Ashgrave', slot: 0 });
  tell(); tell();
  const asked = center.list().filter((a) => a.kind === 'friend');
  if (asked.length !== 1 || asked[0].text !== 'Ashgrave sent a friend request') fails.push('AW-61 a friend request toasts ' + JSON.stringify(asked));
  /* ...AND A RELOAD WHILE IT WAITS SAYS IT AGAIN (fast-forward round 3, pass I: the ask made at Level 2 was saved as seen, and after a reload nothing
     pointed to it while Friends stayed hidden until Level 5): a pending request is never saved as seen, so a fresh page over the same saved
     residue (a reload) raises it once more, and closing it on a page holds only for that page */
  if ((hero.record.residue.alerts || { seen: [] }).seen.includes('friend:y')) fails.push('AW-61 a pending friend request was saved as seen');
  const reload = () => { const fns2 = new Set(); const social2 = { ...social, subscribe: (fn) => { fns2.add(fn); return () => fns2.delete(fn); } };
    const account2 = { ...account, social: social2 }; const c2 = createAlertCenter(account2); const w2 = mountSocialWatch(account2, c2); for (const fn of fns2) fn();
    const out = c2.list().filter((x) => x.kind === 'friend').map((x) => x.text); w2.destroy(); return { out, c2 }; };
  const again = reload();
  if (again.out.join() !== 'Ashgrave sent a friend request') fails.push('AW-61 a pending friend request after a reload reads ' + JSON.stringify(again.out));
  const shut = again.c2.list().find((x) => x.kind === 'friend');
  if (shut) again.c2.dismiss(shut.key);
  if (reload().out.length !== 1) fails.push('AW-61 a pending friend request closed on one page never comes back on the next');
  /* (a saved list an older page wrote, with the request's id in it, is no answer: the line still comes while the server lists the ask) */
  hero.record.residue.alerts = { off: [], seen: ['friend:y'] };
  if (reload().out.length !== 1) fails.push('AW-61 a pending friend request an older page saved as seen stays silent after a reload');
  /* THE SAME FOR A PARTY INVITE (pass I: 'invite:<id>' saved as seen, then only the Party window's Invites tab held it, hidden until Level 5) */
  {
    const INV = '00000000-0000-4000-8000-00000000a611';
    let invites = [{ id: INV, from: 'Wrenna', hunt: 'millrace_sewer' }];
    const guest = { slot: 0, read: (k) => (k === 'party_invites' ? invites : k === 'name' ? 'Brannoc' : null), setResidue(f, v) { this.record.residue[f] = v; return true; }, record: { residue: {} }, subscribe: () => () => {} };
    const page = () => createAlertCenter({ viewed: 0, character: () => guest, characters: () => [guest], subscribe: () => () => {} });
    const lines = (c) => c.list().filter((x) => x.kind === 'invite').map((x) => x.text);
    const first = page();
    if (lines(first).length !== 1) fails.push('AW-61 a party invite toasts ' + JSON.stringify(lines(first)));
    if ((guest.record.residue.alerts || { seen: [] }).seen.includes('invite:' + INV)) fails.push('AW-61 a pending party invite was saved as seen');
    if (lines(page()).length !== 1) fails.push('AW-61 a pending party invite after a reload reads ' + JSON.stringify(lines(page())));
    invites = [];
    if (lines(page()).length !== 0) fails.push('AW-61 an answered party invite comes back after a reload');
  }
  /* ...AND IT GOES ONCE IT IS OVER (party panel 2026-11-03: "Kell wants to be your friend" stood through a whole hunt after Accept, only a reload cleared it). */
  asks.length = 0;
  tell();
  if (center.list().some((a) => a.kind === 'friend')) fails.push('AW-61 a request already answered still toasts');
  if (reload().out.length) fails.push('AW-61 an answered friend request comes back after a reload');
  convs.find((c) => c.id === 'x').unread = 0;
  tell();
  if (center.list().some((a) => a.kind === 'whisper')) fails.push('AW-61 a message already read still toasts');
  /* QA pass 10 F1: a whisper's line CLOSED stays closed over a reload (it came back on every one); a newer whisper says so */
  convs.find((c) => c.id === 'x').unread = 1;
  said.push({ id: 'l3', body: 'hello?' });
  tell();
  said.push({ id: 'l3b', body: 'are you?' });
  tell();
  const open3 = center.list().find((a) => a.kind === 'whisper');
  if (open3) center.dismiss(open3.key); else fails.push('AW-61 a newer whisper is not said');
  watch.destroy(); center.destroy();
  const center2 = createAlertCenter(account), watch2 = mountSocialWatch(account, center2);
  tell();
  if (center2.list().some((a) => a.kind === 'whisper')) fails.push('AW-61 a whisper line closed came back on a reload');
  said.push({ id: 'l4', body: 'still there?' });
  tell();
  if (center2.list().filter((a) => a.kind === 'whisper').length !== 1) fails.push('AW-61 after a closed line the next whisper is not said');
  watch2.destroy(); center2.destroy();
  /* AW-63 the panels' round 3 (2026-11-01). */
  const { enterOffWords } = await imp('src/shell/windows/hunts.js');
  if (enterOffWords(null) !== '' || enterOffWords({ isLeader: true }) !== '') fails.push('AW-63 Enter off reads ' + enterOffWords(null));
  if (!/^Mira leads the party and picks the hunt\./.test(enterOffWords({ isLeader: false, leaderName: 'Mira' }))) fails.push('AW-63 a member\'s Enter reads ' + enterOffWords({ isLeader: false, leaderName: 'Mira' }));
  /* AW-63q (QA pass 9): All characters said "Party leader: a hunt" with no ground picked, and ran its two labels together */
  {
    const CW = await imp('src/shell/windows/characters.js');
    const said = [CW.partyRowWords({ isLeader: true, hunt: null }), CW.partyRowWords({ isLeader: false, hunt: null }), CW.partyRowWords({ isLeader: true, hunt: 'mill_cellar', anyHunting: true }), CW.partyRowWords(null),
      /* (QA pass 11) all home, the ground the party LAST took is not where it is: "Party leader: The Sewer" with four heroes idle in town */
      CW.partyRowWords({ isLeader: true, hunt: 'mill_cellar', anyHunting: false }), CW.partyRowWords({ isLeader: false, hunt: 'mill_cellar', anyHunting: false })];
    if (JSON.stringify(said) !== JSON.stringify(['Party leader', 'In a party', 'Party leader: Mill Cellar', 'No party', 'Party leader', 'In a party'])) fails.push('AW-63q a hero\'s party label reads ' + JSON.stringify(said));
    /* AW-63s (blind QA 2026-12-11): each Alerts checkbox read "on"; its name is its alert and its hero, set where the box is painted */
    const box = [CW.alertBoxName('rare', 'Wren'), CW.alertBoxName('death', 'Pell')];
    const paints = readFileSync(join(base, 'src/shell/windows/characters.js'), 'utf8').includes("attr(box, 'aria-label', alertBoxName(");
    if (JSON.stringify(box) !== JSON.stringify(['Wren\'s alerts: Rare Drops', 'Pell\'s alerts: Deaths']) || !paints) fails.push('AW-63s the Alerts boxes are named ' + JSON.stringify([box, paints]));
    const line = CW.partiesLine(4, 4, false);
    /* iron play-test P1-4: on a desktop how to invite is the line's tooltip, never a standing instruction; a phone, with no hover, keeps its row */
    if (line !== 'In a Party: 4 / 4' || CW.partiesTip(false) !== 'Right-click a player or a hero tab to invite.' || CW.partiesTip(false, true) !== null || CW.partiesTip(true) !== null
      || !/\nTo invite, tap Invite/.test(CW.partiesLine(0, 2, true))) fails.push('AW-63q the Parties line reads ' + JSON.stringify([line, CW.partiesTip(false), CW.partiesLine(0, 2, true)]));
    /* QA pass 11 A14: a full party has nobody to invite, "Uses 2 Bronze Bar" took no plural, one name typed twice answered "Name taken", and the rename line
       ran its price into the purse */
    if (CW.partiesLine(4, 4, false, true) !== 'In a Party: 4 / 4') fails.push('AW-63r a full party\'s line reads ' + JSON.stringify(CW.partiesLine(4, 4, false, true)));
    const { manyName } = await imp('src/data/plurals.js');
    const many = ['Kitchen Knife', 'Bronze Bar', 'Coarse Whetstone', 'Mudlark Hook', 'Copper Ore', 'Raw Shrimp', 'Big Bones', 'Ledger Leaf', 'Pup Milk Tooth', 'Ruby', 'Foreman\'s Lash', 'Turnip Juice', 'Training Sword (12 h)', 'Bundle of Bolts'].map(manyName).join(', ');
    if (many !== 'Kitchen Knives, Bronze Bars, Coarse Whetstones, Mudlark Hooks, Copper Ore, Raw Shrimp, Big Bones, Ledger Leaves, Pup Milk Teeth, Rubies, Foreman\'s Lashes, Turnip Juice, Training Sword (12 h), Bundles of Bolts') fails.push('AW-63r more than one reads ' + many);
    /* ...and in Portuguese, where the rank of an imbuement read "Barriga Cheia Is" (the second party audit, 2026-12-27) */
    const pt = ['Barriga Cheia I', 'Economia III', 'Barra de Bronze', 'Camarão Cru', 'Carne de Rato Crua', 'Runa de Terra Riscada', 'Manto de Quitina Trançada'].map((await imp('src/data/text/pt-BR/plurals.js')).manyName).join();
    if (pt !== 'Barrigas Cheias I,Economias III,Barras de Bronze,Camarões Crus,Carnes de Rato Cruas,Runas de Terra Riscadas,Mantos de Quitina Trançada') fails.push('AW-63r more than one in Portuguese reads ' + pt);
    /* a rarity stands after the name in Portuguese and Polish, where it bends to no noun: "Rzadki Brązowe Nogawice" (2026-12-29) */
    const { titleOf } = await imp('src/shell/piece-words.js'), title = [titleOf({ base: 'iron_helm', rarity: 'rare' }, 'X'), titleOf({ base: 'iron_helm' }, 'X')];
    for (const l of ['pt-BR', 'pl-PL']) { const row = Object.values(await imp('src/data/text/' + l + '/item.js'))[0]; title.push(row.standing_name.replace('{standing}', row.rarity_rare).replace('{name}', 'X')); }
    if (title.join() !== 'Rare X,X,X (Raro),X (Rzadki)') fails.push('AW-63s a rarity and a name read ' + title.join());
    /* the Damage tab names every tier of rune: the first was blank (the second party audit, 2026-12-27) */
    const { RUNE_TIERS } = await imp('src/data/runes.js');
    for (const at of ['', 'pt-BR/', 'pl-PL/']) { const rows = Object.values(await imp('src/data/text/' + at + 'character.js'))[0], none = RUNE_TIERS.filter((x) => !rows['runes_' + x.tier]).map((x) => x.name); if (none.length) fails.push('AW-63r the Damage tab has no name for ' + none + ' runes in ' + (at || 'English')); }
    /* a price nobody has paid, in Portuguese: "Preço Típico" is masculine and read "Nenhuma" (the second party audit, 2026-12-27) */
    const mk = Object.values(await imp('src/data/text/pt-BR/market.js'))[0], parts = readFileSync(join(base, 'src/shell/windows/market/iron-parts.js'), 'utf8');
    if (mk.never_priced !== 'Nenhum' || !/s\.typical === null \? t\('market\.never_priced'\)/.test(parts)) fails.push('AW-63r a price nobody has paid reads ' + mk.never_priced + ' in Portuguese');
    const { sameTyped } = await imp('src/shell/windows/recruits-pane.js');
    const twice = [['Brannock', '', 'brannock '], ['', '', ''], ['A', 'B', 'C']].map(sameTyped);
    if (twice.join() !== '2,-1,-1') fails.push('AW-63r one name typed twice reads ' + twice.join());
    /* AW-63t THE PRESS SEATS RECRUITS ONLY IN A PARTY ITS HERO LEADS (fast-forward round 3, pass I: Brannoc, seated in his friend Wrenna's party,
       pressed Recruit and two of his recruits took Wrenna's seats, 4 of 4): played through the real press, the server's answers faked */
    {
      const RP = await imp('src/shell/windows/recruits-pane.js');
      const PID = '00000000-0000-4000-8000-0000000063a1';
      const pressAs = async (party) => {
        const calls = [];
        const cs = { slot: 0, status: 'open', load: async () => {},
          read: (k) => (k === 'recruits' ? { ready: true, at: 5, level: 5, first: 0, slots: [1, 2], sets: ['staff', 'bow'] } : k === 'party' ? party : k === 'name' ? 'Brannoc' : null) };
        const account = { characters: () => [cs], character: (s) => (s === 0 ? cs : null),
          server: { rpc: async (name, args) => { calls.push(name); return name === 'hr_recruit_company' ? { ok: true, body: { ok: true, level: 5, heroes: [{ slot: 1, name: 'Orla' }, { slot: 2, name: 'Lark' }] } } : { ok: true, body: { ok: true, seats: [] } }; } } };
        const body = { querySelectorAll: () => [] };
        RP.actRecruits({ character: cs, account, peers: () => [] }, body, 'recruit-go', () => {});
        for (let i = 0; i < 50 && !calls.includes('hr_recruit_company'); i++) await new Promise((r) => setTimeout(r, 5));
        await new Promise((r) => setTimeout(r, 30));
        return calls;
      };
      const seat = (n, s) => ({ seat: s, name: n, weapon: 'club' });
      const member = await pressAs({ id: PID, members: [seat('Wrenna', 0), seat('Brannoc', 1)], self_seat: 1, leader_seat: 0 });
      const leads = await pressAs({ id: PID, members: [seat('Brannoc', 0), seat('Wrenna', 1)], self_seat: 0, leader_seat: 0 });
      const alone = await pressAs(null);
      const seats = (c) => c.filter((n) => n === 'hr_hunt_party_invite_own').length;
      if (!member.includes('hr_recruit_company') || seats(member) !== 0) fails.push('AW-63t a member of a friend\'s party seats its recruits there: ' + JSON.stringify(member));
      if (seats(leads) !== 2 || seats(alone) !== 2) fails.push('AW-63t a leader, or a hero in no party, does not seat its recruits: ' + JSON.stringify([leads, alone]));
    }
    /* AW-63y A RELOAD INSIDE THE RECRUIT PRESS (beta audit 2026-12-18: two of three recruits stood in town through three reloads): the press owes
       its seats on the device before it sends, the next load finishes them, and no hero the player placed is ever pulled in */
    {
      const RP = await imp('src/shell/windows/recruits-pane.js'), PI = await imp('src/session/party-intents.js'), RI = await imp('src/session/recruit-intents.js'), RS = await imp('src/session/recruit-seats.js');
      const was = globalThis.HearthriseStorage, kept = new Map();
      globalThis.HearthriseStorage = { get: (k) => (kept.has(k) ? kept.get(k) : null), set: (k, v) => { kept.set(k, v); return true; }, remove: (k) => kept.delete(k) };
      const PID = '00000000-0000-4000-8000-0000000063b1', tick = (ms) => new Promise((r) => setTimeout(r, ms));
      /* a server that holds the party; `fate(slot, n)` is 'ok', 'lost' (the page never hears again) or 'no' for the nth seat call */
      const world = (fate) => {
        const w = { seated: [], calls: [], hunted: new Set(), made: false, dead: false };
        w.page = () => {
          w.dead = false;
          const heroes = new Map(), st = {};
          const seat = (s) => ({ seat: s, name: 'H' + s, weapon: 'club' });
          const mk = (slot) => ({ slot, status: 'open', load: async () => { read(slot); }, read: (k) => (st[slot] || {})[k] || null });
          const read = (slot) => { st[slot] = { name: 'H' + slot, recruits: slot === 0 && !w.made ? { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['staff', 'bow', 'club'] } : null,
            party: w.seated.includes(slot) ? { id: PID, members: w.seated.map(seat), self_seat: slot, leader_seat: 0 } : null,
            hunt: w.hunted.has(slot) ? { session_id: 'x' + slot, hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'left' } } : null }; };
          const open = async (slots) => { for (const s of slots) if (!heroes.has(s)) { heroes.set(s, mk(s)); read(s); } };
          const account = { userId: 'u1', characters: () => [...heroes.values()], character: (s) => heroes.get(s) || null, openOthers: open, roster: async () => [],
            lastRoster: () => [0, 1, 2, 3].map((slot) => ({ slot, exists: slot === 0 || w.made })),
            server: { rpc: async (name, a) => {
              if (w.dead) return new Promise(() => {});
              w.calls.push(name === 'hr_hunt_party_invite_own' ? a.p_other_slot : name);
              if (name === 'hr_recruit_company') { w.made = true; return { ok: true, body: { ok: true, level: 5, heroes: [1, 2, 3].map((slot) => ({ slot, name: 'H' + slot })) } }; }
              if (name !== 'hr_hunt_party_invite_own') return { ok: true, body: { ok: true } };
              const f = fate(a.p_other_slot, w.calls.filter((c) => c === a.p_other_slot).length);
              if (f === 'no') return { ok: false, error: 'rate_limited', body: { ok: false, error: 'rate_limited' } };
              for (const s of [0, a.p_other_slot]) if (!w.seated.includes(s)) w.seated.push(s);
              if (f === 'lost') { w.dead = true; return new Promise(() => {}); }
              return { ok: true, body: { ok: true } };
            } } };
          return { account, open };
        };
        return w;
      };
      const press = async (w) => { const p = w.page(); await p.open([0]); RP.actRecruits({ character: p.account.character(0), account: p.account, peers: () => [] }, { querySelectorAll: () => [] }, 'recruit-go', () => {}); await tick(60); return p; };
      /* a reload after the first seat lands: the next load seats the other two, and the one after that asks nothing */
      kept.clear();
      const cut = world((s, n) => (s === 1 && n === 1 ? 'lost' : 'ok'));
      await press(cut);
      const before = cut.seated.join();
      let p = cut.page(); await p.open([0]);
      const joined = (await RI.finishSeats(p.account)).joined;
      const sent = cut.calls.length;
      p = cut.page(); await p.open([0]); await RI.finishSeats(p.account);
      if (before !== '0,1' || joined.join() !== '2,3' || cut.seated.join() !== '0,1,2,3' || cut.calls.length !== sent) fails.push('AW-63y a reload inside the press leaves ' + JSON.stringify([before, joined, cut.seated, cut.calls]));
      /* one seat refused: the press asks for it again and the rest still sit */
      kept.clear();
      const no = world((s, n) => (s === 2 && n === 1 ? 'no' : 'ok'));
      await press(no);
      if (no.seated.join() !== '0,1,2,3') fails.push('AW-63y one refused seat leaves ' + JSON.stringify([no.seated, no.calls]));
      /* refused for good: owed to the next load, unless that hero went hunting, or the player touched the party since */
      for (const [label, touch, want] of [['owed', () => {}, '2'], ['hunted', (w) => w.hunted.add(2), ''], ['left', async (w, q) => { await PI.afterLeave(q.account, q.account.character(0), async () => ({ ok: true })); }, '']]) {
        kept.clear();
        let shut = true;
        const w = world((s) => (s === 2 && shut ? 'no' : 'ok'));
        const q = await press(w);
        await touch(w, q);
        shut = false;
        const n = w.page(); await n.open([0]);
        const got = (await RI.finishSeats(n.account)).joined.join();
        if (got !== want) fails.push('AW-63y the next load, ' + label + ': seats "' + got + '", want "' + want + '"');
      }
      /* a seat refused on that load is said, on the lead's Party line, and stays owed */
      kept.clear();
      const still = world((s) => (s === 2 ? 'no' : 'ok'));
      await press(still);
      const said = [], m = still.page(); await m.open([0]);
      await (await imp('src/shell/windows/recruits-pane.js')).finishRecruits(m.account, { say: (cs, c) => said.push(cs.slot + ':' + c.kind + ':' + !!c.text) });
      if (said.join() !== '0:party:true' || (RS.seatsOwed('u1') || {}).slots?.join() !== '2') fails.push('AW-63y a seat refused on the next load reads ' + JSON.stringify([said, RS.seatsOwed('u1')]));
      /* another login's note, and an old one, are no one's */
      RS.noteSeats('u2', 0, [1]);
      const other = RS.seatsOwed('u1');
      kept.set('hr-recruit-seats', JSON.stringify({ uid: 'u1', lead: 0, slots: [1], at: Date.now() - RS.OWED_MS - 1 }));
      if (other !== null || RS.seatsOwed('u1') !== null) fails.push('AW-63y a note of another login, or an old one, is kept');
      const boot = readFileSync(join(base, 'src/app/boot.js'), 'utf8');
      if (!(boot.indexOf('G.finishRecruits(a, alerts)') > boot.indexOf('a.openOthers(others)'))) fails.push('AW-63y the load never finishes the seats');
      if (was === undefined) delete globalThis.HearthriseStorage; else globalThis.HearthriseStorage = was;
    }
    /* AW-63w A MAGE RECRUIT (lane/recruit-traits, 1214-recruit-way-pick.sql; the newcomer audit: no Mage could be recruited): the way each
       recruit row picks is what the one press sends, in slot order, beside the names */
    {
      const RP = await imp('src/shell/windows/recruits-pane.js');
      let sent = null;
      const cs = { slot: 0, status: 'open', load: async () => {},
        read: (k) => (k === 'recruits' ? { ready: true, at: 5, level: 5, first: 0, slots: [1, 2], sets: ['healer', 'ranger'] } : k === 'name' ? 'Brannoc' : null) };
      const account = { characters: () => [cs], character: (s) => (s === 0 ? cs : null),
        server: { rpc: async (name, args) => { if (name === 'hr_recruit_company') sent = args; return { ok: true, body: name === 'hr_recruit_company' ? { ok: true, level: 5, heroes: [] } : { ok: true, seats: [] } }; } } };
      const fields = [{ value: 'Morra' }, { value: '' }];
      const ways = [{ value: 'mage', hidden: false }, { value: 'ranger', hidden: false }];
      const body = { querySelectorAll: (q) => (q.includes('hw-recruit-way') ? ways : q.includes('hw-recruit-name') ? fields : []) };
      RP.actRecruits({ character: cs, account, peers: () => [] }, body, 'recruit-go', () => {});
      for (let i = 0; i < 50 && !sent; i++) await new Promise((r) => setTimeout(r, 5));
      if (!sent || JSON.stringify(sent.p_sets) !== '["mage","ranger"]' || JSON.stringify(sent.p_names) !== '["Morra",null]') fails.push('AW-63w the press sent ' + JSON.stringify(sent));
    }
    /* AW-63x (beta audit 2026-12-18): the rows and the press stand before the guide, and a refused name is named */
    {
      const RP = await imp('src/shell/windows/recruits-pane.js');
      const html = RP.recruitsHtml();
      const order = ['hw-recruits-list', 'data-hs-act="recruit-go"', 'hw-recruits-guide'].map((x) => html.indexOf(x));
      if (order.some((n) => n < 0) || order[0] > order[1] || order[1] > order[2]) fails.push('AW-63x the guide stands before the rows or the press: ' + order.join());
      if (!/\.hw-recruits-do \{ position: sticky; bottom: 0;/.test(readFileSync(join(base, 'src/styles/windows.css'), 'utf8'))) fails.push('AW-63x the press scrolls out of a low window (844x390)');
      const refused = async (body, names) => {
        let offered = true, focused = null;
        const cs = { slot: 0, status: 'open', load: async () => {}, read: (k) => (k === 'recruits' && offered ? { ready: true, at: 5, level: 5, first: 0, slots: [1, 2], sets: ['healer', 'ranger'] } : k === 'name' ? 'Brannoc' : null) };
        const ctx = { character: cs, peers: () => [], account: { characters: () => [cs], character: () => cs, server: { rpc: async () => ({ ok: true, body }) } } };
        const fields = names.map((value) => ({ value, focus() { focused = value; } }));
        RP.actRecruits(ctx, { querySelectorAll: (q) => (q.includes('hw-recruit-name') ? fields : []) }, 'recruit-go', () => {});
        for (let i = 0; i < 50 && focused === null; i++) await new Promise((r) => setTimeout(r, 5));
        /* the pane's line, as the patch draws it */
        const parts = {}, part = (q) => parts[q] || (parts[q] = { textContent: '', hidden: false, disabled: false, children: [], querySelector: part });
        offered = false;
        RP.patchRecruits({ querySelector: part }, ctx);
        return part('.hw-recruits-msg').textContent + '|' + focused;
      };
      const taken = await refused({ ok: false, error: 'name_taken', index: 1 }, ['Morra', 'Lark']);
      const short = await refused({ ok: false, error: 'bad_name', index: 0, reason: 'length' }, ['Bo', '']);
      if (taken !== 'Lark: Name taken|Lark' || short !== 'Bo: Names are 3 to 20 characters: letters A–Z, numbers, spaces and - \' . _ only.|Bo') fails.push('AW-63x a refused name reads ' + JSON.stringify([taken, short]));
    }
    /* ...and a member's Combat tab read "No combat yet" right after a shared hunt: only the hero on screen streams its fight, so a hunt that
       ended with nothing logged says the log is kept on screen only */
    const CC = await imp('src/shell/windows/chat-combat.js');
    const empty = [CC.combatEmptyWords({ ended: true }, 0), CC.combatEmptyWords({ ended: false }, 0), CC.combatEmptyWords(null, 0), CC.combatEmptyWords({ ended: true }, 3)];
    if (JSON.stringify(empty) !== JSON.stringify(['Logged only while on screen', 'No combat yet', 'No combat yet', 'No combat yet'])) fails.push('AW-63q the Combat tab\'s empty line reads ' + JSON.stringify(empty));
  }
  /* AW-63b THE WAY BACK IN, AND BOLD AT THE FLOOR (party audit 2026-11-29 R-09, R-16), from the server's party seats, leave_at and Risk. */
  {
    const HW = await imp('src/shell/windows/hunts.js');
    const left = { isLeader: false, leaderName: 'Brenna', hunt: 'mill_cellar', me: 1, seats: [{ seat: 0, name: 'Brenna', level: 3, hunting: true }, { seat: 1, name: 'Corin', level: 3, hunting: false, ended: { why: 'left', at: null, hunt: 'mill_cellar' } }] };
    /* QA pass 14: a hero new to the party, that never went, reads Join; one the server says came home from it reads Rejoin */
    const fresh = { ...left, seats: [left.seats[0], { seat: 1, name: 'Corin', level: 3, hunting: false, ended: null }] };
    if (HW.rejoinWord(left) !== 'hunts.rejoin' || HW.rejoinWord(fresh) !== 'hunts.join' || !/\. Join to hunt with them\.$/.test(HW.leadWords({ rejoin: 'mill_cellar', follower: true, party: fresh })))
      fails.push('AW-63b the way in reads ' + JSON.stringify([HW.rejoinWord(left), HW.rejoinWord(fresh), HW.leadWords({ rejoin: 'mill_cellar', follower: true, party: fresh })]));
    const rj = HW.rejoinOf(left, null);
    if (rj !== 'mill_cellar' || HW.enterOffWords(left, rj, 'mill_cellar') !== '' || HW.enterOffWords(left, rj, 'meadowbrook_thicket') === '') fails.push('AW-63b a member who left the party hunt has no Rejoin: ' + rj);
    if (HW.rejoinOf({ ...left, seats: left.seats.map((x) => ({ ...x, hunting: false })) }, null) !== null || HW.rejoinOf(left, { huntId: 'mill_cellar' }) !== null) fails.push('AW-63b Rejoin offered with nobody out, while hunting, or to the leader');
    if (!/^Leaving Mill Cellar$/.test(HW.leadWords({ now: { huntId: 'mill_cellar' }, leaving: true })) || !/Rejoin/.test(HW.leadWords({ rejoin: 'mill_cellar', follower: true, party: left }))) fails.push('AW-63b the lead line reads ' + HW.leadWords({ now: { huntId: 'mill_cellar' }, leaving: true }));
    const free = [{ slot: 1, name: 'Kett' }, { slot: 2, name: 'Mott' }];
    const { aloneWords } = await imp('src/shell/go-ask.js');
    if (!/Kett, Mott/.test(aloneWords(null, free)) || aloneWords(left, free) !== '' || aloneWords(null, []) !== '') fails.push('AW-63b Enter alone beside idle recruits reads ' + aloneWords(null, free));
    /* ...and the leader's way back (QA pass 10 F13: home while its party hunted on, it read a live Enter with party, refused "Party still hunting"): Rejoin on the
       ground the party is on, Enter off with its why on any other; a leader whose party is all home starts as ever */
    const lead = { ...left, isLeader: true };
    if (HW.rejoinOf(lead, null) !== 'mill_cellar' || HW.enterOffWords(lead, 'mill_cellar', 'mill_cellar') !== '' || HW.enterOffWords(lead, 'mill_cellar', 'meadowbrook_thicket') !== 'Your party is still hunting Mill Cellar.'
      || HW.rejoinOf({ ...lead, seats: lead.seats.map((x) => ({ ...x, hunting: false })) }, null) !== null || HW.enterOffWords(lead, null, 'meadowbrook_thicket') !== '') fails.push('AW-63b a leader home from its party\'s hunt reads ' + JSON.stringify([HW.rejoinOf(lead, null), HW.enterOffWords(lead, 'mill_cellar', 'meadowbrook_thicket')]));
    const sewer = { hunt: 'millrace_sewer', band: [5, 12] };
    const four = { me: 0, seats: [{ seat: 0, name: 'Brenna', level: 5 }, { seat: 1, name: 'Dalla', level: 5 }, { seat: 2, name: 'Edrin', level: 6 }] };
    if (HW.boldFloorWords(sewer, 'bold', four, 5, true) !== 'Can Drop Below Level 5 on Death: 2 of 3 Heroes' || HW.boldFloorWords(sewer, 'bold', null, 5, true) !== 'Can Drop Below Level 5 on Death: This Hero') fails.push('AW-63b the new page\'s floor row reads ' + HW.boldFloorWords(sewer, 'bold', four, 5, true));
    if (HW.boldFloorWords(sewer, 'bold', four, 5) !== 'A death can drop a hero below Level 5: Brenna (5), Dalla (5)' || HW.boldFloorWords(sewer, 'steady', four, 5) !== '' || HW.boldFloorWords(sewer, 'bold', null, 6) !== ''
      || HW.boldFloorWords(sewer, 'bold', null, 5) !== 'A death can drop the hero below Level 5') fails.push('AW-63b Bold at the floor reads ' + HW.boldFloorWords(sewer, 'bold', four, 5));
  }
  const { overBagWords } = await imp('src/shell/windows/inventory/index.js');
  if (overBagWords(99, 100) !== '' || !/^Bag full/.test(overBagWords(114, 100))) fails.push('AW-63 a bag past its spaces says ' + overBagWords(114, 100));
  /* THE NEWCOMER'S PANEL (2026-11-01). */
  const { coachHtml } = await imp('src/shell/launcher-coach.js');
  const reader = { read: () => null, record: { residue: { coach: { read: [] } } } };
  const aCard = { id: 'x', title: 'A title', text: 'Some words', done: { kind: 'read' }, gotIt: true };
  if (!/hs-pointer is-line/.test(coachHtml(reader, aCard, true)) || !/data-hs-act="coach-more"/.test(coachHtml(reader, aCard, true)) || /is-line|coach-more/.test(coachHtml(reader, aCard, false))) fails.push('AW-62 a card in a window is not one line, or one outside is');
  /* AW-62 A LINE WITH NO ROOM FOR ITS WORDS IS NO LINE (post-140 audit C12: in the Farm window the title, More and Got it took the whole line, the words
     had 0 px and More "opened" a card that only said them, "...empty plotLess"). Measured as the Farm window measured: the card stands whole, More
     goes; a line that shows a readable share keeps More; a line whose words fit has none; and More/Less stands a word apart from the words. */
  {
    const { fitCoachLine } = await imp('src/shell/launcher-coach.js');
    const lineAt = (client, scroll) => {
      const cl = new Set(['hs-pointer', 'is-line']), attrs = {};
      const more = { hidden: true }, words = { clientWidth: client, scrollWidth: scroll };
      const p = { classList: { contains: (c) => cl.has(c), remove: (c) => cl.delete(c) }, getAttribute: (k) => (k in attrs ? attrs[k] : null),
        setAttribute: (k, v) => { attrs[k] = v; }, querySelector: (q) => (q.includes('more') ? more : words) };
      const slot = { querySelector: () => p };
      fitCoachLine(slot);
      fitCoachLine(slot);   // the next paint keeps it
      return { line: cl.has('is-line'), more: !more.hidden };
    };
    const fit = { farm: lineAt(0, 190), cut: lineAt(160, 300), whole: lineAt(190, 190) };
    if (JSON.stringify(fit) !== JSON.stringify({ farm: { line: false, more: false }, cut: { line: true, more: true }, whole: { line: true, more: false } })
      || !/<\/span> <button type="button" class="hs-coach-more"/.test(coachHtml(reader, aCard, true)))
      fails.push('AW-62 a one-line card in a narrow window reads ' + JSON.stringify(fit));
  }
  const { takeWhyOf, suggestedWeight } = await imp('src/shell/windows/tally.js');
  /* What a first Take asks for: the weight worn most, else the role's; neither said, nothing (blind panel 11-03: "no recommendation") */
  const bySuggest = [[{ boots: 'leather_boots' }, 'tank', 'medium'], [{ helmet: 'iron_helm' }, 'mage', 'heavy'], [{}, 'tank', 'heavy'], [{}, 'melee_dps', 'heavy'], [{}, 'ranger', 'medium'], [{}, 'mage', 'light'], [{}, 'healer', 'light']];
  for (const [w, r, want] of bySuggest) if ((suggestedWeight(w, r) || {}).weight !== want) fails.push('AW-62 a first Take for ' + r + ' in ' + JSON.stringify(w) + ' asks for ' + JSON.stringify(suggestedWeight(w, r)));
  if (suggestedWeight({}, null) !== null) fails.push('AW-62 with nothing said a first Take still guesses ' + JSON.stringify(suggestedWeight({}, null)));
  /* the weight that suits is said once, on her pick line (fresh-account play 11-13: it was said over her board and again under it) */
  if (suggestedWeight({}, 'tank').words !== 'Suggested: heavy (for a shield tank)' || suggestedWeight({ boots: 'leather_boots' }, 'tank').words !== 'Suggested: medium (most worn)'
    || takeWhyOf({ weight: null, held: [], heldMax: 3 }, false, suggestedWeight({}, 'tank')) !== '') fails.push('AW-62 the weight that suits reads ' + JSON.stringify([suggestedWeight({}, 'tank').words, takeWhyOf({ weight: null, held: [], heldMax: 3 }, false, suggestedWeight({}, 'tank'))]));
  if (!/^Select an armor weight/.test(takeWhyOf({ weight: null, held: [], heldMax: 3 }, false)) || !/^Task limit reached/.test(takeWhyOf({ weight: 'heavy', held: [1, 2, 3], heldMax: 3 }, false))
    || takeWhyOf({ weight: 'heavy', held: [], heldMax: 3 }, false) !== '' || takeWhyOf({ weight: null, held: [], heldMax: 3 }, true) !== '') fails.push('AW-62 the line over her board is wrong');
  /* (the fuel label, Burn all N and Fueling..., left with the fuel runs and the old Inner Flame skill, 2026-12-05) */
  const { rareSaleWords } = await imp('src/shell/item-lore.js');
  if (rareSaleWords([{ item: 'rat_tail', qty: 4 }, { item: 'alpha_fang', qty: 3 }]) !== 'Sells rare finds: 3 Alpha Fangs' || rareSaleWords([{ item: 'rat_tail', qty: 4 }]) !== '') fails.push('AW-62 the sale says ' + rareSaleWords([{ item: 'alpha_fang', qty: 3 }]));
  /* (the hero-slot offer left with the purchase, FB-5 2026-11-21: all four slots are free; the line over the roster is tests/client-boot-pure.mjs B-11's) */
  /* (a craft over a gathering job's "Stopped chopping" line retired with the bench: 09-crafting 4.17, one town work, the Jobs list) */
  return fails;
}

/* THE FAST-FORWARD PLAYTEST'S FIXES (2026-12-06, lane/playtest-fixes), over the src at `base` so the `ff6:` mutants judge a planted copy.
   AW-80 Sell All junk never sells a carry-over part (the server's hr_carry_parts, tools/gen-carry-over.mjs), and its card says its use
   AW-81 better ammo LOADS: the bag's press is Equip, and Equip upgrades (the bag's and the company Start's on the server) loads the highest rung
         the weapon looses and the hero meets, from the hero's own stack
   AW-82 packed own food the bar never names while it buys the store's: the bag's press is Add to Action Bar, which slots it in front of that store slot
   AW-83 the HUD's food counts only what the bar names; the rest is said as not on the bar
   AW-84 an item card shows its item Level, a worn slot's Temper and its imbuement's time left
   AW-85 Talents: the reset quote is read from the server's section, Reset sends that price, and "Spend as suggested" placing points at a
         level-up is told once (never on a load, never for a hero with the rule off) */
async function playtestRules(base) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const { ITEMS } = await imp('src/data/items.js');
  /* AW-80 */
  const { lootToSell, carrySpends } = await imp('src/shell/bag-model.js');
  const { rowsOf } = await import(pathToFileURL(join(ROOT, 'tools/gen-carry-over.mjs')).href);
  const [danger, grounds, hunts, wings, co, carryParts, ranks] = await Promise.all(['src/data/danger.js', 'src/data/grounds/index.js', 'src/data/hunts.js', 'src/data/catacomb-wings.js', 'src/core/carry-over.js', 'src/data/carry-parts.js', 'src/data/carry-ranks.js'].map(imp));
  const parts = [...new Set(rowsOf({ danger, grounds, hunts, wings, co, parts: carryParts, ranks }).parts.map((p) => p.it))].sort();
  if (parts.length < 10) fails.push('AW-80 CONTROL: the generator names ' + parts.length + ' carry parts');
  const soldParts = lootToSell(parts.map((id) => ({ id, qty: 5 })));
  if (soldParts.length) fails.push('AW-80 Sell All junk sells ' + soldParts.length + ' carry-over parts: ' + soldParts.slice(0, 4).join(', '));
  const extra = Object.keys(ITEMS).filter((id) => carrySpends(id) && !parts.includes(id));
  if (extra.length) fails.push('AW-80 the bag keeps as carry parts what hr_carry_parts never takes: ' + extra.join(', '));
  if (lootToSell([{ id: 'rat_tail', qty: 3 }]).join() !== 'rat_tail') fails.push('AW-80 CONTROL: plain junk is no longer sold');
  const { usesOf } = await imp('src/shell/item-lore.js');
  if (!usesOf(parts[0]).includes('Used for Move Trait')) fails.push('AW-80 a carry part\'s card reads ' + JSON.stringify(usesOf(parts[0])));
  /* AW-WS: WHAT A PART IS FOR FOLLOWS THE SERVER'S WORK SWITCH (1681-work-switch-marker.sql): off, or not said, no item's card
     names workstations. On, every good a tier takes says so. Sell All junk keeps the nine hunted parts either way: Carry over spends each
     of them too. Through the page's own door (src/app/game-half.js). */
  {
    const { BENCH_GOODS } = await imp('src/data/bench-goods.js');
    const { usePlaces } = await imp('src/shell/item-lore.js');
    const { announceSession } = await imp('src/session/session-observers.js');
    await imp('src/app/game-half.js');
    const hero = () => {
      const fns = new Set(), cs = { data: {}, record: null, timeline: { subscribe: () => () => {} }, subscribe: (f) => { fns.add(f); return () => fns.delete(f); }, read: (k) => cs.data[k], hear: (sec) => { cs.data.trade_jobs = sec; for (const f of fns) f(cs, 'load'); } };
      announceSession(cs);
      return cs;
    };
    const only = ['crow_quill', 'snare_wire', 'dented_copper_pot', 'bowmans_fletching', 'cutters_tongs', 'ice_shard', 'barge_nail', 'pike_ferrule', 'rake_tine'];
    const words = (id) => usesOf(id).concat(usePlaces(id).map((x) => x.words)).filter((w) => /workstation/i.test(w));
    const judge = (when, want) => {
      const sells = lootToSell(only.map((id) => ({ id, qty: 2 })));
      const says = BENCH_GOODS.filter((id) => words(id).length > 0);
      if (sells.length) fails.push('AW-WS ' + when + ': Sell All junk sells ' + sells.join(', '));
      if (says.length !== (want ? BENCH_GOODS.length : 0)) fails.push('AW-WS ' + when + ': ' + says.length + ' of ' + BENCH_GOODS.length + ' items name workstations');
      /* a tool's or a fitting's recipe is no use of its materials while tools are off (src/session/open-jobs.js TOOLS_OPEN, 4113-tools-off.sql): a Haft
         says it is kept, as does a tool a player owns, and neither promises hours of work nor is sold with the junk */
      const grip = usesOf('deserters_buckle').some((w) => /Buckled Grip/.test(w)), bar = usesOf('iron_bar').some((w) => /Pickaxe|Buckled Grip|and 10 more/.test(w));
      if (grip || bar) fails.push('AW-WS ' + when + ': Deserter\'s Buckle ' + (grip ? 'names' : 'hides') + ' the fitting it makes, an Iron Bar reads ' + JSON.stringify(usesOf('iron_bar')[0]));
      const own = ['tool_haft', 'pickaxe', 'marking_brush'], off = own.filter((id) => usesOf(id).join() !== 'Kept by Sell All Junk');
      if (off.length || lootToSell(own.map((id) => ({ id, qty: 2 }))).length) fails.push('AW-WS ' + when + ': with tools off ' + off.map((id) => id + ' reads ' + JSON.stringify(usesOf(id))).join(', ') + '; the junk sale takes ' + lootToSell(own.map((id) => ({ id, qty: 2 }))));
    };
    judge('before the server speaks', false);
    const a = hero(), b = hero();
    a.hear({ trades: {}, job: null }); judge('off', false);
    b.hear({ trades: {}, job: null, benches: true }); judge('on', true);
    a.hear(a.data.trade_jobs); judge('on, and another hero repeats what it heard before', true);
    b.hear({ trades: {}, job: null }); judge('off again', false);
    b.hear({ trades: {}, job: null, benches: true }); b.hear(null); judge('on, then jobs closed', false);
  }
  /* AW-81 */
  const { primaryOf, scratchOf } = await imp('src/shell/windows/inventory/state.js');
  const { settingsOf } = await imp('src/session/hunt-sections.js');
  const csOf = (slots) => ({ read: (k) => (k === 'hunt_settings' ? { preset: 0, slots, store: [] } : null) });
  const stOf = (bag, eq, slots) => { const cs = csOf(slots || []); return { cs, sc: scratchOf(cs), qty: new Map(bag), eq, bar: settingsOf(cs), shop: null, rules: null }; };
  const BOW = { weapon: 'shortbow', ammo: 'bronze_arrows' };
  const archer = stOf([['mithril_arrows', 2000], ['bronze_arrows', 50]], BOW);
  if (String(primaryOf(archer, 'mithril_arrows')) !== 'equip,Equip') fails.push('AW-81 2,000 Mithril Arrows in the bag offer ' + JSON.stringify(primaryOf(archer, 'mithril_arrows')) + ', want Equip (load them)');
  if ((primaryOf(archer, 'bronze_arrows') || [])[0] === 'equip') fails.push('AW-81 the loaded Bronze Arrows offer Equip again');
  /* a whetstone is worn in the same slot by a blade (a hunt-drops playtest at Level 16: no Equip on it) */
  const blade = stOf([['iron_whetstone', 40], ['coarse_whetstone', 9]], { weapon: 'iron_sword', ammo: 'coarse_whetstone' });
  if (String(primaryOf(blade, 'iron_whetstone')) !== 'equip,Equip' || (primaryOf(blade, 'coarse_whetstone') || [])[0] === 'equip') fails.push('AW-81 the whetstones offer ' + JSON.stringify([primaryOf(blade, 'iron_whetstone'), primaryOf(blade, 'coarse_whetstone')]));
  const { pickUpgrades, companyWearLines } = await imp('src/core/upgrade-pick.js');
  const ranged = (level) => ({ ranged: { xp: 1, level } });
  const quiver = (bag, level, equipment = BOW) => pickUpgrades({ bag: bag.map(([id, qty]) => ({ id, qty })), equipment, skills: ranged(level), level }).ops.ammo || null;
  const arrows = [['mithril_arrows', 2000], ['steel_arrows', 40], ['rune_arrows', 9]];
  const q = [quiver(arrows, 45), quiver(arrows, 20), quiver(arrows, 45, { weapon: 'bronze_sword' }), quiver([['steel_arrows', 9]], 45, { ...BOW, ammo: 'mithril_arrows' })];
  if (q.join() !== 'mithril_arrows,steel_arrows,,') fails.push('AW-81 Equip upgrades loads ' + JSON.stringify(q) + ' (want Mithril at Ranged 45, Steel at 20, nothing for a sword, never a lower rung over Mithril)');
  /* a +7% bane is offered however small the blow it is laid on: read out of a whole largest hit it rounded away (played 2026-12-22) */
  const wand = pickUpgrades({ bag: [{ id: 'wasp_sting', qty: 1 }], equipment: { weapon: 'apprentice_wand' }, skills: { magic: { xp: 1, level: 13 } }, level: 13 }).ops.weapon;
  if (wand !== 'wasp_sting') fails.push('AW-81 Equip upgrades over an Apprentice Wand at Level 13 answers ' + JSON.stringify(wand) + ', want Wasp Sting (the same wand with +7% against Vermin)');
  const hero = (slot, bag) => ({ slot, input: { bag, equipment: { ...BOW }, skills: ranged(45), level: 45, chosen: null, prefer: null, pieces: {} } });
  const lines = (heroes) => companyWearLines(heroes).filter((l) => l.equip_slot === 'ammo').map((l) => l.slot + ':' + l.item + (l.from !== undefined ? '<' + l.from : ''));
  const own = lines([hero(0, [{ id: 'mithril_arrows', qty: 2000 }])]), lent = lines([hero(0, []), hero(1, [{ id: 'mithril_arrows', qty: 2000 }])]);
  if (own.join() !== '0:mithril_arrows' || lent.join() !== '1:mithril_arrows') fails.push('AW-81 the company Start loads ' + JSON.stringify({ own, lent }) + ' (want each hero its own stack, none passed through Storage)');
  /* what a saved loadout wears (upgrade-pick.js loadoutNeeds): the most copies one of them wears, less the ones on; no plain copy for a Rare's slot; none for the
     one in use while the worn set fights as it does, all of it while it does not */
  const { loadoutNeeds } = await imp('src/core/upgrade-pick.js');
  const kit = (gear, o = {}) => ({ gear, discipline: 'shield', wearing: false, ...o }), rings = kit({ ring1: 'copper_ring', ring2: 'copper_ring', body: 'iron_platebody' });
  const needs = [[[rings, kit({ ring1: 'copper_ring' })], 'shield', { ring1: 'copper_ring' }], [[kit({ body: 'iron_platebody' }, { pieces: { body: 'x' } })], 'shield', {}],
    [[{ ...rings, wearing: true }], 'shield', {}], [[{ ...rings, wearing: true }], 'ranged', {}], [null, null, null]].map((a) => JSON.stringify(loadoutNeeds(.../** @type {[any, any, any]} */ (a)))).join(' ');
  if (needs !== '{"copper_ring":1,"iron_platebody":1} {} {} {"copper_ring":2,"iron_platebody":1} {}') fails.push('AW-81 saved loadouts need ' + needs);
  /* AW-82 */
  const { CONSUMABLES } = await imp('src/data/consumables.js');
  const storeFood = Object.keys(CONSUMABLES).find((id) => CONSUMABLES[id].source === 'store' && CONSUMABLES[id].kind === 'food');
  const slot = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }] });
  const tank = (slots) => stOf([['cooked_shark', 400]], { weapon: 'bronze_sword' }, slots);
  const food = [primaryOf(tank([slot(storeFood)]), 'cooked_shark'), primaryOf(tank([]), 'cooked_shark'), primaryOf(tank([slot('cooked_shark'), slot(storeFood)]), 'cooked_shark')].map(String);
  if (food.join('|') !== 'bar,Add to Action Bar|eat,Eat|eat,Eat') fails.push('AW-82 400 Cooked Shark offer ' + food.join(' | ') + ' (want Add to Action Bar while the bar buys ' + storeFood + ', else Eat)');
  const { assignToBar } = await imp('src/shell/bar-assign.js');
  let wire = null;
  const barCs = { read: csOf([slot(storeFood)]).read, setHuntOptions: async (p, o) => { wire = o.slots; return { ok: true }; } };
  await assignToBar(barCs, 'cooked_shark');
  const put = wire ? wire.slice(0, 2).map((w) => (w ? w.action.id + '@' + JSON.stringify(w.conditions) : null)) : null;
  if (!put || put[0] !== 'cooked_shark@' + JSON.stringify(slot(storeFood).conditions) || !String(put[1]).startsWith(storeFood + '@')) fails.push('AW-82 Add to Action Bar wrote ' + JSON.stringify(put) + ' (want the shark in front of the store slot, on its trigger)');
  /* AW-83 */
  const { foodOf } = await imp('src/shell/widgets/vitals-hub.js');
  const hub = (slots) => foodOf([{ id: 'cooked_shark', qty: 400 }], slots === null ? null : settingsOf(csOf(slots)));
  const f = [hub([slot(storeFood)]), hub([slot('cooked_shark')]), hub(null)].map((x) => x.n + '/' + (x.idle ? x.idle.qty : 0));
  if (f.join() !== '0/400,400/0,400/0') fails.push('AW-83 the food socket counts ' + f.join(', ') + ' (want 400 Cooked Shark idle while no slot names it)');
  /* ...and a Shop slot spends its own version, unless a slot of that version is switched Off (1670-own-version-first.sql: goods kept to sell) */
  const kept = [[slot('salted_shark')], [slot('salted_shark'), { ...slot('cooked_shark'), enabled: false }]].map((x) => hub(x)).map((x) => x.n + '/' + (x.idle ? x.idle.qty : 0));
  if (kept.join() !== '400/0,0/400') fails.push('AW-83 a Shop slot over its own version, then with that switched Off, counts ' + kept.join(', '));
  /* AW-83b (QA blind 12-11): food held only in Storage is what a start draws (1127, 1193), so the town socket counts it */
  const { foodStockOf } = await imp('src/shell/widgets/vitals-hub.js');
  const town = foodOf(foodStockOf([{ id: 'cooked_shark', qty: 5 }], [{ id: 'cooked_shark', qty: 150 }]), settingsOf(csOf([slot('cooked_shark')])));
  if (town.n !== 155) fails.push('AW-83b the town food socket counts ' + town.n + ' (want 155: 5 in the bag and 150 in Storage)');
  /* AW-83c (QA mid 12-11): four heroes in town over 292 in Storage. The slot's server count is this hero's share (1197) and the start
     draws it, so the socket says it too; food no slot names stays the bag plus Storage in the idle line. */
  const share = settingsOf(csOf([{ ...slot('cooked_shark'), count: 73 }]));
  const split = foodOf(foodStockOf([{ id: 'cooked_shark', qty: 12 }], [{ id: 'cooked_shark', qty: 280 }, { id: 'cooked_trout', qty: 50 }], share), share);
  if (split.n !== 73 || !split.idle || split.idle.qty !== 50) fails.push('AW-83c the town food socket counts ' + split.n + ', idle ' + JSON.stringify(split.idle) + ' (want 73, the slot\'s server count, and 50 Cooked Trout idle)');
  /* AW-83d the action bar's and Configure action's cost line in town says what the slot counts (played 2026-12-23: "300" on a Shop drink's slot over a tip
     that read "Cost: 1 Thin Turnip Juice (6 g)"), and with the hero's own kept on a slot switched Off it is the Shop's price again */
  const { spendable } = await imp('src/shell/widgets/vitals-hub.js'), { factsOf } = await imp('src/shell/action-facts.js');
  const tip = (slots) => {
    const store = [{ id: 'salted_shark', kind: 'heal', partner: 'cooked_shark', heals: 396, price: 44 }];
    const set = settingsOf({ read: (k) => (k === 'hunt_settings' ? { preset: 0, slots, store, on_empty: 'switch' } : null) }), at = { read: (k) => (k === 'bank' ? { cooked_shark: 280 } : null) };
    const f = factsOf({ type: 'consume', id: 'salted_shark' }, { bag: spendable(at, [{ id: 'cooked_shark', qty: 12 }], set), store, set });
    return f.cost + ' ' + f.numbers.join();
  };
  const own83 = (count) => ({ ...slot('salted_shark'), own: count === null ? null : { item: 'cooked_shark', count } });
  const tips = [tip([own83(73)]), tip([own83(null), { ...slot('cooked_shark'), count: 73, enabled: false }])];
  if (tips[0] !== 'Cost: 1 Cooked Shark, 73 left, then 1 Salted Shark (44 g) Restores ' + CONSUMABLES.cooked_shark.amount + ' health' || tips[1] !== 'Cost: 1 Salted Shark (44 g) Restores 396 health') fails.push('AW-83d the cost lines in town read ' + JSON.stringify(tips));
  /* AW-84 */
  const { tipHtml } = await imp('src/shell/windows/item-tip.js');
  const plain = (s) => s.replace(/<[^>]+>/g, '|');
  const worn = plain(tipHtml('iron_helm', { worn: 'iron_helm', temper: { rank: 3, cap: 5, seated: true, itemLevel: 20 }, imbue: { name: 'Fire Ward', msLeft: 20 * 3600000 } }));
  const bag = plain(tipHtml('iron_helm', {}));
  const il = Math.floor(Number(ITEMS.iron_helm && (ITEMS.iron_helm.iL || ITEMS.iron_helm.reqLv)));
  if (!worn.includes('|Item Level|' + (20 + 3 * TEMPER_STEPS.ilPerRank) + '|') || !worn.includes('|Temper|3 of 5|') || !worn.includes('|Imbued|Fire Ward · 20h left|')) fails.push('AW-84 a worn tempered, imbued helm\'s card reads ' + worn.slice(0, 300));
  if (!(il > 0) || !bag.includes('|Item Level|' + il + '|') || bag.includes('|Temper|')) fails.push('AW-84 a bag helm\'s card reads ' + bag.slice(0, 200));
  /* a Level-0 piece with two ranks seated is Item Level 2 (the local-world play: the card said none); arrows are a supply, no item Level */
  const leather = plain(tipHtml('leather_body', { worn: 'leather_body', temper: { rank: 2, cap: 1, seated: true, itemLevel: 0 } }));
  if (!leather.includes('|Item Level|' + 2 * TEMPER_STEPS.ilPerRank + '|') || !leather.includes('|Temper|2 of 5|')) fails.push('AW-84 a tempered Level-0 body\'s card reads ' + leather.slice(0, 300));
  if (plain(tipHtml('mithril_arrows', {})).includes('Item Level')) fails.push('AW-84 an arrow\'s card names an item Level');
  /* AW-85 */
  const { talentsOf } = await imp('src/session/talent-sections.js');
  const sec = (o) => ({ live: true, level: 20, hand: 'destruction', weapons: {}, hearth: {}, auto: false, ...o });
  /* 'level': every reset under the free Level (1473-talent-reset-free.sql); a label the server never sends reads as none */
  const rq = [sec({ reset: { available: true, price: 1200, free: null, paid_today: 2 } }), sec({ reset: { available: true, price: 0, free: 'first' } }), sec({ reset: { available: false, why: 'reset_limit', price: null } }),
    sec({ reset: { available: true, price: 0, free: 'level' } }), sec({ reset: { available: true, price: 0, free: 'gift' } })]
    .map((s) => JSON.stringify(talentsOf({ read: () => s }).reset));
  if (rq.join('|') !== '{"price":1200,"free":null,"paid":2}|{"price":0,"free":"first","paid":0}|null|{"price":0,"free":"level","paid":0}|{"price":0,"free":null,"paid":0}') fails.push('AW-85 the reset quote reads ' + rq.join(' | '));
  const { resetTalents } = await imp('src/session/talent-intents.js');
  let call = null;
  const acct = { server: { rpc: async (fn, args) => { call = [fn, args.p_slot, args.p_price, typeof args.p_idem]; return { ok: true, body: { ok: true } }; } } };
  await resetTalents(acct, { slot: 2, status: 'open' }, 1200);
  if (JSON.stringify(call) !== '["hr_talent_reset",2,1200,"string"]') fails.push('AW-85 Reset sends ' + JSON.stringify(call));
  const { talentWatch } = await imp('src/shell/talent-news.js');
  const watch = talentWatch();
  const at = (slot, s) => watch.news({ slot, read: (k) => (k === 'talents' ? s : null) }, () => false, 'Mira');
  const on = (n) => ({ destruction: { steps: { wildfire: n }, picks: {}, both: [], bonus: {} } });
  const told = [at(0, sec({ level: 4, weapons: on(1), auto: true })), at(0, sec({ level: 6, weapons: on(3), auto: true })),
    at(1, sec({ level: 4, weapons: on(1) })), at(1, sec({ level: 6, weapons: on(3) }))].map((x) => (x ? x.kind + ':' + x.text : null));
  if (told[0] !== null || told[1] !== 'talent:Mira: Auto-Allocate spent 2 Talent Points (Wildfire).' || told[2] !== null || told[3] !== null)
    fails.push('AW-85 the talent line reads ' + JSON.stringify(told) + ' (want nothing on a load or with the rule off, one line naming the road at a level-up)');
  /* AW-105 (live audit 2026-12-07): a Buy or Recruit press that cannot go looks off, by the server's values */
  const { gearBuyOff } = await imp('src/shell/windows/training.js');
  if (!gearBuyOff(450000, 3200) || !/450,000/.test(gearBuyOff(450000, 3200))) fails.push('AW-105 Training Buy is live on a purse short of the price: ' + gearBuyOff(450000, 3200));
  if (gearBuyOff(450, 3200) !== null || gearBuyOff(450, null) !== null) fails.push('AW-105 Training Buy is off on a purse that meets it, or an unknown one');
  const { recruitPressShown } = await imp('src/shell/windows/recruits-pane.js');
  if (recruitPressShown({ ready: false }) || !recruitPressShown({ ready: true }) || recruitPressShown(null)) fails.push('AW-105 Recruit shows before the server says the offer is ready');
  return fails;
}

const MUTANTS = [
  ['ff6: Training Buy is live on a short purse', 'src/shell/windows/training.js', 'Number.isSafeInteger(purse) && purse < price ? t(', 'false ? t('],
  ['ff6: Recruit shows before it is ready', 'src/shell/windows/recruits-pane.js', '!!o && o.ready === true', '!!o'],
  ['work switch: AW-WS an item names a tool or fitting no job makes yet', 'src/shell/item-lore.js', "if (isToolKind(j.kind) && !(lit && TOOLS_OPEN)) continue;", ''],
  ['work switch: AW-WS a tool still says how long it lasts', 'src/shell/item-lore.js', "const trade = TOOLS_OPEN && it.tag", "const trade = it.tag"],
  ['work switch: AW-WS the item\'s use ignores the switch', 'src/shell/bag-model.js', 'workSwitchOn() && BENCH_GOODS', 'BENCH_GOODS'],
  ['work switch: AW-WS no hero is followed', 'src/app/game-half.js', 'observeSessions(followWorkSwitch);', ''],
  ['work switch: AW-WS a section heard before is heard again', 'src/session/work-switch.js', 'section === undefined || section === heard', 'section === undefined'],
  ['work switch: AW-WS any section reads as on', 'src/session/work-switch.js', '!!section && section.benches === true', '!!section'],
  /* the fast-forward playtest (AW-80 .. AW-85): each fix taken back */
  ['ff6: Sell All junk sells carry-over parts again', 'src/shell/bag-model.js', ' || TEMPER_SPENDS.has(id) || carryParts().has(id) || benchSpends(id);', ' || TEMPER_SPENDS.has(id) || benchSpends(id);'],
  ['ff6: ammo offers Add to Action Bar, never Equip', 'src/shell/windows/inventory/state.js', "  if (loadsAmmo(st, id)) return ['equip', equipWord(st.sc, 'ammo', id)];\n", ''],
  ['ff6: a whetstone has no Equip', 'src/shell/windows/inventory/state.js', " || honeOf({ ammo: id }, ITEMS) === id)", ')'],
  ['ff6: Equip upgrades leaves the quiver alone', 'src/core/upgrade-pick.js', '  if (shot && !(shootsItem(role, ITEMS[worn.ammo], arm)', '  if (false && shot && !(shootsItem(role, ITEMS[worn.ammo], arm)'],
  ['ff6: the quiver loads a lower rung', 'src/core/upgrade-pick.js', '!a || rq(id) > rq(a) ? id : a', '!a || rq(id) < rq(a) ? id : a'],
  ['ff6: the company passes one arrow through Storage', 'src/core/upgrade-pick.js', " || (eq === 'ammo' && !(left.get(slot).get(id) > 0))) continue;", ') continue;'],
  ['ff6: packed food offers Eat while the bar buys the store\'s', 'src/shell/windows/inventory/state.js', "foodToBar(st, id) ? ['bar', t('prep.put_on_bar')] : ['eat', t('bar.verb_eat')]", "['eat', t('bar.verb_eat')]"],
  ['ff6: the town food socket leaves Storage out (qa 12-11)', 'src/shell/widgets/vitals-hub.js', '  if (!bank || !bank.length) return bag;', '  return bag;'],
  ['ff6: the town food socket counts all of Storage over the slot\'s share (qa mid 12-11)', 'src/shell/widgets/vitals-hub.js', "if (own && m.has(own.id)) m.set(own.id, own.n);", ''],
  ['ff6: the HUD counts food no slot names', 'src/shell/widgets/vitals-hub.js', '    if (named && !named.has(l.id)) { if (!idle || l.qty > idle.qty) idle = l; continue; }\n', ''],
  ['ff6: the card hides the slot\'s Temper', 'src/shell/windows/item-tip.js', "  if (tp && tp.rank) h += tl(", "  if (false) h += tl("],
  ['ff6: the card leaves Temper out of the item Level', 'src/shell/windows/item-tip.js', ' + (tp && tp.seated ? tp.rank * TEMPER_STEPS.ilPerRank : 0);', ' + 0;'],
  ['ff6: the section drops the reset quote', 'src/session/talent-sections.js', '    reset: quoteFrom(sec.reset), on', '    reset: null, on'],
  ['ff6: a press of the player\'s own is told as the rule\'s', 'src/shell/talent-news.js', ' || !tl.auto || ', ' || '],
  /* QA pass 14 (AW-63b): a hero new to the party reads Rejoin */
  ['qa14: a seat that never went reads Rejoin', 'src/hunt-view/summary-model.js', "return mine && mine.ended ? 'hunts.rejoin' : 'hunts.join';", "return 'hunts.rejoin';"],
  /* QA pass 9 (AW-63q): All characters' party labels and the Combat tab's empty line */
  ['qa9: a party with no ground picked reads a hunt', 'src/shell/windows/characters.js', "  if (!party.hunt || !party.anyHunting) return t(party.isLeader ? 'heroes.party_leads_bare' : 'heroes.party_in_bare');\n", ''],
  ['qa9: AW-63s an Alerts box reads "on"', 'src/shell/windows/characters.js', "    attr(box, 'aria-label', alertBoxName(box.getAttribute('data-kind'), hero));\n", ''],
  ['qa11: a party home reads the ground it last took', 'src/shell/windows/characters.js', '!party.hunt || !party.anyHunting', '!party.hunt'],
  ['qa9: the Parties line runs its two labels together', 'src/shell/windows/characters.js',"count + '\\n' + t('heroes.parties_how_phone')", "count + t('heroes.parties_how_phone')"],
  ['qa9: the Combat tab says No combat yet after a hunt it never saw', 'src/shell/windows/chat-combat.js', "  return h && h.ended && !logged ? t('log.unviewed') : t('log.none');", "  return t('log.none');"],
  /* QA pass 7: a food only Storage holds reads "none left" and offers nothing */
  ['plans: a food in Storage says none left', 'src/shell/hunt-go.js', 'stored.get(p.own.id) || 0 : p.own.n - bag;', 'stored.get(p.own.id) || 0 : 0;'],
  /* the 12-11 QA (1197-party-storage-draw.sql): the town line says all of Storage, not this hero's share (four heroes each read 292) */
  ['plans: the town line says all of Storage, not the share', 'src/shell/hunt-go.js', 'stored.get(p.own.id) || 0 : p.own.n - bag;', 'stored.get(p.own.id) || 0 : stored.get(p.own.id) || 0;'],
  /* QA pass 8: the phone's Risk mark sits against the ground's name */
  ['plans: the hunt bar mark loses its gap', 'src/styles/hunt.css', '  .ht-ground .ht-mark { flex: none; white-space: nowrap; margin-left: .35em; }', '  .ht-ground .ht-mark { flex: none; white-space: nowrap; }'],
  /* QA pass 8: the sheet ask has no time limit */
  ['plans: a sheet ask that never settles hangs', 'src/shell/windows/character/sheet-ask.js', '  timer = timers.setTimeout(', '  timer = null && timers.setTimeout('],
  /* QA pass 8: a purse under the reserve enters without a word */
  ['plans: a purse under the reserve is not said', 'src/shell/hunt-go.js', 'const under = paysStore', 'const under = false && paysStore'],
  /* QA pass 8: a bag pocket's compare gets no worn set */
  ['plans: a bag tip drops the worn set', 'src/shell/windows/inventory/actions.js', '    equipment: st.eq,\n', ''],
  /* QA pass 8: a food the bag carries hides the bigger Storage stack */
  ['plans: a carried food hides the Storage stack', 'src/shell/hunt-go.js', ': p.own.n - bag;', ': bag > 0 ? 0 : p.own.n - bag;'],
  ['plans: a food in Storage offers no Withdraw', 'src/shell/hunt-go.js', "    const take = parts.filter((p) => p.own && p.own.stored > 0).map((p) => ({ item: p.own.id, qty: p.own.stored }));", '    const take = [];'],
  ['item truth: a whetstone is fired from a bow again', 'src/shell/item-lore.js', "if (it.reqSkill === 'melee') return t('item.ammo_whetstone'", "if (it.reqSkill === 'melee') return t('item.ammo_shot_bow'"],
  ['item truth: a kit stone says sell it', 'src/shell/item-lore.js', "Number(it.v) > 0 ? t('item.sell_it') : ", "true ? t('item.sell_it') : "],
  ['item truth: a fitting is headed Material', 'src/shell/item-lore.js', "t(fitOf(id) ? 'work.fit_label' : 'item.type_tool')", "t('item.type_tool')"],
  ['item truth: a seed says sell it', 'src/shell/item-lore.js', "  if (it.seed) out.push(t('item.plant_it'));\n", ''],
  /* lane/a-key-never-junk: the Hall Key back under Junk, so Sell all junk sells it */
  ['item truth: a key files as junk again', 'src/shell/bag-model.js', "  if (it.opens) return 'other';\n", ''],
  ['item truth: Sell All loot ignores the House', 'src/shell/bag-model.js', ' && !(needs && needs.has(r.id))', ''],
  ['item truth: a gated room counts as a next step', 'src/shell/bag-model.js', 'if (r.next && r.opens <= home.tier && r.next.need <= home.tier) step(r.next);', 'if (r.next) step(r.next);'],
  ['item truth: Sell All junk sweeps a Material', 'src/shell/bag-model.js', "return (items || []).filter((r) => kindOf(r.id) === 'junk' && ", "return (items || []).filter((r) => kindOf(r.id) !== 'gear' && "],
  ['item truth: an easy source lists the drop too', 'src/shell/item-lore.js', 'const drop = !easy && r.drops.length ?', 'const drop = r.drops.length ?'],
  ['item truth: a hard source hides the drop', 'src/shell/item-lore.js', 'const drop = !easy && r.drops.length ?', 'const drop = false ?'],
  ['item truth: no-book-value says nothing', 'src/shell/item-lore.js', "if (!(Number(it.v) > 0) || it.bop) return t('item.own_use')", "if (false) return t('item.own_use')"],
  ['item truth: a kit item says the Weighhouse lists it', 'src/shell/item-lore.js', "return isStartKit(id) ? t(", "return false ? t("],
  ['item truth: the kit\'s food says the Shop buys it', 'src/shell/item-lore.js', "it.heals > 0 ? 'item.own_use' : 'item.kit_unlisted'", "'item.kit_unlisted'"],
  ['item truth: the Weighhouse has one vague reason', 'src/shell/market-words.js', "whynot: Object.prototype.hasOwnProperty.call(WHY_NOT, why) ? ': ' + WHY_NOT[why] + '.' : '.'", "whynot: '.'"],
  /* post-140 audit C12: a one-line card with no room for its words stands whole; More/Less a word apart */
  ['item truth: panel: a line with no room for its words stays a line (post-140 C12)', 'src/shell/launcher-coach.js', "  if (p.classList.contains('is-line') && words.clientWidth < Math.min(words.scrollWidth, LINE_WORDS_MIN_PX)) {", '  if (false) {'],
  ['item truth: panel: a card stood whole goes back to a line on the next paint (post-140 C12)', 'src/shell/launcher-coach.js', "  if (p.getAttribute('data-fit') === 'whole') { if (!more.hidden) more.hidden = true; return; }\n", ''],
  ['item truth: panel: More runs into the words (post-140 C12)', 'src/shell/launcher-coach.js', "    + (line ? ' <button type=\"button\" class=\"hs-coach-more\"", "    + (line ? '<button type=\"button\" class=\"hs-coach-more\""],
  ['item truth: panel: the line over her board goes', 'src/shell/windows/tally.js', "  if (!tally.weight) return suggest ? '' : t('tally.no_weight');\n", "  return '';\n"],
  ['item truth: panel: the sale hides its rares', 'src/shell/item-lore.js', "rare.length ? t('item.sells_rares', { items: listWords(rare) }) : ''", "''"],
  ['item truth: panel: a coach card takes the window', 'src/shell/launcher-coach.js', "(line ? ' is-line' : '')", "''"],
  ['plans: AW-21 a practice weapon waits on a tie', 'src/shell/upgrade-plan.js', '...pastPractice(o), asRare', '...o, asRare'],
  ['item truth: panel: a full bag says nothing', 'src/shell/windows/inventory/index.js', "  return used >= cap ? t('satchel.bag_full", "  return false ? t('satchel.bag_full"],
  ['item truth: panel: a request already answered still toasts (AW-61)', 'src/shell/social-watch.js', "(a.kind === 'friend' && !asked.has(a.id)) || ", ''],
  ['item truth: panel: a message already read still toasts (AW-61)', 'src/shell/social-watch.js', " || (a.kind === 'whisper' && !unread.has(a.peer))", ''],
  ['item truth: Before you go never looks in Storage', 'src/shell/hunt-go.js', 'const could = drawable(carried, stored);', 'const could = carried;'],
  ['item truth: Before you go hides the spare juice', 'src/shell/hunt-go.js', "const spare = usable && HEADS_UP_KINDS.has(kind) ? spareWords(kind, some, barNames(s), carriedOnly) : '';", "const spare = '';"],
  ['item truth: Before you go nags about what is on the bar', 'src/shell/hunt-go.js', "const barNames = (s) => new Set(s.slots.filter((sl) => !sl.empty && sl.enabled !== false && sl.action.type === 'consume').flatMap((sl) => [sl.action.id, ownVersionOf(sl.action.id, s.slots)]));", 'const barNames = () => new Set();'],
  ['item truth: Before you go calls the own version of a Shop drink unused', 'src/shell/hunt-go.js', '.flatMap((sl) => [sl.action.id, ownVersionOf(sl.action.id, s.slots)]));', '.map((sl) => sl.action.id));'],
  ['ff6: the tip prices and heals by the Shop\'s row over the hero\'s own version', 'src/shell/cast-facts.js', 'return qtyOf(c && c.bag, twin) > 0 ? twin : id;', 'return id;'],
  ['ff6: in town the tip reads the bag without Storage', 'src/shell/widgets/vitals-hub.js', '(huntBagOf(cs) ? bag : foodStockOf(bag, bankOf(cs), set));', 'bag;'],
  ['ff6: a slot switched Off does not keep its food', 'src/data/consumables.js', 's.enabled === false && s.action.id === twin', 'false'],
  ['plans: AW-64 a Shop slot hides the own version it spends first', 'src/shell/hunt-go.js', 'own: sl.twin && sl.twin.n > 0 ? { ...sl.twin } : null,', 'own: null,'],
  ['item truth: no drink slot, no word', 'src/shell/hunt-go.js', "if (spare) out.push({ id: kind, bar: spare.id, text: t('hunting.no_bar_slot'", "if (false) out.push({ id: kind, bar: spare.id, text: t('hunting.no_bar_slot'"],
  ['item truth: panel: own stock goes behind the store again', 'src/shell/bar-assign.js', 'const store = named ? -1 : storeSlotFor(wire, id);', 'const store = -1;'],
  ['item truth: panel: own stock keeps its own lower condition', 'src/shell/bar-assign.js', 'conditions: conditions.map((c) => Object.assign({}, c)), join };', 'conditions: startConditions(action), join };'],
  ['item truth: panel: a named slot is overridden', 'src/shell/bar-assign.js', 'const store = named ? -1 : storeSlotFor(wire, id);', 'const store = storeSlotFor(wire, id);'],
  ['item truth: panel: a member starts a hunt', 'src/hunt-view/summary-model.js', "return party.isLeader ? { how: 'party', why: '' } : { how: null, why: t('summary.again_leader'), led: true };", "return party.isLeader ? { how: 'party', why: '' } : { how: 'enter', why: '' };"],
  ['item truth: panel: a member cannot go back in', 'src/hunt-view/summary-model.js', "return party.hunt === hunt ? { how: 'enter', why: '' } :", "return false ? { how: 'enter', why: '' } :"],
  ['item truth: panel: the leader enters alone', 'src/hunt-view/summary-model.js', "return party.isLeader ? { how: 'party', why: '' } :", "return party.isLeader ? { how: 'enter', why: '' } :"],
  /* (three fuel run mutants, Burn all's old number, a finished run read as working and a run over at once, retired with their subject:
     lane/cloud-retire-flame-skill, 2026-12-05) */
  ['item truth: a closed whisper line comes back on a reload (AW-61)', 'src/shell/alerts.js', "const DEDUPE = new Set(['ended', 'death', 'party', 'whisper', 'release']);", "const DEDUPE = new Set(['ended', 'death', 'party', 'release']);"],
  ['item truth: panel: a whisper toasts for every line', 'src/shell/social-watch.js', '      if (had) { had.id = id; had.text = whisperWords(c.name); }\n      else alerts.say(', '      alerts.say('],
  ['item truth: a closed whisper line says only its first whisper closed (AW-61)', 'src/shell/social-watch.js', '      if (had) { had.id = id; had.text = whisperWords(c.name); }', '      if (had) continue;'],
  ['item truth: panel: a whisper with no news toasts', 'src/shell/social-watch.js', 'const last = c.unread > 0 ?', 'const last = true ?'],
  ['item truth: panel: a friend request stays silent', 'src/shell/social-watch.js', "alerts.say(cs, { id: 'friend:' + p.id,", "if (0) alerts.say(cs, { id: 'friend:' + p.id,"],
  ['item truth: the Rare pick says No matches over the Rare pieces (FF round 3 pass G)', 'src/shell/windows/inventory/grid.js', "if (st.prefs.cat === 'rare' && !st.sc.query && rarePieces(st)) return", "if (false) return"],
  ['item truth: Before you go offers no Add to Action Bar (FF round 3 pass G)', 'src/shell/hunt-go.js', 'out.push({ id: kind, take, ...(spareId ? { bar: spareId } : {}), ...(cook ? { cook: cook.job } : {}), text:', 'out.push({ id: kind, take, ...(cook ? { cook: cook.job } : {}), text:'],
  ['item truth: panel: a pending friend request or invite is saved as seen (FF round 3 pass I)', 'src/shell/alerts.js', 'if (!c.transient && !WAITS.has(c.kind) && c.kind !== \'away\') keepSeenByAll(cs, stored, ids);', 'if (!c.transient && c.kind !== \'away\') keepSeenByAll(cs, stored, ids);'],
  ['item truth: panel: an id an older page saved silences a waiting line', 'src/shell/alerts.js', 'if (WAITS.has(c.kind) ? mine.has(c.id) : wasSeen(cs, c.id)) return false;', 'if (wasSeen(cs, c.id)) return false;'],
  ['item truth: panel: a live whisper fills the saved list', 'src/shell/alerts.js', '    if (!c.transient && !WAITS.has(c.kind) && c.kind !== \'away\') keepSeen', '    if (!WAITS.has(c.kind) && c.kind !== \'away\') keepSeen'],
  ['plans: AW-21 Equip upgrades puts a shield on', 'src/core/upgrade-pick.js', "const STYLE_SLOTS = new Set(['shield', 'ammo']);", "const STYLE_SLOTS = new Set(['ammo']);"],
  ['plans: AW-21 a hero with no weight stays bare (played 2026-11-04)', 'src/core/upgrade-pick.js', "return chosen || wornWeightOf(equipment || {}) || suitedWeight(role, ITEMS[(equipment || {}).weapon]);", "return chosen || null;"],
  /* THE WEIGHT RULE (designer ruling 2b of 2026-11-18, undoing the 139 audit's B6): (1) a bare armor slot takes any weight that beats bare, and with
     no piece of the hero's weight in a tie the one that guards most; (2) a worn piece off the weight chosen at Tamsin's moves to it, never to a lower tier */
  ['plans: AW-21 a bare armor slot waits for the hero\'s weight (B6 back, ruling 2b)', 'src/core/upgrade-pick.js', "meets(it, o.skills, o.level) && weightFits(curIt, it, o.chosen)\n", "meets(it, o.skills, o.level) && weightFits(curIt, it, o.chosen) && !(!curIt && o.prefer && ARMOUR_SLOTS.includes(slot) && weightOf(it) !== o.prefer)\n"],
  ['plans: AW-21 a bare slot waits for a weight the bag doesn\'t hold', 'src/core/upgrade-pick.js', "if (bare || front.every((c) => plainTie(c, front[0]))) front = [front.reduce(", "if (bare && !front.some((c) => ITEMS[c.id].cut)) front = [front.reduce("],
  ['plans: AW-21 a worn piece off the chosen weight never moves (ruling 2b)', 'src/core/upgrade-pick.js', "  if (offWeight(cur, chosen)) return weightOf(it) === chosen && notLower(it, cur);\n", ''],
  ['plans: AW-21 an empty slot takes a Fitted or Reinforced cut over the plain piece', 'src/core/upgrade-pick.js', "(cut(a) - cut(c)) || ", ""],
  ['plans: AW-21 a tie is broken over a worn piece', 'src/core/upgrade-pick.js', "if (bare || front.every((c) => plainTie(c, front[0]))) front = [front.reduce(", "if (true) front = [front.reduce("],
  ['plans: AW-21 the server wears a locked stack', 'src/core/upgrade-pick.js', " && !locked.has(id)).map(", ").map("],
  ['plans: AW-21 a worn piece off the chosen weight moves to a lower tier (ruling 2b)', 'src/core/upgrade-pick.js', " && notLower(it, cur);\n", ";\n"],
  ['plans: AW-21 a move to the chosen weight hides what it gives up (ruling 2b)', 'src/shell/upgrade-plan.js', '.concat((p.costs || []).slice(0, gains))', ''],
  ['plans: AW-21 the window never reads the role', 'src/shell/widgets/upgrade-line.js', "prefer: preferredWeight(chosen, eq, s ? s.role : null) };", "prefer: chosen };"],
  ['plans: AW-21 the server dresses a hero in the weight Tamsin pays it in', 'src/core/upgrade-pick.js', "const chosen = dressWeight(equipment);", "const chosen = (read('tally') || {}).weight || null;"],
  ['plans: AW-21 only a tank is dressed in its role\'s weight', 'src/core/upgrade-pick.js', "suitedWeight(roleForWeapon(wornRoleKey(equipment, ITEMS)), ITEMS[equipment.weapon]) : null;", "({ tank: 'heavy' })[roleForWeapon(wornRoleKey(equipment, ITEMS))] || null : null;"],
  ['plans: Equip upgrades lets a set bonus hold a hero below the next tier', 'src/core/upgrade-pick.js', '  const set = !fits.some((id) => tierStep(ITEMS[id], curIt)) && !free.some((p) => tierStep(ITEMS[p.base], curIt));', '  const set = true;'],
  ['plans: AW-21 a piece\'s resistance is not on its card (lane/c-krell-uniques)', 'src/shell/bag-model.js', "    if (v > 0) out.push({ key: 'resistPm.' + k, label: resistLabel(k), value: v, text: '−' + cutWords(v) });\n", ''],
  ['plans: AW-21 the card reads a resistance as a tenth of itself', 'src/shell/bag-model.js', "    if (v > 0) out.push({ key: 'resistPm.' + k, label: resistLabel(k), value: v, text: '−' + cutWords(v) });", "    if (v > 0) out.push({ key: 'resistPm.' + k, label: resistLabel(k), value: v, text: '−' + cutWords(v / 10) });"],
  ['plans: AW-21 the comparison never names a resistance', 'src/shell/bag-model.js', "    if (d) out.push({ label: resistLabel(k), delta: d, text: (d > 0 ? '−' : '+') + cutWords(d) });\n", ''],
  ['plans: AW-21 the card calls every resistance by one name', 'src/shell/bag-model.js', "const resistLabel = (k) => { const v = { element: t('monster.el_' + k) };", "const resistLabel = (k) => { const v = { element: t('monster.el_ember') };"],
  /* A PIECE'S BANE ON ITS CARD AND COMPARE; THE CARD'S LINE ON THE HERO'S GROUND (lane/a-compare-lines, lane/a-honest-lines; re-landed by lane/a-honesty-rescue) */
  ['plans: AW-21 the card drops a piece\'s bane', 'src/shell/bag-model.js', "    if (v > 1e-9) out.push({ key: 'bane.' + c, label: baneLabel(c), value: v, text: '+' + pctWords(v) });\n", ''],
  ['plans: AW-21 the compare drops a piece\'s bane', 'src/shell/bag-model.js', "    if (Math.abs(d) > 1e-9) out.push({ label: baneLabel(c), delta: d, text: (d > 0 ? '+' : '−') + pctWords(Math.abs(d)) });\n", ''],
  ['plans: AW-21 an item card says nothing of what it does on the hero\'s ground', 'src/shell/item-lore.js', '  return lines.length ? { ground: huntName(g.hunt)', '  return lines.length && false ? { ground: huntName(g.hunt)'],
  ['plans: AW-21 an item card\'s ground line skips the resistance', 'src/shell/item-lore.js', '    if (hit.length && pm > 0) lines.push(', '    if (false) lines.push('],
  ['plans: AW-21 an item card\'s ground line names monsters that are not of the bane\'s kind', 'src/shell/item-lore.js', '  for (const m of ms) { const k = baneMultFor(classOfMonster(MONSTERS[m]), ix);', '  for (const m of ms) { const k = Math.max(...Object.values(ix || { x: 1 }));'],
  ['plans: AW-21 a hall boss\'s piece comes from nowhere a player can reach', 'src/shell/hunt-ground-facts.js', "    if (boss && ((rowsOn(g)[boss] || {}).drops || []).some((d) => d && d.id === item)) standing.push({ g, names: [MONSTERS[boss].name] });\n", ''],
  ['plans: AW-21 a hall piece\'s link opens a hunt page that does not exist', 'src/shell/hunt-ground-facts.js', "  return standing.length ? { kind: 'hunt', hunt: pageOf(standing[0].g) }", "  return standing.length ? { kind: 'hunt', hunt: standing[0].g.hunt }"],
  ['plans: AW-21 a bane is a reason to skip the blade again', 'src/core/upgrade-pick.js', "it.effects.some((e) => e !== 'bane')", 'it.effects.length'],
  ['plans: AW-21 a worn bane is traded for plain numbers', 'src/core/upgrade-pick.js', '  if (traits) for (const c of MONSTER_CLASSES) { const side = baneSide(a, b, c); if (side < 0) return false; if (side > 0) more = true; }\n', ''],
  ['plans: AW-21 a resistance is no number (lane/a-next-steps)', 'src/core/upgrade-pick.js', '  if (traits) for (const k of resistsIn(a, b)) { if (resistOf(a, k) < resistOf(b, k)) return false; if (resistOf(a, k) > resistOf(b, k)) more = true; }\n', ''],
  ['plans: AW-21 a resistance counts with nothing in range dealing it', 'src/core/upgrade-pick.js', '(k in a.resist || k in b.resist) && a.threats.has(k)', '(k in a.resist || k in b.resist)'],
  ['plans: AW-21 a worn resistance is lost in silence', 'src/core/upgrade-pick.js', "const lost = [...(slot === 'weapon' ? banesLost(now, after) : []), ...resistsLost(now, after)];", "const lost = slot === 'weapon' ? banesLost(now, after) : [];"],
  ['plans: AW-21 a spell\'s element is no threat', 'src/core/upgrade-pick.js', 'if (r && !mends(r)) out.add(r.element || PHYSICAL);', 'if (r && !mends(r)) out.add(PHYSICAL);'],
  ['plans: AW-21 a bane is a reason with no such monster in range (F15)', 'src/core/upgrade-pick.js', 'OPEN_HUNTS.filter((h) => Array.isArray(h.band) && !(level < h.band[0] || level > h.band[1]))', 'OPEN_HUNTS.filter((h) => Array.isArray(h.band))'],
  ['plans: AW-21 a worn off-hand stays for a better one of its kind (F8)', 'src/core/upgrade-pick.js', '    for (const slot of UPGRADE_SLOTS.concat(OFFHAND)) {', '    for (const slot of UPGRADE_SLOTS) {'],
  ['plans: AW-21 a worn bane keeps the blade in silence (designer small call 2, 2026-11-11)', 'src/core/upgrade-pick.js', '  if (!front.length) return tradeOf(slot, cur, now, fits, worn, o, set);', '  if (!front.length) return null;'],
  ['plans: AW-25 the death line ignores the Blessings', 'src/shell/hunt-list.js', '  const cut = Number.isInteger(cutPermille) && cutPermille > 0 ?', '  const cut = false ?'],
  ['plans: AW-32 a plan that ran reads nothing set', 'src/shell/loot-dispatch.js', "Object.values(rules.loot).some((v) => MOVES.has(v) || OPENS.has(v)) ? t('shop.dispatch_all_moved')", "false ? t('shop.dispatch_all_moved')"],
  ['plans: AW-27 a shared cooldown reads as never firing', 'src/data/text/bar.js', "  shared_cooldown: 'Shares a cooldown with {action} in slot {slot}.',", "  shared_cooldown: 'Never fires. {action} in slot {slot} always goes first.',"],
  ['plans: Equip upgrades sees no worth in a ring\'s perks', 'src/core/upgrade-pick.js', '  for (const p of perksIn(a, b)) { if (perkOf(a, p) < perkOf(b, p)) return false; if (perkOf(a, p) > perkOf(b, p)) more = true; }\n', ''],
  ['plans: Before you go names a struck spell without its fix', 'src/shell/hunt-go.js', "fixes: fixes.length ? t('hunting.pick_on_the_slot'", "fixes: fixes.length > 9 ? t('hunting.pick_on_the_slot'"],
  ['plans: H47 one piece of food left over is a line', 'src/shell/hunt-go.js', '|| r.qty > 4)', '|| r.qty > 0)'],
  ['plans: H47 weak food names a slot number again', 'src/shell/windows/hunt-iron-prep.js', 'l.weak ? weakRow(l.weak, h, hunt) :', 'false ? null :'],
  ['plans: H47 a press on a hero\'s line acts for the hero on screen', 'src/shell/windows/hunt-detail.js', "ctx.peers().find((o) => String(o.slot) === el.getAttribute('data-slot')) || cs", 'cs'],
  ['plans: AW-27 store food too weak for the ground goes unsaid', 'src/shell/hunt-go.js', '    const weak = weakFoodLine(s, o && o.hunt, v.level, v.hpMax);\n    if (weak) out.push(weak);\n', ''],
  ['plans: AW-27 a store food just under the floor reads as enough', 'src/shell/weak-food.js', 'if (food === null || heal === null || heal >= want) return null;', 'if (food === null || heal === null || heal * 2 >= want) return null;'],
  ['plans: AW-27 a floor speaks under its band (139 audit B2)', 'src/shell/weak-food.js', 'return !Number.isInteger(level) || !Array.isArray(band) || level >= band[0];', 'return true;'],
  /* post-140 audit C5: Hunt prep's checklist says the weak food the ground's page says; a hero at the yard is in town */
  ['plans: AW-27 Hunt prep\'s checklist reads ready over a weak store food (post-140 C5)', 'src/shell/readiness.js', "    if (weak) { checks.push({ id: weak.id, ok: false, text: weak.text }); short.push(t('prep.ready_short_food_weak')); }\n", ''],
  ['plans: AW-27 Hunt prep judges the bar with no Level (post-140 C5)', 'src/shell/readiness.js', 'const weak = weakFoodLine(s, ground || null, v.level, v.hpMax);', 'const weak = weakFoodLine(s, ground || null, null, v.hpMax);'],
  ['plans: AW-32 a hero at the yard is out of town', 'src/shell/training-words.js', '  return !!h && !h.ended && !trainedBy(h.huntId);', '  return !!h && !h.ended;'],
  ['plans: AW-32 a hunt is in town', 'src/shell/training-words.js', '  return !!h && !h.ended && !trainedBy(h.huntId);', '  return false;'],
  ['plans: AW-106 the yard reads as a hunt (post-140 C7)', 'src/shell/training-words.js', "(trainsNow(cs) ? t('training.busy') : huntWords)", 'huntWords'],
  ['plans: AW-106 training counts as hunting', 'src/session/party-sections.js', '  if (!trainingPhrase(huntId)) return', '  if (true) return'],
  ['plans: AW-106 a hero at the yard is ready to hunt', 'src/shell/command-model.js', "out = hunting || doing.kind === 'training'", 'out = hunting'],
  ['plans: AW-106 the hero list drops a hero that trains', 'src/session/roster-read.js', "['hunting', 'training', 'busy']", "['hunting', 'busy']"],
  ['plans: AW-106 a friend at the yard reads hunting', 'src/shell/windows/friends.js', "d && d.kind === 'hunting' ? trainingPhrase(d.hunt) : null", 'null'],
  ['plans: AW-106 a clan member at the yard reads hunting', 'src/shell/windows/clan.js', "d && d.kind === 'hunting' ? trainingPhrase(d.hunt) : null", 'null'],
  ['plans: AW-106 a start held by the yard names a hunt', 'src/shell/intent-words.js', "x.error === 'hunt_open' && trainedBy(x.hunt)", 'false'],
  ['plans: AW-106 an own seat at the yard reads in town', 'src/shell/training-words.js', '  return new Set(own.filter(trainsNow)', '  return new Set([].filter(trainsNow)'],
  ['plans: AW-106 the Party window says a trainee hunts', 'src/shell/windows/party-iron.js', '!!mine && trainsNow(mine)', 'false'],
  ['plans: AW-104 the doll\'s weapon list sums every style (post-140 C6)', 'src/shell/bag-model.js', "  if (slot !== 'weapon') return fits.slice().sort((a, b) => sum(b) - sum(a));", "  if (true) return fits.slice().sort((a, b) => sum(b) - sum(a));"],
  ['plans: AW-27 the weak food line names no slot', 'src/shell/weak-food.js', "return t('prep.food_weak' + hp, Object.assign(vars, { where }));", "return t('prep.food_weak' + hp, Object.assign(vars, { where: '' }));"],
  ['plans: AW-27 a heal read from the client copy when the server sent none', 'src/shell/weak-food.js', 'return r && Number.isInteger(r.amount) ? r.amount : null;', "return r && Number.isInteger(r.amount) ? r.amount : ((CONSUMABLES[id] || {}).amount || null);"],
  ['plans: AW-27 every Level is told the first food', 'src/shell/weak-food.js', 'storeFoodAt(level) : null', 'storeFoodAt(1) : null'],
  ['plans: AW-27 a party is never told its food is weak', 'src/shell/slot-waits.js', "c.source !== 'store' || !f.ground) return null;", "c.source !== 'store' || !f.ground || f.party > 1) return null;"],
  ['plans: AW-27H a hero at a job shows its Stamina', 'src/shell/windows/hunt-strip.js', "  if (openJobOf(cs)) return t('work.jobs_working');\n", ''],
  ['plans: AW-27H the strip shows only the heroes there', 'src/shell/windows/hunt-strip.js', "for (let i = seats.length; i < PARTY.maxSize; i++) seats.push({ key: 'e' + i });", ''],
  ['plans: AW-27H a region\'s tab keeps another region\'s ground', 'src/shell/windows/hunts-iron.js', 'const here = inRegion(list, region), rec', 'const here = list, rec'],
  ['plans: AW-27H the loaded half misses a name the window calls', 'src/shell/windows/hunts-iron.js', 'patchIronGround, patchTabs, homeWords, backWords } from', 'patchIronGround, homeWords, backWords } from'],
  ['plans: AW-27H Steady reads a death', 'src/shell/windows/hunt-facts.js', "const safe = (risk) => risk === 'careful' || risk === 'steady';", "const safe = (risk) => risk === 'careful';"],
  ['plans: AW-27H a Blessing leaves the skill loss whole', 'src/shell/windows/hunt-facts.js', 'LOSS_PCT * (1000 - least) / 100', 'LOSS_PCT * 1000 / 100'],
  ['plans: AW-27H a plaque reads the estimate again', 'src/shell/windows/hunts-iron.js', "text(pay.lastElementChild, xp ? millions(best.xpH) : '');", "text(pay.lastElementChild, String(v.est || ''));"],
  ['plans: AW-27H an estimate stands beside the ground again', 'src/shell/windows/hunt-facts.js', "  return { share, death };", "  return { share, death, hunting: v.est ? [['hunts.f_xp_h', String(v.est.xp), '']] : [] };"],
  ['plans: AW-27H Equipment lists the materials', 'src/shell/hunt-ground-facts.js', "(d.band === 'scarce') !== gear || ", ''],
  ['plans: AW-27 a club hero is warned about another weapon', 'src/shell/hunt-go.js', 'if (moveOffWeapon(s.discipline, a.id)) return null;', ''],
  ['plans: AW-64s a slot\'s cost says one store rune a cast', 'src/shell/cast-facts.js', "k.rune.source === 'store' ? t('bar.cost_price_casts',", "false ? t('bar.cost_price_casts',"],
  ['plans: AW-64s the shop rune list says each', 'src/data/text/bar.js', "  shop_rune_plain: '{name}, {price} gp per {n} casts',", "  shop_rune_plain: '{name}, {price} gp each',"],
  ['plans: AW-64s the creation card says one rune a cast', 'src/data/how-to-play.js', "cost: 'Fireball uses Fire runes and some mana.", "cost: 'Each Fireball uses 1 rune and some mana."],
  ['plans: AW-64 the store\'s arrows read as one gold a shot', 'src/shell/hunt-go.js', "x2: t('prep.per_shots', { n: sheafOfStore(st) }) })));", "x2: '' })));"],
  ['plans: AW-27 three spells read as a fallback ("then")', 'src/shell/hunt-go.js', "acast: A_CAST })).join('. ');", "acast: A_CAST })).join(', then ');"],
  ['qa9: AW-63r a full party is told how to invite', 'src/shell/windows/characters.js', '(full || phone ? null :', '(phone ? null :'],
  ['qa9: AW-63r the first rune has no name on the Damage tab', 'src/data/text/character.js', "  runes_1: 'Chalked Runes',", ''],
  ['qa9: AW-63r a price nobody has paid takes the wrong gender', 'src/shell/windows/market/iron-parts.js', "s.typical === null ? t('market.never_priced')", "s.typical === null ? none"],
  ['qa9: AW-63s the rarity stands before the name in Polish', 'src/data/text/pl-PL/item.js', "standing_name: '{name} ({standing})'", "standing_name: '{standing} {name}'"],
  ['qa9: AW-63r a rank takes a plural in Portuguese', 'src/data/text/pt-BR/plurals.js', ' || /^[IVX]+$/.test(words[i])', ''],
  ['qa9: AW-63r a raw meat keeps one raw beside many in Portuguese', 'src/data/text/pt-BR/plurals.js', 'out.concat(rest(words.slice(i), words[0]))', 'out.concat(words.slice(i))'],
  ['qa9: AW-63r a counted item takes no plural', 'src/data/plurals.js', "  return (m[1] || '') + many;", '  return name;'],
  ['qa9: AW-63r a name typed twice goes to the server', 'src/shell/windows/recruits-pane.js', 'seen.indexOf(n) < i);', 'false);'],
  ['qa9: AW-63x the guide stands over the press', 'src/shell/windows/recruits-pane.js', '<p class="hs-note hw-recruits-lead"></p>', '<ul class="hw-recruits-guide"></ul><p class="hs-note hw-recruits-lead"></p>'],
  ['qa9: AW-63x the press scrolls out of a phone\'s window', 'src/styles/windows.css', '.hw-recruits-do { position: sticky; bottom: 0;', '.hw-recruits-do {'],
  ['qa9: AW-63x a refused name is not named', 'src/shell/windows/recruits-pane.js', "return typed ? typed + ': ' + refusalText(r) : null;", 'return null;'],
  ['qa9: AW-63t the Recruit press seats recruits in a friend\'s party (FF round 3 pass I)', 'src/shell/windows/recruits-pane.js', 'ans.heroes.length && seatsRecruits(partyMembershipOf(x.cs))) seated', 'ans.heroes.length) seated'],
  ['qa9: AW-63y the press writes down no seat it owes', 'src/shell/windows/recruits-pane.js', 'noteSeats(ctx.account.userId, x.cs.slot, x.o.slots);', ';'],
  ['qa9: AW-63y a load pulls in a hero sent hunting', 'src/session/recruit-intents.js', 'if (partyMembershipOf(cs) || huntOf(cs) ||', 'if (partyMembershipOf(cs) ||'],
  ['qa9: AW-63y a load refills a party the player left', 'src/session/party-intents.js', "  forgetSeats(account && account.userId);\n", ''],
  ['qa9: AW-63y the load never finishes the seats', 'src/app/boot.js', 'G.finishRecruits(a, alerts);', ';'],
  ['qa9: AW-63t a leader\'s press seats nobody', 'src/shell/windows/recruits-pane.js', 'export const seatsRecruits = (party) => !party || party.isLeader === true;', 'export const seatsRecruits = (party) => !party;'],
  ['plans: AW-27 each store rune is said on its own', 'src/shell/hunt-go.js', "    if (same) same.names.push(p.store.name);\n    else spends.push(", "    spends.push("],
  ['plans: AW-27 a family\'s store rune said twice behind its own runes', 'src/shell/hunt-go.js', "    if (said.has(p.store.name)) continue;\n", ''],
  ['plans: AW-27 a weapon tried leaves the bar in its order', 'src/shell/bar-assign.js', 'same(read(k.left), now) ? read(k.own) : now', 'false ? read(k.own) : now'],
  ['plans: AW-27 a swap undoes the order the player gave', 'src/shell/bar-assign.js', 'k && same(read(k.left), now) ?', 'k ?'],
  ['plans: AW-27 a weapon swap leaves its moves struck on the bar', 'src/shell/bar-assign.js', '  const off = (w) => moveOffWeapon(set.discipline, w.action.id);', '  const off = (w) => false;'],
  ['plans: AW-27 a weapon swap takes the other weapon moves off the bar (report #79)', 'src/shell/bar-assign.js', '  const order = moves.filter((w) => !off(w)).concat(moves.filter(off));', '  const order = moves.filter((w) => !off(w)).concat(moves.filter(off).map(() => null));'],
  ['plans: Hunt prep calls an empty food slot short', 'src/shell/hunt-go.js', "itemNameFor(cook.raw, cook.n) }) : ''), short: false });", "itemNameFor(cook.raw, cook.n) }) : ''), short: !usable });"],
  ['plans: AW-64 Hunt prep reads the bag in a hunt', 'src/shell/readiness.js', '  const carried = carriedOf(cs);', "  const inv = cs.read('inventory');\n  const carried = inv ? Object.entries(inv).map(([id, qty]) => ({ id, qty })) : null;"],
  ['plans: AW-64 a free arrow is said with the store behind it', 'src/shell/ammo-plan.js', "    if ((n > 0 || store) && !o.ruled) break;", "    if (store && !o.ruled) break;"],
  ['plans: AW-64 arrows are said in the bar\'s order, not the engine\'s', 'src/shell/ammo-plan.js', 'of attackOrder(rows.concat([DEFAULT_ATTACK_ROW])))', 'of [DEFAULT_ATTACK_ROW].concat(rows))'],
  /* AW-65 carry in (Tyler 2026-11-02): what may be offered, when, how many, and the struck slot's words. */
  ['plans: AW-65 a carry offers gear and loot', 'src/shell/carry-in.js', '  return bag.filter((r) => SUPPLIES[r.id] && r.qty > 0)', '  return bag.filter((r) => r.qty > 0)'],
  ['plans: AW-65 a hunt on its way home still offers a carry', 'src/shell/carry-in.js', '!s.ended_at && !s.leave_at && !s.change_at', '!s.ended_at'],
  ['plans: AW-65 one carry offers past the server\'s per-call max', 'src/shell/carry-in.js', 'max: Math.min(r.qty, CARRY_MAX)', 'max: r.qty'],
  ['plans: AW-65 a rune spell offers no rune of its family', 'src/shell/carry-in.js', '  return !!sup && sup.own.includes(id);', '  return false;'],
  ['plans: AW-65 the loaded shot offers nothing of the worn ammo', 'src/shell/carry-in.js', "return (a.id === 'loaded' ? worn : a.id) === id;", 'return a.id === id;'],
  ['plans: AW-65 a struck slot never says its stock waits in the bag', 'src/shell/action-facts.js', '  const inPack = (id) => ((pack || []).find((r) => r.id === id) || {}).have || 0;', '  const inPack = () => 0;'],
  ['plans: AW-65 a shot waiting for its level is carried in with no word of the wait', 'src/shell/carry-in.js', '  return need ? need.text : null;', '  return null;'],
  ['plans: AW-65 a waiting shot offers the carry as what makes it fire', 'src/shell/action-facts.js', "  const shot = shotProblem(a, set && set.role, skills, set && set.arm);", "  const shot = (pack || []).some((r) => r.id === a.id) ? '' : shotProblem(a, set && set.role, skills, set && set.arm);"],
  ['plans: AW-65 a spell whose runes are above the level says only that the server refused', 'src/shell/action-facts.js', "    if (sl.usable === false && sl.why === 'rune_level') {", '    if (false) {'],
  ['plans: AW-65 a store rune above the level says only that the server refused', 'src/shell/action-facts.js', "    if (sl.usable === false && sl.why === 'store_level') {", '    if (false) {'],
  ['plans: AW-27 a store rune above the level is promised as what casts', 'src/shell/hunt-go.js', "  const off = sl.why === 'store_off' || sl.why === 'store_level';", "  const off = sl.why === 'store_off';"],
  ['plans: AW-64 a worn slot with none left is not said', 'src/shell/hunt-go.js', "const parts = carriedOnly && !own.length ? [t('hunts.f_none')] : (dry ? [dry] : [])", "const parts = carriedOnly && !own.length ? [t('hunts.f_none')] : []"],
  ['plans: AW-64 a stack no shot reaches is not said', 'src/shell/hunt-go.js', ": t('hunting.not_on_the_bar', { qty: whole(spare.qty), item: itemNameFor(spare.id, spare.qty > 1 ? 2 : 1) }) : '')", ": '' : '')"],
  ['plans: AW-64 a whetstone reads as a spare arrow', 'src/shell/hunt-go.js', ': carried.filter((r) => r.qty > 0 && shootsItem(s.role, ITEMS[r.id], s.arm) && ammoPerShot', ': carried.filter((r) => r.qty > 0 && ammoPerShot'],
  /* the loaded slot's shot is read where its cost line is (cast-facts.js stockOf since v0.2.111; bar-draft storeOf no longer sees `worn`) */
  ['plans: AW-64 the loaded slot names a store shot it never buys', 'src/shell/cast-facts.js', "const id = Object.prototype.hasOwnProperty.call(ATTACK_KINDS, a.id) ? worn : a.id;", "const id = Object.prototype.hasOwnProperty.call(ATTACK_KINDS, a.id) ? 'steel_arrows' : a.id;"],
  ['plans: AW-64 ammo under its skill is said as what flies', 'src/shell/ammo-plan.js', "    if (short) { if (!locked.some((l) => l.id === id)) locked.push({ id, text: short.text }); continue; }\n", ''],
  ['plans: AW-64 a stack under its skill is offered as a spare', 'src/shell/hunt-go.js', ' && !plan.steps.some((x) => x.id === r.id) && !shortOf(r.id, skills, null));', ' && !plan.steps.some((x) => x.id === r.id));'],
  ['plans: AW-70 spare gear sells the start kit', 'src/shell/bag-model.js', "kindOf(r.id) === 'gear' && (!isStartKit(r.id) || (!!o && !!o.kit)) && ", "kindOf(r.id) === 'gear' && "],
  ['plans: AW-70 an outgrown Klub is kept from Sell spare gear', 'src/shell/bag-model.js', "kindOf(r.id) === 'gear' && (!isStartKit(r.id) || (!!o && !!o.kit)) && ", "kindOf(r.id) === 'gear' && (!isStartKit(r.id) || (!!o && !!o.kit)) && r.id !== 'klappas_club' && "],
  ['plans: AW-70c spare gear sells a chest\'s find', 'src/shell/bag-model.js', ' && !soldByHand(r.id) && !rare(r.id)', ' && !rare(r.id)'],
  ['plans: AW-70c a Tower weapon alone is kept', 'src/shell/bag-model.js', 'it.towerKey || it.catacombTier || it.event', 'it.towerKey'],
  ['plans: AW-70c Sell All gear sells a chest\'s find', 'src/shell/windows/inventory/state.js', ' && !soldByHand(id));', ');'],
  ['plans: AW-70 spare gear sells a higher tier', 'src/shell/bag-model.js', "return !w || (Number.isInteger(w.tier) && (it.tier > w.tier || (it.tier === w.tier && plainLevel(id) > plainLevel(worn[s])))); });", 'return !w; });'],
  ['plans: AW-70 spare gear sells what an empty slot could wear', 'src/shell/bag-model.js', "return !w || (Number.isInteger(w.tier) && (it.tier > w.tier || (it.tier === w.tier && plainLevel(id) > plainLevel(worn[s])))); });", "return !!w && Number.isInteger(w.tier) && it.tier > w.tier; });"],
  ['plans: AW-70 spare gear sells a Rare', 'src/shell/bag-model.js', ' && !rare(r.id) && ((!!o', ' && ((!!o'],
  ['plans: AW-70 spare gear overrides a Keep plan', 'src/shell/bag-model.js', "    && plans[r.id] !== 'keep' && plans[r.id] !== 'deposit').map((r) => r.id);", "    ).map((r) => r.id);"],
  ['plans: AW-70b Select outgrown takes a mate\'s upgrade', 'src/shell/windows/inventory/state.js', "wantedOf(cs, list, [cs, ...(typeof ctx.peers === 'function' ? ctx.peers() : [])])", 'wantedOf(cs, list, [cs])'],
  ['plans: AW-70b Sell All gear sells an upgrade', 'src/shell/windows/inventory/actions.js', 'askSell(st, sellCatIds(st), ', 'askSell(st, st.shown.map((r) => r.id), '],
  ['plans: AW-70b many unpriced stacks "stays"', 'src/data/text/satchel.js', "no shop price and stay.' }),", "no shop price and stays.' }),"],
  ['plans: AW-70 a sale past the engine\'s line cap', 'src/shell/bag-model.js', '    if (lines.length >= SELL_LINES_MAX) { more++; continue; }\n', ''],
  ['plans: AW-21 a better weapon stays in the bag', 'src/core/upgrade-pick.js', "const STYLE_SLOTS = new Set(['shield', 'ammo']);", "const STYLE_SLOTS = new Set(['weapon', 'shield', 'ammo']);"],
  ['plans: AW-21 Equip upgrades changes the style', 'src/core/upgrade-pick.js', "      && !(slot === 'weapon' && !sameHands(id, cur, worn)) && ", "      && "],
  ['plans: AW-21 a bow turns into a crossbow', 'src/core/upgrade-pick.js', 'roleWeaponOf(ITEMS[id]) === roleWeaponOf(ITEMS[cur])\n  && wornRoleKey(', 'ITEMS[id].weaponType === (ITEMS[cur] || {}).weaponType\n  || wornRoleKey('],
  ['plans: AW-64 a slot switched Off is said as spending', 'src/shell/hunt-go.js', 'if (!sl || sl.empty || sl.enabled === false) return null;', 'if (!sl || sl.empty) return null;'],
  ['plans: Hunt prep says stamina with no amount', 'src/shell/readiness.js', "t('prep.ready_stamina', { left: hoursWords(st.shownMs) })", "'Stamina left'"],
  ['plans: Hunt prep calls the last hunt this hunt', 'src/shell/readiness.js', "t(h && !h.ended ? 'prep.gold_spend_now' : 'prep.gold_spend_last', vars)", "t('prep.gold_spend_now', vars)"],
  /* the plan forgets the weight where it reads it: the tie line (live again since ruling 2b lets a bare slot's front hold every weight) and the move */
  ['plans: Equip upgrades forgets the weight chosen at Tamsin\'s', 'src/core/upgrade-pick.js', '    chosen, prefer: chosen || (o && PREFER.has(o.prefer) ? o.prefer : null) };', '    chosen: null, prefer: null };'],
  ['plans: a Sell plan for a stack not held reads unsellable', 'src/shell/loot-dispatch.js', "if (plan === 'sell' && held && bids && !bids.has(id))", "if (plan === 'sell' && bids && !bids.has(id))"],
  ['plans: how long a hero lasts is said only when it is short', 'src/shell/hunt-go.js', '  else if (st) {', '  else if (st && st.msLeft < STAMINA_SAY_MS) {'],
  ['plans: no weapon is not said', 'src/shell/hunt-go.js', '    if (worn && !worn.weapon) out.push(', '    if (false) out.push('],
  ['plans: a held task that does not count here is not said', 'src/shell/hunt-go.js', '  if (tally) out.push(tally);', '  void tally;'],
  ['edgeBody lets an unlisted field through', 'src/session/edge-intents.js', '  for (const k of Object.keys(fields)) if (!allowed.includes(k)) return null;\n', ''],
];

const COMPANION = {};

const GUARD = 'tests/alpha-windows-pure.mjs';
/* A mutant whose name starts so is judged by that pure rule function on a planted copy of src (tickerMutant), never the page. */
const JUDGES = {
  edgeBody: (over, file) => pureMutant(over[file]),
  'plans:': (over) => tickerMutant(over, planRules),
  'item truth:': (over) => tickerMutant(over, itemTruthRules),
  'qa9:': (over) => tickerMutant(over, panelLeftovers),
  'qa11:': (over) => tickerMutant(over, panelLeftovers),
  'qa14:': (over) => tickerMutant(over, panelLeftovers),
  'ff6:': (over) => tickerMutant(over, playtestRules),
  'work switch:': (over) => tickerMutant(over, playtestRules),
};

async function main() {
  const g = { guard: GUARD, green: 'the pure rules hold (AW-0 the intents and the receipt, AW-19 .. AW-22 pure, the plans, item truth, the panel’s leftovers)', pure: pure, checks: null, mutants: MUTANTS, companion: COMPANION, judges: JUDGES };
  if (process.argv.includes('--shard-plan')) return shardPlan(g);
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

/* AW-0's price probe: a shop_buy that is well-formed but for an unlisted `price`, so only the unlisted-field rule can
   refuse it (a probe missing a required field, e.g. `shown` since sec-fix-b, was refused for that and hid the rule). */
const SHOP_ASK = Object.freeze({ offer: 'supply.wheat_bread', qty: 2, shown: 10 });
function priceProbe(edgeBody) {
  if (!edgeBody(0, 'shop_buy', { ...SHOP_ASK }, 'x')) return ['AW-0 edgeBody refused a well-formed shop_buy (the price probe would prove nothing)'];
  return edgeBody(0, 'shop_buy', { ...SHOP_ASK, price: 1 }, 'x') ? ['AW-0 edgeBody let a price field through'] : [];
}

/* The edge-body mutant is a pure module: run AW-0 against the planted text, imported from a temp copy of src (a
   data: URL cannot resolve its relative imports, e.g. ./refusal.js since say-why). */
async function pureMutant(text) {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-edgebody-'));
  try {
    cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true, filter: (p) => !/[\\/]vendor([\\/]|$)/.test(p.slice(ROOT.length)) });
    writeFileSync(join(tmp, 'src/session/edge-intents.js'), text);
    const { edgeBody } = await import(pathToFileURL(join(tmp, 'src/session/edge-intents.js')).href);
    return priceProbe(edgeBody);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

main().then((code) => process.exit(code));
