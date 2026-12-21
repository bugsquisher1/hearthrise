/* THE WEIGHHOUSE (refine, Sell reworked). A medium window. The independent review's P1s decide the Sell page:
   - one board, one set of prices. The highest Wanted is always BELOW the lowest listing (38 and 41 here), because a Wanted at or above
     a listing would already have been filled. "Last sold" is one fact with its age. The old "Last price 38" button is gone.
   - two choices that say what you get and when: sell now to the Wanted (gold now), or list (gold when it sells, a fee now).
   - a Wanted says the price each, the total held, the posting cost and when the gold is taken, right beside the button.
   Only the choice being made is brass. */
(function () {
  const IT = P.IT, CUT = 0.04, FEE = 0.01;
  /* id: [name, count in Maela's bag, shop pays, highest Wanted [price, qty] or null, lowest listing [price, qty] or null, last sold [price, ago] or null, where it comes from] */
  const BOARD = {
    grayjaw_whisker: ['Grayjaw Whisker', 22, 18, [38, 30], [41, 64], [40, '2 h ago'], 'Old Grayjaw drops one about every 3 h 30 m of hunting.'],
    wolf_pelt: ['Wolf Pelt', 40, 4, [7, 500], [9, 14800], [9, '20 m ago'], 'Gray Wolves drop these in Meadowbrook Thicket.'],
    gray_dewclaw: ['Gray Dewclaw', 9, 12, null, [25, 1240], [25, '30 m ago'], 'Gray Wolves drop one now and then.'],
    raw_wolf_meat: ['Raw Wolf Meat', 112, 2, [3, 2000], [4, 9100], [4, '5 m ago'], 'Cook it at the Hearth, or sell it raw.'],
    bones: ['Bones', 64, 1, [2, 10000], [3, 52400], [3, '4 m ago'], 'Almost everything drops these.'],
    small_fang: ['Small Fang', 14, 6, null, [11, 420], [10, '3 h ago'], 'Gray Whelps drop these.'],
    den_knot: ['Den Knot', 3, 60, [110, 5], [140, 22], [135, '1 day ago'], 'Briarcoat Wolves drop one now and then.'],
    alpha_fang: ['Alpha Fang', 1, 180, null, null, [8800, '6 days ago'], 'A valuable. Old Grayjaw drops one now and then.'],
  };
  const ORDER = Object.keys(BOARD);
  const net = (n) => Math.round(n * (1 - CUT));
  const step = (id, v, lbl) => '<span class="stp"><i data-act="adj" data-k="' + id + '" data-d="-1">\u2212</i><b>' + lbl + '</b><i data-act="adj" data-k="' + id + '" data-d="1">+</i></span>';
  P.screen({
    id: 'market', title: 'The Weighhouse', key: 'M', size: 'm',
    situations: [['sell', 'Sell a stack'], ['wanted', 'Nobody is selling'], ['mine', 'My listings']],
    before: (c) => 'R-market-' + (c.s.tab === 'sell' ? 'sell' : c.s.tab === 'mine' ? 'mine' : c.s.pick === 'alpha_fang' ? 'wanted' : 'browse'),
    tabs: (c) => [['browse', 'Browse'], ['sell', 'Sell'], ['mine', 'My listings', c.s.mine ? c.s.mine.length : 0], ['history', 'History']],
    sub: (c) => (c.s.mine ? c.s.mine.length : 0) + ' of 12 listings up',
    init(stage, sit) {
      const s = { tab: sit === 'wanted' ? 'browse' : sit === 'mine' ? 'mine' : 'sell', pick: sit === 'wanted' ? 'alpha_fang' : 'grayjaw_whisker', have: {}, qty: 22, price: 40, how: 'now', wq: 1, wp: 9000, bq: 10,
        mine: sit === 'mine' ? [{ k: 'sell', id: 'wolf_pelt', q: 40, sold: 12, p: 9, left: '6 days' }, { k: 'want', id: 'alpha_fang', q: 1, sold: 0, p: 9000, left: '5 days' }] : [], hist: [['Sold', 'wolf_pelt', 12, 9, '20 m ago'], ['Bought', 'small_fang', 20, 11, 'yesterday']] };
      ORDER.forEach((k) => { s.have[k] = BOARD[k][1]; }); return s;
    },
    help: '<p>The Weighhouse is where players sell to each other. Sellers and buyers stay nameless.</p><p>A listing is a stack you offer at a price. A Wanted is gold a player has set aside to buy at a price. When the two meet, the sale happens at once.</p><p>The Weighhouse keeps 4% of every sale. Listing a stack costs 1% of its asking price, paid when you list. Posting a Wanted costs 1% of the gold it holds. Anything unsold or unfilled after 7 days comes back.</p>',
    css: `
.say{font:500 var(--t-headline)/1.3 var(--sans);color:var(--bone1);margin-bottom:8px}.say b{color:var(--gold)}
.cols{display:grid;grid-template-columns:316px minmax(0,1fr);gap:12px}.compact .cols,.cols.cp{grid-template-columns:264px minmax(0,1fr)}
.src{display:flex;align-items:center;gap:8px;margin-bottom:6px;font:500 var(--t-meta)/1 var(--sans);color:var(--stone4)}
.bag{display:grid;grid-template-columns:repeat(5,56px);gap:4px;padding:6px}.cp .bag{grid-template-columns:repeat(4,56px)}
.bag .m-socket{width:56px;height:56px;position:relative;cursor:pointer}.bag .m-socket img{width:32px;height:32px}.bag .m-socket b{position:absolute;right:3px;bottom:1px;font:700 14px/1 var(--sans);color:var(--bone1);text-shadow:0 0 2px #000,0 0 2px #000}
.bag .m-socket.no{opacity:.45}
.q{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4);margin-top:6px}
.it{display:grid;grid-template-columns:64px 1fr;gap:10px;align-items:center}.it .m-socket{width:64px;height:64px}.it .m-socket img{width:32px;height:32px}
.it h3{font:700 var(--t-title)/1.15 var(--head);color:var(--bone1);letter-spacing:.03em}.it p{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4)}
.board{display:grid;grid-template-columns:repeat(4,1fr);margin:8px 0;padding:6px 4px}.board div{padding:2px 8px}.board div+div{box-shadow:inset 2px 0 0 var(--void)}
.board span{display:block;font:500 14px/1.2 var(--sans);color:var(--stone4)}.board b{font:700 var(--t-section)/1.2 var(--sans);color:var(--bone1);font-variant-numeric:lining-nums tabular-nums}.board small{display:block;font:500 14px/1.2 var(--sans);color:var(--stone4)}
.yard{position:relative;height:112px;margin:10px 30px 4px 12px;cursor:pointer}.yard .bar{position:absolute;left:12px;right:0;top:40px;height:14px;background:url(../img/r-market-yard.png) 0 0/16px 14px repeat-x;image-rendering:pixelated}
.yard .zone{position:absolute;left:12px;top:40px;height:14px;background:var(--leaf3);opacity:.55}
.yard .hang{position:absolute;left:0;top:18px;width:18px;height:24px;image-rendering:pixelated}
.yard .tk{position:absolute;top:54px;display:flex;flex-direction:column;align-items:center;transform:translateX(-50%);font:500 14px/1.1 var(--sans);color:var(--stone4);white-space:nowrap}.yard .tk img{width:10px;height:18px}
.yard .tk.up{top:auto;bottom:72px;flex-direction:column-reverse}.yard .tk.up img{transform:scaleY(-1)}.yard .tk.l{align-items:flex-end;transform:translateX(-100%) translateX(5px)}.yard .tk.r{align-items:flex-start;transform:translateX(-5px)}
.yard .tk b{color:var(--bone1)}
.yard .po{position:absolute;top:48px;display:flex;flex-direction:column;align-items:center;transform:translateX(-50%);font:700 var(--t-label)/1.1 var(--sans);color:var(--br3);white-space:nowrap;pointer-events:none}.yard .po img{width:30px;height:42px}
.ch{display:grid;grid-template-columns:22px 1fr auto;gap:10px;align-items:start;padding:8px 10px;cursor:pointer}.ch+.ch{margin-top:6px}
.ch .rd{width:18px;height:18px;margin-top:3px;box-shadow:inset 0 0 0 2px var(--stone4);display:grid;place-items:center}.ch.on .rd{box-shadow:inset 0 0 0 2px var(--br3)}.ch.on .rd::after{content:"";width:8px;height:8px;background:var(--br3)}
.ch h4{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.ch p{font:500 var(--t-meta)/1.35 var(--sans);color:var(--bone0)}.ch p b{color:var(--bone1)}.ch .get{text-align:right;font:700 var(--t-section)/1.1 var(--sans);color:var(--bone1);white-space:nowrap}.ch .get small{display:block;font:500 14px/1.3 var(--sans);color:var(--stone4)}
.ch.on{box-shadow:inset 4px 0 0 var(--br3)}.ch.off{opacity:.5;cursor:default}
.ln{display:flex;align-items:center;gap:10px;margin:8px 0;font:500 var(--t-meta)/1.2 var(--sans);color:var(--stone4);flex-wrap:wrap}
.stp{display:inline-flex;align-items:center;box-shadow:inset 0 0 0 2px var(--iron0);background:var(--void)}.stp i{font:700 var(--t-row)/1 var(--sans);font-style:normal;color:var(--bone0);padding:5px 10px;cursor:pointer}.stp i:hover{background:var(--raised)}.stp b{font:700 var(--t-row)/1 var(--sans);color:var(--bone1);min-width:64px;text-align:center;font-variant-numeric:lining-nums tabular-nums}
.m-btn.sm{font-size:var(--t-label);padding:2px 10px 4px}
.go{display:flex;align-items:center;gap:10px;margin-top:10px}.go .sp{flex:1}.go .t{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4)}.go .t.w{color:var(--torch0);font-weight:700}
.lst .r{display:grid;grid-template-columns:36px 1fr auto;gap:10px;align-items:center;padding:5px 8px;cursor:pointer}.lst .r+.r{box-shadow:inset 0 2px 0 var(--void)}.lst .r.on{background:var(--raised);box-shadow:inset 4px 0 0 var(--br3)}
.lst img{width:32px;height:32px}.lst b{display:block;font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1)}.lst span{font:500 14px/1.2 var(--sans);color:var(--stone4)}.lst .v{font:700 var(--t-row)/1 var(--sans);color:var(--bone1);text-align:right}.lst .v small{display:block;font:500 14px/1.3 var(--sans);color:var(--stone4)}
.kv2{display:grid;grid-template-columns:1fr auto;gap:3px 16px;padding:8px 10px;margin-top:8px;font:500 var(--t-row)/1.3 var(--sans);color:var(--bone0)}.kv2 b{color:var(--bone1);text-align:right;font-variant-numeric:lining-nums tabular-nums}.kv2 .t{color:var(--bone1);font-weight:700}
`,
    render(c) {
      const s = c.s, d = c.d, f = P.fmt, B = BOARD[s.pick], cp = c.compact ? ' cp' : '';
      const board = (b) => '<div class="board m-iron-well"><div><span>The shop pays</span><b>' + f(b[2]) + '</b><small>each, any time</small></div><div><span>A player wants</span><b>' + (b[3] ? f(b[3][0]) : 'None') + '</b><small>' + (b[3] ? 'each, up to ' + f(b[3][1]) : 'no Wanted up') + '</small></div><div><span>Lowest listing</span><b>' + (b[4] ? f(b[4][0]) : 'None') + '</b><small>' + (b[4] ? 'each, ' + f(b[4][1]) + ' for sale' : 'nobody is selling') + '</small></div><div><span>Last sold</span><b>' + (b[5] ? f(b[5][0]) : 'Never') + '</b><small>' + (b[5] ? 'each, ' + b[5][1] : '') + '</small></div></div>';
      /* Aldous Pell's steelyard: the beam is the price line. Marks are what the board says, the weight is your price, and the green run
         is every price that sells at once. Press the beam to slide the weight. */
      const yard = (b, price) => { const lo = b[2], hi = Math.max(b[4] ? b[4][0] : 0, b[5] ? b[5][0] : 0, price, lo * 2) * 1.12, x = (v) => 'calc(12px + (100% - 12px) * ' + Math.max(0, Math.min(1, (v - lo) / (hi - lo))).toFixed(4) + ')';
        return '<div class="yard" data-act="yard" data-lo="' + lo + '" data-hi="' + hi + '"><img class="hang" src="../img/r-market-hanger.png"><div class="bar"></div>' + (b[3] ? '<div class="zone" style="width:calc((100% - 12px) * ' + ((b[3][0] - lo) / (hi - lo)).toFixed(4) + ')" title="Any price here sells at once"></div>' : '')
          + '<span class="tk" style="left:' + x(lo) + '"><img src="../img/r-market-tick-iron.png"><span>Shop pays <b>' + f(lo) + '</b></span></span>'
          + (b[3] ? '<span class="tk up l" style="left:' + x(b[3][0]) + '"><img src="../img/r-market-tick-brass.png"><span>A player wants ' + f(b[3][1]) + ' at <b>' + f(b[3][0]) + '</b></span></span>' : '')
          + (b[4] ? '<span class="tk up r" style="left:' + x(b[4][0]) + '"><img src="../img/r-market-tick-bone.png"><span>Lowest listing <b>' + f(b[4][0]) + '</b></span></span>' : '')
          + (price != null ? '<span class="po" style="left:' + x(price) + '"><img src="../img/r-market-poise.png">Your price ' + f(price) + '</span>' : '') + '</div>'; };
      const item = (id, extra) => '<div class="it"><span class="m-socket"><img src="' + IT(id) + '"></span><div><h3>' + BOARD[id][0] + '</h3><p>' + BOARD[id][6] + (extra || '') + '</p></div></div>';
      if (s.tab === 'mine') return '<div class="pad"><p class="say">' + (s.mine.length ? 'You have ' + s.mine.length + ' up. Gold from a sale goes straight to your purse.' : 'You have nothing listed and no Wanted up.') + '</p>'
        + (s.mine.length ? '<div class="lst m-list-well">' + s.mine.map((m, i) => '<div class="r" style="cursor:default"><img src="' + IT(m.id) + '"><div><b>' + (m.k === 'sell' ? 'Selling ' : 'Wanted, ') + f(m.q) + ' ' + BOARD[m.id][0] + ' at ' + f(m.p) + ' each</b><span>' + (m.k === 'sell' ? f(m.sold) + ' sold so far, ' + f(m.q - m.sold) + ' left. ' : 'None filled yet. ' + f(m.q * m.p) + ' gp is held. ') + 'Ends in ' + m.left + '.</span></div><button class="m-btn sm" data-act="cancel" data-i="' + i + '">Take it down</button></div>').join('') + '</div><p class="q">Taking a listing down returns the unsold stack to Storage. Taking a Wanted down returns the held gold. Fees are not returned.</p>' : '') + '</div>';
      if (s.tab === 'history') return '<div class="pad"><p class="say">Your last trades here.</p><div class="lst m-list-well">' + s.hist.map((h) => '<div class="r" style="cursor:default"><img src="' + IT(h[1]) + '"><div><b>' + h[0] + ' ' + f(h[2]) + ' ' + BOARD[h[1]][0] + ' at ' + f(h[3]) + ' each</b><span>' + h[4] + '</span></div><span class="v">' + (h[0] === 'Sold' ? '+' + f(net(h[2] * h[3])) : '\u2212' + f(h[2] * h[3])) + '<small>gp</small></span></div>').join('') + '</div></div>';
      if (s.tab === 'browse') {
        const list = '<div class="lst m-list-well">' + ORDER.map((k) => { const b = BOARD[k]; return '<div class="r ' + (k === s.pick ? 'on' : '') + '" data-act="pick" data-id="' + k + '"><img src="' + IT(k) + '"><div><b>' + b[0] + '</b><span>' + (b[4] ? 'From ' + f(b[4][0]) + ' each, ' + f(b[4][1]) + ' for sale' : 'None for sale') + '</span></div></div>'; }).join('') + '</div>';
        let right, say;
        if (B[4]) { const q = Math.min(s.bq, B[4][1]), tot = q * B[4][0], ok = tot <= d.gold; say = B[0] + ' sells from <b>' + f(B[4][0]) + '</b> gp each.';
          right = item(s.pick) + board(B) + '<div class="ln">Quantity ' + step('bq', q, f(q)) + '</div><div class="kv2 m-iron-well"><span>' + f(q) + ' at ' + f(B[4][0]) + ' each, the lowest listing</span><b>' + f(tot) + '</b><span class="t">Taken from your purse now</span><b>' + f(tot) + ' gp</b></div>'
            + '<div class="go"><span class="t ' + (ok ? '' : 'w') + '">' + (ok ? 'It goes to Storage at once.' : 'You have ' + f(d.gold) + ' gp.') + '</span><span class="sp"></span><button class="m-btn primary" ' + (ok ? 'data-act="buy"' : 'disabled') + '>Buy ' + f(q) + ' for ' + f(tot) + ' gp</button></div>'; }
        else { const hold = s.wq * s.wp, fee = Math.ceil(hold * FEE), ok = hold + fee <= d.gold, up = s.mine.some((m) => m.k === 'want' && m.id === s.pick); say = 'Nobody is selling ' + B[0] + ' right now. You can post a Wanted for it.';
          right = item(s.pick) + board(B) + '<div class="ln">Quantity ' + step('wq', s.wq, f(s.wq)) + ' Max Price Each ' + step('wp', s.wp, f(s.wp)) + '</div>'
            + '<div class="kv2 m-iron-well"><span>' + f(s.wq) + ' at up to ' + f(s.wp) + ' gp each. This gold is held now and spent only when a seller lists at your price or lower.</span><b>' + f(hold) + '</b><span>Posting cost, 1%. Taken now and not returned.</span><b>' + f(fee) + '</b><span class="t">Leaves your purse now</span><b>' + f(hold + fee) + ' gp</b></div>'
            + '<p class="q">It fills the moment one is listed, even while you are away. Whatever is not filled in 7 days comes back to your purse.</p>'
            + '<div class="go"><span class="t ' + (ok || up ? '' : 'w') + '">' + (up ? 'Your Wanted is up. See My listings.' : ok ? 'You have ' + f(d.gold) + ' gp.' : 'You have ' + f(d.gold) + ' gp. This needs ' + f(hold + fee) + '.') + '</span><span class="sp"></span><button class="m-btn primary" ' + (ok && !up ? 'data-act="want"' : 'disabled') + '>Post Wanted, hold ' + f(hold) + ' gp</button></div>'; }
        return '<div class="pad"><p class="say">' + say + '</p><div class="cols' + cp + '"><div>' + list + '</div><div>' + right + '</div></div></div>';
      }
      /* SELL */
      const have = s.have[s.pick] || 0, q = Math.min(s.qty, have);
      const bag = '<div class="src">Sell from <span class="r-seg"><span class="on">Maela\u2019s bag</span><span data-act="stor">Storage</span></span></div><div class="bag m-list-well">' + ORDER.filter((k) => s.have[k] > 0).map((k) => '<span class="m-socket ' + (k === s.pick ? 'is-sel' : '') + '" data-act="pick" data-id="' + k + '" title="' + BOARD[k][0] + '"><img src="' + IT(k) + '"><b>' + f(s.have[k]) + '</b></span>').join('')
        + '<span class="m-socket no" title="Apprentice Slippers. Starting kit cannot be sold to players."><img src="' + IT('apprentice_boots') + '"></span></div><p class="q">Starting kit cannot be sold to players.</p>';
      if (!have) return '<div class="pad"><p class="say">Pick a stack to sell.</p><div class="cols' + cp + '"><div>' + bag + '</div><div><p class="q">Nothing is picked.</p></div></div></div>';
      const w = B[3], wq = w ? Math.min(q, w[1]) : 0, nowGet = w ? net(wq * w[0]) : 0, meets = w && s.price <= w[0];
      const listGet = net(q * s.price), fee = Math.ceil(q * s.price * FEE), shop = q * B[2];
      const how = !w && s.how === 'now' ? 'list' : s.how;
      const say = w ? 'A player will pay <b>' + f(nowGet) + '</b> gp now for ' + (wq < q ? f(wq) + ' of your ' + f(q) : 'your ' + f(q)) + ' ' + B[0] + (q > 1 ? 's' : '') + '.' : 'No player wants ' + B[0] + ' right now. You can list it or sell it to the shop.';
      const chNow = '<div class="ch m-iron-well ' + (how === 'now' ? 'on' : '') + (w ? '' : ' off') + '" ' + (w ? 'data-act="how" data-v="now"' : '') + '><i class="rd"></i><div><h4>Sell Now</h4><p>' + (w ? 'A player wants up to ' + f(w[1]) + ' at <b>' + f(w[0]) + ' each</b>. ' + f(wq) + ' sell at once.' : 'No Wanted is up for this.') + '</p></div><div class="get">' + (w ? f(nowGet) + ' gp<small>now, after the 4% cut</small>' : '') + '</div></div>';
      const chList = '<div class="ch m-iron-well ' + (how === 'list' ? 'on' : '') + '" data-act="how" data-v="list"><i class="rd"></i><div><h4>List for Sale</h4><p>' + (B[4] ? 'The lowest listing is <b>' + f(B[4][0]) + '</b>' : 'Nobody else is selling') + (B[5] ? ', and the last sale was at <b>' + f(B[5][0]) + '</b>, ' + B[5][1] : '') + '. Buyers take the cheapest listing first.</p>'
        + (how === 'list' ? '<div class="ln" style="margin:6px 0 0">Price Each ' + step('price', s.price, f(s.price)) + (B[4] ? '<button class="m-btn sm" data-act="under">One under the lowest, ' + f(B[4][0] - 1) + '</button>' : '') + '</div>' + (meets ? '<p style="color:var(--torch0);font-weight:700;margin-top:4px">At ' + f(w[0]) + ' or less this sells to the Wanted at once.</p>' : '') : '') + '</div><div class="get">' + f(listGet) + ' gp<small>when all ' + f(q) + ' sell</small><small>' + f(fee) + ' gp fee now</small></div></div>';
      const chShop = '<div class="ch m-iron-well ' + (how === 'shop' ? 'on' : '') + '" data-act="how" data-v="shop"><i class="rd"></i><div><h4>Sell to Shop</h4><p>The shop pays ' + f(B[2]) + ' each and takes any amount.</p></div><div class="get">' + f(shop) + ' gp<small>now</small></div></div>';
      const btn = how === 'now' ? 'Sell ' + f(wq) + ' now for ' + f(nowGet) + ' gp' : how === 'shop' ? 'Sell ' + f(q) + ' to the shop for ' + f(shop) + ' gp' : 'List ' + f(q) + ' at ' + f(s.price) + ' each, pay ' + f(fee) + ' gp';
      const note = how === 'now' ? (wq < q ? 'The other ' + f(q - wq) + ' stay in the bag.' : 'Gold goes to your purse at once.') : how === 'shop' ? 'A shop sale cannot be undone.' : 'Unsold stacks come back to Storage after 7 days.';
      return '<div class="pad"><p class="say">' + say + '</p><div class="cols' + cp + '"><div>' + bag + '</div><div>' + item(s.pick, ' In Maela\u2019s bag: ' + f(have) + '.') + yard(B, how === 'list' ? s.price : how === 'now' ? w[0] : B[2])
        + '<div class="ln">Quantity ' + step('qty', q, f(q)) + '<button class="m-btn sm" data-act="half">Half</button><button class="m-btn sm" data-act="allq">All ' + f(have) + '</button></div>' + chNow + chList + chShop
        + '<div class="go"><span class="t">' + note + '</span><span class="sp"></span><button class="m-btn primary" data-act="go" data-v="' + how + '">' + btn + '</button></div></div></div></div>';
    },
    on: {
      pick(c, el) { const s = c.s; s.pick = el.dataset.id; const b = BOARD[s.pick]; s.qty = s.have[s.pick] || 1; s.price = b[5] ? b[5][0] : b[4] ? b[4][0] : b[2] * 2; s.how = b[3] ? 'now' : 'list'; s.bq = Math.min(10, b[4] ? b[4][1] : 10); if (s.pick === 'alpha_fang') { s.wq = 1; s.wp = 9000; } else { s.wq = 10; s.wp = b[5] ? b[5][0] : b[2] * 2; } c.redraw(); },
      how(c, el) { c.s.how = el.dataset.v; c.redraw(); },
      adj(c, el) { const s = c.s, k = el.dataset.k, dlt = +el.dataset.d, big = s[k] >= 1000 ? 100 : s[k] >= 200 ? 10 : 1; s[k] = Math.max(1, s[k] + dlt * big); if (k === 'qty') s.qty = Math.min(s.qty, s.have[s.pick]); c.redraw(); },
      half(c) { c.s.qty = Math.max(1, Math.floor(c.s.have[c.s.pick] / 2)); c.redraw(); },
      allq(c) { c.s.qty = c.s.have[c.s.pick]; c.redraw(); },
      yard(c, el, ev) { const r = el.getBoundingClientRect(), k = (ev.clientX - r.left - 12 * (r.width / el.offsetWidth)) / (r.width - 12 * (r.width / el.offsetWidth)), lo = +el.dataset.lo, hi = +el.dataset.hi; c.s.price = Math.max(1, Math.round(lo + Math.max(0, Math.min(1, k)) * (hi - lo))); c.s.how = 'list'; c.redraw(); },
      under(c) { c.s.price = BOARD[c.s.pick][4][0] - 1; c.redraw(); },
      stor(c) { c.toast('Storage holds nothing you can sell here yet.'); },
      go(c, el) {
        const s = c.s, B = BOARD[s.pick], f = P.fmt, q = Math.min(s.qty, s.have[s.pick]), how = el.dataset.v, w = B[3];
        if (how === 'now' || (how === 'list' && w && s.price <= w[0])) { const wq = Math.min(q, w[1]), g = net(wq * w[0]); s.have[s.pick] -= wq; c.d.gold += g; s.hist.unshift(['Sold', s.pick, wq, w[0], 'just now']); c.toast('Sold ' + f(wq) + ' ' + B[0] + ' at ' + f(w[0]) + ' each. ' + f(g) + ' gp added to your purse.'); }
        else if (how === 'shop') { s.have[s.pick] -= q; c.d.gold += q * B[2]; c.toast('The shop paid ' + f(q * B[2]) + ' gp for ' + f(q) + ' ' + B[0] + '.'); }
        else { const fee = Math.ceil(q * s.price * FEE); s.have[s.pick] -= q; c.d.gold -= fee; s.mine.push({ k: 'sell', id: s.pick, q, sold: 0, p: s.price, left: '7 days' }); c.toast('Listed ' + f(q) + ' ' + B[0] + ' at ' + f(s.price) + ' each. ' + f(fee) + ' gp fee taken.'); }
        s.qty = s.have[s.pick] || 0; P.all();
      },
      buy(c) { const s = c.s, B = BOARD[s.pick], q = Math.min(s.bq, B[4][1]), t = q * B[4][0]; c.d.gold -= t; s.hist.unshift(['Bought', s.pick, q, B[4][0], 'just now']); c.toast('Bought ' + P.fmt(q) + ' ' + B[0] + ' for ' + P.fmt(t) + ' gp. It is in Storage.'); P.all(); },
      want(c) { const s = c.s, hold = s.wq * s.wp, fee = Math.ceil(hold * FEE); c.d.gold -= hold + fee; s.mine.push({ k: 'want', id: s.pick, q: s.wq, sold: 0, p: s.wp, left: '7 days' }); c.toast('Wanted posted. ' + P.fmt(hold) + ' gp is held and ' + P.fmt(fee) + ' gp was taken.'); P.all(); },
      cancel(c, el) { const s = c.s, m = s.mine[+el.dataset.i]; if (m.k === 'want') c.d.gold += (m.q - m.sold) * m.p; else s.have[m.id] = (s.have[m.id] || 0) + 0; s.mine.splice(+el.dataset.i, 1); c.toast(m.k === 'want' ? 'Wanted taken down. ' + P.fmt((m.q - m.sold) * m.p) + ' gp is back in your purse.' : 'Listing taken down. ' + P.fmt(m.q - m.sold) + ' ' + BOARD[m.id][0] + ' went back to Storage.'); P.all(); },
    },
  });
})();
