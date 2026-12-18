/* src/platform/front-day.js — THE FRONT PAGE'S LINE ABOUT A DAY THAT HAS NOT COME YET.
 *
 * A classic script at the end of index.html. An element marked data-until="<ISO instant>" is hidden in the markup; before that instant this
 * shows it, with the instant written in its <time> in the visitor's own zone, named, in the page's language (language.js). From the instant on it stays hidden, so the page is true
 * before and after with no deploy on the day. Without scripts the line never shows, and the rest of the page is true either way. */
(function () {
  var code = window.HearthriseLanguage ? window.HearthriseLanguage.code : 'en', locale = code === 'en' ? undefined : code;
  var els = document.querySelectorAll('[data-until]');
  for (var i = 0; i < els.length; i++) {
    var at = new Date(els[i].getAttribute('data-until'));
    if (!(Date.now() < at.getTime())) continue;
    var t = els[i].querySelector('time');
    if (t) {
      t.setAttribute('datetime', at.toISOString());
      t.textContent = at.toLocaleString(locale, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    }
    els[i].hidden = false;
  }
})();
