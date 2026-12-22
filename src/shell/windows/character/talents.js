// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/talents.js — THE TALENTS TAB: TWO WAYS TO SPEND POINTS, AND YOUR SKILLS WITH THEIR CHOICES
// (lane/talents-simple, 2026-12-19; Tyler the same day: "Simplify talents. Like way easier", "plan a route", "auto pick recommended route").
//
// The whole of Talents for a player who never opens the map:
//   the way      two presses. "Auto-pick recommended route": the server spends each point along the recommended road (`auto` 'party').
//                "Plan a route": the hero's own picks, paid in the order picked (`auto` 'route', 1360-talents-one-route.sql). Pressed exactly
//                while the server says so, or while a route is being planned here
//   the skills   the weapon's own skills, each opening on its two choices, 1 of 3. A planned or recommended pick says its Level. The stones between
//                choices are never shown: src/core/talent-picks.js puts them in the plan
//   Save route   one saved plan (hr_talent_build_save), then the way (hr_talent_auto_set): nothing is spent before it
// THE DRAFT (sc.tlDraft) is a form not sent yet, in memory, as a bar edit is: the server checks every node of it and every point it spends.
// IN A HUNT a hero's first answer counts at once (the section's `asks`); every later change waits for the hunt's end, and the tab says so.
// The full map (Vows, borrowed skills, one point at a time) is the Talents window, behind Advanced.
// ════════════════════════════════════════════════════════════════════════
import { talentsOf, totalsOf, PLAN_KEY } from '../../../session/talent-sections.js';
import { effectRows, effectParts, tipWords } from '../../talent-tips.js';
import { setTalentAuto, saveBuild, resetTalents } from '../../../session/talent-intents.js';
import { equipmentOf } from '../../../session/item-sections.js';
import { huntOf, settingsOf } from '../../../session/hunt-sections.js';
import { wornRoleKey, disciplineOf } from '../../../data/hunt-roles.js';
import { ITEMS } from '../../../data/items.js';
import { NODE_INDEX } from '../../../data/talents.js';
import { TALENT_SAYS } from '../../../data/talent-says.js';
import { TALENT_RESET } from '../../../data/talent-reset.js';
import { ABILITIES, heals } from '../../../data/abilities.js';
import { optionsOf, suggestedPick } from '../../../core/talents.js';
import { skillsOf, picksOf, choose, fillRoute, levelsOf, recommendedDraft } from '../../../core/talent-picks.js';
import { movesOnBar } from '../../spell-news.js';
import { talentAsk } from '../../talent-ask.js';
import { actionIconHtml } from '../../widgets/bits.js';
import { rows, text, prop, attr, cls, element } from '../../../render/paint.js';
import { whole, gold } from '../../../render/format.js';
import { runIntent } from '../../intent-words.js';
import { t } from '../../../render/player-text.js';
import { dec } from '../../../data/lang.js';
import '../../../data/text/late/talents.js';
import { uiIron } from '../../../render/ui-skin.js';
import { POWER_LEDGER } from '../../../data/power-ledger.js';

/* the tab's name and whether it is offered are its door's (./talents-door.js): this card loads the first time the tab is shown */

/* the worn set's role key (the same the server's hr_hunt_weapon_of reads), for the weapon's own skills */
const roleKeyOf = (cs) => { const eq = /** @type {{ weapon?: string }} */ (equipmentOf(cs) || {}); return eq && eq.weapon && ITEMS[eq.weapon] ? wornRoleKey(eq, ITEMS) : null; };
/* the recommended route is a party's (the company joins at Level 5, 17 section 13) */
const PLAN = 'party';
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const roadsOf = (cs) => talentsOf(cs, roleKeyOf(cs), PLAN);
const moveName = (m) => (ABILITIES[m] ? ABILITIES[m].n : m);
const pickOf = (id, pick) => optionsOf(NODE_INDEX[id]).find((o) => o.id === pick) || null;
const pickName = (id, pick) => { const o = pickOf(id, pick); return o ? o.n : ''; };
/* the guide's cards, by the way chosen: what each points at (a class of this tab) */
const GUIDE = Object.freeze({
  route: Object.freeze([['route_1', 'hw-tl-skills'], ['route_2', 'hw-tl-skills'], ['route_3', 'hw-tl-acts']]),
  party: Object.freeze([['auto_1', 'hw-tl-skills'], ['auto_2', 'hw-tl-next'], ['auto_3', 'hw-tl-ways']]),
});

/** The tab's skeleton. */
export function talentsHtml() {
  const way = (k) => '<button type="button" class="hw-tl-way" data-hs-act="tl-way" data-way="' + k + '" aria-pressed="false"><b></b><small></small></button>';
  return '<section class="hw-cs-talents">'
    + '<div class="hw-tl-guide" role="status" hidden><small class="hw-tl-guide-n"></small><p></p><div class="hw-tl-row">'
    + '<button type="button" class="hh-tool is-link" data-hs-act="tl-guide-end"></button><button type="button" class="hh-tool is-primary" data-hs-act="tl-guide-next"></button></div></div>'
    + '<p class="hw-tl-points"></p>'
    + '<div class="hw-tl-ways" role="group">' + way('route') + way('party') + '</div>'
    + '<p class="hw-tl-next"></p><p class="hs-note hw-tl-when"></p>'
    + '<ol class="hw-tl-skills"></ol>'
    + '<div class="hw-tl-acts"><p class="hh-intent-msg" role="status" aria-live="polite"></p><div class="hw-tl-row">'
    + '<button type="button" class="hh-tool is-link" data-hs-act="tl-fill"></button><button type="button" class="hh-tool" data-hs-act="tl-undo"></button>'
    + '<button type="button" class="hh-tool is-primary" data-hs-act="tl-save"></button></div></div>'
    /* WHAT THE TALENTS GIVE IN ALL (Tyler 2026-12-06): one running sum at the hero's Level, folded */
    + '<details class="hw-tl-gives"><summary class="hw-tl-total-h"></summary><ul class="hw-ledger hw-tl-total"></ul><p class="hs-note hw-tl-total-note"></p></details>'
    + '<div class="hw-tl-row hw-tl-more"><button type="button" class="hh-tool is-link" data-hs-act="tl-guide"></button>'
    + '<button type="button" class="hh-tool is-link" data-hs-act="tl-reset"></button>'
    + '<button type="button" class="hh-tool is-link hw-tl-map" data-hs-open="talents"></button></div></section>';
}

/* what the tab shows now: the way, the draft on screen, its picks and their Levels */
function viewOf(cs, sc) {
  const tl = roadsOf(cs), disc = disciplineOf(roleKeyOf(cs)), ask = talentAsk(cs);
  if (!tl) return null;
  const saved = own(tl.builds, PLAN_KEY) ? tl.builds[PLAN_KEY] : null;
  const planning = ask.planning || tl.auto === 'route';
  const auto = !ask.planning && !!tl.auto && tl.auto !== 'route';
  const dirty = planning && sc.tlDraft !== undefined;
  const draft = !disc ? null : planning ? (dirty ? sc.tlDraft : saved)
    : auto ? (saved ? fillRoute(tl.nodes, saved, disc) : recommendedDraft(tl.nodes, disc, PLAN)) : saved;
  const h = huntOf(cs), hunting = !!h && !h.ended;
  return { tl, disc, ask, saved, planning, auto, dirty, draft, hunting,
    picks: picksOf(tl.nodes, draft), levels: levelsOf(tl.nodes, draft, tl.spent) };
}

/* the one line under the two ways: what happens next */
function nextWords(v) {
  if (!v.disc) return t('talents.no_weapon');
  if (!v.planning && !v.auto) return t('talents.choose_way');
  const n = v.picks[0];
  if (!n) return v.auto || skillsOf(v.disc).every((s) => s.choices.every((id) => own(v.tl.nodes, id))) ? t('talents.all_chosen') : t('talents.pick_first');
  const name = pickName(n.id, n.pick), level = v.levels[n.id];
  return !level ? '' : level <= v.tl.level ? t('talents.next_now', { move: moveName(NODE_INDEX[n.id].move), name }) : t('talents.next_at', { move: moveName(NODE_INDEX[n.id].move), name, level: whole(level) });
}

/** Patch the tab. */
export function patchTalents(body, ctx, sc) {
  const cs = ctx.character;
  const root = body.querySelector('.hw-cs-talents');
  const v = viewOf(cs, sc);
  if (!v) return;
  const { tl, ask } = v;
  text(root.querySelector('.hw-tl-points'), tl.left ? t('talents.points_left', { count: tl.left }) : t('talents.points_all'));
  cls(root.querySelector('.hw-tl-points'), 'is-left', tl.left > 0);
  for (const b of root.querySelectorAll('.hw-tl-way')) {
    const k = b.getAttribute('data-way');
    text(b.querySelector('b'), t('talents.way_' + k));
    text(b.querySelector('small'), t(k === 'party' && v.saved && v.picks.length ? 'talents.way_party_after' : 'talents.way_' + k + '_says'));
    /* what each way does is read while choosing; a chosen way keeps the room for the skills */
    prop(b.querySelector('small'), 'hidden', (v.planning || v.auto) && !(k === 'party' && v.planning && v.picks.length));
    attr(b, 'aria-pressed', String(k === 'route' ? v.planning : v.auto));
    prop(b, 'disabled', sc.pending || !v.disc);
  }
  text(root.querySelector('.hw-tl-next'), nextWords(v));
  text(root.querySelector('.hw-tl-when'), v.hunting && v.dirty ? t('talents.in_hunt') : '');
  patchSkills(root, ctx, sc, v);
  text(root.querySelector('.hh-intent-msg'), sc.msg);
  const act = (k, words, on, off) => { const b = root.querySelector('[data-hs-act="' + k + '"]'); text(b, words); prop(b, 'hidden', !on); prop(b, 'disabled', !!off); };
  const open = !!v.disc && skillsOf(v.disc).some((s) => s.choices.some((id) => !own(tl.nodes, id) && !v.picks.some((p) => p.id === id)));
  act('tl-fill', t('talents.fill'), v.planning && open, sc.pending);
  act('tl-undo', t('talents.undo'), v.dirty || (ask.planning && tl.auto !== null), sc.pending);
  act('tl-save', t('talents.save_route'), v.dirty || (v.planning && tl.auto !== 'route' && !!v.saved), sc.pending);
  cls(root, 'is-acts', v.planning && !!v.disc);
  patchTotals(root, ctx, tl, roleKeyOf(cs));
  act('tl-guide', t('talents.guide_again'), !!v.disc && !ask.guide);
  patchReset(root, sc, v);
  text(root.querySelector('.hw-tl-map'), t('talents.advanced'));
  patchGuide(root, sc, v);
}

/* THE SKILLS: one open at a time. In a plan, the first skill with a choice still to make opens by itself */
function patchSkills(root, ctx, sc, v) {
  const set = settingsOf(ctx.character), bar = set ? movesOnBar(set) : null;
  const list = v.disc ? skillsOf(v.disc) : [];
  const planned = new Map(v.picks.map((p) => [p.id, p.pick]));
  const held = (id) => (own(v.tl.nodes, id) ? v.tl.nodes[id] : null), iron = uiIron(ctx.doc);
  if (sc.tlOpen === undefined && list.length) sc.tlOpen = (list.find((s) => s.choices.some((id) => !held(id) && !planned.has(id))) || list[0]).move;
  rows(root.querySelector('.hw-tl-skills'), list, {
    key: (s) => s.move,
    /* its own class first: window-fit.js takes rows alike by tag and first class, and an open skill and its options are read by scrolling, never put off whole */
    build: (s) => element(ctx.doc, '<li class="is-' + s.move + ' hw-tl-skill"><button type="button" class="hw-tl-head" data-hs-act="tl-skill" data-move="' + s.move + '" aria-expanded="false">'
      + '<span class="hw-ico" aria-hidden="true">' + actionIconHtml(ctx.glyphs, { type: 'ability', id: s.move }) + '</span><span class="hw-line-name"><b></b><small></small>'
      + (iron ? '<small class="hw-tl-off"></small>' : '') + '</span></button>'
      + '<div class="hw-tl-body">' + s.choices.map((id) => '<section data-choice="' + id + '"><h4></h4><ul class="hw-ledger">'
        + optionsOf(NODE_INDEX[id]).map((o) => '<li class="is-' + o.id + ' hw-line" data-pick="' + o.id + '"><span class="hw-line-name"><b></b><small class="hw-tl-says"></small></span>'
          + '<span class="hw-tl-flag"></span><button type="button" class="hh-tool" data-hs-act="tl-pick" data-node="' + id + '" data-pick="' + o.id + '"></button></li>').join('') + '</ul></section>').join('')
      + '</div></li>'),
    patch: (li, s) => {
      const on = sc.tlOpen === s.move;
      attr(li.querySelector('.hw-tl-head'), 'aria-expanded', String(on));
      cls(li, 'is-open', on);
      text(li.querySelector('.hw-tl-head b'), moveName(s.move));
      const made = s.choices.map((id) => (held(id) ? pickName(id, held(id)) : planned.has(id) ? t('talents.pick_at', { name: pickName(id, planned.get(id)), level: whole(v.levels[id] || 0) }) : '')).filter(Boolean);
      const off = bar && !bar.has(s.move) ? [t('talents.not_on_bar')] : [], offEl = li.querySelector('.hw-tl-off');
      /* the new interface sets "Not on Action Bar" apart, its own line in the warning colour (critic audit 2026-12-21 P2-6: it read as one of the Levels) */
      if (offEl) text(offEl, off.join(''));
      text(li.querySelector('.hw-tl-head small'), (made.length ? made : [t('talents.choices_open', { count: s.choices.length })]).concat(offEl ? [] : off).join(', '));
      cls(li, 'is-made', made.length > 0);
      if (!on) return;
      s.choices.forEach((id, i) => {
        const box = li.querySelector('[data-choice="' + id + '"]'), got = held(id), want = planned.get(id);
        text(box.querySelector('h4'), t('talents.choice_n', { n: i + 1 }));
        const best = suggestedPick(NODE_INDEX[id], PLAN);
        for (const row of box.querySelectorAll('li')) {
          const o = pickOf(id, row.getAttribute('data-pick')), mine = got === o.id || (!got && want === o.id);
          cls(row, 'is-current', mine);
          text(row.querySelector('b'), o.id === best ? t('talents.recommended', { name: o.n }) : o.n);
          /* its effects as label/value rows at the hero's Level (CLAUDE.md §11); words only where the option names no number */
          const says = row.querySelector('.hw-tl-says'), parts = iron ? effectParts(NODE_INDEX[id], o, v.tl.level) : [];
          if (parts.length) fxRows(ctx, says, parts);
          else text(says, effectRows(NODE_INDEX[id], o, v.tl.level) || (TALENT_SAYS[o.id] ? t('talents.say_' + TALENT_SAYS[o.id]) : tipWords(NODE_INDEX[id], o, v.tl.level)));
          text(row.querySelector('.hw-tl-flag'), !mine || (v.planning && !got) ? '' : got ? t('talents.owned') : t('talents.level', { level: whole(v.levels[id] || 0) }));
          const b = row.querySelector('button');
          text(b, mine ? t('talents.unpick') : t('talents.pick'));
          prop(b, 'hidden', !v.planning || !!got);
          prop(b, 'disabled', sc.pending);
          attr(b, 'aria-pressed', String(mine));
        }
      });
    },
  });
}

/* AN OPTION'S EFFECTS, ONE A LINE WITH ITS SENSE (?ui=iron; talent-tips.js effectParts): what helps the hero in the gain colour, the price paid in the
   cost colour, and the size it grows to as the line's tooltip, so "+0.5%" at Level 9 reads as the start of "+30%" (the owner's ruling: a talent's
   number is shown at the hero's Level) */
function fxRows(ctx, says, parts) {
  if (says.firstChild && says.firstChild.nodeType === 3) says.textContent = '';
  rows(says, parts, {
    key: (x) => x.text,
    build: () => element(ctx.doc, '<span class="hw-tl-fx"></span>'),
    patch: (el, x) => { text(el, x.text); attr(el, 'data-tone', x.tone || null); attr(el, 'title', x.full ? t('talents.fx_full', { level: whole(POWER_LEDGER.rampLevel), fx: x.full }) : null); },
  });
}

/* START OVER (1063 hr_talent_reset): every point back at the section's quoted price; the first press asks */
function patchReset(root, sc, v) {
  const rq = v.tl.spent > 0 ? v.tl.reset : null, b = root.querySelector('[data-hs-act="tl-reset"]');
  if (!rq || sc.tlReset !== rq.price) sc.tlReset = null;
  const price = rq ? (rq.price ? gold(rq.price) : t('talents.reset_free')) : '';
  prop(b, 'hidden', !(v.tl.spent > 0));
  /* the one Talents press the server keeps for town (1366-talents-in-hunt.sql) */
  text(b, v.hunting ? t('talents.start_over_town') : !rq ? t('talents.reset_none') : t(sc.tlReset === null ? 'talents.start_over' : 'talents.start_over_ask', { price }));
  prop(b, 'disabled', v.hunting || sc.pending || !rq);
}

/* THE SHORT GUIDE (talent-ask.js starts it with the first answer): one card at a time, the part it speaks of outlined */
function patchGuide(root, sc, v) {
  const g = v.ask.guide, list = g ? GUIDE[g.way] : null, card = list && list[g.at];
  const box = root.querySelector('.hw-tl-guide');
  prop(box, 'hidden', !card);
  for (const c of ['hw-tl-skills', 'hw-tl-acts', 'hw-tl-next', 'hw-tl-ways']) cls(root.querySelector('.' + c), 'is-guided', !!card && card[1] === c);
  const turned = sc.tlCard !== card;
  sc.tlCard = card;
  if (!card) return;
  text(box.querySelector('small'), t('talents.guide_n', { n: g.at + 1, of: list.length }));
  /* the free reset's Level is the data row's (src/data/talent-reset.js), the same number the server's quote reads (hr_level_costs) */
  text(box.querySelector('p'), t('talents.guide_' + card[0], { level: TALENT_RESET.freeUntilLevel }));
  text(box.querySelector('[data-hs-act="tl-guide-end"]'), t('talents.guide_skip'));
  prop(box.querySelector('[data-hs-act="tl-guide-end"]'), 'hidden', g.at === list.length - 1);
  text(box.querySelector('[data-hs-act="tl-guide-next"]'), t(g.at === list.length - 1 ? 'talents.guide_done' : 'talents.guide_next'));
  /* a card turned to: the part it speaks of comes up under it (a phone's sheet shows little else) */
  if (turned && g.at > 0) root.querySelector('.' + card[1]).scrollIntoView({ block: card[1] === 'hw-tl-acts' ? 'nearest' : 'start' });
}

/* a signed number as the totals read it: +1, −0.6 (a true minus sign) */
const signed = (v) => (v > 0 ? '+' : '−') + dec(Math.abs(v));
const pctOf = (pm) => signed(Math.round(pm) / 10);
const secOf = (ms) => signed(Math.round(ms / 100) / 10);
/* a move's sum, its parts in one line ("Reach +1, Damage −0.6%"), or one a line (`sep` '\n', the new interface) */
function moveWords(o, sep = ', ') {
  const out = [];
  if (o.outPm) out.push(t(ABILITIES[o.move] && heals(ABILITIES[o.move]) ? 'talents.total_out_heal' : 'talents.total_out_damage', { value: pctOf(o.outPm) }));
  if (o.cdMs) out.push(t('talents.total_cd', { value: secOf(o.cdMs) }));
  if (o.cdPm) out.push(t('talents.total_cd_pm', { value: pctOf(o.cdPm) }));
  if (o.mana) out.push(t('talents.total_mana', { value: signed(o.mana) }));
  if (o.manaPm) out.push(t('talents.total_mana_pm', { value: pctOf(o.manaPm) }));
  if (o.r || o.radius) out.push(t('talents.total_reach', { value: signed((o.r || 0) + (o.radius || 0)) }));
  if (o.maxHits) out.push(t('talents.total_hits', { value: signed(o.maxHits) }));
  if (o.statusMs) out.push(t('talents.total_status', { value: secOf(o.statusMs) }));
  if (o.holdMs) out.push(t('talents.total_hold', { value: secOf(o.holdMs) }));
  if (o.penaltyPm) out.push(t('talents.total_borrowed', { value: pctOf(-o.penaltyPm) }));
  return out.join(sep);
}
/* a condition's label: "In a party", "After Turning Blow (4 s)" */
function whenWords(w) {
  const m = /^cast:([a-z_]+):(\d+)$/.exec(w);
  if (m) return t('talents.total_when_cast', { move: ABILITIES[m[1]] ? ABILITIES[m[1]].n : m[1], sec: whole(Number(m[2]) / 1000) });
  return t('talents.total_when_' + w);
}
const powerWords = (r) => [r.offense ? t('talents.total_damage') + ' ' + t('talents.total_pct', { value: signed(r.offense) }) : '',
  r.defense ? t('talents.total_taken') + ' ' + t('talents.total_pct', { value: signed(-r.defense) }) : ''].filter(Boolean).join(', ');

/* THE TOTAL GAINED (session/talent-sections.js totalsOf): what the server's build gives at the hero's Level, line by line */
function patchTotals(root, ctx, tl, roleKey) {
  const disc = disciplineOf(roleKey);
  const tot = tl && disc ? totalsOf(tl.nodes, disc, tl.level) : null;
  /* the new interface writes a row's several effects one a line, never a chain (critic audit 2026-12-21 P2-6) */
  const lines = [], sep = uiIron(ctx.doc) ? '\n' : ', ';
  if (tot) {
    if (tot.offense) lines.push({ key: 'off', name: t('talents.total_damage'), value: t('talents.total_pct', { value: signed(tot.offense) }) });
    if (tot.defense) lines.push({ key: 'def', name: t('talents.total_taken'), value: t('talents.total_pct', { value: signed(-tot.defense) }) });
    for (const w of tot.when) lines.push({ key: 'w:' + w.when, name: whenWords(w.when), value: powerWords(w) });
    for (const o of tot.moves) lines.push({ key: 'm:' + o.move, name: ABILITIES[o.move] ? ABILITIES[o.move].n : o.move, value: moveWords(o, sep) });
    for (const x of tot.extras) lines.push({ key: 'x:' + x.n, name: x.n, value: sep === ', ' ? tipWords(x.node, x.pick, tot.level) : tipWords(x.node, x.pick, tot.level).split(' · ').join(sep) });
    if (tot.idle > 0) lines.push({ key: 'idle', name: t('talents.total_idle'), value: whole(tot.idle) });
  }
  text(root.querySelector('.hw-tl-total-h'), tot ? t('talents.total_head', { level: whole(tot.level) }) : '');
  prop(root.querySelector('.hw-tl-gives'), 'hidden', !tot);
  text(root.querySelector('.hw-tl-total-note'), !tot ? '' : lines.length ? t('talents.total_full') : t('talents.total_none'));
  rows(root.querySelector('.hw-tl-total'), lines, {
    key: (r) => r.key,
    build: () => element(ctx.doc, '<li class="hw-line"><span class="hw-line-name"><b></b><small></small></span></li>'),
    patch: (li, r) => { text(li.querySelector('b'), r.name); text(li.querySelector('small'), r.value); },
  });
}

/* what an answer spent, in words */
const spentWords = (r, none) => (r.spent ? (r.spent === 1 ? t('talents.spent_one') : t('talents.spent_many', { count: whole(r.spent) })) : none);

/* the recommended route from now on (every point left is spent at once) */
const autoPick = async (ctx, cs, sc) => { const r = await setTalentAuto(ctx.account, cs, PLAN); if (r.ok) { talentAsk(cs).planning = false; sc.tlDraft = undefined; } return r; };
/* TWO intents, each the server's: the plan (when it changed), then the way that pays it. A refused plan turns nothing on */
const saveRoute = async (ctx, cs, sc, draft, dirty) => {
  if (dirty) {
    const saved = await saveBuild(ctx.account, cs, PLAN_KEY, draft);
    if (!saved.ok) return saved;
  }
  const r = await setTalentAuto(ctx.account, cs, 'route');
  if (r.ok) { talentAsk(cs).planning = false; sc.tlDraft = undefined; }
  return r;
};

/** One press on the tab; true when it was the tab's. */
export function actTalents(ctx, sc, action, ev, el, repaint) {
  if (ev.type !== 'click' || !/^tl-/.test(String(action))) return false;
  const cs = ctx.character, v = viewOf(cs, sc);
  if (!v || sc.pending) return true;
  const { tl, ask } = v;
  const again = () => { repaint(); return true; };
  if (action === 'tl-skill') { const m = el.getAttribute('data-move'); sc.tlOpen = sc.tlOpen === m ? null : m; return again(); }
  if (action === 'tl-guide') { ask.guide = { way: v.planning ? 'route' : 'party', at: 0 }; return again(); }
  if (action === 'tl-guide-end') { ask.guide = null; return again(); }
  if (action === 'tl-guide-next') { const g = ask.guide; ask.guide = g && g.at + 1 < GUIDE[g.way].length ? { way: g.way, at: g.at + 1 } : null; return again(); }
  if (!v.disc) return true;
  if (action === 'tl-way') {
    const way = el.getAttribute('data-way');
    sc.msg = '';
    if (way === 'route') { if (!v.planning) { ask.planning = true; sc.tlDraft = undefined; sc.tlOpen = undefined; } return again(); }
    if (v.auto) return true;
    if (tl.auto && tl.auto !== 'route') { ask.planning = false; sc.tlDraft = undefined; return again(); }   // planning left unsaved: the server's way stands
    runIntent(sc, repaint, () => autoPick(ctx, cs, sc),
      t('talents.spending'), (r) => spentWords(r, t('talents.way_party_on')), cs);
    return true;
  }
  if (action === 'tl-pick' && v.planning) {
    const node = el.getAttribute('data-node'), next = choose(tl.nodes, v.draft, node, el.getAttribute('data-pick'), v.disc);
    const was = new Set(v.picks.map((p) => p.id)), added = picksOf(tl.nodes, next).filter((p) => !was.has(p.id) && p.id !== node);
    sc.tlDraft = next;
    /* a skill reached only through another skill's choice brings that choice with it, and says so */
    sc.msg = added.length ? t('talents.added_first', { name: added.map((p) => moveName(NODE_INDEX[p.id].move) + ': ' + pickName(p.id, p.pick)).join(', ') }) : '';
    return again();
  }
  if (action === 'tl-fill' && v.planning) { sc.tlDraft = fillRoute(tl.nodes, v.draft, v.disc); sc.msg = ''; return again(); }
  if (action === 'tl-undo') { sc.tlDraft = undefined; ask.planning = false; sc.msg = ''; return again(); }
  if (action === 'tl-save' && v.planning) {
    runIntent(sc, repaint, () => saveRoute(ctx, cs, sc, v.draft, v.dirty), t('talents.planning'), (r) => [t('talents.route_saved'), spentWords(r, '')].filter(Boolean).join('. '), cs);
    return true;
  }
  if (action === 'tl-reset') {
    const rq = tl.spent > 0 ? tl.reset : null;
    if (!rq || v.hunting) return true;
    if (sc.tlReset !== rq.price) { sc.tlReset = rq.price; return again(); }
    sc.tlReset = null;
    /* the standing rule would walk every point back at the next Level, so the reset turns it off first (a refused Off sends no reset) */
    runIntent(sc, repaint, async () => {
      if (tl.auto) { const off = await setTalentAuto(ctx.account, cs, null); if (!off.ok) return off; }
      return resetTalents(ctx.account, cs, rq.price);
    }, t('talents.resetting'), () => t('talents.reset_done', { count: tl.spent }), cs);
    return true;
  }
  return true;
}
