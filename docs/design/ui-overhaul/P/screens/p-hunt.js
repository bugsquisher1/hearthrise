/* THE HUNT HUD (refine). The bar holds only what this hero uses plus the one socket they open next, so Level 6 and Level 60 do not
   wear the same apparatus. It sits in one place for every class. Health and mana live on the party plate only. A socket carries a
   state mark, never a sentence: the sentence is in the card that hovering or pressing the socket opens. Leave hunt stands apart
   from everything else and asks once. Risk is the party's and lives on Party, not here. */
(function () {
  const AB = P.AB, IT = P.IT, SU = (id) => '../../../../assets/icons-bundle/pixel/supplies/' + id + '.png';
  /* i icon, n name, w when (plain words), c count, cd [seconds left, share], st: wait | never | store, why */
  const BAR = P.BAR = {
    early: { lv: 6, xp: 45, stance: 'Balanced, follows Aldric', next: ['Protective Ward', 'Level 8', AB('protective_ward')], slots: [
      { i: IT('cooked_trout'), n: 'Cooked Trout', v: 'Eat', t: ['selfhp', 50], c: 46 },
      { i: IT('turnip_juice'), n: 'Turnip Juice', v: 'Drink', t: ['selfmp', 30], c: 23 },
      { i: AB('mend'), n: 'Mend', v: 'Cast', t: ['low', 60], cd: [2.1, .35] },
      { i: AB('green_sickness'), n: 'Green Sickness', v: 'Cast', w: 'Casts when her target is not sick yet.', c: 180, rune: 'Chalked Water Rune' }] },
    advanced: { lv: 60, xp: 71, stance: 'Balanced, follows Aldric', next: ['Hoarfrost', 'Level 62', AB('hoarfrost')], slots: [
      { i: AB('spring_tide'), n: 'Spring Tide', v: 'Cast', t: ['count', 50, 2], c: 214, cd: [41, .68], rune: 'Carved Water Rune' },
      { i: AB('greater_mend'), n: 'Greater Mend', v: 'Cast', t: ['hero', 50, 'brannoc'], c: 214, rune: 'Carved Water Rune', share: 'Greater Mend' },
      { i: AB('greater_mend'), n: 'Greater Mend', v: 'Cast', t: ['low', 60], c: 214, rune: 'Carved Water Rune', share: 'Greater Mend' },
      { i: IT('cooked_swordfish'), n: 'Cooked Swordfish', v: 'Eat', t: ['selfhp', 45], c: 38 },
      { i: IT('goldenroot_tea'), n: 'Goldenroot Tea', v: 'Drink', t: ['selfmp', 40], c: 112 },
      { i: AB('protective_ward'), n: 'Protective Ward', v: 'Cast', t: ['hero', 70, 'brannoc', 'ward'], c: 96, cd: [7.2, .6], rune: 'Carved Earth Rune' },
      { i: AB('circle_of_renewal'), n: 'Circle of Renewal', v: 'Cast', t: ['party', 75], c: 214, rune: 'Carved Water Rune' },
      { i: AB('mend'), n: 'Mend', v: 'Cast', t: ['selfhp', 60] },
      { i: AB('green_sickness'), n: 'Green Sickness', v: 'Cast', w: 'Casts when it would hit 3 or more monsters and her mana is at least 60%.', c: 188, cd: [3.9, .39], rune: 'Carved Poison Rune', now: 'Two monsters are in reach now. It needs three.' },
      { i: AB('green_sickness'), n: 'Green Sickness', v: 'Cast', w: 'Casts when her target is not sick yet.', c: 188, rune: 'Carved Poison Rune', now: 'Her target is sick for 6 more seconds.' },
      { i: SU('salted_swordfish'), n: 'Salted Swordfish', v: 'Eat', t: ['selfhp', 45], st: 'store', why: 'Only when her own Cooked Swordfish are gone. Bought from the store as she eats, 20 gp each.' },
      { i: SU('thin_goldenroot_tea'), n: 'Thin Goldenroot Tea', v: 'Drink', t: ['selfmp', 40], st: 'store', why: 'Only when her own tea is gone. Bought from the store as she drinks, 78 gp each.' },
      { i: AB('circle_of_renewal'), n: 'Circle of Renewal', v: 'Cast', t: ['count', 90, 3], c: 214, st: 'wait', why: 'Waiting. Fewer than 3 heroes are hurt.', rune: 'Carved Water Rune' },
      { i: AB('green_sickness'), n: 'Green Sickness', v: 'Cast', w: 'Casts when her target is a boss.', c: 188, st: 'never', why: 'This has not fired once. Green Sickness in socket 10 always goes first.', rune: 'Carved Poison Rune', now: 'No boss is in the fight.' }] },
  };
  /* a rule in plain words, made from its parts so Hunt prep and the bar can never tell two stories */
  P.words = (s) => { const t = s.t; if (!t) return s.w; const v = s.v === 'Eat' ? 'Eats' : s.v === 'Drink' ? 'Drinks' : 'Casts';
    return t[0] === 'selfhp' ? (s.v === 'Cast' ? 'Casts on herself when her health is at most ' : v + ' when her health is at most ') + t[1] + '%.' : t[0] === 'selfmp' ? v + ' when her mana is at most ' + t[1] + '%.'
      : t[0] === 'low' ? 'Casts on the ally with the least health, at ' + t[1] + '% or less.' : t[0] === 'hero' ? 'Casts on ' + P.NAME[t[2]] + ' at ' + t[1] + '% health or less' + (t[3] ? ', if he has no Ward.' : '.')
      : t[0] === 'count' ? 'Casts when ' + t[2] + ' or more heroes are under ' + t[1] + '% health.' : 'Casts when the party is at ' + t[1] + '% health or less.'; };
  const H = P.H = { tip: -1, leave: false, low: false };
  const slot = (s, i) => '<div class="hs m-socket ' + (s.st || '') + (H.tip === i ? ' is-sel' : '') + '" data-hud="slot" data-i="' + i + '"><img src="' + s.i + '">'
    + '<span class="no">' + (i + 1) + '</span>' + (s.cd ? '<i class="cd" style="height:' + Math.round(s.cd[1] * 64) + 'px"></i><span class="cdn">' + s.cd[0] + '</span>' : '')
    + (s.c ? '<span class="n">' + P.fmt(s.c) + '</span>' : '') + (s.st === 'never' ? '<i class="mk never">!</i>' : s.st === 'wait' ? '<i class="mk wait"></i>' : s.st === 'store' ? '<img class="mk coin" src="../img/r-inventory-mark-sell.png">' : '') + '</div>';
  P.huntHud = (el) => {
    const G = P.G, d = P.d(), b = BAR[G.stage], me = G.view === 'maela';
    let h = '<aside class="h-slip m-window m-steel-plate" data-hud="report"><div class="hd"><span class="t-section">This hunt</span><span class="t-meta">' + d.huntClock + '</span><span class="sp"></span><span class="r-key">L</span></div>'
      + '<div class="kv2"><span>Average XP an hour, a hero</span><b>' + P.fmt(d.xphAvg) + '</b>' + (d.profitParty ? '<span>Party profit an hour</span><b>' + P.fmt(d.profitParty) + ' gp</b>' : '<span>Coins and loot so far</span><b>894 gp</b>') + '</div>'
      + (H.low ? '<div class="low"><p><b>Maela\u2019s Goldenroot Tea runs out in about 9 minutes.</b> After that she drinks Thin Goldenroot Tea from the store at 78 gp each.</p><button class="m-btn sm" data-hud="party">See supplies</button></div>' : '')
      + (G.stage === 'advanced' ? '<div class="find"><span class="m-socket r-rare"><img src="' + IT('maple_wand') + '"></span><p><b>A Rare Maple Wand dropped.</b> Nobody here fights with a wand, so the loot plan sells it in town.</p></div>' : '<p class="ev">The party climbed to <b>Depth 4</b>.</p>') + '</aside>';
    h += '<section class="h-bar m-window m-steel-frame' + (b.slots.length > 8 ? ' two' : '') + '"><div class="who"><b>' + P.NAME[G.view] + '</b><span class="t-meta">Level ' + d.hero[G.view].lv + '</span><div class="m-bar thin"><i class="xp" style="width:' + b.xp + '%"></i></div><span class="t-meta"><b>' + b.xp + '%</b> to Level ' + (d.hero[G.view].lv + 1) + '</span></div>';
    if (me) h += '<div class="slots">' + b.slots.map(slot).join('') + '<div class="hs m-socket nxt" data-hud="next" title="' + b.next[0] + ' opens at ' + b.next[1] + '"><img src="' + b.next[2] + '"><span class="lvl">' + b.next[1] + '</span></div></div>';
    else h += '<p class="t-row other">The prototype carries Maela\u2019s bar. Press Maela on the left.</p>';
    h += '<div class="side"><span class="t-meta">' + b.stance + '</span><button class="m-btn sm" data-hud="prep">Hunt prep <span class="r-key">P</span></button></div></section>';
    h += '<button class="h-leave m-btn sm" data-hud="leave">Leave hunt</button>';
    if (H.tip >= 0 && me) { const s = b.slots[H.tip];
      h += '<div class="h-tip m-window m-steel-plate"><div class="th"><span class="m-socket"><img src="' + s.i + '"></span><div><b>' + s.n + '</b><span class="t-meta">Socket ' + (H.tip + 1) + (s.rune ? '. Spends 1 ' + s.rune + ', ' + P.fmt(s.c) + ' left' : s.c ? '. ' + P.fmt(s.c) + ' left' : '') + '</span></div></div><p>' + P.words(s) + '</p>'
        + (s.why ? '<p class="' + (s.st === 'never' ? 'warn' : 'm') + '">' + s.why + '</p>' : s.cd ? '<p class="m">Ready again in ' + s.cd[0] + ' seconds.</p>' : '<p class="m">Ready.</p>') + '<span class="m-link" data-hud="prep">Change this in Hunt prep</span></div>'; }
    if (H.leave) h += '<div class="h-ask m-window m-steel-frame"><h3>Leave ' + d.ground + '?</h3><p>The party walks home to Havora with what it carries' + (d.profitParty ? ', about <b>' + P.fmt(d.profitParty) + ' gp</b> of coins and loot' : '') + '. You keep the <b>' + d.huntLeft + '</b> of hunting left today.</p><div class="go"><button class="m-btn" data-hud="stay">Keep hunting</button><button class="m-btn primary" data-hud="leaveGo">Leave hunt</button></div></div>';
    el.innerHTML = h;
    el.onmouseover = (e) => { const s = e.target.closest('[data-hud=slot]'); if (s && H.tip !== +s.dataset.i && !H.pin) { H.tip = +s.dataset.i; P.huntHud(el); } };
  };
  P.huntOn = (el) => {
    const a = el.dataset.hud, x = document.getElementById('hudx');
    if (a === 'slot') { const i = +el.dataset.i; H.pin = !(H.pin && H.tip === i); H.tip = H.pin ? i : -1; }
    else if (a === 'next') P.toast(el.title + '. It takes the next socket on the bar.');
    else if (a === 'prep') { P.open('prep', {}); return; } else if (a === 'report') { P.open('report', {}); return; } else if (a === 'party') { P.open('party', {}); return; }
    else if (a === 'leave') H.leave = true; else if (a === 'stay') H.leave = false;
    else if (a === 'leaveGo') { H.leave = false; P.G.scene = 'town'; P.all(); if (P.screens.return) P.open('return', {}); else P.toast('The party is home. The Return window opens here.'); return; }
    P.huntHud(x);
  };
})();
