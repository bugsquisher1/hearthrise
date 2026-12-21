/* HUNT PREP (rework). It opens on the sockets the hero really uses, in the order they are tried, and one picked socket read out as a
   plain sentence. Under the sentence is what that rule would do in the fight as it stands: every hero it could pick, with the number
   the rule looks at, and whether it would fire. Nothing is promised ("lands in time" is gone). The full condition editor is one press
   away. Fighting orders live on their own tab and nowhere else (independent review: rules-early, rules-advanced). */
(function () {
  const pct = (a) => Math.round(100 * a[0] / a[1]);
  const WARD = { brannoc: 4 };   /* seconds of Ward left, in the fight as it stands */
  /* what the rule sees right now */
  function sample(sl, d) {
    const t = sl.t, hs = P.HEROES, hp = (h) => pct(d.hero[h].hp), nm = P.NAME;
    if (!t) return { rows: [], fire: false, line: sl.now || 'Nothing in this fight matches it right now.' };
    if (t[0] === 'selfhp') { const v = hp('maela'); return { rows: [['Maela\u2019s health', v + '%', v <= t[1]]], fire: v <= t[1], line: v <= t[1] ? '' : 'Her health is above ' + t[1] + '%.' }; }
    if (t[0] === 'selfmp') { const v = pct(d.hero.maela.mp); return { rows: [['Maela\u2019s mana', v + '%', v <= t[1]]], fire: v <= t[1], line: v <= t[1] ? '' : 'Her mana is above ' + t[1] + '%.' }; }
    if (t[0] === 'low') { const low = hs.slice().sort((a, b) => hp(a) - hp(b))[0]; return { rows: hs.map((h) => [nm[h] + (h === low ? ', the lowest' : ''), hp(h) + '%', h === low && hp(h) <= t[1]]), fire: hp(low) <= t[1], who: low, line: hp(low) <= t[1] ? '' : nm[low] + ' is the lowest at ' + hp(low) + '%. Nobody is at ' + t[1] + '% or less.' }; }
    if (t[0] === 'hero') { const v = hp(t[2]), w = t[3] && WARD[t[2]], ok = v <= t[1] && !w; return { rows: [[nm[t[2]] + '\u2019s health', v + '%', v <= t[1]]].concat(t[3] ? [[nm[t[2]] + ' has no Ward', w ? 'Ward for ' + w + ' s' : 'No Ward', !w]] : []), fire: ok, who: t[2], line: ok ? '' : v > t[1] ? nm[t[2]] + ' is above ' + t[1] + '%.' : nm[t[2]] + ' still has a Ward for ' + w + ' seconds.' }; }
    if (t[0] === 'count') { const n = hs.filter((h) => hp(h) < t[1]); return { rows: hs.map((h) => [nm[h], hp(h) + '%', hp(h) < t[1]]), fire: n.length >= t[2], line: n.length >= t[2] ? '' : n.length + ' of the ' + t[2] + ' it needs are under ' + t[1] + '%.' }; }
    const all = Math.round(100 * hs.reduce((a, h) => a + d.hero[h].hp[0], 0) / hs.reduce((a, h) => a + d.hero[h].hp[1], 0));
    return { rows: [['The party\u2019s health', all + '%', all <= t[1]]], fire: all <= t[1], line: all <= t[1] ? '' : 'The party is above ' + t[1] + '%.' };
  }
  const SETUPS = { early: [['Thicket healer', 'Apprentice Staff, 4 sockets']], advanced: [['Barrows healer', 'Maple Staff, 14 sockets'], ['Krell\u2019s Hold party', 'Maple Staff, 12 sockets'], ['Icehouse, two heroes', 'Maple Staff, 11 sockets']] };
  const STYLE = { Offensive: 'She deals more and takes more.', Balanced: 'She deals and takes normal damage.', Defensive: 'She takes less and deals less.' };
  P.screen({
    id: 'prep', title: 'Hunt prep', key: 'P', size: 'm',
    before: (c) => 'R-rules-' + (c.stage === 'early' ? 'early' : 'advanced'),
    sub: (c) => P.NAME[c.view],
    tabs: () => [['bar', 'The bar'], ['orders', 'Orders'], ['setups', 'Setups']],
    init(stage) { return { bar: JSON.parse(JSON.stringify(P.BAR[stage])), sel: stage === 'early' ? 2 : 2, full: false, dirty: false, style: 'Balanced', target: 'Follow the leader', chase: true, keep: stage === 'early' ? 1000 : 20000, setup: 0, tab: 'bar' }; },
    help: '<p>In a fight your hero tries the sockets from 1 upward and uses the first one whose rule is true and that is ready. So order matters: a rule that is always true hides everything after it.</p><p>The box under a rule shows the fight as it stands, not a promise. Whether a heal arrives in time depends on what the monsters do next.</p><p>A setup saves the bar and the orders together. During a hunt a change takes hold from the hero\u2019s next action.</p>',
    css: `
.top{display:flex;align-items:center;gap:12px;min-height:44px;margin-bottom:6px}.top .t-headline{flex:1}
.slots{display:flex;flex-wrap:wrap;gap:2px;padding:4px;background:var(--void)}
.hs{cursor:pointer;position:relative}.hs.off>img{opacity:.3}
.hs .no{position:absolute;left:2px;top:0;font:700 16px/1 var(--sans);color:var(--stone4);z-index:2;text-shadow:2px 0 0 var(--void),-2px 0 0 var(--void),0 2px 0 var(--void),0 -2px 0 var(--void)}
.hs .mk{position:absolute;right:0;top:0;width:18px;height:18px;z-index:3;background:var(--torch0);color:var(--void);font:700 16px/18px var(--sans);text-align:center;font-style:normal;box-shadow:0 0 0 2px var(--void)}
.hs.nxt{cursor:help}.hs.nxt>img{opacity:.28;filter:grayscale(1)}.hs.nxt .lvl{position:absolute;left:0;right:0;bottom:2px;text-align:center;font:700 16px/1 var(--sans);color:var(--stone4)}
.card{margin:14px 0 0!important;padding:6px 16px 12px}.card .lbl{font:700 var(--t-label)/1.2 var(--sc);letter-spacing:.07em;color:var(--br1)}
.card h3{font:700 var(--t-headline)/1.3 var(--sans);color:var(--ink);margin:2px 0 8px}.card h3 u{text-decoration-color:var(--br1);text-decoration-thickness:2px;text-underline-offset:4px}
.card .ctl{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.card .ctl .t-row{color:var(--ink2)}.card .sp{flex:1}
.step{display:inline-flex;align-items:center}.step b{min-width:64px;text-align:center;font:700 var(--t-num-big)/1 var(--sans);color:var(--ink)}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
.now{margin-top:10px;padding:8px 10px;background:rgba(42,28,20,.08);box-shadow:inset 0 0 0 2px var(--br1)}
.now h4{font:700 var(--t-row)/1.2 var(--sans);color:var(--ink)}.now h4.yes{color:var(--leaf3)}
.now .rows{display:grid;grid-template-columns:1fr auto auto;gap:2px 14px;margin-top:4px}.now .rows span{font:500 var(--t-meta)/1.3 var(--sans);color:var(--ink2)}.now .rows .v{font-weight:700;color:var(--ink);text-align:right}
.now .rows .ok{color:var(--leaf3);font-weight:700}.now .rows .no{color:var(--ink2)}
.now p{font:500 var(--t-meta)/1.3 var(--sans);color:var(--ink2);margin-top:6px}.now p b{color:var(--ink-red)}
.full{margin-top:10px}.full .cond{display:flex;align-items:center;gap:8px;padding:4px 0;font:500 var(--t-row)/1.3 var(--sans);color:var(--ink)}.full .cond .pick{box-shadow:inset 0 -2px 0 var(--br1);padding:0 2px;cursor:pointer}
.full .x{cursor:pointer;color:var(--ink-red);font-weight:700;padding:0 6px}
.blk{padding:10px 4px}.blk+.blk{box-shadow:inset 0 2px 0 var(--void),inset 0 4px 0 var(--iron0)}.blk h4{font:700 var(--t-section)/1.2 var(--sc);letter-spacing:.07em;color:var(--br3);margin-bottom:6px}
.blk p{font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0);margin-top:6px}.blk .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.blk input{width:110px;background:var(--void);border:0;outline:0;box-shadow:inset 0 0 0 2px var(--iron1);font:700 var(--t-row)/1 var(--sans);color:var(--bone1);padding:6px 8px;text-align:right}
.set{display:flex;align-items:center;gap:12px;padding:8px 6px}.set+.set{box-shadow:inset 0 2px 0 var(--void)}.set b{display:block;font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.set .t-meta{color:var(--stone4)}.set .sp{flex:1}.set .use{color:var(--leaf5);font:700 var(--t-label)/1 var(--sans)}
`,
    render(c) {
      const s = c.s, d = c.d, b = s.bar, name = P.NAME[c.view];
      if (c.view !== 'maela') return '<div class="pad"><div class="top"><span class="t-headline">The prototype carries Maela\u2019s Hunt prep. Press Maela on the left.</span></div></div>';
      const save = '<button class="m-btn primary" data-act="save" ' + (s.dirty ? '' : 'disabled') + '>' + (s.dirty ? 'Save' : 'Saved') + '</button>';
      if (s.tab === 'orders') return '<div class="pad"><div class="top"><span class="t-headline">How ' + name + ' fights, whatever is on her bar.</span>' + save + '</div>'
        + '<div class="blk"><h4>Fighting style</h4><div class="row"><span class="r-seg">' + Object.keys(STYLE).map((k) => '<span data-act="style" data-v="' + k + '" class="' + (s.style === k ? 'on' : '') + '">' + k + '</span>').join('') + '</span><span class="t-meta" style="color:var(--stone4)">' + STYLE[s.style] + '</span></div></div>'
        + '<div class="blk"><h4>Who she fights</h4><div class="row"><span class="r-seg">' + ['Follow the leader', 'Nearest', 'Lowest health'].map((k) => '<span data-act="target" data-v="' + k + '" class="' + (s.target === k ? 'on' : '') + '">' + k + '</span>').join('') + '</span></div><p>' + (s.target === 'Follow the leader' ? 'She attacks what Brannoc attacks.' : s.target === 'Nearest' ? 'She attacks the closest monster.' : 'She attacks the monster with the least health.') + '</p></div>'
        + '<div class="blk"><h4>Chasing</h4><div class="row"><span class="r-seg"><span data-act="chase" data-v="1" class="' + (s.chase ? 'on' : '') + '">Chase</span><span data-act="chase" data-v="0" class="' + (s.chase ? '' : 'on') + '">Hold ground</span></span><span class="t-meta" style="color:var(--stone4)">' + (s.chase ? 'She follows a fleeing monster up to 5 tiles.' : 'She lets a fleeing monster go.') + '</span></div></div>'
        + '<div class="blk"><h4>Gold she keeps</h4><div class="row"><input data-in="keep" value="' + P.fmt(s.keep) + '" inputmode="numeric"><span class="t-row" style="color:var(--bone0)">gp stay in her bag. She stops buying supplies from the store below that.</span></div></div>'
        + '<p class="t-meta" style="color:var(--stone4);padding:8px 4px 0">Risk is the party\u2019s setting. <span class="m-link" data-act="party" style="cursor:pointer">It is on Party.</span></p></div>';
      if (s.tab === 'setups') return '<div class="pad"><div class="top"><span class="t-headline">A setup saves ' + name + '\u2019s bar and orders together.</span><button class="m-btn" data-act="soon">New setup</button></div><div class="m-list-well">'
        + SETUPS[c.stage].map((x, i) => '<div class="set"><div><b>' + x[0] + '</b><span class="t-meta">' + x[1] + '</span></div><span class="sp"></span>' + (s.setup === i ? '<span class="use">In use</span>' : '<button class="m-btn sm" data-act="setup" data-i="' + i + '">Use</button>') + '</div>').join('') + '</div></div>';
      const sl = b.slots[s.sel], sm = sample(sl, d), t = sl.t;
      const slots = '<div class="slots">' + b.slots.map((x, i) => '<div class="hs m-socket ' + (i === s.sel ? 'is-sel' : '') + (x.off ? ' off' : '') + '" data-act="sel" data-i="' + i + '" title="' + x.n + '"><img src="' + x.i + '"><span class="no">' + (i + 1) + '</span>' + (x.st === 'never' ? '<i class="mk">!</i>' : '') + '</div>').join('')
        + '<div class="hs m-socket nxt" data-act="next" title="' + b.next[0] + ' opens at ' + b.next[1] + '"><img src="' + b.next[2] + '"><span class="lvl">' + b.next[1] + '</span></div></div>';
      const others = sl.share ? b.slots.map((x, i) => x.share === sl.share && i !== s.sel ? i + 1 : 0).filter(Boolean) : [];
      const now = '<div class="now"><h4 class="' + (sm.fire ? 'yes' : '') + '">' + (sl.off ? 'This socket is switched off.' : sl.st === 'never' ? 'It has not fired once this hunt.' : sm.fire ? 'In the fight as it stands, it would fire' + (sm.who ? ' on ' + P.NAME[sm.who] : '') + '.' : 'In the fight as it stands, it would not fire.') + '</h4>'
        + (sm.rows.length ? '<div class="rows">' + sm.rows.map((r) => '<span>' + r[0] + '</span><span class="v">' + r[1] + '</span><span class="' + (r[2] ? 'ok' : 'no') + '">' + (r[2] ? 'matches' : 'no match') + '</span>').join('') + '</div>' : '')
        + (sl.st === 'never' ? '<p><b>' + sl.why.replace('This has not fired once. ', '') + '</b> Move it before socket 10, or empty it.</p>' : sm.line ? '<p>' + sm.line + '</p>' : '')
        + (others.length ? '<p>It shares a cooldown with socket' + (others.length > 1 ? 's ' : ' ') + others.join(' and ') + '. If one of them fired in the last 2 seconds, this one waits.</p>' : '')
        + (sl.rune ? '<p>Each cast spends 1 ' + sl.rune + '. She carries ' + P.fmt(sl.c) + '.</p>' : '') + '</div>';
      const full = s.full ? '<div class="full"><span class="lbl">Every condition must be true</span>'
        + '<div class="cond"><span>' + sl.v + '</span><span class="pick" data-act="soon">' + sl.n + '</span><span>when</span><span class="pick" data-act="soon">' + (t ? (t[0] === 'low' ? 'the health of the lowest ally' : t[0] === 'hero' ? P.NAME[t[2]] + '\u2019s health' : t[0] === 'selfhp' ? 'my health' : t[0] === 'selfmp' ? 'my mana' : t[0] === 'count' ? t[2] + ' or more heroes' : 'the party\u2019s health') + '</span><span class="pick" data-act="soon">' + (t[0] === 'count' ? 'are under' : 'is at most') + '</span><b>' + t[1] + '%</b>' : 'a fight condition') + '</span></div>'
        + (t && t[3] ? '<div class="cond"><span>and</span><span class="pick" data-act="soon">the hero I would heal</span><span class="pick" data-act="soon">has no</span><span class="pick" data-act="soon">Ward</span><span class="x" data-act="soon" title="Remove this condition">\u00d7</span></div>' : '')
        + '<div class="cond"><span class="m-link" data-act="soon" style="cursor:pointer">Add a condition</span></div></div>' : '';
      return '<div class="pad"><div class="top"><span class="t-headline">' + name + ' tries her sockets in order and uses the first one that is ready.</span>' + save + '</div>' + slots
        + '<div class="card m-parchment"><i class="m-clip tl"></i><i class="m-clip tr"></i><span class="lbl">Socket ' + (s.sel + 1) + ' of ' + b.slots.length + ', ' + sl.n + '</span><h3>' + P.words(sl) + '</h3>'
        + '<div class="ctl">' + (t ? '<span class="step"><button class="m-btn sm" data-act="pct" data-v="-5">\u2212</button><b>' + t[1] + '%</b><button class="m-btn sm" data-act="pct" data-v="5">+</button></span>' : '')
        + '<span class="r-seg"><span data-act="onoff" data-v="1" class="' + (sl.off ? '' : 'on') + '">On</span><span data-act="onoff" data-v="0" class="' + (sl.off ? 'on' : '') + '">Off</span></span><span class="sp"></span>'
        + '<button class="m-btn sm" data-act="move" data-v="-1" ' + (s.sel ? '' : 'disabled') + '>Try it earlier</button><button class="m-btn sm" data-act="move" data-v="1" ' + (s.sel < b.slots.length - 1 ? '' : 'disabled') + '>Try it later</button><button class="m-btn sm" data-act="full">' + (s.full ? 'Hide the conditions' : 'Edit the conditions') + '</button></div>'
        + full + now + '</div></div>';
    },
    on: {
      sel(c, el) { c.s.sel = +el.dataset.i; c.redraw(); },
      next(c, el) { c.toast(el.title + '. It takes the next socket.'); },
      pct(c, el) { const t = c.s.bar.slots[c.s.sel].t; t[1] = Math.max(5, Math.min(95, t[1] + +el.dataset.v)); c.s.dirty = true; c.redraw(); },
      onoff(c, el) { c.s.bar.slots[c.s.sel].off = el.dataset.v === '0'; c.s.dirty = true; c.redraw(); },
      move(c, el) { const a = c.s.bar.slots, i = c.s.sel, j = i + +el.dataset.v; [a[i], a[j]] = [a[j], a[i]]; c.s.sel = j; c.s.dirty = true; c.redraw(); },
      full(c) { c.s.full = !c.s.full; c.redraw(); },
      save(c) { P.BAR[c.stage] = JSON.parse(JSON.stringify(c.s.bar)); c.s.dirty = false; c.toast('Saved. ' + P.NAME[c.view] + ' uses it from her next action.'); P.all(); },
      style(c, el) { c.s.style = el.dataset.v; c.s.dirty = true; c.redraw(); },
      target(c, el) { c.s.target = el.dataset.v; c.s.dirty = true; c.redraw(); },
      chase(c, el) { c.s.chase = el.dataset.v === '1'; c.s.dirty = true; c.redraw(); },
      keep(c, el) { c.s.keep = +el.value.replace(/\D/g, '') || 0; c.s.dirty = true; },
      setup(c, el) { c.s.setup = +el.dataset.i; c.toast(P.NAME[c.view] + ' switched to ' + SETUPS[c.stage][c.s.setup][0] + '.'); c.redraw(); },
      party(c) { c.open('party', {}); },
      soon(c) { c.toast('The picker for this part is not wired in the prototype.'); },
    },
  });
})();
