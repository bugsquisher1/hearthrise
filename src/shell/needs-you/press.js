// ════════════════════════════════════════════════════════════════════════
// src/shell/needs-you/press.js — THE NEEDS YOU PRESSES THAT STAY ON THE RETURN CARD, and what the card says while one is out.
//
//   needNow(ctx, st)                      the block's state for ../needs-you.js patchNeeds: { pending, go, busy, msg, armed }
//   pressNeed(ctx, go, slots, repaint, o) true when `go` is one of these: `bless_all`, `equip_hunt`, `regear`; false: the row opens a window
//   regearWords(st, heroes)               what "Equip upgrades and go back in" is doing, and by when
//   regearAsk(ctx, slots, lower)          what that press asks first, or null; `lower`: what it costs, where the window has not said it yet
// The Hunt Report headed Welcome Back presses the same two (windows/report-gear.js), on its own line: `st` its scratch, `o` { st, lower }.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import { huntOf } from '../../session/hunt-sections.js';
import { regear } from '../../session/carry-on-intents.js';
import { equipInHunt } from '../hunt-upgrades.js';
import { huntSwapWords } from '../gear-gate.js';
import { refusalWords, answerAges } from '../intent-words.js';
import { blessEveryHero, heroesToBless } from '../bless-all.js';
import { groupAskOf, goerOf } from '../go-ask.js';
import { asksFirst, askUp, holdAsks } from '../armed-ask.js';

/* the card's state, one a card: the press out (`go`, its heroes' `slots`), what it says while it runs (`busy`) and its answer (`msg`) */
const NEED = new WeakMap();
const needStateOf = (ctx) => { let s = NEED.get(ctx); if (!s) { s = holdAsks('away', { pending: false, msg: '' }); NEED.set(ctx, s); } return s; };

/** WHILE IT RUNS, what it is doing and by when (QA pass 13: "Sending…" for 35 s): the heroes come home at the server's leave instants, the last of them
    counted down, then they are dressed and go (`st.home`: home once this press, so the new hunt is not another way home). `st`: the press's state. */
export function regearWords(st, heroes) {
  const out = st.home ? [] : heroes.filter((h) => { const x = h && huntOf(h); return !!x && !x.ended; });
  if (!out.length) { st.home = true; return { busy: t('away.regear_going'), msg: t('away.regear_dress') }; }
  const s = Math.max(0, ...out.map((h) => (h.leaveCountdown() || {}).s || 0));
  return { busy: t('away.regear_busy'), msg: s ? t('away.regear_in', { s }) : t('away.regear_soon') };
}

export function needNow(ctx, st = needStateOf(ctx)) {
  /* `armed`: what "Equip upgrades and go back in" reads while its question stands */
  return Object.assign({}, st, { armed: askUp(st) ? t('controls.enter_anyway') : '' },
    st.pending && st.go === 'regear' ? regearWords(st, st.slots.map((slot) => ctx.account.character(slot))) : {});
}

/* Where each of those heroes would go back to: the ground it hunts now, the plan's own rule (carry-on-intents.js regear). */
export function regearAsk(ctx, slots, lower = '') {
  const ask = groupAskOf(slots.map((slot) => { const cs = ctx.account.character(slot), h = cs ? huntOf(cs) : null; return goerOf(ctx.account, slot, h ? h.huntId : null); }));
  return lower || ask ? { key: 'regear:' + (ask ? ask.key : ''), words: [lower, ask ? ask.words : ''].filter(Boolean).join(' ') } : null;
}

/* Each press: `run` its intents and answer in words, `busy` its button's words while they are out, `ask` what it asks first. */
const PRESSES = Object.freeze({
  /* Bless all: the Services tab's own routine over every hero, only while each Blessing is free */
  bless_all: {
    async run(ctx) {
      const r = await blessEveryHero(heroesToBless(ctx.peers(), null).filter((h) => h.left.every((x) => x.price === 0)).map((h) => h.cs), null);
      return r.ok ? t('away.needs_blessed', { count: r.heroes }) : refusalWords(r.error);
    },
  },
  /* Equip upgrades: the heroes stay out, so it asks nothing; how many pieces go on, and why one did not */
  equip_hunt: {
    busy: () => t('bag.equipping'),
    async run(ctx, slots) {
      const r = await equipInHunt(ctx.account, slots);
      return [r.on ? t('away.needs_equipped', { count: r.on }) : '', r.stop ? huntSwapWords(r.stop) || refusalWords(r.stop.error) : ''].filter(Boolean).join(' ');
    },
  },
  /* Equip upgrades and go back in: asks what Enter asks (../go-ask.js), once */
  regear: {
    ask: regearAsk,
    async run(ctx, slots) {
      const r = await regear(ctx.account, ctx.character || ctx.peers()[0], slots);
      return r && r.ok ? (r.plan.went > 0 ? t('away.carry_went', { count: r.plan.went }) : t('away.carry_went_none')) : refusalWords(r && r.error);
    },
  },
});

export function pressNeed(ctx, go, slots, repaint, { st = needStateOf(ctx), lower = '' } = {}) {
  const p = Object.prototype.hasOwnProperty.call(PRESSES, go) ? PRESSES[go] : null;
  if (!p) return false;
  if (st.pending || !ctx.account || (go !== 'bless_all' && !slots.length)) return true;
  if (asksFirst(st, p.ask ? p.ask(ctx, slots, lower) : null)) { repaint(); return true; }
  Object.assign(st, { pending: true, msg: '', go, slots, home: false, busy: p.busy ? p.busy() : '' });
  repaint();
  p.run(ctx, slots).catch(() => refusalWords('network')).then((said) => { Object.assign(st, { pending: false, msg: said, go: '', slots: [], busy: '' }); repaint(); answerAges(st, repaint); });
  return true;
}
