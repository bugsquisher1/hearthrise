/* WORK (rework). One flow, left to right: who is free, what they make, the exact order. The amount, time, cost, yield and Start sit
   together, and every number in that block is computed from the batches the player picked, so the button can never commit something
   the preview did not show (independent review P1: preview quoted 20, Start committed 6; 117 by materials but 92 by time).
   Folded in: fee terms and "Train {skill} when the job completes" (thread 13w51h), hours of hunting from real use with a hover (uvioyw). */
(function () {
  const IT = P.IT;
  const EMB = { mining: 'work-mining', woodcutting: 'r-work-woodcutting', fishing: 'work-fishing', farming: 'work-farming', cooking: 'work-cooking', smithing: 'work-smithing', woodcrafting: 'work-woodcrafting', artificing: 'r-work-artificing', runecutting: 'work-runes' };
  const TN = { mining: 'Mining', woodcutting: 'Woodcutting', fishing: 'Fishing', farming: 'Farming', cooking: 'Cooking', smithing: 'Smithing', woodcrafting: 'Woodcrafting', artificing: 'Artificing', runecutting: 'Runecutting' };
  const TRADES = Object.keys(TN);
  /* job: sec a batch, fee a batch, takes [[item, name, per batch, have]], makes [item, name, per batch, have], xp a batch, use an hour (company), real = from the last 7 days */
  const DATA = {
    early: {
      levels: { mining: 5, woodcutting: 3, fishing: 5, farming: 6, cooking: 6, smithing: 4, woodcrafting: 2, artificing: 1, runecutting: 2 },
      jobs: [
        { id: 'turnip_juice', t: 'cooking', name: 'Press Turnip Juice', sec: 250, fee: 113, takes: [['turnip', 'Turnips', 146, 2190]], makes: ['turnip_juice', 'Turnip Juice', 146, 12], xp: 248, use: 146, real: false, what: 'Brings back mana on a hunt.' },
        { id: 'cooked_shrimp', t: 'cooking', name: 'Cook Shrimp', sec: 180, fee: 85, takes: [['shrimp', 'Raw Shrimp', 110, 438]], makes: ['cooked_shrimp', 'Cooked Shrimp', 104, 131], xp: 180, use: 120, real: true, miss: true, what: 'Heals 42 a bite.' },
        { id: 'turnip', t: 'farming', name: 'Pull Turnips', sec: 300, fee: 0, takes: [], makes: ['turnip', 'Turnips', 96, 2190], xp: 300, what: 'For juice.' },
        { id: 'shrimp', t: 'fishing', name: 'Catch Shrimp', sec: 300, fee: 0, takes: [], makes: ['shrimp', 'Raw Shrimp', 84, 438], xp: 300, what: 'For cooking.' },
        { id: 'copper_ore', t: 'mining', name: 'Mine Copper Ore', sec: 300, fee: 0, takes: [], makes: ['copper_ore', 'Copper Ore', 40, 14], xp: 300, what: 'For bronze bars.' },
        { id: 'bronze_bar', t: 'smithing', name: 'Smelt Bronze Bars', sec: 240, fee: 0, takes: [['copper_ore', 'Copper Ore', 2, 14]], makes: ['bronze_bar', 'Bronze Bars', 1, 30], xp: 240, what: 'For whetstones and arrowheads.' },
      ],
      next: { cooking: ['Press Carrot Juice', 'Cooking 11', 'about 2 h 20 m of work away'], smithing: ['Grind Coarse Whetstones', 'Smithing 6', 'about 1 h of work away'] },
      heroes: { aldric: { job: 'Smelt Bronze Bars', left: 72 * 60, p: 62, today: 4 * 3600 + 58 * 60 }, brannoc: { job: 'Pull Turnips', left: 40 * 60, p: 85, today: 7 * 3600 + 20 * 60 },
        maela: { today: 6 * 3600 + 10 * 60 }, tamsin: { job: 'Catch Shrimp', left: 125 * 60, p: 30, today: 5 * 3600 + 55 * 60 } },
      pick: 'maela', job: 'turnip_juice', n: 12, train: { locked: 'Training opens at Level 10.' }, buy: [10400, 0],
    },
    advanced: {
      levels: { mining: 44, woodcutting: 38, fishing: 52, farming: 41, cooking: 55, smithing: 47, woodcrafting: 36, artificing: 33, runecutting: 42 },
      jobs: [
        { id: 'cooked_swordfish', t: 'cooking', name: 'Cook Swordfish', sec: 221, fee: 168, takes: [['swordfish', 'Swordfish', 36, 4212]], makes: ['cooked_swordfish', 'Cooked Swordfish', 29.4, 9406], xp: 221, use: 118, real: true, miss: true, what: 'Heals 288 a bite.' },
        { id: 'goldenroot_tea', t: 'cooking', name: 'Brew Goldenroot Tea', sec: 204, fee: 132, takes: [['goldenroot', 'Goldenroot', 24, 1380]], makes: ['goldenroot_tea', 'Goldenroot Tea', 22, 112], xp: 204, use: 64, real: true, miss: true, what: 'Brings back 396 mana.' },
        { id: 'cooked_lobster', t: 'cooking', name: 'Cook Lobster', sec: 190, fee: 152, takes: [['lobster', 'Lobster', 30, 860]], makes: ['cooked_lobster', 'Cooked Lobster', 26, 0], xp: 190, use: 150, real: false, miss: true, what: 'Heals 210 a bite.' },
        { id: 'mithril_arrows', t: 'woodcrafting', name: 'Fletch Mithril Arrows', sec: 142, fee: 287, takes: [['mithril_arrowheads', 'Mithril Arrowheads', 100, 2140], ['maple_plank', 'Maple Planks', 1, 6]], makes: ['mithril_arrows', 'Mithril Arrows', 1340, 3900], xp: 142, use: 1900, real: true, what: 'Tamsin shoots these.',
          fix: { item: 'Maple Planks', held: ['brannoc', 8], make: ['Saw Maple Planks', 'Woodcrafting 31. 14 planks take about 25 m.'], buy: 412 } },
        { id: 'maple_plank', t: 'woodcrafting', name: 'Saw Maple Planks', sec: 107, fee: 0, takes: [['maple_logs', 'Maple Logs', 1, 0]], makes: ['maple_plank', 'Maple Planks', 1, 6], xp: 107, what: 'For arrows and bows.' },
        { id: 'swordfish', t: 'fishing', name: 'Catch Swordfish', sec: 300, fee: 0, takes: [], makes: ['swordfish', 'Swordfish', 52, 4212], xp: 300, what: 'For cooking.' },
        { id: 'rune_bar', t: 'smithing', name: 'Smelt Rune Bars', sec: 260, fee: 0, takes: [['rune_ore', 'Rune Ore', 3, 960]], makes: ['rune_bar', 'Rune Bars', 1, 310], xp: 260, what: 'For rune gear.' },
      ],
      next: { cooking: ['Cook Frostfin', 'Cooking 61', 'about 31 h of work away'], woodcrafting: ['Fletch Rune Arrows', 'Woodcrafting 41', 'about 18 h of work away'], fishing: ['Catch Frostfin', 'Fishing 61', 'about 41 h of work away'], smithing: ['Smelt Emberforged Bars', 'Smithing 51', 'about 15 h of work away'] },
      heroes: { aldric: { job: 'Smelt Rune Bars', left: 3 * 3600 + 40 * 60, p: 30, today: 50 * 60 }, brannoc: { job: 'Cook Swordfish', left: 65 * 60, p: 72, today: 2 * 3600 + 15 * 60 },
        maela: { job: 'Brew Goldenroot Tea', left: 2 * 3600 + 20 * 60, p: 55, today: 60 * 60 }, tamsin: { done: ['swordfish', 'Swordfish', 3564, 'Fishing', 29100], today: 5 * 3600 + 40 * 60 } },
      pick: 'tamsin', job: 'cooked_swordfish', n: 80, train: { skill: 'Ranged', note: 'She trains on your house dummy until you stop her. It costs nothing an hour.' }, buy: [24800, 1],
    },
  };
  const job = (c) => c.s.data.jobs.find((j) => j.id === c.s.job);
  /* the two hard limits and the order, all from the same numbers */
  function calc(c) {
    const j = job(c), h = c.s.data.heroes[c.s.pick];
    const byMat = j.takes.length ? Math.min(...j.takes.map((t) => Math.floor(t[3] / t[2]))) : Infinity;
    const byTime = Math.floor(h.today / j.sec), byGold = j.fee ? Math.floor(c.d.gold / j.fee) : Infinity;
    const max = Math.max(0, Math.min(byMat, byTime, byGold));
    const n = Math.max(0, Math.min(c.s.n, max));
    const limit = max === byMat && byMat < byTime ? 'mat' : max === byTime ? 'time' : 'gold';
    const shortT = j.takes.find((t) => Math.floor(t[3] / t[2]) === byMat);
    return { j, h, byMat, byTime, max, n, limit, shortT, out: Math.round(n * j.makes[2]), sec: n * j.sec, fee: n * j.fee, xp: Math.round(n * j.xp), hours: j.use ? (n * j.makes[2]) / j.use : 0 };
  }
  P.screen({
    id: 'work', title: 'Work', key: 'G', size: 'm',
    before: (c) => 'R-work-' + (c.stage === 'early' ? 'early' : c.s.sit === 'short' ? 'short' : c.s.tab === 'trades' ? 'trades' : 'advanced'),
    situations: [['start', 'Start a job'], ['short', 'Short of a material'], ['collect', 'A job is done']],
    tabs: () => [['jobs', 'Jobs'], ['trades', 'Trades']],
    init(stage, sit) {
      const data = JSON.parse(JSON.stringify(DATA[stage])); const s = { data, pick: data.pick, job: data.job, n: data.n, trade: 'cooking', train: !!data.train.skill, tab: 'jobs' };
      if (sit !== 'collect') P.HEROES.forEach((k) => { delete data.heroes[k].done; });
      if (sit === 'short' && stage === 'advanced') { s.job = 'mithril_arrows'; s.trade = 'woodcrafting'; s.n = 20; s.want = 20; }
      return s;
    },
    help: '<p>A job takes one hero off the hunt until it is done. The gold for a job is taken when it starts. Stop it early and the part not worked comes back.</p><p>Every hero has a daily allowance of job time. It resets at 18:00. Trade Levels are shared by all your heroes.</p><p>Hours of hunting are worked out from what your heroes really used over the last 7 days. For a good they have not hunted with yet, it is a rule of thumb for one hero.</p>',
    css: `
.who{display:grid;grid-template-columns:repeat(4,1fr);gap:calc(3*var(--ap))}
.st{display:flex;gap:calc(4*var(--ap));align-items:center;padding:calc(2*var(--ap)) calc(3*var(--ap));cursor:pointer;min-width:0}
.st.on{border-image-source:url(../img/m-socket-selected.png)}
.st img{width:48px;height:64px;object-fit:contain;object-position:50% 100%;flex:none}
.st .mid{min-width:0;flex:1;display:flex;flex-direction:column;gap:2px}
.st .mid>*{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st b{color:var(--bone1);font-weight:700}
.m-bar.job{height:calc(2*var(--ap))}.m-bar.job>i{background:var(--br2)}
.rail{display:flex;gap:calc(1*var(--ap));margin-top:calc(4*var(--ap));padding:calc(2*var(--ap)) 0 0;background:url(../img/r-work-rail.png) 0 0/calc(16*var(--ap)) calc(12*var(--ap)) repeat-x}
.tool{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:calc(5*var(--ap)) 0 calc(2*var(--ap));cursor:pointer;min-width:0}
.tool .hang{width:calc(30*var(--ap));height:calc(30*var(--ap));display:grid;place-items:center;border:calc(3*var(--ap)) solid transparent;border-image:url(../img/m-iron-well.png) 4 fill / calc(3*var(--ap)) stretch}
.tool .hang img{width:calc(24*var(--ap));height:calc(24*var(--ap))}
.tool.on .hang{border-image-source:url(../img/m-socket-selected.png)}
.tool .tn{font:700 var(--t-label)/1.1 var(--lab);color:var(--stone4)} .tool.on .tn{color:var(--bone1)}
.tool .lv{font:700 var(--t-row)/1 var(--sans);color:var(--bone1);font-variant-numeric:lining-nums}
.cols{display:grid;grid-template-columns:290px 1fr;gap:calc(5*var(--ap));margin-top:calc(4*var(--ap));align-items:start}
.compact .cols{grid-template-columns:250px 1fr;margin-top:calc(2*var(--ap))}
.compact .st img{width:36px;height:44px}.compact .st{padding-top:0;padding-bottom:0}.compact .st .m-bar{display:none}
.compact .rail{margin-top:calc(2*var(--ap))}.compact .tool{flex-direction:row;justify-content:center;gap:4px;padding:calc(4*var(--ap)) 0 calc(1*var(--ap))}
.compact .tool .hang{width:calc(22*var(--ap));height:calc(22*var(--ap));border-width:calc(2*var(--ap))}.compact .tool .hang img{width:calc(16*var(--ap));height:calc(16*var(--ap))}
.compact .tool .tn{display:none}.compact .tool.on .tn{display:block;position:absolute;margin-top:calc(26*var(--ap));background:var(--void);padding:0 4px;z-index:3}
.compact .card .m-socket{width:calc(28*var(--ap));height:calc(28*var(--ap))}.compact .card .m-socket>img{width:calc(24*var(--ap));height:calc(24*var(--ap))}
.list{padding:calc(1*var(--ap)) calc(2*var(--ap))}
.row{display:grid;grid-template-columns:32px 1fr;gap:calc(4*var(--ap));align-items:center;padding:calc(2.5*var(--ap)) calc(2*var(--ap));cursor:pointer}
.row+.row{box-shadow:inset 0 var(--ap) 0 var(--void)}
.row img{width:32px;height:32px}.row.on{background:var(--raised);box-shadow:inset calc(2*var(--ap)) 0 0 var(--br2)}
.row b{display:block;font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}
.nx{padding:calc(3*var(--ap)) calc(2*var(--ap)) calc(1*var(--ap))}
.card{margin:0!important;padding:calc(3*var(--ap)) calc(7*var(--ap)) calc(5*var(--ap))}
.card h3{font:700 var(--t-title)/1.15 var(--head);letter-spacing:.03em;color:var(--ink)}
.card .t-row,.card .t-meta{color:var(--ink2)} .card b{color:var(--ink)!important}
.tm{display:flex;align-items:center;gap:calc(6*var(--ap));margin-top:calc(4*var(--ap));flex-wrap:wrap}
.tm .it{display:flex;gap:calc(3*var(--ap));align-items:center}
.tm .k{display:flex;flex-direction:column} .tm .q{font:700 var(--t-num-big)/1.1 var(--sans);color:var(--ink);font-variant-numeric:lining-nums tabular-nums}
.tm .arrow{font:700 28px/1 var(--sans);color:var(--br1)}
.tm .short .q,.tm .short .hv{color:var(--ink-red)!important}
/* THE ORDER: amount, what it gives, what it costs and the one button, in one iron-edged block */
.order{margin-top:calc(5*var(--ap));padding:calc(4*var(--ap)) calc(5*var(--ap));box-shadow:inset 0 0 0 var(--ap) var(--earth5);background:rgba(255,255,255,.18)}
.amt{display:flex;align-items:center;gap:calc(4*var(--ap));flex-wrap:wrap}
.step{display:flex;align-items:stretch}
.step input{width:76px;text-align:center;font:700 var(--t-num-big)/1 var(--sans);font-variant-numeric:lining-nums tabular-nums;color:var(--bone1);background:var(--void);border:0;outline:0;box-shadow:inset 0 0 0 var(--ap) var(--iron1)}
.step .m-btn{padding-left:calc(5*var(--ap));padding-right:calc(5*var(--ap))}
.chip{font:700 var(--t-label)/1 var(--lab);color:var(--ink);padding:calc(2*var(--ap)) calc(3*var(--ap));box-shadow:inset 0 0 0 var(--ap) var(--br1);cursor:pointer;white-space:nowrap}
.chip.lim{background:var(--ink);color:var(--bone1)}
.facts{display:grid;grid-template-columns:repeat(4,auto);gap:calc(1*var(--ap)) calc(8*var(--ap));margin-top:calc(4*var(--ap));justify-content:start}
.facts .l{font:700 var(--t-label)/1.2 var(--lab);color:var(--ink2)} .facts .v{font:700 var(--t-num-big)/1.2 var(--sans);color:var(--ink);font-variant-numeric:lining-nums tabular-nums;white-space:nowrap}
.facts .v small{font:500 var(--t-meta)/1 var(--sans);color:var(--ink2)}
.hunt{text-decoration:underline dotted var(--br1);text-underline-offset:4px;cursor:help}
.go{display:flex;align-items:center;gap:calc(5*var(--ap));margin-top:calc(4*var(--ap))}
.go .t-meta{flex:1}
.fix{margin-top:calc(4*var(--ap));padding:calc(3*var(--ap)) calc(4*var(--ap));box-shadow:inset calc(2*var(--ap)) 0 0 var(--ink-red)}
.fix p{display:flex;align-items:center;gap:calc(4*var(--ap));margin-top:calc(2*var(--ap))}
.then{display:flex;align-items:center;gap:calc(4*var(--ap));margin-top:calc(4*var(--ap));flex-wrap:wrap}
.then .r-seg>*{cursor:pointer}
.go{position:sticky;bottom:calc(-6*var(--ap));background:url(../img/m-parchment-tile.png) 0 0/calc(128*var(--ap)) calc(128*var(--ap));padding-top:calc(2*var(--ap));padding-bottom:calc(2*var(--ap));z-index:2}
.done{display:flex;gap:calc(8*var(--ap));align-items:center;padding:calc(8*var(--ap)) calc(4*var(--ap))}
.done .big{width:calc(64*var(--ap));height:calc(64*var(--ap));flex:none}.done .big img{width:calc(64*var(--ap));height:calc(64*var(--ap))}
.done .q{font:700 40px/1 var(--head);color:var(--ink)}
.buy{display:flex;align-items:center;gap:calc(4*var(--ap));margin-top:calc(4*var(--ap));padding:calc(3*var(--ap)) calc(4*var(--ap));box-shadow:inset 0 0 0 var(--ap) var(--br1)}
.buy .coin{width:calc(6*var(--ap));height:calc(6*var(--ap));background:var(--gold);box-shadow:inset calc(-1*var(--ap)) calc(-1*var(--ap)) 0 var(--br2),0 0 0 var(--ap) var(--void);flex:none}
.tr{display:grid;grid-template-columns:calc(30*var(--ap)) 1fr;gap:calc(5*var(--ap));align-items:center;padding:calc(3*var(--ap)) 0}
.tr+.tr{box-shadow:inset 0 var(--ap) 0 var(--void)}
.tr .top{display:flex;align-items:baseline;gap:10px}.tr .top .t-meta{margin-left:auto}
.tr .m-bar{margin:calc(1.5*var(--ap)) 0;position:relative}
`,
    render(c) {
      const s = c.s, D = s.data;
      if (s.tab === 'trades') {
        const nxt = D.next;
        return '<div class="pad scroll"><div class="t-meta" style="padding-bottom:calc(2*var(--ap))">Shared by all four heroes.</div>' + TRADES.map((t) => {
          const lv = D.levels[t], p = ((lv * 37) % 80) + 12, n = nxt[t];
          return '<div class="tr"><span class="tool"><span class="hang"><img src="../img/' + EMB[t] + '.png"></span></span><div><div class="top"><b class="t-row" style="color:var(--bone1);font-weight:700">' + TN[t] + '</b><span class="t-num-big">' + lv + '</span><span class="t-meta">' + P.fmt((100 - p) * lv * 9) + ' XP to Level ' + (lv + 1) + '</span></div>'
            + '<div class="m-bar"><i class="xp" style="width:' + p + '%"></i></div><div class="t-meta">' + (n ? 'Next: <b style="color:var(--bone1)">' + n[0] + '</b> at ' + n[1] + ', ' + n[2] + '.' : 'Every job at this Level is open.') + '</div></div></div>';
        }).join('') + '</div>';
      }
      const k = calc(c), j = k.j, h = k.h, name = P.NAME[s.pick];
      const who = '<div class="who">' + P.HEROES.map((x) => {
        const o = D.heroes[x];
        return '<div class="st m-iron-well ' + (x === s.pick ? 'on' : '') + '" data-act="pick" data-h="' + x + '"><img src="' + P.SPRITE[x] + '"><div class="mid"><b class="t-row">' + P.NAME[x] + '</b>'
          + (o.done ? '<span class="t-meta" style="color:var(--gold);font-weight:700">Done. Collect</span>' : o.job ? '<span class="t-meta">' + o.job + '</span><div class="m-bar job"><i style="width:' + o.p + '%"></i></div><span class="t-meta">' + P.dur(o.left) + ' to go</span>' : '<span class="good t-meta">Free</span><span class="t-meta">' + P.dur(o.today) + ' today</span>') + '</div></div>';
      }).join('') + '</div>';
      const rail = '<div class="rail">' + TRADES.map((t) => '<div class="tool ' + (t === s.trade ? 'on' : '') + '" data-act="trade" data-t="' + t + '"><span class="hang"><img src="../img/' + EMB[t] + '.png"></span><span class="tn">' + TN[t] + '</span><span class="lv">' + D.levels[t] + '</span></div>').join('') + '</div>';
      const jobs = D.jobs.filter((x) => x.t === s.trade), nx = D.next[s.trade];
      const list = '<div class="list m-list-well">' + (jobs.length ? jobs.map((x) => '<div class="row ' + (x.id === s.job ? 'on' : '') + '" data-act="job" data-j="' + x.id + '"><img src="' + IT(x.makes[0]) + '"><div><b>' + x.name + '</b><span class="t-meta">' + (x.fee ? x.fee + ' gp a batch' : 'Free') + ', ' + Math.floor(x.sec / 60) + ' m ' + (x.sec % 60 ? String(x.sec % 60).padStart(2, '0') + ' s' : '') + '</span></div></div>').join('') : '<div class="nx t-meta">No ' + TN[s.trade] + ' job is drawn in this prototype.</div>')
        + (nx ? '<div class="nx t-meta">Next: <b style="color:var(--bone1)">' + nx[0] + '</b><br>' + nx[1] + ', ' + nx[2] + '</div>' : '') + '</div>';
      let card;
      if (h.done) {
        card = '<div class="card m-parchment"><i class="m-clip tl"></i><i class="m-clip tr"></i><div class="done"><span class="big m-socket"><img src="' + IT(h.done[0]) + '"></span><div><div class="t-meta">' + name + ' is back from the water with</div><div class="q">' + P.fmt(h.done[2]) + ' ' + h.done[1] + '</div><div class="t-row" style="margin-top:calc(2*var(--ap))">+' + P.fmt(h.done[4]) + ' ' + h.done[3] + ' XP. It goes to Storage.</div></div></div>'
          + '<div class="go"><span class="t-meta">Collect to give ' + name + ' a new job.</span><button class="m-btn primary" data-act="collect">Collect ' + P.fmt(h.done[2]) + ' ' + h.done[1] + '</button></div></div>';
      } else if (h.job) {
        card = '<div class="card m-parchment"><h3>' + h.job + '</h3><p class="t-row" style="margin-top:calc(3*var(--ap))">' + name + ' has <b>' + P.dur(h.left) + '</b> to go. Stopping now returns the gold for the part not worked and keeps what is already made.</p><div class="go"><span class="t-meta"></span><button class="m-btn" data-act="stop">Stop ' + name + '</button></div></div>';
      } else {
        const takes = j.takes.map((t) => { const need = k.n * t[2], sh = (s.want || 0) * t[2] > t[3] && t === k.shortT && k.limit === 'mat'; return '<div class="it ' + (sh ? 'short' : '') + '"><span class="m-socket"><img src="' + IT(t[0]) + '"></span><div class="k"><span class="q">' + P.fmt(need) + '</span><span class="t-row">' + t[1] + '</span><span class="t-meta hv">You have ' + P.fmt(t[3]) + '</span></div></div>'; }).join('');
        const limWhy = k.limit === 'mat' ? 'Your ' + k.shortT[1] + ' allow <b>' + k.byMat + '</b>.' : k.limit === 'time' ? name + '\u2019s job time today allows <b>' + k.byTime + '</b>.' : 'Your gold allows <b>' + k.max + '</b>.';
        const tip = j.real ? 'From your heroes\u2019 hunts over the last 7 days. Together they use about ' + P.fmt(j.use) + ' ' + j.makes[1] + ' an hour.' : 'A rule of thumb for one hero\u2019s hour of hunting. It follows real use once your heroes hunt with these.';
        const fx = j.fix && k.limit === 'mat' && (s.want || s.n) > k.byMat ? '<div class="fix"><span class="t-row"><b>You wanted ' + (s.want || s.n) + ' batches. ' + j.fix.item + ' allow ' + k.byMat + '.</b> Start ' + k.byMat + ' now, or get more first:</span>'
          + (j.fix.held ? '<p class="t-row"><button class="m-btn sm" data-act="move">Move ' + j.fix.held[1] + ' from ' + P.NAME[j.fix.held[0]] + '</button><span>Then ' + j.fix.item + ' allow ' + (k.byMat + j.fix.held[1]) + '.</span></p>' : '')
          + '<p class="t-row"><span class="m-link" data-act="job" data-j="maple_plank" title="' + j.fix.make[1] + '">' + j.fix.make[0] + '</span><span class="t-meta">or</span><span class="m-link" data-act="market">Buy at the Market</span><span class="t-meta">from ' + j.fix.buy + ' gp each</span></p></div>' : '';
        const T = D.train;
        card = '<div class="card m-parchment"><i class="m-clip tl"></i><i class="m-clip tr"></i><div class="t-meta">' + TN[j.t] + ' ' + D.levels[j.t] + '. ' + j.what + '</div><h3>' + j.name + '</h3>'
          + '<div class="tm">' + (takes || '<span class="t-row">Needs nothing but time.</span>') + '<span class="arrow">\u2192</span><div class="it"><span class="m-socket"><img src="' + IT(j.makes[0]) + '"></span><div class="k"><span class="q">' + (j.miss ? 'about ' : '') + P.fmt(k.out) + '</span><span class="t-row">' + j.makes[1] + '</span><span class="t-meta">You have ' + P.fmt(j.makes[3]) + '</span></div></div></div>'
          + '<div class="order"><div class="amt"><span class="facts"><span class="l" style="align-self:center">Batches</span></span><div class="step"><button class="m-btn" data-act="dec">\u2212</button><input data-in="type" value="' + k.n + '" inputmode="numeric"><button class="m-btn" data-act="inc">+</button></div>'
          + '<span class="chip ' + (k.n === k.max ? 'lim' : '') + '" data-act="max">Most you can: ' + k.max + '</span><span class="t-meta">' + limWhy + '</span></div>'
          + '<div class="facts"><span class="l">Makes</span><span class="l">Takes</span><span class="l">Costs</span><span class="l">' + (j.use ? 'Covers' : 'Trade XP') + '</span>'
          + '<span class="v">' + (j.miss ? '~' : '') + P.fmt(k.out) + '</span><span class="v">' + (k.n ? P.dur(k.sec) : '0 m') + '</span><span class="v">' + (k.fee ? P.fmt(k.fee) + ' <small>gp</small>' : 'Free') + '</span><span class="v">' + (j.use ? '<span class="hunt" title="' + tip + '">' + (k.hours >= 10 ? Math.round(k.hours) : k.hours.toFixed(1)) + ' h</span> <small>of hunting</small>' : '+' + P.fmt(k.xp)) + '</span></div>'
          + fx
          + '<div class="then"><span class="t-row">When it completes</span><span class="r-seg"><span data-act="train" data-v="0" class="' + (s.train ? '' : 'on') + '">Wait in Havora</span><span data-act="train" data-v="1" class="' + (s.train ? 'on' : '') + '">' + (T.skill ? 'Train ' + T.skill : 'Train') + '</span></span><span class="t-meta">' + (T.locked || (s.train ? T.note : '')) + '</span></div>'
          + '<div class="go"><span class="t-meta">' + (k.fee ? '<b>' + P.fmt(k.fee) + ' gp</b> is taken now. Stop early and the unworked part comes back.' : name + ' can\u2019t hunt until it is done.') + '</span>'
          + '<button class="m-btn primary" data-act="start" ' + (k.n ? '' : 'disabled') + '>Start ' + k.n + (k.n === 1 ? ' batch' : ' batches') + '</button></div></div></div>';
      }
      const B = D.buy;
      const buy = '<div class="buy"><i class="coin"></i><span class="t-row" style="flex:1">' + name + ' has <b>' + P.dur(h.today) + '</b> of job time left today.<br><span class="t-meta">Extra blocks bought today: ' + B[1] + ' of 4</span></span><button class="m-btn sm" data-act="buy">Buy 2 h more for ' + P.fmt(B[0]) + ' gp</button></div>';
      return '<div class="pad scroll' + (c.compact ? ' compact' : '') + '">' + who + rail + '<div class="cols"><div>' + list + '</div><div>' + card + buy + '</div></div></div>';
    },
    on: {
      pick(c, el) { c.s.pick = el.dataset.h; c.s.want = 0; c.redraw(); },
      trade(c, el) { c.s.trade = el.dataset.t; const f = c.s.data.jobs.find((j) => j.t === c.s.trade); if (f) { c.s.job = f.id; c.s.n = 9999; c.s.want = 0; c.s.n = calc(c).max; } c.redraw(); },
      job(c, el) { const j = c.s.data.jobs.find((x) => x.id === el.dataset.j); c.s.job = j.id; c.s.trade = j.t; c.s.want = 0; c.s.n = 9999; c.s.n = calc(c).max; c.redraw(); },
      dec(c) { c.s.n = Math.max(0, calc(c).n - 1); c.s.want = 0; c.redraw(); },
      inc(c) { const k = calc(c); c.s.want = k.n + 1 > k.max ? k.n + 1 : 0; c.s.n = k.n + 1; c.redraw(); },
      max(c) { c.s.n = 9999; c.s.want = 0; c.s.n = calc(c).max; c.redraw(); },
      type(c, el) { const v = parseInt(el.value.replace(/\D/g, ''), 10) || 0; c.s.n = v; c.s.want = v; const k = calc(c); if (v !== k.n || el.value !== String(v)) { c.redraw(); const i = c.root.querySelector('input'); i.focus(); i.setSelectionRange(9, 9); } else c.redraw(), c.root.querySelector('input').focus(); },
      train(c, el) { if (c.s.data.train.locked) { c.toast(c.s.data.train.locked); return; } c.s.train = el.dataset.v === '1'; c.redraw(); },
      move(c) { const j = job(c); const t = j.takes.find((x) => x[1] === j.fix.item); t[3] += j.fix.held[1]; c.toast('Moved ' + j.fix.held[1] + ' ' + j.fix.item + ' from ' + P.NAME[j.fix.held[0]] + ' to Storage.'); delete j.fix.held; c.s.n = c.s.want || 9999; c.redraw(); },
      market(c) { c.open('market', {}); },
      collect(c) { const h = c.s.data.heroes[c.s.pick], d = h.done; const j = c.s.data.jobs.find((x) => x.makes[0] === d[0]); if (j) j.makes[3] += d[2]; c.s.data.jobs.forEach((x) => x.takes.forEach((t) => { if (t[0] === d[0]) t[3] += d[2]; })); delete h.done; c.toast('+' + P.fmt(d[2]) + ' ' + d[1] + ' to Storage. +' + P.fmt(d[4]) + ' ' + d[3] + ' XP.'); c.s.n = 9999; c.s.n = calc(c).max; c.redraw(); },
      start(c) { const k = calc(c), h = k.h; if (!k.n) return; h.job = k.j.name; h.left = k.sec; h.p = 0; h.today -= k.sec; c.d.gold -= k.fee; k.j.takes.forEach((t) => { t[3] -= k.n * t[2]; }); c.toast(P.NAME[c.s.pick] + ' started ' + k.n + ' batches of ' + k.j.name + '. ' + (k.fee ? P.fmt(k.fee) + ' gp taken. ' : '') + 'Done in ' + P.dur(k.sec) + '.'); P.all(); },
      stop(c) { const h = c.s.data.heroes[c.s.pick]; delete h.job; c.toast(P.NAME[c.s.pick] + ' stopped. The unworked gold came back.'); c.redraw(); },
      buy(c) { const B = c.s.data.buy; if (c.d.gold < B[0]) { c.toast('Not enough gold.'); return; } c.d.gold -= B[0]; c.s.data.heroes[c.s.pick].today += 7200; B[1]++; B[0] = Math.round(B[0] * 1.6 / 100) * 100; c.toast('Bought 2 h of job time. The next block today costs ' + P.fmt(B[0]) + ' gp.'); P.all(); },
    },
  });
})();
