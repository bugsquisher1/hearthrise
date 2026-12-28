/* What the page knows. Verdicts, prices and Trait words are the game's own (HR, rules.js). No drawing in this file. */
const I = HR.ITEMS, T = HR.t, SLOTS = ['helmet', 'cape', 'body', 'belt', 'pants', 'boots', 'necklace', 'earrings', 'gloves', 'ring1', 'ring2', 'ammo', 'weapon', 'shield'];
const num = (n) => n.toLocaleString('en-US'), gp = (n) => num(n) + ' gp', signed = (n) => (n > 0 ? '+' + num(n) : n < 0 ? '\u2212' + num(-n) : '0');
let uid = 0, G;
const thing = (x) => { if (typeof x !== 'string') return { uid: ++uid, id: x.base, q: 1, piece: { ...x, id: 'p' + uid } }; const [id, q] = x.split('*'); return { uid: ++uid, id, q: +q || 1 }; };
const isGear = (e) => !!I[e.id].slot && I[e.id].slot !== 'ammo';
const nameOf = (e) => (e.piece && e.piece.signature ? HR.SIGNATURES[e.piece.signature].name : I[e.id].n);
const valueOf = (e) => (e.piece ? HR.pieceStoreBid(e.piece) || 0 : (I[e.id].v || 0) * e.q);
const kindOf = (e) => (e.piece || I[e.id].slot ? 'gear' : { food: 'food', drink: 'food', junk: 'junk', rare: 'valuable' }[HR.kindOf(e.id)] || (I[e.id].type === 'key' ? 'valuable' : 'material'));
const idsOf = (h) => Object.fromEntries(Object.entries(h.eq).map(([k, e]) => [k, e.id]));
const facts = (h) => { const eq = idsOf(h); return { cs: null, slot: h.i, name: h.name, level: h.level, skills: {}, eq, pieces: Object.fromEntries(Object.entries(h.eq).filter(([, e]) => e.piece).map(([k, e]) => [k, e.piece])), role: HR.roleOfSet(eq) }; };
const itemFor = (e, h) => { const k = h && Object.keys(h.eq).find((x) => h.eq[x] === e); return HR.itemOf(e.piece || e.id, k ? { hero: h.i, slot: k } : null); };
/* one row a hero of the account the item belongs to: never another account's */
const verdicts = (e, heroes) => HR.verdictsFor(itemFor(e, heroes.find((h) => Object.values(h.eq).includes(e))), heroes.map(facts)).map((r, i) => ({ ...r, h: heroes[i] }));
const bestFor = (e, heroes) => { if (!isGear(e)) return null; const r = verdicts(e, heroes).find((x) => x.verdict === 'best'); return r || null; };
const stow = (e, list) => { const same = !e.piece && !isGear(e) && list.find((x) => x.id === e.id); if (same) { same.q += e.q; return same; } list.unshift(e); return e; };
/* spaces used: a Rare or Signature takes none (the live rule) */
const used = (b) => b.bag.filter((e) => !e.piece).length + b.pad;

function reset() {
  const P = PARTY; uid = 0;
  const hero = (h, i) => ({ i, name: h.name, level: h.level, sheet: h.sheet, eq: Object.fromEntries(Object.entries(h.eq).map(([k, x]) => [k, thing(x)])), carry: null });
  const purse = (o, name, extra) => ({ name, gold: o.gold, cap: o.cap, storageCap: o.storageCap, storage: o.storageUsed, pad: 0, store: [], bag: [...extra.map(thing), ...o.bag.map(thing)] });
  G = { heroes: P.heroes.map(hero), mine: purse(P, 'Your Bag', P.pieces), friend: purse(P.friend, "Rowan's Bag", []), kill: 0, hunting: false, log: [], out: new Set() };
  G.finds = [...G.mine.bag.filter((e) => e.piece), ...P.finds.map(thing).map((f) => (isGear(f) && G.mine.bag.find((e) => !e.piece && e.id === f.id)) || f)];
  G.given = null;
}
function wear(r, e) { /* onto the hero: what came off goes to the same bag */
  const h = r.h, ops = HR.equipOps(r.slot, e.id, idsOf(h)), b = G.mine.bag;
  if (e.q > 1) e.q -= 1; else b.splice(b.indexOf(e), 1);
  for (const k of Object.keys(ops)) if (h.eq[k] && (k === r.slot || ops[k] === null)) { stow(h.eq[k], b); delete h.eq[k]; }
  h.eq[r.slot] = e; return nameOf(e) + ' equipped on ' + h.name + '.';
}
/* the best piece a slot, for every hero, from the one bag */
function upgrades(heroes) {
  const rows = G.mine.bag.filter((e) => isGear(e)).flatMap((e) => verdicts(e, heroes).filter((r) => /^(best|upgrade)$/.test(r.verdict)).map((r) => ({ e, r }))).sort((a, b) => b.r.score - a.r.score), seen = new Set(), out = [];
  for (const x of rows) { const k = x.r.h.i + x.r.slot; if (seen.has(k) || seen.has(x.e)) continue; seen.add(k); seen.add(x.e); out.push(x); }
  return out;
}

/* ── the hunt ── */
const FOODS = ['cooked_trout', 'cooked_shrimp'], FOOD_GP = 4, WANT = [80, 60, 45, 45];
/** Each account feeds its own heroes, each a share by what it eats (the live rule, 1132): every food in the bag first, then the Shop with that account's gold. */
function pack(b, heroes) {
  const need = heroes.reduce((a, h) => a + WANT[h.i], 0), have = FOODS.reduce((a, id) => a + (b.bag.find((x) => x.id === id) || { q: 0 }).q, 0), part = Math.min(1, have / need);
  for (const h of heroes) {
    let left = Math.floor(WANT[h.i] * part); h.carry = { food: left, shop: WANT[h.i] - left, lines: [] };
    for (const id of FOODS) { const e = b.bag.find((x) => x.id === id), n = e ? Math.min(left, e.q) : 0; if (!n) continue; h.carry.lines.push([id, n]); left -= n; e.q -= n; if (!e.q) b.bag.splice(b.bag.indexOf(e), 1); }
  }
}
function home(b, heroes) { for (const h of heroes) { for (const [id, n] of h.carry ? h.carry.lines : []) stow(thing(id + '*' + n), b.bag); h.carry = null; } }
/** One find goes to the bag of the account whose hero found it. @returns where it went and the cell it landed on */
function land(x, b) {
  const e = thing(x), has = !e.piece && b.bag.find((y) => y.id === e.id);
  if (e.piece || has || used(b) < b.cap) return { e, at: 'Bag', on: stow(e, b.bag) };
  if (b.store.includes(e.id) || b.storage < b.storageCap) { if (!b.store.includes(e.id)) { b.store.push(e.id); b.storage++; } return { e, at: 'Storage' }; }
  return { e, at: 'Left Behind' };
}
