/* RETURN (refine). It opens on the two things a player came back for: the best find and the Levels gained. The hunt is one party
   lane, not four. The repeat action is named for what it does ("Dispatch loot and hunt again"), lists exactly what it will do before
   the press, and carries the roster's danger and a safer choice right beside it (independent review: return-early, return-advanced,
   return-proposal). */
(function () {
  const IT = P.IT;
  const DATA = {
    early: { away: '1 h 40 m', head: 'Maela reached Level 7 and found a Rare.', find: ['apprentice_boots', 'Rare Apprentice Slippers', 'Maela', 'Ledge Footing I. +1.5% damage while no party member is below 90% health.', 'Same slippers as she wears, plus the Trait.'],
      lv: [['aldric', 6, 7], ['brannoc', 6, 7], ['maela', 6, 7], ['tamsin', 6, 6]], kept: 1840, span: 100, ev: [[38, 'lv', 'Aldric and Brannoc reached Level 7.'], [61, 'rare', 'Maela found the Rare Apprentice Slippers.'], [84, 'lv', 'Maela reached Level 7.'], [100, 'end', 'You called the party home.']],
      death: null, plan: [6, 2, 425], take: 'Maela takes 140 Turnip Juice from Storage.', left: '8 h 20 m' },
    advanced: { away: '14 h 10 m', head: 'Three heroes gained Levels and Maela found a Rare. Aldric died on Bold.', find: ['warlock_belt', 'Rare Warlock Sash', 'Maela', 'Long Rite II. +2.5% healing while the party is below 80% health.', 'Same sash as she wears, plus the Trait.'],
      lv: [['aldric', 61, 60], ['brannoc', 60, 61], ['maela', 60, 62], ['tamsin', 61, 62]], kept: 285700, span: 850, ev: [[340, 'depth', 'The party climbed from Depth 9 to Depth 14.'], [380, 'death', 'Aldric died to Captain Hask at Depth 14. He had no Blessing and lost 6% of a Level.'], [545, 'rare', 'Maela found the Rare Warlock Sash.'], [712, 'end', 'Stamina ran out and the party came home.']],
      death: 'aldric', plan: [13, 11, 23745], take: 'Brannoc takes 300 Cooked Swordfish from Storage.', left: '2 h 18 m' },
  };
  const MK = { lv: 'Level', rare: 'Rare find', death: 'Death', depth: 'Deeper', end: 'Home' };
  P.screen({
    id: 'return', title: 'While you were away', size: 'm',
    before: (c) => 'R-return-' + (c.stage === 'early' ? 'early' : 'advanced'),
    sub: (c) => DATA[c.stage].away,
    init(stage) { const D = DATA[stage]; return { risk: D.death ? 'Bold' : P.D[stage].risk, bless: !D.death, worn: false, ev: -1 }; },
    help: '<p>Your heroes keep hunting on the server while you are away. This card is what happened, in order.</p><p>Dispatch loot runs each hero\u2019s loot plan: marked stacks go to Storage or are sold. Rares and locked stacks stay.</p><p>A hero who died on Bold comes back at the hearth. A Blessing halves what the next death costs.</p>',
    css: `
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
      const best = '<div class="best"><span class="m-socket r-rare"><img src="' + IT(D.find[0]) + '"></span><div><span class="lbl">Best find, for ' + D.find[2] + '</span><h3>' + D.find[1] + '</h3><p><b>' + D.find[3].split('. ')[0] + '.</b> ' + D.find[3].split('. ').slice(1).join('. ') + '</p><p>' + D.find[4] + '</p></div>'
        + (s.worn ? '<span class="t-row" style="color:var(--leaf3);font-weight:700">She wears it</span>' : '<button class="m-btn primary" data-act="wear">Put it on ' + D.find[2] + '</button>') + '</div>';
      const lvs = '<div class="lvs">' + D.lv.map((x) => '<div class="lvh"><img src="' + P.SPRITE[x[0]] + '"><div><b>' + nm[x[0]] + '</b>' + (x[2] > x[1] ? '<span>Level ' + x[1] + ' to ' + x[2] + '</span>' : x[2] < x[1] ? '<span class="dn">Died. Level ' + x[1] + ' to ' + x[2] + '</span>' : '<span class="eq">Level ' + x[1] + '</span>') + '</div></div>').join('') + '</div>';
      const lane = '<div class="lane"><div class="ln"></div>' + D.ev.map((e, i) => '<span class="ev ' + e[1] + (s.ev === i ? ' on' : '') + '" style="left:' + Math.round(100 * e[0] / D.span) + '%" data-act="ev" data-i="' + i + '" title="' + MK[e[1]] + '"><i></i></span>').join('') + '<span class="tk" style="left:0">Left town</span><span class="tk" style="right:0">' + D.away + '</span></div>'
        + '<p class="evt">' + (s.ev >= 0 ? '<b>' + P.dur(D.ev[s.ev][0] * 60) + ' in.</b> ' + D.ev[s.ev][2] : 'The party kept <b>' + P.fmt(D.kept) + ' gp</b>. Press a mark on the line to read what happened there.') + '</p>';
      const todo = '<ul><li>Runs each hero\u2019s loot plan: <b>' + D.plan[0] + ' stacks to Storage, ' + D.plan[1] + ' sold for ' + P.fmt(D.plan[2]) + ' gp</b>. Rares stay.</li><li>' + D.take + '</li><li>All four go back to <b>' + d.ground + '</b> on <b>' + s.risk + '</b>, with ' + D.left + ' of hunting left today.</li>'
        + (dead ? (die ? '<li class="w"><b>' + nm[dead] + ' has no Blessing and can die again.</b> A death costs 6% of a Level.</li>' : s.risk === 'Bold' ? '<li>' + nm[dead] + ' is Blessed. A death would cost him 3% of a Level.</li>' : '<li>On ' + s.risk + ' nobody can die.</li>') : '') + '</ul>';
      const ctl = dead ? '<div class="ctl"><span class="t-meta">Risk</span><span class="r-seg">' + ['Steady', 'Bold'].map((r) => '<span data-act="risk" data-v="' + r + '" class="' + (s.risk === r ? 'on' : '') + '">' + r + '</span>').join('') + '</span>' + (die ? '<button class="m-btn sm" data-act="bless">Bless ' + nm[dead] + ' for 16,365 gp</button>' : '') + '</div>' : '';
      return '<div class="pad"><p class="say">' + D.head + '</p><div class="card m-parchment"><i class="m-clip tl"></i><i class="m-clip tr"></i>' + best + lvs + lane + '</div>'
        + '<div class="next m-iron-well"><h4>If you hunt again</h4>' + todo + ctl + '<div class="go"><button class="m-btn" data-act="rest">Stay in Havora</button><span class="sp"></span><span class="m-link" data-act="report" style="cursor:pointer">Full hunt report</span><button class="m-btn primary" data-act="again">Dispatch loot and hunt again' + (dead ? ' on ' + s.risk : '') + '</button></div></div></div>';
    },
    on: {
      ev(c, el) { c.s.ev = c.s.ev === +el.dataset.i ? -1 : +el.dataset.i; c.redraw(); },
      wear(c) { c.s.worn = true; c.toast(DATA[c.stage].find[2] + ' put on the ' + DATA[c.stage].find[1] + '. The old one is in her bag, marked to sell.'); c.redraw(); },
      risk(c, el) { c.s.risk = el.dataset.v; c.redraw(); },
      bless(c) { c.s.bless = true; c.d.gold -= 16365; c.toast(P.NAME[DATA[c.stage].death] + ' is Blessed. 16,365 gp taken.'); P.all(); },
      rest(c) { c.close(); c.toast('The party rests in Havora. Nothing was dispatched.'); },
      report(c) { c.open('report', {}); },
      again(c) { const D = DATA[c.stage]; c.d.gold += D.plan[2]; P.D[c.stage].risk = c.s.risk; P.G.scene = 'hunt'; c.close(); P.all(); c.toast('Stored ' + D.plan[0] + ' stacks, sold ' + D.plan[1] + ' for ' + P.fmt(D.plan[2]) + ' gp. The party is back in ' + c.d.ground + ' on ' + c.s.risk + '.'); },
    },
  });
})();
