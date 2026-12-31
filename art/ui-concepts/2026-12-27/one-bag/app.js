/* Draws the tabs of the prototype. The window, sockets, buttons and tooltips are the approved Inventory's kit. */
const $ = (s, r) => (r || document).querySelector(s), stage = $('#stage'), tipEl = () => $('#tip');
const SCENES = [['home', 'Coming Home'], ['bag', 'Inventory'], ['one', 'Hunting: One Player'], ['two', 'Hunting: Two Players'], ['give', 'Give a Rare'], ['facts', 'What Changes']];
const HINT = {
  home: 'The hunt is over. Press Equip beside Klappa\u2019s Klub: one press puts it on Isa.',
  bag: 'A face on an item is the hero it suits. Pick an item, then press Equip.',
  one: 'A diagram, not a game screen. Press Start Hunt, then Next Kill.',
  two: 'A diagram. Maela and Corin are your friend Rowan\u2019s heroes.',
  give: 'Back in town with a friend. Your Rare has a Give to Maela button. A Signature doesn\u2019t.',
  facts: 'Today against one bag, and how big the real build is.' };
const V = { scene: 'home', view: 0, sel: null, kind: 'all', q: '', sorted: false, ups: false, ask: null, said: '', full: false, fresh: new Set() };
const KINDS = [['all', 'All'], ['gear', 'Gear'], ['food', 'Food'], ['material', 'Materials'], ['valuable', 'Valuables'], ['junk', 'Junk']];
const RAR = { rare: 'rare', signature: 'epic' }, RARW = { rare: 'Rare', signature: 'Signature' };
const NAMES = { helmet: 'Helmet', cape: 'Cape', body: 'Body Armor', belt: 'Belt', pants: 'Leg Armor', boots: 'Boots', necklace: 'Necklace', earrings: 'Earrings', gloves: 'Gloves', ring1: 'Ring', ring2: 'Ring', ammo: 'Ammo', weapon: 'Main Hand', shield: 'Offhand' };
const MARK = { best: 'up', upgrade: 'up', downgrade: 'down', cannot: 'no', tradeoff: 'side', build: 'side', same: 'side' };
const STAT = ['defB', 'atkB', 'strB', 'rangeAtkB', 'rangeStrB', 'magicAtkB', 'magicStrB', 'critB'];
const pic = (e) => PACK['i/' + e.id], sheets = {}, canvases = [];
const duo = () => V.scene === 'two' || V.scene === 'give', myHeroes = () => (duo() ? G.heroes.slice(0, 2) : G.heroes);
const btn = (label, on, why, o) => { const b = HK.btn(label, o); b.setAttribute('role', 'button'); if (why) { b.setAttribute('aria-disabled', 'true'); b.title = why; } else { b.tabIndex = 0; b.onclick = on; } return b; };
const face = (h, size) => HK.face(sheets[h.sheet], size);
const box = (cls, ...kids) => { const d = el('div', cls); d.append(...kids); return d; };

/* ── an item ── */
const typeOf = (e) => {
  const it = I[e.id], s = it.slot;
  if (s === 'weapon') return T(it.twoHanded ? 'details.kind_two' : 'details.kind_one', { kind: T('details.weapon_' + ({ hammer: 'hammer', axe: 'axe', sword: 'sword', ranged: /crossbow/.test(e.id) ? 'crossbow' : 'ranged', magic: /wand/.test(e.id) ? 'wand' : 'staff' })[it.weaponType]) });
  if (s === 'ammo') return 'Ammo';
  if (/^(helmet|body|pants|boots|gloves|belt)$/.test(s) && it.armourClass) return T('details.weight_' + it.armourClass, { slot: T('details.slot_' + s) });
  if (s) return T('details.slot_' + s);
  if (it.type === 'key') return 'Key'; if (/^cache/.test(e.id)) return 'Cache';
  return { food: it.heals ? 'Food' : 'Drink', junk: 'Junk', valuable: 'Valuable', material: 'Material' }[kindOf(e)];
};
const sub = (e) => (e.piece ? RARW[e.piece.rarity] + ' ' : '') + typeOf(e);
const traitsHtml = (e) => (!e.piece ? '' : e.piece.signature ? HK.trait('', HR.SIGNATURES[e.piece.signature].tip.replace('{move}', 'Sunder Armor or Anvil Drop'), 'epic') : e.piece.traits.map((x) => HK.trait(HR.traitName(x.id) + ' ' + ['', 'I', 'II', 'III'][x.rank], HR.traitRule(x.id, x.rank), 'rare')).join(''));
function tipOf(e, heroes) {
  const it = I[e.id], b = heroes && bestFor(e, heroes), col = e.piece ? `var(--rar-${RAR[e.piece.rarity]})` : '#efe6cf';
  return HK.tipHtml({ icon: pic(e), name: nameOf(e), color: col, sub: sub(e) }, (it.slot === 'ammo' ? [] : STAT.filter((k) => it[k])).map((k) => HK.tr(HR.statName(k), HR.statText(k, it[k]))).join('') + traitsHtml(e) + (it.heals ? HK.tr(T('details.restores_health'), it.heals) : '') + (b ? HK.tr('Recommended', b.h.name, 'pos') : ''));
}
function cell(e, o = {}) {
  const s = HK.slot({ icon: pic(e), q: e.q > 1 ? e.q : '', rarity: e.piece && RAR[e.piece.rarity], eq: o.eq });
  s.dataset.e = e.uid; HK.hover(s, () => tipOf(e, o.heroes)); if (V.sel === e) s.classList.add('sel'); if (V.fresh.has(e.uid)) s.classList.add('fresh');
  const b = o.heroes && !o.eq && bestFor(e, o.heroes); if (b) { const f = face(b.h, 16); f.className = 'for'; s.appendChild(f); }
  if (e.lock) s.appendChild(el('i', 'lock')); if (o.pick) { s.tabIndex = 0; s.setAttribute('role', 'button'); s.setAttribute('aria-label', nameOf(e)); s.onclick = () => { V.sel = V.sel === e ? null : e; draw(); }; }
  return s;
}
function grid(list, n, min, o) { const g = el('div', 'grid'); g.style.gridTemplateColumns = `repeat(${n},44px)`; g.append(...list.map((e) => cell(e, o))); for (let i = list.length; i < Math.max(min, Math.ceil(list.length / n) * n); i++) g.appendChild(HK.slot({})); return g; }
function figure(h, k) { const c = el('canvas', 'fig'); c.width = c.height = 64; c.style.width = c.style.height = 64 * k + 'px'; c._s = sheets[h.sheet]; canvases.push(c); return c; }
function doll(h) {
  const d = el('div', 'dolls'), at = { helmet: [0, 0], cape: [0, 1], body: [0, 2], belt: [0, 3], pants: [0, 4], boots: [0, 5], necklace: [4, 0], earrings: [4, 1], gloves: [4, 2], ring1: [4, 3], ring2: [4, 4], ammo: [4, 5], weapon: [1.5, 5], shield: [2.5, 5] };
  const c = figure(h, 4), p = el('img', 'ped'); p.src = PX.ped2; p.alt = ''; c.style.cssText += ';left:-10px;top:-26px'; p.style.cssText = 'width:176px;height:60px;left:30px;top:178px'; d.append(p, c);
  for (const k of SLOTS) { const e = h.eq[k], s = e ? cell(e, { eq: true, pick: true }) : HK.slot({ eq: true, sil: PX.sil[k] }); if (!e) s.title = NAMES[k] + ': Empty Slot'; s.style.left = at[k][0] * 48 + 'px'; s.style.top = at[k][1] * 48 + 'px'; d.appendChild(s); }
  return d;
}
const verdHtml = (r) => `<span class="v ${r.verdict}">${MARK[r.verdict] ? `<img alt="" src="${PACK['v-' + MARK[r.verdict]]}">` : ''}${T('details.verdict_' + r.verdict)}</span>`;
const deltaHtml = (r) => [r.levels ? ['Item Level', r.levels, signed(r.levels)] : null, ...HR.bothWays(r.changes.filter((c) => c.main), 2, (c) => c.delta > 0).map((c) => [HR.statName(c.key), c.delta, HR.statText(c.key, c.delta)])].filter(Boolean).map(([l, d, t]) => `<i>${l} <b class="${d > 0 ? 'up' : 'dn'}">${t}</b></i>`).join('');

/* ── windows ── */
function win(title, w, h, x, y) { const o = HK.window({ title, w, h, controls: ['close'] }); o.win.style.left = Math.round(x) + 'px'; o.win.style.top = Math.round(y) + 'px'; o.ctl.close.title = 'Close'; stage.appendChild(o.win); return o.body; }
const equipBtn = (r, e, label) => btn(label || 'Equip', () => { const s = wear(r, e); V.view = r.h.i; if (V.scene === 'home') V.sel = null; say(s); });
function report(W, H) {
  const b = win('Hunt Report', 800, 560, (W - 800) / 2, (H - 560) / 2), up = upgrades(myHeroes()), f = box('rep');
  f.append(el('div', 'ttl', '<b>Meadowbrook Thicket</b><span>12h</span>'), HK.sec('Finds'));
  for (const e of G.finds.filter((x) => isGear(x))) {
    const on = G.heroes.find((h) => Object.values(h.eq).includes(e)), bagged = G.mine.bag.includes(e) && e, r = bagged && !on && bestFor(bagged, myHeroes()), row = el('div', 'find');
    row.append(cell(e, {}), el('div', 'nm2', `<b class="${e.piece ? e.piece.rarity : ''}">${nameOf(e)}</b><span>${sub(e)}</span>`));
    if (on) row.append(face(on, 32), el('div', 'who', `<b>${on.name}</b><span class="v worn">Equipped</span>`));
    else if (r) row.append(face(r.h, 32), el('div', 'who', `<b>${r.h.name}</b><div class="ch">${deltaHtml(r)}</div>`), equipBtn(r, bagged));
    else row.append(el('div', 'who none', 'In Bag'));
    f.appendChild(row);
  }
  f.append(HK.sec('Also Found'), grid(G.finds.filter((x) => !isGear(x)), 14, 14, {}));
  f.append(box('ft', el('span', 'cnt', `Bag ${used(G.mine)} / ${G.mine.cap}`), el('span', 'said', V.said), btn('Inventory', () => go('bag')), btn('Equip Upgrades' + (up.length ? ' (' + up.length + ')' : ''), () => { let n = 0, l; while ((l = upgrades(myHeroes())).length && n < 40) { wear(l[0].r, l[0].e); n++; } say(n + ' items equipped.'); }, up.length ? '' : 'None')));
  b.appendChild(f);
}
function inventory(W, H) {
  const heroes = myHeroes(), w = 1170, h = V.scene === 'give' ? 522 : 550, b = win('Inventory', w, h, (W - w) / 2, (H - h) / 2), hero = heroes[Math.min(V.view, heroes.length - 1)], list = G.mine.bag;
  if (V.sel && !list.includes(V.sel) && !heroes.some((x) => Object.values(x.eq).includes(V.sel))) V.sel = null;
  const n = box('inv'), left = box('lf'), tabs = box('faces'); if (heroes.length < 3) tabs.classList.add('few');
  for (const x of heroes) { const t = box('ft1' + (x === hero ? ' on' : ''), face(x, 32), el('span', null, x.name)); t.tabIndex = 0; t.setAttribute('role', 'button'); t.onclick = () => { V.view = x.i; draw(); }; tabs.appendChild(t); }
  left.append(tabs, doll(hero));
  const mid = box('md'); V.sel ? details(mid, V.sel, heroes) : sums(mid, hero);
  const rt = box('rt'), kt = box('tabs'); for (const [k, l] of KINDS) { const t = el('div', 'tab' + (V.kind === k ? ' on' : ''), l + `<span class="n">${list.filter((e) => k === 'all' || kindOf(e) === k).length}</span>`); t.tabIndex = 0; t.onclick = () => { V.kind = k; draw(); }; kt.appendChild(t); }
  let l = list.filter((e) => (V.kind === 'all' || kindOf(e) === V.kind) && (!V.q || (nameOf(e) + ' ' + typeOf(e)).toLowerCase().includes(V.q))); if (V.ups) l = l.filter((e) => bestFor(e, heroes)); if (V.sorted) l = l.slice().sort((a, c) => valueOf(c) - valueOf(a));
  const gb = box('bagbox hk-scroll', grid(l, 8, 56, { heroes, pick: true })); gb.dataset.keep = 'bag'; rt.append(kt, gb);
  const s = el('label', 'swell', '<i></i><input class="search" id="find" placeholder="Search" autocomplete="off">'), inp = $('input', s); inp.value = V.q; inp.oninput = () => { V.q = inp.value.toLowerCase(); draw(); const x = $('#find'); x.focus(); x.setSelectionRange(99, 99); };
  const junk = list.filter((e) => kindOf(e) === 'junk' && !e.lock), jv = junk.reduce((a, e) => a + valueOf(e), 0);
  const ft = box('ft', el('span', 'coin', `<img alt="" src="${PACK['a/gen-hud/picks/coin-12.png']}"> ${gp(G.mine.gold)}`), el('span', 'cnt', `Bag ${used(G.mine)} / ${G.mine.cap}`), el('span', 'said', V.said), s, btn('Upgrades', () => { V.ups = !V.ups; draw(); }, '', { sel: V.ups }), btn('Sort by Value', () => { V.sorted = !V.sorted; draw(); }, '', { sel: V.sorted }), btn('Sell Junk', () => ask('Sell Junk?', [['Stacks', junk.length], ['Shop Value', gp(jv)]], 'Sell', () => { G.mine.bag = list.filter((e) => !junk.includes(e)); G.mine.gold += jv; say('Sold for ' + gp(jv) + '.'); }), junk.length ? '' : 'None'));
  n.append(left, mid, rt, ft); b.appendChild(n);
}
function sums(m, h) {
  const sum = (k) => Object.values(h.eq).reduce((a, e) => a + (I[e.id][k] || 0), 0), f = facts(h);
  m.append(el('div', 'ttl', `<b>${h.name}</b><span>Level ${h.level} ${HR.roleName(f.role) || ''}</span>`), HK.sec('Combat'), ...['defB', 'atkB', 'strB', 'rangeAtkB', 'magicAtkB'].map((k) => HK.row(HR.statName(k), signed(sum(k)))), HK.sec('Hero'), HK.row('Item Level', HR.wornItemLevel(f.eq, f.pieces, {}) || 1));
}
function details(m, e, heroes) {
  const it = I[e.id], on = heroes.find((h) => Object.values(h.eq).includes(e)), friend = V.scene === 'give' && e.piece && !on, body = box('mid hk-scroll');
  m.append(el('div', 'top', `<span class="pic"><img alt="" src="${pic(e)}"></span><div><h3 class="${e.piece ? e.piece.rarity : ''}">${nameOf(e)}</h3><div class="ty">${sub(e)}</div></div>`), body);
  if (e.piece) body.appendChild(el('div', null, traitsHtml(e)));
  if (isGear(e)) body.append(HK.row('Item Level', e.piece ? e.piece.il : it.iL)); if (it.reqLv > 1) body.append(HK.row('Required Level', it.reqLv));
  if (it.heals) body.append(HK.row(T('details.restores_health'), it.heals));
  if (e.q > 1) body.append(HK.row('Quantity', num(e.q))); if (friend && e.piece.rarity === 'rare') body.append(HK.row('Time Left to Give', '41h'));
  if (isGear(e)) {
    body.append(HK.sec('Equipment Comparison'));
    for (const r of verdicts(e, heroes)) { const row = box('cmp', face(r.h, 32), el('div', 'who', `<div class="l"><b>${r.h.name}</b>${verdHtml(r)}</div><div class="ch">${r.need ? 'Required Level ' + r.need.level : r.verdict === 'worn' ? '' : deltaHtml(r)}</div>`)); if (!/^(worn|cannot)$/.test(r.verdict) && !on) row.appendChild(equipBtn(r, e)); body.appendChild(row); }
  }
  const acts = box('acts');
  if (friend && e.piece.rarity === 'rare') { acts.append(btn('Give to Maela', () => ask('Give ' + nameOf(e) + ' to Maela?', [['Gifts Left Today', G.given ? '2' : '3'], ['Can Be Given Again', 'No']], 'Give', () => { G.mine.bag.splice(G.mine.bag.indexOf(e), 1); G.friend.bag.unshift(e); G.given = e; V.fresh = new Set([e.uid]); V.sel = null; say(nameOf(e) + ' given to Maela.'); }))); }
  if (it.type === 'key') acts.append(btn('Open Hearth Chest', () => say('Any hero can use this key.')));
  if (/^cache/.test(e.id)) acts.append(btn('Open Cache', () => say('Opens the same as today.')));
  if (on) acts.append(btn('Unequip', () => { const k = Object.keys(on.eq).find((x) => on.eq[x] === e); delete on.eq[k]; stow(e, G.mine.bag); say(nameOf(e) + ' unequipped.'); }));
  if (!on) acts.append(btn(e.lock ? 'Unlock' : 'Lock', () => { e.lock = !e.lock; draw(); }), btn('Deposit', () => { G.mine.bag.splice(G.mine.bag.indexOf(e), 1); G.mine.storage++; V.sel = null; say(nameOf(e) + ' deposited.'); }), btn('Sell for ' + gp(valueOf(e)), () => ask('Sell ' + nameOf(e) + '?', [['Shop Value', gp(valueOf(e))]], 'Sell', () => { G.mine.bag.splice(G.mine.bag.indexOf(e), 1); G.mine.gold += valueOf(e); V.sel = null; say('Sold for ' + gp(valueOf(e)) + '.'); }), e.lock ? 'Locked' : valueOf(e) ? '' : 'No Shop Price'));
  m.appendChild(acts);
}
/* ── the hunting diagram: each player's heroes stand over that player's bag ── */
function hunting(W, H) {
  const two = V.scene === 'two', sides = two ? [[G.mine, G.heroes.slice(0, 2), 'You'], [G.friend, G.heroes.slice(2), 'Friend']] : [[G.mine, G.heroes, '']], w = 1156, h = 590, b = win(two ? 'Two Players, Two Bags' : 'One Player, One Bag', w, h, (W - w) / 2, (H - h) / 2), n = box('hunt'), cols = box('sides');
  for (const [bag, heroes, who] of sides) {
    const s = box('sd'), hs = box('hs');
    for (const x of heroes) { const c = x.carry, card = box('hc', figure(x, 2), el('div', 'hi', `<b>${x.name}</b>` + (c ? `<div class="stat"><span>Food</span><b>${c.food}</b></div><div class="stat"><span>Shop Food</span><b>${c.shop ? FOOD_GP + ' gp Each' : 'None Needed'}</b></div>` : `<div class="stat"><span class="${G.out.has(x.i) ? 'low' : ''}">${G.out.has(x.i) ? 'Went Home: Bag Full' : 'In Town'}</span></div>`))); card.dataset.h = x.i; hs.appendChild(card); }
    const over = used(bag) >= bag.cap, head = el('div', 'bh', `<b>${two ? bag.name : 'Bag'}</b><span class="${over ? 'low' : ''}">${used(bag)} / ${bag.cap}</span><u></u><span>Storage <em class="${bag.storage >= bag.storageCap ? 'low' : ''}">${bag.storage} / ${bag.storageCap}</em></span><span>Gold <em>${gp(bag.gold)}</em></span>`);
    const nc = two ? 10 : 21, gb = box('bagbox hk-scroll', grid(bag.bag, nc, nc * (two ? 4 : 3), { heroes })); gb.dataset.keep = 'h' + who; s.append(hs, el('div', 'join'), head, gb); s.dataset.side = who; cols.appendChild(s);
  }
  const log = box('log'); for (const x of G.log.slice(-3).reverse()) { const r = el('div', 'lg', `<img alt="" src="${pic(x.e)}"><b class="${x.e.piece ? x.e.piece.rarity : ''}">${nameOf(x.e)}${x.e.q0 > 1 ? ' \u00d7' + x.e.q0 : ''}</b><span>Found by ${x.h.name}</span><em class="${/^Bag/.test(x.at) ? '' : 'low'}">${x.to}</em>`); log.appendChild(r); } if (!G.log.length) log.appendChild(el('div', 'lg none', G.hunting ? 'No Loot Yet' : 'Not Hunting'));
  const end = G.kill >= PARTY.kills.length;
  const ft = box('ft', btn(V.full ? 'Bag Nearly Full: On' : 'Bag Nearly Full: Off', () => { const was = V.full; restart(); V.full = !was; if (V.full) { G.mine.pad = G.mine.cap - used(G.mine) - 1; G.mine.storage = G.mine.storageCap - 1; } draw(); }, '', { sel: V.full }), el('span', 'said', V.said),
    G.hunting ? btn('End Hunt', () => { sides.forEach(([bg, hs]) => home(bg, hs)); G.hunting = false; G.out.clear(); say('Unused food is back in the bag it came from.'); }) : btn('Start Hunt', () => { sides.forEach(([bg, hs]) => pack(bg, hs)); G.hunting = true; G.out.clear(); say(two ? 'Each player packed food for their own heroes.' : 'Each hero packed what they eat.'); }), btn('Next Kill', nextKill, !G.hunting ? 'Start Hunt First' : end ? 'No More Kills' : ''));
  n.append(cols, log, ft); b.appendChild(n);
}
function nextKill() {
  while (G.kill < PARTY.kills.length && G.out.has(PARTY.kills[G.kill][0])) G.kill++;
  if (G.kill >= PARTY.kills.length) return draw();
  const [i, x] = PARTY.kills[G.kill++], h = G.heroes[i], two = V.scene === 'two', bag = two && i > 1 ? G.friend : G.mine, r = land(x, bag), src = $(`[data-h="${i}"] .fig`).getBoundingClientRect();
  r.e.q0 = typeof x === 'string' ? +x.split('*')[1] || 1 : 1; const where = r.at === 'Bag' ? (two ? bag.name : 'Bag') : r.at === 'Storage' && two ? (bag === G.mine ? 'Your Storage' : "Rowan's Storage") : r.at;
  G.log.push({ e: { ...r.e }, h, at: r.at === 'Bag' ? 'Bag' : r.at, to: where }); V.fresh = new Set(r.on ? [r.on.uid] : []); V.said = ''; if (r.at === 'Left Behind') { home(bag, [h]); G.out.add(i); } draw();
  const to = r.on && $(`[data-e="${r.on.uid}"]`); if (!to || matchMedia('(prefers-reduced-motion:reduce)').matches) return; to.scrollIntoView({ block: 'nearest' });
  const d = to.getBoundingClientRect(), g = el('img', 'fly'); g.src = pic(r.e); document.body.appendChild(g);
  g.animate([{ transform: `translate(${src.left + src.width / 2 - 16}px,${src.top + src.height / 2}px)` }, { transform: `translate(${d.left + d.width / 2 - 16}px,${d.top + d.height / 2 - 16}px)` }], { duration: 420, easing: 'ease-in' }).onfinish = () => g.remove();
}
/* ── giving a Rare: your screen, and what the friend sees ── */
function giving(W, H) {
  inventory(W, H - 72); const y = (H - 72 - 522) / 2 + 522 + 8, b = box('note', face(G.heroes[2], 32), el('div', 'who', G.given ? `<b>Rowan Sees</b><span>${nameOf(G.given)} for Maela. It is in Rowan's bag.</span>` : '<b>Rowan Sees</b><span>Nothing yet. Your bag stays private.</span>'));
  if (G.given) b.appendChild(cell(G.given, {})); b.style.top = y + 'px'; b.style.left = (W - 620) / 2 + 'px'; stage.appendChild(b);
}
/* ── what changes ── */
const ROWS = [
  ['Moving gear between heroes', 'Drag it on the All Heroes screen, or Give and then Equip', 'One press on Equip, for any of your heroes'],
  ['Bag', 'Four bags, 100 spaces each plus what was bought', 'One bag, with all of those spaces added together: 400 to 880 today'],
  ['Same item on several heroes', 'Takes a space in each bag', 'Takes one space. The fullest account today goes from 407 spaces used to 168'],
  ['Buying bag spaces', 'A price for each hero', 'Kept as a use for gold. One price list for the account'],
  ['Rares and Signatures', 'Already shared, with Equip on any hero', 'The same, and marked with the face of the hero it suits'],
  ['Caches and Tower keys', 'Each hero has their own pile', 'One pile. Any of your heroes can use it'],
  ['Key Ring', '25,000 gp for each hero', 'Kept, and works for all your heroes'],
  ['Hunt supplies', 'The hero\u2019s bag, then Storage shared by need, then the Shop', 'The bag shared by need, then Storage, then the Shop'],
  ['Full bag', 'Loot goes to Storage. If both are full, that hero goes home', 'No change. Nothing is sold unless a loot rule says so'],
  ['Loot rules and locks', 'Set for each hero', 'Set once. Where heroes disagree today, Keep and Locked win'],
  ['Gold, Storage and Market', 'Already shared by the account', 'No change'],
  ['Playing with a friend', 'Your loot is yours', 'No change. Each player has their own bag'],
  ['Give a Rare to a friend', 'Within 48h, 3 a day, not Signatures', 'No change'],
];
const STEPS = [
  ['1. One press', 'Small', 'Equip gives and equips in one go, in town. Locks and loot rules are set once for the account.'],
  ['2. Loot goes to Storage', 'Medium, needs a security check', 'Your heroes already share Storage. A finished hunt\u2019s loot goes there, and heroes equip from it. Bought bag spaces count there.'],
  ['3. This Inventory', 'Medium', 'The window shown here, on top of that shared space. The four bags never need one big, risky move.'],
];
function facts2(W, H) {
  const w = 1156, h = 622, b = win('What Changes', w, h, (W - w) / 2, (H - h) / 2), f = box('facts hk-scroll');
  f.append(el('div', 'fr hd', '<span></span><span>Today</span><span>One Bag</span>'), ...ROWS.map(([a, t, o]) => el('div', 'fr', `<b>${a}</b><span>${t}</span><span class="nw">${o}</span>`)), HK.sec('Building It'), el('div', 'steps', STEPS.map(([a, z, d]) => `<div><h3>${a}</h3><em>${z}</em><p>${d}</p></div>`).join('')));
  b.appendChild(f);
}
/* ── the page ── */
function ask(title, rows, yes, go2) { V.ask = { title, rows, yes, go: go2 }; draw(); }
function askBox() { if (!V.ask) return; const a = V.ask, o = el('div', 'vP'), b = el('div', null, `<h3>${a.title}</h3>`); o.id = 'ask'; a.rows.forEach(([l, v]) => b.appendChild(HK.row(l, v))); b.appendChild(box('go', btn('Cancel', () => { V.ask = null; draw(); }), btn(a.yes, () => { V.ask = null; a.go(); }))); o.appendChild(b); stage.appendChild(o); }
const say = (t) => { V.said = t; draw(); };
function restart() { reset(); Object.assign(V, { sel: null, view: 0, kind: 'all', q: '', sorted: false, ups: false, ask: null, said: '', full: false, fresh: new Set() }); if (V.scene === 'one' || V.scene === 'two') { G.mine.bag = G.mine.bag.filter((e) => !e.piece); if (V.scene === 'two') G.mine.bag = G.mine.bag.filter((e) => !/arrows|rune$/.test(e.id)); } }
/* Coming Home and Inventory are one story, so what was equipped in the first stays on in the second */
function go(s) { const keep = s === 'bag' && V.scene === 'home'; V.scene = s; if (keep) { V.said = ''; V.sel = null; } else restart(); if (s === 'give') V.sel = G.mine.bag.find((e) => e.piece && e.piece.rarity === 'rare'); draw(); }
function draw() {
  if (!window.READY) return; const keep = {}; stage.querySelectorAll('[data-keep]').forEach((n) => (keep[n.dataset.keep] = n.scrollTop)); tipEl().style.display = 'none'; canvases.length = 0; HK.n = 0;
  const h0 = innerHeight - 34, k = Math.min(innerWidth / 1180, h0 / 626, 1), W = innerWidth / k, H = h0 / k; stage.style.cssText = `width:${W}px;height:${H}px;transform:${k < 1 ? `scale(${k})` : 'none'};background-image:url(${PACK[/one|two/.test(V.scene) ? 'hunt' : 'town']})`; stage.innerHTML = '';
  ({ home: report, bag: inventory, one: hunting, two: hunting, give: giving, facts: facts2 })[V.scene](W, H); askBox();
  stage.querySelectorAll('[data-keep]').forEach((n) => { if (keep[n.dataset.keep]) n.scrollTop = keep[n.dataset.keep]; });
  $('#scenes').innerHTML = ''; for (const [id, l] of SCENES) { const b = el('button', id === V.scene ? 'on' : '', l); b.onclick = () => go(id); $('#scenes').appendChild(b); } $('#hint').textContent = HINT[V.scene]; $('#hint').title = HINT[V.scene];
}
$('#review [data-reset]').onclick = () => go(V.scene === 'bag' ? 'bag' : V.scene);
addEventListener('resize', draw);
addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { if (V.ask) V.ask = null; else V.sel = null; draw(); } if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[role=button],.tab')) { ev.preventDefault(); ev.target.click(); } });
function breathe(now) { for (const c of canvases) { const s = c._s, r = s.rows['idle:s'], f = Math.floor((now / 1000) * r.fps) % r.n; if (c._f === f) continue; c._f = f; const x = c.getContext('2d'); x.clearRect(0, 0, 64, 64); x.drawImage(s.img, f * s.fw, r.row * s.fh, 64, 64, 0, 0, 64, 64); } requestAnimationFrame(breathe); }
(async () => { await HK.boot({ root: 'r/', art: 'a/' }); for (const h of PARTY.heroes) sheets[h.sheet] = await sheet('art/world/heroes/' + h.sheet); window.READY = true; go('home'); requestAnimationFrame(breathe); })();
