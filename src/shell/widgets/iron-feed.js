// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-feed.js — THE FEED UNDER ?ui=iron (the approved Hunting HUD, owner 2026-12-21): the loot and the combat log, frameless at
// the World's bottom left where Chat, small, stood (chat-peek.js, whose widget this is), and the press that opens Chat.
//
//   Loot     the hunt's finds and one line for everything else (./loot-finds.js), from the totals the Hunt Analyzer has (the server's and the
//            played-ahead share). "No Loot Yet" stands only while the hunt has paid neither an item nor gold
//   Combat   the combat log's newest lines of this hunt (combat-log.js); a press on them opens the whole log in Chat
//   Chat     opens the see-through Chat (../windows/chat-iron.js) over the feed, or shuts it; its number is every room's unread
//
// The tab picked is display scratch on the feed. Off a hunt there is no loot and no fight: only Chat's own press shows, while Chat is shut.
// ════════════════════════════════════════════════════════════════════════
import { analyzerOf, huntOf } from '../../session/hunt-sections.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { logFor } from '../../hunt-view/combat-log.js';
import { CHAT_TABS } from '../../data/chat-channels.js';
import { heroNow, partyNow } from '../hud-predict.js';
import { patchFinds } from './loot-finds.js';
import { trainingOf } from '../../data/training.js';
import { hudSheet } from './iron-hud-sheet.js';
import { findHeld, itemKey } from '../../session/find-hold.js';

export const FEED_LINES = 6;
const TABS = Object.freeze([['loot', t('hud.an_sec_loot')], ['combat', CHAT_TABS.find((c) => c.id === 'combat').label]]);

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
/* the whole party's loot, each item counted as it falls, and the gold */
const PARTY = new WeakMap();   // CharacterSession -> fallenLoot's `kept`
function partyLoot(cs) {
  const a = analyzerOf(cs);
  if (!a) return { loot: [], coins: 0 };
  let kept = PARTY.get(cs);
  if (!kept) PARTY.set(cs, kept = {});
  const now = a.party ? partyNow(cs, a.party) : heroNow(cs, a.hero);
  return { loot: fallenLoot(kept, (huntOf(cs) || {}).sessionId, now.loot || [], (key, since, at) => findHeld(cs, key, since, at), Date.now()), coins: now.gold || 0 };
}

/** The combat lines the feed shows, the newest first: this hunt's (`session`), as many as fit. Pure. */
export const feedLines = (lines, session) => lines.filter((l) => l.hunt === session).slice(-FEED_LINES).reverse();

/** The skeleton (built once). */
export function ironFeedHtml(ctx) {
  hudSheet(ctx.doc);
  return '<section class="hi-feed hi-piece" data-tab="loot"><div class="ik-tabs" role="tablist">'
    + TABS.map(([id, label]) => '<button type="button" role="tab" class="ik-tab" data-hs-act="feed-tab" data-x="' + id + '">' + label + '</button>').join('')
    + '<button type="button" class="ik-tab hi-feed-chat" data-hs-act="feed-chat" title="' + t('windows.chat_peek_open') + '">' + t('windows.chat_peek_none') + '<b class="hk-n"></b> <kbd>' + t('controls.key_enter') + '</kbd></button></div>'
    + '<ol class="hi-feed-l is-loot"></ol><button type="button" class="hi-feed-log" data-hs-act="feed-log" aria-label="' + TABS[1][1] + '"><ol class="hi-feed-l is-combat"></ol></button>'
    + '<p class="hi-feed-none">' + t('hud.feed_none') + '</p></section>';
}

/** Every room's unread, the private conversations' with them: what Chat's press counts. Pure over the stores. */
export function unreadOf(social) {
  if (!social || !social.chat) return 0;
  const rooms = CHAT_TABS.reduce((n, r) => n + (r.id !== 'combat' && social.chat.shows(r.id) ? social.chat.unread(r.id) : 0), 0);
  return rooms + social.whispers.conversations().reduce((n, c) => n + c.unread, 0);
}

/** Patch the feed. */
export function patchIronFeed(el, ctx) {
  const box = el.querySelector('.hi-feed'), cs = ctx.character, h = huntOf(cs), hunting = !!h && !h.ended && !trainingOf(h.huntId), open = ctx.wm.isOpen('chat');   // training drops nothing: the town's own row
  prop(box, 'hidden', open && !hunting);
  const tab = box.getAttribute('data-tab');
  cls(box, 'is-town', !hunting);
  attr(box, 'data-show', hunting ? tab : 'chat');
  for (const b of box.querySelectorAll('.ik-tab[data-x]')) attr(b, 'aria-selected', String(b.getAttribute('data-x') === tab));
  const chat = box.querySelector('.hi-feed-chat'), n = open ? 0 : unreadOf(ctx.account && ctx.account.social);
  attr(chat, 'aria-expanded', String(open));
  text(chat.querySelector('.hk-n'), n > 99 ? '99+' : n > 0 ? String(n) : '');
  const { loot, coins } = hunting ? partyLoot(cs) : { loot: [], coins: 0 };   // counted whichever tab shows
  prop(box.querySelector('.hi-feed-none'), 'hidden', !hunting || tab !== 'loot' || loot.length > 0 || coins > 0);
  if (!hunting) return;
  if (tab === 'loot') {
    patchFinds(ctx, box.querySelector('.is-loot'), loot, coins);
  } else {
    rows(box.querySelector('.is-combat'), feedLines(logFor(cs).lines(), h.sessionId), { key: (l) => l.key, build: () => element(ctx.doc, '<li></li>'), patch: (li, l) => { attr(li, 'data-type', l.type); text(li, l.text); attr(li, 'title', l.text); } });
  }
}

/** Its presses; true when one was handled. */
export function actIronFeed(ctx, el, action, btn) {
  if (action === 'feed-tab') attr(el.querySelector('.hi-feed'), 'data-tab', btn.getAttribute('data-x'));
  else if (action === 'feed-chat') { if (ctx.wm.isOpen('chat')) ctx.wm.close('chat'); else ctx.wm.open('chat'); }
  else if (action === 'feed-log') { const social = ctx.account && ctx.account.social; if (social) social.want('combat'); if (ctx.wm.isOpen('chat')) ctx.refresh('chat'); else ctx.wm.open('chat'); }
  else return false;
  return true;
}
