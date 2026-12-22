// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-feed.js — THE FEED UNDER ?ui=iron (the approved Hunting HUD, owner 2026-12-21): the loot, the combat log and Chat's
// last lines, frameless at the World's bottom left where Chat, small, stood (chat-peek.js, whose widget this is).
//
//   Loot     this hunt's items, a line an item, the newest found at the foot, with the count and value the Hunt Analyzer has (the server's
//            totals and the played-ahead share the Analyzer shows). Ground Loot picks which drops fall in the World (ground-loot.js)
//   Combat   the combat log's newest lines (combat-log.js)
//   Chat     Chat's newest lines, on the tab its window would open on; a press on them opens the window, which holds the field and channels
//
// The tab picked is display scratch on the feed. Off a hunt only Chat has news, so only Chat shows.
// ════════════════════════════════════════════════════════════════════════
import { analyzerOf, huntOf } from '../../session/hunt-sections.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { logFor } from '../../hunt-view/combat-log.js';
import { groundLootOf, nextGroundLoot } from '../../hunt-view/ground-loot.js';
import { CHAT_TABS } from '../../data/chat-channels.js';
import { isRareOnly } from '../bag-model.js';
import { heroNow } from '../hud-predict.js';
import { itemIconHtml, itemName } from './bits.js';
import { hudSheet } from './iron-hud-sheet.js';

export const FEED_LINES = 6;
const TABS = Object.freeze([['loot', t('hud.an_sec_loot')], ['combat', CHAT_TABS.find((c) => c.id === 'combat').label], ['chat', t('windows.chat_peek_none')]]);

/** The items in the order they were last found, oldest first: `seen` (item -> count) is what the last call knew, brought up to `loot`. Pure but for `seen`. */
export function lootOrder(seen, loot) {
  const now = new Map(loot.map((l) => [l.item, l.count]));
  for (const id of [...seen.keys()]) if (!now.has(id) || now.get(id) < seen.get(id)) seen.delete(id);   // another hunt began
  for (const [id, n] of now) if (seen.get(id) !== n) { seen.delete(id); seen.set(id, n); }
  return [...seen.keys()];
}
const SEEN = new WeakMap();   // CharacterSession -> item -> count
function lootLines(cs) {
  const a = analyzerOf(cs);
  if (!a) return [];
  let seen = SEEN.get(cs);
  if (!seen) SEEN.set(cs, seen = new Map());
  const loot = heroNow(cs, a.hero).loot || [], by = new Map(loot.map((l) => [l.item, l]));
  return lootOrder(seen, loot).slice(-FEED_LINES).map((id) => by.get(id));
}

/** The skeleton (built once). */
export function ironFeedHtml(ctx) {
  hudSheet(ctx.doc);
  return '<section class="hi-feed hi-piece" data-tab="loot"><div class="ik-tabs" role="tablist">'
    + TABS.map(([id, label]) => '<button type="button" role="tab" class="ik-tab" data-hs-act="feed-tab" data-x="' + id + '">' + label + '</button>').join('') + '</div>'
    + '<ol class="hi-feed-l is-loot"></ol><ol class="hi-feed-l is-combat"></ol>'
    + '<button type="button" class="hi-feed-chat" data-hs-act="peek-open" aria-label="' + t('windows.chat_peek_open') + '"><ol class="hi-feed-l is-chat"></ol><span>' + t('windows.chat_peek_open') + '</span> <kbd>' + t('controls.enter') + '</kbd></button>'
    + '<p class="hi-feed-none">' + t('hud.feed_none') + '</p>'
    + '<p class="hi-feed-ground ik"><span>' + t('hud.ground_loot') + '</span><button type="button" class="hh-tool" data-hs-act="feed-ground" title="' + t('hud.ground_tip') + '"></button></p></section>';
}

/** Patch the feed; `chat(n)` is chat-peek.js's lines, { tab, lines }. */
export function patchIronFeed(el, ctx, chat) {
  const box = el.querySelector('.hi-feed'), cs = ctx.character, h = huntOf(cs), hunting = !!h && !h.ended;
  prop(box, 'hidden', ctx.wm.isOpen('chat'));
  const tab = hunting ? box.getAttribute('data-tab') : 'chat';
  cls(box, 'is-town', !hunting);
  attr(box, 'data-show', tab);
  for (const b of box.querySelectorAll('.ik-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-x') === tab));
  const loot = lootLines(cs);   // kept in order whichever tab shows
  prop(box.querySelector('.hi-feed-none'), 'hidden', tab !== 'loot' || loot.length > 0);
  if (tab === 'loot') {
    rows(box.querySelector('.is-loot'), loot, {
      key: (l) => l.item,
      build: (l) => element(ctx.doc, '<li>' + itemIconHtml(ctx.glyphs, l.item) + '<span></span><small></small><b></b></li>'),
      patch: (li, l) => { cls(li, 'is-rare', isRareOnly(l.item)); text(li.querySelector('span'), itemName(l.item)); text(li.querySelector('small'), '×' + whole(l.count)); text(li.querySelector('b'), l.value === null ? '' : gold(l.value)); },
    });
    text(box.querySelector('.hi-feed-ground button'), t('hud.ground_' + groundLootOf(cs)));
  } else if (tab === 'combat') {
    rows(box.querySelector('.is-combat'), logFor(cs).lines().slice(-FEED_LINES), { key: (l) => l.key, build: () => element(ctx.doc, '<li></li>'), patch: (li, l) => { attr(li, 'data-type', l.type); text(li, l.text); } });
  } else {
    const c = chat(4);
    const label = (CHAT_TABS.find((x) => x.id === c.tab) || {}).label || '';
    rows(box.querySelector('.is-chat'), c.lines, {
      key: (l) => String(l.id), build: () => element(ctx.doc, '<li><i></i><b></b><span></span></li>'),
      patch: (li, l) => { text(li.querySelector('i'), label); text(li.querySelector('b'), l.who); text(li.querySelector('span'), l.body); },
    });
  }
}

/** Its presses; true when one was handled. */
export function actIronFeed(ctx, el, action, btn) {
  if (action === 'feed-tab') attr(el.querySelector('.hi-feed'), 'data-tab', btn.getAttribute('data-x'));
  else if (action === 'feed-ground') ctx.character.setResidue('groundLoot', nextGroundLoot(groundLootOf(ctx.character)));
  else return false;
  return true;
}
