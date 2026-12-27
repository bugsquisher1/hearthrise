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
  if (at.top < of.top || at.bottom > of.bottom) box.scrollTop += Math.round(at.top - of.top - (of.height - at.height) / 2);
}
