/* Draws the Inventory at its normal size and full screen, and turns presses and drags into the moves of state.js. */
const $ = (s, r) => (r || document).querySelector(s), stage = $('#stage'), tip = () => $('#tip');
const V = { full: false, sel: null, drag: null, over: null, kind: 'all', q: '', sorted: false, tab: 'rares', ask: null, carry: null, said: '', L: null, win: null, view: 0, imb: false, pick: null, at: null };
/* the Imbue view: `pick`, the imbuement every hero is shown; `at` { h, slot }, the one slot being filled */
const imbLabel = (id) => 'Imbue' + (imbueFee(id) ? ' \u2014 ' + gp(imbueFee(id)) : ''), left = (w) => Math.floor(w.left) + 'h Left';
const held = (h) => V.drag || V.sel || (V.imb && V.pick ? imbueSource(V.pick, h) : null);
const pic = (e) => PACK['i/' + e.id], sheets = {}, canvases = [];
const KINDS = [['all', 'All'], ['gear', 'Gear'], ['food', 'Food'], ['material', 'Materials'], ['valuable', 'Valuables'], ['junk', 'Junk']];
const RAR = { rare: 'rare', very_rare: 'epic', signature: 'epic' }, RARW = { rare: 'Rare', very_rare: 'Very Rare', signature: 'Signature' };
const VERD = (v) => T('details.verdict_' + v), MARK = { best: 'up', upgrade: 'up', downgrade: 'down', cannot: 'no', tradeoff: 'side', build: 'side', same: 'side' };
const NAMES = { helmet: 'Helmet', cape: 'Cape', body: 'Body Armor', belt: 'Belt', pants: 'Leg Armor', boots: 'Boots', necklace: 'Necklace', earrings: 'Earrings', gloves: 'Gloves', ring1: 'Ring', ring2: 'Ring', ammo: 'Ammo', weapon: 'Main Hand', shield: 'Offhand' };

/* ── layout: how many bag columns a hero gets, and which doll, from the room there is ── */
function measure() {
  const W = innerWidth, H = innerHeight - 28, w = Math.max(1366, W), h = Math.max(613, Math.round(H * (w / W)) || 0), k = Math.min(W / w, H / h);
  const pad = 32, inner = w - 2 * pad, sb = 10, gap = 14; let n = 7; while (n > 5 && 4 * (48 * n - 4 + sb + gap) + 5 * 48 - 4 + sb > inner) n--;
  const colW = 48 * n - 4 + sb, rest = inner - 4 * (colW + gap), m = Math.min(8, Math.floor((rest - sb + 4) / 48));
  V.L = { pad, w, h, k, n, colW, gap: Math.floor((inner - 4 * colW - (48 * m - 4 + sb)) / 4), m, sideW: 48 * m - 4 + sb, tall: h >= 850, sb };
}

/* ── pieces ── */
function sockOf(e, o) {
  o = o || {};
  const s = HK.slot({ icon: e && pic(e), px: false, q: e && e.q > 1 ? e.q : '', rarity: e && RAR[rarityOf(e)], eq: o.eq, sil: o.eq && PX.sil[o.slot] });
  if (o.eq) s.dataset.slot = o.slot;
  if (!e) { if (o.eq) s.title = NAMES[o.slot] + ': ' + T('details.empty_slot'); return s; }
  s.dataset.e = e.uid; s.tabIndex = 0; s.setAttribute('role', 'button'); s.setAttribute('aria-label', nameOf(e) + (e.q > 1 ? ' ' + num(e.q) : ''));
  if (V.sel === e || (V.imb && V.pick && imbueOf(e) === V.pick)) s.classList.add('sel');
  if (V.imb && !imbueOf(e) && !(o.eq && IMB_SLOTS.includes(o.slot))) s.classList.add('off');
  if (!V.imb && !o.eq && REC.has(e.uid)) { const i = el('img', 'rec'); i.src = PACK['v-up']; i.alt = ''; s.appendChild(i); }
  if (V.sel !== e || !V.full) HK.hover(s, () => tipOf(e));
  return s;
}
let REC = new Map(), byId = new Map();
function index() {
  byId = new Map(); REC = new Map();
  for (const e of [...G.heroes.flatMap((h) => [...h.bag, ...Object.values(h.eq)]), ...G.rares, ...G.storage, ...G.keys.flat().filter(Boolean)]) { byId.set(e.uid, e); }
  for (const e of [...G.heroes.flatMap((h) => h.bag), ...G.rares]) { const h = bestFor(e); if (h) REC.set(e.uid, h); }
}
const typeOf = (e) => {
  const it = I[e.id], s = it.slot;
  if (s === 'weapon') return T(it.twoHanded ? 'details.kind_two' : 'details.kind_one', { kind: T('details.weapon_' + ({ hammer: 'hammer', axe: 'axe', sword: 'sword', ranged: /crossbow/.test(e.id) ? 'crossbow' : 'ranged', magic: /wand/.test(e.id) ? 'wand' : 'staff' })[it.weaponType]) });
  if (s === 'shield') return T(/book|codex/.test(e.id) ? 'details.off_spellbook' : 'details.off_shield');
  if (s === 'ammo') return 'Ammo';
  if (/^(helmet|body|pants|boots|gloves|belt)$/.test(s) && it.armourClass) return T('details.weight_' + it.armourClass, { slot: T('details.slot_' + s) });
  if (s) return T('details.slot_' + s);
  if (imbueOf(e)) return T('details.kind_imbue');
  if (it.type === 'key') return 'Key';
  return { food: Number(it.heals) > 0 && /^(shark|lobster)$/.test(e.id) ? T('details.kind_raw') : it.heals ? T('details.kind_food') : T('details.kind_drink'), junk: 'Junk', valuable: it.type === 'cache' ? T('details.kind_cache') : /bundle/.test(e.id) ? T('details.kind_outfit') : 'Valuable', material: 'Material' }[kindOf(e)];
};
const sub = (e) => (e.piece ? RARW[e.piece.rarity] + ' ' : '') + typeOf(e);
const STAT = ['defB', 'atkB', 'strB', 'rangeAtkB', 'rangeStrB', 'magicAtkB', 'magicStrB', 'critB'];
const traitsHtml = (e) => (!e.piece ? '' : e.piece.signature ? HK.trait('', HR.SIGNATURES[e.piece.signature].tip, 'epic') : e.piece.traits.map((x) => HK.trait(HR.traitName(x.id) + ' ' + ['', 'I', 'II', 'III'][x.rank], HR.traitRule(x.id, x.rank), 'rare')).join(''));
function tipOf(e) {
  const p = placeOf(e), it = I[e.id], col = e.piece ? `var(--rar-${RAR[e.piece.rarity]})` : '#efe6cf', st = STAT.filter((k) => it[k]);
  const best = REC.get(e.uid), rows = (it.slot === 'ammo' ? [] : st).map((k) => HK.tr(HR.statName(k), HR.statText(k, it[k]))).join('');
  const im = p && p.at === 'worn' && p.h.imbue[p.slot];
  return HK.tipHtml({ icon: pic(e), name: nameOf(e), color: col, sub: sub(e) }, rows + (e.piece ? (rows ? HK.rule : '') + traitsHtml(e) : '') + (imbueOf(e) ? HK.tr(T('details.imbue_slot'), NAMES[HR.imbueSlotOf(imbueOf(e))]) : '') + (it.heals ? HK.tr(T('details.restores_health'), it.heals) : '')
    + (im ? HK.rule + HK.tr(T('details.kind_imbue'), HR.IMBUE_RULES[im.id].name) : '') + (it.reqLv > 1 ? HK.rule + HK.tr(T('details.need_level'), it.reqLv, 'sub') : '') + (best ? HK.tr(VERD('best'), best.name, 'pos') : ''));
}
function hero(h, scale, x, y) {
  const c = el('canvas'); c.width = c.height = 64; c.style.cssText = `width:${64 * scale}px;height:${64 * scale}px;left:${x - 32 * scale}px;top:${y - 51 * scale}px`; c._s = sheets[h.sheet]; canvases.push(c);
  const p = el('img', 'ped'); p.src = PX.ped2; p.alt = ''; p.style.cssText = `width:${44 * scale}px;height:${15 * scale}px;left:${x - 22 * scale}px;top:${y}px`;
  return [p, c];
}
/* the worn set around the hero: the approved Inventory's places, spread to the bag's columns, in six rows or in four */
function doll(h, n, tall) {
  const d = el('div', 'dolls'), step = 48, last = n - 1, c = (n - 1) / 2, rows = tall ? 6 : 4; d.dataset.doll = h.i; d.style.width = 48 * n - 4 + 'px'; d.style.height = rows * 48 - 4 + 'px';
  const at = tall ? { helmet: [0, 0], cape: [0, 1], body: [0, 2], belt: [0, 3], pants: [0, 4], boots: [0, 5], necklace: [last, 0], earrings: [last, 1], gloves: [last, 2], ring1: [last, 3], ring2: [last, 4], ammo: [last, 5], weapon: [c - .5, 5], shield: [c + .5, 5] }
    : { helmet: [0, 0], cape: [0, 1], body: [0, 2], belt: [0, 3], necklace: [last, 0], earrings: [last, 1], gloves: [last, 2], ring1: [last, 3], weapon: [c - 1, 2], ammo: [c, 2], shield: [c + 1, 2], pants: [c - 1, 3], boots: [c, 3], ring2: [c + 1, 3] };
  d.append(...hero(h, tall ? 4 : 2, (48 * n - 4) / 2, tall ? 178 : 76));
  for (const k of SLOTS) {
    const e = h.pending[k] || h.eq[k] || null, s = sockOf(e, { eq: true, slot: k }); s.style.left = at[k][0] * step + 'px'; s.style.top = at[k][1] * step + 'px';
    if (h.pending[k]) { s.classList.add('pend'); s.title = T('details.why_pending'); }
    if (h.imbue[k]) { const i = el('img', 'imb'); i.src = PACK['i/imbue_' + h.imbue[k].id]; i.alt = ''; s.appendChild(i); }
    d.appendChild(s);
  }
  return d;
}
const shows = (e) => (V.kind === 'all' || kindOf(e) === V.kind) && (!V.q || (nameOf(e) + ' ' + typeOf(e) + ' ' + (e.piece ? e.piece.traits.map((x) => HR.traitName(x.id)).join(' ') : '')).toLowerCase().includes(V.q));
function grid(list, n, min) {
  const g = el('div', 'grid'); g.style.gridTemplateColumns = `repeat(${n},44px)`;
  let l = list.filter(shows); if (V.sorted) l = l.slice().sort((a, b) => valueOf(b) - valueOf(a));
  l.forEach((e) => g.appendChild(sockOf(e))); for (let i = l.length; i < Math.max(min || 0, Math.ceil(l.length / n) * n); i++) g.appendChild(HK.slot({}));
  return g;
}
const btn = (label, on, why, o) => { const b = HK.btn(label, o); b.setAttribute('role', 'button'); if (why) { b.setAttribute('aria-disabled', 'true'); b.title = why; } else { b.tabIndex = 0; b.onclick = on; } return b; };

/* ── the band: a hero's numbers, or what the picked item does for the hero ── */
const chHtml = (list, traits) => list.map((c) => `<i>${HR.statName(c.key)}<b class="${(c.key.startsWith('resistPm') ? c.delta < 0 : c.delta > 0) ? 'up' : 'dn'}">${HR.statText(c.key, c.delta)}</b></i>`).join('') + (traits || '');
function band(h) {
  const b = el('div', 'band' + (V.L.tall ? ' tallband' : '')), e = held(h), im = e && imbueOf(e); b.dataset.band = h.i;
  const l1 = el('div', 'l1'), mark = (v, w) => el('span', 'v ' + v, (MARK[v] ? `<img alt="" src="${PACK['v-' + MARK[v]]}">` : '') + (w || VERD(v))), line = (html) => { const c = el('div', 'ch', html); b.append(l1, c); };
  const from = e && (placeOf(e) || { at: 'ring' }), row = e && isGear(e) || e && I[e.id].slot === 'ammo' ? verdicts(e)[h.i] : null;
  const wearing = row && from.at === 'worn' && from.h === h;
  /* this hero is the one giving the piece up: what comes back, while another hero is pointed at */
  if (wearing && V.over != null && V.over !== h.i && !whyNotWear(e, G.heroes[V.over])) {
    const p = plan(e, G.heroes[V.over]); l1.append(el('span', 'v', p.back ? nameOf(p.back) : T('details.empty_slot'))); const l = backChanges(p), m = l.filter((c) => c.main); line(p.backOff.map((x) => `<i>${T('details.removes', { item: nameOf(x) })}</i>`).join('') + chHtml(HR.bothWays(m.length ? m : l, 4, (c) => c.delta > 0))); return b;
  }
  if (im && from.at !== 'worn') {
    const why = whyNotImbue(im, h), worn = h.imbue[HR.imbueSlotOf(im)];
    l1.append(el('span', 'v', NAMES[HR.imbueSlotOf(im)]), el('span', 'sp'));
    l1.append(why ? el('span', 'why', why) : btn(imbLabel(im), () => askImbue(e, h)));
    line(why.startsWith(T('details.need_level')) ? '' : `<i>${imbueLine(im, h)}</i>` + (worn ? `<i>Replaces ${HR.IMBUE_RULES[worn.id].name}</i>` : '')); return b;
  }
  if (V.imb && !e) { b.append(imbRows(h)); return b; }
  if (wearing) { l1.append(mark('worn')); line(''); b.lastChild.remove(); b.append(nums(h)); return b; }
  if (row) {
    const why = whyNotWear(e, h), p = row.need ? null : plan(e, h);
    l1.append(mark(row.ammo ? 'cannot' : row.verdict, row.ammo ? T('details.no_weapon') : ''), el('span', 'sp'));
    if (row.verdict !== 'worn' && !row.ammo && !row.copy) l1.append(why ? el('span', 'why', why) : hoverBtn(btn(p.back ? 'Swap' : 'Equip', () => tryWear(e, h)), h));
    const tr = [...row.gain.map((x) => ['+', x]), ...row.lost.map((x) => ['\u2212', x])].map(([s, x]) => `<i class="trait">${s}${x.signature ? HR.SIGNATURES[x.signature].name : HR.traitName(x.id)}</i>`).join('');
    const lv = row.levels ? `<i>${T('item.item_level')}<b class="${row.levels > 0 ? 'up' : 'dn'}">${signed(row.levels)}</b></i>` : '';
    line((p && p.off.length ? `<i>${T('details.removes', { item: nameOf(p.off[0]) })}</i>` : '') + tr + lv + chHtml(HR.bothWays(row.changes.some((c) => c.main) ? row.changes.filter((c) => c.main) : row.changes, tr ? 3 : 4, (c) => c.delta > 0)) || (row.need || row.ammo || row.verdict === 'worn' ? '' : T('details.no_change')));
    if (row.changes.length) b.title = row.changes.map((c) => HR.statName(c.key) + ' ' + HR.statText(c.key, c.delta)).join('\n');
    return b;
  }
  if (e) {
    const mine = from.at === 'bag' && from.h === h, have = h.bag.filter((x) => x.id === e.id).reduce((n, x) => n + x.q, 0), why = mine ? '' : from.at === 'bag' || from.at === 'storage' ? whyNotGive(e, h) : 'x';
    l1.append(el('span', 'v', 'In Bag ' + num(have)), el('span', 'sp'));
    if (why && why !== 'x') l1.append(el('span', 'why', why)); else if (!mine && !why) l1.append(btn(from.at === 'storage' ? 'Withdraw' : 'Give', () => { const r = (from.at === 'storage' ? withdraw : give)(e, h); V.sel = r.at; done(r.said); }));
    b.append(l1, nums(h)); return b;
  }
  b.append(nums(h)); return b;
}
/* a hero's three imbuement slots, each a press that opens it */
function imbRows(h) {
  const l = el('div', 'imrows');
  for (const k of IMB_SLOTS) {
    const w = h.imbue[k], r = el('div', 'imr' + (V.at && V.at.h === h && V.at.slot === k ? ' on' : '') + (w ? '' : ' none0'), `<span>${NAMES[k]}</span><b>${!h.eq[k] ? T('details.empty_slot') : w ? HR.IMBUE_RULES[w.id].name : 'None'}</b>` + (w ? `<em class="${w.left < 3 ? 'low' : ''}">${Math.floor(w.left)}h</em>` : ''));
    r.tabIndex = 0; r.setAttribute('role', 'button'); if (w) r.title = imbueLine(w.id, h) + '\n' + left(w); r.onclick = () => openSlot(h, k); l.appendChild(r);
  }
  return l;
}
const openSlot = (h, slot) => { V.at = V.at && V.at.h === h && V.at.slot === slot ? null : { h, slot }; V.pick = null; draw(); };
const imbView = (on) => { V.imb = on; V.sel = V.carry = V.pick = V.at = null; draw(); };
/* what an imbuement does for the whole party: one number, never a range (owner, 2026-12-23): the average of the heroes who can use it */
function partyLine(id) {
  const n = G.heroes.map((h) => (HR.imbueEffect(id, HR.imbueBandOf(id), h.level) || '').match(/[\d.]+(?=%)/)).filter(Boolean).map((m) => +m[0]);
  return n.length ? HR.IMBUE_RULES[id].tip.replace('{pct}', String(Math.round(n.reduce((a, b) => a + b, 0) / n.length * 10) / 10)) : T('details.need_level') + ' ' + HR.imbueWornFrom(id, HR.imbueBandOf(id));
}
/* the right column of the Imbue view: everything held, by slot; or, for one slot, what is on it and what can go on it */
/* `solo`: the hero of the single window, whose every row is a press for that hero */
function imbuePanel(c, solo) {
  const at = V.at, who = at ? at.h : solo, box = el('div', 'bagbox hk-scroll imlist'); box.dataset.keep = 'imb' + (at ? at.h.i + at.slot : '');
  const rowOf = (r) => {
    const e = who ? imbueSource(r.id, who) : heldAt(r.id)[0]?.e, rule = HR.IMBUE_RULES[r.id], why = !r.q ? '' : who ? whyNotImbue(r.id, who) : '', txt = (who ? imbueLine(r.id, who) || T('details.need_level') + ' ' + HR.imbueWornFrom(r.id, HR.imbueBandOf(r.id)) : partyLine(r.id));
    const n = el('div', 'irow' + (r.q ? ' pick' : ' none0') + (V.pick === r.id ? ' on' : ''), `<img alt="" src="${PACK['i/imbue_' + r.id]}"><span class="tx"><b>${rule.name}</b>${why || txt}</span><span class="q">${r.q ? '\u00d7' + r.q : 'None'}</span>`);
    n.title = r.q ? heldAt(r.id).map((x) => (x.h ? x.h.name : 'Storage') + ' ' + x.e.q).join('\n') : I[rule.part].n;
    if (who) { if (r.q && !why) n.appendChild(btn(imbLabel(r.id), () => askImbue(e, who))); n.classList.remove('pick'); }
    else if (r.q) { n.dataset.e = e.uid; n.tabIndex = 0; n.setAttribute('role', 'button'); }
    return n;
  };
  if (at) {
    const w = at.h.imbue[at.slot]; c.appendChild(el('div', 'bh act', `${at.h.name}, ${NAMES[at.slot]}`)); c.lastChild.appendChild(btn('Back', () => openSlot(at.h, at.slot)));
    box.append(HK.row('Active', w ? HR.IMBUE_RULES[w.id].name : 'None')); if (w) box.append(HK.row('Time Left', Math.floor(w.left) + 'h'), el('div', 'te', imbueLine(w.id, at.h)));
    box.append(HK.sec('Imbuements'), ...imbuesOf(at.slot).map(rowOf));
  } else {
    c.appendChild(el('div', 'bh act', 'Imbuements')); c.lastChild.appendChild(btn('Back', () => imbView(false)));
    for (const k of IMB_SLOTS) box.append(HK.sec(NAMES[k]), ...imbuesOf(k).map(rowOf));
    box.append(HK.sec('Details'), HK.row(T('details.imbue_hours'), T('details.imbue_hours_v', { hours: HR.imbueHours() })));
  }
  c.appendChild(box); return c;
}
const hoverBtn = (b, h) => { b.addEventListener('mouseenter', () => { V.over = h.i; bands(); }); b.addEventListener('mouseleave', () => { V.over = null; bands(); }); return b; };
function nums(h) {
  const [a, s] = ROLE_NUM[facts(h).role] || ROLE_NUM.tank, r = (l, v) => `<i>${l}<b>${v}</b></i>`;
  return el('div', 'nums', r(T('item.item_level'), ilOf(h)) + r(HR.statName(a), signed(sumOf(h, a))) + r(HR.statName('defB'), signed(sumOf(h, 'defB'))) + r(HR.statName(s), signed(sumOf(h, s))));
}
/* only the bands and the lit sockets, so a press under the pointer is never redrawn away */
function bands() {
  if (!V.full) return;
  for (const h of G.heroes) { const old = $(`.band[data-band="${h.i}"]`); if (old && !(V.over === h.i && !V.drag)) old.replaceWith(band(h)); }
  fit(); light();
}
/* a narrow band shows as many changes as two lines hold and counts the rest; every one is in its tooltip */
function fit() { stage.querySelectorAll('.band .ch').forEach((c) => { let n = 0, m = null; while (c.scrollHeight > 37 && c.children.length > 1) { (m ? m.previousElementSibling : c.lastElementChild).remove(); n++; if (!m) { m = el('i'); c.appendChild(m); } m.textContent = n + ' More'; } }); }
function light() {
  stage.querySelectorAll('.lit').forEach((s) => s.classList.remove('lit', 'up', 'no', 'side'));
  stage.querySelectorAll('.dolls.over,.drop').forEach((s) => s.classList.remove('over', 'drop'));
  const e = held(G.heroes[0]), im = e && imbueOf(e);
  if (V.imb && !e) { if (V.at) $(`[data-doll="${V.at.h.i}"] [data-slot="${V.at.slot}"]`).classList.add('lit', 'side'); return; }
  if (!e || !(wearable(e) || im)) return;
  const rows = im ? null : verdicts(e);
  for (const h of G.heroes) {
    const d = $(`[data-doll="${h.i}"]`); if (!d) continue;
    const slot = im ? HR.imbueSlotOf(im) : rows[h.i].verdict === 'worn' ? null : slotOn(e, h, V.drag && V.over === h.i ? V.finger : null); if (!slot || (rows && rows[h.i].ammo)) continue;
    const v = im ? 'x' : rows[h.i].verdict, bad = im ? whyNotImbue(im, h) : whyNotWear(e, h);
    $(`[data-slot="${slot}"]`, d).classList.add('lit', bad ? 'no' : v === 'best' || v === 'upgrade' ? 'up' : 'side');
  }
  if (V.hot) V.hot.classList.add(V.hot.dataset.doll != null ? 'over' : 'drop');
}

/* ── the two windows ── */
function column(h) {
  const L = V.L, c = el('div', 'col'); c.style.width = L.colW + 'px';
  c.appendChild(el('div', 'hh', `<b>${h.name}</b><span>Level ${h.level} ${HR.roleName(facts(h).role) || ''}</span>`));
  if (G.mode === 'hunt') { const v = el('div', 'vit'); v.append(HK.bar('hp', h.hp, Math.round(h.hp * 100) + '%'), HK.bar('mp', h.mp, Math.round(h.mp * 100) + '%')); c.appendChild(v); }
  c.append(doll(h, L.n, L.tall), band(h), bag(h, L.n, true)); return c;
}
function bag(h, n, head) {
  const f = document.createDocumentFragment(), w = el('div'); w.dataset.bag = h.i; w.style.cssText = 'flex:1;min-height:0;display:flex;flex-direction:column';
  if (head) w.appendChild(el('div', 'bh', `Bag<em>${h.bag.length} / ${h.cap}</em>`));
  const box = el('div', 'bagbox hk-scroll'); box.dataset.keep = 'bag' + h.i; box.appendChild(grid(h.bag, n, Math.min(h.cap, n * (V.L.tall ? 10 : 7)))); w.appendChild(box); f.appendChild(w); return f;
}
const TABS = () => [['rares', 'Rares', G.rares.length], ['storage', 'Storage', G.storage.length], ['ring', T('bag.ring_tab'), G.keys.flat().filter(Boolean).reduce((n, k) => n + k.q, 0)]];
function side() {
  const L = V.L, c = el('div', 'col side'), sel = !!V.sel; c.style.width = L.sideW + 'px'; if (V.imb) return imbuePanel(c);
  const box = (k, h, fill) => { const b = el('div', 'bagbox hk-scroll'); b.dataset.keep = k; if (h) b.style.cssText = `flex:none;height:${h * 48 + 2}px`; b.append(...fill); return b; };
  const shelf = (k, ...kids) => { const s = el('div', 'shelf' + (kids[kids.length - 1].style.flex ? ' short' : '')); s.dataset.shelf = k; s.append(...kids); c.appendChild(s); };
  const n = matsOf().length, dep = () => btn((L.m > 6 ? 'Deposit All Materials' : 'Deposit Materials') + (n ? ' (' + n + ')' : ''), () => { matsOf().forEach(deposit); done('Deposited ' + n + ' stacks'); }, G.mode === 'hunt' ? TOWN : n ? '' : 'None');
  const rares = (h, min) => box('rares', h, [grid(G.rares, L.m, L.m * min)]), store = (h, min) => box('storage', h, [grid(G.storage, L.m, L.m * min)]);
  if (L.tall) { /* room for all three at once */
    const hd = (t, em) => el('div', 'bh', t + `<em>${em}</em>`), sh = hd('Storage', G.storage.length + ' / ' + G.storageCap); if (!sel) { sh.classList.add('act'); sh.appendChild(dep()); }
    const keys = G.keys.flat().filter(Boolean), kr = Math.ceil(keys.length / L.m);
    shelf('rares', hd('Rares', G.rares.length), rares(2, 2)); shelf('storage', sh, sel ? store(L.h > 1000 ? 3 : 2, 3) : store(0, Math.floor((L.h - 380) / 48)));
    if (!sel) shelf('ring', hd(T('bag.ring_tab'), keys.reduce((a, k) => a + k.q, 0)), box('ring', kr, [grid(keys, L.m, 0)]));
  } else {
    const tabs = el('div', 'tabs'); for (const [k, l, q] of TABS()) { const t = el('div', 'tab' + (V.tab === k ? ' on' : ''), `${l}<span class="n">${q}</span>`); t.tabIndex = 0; t.dataset.tab = k; t.onclick = () => { V.tab = k; draw(); }; tabs.appendChild(t); }
    c.appendChild(tabs); const r = sel ? 2 : 0;
    if (V.tab === 'rares') shelf('rares', rares(r, r || Math.floor((L.h - 150) / 48)));
    else if (V.tab === 'storage') { const s = el('div', 'sub', `<span>${G.storage.length} / ${G.storageCap}</span>`); s.appendChild(dep()); sel ? shelf('storage', store(r, r)) : shelf('storage', s, store(0, Math.floor((L.h - 188) / 48))); }
    else shelf('ring', box('ring', r, G.heroes.flatMap((h, i) => { const g = G.keys[i] ? grid(G.keys[i], L.m, 0) : el('div', 'none', T('bag.ring_locked')); if (G.keys[i]) g.style.margin = '6px 0 10px'; return [el('div', 'sec', h.name), g]; })));
  }
  if (sel) c.appendChild(details(V.sel)); return c;
}
function details(e) {
  const d = el('div', 'det'), p = placeOf(e) || { at: 'ring' }, it = I[e.id], town = G.mode === 'town', im = imbueOf(e), mid = el('div', 'mid hk-scroll'), acts = el('div', 'acts'); mid.dataset.keep = 'det' + e.uid;
  d.innerHTML = `<div class="top"><span class="pic"><img alt="" src="${pic(e)}"></span><div><h3 class="${rarityOf(e) || ''}">${nameOf(e)}</h3><div class="ty">${sub(e)}</div></div></div>`;
  d.append(mid, acts);
  if (V.carry) return carryPage(e, d, mid, acts);
  const row = (l, v, c) => mid.appendChild(HK.row(l, v, c)), sec = (t) => mid.appendChild(HK.sec(t));
  if (isGear(e)) row(T('item.item_level'), e.piece ? e.piece.il : it.iL);
  if (it.reqLv > 1) row(T('details.need_level'), it.reqLv);
  if (e.q > 1) row(T('details.quantity'), num(e.q));
  if (valueOf(e)) row(T(e.q > 1 ? 'details.stack_value' : 'details.shop_value'), gp(valueOf(e)));
  const st = it.slot === 'ammo' ? [] : STAT.filter((k) => it[k]); if (st.length) { sec(T('details.attributes')); st.forEach((k) => row(HR.statName(k), HR.statText(k, it[k]))); }
  if (it.heals) row(T('details.restores_health'), it.heals);
  if (e.piece) { sec(e.piece.signature ? T('details.signature') : e.piece.traits.length > 1 ? T('details.traits') : T('details.trait')); mid.appendChild(el('div', null, traitsHtml(e))); }
  if (it.type === 'key') row(T('bag.ring_tab'), G.heroes[G.keys.findIndex((k) => k && k.includes(e))].name);
  if (im) { row(T('details.imbue_slot'), NAMES[HR.imbueSlotOf(im)]); row(T('details.imbue_hours'), T('details.imbue_hours_v', { hours: HR.imbueHours() })); }
  /* the slot's imbuement, and each one held that fits it */
  if (p.at === 'worn' && ['weapon', 'body', 'helmet'].includes(p.slot)) {
    const w = p.h.imbue[p.slot]; sec(T('details.kind_imbue')); /* a Leech's effect already says its name */
    const both = (id) => { const l = imbueLine(id, p.h), n = HR.IMBUE_RULES[id].name; return l.startsWith(n) ? [l, ''] : [n, l]; };
    if (w) { const [n, l] = both(w.id); row(n, left(w)); if (l) mid.appendChild(el('div', 'te', l)); } else row('Active', 'None');
    for (const x of imbuesFor(p.h, p.slot)) {
      const id = imbueOf(x), why = whyNotImbue(id, p.h), [n, l] = why ? [I[x.id].n, why] : both(id), r = el('div', 'irow' + (V.L.m < 7 ? ' wrap' : ''), `<img alt="" src="${pic(x)}"><span class="tx"><b>${n} ×${x.q}</b>${l}</span>`);
      if (!why) r.appendChild(btn(imbLabel(id), () => askImbue(x, p.h))); mid.appendChild(r);
    }
  }
  /* the presses */
  const away = town ? '' : TOWN;
  if (p.at === 'worn') acts.append(btn('Unequip', () => done(takeOff(e)), away));
  if (p.at === 'bag') acts.append(btn('Deposit', () => { const r = deposit(e); V.sel = null; done(r.said); }, away));
  if (p.at === 'bag' && isGear(e)) for (const h of G.heroes) if (h !== p.h) acts.append(btn(T('details.give_to', { hero: h.name }), () => { const r = give(e, h); V.sel = r.at; done(r.said); }, whyNotGive(e, h)));
  if (e.piece && !e.piece.signature && p.at === 'rares') acts.append(btn(T('details.carry'), () => { V.carry = { x: null }; draw(); }, away));
  if (p.at !== 'worn' && p.at !== 'ring' && valueOf(e) && p.at !== 'storage') acts.append(btn(T('details.sell_for', { gold: gp(valueOf(e)) }), () => {
    const go = () => { V.sel = null; done(sell([e])); }; if (e.piece || valueOf(e) >= 5000) ask(T('details.ask_sell', { item: nameOf(e) }), [[T('details.shop_value'), gp(valueOf(e))]], 'Sell', go); else go();
  }));
  return d;
}
function carryPage(e, d, mid, acts) {
  const list = carryTargets(e), c = list.find((r) => r.x === V.carry.x);
  mid.appendChild(HK.sec(T('details.carry'))); mid.appendChild(el('div', null, traitsHtml(e)));
  mid.appendChild(HK.sec('New Item'));
  if (!list.length) mid.appendChild(el('div', 'none', 'No Matching Item'));
  for (const r of list) { const p = placeOf(r.x), n = el('div', 'irow pick' + (c === r ? ' on' : ''), `<img alt="" src="${pic(r.x)}"><span class="tx"><b>${nameOf(r.x)}</b>Item Level ${I[r.x.id].iL}, ${p.at === 'bag' ? p.h.name : 'Storage'}</span><span>${gp(r.q.fee)}</span>`); n.tabIndex = 0; n.onclick = () => { V.carry.x = r.x; draw(); }; mid.appendChild(n); }
  if (c) { mid.appendChild(HK.row('Fee', gp(c.q.fee))); mid.appendChild(HK.row('Parts', num(Object.values(c.q.parts).reduce((a, b) => a + b, 0)))); mid.appendChild(HK.row('Work Time', c.q.workPm / 1000 + 'h')); mid.appendChild(HK.row('Destroyed', nameOf(e), 'neg')); }
  acts.append(btn('Back', () => { V.carry = null; draw(); }), btn(c ? T('details.carry') + ' \u2014 ' + gp(c.q.fee) : T('details.carry'), () => ask(T('details.carry') + '?', [['New Item', nameOf(c.x)], ['Destroyed', nameOf(e)], ['Fee', gp(c.q.fee)], ['Parts', num(Object.values(c.q.parts).reduce((a, b) => a + b, 0))], ['Work Time', c.q.workPm / 1000 + 'h']], T('details.carry'), () => { V.sel = carry(e, c.x, c.q); V.carry = null; done('Carried ' + HR.traitName(e.piece.traits[0].id) + ' to ' + nameOf(V.sel)); }), c ? (G.gold < c.q.fee ? 'Not Enough Gold' : '') : 'New Item'));
  return d;
}
function foot(full) {
  const f = el('div', 'ft');
  if (full) { const t = el('div', 'tabs'); for (const [k, l] of KINDS) { const x = el('div', 'tab' + (V.kind === k ? ' on' : ''), l); x.tabIndex = 0; x.dataset.kind = k; x.onclick = () => { V.kind = k; draw(); }; t.appendChild(x); } f.appendChild(t); }
  const s = el('label', 'swell', '<i></i><input class="search" id="find" placeholder="Search" autocomplete="off">'), inp = $('input', s); inp.value = V.q; inp.oninput = () => { V.q = inp.value.toLowerCase(); draw(); const n = $('#find'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  const coin = el('span', 'coin', `<img alt="" src="${PACK['a/gen-hud/picks/coin-12.png']}" style="width:24px;height:24px;image-rendering:pixelated"> ${gp(G.gold)}`);
  const sort = btn('Sort by Value', () => { V.sorted = !V.sorted; draw(); }, '', { sel: V.sorted });
  const junk = full ? junkOf() : G.heroes[V.view].bag.filter((e) => kindOf(e) === 'junk'), sellJ = btn('Sell Junk', () => ask('Sell Junk?', [['Stacks', junk.length], [T('details.shop_value'), gp(junk.reduce((n, e) => n + valueOf(e), 0))]], 'Sell', () => { V.sel = null; done(sell(junk)); }), junk.length ? '' : 'None');
  const gaps = imbueGaps(full ? G.heroes : [G.heroes[V.view]]).length, imB = btn('Imbue' + (gaps ? ' (' + gaps + ')' : ''), () => imbView(!V.imb), '', { sel: V.imb }); imB.id = 'imbue'; imB.title = 'Empty Imbuement Slots: ' + gaps;
  if (!full && V.imb) { f.append(coin, el('span', 'said', V.said), imB); return f; }
  if (!full) { f.append(coin, el('span', 'cnt', `Bag ${G.heroes[V.view].bag.length} / ${G.heroes[V.view].cap}`), el('span', 'said', V.said), s, sort, sellJ, imB); return f; }
  const up = upgrades(), eqUp = btn('Equip Upgrades' + (up.length ? ' (' + up.length + ')' : ''), () => { let left = up, n = 0; while (left.length && n < 80) { const r = left[0]; wear(r.e, r.h, r.slot); n++; left = upgrades().filter((x) => !plan(x.e, x.h).off.length); } done('Equipped ' + n + ' items'); }, G.mode === 'hunt' ? TOWN : up.length ? '' : 'None'); eqUp.id = 'equp';
  f.append(s, sort, sellJ, eqUp, imB, el('span', 'said', V.said), coin); return f;
}
function openWindow() {
  if (!window.READY) return; // a resize can arrive before the pictures have loaded
  measure(); const L = V.L; stage.style.width = L.w + 'px'; stage.style.height = L.h + 'px'; stage.style.transform = L.k < 1 ? `scale(${L.k})` : ''; stage.classList.toggle('isFull', V.full); stage.style.backgroundImage = `url(${PACK[G.mode]})`; stage.innerHTML = '';
  const w = V.full ? HK.window({ title: 'Inventory', w: L.w, h: L.h - 12, controls: ['small', 'close'], padX: L.pad, padY: 30 }) : HK.window({ title: 'Inventory', w: 238 + 14 + 146 + 20 + 394 + 84, h: 444, controls: ['large', 'close'] });
  const k = V.full ? 'small' : 'large'; w.ctl[k].title = V.full ? 'Exit Full Screen' : 'Full Screen'; w.ctl[k].dataset.ctl = k; w.ctl.close.dataset.ctl = 'close'; w.ctl[k].onclick = () => { const i = V.imb; size(!V.full); if (i) imbView(true); }; w.ctl.close.onclick = () => (V.full ? size(false) : say('Inventory Closed'));
  w.win.style.left = V.full ? 0 : Math.round((L.w - parseInt(w.win.style.width)) / 2) + 'px'; w.win.style.top = V.full ? '12px' : Math.round((L.h - 444) / 2) + 'px';
  stage.appendChild(w.win); V.win = w; draw();
}
const size = (full) => { V.full = full; V.imb = false; V.pick = V.at = null; V.sel = V.carry = V.ask = null; V.q = ''; V.kind = 'all'; V.said = ''; openWindow(); };
const say = (t) => { V.said = t; draw(); };
function draw() {
  const keep = {}; stage.querySelectorAll('[data-keep]').forEach((n) => (keep[n.dataset.keep] = n.scrollTop)); tip().style.display = 'none'; HK.n = 0; canvases.length = 0; index();
  if (V.sel && !placeOf(V.sel) && !G.keys.flat().includes(V.sel)) V.sel = null; if (!V.sel) V.carry = null; V.over = null; if (V.pick && !imbueHeld(V.pick)) V.pick = null;
  const b = V.win.body, L = V.L; b.innerHTML = ''; b.style.setProperty('--sb', L.sb + 'px'); b.style.setProperty('--mid', -Math.round(L.gap / 2 + L.sb / 2) - 1 + 'px'); b.style.setProperty('--band', (L.tall ? 72 : 68) + 'px');
  if (V.full) {
    const fs = el('div', 'fs'), cs = el('div', 'cols'); cs.style.gap = L.gap + 'px'; cs.append(...G.heroes.map(column), side()); fs.append(cs, foot(true)); b.appendChild(fs);
  } else {
    const h = G.heroes[V.view], nm = el('div', 'nm'), left = el('div', 'left'), sums = el('div', 'sums'), r = (l, v) => HK.row(l, v), tabs = el('div', 'tabs'), d = doll(h, 5, true); d.style.marginTop = 0;
    sums.append(HK.sec('Combat'), ...['defB', 'atkB', 'strB', 'rangeAtkB', 'magicAtkB'].map((k) => r(HR.statName(k), signed(sumOf(h, k)))), HK.sec('Hero'), r('Level', h.level), r(T('item.item_level'), ilOf(h))); left.append(d, sums);
    if (V.imb) { /* the hero's three slots where the numbers were, and what goes on them where the bag was */
      sums.innerHTML = ''; sums.classList.add('solo');
      for (const k of IMB_SLOTS) { const w = h.imbue[k], n = el('div', 'imsolo' + (V.at && V.at.slot === k ? ' on' : ''), `<div class="sec">${NAMES[k]}</div><div class="r"><b class="${w ? '' : 'none0'}">${w ? HR.IMBUE_RULES[w.id].name : 'None'}</b>${w ? `<em class="${w.left < 3 ? 'low' : ''}">${Math.floor(w.left)}h</em>` : ''}</div><div class="te">${w ? imbueLine(w.id, h) : ''}</div>`); n.tabIndex = 0; n.setAttribute('role', 'button'); n.onclick = () => openSlot(h, k); sums.appendChild(n); }
      const c = el('div', 'side solo'); nm.append(left, imbuePanel(c, h), foot(false)); b.appendChild(nm);
    } else {
    for (const [k, l] of KINDS) { const x = el('div', 'tab' + (V.kind === k ? ' on' : ''), l + `<span class="n">${h.bag.filter((e) => k === 'all' || kindOf(e) === k).length}</span>`); x.onclick = () => { V.kind = k; draw(); }; tabs.appendChild(x); }
    const w = el('div'); w.style.cssText = 'display:flex;min-height:0;width:394px'; w.appendChild(bag(h, 8, false)); nm.append(left, tabs, w, foot(false)); b.appendChild(nm); }
  }
  stage.querySelectorAll('[data-keep]').forEach((n) => { if (keep[n.dataset.keep]) n.scrollTop = keep[n.dataset.keep]; });
  if (V.full) fit(); if (V.full || V.imb) light(); askBox();
  document.querySelectorAll('#review [data-mode]').forEach((x) => x.classList.toggle('on', x.dataset.mode === G.mode));
}
const done = (said) => { V.said = said; draw(); };

/* ── questions ── */
function ask(title, rows, yes, go) { V.ask = { title, rows, yes, go }; draw(); }
function askBox() {
  $('#ask')?.remove(); if (!V.ask) return; const a = V.ask, o = el('div'), b = el('div', null, `<h3>${a.title}</h3>`), g = el('div', 'go'); o.id = 'ask'; o.className = 'vP';
  a.rows.forEach(([l, v]) => b.appendChild(HK.row(l, v))); g.append(btn('Cancel', () => { V.ask = null; draw(); }), btn(a.yes, () => { V.ask = null; a.go(); })); b.appendChild(g); o.appendChild(b); stage.appendChild(o);
}
function tryWear(e, h, want) {
  const why = whyNotWear(e, h, want); if (why) return say(nameOf(e) + ': ' + why);
  const p = plan(e, h, want), go = () => { const s = wear(e, h, want); if (G.mode === 'hunt') setTimeout(() => { if (h.pending[p.slot] === e) done(land(h, p.slot)); }, 6000); V.sel = G.mode === 'hunt' ? null : V.sel; done(s); };
  const lose = [...p.off.map((x) => [h, x]), ...p.backOff.map((x) => [p.other, x])];
  if (!lose.length) return go(); const rm = (o) => o.map(([w, x]) => [w.name + ' Unequips', nameOf(x)]);
  if (p.back) ask('Swap Items?', [[h.name + ' Equips', nameOf(e)], [p.other.name + ' Equips', nameOf(p.back)], ...rm(lose)], 'Swap', go); else ask(T('details.ask_hands', { item: nameOf(e) }), rm(lose), 'Equip', go);
}
function askImbue(e, h) {
  const id = imbueOf(e), w = h.imbue[HR.imbueSlotOf(id)], go = () => done(imbue(e, h));
  if (w) ask('Replace ' + HR.IMBUE_RULES[w.id].name + '?', [['Hero', h.name], ['Time Lost', Math.floor(w.left) + 'h'], ...(imbueFee(id) ? [['Fee', gp(imbueFee(id))]] : [])], 'Imbue', go); else go();
}

/* ── pointer: a press selects, a drag moves, a double press equips on the hero whose bag it is in ── */
let press = null, last = { t: 0, e: null };
document.addEventListener('pointerdown', (ev) => { const s = ev.target.closest('[data-e]'); if (ev.button || !s || V.ask) return; const e = byId.get(+s.dataset.e); if (e) press = { e, x: ev.clientX, y: ev.clientY }; });
document.addEventListener('pointermove', (ev) => {
  if (press && !V.drag && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 5) { V.drag = press.e; V.sel = null; V.carry = null; if (I[press.e.id].type === 'key') { V.drag = null; press = null; return; } document.body.classList.add('dragging'); $('#ghost').innerHTML = `<img alt="" src="${pic(press.e)}">`; $('#ghost').style.display = 'block'; draw(); }
  if (!V.drag) return; $('#ghost').style.transform = `translate(${ev.clientX - 22}px,${ev.clientY - 22}px)`;
  const z = zone(ev), over = z && z.h ? z.h.i : null, f = z && z.finger; if (over !== V.over || f !== V.finger || (z && z.node) !== V.hot) { V.over = z && z.kind === 'doll' ? over : null; V.finger = f; V.hot = z && z.node; bands(); if (!V.full) light(); }
});
function zone(ev) {
  const t = document.elementFromPoint(ev.clientX, ev.clientY); if (!t) return null; const d = t.closest('[data-doll]'), b = t.closest('[data-bag]'), s = t.closest('[data-shelf]'), bn = t.closest('[data-band]');
  if (d || bn) { const i = +(d || bn).dataset[d ? 'doll' : 'band'], k = t.closest('[data-slot]'); return { kind: 'doll', h: G.heroes[i], node: $(`[data-doll="${i}"]`), finger: k && /^ring/.test(k.dataset.slot) ? k.dataset.slot : null }; }
  return b ? { kind: 'bag', h: G.heroes[+b.dataset.bag], node: b } : s ? { kind: s.dataset.shelf, node: s } : null;
}
document.addEventListener('pointerup', (ev) => {
  const p = press, e = V.drag; press = null;
  if (e) { const z = zone(ev); V.drag = V.hot = V.over = null; V.finger = null; document.body.classList.remove('dragging'); $('#ghost').style.display = 'none'; return drop(e, z); }
  if (!p) return; const now = performance.now(), twice = last.e === p.e && now - last.t < 350; last = { t: now, e: p.e };
  const at = placeOf(p.e);
  if (twice && at && wearable(p.e) && at.at === 'bag') return tryWear(p.e, at.h);
  /* in the Imbue view a press picks the imbuement or opens the slot; any other item goes back to the bag view with that item picked */
  if (V.imb) {
    const im = imbueOf(p.e); if (im) { V.pick = V.pick === im ? null : im; V.at = null; return draw(); }
    if (at && at.at === 'worn' && IMB_SLOTS.includes(at.slot)) return openSlot(at.h, at.slot); V.imb = false; V.pick = V.at = null;
  }
  if (V.full) { V.sel = V.sel === p.e && !twice ? null : p.e; V.carry = null; draw(); }
});
document.addEventListener('pointercancel', () => { press = V.drag = V.hot = V.over = null; document.body.classList.remove('dragging'); $('#ghost').style.display = 'none'; draw(); });
function drop(e, z) {
  const p = placeOf(e); if (!z) return draw();
  if (z.kind === 'doll') {
    if (imbueOf(e)) { const why = whyNotImbue(imbueOf(e), z.h); return why ? say(nameOf(e) + ': ' + why) : askImbue(e, z.h); }
    if (!wearable(e)) return p.at === 'bag' && p.h === z.h ? draw() : drop(e, { kind: 'bag', h: z.h });
    if (p.at === 'worn' && p.h === z.h) return draw(); return tryWear(e, z.h, z.finger);
  }
  const away = G.mode === 'hunt' ? TOWN : '';
  if (z.kind === 'bag') {
    if (p.at === 'bag' && p.h === z.h) return draw(); if (away) return say(nameOf(e) + ': ' + away);
    if (e.piece) return p.at === 'worn' ? done(takeOff(e)) : draw();
    const why = whyNotGive(e, z.h); if (why) return say(z.h.name + ': ' + why);
    return done(p.at === 'worn' && p.h === z.h ? takeOff(e) : p.at === 'storage' ? withdraw(e, z.h).said : give(e, z.h).said);
  }
  if (away) return say(nameOf(e) + ': ' + away);
  if (e.piece) return p.at === 'worn' ? done(takeOff(e)) : draw();
  if (z.kind === 'storage' && p.at !== 'storage') { return done(deposit(e).said); } draw();
}
/* dragging over a shelf tab opens it, so a stack can go to Storage from any tab */
document.addEventListener('pointermove', (ev) => { if (!V.drag) return; const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-tab]'); if (t && t.dataset.tab !== V.tab) { V.tab = t.dataset.tab; draw(); } });
document.addEventListener('keydown', (ev) => {
  const typing = ev.target.tagName === 'INPUT';
  if (ev.key === 'Escape') { if (V.ask) { V.ask = null; return draw(); } if (typing && V.q) { V.q = ''; return draw(); } if (V.carry) { V.carry = null; return draw(); } if (V.sel) { V.sel = null; return draw(); } if (V.pick || V.at) { V.pick = V.at = null; return draw(); } if (V.imb) return imbView(false); if (V.full) size(false); return; }
  if (typing) return;
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-e],.tab,.pbtn,.pick,.imr,.imsolo')) { ev.preventDefault(); if (ev.target.dataset.e) { const e = byId.get(+ev.target.dataset.e), id = e.uid; V.sel = V.sel === e ? null : e; draw(); $(`[data-e="${id}"]`)?.focus(); } else ev.target.click(); }
  if (ev.key === '/') { ev.preventDefault(); $('#find').focus(); }
  if ((ev.key === 'i' || ev.key === 'I')) imbView(!V.imb);
  if (ev.key === 'b' || ev.key === 'B') size(!V.full);
});
document.querySelectorAll('#review [data-mode]').forEach((b) => (b.onclick = () => { reset(b.dataset.mode); V.sel = V.ask = V.carry = null; V.said = ''; openWindow(); }));
$('#review [data-reset]').onclick = () => { reset(G.mode); V.sel = V.ask = V.carry = null; V.said = ''; openWindow(); };
addEventListener('resize', openWindow);

/* every hero breathes on one clock */
function breathe(now) { for (const c of canvases) { const s = c._s, r = s && s.rows['idle:s']; if (!r) continue; const f = Math.floor((now / 1000) * r.fps) % r.n; if (c._f === f) continue; c._f = f; const x = c.getContext('2d'); x.clearRect(0, 0, 64, 64); x.drawImage(s.img, f * s.fw, r.row * s.fh, 64, 64, 0, 0, 64, 64); } requestAnimationFrame(breathe); }
(async () => {
  await HK.boot({ root: 'r/', art: 'a/' });
  for (const h of PARTY.heroes) if (!sheets[h.sheet]) sheets[h.sheet] = await sheet('art/world/heroes/' + h.sheet);
  const cell = (g) => px(11, 11, (r) => { r(0, 0, 11, 11, '#050607'); r(1, 1, 9, 9, '#5e4a2c'); r(1, 1, 9, 1, '#8f7445'); r(2, 2, 7, 7, '#15181c'); r(2, 2, 7, 1, '#0b0c0e'); g(r, '#d8b46c'); });
  PX.ctl.large = cell((r, c) => { for (const [x, y, dx, dy] of [[3, 3, 1, 1], [7, 3, -1, 1], [3, 7, 1, -1], [7, 7, -1, -1]]) { r(x, y, 1, 1, c); r(x + dx, y, 1, 1, c); r(x, y + dy, 1, 1, c); } });
  PX.ctl.small = cell((r, c) => { for (const [x, y, dx, dy] of [[4, 4, -1, -1], [6, 4, 1, -1], [4, 6, -1, 1], [6, 6, 1, 1]]) { r(x, y, 1, 1, c); r(x + dx, y, 1, 1, c); r(x, y + dy, 1, 1, c); } });
  reset('town'); window.READY = true; openWindow(); requestAnimationFrame(breathe);
})();
