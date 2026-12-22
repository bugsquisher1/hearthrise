// Shared content for R-hunt, R-report and R-rules. Real names from content-pack.json and src/data.
// Numbers: hunt rates from content-pack analyzer.sampleEarly / sampleAdvanced and grounds[].estimates (ESTIMATE),
// Level XP from levelCurve, prices from supplies, monster facts from src/shell/monster-facts.js. Anything else is
// marked "invented" in the report.
window.RH = { AB: '../../../assets/icons-bundle/pixel/abilities/', SU: '../../../assets/icons-bundle/pixel/supplies/',
  IT: '../../../assets/icons-bundle/pixel/items/', HD: '../../../assets/icons-bundle/pixel/heads/' };
(function () { const { AB, SU, IT } = RH;

/* A slot: [icon, name, verb, conditions (words), short tip under the socket, extra]
   extra: n (count badge), src ('store'), cd (cooldown seconds left, share 0..1), gl ('2+' or '!'), lock ('Melee 12') */
RH.bars = {
  aldric6: [
    { i: IT + 'cooked_shrimp.png', name: 'Cooked Shrimp', verb: 'Eat', when: ['my HP is at most 50%'], tip: 'HP ≤ 50%', n: 131, tab: 'food' },
    { i: IT + 'turnip_juice.png', name: 'Turnip Juice', verb: 'Drink', when: ['my mana is at most 30%'], tip: 'Mana ≤ 30%', n: 24, tab: 'food' },
    { i: AB + 'mend.png', name: 'Mend', verb: 'Cast', when: ['my HP is at most 60%'], tip: 'HP ≤ 60%', cd: 2.1, share: .35 },
    { i: AB + 'turning_cut.png', name: 'Turning Blow', verb: 'Cast', when: ['it would hit at least 2 monsters'], tip: '2+ monsters', gl: '2+' },
    { i: AB + 'rend.png', name: 'Rend', verb: 'Cast', when: ['my target has fewer than 3 Bleed stacks'], tip: 'Bleed < 3', n: 86, cd: 4.6, share: .77, rune: 'Chalked Rupture Rune' },
    { i: AB + 'gash.png', name: 'Gash', verb: 'Cast', when: ['it would hit at least 2 monsters'], tip: 'Melee 12', lock: 'Melee 12', say: ['Melee 12', 'off'] },
  ],
  maela60: [
    { i: AB + 'spring_tide.png', name: 'Spring Tide', verb: 'Cast', when: ['the party has at least 2 heroes under half health'], tip: '2 under 50%', gl: '2+', n: 214, cd: 41, share: .68, rune: 'Carved Water Rune' },
    { i: AB + 'greater_mend.png', name: 'Greater Mend', verb: 'Cast', when: ['the HP of the Melee (shield) is at most 50%'], tip: 'Tank ≤ 50%', n: 214, rune: 'Carved Water Rune' },
    { i: AB + 'greater_mend.png', name: 'Greater Mend', verb: 'Cast', when: ['the HP of the lowest ally is at most 60%'], tip: 'Lowest ≤ 60%', n: 214, rune: 'Carved Water Rune' },
    { i: IT + 'cooked_swordfish.png', name: 'Cooked Swordfish', verb: 'Eat', when: ['my HP is at most 45%'], tip: 'HP ≤ 45%', n: 46, tab: 'food' },
    { i: IT + 'goldenroot_tea.png', name: 'Goldenroot Tea', verb: 'Drink', when: ['my mana is at most 40%'], tip: 'Mana ≤ 40%', n: 112, tab: 'food' },
    { i: AB + 'protective_ward.png', name: 'Protective Ward', verb: 'Cast', when: ['the HP of the Melee (shield) is at most 70%', 'an effect Ward is missing on the ally I would heal'], tip: 'Tank ≤ 70%', n: 96, cd: 7.2, share: .6, rune: 'Carved Earth Rune' },
    { i: AB + 'circle_of_renewal.png', name: 'Circle of Renewal', verb: 'Cast', when: ['the party’s HP is at most 75%'], tip: 'Party ≤ 75%', n: 214, rune: 'Carved Water Rune' },
    { i: AB + 'greater_mend.png', name: 'Greater Mend', verb: 'Cast', when: ['the HP of the lowest ally is at most 80%', 'my mana is at least 50%'], tip: 'Lowest ≤ 80%', n: 214, rune: 'Carved Water Rune' },
    { i: AB + 'mend.png', name: 'Mend', verb: 'Cast', when: ['my HP is at most 60%'], tip: 'HP ≤ 60%' },
    { i: AB + 'green_sickness.png', name: 'Green Sickness', verb: 'Cast', when: ['it would hit at least 3 monsters', 'my mana is at least 60%'], tip: '3+ monsters', gl: '2+', n: 188, cd: 3.9, share: .39, rune: 'Carved Poison Rune' },
    { i: AB + 'green_sickness.png', name: 'Green Sickness', verb: 'Cast', when: ['the fight is on', 'an effect Green Sickness is missing on my target'], tip: 'Not sick', n: 188, rune: 'Carved Poison Rune' },
    { i: SU + 'salted_swordfish.png', name: 'Salted Swordfish', verb: 'Eat', when: ['my HP is at most 45%'], tip: 'HP ≤ 45%', src: 'store', tab: 'food', price: 20 },
    { i: SU + 'thin_goldenroot_tea.png', name: 'Thin Goldenroot Tea', verb: 'Drink', when: ['my mana is at most 40%'], tip: 'Mana ≤ 40%', src: 'store', tab: 'food', price: 78 },
    { i: AB + 'protective_ward.png', name: 'Protective Ward', verb: 'Cast', when: ['the HP of the Ranger is at most 50%'], tip: 'Ranger ≤ 50%', n: 96, rune: 'Carved Earth Rune' },
    { i: AB + 'greater_mend.png', name: 'Greater Mend', verb: 'Cast', when: ['the HP of yourself is at most 70%'], tip: 'Me ≤ 70%', n: 214, rune: 'Carved Water Rune' },
    { i: AB + 'circle_of_renewal.png', name: 'Circle of Renewal', verb: 'Cast', when: ['the party has at least 3 heroes under 90% health'], tip: '3 under 90%', gl: '2+', n: 214, rune: 'Carved Water Rune', say: ['Needs 3+ hurt allies', 'wait'] },
    { i: AB + 'green_sickness.png', name: 'Green Sickness', verb: 'Cast', when: ['my target is a boss'], tip: 'Boss', gl: '!', n: 188, rune: 'Carved Poison Rune', never: 'Never fires. Green Sickness in slot 11 always goes first.', say: ['Never fires', 'off'] },
    { i: SU + 'thin_pumpkin_cider.png', name: 'Thin Pumpkin Cider', verb: 'Drink', when: ['my mana is at most 20%'], tip: 'Mana ≤ 20%', src: 'store', tab: 'food', price: 45 },
    { i: AB + 'protective_ward.png', name: 'Protective Ward', verb: 'Cast', when: ['the pack has at least 1 monster casting at me'], tip: 'Cast at me', n: 96, rune: 'Carved Earth Rune' },
    { i: AB + 'green_sickness.png', name: 'Green Sickness', verb: 'Cast', when: ['my mana is at least 85%'], tip: 'Mana ≥ 85%', n: 188, rune: 'Carved Poison Rune' },
  ],
  /* Tamsin, Level 12, Ranged 12 (the ranger state): the pick on the bar is what fires (lane/ammo-clear). Iron Arrows with no condition
     is her main shot, bought from the store at 1 gp for 4 (AMMO_SHEAF, 1390). Steel waits for Ranged 19 (SUPPLY_GATES.ranged[2]). */
  tamsin12: [
    { i: IT + 'cooked_shrimp.png', name: 'Cooked Shrimp', verb: 'Eat', when: ['my HP is at most 50%'], tip: 'HP ≤ 50%', n: 64, tab: 'food' },
    { i: IT + 'turnip_juice.png', name: 'Turnip Juice', verb: 'Drink', when: ['my mana is at most 30%'], tip: 'Mana ≤ 30%', n: 18, tab: 'food' },
    { i: AB + 'hunters_mark.png', name: 'Hunter’s Mark', verb: 'Cast', when: ['an effect Hunter’s Mark is missing on my target'], tip: 'Not marked', cd: 7.4, share: .62 },
    { i: AB + 'precision_shot.png', name: 'Precision Shot', verb: 'Cast', when: [], tip: 'When ready', cd: 1.8, share: .3 },
    { i: AB + 'raking_shot.png', name: 'Raking Shot', verb: 'Cast', when: ['it would hit at least 2 monsters'], tip: '2+ monsters', say: ['2+ monsters', 'wait'] },
    { i: AB + 'flame_volley.png', name: 'Flame Volley', verb: 'Cast', when: ['it would hit at least 3 monsters'], tip: '3+ monsters', rune: 'Chalked Fire Rune', say: ['None left', 'off'], dry: true },
    { i: SU + 'plain_steel_arrows.png', name: 'Steel Arrows', verb: 'Shoot with', when: ['my target is a boss'], tip: 'Boss', lock: 'Ranged 19', say: ['Ranged 19', 'off'], tab: 'ammo' },
    { i: SU + 'plain_iron_arrows.png', name: 'Iron Arrows', verb: 'Shoot with', when: [], tip: 'Main shot', src: 'store', tab: 'ammo', price: 1, sheaf: 4 },
  ],
};

})();
RH.heroes = {
  aldric: { name: 'Aldric', role: 'Melee', face: 'f-aldric' },
  brannoc: { name: 'Brannoc', role: 'Melee (shield)', face: 'f-brannoc' },
  maela: { name: 'Maela', role: 'Healer', face: 'f-maela' },
  tamsin: { name: 'Tamsin', role: 'Ranger', face: 'f-tamsin' },
};

/* the HUD's pieces as HTML */
RH.seat = (h, o) => {
  const H = RH.heroes[h];
  const hp = Math.round(100 * o.hp[0] / o.hp[1]), mp = Math.round(100 * o.mp[0] / o.mp[1]);
  return `<div class="sh-seat ${o.cls || ''}"><div class="sh-well"><div class="sh-face sh-${H.face}"></div></div><div class="mid">
    <div class="nm"><b>${H.name}</b><span class="role">${H.role}</span><span class="lv">${o.lv}</span>${o.rt ? `<span class="rt num">${o.rt}</span>` : ''}</div>
    <div class="m-bar"><i class="hp" style="width:${hp}%"></i><span class="t num">${o.hp[0]} / ${o.hp[1]}</span></div>
    <div class="m-bar mpb"><i class="mp" style="width:${mp}%"></i><span class="t num">${o.mp[0]} / ${o.mp[1]}</span></div>
    <div class="st2"><span class="st ${o.warn ? 'warn' : ''}">${o.st}</span>${o.sup ? `<span class="sup">${o.sup}</span>` : ''}</div></div></div>`;
};
RH.away = (h, o) => {
  const H = RH.heroes[h];
  return `<div class="sh-seat away ${o.cls || ''}"><div class="sh-well"><div class="sh-face sh-${H.face}"></div></div><div class="mid">
    <div class="nm"><b>${H.name}</b><span class="role">${H.role}</span><span class="lv">${o.lv}</span>${o.badge ? `<span class="bdg">${o.badge}</span>` : ''}</div>
    <div class="st" style="color:var(--bone0)">${o.doing}</div>
    <div class="st ${o.warn ? 'warn' : ''}">${o.st}</div>${o.show ? `<div style="margin-top:calc(1*var(--ap))">${o.show}</div>` : ''}</div></div>`;
};
RH.pocket = (s, no) => {
  if (!s) return `<div class="m-socket pk empty"><span class="no">${no}</span></div>`;
  if (s === '+') return `<div class="m-socket pk empty"><span class="no">${no}</span><span class="add">+</span></div>`;
  const cd = s.cd ? `<i class="cd" style="height:calc(${Math.round(32 * s.share)}*var(--ap))"></i><span class="cdn">${s.cd}</span>` : '';
  return `<div class="m-socket pk ${s.lock ? 'lock' : ''} ${s.firing ? 'firing' : ''} ${s.hov ? 'hov' : ''}"><img src="${s.i}" alt=""><span class="no">${no}</span>${cd}
    ${s.gl ? `<span class="gl ${s.gl === '!' ? 'bang' : ''}">${s.gl}</span>` : ''}${s.n != null && !s.cd ? `<span class="n">${s.n.toLocaleString('en-US')}</span>` : ''}
    ${s.src ? '<span class="src">store</span>' : ''}${s.lock ? `<span class="need">${s.lock}</span>` : ''}</div>`;
};
RH.belt = (slots) => {
  const row = (a) => a.map((s, k) => RH.pocket(s, a.base + k + 1)).join('');
  const all = Array.from({ length: 20 }, (_, k) => slots[k] || (k === slots.length ? '+' : null));
  const r1 = all.slice(0, 10); r1.base = 0; const r2 = all.slice(10); r2.base = 10;
  return `<div class="rows"><div class="rowline">${row(r1)}</div><div class="rowline">${row(r2)}</div></div>`;
};
RH.ladder = (held, deep, drop) => Array.from({ length: 20 }, (_, k) => {
  const d = k + 1; let c = '';
  if (d <= held) c = 'on'; else if (drop && d <= drop) c = 'drop'; else if (d <= deep) c = 'deep';
  return `<i class="${c}"></i>`;
}).join('');
/* THE LIVE BAR (lane/hunt-bar-redesign 97cc395ee + lane/ammo-clear 3ef10693c): vitals | Food and Drink sockets (+ Ammo for a hero
   that shoots) | the moves in the order the hero tries them, 9 columns of 2, numbered in that order | the fight panel.
   The first food row and the first drink row of the bar stand in the sockets and are not drawn again in the grid. */
const kindOf = (s) => (s && s.tab === 'food' ? (s.verb === 'Drink' ? 'drink' : 'food') : null);
RH.socketWhen = (s) => {
  const m = /my (HP|mana) is at most (\d+)%/.exec(s.when[0] || '');
  const w = m ? (m[1] === 'HP' ? 'HP' : 'Mana') + ' under ' + m[2] + '%' : 'When needed';
  return s.src === 'store' ? s.price + ' gp each · ' + w : w;
};
RH.split = (bar) => {
  const all = Array.from({ length: 20 }, (_, k) => bar[k] || null);
  const rows = { food: [], drink: [] };
  all.forEach((s, k) => { const t = kindOf(s); if (t) rows[t].push(k); });
  const sock = new Set([rows.food[0], rows.drink[0]].filter((k) => k !== undefined));
  const moves = all.map((s, k) => [s, k]).filter(([s, k]) => s && !sock.has(k));
  return { all, rows, moves };
};
RH.move = (s, no, next) => {
  if (!s) return `<div class="m-socket pk empty"><span class="no"></span>${next ? '<span class="add">+</span>' : ''}</div>`;
  const cd = s.cd ? `<i class="cd" style="height:calc(${Math.round(32 * s.share)}*var(--ap))"></i><span class="cdn">${s.cd}</span>` : '';
  const say = s.say ? `<span class="say ${s.say[1]}">${s.say[0]}</span>` : '';
  return `<div class="m-socket pk ${s.lock ? 'lock' : ''} ${s.say ? 'has-say ' + s.say[1] : ''}"><img src="${s.i}" alt=""><span class="no">${no}</span>${cd}
    ${s.n != null && !s.cd ? `<span class="n">${s.n.toLocaleString('en-US')}</span>` : ''}${s.src ? '<span class="src">store</span>' : ''}${say}</div>`;
};
RH.sock = (kind, s, o) => {
  const lab = { food: 'Food', drink: 'Drink', ammo: 'Ammo' }[kind];
  if (!s) return `<div class="cs empty"><div class="m-socket"><span class="glyph">${kind === 'food' ? 'F' : 'D'}</span></div><span class="k">${lab}</span><span class="w">Pick a ${kind}</span></div>`;
  return `<div class="cs ${o.first ? 'first' : ''} ${o.cls || ''}"><div class="m-socket ${o.ring || ''}"><img src="${s.i}" alt="">${o.rank ? `<b class="rk">${o.rank}</b>` : ''}${o.n != null ? `<span class="n">${o.n.toLocaleString('en-US')}</span>` : ''}</div>
    <span class="k">${lab}</span><span class="w">${o.when}</span>${o.more ? `<span class="more">${o.more}</span>` : ''}</div>`;
};
/* the top menu, place banner, plate frame and chat dock are shell.js (shell pass, Dec 21) */
