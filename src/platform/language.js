// ════════════════════════════════════════════════════════════════════════
// src/platform/language.js — WHICH LANGUAGE THIS PAGE IS READ IN, BEFORE ANYTHING ELSE RUNS (lane/pt-br).
//
// A classic script, after storage.js (the pick is kept on the device through that seam). On play.html it comes before the
// modules; on index.html it is the whole feature.
//   the pick     the device's saved one, else the language the browser is set to (Portuguese, Polish), else English. It is kept with the time
//                it was made: signed in, the newer of the device's and the account's wins (src/session/language-pick.js), so it
//                follows the player to another device.
//   the page     <html lang>, and the words written in the page: an element's data-pt is its Portuguese text (data-pl the Polish), data-pt-content
//                (a meta tag) its content, data-pt-href, -alt and -aria-label those attributes. A [data-lang] element is a switch: its press keeps the pick and reloads.
//   the tables   data-tables on this script's tag: the game's tables are left open as they are made, so their words can be put
//                in the language (src/data/lang.js openTables, done here because a module can't run first in a bundle).
// English runs none of it but the switch. No game state.
// ════════════════════════════════════════════════════════════════════════
(function language(win) {
  var doc = win.document, KEY = 'hr.lang', MARKS = { 'pt-BR': 'pt', 'pl-PL': 'pl' };   // a language and its data- attributes' mark
  var store = win.HearthriseStorage;
  var saved = /^(en|pt-BR|pl-PL)@(\d{1,15})$/.exec((store && store.get(KEY)) || '');
  var set = (win.navigator.language || '').toLowerCase().split('-')[0];
  var code = saved ? saved[1] : set === 'pt' ? 'pt-BR' : set === 'pl' ? 'pl-PL' : 'en';
  var mark = MARKS[code];   // none in English
  var tag = doc.currentScript;

  win.HearthriseLanguage = {
    code: code,
    at: saved ? Number(saved[2]) : 0,             // when it was picked, 0 for none
    /* keep a pick on this device; the page that shows it is the next one loaded. False where the browser keeps nothing: no reload would show it */
    keep: function (to, at) { this.at = at || Date.now(); return !!store && store.set(KEY, to + '@' + this.at) !== false; },
    /* the account just signed in reads `to`: a device nobody picked on takes it (older than any pick a hero holds). True: reload */
    follow: function (to) { return !this.at && (to === 'en' || typeof MARKS[to] === 'string') && to !== code && this.keep(to, 1); },
    /* one of the platform scripts' own sentences */
    say: function (english, portuguese, polish) { return mark === 'pt' ? portuguese : mark === 'pl' ? polish : english; },
  };
  if (mark && tag && tag.hasAttribute('data-tables')) {
    var was = Object.freeze;
    Object.freeze = Object.assign(function (o) { return o; }, { was: was });
  }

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
    if (win.HearthriseLanguage.keep(to)) win.location.reload();
  });
})(window);
