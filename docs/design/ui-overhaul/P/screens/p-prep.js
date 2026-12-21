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
    if (!t) return { rows: [], fire: false, line: sl.now || 'No Match' };
    if (t[0] === 'selfhp') { const v = hp('maela'); return { rows: [['Self Health', v + '%', v <= t[1]]], fire: v <= t[1], line: '' }; }
    if (t[0] === 'selfmp') { const v = pct(d.hero.maela.mp); return { rows: [['Self Mana', v + '%', v <= t[1]]], fire: v <= t[1], line: '' }; }
    if (t[0] === 'low') { const low = hs.slice().sort((a, b) => hp(a) - hp(b))[0]; return { rows: hs.map((h) => [nm[h] + (h === low ? ' (Lowest)' : ''), hp(h) + '%', h === low && hp(h) <= t[1]]), fire: hp(low) <= t[1], who: low, line: '' }; }
    if (t[0] === 'hero') { const v = hp(t[2]), w = t[3] && WARD[t[2]], ok = v <= t[1] && !w; return { rows: [[nm[t[2]] + ' Health', v + '%', v <= t[1]]].concat(t[3] ? [['Ward', w ? w + ' s' : 'None', !w]] : []), fire: ok, who: t[2], line: '' }; }
    if (t[0] === 'count') { const n = hs.filter((h) => hp(h) < t[1]); return { rows: hs.map((h) => [nm[h], hp(h) + '%', hp(h) < t[1]]), fire: n.length >= t[2], line: n.length >= t[2] ? '' : 'Allies Below ' + t[1] + '%: ' + n.length + ' / ' + t[2] }; }
    const all = Math.round(100 * hs.reduce((a, h) => a + d.hero[h].hp[0], 0) / hs.reduce((a, h) => a + d.hero[h].hp[1], 0));
    return { rows: [['Party Health', all + '%', all <= t[1]]], fire: all <= t[1], line: '' };
  }
  const SETUPS = { early: [['Thicket Healer', 'Apprentice Staff \u00b7 4 Slots']], advanced: [['Barrows Healer', 'Maple Staff \u00b7 14 Slots'], ['Krell\u2019s Hold Party', 'Maple Staff \u00b7 12 Slots'], ['Icehouse Duo', 'Maple Staff \u00b7 11 Slots']] };
  const STYLE = { Offensive: 'Damage Dealt +, Damage Taken +', Balanced: 'No Modifier', Defensive: 'Damage Taken \u2212, Damage Dealt \u2212' };
  P.screen({
    id: 'prep', title: 'Hunt Prep', key: 'P', size: 'm',
    before: (c) => 'R-rules-' + (c.stage === 'early' ? 'early' : 'advanced'),
    sub: (c) => P.NAME[c.view],
    tabs: () => [['bar', 'Action Bar'], ['orders', 'Tactics'], ['setups', 'Loadouts']],
    init(stage) { return { bar: JSON.parse(JSON.stringify(P.BAR[stage])), sel: stage === 'early' ? 2 : 2, full: false, dirty: false, style: 'Balanced', target: 'Assist Leader', chase: true, keep: stage === 'early' ? 1000 : 20000, setup: 0, tab: 'bar' }; },
    help: '<div class="kv"><b>Priority</b><span>Slots are checked from 1. The first ready slot whose condition is met is used.</span><b>Current State</b><span>Evaluated against the fight as it stands.</span><b>Loadout</b><span>Saves the Action Bar and Tactics together.</span><b>Changes</b><span>Applied from the next action.</span></div>',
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
.now h4{font:700 var(--t-row)/1.2 var(--sans);color:var(--ink)}.now h4{text-transform:uppercase;letter-spacing:.08em;font-size:var(--t-label)}.now h4 small{font:700 var(--t-row)/1.2 var(--sans);text-transform:none;letter-spacing:0;margin-left:12px}.now h4.yes small{color:var(--leaf3)}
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
      if (c.view !== 'maela') return '<div class="pad"><div class="top"><span class="t-headline">Prototype: only Maela\u2019s Hunt Prep is modeled.</span></div></div>';
      const save = '<button class="m-btn primary" data-act="save" ' + (s.dirty ? '' : 'disabled') + '>' + (s.dirty ? 'Save' : 'Saved') + '</button>';
      if (s.tab === 'orders') return '<div class="pad"><div class="top"><span class="sp" style="flex:1"></span>' + save + '</div>'
        + '<div class="blk"><h4>Combat Style</h4><div class="row"><span class="r-seg">' + Object.keys(STYLE).map((k) => '<span data-act="style" data-v="' + k + '" class="' + (s.style === k ? 'on' : '') + '">' + k + '</span>').join('') + '</span><span class="t-meta" style="color:var(--stone4)">' + STYLE[s.style] + '</span></div></div>'
        + '<div class="blk"><h4>Targeting</h4><div class="row"><span class="r-seg">' + ['Assist Leader', 'Nearest', 'Lowest Health'].map((k) => '<span data-act="target" data-v="' + k + '" class="' + (s.target === k ? 'on' : '') + '">' + k + '</span>').join('') + '</span><span class="t-meta" style="color:var(--stone4)">' + (s.target === 'Assist Leader' ? 'Leader: Brannoc' : '') + '</span></div></div>'
        + '<div class="blk"><h4>Pursuit</h4><div class="row"><span class="r-seg"><span data-act="chase" data-v="1" class="' + (s.chase ? 'on' : '') + '">Chase</span><span data-act="chase" data-v="0" class="' + (s.chase ? '' : 'on') + '">Hold Position</span></span><span class="t-meta" style="color:var(--stone4)">' + (s.chase ? 'Range: 5 Tiles' : '') + '</span></div></div>'
        + '<div class="blk"><h4>Gold Reserve</h4><div class="row"><input data-in="keep" value="' + P.fmt(s.keep) + '" inputmode="numeric"><span class="t-row" style="color:var(--bone0)">gp</span><span class="t-meta" style="color:var(--stone4)">Store purchases stop below this amount.</span></div></div>'
        + '<p class="t-meta" style="color:var(--stone4);padding:8px 4px 0">Risk: <span class="m-link" data-act="party" style="cursor:pointer">Party</span></p></div>';
      if (s.tab === 'setups') return '<div class="pad"><div class="top"><span class="sp" style="flex:1"></span><button class="m-btn" data-act="soon">New Loadout</button></div><div class="m-list-well">'
        + SETUPS[c.stage].map((x, i) => '<div class="set"><div><b>' + x[0] + '</b><span class="t-meta">' + x[1] + '</span></div><span class="sp"></span>' + (s.setup === i ? '<span class="use">Active</span>' : '<button class="m-btn sm" data-act="setup" data-i="' + i + '">Activate</button>') + '</div>').join('') + '</div></div>';
      const sl = b.slots[s.sel], sm = sample(sl, d), t = sl.t;
      const slots = '<div class="slots">' + b.slots.map((x, i) => '<div class="hs m-socket ' + (i === s.sel ? 'is-sel' : '') + (x.off ? ' off' : '') + '" data-act="sel" data-i="' + i + '" title="' + x.n + '"><img src="' + x.i + '"><span class="no">' + (i + 1) + '</span>' + (x.st === 'never' ? '<i class="mk">!</i>' : '') + '</div>').join('')
        + '<div class="hs m-socket nxt" data-act="next" title="' + b.next[0] + ' \u00b7 ' + b.next[1] + '"><img src="' + b.next[2] + '"><span class="lvl">' + b.next[1] + '</span></div></div>';
      const others = sl.share ? b.slots.map((x, i) => x.share === sl.share && i !== s.sel ? i + 1 : 0).filter(Boolean) : [];
      const now = '<div class="now"><h4 class="' + (sm.fire ? 'yes' : '') + '">' + 'Current State<small>' + (sl.off ? 'Disabled' : sl.st === 'never' ? 'Never Triggered' : sm.fire ? 'Condition Met' + (sm.who ? ' \u00b7 Target: ' + P.NAME[sm.who] : '') : 'Condition Not Met') + '</small>' + '</h4>'
        + (sm.rows.length ? '<div class="rows">' + sm.rows.map((r) => '<span>' + r[0] + '</span><span class="v">' + r[1] + '</span><span class="' + (r[2] ? 'ok' : 'no') + '">' + (r[2] ? '\u2713' : '\u2715') + '</span>').join('') + '</div>' : '')
        + (sl.st === 'never' ? '<p><b>' + sl.why.replace('Never Triggered. ', '') + '</b></p>' : sm.line ? '<p>' + sm.line + '</p>' : '')
        + (others.length ? '<p>Shared Cooldown: Slot ' + others.join(', ') + ' \u00b7 2 s</p>' : '')
        + (sl.rune ? '<p>Reagent: ' + sl.rune + ' \u00d7' + P.fmt(sl.c) + '</p>' : '') + '</div>';
      const full = s.full ? '<div class="full"><span class="lbl">Conditions: All Required</span>'
        + '<div class="cond"><span>' + sl.v + '</span><span class="pick" data-act="soon">' + sl.n + '</span><span>if</span><span class="pick" data-act="soon">' + (t ? (t[0] === 'low' ? 'Lowest Ally Health' : t[0] === 'hero' ? P.NAME[t[2]] + ' Health' : t[0] === 'selfhp' ? 'Self Health' : t[0] === 'selfmp' ? 'Self Mana' : t[0] === 'count' ? t[2] + '+ Allies Health' : 'Party Health') + '</span><span class="pick" data-act="soon">' + (t[0] === 'count' ? '<' : '\u2264') + '</span><b>' + t[1] + '%</b>' : 'Condition') + '</span></div>'
        + (t && t[3] ? '<div class="cond"><span>and</span><span class="pick" data-act="soon">Target</span><span class="pick" data-act="soon">Lacks</span><span class="pick" data-act="soon">Ward</span><span class="x" data-act="soon" title="Remove">\u00d7</span></div>' : '')
        + '<div class="cond"><span class="m-link" data-act="soon" style="cursor:pointer">Add Condition</span></div></div>' : '';
      return '<div class="pad"><div class="top"><span class="k" style="flex:1;font:700 var(--t-label)/1.2 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--stone4)">Priority Order: Slot 1 First</span>' + save + '</div>' + slots
        + '<div class="card m-parchment"><i class="m-clip tl"></i><i class="m-clip tr"></i><span class="lbl">Slot ' + (s.sel + 1) + ' / ' + b.slots.length + '</span><h3>' + sl.n + '</h3><p class="t-row" style="margin:2px 0 6px"><span style="opacity:.7">' + sl.v + ' if</span> <b>' + P.words(sl) + '</b></p>'
        + '<div class="ctl">' + (t ? '<span class="step"><button class="m-btn sm" data-act="pct" data-v="-5">\u2212</button><b>' + t[1] + '%</b><button class="m-btn sm" data-act="pct" data-v="5">+</button></span>' : '')
        + '<span class="r-seg"><span data-act="onoff" data-v="1" class="' + (sl.off ? '' : 'on') + '">On</span><span data-act="onoff" data-v="0" class="' + (sl.off ? 'on' : '') + '">Off</span></span><span class="sp"></span>'
        + '<button class="m-btn sm" data-act="move" data-v="-1" ' + (s.sel ? '' : 'disabled') + '>Move Up</button><button class="m-btn sm" data-act="move" data-v="1" ' + (s.sel < b.slots.length - 1 ? '' : 'disabled') + '>Move Down</button><button class="m-btn sm" data-act="full">' + (s.full ? 'Hide Conditions' : 'Edit Conditions') + '</button></div>'
        + full + now + '</div></div>';
    },
    on: {
      sel(c, el) { c.s.sel = +el.dataset.i; c.redraw(); },
      next(c, el) { c.toast('Next Ability: ' + el.title); },
      pct(c, el) { const t = c.s.bar.slots[c.s.sel].t; t[1] = Math.max(5, Math.min(95, t[1] + +el.dataset.v)); c.s.dirty = true; c.redraw(); },
      onoff(c, el) { c.s.bar.slots[c.s.sel].off = el.dataset.v === '0'; c.s.dirty = true; c.redraw(); },
      move(c, el) { const a = c.s.bar.slots, i = c.s.sel, j = i + +el.dataset.v; [a[i], a[j]] = [a[j], a[i]]; c.s.sel = j; c.s.dirty = true; c.redraw(); },
      full(c) { c.s.full = !c.s.full; c.redraw(); },
      save(c) { P.BAR[c.stage] = JSON.parse(JSON.stringify(c.s.bar)); c.s.dirty = false; c.toast('Saved'); P.all(); },
      style(c, el) { c.s.style = el.dataset.v; c.s.dirty = true; c.redraw(); },
      target(c, el) { c.s.target = el.dataset.v; c.s.dirty = true; c.redraw(); },
      chase(c, el) { c.s.chase = el.dataset.v === '1'; c.s.dirty = true; c.redraw(); },
      keep(c, el) { c.s.keep = +el.value.replace(/\D/g, '') || 0; c.s.dirty = true; },
      setup(c, el) { c.s.setup = +el.dataset.i; c.toast('Loadout: ' + SETUPS[c.stage][c.s.setup][0]); c.redraw(); },
      party(c) { c.open('party', {}); },
      soon(c) { c.toast('Not available in the prototype'); },
    },
  });
})();
