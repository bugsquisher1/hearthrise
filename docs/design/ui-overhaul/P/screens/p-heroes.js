/* HEROES (refine). A small window, not a full page: four rows grouped by where the heroes are, so the world stays in view. The headline
   is the one hero who needs you. The place is a label over its rows, not a picture tile. Alerts moved to their own tab, and Rename
   moved out of every row into the Hero window. Numbers come from the shared table. */
(function () {
  const ALERTS = [['Rare Loot', 1], ['Deaths', 1], ['Low Supplies', 1], ['Hunt Ended', 1], ['Party Invites', 1], ['Party Warnings', 1], ['Hunt Summary', 1], ['Private Messages', 1], ['Friend Requests', 1], ['Party Split', 1], ['Market Sales', 0], ['Training Ended', 0]];
  P.screen({
    id: 'heroes', title: 'Heroes', key: 'O', size: 's',
    situations: [['together', 'Together'], ['apart', 'Party Split'], ['unopened', 'Inactive Hero']],
    before: (c) => 'R-heroes-' + (c.s.sit === 'unopened' ? 'unopened' : c.stage === 'early' ? 'early' : 'advanced'),
    sub: (c) => (c.s.sit === 'unopened' && !c.s.played ? '3' : '4') + ' / 4 Active',
    tabs: () => [['heroes', 'Heroes'], ['alerts', 'Alerts']],
    init(stage, sit) { return { tab: 'heroes', sit: sit || 'together', played: false, al: ALERTS.map((a) => a[1]) }; },
    help: '<div class="kv"><b>Active Heroes</b><span>Up to 4. Inactive heroes keep hunting or working.</span><b>View</b><span>Switches the displayed hero.</span></div>',
    css: `
.say{font:500 var(--t-headline)/1.3 var(--sans);color:var(--bone1)}
.top{display:flex;align-items:center;gap:12px;margin-bottom:8px}.top .say{flex:1}
.grp{font:700 var(--t-label)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin:10px 0 4px;display:flex;align-items:baseline;gap:8px}.grp small{font:500 var(--t-meta)/1 var(--sans);letter-spacing:0;color:var(--stone4)}
.row{display:grid;grid-template-columns:52px 1fr 132px;gap:10px;align-items:center;padding:6px 8px}.row+.row{box-shadow:inset 0 2px 0 var(--void)}.row.me{background:var(--raised)}.row.need{box-shadow:inset 4px 0 0 var(--torch0)}
.row img{width:48px;height:68px;image-rendering:pixelated}
.row b.n{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.row .lv{font:500 var(--t-meta)/1.2 var(--sans);color:var(--stone4);margin-left:6px}
.row p{font:500 var(--t-meta)/1.3 var(--sans);color:var(--bone0)}.row p.w{color:var(--torch0);font-weight:700}
.bars{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:5px}.bars i{display:block;height:6px;background:var(--void);position:relative}.bars i u{position:absolute;left:0;top:0;bottom:0}
.bars .h u{background:var(--blood1)}.bars .m u{background:var(--water2)}.bars .s u{background:var(--leaf3)}
.row .m-btn{width:100%;font-size:var(--t-label);padding:3px 8px 5px}.row .on{font:700 var(--t-label)/1 var(--sans);color:var(--br3);text-align:center}
.al{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin-top:8px}.al span{display:flex;align-items:center;gap:8px;font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0);padding:3px 0}
.al i{width:16px;height:16px;box-shadow:inset 0 0 0 2px var(--stone4);display:grid;place-items:center}.al .y i{box-shadow:inset 0 0 0 2px var(--br3)}.al .y i::after{content:"";width:8px;height:8px;background:var(--br3)}
.q{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4);margin-top:10px}
`,
    render(c) {
      const s = c.s, d = c.d, hs = P.HEROES, nm = P.NAME, view = c.view || 'maela', hunt = P.G.scene === 'hunt', early = c.stage === 'early';
      if (s.tab === 'alerts') return '<div class="pad"><p class="grp" style="margin-top:0">' + nm[view] + '</p><div class="al">' + ALERTS.map((a, i) => '<span class="' + (s.al[i] ? 'y' : '') + '" data-act="al" data-i="' + i + '"><i></i>' + a[0] + '</span>').join('') + '</div><p class="q">Stored on this device</p></div>';
      const home = s.sit === 'apart' ? ['tamsin'] : s.sit === 'unopened' && !s.played ? ['tamsin'] : [];
      const away = hunt || s.sit === 'apart' ? hs.filter((h) => !home.includes(h)) : [];
      const town = hs.filter((h) => !away.includes(h));
      const row = (h) => { const o = d.hero[h], closed = s.sit === 'unopened' && h === 'tamsin' && !s.played, out = s.sit === 'apart' && h === 'tamsin', inHunt = away.includes(h);
        const line = closed ? 'Inactive' : out ? 'Out of ' + (early ? 'Bronze' : 'Mithril') + ' Arrows' : inHunt ? o.st : 'Idle';
        const pct = (a) => Math.round(100 * a[0] / a[1]);
        return '<div class="row ' + (h === view ? 'me ' : '') + (out ? 'need' : '') + '"><img src="' + P.SPRITE[h] + '"' + (closed ? ' style="opacity:.5"' : '') + '><div><b class="n">' + nm[h] + '</b><span class="lv">Level ' + o.lv + ' ' + P.ROLE[h] + '</span><p class="' + (out ? 'w' : '') + '">' + line + '</p>'
          + (closed ? '' : '<div class="bars"><i class="h" title="Health ' + o.hp.join(' of ') + '"><u style="width:' + (inHunt ? pct(o.hp) : 100) + '%"></u></i><i class="m" title="Mana ' + o.mp.join(' of ') + '"><u style="width:' + (inHunt ? pct(o.mp) : 100) + '%"></u></i><i class="s" title="Stamina"><u style="width:' + (out ? 74 : early ? 96 : 62) + '%"></u></i></div>') + '</div>'
          + (closed ? '<button class="m-btn primary" data-act="play">Activate</button>' : out ? '<button class="m-btn primary" data-act="prep" data-h="' + h + '">Hunt Prep</button>' : h === view ? '<span class="on">Viewing</span>' : '<button class="m-btn" data-act="show" data-h="' + h + '">View</button>') + '</div>'; };
      return '<div class="pad">'
        + (town.length ? '<div class="grp">Havora' + (s.sit === 'apart' ? '<small>Returned 40 m ago</small>' : '') + '</div><div class="m-list-well">' + town.map(row).join('') + '</div>' : '')
        + (away.length ? '<div class="grp">' + d.ground + '<small>Depth ' + d.depth[0] + ' / 20 \u00b7 ' + d.huntLeft + ' Remaining</small></div><div class="m-list-well">' + away.map(row).join('') + '</div>' : '')
        + (away.length ? '<p class="q">Party Leader: Aldric</p>' : '') + '</div>';
    },
    on: {
      show(c, el) { c.setView(el.dataset.h); c.toast('Viewing: ' + P.NAME[el.dataset.h]); },
      prep(c) { c.open('prep', {}); },
      play(c) { c.s.played = true; c.toast('Tamsin activated'); c.redraw(); },
      al(c, el) { const i = +el.dataset.i; c.s.al[i] = c.s.al[i] ? 0 : 1; c.redraw(); },
    },
  });
})();
