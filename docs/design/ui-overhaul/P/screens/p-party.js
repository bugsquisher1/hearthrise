/* PARTY (rework). The window answers one question: can these four go, and what stops them first. The roster is a picture. Under it
   sit three separate checks, in the order a hunt fails: who can enter, who can die, what runs out. Each check carries its own fix
   beside it. The headline is the first check that is not clean, and Enter says what it commits to. Risk lives here and nowhere else.
   A hero's bar, gear and orders are Hunt prep's (independent review: party-advanced, party-supply). */
(function () {
  const IT = P.IT;
  const BLESS = 16365;
  /* supplies a hero carries: [item, name, count, minutes it lasts, what happens after]. The shortest line is P.D[stage].lasts[hero]. */
  const SUP = {
    early: { aldric: [['cooked_shrimp', 'Cooked Shrimp', 131, 300, 'Refill: Salted Shrimp, 8 gp']], brannoc: [['cooked_shrimp', 'Cooked Shrimp', 140, 340, 'Refill: Salted Shrimp, 8 gp']],
      maela: [['turnip_juice', 'Turnip Juice', 23, 180, 'Refill: Thin Turnip Juice, 6 gp'], ['chalked_water_rune', 'Chalked Water Rune', 180, 200, 'Required: Green Sickness']], tamsin: [['bronze_arrows', 'Bronze Arrows', 0, null, 'Not consumed']] },
    advanced: { aldric: [['cooked_swordfish', 'Cooked Swordfish', 38, 250, 'Refill: Salted Swordfish, 20 gp']], brannoc: [['cooked_swordfish', 'Cooked Swordfish', 260, 290, 'Refill: Salted Swordfish, 20 gp']],
      maela: [['goldenroot_tea', 'Goldenroot Tea', 112, 170, 'Refill: Thin Goldenroot Tea, 78 gp'], ['carved_water_rune', 'Carved Water Rune', 640, 300, 'Required: Greater Mend']], tamsin: [['mithril_arrows', 'Mithril Arrows', 1840, 210, 'Refill: Arrows, 1 gp']] },
  };
  const RISK = { Careful: 'Lowest risk and rewards. No death possible.', Steady: 'Moderate risk and rewards. No death possible.', Bold: 'Highest risk and rewards. Death possible.' };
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
    situations: [['ready', 'Ready'], ['bold', 'Death Possible'], ['supply', 'Low Supplies']],
    tabs: () => [['party', 'Roster'], ['rules', 'Tactics'], ['invites', 'Invites', 1]],
    init(stage, sit) {
      const s = { risk: P.D[stage].risk, bless: { aldric: true, brannoc: true, maela: true, tamsin: true }, lasts: {}, out: 'buy', hold: 'one', open: '', tab: 'party', fix: null };
      if (sit === 'bold') { s.risk = 'Bold'; s.bless.aldric = false; s.bless.tamsin = false; }
      if (sit === 'supply') { s.lasts.aldric = 9; s.out = 'home'; s.fix = { hero: 'aldric', n: 180, item: stage === 'early' ? 'Chalked Rupture Runes' : 'Carved Rupture Runes', icon: 'rune_blank', then: stage === 'early' ? 150 : 140 }; }
      return s;
    },
    help: '<div class="kv"><b>Risk</b><span>Careful and Steady: the party retreats before a death. Bold: death possible.</span><b>Experience Loss</b><span>6% of the experience required for the level. 3% with a Blessing.</span><b>Blessing</b><span>Consumed on death.</span><b>Supplies</b><span>Paid by each hero. When Empty sets what happens after the first hero runs out.</span></div>',
    css: `
.top{display:flex;align-items:flex-end;gap:14px;margin-bottom:8px}.top .sp,.alert .sp{flex:1}.top .gr{display:flex;flex-direction:column;gap:2px}.top .gr b{font:700 var(--t-headline)/1.1 var(--sc);letter-spacing:.04em;color:var(--bone1)}.k,.lab{font:700 var(--t-label)/1.2 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--stone4)}.lab{margin:8px 0 4px}.top .m-link{cursor:pointer;margin-bottom:3px}
.alert{display:flex;align-items:center;gap:12px;padding:6px 10px;margin-bottom:8px;box-shadow:inset 4px 0 0 var(--torch0),inset 0 0 0 2px var(--iron0);background:var(--void)}.alert .k{color:var(--torch0)}.alert b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}
.cols{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 20px;margin-top:8px}.cols.two{grid-template-columns:1fr 1fr;margin-top:0}.cols .blk+.blk{box-shadow:none}.empty{font:700 var(--t-label)/1.2 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--stone4);padding:28px 8px;text-align:center}
.dest{display:flex;align-items:center;gap:10px;margin-bottom:8px;font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4)}.dest b{color:var(--bone1);font:700 var(--t-row)/1.3 var(--sans)}.dest .sp{flex:1}.dest .m-link{cursor:pointer}
.ros{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:6px;background:var(--void)}
.seat{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px 6px;cursor:pointer;position:relative;min-width:0}
.seat.on{border-image-source:url(../img/m-socket-selected.png)}
.seat img{width:72px;height:102px;image-rendering:pixelated}
.seat b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.seat .t-meta{color:var(--stone4)}
.seat .pos{position:absolute;left:6px;top:4px;font:700 var(--t-label)/1 var(--lab);color:var(--stone4)}
.seat .tag{font:700 var(--t-label)/1.2 var(--sans);padding:1px 8px;margin-top:2px;white-space:nowrap}.tag.ok{color:var(--leaf5)}.tag.bad{color:var(--void);background:var(--torch0)}.tag.note{color:var(--bone0);box-shadow:inset 0 0 0 2px var(--iron1)}
.blk{padding:8px 4px 6px}.blk+.blk{box-shadow:inset 0 2px 0 var(--void),inset 0 4px 0 var(--iron0)}.blk h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin-bottom:2px}.rows{display:grid;grid-template-columns:1fr auto;gap:4px 16px;align-items:center}.rows>span:not(.r-seg){font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.rows>b{font:700 var(--t-row)/1.3 var(--sans);color:var(--bone1);text-align:right;font-variant-numeric:lining-nums tabular-nums}.rows>b.ok{color:var(--leaf5)}.rows>b.no{color:var(--torch0)}.rows>.r-seg{justify-self:end}.fn{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4);margin-top:4px}
.blk .stat{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.blk .stat b{color:var(--bone1)}.blk.bad .stat b{color:var(--torch0)}.blk .ctl{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px}.blk .ctl .t-meta{color:var(--stone4)}
.chk{display:grid;grid-template-columns:28px 1fr auto;gap:4px 12px;align-items:center;padding:10px 8px}.chk+.chk{box-shadow:inset 0 2px 0 var(--void),inset 0 4px 0 var(--iron0)}
.chk .dot{width:20px;height:20px;background:var(--leaf5);box-shadow:0 0 0 2px var(--void),0 0 0 4px var(--iron1)}.chk.bad .dot{background:var(--torch0)}
.chk h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3)}.chk p{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.chk p b{color:var(--bone1)}.chk.bad p.w b{color:var(--torch0)}
.chk .ctl{grid-column:2/-1;display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:2px}.chk .ctl .t-meta{color:var(--stone4)}
.chk .m-link{cursor:pointer}
.bars{display:grid;grid-template-columns:auto 1fr auto;gap:3px 10px;align-items:center;margin-top:4px}
.bars span{font:500 var(--t-meta)/1.2 var(--sans);color:var(--bone0)}.bars .v{color:var(--bone1);font-weight:700;text-align:right}.bars .first span,.bars .first .v{color:var(--torch0)}
.bars .tr{height:8px;background:var(--void);box-shadow:inset 0 0 0 2px var(--iron0)}.bars .tr i{display:block;height:100%;background:var(--bone0)}.bars .first .tr i{background:var(--torch0)}.bars>div{display:contents}
.sup{margin-top:6px;padding:8px 10px}.sup h4{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1);margin-bottom:4px}
.sup .ln{display:grid;grid-template-columns:36px 1fr auto 84px;gap:10px;align-items:center;padding:3px 0}.sup img{width:32px;height:32px}.sup .ln b{color:var(--bone1);font:700 var(--t-row)/1.2 var(--sans)}.sup .t-meta{color:var(--stone4);display:block}.sup .v,.sup .q{font:700 var(--t-row)/1 var(--sans);color:var(--bone1);text-align:right;font-variant-numeric:tabular-nums}.sup .q{color:var(--bone0)}.sup .ctl{display:flex;margin-top:4px}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
.rule{padding:10px 8px}.rule+.rule{box-shadow:inset 0 2px 0 var(--void),inset 0 4px 0 var(--iron0)}.rule h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin-bottom:4px}.rule p{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0);margin-top:6px}
.inv{display:flex;align-items:center;gap:14px;padding:10px 8px}.inv img{width:48px;height:68px;image-rendering:pixelated}.inv .who{display:flex;flex-direction:column}.inv .who b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.inv .rows{flex:1;max-width:320px;margin-left:12px}
.compact .seat img{width:48px;height:68px}.compact .chk{padding:6px 8px}.compact .top{min-height:40px;margin-bottom:2px}
`,
    render(c) {
      const s = c.s, d = c.d, st = state(c), nm = P.NAME, town = P.G.scene === 'town';
      const seg = (act, cur, opts) => '<span class="r-seg">' + opts.map((o) => '<span data-act="' + act + '" data-v="' + o[0] + '" class="' + (cur === o[0] ? 'on' : '') + '">' + o[1] + '</span>').join('') + '</span>';
      if (s.tab === 'rules') return '<div class="pad"><div class="cols two"><div class="blk"><h4>Tanking</h4>' + seg('hold', s.hold, [['turns', 'Rotate'], ['one', 'Single Tank']])
        + '<div class="rows" style="margin-top:8px">' + (s.hold === 'one' ? '<span>Tank</span><b>Brannoc</b><span>Release Threshold</span><b>25% Health</b>' : '<span>Tanks</span><b>Brannoc, Aldric</b><span>Swap</span><b>Each Pack</b>') + '</div></div>'
        + '<div class="blk"><h4>Party Leader</h4><div class="rows"><span>Leader</span><b>' + (s.lead || 'Brannoc') + '</b><span>Target Selection</span><b>Leader</b></div><div class="ctl"><button class="m-btn sm" data-act="lead">Transfer Leadership</button></div></div></div>'
        + '<div class="blk"><h4>Membership</h4><div class="ctl" style="margin-top:2px"><button class="m-btn sm" data-act="soon">Invite Player</button><button class="m-btn sm" data-act="soon">Leave Party</button></div></div></div>';
      if (s.tab === 'invites') return '<div class="pad">' + (s.invDone ? '<p class="empty">No Pending Invites</p>' : '<div class="inv"><img src="' + P.SPRITE.maela + '"><div class="who"><b>Hale</b><span class="t-meta">Level 62 Mage</span></div><div class="rows"><span>Hunting Ground</span><b>' + d.ground + '</b><span>Replaces</span><b>Aldric</b></div><button class="m-btn sm" data-act="inv" data-v="0">Decline</button><button class="m-btn primary" data-act="inv" data-v="1">Accept</button></div>') + '</div>';
      const die = st.canDie, soon = st.min < 60, g = GROUND[c.stage], range = g[0].replace('Levels ', '').replace(' to ', '\u2013');
      const enter = (cls) => '<button class="m-btn ' + cls + '" data-act="enter" ' + (town ? '' : 'disabled') + '>' + (town ? 'Enter Hunt' : 'Hunt in Progress') + '</button>';
      let alert = '';
      if (die.length) alert = '<div class="alert"><span class="k">Death Possible</span><b>' + die.map((h) => nm[h]).join(', ') + '</b><span class="sp"></span><button class="m-btn primary sm" data-act="bless">Buy ' + (die.length > 1 ? die.length + ' Blessings' : 'Blessing') + ' \u00b7 ' + P.fmt(BLESS * die.length) + ' gp</button></div>';
      else if (soon) alert = '<div class="alert"><span class="k">Low Supplies</span><b>' + nm[st.first] + ' \u00b7 ' + P.dur(st.min * 60) + '</b><span class="sp"></span>' + (s.fix ? '<button class="m-btn primary sm" data-act="fix">Withdraw ' + s.fix.n + ' ' + s.fix.item + '</button>' : '') + '</div>';
      const tag = (h) => die.includes(h) ? '<span class="tag bad">At Risk</span>' : soon && h === st.first ? '<span class="tag bad">Low Supplies</span>' : '';
      const POS = ['Front', '2nd', '3rd', 'Back'], ORD = ['brannoc', 'aldric', 'tamsin', 'maela'];
      const ros = '<div class="ros">' + ORD.map((h, i) => '<div class="seat m-iron-well ' + (s.open === h ? 'on' : '') + '" data-act="open" data-h="' + h + '"><span class="pos">' + POS[i] + '</span><img src="' + P.SPRITE[h] + '"><b>' + nm[h] + '</b><span class="t-meta">Level ' + d.hero[h].lv + ' ' + P.ROLE[h] + '</span>' + tag(h) + '</div>').join('') + '</div>';
      let sup = '';
      if (s.open) { const h = s.open; sup = '<div class="sup m-iron-well"><h4>' + nm[h] + ' \u00b7 Supplies</h4>' + SUP[c.stage][h].map((r) => '<div class="ln"><img src="' + IT(r[0]) + '"><div><b>' + r[1] + '</b><span class="t-meta">' + r[4] + '</span></div><span class="q">' + (r[2] ? '\u00d7' + P.fmt(r[2]) : '') + '</span><span class="v">' + (r[3] ? P.dur(r[3] * 60) : 'Unlimited') + '</span></div>').join('')
        + '<div class="ctl"><span class="sp" style="flex:1"></span><button class="m-btn sm" data-act="prep">Hunt Prep</button></div></div>'; }
      const max = Math.max(...P.HEROES.map((h) => st.lasts[h] || 0));
      const bars = '<div class="bars">' + ORD.map((h) => '<div class="' + (h === st.first ? 'first' : '') + '"><span>' + nm[h] + '</span><span class="tr"><i style="width:' + (st.lasts[h] == null ? 100 : Math.max(2, Math.round(100 * st.lasts[h] / max))) + '%"></i></span><span class="v">' + (st.lasts[h] == null ? '\u221e' : P.dur(st.lasts[h] * 60)) + '</span></div>').join('') + '</div>';
      const loss = s.risk === 'Bold' ? (die.length ? '6%*' : '3%*') : 'None';
      return '<div class="pad' + (c.compact ? ' compact' : '') + '">'
        + '<div class="top"><div class="gr"><span class="k">Hunting Ground</span><b>' + d.ground + '</b></div><span class="m-link" data-act="map">Change</span><span class="sp"></span>' + enter(alert ? '' : 'primary') + '</div>'
        + alert + ros + sup
        + '<div class="cols">'
        + '<div class="blk"><h4>Entry Requirements</h4><div class="rows"><span>Level Range</span><b>' + range + '</b><span>Party Eligibility</span><b class="ok">\u2713 4 / 4</b><span>Experience</span><b>' + P.fmt(d.xphAvg) + ' XP/h</b></div></div>'
        + '<div class="blk"><h4>Death Penalty</h4>' + seg('risk', s.risk, Object.keys(RISK).map((r) => [r, r]))
        + '<div class="rows" style="margin-top:8px"><span>Blessings</span><b class="' + (st.noBless.length ? (s.risk === 'Bold' ? 'no' : '') : 'ok') + '">' + (st.noBless.length ? '' : '\u2713 ') + (4 - st.noBless.length) + ' / 4</b>'
        + '<span>Experience Loss</span><b class="' + (die.length ? 'no' : '') + '">' + loss + '</b></div>'
        + '<p class="fn">' + RISK[s.risk] + (s.risk === 'Bold' ? '<br>* ' + (die.length ? '6%' : '3%') + ' of the experience required for the level.' + (die.length ? ' 3% with a Blessing.' : '') : '') + '</p></div>'
        + '<div class="blk"><h4>Supplies</h4><div class="rows"><span>Estimated Duration</span><b class="' + (soon ? 'no' : '') + '">' + P.dur(st.min * 60) + '</b></div>' + bars
        + '<div class="lab">When Empty</div>' + seg('out', s.out, [['buy', 'Buy From Store'], ['home', 'Return Home']]) + '</div>'
        + '</div></div>';
    },
    on: {
      open(c, el) { c.s.open = c.s.open === el.dataset.h ? '' : el.dataset.h; c.redraw(); },
      risk(c, el) { c.s.risk = el.dataset.v; c.redraw(); },
      out(c, el) { c.s.out = el.dataset.v; c.redraw(); },
      hold(c, el) { c.s.hold = el.dataset.v; c.redraw(); },
      bless(c) { const die = state(c).canDie, cost = BLESS * die.length; die.forEach((h) => { c.s.bless[h] = true; }); c.d.gold -= cost; c.toast('Blessings purchased: ' + die.length + '. \u2212' + P.fmt(cost) + ' gp'); P.all(); },
      fix(c) { const f = c.s.fix; c.s.lasts[f.hero] = f.then; c.s.fix = null; c.toast('Withdrawn: ' + f.n + ' ' + f.item); c.redraw(); },
      enter(c) { const st = state(c); P.D[c.stage].risk = c.s.risk; P.G.scene = 'hunt'; c.close(); P.all(); c.toast('Entered ' + c.d.ground + '. Risk: ' + c.s.risk); },
      map(c) { c.open('map', {}); }, prep(c) { c.open('prep', {}); },
      lead(c) { c.s.lead = c.s.lead === 'Aldric' ? 'Brannoc' : 'Aldric'; c.toast('Party Leader: ' + c.s.lead); c.redraw(); },
      soon(c) { c.toast('Not available in the prototype'); },
      inv(c, el) { c.s.invDone = 1; c.toast(el.dataset.v === '1' ? 'Hale joined the party' : 'Invite declined'); c.redraw(); },
    },
  });
})();
