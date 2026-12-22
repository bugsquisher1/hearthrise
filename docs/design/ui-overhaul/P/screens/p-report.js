/* HUNT REPORT (refine). Two numbers lead and both say exactly what they are: an average for one hero, and the party's profit. The four
   heroes are drawn as bars so the spread is seen, not read. How close it came is two separate facts on one health line (who dipped
   lowest, and where the party falls back), not a word in a button. No plank backdrop behind numbers. Premium is one quiet line.
   (independent review: report-advanced.) */
(function () {
  const IT = P.IT;
  const LOW = { early: { aldric: 71, brannoc: 58, maela: 88, tamsin: 92, by: { brannoc: '3 Gray Wolves' }, back: 0 }, advanced: { aldric: 52, brannoc: 19, maela: 41, tamsin: 77, by: { brannoc: 'Barrow Knight', maela: 'Barrow Knight' }, back: 3 } };
  const FIRES = [412, 388, 301, 22, 64, 143, 96, 9, 131, 204, 0, 0, 0, 0];
  P.screen({
    id: 'report', title: 'Hunt Report', key: 'L', size: 'm',
    before: (c) => 'R-report-' + (c.s.tab === 'bar' ? 'bar' : c.s.tab === 'supplies' ? 'supplies' : c.stage === 'early' ? 'early' : 'advanced'),
    sub: (c) => c.d.ground + ' \u00b7 ' + c.d.huntClock,
    tabs: () => [['tally', 'Summary'], ['bar', 'Ability Usage'], ['supplies', 'Supply Consumption']],
    init() { return { tab: 'tally' }; },
    help: '<div class="kv"><b>Experience / Hero</b><span>Mean of the four hero rates, rounded to 100.</span><b>Party Profit</b><span>Coins and loot shop value, less store purchases.</span><b>Rates</b><span>Shown after 10 minutes.</span></div>',
    css: `
.rows{display:grid;grid-template-columns:auto auto;justify-content:start;gap:3px 32px;margin-top:8px}.rows span{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.rows b{font:700 var(--t-row)/1.3 var(--sans);color:var(--bone1);text-align:right}
.say{font:500 var(--t-headline)/1.3 var(--sans);color:var(--bone1);margin-bottom:10px}.say b{color:var(--gold)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.big{padding:8px 14px}.big span{display:block;font:500 var(--t-meta)/1.2 var(--sans);color:var(--stone4)}.big b{font:700 34px/1.15 var(--head);color:var(--bone1)}.big small{font:500 var(--t-meta)/1 var(--sans);color:var(--stone4);margin-left:6px}
h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin:14px 0 6px;display:flex;align-items:baseline}h4 small{font:500 var(--t-meta)/1 var(--sans);color:var(--stone4);letter-spacing:0;margin-left:auto}
.hr{display:grid;grid-template-columns:40px 90px 1fr 92px 96px;gap:10px;align-items:center;padding:3px 0}.hr img{width:36px;height:51px;image-rendering:pixelated}.hr b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}
.hr .tr{height:14px;background:var(--void);box-shadow:inset 0 0 0 2px var(--iron0);position:relative}.hr .tr i{position:absolute;left:0;top:0;bottom:0;background:var(--br3)}.hr .tr u{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--bone1)}
.hr .v{font:700 var(--t-row)/1 var(--sans);color:var(--bone1);text-align:right;font-variant-numeric:lining-nums tabular-nums}.hr .v small{display:block;font:500 14px/1.2 var(--sans);color:var(--stone4)}
.hl{position:relative;height:74px;margin:6px 8px 0}.hl .bar{position:absolute;left:0;right:0;top:34px;height:10px;background:linear-gradient(90deg,var(--blood0) 0 25%,var(--iron0) 25% 100%);box-shadow:0 0 0 2px var(--void)}
.hl .fb{position:absolute;left:25%;top:26px;bottom:8px;width:2px;background:var(--torch0)}.hl .fb span{position:absolute;left:6px;bottom:-6px;white-space:nowrap;font:500 14px/1 var(--sans);color:var(--torch0)}
.hl .pin{position:absolute;top:0;transform:translateX(-50%);text-align:center;font:700 var(--t-label)/1.1 var(--sans);color:var(--bone1);white-space:nowrap}.hl .pin::after{content:"";display:block;width:2px;height:18px;margin:2px auto 0;background:var(--bone1)}.hl .pin.low{color:var(--torch0)}.hl .pin.low::after{background:var(--torch0)}
.hl .ax{position:absolute;top:48px;font:500 14px/1 var(--sans);color:var(--stone4)}
.note{font:500 var(--t-row)/1.35 var(--sans);color:var(--bone0);margin-top:6px}.note b{color:var(--bone1)}
.q{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4);margin-top:12px}
.fr{display:grid;grid-template-columns:28px 36px 1fr 1.2fr 70px;gap:10px;align-items:center;padding:3px 4px}.fr+.fr{box-shadow:inset 0 2px 0 var(--void)}.fr img{width:32px;height:32px}.fr .no{color:var(--stone4);font:700 var(--t-label)/1 var(--sans)}.fr b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}
.fr .tr{height:10px;background:var(--void)}.fr .tr i{display:block;height:100%;background:var(--br3)}.fr .v{text-align:right;font:700 var(--t-row)/1 var(--sans);color:var(--bone1)}.fr.zero b,.fr.zero .v{color:var(--torch0)}
.sr{display:grid;grid-template-columns:36px 1fr auto auto;gap:12px;align-items:center;padding:5px 4px}.sr+.sr{box-shadow:inset 0 2px 0 var(--void)}.sr img{width:32px;height:32px}.sr b{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.sr span{font:500 var(--t-meta)/1.2 var(--sans);color:var(--stone4)}.sr .v{font:700 var(--t-row)/1 var(--sans);color:var(--bone1)}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
`,
    render(c) {
      const s = c.s, d = c.d, hs = P.HEROES, early = c.stage === 'early', L = LOW[c.stage];
      if (s.tab === 'bar') { const b = P.BAR[c.stage].slots, f = early ? [3, 5, 14, 9] : FIRES, mx = Math.max(...f);
        return '<div class="pad"><h4 style="margin-top:0">Maela' + (early ? '' : '<small>Unused Slots: 1 \u00b7 Fallback Slots: 3</small>') + '</h4><div class="m-list-well">' + b.map((x, i) => '<div class="fr ' + (x.st === 'never' ? 'zero' : '') + '"><span class="no">' + (i + 1) + '</span><img src="' + x.i + '"><b>' + x.n + '</b><span class="tr"><i style="width:' + Math.round(100 * (f[i] || 0) / mx) + '%"></i></span><span class="v">' + (f[i] || 0) + '</span></div>').join('') + '</div>'
          + '<p class="q" style="display:flex;align-items:center;gap:10px">Activations This Hunt<span style="flex:1"></span><button class="m-btn sm" data-act="prep">Hunt Prep</button></p></div>'; }
      if (s.tab === 'supplies') return '<div class="pad"><div class="two"><div class="big m-iron-well"><span>Store Purchases</span><b>' + (early ? '0' : '1,170') + '</b><small>gp</small></div><div class="big m-iron-well"><span>Rate</span><b>' + (early ? '0' : '436') + '</b><small>gp/h</small></div></div>' + (early ? '' : '<div class="m-list-well">'
        + [['cooked_swordfish', 'Aldric', 'Salted Swordfish \u00b7 Cooked Swordfish depleted', '\u00d741', '820 gp'], ['mithril_arrows', 'Tamsin', 'Arrows \u00b7 1 gp', '\u00d7350', '350 gp']].map((r) => '<div class="sr"><img src="' + IT(r[0]) + '"><div><b>' + r[1] + '</b><br><span>' + r[2] + '</span></div><span>' + r[3] + '</span><span class="v">' + r[4] + '</span></div>').join('') + '</div>'
        + '<p class="q">Next Depleted: Maela \u00b7 Goldenroot Tea \u00b7 ' + P.dur((d.lasts.maela - 161) * 60) + '</p>') + '</div>';
      const mx = Math.max(...hs.map((h) => d.hero[h].xph)), avg = d.xphAvg;
      const rows = hs.map((h) => { const o = d.hero[h]; return '<div class="hr"><img src="' + P.SPRITE[h] + '"><b>' + P.NAME[h] + '</b><span class="tr"><i style="width:' + (early ? 0 : Math.round(100 * (o.xph - 200000) / (mx - 200000 + 6000))) + '%"></i></span><span class="v">' + (early ? '\u2014' : P.fmt(o.xph) + '<small>XP/h</small>') + '</span><span class="v">' + (o.profit ? P.fmt(o.profit) + '<small>gp/h</small>' : '') + '</span></div>'; }).join('');
      const lowest = hs.slice().sort((a, b) => L[a] - L[b])[0];
      const pins = hs.map((h, i) => '<span class="pin ' + (h === lowest ? 'low' : '') + '" style="left:' + L[h] + '%;top:' + (i % 2 ? 0 : 0) + 'px">' + P.NAME[h] + ' ' + L[h] + '%</span>').join('');
      return '<div class="pad">' + (early ? '<p class="q" style="margin:0 0 8px">Rates available after 10 m</p>' : '')
        + (early ? '' : '<div class="two"><div class="big m-iron-well"><span>Experience / Hero</span><b>' + P.fmt(avg) + '</b><small>XP/h</small></div><div class="big m-iron-well"><span>Party Profit</span><b>' + P.fmt(d.profitParty) + '</b><small>gp/h</small></div></div>')
        + '<h4>Hero Performance' + (early ? '' : '<small>Scale from 200,000</small>') + '</h4>' + rows
        + '<h4>Survival Analysis</h4><div class="hl"><div class="bar"></div><div class="fb"><span>Retreat Threshold 25%</span></div>' + pins + '<span class="ax" style="left:0">0%</span><span class="ax" style="right:0">100%</span></div>'
        + '<div class="rows"><span>Lowest Health</span><b>Brannoc ' + L.brannoc + '% \u00b7 ' + L.by.brannoc + '</b><span>Retreats</span><b>' + L.back + '</b><span>Depth</span><b>' + d.depth[0] + ' / 20</b><span>Risk</span><b>' + d.risk + '</b></div>'
        + '<p class="q">Premium: Damage Dealt, Damage Taken, Training</p></div>';
    },
    on: { prep(c) { c.open('prep', {}); } },
  });
})();
