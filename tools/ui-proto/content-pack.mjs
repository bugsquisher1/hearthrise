import fs from 'fs';
const ROOT='/home/user/hearthrise/';
const R=ROOT+'src/data/';
const has=(p)=>fs.existsSync(ROOT+p);
const { ABILITIES, DISCIPLINES } = await import(R+'abilities.js');
const { ITEMS } = await import(R+'items.js');
const { HUNTS } = await import(R+'hunts.js');
const { MONSTERS, monsterLevelOf } = await import(R+'monsters.js');
const { BASIC_SUPPLIES } = await import(R+'supply-basics.js');
const T = await import(R+'talents.js');
const TR = await import(R+'trades.js');
const { HUNT_ROLES } = await import(R+'hunt-roles.js');
const { STARTER_SETS, START_BODY } = await import(R+'start-kit.js');
const { TARGET_MODES, HUNT_STANCES, ROLE_DEFAULTS, HERO_DISTANCE } = await import(R+'rule-subjects.js');
const { RISKS } = await import(R+'danger.js');
const { estimate } = await import(ROOT+'src/core/gold-estimate.js');
const X = await import(ROOT+'src/core/xp.js');
const { RECRUITS } = await import(R+'recruits.js');
const { MATERIAL_TIERS } = await import(R+'gear-tiers.js');

const iconOfItem=(id)=>{ for (const d of ['items','supplies']) { const p='assets/icons-bundle/pixel/'+d+'/'+id+'.png'; if (has(p)) return p; } return null; };
const item=(id)=>{ const i=ITEMS[id]; if(!i) return { id, missing:true }; return { id, name:i.n||i.name, slot:i.slot, kind:i.weaponType||i.armourClass||i.type||null, rarity:i.rarity||null, reqLevel:i.reqLv??i.level??null, tier:i.tier??null, value:i.v??null, icon:iconOfItem(id), source:'src/data/items.js (+ gear-tiers.js generated rows)' }; };
const ab=(id)=>{ const a=ABILITIES[id]; const p='assets/icons-bundle/pixel/abilities/'+id+'.png'; return { id, name:a.n, disciplines:a.disciplines.length>6?'all (universal)':a.disciplines, lane:a.lane, unlockSkillLevel:a.unlock??1, skill:a.skill||(a.universal?'magic':DISCIPLINES[a.disciplines[0]].skill), manaCost:a.mana, cooldownS:a.cdMs/1000, rune:a.rune||null, ammoPerCast:a.ammo||null, target:a.target||null, icon:has(p)?p:null, source:'src/data/abilities.js' }; };
const byDisc=(d)=>Object.values(ABILITIES).filter(a=>a.disciplines.includes(d) && !a.replaces && !a.universal).map(a=>a.id);
const slots=(m)=>Object.fromEntries(Object.entries(m).map(([k,v])=>[k,item(v)]));

const heroes=[
 { name:'Aldric', prototypeRole:'"Tank with two axes", berserker sprite (H-party, DECISIONS)', role:'melee_dps', roleLabel:HUNT_ROLES.melee_dps.label, discipline:'dual_axe', starterSet:STARTER_SETS.dual_axes, startBody:START_BODY.dual_axes, armour:'plate (heavy)',
   note:'Two axes fight as Melee (bleed), never as the tank: the tank role needs a sword and a shield (src/data/hunt-roles.js, prep.fights_tank). Per src/data/recruits.js an axe first hero is offered a shield, a healer and a bow as recruits, so Aldric as the first hero and the other three as his recruits matches the data.',
   early:{ level:6, equipment:slots({weapon:'practice_hatchets',helmet:'bronze_helm',body:'bronze_platebody',pants:'bronze_platelegs',boots:'bronze_boots',gloves:'bronze_gauntlets',belt:'bronze_belt',cape:'traveler_cape',ring:'copper_ring',earrings:'copper_studs',necklace:'hunter_necklace'}), noteEquip:'No tier 1 hatchets exist. Iron Hatchets need Level 10, so a Level 6 axe hero still swings Practice Hatchets (src/data/start-kit.js STARTER_SETS).', supplies:{food:'salted_trout', drink:'thin_turnip_juice', runes:'chalked_rupture_rune (Rend)'} },
   advanced:{ level:60, equipment:slots({weapon:'mithril_hatchets',helmet:'mithril_helm',body:'mithril_platebody',pants:'mithril_platelegs',boots:'mithril_boots',gloves:'mithril_gauntlets',belt:'mithril_belt',cape:'barrowking_mantle',ring:'ruby_signet',earrings:'wraithglass_drops',necklace:'warlords_torc'}), supplies:{food:'salted_swordfish', drink:'thin_pumpkin_cider', runes:'carved_rupture_rune', whetstone:'mithril_whetstone'} } },
 { name:'Brannoc', prototypeRole:'"Guard with sword and shield", knight sprite', role:'tank', roleLabel:HUNT_ROLES.tank.label, discipline:'shield', starterSet:STARTER_SETS.tank, startBody:START_BODY.tank, armour:'plate (heavy)',
   note:'Name sits close to Mother Brannock, the Tanyards boss (src/data/grounds/the_tanyards/pack.js). Consider another name before Tyler reviews.',
   early:{ level:6, equipment:slots({weapon:'bronze_sword',shield:'bronze_rimmed_shield',helmet:'bronze_helm',body:'bronze_platebody',pants:'bronze_platelegs',boots:'bronze_boots',gloves:'bronze_gauntlets',belt:'bronze_belt',cape:'traveler_cape',ring:'copper_ring'}), supplies:{food:'salted_trout', drink:'thin_turnip_juice', runes:'chalked_fire_rune (Flame Strike), chalked_ice_rune (Frost Slam from Melee 8)'} },
   advanced:{ level:60, equipment:slots({weapon:'mithril_sword',shield:'mithril_faced_shield',helmet:'mithril_helm',body:'mithril_platebody',pants:'mithril_platelegs',boots:'mithril_boots',gloves:'mithril_gauntlets',belt:'mithril_belt',cape:'barrowking_mantle',ring:'ruby_signet',necklace:'warlords_torc'}), supplies:{food:'salted_swordfish', drink:'thin_pumpkin_cider', runes:'carved_ice_rune, carved_earth_rune (Shelter from Melee 20)'} } },
 { name:'Maela', prototypeRole:'"Druid healer with a staff"', role:'healer', roleLabel:HUNT_ROLES.healer.label, discipline:'restoration', starterSet:STARTER_SETS.healer, startBody:START_BODY.healer, armour:'cloth (light)',
   early:{ level:6, equipment:slots({weapon:'apprentice_staff',helmet:'apprentice_helmet',body:'apprentice_body',pants:'apprentice_pants',boots:'apprentice_boots',gloves:'apprentice_gloves',belt:'apprentice_belt',cape:'traveler_cape',necklace:'hunter_necklace'}), noteEquip:'Oak Staff needs Level 10, so the prototype offering it to a Level 6 Maela as an Equip is wrong (H-inventory).', supplies:{food:'salted_trout', drink:'thin_turnip_juice', runes:'chalked_water_rune (Greater Mend, Circle of Renewal)'} },
   advanced:{ level:60, equipment:slots({weapon:'maple_staff',helmet:'warlock_helmet',body:'warlock_body',pants:'warlock_pants',boots:'warlock_boots',gloves:'warlock_gloves',belt:'warlock_belt',cape:'shadowsilk_cape',ring:'ruby_signet',earrings:'wraithglass_drops'}), supplies:{food:'salted_swordfish', drink:'thin_goldenroot_tea', runes:'carved_water_rune, carved_earth_rune, carved_poison_rune'} } },
 { name:'Tamsin', prototypeRole:'"Archer with a bow", ranger sprite', role:'ranger', roleLabel:HUNT_ROLES.ranger.label, discipline:'ranged', starterSet:STARTER_SETS.ranger, startBody:START_BODY.ranger, armour:'leather (medium)',
   note:'COLLISION: Tamsin Reeve is the Common\'s tally keeper NPC with her own window, crier and board (src/data/tally-tasks.js, town-criers.js, shell-windows.js "Tamsin\'s tally"). A hero named Tamsin makes every "Tamsin" line ambiguous. Rename this hero in the next prototypes (a recruit name from src/data/recruits.js RECRUIT_GIVEN, for example Corra or Edda).',
   early:{ level:6, equipment:slots({weapon:'shortbow',ammo:'bronze_arrows',helmet:'leather_helmet',body:'leather_body',pants:'leather_pants',boots:'leather_boots',gloves:'leather_gloves',belt:'leather_belt',cape:'traveler_cape'}), noteEquip:'Graypelt Cloak needs Level 8, so "Put it on Tamsin" at Level 6 (H-hunt) would be refused.', supplies:{food:'salted_trout', drink:'thin_turnip_juice', ammo:'bronze_arrows (free rung, src/data/supply-basics.js FREE_RUNGS)', runes:'chalked_fire_rune (Flame Volley)'} },
   advanced:{ level:60, equipment:slots({weapon:'maple_bow',ammo:'mithril_arrows',helmet:'snakeskin_helmet',body:'snakeskin_body',pants:'snakeskin_pants',boots:'snakeskin_boots',gloves:'snakeskin_gloves',belt:'snakeskin_belt',cape:'shadowsilk_cape',earrings:'wraithglass_drops'}), supplies:{food:'salted_swordfish', drink:'thin_pumpkin_cider', ammo:'mithril_arrows, plain_mithril_arrows from the store', runes:'carved_fire_rune'} } },
];
for (const h of heroes) {
  h.abilities=[ab('mend'), ...byDisc(h.discipline).map(ab)];
  h.roleDefaults=ROLE_DEFAULTS[h.role];
  h.roadsCountry=h.discipline;
  h.sources=['src/data/hunt-roles.js','src/data/start-kit.js','src/data/abilities.js','src/data/items.js','src/data/rule-subjects.js ROLE_DEFAULTS'];
}

const supplies={ source:'src/data/supply-basics.js BASIC_SUPPLIES (store rows, priced per use from the store at step 1; the crafted partner is the Work job output)', food:[], drink:[], ammo:[], runes:[] };
for (const b of BASIC_SUPPLIES){ const row={ id:b.id, name:b.n, partnerCrafted:b.partner, heals:b.heals??null, mana:b.mana??null, storePriceEach:b.price, icon:iconOfItem(b.id) };
  if (b.kind==='heal') supplies.food.push(row); else if (b.kind==='mana') supplies.drink.push(row); else if (/rune/.test(b.id)) supplies.runes.push(row); else supplies.ammo.push(row); }

const head=(id)=>{ const p='assets/icons-bundle/pixel/heads/'+id+'.png'; return has(p)?p:null; };
const est=(h,l)=>{ try{ const a=estimate(h,{level:l,size:4,role:'tank',own:0,open:0,me:l}); const b=estimate(h,{level:l,size:4,role:'tank',own:0,open:999,me:l}); return { level:l, partyOfFour:true, levelXpPerHourEach:[a.xp,b.xp], goldPerHourEachBeforeSupplies:[a.gold,b.gold] }; }catch(e){ return null; } };
const grounds=HUNTS.map(h=>({ id:h.id, name:h.name, region:h.region, levelBand:h.band, open:h.staged!==true, pullSize:h.pull, theme:h.theme||null, monsters:(h.spawns||[]).map(s=>{const m=MONSTERS[s.monster]; return { id:s.monster, name:m?(m.name||m.n):null, level:m?monsterLevelOf(m):null, rarity:s.rarity||null, head:head(s.monster) };}), source:'src/data/hunts.js HUNTS (+ src/data/grounds/*/pack.js), src/data/monsters.js' }));
for (const g of grounds){ if (g.open && g.levelBand && g.levelBand[0]>0) { const lo=Math.max(g.levelBand[0],1); const mid=Math.round((lo+g.levelBand[1])/2); g.estimates=[est(g.id,lo),est(g.id,mid)].filter(Boolean); } }

const bestIds=['gray_whelp','gray_wolf','briarcoat_wolf','dire_gray','grayjaw','drain_rat','culvert_bat','sump_slime','kobold_tosher','cistern_spider','rat_king','barrow_pikeman','cairn_wight','muster_knight'];
const bestiary=bestIds.filter(id=>MONSTERS[id]).map(id=>{ const m=MONSTERS[id]; return { id, name:m.name, level:monsterLevelOf(m), family:m.family, class:m.cls, role:m.role||null, weakTo:m.weaponWeak||null, resists:m.weaponResist||null, baseXp:m.xp, coins:m.gp, liveIn:HUNTS.filter(h=>(h.spawns||[]).some(s=>s.monster===id)).map(h=>h.name), drops:(m.drops||[]).map(d=>({ id:d.id, name:(ITEMS[d.id]||{}).n||d.id, chancePerKill:d.ch, aboutEveryHours:d.everyHours??null, band:d.band, icon:iconOfItem(d.id) })), head:head(id==='grayjaw'?'grayjaw':id==='muster_knight'?'barrow_knight':id), lore:null, source:'src/data/monsters.js' }; });

const nodeOut=(n)=>({ id:n.id, kind:n.kind, name:n.n, tip:n.tip||null, move:n.move||null, options:n.options?n.options.map(o=>({ id:o.id, name:o.n, tip:o.tip, suggested:!!o.suggested })):undefined, needs:n.needs||undefined });
const countries={};
for (const c of ['hearth','dual_axe','shield','restoration','ranged']) {
  const ns=T.TALENT_NODES.filter(n=>n.country===c);
  countries[c]={ roads:T.COUNTRY_ROADS[c], nodeCounts:ns.reduce((a,n)=>(a[n.kind]=(a[n.kind]||0)+1,a),{}), milestoneNodes:ns.filter(n=>n.kind!=='rank'&&n.kind!=='open').map(nodeOut) };
}
const borders=T.TALENT_NODES.filter(n=>n.countries).map(n=>({ countries:n.countries, ...nodeOut(n) }));
const talents={ source:'src/data/talents.js', rules:{ pointFrom:T.TALENT_RULES.pointFrom, onePointPerLevelFrom:2, vowSlotsAtLevels:T.TALENT_RULES.vowSlots, maxBorrowed:T.TALENT_RULES.maxBorrowed, optionsPerCrossroads:T.TALENT_RULES.options, fullBuildLevel:200 },
  roadShape:'Each move road: 3 rank stones, Crossroads I (pick 1 of 3), waystone off the road, 2 rank stones, Crossroads II (pick 1 of 3), waystone, then the open road (+1 rank a point). The country\'s next road leaves the previous road\'s Crossroads I.',
  totals:T.TALENT_NODES.reduce((a,n)=>(a[n.kind]=(a[n.kind]||0)+1,a),{}), totalNodes:T.TALENT_NODES.length,
  noMilestoneAbilities:'NODE_KINDS lists "final" and "milepost" but no node uses them. There are no milestone abilities in the data today. A milestone node in a prototype is an invented mechanic.',
  countries, borders, havoraCrossing:nodeOut(T.TALENT_NODES.find(n=>n.kind==='crossing')),
  playerControls:'Character window Talents tab: "Auto-pick recommended route" or "Plan a route", Save route. Talents window (map): Take, Plan route, Spend on plan, Clear plan, Auto-pick toggle, Find talent, zoom Country/Road/Node, Recenter. Share plan window: code copy/paste. Reset: src/data/talent-reset.js.' };

const faces=TR.jobFaces();
const trades={ source:'src/data/trades.js TRADES, jobFaces()', trades:Object.entries(TR.TRADES).map(([k,v])=>({ id:k, name:v.label||v.n||v.name||k })), sharedLevels:'All heroes of an account share trade Levels (src/data/text/work.js company_trades).',
  jobsBand0and1:(Array.isArray(faces)?faces:[]).filter(f=>f.band<=1).map(f=>({ id:f.id, trade:f.trade, band:f.band, makes:item(f.output).name||f.output, makesId:f.output, uses:f.inputs.map(i=>(ITEMS[i]||{}).n||i), icon:iconOfItem(f.output) })),
  jobRules:'One job a hero at a time. Goods go to Storage. A job has a whole-day quote from the server: how many it makes, the hours and any fee. Job time is a daily allowance, more bought in 2 h blocks (each dearer, at most 4 a day) with a "Blocks to buy daily" rule. Band-1+ jobs can need a trade Level and a hunted depth record ("Hunt {ground} first"). Words: src/data/text/work.js.' };

const lv=(l)=>({ level:l, totalXp:X.charXpForLevel(l), xpToNext:X.charXpForLevel(l+1)-X.charXpForLevel(l) });
const pack={
  meta:{ generated:'2026-12-20', by:'game UX designer, refinement pass', purpose:'Real Hearthrise content for the next prototypes (Tyler point 8). Every entry cites its source file. ESTIMATE marks a number not read straight from src/data.',
    estimateRule:'Hunt rates come from src/core/gold-estimate.js estimate() over src/data/ground-pay.js (measured play on Steady, the given bar, a party of four, two openings: Depth 1 and the ground\'s own hold). They are the server\'s printed advice, two significant figures, Level XP an hour per hero and gold an hour per hero before supplies. They are not a player\'s own analyzer numbers, which vary with bar, party and depth.' },
  account:{ heroSlots:4, playAtOnce:'up to 4 open characters, one viewed (CLAUDE.md section 6)', recruits:{ atLevel:RECRUITS.atLevel, count:RECRUITS.count, jobsOrder:RECRUITS.jobs, maxLevel:RECRUITS.maxLevel, source:'src/data/recruits.js' }, recruitNames:'src/data/recruits.js RECRUIT_GIVEN / RECRUIT_FAMILY (Odo and Wren, used as chat players in the prototypes, are recruit given names)' },
  heroes,
  combatSettings:{ source:'src/data/rule-subjects.js, src/data/danger.js', targetModes:Object.fromEntries(Object.entries(TARGET_MODES).map(([k,v])=>[k,v.label])), fightingStyles:Object.fromEntries(Object.entries(HUNT_STANCES).map(([k,v])=>[k,{ label:v.label, damageDealtPm:v.dealt, damageTakenPm:v.taken }])), distanceTiles:HERO_DISTANCE, chase:'on or off per hero', risk:{ perParty:'the leader\'s plan, set on the Hunts page; Careful and Steady fall back before a death, only Bold can die', values:Object.fromEntries(Object.entries(RISKS).map(([k,v])=>[k,{ fallBackPm:v.fallPm, cleanPm:v.cleanPm, afterDeath:v.afterDeath }])) }, goldToKeep:'gold_floor, per setup', firstTarget:'one monster kind per ground, src/shell/widgets/first-target.js', actionBar:'2 rows x 10 = 20 slots in one priority order (slot 1 first). Spells, food, drink and ammo share the order. Each slot: up to 3 conditions (all must match), up to 8 ignored monsters. src/data/hunt-hud.js BAR_SLOTS, src/data/condition-metrics.js', setups:'saved loadouts (bar, fight settings, gear), one in use, src/shell/windows/hunt-prep.js' },
  gearTiers:MATERIAL_TIERS.map(m=>({ id:m.id, name:m.name, level:m.level })),
  dayAndDepth:{ huntingDay:'10 h stamina a day, 12 h with Premium (CLAUDE.md section 1). Hunting blocks: 2 h each, at most 2 a day, each x1.5 the last (src/data/time-blocks.js).', workDay:'480 min of job time a UTC day, +120 with Premium (src/data/work-day.js). Work blocks: 2 h, at most 4 a day, each x1.5 (time-blocks.js).', depthsPerGround:20, depthRule:'Depth climbs and falls by itself on the Risk thresholds (src/data/danger.js DEPTHS, RISKS). Measured: arriving four about Depth 4, reference 9, strong 18 on Steady, 20 on Bold.', referenceHealth:{ L6:200, L60:740, source:'src/data/core-model.js refHealthOf (a reference hero, gear moves it)' }, gearRequirement:'Gear requires a character Level (src/data/gear-tiers.js LEVEL_REQ = level), never a skill Level. Abilities unlock at a skill Level (abilities.js unlock).' },
  prototypeCorrections:[
    { where:'H-party, DECISIONS', drawn:'Aldric, tank with two axes', real:'Two axes are Melee (bleed). Tank needs a sword and a shield. Brannoc is the tank.' },
    { where:'H-hunt bar', drawn:'Power Strike, Challenge, Stagger, Parry, Turning Blow, Gash on one hero', real:'One weapon\'s moves only. Axes: Mend, Rend, Turning Blow, Gash (Melee 12).' },
    { where:'H-map, H-hunt', drawn:'Wolf Pup Level 5', real:'Gray Wolf Pup, Level 5 (monsters.js gray_whelp).' },
    { where:'H-inventory', drawn:'Oak Staff as an Equip for Level 6 Maela', real:'Oak Staff requires Level 10.' },
    { where:'H-hunt', drawn:'Put the Graypelt Cloak on Tamsin (Level 6, mid-hunt)', real:'Graypelt Cloak requires Level 8, and the engine refuses every equip mid-hunt.' },
    { where:'H-inventory', drawn:'Dawnlit Mantle, Rare cape, Item Level 9', real:'Dawnlit Mantle is a tier 7 mythic cape (slot-ladders.js).' },
    { where:'H-inventory-full', drawn:'Needs Melee 20', real:'Gear needs a character Level, not a skill Level.' },
    { where:'H-inventory', drawn:'Stats Magic attack, Magic power, Heal power, Mana back a second, Move speed', real:'Sheet stats: Max health, Max mana, Regeneration, Speed, Damage, Hit chance, Critical chance, Defense, Dodge, Absorb, Ward, Damage cut (src/data/text/sheet.js).' },
    { where:'H-hero', drawn:'3,120 of 7,400 XP, Level 7 in 1 h 10 m', real:'Level 6 to 7 is 12,313 Level XP, minutes at a four\'s Thicket rate.' },
    { where:'H-hunt, H-map', drawn:'14,820 XP and 2,140 gp an hour for the party', real:'About 98,000 to 130,000 Level XP and 9,300 to 12,000 gold an hour EACH (ESTIMATE, gold-estimate.js).' },
    { where:'H-return', drawn:'+19,440 Level XP for Level 6 to 8 over 5 h', real:'Level 6 to 8 is 33,313 Level XP. Five hours at the estimate would add several Levels more.' },
    { where:'H-map, H-party', drawn:'Depth 1 to 4, pickable, Depth 4 opens at a den kill', real:'20 Depths, climbed by the party on its own under the Risk thresholds.' },
    { where:'H-hero', drawn:'Maela\'s own trade Levels, "Runes"', real:'Trade Levels are shared by every hero. The trade is Runecutting. Ten trades exist.' },
    { where:'H-work', drawn:'The same 200 at the shop 640 gp', real:'The Shop sells no supplies. Store juice is bought per use from the bar (Thin Turnip Juice 6 gp at step 1).' },
    { where:'H-map', drawn:'Grayjaw Whisker, Odo pays 40', real:'No NPC buyer. Odo is a recruit given name. Use the shop bid or the market\'s last sale.' },
    { where:'H-hunt Charm socket', drawn:'Alpha Fang in the Charm socket', real:'Alpha Fang is a material (items.js, v 450). The Charm socket is an empty placeholder in the live hub.' },
    { where:'H-hunt chat', drawn:'Tabs All, Party, Trade, Clan', real:'Global, Party, Clan, System, Combat, plus whisper tabs.' },
    { where:'all H', drawn:'Hero named Tamsin', real:'Tamsin Reeve is the tally-keeper NPC.' } ],
  supplies, grounds, bestiary, talents, trades,
  market:{ source:'src/shell/market-model.js, src/shell/windows/market/*.js, supabase/migrations/*market*.sql',
    window:'The Weighhouse: Browse (one row per item, asks by price, 30-day line, last ten sales, Buy plans cheapest first; Rares kind lists single pieces), Sell (bag or Storage, fee and cut shown before the press, Suggested and Your last price chips), Trade (offers reserved for one named player: Take, Decline, Cancel, Make an offer), My listings (Cancel), History (30 days, List again, Buy again). Anonymous: no seller or buyer names.',
    listing:{ id:'uuid', item_id:'catalogue id', qty:'left', qty_listed:'listed', ask_each:'gold', fee:'listing fee paid', source:'bag | storage', listed_by:'hero slot', expires_at:'time', received:'gold received so far', for:'player name when reserved (Trade offer), else null' },
    itemSummary:{ item_id:'', listable:'bool', why:'refusal word', floor:'', ceiling:'', lowest:'', for_sale:'', last_each:'', last_at:'', typical_7d:'', volume_7d:'' },
    rules:{ fee_bp:'listing fee, basis points', fee_min:'gold', cut_bp:'cut per sale, basis points', ttl_h:'listing hours', max_listings:'per account', max_lists_per_day:'', min_level:'', min_skill_level:'' },
    sampleValues:'ESTIMATE: sell.js header example reads "Listing fee: 8 gold, kept if unsold / Cut: 4% per sale / Listed: 7 days". The v2 table default is fee 100 bp, fee_min 1, max_listings 12. The live config row decides; read it before printing numbers.',
    wantedOrders:'DO NOT EXIST. Buy offers were closed at the database (supabase/migrations/2026-08-17-market-buy-offers-lockdown.sql: no server buy-offer model). A Wanted board in a prototype is a new money surface for the pre-EA Security review.',
    rarePieceListing:{ fields:'base icon in its rarity frame, name, Traits and ranks, item Level, where found, price, time left, which own hero it suits', source:'src/shell/windows/market/rares.js' } },
  analyzer:{ source:'src/shell/widgets/analyzer.js, src/data/text/hud.js an_*',
    basicForEveryone:['Session time','Monsters killed','Level XP','Level XP per hour','Coins','Unsold loot value','Coins and loot value per hour','Supplies bought (own vs store)','Supplies bought per hour','Profit','Profit per hour','Supplies used list (from bag, lasts about)','Loot collected list'],
    premium:['Next level in','Base Level XP per hour (no bonuses)','Training tab: Training XP, per hour, by skill with next level','Taken tab: from each monster, by damage type','Dealt tab: by each attack, by damage type','Party view with per-hero XP/h, Profit/h, Coins+loot/h'],
    views:'This hero / Party; tabs Session / Training / Taken / Dealt; rates appear after a set number of minutes (ANALYZER_RATE_AFTER_MS)',
    sampleEarly:{ who:'party of four, Level 6, Meadowbrook Thicket, Steady', levelXpPerHourEach:'98,000 to 130,000', goldPerHourEachBeforeSupplies:'9,300 to 12,000', xpToNextLevelAtL6:lv(6).xpToNext, note:'ESTIMATE from gold-estimate.js. At these rates Level 6 to 7 takes minutes, not the 1 h 10 m the prototype prints.' },
    sampleAdvanced:{ who:'party of four, Level 60, The Muster Barrows, Steady', levelXpPerHourEach:'200,000 to 260,000', goldPerHourEachBeforeSupplies:'14,000 to 19,000', xpToNextLevelAtL60:lv(60).xpToNext, hoursPerLevel:'about 7.5 to 9.7', note:'ESTIMATE from gold-estimate.js. Supplies are a separate line: use net columns of ground-pay.js (permille of the wage) for profit. A lone hero earns less XP per hour than a member of a four.' },
    prototypeNumbers:'H-hunt "14,820 XP and 2,140 gp an hour" for the party, H-map "14,800 XP and 2,100 gp", H-return "+19,440 Level XP" over 5 h: placeholders, an order of magnitude under the data.' },
  levelCurve:{ source:'src/core/xp.js charXpForLevel over src/data/core-model.js LEVEL_CURVE', rows:[2,5,6,7,8,10,15,20,30,40,50,60,70,100,150,200].map(lv) },
};
fs.writeFileSync('/home/user/hearthrise/docs/design/ui-overhaul/content-pack.json', JSON.stringify(pack,null,1));
console.log('ok', JSON.stringify(pack).length);
