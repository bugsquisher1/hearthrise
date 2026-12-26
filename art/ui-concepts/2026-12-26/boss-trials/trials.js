/* BOSS TRIALS, first picture (2026-12-26). Loaded into the approved social prototype (../../2026-12-21/social/index.html) after room.js, by shot.mjs:
   the window, the wall, the steps and every hero are that prototype's own; the boss's room is the Boss Hall's. Names and numbers are examples. */
(async () => {
  const css = el('style'); css.textContent = `
  #bt{display:grid;grid-template-columns:622px 1fr;gap:0 26px;flex:1;min-height:0;font:500 14px 'Alegreya Sans',sans-serif;color:#b4ad9d;font-variant-numeric:lining-nums tabular-nums}
  #bt .room{position:relative;height:224px;box-shadow:0 0 0 2px #050607}#bt .room canvas{image-rendering:pixelated;display:block}
  #bt .nm{display:flex;align-items:baseline;justify-content:space-between;padding:10px 0 4px}#bt .nm b{font:700 21px Cinzel,serif;color:#efe6cf}
  #bt .facts{display:grid;grid-template-columns:repeat(3,1fr);margin-bottom:10px}#bt .facts div{text-align:center;border-left:1px solid #2c2f35}#bt .facts div:first-child{border:0}
  #bt .facts b{display:block;font-size:16px;color:#efe6cf;line-height:20px}
  #bt .jobs{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:8px 0 12px}
  #bt .job{position:relative;height:104px;background:#15181b;box-shadow:0 0 0 2px #050607,inset 0 0 0 1px #3a3427;padding:8px 10px;box-sizing:border-box}
  #bt .job.on{background:linear-gradient(#251d15,#17181a);box-shadow:0 0 0 2px #050607,inset 0 0 0 2px #b98d4a,inset 0 -4px 0 #e08a3e}
  #bt .job h5{margin:0 0 6px;font:700 14px/18px Cinzel,serif;color:#d9c08a}#bt .job.on h5{color:#ffe9b8}
  #bt .job .f{position:absolute;left:10px;top:36px;width:56px;height:56px;background:#0d0f11;box-shadow:0 0 0 1px #3a3427}
  #bt .job p{margin:0 0 0 66px;line-height:19px;white-space:nowrap}#bt .job p b{color:#efe6cf}#bt .job .s{font-size:18px;font-weight:700;color:#efe6cf}
  #bt .go{display:flex;align-items:center;justify-content:space-between;margin-top:12px}#bt .go .pbtn{min-width:300px;text-align:center}#bt .go div{text-align:right;line-height:18px}#bt .go div b{color:#efe6cf;font-size:16px}
  #bt .tabs{display:flex;gap:18px;border-bottom:1px solid #2c2f35;margin-bottom:10px}#bt .tabs span{padding:0 2px 6px;font:700 14px Cinzel,serif}#bt .tabs .on{color:#ffe9b8;box-shadow:inset 0 -2px 0 #e08a3e}
  #bt .pod{position:relative;height:166px;overflow:hidden;box-shadow:0 0 0 2px #050607}#bt .pod canvas{position:absolute;image-rendering:pixelated}
  #bt .pod .num{position:absolute;width:60px;text-align:center;font:700 16px/18px Cinzel,serif;color:#1c1b17;text-shadow:0 1px 0 #8a857a;z-index:4}
  #bt .t3{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;padding:6px 0 4px}#bt .t3 b{display:block;font:700 14px/18px Cinzel,serif;color:#efe6cf}#bt .t3 i{font-style:normal;color:#efe6cf;font-weight:700}
  #bt .rk{grid-template-columns:36px 86px 1fr auto}#bt .rk .x{text-align:left}#bt .rk .l{min-width:60px}`;
  document.head.appendChild(css);
  const W = HK.window({ title: 'Boss Trials', w: 1130, h: 668 }), g = el('div'); g.id = 'bt'; W.body.appendChild(g);
  const L = el('div'), R = el('div'); g.append(L, R);

  /* the room: your hero in front of the same three allies everyone gets */
  const room = el('div', 'room'), boss = await sheet('art/world/warren/chief_coppercap');
  room.appendChild(bossRoom(311, 112, { ground: 'coppercap_warrens', boss, heroes: [sheets.knight, sheets.berserker, sheets.ranger, sheets.druid] })); L.appendChild(room);
  L.append(el('div', 'nm', '<b>Chief Coppercap</b><span>Next Boss in 3d 4h</span>'),
    el('div', 'facts', '<div>Weak to<b>Poison</b></div><div>Resists<b>Frost</b></div><div>His Damage<b>Rises Every 10s</b></div>'));
  L.appendChild(HK.sec('Your Heroes'));
  const J = el('div', 'jobs'); L.appendChild(J);
  Object.assign(HERO, { Brannoc: { sh: 'berserker', lv: 58, role: 'Melee', by: 'you' }, Aldric2: { sh: 'knight', lv: 58, role: 'Tank', by: 'you' }, Maela2: { sh: 'druid', lv: 57, role: 'Healer', by: 'you' } });
  for (const [t, h, n, w, s, p, on] of [['Damage', 'Brannoc', 'Brannoc', 'Axes', '64.8 DPS', '4th', 1], ['Damage Absorbed', 'Aldric2', 'Aldric', 'Sword and Shield', '41,206', '2nd', 0], ['Healing', 'Maela2', 'Maela', 'Staff', 'No Score', '', 0]]) {
    const c = el('div', 'job' + (on ? ' on' : ''), `<h5>${t}</h5><p><b>${n}</b></p><p>${w}</p><p><span class="s">${s}</span>${p ? ' · ' + p : ''}</p>`), f = el('div', 'f'), k = face(h, 48); k.style.left = k.style.top = '4px'; f.appendChild(k); c.appendChild(f); J.appendChild(c);
  }
  L.append(HK.row('Gear', "Brannoc's Own"), HK.row('Allies', 'Tank, Archer, Healer (Same for All)'));
  const go = el('div', 'go'); go.append(HK.btn('Fight Chief Coppercap', { sel: 1 }), el('div', null, '<b>2 of 3 Tries Left Today</b><br>Each Try: Average of 5 Fights<br>No Stamina Cost')); L.appendChild(go);

  /* the board: three steps, the rest, yours */
  R.appendChild(HK.sec('Damage Leaderboard'));
  R.appendChild(el('div', 'tabs', '<span class="on">Level 40+</span><span>Level 25–39</span><span>Under Level 25</span>'));
  const PW = 400, pod = el('div', 'pod'); pod.appendChild(wall(PW / 2, 83, [[16, 26], [184, 26]], 76)); torch(pod, 20, 58); torch(pod, 356, 58);
  const st = el('canvas'); st.width = PW / 2; st.height = 83; st.style.cssText = `left:0;top:0;width:${PW}px;height:166px;z-index:1`; const x = st.getContext('2d'), r = (X, Y, w, h, c) => { x.fillStyle = c; x.fillRect(X, Y, w, h); };
  for (const [X, Y, w] of [[26, 66, 50], [124, 69, 50], [75, 59, 50]]) { r(X - 1, Y - 1, w + 2, 90, '#050607'); r(X, Y, w, 3, '#8a857a'); r(X, Y, w, 1, '#a8a296'); r(X, Y + 3, w, 90, '#5b5851'); r(X, Y + 3, w, 1, '#36342f'); const q = rng(X); for (let i = 0; i < 16; i++) r(X + 2 + Math.floor(q() * (w - 5)), Y + 5 + Math.floor(q() * 18), 2, 1, q() < .5 ? '#514e48' : '#67635b'); }
  pod.appendChild(st);
  const top = [['Isolde', 'witch', 200, 118, 'I'], ['Halvard', 'brute', 102, 132, 'II'], ['Quill', 'ranger', 298, 138, 'III']];
  for (const [n, sh, cx, y, num] of top) { HERO[n] = { sh, lv: 58, role: 'Melee', by: n }; const f = figure(n, 's', 2); f.style.cssText += `;left:${cx - 64}px;top:${y + 4 - 116}px;z-index:3`; const b = el('div', 'num', num); b.style.cssText = `left:${cx - 30}px;top:${y + 9}px`; pod.append(f, b); }
  R.appendChild(pod);
  R.appendChild(el('div', 't3', '<div><b>Halvard</b><i>69.1</i> DPS<br>Hammer</div><div><b>Isolde</b><i>71.6</i> DPS<br>Grimoire</div><div><b>Quill</b><i>66.0</i> DPS<br>Crossbow</div>'));
  const row = (p, n, w, s, me) => el('div', 'rk' + (me ? ' me' : ''), `<span class="p">${p}</span><span class="n">${n}</span><span class="x">${w}</span><span class="l">${s} DPS</span>`);
  R.append(row('4th', 'Brannoc', 'Axes', '64.8', 1), row('5th', 'Petra', 'Bow', '61.3'), row('6th', 'Cassian', 'Wand', '58.7'), row('7th', 'Odo', 'Sword', '52.4'));
  R.append(HK.row('To Reach 3rd Place', '1.2 DPS'));
  const s2 = HK.sec('Rewards'); s2.style.marginTop = '14px'; R.append(s2, HK.row('Any Score', 'Copper Ladle, a House Trophy'), HK.row('1st to 3rd', 'Kettlebreaker, a Title'), HK.row('Titles Last', 'Until the Next Boss'));
  $('wins').innerHTML = ''; $('wins').appendChild(W.win); $('dock').style.display = 'none'; document.body.dataset.trials = 1;
})();
