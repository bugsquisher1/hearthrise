// ═════════════════════════════════════════════════════════════════
// src/app/other-site.js — THE GAME INSIDE ANOTHER SITE'S PAGE.
//
// boot.js asks for this file only when the page stands in a frame that is not its own (Interface Size's). The game plays in a frame
// on itch.io and on its own site; on any other site the frame says where to play and starts nothing.
//
// WHO HOLDS THE FRAME is the browser's word: location.ancestorOrigins names every page above this one, and where a browser has no
// such list, document.referrer names the nearest. NO WORD MEANS PLAY: a hidden referrer, a sandbox's "null", the itch.io app's own
// scheme and a browser that says nothing all start the game. Only a web address that is plainly another site's does not.
// It imports nothing, so a page in no frame loads the files it always did, and asks only on the hosts players use, so a local copy or a test page in a frame always plays.
// ═════════════════════════════════════════════════════════════════

/** Sites that may hold the game in a frame, each with its subdomains: itch.io's pages, and the hosts it serves an uploaded page from. */
export const FRAME_SITES = Object.freeze(['itch.io', 'itch.zone', 'hwcdn.net']);
const HOME = 'https://hearthrise.net/play.html';
const WORDS = Object.freeze({
  en: Object.freeze({ head: 'Play on hearthrise.net', lead: 'Hearthrise can\'t be played inside this site.', go: 'Open Hearthrise' }),
  pt: Object.freeze({ head: 'Jogue em hearthrise.net', lead: 'Hearthrise não pode ser jogado dentro deste site.', go: 'Abrir Hearthrise' }),
  pl: Object.freeze({ head: 'Graj na hearthrise.net', lead: 'W Hearthrise nie można grać wewnątrz tej strony.', go: 'Otwórz Hearthrise' }),
});

/** The pages above this one as far as the browser says, as origins or addresses. */
function above(win) {
  const list = win.location.ancestorOrigins;
  return list && list.length ? Array.from(list) : [win.document.referrer || ''];
}

/**
 * The other site's host when this frame stands inside one, or '' (the game plays).
 * @param {Window} win
 * @param {readonly string[]} hosts  the hosts players use (SESSION_CONFIG.playerHosts)
 */
export function otherSite(win, hosts) {
  if (!hosts.includes(win.location.hostname)) return '';
  for (const at of above(win)) {
    let u;
    try { u = new URL(at); } catch (e) { continue; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
    const h = u.hostname;
    if (!hosts.includes(h) && !FRAME_SITES.some((s) => h === s || h.endsWith('.' + s))) return h;
  }
  return '';
}

/** Draw where to play in place of the game, in the page's language: true when it did. */
export function drawOtherSite(win, hosts, lang) {
  if (!otherSite(win, hosts)) return false;
  const doc = win.document, w = WORDS[String(lang).slice(0, 2)] || WORDS.en, root = doc.getElementById('app');
  const loading = doc.querySelector('.boot-shell');
  if (loading) loading.remove();
  root.className = 'app is-auth';
  root.innerHTML = '<main class="auth"><div class="auth-card" data-other-site><h1 class="auth-title">' + w.head + '</h1><p class="auth-lead">' + w.lead + '</p>'
    + '<a class="hh-tool is-primary auth-submit" style="display:flex;align-items:center;justify-content:center;text-decoration:none" href="' + HOME + '" target="_blank" rel="noopener">' + w.go + '</a></div></main>';
  return true;
}
