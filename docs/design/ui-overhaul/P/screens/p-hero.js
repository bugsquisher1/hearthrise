/* HERO (rework of Character). A portrait page, not a stat sheet: who this hero is, what she is good at, and what she has killed. The
   skills she never trained and the long stat list sit behind one press. Carry over, the one permanent action here, says what moves,
   where to, what it costs and what is destroyed, right beside its button (independent review: character-traits). */
(function () {
  const IT = P.IT, HD = P.HEAD, AB = P.AB;
  const DATA = {
    early: { title: 'Maela', line: 'A Level 6 healer. She keeps the party on its feet with Mend.', xp: [5220, 11600], skills: [['magic', 'Magic', 7, 62, [['mend', 'Mend'], ['green_sickness', 'Green Sickness']]], ['defense', 'Defense', 4, 20, []]],
      hidden: 'Melee 1 and Ranged 1 are untrained.', trophies: [['gray_wolf', 'Gray Wolf', 212, 'Quarry'], ['gray_whelp', 'Gray Pup', 96, 'Quarry'], ['briarcoat_wolf', 'Briarcoat Wolf', 41, '9 to Quarry']], slain: [3, 107],
      stats: [['Max health', '198'], ['Max mana', '162'], ['Damage', '9 to 14'], ['Hit chance', '82%'], ['Critical chance', '5%'], ['Defense', '11'], ['Speed', '2.6 tiles a second'], ['Bag space', '100']],
      traits: [], titles: ['Maela'], deaths: [] },
    advanced: { title: 'Maela the Wolfslayer', line: 'A Level 60 healer. She keeps Brannoc standing and poisons whole packs.', xp: [1204330, 1937765],
      skills: [['magic', 'Magic', 64, 41, [['mend', 'Mend'], ['greater_mend', 'Greater Mend'], ['circle_of_renewal', 'Circle of Renewal'], ['spring_tide', 'Spring Tide'], ['green_sickness', 'Green Sickness'], ['protective_ward', 'Protective Ward']]], ['defense', 'Defense', 52, 77, []]],
      hidden: 'Melee 1 and Ranged 1 are untrained.', trophies: [['barrow_pikeman', 'Barrow Pikeman', 11420, 'Slayer'], ['cairn_wight', 'Cairn Wight', 9880, 'Stalker'], ['gray_wolf', 'Gray Wolf', 6240, 'Stalker'], ['barrow_knight', 'Barrow Knight', 4410, 'Quarry'], ['briarcoat_wolf', 'Briarcoat Wolf', 2810, 'Quarry'], ['banded_pikeman', 'Banded Pikeman', 1960, '540 to Quarry']], slain: [61, 107],
      stats: [['Max health', '740'], ['Max mana', '730'], ['Damage', '96 to 141'], ['Hit chance', '88%'], ['Critical chance', '7%'], ['Defense', '61'], ['Ward', '38'], ['Damage cut', '15%'], ['Speed', '2.6 tiles a second'], ['Bag space', '160'], ['XP bonus', '+32% (Premium 10, party of four 20, trophies 2)']],
      traits: [{ n: 'Ledge Footing II', w: '+2.5% damage while no party member is below 90% health.', on: ['warlock_boots', 'Warlock Slippers', 'worn'] }, { n: 'Ward Reach I', w: 'Protective Ward lasts 1 second longer.', on: ['warlock_gloves', 'Warlock Gloves', 'in the bag'] }, { n: 'Long Rite II', w: '+2.5% healing while the party is below 80% health.', on: ['warlock_belt', 'Warlock Sash', 'in the bag'] }],
      carry: { to: ['archmage_boots', 'Archmage Slippers', 'in the bag, Rune tier, opens at Level 70'], cost: [40, 'Coffin Nail', 486, 'coffin_nail'] },
      titles: ['Maela', 'Maela the Wolfslayer', 'Maela, Slayer of Barrow Pikemen'], deaths: [['Dec 14', 'The Muster Barrows, Depth 15, on Bold', 'A Barrow Knight. Lost 3% of Level 59 with a Blessing.'], ['Nov 30', 'The Gallowgate, Depth 9, on Bold', 'Hangman Crale. Lost 6% of Level 52.']] },
  };
  P.screen({
    id: 'hero', title: 'Hero', key: 'C', size: 'm',
    before: (c) => 'R-character-' + (c.s.tab === 'traits' ? 'traits' : c.s.tab === 'deaths' ? 'deaths' : c.stage === 'early' ? 'early' : 'advanced'),
    tabs: (c) => [['hero', 'Hero'], ['traits', 'Traits', DATA[c.stage].traits.length || ''], ['titles', 'Titles'], ['deaths', 'Deaths']],
    init(stage) { return { data: JSON.parse(JSON.stringify(DATA[stage])), all: false, pick: 0, sure: false, tab: 'hero' }; },
    help: '<p>A combat skill grows as the hero uses it. Each skill opens moves, which you place on the bar in Hunt prep.</p><p>A trophy counts one kind of monster. Quarry, Stalker and Slayer are its three ranks, and each rank adds a little to drops from that monster.</p><p>Carry over moves a Trait from an old Rare onto a better piece for the same slot. The old piece is destroyed.</p>',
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
.sk{display:grid;grid-template-columns:40px 48px 1fr;gap:4px 10px;align-items:center;padding:4px 0}
.sk>img{width:32px;height:32px}.sk .n{font:700 28px/1 var(--head);color:var(--bone1)}.sk b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.sk .t-meta{color:var(--stone4);float:right}
.sk .mv{grid-column:3;display:flex;flex-wrap:wrap;gap:4px}.sk .mv img{width:32px;height:32px}
.tro{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}
.tr{display:flex;flex-direction:column;align-items:center;gap:1px;text-align:center;min-width:0}.tr .hd{width:72px;height:72px;display:grid;place-items:center;background:url(../img/r-character-mount.png) 50% 50%/100% 100% no-repeat;image-rendering:pixelated}
.tr .hd img{width:64px;height:64px}.tr b{font:700 var(--t-row)/1.1 var(--sans);color:var(--bone1)}.tr span{font:500 14px/1.15 var(--sans);color:var(--stone4)}.tr .rk{color:var(--br3);font:700 var(--t-label)/1.2 var(--sans)}
.kv{display:grid;grid-template-columns:1fr auto 1fr auto;gap:2px 16px;margin-top:4px}.kv span{font:500 var(--t-meta)/1.35 var(--sans);color:var(--bone0)}.kv b{font:700 var(--t-meta)/1.35 var(--sans);color:var(--bone1);text-align:right}
.acts{display:flex;gap:10px;margin-top:14px;align-items:center}.acts .sp{flex:1}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
.trait{display:grid;grid-template-columns:56px 1fr auto;gap:12px;align-items:center;padding:4px 6px;cursor:pointer}.trait .m-socket{width:56px;height:56px;border-width:4px}.trait .m-socket img{width:32px;height:32px}.trait+.trait{box-shadow:inset 0 2px 0 var(--void)}.trait.on{background:var(--raised);box-shadow:inset 4px 0 0 var(--br2)}
.trait b{display:block;font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.trait p{font:500 var(--t-meta)/1.3 var(--sans);color:var(--bone0)}.trait .t-meta{color:var(--stone4)}
.co{margin:14px 0 0!important;padding:8px 16px 12px}.co h3{font:700 var(--t-headline)/1.2 var(--sans);color:var(--ink)}
.co .flow{display:grid;grid-template-columns:1fr 40px 1fr;gap:10px;align-items:center;margin:10px 0}.co .it{display:flex;gap:10px;align-items:center}.co .it b{display:block;font:700 var(--t-row)/1.2 var(--sans);color:var(--ink)}.co .it span{font:500 var(--t-meta)/1.25 var(--sans);color:var(--ink2)}
.co .ar{font:700 28px/1 var(--sans);color:var(--br1);text-align:center}
.co ul{list-style:none;display:grid;gap:3px;margin-bottom:10px}.co li{font:500 var(--t-row)/1.3 var(--sans);color:var(--ink2);padding-left:14px;position:relative}.co li::before{content:"";position:absolute;left:0;top:8px;width:6px;height:6px;background:var(--br1)}.co li b{color:var(--ink)}.co li.lose b{color:var(--ink-red)}
.co .go{display:flex;align-items:center;gap:10px;justify-content:flex-end}
.ttl{display:flex;align-items:center;gap:12px;padding:10px 8px;cursor:pointer}.ttl+.ttl{box-shadow:inset 0 2px 0 var(--void)}.ttl.on{background:var(--raised);box-shadow:inset 4px 0 0 var(--br2)}.ttl b{flex:1;font:700 var(--t-row)/1.2 var(--head);color:var(--bone1)}.ttl span{color:var(--leaf5);font:700 var(--t-label)/1 var(--sans)}
.dth{padding:10px 8px}.dth+.dth{box-shadow:inset 0 2px 0 var(--void)}.dth b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.dth p{font:500 var(--t-meta)/1.3 var(--sans);color:var(--bone0)}.dth .t-meta{color:var(--stone4);float:right}
.compact .niche{height:250px}.compact .niche .fig{width:256px;height:256px;margin-left:-128px;top:0}.compact .niche .dais{top:204px;width:144px;height:42px;margin-left:-72px}.compact .tr .hd{width:64px;height:64px}.compact .tr .hd img{width:32px;height:32px}.compact .tr span{display:none}.compact .tr .rk{display:block}
`,
    render(c) {
      const s = c.s, D = s.data, d = c.d, name = P.NAME[c.view], h = d.hero[c.view];
      if (c.view !== 'maela') return '<div class="pad"><p class="say" style="padding:12px 0">The prototype carries Maela\u2019s page. Press Maela on the left.</p></div>';
      if (s.tab === 'traits') {
        if (!D.traits.length) return '<div class="pad"><p class="say" style="padding:12px 0">' + name + ' has no Traits yet. A Rare piece of gear carries one.</p></div>';
        const t = D.traits[s.pick], co = D.carry, can = s.pick === 0;
        return '<div class="pad"><p class="say">' + name + ' has ' + D.traits.length + ' Traits. One counts for each slot she wears.</p><div class="m-list-well">' + D.traits.map((x, i) => '<div class="trait ' + (i === s.pick ? 'on' : '') + '" data-act="pick" data-i="' + i + '"><span class="m-socket r-rare"><img src="' + IT(x.on[0]) + '"></span><div><b>' + x.n + '</b><p>' + x.w + '</p></div><span class="t-meta">' + x.on[1] + ', ' + x.on[2] + '</span></div>').join('') + '</div>'
          + (can ? '<div class="co m-parchment"><i class="m-clip tl"></i><i class="m-clip tr"></i><h3>Carry ' + t.n + ' over to better slippers</h3><div class="flow"><div class="it"><span class="m-socket r-rare"><img src="' + IT(t.on[0]) + '"></span><div><b>' + t.on[1] + '</b><span>' + t.on[2] + ', Mithril tier</span></div></div><span class="ar">\u2192</span><div class="it"><span class="m-socket"><img src="' + IT(co.to[0]) + '"></span><div><b>' + co.to[1] + '</b><span>' + co.to[2] + '</span></div></div></div>'
            + '<ul><li><b>' + t.n + '</b> moves onto the ' + co.to[1] + ' and keeps its rank.</li><li>It costs <b>' + co.cost[0] + ' ' + co.cost[1] + '</b>. You have ' + P.fmt(co.cost[2]) + '.</li><li class="lose"><b>The ' + t.on[1] + ' are destroyed.</b> ' + name + ' wears them now, so her feet are bare until she is Level 70.</li><li class="lose"><b>This cannot be undone.</b></li></ul>'
            + '<div class="go">' + (s.sure ? '<span class="t-row" style="color:var(--ink-red);font-weight:700;flex:1">Destroy the ' + t.on[1] + ' and move the Trait?</span><button class="m-btn" data-act="no">Keep them</button><button class="m-btn primary" data-act="carryGo">Destroy and carry over</button>' : '<button class="m-btn primary" data-act="carry">Carry over for ' + co.cost[0] + ' ' + co.cost[1] + '</button>') + '</div></div>'
            : '<p class="t-row" style="padding:12px 6px;color:var(--stone4)">Nothing better for this slot is in ' + name + '\u2019s bag or Storage, so this Trait has nowhere to go yet.</p>') + '</div>';
      }
      if (s.tab === 'titles') return '<div class="pad"><p class="say">The title shows under ' + name + '\u2019s name to everyone.</p><div class="m-list-well">' + D.titles.map((t, i) => '<div class="ttl ' + (t === D.title ? 'on' : '') + '" data-act="title" data-i="' + i + '"><b>' + t + '</b>' + (t === D.title ? '<span>Shown</span>' : '') + '</div>').join('') + '</div></div>';
      if (s.tab === 'deaths') return '<div class="pad"><p class="say">' + (D.deaths.length ? name + ' has died ' + (D.deaths.length === 2 ? 'twice' : D.deaths.length + ' times') + ', both times on Bold.' : name + ' has never died. Only Bold can kill a hero.') + '</p>' + (D.deaths.length ? '<div class="m-list-well">' + D.deaths.map((x) => '<div class="dth"><span class="t-meta">' + x[0] + '</span><b>' + x[1] + '</b><p>' + x[2] + '</p></div>').join('') + '</div>' : '') + '</div>';
      const left = '<div><div class="niche"><div class="dais"></div><div class="fig" style="background-image:url(../img/hero-druid.png)"></div></div><div class="plate"><b>' + D.title + '</b><span>' + P.ROLE[c.view] + '</span></div>'
        + '<div class="lv"><span class="m-medallion">' + h.lv + '</span><div class="mid"><div class="m-bar thin"><i class="xp" style="width:' + Math.round(100 * D.xp[0] / D.xp[1]) + '%"></i></div><span class="t-meta"><b>' + P.fmt(D.xp[0]) + '</b> of ' + P.fmt(D.xp[1]) + ' to Level ' + (h.lv + 1) + '</span></div></div></div>';
      const skills = D.skills.map((k) => '<div class="sk"><img src="../img/hero-ui-skill-' + k[0] + '.png"><span class="n">' + k[2] + '</span><div><b>' + k[1] + '</b><span class="t-meta">' + k[3] + '% to ' + (k[2] + 1) + '</span><div class="m-bar thin" style="clear:both"><i class="xp" style="width:' + k[3] + '%"></i></div></div>'
        + (k[4].length ? '<div class="mv">' + k[4].map((m) => '<img src="' + AB(m[0]) + '" title="' + m[1] + '">').join('') + '</div>' : '') + '</div>').join('');
      const tro = '<div class="tro">' + D.trophies.map((t) => '<div class="tr" title="' + t[1] + '"><span class="hd"><img src="' + HD(t[0]) + '"></span><b>' + P.fmt(t[2]) + '</b><span>' + t[1] + '</span><span class="rk">' + t[3] + '</span></div>').join('') + '</div>';
      return '<div class="pad' + (c.compact ? ' compact' : '') + '"><div class="cols">' + left + '<div><p class="say">' + D.line + '</p><h4>Combat skills<small>' + D.hidden + '</small></h4>' + skills
        + '<h4>Trophies<small>' + D.slain[0] + ' of ' + D.slain[1] + ' creatures slain</small></h4>' + tro
        + (s.all ? '<h4>All stats</h4><div class="kv">' + D.stats.map((x) => '<span>' + x[0] + '</span><b>' + x[1] + '</b>').join('') + '</div>' : '')
        + '<div class="acts"><button class="m-btn sm" data-act="all">' + (s.all ? 'Hide stats' : 'All stats') + '</button><button class="m-btn sm" data-act="inv">What she wears</button><span class="sp"></span><button class="m-btn" data-act="roads">Open her Road</button></div></div></div></div>';
    },
    on: {
      all(c) { c.s.all = !c.s.all; c.redraw(); }, inv(c) { c.open('inventory', {}); }, roads(c) { c.open('roads', {}); },
      pick(c, el) { c.s.pick = +el.dataset.i; c.s.sure = false; c.redraw(); },
      carry(c) { c.s.sure = true; c.redraw(); }, no(c) { c.s.sure = false; c.redraw(); },
      carryGo(c) { const D = c.s.data, t = D.traits[0]; t.on = [D.carry.to[0], D.carry.to[1], 'in the bag']; c.s.sure = false; c.s.pick = 1; c.toast(t.n + ' is on the ' + D.carry.to[1] + '. The Warlock Slippers are gone and 40 Coffin Nail were spent.'); c.redraw(); },
      title(c, el) { c.s.data.title = c.s.data.titles[+el.dataset.i]; c.redraw(); },
    },
  });
})();
