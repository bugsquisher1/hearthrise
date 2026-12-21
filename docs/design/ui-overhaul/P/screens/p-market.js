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
    grayjaw_whisker: ['Grayjaw Whisker', 22, 18, [38, 30], [41, 64], [40, '2 h ago'], 'Source: Old Grayjaw'],
    wolf_pelt: ['Wolf Pelt', 40, 4, [7, 500], [9, 14800], [9, '20 m ago'], 'Source: Gray Wolf, Meadowbrook Thicket'],
    gray_dewclaw: ['Gray Dewclaw', 9, 12, null, [25, 1240], [25, '30 m ago'], 'Source: Gray Wolf'],
    raw_wolf_meat: ['Raw Wolf Meat', 112, 2, [3, 2000], [4, 9100], [4, '5 m ago'], 'Cooking Ingredient'],
    bones: ['Bones', 64, 1, [2, 10000], [3, 52400], [3, '4 m ago'], 'Source: Common'],
    small_fang: ['Small Fang', 14, 6, null, [11, 420], [10, '3 h ago'], 'Source: Gray Whelp'],
    den_knot: ['Den Knot', 3, 60, [110, 5], [140, 22], [135, '1 day ago'], 'Source: Briarcoat Wolf'],
    alpha_fang: ['Alpha Fang', 1, 180, null, null, [8800, '6 days ago'], 'Valuable \u00b7 Source: Old Grayjaw'],
  };
  const ORDER = Object.keys(BOARD);
  const net = (n) => Math.round(n * (1 - CUT));
  const step = (id, v, lbl) => '<span class="stp"><i data-act="adj" data-k="' + id + '" data-d="-1">\u2212</i><b>' + lbl + '</b><i data-act="adj" data-k="' + id + '" data-d="1">+</i></span>';
  P.screen({
    id: 'market', title: 'The Weighhouse', key: 'M', size: 'm',
    situations: [['sell', 'Sell'], ['wanted', 'No Listings'], ['mine', 'My Orders']],
    before: (c) => 'R-market-' + (c.s.tab === 'sell' ? 'sell' : c.s.tab === 'mine' ? 'mine' : c.s.pick === 'alpha_fang' ? 'wanted' : 'browse'),
    tabs: (c) => [['browse', 'Browse'], ['sell', 'Sell'], ['mine', 'My Orders', c.s.mine ? c.s.mine.length : 0], ['history', 'History']],
    sub: (c) => (c.s.mine ? c.s.mine.length : 0) + ' / 12 Orders',
    init(stage, sit) {
      const s = { tab: sit === 'wanted' ? 'browse' : sit === 'mine' ? 'mine' : 'sell', pick: sit === 'wanted' ? 'alpha_fang' : 'grayjaw_whisker', have: {}, qty: 22, price: 40, how: 'now', wq: 1, wp: 9000, bq: 10,
        mine: sit === 'mine' ? [{ k: 'sell', id: 'wolf_pelt', q: 40, sold: 12, p: 9, left: '6 days' }, { k: 'want', id: 'alpha_fang', q: 1, sold: 0, p: 9000, left: '5 days' }] : [], hist: [['Sold', 'wolf_pelt', 12, 9, '20 m ago'], ['Bought', 'small_fang', 20, 11, 'yesterday']] };
      ORDER.forEach((k) => { s.have[k] = BOARD[k][1]; }); return s;
    },
    help: '<div class="kv"><b>Listing</b><span>Items offered at a price. Fee 1% on listing.</span><b>Buy Order</b><span>Gold held in escrow to buy at a price. Fee 1% on posting.</span><b>Sale Fee</b><span>4% of every sale.</span><b>Duration</b><span>7 days. Unsold items and unfilled escrow are returned.</span><b>Traders</b><span>Anonymous.</span></div>',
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
      const board = (b) => '<div class="board m-iron-well"><div><span>Shop Price</span><b>' + f(b[2]) + '</b><small>gp</small></div><div><span>Highest Buy Order</span><b>' + (b[3] ? f(b[3][0]) : 'None') + '</b><small>' + (b[3] ? '\u00d7' + f(b[3][1]) : '') + '</small></div><div><span>Lowest Listing</span><b>' + (b[4] ? f(b[4][0]) : 'None') + '</b><small>' + (b[4] ? '\u00d7' + f(b[4][1]) : '') + '</small></div><div><span>Last Sale</span><b>' + (b[5] ? f(b[5][0]) : 'None') + '</b><small>' + (b[5] ? b[5][1] : '') + '</small></div></div>';
      /* Aldous Pell's steelyard: the beam is the price line. Marks are what the board says, the weight is your price, and the green run
         is every price that sells at once. Press the beam to slide the weight. */
      const yard = (b, price) => { const lo = b[2], hi = Math.max(b[4] ? b[4][0] : 0, b[5] ? b[5][0] : 0, price, lo * 2) * 1.12, x = (v) => 'calc(12px + (100% - 12px) * ' + Math.max(0, Math.min(1, (v - lo) / (hi - lo))).toFixed(4) + ')';
        return '<div class="yard" data-act="yard" data-lo="' + lo + '" data-hi="' + hi + '"><img class="hang" src="../img/r-market-hanger.png"><div class="bar"></div>' + (b[3] ? '<div class="zone" style="width:calc((100% - 12px) * ' + ((b[3][0] - lo) / (hi - lo)).toFixed(4) + ')" title="Instant Sale Range"></div>' : '')
          + '<span class="tk" style="left:' + x(lo) + '"><img src="../img/r-market-tick-iron.png"><span>Shop <b>' + f(lo) + '</b></span></span>'
          + (b[3] ? '<span class="tk up l" style="left:' + x(b[3][0]) + '"><img src="../img/r-market-tick-brass.png"><span>Buy Order <b>' + f(b[3][0]) + '</b> \u00d7' + f(b[3][1]) + '</span></span>' : '')
          + (b[4] ? '<span class="tk up r" style="left:' + x(b[4][0]) + '"><img src="../img/r-market-tick-bone.png"><span>Lowest Listing <b>' + f(b[4][0]) + '</b></span></span>' : '')
          + (price != null ? '<span class="po" style="left:' + x(price) + '"><img src="../img/r-market-poise.png">Price ' + f(price) + '</span>' : '') + '</div>'; };
      const item = (id, extra) => '<div class="it"><span class="m-socket"><img src="' + IT(id) + '"></span><div><h3>' + BOARD[id][0] + '</h3><p>' + BOARD[id][6] + (extra || '') + '</p></div></div>';
      if (s.tab === 'mine') return '<div class="pad">' + (s.mine.length ? '' : '<p class="q" style="text-align:center;padding:24px;text-transform:uppercase;letter-spacing:.08em;font-weight:700">No Active Orders</p>')
        + (s.mine.length ? '<div class="lst m-list-well">' + s.mine.map((m, i) => '<div class="r" style="cursor:default"><img src="' + IT(m.id) + '"><div><b>' + (m.k === 'sell' ? 'Sell' : 'Buy') + ' \u00b7 ' + BOARD[m.id][0] + ' \u00d7' + f(m.q) + ' \u00b7 ' + f(m.p) + ' gp</b><span>' + (m.k === 'sell' ? 'Filled ' + f(m.sold) + ' / ' + f(m.q) : 'Filled 0 / ' + f(m.q) + ' \u00b7 Escrow ' + f(m.q * m.p) + ' gp') + ' \u00b7 Expires ' + m.left + '</span></div><button class="m-btn sm" data-act="cancel" data-i="' + i + '">Cancel</button></div>').join('') + '</div><p class="q">Cancel returns unsold items to Storage and escrow to gold. Fees are not refunded.</p>' : '') + '</div>';
      if (s.tab === 'history') return '<div class="pad"><div class="lst m-list-well">' + s.hist.map((h) => '<div class="r" style="cursor:default"><img src="' + IT(h[1]) + '"><div><b>' + h[0] + ' \u00b7 ' + BOARD[h[1]][0] + ' \u00d7' + f(h[2]) + ' \u00b7 ' + f(h[3]) + ' gp</b><span>' + h[4] + '</span></div><span class="v">' + (h[0] === 'Sold' ? '+' + f(net(h[2] * h[3])) : '\u2212' + f(h[2] * h[3])) + '<small>gp</small></span></div>').join('') + '</div></div>';
      if (s.tab === 'browse') {
        const list = '<div class="lst m-list-well">' + ORDER.map((k) => { const b = BOARD[k]; return '<div class="r ' + (k === s.pick ? 'on' : '') + '" data-act="pick" data-id="' + k + '"><img src="' + IT(k) + '"><div><b>' + b[0] + '</b><span>' + (b[4] ? f(b[4][0]) + ' gp \u00b7 \u00d7' + f(b[4][1]) : 'No Listings') + '</span></div></div>'; }).join('') + '</div>';
        let right, say;
        if (B[4]) { const q = Math.min(s.bq, B[4][1]), tot = q * B[4][0], ok = tot <= d.gold; say = '';
          right = item(s.pick) + board(B) + '<div class="ln">Quantity ' + step('bq', q, f(q)) + '</div><div class="kv2 m-iron-well"><span>Unit Price</span><b>' + f(B[4][0]) + ' gp</b><span class="t">Total Cost</span><b>' + f(tot) + ' gp</b></div>'
            + '<div class="go"><span class="t ' + (ok ? '' : 'w') + '">' + (ok ? 'Delivered to Storage' : 'Insufficient Gold') + '</span><span class="sp"></span><button class="m-btn primary" ' + (ok ? 'data-act="buy"' : 'disabled') + '>Buy \u00b7 ' + f(tot) + ' gp</button></div>'; }
        else { const hold = s.wq * s.wp, fee = Math.ceil(hold * FEE), ok = hold + fee <= d.gold, up = s.mine.some((m) => m.k === 'want' && m.id === s.pick); say = '';
          right = item(s.pick) + board(B) + '<div class="ln">Quantity ' + step('wq', s.wq, f(s.wq)) + ' Max Price Each ' + step('wp', s.wp, f(s.wp)) + '</div>'
            + '<div class="kv2 m-iron-well"><span>Escrow</span><b>' + f(hold) + ' gp</b><span>Posting Fee (1%, non-refundable)</span><b>' + f(fee) + ' gp</b><span class="t">Total Cost</span><b>' + f(hold + fee) + ' gp</b></div>'
            + '<p class="q">Duration 7 days. Unfilled escrow is refunded.</p>'
            + '<div class="go"><span class="t ' + (ok || up ? '' : 'w') + '">' + (up ? 'Buy Order Active' : ok ? '' : 'Insufficient Gold') + '</span><span class="sp"></span><button class="m-btn primary" ' + (ok && !up ? 'data-act="want"' : 'disabled') + '>Place Buy Order</button></div>'; }
        return '<div class="pad"><div class="cols' + cp + '"><div>' + list + '</div><div>' + right + '</div></div></div>';
      }
      /* SELL */
      const have = s.have[s.pick] || 0, q = Math.min(s.qty, have);
      const bag = '<div class="src">Source <span class="r-seg"><span class="on">Inventory</span><span data-act="stor">Storage</span></span></div><div class="bag m-list-well">' + ORDER.filter((k) => s.have[k] > 0).map((k) => '<span class="m-socket ' + (k === s.pick ? 'is-sel' : '') + '" data-act="pick" data-id="' + k + '" title="' + BOARD[k][0] + '"><img src="' + IT(k) + '"><b>' + f(s.have[k]) + '</b></span>').join('')
        + '<span class="m-socket no" title="Apprentice Slippers: Not Tradable"><img src="' + IT('apprentice_boots') + '"></span></div><p class="q">Starter equipment is not tradable.</p>';
      if (!have) return '<div class="pad"><div class="cols' + cp + '"><div>' + bag + '</div><div><p class="q">No Item Selected</p></div></div></div>';
      const w = B[3], wq = w ? Math.min(q, w[1]) : 0, nowGet = w ? net(wq * w[0]) : 0, meets = w && s.price <= w[0];
      const listGet = net(q * s.price), fee = Math.ceil(q * s.price * FEE), shop = q * B[2];
      const how = !w && s.how === 'now' ? 'list' : s.how;
      const chNow = '<div class="ch m-iron-well ' + (how === 'now' ? 'on' : '') + (w ? '' : ' off') + '" ' + (w ? 'data-act="how" data-v="now"' : '') + '><i class="rd"></i><div><h4>Sell Now</h4><p>' + (w ? 'Buy Order <b>' + f(w[0]) + ' gp</b> \u00d7' + f(w[1]) + ' \u00b7 Fills ' + f(wq) : 'No Buy Orders') + '</p></div><div class="get">' + (w ? f(nowGet) + ' gp<small>after 4% fee</small>' : '') + '</div></div>';
      const chList = '<div class="ch m-iron-well ' + (how === 'list' ? 'on' : '') + '" data-act="how" data-v="list"><i class="rd"></i><div><h4>List for Sale</h4><p>' + (B[4] ? 'Lowest Listing <b>' + f(B[4][0]) + ' gp</b>' : 'No Listings') + (B[5] ? ' \u00b7 Last Sale <b>' + f(B[5][0]) + ' gp</b>' : '') + '</p>'
        + (how === 'list' ? '<div class="ln" style="margin:6px 0 0">Price Each ' + step('price', s.price, f(s.price)) + (B[4] ? '<button class="m-btn sm" data-act="under">Undercut \u00b7 ' + f(B[4][0] - 1) + '</button>' : '') + '</div>' + (meets ? '<p style="color:var(--torch0);font-weight:700;margin-top:4px">Fills Buy Order immediately at \u2264 ' + f(w[0]) + ' gp</p>' : '') : '') + '</div><div class="get">' + f(listGet) + ' gp<small>on sale, after 4% fee</small><small>Listing Fee ' + f(fee) + ' gp</small></div></div>';
      const chShop = '<div class="ch m-iron-well ' + (how === 'shop' ? 'on' : '') + '" data-act="how" data-v="shop"><i class="rd"></i><div><h4>Sell to Shop</h4><p>Shop Price <b>' + f(B[2]) + ' gp</b></p></div><div class="get">' + f(shop) + ' gp<small>instant</small></div></div>';
      const btn = how === 'now' ? 'Sell \u00d7' + f(wq) + ' \u00b7 +' + f(nowGet) + ' gp' : how === 'shop' ? 'Sell \u00d7' + f(q) + ' \u00b7 +' + f(shop) + ' gp' : 'List \u00d7' + f(q) + ' \u00b7 Fee ' + f(fee) + ' gp';
      const note = how === 'now' ? (wq < q ? 'Unsold: ' + f(q - wq) : '') : how === 'shop' ? 'Shop sales are final.' : 'Duration 7 days. Unsold items return to Storage.';
      return '<div class="pad"><div class="cols' + cp + '"><div>' + bag + '</div><div>' + item(s.pick, ' \u00b7 Owned ' + f(have)) + yard(B, how === 'list' ? s.price : how === 'now' ? w[0] : B[2])
        + '<div class="ln">Quantity ' + step('qty', q, f(q)) + '<button class="m-btn sm" data-act="half">Half</button><button class="m-btn sm" data-act="allq">Max</button></div>' + chNow + chList + chShop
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
      stor(c) { c.toast('Storage: no tradable items'); },
      go(c, el) {
        const s = c.s, B = BOARD[s.pick], f = P.fmt, q = Math.min(s.qty, s.have[s.pick]), how = el.dataset.v, w = B[3];
        if (how === 'now' || (how === 'list' && w && s.price <= w[0])) { const wq = Math.min(q, w[1]), g = net(wq * w[0]); s.have[s.pick] -= wq; c.d.gold += g; s.hist.unshift(['Sold', s.pick, wq, w[0], 'just now']); c.toast('Sold: ' + B[0] + ' \u00d7' + f(wq) + ' \u00b7 +' + f(g) + ' gp'); }
        else if (how === 'shop') { s.have[s.pick] -= q; c.d.gold += q * B[2]; c.toast('Sold: ' + B[0] + ' \u00d7' + f(q) + ' \u00b7 +' + f(q * B[2]) + ' gp'); }
        else { const fee = Math.ceil(q * s.price * FEE); s.have[s.pick] -= q; c.d.gold -= fee; s.mine.push({ k: 'sell', id: s.pick, q, sold: 0, p: s.price, left: '7 days' }); c.toast('Listed: ' + B[0] + ' \u00d7' + f(q) + ' \u00b7 Fee \u2212' + f(fee) + ' gp'); }
        s.qty = s.have[s.pick] || 0; P.all();
      },
      buy(c) { const s = c.s, B = BOARD[s.pick], q = Math.min(s.bq, B[4][1]), t = q * B[4][0]; c.d.gold -= t; s.hist.unshift(['Bought', s.pick, q, B[4][0], 'just now']); c.toast('Purchased: ' + B[0] + ' \u00d7' + P.fmt(q) + ' \u00b7 \u2212' + P.fmt(t) + ' gp'); P.all(); },
      want(c) { const s = c.s, hold = s.wq * s.wp, fee = Math.ceil(hold * FEE); c.d.gold -= hold + fee; s.mine.push({ k: 'want', id: s.pick, q: s.wq, sold: 0, p: s.wp, left: '7 days' }); c.toast('Buy Order placed \u00b7 Escrow ' + P.fmt(hold) + ' gp \u00b7 Fee \u2212' + P.fmt(fee) + ' gp'); P.all(); },
      cancel(c, el) { const s = c.s, m = s.mine[+el.dataset.i]; if (m.k === 'want') c.d.gold += (m.q - m.sold) * m.p; else s.have[m.id] = (s.have[m.id] || 0) + 0; s.mine.splice(+el.dataset.i, 1); c.toast(m.k === 'want' ? 'Buy Order canceled \u00b7 +' + P.fmt((m.q - m.sold) * m.p) + ' gp' : 'Listing canceled \u00b7 Returned \u00d7' + P.fmt(m.q - m.sold)); P.all(); },
    },
  });
})();
