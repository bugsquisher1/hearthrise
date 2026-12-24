// ════════════════════════════════════════════════════════════════════════
// src/shell/carry-on.js — CARRY ON ON THE RETURN CARD, AND "HUNT AGAIN, ALL FOUR" ON THE END CARD.
//
// Tyler RULED 27-1 (2026-11-20): ONE "Carry on" press for the whole account sends each hero back to what it did last (its ground, tier,
// setup, party, Tamsin's Repeat, Blessings, loot plan), from Storage before the store; no hunt ever starts by itself. The card shows the
// SERVER's plan for each hero before the press (hr_carry_on_plan, src/session/carry-on-intents.js), the press stays off until that plan
// says a hero would go, and the answer replaces the plan. Nothing here counts, prices or predicts: every line is the server's plan in words,
// and a short line says no store refill when the hero's reserve, against the account's purse (both the server's), stops the store.
//
//   carryLinesOf(plan, riskOf) the plan's lines, one a hero, in the player's words (pure; riskOf(slot, hunt, joins) a scale ground's Risk)
//   renderCarry()             the away card's block (built once): its head, the lines, the press, its answer
//   patchCarry(el, ctx)       the block as the plan stands; `live` (a press is on offer) for the card's one gold press
//   followCarry(ctx, refresh) the plan is read as the card opens and again when a hero's hunt starts or ends (its key)
//   pressCarry(ctx, refresh)  THE PRESS: the plan's gold, the heroes it will stop a job for; a hero that went has its away line read
//   ownPartyOf(ctx, cs)       the slots of a party the account fills alone, led by `cs` (two or more), or null: the end card's case
//   againAllWords(n, risk)    "Hunt again, both" / "all three" / "all four", with the Risk it plays on a Danger scale ground: "(Bold)"
//   againRiskOf(ctx, cs, hunt) that Risk (go-ask.js leadPlays: the party's leader's), or null off the scale
//   againAll(ctx, cs, sc, repaint, slots)  the end card's press for that party: the plan first, a Blessing bill and a ground above a hero said once, then the press
// THE COMPANY (lane/c-company FB-6, 1051-company-start.sql; designer D-2): the press is the ONE Start. When the company's "Wear upgrades"
// line is on (the server's plan says so), the press first asks the server to dress the going heroes (carry-on-intents.js companyWear: the
// SERVER's pick, src/core/upgrade-pick.js over each hero's own hr_state_of, put on through hr_apply's gate; a piece another going hero holds
// passes through Storage), then the Start: a tank with no armor at the end card is dressed at the next Start with no press, whatever the
// browser saw. The company's two plan lines ("Wear upgrades", "If one falls") are the hunt page's (windows/hunt-after-pane.js), never this card's.
//   carryGoWords(plan, work)   "Carry on", or "Carry on (3 of 4)" when fewer go than are free (pure)
//   carryPressOf(ctx)          the press's words, off and answer, which the card's one press says too
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, prop, element } from '../render/paint.js';
import { whole, gold, listWords } from '../render/format.js';
import { t, hasText } from '../render/player-text.js';
import { itemNameFor } from './widgets/bits.js';
import { refusalWords, refusalText, runIntent, sayOff } from './intent-words.js';
import { huntName, partyMembershipOf } from '../session/party-sections.js';
import { huntOf, goldFloorOf } from '../session/hunt-sections.js';
import { carryOnPlan, carryOn } from '../session/carry-on-intents.js';
import { openJobOf } from '../session/trade-sections.js';
import { nameOf, goldOf } from '../session/item-sections.js';
import { onScale } from '../session/danger-sections.js';
import { DEFAULT_RISK } from '../data/danger.js';
import { END_WORDS } from '../hunt-view/summary-model.js';
import { BASIC_INDEX } from '../data/supply-basics.js';
import { armAsk, askStands, askUp, dropAsk, holdAsks } from './armed-ask.js';
import { askWords, askedPressWords, carryAskOf, leadPlays, withTrainees } from './go-ask.js';

const itemsWords = (lines) => listWords(lines.map((l) => whole(l.qty) + ' ' + itemNameFor(l.item, l.qty)));   // one Bone, two Bones (TK-8c)
/* a refusal's line inside a sentence: "stays in town: no stamina left" */
const lower = (s) => (s && /^\p{Lu}\p{Ll}/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/* What a hero goes back on: on a Danger scale ground its Risk, the server's default where its plan names none (visual pass 2: "The Muster
   Barrows, Normal." on a ground that has no Normal); off the scale (a yard, a room) nothing. */
const playsOn = (h, riskOf) => {
  if (!onScale(h.hunt)) return '';
  /* the server's own word for a friend's party: the Risk the press takes the lead on (1588), or its running hunt's (1912), a fall before now said below */
  const own = typeof riskOf === 'function' ? riskOf(h.slot, h.hunt, h.joins) : null, r = h.risk && own?.risk !== h.risk ? { risk: h.risk } : own;
  if (r === undefined) return '';
  const stance = t('hunts.stance_' + (r?.risk || DEFAULT_RISK));
  return r?.from && r.from !== r.risk ? t('report.stance_after', { stance }) : stance;
};

const groundWords = (h, riskOf) => { const tier = playsOn(h, riskOf); return huntName(h.hunt) + (tier && ' (' + tier + ')'); };

/** Where the press sends its heroes, one ground once, beside the press itself ("Marlow, Hob, Rhea and Kip: Wickstead (Steady)"; QoL audit
    2026-12-18: "Carry on" named no ground). Pure; '' when it sends no one. */
export function carryToWords(plan, riskOf = null) {
  const to = new Map();
  for (const h of plan ? plan.heroes : []) {
    if (h.state !== 'go') continue;
    const ground = groundWords(h, riskOf);
    to.set(ground, (to.get(ground) || []).concat(h.name || t('away.your_hero'), (plan.friends || []).filter((f) => f.go && f.with === h.slot).map((f) => f.name)));
  }
  return [...to].map(([ground, names]) => t('away.carry_go', { name: listWords(names, 4), ground })).join('. ');
}

/** The plan's lines, one a hero, in slot order: where it goes, or that it stays and why (QA pass 13: a press never sends some and leaves one
    unsaid, so one out hunting is named too). Pure. `riskOf(slot, hunt, joins)`:
    the Risk that hero would play (go-ask.js leadPlays), read only for a hero going back to a Danger scale ground. `reserveOf(slot)`: that hero's gold to keep when
    the purse sits at or under it (the store then sells nothing, so a short line is not refilled in the hunt), else null. */
export function carryLinesOf(plan, riskOf = null, reserveOf = null) {
  const out = [];
  for (const h of plan && Array.isArray(plan.heroes) ? plan.heroes : []) {
    const name = h.name || t('away.your_hero');
    /* out hunting or training; one planned in beside another (the party door, 1051) joins once its hunt ends, at the next Start */
    if (h.state === 'busy') {
      out.push({ slot: h.slot, go: false, text: h.joins ? t('away.carry_joins', { name, partner: h.joins })
        : h.why === 'training' || !h.hunt ? t('away.carry_training', { name }) : t('away.carry_busy', { name, ground: huntName(h.hunt) }) });
      continue;
    }
    /* taken out by the player's own hand, that hero alone (1120: a Leave that brought the party home goes back with it) */
    if (h.state === 'parked') { out.push({ slot: h.slot, go: false, text: t('away.carry_no', { name, why: lower(END_WORDS[h.why] || END_WORDS.left).replace(/\.$/, '') }) }); continue; }
    if (h.state === 'no') {
      out.push({ slot: h.slot, go: false, text: h.why === 'party_leader' && h.leader ? t('away.carry_leader', { name, leader: h.leader })
        : t('away.carry_no', { name, why: lower(refusalWords(h.why || 'refused')).replace(/\.$/, '') }) });
      continue;
    }
    const parts = [t('away.carry_go', { name, ground: groundWords(h, riskOf) })];
    /* a friend going beside it is named with the ground (carryToWords), so the party is said already */
    if (h.party && !(plan.friends || []).some((f) => f.with === h.slot && (f.go || f.went))) parts.push(t('away.carry_party'));
    if (h.storage.length) parts.push(t('away.carry_storage', { items: itemsWords(h.storage) }));
    /* only a line the store sells is refilled in the hunt (designer 2026-12-02): a crafted line comes from the bag alone */
    const crafted = h.short.filter((s) => !BASIC_INDEX[s.item]), sold = h.short.filter((s) => BASIC_INDEX[s.item]);
    const kept = sold.length && typeof reserveOf === 'function' ? reserveOf(h.slot) : null, items = itemsWords(h.short);   // the shortfall is said once
    if (h.short.length) parts.push(!sold.length ? t('away.carry_short', { items }) : Number.isSafeInteger(kept) ? t('away.carry_short_reserve', { items, gold: gold(kept) })
      : crafted.length ? t('away.carry_short_mixed', { items, sold: listWords(sold.map((l) => itemNameFor(l.item, 2))) }) : t('away.carry_short_store', { items }));
    if (h.blessGold > 0) parts.push(t('away.carry_bless_line', { gold: gold(h.blessGold) }));
    if (h.loot) parts.push(t('away.carry_loot'));
    if (h.job && hasText('away.carry_job_' + h.job)) parts.push(t('away.carry_job_' + h.job));
    /* what the Start did on the way out: the pieces the server put on, a wear the gate refused (the wear's answer, carryOn `wore`), the
       seat, Tamsin's task (the press's answer) */
    if (h.wore && h.wore.length) parts.push(t('away.carry_wore', { items: h.wore.map((id) => itemNameFor(id, 1)).join(', ') }));
    if (h.wearRefused) parts.push(t('away.carry_wear_refused'));
    if (h.seat === 'seated' && h.joins) parts.push(t('away.carry_seated', { partner: h.joins }));
    if (h.task) parts.push(t('away.carry_task'));
    out.push({ slot: h.slot, go: h.state === 'go' || h.state === 'went', text: parts[0] + (parts.length > 1 ? '. ' + parts.slice(1).join(' ') : '') });
  }
  /* the friends in the party (1588-carry-on-with-friends.sql): each goes too, or stays in town and why */
  for (const f of (plan && Array.isArray(plan.friends) ? plan.friends : [])) {
    const by = plan.heroes.find((h) => h.slot === f.with), go = f.go || f.went;
    out.push({ slot: 'seat' + f.seat + ':' + f.with, go, friend: true, text: go && by && by.hunt ? t('away.carry_go', { name: f.name, ground: groundWords(by, riskOf) })
      : !f.why || f.why === 'busy' || f.why === 'stays' ? t('hunts.stay_town', { names: f.name })
        : t('away.carry_no', { name: f.name, why: lower(refusalWords(f.why)).replace(/\.$/, '') }) });
  }
  return out;
}

/** The heroes an answered press sent out, a friend's in the party with them. Pure. */
const sentOf = (plan) => plan.went + (plan.friends || []).filter((f) => f.went).length;

/** SAID ONCE (DESIGN_STANDARDS §3): the press names every ground (carryToWords) and the card's rows say who works (`work`, their slots), so while the
    press is on offer a line stands only for what they don't say: who stays and why, and what a trip takes, costs or is short of. Pure. */
export function newsLinesOf(lines, plan, riskOf = null, work = []) {
  const told = new Map(plan.heroes.filter((h) => h.state === 'go').map((h) => [h.slot, t('away.carry_go', { name: h.name || t('away.your_hero'), ground: groundWords(h, riskOf) })]));
  return lines.filter((l) => !work.includes(l.slot) && !(l.friend && l.go) && told.get(l.slot) !== l.text);
}

/* The press's plan with what the server put on each hero first (carryOn `wore`), for the lines. */
const withWore = (plan, wore) => (Array.isArray(wore) && wore.length ? Object.assign({}, plan, { heroes: plan.heroes.map((h) => {
  const w = wore.find((x) => x.slot === h.slot);
  return w ? Object.assign({}, h, { wore: w.wore, wearRefused: w.refused }) : h;
}) }) : plan);
/* The heroes the press dresses first: the going ones, only while the server's plan says the company's line is on (the server picks). */
const wearFor = (ctx, plan) => (plan.wearOn ? plan.heroes.filter((h) => h.state === 'go').map((h) => h.slot) : null);

/* ── THE AWAY CARD'S BLOCK ─────────────────────────────────────────────── */
/* One state a card's context: the server's plan, whether it is being read, the press in flight, its answer, and the key it was read for. */
const STATE = new WeakMap();
function stateOf(ctx) {
  let s = STATE.get(ctx);
  if (!s) { s = holdAsks('away', { plan: null, asking: false, pending: false, line: false, msg: '', key: null, said: null }); STATE.set(ctx, s); }
  return s;
}
/* Each hero's hunt as the envelope says it: a hunt that starts or ends changes what one press would do. */
const keyOf = (ctx) => ctx.peers().map((p) => { const h = huntOf(p), j = openJobOf(p); return p.slot + ':' + (h ? h.sessionId + (h.ended ? '.' : '') : '') + (j ? '@' + j.id : ''); }).join('|');
/* A HERO AT A JOB STAYS AT IT: the server's plan refuses it by name (1080, trade_job_open) and its line says the job. The card's press names no
   slots: a list lifts the rule that the player's own stop stands (the end card's press), so one hero at a job sent out those taken out by hand. */
const workersOf = (ctx) => (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : []).filter((o) => openJobOf(o));
const pressFrom = (ctx) => ctx.character || ctx.peers()[0] || null;


/** The server's Carry on plan this card shows (its last press's answer once one went, else the plan; null before it has come): the Needs you
    providers read it (../needs-you.js). */
export const carryPlanFor = (ctx) => stateOf(ctx).said || stateOf(ctx).plan;

/** The block (built once). */
export function renderCarry() {
  return '<section class="haway-carry" hidden><p class="haway-carry-head">' + t('away.carry_head') + '</p><ul class="haway-carry-list"></ul></section>';
}

/** The block as the plan stands. Returns `live`: the press is on offer (it is then the card's one gold press). */
export function patchCarry(el, ctx) {
  const s = stateOf(ctx);
  const plan = s.said || s.plan;
  const heroAt = (slot) => (ctx.account && typeof ctx.account.character === 'function' ? ctx.account.character(slot) : null);
  /* THE STORE STOPS AT THE GOLD TO KEEP (QA pass 6: "store refills in the hunt" over a purse of 20,000 with 100,000 to keep): the hero's
     reserve and the account's purse, both the server's (goldFloorOf, goldOf). Display only: nothing reads it but this line. */
  const reserveOf = (slot) => {
    const c = heroAt(slot);
    const floor = c ? goldFloorOf(c) : null, purse = c ? goldOf(c) : null;
    return floor !== null && floor > 0 && purse !== null && purse <= floor ? floor : null;
  };
  const work = workersOf(ctx);
  const list = plan ? carryLinesOf(plan, leadPlays.bind(null, ctx.account), reserveOf).filter((l) => !work.some((o) => o.slot === l.slot)).concat(work.map((o) => ({ slot: o.slot, go: false, text: t('away.carry_working', { name: nameOf(o) || t('away.your_hero'), job: openJobOf(o).name }) })))
    .sort((a, b) => (a.friend ? 9 : a.slot) - (b.friend ? 9 : b.slot)) : [];
  const live = !!(s.plan && s.plan.go > 0);
  /* a hero that would walk in under its ground's floor is asked about first, as Enter does (go-ask.js, QA pass 10 F3); the ask goes when the plan it was about moves */
  const ask = live ? carryAskOf(ctx.account, s.plan) : null;
  if (s.asked && !(ask && ask.key === s.asked.key)) dropAsk(s);
  const lines = live && !s.said ? newsLinesOf(list, s.plan, leadPlays.bind(null, ctx.account), work.map((o) => o.slot)) : list;
  const shown = live || (!!s.msg && list.length > 0) || s.pending;
  prop(el, 'hidden', !shown || !lines.length);
  rows(el.querySelector('.haway-carry-list'), shown ? lines : [], {
    key: (l) => String(l.slot),
    build: () => element(ctx.doc, '<li class="haway-carry-line"></li>'),
    patch: (li, l) => { text(li, l.text); cls(li, 'is-no', !l.go); },
  });
  return live || s.pending;
}

/** The press's own label: "Carry on", or "Carry on (3 of 4)" when the server's plan sends fewer heroes than are free (2026-12-18: three went and the
    fourth stayed in town with nothing on the press). Free: in town and at no job (`work`, the slots at one); a hunting or training hero is not. Pure. */
export function carryGoWords(plan, work = []) {
  const free = plan ? plan.heroes.filter((h) => h.state !== 'busy' && !work.includes(h.slot)).length : 0;
  return plan && plan.go > 0 && plan.go < free ? t('away.carry_press_some', { n: plan.go, free }) : t('away.carry_press');
}

/** THE PRESS'S WORDS, which the card's one press says (windows/away.js): { to (where it sends whom, carryToWords), label ("Sending…" while out, the ask's while it stands), pending, msg (its answer:
    who went, or why the server refused) }. The card offers the press only while the plan sends a hero (patchCarry's live). */
export function carryPressOf(ctx) {
  const s = stateOf(ctx);
  return { label: s.pending ? t('heroes.sending') : askUp(s) ? askedPressWords(s.plan ? carryAskOf(ctx.account, s.plan) : null) : carryGoWords(s.plan, workersOf(ctx).map((o) => o.slot)), pending: !!s.pending, msg: s.msg,
    to: carryToWords(s.plan, leadPlays.bind(null, ctx.account)) };
}

/** Read the server's plan for the whole account; the card repaints when it lands. */
async function readPlan(ctx, refresh) {
  const s = stateOf(ctx), cs = pressFrom(ctx);
  if (!ctx.account || !cs || s.asking) return;
  const key = s.key;
  s.asking = true;
  let r;
  try { r = await carryOnPlan(ctx.account, cs, null); } catch (e) { r = { ok: false }; }
  s.asking = false;
  s.plan = r && r.ok ? r.plan : null;
  /* a hero's hunt moved while this read was out: read once more for the newer key */
  if (s.key !== key && !s.pending) { readPlan(ctx, refresh); return; }
  refresh();
}

/** The card's controller hook: a fresh plan as the card opens, and when a hero's hunt starts or ends. */
export function followCarry(ctx, refresh, opened) {
  const s = stateOf(ctx);
  /* a card that opens again offers nothing until the server's plan for NOW lands (a plan from an earlier open may be stale) */
  if (opened) { s.msg = ''; s.said = null; s.key = null; s.plan = null; dropAsk(s); }
  const key = keyOf(ctx);
  if (key === s.key || s.pending) return;
  s.key = key;
  readPlan(ctx, refresh);
}

/** THE PRESS: the gold the plan showed, the heroes whose job it stops settled first; a hero that went has its away line read. */
export async function pressCarry(ctx, refresh, dismissSlots) {
  const s = stateOf(ctx), cs = pressFrom(ctx), plan = s.plan;
  if (!ctx.account || !cs || !plan || !(plan.go > 0) || s.pending) return;
  const ask = carryAskOf(ctx.account, plan);
  if (ask && !askStands(s, ask.key)) { armAsk(s, ask.key, ask.words); refresh(); return; }
  dropAsk(s);
  const jobs = plan.heroes.filter((h) => h.state === 'go' && h.job).map((h) => ctx.account.character(h.slot)).filter(Boolean);
  const wear = wearFor(ctx, plan);
  s.pending = true; s.msg = ''; s.said = null;
  refresh();
  let r;
  try { r = await carryOn(ctx.account, cs, plan.gold, null, jobs, wear, plan); } catch (e) { r = { ok: false, error: 'network' }; }
  s.pending = false;
  /* a refusal says why (quote_changed / risk_changed / nothing_to_carry_on bring the server's plan as it stands now); an answer says who went */
  s.msg = !(r && r.ok) ? refusalText(r, cs) : r.plan.went > 0 ? t('away.carry_went', { count: sentOf(r.plan) }) : t('away.carry_went_none');
  if (r && r.ok) {
    s.said = Object.assign(withWore(r.plan, r.wore), { wearOn: plan.wearOn });   // the line as it stood for this press
    dismissSlots(r.plan.heroes.filter((h) => h.state === 'went').map((h) => h.slot));
  } else if (r && r.plan) s.plan = r.plan;
  s.key = null;   // the next step reads the plan again
  refresh();
}

/* ── THE END CARD: "HUNT AGAIN, ALL FOUR" ──────────────────────────────── */
/** The slots of `cs`'s party when the account fills every seat (two or more), else null. Any seat of it, the leader's or a member's: the
    player owns the leader too, so every hero's end card offers the party's one press (Tyler's playtest 2026-12-07: "only the party leader
    could choose what they were going to do next"). hr_carry_on is account-scoped and starts a party the caller's own hero leads. */
export function ownPartyOf(ctx, cs) {
  const p = partyMembershipOf(cs);
  if (!p || p.seats.length < 2 || !ctx.account || typeof ctx.account.characters !== 'function') return null;
  /* the account's heroes seated in this party (each one's own party section names it) */
  const own = ctx.account.characters().filter((o) => o === cs || (partyMembershipOf(o) || {}).id === p.id);
  return own.length === p.seats.length ? own.map((o) => o.slot).sort((a, b) => a - b) : null;
}

/** "Hunt again, both" / "Hunt again, all three" / "Hunt again, all four" (21-combat change 9), and the Risk it goes on where the ground has
    one: "Hunt again, all four (Bold)" (newcomer audit 2026-12-11 #5: the press re-used Bold unsaid and a Level 8 tank died). */
export function againAllWords(n, risk = null) {
  const w = n === 2 ? t('away.again_both') : n === 3 ? t('away.again_all_three') : n === 4 ? t('away.again_all_four') : t('controls.hunt_again');
  return risk ? t('away.again_on', { press: w, stance: t('hunts.stance_' + risk) }) : w;
}

/** The Risk "Hunt again" plays on `hunt` for `cs`'s party: its leader's (go-ask.js leadPlays), null off the Danger scale. */
export const againRiskOf = (ctx, cs, hunt) => (onScale(hunt) && ctx.account ? (leadPlays(ctx.account, cs.slot, hunt) || {}).risk || null : null);

/** The end card's press for an own party: the server's plan for its heroes; a Blessing bill is said once, the next press goes. */
/* Why the heroes a refused press named stay: one reason for all as it is, more than one by hero; null when the plan names none. */
function stayWordsOf(plan) {
  const stay = plan ? plan.heroes.filter((h) => h.state === 'no') : [], one = new Set(stay.map((h) => h.why)).size === 1 && stay[0].why !== 'party_leader';
  return one ? refusalWords(stay[0].why || 'refused') : carryLinesOf({ heroes: stay }).map((l) => l.text).join(' ') || null;
}
export async function againAll(ctx, cs, sc, repaint, slots) {
  if (sc.pending) return;
  const read = await carryOnPlan(ctx.account, cs, slots);
  if (!read.ok) { sc.msg = refusalWords(read.error); repaint(); return; }
  const plan = read.plan;
  /* the bill and whoever would walk in under the floor are said once, together (and who stays at the Training Yard), and still stand on screen (armed-ask.js): the next press goes */
  const danger = withTrainees(carryAskOf(ctx.account, plan), plan);
  const key = [plan.gold > 0 ? 'gold:' + plan.gold + ':' + slots.join() : '', danger ? danger.key : ''].filter(Boolean).join('|');
  if (key && !askStands(sc, key)) {
    const said = (w) => (!w || /[.!?…]$/.test(w) ? w : w + '.');
    armAsk(sc, key, askWords(plan.gold > 0 ? said(t('away.carry_bless', { gold: gold(plan.gold) })) : '', danger ? said(danger.words) : ''));
    repaint();
    return;
  }
  dropAsk(sc);
  const jobs = plan.heroes.filter((h) => h.state === 'go' && h.job).map((h) => ctx.account.character(h.slot)).filter(Boolean);
  /** @type {{ ok: boolean, error?: string, plan?: any }} */
  const r = await runIntent(sc, repaint, () => carryOn(ctx.account, cs, plan.gold, slots, jobs, wearFor(ctx, plan), plan), t('heroes.sending'),
    (r) => (r.plan.went > 0 ? t('away.carry_went', { count: sentOf(r.plan) }) : t('away.carry_went_none'))
      + carryLinesOf({ heroes: r.plan.heroes.filter((h) => h.state === 'no') }).map((l) => ' ' + l.text).join(''), cs);
  /* no hero went: each one's own reason from the plan the refusal carries, never "Every hero is busy" over four in town (played 2026-12-23: a world
     boss's room takes no Hunt again) */
  if (!r.ok && r.error === 'nothing_to_carry_on') sayOff(sc, repaint, stayWordsOf(r.plan));
}
