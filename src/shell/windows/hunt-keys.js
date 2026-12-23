// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-keys.js — THE HUNTS LIST BY KEY (keys-2), split from hunts.js.
// Up and Down, Home and End pick a ground as a click does; Enter on a list line presses the page's Enter. A map pin
// (hunt-chart.js) is a press like any button: a key on it is the browser's own, never the page's Enter.
// ════════════════════════════════════════════════════════════════════════

/* A key on the list's picked line: another line is picked by the same press a click makes, and keeps the focus; Enter is the page's Enter
   (its confirm asks as it does for a click), held or not, never Chat's. */
const STEP = Object.freeze({ ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity });
export function pickByKey(body, ev, el) {
  if (ev.altKey || ev.ctrlKey || ev.metaKey || !el.classList.contains('hw-hunt')) return false;
  if (ev.key === 'Enter') {
    const go = body.querySelector('.hw-hunt-enter');
    if (!ev.repeat && go && !go.disabled && go.getClientRects().length) { go.focus({ preventScroll: true }); go.click(); }
    return true;
  }
  if (!(ev.key in STEP)) return false;
  const lines = Array.from(body.querySelectorAll('.hw-hunt:not([hidden])')), at = lines.indexOf(el);
  const to = lines[Math.max(0, Math.min(lines.length - 1, at + STEP[ev.key]))];
  if (to && to !== el) { to.click(); to.focus(); }
  return true;
}
