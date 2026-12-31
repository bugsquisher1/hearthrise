// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/phone-lead.js — THE CONTROL A LESSON NAMES IS BROUGHT INTO SIGHT (the new phone look, ./phone-hud.js calls it once a pass).
//
// A phone's page is longer than its screen: the control the coach has just ringed (../coach-ring.js) is scrolled into its page once, and the page is
// the finger's after that. A computer's report is read from its top instead (../launcher-coach.js onReport). Reads the page only.
// ════════════════════════════════════════════════════════════════════════
const LED = new WeakMap();   // document -> the lesson and control last brought into sight

export function leadTo(doc) {
  const ring = doc.querySelector('[data-hs-win] [data-coach-ring]'), said = ring && ring.closest('[data-hs-win]').querySelector('.hs-coach-text');
  const key = ring ? (said ? said.textContent : '') + '|' + ring.textContent : '';
  if (LED.get(doc) === key) return;
  LED.set(doc, key);
  let box = ring ? ring.parentElement : null;
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(doc.defaultView.getComputedStyle(box).overflowY))) box = box.matches('[data-hs-win]') ? null : box.parentElement;
  if (!box) return;
  const at = ring.getBoundingClientRect(), of = box.getBoundingClientRect();
  if (at.top >= of.top && at.bottom <= of.bottom) return;
  /* the part of the page it closes comes with it when that fits (the first report's party stood with its heads over the edge), or it stands in the middle, or by its top when it is longer than the page (three trees lost their names) */
  const part = ring.closest('section'), r = part && box.contains(part) ? part.getBoundingClientRect() : null;
  box.scrollTop += Math.round(r && r.height <= of.height ? r.top - of.top : at.top - of.top - Math.max(0, of.height - at.height) / 2);
}
