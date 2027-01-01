// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-feed.js — THE FEED UNDER ?ui=iron (the approved Hunting HUD, owner 2026-12-21): the loot and the combat log, frameless at
// the World's bottom left where Chat, small, stood (chat-peek.js, whose widget this is), and the press that opens Chat.
//
//   Loot     this hunt's items, a line an item, the newest found at the foot, with the count and value the Hunt Analyzer has (the server's
//            totals and the played-ahead share the Analyzer shows), and over them the gold, which gives way first where room is short. "No Loot
//            Yet" stands only while the hunt has paid neither. Ground Loot picks which drops fall in the World (ground-loot.js)
//   Combat   the combat log's newest lines of this hunt (combat-log.js); a press on them opens the whole log in Chat
//   Chat     opens the see-through Chat (../windows/chat-iron.js) over the feed, or shuts it; its number is every room's unread
//
// The tab picked is display scratch on the feed. Off a hunt there is no loot and no fight: only Chat's own press shows, while Chat is shut.
// ════════════════════════════════════════════════════════════════════════
import { analyzerOf, huntOf } from '../../session/hunt-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { logFor } from '../../hunt-view/combat-log.js';
import { CHAT_TABS } from '../../data/chat-channels.js';
import { GROUND_LOOT } from '../../session/residue.js';
import { isRareOnly } from '../bag-model.js';
import { heroNow, partyNow } from '../hud-predict.js';
import { lootLook } from '../../session/find-worth.js';
import { patchFinds } from './loot-finds.js';
import { trainingOf } from '../../data/training.js';
import { itemIconHtml, itemName } from './bits.js';
import { hudSheet } from './iron-hud-sheet.js';
import { findHeld, itemKey } from '../../session/find-hold.js';

export const FEED_LINES = 6;
const TABS = Object.freeze([['loot', t('hud.an_sec_loot')], ['combat', CHAT_TABS.find((c) => c.id === 'combat').label]]);

/** The items in the order they were last found, oldest first: `seen` (item -> count) is what the last call knew, brought up to `loot`. Pure but for `seen`. */
export function lootOrder(seen, loot) {
  const now = new Map(loot.map((l) => [l.item, l.count]));
  for (const id of [...seen.keys()]) if (!now.has(id) || now.get(id) < seen.get(id)) seen.delete(id);   // another hunt began
  for (const [id, n] of now) if (seen.get(id) !== n) { seen.delete(id); seen.set(id, n); }
  return [...seen.keys()];
}
/* An item counts here as it falls from the body, never at the save before it (src/session/find-hold.js). `kept` is this feed's memory for one hero
   ({ session, items }): the first look at a hunt shows it whole. Pure but for `kept`. */
export function fallenLoot(kept, session, loot, held, at) {
  const first = kept.session !== session;
  if (first) Object.assign(kept, { session, items: new Map() });
  return loot.map((l) => {
    const was = kept.items.get(l.item) || { n: first ? l.count : 0, to: first ? l.count : 0, since: at };
    kept.items.set(l.item, was);
    if (l.count !== was.to) Object.assign(was, { to: l.count, since: at });
    if (was.to < was.n || (was.to > was.n && !held(itemKey(l.item), was.since, at))) was.n = was.to;
    return was.n === l.count ? l : { ...l, count: was.n, value: l.value === null ? null : Math.round((l.value * was.n) / l.count) };
  }).filter((l) => l.count > 0);
}
const SEEN = new WeakMap();   // CharacterSession -> { counts: item -> count, kept }
function lootLines(cs) {
  const a = analyzerOf(cs);
  if (!a) return [];
  let seen = SEEN.get(cs);
  if (!seen) SEEN.set(cs, seen = { counts: new Map(), kept: {} });
  const now = heroNow(cs, a.hero), loot = fallenLoot(seen.kept, (huntOf(cs) || {}).sessionId, now.loot || [], (key, since, at) => findHeld(cs, key, since, at), Date.now()), by = new Map(loot.map((l) => [l.item, l]));
  return withGold(lootOrder(seen.counts, loot).map((id) => by.get(id)), now.gold);
}

/* the whole party's loot, each item counted as it falls (?loot=) */
const PARTY = new WeakMap();
function partyLoot(cs) {
  const a = analyzerOf(cs);
  if (!a) return { loot: [], gold: 0 };
  let kept = PARTY.get(cs);
  if (!kept) PARTY.set(cs, kept = {});
  const now = a.party ? partyNow(cs, a.party) : heroNow(cs, a.hero);
  return { loot: fallenLoot(kept, (huntOf(cs) || {}).sessionId, now.loot || [], (key, since, at) => findHeld(cs, key, since, at), Date.now()), gold: now.gold };
}

/** The loot's lines, oldest first: the hunt's `coins` over its newest `items` (the line with no item), FEED_LINES in all. Pure. */
export const withGold = (items, coins) => (coins > 0 ? [{ item: '', count: 1, value: coins }] : []).concat(items.slice(coins > 0 ? 1 - FEED_LINES : -FEED_LINES));

/** The combat lines the feed shows, the newest first: this hunt's (`session`), as many as fit. Pure. */
export const feedLines = (lines, session) => lines.filter((l) => l.hunt === session).slice(-FEED_LINES).reverse();

/** What Show Loot's picks do, one a line, for a hero of `level` (showsOnGround's own rule). Pure. */
export const groundTip = (level) => [t('hud.ground_tip')].concat(GROUND_LOOT.map((m) => t('hud.ground_tip_' + m, { gp: whole(level || 1) }))).join('\n');

/** The skeleton (built once). */
export function ironFeedHtml(ctx) {
  hudSheet(ctx.doc);
  return '<section class="hi-feed hi-piece" data-tab="loot"><div class="ik-tabs" role="tablist">'
    + TABS.map(([id, label]) => '<button type="button" role="tab" class="ik-tab" data-hs-act="feed-tab" data-x="' + id + '">' + label + '</button>').join('')
    + '<button type="button" class="ik-tab hi-feed-chat" data-hs-act="feed-chat" title="' + t('windows.chat_peek_open') + '">' + t('windows.chat_peek_none') + '<b class="hk-n"></b> <kbd>' + t('controls.key_enter') + '</kbd></button></div>'
    + '<ol class="hi-feed-l is-loot"></ol><button type="button" class="hi-feed-log" data-hs-act="feed-log" aria-label="' + TABS[1][1] + '"><ol class="hi-feed-l is-combat"></ol></button>'
    + '<p class="hi-feed-none">' + t('hud.feed_none') + '</p>'
    + '<p class="hi-feed-ground ik"><span>' + t('hud.ground_loot') + '</span><button type="button" class="hh-tool" data-hs-act="feed-ground"></button></p></section>';
}

/** Every room's unread, the private conversations' with them: what Chat's press counts. Pure over the stores. */
export function unreadOf(social) {
  if (!social || !social.chat) return 0;
  const rooms = CHAT_TABS.reduce((n, r) => n + (r.id !== 'combat' && social.chat.shows(r.id) ? social.chat.unread(r.id) : 0), 0);
  return rooms + social.whispers.conversations().reduce((n, c) => n + c.unread, 0);
}

/** Patch the feed. */
export function patchIronFeed(el, ctx, ground) {
  const box = el.querySelector('.hi-feed'), cs = ctx.character, h = huntOf(cs), hunting = !!h && !h.ended && !trainingOf(h.huntId), open = ctx.wm.isOpen('chat');   // training drops nothing: the town's own row
  prop(box, 'hidden', open && !hunting);
  const tab = box.getAttribute('data-tab');
  cls(box, 'is-town', !hunting);
  attr(box, 'data-show', hunting ? tab : 'chat');
  for (const b of box.querySelectorAll('.ik-tab[data-x]')) attr(b, 'aria-selected', String(b.getAttribute('data-x') === tab));
  const chat = box.querySelector('.hi-feed-chat'), n = open ? 0 : unreadOf(ctx.account && ctx.account.social);
  attr(chat, 'aria-expanded', String(open));
  text(chat.querySelector('.hk-n'), n > 99 ? '99+' : n > 0 ? String(n) : '');
  const look = lootLook(), all = look && hunting ? partyLoot(cs) : null, loot = all ? all.loot : lootLines(cs);   // kept in order whichever tab shows
  prop(box.querySelector('.hi-feed-none'), 'hidden', !hunting || tab !== 'loot' || loot.length > 0);
  if (!hunting) return;
  if (tab === 'loot' && look) {
    patchFinds(ctx, box.querySelector('.is-loot'), look, loot, all.gold);
  } else if (tab === 'loot') {
    rows(box.querySelector('.is-loot'), loot, {
      key: (l) => l.item,
      build: (l) => element(ctx.doc, '<li class="hi-feed-i">' + (l.item ? itemIconHtml(ctx.glyphs, l.item) : '<i class="hi-feed-coin"></i>') + '<span><i class="hi-feed-n"></i> <small></small></span><b></b></li>'),
      patch: (li, l) => { const name = l.item ? itemName(l.item) : t('hud.purse'); cls(li, 'is-rare', isRareOnly(l.item)); cls(li, 'is-one', l.count === 1); attr(li, 'title', name); text(li.querySelector('.hi-feed-n'), name); text(li.querySelector('small'), l.item ? '×' + whole(l.count) : ''); text(li.querySelector('b'), l.value === null ? '' : gold(l.value)); },
    });
  }
  if (tab === 'loot') {
    const pick = box.querySelector('.hi-feed-ground button');
    cls(pick.parentElement, 'is-off', !!look && look !== 'sorted');   // two of the three ways ask nothing
    text(pick, t('hud.ground_' + ground.of(cs)));
    attr(pick, 'title', groundTip((levelOf(cs) || {}).level));
  } else {
    rows(box.querySelector('.is-combat'), feedLines(logFor(cs).lines(), h.sessionId), { key: (l) => l.key, build: () => element(ctx.doc, '<li></li>'), patch: (li, l) => { attr(li, 'data-type', l.type); text(li, l.text); attr(li, 'title', l.text); } });
  }
}

/** Its presses; true when one was handled. */
export function actIronFeed(ctx, el, action, btn, ground) {
  if (action === 'feed-tab') attr(el.querySelector('.hi-feed'), 'data-tab', btn.getAttribute('data-x'));
  else if (action === 'feed-ground') ctx.character.setResidue('groundLoot', ground.next(ground.of(ctx.character)));
  else if (action === 'feed-chat') { if (ctx.wm.isOpen('chat')) ctx.wm.close('chat'); else ctx.wm.open('chat'); }
  else if (action === 'feed-log') { const social = ctx.account && ctx.account.social; if (social) social.want('combat'); if (ctx.wm.isOpen('chat')) ctx.refresh('chat'); else ctx.wm.open('chat'); }
  else return false;
  return true;
}
