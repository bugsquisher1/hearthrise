// ════════════════════════════════════════════════════════════════════════
// src/shell/context-menu.js — THE ONE RIGHT-CLICK MENU FOR PLAYERS AND MONSTERS.
//
// A target is { kind: 'player', id?, name, slot? }, { kind: 'monster', id } or { kind: 'crier', title }.
// The menu lists the rows of src/data/social-menu.js, in order, that the
// target's kind allows and whose provider says `when(target)`; it knows no
// system itself. Providers are handed in by the shell (src/shell/menu-providers.js
// assembles them: the social side's own, the party's, Look). A press runs the
// entry's `run(target, ui)`; an answer { say } stays in the menu as words (Look),
// anything else closes it, and a refusal ({ ok:false, error }) is said in place.
//
// Where it opens: a right-click (contextmenu) or a long press (touch, 500 ms)
// on any element carrying data-hs-player (chat names, the friends list, party
// rows), and on whatever `attach(el, resolve)` hands it (the World's picked
// units). It draws through the page's one floating menu (./windows/float-menu.js:
// Esc and a press outside close it, arrows move between entries), which lives
// at page level — a press on it never reaches the World; the click a long
// press leaves behind is swallowed too.
// ════════════════════════════════════════════════════════════════════════
import { MENU_ENTRIES } from '../data/social-menu.js';
import { refusalWords } from './intent-words.js';
import { ASK_STANDS_MS } from './armed-ask.js';
import { openFloatMenu, closeFloatMenu } from './windows/float-menu.js';
import { lateImport } from '../utils/late-import.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { attr } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';

/* the entries whose words the new interface writes in title case (src/data/social-menu.js holds today's) */
const IRON_LABELS = Object.freeze({ 'friend-add': 'social.add_friend', 'friend-remove': 'social.remove_friend', 'party-invite': 'social.invite_to_party', 'party-leave': 'hud.ir_leave_party', 'party-remove': 'social.remove_from_party' });
/* a hero of yours in the party you lead: Leave Party and Remove from Party are one act, said once */
export const actOnce = (list) => (list.some((e) => e.id === 'party-leave') ? list.filter((e) => e.id !== 'party-remove') : list);

const LONG_PRESS_MS = 500;
/* How long a finished action's line stays up, its menu gone. */
const DONE_SHOWN_MS = 3000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The player an element names (data-hs-player-id / -name / -slot), or null; a chat line's name also carries its line
    (data-hs-line, data-hs-line-kind chat | whisper), for Report. */
export function playerTargetOf(el) {
  const at = el && el.closest ? el.closest('[data-hs-player]') : null;
  if (!at) return null;
  const id = at.getAttribute('data-hs-player-id');
  const name = (at.getAttribute('data-hs-player-name') || '').trim().slice(0, 24);
  const slot = Number(at.getAttribute('data-hs-player-slot'));
  if (!(id && UUID.test(id)) && !name) return null;
  const lineId = at.getAttribute('data-hs-line'), lineKind = at.getAttribute('data-hs-line-kind');
  const line = lineId && UUID.test(lineId) && (lineKind === 'chat' || lineKind === 'whisper') ? { kind: lineKind, id: lineId } : null;
  return { kind: 'player', id: id && UUID.test(id) ? id : null, name: name || t('shell.adventurer'), slot: Number.isInteger(slot) && at.hasAttribute('data-hs-player-slot') ? slot : null, line, ...(at.hasAttribute('data-hs-player-named') ? { named: true } : null) };
}

/** Mark (or, for null, unmark) an element as naming a player, so the menu opens on it: { id?, name, slot? }. */
export function markPlayer(el, p) {
  attr(el, 'data-hs-player', !!p);
  attr(el, 'data-hs-player-id', p && p.id ? p.id : null);
  attr(el, 'data-hs-player-name', p ? p.name : null);
  attr(el, 'data-hs-player-named', p && p.named && !p.id ? '' : null);
  attr(el, 'data-hs-player-slot', p && Number.isInteger(p.slot) ? p.slot : null);
}

/** The entries a target gets, in row order: [{ id, label, run }]. Pure over the providers. */
export function entriesFor(target, providers) {
  if (!target) return [];
  const out = [];
  for (const row of MENU_ENTRIES) {
    if (row.hidden || !row.targets.includes(target.kind)) continue;
    /* The Game Master stands apart (2027-03-13-gm-tools.sql): the server refuses the rest, so they aren't offered. */
    if (target.gm === true && row.id !== 'inspect') continue;
    const e = providers && providers[row.provider] && providers[row.provider][row.id];
    if (!e || typeof e.run !== 'function') continue;
    let on = false;
    try { on = typeof e.when !== 'function' || e.when(target) === true; } catch (err) { on = false; }
    if (!on) continue;
    /* A provider may name a reason the entry is shown but off ("Party full"): its label, the button disabled. */
    let off = null;
    try { off = typeof e.off === 'function' ? e.off(target) : null; } catch (err) { off = null; }
    out.push({ id: row.id, label: typeof off === 'string' && off ? off : typeof row.label === 'function' ? row.label(target) : row.label, run: e.run, off: typeof off === 'string' && !!off,
      ask: typeof row.ask === 'string' ? row.ask.replace('{name}', target.name || '') : '' });
  }
  return out;
}

/** An item its own window has no menu for (the Shop, the Market, the Hunt Report, a link in Chat): the one item menu, ./item-menu.js. */
export function itemMenus(ctx, root) {
  root.addEventListener('contextmenu', (e) => {
    const el = !e.defaultPrevented && e.target.closest('[data-item],[data-piece],[data-it]');
    if (el) lateImport(new URL('./item-menu.js', import.meta.url).href + new URL(import.meta.url).search).then((m) => m.openItemMenu(ctx, el, e), () => {});
  });
}

/**
 * @param {object} ctx            the shell context (ctx.doc, ctx.show)
 * @param {Element[]} roots       where data-hs-player targets live (the shell layers)
 * @param {() => object} providers  the current providers (read at each open)
 */
export function mountContextMenu(ctx, roots, providers) {
  const doc = ctx.doc;
  const view = doc.defaultView;
  let press = 0;
  let start = null;
  let swallowUntil = 0;
  const offs = [];
  const ui = { open: (id) => ctx.show(id) };
  let alive = true;

  /* What a finished pick did, where its menu stood: a line that takes no press (the strip's own note, app.css). */
  function told(words, at) {
    if (!alive) return;
    const p = doc.createElement('p');
    p.className = 'char-strip-note is-on';
    p.setAttribute('role', 'status');
    p.textContent = words;
    doc.body.appendChild(p);
    p.style.left = Math.max(8, Math.min(view.innerWidth - p.offsetWidth - 8, at.x)) + 'px';
    p.style.top = doc.querySelector('.hw-menu').style.top;   // clamped already (float-menu.js)
    view.setTimeout(() => p.remove(), DONE_SHOWN_MS);
  }

  function open(target, at) {
    const all = entriesFor(target, providers()), iron = uiIron(doc), list = iron ? actOnce(all) : all;
    if (!list.length) return false;
    if (iron) for (const e of list) if (!e.off && IRON_LABELS[e.id]) e.label = t(IRON_LABELS[e.id]);
    const title = target.kind === 'player' ? target.name : (target.title || target.id);
    const html = '<b class="hw-menu-title">' + esc(title) + '</b>'
      + list.map((e) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + esc(e.id) + '"' + (e.off ? ' disabled' : '') + '>' + esc(e.label) + '</button>').join('')
      + '<p class="hw-menu-say" role="status" hidden></p>';
    const say = (text) => {
      const el = doc.querySelector('.hw-menu .hw-menu-say');
      if (!el) return;
      el.textContent = text;
      el.hidden = false;
    };
    let asked = '', age = 0;   // the entry asked in this opening: its next press runs it (a closed menu forgets it), for as long as any question stands (armed-ask.js)
    const unask = () => {
      view.clearTimeout(age);
      const was = list.find((x) => x.id === asked), b = was && doc.querySelector('.hw-menu [data-hs-act="' + asked + '"]');
      if (b) b.textContent = was.label;
      asked = '';
    };
    const owner = {
      label: t('shell.actions_for', { title }),
      onAct: (action, ev, btn) => {
        const e = list.find((x) => x.id === action);
        if (!e) return;
        ev.stopPropagation();
        /* AN ACTION AGAINST ANOTHER PLAYER ASKS ONCE (QA pass 16): its question on the menu's line, Confirm on its button; a double-click answers nothing */
        if (e.ask && asked !== e.id) {
          unask();
          if (ev.detail > 1) return;
          asked = e.id; btn.textContent = t('controls.sure'); say(e.ask);
          age = view.setTimeout(() => { unask(); const line = doc.querySelector('.hw-menu .hw-menu-say'); if (line) line.hidden = true; }, ASK_STANDS_MS);
          return;
        }
        if (e.ask && ev.detail > 1) return;
        unask();
        btn.disabled = true;
        /* The press answers at once (panel 2026-11-01: an invite on a slow signal read as nothing having happened). */
        say(t('shell.sending'));
        Promise.resolve(e.run(target, ui)).then((r) => {
          /* Done: the menu leaves at once and one line says what it did (blind playtest 2026-10-31: it stayed up over the game after "Tally
             joined your party."; QA pass 9 shot 35: three seconds of it still read as stuck open). A refusal or a look stays until closed. */
          if (r && typeof r.done === 'string') { closeFloatMenu(doc, owner); told(r.done, at); return; }
          if (r && typeof r.say === 'string') { say(r.say); btn.disabled = false; return; }
          if (r && r.ok === false) { say(refusalWords(r.error)); btn.disabled = false; return; }
          closeFloatMenu(doc);
        }, () => { say(t('shell.failed_try_again')); btn.disabled = false; });
      },
      onClose: () => view.clearTimeout(age),
      alive: () => alive,
    };
    openFloatMenu(doc, html, at, owner);
    return true;
  }

  function onContext(e, resolve) {
    const target = resolve(e);
    if (!target) return;
    if (open(target, { x: e.clientX, y: e.clientY })) { e.preventDefault(); e.stopPropagation(); }
  }
  function onDown(e, resolve) {
    if (!e.pointerType || e.pointerType === 'mouse') return;
    const target = resolve(e);
    if (!target) return;
    const x = e.clientX, y = e.clientY;
    start = { x, y };
    view.clearTimeout(press);
    press = view.setTimeout(() => { if (open(target, { x, y })) swallowUntil = Date.now() + 800; }, LONG_PRESS_MS);
  }
  function onUp() { view.clearTimeout(press); }
  /* A finger that moves is scrolling or dragging, not pressing. */
  function onMove(e) { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) onUp(); }
  /* The click a long press leaves behind must not walk the hero or press a button under the finger. */
  function onClickCapture(e) {
    if (Date.now() < swallowUntil && !(e.target.closest && e.target.closest('.hw-menu'))) { e.preventDefault(); e.stopPropagation(); swallowUntil = 0; }
  }

  function attach(el, resolve) {
    const c = (e) => onContext(e, resolve);
    const d = (e) => onDown(e, resolve);
    el.addEventListener('contextmenu', c);
    el.addEventListener('pointerdown', d);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('pointermove', onMove);
    offs.push(() => {
      el.removeEventListener('contextmenu', c);
      el.removeEventListener('pointerdown', d);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('pointermove', onMove);
    });
  }

  const fromDom = (e) => playerTargetOf(e.target);
  for (const r of roots) attach(r, fromDom);
  doc.addEventListener('click', onClickCapture, true);

  /** Run one entry on a target with no menu (a plain press on a hero in town inspects it); false when the target does not get it. */
  function run(id, target) {
    const e = entriesFor(target, providers()).find((x) => x.id === id && !x.off && !x.ask);
    if (e) e.run(target, ui);
    return !!e;
  }

  return {
    open,
    run,
    attach,
    destroy() {
      alive = false;
      view.clearTimeout(press);
      for (const off of offs) off();
      doc.removeEventListener('click', onClickCapture, true);
      closeFloatMenu(doc);
    },
  };
}
