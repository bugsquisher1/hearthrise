// ════════════════════════════════════════════════════════════════════════
// src/shell/item-lore.js — WHAT AN ITEM IS, WHERE IT COMES FROM, WHAT IT IS FOR.
//
// PURE (no DOM). The words in an item's tooltip, built from the catalogue rows
// (items, drinks, monsters' drops, the job recipes, the Hearth's fuels, crops, shop
// grants), so a new item row gets its story with no code. Catalogue facts
// only: no count, price or chance appears here (those are the server's and
// the tooltip takes them from the envelope).
//
//   kindWords(id)   "Weapon · Tier 1 · Common", "Food · heals 18 health"
//   sourcesOf(id)   ["Dropped by Slime at Mill Cellar", "Made with Cooking"]
//   wherePlaces(id) where to get it, for the row that says the player is short ("Made with Woodcrafting 21"), piece by piece, each with the PLACE it names (a job's row, the Farm, the Shop's
//                   row, a hunt), so a line can link each piece to its window (src/shell/goto.js)
//   usePlaces(id)   what spends it, by place: a job row per trade, the House, Tempering, the Farm
//   usesOf(id)      ["Used in Cooking: Wheat Bread", "Eat to heal 18 health"]
//   saleWords(id)   who won't buy it: "", "Cannot Be Sold" or "Shop Only"
//   needOf(id, sk, lv)  "Needs Melee 30 — you have 20" / "Needs Level 30 — you're 28", against the server's numbers
//   flavourOf(id)   the item's one-line description, or '' (and '' until the lines have come: ./item-flavour-door.js)
//   groundEdgeWords(id, hunt)  what the piece does on ONE ground, from the monsters there: its bane and its element resistance against
//                   the kinds and the spells on that ground, or null when it does nothing special there (a bane's own number is on the
//                   card's stat lines: bag-model.js statLines)
// ════════════════════════════════════════════════════════════════════════
import { reqHave, banePctOf, weightOf } from '../core/upgrade-pick.js';
import { onScale } from '../session/danger-sections.js';
import { ITEMS } from '../data/items.js';
import { CACHE, cacheGroundOf } from '../data/ground-caches.js';
import { toolSpeed, toolXpB, toolDouble } from '../core/tools.js';
import { listWords, whole, hoursWords } from '../render/format.js';
import { LEVEL_REQ } from '../data/gear-tiers.js';
import { DRINK_ITEMS, DRINK_DESC } from '../data/drinks.js';
import { MONSTERS } from '../data/monsters.js';
import { CROPS, EQUIP_SLOT_META } from '../data/gathering.js';
import { TRADES, KINDS, WORK_FITS, WORK_TOOL, toolItemOf, fitItemOf } from '../data/trades.js';
import { workSwitchOn } from '../session/work-switch.js';
import { openJobs } from '../session/open-jobs.js';
import { SHOP_OFFERS } from '../data/shops.js';
import { SKILLS_DEF } from '../data/skills.js';
/* the flavour lines load by URL, once the town is up (./item-flavour-door.js): never on the town's boot path */
import { flavourLine } from './item-flavour-door.js';
import { itemName, itemNameFor } from './widgets/bits.js';
import { kindOf, isRemains, cookOf, namedFuelOf, houseSpends, isStartKit, temperSpends, carrySpends, benchSpends, isSuperRare, KEPT_PARTS } from './bag-model.js';
import { FLAMES } from '../data/hearth.js';
import { SHOP_LISTED_OFFER_IDS } from '../data/supply-basics.js';
import { dropWhereWords, dropPlaceOf, isRareItem, droppedByWords } from './hunt-ground-facts.js';
import { JEWEL_PIECES, JEWEL_PERKS, perksFor } from '../data/jewelry.js';
import { t } from '../render/player-text.js';
import { standingOf } from './item-standing.js';
import { weightWords } from './iron-stats.js';
import { SIGNATURES, SIGNATURE_DROPS, signatureGroup } from '../data/signatures.js';
import { ABILITIES, DISCIPLINES, heals, isMove, isUltimate, moveOf, rivalsOf } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { wornRoleKey, disciplineOf, roleWeaponOf, SHIELD_ARM } from '../data/hunt-roles.js';
import { CHESTS } from '../data/chests.js';
import { baneIndex, baneMultFor, classOfMonster } from '../core/bane.js';
import { resistProfile } from '../core/elements.js';
import { groundOfHunt, monstersOn } from '../data/hunt-grounds.js';
import { castsOf, spellRow, mends } from '../data/monster-spells.js';
import { huntName } from '../session/party-sections.js';
import { OUTFIT_ROWS } from '../data/outfits.js';
import { imbueOfItem, imbueSlotOf, imbueHours, imbueWornFrom, imbueShort } from './imbue-words.js';
import { IMBUE, imbueItemOf } from '../data/imbue-rules.js';
import { EXTEND_TIERS } from '../data/imbue-extend.js';
import { dec, fill, joinWords } from '../data/lang.js';
import { equipmentOf } from '../session/item-sections.js';
import { barAbilities } from '../session/hunt-sections.js';
import { wornPiecesOf } from '../session/piece-sections.js';
import { traitRules } from './piece-words.js';

/* an equip slot's label, lower case ("weapon", "body", "helmet") */
const slotLabel = (slot) => ((EQUIP_SLOT_META[slot] && EQUIP_SLOT_META[slot].label) || slot || '').toLowerCase();
/* a skill's or a trade's name (a job's Levels are its trade's, src/data/trades.js) */
const skillName = (id) => (SKILLS_DEF[id] && SKILLS_DEF[id].name) || (TRADES[id] && TRADES[id].name) || id;
/* A type's word (item.type_<type>, else `or`); own-property reads only. */
const TYPES = new Set(['weapon', 'armor', 'jewelry', 'tool', 'trophy', 'training']);
const typeWord = (type, or) => (TYPES.has(type) ? t('item.type_' + type) : t(or));
/* a Signature's type word by its slot (src/data/signatures.js): any other slot is armor */
const SIG_TYPE = Object.freeze({ weapon: 'weapon', necklace: 'jewelry', ring: 'jewelry' });

const INDEXES = [null, null];
/* item -> { drops:[monster], made:[trade], from:[gather trade], at:{trade: lowest Level}, row:{trade: the job recipe at that Level}, shop,
   inputOf:[[trade, output, job, recipe, Level]] }, built once. Since the bench cut (09-crafting 4.17) every made and gathered good is a JOB's
   (src/core/trades.js jobRecipes, the rows hr_trade_job_start sells): its trade and the Level that opens it, its row the link's target
   (the Work window's Jobs list). The third field, job: the words for a job that names itself rather than its product; null for every job today.
   A tool's or a fitting's recipe (`ships` tools, 1521 and 1691) is in it only while the server's Work switch is on: no job makes one before. */
function index() {
  const lit = workSwitchOn() ? 1 : 0;
  if (INDEXES[lit]) return INDEXES[lit];
  const INDEX = INDEXES[lit] = new Map();
  const at = (id) => { let r = INDEX.get(id); if (!r) { r = { drops: [], made: [], from: [], at: {}, row: {}, shop: false, inputOf: [] }; INDEX.set(id, r); } return r; };
  for (const [mid, m] of Object.entries(MONSTERS)) for (const d of (m && m.drops) || []) if (d && d.id) at(d.id).drops.push(mid);
  /* the lowest Level a trade gets it at, and the job that does it there (the row a link opens) */
  const lowest = (row, trade, req, rowId) => {
    const lv = Math.max(1, Number(req) || 1);
    if (!(lv >= row.at[trade])) { row.at[trade] = lv; row.row[trade] = rowId || null; }
  };
  for (const j of openJobs()) {
    if (!lit && KINDS[j.kind].ships === 'tools') continue;
    const r = at(j.face);
    (j.stage === 'gather' ? r.from : r.made).push(j.trade);
    lowest(r, j.trade, j.R, j.id);
    for (const id of Object.keys(j.inputs)) at(id).inputOf.push([j.trade, j.face, null, j.id, j.R]);
  }
  for (const c of Object.values(CROPS)) if (c && c.prod && !('retired' in c)) { at(c.prod).from.push('farming'); lowest(at(c.prod), 'farming', c.req || c.lv); }
  /* Only a row a Shop tab lists is "sold at the shop": the rest are the vendor's price list (lane/b-orphan-sources). */
  for (const o of SHOP_OFFERS) if (SHOP_LISTED_OFFER_IDS.has(o.id)) for (const g of o.grant || []) if (g.kind === 'item') at(g.id).shop = true;
  return INDEX;
}

/** The one line under the name: what kind of thing it is. `piece` (src/shell/item-standing.js), when the bag holds one, adds its
    step: "Sword, Tier 3, Rare". Plain gear names no step (the catalogue's rarity is its metal's rung, never a find's). */
export function kindWords(id, piece) {
  const it = ITEMS[id], dr = DRINK_ITEMS[id];
  if (dr) return t('item.kind_drink', { mana: dr.mana });
  /* a Signature is its own item, with no catalogue row: its kind by its slot, then its step ("Weapon, Signature") */
  if (!it && Object.hasOwn(SIGNATURES, id)) return typeWord(SIG_TYPE[SIGNATURES[id].slot] || 'armor', 'item.type_gear') + ', ' + t('item.rarity_signature');
  if (!it) return '';
  const k = kindOf(id);
  if (k === 'gear') {
    const parts = [weightWords(weightOf(it)) || typeWord(it.type, 'item.type_gear')];
    if (it.tier) parts.push(t('item.tier', { tier: it.tier }));
    const std = standingOf(piece || id);
    if (std) parts.push(t('item.rarity_' + std));
    return parts.join(', ');
  }
  /* the ammo pocket holds more than shots: a rune fuels spells and a whetstone sharpens a blade (panel 2026-11-01) */
  if (k === 'ammo') return [t(/_rune$/.test(id) ? 'item.kind_rune' : it.reqSkill === 'melee' ? 'item.kind_whetstone' : 'item.kind_ammo')]
    .concat(it.tier ? [t('item.tier', { tier: it.tier })] : []).join(', ');
  if (k === 'food') return t('item.kind_food', { heals: it.heals });
  if (k === 'junk') return t('item.kind_junk');
  /* a made imbuement: the slot it goes on (shell/imbue-words.js), never a plain Material */
  const imb = imbueOfItem(id);
  if (imb) return t('item.kind_imbue', { slot: slotLabel(imbueSlotOf(imb)) });
  if (it.tag === 'tool') return t(fitOf(id) ? 'work.fit_label' : 'item.type_tool');   // a trade's tool, or what it is fitted with
  if (k === 'material') return t('item.kind_material');
  /* a Rare drop kept for itself (bag-model.js kindOf: never Junk), named as the bag's chip names it (Valuables: "Rare" is a Trait piece's) */
  if (k === 'rare' && !it.type) return t('item.kind_rare');
  return typeWord(it.type, 'item.type_item');
}

export const signatureIdOf = (id, piece) => (Object.hasOwn(SIGNATURES, id) ? id : piece && typeof piece.signature === 'string' && Object.hasOwn(SIGNATURES, piece.signature) ? piece.signature : null);
/* the abilities weapon type `d` can play */
const playedBy = (d) => Object.values(ABILITIES).filter((a) => a.active !== false && a.disciplines.includes(d));

/* the ability disciplines a weapon Signature's own weapon plays: its base's, and with a shield beside it when that is another list (a sword) */
function typesInHand(base) {
  const k = roleWeaponOf(ITEMS[base]);
  const own = [k, SHIELD_ARM[k]].filter(Boolean).map(disciplineOf);
  return Object.keys(DISCIPLINES).filter((d) => own.includes(d));
}

/** The abilities that start Signature `s`'s rule: any that casts a shield (`needs`), else its `move` and each ability its reacts name, with the
    ones that took over from them (abilities.js isMove, as the engine reads a react); a react marked `itself` is that ability alone. */
export function startsRule(s, a) {
  if (s.needs === 'any_shield') return a.shieldPm > 0;
  /* (a rule on a wind-up ended waits for an ability that ends one, and a rule on a broken shield for one that casts it: Anvil Drop in Stagger's
     place and Hush in Arcane Barrier's do neither) */
  /* (an ability that readies the blades hits nothing itself, so only a rule that helps the party on the cast starts) */
  if (a.selfStatus && STATUSES[a.selfStatus].edges && !s.reacts.some((r) => r.on === 'cast' && r.to)) return false;
  const waits = (on) => s.reacts.length > 0 && s.reacts.every((r) => r.on === on);
  if ((a.interrupts !== true && waits('interrupt')) || (!(a.shieldPm > 0) && waits('shield_break'))) return false;
  const own = s.reacts.filter((r) => r.itself === true).map((r) => r.of);
  return own.includes(a.id) || [s.move, ...s.reacts.map((r) => r.of)].some((of) => of && !own.includes(of) && isMove(a.id, of));
}

/* WHAT A SIGNATURE WAITS FOR, { any, words }: `any` one test an ability it needs (a hero needs one ability for each), null for a rule that starts
   from no ability. `words` its line where the rule takes a kind of ability: any that casts a shield, or a rune ability of one family (`family`: a
   cast, a heal, a shield, or an Ice one that readies a Fire one, Stoker's Ring: item.sig_rune_<what>_<family>); '' where it names abilities
   (startsRule, or the one its rune save names), which each weapon's own line does */
const familyOf = (x) => (x.rune && ITEMS[x.rune] ? ITEMS[x.rune].family : null);
const RUNE_KINDS = { cast: () => true, heal: heals, shell: (x) => x.shieldPm > 0 };
function needOfRule(s) {
  if (s.needs === 'any_shield') return { any: [RUNE_KINDS.shell], words: t('item.sig_any_shield') };
  if (s.move) return { any: [(x) => startsRule(s, x)], words: '' };
  /* (the late half of a pair may ask for another rune: The Cold Candle saves an Ice one, and Ember Dart asks for Fire) */
  if (s.saves && s.saves.of) return { any: [(x) => isMove(x.id, s.saves.of) && familyOf(x) === s.saves.family], words: '' };
  if (!s.family) return null;
  const r = s.reacts[0], kind = s.raise ? s.raise.of : r ? r.on : 'cast', family = r && r.family ? r.family : s.family;
  const next = r && r.do === 'boon' ? STATUSES[r.status].castElement : null;
  const first = (x) => familyOf(x) === family && RUNE_KINDS[kind](x);
  return { any: next ? [first, (x) => !!x.rune && x.element === next] : [first], words: t('item.sig_rune_' + (next ? 'then_' : kind + '_') + family) };
}

/** How many of Signature `sid`'s group a hero may wear, and the group's slots (SIGNATURE_RULES.groups); '' for none. */
export const signatureLimit = (sid) => { const g = signatureGroup(sid); return g ? t('item.sig_one_' + g) : ''; };

/* what Signature `s` does once Ultimate `id` stands in its ability's place (src/data/signatures.js `ultimate`), or null */
const besideOf = (s, id) => (s.ultimate || []).find((e) => e.of.includes(id)) || null;
/* the abilities among `list` that Signature `s` readies or raises, by its rule's own names (a free one that follows needs no place on the bar: Hobb's Come-Along) */
const raisedIn = (s, list) => list.filter((a) => movesOf({ reacts: s.reacts }).some((m) => isMove(a.id, m)));

/** THE ABILITIES SIGNATURE `sid` LOSES TO ULTIMATE `ult` (Tyler 2026-12-31): every one its rule could start from, or act on, for that weapon type
    is blocked, and the Ultimate sets the rule off in no other way. [] while the rule still works, or never could. */
export function lostTo(sid, ult) {
  const s = SIGNATURES[sid], need = s ? needOfRule(s) : null, u = ABILITIES[ult];
  if (!need || !u || !isUltimate(ult)) return [];
  const all = playedBy(u.disciplines[0]).filter((a) => !isUltimate(a.id)), left = all.filter((a) => !rivalsOf(ult).includes(a.id));
  if (!need.any.every((fits) => all.some(fits))) return [];
  if (!besideOf(s, ult)) for (const fits of need.any) if (all.some(fits) && !left.some(fits)) return all.filter(fits);
  const acts = raisedIn(s, all);
  return acts.length && !raisedIn(s, left).length ? acts : [];
}

/** The names of hero `cs`'s worn, working Signatures that Ultimate `ult` leaves with nothing to do. */
export const quietedBy = (cs, ult) => [...new Set(Object.values(wornPiecesOf(cs)).filter((p) => p.signature && !(p.worn && p.worn.active === false)).map((p) => p.signature))]
  .filter((x) => lostTo(x, ult).length > 0).map((x) => SIGNATURES[x].name);

/**
 * WHAT A SIGNATURE'S RULE NEEDS (2026-12-23, counted over 2,600 test hunts: 23 of 52 rules start from an ability, and a hero without it on the
 * bar wore the piece for nothing): the ability, or the kind of ability, and the weapon that plays it. { text, short }, or null for a rule that needs none.
 * `hero`: { equipment, bar } as the server holds them (`bar`: the ability ids on the action bar, null when it has not said): `short` is true when
 * this hero can't play it, and never claimed without them. With no hero, or one whose weapon has none, every weapon type's is named (no two
 * share an ability since 2026-12-23). A weapon Signature is read as if it were in the hand; the bar is another weapon's then, so it is not judged.
 * `off`: an Ultimate on the bar leaves it nothing to do, so no screen calls it Active.
 */
export function signatureNeedOf(id, piece, hero) {
  const sid = signatureIdOf(id, piece);
  const s = sid ? SIGNATURES[sid] : null, need = s ? needOfRule(s) : null;
  if (!need) return null;
  const base = piece && ITEMS[piece.base] ? piece.base : null, inHand = s.slot === 'weapon' && base;
  const seats = inHand ? typesInHand(base) : Object.keys(DISCIPLINES);
  const by = playedBy;
  /* (a bar plays one of a pair, so two halves of one are never both abilities a rule needs: a Bow's Flame Volley and Rime Volley) */
  const ready = (list, [fits, ...rest] = need.any, held = null) => list.some((a) => !!a && fits(a) && !(held && rivalsOf(held.id).includes(a.id)) && (!rest.length || ready(list, rest, a)));
  /* (a shield piece two weapon types can start names both: Bannerman's Pavise, Sword and Shield or Javelin and Shield) */
  const bare = (s.slot === 'shield' && seats.filter((d) => ready(by(d))).length === 1) || (inHand && seats.length === 1), on = (ability, d) => (bare ? ability : t('item.sig_needs_on', { ability, weapon: t('item.sig_on_' + d) }));
  /* one line for a kind of ability, with its weapon when only one plays it; else each weapon's own abilities */
  const said = (ds) => {
    if (need.words) { const all = seats.filter((d) => ready(by(d))); return all.length === 1 ? on(need.words, all[0]) : need.words; }
    return ds.filter((d) => ready(by(d))).map((d) => on(by(d).filter(need.any[0]).map((a) => dec(a.n)).join(t('item.sig_or')), d)).join(', ');
  };
  const eq = hero && hero.equipment && hero.equipment.weapon ? hero.equipment : null;
  if (!eq) return { text: said(seats), short: false };
  const now = disciplineOf(wornRoleKey(eq, ITEMS)), then = inHand ? disciplineOf(wornRoleKey({ ...eq, weapon: base }, ITEMS)) : now;
  if (!ready(by(then))) return { text: said(seats), short: true };
  const needs = said([then]), up = then === now && Array.isArray(hero.bar) ? hero.bar.find(isUltimate) : null, lost = up ? lostTo(sid, up) : [];
  /* the Ultimate on the bar took what the rule needs, or starts the rule itself */
  if (lost.length) return { text: t('item.sig_replaced', { needs: lost.map((a) => dec(a.n)).join(t('item.sig_or')), ability: dec(ABILITIES[up].n) }), short: true, off: true };
  if (up && besideOf(s, up)) return { text: on(dec(ABILITIES[up].n), then), short: false };
  if (then !== now || !Array.isArray(hero.bar) || ready(hero.bar.map((x) => ABILITIES[moveOf(now, x)]))) return { text: needs, short: false };
  return { text: t('item.sig_off_bar', { needs }), short: true };
}

/* what its rule makes ready or raises: the moves its reacts name, the ones its next-cast status names, the free one that follows */
const movesOf = (s) => s.reacts.flatMap((r) => (r.do === 'ready' || r.do === 'reset' ? [r.move] : (r.do === 'boon' && STATUSES[r.status].castOf) || [])).concat(s.follows ? s.follows.move : []);

/**
 * A SIGNATURE'S ONE FIXED RULE in words (src/data/signatures.js `tip`), for the item `id` or the bag's `piece` whose Signature it is, or '' for
 * anything else. Its abilities are the ones `hero` ({ equipment, bar }, as signatureNeedOf takes it) plays: the one on the bar, else its weapon's
 * own. With no hero, or one whose weapon can't start it, every weapon type's are named, and a rule that names two sets of them says one
 * sentence a weapon, so no one reads an ability of one weapon as another's (Tyler 2026-12-26).
 */
export function signatureRuleOf(id, piece, hero) {
  const sid = signatureIdOf(id, piece), s = sid ? SIGNATURES[sid] : null;
  if (!s) return '';
  const base = s.slot !== 'weapon' ? null : (piece && ITEMS[piece.base] ? piece.base : (SIGNATURE_DROPS[sid] || {}).base) || null, own = s.tipFor || {}, targets = movesOf(s);
  const starts = (a) => startsRule(s, a), raised = (a) => targets.some((m) => isMove(a.id, m));
  const seats = (base ? typesInHand(base) : Object.keys(DISCIPLINES)).filter((d) => !s.move || playedBy(d).some(starts));
  const eq = hero && hero.equipment && hero.equipment.weapon ? hero.equipment : null;
  const now = eq && disciplineOf(wornRoleKey(eq, ITEMS)), then = eq && base ? disciplineOf(wornRoleKey({ ...eq, weapon: base }, ITEMS)) : now;
  const mine = seats.includes(then) ? then : null, bar = mine && mine === now && Array.isArray(hero.bar) ? hero.bar.map((x) => moveOf(now, x)) : [];
  const names = (ds, fits) => { const all = ds.flatMap(playedBy).filter(fits), on = all.filter((a) => bar.includes(a.id)); return [...new Set((on.length ? on : all).map((a) => a.n))]; };
  const put = (tip, ds) => (ds.length > 1 && tip.includes('{by}') && tip.includes('{move')
    ? ds.map((d) => t('item.sig_on_' + d) + ': ' + put(tip, [d])).join('. ')
    : fill(tip, { by: joinWords(names(ds, starts), 'or'), move: joinWords(names(ds, raised), 'or'), moves: joinWords(names(ds, raised)) }));
  /* beside the Ultimate that took its ability's place, what the rule does with that */
  const up = bar.find(isUltimate), beside = up ? besideOf(s, up) : null;
  if (beside) return fill(beside.tip, { by: ABILITIES[up].n, move: joinWords(names([mine], raised), 'or') });
  /* (a rule no ability starts is every weapon's, and a weapon's own sentence comes after it: Quarry Chain) */
  const first = (mine ? [mine] : seats).filter((d) => !s.move || !own[d]);
  return (first.length ? [put(s.tip, first)] : []).concat(Object.keys(own).filter((d) => !mine || d === mine).map((d) => put(own[d], [d]))).join('. ');
}

/** What a Signature's words ask of a hero: what it wears and its action bar, both the server's. */
export const playOf = (cs) => (cs ? { equipment: equipmentOf(cs), bar: barAbilities(cs) } : null);
/** What a found piece does, in one line, told to hero `cs`: its Signature's rule, or each Trait's ('' for a plain piece). */
export const ruleWords = (p, cs) => signatureRuleOf('', p, playOf(cs)) || traitRules(p).map((r) => r.text).filter(Boolean).join(' · ');

/** WHERE A SIGNATURE PIECE COMES FROM: its own home, never its base's drops (lane/sig-flame visual gate: the Barrow Knight's Blade said
    "Dropped by Barrow Pikeman", its base's, where its home is the Barrow Knight, muster_knight). "Dropped by Barrow Knight at The Muster Barrows", "The Hearth
    Chest"; '' for no Signature or one that drops nowhere (src/data/signatures.js SIGNATURE_DROPS). */
export function signatureSourceOf(piece) {
  const sid = piece && typeof piece.signature === 'string' && Object.hasOwn(SIGNATURE_DROPS, piece.signature) && Object.hasOwn(SIGNATURES, piece.signature) ? piece.signature : null;
  const d = sid ? SIGNATURE_DROPS[sid] : null, home = sid ? SIGNATURES[sid].home : null;
  if (!d || !home) return '';
  if (typeof d.chest === 'string') return CHESTS.great_hearth ? CHESTS.great_hearth.name : '';
  const mon = home.kind === 'monster' ? MONSTERS[home.id] : null;
  return mon ? droppedByWords([mon.name], huntName(d.ground)) : '';
}

/** Where it comes from, in plain words. */
export function sourcesOf(id, serverOffers) {
  const r = index().get(id);
  const out = [];
  /* The creatures a player can meet, and where: the catalogue keeps rows for monsters no open ground spawns, and
     "Dropped by" six of those sent a Bear Pelt hunter nowhere. A drop no open ground gives is not said at all (itemization audit
     2026-11-18 #10: "Dropped by creatures on grounds that aren't open yet" named a place nobody can go). */
  const drop = r && r.drops.length ? dropWhereWords(id) : '';
  if (drop) out.push(drop);
  if (r && r.from.length) out.push(fromWords(r.from));
  if (r && r.made.length) out.push(t('item.made_with', { skill: listWords(r.made.map(skillName)) }));
  if ((r && r.shop) || (serverOffers || []).some((o) => o.item === id)) out.push(t('item.sold_at_shop'));
  return out;
}

const fromWords = (skills) => skills.map((s) => t(s === 'farming' ? 'item.grown_with' : 'item.gathered_with', { skill: skillName(s) })).join('. ');

/** Where to get it in one line, for a row that says the hero is short (the Hallmark's gem); '' when the catalogue knows no way. */
export function whereToGet(id) {
  return wherePlaces(id).map((p) => p.words).join(' · ');
}

/** @typedef {{words: string, place: {kind: string, job?: string|null, trade?: string, item?: string, hunt?: string}|null}} ItemPlace  a line's words and the window it opens */

/**
 * Where to get it, for the row that says the player is short (the House's price, a job's input): the hero's own hands first, with the
 * Level ("Made with Woodcrafting 21"), a monster's drop only when no one can do it at Level 1. [{ words, place }], in its order. `place` is what the words name, for a link to open:
 * { kind: 'job', job } (a job recipe's row in the Work window), { kind: 'farm' }, { kind: 'shop', item },
 * { kind: 'hunt', hunt }. From the catalogue rows, so a new recipe or ground links itself.
 * @returns {ItemPlace[]}
 */
export function wherePlaces(id) {
  const r = index().get(id);
  if (!r) return [];
  /* "Made with Crafting 21", or no level at 1: [the row without a level, the row with one] */
  const leveled = (ids, skill) => (r.at[skill] > 1 ? t(ids[1], { skill: skillName(skill), level: r.at[skill] }) : t(ids[0], { skill: skillName(skill) }));
  const work = (trade) => ({ kind: 'job', job: r.row[trade] || null, trade });
  /* a crop is grown in the Farm's plots; a gathered good is a job too (its trade's row) */
  const farmed = (s) => s === 'farming' && !r.row[s];
  /** @type {ItemPlace[]} */ const out = [...new Set(r.from)].map((s) => (farmed(s) ? { words: leveled(['item.grown_with', 'item.grown_with_level'], s), place: { kind: 'farm' } }
    : { words: leveled(['item.gathered_with', 'item.gathered_with_level'], s), place: work(s) }))
    .concat([...new Set(r.made)].map((s) => ({ words: leveled(['item.made_with', 'item.made_with_level'], s), place: work(s) })));
  if (r.shop) out.push({ words: t('item.sold_at_shop'), place: { kind: 'shop', item: id } });
  const easy = r.shop || Object.values(r.at).some((lv) => lv <= 1);
  const drop = !easy && r.drops.length ? dropWhereWords(id) : '';
  if (drop) out.push({ words: drop, place: dropPlaceOf(id) });
  return out;
}

/**
 * WHAT SPENDS IT, by place, for the bag's picked line to link (Tyler 2026-11-08: "there should be a direct line to click"):
 * [{ words, place }]: each skill whose recipes take it ("Used in Crafting", its lowest such row), the House, Tempering, the Farm
 * for a seed. From the same rows as usesOf.
 * @returns {ItemPlace[]}
 */
export function usePlaces(id) {
  const r = index().get(id);
  /** @type {ItemPlace[]} */ const out = [];
  const bySkill = new Map();
  for (const [skill, , , recipe, req] of (r && r.inputOf) || []) {
    const had = bySkill.get(skill);
    if (!had || req < had.req) bySkill.set(skill, { recipe, req });
  }
  for (const [skill, b] of bySkill) out.push({ words: t('item.way_used_in', { place: skillName(skill) }), place: { kind: 'job', job: b.recipe, trade: skill } });
  if (houseSpends(id)) out.push({ words: t('item.way_used_in', { place: t('item.place_house') }), place: { kind: 'house' } });
  if (temperSpends(id)) out.push({ words: t('item.way_used_in', { place: t('item.place_tempering') }), place: { kind: 'temper' } });
  if (benchSpends(id)) out.push({ words: t('item.way_used_in', { place: t('item.place_bench') }), place: { kind: 'job' } });
  if ((ITEMS[id] || {}).seed) out.push({ words: t('item.plant_it'), place: { kind: 'farm' } });
  return out;
}

/** The perks a piece carries, by name ("Keen"), '' for none: the Shop's row and Next buy. */
export const perkNames = (id) => Object.keys((ITEMS[id] || {}).jewelPerks || {}).map((k) => JEWEL_PERKS[k].name).join(', ');

/** A tool's one job, in numbers from its row (the engine's own: core/tools.js): "Woodcutting 10% faster, 4% more XP, 4% extra yield". */
export function toolEffect(id) {
  const it = ITEMS[id];
  if (!it || it.type !== 'tool') return '';
  const pc = (v) => Math.round(v * 100) + '%';
  return t('item.tool_effect', { skill: skillName(it.toolSkill), speed: pc(toolSpeed(it)), xp: pc(toolXpB(it)), extra: pc(toolDouble(it)) });
}


/**
 * Who won't buy what the bench makes, said before it is made (panel 2026-11-01: 12,000 runes and 2,400 arrows with no buyer and no
 * word). From the row the server's bid and the market's rule read (book value, the start kit), so a repriced item says so by itself:
 * '' when both the shop and the Weighhouse take it.
 */
export function saleWords(id) {
  const it = ITEMS[id] || DRINK_ITEMS[id];
  if (!it) return '';
  if (!(Number(it.v) > 0) || it.bop) return t('item.own_use');
  /* the kit's own food has no bid at the Shop either (vendorPriceOf), so it never says the Shop takes it */
  return isStartKit(id) ? t(it.heals > 0 ? 'item.own_use' : 'item.kit_unlisted') : '';
}

/* THE PIECE ON THIS GROUND (lane/a-honest-lines 2026-11-16, re-landed by lane/a-honesty-rescue): a unique can read worse than the ladder's
   piece on paper and still win on its ground, by its bane or its resistance. So the card says it, against the ground's own monsters, through
   the engine's own readers: a monster's kind is bane.js classOfMonster (what combat.js reads), the bane its clamped baneMultFor, an element
   the one a monster's spell lands with (monster-spells.js castsOf, the spells the engine plays now; a mend strikes nobody) and the
   resistance the row's resistPm as core/elements.js resistProfile keeps it. ELEMENTS ONLY: a spell carries an element or none (a swing), so a
   physical resistance meets no spell's element here, and its stat line already says it for every ground alike. Generic: any row carrying
   `bane` or `resistPm` gets it, with no code. */
const groundMonsters = (g) => [...monstersOn(g)].filter((m) => Object.prototype.hasOwnProperty.call(MONSTERS, m) && MONSTERS[m]);
const monsterNames = (ids, all) => (ids.length === all.length && all.length > 1 ? t('item.ground_every') : listWords(ids.map((m) => MONSTERS[m].name || m), ids.length <= 6 ? 6 : 4));
const pctOf = (pm) => dec(pm % 10 ? (pm / 10).toFixed(1) : pm / 10);

/** What item `id` does on the ground of hunt `hunt`, from that ground's monsters: { ground, lines } (the ground's name and one line
    for each bane and each resisted element that meets a monster there), or null when it does nothing special there or either is unknown.
    `items`: the catalogue (a test hands a planted row in a copy). */
export function groundEdgeWords(id, hunt, items = ITEMS) {
  const it = items && Object.prototype.hasOwnProperty.call(items, id) ? items[id] : null;
  const g = it && typeof hunt === 'string' ? groundOfHunt(hunt) : null;
  if (!g || !(it.bane || it.resistPm)) return null;
  const ms = groundMonsters(g), lines = [];
  /* the bane: one line per strength (a row may name two kinds), the monsters it bites */
  const ix = baneIndex({ piece: id }, items), byMult = new Map();
  for (const m of ms) { const k = baneMultFor(classOfMonster(MONSTERS[m]), ix); if (k > 1) byMult.set(k, [...(byMult.get(k) || []), m]); }
  for (const [k, hit] of byMult) lines.push(t('item.ground_bane', { names: monsterNames(hit, ms), pct: onScale(g.hunt) ? banePctOf(k) : Math.round((k - 1) * 100) }));
  /* the resistance: each element it takes off, against the monsters whose spells land with it */
  for (const [e, pm] of Object.entries(resistProfile(it.resistPm) || {})) {
    const hit = ms.filter((m) => castsOf(MONSTERS[m]).some((s) => { const r = spellRow(s); return !!r && !mends(r) && r.element === e; }));
    if (hit.length && pm > 0) lines.push(t('item.ground_resist', { names: monsterNames(hit, ms), pct: pctOf(pm), element: t('monster.el_' + e) }));
  }
  return lines.length ? { ground: huntName(g.hunt), lines } : null;
}

/** A sale's rare finds by name, for its confirmation ("Sell 7 stacks?" hid 3 Alpha Fang worth 1,350 of 2,054 gp, newcomer panel 2026-11-01), or ''. `lines`: { item, qty }. */
export function rareSaleWords(lines) {
  const rare = (lines || []).filter((l) => isRareItem(l.item) || isSuperRare(l.item)).map((l) => t('item.qty_item', { qty: whole(l.qty), item: itemNameFor(l.item, l.qty) }));
  return rare.length ? t('item.sells_rares', { items: listWords(rare) }) : '';
}

/* "A", "A, and B", "A, B, and C". */
const jobListWords = (a) => (a.length <= 1 ? a.join('') : t('shell.and_2', { x: a.slice(0, -1).join(', '), a: a[a.length - 1] }));

/** What it is for, in plain words. */
export function usesOf(id) {
  /* a Signature (no catalogue row) is worn, never shop stock: its slot, not "Shop won't buy it" (visual read 2026-11-26) */
  if (!ITEMS[id] && Object.hasOwn(SIGNATURES, id)) {
    const meta = EQUIP_SLOT_META[SIGNATURES[id].slot];
    return [t('item.worn_in', { slot: ((meta && meta.label) || SIGNATURES[id].slot).toLowerCase() })];
  }
  const it = ITEMS[id] || {};
  const r = index().get(id);
  const out = [];
  if (r && r.inputOf.length) {
    const bySkill = new Map();
    for (const [skill, outId, job] of r.inputOf) {
      if (!bySkill.has(skill)) bySkill.set(skill, { items: [], jobs: [] });
      const b = bySkill.get(skill);
      if (job) { if (!b.jobs.includes(job)) b.jobs.push(job); } else b.items.push(itemName(outId));
    }
    /* a job's name holds its own "and" ("Set a Road Carnelian in a Banded Signet"), so a list with one takes a comma before its last */
    for (const [skill, b] of bySkill) out.push(t('item.used_in', { skill: skillName(skill), items: b.jobs.length ? jobListWords([...new Set(b.items)].concat(b.jobs)) : listWords(b.items) }));
  }
  const k = kindOf(id);
  if (k === 'gear') out.push(t('item.worn_in', { slot: ((EQUIP_SLOT_META[it.slot] && EQUIP_SLOT_META[it.slot].label) || it.slot).toLowerCase() }));
  if (k === 'ammo') out.push(ammoUse(id, it));
  if (k === 'food') out.push(t('item.eat_heals', { heals: it.heals }));
  if (k === 'drink') out.push(t('item.drink_restores', { mana: DRINK_ITEMS[id].mana }));
  /* The company flame's Remains (bones and what is left of a monster): where they burn, never "sell it" (ruling 2026-10-14, Brannoc
     10-22). The stoke rule and the Hearth panel's Burn spend them (src/data/inner-flame.js REMAINS; the fuel runs retired 2026-12-05). */
  if (isRemains(id)) out.push(t('item.burn_remains'));
  /* A named fuel: a burst of the company's Inner Flame (1155: no old skill XP, no Level asked), and the square's fire takes its
     colour for everyone */
  const named = namedFuelOf(id);
  if (named) out.push(t('item.burn_flame', { flame: FLAMES[named.flame].words }));
  /* Raw food that cooks (playtest 10-22: Raw Wolf Meat read as 1 gp loot): its Cooking job, the bag's Cook opens it. */
  const cook = cookOf(id);
  if (cook) out.push(t('item.cook_it', { skill: skillName(cook.trade), level: cook.R }));
  if (it.seed) out.push(t('item.plant_it'));
  /* a ground's sealed cache is opened in town for a fee, one of its offers kept (inventory/cache.js), never only "sell it" */
  if (cacheGroundOf(id)) out.push(t('item.cache_open', { count: CACHE.offers }));
  /* A training item (src/data/training.js): opened in the Training window into the hero's hours for its skill, never "sell it" */
  if (it.type === 'training' && it.training) out.push(t('item.train_open', { hours: it.training.hours, skill: skillName(it.training.skill) }));
  /* An outfit's bundle (chests.js CHEST_OUTFITS): used once, the hero owns the outfit for good, never "sell it" (QA gate 2026-11-17) */
  if (it.type === 'outfit_bundle' && typeof it.outfit === 'string' && Object.hasOwn(OUTFIT_ROWS, it.outfit)) out.push(t('item.outfit_unlocks', { outfit: OUTFIT_ROWS[it.outfit].label }));
  if (houseSpends(id)) out.push(t('item.house_asks'));
  if (temperSpends(id)) out.push(t('item.temper_asks'));
  if (carrySpends(id)) out.push(t('item.carry_asks'));
  if (benchSpends(id)) out.push(t('item.bench_asks'));
  const trade = it.tag === 'tool' && Object.keys(TRADES).find((k) => toolItemOf(k) === id), fit = it.tag === 'tool' && fitOf(id), hours = hoursWords(WORK_TOOL.madeHours * 3600000);
  if (trade) out.push(t('item.tool_use', { skill: TRADES[trade].name, hours }));
  if (fit) out.push(t('item.fit_use', { effect: fitEffect(WORK_FITS[fit]), hours }));
  /* a made imbuement goes on its kind's slot in town and lasts its hunted hours (21-flame-temper-imbue-loot.md 3.2), never "sell it" */
  const imb = imbueOfItem(id);
  if (imb) out.push(t('item.imbue_use', { slot: slotLabel(imbueSlotOf(imb)), hours: imbueHours() }));
  /* a boss's piece adds hours to an imbuement of its own tier (hr_imbue_extend) */
  const tier = EXTEND_TIERS.findIndex((l) => l.includes(id));
  if (tier >= 0) out.push(t('item.imbue_more', { n: IMBUE.extendPieces, hours: IMBUE.extendHours, tier: 'I'.repeat(tier + 1), name: itemName(imbueItemOf('might_' + (tier + 1))) }));
  /* a drop kept for a recipe not built yet: never told to sell it */
  if (!out.length && KEPT_PARTS.includes(id)) out.push(t('item.kept_part'));
  /* The last word only where it is true: the shop bids on what has a book value (catalogue.js vendorPriceOf). */
  if (!out.length) out.push(Number(it.v) > 0 ? t('item.sell_it') : t('item.keep_only'));
  return out;
}

/* the fitting item `id` is (src/data/trades.js WORK_FITS), or undefined */
const fitOf = (id) => Object.keys(WORK_FITS).find((k) => fitItemOf(k) === id);

/** What a fitting does, from its row (the server's, or src/data/trades.js WORK_FITS): "+10% speed". Pure. */
export function fitEffect(f) {
  const pct = (pm) => whole(Math.round(pm / 10));
  return listWords([f.pacePm > 1000 && t('work.bench_speed', { pct: pct(f.pacePm - 1000) }), f.yieldPm > 0 && t('work.fit_success', { pct: pct(f.yieldPm) }),
    f.xpPm > 1000 && t('work.fit_xp', { pct: pct(f.xpPm - 1000) })].filter(Boolean));
}

/* What fills the ammo slot does three different jobs, told apart by the skill its row asks for (a loop in the test holds every row). */
function ammoUse(id, it) {
  if (/_rune$/.test(id)) return t('item.ammo_rune');
  const per = Number(it.ammoPerShot) || 0;
  if (it.reqSkill === 'melee') return t('item.ammo_whetstone', { swings: Math.round(1 / per) });
  return per > 0 ? t('item.ammo_shot_' + it.firedBy) : t('item.ammo_endless_' + it.firedBy);
}

/**
 * A requirement in words, from what it names and the server's number (null: not known yet):
 * "Requires Level 30, now 28", "Requires Magic 20, now 14". Every piece of gear names the hero's Level
 * (gear-tiers.js LEVEL_REQ, Tyler 2026-10-24); a supply names its skill.
 */
export function needWords(req, lv, have) {
  const level = req === LEVEL_REQ;
  const known = Number.isInteger(have);
  return level ? t(known ? 'item.need_level_have' : 'item.need_level', known ? { level: lv, have } : { level: lv })
    : t(known ? 'item.need_skill_have' : 'item.need_skill', known ? { skill: skillName(req), level: lv, have } : { skill: skillName(req), level: lv });
}

/**
 * The server's number a requirement reads, or null when the server has not said: the hero's Level for gear
 * (LEVEL_REQ), else that skill's level from the server's skills section. The ONE reader of "what do I have"
 * for a requirement (the tooltip, the gear gate, the refusal words and Equip upgrades all ask it).
 */
export { reqHave };

/**
 * The item's requirement in words, against the server's numbers when they are known (`skills`: the server's skills
 * section, `level`: the hero's Level): { text, brief (what it asks alone), short (below it) }, or null when it has none.
 */
export function needOf(id, skills, level) {
  const it = ITEMS[id];
  if (!it || !it.reqSkill || !(it.reqLv > 1)) return null;
  const have = reqHave(it.reqSkill, skills, level);
  return { text: needWords(it.reqSkill, it.reqLv, have), brief: needWords(it.reqSkill, it.reqLv, null), short: have !== null && have < it.reqLv };
}

/** The same for an imbuement (src/shell/imbue-words.js): the Level it is worn from. */
export function imbueNeed(imb, level) {
  const from = imbueWornFrom(imb);
  return from > 1 ? { text: needWords(LEVEL_REQ, from, level), short: !!imbueShort(imb, level) } : null;
}

/** needOf when the hero is under the requirement, else null: nothing is claimed before the server has sent the number. */
export function shortOf(id, skills, level) {
  const need = needOf(id, skills, level);
  return need && need.short ? need : null;
}

/** The perks a PLAIN crafted piece can come out with when a gem is set in it at its bench (src/data/jewelry.js perksFor: its slot's
    pool the engine plays), as names; [] for any other item (a graded piece shows its own perks). The 140 notes said what Fine Fang Studs
    do and the plain card said only its crit (post-140 audit C11): the card now names what the piece can become, from the bench's table. */
export function possiblePerksOf(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(JEWEL_PIECES, id) ? perksFor(id).map((p) => JEWEL_PERKS[p].name) : [];
}

/** The item's description line, or ''. */
export function flavourOf(id) {
  return flavourLine(id) || DRINK_DESC[id] || '';
}
