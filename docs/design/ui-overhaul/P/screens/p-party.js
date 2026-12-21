/* PARTY (rework). The window answers one question: can these four go, and what stops them first. The roster is a picture. Under it
   sit three separate checks, in the order a hunt fails: who can enter, who can die, what runs out. Each check carries its own fix
   beside it. The headline is the first check that is not clean, and Enter says what it commits to. Risk lives here and nowhere else.
   A hero's bar, gear and orders are Hunt prep's (independent review: party-advanced, party-supply). */
(function () {
  const IT = P.IT;
  const BLESS = 16365;
  /* supplies a hero carries: [item, name, count, minutes it lasts, what happens after]. The shortest line is P.D[stage].lasts[hero]. */
  const SUP = {
    early: { aldric: [['cooked_shrimp', 'Cooked Shrimp', 131, 300, 'then Salted Shrimp from the store, 8 gp each']], brannoc: [['cooked_shrimp', 'Cooked Shrimp', 140, 340, 'then Salted Shrimp from the store, 8 gp each']],
      maela: [['turnip_juice', 'Turnip Juice', 23, 180, 'then Thin Turnip Juice from the store, 6 gp each'], ['chalked_water_rune', 'Chalked Water Rune', 180, 200, 'then she stops casting Green Sickness']], tamsin: [['bronze_arrows', 'Bronze Arrows', 0, null, 'never run out']] },
    advanced: { aldric: [['cooked_swordfish', 'Cooked Swordfish', 38, 250, 'then Salted Swordfish from the store, 20 gp each']], brannoc: [['cooked_swordfish', 'Cooked Swordfish', 260, 290, 'then Salted Swordfish from the store, 20 gp each']],
      maela: [['goldenroot_tea', 'Goldenroot Tea', 112, 170, 'then Thin Goldenroot Tea from the store, 78 gp each'], ['carved_water_rune', 'Carved Water Rune', 640, 300, 'then she stops casting Greater Mend']], tamsin: [['mithril_arrows', 'Mithril Arrows', 1840, 210, 'then arrows from the store, 2 gp for 2']] },
  };
  const RISK = { Careful: 'Nobody can die. The party stays shallow.', Steady: 'Nobody can die. The party falls back before a death.', Bold: 'Heroes can die. The party goes deepest and earns the most.' };
  const GROUND = { early: ['Levels 5 to 15', 'gray_dewclaw'], advanced: ['Levels 55 to 75', 'coffin_nail'] };
  const list = (a) => a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  function state(c) {
    const s = c.s, d = c.d, hs = P.HEROES;
    const lasts = Object.assign({}, d.lasts, s.lasts), order = hs.filter((h) => lasts[h] != null).sort((a, b) => lasts[a] - lasts[b]);
    const noBless = hs.filter((h) => !s.bless[h]), canDie = s.risk === 'Bold' ? noBless : [];
    return { lasts, first: order[0], min: lasts[order[0]], canDie, noBless };
  }
  P.screen({
    id: 'party', title: 'Party', key: 'Y', size: 'm',
    before: (c) => 'R-party-' + (c.s.sit === 'supply' ? 'supply' : c.stage === 'early' ? 'early' : 'advanced'),
    situations: [['ready', 'Ready'], ['bold', 'Two can die'], ['supply', 'Runs out soon']],
    tabs: () => [['party', 'Your party'], ['rules', 'Rules'], ['invites', 'Invites', 1]],
    init(stage, sit) {
      const s = { risk: P.D[stage].risk, bless: { aldric: true, brannoc: true, maela: true, tamsin: true }, lasts: {}, out: 'buy', hold: 'one', open: '', tab: 'party', fix: null };
      if (sit === 'bold') { s.risk = 'Bold'; s.bless.aldric = false; s.bless.tamsin = false; }
      if (sit === 'supply') { s.lasts.aldric = 9; s.out = 'home'; s.fix = { hero: 'aldric', n: 180, item: stage === 'early' ? 'Chalked Rupture Runes' : 'Carved Rupture Runes', icon: 'rune_blank', then: stage === 'early' ? 150 : 140 }; }
      return s;
    },
    help: '<p>Risk is the party\u2019s one danger setting. On Careful and Steady the party falls back before anyone dies. On Bold a hero without a Blessing can die, and a death costs 6% of a Level. A Blessing halves that and lasts for one death.</p><p>Every hero pays for their own supplies. When a hero runs out, the rule under Supplies decides: buy the plain kind from the store as they go, or bring the whole party home.</p><p>A hero\u2019s bar, gear and fighting orders are in Hunt prep.</p>',
    css: `
.top{display:flex;align-items:center;gap:12px;min-height:48px;margin-bottom:6px}.top .t-headline{flex:1}.top .t-headline.bad{color:var(--torch0)}
.dest{display:flex;align-items:center;gap:10px;margin-bottom:8px;font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4)}.dest b{color:var(--bone1);font:700 var(--t-row)/1.3 var(--sans)}.dest .sp{flex:1}.dest .m-link{cursor:pointer}
.ros{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:6px;background:var(--void)}
.seat{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px 6px;cursor:pointer;position:relative;min-width:0}
.seat.on{border-image-source:url(../img/m-socket-selected.png)}
.seat img{width:72px;height:102px;image-rendering:pixelated}
.seat b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.seat .t-meta{color:var(--stone4)}
.seat .pos{position:absolute;left:6px;top:4px;font:700 var(--t-label)/1 var(--lab);color:var(--stone4)}
.seat .tag{font:700 var(--t-label)/1.2 var(--sans);padding:1px 8px;margin-top:2px;white-space:nowrap}.tag.ok{color:var(--leaf5)}.tag.bad{color:var(--void);background:var(--torch0)}.tag.note{color:var(--bone0);box-shadow:inset 0 0 0 2px var(--iron1)}
.chk{display:grid;grid-template-columns:28px 1fr auto;gap:4px 12px;align-items:center;padding:10px 8px}.chk+.chk{box-shadow:inset 0 2px 0 var(--void),inset 0 4px 0 var(--iron0)}
.chk .dot{width:20px;height:20px;background:var(--leaf5);box-shadow:0 0 0 2px var(--void),0 0 0 4px var(--iron1)}.chk.bad .dot{background:var(--torch0)}
.chk h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3)}.chk p{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.chk p b{color:var(--bone1)}.chk.bad p.w b{color:var(--torch0)}
.chk .ctl{grid-column:2/-1;display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:2px}.chk .ctl .t-meta{color:var(--stone4)}
.chk .m-link{cursor:pointer}
.bars{grid-column:2/-1;display:grid;grid-template-columns:auto 1fr auto;gap:3px 10px;align-items:center;margin-top:4px}
.bars span{font:500 var(--t-meta)/1.2 var(--sans);color:var(--bone0)}.bars .v{color:var(--bone1);font-weight:700;text-align:right}.bars .first span,.bars .first .v{color:var(--torch0)}
.bars .tr{height:8px;background:var(--void);box-shadow:inset 0 0 0 2px var(--iron0)}.bars .tr i{display:block;height:100%;background:var(--bone0)}.bars .first .tr i{background:var(--torch0)}.bars>div{display:contents}
.sup{margin-top:6px;padding:8px 10px}.sup h4{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1);margin-bottom:4px}
.sup .ln{display:grid;grid-template-columns:36px 1fr auto;gap:10px;align-items:center;padding:3px 0}.sup img{width:32px;height:32px}.sup .ln b{color:var(--bone1);font:700 var(--t-row)/1.2 var(--sans)}.sup .t-meta{color:var(--stone4);display:block}.sup .v{font:700 var(--t-row)/1 var(--sans);color:var(--bone1)}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
.rule{padding:10px 8px}.rule+.rule{box-shadow:inset 0 2px 0 var(--void),inset 0 4px 0 var(--iron0)}.rule h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin-bottom:4px}.rule p{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0);margin-top:6px}
.inv{display:flex;align-items:center;gap:12px;padding:10px 8px}.inv p{flex:1;font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.inv b{color:var(--bone1)}
.compact .seat img{width:48px;height:68px}.compact .chk{padding:6px 8px}.compact .top{min-height:40px;margin-bottom:2px}
`,
    render(c) {
      const s = c.s, d = c.d, st = state(c), nm = P.NAME, town = P.G.scene === 'town';
      if (s.tab === 'rules') return '<div class="pad"><div class="rule"><h4>Who holds the pack</h4><span class="r-seg"><span data-act="hold" data-v="turns" class="' + (s.hold === 'turns' ? 'on' : '') + '">Take turns</span><span data-act="hold" data-v="one" class="' + (s.hold === 'one' ? 'on' : '') + '">One tank holds</span></span><p>' + (s.hold === 'one' ? 'Brannoc holds every pack. Under a quarter health he lets go until he is healed.' : 'Brannoc and Aldric swap after each pack.') + '</p></div>'
        + '<div class="rule"><h4>Who leads</h4><p style="margin-top:0"><b style="color:var(--bone1)">Brannoc leads.</b> The leader walks in front and picks what the party fights.</p><p><button class="m-btn sm" data-act="lead">Hand the lead to Aldric</button></p></div>'
        + '<div class="rule"><h4>The party</h4><p style="margin-top:0;display:flex;gap:8px"><button class="m-btn sm" data-act="soon">Invite a player</button><button class="m-btn sm" data-act="soon">Leave party</button></p></div></div>';
      if (s.tab === 'invites') return '<div class="pad">' + (s.invDone ? '<p class="t-row" style="padding:12px 8px;color:var(--stone4)">No invites are waiting.</p>' : '<div class="inv"><p><b>Hale</b>, a Level 62 Mage, asks to join for ' + d.ground + '. One of your four steps out while Hale hunts with you.</p><button class="m-btn sm" data-act="inv" data-v="0">Decline</button><button class="m-btn primary" data-act="inv" data-v="1">Let Hale join</button></div>') + '</div>';
      const die = st.canDie, soon = st.min < 60;
      /* the headline is the first check that is not clean */
      let head, bad = true, prim;
      const enter = (label, cls) => '<button class="m-btn ' + cls + '" data-act="enter" ' + (town ? '' : 'disabled') + '>' + (town ? label : 'Already hunting') + '</button>';
      if (die.length) { head = list(die.map((h) => nm[h])) + ' can die on Bold. ' + (die.length > 1 ? 'They have' : nm[die[0]] + ' has') + ' no Blessing.'; prim = '<button class="m-btn primary" data-act="bless">Bless ' + (die.length > 1 ? (die.length === 2 ? 'both' : 'all ' + die.length) : nm[die[0]]) + ' for ' + P.fmt(BLESS * die.length) + ' gp</button>' + enter('Enter anyway', ''); }
      else if (soon) { head = nm[st.first] + ' has runes for about ' + st.min + ' minutes. ' + (s.out === 'home' ? 'Then the whole party comes home.' : 'Then ' + nm[st.first] + ' fights without them.'); prim = (s.fix ? '<button class="m-btn primary" data-act="fix">Withdraw ' + s.fix.n + ' from Storage</button>' : '') + enter('Enter anyway', ''); }
      else { bad = false; head = 'Ready for about ' + P.dur(st.min * 60) + '. ' + nm[st.first] + '\u2019s ' + SUP[c.stage][st.first][0][1] + ' runs out first.'; prim = enter('Enter on ' + s.risk, 'primary'); }
      const tag = (h) => die.includes(h) ? '<span class="tag bad">Can die</span>' : soon && h === st.first ? '<span class="tag bad">' + st.min + ' m of runes</span>' : h === st.first ? '<span class="tag note">Runs out first</span>' : '<span class="tag ok">Ready</span>';
      const POS = ['Front', '2nd', '3rd', 'Back'], ORD = ['brannoc', 'aldric', 'tamsin', 'maela'];
      const ros = '<div class="ros">' + ORD.map((h, i) => '<div class="seat m-iron-well ' + (s.open === h ? 'on' : '') + '" data-act="open" data-h="' + h + '"><span class="pos">' + POS[i] + '</span><img src="' + P.SPRITE[h] + '"><b>' + nm[h] + '</b><span class="t-meta">' + P.ROLE[h] + ', Level ' + d.hero[h].lv + '</span>' + tag(h) + '</div>').join('') + '</div>';
      let sup = '';
      if (s.open) { const h = s.open; sup = '<div class="sup m-iron-well"><h4>What ' + nm[h] + ' carries</h4>' + SUP[c.stage][h].map((r) => '<div class="ln"><img src="' + IT(r[0]) + '"><div><b>' + (r[2] ? P.fmt(r[2]) + ' ' : '') + r[1] + '</b><span class="t-meta">' + r[4] + '</span></div><span class="v">' + (r[3] ? P.dur(r[3] * 60) : '') + '</span></div>').join('')
        + '<div class="ln"><span></span><span class="m-link" data-act="prep" style="cursor:pointer">' + nm[h] + '\u2019s bar, gear and orders are in Hunt prep</span><span></span></div></div>'; }
      const max = Math.max(...P.HEROES.map((h) => st.lasts[h] || 0));
      const bars = '<div class="bars">' + ORD.map((h) => '<div class="' + (h === st.first ? 'first' : '') + '"><span>' + nm[h] + '</span><span class="tr"><i style="width:' + (st.lasts[h] == null ? 100 : Math.max(2, Math.round(100 * st.lasts[h] / max))) + '%"></i></span><span class="v">' + (st.lasts[h] == null ? 'Never runs out' : P.dur(st.lasts[h] * 60)) + '</span></div>').join('') + '</div>';
      const g = GROUND[c.stage];
      return '<div class="pad' + (c.compact ? ' compact' : '') + '"><div class="top"><span class="t-headline' + (bad ? ' bad' : '') + '">' + head + '</span>' + prim + '</div>'
        + '<div class="dest"><span>Next hunt</span><b>' + d.ground + '</b><span>' + g[0] + '. About ' + P.fmt(d.xphAvg) + ' XP an hour for each hero.</span><span class="sp"></span><span class="m-link" data-act="map">Change</span></div>'
        + ros + sup
        + '<div class="chk"><i class="dot"></i><div><h4>Who can go</h4><p>All four can enter. ' + g[0] + ', and your heroes are ' + (d.hero.maela.lv === d.hero.aldric.lv ? 'all Level ' + d.hero.maela.lv : 'Level ' + d.hero.maela.lv + ' to ' + d.hero.aldric.lv) + '.</p></div><span></span></div>'
        + '<div class="chk ' + (die.length ? 'bad' : '') + '"><i class="dot"></i><div><h4>Who can die</h4><p class="w">' + (die.length ? '<b>' + list(die.map((h) => nm[h])) + '.</b> A death costs 6% of a Level, 3% with a Blessing.' : s.risk === 'Bold' ? 'All four are Blessed. A death costs 3% of a Level.' : 'Nobody on ' + s.risk + '.') + '</p></div><span></span>'
        + '<div class="ctl"><span class="t-meta">Risk</span><span class="r-seg">' + Object.keys(RISK).map((r) => '<span data-act="risk" data-v="' + r + '" class="' + (s.risk === r ? 'on' : '') + '" title="' + RISK[r] + '">' + r + '</span>').join('') + '</span><span class="t-meta">' + RISK[s.risk] + '</span></div></div>'
        + '<div class="chk ' + (soon ? 'bad' : '') + '"><i class="dot"></i><div><h4>What runs out</h4><p class="w"><b>' + nm[st.first] + ' first, after about ' + P.dur(st.min * 60) + '.</b> ' + (s.out === 'home' ? 'Then the whole party comes home.' : 'Then each hero buys the plain kind from the store as they go.') + '</p></div>' + (s.fix ? '<button class="m-btn sm" data-act="fix">Withdraw ' + s.fix.n + ' ' + s.fix.item + '</button>' : '<span></span>')
        + bars + '<div class="ctl"><span class="t-meta">When a hero runs out</span><span class="r-seg"><span data-act="out" data-v="buy" class="' + (s.out === 'buy' ? 'on' : '') + '">Buy from the store</span><span data-act="out" data-v="home" class="' + (s.out === 'home' ? 'on' : '') + '">All come home</span></span></div></div></div>';
    },
    on: {
      open(c, el) { c.s.open = c.s.open === el.dataset.h ? '' : el.dataset.h; c.redraw(); },
      risk(c, el) { c.s.risk = el.dataset.v; c.redraw(); },
      out(c, el) { c.s.out = el.dataset.v; c.redraw(); },
      hold(c, el) { c.s.hold = el.dataset.v; c.redraw(); },
      bless(c) { const die = state(c).canDie, cost = BLESS * die.length; die.forEach((h) => { c.s.bless[h] = true; }); c.d.gold -= cost; c.toast(list(die.map((h) => P.NAME[h])) + (die.length > 1 ? ' are' : ' is') + ' Blessed. ' + P.fmt(cost) + ' gp taken.'); P.all(); },
      fix(c) { const f = c.s.fix; c.s.lasts[f.hero] = f.then; c.s.fix = null; c.toast(P.NAME[f.hero] + ' took ' + f.n + ' ' + f.item + ' from Storage. They last about ' + P.dur(f.then * 60) + ' now.'); c.redraw(); },
      enter(c) { const st = state(c); P.D[c.stage].risk = c.s.risk; P.G.scene = 'hunt'; c.close(); P.all(); c.toast('The party enters ' + c.d.ground + ' on ' + c.s.risk + '.' + (st.canDie.length ? ' ' + list(st.canDie.map((h) => P.NAME[h])) + ' can die.' : '')); },
      map(c) { c.open('map', {}); }, prep(c) { c.open('prep', {}); },
      lead(c) { c.toast('Aldric leads now. He walks in front and picks what the party fights.'); },
      soon(c) { c.toast('This button is not wired in the prototype.'); },
      inv(c, el) { c.s.invDone = 1; c.toast(el.dataset.v === '1' ? 'Hale joined. Aldric steps out while Hale hunts with you.' : 'Invite declined.'); c.redraw(); },
    },
  });
})();
