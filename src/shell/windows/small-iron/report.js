// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/small-iron/report.js — REPORT PLAYER (?ui=iron; the owner's leftover screens, 2026-12-22): who, the line they said, a reason, a note.
//
// ../report-player.js keeps the form's state and the one press that sends (it reads this drawing's note and Block box by their names).
// The face and Level are the server's own answer about that hero (hr_inspect), asked for once a report: a hero it won't show stands by name alone.
// The quoted line is the one this page holds under the id the report names; the server copies its own when the report is sent.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import '../../../data/text/late/crew.js';
import '../../../data/text/late/moderation.js';
import { REPORT_REASONS, REPORT_NOTE_MAX } from '../../../data/report-reasons.js';
import { CHAT_TABS } from '../../../data/chat-channels.js';
import { ITEMS } from '../../../data/items.js';
import { inspectOf } from '../../../social/inspect.js';
import { whisperTab } from '../../../social/whispers.js';
import { streamerOn } from '../../../render/streamer.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, cls, markup, prop, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { faceHtml, paintFigures } from '../social-iron/figures.js';
import { showHtml, hideTip } from '../item-tip.js';
import { keylessOn } from '../../key-words.js';
import { well, secHtml, markHtml, footHtml, closeBtn } from './parts.js';

/** The line a report names as this page holds it: { words, tab } with the chat room's id, or null once it has scrolled out. Pure. */
export function lineIn(social, r) {
  if (!r || !r.line) return null;
  const whisper = r.line.kind === 'whisper';
  if (whisper && streamerOn()) return null;
  const at = (l) => l.id === r.line.id;
  for (const tab of whisper ? [whisperTab(r.id)] : CHAT_TABS.map((x) => x.id)) {
    const l = (whisper ? social.whispers : social.chat).lines(tab).find(at);
    if (l) return { tab, level: l.level, words: l.parts.map((p) => (p.item ? '[' + ((ITEMS[p.item] || {}).n || p.item) + ']' : p.text)).join('') };
  }
  return null;
}
const fromWords = (r, line) => {
  if (!r.line) return t('annex.rep_player');
  if (r.line.kind === 'whisper') return t('annex.rep_whisper');
  const room = line && CHAT_TABS.find((x) => x.id === line.tab);
  return room ? t('annex.rep_room', { room: room.label }) : t('annex.rep_line');
};

const HTML = () => '<div class="sm sm-rp"><div class="sm-rp-who"></div><div class="sm-rp-form">'
  + IK.sec(t('moderation.reason')) + '<div class="sm-rp-reasons" role="radiogroup" aria-label="' + esc(t('moderation.reason')) + '">'
  + REPORT_REASONS.map((x) => markHtml('radio', 'name="sm-rp-reason" value="' + esc(x.id) + '" data-hs-act="report-reason"', esc(x.label))).join('') + '</div>'
  + secHtml(t('moderation.note')) + well('<textarea class="sm-rp-note" rows="3" maxlength="' + REPORT_NOTE_MAX + '" data-hs-act="report-note" aria-label="' + esc(t('moderation.note')) + '" placeholder="' + esc(t('annex.optional')) + '"></textarea>')
  + '<div class="sm-rp-block" data-hs-act="report-tip">' + markHtml('checkbox', 'class="sm-rp-block-on"', '') + '</div><div class="sm-rp-blocked"></div>'
  + footHtml(closeBtn(t('controls.cancel'), 'report-player') + IK.btn(t('moderation.send'), { act: 'report-send', primary: true })) + '</div><div class="sm-rp-end"></div></div>';

/* one read about the reported hero: the server's word on how it looks, or nothing */
function seenOf(ctx, social, r, f, again) {
  const known = social.inspected;
  if (known && known.id === r.id && known.slot === r.slot) return known;
  if (f.seen === undefined) {
    f.seen = null;
    inspectOf(ctx.account.server, r.id, r.slot).then((a) => { if (a.ok) { f.seen = a.view; again(); } }, () => {});
  }
  return f.seen;
}
function whoHtml(ctx, social, r, f, again) {
  /* the line stays quoted once the form has shown it: a Block takes that player's lines out of the chat it was read from */
  const line = f.line = lineIn(social, r) || (streamerOn() ? null : f.line) || null, seen = seenOf(ctx, social, r, f, again), level = seen ? seen.level : line ? line.level : null;
  return '<div class="sm-rp-head' + (seen && seen.look ? '' : ' is-bare') + '">' + (seen && seen.look ? '<i class="sm-face">' + faceHtml({ sprite: seen.look.sprite, dye: seen.look.dye }) + '</i>' : '')
    + '<div><b>' + esc(r.name) + '</b>' + (level === null ? '' : '<span>' + esc(t('heroes.strip_level', { level })) + '</span>') + '</div><em>' + esc(fromWords(r, line)) + '</em></div>'
    + (line ? well('<p>' + esc(t('annex.quote', { words: line.words })) + '</p>', 'is-quote') : '');
}
/* the window once it has nothing left to fill in: sent, or opened on nobody */
const endHtml = (r, blocked, keys) => (r ? IK.row(t('annex.rep_report'), t('moderation.sent'), { tone: 'gain' }) + IK.row(r.name, t(blocked ? 'annex.rep_blocked' : 'annex.rep_not_blocked'))
  : '<p class="sm-none">' + esc(t('annex.rep_none')) + '</p>' + (keys ? IK.row(t('annex.rep_how'), t('annex.rep_how_v')) : '<p class="sm-none">' + esc(t('moderation.none_touch')) + '</p>'))
  + '<div class="sm-foot">' + closeBtn(t('controls.close'), 'report-player', { cls: 'is-wide' }) + '</div>';

export function patchReport(host, ctx, { social, r, f }, again) {
  if (!host.firstChild) host.innerHTML = HTML();
  const root = host.firstChild, at = (s) => root.querySelector(s), open = !!r && f.state !== 'sent', busy = f.state === 'sending';
  const blocked = !!(r && social.blocks && social.blocks.has(r.id));
  markup(at('.sm-rp-who'), r ? whoHtml(ctx, social, r, f, again) : '');
  paintFigures(root, ctx.doc);
  attr(at('.sm-rp-form'), 'hidden', open ? null : '');
  attr(at('.sm-rp-end'), 'hidden', open ? '' : null);
  if (!open) { markup(at('.sm-rp-end'), endHtml(r, blocked, !keylessOn(ctx))); return; }
  for (const input of root.querySelectorAll('[name="sm-rp-reason"]')) { prop(input, 'checked', input.value === f.reason); prop(input, 'disabled', busy); }
  const note = at('.sm-rp-note'), box = at('.sm-rp-block-on'), go = at('[data-hs-act="report-send"]');
  /* a new report starts with an empty note */
  if (root.getAttribute('data-of') !== String(f.n)) { attr(root, 'data-of', f.n); note.value = ''; box.checked = false; }
  prop(note, 'readOnly', busy);
  text(at('.sm-note'), t('annex.of_max', { n: note.value.length, most: REPORT_NOTE_MAX }));
  attr(at('.sm-rp-block'), 'hidden', blocked ? '' : null);
  text(at('.sm-rp-block span'), t('annex.rep_block', { name: r.name }));
  markup(at('.sm-rp-blocked'), blocked ? IK.row(r.name, t('annex.rep_already')) : '');
  prop(go, 'disabled', !f.reason || busy || !ctx.character);
  text(go, t(busy ? 'moderation.sending' : 'annex.rep_send'));
  cls(at('.sm-said'), 'is-bad', f.state === 'failed');
  text(at('.sm-said'), f.said || (f.reason ? '' : t('moderation.pick_reason')));
}

/** A key in the note, or the pointer on Block: true when it was this drawing's own. */
export function actReport(ctx, host, action, ev, el, { r }) {
  if (action === 'report-note') { if (ev.type === 'input') text(host.querySelector('.sm-note'), t('annex.of_max', { n: el.value.length, most: REPORT_NOTE_MAX })); return true; }
  if (ev.type === 'mouseover' && action === 'report-tip' && r) {
    showHtml(ctx.doc, el, 'report|' + r.id, () => IK.tip({ name: t('annex.rep_block', { name: r.name }), sub: t('annex.rep_when') },
      IK.row(t('crew.block_whispers'), t('annex.rep_barred')) + IK.row(t('crew.block_requests'), t('annex.rep_barred')) + IK.row(t('crew.block_chat'), t('annex.rep_hidden'))));
  }
  if (ev.type === 'mouseout' && !el.contains(ev.relatedTarget)) hideTip(ctx.doc);
  return ev.type !== 'change' && ev.type !== 'click' || action === 'report-tip';
}
