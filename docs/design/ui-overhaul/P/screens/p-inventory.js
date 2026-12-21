/* INVENTORY (refine). A medium window over the world. The hero stands on the left with every worn piece in every view (the stand no
   longer vanishes at Level 60), four stats sit under it, and the bag is on the right. One mark a pocket (what Dispatch loot will do, or
   a lock, or an upgrade arrow). The picked item gets ITS action as the one gold button; Sell always sits in the same corner.
   Dispatch loot and Sell show exactly what leaves before the one press that commits (independent review P1s: inventory-full,
   inventory-cache, inventory-hunt). */
(function () {
  const IT = P.IT, IM = (n) => '../img/' + n + '.png';
  const C = {
    apprentice_boots: ['Apprentice Slippers', 'gear', 35], graypelt_cloak: ['Graypelt Cloak', 'gear', 150], klappas_club: ['Klappa\u2019s Klub', 'gear', 100], leather_boots: ['Leather Boots', 'gear', 35],
    bronze_helm: ['Bronze Helm', 'gear', 70], leather_helmet: ['Leather Hood', 'gear', 50], leather_belt: ['Leather Belt', 'gear', 35], bronze_gauntlets: ['Bronze Gauntlets', 'gear', 40],
    apprentice_gloves: ['Apprentice Gloves', 'gear', 30], cooked_trout: ['Cooked Trout', 'food', 5], turnip_juice: ['Turnip Juice', 'drink', 4], chalked_water_rune: ['Chalked Water Rune', 'ammo', 0],
    raw_wolf_meat: ['Raw Wolf Meat', 'junk', 5], grayjaw_whisker: ['Grayjaw Whisker', 'junk', 30], bones: ['Bones', 'material', 1], wolf_pelt: ['Wolf Pelt', 'material', 35],
    gray_dewclaw: ['Gray Dewclaw', 'material', 16], briar_burr: ['Briar Burr', 'material', 20], dire_hackle: ['Dire Gray Neck Fur', 'material', 26], whelp_milk_tooth: ['Pup Milk Tooth', 'material', 10],
    rune_blank: ['Blank Rune', 'material', 2], normal_log: ['Normal Log', 'material', 2], den_knot: ['Den Knot', 'rare', 90], alpha_fang: ['Alpha Fang', 'rare', 450], copper_ore: ['Copper Ore', 'material', 3],
    apprentice_belt: ['Apprentice Sash', 'gear', 35], apprentice_pants: ['Apprentice Robe Bottom', 'gear', 90], leather_pants: ['Leather Chaps', 'gear', 90], bronze_platelegs: ['Bronze Platelegs', 'gear', 130],
    leather_body: ['Leather Body', 'gear', 125], bronze_boots: ['Bronze Boots', 'gear', 50], cache_meadowbrook_thicket: ['Lost Traveler\u2019s Trunk', 'trunk', 530],
    apprentice_staff: ['Apprentice Staff', 'gear', 80], apprentice_helmet: ['Apprentice Hat', 'gear', 50], apprentice_body: ['Apprentice Robe Top', 'gear', 125], traveler_cape: ['Traveler Cape', 'gear', 150], hunter_necklace: ['Hunter Necklace', 'gear', 180],
    maple_staff: ['Maple Staff', 'gear', 1500], warlock_helmet: ['Warlock Hat', 'gear', 1260], warlock_body: ['Warlock Robe Top', 'gear', 3150], warlock_pants: ['Warlock Robe Bottom', 'gear', 2310],
    warlock_boots: ['Warlock Slippers', 'gear', 840], warlock_gloves: ['Warlock Gloves', 'gear', 735], warlock_belt: ['Warlock Sash', 'gear', 840], barrowking_mantle: ['Barrow-King\u2019s Mantle', 'gear', 1700],
    ruby_signet: ['Ruby Signet', 'gear', 9000], wraithglass_drops: ['Wraithglass Drops', 'gear', 1500], spellstone_ring: ['Spellstone Ring', 'gear', 26000], maple_wand: ['Maple Wand', 'gear', 1350],
    maple_spellbook: ['Maplebound Spellbook', 'gear', 1200], mithril_warhammer: ['Mithril Warhammer', 'gear', 1650], snakeskin_gloves: ['Snakeskin Bracers', 'gear', 735], mithril_platebody: ['Mithril Platebody', 'gear', 4500],
    mithril_boots: ['Mithril Boots', 'gear', 1200], snakeskin_boots: ['Snakeskin Boots', 'gear', 840], mithril_helm: ['Mithril Helm', 'gear', 1800], cooked_swordfish: ['Cooked Swordfish', 'food', 13],
    goldenroot_tea: ['Goldenroot Tea', 'drink', 52], carved_water_rune: ['Carved Water Rune', 'ammo', 6], carved_earth_rune: ['Carved Earth Rune', 'ammo', 6], carved_poison_rune: ['Carved Poison Rune', 'ammo', 6],
    coffin_nail: ['Coffin Nail', 'material', 114], bone_chips: ['Bone Chips', 'material', 10], grave_dust: ['Grave Dust', 'material', 95], urn_shard: ['Urn Shard', 'material', 120], big_bones: ['Big Bones', 'material', 3],
    sergeant_spur: ['Sergeant\u2019s Spur', 'material', 132], rat_kings_crown: ['Rat King\u2019s Crown', 'rare', 4000],
  };
  const USE = { bones: 'The Great Hearth', big_bones: 'The Great Hearth', bone_chips: 'The Great Hearth', grave_dust: 'The Great Hearth', wolf_pelt: 'House Works',
    gray_dewclaw: 'Trait Carry Over', briar_burr: 'Trait Carry Over', dire_hackle: 'Trait Carry Over',
    whelp_milk_tooth: 'Trait Carry Over', coffin_nail: 'Trait Carry Over', urn_shard: 'Trait Carry Over',
    sergeant_spur: 'Trait Carry Over', rune_blank: 'Runecutting', normal_log: 'Woodcrafting', copper_ore: 'Smithing',
    raw_wolf_meat: 'None', grayjaw_whisker: 'None' };
  const GROUP = { gear: 'Gear', food: 'Supplies', drink: 'Supplies', ammo: 'Supplies', material: 'Materials', junk: 'Materials', rare: 'Materials', trunk: 'Other' };
  const ICON = (id) => id === 'gold' ? IM('r-inventory-coin-pile') : id.startsWith('cache_') ? IM('r-inventory-cache-meadowbrook') : IT(id);
  const B = (id, c, o) => Object.assign({ id, c: c || 1 }, o || {});
  const DATA = {
    early: { cap: 100, sprite: 'hero-druid', armor: 'Light, 6 of 6',
      eq: { helmet: B('apprentice_helmet'), necklace: B('hunter_necklace'), body: B('apprentice_body'), belt: B('apprentice_belt'), pants: B('apprentice_pants'), boots: B('apprentice_boots'),
        cape: B('traveler_cape'), weapon: B('apprentice_staff'), gloves: B('apprentice_gloves'), ammo: B('chalked_water_rune', 180) },
      bag: [B('apprentice_boots', 1, { r: 'rare', up: { slot: 'boots', trait: ['Ledge Footing I', '+1.5% damage while no party member is below 90% health.'], from: 'Meadowbrook Thicket, Depth 4' } }),
        B('cache_meadowbrook_thicket'), B('graypelt_cloak', 1, { need: 8, stat: 'Damage taken \u22123%' }), B('klappas_club', 1, { r: 'uncommon', plan: 'sell', why: 'Not Usable' }), B('leather_boots', 1, { plan: 'sell' }), B('bronze_helm', 1, { plan: 'sell' }),
        B('leather_helmet', 1, { plan: 'sell' }), B('cooked_trout', 46, { belt: 2 }), B('turnip_juice', 23, { belt: 3 }), B('chalked_water_rune', 120, { lock: 1 }),
        B('raw_wolf_meat', 63, { plan: 'sell' }), B('grayjaw_whisker', 4, { plan: 'sell' }), B('bones', 212, { plan: 'deposit' }), B('wolf_pelt', 41, { plan: 'deposit' }), B('gray_dewclaw', 37, { plan: 'deposit' }),
        B('briar_burr', 22, { plan: 'deposit' }), B('dire_hackle', 18, { plan: 'deposit' }), B('whelp_milk_tooth', 29), B('rune_blank', 40, { lock: 1 }), B('normal_log', 12), B('den_knot', 3, { lock: 1 }), B('alpha_fang', 1, { lock: 1 }), B('copper_ore', 8)],
      store: [B('bones', 3840), B('wolf_pelt', 380), B('gray_dewclaw', 412), B('briar_burr', 196), B('dire_hackle', 150), B('rune_blank', 600), B('normal_log', 420), B('copper_ore', 380), B('cooked_trout', 640), B('turnip_juice', 512), B('chalked_water_rune', 900)],
      loot: [['raw_wolf_meat', 42, 'sell'], ['bones', 61, 'deposit'], ['wolf_pelt', 9, 'deposit'], ['gray_dewclaw', 14, 'deposit'], ['briar_burr', 6, 'deposit'], ['whelp_milk_tooth', 11, 'keep'], ['grayjaw_whisker', 0, 'ignore']],
      effects: [] },
    advanced: { cap: 160, sprite: 'hero-druid', armor: 'Light, 6 of 6',
      eq: { helmet: B('warlock_helmet'), necklace: B('hunter_necklace'), body: B('warlock_body'), belt: B('warlock_belt'), pants: B('warlock_pants'), boots: B('warlock_boots', 1, { r: 'rare' }), earrings: B('wraithglass_drops'),
        cape: B('barrowking_mantle'), weapon: B('maple_staff'), gloves: B('warlock_gloves'), ring: B('ruby_signet', 1, { r: 'legendary' }), ammo: B('carved_water_rune', 640) },
      bag: [B('warlock_belt', 1, { r: 'rare', up: { slot: 'belt', trait: ['Long Rite II', '+2.5% healing while the party is below 80% health.'], from: 'The Muster Barrows, Depth 14' } }),
        B('maple_staff', 1, { r: 'rare', up: { slot: 'weapon', trait: ['Still Water I', '+2% mana back from drinks.'], from: 'The Muster Barrows, Depth 14' } }),
        B('spellstone_ring', 1, { r: 'unique', lock: 1, need: 68, stat: 'Magic +14' }), B('rat_kings_crown', 1, { r: 'legendary', lock: 1 }), B('warlock_gloves', 1, { r: 'rare', lock: 1, trait2: 'Ward Reach I' }),
        B('maple_wand', 1, { plan: 'sell' }), B('maple_spellbook', 1, { plan: 'sell' }), B('mithril_warhammer', 1, { plan: 'sell' }), B('snakeskin_gloves', 1, { plan: 'sell' }), B('mithril_platebody', 1, { plan: 'sell' }), B('mithril_boots', 1, { plan: 'sell' }),
        B('snakeskin_boots', 1, { plan: 'sell' }), B('mithril_helm', 1, { plan: 'sell' }), B('warlock_pants', 1, { plan: 'sell' }), B('cooked_swordfish', 38, { belt: 4 }), B('goldenroot_tea', 112, { belt: 5 }),
        B('carved_water_rune', 2400, { lock: 1 }), B('carved_earth_rune', 900, { lock: 1 }), B('carved_poison_rune', 640, { lock: 1 }), B('coffin_nail', 486, { plan: 'deposit' }), B('grave_dust', 731, { plan: 'deposit' }),
        B('urn_shard', 402, { plan: 'deposit' }), B('sergeant_spur', 77, { plan: 'deposit' }), B('bone_chips', 3108, { plan: 'deposit' }), B('big_bones', 2954, { plan: 'deposit' }), B('bones', 9999, { plan: 'deposit' }),
        B('alpha_fang', 6, { lock: 1 }), B('den_knot', 41, { plan: 'deposit' }), B('raw_wolf_meat', 880, { plan: 'sell' }), B('grayjaw_whisker', 64, { plan: 'sell' }), B('wolf_pelt', 420, { plan: 'deposit' }),
        B('gray_dewclaw', 517, { plan: 'deposit' }), B('briar_burr', 390, { plan: 'deposit' }), B('dire_hackle', 288, { plan: 'deposit' }), B('copper_ore', 140), B('normal_log', 96), B('rune_blank', 1200, { lock: 1 }), B('whelp_milk_tooth', 211, { plan: 'deposit' })],
      store: [B('bones', 48200), B('coffin_nail', 2210), B('grave_dust', 3020), B('urn_shard', 1804), B('wolf_pelt', 2380), B('cooked_swordfish', 9406), B('goldenroot_tea', 1260), B('carved_water_rune', 12000)],
      loot: [['coffin_nail', 96, 'deposit'], ['grave_dust', 141, 'deposit'], ['urn_shard', 88, 'deposit'], ['bone_chips', 610, 'deposit'], ['big_bones', 402, 'deposit'], ['mithril_helm', 1, 'sell'], ['bones', 0, 'ignore']],
      effects: [['Drop Rate +5%', 'The Great Hearth\u2019s flame', '1 h 42 m'], ['Mana Leech', '1% of damage dealt comes back as mana', '14 h']] },
  };
  const TRUNK = [{ id: 'leather_boots', n: 1, name: 'Fine Leather Boots', why: 'Upgrade: Tamsin', short: 'Fine Leather Boots' }, { id: 'gray_dewclaw', n: 6, name: '6 Gray Dewclaw', why: 'Trait Carry Over \u00b7 96 gp', short: '6 Gray Dewclaw' },
    { id: 'gold', n: 2000, name: '2,000 gp', why: 'Gold', short: '2,000 gp' }];
  const PLAN = { keep: 'Keep', deposit: 'Store', sell: 'Sell', ignore: 'Ignore' };
  const nm = (it) => C[it.id][0], kind = (it) => C[it.id][1], price = (it) => C[it.id][2] * it.c;
  const cur = (c) => c.s.data.bag;
  /* Storage is one shared pile, shown in its own window beside the bag (owner, Dec 21) */
  const STORE = {}; const storeOf = (stage) => STORE[stage] || (STORE[stage] = JSON.parse(JSON.stringify(DATA[stage].store)));
  const plan = (c) => { const bag = c.s.data.bag, dep = bag.filter((i) => i.plan === 'deposit' && !i.lock), sell = bag.filter((i) => i.plan === 'sell' && !i.lock); return { dep, sell, gp: sell.reduce((a, i) => a + price(i), 0) }; };
  const upOf = (c) => c.s.data.bag.find((i) => i.up);
  const pocket = (it, i, sel) => '<div class="pk m-socket' + (it.r ? ' r-' + it.r : '') + (sel ? ' is-sel' : '') + '" data-act="pick" data-i="' + i + '" title="' + nm(it) + '"><img src="' + ICON(it.id) + '">'
    + (it.c > 1 ? '<span class="n">' + P.fmt(it.c) + '</span>' : '')
    + (it.up ? '<img class="mk up" src="' + IM('up-mark') + '">' : it.lock ? '<img class="mk" src="' + IM('r-inventory-mark-lock') + '">' : it.plan ? '<img class="mk" src="' + IM('r-inventory-mark-' + it.plan) + '">' : '')
    + (it.need ? '<span class="need">' + it.need + '</span>' : '') + '</div>';

  P.screen({
    id: 'inventory', title: 'Inventory', key: 'B', size: 'm',
    before: (c) => 'R-inventory-' + (c.s.sit === 'trunk' ? 'cache' : c.s.tab === 'hunt' ? 'hunt' : c.stage === 'early' ? 'early' : 'advanced'),
    situations: [['bag', 'Loot'], ['trunk', 'Trunk']],
    sub: (c) => P.NAME[c.view],
    tabs: (c) => (P.G.scene === 'hunt' ? [['bag', 'Items'], ['hunt', 'Loot Rules']] : null),
    init(stage, sit) { const s = { data: JSON.parse(JSON.stringify(DATA[stage])), sel: 0, kind: 'All', q: '', tab: 'bag' }; s.data.store = storeOf(stage); if (sit === 'trunk') { if (stage !== 'early') s.data.bag.unshift(B('cache_meadowbrook_thicket')); s.trunk = { pick: -1 }; } return s; },
    help: '<div class="kv"><b>Coin Mark</b><span>Sold on Dispatch Loot</span><b>Chest Mark</b><span>Stored on Dispatch Loot</span><b>Lock</b><span>Excluded from Sell and Dispatch Loot</span><b>Always Kept</b><span>Rare items, food, drinks, runes</span><b>Storage</b><span>Shared by all heroes. Town only.</span></div>',
    css: `
.top{display:flex;align-items:center;gap:calc(6*var(--ap));min-height:calc(24*var(--ap));margin-bottom:calc(3*var(--ap))}
.top .t-headline{flex:1}
.cols{display:grid;grid-template-columns:304px minmax(0,1fr);gap:12px;align-items:start}.cols>div{min-width:0}
.compact .stand{height:488px}.compact .stand .col{gap:1px;top:2px}.compact .stand .am{bottom:2px}.compact.pad{padding-top:4px;padding-bottom:6px}.compact .top{margin-bottom:2px}.compact .wears{margin-top:4px}
.stand{position:relative;height:504px;background:url(../img/inv-wall.png) 0 0/calc(16*var(--ap)) calc(16*var(--ap));box-shadow:inset 0 0 0 999px rgba(11,10,12,.55)}
.stand .col{position:absolute;top:4px;display:flex;flex-direction:column;gap:3px;z-index:2}.stand .col.l{left:4px}.stand .col.r{right:4px}
.stand .fig{position:absolute;left:50%;top:118px;width:256px;height:256px;margin-left:-128px;background:0 0/100% 100% no-repeat;image-rendering:pixelated;z-index:1;pointer-events:none}
.stand .dais{position:absolute;left:50%;top:322px;width:144px;height:42px;margin-left:-72px;image-rendering:pixelated;background:url(../img/inv-dais.png) 0 0/100% 100%}
.stand .plate{position:absolute;left:84px;right:84px;top:14px;text-align:center}
.stand .plate b{display:block;font:700 var(--t-headline)/1.1 var(--head);color:var(--bone1);letter-spacing:.04em}
.stand .am{position:absolute;left:50%;bottom:8px;margin-left:-40px;z-index:2}
.m-socket{cursor:pointer}.m-socket.ghost>img{opacity:.3}
.wears{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:2px 10px;margin-top:8px}
.wears span{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4)}.wears b{font:700 var(--t-meta)/1.3 var(--sans);color:var(--bone1)}
.fx{margin-top:6px;display:flex;flex-direction:column;gap:2px}.fx p{display:flex;gap:8px;font:500 var(--t-meta)/1.3 var(--sans);color:var(--bone0)}.fx p span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fx b{color:var(--bone1)}
.bar{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.bar .m-input{flex:1;min-width:0;padding-top:2px;padding-bottom:2px}.bar input{flex:1;min-width:0;background:none;border:0;outline:0;font:500 var(--t-row)/1.2 var(--sans);color:var(--bone1)}
.chip{font:700 var(--t-label)/1 var(--lab);color:var(--stone4);padding:4px 6px 6px;cursor:pointer;white-space:nowrap}.chip.on{color:var(--bone1);box-shadow:inset 0 -4px 0 var(--br2)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,80px);gap:2px;justify-content:space-between;align-content:start;height:330px;overflow-y:auto;padding:2px;background:var(--void);scrollbar-width:thin;scrollbar-color:var(--iron2) var(--void)}
.compact .grid{height:248px}
.pk .mk{position:absolute;left:-2px;bottom:-2px;width:16px;height:16px}.pk .mk.up{left:auto;right:0;top:0;bottom:auto;width:18px;height:18px}
.pk .need{position:absolute;left:0;top:-2px;font:700 var(--t-label)/1 var(--sans);color:var(--torch0);text-shadow:2px 0 0 var(--void),-2px 0 0 var(--void),0 2px 0 var(--void),0 -2px 0 var(--void)}
.pk.empty{cursor:default}
.det{margin-top:8px;padding:8px 10px;display:grid;grid-template-columns:80px 1fr;gap:4px 12px;min-height:176px;align-content:start}
.det h3{font:700 var(--t-headline)/1.15 var(--sans);color:var(--bone1)}.det h3 small{font:500 var(--t-meta)/1 var(--sans);color:var(--stone4);margin-left:8px}
.det .rows{display:grid;grid-template-columns:auto 1fr;gap:2px 20px;max-width:420px}.det .rows span{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.det .rows b{font:700 var(--t-row)/1.3 var(--sans);color:var(--bone1);text-align:right;font-variant-numeric:tabular-nums}.det .rows b.ok{color:var(--leaf5)}.det .rows b.no{color:var(--torch0)}.det .trait{margin:2px 0 6px;padding:4px 8px;box-shadow:inset 4px 0 0 var(--br3);display:flex;flex-direction:column}.det .trait b{font:700 var(--t-row)/1.3 var(--sans);color:var(--br3)}.det .trait span{font:500 var(--t-meta)/1.3 var(--sans);color:var(--bone0)}.k{font:700 var(--t-label)/1.2 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--stone4)}.cf h3 i{font-style:normal;color:var(--bone1);margin-left:6px}.empty{font:700 var(--t-label)/1.2 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--stone4);padding:28px 8px;text-align:center}
.det p{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.det p.m{font-size:var(--t-meta);color:var(--stone4)}.det p b{color:var(--bone1)}
.det .acts{grid-column:1/-1;display:flex;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap}.det .acts .sp{flex:1}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
.m-btn.sell{min-width:150px}
.foot{display:flex;align-items:center;gap:10px;margin-top:8px}.foot .sp{flex:1}
.cf{margin-top:8px;padding:10px 12px}.cf h3{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin-bottom:4px}
.cf .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 16px}.cf .ln{white-space:nowrap;overflow:hidden;display:flex;gap:8px;align-items:center;font:500 var(--t-meta)/1.25 var(--sans);color:var(--bone0)}.cf .ln img{width:16px;height:16px}.cf .ln b{margin-left:auto;color:var(--bone1)}
.cf .go{display:flex;align-items:center;gap:10px;margin-top:8px}.cf .go .t-meta{flex:1}
.trunk{margin:0!important;padding:8px 18px 12px}.trunk h3{font:700 var(--t-title)/1.15 var(--head);color:var(--ink);letter-spacing:.03em}.trunk .t-row,.trunk .t-meta{color:var(--ink2)}
.trunk .three{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:12px 0}
.find{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 6px;text-align:center;cursor:pointer;box-shadow:inset 0 0 0 2px var(--br1)}
.find.on{box-shadow:inset 0 0 0 4px var(--ink);background:rgba(255,255,255,.28)}
.find .big{width:96px;height:96px}.find .big img{width:64px;height:64px}
.find b{font:700 var(--t-row)/1.2 var(--sans);color:var(--ink)}.find span{font:500 var(--t-meta)/1.25 var(--sans);color:var(--ink2)}
.trunk .go{display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:flex-end}.trunk .go .t-row{flex:1 0 100%}
.loot{display:flex;flex-direction:column}.loot .lr{display:grid;grid-template-columns:36px 1fr auto;gap:10px;align-items:center;padding:4px 6px}.loot .lr+.lr{box-shadow:inset 0 2px 0 var(--void)}
.loot img{width:32px;height:32px}.loot b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.loot .t-meta{display:block}
.chg{margin-top:8px;padding:8px 10px;box-shadow:inset 4px 0 0 var(--torch0);background:var(--raised);font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}
`,
    render(c) {
      const s = c.s, D = s.data, name = P.NAME[c.view], me = c.view === 'maela', hero = c.d.hero[c.view], town = P.G.scene === 'town';
      const L = ['helmet', 'necklace', 'body', 'belt', 'pants', 'boots'], R = ['earrings', 'cape', 'weapon', 'shield', 'gloves', 'ring'];
      const slot = (k) => { const it = D.eq[k]; return it ? '<div class="m-socket' + (it.r ? ' r-' + it.r : '') + (s.worn === k ? ' is-sel' : '') + '" data-act="worn" data-k="' + k + '" title="' + nm(it) + '"><img src="' + IT(it.id) + '">' + (it.c > 1 ? '<span class="n">' + P.fmt(it.c) + '</span>' : '') + '</div>' : '<div class="m-socket ghost" title="' + k[0].toUpperCase() + k.slice(1) + ': Empty"><img src="' + IM('ghost-' + k) + '"></div>'; };
      const stand = '<div><div class="stand"><div class="dais"></div><div class="fig" style="background-image:url(' + IM(D.sprite) + ')"></div><div class="plate"><b>' + name + '</b><span class="t-meta">Level ' + hero.lv + ' ' + P.ROLE[c.view] + '</span></div>'
        + '<div class="col l">' + L.map(slot).join('') + '</div><div class="col r">' + R.map(slot).join('') + '</div><div class="am">' + slot('ammo') + '</div></div>'
        + '<div class="wears"><span>Max Health</span><b>' + P.fmt(hero.hp[1]) + '</b><span>Armor</span><b>' + D.armor + '</b><span>Max Mana</span><b>' + P.fmt(hero.mp[1]) + '</b><span></span><span class="m-link" data-act="hero" style="cursor:pointer">Character</span></div>'
        + (D.effects.length ? '<div class="fx">' + D.effects.map((e) => '<p title="' + e[1] + '"><span><b>' + e[0] + '</b></span><span style="flex:none">' + e[2] + '</span></p>').join('') + '</div>' : '') + '</div>';
      if (!me) return '<div class="pad"><div class="top"><span class="t-headline">Prototype: only Maela\u2019s inventory is modeled.</span></div></div>';
      const pl = plan(c), up = upOf(c);
      let right;
      if (s.trunk) {
        const t = s.trunk, pk = TRUNK[t.pick], rest = TRUNK.filter((x, i) => i !== t.pick).map((x) => x.short);
        right = '<div class="trunk m-parchment"><i class="m-clip tl"></i><i class="m-clip tr"></i><h3>Lost Traveler\u2019s Trunk</h3><p class="t-meta">Somebody dropped it running from the wolves.</p>'
          + '<div class="three">' + TRUNK.map((x, i) => '<div class="find ' + (i === t.pick ? 'on' : '') + '" data-act="find" data-i="' + i + '"><span class="big m-socket"><img src="' + ICON(x.id) + '"></span><b>' + x.name + '</b><span>' + x.why + '</span></div>').join('') + '</div>'
          + '<div class="go"><span class="t-row">' + '<b>Choose 1 of 3.</b> Unchosen items are destroyed.' + '</span><button class="m-btn" data-act="trunkLater">Decide Later</button><button class="m-btn primary" data-act="trunkKeep" ' + (pk ? '' : 'disabled') + '>' + (pk ? 'Keep ' + pk.short : 'Keep') + '</button></div></div>';
      } else if (s.tab === 'hunt') {
        right = '<div class="loot m-list-well">' + D.loot.map((r, i) => '<div class="lr"><img src="' + IT(r[0]) + '"><div><b>' + C[r[0]][0] + '</b><span class="t-meta">' + (r[1] ? 'Looted \u00d7' + r[1] : 'Not Looted') + '</span></div>'
          + '<span class="r-seg">' + ['keep', 'deposit', 'sell', 'ignore'].map((p) => '<span data-act="rule" data-i="' + i + '" data-p="' + p + '" class="' + (r[2] === p ? 'on' : '') + '">' + PLAN[p] + '</span>').join('') + '</span></div>').join('') + '</div>'
          + '<p class="t-meta" style="margin-top:8px;color:var(--stone4)">Store and Sell apply on Dispatch Loot in town.</p>';
      } else {
        const list = cur(c), shown = list.map((it, i) => [it, i]).filter(([it]) => (s.kind === 'All' || GROUP[kind(it)] === s.kind) && (!s.q || nm(it).toLowerCase().includes(s.q.toLowerCase())));
        const it = list[s.sel], st = s.tab === 'storage';
        let det = '';
        if (s.confirm) {
          const row = (i, v) => '<span class="ln"><img src="' + IT(i.id) + '">' + (i.c > 1 ? P.fmt(i.c) + ' ' : '') + nm(i) + (v ? '<b>' + P.fmt(price(i)) + ' gp</b>' : '') + '</span>';
          const cut = (a, v) => a.slice(0, 6).map((i) => row(i, v)).join('') + (a.length > 6 ? '<span class="ln">+' + (a.length - 6) + ' more</span>' : '');
          det = '<div class="cf m-iron-well"><div class="two"><div><h3>Store <i>' + pl.dep.length + '</i></h3>' + cut(pl.dep) + '</div><div><h3>Sell <i>' + pl.sell.length + '</i></h3>' + (cut(pl.sell, 1) || '<span class="ln">None</span>') + '</div></div>'
            + '<div class="go"><span class="t-meta">Excluded: Rare, Locked, Supplies</span><button class="m-btn" data-act="cancel">Cancel</button><button class="m-btn primary" data-act="dispatchGo">Confirm' + (pl.sell.length ? ' \u00b7 +' + P.fmt(pl.gp) + ' gp' : '') + '</button></div></div>';
        } else if (it) {
          const k = kind(it); let main = ''; const rw = [];
          const KIND = { gear: 'Equipment', food: 'Food', drink: 'Drink', ammo: 'Rune', material: 'Material', junk: 'Material', rare: 'Material', trunk: 'Container' };
          let extra = '';
          if (it.up) { rw.push(['Compared to Equipped', 'Equal + Trait', 'ok'], ['Source', it.up.from]); extra = '<div class="trait"><b>' + it.up.trait[0] + '</b><span>' + it.up.trait[1] + '</span></div>'; main = '<button class="m-btn primary" data-act="equip">Equip</button>'; }
          else if (k === 'trunk') { rw.push(['Contents', 'Choose 1 of 3']); main = '<button class="m-btn primary" data-act="trunkOpen">Open</button>'; }
          else if (k === 'gear') { if (it.stat) rw.push(['Effect', it.stat]); if (it.trait2) rw.push(['Trait', it.trait2]); if (it.need) rw.push(['Required Level', it.need + ' (Level ' + hero.lv + ')', 'no']); else if (!it.trait2) rw.push(['Compared to Equipped', it.why || 'Lower', it.why ? 'no' : '']); }
          else if (k === 'food') rw.push(['Use', 'Restores Health'], ['Hunt Bar', 'Key ' + it.belt]);
          else if (k === 'drink') rw.push(['Use', 'Restores Mana'], ['Hunt Bar', 'Key ' + it.belt]);
          else if (k === 'ammo') rw.push(['Use', 'Spell Reagent']);
          else if (k === 'rare') rw.push(['Used In', 'Unknown']);
          else { rw.push(['Used In', USE[it.id] || 'Crafting']); if (it.plan !== 'sell') main = '<button class="m-btn primary" data-act="deposit">Store' + (it.c > 1 ? ' All' : '') + '</button>'; }
          if (it.c > 1) rw.unshift(['Quantity', P.fmt(it.c)]);
          rw.push(['Shop Value', price(it) ? P.fmt(price(it)) + ' gp' : 'None']);
          const lines = extra + '<div class="rows">' + rw.map((r) => '<span>' + r[0] + '</span><b class="' + (r[2] || '') + '">' + r[1] + '</b>').join('') + '</div>';
          const canPlan = !st && !it.up && k !== 'trunk' && !['food', 'drink', 'ammo'].includes(k);
          const sellTxt = it.lock ? 'Locked' : !price(it) ? 'No Value' : s.sure === s.sel ? 'Confirm Sale \u00b7 ' + P.fmt(price(it)) + ' gp' : 'Sell \u00b7 ' + P.fmt(price(it)) + ' gp';
          det = '<div class="det m-iron-well"><span class="m-socket' + (it.r ? ' r-' + it.r : '') + '"><img src="' + ICON(it.id) + '"></span><div><h3>' + nm(it) + '<small>' + (it.r ? it.r[0].toUpperCase() + it.r.slice(1) + ' ' : '') + KIND[k] + '</small></h3>' + lines + '</div>'
            + '<div class="acts">' + main + (canPlan ? '<span class="k">On Dispatch</span><span class="r-seg">' + ['keep', 'deposit', 'sell'].map((p) => '<span data-act="plan" data-p="' + p + '" class="' + ((it.plan || 'keep') === p ? 'on' : '') + '">' + PLAN[p] + '</span>').join('') + '</span>' : '')
            + '<span class="sp"></span>' + (st ? '' : '<button class="m-btn sm" data-act="lock">' + (it.lock ? 'Unlock' : 'Lock') + '</button><button class="m-btn sm sell" data-act="sell" ' + (it.lock || !price(it) ? 'disabled' : '') + '>' + sellTxt + '</button>') + '</div></div>';
        } else det = '<div class="det m-iron-well"><span></span><p class="m">No Item Selected</p></div>';
        const cells = shown.map(([x, i]) => pocket(x, i, i === s.sel && !s.confirm)).join('') + (s.q || s.kind !== 'All' ? '' : Array(Math.max(0, 18 - shown.length)).fill('<div class="pk m-socket empty"></div>').join(''));
        right = '<div class="bar"><label class="m-input"><input data-in="q" placeholder="Search" value="' + s.q + '"></label>' + ['All', 'Gear', 'Supplies', 'Materials'].map((g) => '<span class="chip ' + (s.kind === g ? 'on' : '') + '" data-act="kind" data-g="' + g + '">' + g + '</span>').join('') + '</div>'
          + '<div class="grid scroll"' + (s.confirm ? ' style="display:none"' : '') + '>' + (cells || '<p class="t-meta" style="grid-column:1/-1;padding:12px;color:var(--stone4)">No Results</p>') + '</div>' + det
          + '<div class="foot"><span class="t-meta" style="color:var(--stone4)">' + 'Slots <b style="color:var(--bone1)">' + list.length + ' / ' + D.cap + '</b>' + '</span><span class="sp"></span>'
          + '<button class="m-btn sm" data-act="storage" ' + (town ? '' : 'disabled title="Town only"') + '>' + (P.G.wins.some((w) => w.id === 'storage') ? 'Close Storage' : 'Open Storage') + '</button>'
          + (pl.dep.length + pl.sell.length && !s.confirm ? '<button class="m-btn primary sm" data-act="dispatch" ' + (town ? '' : 'disabled title="Town only"') + '>Dispatch Loot</button>' : '') + '</div>';
      }
      return '<div class="pad' + (c.compact ? ' compact' : '') + '"><div class="cols">' + stand + '<div>' + right + '</div></div></div>';
    },
    after(c) { if (c.s.focusQ) { const i = c.root.querySelector('input[data-in=q]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } c.s.focusQ = 0; } },
    on: {
      pick(c, el) { c.s.sel = +el.dataset.i; c.s.sure = -1; c.s.confirm = 0; c.s.worn = ''; c.redraw(); },
      worn(c, el) { const it = c.s.data.eq[el.dataset.k]; c.toast(nm(it)); },
      kind(c, el) { c.s.kind = el.dataset.g; c.redraw(); },
      q(c, el) { c.s.q = el.value; c.s.focusQ = 1; c.redraw(); },
      hero(c) { c.open('hero'); },
      plan(c, el) { const it = cur(c)[c.s.sel]; it.plan = el.dataset.p === 'keep' ? '' : el.dataset.p; c.redraw(); },
      lock(c) { const it = cur(c)[c.s.sel]; it.lock = !it.lock; c.redraw(); },
      sell(c) { const s = c.s, bag = s.data.bag, it = bag[s.sel]; if (s.sure !== s.sel) { s.sure = s.sel; c.redraw(); return; } c.d.gold += price(it); bag.splice(s.sel, 1); s.sure = -1; s.sel = Math.min(s.sel, bag.length - 1); c.toast('Sold: ' + nm(it) + ' \u00b7 +' + P.fmt(price(it)) + ' gp'); P.all(); },
      deposit(c) { const s = c.s, bag = s.data.bag, it = bag[s.sel]; const t = s.data.store.find((x) => x.id === it.id); if (t) t.c += it.c; else s.data.store.push(B(it.id, it.c)); bag.splice(s.sel, 1); s.sel = Math.min(s.sel, bag.length - 1); c.toast('Stored: ' + P.fmt(it.c) + ' ' + nm(it)); P.all(); },
      storage(c) { c.open('storage'); P.all(); },
      take(c) { const s = c.s, it = s.data.store[s.sel]; s.data.store.splice(s.sel, 1); const t = s.data.bag.find((x) => x.id === it.id); if (t) t.c += it.c; else s.data.bag.push(it); s.sel = 0; c.toast(P.fmt(it.c) + ' ' + nm(it) + ' moved to ' + P.NAME[c.view] + '\u2019s bag.'); c.redraw(); },
      equip(c) { const s = c.s, bag = s.data.bag, it = bag[s.sel], old = s.data.eq[it.up.slot]; s.data.eq[it.up.slot] = B(it.id, 1, { r: it.r }); bag.splice(s.sel, 1, B(old.id, 1, { plan: 'sell' })); c.toast('Equipped: ' + nm(it)); c.redraw(); },
      equipUp(c) { c.s.tab = 'bag'; c.s.kind = 'All'; c.s.q = ''; c.s.sel = c.s.data.bag.indexOf(upOf(c)); this.equip(c); },
      dispatch(c) { c.s.confirm = 1; c.redraw(); },
      cancel(c) { c.s.confirm = 0; c.redraw(); },
      dispatchGo(c) { const s = c.s, pl = plan(c); pl.dep.forEach((it) => { const t = s.data.store.find((x) => x.id === it.id); if (t) t.c += it.c; else s.data.store.push(B(it.id, it.c)); }); c.d.gold += pl.gp; s.data.bag = s.data.bag.filter((i) => !pl.dep.includes(i) && !pl.sell.includes(i)); s.confirm = 0; s.sel = 0; c.toast('Stored ' + pl.dep.length + (pl.sell.length ? ' \u00b7 Sold ' + pl.sell.length + ' \u00b7 +' + P.fmt(pl.gp) + ' gp' : '')); P.all(); },
      trunkOpen(c) { c.s.trunk = { pick: -1 }; c.redraw(); },
      trunkLater(c) { c.s.trunk = null; c.redraw(); },
      find(c, el) { c.s.trunk.pick = +el.dataset.i; c.redraw(); },
      trunkKeep(c) { const s = c.s, pk = TRUNK[s.trunk.pick], bag = s.data.bag; const ti = bag.findIndex((i) => i.id.startsWith('cache_')); if (ti >= 0) bag.splice(ti, 1);
        if (pk.id === 'gold') c.d.gold += pk.n; else { const t = bag.find((x) => x.id === pk.id && pk.n > 1); if (t) t.c += pk.n; else bag.unshift(B(pk.id, pk.n)); }
        s.trunk = null; s.sel = 0; c.toast('Kept: ' + pk.short); P.all(); },
      rule(c, el) { const r = c.s.data.loot[+el.dataset.i], p = el.dataset.p, n = C[r[0]][0]; if (r[2] === p) return; r[2] = p;
        c.redraw(); },
    },
  });

  /* STORAGE: its own small window that opens beside the bag, so both are in view and a stack moves across with one press. */
  P.screen({
    id: 'storage', title: 'Storage', size: 's', before: () => 'R-inventory-storage',
    sub: (c) => P.fmt(storeOf(c.stage).length) + ' Stacks \u00b7 Shared',
    init() { return { sel: -1, q: '' }; },
    help: '<div class="kv"><b>Capacity</b><span>Unlimited</span><b>Access</b><span>All heroes. Town only.</span></div>',
    css: `
.bar{display:flex;gap:8px;align-items:center;margin-bottom:6px}.bar .m-input{flex:1}.bar input{width:100%;background:none;border:0;outline:0;color:var(--bone1);font:500 var(--t-row)/1.2 var(--sans)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,80px);gap:4px;padding:6px;max-height:360px;overflow:auto;justify-content:start}
.pk{width:80px;height:80px;position:relative;cursor:pointer}.pk img{width:64px;height:64px}.pk .n{position:absolute;right:4px;bottom:2px;font:700 15px/1 var(--sans);color:var(--bone1);text-shadow:0 0 2px #000,0 0 2px #000}
.one{display:flex;align-items:center;gap:10px;margin-top:8px;min-height:44px}.one p{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.one b{color:var(--bone1)}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
`,
    render(c) {
      const s = c.s, st = storeOf(c.stage), town = P.G.scene !== 'hunt', it = st[s.sel];
      if (!town) return '<div class="pad"><p class="empty">Town Only</p></div>';
      const shown = st.map((x, i) => [x, i]).filter(([x]) => !s.q || nm(x).toLowerCase().includes(s.q.toLowerCase()));
      return '<div class="pad"><div class="bar"><label class="m-input"><input data-in="q" placeholder="Search" value="' + s.q + '"></label></div>'
        + '<div class="grid m-list-well scroll">' + shown.map(([x, i]) => '<div class="pk m-socket' + (i === s.sel ? ' is-sel' : '') + '" data-act="pick" data-i="' + i + '" title="' + nm(x) + '"><img src="' + ICON(x.id) + '"><span class="n">' + P.fmt(x.c) + '</span></div>').join('') + '</div>'
        + '<div class="one">' + (it ? '<p><b>' + nm(it) + '</b> \u00d7' + P.fmt(it.c) + '</p>' + (it.c > 1 ? '<button class="m-btn sm" data-act="take" data-n="' + Math.min(100, Math.ceil(it.c / 2)) + '">Take ' + P.fmt(Math.min(100, Math.ceil(it.c / 2))) + '</button>' : '') + '<button class="m-btn primary" data-act="take" data-n="' + it.c + '">Take' + (it.c > 1 ? ' All' : '') + '</button>' : '<p style="color:var(--stone4)">No Item Selected</p>') + '</div></div>';
    },
    after(c) { if (c.s.focusQ) { const i = c.root.querySelector('input[data-in=q]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } c.s.focusQ = 0; } },
    on: {
      pick(c, el) { c.s.sel = +el.dataset.i; c.redraw(); },
      q(c, el) { c.s.q = el.value; c.s.sel = -1; c.s.focusQ = 1; c.redraw(); },
      take(c, el) {
        const st = storeOf(c.stage), it = st[c.s.sel], n = Math.min(+el.dataset.n, it.c);
        if (!P.G.wins.some((w) => w.id === 'inventory')) P.open('inventory', {});
        const bag = P.G.wins.find((w) => w.id === 'inventory').s.data.bag, t = bag.find((x) => x.id === it.id && !x.r);
        if (t) t.c += n; else bag.push(B(it.id, n));
        it.c -= n; if (!it.c) { st.splice(c.s.sel, 1); c.s.sel = -1; }
        c.toast('Withdrawn: ' + P.fmt(n) + ' ' + nm(it)); P.all();
      },
    },
  });
})();
