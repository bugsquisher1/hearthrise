// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/graph/moves.mjs — WHAT EACH KNOB AND EACH LEVER MOVES WHEN IT IS RAISED (Balance Lab phase 1). The join of
// tools/balance-program/levers.json and formulas/knobs.json to the quantities of graph/quantities.mjs. Nothing here repeats a lever's
// site, range, class or tests: those stay in the lever registry.
//
//   '+q'  raising the number raises q · '-q' lowers it · '~q' moves it, the direction depends on the case
//   ['+q', 'the reason'] when q is not a quantity the lever's own formulas write (the check demands the reason)
//
// DERIVED WHERE IT CAN BE. A lever needs no row here when
//   it is played through a knob: it moves what its first knob moves (KNOB_MOVES), or
//   its formulas write exactly one quantity: it moves that one, upward.
// Every other lever is declared by hand in LEVER_MOVES, and the check fails a lever that has neither.
// A row in LEVER_MOVES overrides both derivations (a lever that shares a knob with two others and moves one term of it).
// ════════════════════════════════════════════════════════════════════════

/* one row a knob of tools/balance-program/formulas/knobs.json */
export const KNOB_MOVES = Object.freeze({
  playerAttack: ['+hero.maxHit'],
  critMult: ['+hero.crit'],
  weaknessDamage: ['+hero.weakFactor'],
  toHitBase: [['~hero.hitChance', 'the base stands on both sides of both to-hit ratios, and the monster rows are re-written from it'], ['~mon.hitChance', 'the same base, the monster\'s side']],
  heroAccuracy: ['-mon.evasion'],
  attackInterval: ['+clock.swing'],
  spellRollLow: [['+hero.castAmount', 'the low end of a cast\'s roll is ABILITY_RULES in src/data/abilities.js, read by hitRange']],
  manaRegen: ['+hero.manaRegen'],
  storeSupplyShare: ['+hero.castPower'],
  monsterDamage: ['+mon.atk'],
  monsterHp: ['+mon.hp'],
  monsterAccuracy: ['+mon.aim'],
  monsterDefense: [['+mon.def', 'the def line is STAT_FORMULA in src/data/balance-sheet.js, which C-MON-STATS writes and C-MON-DEF reads']],
  monsterDefenseCut: ['+mon.defCut'],
  partyGroundHp: ['+mon.hp'],
  partyGroundBlow: ['+mon.atk'],
  heroHp: ['+hero.maxHp', ['+mon.atk', 'the same two numbers (VITALS hpBase and hpPerLevel) are read by STAT_FORMULA.refHp, so the blow of a monster is written from them too']],
  heroMana: ['+hero.maxMana'],
  armorMitigation: ['+hero.mitigation'],
  armorCurve: ['-hero.mitigation'],
  mitigationCap: ['+hero.mitigation'],
  regen: ['+hero.regen'],
  xpPerKill: ['+kill.xp'],
  xpByLevel: ['+kill.xp'],
  coinPerKill: ['+kill.coin'],
  levelCurve: ['+level.cost'],
  deathLoss: ['+death.xpLoss'],
  necroticCut: ['+heal.cut'],
  stormDrain: [['+hero.manaCost', 'a Storm hit burns mana for half the HP it took (C-RESIST-HERO lands it, the drain is spent mana)']],
});

/* levers the two derivations cannot answer, or answer wrongly */
export const LEVER_MOVES = Object.freeze({
  // ── the hero's blow ──
  'blow.weakness-accuracy': ['+hero.hitChance'],
  'blow.weapon-resist': ['+hero.weakFactor'],
  'damage.element-cap': ['+hero.weakFactor'],
  'damage.total-cap': ['+hero.weakFactor'],
  'damage.bane-cap': ['+hero.weakFactor'],
  'damage.combined-cap-unused': ['+hero.weakFactor'],
  'resist.weapon-resist-unread': ['+hero.weakFactor'],
  'damage.permanent-cap': ['+hero.buff', '+perk.permanent'],
  'weapon.ammo': ['+hero.maxHit'],
  'skill.supply-gates': [['-hero.maxHit', 'a later gate keeps a tier of ammo from a hero longer: a smaller blow'], ['-hero.castPower', 'and a rune spell on a lower version longer']],
  'crit.leather': ['+hero.crit'],
  // ── skills and Levels ──
  'skill.curve': ['+skill.cost', '-hero.skill'],
  'skill.reference-career': ['+ref.hero'],
  'level.mode-share': ['+xp.share', '~death.mode'],
  'level.blessing-cut': ['+blessing.cut'],
  /* lane/formula-overhaul: more hours a Level = slower Levels. On the scale a kill pays XP to the next Level over those hours, so XP a kill
     falls by the same ratio and the Level's cost in XP is untouched */
  'level.hours': [['-kill.xp', 'a scale kill pays (XP to the next Level / hours(L)) / the reference kills (danger.js levelShareXp)'], ['-hero.level', 'fewer Levels an hour at the same depth']],
  // ── clocks and casts ──
  'attack.cast-lanes': ['+clock.cast'],
  'spell.cooldowns': ['+clock.cast'],
  'spell.floor': ['+hero.castAmount', '+hero.healCast'],
  'spell.mana-cost': ['+hero.manaCost'],
  'spell.default-bar': ['~hero.manaCost'],
  'spell.bleed': ['+status.tick'],
  'spell.chill': ['+unit.slow'],
  'spell.statuses-hidden': ['~status.tick', '~status.mark'],
  'spell.weapon-statuses': ['~status.tick', '~status.mark'],
  'spell.late-statuses': ['~status.tick', '~status.mark'],
  'spell.late-melee-statuses': ['~status.tick', '~status.mark'],
  'spell.late-heavy-statuses': ['~status.tick', '~status.mark'],
  'spell.late-guard-statuses': ['~status.tick', '~status.mark'],
  'spell.javelin-statuses': ['~status.tick', '~status.mark'],
  'spell.grimoire-statuses': ['~status.tick', '~status.mark'],
  'spell.scythe-statuses': ['~status.tick', '~status.mark'],
  'armor.hero-cut-cap': [['-mon.vuln', 'takenPmOf holds a hero\'s own cuts at this cap: raised, a hero with several of them takes less']],
  'spell.status-keys': ['~status.mark'],
  'heal.shares': ['+hero.healCast', '+hero.shell'],
  'leech.on-kill-perks': ['+hero.leech'],
  // ── armor and resistance ──
  'armor.weights': ['~gear.armor', '~hero.maxHp', '~hero.maxMana'],
  'armor.shield-brace': ['-mon.spell'],
  'resist.hero-caps': ['+hero.resist'],
  'resist.storm-necrotic': ['+heal.cut', '+status.wither'],
  'resist.monster-profile': ['~mon.element'],
  'resist.class-elements': ['~mon.element'],
  // ── monsters ──
  'mon.danger-ramp': ['+mon.atk'],
  'mon.roles': ['~mon.hp', '~mon.atk', '~mon.aim', '~mon.evasion', '~mon.def'],
  'mon.rows': ['~mon.hp', '~mon.atk', '~mon.aim', '~mon.evasion', '~mon.def'],
  'mon.level-by-tier': [['+mon.level', 'MONSTER_LEVEL_BY_TIER sets the Level a row is written at, which C-MON-STATS reads']],
  'mon.behavior': ['~aggro', '~pull.gap'],
  'mon.boss-phases': ['+mon.guard', '+mon.atk', '+mon.aim'],
  'mon.leash': ['~aggro'],
  'mon.run-rooms': ['+mon.level', '+mon.hp', '+mon.atk'],
  'mon.boss-kinds': ['~mon.hp', '~mon.atk'],
  'mon.spell-warning': ['~mon.spell'],
  // ── spawns ──
  'spawn.composition': ['~pull.rows'],
  'spawn.density': [['+pull.size', 'density is how many a pocket holds, which the pull rows are filled up to']],
  'weapon.role-reach': ['~aggro', '~pull.gap'],
  'party.positioning': ['~aggro', '~pull.gap'],
  'party.tank-rules': ['~aggro'],
  'party.size': ['~xp.share'],
  // ── rewards ──
  'reward.ground-gp-fit': ['+kill.coin', '+sale.rate'],
  'reward.row-xp-gp': ['~kill.xp', '~kill.coin'],
  'reward.common-drops': ['+drop.chance'],
  'rare.band-rows': ['+drop.base'],
  // ── gear ──
  'gear.material-tiers': ['+gear.weapon', '+gear.armor'],
  'gear.accessories': ['~gear.perk', '~hero.crit', '~hero.skill'],
  'gear.jewel-perks': ['+gear.perk'],
  'gear.journeyman': ['+gear.perk'],
  'gear.uniques': ['+gear.armor', '+gear.special'],
  'gear.item-stats': ['~gear.armor', '~gear.weapon'],
  // ── supplies ──
  'cons.store-supplies': ['+shop.price'],
  'cons.food-buffs': ['+hero.buff', '+hero.coin'],
  'cons.use-rules': ['~supplies.used'],
  'cons.food-heal-scale': ['-supplies.used'],
  'cons.rune-price': ['+supplies.cost'],
  'cons.bag-guide': ['~supplies.used'],
  'cons.gold-floor': ['~supplies.cost'],
  'econ.charge-sheaf': [['-supplies.cost', 'one store buy gives a sheaf of uses (charge-sheaf.js, hs.carry): a bigger sheaf means fewer buys for the same shots, so supplies cost falls while supplies used holds']],
  'econ.shop-prices': ['+shop.price'],
  // ── the economy outside a hunt ──
  'econ.sale-rates': ['+sale.rate'],
  'econ.blessing-price': ['+blessing.price'],
  'econ.house': ['+sink.house', '~perk.permanent'],
  'gear.hearth-molds': [['+sink.other', 'a dearer forging takes more gold and parts for each Trait added (hearth-molds.js MOLD.rerolls)']],
  'signature.upgrade': [['+sink.other', 'more steps a Signature weapon\'s upgrade is charged for take more gold (gear-steps.js SIGNATURE_UPGRADE)']],
  'econ.training': ['+hero.skillXp', '+sink.other'],
  'econ.town-work': ['~town.skill', '~hero.skillXp'],
  'econ.jewelry-crafting': ['+sink.other', '~gear.perk'],
  'econ.companions': ['+perk.xp', '+perk.permanent', '+perk.goldFind'],
  'econ.recruits': [['~party.size', 'three recruits make a company of four own heroes from Level 5 (RD-Q6 a); whether they hunt together is the player\'s']],
  /* THE DANGER SCALE (src/data/danger.js, lane/v1-climb): on a stance the step writes the dial the tier row writes off it (danger.js dangerDial
     in inst.tier), so its levers move C-TIER's quantities; the pay is the scale's own and is named with its reason */
  'danger.power-step': ['+tier.hp', '+tier.dmg'],
  'danger.pull': ['+pull.size'],
  'danger.start': ['-tier.hp', '-tier.dmg'],
  'danger.climb': ['~tier.hp', '~tier.dmg'],
  'danger.stances': ['~tier.hp', '~tier.dmg'],
  /* a higher holder line breaks a tank's four off sooner: it holds shallower (23-spell-audit.md section 3) */
  'danger.holder-line': ['-tier.hp', '-tier.dmg'],
  /* wave 3's answers (23-spell-audit.md section 4): a longer Parried window or a longer push means fewer monster blows land on the party */
  'spell.answers': [['-tier.dmg', 'a Parried monster\'s next blow lands nothing, and a Staggered one loses its wind-up and swings pushMs later (abilities.js answer, damage.js resolveAttacks, monster-spells.js land)']],
  /* THE OPENING GAP (lane/regen-throw EP-6): a start ground pays its XP gap from openStep + PAY.openGap, not its band's refStep (danger.js payRefOf) */
  'danger.open-gap': [['~kill.xp', 'the start ground XP gap is read from openStep + openGap (danger.js payRefOf, hunt/danger.js gapOf)']],
  'danger.deep': [['+kill.xp', 'on Bold a hunt climbs past its ground\'s top to its Depth Limit and each step there pays 1 + payStepXp more (danger.js DEEP)']],
  'danger.pay': [['+kill.xp', 'on a stance a kill pays a share of the killer\'s own Level from the hours table (danger.js levelShareXp, read by xp-share.js), x the depth ratio'],
    ['+kill.coin', 'on a stance a kill\'s coin is the roll x the pull\'s share x the depth ratio at the wage\'s coin ratio (dangerDial coinPm, read by hunt-rewards.js payKill)']],
  /* THE POWER STEP ON GEAR (lane/r9; declared by lane/econ-levers on the merge, the base's graph --check named it) */
  'danger.power-gear': [['-tier.dmg', 'on the scale a blow at the hero is divided by (1 + powerStep)^steps of the gear part over the ground\'s base (danger.js powerPm)'],
    ['-tier.hp', 'a blow at a monster is multiplied by the same ratio, the same as less health to take']],
  'danger.power-gear-below': [['-tier.dmg', 'under the ground\'s base a gear step counts weightGearBelowPm: a smaller cut on a blow at the hero (danger.js gearSteps)'],
    ['-tier.hp', 'and a smaller cut on the hero\'s own blow']],
  'danger.power-gear-again': [['-tier.dmg', 'a gear step counts once more against the ground\'s own kit, on a blow at the hero (amount.js gearAgainSteps)'],
    ['-tier.hp', 'and on the hero\'s own blow, the same as less health to take']],
  /* THE FOUNDATIONS (lane/foundations-block): the skill part of the power step, the reference skill line and the healer's mana seconds */
  /* the amount pipeline (lane/stage3-pipeline, src/core/hunt/amount.js): on the scale a monster's blow lands its row's x pressurePm, and armor and ward are steps on the hero's two defense ratings */
  'amount.ammo-steps': [['-tier.hp', 'the ammo a hero carries adds its steps to every blow at a monster (amount.js ammoSteps): the same as less health to take']],
  'amount.pressure': [['+tier.dmg', 'on the scale every monster blow is its row blow x pressurePm / 1000 before the step contest (amount.js blowAmount)']],
  'amount.defense-split': [['-tier.dmg', 'a heavy piece adds armorSteps (shieldArmorSteps beside a shield) to the armor rating: a smaller blow at its wearer from a plain blow (amount.js defenseGearPm)']],
  'amount.cut-steps': [['-tier.dmg', 'a Reinforced piece adds its steps to both defense ratings: a smaller blow at its wearer (amount.js defenseGearPm)']],
  'amount.strength-steps': [['-tier.hp', 'Strength over the usual of the worn pieces adds steps to the blow, the same as less health to take (strength-part.js strengthPartPm)']],
  'danger.loot-step': [['+pull.rows', 'deeper than the reference a kill rolls its own table at dropPm over 1000 (danger.js dangerDial dropPm, drops.js effectiveDropChance): more rows of the pull drop']],
  'danger.power-skill': [['-tier.dmg', 'on the scale a skill over its career line divides a blow at the hero by (1 + powerStep)^steps of the skill part (danger.js skillSteps)'],
    ['-tier.hp', 'and multiplies the hero\'s blow at a monster by the same ratio, the same as less health to take']],
  'danger.usual-skill': [['+tier.dmg', 'a higher usual skill puts every hero further behind it, so its skill part is smaller and a blow at it larger (src/core/bands.js usualSkillPm)'],
    ['+tier.hp', 'and its own blow at a monster smaller, the same as more health to take']],
  /* (lane/far-above-danger, lane/qa9-far) one-sided: 0 for a hero at or over its ground's entryLevel, so only the under-entry hero moves */
  'danger.under-entry': [['+tier.dmg', 'on Bold each Level a hero under its ground\'s entryLevel falls short in gear and skill, past underKitFree, adds underKitSteps steps to a blow at it (amount.js underEntryTaken, blowAmount)'],
    ['+tier.hp', 'and on every stance takes as many steps off the hero\'s own blow at a monster (the same as more health to take), its heals and its shields']],
  'sustain.mana-seconds': [['-hero.manaCost', 'a longer pool in seconds is the same pool at a smaller cost a cast once a move\'s mana is a share of it (stage 3); today a definition the heal row is checked against']],
  /* THE ECONOMY LEVERS (lane/econ-levers): the pay floor, the scale's coin level and the store's basics, set together with the wage */
  'danger.pay-floor': [['+kill.xp', 'under the reference a kill pays at least PAY.floor of the table (danger.js depthRatio, read by levelShareXp)'],
    ['+kill.coin', 'the same floor on the coin depth ratio (dangerDial coinPm)']],
  /* (lane/f1-pay-gap) both ways by the hero's Level against the ground's refLevel: over it a kill pays less, under it more */
  'danger.boss-pay': [['~kill.xp', 'where a boss walks among the pack its kill pays bossXpPm of the share and every other kill restXpPm (danger.js killWeight, read by xp-share.js)']],
  'danger.pay-level': [['~kill.xp', 'from the entryLevel of a ground up each Level of a hero over refLevel takes levelSteps own steps off the gap its XP is paid by, each under adds them (danger.js levelGap)'],
    ['~kill.coin', 'the same on its share of the coin (dangerDial coinPm)']],
  /* (lane/ladder-10-30) past a ground's band top, the row's fadeSteps replace levelSteps: raised, an outgrown ground pays less, inside the band nothing moves */
  'danger.fade-past-band': [['-kill.xp', 'each Level of a hero over a ground\'s topLevel takes fadeSteps own steps (PAY.levelSteps where unset) off the gap its XP is paid by, floored at PAY.floor (danger.js fadeGap, inside levelGap)'],
    ['-kill.coin', 'the same on its share of the coin, floored at PAY.coinFloor (dangerDial coinPm)']],
  /* (lane/small-company-pay) under a ground's reference Level the row's entrySteps replace levelSteps: raised, its first Levels pay more */
  'danger.entry-steps': [['+kill.xp', 'each Level of a hero under a ground\'s refLevel adds entrySteps own steps (PAY.levelSteps where unset) to the gap its XP is paid by (danger.js entryGap, inside levelGap)'],
    ['+kill.coin', 'the same on its share of the coin (dangerDial coinPm)']],
  'danger.coin-level': [['+kill.coin', 'a scale kill\'s coin is its roll x coinPm / 1000 (dangerDial coinPm, read by hunt-rewards.js payKill)']],
  'danger.coin-below': [['-kill.coin', 'under the reference a kill coin falls (1 + coinBelow)(1 + powerStep) a step, never under coinFloor (danger.js coinDepthRatio, read by dangerDial coinPm)']],
  'danger.party-pay': [['+kill.xp', 'two or more living heroes at a kill are each paid its own Level share / the heroes x partyPay (danger.js partyPayOf, read by xp-share.js depthSplit)']],
  'danger.friend-pay': [['+kill.xp', 'a kill with living heroes of two or more accounts adds friendPay to partyPay (danger.js partyPayOf); own fours never read it']],
  /* (lane/monster-roles-ford-wings) the two bridges a formula ground can name beside its band */
  'danger.ground-rates': [['+kill.coin', 'each ground\'s coin level is solved so its hour pays the rule\'s share of the wage (danger.js coinLevelOf, on dangerDial coinPm)'], ['+kill.xp', 'and its kill rate, which the hours table is split over (danger.js refKillsOf)']],
  'event.world-boss-room': [['+mon.hp', 'hpPm raises Mossback\'s health over the boss role\'s (monster-formula.js)'], ['+mon.atk', 'bossBlowPm the same, his blows']],
  'event.clan-boss': [['+mon.hp', 'hoursEach and pointsPartyHour raise the health a clan must take off him; his two creatures stand on the formula (monster-formula.js)']],
  'danger.formula-step': [['-mon.hp', 'raised, every formula monster of the ground stands that many steps weaker at any step (monster-formula.js refMultiple, danger.js formulaBasePull)'], ['-mon.atk', 'the same, its blows']],
  'econ.store-kit': [['+shop.price', 'every store row\'s price is store-kit.js storePrice: its share of the wage at the row\'s step over the reference hour\'s use, floored by the crafted partner']],
  'econ.rune-ladder': [['+shop.price', 'the least a buy of a store rune costs, by grade (store-kit.js storeTerms `least`)']],
  'econ.ammo-floor': [['+shop.price', 'a store shot or cast costs at least this x its crafted partner\'s book (store-kit.js storePrice\'s charge floor)']],
  /* MONSTER ROLES (src/data/monster-roles.js, lane/w2-roles-rows): who takes the blows, not how many */
  'roles.table': [['~tier.dmg', 'a role moves which hero a monster\'s blow lands on (reach) and adds a share of it on heroes beside the target (splash): the damage a seat takes, so the held step']],
  'roles.close-alone': [['~tier.dmg', 'a hero of a listed role alone on its side is never pinned (monster-roles.js closeHolds, roles.js rangedPos): it walks clear of a brute, so the blows that seat takes, so the held step; in a party nothing moves']],
  /* MONSTERS FROM THE FORMULA (src/core/hunt/monster-formula.js, lane/monster-formula): on a formula ground only */
  'mf.role-dials': ['+mon.hp', '+mon.atk'],
  'mf.mend': [['+mon.fightHp', 'a Warder\'s mend puts health back on its packmates while the pull lasts']],
  'mf.encounter-per-hero': [['+pull.size', 'a formula ground\'s pull is heroes x encounterPerHero at the reference step (danger.js formulaPull)']],
  'mf.encounter-size': ['+mon.hp'],
  'mf.windup-scale': ['+mon.atk'],
  'mf.blow-cap': ['+mon.atk'],
  'mf.ref': [['~mon.hp', 'the measured reference scales every formula number: its damage a second scales health, its armor share the blows'], ['~mon.atk', 'the same'], ['~mon.aim', 'aim lands hit on the reference hero of refLevel'], ['~mon.evasion', 'evasion the same']],
  'reward.tower-first-gold': [['+gold.day', 'the first clear of each landing pays the account once, gold in that no formula in the register writes (src/data/tower.js TOWER_FIRST_GOLD, 1591)']],
  'econ.start-gold': [['+gold.day', 'a new hero\'s first purse is gold in, and no formula in the register writes it']],
  'econ.tally': [['+gold.day', 'a tally\'s reward is gold in, and no formula in the register writes it']],
  'econ.piece-value': [['+gold.day', 'a Trait piece sold to the store is gold in at the piece floor share x V (src/data/piece-price.js floorSharePm, src/core/piece-value.js pieceStoreBid, hr_piece_sell), and no formula in the register writes it']],
  'econ.faction-stock': [['+sink.other', 'a paid hall or mount piece is gold out, once a company, priced at its top Level (src/data/factions.js stockPrice)']],
  'econ.clans': [['~gold.day', 'clan fees and gifts move gold between accounts, and no formula in the register writes it']],
  'econ.mount-price': [['+sink.other', 'a dearer mount burns more gold once, in town (src/data/mounts.js MOUNTS price, hr_mount_buy); no formula in the register writes it']],
  'econ.offline-cap': [['+stamina', 'the cap on the hours a hunt runs unwatched, and no formula in the register writes it']],
  /* GEAR IN STEPS (src/data/gear-steps.js, lane/g-gear-steps): no formula in the register writes the step model yet */
  'gear.step-tier': [['~gear.tier', 'tierSteps is the item Levels a base tier spans and wearAhead how early a piece is worn (gear-steps.js tierLevel), so it moves the Level a tier is worn at']],
  'gear.rarity-levels': [['+gear.weapon', 'a worn piece counts as an item of its Level plus its rarity\'s, in every slot (src/core/gear-level.js)']],
  'gear.slot-weights': [['~gear.weapon', 'the weights split a kit\'s item Level between slots, summing to 1000 (GS-1): a raised slot takes share from the others'],
    ['~gear.armor', 'the same split, the armor slots\' side']],
  'gear.named-piece': [['+gear.weapon', 'a named Scarce piece keeps its own item Level, up to 5 over the ground base, and the power step reads it as it is (danger.js named)']],
  'gear.trait-budget': [['+gear.special', 'a Trait of rank r adds traitSteps[r] to the gear part while its condition holds (gear-steps.js)']],
  'traits.acts': [['+gear.special', 'what the Traits that act do (traits.js `amounts`, trait-acts.js): the wider area, the longer bleed, the extra shot and the shields grow with their size']],
  'gear.trait-trade': [['+gear.special', 'a trade Trait adds tradeSteps to offense and takes traitSteps from defense while its condition holds (traits.js trade)']],
  'gear.trait-sizes': [['+gear.special', 'a Trait with a size adds that size\'s steps while its condition holds, in its own slice (gear-steps.js traitSizeOf)']],
  'gear.traits': [['~gear.special','each Trait\'s condition and source decide when its steps count and on which ground it rolls']],
  'gear.signatures': [['~gear.special', 'each Signature\'s moment, size and clock decide what its one rule buys the hero wearing it (signature-rules.js)']],
  'gear.rarity-hours': [['+gear.special', 'fewer hours a rung (or deeper, or a taller flame) find Trait pieces sooner, so the special gear a kit carries rises (drop-hours.js, trait-roll.js)']],
  /* THE POWER LEDGER (src/data/power-ledger.js, src/core/power-ledger.js, lane/ledger-l1-l3) */
  'gear.cuts': [['+gear.armor', 'a Reinforced cut moves pm permille of a plain armor piece\'s aim into its defence (gear-profiles.js GEAR_CUTS, gear-cuts.js cutRowsOf)'], ['+gear.weapon', 'a True or Heavy cut moves pm permille between a weapon\'s aim and its damage, so the hero it suits hits harder for the same tier']],
  'loot.first-rare': [['+gear.special', 'a new hero starts owing owedPm of a Rare (first-rare.js freshPity), so its first Trait piece lands sooner; the long-run rate is unchanged']],
  'event.world-boss-marks': [['+perk.permanent', 'Mark 1\'s buff adds damagePm to the damage perks of the account\'s heroes while it runs (perks.js permanentBonus, hr_perks_of worldBossBuff); off, nothing moves'],
    ['+gear.special', 'the Mossback Cloak is its plain twin plus one attribute (src/data/world-boss.js WORLD_BOSS_CLOAK_CUTS)']],
  'loot.ground-weekend': [['+gear.special', 'a featured weekend raises the featured ground\'s Rare and named finds by up to its percent while it runs (live events, hr_live_find_windows); off, nothing moves']],
  'gear.trait-rank-gate': [['+gear.special', 'a later entry Level opens a higher Trait rank on the ground (gear-steps.js maxRankAt), so more steps a found Trait can carry']],
  'ledger.aura': [['+gear.special', 'an aura is a party ledger row on every ally in reach (src/core/hunt/auras.js auraRowsOn), counted by clampLedger as the slices are']],
  'ledger.ramp-slices': [['+gear.special', 'a higher slice cap or an earlier ramp lets more conditional steps count on a hero at once (power-ledger.js clampLedger)']],
  /* the Talents (src/data/roads.js): each multiplies the hero's own number (src/core/hunt/road-rows.js) */
  'roads.rules': [['+gear.special', 'more points, an earlier second Road or a dearer Bonus Rank curve put more Talents on the hero at a Level (core/roads.js pointsAt, bonusWorth)']],
  'roads.nodes': [['+gear.special', 'a bigger Talent number is a stronger bonus on the hero that learned it (core/roads.js grantsOf, hunt/road-rows.js)']],
  'roads.limits': [['+gear.special', 'a higher limit lets a stack of protection or party bonuses reach further (core/roads.js heldAt, hunt/heal-cut.js)']],
  'signature.near-fall': [['+gear.special', 'a wider near-fall band fires a near-fall reaction more of the time (talent-rows.js nearFall)']],
  /* lane/flame-temper-build (21-flame-temper-imbue-loot.md): all dark behind hr_flags; the roller and the bench read them later */
  'flame.levers': [['+drop.base', 'a taller fire multiplies the Rare and Very Rare chance by (1 + luck) (inner-flame.js luckPm), read by the roller (wave 4)'],
    ['+sink.other', 'Remains burned on the fire are taken off the market (hr_flame_burn)']],
  'temper.steps': [['+gear.special', 'each seated rank is +1 item Level on its slot inside the gear part (danger.js gearPartPm)'], ['+sink.temper', 'ranks and re-seats are priced in hours of wage, burned']],
  'imbue.rules': [['+gear.special', 'an imbuement is 2 steps on its cell in the consumable slice (power-ledger.js), once the fight reads its condition'], ['+sink.other', 'the apply fee and the parts are burned']],
  'carry.price': [['+sink.other', 'parts and a fee in hours of wage a Trait step, burned (carry-over.js carryQuote)']],
  'signature.upgrade': [['+sink.other', 'a fee in gold on the weapon used up, burned (signature-upgrade.js upgradeFee, carry-over.js carryFee)']],
  'reroll.price': [['+sink.other', 'a flat price by the piece\'s item Level and the Trait\'s rank, burned (group-sinks.js rerollFee)']],
  /* (lane/hunt-drops-3) the ground caches: one about every everyHours a hero, opened in town for a fee, one of its offers kept */
  'cache.price': [['+sink.other', 'opening a cache burns feeHoursPm of the ground\'s wage (ground-caches.js CACHE, priced by the server from 1437)'],
    ['~gold.day', 'the coin offer (coinHoursPm) and the sealed sale (saleHoursPm) pay hours of wage, as often as the pace (everyHours) lands one']],
  'guide.price': [['+sink.other', 'a fee in hours of wage a share, growing with each share, burned (group-sinks.js guideFee)']],
  'loot.pity': [['~drop.base', 'pity keeps the long-run Rare rate the stated one and narrows the spread between heroes (personal-loot.js)']],
  'gear.ground-tier': [['+gear.tier', 'a scale ground drops one base item Level (danger.js DANGER_GROUNDS gearLevel); a tier up is the next ground\'s base']],
  /* THE WAGE (src/data/wage.js, lane/w-wage) and the day's town work (src/data/work-day.js, R12): priced or capped outside the register */
  'econ.house-block-off': [['~refill.price', 'the house held takes its permille off a hunting block (src/core/wage.js houseBlockPrice)']],
  'econ.hunt-block': [['+refill.price', 'a bought hunting block is stamina sold for gold at priceHourPm hours of wage an hour (src/core/wage.js blockPrice)']],
  /* THE BOUGHT WORK BLOCK AND THE STANDING RULE (src/data/time-blocks.js, lane/b1-work-blocks; generated into 1072's hr_time_blocks and
     hr_time_standing, read by no hunt cell) */
  'econ.work-block': [['+sink.other', 'a bought work block is town work sold for gold at priceHourPm hours of wage an hour (src/core/wage.js blockPrice, hr_time_buy)']],
  'econ.block-rule-reserve': [['-sink.other', 'the standing rule buys a block only while the purse keeps reserveHours of wage (hr_time_auto_buy), so a higher reserve buys fewer']],
  'econ.block-rule-offer': [['~sink.other', 'the card offers the standing rule once the purse holds offerDays of the company\'s pay (hr_time_offer_of): a later offer is a later first rule, whose buys are the player\'s pick']],
  /* HALL WORKS AND THE GOLD WEAPON GLOW (src/data/hall-works.js; generated into 1098's hr_hall_works and the glow catalogue, read by no hunt cell) */
  'econ.hall-works': [['+sink.other', 'a hall work is company gold spent at firstPm x growth^(n-1) hours of the top hero\'s wage (hr_hall_work_price, hr_hall_work_buy)']],
  'econ.weapon-glow': [['+sink.other', 'a gold glow tier is the hero\'s gold spent at hoursPm hours of its wage (hr_weapon_glow_buy)']],
  'econ.wage-base': [['+refill.price', 'every block price is written in hours of wage (wage.js wage, read by blockPrice)'],
    ['+blessing.price', 'the Blessing is written in hours of wage at the hero\'s Level (wage.js blessingPrice, lane/level-costs)'],
    ['+reset.price', 'a Talent reset is written in hours of wage at the hero\'s Level (wage.js resetPrice, lane/level-costs)'],
    ['+sink.other', 'market prices and fees are written in hours of wage too (wave 4)']],
  /* THE PER-HERO COSTS BY LEVEL (lane/level-costs, 2026-11-22): the reset's price is outside the register's formulas */
  'econ.reset-price': [['+reset.price', 'a reset costs hoursPm of an hour of wage at the hero\'s Level, x growth a paid reset that day (src/core/wage.js resetPrice)']],
  'econ.wage-step': [['+refill.price', 'the wage grows by it a Level step, and a block is priced at the hero\'s step'],
    ['+sink.other', 'the same growth by depth for market prices and fees (wave 4)'],
    ['+kill.coin', 'the one coin ratio (lane/econ-levers): an hour a step deeper on the scale pays (1 + payStepCoin) more coin, a pull (1 + payStepCoin)(1 + powerStep) (dangerDial coinPm, COIN_STEP)']],
  'econ.work-day': [['+town.skill', 'more minutes of town work a UTC day are more gathering and bench runs (work-day.js freeMin, hr_work_day)']],
  'econ.work-premium': [['+town.skill', 'Premium\'s extra minutes are more town work a day (work-day.js premiumExtraMin)']],
  /* THE TRADES ON ONE CURVE (src/data/trades.js, src/core/trades.js, lane/trade-formulas): town work and its prices, read by the job slice
     (09 section 6) through 1063-trade-formulas-catalogue.generated.sql; no hunt cell reads them */
  'econ.trade-work': [['+sink.other', 'more work-hours behind a kit-hour raise every crafted good\'s V (trades.js tradeCatalogue, value), so its job fee and the store\'s ask'],
    ['-town.skill', 'more work a good is fewer goods a day for the same XP: XP is time, so the Level a day reaches is unchanged and the goods it makes fall']],
  'econ.trade-curve': [['+gold.day', 'a higher yield, speed or quality makes a work-hour\'s goods worth more (trades.js yieldPm, speedPm, finePm), and more sureRungs hold more rungs at full yield from their own Level: 0.18 hours of wage at Level 1 to 0.46 at 99 with a Mastery and a bench']],
  'econ.trade-table': [['-town.skill', 'more hours to 99 lower the trade Level a day of work reaches (trades.js tradeXpTable, hr_trade_xp)']],
  'econ.per-input': [['+sale.price', 'a unit change (trades.js perInputCap, jobRecipes): a higher make cap counts fewer goods of a town input a set, so the store bids more for each (a set\'s floor pay over its goods); a set\'s work, fee and value never move, and meal and refine stay 1 by rule (validate)']],
  'econ.job-fee': [['+sink.other', 'a share of every finished good\'s V burned at its job\'s start (trades.js jobFee, hr_trade_job_fee)']],
  'econ.work-benches': [['+sink.other', 'a bench tier is gold burned once, 10 to 150 hours of wage each (trades.js WORK_BENCHES, hr_bench_buy); lit, it takes the job fee\'s place'],
    ['+gold.day', 'a tier runs a batch 5% faster (trades.js benchPacePm), so a day of work makes more goods to sell; the trade XP an hour is unchanged']],
  'econ.work-tool': [['+sink.other', 'a dearer or shorter-lived Shop tool burns more gold a work-hour (trades.js WORK_TOOL, hr_work_tool_price); a made one burns none']],
  'econ.tool-wears-from': [['-sink.other', 'a higher Level keeps more companies\' tools from wearing (bench-goods.js TOOL_WEARS_FROM, hr_work_tool.wears_from), so fewer replacements are bought']],
  'econ.work-fits': [['+gold.day', 'a faster or surer batch lands more goods a work-hour to sell (trades.js WORK_FITS pacePm, yieldPm); no fitting burns gold'],
    ['+town.skill', 'Keen gives a job more trade XP for the same work (trades.js WORK_FITS xpPm), so a day of work reaches a higher trade Level']],
  'econ.store-lag': [['~sink.other', 'a store further behind asks V at a lower step (a smaller sink, a weaker good); a higher floor share bids more for surplus (a larger faucet, inside the day budget)']],
  'econ.tool-wear': [['-sink.other', 'a longer tool life buys fewer tools and rents fewer hours (trades.js toolLifeMs, toolRentPerHour)']],
  'econ.stream-cover': [['+sink.other', 'a higher cover burns more hunted parts and remains a kit-hour (trades.js tradeCatalogue hunted)']],
  'econ.trade-kinds': [['~sink.other', 'which goods exist and what each is made from decide which streams a hunted hour feeds']],
});
