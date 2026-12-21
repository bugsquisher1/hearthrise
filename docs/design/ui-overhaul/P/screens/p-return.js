/* RETURN (refine). It opens on the two things a player came back for: the best find and the Levels gained. The hunt is one party
   lane, not four. The repeat action is named for what it does ("Dispatch loot and hunt again"), lists exactly what it will do before
   the press, and carries the roster's danger and a safer choice right beside it (independent review: return-early, return-advanced,
   return-proposal). */
(function () {
  const IT = P.IT;
  const DATA = {
    early: { away: '1 h 40 m', find: ['apprentice_boots', 'Rare Apprentice Slippers', 'Maela', 'Ledge Footing I. +1.5% damage while no party member is below 90% health.', 'Equal + Trait'],
      lv: [['aldric', 6, 7], ['brannoc', 6, 7], ['maela', 6, 7], ['tamsin', 6, 6]], kept: 1840, span: 100, ev: [[38, 'lv', 'Level 7 \u00b7 Aldric, Brannoc'], [61, 'rare', 'Rare Apprentice Slippers \u00b7 Maela'], [84, 'lv', 'Level 7 \u00b7 Maela'], [100, 'end', 'Recalled to Town']],
      death: null, plan: [6, 2, 425], take: '140 Turnip Juice \u00b7 Maela', left: '8 h 20 m' },
    advanced: { away: '14 h 10 m', find: ['warlock_belt', 'Rare Warlock Sash', 'Maela', 'Long Rite II. +2.5% healing while the party is below 80% health.', 'Equal + Trait'],
      lv: [['aldric', 61, 60], ['brannoc', 60, 61], ['maela', 60, 62], ['tamsin', 61, 62]], kept: 285700, span: 850, ev: [[340, 'depth', 'Depth 9 \u2192 14'], [380, 'death', 'Aldric \u00b7 Captain Hask, Depth 14 \u00b7 No Blessing \u00b7 Experience Loss 6%'], [545, 'rare', 'Rare Warlock Sash \u00b7 Maela'], [712, 'end', 'Stamina Depleted']],
      death: 'aldric', plan: [13, 11, 23745], take: '300 Cooked Swordfish \u00b7 Brannoc', left: '2 h 18 m' },
  };
  const MK = { lv: 'Level Up', rare: 'Loot Acquired', death: 'Death', depth: 'Depth Reached', end: 'Hunt Ended' };
  P.screen({
    id: 'return', title: 'Hunt Summary', size: 'm',
    before: (c) => 'R-return-' + (c.stage === 'early' ? 'early' : 'advanced'),
    sub: (c) => 'Away ' + DATA[c.stage].away,
    init(stage) { const D = DATA[stage]; return { risk: D.death ? 'Bold' : P.D[stage].risk, bless: !D.death, worn: false, ev: -1 }; },
    help: '<div class="kv"><b>Loot Dispatch</b><span>Marked stacks stored or sold. Rare and locked items kept.</span><b>Death</b><span>Hero returns to town. A Blessing halves the next Experience Loss.</span></div>',
    css: `
.rows{display:grid;grid-template-columns:auto 1fr;gap:4px 24px;align-items:center;max-width:560px}.rows>span:not(.r-seg){font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.rows>b{font:700 var(--t-row)/1.3 var(--sans);color:var(--bone1);text-align:right}.rows>.r-seg{justify-self:end}.rows>b.ok{color:var(--leaf5)}.rows>b.no{color:var(--torch0)}.fn{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4);margin-top:4px}.k{font:700 var(--t-label)/1.2 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--stone4)}.evt .k{color:inherit;opacity:.75}.cmp{display:flex;gap:16px}.cmp b{color:var(--leaf3)}.ctl{display:flex;align-items:center;gap:10px;margin-top:8px}
.say{font:500 var(--t-headline)/1.3 var(--sans);color:var(--bone1);margin-bottom:8px}
.card{margin:0!important;padding:8px 16px 12px}
.best{display:grid;grid-template-columns:96px 1fr auto;gap:14px;align-items:center}.best .m-socket{width:96px;height:96px}.best .m-socket img{width:64px;height:64px}
.best .lbl{font:700 var(--t-label)/1.2 var(--sc);letter-spacing:.07em;color:var(--br1)}.best h3{font:700 var(--t-title)/1.15 var(--head);color:var(--ink);letter-spacing:.02em}.best p{font:500 var(--t-row)/1.3 var(--sans);color:var(--ink2)}.best p b{color:var(--ink)}
.lvs{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px;padding-top:10px;box-shadow:inset 0 2px 0 var(--br1)}
.lvh{display:flex;align-items:center;gap:8px}.lvh img{width:36px;height:51px;image-rendering:pixelated}.lvh b{display:block;font:700 var(--t-row)/1.2 var(--sans);color:var(--ink)}.lvh span{font:700 var(--t-row)/1.2 var(--sans);color:var(--leaf3)}.lvh span.dn{color:var(--ink-red)}.lvh span.eq{color:var(--ink2);font-weight:500}
.lane{position:relative;height:52px;margin:14px 10px 0}.lane .ln{position:absolute;left:0;right:0;top:22px;height:6px;background:var(--br1)}
.lane .ev{position:absolute;top:8px;width:34px;height:34px;margin-left:-17px;cursor:pointer;display:grid;place-items:center}.lane .ev i{width:16px;height:16px;background:var(--ink);transform:rotate(45deg);box-shadow:0 0 0 3px var(--earth5)}
.lane .ev.rare i{background:#2b6cb0}.lane .ev.death i{background:var(--blood0);transform:none}.lane .ev.end i{transform:none;background:var(--br1)}.lane .ev.on i{box-shadow:0 0 0 3px var(--earth5),0 0 0 6px var(--ink)}
.lane .tk{position:absolute;top:36px;font:500 14px/1 var(--sans);color:var(--ink2)}
.evt{min-height:44px;font:500 var(--t-row)/1.3 var(--sans);color:var(--ink2);margin-top:4px}.evt b{color:var(--ink)}
.next{margin-top:10px;padding:10px 12px}.next h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin-bottom:4px}
.next ul{list-style:none;display:grid;gap:2px}.next li{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0);padding-left:14px;position:relative}.next li::before{content:"";position:absolute;left:0;top:8px;width:6px;height:6px;background:var(--br2)}.next li b{color:var(--bone1)}.next li.w b{color:var(--torch0)}
.next .ctl{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px}.next .ctl .t-meta{color:var(--stone4)}
.next .go{display:flex;align-items:center;gap:10px;margin-top:10px}.next .go .sp{flex:1}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
`,
    render(c) {
      const s = c.s, D = DATA[c.stage], d = c.d, nm = P.NAME, dead = D.death, die = s.risk === 'Bold' && dead && !s.bless;
      const best = '<div class="best"><span class="m-socket r-rare"><img src="' + IT(D.find[0]) + '"></span><div><span class="lbl">Loot Acquired \u00b7 ' + D.find[2] + '</span><h3>' + D.find[1] + '</h3><p><b>' + D.find[3].split('. ')[0] + '.</b> ' + D.find[3].split('. ').slice(1).join('. ') + '</p><p class="cmp"><span>Compared to Equipped</span><b>' + D.find[4] + '</b></p></div>'
        + (s.worn ? '<span class="t-row" style="color:var(--leaf3);font-weight:700">Equipped</span>' : '<button class="m-btn primary" data-act="wear">Equip</button>') + '</div>';
      const lvs = '<div class="lvs">' + D.lv.map((x) => '<div class="lvh"><img src="' + P.SPRITE[x[0]] + '"><div><b>' + nm[x[0]] + '</b>' + (x[2] > x[1] ? '<span>Level ' + x[1] + ' \u2192 ' + x[2] + '</span>' : x[2] < x[1] ? '<span class="dn">Died \u00b7 Level ' + x[1] + ' \u2192 ' + x[2] + '</span>' : '<span class="eq">Level ' + x[1] + '</span>') + '</div></div>').join('') + '</div>';
      const lane = '<div class="lane"><div class="ln"></div>' + D.ev.map((e, i) => '<span class="ev ' + e[1] + (s.ev === i ? ' on' : '') + '" style="left:' + Math.round(100 * e[0] / D.span) + '%" data-act="ev" data-i="' + i + '" title="' + MK[e[1]] + '"><i></i></span>').join('') + '<span class="tk" style="left:0">Departure</span><span class="tk" style="right:0">' + D.away + '</span></div>'
        + '<p class="evt">' + (s.ev >= 0 ? '<span class="k">' + P.dur(D.ev[s.ev][0] * 60) + ' \u00b7 ' + MK[D.ev[s.ev][1]] + '</span> <b>' + D.ev[s.ev][2] + '</b>' : '<span class="k">Gold Earned</span> <b>' + P.fmt(D.kept) + ' gp</b>') + '</p>';
      const loss = !dead || s.risk !== 'Bold' ? null : die ? '6%*' : '3%*';
      const todo = '<div class="rows"><span>Hunting Ground</span><b>' + d.ground + '</b><span>Risk</span>' + (dead ? '<span class="r-seg">' + ['Steady', 'Bold'].map((r) => '<span data-act="risk" data-v="' + r + '" class="' + (s.risk === r ? 'on' : '') + '">' + r + '</span>').join('') + '</span>' : '<b>' + s.risk + '</b>')
        + '<span>Loot Dispatch</span><b>' + D.plan[0] + ' Stored \u00b7 ' + D.plan[1] + ' Sold \u00b7 +' + P.fmt(D.plan[2]) + ' gp</b><span>Resupply</span><b>' + D.take + '</b><span>Hunting Time Remaining</span><b>' + D.left + '</b>'
        + (dead ? '<span>Blessings</span><b class="' + (die ? 'no' : 'ok') + '">' + (s.bless ? '\u2713 4 / 4' : '3 / 4') + '</b><span>Experience Loss</span><b class="' + (die ? 'no' : '') + '">' + (loss || 'None') + '</b>' : '') + '</div>'
        + (loss ? '<p class="fn">* ' + loss.replace('*', '') + ' of the experience required for the level.</p>' : '');
      const ctl = die ? '<div class="ctl"><span class="k" style="color:var(--torch0)">Death Possible</span><b class="t-row" style="color:var(--bone1)">' + nm[dead] + '</b><span style="flex:1"></span><button class="m-btn sm" data-act="bless">Buy Blessing \u00b7 16,365 gp</button></div>' : '';
      return '<div class="pad"><div class="card m-parchment"><i class="m-clip tl"></i><i class="m-clip tr"></i>' + best + lvs + lane + '</div>'
        + '<div class="next m-iron-well"><h4>Next Hunt</h4>' + todo + ctl + '<div class="go"><button class="m-btn" data-act="rest">Stay in Town</button><span class="sp"></span><span class="m-link" data-act="report" style="cursor:pointer">Hunt Report</span><button class="m-btn primary" data-act="again">Resume Hunt</button></div></div></div>';
    },
    on: {
      ev(c, el) { c.s.ev = c.s.ev === +el.dataset.i ? -1 : +el.dataset.i; c.redraw(); },
      wear(c) { c.s.worn = true; c.toast('Equipped: ' + DATA[c.stage].find[1]); c.redraw(); },
      risk(c, el) { c.s.risk = el.dataset.v; c.redraw(); },
      bless(c) { c.s.bless = true; c.d.gold -= 16365; c.toast('Blessing purchased. \u221216,365 gp'); P.all(); },
      rest(c) { c.close(); c.toast('Loot not dispatched'); },
      report(c) { c.open('report', {}); },
      again(c) { const D = DATA[c.stage]; c.d.gold += D.plan[2]; P.D[c.stage].risk = c.s.risk; P.G.scene = 'hunt'; c.close(); P.all(); c.toast('Stored ' + D.plan[0] + ' \u00b7 Sold ' + D.plan[1] + ' \u00b7 +' + P.fmt(D.plan[2]) + ' gp \u00b7 Entered ' + c.d.ground); },
    },
  });
})();
