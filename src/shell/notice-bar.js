// ════════════════════════════════════════════════════════════════════════
// src/shell/notice-bar.js — THE NOTICE BAR: a plate under the top of the screen for what the Game Master announced (src/shell/notice-watch.js).
//
// noticeView(n, now) is what one says, pure: the Announce page's Player View draws the same rows, so what is previewed is what is read.
// A shutdown says how long is left and, beside it, the reader's own clock time (owner's ask, 2026-12-24: "at X Time"). The plate takes no press but its
// Close, so nothing under it stops working. A screen reader hears the title when it changes, never each second.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/notices.js';
import { attr, cls, element, rows, text } from '../render/paint.js';
import { gold, lengthWords, listWords, localWhen, timeLeft, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { itemName } from './widgets/bits.js';

const FINE_MS = 5 * 60000;
/* the last five minutes count in seconds: 4:09 */
const count = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/** { title, facts: [[label, value]], text, near } of one notice at the server's `now`. Pure. */
export function noticeView(n, now) {
  if (n.kind === 'returned') {
    const back = n.state === 'on', facts = [[t('notices.item'), itemName(n.item) + (n.qty > 1 ? ' ×' + whole(n.qty) : '')]];
    if (back) facts.push([t('notices.placed'), t('notices.storage')]);
    if (n.gold) facts.push([t(back ? 'notices.gold_taken' : 'notices.gold_back'), gold(n.gold)]);
    return { title: t(back ? 'notices.returned' : 'notices.return_undone'), facts, text: '', near: false };
  }
  if (n.kind === 'scroll') return { title: t('bag.scroll') + (n.count > 1 ? ' ×' + whole(n.count) : ''), facts: [...(n.names.length ? [[t(n.names.length > 1 ? 'notices.sc_heroes' : 'notices.sc_hero'), listWords(n.names, 4)]] : []), [t('notices.placed'), t('notices.sc_inventory')]], text: '', near: false };
  if (n.kind === 'notice') return { title: t('notices.notice'), facts: [], text: n.text, near: false };
  if (n.state !== 'on') return { title: t(n.state === 'canceled' ? 'notices.canceled' : 'notices.online'), facts: [], text: '', near: false };
  const left = n.startsMs - now, back = n.untilMs - now;
  const facts = left > 0
    ? [[t('notices.starts_in'), left < FINE_MS ? count(left) : timeLeft(left)], [t('notices.starts_at'), localWhen(n.startsMs, now)], [t('notices.length'), t('notices.about', { time: lengthWords(n.untilMs - n.startsMs) })]]
    : [[t('notices.back_in'), back > 0 ? t('notices.about', { time: timeLeft(back) }) : t('notices.soon')]];
  return { title: t('notices.shutdown'), facts, text: n.text, near: left < FINE_MS };
}

const row = (doc) => element(doc, '<li class="nb-row"><b class="nb-title" role="status"></b><dl class="nb-facts"></dl><p class="nb-text"></p>'
  + '<button type="button" class="nb-close" aria-label="' + esc(t('notices.close')) + '">×</button></li>');
/** Patch one row to say `n`; the page's Player View has no Close. */
export function patchNotice(li, n, now) {
  const v = noticeView(n, now), $ = (c) => li.querySelector('.' + c);
  cls(li, 'is-near', v.near); cls(li, 'is-shutdown', n.kind === 'shutdown');
  text($('nb-title'), v.title); text($('nb-text'), v.text); attr($('nb-text'), 'hidden', v.text ? null : '');
  rows($('nb-facts'), v.facts, { key: (f) => f[0], build: () => element(li.ownerDocument, '<div class="nb-fact"><dt></dt><dd></dd></div>'), patch: (d, f) => { text(d.firstChild, f[0]); text(d.lastChild, f[1]); } });
}
export const noticeRow = row;

/** @returns {{ draw(list: any[], now: number|null): void, destroy(): void }} */
export function createNoticeBar(doc, onClose) {
  const list = doc.createElement('ul');
  list.className = 'notice-bar';
  let shown = [];
  list.addEventListener('click', (ev) => {
    const btn = /** @type {Element} */ (ev.target).closest('.nb-close'), li = btn && btn.closest('.nb-row');
    const n = li ? shown[Array.prototype.indexOf.call(list.children, li)] : null;
    if (n) onClose(n);
  });
  doc.body.appendChild(list);
  return {
    draw(up, now) {
      shown = up;
      list.hidden = !up.length;
      rows(list, up, { key: (n) => n.kind + n.id, build: () => row(doc), patch: (li, n) => patchNotice(li, n, now) });
    },
    destroy() { list.remove(); },
  };
}
