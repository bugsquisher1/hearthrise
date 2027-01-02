// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-player.js — REPORT A PLAYER (1326-player-reports.sql).
//
// Opened by the player menu's Report on a name: in chat (the line it was pressed on rides along, whispers too), town, a list or a
// party. Who and which line are ctx.account.social.reporting (src/social/player-report.js); this window adds a reason from
// src/data/report-reasons.js, an optional note, and Block in the same step. One press sends one intent; the server copies the line
// itself and answers ok or a refusal in words. Block, when ticked, is the social side's own Block (BlockStore), whatever the report's
// answer. The reported player is never told. States (data-state on .rp): edit → sending → sent | failed, as Report a problem.
// Every word: src/data/text/moderation.js.
// ════════════════════════════════════════════════════════════════════════
import { REPORT_REASONS, REPORT_NOTE_MAX } from '../../data/report-reasons.js';
import { sendReport } from '../../social/player-report.js';
import { refusalText } from '../intent-words.js';
import { keylessOn } from '../key-words.js';
import { attr, cls, prop, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { smallDoor, HOST, hostIn } from './small-iron/door.js';
import '../../data/text/late/moderation.js';

/* THE NEW INTERFACE'S REPORT PLAYER (?ui=iron, ./small-iron/report.js): its note and its Block box carry these names too */
const IRON = smallDoor(new URL('./small-iron/report.js', import.meta.url).href + new URL(import.meta.url).search);
const noteIn = (body) => body.querySelector('.rpp-note, .sm-rp-note');
const blockIn = (body) => body.querySelector('.rpp-block-on, .sm-rp-block-on');

/* The form, per account and report. A new player or line starts it over, and so does Report pressed again on a player whose report was
   sent; a chat line once sent stays sent (the server files a line once). `n` numbers the forms: a new one empties the note and the Block box. */
const FORMS = new WeakMap();
let made = 0;
const keyOf = (r) => (r ? r.id + ':' + (r.slot === null ? '' : r.slot) + ':' + (r.line ? r.line.id : '') : '');
function formOf(ctx) {
  const social = ctx.account && ctx.account.social;
  const r = social ? social.reporting : null;
  let f = social ? FORMS.get(social) : null;
  const again = !!f && f.of !== r && f.state === 'sent' && !!r && !r.line;
  if (!f || f.key !== keyOf(r) || again) { f = { key: keyOf(r), n: ++made, of: r, reason: null, state: 'edit', said: '' }; if (social) FORMS.set(social, f); }
  f.of = r;
  return { social, r, f };
}

export function renderReportPlayer(ctx) {
  if (IRON.on(ctx && ctx.doc)) return HOST;
  return '<div class="rp rpp" data-state="edit"><h3 class="hs-sub rpp-who"></h3><p class="hs-note rp-what rpp-what"></p>'
    + '<div class="rpp-reasons" role="radiogroup" aria-label="' + esc(t('moderation.reason')) + '">'
    + REPORT_REASONS.map((x) => '<label class="rp-shot rpp-reason"><input type="radio" name="rpp-reason" value="' + esc(x.id) + '" data-hs-act="report-reason"> ' + esc(x.label) + '</label>').join('')
    + '</div><textarea class="rp-text rpp-note" rows="3" maxlength="' + REPORT_NOTE_MAX + '" aria-label="' + esc(t('moderation.note')) + '" placeholder="' + esc(t('moderation.note_optional')) + '"></textarea>'
    + '<label class="rp-shot rpp-block"><input type="checkbox" class="rpp-block-on"> <span class="rpp-block-words"></span></label>'
    + '<div class="rp-foot"><button type="button" class="hw-primary is-on" data-hs-act="report-send">' + esc(t('moderation.send')) + '</button>'
    + '<p class="rp-said" role="status" aria-live="polite"></p></div><p class="hh-empty rpp-none"></p></div>';
}

const EVENTS = Object.freeze(['change']), IRON_EVENTS = Object.freeze(['change', 'input', 'mouseover', 'mouseout']);
Object.defineProperty(renderReportPlayer, 'events', { get: () => (IRON.body ? IRON_EVENTS : EVENTS) });

renderReportPlayer.patch = function patchReportPlayer(body, ctx) {
  const host = hostIn(body), again = () => { if (body.isConnected) renderReportPlayer.patch(body, ctx); };
  if (host) { IRON.patch(host, again, (m) => m.patchReport(host, ctx, formOf(ctx), again)); return; }
  const root = body.querySelector('.rpp');
  if (!root) return;
  const { social, r, f } = formOf(ctx);
  attr(root, 'data-state', f.state);
  if (root.getAttribute('data-of') !== String(f.n)) { attr(root, 'data-of', f.n); prop(noteIn(root), 'value', ''); prop(blockIn(root), 'checked', false); }
  /* once sent, the form folds to its answer line: the reasons and the note are done with */
  const open = r && f.state !== 'sent';
  for (const el of root.querySelectorAll('.rp-foot, .rpp-what')) attr(el, 'hidden', r ? null : '');
  for (const el of root.querySelectorAll('.rpp-reasons, .rpp-note')) attr(el, 'hidden', open ? null : '');
  text(root.querySelector('.rpp-who'), r ? t('moderation.who', { name: r.name }) : t('moderation.who_none'));
  text(root.querySelector('.rpp-what'), r && r.line ? t(r.line.kind === 'whisper' ? 'moderation.about_whisper' : 'moderation.about_line') : r ? t('moderation.about_player') : '');
  text(root.querySelector('.rpp-none'), r ? '' : t(keylessOn(ctx) ? 'moderation.none_touch' : 'moderation.none_keys'));
  cls(root.querySelector('.rpp-none'), 'is-on', !r);
  for (const input of root.querySelectorAll('input[name="rpp-reason"]')) {
    prop(input, 'checked', input.value === f.reason);
    prop(input, 'disabled', f.state === 'sending' || f.state === 'sent');
  }
  const blocked = !!(r && social && social.blocks && social.blocks.has(r.id));
  attr(root.querySelector('.rpp-block'), 'hidden', open && !blocked ? null : '');
  text(root.querySelector('.rpp-block-words'), r ? t('moderation.block_too', { name: r.name }) : '');
  prop(root.querySelector('.rpp-note'), 'readOnly', f.state === 'sending' || f.state === 'sent');
  const btn = root.querySelector('[data-hs-act="report-send"]');
  prop(btn, 'disabled', !r || !f.reason || f.state === 'sending' || f.state === 'sent' || !ctx.character);
  text(btn, t(f.state === 'sending' ? 'moderation.sending' : f.state === 'sent' ? 'moderation.sent' : 'moderation.send'));
  /* Send stays off until a reason is picked: the line beside it says so */
  text(root.querySelector('.rp-said'), f.said || (r && !f.reason ? t('moderation.pick_reason') : ''));
};

async function send(ctx, body) {
  const { social, r, f } = formOf(ctx);
  if (!r || !f.reason || f.state === 'sending' || f.state === 'sent' || !ctx.character) return;
  const block = blockIn(body).checked && !(social.blocks && social.blocks.has(r.id));
  f.state = 'sending'; f.said = '';
  renderReportPlayer.patch(body, ctx);
  const res = await sendReport(ctx.account, ctx.character.slot, r, f.reason, noteIn(body).value);
  let blockedNow = false;
  if (block) { try { const b = await social.blocks.set(r.id, true); blockedNow = !b || b.ok !== false; } catch (e) { blockedNow = false; } }
  f.state = res.ok ? 'sent' : 'failed';
  const said = res.ok ? t('moderation.report_sent') : refusalText(res, ctx.character);
  f.said = blockedNow ? t('moderation.said_blocked', { said, name: r.name }) : said;
  if (res.ok && FORMS.get(social) === f) prop(noteIn(body), 'value', '');   // another player's note stays
  if (body.isConnected) renderReportPlayer.patch(body, ctx);
}

renderReportPlayer.act = function actReportPlayer(ctx, body, action, ev, el) {
  const { f } = formOf(ctx), host = hostIn(body);
  if (host && (!IRON.body || IRON.body.actReport(ctx, host, action, ev, el, formOf(ctx)))) return false;
  if (action === 'report-reason' && ev.type === 'change') {
    if (f.state === 'failed') { f.state = 'edit'; f.said = ''; }
    f.reason = el.value;
  } else if (action === 'report-send' && ev.type === 'click') {
    send(ctx, body);
    return false;
  } else return false;
  renderReportPlayer.patch(body, ctx);
  return false;
};
