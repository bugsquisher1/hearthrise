/* HERO (rework of Character). A portrait page, not a stat sheet: who this hero is, what she is good at, and what she has killed. The
   skills she never trained and the long stat list sit behind one press. Carry over, the one permanent action here, says what moves,
   where to, what it costs and what is destroyed, right beside its button (independent review: character-traits). */
(function () {
  const IT = P.IT, HD = P.HEAD, AB = P.AB;
  const DATA = {
    early: { title: 'Maela', line: 'A Level 6 healer. She keeps the party on its feet with Mend.', xp: [5220, 11600], skills: [['magic', 'Magic', 7, 62, [['mend', 'Mend'], ['green_sickness', 'Green Sickness']]], ['defense', 'Defense', 4, 20, []], ['melee', 'Melee', 1, 0, []], ['ranged', 'Ranged', 1, 0, []]],
      hidden: '', trophies: [['gray_wolf', 'Gray Wolf', 212, 'Quarry'], ['gray_whelp', 'Gray Pup', 96, 'Quarry'], ['briarcoat_wolf', 'Briarcoat Wolf', 41, 'Quarry in 9']], slain: [3, 107],
      stats: [['Max Health', '198'], ['Max Mana', '162'], ['Damage', '9\u201314'], ['Hit Chance', '82%'], ['Critical Chance', '5%'], ['Defense', '11'], ['Movement Speed', '2.6 tiles/s'], ['Inventory Slots', '100']],
      traits: [], titles: ['Maela'], deaths: [] },
    advanced: { title: 'Maela the Wolfslayer', line: 'A Level 60 healer. She keeps Brannoc standing and poisons whole packs.', xp: [1204330, 1937765],
      skills: [['magic', 'Magic', 64, 41, [['mend', 'Mend'], ['greater_mend', 'Greater Mend'], ['circle_of_renewal', 'Circle of Renewal'], ['spring_tide', 'Spring Tide'], ['green_sickness', 'Green Sickness'], ['protective_ward', 'Protective Ward']]], ['defense', 'Defense', 52, 77, []], ['melee', 'Melee', 1, 0, []], ['ranged', 'Ranged', 1, 0, []]],
      hidden: '', trophies: [['barrow_pikeman', 'Barrow Pikeman', 11420, 'Slayer'], ['cairn_wight', 'Cairn Wight', 9880, 'Stalker'], ['gray_wolf', 'Gray Wolf', 6240, 'Stalker'], ['barrow_knight', 'Barrow Knight', 4410, 'Quarry'], ['briarcoat_wolf', 'Briarcoat Wolf', 2810, 'Quarry'], ['banded_pikeman', 'Banded Pikeman', 1960, 'Quarry in 540']], slain: [61, 107],
      stats: [['Max Health', '740'], ['Max Mana', '730'], ['Damage', '96\u2013141'], ['Hit Chance', '88%'], ['Critical Chance', '7%'], ['Defense', '61'], ['Ward', '38'], ['Damage Reduction', '15%'], ['Movement Speed', '2.6 tiles/s'], ['Inventory Slots', '160'], ['Experience Bonus', '+32%'], ['Drop Rate', '+5%']],
      traits: [{ n: 'Ledge Footing II', w: '+2.5% damage while no party member is below 90% health.', on: ['warlock_boots', 'Warlock Slippers', 'worn'] }, { n: 'Ward Reach I', w: 'Protective Ward lasts 1 second longer.', on: ['warlock_gloves', 'Warlock Gloves', 'in the bag'] }, { n: 'Long Rite II', w: '+2.5% healing while the party is below 80% health.', on: ['warlock_belt', 'Warlock Sash', 'in the bag'] }],
      carry: { to: ['archmage_boots', 'Archmage Slippers', 'in the bag, Rune tier, opens at Level 70'], cost: [40, 'Coffin Nail', 486, 'coffin_nail'] },
      titles: ['Maela', 'Maela the Wolfslayer', 'Maela, Slayer of Barrow Pikemen'], deaths: [['Dec 14', 'The Muster Barrows', '15', 'Bold', 'Barrow Knight', '3%'], ['Nov 30', 'The Gallowgate', '9', 'Bold', 'Hangman Crale', '6%']] },
  };
  P.screen({
    id: 'hero', title: 'Character', key: 'C', size: 'm',
    before: (c) => 'R-character-' + (c.s.tab === 'traits' ? 'traits' : c.s.tab === 'deaths' ? 'deaths' : c.stage === 'early' ? 'early' : 'advanced'),
    tabs: (c) => [['hero', 'Overview'], ['traits', 'Traits', DATA[c.stage].traits.length || ''], ['titles', 'Titles'], ['deaths', 'Deaths']],
    init(stage) { return { data: JSON.parse(JSON.stringify(DATA[stage])), all: false, pick: 0, sure: false, tab: 'hero' }; },
    help: '<p>Experience Bonus: Premium 10%, party of four 20%, trophies 2%.</p><p>A combat skill grows as the hero uses it. Each skill opens moves, which you place on the bar in Hunt prep.</p><p>A trophy counts one kind of monster. Quarry, Stalker and Slayer are its three ranks, and each rank adds a little to drops from that monster.</p><p>Carry over moves a Trait from an old Rare onto a better piece for the same slot. The old piece is destroyed.</p>',
    css: `
.cols{display:grid;grid-template-columns:300px minmax(0,1fr);gap:16px;align-items:start}
.niche{position:relative;height:330px;background:var(--void) url(../img/inv-wall.png) 0 0/32px 32px;box-shadow:inset 0 0 0 999px rgba(11,10,12,.5),inset 0 0 0 4px var(--iron1)}
.niche .fig{position:absolute;left:50%;top:6px;width:320px;height:320px;margin-left:-160px;background:0 0/100% 100% no-repeat;image-rendering:pixelated;z-index:1}
.niche .dais{position:absolute;left:50%;top:256px;width:192px;height:56px;margin-left:-96px;background:url(../img/inv-dais.png) 0 0/100% 100%;image-rendering:pixelated}
.plate{margin-top:6px;padding:6px 8px;text-align:center;background:var(--br1);box-shadow:inset 0 0 0 2px var(--br0),inset 0 0 0 4px var(--br2)}
.plate b{display:block;font:700 var(--t-headline)/1.15 var(--head);color:var(--bone1);letter-spacing:.03em}.plate span{font:500 var(--t-meta)/1.2 var(--sans);color:var(--bone0)}
.lv{display:flex;align-items:center;gap:10px;margin-top:8px}.lv .mid{flex:1}.lv .t-meta{color:var(--stone4)}.lv .t-meta b{color:var(--bone1)}
.say{font:500 var(--t-headline)/1.3 var(--sans);color:var(--bone1);margin-bottom:10px}
h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin:12px 0 6px;display:flex;align-items:baseline;gap:10px}h4 small{font:500 var(--t-meta)/1 var(--sans);color:var(--stone4);letter-spacing:0;margin-left:auto}
.sk{display:grid;grid-template-columns:32px 90px 40px 1fr 48px;gap:4px 10px;align-items:center;padding:3px 0}.sk .pc{font:500 var(--t-meta)/1 var(--sans);color:var(--stone4);text-align:right}.sk .n{text-align:right}
.sk>img{width:32px;height:32px}.sk .n{font:700 var(--t-section)/1 var(--sans);color:var(--bone1);font-variant-numeric:lining-nums tabular-nums}.sk b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.sk .t-meta{color:var(--stone4);float:right}
.sk .mv{grid-column:2/-1;display:flex;flex-wrap:wrap;gap:4px}.sk .mv img{width:32px;height:32px}
.tro{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}
.tr{display:flex;flex-direction:column;align-items:center;gap:1px;text-align:center;min-width:0}.tr .hd{width:72px;height:72px;display:grid;place-items:center;background:url(../img/r-character-mount.png) 50% 50%/100% 100% no-repeat;image-rendering:pixelated}
.tr .hd img{width:64px;height:64px}.tr b{font:700 var(--t-row)/1.1 var(--sans);color:var(--bone1)}.tr span{font:500 14px/1.15 var(--sans);color:var(--stone4)}.tr .rk{color:var(--br3);font:700 var(--t-label)/1.2 var(--sans)}
.kv{display:grid;grid-template-columns:1fr auto 1fr auto;gap:2px 16px;margin-top:4px}.kv span{font:500 var(--t-meta)/1.35 var(--sans);color:var(--bone0)}.kv b{font:700 var(--t-meta)/1.35 var(--sans);color:var(--bone1);text-align:right}
.acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.acts .m-btn{font-size:var(--t-label);padding-left:4px;padding-right:4px}
.rows{display:grid;grid-template-columns:1fr auto;gap:3px 16px;align-items:baseline}.rows>span{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.rows>b{font:700 var(--t-row)/1.3 var(--sans);color:var(--bone1);text-align:right;font-variant-numeric:lining-nums tabular-nums}.rows>b.no{color:var(--torch0)}.rows small{font-weight:500;color:var(--stone4)}
.none{font:500 var(--t-row)/1.3 var(--sans);color:var(--stone4);padding:14px 4px}.lv{margin-top:8px}
.trait .src{text-align:right;font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4)}.trait .src b{display:block;color:var(--bone0)}
.dt{display:grid;grid-template-columns:70px 1.5fr 60px 60px 1.2fr 130px;gap:10px;padding:6px 8px;font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.dt+.dt{box-shadow:inset 0 2px 0 var(--void)}.dt.hd{font:700 var(--t-label)/1.2 var(--sans);color:var(--stone4);padding-bottom:2px}.dt span:last-child{text-align:right}.dt .no{color:var(--torch0);font-weight:700}.acts .sp{flex:1}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
.trait{display:grid;grid-template-columns:56px 1fr auto;gap:12px;align-items:center;padding:4px 6px;cursor:pointer}.trait .m-socket{width:56px;height:56px;border-width:4px}.trait .m-socket img{width:32px;height:32px}.trait+.trait{box-shadow:inset 0 2px 0 var(--void)}.trait.on{background:var(--raised);box-shadow:inset 4px 0 0 var(--br2)}
.trait b{display:block;font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.trait p{font:500 var(--t-meta)/1.3 var(--sans);color:var(--bone0)}.trait .t-meta{color:var(--stone4)}
.co{padding:10px 14px 12px}.co .warn{flex:1;color:var(--torch0);font:700 var(--t-row)/1.2 var(--sans)}.co h3{font:700 var(--t-headline)/1.2 var(--sans);color:var(--ink)}
.co .flow{display:grid;grid-template-columns:1fr 40px 1fr;gap:10px;align-items:center;margin:10px 0}.co .it{display:flex;gap:10px;align-items:center}.co .it b{display:block;font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.co .it span{font:500 var(--t-meta)/1.25 var(--sans);color:var(--stone4)}
.co .ar{font:700 28px/1 var(--sans);color:var(--br3);text-align:center}
.co ul{list-style:none;display:grid;gap:3px;margin-bottom:10px}.co li{font:500 var(--t-row)/1.3 var(--sans);color:var(--ink2);padding-left:14px;position:relative}.co li::before{content:"";position:absolute;left:0;top:8px;width:6px;height:6px;background:var(--br1)}.co li b{color:var(--ink)}.co li.lose b{color:var(--ink-red)}
.co .go{display:flex;align-items:center;gap:10px;justify-content:flex-end;margin-top:10px}
.ttl{display:flex;align-items:center;gap:12px;padding:10px 8px;cursor:pointer}.ttl+.ttl{box-shadow:inset 0 2px 0 var(--void)}.ttl.on{background:var(--raised);box-shadow:inset 4px 0 0 var(--br2)}.ttl b{flex:1;font:700 var(--t-row)/1.2 var(--head);color:var(--bone1)}.ttl span{color:var(--leaf5);font:700 var(--t-label)/1 var(--sans)}
.dth{padding:10px 8px}.dth+.dth{box-shadow:inset 0 2px 0 var(--void)}.dth b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.dth p{font:500 var(--t-meta)/1.3 var(--sans);color:var(--bone0)}.dth .t-meta{color:var(--stone4);float:right}
.compact .niche{height:250px}.compact .niche .fig{width:256px;height:256px;margin-left:-128px;top:0}.compact .niche .dais{top:204px;width:144px;height:42px;margin-left:-72px}.compact .tr .hd{width:64px;height:64px}.compact .tr .hd img{width:32px;height:32px}.compact .tr span{display:none}.compact .tr .rk{display:block}
`,
    render(c) {
      const s = c.s, D = s.data, d = c.d, h = d.hero[c.view], cp = c.compact ? ' compact' : '';
      if (c.view !== 'maela') return '<div class="pad"><p class="none">Prototype data covers Maela only.</p></div>';
      const rows = (a) => '<div class="rows">' + a.map((x) => '<span>' + x[0] + '</span><b class="' + (x[2] || '') + '">' + x[1] + '</b>').join('') + '</div>';
      if (s.tab === 'traits') {
        if (!D.traits.length) return '<div class="pad"><p class="none">No Traits</p></div>';
        const t = D.traits[s.pick], co = D.carry, can = s.pick === 0;
        return '<div class="pad"><div class="m-list-well">' + D.traits.map((x, i) => '<div class="trait ' + (i === s.pick ? 'on' : '') + '" data-act="pick" data-i="' + i + '"><span class="m-socket r-rare"><img src="' + IT(x.on[0]) + '"></span><div><b>' + x.n + '</b><p>' + x.w + '</p></div><span class="src"><b>' + x.on[1] + '</b>' + (x.on[2] === 'worn' ? 'Equipped' : 'Inventory') + '</span></div>').join('') + '</div>'
          + (can ? '<h4>Carry Over</h4><div class="co m-iron-well"><div class="flow"><div class="it"><span class="m-socket r-rare"><img src="' + IT(t.on[0]) + '"></span><div><b>' + t.on[1] + '</b><span>Mithril \u00b7 Equipped</span></div></div><span class="ar">\u2192</span><div class="it"><span class="m-socket"><img src="' + IT(co.to[0]) + '"></span><div><b>' + co.to[1] + '</b><span>Rune \u00b7 Requires Level 70</span></div></div></div>'
            + rows([['Trait', t.n], ['Cost', co.cost[0] + ' ' + co.cost[1] + ' <small>(' + P.fmt(co.cost[2]) + ' owned)</small>'], ['Destroyed', t.on[1], 'no'], ['Boots Slot', 'Empty until Level 70', 'no']])
            + '<div class="go"><span class="warn">' + (s.sure ? 'Irreversible. Destroy ' + t.on[1] + '?' : 'Irreversible') + '</span>' + (s.sure ? '<button class="m-btn" data-act="no">Cancel</button><button class="m-btn primary" data-act="carryGo">Destroy and Carry Over</button>' : '<button class="m-btn primary" data-act="carry">Carry Over</button>') + '</div></div>'
            : '<h4>Carry Over</h4><p class="none">No Eligible Item</p>') + '</div>';
      }
      if (s.tab === 'titles') return '<div class="pad"><div class="m-list-well">' + D.titles.map((t, i) => '<div class="ttl ' + (t === D.title ? 'on' : '') + '" data-act="title" data-i="' + i + '"><b>' + t + '</b>' + (t === D.title ? '<span>Displayed</span>' : '') + '</div>').join('') + '</div></div>';
      if (s.tab === 'deaths') return '<div class="pad">' + (D.deaths.length ? '<div class="dt hd"><span>Date</span><span>Location</span><span>Depth</span><span>Risk</span><span>Killed By</span><span>Experience Loss</span></div><div class="m-list-well">' + D.deaths.map((x) => '<div class="dt">' + x.map((v, k) => '<span' + (k === 5 ? ' class="no"' : '') + '>' + v + '</span>').join('') + '</div>').join('') + '</div>' : '<p class="none">No Deaths</p>') + '</div>';
      const left = '<div><div class="niche"><div class="dais"></div><div class="fig" style="background-image:url(../img/hero-druid.png)"></div></div><div class="plate"><b>' + D.title + '</b><span>Level ' + h.lv + ' ' + P.ROLE[c.view] + '</span></div>'
        + '<div class="lv"><div class="m-bar thin"><i class="xp" style="width:' + Math.round(100 * D.xp[0] / D.xp[1]) + '%"></i></div><div class="rows" style="margin-top:4px"><span>Experience</span><b>' + P.fmt(D.xp[0]) + ' / ' + P.fmt(D.xp[1]) + '</b></div></div>'
        + '<div class="acts"><button class="m-btn" data-act="inv">Equipment</button><button class="m-btn" data-act="roads">View Talents</button></div></div>';
      const skills = D.skills.map((k) => '<div class="sk"><img src="../img/hero-ui-skill-' + k[0] + '.png"><b>' + k[1] + '</b><span class="n">' + k[2] + '</span><div class="m-bar thin"><i class="xp" style="width:' + k[3] + '%"></i></div><span class="pc">' + k[3] + '%</span>'
        + (k[4].length ? '<div class="mv">' + k[4].map((m) => '<img src="' + AB(m[0]) + '" title="' + m[1] + '">').join('') + '</div>' : '') + '</div>').join('');
      const tro = '<div class="tro">' + D.trophies.map((t) => '<div class="tr" title="' + t[1] + '"><span class="hd"><img src="' + HD(t[0]) + '"></span><b>' + P.fmt(t[2]) + '</b><span>' + t[1] + '</span><span class="rk">' + t[3] + '</span></div>').join('') + '</div>';
      return '<div class="pad' + cp + '"><div class="cols">' + left + '<div><h4 style="margin-top:0">Combat Skills</h4>' + skills
        + '<h4>Attributes</h4><div class="kv">' + D.stats.map((x) => '<span>' + x[0] + '</span><b>' + x[1] + '</b>').join('') + '</div>'
        + '<h4>Trophies<small>' + D.slain[0] + ' / ' + D.slain[1] + '</small></h4>' + tro + '</div></div></div>';
    },
    on: {
      all(c) { c.s.all = !c.s.all; c.redraw(); }, inv(c) { c.open('inventory', {}); }, roads(c) { c.open('roads', {}); },
      pick(c, el) { c.s.pick = +el.dataset.i; c.s.sure = false; c.redraw(); },
      carry(c) { c.s.sure = true; c.redraw(); }, no(c) { c.s.sure = false; c.redraw(); },
      carryGo(c) { const D = c.s.data, t = D.traits[0]; t.on = [D.carry.to[0], D.carry.to[1], 'in the bag']; c.s.sure = false; c.s.pick = 1; c.toast(t.n + ' carried over to ' + D.carry.to[1] + '. Warlock Slippers destroyed. \u221240 Coffin Nail.'); c.redraw(); },
      title(c, el) { c.s.data.title = c.s.data.titles[+el.dataset.i]; c.redraw(); },
    },
  });
})();
