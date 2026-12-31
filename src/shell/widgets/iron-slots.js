// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-slots.js — THE ABILITY SLOTS OF THE NEW ACTION BAR (?ui=iron; owner 2026-12-22, version A "Refined").
//
// A slot is the ability's own picture, and its state is read at a glance:
//   the light under it   gold: ready · amber: on, and waiting for a condition, its cooldown, mana or a supply · out: turned off
//   over the picture     a clockwise sweep with whole seconds while it cools, a lit edge while it is cast, grey only while it is off
//   upper right          what is missing: a blue drop (mana), a red mark (its rune or ammunition), a coin (a rune bought at each use), or the
//                        targets or heroes its condition waits for ("2+")
//   a locked ability     no picture: its skill over a padlock and the Level, or the weapon it needs (owner 2026-12-22)
//   an empty cell        gold corners and a plus for an ability the hero can add, the abilities still locked, and faint spare ones
//   lower right          the runes carried · upper left, with the pointer on the bar: its priority
// Every reason is slot-waits.js slotWhy's, the one the classic bar and Configure Action give, and iron-waits.js words it. The tooltip's numbers are what the hunt on
// screen would land now (src/hunt-view/cast-view.js), else its share of the hero's basic attack.
//
// Display only: a press opens Configure Action or sends the one slot intent the caller owns (iron-bar.js).
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ability.js';
import '../../data/text/late/ironhud.js';
import { cooldownOf, filledOf } from '../../hunt-view/cast-view.js';
import { ABILITIES, abilitySkill, landsBlow, shells, partyOnly } from '../../data/abilities.js';
import { ABILITY_ART, ABILITY_DIR } from '../../data/item-art.js';
import { MONSTER_ROLES } from '../../data/monster-roles.js';
import { STATUSES } from '../../data/statuses.js';
import { sheafOfStore } from '../../data/supply-basics.js';
import { heldMorePct, heldLessPct } from '../../core/hunt/amount.js';
import { INK } from '../../core/hunt/pack-state.js';
import { huntOf } from '../../session/hunt-sections.js';
import { IK } from '../../render/iron-kit.js';
import { text, attr, cls } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { castOf, sharePct, hitPct, basicPct } from '../cast-facts.js';
import { abilitySub, hintHtml, saysHtml, statusRows } from '../ability-says.js';
import { actionName, nextCastName, rowNeed, thornPct, tickPct, lastCast } from '../action-facts.js';
import { actionIconHtml, runeWords, skillName } from './bits.js';
import { line, statusRow, leftRow, whenRows, unmetOf, waitRows, lockRows, missingRows } from './iron-waits.js';

/** How long a cast lights its slot. */
export const CAST_MS = 450;
const SWEEP_STEPS = 48;      // positions of the cooldown's hand: the sweep is redrawn only when it moves
const ART = 24;              // the slot in art pixels, drawn at two screen pixels to one

/* Reasons that lock a slot until the hero changes (a padlock), and reasons that are a supply gone (a red mark). */
const LOCKS = new Set(['unknown', 'inactive', 'weapon', 'unlock', 'rune_level', 'store_level', 'server']);
const MISSING = new Set(['runes_out', 'rune', 'ammo', 'stock', 'none_left', 'store_off']);

const secsNum = (ms) => dec(ms % 1000 ? (ms / 1000).toFixed(1) : ms / 1000);
const secsWord = (ms) => t('ironhud.secs', { n: secsNum(ms) });

/**
 * What a slot is doing: { k, need?, req?, skill? (the skill level `req` is), arm? (locked by the weapon), left?, share?, conflict? }. k: 'lock' | 'off' | 'cast' | 'cool' | 'miss' | 'mana' | 'wait' | 'ready'.
 * `why` is slotWhy's answer; `cool` the ms since its last cast and its cooldown, or null; `conflict` an earlier slot that always goes first. Pure.
 */
export function slotState(sl, why, cool, conflict) {
  if (sl.enabled === false) return { k: 'off' };
  if (why && LOCKS.has(why.code)) return why.cap ? { k: 'lock', req: why.cap.level, skill: why.cap.skill } : { k: 'lock', req: null, arm: why.code === 'weapon' };
  if (cool && cool.since >= 0 && cool.since < CAST_MS) return { k: 'cast' };
  if (cool && cool.since >= 0 && cool.since < cool.cdMs) return { k: 'cool', left: cool.cdMs - cool.since, share: 1 - cool.since / cool.cdMs };
  if (why && MISSING.has(why.code)) return { k: 'miss' };
  if (why && why.code === 'mana') return { k: 'mana' };
  if (conflict) return { k: 'wait', conflict: true };
  if (why && why.code === 'party_only') return { k: 'wait', need: '2+' };
  if (why) return { k: 'wait', need: why.need || null };
  return { k: 'ready' };
}

/* ── the slot's markup and its patch ── */

/* a lock's face: the skill over the padlock and its Level, or the padlock over the weapon it needs */
/* ("Crossbow" is wider than the small bar's slot: there it stands as the padlock alone, the word in the tooltip; iron-hud.css .is-long) */
export const LONG_ARM = 7;
const lockHtml = (word, level) => '<span class="hi-lock' + (level === null ? ' is-arm' : '') + '" aria-hidden="true"><span>' + word + '</span><i></i><b>' + (level === null ? '' : level) + '</b></span>';
const cellHtml = (c, tab, grp) => (c.empty
  ? '<li class="hb-slot is-empty' + (c.plus ? ' is-plus' : c.later ? ' st-lock' : ' is-spare') + '"' + (c.slot === null ? '' : ' data-slot="' + c.slot + '"') + ' data-grp="' + grp + '"' + (c.later ? ' data-later="' + c.later.id + '"' : '')
    + ' data-hs-act="slot" role="button" tabindex="' + (c.plus || c.later || tab ? 0 : -1) + '" aria-label="' + (c.later ? esc(actionName({ type: 'ability', id: c.later.id }) + ', ' + t('ironhud.st_level', { skill: skillName(c.later.skill), level: c.later.level })) : t(c.plus ? 'ironhud.slot_open' : 'ironhud.slot_empty')) + '">'
    + (c.later ? lockHtml(t('ironhud.sk_' + c.later.skill), c.later.level) : '') + '</li>'
  : '<li class="hb-slot" data-slot="' + c.slot + '" data-hs-act="slot" role="button" tabindex="0" draggable="true" aria-haspopup="menu"><span class="hb-slot-ico"></span>'
    + '<canvas class="hi-sweep" width="' + ART + '" height="' + ART + '" aria-hidden="true"></canvas><b class="hi-sec"></b><small class="hi-qty"></small><i class="hi-mark" aria-hidden="true"></i>'
    + '<small class="hi-need"></small><small class="hi-pri"></small><i class="hi-lamp" aria-hidden="true"></i>' + lockHtml('', null) + '</li>');

/** Write a group's rows, the first row nearest the bar's foot. `cells` is bar-groups.js groupCells's. */
export function rowsHtml(cells, per, label, grp) {
  let h = '';
  const spare = cells.some((c) => c.plus) ? null : cells.find((c) => c.empty && !c.later && c.slot !== null);   // with nothing new to add, the keyboard still reaches one free slot
  for (let r = cells.length / per - 1; r >= 0; r--) h += '<ol class="hb-slots"' + (r ? '' : ' aria-label="' + esc(label) + '"') + '>' + cells.slice(r * per, (r + 1) * per).map((c) => cellHtml(c, c === spare, grp)).join('') + '</ol>';
  return h;
}

const INKS = new WeakMap();   // document -> the sweep's two colours, read once from tokens.css
function inksOf(doc) {
  if (!INKS.has(doc)) {
    const s = doc.defaultView.getComputedStyle(doc.documentElement);
    INKS.set(doc, { shade: s.getPropertyValue('--k-bar-shade').trim(), edge: s.getPropertyValue('--k-bar-edge').trim() });
  }
  return INKS.get(doc);
}

/** The cooldown's sweep over a slot: the picture is uncovered clockwise from the top as `share` (1 to 0) runs out. */
export function drawSweep(canvas, share) {
  const at = String(Math.round(share * SWEEP_STEPS));
  if (canvas.getAttribute('data-at') === at || (at === '0' && !canvas.hasAttribute('data-at'))) return;
  attr(canvas, 'data-at', at);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, ART, ART);
  if (at === '0') return;
  const ink = inksOf(canvas.ownerDocument), from = (1 - Number(at) / SWEEP_STEPS) * Math.PI * 2, mid = (ART - 1) / 2;
  for (let y = 1; y < ART - 1; y++) {
    for (let x = 1; x < ART - 1; x++) {
      let a = Math.atan2(x - mid, mid - y);
      if (a < 0) a += Math.PI * 2;
      const past = (a - from) * Math.hypot(x - mid, y - mid);
      if (past < 0) continue;
      g.fillStyle = past < 1.3 ? ink.edge : ink.shade;
      g.fillRect(x, y, 1, 1);
    }
  }
}

const CAST_CD = new WeakMap();   // a bar's cast clocks -> ability -> { at, cdMs }
/** The time since slot `sl`'s ability was last cast and the cooldown it runs, or null when it was not. */
export function coolOf(cs, sl, casts, now) {
  const [id, at] = sl.empty || sl.action.type !== 'ability' ? [null, undefined] : lastCast(sl.action.id, casts.at), r = ABILITIES[id];
  if (!r || !Number.isFinite(at)) return null;
  /* the length is the one its cast began with: a drink that ends while it cools (Goldenroot Tea) never lengthens it */
  const held = CAST_CD.get(casts.at) || CAST_CD.set(casts.at, new Map()).get(casts.at), was = held.get(id);
  if (was && was.at === at) return { since: Math.max(0, now - at), cdMs: was.cdMs };
  const h = huntOf(cs), live = h && !h.ended ? cooldownOf(cs.live, h.hero.unit, id) : null;
  if (live) held.set(id, { at, cdMs: live });
  return { since: Math.max(0, now - at), cdMs: live || r.cdMs };
}

/** The kills that have filled slot `sl`'s ability of the ones it waits for ([have, need], Harvest Supper), or null. */
export function filledNow(cs, sl) {
  const h = sl.empty || sl.action.type !== 'ability' || !ABILITIES[sl.action.id]?.fills ? null : huntOf(cs);
  return h && !h.ended ? filledOf(cs.live, h.hero.unit, sl.action.id) : null;
}

const STATES = ['lock', 'off', 'cast', 'cool', 'miss', 'mana', 'wait', 'ready'];
const MARK_OF = Object.freeze({ miss: 'miss', mana: 'mana' });

/** Patch one filled cell. `v`: { sl, st (slotState), cast (castOf), rank (0 for an Ultimate, which goes first), filled (filledNow) }. */
export function patchCell(li, ctx, v) {
  const { sl, st, cast, rank } = v, key = sl.action.id;
  if (li.getAttribute('data-item') !== key) { attr(li, 'data-item', key); li.querySelector('.hb-slot-ico').innerHTML = actionIconHtml(ctx.glyphs, sl.action); }
  for (const k of STATES) cls(li, 'st-' + k, st.k === k);
  const rune = cast && cast.rune;
  attr(li.querySelector('.hi-mark'), 'data-mark', MARK_OF[st.k] || (rune && rune.source === 'store' && st.k !== 'off' && st.k !== 'lock' ? 'coin' : null));
  text(li.querySelector('.hi-need'), st.conflict ? '!' : st.need || '');
  if (st.k === 'lock') {
    const face = li.querySelector('.hi-lock');
    cls(face, 'is-arm', !st.req);
    const word = st.req ? t('ironhud.sk_' + abilitySkill(cast.row)) : st.arm && cast ? t('ironhud.arm_' + cast.row.disciplines[0]) : '';
    text(face.firstChild, word);
    cls(face, 'is-long', word.length > LONG_ARM);
    text(face.lastChild, st.req ? String(st.req) : '');
  }
  text(li.querySelector('.hi-qty'), st.k === 'lock' ? '' : v.filled && v.filled[0] < v.filled[1] ? v.filled.join('/') : !rune || rune.source === 'store' ? '' : whole(st.k === 'miss' ? 0 : rune.have));
  cls(li, 'is-ult', !rank);
  text(li.querySelector('.hi-pri'), rank ? String(rank) : '');
  text(li.querySelector('.hi-sec'), st.k === 'cool' ? String(Math.ceil(st.left / 1000)) : '');
  drawSweep(li.querySelector('.hi-sweep'), st.k === 'cool' ? st.share : 0);
  attr(li, 'aria-label', actionName(sl.action) + ', ' + (rank ? t('ironhud.priority') + ' ' + rank : t('ironhud.ultimate')) + ', ' + (st.req ? t('ironhud.st_level', { skill: st.skill, level: st.req }) : statusWords(st)));
}

/* ── the tooltip ── */

/** The Status row's words. */
const STATUS = Object.freeze({ lock: 'ironhud.st_lock', off: 'ironhud.st_off', cast: 'ironhud.st_cast', cool: 'ironhud.st_cool', miss: 'ironhud.st_miss',
  mana: 'ironhud.st_mana', wait: 'ironhud.st_wait', ready: 'ironhud.st_ready' });
export const statusWords = (st) => t(st.conflict ? 'ironhud.st_never' : STATUS[st.k]);
const TONE = Object.freeze({ ready: 'gain', cast: 'gold', cool: 'gold', wait: 'wait', off: 'off', miss: 'loss', mana: 'mana', lock: 'loss' });

const spanWords = ([lo, hi]) => (lo === hi ? whole(lo) : whole(lo) + '–' + whole(hi));

/** One cast against the hero's own basic attack or Max Health, on average: '120% of Basic Attack × 2', or '' for one that lands no number. `k`: castOf's. */
export function landsWords(k) {
  const r = k.row, over = r.fx && r.fx.hotAll ? r.fx.hotMs : 0;
  if (landsBlow(r)) {
    const span = t('ironhud.of_basic', { pct: hitPct(r.hitPm, k.pm) });
    return r.hits > 1 ? t('ironhud.times', { span, n: r.hits }) : span;
  }
  if (shells(r) || Number.isInteger(r.healPm)) return t(over ? 'ironhud.of_basic_over' : 'ironhud.of_basic', Object.assign({ pct: basicPct(shells(r) ? r.shieldPm : r.healPm, k.pm) }, over ? { secs: secsNum(over) } : null));
  if (!Number.isInteger(r.healHpPm)) return '';
  return over ? t('ironhud.of_health_over', { pct: sharePct(r.healHpPm, k.pm), secs: secsNum(over) }) : t('ironhud.of_health', { pct: sharePct(r.healHpPm, k.pm) });
}
/** What a weapon's own ability does besides that number, as rows (abilities.js few, vsStatus, opens, leechPm, selfStatus or allyStatus, cleanse, patch). */
export function effectRows(k) {
  const r = k.row, more = (pm) => t('ironhud.more_damage', { pct: pm / 10 }), self = STATUSES[r.selfStatus || r.allyStatus], fire = r.patch && STATUSES[r.patch], lay = fire && fire.lays && STATUSES[fire.lays];
  const wide = r.kegs ? r.kegs.hitPm : r.lures ? r.lures.hitPm : r.slams ? r.slams.restPm : r.fuses ? r.fuses.hitPm : 0;
  return (r.few ? IK.row(t('ironhud.few', { n: r.few.n }), more(r.few.pm - 1000)) : '')
    + (r.vsStatus ? IK.row(t('ironhud.versus', { status: STATUSES[r.vsStatus.status].name }), more(r.vsStatus.pm - 1000)) : '')
    + (r.opens > 0 ? IK.row(t('ironhud.same_target'), more(r.opens)) : '')
    + (r.again ? IK.row(t('ironhud.cooldown_resets'), t('ironhud.target_death')) : '')
    + (r.leechPm > 0 ? IK.row(t('ironhud.healing'), t('ironhud.of_dealt', { pct: r.leechPm / 10 })) : '')
    + (self && self.echoes ? IK.row(t('ironhud.lasts'), secsWord(self.durationMs)) : '')
    + (self && self.quickPm ? IK.row(t('ironhud.attack_speed'), t('ironhud.more_for', { pct: self.quickPm / 10, secs: secsNum(self.durationMs) })) : '')
    + (self && self.takenPm > 0 ? IK.row(t('ironhud.taken'), t('ironhud.more_for', { pct: heldMorePct(self.takenPm), secs: secsNum(self.durationMs) })) : '')
    + (self && self.takenPm < 0 ? IK.row(t('ironhud.taken'), self.each ? t('ironhud.taken_less_hits', { pct: -heldMorePct(self.takenPm), n: r.selfStacks, secs: secsNum(self.durationMs) }) : t('ironhud.taken_less', { pct: -heldMorePct(self.takenPm), secs: secsNum(self.durationMs) })) : '')
    + (self && self.thorns ? IK.row(t('ironhud.to_attackers'), t('ironhud.of_basic', { pct: thornPct(self, k.version) })) + IK.row(t('ironhud.lasts'), secsWord(self.durationMs), { sub: true }) : '')
    /* what an Ultimate Ability leaves standing strikes for: a turret's shot, an ink copy's blow, a shot sent back */
    + (self && (self.shotPm || self.throwsPm) ? IK.row(t(self.throwsPm ? 'ironhud.to_attackers' : 'ironhud.damage'), t('ironhud.of_basic', { pct: hitPct(self.shotPm || self.throwsPm, k.pm) })) + IK.row(t('ironhud.lasts'), secsWord(self.durationMs), { sub: true }) : '')
    /* two axes in the air pass everyone near once a second (Let It Fly) */
    + (self && self.whirlsPm ? IK.row(t('ironhud.per_second'), t('ironhud.of_basic', { pct: hitPct(self.whirlsPm * 1000 / self.whirlsMs, k.pm) })) + IK.row(t('ironhud.lasts'), secsWord(self.durationMs - self.durationMs % 1000), { sub: true }) : '')
    /* and what a keg, a lit arrow, a scarecrow or a swung enemy lands on all that stand near */
    + (wide ? IK.row(t('ability.area_damage'), t('ironhud.of_basic', { pct: hitPct(wide, k.pm) })) : '')
    + (self && self.inks ? INK.map((k2) => IK.row(MONSTER_ROLES[k2.role].name, t('ironhud.of_basic_every', { pct: hitPct(k2.pm, k.pm), secs: dec(k2.everyMs / 1000) }))).join('') : '')
    + (r.pins ? IK.row(t('ironhud.second_hit'), t('ironhud.of_basic', { pct: hitPct(r.pins.hitPm, k.pm) })) : '')
    + (self && self.releases ? IK.row(t('ironhud.per_hit_taken'), t('ironhud.of_basic', { pct: thornPct(self, k.version) })) + IK.row(t('ironhud.lasts'), secsWord(self.durationMs), { sub: true }) : '')
    /* a readied edge lands on each of the next Basic Attacks and leaves its own status; a blade that circles cuts every second */
    + (self && self.edges ? IK.row(t('ironhud.extra_damage'), t('ironhud.times', { span: t('ironhud.of_basic', { pct: thornPct(self, k.version) }), n: r.selfStacks })) + IK.row(t('ironhud.lasts'), secsWord(self.durationMs), { sub: true })
      + statusRows({ status: self.edges }, k.version) : '')
    + (self && self.circles ? IK.row(t('ironhud.per_second'), t('ironhud.of_basic', { pct: tickPct(self, k.version) })) + IK.row(t('ironhud.lasts'), secsWord(self.durationMs), { sub: true }) : '')
    + (self && self.echoes ? IK.row(t('ironhud.lasts'), secsWord(self.durationMs)) : '')
    + (self && self.castPm ? IK.row(t('ironhud.next_cast', { action: nextCastName(self) }), more(self.castPm)) + (self.gathers ? IK.row(t('ironhud.per_hit_taken'), t('ironhud.adds_up_to', { pct: self.castPm / 10, max: (self.castPm * self.maxStacks) / 10 }), { sub: true }) : '')
      + IK.row(t('ironhud.lasts'), secsWord(self.durationMs), { sub: true }) : '')
    /* a readied swing (core/hunt/drag.js), and what a curse gives back */
    + (self && (self.feedsPm || self.shellsPm) ? IK.row(t(self.feedsPm ? 'ironhud.heal_per_enemy' : 'ironhud.shield_per_enemy'), t('ironhud.of_health', { pct: (self.feedsPm || self.shellsPm) / 10 })) : '')
    + (self && self.stallsMs ? IK.row(t('ability.delays'), secsWord(self.stallsMs)) : '')
    + (self && self.drinksPm ? IK.row(t('ironhud.healing'), t('ironhud.of_curses', { pct: self.drinksPm / 10 })) : '')
    + (self && (self.feedsPm || self.shellsPm || self.stallsMs || self.drinksPm) ? IK.row(t('ironhud.lasts'), secsWord(self.durationMs), { sub: true }) : '')
    + (r.costHpPm ? IK.row(t('ironhud.health_cost'), t('ironhud.of_health', { pct: r.costHpPm / 10 })) : '')
    + (r.sheds ? IK.row(t('ironhud.enemies_attack'), t('ironhud.other_heroes', { secs: secsNum(self.durationMs) })) : '')
    + (r.fx && r.fx.cleanse > 0 ? IK.row(t('ironhud.removes'), t('ironhud.harmful')) : '')
    /* ...a ground that only holds (Hammerfall's) burns nobody, and says no 0% */
    + (fire ? IK.row(fire.name, secsWord(fire.durationMs)) + (tickPct(fire, k.version) ? IK.row(t('ironhud.per_second'), t('ironhud.of_basic', { pct: tickPct(fire, k.version) }), { sub: true }) : '') : '')
    + (lay && lay.slowPm ? IK.row(t('ironhud.enemy_damage'), t('ironhud.less', { pct: heldLessPct(lay.slowPm) }), { sub: true }) : '');
}
/* What one cast lands, least to most: the hunt's own numbers while one runs, else the hero's (hit-numbers.js castAt); its share with no hero to read. */
function landsRow(k, live) {
  const r = k.row, lands = live && live.lands;
  const label = landsBlow(r) ? 'ironhud.damage' : shells(r) ? 'ironhud.shield' : Number.isInteger(r.healPm) || Number.isInteger(r.healHpPm) ? 'ironhud.healing' : null;
  if (!label) return '';
  if (lands) {
    const said = (x) => { const heal = r.fx && r.fx.hotAll, span = heal ? t('ironhud.span_over', { span: spanWords(x), secs: secsNum(r.fx.hotMs) }) : spanWords(x); return r.hits > 1 && landsBlow(r) ? t('ironhud.times', { span, n: r.hits }) : span; };
    return IK.row(t(label), said(lands.span)) + (lands.foe ? IK.row(t('ironhud.on_target'), said(lands.foe)) : '');
  }
  return IK.row(t(label), landsWords(k));
}

/* the rune a cast spends: carried, or bought at each use */
function runeRows(k, store) {
  const rune = k.rune;
  if (!rune || !rune.id) return '';
  return IK.row(t('ironhud.rune'), rune.name) + (rune.source !== 'store' ? IK.row(t('ironhud.runes_now'), whole(rune.have))
    : IK.row(t('ironhud.auto_buy'), t('ironhud.price_uses', { price: gold(rune.price), n: sheafOfStore(store.find((r) => r.id === rune.id)) })));
}

/** A loadout's name in the new interface: one nobody has named (the server's "Preset 2") is "Loadout 2", as the window that lists them says. */
export const loadoutName = (name) => { const m = /^Preset (\d+)$/.exec(name); return m ? t('ironhud.loadout_n', { n: Number(m[1]) }) : name; };

/** What a cast lands and what it takes, as rows. `live`: the hunt's own numbers, or null with no fight to read (the Loadouts window,
    ../windows/hunt-prep/loadout-bar.js); `store`: the shop's rows for the rune it spends, or null to leave the rune out. */
export function slotNumbers(k, live, store) {
  const mana = live ? live.mana : k.mana, cdMs = live ? live.cdMs : k.row.cdMs;
  return landsRow(k, live) + effectRows(k) + statusRows(k.row, k.version) + IK.row(t('ironhud.cooldown'), secsWord(cdMs)) + IK.row(t('ironhud.mana_cost'), mana > 0 ? whole(mana) : t('ironhud.none'))
    + (store ? runeRows(k, store) : '') + (k.row.ammo > 0 ? IK.row(t('ironhud.ammo_used'), whole(k.row.ammo)) : '');
}

/* What the slot is doing and why, first in its tooltip. */
function stateRows(v) {
  const { sl, st, why, cast: k, mana } = v, status = statusRow(statusWords(st), TONE[st.k]), hint = () => IK.row(t('ironhud.right_click'), t('ironhud.enable'));
  if (st.conflict) return status + line(t(!v.conflict || !v.conflict.pair ? 'ironhud.never' : v.conflictRank ? 'ironhud.never_pair' : 'ironhud.never_ultimate', { action: v.conflict && v.conflict.pair ? v.conflict.of : actionName(sl.action), n: v.conflictRank }), 'wait');
  switch (st.k) {
    case 'ready': return status + (v.read || !sl.conditions.length ? line(t('ironhud.met')) : '');
    case 'cast': return status + line(t('ironhud.in_use'));
    case 'cool': return status + leftRow(st.left);
    case 'off': return status + line(t('ironhud.auto_off')) + hint();
    case 'mana': return status + line(t('ironhud.need_mana', { n: whole(mana) }), 'mana') + (Number.isFinite(v.manaNow) ? IK.row(t('ironhud.mana_now'), whole(Math.floor(v.manaNow))) : '');
    case 'miss': return status + missingRows(why.code === 'ammo' ? null : runeWords(k.row.rune, 1));
    case 'lock': {
      const need = why.code === 'weapon' && v.facts.set && v.facts.set.discipline ? rowNeed(sl.action, { discipline: v.facts.set.discipline }) : null;
      return status + lockRows({ level: st.req ? { skill: st.skill, need: st.req, has: k.level } : null, weapon: need ? { need, worn: t('ironhud.arm_' + v.facts.set.discipline) } : null, text: why.text });
    }
    default: {
      if (why.code === 'party_only') return status + line(t('ironhud.wait_for', { what: t('ironhud.w_party') }), 'wait');
      const unmet = why.code.startsWith('never_') ? [] : unmetOf(sl, v.read);
      return status + (unmet.length ? waitRows(unmet) : line(why.text, 'wait'));
    }
  }
}

/**
 * An ability's tooltip. `v`: { sl, st, why, cast, rank (null for one not on the bar), conflict, conflictRank, role, store, facts (factsOf's
 * context), live (castView, else castAt), read (cast-view.js conditionsNow), manaNow }.
 */
export function slotTipHtml(v) {
  const { sl, st, why, cast: k, live } = v;
  if (!k) return IK.tip({ name: actionName(sl.action) }, statusRow(statusWords(st), TONE[st.k]) + (why ? line(why.text) : ''));
  const mana = live ? live.mana : k.mana;
  const body = stateRows({ ...v, mana }) + '<div class="ik-tip-rule"></div>' + saysHtml(sl.action.id)
    + slotNumbers(k, live, st.k === 'miss' || st.k === 'lock' ? null : v.store) + hintHtml(sl.action.id);
  const foot = v.rank === null || st.k === 'lock' ? '' : (v.rank ? IK.row(t('ironhud.priority'), String(v.rank)) : '') + (partyOnly(k.row, v.role) ? IK.row(t('ironhud.party_only'), t('ironhud.yes')) : '') + whenRows(sl);
  return IK.tip({ icon: ABILITY_ART.includes(sl.action.id) ? ABILITY_DIR + sl.action.id + '.png' : null, name: actionName(sl.action), sub: abilitySub(sl.action.id) }, body, foot);
}
