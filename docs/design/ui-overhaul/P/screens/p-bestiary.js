/* BOOK: BESTIARY (refine). The two-page field guide is kept, as both reviews asked. It is a medium window now, so the world stays in
   view. Cut: the By family and Not slain filters, the "How often" word column that repeated the chance, and the Kill marks block,
   which was a gameplay proposal and not a presentation change (it needs the owner's ruling before it is drawn anywhere).
   An unslain creature shows its ink plate and where it lives, and nothing the company has not earned yet. */
(function () {
  const IT = P.IT, HEAD = P.HEAD, IM = (n) => '../img/' + n + '.png';
  const EARLY_IDX = [
    ['Mill Cellar', 'Levels 1 to 8', [['rat', 'Giant Rat', 2, '214'], ['slime', 'Slime', 2, '96'], ['hive_wasp', 'Hive Wasp', 4, '51']]],
    ['Meadowbrook Thicket', 'Levels 5 to 15', [['gray_whelp', 'Gray Wolf Pup', 5, '2,980'], ['gray_wolf', 'Gray Wolf', 8, '3,412'], ['briarcoat_wolf', 'Briarcoat Wolf', 10, '1,105'], ['dire_gray', 'Dire Gray', 13, '386'], ['grayjaw', 'Old Grayjaw', 15, null]]],
    ['The Sewer', 'Levels 5 to 19', [['drain_rat', 'Drain Rat', 10, null], ['sump_slime', 'Sump Slime', 10, null], ['kobold_tosher', 'Sewer Kobold', 13, null], ['culvert_bat', 'Culvert Bat', 15, null], ['cistern_spider', 'Cistern Spider', 20, null], ['rat_king', 'Rat King, boss', 25, null]]]];
  const ADV_IDX = [
    ['Hask\'s Ford', 'Levels 40 to 52', [['banded_pikeman', 'Banded Pikeman', 45, '9,880'], ['fordsunk', 'Fordsunk', 50, '4,210'], ['wight', 'Ledger Wight', 51, '1,904'], ['bannerman', 'Bannerman', 56, null]]],
    ['The Icehouse', 'Levels 45 to 54', [['ice_block', 'Ice Block', 45, '6,320'], ['ice_cutter', 'Ice Cutter', 47, '3,018'], ['sleet_sprite', 'Sleet Sprite', 49, '611'], ['frozen_pikeman', 'Frozen Pikeman', 51, '2,744'], ['coldwell', 'Coldwell', 57, null]]],
    ['The Muster Barrows', 'Levels 55 to 75', [['barrow_pikeman', 'Barrow Pikeman', 57, '41,602'], ['cairn_wight', 'Cairn Wight', 60, '18,240'], ['barrow_knight', 'Barrow Knight', 66, '12,975'], ['captain_hask', 'Captain Hask, boss', 75, '38']]],
    ['The Pyre Field', 'Levels 70 to 90', [['charred_pikeman', 'Charred Pikeman', 70, '220'], ['lurcher', 'Ash Wolf', 72, null], ['stoker', 'Stoker', 74, null]]]];
  const E = {
    gray_wolf: { plate: 5, name: 'Gray Wolf', kind: 'Mammal, Level 8', art: 'gray_wolf', slain: '3,412', where: [['Meadowbrook Thicket', 'Level 5\u201315 \u00b7 Common']],
      hp: '19', hit: '21', speed: '2.0 s', type: 'Physical', weak: 'Bows, Crossbows: +20% Damage, +15% Accuracy', el: 'Fire \u221215%', xp: '38', gold: '2 to 6 gp',
      mark: [['Gray Wolf', 'trophy', 3412, [['Quarry', 2500], ['Stalker', 5000], ['Slayer', 10000], ['Nemesis', 20000]]], ['Mammals', 'class', 7883, [['Studied', 25], ['Marked', 100], ['Hunter', 500], ['Banesworn', 2000]]]],
      drops: [['raw_wolf_meat', 'Raw Wolf Meat', 'common', '37.5%', 'Shop Sale'], ['bones', 'Bones', 'common', '37.5%', 'Runecutting, Artificing'], ['gray_dewclaw', 'Gray Dewclaw', 'uncommon', '6%', 'Trait Carry Over'],
        ['bronze_helm', 'Bronze Helm', 'scarce', '0.68%', 'Helmet'], ['leather_helmet', 'Leather Hood', 'scarce', '0.68%', 'Helmet'], ['apprentice_helmet', 'Apprentice Hat', 'scarce', '0.68%', 'Helmet'],
        ['graypelt_cloak', 'Graypelt Cloak', 'rare', '0.07%', 'Cape'], ['leather_belt', 'Leather Belt', 'rare', '0.05%', 'Belt'], ['apprentice_belt', 'Apprentice Sash', 'rare', '0.05%', 'Belt']] },
    grayjaw: { plate: 8, name: 'Old Grayjaw', kind: 'Mammal, Level 15', art: 'grayjaw', ink: true, slain: null, where: [['Meadowbrook Thicket', 'Level 5\u201315 \u00b7 Rare']],
      hp: '38', hit: '21', speed: '2.0 s', type: 'Physical', weak: 'Bows, Crossbows: +20% Damage, +15% Accuracy', el: 'Fire \u221215%', xp: '112', gold: '4 to 13 gp',
      mark: [['Mammals', 'class', 7883, [['Studied', 25], ['Marked', 100], ['Hunter', 500], ['Banesworn', 2000]]]],
      drops: [['wolf_pelt', 'Wolf Pelt', 'common', 'Always', 'House Works'], ['bones', 'Bones', 'common', 'Always', 'Runecutting, Artificing'], ['grayjaw_whisker', 'Grayjaw Whisker', 'uncommon', '11.2%', 'Shop Sale'],
        ['alpha_fang', 'Alpha Fang', 'rare', '0.23%', 'Shop Sale'], ['grayjaws_ruff', 'Grayjaw\'s Ruff', 'rare', '0.23%', 'Cape']] },
    cairn_wight: { plate: 46, name: 'Cairn Wight', kind: 'Undead, Level 60', art: 'cairn_wight', slain: '18,240', where: [['The Muster Barrows', 'Level 55\u201375 \u00b7 Uncommon']],
      hp: '207', hit: '136', speed: '2.0 s', type: 'Physical', weak: 'Bows, Crossbows: +20% Damage, +15% Accuracy', el: 'Fire \u221215%<br>Ice +25%<br>Poison +50%', xp: '1,189', gold: '16 to 49 gp',
      mark: [['Cairn Wight', 'trophy', 18240, [['Quarry', 2500], ['Stalker', 5000], ['Slayer', 10000], ['Nemesis', 20000]]], ['Undead', 'class', 162400, [['Studied', 25], ['Marked', 100], ['Hunter', 500], ['Banesworn', 2000]]]],
      drops: [['grave_dust', 'Grave Dust', 'common', '30%', 'Runecutting, Artificing'], ['urn_shard', 'Urn Shard', 'uncommon', '8%', 'Artificing, Trait Carry Over'], ['mithril_platelegs', 'Mithril Platelegs', 'scarce', '4.8%', 'Pants'],
        ['snakeskin_pants', 'Snakeskin Chaps', 'scarce', '4.8%', 'Pants'], ['warlock_pants', 'Warlock Robe Bottom', 'scarce', '4.8%', 'Pants'], ['maple_staff', 'Maple Staff', 'scarce', '4.8%', 'Weapon'],
        ['maple_wand', 'Maple Wand', 'rare', '0.33%', 'Weapon'], ['maple_spellbook', 'Maplebound Spellbook', 'rare', '0.33%', 'Offhand']] } };
  const PLATES = ['cairn_wight', 'gray_wolf', 'grayjaw'], SPR = ['barrow_knight', 'barrow_pikeman', 'briarcoat_wolf', 'dire_gray', 'drain_rat', 'gray_whelp', 'rat_king'];
  const GDROPS = { 'Mill Cellar': [['bones', 'Bones', '40%', 'Runecutting, Artificing']], 'Meadowbrook Thicket': [['raw_wolf_meat', 'Raw Wolf Meat', '37.5%', 'Shop Sale'], ['bones', 'Bones', '37.5%', 'Runecutting, Artificing'], ['wolf_pelt', 'Wolf Pelt', '12%', 'House Works']], 'The Sewer': [['bones', 'Bones', '35%', 'Runecutting, Artificing']],
    'The Muster Barrows': [['grave_dust', 'Grave Dust', '30%', 'Runecutting, Artificing'], ['coffin_nail', 'Coffin Nail', '12%', 'Smithing'], ['urn_shard', 'Urn Shard', '8%', 'Artificing, Trait Carry Over']] };
  const FORM = ['Hit chance', 'Max Hit', 'Monster Hit Chance', 'Monster Max Hit', 'Level XP', 'Combat Skill Experience', 'Death Penalty', 'Party Experience'];
  const FW = ['Every kill pays each hero a slice of that hero\u2019s own next Level.', 'The slice is the XP to your next Level, spread over the hours that Level should take at 140 kills an hour.', 'Holding deeper pays 0.7% more a step.', 'In a party the slice is split between the heroes alive at the kill, then raised 15% for hunting together.', 'Every hero is paid for every kill, whoever lands the blow.', 'So a lower hero gets less XP a kill but needs less for the Level. Every hero takes about the same time per Level.'];
  const idx = (stage) => (stage === 'early' ? EARLY_IDX : ADV_IDX);
  const find = (stage, id) => { for (const g of idx(stage)) for (const m of g[2]) if (m[0] === id) return { g, m }; return null; };
  /* the entry for a creature: authored where the old screens had one, otherwise built from its row so every name in the list opens */
  const entry = (stage, id) => { const f = find(stage, id), g = f.g, m = f.m, lv = m[2]; if (E[id]) return Object.assign({}, E[id], { slain: m[3], ground: g[0] });
    return { name: m[1].replace(', boss', ''), kind: 'Level ' + lv + (m[1].includes('boss') ? ', boss' : ''), art: id, slain: m[3], ground: g[0], where: [[g[0], g[1]]], hp: String(Math.round(lv * 3.4 + 4)), hit: String(Math.round(lv * 2.2 + 3)), speed: '2.0 s', type: 'Physical', weak: '', el: '', xp: P.fmt(Math.round(lv * lv * 0.33 + 6)), gold: Math.round(lv / 4) + ' to ' + Math.round(lv * 0.8) + ' gp',
      drops: (GDROPS[g[0]] || [['bones', 'Bones', '35%', 'Runecutting, Artificing']]).map((d) => [d[0], d[1], '', d[2], d[3]]) }; };
  P.screen({
    id: 'bestiary', title: 'Book', key: '/', size: 'm',
    situations: [['slain', 'Discovered'], ['unslain', 'Undiscovered']],
    before: (c) => 'R-bestiary-' + (c.s.tab === 'formulas' ? 'formulas' : c.s.sit === 'unslain' ? 'unslain' : c.stage === 'early' ? 'early' : 'advanced'),
    tabs: () => [['bestiary', 'Bestiary'], ['formulas', 'Formulas']],
    init(stage, sit) { return { tab: 'bestiary', pick: sit === 'unslain' ? (stage === 'early' ? 'grayjaw' : 'coldwell') : (stage === 'early' ? 'gray_wolf' : 'cairn_wight'), f: 7 }; },
    help: '<div class="kv"><b>Entries</b><span>Unlocked on first kill.</span><b>Drop Chance</b><span>Per kill, whole party. Excludes Drop Rate bonuses.</span></div>',
    css: `
.say{display:flex;align-items:baseline;gap:12px;margin-bottom:8px}.say p{flex:1;font:500 var(--t-headline)/1.3 var(--sans);color:var(--bone1)}
.book{display:grid;grid-template-columns:286px 10px minmax(0,1fr);padding:10px 12px 12px;color:var(--ink)}.cp .book{grid-template-columns:240px 8px minmax(0,1fr)}
.gut{background:var(--br1);opacity:.45;margin:0 4px}
.idx{max-height:560px;overflow:auto;padding-right:6px}.cp .idx{max-height:470px}
.idx h3{font:700 var(--t-title)/1.2 var(--head);letter-spacing:.03em;color:var(--ink)}.idx .cnt{font:500 var(--t-meta)/1.3 var(--sans);color:var(--ink2);margin-bottom:6px}
.idx h4{display:flex;align-items:baseline;font:700 var(--t-label)/1.2 var(--sc);letter-spacing:.07em;color:var(--br1);margin:8px 0 2px;padding-bottom:2px;box-shadow:inset 0 -2px 0 var(--br1)}.idx h4 small{margin-left:auto;font:500 14px/1 var(--sans);letter-spacing:0;color:var(--ink2)}
.mr{display:grid;grid-template-columns:32px 1fr auto;gap:8px;align-items:center;padding:2px 4px;cursor:pointer}.mr:hover{background:rgba(60,40,20,.08)}.mr.on{background:rgba(60,40,20,.16);box-shadow:inset 4px 0 0 var(--ink)}
.mr img{width:32px;height:32px}.mr.no img{filter:brightness(0);opacity:.45}.mr b{font:700 var(--t-row)/1.2 var(--sans);color:var(--ink)}.mr b small{font:500 14px/1 var(--sans);color:var(--ink2);margin-left:4px}.mr span{font:500 14px/1 var(--sans);color:var(--ink2);white-space:nowrap}.mr.no b{color:var(--ink2);font-weight:500}
.fl{padding:5px 6px;font:500 var(--t-row)/1.2 var(--sans);color:var(--ink);cursor:pointer}.fl.on{background:rgba(60,40,20,.16);box-shadow:inset 4px 0 0 var(--ink);font-weight:700}
.en h3{font:700 var(--t-title)/1.15 var(--head);letter-spacing:.03em;color:var(--ink)}.en h3 small{font:500 var(--t-meta)/1 var(--sans);letter-spacing:0;color:var(--ink2);margin-left:8px}
.topr{display:grid;grid-template-columns:auto 1fr;gap:12px;margin-top:6px}.plate{width:260px;height:204px;display:grid;place-items:center;box-shadow:inset 0 0 0 2px var(--br1);background:rgba(255,250,235,.35)}
.en h5{font:700 var(--t-label)/1.2 var(--sc);letter-spacing:.07em;color:var(--br1);margin:8px 0 2px}.en h5:first-child{margin-top:0}.en p{font:500 var(--t-row)/1.3 var(--sans);color:var(--ink2)}.en p b{color:var(--ink)}
.en .num{font:700 30px/1.1 var(--head);color:var(--ink)}
.st{display:grid;grid-template-columns:1fr 1fr;gap:0 16px;margin-top:8px}.st div{display:grid;grid-template-columns:1fr auto;gap:0 10px;align-content:start}.st span{font:500 var(--t-row)/1.4 var(--sans);color:var(--ink2)}.st b{font:700 var(--t-row)/1.4 var(--sans);color:var(--ink);text-align:right}
.dr{display:grid;grid-template-columns:32px minmax(0,1fr) 58px minmax(0,1.2fr);gap:8px;align-items:center;padding:1px 0}.dr img{width:32px;height:32px}.dr b{font:700 var(--t-row)/1.2 var(--sans);color:var(--ink)}.dr .c{text-align:right;font:700 var(--t-row)/1 var(--sans);color:var(--ink);font-variant-numeric:lining-nums tabular-nums}.dr span{font:500 14px/1.2 var(--sans);color:var(--ink2)}
.dr.hd span{font:700 14px/1.4 var(--sans);color:var(--br1)}
.fx{margin-top:8px}.fxh{display:grid;grid-template-columns:70px 1fr 96px 80px 70px;gap:8px;align-items:center;padding:3px 0}.fxh span{font:500 var(--t-row)/1.2 var(--sans);color:var(--ink);text-align:right}.fxh span:first-child{text-align:left;font-weight:700}.fxh .tr{height:12px;box-shadow:inset 0 0 0 2px var(--br1)}.fxh .tr i{display:block;height:100%;background:var(--ink)}.fxh.hd span{font:700 14px/1.2 var(--sans);color:var(--br1)}
`,
    render(c) {
      const s = c.s, cp = c.compact ? ' cp' : '', I = idx(c.stage);
      if (s.tab === 'formulas') { const on = s.f === 7; const hero = (lv, need, w, hrs, kill) => '<div class="fxh"><span>Level ' + lv + '</span><span class="tr"><i style="width:' + w + '%"></i></span><span>' + need + ' XP</span><span>' + hrs + '</span><span><b>' + kill + '</b> a kill</span></div>';
        return '<div class="pad' + cp + '"><div class="say"><p>' + (on ? 'A Level 15 and a Level 19 take about the same time per Level.' : FORM[s.f] + ': not modeled in the prototype') + '</p></div><div class="book m-parchment"><div class="idx"><h3>Formulas</h3>' + FORM.map((n, i) => '<div class="fl ' + (i === s.f ? 'on' : '') + '" data-act="form" data-i="' + i + '">' + n + '</div>').join('') + '</div><div class="gut"></div><div class="en">'
          + (on ? '<h3>Level XP in a party</h3>' + FW.map((w) => '<p style="margin-top:4px">' + w + '</p>').join('') + '<h5 style="margin-top:12px">Example</h5><p>Mosslight Glade \u00b7 Party of 4</p><div class="fx"><div class="fxh hd"><span></span><span></span><span>Experience to Level</span><span>Target Time</span><span>Experience / Kill</span></div>' + hero(15, '82,792', 60, '1 h 51 m', 91) + hero(19, '138,900', 100, '2 h 25 m', 124) + '</div>'
            : '<h3>' + FORM[s.f] + '</h3><p style="margin-top:6px">Prototype: only Party Experience is modeled.</p>') + '</div></div></div>'; }
      const e = entry(c.stage, s.pick), known = e.slain != null, tot = I.reduce((a, g) => a + g[2].length, 0), sl = I.reduce((a, g) => a + g[2].filter((m) => m[3]).length, 0);
      const list = '<div class="idx scroll"><h3>Field Guide</h3><p class="cnt">' + (c.stage === 'early' ? '7 of 99' : '61 of 99') + ' creatures slain</p>' + I.map((g) => '<h4>' + g[0] + '<small>' + g[1].replace('Levels ', '') + '</small></h4>' + g[2].map((m) => '<div class="mr ' + (m[0] === s.pick ? 'on ' : '') + (m[3] ? '' : 'no') + '" data-act="pick" data-id="' + m[0] + '"><img src="' + HEAD(m[0]) + '"><b>' + m[1] + '<small>' + m[2] + '</small></b><span>' + (m[3] || 'Not slain') + '</span></div>').join('')).join('') + '</div>';
      const art = PLATES.includes(e.art) ? '<img src="' + IM('r-bestiary-plate-' + e.art + (known ? '' : '-ink')) + '" style="width:256px;height:200px">' : SPR.includes(e.art) ? '<img src="' + IM('r-bestiary-' + e.art + (known ? '' : '-ink')) + '" style="transform:scale(3);transform-origin:50% 50%">' : '<img src="' + HEAD(e.art) + '" style="width:128px;height:128px' + (known ? '' : ';filter:brightness(0);opacity:.45') + '">';
      const top = '<h3>' + e.name + '<small>' + e.kind + '</small></h3><div class="topr"><div class="plate">' + art + '</div><div><h5>Habitat</h5>' + e.where.map((w) => '<p><b>' + w[0] + '</b><br>' + w[1] + '</p>').join('') + '<h5>Kills</h5>' + (known ? '<span class="num">' + e.slain + '</span><p>slain</p>' : '<p>Kills: 0</p>') + '</div></div>';
      const body = known ? '<div class="st"><div><span>Health</span><b>' + e.hp + '</b><span>Max Hit</span><b>' + e.hit + '</b><span>Attack speed</span><b>' + e.speed + '</b><span>Damage</span><b>' + e.type + '</b></div><div><span>Experience / Kill</span><b>' + e.xp + '</b><span>Gold a kill</span><b>' + e.gold + '</b></div></div>'
        + (e.weak ? '<h5>Weaknesses</h5><p>' + e.weak + (e.el ? '<br>' + e.el.replace(/<br>/g, '. ') + '.' : '') + '</p>' : '')
        + '<h5>Loot</h5><div class="dr hd"><span></span><span></span><span style="text-align:right">Drop Chance</span><span>Use</span></div>' + e.drops.map((d) => '<div class="dr"><img src="' + IT(d[0]) + '" onerror="this.style.visibility=\'hidden\'"><b>' + d[1] + '</b><span class="c">' + d[3] + '</span><span>' + d[4] + '</span></div>').join('')
        : '<p style="margin-top:12px">Entry completes on first kill.</p>';
      const say = known ? 'Kills ' + e.slain : 'Undiscovered \u00b7 ' + e.ground;
      return '<div class="pad' + cp + '"><div class="say"><p>' + say + '</p><span class="m-link" data-act="ground" style="cursor:pointer;white-space:nowrap">Show ' + e.ground + ' in Hunts</span></div><div class="book m-parchment">' + list + '<div class="gut"></div><div class="en">' + top + body + '</div></div></div>';
    },
    on: {
      pick(c, el) { c.s.pick = el.dataset.id; c.redraw(); },
      form(c, el) { c.s.f = +el.dataset.i; c.redraw(); },
      ground(c) { c.open('map', {}); },
    },
  });
})();
