// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/clan-map-pane.js — THE TORN MAP, A TAB OF THE CLAN WINDOW (?ui=iron; supabase/migrations/3902-clan-map.sql).
//
//   mapModel(m, now, pick)   the page as facts, over the server's own (session/clan-map.js mapOf). Pure
//   patchMap                 drawn: the map in its scraps along the top, the creatures it can lead to under it, the one picked and the digs beside them
//   actMap                   its presses: a creature, Share Scraps, Start Dig (a change of dig asks first), Collect Chest
//
// A scrap still held by its member lies apart and dark, and joins the map once shared; the map found is whole, with the place marked. The creatures a dig
// has ruled out are struck through by the server's word. The page never works the answer out for the player: reading the scraps together is the game.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/book.js';
import '../../data/text/late/clanmap.js';
import { IK } from '../../render/iron-kit.js';
import { attr } from '../../render/paint.js';
import { timeLeft, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { MONSTERS } from '../../data/monsters.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { headPathFor } from '../../data/monster-art.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { collectChest, shareScraps, startDig } from '../../session/clan-map.js';
import { foeSays } from '../clan-map-facts.js';
import { elementName, itemIconHtml, itemName, monsterName } from '../widgets/bits.js';
import { attrsHtml, draw } from './social-iron/parts.js';

const STAMP = new URL(import.meta.url).search;
const FAMILY = {};
const familyName = (cls) => { if (!Object.keys(FAMILY).length) for (const m of /** @type {any[]} */ (Object.values(MONSTERS))) if (m.cls) FAMILY[m.cls] = m.className; return FAMILY[cls] || cls; };

/** A fact's value in words. Pure. */
export function sayFact(fact, value) {
  if (fact === 'family') return familyName(value);
  if (fact === 'weapon' || fact === 'resists') return t('book.weapon_' + value);
  if (fact === 'element' || fact === 'wards' || fact === 'deals') return elementName(value);
  if (fact === 'spawn') return t('book.how_' + value);
  if (fact === 'ability') return value === 'yes' ? t('clanmap.yes') : t('clanmap.no');
  if (fact === 'drop') return itemName(value);
  return t(fact === 'over' || fact === 'tough' ? 'clanmap.at_least' : 'clanmap.less_than', { n: whole(Number(value)) });
}
const factName = (fact) => t('clanmap.fact_' + fact);

/** A creature's facts as rows, a label once with all it holds: [[label, values]]. Pure. */
export function foeRows(f) {
  const says = foeSays(f.id), by = new Map([[t('clanmap.fact_over'), [whole(f.level)]], [t('clanmap.fact_tough'), [whole(f.health)]]]);
  for (const [fact, value] of says ? says.facts : []) { const k = factName(fact); by.set(k, [...(by.get(k) || []), sayFact(fact, value)]); }
  return [...by].map(([k, v]) => [k, v.join(', ')]);
}

/**
 * The page: { stand: 'open' | 'won' | 'gone' | 'none', scraps, grounds: [{ hunt, foes }], pick, digs, mine, facts, share, dig: { change, off } | null, collect }.
 * A press reads null when it is not there. Pure.
 */
export function mapModel(m, now, pick) {
  const map = m.map, stand = !map ? 'none' : map.open ? 'open' : map.won ? 'won' : 'gone', left = (ms) => timeLeft(Math.max(60000, ms - now));
  const out = { stand, scraps: map ? map.scraps : [], grounds: /** @type {any[]} */ ([]), pick: null, digs: map ? map.digs : [], mine: null, facts: /** @type {any[]} */ ([]), share: 0, dig: null, collect: m.owed, wait: false, chest: m.cache ? { item: m.cache, n: m.caches } : null };
  const next = m.nextMs !== null && m.nextMs > now ? [[t('clanmap.next_map'), left(m.nextMs)]] : [];
  const wants = m.active !== null && (m.active < m.members || m.low) ? [[t('clanmap.hunting'), t('clanmap.of', { n: whole(m.active), of: whole(m.members) })], ...(m.low ? [[t('clanmap.highest'), whole(m.level || 1)]] : [])] : [];
  out.wait = !next.length && !wants.length;
  if (stand !== 'open') out.facts = [...(map ? [[t('clanmap.treasure'), map.answer ? monsterName(map.answer) : ''], [t('clanmap.found_by'), map.won ? map.wonBy || '?' : t('clanmap.expired')]] : []), ...next, ...wants];
  if (!map) return out;
  for (const f of map.foes) { const g = out.grounds.find((x) => x.hunt === f.hunt); if (g) g.foes.push(f); else out.grounds.push({ hunt: f.hunt, foes: [f] }); }
  if (stand !== 'open') { out.pick = map.foes.find((f) => f.id === map.answer) || null; return out; }
  out.mine = map.digs.find((d) => d.me && !d.verdict) || null;
  out.pick = map.foes.find((f) => f.id === pick) || (out.mine && map.foes.find((f) => f.id === out.mine.foe)) || null;
  out.share = map.scraps.filter((s) => s.me && !s.shared).length;
  const waits = m.digAtMs !== null && m.digAtMs > now;
  out.facts = [[t('clanmap.expires'), left(map.endsMs || now)], ...(map.sharesMs !== null && map.sharesMs > now ? [[t('clanmap.auto_share'), left(map.sharesMs)]] : []), ...(waits ? [[t('clanmap.next_dig'), left(m.digAtMs)]] : [])];
  if (out.pick && !out.pick.out && !(out.mine && out.mine.foe === out.pick.id)) out.dig = { foe: out.pick, old: out.mine, off: waits };
  return out;
}

/* ── drawn ── */

const nowOf = (cs) => { const n = serverNowOf(cs); return Number.isFinite(n) ? n : Date.now(); };
const REACH = 12, WIDE = 756;
function scrapHtml(s, i, k, whole_, low) {
  const wide = Math.round(WIDE / k), at = Math.round(i * WIDE / k) - REACH, says = s.fact ? '<small>' + esc(factName(s.fact)) + '</small><b>' + esc(sayFact(s.fact, s.value)) + '</b>' : '<small>' + esc(t('clanmap.not_shared')) + '</small>';
  const css = ['left:' + at + 'px', 'width:' + (wide + 2 * REACH) + 'px', 'background-image:' + 'url(' + 'assets/ui/iron/social/torn-' + k + (low ? '-low' : '') + '.png' + STAMP + ')', 'background-position-x:' + -i * (wide + 2 * REACH) + 'px'].join(';');
  return '<div class="so-scrap' + (s.shared || whole_ ? ' is-in' : '') + (s.fact ? '' : ' is-dark') + (s.me ? ' is-me' : '') + '" style="' + css + '">'
    + says + '<span>' + esc(s.name || '') + '</span></div>';
}
const headOf = (id) => { const p = headPathFor(id); return p ? p + STAMP : ''; };
const huntName = (id) => (HUNT_INDEX[id] ? HUNT_INDEX[id].name : id);
const verdictWords = (d) => (d.verdict === 'found' ? t('clanmap.found') : d.verdict === 'ground' ? t('clanmap.right_ground') : d.verdict ? t('clanmap.wrong_ground') : t('clanmap.of', { n: whole(d.have), of: whole(d.kills) }));

function foeHtml(f, on, answer, digs, card) {
  const tip = card('foe:' + f.id, { name: monsterName(f.id), sub: huntName(f.hunt), rows: [...foeRows(f), [t('clanmap.to_dig'), whole(f.kills)], ...(f.out ? [[t('clanmap.ruled_out'), '✓']] : [])] });
  return '<button type="button" class="so-foe' + (on ? ' is-on' : '') + (f.out ? ' is-out' : '') + (f.id === answer ? ' is-it' : '') + (digs ? ' is-dug' : '') + '"' + attrsHtml({ 'data-tip': tip['data-tip'], 'data-hs-act': 'cm-foe', 'data-id': f.id }) + ' aria-pressed="' + on + '" aria-label="' + esc(monsterName(f.id)) + '"><img src="' + esc(headOf(f.id)) + '" width="32" height="32" alt=""></button>';
}

/** The page into its host; `foot(own, idle)` draws the window's foot with this page's presses. */
export function patchMap(host, ctx, st, m, card, foot, chatBtn) {
  const p = mapModel(m, nowOf(ctx.character), st.foe), srcOf = (id) => { const x = /src="([^"]+)"/.exec(itemIconHtml(ctx.glyphs, id)); return x ? x[1].replace(/&amp;/g, '&') : ''; };
  if (!host.firstElementChild) host.innerHTML = '<div class="so-map"></div><div class="so-cm-low"><div class="so-cm-foes"></div><div class="so-cm-side so-cl-list"></div></div>';
  attr(host, 'data-stand', p.stand);
  const low = !!host.closest('[data-short]'), k = Math.min(6, Math.max(4, p.scraps.length || 4)), done = p.stand === 'won' || p.stand === 'gone';
  draw(host.querySelector('.so-map'), p.scraps.length ? p.scraps.map((s, i) => scrapHtml(s, i, k, done, low)).join('') 
    : Array.from({ length: 4 }, (_, i) => scrapHtml({ shared: false, fact: null, name: '', me: false }, i, 4, false, low).replace(/<small>.*?<\/small>/, '')).join(''));
  const chest = p.chest ? '<div class="so-at is-pay">' + IK.sock({ icon: srcOf(p.chest.item), v: 0 }) + '<div><b>' + esc(t('clanmap.chest_value', { item: itemName(p.chest.item), n: whole(p.chest.n) })) + '</b><small>' + esc(t('clanmap.chest_for')) + '</small></div></div>' : '';
  const digs = p.digs.length ? IK.sec(t('clanmap.digs'), { attrs: { title: t('clanmap.dig_tip') } }) + p.digs.map((d) => '<div class="so-dig' + (d.verdict === 'found' ? ' is-found' : d.verdict === 'ground' ? ' is-near' : '') + (d.me ? ' is-me' : '') + '"><b>' + esc(d.name) + '</b><span>' + esc(monsterName(d.foe)) + '</span><span>' + esc(verdictWords(d)) + '</span></div>').join('') : '';
  draw(host.querySelector('.so-cm-foes'), (p.grounds.length ? IK.sec(t('clanmap.creatures')) + p.grounds.map((g) => '<div class="so-cm-g"><span>' + esc(huntName(g.hunt)) + '</span><div>'
    + g.foes.map((f) => foeHtml(f, !!p.pick && p.pick.id === f.id, m.map.answer, p.digs.some((d) => !d.verdict && d.foe === f.id), card)).join('') + '</div></div>').join('') + digs : IK.sec(t('clanmap.chest')) + chest));
  const rowsHtml = (l) => l.map(([a, b]) => IK.row(a, b)).join('');
  const picked = p.pick && p.stand === 'open' ? IK.sec(monsterName(p.pick.id)) + (p.mine && p.mine.foe === p.pick.id ? IK.bar('job', p.mine.kills ? p.mine.have / p.mine.kills : 0, verdictWords(p.mine)) : '')
    + rowsHtml([...foeRows(p.pick), ...(p.mine && p.mine.foe === p.pick.id ? [] : [p.pick.out ? [t('clanmap.ruled_out'), '✓'] : [t('clanmap.to_dig'), whole(p.pick.kills)]])]) : '';
  draw(host.querySelector('.so-cm-side'), IK.sec(t('clanmap.tab')) + (p.chest && p.grounds.length ? IK.row(t('clanmap.reward'), t('clanmap.chest_value', { item: itemName(p.chest.item), n: whole(p.chest.n) }), { attrs: { title: t('clanmap.chest_for') } }) : '') + rowsHtml(p.facts) + (p.stand !== 'open' && p.wait ? '<p class="so-none">' + esc(t('clanmap.waiting')) + '</p>' : '') + picked);
  const btn = (words, act, o = /** @type {{ off?: boolean, primary?: boolean, attrs?: any }} */ ({})) => IK.btn(words, { act, off: st.pending || o.off, primary: o.primary, attrs: o.attrs });
  foot(chatBtn + (p.dig ? btn(t(p.dig.old ? 'clanmap.change_dig' : 'clanmap.start_dig'), 'cm-dig', { off: p.dig.off, primary: !p.share && !p.collect, attrs: { 'data-id': p.dig.foe.id } }) : '')
    + (p.share ? btn(t(p.share > 1 ? 'clanmap.share' : 'clanmap.share_one'), 'cm-share', { primary: !p.collect }) : '') + (p.collect ? btn(t('clanmap.collect'), 'cm-collect', { primary: true }) : ''));
}

/** True when the press was this page's. `run(promise, words)`: ./clan.js's settle; `wait(key, words, verb, go)`: the window's own way to ask. */
export function actMap(ctx, st, m, action, ev, el, repaint, wait, run) {
  if (!action.startsWith('cm-')) return false;
  if (ev.type !== 'click' || st.pending || !m) return ev.type === 'click';
  const p = mapModel(m, nowOf(ctx.character), st.foe), id = el.getAttribute('data-id');
  if (action === 'cm-foe') { st.foe = id; st.msg = ''; repaint(); return true; }
  if (action === 'cm-share') { run(shareScraps(ctx.account), t('clanmap.shared')); return true; }
  if (action === 'cm-collect') { run(collectChest(ctx.account, ctx.character), (r) => (r && r.paid ? t('clanmap.got', { item: itemName(r.paid.item), n: whole(r.paid.qty) }) : '')); return true; }
  if (action === 'cm-dig' && p.dig) {
    const f = p.dig.foe, go = () => run(startDig(ctx.account, f.id), t('clanmap.dig_started', { n: whole(f.kills), monster: monsterName(f.id) }));
    if (p.dig.old && p.dig.old.have > 0) return wait('dig:' + f.id, t('clanmap.change_ask', { monster: monsterName(f.id), old: monsterName(p.dig.old.foe) }), t('clanmap.change_dig'), go);
    go();
  }
  return true;
}
