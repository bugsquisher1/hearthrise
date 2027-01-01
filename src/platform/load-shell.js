// ════════════════════════════════════════════════════════════════════════
// src/platform/load-shell.js — THE LOADING SHELL'S BAR (play.html .boot-shell).
//
// A classic script, the first thing in the body, so a slow first visit has a shell it believes in while the page's
// modules arrive: the bar is how many of the modules this page preloads have landed (their resource timings). boot.js
// removes the shell with the first screen.
//
// ONE FILE NEVER DECIDES THE PAGE (live v0.2.83: float-menu.js answered 503 once, of some 240 files, and the page stopped until
// a reload). A new `?v=` means CDN misses on the origin, so this falls hardest on first visitors. A module that failed stays
// failed in the page's module map, so only a new page load helps: the page reloads by itself after a short pause, at most
// RETRY_PAUSES.length times per release in this tab, and only then says so, with a Reload press. The count goes through the
// platform seam's tab store and is spent before the reload; no store to count in, or no network at all, and it does not reload,
// so it can never loop. Files of this site only, never a third party's. No game state.
// ════════════════════════════════════════════════════════════════════════
(function loadShell(win) {
  var doc = win.document;
  var shell = doc.querySelector('.boot-shell');
  if (!shell) return;
  var fill = shell.querySelector('.boot-shell-fill');
  var line = shell.querySelector('.boot-shell-line');
  var SIGN_IN_SHARE = 30;                       // % of the bar the page's own files fill (play.html's tags and preloads)
  var GAME_SHARE = 60;                          // % the game half's files fill (the preloads boot.js adds): 90 at most, never full
  var landed = {};                              // url -> true: every resource of this page that has finished loading
  var shown = 0;
  var pageOwn = {};                             // url -> true: the script files the page names itself, as this script runs
  var named = doc.querySelectorAll('link[rel="modulepreload"], link[rel="preload"][as="script"], script[src]');
  for (var n = 0; n < named.length; n++) pageOwn[named[n].href || named[n].src] = true;
  var failed = false;
  var RETRY_KEY = 'hr.loadRetry';                // "<release>:<reloads spent>", in the tab store
  var RETRY_PAUSES = [800, 2500];                // ms before each reload: the origin gets a moment to answer
  var script = doc.currentScript;
  var release = (/[?&]v=([^&#]+)/.exec((script && script.src) || '') || [])[1] || '';

  /* The pause before one more reload, counted now, or null when this tab has none left for this release (or cannot count). */
  function spendRetry() {
    try {
      var tab = win.HearthriseStorage && win.HearthriseStorage.session;
      if (!tab || win.navigator.onLine === false) return null;
      var was = String(tab.get(RETRY_KEY) || '').split(':');
      var spent = was[0] === release ? Number(was[1]) || 0 : 0;
      if (spent >= RETRY_PAUSES.length) return null;
      return tab.set(RETRY_KEY, release + ':' + (spent + 1), { durable: true }) === true ? RETRY_PAUSES[spent] : null;
    } catch (e) { return null; }
  }

  function giveBack() {
    var tab = win.HearthriseStorage.session, spent = Number(String(tab.get(RETRY_KEY) || '').split(':')[1]) || 1;
    tab.set(RETRY_KEY, release + ':' + (spent - 1), { durable: true });
  }

  /* this file's own words, in the page's language (language.js) */
  function words(english, portuguese, polish) { return win.HearthriseLanguage ? win.HearthriseLanguage.say(english, portuguese, polish) : english; }

  function sayFailed() {
    if (line) line.textContent = words('Hearthrise could not finish loading. Check your connection and reload the page.', 'Hearthrise não terminou de carregar. Verifique sua conexão e recarregue a página.', 'Nie udało się wczytać Hearthrise do końca. Sprawdź połączenie i odśwież stronę.');
    if (shell.querySelector('.boot-shell-again')) return;
    var bar = shell.querySelector('.boot-shell-bar');
    if (bar) bar.hidden = true;   // nothing is on its way now
    var again = doc.createElement('button');
    again.type = 'button';
    again.className = 'boot-shell-again';
    again.textContent = words('Reload', 'Recarregar', 'Odśwież');
    /* With the worker in the way (sw.js) the press starts clean, in case a file it holds is the one that cannot load. */
    again.addEventListener('click', function () {
      var worker = win.navigator.serviceWorker && win.navigator.serviceWorker.controller;
      if (worker) win.location.search = (win.location.search ? win.location.search + '&' : '?') + 'reset-sw=1'; else win.location.reload();
    });
    shell.appendChild(again);
  }

  /* A file of the page's own failed behind the first screen (the World's, world-pane.js): the same second go. True when the page is about to reload. */
  win.HearthriseRetryLoad = function () {
    var pause = spendRetry();
    if (pause === null) return false;
    win.setTimeout(function () { win.location.reload(); }, pause);
    return true;
  };
  /* Those goes spent with the shell still up (boot.js: the game's files behind a reload that signs back in): the words and the press. */
  win.HearthriseLoadFailed = sayFailed;

  /* With the first screen up nothing is reloaded under the player: the file's own failure (an import) answers for it later. */
  function failedNow() {
    if (!shell.parentNode) return;
    var pause = spendRetry();
    if (pause === null) { sayFailed(); return; }
    /* The file may not be one this screen waits for, or the browser asked again and got it: with the screen up by now, no reload, and the go is given back. */
    win.setTimeout(function () { if (shell.parentNode) win.location.reload(); else giveBack(); }, pause);
  }

  /* THE BAR TELLS THE TRUTH (QA 2026-12-04: it read full while nothing could be used). It counts only the
     page's own script files that have landed, of the ones asked for: the page's tags and preloads up to SIGN_IN_SHARE, then the ones
     boot.js adds for the game up to GAME_SHARE more. The rest is the first screen taking over. It never moves back. */
  function paint() {
    if (!fill) return;
    var own = 0, ownIn = 0, game = 0, gameIn = 0;
    var tags = doc.querySelectorAll('link[rel="modulepreload"], link[rel="preload"][as="script"], script[src]');
    for (var i = 0; i < tags.length; i++) {
      var url = tags[i].href || tags[i].src;
      if (!url) continue;
      if (pageOwn[url]) { own++; if (landed[url]) ownIn++; } else { game++; if (landed[url]) gameIn++; }
    }
    var share = (own ? ownIn / own * SIGN_IN_SHARE : 0) + (game ? gameIn / game * GAME_SHARE : 0);
    shown = Math.max(shown, Math.min(SIGN_IN_SHARE + GAME_SHARE, Math.round(share)));
    fill.style.width = shown + '%';
  }
  try {
    var watching = new win.PerformanceObserver(function (list) {
      if (!shell.parentNode) { watching.disconnect(); return; }   // the first screen has taken over
      var entries = list.getEntries();
      for (var i = 0; i < entries.length; i++) landed[entries[i].name] = true;
      paint();
    });
    watching.observe({ type: 'resource', buffered: true });
  } catch (e) { /* no observer here: the words alone say it is loading */ }
  /* A script of this page's own that did not load (resource errors do not bubble: captured): a modulepreload link, a classic
     script, or the entry module, whose script fails when any file of its graph does. The store it counts in may still be on its
     way when a preload fails this early: the verdict waits for the page to finish parsing. */
  win.addEventListener('error', function (e) {
    var t = e.target;
    if (failed || !t || !shell.parentNode || (t.tagName !== 'SCRIPT' && t.tagName !== 'LINK')) return;
    var url = t.src || t.href || '';
    if (url.indexOf(win.location.origin) !== 0 || !/\.js(\?|$)/.test(url)) return;
    if (t.tagName === 'LINK' && !pageOwn[url]) return;   // the game half's: no screen waits for a preload, and its own import answers for it (boot.js gameFailed)
    failed = true;
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', failedNow); else failedNow();
  }, true);

  /* A LOST STYLESHEET IS ASKED FOR AGAIN (QA 2026-12-17: every window stood unstyled until a reload by hand). A sheet, unlike a module,
     loads on a second asking, so the page stays.
     The head's sheets hold this script back: each has landed or failed by now, and a failed one has no rule, or none that can be read.
     It is asked for on its own link, so the order of the sheets holds. */
  /** @type {NodeListOf<HTMLLinkElement>} */ (/** @type {unknown} */ (doc.querySelectorAll('link[rel="stylesheet"]'))).forEach(function (link) {
    function askAgain() { win.setTimeout(function () { link.replaceWith(link); }, 2500); }   // put back in its place, it is asked for anew
    link.onerror = askAgain;
    try { if (!link.sheet.cssRules.length) askAgain(); } catch (e) { askAgain(); }
  });

  /* A PHONE OR A TABLET PLAYS THE NEW SCREENS, UPRIGHT OR SIDEWAYS (src/render/phone-look.js), unless its player went back to the Classic ones:
     no card asks to turn it, from the first paint. */
  var asked = /[?&]phone=(new|old)\b/.exec(win.location.search.toLowerCase()), store = win.HearthriseStorage;
  if (asked && store) store.set('hr-phone-look', asked[1]);
  var look = asked ? asked[1] : store && store.get('hr-phone-look');
  if (look === 'new' || (look !== 'old' && !win.matchMedia('(hover: hover) and (pointer: fine)').matches)) { doc.documentElement.setAttribute('data-upright', '1'); return; }

  /* THE CLASSIC SCREENS ON A PHONE HELD UPRIGHT, now or later: its card (.turn-phone) may turn the screen itself. */
  var upright = win.matchMedia('(orientation: portrait) and (pointer: coarse)');
  function askTurn() { if (upright.matches) import('./turn-phone.js').catch(function () { }); }
  upright.addEventListener('change', askTurn);
  askTurn();
})(window);
