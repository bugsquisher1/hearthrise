// ════════════════════════════════════════════════════════════════════════
// tools/lib/css-narrow.mjs — A STYLE RULE SAYS WHAT IT IS ABOUT, SO THE BROWSER TRIES IT ON THAT ALONE.
//
// Chromium files a rule under the class, id, tag or attribute its last compound names, and tries it only on elements that
// have it. A last compound of `:is(.a, .b)` names none, so the rule is tried on EVERY element, each time the page is styled.
// The sheets' `:root[…] :is(.a, .b) { … }` rules (some 500) were four fifths of 1.2 million tries a hero switch.
//
// narrowSheet rewrites those as the list they stand for (`:root[…] .a, :root[…] .b`), at the same weight and in the same
// place, so the cascade is unchanged. The source keeps its short form. The site build (site-delivery.mjs minifyStylesheet)
// and the test servers (tests/_client-harness.mjs, tools/qa/local-world.mjs) serve through it, so a test's page is a player's.
// Proof: tests/css-narrow.mjs. A selector this file is not sure of is left as written.
// mutant-anchors: none — a library; its proof is tests/css-narrow.mjs
// ════════════════════════════════════════════════════════════════════════

const STRING = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/;
const TOKEN = new RegExp(STRING.source + '|\\/\\*[\\s\\S]*?\\*\\/', 'g');

/** The index just past the string, escape, (…) or […] that starts at `i`, or i + 1. */
function past(s, i) {
  const c = s[i];
  if (c === '\\') return i + 2;
  if (c === '"' || c === "'") { let j = i + 1; while (j < s.length && s[j] !== c) j += s[j] === '\\' ? 2 : 1; return j + 1; }
  if (c !== '(' && c !== '[') return i + 1;
  const end = c === '(' ? ')' : ']';
  let j = i + 1;
  while (j < s.length && s[j] !== end) j = past(s, j);
  return j + 1;
}

/** A selector list's members. */
export function listOf(s) {
  const out = [];
  let from = 0;
  for (let i = 0; i < s.length; i = past(s, i)) if (s[i] === ',') { out.push(s.slice(from, i).trim()); from = i + 1; }
  return out.concat(s.slice(from).trim());
}

/** One selector's compounds, each with the combinator before it: [{ comb, text }]. */
export function compounds(selector) {
  const s = selector.trim(), out = [];
  let comb = '', from = 0;
  for (let i = 0; i < s.length;) {
    if (!/[\s>+~]/.test(s[i])) { i = past(s, i); continue; }
    const text = s.slice(from, i), at = i;
    while (/[\s>+~]/.test(s[i] || '')) i++;
    if (text) out.push({ comb, text });
    comb = s.slice(at, i).trim() || ' ';
    from = i;
  }
  return out.concat({ comb, text: s.slice(from) });
}

/** A compound's simple selectors. */
export function simples(compound) {
  const out = [];
  for (let i = 0; i < compound.length;) {
    const from = i;
    if (compound[i] === '[') i = past(compound, i);
    else if (compound[i] === '*') i++;
    else {
      while (/[.#:]/.test(compound[i] || '')) i++;
      while (/[\w\-\\\u0080-\uffff]/.test(compound[i] || '')) i = past(compound, i);
      if (compound[i] === '(') i = past(compound, i);
    }
    if (i === from) throw new Error('css-narrow: unread selector ' + JSON.stringify(compound));
    out.push(compound.slice(from, i));
  }
  return out;
}

const argsOf = (simple) => listOf(simple.slice(simple.indexOf('(') + 1, -1));
const heavier = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const heaviest = (list) => list.map(weight).sort(heavier).pop();
function weightOf(simple) {
  if (simple === '*' || simple.startsWith(':where(')) return [0, 0, 0];
  if (simple[0] === '#') return [1, 0, 0];
  if (/^:(is|not|has)\(/.test(simple)) return heaviest(argsOf(simple));
  if (/^:nth-(last-)?child\(.*\sof\s/.test(simple)) throw new Error('css-narrow: no weight for ' + simple);
  if (simple.startsWith('::') || !/^[.:[]/.test(simple)) return [0, 0, 1];
  return [0, 1, 0];
}
/** A selector's specificity: [ids, classes, tags]. */
export function weight(selector) {
  return compounds(selector).flatMap((c) => simples(c.text)).map(weightOf).reduce((a, b) => a.map((n, i) => n + b[i]), [0, 0, 0]);
}

const named = (simple) => /^[.#[a-z]/i.test(simple);
const ofAnElement = (simple) => /^[.#a-z]/i.test(simple) && !/^(html|body)$/i.test(simple);
/* matches everything, and weighs what it takes to bring a lighter member up to the list's own weight */
const ballast = ([ids, classes, tags]) => ':not(#z-z)'.repeat(ids) + ':not(.z-z)'.repeat(classes) + ':not(z-z)'.repeat(tags);

/** One selector as the list that means the same, each member's last compound naming what it is about. Left as it is when it already does, or can't. */
export function narrow(selector) {
  const same = [selector.trim()], all = compounds(selector), head = all.slice(0, -1), last = all[all.length - 1], own = simples(last.text);
  const at = own.findIndex((s) => s.startsWith(':is('));
  if (at < 0 || own.some(named)) return same;
  const members = argsOf(own[at]), top = heaviest(members);
  /* `.x .b` in the list may have its .x anywhere above: that is said without the list only under :root, which is above everything else, or with nothing before it */
  const free = !head.length || (head.length === 1 && head[0].text.startsWith(':root') && last.comb === ' ');
  const before = head.map((c) => (c.comb === ' ' || !c.comb ? c.comb : ' ' + c.comb + ' ') + c.text).join('') + (!head.length || last.comb === ' ' ? last.comb : ' ' + last.comb + ' ');
  const out = [];
  for (const member of members) {
    const inside = compounds(member), subject = simples(inside[inside.length - 1].text), light = top.map((n, k) => n - weight(member)[k]);
    if (/::|:-/.test(member) || (!subject.some(named) && !subject.some((x) => x.startsWith(':is(')))) return same;   // a browser drops a whole list for one part it can't read, and only one member of an :is()
    /* a member that can't be said without a list of its own keeps one: a browser files an :is() or :where() of ONE selector by what stands in it */
    const uneven = light.some((n) => n < 0);   // `small` in a list of classes: less of one kind, more of another
    const apart = uneven || (inside.length > 1 && !(free && simples(inside[0].text).some(ofAnElement)));
    const rest = own.slice(0, at).join('') + ballast(uneven ? top : light) + own.slice(at + 1).join('');
    if (apart) out.push(...narrow(member).map((m) => before + (uneven ? ':where(' : ':is(') + m + ')' + rest));
    else out.push(...narrow(before + member + rest));
  }
  return out;
}

const GROUP = /^@(media|supports|layer|container|scope)\b/;
/** A whole stylesheet, its comments out and every rule's selectors narrowed; its rules, their order and their declarations as they were. `seen(was, now)`: each selector's two forms (the test). */
export function narrowSheet(text, seen = () => {}) {
  const css = text.replace(TOKEN, (t) => (t[0] === '/' ? ' ' : t));
  let out = '', i = 0;
  const block = () => { const from = i; for (let deep = 1; deep && i < css.length; i = '{}'.includes(css[i]) ? i + 1 : past(css, i)) deep += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0; return css.slice(from, i); };
  for (let from = 0; ; ) {
    while (i < css.length && !'{};'.includes(css[i])) i = past(css, i);
    if (i >= css.length) return out + css.slice(from);
    const before = css.slice(from, i), c = css[i++];
    if (c !== '{') out += before + c;
    else if (GROUP.test(before.trim())) out += before + '{';   // its rules are read as they come
    else if (before.trim()[0] === '@') out += before + '{' + block();
    else out += listOf(before).flatMap((was) => { const now = narrow(was); seen(was, now); return now; }).join(',') + '{' + block();
    from = i;
  }
}
/** Is this site file one of the game's own stylesheets? */
export const narrowable = (rel) => rel.startsWith('src/') && rel.endsWith('.css') && !rel.startsWith('src/vendor/');
