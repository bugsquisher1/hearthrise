/* THE HUNT HUD (refine). The bar holds only what this hero uses plus the one socket they open next, so Level 6 and Level 60 do not
   wear the same apparatus. It sits in one place for every class. Health and mana live on the party plate only. A socket carries a
   state mark, never a sentence: the sentence is in the card that hovering or pressing the socket opens. Leave hunt stands apart
   from everything else and asks once. Risk is the party's and lives on Party, not here. */
(function () {
  const AB = P.AB, IT = P.IT, SU = (id) => '../../../../assets/icons-bundle/pixel/supplies/' + id + '.png';
  /* i icon, n name, w when (plain words), c count, cd [seconds left, share], st: wait | never | store, why */
  const BAR = P.BAR = {
    early: { lv: 6, xp: 45, stance: 'Balanced \u00b7 Assist Aldric', next: ['Protective Ward', 'Level 8', AB('protective_ward')], slots: [
      { i: IT('cooked_trout'), n: 'Cooked Trout', v: 'Eat', t: ['selfhp', 50], c: 46 },
      { i: IT('turnip_juice'), n: 'Turnip Juice', v: 'Drink', t: ['selfmp', 30], c: 23 },
      { i: AB('mend'), n: 'Mend', v: 'Cast', t: ['low', 60], cd: [2.1, .35] },
      { i: AB('green_sickness'), n: 'Green Sickness', v: 'Cast', w: 'Target: No Green Sickness', c: 180, rune: 'Chalked Water Rune' }] },
    advanced: { lv: 60, xp: 71, stance: 'Balanced \u00b7 Assist Aldric', next: ['Hoarfrost', 'Level 62', AB('hoarfrost')], slots: [
      { i: AB('spring_tide'), n: 'Spring Tide', v: 'Cast', t: ['count', 50, 2], c: 214, cd: [41, .68], rune: 'Carved Water Rune' },
      { i: AB('greater_mend'), n: 'Greater Mend', v: 'Cast', t: ['hero', 50, 'brannoc'], c: 214, rune: 'Carved Water Rune', share: 'Greater Mend' },
      { i: AB('greater_mend'), n: 'Greater Mend', v: 'Cast', t: ['low', 60], c: 214, rune: 'Carved Water Rune', share: 'Greater Mend' },
      { i: IT('cooked_swordfish'), n: 'Cooked Swordfish', v: 'Eat', t: ['selfhp', 45], c: 38 },
      { i: IT('goldenroot_tea'), n: 'Goldenroot Tea', v: 'Drink', t: ['selfmp', 40], c: 112 },
      { i: AB('protective_ward'), n: 'Protective Ward', v: 'Cast', t: ['hero', 70, 'brannoc', 'ward'], c: 96, cd: [7.2, .6], rune: 'Carved Earth Rune' },
      { i: AB('circle_of_renewal'), n: 'Circle of Renewal', v: 'Cast', t: ['party', 75], c: 214, rune: 'Carved Water Rune' },
      { i: AB('mend'), n: 'Mend', v: 'Cast', t: ['selfhp', 60] },
      { i: AB('green_sickness'), n: 'Green Sickness', v: 'Cast', w: 'Targets \u2265 3 \u00b7 Self Mana \u2265 60%', c: 188, cd: [3.9, .39], rune: 'Carved Poison Rune', now: 'Targets in Range: 2 / 3' },
      { i: AB('green_sickness'), n: 'Green Sickness', v: 'Cast', w: 'Target: No Green Sickness', c: 188, rune: 'Carved Poison Rune', now: 'Target Affected: 6 s' },
      { i: SU('salted_swordfish'), n: 'Salted Swordfish', v: 'Eat', t: ['selfhp', 45], st: 'store', why: 'Fallback: Cooked Swordfish depleted. Store price 20 gp.' },
      { i: SU('thin_goldenroot_tea'), n: 'Thin Goldenroot Tea', v: 'Drink', t: ['selfmp', 40], st: 'store', why: 'Fallback: Goldenroot Tea depleted. Store price 78 gp.' },
      { i: AB('circle_of_renewal'), n: 'Circle of Renewal', v: 'Cast', t: ['count', 90, 3], c: 214, st: 'wait', why: 'Waiting: Injured Allies 2 / 3', rune: 'Carved Water Rune' },
      { i: AB('green_sickness'), n: 'Green Sickness', v: 'Cast', w: 'Target: Boss', c: 188, st: 'never', why: 'Never Triggered. Blocked by Slot 10.', rune: 'Carved Poison Rune', now: 'No Boss Present' }] },
  };
  /* a rule in plain words, made from its parts so Hunt prep and the bar can never tell two stories */
  P.words = (s) => { const t = s.t; if (!t) return s.w;
    return t[0] === 'selfhp' ? 'Self Health \u2264 ' + t[1] + '%' : t[0] === 'selfmp' ? 'Self Mana \u2264 ' + t[1] + '%'
      : t[0] === 'low' ? 'Lowest Ally Health \u2264 ' + t[1] + '%' : t[0] === 'hero' ? P.NAME[t[2]] + ' Health \u2264 ' + t[1] + '%' + (t[3] ? ' \u00b7 No Ward' : '')
      : t[0] === 'count' ? 'Allies Below ' + t[1] + '% Health \u2265 ' + t[2] : 'Party Health \u2264 ' + t[1] + '%'; };
  const H = P.H = { tip: -1, leave: false, low: false };
  const slot = (s, i) => '<div class="hs m-socket ' + (s.st || '') + (H.tip === i ? ' is-sel' : '') + '" data-hud="slot" data-i="' + i + '"><img src="' + s.i + '">'
    + '<span class="no">' + (i + 1) + '</span>' + (s.cd ? '<i class="cd" style="height:' + Math.round(s.cd[1] * 64) + 'px"></i><span class="cdn">' + s.cd[0] + '</span>' : '')
    + (s.c ? '<span class="n">' + P.fmt(s.c) + '</span>' : '') + (s.st === 'never' ? '<i class="mk never">!</i>' : s.st === 'wait' ? '<i class="mk wait"></i>' : s.st === 'store' ? '<img class="mk coin" src="../img/r-inventory-mark-sell.png">' : '') + '</div>';
  /* the level gauge, drawn 1 art px per canvas px: experience on the outer course, health left, mana right */
  const gauge = (cv, kind, hp, mp, xp) => {
    const cs = getComputedStyle(document.documentElement), v = (n, f) => (cs.getPropertyValue(n) || '').trim() || f;
    const C = { rim: v('--iron0', '#0c0b0a'), dark: v('--void', '#0c0b0a'), body: v('--body', '#1c1815'), xp: P.G.dir === 'b' || P.G.dir === 'c' ? '#d47836' : v('--gold', '#c6a064'), xpHi: P.G.dir === 'b' || P.G.dir === 'c' ? '#f0a04a' : v('--bone1', '#e2d9c5'), xpOff: v('--iron2', '#303432'),
      hp: v('--blood1', '#b3332b'), hpLo: v('--blood0', '#6e1c18'), mp: v('--frost0', '#3f7fbf'), mpLo: v('--water1', '#1f4a78'), off: v('--iron1', '#232625'), br: v('--br1', '#927044') };
    const x = cv.getContext('2d'), arch = kind === 'arch', cx = 31.5, cy = arch ? 31.5 : 31.5, base = 62;
    const legs = 30, arc = Math.PI * 29, tot = arch ? legs * 2 + arc : Math.PI * 2 * 29;
    x.clearRect(0, 0, 64, 64);
    for (let py = 0; py < 64; py++) for (let px = 0; px < 64; px++) {
      const dx = px - cx, dy = py - cy; let r, s;
      if (arch) { if (py >= base) { if (px >= 0 && px < 64) { x.fillStyle = py === base ? C.br : py === 63 ? C.rim : C.xpOff; x.fillRect(px, py, 1, 1); } continue; }
        if (py > cy) { r = Math.abs(dx); s = dx < 0 ? base - py : legs + arc + (py - cy); } else { r = Math.hypot(dx, dy); s = legs + (Math.atan2(dy, dx) + Math.PI) / Math.PI * arc; } }
      else { r = Math.hypot(dx, dy); let a = Math.atan2(dx, -dy); if (a < 0) a += Math.PI * 2; s = a / (Math.PI * 2) * tot; }
      if (r > 32) continue; let c;
      if (r > 31) c = C.rim;
      else if (r > 27) { const joint = arch ? Math.floor(s) % 13 === 0 : Math.floor(s / tot * 40 + 0.5) !== Math.floor((s - 1) / tot * 40 + 0.5) && false; c = joint ? C.rim : s / tot <= xp ? (r > 30 ? C.xpHi : C.xp) : C.xpOff; }
      else if (r > 26) c = C.rim;
      else if (r > 18) { const lo = arch ? 1 : cy - 26, hi = arch ? base : cy + 26, f = (hi - py) / (hi - lo), left = dx < 0;
        if (Math.abs(dx) < 1 && !arch) c = C.rim; else if (arch && py < 7 && Math.abs(dx) < 4) c = Math.abs(dx) < 3 ? C.br : C.rim;
        else c = f <= (left ? hp : mp) ? (r > 24 ? (left ? C.hp : C.mp) : r > 20 ? (left ? C.hp : C.mp) : (left ? C.hpLo : C.mpLo)) : C.off; }
      else if (r > 17) c = C.rim; else if (r > 16) c = C.br; else c = C.dark;
      x.fillStyle = c; x.fillRect(px, py, 1, 1);
    }
  };
  P.huntHud = (el) => {
    const G = P.G, d = P.d(), b = BAR[G.stage], me = G.view === 'maela'; const gz = G.hud === 'ring' || G.hud === 'arch', hv = d.hero[G.view];
    let h = '<aside class="h-slip m-window m-steel-plate" data-hud="report"><div class="hd"><span class="t-section">Hunt Statistics</span><span class="t-meta">' + d.huntClock + '</span><span class="sp"></span><span class="r-key">L</span></div>'
      + '<div class="kv2"><span>Experience / Hero</span><b>' + P.fmt(d.xphAvg) + ' XP/h</b>' + (d.profitParty ? '<span>Party Profit</span><b>' + P.fmt(d.profitParty) + ' gp/h</b>' : '<span>Loot Value</span><b>894 gp</b>') + '</div>'
      + (H.low ? '<div class="low"><p><b>Low Supplies</b><br>Maela \u00b7 Goldenroot Tea \u00b7 9 m<br>Fallback: Store, 78 gp</p><button class="m-btn sm" data-hud="party">Supplies</button></div>' : '')
      + (G.stage === 'advanced' ? '<div class="find"><span class="m-socket r-rare"><img src="' + IT('maple_wand') + '"></span><p><b>Rare Maple Wand</b><br>Not Usable \u00b7 Marked: Sell</p></div>' : '<p class="ev">Depth Reached <b>4</b></p>') + '</aside>';
    h += '<section class="h-bar m-window m-steel-frame' + (b.slots.length > 8 ? ' two' : '') + (gz ? ' gz-on' : '') + '">' + (gz ? '<div class="gz ' + G.hud + '" title="Health ' + hv.hp[0] + ' / ' + hv.hp[1] + '  Mana ' + hv.mp[0] + ' / ' + hv.mp[1] + '  Experience ' + b.xp + '%"><canvas width="64" height="64"></canvas><b>' + hv.lv + '</b></div><div class="who gzw"><b>' + P.NAME[G.view] + '</b><span class="gv hp">' + hv.hp[0] + ' / ' + hv.hp[1] + '</span><span class="gv mp">' + hv.mp[0] + ' / ' + hv.mp[1] + '</span><span class="t-meta">Experience <b>' + b.xp + '%</b></span></div>'
      : '<div class="who"><b>' + P.NAME[G.view] + '</b><span class="t-meta">Level ' + hv.lv + '</span><div class="m-bar thin"><i class="xp" style="width:' + b.xp + '%"></i></div><span class="t-meta"><b>' + b.xp + '%</b></span></div>');
    if (me) h += '<div class="slots">' + b.slots.map(slot).join('') + '<div class="hs m-socket nxt" data-hud="next" title="' + b.next[0] + ' \u00b7 ' + b.next[1] + '"><img src="' + b.next[2] + '"><span class="lvl">' + b.next[1] + '</span></div></div>';
    else h += '<p class="t-row other">Prototype: only Maela\u2019s action bar is modeled.</p>';
    h += '<div class="side"><span class="t-meta">' + b.stance + '</span><button class="m-btn sm" data-hud="prep">Hunt Prep <span class="r-key">P</span></button></div></section>';
    h += '<button class="h-leave m-btn sm" data-hud="leave">Leave Hunt</button>';
    if (H.tip >= 0 && me) { const s = b.slots[H.tip];
      h += '<div class="h-tip m-window m-steel-plate"><div class="th"><span class="m-socket"><img src="' + s.i + '"></span><div><b>' + s.n + '</b><span class="t-meta">Slot ' + (H.tip + 1) + (s.rune ? ' \u00b7 ' + s.rune + ' \u00d7' + P.fmt(s.c) : s.c ? ' \u00b7 \u00d7' + P.fmt(s.c) : '') + '</span></div></div><p>' + P.words(s) + '</p>'
        + (s.why ? '<p class="' + (s.st === 'never' ? 'warn' : 'm') + '">' + s.why + '</p>' : s.cd ? '<p class="m">Cooldown ' + s.cd[0] + ' s</p>' : '<p class="m">Ready</p>') + '<span class="m-link" data-hud="prep">Edit in Hunt Prep</span></div>'; }
    if (H.leave) h += '<div class="h-ask m-window m-steel-frame"><h3>Leave ' + d.ground + '?</h3><p>Party returns to Havora. Loot is kept.<br>Hunting Time Remaining <b>' + d.huntLeft + '</b></p><div class="go"><button class="m-btn" data-hud="stay">Cancel</button><button class="m-btn primary" data-hud="leaveGo">Leave Hunt</button></div></div>';
    el.innerHTML = h;
    if (gz) gauge(el.querySelector('.gz canvas'), G.hud, hv.hp[0] / hv.hp[1], hv.mp[0] / hv.mp[1], b.xp / 100);
    el.onmouseover = (e) => { const s = e.target.closest('[data-hud=slot]'); if (s && H.tip !== +s.dataset.i && !H.pin) { H.tip = +s.dataset.i; P.huntHud(el); } };
  };
  P.huntOn = (el) => {
    const a = el.dataset.hud, x = document.getElementById('hudx');
    if (a === 'slot') { const i = +el.dataset.i; H.pin = !(H.pin && H.tip === i); H.tip = H.pin ? i : -1; }
    else if (a === 'next') P.toast('Next Ability: ' + el.title);
    else if (a === 'prep') { P.open('prep', {}); return; } else if (a === 'report') { P.open('report', {}); return; } else if (a === 'party') { P.open('party', {}); return; }
    else if (a === 'leave') H.leave = true; else if (a === 'stay') H.leave = false;
    else if (a === 'leaveGo') { H.leave = false; P.G.scene = 'town'; P.all(); if (P.screens.return) P.open('return', {}); else P.toast('Returned to Havora'); return; }
    P.huntHud(x);
  };
})();
