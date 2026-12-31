// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/action-iron/facts.js — WHAT AN ACTION DOES, AS LABELS AND VALUES (Configure Action, ?ui=iron; the owner's leftover screens, 2026-12-22).
//
// The row under the pointer, else the pick: what an ability does in words, its targets, what a cast lands for this hero (../../cast-facts.js castOf, the engine's version of
// its rune), its cost and what it needs; a food or drink against the pick, and what is wasted at the slot's own share; ammunition and where it comes from.
// A spell's runes stand under it: which carried tiers it uses, and what follows when they run out (../../rune-supply.js, the engine's rule).
// Every number is a catalogue row's or the server's; nothing here gates or sends.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/ability.js';
import '../../../data/text/late/configure.js';
import '../../../data/text/late/ironhud.js';
import { ABILITIES, abilitySkill, areaSpec, heals, landsBlow, learnedMove, partyOnly, shells, versionOf } from '../../../data/abilities.js';
import { ATTACK_KINDS } from '../../../data/condition-metrics.js';
import { CONSUMABLE_RULES } from '../../../data/consumables.js';
import { ITEMS } from '../../../data/items.js';
import { dec } from '../../../data/lang.js';
import { RUNE_FAMILIES, runeTierOf, versionLevel } from '../../../data/runes.js';
import { BASIC_EFFECT_SHARE, BASIC_INDEX, sheafOfStore } from '../../../data/supply-basics.js';
import { runeSupplyOf } from '../../../core/hunt/conditions.js';
import { IK } from '../../../render/iron-kit.js';
import { gold, whole, MINUS } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { abilitySub, hintHtml, saysHtml, statusRows } from '../../ability-says.js';
import { treeNeed, weaponsFor } from '../../action-facts.js';
import { storeChoices } from '../../bar-draft.js';
import { castOf } from '../../cast-facts.js';
import { perkFacts } from '../../supply-says.js';
import { runeTiers, withSupply } from '../../rune-supply.js';
import { effectRows, landsWords } from '../../widgets/iron-slots.js';
import { splitOf } from '../../widgets/iron-supplies.js';
import { itemIconHtml, itemName, skillName } from '../../widgets/bits.js';

const secs = (ms) => dec(ms % 1000 ? (ms / 1000).toFixed(1) : ms / 1000);
const during = (ms) => t('ironhud.secs', { n: secs(ms) });
const row = (k, v, o) => IK.row(t(k), v, o);

/* ── AN ABILITY ── */

/* who a cast reaches, from its row and the engine's own shape (abilities.js areaSpec) */
function targetsOf(r) {
  const s = areaSpec(r);
  if (s && s.shape === 'line') return t('configure.to_line', { n: s.len });
  if (s && s.shape === 'ring') return s.r > 1 ? t('configure.to_within', { n: s.r }) : r.maxHits ? t('configure.to_adjacent_max', { n: r.maxHits }) : t('configure.to_adjacent');
  if (s) return t('configure.to_area', { n: s.n });
  if (r.spreads) return t('configure.to_area', { n: 2 * r.spreads + 1 });   // what its Targets Hit counts (conditions.js spreadAim)
  return r.target === 'taunt' ? t('configure.to_near') : r.target === 'self' ? t('configure.to_self') : r.target === 'ally' ? t('configure.to_ally') : r.target === 'party' ? t('configure.to_party', { n: r.radius }) : t('configure.to_one');
}
const landsLabel = (r) => (landsBlow(r) ? 'ironhud.damage' : shells(r) ? 'ironhud.shield' : 'ironhud.healing');

/** How much more the carried rune `own` lands than the Shop's rune `shop` in the spell `a`, in whole percent (33; under 0 when the Shop's lands more), by the
    engine's own version steps and Shop share. `shop` left out: the Shop's of the same tier. Null for a spell whose runes change no amount, or no rune to compare. */
function craftedGain(a, own, shop = null) {
  const row = ABILITIES[a.id], tier = runeTierOf(ITEMS[own]), basic = shop === null ? null : BASIC_INDEX[shop], at = shop === null ? tier : basic ? runeTierOf(ITEMS[basic.partner]) : 0;
  if (!row || !row.rune || !(landsBlow(row) || heals(row) || shells(row)) || !tier || !at) return null;
  return Math.round((versionOf(row, tier).outPm * 100) / (versionOf(row, at).outPm * BASIC_EFFECT_SHARE) - 100);
}
/** What a Save takes off the bar for this one, over everything else it says, so it is read before any scroll: for the pick all of it (`gone`, names),
 *  for a row under the pointer the other of its pair. */
const replacesHtml = (p, gone) => { const who = gone.length ? gone.join(', ') : p.replaces ? p.rival : ''; return who ? row('configure.replaces', who, { tone: 'gold' }) : ''; };
/** An ability's rows. `a`: the action as it would cast (the pick's own runes); `c`: the server's { bag, store, skills, set }; `p`: { pick, alone, shares (the ability it shares a cooldown with, or ''), rival (the other of its pair, or ''), replaces (does a Save take that one off the bar?) }. */
function abilityRows(a, c, p) {
  const k = castOf(a, c);
  if (!k) return '';
  const r = k.row, role = c.set ? c.set.role : null, disc = c.set ? c.set.discipline : null, skill = skillName(abilitySkill(r)), lands = landsWords(k);
  const fits = r.universal || (disc && r.disciplines.includes(disc)), short = r.unlock && k.level !== null && k.level < r.unlock, party = partyOnly(r, role), fam = r.rune ? runeSupplyOf(a).family : null;
  /* how hard it hits, the wait and the cost come first: on a small laptop they are read under the sentence before any scroll */
  return (lands ? row(landsLabel(r), lands) : '') + row('ironhud.cooldown', during(r.cdMs)) + row('ironhud.mana_cost', k.mana > 0 ? whole(k.mana) : t('ironhud.none'))
    + (fits ? '' : row('configure.weapon', weaponsFor(r), { tone: 'loss' }))
    + (short ? row('configure.unlocked', t('configure.at_level', { skill, level: r.unlock }), { tone: 'loss' }) : '')
    + (r.tree ? row('configure.unlocked', treeNeed(r), learnedMove(r.id, c.trees) === r.id ? {} : { tone: 'loss' }) : '')
    + effectRows(k) + statusRows(r, k.version)
    + row('configure.targets', targetsOf(r))
    + (r.ammo > 0 ? row('ironhud.ammo_used', t('configure.per_cast', { n: r.ammo })) : '')
    + (fam && !p.pick ? row('ironhud.rune', RUNE_FAMILIES[fam].label) : '')
    + (fits && r.unlock && !short ? row('configure.unlocked', t('configure.at_level', { skill, level: r.unlock })) : '')
    + (party ? row('ironhud.party_only', t('ironhud.yes'), p.alone ? { tone: 'loss' } : {}) : '')
    + (p.rival && !p.replaces ? row('configure.exclusive', p.rival) : '')
    + (r.tree ? row('ability.ultimates', t('ability.one_a_hero')) : '')
    + (p.quiet || []).map((n) => IK.row(n, t('configure.sig_quiets'), { tone: 'loss' })).join('')
    + (p.shares ? row('ironhud.shared_cooldown', p.shares, { tone: 'gold' }) : '');
}

/* ── FOOD, DRINK, AMMUNITION ── */

/* a value and how far it stands from the pick's: better is green, worse red */
function against(value, a, b, unit, moreIsBetter) {
  const d = b === null || b === undefined || a === null ? 0 : Math.round((a - b) * 10) / 10;
  return esc(value) + (d ? ' <i class="is-' + ((d > 0) === moreIsBetter ? 'gain' : 'loss') + '">' + (d > 0 ? '+' : MINUS) + esc(unit(Math.abs(d))) + '</i>' : '');
}
/* a crafted supply's own effect (../../supply-says.js); the Shop's has none */
const perkHtml = (id) => perkFacts(id).map(([k, v]) => IK.row(k, v)).join('');
/* what of a supply lies in Storage, under how many the hero can use in all */
const storedRow = (id, c) => { const n = ((c.bank || []).find((x) => x.id === id) || { qty: 0 }).qty; return n > 0 ? row('hud.ir_stored', whole(n), { sub: true }) : ''; };
/** `c`: page.js facts. `r`, `picked`: ../../action-table.js rows. `share`: the slot's own "Health below N%", or null; `max`: the hero's full Health or Mana. */
function supplyRows(r, c, picked, share, max) {
  const food = r.kind === 'food', stat = t(food ? 'hud.hp' : 'hud.mana'), cmp = picked && picked !== r && picked.kind === r.kind ? picked : null, html = { html: true };
  const s = r.amount > 0 ? splitOf(r.amount) : null, waste = s && share !== null && max > 0 ? r.amount - Math.round((max * (100 - share)) / 100) : 0;
  return (cmp ? IK.sec(t('configure.compared_to', { name: cmp.name })) : '')
    + row('ironhud.restores', against(t('configure.of_stat', { n: r.amount === null ? '—' : whole(r.amount), what: stat }), r.amount, cmp && cmp.amount, whole, true), html)
    + (s ? row('ironhud.at_once', whole(s.now), { sub: true }) + IK.row(t('ironhud.over_time', { secs: secs(CONSUMABLE_RULES.overTimeMs) }), whole(s.rest), { sub: true }) : '')
    + (r.store ? row('perk.effect', t('ironhud.none')) : perkHtml(r.action.id))
    + (r.price !== null ? row('ironhud.shop_price', against(t('ironhud.price_each', { price: gold(r.price) }), r.price, cmp && cmp.price, gold, false), html) : '')
    + (r.per !== null ? IK.row(t('ironhud.per_hundred', { what: stat }), against(t('configure.gp', { n: dec((r.per * 100).toFixed(1)) }), r.per * 100, cmp && cmp.per !== null ? cmp.per * 100 : null, (n) => t('configure.gp', { n: dec(n) }), false), html) : '')
    + (r.store ? '' : row('ironhud.can_use', whole(r.carry || 0), r.carry > 0 ? {} : { tone: 'loss' }) + storedRow(r.action.id, c))
    + row('ironhud.shared_cooldown', during(CONSUMABLE_RULES.laneMs))
    + (waste > 0 ? IK.row(t('configure.wasted', { pct: share }), t('configure.of_stat', { n: whole(waste), what: stat }), { tone: 'gold' }) : '');
}
function ammoRows(r, c) {
  if (Object.hasOwn(ATTACK_KINDS, r.action.id)) return (c.worn ? row('ironhud.worn', itemName(c.worn)) : row('ironhud.worn', t('ironhud.none'), { tone: 'loss' })) + row('configure.used', t('configure.used_last'));
  const shop = (c.store || []).find((x) => x.partner === r.action.id);
  return (r.need ? row('configure.requires', r.need, { tone: 'loss' }) : '')
    + (r.amount ? row('ironhud.damage', '+' + r.amount) : '') + perkHtml(r.action.id) + row('ironhud.spent', t(r.free ? 'ironhud.never_spent' : 'ironhud.per_shot'))
    + row('ironhud.can_use', r.carry > 0 ? whole(r.carry) : t('ironhud.none')) + storedRow(r.action.id, c)
    + (r.free ? '' : (shop ? row('ironhud.shop_price', t('ironhud.price_shots', { price: gold(shop.price), n: sheafOfStore(shop) })) : '') + row('ironhud.used_first', t('configure.own_then_shop')));
}

/* ── THE HEAD AND THE ROWS ── */

const GLOWS = Object.freeze({ ember: 'fire', frost: 'frost', poison: 'leaf', bleed: 'blood', chill: 'frost' });
/** What the pane shows of row `r` (null: an empty slot): { name, sub, glow, html }. `q`: page.js read's; `pick`: is it the slot's own pick? */
export function factsHtml(q, r, pick) {
  if (!r) return { name: t('ironhud.slot_empty'), sub: '', glow: '', html: row('configure.available', whole(q.open)) };
  const id = r.action.id;
  if (r.kind === 'spells') {
    const a = ABILITIES[id];
    return { name: r.name, sub: abilitySub(id), glow: GLOWS[a.element] || GLOWS[a.status] || (a.lane === 'heal' ? 'leaf' : shells(a) ? 'frost' : ''),
      html: replacesHtml(q.rivalOf(id), (pick && q.gone) || []) + saysHtml(id, 'cfa-says', (kw) => ' tabindex="0" data-hs-act="cfg-tip" data-tip="kw.' + kw + '"') + abilityRows(q.actionOf(r), q.facts, { pick, alone: q.alone, shares: pick ? q.shares : '', quiet: q.quietOf(id), ...q.rivalOf(id) }) + hintHtml(id) };
  }
  if (r.kind === 'ammo') return { name: Object.hasOwn(ATTACK_KINDS, id) ? t('configure.equipped_ammo') : r.name, sub: t('ironhud.ammo_used'), glow: '', html: ammoRows(r, q.facts) };
  return { name: r.name, sub: t(r.kind === 'food' ? 'hud.food' : 'hud.drink'), glow: r.kind === 'drink' ? 'frost' : '', html: supplyRows(r, q.facts, q.picked, q.share(r.kind), r.kind === 'food' ? q.vitals.hpMax : q.vitals.manaMax) };
}

/* ── A SPELL'S RUNES ── */

const lv = (n) => t('configure.lv', { n });
const runeCell = (ctx, x, id, attr, on, dim, off, words, name) => '<button type="button" class="ik-sock cfa-rune' + (on ? ' is-on' : '') + (dim ? ' is-dim' : '') + '" data-hs-act="cfg" data-x="' + x + '" ' + attr + '="' + id + '" data-focus="' + x + '.' + id + '" data-tip="' + x + '.' + id + '" aria-pressed="' + on + '"'
  + (off ? ' aria-disabled="true"' : '') + ' aria-label="' + esc(name + ', ' + words) + '">' + itemIconHtml(ctx.glyphs, id) + '<small>' + esc(words) + '</small></button>';

/** The two rows of tiers of the pick's spell, or '' for one that spends no rune. */
export function runesHtml(ctx, a, c) {
  const sup = runeSupplyOf(a);
  if (!sup) return '';
  const skill = abilitySkill(ABILITIES[a.id]), gain = craftedGain(a, sup.runes[0]), own = IK.sec(t('configure.runes_own'));
  return (gain > 0 ? '<div class="cfa-out">' + own + '<small class="cfa-gain">' + esc(t('configure.over_shop', { stat: t(landsLabel(ABILITIES[a.id])), pct: gain })) + '</small></div>' : own) + '<div class="cfa-tiers">'
    + runeTiers(a, c.bag, c.skills).map((r) => runeCell(ctx, 'rune', r.id, 'data-rune', r.ticked, r.locked || !(r.have > 0), false, r.locked ? lv(r.level) : whole(r.have), r.name)).join('') + '</div>'
    + '<div class="cfa-out">' + IK.sec(t('configure.runes_out'))
    /* the hunt can only end on a carried rune (the server refuses it with none in use) */
    + IK.btn(t('configure.leave'), { act: 'cfg', link: true, sel: sup.onEmpty === 'leave', cls: 'cfa-leave', attrs: { 'data-x': 'leave', 'data-focus': 'leave', 'data-tip': 'leave', 'aria-pressed': sup.onEmpty === 'leave' ? null : 'false', 'aria-disabled': sup.own.length ? null : 'true' } })
    + '</div><div class="cfa-tiers">'
    + storeChoices(a, c.store, c.skills).map((r) => runeCell(ctx, 'store', r.id, 'data-store', sup.onEmpty === 'store' && sup.store === r.id, r.short, r.short, r.short ? lv(versionLevel(r.tier, skill)) : gold(r.price), r.name)).join('') + '</div>';
}
/** A tier's tooltip: what one cast of it lands and costs. `shop`: the shop's, else the carried. */
export function runeTip(a, c, id, shop) {
  const k = castOf(withSupply({ type: a.type, id: a.id, own: [id] }, shop ? { store: id } : { onEmpty: 'leave' }, c.store), { ...c, bag: shop ? [] : [{ id, qty: 1 }], skills: null, set: null });
  const x = shop ? storeChoices(a, c.store, c.skills).find((r) => r.id === id) : runeTiers(a, c.bag, c.skills).find((r) => r.id === id);
  if (!k || !x) return '';
  const lands = landsWords(k), need = x.short || x.locked ? row('configure.requires', x.needs, { tone: 'loss' }) : '';
  /* a carried rune against the Shop's the spell buys when it runs out: a lower tier of one's own can land more than a higher one of the Shop's */
  const buys = shop ? null : runeSupplyOf(a).store, gain = buys ? craftedGain(a, id, buys) : null;
  const over = gain === null ? '' : IK.row(t('configure.compared_to', { name: itemName(buys) }), gain ? (gain > 0 ? '+' : MINUS) + Math.abs(gain) + '%' : '0%', gain ? { tone: gain > 0 ? 'gain' : 'loss' } : {});
  return IK.tip({ name: x.name, sub: t('ironhud.rune') }, need + (lands ? row(landsLabel(k.row), lands) : '') + over + row('ironhud.mana_cost', whole(k.mana)),
    shop ? row('ironhud.shop_price', t('ironhud.price_uses', { price: gold(x.price), n: sheafOfStore((c.store || []).find((r) => r.id === id)) }))
      : row('ironhud.can_use', whole(x.have), x.have > 0 ? {} : { tone: 'loss' }) + storedRow(id, c) + row('configure.in_use', t(x.ticked ? 'configure.yes_when' : 'configure.no')));
}
