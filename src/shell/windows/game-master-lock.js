// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-lock.js — THE GAME MASTER WINDOW'S LOCK (2070-gm-lock.sql, src/session/gm-lock.js), and its Access page.
//
// Before anything else the window asks the server whether this session is unlocked, and shows one thing: set up two-step codes (an account with none,
// the tools on or off: they are turned on in the dashboard once an authenticator is there),
// a code to type, the tools off, or the tools with the time left over them. It decides nothing: the server refuses every tool of a locked session, and
// an answer that says so brings the code back here.
//   patchLock(host, ctx, again)   draws the lock; answers the element the pages are built in, or null while locked
//   actLock(…)                    every press whose name begins `gl-`
//   unlocked(account)             whether the pages may be pressed
//   ACCESS                        the Record page's part: the authenticators, and Shut Off All Tools
// A PAGE HALF FILLED IN OUTLIVES THE FIFTEEN MINUTES: it is hidden, and stands again after the next code. Lock Now takes it away.
// A RISKY TOOL ASKS HERE for its new code (codeFrom) while its own press waits.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmtools.js';
import { attr, element, prop, rows, text } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { lengthWords, localDay } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { codeFrom, gmCheckCode, gmDeviceNew, gmDeviceOff, gmDeviceOn, gmDevices, gmLockState, gmOpen, gmRelock, gmShutOff, gmUnlock, lockHeard } from '../../session/gm-lock.js';
import { refusalText } from '../intent-words.js';
import { holdAsks } from '../armed-ask.js';

const DIGITS = 6;
const STATES = new WeakMap();
/* `on` null: not read yet. `until` is by this computer's clock, from the server's own time left. */
const stateOf = (account) => {
  if (!STATES.has(account)) STATES.set(account, holdAsks('game-master', { on: null, until: 0, clear: false, devices: null, setup: null, fresh: null, pending: false, failed: false, ask: null, said: '' }, { ask: null }));
  return STATES.get(account);
};
export const unlocked = (account) => { const st = stateOf(account); return st.on === true && st.until > Date.now(); };

const codeBox = (cls, label) => '<input class="gl-code ' + cls + '" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="' + DIGITS + '" data-hs-act="' + cls + '" aria-label="' + esc(label) + '">';
const doorHtml = () => '<div class="gl-code-page" hidden><h3 class="gl-title">' + esc(t('gmtools.code')) + '</h3>' + codeBox('gl-open-code', t('gmtools.code'))
  + IK.row(t('gmtools.unlocks_for'), t('gmtools.minutes', { n: 15 })) + IK.row(t('gmtools.code_from'), t('gmtools.app')) + IK.btn(t('gmtools.unlock'), { primary: true, act: 'gl-unlock', cls: 'gl-full' }) + '</div>'
  + '<div class="gl-first" hidden><h3 class="gl-title">' + esc(t('gmtools.setup')) + '</h3><div class="gl-first-setup"></div></div>'
  + '<div class="gl-off" hidden><h3 class="gl-title">' + esc(t('gmtools.off_title')) + '</h3>' + IK.row(t('gmtools.off_where'), t('gmtools.off_dash')) + IK.btn(t('gmtools.retry'), { act: 'gl-read', cls: 'gl-full' }) + '</div>'
  + '<div class="gl-wait" hidden><p class="gl-reading"></p>' + IK.btn(t('gmtools.retry'), { act: 'gl-read', cls: 'gl-retry' }) + '</div>';
/* One authenticator being set up: its button first, then its picture, its key and its first code. On the door and on the Access page alike. */
const setupHtml = (label) => IK.btn(label, { act: 'gl-new', cls: 'gl-new' }) + '<div class="gl-setup" hidden><p class="gl-note">' + esc(t('gmtools.setup_scan')) + '</p>'
  + '<img class="gl-qr" alt="' + esc(t('gmtools.qr')) + '" width="184" height="184">' + IK.row(t('gmtools.setup_key'), '', { cls: 'gl-key' }) + codeBox('gl-first-code', t('gmtools.code'))
  + '<div class="gm-row">' + IK.btn(t('gmtools.setup_done'), { primary: true, act: 'gl-new-on' }) + IK.btn(t('gmtools.cancel'), { act: 'gl-new-no' }) + '</div></div>';
const HOST = () => '<div class="gl-bar" hidden><span class="gl-left"></span>' + IK.btn(t('gmtools.lock_now'), { act: 'gl-lock' }) + '</div>'
  + '<div class="gl-fresh" hidden><h3 class="gl-title gl-fresh-title">' + esc(t('gmtools.fresh')) + '</h3>' + codeBox('gl-fresh-code', t('gmtools.fresh')) + '<p class="gl-note gl-fresh-note"></p>'
  + '<div class="gm-row gl-mid">' + IK.btn(t('gmtools.go'), { primary: true, act: 'gl-fresh-go' }) + IK.btn(t('gmtools.cancel'), { act: 'gl-fresh-no' }) + '</div></div>'
  + '<div class="gl-door" hidden>' + doorHtml() + '</div><p class="gl-said" role="status" aria-live="polite"></p><div class="gl-tools" hidden></div>';

/** What a refusal of the lock's reads as. */
export function lockRefusal(r, cs) {
  switch (r && r.error) {
    case 'gm_code_wrong': return t('gmtools.no_wrong');
    case 'gm_code_rate': return t('gmtools.no_rate');
    case 'gm_code_off': return t('gmtools.no_mfa');
    case 'gm_code': return t('gmtools.no_new');
    default: return refusalText(r || { error: 'network' }, cs);
  }
}

/* The server's word on the lock, kept by this computer's clock. */
function heard(st, r) {
  if (!r.ok) return;
  st.on = r.tools_on !== false;
  st.until = r.until ? Date.now() + Math.max(0, Date.parse(r.until) - Date.parse(r.now)) : 0;
}
async function read(ctx, st) {
  const r = await gmLockState(ctx.account);
  st.failed = !r.ok;
  if (!r.ok) { st.said = lockRefusal(r, ctx.character); return; }
  heard(st, r);
  const list = await gmDevices(ctx.account);
  if (list) st.devices = list; else { st.failed = true; st.said = refusalText({ error: 'network' }, ctx.character); }
}
/* One ask at a time: every button of the lock is off until it is answered. */
async function run(ctx, again, go) {
  const st = stateOf(ctx.account);
  if (st.pending) return;
  st.pending = true; st.said = '';
  again();
  try { await go(st); } finally { st.pending = false; again(); }
}

export function patchLock(host, ctx, again) {
  const st = stateOf(ctx.account), $ = (q) => host.querySelector(q);
  if (!$('.gl-door')) {
    host.innerHTML = HOST();
    $('.gl-first-setup').innerHTML = setupHtml(t('gmtools.setup_start'));
    lockHeard(ctx.account, () => { st.until = 0; run(ctx, again, (s) => read(ctx, s)); });
    codeFrom(ctx.account, (next) => new Promise((done) => { if (st.fresh) st.fresh.done(false); st.fresh = { done, next, drawn: false }; again(); }));
  }
  if (st.on === null && !st.pending && !st.failed) { run(ctx, again, (s) => read(ctx, s)); return null; }
  const open = unlocked(ctx.account), none = !!st.devices && !st.devices.length;
  const show = open ? '' : st.on === false && !none ? 'off' : st.on === null || !st.devices ? 'wait' : none ? 'first' : 'code';
  attr($('.gl-door'), 'hidden', open ? '' : null);
  for (const [view, q] of [['code', '.gl-code-page'], ['first', '.gl-first'], ['off', '.gl-off'], ['wait', '.gl-wait']]) attr($(q), 'hidden', view === show ? null : '');
  text($('.gl-reading'), st.failed ? '' : t('gmtools.reading'));
  attr($('.gl-retry'), 'hidden', st.failed ? null : '');
  attr($('.gl-bar'), 'hidden', open ? null : '');
  if (open) text($('.gl-left'), t('gmtools.locks_in', { time: lengthWords(st.until - Date.now()) }));
  if (show === 'first') patchSetup($('.gl-first'), st);
  if (!open && st.fresh) { st.fresh.done(false); st.fresh = null; }
  attr($('.gl-fresh'), 'hidden', st.fresh ? null : '');
  if (st.fresh && !st.fresh.drawn) {
    st.fresh.drawn = true;
    text($('.gl-fresh-note'), st.fresh.next ? t('gmtools.fresh_again') : '');
    $('.gl-fresh-code').value = ''; $('.gl-fresh-code').focus();
  }
  for (const b of host.querySelectorAll('button[data-hs-act^="gl-"]')) prop(b, 'disabled', st.pending);
  text($('.gl-said'), st.said);
  const tools = $('.gl-tools');
  if (!open && st.clear) { tools.textContent = ''; st.clear = false; }
  attr(tools, 'hidden', open && !st.fresh ? null : '');
  return open ? tools : null;
}

/* The picture comes as a data address with the drawing unescaped in it: escaped here, so nothing in it ends the address early. */
const pictureOf = (src) => { const at = String(src).indexOf(','); return 'data:image/svg+xml;utf8,' + encodeURIComponent(String(src).slice(at + 1)); };
function patchSetup(root, st) {
  const s = st.setup;
  attr(root.querySelector('.gl-new'), 'hidden', s ? '' : null);
  attr(root.querySelector('.gl-setup'), 'hidden', s ? null : '');
  const img = root.querySelector('.gl-qr');
  if (!s) { img.removeAttribute('src'); text(root.querySelector('.gl-key b'), ''); return; }
  attr(img, 'src', pictureOf(s.picture));
  text(root.querySelector('.gl-key b'), s.key);
}

/* ── The Access page ── */
function patchAccess(root, ctx) {
  const st = stateOf(ctx.account), $ = (q) => root.querySelector(q), list = st.devices || [];
  if (!root.firstChild) {
    root.innerHTML = '<section class="gm-part">' + IK.sec(t('gmtools.devices')) + '<ul class="gl-devices"></ul><p class="gl-note gl-one">' + esc(t('gmtools.one_device')) + '</p>' + setupHtml(t('gmtools.add')) + '</section>'
      + '<section class="gm-part">' + IK.sec(t('gmtools.emergency')) + IK.row(t('gmtools.shut_effect'), t('gmtools.shut_effect_is')) + IK.row(t('gmtools.off_where'), t('gmtools.off_dash')) + IK.btn(t('gmtools.shut_off'), { act: 'gl-shut', cls: 'gl-shut' }) + '</section>'
      + '<div class="gl-sure" hidden><p class="gl-sure-words"></p><div class="gm-row">' + IK.btn('', { primary: true, act: 'gl-yes' }) + IK.btn(t('gmtools.cancel'), { act: 'gl-no' }) + '</div></div>';
  }
  rows($('.gl-devices'), list, {
    key: (d) => d.id,
    build: (d) => element(ctx.doc, '<li class="gl-device"><b></b> <span></span>' + IK.btn(t('gmtools.remove'), { act: 'gl-remove', attrs: { 'data-id': d.id } }) + '</li>'),
    patch: (li, d) => { text(li.querySelector('b'), d.name); text(li.querySelector('span'), t('gmtools.added', { date: localDay(Date.parse(d.at)) })); attr(li.querySelector('button'), 'hidden', list.length > 1 ? null : ''); },
  });
  attr($('.gl-one'), 'hidden', list.length === 1 ? null : '');
  patchSetup(root, st);
  attr($('.gl-sure'), 'hidden', st.ask ? null : '');
  if (st.ask) { text($('.gl-sure-words'), st.ask.words); text($('[data-hs-act="gl-yes"]'), st.ask.yes); }
  for (const b of root.querySelectorAll('button[data-hs-act^="gl-"]')) prop(b, 'disabled', st.pending);
}
/** The authenticators and Shut Off All Tools: drawn inside the Record page (game-master-record.js). */
export const ACCESS = Object.freeze({ patch: patchAccess });

/** Another page is opened: what the last one was told goes. */
export const quiet = (account) => { stateOf(account).said = ''; };
const said = (st, r, ctx, done) => { st.said = r.ok ? done : lockRefusal(r, ctx.character); return r.ok; };
const nameFor = (st) => { const taken = new Set((st.devices || []).map((d) => d.name)); let n = 1; while (taken.has(t('gmtools.device', { n }))) n++; return t('gmtools.device', { n }); };

/** One press of the lock's, or a code typed: its sixth digit sends it. */
export function actLock(ctx, host, action, ev, btn, again) {
  const st = stateOf(ctx.account), $ = (q) => host.querySelector(q), account = ctx.account;
  const typing = { 'gl-open-code': 'gl-unlock', 'gl-fresh-code': 'gl-fresh-go', 'gl-first-code': 'gl-new-on' }[action];
  if (typing) {
    if (ev.type !== 'input') return false;
    const v = btn.value.replace(/\D/g, '').slice(0, DIGITS);
    if (btn.value !== v) btn.value = v;
    if (v.length < DIGITS) return false;
  } else if (ev.type !== 'click') return false;
  const from = btn.closest('.gl-first, .gm-access') || host;   // the setup pressed: the door's or the Access page's
  const take = (q, root = host) => { const box = root.querySelector(q), v = box.value; box.value = ''; return v; };
  const go = {
    'gl-read': (s) => { s.failed = false; return read(ctx, s); },
    'gl-unlock': async (s) => {
      const r = await gmUnlock(account, take('.gl-open-code'));
      if (said(s, r, ctx, '')) heard(s, r);
      if (r.error === 'gm_off') s.on = false;
    },
    'gl-lock': async (s) => { const r = await gmRelock(account); if (said(s, r, ctx, '')) { s.until = 0; s.clear = true; } },
    'gl-fresh-go': async (s) => {
      const f = s.fresh, code = take('.gl-fresh-code');
      if (!f) return;
      if (!said(s, await gmCheckCode(account, code), ctx, '')) return;
      s.fresh = null; f.done(true);
    },
    'gl-new': async (s) => { const r = await gmDeviceNew(account, nameFor(s)); if (said(s, r, ctx, '')) s.setup = r; },
    'gl-new-on': async (s) => {
      if (!s.setup) return;
      const first = !(s.devices || []).length, r = await gmDeviceOn(account, s.setup.id, take('.gl-first-code', from));
      if (!said(s, r, ctx, t('gmtools.added_done'))) return;
      s.setup = null;
      s.devices = (await gmDevices(account)) || s.devices;
      /* the first code of all opens the tools too: the server judges it as any other */
      if (first) { const o = await gmOpen(account); if (o.ok) heard(s, o); }
    },
    'gl-yes': async (s) => { const a = s.ask; s.ask = null; if (a) await a.go(s); },
  }[typing || action];
  if (go) { run(ctx, again, go); return false; }
  if (action === 'gl-fresh-no' && st.fresh) { const f = st.fresh; st.fresh = null; st.said = ''; f.done(false); }
  if (action === 'gl-new-no') { st.setup = null; st.said = ''; }
  if (action === 'gl-no') st.ask = null;
  if (action === 'gl-shut') {
    st.ask = { words: t('gmtools.shut_ask'), yes: t('gmtools.shut_off'), go: async (s) => { const r = await gmShutOff(account); if (said(s, r, ctx, '')) { s.on = false; s.until = 0; s.clear = true; } } };
  }
  const d = action === 'gl-remove' && (st.devices || []).find((x) => x.id === btn.getAttribute('data-id'));
  if (d) {
    st.ask = { words: t('gmtools.remove_ask', { name: d.name }), yes: t('gmtools.remove'), go: async (s) => {
      if (said(s, await gmDeviceOff(account, d.id), ctx, t('gmtools.removed_done'))) s.devices = (await gmDevices(account)) || s.devices;
    } };
  }
  again();
  return false;
}
