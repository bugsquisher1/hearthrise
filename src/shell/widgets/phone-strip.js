// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/phone-strip.js — THE BOX OVER THE PHONE'S BOTTOM (the new phone look, ./phone-hud.js mounts it): what the hero on screen
// does, in one place, with the presses that go with it.
//
//   in town     the hero's name and Stamina over Hunt, Train and Work
//   training    the skill, its bar, XP an hour and what the next level takes, over Report and Stop Training
//   a job       the trade and the time left, over Work
//   a hunt      Party XP/h, Profit/h, Kills and Stamina over Analyzer, Supplies and Leave Hunt
//   a report    a row of its own over the box while the last hunt's report or a sealed Rare waits
//
// Leave Hunt asks in the same box, in the genre's words; a Stop Training asks only when an hour is paid for (it is not given back).
// Every number is the envelope's, through the readers the Analyzer, the Training window and the hunt's plate use. Its writes are leaveNow's.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import '../../data/text/late/entry.js';
import '../../data/text/late/crew.js';
import '../../data/text/late/early.js';
import '../../data/text/late/yard.js';
import '../../data/text/late/phone.js';
import { ANALYZER_RATE_AFTER_MS } from '../../data/hunt-sessions.js';
import { TRADES } from '../../data/trades.js';
import { attr, cls, prop, style, text, element } from '../../render/paint.js';
import { shortTime, timeLeft, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { connection } from '../../net/connection.js';
import { track } from '../../net/observability.js';
import { analyzerOf, huntOf, isPremium, partyOf, serverNowOf, sessionClockMs, staminaOf } from '../../session/hunt-sections.js';
import { nameOf, skillLevelsOf } from '../../session/item-sections.js';
import { huntName } from '../../session/party-sections.js';
import { unopenedOf } from '../../session/piece-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import { summariesOf, summaryDone } from '../../hunt-view/summary-recorder.js';
import { heroNow, partyNow } from '../hud-predict.js';
import { refusalText } from '../intent-words.js';
import { launcherRows } from '../launcher.js';
import { leaveNow } from '../return-report.js';
import { trainingNowOf } from '../training-now.js';
import { skillWord } from '../training-words.js';
import { laterWords } from './analyzer.js';
import { leavingLine } from './hunt-topbar.js';
import { leaveOwnWordOf } from './party-leave.js';

const TWICE_MS = 600;   // a double tap's second half
const ASK_MS = 10000;   // the hunt plate's own patience with a question nobody answers (hunt-topbar.js SURE_MS)
const REPORT_MS = 24 * 3600000;   // an older hunt's report is Hunt History's
/* the presses in town: the window, its word and its picture (phone-hud.css) */
const DOORS = Object.freeze([['hunts', 'battle.hunt', 'map'], ['training', 'phone.train', 'melee'], ['skills-trade', 'entry.work', 'work']]);

/** What the hero on screen does: 'hunt', 'train', 'job' or 'rest'. Pure over the sections. */
export function doingOf(cs) {
  const h = huntOf(cs);
  if (trainingNowOf(cs, serverNowOf(cs))) return 'train';
  return h && !h.ended ? 'hunt' : openJobOf(cs) ? 'job' : 'rest';
}

/** The hunt's four figures: [label, value, tone]. A rate reads a dash until the server rates the hunt. Pure over the sections. */
export function huntFigures(cs) {
  const a = analyzerOf(cs), crew = partyOf(cs), all = !!a && !!a.party && !!crew && crew.members.length > 1, v = !a ? null : all ? partyNow(cs, a.party) : heroNow(cs, a.hero);
  const ph = v && v.rated ? v.perHour : null, premium = isPremium(cs), profit = ph ? (premium ? ph.balance : ph.goldAndLoot) : null, stam = staminaOf(cs);
  return [[t(all ? 'ironhud.party_xp' : 'yard.xp_h'), ph ? whole(ph.levelXp) : '–', ''],
    [t(premium ? 'hud.an_hero_profit' : 'hud.an_hero_loot'), Number.isFinite(profit) ? (profit > 0 && premium ? '+' : '') + whole(profit) : '–', Number.isFinite(profit) && profit < 0 ? 'is-loss' : 'is-gold'],
    [t('hud.an_kills'), v && Number.isFinite(v.kills) ? whole(v.kills) : '–', ''],
    [t('hud.stam_head'), stam && Number.isFinite(stam.shownMs) ? shortTime(stam.shownMs) : '–', stam && stam.shownMs < 60000 ? 'is-loss' : '']];
}

/** The report that waits: { hunt, seals }, or null. A hunt still on has its own box. Pure over the sections. */
export function reportWaiting(cs, nowMs) {
  const h = huntOf(cs), last = summariesOf(cs)[0], seals = unopenedOf(cs).length;
  if ((h && !h.ended) || !last || last.train) return null;
  const fresh = !summaryDone(cs, last.id) && Number.isFinite(last.at) && nowMs - last.at < REPORT_MS;
  return fresh || seals ? { hunt: last.hunt, seals } : null;
}

const btn = (act, more = '') => '<button type="button" class="hh-tool' + more + '" data-ph="' + act + '"></button>';
const html = '<section class="ph-strip"><button type="button" class="ph-ready" data-ph="report" hidden><i aria-hidden="true"></i><span><b></b><small></small></span><em></em></button>'
  + '<div class="ph-box"><div class="ph-line"><b class="ph-who"><span></span><i></i></b><span class="ph-what"><small></small><span></span></span></div><div class="ph-xp" hidden><i></i></div><div class="ph-line is-under"><span class="ph-rate"></span><span class="ph-next"></span></div>'
  + '<dl class="ph-figs" hidden>' + '<div><dt></dt><dd></dd></div>'.repeat(4) + '</dl><p class="ph-said" role="status" aria-live="polite"></p>'
  + '<div class="ph-acts">' + DOORS.map(([win, , pic]) => '<button type="button" class="hh-tool" data-ph="open" data-win="' + win + '" data-pic="' + pic + '"><i aria-hidden="true"></i><span></span></button>').join('')
  + btn('report') + btn('analyzer') + btn('supplies') + btn('leave') + btn('stay') + btn('go', ' is-primary') + '</div></div></section>';

/** The box: { el, patch(), act(what, press) }. `act` answers true when the press was the box's own. */
export function mountStrip(ctx) {
  const root = element(ctx.doc, html), q = (s) => root.querySelector(s), box = q('.ph-box'), acts = q('.ph-acts');
  const st = { ask: 0, sent: false, said: '', since: null, doing: '' };
  const press = (act) => acts.querySelector('[data-ph="' + act + '"]');
  for (const [win, key] of DOORS) text(acts.querySelector('[data-win="' + win + '"] > span'), t(key));
  text(press('report'), t('hud.ir_report')); text(press('analyzer'), t('hud.top_details_word')); text(press('supplies'), t('ironhud.supplies'));

  function patch() {
    const cs = ctx.character, doing = doingOf(cs), now = serverNowOf(cs), train = doing === 'train' ? trainingNowOf(cs, now) : null, job = doing === 'job' ? openJobOf(cs) : null, hunt = doing === 'hunt';
    if (st.doing !== doing) Object.assign(st, { doing, ask: 0, said: '', sent: false });
    if (st.ask && ctx.now() - st.ask > ASK_MS) st.ask = 0;
    attr(root, 'data-doing', doing);
    /* the report that waits */
    const wait = reportWaiting(cs, now ?? Date.now()), row = q('.ph-ready');
    prop(row, 'hidden', !wait);
    if (wait) {
      text(row.querySelector('b'), huntName(wait.hunt));
      text(row.querySelector('small'), t('summary.rp_done') + (wait.seals ? ' · ' + t('phone.seals', { count: wait.seals }) : ''));
      text(row.querySelector('em'), t('phone.open_report'));
      cls(row, 'is-sealed', wait.seals > 0);
    }
    /* who, and what they are at */
    const stam = staminaOf(cs), lv = train ? (skillLevelsOf(cs) || {})[train.skill] || null : null;
    prop(q('.ph-line'), 'hidden', hunt); prop(q('.ph-line.is-under'), 'hidden', !train); prop(q('.ph-xp'), 'hidden', !train && !job); prop(q('.ph-figs'), 'hidden', !hunt);
    text(q('.ph-who > span'), nameOf(cs) || '');
    text(q('.ph-who > i'), train ? [skillWord(train.skill), lv ? lv.level : ''].join(' ').trim() : job ? (TRADES[job.trade] || { name: '' }).name : '');
    text(q('.ph-what > span'), train ? (train.leftMs === null ? '' : timeLeft(train.leftMs)) : job ? (job.endsAt > now ? timeLeft(job.endsAt - now) : '') : stam && Number.isFinite(stam.shownMs) ? shortTime(stam.shownMs) : '');
    text(q('.ph-what > small'), doing === 'rest' ? t('hud.stam_head') : '');
    if (train || job) style(q('.ph-xp > i'), 'width', (100 * (train ? (lv && lv.need > 0 ? lv.into / lv.need : 0) : Math.max(0, Math.min(1, (now - job.startedAt) / Math.max(1, job.endsAt - job.startedAt))))).toFixed(1) + '%');
    if (train) {
      text(q('.ph-rate'), [train.xpH === null ? '' : whole(train.xpH) + ' ' + t('yard.xp_h'), train.feeH ? t('yard.fee_h', { gold: whole(train.feeH) }) : ''].filter(Boolean).join(' · '));
      text(q('.ph-next'), lv && lv.need > 0 ? t('phone.xp_to', { xp: whole(lv.need - lv.into), level: lv.level + 1 }) : '');
    }
    if (hunt) huntFigures(cs).forEach(([k, v, tone], i) => { const d = q('.ph-figs').children[i]; text(d.firstChild, k); text(d.lastChild, v); cls(d, 'is-loss', tone === 'is-loss'); cls(d, 'is-gold', tone === 'is-gold'); });
    /* the presses */
    const asks = st.ask > 0, out = hunt || !!train, own = hunt ? leaveOwnWordOf(ctx.account, cs) : null, leave = train ? t('training.press_stop') : own || t('hud.top_leave_aria');
    const rows = doing === 'rest' ? launcherRows(ctx) : [];
    for (const [win] of DOORS) { const b = acts.querySelector('[data-win="' + win + '"]'); prop(b, 'hidden', doing === 'job' ? win !== 'skills-trade' : doing !== 'rest' || !rows.some((r) => r.id === win)); cls(b, 'is-primary', win === 'hunts'); }
    for (const [act, on] of /** @type {[string, boolean][]} */ ([['report', !!train && !asks], ['analyzer', hunt && !asks], ['supplies', hunt && !asks], ['leave', out && !asks], ['stay', out && asks], ['go', out && asks]])) prop(press(act), 'hidden', !on);
    text(press('leave'), train ? t('training.press_stop') : t('hud.top_leave_aria')); text(press('go'), leave); text(press('stay'), t(train ? 'phone.keep_training' : 'crew.rule_on_l'));
    /* leaving: the server's own countdown, in the box (hunt-topbar.js leavingLine) */
    const cd = out ? cs.leaveCountdown(typeof ctx.passNow === 'function' ? ctx.passNow() : undefined) : null, going = out && (st.sent || cd !== null);
    if (!going) st.since = null; else if (st.since === null || (cd && cd.phase === 'counting')) st.since = ctx.now();
    prop(press('leave'), 'disabled', going);
    const a = hunt ? analyzerOf(cs) : null, rated = a && a.hero && a.hero.rated, ms = hunt && !rated ? sessionClockMs(a, now) : null;
    const early = !going && !st.said && ms !== null && ms < ANALYZER_RATE_AFTER_MS;
    text(q('.ph-said'), going ? leavingLine(cd, ctx.now() - st.since, connection.state()) : early ? laterWords(ms) : st.said);
    cls(q('.ph-box'), 'is-early', early);   // no rate to read yet: a lesson takes these rows (phone-hud.css)
    cls(box, 'is-asking', asks);
  }

  async function leave() {
    const cs = ctx.character;
    Object.assign(st, { ask: 0, sent: true, said: '' });
    track('leave_hunt_clicked');
    patch();
    const r = await leaveNow(ctx);
    st.sent = false;
    if (ctx.character === cs && !r.ok) st.said = refusalText(r);
    patch();
  }

  function act(what) {
    if (what === 'leave') {
      const train = trainingNowOf(ctx.character, serverNowOf(ctx.character));
      st.said = '';
      if (train && !(train.feeH > 0)) leave(); else { st.ask = ctx.now(); patch(); }
    } else if (what === 'stay') { st.ask = 0; patch(); } else if (what === 'go') { if (ctx.now() - st.ask > TWICE_MS) leave(); }   // it stands where Leave Hunt stood: a double tap is one answer, not two
    else if (what === 'report') ctx.show('hunt-summary');
    else return false;
    return true;
  }
  return { el: root, patch, act };
}
