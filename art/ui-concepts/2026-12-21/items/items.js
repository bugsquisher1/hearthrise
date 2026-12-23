/* ITEM DETAILS (owner's brief 2026-12-22): one click says what an item is, which hero it suits and why, and what can be done with it.
   Loaded last, over the early-game page. The examples are DATA (gen-data.mjs, the game's own catalogues); nothing here is wired to the game. */

(() => {
const DATA = ITEM_DATA;

/* ══ the party, the bag, and the two scenes ══ */
const clone = o => JSON.parse(JSON.stringify(o));
const SKILL = { aldric: { melee: 66, ranged: 12, magic: 8 }, brannoc: { melee: 60, ranged: 10, magic: 6 }, maela: { melee: 10, ranged: 8, magic: 68 }, tamsin: { melee: 14, ranged: 70, magic: 12 } };
let EQ = clone(DATA.worn), rules = {}, note = '', noteT = 0, ask = null, wide = false;
const LV64 = { lv: 64, late: 1, purse: 184320, chat: [['q', 'Trade', 'Hale', 'Selling Rune Sword, 5,200 gp.', '4:12'], ['p', 'Party', 'Rook', 'Good run. Same time tomorrow?', '4:13'], ['w', 'Global', 'Ysolde', 'LFM Hobb\u2019s Fell, one tank.', '4:15']] };
SCN.town = Object.assign({}, SCN.done, LV64, { clear: 1 });
SCN.hunt = Object.assign({}, SCN.adv);
const inTown = () => !!SC.town;
window.freshItems = () => { fresh(); picked = null; redraw() };   // the page's checks start each press from here
function fresh() {
  const D = clone(DATA); EQ = D.worn; INV.bag = D.bag; INV.bagSize = 100; UNOPENED = D.seals; rules = {}; ask = null; wide = false; note = '';
  const r = INV.bag.find(b => b.traits && b.traits[0][0].startsWith('Long Rite')); if (r) r.friend = 'Rook';   // dropped in a hunt with a friend
  invKind = 'all'; invQ = '';
}
const PIC = p => (window.PACK || {})[p] || p, DIR = document.querySelector('script[src*="items.js"]').getAttribute('src').replace(/items\.js.*/, '');
/* Max Health and Max Mana follow what is worn, in town and in a hunt; how full each bar is stays */
function vitals() { const V = DATA.vitals; for (const h of HEROES) for (const [b, v, w] of [[h.hp, V.hp, 'heavy'], [h.mp, V.mana, 'light']]) { const m = vital(v, h.lv, count(EQ[h.k], w)); if (m !== b[1]) { b[0] = Math.round(m * b[0] / b[1]); b[1] = m } } }
const scene00 = scene; scene = function (k) {
  if (!SCN[k]) k = 'town';
  for (const s of ['helmet', 'cape', 'body', 'belt', 'pants', 'boots', 'necklace', 'earrings', 'gloves', 'ammo', 'weapon', 'shield']) PX.sil[s] = PIC(DIR + 'sil/sil-' + s + '.png');
  PX.sil.ring1 = PX.sil.ring2 = PIC(DIR + 'sil/sil-ring.png');
  for (const r of RORDER) SEAL_OF[r] = SEAL2.icon(r);
  scene00(k); fresh();
  vitals();
  document.querySelectorAll('#bar2 [data-e]').forEach(b => b.classList.toggle('on', b.dataset.e === k));
  picked = INV.bag[0]; inv(true);
};

/* ══ what a piece does for one hero ══ */
Object.assign(LAB, { rangeStrB: 'Ranged Strength', magicStrB: 'Magic Strength', critB: 'Critical Chance', steadyPm: 'Damage Reduction', hp: 'Max Health', mp: 'Max Mana' });
Object.assign(SHORT, { 'Ranged Strength': 'Rng Str', 'Magic Strength': 'Mag Str', 'Critical Chance': 'Crit', 'Damage Reduction': 'Reduction', 'Max Health': 'Health', 'Max Mana': 'Mana' });
const STAT = ['defB', 'atkB', 'strB', 'rangeAtkB', 'rangeStrB', 'magicAtkB', 'magicStrB', 'critB', 'steadyPm'];
/* the numbers each role fights with, first the ones that decide */
const KEYS = { Melee: ['atkB', 'strB', 'defB', 'critB', 'steadyPm', 'hp'], Tank: ['defB', 'hp', 'steadyPm', 'strB', 'atkB', 'critB'], Healer: ['magicAtkB', 'magicStrB', 'defB', 'steadyPm', 'mp', 'hp'], Ranger: ['rangeAtkB', 'rangeStrB', 'defB', 'critB', 'steadyPm', 'hp'] };
const shows = (k, v) => k === 'critB' ? (v > 0 ? '+' : '\u2212') + Math.round(Math.abs(v) * 1000) / 10 + '%' : k === 'steadyPm' ? (v > 0 ? '+' : '\u2212') + Math.abs(v) / 10 + '%' : (v > 0 ? '+' : '\u2212') + fmt(Math.abs(v));
const name = h => typeof h === 'string' ? h[0].toUpperCase() + h.slice(1) : h.n;
const slotsOf = it => it.slot === 'ring' ? ['ring1', 'ring2'] : [it.slot];
/* the slot it goes in: an empty one first, else the weaker of two */
const slotFor = (it, h) => { const e = EQ[h.k], s = slotsOf(it); return s.find(x => e[x] === it) || s.find(x => !e[x]) || s.slice().sort((a, b) => (e[a].iL || 0) - (e[b].iL || 0))[0]; };
wornOf = (it, h) => EQ[h.k][slotFor(it, h)] || null;
const ROLE = { sword: 'Melee', axe: 'Melee', hammer: 'Melee', ranged: 'Ranger', magic: 'Healer', mace: 'Melee' };
const isShield = o => !!o && o.offhand === 'shield';
const roleOf = e => { const r = e.weapon ? ROLE[e.weapon.weaponType] : null; return r === 'Melee' && isShield(e.shield) ? 'Tank' : r; };
function after(it, h) { const e = Object.assign({}, EQ[h.k]); let off = null; e[slotFor(it, h)] = it; if (it.slot === 'weapon' && it.twoHanded && e.shield) { off = e.shield; e.shield = null } if (it.slot === 'shield' && e.weapon && e.weapon.twoHanded) { off = e.weapon; e.weapon = null } return { e, off } }
const count = (e, w) => DATA.vitals.slots.filter(s => e[s] && DATA.vitals.weight[e[s].armourClass] === w).length;
const vital = (v, lv, n) => Math.floor((v[0] + v[1] * (lv - 1)) * (1000 + Math.floor(v[2] * n / DATA.vitals.slots.length)) / 1000);
/** Every number that changes when `it` goes on `h`: [key, change, matters to this role]. */
function changes(it, h) {
  const now = EQ[h.k], { e } = after(it, h), sum = (o, k) => Object.values(o).reduce((a, b) => a + (b && b[k] || 0), 0), K = KEYS[h.role] || KEYS.Melee, V = DATA.vitals, out = [];
  for (const k of STAT) { const d = Math.round((sum(e, k) - sum(now, k)) * 1000) / 1000; if (d) out.push([k, d]) }
  const hp = vital(V.hp, h.lv, count(e, 'heavy')) - vital(V.hp, h.lv, count(now, 'heavy')), mp = vital(V.mana, h.lv, count(e, 'light')) - vital(V.mana, h.lv, count(now, 'light'));
  if (hp) out.push(['hp', hp]); if (mp) out.push(['mp', mp]);
  return out.map(([k, d]) => [k, d, K.includes(k)]).sort((a, b) => (b[2] - a[2]) || (a[2] ? K.indexOf(a[0]) - K.indexOf(b[0]) : 0));
}
/* a Trait counts for a hero who can use it: healing for a Healer, damage for the ones who deal it, less damage taken for anyone */
const helps = (t, h) => /healing/.test(t[1]) ? h.role === 'Healer' : /spell damage/.test(t[1]) ? h.role === 'Mage' : /damage taken|shield/.test(t[1]) ? true : h.role !== 'Healer';
const need = (it, h) => { if (it.reqSkill && it.reqSkill !== 'level') { const s = SKILL[h.k][it.reqSkill]; return s < it.reqLv ? [name(it.reqSkill), it.reqLv, s] : null } return it.reqLv > h.lv ? ['Level', it.reqLv, h.lv] : null };
const FEEDS = { mithril_arrows: 'Ranger' }, ammoFor = (it, h) => it.reqSkill === 'ranged' ? h.role === 'Ranger' : it.reqSkill === 'magic' ? h.role === 'Healer' : h.role === 'Melee' || h.role === 'Tank';
/** One row a hero: { h, v: verdict, dl: changes, gain, lost: Traits, worn, need, why }. */
fits = function (it) {
  const own = HEROES.filter(h => !h.owner && !h.hid && EQ[h.k]), seen = new Set(), rows = [];
  for (const h of own) {
    if (seen.has(h.k)) continue; seen.add(h.k);
    const worn = wornOf(it, h), r = { h, worn, dl: [], gain: [], lost: [], d: 0 }; rows.push(r);
    r.need = need(it, h); if (r.need) { r.v = 'no'; r.why = `${r.need[0]} ${r.need[2]} / ${r.need[1]}`; continue }
    if (worn === it) { r.v = 'worn'; continue }
    if (it.slot === 'ammo') { if (!ammoFor(it, h)) { r.v = 'no'; r.why = 'No Matching Weapon' } else if (worn && worn.id === it.id) { r.v = 'worn'; r.why = fmt(worn.q) + ' Equipped' } else r.v = 'up'; continue }
    const { e, off } = after(it, h), role = roleOf(e); r.off = off;
    r.dl = changes(it, h);
    const mine = it.traits || [], theirs = worn && worn.traits || []; r.gain = mine.filter(t => !theirs.some(o => o[0] === t[0])); r.lost = theirs.filter(t => !mine.some(o => o[0] === t[0]));
    if (role !== h.role) { r.v = 'newrole'; r.why = role ? 'Role Changes to ' + role : 'Removes ' + off.n; r.role = role; continue }
    const g = r.gain.filter(t => helps(t, h)).length, l = r.lost.filter(t => helps(t, h)).length, key = r.dl.filter(a => a[2]);
    const pos = key.some(a => a[1] > 0) || g > 0, neg = key.some(a => a[1] < 0) || l > 0;
    r.d = key.reduce((a, b) => a + (b[0] === 'hp' || b[0] === 'mp' ? b[1] / 40 : b[0] === 'critB' ? b[1] * 200 : b[0] === 'steadyPm' ? b[1] / 10 : b[1]), 0) + r.gain.reduce((a, t) => a + (t[2] === SEAT[h.role] ? 24 : helps(t, h) ? 4 : 0), 0);
    r.v = pos && neg ? 'side' : pos ? 'up' : neg ? 'down' : 'same';
  }
  let best = null; for (const r of rows) if (r.v === 'up' && (!best || r.d > best.d)) best = r;
  if (best && it.slot !== 'ammo') best.v = 'best';
  return rows;
};
const SEAT = { Melee: 'melee_dps', Tank: 'tank', Healer: 'healer', Ranger: 'ranger' };
Object.assign(VD, { worn: ['Equipped', 'no'], same: ['Same\u00a0Stats', 'no'] });

/* ══ words ══ */
const SLOTW = { helmet: 'Helmet', body: 'Body Armor', pants: 'Leg Armor', boots: 'Boots', gloves: 'Gloves', belt: 'Belt', cape: 'Cape', ring: 'Ring', necklace: 'Necklace', earrings: 'Earrings' };
const WEIGHTW = { plate: 'Heavy', leather: 'Medium', cloth: 'Light' }, WEAPONW = { sword: 'Sword', axe: 'Axes', hammer: 'Hammer', ranged: 'Bow', magic: 'Staff' };
const KINDW = { food: 'Food', drink: 'Drink', material: 'Material', junk: 'Material', rare: 'Valuable', other: 'Material' };
const typeOf = it => it.id === 'shark' ? 'Raw Food' : it.id === 'big_bones' ? 'Great Hearth Fuel' : it.id === 'den_knot' ? 'Rare Hearth Fuel' : it.id.startsWith('cache_') ? 'Cache' : it.id === 'sweeps_coat_bundle' ? 'Outfit' : it.id.startsWith('imbue_') ? 'Imbuement'
  : it.slot === 'ammo' ? ({ melee: 'Whetstone', ranged: 'Arrows', magic: 'Rune' })[it.reqSkill] : it.slot === 'weapon' ? (it.twoHanded ? 'Two-Handed ' : 'One-Handed ') + WEAPONW[it.weaponType] : it.slot === 'shield' ? (isShield(it) ? 'Shield' : 'Spellbook')
    : it.slot ? (WEIGHTW[it.armourClass] ? WEIGHTW[it.armourClass] + ' ' : '') + SLOTW[it.slot] : KINDW[it.what] || 'Material';
const RCOL = it => it.rarity ? RVAR[it.rarity] : 'var(--ink)';
const statRows = it => STAT.filter(k => it[k]).map(k => [LAB[k], shows(k, it[k]), k]);
const effects = it => { const r = []; if (it.heals) r.push(['Restores Health', fmt(it.heals)]); if (it.mana) r.push(['Restores Mana', fmt(it.mana)]); if (it.buff) r.push([({ damage: 'Damage Bonus', drop_rate: 'Drop Rate' })[it.buff.type], `+${it.buff.magnitude}%`], ['Bonus Duration', Math.round(it.buff.durationMs / 60000) + 'm']); if (it.imbue) r.push([it.n, it.imbue.pct], ['Slot', name(it.imbue.slot)], ['Duration', it.imbue.hours + 'h of Hunting']); if (it.open) r.push(['Rewards Shown', 3], ['Rewards Kept', 1], ['Opening Cost', fmt(it.open) + ' gp']); return r };
const total = it => it.v * (it.q || 1);
const stack = it => it.q > 1;

/* the pointer's tip over a square: name, what it is, its numbers and its price */
invTip = function (it) {
  const col = RCOL(it), rows = statRows(it).map(r => HK.tr(r[0], r[1])).concat(effects(it).map(r => HK.tr(r[0], r[1])));
  return HK.tipHtml({ icon: IC(it.icon), name: it.n, color: col, gem: it.rarity ? col : '#7d776c', sub: (it.rarity ? `<b style="color:${col}">${RNAME[it.rarity]}</b>&nbsp;` : '') + typeOf(it) },
    (rows.length ? rows.join('') + HK.rule : '') + (it.traits ? it.traits.map(t => HK.trait(t[0], t[1], RKIT[it.rarity])).join('') + HK.rule : '')
    + (it.iL ? HK.tr('Item Level', it.iL, 'sub') : '') + (stack(it) ? HK.tr('Quantity', fmt(it.q), 'sub') : '') + HK.tr(stack(it) ? 'Stack Value' : 'Shop Value', `<span class="gold">${fmt(total(it))} gp</span>`, 'sub'));
};

/* ══ the window ══ */
window.PANEW = () => { const st = $('stage'), w = st.clientWidth, nar = st.classList.contains('nar'); if (!nar) return 484; return Math.min(480, w - 28 - 4 - (inTown() ? 0 : 162) - invW()) };
const narrowHunt = () => !inTown() && $('stage').classList.contains('nar');
const invW = () => { const nar = $('stage').classList.contains('nar'), s = nar ? 40 : 44, pad = HK.A.FC * S + 6; return pad * 2 + 5 * s + 4 * 4 + (narrowHunt() && picked ? 0 : 150) + 20 + 8 * s + 7 * 4 };
const say = t => { note = t; clearTimeout(noteT); noteT = setTimeout(() => { note = ''; const n = document.querySelector('#inv .said'); if (n) n.textContent = '' }, 5000) };
const redraw = () => { vitals(); inv(true) };
const nextOf = it => { const l = shownNow(), i = l.indexOf(it), r = l.filter(x => x !== it); return r[Math.min(i, r.length - 1)] || null };
const shownNow = () => sortItems(INV.bag.filter(b => (invKind === 'all' || b.kind === invKind) && (!invQ || b.n.toLowerCase().includes(invQ))));
const drop = (it, n) => { if (n && it.q > n) { it.q -= n; return it } const nx = nextOf(it); INV.bag = INV.bag.filter(x => x !== it); return nx };
const intoBag = it => { const s = it.q && INV.bag.find(b => b.id === it.id); if (s) s.q += it.q; else INV.bag.unshift(it) };
function equip(it, h) {
  const s = slotFor(it, h), e = EQ[h.k], old = e[s], nx = nextOf(it);
  if (it.slot === 'ammo' && old && old.id === it.id) { old.q += it.q; INV.bag = INV.bag.filter(x => x !== it); picked = nx }
  else { const { off } = after(it, h); INV.bag = INV.bag.filter(x => x !== it); if (old) intoBag(old); if (off) { intoBag(off); e[off.slot] = null } e[s] = it; picked = h.k === HEROES[view].k ? it : nx }
  say(`${it.n} equipped on ${h.n}`); ask = null; redraw();
}
function unequip(it, h) { const e = EQ[h.k], s = Object.keys(e).find(k => e[k] === it); e[s] = null; intoBag(it); picked = it; say(`${it.n} unequipped`); redraw() }

/* in a hunt a hero's Rares and gear may change, by the game's rules: no new role, no new weapon type, no lower maximum health or mana, no ammo */
function huntBlock(r, it) {
  if (inTown() || r.v === 'no') return ''; if (it.slot === 'ammo') return 'Ammunition'; if (r.v === 'worn') return '';
  const w = EQ[r.h.k].weapon;
  return r.v === 'newrole' ? 'Role Change' : it.slot === 'weapon' && w && w.weaponType !== it.weaponType ? 'Weapon Type Change' : r.dl.some(a => a[0] === 'hp' && a[1] < 0) ? 'Lower Max Health' : r.dl.some(a => a[0] === 'mp' && a[1] < 0) ? 'Lower Max Mana' : '';
}
const glyph = { lock: on => px(10, 12, r => { const a = on ? '#ffd994' : '#a39c8e', b = on ? '#b57a2c' : '#5f594f'; r(3, 0, 4, 1, a); r(2, 1, 1, on ? 5 : 3, a); r(7, 1, 1, 5, a); r(1, 5, 8, 6, a); r(1, 10, 8, 1, b); r(8, 5, 1, 6, b); r(4, 7, 2, 2, '#17181b') }), link: () => px(12, 12, r => { const a = '#a39c8e'; r(1, 1, 10, 1, a); r(1, 7, 10, 1, a); r(0, 2, 1, 5, a); r(11, 2, 1, 5, a); r(2, 8, 3, 1, a); r(2, 9, 2, 1, a); r(2, 10, 1, 1, a); r(3, 4, 1, 1, a); r(5, 4, 2, 1, a); r(8, 4, 1, 1, a) }) };
const small = (img, title, fn) => { const b = el('span', 'sm'); b.innerHTML = `<img src="${img}" alt="">`; b.title = title; b.setAttribute('role', 'button'); b.setAttribute('aria-label', title); b.onclick = fn; return b };

itemPane = function () {
  const nar = $('stage').classList.contains('nar'), it = picked, seal = typeof it === 'string', PW = paneW(), slim = PW < 420;
  const w = HK.window({ title: seal ? 'Seals' : 'Item Details', w: PW, h: 400, controls: ['close'] }); w.win.classList.add('shadow'); w.ctl.close.onclick = () => { picked = null; ask = null; redraw() };
  const b = w.body; b.classList.add('hk-scroll', 'idp'); if (slim) b.classList.add('slim');
  if (seal) sealBody(b, it.slice(5)); else itemBody(b, it, slim);
  const pane = el('div', 'pane'); pane.appendChild(w.win); pane.dataset.pt = nar ? 36 : 46; pane.dataset.pb = nar ? 40 : 52; return pane;
};
function head(b, pic, px1, col, nm, sub, rare, tools) {
  const h = el('div', 'ihead'), big = el('div', 'big' + (px1 ? ' px' : '') + (rare ? ' rar' : '')); big.style.setProperty('--rc', col); const im = el('img'); im.src = pic; im.alt = ''; big.appendChild(im);
  const t = el('div', 'tx', `<div class="nm" style="color:${col}">${nm}</div><div class="ty">${sub}</div>`); h.append(big, t); if (tools) { const k = el('div', 'tools'); k.append(...tools); h.appendChild(k) } b.appendChild(h); return t;
}
function itemBody(b, it, slim) {
  const col = RCOL(it), me = HEROES[view], rows = it.slot ? fits(it) : [], mine = rows.find(r => r.h.k === me.k), best = rows.find(r => r.v === 'best'), inBag = INV.bag.includes(it), rare = !!it.rarity;
  const lock = small(glyph.lock(it.locked), it.locked ? 'Unlock Item' : 'Lock Item', () => { it.locked = !it.locked; ask = null; redraw() }); if (it.locked) lock.classList.add('on');
  const link = small(glyph.link(), 'Link in Chat', () => { say(`${it.n} linked in chat`); redraw() });
  const tx = head(b, IC(it.icon), it.icon.startsWith('pixel/'), col, it.n, (rare ? `<b style="color:${col}">${RNAME[it.rarity]}</b> ` : '') + typeOf(it), rare, rare ? [link] : [lock, link]);
  const f = el('div', 'facts'); const q = (l, v, c) => f.appendChild(HK.row(l, c ? `<span class="${c}">${v}</span>` : v));
  if (it.iL) q('Item Level', it.iL);
  if (it.slot) q(it.reqSkill && it.reqSkill !== 'level' ? 'Required ' + name(it.reqSkill) : 'Required Level', it.reqLv || 1, need(it, me) ? 'miss' : 'met');
  if (stack(it)) q('Quantity', fmt(it.q));
  q('Shop Value', fmt(it.v) + ' gp', 'gold'); if (stack(it)) q('Stack Value', fmt(total(it)) + ' gp', 'gold'); tx.appendChild(f);

  const nar = $('stage').classList.contains('nar'), can = it.slot !== 'ammo' && rows.some(r => r.v !== 'no');
  const full = wide && can && it.slot && it.slot !== 'ammo';   // the full comparison takes the place of the attributes and Traits it repeats
  if (full) ; else if (it.slot && it.slot !== 'ammo') {
    const sc = b.appendChild(HK.sec('Attributes')), worn = mine && mine.worn;
    sc.appendChild(el('span', 'vs', worn === it ? `Equipped on ${me.n}` : worn ? `Compared to <b>${worn.rarity ? RNAME[worn.rarity] + ' ' : ''}${worn.n}</b>` : 'Compared to <b>Empty Slot</b>'));
    const g = el('div', 'attrs'), all = STAT.filter(k => it[k] || (worn && worn !== it && worn[k]));
    all.forEach(k => { const d = worn === it ? null : Math.round(((it[k] || 0) - (worn && worn[k] || 0)) * 1000) / 1000; g.appendChild(HK.row(LAB[k], (it[k] ? shows(k, it[k]) : '0') + (d === null ? '' : `<span class="dx ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d ? '(' + shows(k, d) + ')' : '(0)'}</span>`))) }); if (it.imbued) g.appendChild(HK.row('Imbuement', it.imbued)); b.appendChild(g);
  } else if (it.slot === 'ammo') { const g = el('div', 'attrs'); statRows(it).forEach(r => g.appendChild(HK.row(r[0], r[1]))); if (g.firstChild) b.append(HK.sec('Attributes'), g) }
  else { const e = effects(it); if (e.length) { const g = el('div', 'attrs'); e.forEach(r => g.appendChild(HK.row(r[0], r[1]))); b.append(HK.sec(it.open ? 'Contents' : 'Effect'), g) } }
  if (it.traits && !full) { const ts = b.appendChild(HK.sec(it.rarity === 'signature' ? 'Signature Effect' : it.traits.length > 1 ? 'Traits' : 'Trait')); if (it.rarity === 'signature') ts.appendChild(el('span', 'vs', 'One Active per Hero')); const t = el('div', 'trs'); t.innerHTML = it.traits.map(x => HK.trait(x[0], x[1], RKIT[it.rarity])).join(''); b.appendChild(t) }
  if (!it.slot && it.d) b.appendChild(el('p', 'lore', it.d + '.'));
  /* on a small screen a question takes the comparison's place, so nothing scrolls */
  if (it.slot && !(ask && nar)) { const s = HK.sec('Equipment Comparison'); if (can) { const m = el('span', 'more', wide ? 'Show Summary' : 'Compare All Stats'); m.onclick = () => { wide = !wide; redraw() }; s.appendChild(m) } b.appendChild(s); b.appendChild(full ? table(it, rows, me) : list(rows, me, slim)) }
  const A = el('div', 'acts'); b.appendChild(A);
  if (ask) { question(A, it, rows, me); return }
  actions(A, it, rows, me, mine, best, inBag, slim, full && nar);
}
/* one row a hero: what changes most, and the verdict */
function list(rows, me, slim) {
  const f = el('div', 'fit'); rows.forEach(r => {
    let t = r.need ? `Requires ${r.need[0]} ${r.need[1]}` : r.why || '';
    if (!t && r.v === 'worn') t = 'Equipped Now';
    if (!t) { const n = slim ? 2 : 3, g = r.gain.filter(x => helps(x, r.h)).length, l = r.lost.filter(x => helps(x, r.h)).length, sig = r.gain.some(x => !x[0]), tr = (g ? [`<b class="pos">+${sig ? 'Signature' : g + ' Trait' + (g > 1 ? 's' : '')}</b>`] : []).concat(l ? [`<b class="neg">\u2212${l} Trait${l > 1 ? 's' : ''}</b>`] : []);
      t = r.dl.filter(a => a[2]).slice(0, Math.max(1, n - tr.length)).map(a => `<b class="${a[1] > 0 ? 'pos' : 'neg'}">${SHORT[LAB[a[0]]] || LAB[a[0]]} ${shows(a[0], a[1])}</b>`).concat(tr).join(' ') || (r.v === 'same' ? 'No Change' : '') }
    f.appendChild(el('div', 'fr' + (r.h.k === me.k ? ' me' : ''), `<span class="hn">${r.h.n}</span><span class="wn">${t}</span>${chip(r.v)}`));
  }); return f }
/* every number that changes, a column a hero */
function table(it, rows, me) {
  const ks = STAT.concat(['hp', 'mp']).filter(k => rows.some(r => r.dl.some(a => a[0] === k))), t = el('table', 'cmpt'), td = (r, k) => { const a = r.dl.find(x => x[0] === k); return a ? `<td class="${a[1] > 0 ? 'pos' : 'neg'}${a[2] ? '' : ' dim'}">${shows(k, a[1])}</td>` : '<td class="dim">0</td>' };
  const ts = []; rows.forEach(r => r.gain.concat(r.lost).forEach(x => { if (!ts.some(y => y[0] === x[0])) ts.push(x) }));
  t.innerHTML = '<tr><th></th>' + rows.map(r => `<th class="${r.h.k === me.k ? 'me' : ''}">${r.h.n}</th>`).join('') + '</tr><tr class="rp"><td>Replaces</td>' + rows.map(r => `<td>${r.v === 'no' ? '\u2013' : r.v === 'worn' ? 'Equipped' : [r.worn, r.off].filter(Boolean).map(x => x.n).join(', ') || 'Empty Slot'}</td>`).join('') + '</tr>'
    + ks.map(k => `<tr><td>${LAB[k]}</td>` + rows.map(r => r.v === 'no' || r.v === 'worn' ? '<td class="dim">\u2013</td>' : td(r, k)).join('') + '</tr>').join('')
    + ts.map(x => `<tr><td>${x[0] || 'Signature'}</td>` + rows.map(r => { const g = r.gain.includes(x) || r.gain.some(y => y[0] === x[0]), l = r.lost.some(y => y[0] === x[0]); return g ? '<td class="pos">New</td>' : l ? '<td class="neg">Lost</td>' : '<td class="dim">\u2013</td>' }).join('') + '</tr>').join('')
    + '<tr class="vd2"><td>Result</td>' + rows.map(r => `<td class="v-${VD[r.v][1]}">${r.v === 'no' ? r.why : VD[r.v][0].replace(/[ \u00a0]/g, '<br>')}</td>`).join('') + '</tr>';
  return t }

/* ══ what can be done with it ══ */
const RULES = it => [['keep', 'Keep'], ['deposit', 'Deposit'], ['sell', 'Sell'], ['ignore', 'Don\u2019t Pick Up']].concat(it.id.startsWith('cache_') ? [['open_gear', 'Open, Keep Gear'], ['open_parts', 'Open, Keep Parts'], ['open_coin', 'Open, Keep Gold']] : []);
const ruleW = it => (RULES(it).find(r => r[0] === (rules[it.id] || 'keep')) || [])[1];
function actions(A, it, rows, me, mine, best, inBag, slim, brief) {
  const town = inTown(), put = (l, o) => { const x = HK.btn(l, o); return x }, why = [], P = el('div', 'prim');
  const eq = (r, lit) => { const no = huntBlock(r, it); if (no) why.push(['Equip: ' + no, 'Available in Town']); P.appendChild(put('Equip on ' + r.h.n, { sel: lit && !no, off: !!no, on: no ? null : () => equip(it, r.h) })) };
  if (it.slot) {
    if (mine && mine.v === 'worn' && !inBag) { P.appendChild(put('Unequip', { off: !town, on: town ? () => unequip(it, me) : null })); if (!town) why.push(['Unequip', 'Available in Town']) }
    else if (it.slot === 'ammo') rows.filter(r => r.v !== 'no').slice(0, 2).forEach((r, i) => eq(r, i === 0 && r.v !== 'worn'));
    else { if (best) eq(best, true); if (mine && mine.v !== 'no' && mine !== best) eq(mine, false); if (mine && mine.v === 'no' && !best) P.appendChild(put('Equip on ' + me.n, { off: true })), why.push(['Required Level ' + it.reqLv, 'Current Level ' + me.lv]) }
  } else {
    const lit = (l, on, off) => P.appendChild(put(l, { sel: !off, off: !!off, on: off ? null : on }));
    if (it.id === 'shark') lit('Cook', () => { say('Opens Work: Cooking'); redraw() });
    else if (it.what === 'food') lit('Eat', () => { say(`${it.n} eaten by ${me.n}`); picked = drop(it, 1); redraw() });
    else if (it.what === 'drink') lit('Add to Action Bar', () => { say(`${it.n} added to the action bar`); redraw() });
    else if (it.id.startsWith('cache_')) { lit('Open Cache', () => { ask = 'cache'; redraw() }, !town); if (!town) why.push(['Open Cache', 'Available in Town']) }
    else if (it.imbue) lit('Imbue ' + name(it.imbue.slot), () => { ask = 'imbue'; redraw() });
    else if (it.id === 'sweeps_coat_bundle') lit('Unlock Outfit', () => { ask = 'outfit'; redraw() });
    else if (it.id === 'den_knot') { lit('Burn in the Great Hearth', () => { ask = 'burn'; redraw() }, !town); if (!town) why.push(['Burn', 'Available in Town']) }
  }
  if (P.firstChild) A.appendChild(P);
  const G = el('div', 'grid2'), sub = (l, o) => G.appendChild(put(l, o));
  if (brief) ;   // the full comparison on a small screen keeps only the Equip buttons
  else if (inBag) {
    const locked = it.locked, away = !town;
    const lead = !P.firstChild; if (locked) why.push(['Sell, List on Market', 'Item Locked']); if (away) why.push([it.rarity ? 'Deposit' : 'Deposit, Give', 'Available in Town']);
    sub('Sell for ' + fmt(total(it)) + ' gp', { sel: lead && !locked, off: locked, on: locked ? null : () => { if (it.rarity || total(it) >= 5000) ask = 'sell'; else { say(`Sold for ${fmt(total(it))} gp`); SC.purse += total(it); picked = drop(it) } redraw() } });
    if (!it.rarity) sub('List on Market', { off: locked, on: locked ? null : () => { say('Opens the Market with this item'); redraw() } });
    else if (it.parts) sub('Break Down', { on: () => { ask = 'break'; redraw() } });
    sub('Deposit', { off: away, on: away ? null : () => { say(`${it.n} deposited in Storage`); picked = drop(it); redraw() } });
    if (!it.rarity) sub('Give to a Hero', { off: away, on: away ? null : () => { ask = 'give'; redraw() } });
    else if (it.friend) sub('Give to ' + it.friend, { on: () => { ask = 'friend'; redraw() } });   // only to a friend from the hunt it dropped in
    if (it.others) sub('Reroll Trait', { on: () => { ask = 'reroll'; redraw() } });
    if (it.parts) sub('Carry Over', { on: () => { ask = 'carry'; redraw() } });
    if (it.what === 'food' && it.id !== 'shark') sub('Add to Action Bar', { on: () => { say(`${it.n} added to the action bar`); redraw() } });
    if (!it.rarity) sub('Loot Rule: ' + ruleW(it), { on: () => { ask = 'rule'; redraw() } });
  } else if (it.others) sub('Reroll Trait', { on: () => { ask = 'reroll'; redraw() } });
  const n = G.children.length, cols = slim || !it.slot || n === 4 || n === 2 ? 2 : 3; if (n) { G.classList.add('c' + cols); if (n % cols) G.lastChild.style.gridColumn = `span ${1 + cols - n % cols}`; A.appendChild(G) }
  if (why.length) { const y = el('div', 'why'); [...new Map(why.map(x => [x.join(), x])).values()].forEach(x => y.appendChild(HK.row(x[0], x[1]))); A.appendChild(y) }
}
/* a press that cannot be taken back, or needs a choice, asks here in the buttons' own place */
function question(A, it, rows, me) {
  const box = el('div', 'ask'), T = t => box.appendChild(el('div', 'q', t)), R = (a, v, c) => box.appendChild(HK.row(a, v, c)), B = el('div', 'prim'), no = () => { ask = null; redraw() };
  const yes = (l, fn) => B.append(HK.btn('Cancel', { on: no }), HK.btn(l, { sel: ask !== 'break', on: () => { ask = null; fn(); redraw() } })), gp = n => `<span class="gold">${fmt(n)} gp</span>`, best = rows.find(r => r.v === 'best');
  if (ask === 'sell') { T(`Sell ${it.n}?`); R('Shop Value', gp(total(it))); if (stack(it)) R('Quantity', fmt(it.q)); if (best) R('Recommended for', best.h.n); yes('Sell', () => { say(`Sold for ${fmt(total(it))} gp`); SC.purse += total(it); picked = drop(it) }) }
  else if (ask === 'break') { T(`Break Down ${it.n}?`); it.parts.forEach(p => R(p[1], '\u00d7' + p[0])); R('Parts Value', gp(it.parts.reduce((a, p) => a + p[0] * p[3], 0))); R('Shop Value', gp(it.v)); if (best) R('Recommended for', best.h.n); yes('Break Down', () => { say('Received ' + it.parts.map(p => p[0] + ' ' + p[1]).join(', ')); picked = drop(it); it.parts.forEach(p => intoBag({ id: p[4], n: p[1], v: p[3], icon: p[2], q: p[0], kind: 'material', what: 'material', d: '' })) }) }
  else if (ask === 'give') { T('Give to a Hero'); HEROES.filter(h => h.k !== me.k && EQ[h.k]).forEach(h => B.appendChild(HK.btn(h.n, { on: () => { say(`${it.n} given to ${h.n}`); ask = null; picked = drop(it); redraw() } }))); B.appendChild(HK.btn('Cancel', { on: no })) }
  else if (ask === 'friend') { T(`Give ${it.n} to ${it.friend}?`); yes('Give', () => { say(`${it.n} given to ${it.friend}`); picked = drop(it) }) }
  else if (ask === 'rule') { T('Loot Rule'); const g = el('div', 'grid2'); RULES(it).forEach(([k, l]) => g.appendChild(HK.btn(l, { sel: (rules[it.id] || 'keep') === k, on: () => { rules[it.id] = k; ask = null; say(`Loot rule set to ${l}`); redraw() } }))); g.appendChild(HK.btn('Cancel', { on: no })); box.appendChild(g) }
  else if (ask === 'burn') { T(`Burn 1 ${it.n} in the Great Hearth?`); yes('Burn', () => { say(`${it.n} burned in the Great Hearth`); picked = drop(it, 1) }) }
  else if (ask === 'cache') { T(`Open ${it.n}?`); R('Opening Cost', gp(it.open)); R('Gold After Purchase', gp(SC.purse - it.open)); yes('Open', () => { SC.purse -= it.open; say(`${it.n} opened: choose 1 of 3 rewards`); picked = drop(it, 1) }) }
  else if (ask === 'imbue') { const on = EQ[me.k][it.imbue.slot]; T(`Imbue ${on.n}?`); R('Hero', me.n); R('Cost', gp(it.imbue.fee)); R('Gold After Purchase', gp(SC.purse - it.imbue.fee)); yes('Imbue', () => { SC.purse -= it.imbue.fee; on.imbued = `${it.n}, ${it.imbue.hours}h Left`; say(`${on.n} imbued: ${it.n}, ${it.imbue.hours}h`); picked = drop(it, 1) }) }
  else if (ask === 'outfit') { T(`Unlock the ${it.n} outfit?`); R('Hero', me.n); R('Item Used', '1'); yes('Unlock', () => { say(`Outfit unlocked: ${it.n}`); picked = drop(it) }) }
  else if (ask === 'carry') { T('Carry Over'); const to = INV.bag.filter(b => !b.rarity && b.slot === it.slot); const n = el('div', 'nt', to.length ? 'Moves the Trait to plain gear for the same slot. The Rare is destroyed.' : `No plain ${typeOf(it).toLowerCase()} in the Inventory.`); box.appendChild(n); to.slice(0, 3).forEach(t => B.appendChild(HK.btn(t.n, { on: () => { ask = null; t.traits = it.traits; t.rarity = it.rarity; t.parts = it.parts; t.others = it.others; t.v = it.v; INV.bag = INV.bag.filter(x => x !== it); picked = t; say(`${it.traits.map(x => x[0]).join(', ')} moved to ${t.n}`); redraw() } }))); B.appendChild(HK.btn('Cancel', { on: no })) }
  else if (ask === 'reroll') { const f = 13950; T(`Reroll ${it.traits[0][0]}`); R('Cost', gp(f)); R('New Traits Offered', it.others.length); yes('Reroll', () => { SC.purse -= f; ask = 'offer' }) }
  else if (ask === 'offer') { T('Choose a Trait'); it.others.concat([it.traits[0]]).forEach((t, i) => { const r = el('div', 'of', HK.trait(t[0], t[1], 'rare')), last = i === it.others.length; r.appendChild(HK.btn(last ? 'Keep Current' : 'Take', { on: () => { if (!last) { it.others[i] = it.traits[0]; it.traits = [t] } say(last ? `${t[0]} kept` : `${t[0]} added`); ask = null; redraw() } })); box.appendChild(r) }) }
  if (B.firstChild) box.appendChild(B); A.appendChild(box);
}
function sealBody(b, k) {
  const L = SEALS()[k] || [], nm = RNAME[k], col = RVAR[k], out = r => { UNOPENED.splice(UNOPENED.indexOf(r), 1); INV.bag.unshift(r) };
  const tx = head(b, SEAL2.icon(k), true, col, `${nm} Seal${L.length > 1 ? ' \u00d7' + L.length : ''}`, 'Unopened Drop', true); const f = el('div', 'facts one'); f.append(HK.row('Contents', `1 ${nm} Item`), HK.row('Inventory Slots', 'None')); tx.appendChild(f);
  const A = el('div', 'acts'), P = el('div', 'prim'), G = el('div', 'grid2'); P.appendChild(HK.btn('Break Seal', { sel: true, on: () => { const r = L[0]; out(r); picked = r; redraw() } }));
  if (UNOPENED.length > 1) G.appendChild(HK.btn(`Open All (${UNOPENED.length})`, { on: () => { const n = UNOPENED.length, first = UNOPENED[0]; UNOPENED.slice().forEach(out); picked = first; say(`${n} seals opened`); redraw() } }));
  const au = HK.btn('Auto-Open: ' + (autoOpen ? 'On' : 'Off'), { on: () => { autoOpen = !autoOpen; redraw() } }); if (!G.firstChild) au.classList.add('fill'); G.appendChild(au); A.append(P, G); b.appendChild(A);
}

/* ══ the Inventory around it ══ */
const place0 = invPlace; invPlace = function (W, H) { place0(W, H); const h = $('inv'), st = $('stage'), nar = st.classList.contains('nar'); if (nar && picked) h.style.left = (st.clientWidth - 14 - invW()) + 'px'; else if (!inTown() && !localStorage.getItem('hr-early-inv')) h.style.left = Math.max(260, h.offsetLeft) + 'px' };
const pick0 = invPick; invPick = function (it) { ask = null; pick0(it) };
const inv00 = inv; inv = function (on) {
  const me = HEROES[view]; if (me && EQ[me.k]) INV.equipped = EQ[me.k];
  if (picked && typeof picked === 'string' && !SEALS()[picked.slice(5)]) picked = null;
  if (picked && typeof picked === 'object' && !INV.bag.includes(picked) && !Object.values(INV.equipped).includes(picked)) { picked = null; ask = null }
  /* drops keep the approved colors: only a Rare, a Very Rare or a Signature stands out */
  const swap = []; INV.bag.concat(Object.values(INV.equipped)).forEach(b => { if (b && b.rarity) { swap.push([b, b.rarity]); b.rarity = RKIT[b.rarity] } }); try { inv00Safe(on, swap) } finally { swap.forEach(([b, r]) => b.rarity = r) }
  if (!on) return; const h = $('inv'), eq = [...h.querySelectorAll('.doll .slot')];
  Object.keys(DOLL).forEach((k, i) => { const s = eq[i]; if (s && !INV.equipped[k]) { s.removeAttribute('title'); s.dataset.n = SLOTNAME[k]; s.setAttribute('aria-label', SLOTNAME[k] + ', empty') } });
  h.querySelectorAll('.summ .stat b').forEach(x => x.textContent = x.textContent.replace('-', '\u2212'));
  const ft = h.querySelector('.foot'); if (ft && ft.querySelector('.cnt')) { const m = el('span', 'said', note); m.setAttribute('role', 'status'); ft.appendChild(m) }
  h.querySelectorAll('.doll .slot.versus').forEach(x => x.classList.remove('versus')); if (picked && picked.slot && typeof picked === 'object') { const s = slotFor(picked, me), i = Object.keys(DOLL).indexOf(s); if (INV.equipped[s] && INV.equipped[s] !== picked && eq[i]) eq[i].classList.add('versus') }
  const win = h.querySelector('.win'), sm = h.querySelector('.summ');
  if (narrowHunt() && picked) { sm.style.display = 'none'; win.style.width = invW() + 'px'; const c = win.querySelector('.cols'), t = c.style.gridTemplateColumns.split(' '); c.style.gridTemplateColumns = (parseFloat(t[0]) - 150) + 'px ' + t[1] }
  invPlace(invW(), win.offsetHeight); if (inTown()) top3(); fitPane();
};
/* the pane is built while the bag's rarities are lent to the kit, so it reads the real ones back first */
function inv00Safe(on, swap) { const p0 = itemPane, t0 = invTip, real = f => (...a) => { swap.forEach(([b, r]) => b.rarity = r); try { return f(...a) } finally { swap.forEach(([b]) => b.rarity = RKIT[b.rarity] || b.rarity) } }; itemPane = real(p0); try { inv00(on) } finally { itemPane = p0 } }
/* the window is as tall as what it holds; only a full comparison on a small screen may scroll, and the head stays */
function fitPane() {
  const h = $('inv'), p = h.querySelector('.pane'); if (!p) return; const st = $('stage'), nar = st.classList.contains('nar'), b = p.querySelector('.body'), win = p.querySelector('.win'), pt = +p.dataset.pt, pads = pt + +p.dataset.pb, crest = parseFloat(getComputedStyle(st).getPropertyValue('--crestH')) || 150;
  b.style.bottom = 'auto'; b.style.maxHeight = 'none';
  const top0 = inTown() ? 66 : 14, low = st.clientHeight - (nar ? crest + 1 : crest + 30), room = low - top0, full = b.scrollHeight + pads, H = Math.min(full, room); b.classList.toggle('scrolls', full > room); b.style.top = pt + 'px'; b.style.bottom = 'auto'; b.style.height = 'auto'; b.style.maxHeight = (H - pads) + 'px'; b.style.overflowY = full > room ? 'auto' : 'visible';
  win.style.height = H + 'px'; const top = h.offsetTop; p.style.top = Math.max(top0 - top, Math.min(0, low - top - H)) + 'px'; p.dataset.over = Math.max(0, full - room);
}
addEventListener('keydown', e => { if (e.key === 'Escape' && invOpen && picked && !/INPUT/.test(e.target.tagName)) { e.stopImmediatePropagation(); if (ask) ask = null; else picked = null; redraw() } }, true);

/* the Hunt Analyzer folds by the early page's rule; the older rule inside inv() runs a frame later and would unfold it behind the Inventory */
const inv01 = inv; inv = function (on) { inv01(on); requestAnimationFrame(() => place()) };

/* ══ review ══ */
(() => { const b = $('bar2'); b.innerHTML = ''; const g = (t, l) => { b.appendChild(el('b', null, t)); l.forEach(([n, k, fn]) => { const x = el('button', null, n); if (k) x.dataset.e = k; x.onclick = fn || (() => scene(k)); b.appendChild(x) }) };
  g('Scene', [['Town', 'town'], ['Hunting Hobb\u2019s Fell', 'hunt']]);
  g('Items', [['Reset', null, () => scene(E.scene)]]) })();
})();
