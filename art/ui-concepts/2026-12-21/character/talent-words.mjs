/* What each talent, vow and Trait does, in player words, built from the numbers the combat engine reads (never retyped).
   Used by gen-talents.mjs. Read only on src/. `on` a fact the engine applies; `idle` one it carries but never applies today. */
const src = new URL('../../../../src/', import.meta.url).href;
const D = await import(src + 'data/talents.js'), C = await import(src + 'core/talents.js'), R = await import(src + 'core/hunt/talent-rows.js');
const { ABILITIES: A, DISCIPLINE_IDS } = await import(src + 'data/abilities.js'), { STATUSES: ST } = await import(src + 'data/statuses.js');
const { DANGER } = await import(src + 'data/danger.js'), { GEAR_STEPS, TRAITS } = await import(src + 'data/gear-steps.js');
const { stepsOf, ratioOf } = await import(src + 'core/hunt/amount.js'), { ramp } = await import(src + 'data/power-ledger.js'), { CHALLENGE } = await import(src + 'data/hunt-roles.js');

const n1 = (v) => String(Math.round(Math.abs(v) * 10) / 10), pc = (pm) => n1(pm / 10) + '%', s = (ms) => { const v = n1(ms / 1000); return v + (v === '1' ? ' second' : ' seconds'); };
/* a mark, a slow and a weakening are power steps in a hunt, each held to one tier (amount.js blowAmount): the percent a blow really moves */
const held = (mult) => ratioOf(Math.min(GEAR_STEPS.conditionalStepsMax, stepsOf(mult)));
export const MORE = (pm) => Math.round((held(1 + pm / 1000) - 1) * 100) + '%', LESS = (pm) => Math.round((1 - 1 / held(1 + pm / 1000)) * 100) + '%';
const heals = (a) => a.healPm || a.healHpPm, shells = (a) => a.shieldPm, area = (a) => ['area', 'ring', 'line'].includes(a.target);
const poss = (n) => n + (/s$/.test(n) ? '\u2019' : '\u2019s'), nm = (m) => A[m].n.replace("'", '\u2019');

/* one status on `who`, for `ms` */
export function status(id, ms, who, many) {
  const st = ST[id], t = ms || st.durationMs, v = (a, b) => (many ? a : b);
  if (st.takenPm > 0) return `${who} ${v('take', 'takes')} ${MORE(st.takenPm)} more damage for ${s(t)}.`;
  if (st.slowPm) return `${who} ${v('deal', 'deals')} ${LESS(st.slowPm)} less damage for ${s(t)}.`;
  if (st.dealtPm < 0) return `${who} ${v('deal', 'deals')} ${pc(-st.dealtPm)} less damage for ${s(t)}.`;
  if (st.armorPm) return `${who} ${v('lose', 'loses')} ${pc(-st.armorPm)} of ${v('their', 'its')} armor for ${s(t)}.`;
  if (st.silence) return `${who} cannot start a spell for ${s(t)}.`;
  if (id === 'bleed') return `${who} ${v('gain', 'gains')} 1 stack of Bleed for ${s(t)}.`;
  throw new Error('no words for status ' + id);
}
const WHEN = { party: 'while in a party', solo: 'while hunting alone', near_fall: 'while at low health', shielded: 'while shielded', taunting: 'while taunting' };
const whenOf = (w) => { if (!w) return ''; if (WHEN[w]) return WHEN[w]; const [, m, ms] = w.split(':'); return `for ${s(+ms)} after ${nm(m)}`; };

/* the node alone as a build the engine counts (src/shell/talent-tips.js loneBuild) */
function lone(n, pick) {
  const near = D.NODE_INDEX[n.after[0]], h = (m) => (D.PICK_KINDS.includes(m.kind) ? C.suggestedPick(m, 'party') : m.kind === 'open' ? 1 : true);
  return { ...(near && near.kind !== 'start' ? { [near.id]: h(near) } : {}), [n.id]: pick ? pick.id : h(n) };
}
const discOf = (n) => (n.country !== 'hearth' ? n.country : 'sword');
const at = (n, pick, L) => C.grantsOf(lone(n, pick), discOf(n), L);
/* the first Level a rounded number is anything at */
const firstAt = (n, pick, f) => { for (let L = 1; L <= 200; L++) if (f(at(n, pick, L), L)) return L; return 200; };

/** { b: [benefits], c: [drawbacks], idle: [fields the engine carries and never applies] } of node `n` with option `pick` at Level `L` */
export function words(n, pick, L) {
  const g = at(n, pick, L), raw = (pick || n).effects, b = [], c = [], idle = [], k = ramp(L);
  const seen = new Set();
  for (const e of raw) {
    if (e.kind === 'step') {
      const v = n1(e.steps * k * DANGER.powerStep * 100) + '%', up = e.steps > 0, w = whenOf(e.when);
      const t = e.raises === 'offense' ? `${up ? 'Increases' : 'Reduces'} all damage dealt by ${v}` : `${up ? 'Reduces' : 'Increases'} damage taken by ${v}`;
      (up ? b : c).push(t + (w ? ' ' + w : '') + '.');
    } else if (e.kind === 'heal_in') {
      const i = raw.filter((x) => x.kind === 'heal_in').indexOf(e);
      b.push(`Increases healing received by ${pc(g.healIn[i].pm)} ${e.scope === 'warded' ? 'while the ward holds' : whenOf(e.when)}.`);
    } else if (e.kind === 'unit') {
      if (e.noSwitch) b.push('Enemies attacking you cannot switch targets.');
      if (e.guardPm) b.push(`You take ${pc(g.unit.guardPm)} of the damage dealt to back-row allies within ${e.guardR} tiles.`);
      if (e.stillMs) b.push(`Increases mana regeneration by ${pc(g.unit.stillRegenPm)} after ${s(e.stillMs)} without casting.`);
    } else if (e.kind === 'react') react(e, g.reacts[raw.filter((x) => x.kind === 'react').indexOf(e)], b, idle, raw);
    else if (e.kind === 'mod') mod(e, n, pick, g, L, b, c, idle, seen);
    else throw new Error('effect kind ' + e.kind);
  }
  /* one change to two abilities is one sentence */
  const two = (q) => q.reduce((o, t) => { const m = /^(Increases|Reduces) (.+) damage by (.+)$/.exec(t), i = m ? o.findIndex((u) => { const k = /^(Increases|Reduces) (.+) damage by (.+)$/.exec(u); return k && k[1] === m[1] && k[3] === m[3] && k[2] !== 'all'; }) : -1, e = /^(.+) hits (again .+) of its damage\.$/.exec(t), j = e ? o.findIndex((u) => u.endsWith(` hits ${e[2]} of its damage.`)) : -1;
    if (i >= 0) o[i] = o[i].replace(' damage by', ` and ${m[2]} damage by`); else if (j >= 0) o[j] = `${o[j].split(' hits ')[0]} and ${e[1]} hit ${e[2]} of their damage.`; else o.push(t); return o; }, []);
  return { b: two([...new Set(b)]), c: two([...new Set(c)]), idle };
}

function react(e, r, b, idle, raw) {
  const of = e.of ? nm(e.of) : null, a = e.of ? A[e.of] : null, many = a && area(a);
  if (e.on === 'crit') { b.push(`Critical hits add ${((q) => q + (q === 1 ? ' stack' : ' stacks'))(raw.filter((x) => x.on === 'crit').length)} of Bleed.`); return; }
  if (e.do === 'status') {
    if (e.on === 'hit_taken') return void b.push(status(e.status, e.ms, 'Enemies that hit you in melee', true));
    if (e.clockMs) return void b.push(status(e.status, e.ms, 'Enemies you hit', true).replace(/\.$/, `, once every ${s(e.clockMs)} for each enemy.`));
    return void b.push(status(e.status, e.ms, `Enemies hit by ${of}`, true));
  }
  if (e.do === 'echo') return void b.push(`${of} hits again after ${s(e.ms)} for ${pc(r.pm)} of its damage.`);
  if (e.do === 'carry') return void b.push(`When ${of || 'an attack'} kills, ${pc(r.pm)} of the leftover damage hits the nearest enemy within ${e.r} tiles.`);
  if (e.do === 'mana') return void b.push(e.on === 'shield_break' ? `Restores ${pc(r.pm)} of maximum mana when the barrier breaks.` : `Restores ${pc(r.pm)} of maximum mana for each enemy ${of} hits.`);
  if (e.do === 'heal') return void b.push(e.to === 'lowest' ? `${of} also heals the ally with the lowest health for ${pc(r.pm)} of its damage.` : e.on === 'kill' ? `Each kill restores ${pc(r.pm)} of maximum health.` : `Restores ${pc(r.pm)} of maximum health for each enemy ${of} hits.`);
  if (e.do === 'reset') return void b.push(e.on === 'taunt_lost' ? `${nm(e.move)} is ready again when a taunt ends early.` : e.on === 'shield_break' ? `Reduces ${poss(nm(e.move))} cooldown by ${s(e.ms)} when the barrier breaks.` : `Each kill reduces ${poss(nm(e.move))} cooldown by ${s(e.ms)}, up to ${s(e.capMs)} per use.`);
  if (e.do === 'cast') return void b.push(e.move === '*heal' ? `The next heal on an ally at low health is instant and costs no mana, once every ${s(e.clockMs)} for each ally.` : e.on === 'ally_hit' ? `Casts ${nm(e.move)} automatically when a back-row ally is attacked.` : e.on === 'near_fall' ? `Casts ${nm(e.move)} automatically when an ally is at low health.` : `Casts ${nm(e.move)} again when the barrier breaks, once every ${s(e.clockMs)}.`);
  throw new Error('reaction ' + e.do);
}

const GROUP = { '*heal': 'all healing', '*spell': 'all spell damage' };
function mod(e, n, pick, g, L, b, c, idle, seen) {
  const m = e.move, grp = GROUP[m], id = grp ? (m === '*heal' || n.country === 'restoration' ? 'greater_mend' : 'frost_lance') : m, a = A[id], N = grp ? null : nm(m), o = g.mods[id] || {}, row = R.moddedRow(a, o);
  const put = (good, t) => (good ? b : c).push(t), what = grp || (heals(a) ? N + ' healing' : shells(a) ? poss(N) + ' shield' : N + ' damage');
  const from = (f) => firstAt(n, pick, (x) => (x.mods[id] || {})[f]);
  for (const [f, v] of Object.entries(e)) {
    if (f === 'kind' || f === 'move') continue;
    const x = o[f] || 0;
    switch (f) {
      case 'outPm': put(v > 0, `${v > 0 ? 'Increases' : 'Reduces'} ${what} by ${pc(x)}.`); break;
      case 'cdMs': case 'cdPm': {
        if (grp) { put(v < 0, `Increases spell cooldowns by ${pc(x)}.`); break; }
        const d = row.cdMs - a.cdMs;
        put(v < 0, `${v < 0 ? 'Reduces' : 'Increases'} ${poss(N)} cooldown${d ? ' by ' + s(d) : ', starting at Level ' + firstAt(n, pick, (y) => R.moddedRow(a, y.mods[id] || {}).cdMs !== a.cdMs)}.`); break; }
      case 'mana': case 'manaPm': {
        if (grp) { put(v < 0, `Increases spell mana costs by ${pc(x)}.`); break; }
        const now = row.mana, F = now === a.mana ? firstAt(n, pick, (y) => R.moddedRow(a, y.mods[id] || {}).mana !== a.mana) : 0;
        put(v < 0, `${v < 0 ? 'Reduces' : 'Increases'} ${poss(N)} mana cost${F ? ', starting at Level ' + F : ` from ${a.mana} to ${now}`}.`); break; }
      case 'statusMs': { const q = a.status === 'parried' ? N : ST[a.status].name; put(true, x ? `${q} lasts ${s(x)} longer.` : `${q} lasts longer, starting at Level ${from(f)}.`); break; }
      case 'holdMs': put(true, x ? `Taunts last ${s(x)} longer.` : `Taunts last longer, starting at Level ${from(f)}.`); break;
      case 'tauntRadius': put(true, `Increases ${poss(N)} range by ${v} tile.`); break;
      case 'r': put(true, `Increases ${poss(N)} range by ${v} tile.`); break;
      case 'radius': put(v > 0, `Only reaches allies within ${a.radius + v} tiles.`); break;
      case 'range': put(true, `Increases ${poss(N)} range by ${v} ${v > 1 ? 'tiles' : 'tile'}.`); break;
      case 'maxHits': put(v > 0, v > 0 ? `${N} can hit ${a.maxHits + v} enemies.` : `Hits at most ${a.maxHits + v} enemies.`); break;
      case 'side': put(true, `Increases ${poss(N)} area to ${3 + v}\u00d7${3 + v} tiles.`); break;
      case 'extra': put(true, `${N} shields a second ally.`); break;
      case 'limit': put(false, `Only shields the ${v} allies with the lowest health.`); break;
      case 'pick': if (v === 'target') put(false, 'Only hits the main target.'); else if (v === 'most_held') put(false, 'Only shields the ally with the most attackers.'); break;
      case 'hotMs': if (e.hotAll) put(false, `The healing is spread over ${s(v)}.`); break;
      case 'hotAll': break;
      case 'hotPm': put(true, `Heals another ${pc(x)} over ${s(e.hotMs)}.`); break;
      case 'alsoPm': put(true, e.alsoPick === 'nearest' ? `Also heals the nearest ally for ${pc(x)} of the amount.` : `Also heals the ally with the next lowest health for ${pc(x)} of the amount.`); break;
      case 'alsoPick': break;
      case 'nearFallPm': put(true, `Increases ${what} by ${pc(x)} ${a.target === 'self' ? '' : 'on allies '}at low health.`); break;
      case 'notNearFallPm': put(false, `Reduces ${what} by ${pc(x)} ${a.target === 'self' ? 'above low health' : 'on other allies'}.`); break;
      case 'frontPm': put(true, `Increases ${what} by ${pc(x)} on the front row.`); break;
      case 'backPm': put(false, `Reduces ${what} by ${pc(x)} on the back row.`); break;
      case 'selfPm': put(true, `Increases ${what} by ${pc(x)} on you.`); break;
      case 'othersPm': put(false, `Reduces ${what} by ${pc(x)} on allies.`); break;
      case 'tankPm': put(true, `Increases ${what} by ${pc(x)} on tanks.`); break;
      case 'onWindupPm': put(true, `Increases ${what} by ${pc(x)} while an enemy is casting.`); break;
      case 'manaBackNearPm': put(true, `Refunds ${pc(x)} of the mana cost when the target is at low health.`); break;
      case 'manaToHealedPm': put(true, `Restores ${pc(x)} of maximum mana to each ally healed.`); break;
      case 'manaOnCastPm': put(true, `${N} restores ${pc(x)} of maximum mana.`); break;
      case 'overShieldPm': put(true, 'Healing beyond full health becomes a shield.'); break;
      case 'cleanse': put(true, `Removes ${v} harmful effect from each ally healed.`); break;
      case 'refund': put(true, 'Casting again on the same ally refunds the unused shield as mana.'); break;
      case 'holdAll': put(true, 'Stalkers stay taunted for the full duration.'); break;
      case 'solo': put(true, `${N} can be used while hunting alone.`); break;
      case 'ground': put(true, v === 'burning_ground' ? `Leaves the ground burning for ${s(ST[v].durationMs)}, damaging enemies on it.` : `Freezes the ground for ${s(ST[v].durationMs)}. Enemies on it deal ${LESS(ST.chill.slowPm)} less damage.`); break;
      case 'also': put(true, a.hitPm ? status(v, 0, `Enemies hit by ${N}`, true) : status(v, 0, `The target of ${N}`, false)); break;
      case 'windupSlowPm': put(true, `Chilled enemies take ${pc((ST.chill.slowPm * v) / 1000)} longer to cast spells.`); break;
      /* a status's strength: a tick never reads it (status.js tickOne) and a slow or a mark is past its cap either way */
      case 'statusPm': if (a.status === 'bleed') put(v > 0, `${v > 0 ? 'Increases' : 'Reduces'} Bleed damage by ${pc(x)}.`); else idle.push(`${m}.statusPm`); break;
      default: throw new Error('no words for mod ' + f);
    }
  }
}

/* A TRAIT, from its rule (src/data/traits.js) at `rank`, as src/core/hunt/trait-rules.js reads it. One sentence: whose health, whose cast.
   "your target" is the hero's own target; an enemy with no "your" is the one struck, or the one striking. The heal channel carries shields too
   (amount.js healAmount), and a party's allies count this hero (conditions.js alliesOf), so those lines say "heroes". */
export function trait(id, rank) {
  const t = TRAITS[id], w = t.when, p = GEAR_STEPS.shownPct.rank[rank - 1] + '%', party = t.scope === 'party', heal = t.raises === 'heal', off = t.raises === 'offense';
  const kind = { spell: 'magic damage', ranged: 'ranged damage', area: 'area damage' }[t.move] || 'damage', side = w.op === 'gt' ? 'above' : 'below', at = `${side} ${w.value}%`;
  const under = () => String(w.subject).slice(6) + '% health', cast = (n) => (n > 1 ? `${n} or more enemies are casting spells` : 'an enemy is casting a spell'), foe = (n) => (off ? `to ${n}` : `from ${n}`);
  const cond = {
    target_hp_pct: () => `while your target is ${at} health`, target_winding_up: () => 'while your target is casting a spell', target_marked: () => 'while your target is marked by Hunter\u2019s Mark',
    self_hp_pct: () => `while you are ${at} health`, self_mana_pct: () => `while you are ${at} mana`, party_hp_pct: () => `while the party\u2019s total health is ${at}`,
    ally_mana_pct: () => `while your ${w.subject} is ${at} mana`,
    allies_below: () => (w.op === 'eq' ? `while no hero in the party is below ${under()}` : w.value === 1 ? `while any hero in the party is below ${under()}` : `while ${w.value} or more heroes in the party are below ${under()}`),
    ally_hp_pct: () => (heal ? `on ${w.subject === 'lowest' ? 'allies' : w.subject + 's'} ${at} health` : `while your ${w.subject} is ${at} health`),
    enemy_casting: () => (w.op === 'eq' ? 'while no enemy is casting a spell against you' : w.subject === 'self' ? 'while an enemy is casting a spell against you' : `while ${cast(w.value)} against the party`),
    effect_missing: () => foe({ bleed: 'bleeding enemies', chill: 'Chilled enemies', sickness: 'Sick enemies' }[w.value]),
    target_weak: () => 'to enemies weak to the attack\u2019s element', target_resists: () => 'to enemies that resist the attack\u2019s element', target_is_boss: () => foe('bosses'),
    enemies_in_aoe: () => `when hitting ${w.value} or more enemies`, item_qty: () => `with ${w.value} or fewer arrows left`,
  }[w.metric]();
  const tail = t.startMin ? ` Requires at least ${t.startMin.value} arrows at the start of the hunt.` : '';
  if (t.trade) return `Deals ${GEAR_STEPS.shownPct.tradeGain[rank - 1]}% more damage ${cond}, but takes ${p} more damage.`;
  if (heal) return `Increases healing and shields by ${p} ${cond}.${tail}`;
  if (off) return `${party ? 'The party deals' : 'Deals'} ${p} more ${kind} ${cond}.${tail}`;
  return (party ? `The party takes ${p} less damage ${cond}.` : /^from /.test(cond) ? `Takes ${p} less damage ${cond}.` : `Reduces damage taken by ${p} ${cond}.`) + tail;
}
export const facts = { chillLess: LESS(ST.chill.slowPm), sickMore: MORE(ST.sickness.takenPm), markMore: MORE(A.hunters_mark.bonusPct * 10), hold: CHALLENGE.holdMs, tauntR: CHALLENGE.radius, chillMs: ST.chill.durationMs, bleedMs: ST.bleed.durationMs, bleedMax: ST.bleed.maxStacks };
export { D, C, A, TRAITS };
