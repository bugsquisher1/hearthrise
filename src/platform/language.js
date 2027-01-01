// ════════════════════════════════════════════════════════════════════════
// src/platform/language.js — WHICH LANGUAGE THIS PAGE IS READ IN, BEFORE ANYTHING ELSE RUNS (lane/pt-br).
//
// A classic script, after storage.js (the pick is kept on the device through that seam). On play.html it comes before the
// modules; on index.html it is the whole feature.
//   the pick     the device's saved one, else the language the browser is set to (Portuguese, Polish), else English. It is kept with the time
//                it was made: signed in, the newer of the device's and the account's wins (src/session/language-pick.js), so it
//                follows the player to another device. It is kept with the account it belongs to (none while nobody is signed in): on a shared
//                device another player's pick draws the page and is never told to this one's account or heroes.
//   the page     <html lang>, and the words written in the page: an element's data-pt is its Portuguese text (data-pl the Polish), data-pt-content
//                (a meta tag) its content, data-pt-href, -alt and -aria-label those attributes. A [data-lang] element is a switch: its press keeps the pick and reloads.
//   the tables   data-tables on this script's tag: the game's tables are left open as they are made, so their words can be put
//                in the language (src/data/lang.js, step 0, done here because a module can't run first in a bundle).
//   the words    on play.html, the sign-in screen's in that language: a file of its own, asked for here so English never loads it.
// English runs none of it but the switch. No game state.
// ════════════════════════════════════════════════════════════════════════
(function language(win) {
  var doc = win.document, KEY = 'hr.lang', MARKS = { 'pt-BR': 'pt', 'pl-PL': 'pl' };   // a language and its data- attributes' mark
  var store = win.HearthriseStorage;
  var saved = /^(en|pt-BR|pl-PL)@(\d{1,15})(?:@([\w-]+))?$/.exec((store && store.get(KEY)) || '');
  var set = (win.navigator.language || '').toLowerCase().split('-')[0];
  var asked = (/[?&]lang=(en|pt-BR|pl-PL)(?:&|$)/.exec(win.location.search) || [])[1];   // a press where the browser keeps nothing
  var code = saved ? saved[1] : asked ? asked : set === 'pt' ? 'pt-BR' : set === 'pl' ? 'pl-PL' : 'en';
  var mark = MARKS[code];   // none in English
  var tag = doc.currentScript;
  var of = (saved && saved[3]) || '', who = '';   // whose pick is saved; who is signed in

  win.HearthriseLanguage = {
    code: code,
    at: saved ? Number(saved[2]) : 0,             // when it was picked, 0 for none, 1 for one an account's language set
    /* keep a pick on this device; the page that shows it is the next one loaded. False where the browser keeps nothing: no reload would show it */
    keep: function (to, at) {
      var when = at || Math.max(Date.now(), this.at + 1);   // a press is newer than the pick it answers, whatever a device's clock says
      if (!store || store.set(KEY, to + '@' + when + (who ? '@' + who : '')) === false) return false;
      this.at = when; of = who;
      return true;
    },
    /* `id` is signed in ('' for nobody): a pick made before anyone was is theirs, another account's is no pick of theirs */
    mine: function (id) {
      who = id || '';
      if (!who || of === who) return;
      if (of) this.at = 0; else if (this.at) this.keep(code, this.at);
    },
    /* whether the account (its letters come in `held`) is told this page's language: a pick, or a browser's own where it has none */
    tells: function (held) { return this.at > 1 || (!this.at && !of && !held); },
    /* the account just signed in reads `to`: a device nobody picked on takes it (older than any pick a hero holds). True: reload */
    follow: function (to) { return !this.at && (to === 'en' || typeof MARKS[to] === 'string') && to !== code && this.keep(to, 1); },
    /* one of the platform scripts' own sentences */
    say: function (english, portuguese, polish) { return mark === 'pt' ? portuguese : mark === 'pl' ? polish : english; },
  };
  if (mark && tag && tag.hasAttribute('data-tables')) {
    var was = Object.freeze;
    Object.freeze = Object.assign(function (o) { return o; }, { was: was });
  }

  /* the sign-in screen's words: a module written here runs before the page's own (boot.js), as modules run in the order they stand in */
  var WORDS = { pt: 'src/data/text/pt-BR/sign-in.js', pl: 'src/data/text/pl-PL/sign-in.js' };   // whole, so the site build finds them (SITE-11)
  if (mark && tag && tag.hasAttribute('data-tables') && doc.readyState === 'loading') doc.write('<script type="module" src="' + WORDS[mark] + ((/\?.*/.exec(tag.getAttribute('src') || '') || [])[0] || '') + '"><\/script>');

  function words() {
    if (!mark) return;
    var own = 'data-' + mark;
    doc.documentElement.lang = code;
    var each = doc.querySelectorAll('[' + own + ']');
    for (var i = 0; i < each.length; i++) { each[i].textContent = each[i].getAttribute(own); each[i].removeAttribute(own); }
    ['content', 'href', 'alt', 'aria-label'].forEach(function (name) {
      each = doc.querySelectorAll('[' + own + '-' + name + ']');
      for (i = 0; i < each.length; i++) each[i].setAttribute(name, each[i].getAttribute(own + '-' + name));
    });
  }
  function ready() {
    words();
    var each = doc.querySelectorAll('button[data-lang]');
    for (var i = 0; i < each.length; i++) each[i].setAttribute('aria-pressed', String(each[i].getAttribute('data-lang') === code));
  }
  words();   // what is parsed already (the loading line)
  doc.addEventListener('DOMContentLoaded', ready);
  doc.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button[data-lang]') : null;
    if (!b) return;
    var to = b.getAttribute('data-lang');
    if (to === code || (to !== 'en' && typeof MARKS[to] !== 'string')) return;
    if (win.HearthriseLanguage.keep(to)) { win.location.reload(); return; }
    /* nothing is kept here (a strict private window, a page inside another site's): the address carries it */
    win.location.search = '?' + (win.location.search || '').slice(1).split('&').filter(function (q) { return q && q.indexOf('lang=') !== 0; }).concat('lang=' + to).join('&');
  });
})(window);
