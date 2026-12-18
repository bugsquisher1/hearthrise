// ════════════════════════════════════════════════════════════════════════
// src/platform/language.js — WHICH LANGUAGE THIS PAGE IS READ IN, BEFORE ANYTHING ELSE RUNS (lane/pt-br).
//
// A classic script, after storage.js (the pick is kept on the device through that seam). On play.html it comes before the
// modules; on index.html it is the whole feature.
//   the pick     the device's saved one, else Portuguese for a browser set to Portuguese, else English. It is kept with the time
//                it was made: signed in, the newer of the device's and the account's wins (src/session/language-pick.js), so it
//                follows the player to another device. It is kept with the account it belongs to (none while nobody is signed in): on a shared
//                device another player's pick draws the page and is never told to this one's account or heroes.
//   the page     <html lang>, and the words written in the page: an element's data-pt is its Portuguese text, data-pt-content
//                (a meta tag) its content, data-pt-href, -alt and -aria-label those attributes. A [data-lang] element is a switch: its press keeps the pick and reloads.
//   the tables   data-tables on this script's tag: the game's tables are left open as they are made, so their words can be put
//                in the language (src/data/lang.js, step 0, done here because a module can't run first in a bundle).
// English runs none of it but the switch. No game state.
// ════════════════════════════════════════════════════════════════════════
(function language(win) {
  var doc = win.document, KEY = 'hr.lang', PT = 'pt-BR';
  var store = win.HearthriseStorage;
  var saved = /^(en|pt-BR)@(\d{1,15})(?:@([\w-]+))?$/.exec((store && store.get(KEY)) || '');
  var code = saved ? saved[1] : /^pt\b/i.test(win.navigator.language || '') ? PT : 'en';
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
    follow: function (to) { return !this.at && (to === PT || to === 'en') && to !== code && this.keep(to, 1); },
    /* one of the platform scripts' own sentences */
    say: function (english, portuguese) { return code === PT ? portuguese : english; },
  };
  if (code === PT && tag && tag.hasAttribute('data-tables')) {
    var was = Object.freeze;
    Object.freeze = Object.assign(function (o) { return o; }, { was: was });
  }

  function words() {
    if (code !== PT) return;
    doc.documentElement.lang = PT;
    var each = doc.querySelectorAll('[data-pt]');
    for (var i = 0; i < each.length; i++) { each[i].textContent = each[i].getAttribute('data-pt'); each[i].removeAttribute('data-pt'); }
    ['content', 'href', 'alt', 'aria-label'].forEach(function (name) {
      each = doc.querySelectorAll('[data-pt-' + name + ']');
      for (i = 0; i < each.length; i++) each[i].setAttribute(name, each[i].getAttribute('data-pt-' + name));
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
    if (to === code || (to !== PT && to !== 'en')) return;
    if (win.HearthriseLanguage.keep(to)) win.location.reload();
  });
})(window);
