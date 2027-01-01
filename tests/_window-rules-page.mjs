// tests/_window-rules-page.mjs — WHAT tests/window-rules.mjs READS OFF THE SCREEN. One function, run inside the page (Playwright ships its source), so it
// imports nothing. It opens each window as its icon does, reads it and each of its tabs as they stand on opening, then presses what can be pressed.
// mutant-anchors: none — a library; its proof is tests/window-rules.mjs --mutate
/**
 * @param {{ ids: string[], links?: { id: string, link: string }[], press?: boolean, plant?: { html?: string, css?: string, blank?: string }, skip?: string }} o   `plant`: a defect put in the window before it is
 *   read: markup (its styles in data-css, the page refuses inline ones), styles on the window, or a selector whose words go
 * @returns {Promise<{ views: { view: string, score: number, words: number, numbers: number, presses: number, lines: string[], rows: [string, string][], hits: { rule: string, what: string }[] }[], pressed: number }>}
 */
export async function readWindows(o) {
  const GOLD = '.hw-primary, .hh-tool.is-primary', PRESS = 'button, [role="button"], a[href], summary';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $$ = (q, at = document) => [...at.querySelectorAll(q)];
  const say = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const winOf = (id) => document.querySelector('[data-hs-win="' + id + '"]:not(.is-leaving)');
  const name = (e) => JSON.stringify(say(e.getAttribute('aria-label') || e.innerText || e.title).slice(0, 60) || e.className);
  const closeAll = () => $$('[data-hs-close]').forEach((b) => { if (b.offsetParent) b.click(); });
  /* its places hold for two looks, up to 3 s: a busy machine was read before the page had settled, with more of Hunts on the glass (193 for 157, 52732340734) */
  const placesOf = (w) => (w ? $$('*', w).map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top) + ',' + Math.round(r.height); }).join(' ') : '');
  const still = async (id) => {
    await document.fonts.ready;
    let was = placesOf(winOf(id));
    for (let i = 0; i < 12; i++) {
      await wait(250);
      const now = placesOf(winOf(id));
      if (now === was) return;
      was = now;
    }
  };
  /* as its icon opens it, or as a link in another window does (src/shell/goto.js: a creature's page is opened no other way) */
  const open = async (id, link = '') => {
    closeAll();
    const b = document.createElement('button');
    if (link) b.setAttribute('data-hs-goto', link); else b.setAttribute('data-hs-open', id);
    (document.querySelector('.hs-launchers') || document.body).appendChild(b);
    b.click();
    b.remove();
    /* up to 10 s: a window's own files come the first time it opens, and a busy machine is slow to hand them over */
    for (let i = 0; i < 200; i++) {
      await wait(50);
      /* tests/_client-harness.mjs winDrawn, put on the page by tests/window-rules.mjs: built, and no door's Loading line */
      /* the Talents window has a door of its own: read before its page is built, it scores as nearly empty */
      if (window.__winDrawn(id) && !(winOf(id) && winOf(id).querySelector('[data-rd-door]:not([data-rd-built])'))) { await wait(250); await still(id); return winOf(id); }
    }
    return winOf(id);
  };
  const tabsOf = (w) => $$('[role="tab"], .hw-tab', w).filter((e) => e.offsetParent);
  const onNow = (e) => e.getAttribute('aria-selected') === 'true' || e.classList.contains('is-on') || (e.hasAttribute('aria-current') && e.getAttribute('aria-current') !== 'false');   // the page that is open: its own press changes nothing
  /* its middle is on the glass and nothing lies over it */
  const seen = (e, w, r = e.getBoundingClientRect()) => {
    if (!e.offsetParent || r.width < 1 || r.height < 1) return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
    const hit = document.elementFromPoint(x, y);
    return !!hit && (e.contains(hit) || hit.contains(e)) && w.contains(hit);
  };
  const off = (e) => e.disabled || e.getAttribute('aria-disabled') === 'true';

  function read(w, view) {
    const hits = [], hit = (rule, what) => hits.push({ rule, what });
    const nodes = [], walk = document.createTreeWalker(w, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const e = n.parentElement;
      if (!say(n.nodeValue) || !e || !e.offsetParent || e.closest('svg, canvas, option, .sr-only, .hs-sr')) continue;
      const g = document.createRange();
      g.selectNodeContents(n);
      const r = g.getBoundingClientRect();
      nodes.push({ e, s: say(n.nodeValue), r, shown: seen(e, w, r) });
    }
    /* a line as the eye reads it: a block's words, its inline parts joined */
    const blocks = new Map();
    for (const n of nodes) {
      let b = n.e;
      while (b !== w && getComputedStyle(b).display.startsWith('inline') && b.parentElement) b = b.parentElement;
      if (!blocks.has(b)) blocks.set(b, n.shown); else if (n.shown) blocks.set(b, true);
    }
    const lines = [...new Set([...blocks.keys()].flatMap((b) => b.innerText.split('\n').map(say)).filter(Boolean))];

    const gold = $$(GOLD, w).filter((e) => e.offsetParent && !e.classList.contains('is-second') && !off(e));
    if (gold.length > 1) hit('one-gold', gold.map(name).join(' and '));
    for (const d of $$('details[open]', w)) if (d.offsetParent) hit('details-closed', name(d.querySelector('summary') || d));
    /* the same sentence twice on one screen (a chat or fight log repeats by nature, and so may two rows' own numbers: "Level 5, about 30 m") */
    const said = new Map();
    const inside = (b) => { for (let p = b.parentElement; p && p !== w; p = p.parentElement) if (blocks.has(p)) return true; return false; };
    for (const [b, shown] of blocks) if (shown && !b.closest(PRESS) && !b.closest('.hc-log') && !inside(b)) for (const s of b.innerText.split('\n').map(say)) if (s.split(' ').length > 4 && !(/\d/.test(s) && b.closest('li'))) said.set(s, (said.get(s) || 0) + 1);
    for (const [s, n] of said) if (n > 1) hit('said-twice', n + ' times: ' + JSON.stringify(s));
    /* a part that came out empty leaves its full stop standing alone */
    for (const s of lines) if (/[.!?]\s*·|[\p{L}\d] [.,!?](?:\s|$)|\{\w+\}|\bundefined\b|\bNaN\b|\[object /u.test(s)) hit('broken-line', JSON.stringify(s.slice(0, 120)));
    /* words cut off, with no way to read the rest */
    for (const n of nodes) {
      if (!n.shown) continue;
      for (let e = n.e, i = 0; e && e !== w && i < 4; e = e.parentElement, i++) {
        const c = getComputedStyle(e);
        if (c.display === 'inline') continue;
        if (/hidden|clip/.test(c.overflowX) && n.r.right > e.getBoundingClientRect().right + 2 && n.r.width > 4 && !e.closest('[title]')) { hit('cut-text', JSON.stringify(n.s.slice(0, 80))); break; }
        if (/auto|scroll/.test(c.overflowX + c.overflowY)) break;
      }
      if (parseFloat(getComputedStyle(n.e).fontSize) < 12) hit('small-type', parseFloat(getComputedStyle(n.e).fontSize) + ' px: ' + JSON.stringify(n.s.slice(0, 60)));
    }
    const box = w.getBoundingClientRect();
    if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) hit('on-screen', 'the window runs to ' + [box.left, box.top, box.right, box.bottom].map(Math.round));
    for (const e of $$('*', w)) {
      /* a list that folds a row away over an empty strip: the row fits nowhere and nothing says it is there (the Hunts window lost a boss so) */
      if (e.offsetParent && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 8) {
        const r = e.getBoundingClientRect(), n = e.nextElementSibling && e.nextElementSibling.offsetParent ? e.nextElementSibling.getBoundingClientRect() : null;
        if (n && n.left < r.right && n.right > r.left && n.top - r.bottom > 60) hit('hidden-row', Math.round(n.top - r.bottom) + ' px stand empty under .' + String(e.className).split(' ')[0] + ' while it hides a row');
      }
      if (!e.offsetParent || !e.clientWidth || e.scrollWidth <= e.clientWidth + 2) continue;
      if (/auto|scroll/.test(getComputedStyle(e).overflowX) && !/nowrap/.test(getComputedStyle(e).whiteSpace) && !e.matches('[role="tablist"], .hw-tabs, .hw-cats')) hit('sideways', name(e).slice(0, 40) + ' .' + String(e.className).split(' ')[0] + ' scrolls sideways');
    }
    /* a press that stands under something else, or is off with nothing near it that says why */
    for (const e of $$('button', w)) {
      const r = e.getBoundingClientRect();
      if (!e.offsetParent || r.width < 1 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      if (e.closest('[role="tablist"], .hw-tabs, .hw-cats')) continue;   // a strip that slides under its own arrow
      const under = () => { const b = e.getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); };
      let at = under();
      /* under a foot that stays put: a scroll must free it */
      if (at && w.contains(at) && !e.contains(at) && !at.contains(e) && at.closest('button')) {
        const held = []; for (let p = e.parentElement; p && w.contains(p); p = p.parentElement) held.push([p, p.scrollTop, p.scrollLeft]);
        e.scrollIntoView({ block: 'center', behavior: 'instant' }); at = under();
        for (const [p, top, left] of held) { p.scrollTop = top; p.scrollLeft = left; }
      }
      const ask = at && at.closest('[role="dialog"]');   // a question open in the window lies over the page until it is answered
      if (ask && ask !== w && w.contains(ask) && !ask.contains(e)) continue;
      if (at && w.contains(at) && !e.contains(at) && !at.contains(e) && at.closest('button') && at.closest('button') !== e) hit('covered', name(e) + ' lies under ' + name(at.closest('button')));
    }
    /* a label and value row, as drawn: the label and its value apart (tests/plain-words.mjs valueSentence) */
    const rows = [];
    for (const d of $$('dd', w)) { let l = d.previousElementSibling; while (l && l.tagName !== 'DT') l = l.previousElementSibling; if (d.offsetParent && l) rows.push([say(l.innerText), say(d.innerText)]); }
    for (const r of $$('.ik-row', w)) if (r.offsetParent && r.children.length > 1 && r.children[0].tagName !== 'DT') rows.push([say(r.children[0].innerText), say([...r.children].slice(1).map((x) => x.innerText).join(' '))]);
    const words = (a) => a.join(' ').split(/\s+/).filter((x) => /\p{L}{2,}/u.test(x)).length;
    /* a town crier's line comes and goes by the clock and is no part of how full the window is (its words are judged above all the same) */
    const shown = nodes.filter((n) => n.shown && !n.e.closest('.hc-line.is-npc')).map((n) => n.s);
    const c = { words: words(shown), numbers: (shown.join(' ').match(/\d[\d,.]*/g) || []).length, presses: $$('button, select, input, a[href]', w).filter((e) => seen(e, w)).length };
    const h = w.querySelector('.hs-win-title, [data-hs-title], h2, h1');
    if (!h || !say(h.innerText)) hit('headline', 'the window has no title');
    return { view, ...c, score: c.words + c.numbers + 3 * c.presses, lines, rows, hits };
  }

  const views = [];
  let pressed = 0;
  for (const id of o.ids) {
    let w = await open(id);
    if (!w) continue;
    if (o.plant) plant(w, o.plant);   // read at once: the shell draws a second gold press steel on its next tick
    views.push(read(w, id));
    const n = tabsOf(w).length;
    for (let i = 0; i < n && !o.plant; i++) {
      const t = tabsOf(w)[i];
      if (!t || onNow(t) || off(t)) continue;
      t.click();
      await wait(350);
      w = winOf(id);
      if (!w) break;
      views.push(read(w, id + '/' + (say(t.innerText).toLowerCase().replace(/[^\p{L}]+/gu, '-') || i)));
    }
    if (o.press) pressed += await press(id, views[views.length - 1]);
  }
  for (const l of o.links || []) {
    const w = await open(l.id, l.link);
    if (w) views.push(read(w, l.link.split('|').filter(Boolean).join('/')));
  }
  closeAll();
  return { views, pressed };

  function plant(w, d) {
    if (d.html) {
      const at = document.createElement('div');
      at.innerHTML = d.html;
      for (const e of $$('[data-css]', at)) e.style.cssText = e.dataset.css;
      (w.querySelector('[data-hs-body]') || w).prepend(at);
    }
    if (d.css) w.style.cssText += ';' + d.css;
    if (d.blank) $$(d.blank, w).forEach((e) => { e.textContent = ''; });
  }

  /* every kind of press in the window once: it must change something a player can see, ask, open or answer */
  async function press(id) {
    let n = 0;
    const done = new Set(), v = views.filter((x) => x.view === id)[0];
    const kind = (e) => [...e.attributes].filter((a) => a.name.startsWith('data-')).map((a) => a.name).sort().join(' ') + '|' + (e.dataset.act || '') + '|' + (e.className || '');
    const skip = new RegExp(o.skip || '$^', 'i');
    for (let turn = 0; turn < 60; turn++) {
      let w = winOf(id);
      if (!w) w = await open(id);
      if (!w) break;
      const e = $$('button', w).find((b) => b.offsetParent && !off(b) && !done.has(kind(b)) && !onNow(b) && b.getAttribute('aria-pressed') !== 'true' && b.getAttribute('aria-checked') !== 'true');
      if (!e) break;
      done.add(kind(e));
      const what = name(e);
      if (skip.test(what + ' ' + kind(e))) continue;
      let moved = false;
      const ob = new MutationObserver((m) => { if (m.some((x) => x.attributeName !== 'data-live' && !(x.target instanceof Element && x.target.closest('.hs-world')))) moved = true; });
      ob.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      const fields = () => $$('input, select, textarea').map((x) => x.value + '|' + x.checked).join('\n'), held = fields();   // a field's value is no mutation
      const focus = document.activeElement, slid = () => { moved = true; };
      addEventListener('scroll', slid, true);
      e.click();
      n++;
      for (let i = 0; i < 48 && !moved; i++) await wait(25);   // 1.2 s: a press that answers later than that has said nothing
      /* asked once more on the button as it stands now: a window drawn again under the press ate it; a dead one stays dead */
      const again = !moved && fields() === held && document.activeElement === focus && winOf(id) ? $$('button', winOf(id)).find((b) => b.offsetParent && !off(b) && kind(b) === kind(e)) : null;
      if (again) { again.click(); for (let i = 0; i < 48 && !moved; i++) await wait(25); }
      ob.disconnect();
      removeEventListener('scroll', slid, true);
      if (!moved && fields() === held && document.activeElement === focus) v.hits.push({ rule: 'dead-press', what: what + ' ' + kind(e) });
      if (moved || fields() !== held) { await wait(30); await open(id); }
    }
    return n;
  }
}
