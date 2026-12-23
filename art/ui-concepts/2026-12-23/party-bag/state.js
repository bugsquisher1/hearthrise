/* What the page knows and what a press does to it. Every move is one the live server makes today, except two worn pieces trading places in one press
   (trade below), which needs a new server call. Verdicts, hunt rules, fees and prices are the game's own (HR, rules.js). No drawing in this file. */
const I = HR.ITEMS, SLOTS = ['helmet', 'cape', 'body', 'belt', 'pants', 'boots', 'necklace', 'earrings', 'gloves', 'ring1', 'ring2', 'ammo', 'weapon', 'shield'];
const T = HR.t, gp = (n) => n.toLocaleString('en-US') + ' gp', num = (n) => n.toLocaleString('en-US'), signed = (n) => (n > 0 ? '+' + num(n) : n < 0 ? '\u2212' + num(-n) : '0');
let uid = 0, G;

/* one thing that can be picked up: a stack, a plain piece or a Rare */
const thing = (x) => {
  if (typeof x !== 'string') return { uid: ++uid, id: x.base, q: 1, piece: { ...x, id: 'p' + uid } };
  const [id, q] = x.split('*'); return { uid: ++uid, id, q: Number(q) || 1 };
};
const isGear = (e) => !!I[e.id].slot && I[e.id].slot !== 'ammo';
const wearable = (e) => !!I[e.id].slot;
const imbueOf = (e) => (e.id.startsWith('imbue_') && HR.IMBUE_RULES[e.id.slice(6)] ? e.id.slice(6) : null);
const nameOf = (e) => (e.piece && e.piece.signature ? HR.SIGNATURES[e.piece.signature].name : I[e.id].n);
const rarityOf = (e) => (e.piece ? e.piece.rarity : null);
const valueOf = (e) => (e.piece ? HR.pieceStoreBid(e.piece) || 0 : (I[e.id].v || 0) * e.q);
const kindOf = (e) => (e.piece || isGear(e) || I[e.id].slot === 'ammo' ? 'gear' : { food: 'food', drink: 'food', junk: 'junk', rare: 'valuable' }[HR.kindOf(e.id)] || 'material');

function reset(mode) {
  const P = PARTY; uid = 0;
  G = { mode: mode || 'town', gold: P.gold, rares: P.rares.map(thing), storage: P.storage.map(thing), storageCap: P.storageCap, keys: P.keys.map((k) => k && k.map(thing)),
    heroes: P.heroes.map((h, i) => ({ i, name: h.name, level: h.level, sheet: h.sheet, hp: h.hp, mp: h.mp, cap: h.cap, eq: Object.fromEntries(Object.entries(h.eq).map(([k, x]) => [k, thing(x)])), imbue: Object.fromEntries(Object.entries(h.imbue).map(([k, [id, left]]) => [k, { id, left }])), bag: h.bag.map(thing), pending: {}, rules: {} })) };
}
const idsOf = (h) => Object.fromEntries(Object.entries(h.eq).map(([k, e]) => [k, e.id]));
const facts = (h) => { const eq = idsOf(h); return { cs: null, slot: h.i, name: h.name, level: h.level, skills: {}, eq, pieces: Object.fromEntries(Object.entries(h.eq).filter(([, e]) => e.piece).map(([k, e]) => [k, e.piece])), role: HR.roleOfSet(eq) }; };

/* where a thing is: { at: 'bag' | 'worn' | 'rares' | 'storage', h, slot } */
function placeOf(e) {
  for (const h of G.heroes) { if (h.bag.includes(e)) return { at: 'bag', h }; for (const k in h.eq) if (h.eq[k] === e) return { at: 'worn', h, slot: k }; }
  return G.rares.includes(e) ? { at: 'rares' } : G.storage.includes(e) ? { at: 'storage' } : null;
}
const asItem = (e) => { const p = placeOf(e); return HR.itemOf(e.piece || e.id, p && p.at === 'worn' ? { hero: p.h.i, slot: p.slot } : null); };
const verdicts = (e) => HR.verdictsFor(asItem(e), G.heroes.map(facts));
/* the slot of hero `h` it would go in; `want`: the ring finger it was dropped on */
const slotOn = (e, h, want) => (want && HR.expandItemSlot(I[e.id].slot).includes(want) ? want : HR.slotFor(asItem(e), facts(h)));

/* ── what stops a press, in the words beside it ('' when nothing does) ── */
const TOWN = T('details.why_town');
function whyNotWear(e, h, want) {
  const need = HR.unmetOf(e.id, facts(h)), from = placeOf(e);
  if (need) return T('details.need_level') + ' ' + need.level;
  if (G.mode === 'town') return '';
  /* in a hunt: only from the hero's own bag or the account's free Rares, and only by the hunt's rules */
  if (!((from.at === 'bag' && from.h === h) || from.at === 'rares')) return TOWN;
  const slot = slotOn(e, h, want), eq = idsOf(h), r = HR.huntSwapRefusal(eq, HR.huntOps(slot, e.id, eq, e.piece && e.piece.id), Object.keys(h.pending), Object.keys(facts(h).pieces));
  return r ? { hunt_weapon_type: T('details.why_weapon'), hunt_role: T('details.why_role'), hunt_ammo: T('details.why_ammo'), equip_pending: T('details.why_pending'), hunt_vitals: r.lost === 'mana' ? T('details.why_mana') : T('details.why_health') }[r.error] || TOWN : '';
}
const joins = (h, e) => h.bag.find((x) => x.id === e.id && x !== e && !x.piece && !isGear(x));
function whyNotGive(e, h) { return G.mode === 'hunt' ? TOWN : h.bag.length >= h.cap && !joins(h, e) ? 'Bag Full' : ''; }

/* ── moves ── */
const lift = (e) => { const p = placeOf(e); if (p.at === 'bag') p.h.bag.splice(p.h.bag.indexOf(e), 1); else if (p.at === 'worn') delete p.h.eq[p.slot]; else G[p.at].splice(G[p.at].indexOf(e), 1); return p; };
const stow = (e, list) => { const same = !e.piece && !isGear(e) && list.find((x) => x.id === e.id); if (same) same.q += e.q; else list.unshift(e); return same || e; };
const toBag = (e, h) => (e.piece ? (G.rares.unshift(e), e) : stow(e, h.bag));

/** What putting `e` on `h` does, before it is done: the slot, the piece it takes off, the off hand a two-handed weapon removes, and, when `e` is worn by another
 *  hero, what that hero gets back (`back`: into the emptied slot, or null when it can't be worn there and goes to the bag). */
function plan(e, h, want) {
  const slot = slotOn(e, h, want), ops = HR.equipOps(slot, e.id, idsOf(h)), from = placeOf(e), out = h.eq[slot] || null;
  const off = Object.keys(ops).filter((k) => k !== slot && ops[k] === null && h.eq[k]).map((k) => h.eq[k]);
  const other = from.at === 'worn' && from.h !== h ? from.h : null;
  const back = other && out && HR.expandItemSlot(I[out.id].slot).includes(from.slot) && !HR.unmetOf(out.id, facts(other)) ? out : null;
  return { slot, out, off, other, otherSlot: other ? from.slot : null, back, backOff: back && I[back.id].twoHanded && other.eq.shield ? [other.eq.shield] : [] };
}
/** The hero as the trade leaves them, for the source column's preview. */
function backChanges(p) {
  const f = facts(p.other), item = p.back ? HR.itemOf(p.back.piece || p.back.id) : null;
  if (item) return HR.changesOf(item, f, p.otherSlot);
  /* nothing comes back: every number of the piece is given up */
  const gone = I[p.other.eq[p.otherSlot].id];
  return ['defB', 'atkB', 'strB', 'rangeAtkB', 'rangeStrB', 'magicAtkB', 'magicStrB'].filter((k) => gone[k]).map((k) => ({ key: k, delta: -gone[k], main: true }));
}
function wear(e, h, want) {
  const p = plan(e, h, want), name = nameOf(e);
  if (G.mode === 'hunt') { h.pending[p.slot] = e; return h.name + ': ' + name + ', ' + T('details.why_pending'); }
  lift(e); for (const x of [p.out, ...p.off, ...p.backOff].filter(Boolean)) lift(x);
  h.eq[p.slot] = e;
  if (p.out && p.back) p.other.eq[p.otherSlot] = p.back; else if (p.out) toBag(p.out, h);
  for (const x of p.off) toBag(x, h);
  for (const x of p.backOff) toBag(x, p.other);
  return p.back ? 'Swapped ' + name + ' and ' + nameOf(p.back) : 'Equipped ' + name + ' on ' + h.name;
}
/** A hunt's change lands: the piece goes on where it was promised. */
function land(h, slot) { const e = h.pending[slot]; delete h.pending[slot]; if (!placeOf(e)) return ''; const m = G.mode; G.mode = 'town'; const said = wear(e, h, slot); G.mode = m; return said; }
function give(e, h) { lift(e); const n = e.q; const at = toBag(e, h); return { at, said: 'Gave ' + nameOf(e) + (n > 1 ? ' ×' + num(n) : '') + ' to ' + h.name }; }
function takeOff(e) { const p = lift(e); toBag(e, p.h); return 'Unequipped ' + nameOf(e); }
function deposit(e) { lift(e); const n = e.q; return { at: stow(e, G.storage), said: 'Deposited ' + nameOf(e) + (n > 1 ? ' ×' + num(n) : '') }; }
function withdraw(e, h) { lift(e); const n = e.q; return { at: stow(e, h.bag), said: 'Withdrew ' + nameOf(e) + (n > 1 ? ' ×' + num(n) : '') + ' to ' + h.name }; }
function sell(list) { const v = list.reduce((n, e) => n + valueOf(e), 0); list.forEach(lift); G.gold += v; return (list.length > 1 ? 'Sold ' + list.length + ' stacks' : 'Sold ' + nameOf(list[0])) + ' for ' + gp(v); }
const junkOf = () => G.heroes.flatMap((h) => h.bag.filter((e) => kindOf(e) === 'junk'));
const matsOf = () => G.heroes.flatMap((h) => h.bag.filter((e) => kindOf(e) === 'material' && !imbueOf(e)));

/* ── imbuing: an imbuement sits on the hero's slot, not on the piece, so it stays when the gear changes (hero_worn_imbue) ── */
const imbueFee = (id) => HR.applyFee(HR.imbueRecipe(id).band);
const imbueLine = (id, h) => HR.imbueEffect(id, HR.imbueBandOf(id), h.level);
function whyNotImbue(id, h) {
  const from = HR.imbueWornFrom(id, HR.imbueBandOf(id));
  return h.level < from ? T('details.need_level') + ' ' + from : !h.eq[HR.imbueSlotOf(id)] ? 'Empty Slot' : G.mode === 'hunt' ? TOWN : G.gold < imbueFee(id) ? 'Not Enough Gold' : '';
}
function imbue(e, h) { const id = imbueOf(e); e.q -= 1; if (!e.q) lift(e); G.gold -= imbueFee(id); h.imbue[HR.imbueSlotOf(id)] = { id, left: HR.imbueHours() }; return 'Applied ' + I[e.id].n + ' to ' + h.name; }
/* Every imbuement the account holds, one row an id. The server takes one from the hero's own bag, then Storage; one in another hero's bag is given first
   (hr_item_give, one of the stack), so a press reaches them all. */
const IMB_SLOTS = ['weapon', 'body', 'helmet'];
const heldAt = (id) => [...G.heroes.map((h) => ({ h, e: h.bag.find((x) => imbueOf(x) === id) })), { h: null, e: G.storage.find((x) => imbueOf(x) === id) }].filter((r) => r.e);
const imbueSource = (id, h) => { const l = heldAt(id), r = l.find((x) => x.h === h) || l.find((x) => !x.h) || l[0]; return r ? r.e : null; };
const imbueHeld = (id) => heldAt(id).reduce((n, r) => n + r.e.q, 0);
const imbueReach = (id) => G.heroes.filter((h) => h.level >= HR.imbueWornFrom(id, HR.imbueBandOf(id))).length; // held first, then what the party's Levels allow
const imbuesOf = (slot) => Object.keys(HR.IMBUE_RULES).filter((id) => HR.imbueSlotOf(id) === slot).map((id) => ({ id, q: imbueHeld(id) })).sort((a, b) => !!b.q - !!a.q || imbueReach(b.id) - imbueReach(a.id));
const imbuesFor = (h, slot) => imbuesOf(slot).filter((r) => r.q).map((r) => imbueSource(r.id, h));
/* the empty imbuement slots something held can fill */
const imbueGaps = (heroes = G.heroes) => heroes.flatMap((h) => IMB_SLOTS.filter((k) => h.eq[k] && !h.imbue[k] && imbuesOf(k).some((r) => r.q && h.level >= HR.imbueWornFrom(r.id, HR.imbueBandOf(r.id)))));

/* ── moving a Trait onto a plain piece of the same slot ── */
const carryFrom = (e) => ({ traits: e.piece.traits, signature: e.piece.signature, slot: I[e.id].slot, tier: I[e.id].tier });
const carryTargets = (e) => [...G.heroes.flatMap((h) => h.bag), ...G.storage].filter((x) => !x.piece && isGear(x) && I[x.id].slot === I[e.id].slot).map((x) => ({ x, q: HR.carryQuote(carryFrom(e), { slot: I[x.id].slot, tier: I[x.id].tier, itemLevel: I[x.id].iL, traits: [] }) })).filter((r) => r.q.ok);
function carry(e, x, q) { lift(e); lift(x); G.gold -= q.fee; const n = { uid: ++uid, id: x.id, q: 1, piece: { id: 'p' + uid, base: x.id, il: I[x.id].iL, rarity: e.piece.rarity, traits: q.traits } }; G.rares.unshift(n); return n; }

/* ── Equip Upgrades for the whole party: the best piece a slot from every bag, as the server's own company_wear picks. Rares stay a choice ── */
function upgrades() {
  const rows = G.heroes.flatMap((h) => h.bag).filter(isGear).flatMap((e) => verdicts(e).filter((r) => r.verdict === 'best' || r.verdict === 'upgrade').map((r) => ({ e, h: G.heroes[r.hero.slot], slot: r.slot, score: r.score })));
  const used = new Set(), out = [];
  for (const r of rows.sort((a, b) => b.score - a.score)) { const k = r.h.i + r.slot; if (used.has(k) || used.has(r.e.uid)) continue; used.add(k); used.add(r.e.uid); out.push(r); }
  return out;
}
/** The hero a thing is Recommended for, or null. */
const bestFor = (e) => { if (!isGear(e) || placeOf(e).at === 'worn') return null; const r = verdicts(e).find((x) => x.verdict === 'best'); return r ? G.heroes[r.hero.slot] : null; };

/* ── the numbers over a hero ── */
const ROLE_NUM = { tank: ['strB', 'atkB'], melee_dps: ['atkB', 'strB'], ranger: ['rangeAtkB', 'rangeStrB'], mage: ['magicAtkB', 'magicStrB'], healer: ['magicAtkB', 'magicStrB'] };
const sumOf = (h, k) => Object.values(h.eq).reduce((n, e) => n + (I[e.id][k] || 0), 0);
const ilOf = (h) => { const f = facts(h); return HR.wornItemLevel(f.eq, f.pieces, {}) || 1; };
