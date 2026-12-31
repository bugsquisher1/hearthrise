// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/clan-boss-pane.js — THE CLAN BOSS, A TAB OF THE CLAN WINDOW (supabase/migrations/2785-clan-boss.sql; the owner's pick, 2026-12-24).
//
//   hasBoss(cs)                 is there a tab at all: the server sends the section, to a clan's member or to an account it still owes caches
//   bossModel(cs, peers, now)   the page as facts, the one source of both looks. Pure over the section (session/clan-boss.js)
//   patchBossIron / patchBoss   ...drawn under the new interface, and in today's plain window (phones)
//   actBoss                     its presses: Call (asks first), Send Party, Claim, Withdraw, Pass, Collect Reward
//
// THREE STANDS, ONE PAGE: none called (what a fight is, and the Call), a fight (his Health, each attack and how near the clan is to Breaking it, who
// fought), and after his fall the room that
// stays open to the 72nd hour for who plays late, then the Spoils with the claims on them. Every number is the server's; the window decides nothing.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/boss.js';
import '../../data/text/late/clan.js';
import '../../data/text/late/clanboss.js';
import { IK } from '../../render/iron-kit.js';
import { attr } from '../../render/paint.js';
import { hoursTime, pct, timeLeft, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { CLAN_BOSS } from '../../data/clan-boss.js';
import { callAttacksOf, FOE_ATTACK_SPELLS } from '../../data/foe-attacks.js';
import { ABILITY_DIR } from '../../data/item-art.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { callClanBoss, claimSpoil, clanBossOf, collectCaches, enterClanBoss, followFight } from '../../session/clan-boss.js';
import { settleBossEdge } from '../../session/world-boss.js';
import { rowNeed, withNeed } from '../gear-gate.js';
import { refusalWords } from '../intent-words.js';
import { levelWords, pieceName, standingWord, traitWords } from '../piece-words.js';
import { abilityName, itemIconHtml, itemName, monsterName } from '../widgets/bits.js';
import { showTip, hideTip } from './item-tip.js';
import { doorOf, goerOf } from './world-boss-pane.js';
import { stopAtDoor } from '../stop-jobs.js';
import { draw } from './character/iron-parts.js';

const STAMP = new URL(import.meta.url).search;
const share = (n, of) => (of > 0 && n > 0 ? (n / of < 0.01 ? '1%' : pct(Math.min(1, n / of))) : '0%');

export function hasBoss(cs) {
  const b = clanBossOf(cs);
  return !!b && (b.clan || !!b.owed);
}

/** A piece of the Spoils in the shape piece-words.js reads. */
const pieceOf = (s) => ({ id: String(s.n), base: s.base, slot: s.slot || '', rarity: s.rarity, traits: s.traits, signature: s.signature, il: s.il });

const pressWords = (s) => (s.press === 'claim' ? t('clanboss.claim') : t('clanboss.withdraw'));
/* what a member's heroes count for in the pieces: src/data/clan-boss.js spoils */
const partyTip = () => { const { heroFirst: a, heroNext: b } = CLAN_BOSS.spoils, full = a + b * (CLAN_BOSS.partyFull - 1); return t('clanboss.party_tip', { one: whole(100 * a / full), next: whole(100 * b / full) }); };
const claimTip = () => t('clanboss.claim_tip', { time: hoursTime(CLAN_BOSS.rewardHours * 3600000), n: whole(CLAN_BOSS.claimFalls) });

/** Why this hero can't be sent now and what ends it (doorOf's { why, holds }). The server decides again. */
function sendDoor(cs, b, peers, now) {
  const f = b.fight;
  if (b.mine && b.mine.ms >= b.capMs) return { why: refusalWords('clan_boss_hours'), holds: [] };
  if (!b.mine && f.joinMs !== null && f.joinMs <= now) return { why: refusalWords('clan_boss_join_over'), holds: [] };
  return doorOf(goerOf(cs, peers), b, peers);
}

/* The clan's board is counted once a minute. A party of this player's own in the room stands on it from the first second (played 2026-12-27: four heroes in the fight under
   "Heroes Fighting 0" and "No party has entered yet."). */
function boardOf(cs, b) {
  const { members } = b.fight, h = huntOf(cs), party = partyMembershipOf(cs), lv = levelOf(cs);
  if (!b.mine || !h || h.ended || h.huntId !== CLAN_BOSS.hunt || members.some((x) => x.me)) return members;
  return [{ name: nameOf(cs) || t('away.your_hero'), me: true, level: lv ? lv.level : 1, heroes: party ? party.seats.length : 1, ms: b.mine.ms, points: b.mine.points }, ...members];
}

/**
 * The page: { stand: 'idle' | 'live' | 'fell' | 'left', facts: [[label, value, tone]], pass, health, attacks, members, spoils, claims, call, send, collect }.
 * A press reads null when it is not there, else { off, why }. Pure.
 */
export function bossModel(cs, peers, now) {
  const b = clanBossOf(cs);
  if (!b) return null;
  /* a fight that is over gives way to the next Call as soon as one may be made */
  const waits = b.nextCallMs !== null && b.nextCallMs > now;
  const f = b.fight && (!b.fight.closed || waits || !b.clan) ? b.fight : null, stand = !f ? 'idle' : f.live ? 'live' : f.fellMs !== null ? 'fell' : 'left';
  const time = t('clanboss.of_time', { time: hoursTime(b.mine ? b.mine.ms : 0), cap: hoursTime(b.capMs) }), next = waits ? [[t('clanboss.next_call'), timeLeft(b.nextCallMs - now)]] : [];
  const m = { stand, attacks: [], members: [], spoils: null, claims: [], health: null, call: null, send: null, pass: false, collect: b.owed ? { item: b.owed.item, qty: b.owed.qty } : null,
    facts: /** @type {any[]} */ ([]), rewards: /** @type {any[]} */ ([]) };
  if (!f) {
    m.facts = [[t('clanboss.duration'), hoursTime(b.hours * 3600000)], [t('clanboss.level'), whole(b.minLevel)], [t('clanboss.each_time'), t('clanboss.each_time_value', { time: hoursTime(b.capMs) })],
      [t('clanboss.called_by'), t('clanboss.called_by_value')], ...next];
    m.call = b.canCall ? { off: false } : null;
  } else {
    const board = boardOf(cs, b), dealt = f.size - f.left, claims = stand === 'fell' && !f.closed && f.claimsMs !== null && f.claimsMs > now, waiting = f.claimsFromMs !== null;
    m.health = { frac: f.size ? f.left / f.size : 1, words: stand === 'fell' ? t('clanboss.defeated') : f.size ? share(f.left, f.size) : pct(1) };
    /* what a claim asks for beside the time, while it can still be earned */
    const felled = b.mine && b.claimFalls && (stand === 'live' || waiting) ? [[t('clanboss.defeats'), t('clanboss.of_time', { time: whole(Math.min(b.mine.falls, b.claimFalls)), cap: whole(b.claimFalls) }), null, claimTip()]] : [];
    m.members = board.map((x) => ({ name: x.name, me: x.me, level: t('clan.level', { level: whole(x.level) }), time: t('clanboss.of_time', { time: hoursTime(x.ms), cap: hoursTime(b.capMs) }), part: share(x.points, f.size) }));
    /* his attacks have a switch of their own (foe-attacks.js ATTACK_SWITCH): while it is off he uses none, so none is shown as waiting for its Counter */
    m.attacks = stand === 'fell' || !callAttacksOf(CLAN_BOSS.monster) ? [] : f.attacks.map((a) => { const row = FOE_ATTACK_SPELLS[a.id]; return { id: a.id, name: row ? row.n : a.id, counter: a.counter, says: a.counter ? t('clanboss.counter', { ability: abilityName(a.counter) }) : t('clanboss.counter_unknown'),
      broken: !!a.by, frac: a.by ? 1 : a.need ? a.n / a.need : 0, words: a.by ? t('clanboss.broken_by', { name: a.by }) : t('clanboss.of_time', { time: whole(Math.min(a.n, a.need)), cap: whole(a.need) }) }; });
    if (stand === 'live') {
      m.facts = [[t('clanboss.time_left'), f.endsMs === null ? '' : timeLeft(f.endsMs - now)], ...(!b.mine && f.joinMs !== null && f.joinMs > now ? [[t('clanboss.joining'), timeLeft(f.joinMs - now)]] : []),
        [t('clanboss.heroes'), whole(board.reduce((n, x) => n + x.heroes, 0))], [t('clanboss.fight_time'), time], ...felled];
    } else {
      m.facts = [...(stand === 'left' ? [[t('clanboss.result'), t('clanboss.escaped')], [t('clanboss.health_lost'), share(dealt, f.size)]] : []), [t('clanboss.fight_time'), time], ...felled,
        ...(waiting ? [[t('clanboss.claims_open'), timeLeft(Math.max(60000, f.claimsFromMs - now))]] : []), ...next];
    }
    if (stand === 'live' || f.open) { const { why, holds } = sendDoor(cs, b, peers, now); m.send = { off: !!why, why, stops: holds.filter((x) => x.act && x.press), party: !!partyMembershipOf(cs) }; }
    if (stand === 'fell' && !waiting) {
      const mine = b.mine ? b.mine.piece : null;
      m.spoils = f.spoils.map((s) => ({ n: s.n, piece: pieceOf(s), won: s.winner ? [t('clanboss.won_by', { name: s.winner }), s.roll ? t('clanboss.roll', { n: whole(s.roll) }) : ''] : null, claims: s.claims, mine: s.n === mine,
        press: claims && b.mine && b.mine.mayClaim && !s.winner ? (s.n === mine ? 'withdraw' : 'claim') : null }));
      if (claims) {
        const p = m.spoils.find((s) => s.mine);
        m.pass = !!b.mine && b.mine.mayClaim && !p && !b.mine.passed && m.spoils.length > 0;
        m.claims = [[t('clanboss.claims_close'), timeLeft(f.claimsMs - now)], [t('clanboss.your_claim'), p ? pieceName(p.piece) : !b.mine ? t('clanboss.none') : !b.mine.mayClaim ? t('clanboss.short', { time: hoursTime(b.rewardMs), n: whole(b.claimFalls) }) : t(b.mine.passed ? 'clanboss.passed' : 'clanboss.auto'), null, t('clanboss.auto_tip')],
          [t('clanboss.roll_bonus'), '+' + whole(b.luck), null, t('clanboss.roll_tip', { max: CLAN_BOSS.rollMax, each: CLAN_BOSS.luckEach })]];
      }
    }
  }
  /* what a fight pays, before it is called, while he has no attacks to show, and while his room is open after the fall: [label, what, the picture's item, its rarity] */
  m.rewards = stand === 'idle' || (stand === 'live' && !m.attacks.length) || (f && f.claimsFromMs !== null) ? [[t('clanboss.cache'), t('clanboss.cache_each', { time: hoursTime(b.rewardMs), n: whole(b.claimFalls) }), 'cache_millrace_sewer', null], [t('clanboss.spoils'), t('clanboss.spoils_each', { of: CLAN_BOSS.spoils.of, per: CLAN_BOSS.spoils.per }), 'steel_helm', 'epic', claimTip() + ' ' + (f && f.claimsFromMs !== null ? t('clanboss.spoils_tip') : partyTip())]] : [];
  return m;
}

const nowOf = (cs) => { const n = serverNowOf(cs); return Number.isFinite(n) ? n : Date.now(); };
/** The section read again when the page is open: at an ending's own second, and once a minute for what the rest of the clan did. */
function fresh(ctx) {
  settleBossEdge(ctx.character);
  followFight(ctx.character);
  return bossModel(ctx.character, typeof ctx.peers === 'function' ? ctx.peers() : [], nowOf(ctx.character));
}

/* ── the new interface ── */

const rowsHtml = (l) => l.map(([label, value, tone, tip]) => IK.row(label, value, { tone, attrs: tip ? { title: tip } : {} })).join('');
const srcOf = (ctx, id) => { const m = /src="([^"]+)"/.exec(itemIconHtml(ctx.glyphs, id)); return m ? m[1].replace(/&amp;/g, '&') : ''; };
const TIER = Object.freeze({ rare: 'rare', very_rare: 'epic', signature: 'unique' });

const attackHtml = (a) => '<div class="so-at">' + IK.sock({ icon: a.counter ? ABILITY_DIR + a.counter + '.png' + STAMP : '', v: 0 }) + '<div><b>' + esc(a.name) + '</b><small>' + esc(a.says) + '</small></div>'
  + '<div>' + IK.bar(a.broken ? 'job' : 'xp', a.frac, a.words) + '</div></div>';
const fighterHtml = (m) => '<div class="so-fi' + (m.me ? ' is-me' : '') + '"><b>' + esc(m.name) + '</b><span>' + esc(m.level) + '</span><span>' + esc(m.time) + '</span><span>' + esc(m.part) + '</span></div>';
function spoilHtml(ctx, s, off) {
  const p = s.piece, sub = withNeed(ctx.character, p.base, [standingWord(p), levelWords(p)].filter(Boolean).join(' · ')), says = s.won ? s.won.filter(Boolean).join(' · ') : s.claims.length ? s.claims.join(', ') : t('clanboss.no_claims');
  return '<div class="so-sp' + (s.mine ? ' is-mine' : '') + '" data-hs-act="cb-piece" data-n="' + s.n + '">' + IK.sock({ icon: srcOf(ctx, p.base), rarity: TIER[p.rarity], v: 0 }) + '<div><b class="is-' + p.rarity + '">' + esc(pieceName(p)) + '</b><small>' + esc(sub) + '</small></div>'
    + '<span title="' + esc(s.won ? '' : t('clanboss.claimed_by')) + '">' + esc(says) + '</span><span class="so-sp-a">'
    + (s.press ? IK.btn(pressWords(s), { act: 'cb-claim', off, attrs: s.press === 'claim' ? { 'data-n': s.n } : { 'data-n': 'none', title: t('clanboss.auto_tip') } }) : '') + '</span></div>';
}
const rewardHtml = (ctx, [label, says, item, rarity, tip]) => '<div class="so-at is-pay"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + IK.sock({ icon: srcOf(ctx, item), rarity, v: 0 }) + '<div><b>' + esc(label) + '</b><small>' + esc(says) + '</small></div></div>';
const rewardRow = (ctx, c) => IK.sec(t('clanboss.your_reward')) + rewardHtml(ctx, [itemName(c.item), '×' + whole(c.qty), c.item, null]);

/** The page into its host; `foot(own, idle)` draws the window's foot with this page's presses. */
export function patchBossIron(host, ctx, st, foot, chatBtn) {
  const m = fresh(ctx);
  if (!m) return;
  if (!host.firstElementChild) host.innerHTML = '<div class="so-cb-side"><div class="so-cb-wall"><img src="assets/ui/iron/book/rat_king.png' + STAMP + '" width="182" height="192" alt=""></div><b class="so-cb-n"></b><div class="so-cb-facts"></div></div><div class="so-cb-list so-cl-list"></div>';
  attr(host, 'data-stand', m.stand);
  draw(host.querySelector('.so-cb-n'), esc(monsterName(CLAN_BOSS.of)));
  draw(host.querySelector('.so-cb-facts'), (m.health ? IK.bar('hp', m.health.frac, m.health.words) : '') + rowsHtml(m.facts));
  const attacks = m.attacks.length ? IK.sec(t('clanboss.attacks'), { attrs: { title: t('clanboss.attack_tip') } }) + m.attacks.map(attackHtml).join('') : '';
  const members = m.stand === 'idle' ? '' : IK.sec(t('clanboss.members')) + (m.members.map(fighterHtml).join('') || '<p class="so-none">' + esc(t('clanboss.no_members')) + '</p>');
  const spoils = m.spoils ? IK.sec(t('clanboss.spoils'), { attrs: { title: claimTip() } }) + (m.spoils.map((s) => spoilHtml(ctx, s, st.pending)).join('') || '<p class="so-none">' + esc(t('clanboss.no_spoils')) + '</p>') + (m.claims.length ? IK.sec(t('clanboss.claims')) + rowsHtml(m.claims) : '') : '';
  const reward = m.collect ? rewardRow(ctx, m.collect) : '';
  const pays = m.rewards.length ? IK.sec(t('clanboss.rewards')) + m.rewards.map((r) => rewardHtml(ctx, r)).join('') : '';
  draw(host.querySelector('.so-cb-list'), reward + pays + spoils + (m.stand === 'idle' || m.spoils ? '' : attacks) + members);
  const press = (label, act, off, primary) => IK.btn(label, { act, off: off || st.pending, primary });
  foot(chatBtn + (m.pass ? IK.btn(t('clanboss.pass'), { act: 'cb-claim', off: st.pending, attrs: { 'data-n': 'none', title: t('clanboss.auto_tip') } }) : '') + (m.collect ? press(t('clanboss.collect'), 'cb-collect', false, !m.send) : '') + (m.call ? press(t('clanboss.call'), 'cb-call', false, !m.collect) : '')
    + (m.send ? m.send.stops.map((x) => press(x.press, 'cb-' + x.act, false)).join('') : '') + (m.send ? press(t(m.send.party ? 'clanboss.send_party' : 'clanboss.send_hero'), 'cb-enter', m.send.off, true) : ''), m.send && m.send.why ? '<span class="so-say">' + esc(m.send.why) + '</span>' : '');
}

/* ── today's window ── */

const dl = (l) => '<dl class="hcl-facts">' + l.map(([label, value]) => '<dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd>').join('') + '</dl>';
const head = (words) => '<h3 class="hs-sub">' + esc(words) + '</h3>';
const tool = (label, act, off, more = '') => '<button type="button" class="hh-tool" data-hs-act="' + act + '"' + (off ? ' disabled' : '') + more + '>' + esc(label) + '</button>';
const line = (name, sub, acts = '') => '<li class="hcl-row"><b class="hcl-who-name">' + esc(name) + '</b><small class="hcl-sub">' + esc(sub) + '</small><span class="hcl-acts">' + acts + '</span></li>';
const listOf = (l) => '<ul class="hcl-list is-clans">' + l.join('') + '</ul>';

/** The same page under the members, in today's window; `callWords` the Call's press, which asks there. */
export function patchBoss(host, ctx, st, callWords) {
  const m = fresh(ctx);
  if (!m) { draw(host, ''); return; }
  const off = st.pending;
  draw(host, head(monsterName(CLAN_BOSS.of)) + dl([...(m.health ? [[t('clanboss.health'), m.health.words]] : []), ...m.facts, ...m.rewards])
    + (m.spoils ? head(t('clanboss.spoils')) + listOf(m.spoils.map((s) => line(pieceName(s.piece), [standingWord(s.piece), traitWords(s.piece), rowNeed(ctx.character, s.piece.base), s.won ? s.won.filter(Boolean).join(' · ') : s.claims.join(', ') || t('clanboss.no_claims')].filter(Boolean).join(' · '),
      s.press ? tool(pressWords(s), 'cb-claim', off, ' data-n="' + (s.press === 'claim' ? s.n : 'none" title="' + esc(t('clanboss.auto_tip'))) + '"') : ''))) + (m.claims.length ? dl(m.claims) : '')
      : m.attacks.length ? head(t('clanboss.attacks')) + listOf(m.attacks.map((a) => line(a.name, a.says + ' · ' + a.words))) : '')
    + (m.members.length ? head(t('clanboss.damage')) + listOf(m.members.map((x) => line(x.name, x.level + ' · ' + x.time + ' · ' + x.part))) : '')
    + (m.collect ? dl([[itemName(m.collect.item), '×' + whole(m.collect.qty)]]) : '') + (m.send && m.send.why ? '<p class="hcl-explain">' + esc(m.send.why) + '</p>' : '')
    + '<div class="hcl-line">' + (m.send ? m.send.stops.map((x) => tool(x.press, 'cb-' + x.act, off)).join('') : '') + (m.send ? tool(t(m.send.party ? 'clanboss.send_party' : 'clanboss.send_hero'), 'cb-enter', off || m.send.off) : '') + (m.call ? tool(callWords || t('clanboss.call'), 'cb-call', off) : '')
    + (m.pass ? tool(t('clanboss.pass'), 'cb-claim', off, ' data-n="none"') : '') + (m.collect ? tool(t('clanboss.collect'), 'cb-collect', off) : '') + '</div>');
}

/* ── the presses ── */

/* the call is no news to who made it or answered it (../clan-boss-news.js) */
function heard(ctx) { for (const a of ctx.alerts ? ctx.alerts.list() : []) if (a.kind === 'clanboss' && a.id.endsWith(':called')) ctx.alerts.dismiss(a.key); return ''; }
/** `run(promise, words)`: ./clan.js's settle; `wait(key, words, verb, go)`: the window's own way to ask. True when the press was this page's. */
export function actBoss(ctx, action, ev, el, wait, run, pending) {
  if (!action.startsWith('cb-')) return false;
  const account = ctx.account, cs = ctx.character, b = clanBossOf(cs);
  if (action === 'cb-piece') {
    const s = b && b.fight && b.fight.spoils.find((x) => String(x.n) === el.getAttribute('data-n'));
    if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); } else if (s && ev.type === 'mouseover') showTip(ctx.doc, el.querySelector('.ik-sock') || el, s.base, { piece: pieceOf(s) });
    return true;
  }
  if (ev.type !== 'click') return false;
  if (pending || !b) return true;
  if (action === 'cb-call') return wait('boss-call', t('clanboss.call_ask'), t('clanboss.call_yes'), () => run(callClanBoss(account, cs), () => heard(ctx)));
  if (action === 'cb-stop-training' || action === 'cb-stop-jobs') stopAtDoor(ctx, action.slice('cb-'.length), (send, busy, done) => run(send(), done));
  else if (action === 'cb-enter') run(enterClanBoss(account, goerOf(cs, typeof ctx.peers === 'function' ? ctx.peers() : [])), () => { ctx.wm.close('clan'); return heard(ctx); });   // the fight is in view, not behind the window
  else if (action === 'cb-claim') { const n = Number(el.getAttribute('data-n')); run(claimSpoil(account, cs, Number.isInteger(n) && n > 0 ? n : null), ''); }
  else if (action === 'cb-collect') run(collectCaches(account, cs), (r) => (r && r.paid ? t('clanboss.got', { item: itemName(r.paid.item), n: whole(r.paid.qty) }) : ''));
  else return false;
  return true;
}
