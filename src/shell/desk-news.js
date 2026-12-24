// ════════════════════════════════════════════════════════════════════════
// src/shell/desk-news.js — WHAT HAPPENS WHILE THE GAME IS IN THE BACKGROUND, TOLD ON THE DESKTOP (Settings, Alerts; this device's own pick).
//
// Every LOOK_MS each open hero is read against what it was: a hunt or a training session that ended, a death, a Rare or Signature found, a job
// whose time is up, a full stamina bar; and the account's whispers and friends coming online. Each is told once, by the server's own id, and
// only while its alert is on (src/data/play-switches.js ALERT_PICKS). A leader's pick that is above this hero or can kill it is told whatever the picks:
// the read below is what the server takes for "this friend was told" (1912-party-told-before-bold.sql), so what it brings must be said.
//   in the background   a desktop notification, where this device asked for them and the browser allows it; on a hidden page its sound too
//   in front            the alert centre says everything but the two it has no line for: a full bar and a friend online are System lines in Chat
// A page hidden past awayAfterMs reads nothing (src/session/page-away.js), so while this device wants notifications each hero is read once every
// READ_MS (hr_load, the ordinary read). The answer is only looked at here: no hero's record takes it, and the return reads afresh as ever.
//   snapOf(cs)            what is judged of a hero's record. Pure
//   newsBetween(was, now) what happened between two of them: [{ id, pick, text }]. Pure
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/setwin.js';
import { ALERT_PICKS } from '../data/play-switches.js';
import { trainingOf as trainedBy } from '../data/training.js';
import { SESSION_CONFIG } from '../session/config.js';
import { switchOn } from '../session/player-switch.js';
import { huntOf, staminaOf } from '../session/hunt-sections.js';
import { nameOf } from '../session/item-sections.js';
import { noticesOf } from '../session/party-sections.js';
import { piecesOf } from '../session/piece-sections.js';
import { createFindQueue } from '../session/find-hold.js';
import { openJobOf } from '../session/trade-sections.js';
import { devicePref } from '../render/device-prefs.js';
import { streamerOn } from '../render/streamer.js';
import { playSound } from '../render/sound.js';
import { t } from '../render/player-text.js';
import { noticeLine } from './party-end-lines.js';

export const LOOK_MS = 5000, READ_MS = 120000;
const SOUND = Object.freeze({ die: 'death', rare: 'rare', end: 'work', done: 'work' });
const PICK = Object.freeze(Object.fromEntries(ALERT_PICKS.map((p) => [p.id, p])));

/** What is judged of a hero's record. */
export function snapOf(cs) {
  const h = huntOf(cs), job = openJobOf(cs), st = staminaOf(cs), held = piecesOf(cs), now = typeof cs.serverNow === 'function' ? cs.serverNow() : NaN;
  return { slot: cs.slot, name: nameOf(cs) || '', now, hunt: h ? { id: h.sessionId, ended: h.ended === true, died: h.endReason === 'died', trains: !!trainedBy(h.huntId) } : null,
    job: job ? { id: job.id, name: job.name, endsAt: job.endsAt } : null, full: !!st && st.capMs !== null && st.capMs > 0 && st.shownMs >= st.capMs,
    found: held ? held.pieces.concat(held.sealed).filter((p) => p.foundBy === cs.slot).map((p) => ({ id: p.id, signature: p.rarity === 'signature' })) : null,
    warned: (noticesOf(cs) || []).filter((n) => n.kind === 'ground_warn').map((n) => ({ id: n.id, text: noticeLine(n, nameOf(cs), [cs]) })) };
}

/** What happened to a hero between two reads. */
export function newsBetween(was, now) {
  const out = [], name = now.name || was.name, note = (id, pick, key, vars) => out.push({ id, pick, slot: now.slot, text: t('setwin.dn_' + key, Object.assign({ name }, vars)) });
  if (was.hunt && !was.hunt.ended && (!now.hunt || now.hunt.id !== was.hunt.id || now.hunt.ended)) {
    const h = now.hunt && now.hunt.id === was.hunt.id ? now.hunt : was.hunt;
    if (h.died) note('die:' + h.id, 'die', 'die'); else if (h.trains) note('done:' + h.id, 'done', 'train'); else note('end:' + h.id, 'end', 'end');
  }
  if (was.job && now.now >= was.job.endsAt) note('job:' + was.job.id, 'done', 'job', { job: was.job.name });
  if (was.full === false && now.full) note('stam:' + now.slot + ':' + Math.floor(now.now / 60000), 'stam', 'stam');
  if (was.found && now.found) { const had = new Set(was.found.map((p) => p.id)); for (const p of now.found) if (!had.has(p.id)) note('piece:' + p.id, 'rare', p.signature ? 'signature' : 'rare'); }
  const read = new Set((was.warned || []).map((w) => w.id));
  for (const w of now.warned || []) if (w.text && !read.has(w.id)) out.push({ id: 'warn:' + w.id, pick: null, slot: now.slot, text: w.text });
  return out;
}

/* A whole hr_load answer read as a hero's record, for snapOf alone. */
const asRecord = (slot, body) => { const at = Date.now(), now = Date.parse(body.now); return { slot, record: body, read: (k) => body[k], serverNow: () => now + Date.now() - at }; };

/* Can this page put a word on the desktop at all? One that can't reads nothing in the background either. */
const shows = (win) => devicePref('desk') === 'on' && !!win.Notification && win.Notification.permission === 'granted';

let W = null;   // { ctx, win, timer, snaps, told, hiddenAt, readAt, whispers, friends }

function tell(n) {
  if (W.told.has(n.id)) return;
  W.told.add(n.id);
  const { ctx, win } = W, doc = ctx.doc;
  if (n.pick && !switchOn(ctx.peers(), PICK[n.pick])) return;
  if (!doc.hidden && doc.hasFocus()) {
    const chat = ctx.account && ctx.account.social && ctx.account.social.chat;
    if ((n.pick === 'stam' || n.pick === 'friend') && chat && chat.note) chat.note(n.text, true);
    return;
  }
  if (doc.hidden && SOUND[n.pick]) playSound(SOUND[n.pick]);
  if (!shows(win)) return;
  try {
    const note = new win.Notification(t('setwin.dn_title'), { body: n.text, tag: n.id, icon: new URL('assets/brand/hearthrise-icon.png', doc.baseURI).href });
    note.onclick = () => { win.focus(); note.close(); if (Number.isInteger(n.slot) && W && W.ctx.goTo && W.ctx.character && W.ctx.character.slot !== n.slot) W.ctx.goTo(n.slot); };
  } catch (e) { /* a browser that shows them only from a service worker: none */ }
}

/* A find still to fall in the hunt this page is drawing (beside another window, say) is told as it falls (src/session/find-hold.js). */
const FINDS = createFindQueue();
const unfallen = (n) => n.id.startsWith('piece:') && FINDS.hold(n.id, W.ctx.peers().find((cs) => cs.slot === n.slot), n.id.slice(6), () => { if (W) tell(n); });

function judge(now) {
  const was = W.snaps.get(now.slot);
  W.snaps.set(now.slot, now);
  if (was) for (const n of newsBetween(was, now)) if (!unfallen(n)) tell(n);
}

async function readAll() {
  const { ctx } = W, server = ctx.account && ctx.account.server;
  for (const cs of server ? ctx.peers() : []) {
    let ans = null;
    try { ans = await server.rpc('hr_load', { p_slot: cs.slot }); } catch (e) { /* the next round asks again */ }
    if (!W || !W.ctx.doc.hidden) return;
    if (ans && ans.ok && ans.body && ans.body.ok === true) judge(snapOf(asRecord(cs.slot, ans.body)));
  }
}

function people() {
  const social = W.ctx.account && W.ctx.account.social;
  if (!social) return;
  const unread = new Map(social.whispers.conversations().filter((c) => c.unread > 0).map((c) => [c.id, { name: c.name, last: (social.whispers.lines(c.tab).at(-1) || {}).id }]));
  if (W.whispers) for (const [id, c] of unread) if (c.last !== undefined && (W.whispers.get(id) || {}).last !== c.last) tell({ id: 'whis:' + id + ':' + c.last, pick: 'whis', slot: null, text: streamerOn() ? t('setwin.dn_whisper_new') : t('setwin.dn_whisper', { name: c.name }) });
  W.whispers = unread;
  const on = new Map(social.friends.friends().map((f) => [f.id, f.online === true]));
  if (W.friends) for (const f of social.friends.friends()) if (f.online && W.friends.get(f.id) === false) tell({ id: 'friend:' + f.id + ':' + Date.now(), pick: 'friend', slot: null, text: t('setwin.dn_friend', { name: f.name }) });
  W.friends = on;
}

function look() {
  const { ctx } = W, at = Date.now(), hidden = ctx.doc.hidden;
  if (!hidden) W.hiddenAt = null; else if (W.hiddenAt === null) W.hiddenAt = W.readAt = at;
  people();
  if (hidden && at - W.hiddenAt >= SESSION_CONFIG.awayAfterMs) {
    if (shows(W.win) && at - W.readAt >= READ_MS) { W.readAt = at; readAll(); }
    return;   // the records stand still past here: the reads are the news
  }
  for (const cs of ctx.peers()) if (cs.record) judge(snapOf(cs));
}

/** Watch while this device wants notifications, or one of the two alerts only this file tells is on. */
export function applyNews(ctx) {
  const on = devicePref('desk') === 'on' || switchOn(ctx.peers(), PICK.stam) || switchOn(ctx.peers(), PICK.friend);
  if (!on) { clearNews(); return; }
  if (W) { W.ctx = ctx; return; }
  const win = ctx.doc.defaultView;
  W = { ctx, win, snaps: new Map(), told: new Set(), hiddenAt: null, readAt: 0, whispers: null, friends: null, timer: win.setInterval(look, LOOK_MS) };
  look();
}

export function clearNews() { if (W) { W.win.clearInterval(W.timer); W = null; } }
