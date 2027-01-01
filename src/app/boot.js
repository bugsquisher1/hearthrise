// ════════════════════════════════════════════════════════════════════════
// src/app/boot.js — THE CLIENT'S ENTRY (play.html).
//
//   boot → auth (src/net/auth.js over the one supabase-js client)
//        → AccountSession (src/session/account-session.js): one per login
//        → the characters screen: the account's heroes, read from the server (src/app/slot-offer.js: the line over them, and
//          rowsShown: one hero first, so an empty slot shows only to an account with no hero; Tyler RD-Q6 a)
//        → an empty (or unnamed) slot opens the creation step (src/app/hero-create.js): a name, a way to fight and four
//          colours, ONE intent; a hero enters town on the server's yes. The rest of the company is recruited in one press at
//          Level 5, in the game (src/shell/windows/recruits-pane.js)
//        → the game: the character strip (character-strip.js; up to the server's concurrent limit, each its own CharacterSession, and
//          the account's heroes not open here, one Play press each), built once; the World pane with the shell over it for the
//          VIEWED character (world-pane.js); one alert centre for the account (src/shell/alerts.js) over every open character
//
// The shown character is AccountSession.viewed, a view pointer: a switch remounts only the pane; it streams live and the others play
// on the server (a plain read a minute, CharacterSession.setViewed). A reload signs back in from the stored session and reopens the
// heroes this tab had open, the shown one shown (AccountSession.lastOpen; a hero picked once is never picked again
// by hand), while the server still loads them; else the characters screen. A fresh tab reopens the heroes this device played last
// too; a sign-in and a sign-out start at the list.
//
// THE CLOSED GAME: the first 403 hr_closed (an account not on the allowlist) replaces everything with the closed notice
// (closed-notice.js: the account id to pass on, and Check again).
//
// A NEW RELEASE (new-version.js): every screen asks which build the site serves; a different one raises one reload banner. An answer
// that looks like a stale client's asks at once.
//
// A DEAD SESSION (a refused refresh, or a sign-out in another tab) closes every character and lands on sign-in with one plain line;
// nothing is retried in the background.
//
// A LOGIN THE AUTH SERVER COULD NOT RENEW (no network at boot drew the sign-in form over a good login):
// auth.unreachable() keeps it, so the page shows Reconnecting, asks again (retry.js: backed off, at once when back online, or when
// supabase-js renews it itself, onChange 'refreshed') and goes on to the game with no password. A refused login is over: the sign-in
// form. One still renewing after RECONNECT_SHOW_MS shows the same screen while it waits.
//
// ANOTHER ACCOUNT SIGNED IN ON THIS DEVICE (another tab; auth.js 'switched'): the page plays ONE account, so it reloads as the one the
// device now holds. Until then its server link sends nothing (auth.tokensFor: its own login's token only), so no call or answer
// crosses between accounts.
// ════════════════════════════════════════════════════════════════════════

import { SUPABASE_CONFIG, createSupabaseClient, authLockFor, captchaFor } from '../net/supabase-bootstrap.js';
import { createBootTiming } from '../net/boot-timing.js';
import { createAuth, AUTH_COPY, DISCORD } from '../net/auth.js';
import { SESSION_CONFIG } from '../session/config.js';
import { createServerLink } from '../session/server.js';
import { renderAuthScreen, AUTH_BRAND, firstMode, rememberHere } from './sign-in.js';
import { renderBannedNotice, renderClosedNotice } from './closed-notice.js';
import { startObservability, track, trackOnce, useHeroReaders } from '../net/observability.js';
import { GAME_MODULES } from './game-modules.js';
import { loadGlyphs } from './glyphs-loader.js';
import { startDiagnostics } from '../net/diagnostics.js';
import { mountPressAck } from '../shell/press-ack.js';
import { mountOffWhy } from '../shell/off-why.js';
import { mountLauncherNames } from '../shell/launcher-names.js';
import { connection, mountConnectionLine } from '../net/connection.js';
import { liveOverlayWanted, mountLiveOverlay } from './live-overlay.js';
import { mountNewVersion } from './new-version.js';
import { frameOf, mountDevicePx, sizePicked, SIZE_PARTS } from '../render/device-px.js'; import { mountUiSkin, UI_SKIN_EVENT, uiIron } from '../render/ui-skin.js'; import { mountStreamer, shownEmail } from '../render/streamer.js';
import { raiseBackdrop } from './auth-backdrop.js';
import { say, pageLang } from '../data/lang.js';
import { keepTrying } from '../net/retry.js';
import { mountSiteNotice, startWith } from './site-notice.js';
import { lostWords } from '../net/site-status.js';

/** When the signed-in account was made (the auth user's created_at), in ms, or null. Display only (the What's new card's fresh line). */
function createdAtOf(auth) {
  const s = auth && typeof auth.session === 'function' ? auth.session() : null;
  const at = s && s.user ? Date.parse(s.user.created_at) : NaN;
  return Number.isFinite(at) ? at : null;
}

/* How long the roster's read may take before its line says the server is slow to answer. */
const SLOW_LOAD_MS = 4000;

/* How long a stored login's renewal may run at boot before the page says it is reconnecting (supabase-js retries for about 50 s). */
const RECONNECT_SHOW_MS = 4000;

/* THE GAME HALF (game-half.js): the account, its heroes, the World pane and the shell, which the sign-in screen never draws. This
   module imports only what that screen needs, so the form shows after a few dozen files (lane b-first-load 2026-11-13). The game half is
   asked for as this module runs, its files all at once (GAME_MODULES, generated: tests/module-preload.mjs --write; one import level at a
   time is about eight round trips), so they land while the player types. Nothing below the sign-in screen runs before it is in:
   startAccount awaits it. */
/** @type {typeof import('./game-half.js')} */
let G = /** @type {any} */ (null);
let preloaded = false;
function preloadGame(doc) {
  if (preloaded) return; preloaded = true;
  /* at this module's own stamp (the site build writes one on every import): a preload at any other key is a second fetch */
  const stamp = new URL(import.meta.url).search;
  for (const path of GAME_MODULES) {
    const link = doc.createElement('link');
    link.rel = 'modulepreload';
    link.href = path + stamp;
    doc.head.appendChild(link);
  }
}
function loadGameHalf(doc) {
  preloadGame(doc);
  /* in another language the game's tables are read and put in it first (in-language.js), so every module of the game half finds its words */
  const ready = pageLang() === 'en' ? Promise.resolve() : import((/^pl/.test(pageLang()) ? new URL('./in-polish.js', import.meta.url) : new URL('./in-language.js', import.meta.url)).href);
  return ready.then(() => import('./game-half.js')).then((m) => { G = m; useHeroReaders(m.HERO_READERS); return Promise.all([m.loadIronHud(doc), m.loadEntry(doc)]).then(() => m); });
}

function startApp(win, site) {
  /* What this load saw go wrong (src/net/diagnostics.js), on every host: a player's report attaches it.
     First, so its console copy sits under Sentry's. Then errors and replays (src/net/observability.js):
     telemetry only, nothing sent off hearthrise.net. */
  const diag = startDiagnostics(win);
  const obs = startObservability(win);
  const doc = win.document;
  const root = doc.getElementById('app');
  /* A touch-only screen of any size has no keys and no hover (app.css, shell.css :root.is-touch; a media query for it
     would be a new spelling, tests/breakpoint-guard.mjs). */
  doc.documentElement.classList.toggle('is-touch', win.matchMedia('(hover: none) and (pointer: coarse)').matches);
  /* The screen's devicePixelRatio as --dpr, so every frame and icon draws whole device px at 125 % and 150 % too (tokens.css). */
  mountStreamer(win); mountDevicePx(win); mountUiSkin(win);   // and the new interface's switch (../render/ui-skin.js): the team's word, this device's pick, never drawn on a phone
  const fresh = mountNewVersion(win, { lost: () => connection.state() === 'lost' });
  connection.subscribe((s) => { if (s === 'lost') fresh.check(); });   // the game may have moved: a page left on the old address asks at once
  /* THE TEAM'S NOTICE (status.json, ./site-notice.js): a planned update's time above the app, and the words for a server that is down */
  mountSiteNotice(win, site);
  const online = () => win.navigator.onLine !== false;
  /* a window's file lost to a release (content-hashed chunks): ask now, so the Reload banner shows instead of a dead press */
  win.addEventListener('hr-late-import-failed', () => { fresh.check(true); });   // LATE_IMPORT_FAILED, src/utils/late-import.js
  /* the new first screens (./iron/entry-door.js), or null */
  const door = () => (G ? G.entryOf(doc) : null);
  let again = null;   // redraws the screen now up
  const rootFor = (d, redo) => { again = redo; root.className = d ? 'app' : 'app is-auth'; return d; };
  win.addEventListener(UI_SKIN_EVENT, () => {
    if (frameOf(win)) win.parent.dispatchEvent(new Event('resize'));   // the frame's zoom is the new interface's (../render/size-frame.js)
    if (pane) G.loadIronHud(doc).then(() => { if (pane) showPane(true); }, gameFailed); else if (G && again) { const f = again; G.loadEntry(doc).then(() => { if (again === f) f(); }); }
  });   // the size class crossed the phone query, or the team turned the new one off: drawn again in its skin
  const HS = win.HearthriseStorage;
  const store = SESSION_CONFIG.authStore === 'tab' ? HS.session : HS;
  const authLock = authLockFor(win, store, SESSION_CONFIG.authKey);
  const client = createSupabaseClient(win.supabase, store, SESSION_CONFIG.authKey, authLock.lock);
  /* A page opened by a friend's link keeps its code through the sign-up email (GR-72, src/social/friend-link.js). */
  const friendBack = /[?&]friend=[a-z0-9]{10}(?:&|$)/i.test(win.location.search) ? win.location.search : '';
  const auth = createAuth({ client, lock: authLock, device: HS, tab: HS.session, redirectTo: win.location.origin + win.location.pathname + friendBack, doc, captcha: captchaFor(win) });
  const timing = createBootTiming(win, { lockStats: authLock.stats, perf: diag.perf });
  const gameHalf = loadGameHalf(doc);
  /* a failure is answered where the half is awaited (startAccount) */
  gameHalf.then((m) => m.watchTabLeft(win, () => alerts, () => account), () => {});
  let held = uiIron(doc);   // the new first screens come with the game half
  const free = () => { held = false; }, ready = held ? gameHalf.then(free, free) : Promise.resolve();
  let starting = false;   // startAccount is waiting for the game half: a second call (a sign-in event beside it) does nothing
  let account = null;
  let alerts = null;
  let watchers = [];   // the account's page-level watchers: the press acknowledgement, ?debug=live
  let pane = null;
  let strip = null;
  let paneSeq = 0, opening;
  let openAfter = null;
  let standing = null;   // the windows open on the hero being left, for the one shown next (world-pane.js)
  let creating = null;
  let rosterSlots = [];   // the account's existing characters, as the roster last read them
  let roster = [];        // the roster rows the characters screen shows (the server's, as last read)
  let waiting = null;     // the characters screen drawn over a read the server did not answer: redrawn when it does
  let openWhy = null;     // why the last hero asked for did not open
  let soon = new Set();   // the heroes play() opens next, beside the one it shows: off the strip's not-open list until tried
  let offered = false;    // taken straight to its first hero
  let reconnect = null;   // keepTrying while a kept login waits for the auth server (showReconnecting)

  const recovering = /type=recovery/.test(win.location.hash);
  /* AN EMAIL LINK THAT DID NOT WORK (expired, used twice, or opened first by a mail scanner) comes back with its error in the
     hash; supabase-js says nothing, and a stranger who pressed the link looked at a blank sign-in screen (door panel 2026-11-04). */
  const badLink = /(?:^#|&)error(?:_code)?=/.test(win.location.hash);

  function clear() {
    paneSeq++;
    /* the first screen takes over from the loading shell play.html paints (src/platform/load-shell.js) */
    const loading = doc.querySelector('.boot-shell');
    if (loading) loading.remove();
    if (creating) { creating.destroy(); creating = null; }
    if (reconnect) { reconnect.stop(); reconnect = null; }
    if (pane) { pane.destroy(); pane = null; }
    standing = null; opening?.over();
    if (strip) { strip.destroy(); strip = null; }
    root.innerHTML = '';
  }

  function showAuth(mode) {
    if (held) { ready.then(() => showAuth(mode)); return; }
    clear();
    obs.screen('auth');
    if (win.HearthriseLanguage) win.HearthriseLanguage.mine('');   // nobody is signed in: a press on this screen is the next player's
    const d = rootFor(door(), () => showAuth(mode));
    if (d) { d.auth(root, { auth, mode, site, signedIn: () => startAccount(false) }); return; }
    const box = doc.createElement('main');
    box.className = 'auth';
    root.appendChild(box);
    renderAuthScreen(box, auth, mode, { signedIn: () => startAccount(false) });
    raiseBackdrop(root, win);
  }

  function showClosed() {
    clear();
    obs.screen('closed');
    const a = account, d = rootFor(door(), showClosed);
    /* set to be deleted (1322-account-privacy.sql): the way back, the date the server's */
    const leaving = a.server.leaving() !== null && G ? { purgeAt: a.server.leaving(), win, keep: () => G.keepAccount(a) } : null;
    const draw = (to) => {
      if (leaving) G.renderAccountLeaving(to, leaving);
      else if (a.server.banned()) renderBannedNotice(to, { discord: DISCORD });
      else renderClosedNotice(to, { id: auth.userId(), discord: DISCORD, win, admission: () => a.admission() });
    };
    if (d && leaving) d.leaving(root, leaving); else if (d) d.dress(root, draw); else { draw(root); raiseBackdrop(root, win); }
  }

  /* THE AUTH SERVER OUT OF REACH WITH A LOGIN KEPT (above): the account screen's card, no form. `retry`: ask again until it answers. */
  function showReconnecting(retry) {
    if (!root.querySelector('[data-reconnecting]')) {
      clear();
      const d = rootFor(door(), () => { root.innerHTML = ''; showReconnecting(retry); });
      if (d) d.reconnecting(root, { now: () => { if (reconnect) reconnect.now(); } });
      else root.innerHTML = '<main class="auth">' + AUTH_BRAND + '<div class="auth-card" data-reconnecting>'
        + '<h1 class="auth-title">' + AUTH_COPY.reconnecting + '</h1>'
        + '<p class="auth-lead" role="status" aria-live="polite" data-reconnect-line>' + AUTH_COPY.reconnectLine + '</p>'
        + '<p class="auth-links"><a class="auth-link" href="' + DISCORD + '" rel="noopener">Join the Discord</a>'
        + '<button type="button" class="auth-link" data-app="sign-in">' + AUTH_COPY.signInAgain + '</button></p></div></main>';
      if (!d) raiseBackdrop(root, win);
    }
    sayReconnect();
    if (retry && !reconnect) reconnect = keepTrying(win, async () => { sayReconnect(); await auth.refresh(); return loginSettled(); }, { wait: true });
  }
  /* the Reconnecting line: the team's words while an update or an outage is on (status.json), else the plain one */
  function sayReconnect() {
    site.get(false).then((st) => {
      const line = root.querySelector('[data-reconnect-line]');
      if (line) line.textContent = (online() && st && st.phase === 'now' && st.words) || line.getAttribute('data-plain') || AUTH_COPY.reconnectLine;
    }, () => {});
  }

  /* While Reconnecting is up: the login is back (the game), over (the sign-in form, with why), or still out of reach (false: ask again). */
  function loginSettled() {
    if (!root.querySelector('[data-reconnecting]')) return true;
    if (auth.userId()) { startAccount(true); return true; }
    if (auth.unreachable()) return false;
    showAuth('sign-in');
    const m = root.querySelector('.auth-message');
    if (m) m.textContent = AUTH_COPY.signedOut;
    return true;
  }

  /* The session ended under the game: close everything, then say so on the sign-in screen. */
  async function sessionEnded() {
    if (!account) return;
    endWatchers();
    if (alerts) { alerts.destroy(); alerts = null; }
    const a = account;
    account = null;
    obs.forget();
    await a.signOut();
    showAuth('sign-in');
    const m = root.querySelector('.auth-message');
    if (m) m.textContent = AUTH_COPY.signedOut;
  }

  function endWatchers() { for (const w of watchers) w.destroy(); watchers = []; }

  async function signOut() {
    endWatchers();
    if (alerts) { alerts.leaving(); alerts.destroy(); alerts = null; }
    if (account) { const a = account; account = null; await a.signOut(); } else await auth.signOut();
    obs.forget();
    showAuth('sign-in');
  }

  /* THE GAME HALF DID NOT LOAD: a file of it failed, and stays failed in this page's module map, so only a new page load
     helps. The page's own second go first (src/platform/load-shell.js, at most twice per release in this tab); past those,
     the loading shell's words and Reload press while it is still up (a reload signing back in), else the same words on
     the sign-in card. */
  function gameFailed(e) {
    console.error('[boot] the game failed to load', e);
    if (typeof win.HearthriseRetryLoad === 'function' && win.HearthriseRetryLoad()) return;
    if (doc.querySelector('.boot-shell') && typeof win.HearthriseLoadFailed === 'function') { win.HearthriseLoadFailed(); return; }
    if (!root.querySelector('.auth-message')) showAuth('sign-in');
    const m = root.querySelector('.auth-message');
    if (m) m.textContent = AUTH_COPY.loadFailed;
  }

  /* `resume`: this load signed back in from the stored session (a reload), so the tab's heroes reopen. */
  async function startAccount(resume) {
    if (!auth.userId()) { showAuth('sign-in'); return; }
    if (account || starting) return;
    /* THE ACCOUNT'S LANGUAGE (src/platform/language.js): a device nobody picked on opens the character list in it at once; a pick a hero
       holds is read later (src/session/language-pick.js). Any other page tells the auth server its own, for the next letter. */
    const tongue = win.HearthriseLanguage;
    if (tongue) {
      tongue.mine(auth.userId());
      if (tongue.follow(auth.mailLanguage())) { win.location.reload(); return; }
      if (tongue.tells(auth.mailLanguage())) auth.tellMailLanguage();
    }
    starting = true;
    try { await gameHalf; } catch (e) { gameFailed(e); return; } finally { starting = false; }
    if (account) return;
    if (!auth.userId()) { showAuth('sign-in'); return; }   // signed out while it arrived
    obs.identify(auth.userId()); rememberHere(win);
    loadGlyphs(win);   // the icon atlas, for the game screen (glyphs-loader.js): fetched while the roster is read
    /* the town's sheets likewise (src/world/prewarm.js): a cold Play after a release no longer waits for 2.5 MB */
    /* ...for THIS session only: the pass asks before every slice and sheet whether its account is still the page's, so a
       sign-out or a refused session stops it at once (client-boot B-15) */
    import('../world/prewarm.js').then((m) => { const acc = account; if (acc) m.prewarmTown(win, { alive: () => account === acc, heroes: () => acc.rosterAnswers() }); }, () => {});
    /* the token's answer is the moment the first read leaves (boot-timing.js): whatever it waited on is before that; the
       link carries THIS login's token only (auth.tokensFor), never another account's a later sign-in left on the device */
    const tokens = auth.tokensFor(auth.userId());
    const tokenForCall = async () => { const t = await tokens.fresh(); timing.sending(); return t; };
    const server = createServerLink({ url: SUPABASE_CONFIG.url, publishableKey: SUPABASE_CONFIG.publishableKey, token: tokenForCall, renew: tokens.renew, held: tokens.held, kept: tokens.kept, watch: connection, press: G.createPressKeys,
      stale: () => fresh.check(true) });
    account = new G.AccountSession({ auth, server, tab: HS.session, device: HS, channel: G.channelFor(client, { token: tokens.held, fresh: tokens.fresh }), tabBus: G.createTabBus(win, auth.userId()),
      social: (acc) => new G.SocialSession({ account: acc, realtime: G.createSocialRealtime(client, tokens.held, { fresh: tokens.fresh, delay: G.reconnectDelay }) }) });
    account.subscribe((why) => {
      if (why === 'closed-game') showClosed();
      else if (why === 'viewed' && strip) showPane();
      else if (why === 'roster' && waiting && waiting.seq === paneSeq) drawCharacters(account.lastRoster(), waiting);
      else if (why === 'hero-gone') showCharacters();   // a tab left open while the server let that hero go: the list, not a dead game
    });
    account.setPageHidden(doc.hidden);   // opened behind another tab: visibilitychange has nothing to say yet
    alerts = G.createAlertCenter(account);
    /* Every press answers at once (src/shell/press-ack.js); ?debug=live adds the corner (live-overlay.js). */
    /* the server out of reach, then back: every open hero re-reads at once (the line over the page says each) */
    let gone = false;
    const offLine = connection.subscribe((s) => {
      if (s === 'lost' || s === 'held') gone = true;
      else if (s === 'ok' && gone) { gone = false; if (account) account.backOnline(); }
    });
    watchers = [{ destroy: offLine }, G.mountPicturesBack(doc), mountPressAck(doc, account.intents), G.mountSoundWatch(win, account), mountConnectionLine(doc, undefined, { words: (s) => lostWords(s, online(), site.last()), ask: (s) => (s === 'lost' && online() ? site.get(false) : null) }), mountOffWhy(doc), mountLauncherNames(doc), G.mountMarketWatch(win, account, alerts), G.mountSocialWatch(account, alerts),
      G.mountOfferWatch(account, alerts), G.mountReleaseNews(account, alerts, createdAtOf(auth)), G.mountSplitWatch(account, alerts), G.mountBackRowWatch(account, alerts), G.mountTownCriers(win, account), G.mountNoticeWatch(win, account), G.mountIronWatch(win, account, alerts)];   // the town criers' tips in Global chat (display only, never sent)
    if (liveOverlayWanted(win.location.search)) watchers.push(mountLiveOverlay(win, account));
    account.social.chat.followAlerts(alerts);   // the alerts are also the chat's System lines
    /* arrived by a friend's link: one ask once signed in (GR-72), from the game half (friend-link.js is one of its modules: the Friends
       window's link and quiet switch), never a second dynamic import(), whose own chunk split the sign-in stage's (SITE-10) */
    if (friendBack) G.arriveByLink(win, account);
    if (!resume) account.forgetOpen();
    offered = false;
    await showCharacters(null, resume ? account.lastOpen() : null, resume);
  }

  /* `was`: what this tab had open before a reload ({ slots, viewed }; a new tab: what this device last played, `device`): once the roster is read,
     those heroes reopen and the shown one is shown, with no list drawn; if the shown one does not load, or a device's comes with a hero to name, the list.
     `returning`: a held session with no tab or device record (R-24 ruled 2026-11-29): an account with exactly ONE hero plays it,
     no press; several heroes, a hero still to be named, none, or one the server will not load, the list. */
  async function showCharacters(note, was, returning = false) {
    clear();
    obs.screen('characters');
    const d = rootFor(door(), () => showCharacters());
    if (d) d.entering(root);
    else { root.innerHTML = '<main class="auth">' + AUTH_BRAND + '<div class="auth-card">' + G.loadingCardHtml() + '</div></main>'; raiseBackdrop(root, win); }
    const a = account;
    const seq = paneSeq;
    const late = win.setTimeout(() => { if (seq === paneSeq) { if (d) d.slow(); else root.querySelector('.auth-lead').textContent = G.askWords('slow'); } }, SLOW_LOAD_MS);
    /* a reload's heroes ride the read (1183-boot-one-read.sql): their topics join first and it is their first read and push base */
    const read = await a.roster(was ? { slots: was.slots, view: was.viewed } : null);
    win.clearTimeout(late);
    timing.read();
    /* a row stays pressable while the list re-reads: that press's screen wins */
    if (a !== account || a.closedGame || seq !== paneSeq) return;
    await drawCharacters(read, { note, was, returning, seq });
  }

  /* The list as the server last said it (character-list.js); one with a slot it did not answer for is drawn again by the account's next
     read (AccountSession.roster), which a reload's own heroes wait for too. */
  async function drawCharacters(read, ask) {
    const a = account, { note, was, returning, seq } = ask;
    const unsure = read.some((r) => r.unknown);
    waiting = null;
    openWhy = null;
    roster = read;
    rosterSlots = roster.filter((r) => r.exists).map((r) => r.slot);
    /* funnel: no hero yet is a new sign-up (telemetry; the form has no account id to send under) */
    if (!unsure && roster.length && !rosterSlots.length) trackOnce('signup_done', {}, 'account');
    if (was && (!unsure || rosterSlots.includes(was.viewed)) && !(was.device && roster.some((r) => r.unnamed)) && await play(was.viewed, was.slots)) return;   // a hero to name: the list (R-24)
    if (!unsure && !was && returning && rosterSlots.length === 1 && !roster.some((r) => r.unnamed) && await play(rosterSlots[0], rosterSlots)) return;
    if (a !== account || a.closedGame || seq !== paneSeq) return;
    /* the read it waited for came while a hero was being opened over the old one: drawn from it */
    const now = unsure ? a.lastRoster() : null;
    if (now && !now.some((r) => r.unknown)) { await drawCharacters(now, Object.assign({}, ask, { was: null })); return; }
    if (unsure) waiting = ask;
    const shown = { roster, open: new Set(a.characters().map((c) => c.slot)), email: shownEmail(auth.email()) || 'you',
      stated: a.statedLimit(), limit: a.limit(), note: note || '', failed: openWhy === 'error' ? G.askWords('open') : '' };
    const d = door();
    if (d) {
      if (!unsure && !offered && roster.length && !roster.some((r) => r.exists || r.unnamed)) { offered = true; showCreate(roster[0].slot); return; }
      d.heroes(root, shown);
      timing.drawn('characters');
      return;
    }
    root.querySelector('.auth-card').innerHTML = G.characterListHtml(shown);
    ringCharacters(a, root.querySelector('.auth-card'));
    /* WHAT'S NEW (src/app/whats-new.js): once an account, from the account coach's server-held reads; display only */
    G.paintWhatsNew(root.querySelector('.whats-new'), a, { createdAtMs: createdAtOf(auth) }).catch(() => { /* display only: no card */ });
    const list = root.querySelector('.char-list');
    if (list) G.drawRosterFaces(list, roster).catch(() => { /* display only: the wells stay empty */ });
    timing.drawn('characters');
  }

  /* THE COACH ON THE CHARACTERS SCREEN (board 2026-10-25 D4 "More than one hero"): the game's shell is gone here, so the
     screen rings the step the viewed hero's card names on it (its hooks: Create hero in the empty slot), the deepest
     one on screen, from the same facts the shell reads (src/shell/launcher-coach.js coachFactsOf). Display only. */
  function ringCharacters(a, card) {
    const cs = a.character(a.viewed);
    const c = cs ? G.pointerCardOf(cs, G.coachFactsOf(cs, a)) : null;
    const el = c && c.hooks ? c.hooks.slice().reverse().map((q) => card.querySelector(q)).find(Boolean) : null;
    if (el) el.setAttribute('data-coach-ring', '');
  }

  /* The creation step over the characters card: the hero enters town only on the server's yes. */
  function showCreate(slot) {
    clear();
    const d = rootFor(door(), () => showCreate(slot));
    if (!d) { root.innerHTML = '<main class="auth">' + AUTH_BRAND + '<div class="auth-card is-create"></div></main>'; raiseBackdrop(root, win); }
    const tokens = win.getComputedStyle(doc.documentElement);
    const step = {
      slot, unnamed: roster.some((r) => r.slot === slot && r.unnamed),
      colorOf: (t) => tokens.getPropertyValue('--' + t),
      create: (name, colors, key, set, at = slot) => account.create(at, name, colors, key, set),
      /* the roster is read again after the step (art review 2026-11-21 #7: an end card counted the heroes still to make from a list read before
         them), and every hero it made opens beside the first, up to the server's at-once limit (#10) */
      done: async () => {
        track('character_created');
        const a = account, read = await a.roster();
        if (a !== account) return false;
        roster = read;
        rosterSlots = read.filter((r) => r.exists).map((r) => r.slot);
        return play(slot, rosterSlots);
      },
      back: () => showCharacters(),
    };
    creating = d ? d.create(root, step) : G.renderHeroCreate(root.querySelector('.auth-card'), step);
  }

  /* Play one hero, then open `others` beside it (a press: every hero the roster holds; a reload: the ones the tab had
     open). False when it could not open. */
  async function play(slot, others = rosterSlots) {
    const a = account;
    const r = await a.open(slot);
    if (!r.ok) {
      openWhy = r.reason;
      const m = root.querySelector('.auth-message');
      if (m) m.textContent = r.reason === 'limit' ? G.fullWords(r.limit)
        : r.reason === 'error' ? G.askWords('open') : say('Your hero didn\'t load. Try again soon.');
      return false;
    }
    if (a !== account) return false;
    a.view(slot);
    const next = new Set(others);
    soon = next;
    await showGame();
    timing.drawn('game');
    /* the account's other characters play too (in town for everyone), unviewed */
    if (account === a) await a.openOthers(others);
    if (account === a) G.finishRecruits(a, alerts);   // seats a Recruit press still owes
    if (account === a && pane) G.openFirstScreen(pane.shell, a, uiIron(doc));   // a new player's party, picked before anything else (first-entry.js)
    /* any it could not open (the server's limit, a failed load) now show in the strip as not open, with Play */
    if (soon === next) { soon = new Set(); if (strip) strip.patch(); }
    /* The game screen is reported only now, with every hero this page opens read: the player's choice about being recorded
       lives in their residue (src/session/replay-pref.js), so recording waits until all of it has been seen. */
    if (account === a) obs.screen('game');
    return true;
  }

  /* The game screen: the strip once, then the viewed character's pane. */
  async function showGame() {
    if (!strip) await loadGlyphs(win);   // the strip and the shell draw from the atlas: never mounted before it has run
    if (!account) return;
    if (!strip) {
      opening = G.openGame(win, root, clear); again = null;   // ./opening.js
      strip = G.mountCharacterStrip(opening.nav, { account, alerts, glyphs: () => win.HR_GLYPHS || {}, soon: () => soon });
    }
    await showPane();
  }

  async function showPane(again = false) {   // only the pane is remounted on a switch (`again`: the same hero's too); a later switch supersedes one still mounting
    const main = root.querySelector('main.game');
    const acc = account;
    const cs = acc && acc.character(acc.viewed);
    const want = openAfter;
    openAfter = null;
    if (!main || !cs) return;
    if (pane && pane.slot === cs.slot && !again) { if (want) openIn(want); return; }
    const seq = ++paneSeq;
    /* A HERO NO SCREEN SHOWED got glances, not its whole character (1184-frame-slim.sql): its whole state is read before a window draws or
       gates on it (glance.js whenCurrent: at once when it holds nothing newer). A later switch supersedes this one. */
    if (typeof cs.whenCurrent === 'function') await cs.whenCurrent();
    if (seq !== paneSeq || acc !== account) return;
    if (pane) { standing = pane.standing(); pane.destroy(); pane = null; }
    const p = await G.mountWorldPane(main, cs, { screen: root, account: acc, alerts, goTo, standing, opening,
      peers: () => (acc ? acc.characters() : [cs]) });
    if (seq !== paneSeq) { p.destroy(); return; }
    standing = null;
    pane = Object.assign(p, { slot: cs.slot });
    /* The strip's tabs open the viewed shell's one player menu (Invite to party / Leave party for own characters). */
    const nav = root.querySelector('nav.char-strip');
    if (nav && p.shell && p.shell.menu) p.shell.menu.attach(nav, G.stripTargetOf);
    if (strip) strip.patch();
    if (want) openIn(want);
  }
  const openIn = (want) => (want.tab ? pane.shell.wm.openTab(want.win, want.tab) : pane.shell.open(want.win));

  /** Show another open character, and open one of its windows there (an alert's next action), on `tab` when given. */
  function goTo(slot, winId, tab = null) {
    if (!account) return;
    openAfter = winId ? { win: winId, tab } : null;
    if (account.viewed === slot) { showPane(); return; }
    account.view(slot);
  }

  /** A press on a hero's alert number: show the hero, open where its newest line leads, and close or point at that line. */
  function goToAlert(slot) {
    if (!strip || !Number.isInteger(slot)) return;
    const go = strip.alertGo(slot);
    goTo(slot, go.win);
    if (go.done && alerts) alerts.dismiss(go.done);
    if (go.point) strip.point(go.point);
  }

  /* A HERO THE STRIP LISTS AS NOT OPEN (character-strip.js; Andy 2026-11-09: a reload reopens only this tab's heroes): one press opens
     it beside the others and shows it, with `winId`; past the server's play-at-once limit ('limit', nothing sent) the strip says why. */
  async function openHero(slot, winId = null) {
    const a = account;
    if (!a || !strip || !Number.isInteger(slot)) return;
    if (a.character(slot)) { goTo(slot, winId); return; }
    const r = await a.open(slot);
    if (a !== account) return;
    if (r.ok) { openAfter = winId ? { win: winId, tab: null } : null; a.view(slot); }
    else if (strip) strip.refused(slot, r.reason === 'limit' ? 'full' : 'failed');
  }

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-app]');
    if (!t) return;
    const what = t.getAttribute('data-app');
    const slot = Number(t.getAttribute('data-slot'));
    if (what === 'sign-out') signOut();
    else if (what === 'sign-in') showAuth('sign-in');
    else if (what === 'characters') showCharacters();
    else if (what === 'play') play(slot);
    else if (what === 'show') goTo(slot, null);
    /* a hero's alert badge (character-strip.js alertGo): that hero, and where its newest line leads */
    else if (what === 'alert') goToAlert(slot);
    else if (what === 'open-hero') openHero(slot, t.getAttribute('data-win'));
    else if (what === 'all') { if (pane && e.detail < 2) pane.shell.toggle('characters'); }
    /* the strip's Recruit (character-strip.js recruitsReady): All characters, opened, never closed by the press */
    else if (what === 'recruit') { if (pane) pane.shell.open(uiIron(doc) ? 'recruit' : 'characters'); }
    else if (what === 'invite-all') { if (strip && e.detail < 2) strip.invitePressed(); }
    else if (what === 'create') showCreate(slot);
  });

  /* A RIGHT-CLICK IS THE GAME'S OR NOTHING (Tyler 2026-12-26): the browser's own menu stands only on a text field, for Paste. A finger's hold keeps its text handles. */
  doc.addEventListener('contextmenu', (e) => { if (e.pointerType !== 'touch' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });
  /* A HIDDEN PAGE ASKS NOTHING (AccountSession.setPageHidden): the hunts run on the server; shown again, one catch-up. */
  doc.addEventListener('visibilitychange', () => { if (account) account.setPageHidden(doc.hidden); });
  /* A phone's hidden tab may never run again, a closed one goes now: what "While you were away" reads and any residue still in its debounce are written on the way out (alerts.js leaving). */
  doc.addEventListener('visibilitychange', () => { if (alerts && doc.hidden) alerts.leaving({ hidden: true }); });
  /* ...and shown again, the return is judged on each hero's next read, the viewed one's too (alerts.js shown) */
  doc.addEventListener('visibilitychange', () => { if (alerts && !doc.hidden) alerts.shown(); });
  win.addEventListener('pagehide', () => { if (alerts) alerts.leaving(); });
  auth.onChange((ev) => {
    if (ev === 'recovery') showAuth('set-password');
    else if (ev === 'signed-out' || ev === 'expired') { if (account) sessionEnded(); else loginSettled(); }
    /* supabase-js renewed the kept login by itself (the network is back): on to the game */
    else if ((ev === 'refreshed' || ev === 'signed-in') && !account) loginSettled();
    /* every account-level thing this page holds (the purse, the Storage, the roster, the heroes, every window) is the old
       account's: a reload starts the page over as the new one, from the device's session */
    else if (ev === 'switched' && account) win.location.reload();
  });

  let settled = false;
  const slowLogin = !recovering && auth.hasStoredLogin() ? win.setTimeout(() => ready.then(() => { if (!settled) showReconnecting(false); }), RECONNECT_SHOW_MS) : 0;
  Promise.all([auth.refresh(), ready]).then(() => {
    settled = true;
    win.clearTimeout(slowLogin);
    timing.authReady(!recovering && !!auth.userId());
    if (badLink) win.history.replaceState(null, '', win.location.pathname + win.location.search);
    if (recovering) showAuth('set-password');
    else if (auth.userId()) startAccount(true);
    else if (auth.unreachable()) showReconnecting(true);
    else {
      const d = badLink && door();
      showAuth(d ? 'expired' : badLink ? 'sign-in' : firstMode(win));
      const m = badLink && !d && root.querySelector('.auth-message');
      if (m) m.textContent = AUTH_COPY.linkExpired;
    }
  });
  return { auth, account: () => account };
}

/* INTERFACE SIZE (Settings): a device that picked a larger one gets the game in a zoomed frame of this same page, and this page starts nothing of
   its own. A frame that can't be made leaves the size it has. */
if (typeof window !== 'undefined' && window.document && window.document.getElementById('app')) {
  startWith(window, () => preloadGame(document), (site) => {
    const start = () => (!sizePicked(window) ? startApp(window, site)
      : import(new URL('../render/size-frame.js', import.meta.url).href + new URL(import.meta.url).search).then((m) => m.mountFrame(window, SIZE_PARTS)).catch(() => startApp(window, site)));
    if (window.parent === window || frameOf(window)) start();   // else a frame that is not the game's own: itch.io's plays, another site's says where to; a lost file plays
    else import(new URL('./other-site.js', import.meta.url).href + new URL(import.meta.url).search).then((m) => m.drawOtherSite(window, SESSION_CONFIG.playerHosts, pageLang())).catch(() => false).then((drawn) => { if (!drawn) start(); });
  });
}
