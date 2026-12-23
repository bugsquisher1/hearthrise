// ════════════════════════════════════════════════════════════════════════
// src/app/iron/leaving.js — ACCOUNT PENDING DELETION (?ui=iron; the owner's leftover screens, 2026-12-22): ../account-leaving.js's screen on the square,
// the Great Hearth burned down to coals while the account waits.
//
//   leavingScreen(doc, o)   { key, width, cold, title, body } for ./stage.js. `o`: { purgeAt (the server's instant), keep (one hr_account_keep), win }
//
// Keep Account sends once, off until it answers; on the yes the page signs back in from the kept login, on the lit fire of ./entry.js entering().
// Once the server says the deletion has begun nothing can stop it: the rows say so and Keep goes. Sign Out is boot.js's own press (data-app).
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/annex.js';
import { IK } from '../../render/iron-kit.js';
import { localDay, shortTime } from '../../render/format.js';
import { keepRefusal } from '../account-leaving.js';
import { t } from '../../render/player-text.js';
import { messageHtml, node } from './parts.js';

const HOUR = 3600000, DAY = 24 * HOUR;
/** How long is left, to the nearest day while there are two or more: a week asked for a minute ago is 7 days. */
const left = (ms) => (ms >= 2 * DAY ? t('annex.ac_days', { count: Math.round(ms / DAY) }) : shortTime(ms));

function rowsHtml(purgeAt, started) {
  const at = Date.parse(String(purgeAt || '')), ms = at - Date.now();
  if (started) return IK.row(t('annex.lv_when'), t('annex.lv_started'), { tone: 'loss' }) + IK.row(t('account.keep'), t('annex.lv_over'));
  return (ms > 0 ? IK.row(t('annex.lv_when'), t('annex.lv_in', { time: left(ms) }), { tone: 'loss' }) : '') + (Number.isFinite(at) ? IK.row(t('annex.lv_date'), localDay(at)) : '')
    + IK.row(t('annex.lv_so_far'), t('annex.lv_nothing')) + IK.row(t('annex.lv_heroes'), t('annex.lv_suspended')) + IK.row(t('annex.lv_after'), t('annex.lv_after_v'));
}

export function leavingScreen(doc, o) {
  const body = node(doc, '<div class="id-body id-leaving" data-account-leaving><div data-id-rows>' + rowsHtml(o.purgeAt, false) + '</div>' + messageHtml()
    + '<div class="id-presses">' + IK.btn(t('account.sign_out'), { attrs: { 'data-app': 'sign-out' } }) + IK.btn(t('account.keep'), { primary: true, attrs: { 'data-leaving': 'keep' } }) + '</div></div>');
  const keep = body.querySelector('[data-leaving="keep"]'), said = body.querySelector('.auth-message');
  keep.addEventListener('click', async () => {
    if (keep.disabled) return;
    keep.disabled = true;
    keep.textContent = t('account.keeping');
    said.textContent = '';
    const r = await o.keep();
    if (!body.isConnected) return;   // signed out while it asked
    if (r.ok) { o.win.location.reload(); return; }
    if (r.code === 'purge_started') { body.querySelector('[data-id-rows]').innerHTML = rowsHtml(o.purgeAt, true); keep.remove(); return; }
    said.textContent = keepRefusal(r.code);
    keep.disabled = false;
    keep.textContent = t('account.keep');
  });
  return { key: 'leaving', width: 500, cold: true, title: t('account.leaving_title'), body };
}
